import { Component, useId, useState, type ReactNode } from 'react';
import { Button } from '../../components/ui/Button';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { Notice } from '../../components/ui/Notice';
import { toast } from '../../components/ui/Toast';
import type { Day } from '../../domain/dates';
import { parseDecimal, toScale } from '../../domain/decimal';
import { noSubmit } from '../../lib/formKeys';
import { fmtDay, fmtMilli } from '../../lib/format';
import { t } from '../../lib/i18n';
import type { FeedOp, Stamp } from '../../lib/outbox';
import { useDirtyForm } from '../../lib/pwa/dirty';
import type { FeedItem, FeedUnit } from '../../lib/repo/flocks';
import { toBaseQty, type FeedSent } from '../../lib/repo/hallSheet';
import { failureText } from '../halls/GivePage';
import { afterDevice, deviceLine, deviceQty, feedAmount, feedPendingKey, feedQty, onHandText, removeQueuedFeed, unitName, useFeedSend } from './feedSend';

// إرسال العلف من بطاقة القاعة في الجولة (عقد 0036 الجزء R2، كلمة المالك 2026-11-24: «بطاقات أنواع العلف من المخزن بكمياتها، تضغط النوع وتكتب الكمية في
// القائمة نفسها بلا قوائم أخرى»): بطاقة لكلّ علف في «رصيد العلف» باسمه و«عندك» (آخر علف للقاعة مختار مسبقاً)، ورقائق وحداته (الكيس أوّلاً ثمّ وحدة
// الأساس) كما في الورقة، وخانة الكمية، و«أرسل {الكمية}» وتحته «من «العلف»» أو «أكثر ممّا عندك» وهو مقفول. يُرسل فوراً (send_flock_feed ليوم الجولة)، وهو
// في حزمة القاعات: الجولة تحمّله كسولةً (pages/farm/shared: RoundFeedLazy)، و«أُرسل اليوم» فوقه منها (من قراءة الجولة، يعمل بلا نت). والطلب المجهول النتيجة
// يُجمَّد بـ«أعد المحاولة» (feedSend).
// والمرحلة ٣ «ع» («يُكتب ويُصرف لاحقاً»): بلا اتصال «احفظ على الجهاز» يحفظ الطلب عمليةً في الطابور تُصرف حين يعود الاتصال (والأكثر ممّا عندك تنبيهٌ لا
// قفل: الرصيد يُعرف حين يصل)، وفوق البطاقات سطر لكلّ علف لهذه القاعة على الجهاز («على الجهاز: …») بـ«احذف من الجهاز» لما لم يخرج، و«عندك» ناقصاً ما على
// الجهاز من مادّتها لكلّ القاعات.

interface Choice {
  value: string;
  label: string;
  unit: FeedUnit | null;
}

/** وحدات الإرسال للمادّة: وحداتها (الكيس أوّلاً كما رتّبها الخادم) ثمّ وحدة الأساس. */
const unitChoices = (item: FeedItem | null): Choice[] =>
  item ? [...item.units.map((unit) => ({ value: unit.id, label: unit.name, unit })), { value: 'base', label: unitName(item.baseUnit), unit: null }] : [];

/** زرّ بسطرين: الفعل بخطّه، وتحته ما يُرسل بخطّ صغير (عرض 360). */
function TwoLines({ main, sub }: { main: string; sub: string }) {
  return (
    <span className="flex min-w-0 max-w-full flex-col items-center">
      <span className="max-w-full truncate">{main}</span>
      <span className="max-w-full truncate text-xs font-normal">{sub}</span>
    </span>
  );
}

export interface RoundFeedProps {
  flockId: string;
  /** اسم القاعة للقارئ الصوتي. */
  hall: string;
  items: readonly FeedItem[];
  lastItemId: string | null;
  /** يوم الجولة: يوم الإرسال. */
  today: Day;
  online: boolean;
  stamp: Stamp | null;
  /** علف هذا الجهاز الذي لم يُصرف بعد، لكلّ القاعات (المرحلة ٣ «ع»): «عندك» ناقصاً منه، وسطور «على الجهاز» لهذه القاعة. */
  device: readonly FeedOp[];
  /** بعد كلّ إرسال حُفظ بجوابه: الجولة تعرضه فوق قراءتها (حتى تصل قراءة بعده) وتُقرأ من جديد. */
  onSent: (sent: FeedSent) => void;
  /** بعد كلّ حفظ على الجهاز وحذف منه: الجولة تقرأ الطابور من جديد. */
  onQueued: () => void;
}

