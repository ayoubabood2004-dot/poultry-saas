import { useRef, useState } from 'react';
import { toast } from '../../components/ui/Toast';
import { decimalText, parseDecimal, toScale } from '../../domain/decimal';
import type { Milli } from '../../domain/money';
import type { BaseUnit } from '../../domain/units';
import { NetworkError, RejectedError } from '../../lib/errors';
import { fmtDay, fmtMilli } from '../../lib/format';
import { t } from '../../lib/i18n';
import { openOutbox, OutboxError, removePending, saveRound, type EnqueueInput, type FeedOp, type OutboxOp, type Stamp } from '../../lib/outbox';
import { sendFlockFeed, type FeedSend, type FeedSent } from '../../lib/repo/hallSheet';
import { refreshRoundQueue } from '../../lib/roundUploads';
import { failureText, pendingKey, readPending, storePending, surelyUnsaved } from '../halls/GivePage';
import { feedAmount } from './roundText';

// إرسال العلف من «رصيد العلف» ليوم بعينه، مشتركاً بين بطاقة القاعة في الجولة (عقد 0036 الجزء R) ونافذة العلف في ورقة القاعة، وبمعناها نفسه: الطلب يُحفظ
// خارج المكوّن قبل أن يخرج (sessionStorage بمفتاح المستخدم والمنشأة والفوج، والذاكرة إن تعذّر؛ درس 2026-11-10)؛ والجواب الأكيد بلا صرف (surelyUnsaved)
// يمحوه ويبقي المكتوب للتعديل والإرسال التالي بمرجع جديد؛ والنتيجة المجهولة تجمّده بيومه وكميته ومادّته فلا يُرسل غيره، و«أعد المحاولة» ترسله حرفاً (لن
// يُصرف مرّتين)؛ والنجاح تنبيه بمستنده. والمفتاح مفتاح نافذة الورقة نفسه: ما جُمِّد في إحداهما يُرى ويُعاد في الأخرى.
// والمرحلة ٣ «ع» (كلمة المالك 2026-12-08: «يُكتب ويُصرف لاحقاً»): بلا اتصال، أو حين لم يخرج الطلب أكيداً (NetworkError)، يُحفظ الطلب نفسه بمعرّفاته ومرجعه
// عمليةً على الجهاز (send_flock_feed في الطابور) ويُصرف من «رصيد العلف» حين يعود الاتصال بتاريخ وصوله، ويُعرض على يوم ورقته؛ وما لم يكفِه الرصيد وقتها
// يُردّ إلى رفّ المراجعة بسببه ولا يُعاد وحده. والطلب المجمَّد (نتيجته مجهولة) لا يصير عملية أبداً: يبقى مجمَّداً و«أعد المحاولة» تعيده حرفاً، ولا يمحوه
// إلّا رفضٌ أكيد (RejectedError: الخادم يحسم المرجع أوّلاً، فالرفض يعني أنّ المحاولة الأولى لم تُصرف أو أُلغيت).
// في حزمة القاعات مع ما يستورده؛ والجولة المحفوظة تحمّل بطاقة العلف كسولةً (RoundFeed من HallsRoutes).

/** طلب الإرسال المحفوظ خارج المكوّن: ما أُرسل حرفاً، وأسماؤه للعرض. */
export interface FeedRequest extends FeedSend {
  itemName: string;
  baseUnit: BaseUnit;
}

/** طلب كما كتبه storePending، أو null. */
export const asFeedRequest = (value: unknown): FeedRequest | null => {
  if (typeof value !== 'object' || value === null) return null;
  const row = value as Record<string, unknown>;
  if (!(typeof row.clientRef === 'string' && typeof row.issueId === 'string' && typeof row.lineId === 'string' && typeof row.itemId === 'string' && typeof row.qty === 'bigint' && typeof row.forDay === 'string' && typeof row.itemName === 'string')) return null;
  return { ...(row as unknown as FeedRequest), baseUnit: row.baseUnit === 'L' || row.baseUnit === 'pc' ? row.baseUnit : 'kg' };
};

