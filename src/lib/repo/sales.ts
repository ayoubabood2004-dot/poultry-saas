import type { Day } from '../../domain/dates';
import { decimalText, parseDecimal, toScale } from '../../domain/decimal';
import { FILS_PER_DINAR, type Fils, type Milli } from '../../domain/money';
import type { ReturnLeft } from '../../domain/saleReturn';
import { BASE_FACTOR } from '../../domain/saleInvoice';
import { BASE_UNITS, ITEM_KINDS, type ItemKind } from '../../domain/stores';
import type { BaseUnit } from '../../domain/units';
import { call } from './core';

// الفاتورة الاحترافيّة (عقد 0033، المرحلة ١ من docs/SALES_PLAN.md؛ أجوبة المالك 2026-11-17): موادّ المخزن القابلة للبيع (sale_catalog)، والفاتورة بعدّة سطور
// ووحدات وخصمين وسيقان دفع بنداء واحد يُحفظ فوراً (record_sale_v2، مرجع client_ref، لا يدخل الطابور بلا نت: المهارة 13)، والفاتورة للقراءة (sale_detail
// بشكله الجديد، والقديم ذو السطر الواحد يُقرأ بالمحلّل نفسه). المال نصوص عشرية بالدينار ← Fils، والكمية بثلاث مراتب ← Milli، والمعامل بستّ؛ والغائب null لا
// صفر؛ والشكل الغريب خطأ يسمّي خانته. والطلب الذي لا تُعرف نتيجته يُحفظ خارج المكوّن (sessionStorage بمفتاح المستخدم والمنشأة، والذاكرة إن تعذّر): الرجوع
// والعودة وإعادة التحميل تعيد الشاشة مجمَّدة به والإعادة ترسله حرفاً (درس 2026-11-10). وحدة صفحات (write-guard): تستوردها صفحات المبيعات وحدها.

export class SaleShapeError extends Error {
  constructor(readonly field: string) {
    super(`sale_shape:${field}`);
    this.name = 'SaleShapeError';
  }
}

type Row = Record<string, unknown>;

const record = (value: unknown, field: string): Row => {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) throw new SaleShapeError(field);
  return value as Row;
};
const list = (value: unknown, field: string): Row[] => {
  if (!Array.isArray(value)) throw new SaleShapeError(field);
  return value.map((entry) => record(entry, field));
};
const str = (row: Row, field: string): string => {
  const value = row[field];
  if (typeof value !== 'string' || value === '') throw new SaleShapeError(field);
  return value;
};
const optStr = (row: Row, field: string): string | null => (row[field] === null || row[field] === undefined ? null : str(row, field));
const flag = (row: Row, field: string): boolean => {
  if (typeof row[field] !== 'boolean') throw new SaleShapeError(field);
  return row[field] as boolean;
};
const int = (row: Row, field: string): number => {
  const value = row[field];
  if (typeof value !== 'number' || !Number.isInteger(value) || value < 0) throw new SaleShapeError(field);
  return value;
};
const oneOf = <T extends string>(row: Row, field: string, allowed: readonly T[]): T => {
  const value = row[field];
  if (!allowed.includes(value as T)) throw new SaleShapeError(field);
  return value as T;
};
const optScaled = (row: Row, field: string, scale: number): bigint | null => {
  const value = row[field];
  if (value === null || value === undefined) return null;
  if (typeof value !== 'string') throw new SaleShapeError(field);
  const parsed = parseDecimal(value, scale);
  if (parsed === null) throw new SaleShapeError(field);
  return toScale(parsed, scale);
};
const scaled = (row: Row, field: string, scale: number): bigint => {
  const value = optScaled(row, field, scale);
  if (value === null) throw new SaleShapeError(field);
  return value;
};
/** مبلغ إجباريّ بالفلس. */
const fils = (row: Row, field: string): Fils => scaled(row, field, 2);
/** كمية إجباريّة بالآلاف. */
const milli = (row: Row, field: string): Milli => scaled(row, field, 3);
/**
 * خانات المال: في الصفّ نفسه أو في كائن money منه (قراءة المبيعات القائمة تضع المبلغ في money: 0021)، والصفّ أوّلاً. القيمة نفسها تُقرأ بصرامة؛ مكانها
 * وحده مرن حتى تقول العيّنات الحقيقية أين وضعته القاعدة (عقد 0033 «ج»).
 */
const moneyRow = (row: Row): Row => (row.money !== null && typeof row.money === 'object' && !Array.isArray(row.money) ? { ...(row.money as Row), ...row } : row);
/** الكلفة والربح داخل cost.money لأدوار الكلفة وحدها (strip_cost يحذف money لغيرها). */
const costOf = (row: Row): { cost: Fils; profit: Fils } | null => {
  if (row.cost === null || row.cost === undefined) return null;
  const cost = record(row.cost, 'cost');
  if (cost.money === null || cost.money === undefined) return null;
  const money = record(cost.money, 'cost.money');
  return { cost: fils(money, 'cost'), profit: fils(money, 'profit') };
};

/** مصفوفة رموز نصّية (alt_codes)؛ null من الخادم = بلا رموز. */
const codes = (row: Row, field: string): string[] => {
  const value = row[field];
  if (value === null) return [];
  if (!Array.isArray(value) || value.some((entry) => typeof entry !== 'string' || entry === '')) throw new SaleShapeError(field);
  return value as string[];
};

/** مبلغ بالدينار الصحيح نصّاً للنداء («15000»). */
export const dinarArg = (amount: Fils): string => decimalText(amount / FILS_PER_DINAR, 0);

// ─── موادّ المخزن القابلة للبيع ─────────────────────────────────────────────────────────────────────────────────

