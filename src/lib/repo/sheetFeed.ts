import type { Day } from '../../domain/dates';
import { decimalText, parseDecimal, toScale } from '../../domain/decimal';
import type { Milli } from '../../domain/money';
import type { BaseUnit } from '../../domain/units';

// سلك ورقة القاعة الذي يحتاجه ناقل الطابور (المرحلة ٣ «ع»: العلف بلا نت): معاملات send_flock_feed ومحلّل مستنده، ومعاملات hall_sheet، وأدوات
// المحلّل الصارم التي يقرأ بها hallSheet الورقة أيضاً (فالشكل واحد والخطأ واحد: HallSheetShapeError). هنا لا في hallSheet لأنّ الناقل (repo/flocks)
// يرسل العلف ويعيد قراءة الورقة بها: استيراده hallSheet، ولو كسولاً، فصله حزمةً لحاله تُذكر في جدول ما يُحمَّل مع صفحات القاعات في حزمة الإقلاع،
// وميزانية «ع» في الإقلاع صفر. وهذا الملف يستورده repo/flocks وhallSheet ثابتاً، فيقع في حزمة flocks التي تحمّلها صفحات الورقة أصلاً.

export class HallSheetShapeError extends Error {
  constructor(readonly field: string) {
    super(`hall_sheet_shape:${field}`);
    this.name = 'HallSheetShapeError';
  }
}

export type Row = Record<string, unknown>;

export const record = (value: unknown, field: string): Row => {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) throw new HallSheetShapeError(field);
  return value as Row;
};
export const str = (row: Row, field: string): string => {
  const value = row[field];
  if (typeof value !== 'string' || value === '') throw new HallSheetShapeError(field);
  return value;
};
const DAY = /^\d{4}-\d{2}-\d{2}$/u;
export const day = (row: Row, field: string): Day => {
  const value = str(row, field);
  if (!DAY.test(value)) throw new HallSheetShapeError(field);
  return value;
};
export const oneOf = <T extends string>(row: Row, field: string, allowed: readonly T[]): T => {
  if (!allowed.includes(row[field] as T)) throw new HallSheetShapeError(field);
  return row[field] as T;
};
/** رقم عشري من السلك: أرقام غربية بنقطة عشرية بلا فواصل ولا مسافات، بمراتبه حتى scale ← عدد صحيح بوحدة 10⁻ˢ. */
const WIRE_DECIMAL = /^-?[0-9]+(?:\.[0-9]+)?$/u;
export const optScaled = (row: Row, field: string, scale: number): bigint | null => {
  if (row[field] === null) return null;
  const text = str(row, field);
  const value = WIRE_DECIMAL.test(text) ? parseDecimal(text, scale) : null;
  if (value === null) throw new HallSheetShapeError(field);
  return toScale(value, scale);
};
export const scaled = (row: Row, field: string, scale: number): bigint => {
  const value = optScaled(row, field, scale);
  if (value === null) throw new HallSheetShapeError(field);
  return value;
};

export const UNITS: readonly BaseUnit[] = ['kg', 'L', 'pc'];

/**
 * معاملات hall_sheet لفوج: قراءة الورقة (hallSheet.loadHallSheet) وقراءتها من جديد بعد علفٍ صُرف من الطابور (ناقل repo/flocks) بها وحدها، فتقع
 * القراءتان على نسخة الجهاز نفسها.
 */
export const hallSheetArgs = (flockId: string): { p_flock: string } => ({ p_flock: flockId });

// ─── إرسال العلف من «رصيد العلف» ليوم بعينه (B3) ─────────────────────────────────────────────────────────────────────

/** طلب إرسال علف كما يُرسل حرفاً: المعرّفات والمرجع مرّة للطلب، والإعادة بها نفسها لا تصرف مرّتين. */
export interface FeedSend {
  clientRef: string;
  issueId: string;
  lineId: string;
  flockId: string;
  itemId: string;
  /** بوحدة أساس المادّة، بالآلاف. */
  qty: Milli;
  forDay: Day;
}

export interface FeedSent {
  issue: { id: string; docNo: string; itemId: string; itemName: string; qty: Milli; unit: BaseUnit; issuedOn: Day; forDay: Day };
  /** علف يوم الإرسال في القاعة بالكيلو بعده، أو null: لا كتلة لسطوره كلّها (قطع بلا وزن قطعة، أو لتر بلا كثافة: hall_feed_kg فارغ). */
  day: { on: Day; feedKg: Milli | null };
}

export function parseFeedSent(value: unknown): FeedSent {
  const json = record(value, 'send_flock_feed');
  if (json.status !== 'saved') throw new HallSheetShapeError('status');
  const issue = record(json.issue, 'issue');
  const dayRow = record(json.day, 'day');
  return {
    issue: {
      id: str(issue, 'id'),
      docNo: str(issue, 'doc_no'),
      itemId: str(issue, 'item_id'),
      itemName: str(issue, 'item_name'),
      qty: scaled(issue, 'qty', 3),
      unit: oneOf(issue, 'unit', UNITS),
      issuedOn: day(issue, 'issued_on'),
      forDay: day(issue, 'for_day'),
    },
    day: { on: day(dayRow, 'on'), feedKg: optScaled(dayRow, 'feed_kg', 3) },
  };
}

/**
 * معاملات send_flock_feed لطلب: الإرسال المباشر (hallSheet.sendFlockFeed) وناقل الطابور (العلف بلا نت، المرحلة ٣ «ع»: repo/flocks) يرسلانها من هنا
 * وحده، فيصل الخادمَ الطلبُ نفسه حرفاً من الطريقين.
 */
export function feedArgs(request: FeedSend): Record<string, string> {
  return {
    p_client_ref: request.clientRef,
    p_issue_id: request.issueId,
    p_line_id: request.lineId,
    p_flock: request.flockId,
    p_item: request.itemId,
    p_qty: decimalText(request.qty, 3),
    p_for_day: request.forDay,
  };
}
