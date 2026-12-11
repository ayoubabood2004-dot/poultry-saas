import { parseMoneyText } from '../../components/ui/MoneyInput';
import { decimalText } from '../../domain/decimal';
import { MILLI_PER_UNIT, type Fils, type Milli } from '../../domain/money';
import { normalizeCode } from '../../domain/normalize';
import { BASE_FACTOR, baseQtyOf, convertUnitPrice, unitPriceOf } from '../../domain/saleInvoice';
import { parseQty } from '../../domain/units';
import { fmtDay, fmtQty, type CountedForms } from '../../lib/format';
import { t } from '../../lib/i18n';
import type { PartyPick } from '../../lib/repo/purchasing';
import type { CatalogItem, CatalogUnit, PendingSale, SaleCatalog, SaleInvoice } from '../../lib/repo/sales';
import { baseUnitLabel } from '../../lib/storeLabels';
import { baseQty } from '../inventory/simple-shared';
import { inputMoney } from './saleParts';

// نموذج شاشة البيع (عقد 0033 «ب» وتصميم المبيعات): سطور السلّة كما كُتبت (نصوص الخانات)، والزبون، والدفع (تلقائيّ بقول المالك: النقديّ يدفع كلّه من
// آخر صندوق والزبون باسمه بالدين كلّه، أو اختيار البائع)، وقراءة السطور على موادّ المخزن (المتاح بعد جمع سطور المادّة كالخادم)، والوحدة الافتراضية،
// وحفظ الفاتورة المفتوحة في الجهاز وإرجاعها. دوالّ صافية بلا React تُفحص وحدها.

export const MAX_LINES = 100;
export const MAX_LEGS = 5;
export const NOTE_MAX = 500;

export interface CartLine {
  lineId: string;
  itemId: string;
  /** اسم المادّة لحظة إضافتها (يُعرض إن غابت من الموادّ بعد قراءة جديدة). */
  name: string;
  /** null = وحدة الأساس. */
  unitId: string | null;
  qty: string;
  price: string;
  /** سعر البيع لوحدة الأساس الذي اقتُرح منه السعر، أو null حين كتبه البائع (أو لا سعر): ما يُقارن قبل الحفظ. */
  suggestedFrom: Fils | null;
  discount: string;
  /**
   * حجم الوحدة (معاملها بوحدة الأساس، كما يرسله الخادم) الذي كُتب السعر له، أو null (فاتورة محفوظة من نسخة أقدم): كيس صار 25 كغم بعد أن كان 50 يُسأل
   * عنه قبل الحفظ كتغيّر السعر، فلا يُباع الكيس الأصغر بسعر الأكبر بلا علم البائع (مراجعة البيع S12).
   */
  factor: string | null;
  /** سطرٌ نُسخ من الفاتورة التي تُصحَّح: ما سُلّم به يوم البيع (resizedSince)؛ وغائب في البيع. */
  delivered?: Delivered;
}

/**
 * ما سُلّم بسطر الفاتورة القديمة (التصحيح، مراجعة 0046 UB1-3): وحدته وحجمها يوم البيع وكميته بوحدة الأساس، نصوصاً كما تُحفظ على الجهاز. وحدةٌ تغيّر
 * حجمها بعده تجعل الكمية نفسها بوحدتها كميةً أخرى بالأساس (كيسان من 50 كغم سُلّما 100 كغم، والكيس الآن 40 كغم فهما 80 كغم)، فيُقال ذلك.
 */
export interface Delivered {
  /** null = وحدة الأساس. */
  unitId: string | null;
  /** حجم الوحدة يوم البيع بستّ مراتب. */
  factor: string;
  /** الكمية التي سُلّمت بوحدة الأساس (بالألف). */
  base: string;
}

export interface Leg {
  legId: string;
  boxId: string;
  amount: string;
}

export type Mode = 'party' | 'walk_in';
/** auto: بقول المالك (النقديّ نقداً كلّه، والزبون باسمه دين كلّه) حتى يختار البائع. */
export type Pay = 'auto' | 'cash' | 'debt' | 'part';
export type PayKind = Exclude<Pay, 'auto'>;