/** علامة المختار قبل اسمه (بطاقة العلف ورقيقة الوحدة) مع إطاره في round.css: اللون وحده كان 1.18:1 (مراجعة 0036). SVG هنا: الأيقونة المشتركة تفصل حزمة. */
function CheckMark() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className="round-check size-4 shrink-0 text-brand-700 dark:text-brand-200" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
      <path d="M20 6 9 17l-5-5" />
    </svg>
  );
}

/** حدّ صامت: خطأ رسم في إرسال العلف يقول ذلك ولا يُسقط الجولة. */
class Quiet extends Component<{ children: ReactNode }, { failed: boolean }> {
  override state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  override render() {
    return this.state.failed ? <p className="text-sm text-ink-muted">{t('round.feed.broken', 'تعذّر عرض إرسال العلف؛ أعد فتح الجولة.')}</p> : this.props.children;
  }
}

export default function RoundFeed(props: RoundFeedProps) {
  return (
    <Quiet>
      <RoundFeedView {...props} />
    </Quiet>
  );
}

/**
 * علف قاعةٍ على هذا الجهاز ولم يُصرف (المرحلة ٣ «ع»)، للجولة ونافذة العلف في الورقة: سطر لكلّ عملية بكميتها ومادّتها (ويومها إن لم يكن اليوم المعروض)، و«احذف
 * من الجهاز» بتأكيد يسمّيه لما لم يخرج من الجهاز قطّ (pending)؛ وما خرج (في الطريق أو مجهول الجواب) لا يُحذف: يُعاد بمرجعه فلا يُصرف مرّتين، ويُلغى من
 * الورقة بعد وصوله.
 */
export function DeviceFeed({ ops, shownDay, stamp, onRemoved }: { ops: readonly FeedOp[]; shownDay: string; stamp: Stamp | null; onRemoved: () => void }) {
  const [removing, setRemoving] = useState<{ op: FeedOp; busy: boolean } | null>(null);
  const remove = async () => {
    if (!removing || removing.busy || !stamp) return;
    const { op } = removing;
    setRemoving({ op, busy: true });
    try {
      const removed = await removeQueuedFeed(stamp, op);
      toast(
        removed
          ? { tone: 'success', title: t('sheet.feed.device_removed', 'حُذف من هذا الجهاز: {amount} من «{item}» ليوم {day}، ولم يُصرف.', { amount: feedAmount(feedQty(op), op.payload.baseUnit), item: op.payload.itemName, day: fmtDay(op.day) }) }
          : { tone: 'warning', title: t('sheet.feed.device_gone', 'خرج هذا العلف إلى الخادم قبل الحذف، فلم يُحذف؛ إن صُرف فألغِه من ورقة القاعة.') },
      );
    } catch (failure) { // swallow-ok: الحذف تعذّر (IndexedDB)؛ تنبيه بسببه، والعلف باقٍ على الجهاز كما كان
      toast({ tone: 'danger', title: t('sheet.feed.device_remove_failed', 'لم يُحذف من هذا الجهاز.'), detail: failureText(failure) });
    }
    setRemoving(null);
    onRemoved();
  };
  if (ops.length === 0 && removing === null) return null;
  return (
    <>
      {ops.length > 0 ? (
        <ul className="flex flex-col gap-1 text-sm" data-action="feed-device">
          {ops.map((op) => (
            <li key={op.id} className="flex flex-wrap items-center gap-2" data-op={op.id}>
              <span className="font-semibold text-warn-800 dark:text-warn-200">{deviceLine(op, shownDay)}</span>
              {op.state === 'pending' ? (
                stamp ? (
                  <Button size="sm" variant="ghost" onClick={() => setRemoving({ op, busy: false })} data-action="feed-device-remove">
                    {t('sheet.feed.device_remove', 'احذف من الجهاز')}
                  </Button>
                ) : null
              ) : op.state === 'held_identity' || op.state === 'held_subscription' ? (
                // ممسوك لهويّة صاحبه أو اشتراكه: يُرسل بمرجعه بعدهما (وربّما خرج قبلهما، فلا يُحذف ولا يُقال «لم يُصرف»).
                <span className="text-xs text-ink-muted" data-action="feed-device-held">
                  {op.state === 'held_identity'
                    ? t('sheet.feed.device_held', 'ينتظر دخولك من جديد: يُرسل بمرجعه بعده، ولا يُحذف من الجهاز.')
                    : t('sheet.feed.device_held_subscription', 'ينتظر تجديد الاشتراك: يُرسل بمرجعه بعده، ولا يُحذف من الجهاز.')}
                </span>
              ) : (
                <span className="text-xs text-ink-muted" data-action="feed-device-busy">
                  {t('sheet.feed.device_busy', 'خرج إلى الخادم ولم يصل جوابه بعد: يُعاد بمرجعه فلا يُصرف مرّتين، ولا يُحذف من الجهاز.')}
                </span>
              )}
            </li>
          ))}
        </ul>
      ) : null}
      {removing ? (
        <ConfirmDialog
          open
          title={t('sheet.feed.device_remove_title', 'احذف علف «{item}» من هذا الجهاز؟', { item: removing.op.payload.itemName })}
          consequence={
            <span data-action="feed-device-remove-text">
              {t('sheet.feed.device_remove_body', 'يُحذف من هذا الجهاز {amount} من «{item}» ليوم {day}، ولا يُرسل ولا يُصرف من «رصيد العلف».', {
                amount: feedAmount(feedQty(removing.op), removing.op.payload.baseUnit),
                item: removing.op.payload.itemName,
                day: fmtDay(removing.op.day),
              })}
            </span>
          }
          confirmLabel={t('sheet.feed.device_remove_go', 'احذفه من الجهاز')}
          busy={removing.busy}
          action="feed-device-remove-go"
          onConfirm={() => void remove()}
          onCancel={() => setRemoving(null)}
        />
      ) : null}
    </>
  );
}

