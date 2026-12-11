// «إشعار المساء» (0045): تنسيق المُرسِل. القاعدة تقرّر ما يُرسل وتبني نصّه (push_claim)، وهذا أنبوبٌ يشفّر ويرسل ويبلّغ النتيجة (push_done)
// ولا يعرف المنشآت. fetch والساعة محقونان فيُفحص في Node كما يعمل في Deno. ولا يخرج منه (ردّاً ولا سجلّاً) إلّا عدٌّ ورموز:
// لا نقطة ولا مفتاح ولا نصّ إشعار.
import { encryptPayload, endpointAllowed, importVapid, utf8, vapidAuthorizer, webPushErrorCode, type Bytes, type VapidSigner } from './webpush.ts';

/** الحجز في كلّ دورة (والقاعدة تحدّه بخمسين). */
export const CLAIM_LIMIT = 20;
/** إرسالٌ متوازٍ إلى خدمات الإشعارات. */
export const PUSH_CONCURRENCY = 8;
/** مهلة كلّ إشعار، والقراءة من ردّه داخلها. */
export const PUSH_TIMEOUT_MS = 10_000;
/** مهلة نداء القاعدة (حدّ الطلب في القاعدة ثماني ثوانٍ، والباقي للشبكة). */
export const RPC_TIMEOUT_MS = 15_000;
/** أسوأ دورة: نداءا القاعدة (الحجز والنتيجة) وإرسال الحجز كلّه موجاتٍ بالتوازي، كلٌّ بمهلته. */
export const ROUND_WORST_MS = 2 * RPC_TIMEOUT_MS + PUSH_TIMEOUT_MS * Math.ceil(CLAIM_LIMIT / PUSH_CONCURRENCY);
/**
 * ميزانيّة التشغيل: لا تبدأ دورةٌ لا تنتهي أسوأُ حالاتها داخلها، فلا يُقطع التشغيل (حدّ الوظيفة 150 ثانية) بين الإرسال والإبلاغ فتبقى صفوفٌ
 * محجوزة أُرسلت بلا نتيجة؛ والباقي للموعد الثاني (20:30).
 */
export const RUN_BUDGET_MS = 110_000;
/** حدّ push_done للنداء الواحد. */
export const DONE_BATCH = 500;
/** حدّ عمود error في push_sends (بنقاط الترميز كـchar_length). */
export const ERROR_MAX = 300;
/** ما يُؤخذ من نصّ ردّ الخدمة. */
export const RESPONSE_TEXT_MAX = 200;
/** ما يُقرأ من جسم ردّ الخدمة على الأكثر، والباقي يُلغى. */
const RESPONSE_BYTES_MAX = 2048;
/** أطول TTL تقبله خدمات الإشعارات (أربعة أسابيع، FCM). */
const TTL_MAX = 2_419_200;
/** Topic بـRFC 8030 §5.4: 32 حرفاً على الأكثر من أبجديّة base64url. */
const TOPIC = /^[A-Za-z0-9_-]{1,32}$/;
const OK_STATUS = new Set([200, 201, 202]);
/** حدّ جسم الطلب إلى الوظيفة ({} أو {"tests": true}). */
const BODY_MAX = 4096;

export interface RunConfig {
  supabaseUrl: string;
  serviceKey: string;
  vapidPublic: string;
  vapidPrivate: string;
  vapidSubject: string;
}

export interface RunDeps {
  fetch(input: string, init: RequestInit): Promise<Response>;
  /** الساعة بالمللي ثانية. */
  now(): number;
  log?(line: string): void;
  /** للفحص وحده (الافتراضيّ PUSH_TIMEOUT_MS وRPC_TIMEOUT_MS). */
  pushTimeoutMs?: number;
  rpcTimeoutMs?: number;
}

export interface RunOptions {
  /** التجارب وحدها («أرسل تجربة» من الهاتف). */
  testsOnly: boolean;
}

/** نتيجة إشعارٍ واحد كما يأخذها push_done. */
export interface PushResult {
  id: string;
  ok: boolean;
  code: number | null;
  error: string | null;
}

