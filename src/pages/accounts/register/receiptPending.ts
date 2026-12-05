import type { Day } from '../../../domain/dates';
import type { PaymentInput, PostRef } from '../../../lib/repo/parties';

// سند القبض الذي لا تُعرف نتيجته (عقد 0042 هـ، درس 2026-11-10): الطلب بمرجعه ومعرّف قيده يُحفظ خارج المكوّن قبل أن يخرج، بمفتاح المستخدم والمنشأة
// والجهة، في localStorage (يراه كلّ تبويب في هذا المتصفّح ويبقى بعد إعادة التحميل؛ مراجعة 0042: كان sessionStorage فتبويب ثانٍ يفتح نموذجاً جديداً
// فقبضاً ثانياً بمرجع جديد)؛ فالرجوع ثمّ العودة أو إعادة التحميل أو تبويب آخر تعيد الشاشة مجمَّدة به، والإعادة به وحده. ويُمحى عند جواب نهائي (حُفظ،
// أو رفض أكيد). وكتابةٌ رفضها التخزين (تصفّح خاصّ أو ممنوع أو ممتلئ) تبقى في ذاكرة هذا التبويب، وهي أولى من التخزين ما دامت.

export interface PendingReceipt {
  v: 1;
  ref: PostRef;
  input: PaymentInput;
  /** جملة القبض كما عُرضت حين أُرسل (المبلغ والجهة والحساب). */
  summary: string;
}

/** ما رفض التخزين كتابته بمفتاحه (والمحو كتابة): يُقرأ قبل التخزين، ويُترك حين تنجح كتابة بعده. */
const memory = new Map<string, string | null>();

export const receiptPendingKey = (userId: string, orgId: string, partyId: string): string => `accounts.receipt.pending:${userId}:${orgId}:${partyId}`;

export function storeReceiptPending(key: string, pending: PendingReceipt | null): void {
  if (key === '') return;
  const text = pending === null ? null : JSON.stringify({ ...pending, input: { ...pending.input, amount: pending.input.amount.toString() } });
  try {
    if (text === null) localStorage.removeItem(key);
    else localStorage.setItem(key, text);
    memory.delete(key);
  } catch {
    // بلا localStorage (تصفّح خاصّ أو ممنوع أو ممتلئ): الذاكرة وحدها تحمي من الرجوع والعودة في هذا التبويب.
    memory.set(key, text);
  }
}

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value);
const filled = (value: unknown): value is string => typeof value === 'string' && value !== '';
const DAY = /^\d{4}-\d{2}-\d{2}$/;

/** الطلب المعلَّق كما كتبه storeReceiptPending، أو null (لا طلب، أو نصّ تالف لم يكتبه). */
export function readReceiptPending(key: string): PendingReceipt | null {
  if (key === '') return null;
  let text: string | null = null;
  if (memory.has(key)) text = memory.get(key) ?? null;
  else {
    try {
      text = localStorage.getItem(key);
    } catch { // swallow-ok: localStorage ممنوع (تصفّح خاصّ أو إعداد المتصفّح) ولم يُكتب شيء في الذاكرة؛ لا طلب معلَّق
    }
  }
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
