// «إشعار المساء» (0045، العقد docs/plans/0045/contract-0045.md §المُرسِل): وظيفة الحافّة evening-push محزومةً من مصدرها بـesbuild
// ومفحوصةً في Node. وWebCrypto في Deno 2.9 غيره في موضعين مقيسَين، فلا يتّكئ فحصٌ على أيّهما: ECDSA هناك حتميّ (RFC 6979) وهنا
// عشوائيّ، ونقطةٌ خارج المنحنى تُقبل هناك عند الاستيراد وتُرفض هنا (فبيئةٌ متساهلة تُحاكى بالترقيع).
// ١. متّجه RFC 8291 (§5 والملحق A) بايتاً ببايت ومرحلةً مرحلة؛ القيم من نصّ https://www.rfc-editor.org/rfc/rfc8291.txt بلا مسافات.
// ٢. فكٌّ مستقلّ لما نشفّره: HKDF من WebCrypto لا HMAC الوحدة، وBuffer لا base64url الوحدة؛ والفاكّ نفسه مصدَّقٌ بجسم RFC.
// ٣. VAPID (RFC 8292): الرأس والمطالبات حرفاً، والتوقيع يُتحقَّق بالمفتاح العامّ ويسقط بغيره، ومثال RFC 8292 §2.4 نفسه.
// ٤. النقاط المسموحة = نمط الهجرة، وrun() وhandle() بـfetch مزيّف وساعة محقونة: كلّ رمز، والمهل، والدفعات، والرؤوس، والتوازي،
//    ولا نقطة ولا مفتاح ولا نصّ إشعار في الملخّص ولا في السجلّ.
import { loadSrc } from './load-src.mjs';

/** RFC 8291 §5 والملحق A (base64url بلا مسافات). */
export const RFC8291 = {
  plaintext: 'V2hlbiBJIGdyb3cgdXAsIEkgd2FudCB0byBiZSBhIHdhdGVybWVsb24',
  asPublic: 'BP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A8',
  asPrivate: 'yfWPiYE-n46HLnH0KqZOF1fJJU3MYrct3AELtAQ-oRw',
  uaPublic: 'BCVxsr7N_eNgVRqvHtD0zTZsEc6-VV-JvLexhqUzORcxaOzi6-AYWXvTBHm4bjyPjs7Vd8pZGH6SRpkNtoIAiw4',
  uaPrivate: 'q1dXpw3UpT5VOmu_cf_v6ih07Aems3njxI-JWgLcM94',
  salt: 'DGv6ra1nlYgDCS1FRnbzlw',
  authSecret: 'BTBZMqHH6r4Tts7J_aSIgg',
  ecdhSecret: 'kyrL1jIIOHEzg3sM2ZWRHDRB62YACZhhSlknJ672kSs',
  prkKey: 'Snr3JMxaHVDXHWJn5wdC52WjpCtd2EIEGBykDcZW32k',
  keyInfo:
    'V2ViUHVzaDogaW5mbwAEJXGyvs3942BVGq8e0PTNNmwRzr5VX4m8t7GGpTM5FzFo7OLr4BhZe9MEebhuPI-OztV3ylkYfpJGmQ22ggCLDgT-M_SrDepxkU21WCP3O1SUj0EwbZIHMtu5pZpTKGSCIA5Zent7wmC6HCJ5mFgJkuk5cwAvMBKiiujwa7t45ewP',
  ikm: 'S4lYMb_L0FxCeq0WhDx813KgSYqU26kOyzWUdsXYyrg',
  prk: '09_eUZGrsvxChDCGRCdkLiDXrReGOEVeSCdCcPBSJSc',
  cekInfo: 'Q29udGVudC1FbmNvZGluZzogYWVzMTI4Z2NtAA',
  cek: 'oIhVW04MRdy2XN9CiKLxTg',
  nonceInfo: 'Q29udGVudC1FbmNvZGluZzogbm9uY2UA',
  nonce: '4h_95klXJ5E_qnoN',
  header: 'DGv6ra1nlYgDCS1FRnbzlwAAEABBBP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A8',
  padded: 'V2hlbiBJIGdyb3cgdXAsIEkgd2FudCB0byBiZSBhIHdhdGVybWVsb24C',
  ciphertext: '8pfeW0KbunFT06SuDKoJH9Ql87S1QUrdirN6GcG7sFz1y1sqLgVi1VhjVkHsUoEsbI_0LpXMuGvnzQ',
  body: 'DGv6ra1nlYgDCS1FRnbzlwAAEABBBP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A_yl95bQpu6cVPTpK4Mqgkf1CXztLVBSt2Ks3oZwbuwXPXLWyouBWLVWGNWQexSgSxsj_Qulcy4a-fN',
};

/** RFC 8292 §2.4 (الشكلان 1 و2): JWT المثال ومفتاحه، وJWK المفتاح نفسه. */
export const RFC8292 = {
  t: 'eyJ0eXAiOiJKV1QiLCJhbGciOiJFUzI1NiJ9.eyJhdWQiOiJodHRwczovL3B1c2guZXhhbXBsZS5uZXQiLCJleHAiOjE0NTM1MjM3NjgsInN1YiI6Im1haWx0bzpwdXNoQGV4YW1wbGUuY29tIn0.i3CYb7t4xfxCDquptFOepC9GAu_HLGkMlMuCGSK2rpiUfnK9ojFwDXb1JrErtmysazNjjvW2L9OkSSHzvoD1oA',
  k: 'BA1Hxzyi1RUM1b5wjxsn7nGxAszw2u61m164i3MrAIxHF6YK5h4SDYic-dRuU_RCPCfA5aq9ojSwk5Y2EmClBPs',
  x: 'DUfHPKLVFQzVvnCPGyfucbECzPDa7rWbXriLcysAjEc',
  y: 'F6YK5h4SDYic-dRuU_RCPCfA5aq9ojSwk5Y2EmClBPs',
  aud: 'https://push.example.net',
  exp: 1453523768,
  sub: 'mailto:push@example.com',
};

/** نمط قيد endpoint في العقد، بشرطةٍ مائلة واحدة (String.raw): تمثيلٌ مستقلّ عن السلسلة المضاعفة في webpush.ts. */
export const CONTRACT_PATTERN = String.raw`^https://(fcm\.googleapis\.com|jmt17\.google\.com|updates\.push\.services\.mozilla\.com|[a-z0-9-]+\.push\.apple\.com|[a-z0-9-]+\.notify\.windows\.com)/[!-~]*$`;

const subtle = globalThis.crypto.subtle;
const ECDH = { name: 'ECDH', namedCurve: 'P-256' };
const ECDSA = { name: 'ECDSA', namedCurve: 'P-256' };
const ES256 = { name: 'ECDSA', hash: 'SHA-256' };

const SUPA = 'https://project-ref.supabase.co';
// مفتاحان مزيّفان بشكلَي المفتاحين لا أكثر: الـJWT يُبنى وقت الفحص (كـfakeJwt في repo.test وenv-guard)، والسرّيّ عيّنة env-guard نفسها.
const fakeJwt = (payload) => [{ alg: 'HS256', typ: 'JWT' }, payload].map((part) => Buffer.from(JSON.stringify(part)).toString('base64url')).join('.') + '.signature';
const LEGACY_KEY = fakeJwt({ role: 'service_role' });
const NEW_KEY = 'sb_secret_abcdefghij12';
const SUBJECT = 'https://www.dawajin.space';
const FCM = (id) => `https://fcm.googleapis.com/fcm/send/${id}`;
const MOZ = (id) => `https://updates.push.services.mozilla.com/wpush/v2/${id}`;
const APPLE = (id) => `https://web.push.apple.com/${id}`;
const WNS = (id) => `https://wns2-par02p.notify.windows.com/w/?token=${id}`;
const NUL = String.fromCharCode(0);
const EMOJI = String.fromCodePoint(0x1f600);