export interface Draft {
  /** '' = الافتراضيّ (المخزن من الرابط أو الأخير أو الوحيد). */
  warehouseId: string;
  lines: CartLine[];
  invoiceDiscount: string;
  mode: Mode;
  party: PartyPick | null;
  pay: Pay;
  /** ساق «نقداً كلّه» (معرّفها ثابت حتى تُعاد بالمرجع نفسه) وصندوقها ('' = الأخير أو الأوّل). */
  cashLegId: string;
  cashBox: string;
  /** سيقان «جزء الآن». */
  legs: Leg[];
  note: string;
  /** null = يوم الخادم. */
  day: string | null;
}

export function blankDraft(warehouseId = ''): Draft {
  return { warehouseId, lines: [], invoiceDiscount: '', mode: 'walk_in', party: null, pay: 'auto', cashLegId: crypto.randomUUID(), cashBox: '', legs: [], note: '', day: null };
}

/** الفاتورة بلا شيء يُحفظ على الجهاز (المخزن وحده يُتذكَّر في الذاكرة لا هنا). */
export const isBlank = (draft: Draft): boolean => draft.lines.length === 0 && draft.party === null && draft.invoiceDiscount.trim() === '' && draft.note.trim() === '';

/** طريقة الدفع الآن. */
export const payKindOf = (draft: Pick<Draft, 'pay' | 'mode'>): PayKind => (draft.pay === 'auto' ? (draft.mode === 'walk_in' ? 'cash' : 'debt') : draft.pay);

/** وحدات المادّة للسطر: الأساس أوّلاً ثمّ وحدات البيع من الخادم. */
export function unitsOf(item: Pick<CatalogItem, 'baseUnit' | 'units'>): CatalogUnit[] {
  return [{ unitId: null, label: baseUnitLabel(item.baseUnit), factor: BASE_FACTOR }, ...item.units.filter((unit) => unit.unitId !== null)];
}

/** شرائح الوحدة في ورقة السطر: وحدات البيع أوّلاً (الكيس قبل الكيلو) ثمّ الأساس. */
export function unitChipsOf(item: Pick<CatalogItem, 'baseUnit' | 'units'>): CatalogUnit[] {
  const [base, ...rest] = unitsOf(item);
  return base ? [...rest, base] : rest;
}

/** وحدة لمس البطاقة: الافتراضية من الخادم، وإلّا آخر وحدة بيعت بها المادّة على هذا الجهاز، وإلّا الأساس. */
export function defaultUnitOf(item: Pick<CatalogItem, 'id' | 'baseUnit' | 'units'>, remembered: Readonly<Record<string, string | null>>): CatalogUnit {
  const units = unitsOf(item);
  const flagged = item.units.find((unit) => unit.isDefault && unit.unitId !== null);
  if (flagged) return flagged;
  const last = remembered[item.id];
  const known = last === undefined ? undefined : units.find((unit) => unit.unitId === last);
  return known ?? (units[0] as CatalogUnit);
}

/** المادّة تُوزن أو تُكال بوحدتها (كغم أو لتر): لمس البطاقة يضيفها ويفتح ورقة السطر لكتابة الكمية، فـ«1 كغم» نادراً ما يُقصد. */
export const isWeighed = (item: Pick<CatalogItem, 'baseUnit'>, unit: Pick<CatalogUnit, 'unitId'>): boolean => unit.unitId === null && item.baseUnit !== 'pc';

/** السعر المقترح لوحدة من سعر البيع لوحدة الأساس (السعر × المعامل مقرّباً للفلس، كمرآة الخادم). */
function suggested(item: Pick<CatalogItem, 'sellPrice'>, unit: Pick<CatalogUnit, 'factor'>): string {
  return item.sellPrice === null ? '' : inputMoney(unitPriceOf(item.sellPrice, unit.factor));
}

