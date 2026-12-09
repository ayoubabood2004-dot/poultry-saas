import { CURRENCIES, MINOR_SCALE, PRICE_SCALE, PRICE_UNITS, QTY_SCALE, QTY_UNITS, RATE_SCALE, SECTIONS, type Currency, type Direction, type PriceUnit, type QtyUnit, type Section } from '../../domain/accountLines';
import type { Day } from '../../domain/dates';
import { decimalText, parseDecimal, toScale } from '../../domain/decimal';
import type { Fils } from '../../domain/money';
import { searchable } from '../../domain/normalize';
import { RejectedError } from '../errors';
import { call } from './core';
import { dinarText, parsePosted, type EntryKind } from './parties';
import { fils, flag, list, object, oneOf, optStr, parseDetail, StatementShapeError, str, whole, type EntryDetail, type Row } from './statement';

// سجلّ العملاء (عقد 0042 §و، الشاشتان د وهـ): parties_register صفّ لكلّ جهة لها قيدٌ حتى يوم الخادم بـ«لنا» (مجموع القيود الموجبة) و«له» (مجموع السالبة
// بلا إشارة) بلا القيد المُلغى ولا قيد إلغائه، و«ما تبقى» (مجموع القيود كلّها: موجب لنا، سالب علينا)، وآخر يوم قيد؛ ومعها المجموع لكلّ الجهات المطابقة
// للبحث (لا للصفحة). الصفحات بمؤشّر يرجعه الخادم كما هو (درس 2026-11-09: لا برقم الصفّ). المال نصوص عشرية بالدينار ← فلس bigint كبقيّة القرّاء. ملف
// كسول تستورده شاشاته مباشرةً (السجلّ وسند القبض وأقسام الحسابات أدناه)، وindex لا يصدّره (write-guard).

/** مؤشّر الصفحة التالية كما يرجعه الخادم ({ key, id })، ويُعاد له نفسه. */
export type RegisterCursor = Readonly<Record<string, unknown>>;

export interface RegisterRow {
  partyId: string;
  name: string;
  phone: string | null;
  isCustomer: boolean;
  isSupplier: boolean;
  /** «لنا»: مجموع القيود الموجبة (بلا الملغى وإلغائه). */
  debit: Fils;
  /** «له»: مجموع القيود السالبة بلا إشارة (بلا الملغى وإلغائه). */
  credit: Fils;
  /** «ما تبقى»: موجب لنا، سالب علينا. */
  balance: Fils;
  /** آخر يوم قيد للجهة (يوم الخادم أو قبله). */
  lastOn: Day;
}

export interface RegisterTotals {
  /** عدد الجهات المطابقة للبحث كلّها. */
  parties: number;
  debit: Fils;
  credit: Fils;
  /** مجموع الأرصدة الموجبة (لنا). */
  receivable: Fils;
  /** مجموع الأرصدة السالبة بلا إشارة (علينا). */
  payable: Fils;
}

export interface RegisterPage {
  rows: readonly RegisterRow[];
  next: RegisterCursor | null;
  totals: RegisterTotals;
}

/** مبلغ بلا إشارة (العقد: «لنا» و«له» ومجموعا الأرصدة): السالب جوابٌ بغير شكله فيُرفض، لا يُعرض بإشارة مقلوبة. */
function unsigned(row: Row, field: string): Fils {
  const value = fils(row, field);
  if (value < 0n) throw new StatementShapeError(field);
  return value;
}

function parseRow(value: unknown): RegisterRow {
  const row: Row = object(value, 'rows');
  return {
    partyId: str(row, 'party_id'),
    name: str(row, 'name'),
    phone: optStr(row, 'phone'),
    isCustomer: flag(row, 'is_customer'),
    isSupplier: flag(row, 'is_supplier'),
    debit: unsigned(row, 'debit'),
    credit: unsigned(row, 'credit'),
    balance: fils(row, 'balance'),
    lastOn: str(row, 'last_on'),
  };
}

/** جواب parties_register بشكله في العقد بالضبط: كلّ خانة إجباريّة إلّا الهاتف، و«لنا» و«له» والمجاميع بلا إشارة، والمؤشّر null في آخر صفحة. */
export function parseRegister(value: unknown): RegisterPage {
  const json = object(value, 'parties_register');
  const totals = object(json.totals, 'totals');
  return {
    rows: list(json.rows, 'rows').map(parseRow),
    next: json.next === null || json.next === undefined ? null : object(json.next, 'next'),
    totals: {
      parties: whole(totals, 'parties'),
      debit: unsigned(totals, 'debit'),
      credit: unsigned(totals, 'credit'),
      receivable: unsigned(totals, 'receivable'),
      payable: unsigned(totals, 'payable'),
    },
  };
}

export interface RegisterQuery {
  /** بالاسم (مطبَّعاً مثل private.searchable) أو بأرقام الهاتف. */
  search?: string;
  after?: RegisterCursor | null;
  /** من 1 إلى 200. */
  limit?: number;
}