const b64d = (value) => new Uint8Array(Buffer.from(value, 'base64url'));
const b64e = (bytes) => Buffer.from(bytes).toString('base64url');
const bytesOf = (...parts) => new Uint8Array(Buffer.concat(parts.map((part) => (typeof part === 'string' ? Buffer.from(part, 'utf8') : Buffer.from(part)))));
const asText = (bytes) => Buffer.from(bytes).toString('utf8');
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const json = (status, body) =>
  new Response(typeof body === 'string' ? body : JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
const lower = (headers) => Object.fromEntries(new Headers(headers));

const jwkFor = (publicB64, d) => {
  const raw = b64d(publicB64);
  return { kty: 'EC', crv: 'P-256', x: b64e(raw.subarray(1, 33)), y: b64e(raw.subarray(33)), ...(d === undefined ? {} : { d }) };
};

async function failure(promise) {
  try {
    await promise;
    return null;
  } catch (error) {
    return error;
  }
}

/** اشتراكٌ كما يصنعه الهاتف: زوج ECDH P-256 وسرّ auth (16 بايتاً). */
async function newReceiver() {
  const pair = await subtle.generateKey(ECDH, true, ['deriveBits']);
  const publicRaw = new Uint8Array(await subtle.exportKey('raw', pair.publicKey));
  const auth = globalThis.crypto.getRandomValues(new Uint8Array(16));
  return { privateKey: pair.privateKey, publicRaw, auth, p256dh: b64e(publicRaw), authB64: b64e(auth) };
}

async function newVapid() {
  const pair = await subtle.generateKey(ECDSA, true, ['sign', 'verify']);
  const jwk = await subtle.exportKey('jwk', pair.privateKey);
  return { publicKey: b64e(bytesOf([4], b64d(jwk.x), b64d(jwk.y))), privateKey: jwk.d, jwk };
}

async function hkdf(salt, ikm, info, length) {
  const key = await subtle.importKey('raw', ikm, 'HKDF', false, ['deriveBits']);
  return new Uint8Array(await subtle.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt, info }, key, length * 8));
}

/** فكٌّ مستقلّ كما يفكّه الهاتف (RFC 8291 §3.4 من جهة المستقبِل، وإطار RFC 8188 §2). */
async function openPush(body, receiver) {
  const view = new DataView(body.buffer, body.byteOffset, body.byteLength);
  const salt = body.slice(0, 16);
  const rs = view.getUint32(16);
  const idlen = body[20];
  const asPublic = body.slice(21, 21 + idlen);
  const sealed = body.slice(21 + idlen);
  const asKey = await subtle.importKey('raw', asPublic, ECDH, false, []);
  const ecdh = new Uint8Array(await subtle.deriveBits({ name: 'ECDH', public: asKey }, receiver.privateKey, 256));
  const ikm = await hkdf(receiver.auth, ecdh, bytesOf('WebPush: info', [0], receiver.publicRaw, asPublic), 32);
  const cek = await hkdf(salt, ikm, bytesOf('Content-Encoding: aes128gcm', [0]), 16);
  const nonce = await hkdf(salt, ikm, bytesOf('Content-Encoding: nonce', [0]), 12);
  const aes = await subtle.importKey('raw', cek, 'AES-GCM', false, ['decrypt']);
  const record = new Uint8Array(await subtle.decrypt({ name: 'AES-GCM', iv: nonce, tagLength: 128 }, aes, sealed));
  let end = record.length - 1;
  while (end >= 0 && record[end] === 0) end -= 1;
  if (end < 0 || record[end] !== 2) throw new Error('padding delimiter');
  return { rs, idlen, salt, asPublic, plaintext: record.slice(0, end) };
}

function parseAuthorization(header) {
  const match = /^vapid t=([A-Za-z0-9_-]+)\.([A-Za-z0-9_-]+)\.([A-Za-z0-9_-]+), k=([A-Za-z0-9_-]+)$/.exec(header ?? '');
  return match ? { head: match[1], claims: match[2], sig: match[3], k: match[4] } : null;
}

async function verifyJwt(parts, publicB64) {
  const key = await subtle.importKey('raw', b64d(publicB64), ECDSA, false, ['verify']);
  return subtle.verify(ES256, key, b64d(parts.sig), Buffer.from(`${parts.head}.${parts.claims}`));
}

// ------------------------------------------------------------------ ١. متّجه RFC 8291

async function rfcVector(t, wp) {
  const V = RFC8291;
  const ua = b64d(V.uaPublic);
  const as = b64d(V.asPublic);
  const uaPrivate = await subtle.importKey('jwk', jwkFor(V.uaPublic, V.uaPrivate), ECDH, false, ['deriveBits']);
  const asPublicKey = await subtle.importKey('raw', as, ECDH, true, []);
  // شرطٌ قبل الفحص: مدخلات RFC متّسقة في WebCrypto هذه البيئة.
  t.eq(b64e(new Uint8Array(await subtle.deriveBits({ name: 'ECDH', public: asPublicKey }, uaPrivate, 256))), V.ecdhSecret, 'RFC 8291: ECDH(ua_private, as_public) = ecdh_secret');

  const keys = await wp.webpushKeys(b64d(V.ecdhSecret), b64d(V.authSecret), ua, as, b64d(V.salt));
  t.eq(b64e(keys.prkKey), V.prkKey, 'RFC 8291 الملحق A: PRK_key');
  t.eq(b64e(keys.keyInfo), V.keyInfo, 'RFC 8291 الملحق A: key_info');
  t.eq(b64e(keys.ikm), V.ikm, 'RFC 8291 الملحق A: IKM');
  t.eq(b64e(keys.prk), V.prk, 'RFC 8291 الملحق A: PRK');
  t.eq(b64e(keys.cek), V.cek, 'RFC 8291 الملحق A: CEK');
  t.eq(b64e(keys.nonce), V.nonce, 'RFC 8291 الملحق A: NONCE');

  const injected = { publicRaw: as, privateJwk: jwkFor(V.asPublic, V.asPrivate) };
  const body = await wp.encryptPayload(b64d(V.plaintext), V.uaPublic, V.authSecret, { asKeyPair: injected, salt: b64d(V.salt) });
  t.eq(b64e(body), V.body, 'RFC 8291 §5: الجسم بايتاً ببايت');
  t.eq(b64e(body.subarray(0, 86)), V.header, 'RFC 8291 الملحق A: الرأس (86 بايتاً)');
  t.eq(b64e(body.subarray(86)), V.ciphertext, 'RFC 8291 الملحق A: النصّ المشفَّر بوسمه');
  // 86 رأساً + 41 حمولةً + 1 فاصلاً + 16 وسماً (ومثال HTTP في §5 يكتب Content-Length: 145).
  t.eq(body.length, 86 + 41 + 1 + 16, 'RFC 8291: طول الجسم 144');

  const pair = { privateKey: await subtle.importKey('jwk', jwkFor(V.asPublic, V.asPrivate), ECDH, false, ['deriveBits']), publicKey: asPublicKey };
  const fromPair = await wp.encryptPayload(b64d(V.plaintext), V.uaPublic, V.authSecret, { asKeyPair: pair, salt: b64d(V.salt) });
  t.eq(b64e(fromPair), V.body, 'RFC 8291 §5: الجسم نفسه بزوج CryptoKeyPair');

  const opened = await openPush(b64d(V.body), { privateKey: uaPrivate, publicRaw: ua, auth: b64d(V.authSecret) });
  t.eq(b64e(opened.plaintext), V.plaintext, 'الفاكّ المستقلّ يقرأ جسم RFC');
  t.eq(asText(opened.plaintext), 'When I grow up, I want to be a watermelon', 'الفاكّ المستقلّ: نصّ RFC');
  t.eq(b64e(bytesOf(opened.plaintext, [2])), V.padded, 'RFC 8291 الملحق A: الحمولة ‖ 0x02');
  t.eq(b64e(bytesOf('Content-Encoding: aes128gcm', [0])), V.cekInfo, 'RFC 8291 الملحق A: cek_info');
  t.eq(b64e(bytesOf('Content-Encoding: nonce', [0])), V.nonceInfo, 'RFC 8291 الملحق A: nonce_info');
}

// ------------------------------------------------------------------ ٢. ذهاباً وإياباً، والحدود