/** سطر جديد لمادّة بوحدة، والسعر من سعر البيع إن وُجد. */
export function newLine(item: CatalogItem, unit: CatalogUnit, qty = '1'): CartLine {
  return { lineId: crypto.randomUUID(), itemId: item.id, name: item.name, unitId: unit.unitId, qty, price: suggested(item, unit), suggestedFrom: item.sellPrice, discount: '', factor: String(unit.factor) };
}

// ─── الكميات بوحدة السطر ─────────────────────────────────────────────────────────────────────────────────────────

/** اسم الوحدة القصير في العدّاد و«عندك»: «كيس 50 كغم» ← «كيس» (ما قبل أوّل رقم)، وغيره كما هو. */
export function shortUnit(label: string): string {
  const head = label.split(/[0-9]/u)[0]?.trim() ?? '';
  return head === '' ? label : head;
}

/** صيغ العدد لأسماء وحدات التعبئة الشائعة («30 كيساً»، «كيسان»)؛ وغيرها يبقى اسمه بعد الرقم كما كتبه المالك. */
function nounForms(label: string): CountedForms | undefined {
  const table: [string, CountedForms][] = [
    [t('sell.noun.bag', 'كيس'), { one: t('unit.bag.one', 'كيس واحد'), two: t('unit.bag.two', 'كيسان'), few: t('unit.bag.few', 'أكياس'), many: t('unit.bag.many', 'كيساً') }],
    [t('sell.noun.box', 'علبة'), { one: t('sell.noun.box.one', 'علبة واحدة'), two: t('sell.noun.box.two', 'علبتان'), few: t('sell.noun.box.few', 'علب'), many: t('sell.noun.box.many', 'علبة') }],
    [t('sell.noun.can', 'جركن'), { one: t('sell.noun.can.one', 'جركن واحد'), two: t('sell.noun.can.two', 'جركنان'), few: t('sell.noun.can.few', 'جراكن'), many: t('sell.noun.can.many', 'جركناً') }],
    [t('sell.noun.bottle', 'قنينة'), { one: t('sell.noun.bottle.one', 'قنينة واحدة'), two: t('sell.noun.bottle.two', 'قنينتان'), few: t('sell.noun.bottle.few', 'قناني'), many: t('sell.noun.bottle.many', 'قنينة') }],
    [t('sell.noun.carton', 'كرتونة'), { one: t('sell.noun.carton.one', 'كرتونة واحدة'), two: t('sell.noun.carton.two', 'كرتونتان'), few: t('sell.noun.carton.few', 'كراتين'), many: t('sell.noun.carton.many', 'كرتونة') }],
    [t('sell.noun.crate', 'صندوق'), { one: t('sell.noun.crate.one', 'صندوق واحد'), two: t('sell.noun.crate.two', 'صندوقان'), few: t('sell.noun.crate.few', 'صناديق'), many: t('sell.noun.crate.many', 'صندوقاً') }],
    [t('sell.noun.tray', 'طبقة'), { one: t('sell.noun.tray.one', 'طبقة واحدة'), two: t('sell.noun.tray.two', 'طبقتان'), few: t('sell.noun.tray.few', 'طبقات'), many: t('sell.noun.tray.many', 'طبقة') }],
  ];
  return table.find(([noun]) => noun === label)?.[1];
}

/**
 * كمية بوحدة الأساس مكتوبةً بوحدة السطر: «8 أكياس + 24.5 كغم» للوحدة المعبّأة بحجم صحيح، وبالأساس لغيرها («50 لتراً»). ما يقوله «عندك» و«يبقى»
 * ورسالة المتاح، فلا يُقال للبائع «40 قطعة» وهو يبيع بالعلبة (مراجعة التصميم D3).
 */
export function qtyInUnit(qty: Milli, item: Pick<CatalogItem, 'baseUnit'>, unit: Pick<CatalogUnit, 'unitId' | 'label' | 'factor'> | null): string {
  if (!unit || unit.unitId === null || unit.factor % 1000n !== 0n) return baseQty(qty, item.baseUnit);
  const label = shortUnit(unit.label);
  return fmtQty(qty, item.baseUnit, { pack: { label, factor: unit.factor / 1000n, ...nounForms(label) } }).main;
}