export const REGISTER_PAGE = 100;

/** صفحة من سجلّ العملاء (حتى يوم الخادم). */
export async function loadRegister({ search = '', after = null, limit = REGISTER_PAGE }: RegisterQuery = {}): Promise<RegisterPage> {
  return parseRegister(await call<unknown>('parties_register', { p_search: searchable(search.trim()) || null, p_after: after, p_limit: limit }));
}

/**
 * الدالّة غير موجودة على الخادم بعد (الهجرة لم تُطبَّق): PostgREST يرفضها بـPGRST202 (لا دالّة بهذا الاسم والمعاملات في ذاكرته)، وبوستغريس بـ42883.
 * فالشاشة تقول ذلك بجملة بدل «تعذّر» يُعاد أبداً.
 */
export function isMissingFunction(error: unknown): boolean {
  return error instanceof RejectedError && (error.code === 'PGRST202' || error.code === '42883');
}

// أقسام «الحسابات» كورقة المالك (عقد 0044 «د» و«هـ»): قرّاء الأقسام والحسابات والورقة وخيارات النافذة وكشف صندوق الدولار، وكتّابها التسعة
// الجديدة والرصيد السابق بالدينار بدفتر القسم (record_opening_balance). في ملفّ «سجلّ العملاء» نفسه (وحدة صفحات الحسابات في write-guard): تستورده
// صفحات الأقسام مباشرةً وindex لا يصدّره، فيبقى في حزمة الحسابات خارج التثبيت المسبق. المال نصوص عشرية بالاتجاهين: الدينار دينار صحيح ويُقرأ فلساً، والدولار بمرتبتين ويُقرأ سنتاً،
// فكلاهما bigint بمرتبتين («الوحدة الصغرى»)؛ والكمية بالآلاف، والسعر بأربع مراتب، وسعر الصرف بمرتبتين. كلّ كتابة بمرجع الجهاز (p_client_ref)
// ومعرّفاتها مولودة في الجهاز، والشاشة تحفظ الطلب الذي لا تُعرف نتيجته بمرجعه (pages/accounts/sections/pending.ts).

const fail = (field: string): never => {
  throw new StatementShapeError(field);
};
const DAY = /^\d{4}-\d{2}-\d{2}$/u;
const day = (row: Row, field: string): Day => {
  const value = str(row, field);
  return DAY.test(value) ? value : fail(field);
};
const optDay = (row: Row, field: string): Day | null => (row[field] === null || row[field] === undefined ? null : day(row, field));
/** مبلغ نصّاً (دينار أو دولار) بالوحدة الصغرى. */
const minor = (row: Row, field: string): bigint => {
  const parsed = parseDecimal(str(row, field), MINOR_SCALE);
  return parsed ? toScale(parsed, MINOR_SCALE) : fail(field);
};
const optMinor = (row: Row, field: string): bigint | null => (row[field] === null || row[field] === undefined ? null : minor(row, field));
/** رقم عشري من الجواب (نصّاً أو عدداً: الكمية والسعر من jsonb) بمراتب حتى scale. */
const scaled = (row: Row, field: string, scale: number): bigint => {
  const value = row[field];
  const text = typeof value === 'string' ? value : typeof value === 'number' && Number.isFinite(value) ? JSON.stringify(value) : null;
  const parsed = text === null ? null : parseDecimal(text, scale);
  return parsed ? toScale(parsed, scale) : fail(field);
};
const optScaled = (row: Row, field: string, scale: number): bigint | null => (row[field] === null || row[field] === undefined ? null : scaled(row, field, scale));
/** غير سالب («لنا» و«له» ومجاميعهما في العقد، والكيلو الباقي): السالب جواب بغير شكله؛ والمبلغ بلا إشارة unsigned أعلاه (سجلّ العملاء). */
const nonNegative = (value: bigint, field: string): bigint => (value >= 0n ? value : fail(field));
const optUnsigned = (row: Row, field: string): bigint | null => (row[field] === null || row[field] === undefined ? null : unsigned(row, field));
/** رقم موجب بمراتبه أو null (كمية السطر وسعره ومبلغه وسعر الصرف). */
const optPositive = (row: Row, field: string, scale: number): bigint | null => {
  const value = optScaled(row, field, scale);
  return value === null || value > 0n ? value : fail(field);
};
/** عدد صحيح بإشارته (رصيد بيض الوجبة قد يكون سالباً). */
const signedInt = (row: Row, field: string): number => {
  const value = row[field];
  return typeof value === 'number' && Number.isSafeInteger(value) ? value : fail(field);
};
const currencyOf = (row: Row, field = 'currency'): Currency => oneOf(row, field, CURRENCIES);
const sectionOf = (row: Row, field: string): Section => oneOf(row, field, SECTIONS);
const currencies = (row: Row, field: string): Currency[] => {
  const values = list(row[field], field).map((value) => (typeof value === 'string' && (CURRENCIES as readonly string[]).includes(value) ? (value as Currency) : fail(field)));
  return values.length ? values : fail(field);
};
const named = (value: unknown, field: string): { id: string; name: string } => {
  const row = object(value, field);
  return { id: str(row, 'id'), name: str(row, 'name') };
};