async function roundTrip(t, wp) {
  t.eq(wp.MAX_PLAINTEXT, 2800, 'حدّ الحمولة 2,800 بايت (دون 2,912 لـFirefox على أندرويد)');
  t.eq(wp.RECORD_SIZE, 4096, 'rs = 4096');

  const receiver = await newReceiver();
  const line = 'قاعة البيّاض (2): الهلاكات 12 · الطيور الحيّة 4,980 · العلف المرسل 1,250 كغم · لقاحات الغد: نيوكاسل. ';
  let arabic = '';
  while (Buffer.byteLength(arabic + line) <= 2800) arabic += line;
  const plain = new TextEncoder().encode(arabic);
  t.ok(plain.length > 2600 && plain.length <= 2800, `حمولة عربيّة قرب الحدّ (${plain.length})`);
  const body = await wp.encryptPayload(plain, receiver.p256dh, receiver.authB64);
  const opened = await openPush(body, receiver);
  t.eq(asText(opened.plaintext), arabic, 'الفاكّ المستقلّ يعيد الحمولة العربيّة حرفاً');
  t.eq(opened.rs, 4096, 'الرأس: rs = 4096');
  t.eq(opened.idlen, 65, 'الرأس: idlen = 65');
  t.eq(opened.asPublic[0], 4, 'الرأس: as_public نقطةٌ غير مضغوطة');
  t.ok(b64e(opened.asPublic) !== receiver.p256dh, 'مفتاح المُرسِل غير مفتاح الهاتف');
  t.eq(body.length, 86 + plain.length + 1 + 16, 'الطول = الرأس + الحمولة + الفاصل + الوسم');

  const again = await wp.encryptPayload(plain, receiver.p256dh, receiver.authB64);
  const reopened = await openPush(again, receiver);
  t.ok(b64e(reopened.salt) !== b64e(opened.salt), 'salt جديد لكلّ رسالة');
  t.ok(b64e(reopened.asPublic) !== b64e(opened.asPublic), 'مفتاح مؤقّت جديد لكلّ رسالة');
  t.eq(asText(reopened.plaintext), arabic, 'الرسالة الثانية تُفكّ كذلك');

  const edge = new Uint8Array(2800).fill(0x61);
  const edgeOpened = await openPush(await wp.encryptPayload(edge, receiver.p256dh, receiver.authB64), receiver);
  t.eq(edgeOpened.plaintext.length, 2800, '2,800 بايت تُقبل وتُفكّ');
  const tooLarge = await failure(wp.encryptPayload(new Uint8Array(2801), receiver.p256dh, receiver.authB64));
  t.eq(tooLarge?.name, 'WebPushError', '2,801 بايت: خطأٌ مسمّى');
  t.eq(tooLarge?.code, 'too_large', '2,801 بايت: too_large');

  const badKeys = [
    ['p256dh 64 بايتاً', b64e(receiver.publicRaw.subarray(1)), receiver.authB64],
    ['p256dh مضغوط (0x03)', b64e(bytesOf([3], receiver.publicRaw.subarray(1))), receiver.authB64],
    ['p256dh ليست على المنحنى', b64e(bytesOf([4], new Uint8Array(64).fill(1))), receiver.authB64],
    ['p256dh بحرفٍ خارج الأبجديّة', `${receiver.p256dh.slice(0, 86)}+`, receiver.authB64],
    ['auth 15 بايتاً', receiver.p256dh, b64e(receiver.auth.subarray(1))],
    ['auth بحشو', receiver.p256dh, `${receiver.authB64}==`],
  ];
  for (const [label, p256dh, auth] of badKeys) {
    const error = await failure(wp.encryptPayload(plain.subarray(0, 10), p256dh, auth));
    t.eq(error?.code, 'bad_keys', `مفتاح اشتراك تالف (${label}): bad_keys`);
  }

  // onP256 بالحساب، والحَكَم WebCrypto نفسه: الاستيراد ثمّ الاشتقاق، فنقطةٌ خارج المنحنى ترمي في Node (عند الاستيراد) وفي Deno (عند الاشتقاق).
  // وp هنا بصيغته في FIPS 186-4 لا بالست عشريّ الذي في الوحدة؛ ونقطةٌ بـx صغير تُبنى بالجذر (p ≡ 3 بقياس 4) فيُبنى منها x + p.
  const P = (1n << 256n) - (1n << 224n) + (1n << 192n) + (1n << 96n) - 1n;
  const B = 0x5ac635d8aa3a93e7b3ebbd55769886bc651d06b0cc53b0f63bce3c3e27d2604bn;
  const big = (bytes) => BigInt(`0x${Buffer.from(bytes).toString('hex')}`);
  const point = (x, y) => bytesOf([4], Buffer.from(x.toString(16).padStart(64, '0'), 'hex'), Buffer.from(y.toString(16).padStart(64, '0'), 'hex'));
  const powMod = (base, exponent) => {
    let result = 1n;
    let square = base % P;
    for (let e = exponent; e > 0n; e >>= 1n) {
      if (e & 1n) result = (result * square) % P;
      square = (square * square) % P;
    }
    return result;
  };
  let small = null;
  for (let x = 1n; small === null; x += 1n) {
    const rhs = (x * x * x - 3n * x + B) % P;
    const root = powMod(rhs, (P + 1n) / 4n);
    if ((root * root) % P === rhs) small = { x, y: root };
  }
  const webCryptoAccepts = async (raw) => {
    try {
      const key = await subtle.importKey('raw', raw, ECDH, false, []);
      await subtle.deriveBits({ name: 'ECDH', public: key }, receiver.privateKey, 256);
      return true;
    } catch {
      return false;
    }
  };
  const ux = big(receiver.publicRaw.subarray(1, 33));
  const uy = big(receiver.publicRaw.subarray(33));
  const curvePoints = [
    ['نقطة الهاتف', receiver.publicRaw, true],
    ['(x, p − y)', point(ux, P - uy), true],
    [`x = ${small.x} وy جذرها`, point(small.x, small.y), true],
    ['(x, y + 1)', point(ux, uy + 1n), false],
    ['(x + p, y): ترميزٌ غير قانونيّ للنقطة نفسها', point(small.x + P, small.y), false],
    ['(0, 0)', point(0n, 0n), false],
  ];
  for (const [label, raw, expected] of curvePoints) {
    t.eq(wp.onP256(raw), expected, `onP256 ${label}: ${expected}`);
    t.eq(await webCryptoAccepts(raw), expected, `WebCrypto يوافقه (${label})`);
  }
  let generated = 0;
  for (let i = 0; i < 16; i += 1) if (wp.onP256((await newReceiver()).publicRaw)) generated += 1;
  t.eq(generated, 16, 'onP256: 16 نقطةً يولّدها WebCrypto كلّها على المنحنى');
  t.same([wp.onP256(receiver.publicRaw.subarray(1)), wp.onP256(bytesOf([3], receiver.publicRaw.subarray(1)))], [false, false], 'onP256: 64 بايتاً أو بادئة 0x03');

  // بيئةٌ تقبل النقطة الخارجة عند الاستيراد (كـDeno 2.9): onP256 يرفضها قبله، فلا يُشفَّر لمفتاحٍ لا يُفكّ.
  const offCurve = b64e(bytesOf([4], new Uint8Array(64).fill(1)));
  const realImport = subtle.importKey;
  subtle.importKey = function importKey(format, data, algorithm, ...rest) {
    if (format === 'raw' && algorithm?.name === 'ECDH' && b64e(data) === offCurve) return realImport.call(this, format, receiver.publicRaw, algorithm, ...rest);
    return realImport.call(this, format, data, algorithm, ...rest);
  };
  let lenient;
  try {
    lenient = await failure(wp.encryptPayload(plain.subarray(0, 10), offCurve, receiver.authB64));
  } finally {
    delete subtle.importKey;
  }
  t.eq(subtle.importKey, realImport, 'importKey أُعيد كما كان (التشفير)');
  t.eq(lenient?.code, 'bad_keys', 'نقطةٌ خارج المنحنى تقبلها البيئة عند الاستيراد: bad_keys');

  for (let length = 0; length <= 70; length += 1) {
    const bytes = globalThis.crypto.getRandomValues(new Uint8Array(length));
    const encoded = wp.b64urlEncode(bytes);
    if (encoded !== b64e(bytes) || b64e(wp.b64urlDecode(encoded)) !== b64e(bytes)) {
      t.ok(false, `base64url بطول ${length} = Buffer`);
      break;
    }
    if (length === 70) t.ok(true, 'base64url 0–70 بايتاً = Buffer ذهاباً وإياباً');
  }
  for (const bad of ['ab+c', 'ab/c', 'abc=', 'a', 'ab c']) t.throws(() => wp.b64urlDecode(bad), `base64url يرفض «${bad}»`);
}

// ------------------------------------------------------------------ ٣. VAPID