/** نصّ «عندك» بوحدة: «30 كيساً» أو «8 أكياس + 24.5 كغم» للوحدة المعبّأة، وبالأساس لغيرها. */
export function stockText(item: Pick<CatalogItem, 'available' | 'baseUnit'>, unit: Pick<CatalogUnit, 'unitId' | 'label' | 'factor'>): string {
  return qtyInUnit(item.available, item, unit);
}

/** ما أخذته سطور المادّة من المتاح بوحدة الأساس (السطور المقروءة وحدها). */
export function usedBase(rows: readonly Pick<ParsedLine, 'line' | 'base'>[], itemId: string): Milli {
  return rows.reduce((sum, row) => (row.line.itemId === itemId && row.base !== null ? sum + row.base : sum), 0n);
}

/** نصّ الكمية بلا أصفار زائدة («2.500» ← «2.5»). */
export const qtyText = (qty: Milli): string => decimalText(qty, 3).replace(/\.?0+$/u, '') || '0';

/** الكمية بعد زيادة أو نقص واحد بوحدة السطر، أو null حين تصير صفراً أو أقلّ. */
export function steppedQty(text: string, delta: 1 | -1): string | null {
  const current = text.trim() ? parseQty(text) : 0n;
  const next = (current ?? 0n) + BigInt(delta) * MILLI_PER_UNIT;
  return next <= 0n ? null : qtyText(next);
}

/** رموز المادّة التي يقرؤها الماسح والبحث: الباركود والرموز الأخرى (alt_codes)، مطبَّعة (مراجعة 0033 C5/C6). */
export const codesOf = (item: Pick<CatalogItem, 'barcode' | 'altCodes'>): string[] => [item.barcode, ...item.altCodes].flatMap((code) => (code ? [normalizeCode(code)] : []));

/**
 * المادّة التي يعنيها رمز كامل كُتب أو مُسح وحده، فتُضاف بلا Enter: رمز واحد لمادّة واحدة بستّة أحرف على الأقلّ، ولا رمز أطول يبدأ به (فلا تُضاف «123»
 * ومادّة أخرى رمزها «1234» يُكتب).
 */
export function exactCodeItem(items: readonly CatalogItem[], text: string): CatalogItem | null {
  const wanted = normalizeCode(text);
  if (wanted.length < 6) return null;
  const owners = items.filter((item) => codesOf(item).includes(wanted));
  if (owners.length !== 1) return null;
  const longer = items.some((item) => codesOf(item).some((code) => code !== wanted && code.startsWith(wanted)));
  return longer ? null : (owners[0] ?? null);
}

export type LineField = 'item' | 'unit' | 'qty' | 'price' | 'discount';

export interface ParsedLine {
  line: CartLine;
  item: CatalogItem | null;
  unit: CatalogUnit | null;
  qty: Milli | null;
  price: Fils | null;
  discount: Fils | null;
  /** بوحدة الأساس، أو null. */
  base: Milli | null;
  errors: Partial<Record<LineField, string>>;
}