// ─── القرّاء ─────────────────────────────────────────────────────────────────────────────────────────────────

export interface Totals {
  /** «لنا عندهم»: مجموع الأرصدة الموجبة. */
  owedToUs: bigint;
  /** «لهم علينا»: مجموع السالبة بلا إشارة. */
  owedByUs: bigint;
  /** الصافي. */
  balance: bigint;
}
export type CurrencyTotals = Readonly<Record<Currency, Totals | null>>;

const totalsOf = (value: unknown, field: string): Totals | null => {
  if (value === null || value === undefined) return null;
  const row = object(value, field);
  return { owedToUs: unsigned(row, 'owed_to_us'), owedByUs: unsigned(row, 'owed_by_us'), balance: minor(row, 'balance') };
};
const currencyTotals = (value: unknown): CurrencyTotals => {
  const row = object(value, 'totals');
  return { IQD: totalsOf(row.IQD, 'IQD'), USD: totalsOf(row.USD, 'USD') };
};

export interface SectionCard {
  code: Section;
  bookId: string;
  bookName: string;
  inScope: boolean;
  archived: boolean;
  currencies: readonly Currency[];
  /** عدد الحسابات المسجَّلة في القسم. */
  accounts: number;
  /** السطور الباقية الحيّة (بيعٌ يُسعَّر لاحقاً). */
  pending: number;
  totals: CurrencyTotals;
}

export function parseSectionCard(value: unknown): SectionCard {
  const row = object(value, 'section');
  return {
    code: sectionOf(row, 'code'),
    bookId: str(row, 'book_id'),
    bookName: str(row, 'book_name'),
    inScope: flag(row, 'in_scope'),
    archived: flag(row, 'archived'),
    currencies: currencies(row, 'currencies'),
    accounts: whole(row, 'accounts'),
    pending: whole(row, 'pending'),
    totals: currencyTotals(row.totals),
  };
}

export interface FxBox {
  id: string;
  name: string;
  /** رصيد صندوق الدولار بالسنت. */
  balance: bigint;
}
const fxBoxOf = (value: unknown): FxBox | null => {
  if (value === null || value === undefined) return null;
  const row = object(value, 'fx_box');
  return { id: str(row, 'id'), name: str(row, 'name'), balance: minor(row, 'balance') };
};

export interface SectionsOverview {
  today: Day;
  /** الخمسة بترتيبها. */
  sections: readonly SectionCard[];
  fxBox: FxBox | null;
}

export function parseSectionsOverview(value: unknown): SectionsOverview {
  const json = object(value, 'account_sections');
  const sections = list(json.sections, 'sections').map(parseSectionCard);
  if (sections.map((section) => section.code).join() !== SECTIONS.join()) fail('sections');
  return { today: day(json, 'today'), sections, fxBox: fxBoxOf(json.fx_box) };
}

/** شريط «الأقسام» أوّل «الحسابات»: الخمسة بعدد حساباتها ومجاميع كلّ عملة، وصندوق الدولار. */
export async function loadSectionsOverview(): Promise<SectionsOverview> {
  return parseSectionsOverview(await call<unknown>('account_sections'));
}

export interface AccountRow {
  partyId: string;
  name: string;
  phone: string | null;
  archived: boolean;
  currency: Currency;
  /** موجب «لنا»، وسالب «له»، بالوحدة الصغرى لعملة الحساب. */
  balance: bigint;
  lastOn: Day | null;
  lines: number;
  pending: number;
  /** للدولار: مجموع ما له سعر صرف بالدينار (فلس)، وإلّا null. */
  converted: bigint | null;
  /** قيود الدولار بلا سعر صرف. */
  unrated: number;
}

export interface SectionAccounts {
  /** يوم الخادم: تاريخ الرصيد السابق في «حساب جديد» وحدّه (لا ساعة الجهاز، UIF-5). */
  today: Day;
  section: SectionCard;
  accounts: readonly AccountRow[];
  totals: CurrencyTotals;
}

export function parseSectionAccounts(value: unknown): SectionAccounts {
  const json = object(value, 'section_accounts');
  return {
    today: day(json, 'today'),
    section: parseSectionCard(json.section),
    accounts: list(json.accounts, 'accounts').map((item) => {
      const row = object(item, 'accounts');
      return {
        partyId: str(row, 'party_id'),
        name: str(row, 'name'),
        phone: optStr(row, 'phone'),
        archived: flag(row, 'archived'),
        currency: currencyOf(row),
        balance: minor(row, 'balance'),
        lastOn: optDay(row, 'last_on'),
        lines: whole(row, 'lines'),
        pending: whole(row, 'pending'),
        converted: optMinor(row, 'converted'),
        unrated: whole(row, 'unrated'),
      };
    }),
    totals: currencyTotals(json.totals),
  };
}

