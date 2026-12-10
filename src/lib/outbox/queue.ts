import { openDatabase, requestResult, transact } from '../idb';
import {
  QUEUEABLE_FUNCTIONS,
  type DayOp,
  type DeadOp,
  type FlockDayPayload,
  type FlockDeadPayload,
  type FlockEggsOpeningPayload,
  type FlockEggsOutAddPayload,
  type FlockEggsOutPayload,
  type FlockFeedPayload,
  type FlockGasAddPayload,
  type FlockGasPayload,
  type FlockKerosenePayload,
  type FlockVisitPayload,
  type OpState,
  type OutboxOp,
  type QueueableFunction,
  type ReviewEntry,
  type SendResult,
  type Stamp,
  type Transport,
} from './types';

// قواعد الطابور (قسم «المكدس والبنية» بـdocs/FOUNDATION.md)، وكل وحدة منها حادثة بـdoctorVet:
// - كل عملية مختومة بالمستخدم والمنشأة المؤكّدة وما ترتفع إلا بهويّتها: جهاز تتبدّل عليه الحسابات
//   رفع عمليات عيادة باسم غيرها.
// - الدمج بالجهاز مفتاحه (المستخدم، المنشأة، الفوج، اليوم): دمج بـ(فوج + يوم) بس يطوي جولة عامل بجولة غيره.
// - عملية نتيجتها مجهولة تنحسم بمرجعها أوّلاً، والتالية لنفس المفتاح تاخذ base_version اللي رجعت.
// - الزيارات (0032) تُجمع بالخادم: لا تندمج زيارة بزيارة أخرى ولا بمجموع اليوم، وتعديل زيارة لم تُرفع يحلّ محلّ محتواها، ونسختها
//   ترتفع للعمليات اللاحقة لنفس الزيارة وحدها. والقاعدة بنسخة 2 (الحقول داخل payload، فلا مخزن جديد): نافذة بحزمة قبل 0032 تعدّ
//   save_flock_visit مجموع يوم (ترفعها بـsave_flock_day وتدمجها وترفع نسختها)، فالترقية تسكّر اتصالها وفتحها بالنسخة 1 يفشل بصوت.
// - رفض الهويّة والاشتراك يخلّيها تنتظر: ما ينحسب محاولة وما يروح لرفّ المراجعة.
// - المرفوض يروح لرفّ مراجعة بالنسختين وما ينحذف إلا بيد صاحبه («احذفه»؛ الحذف بعد عشر محاولات كان سطر كونسول). والمركون بالخادم (parked)
//   مثله منذ 0035: كان يُحذف من الجهاز بصمت (طلب المالك 2026-11-21: «لا تسقط عملية بصمت»)، فصار يبقى في الرفّ بسببه.
// - غاز اليوم (set_flock_gas، 0035) عملية لـ«فوج + يوم» بنسخة صفّه هو: يندمج بأحدث عملية غاز منتظرة لليوم وحدها، ونسخته ترتفع لعمليات الغاز بعده
//   وحدها؛ ولا يقطع دمج مجموع اليوم ولا يدخله.
// - الجولة (0036): هلاكات اليوم مرّة (set_flock_dead) تحلّ قيمتها الأحدث محلّ أحدث عملية هلاكات منتظرة لليوم، وتقطع دمج مجموع اليوم (تغيّر صفّه) وترفع
//   نسخته لما بعدها من مجموع اليوم كالزيارة؛ وقناني أُرسلت الآن (add_flock_gas) تُجمع في أحدث إضافة منتظرة لليوم (لم تُرسل قطّ، فمرجعها لم يُستعمل)، وما في
//   الطريق أو مجهول النتيجة لا يُمسّ: الإضافة التالية عملية بمرجعها، فلا يضيع شيء ولا يُرسل مرّتين؛ وغاز اليوم بعد الإضافة يرفع نسخته لتصحيح الورقة بعدها إن رآها.
// - كاز اليوم (set_flock_kerosene، 0037) كالغاز تماماً بصفّه هو: يندمج بأحدث عملية كاز منتظرة لليوم وحدها، ونسخته ترتفع لعمليات الكاز بعده وحدها؛ ولا يقطع
//   دمج مجموع اليوم ولا الغاز ولا يدخلهما.
// - البيض (0042): تسويق اليوم من الورقة (set_flock_eggs_out) كالكاز بصفّه هو، وما سُوّق من الجولة (add_flock_eggs_out) يُجمع في أحدث إضافة منتظرة لليوم
//   كقناني الغاز، وتسويق اليوم بعد أيٍّ منهما يرفع نسخته لتصحيح الورقة بعده (بعد الإضافة إن رآها)؛ والرصيد السابق (set_flock_eggs_opening) بيوم التسكين
//   بنسخته على الوجبة (0 = لم يُكتب قطّ). والثلاث لا تقطع دمج مجموع اليوم ولا تدخله.
// - التصحيح والإضافة صفٌّ واحد (الغاز بنوعيه والتسويق بنوعيه؛ مراجعة 0042 F1 وF2): الكتابة تندمج بأحدث عملية للصفّ كلّه أو تحذفها بالمسح، وبس إذا هي من
//   نوعها ومنتظرة؛ وإلّا عملية بعدها تُرسل بترتيب كتابتها (كان الدمج بأحدث عملية من نوعها يتخطّى إضافةً بعدها فيُرسل قبلها، والمسح يحذف تصحيحاً قبلها). والإضافة
//   ترفع نسخة تصحيحٍ رآها وحده (seen: كانت في القيمة المعروضة حين كُتب) ولم يُكتب صفّها بينهما (sawAdd)؛ والمجهولة النتيجة لا تُعرض، فتصحيحٌ لم يرها يُردّ
//   stale إلى الرفّ ولا يمحوها بصمت، وكذلك ما كتبه جهاز آخر قبل الإضافة.
// - العلف (المرحلة ٣ «ع»، جواب المالك 2026-12-08: «يُكتب ويُصرف لاحقاً»): send_flock_feed مستندٌ بمعرّفاته من الجهاز، ومرجعه معرّف العملية (client_ref الطلب
//   نفسه، فطلبٌ لم يخرج يُحفظ بمرجعه ولا يتغيّر). لا يندمج أبداً ولا يقطع دمجاً ولا يرفع نسخة: الصرف لا يمسّ صفّ اليوم؛ والإعادة بالمرجع والمعرّف لا تصرف
//   مرّتين. ويُحذف من الجهاز بيد صاحبه ما دام لم يخرج (removePending)، وبعده إلغاؤه بالخادم.