function RoundFeedView({ flockId, hall, items, lastItemId, today, online, stamp, device, onSent, onQueued }: RoundFeedProps) {
  const id = useId();
  const feed = useFeedSend(feedPendingKey(stamp, flockId), stamp, onSent, onQueued);
  // العلف المختار باسمه: بلمسة بطاقته، أو المختار مسبقاً حين تُكتب الكمية عليه.
  const [chosen, setChosen] = useState<{ id: string; name: string } | null>(null);
  const [unitId, setUnitId] = useState<string | null>(null);
  const [value, setValue] = useState('');
  const found = chosen ? (items.find((entry) => entry.itemId === chosen.id) ?? null) : null;
  // المختار خرج من «رصيد العلف» (أُرسل كلّه أو أُرشف) والكمية مكتوبة: لا يُستبدل به علف آخر بصمت (مراجعة 0036 R1) — «أرسل» مقفول والكمية باقية
  // حتى يُختار علف. وبلا كمية: آخر علف للقاعة، وإلّا الأوّل، كما عند الفتح.
  const gone = chosen !== null && found === null && value.trim() !== '' ? chosen : null;
  const item = gone ? null : (found ?? items.find((entry) => entry.itemId === lastItemId) ?? items[0] ?? null);
  const choices = unitChoices(item);
  const choice = choices.find((entry) => entry.value === unitId) ?? choices[0] ?? null;
  const typed = value.trim() === '' ? null : parseDecimal(value, 3);
  const bad = value.trim() !== '' && (typed === null || typed.units <= 0n);
  const qty = typed && choice && typed.units > 0n ? toBaseQty(toScale(typed, 3), choice.unit) : null;
  // «عندك» ناقصاً ما على الجهاز من المادّة (المرحلة ٣ «ع»): ما يبقى حين يُصرف ما على الجهاز.
  const have = item ? afterDevice(item.onHand, deviceQty(device, item.itemId)) : 0n;
  // أكثر ممّا يأخذه إرسال واحد (أكبر مخزن علف واحد فيه المادّة): يُقال وهو يُكتب، و«أرسل» مقفول وسببه في سطره الثاني. وبلا اتصال تنبيه لا قفل: الرصيد
  // يُعرف حين يصل، وما لا يكفيه يُردّ إلى رفّ المراجعة ولا يُصرف منه شيء.
  const over = item !== null && qty !== null && qty > have;
  const ready = !feed.busy && item !== null && qty !== null && !(online && over);
  useDirtyForm(value.trim() !== '' || feed.frozen !== null || feed.busy);
  const mine = device.filter((op) => op.flockId === flockId);

  const go = async () => {
    if (!ready || !item || qty === null) return;
    const sent = value;
    const done = await feed.send({ clientRef: crypto.randomUUID(), issueId: crypto.randomUUID(), lineId: crypto.randomUUID(), flockId, itemId: item.itemId, qty, forDay: today, itemName: item.name, baseUnit: item.baseUnit }, online);
    // يُفرغ ما أُرسل (أو حُفظ على الجهاز) وحده: ما كُتب والإرسال في الطريق (الخانة مفتوحة) يبقى للإرسال التالي (مراجعة 0036 R11).
    if (done) setValue((now) => (now === sent ? '' : now));
  };

  const frozen = feed.frozen;
  const error = feed.error ? (
    <p role="alert" className="text-sm text-danger-700 dark:text-danger-300" data-action="round-feed-error">
      {feed.error}
    </p>
  ) : null;
  const onDevice = <DeviceFeed ops={mine} shownDay={today} stamp={stamp} onRemoved={onQueued} />;
  if (frozen) {
    return (
      <div className="flex flex-col gap-3" data-action="round-feed-pending">
        {onDevice}
        <Notice tone="warning" title={t('sheet.feed.pending', 'علف يوم {day} لم يُعرف مصيره: أعد المحاولة.', { day: fmtDay(frozen.forDay) })}>
          {t('sheet.feed.pending_body', '{amount} من «{item}». لن يُصرف مرّتين، ولا يُرسل علف غيره حتى يُعرف مصيره.', { amount: feedAmount(frozen.qty, frozen.baseUnit), item: frozen.itemName })}
        </Notice>
        {/* الطلب المجمَّد يُعاد ولو كان ليوم آخر (من ورقة القاعة): جوابه وحده يحسمه، وهو مسمّى بيومه؛ ولا يُحفظ على الجهاز أبداً. */}
        <Button size="lg" className="w-full" busy={feed.busy} disabled={!online} onClick={() => void feed.send(frozen, online)} data-action="round-feed-retry">
          <TwoLines
            main={t('sheet.feed.retry', 'أعد المحاولة')}
            sub={t('sheet.feed.retry_what', 'علف يوم {day}: {amount} من «{item}»', { day: fmtDay(frozen.forDay), amount: feedAmount(frozen.qty, frozen.baseUnit), item: frozen.itemName })}
          />
        </Button>
        {error}
      </div>
    );
  }
  if (items.length === 0) {
    return (
      <>
        {onDevice}
        <Notice tone="info" title={t('sheet.feed.no_items', 'لا علف في «رصيد العلف» الآن.')} />
      </>
    );
  }
  return (
    <>
      {onDevice}
      <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label={t('round.feed.items', 'علف «{hall}»', { hall })}>
        {items.map((entry) => {
          const selected = entry.itemId === item?.itemId;
          return (
            <button
              key={entry.itemId}
              type="button"
              role="radio"
              aria-checked={selected}
              onClick={() => {
                setChosen({ id: entry.itemId, name: entry.name });
                setUnitId(null);
              }}
              className={`round-pick flex min-h-11 flex-col items-start justify-center gap-0.5 rounded-xl border px-3 py-2 text-start ${selected ? 'border-line-strong bg-surface-3 shadow-card' : 'border-line bg-surface-1 hover:bg-surface-2'}`}
              data-action="round-feed-item"
              data-item={entry.itemId}
            >
              <span className="flex items-center gap-1 font-semibold">
                {selected ? <CheckMark /> : null}
                {entry.name}
              </span>
              <span className="text-xs text-ink-muted">{onHandText(entry.onHand, entry.baseUnit, deviceQty(device, entry.itemId))}</span>
            </button>
          );
        })}
      </div>
      {choices.length > 1 ? (
        <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label={t('sheet.feed.unit', 'الوحدة')}>
          {choices.map((entry) => {
            const selected = entry.value === choice?.value;
            return (
              <button
                key={entry.value}
                type="button"
                role="radio"
                aria-checked={selected}
                onClick={() => setUnitId(entry.value)}
                className={`round-pick flex min-h-11 items-center justify-center gap-1 rounded-xl border px-3 py-2 text-center font-semibold ${selected ? 'border-line-strong bg-surface-3 shadow-card' : 'border-line bg-surface-1 hover:bg-surface-2'}`}
                data-action="round-feed-unit"
              >
                {selected ? <CheckMark /> : null}
                {entry.label}
              </button>
            );
          })}
        </div>
      ) : null}
      {/* الكمية و«أرسل» نموذج واحد (0037 K): Enter في الكمية «أرسل» بقاعدة النماذج كلّها (lib/formKeys)، وزرّه المقفول لا يُرسل شيئاً. */}
      <form id={`${id}-feed`} className="flex min-w-0 flex-col gap-1" onSubmit={noSubmit} noValidate>
        <label htmlFor={`${id}-feedQty`} className="text-sm font-medium">
          {choice ? t('round.feed.qty', 'الكمية ({unit})', { unit: choice.label }) : t('round.feed.qty_bare', 'الكمية')}
        </label>
        <input
          id={`${id}-feedQty`}
          className="input tabular-nums"
          dir="ltr"
          inputMode="decimal"
          autoComplete="off"
          aria-invalid={bad || (online && over) || undefined}
          value={value}
          onChange={(event) => {
            // الكمية تُكتب على العلف المختار الظاهر، فيُثبَّت اختياره (لا يتبدّل بعدها بقراءة جديدة).
            if (!found && item) setChosen({ id: item.itemId, name: item.name });
            setValue(event.target.value);
          }}
          data-action="round-feed-qty"
        />
        {qty !== null && choice?.unit && item ? (
          <p className="text-sm text-ink-muted" data-action="round-feed-base">
            {t('sheet.feed.base', '= {qty} {unit}', { qty: fmtMilli(qty), unit: unitName(item.baseUnit) })}
          </p>
        ) : null}
        {bad ? (
          <p role="alert" className="text-sm text-danger-700 dark:text-danger-300" data-action="round-feed-bad">
            {t('round.error.bad_amount', 'اكتب كمية صحيحة بثلاث مراتب عشرية على الأكثر، مثل 1250.5.')}
          </p>
        ) : null}
        {over && item ? (
          online ? (
            <p role="alert" className="text-sm text-danger-700 dark:text-danger-300" data-action="round-feed-over">
              {t('sheet.feed.short', 'أكثر ما يُرسل من «{item}» مرّة واحدة {have}.', { item: item.name, have: feedAmount(have, item.baseUnit) })}
            </p>
          ) : (
            <p className="text-sm text-warn-800 dark:text-warn-200" data-action="round-feed-over-device">
              {t('sheet.feed.over_device', 'أكثر ممّا عندك ({have}): إن لم يكفِ «رصيد العلف» حين يصل لا يُصرف منه شيء، ويظهر في «جولات تحتاج مراجعة».', { have: feedAmount(have, item.baseUnit) })}
            </p>
          )
        ) : null}
        {gone ? (
          <p role="alert" className="text-sm text-warn-800 dark:text-warn-200" data-action="round-feed-gone">
            {t('round.feed.gone', '«{item}» لم يعد في «رصيد العلف»: اختر علفاً لترسل الكمية المكتوبة.', { item: gone.name })}
          </p>
        ) : null}
      </form>
      {online ? null : (
        <p className="text-sm text-ink-muted" data-action="round-feed-offline">
          {t('sheet.feed.offline_queue', 'بلا اتصال: يُحفظ العلف على هذا الجهاز، ويُصرف من «رصيد العلف» حين يعود الاتصال بتاريخ وصوله، ويُعرض على يومه.')}
        </p>
      )}
      <Button type="submit" form={`${id}-feed`} size="lg" className="w-full" busy={feed.busy} disabled={!ready} onClick={() => void go()} data-action="round-feed-send">
        {qty !== null && item ? (
          <TwoLines
            main={online ? t('sheet.feed.send_amount', 'أرسل {amount}', { amount: feedAmount(qty, item.baseUnit) }) : t('sheet.feed.queue_amount', 'احفظ {amount} على الجهاز', { amount: feedAmount(qty, item.baseUnit) })}
            sub={online && over ? t('sheet.feed.send_over', 'أكثر ممّا عندك: {have}', { have: feedAmount(have, item.baseUnit) }) : t('sheet.feed.send_item', 'من «{item}»', { item: item.name })}
          />
        ) : online ? (
          t('sheet.feed.send', 'أرسل')
        ) : (
          t('sheet.feed.queue', 'احفظ على الجهاز')
        )}
      </Button>
      {error}
    </>
  );
}