export interface CatalogUnit {
  /** null = وحدة الأساس. */
  unitId: string | null;
  label: string;
  /** إلى وحدة الأساس بستّ مراتب. */
  factor: bigint;
  /** الوحدة الافتراضية للمادّة (item_units.is_default، 0033): لمس البطاقة يضيف واحداً بها. غائبة = لا. */
  isDefault?: boolean;
}

export interface CatalogItem {
  id: string;
  name: string;
  barcode: string | null;
  /** رموز أخرى للمادّة (باركود ثانٍ لعبوة أخرى): الماسح والبحث يقرآنها كالباركود. */
  altCodes: readonly string[];
  kind: ItemKind;
  category: string | null;
  baseUnit: BaseUnit;
  /** المتاح للبيع في هذا المخزن بوحدة الأساس. */
  available: Milli;
  /** المنتهي الصلاحية في هذا المخزن بوحدة الأساس (خارج المتاح، لا يُباع). */
  expired: Milli;
  /** سعر البيع لوحدة الأساس، أو null بلا سعر. */
  sellPrice: Fils | null;
  /** وحدات البيع من الخادم (for_sale، غير مؤرشفة)؛ وحدة الأساس تضيفها الشاشة أوّلاً. */
  units: readonly CatalogUnit[];
  /** عدد فواتير البيع المحفوظة لها من هذا المخزن في 30 يوماً (sold_30d، 0033): الأكثر بيعاً أوّلاً في الشبكة. غائب = صفر. */
  sold30d: number;
}

export interface CatalogBox {
  id: string;
  name: string;
}

export interface SaleCatalog {
  items: readonly CatalogItem[];
  /**
   * الصناديق من الخادم إن أرسلها مع الموادّ (الأمين لا يقرأ جدولها: «بِع» في ملفّ المادّة كان يأخذها من item_file)، وإلّا null فتُقرأ من جدولها.
   * عقد 0033 يرسل الموادّ مصفوفةً وحدها؛ والشكل { items, cash_accounts } مقبول حتى يقرّر الدمج.
   */
  boxes: readonly CatalogBox[] | null;
}

function catalogItem(row: Row): CatalogItem {
  return {
    id: str(row, 'item_id'),
    name: str(row, 'name'),
    barcode: optStr(row, 'barcode'),
    altCodes: codes(row, 'alt_codes'),
    kind: oneOf(row, 'kind', ITEM_KINDS),
    category: optStr(row, 'category'),
    baseUnit: oneOf(row, 'base_unit', BASE_UNITS),
    available: milli(row, 'available'),
    expired: milli(row, 'expired'),
    sellPrice: optScaled(row, 'sell_price', 2),
    units: list(row.units, 'units').map((unit) => ({ unitId: str(unit, 'unit_id'), label: str(unit, 'label'), factor: scaled(unit, 'factor', 6), isDefault: unit.is_default === undefined ? false : flag(unit, 'is_default') })),
    sold30d: row.sold_30d === undefined ? 0 : int(row, 'sold_30d'),
  };
}

export function parseSaleCatalog(value: unknown): SaleCatalog {
  if (Array.isArray(value)) return { items: list(value, 'sale_catalog').map(catalogItem), boxes: null };
  const json = record(value, 'sale_catalog');
  return {
    items: list(json.items, 'items').map(catalogItem),
    boxes: json.cash_accounts === undefined ? null : list(json.cash_accounts, 'cash_accounts').map((box) => ({ id: str(box, 'id'), name: str(box, 'name') })),
  };
}

/** موادّ المخزن القابلة للبيع بمتاحها وسعرها ووحداتها، لمن يبيع (sale.record) والمخزن في نطاقه. */
export async function loadSaleCatalog(warehouseId: string): Promise<SaleCatalog> {
  return parseSaleCatalog(await call<unknown>('sale_catalog', { p_warehouse: warehouseId }));
}

// ─── الفاتورة: النداء ونتيجته ─────────────────────────────────────────────────────────────────────────────────────

export interface SaleLineInput {
  lineId: string;
  itemId: string;
  /** null = وحدة الأساس. */
  unitId: string | null;
  /**
   * معامل الوحدة إلى الأساس كما رأته الشاشة (ستّ مراتب): الخادم يرفض unit_changed إن تغيّر تحت قفله (مراجعة 0033 C11). اختياريّ: طلب معلَّق من نسخة
   * قبله يُعاد بلا معامل.
   */
  factor?: bigint;
  /** الكمية بوحدة السطر. */
  qty: Milli;
  /** السعر لوحدة السطر. */
  unitPrice: Fils;
  /** خصم السطر بالدينار الصحيح. */
  discount: Fils;
}

export interface SalePaymentInput {
  legId: string;
  cashAccountId: string;
  /** بالدينار الصحيح. */
  amount: Fils;
}

/** ما قرّره الإنسان أمام الكاونتر وحده (المهارة القانون 1): الخادم يحسب المجاميع والخصم الموزَّع والكلفة والدين. */
export interface SaleRequest {
  clientRef: string;
  saleId: string;
  warehouseId: string;
  /** null = زبون نقديّ. */
  partyId: string | null;
  soldOn: Day;
  lines: readonly SaleLineInput[];
  invoiceDiscount: Fils;
  payments: readonly SalePaymentInput[];
  note: string | null;
  /** تصحيح فاتورة (0046): تُلغى القديمة وتُسجَّل هذه بمعاملة واحدة (correct_sale)؛ غيابه = فاتورة جديدة. */
  correct?: SaleCorrection;
}

export interface SaleCorrection {
  oldSaleId: string;
  /** رقم القديمة للعرض وحده (لا يُرسل). */
  oldDocNo: string;
  /** null = «تصحيح» وحده. */
  reason: string | null;
}