export interface RunSummary {
  ok: boolean;
  /** صفوفٌ حجزتها القاعدة. */
  claimed: number;
  /** كما عدّها push_done. */
  sent: number;
  failed: number;
  gone: number;
  ignored: number;
  /** نداءات push_claim الناجحة. */
  rounds: number;
  /** وقف عند المهلة الكلّيّة والقاعدة تقول إنّ وراءه المزيد. */
  more: boolean;
  ms: number;
  /** رمزٌ بلا نصّ: vapid_config أو key_mismatch أو rpc:<الدالّة>:<الحال>[:<الرمز>] أو internal. */
  error?: string;
}

/** صفّ إرسال كما ترجعه push_claim؛ الخانات تُفحص عند الإرسال لا هنا. */
interface Send {
  id: string;
  endpoint?: unknown;
  p256dh?: unknown;
  auth?: unknown;
  ttl?: unknown;
  topic?: unknown;
  payload?: unknown;
}

interface Claim {
  key: string | null;
  more: boolean;
  sends: Send[];
}

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value);

/** أوّل max نقطة ترميز (كما يعدّ Postgres char_length)، فلا يُقصّ زوجٌ بديل نصفين. */
function clip(text: string, max: number): string {
  const points = Array.from(text);
  return points.length <= max ? text : points.slice(0, max).join('');
}

/** نصّ ردّ الخدمة سطراً واحداً بلا محارف تحكّم (0–31 و127): المحرف صفر يرفضه jsonb فيُسقط push_done كلّه. */
function oneLine(text: string): string {
  let line = '';
  for (const char of text) {
    const code = char.codePointAt(0) ?? 0;
    line += code < 0x20 || code === 0x7f ? ' ' : char;
  }
  return line.replace(/ {2,}/g, ' ').trim();
}

/** أوّل maxBytes من جسم الردّ نصّاً. */
async function readPrefix(response: Response, maxBytes: number): Promise<string> {
  return new TextDecoder().decode(await readUpTo(response.body, maxBytes));
}

/** أوّل maxBytes من مجرى جسمٍ (ردٍّ أو طلب) بايتاتٍ، ثمّ يُلغى الباقي فيُفلت الاتّصال ولا يُقرأ ما لا يُحتاج. */
async function readUpTo(body: ReadableStream<Uint8Array> | null, maxBytes: number): Promise<Uint8Array> {
  if (!body) return new Uint8Array(0);
  const reader = body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  try {
    while (size < maxBytes) {
      const { done, value } = await reader.read();
      if (done) break;
      chunks.push(value);
      size += value.length;
    }
  } finally {
    reader.cancel().catch(() => {});
  }
  const bytes = new Uint8Array(Math.min(size, maxBytes));
  let at = 0;
  for (const chunk of chunks) {
    if (at >= bytes.length) break;
    const part = chunk.subarray(0, bytes.length - at);
    bytes.set(part, at);
    at += part.length;
  }
  return bytes;
}

async function discard(response: Response): Promise<void> {
  try {
    await response.body?.cancel();
  } catch {
    // جسمٌ قُرئ أو أُغلق: لا شيء يُفلت.
  }
}

async function mapLimit<T, R>(items: readonly T[], limit: number, fn: (item: T) => Promise<R>): Promise<R[]> {
  const results: R[] = new Array<R>(items.length);
  let next = 0;
  const worker = async (): Promise<void> => {
    while (next < items.length) {
      const index = next;
      next += 1;
      results[index] = await fn(items[index] as T);
    }
  };
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker));
  return results;
}

// ------------------------------------------------------------------ القاعدة

type RpcAnswer = { ok: true; data: unknown } | { ok: false; error: string };

/** رمز الرفض من جسمه (PGRST202 أو P0001، ورسالةٌ هي معرّفٌ كـpush_bad_results)، لا نصّه: الرسالة والتفاصيل قد تحمل قيم صفّ. */
async function rpcRejection(response: Response): Promise<string> {
  try {
    const body: unknown = JSON.parse(await readPrefix(response, RESPONSE_BYTES_MAX));
    if (!isRecord(body)) return '';
    const parts = [body.code, body.message].filter((part): part is string => typeof part === 'string' && /^[A-Za-z0-9_]{1,40}$/.test(part));
    return parts.map((part) => `:${part}`).join('');
  } catch {
    return '';
  }
}

