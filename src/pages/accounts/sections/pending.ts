import { useState } from 'react';
import { IdentityError, NetworkError, NotConnectedError, RejectedError, RetryableError, ZeroRowsError } from '../../../lib/errors';
import { sendWrite, WRITERS, type WriterName, type Written } from '../../../lib/repo/register';
import { useSession } from '../../../lib/session';

// كتابات أقسام «الحسابات» التي لا تُعرف نتيجتها (العقد «الشاشات» ٤، درس 2026-11-10): الطلب بدالّته ووسائطه كما بُنيت (المرجع ومعرّفات السطر
// والاستلام فيها) يُحفظ خارج المكوّن قبل أن يخرج، بمفتاح المستخدم والمنشأة وخانة النافذة، في localStorage (كسند القبض، register/receiptPending):
// الرجوع ثمّ العودة أو إعادة التحميل أو تبويب آخر تعيد النافذة مجمَّدة به، والإعادة به وحده؛ ويُمحى عند جواب نهائي (حُفظ، أو رفض أكيد، أو لم
// يخرج). وكتابة يرفضها التخزين تبقى في ذاكرة هذا التبويب.

export interface PendingWrite {
  v: 1;
  fn: WriterName;
  args: Readonly<Record<string, unknown>>;
  /** جملة الطلب كما عُرضت حين أُرسل. */
  summary: string;
  /**
   * كتابة تتبعه حين يُحفظ أو يُسجَّل من قبل (UIF-1: رصيد «حساب جديد» السابق بعد open_account)، بمرجعها ومعرّفها: الإعادة بعد نتيجة مجهولة تعيد
   * الاثنين بالوسائط نفسها، فلا يضيع التالي بإعادة الأوّل وحده. مستوى واحد (التالي بلا تالٍ).
   */
  next?: PendingWrite;
}

const memory = new Map<string, string | null>();

export const pendingKey = (userId: string, orgId: string, slot: string): string => `accounts.sections.pending:${userId}:${orgId}:${slot}`;

export function storePending(key: string, pending: PendingWrite | null): void {
  if (key === '') return;
  const text = pending === null ? null : JSON.stringify(pending);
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

/** طلبٌ كما كتبه storePending (والتالي مستوى واحداً)، أو null لشكل لم يكتبه. */
function pendingOf(value: unknown, nested: boolean): PendingWrite | null {
  if (!isRecord(value) || value.v !== 1 || typeof value.fn !== 'string' || !(WRITERS as readonly string[]).includes(value.fn)) return null;
  if (!isRecord(value.args) || typeof value.args.p_client_ref !== 'string' || value.args.p_client_ref === '') return null;
  if (typeof value.summary !== 'string' || value.summary === '') return null;
  const pending: PendingWrite = { v: 1, fn: value.fn as WriterName, args: value.args, summary: value.summary };
  if (value.next === undefined) return pending;
  const next = nested ? null : pendingOf(value.next, true);
  return next ? { ...pending, next } : null;
}

/** الطلب المعلَّق كما كتبه storePending، أو null (لا طلب، أو نصّ تالف لم يكتبه). */
export function readPending(key: string): PendingWrite | null {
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
  } catch { // swallow-ok: نصّ لم يكتبه storePending (تخزين تالف)؛ لا طلب معلَّق يُستعاد منه
    return null;
  }
  return pendingOf(value, false);
}

/** نتيجة الإرسال: حُفظ، أو سُجّل من محاولة سابقة (ref_reused)، أو فشل ومعه ما يبقى: fresh مرجع جديد، same المحاولة كما هي، frozen مجمَّدة. */
export type WriteOutcome = { kind: 'done'; result: Written } | { kind: 'recorded' } | { kind: 'failed'; error: unknown; keep: 'fresh' | 'same' | 'frozen' };

/**
 * يرسل الطلب بعد حفظه، ويمحوه عند جواب نهائي. الرفض الأكيد (المعاملة رجعت ومعها المرجع) مرجع جديد، وref_reused سُجّل؛ وما لم يخرج أو رجع
 * لتزاحم أو هويّة أو بلا قاعدة يبقى كما كان قبل الإرسال (مجمَّداً إن كان مجمَّداً: نتيجة المحاولة الأولى ما زالت مجهولة)؛ وغيره مجمَّد.
 */
export async function runWrite(key: string, pending: PendingWrite, wasFrozen: boolean): Promise<WriteOutcome> {
  storePending(key, pending);
  try {
    const result = await sendWrite(pending.fn, pending.args);
    storePending(key, null);
    return { kind: 'done', result };
  } catch (caught) {
    if (caught instanceof RejectedError) {
      storePending(key, null);
      return caught.code === 'ref_reused' ? { kind: 'recorded' } : { kind: 'failed', error: caught, keep: 'fresh' };
    }
    if (caught instanceof NetworkError || caught instanceof RetryableError || caught instanceof IdentityError || caught instanceof NotConnectedError || caught instanceof ZeroRowsError) {
      if (!wasFrozen) storePending(key, null);
      return { kind: 'failed', error: caught, keep: wasFrozen ? 'frozen' : 'same' };
    }
    return { kind: 'failed', error: caught, keep: 'frozen' };
  }
}

/** معرّفات المحاولة: المرجع ومعرّف السطر أو القيد، ومعرّفا الاستلام وسطره (سطر «يدخل المخزن»). تبقى حتى جواب نهائي. */
export interface WriteIds {
  clientRef: string;
  id: string;
  receiptId: string;
  receiptLineId: string;
}
const newIds = (): WriteIds => ({ clientRef: crypto.randomUUID(), id: crypto.randomUUID(), receiptId: crypto.randomUUID(), receiptLineId: crypto.randomUUID() });

/** مفتاح الخانة للمستخدم والمنشأة الحاليين (فارغ قبل الجلسة: لا يُحفظ شيء). */
export function useSlotKey(slot: string): string {
  const session = useSession();
  return session.status === 'ready' ? pendingKey(session.workspace.userId, session.workspace.orgId, slot) : '';
}

/** كتابة نافذة بخانتها: المعرّفات، والطلب المجمَّد (يعود بعد الإغلاق والتحميل)، والانشغال، والفشل. */
export function useWrite(slot: string) {
  const key = useSlotKey(slot);
  const [frozen, setFrozen] = useState<PendingWrite | null>(() => readPending(key));
  const [ids, setIds] = useState<WriteIds>(newIds);
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<unknown>(null);
  const run = async (pending: PendingWrite): Promise<WriteOutcome> => {
    setBusy(true);
    setFailure(null);
    const outcome = await runWrite(key, pending, frozen !== null);
    setBusy(false);
    if (outcome.kind === 'failed') {
      setFailure(outcome.error);
      if (outcome.keep === 'fresh') {
        setIds(newIds());
        setFrozen(null);
      } else if (outcome.keep === 'frozen') setFrozen(pending);
    } else {
      setIds(newIds());
      setFrozen(null);
    }
    return outcome;
  };
  return { key, ids, frozen, busy, failure, setFailure, run };
}
