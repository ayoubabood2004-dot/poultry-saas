import { Num } from '../../../components/ui/DataTable';
import { eggParts, PRICE_SCALE, qtyCount, RATE_SCALE, SECTIONS, type Currency, type Direction, type PriceUnit, type QtyUnit, type Section } from '../../../domain/accountLines';
import type { BaseUnit } from '../../../domain/units';
import { columnDecimals, fmtCounted, fmtDay, fmtMilli, fmtMoney, fmtQty, fmtScaledCell, type CountedForms } from '../../../lib/format';
import { t } from '../../../lib/i18n';
import type { LineHall, SheetLine, SheetRow, SheetSummary } from '../../../lib/repo/register';
import type { EntryKind } from '../../../lib/repo/parties';
import { lineMemo } from '../statement/text';

// نصوص أقسام «الحسابات» (عقد 0044): أسماء الأقسام كورقة المالك، والعملة، و«لنا/له»، والمبلغ بعملته، والكمية والسعر، وملاحظة كلّ صفّ تُبنى
// من بياناته. وجمل البيض بالكارتون والطبقة نسخة من pages/farm/eggsText بالمفاتيح والنصوص نفسها: تلك في حزمة الجولة المحفوظة للعمل بلا نت،
// واستيرادها من هنا يفصلها حزمةً مشتركة يحفظها التثبيت المسبق باسم جديد.

export function sectionLabel(section: Section): string {
  switch (section) {
    case 'chicks':
      return t('acs.section.chicks', 'حسابات الأفراخ');
    case 'hatching_eggs':
      return t('acs.section.hatching_eggs', 'بيض التفقيس');
    case 'table_eggs':
      return t('acs.section.table_eggs', 'بيض المائدة');
    case 'feed':
      return t('acs.section.feed', 'مواد العلف');
    case 'medicine':
      return t('acs.section.medicine', 'الأدوية');
  }
}

export const sixthLabel = (): string => t('acs.section.sixth', 'قسم سادس — يُحدَّد لاحقاً');
export const currencyLabel = (currency: Currency): string => (currency === 'IQD' ? t('acs.currency.iqd', 'دينار') : t('acs.currency.usd', 'دولار'));
export const directionLabel = (direction: Direction): string => (direction === 1 ? t('acs.side.ours', 'لنا') : t('acs.side.theirs', 'له'));

/** القسم من الرابط، أو null لقسم لا يُعرف (الصفحة تقول ذلك). */
export const sectionOfParam = (param: string | undefined): Section | null => SECTIONS.find((section) => section === param) ?? null;

export const sectionPath = (section: Section): string => `/accounts/sections/${section}`;
export const sheetPath = (section: Section, partyId: string): string => `/accounts/sections/${section}/${partyId}`;
/** طريق الورقة ومعه طريق الرجوع (?back=: القسم ببحثه، أو صفحة أخرى في الحسابات). */
export const sheetHref = (section: Section, partyId: string, back: string): string => `${sheetPath(section, partyId)}?${new URLSearchParams({ back }).toString()}`;
export const FX_BOX_PATH = '/accounts/fx-box';

/** المبلغ بعملته: الدينار صحيحاً (وبمرتبتين إن جاء بكسر فلا يختفي)، والدولار بمرتبتين. */
export const moneyIn = (amount: bigint, currency: Currency): string => fmtMoney(amount, currency === 'USD' || amount % 100n !== 0n ? 2 : 0);

const abs = (amount: bigint): bigint => (amount < 0n ? -amount : amount);

/** الرصيد بكلمته: «لنا 1,250,000 دينار» أو «له …»، والصفر «صفر». */
export function sideText(amount: bigint, currency: Currency): string {
  if (amount === 0n) return t('acs.balance.zero', 'صفر');
  return t('acs.balance.side', '{side} {amount} {currency}', { side: directionLabel(amount > 0n ? 1 : -1), amount: moneyIn(abs(amount), currency), currency: currencyLabel(currency) });
}

