import type { FeedSent } from '../repo/hallSheet';

// الطابور بلا نت لفشل الشبكة وحده. ما يدخله إلا كتابات الجولة: save_flock_day (مفتاح طبيعي «فوج + يوم» وbase_version: مجموع اليوم من ورقة القاعة،
// 0035) وsave_flock_visit (0032: زيارة بمعرّف من الجهاز ونسختها، تُجمع ولا تتعارض) وset_flock_gas (0035: قناني غاز اليوم بنسخة صفّها، «فوج + يوم»)،
// ومنذ 0036 (الجولة، كلمة المالك 2026-11-24): set_flock_dead (هلاكات اليوم مرّة واحدة: لا نسخة، والخادم يقول «سُجّلت قبل» بـdead_recorded) وadd_flock_gas
// (قناني أُرسلت الآن تُضاف إلى مجموع اليوم: لا نسخة، وكلّ إضافة بمرجعها)، ومنذ 0037 (رسالة الزبون 2026-11-26): set_flock_kerosene (كاز اليوم باللتر بنسخة
// صفّه، «فوج + يوم»، كالغاز من ورقة القاعة وحدها)، ومنذ 0042 (رسالة المالك 2026-12-05): set_flock_eggs_out (تسويق اليوم بالبيض بنسخة صفّه، من الورقة)
// وadd_flock_eggs_out (بيض سُوّق الآن يُضاف إلى تسويق اليوم، من الجولة: لا نسخة) وset_flock_eggs_opening (رصيد البيض السابق للوجبة بنسخته الخاصّة، و«اليوم»
// يوم التسكين: هناك يركنه الخادم).
// ماكو post_* ولا تسديد، لأن السحب من الدفعات والديون يحتاج الرصيد الحقيقي لحظة الترحيل. والمستثنى الوحيد العلف (المرحلة ٣ «ع»، جواب المالك 2026-12-08:
// «يُكتب ويُصرف لاحقاً»): send_flock_feed بمعرّفات الصرف من الجهاز، يُصرف من «رصيد العلف» بتاريخ وصوله للخادم ويُعرض على يوم الورقة، وإن لم يكفِ
// الرصيد وقتها لا يُصرف شيء ويبقى في رفّ المراجعة بسببه.

export const QUEUEABLE_FUNCTIONS = ['save_flock_day', 'save_flock_visit', 'set_flock_gas', 'set_flock_dead', 'add_flock_gas', 'set_flock_kerosene', 'set_flock_eggs_out', 'add_flock_eggs_out', 'set_flock_eggs_opening', 'send_flock_feed'] as const;
export type QueueableFunction = (typeof QUEUEABLE_FUNCTIONS)[number];

/** ختم الهويّة: المستخدم والمنشأة اللي أكّدها الخادم لحظة الحفظ. العملية ما ترتفع إلا بهويّتها. */
export interface Stamp {
  userId: string;
  orgId: string;
  displayName: string;
}

/** خانات الجولة مجموع اليوم مو إضافة. null أو غياب الخانة = «بلا تغيير»، و0 = صفر. */
export interface FlockDayPayload {
  dead?: number | null;
  culled?: number | null;
  feed_kg?: string | null;
  /** الماء خارج الجولة (كلمة المالك 2026-11-11): لا تكتبه الجولة، وعملية قديمة بالطابور تحمله تُرسل كما هي. */
  water_l?: string | null;
  temp_min?: string | null;
  temp_max?: string | null;
  eggs_total?: number | null;
  eggs_cracked?: number | null;
  eggs_broken?: number | null;
  note?: string | null;
  /** 0038: هلاكات كلّ قسم في قاعة مقسومة، مع dead (مجموعها) دائماً لا وحدها. */
  dead_parts?: number[] | null;
}

/**
 * زيارة (0032) بمحتواها كاملاً، لا «بلا تغيير»: الإضافة والتعديل والإلغاء كلّها بالمحتوى نفسه، والفارغ فارغ (النافق والمستبعد 0، والباقي null).
 * recordedAt وقت التسجيل على الجهاز (ISO)، والتعديل يحمل وقت الزيارة الأصليّ.
 */
export interface FlockVisitPayload {
  visitId: string;
  recordedAt: string;
  /** null: لم يُكتب في الزيارة (الخادم يعدّه صفراً في العمود)؛ والصفر المكتوب صفر. */
  dead: number | null;
  culled: number | null;
  feed_kg: string | null;
  eggs_total: number | null;
  eggs_cracked: number | null;
  eggs_broken: number | null;
  note: string | null;
  void: boolean;
}

