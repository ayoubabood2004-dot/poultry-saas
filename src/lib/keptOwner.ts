import type { SessionState } from './sessionFlow';

// صاحب نسخ القراءة على الجهاز (المرحلة ٣ «ن»، lib/repo/kept): «المستخدم:المنشأة» من جلسة جاهزة، ورقم حقبة يزيد بكلّ تغيّر له. النسخة لا تُكتب
// إلّا والصاحب والحقبة كما كانا لحظة بدء قراءتها (قراءة بدأت لمستخدم ثمّ دخل غيره لا تُحفظ باسم الثاني، درس 2026-10-26). بلا صاحب (لا جلسة، أو لا
// منشأة، أو جلسة تتحقّق) القراءة من الخادم وحده. صغير وبلا اعتماديات لأنّ core يستورده في مسار الجلسة؛ والنسخ نفسها حزمة كسولة.
// متحكّم الجلسة (sessionFlow) يكتب الصاحب باشتراكه في مخزن الجلسة، لا session.tsx: هذه في حزمة الإقلاع وهامشها 150 بايتاً.

/** shown: قراءة صفحة (تُعرض النسخة إن تعذّر الخادم)؛ fresh: قراءة يُبنى عليها حكمُ كتابة (من الخادم وحده)؛ warm: تسخينٌ في الخلفية (يحفظ ولا يعرض). */
export type KeptMode = 'shown' | 'fresh' | 'warm';

export interface KeptStamp {
  owner: string;
  epoch: number;
  mode: KeptMode;
}

let owner: string | null = null;
let epoch = 0;
/** مستخدمٌ مُسحت نسخه وجلسته ما زالت معروضة (الخروج يمسح قبل أن تتبدّل الحالة): لا نسخة تُكتب باسمه حتى يتبدّل الصاحب. */
let barred: string | null = null;
let fresh = 0;
let warm = false;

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
  return { owner, epoch, mode: warm ? 'warm' : fresh > 0 ? 'fresh' : 'shown' };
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
 * فيها نسخة الجهاز أبداً. العدّاد يغطّي كلّ ما تقرؤه ولو بعد انتظار؛ وقراءةٌ أخرى تبدأ في أثنائه تُعامَل مثلها (بلا نسخة)، وهذا أحوط.
 */
export async function freshly<T>(read: () => Promise<T>): Promise<T> {
  fresh += 1;
  try {
    return await read();
  } finally {
    fresh -= 1;
  }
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