export interface RecordedInvoiceLine {
  lineId: string;
  itemId: string;
  qtyBase: Milli;
  lineTotal: Fils;
}

export interface RecordedInvoice {
  saleId: string;
  docNo: string;
  soldOn: Day;
  total: Fils;
  discountTotal: Fils;
  paid: Fils;
  debt: Fils;
  walkIn: boolean;
  lines: readonly RecordedInvoiceLine[];
}

export function parseRecordedInvoice(value: unknown): RecordedInvoice {
  const json = moneyRow(record(value, 'record_sale_v2'));
  return {
    saleId: str(json, 'sale_id'),
    docNo: str(json, 'doc_no'),
    soldOn: str(json, 'sold_on'),
    total: fils(json, 'total'),
    discountTotal: fils(json, 'discount_total'),
    paid: fils(json, 'paid'),
    debt: fils(json, 'debt'),
    walkIn: flag(json, 'walk_in'),
    lines: list(json.lines, 'lines').map((entry) => {
      const line = moneyRow(entry);
      return { lineId: str(line, 'line_id'), itemId: str(line, 'item_id'), qtyBase: milli(line, 'qty_base'), lineTotal: fils(line, 'line_total') };
    }),
  };
}

/** معاملات الفاتورة كما يأخذها record_sale_v2 (وcorrect_sale معها) بلا المرجع: كلّ نداء يكتبه بنفسه في كائنه (write-guard يقرؤه). */
const saleArgs = (request: SaleRequest) => ({
  p_sale_id: request.saleId,
  p_warehouse: request.warehouseId,
  p_party: request.partyId,
  p_sold_on: request.soldOn,
  p_lines: request.lines.map((line) => ({
    line_id: line.lineId,
    item_id: line.itemId,
    unit_id: line.unitId,
    ...(line.factor === undefined ? {} : { factor: decimalText(line.factor, 6) }),
    qty: decimalText(line.qty, 3),
    unit_price: decimalText(line.unitPrice, 2),
    discount: dinarArg(line.discount),
  })),
  p_invoice_discount: dinarArg(request.invoiceDiscount),
  p_payments: request.payments.map((leg) => ({ leg_id: leg.legId, cash_account_id: leg.cashAccountId, amount: dinarArg(leg.amount) })),
  p_note: request.note,
});

/** الفاتورة بنداء واحد يُحفظ فوراً؛ الإعادة بالمرجع نفسه ترجع النتيجة الأولى (والمحتوى غيره id_conflict). */
export async function recordSaleV2(request: SaleRequest): Promise<RecordedInvoice> {
  return parseRecordedInvoice(await call<unknown>('record_sale_v2', { p_client_ref: request.clientRef, ...saleArgs(request) }));
}

export interface CorrectedSale {
  old: DocRef;
  sale: RecordedInvoice;
}

export function parseCorrectedSale(value: unknown): CorrectedSale {
  const json = record(value, 'correct_sale');
  const old = docRef(json.old, 'old');
  if (old === null) throw new SaleShapeError('old');
  return { old, sale: parseRecordedInvoice(json.sale) };
}

/**
 * التصحيح (0046): تُلغى القديمة وتُسجَّل الجديدة بمعاملة واحدة أو لا شيء، فلا يختفي دين الزبون إن انقطع النت بين خطوتين؛ والإعادة بالمرجع نفسه ترجع
 * النتيجة الأولى.
 */
export async function correctSale(request: SaleRequest & { correct: SaleCorrection }): Promise<CorrectedSale> {
  return parseCorrectedSale(
    await call<unknown>('correct_sale', { p_client_ref: request.clientRef, p_old_sale: request.correct.oldSaleId, p_reason: request.correct.reason, ...saleArgs(request) }),
  );
}

/** يرسل الطلب بنداء الفاتورة أو التصحيح بحسبه (والطلب المعلَّق يُعاد به حرفاً). */
export async function sendSale(request: SaleRequest): Promise<RecordedInvoice> {
  const correct = request.correct;
  return correct === undefined ? recordSaleV2(request) : (await correctSale({ ...request, correct })).sale;
}

// ─── الفاتورة للقراءة (sale_detail) ───────────────────────────────────────────────────────────────────────────────

const STATUSES = ['posted', 'void'] as const;
export type InvoiceStatus = (typeof STATUSES)[number];

export interface InvoiceLine {
  lineId: string;
  itemId: string;
  itemName: string;
  baseUnit: BaseUnit;
  /** بوحدة الأساس. */
  qty: Milli;
  /**
   * اسم وحدة السطر، أو null لوحدة الأساس (تسمّيها الشاشة بالعربية): القاعدة تكتب رمز الأساس («kg») في unit_label لسطر بلا وحدة (unit_id null)، فلا
   * يُعرض لاتينيّاً (مراجعة 0033 C1/D4).
   */
  unitLabel: string | null;
  /** معرّف وحدة السطر، أو null لوحدة الأساس (unit_id؛ للتصحيح، عقد 0046 «ب»: السلّة تُنسخ بوحداتها). */
  unitId: string | null;
  /** الكمية بوحدة السطر. */
  unitQty: Milli;
  /** السعر لوحدة السطر. */
  unitPrice: Fils;
  gross: Fils;
  lineDiscount: Fils;
  invoiceShare: Fils;
  /** صافي السطر = الإجماليّ − الخصمين. */
  net: Fils;
  /** لأدوار الكلفة وحدها. */
  cost: { cost: Fils; profit: Fils } | null;
  /** معامل وحدة السطر إلى الأساس بستّ مراتب (BASE_FACTOR لوحدة الأساس). */
  factor: bigint;
  /** المادّة مؤرشفة الآن (0046): لا يُرجَع منها حتى تُعاد من الأرشيف. */
  itemArchived: boolean;
  /** ما رجع من السطر بمرتجعات مرحَّلة (0046)، بوحدته وبالأساس وبالمبلغ؛ صفر من قاعدة قبلها. */
  returnedUnitQty: Milli;
  returnedQtyBase: Milli;
  returnedAmount: Fils;
  /** ما بقي للإرجاع (0046، الكلفة لأدوار الكلفة)؛ من قاعدة قبلها: السطر كلّه. */
  left: ReturnLeft;
}