/** غاز اليوم (0035، جواب المالك 2026-11-21: عدد قناني فقط): العدد كما كُتب، وnull يمسحه. */
export interface FlockGasPayload {
  cylinders: number | null;
}

/**
 * خانات مجموع اليوم غائبة (undefined) في حمولتَي 0036، نوعاً فقط: شاشة تقرأ الحمولة بلا تمييز دالّتها (ورقة القاعة: ما ينتظر الرفع وما رُكن) تبقى
 * تُترجَم؛ ولا تُكتب هذه الخانات في الحمولتين أبداً.
 */
type Absent<T> = { [K in keyof T]?: undefined };

/**
 * هلاكات اليوم مرّة واحدة (0036، set_flock_dead): العدد كما كُتب (صفر = «لا هلاكات اليوم»)، ولا تُضاف إلى ما سُجّل؛ وفي قاعة مقسومة (0038) هلاكات كلّ قسم
 * (parts) ومجموعها dead.
 */
export type FlockDeadPayload = Absent<Omit<FlockDayPayload, 'dead'>> & {
  dead: number;
  parts?: number[];
};

/** قناني غاز أُرسلت الآن (0036، add_flock_gas): تُضاف إلى مجموع اليوم (جواب المالك: «2 الصبح + 1 العصر = 3»). */
export type FlockGasAddPayload = Absent<FlockDayPayload> & {
  add: number;
};

/** كاز اليوم باللتر (0037، جواب المالك 2026-11-26: رقم فقط مثل الغاز، عمود واحد باللتر والبرميل 200 لتر يُحوَّل على الجهاز): كما كُتب، وnull يمسحه. */
export type FlockKerosenePayload = Absent<FlockDayPayload> & {
  liters: number | null;
};

/**
 * تسويق اليوم بالبيض (0042، جواب المالك 2026-12-05: «كمية في الورقة الآن»): كما كُتب في الورقة (كارتوناً وطبقة على الشاشة، بيضاً هنا)، وnull يمسحه. أسماء
 * الخانات أسماء مركون الخادم نفسه ({"eggs_out": n})، فلا تلتقي بخانات مجموع اليوم ولا بإضافة الغاز (add).
 */
export type FlockEggsOutPayload = Absent<FlockDayPayload> & {
  eggs_out: number | null;
};

/** بيض سُوّق الآن من الجولة (0042، add_flock_eggs_out): يُضاف إلى تسويق اليوم، من 1 إلى 10,000,000. */
export type FlockEggsOutAddPayload = Absent<FlockDayPayload> & {
  eggs_out_add: number;
};

/** رصيد البيض السابق للوجبة (0042، set_flock_eggs_opening): كما كُتب بالبيض، وnull يمسحه. */
export type FlockEggsOpeningPayload = Absent<FlockDayPayload> & {
  eggs_opening: number | null;
};

/**
 * علف «يُكتب ويُصرف لاحقاً» (المرحلة ٣ «ع»): طلب send_flock_feed كما يُرسل حرفاً بمعرّفات الصرف والسطر (والمرجع معرّف العملية)، والكمية نصّ بثلاث مراتب
 * بوحدة أساس المادّة («50.000»)، ويوم الورقة forDay (يوم العملية نفسه). واسم المادّة ووحدتها للعرض وحده («على الجهاز» ورفّ المراجعة)، لا تُرسل.
 */
export type FlockFeedPayload = Absent<FlockDayPayload> & {
  issueId: string;
  lineId: string;
  itemId: string;
  qty: string;
  forDay: string;
  itemName: string;
  baseUnit: 'kg' | 'L' | 'pc';
};

export type OpState =
  /** تنتظر الرفع، وتندمج ويّاها التعديلات اللاحقة (لنفس اليوم في save_flock_day، ولنفس الزيارة في save_flock_visit). */
  | 'pending'
  /** نافذة ماسكتها وترفعها هسه. */
  | 'sending'
  /** طلعت وجوابها ما رجع: تنحسم بمرجعها أوّلاً قبل أي إعادة. */
  | 'unknown'
  /** الخادم رفض الهويّة: تنتظر دخولاً جديداً، ما تنحسب محاولة وما تروح لرفّ المراجعة. */
  | 'held_identity'
  /** الاشتراك منتهي: محفوظة بالجهاز وترتفع بعد التجديد. */
  | 'held_subscription';