async function vapid(t, wp) {
  t.eq(wp.VAPID_TTL_SECONDS, 3600, 'exp بعد ساعة');
  const keys = await newVapid();
  const signer = await wp.importVapid(keys.publicKey, keys.privateKey);
  t.eq(signer.publicKey, keys.publicKey, 'المُوقِّع يحمل المفتاح العامّ كما ضُبط');

  const header = await wp.vapidAuthorization(FCM('abc:DEF_123'), SUBJECT, signer, 1_800_000_000.9);
  const parts = parseAuthorization(header);
  t.ok(parts !== null, 'الرأس: vapid t=<jwt>, k=<المفتاح>');
  t.eq(parts?.k, keys.publicKey, 'k = المفتاح العامّ');
  t.eq(Buffer.from(parts?.head ?? '', 'base64url').toString(), '{"typ":"JWT","alg":"ES256"}', 'رأس JWT حرفاً');
  t.eq(
    Buffer.from(parts?.claims ?? '', 'base64url').toString(),
    '{"aud":"https://fcm.googleapis.com","exp":1800003600,"sub":"https://www.dawajin.space"}',
    'مطالبات JWT حرفاً: aud الأصل وexp بعد ساعة وsub',
  );
  t.eq(b64d(parts?.sig ?? '').length, 64, 'التوقيع r ‖ s (64 بايتاً)');
  t.eq(await verifyJwt(parts, keys.publicKey), true, 'التوقيع يُتحقَّق بالمفتاح العامّ');
  const stranger = await newVapid();
  t.eq(await verifyJwt(parts, stranger.publicKey), false, 'ويسقط بمفتاحٍ آخر');
  const forged = b64e(Buffer.from('{"aud":"https://fcm.googleapis.com","exp":1900003600,"sub":"https://www.dawajin.space"}'));
  t.eq(await verifyJwt({ ...parts, claims: forged }, keys.publicKey), false, 'ويسقط بمطالبات مبدَّلة');

  for (const [endpoint, origin] of [
    [MOZ('gAAAAA'), 'https://updates.push.services.mozilla.com'],
    [APPLE('QGx9'), 'https://web.push.apple.com'],
    [WNS('BQYAAA%3d%3d'), 'https://wns2-par02p.notify.windows.com'],
  ]) {
    const claims = parseAuthorization(await wp.vapidAuthorization(endpoint, SUBJECT, signer, 1_800_000_000));
    t.eq(JSON.parse(Buffer.from(claims.claims, 'base64url').toString()).aud, origin, `aud = أصل النقطة (${origin})`);
  }

  // RFC 8292 §2.4: المدخل الموقَّع حرفاً كالمثال، وتوقيع المثال يُتحقَّق في WebCrypto (شكل JWS هو r ‖ s نفسه)، وJWK المثال من k.
  const rfc = parseAuthorization(await wp.vapidAuthorization(`${RFC8292.aud}/p/JzLQ3raZJfFBR0aqvOMsLrt54w4rJUsV`, RFC8292.sub, signer, RFC8292.exp - 3600));
  const [rfcHead, rfcClaims, rfcSig] = RFC8292.t.split('.');
  t.eq(`${rfc.head}.${rfc.claims}`, `${rfcHead}.${rfcClaims}`, 'RFC 8292 §2.4: المدخل الموقَّع حرفاً');
  t.eq(await verifyJwt({ head: rfcHead, claims: rfcClaims, sig: rfcSig }, RFC8292.k), true, 'RFC 8292 §2.4: توقيع المثال يُتحقَّق');
  const rfcJwk = wp.vapidJwk(RFC8292.k);
  t.same([rfcJwk.kty, rfcJwk.crv, rfcJwk.x, rfcJwk.y, rfcJwk.d], ['EC', 'P-256', RFC8292.x, RFC8292.y, undefined], 'RFC 8292 الشكل 2: JWK من k');

  // الخبء يُعدّ بنداءات التوقيع لا بعشوائيّة ECDSA: هو عشوائيّ في Node وحتميّ (RFC 6979) في Deno، فتطابق رأسين لا يعني خبءاً هناك.
  const realSign = subtle.sign;
  let signs = 0;
  subtle.sign = function sign(...args) {
    signs += 1;
    return realSign.apply(this, args);
  };
  let first;
  let second;
  let later;
  let mozilla;
  try {
    const authorize = wp.vapidAuthorizer(signer, SUBJECT, 1_800_000_000);
    first = authorize(FCM('first'));
    second = authorize(FCM('second'));
    await first;
    later = await authorize(FCM('third'));
    mozilla = parseAuthorization(await authorize(MOZ('fourth')));
  } finally {
    delete subtle.sign;
  }
  t.eq(subtle.sign, realSign, 'sign أُعيد كما كان');
  t.eq(signs, 2, 'أربعة رؤوس لأصلين: توقيعان فقط');
  t.ok(first === second, 'أصلٌ واحد: الوعد نفسه');
  t.eq(await second, later, 'أصلٌ واحد بعد اكتمال التوقيع: الرأس نفسه');
  t.eq(JSON.parse(Buffer.from(mozilla.claims, 'base64url').toString()).aud, 'https://updates.push.services.mozilla.com', 'أصلٌ آخر: رأسه');

  const last = keys.publicKey.at(-1);
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
  const loose = `${keys.publicKey.slice(0, -1)}${alphabet[alphabet.indexOf(last) | 1]}`;
  const bad = [
    ['عامٌّ 86 حرفاً', keys.publicKey.slice(0, 86), keys.privateKey],
    ['عامٌّ بحشو', `${keys.publicKey}=`, keys.privateKey],
    ['عامٌّ بتّاته الأخيرة غير صفر', loose, keys.privateKey],
    ['خاصٌّ 42 حرفاً', keys.publicKey, keys.privateKey.slice(0, 42)],
    ['زوجٌ مخلوط', keys.publicKey, stranger.privateKey],
    ['عامٌّ ليس على المنحنى', b64e(bytesOf([4], new Uint8Array(64).fill(1))), keys.privateKey],
  ];
  for (const [label, publicKey, privateKey] of bad) {
    const error = await failure(wp.importVapid(publicKey, privateKey));
    t.eq(error?.code, 'bad_vapid', `مفتاح VAPID تالف (${label}): bad_vapid`);
  }
  const offJwk = await failure(Promise.resolve().then(() => wp.vapidJwk(b64e(bytesOf([4], new Uint8Array(64).fill(1))))));
  t.eq(offJwk?.code, 'bad_vapid', 'vapidJwk: نقطةٌ خارج المنحنى bad_vapid بلا استيراد');
  t.ok(loose !== keys.publicKey && b64e(b64d(loose)) === keys.publicKey, 'العامّ غير القانونيّ يُفكّ إلى البايتات نفسها');

  // بيئةٌ تقبل JWK مخلوطاً (لا تقارن d بـx وy): الفحص بالتوقيع وحده يمسكه.
  const realImport = subtle.importKey;
  subtle.importKey = function importKey(format, data, ...rest) {
    if (format === 'jwk' && data.d === stranger.privateKey) return realImport.call(this, format, { ...data, x: stranger.jwk.x, y: stranger.jwk.y }, ...rest);
    return realImport.call(this, format, data, ...rest);
  };
  let lenient;
  try {
    lenient = await failure(wp.importVapid(keys.publicKey, stranger.privateKey));
  } finally {
    delete subtle.importKey;
  }
  t.eq(subtle.importKey, realImport, 'importKey أُعيد كما كان');
  t.eq(lenient?.code, 'bad_vapid', 'زوجٌ مخلوط تقبله البيئة: التوقيع بالعامّ يسقط فـbad_vapid');
}

// ------------------------------------------------------------------ ٤. النقاط المسموحة

function endpoints(t, wp) {
  t.eq(wp.ENDPOINT_PATTERN, CONTRACT_PATTERN, 'ENDPOINT_PATTERN = نمط العقد حرفاً');
  t.eq(wp.ENDPOINT_MAX, 1024, 'طول النقطة ≤ 1024');
  const allowed = [
    FCM('dGVzdA:APA91b'),
    MOZ('gAAAAABk'),
    APPLE('QGx9xYz'),
    WNS('BQYAAA%3d%3d'),
    'https://jmt17.google.com/fcm/send/abc',
    'https://api.push.apple.com/3/device/x',
    'https://sandbox.push.apple.com/x',
    'https://fcm.googleapis.com/',
    FCM('x'.repeat(1024 - FCM('').length)),
  ];
  for (const url of allowed) t.eq(wp.endpointAllowed(url), true, `مسموحة: ${url.slice(0, 60)}`);
  const refused = [
    'http://fcm.googleapis.com/fcm/send/x',
    'https://evil.example/x',
    'https://fcm.googleapis.com.evil.example/x',
    'https://fcm.googleapis.com:443/x',
    'https://fcm.googleapis.com',
    'https://FCM.googleapis.com/x',
    'https://fcmXgoogleapis.com/x',
    'https://webXpushXapple.com/x',
    'https://webxpush.apple.com/x',
    'https://push.apple.com/x',
    'https://a.b.push.apple.com/x',
    'https://web.push.apple.com.evil/x',
    'https://jmt17.google.com.evil.example/x',
    'https://jmt17xgoogle.com/x',
    'https://jmt18.google.com/x',
    'https://a.b.notify.windows.com/x',
    'https://notify.windows.com/x',
    'https://user@fcm.googleapis.com/x',
    'https://fcm.googleapis.com/a b',
    'https://fcm.googleapis.com/a\n',
    `https://fcm.googleapis.com/caf\u{e9}`,
    FCM('x'.repeat(1025 - FCM('').length)),
    null,
    42,
  ];
  for (const url of refused) t.eq(wp.endpointAllowed(url), false, `مرفوضة: ${JSON.stringify(url)?.slice(0, 60)}`);
}