/** مفتاح الطلب المجمَّد لعلف فوج (مفتاح نافذة العلف في ورقة القاعة نفسه)، أو '' بلا هويّة. */
export const feedPendingKey = (stamp: Pick<Stamp, 'userId' | 'orgId'> | null, flockId: string): string => (stamp ? pendingKey(`${stamp.userId}:${stamp.orgId}`, `sheet-feed:${flockId}`) : '');

export const unitName = (unit: BaseUnit): string => (unit === 'L' ? t('unit.L', 'لتر') : unit === 'pc' ? t('unit.pc', 'قطعة') : t('unit.kg', 'كغم'));

export { feedAmount };

/** علف على هذا الجهاز لم يُصرف بعد (المرحلة ٣ «ع»): عملية send_flock_feed في الطابور. */
export const isFeedOp = (op: OutboxOp): op is FeedOp => op.fn === 'send_flock_feed';

/** كمية العملية بوحدة أساس مادّتها، أو صفر لنصّ لا يُقرأ (الطابور لا يقبله أصلاً). */
export const feedQty = (op: FeedOp): Milli => {
  const parsed = parseDecimal(op.payload.qty, 3);
  return parsed ? toScale(parsed, 3) : 0n;
};

/** ما على الجهاز من مادّة لكلّ القاعات («رصيد العلف» واحد للمنشأة). */
export const deviceQty = (ops: readonly FeedOp[], itemId: string): Milli => ops.reduce((sum, op) => (op.payload.itemId === itemId ? sum + feedQty(op) : sum), 0n);

/** «عندك» بعد ما على الجهاز، ولا ينزل تحت الصفر: ما يُتوقَّع أن يبقى في «رصيد العلف» حين يُصرف ما على الجهاز. */
export const afterDevice = (onHand: Milli, device: Milli): Milli => (onHand > device ? onHand - device : 0n);

/** «عندك 1,860 كغم» على بطاقة العلف، و«عندك 1,760 كغم (بعد 100 كغم على الجهاز)» حين على الجهاز من مادّتها علف لم يُصرف. */
export const onHandText = (qty: Milli, unit: BaseUnit, device: Milli = 0n): string =>
  device > 0n
    ? t('sheet.feed.on_hand_device', 'عندك {qty} {unit} (بعد {device} على الجهاز)', { qty: fmtMilli(afterDevice(qty, device)), unit: unitName(unit), device: feedAmount(device, unit) })
    : t('sheet.feed.on_hand', 'عندك {qty} {unit}', { qty: fmtMilli(qty), unit: unitName(unit) });

/** مجموع علف على الجهاز بوحداته: «150 كغم»، و«150 كغم، لتران» لوحدتين. */
export function deviceAmount(ops: readonly FeedOp[]): string {
  const units: readonly BaseUnit[] = ['kg', 'L', 'pc'];
  return units
    .map((unit) => ({ unit, qty: ops.reduce((sum, op) => (op.payload.baseUnit === unit ? sum + feedQty(op) : sum), 0n) }))
    .filter((entry) => entry.qty > 0n)
    .map((entry) => feedAmount(entry.qty, entry.unit))
    .join(t('list.separator', '، '));
}

/** سطر علف على الجهاز: «على الجهاز: 100 كغم من «علف ناهي»»، وليوم غير اليوم المعروض بيومه. */
export const deviceLine = (op: FeedOp, shownDay: string): string => {
  const values = { amount: feedAmount(feedQty(op), op.payload.baseUnit), item: op.payload.itemName };
  return op.day === shownDay ? t('sheet.feed.device_line', 'على الجهاز: {amount} من «{item}»', values) : t('sheet.feed.device_line_day', 'على الجهاز ليوم {day}: {amount} من «{item}»', { ...values, day: fmtDay(op.day) });
};