/** يقرأ سطور السلّة على الموادّ المعروضة (المتاح لكلّ مادّة بعد جمع سطورها، الخادم يفعل مثله: insufficient_stock). */
export function parseLines(lines: readonly CartLine[], catalog: SaleCatalog | null, storeName: string): ParsedLine[] {
  const byId = new Map((catalog?.items ?? []).map((item) => [item.id, item]));
  const parsed: ParsedLine[] = lines.map((line) => {
    const item = byId.get(line.itemId) ?? null;
    const errors: ParsedLine['errors'] = {};
    const unit = item ? (unitsOf(item).find((option) => option.unitId === line.unitId) ?? null) : null;
    const label = unit?.label ?? '';
    if (catalog && !item) errors.item = t('invoice.line.gone', 'لم تعد «{name}» تُباع من «{store}»؛ احذفها من الفاتورة.', { name: line.name, store: storeName });
    else if (item && !unit) errors.unit = t('invoice.line.unit', 'اختر الوحدة.');
    const qty = line.qty.trim() ? parseQty(line.qty) : null;
    let base: Milli | null = null;
    if (qty === null || qty <= 0n) errors.qty = t('invoice.line.qty', 'اكتب الكمية رقماً أكبر من صفر، بثلاث مراتب عشرية كحدّ أقصى.');
    else if (unit) {
      base = baseQtyOf(qty, unit.factor);
      if (item?.baseUnit === 'pc' && base % MILLI_PER_UNIT !== 0n) errors.qty = t('purchase.qty.whole', 'القطع تُعدّ عدداً صحيحاً.');
    }
    const price = line.price.trim() ? parseMoneyText(line.price, false) : null;
    if (price === null || price < 0n) errors.price = t('invoice.line.price', 'اكتب السعر لكل {unit} بالدينار (صفر للتسليم بلا مقابل).', { unit: label });
    const discount = line.discount.trim() ? parseMoneyText(line.discount, true) : 0n;
    if (discount === null || discount < 0n) errors.discount = t('invoice.line.discount', 'الخصم بالدينار الصحيح من صفر فأكثر.');
    return { line, item, unit, qty: errors.qty ? null : qty, price: errors.price ? null : price, discount: errors.discount ? null : discount, base: errors.qty ? null : base, errors };
  });
  // المتاح لكلّ مادّة بعد جمع سطورها.
  const used = new Map<string, Milli>();
  for (const row of parsed) if (row.base !== null) used.set(row.line.itemId, (used.get(row.line.itemId) ?? 0n) + row.base);
  for (const row of parsed) {
    if (!row.item || row.base === null || row.errors.qty) continue;
    if ((used.get(row.item.id) ?? 0n) > row.item.available) {
      row.errors.qty = t('invoice.line.over', 'المتاح في «{store}» {qty} فقط؛ لا يُحفظ أكثر منه.', { store: storeName, qty: qtyInUnit(row.item.available, row.item, row.unit) });
    }
  }
  return parsed;
}

/** الطلب المرسَل إلى خانات النموذج (بعد رفض أكيد لطلب استُعيد من التخزين): ما أُرسل يعود كما كُتب، والدفع بشكله. */
export function draftOf(pending: PendingSale, day: string): Draft {
  const { request, summary } = pending;
  const walkIn = request.partyId === null;
  const [only] = request.payments;
  const cash = walkIn && request.payments.length === 1 && only !== undefined && only.amount === summary.total;
  return {
    warehouseId: request.warehouseId,
    lines: request.lines.map((line, index) => ({
      lineId: line.lineId,
      itemId: line.itemId,
      name: summary.lines[index]?.name ?? '',
      unitId: line.unitId,
      qty: qtyText(line.qty),
      price: inputMoney(line.unitPrice),
      suggestedFrom: null,
      discount: line.discount > 0n ? inputMoney(line.discount) : '',
      factor: line.factor === undefined ? null : String(line.factor),
    })),
    invoiceDiscount: request.invoiceDiscount > 0n ? inputMoney(request.invoiceDiscount) : '',
    mode: walkIn ? 'walk_in' : 'party',
    party: walkIn ? null : { id: request.partyId ?? '', name: summary.partyName ?? '' },
    pay: request.payments.length === 0 ? 'debt' : cash ? 'cash' : 'part',
    cashLegId: cash && only ? only.legId : crypto.randomUUID(),
    cashBox: cash && only ? only.cashAccountId : '',
    legs: cash ? [] : request.payments.map((leg) => ({ legId: leg.legId, boxId: leg.cashAccountId, amount: inputMoney(leg.amount) })),
    note: request.note ?? '',
    day,
  };
}

// ─── الفاتورة المفتوحة على الجهاز ─────────────────────────────────────────────────────────────────────────────────

export interface Ids {
  ref: string;
  saleId: string;
}

/** ما يُحفظ: الفاتورة كما كُتبت ومعرّفاها (فإعادة فاتورة انقطع جوابها مع إغلاق الصفحة تُرسل بالمرجع نفسه فلا تُسجَّل مرّتين). */
export function draftBody(draft: Draft, ids: Ids): unknown {
  return { draft: { ...draft, lines: draft.lines.map((line) => ({ ...line, suggestedFrom: line.suggestedFrom === null ? null : String(line.suggestedFrom) })) }, ids };
}

