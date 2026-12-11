import type { Day } from '../../domain/dates';
import { NetworkError, RejectedError, UnknownOutcomeError } from '../errors';
import { authed, call } from './core';

// «إشعار المساء» (0045، عقد docs/plans/0045/contract-0045.md «الشاشات»): حال هذا الهاتف (push_status)، وتفعيله (push_subscribe) وإيقافه
// (push_unsubscribe) وتجربته (push_test)، واستدعاء المُرسِل evening-push للتجارب وحدها. ملفّ كسول (write-guard PAGE_MODULES): تستورده بطاقة التقرير
// اليوميّ وأدوات المتصفّح (lib/pwa/push) التي يستوردها زرّ الخروج كسولاً، فلا يدخل مسار الجلسة. والدوالّ الأربع بلا p_client_ref: التفعيل والإيقاف
// يُعادان بلا أثر، والتجربة لا تُقبل قبل دقيقة من سابقتها. والأشكال تُقرأ بلا افتراض: حقلٌ غائب أو غريب قيمته الآمنة (off، null، 0).

export type PushState = 'on' | 'off' | 'taken';
export type PushSendStatus = 'due' | 'claimed' | 'sent' | 'failed' | 'gone' | 'skipped';

/** أحدث صفّ إرسال لاشتراك هذا الهاتف. */
export interface PushLast {
  kind: 'evening' | 'test';
  /** يوم الخلاصة (يوم بغداد)، أو null حين يغيب. */
  on: Day | null;
  status: PushSendStatus;
  /** لحظة آخر تغيّر بالملّي ثانية، أو null. */
  at: number | null;
  /** رمز جواب خدمة الإشعارات (201، 403…) أو null. */
  code: number | null;
  /** سبب الفشل أو التخطّي (no_flocks، expired، key_mismatch…) أو null. */
  error: string | null;
}

export interface PushStatus {
  /** مفتاح VAPID العامّ بـbase64url كما يحفظه الخادم، وnull = لم يُهيَّأ الخادم بعد. */
  key: string | null;
  /** on: حيّ لي في منشأتي؛ taken: حيّ لمستخدم آخر (بلا اسمه)؛ off: لا هذا ولا ذاك. */
  state: PushState;
  /** taken وصاحبه حسابي نفسه في منشأة أخرى (لا «حساب آخر»). */
  sameUser: boolean;
  /** أوّل تفعيل للصفّ الحيّ (ملّي ثانية)، أو null. */
  since: number | null;
  last: PushLast | null;
  /** ثوانٍ قبل أن تُقبل تجربة (0 = الآن). */
  testWait: number;
}

/** جوابٌ بغير الشكل المتّفق عليه: يُقال خطأً، لا يُعرض نصف حال. */
export class PushShapeError extends Error {
  constructor(what: string) {
    super(`push_shape:${what}`);
    this.name = 'PushShapeError';
  }
}

type Json = Record<string, unknown>;
const isJson = (value: unknown): value is Json => typeof value === 'object' && value !== null && !Array.isArray(value);
const DAY_SHAPE = /^\d{4}-(?:0[1-9]|1[0-2])-(?:0[1-9]|[12]\d|3[01])$/u;
const SEND_STATUSES: ReadonlySet<string> = new Set<PushSendStatus>(['due', 'claimed', 'sent', 'failed', 'gone', 'skipped']);

/** timestamptz نصّاً ← ملّي ثانية، وغير ذلك null. */
function momentOf(value: unknown): number | null {
  if (typeof value !== 'string') return null;
  const at = Date.parse(value);
  return Number.isFinite(at) ? at : null;
}

/** نصّ غير فارغ مقصوص إلى حدّه، وإلّا null. */
function textOf(value: unknown, max: number): string | null {
  return typeof value === 'string' && value.trim() !== '' ? value.slice(0, max) : null;
}

function lastOf(value: unknown): PushLast | null {
  if (!isJson(value) || typeof value.status !== 'string' || !SEND_STATUSES.has(value.status)) return null;
  return {
    kind: value.kind === 'test' ? 'test' : 'evening',
    on: typeof value.on === 'string' && DAY_SHAPE.test(value.on) ? value.on : null,
    status: value.status as PushSendStatus,
    at: momentOf(value.at),
    code: typeof value.code === 'number' && Number.isInteger(value.code) ? value.code : null,
    error: textOf(value.error, 200),
  };
}

/** جواب push_status (وpush_subscribe وpush_unsubscribe). غير كائن خطأ شكل؛ وحقلٌ غائب أو غريب قيمته الآمنة. */
export function parsePushStatus(value: unknown): PushStatus {
  if (!isJson(value)) throw new PushShapeError('push_status');
  const wait = value.test_wait;
  return {
    key: typeof value.key === 'string' && value.key !== '' ? value.key : null,
    state: value.state === 'on' || value.state === 'taken' ? value.state : 'off',
    sameUser: value.state === 'taken' && value.same_user === true,
    since: momentOf(value.since),
    last: lastOf(value.last),
    testWait: typeof wait === 'number' && Number.isFinite(wait) && wait > 0 ? Math.min(3_600, Math.ceil(wait)) : 0, // number-ok: ثوانٍ قبل التجربة التالية، لا مال ولا كمية
  };
}