const DB_NAME = 'poultry-outbox';
const DB_VERSION = 7;
const OPS = 'ops';
const REVIEW = 'review';
const OPS_BY_OWNER = 'by_owner_created';
const OPS_BY_KEY = 'by_key';
const REVIEW_BY_OWNER = 'by_owner';

/** نافذة ماسكة عملية أكثر من هيج انغلقت أو انسدّت: العملية تنحسم بمرجعها مثل المجهولة. */
export const STALE_CLAIM_MS = 60_000;

export class OutboxError extends Error {
  constructor(readonly code: 'not_queueable' | 'no_identity') {
    super(code);
    this.name = 'OutboxError';
  }
}

/**
 * ترقية القاعدة خطوة لكل نسخة: كل فرع يبني اللي زادته نسخته بس، لأن قاعدة نسخة أقدم بيها مخازنها.
 * النسخة الجاية تضيف `if (oldVersion < 3)` تحت آخرها. مصدّرة حتى الفحص يشغّلها كترقية نسخة أعلى.
 */
export function upgradeOutbox(db: IDBDatabase, oldVersion: number) {
  if (oldVersion < 1) {
    const ops = db.createObjectStore(OPS, { keyPath: 'id' });
    ops.createIndex(OPS_BY_OWNER, ['userId', 'orgId', 'createdAt']);
    ops.createIndex(OPS_BY_KEY, ['userId', 'orgId', 'flockId', 'day']);
    const review = db.createObjectStore(REVIEW, { keyPath: 'id' });
    review.createIndex(REVIEW_BY_OWNER, ['userId', 'orgId']);
  }
  if (oldVersion < 2) {
    // 0032 (الزيارات): لا مخزن ولا فهرس جديد، والعمليات القديمة كما هي. رفع النسخة وحده يفصل نافذة الحزمة القديمة عن الطابور: يصلها
    // versionchange فتسكّر اتصالها (idb.ts)، وفتحها التالي بالنسخة 1 يرفض (VersionError) بدل أن ترفع زيارة بـsave_flock_day أو تدمجها بمجموع اليوم
    // أو تلغيها بصمت.
  }
  if (oldVersion < 3) {
    // 0035 (ورقة القاعة): لا مخزن ولا فهرس جديد. الرفع يفصل نافذة الحزمة القديمة: كانت ترسل عملية الغاز بـsave_flock_day بلا خانات (فتُعدّ
    // «حُفظت» ويضيع الغاز) وتحذف المركون من الجهاز بصمت.
  }
  if (oldVersion < 4) {
    // 0036 (الجولة): لا مخزن ولا فهرس جديد. الرفع يفصل نافذة الحزمة القديمة: كانت ترسل set_flock_dead وadd_flock_gas بـsave_flock_day (فتكتب هلاكات
    // اليوم مجموعاً بلا علمها، وتُعدّ الإضافة «حُفظت» بلا خانات ويضيع الغاز)، وتدمج مجموع اليوم فوق هلاكات لم تُرفع.
  }
  if (oldVersion < 5) {
    // 0037 (الكاز): لا مخزن ولا فهرس جديد. الرفع يفصل نافذة الحزمة القديمة: كانت ترسل set_flock_kerosene بـsave_flock_day بلا خانات (فتُرفض «اكتب رقماً»
    // أو تُعدّ «حُفظت» ويضيع الكاز)، وتدمجه في مجموع اليوم.
  }
  if (oldVersion < 6) {
    // 0042 (البيض): لا مخزن ولا فهرس جديد. الرفع يفصل نافذة الحزمة القديمة: كانت ترسل set_flock_eggs_out وadd_flock_eggs_out وset_flock_eggs_opening
    // بـsave_flock_day بلا خانات (فتُعدّ «حُفظت» ويضيع التسويق والرصيد السابق)، وتدمجها في مجموع اليوم.
  }
  if (oldVersion < 7) {
    // المرحلة ٣ «ع» (العلف بلا نت): لا مخزن ولا فهرس جديد. الرفع يفصل نافذة الحزمة القديمة: كانت ترسل send_flock_feed بـsave_flock_day بلا خانات (فتُعدّ
    // «حُفظت» ويضيع العلف ولا يُصرف)، وتعدّها مجموع يوم في الدمج والنسخ.
  }
}

export function openOutbox(name: string = DB_NAME): Promise<IDBDatabase> {
  return openDatabase(name, DB_VERSION, upgradeOutbox);
}

function isQueueable(fn: string): fn is QueueableFunction {
  return (QUEUEABLE_FUNCTIONS as readonly string[]).includes(fn);
}

/** حدود الخادم: الطيور حتى عشرة ملايين، والقناني حتى 1,000 لليوم، والكاز حتى 20,000 لتر لليوم (0037)، والبيض حتى عشرة ملايين (0042). */
const MAX_BIRDS = 10_000_000;
const MAX_CYLINDERS = 1000;
export const MAX_KEROSENE_LITERS = 20_000;
const MAX_EGGS = 10_000_000;
const whole = (value: unknown, min: number, max: number): value is number => typeof value === 'number' && Number.isInteger(value) && value >= min && value <= max;
/**
 * عمليات خانةٍ واحدة بصفّها (0035 فما بعده): اسم خانتها في الحمولة، وحدّ الخادم لها، و«تُضاف» (true: تُجمع في الخادم إلى ما سُجّل، بلا نسخة) أو تُوضع
 * (بنسخة صفّها، وnull يمسح). الغاز بنوعيه، والكاز (0037)، والتسويق بنوعيه والرصيد السابق (0042).
 */