const str = (value: unknown): value is string => typeof value === 'string';
const rec = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value);

/** الفاتورة المحفوظة بشكلها، أو null (تخزين تالف أو من نسخة أخرى: لا تُستعاد ولا ترمي). */
export function restoreBody(body: unknown): { draft: Draft; ids: Ids } | null {
  if (!rec(body) || !rec(body.draft) || !rec(body.ids) || !str(body.ids.ref) || !str(body.ids.saleId) || body.ids.ref === '' || body.ids.saleId === '') return null;
  const d = body.draft;
  const lines = Array.isArray(d.lines) ? d.lines : null;
  const legs = Array.isArray(d.legs) ? d.legs : null;
  if (!lines || !legs || lines.length > MAX_LINES || legs.length > MAX_LEGS) return null;
  const digits = (value: unknown): value is string => str(value) && /^\d{1,24}$/u.test(value);
  const okDelivered = (value: unknown): boolean => rec(value) && (value.unitId === null || str(value.unitId)) && digits(value.factor) && digits(value.base);
  const okLine = (line: unknown): line is Record<string, unknown> =>
    rec(line) &&
    ['lineId', 'itemId', 'name', 'qty', 'price', 'discount'].every((field) => str(line[field])) &&
    (line.unitId === null || str(line.unitId)) &&
    (line.suggestedFrom === null || (str(line.suggestedFrom) && /^-?\d{1,18}$/u.test(line.suggestedFrom))) &&
    (line.factor === undefined || line.factor === null || digits(line.factor)) &&
    (line.delivered === undefined || okDelivered(line.delivered));
  const okLeg = (leg: unknown): leg is Record<string, unknown> => rec(leg) && str(leg.legId) && str(leg.boxId) && str(leg.amount);
  const party = d.party === null ? null : rec(d.party) && str(d.party.id) && str(d.party.name) ? { id: d.party.id, name: d.party.name } : undefined;
  if (
    !lines.every(okLine) ||
    !legs.every(okLeg) ||
    party === undefined ||
    !str(d.warehouseId) ||
    !str(d.invoiceDiscount) ||
    (d.mode !== 'party' && d.mode !== 'walk_in') ||
    !(d.pay === 'auto' || d.pay === 'cash' || d.pay === 'debt' || d.pay === 'part') ||
    !str(d.cashLegId) ||
    d.cashLegId === '' ||
    !str(d.cashBox) ||
    !str(d.note) ||
    !(d.day === null || str(d.day))
  ) {
    return null;
  }
  return {
    draft: {
      warehouseId: d.warehouseId,
      lines: lines.map((line) => ({
        lineId: line.lineId as string,
        itemId: line.itemId as string,
        name: line.name as string,
        unitId: line.unitId as string | null,
        qty: line.qty as string,
        price: line.price as string,
        suggestedFrom: line.suggestedFrom === null ? null : BigInt(line.suggestedFrom as string),
        discount: line.discount as string,
        factor: str(line.factor) ? line.factor : null,
        ...(rec(line.delivered) ? { delivered: { unitId: line.delivered.unitId as string | null, factor: line.delivered.factor as string, base: line.delivered.base as string } } : {}),
      })),
      invoiceDiscount: d.invoiceDiscount,
      mode: d.mode,
      party,
      pay: d.pay,
      cashLegId: d.cashLegId,
      cashBox: d.cashBox,
      legs: legs.map((leg) => ({ legId: leg.legId as string, boxId: leg.boxId as string, amount: leg.amount as string })),
      note: d.note,
      day: d.day as string | null,
    },
    ids: { ref: body.ids.ref, saleId: body.ids.saleId },
  };
}

/** عدد الموادّ في الفاتورة (المادّة بسطرين واحدة). */
export const itemCount = (lines: readonly Pick<CartLine, 'itemId'>[]): number => new Set(lines.map((line) => line.itemId)).size;