// ------------------------------------------------------------------ ٥. run()

/** fetch مزيّف: push_claim من قائمة، وpush_done يعدّ كما تعدّ القاعدة، والباقي خدمات إشعارات بسلوكٍ لكلّ نقطة. */
function fakeNet({ claims = [], push = () => new Response(null, { status: 201 }), done } = {}) {
  const calls = { claim: [], done: [], push: [] };
  const fetch = async (url, init) => {
    if (url === `${SUPA}/rest/v1/rpc/push_claim`) {
      calls.claim.push({ headers: init.headers, body: init.body });
      const next = claims.length > 0 ? claims.shift() : { key: null, sends: [], more: false };
      return typeof next === 'function' ? next(init) : json(200, next);
    }
    if (url === `${SUPA}/rest/v1/rpc/push_done`) {
      const body = JSON.parse(init.body);
      calls.done.push({ headers: init.headers, body });
      if (done) return done(body, init);
      const count = { sent: 0, failed: 0, gone: 0, ignored: 0 };
      for (const result of body.p_results) {
        if (result.ok) count.sent += 1;
        else if (result.code === 404 || result.code === 410) count.gone += 1;
        else count.failed += 1;
      }
      return json(200, count);
    }
    calls.push.push({ url, init });
    return push(url, init);
  };
  return { fetch, calls };
}

const hang = (init) =>
  new Promise((_, reject) => init.signal.addEventListener('abort', () => reject(new DOMException('aborted', 'AbortError')), { once: true }));

const hangingBody = (init, status) =>
  new Response(
    new ReadableStream({
      start(controller) {
        controller.enqueue(new TextEncoder().encode('partial '));
        init.signal.addEventListener('abort', () => controller.error(new DOMException('aborted', 'AbortError')), { once: true });
      },
    }),
    { status },
  );