async function rpc(config: RunConfig, deps: RunDeps, name: 'push_claim' | 'push_done', args: unknown): Promise<RpcAnswer> {
  const headers: Record<string, string> = { apikey: config.serviceKey, 'Content-Type': 'application/json', Accept: 'application/json' };
  // المفتاح القديم JWT يُرسل في الرأسين؛ والجديد (sb_secret_…) ليس JWT فيبقى في apikey وحده.
  if (config.serviceKey.startsWith('eyJ')) headers.Authorization = `Bearer ${config.serviceKey}`;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), deps.rpcTimeoutMs ?? RPC_TIMEOUT_MS);
  const failure = (): RpcAnswer => ({ ok: false, error: `rpc:${name}:${controller.signal.aborted ? 'timeout' : 'network'}` });
  try {
    let response: Response;
    try {
      response = await deps.fetch(`${config.supabaseUrl.replace(/\/+$/, '')}/rest/v1/rpc/${name}`, {
        method: 'POST',
        headers,
        body: JSON.stringify(args),
        signal: controller.signal,
      });
    } catch {
      return failure();
    }
    if (!response.ok) return { ok: false, error: `rpc:${name}:${response.status}${await rpcRejection(response)}` };
    let text: string;
    try {
      text = await response.text();
    } catch {
      return failure();
    }
    try {
      return { ok: true, data: JSON.parse(text) as unknown };
    } catch {
      return { ok: false, error: `rpc:${name}:shape` };
    }
  } finally {
    clearTimeout(timer);
  }
}

function parseClaim(value: unknown): Claim | null {
  if (!isRecord(value)) return null;
  const key = value.key ?? null;
  const sends = value.sends ?? [];
  if ((key !== null && typeof key !== 'string') || !Array.isArray(sends)) return null;
  // صفٌّ بلا معرّف لا تُبلَّغ نتيجته فيبقى محجوزاً: الجواب كلّه مرفوض بصوت.
  if (!sends.every((send) => isRecord(send) && typeof send.id === 'string' && send.id !== '')) return null;
  return { key, more: value.more === true, sends: sends as Send[] };
}

/** النتائج إلى push_done بدفعات ≤ 500، وعدّ القاعدة يُجمع. يرجع رمز الخطأ أو null. */
async function report(config: RunConfig, deps: RunDeps, results: PushResult[], summary: RunSummary): Promise<string | null> {
  for (let at = 0; at < results.length; at += DONE_BATCH) {
    const done = await rpc(config, deps, 'push_done', { p_results: results.slice(at, at + DONE_BATCH) });
    if (!done.ok) return done.error;
    if (!isRecord(done.data)) return 'rpc:push_done:shape';
    for (const key of ['sent', 'failed', 'gone', 'ignored'] as const) {
      const value = done.data[key];
      if (typeof value === 'number' && Number.isSafeInteger(value) && value >= 0) summary[key] += value;
    }
  }
  return null;
}

// ------------------------------------------------------------------ الإرسال