export interface InvoicePayment {
  legNo: number;
  cashAccountId: string;
  cashAccountName: string;
  amount: Fils;
  /** رُدّ مبلغ هذه الساق («ألغِ القبض» أو إلغاء فاتورة نقديّة): ليس من المدفوع الآن. */
  refunded: boolean;
}

export interface SaleInvoice {
  id: string;
  docNo: string;
  status: InvoiceStatus;
  soldOn: Day;
  partyId: string;
  partyName: string;
  walkIn: boolean;
  warehouseId: string;
  warehouseName: string;
  bookId: string;
  note: string | null;
  postedByName: string | null;
  voidedAt: string | null;
  voidReason: string | null;
  canVoid: boolean;
  /**
   * لماذا لا تُلغى (void_block، فحوص void_sale نفسها بترتيبها): forbidden (الدور) أو out_of_scope أو period_locked أو already_void أو has_returns
   * أو lot_consumed (سحبت من شراءٍ صُحّح سعره بعدها) أو count_superseded (أقرّها جرد معتمد)، أو null (تُلغى أو جواب قبله).
   */
  voidBlock: string | null;
  /** رُدّ شيء من المقبوض (ساق واحدة على الأقلّ، لا كلّه بالضرورة: انظر payments[].refunded)؛ المردود يُقرأ بالدين. */
  paymentRefunded: boolean;
  lines: readonly InvoiceLine[];
  payments: readonly InvoicePayment[];
  grossTotal: Fils;
  invoiceDiscount: Fils;
  discountTotal: Fils;
  total: Fils;
  /** المدفوع الآن: السيقان التي لم تُردّ. */
  paid: Fils;
  /** دين الفاتورة = الصافي − المدفوع الآن (لا يتغيّر بقبض لاحق). */
  debt: Fils;
  /** المتبقّي الآن من قيد الفاتورة بعد ما سُدّد منه لاحقاً (open). */
  open: Fils;
  /**
   * ما طرحته المرتجعات من دين الفاتورة (مرتجعها أو مرتجعات الزبون الأخرى بالقاعدة 27؛ والردّ النقديّ لا يُطرح منها)، فما سُدّد منها نقداً أو بغيره
   * = الصافي − الباقي − هذا. 0 للملغاة ومن قاعدة قبل 0046.
   */
  returnCredit: Fils;
  /** يُستلم من الزبون الآن (الخادم: محفوظة، باسم، متبقٍّ > 0، ودور يقبض في نطاق دفترها). */
  canCollect: boolean;
  cost: { cost: Fils; profit: Fils } | null;
  /** قُرئت بشكل 0021 (سطر واحد في الجذر، بلا lines). */
  legacy: boolean;
  /** مرتجعات الفاتورة كلّها، والملغى بعلامته (0046؛ [] من قاعدة قبلها). */
  returns: readonly InvoiceReturnRef[];
  /** مجموع المرتجعات المرحَّلة. */
  returnedTotal: Fils;
  /** «مرتجع» ممكن الآن (فحوص record_sale_return نفسها)؛ false من قاعدة قبل 0046. */
  canReturn: boolean;
  /** لماذا لا يُرجَع منها، أو null. */
  returnBlock: ReturnBlock | null;
  /** هذه تصحيح للفاتورة …، أو صُحّحت بالفاتورة … (0046). */
  corrects: DocRef | null;
  correctedBy: DocRef | null;
}

/** مستند برقمه. */
export interface DocRef {
  id: string;
  docNo: string;
}

/** مرتجع على الفاتورة كما يذكره sale_detail. */
export interface InvoiceReturnRef {
  id: string;
  docNo: string;
  returnedOn: Day;
  status: InvoiceStatus;
  total: Fils;
  refunded: Fils;
}

/** أسباب sale_return_block بترتيب فحوص الكاتب. */
export const RETURN_BLOCKS = ['forbidden', 'out_of_scope', 'period_locked', 'already_void', 'warehouse_archived', 'nothing_left', 'item_archived'] as const;
export type ReturnBlock = (typeof RETURN_BLOCKS)[number];

const docRef = (value: unknown, field: string): DocRef | null => {
  if (value === null || value === undefined) return null;
  const row = record(value, field);
  return { id: str(row, 'id'), docNo: str(row, 'doc_no') };
};

/** الكلفة وحدها من cost.money (الباقي في سطر الفاتورة بلا ربح). */
const costOnly = (row: Row): Fils | null => {
  if (row.cost === null || row.cost === undefined) return null;
  const cost = record(row.cost, 'cost');
  return cost.money === null || cost.money === undefined ? null : fils(record(cost.money, 'cost.money'), 'cost');
};

/** اسم وحدة السطر: null لوحدة الأساس (unit_id null من القاعدة، أو الاسم = رمز الأساس، أو بلا اسم). */
function lineLabel(line: Row): string | null {
  const label = optStr(line, 'unit_label');
  if (label === null || line.unit_id === null || label === line.base_unit) return null;
  return label;
}