/** الرصيد في خلية: الكلمة ثمّ الرقم معزولاً، والصفر «—». */
export function SideMoney({ amount, currency }: { amount: bigint; currency: Currency }) {
  if (amount === 0n) return <>—</>;
  return (
    <span className="inline-flex items-center gap-1">
      <span className="text-xs text-ink-muted">{directionLabel(amount > 0n ? 1 : -1)}</span>
      <Num>{moneyIn(abs(amount), currency)}</Num>
    </span>
  );
}

const counted = (n: number, label: string, forms: CountedForms): string => fmtCounted(BigInt(n) * 1000n, label, forms);

export const accountsText = (n: number): string =>
  counted(n, t('acs.accounts', 'حساب'), { one: t('acs.accounts.one', 'حساب واحد'), two: t('acs.accounts.two', 'حسابان'), few: t('acs.accounts.few', 'حسابات'), many: t('acs.accounts.many', 'حساباً') });
export const linesText = (n: number): string =>
  counted(n, t('acs.lines', 'سطر'), { one: t('acs.lines.one', 'سطر واحد'), two: t('acs.lines.two', 'سطران'), few: t('acs.lines.few', 'أسطر'), many: t('acs.lines.many', 'سطراً') });

export const cartonsText = (n: number): string =>
  counted(n, t('eggs.carton', 'كارتون'), { one: t('eggs.carton.one', 'كارتون واحد'), two: t('eggs.carton.two', 'كارتونان'), few: t('eggs.carton.few', 'كراتين'), many: t('eggs.carton.many', 'كارتوناً') });
export const traysText = (n: number): string =>
  counted(n, t('eggs.tray', 'طبقة'), { one: t('eggs.tray.one', 'طبقة واحدة'), two: t('eggs.tray.two', 'طبقتان'), few: t('eggs.tray.few', 'طبقات'), many: t('eggs.tray.many', 'طبقة') });
export const eggCountText = (n: number): string =>
  counted(n, t('eggs.egg', 'بيضة'), { one: t('eggs.egg.one', 'بيضة واحدة'), two: t('eggs.egg.two', 'بيضتان'), few: t('eggs.egg.few', 'بيضات'), many: t('eggs.egg.many', 'بيضة') });

/** البيض جملةً: «25 كارتوناً و4 طبقات»، وما لا يكمل طبقة بيضاً، والصفر «صفر»، والسالب «سالب …». */
export function eggsPhrase(eggs: number): string {
  const parts = eggParts(eggs);
  const pieces = [parts.cartons > 0 ? cartonsText(parts.cartons) : null, parts.trays > 0 ? traysText(parts.trays) : null, parts.rest > 0 ? eggCountText(parts.rest) : null].filter(
    (piece): piece is string => piece !== null,
  );
  const amount = pieces.length === 0 ? t('eggs.zero', 'صفر') : pieces.reduce((done, next) => t('eggs.and', '{a} و{b}', { a: done, b: next }));
  return parts.negative ? t('eggs.negative', 'سالب {amount}', { amount }) : amount;
}

const CHICK_FORMS = (): CountedForms => ({ one: t('acs.unit.chick.one', 'فرخ واحد'), two: t('acs.unit.chick.two', 'فرخان'), few: t('acs.unit.chick.few', 'أفراخ'), many: t('acs.unit.chick.many', 'فرخاً') });
const BAG_FORMS = (): CountedForms => ({ one: t('acs.unit.bag.one', 'كيس واحد'), two: t('acs.unit.bag.two', 'كيسان'), few: t('acs.unit.bag.few', 'أكياس'), many: t('acs.unit.bag.many', 'كيساً') });
const BASE_UNITS: readonly string[] = ['kg', 'L', 'pc'];

/** كمية السطر بوحدتها: البيض كارتوناً وطبقة، والأفراخ والأكياس معدودة، والكيلو «كغم»، ووحدة الدواء من مادّته. */
export function qtyText(qty: bigint, unit: QtyUnit, baseUnit: string | null): string {
  if (unit === 'egg') {
    const eggs = qtyCount(qty);
    return eggs === null ? fmtMilli(qty) : eggsPhrase(Number(eggs));
  }
  if (unit === 'chick') return fmtCounted(qty, t('acs.unit.chick', 'فرخ'), CHICK_FORMS());
  if (unit === 'bag') return fmtCounted(qty, t('acs.unit.bag', 'كيس'), BAG_FORMS());
  if (unit === 'kg') return fmtCounted(qty, t('unit.kg', 'كغم'));
  return baseUnit !== null && BASE_UNITS.includes(baseUnit) ? fmtQty(qty, baseUnit as BaseUnit).main : fmtMilli(qty);
}