/** حسابات القسم بترتيب الاسم، والبحث بالاسم المطبَّع أو أرقام الهاتف كسجلّ العملاء (الفارغ = الكلّ). */
export async function loadSectionAccounts(section: Section, search: string): Promise<SectionAccounts> {
  return parseSectionAccounts(await call<unknown>('section_accounts', { p_section: section, p_search: searchable(search.trim()) || null }));
}

export interface LineHall {
  flockId: string;
  hallId: string;
  hallName: string;
  eggs: number;
}

export interface SheetLine {
  id: string;
  direction: Direction;
  /** بالآلاف (البيض والأفراخ والأكياس أعداد صحيحة × 1000)، أو null لسطر المبلغ (الأدوية). */
  qty: bigint | null;
  qtyUnit: QtyUnit | null;
  /** بأربع مراتب، أو null للباقي ولسطر المبلغ. */
  price: bigint | null;
  priceUnit: PriceUnit | null;
  /** بالوحدة الصغرى، أو null للباقي. */
  amount: bigint | null;
  rate: bigint | null;
  converted: bigint | null;
  item: { id: string; name: string; baseUnit: string } | null;
  store: boolean;
  receipt: { id: string; docNo: string | null; status: string; warehouseName: string | null; stockValue: bigint | null } | null;
  halls: readonly LineHall[];
  note: string | null;
  onDate: Day;
  pricedOn: Day | null;
  /** يوم قيد التسعير كما يكتبه price_account_line (account_price_on) للباقي الحيّ، وإلّا null. */
  priceOn: Day | null;
  version: number;
  canVoid: boolean;
  canPrice: boolean;
  voidBlock: 'flock_closed' | 'period_locked' | null;
}

export interface SheetTransfer {
  id: string;
  docNo: string;
  /** from: هذا الحساب المصدر («له»)، وto: المستلم («لنا»). */
  side: 'from' | 'to';
  other: { partyId: string; name: string; section: Section };
  note: string | null;
  status: 'live' | 'void';
}

export interface SheetVoucher {
  entryId: string;
  docNo: string | null;
  box: { id: string; name: string } | null;
}

export type RowKind = EntryKind | 'line';
const ROW_KINDS: readonly RowKind[] = ['invoice', 'bill', 'purchase', 'payment', 'payout', 'opening', 'offset', 'adjustment', 'forgiveness', 'return', 'supplier_return', 'line'];

export interface SheetRow {
  n: number;
  key: string;
  onDate: Day;
  source: 'entry' | 'line';
  entryId: string | null;
  kind: RowKind;
  docKind: string | null;
  docId: string | null;
  docNo: string | null;
  /** «لنا» و«له» بالوحدة الصغرى؛ وكلاهما null لصفّ الباقي. */
  debit: bigint | null;
  credit: bigint | null;
  /** الرصيد الجاري بعد الصفّ (من الخادم). */
  balance: bigint;
  pending: boolean;
  status: 'live' | 'void' | 'reversal';
  reverses: string | null;
  reversed: boolean;
  reason: string | null;
  rate: bigint | null;
  converted: bigint | null;
  line: SheetLine | null;
  transfer: SheetTransfer | null;
  voucher: SheetVoucher | null;
  detail: EntryDetail | null;
}

export interface SheetSummary {
  debit: bigint;
  credit: bigint;
  balance: bigint;
  pending: number;
  pendingQty: { egg: number; chick: number; kg: bigint; bag: number };
  converted: bigint | null;
  unrated: number;
  openingExists: boolean;
}

export interface AccountSheet {
  party: { id: string; name: string; phone: string | null; archived: boolean };
  section: { code: Section; bookId: string; bookName: string; currencies: readonly Currency[] };
  currency: Currency;
  registered: boolean;
  today: Day;
  from: Day | null;
  summary: SheetSummary;
  broughtForward: bigint | null;
  rows: readonly SheetRow[];
}

const VOID_BLOCKS = ['flock_closed', 'period_locked'] as const;

