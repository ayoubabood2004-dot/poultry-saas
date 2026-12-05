import type { Day } from '../../domain/dates';
import type { Fils } from '../../domain/money';
import { searchable } from '../../domain/normalize';
import { RejectedError } from '../errors';
import { call } from './core';
import { fils, flag, list, object, optStr, StatementShapeError, str, whole, type Row } from './statement';

// سجلّ العملاء (عقد 0042 §و، الشاشتان د وهـ): parties_register صفّ لكلّ جهة لها قيدٌ حتى يوم الخادم بـ«لنا» (مجموع القيود الموجبة) و«له» (مجموع السالبة
// بلا إشارة) بلا القيد المُلغى ولا قيد إلغائه، و«ما تبقى» (مجموع القيود كلّها: موجب لنا، سالب علينا)، وآخر يوم قيد؛ ومعها المجموع لكلّ الجهات المطابقة
// للبحث (لا للصفحة). الصفحات بمؤشّر يرجعه الخادم كما هو (درس 2026-11-09: لا برقم الصفّ). المال نصوص عشرية بالدينار ← فلس bigint كبقيّة القرّاء. ملف
// كسول تستورده شاشتاه مباشرةً، وindex لا يصدّره (write-guard).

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