function invoiceLine(entry: Row): InvoiceLine {
  const line = moneyRow(entry);
  return {
    lineId: str(line, 'line_id'),
    itemId: str(line, 'item_id'),
    itemName: str(line, 'item_name'),
    baseUnit: oneOf(line, 'base_unit', BASE_UNITS),
    // أسماء القاعدة الحقيقية (عيّنات sales-0033.json): الكمية بالأساس qty_base، والسعر لوحدة السطر unit_price (وللأساس base_unit_price للعرض القديم).
    qty: milli(line, 'qty_base'),
    unitLabel: lineLabel(line),
    unitId: optStr(line, 'unit_id'),
    unitQty: milli(line, 'unit_qty'),
    unitPrice: fils(line, 'unit_price'),
    gross: fils(line, 'gross_total'),
    lineDiscount: fils(line, 'line_discount'),
    invoiceShare: fils(line, 'invoice_discount_share'),
    net: fils(line, 'line_total'),
    cost: costOf(entry),
    ...lineReturns(line, entry),
  };
}

/** خانات 0046 في السطر (والمعامل من 0033)؛ غيابها = قاعدة قبلها: لا مرتجع والباقي السطر كلّه. */
function lineReturns(line: Row, entry: Row): Pick<InvoiceLine, 'factor' | 'itemArchived' | 'returnedUnitQty' | 'returnedQtyBase' | 'returnedAmount' | 'left'> {
  const unitQty = milli(line, 'unit_qty');
  const qty = milli(line, 'qty_base');
  const left = line.left === undefined ? null : record(line.left, 'left');
  return {
    factor: optScaled(line, 'unit_factor', 6) ?? BASE_FACTOR,
    itemArchived: line.item_archived === undefined ? false : flag(line, 'item_archived'),
    returnedUnitQty: optScaled(line, 'returned_unit_qty', 3) ?? 0n,
    returnedQtyBase: optScaled(line, 'returned_qty_base', 3) ?? 0n,
    returnedAmount: optScaled(line, 'returned_amount', 2) ?? 0n,
    left: left
      ? { unitQty: milli(left, 'unit_qty'), qtyBase: milli(left, 'qty_base'), net: fils(left, 'net'), cost: costOnly(left) }
      : { unitQty, qtyBase: qty, net: fils(line, 'line_total'), cost: costOf(entry)?.cost ?? null },
  };
}

/** اسم الصندوق في الساق: cash_account_name، أو account_name (اسم فاتورة الطيور). */
const boxName = (row: Row): string => (row.cash_account_name !== undefined ? str(row, 'cash_account_name') : str(row, 'account_name'));

export function parseSaleInvoice(value: unknown): SaleInvoice {
  const json = record(value, 'sale_detail');
  const head = {
    id: str(json, 'id'),
    docNo: str(json, 'doc_no'),
    status: oneOf(json, 'status', STATUSES),
    soldOn: str(json, 'sold_on'),
    partyId: str(json, 'party_id'),
    partyName: str(json, 'party_name'),
    warehouseId: str(json, 'warehouse_id'),
    warehouseName: str(json, 'warehouse_name'),
    bookId: str(json, 'book_id'),
    voidedAt: optStr(json, 'voided_at'),
    voidReason: optStr(json, 'void_reason'),
    canVoid: flag(json, 'can_void'),
    voidBlock: optStr(json, 'void_block'),
    paymentRefunded: json.payment_refunded === undefined ? false : flag(json, 'payment_refunded'),
    cost: costOf(json),
    returns: json.returns === undefined ? [] : list(json.returns, 'returns').map((row) => ({
      id: str(row, 'id'),
      docNo: str(row, 'doc_no'),
      returnedOn: str(row, 'returned_on'),
      status: oneOf(row, 'status', STATUSES),
      total: fils(row, 'total'),
      refunded: fils(row, 'refunded'),
    })),
    returnedTotal: optScaled(json, 'returned_total', 2) ?? 0n,
    canReturn: json.can_return === undefined ? false : flag(json, 'can_return'),
    returnBlock: json.return_block === undefined || json.return_block === null ? null : oneOf(json, 'return_block', RETURN_BLOCKS),
    corrects: docRef(json.corrects, 'corrects'),
    correctedBy: docRef(json.corrected_by, 'corrected_by'),
  };
  if (json.lines === undefined) {
    // شكل 0021: سطر واحد في الجذر بوحدة الأساس، والمبلغ في money (unit_price وline_total وpaid_now)، بلا خصم.
    const money = record(json.money, 'money');
    const total = fils(money, 'line_total');
    const paid = fils(money, 'paid_now');
    const line: InvoiceLine = {
      lineId: str(json, 'line_id'),
      itemId: str(json, 'item_id'),
      itemName: str(json, 'item_name'),
      baseUnit: oneOf(json, 'base_unit', BASE_UNITS),
      qty: milli(json, 'qty'),
      unitLabel: null,
      unitId: null,
      unitQty: milli(json, 'qty'),
      unitPrice: fils(money, 'unit_price'),
      gross: total,
      lineDiscount: 0n,
      invoiceShare: 0n,
      net: total,
      cost: head.cost,
      factor: BASE_FACTOR,
      itemArchived: false,
      returnedUnitQty: 0n,
      returnedQtyBase: 0n,
      returnedAmount: 0n,
      left: { unitQty: milli(json, 'qty'), qtyBase: milli(json, 'qty'), net: total, cost: head.cost?.cost ?? null },
    };
    return {
      ...head,
      walkIn: false,
      note: null,
      postedByName: null,
      lines: [line],
      payments: [],
      grossTotal: total,
      invoiceDiscount: 0n,
      discountTotal: 0n,
      total,
      paid,
      debt: total - paid,
      open: total - paid,
      returnCredit: 0n,
      canCollect: false,
      legacy: true,
    };
  }
  const money = moneyRow(json);
  const lines = list(json.lines, 'lines').map(invoiceLine);
  return {
    ...head,
    walkIn: flag(json, 'walk_in'),
    note: optStr(json, 'note'),
    postedByName: optStr(json, 'posted_by_name'),
    lines,
    payments: list(json.payments, 'payments').map((leg) => ({
      legNo: int(leg, 'leg_no'),
      cashAccountId: str(leg, 'cash_account_id'),
      cashAccountName: boxName(leg),
      amount: fils(moneyRow(leg), 'amount'),
      refunded: flag(leg, 'refunded'),
    })),
    grossTotal: lines.reduce((sum, line) => sum + line.gross, 0n),
    invoiceDiscount: fils(money, 'invoice_discount'),
    discountTotal: fils(money, 'discount_total'),
    total: fils(money, 'total'),
    paid: fils(money, 'paid'),
    debt: fils(money, 'debt'),
    open: fils(money, 'open'),
    returnCredit: optScaled(money, 'return_credit', 2) ?? 0n,
    canCollect: flag(json, 'can_collect'),
    legacy: false,
  };
}