export function perUnitText(unit: PriceUnit): string {
  switch (unit) {
    case 'chick':
      return t('acs.per.chick', 'للفرخ');
    case 'egg':
      return t('acs.per.egg', 'للبيضة');
    case 'carton':
      return t('acs.per.carton', 'للكارتون');
    case 'kg':
      return t('acs.per.kg', 'للكيلو');
    case 'bag':
      return t('acs.per.bag', 'للكيس');
    case 'base':
      return t('acs.per.base', 'للوحدة');
  }
}

/** عنوان خانة السعر بعملته ووحدته: «السعر (دينار للفرخ)». */
export const priceLabel = (unit: PriceUnit, currency: Currency): string => t('acs.line.price', 'السعر ({currency} {per})', { currency: currencyLabel(currency), per: perUnitText(unit) });

/** سعر بأربع مراتب بأقلّ مراتبه («750»، «0.85»، «1.2575»). */
export const priceNumber = (price: bigint): string => fmtScaledCell(price, PRICE_SCALE, columnDecimals([price], PRICE_SCALE));
export const rateNumber = (rate: bigint): string => fmtScaledCell(rate, RATE_SCALE, columnDecimals([rate], RATE_SCALE));

export function priceText(price: bigint, unit: PriceUnit | null, currency: Currency): string {
  const vars = { price: priceNumber(price), currency: currencyLabel(currency) };
  return unit === null ? t('acs.price', '{price} {currency}', vars) : t('acs.price.per', '{price} {currency} {per}', { ...vars, per: perUnitText(unit) });
}

/** خانة «العدد/السعر»: «1,000 فرخ × 750 دينار للفرخ»، والباقي «… — بلا سعر»، وسطر المبلغ وحده (الأدوية) فارغ. */
export function qtyPriceText(line: SheetLine, currency: Currency): string {
  if (line.qty === null || line.qtyUnit === null) return '';
  const qty = qtyText(line.qty, line.qtyUnit, line.item?.baseUnit ?? null);
  if (line.price === null) return t('acs.qty.unpriced', '{qty} — بلا سعر', { qty });
  return t('acs.qty_price', '{qty} × {price}', { qty, price: priceText(line.price, line.priceUnit, currency) });
}

const SEPARATOR = (): string => t('list.separator', '، ');

export const hallsText = (halls: readonly LineHall[]): string =>
  halls.map((hall) => t('acs.note.hall', '«{hall}» {eggs}', { hall: hall.hallName, eggs: eggsPhrase(hall.eggs) })).join(SEPARATOR());

/** «الباقي» في «الحساب الكلي»: عدد السطور بلا سعر وكمياتها بوحداتها («سطران: 25 كارتوناً، 1,000 فرخ»)، أو «لا شيء». */
export function pendingText(summary: Pick<SheetSummary, 'pending' | 'pendingQty'>): string {
  if (summary.pending === 0) return t('acs.sheet.pending.none', 'لا شيء');
  const qty = summary.pendingQty;
  const parts = [
    qty.egg > 0 ? eggsPhrase(qty.egg) : null,
    qty.chick > 0 ? qtyText(BigInt(qty.chick) * 1000n, 'chick', null) : null,
    qty.kg > 0n ? qtyText(qty.kg, 'kg', null) : null,
    qty.bag > 0 ? qtyText(BigInt(qty.bag) * 1000n, 'bag', null) : null,
  ].filter((part): part is string => part !== null);
  const lines = linesText(summary.pending);
  return parts.length ? t('acs.sheet.pending.qty', '{lines}: {qty}', { lines, qty: parts.join(SEPARATOR()) }) : lines;
}