/** عملية الطابور لطلب العلف: معرّفاته ومرجعه كما هي، والكمية نصّاً بثلاث مراتب بوحدة الأساس، ويومها يوم ورقته؛ بلا نسخة ولا دمج. */
export const feedInput = (request: FeedRequest): EnqueueInput => ({
  fn: 'send_flock_feed',
  flockId: request.flockId,
  day: request.forDay,
  payload: { issueId: request.issueId, lineId: request.lineId, itemId: request.itemId, qty: decimalText(request.qty, 3), forDay: request.forDay, itemName: request.itemName, baseUnit: request.baseUnit },
  baseVersion: null,
  clientRef: request.clientRef,
});

/** يحفظ طلب العلف على هذا الجهاز (عملية بمعرّفاته ومرجعه) ويعيد عدّ الطابور في الرأس؛ ويرمي إن تعذّر الحفظ. */
export async function queueFeed(stamp: Stamp, request: FeedRequest): Promise<void> {
  const op = await saveRound(await openOutbox(), stamp, feedInput(request));
  if (op?.fn !== 'send_flock_feed') throw new OutboxError('not_queueable');
  void refreshRoundQueue(stamp).catch(() => {
    /* swallow-ok: عدّ الرأس تعذّر (IndexedDB)؛ العملية محفوظة، والعدّ التالي يحسبها */
  });
}

/** يحذف علفاً لم يخرج من الجهاز قطّ (pending وحدها): true إن حُذف، وfalse إن خرج إلى الخادم قبل الحذف. */
export async function removeQueuedFeed(stamp: Stamp, op: FeedOp): Promise<boolean> {
  const removed = await removePending(await openOutbox(), stamp, op.id);
  void refreshRoundQueue(stamp).catch(() => {
    /* swallow-ok: عدّ الرأس تعذّر (IndexedDB)؛ العدّ التالي يصحّحه */
  });
  return removed;
}

export interface FeedSendState {
  /** الطلب المجمَّد (نتيجته مجهولة)، أو null. */
  frozen: FeedRequest | null;
  busy: boolean;
  /** جملة الرفض الأكيد، أو null. */
  error: string | null;
  /**
   * يرسل الطلب (online)، أو يحفظه على هذا الجهاز بلا اتصال أو حين لم يخرج أكيداً (NetworkError): المستند المُرسَل، أو 'queued' (حُفظ على الجهاز)، أو null
   * (رُفض أكيداً أو جُمِّد أو في الطريق غيره). والطلب المجمَّد يُرسل وحده ولا يُحفظ على الجهاز أبداً.
   */
  send: (request: FeedRequest, online: boolean) => Promise<FeedSent | 'queued' | null>;
}

/**
 * إرسال العلف لفوج بمفتاحه (feedPendingKey) وهويّة الطابور؛ onSent بعد كلّ إرسال حُفظ (لتُقرأ الشاشة من جديد)، وonQueued بعد كلّ حفظ على الجهاز (ليُقرأ
 * الطابور من جديد).
 */