const ONE: Partial<Record<OutboxOp['fn'], readonly [field: string, max: number, add: boolean]>> = {
  set_flock_gas: ['cylinders', MAX_CYLINDERS, false],
  add_flock_gas: ['add', MAX_CYLINDERS, true],
  set_flock_kerosene: ['liters', MAX_KEROSENE_LITERS, false],
  set_flock_eggs_out: ['eggs_out', MAX_EGGS, false],
  add_flock_eggs_out: ['eggs_out_add', MAX_EGGS, true],
  set_flock_eggs_opening: ['eggs_opening', MAX_EGGS, false],
};
/** قيمة خانة العملية الواحدة في حمولة فُحصت (عدد أو null). */
const amountOf = (payload: unknown, field: string): number | null => (payload as Readonly<Record<string, number | null>>)[field] ?? null;
/**
 * عملية تعدّ «مجموع اليوم» في الدمج والنسخة: مجموع اليوم والزيارة وهلاكات اليوم (لا عمليات الخانة الواحدة ONE: صفوفها ونسخها غير صفّ اليوم، ولا العلف: صرفه
 * لا يمسّ صفّ اليوم، فلا يقطع دمج مجموع اليوم).
 */
const dayLike = (op: OutboxOp): boolean => !ONE[op.fn] && op.fn !== 'send_flock_feed';
/** معرّفات الصرف من الجهاز (crypto.randomUUID) كما يأخذها الخادم uuid؛ واليوم نصّ التقويم؛ والكمية بثلاث مراتب بالضبط (decimalText) وأكبر من صفر. */
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/iu;
const DAY_TEXT = /^\d{4}-\d{2}-\d{2}$/u;
const FEED_QTY = /^[0-9]+\.[0-9]{3}$/u;
const text = (value: unknown): value is string => typeof value === 'string' && value !== '';
/** طلب علف يدخل الطابور (المرحلة ٣ «ع»): معرّفاته ومرجعه، ويومه يوم العملية، وكميته، واسم مادّته ووحدتها، وبلا نسخة. */
function feedValid(input: Extract<EnqueueInput, { fn: 'send_flock_feed' }>): boolean {
  const p: Partial<Record<keyof FlockFeedPayload, unknown>> = input.payload ?? {};
  return (
    text(input.clientRef) && UUID.test(input.clientRef) && text(p.issueId) && UUID.test(p.issueId) && text(p.lineId) && UUID.test(p.lineId) && text(p.itemId) && text(input.flockId) &&
    text(p.qty) && FEED_QTY.test(p.qty) && /[1-9]/u.test(p.qty) && text(p.forDay) && DAY_TEXT.test(p.forDay) && p.forDay === input.day && text(p.itemName) &&
    (p.baseUnit === 'kg' || p.baseUnit === 'L' || p.baseUnit === 'pc') && input.baseVersion === null
  );
}
/** هلاكات الأقسام (0038): من قسمين إلى أربعة، كلّ قسم عدد صحيح بحدود الخادم، ومجموعها الهلاكات المكتوبة معها. */
const partsOf = (parts: unknown, dead: unknown): boolean =>
  Array.isArray(parts) && parts.length >= 2 && parts.length <= 4 && parts.every((part) => whole(part, 0, MAX_BIRDS)) && typeof dead === 'number' && parts.reduce((sum: number, part: number) => sum + part, 0) === dead;

function mergePayload(older: FlockDayPayload, newer: FlockDayPayload): FlockDayPayload {
  const merged: Record<string, unknown> = { ...older };
  for (const [field, value] of Object.entries(newer)) {
    if (value !== null && value !== undefined) merged[field] = value;
  }
  // هلاكات الأقسام مع هلاكاتها أبداً (0038، مراجعة 2026-11-27): هلاكاتٌ جديدة بلا أقسام (القاعة صارت قسماً واحداً بين التعديلين) لا تُبقي أقسام القديمة،
  // فلا يُرسل يومٌ أقسامه لا تساوي هلاكاته.
  if (newer.dead !== null && newer.dead !== undefined && (newer.dead_parts === null || newer.dead_parts === undefined)) delete merged.dead_parts;
  return merged as FlockDayPayload;
}

function sameKey(store: IDBObjectStore, op: Pick<OutboxOp, 'userId' | 'orgId' | 'flockId' | 'day'>) {
  return requestResult(
    store.index(OPS_BY_KEY).getAll([op.userId, op.orgId, op.flockId, op.day]) as IDBRequest<OutboxOp[]>,
  );
}

export type EnqueueInput =
  | { fn: 'save_flock_day'; flockId: string; day: string; payload: FlockDayPayload; baseVersion: number | null }
  | {
      fn: 'save_flock_visit';
      flockId: string;
      day: string;
      payload: FlockVisitPayload;
      baseVersion: number | null;
      /**
       * تعديل زيارة قائمة أو إلغاؤها («عدّل» و«ألغِ»)، لا زيارة جديدة. بنسخة null هي زيارة أضافها هذا الجهاز: إن خرجت عمليتها من الطابور (رُفعت
       * والنافذة مفتوحة) فنسختها 1. والإلغاء تعديلٌ دائماً.
       */
      amend?: boolean;
    }
  /** seen: إضافات الغاز التي رآها في القيمة المعروضة (مراجعة 0042 F2، GasOp.seen). */
  | { fn: 'set_flock_gas'; flockId: string; day: string; payload: FlockGasPayload; baseVersion: number | null; seen?: readonly string[] }
  /** 0036: هلاكات اليوم مرّة، بلا نسخة. */
  | { fn: 'set_flock_dead'; flockId: string; day: string; payload: FlockDeadPayload; baseVersion: null }
  /** 0036: قناني أُرسلت الآن تُضاف إلى مجموع اليوم، بلا نسخة. */
  | { fn: 'add_flock_gas'; flockId: string; day: string; payload: FlockGasAddPayload; baseVersion: null }
  /** 0037: كاز اليوم باللتر بنسخة صفّه (null يمسحه). */
  | { fn: 'set_flock_kerosene'; flockId: string; day: string; payload: FlockKerosenePayload; baseVersion: number | null }
  /** 0042: تسويق اليوم بالبيض بنسخة صفّه (null يمسحه)، وseen إضافات الجولة التي رآها كالغاز. */
  | { fn: 'set_flock_eggs_out'; flockId: string; day: string; payload: FlockEggsOutPayload; baseVersion: number | null; seen?: readonly string[] }
  /** 0042: بيض سُوّق الآن يُضاف إلى تسويق اليوم، بلا نسخة. */
  | { fn: 'add_flock_eggs_out'; flockId: string; day: string; payload: FlockEggsOutAddPayload; baseVersion: null }
  /** 0042: رصيد البيض السابق بنسخته على الوجبة (0 = لم يُكتب)؛ واليوم يوم التسكين. */
  | { fn: 'set_flock_eggs_opening'; flockId: string; day: string; payload: FlockEggsOpeningPayload; baseVersion: number | null }
  /** المرحلة ٣ «ع»: علف بمعرّفاته، ومرجعه clientRef (معرّف العملية)، ويومه يوم الورقة؛ بلا نسخة ولا دمج. */
  | { fn: 'send_flock_feed'; flockId: string; day: string; payload: FlockFeedPayload; baseVersion: null; clientRef: string };