function sheetLine(value: unknown): SheetLine {
  const row = object(value, 'line');
  const direction = row.direction;
  if (direction !== 1 && direction !== -1) fail('direction');
  const item = row.item === null || row.item === undefined ? null : object(row.item, 'item');
  const receipt = row.receipt === null || row.receipt === undefined ? null : object(row.receipt, 'receipt');
  const canPrice = flag(row, 'can_price');
  // ما يُسعَّر يحمل يوم قيده من الخادم (account_price_on): بلاه جوابٌ بغير شكله، لا يومٌ يخمّنه الجهاز.
  const priceOn = optDay(row, 'price_on');
  if (canPrice && priceOn === null) fail('price_on');
  return {
    id: str(row, 'id'),
    direction: direction as Direction,
    qty: optPositive(row, 'qty', QTY_SCALE),
    qtyUnit: row.qty_unit === null || row.qty_unit === undefined ? null : oneOf(row, 'qty_unit', QTY_UNITS),
    price: optPositive(row, 'price', PRICE_SCALE),
    priceUnit: row.price_unit === null || row.price_unit === undefined ? null : oneOf(row, 'price_unit', PRICE_UNITS),
    amount: optPositive(row, 'amount', MINOR_SCALE),
    rate: optPositive(row, 'rate', RATE_SCALE),
    converted: optScaled(row, 'converted', MINOR_SCALE),
    item: item ? { id: str(item, 'id'), name: str(item, 'name'), baseUnit: str(item, 'base_unit') } : null,
    store: flag(row, 'store'),
    receipt: receipt
      ? { id: str(receipt, 'id'), docNo: optStr(receipt, 'doc_no'), status: str(receipt, 'status'), warehouseName: optStr(receipt, 'warehouse_name'), stockValue: optScaled(receipt, 'stock_value', MINOR_SCALE) }
      : null,
    halls: list(row.halls, 'halls').map((entry) => {
      const hall = object(entry, 'halls');
      return { flockId: str(hall, 'flock_id'), hallId: str(hall, 'hall_id'), hallName: str(hall, 'hall_name'), eggs: whole(hall, 'eggs') };
    }),
    note: optStr(row, 'note'),
    onDate: day(row, 'on_date'),
    pricedOn: optDay(row, 'priced_on'),
    priceOn,
    version: whole(row, 'version'),
    canVoid: flag(row, 'can_void'),
    canPrice,
    voidBlock: row.void_block === null || row.void_block === undefined ? null : oneOf(row, 'void_block', VOID_BLOCKS),
  };
}

function sheetRow(value: unknown): SheetRow {
  const row = object(value, 'rows');
  const transfer = row.transfer === null || row.transfer === undefined ? null : object(row.transfer, 'transfer');
  const voucher = row.voucher === null || row.voucher === undefined ? null : object(row.voucher, 'voucher');
  const other = transfer ? object(transfer.other, 'other') : null;
  return {
    n: whole(row, 'n'),
    key: str(row, 'key'),
    onDate: day(row, 'on_date'),
    source: oneOf(row, 'source', ['entry', 'line'] as const),
    entryId: optStr(row, 'entry_id'),
    kind: oneOf(row, 'kind', ROW_KINDS),
    docKind: optStr(row, 'doc_kind'),
    docId: optStr(row, 'doc_id'),
    docNo: optStr(row, 'doc_no'),
    debit: optUnsigned(row, 'debit'),
    credit: optUnsigned(row, 'credit'),
    balance: minor(row, 'balance'),
    pending: flag(row, 'pending'),
    status: oneOf(row, 'status', ['live', 'void', 'reversal'] as const),
    reverses: optStr(row, 'reverses'),
    reversed: flag(row, 'reversed'),
    reason: optStr(row, 'reason'),
    rate: optPositive(row, 'rate', RATE_SCALE),
    converted: optMinor(row, 'converted'),
    line: row.line === null || row.line === undefined ? null : sheetLine(row.line),
    transfer:
      transfer && other
        ? {
            id: str(transfer, 'id'),
            docNo: str(transfer, 'doc_no'),
            side: oneOf(transfer, 'side', ['from', 'to'] as const),
            other: { partyId: str(other, 'party_id'), name: str(other, 'name'), section: sectionOf(other, 'section') },
            note: optStr(transfer, 'note'),
            status: oneOf(transfer, 'status', ['live', 'void'] as const),
          }
        : null,
    voucher: voucher
      ? { entryId: str(voucher, 'entry_id'), docNo: optStr(voucher, 'doc_no'), box: voucher.box === null || voucher.box === undefined ? null : named(voucher.box, 'box') }
      : null,
    detail: parseDetail(row.detail),
  };
}

export function parseAccountSheet(value: unknown): AccountSheet {
  const json = object(value, 'account_sheet');
  const party = object(json.party, 'party');
  const section = object(json.section, 'section');
  const summary = object(json.summary, 'summary');
  const pendingQty = object(summary.pending_qty, 'pending_qty');
  return {
    party: { id: str(party, 'id'), name: str(party, 'name'), phone: optStr(party, 'phone'), archived: flag(party, 'archived') },
    section: { code: sectionOf(section, 'code'), bookId: str(section, 'book_id'), bookName: str(section, 'book_name'), currencies: currencies(section, 'currencies') },
    currency: currencyOf(json),
    registered: flag(json, 'registered'),
    today: day(json, 'today'),
    from: optDay(json, 'from'),
    summary: {
      debit: unsigned(summary, 'debit'),
      credit: unsigned(summary, 'credit'),
      balance: minor(summary, 'balance'),
      pending: whole(summary, 'pending'),
      pendingQty: { egg: whole(pendingQty, 'egg'), chick: whole(pendingQty, 'chick'), kg: nonNegative(scaled(pendingQty, 'kg', QTY_SCALE), 'kg'), bag: whole(pendingQty, 'bag') },
      converted: optMinor(summary, 'converted'),
      unrated: whole(summary, 'unrated'),
      openingExists: flag(summary, 'opening_exists'),
    },
    broughtForward: optMinor(json, 'brought_forward'),
    rows: list(json.rows, 'rows').map(sheetRow),
  };
}