export function useFeedSend(key: string, stamp: Stamp | null, onSent: (sent: FeedSent) => void, onQueued: () => void): FeedSendState {
  // الطلب المجمَّد يُقرأ من مفتاحه عند الفتح وكلّما تغيّر المفتاح (هويّة تصل بعد الفتح أو فوج آخر).
  const [held, setHeld] = useState(() => ({ key, frozen: asFeedRequest(readPending(key)) }));
  if (held.key !== key) setHeld({ key, frozen: asFeedRequest(readPending(key)) });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // نقرتان قبل أن يُرسم «يُرسل» لا تخرجان طلبين بمرجعين.
  const sending = useRef(false);
  const frozen = held.key === key ? held.frozen : null;

  /** على الجهاز بمعرّفاته: تنبيه بما حُفظ ويومه، أو جملةٌ إن تعذّر (والمكتوب باقٍ). */
  const queue = async (request: FeedRequest): Promise<'queued' | null> => {
    try {
      if (!stamp) throw new OutboxError('no_identity');
      await queueFeed(stamp, request);
    } catch { // swallow-ok: الحفظ على الجهاز تعذّر (IndexedDB أو بلا هويّة)؛ جملة تحت الزرّ والمكتوب باقٍ لإرساله حين يعود الاتصال
      setError(t('sheet.feed.queue_failed', 'تعذّر الحفظ على هذا الجهاز؛ أرسله حين يعود الاتصال.'));
      return null;
    }
    toast({
      tone: 'info',
      title: t('sheet.feed.queued', 'حُفظ على الجهاز: {amount} من «{item}» ليوم {day}، ويُصرف من «رصيد العلف» حين يعود الاتصال.', {
        amount: feedAmount(request.qty, request.baseUnit),
        item: request.itemName,
        day: fmtDay(request.forDay),
      }),
    });
    onQueued();
    return 'queued';
  };

  const send = async (request: FeedRequest, online: boolean): Promise<FeedSent | 'queued' | null> => {
    if (sending.current || key === '') return null;
    // إعادة الطلب المجمَّد نفسه (بمرجعه): لا يصير عملية على الجهاز، ولا يمحوه إلّا رفضٌ أكيد.
    const retry = frozen !== null && frozen.clientRef === request.clientRef;
    sending.current = true;
    setBusy(true);
    setError(null);
    try {
      // بلا اتصال: على الجهاز مباشرةً، بلا محاولة إرسال (ولا يُحفظ طلباً مجمَّداً).
      if (!online && !retry) return await queue(request);
      storePending(key, request);
      try {
        const sent = await sendFlockFeed(request);
        storePending(key, null);
        setHeld({ key, frozen: null });
        toast({ tone: 'success', title: t('sheet.feed.sent', 'أُرسل {amount} من «{item}» ليوم {day} ({doc}).', { amount: feedAmount(sent.issue.qty, sent.issue.unit), item: sent.issue.itemName, day: fmtDay(sent.issue.forDay), doc: sent.issue.docNo }) });
        onSent(sent);
        return sent;
      } catch (failure) { // swallow-ok: الرفض الأكيد جملة تحت الزرّ (error)، والنتيجة المجهولة طلب مجمَّد بـ«أعد المحاولة» (frozen)، وما لم يخرج أكيداً على الجهاز
        if (retry) {
          // المحاولة الأولى ربّما صُرفت: الرفض الأكيد وحده يحسمها (الخادم يحسم المرجع قبل أيّ فحص)، وغيره يبقي الطلب مجمَّداً بجملته.
          if (failure instanceof RejectedError) {
            storePending(key, null);
            setHeld({ key, frozen: null });
          } else setHeld({ key, frozen: request });
          setError(surelyUnsaved(failure) ? failureText(failure) : null);
          return null;
        }
        if (failure instanceof NetworkError) {
          // لم يخرج الطلب أكيداً: يُحفظ على الجهاز بمعرّفاته نفسها، ويُصرف حين يصل.
          storePending(key, null);
          setHeld({ key, frozen: null });
          return await queue(request);
        }
        if (surelyUnsaved(failure)) {
          // جواب أكيد بلا صرف: المكتوب باقٍ، والإرسال التالي بمرجع جديد.
          storePending(key, null);
          setHeld({ key, frozen: null });
          setError(failureText(failure));
        } else {
          // لا نعرف إن صُرف: الطلب محفوظ بيومه، والإعادة وحدها ممكنة (لن يُصرف مرّتين).
          setHeld({ key, frozen: request });
          setError(null);
        }
        return null;
      }
    } finally {
      sending.current = false;
      setBusy(false);
    }
  };

  return { frozen, busy, error, send };
}