/** معرّف الزيارة لعملية زيارة، وإلا null. */
export const visitIdOf = (op: OutboxOp): string | null => (op.fn === 'save_flock_visit' ? op.payload.visitId : null);

/** صفّ عملية الخانة الواحدة: الإضافة والتصحيح صفٌّ واحد (الغاز بنوعيه والتسويق بنوعيه، مراجعة 0042 F1). */
const rowOf = (fn: string): string => fn.replace('add_', 'set_');

const newestOf = (ops: readonly OutboxOp[]) => ops.reduce<OutboxOp | null>((latest, op) => (!latest || op.createdAt > latest.createdAt ? op : latest), null);

/**
 * يحفظ جولة بالطابور مختومة بالهويّة المؤكّدة، ويدمجها ويّا عملية اللي ما انبعثت بعد: مجموع اليوم (save_flock_day) بأحدث عملية للمفتاح إذا
 * هي منتظرة ومن نوعها، والزيارة (save_flock_visit) بأحدث عملية منتظرة لنفس الزيارة وحدها (زيارتان مختلفتان تُجمعان بالخادم فلا تندمجان، ولا
 * تندمج زيارة بمجموع اليوم). إلغاء زيارة جديدة ما انرفعت يحذف عمليتها ويرجّع null (لا شيء يُرسل)، وهذا وحده null.
 * الشاشات ما تناديه: تنادي saveRound أو saveRounds (round.ts) اللي يسألان persisted() وراه.
 * جولة كاملة بمعاملة IndexedDB واحدة (مراجعة 0036 R3): كلّ عملياتها تُكتب بقواعد الدمج نفسها، أو لا يُكتب شيء. كان «احفظ الجولة» يكتب عملية بعد عملية،
 * ففشل كتابة في منتصفه (التخزين ممتلئ) أبقى ما قبله في الطابور وخاناته مكتوبة، والضغطة الثانية تجمع الغاز مرّتين وتضيف زيارة البيض ثانيةً. والمعاملة
 * readwrite على مخزن العمليات تتسلسل بين التبويبات كما كانت كلّ عملية.
 */
export async function enqueueAll(db: IDBDatabase, stamp: Stamp, inputs: readonly EnqueueInput[], now = Date.now()): Promise<(OutboxOp | null)[]> {
  // كلّ الفحوص قبل أيّ كتابة: عملية لا تدخل الطابور ترفض الجولة كلّها.
  for (const input of inputs) {
    const fn: string = input.fn;
    if (!isQueueable(fn)) throw new OutboxError('not_queueable');
    if (input.fn === 'save_flock_visit' && (typeof input.payload?.visitId !== 'string' || input.payload.visitId === '')) throw new OutboxError('not_queueable');
    // خانة واحدة بصفّها (ONE): الإضافة واحد على الأقلّ حتى حدّ الخادم ليوم وبلا نسخة، والوضع من صفر إلى حدّه أو null (يمسح) ونسخته صفر فأكثر أو null.
    const one = ONE[input.fn];
    if (one) {
      const [field, max, add] = one;
      const value = (input.payload as Readonly<Record<string, unknown>> | undefined)?.[field];
      const base = input.baseVersion;
      if (add ? !whole(value, 1, max) || base !== null : (value !== null && !whole(value, 0, max)) || (base !== null && !whole(base, 0, Number.MAX_SAFE_INTEGER)))
        throw new OutboxError('not_queueable');
    }
    // 0036: الهلاكات عدد صحيح بحدود الخادم بلا نسخة.
    if (input.fn === 'set_flock_dead' && (!whole(input.payload?.dead, 0, MAX_BIRDS) || input.baseVersion !== null)) throw new OutboxError('not_queueable');
    // 0038: هلاكات الأقسام صالحة ومجموعها الهلاكات، ولا تُكتب بلاها في مجموع اليوم.
    if (input.fn === 'set_flock_dead' && input.payload.parts !== undefined && !partsOf(input.payload.parts, input.payload.dead)) throw new OutboxError('not_queueable');
    if (input.fn === 'save_flock_day' && input.payload?.dead_parts !== undefined && input.payload.dead_parts !== null && !partsOf(input.payload.dead_parts, input.payload.dead)) throw new OutboxError('not_queueable');
    if (input.fn === 'send_flock_feed' && !feedValid(input)) throw new OutboxError('not_queueable');
  }
  if (!stamp.userId || !stamp.orgId) throw new OutboxError('no_identity');
  return transact(db, OPS, 'readwrite', async (tx) => {
    const store = tx.objectStore(OPS);
    const written: (OutboxOp | null)[] = [];
    for (const input of inputs) written.push(await write(store, stamp, input, now));
    return written;
  });
}

