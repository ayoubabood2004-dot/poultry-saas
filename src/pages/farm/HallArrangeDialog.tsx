import { ChevronDown, ChevronUp, GripVertical } from 'lucide-react';
import { useCallback, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { Button } from '../../components/ui/Button';
import { Dialog } from '../../components/ui/Dialog';
import { LoadFailed } from '../../components/ui/LoadFailed';
import { Notice } from '../../components/ui/Notice';
import { toast } from '../../components/ui/Toast';
import { indexAt, moveItem, reconcile, sameOrder } from '../../domain/arrange';
import { describeError, RejectedError } from '../../lib/errors';
import { fmtInt } from '../../lib/format';
import { t } from '../../lib/i18n';
import { loadSiteHallOrder, setHallOrder, type OrderHall } from '../../lib/repo/hallAdmin';
import { useLoad } from '../../lib/useLoad';
import { surelyUnsaved } from '../halls/GivePage';
import { hallLabel } from './shared';

// «رتّب القاعات» (0041، كلمة المالك 2026-12-03: «خليلي قابلية الترتيب بالقاعات سهل»، عقد docs/plans/0041/contract-0041.md): قاعات الحقل كلّها
// بترتيب الخادم (site_hall_order)، والقاعة تُسحب بمقبضها بالإصبع أو الفأرة إلى مكانها، أو تُقدَّم وتُؤخَّر بسهمين (لوحة المفاتيح والقارئ الصوتيّ)، ثمّ
// «احفظ الترتيب»: set_hall_order بشرط القائمة التي عُرضت، فيسري على جدول الحقل والجولة وصفحة القاعة والتقرير اليوميّ. وorder_changed (رتّبها غيرك أو
// أُضيفت قاعة أو حُذفت) يقرأ الحقل من جديد ويُبقي ترتيبك لما بقي وما أُضيف في آخره، ويقوله؛ والنتيجة المجهولة تُعاد بالطلب نفسه حرفاً (الخادم يقبل
// الترتيب نفسه مرّة ثانية بلا كتابة)، والقائمة ثابتة حتى تُعرف. على نمط «رتّب» المخزن (inventory/ArrangeDialog) بلا استيراد منه: حزمة القاعات وحدها؛ والسهمان
// بأيقونتَي ChevronUp وChevronDown لا ArrowUp وArrowDown: تلك تشترك فيها حزم المعمل والمخزن والقاعات فتنفصل حزمةً باسمها تدخل التثبيت المسبق (درس 2026-11-10).

/** رفوض تعني أنّ قاعات الحقل تغيّرت بعد العرض: يُقرأ الحقل من جديد ويبقى ترتيبك. */
const CHANGED: ReadonlySet<string> = new Set(['order_changed', 'hall_not_found', 'halls_required', 'duplicate_hall']);

export interface HallArrangeDialogProps {
  /** الحقل كما في الصفحة (الاسم للعنوان قبل القراءة). */
  site: { id: string; name: string };
  onClose: () => void;
  /** حُفظ الترتيب: أغلق النافذة واقرأ الصفحة من جديد. */
  onSaved: () => void;
  /** أُغلقت النافذة ونتيجة الحفظ لا تُعرف (ربّما حُفظ): اقرأ الصفحة من جديد. */
  onStale?: () => void;
}

/** الطلب كما أُرسل: الإعادة بعد نتيجة لا تُعرف ترسله حرفاً. */
interface Sent {
  ids: readonly string[];
  basis: readonly string[];
}

export function HallArrangeDialog({ site, onClose, onSaved, onStale }: HallArrangeDialogProps) {
  const load = useCallback(() => loadSiteHallOrder(site.id), [site.id]);
  const state = useLoad(load, site.id);
  /** ترتيبك والقائمة التي بُني عليها (ما رآه الخادم في آخر قراءة)، وأسماء كلّ قاعة قُرئت. */
  const [arranged, setArranged] = useState<{ ids: string[]; basis: string[]; read: unknown } | null>(null);
  const [names, setNames] = useState<ReadonlyMap<string, OrderHall>>(new Map());
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const [unknown, setUnknown] = useState<Sent | null>(null);
  const [dragging, setDragging] = useState<string | null>(null);
  const listRef = useRef<HTMLOListElement | null>(null);

  // كلّ قراءة جديدة: الأولى تبدأ الترتيب بها، وما بعدها (بعد رفض) تُبقي ترتيبك لما بقي. ضبط حالة من حالة أثناء الرسم بشرط يتوقّف.
  if (state.data !== null && arranged?.read !== state.data) {
    const fresh = state.data.halls.map((hall) => hall.id);
    setArranged({ ids: arranged ? reconcile(arranged.ids, fresh) : fresh, basis: fresh, read: state.data });
    setNames(new Map([...names, ...state.data.halls.map((hall) => [hall.id, hall] as const)]));
  }
  const ids = unknown ? [...unknown.ids] : (arranged?.ids ?? []);
  const dirty = arranged !== null && !sameOrder(arranged.ids, arranged.basis);
  const allowed = state.data?.canArrange ?? true;
  // أثناء الحفظ والقراءة، وحين لا تُعرف نتيجة الحفظ (الإعادة بالطلب نفسه)، لا يتحرّك شيء.
  const locked = busy || state.loading || unknown !== null || !allowed;

  /** القاعة بمعرّفها إلى مكان: من الترتيب الحاليّ لا من رسم سابق (حركتا إصبع متتاليتان قبل الرسم لا تنقلان غيرها). */
  const moveTo = (id: string, to: number) => {
    if (locked) return;
    setFailure(null);
    setArranged((current) => {
      if (!current) return current;
      const from = current.ids.indexOf(id);
      return from < 0 || from === to ? current : { ...current, ids: moveItem(current.ids, from, to) };
    });
  };

  // السحب: المقبض يمسك الإصبع (setPointerCapture)، وكلّ حركة تضع القاعة حيث يقع الإصبع بين صفوف القائمة كما هي على الشاشة.
  const startDrag = (event: ReactPointerEvent<HTMLButtonElement>, id: string) => {
    if (locked) return;
    event.preventDefault();
    event.currentTarget.setPointerCapture?.(event.pointerId);
    setDragging(id);
  };
  const dragMove = (event: ReactPointerEvent<HTMLButtonElement>) => {
    const list = listRef.current;
    if (dragging === null || !list) return;
    moveTo(dragging, indexAt(Array.from(list.children, (row) => row.getBoundingClientRect()), event.clientY));
  };
  const endDrag = () => setDragging(null);

  const save = async () => {
    const request: Sent | null = unknown ?? (arranged && dirty ? { ids: arranged.ids, basis: arranged.basis } : null);
    if (!request || busy || state.loading || (state.error && unknown === null)) return;
    setBusy(true);
    setFailure(null);
    try {
      await setHallOrder(site.id, request.ids, request.basis);
      setUnknown(null);
      toast({ tone: 'success', title: t('hall.arrange.saved', 'حُفظ ترتيب قاعات «{site}»: بهذا الترتيب تظهر في جدول الحقل والجولة وصفحة القاعة والتقرير اليوميّ.', { site: state.data?.siteName ?? site.name }) });
      onSaved();
    } catch (problem) {
      if (problem instanceof RejectedError && CHANGED.has(problem.code)) {
        setUnknown(null);
        setFailure(problem.hint ?? t('hall.arrange.changed', 'تغيّرت قاعات الحقل من جهاز آخر: قُرئت من جديد وبقي ترتيبك، فراجعه ثمّ احفظ.'));
        state.retry();
      } else if (problem instanceof RejectedError) {
        setUnknown(null);
        setFailure(problem.hint ?? describeError(problem, 'write').title);
      } else if (surelyUnsaved(problem) && unknown === null) {
        // لم يصل الطلب (الشبكة أو الجلسة): لم يُحفظ شيء، وترتيبك باقٍ يُحفظ حين تعود.
        const { title: what, detail } = describeError(problem, 'write');
        setFailure(detail ? `${what}. ${detail}` : what);
      } else if (unknown !== null && surelyUnsaved(problem)) {
        // إعادة لم تكتمل لا تقول شيئاً عن الأولى: نتيجتها ما زالت لا تُعرف بطلبها نفسه (درس «احذف القاعة» H 1).
        setFailure(t('hall.arrange.still_unknown', 'لم تكتمل هذه المحاولة، فنتيجة الحفظ الأوّل ما زالت لا تُعرف. أعد المحاولة بعد قليل.'));
      } else {
        // لا نعرف إن حُفظ: «أعد المحاولة» ترسل الطلب نفسه حرفاً (الخادم يقبل الترتيب نفسه مرّة ثانية)، والقائمة ثابتة حتى تُعرف.
        setUnknown(request);
        setFailure(t('hall.arrange.unknown', 'لا نعرف إن حُفظ الترتيب: أعد المحاولة، ولن يتغيّر شيء غير ترتيب القاعات.'));
      }
    } finally {
      setBusy(false);
    }
  };

  const close = () => {
    if (unknown) onStale?.();
    onClose();
  };
  const title = state.data?.siteName ?? site.name;
  return (
    <Dialog
      open
      onClose={close}
      dirty={dirty || unknown !== null}
      locked={busy}
      title={t('hall.arrange.title', 'رتّب قاعات «{site}»', { site: title })}
      footer={
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button variant="secondary" onClick={close} disabled={busy} data-action="hall-arrange-cancel">
            {t('arrange.cancel', 'تراجع')}
          </Button>
          {allowed ? (
            <Button onClick={() => void save()} busy={busy} disabled={busy || state.loading || Boolean(state.error && unknown === null) || (!dirty && unknown === null)} data-action={unknown ? 'hall-arrange-retry' : 'hall-arrange-save'}>
              {unknown ? t('arrange.retry', 'أعد المحاولة') : t('arrange.save', 'احفظ الترتيب')}
            </Button>
          ) : null}
        </div>
      }
    >
      <div className="flex flex-col gap-3" data-action="hall-arrange-dialog" data-site={site.id}>
        <p className="text-sm text-ink-muted">
          {t('hall.arrange.hint', 'اسحب القاعة من مقبضها إلى مكانها، أو قدّمها وأخّرها بالسهمين، ثمّ «احفظ الترتيب». بهذا الترتيب تظهر في جدول الحقل والجولة وصفحة القاعة والتقرير اليوميّ.')}
        </p>
        {!allowed ? <Notice tone="info" title={t('hall.arrange.forbidden', 'ترتيب القاعات لمن يدير الحقل.')} /> : null}
        {/* وفشل القراءة من جديد (بعد order_changed) يُقال، والحفظ معطّل حتى تُقرأ القاعات: الحفظ على قائمة قديمة يُرفض ثانية. */}
        {state.error ? <LoadFailed what={t('hall.arrange.what', 'قاعات الحقل')} error={state.error} onRetry={state.retry} /> : null}
        {failure ? (
          <div data-action="hall-arrange-problem">
            <Notice tone={unknown ? 'warning' : 'danger'} title={failure} />
          </div>
        ) : null}
        {!arranged ? (
          !state.error ? (
            <p role="status" className="text-sm text-ink-muted">
              {t('page.loading', 'جارٍ الفتح…')}
            </p>
          ) : null
        ) : ids.length === 0 ? (
          <p className="text-sm text-ink-muted" data-action="hall-arrange-empty">
            {t('hall.arrange.empty', 'لا قاعات في هذا الحقل.')}
          </p>
        ) : (
          <ol ref={listRef} className="flex flex-col gap-2" data-action="hall-arrange-list">
            {ids.map((id, index) => {
              const name = hallLabel(names.get(id)?.name ?? '');
              const held = dragging === id;
              return (
                <li
                  key={id}
                  className={`flex items-center gap-2 rounded-2xl border bg-surface-1 p-1 ${held ? 'border-line-strong shadow-soft' : 'border-line'}`}
                  data-action="hall-arrange-row"
                  data-id={id}
                >
                  <button
                    type="button"
                    className="inline-flex size-11 shrink-0 items-center justify-center rounded-xl text-ink-muted hover:bg-surface-2 disabled:opacity-50"
                    // بلا صنف جديد (CSS الإقلاع محفوظ بالتثبيت المسبق): touch-action بالسطر نفسه، فالإصبع يسحب ولا يمرّر الصفحة.
                    style={{ touchAction: 'none', cursor: held ? 'grabbing' : 'grab' }}
                    aria-label={t('hall.arrange.drag', 'اسحب «{name}»', { name })}
                    disabled={locked}
                    onPointerDown={(event) => startDrag(event, id)}
                    onPointerMove={dragMove}
                    onPointerUp={endDrag}
                    onPointerCancel={endDrag}
                    data-action="hall-arrange-handle"
                  >
                    <GripVertical aria-hidden="true" className="size-5" />
                  </button>
                  <span className="shrink-0 px-2 text-center text-sm text-ink-muted tabular-nums" aria-hidden="true">
                    {fmtInt(index + 1)}
                  </span>
                  <span className="min-w-0 flex-1 font-medium" data-action="hall-arrange-name">
                    {name}
                  </span>
                  <Button
                    size="sm"
                    variant="ghost"
                    icon={<ChevronUp aria-hidden="true" className="size-5" />}
                    aria-label={t('hall.arrange.up', 'قدّم «{name}»', { name })}
                    disabled={locked || index === 0}
                    onClick={() => moveTo(id, index - 1)}
                    data-action="hall-arrange-up"
                    data-id={id}
                  />
                  <Button
                    size="sm"
                    variant="ghost"
                    icon={<ChevronDown aria-hidden="true" className="size-5" />}
                    aria-label={t('hall.arrange.down', 'أخّر «{name}»', { name })}
                    disabled={locked || index === ids.length - 1}
                    onClick={() => moveTo(id, index + 1)}
                    data-action="hall-arrange-down"
                    data-id={id}
                  />
                </li>
              );
            })}
          </ol>
        )}
      </div>
    </Dialog>
  );
}