interface OpBase extends Stamp {
  /** client_ref مولود بالجهاز: الإعادة بنفسه ما تضاعف شي. */
  id: string;
  flockId: string;
  day: string;
  /**
   * save_flock_day: نسخة صفّ اليوم اللي شافها المستخدم (null = «أتوقّع ماكو صفّ»). save_flock_visit: نسخة الزيارة (null = زيارة جديدة).
   * set_flock_gas: نسخة صفّ غاز اليوم (null = لا صفّ بعد)، وset_flock_kerosene نسخة صفّ كازه، وset_flock_eggs_out نسخة صفّ تسويقه (0042). set_flock_dead
   * وadd_flock_gas وadd_flock_eggs_out وsend_flock_feed: null دائماً (لا نسخة تُشرط). set_flock_eggs_opening: نسخة الرصيد السابق على الوجبة (0 = لم يُكتب قطّ).
   */
  baseVersion: number | null;
  state: OpState;
  attempts: number;
  claimToken: string | null;
  claimedAt: number | null;
  createdAt: number;
  updatedAt: number;
  lastError: string | null;
}

/** اسم الدالّة اللي انكتبت إلها: الرافع ينادي نفسها، والحمولة بشكلها. */
export interface DayOp extends OpBase {
  fn: 'save_flock_day';
  payload: FlockDayPayload;
}

export interface VisitOp extends OpBase {
  fn: 'save_flock_visit';
  payload: FlockVisitPayload;
}

export interface GasOp extends OpBase {
  fn: 'set_flock_gas';
  payload: FlockGasPayload;
  /**
   * إضافات صفّه (add_flock_*) التي رآها من كتبه في القيمة التي حلّ محلّها (مراجعة 0042 F2): حفظُ إضافةٍ منها وحدها يرفع نسخته، وبس إذا لم يُكتب صفّها بينها
   * وبين ما رآه (removeSaved وsawAdd). إضافةٌ لم يرها (في الطريق أو مجهولة النتيجة) أو كتابةُ جهاز آخر قبلها تُحفظ وهو بنسخته فيُردّ stale إلى رفّ المراجعة،
   * لا يمحوها بصمت؛ والعملية بلا seen (قبل المراجعة) كذلك.
   */
  seen?: string[];
}

export interface DeadOp extends OpBase {
  fn: 'set_flock_dead';
  payload: FlockDeadPayload;
}

export interface GasAddOp extends OpBase {
  fn: 'add_flock_gas';
  payload: FlockGasAddPayload;
}

export interface KeroseneOp extends OpBase {
  fn: 'set_flock_kerosene';
  payload: FlockKerosenePayload;
}

export interface EggsOutOp extends OpBase {
  fn: 'set_flock_eggs_out';
  payload: FlockEggsOutPayload;
  /** كالغاز (GasOp.seen): إضافات التسويق من الجولة التي رآها. */
  seen?: string[];
}

export interface EggsOutAddOp extends OpBase {
  fn: 'add_flock_eggs_out';
  payload: FlockEggsOutAddPayload;
}

export interface EggsOpeningOp extends OpBase {
  fn: 'set_flock_eggs_opening';
  payload: FlockEggsOpeningPayload;
}

/** المرحلة ٣ «ع»: لا نسخة (baseVersion null) ولا دمج أبداً: كلّ إرسال مستند بمعرّفاته. */
export interface FeedOp extends OpBase {
  fn: 'send_flock_feed';
  payload: FlockFeedPayload;
}

export type OutboxOp = DayOp | VisitOp | GasOp | DeadOp | GasAddOp | KeroseneOp | EggsOutOp | EggsOutAddOp | EggsOpeningOp | FeedOp;

/** رفّ المراجعة: المرفوض من الخادم بالنسختين جنب بعض، وما ينحذف تلقائياً أبداً. */
export interface ReviewEntry extends Stamp {
  id: string;
  op: OutboxOp;
  reason: string;
  hint: string | null;
  server: unknown;
  at: number;
}