/** ورقة الحساب (الجهة في القسم) من from (null = من البداية). */
export async function loadAccountSheet(partyId: string, section: Section, from: Day | null): Promise<AccountSheet> {
  return parseAccountSheet(await call<unknown>('account_sheet', { p_party: partyId, p_section: section, p_from: from }));
}

export interface FormFlock {
  flockId: string;
  hallId: string;
  hallName: string;
  siteName: string;
  placedOn: Day;
  /** رصيد بيض الوجبة الآن (قد يكون سالباً). */
  eggsBalance: number;
}
export interface FormItem {
  id: string;
  name: string;
  kind: string;
  baseUnit: string;
  /** تدخل المخزن من سطر الحساب (العلف بوحدة الكيلو). */
  storeOk: boolean;
}
export interface FormWarehouse {
  id: string;
  name: string;
  kind: string;
}
export interface FormOptions {
  section: Section;
  on: Day;
  currencies: readonly Currency[];
  flocks: readonly FormFlock[];
  items: readonly FormItem[];
  warehouses: readonly FormWarehouse[];
  fxBox: FxBox | null;
  hallsRequired: boolean;
}

export function parseFormOptions(value: unknown): FormOptions {
  const json = object(value, 'account_form_options');
  return {
    section: sectionOf(json, 'section'),
    on: day(json, 'on'),
    currencies: currencies(json, 'currencies'),
    flocks: list(json.flocks, 'flocks').map((entry) => {
      const row = object(entry, 'flocks');
      return { flockId: str(row, 'flock_id'), hallId: str(row, 'hall_id'), hallName: str(row, 'hall_name'), siteName: str(row, 'site_name'), placedOn: day(row, 'placed_on'), eggsBalance: signedInt(row, 'eggs_balance') };
    }),
    items: list(json.items, 'items').map((entry) => {
      const row = object(entry, 'items');
      return { id: str(row, 'id'), name: str(row, 'name'), kind: str(row, 'kind'), baseUnit: str(row, 'base_unit'), storeOk: flag(row, 'store_ok') };
    }),
    warehouses: list(json.warehouses, 'warehouses').map((entry) => {
      const row = object(entry, 'warehouses');
      return { id: str(row, 'id'), name: str(row, 'name'), kind: str(row, 'kind') };
    }),
    fxBox: fxBoxOf(json.fx_box),
    hallsRequired: flag(json, 'halls_required'),
  };
}

/** خيارات نافذة «سطر جديد» ليوم السطر: الوجبات (قسما البيض)، والموادّ، والمخازن، وصندوق الدولار. */
export async function loadFormOptions(section: Section, on: Day): Promise<FormOptions> {
  return parseFormOptions(await call<unknown>('account_form_options', { p_section: section, p_on: on }));
}

export interface FxMove {
  moveId: string;
  onDate: Day;
  kind: 'party_payment' | 'party_payout';
  /** موجب داخل، وسالب خارج، بالسنت. */
  amount: bigint;
  balance: bigint;
  entry: { id: string; docNo: string | null; kind: string; partyId: string; partyName: string; section: Section };
  reverses: string | null;
}
export interface FxStatement {
  /** null: لا صندوق دولار في المنشأة بعد (يُنشأ مع أوّل قبض أو دفع بالدولار)، والكشف حينها أصفار بلا حركات. */
  box: { id: string; name: string } | null;
  from: Day;
  to: Day;
  opening: bigint;
  rows: readonly FxMove[];
  closing: bigint;
}

export function parseFxStatement(value: unknown): FxStatement {
  const json = object(value, 'fx_box_statement');
  const box = json.box === null || json.box === undefined ? null : named(json.box, 'box');
  if (box === null && (list(json.rows, 'rows').length || minor(json, 'opening') !== 0n || minor(json, 'closing') !== 0n)) fail('box');
  return {
    box,
    from: day(json, 'from'),
    to: day(json, 'to'),
    opening: minor(json, 'opening'),
    rows: list(json.rows, 'rows').map((entry) => {
      const row = object(entry, 'rows');
      const doc = object(row.entry, 'entry');
      return {
        moveId: str(row, 'move_id'),
        onDate: day(row, 'on_date'),
        kind: oneOf(row, 'kind', ['party_payment', 'party_payout'] as const),
        amount: minor(row, 'amount'),
        balance: minor(row, 'balance'),
        entry: { id: str(doc, 'id'), docNo: optStr(doc, 'doc_no'), kind: str(doc, 'kind'), partyId: str(doc, 'party_id'), partyName: str(doc, 'party_name'), section: sectionOf(doc, 'section') },
        reverses: optStr(row, 'reverses'),
      };
    }),
    closing: minor(json, 'closing'),
  };
}