// ─── التصحيح (عقد 0046 «ب» §١) ────────────────────────────────────────────────────────────────────────────────────

/** سبب التصحيح: الخادم يكتب «تصحيح: …» سبباً لإلغاء القديمة، والسبب كلّه حتى 500 حرف (check_reason)، فالمكتوب حتى 400. */
export const REASON_MAX = 400;

/**
 * لماذا لا تُصحَّح الفاتورة، أو null حين تُصحَّح: «corrected» صُحّحت من قبل، و«already_void» ملغاة، وإلّا void_block (فحوص void_sale نفسها بترتيبها:
 * correct_sale يلغيها أوّلاً)، و«forbidden» حين لا تُلغى بلا سبب مسمّى.
 */
export function correctBlockOf(invoice: Pick<SaleInvoice, 'status' | 'voidBlock' | 'canVoid' | 'correctedBy'>): string | null {
  if (invoice.correctedBy !== null) return 'corrected';
  if (invoice.status === 'void') return 'already_void';
  if (invoice.voidBlock !== null) return invoice.voidBlock;
  return invoice.canVoid ? null : 'forbidden';
}

/**
 * سلّة التصحيح من الفاتورة القديمة: المخزن والزبون، وكلّ سطر بوحدته (null = الأساس) وكميته بها وسعره كما بيع وخصمه، وخصم الفاتورة والملاحظة،
 * ويومها (والأيّام السبعة تحكم بعد قراءة يوم الخادم). والدفع بقول المالك كالبيع: الزبون باسمه بالدين كلّه (ما دفعه للقديمة يبقى رصيداً له)، والنقديّ
 * بما قُبض منه: ساقٌ حيّة واحدة نقداً كلّه من صندوقها، وأكثر «جزء الآن» بساقٍ لكلّ صندوق بمبلغها كما قُبض وبمعرّف ساقٍ جديد (مراجعة 0046 UB1-1: كانت
 * الدفعة كلّها تُنسخ في الصندوق الأوّل). السعر مكتوب لا مقترح (suggestedFrom null)، فتغيّر سعر البيع بعده لا يُسأل عنه؛ وحجم الوحدة كما بيعت (factor)
 * فتغيّره يُسأل عنه، وما سُلّم بالسطر يُحفظ معه (delivered).
 */
export function draftFromInvoice(invoice: SaleInvoice): Draft {
  const walkIn = invoice.walkIn;
  const live = invoice.payments.filter((leg) => !leg.refunded);
  const split = walkIn && live.length > 1;
  return {
    warehouseId: invoice.warehouseId,
    lines: invoice.lines.map((line) => ({
      lineId: crypto.randomUUID(),
      itemId: line.itemId,
      name: line.itemName,
      unitId: line.unitId,
      qty: qtyText(line.unitQty),
      price: inputMoney(line.unitPrice),
      suggestedFrom: null,
      discount: line.lineDiscount > 0n ? inputMoney(line.lineDiscount) : '',
      factor: String(line.factor),
      delivered: { unitId: line.unitId, factor: String(line.factor), base: String(line.qty) },
    })),
    invoiceDiscount: invoice.invoiceDiscount > 0n ? inputMoney(invoice.invoiceDiscount) : '',
    mode: walkIn ? 'walk_in' : 'party',
    party: walkIn ? null : { id: invoice.partyId, name: invoice.partyName },
    pay: split ? 'part' : 'auto',
    cashLegId: crypto.randomUUID(),
    cashBox: walkIn ? (live[0]?.cashAccountId ?? '') : '',
    legs: split ? live.map((leg) => ({ legId: crypto.randomUUID(), boxId: leg.cashAccountId, amount: inputMoney(leg.amount) })) : [],
    note: invoice.note ?? '',
    day: fmtDay(invoice.soldOn),
  };
}

/** ما سُلّم بسطرٍ وما يصير إليه بكميته الآن، بوحدة الأساس، وحجما وحدته يوم البيع والآن. */
export interface Resized {
  delivered: Milli;
  now: Milli;
  from: bigint;
  to: bigint;
}

