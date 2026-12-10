import type { SessionState } from './sessionFlow';

// صاحب نسخ القراءة على الجهاز (المرحلة ٣ «ن»، lib/repo/kept): «المستخدم:المنشأة» من جلسة جاهزة، ورقم حقبة يزيد بكلّ تغيّر له. النسخة لا تُكتب
// إلّا والصاحب والحقبة كما كانا لحظة بدء قراءتها (قراءة بدأت لمستخدم ثمّ دخل غيره لا تُحفظ باسم الثاني، درس 2026-10-26). بلا صاحب (لا جلسة، أو لا
// منشأة، أو جلسة تتحقّق) القراءة من الخادم وحده. صغير وبلا اعتماديات لأنّ core يستورده في مسار الجلسة؛ والنسخ نفسها حزمة كسولة.
// متحكّم الجلسة (sessionFlow) يكتب الصاحب باشتراكه في مخزن الجلسة، لا session.tsx: هذه في حزمة الإقلاع وهامشها 150 بايتاً.

/** shown: قراءة صفحة (تُعرض النسخة إن تعذّر الخادم)؛ fresh: قراءة يُبنى عليها حكمُ كتابة (من الخادم وحده)؛ warm: تسخينٌ في الخلفية (يحفظ ولا يعرض). */
export type KeptMode = 'shown' | 'fresh' | 'warm';

/**
 * قراءةٌ من قراءات useLoad (المحاولة): ما تبدؤه load() متزامنةً يحمله ختمه، فالنسخة المعروضة مربوطةٌ بالقارئ (loader: useLoad واحد) الذي يرسمها، لا
 * بالمسار وحده (مراجعة «ن» N2). fresh: من الخادم وحده (retry وما بعد الكتابة). dead: تُركت قبل أن تصل أو فشلت، فلا تُسجَّل لها نسخة.
 */
export interface Run {
  loader: object;
  fresh: boolean;
  dead: boolean;
}

export interface KeptStamp {
  owner: string;
  epoch: number;
  mode: KeptMode;
  /** المحاولة التي بدأت القراءة، أو null: بدأت خارج useLoad أو بعد أوّل انتظار في load() (قاعدة الزيارة وحدها، lib/repo/kept). */
  run: Run | null;
}

let owner: string | null = null;
let epoch = 0;
/** مستخدمٌ مُسحت نسخه وجلسته ما زالت معروضة (الخروج يمسح قبل أن تتبدّل الحالة): لا نسخة تُكتب باسمه حتى يتبدّل الصاحب. */
let barred: string | null = null;
let fresh = 0;
let warm = false;
let run: Run | null = null;
let release: ((match: (run: Run) => boolean) => void) | null = null;

/** حالة الجلسة كما تتبدّل: الصاحب من الجاهزة وحدها، وكلّ تبدّل حقبة جديدة. */
export function followSession(state: SessionState): void {
  const next = state.status === 'ready' ? `${state.workspace.userId}:${state.workspace.orgId}` : null;
  if (next === owner) return;
  owner = next;
  barred = null;
  epoch += 1;
}

/** ختم القراءة لحظة بدئها (متزامن: ما بعد أوّل انتظار لا يعرف من بدأها)، أو null: بلا صاحب فلا نسخة. */
export function keptStamp(): KeptStamp | null {
  if (owner === null || (barred !== null && owner.startsWith(`${barred}:`))) return null;
  // قراءة محاولة: بنوع محاولتها وحده (مراجعة «ن» N4: قراءةٌ fresh في الطريق لا تجعل قراءة صفحة أخرى بلا نسخة). وبلا محاولة: كلّ قراءة تبدأ وقراءةٌ
  // fresh في الطريق تُعامَل مثلها (قد تكون بعد انتظارٍ داخلها)، وهذا أحوط.
  return { owner, epoch, mode: warm ? 'warm' : (run ? run.fresh : fresh > 0) ? 'fresh' : 'shown', run };
}

/** الصاحب والحقبة كما كانا لحظة الختم. */
export function sameOwner(stamp: KeptStamp): boolean {
  return stamp.owner === owner && stamp.epoch === epoch;
}

/** نُسيت هويّة المستخدم (purgeKept): ما بدأ من قراءاته لا يُحفظ، وما يبدأ بعدها كذلك حتى يتبدّل الصاحب. */
export function barUser(userId: string): void {
  barred = userId;
  epoch += 1;
}

/**
 * قراءة يُبنى عليها حكمُ كتابة (إعادة القراءة بعد نتيجة مجهولة أو 23505 أو رفضٍ بتغيّر، و«هل انكتب؟»، وفحص قبل كتابة): من الخادم وحده، فلا تُعرض
 * فيها نسخة الجهاز أبداً. ما تبدؤه متزامنةً بلا محاولة (ولو داخل محاولةٍ لا fresh)، والعدّاد يغطّي ما تقرؤه بعد انتظار: قراءةٌ بلا محاولة تبدأ في
 * أثنائه تُعامَل مثلها (keptStamp)، وقراءات المحاولات لا (N4).
 */
export async function freshly<T>(read: () => Promise<T>): Promise<T> {
  fresh += 1;
  try {
    return await within(null, read);
  } finally {
    fresh -= 1;
  }
}

/** يبدأ read متزامناً داخل المحاولة next (أو بلا محاولة)، ثمّ يعيد ما كان. */
function within<T>(next: Run | null, read: () => Promise<T>): Promise<T> {
  const before = run;
  run = next;
  try {
    return read();
  } finally {
    run = before;
  }
}

/** useLoad: ما تبدؤه load() متزامنةً من قراءات يحمل المحاولة (وfresh من الخادم وحده). */
export function loading<T>(next: Run, read: () => Promise<T>): Promise<T> {
  return next.fresh ? freshly(() => within(next, read)) : within(next, read);
}

/**
 * المحاولة الجارية الآن (متزامناً، أوّل load())، لتبدأ فيها قراءةٌ بعد انتظار: البديل حين ترفض المدّة الافتراضية أو لا نسخة لها (accounts/shared
 * untilToday). وبلا محاولة كما كانت.
 */
export function holdRun(): <T>(read: () => Promise<T>) => Promise<T> {
  const held = run;
  return (read) => within(held, read);
}

/** lib/repo/kept (حين تُحمَّل حزمته؛ قبلها لا نسخة عُرضت): يُسقط ما عُرض لمحاولاتٍ تطابق. */
export function onRelease(drop: (match: (run: Run) => boolean) => void): void {
  release = drop;
}

/** useLoad: ما رسمته محاولات تطابق لم يعد مرسوماً (وصل جوابٌ بعدها، أو فشلت أو تُركت، أو زال القارئ). */
export function released(match: (run: Run) => boolean): void {
  release?.(match);
}

/** التسخين: النداء الذي يبدأ متزامناً داخله يحفظ نسخته ولا يعرض نسخة ولا يُنسب إلى الصفحة. */
export function warmly<T>(read: () => Promise<T>): Promise<T> {
  warm = true;
  try {
    return read();
  } finally {
    warm = false;
  }
}