async function runs(t, fn) {
  t.same(
    [fn.CLAIM_LIMIT, fn.PUSH_CONCURRENCY, fn.PUSH_TIMEOUT_MS, fn.RPC_TIMEOUT_MS, fn.ROUND_WORST_MS, fn.RUN_BUDGET_MS, fn.DONE_BATCH, fn.ERROR_MAX, fn.RESPONSE_TEXT_MAX],
    [20, 8, 10_000, 15_000, 60_000, 110_000, 500, 300, 200],
    'الثوابت: 20 و8 و10 ث و15 ث و60 ث و110 ث و500 و300 و200',
  );
  // أسوأ دورة = نداءا القاعدة + موجات الإرسال، وآخر دورة تنتهي في الميزانيّة دون حدّ الوظيفة (150 ثانية) بهامش.
  t.eq(fn.ROUND_WORST_MS, 2 * fn.RPC_TIMEOUT_MS + fn.PUSH_TIMEOUT_MS * Math.ceil(fn.CLAIM_LIMIT / fn.PUSH_CONCURRENCY), 'أسوأ دورة من مهلها');
  t.ok(fn.RUN_BUDGET_MS + 30_000 <= 150_000, 'الميزانيّة دون حدّ الوظيفة بثلاثين ثانية على الأقلّ');
  const VAPID = await newVapid();
  const CONFIG = { supabaseUrl: SUPA, serviceKey: NEW_KEY, vapidPublic: VAPID.publicKey, vapidPrivate: VAPID.privateKey, vapidSubject: SUBJECT };
  const receivers = new Map();
  const payloadFor = (id) => ({
    v: 1,
    title: `مزرعة التجربة · خلاصة يوم 11/12/2026`,
    body: `الهلاكات: 12 · الطيور الحيّة: 4,980 (${id})`,
    url: '/halls/day?on=2026-12-11',
    tag: 'evening-2026-12-11',
    on: '2026-12-11',
  });
  const sendFor = async (id, endpoint, { topic = 'evening', ttl = 14_400 } = {}) => {
    const receiver = await newReceiver();
    receivers.set(endpoint, receiver);
    return { id, endpoint, p256dh: receiver.p256dh, auth: receiver.authB64, ttl, topic, payload: payloadFor(id) };
  };
  const runCase = async ({ config = {}, deps = {}, testsOnly = false, ...net } = {}) => {
    const fake = fakeNet(net);
    const logs = [];
    const summary = await fn.run(
      { ...CONFIG, ...config },
      { fetch: fake.fetch, now: () => Date.now(), log: (line) => logs.push(line), pushTimeoutMs: 150, rpcTimeoutMs: 300, ...deps },
      { testsOnly },
    );
    return { summary, calls: fake.calls, logs };
  };
  const counts = ({ ms, ...rest }) => (Number.isInteger(ms) && ms >= 0 ? rest : { ...rest, ms });

  // ٥.١ كلّ رمز في دورة واحدة.
  const long500 = `bad${NUL}\r\nthing ${'a'.repeat(189)}${EMOJI}${'z'.repeat(400)}`;
  const behaviour = new Map();
  const plan = [
    ['s201', FCM('ok201'), () => new Response('', { status: 201 }), { ok: true, code: 201, error: null }],
    ['s200', MOZ('ok200'), () => new Response(null, { status: 200 }), { ok: true, code: 200, error: null }],
    ['s202', APPLE('ok202'), () => new Response(null, { status: 202 }), { ok: true, code: 202, error: null }, { topic: null, ttl: 600 }],
    ['s404', WNS('gone404'), () => new Response('Not Found', { status: 404 }), { ok: false, code: 404, error: 'http_404: Not Found' }, { topic: '' }],
    ['s410', FCM('gone410'), () => new Response('push subscription has unsubscribed or expired.\n', { status: 410 }), { ok: false, code: 410, error: 'http_410: push subscription has unsubscribed or expired.' }],
    ['s403', APPLE('auth403'), () => json(403, { reason: 'BadJwtToken' }), { ok: false, code: 403, error: 'http_403: {"reason":"BadJwtToken"}' }],
    ['s500', MOZ('err500'), () => new Response(long500, { status: 500 }), { ok: false, code: 500, error: `http_500: bad thing ${'a'.repeat(189)}${EMOJI}` }],
    ['sSlow', FCM('slow'), (init) => hang(init), { ok: false, code: null, error: 'timeout' }],
    ['sNet', FCM('net'), () => Promise.reject(new TypeError('fetch failed')), { ok: false, code: null, error: 'network' }],
    ['s503', FCM('slowbody'), (init) => hangingBody(init, 503), { ok: false, code: 503, error: 'http_503' }],
    ['sEvil', 'https://evil.example/x', null, { ok: false, code: null, error: 'bad_endpoint' }],
    ['sHttp', 'http://fcm.googleapis.com/fcm/send/x', null, { ok: false, code: null, error: 'bad_endpoint' }],
    ['sLong', FCM('L'.repeat(1025 - FCM('').length)), null, { ok: false, code: null, error: 'bad_endpoint' }],
    ['s1024', FCM('E'.repeat(1024 - FCM('').length)), () => new Response(null, { status: 201 }), { ok: true, code: 201, error: null }],
    ['s301', MOZ('redirect'), () => new Response(null, { status: 301, headers: { Location: 'https://evil.example/' } }), { ok: false, code: 301, error: 'http_301' }],
  ];
  const sends = [];
  for (const [id, endpoint, act, , options] of plan) {
    sends.push(await sendFor(id, endpoint, options));
    if (act) behaviour.set(endpoint, act);
  }
  const main = await runCase({
    claims: [{ key: VAPID.publicKey, on: '2026-12-11', more: false, sends }],
    push: (url, init) => behaviour.get(url)(init),
  });
  t.eq(main.calls.claim.length, 1, 'دورة واحدة: نداء حجز واحد');
  t.eq(main.calls.claim[0]?.body, '{"p_limit":20,"p_tests_only":false}', 'push_claim: p_limit 20 وp_tests_only خطأ');
  t.eq(main.calls.done.length, 1, 'دورة واحدة: push_done واحد');
  const results = main.calls.done[0]?.body.p_results ?? [];
  t.same(results.map((result) => result.id), plan.map(([id]) => id), 'push_done: النتائج بترتيب الحجز');
  for (const [index, [id, , , expected]] of plan.entries()) t.same(results[index], { id, ...expected }, `النتيجة ${id}`);
  t.ok(results.every((result) => Object.keys(result).join() === 'id,ok,code,error'), 'push_done: أربع خانات لا غير');
  t.ok(!/[\u{D800}-\u{DFFF}]/u.test(results.find((result) => result.id === 's500')?.error ?? ''), 'القصّ لا يترك نصف زوجٍ بديل');
  // الترتيب بين الطلبات المتوازية غير مضمون: المقارنة مرتّبةً، وكلّ نقطةٍ مرّة.
  const fetched = main.calls.push.map((call) => call.url).sort();
  t.same(fetched, plan.filter(([, , act]) => act).map(([, endpoint]) => endpoint).sort(), 'fetch للنقاط المسموحة وحدها، مرّةً لكلّ واحدة');
  for (const call of main.calls.push) {
    const send = sends.find((item) => item.endpoint === call.url);
    const headers = lower(call.init.headers);
    const withTopic = typeof send.topic === 'string' && send.topic !== '';
    t.eq(
      Object.keys(headers).sort().join(),
      ['authorization', 'content-encoding', 'content-type', ...(withTopic ? ['topic'] : []), 'ttl', 'urgency'].join(),
      `${send.id}: الرؤوس بالضبط (Topic ${withTopic ? 'معه' : 'بلاه'})`,
    );
    t.same(
      [headers.ttl, headers.urgency, headers['content-encoding'], headers['content-type'], headers.topic],
      [String(send.ttl), 'normal', 'aes128gcm', 'application/octet-stream', withTopic ? send.topic : undefined],
      `${send.id}: TTL وUrgency وContent-Encoding وContent-Type وTopic`,
    );
    t.same([call.init.method, call.init.redirect, call.init.signal instanceof AbortSignal], ['POST', 'manual', true], `${send.id}: POST بلا تحويل وبمهلة`);
    const authorization = parseAuthorization(headers.authorization);
    t.eq(authorization?.k, VAPID.publicKey, `${send.id}: k = VAPID_PUBLIC_KEY`);
    t.eq(JSON.parse(Buffer.from(authorization?.claims ?? 'e30', 'base64url').toString()).aud, new URL(call.url).origin, `${send.id}: aud أصل النقطة`);
    t.eq(await verifyJwt(authorization, VAPID.publicKey), true, `${send.id}: التوقيع يُتحقَّق`);
    const opened = await openPush(call.init.body, receivers.get(call.url));
    t.eq(asText(opened.plaintext), JSON.stringify(send.payload), `${send.id}: ما وصل الخدمة يُفكّ بمفتاح الهاتف إلى الحمولة حرفاً`);
    t.eq(call.init.body.length, 86 + Buffer.byteLength(JSON.stringify(send.payload)) + 17, `${send.id}: طول الجسم`);
  }
  t.same(counts(main.summary), { ok: true, claimed: 15, sent: 4, failed: 9, gone: 2, ignored: 0, rounds: 1, more: false }, 'الملخّص: عدٌّ كما عدّته القاعدة');
  const dump = `${JSON.stringify(main.summary)}\n${main.logs.join('\n')}`;
  const leaks = ['https:', 'http:', 'googleapis', 'mozilla', 'apple', 'windows', VAPID.publicKey, VAPID.privateKey, 'خلاصة', 'الهلاكات', ...sends.map((send) => send.p256dh), ...sends.map((send) => send.auth)];
  t.eq(leaks.filter((needle) => dump.includes(needle)).length, 0, 'لا نقطة ولا مفتاح ولا نصّ في الملخّص والسجلّ');
  t.ok(/^evening-push ok rounds=1 claimed=15 sent=4 failed=9 gone=2 ignored=0 more=false ms=\d+$/.test(main.logs.at(-1) ?? ''), 'سطر السجلّ الأخير عدٌّ وحده');

  // ٥.٢ مفتاح القاعدة غير مفتاح الوظيفة: لا إرسال، وكلّ المحجوز key_mismatch، ويقف ولو قالت القاعدة إنّ وراءه المزيد.
  const other = await newVapid();
  const mismatched = [await sendFor('m1', FCM('m1')), await sendFor('m2', MOZ('m2')), await sendFor('m3', 'https://evil.example/m3')];
  const mismatch = await runCase({ claims: [{ key: other.publicKey, on: '2026-12-11', more: true, sends: mismatched }] });
  t.eq(mismatch.calls.push.length, 0, 'key_mismatch: لا fetch لأيّ نقطة');
  t.eq(mismatch.calls.claim.length, 1, 'key_mismatch: يقف بعد الحجز الأوّل');
  t.same(
    mismatch.calls.done[0]?.body.p_results,
    mismatched.map((send) => ({ id: send.id, ok: false, code: null, error: 'key_mismatch' })),
    'key_mismatch: كلّ المحجوز يُبلَّغ',
  );
  t.same(counts(mismatch.summary), { ok: false, claimed: 3, sent: 0, failed: 3, gone: 0, ignored: 0, rounds: 1, more: false, error: 'key_mismatch' }, 'key_mismatch: الملخّص');

  // ٥.٣ لا مفتاح بالخادم: لا شيء يُفعل.
  const idle = await runCase({ claims: [{ key: null, sends: [], more: false }] });
  t.same([idle.calls.claim.length, idle.calls.done.length, idle.calls.push.length], [1, 0, 0], 'key null: حجزٌ واحد ولا شيء بعده');
  t.same(counts(idle.summary), { ok: true, claimed: 0, sent: 0, failed: 0, gone: 0, ignored: 0, rounds: 1, more: false }, 'key null: ملخّصٌ صفر');

  // ٥.٤ more: دورتان.
  const twice = await runCase({
    claims: [
      { key: VAPID.publicKey, more: true, sends: [await sendFor('r1', FCM('r1'))] },
      { key: VAPID.publicKey, more: false, sends: [await sendFor('r2', MOZ('r2')), await sendFor('r3', APPLE('r3'))] },
    ],
  });
  t.same([twice.calls.claim.length, ...twice.calls.done.map((call) => call.body.p_results.length)], [2, 1, 2], 'more ثمّ لا: حجزان وبلاغان');
  t.same(counts(twice.summary), { ok: true, claimed: 3, sent: 3, failed: 0, gone: 0, ignored: 0, rounds: 2, more: false }, 'more: الملخّص');

  // ٥.٥ الميزانيّة: لا تبدأ دورة لا تتّسع لأسوأ حالاتها (الساعة محقونة، كلّ حجزٍ 25 ثانية؛ والحدّ نفسه يُقبل: 50 + 60 = 110).
  let clock = 5_000_000;
  const endless = () => {
    clock += 25_000;
    return json(200, { key: VAPID.publicKey, more: true, sends: [{ id: `d${clock}`, endpoint: 'https://evil.example/', p256dh: 'x', auth: 'y', ttl: 1, topic: null, payload: {} }] });
  };
  const deadline = await runCase({ claims: Array.from({ length: 12 }, () => endless), deps: { now: () => clock } });
  t.eq(deadline.calls.claim.length, 3, 'الميزانيّة: ثلاث دورات (0 و25 و50 ثانية) ولا رابعة عند 75 (75 + 60 > 110)');
  t.same(counts(deadline.summary), { ok: true, claimed: 3, sent: 0, failed: 3, gone: 0, ignored: 0, rounds: 3, more: true }, 'الميزانيّة: more صادق');
  t.eq(deadline.summary.ms, 75_000, 'الميزانيّة: ms من الساعة المحقونة');

  // ٥.٦ رؤوس القاعدة: المفتاح القديم JWT في الرأسين، والجديد في apikey وحده.
  for (const [label, serviceKey, bearer, url] of [
    ['JWT قديم', LEGACY_KEY, `Bearer ${LEGACY_KEY}`, SUPA],
    ['sb_secret_ جديد', NEW_KEY, undefined, `${SUPA}//`],
  ]) {
    const keyed = await runCase({ config: { serviceKey, supabaseUrl: url }, claims: [{ key: VAPID.publicKey, more: false, sends: [await sendFor(`k-${label}`, FCM(`k${bearer ? 1 : 2}`))] }] });
    t.same([keyed.calls.claim.length, keyed.calls.done.length], [1, 1], `${label}: الحجز والبلاغ إلى /rest/v1/rpc/ (والشرطة الأخيرة في العنوان تُطوى)`);
    for (const call of [...keyed.calls.claim, ...keyed.calls.done]) {
      const headers = lower(call.headers);
      t.same([headers.apikey, headers['content-type'], headers.authorization], [serviceKey, 'application/json', bearer], `${label}: apikey${bearer ? ' وAuthorization' : ' وحده'}`);
    }
  }

  // ٥.٧ push_done بدفعات ≤ 500.
  const many = Array.from({ length: 1203 }, (_, index) => ({ id: `b${index}`, endpoint: `https://evil.example/${index}`, p256dh: 'x', auth: 'y', ttl: 1, topic: null, payload: {} }));
  const batched = await runCase({ claims: [{ key: VAPID.publicKey, more: false, sends: many }] });
  t.same(batched.calls.done.map((call) => call.body.p_results.length), [500, 500, 203], 'push_done: 500 و500 و203');
  t.same(batched.calls.done.flatMap((call) => call.body.p_results.map((result) => result.id)), many.map((send) => send.id), 'push_done: كلّ معرّف مرّةً بترتيبه');
  t.same(counts(batched.summary), { ok: true, claimed: 1203, sent: 0, failed: 1203, gone: 0, ignored: 0, rounds: 1, more: false }, 'الدفعات: العدّ مجموعاً');

  // ٥.٨ أخطاء القاعدة: لا رمي، والرمز بلا نصّ.
  const failing = [
    ['push_claim 500 برمزه ورسالةٍ معرِّفة', { claims: [() => json(500, { code: 'P0001', message: 'push_forbidden', details: 'Failing row contains (https://fcm.googleapis.com/fcm/send/x)', hint: 'تلميح' })] }, 'rpc:push_claim:500:P0001:push_forbidden'],
    ['push_claim 400 برسالةٍ فيها قيم', { claims: [() => json(400, { code: '22023', message: 'invalid input: https://fcm.googleapis.com/x' })] }, 'rpc:push_claim:400:22023'],
    ['push_claim 404 بلا JSON', { claims: [() => new Response('<html>gateway</html>', { status: 404 })] }, 'rpc:push_claim:404'],
    ['push_claim ليس JSON', { claims: [() => new Response('not json', { status: 200 })] }, 'rpc:push_claim:shape'],
    ['push_claim null', { claims: [() => json(200, 'null')] }, 'rpc:push_claim:shape'],
    ['push_claim بلا معرّف', { claims: [{ key: VAPID.publicKey, more: false, sends: [{ endpoint: FCM('x') }] }] }, 'rpc:push_claim:shape'],
    ['push_claim sends ليست مصفوفة', { claims: [{ key: VAPID.publicKey, more: false, sends: {} }] }, 'rpc:push_claim:shape'],
    ['push_claim مفتاحٌ رقم', { claims: [{ key: 7, more: false, sends: [] }] }, 'rpc:push_claim:shape'],
    ['push_claim انقطاع', { claims: [() => Promise.reject(new TypeError('fetch failed'))] }, 'rpc:push_claim:network'],
    ['push_claim مهلة', { claims: [(init) => hang(init)], deps: { rpcTimeoutMs: 40 } }, 'rpc:push_claim:timeout'],
    ['push_done 503 برسالةٍ ليست معرِّفاً', { claims: [{ key: VAPID.publicKey, more: true, sends: [{ id: 'x1', endpoint: 'https://evil.example/' }] }], done: () => json(503, { message: 'upstream connect error' }) }, 'rpc:push_done:503'],
    ['push_done ليس كائناً', { claims: [{ key: VAPID.publicKey, more: true, sends: [{ id: 'x2', endpoint: 'https://evil.example/' }] }], done: () => json(200, '[]') }, 'rpc:push_done:shape'],
  ];
  for (const [label, scenario, error] of failing) {
    const outcome = await failure(
      runCase(scenario).then((value) => {
        if (value.summary.ok !== false || value.summary.error !== error || value.calls.claim.length !== 1 || value.calls.push.length !== 0) {
          throw new Error(`${JSON.stringify(value.summary)} claims=${value.calls.claim.length} push=${value.calls.push.length}`);
        }
      }),
    );
    t.eq(outcome?.message ?? null, null, `${label}: ${error}، حجزٌ واحد ولا إرسال`);
  }

  // ٥.٩ التوازي ثمانية بالضبط.
  let inflight = 0;
  let peak = 0;
  const parallel = await runCase({
    claims: [{ key: VAPID.publicKey, more: false, sends: await Promise.all(Array.from({ length: 20 }, (_, index) => sendFor(`c${index}`, FCM(`c${index}`)))) }],
    push: async () => {
      inflight += 1;
      peak = Math.max(peak, inflight);
      await sleep(15);
      inflight -= 1;
      return new Response(null, { status: 201 });
    },
  });
  t.eq(parallel.calls.push.length, 20, 'التوازي: عشرون إشعاراً');
  t.eq(peak, 8, 'التوازي: ثمانية في الطريق على الأكثر، وتبلغها');
  t.eq(parallel.summary.sent, 20, 'التوازي: كلّها وصلت');

  // ٥.١٠ إعداد VAPID تالف: لا حجز أصلاً (فلا تُستهلك محاولة).
  for (const [label, config] of [
    ['زوجٌ مخلوط', { vapidPrivate: other.privateKey }],
    ['sub بلا مخطّط', { vapidSubject: 'admin@dawajin.space' }],
    ['عامٌّ قصير', { vapidPublic: VAPID.publicKey.slice(0, 86) }],
  ]) {
    const broken = await runCase({ config, claims: [{ key: VAPID.publicKey, more: false, sends: [] }] });
    t.same([broken.summary.ok, broken.summary.error, broken.calls.claim.length + broken.calls.done.length + broken.calls.push.length], [false, 'vapid_config', 0], `VAPID تالف (${label}): vapid_config بلا أيّ نداء`);
  }

  // ٥.١١ صفوفٌ تالفة: كلٌّ برمزه بلا طلب؛ وTopic بـ32 حرفاً يُرسل.
  const receiver = await newReceiver();
  const base = { p256dh: receiver.p256dh, auth: receiver.authB64, ttl: 600, topic: null, payload: { v: 1, title: 'x', body: 'y', url: '/', tag: 'evening-test', on: '2026-12-11' } };
  const malformed = [
    ['ttl-neg', { ttl: -1 }, 'bad_send'],
    ['ttl-frac', { ttl: 1.5 }, 'bad_send'],
    ['ttl-text', { ttl: '600' }, 'bad_send'],
    ['ttl-big', { ttl: 2_419_201 }, 'bad_send'],
    ['topic-space', { topic: 'bad topic' }, 'bad_send'],
    ['topic-33', { topic: 'a'.repeat(33) }, 'bad_send'],
    ['topic-num', { topic: 7 }, 'bad_send'],
    ['no-p256dh', { p256dh: undefined }, 'bad_send'],
    ['payload-text', { payload: 'x' }, 'bad_send'],
    ['payload-array', { payload: [] }, 'bad_send'],
    ['bad-point', { p256dh: b64e(bytesOf([4], new Uint8Array(64).fill(1))) }, 'bad_keys'],
    ['short-auth', { auth: b64e(new Uint8Array(15)) }, 'bad_keys'],
    ['too-large', { payload: { ...base.payload, body: 'x'.repeat(2801 - JSON.stringify({ ...base.payload, body: '' }).length) } }, 'too_large'],
    ['no-endpoint', { endpoint: undefined }, 'bad_endpoint'],
  ];
  const shaped = await runCase({
    claims: [
      {
        key: VAPID.publicKey,
        more: false,
        sends: [...malformed.map(([id, patch]) => ({ id, endpoint: FCM(id), ...base, ...patch })), { id: 'topic-32', endpoint: FCM('topic-32'), ...base, topic: 'A'.repeat(32) }],
      },
    ],
  });
  const shapedResults = shaped.calls.done[0]?.body.p_results ?? [];
  for (const [index, [id, , error]] of malformed.entries()) t.same(shapedResults[index], { id, ok: false, code: null, error }, `صفٌّ تالف ${id}: ${error}`);
  t.same(shapedResults.at(-1), { id: 'topic-32', ok: true, code: 201, error: null }, 'Topic بـ32 حرفاً يُرسل');
  t.same(shaped.calls.push.map((call) => [call.url, lower(call.init.headers).topic]), [[FCM('topic-32'), 'A'.repeat(32)]], 'الطلب الوحيد لصفّ Topic السليم');

  // ٥.١٢ المهلتان الافتراضيّتان هما المؤقّتان فعلاً (10 ثوانٍ للإشعار و15 للقاعدة).
  const delays = [];
  const realSetTimeout = globalThis.setTimeout;
  globalThis.setTimeout = (callback, ms, ...rest) => {
    delays.push(ms);
    return realSetTimeout(callback, ms, ...rest);
  };
  try {
    const fake = fakeNet({ claims: [{ key: VAPID.publicKey, more: false, sends: [await sendFor('timer', FCM('timer'))] }] });
    await fn.run(CONFIG, { fetch: fake.fetch, now: () => Date.now() }, { testsOnly: true });
    t.eq(fake.calls.claim[0]?.body, '{"p_limit":20,"p_tests_only":true}', 'testsOnly يصل push_claim');
  } finally {
    globalThis.setTimeout = realSetTimeout;
  }
  t.same([delays.filter((ms) => ms === 10_000).length, delays.filter((ms) => ms === 15_000).length], [1, 2], 'المؤقّتات: 10,000 للإشعار و15,000 لكلٍّ من الحجز والبلاغ');
}

