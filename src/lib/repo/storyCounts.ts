import type { Day } from '../../domain/dates';
import type { Fils, Milli } from '../../domain/money';
import { RejectedError } from '../errors';
import { call } from './core';
import { bool, count, filsOf, obj, qtyOf, RowShapeError, str } from './inventory';

// عدد الشراء والإنتاج لـ«التقرير المكتوب» (0043، story_counts؛ أجوبة المالك 2026-12-08 «أصلحه» و«لم يُنتج المعمل»): يوماً أو شهراً، بنطاق القارئ من الخادم.
// الشراء المرحَّل بتاريخ استلامه في المدّة، كلّ شراءٍ مرّة في مدّة تاريخه وحده، وكم منه بسعر وكم بلا سعر مكتوب الآن؛ وتصحيحات السعر وإكمالاته المقيَّدة في
// المدّة لشراءات قبلها (later) عدداً وفرقاً (null لمن لا يرى الكلفة)؛ والمعمل (null حين لا معمل مستعمَل في النطاق: أنتج مرّة أو عنده خلطة مفعَّلة، جواب
// المالك 2026-12-09) بدفعاته المرحَّلة بيومها ووزن ناتجها. ملفّ
// كسول تستورده صفحة التقرير المكتوب وحدها (index ما يصدّره، write-guard PAGE_MODULES). المال نصّ بالدينار ← Fils، والوزن نصّ بثلاث مراتب ← Milli.

type Row = Record<string, unknown>;

/** عدد صحيح غير سالب إجباري. */
const nat = (row: Row, field: string): number => {
  const value = count(row, field);
  if (value === null) throw new RowShapeError(field);
  return value;
};

/** يوم بشكل YYYY-MM-DD (بالشكل وحده كما في dayBalance). */
const DAY_SHAPE = /^\d{4}-(?:0[1-9]|1[0-2])-(?:0[1-9]|[12]\d|3[01])$/u;
const dayOf = (row: Row, field: string): Day => {
  const value = str(row, field);
  if (!DAY_SHAPE.test(value)) throw new RowShapeError(field);
  return value;
};

export interface StoryCounts {
  from: Day;
  to: Day;
  purchases: {
    count: number;
    /** بسعر مكتوب الآن، وبلا سعر في سطرٍ منه على الأقلّ؛ ومجموعهما count. */
    priced: number;
    unpriced: number;
    /** شراءاتٌ تاريخها قبل المدّة قُيّد إكمال سعرها أو تصحيحه فيها: عددها، ومجموع الفرق (null لمن لا يرى الكلفة). */
    later: { count: number; diff: Fils | null };
  };
  /** null: لا معمل مستعمَل في نطاق القارئ (لم يُنتج قطّ ولا خلطة مفعَّلة). والدفعات صفرٌ لا null حين لم يُنتج في المدّة. */
  mill: { batches: number; outputKg: Milli } | null;
}

/** جواب story_counts. صارم: بسعر + بلا سعر ≠ العدد خطأ شكل، وdiff الغائب خطأ شكل (filsOf يرمي) وnull وحدها قناع. */
export function parseStoryCounts(value: unknown): StoryCounts {
  const json = obj(value, 'story_counts');
  const purchases = obj(json.purchases, 'purchases');
  const later = obj(purchases.later, 'later');
  const mill = obj(json.mill, 'mill');
  const counts = { count: nat(purchases, 'count'), priced: nat(purchases, 'priced'), unpriced: nat(purchases, 'unpriced') };
  if (counts.priced + counts.unpriced !== counts.count) throw new RowShapeError('purchases');
  return {
    from: dayOf(json, 'from'),
    to: dayOf(json, 'to'),
    purchases: { ...counts, later: { count: nat(later, 'count'), diff: later.diff === null ? null : filsOf(later, 'diff') } },
    mill: bool(mill, 'exists') ? { batches: nat(mill, 'batches'), outputKg: qtyOf(mill, 'output_kg') } : null,
  };
}

/** عدد الشراء والإنتاج للمدّة [from, to] (يوم إلى سنة). يرفض date_required وbad_range وrange_too_long بتلميحها. */
export async function loadStoryCounts(from: Day, to: Day): Promise<StoryCounts> {
  return parseStoryCounts(await call<unknown>('story_counts', { p_from: from, p_to: to }));
}

/**
 * خادمٌ قبل 0043 لا يعرف story_counts (الشاشة نُشرت والهجرة لم تُطبَّق بعد): PostgREST يرفضها بـPGRST202 (لا دالّة بهذا الاسم والمعاملات في ذاكرته)، وبوستغريس
 * بـ42883؛ والمصنّف (core.classifyPostgrest) يجعلهما RejectedError برمزه. فالتقرير يقول ما كان يقوله قبلها لا «تعذّرت» أبداً، وكلّ علّة غيرهما تعذُّرٌ.
 * كـisMissingFunction في repo/register، لا يُستورد منه: هو في حزمة صفحات الحسابات، وهذا ملفّ صفحة التقرير وحدها.
 */
export function storyCountsMissing(error: unknown): boolean {
  return error instanceof RejectedError && (error.code === 'PGRST202' || error.code === '42883');
}
