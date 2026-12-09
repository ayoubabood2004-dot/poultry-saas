import { FILS_PER_DINAR, roundHalfAway } from './money';

// أقسام «الحسابات» كورقة المالك (عقد 0044): مرآة صافية لحساب الخادم، تعرضها نافذة «سطر جديد» قبل الإرسال والخادم يحسب المبلغ نفسه
// (`private._mul_div_round(qty, price, divisor, dp)`). القيم bigint بمراتب ثابتة: الكمية بالآلاف (البيض والأفراخ والأكياس أعداد صحيحة × 1000)،
// والسعر بأربع مراتب (الدينار حتى مرتبتين والدولار حتى أربع)، والمبلغ بالوحدة الصغرى (فلس للدينار، وهو دينار صحيح، وسنت للدولار)، وسعر الصرف
// بمرتبتين. والبيض هنا نسخة من domain/eggs (الكارتون 360 بيضة والطبقة 30): تلك في حزمة محفوظة للعمل بلا نت، واستيرادها من حزمة الحسابات
// يفصلها حزمةً مشتركة باسم جديد يحفظه التثبيت المسبق (درس 2026-11-24).

export type Section = 'chicks' | 'hatching_eggs' | 'table_eggs' | 'feed' | 'medicine';
/** الأقسام الخمسة بترتيب ورقة المالك (العقد «الأساس»). */
export const SECTIONS: readonly Section[] = ['chicks', 'hatching_eggs', 'table_eggs', 'feed', 'medicine'];
export type Currency = 'IQD' | 'USD';
export const CURRENCIES: readonly Currency[] = ['IQD', 'USD'];
/** 1 «لنا» (مدين)، و-1 «له» (دائن). */
export type Direction = 1 | -1;
export type QtyUnit = 'chick' | 'egg' | 'kg' | 'bag' | 'base';
export type PriceUnit = 'chick' | 'egg' | 'carton' | 'kg' | 'bag' | 'base';
export const QTY_UNITS: readonly QtyUnit[] = ['chick', 'egg', 'kg', 'bag', 'base'];
export const PRICE_UNITS: readonly PriceUnit[] = ['chick', 'egg', 'carton', 'kg', 'bag', 'base'];

export const QTY_SCALE = 3;
export const PRICE_SCALE = 4;
export const RATE_SCALE = 2;
export const MINOR_SCALE = 2;
const CENTS_PER_DOLLAR = 100n;
const MILLI = 1000n;

export const CARTON_EGGS = 360;
export const TRAY_EGGS = 30;
/** الكيس 50 كيلو (ثابت الخادم `private.bag_kg()`). */
export const BAG_KG = 50n;
/** حدود السطر (العقد «الوحدات والأرقام»): البيض والأفراخ عدداً، والكيلو، والأكياس، وسعر الصرف. */
export const MAX_COUNT = 10_000_000n;
export const MAX_KG = 100_000_000n;
export const MAX_BAGS = 1_000_000n;
export const MAX_RATE = 1_000_000n;
/** حدّ المبلغ بالوحدة الصغرى: 100,000,000,000 دينار أو 100,000,000 دولار. */
export const MAX_AMOUNT: Readonly<Record<Currency, bigint>> = { IQD: 100_000_000_000n * FILS_PER_DINAR, USD: 100_000_000n * CENTS_PER_DOLLAR };

/** عملات القسم: التفقيس والأدوية بالدينار أو الدولار (تُختار عند فتح الحساب)، والباقي بالدينار وحده. */
export const sectionCurrencies = (section: Section): readonly Currency[] => (section === 'hatching_eggs' || section === 'medicine' ? CURRENCIES : ['IQD']);
/** «لنا» وحدها للأفراخ والبيض (بيع)، و«لنا» أو «له» للعلف والأدوية. */
export const sectionDirections = (section: Section): readonly Direction[] => (section === 'feed' || section === 'medicine' ? [1, -1] : [1]);
/** وحدة كمية السطر كما يرسلها الجهاز (`p_qty_unit`). */
export function sectionQtyUnits(section: Section): readonly QtyUnit[] {
  if (section === 'chicks') return ['chick'];
  if (section === 'feed') return ['kg', 'bag'];
  if (section === 'medicine') return ['base'];
  return ['egg'];
}
/** وحدة السعر كما يكتبها الخادم: بيض المائدة للكارتون، وغيره بوحدة الكمية. */
export const priceUnitOf = (section: Section, unit: QtyUnit): PriceUnit => (section === 'table_eggs' ? 'carton' : unit);
/** القاسم: 360 لبيض المائدة (السعر للكارتون والكمية بيض)، و1 لغيره. */
export const divisorOf = (section: Section): bigint => (section === 'table_eggs' ? BigInt(CARTON_EGGS) : 1n);
/** قسما البيض يختاران القاعات (التسويق من «الحسابات»). */
export const hasHalls = (section: Section): boolean => section === 'hatching_eggs' || section === 'table_eggs';
/** «يدخل المخزن» لـ«له» في العلف والأدوية وحدهما. */
export const storeAllowed = (section: Section, direction: Direction): boolean => (section === 'feed' || section === 'medicine') && direction === -1;