// ------------------------------------------------------------------ ٦. handle() (ما يمرّره index.ts من Deno.serve)

async function requests(t, fn) {
  const VAPID = await newVapid();
  const ENV = {
    SUPABASE_URL: SUPA,
    SUPABASE_SECRET_KEYS: JSON.stringify({ default: NEW_KEY }),
    VAPID_PUBLIC_KEY: `${VAPID.publicKey}\n`,
    VAPID_PRIVATE_KEY: ` ${VAPID.privateKey}`,
    VAPID_SUBJECT: SUBJECT,
  };
  const ask = async (method, body, { env = ENV, claims, headers } = {}) => {
    const fake = fakeNet({ claims: claims ?? [{ key: VAPID.publicKey, more: false, sends: [] }] });
    const init = { method, headers: headers ?? (body === undefined ? {} : { 'Content-Type': 'application/json' }) };
    if (body !== undefined) init.body = body;
    const response = await fn.handle(new Request('https://project-ref.supabase.co/functions/v1/evening-push', init), (name) => env[name], {
      fetch: fake.fetch,
      now: () => Date.now(),
    });
    const text = await response.text();
    return { response, text, calls: fake.calls, headers: lower(response.headers) };
  };
  const CORS = { origin: '*', headers: 'authorization, x-client-info, apikey, content-type', methods: 'POST, OPTIONS' };
  const cors = (headers) => ({ origin: headers['access-control-allow-origin'], headers: headers['access-control-allow-headers'], methods: headers['access-control-allow-methods'] });

  const preflight = await ask('OPTIONS');
  t.same([preflight.response.status, preflight.text, cors(preflight.headers), preflight.calls.claim.length], [204, '', CORS, 0], 'OPTIONS: 204 بـCORS ولا حجز');
  const get = await ask('GET');
  t.same([get.response.status, JSON.parse(get.text), cors(get.headers), get.calls.claim.length], [405, { ok: false, error: 'method' }, CORS, 0], 'GET: 405 بـCORS');

  const tests = await ask('POST', '{"tests":true}');
  t.eq(tests.response.status, 200, 'POST {"tests":true}: 200 (والمفاتيح بسطرٍ جديد أو مسافةٍ تُقصّ)');
  t.eq(tests.calls.claim[0]?.body, '{"p_limit":20,"p_tests_only":true}', 'POST {"tests":true}: التجارب وحدها');
  t.same([lower(tests.calls.claim[0]?.headers).apikey, lower(tests.calls.claim[0]?.headers).authorization], [NEW_KEY, undefined], 'SUPABASE_SECRET_KEYS.default في apikey وحده');
  t.same(cors(tests.headers), CORS, 'POST: CORS');
  t.ok((tests.headers['content-type'] ?? '').startsWith('application/json'), 'POST: ردّ JSON');
  t.same(JSON.parse(tests.text), { ok: true, claimed: 0, sent: 0, failed: 0, gone: 0, ignored: 0, rounds: 1, more: false, ms: JSON.parse(tests.text).ms }, 'POST: الملخّص عدٌّ');

  for (const [label, body] of [
    ['فارغ', ''],
    ['{}', '{}'],
    ['tests نصّ', '{"tests":"yes"}'],
    ['مصفوفة', '[true]'],
  ]) {
    const plain = await ask('POST', body);
    t.same([plain.response.status, plain.calls.claim[0]?.body], [200, '{"p_limit":20,"p_tests_only":false}'], `جسم ${label}: المساء لا التجارب`);
  }

  const garbled = await ask('POST', 'not json');
  t.same([garbled.response.status, JSON.parse(garbled.text), garbled.calls.claim.length], [400, { ok: false, error: 'body' }, 0], 'جسمٌ ليس JSON: 400 بلا حجز');
  const huge = await ask('POST', JSON.stringify({ tests: true, pad: 'x'.repeat(5000) }));
  t.same([huge.response.status, huge.calls.claim.length], [413, 0], 'جسمٌ فوق 4,096: 413 بلا حجز');

  // جسمٌ مقطَّع بلا طول (مجرى من 64 قطعة بكيلوبايت): يُقرأ حتى يتجاوز الحدّ ثمّ يُلغى، لا كلّه.
  let pulled = 0;
  let cancelled = false;
  const stream = new ReadableStream({
    pull(controller) {
      pulled += 1;
      if (pulled > 64) controller.close();
      else controller.enqueue(new Uint8Array(1024).fill(0x20));
    },
    cancel() {
      cancelled = true;
    },
  });
  const streamNet = fakeNet({ claims: [{ key: VAPID.publicKey, more: false, sends: [] }] });
  const streamed = await fn.handle(
    new Request('https://project-ref.supabase.co/functions/v1/evening-push', { method: 'POST', body: stream, duplex: 'half' }),
    (name) => ENV[name],
    { fetch: streamNet.fetch, now: () => Date.now() },
  );
  t.same([streamed.status, streamNet.calls.claim.length], [413, 0], 'جسمٌ مقطَّع فوق 4,096: 413 بلا حجز');
  t.ok(pulled <= 8 && cancelled, `جسمٌ مقطَّع: قُرئ ${pulled} من 64 قطعةً ثمّ أُلغي الباقي (${cancelled})`);

  const sized = (length) => JSON.stringify({ tests: true, pad: 'x'.repeat(length - 23) });
  const edge = await ask('POST', sized(4096));
  t.same([sized(4096).length, edge.response.status, edge.calls.claim[0]?.body], [4096, 200, '{"p_limit":20,"p_tests_only":true}'], 'جسمٌ بـ4,096 بايتاً بالضبط: يُقبل');
  const over = await ask('POST', sized(4097));
  t.same([over.response.status, over.calls.claim.length], [413, 0], 'جسمٌ بـ4,097: 413');

  const unconfigured = await ask('POST', '{}', { env: { ...ENV, VAPID_SUBJECT: undefined } });
  t.same([unconfigured.response.status, JSON.parse(unconfigured.text), unconfigured.calls.claim.length, cors(unconfigured.headers)], [500, { ok: false, error: 'config' }, 0, CORS], 'بيئةٌ ناقصة: 500 config بلا حجز');
  const noKey = await ask('POST', '{}', { env: { ...ENV, SUPABASE_SECRET_KEYS: '{"other":"x"}' } });
  t.same([noKey.response.status, JSON.parse(noKey.text).error], [500, 'config'], 'بلا default ولا المفتاح القديم: config');
  const legacy = await ask('POST', '{}', { env: { ...ENV, SUPABASE_SECRET_KEYS: '{not json', SUPABASE_SERVICE_ROLE_KEY: LEGACY_KEY } });
  t.same([legacy.response.status, lower(legacy.calls.claim[0]?.headers).authorization], [200, `Bearer ${LEGACY_KEY}`], 'SUPABASE_SECRET_KEYS تالف: المفتاح القديم في الرأسين');

  const rejected = await ask('POST', '{}', { claims: [() => json(500, { code: 'P0001', message: 'push_forbidden' })] });
  t.same([rejected.response.status, JSON.parse(rejected.text).ok, JSON.parse(rejected.text).error], [500, false, 'rpc:push_claim:500:P0001:push_forbidden'], 'تشغيلٌ فاشل: 500 برمزه');
}

export default async (t) => {
  const wp = await loadSrc('supabase/functions/evening-push/webpush.ts');
  const fn = await loadSrc('supabase/functions/evening-push/run.ts');
  await rfcVector(t, wp);
  await roundTrip(t, wp);
  await vapid(t, wp);
  endpoints(t, wp);
  await runs(t, fn);
  await requests(t, fn);
};