async function deliver(send: Send, authorize: (endpoint: string) => Promise<string>, deps: RunDeps): Promise<PushResult> {
  const fail = (error: string, code: number | null = null): PushResult => ({ id: send.id, ok: false, code, error });
  const { endpoint, p256dh, auth, ttl, topic, payload } = send;
  // النقطة قبل كلّ شيء: نقطةٌ خارج القائمة لا يُبنى لها طلب أصلاً.
  if (!endpointAllowed(endpoint)) return fail('bad_endpoint');
  if (typeof ttl !== 'number' || !Number.isInteger(ttl) || ttl < 0 || ttl > TTL_MAX) return fail('bad_send');
  const hasTopic = typeof topic === 'string' && topic !== '';
  if ((hasTopic && !TOPIC.test(topic)) || (topic !== null && topic !== undefined && typeof topic !== 'string')) return fail('bad_send');
  if (typeof p256dh !== 'string' || typeof auth !== 'string' || !isRecord(payload)) return fail('bad_send');
  let body: Bytes;
  try {
    body = await encryptPayload(utf8(JSON.stringify(payload)), p256dh, auth);
  } catch (error) {
    return fail(webPushErrorCode(error) ?? 'encrypt_failed');
  }
  let authorization: string;
  try {
    authorization = await authorize(endpoint);
  } catch {
    return fail('vapid_failed');
  }
  const headers: Record<string, string> = {
    TTL: String(ttl),
    Urgency: 'normal',
    'Content-Encoding': 'aes128gcm',
    'Content-Type': 'application/octet-stream',
    Authorization: authorization,
  };
  if (hasTopic) headers.Topic = topic;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), deps.pushTimeoutMs ?? PUSH_TIMEOUT_MS);
  try {
    let response: Response;
    try {
      // redirect يدويّ: لا يُتبع تحويلٌ إلى أصلٍ غير الذي فُحص.
      response = await deps.fetch(endpoint, { method: 'POST', headers, body, signal: controller.signal, redirect: 'manual' });
    } catch {
      return fail(controller.signal.aborted ? 'timeout' : 'network');
    }
    if (OK_STATUS.has(response.status)) {
      await discard(response);
      return { id: send.id, ok: true, code: response.status, error: null };
    }
    let text = '';
    try {
      text = clip(oneLine(await readPrefix(response, RESPONSE_BYTES_MAX)), RESPONSE_TEXT_MAX);
    } catch {
      // نفدت المهلة أثناء القراءة: الرمز يكفي.
    }
    return fail(clip(text === '' ? `http_${response.status}` : `http_${response.status}: ${text}`, ERROR_MAX), response.status);
  } finally {
    clearTimeout(timer);
  }
}

// ------------------------------------------------------------------ التشغيل

/**
 * حلقة: push_claim(20) ← إرسالٌ بتوازٍ 8 ← push_done، حتى تقول القاعدة لا مزيد أو لا تتّسع الميزانيّة لدورةٍ بأسوأ حالاتها. مفتاح القاعدة غير VAPID_PUBLIC_KEY:
 * كلّ المحجوز key_mismatch بلا إرسال ويقف. لا يرمي: كلّ خطأ في الملخّص برمزه.
 */
export async function run(config: RunConfig, deps: RunDeps, opts: RunOptions): Promise<RunSummary> {
  const started = deps.now();
  const summary: RunSummary = { ok: true, claimed: 0, sent: 0, failed: 0, gone: 0, ignored: 0, rounds: 0, more: false, ms: 0 };
  const counts = (): string =>
    `rounds=${summary.rounds} claimed=${summary.claimed} sent=${summary.sent} failed=${summary.failed} gone=${summary.gone} ignored=${summary.ignored}`;
  const finish = (error?: string): RunSummary => {
    if (error !== undefined) {
      summary.ok = false;
      summary.error = error;
    }
    summary.ms = Math.max(0, Math.round(deps.now() - started));
    deps.log?.(`evening-push ${summary.ok ? 'ok' : `error=${summary.error}`} ${counts()} more=${summary.more} ms=${summary.ms}`);
    return summary;
  };
  try {
    let signer: VapidSigner;
    try {
      if (!/^(https:\/\/|mailto:)./.test(config.vapidSubject)) return finish('vapid_config');
      signer = await importVapid(config.vapidPublic, config.vapidPrivate);
    } catch {
      return finish('vapid_config');
    }
    const authorize = vapidAuthorizer(signer, config.vapidSubject, Math.floor(started / 1000));
    for (;;) {
      const answer = await rpc(config, deps, 'push_claim', { p_limit: CLAIM_LIMIT, p_tests_only: opts.testsOnly });
      if (!answer.ok) return finish(answer.error);
      const claim = parseClaim(answer.data);
      if (claim === null) return finish('rpc:push_claim:shape');
      summary.rounds += 1;
      if (claim.key === null && claim.sends.length === 0) return finish();
      summary.claimed += claim.sends.length;
      const mismatch = claim.key !== config.vapidPublic;
      const results: PushResult[] = mismatch
        ? claim.sends.map((send) => ({ id: send.id, ok: false, code: null, error: 'key_mismatch' }))
        : await mapLimit(claim.sends, PUSH_CONCURRENCY, (send) =>
            deliver(send, authorize, deps).catch((): PushResult => ({ id: send.id, ok: false, code: null, error: 'internal' })),
          );
      const failed = await report(config, deps, results, summary);
      if (failed !== null) return finish(failed);
      deps.log?.(`evening-push round ${counts()}`);
      if (mismatch) return finish('key_mismatch');
      if (!claim.more) return finish();
      if (deps.now() - started + ROUND_WORST_MS > RUN_BUDGET_MS) {
        summary.more = true;
        return finish();
      }
    }
  } catch {
    return finish('internal');
  }
}

