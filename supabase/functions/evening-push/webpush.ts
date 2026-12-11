// «إشعار المساء» (0045): تشفير إشعار الويب وتوقيعه بـWebCrypto وحده، بلا حزمة، فيعمل كما هو في Deno (وظيفة الحافّة) وفي Node 20+ (الفحص).
// التشفير RFC 8291 (aes128gcm بإطار RFC 8188، سجلّ واحد)، والتوقيع VAPID بـRFC 8292 (JWT بـES256).
// والنقطة لا تُنادى إلّا من خدمات الإشعارات المعروفة (ENDPOINT_PATTERN = قيد الهجرة حرفاً)، فلا يصير المُرسِل أداةَ طلبٍ إلى غيرها.

/** رمز خطأٍ معروف يصير نتيجةَ إرسالٍ بلا نصّ ولا مفتاح. */
export type WebPushErrorCode = 'too_large' | 'bad_keys' | 'bad_vapid';

export class WebPushError extends Error {
  readonly code: WebPushErrorCode;

  constructor(code: WebPushErrorCode) {
    super(code);
    this.name = 'WebPushError';
    this.code = code;
  }
}

/** خطأ webpush بأيّ نسخة من الوحدة (الحزم المنفصلة في الفحص صنفان مختلفان). */
export function webPushErrorCode(error: unknown): WebPushErrorCode | null {
  if (error instanceof Error && error.name === 'WebPushError') {
    const code = (error as { code?: unknown }).code;
    if (code === 'too_large' || code === 'bad_keys' || code === 'bad_vapid') return code;
  }
  return null;
}

// ------------------------------------------------------------------ base64url والبايتات

const B64URL = /^[A-Za-z0-9_-]*$/;
const encoder = new TextEncoder();

/**
 * بايتاتٌ على ArrayBuffer: Uint8Array في TypeScript المستودع (5.6)، وUint8Array<ArrayBuffer> في TypeScript الذي يفحص به Deno (5.7 فما بعد)،
 * فيقبلها WebCrypto وfetch في الاثنين (Uint8Array<ArrayBufferLike> هناك ليست BufferSource).
 */
export type Bytes = ReturnType<TextEncoder['encode']>;

export const utf8 = (text: string): Bytes => encoder.encode(text);

export function concat(...parts: Uint8Array[]): Bytes {
  const out = new Uint8Array(parts.reduce((sum, part) => sum + part.length, 0));
  let at = 0;
  for (const part of parts) {
    out.set(part, at);
    at += part.length;
  }
  return out;
}