/** الفاتورة للقراءة: سطورها بوحداتها وخصوماتها، وسيقانها، ومجاميعها، والكلفة والربح لأدوار الكلفة وحدها. */
export async function loadSaleInvoice(saleId: string): Promise<SaleInvoice> {
  return parseSaleInvoice(await call<unknown>('sale_detail', { p_sale: saleId }));
}

// ─── المرتجع (0046) ──────────────────────────────────────────────────────────────────────────────────────────────
// عقد 0046 «أ»: سطور من سطور الفاتورة بكمية بوحدة السطر، والبضاعة ترجع لمخزنها بكلفتها، والمال يُطرح من دين الزبون أو يُردّ نقداً من صندوق أو أكثر؛
// نداء واحد بمرجع يُحفظ فوراً (لا يدخل الطابور بلا نت كالبيع)، والشاشة ترسل ما رأته من المبالغ والخادم يقارنها تحت أقفاله (stale_return).

export interface SaleReturnLineInput {
  id: string;
  saleLineId: string;
  /** الكمية بوحدة سطر البيع. */
  qty: Milli;
  /** ما رأته الشاشة (المرآة splitReturn)، بالدينار الصحيح. */
  amount: Fils;
  /**
   * الباقي من سطر البيع الذي رأته الشاشة بوحدته (left.unitQty): الخادم يقارنه تحت أقفاله فيرفض stale_return إن رجع منه شيء من جهاز آخر ولو بقي
   * المبلغ نفسه (مراجعة 0046 DB-C4). اختياريّ، والشاشة ترسله دائماً.
   */
  left?: Milli;
}

export interface SaleRefundInput {
  id: string;
  cashAccountId: string;
  /** بالدينار الصحيح. */
  amount: Fils;
}

export interface SaleReturnRequest {
  clientRef: string;
  returnId: string;
  saleId: string;
  returnedOn: Day;
  lines: readonly SaleReturnLineInput[];
  refunds: readonly SaleRefundInput[];
  note: string | null;
}

export interface SaleReturnLine {
  id: string;
  lineNo: number;
  saleLineId: string;
  itemId: string;
  itemName: string;
  baseUnit: BaseUnit;
  /** null = وحدة الأساس. */
  unitLabel: string | null;
  factor: bigint;
  unitQty: Milli;
  qtyBase: Milli;
  amount: Fils;
  cost: { cost: Fils; profit: Fils } | null;
}

export interface SaleRefund {
  id: string;
  legNo: number;
  cashAccountId: string;
  cashAccountName: string;
  amount: Fils;
  /** أُلغيت من كشف الزبون (void_party_payment)، فعاد مالها للصندوق ولا تُعدّ في refunded (مراجعة 0046 DB-P2). */
  reversed: boolean;
}

/** أين ذهب ما طُرح بالمرتجع (توزيع قيده): الفاتورة أوّلاً ثمّ الأقدم. kind نوع القيد (invoice، opening، …). */
export interface SaleReturnApplied {
  kind: string;
  docKind: string | null;
  docId: string | null;
  docNo: string | null;
  onDate: Day | null;
  amount: Fils;
}

/** ما يزيده sale_return_detail على جواب الكاتب. */
export interface SaleReturnExtra {
  note: string | null;
  postedAt: string | null;
  postedByName: string | null;
  voidedAt: string | null;
  voidedByName: string | null;
  voidReason: string | null;
  canVoid: boolean;
  /** forbidden | out_of_scope | period_locked | already_void | lot_consumed | count_superseded، أو null. */
  voidBlock: string | null;
  /**
   * مع lot_consumed: المستند الذي يمنع الإلغاء كما يسمّيه void_sale_return (أوّل سطر بترتيبه سُحب من دفعته: تصحيح سعر حيّ عليها، وإلّا آخر سحب حيّ
   * منها)، بنوعه (doc_kind) ومعرّفه ورقمه؛ null لغيره ومن جواب قبله.
   */
  voidDoc: { kind: string; id: string; label: string } | null;
  applied: readonly SaleReturnApplied[];
  /** ما بقي منه رصيداً للزبون. */
  leftCredit: Fils;
}

export interface SaleReturn {
  id: string;
  docNo: string;
  returnedOn: Day;
  status: InvoiceStatus;
  saleId: string;
  saleDocNo: string;
  partyId: string;
  partyName: string;
  walkIn: boolean;
  warehouseId: string;
  warehouseName: string;
  total: Fils;
  /** ما رُدّ نقداً الآن: سيقانه غير المعكوسة (والملغى: ما رُدّ يوم رُحّل). */
  refunded: Fils;
  /** ما طُرح من دين الزبون = total − refunded. */
  credited: Fils;
  lines: readonly SaleReturnLine[];
  refunds: readonly SaleRefund[];
  cost: { cost: Fils; profit: Fils } | null;
  /** من sale_return_detail وحده؛ null لجواب الكاتب. */
  detail: SaleReturnExtra | null;
}

