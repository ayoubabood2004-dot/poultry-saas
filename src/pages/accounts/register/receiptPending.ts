import type { Day } from '../../../domain/dates';
import type { PaymentInput, PostRef } from '../../../lib/repo/parties';

// سند القبض الذي لا تُعرف نتيجته (عقد 0042 هـ، درس 2026-11-10): الطلب بمرجعه ومعرّف قيده يُحفظ خارج المكوّن قبل أن يخرج، بمفتاح المستخدم والمنشأة
// والجهة، في sessionStorage (يبقى بعد إعادة التحميل في التبويب نفسه) وفي الذاكرة إن تعذّر؛ فالرجوع ثمّ العودة (أو إعادة التحميل) تعيد الشاشة مجمَّدة
// به، والإعادة به وحده (لا قبض ثانٍ بمرجع جديد). ويُمحى عند جواب نهائي (حُفظ، أو رفض أكيد).

export interface PendingReceipt {
  v: 1;
  ref: PostRef;
  input: PaymentInput;
  /** جملة القبض كما عُرضت حين أُرسل (المبلغ والجهة والحساب). */
  summary: string;
}

const memory = new Map<string, string>();

export const receiptPendingKey = (userId: string, orgId: string, partyId: string): string => `accounts.receipt.pending:${userId}:${orgId}:${partyId}`;

export function storeReceiptPending(key: string, pending: PendingReceipt | null): void {
  if (key === '') return;
  const text = pending === null ? null : JSON.stringify({ ...pending, input: { ...pending.input, amount: pending.input.amount.toString() } });
  if (text === null) memory.delete(key);
  else memory.set(key, text);
  try {
    if (text === null) sessionStorage.removeItem(key);
    else sessionStorage.setItem(key, text);
  } catch {
    // بلا sessionStorage (تصفّح خاصّ أو ممنوع): الذاكرة وحدها تحمي من الرجوع والعودة.
  }
}

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value);
const filled = (value: unknown): value is string => typeof value === 'string' && value !== '';
const DAY = /^\d{4}-\d{2}-\d{2}$/;

/** الطلب المعلَّق كما كتبه storeReceiptPending، أو null (لا طلب، أو نصّ تالف لم يكتبه). */
export function readReceiptPending(key: string): PendingReceipt | null {
  if (key === '') return null;
  let text: string | null = null;
  try {
    text = sessionStorage.getItem(key);
  } catch { // swallow-ok: sessionStorage ممنوع (تصفّح خاصّ أو إعداد المتصفّح)؛ الطلب في الذاكرة بعده
  }
  text = text ?? memory.get(key) ?? null;
  if (text === null) return null;
  let value: unknown;
  try {
    value = JSON.parse(text);
  } catch { // swallow-ok: نصّ لم يكتبه storeReceiptPending (تخزين تالف)؛ لا طلب معلَّق يُستعاد منه
    return null;
  }
  if (!isRecord(value) || value.v !== 1 || !isRecord(value.ref) || !isRecord(value.input) || !filled(value.summary)) return null;
  const { ref, input } = value;
  if (!filled(ref.id) || !filled(ref.clientRef)) return null;
  if (!filled(input.partyId) || !filled(input.bookId) || !filled(input.accountId) || !filled(input.onDate) || !DAY.test(input.onDate)) return null;
  if (typeof input.amount !== 'string' || !/^[1-9]\d*$/.test(input.amount)) return null;
  return {
    v: 1,
    ref: { id: ref.id, clientRef: ref.clientRef },
    input: { partyId: input.partyId, bookId: input.bookId, amount: BigInt(input.amount), accountId: input.accountId, onDate: input.onDate as Day },
    summary: value.summary,
  };
}