/** عملية واحدة داخل معاملة مفتوحة: الدمج بعمليات مفتاحها كما هي فيها (ومنها ما كُتب قبلها في المعاملة نفسها)، أو عملية جديدة. */
async function write(store: IDBObjectStore, stamp: Stamp, input: EnqueueInput, now: number): Promise<OutboxOp | null> {
  const key = { userId: stamp.userId, orgId: stamp.orgId, flockId: input.flockId, day: input.day };
  const existing = await sameKey(store, key);
  let baseVersion = input.baseVersion;
  const one = ONE[input.fn];
  if (input.fn === 'send_flock_feed') {
    // العلف لا يندمج أبداً: عملية بمرجعه. وحفظ الطلب نفسه ثانيةً (المرجع نفسه) يرجّع عمليته كما هي، لا عملية ثانية ولا فشلاً.
    const same = (await requestResult(store.get(input.clientRef) as IDBRequest<OutboxOp | undefined>)) ?? null;
    if (same) {
      if (same.fn !== 'send_flock_feed' || same.userId !== stamp.userId || same.orgId !== stamp.orgId) throw new OutboxError('not_queueable');
      return same;
    }
  } else if (input.fn === 'set_flock_dead') {
    // أحدث عملية هلاكات لليوم وحدها، وبس إذا بعدها منتظرة: القيمة الأحدث تحلّ محلّ القديمة (لم تُرسل، فلا شيء يُضاف).
    const open = newestOf(existing.filter((op) => op.fn === 'set_flock_dead'));
    if (open?.fn === 'set_flock_dead' && open.state === 'pending') {
      const merged: DeadOp = { ...open, payload: input.payload.parts ? { dead: input.payload.dead, parts: [...input.payload.parts] } : { dead: input.payload.dead }, updatedAt: now };
      await requestResult(store.put(merged));
      return merged;
    }
  } else if (one) {
    // خانة واحدة بصفّها (ONE): أحدث عملية لصفّها في المفتاح (الإضافة والتصحيح صفٌّ واحد)، وبس إذا هي من نوعها وبعدها منتظرة (لم تُرسل قطّ). الإضافة (قناني
    // الغاز، والتسويق من الجولة) تُجمع فيها ما دام المجموع في حدّ الخادم ليوم، وإلّا عملية بجنبها؛ والوضع (الغاز والكاز والتسويق من الورقة، والرصيد السابق)
    // يحلّ محلّ قيمتها ونسختها كما هي ويضيف ما رآه إلى ما رأته، ومسحُ ما لم يُرسل وحده في صفّه ولم يرَ قيمةً في الخادم يحذفها (unsentAlone). وأحدثها من النوع
    // الآخر: عملية بعدها (مراجعة 0042 F1).
    const [field, max, add] = one;
    const row = existing.filter((op) => rowOf(op.fn) === rowOf(input.fn));
    const open = newestOf(row);
    if (open?.fn === input.fn && open.state === 'pending') {
      const value = amountOf(input.payload, field);
      const sum = (amountOf(open.payload, field) ?? 0) + (value ?? 0);
      if (!add && value === null && unsentAlone(open, row)) {
        await requestResult(store.delete(open.id));
        return null;
      }
      if (!add || sum <= max) {
        const seen = [...new Set([...('seen' in open ? (open.seen ?? []) : []), ...('seen' in input ? (input.seen ?? []) : [])])];
        const merged = { ...open, payload: { [field]: add ? sum : value }, ...(seen.length > 0 ? { seen } : {}), updatedAt: now } as OutboxOp;
        await requestResult(store.put(merged));
        return merged;
      }
    }
  } else if (input.fn === 'save_flock_visit') {
    const visitId = input.payload.visitId;
    const own = existing.filter((op) => visitIdOf(op) === visitId);
    // الدمج بأحدث عملية للزيارة بس، وبس إذا بعدها منتظرة (عملية ممسوكة أو مجهولة تنحسم أوّلاً، والتالية بعدها بنسختها).
    const open = newestOf(own);
    if (open?.fn === 'save_flock_visit' && open.state === 'pending') {
      if (input.payload.void && open.baseVersion === null) {
        await requestResult(store.delete(open.id));
        return null;
      }
      // المحتوى كاملاً يحلّ محلّ محتواها، ونسختها كما هي (النسخة التي يفحصها الخادم).
      const merged: OutboxOp = { ...open, payload: { ...input.payload }, updatedAt: now };
      await requestResult(store.put(merged));
      return merged;
    }
    // تعديل زيارة أضافها هذا الجهاز أو إلغاؤها (بلا نسخة) وعمليتها لم تعد بالطابور: رُفعت بعد ما فُتحت النافذة (أو رُدّت)، فنسختها 1 ما لم
    // تُعدَّل من جهاز آخر (والخادم يجيب حينها stale_visit). كان الإلغاء يرجّع null فيُقال «أُلغيت قبل أن تُرسل» وهي بالخادم، والتعديل يصير إضافة
    // لمعرّف موجود (stale_visit). وعمليتها في الطريق (ممسوكة أو مجهولة): نسخة null، وحفظها يرفعها (removeSaved).
    if ((input.amend || input.payload.void) && input.baseVersion === null && own.length === 0) baseVersion = 1;
  } else if (input.fn === 'save_flock_day') {
    // الدمج بأحدث عملية للمفتاح بس، وبس إذا بعدها منتظرة ومن نوعها: عمليتان منتظرتان لنفس اليوم ممكنة (عملية رجعت للانتظار بلا ما
    // تنبعث)، والدمج بالأقدم كان يرفع القيمة الجديدة أوّل وتدوسها القديمة؛ وزيارة بعدها تقطع الدمج فيبقى الترتيب كما كُتب.
    const open = newestOf(existing.filter(dayLike));
    if (open?.fn === 'save_flock_day' && open.state === 'pending') {
      const merged: DayOp = { ...open, payload: mergePayload(open.payload, input.payload), updatedAt: now };
      await requestResult(store.put(merged));
      return merged;
    }
  }
  // ترتيب صارم لنفس المفتاح حتى لو انحفظت عمليتان بنفس الملّي ثانية.
  const createdAt = existing.reduce((latest, op) => Math.max(latest, op.createdAt + 1), now);
  const op = {
    id: input.fn === 'send_flock_feed' ? input.clientRef : crypto.randomUUID(),
    fn: input.fn,
    ...key,
    displayName: stamp.displayName,
    payload: { ...input.payload },
    ...('seen' in input && input.seen?.length ? { seen: [...input.seen] } : {}),
    baseVersion,
    state: 'pending',
    attempts: 0,
    claimToken: null,
    claimedAt: null,
    createdAt,
    updatedAt: now,
    lastError: null,
  } as OutboxOp;
  await requestResult(store.add(op));
  return op;
}