/** نقطة الاشتراك ومفتاحاه بـbase64url بلا حشو، كما يطلبها push_subscribe. */
export interface DeviceKeys {
  endpoint: string;
  p256dh: string;
  auth: string;
}

/** حال هذا الهاتف؛ endpoint null = لا اشتراك في المتصفّح (فالحال off، والمفتاح وانتظار التجربة يُقرآن). */
export async function pushStatus(endpoint: string | null): Promise<PushStatus> {
  return parsePushStatus(await call<unknown>('push_status', { p_endpoint: endpoint }));
}

/** تفعيل هذا الهاتف للمنادي بمفتاح الخادم الذي اشترك به المتصفّح (رفضٌ: push_no_session، push_not_ready، push_key_changed، push_bad_endpoint، push_bad_keys). */
export async function pushSubscribe(device: DeviceKeys, key: string): Promise<PushStatus> {
  return parsePushStatus(await call<unknown>('push_subscribe', { p_endpoint: device.endpoint, p_p256dh: device.p256dh, p_auth: device.auth, p_key: key }));
}

/** إيقاف هذا الهاتف أيّاً كان صاحب الصفّ الحيّ، ويُعاد بلا أثر. */
export async function pushUnsubscribe(endpoint: string): Promise<PushStatus> {
  return parsePushStatus(await call<unknown>('push_unsubscribe', { p_endpoint: endpoint }));
}

/** صفّ تجربة لهذا الهاتف بنصّه الآن (رفضٌ: push_no_session، push_not_on، push_test_wait، push_test_limit). */
export async function pushTest(endpoint: string): Promise<{ id: string }> {
  const value = await call<unknown>('push_test', { p_endpoint: endpoint });
  if (!isJson(value) || typeof value.id !== 'string' || value.id === '') throw new PushShapeError('push_test');
  return { id: value.id };
}

/** مهلة استدعاء المُرسِل: حلقته على الخادم حتى 100 ثانية للمساء، والتجارب وحدها تنتهي في ثوانٍ. */
export const RUN_TIMEOUT_MS = 30_000;

// مساعدا المهلة والاتّصال هنا لا من core: يكفي هذا الملفّ من core ما تعرضه بدائله في فحوص الشاشات (call وauthed).
function capped<T>(promise: PromiseLike<T>, ms: number): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new UnknownOutcomeError('timeout')), ms);
    promise.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      (error: unknown) => {
        clearTimeout(timer);
        reject(error);
      },
    );
  });
}

const online = (): boolean => typeof navigator === 'undefined' || navigator.onLine;

/** جواب وظيفة evening-push: عدّ ما حُجز وأُرسل وفشل وطُوي، بلا نقطة ولا نصّ. */
export interface PushRun {
  ok: boolean;
  claimed: number;
  sent: number;
  failed: number;
  gone: number;
  rounds: number;
  ms: number;
  error: string | null;
}

/** عدد غير سالب أو 0. */
function countOf(json: Json, field: string): number {
  const value = json[field];
  return typeof value === 'number' && Number.isFinite(value) && value >= 0 ? Math.floor(value) : 0; // number-ok: عدد إشعارات أو جولات أو ملّي ثوانٍ من جواب المُرسِل، لا مال ولا كمية
}

/** جواب الوظيفة (كائناً، أو نصّاً بـJSON حين يغيب نوع المحتوى). غير كائن خطأ شكل. */
export function parsePushRun(value: unknown): PushRun {
  let json: unknown = value;
  if (typeof value === 'string') {
    try {
      json = JSON.parse(value);
    } catch {
      throw new PushShapeError('evening_push');
    }
  }
  if (!isJson(json)) throw new PushShapeError('evening_push');
  return {
    ok: json.ok === true,
    claimed: countOf(json, 'claimed'),
    sent: countOf(json, 'sent'),
    failed: countOf(json, 'failed'),
    gone: countOf(json, 'gone'),
    rounds: countOf(json, 'rounds'),
    ms: countOf(json, 'ms'),
    error: textOf(json.error, 200),
  };
}

/**
 * يُشغّل المُرسِل للتجارب وحدها ({tests: true}) بتوكن المستخدم: الوظيفة لا ترسل إلّا ما قرّرته القاعدة، فنداؤها لا يتجاوز «تجربة كلّ دقيقة».
 * جوابٌ بغير 2xx يحمل {ok: false, error} حين يحمله (يُرجع بـok خطأ)، وإلّا رفضٌ برمز الحال؛ والطلب الذي لم يكتمل «لم يصل» بلا اتّصال و«لا نعرف» به.
 */
export async function runEveningPush(): Promise<PushRun> {
  const { db } = await authed();
  const wasOnline = online();
  const answer = await capped(db.functions.invoke('evening-push', { body: { tests: true }, timeout: RUN_TIMEOUT_MS }), RUN_TIMEOUT_MS + 2_000);
  if (!answer.error) return parsePushRun(answer.data);
  const response = answer.response;
  if (response) {
    let body: unknown;
    try {
      body = await capped(response.json(), 5_000);
    } catch {
      body = null;
    }
    if (isJson(body)) return { ...parsePushRun(body), ok: false };
    throw new RejectedError(`evening_push_${response.status}`, null);
  }
  throw wasOnline ? new UnknownOutcomeError('evening_push') : new NetworkError();
}
