// البيض بالبيضة في القاعدة، والشاشة وحدها تكتبه وتعرضه كارتوناً وطبقة (عقد 0042 «الوحدات»؛ كلمة المالك 2026-12-05: الطبقة 30 بيضة والكارتون
// 12 طبقة، وDECISIONS 2026-10-24: «الرصيد بالبيضة دائماً، والكارتون وحدة إدخال وعرض بس»). منطق صافٍ بلا نصوص: الجمل في الشاشات.

export const TRAY_EGGS = 30;
export const CARTON_TRAYS = 12;
export const CARTON_EGGS = CARTON_TRAYS * TRAY_EGGS;
/** حدّ الخادم لبيض يوم (الإنتاج والتسويق) وللرصيد السابق (0042). */
export const MAX_EGGS = 10_000_000;

/**
 * كارتون وطبقة ← بيض: عددان صحيحان ≥ 0، والطبقات فوق 11 تُحمل كارتوناً (20 كارتوناً و12 طبقة = 21 كارتوناً = 7,560 بيضة)، والمجموع حتى 10,000,000؛
 * وإلّا null (لا يُكتب).
 */
export function eggsOf(cartons: number, trays: number): number | null {
  if (!Number.isSafeInteger(cartons) || !Number.isSafeInteger(trays) || cartons < 0 || trays < 0) return null;
  if (cartons > MAX_EGGS || trays > MAX_EGGS) return null;
  const eggs = cartons * CARTON_EGGS + trays * TRAY_EGGS;
  return eggs <= MAX_EGGS ? eggs : null;
}

/** البيض كارتوناً وطبقة وما لا يكمل طبقة (rest أقلّ من 30)، والسالب إشارة على الكلّ: −2,040 = سالبٌ (5 كراتين و8 طبقات). */
export interface EggParts {
  negative: boolean;
  cartons: number;
  trays: number;
  rest: number;
}

/** بيض ← كارتون وطبقة: eggsOf(cartons, trays) + rest = |eggs|. عددٌ غير صحيح خطأ برمجة (القاعدة ترجع أعداداً صحيحة). */
export function eggParts(eggs: number): EggParts {
  if (!Number.isSafeInteger(eggs)) throw new RangeError('eggs_not_integer');
  const negative = eggs < 0;
  const abs = negative ? -eggs : eggs;
  // قسمة صحيحة مضبوطة بلا تقريب: الباقي أوّلاً، ثمّ قسمة ما يقبل القسمة (عدد صحيح آمن ÷ 360 أو 30 بلا كسر).
  const left = abs % CARTON_EGGS;
  const rest = left % TRAY_EGGS;
  return { negative, cartons: (abs - left) / CARTON_EGGS, trays: (left - rest) / TRAY_EGGS, rest };
}

/** الجزء بإشارته في خانة (السالب على كلّ جزء غير صفر، فمجموع الخانتين بإشارتيهما هو الرصيد): −5 و−8 لـ−(5 كراتين و8 طبقات). */
export const signedPart = (parts: EggParts, part: number): number => (parts.negative && part > 0 ? -part : part);

/** خطأ كتابة البيض كارتوناً وطبقة: bad_count خانةٌ ليست عدداً صحيحاً، وover_max المجموع فوق 10,000,000. */
export type EggsTextError = 'bad_count' | 'over_max';

/**
 * خانتا كارتون وطبقة كما كُتبتا ← بيض: الخانتان فارغتان null (لا شيء يُرسل)، والفارغة منهما صفر ما دامت الأخرى مكتوبة، وكلّ خانة أرقام وحدها (بعد
 * تحويل الشرقيّة لحظة الكتابة)؛ وإلّا الخطأ بخانته.
 */
export function readEggs(cartons: string, trays: string): { eggs: number | null } | { error: EggsTextError; part: 'cartons' | 'trays' } {
  const c = cartons.trim();
  const tr = trays.trim();
  if (c === '' && tr === '') return { eggs: null };
  const whole = (text: string): number | null => (text === '' ? 0 : /^[0-9]{1,8}$/u.test(text) ? Number(text) : null); // number-ok: عدد كراتين أو طبقات من أرقام الخانة وحدها
  const nc = whole(c);
  if (nc === null) return { error: 'bad_count', part: 'cartons' };
  const nt = whole(tr);
  if (nt === null) return { error: 'bad_count', part: 'trays' };
  const eggs = eggsOf(nc, nt);
  return eggs === null ? { error: 'over_max', part: c === '' ? 'trays' : 'cartons' } : { eggs };
}