interface Claimed {
  op: OutboxOp;
  /** النتيجة مجهولة: نسأل الخادم بالمرجع قبل أي إعادة. */
  resolveFirst: boolean;
  /** حالتها قبل المسك، ترجعلها إذا ما انبعث شي. */
  previous: OpState;
}

/**
 * مسك حيّ = عمره بين صفر والمهلة. مسك مختوم بالمستقبل (ساعة الجهاز رجعت لورا بعده) ميّت مو حيّ:
 * لو انحسب حيّاً يسدّ العملية وكل تعديلات يومها لحدّ ما الساعة الصحيحة تعبر الختم الغلط.
 */
function liveClaim(op: OutboxOp, now: number): boolean {
  if (op.state !== 'sending' || op.claimedAt === null) return false;
  const age = now - op.claimedAt;
  return age >= 0 && age < STALE_CLAIM_MS;
}

/** يمسك أقدم عملية للمستخدم والمنشأة بمعاملة وحدة، فنافذتان ما تمسكان نفس العملية. */
function claimNext(db: IDBDatabase, stamp: Stamp, token: string, now: number): Promise<Claimed | null> {
  return transact(db, OPS, 'readwrite', async (tx) => {
    const store = tx.objectStore(OPS);
    const range = IDBKeyRange.bound([stamp.userId, stamp.orgId, -Infinity], [stamp.userId, stamp.orgId, Infinity]);
    const ops = await requestResult(store.index(OPS_BY_OWNER).getAll(range) as IDBRequest<OutboxOp[]>);
    const blockedKeys = new Set<string>();
    for (const op of ops) {
      const key = `${op.flockId}\u0000${op.day}`;
      if (blockedKeys.has(key)) continue;
      if (liveClaim(op, now)) {
        blockedKeys.add(key);
        continue;
      }
      const resolveFirst = op.state === 'unknown' || op.state === 'sending';
      // مسك ميّت نتيجته مجهولة: يرجع unknown مو sending بلا ماسك، والثنتين تنحسم بمرجعها أوّلاً.
      const previous: OpState = op.state === 'sending' ? 'unknown' : op.state;
      const claimed: OutboxOp = { ...op, state: 'sending', claimToken: token, claimedAt: now, updatedAt: now };
      await requestResult(store.put(claimed));
      return { op: claimed, resolveFirst, previous };
    }
    return null;
  });
}

/** يرجّع العملية لحالة انتظار إذا بعدها ماسكتها هاي النافذة. */
function release(db: IDBDatabase, op: OutboxOp, state: OpState, now: number, error: string | null, countAttempt: boolean) {
  return transact(db, OPS, 'readwrite', async (tx) => {
    const store = tx.objectStore(OPS);
    const current = (await requestResult(store.get(op.id) as IDBRequest<OutboxOp | undefined>)) ?? null;
    if (!current || current.claimToken !== op.claimToken) return false;
    await requestResult(
      store.put({
        ...current,
        state,
        claimToken: null,
        claimedAt: null,
        attempts: countAttempt ? current.attempts + 1 : current.attempts,
        lastError: error ?? current.lastError,
        updatedAt: now,
      }),
    );
    return true;
  });
}

/** نسخة صفّ اليوم في جواب زيارة محفوظة (flock_day_json بعد الزيارة)، أو null: لا تبقى زيارة حيّة، أو شكل غريب. */
export function visitDayVersion(day: unknown): number | null {
  if (typeof day !== 'object' || day === null) return null;
  const version = (day as { version?: unknown }).version;
  return typeof version === 'number' && Number.isInteger(version) && version >= 1 ? version : null;
}

/**
 * مسح غازٍ أو كازٍ لم يُرسل قطّ (مراجعة 2026-11-27): العملية المنتظرة وحدها لصفّها في اليوم وبلا نسخة لم ترَ صفّاً في الخادم، فمسحها لا يبقي شيئاً يُرسل
 * فتُحذف (كإلغاء زيارة لم تُرسل). كانت تصير {فارغ} بلا نسخة، والخادم يجيبها «حُفظ» بلا صفّ ولا نسخة. وعمليةٌ أخرى لصفّها في اليوم (أقدم في الطريق أو
 * مجهولة النتيجة، أو إضافة من الجولة قبلها) تُبقي الدمج: نسختها تأتي من جواب تلك (removeSaved)، ولو حُذفت المنتظرة لبقيت قيمة تلك في الخادم والمطلوب
 * مسحها (مراجعة 0042 F1: كان مسح تصحيحٍ بعد إضافة يحذف التصحيح ويُبقيها).
 */
function unsentAlone(open: OutboxOp, row: readonly OutboxOp[]): boolean {
  // والرصيد السابق (0042) نسخته على الوجبة 0 حين لم يُكتب قطّ: لم يرَ قيمة في الخادم كالنسخة null للصفّ الغائب.
  return (open.baseVersion === null || (open.fn === 'set_flock_eggs_opening' && open.baseVersion === 0)) && row.length === 1;
}

/**
 * إضافةٌ ترفع نسخة تصحيحٍ بعدها (مراجعة 0042 F2): رآها التصحيح في القيمة التي حلّ محلّها (seen)، ولم يُكتب صفّها بينها وبين ما رآه (الإضافة تكبّر نسخة
 * صفّها واحداً، والصفّ الغائب 0: نسختها بعدها ما رآه + 1). وإلّا فالتصحيح يمحو ما لم يره (إضافةً في الطريق أو مجهولة النتيجة، أو كتابةَ جهاز آخر قبلها)،
 * فيبقى بنسخته ويُردّ stale إلى رفّ المراجعة.
 */
const sawAdd = (op: OutboxOp, saved: Extract<SendResult, { kind: 'saved' }>, next: { seen?: string[]; baseVersion: number | null }): boolean =>
  next.seen?.includes(op.id) === true && saved.version === (next.baseVersion ?? 0) + 1;