const optDay = (row: Row, field: string): Day | null => optStr(row, field);

/** void_doc: كائن {kind, id, label} أو null (ومن جواب قبله: غائب). */
function voidDocOf(value: unknown): { kind: string; id: string; label: string } | null {
  if (value === undefined || value === null) return null;
  const row = record(value, 'void_doc');
  return { kind: str(row, 'kind'), id: str(row, 'id'), label: str(row, 'label') };
}

export function parseSaleReturn(value: unknown): SaleReturn {
  const json = record(value, 'sale_return');
  const head: SaleReturn = {
    id: str(json, 'id'),
    docNo: str(json, 'doc_no'),
    returnedOn: str(json, 'returned_on'),
    status: oneOf(json, 'status', STATUSES),
    saleId: str(json, 'sale_id'),
    saleDocNo: str(json, 'sale_doc_no'),
    partyId: str(json, 'party_id'),
    partyName: str(json, 'party_name'),
    walkIn: flag(json, 'walk_in'),
    warehouseId: str(json, 'warehouse_id'),
    warehouseName: str(json, 'warehouse_name'),
    total: fils(json, 'total'),
    refunded: fils(json, 'refunded'),
    credited: fils(json, 'credited'),
    lines: list(json.lines, 'lines').map((line) => ({
      id: str(line, 'id'),
      lineNo: int(line, 'line_no'),
      saleLineId: str(line, 'sale_line_id'),
      itemId: str(line, 'item_id'),
      itemName: str(line, 'item_name'),
      baseUnit: oneOf(line, 'base_unit', BASE_UNITS),
      unitLabel: optStr(line, 'unit_label') === line.base_unit ? null : optStr(line, 'unit_label'),
      factor: scaled(line, 'unit_factor', 6),
      unitQty: milli(line, 'unit_qty'),
      qtyBase: milli(line, 'qty_base'),
      amount: fils(line, 'amount'),
      cost: costOf(line),
    })),
    refunds: list(json.refunds, 'refunds').map((leg) => ({
      id: str(leg, 'id'),
      legNo: int(leg, 'leg_no'),
      cashAccountId: str(leg, 'cash_account_id'),
      cashAccountName: str(leg, 'cash_account_name'),
      amount: fils(leg, 'amount'),
      reversed: flag(leg, 'reversed'),
    })),
    cost: costOf(json),
    detail: null,
  };
  if (json.can_void === undefined) return head;
  return {
    ...head,
    detail: {
      note: optStr(json, 'note'),
      postedAt: optStr(json, 'posted_at'),
      postedByName: optStr(json, 'posted_by_name'),
      voidedAt: optStr(json, 'voided_at'),
      voidedByName: optStr(json, 'voided_by_name'),
      voidReason: optStr(json, 'void_reason'),
      canVoid: flag(json, 'can_void'),
      voidBlock: optStr(json, 'void_block'),
      voidDoc: voidDocOf(json.void_doc),
      applied: list(json.applied, 'applied').map((row) => ({
        kind: str(row, 'kind'),
        docKind: optStr(row, 'doc_kind'),
        docId: optStr(row, 'doc_id'),
        docNo: optStr(row, 'doc_no'),
        onDate: optDay(row, 'on_date'),
        amount: fils(row, 'amount'),
      })),
      leftCredit: fils(json, 'left_credit'),
    },
  };
}

/** المرتجع بنداء واحد يُحفظ فوراً؛ الإعادة بالمرجع نفسه ترجع النتيجة الأولى. */
export async function recordSaleReturn(request: SaleReturnRequest): Promise<SaleReturn> {
  return parseSaleReturn(
    await call<unknown>('record_sale_return', {
      p_client_ref: request.clientRef,
      p_return_id: request.returnId,
      p_sale_id: request.saleId,
      p_returned_on: request.returnedOn,
      p_lines: request.lines.map((line) => ({
        id: line.id,
        sale_line_id: line.saleLineId,
        qty: decimalText(line.qty, 3),
        amount: dinarArg(line.amount),
        ...(line.left === undefined ? {} : { left: decimalText(line.left, 3) }),
      })),
      p_refunds: request.refunds.map((leg) => ({ id: leg.id, cash_account_id: leg.cashAccountId, amount: dinarArg(leg.amount) })),
      p_note: request.note,
    }),
  );
}

/** المرتجع للقراءة: جواب الكاتب وملاحظته وإلغاؤه وأين ذهب ما طُرح. */
export async function loadSaleReturn(returnId: string): Promise<SaleReturn> {
  return parseSaleReturn(await call<unknown>('sale_return_detail', { p_return: returnId }));
}

export interface VoidedSaleReturn {
  id: string;
  docNo: string;
  voidedOn: Day;
  saleId: string;
  /** ما رُدّ للزبون باسمه ويبقى عليه (يُستلم بـ«استلم دفعة»). */
  refundKept: Fils;
  /** ما رُدّ للزبون النقديّ ورجع للصندوق. */
  refundBack: Fils;
}

export function parseVoidedSaleReturn(value: unknown): VoidedSaleReturn {
  const json = record(value, 'void_sale_return');
  if (json.status !== 'void') throw new SaleShapeError('status');
  return {
    id: str(json, 'id'),
    docNo: str(json, 'doc_no'),
    voidedOn: str(json, 'voided_on'),
    saleId: str(json, 'sale_id'),
    refundKept: fils(json, 'refund_kept'),
    refundBack: fils(json, 'refund_back'),
  };
}