/** base64url بلا حشو (RFC 4648 §5)، كما تكتبه المتصفّحات والقاعدة. */
export function b64urlEncode(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

/** base64url بلا حشو؛ حرفٌ خارج أبجديّته أو طولٌ مستحيل (باقي القسمة على 4 واحد) يُرمى. */
export function b64urlDecode(text: string): Bytes {
  if (!B64URL.test(text) || text.length % 4 === 1) throw new TypeError('base64url');
  const binary = atob(text.replace(/-/g, '+').replace(/_/g, '/').padEnd(Math.ceil(text.length / 4) * 4, '='));
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

/** مفتاح بطوله بالضبط، وإلّا خطأٌ برمزه. */
function decodeExact(text: string, length: number, code: WebPushErrorCode): Bytes {
  let bytes: Bytes;
  try {
    bytes = b64urlDecode(text);
  } catch {
    throw new WebPushError(code);
  }
  if (bytes.length !== length) throw new WebPushError(code);
  return bytes;
}

// ------------------------------------------------------------------ نقاط P-256

/** منحنى P-256 (FIPS 186-4 §D.1.2.3): y² = x³ − 3x + b بقياس p. */
const P256_P = 0xffffffff00000001000000000000000000000000ffffffffffffffffffffffffn;
const P256_B = 0x5ac635d8aa3a93e7b3ebbd55769886bc651d06b0cc53b0f63bce3c3e27d2604bn;

function bigOf(bytes: Uint8Array): bigint {
  let value = 0n;
  for (const byte of bytes) value = (value << 8n) | BigInt(byte);
  return value;
}

/**
 * نقطةٌ غير مضغوطة (0x04 ‖ x ‖ y) على منحنى P-256، بالحساب لا بالاستيراد: Node يرفض النقطة الخارجة عند استيرادها،
 * وDeno 2.9 يقبلها ثمّ يرمي عند الاشتقاق خطأً لا يُعرف، فكان مفتاح اشتراكٍ تالف في الوظيفة encrypt_failed لا bad_keys.
 */
export function onP256(point: Uint8Array): boolean {
  if (point.length !== 65 || point[0] !== 4) return false;
  const x = bigOf(point.subarray(1, 33));
  const y = bigOf(point.subarray(33));
  if (x >= P256_P || y >= P256_P) return false;
  const mod = (value: bigint): bigint => ((value % P256_P) + P256_P) % P256_P;
  return mod(y * y) === mod(x * x * x - 3n * x + P256_B);
}

// ------------------------------------------------------------------ التشفير (RFC 8291)

/**
 * أكبر حمولة تُقبل: 2,800 بايت. أضيق الخدمات Firefox على أندرويد (جسر FCM في autopush يحدّ الجسم المشفّر بعد base64 بـ4096، فالنصّ ≤ 2,912)،
 * والقاعدة تقصّ النصّ إلى 2,800 نفسها (push_evening_text، والثابت push_text_size).
 */
export const MAX_PLAINTEXT = 2800;
/** rs: أكبر من الحمولة والفاصل والوسم معاً (RFC 8291 §4)، فالسجلّ واحد. */
export const RECORD_SIZE = 4096;

const ECDH_P256 = { name: 'ECDH', namedCurve: 'P-256' } as const;
const ZERO = new Uint8Array([0]);
const ONE = new Uint8Array([1]);
const PADDING_DELIMITER = new Uint8Array([2]);

async function hmacSha256(key: Bytes, data: Bytes): Promise<Bytes> {
  const cryptoKey = await crypto.subtle.importKey('raw', key, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return new Uint8Array(await crypto.subtle.sign('HMAC', cryptoKey, data));
}

export interface WebPushKeys {
  prkKey: Bytes;
  keyInfo: Bytes;
  ikm: Bytes;
  prk: Bytes;
  cek: Bytes;
  nonce: Bytes;
}

/**
 * الاشتقاق كما في RFC 8291 §3.4 (HKDF مفكوكاً إلى HMAC-SHA-256)، بمراحله كلّها ليقارنها الفحص بالملحق A مرحلةً مرحلة.
 * ولا XOR للرقم التسلسليّ: السجلّ واحد ورقمه صفر.
 */
export async function webpushKeys(
  ecdhSecret: Bytes,
  authSecret: Bytes,
  uaPublic: Bytes,
  asPublic: Bytes,
  salt: Bytes,
): Promise<WebPushKeys> {
  const prkKey = await hmacSha256(authSecret, ecdhSecret);
  const keyInfo = concat(utf8('WebPush: info'), ZERO, uaPublic, asPublic);
  const ikm = await hmacSha256(prkKey, concat(keyInfo, ONE));
  const prk = await hmacSha256(salt, ikm);
  const cek = (await hmacSha256(prk, concat(utf8('Content-Encoding: aes128gcm'), ZERO, ONE))).slice(0, 16);
  const nonce = (await hmacSha256(prk, concat(utf8('Content-Encoding: nonce'), ZERO, ONE))).slice(0, 12);
  return { prkKey, keyInfo, ikm, prk, cek, nonce };
}

/** مفتاح المُرسِل محقوناً (متّجه RFC في الفحص): النقطة العامّة (65 بايتاً) وJWK الخاصّ بـx وy وd. */
export interface SenderKeys {
  publicRaw: Bytes;
  privateJwk: JsonWebKey;
}

export interface EncryptOptions {
  asKeyPair?: CryptoKeyPair | SenderKeys;
  salt?: Bytes;
}

async function senderKeys(given: CryptoKeyPair | SenderKeys | undefined): Promise<{ privateKey: CryptoKey; publicRaw: Bytes }> {
  if (given === undefined) {
    // مفتاح مؤقّت جديد لكلّ رسالة (RFC 8291 §2): لا يُعاد ولا يُحفظ.
    const pair = await crypto.subtle.generateKey(ECDH_P256, false, ['deriveBits']);
    return { privateKey: pair.privateKey, publicRaw: new Uint8Array(await crypto.subtle.exportKey('raw', pair.publicKey)) };
  }
  if ('privateKey' in given) {
    return { privateKey: given.privateKey, publicRaw: new Uint8Array(await crypto.subtle.exportKey('raw', given.publicKey)) };
  }
  const { publicRaw, privateJwk } = given;
  if (publicRaw.length !== 65 || privateJwk.x !== b64urlEncode(publicRaw.subarray(1, 33)) || privateJwk.y !== b64urlEncode(publicRaw.subarray(33))) {
    throw new TypeError('as_key_pair');
  }
  return { privateKey: await crypto.subtle.importKey('jwk', privateJwk, ECDH_P256, false, ['deriveBits']), publicRaw };
}

/**
 * جسم الإشعار بـaes128gcm: salt(16) ‖ rs=4096 (uint32 BE) ‖ idlen=65 ‖ as_public(65) ‖ AES-128-GCM(الحمولة ‖ 0x02) بوسمه (16).
 * uaPublicB64 وauthB64 مفتاحا الاشتراك (p256dh وauth) بـbase64url. مفتاح المُرسِل والـsalt جديدان لكلّ رسالة ما لم يُحقنا.
 */
export async function encryptPayload(plaintext: Uint8Array, uaPublicB64: string, authB64: string, opts: EncryptOptions = {}): Promise<Bytes> {
  if (plaintext.length > MAX_PLAINTEXT) throw new WebPushError('too_large');
  const uaPublic = decodeExact(uaPublicB64, 65, 'bad_keys');
  const authSecret = decodeExact(authB64, 16, 'bad_keys');
  // على المنحنى قبل الاستيراد: لا يرفضها كلّ WebCrypto هناك (onP256).
  if (!onP256(uaPublic)) throw new WebPushError('bad_keys');
  let uaKey: CryptoKey;
  try {
    uaKey = await crypto.subtle.importKey('raw', uaPublic, ECDH_P256, false, []);
  } catch {
    throw new WebPushError('bad_keys');
  }
  const salt = opts.salt ?? crypto.getRandomValues(new Uint8Array(16));
  if (salt.length !== 16) throw new TypeError('salt');
  const sender = await senderKeys(opts.asKeyPair);
  const ecdhSecret = new Uint8Array(await crypto.subtle.deriveBits({ name: 'ECDH', public: uaKey }, sender.privateKey, 256));
  const { cek, nonce } = await webpushKeys(ecdhSecret, authSecret, uaPublic, sender.publicRaw, salt);
  const aes = await crypto.subtle.importKey('raw', cek, { name: 'AES-GCM' }, false, ['encrypt']);
  const sealed = new Uint8Array(
    await crypto.subtle.encrypt({ name: 'AES-GCM', iv: nonce, tagLength: 128 }, aes, concat(plaintext, PADDING_DELIMITER)),
  );
  const header = new Uint8Array(21 + sender.publicRaw.length);
  header.set(salt, 0);
  new DataView(header.buffer).setUint32(16, RECORD_SIZE);
  header[20] = sender.publicRaw.length;
  header.set(sender.publicRaw, 21);
  return concat(header, sealed);
}

// ------------------------------------------------------------------ VAPID (RFC 8292)

const ECDSA_P256 = { name: 'ECDSA', namedCurve: 'P-256' } as const;
const ES256 = { name: 'ECDSA', hash: 'SHA-256' } as const;
/** عمر الـJWT: ساعة (الحدّ 24 ساعة في RFC 8292 §2)، والتشغيل كلّه أقصر منها بكثير. */
export const VAPID_TTL_SECONDS = 3600;

export interface VapidSigner {
  /** المفتاح العامّ كما ضُبط (k)، وهو نفسه الذي اشترك به الهاتف. */
  readonly publicKey: string;
  readonly key: CryptoKey;
}

/** JWK لمفتاح VAPID: x وy من النقطة العامّة غير المضغوطة (0x04 ‖ x ‖ y)، وd العدد الخاصّ (32 بايتاً) إن أُعطي. */
export function vapidJwk(publicB64: string, privateB64?: string): JsonWebKey {
  const point = decodeExact(publicB64, 65, 'bad_vapid');
  // على المنحنى، وبالشكل القانونيّ وحده (بلا حشو ولا بتّات زائدة): k يُقارن بمفتاح القاعدة حرفاً.
  if (!onP256(point) || b64urlEncode(point) !== publicB64) throw new WebPushError('bad_vapid');
  const jwk: JsonWebKey = { kty: 'EC', crv: 'P-256', x: b64urlEncode(point.subarray(1, 33)), y: b64urlEncode(point.subarray(33)) };
  if (privateB64 !== undefined) {
    const d = decodeExact(privateB64, 32, 'bad_vapid');
    if (b64urlEncode(d) !== privateB64) throw new WebPushError('bad_vapid');
    jwk.d = privateB64;
  }
  return jwk;
}

/**
 * مفتاح التوقيع من سرَّي الوظيفة، بعد التحقّق أنّ الزوج مفتاحٌ واحد: توقيعٌ يُتحقَّق بالعامّ. فزوجٌ مخلوط يُرفض قبل أيّ حجز،
 * لا أن ترفض كلّ خدمة كلّ إشعار (403) والخلل في إعدادنا.
 */
export async function importVapid(publicB64: string, privateB64: string): Promise<VapidSigner> {
  const jwk = vapidJwk(publicB64, privateB64);
  try {
    const key = await crypto.subtle.importKey('jwk', jwk, ECDSA_P256, false, ['sign']);
    const verifier = await crypto.subtle.importKey('raw', decodeExact(publicB64, 65, 'bad_vapid'), ECDSA_P256, false, ['verify']);
    const probe = utf8('vapid key pair');
    const signature = await crypto.subtle.sign(ES256, key, probe);
    if (signature.byteLength === 64 && (await crypto.subtle.verify(ES256, verifier, signature, probe))) return { publicKey: publicB64, key };
  } catch {
    // رميُ الاستيراد أو التوقيع أو التحقّق (والبيئات تختلف في أيّها يرمي) مفتاحٌ لا يصلح كذلك.
  }
  throw new WebPushError('bad_vapid');
}

/**
 * رأس Authorization: «vapid t=<jwt>, k=<المفتاح العامّ>». الرأس {"typ":"JWT","alg":"ES256"}، والمطالبات aud (أصل النقطة) وexp (بعد ساعة)
 * وsub، والتوقيع ECDSA P-256 بـSHA-256 كما يعطيه WebCrypto (r ‖ s، 64 بايتاً) وهو شكل JWS نفسه.
 */
export async function vapidAuthorization(endpoint: string, subject: string, signer: VapidSigner, nowSeconds: number): Promise<string> {
  const segment = (value: unknown): string => b64urlEncode(utf8(JSON.stringify(value)));
  const claims = { aud: new URL(endpoint).origin, exp: Math.floor(nowSeconds) + VAPID_TTL_SECONDS, sub: subject };
  const input = `${segment({ typ: 'JWT', alg: 'ES256' })}.${segment(claims)}`;
  const signature = new Uint8Array(await crypto.subtle.sign(ES256, signer.key, utf8(input)));
  if (signature.length !== 64) throw new WebPushError('bad_vapid');
  return `vapid t=${input}.${b64urlEncode(signature)}, k=${signer.publicKey}`;
}

/** رأس واحد لكلّ أصل في التشغيل (الوعد نفسه، فالإرسال المتوازي إلى أصلٍ واحد لا يوقّع مرّتين). */
export function vapidAuthorizer(signer: VapidSigner, subject: string, nowSeconds: number): (endpoint: string) => Promise<string> {
  const byAudience = new Map<string, Promise<string>>();
  return (endpoint) => {
    const audience = new URL(endpoint).origin;
    let header = byAudience.get(audience);
    if (header === undefined) {
      header = vapidAuthorization(endpoint, subject, signer, nowSeconds);
      byAudience.set(audience, header);
    }
    return header;
  };
}

// ------------------------------------------------------------------ النقاط المسموحة

/**
 * خدمات الإشعارات المعروفة وحدها، ومسارٌ من حروف ASCII الظاهرة: النمط حرفاً كقيد endpoint في الهجرة 0045 (والفحص يقارنهما). FCM ونقاط Chrome
 * القديمة (jmt17.google.com)، وMozilla، ونطاقات Apple كلّها (*.push.apple.com كما توصي Apple)، وWNS.
 * ولا منفذ ولا اسم آخر، فلا يصير نداء الوظيفة طلباً إلى غير خدمة إشعارات.
 */
export const ENDPOINT_PATTERN =
  '^https://(fcm\\.googleapis\\.com|jmt17\\.google\\.com|updates\\.push\\.services\\.mozilla\\.com|[a-z0-9-]+\\.push\\.apple\\.com|[a-z0-9-]+\\.notify\\.windows\\.com)/[!-~]*$';
export const ENDPOINT_MAX = 1024;
const ENDPOINT_RE = new RegExp(ENDPOINT_PATTERN);

export function endpointAllowed(url: unknown): url is string {
  return typeof url === 'string' && url.length <= ENDPOINT_MAX && ENDPOINT_RE.test(url);
}