/** النسخة التي ترفعها عملية حُفظت لعملية بعدها لنفس (الفوج، اليوم)، أو null: لا علاقة بين نسختيهما. */
function versionFor(op: OutboxOp, saved: Extract<SendResult, { kind: 'saved' }>, next: OutboxOp): number | null {
  switch (op.fn) {
    case 'set_flock_gas':
    case 'add_flock_gas':
      // غاز اليوم بعد التصحيح أو الإضافة: نسخة صفّه لتصحيح الغاز بعده (الإضافة لا نسخة لها)؛ وبعد الإضافة لتصحيحٍ رآها وحده (مراجعة 0042 F2، sawAdd).
      return next.fn === 'set_flock_gas' && (op.fn === next.fn || sawAdd(op, saved, next)) ? saved.version : null;
    case 'set_flock_eggs_out':
    case 'add_flock_eggs_out':
      // تسويق اليوم بعد التصحيح أو الإضافة (0042): نسخة صفّه لتصحيح الورقة بعده (الإضافة لا نسخة لها)، وبعد الإضافة لتصحيحٍ رآها وحده كالغاز.
      return next.fn === 'set_flock_eggs_out' && (op.fn === next.fn || sawAdd(op, saved, next)) ? saved.version : null;
    case 'set_flock_kerosene':
    case 'set_flock_eggs_opening':
    case 'save_flock_day':
      // كاز اليوم (0037) والرصيد السابق (0042) ومجموع اليوم: نسخة صفّه لعملية من نوعها بعده وحدها.
      return next.fn === op.fn ? saved.version : null;
    case 'set_flock_dead':
      // هلاكات اليوم تغيّر صفّه: نسخته بعدها (من جوابها) لمجموع اليوم بعدها، كالزيارة.
      return next.fn === 'save_flock_day' ? visitDayVersion(saved.day) : null;
    case 'save_flock_visit':
      if (visitIdOf(next) === op.payload.visitId) return saved.version;
      // الزيارة تغيّر صفّ اليوم أيضاً: نسخته بعدها (من جوابها) لعمليات مجموع اليوم بعدها، وإلا رُدّت stale_day وهي كُتبت على ما يراه صاحبها (مراجعة
      // 0035: زيارة ثمّ هلاكات اليوم من الورقة قبل الرفع).
      return next.fn === 'save_flock_day' ? visitDayVersion(saved.day) : null;
    case 'send_flock_feed':
      // الصرف لا يمسّ صفّاً بنسخة: لا نسخة لما بعده.
      return null;
  }
}

function removeSaved(db: IDBDatabase, op: OutboxOp, saved: Extract<SendResult, { kind: 'saved' }>, now: number) {
  return transact(db, OPS, 'readwrite', async (tx) => {
    const store = tx.objectStore(OPS);
    await requestResult(store.delete(op.id));
    for (const next of await sameKey(store, op)) {
      if (next.id === op.id) continue;
      // النسخة لما بعدها من النوع نفسه: نسخة صفّ اليوم لعمليات مجموع اليوم، ونسخة الزيارة لعمليات الزيارة نفسها (لا لزيارة أخرى)، ونسخة صفّ الغاز
      // لعمليات الغاز؛ ونسخة صفّ اليوم بعد زيارة لعمليات مجموع اليوم.
      const version = versionFor(op, saved, next);
      if (version === null) continue;
      const base = next.baseVersion === null ? version : Math.max(next.baseVersion, version);
      if (base !== next.baseVersion) await requestResult(store.put({ ...next, baseVersion: base, updatedAt: now }));
    }
    return true;
  });
}

/**
 * يرفع العملية من الطابور إلى رفّ المراجعة بسببها: الرفض برمزه وتلميحه، والنسخة الأقدم (stale_*) بقيمة الخادم، والمركون («parked») وسبب ركنه في hint
 * (flock_closed وout_of_scope وperiod_locked، أو date_too_old من خادم قبل 0035)، وهلاكات يوم سُجّلت قبلها (dead_recorded، 0036) بصفّ اليوم كما هو.
 */
function moveToReview(
  db: IDBDatabase,
  op: OutboxOp,
  result: Extract<SendResult, { kind: 'stale_day' | 'stale_visit' | 'stale_gas' | 'stale_kerosene' | 'stale_eggs_out' | 'stale_eggs_opening' | 'dead_recorded' | 'rejected' | 'parked' }>,
  now: number,
) {
  const entry: ReviewEntry = {
    id: op.id,
    userId: op.userId,
    orgId: op.orgId,
    displayName: op.displayName,
    op: { ...op, state: 'pending', claimToken: null, claimedAt: null },
    reason: result.kind === 'rejected' ? result.code : result.kind,
    hint: result.kind === 'rejected' ? result.hint : result.kind === 'parked' ? (result.reason ?? null) : null,
    server: result.kind === 'rejected' || result.kind === 'parked' ? null : result.server,
    at: now,
  };
  return transact(db, [OPS, REVIEW], 'readwrite', async (tx) => {
    await requestResult(tx.objectStore(OPS).delete(op.id));
    await requestResult(tx.objectStore(REVIEW).put(entry));
    return true;
  });
}

export type FlushStop = 'done' | 'no_session' | 'network' | 'identity' | 'subscription';

export interface FlushReport {
  saved: number;
  parked: number;
  review: number;
  stopped: FlushStop;
}

async function sessionUserId(transport: Transport): Promise<string | null> {
  try {
    return await transport.currentUserId();
  } catch { // swallow-ok: جلسة ما انعرفت = ماكو جلسة، فما ينبعث شي
    return null;
  }
}

/**
 * يرفع عمليات المستخدم والمنشأة بالترتيب. قبل كل مسك ومرّة ثانية لصق الإرسال: جلسة بلا خطأ ومستخدمها
 * = المختوم، وإلا ما ينبعث شي.
 */