/** إلغاء المرتجع بحركات عكسية وقيد عكسي، بسبب. */
export async function voidSaleReturn(clientRef: string, returnId: string, reason: string): Promise<VoidedSaleReturn> {
  return parseVoidedSaleReturn(await call<unknown>('void_sale_return', { p_return_id: returnId, p_reason: reason, p_client_ref: clientRef }));
}

// ─── الطلب المعلَّق ───────────────────────────────────────────────────────────────────────────────────────────────

/** ما يُعرض عن الطلب المجمَّد («المرسَل: …») بلا قراءة: كما رآه البائع لحظة الإرسال. */
export interface PendingSummary {
  warehouseName: string;
  /** null = زبون نقديّ. */
  partyName: string | null;
  lines: readonly { name: string; qty: string }[];
  total: Fils;
  paid: Fils;
}

export interface PendingSale {
  request: SaleRequest;
  summary: PendingSummary;
}

const pendingMemory = new Map<string, string>();

/** مفتاح الطلب المعلَّق: المستخدم والمنشأة (فاتورة واحدة في الطريق لكلّ بائع)، فلا يعود طلب مستخدم لآخر في التبويب نفسه. */
export function salePendingKey(userId: string, orgId: string): string {
  return `sales.invoice.pending:${userId}:${orgId}`;
}

/** يحفظ الطلب المعلَّق (أو يمحوه بـnull) في sessionStorage، وفي الذاكرة دائماً (تصفّح خاصّ أو تخزين ممنوع). */
export function storeSalePending(key: string, pending: PendingSale | null): void {
  if (key === '') return;
  const text = pending === null ? null : encodePending(pending);
  if (text === null) pendingMemory.delete(key);
  else pendingMemory.set(key, text);
  try {
    if (text === null) sessionStorage.removeItem(key);
    else sessionStorage.setItem(key, text);
  } catch {
    // بلا sessionStorage: الذاكرة وحدها تحمي من الرجوع والعودة.
  }
}

const isRecord = (value: unknown): value is Row => typeof value === 'object' && value !== null && !Array.isArray(value);
const texts = (row: Row, fields: readonly string[]): boolean => fields.every((field) => typeof row[field] === 'string' && row[field] !== '');
const bigs = (row: Row, fields: readonly string[]): boolean => fields.every((field) => typeof row[field] === 'bigint');

/** طلب بشكل record_sale_v2 كما كتبه storeSalePending، وإلّا null (تخزين تالف أو من نسخة أخرى). */
function asPending(value: unknown): PendingSale | null {
  if (!isRecord(value) || !isRecord(value.request) || !isRecord(value.summary)) return null;
  const { request, summary } = value;
  const head = texts(request, ['clientRef', 'saleId', 'warehouseId', 'soldOn']) && (request.partyId === null || typeof request.partyId === 'string') && typeof request.invoiceDiscount === 'bigint';
  const note = request.note === null || typeof request.note === 'string';
  const correct =
    request.correct === undefined ||
    (isRecord(request.correct) && texts(request.correct, ['oldSaleId', 'oldDocNo']) && (request.correct.reason === null || typeof request.correct.reason === 'string'));
  const lines =
    Array.isArray(request.lines) &&
    request.lines.length > 0 &&
    request.lines.every(
      (line: unknown) =>
        isRecord(line) &&
        texts(line, ['lineId', 'itemId']) &&
        (line.unitId === null || typeof line.unitId === 'string') &&
        (line.factor === undefined || typeof line.factor === 'bigint') &&
        bigs(line, ['qty', 'unitPrice', 'discount']),
    );
  const legs = Array.isArray(request.payments) && request.payments.every((leg: unknown) => isRecord(leg) && texts(leg, ['legId', 'cashAccountId']) && bigs(leg, ['amount']));
  const shown =
    typeof summary.warehouseName === 'string' &&
    (summary.partyName === null || typeof summary.partyName === 'string') &&
    bigs(summary, ['total', 'paid']) &&
    Array.isArray(summary.lines) &&
    summary.lines.every((line: unknown) => isRecord(line) && typeof line.name === 'string' && typeof line.qty === 'string');
  return head && note && correct && lines && legs && shown ? (value as unknown as PendingSale) : null;
}

export function readSalePending(key: string): PendingSale | null {
  if (key === '') return null;
  const fromSession = (): string | null => {
    try {
      return sessionStorage.getItem(key);
    } catch { // swallow-ok: sessionStorage ممنوع (تصفّح خاصّ أو إعداد المتصفّح)؛ الطلب في الذاكرة بعده
      return null;
    }
  };
  const text = fromSession() ?? pendingMemory.get(key) ?? null;
  return text === null ? null : decodePending(text);
}

/** الطلب المعلَّق نصّاً (bigint بشكل {big}): ما تحفظه sessionStorage، والفاتورة المفتوحة في localStorage معه (فإغلاق التبويب لا يضيّعه). */
export function encodePending(pending: PendingSale): string {
  return JSON.stringify(pending, (_field, entry: unknown) => (typeof entry === 'bigint' ? { big: String(entry) } : entry));
}

/** النصّ الذي كتبه encodePending طلباً، وإلّا null (تخزين تالف أو من نسخة أخرى). */
export function decodePending(text: string): PendingSale | null {
  try {
    return asPending(JSON.parse(text, (_field, entry: unknown) => (isRecord(entry) && Object.keys(entry).length === 1 && typeof entry.big === 'string' ? BigInt(entry.big) : entry)));
  } catch { // swallow-ok: نصّ لم يكتبه encodePending (تخزين تالف)؛ لا طلب معلَّق يُستعاد منه
    return null;
  }
}