export type SendResult =
  /**
   * version: نسخة صفّ اليوم (save_flock_day وset_flock_dead) أو نسخة الزيارة (save_flock_visit) أو نسخة صفّ الغاز (set_flock_gas وadd_flock_gas).
   * والزيارة ترجع معها الزيارة كما حُفظت (visit_json خاماً بعد فحص محلّله) وصفّ اليوم بعدها (flock_day_json، أو null حين لا تبقى زيارة حيّة)؛
   * وset_flock_dead صفّ اليوم بعدها (day)، وadd_flock_gas غاز اليوم بعد الإضافة (gas: {on, cylinders, version})، وset_flock_kerosene كاز اليوم بعدها
   * (kerosene: {on, liters, version}) ونسختها نسخة صفّه. وnull وحدها لمسح غازٍ أو كازٍ لا صفّ له في الخادم (حُفظ بلا كتابة: لا صفّ ولا نسخة؛ مراجعة
   * 2026-11-27): لا نسخة تنتقل إلى ما بعدها ولا يُعرض شيء. وset_flock_eggs_out وadd_flock_eggs_out تسويق اليوم بعدهما (eggsOut: {on, eggs, version}، 0042)
   * ونسختهما نسخة صفّه؛ وset_flock_eggs_opening الرصيد السابق بعدها (eggsOpening: {eggs, version}) ونسختها نسخته. وsend_flock_feed (المرحلة ٣ «ع») بلا نسخة،
   * ومعه المستند بعد محلّله (feed: FeedSent): الصرف وعلف يوم الورقة بعده، كما يرجعه الإرسال المباشر.
   */
  | { kind: 'saved'; version: number | null; visit?: unknown; day?: unknown; gas?: unknown; kerosene?: unknown; eggsOut?: unknown; eggsOpening?: unknown; feed?: FeedSent }
  /**
   * set_flock_dead (0036) ليوم سُجّلت هلاكاته قبلها برقم آخر: لم يُكتب شيء ولا يُضاف إلى ما سُجّل، والجهاز يبقيها في رفّ المراجعة بالرقمين (server =
   * صفّ اليوم كما هو، flock_day_json).
   */
  | { kind: 'dead_recorded'; server: unknown }
  /**
   * الفوج انقفل أو القاعة طلعت من النطاق أو الفترة مقفلة: الخادم ركنها (flock_day_rejects) بسببها (reason)، والجهاز يبقيها في رفّ المراجعة بسببها ولا
   * يحذفها بصمت (طلب المالك 2026-11-21: «لا تسقط عملية بصمت»).
   */
  | { kind: 'parked'; reason?: string | null }
  /** base_version أقدم من المحفوظ: رفّ المراجعة بالنسختين. */
  | { kind: 'stale_day'; server: unknown }
  /**
   * الزيارة تغيّرت أو أُلغيت بعد ما شافها المستخدم، أو لم تصل الخادم: رفّ المراجعة بـ«زيارتك والمحفوظة» (server = visit_json كما هي، والملغاة
   * voided: true؛ أو null حين لا زيارة بمعرّفها في الخادم).
   */
  | { kind: 'stale_visit'; server: unknown }
  /** غاز اليوم تغيّر بعد ما شافه المستخدم: رفّ المراجعة بـ«قيمتك والمحفوظة» (server = {on, cylinders, version}). */
  | { kind: 'stale_gas'; server: unknown }
  /** كاز اليوم تغيّر بعد ما شافه المستخدم (0037): رفّ المراجعة بـ«قيمتك والمحفوظة» (server = {on, liters, version}). */
  | { kind: 'stale_kerosene'; server: unknown }
  /** تسويق اليوم تغيّر بعد ما شافه المستخدم (0042): رفّ المراجعة بـ«قيمتك والمحفوظة» (server = {on, eggs, version}). */
  | { kind: 'stale_eggs_out'; server: unknown }
  /** الرصيد السابق تغيّر بعد ما شافه المستخدم (0042): رفّ المراجعة بالقيمتين (server = {eggs, version}). */
  | { kind: 'stale_eggs_opening'; server: unknown }
  | { kind: 'rejected'; code: string; hint: string | null }
  /** 401، أو 42501 على الدالّة، أو PGRST301. */
  | { kind: 'identity_rejected' }
  | { kind: 'subscription_expired' };

/** النقل للخادم، يتحقن حتى يتفحص الطابور بلا شبكة. */
export interface Transport {
  /** user.id من getSession() إذا رجّعت جلسة بلا خطأ، وإلا null. */
  currentUserId(): Promise<string | null>;
  /** ينادي دالّة العملية بمرجعها. يرمي على فشل الشبكة (النتيجة مجهولة). */
  send(op: OutboxOp): Promise<SendResult>;
  /** يسأل الخادم عن نتيجة مرجع قديم؛ null = ما وصله. */
  lookup(op: OutboxOp): Promise<SendResult | null>;
  /**
   * المرحلة ٣ «ع»: ورقة قاعةٍ حُفظ لها علف من الطابور تُقرأ من جديد في الخلفية بعد الرفع، فتتحدّث نسختها على الجهاز (keptRead). اختياريّ، وفشله صامت.
   */
  reread?(flockId: string): Promise<unknown>;
}