/** كشف «صندوق الدولار» للمدّة. */
export async function loadFxStatement(from: Day, to: Day): Promise<FxStatement> {
  return parseFxStatement(await call<unknown>('fx_box_statement', { p_from: from, p_to: to }));
}

// ─── الكتّاب ───────────────────────────────────────────────────────────────────────────────────────────────────

/**
 * الدوالّ التي تكتبها صفحات الأقسام بمرجعٍ يُحفظ خارج المكوّن: التسع الجديدة، والرصيد السابق بالدينار بدفتر القسم. والقبض والدفع بالدينار وإلغاؤهما
 * وإلغاء الرصيد السابق بالدينار بنوافذ الحسابات القائمة (PaymentDialog وVoidDialog بدوالّ parties.ts).
 */
export const WRITERS = [
  'open_account',
  'record_account_line',
  'price_account_line',
  'void_account_line',
  'record_account_transfer',
  'void_account_transfer',
  'record_fx_payment',
  'record_fx_opening',
  'void_fx_entry',
  'record_opening_balance',
] as const;
export type WriterName = (typeof WRITERS)[number];

/** ما يحتاجه الجهاز من جواب الكتابة: حالتها، ورقم المستند إن كان، ورصيد الحساب بعدها إن قاله الخادم. */
export interface Written {
  status: string;
  docNo: string | null;
  balance: bigint | null;
}

export function parseWritten(fn: WriterName, value: unknown): Written {
  if (fn === 'record_opening_balance') {
    const posted = parsePosted(value);
    return { status: 'posted', docNo: posted.docNo, balance: null };
  }
  const json = object(value, fn);
  const doc = json.transfer ?? json.entry;
  return { status: str(json, 'status'), docNo: doc === null || doc === undefined ? null : optStr(object(doc, 'doc'), 'doc_no'), balance: optMinor(json, 'balance') };
}

/**
 * النداء باسم ثابت لكلّ دالّة (write-guard: اسم الدالّة يُقرأ، ومرجع الجهاز ظاهر في الوسائط)؛ والوسائط كما بنتها دوالّ البناء أدناه أو كما حُفظت
 * مع طلبٍ لم تُعرف نتيجته، فالإعادة بها حرفاً (المرجع والمعرّفات فيها).
 */
function invoke(fn: WriterName, args: Readonly<Record<string, unknown>>): Promise<unknown> {
  const ref = args.p_client_ref;
  switch (fn) {
    case 'open_account':
      return call<unknown>('open_account', { ...args, p_client_ref: ref });
    case 'record_account_line':
      return call<unknown>('record_account_line', { ...args, p_client_ref: ref });
    case 'price_account_line':
      return call<unknown>('price_account_line', { ...args, p_client_ref: ref });
    case 'void_account_line':
      return call<unknown>('void_account_line', { ...args, p_client_ref: ref });
    case 'record_account_transfer':
      return call<unknown>('record_account_transfer', { ...args, p_client_ref: ref });
    case 'void_account_transfer':
      return call<unknown>('void_account_transfer', { ...args, p_client_ref: ref });
    case 'record_fx_payment':
      return call<unknown>('record_fx_payment', { ...args, p_client_ref: ref });
    case 'record_fx_opening':
      return call<unknown>('record_fx_opening', { ...args, p_client_ref: ref });
    case 'void_fx_entry':
      return call<unknown>('void_fx_entry', { ...args, p_client_ref: ref });
    case 'record_opening_balance':
      return call<unknown>('record_opening_balance', { ...args, p_client_ref: ref });
  }
}

/** يرسل كتابة بوسائطها كما بُنيت (الإعادة بالوسائط نفسها حرفاً). */
export async function sendWrite(fn: WriterName, args: Readonly<Record<string, unknown>>): Promise<Written> {
  return parseWritten(fn, await invoke(fn, args));
}

/** رقم عشري للشبكة بلا أصفار زائدة: (12500, 3) ← «12.5»، و(3600000, 3) ← «3600». */
export function plainDecimal(units: bigint, scale: number): string {
  const text = decimalText(units, scale);
  return scale === 0 ? text : text.replace(/\.?0+$/u, '');
}

/** المبلغ للإرسال بعملته: الدينار صحيحاً (يرمي على الكسر، كدفاتر الدينار)، والدولار بمرتبتين. */
export const amountText = (amount: bigint, currency: Currency): string => (currency === 'IQD' ? dinarText(amount) : plainDecimal(amount, MINOR_SCALE));

export interface LineIds {
  id: string;
  receiptId: string | null;
  receiptLineId: string | null;
}

export interface NewLine {
  party: string;
  section: Section;
  direction: Direction;
  onDate: Day;
  qty: bigint | null;
  qtyUnit: QtyUnit | null;
  price: bigint | null;
  amount: bigint | null;
  currency: Currency;
  rate: bigint | null;
  item: string | null;
  store: boolean;
  warehouse: string | null;
  /** البيض من كلّ وجبة، أو null لقسم بلا قاعات (أو بلا وجبة). */
  halls: readonly { flock: string; eggs: number }[] | null;
  note: string | null;
}

