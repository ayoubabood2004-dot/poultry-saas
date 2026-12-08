import { MAX_RATE, MINOR_SCALE, PRICE_SCALE, QTY_SCALE, RATE_SCALE, type Currency } from '../../../domain/accountLines';
import { parseDecimal, toScale } from '../../../domain/decimal';

// قراءة خانات نوافذ الأقسام إلى مراتب الشبكة الثابتة (domain/accountLines): الرقم بمراتب حتى حدّه وإلّا null (الرفض أحسن من تقريب صامت)، والأرقام
// الشرقية وفواصل الآلاف كما يقرؤها parseDecimal.

/** نصّ رقميّ بمراتب حتى max ← bigint بمراتب scale، أو null (فارغ، أو ليس رقماً، أو مراتبه أكثر من max). */
export function readUnits(text: string, scale: number, max: number = scale): bigint | null {
  const parsed = parseDecimal(text, Math.min(max, scale));
  return parsed ? toScale(parsed, scale) : null;
}

export const blank = (text: string): boolean => text.trim() === '';

/** موجب أو null. */
const positive = (value: bigint | null): bigint | null => (value !== null && value > 0n ? value : null);

/** المبلغ بعملته بالوحدة الصغرى: الدينار صحيحاً (فلساً)، والدولار حتى مرتبتين (سنتاً)؛ موجب أو null. */
export const readAmount = (text: string, currency: Currency): bigint | null => positive(readUnits(text, MINOR_SCALE, currency === 'IQD' ? 0 : MINOR_SCALE));

/** السعر بأربع مراتب: الدينار حتى مرتبتين والدولار حتى أربع؛ موجب أو null. */
export const readPrice = (text: string, currency: Currency): bigint | null => positive(readUnits(text, PRICE_SCALE, currency === 'IQD' ? 2 : PRICE_SCALE));

/** سعر الصرف (دينار للدولار) بمرتبتين، أكبر من صفر وحتى مليون؛ أو null. */
export function readRate(text: string): bigint | null {
  const rate = positive(readUnits(text, RATE_SCALE));
  return rate !== null && rate <= MAX_RATE * 10n ** BigInt(RATE_SCALE) ? rate : null;
}

/** كمية بالآلاف: عدد صحيح (decimals 0) أو بمراتب حتى ثلاث؛ موجبة أو null. */
export const readQty = (text: string, decimals: 0 | 3): bigint | null => positive(readUnits(text, QTY_SCALE, decimals));

/** عدد صحيح غير سالب (الكراتين والطبقات)، والفارغ صفر؛ أو null. */
export function readWhole(text: string): bigint | null {
  if (blank(text)) return 0n;
  const value = readUnits(text, 0);
  return value !== null && value >= 0n ? value : null;
}