export async function flush(
  db: IDBDatabase,
  stamp: Stamp,
  transport: Transport,
  clock: () => number = Date.now,
): Promise<FlushReport> {
  const report: FlushReport = { saved: 0, parked: 0, review: 0, stopped: 'done' };
  const token = crypto.randomUUID();
  for (;;) {
    if ((await sessionUserId(transport)) !== stamp.userId) {
      report.stopped = 'no_session';
      return report;
    }
    const claimed = await claimNext(db, stamp, token, clock());
    if (!claimed) return report;
    const { op } = claimed;

    let result: SendResult | null = null;
    try {
      if (claimed.resolveFirst) result = await transport.lookup(op);
      // السؤال عن المرجع رحلة شبكة كاملة (وطويلة على 2G)، والحساب ممكن يتبدّل بنصّها بجهاز مشترك:
      // الهويّة تنفحص من جديد لصق الإرسال، وإلا جولة علي ترتفع بجلسة حسن.
      if (result === null && (await sessionUserId(transport)) === stamp.userId) result = await transport.send(op);
    } catch (error) {
      await release(db, op, 'unknown', clock(), error instanceof Error ? error.message : 'network', true);
      report.stopped = 'network';
      return report;
    }
    if (result === null) {
      // ما انبعث شي: ترجع لحالتها قبل المسك، وما تنحسب محاولة.
      await release(db, op, claimed.previous, clock(), null, false);
      report.stopped = 'no_session';
      return report;
    }

    switch (result.kind) {
      case 'saved':
        await removeSaved(db, op, result, clock());
        report.saved += 1;
        break;
      case 'parked':
        await moveToReview(db, op, result, clock());
        report.parked += 1;
        break;
      case 'stale_day':
      case 'stale_visit':
      case 'stale_gas':
      case 'stale_kerosene':
      case 'stale_eggs_out':
      case 'stale_eggs_opening':
      case 'dead_recorded':
      case 'rejected':
        await moveToReview(db, op, result, clock());
        report.review += 1;
        break;
      case 'identity_rejected':
        await release(db, op, 'held_identity', clock(), 'identity_rejected', false);
        report.stopped = 'identity';
        return report;
      case 'subscription_expired':
        await release(db, op, 'held_subscription', clock(), 'subscription_expired', false);
        report.stopped = 'subscription';
        return report;
    }
  }
}

export interface QueueSummary {
  /** عمليات الداخل بهاي المنشأة. */
  mine: number;
  held: 'identity' | 'subscription' | null;
  /** عمليات غيره بهذا الجهاز، بلا تفاصيلها: تنتظر دخول أصحابها. */
  others: { userId: string; orgId: string; displayName: string; count: number }[];
}

export async function summarize(db: IDBDatabase, stamp: Stamp): Promise<QueueSummary> {
  const all = await transact(db, OPS, 'readonly', (tx) =>
    requestResult(tx.objectStore(OPS).getAll() as IDBRequest<OutboxOp[]>),
  );
  const summary: QueueSummary = { mine: 0, held: null, others: [] };
  const others = new Map<string, QueueSummary['others'][number]>();
  for (const op of all) {
    if (op.userId === stamp.userId && op.orgId === stamp.orgId) {
      summary.mine += 1;
      if (op.state === 'held_identity') summary.held = 'identity';
      else if (op.state === 'held_subscription' && summary.held === null) summary.held = 'subscription';
      continue;
    }
    const key = `${op.userId}\u0000${op.orgId}`;
    const entry = others.get(key) ?? { userId: op.userId, orgId: op.orgId, displayName: op.displayName, count: 0 };
    entry.count += 1;
    others.set(key, entry);
  }
  summary.others = [...others.values()];
  return summary;
}

/**
 * عمليات الداخل بهاي المنشأة اللي ما انرفعت بعد (كل الحالات)، بترتيب إنشائها: الجولة تعرض قيمها فوق المحفوظ بالخادم وتنقّص الحيّ
 * المحلّي بيها (FOUNDATION ٢١٧). قراءة بس.
 */
export function pendingOps(db: IDBDatabase, stamp: Stamp): Promise<OutboxOp[]> {
  const range = IDBKeyRange.bound([stamp.userId, stamp.orgId, -Infinity], [stamp.userId, stamp.orgId, Infinity]);
  return transact(db, OPS, 'readonly', (tx) => requestResult(tx.objectStore(OPS).index(OPS_BY_OWNER).getAll(range) as IDBRequest<OutboxOp[]>));
}

/**
 * «احذف من الجهاز» لعلف لم يخرج من الجهاز (المرحلة ٣ «ع»): عملية علف لصاحبها ومنتظرة (pending: لم تُرسل قطّ) تُحذف وترجع true. وما في الطريق أو مجهول
 * النتيجة أو ينتظر الدخول (ربّما وصل الخادم) لا يُمسّ ويرجع false: إلغاؤه بالخادم بعد وصوله. بمعاملة على مخزن العمليات، فرافعٌ في نافذة أخرى يمسكها قبلها
 * أو لا يجدها بعدها.
 */
export function removePending(db: IDBDatabase, stamp: Stamp, id: string): Promise<boolean> {
  return transact(db, OPS, 'readwrite', async (tx) => {
    const store = tx.objectStore(OPS);
    const op = (await requestResult(store.get(id) as IDBRequest<OutboxOp | undefined>)) ?? null;
    if (!op || op.fn !== 'send_flock_feed' || op.state !== 'pending' || op.userId !== stamp.userId || op.orgId !== stamp.orgId) return false;
    await requestResult(store.delete(id));
    return true;
  });
}

/** «احذفه» من رفّ المراجعة بيد صاحبه وحده (صفّ مستخدمه ومنشأته): الحذف الوحيد للرفّ. */
export function removeReview(db: IDBDatabase, stamp: Stamp, id: string): Promise<boolean> {
  return transact(db, REVIEW, 'readwrite', async (tx) => {
    const store = tx.objectStore(REVIEW);
    const entry = (await requestResult(store.get(id) as IDBRequest<ReviewEntry | undefined>)) ?? null;
    if (!entry || entry.userId !== stamp.userId || entry.orgId !== stamp.orgId) return false;
    await requestResult(store.delete(id));
    return true;
  });
}

/** رفّ المراجعة لصاحبه بس. */
export function reviewEntries(db: IDBDatabase, stamp: Stamp): Promise<ReviewEntry[]> {
  return transact(db, REVIEW, 'readonly', (tx) =>
    requestResult(
      tx.objectStore(REVIEW).index(REVIEW_BY_OWNER).getAll([stamp.userId, stamp.orgId]) as IDBRequest<ReviewEntry[]>,
    ),
  );
}