function linePart(row: SheetRow, line: SheetLine, currency: Currency): string[] {
  const parts: string[] = [];
  if (line.item) parts.push(line.item.name);
  if (line.halls.length) parts.push(t('acs.note.halls', 'من {halls}', { halls: hallsText(line.halls) }));
  if (line.store && line.receipt) {
    const doc = line.receipt.docNo ?? '';
    parts.push(line.receipt.warehouseName ? t('acs.note.store', 'دخل مخزن «{store}» بالاستلام {doc}', { store: line.receipt.warehouseName, doc }) : t('acs.note.store_bare', 'دخل المخزن بالاستلام {doc}', { doc }));
    // بالدولار: كلفة المخزن بالدينار كما سُجّلت (قد تختلف عن «بالدينار» بتقريبين، DB-W3)؛ وبالدينار هي المبلغ نفسه.
    if (currency === 'USD' && line.receipt.stockValue !== null) parts.push(t('acs.note.store_cost', 'بكلفة {value} دينار في المخزن', { value: moneyIn(line.receipt.stockValue, 'IQD') }));
  }
  if (row.pending) parts.push(t('acs.note.pending', 'باقٍ — يُسعَّر لاحقاً'));
  if (line.pricedOn !== null && line.pricedOn !== line.onDate) parts.push(t('acs.note.priced_on', 'سُعِّر يوم {day}', { day: fmtDay(line.pricedOn) }));
  return parts;
}

/**
 * ملاحظة الصفّ كما في ورقة المالك (العقد «الشاشات» ٣): المادّة، والقاعات بكراتين كلّ واحدة، و«دخل مخزن …» برقم الاستلام، والنقل من/إلى الحساب
 * الآخر، ورقم السند وصندوقه، وسعر الصرف و«بالدينار»، و«سُعِّر يوم …»، ثمّ ملاحظة المستخدم؛ والإلغاء «إلغاء: …» بسببه، والملغى «(أُلغي)».
 */
export function rowNote(row: SheetRow, currency: Currency): string {
  const parts: string[] = [];
  if (row.line) {
    parts.push(...linePart(row, row.line, currency));
  } else if (row.transfer) {
    const vars = { name: row.transfer.other.name, section: sectionLabel(row.transfer.other.section), doc: row.transfer.docNo };
    parts.push(row.transfer.side === 'from' ? t('acs.note.transfer_to', 'نقل إلى «{name}» في «{section}» ({doc})', vars) : t('acs.note.transfer_from', 'نقل من «{name}» في «{section}» ({doc})', vars));
  } else if (row.kind !== 'line') {
    const docNo = row.voucher?.docNo ?? row.docNo;
    const memo = lineMemo({ kind: row.kind as EntryKind, account: row.voucher?.box ?? null, reason: row.reason, detail: row.detail, reverses: row.reverses, reversed: row.reversed });
    parts.push(docNo && (row.kind === 'payment' || row.kind === 'payout') ? t('acs.note.voucher', '{doc} — {memo}', { doc: docNo, memo }) : memo);
  }
  if (currency === 'USD' && (row.debit !== null || row.credit !== null)) {
    parts.push(row.rate !== null ? t('acs.note.rate', 'سعر الصرف {rate}، بالدينار {converted}', { rate: rateNumber(row.rate), converted: row.converted === null ? '—' : moneyIn(abs(row.converted), 'IQD') }) : t('acs.note.unrated', 'بلا سعر صرف'));
  }
  const note = row.line?.note ?? row.transfer?.note ?? null;
  if (note) parts.push(note);
  const text = parts.join(SEPARATOR());
  // القيود بلا سطر ولا نقل يقول lineMemo إلغاءها؛ وسطر الحساب والنقل هنا.
  if (row.line || row.transfer) {
    if (row.status === 'reversal') return row.reason ? t('acs.note.reversal_reason', 'إلغاء: {memo} — السبب: {reason}', { memo: text, reason: row.reason }) : t('acs.note.reversal', 'إلغاء: {memo}', { memo: text });
    if (row.status === 'void') return row.reason ? t('acs.note.voided_reason', '{memo} (أُلغي: {reason})', { memo: text, reason: row.reason }) : t('acs.note.voided', '{memo} (أُلغي)', { memo: text });
  }
  return text;
}