/**
 * سطرٌ نُسخ من الفاتورة القديمة كما هو (وحدته وكميته والحجم الذي كُتب سعره له) ووحدته الآن بحجم غير حجمها يوم البيع (مراجعة 0046 UB1-3): بكميته
 * نفسها يُباع بالأساس غيرُ ما سُلّم. ما سُلّم وما يصير إليه، أو null (سطر غُيّرت كميته أو وحدته أو سعرها: اختيار البائع، ويُقرّ الحجم كالبيع).
 */
export function resizedSince(line: CartLine, unit: Pick<CatalogUnit, 'unitId' | 'factor'> | null): Resized | null {
  const was = line.delivered;
  if (!was || !unit || line.unitId !== was.unitId || unit.unitId !== was.unitId || line.factor !== was.factor) return null;
  const qty = line.qty.trim() ? parseQty(line.qty) : null;
  const from = BigInt(was.factor);
  const delivered = BigInt(was.base);
  if (qty === null || unit.factor === from || baseQtyOf(qty, from) !== delivered) return null;
  return { delivered, now: baseQtyOf(qty, unit.factor), from, to: unit.factor };
}

/**
 * «أبقِه كما سُلّم» (UB1-3): السطر بوحدة الأساس بالكمية التي سُلّمت، وسعره لها من سعر الفاتورة (السعر نفسه لكلّ وحدة أساس، فالمبلغ نفسه إلّا تقريب
 * الفلس). الأساس يحمل أيّ كمية سُلّمت بالضبط، والوحدة نفسها بحجمها الجديد لا تحملها إلّا بكسر («2.5 كيس»).
 */
export function asDelivered(line: CartLine): CartLine {
  const was = line.delivered;
  if (!was) return line;
  const typed = line.price.trim() ? parseMoneyText(line.price, false) : null;
  const price =
    line.suggestedFrom !== null ? inputMoney(line.suggestedFrom) : typed !== null && typed >= 0n ? inputMoney(convertUnitPrice(typed, BigInt(line.factor ?? was.factor), BASE_FACTOR)) : line.price;
  return { lineId: line.lineId, itemId: line.itemId, name: line.name, unitId: null, qty: qtyText(BigInt(was.base)), price, suggestedFrom: line.suggestedFrom, discount: line.discount, factor: String(BASE_FACTOR) };
}

/** السطر بلا ما سُلّم به: اختار البائع وحدته بحجمها الجديد («اعتمد الأسعار الجديدة»)، فلا يُسأل عنه ثانيةً. */
export function withoutDelivered(line: CartLine): CartLine {
  const rest = { ...line };
  delete rest.delivered;
  return rest;
}

/** ما أخذته الفاتورة القديمة من مخزنها بوحدة الأساس لكلّ مادّة: يعود إليه حين تُلغى، فهو متاح لسلّة التصحيح من المخزن نفسه. */
export function oldQtyOf(invoice: Pick<SaleInvoice, 'lines'>): Map<string, Milli> {
  const back = new Map<string, Milli>();
  for (const line of invoice.lines) back.set(line.itemId, (back.get(line.itemId) ?? 0n) + line.qty - line.returnedQtyBase);
  return back;
}

/**
 * موادّ المخزن كما تراها سلّة التصحيح: المتاح وما أخذته الفاتورة القديمة منه (correct_sale يلغيها أوّلاً فتعود بضاعتها إلى أرصدتها ثمّ يبيع بمعاملة
 * واحدة، والخادم يحكم بالمتاح بعد الإلغاء). المادّة الغائبة من الموادّ (أُرشفت أو لم يعد المخزن يقبلها) تبقى غائبة.
 */
export function withOldQty(catalog: SaleCatalog, back: ReadonlyMap<string, Milli>): SaleCatalog {
  if (back.size === 0) return catalog;
  return { ...catalog, items: catalog.items.map((item) => (back.has(item.id) ? { ...item, available: item.available + (back.get(item.id) ?? 0n) } : item)) };
}