/**
 * مبلغ السطر بالوحدة الصغرى (مرآة `_mul_div_round(qty, price, divisor, dp)`): round(qty × price ÷ divisor, dp) نصف بعيداً عن الصفر، و`dp` صفر
 * للدينار (فالفلس مضاعف المئة) ومرتبتان للدولار. qty بالآلاف وprice بأربع مراتب، فالقسمة على 10⁷ × القاسم.
 */
export function lineAmount(qty: bigint, price: bigint, divisor: bigint, currency: Currency): bigint {
  const denominator = 10n ** BigInt(QTY_SCALE + PRICE_SCALE) * divisor;
  return currency === 'IQD' ? roundHalfAway(qty * price, denominator) * FILS_PER_DINAR : roundHalfAway(qty * price * CENTS_PER_DOLLAR, denominator);
}

/** «بالدينار» لمبلغ بالدولار (العقد: `round(amount × rate, 0)`): السنت × السعر بمرتبتين ÷ 10⁴ دينار، بالفلس. */
export function convertedFils(cents: bigint, rate: bigint): bigint {
  return roundHalfAway(cents * rate, 10n ** BigInt(MINOR_SCALE + RATE_SCALE)) * FILS_PER_DINAR;
}

export type StockPrice = { ok: true; fils: bigint } | { ok: false; reason: 'bag_price_split' | 'rate_required' };

/**
 * سعر الوحدة في المخزن بالدينار (`stock_unit_price`) لسطر «يدخل المخزن»: الكيلو للعلف (سعر الكيس ÷ 50، ويُرفض إن لم يكن بمرتبتين:
 * `bag_price_split`) والوحدة للدواء؛ والدولار يحتاج سعر الصرف (`rate_required`) و= round(سعر الوحدة بالدولار × rate, 2) بتقريب واحد.
 */
export function stockUnitPrice(price: bigint, unit: QtyUnit, currency: Currency, rate: bigint | null): StockPrice {
  const per = unit === 'bag' ? BAG_KG : 1n;
  const toMinor = 10n ** BigInt(PRICE_SCALE - MINOR_SCALE);
  if (currency === 'IQD') {
    if (price % (per * toMinor) !== 0n) return { ok: false, reason: 'bag_price_split' };
    return { ok: true, fils: price / (per * toMinor) };
  }
  if (rate === null) return { ok: false, reason: 'rate_required' };
  return { ok: true, fils: roundHalfAway(price * rate, per * 10n ** BigInt(PRICE_SCALE + RATE_SCALE - MINOR_SCALE)) };
}

/** كمية المخزن بالآلاف: الكيلو كما هو، والأكياس × 50، ووحدة الدواء كما هي. */
export const stockQty = (qty: bigint, unit: QtyUnit): bigint => (unit === 'bag' ? qty * BAG_KG : qty);

/**
 * كلفة ما يدخل المخزن بالفلس (مرآة `_mul_div_round(qty, unit_price, 1, 0)` في record_purchase: كمية المخزن × سعر وحدته بالدينار، مقرّباً إلى دينار صحيح).
 * للدولار تختلف عن «بالدينار» (round(المبلغ × سعر الصرف)) بتقريبين (عقد 0044 د٣، DB-W3)، فتُعرض وحدها حيث يدخل المخزن.
 */
export const stockValue = (qty: bigint, unit: QtyUnit, unitFils: bigint): bigint => roundHalfAway(stockQty(qty, unit) * unitFils, 10n ** BigInt(QTY_SCALE + MINOR_SCALE)) * FILS_PER_DINAR;

export interface Signed {
  debit: bigint | null;
  credit: bigint | null;
}

/** الرصيد الجاري بعد كلّ صفّ (العقد هـ٣): المدوَّر + «لنا» − «له»، والصفّ بلا مبلغ (الباقي) رصيده ما قبله. */
export function runningBalances(start: bigint, rows: readonly Signed[]): bigint[] {
  let balance = start;
  return rows.map((row) => {
    balance += (row.debit ?? 0n) - (row.credit ?? 0n);
    return balance;
  });
}

/** البيض كارتوناً وطبقة وما لا يكمل طبقة، والسالب إشارة على الكلّ (نسخة eggParts من domain/eggs). */
export interface EggParts {
  negative: boolean;
  cartons: number;
  trays: number;
  rest: number;
}

export function eggParts(eggs: number): EggParts {
  if (!Number.isSafeInteger(eggs)) throw new RangeError('eggs_not_integer');
  const negative = eggs < 0;
  const abs = negative ? -eggs : eggs;
  const left = abs % CARTON_EGGS;
  const rest = left % TRAY_EGGS;
  return { negative, cartons: (abs - left) / CARTON_EGGS, trays: (left - rest) / TRAY_EGGS, rest };
}

/** كراتين وطبقات ← بيض (bigint، والطبقات فوق 11 تُحمل كارتوناً بالحساب نفسه). */
export const eggsFrom = (cartons: bigint, trays: bigint): bigint => cartons * BigInt(CARTON_EGGS) + trays * BigInt(TRAY_EGGS);

/** كمية عددٍ صحيح (بيض أو أفراخ أو أكياس) بالآلاف، والعكس (null إن كان فيها كسر). */
export const countQty = (n: bigint): bigint => n * MILLI;
export const qtyCount = (qty: bigint): bigint | null => (qty % MILLI === 0n ? qty / MILLI : null);