export function lineArgs(clientRef: string, ids: LineIds, line: NewLine): Record<string, unknown> {
  return {
    p_client_ref: clientRef,
    p_id: ids.id,
    p_party: line.party,
    p_section: line.section,
    p_direction: line.direction,
    p_on_date: line.onDate,
    p_qty: line.qty === null ? null : plainDecimal(line.qty, QTY_SCALE),
    p_qty_unit: line.qtyUnit,
    p_price: line.price === null ? null : plainDecimal(line.price, PRICE_SCALE),
    p_amount: line.amount === null ? null : amountText(line.amount, line.currency),
    p_rate: line.rate === null ? null : plainDecimal(line.rate, RATE_SCALE),
    p_item: line.item,
    p_store: line.store,
    p_warehouse: line.store ? line.warehouse : null,
    p_halls: line.halls === null || line.halls.length === 0 ? null : line.halls.map((hall) => ({ flock: hall.flock, eggs: hall.eggs })),
    p_note: line.note,
    p_receipt_id: line.store ? ids.receiptId : null,
    p_receipt_line_id: line.store ? ids.receiptLineId : null,
    // العملة التي تعرضها الورقة شرطٌ على الخادم (currency_changed): لا يصير مبلغٌ كُتب بالدينار دولاراً إن فُتح الحساب بالدولار من جهاز آخر.
    p_currency: line.currency,
  };
}

export const openAccountArgs = (clientRef: string, party: string, section: Section, currency: Currency): Record<string, unknown> => ({ p_client_ref: clientRef, p_party: party, p_section: section, p_currency: currency });

export const priceArgs = (clientRef: string, lineId: string, version: number, price: bigint, rate: bigint | null): Record<string, unknown> => ({
  p_client_ref: clientRef,
  p_line: lineId,
  p_expected_version: version,
  p_price: plainDecimal(price, PRICE_SCALE),
  p_rate: rate === null ? null : plainDecimal(rate, RATE_SCALE),
});

export const voidLineArgs = (clientRef: string, lineId: string, reason: string): Record<string, unknown> => ({ p_client_ref: clientRef, p_line: lineId, p_reason: reason });

export interface NewTransfer {
  id: string;
  fromParty: string;
  fromSection: Section;
  toParty: string;
  toSection: Section;
  /** موجب بالوحدة الصغرى لعملة الحسابين. */
  amount: bigint;
  currency: Currency;
  onDate: Day;
  note: string | null;
}

export const transferArgs = (clientRef: string, transfer: NewTransfer): Record<string, unknown> => ({
  p_client_ref: clientRef,
  p_id: transfer.id,
  p_from_party: transfer.fromParty,
  p_from_section: transfer.fromSection,
  p_to_party: transfer.toParty,
  p_to_section: transfer.toSection,
  p_amount: amountText(transfer.amount, transfer.currency),
  p_on_date: transfer.onDate,
  p_note: transfer.note,
  p_currency: transfer.currency,
});

export const voidTransferArgs = (clientRef: string, id: string, reason: string): Record<string, unknown> => ({ p_client_ref: clientRef, p_id: id, p_reason: reason });

/** قبض بالدولار (-1: الجهة دفعت لنا، «له») أو دفع لها (1: «لنا»)، بالسنت. */
export const fxPaymentArgs = (clientRef: string, payment: { id: string; party: string; section: Section; direction: Direction; amount: bigint; onDate: Day; rate: bigint | null }): Record<string, unknown> => ({
  p_client_ref: clientRef,
  p_id: payment.id,
  p_party: payment.party,
  p_section: payment.section,
  p_direction: payment.direction,
  p_amount: plainDecimal(payment.amount, MINOR_SCALE),
  p_on_date: payment.onDate,
  p_rate: payment.rate === null ? null : plainDecimal(payment.rate, RATE_SCALE),
});

/** رصيد سابق بالدولار موقَّعاً: موجب «لنا» وسالب «له». */
export const fxOpeningArgs = (clientRef: string, opening: { id: string; party: string; section: Section; amount: bigint; onDate: Day }): Record<string, unknown> => ({
  p_client_ref: clientRef,
  p_id: opening.id,
  p_party: opening.party,
  p_section: opening.section,
  p_amount: plainDecimal(opening.amount, MINOR_SCALE),
  p_on_date: opening.onDate,
});

export const voidFxArgs = (clientRef: string, entryId: string, reason: string): Record<string, unknown> => ({ p_client_ref: clientRef, p_entry: entryId, p_reason: reason });

/** رصيد سابق بالدينار موقَّعاً (`record_opening_balance`). */
export const cashOpeningArgs = (clientRef: string, opening: { id: string; party: string; bookId: string; amount: bigint; onDate: Day }): Record<string, unknown> => ({
  p_id: opening.id,
  p_party: opening.party,
  p_book: opening.bookId,
  p_amount: dinarText(opening.amount),
  p_on_date: opening.onDate,
  p_client_ref: clientRef,
});