// ------------------------------------------------------------------ الطلب (index.ts يمرّر إليه Deno.serve)

export type EnvReader = (name: string) => string | undefined;

/** البيئة: مفتاح الخادم الجديد (SUPABASE_SECRET_KEYS.default) وإلّا القديم (SUPABASE_SERVICE_ROLE_KEY). خانةٌ فارغة = null. */
export function readConfig(env: EnvReader): RunConfig | null {
  // الأسرار تُلصق أحياناً بسطرٍ جديد: لا مفتاح فيه مسافة.
  const value = (name: string): string => (env(name) ?? '').trim();
  let serviceKey = '';
  try {
    const keys: unknown = JSON.parse(env('SUPABASE_SECRET_KEYS') ?? '{}');
    if (isRecord(keys) && typeof keys.default === 'string') serviceKey = keys.default.trim();
  } catch {
    // JSON تالف: المفتاح القديم.
  }
  if (serviceKey === '') serviceKey = value('SUPABASE_SERVICE_ROLE_KEY');
  const config: RunConfig = {
    supabaseUrl: value('SUPABASE_URL'),
    serviceKey,
    vapidPublic: value('VAPID_PUBLIC_KEY'),
    vapidPrivate: value('VAPID_PRIVATE_KEY'),
    vapidSubject: value('VAPID_SUBJECT'),
  };
  return Object.values(config).every((item) => item !== '') ? config : null;
}

export const CORS_HEADERS: Readonly<Record<string, string>> = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

function reply(status: number, body: unknown, extra: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), { status, headers: { ...CORS_HEADERS, 'Content-Type': 'application/json; charset=utf-8', ...extra } });
}

/**
 * الطلب كلّه: OPTIONS ‏204، وغير POST ‏405، والجسم {} أو فارغ أو {"tests": true}. ردٌّ JSON دائماً بعدٍّ لا نصّ فيه:
 * 200 حين ينجح التشغيل، و500 بالرمز حين لا.
 */
export async function handle(request: Request, env: EnvReader, deps: RunDeps): Promise<Response> {
  if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS_HEADERS });
  if (request.method !== 'POST') return reply(405, { ok: false, error: 'method' }, { Allow: 'POST, OPTIONS' });
  let testsOnly = false;
  try {
    // الوظيفة عامّة (verify_jwt=false): جسمٌ مقطَّع بلا طول لا يُقرأ كلّه، بل حتى يتجاوز الحدّ.
    const raw = await readUpTo(request.body, BODY_MAX + 1);
    if (raw.length > BODY_MAX) return reply(413, { ok: false, error: 'body' });
    const text = new TextDecoder().decode(raw);
    if (text.trim() !== '') {
      const body: unknown = JSON.parse(text);
      testsOnly = isRecord(body) && body.tests === true;
    }
  } catch {
    return reply(400, { ok: false, error: 'body' });
  }
  const config = readConfig(env);
  if (config === null) return reply(500, { ok: false, error: 'config' });
  const summary = await run(config, deps, { testsOnly });
  return reply(summary.ok ? 200 : 500, summary);
}
