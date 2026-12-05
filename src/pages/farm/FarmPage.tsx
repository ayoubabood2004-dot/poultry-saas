import { ArrowDownUp, ClipboardList, Plus } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { PageHeader } from '../../components/PageHeader';
import { Button } from '../../components/ui/Button';
import { DataTable, Num, type Column } from '../../components/ui/DataTable';
import { LoadFailed } from '../../components/ui/LoadFailed';
import { Notice } from '../../components/ui/Notice';
import { localDay } from '../../domain/dates';
import type { FlockKind } from '../../domain/flocks';
import { can } from '../../domain/permissions';
import { describeError, NotConnectedError } from '../../lib/errors';
import { columnDecimals, fmtDay, fmtInt, fmtQtyCell, fmtScaledCell } from '../../lib/format';
import { t, Trans } from '../../lib/i18n';
import type { FlockSummary, HallView, SiteView } from '../../lib/repo/flocks';
import { roundQueueStore } from '../../lib/roundUploads';
import { useSession } from '../../lib/session';
import { useStore } from '../../lib/store';
import { useQueue } from './deviceQueue';
import { BUTTON_LINK_CLASS, givePath, LINK_CLASS } from './feed';
import {
  DeleteHallDialogLazy as DeleteHallDialog,
  FlockEditDialogLazy as FlockEditDialog,
  HallArrangeDialogLazy as HallArrangeDialog,
  HallDialogLazy as HallDialog,
  OpenFlockDialogLazy as OpenFlockDialog,
} from './flockEditLazy';
import { EggPart } from './eggsText';
import { deathsIn, eggsBalanceNow, soFar } from './roundText';
import { RowMenu, type RowMenuItem } from './RowMenu';
import { farmPath, farmTitle, fmtPct, hallLabel, hallPath, TodayChip, useOverview, useStamp } from './shared';

// شاشة الحقل (FOUNDATION ٧٨٢ و٨١٦): زرّ الجولة اليومية أوّل شي، وتحته الحقول ← القاعات ← الفوج بأرقامه المهمّة. المدير يضيف قاعة
// ويفتح فوجاً (open_flock: فتح وتسكين بالعدد بخطوة وحدة، بلا كلفة أفراخ بالنسخة الأولى)، والكل يشوف ضمن نطاقه.
// وكلمة الزبون 2026-11-15 («قاعة 5: غلطت بتاريخ التسكين ولا أستطيع تعديله»): «عدّل القاعة» للاسم والسعة، و«عدّل الفوج» لفوجها القائم
// (التاريخ والعدد والعمر والسلالة، أو حذفه إن فُتح غلطاً).
// وكلمة المالك 2026-11-16 («طريقة الدخول الها واضحة… نسوي الجدول اكبر واوضح وبي تفاصيل مكتوبة بخط اكبر شوية»): الجدول بحجمه الكبير،
// واسم القاعة رابط ظاهر لصفحتها، والصفّ كلّه يفتحها (والقاعة الفارغة أيضاً)، و«جولة اليوم» مكتوبة لكلّ قاعة مع نافق اليوم.
// وكلمة الزبون 2026-11-26 («هذن القاعات أريد أحذف منهم… سوّيت تجريبيات»، عقد 0037): «احذف» لكلّ قاعة يديرها المستخدم بفوج أو بلا فوج (بدل «أرشف» للفارغة
// وحدها)، ونافذتها من حزمة القاعات تقول ما سيُحذف قبل الحذف.
// وكلمة المالك 2026-12-03 («خليلي قابلية الترتيب بالقاعات سهل وحسنلي شكل الواجهة حتى يصير احلى وارتب»، عقد 0041): القاعات بترتيب الخادم كما تصل (ترتيب
// المستخدم، وما لم يُرتَّب بأرقام الأسماء و«ة» و«ه» حرف واحد)، و«رتّب القاعات» بجانب «أضف قاعة» لمن يدير الحقل وفيه قاعتان فأكثر؛ ورأس كلّ حقل بسطر
// خلاصة بالأرقام، و«اصرف» وحده زرّاً في الصفّ والأفعال النادرة في «المزيد» (⋯) فلا يتمرّر الجدول أفقيّاً على الحاسوب المحمول، وصفّ مجموع لحقل فيه
// قاعتان بفوج فأكثر. وجدول حقول البيض بحشوة أضيق (DataTable tight، مراجعة 0041): عمودا البيض مكان «معامل التحويل» جعلاه يحتاج 1,083 بكسلاً فيتمرّر
// أفقيّاً 23 بكسلاً على 1366 و40 على 1349 والشريط الجانبيّ مفتوح؛ المقيس في Chromium بعدها: يحتاج 995 فلا يتمرّر (يفضل 65 و48)، واللحم كما كان (969).
// وعقد 0042 «ج» (كلمة المالك 2026-12-05): إنتاج اليوم والرصيد الآن بالكارتون والطبقة، عمود لكلٍّ والوحدة في رأسه (أربعة مكان «بيض اليوم»؛ والرأس
// بسطرين في ورقة القاعة وحدها، لا في هذه الحزمة المحفوظة)، فالحشوة px-2 (وبـpx-3 يتمرّر)؛ المقيس في Chromium على 1366 (مكانه 1,045): 956 بأسماء
// العيّنة، و1,016 بـ«قاعه سيد صفاء» (أطول أسماء الزبون)، واسمٌ أطول منه («قاعه سيد صفاء الكبيرة»: 1,063) يتمرّر 18 بكسلاً.

type Editing =
  | { kind: 'add'; site: SiteView }
  | { kind: 'edit'; site: SiteView; hall: HallView }
  | { kind: 'open'; hall: HallView }
  | { kind: 'delete'; hall: HallView }
  | { kind: 'flock'; hall: HallView; flock: FlockSummary }
  | { kind: 'arrange'; site: SiteView };

/** أرقام الحقل لسطر الخلاصة وصفّ المجموع، من القاعات كما وصلت. */
interface SiteSums {
  /** قاعات فيها فوج (قائم أو قيد التجهيز). */
  flocks: number;
  live: number;
  /** null: لم يُسجَّل نافق اليوم لأيّ قاعة. */
  deadToday: number | null;
  losses: number;
  feed: bigint;
  /** أفواج قائمة (لها جولة)، وما سُجّلت جولته اليوم منها. */
  active: number;
  done: number;
}

const bold = { b: (chunk: ReactNode) => <span className="font-semibold text-ink">{chunk}</span> };

/**
 * آخر قراءة للحقول تبقى على الشاشة أثناء القراءة من جديد (مراجعة 0041): بعد حفظ نافذة تُقرأ الصفحة، وكانت الحقول تختفي حتى تصل القراءة فيسقط التركيز
 * إلى الصفحة (النافذة تعيده إلى زرّها حين تُغلق، والزرّ اختفى). بمفتاح المستخدم والمنشأة، فلا تظهر قراءة غيرهما (على نمط useKept في ملفّ المادّة).
 */
function useKept<T>(data: T | null, key: string): T | null {
  const [kept, setKept] = useState<{ key: string; data: T } | null>(null);
  if (data !== null && (kept === null || kept.key !== key || kept.data !== data)) setKept({ key, data });
  return data ?? (kept !== null && kept.key === key ? kept.data : null);
}

/** صفّ المجموع لحقل فيه قاعتان بفوج فأكثر (الحيّ ونافق اليوم والهلاكات والعلف). */
const withTotals = (sums: SiteSums): boolean => sums.flocks >= 2;

export default function FarmPage({ kind }: { kind: FlockKind }) {
  const session = useSession();
  const stamp = useStamp();
  // زرّ الجولة لمن يحفظ يوم الفوج بس (عامل القاعة والمدير والمالك)، مثل شاشة الفوج والرئيسية.
  const canRound = session.status === 'ready' && can(session.workspace.role, 'flock_day.save');
  // «اصرف» لكلّ قاعة فيها فوج قائم لمن يصرف من المخزن (0019): يفتح صفحة الإضافة لفوجها (0026، لها ولقاعات أخرى معها).
  const canIssue = session.status === 'ready' && can(session.workspace.role, 'issue.post');
  const state = useOverview(stamp);
  const data = useKept(state.data, stamp ? `${stamp.userId} ${stamp.orgId}` : '');
  // جولة اليوم بهلاكاته (مراجعة 0036 R6): المسجّلة في الخادم، أو على هذا الجهاز ولم تُرفع؛ لا صفّ اليوم وحده (بيض البيّاض وحده كان «سُجّلت»).
  const uploads = useStore(roundQueueStore).seq;
  const queue = useQueue(stamp, uploads);
  const navigate = useNavigate();
  const [editing, setEditing] = useState<Editing | null>(null);
  const base = farmPath(kind);
  // القاعات بترتيب الخادم كما تصل (0041): ترتيب المستخدم، وما لم يُرتَّب بأرقام الأسماء. لا ترتيب في الشاشة: الجولة والتقرير وصفحة القاعة بالترتيب نفسه.
  const sites = (data?.overview.sites ?? []).filter((site) => site.kind === kind);
  const today = data?.overview.today ?? localDay();
  const roundDone = (flock: FlockSummary) => deathsIn(flock, today, queue.pending);
  /**
   * نافق اليوم للفوج: المسجّل في الخادم وما على هذا الجهاز ولم يُرفع (soFar، كالجولة وكعلامة «سُجّلت»)، أو null حين لم يُسجَّل شيء (مراجعة 0041: الخليّة
   * والخلاصة والمجموع كانت من الخادم وحده، والجولة نفسها «سُجّلت» بما على الجهاز).
   */
  const deadToday = (flock: FlockSummary): number | null => {
    const day = soFar(flock.today, queue.pending.filter((op) => op.flockId === flock.id && op.day === today));
    return flock.today?.dead != null || day.deadEntered ? day.dead : null;
  };
  const done = () => {
    setEditing(null);
    state.retry();
  };
  /** إنتاج اليوم بالبيض: المسجّل في الخادم وما على هذا الجهاز ولم يُرفع (soFar، كنافق اليوم)، أو null: لم يُسجَّل. */
  const eggsToday = (flock: FlockSummary): number | null => soFar(flock.today, queue.pending.filter((op) => op.flockId === flock.id && op.day === today)).eggsTotal;
  /** عمودا بيضٍ (كارتون | طبقة) والوحدة في رأس كلٍّ (كـ«العلف (كغم)»)، وما لا يكمل طبقة تحت الطبقات؛ والفارغ «—». */
  const eggColumns = (key: string, cartons: string, trays: string, eggsOf: (flock: FlockSummary) => number | null): Column<HallView>[] =>
    (['cartons', 'trays'] as const).map((part) => ({
      key: `${key}_${part}`,
      header: part === 'cartons' ? cartons : trays,
      kind: 'number' as const,
      headWrap: true,
      cell: (hall: HallView) => {
        const eggs = hall.flock ? eggsOf(hall.flock) : null;
        return eggs === null ? '—' : <EggPart eggs={eggs} part={part} />;
      },
    }));

  const sumsOf = (site: SiteView): SiteSums => {
    const sums: SiteSums = { flocks: 0, live: 0, deadToday: null, losses: 0, feed: 0n, active: 0, done: 0 };
    for (const { flock } of site.halls) {
      if (!flock) continue;
      sums.flocks += 1;
      sums.live += flock.live;
      sums.losses += flock.deadTotal + flock.culledTotal;
      sums.feed += flock.feedKgTotal;
      const dead = deadToday(flock);
      if (dead !== null) sums.deadToday = (sums.deadToday ?? 0) + dead;
      if (flock.status === 'active') {
        sums.active += 1;
        if (roundDone(flock)) sums.done += 1;
      }
    }
    return sums;
  };

  /** أفعال الصفّ النادرة في «المزيد» (⋯) لمن يدير الحقل. */
  const moreOf = (site: SiteView, hall: HallView): RowMenuItem[] => {
    if (!site.canManage) return [];
    const { flock } = hall;
    return [
      // القاعة الفارغة: «افتح فوجاً» أوّلاً (وصفحتها تفتحه أيضاً)؛ والفوج القائم: «عدّل الفوج».
      ...(flock ? [] : [{ key: 'flock-open', label: t('farm.flock.open', 'افتح فوجاً'), onSelect: () => setEditing({ kind: 'open', hall }) }]),
      ...(flock?.status === 'active' ? [{ key: 'flock-edit', label: t('farm.flock.edit', 'عدّل الفوج'), onSelect: () => setEditing({ kind: 'flock', hall, flock }) }] : []),
      // «عدّل» وحده كان يُفهم تعديلاً للفوج وهو للقاعة (كلمة الزبون 2026-11-15)، و«احذف» وحده كذلك بجانب «عدّل الفوج».
      { key: 'hall-edit', label: t('farm.hall.edit', 'عدّل القاعة'), onSelect: () => setEditing({ kind: 'edit', site, hall }) },
      { key: 'hall-delete', label: t('farm.hall.delete_full', 'احذف القاعة'), onSelect: () => setEditing({ kind: 'delete', hall }), danger: true },
    ];
  };

  const columns = (site: SiteView, sums: SiteSums): Column<HallView>[] => {
    const totals = withTotals(sums);
    const feedDecimals = columnDecimals([...site.halls.flatMap((hall) => (hall.flock ? [hall.flock.feedKgTotal] : [])), sums.feed], 3) as 0 | 1 | 2 | 3;
    const total = (node: ReactNode) => (totals ? { total: node } : {});
    return [
      {
        key: 'hall',
        header: t('farm.col.hall', 'القاعة'),
        sticky: true,
        cell: (hall) => (
          <Link to={hallPath(kind, hall.id)} className="text-lg font-semibold text-brand-700 underline-offset-4 hover:underline dark:text-brand-200" data-action="hall-open">
            {hallLabel(hall.name)}
          </Link>
        ),
      },
      // حالة جولة اليوم مكتوبة (لا لون وحده): سُجّلت، أو لم تُسجَّل، أو القاعة فارغة. والرؤوس تلتفّ (headWrap): «معامل» فوق «التحويل»، فلا تعرّض الجدول.
      { key: 'today', header: t('farm.col.today', 'جولة اليوم'), headWrap: true, cell: (hall) => <TodayChip flock={hall.flock} done={hall.flock !== null && roundDone(hall.flock)} /> },
      { key: 'age', header: t('farm.col.age', 'العمر (يوم)'), kind: 'number', headWrap: true, cell: (hall) => (hall.flock?.ageDays != null ? <Num>{fmtInt(hall.flock.ageDays)}</Num> : '—') },
      { key: 'live', header: t('farm.col.live', 'الحيّ'), kind: 'number', cell: (hall) => (hall.flock ? <Num>{fmtInt(hall.flock.live)}</Num> : '—'), ...total(<Num>{fmtInt(sums.live)}</Num>) },
      {
        key: 'dead_today',
        header: t('farm.col.dead_today', 'نافق اليوم'),
        kind: 'number',
        headWrap: true,
        cell: (hall) => {
          const dead = hall.flock ? deadToday(hall.flock) : null;
          return dead !== null ? <Num>{fmtInt(dead)}</Num> : '—';
        },
        ...total(sums.deadToday === null ? '—' : <Num>{fmtInt(sums.deadToday)}</Num>),
      },
      { key: 'losses', header: t('farm.col.losses', 'الهلاكات'), kind: 'number', cell: (hall) => (hall.flock ? <Num>{fmtInt(hall.flock.deadTotal + hall.flock.culledTotal)}</Num> : '—'), ...total(<Num>{fmtInt(sums.losses)}</Num>) },
      { key: 'mortality', header: t('farm.col.mortality', 'النفوق'), kind: 'number', cell: (hall) => (hall.flock?.mortalityPct != null ? <Num>{fmtPct(hall.flock.mortalityPct)}</Num> : '—') },
      ...(kind === 'broiler'
        ? [{ key: 'fcr', header: t('farm.col.fcr', 'معامل التحويل'), kind: 'number' as const, headWrap: true, cell: (hall: HallView) => (hall.flock?.fcr != null ? <Num>{fmtScaledCell(hall.flock.fcr, 3, 3)}</Num> : '—') }]
        : [
            // البيض بالكارتون والطبقة (عقد 0042 «ج»): إنتاج اليوم ورصيد البيض الآن بما على هذا الجهاز ولم يُرفع (كالجولة)، عمودان لكلٍّ والوحدة في رأسه
            // (الرأس بسطرين في ورقة القاعة وحدها: groupedHead في حزمة القاعات، لا في حزمة الجدول المحفوظة).
            ...eggColumns('prod', t('farm.col.prod_cartons', 'إنتاج اليوم (كارتون)'), t('farm.col.prod_trays', 'إنتاج اليوم (طبقة)'), (flock) => eggsToday(flock)),
            { key: 'hdep', header: t('farm.col.hdep', 'نسبة الإنتاج'), kind: 'number' as const, headWrap: true, cell: (hall: HallView) => (hall.flock?.hdepToday != null ? <Num>{fmtPct(hall.flock.hdepToday)}</Num> : '—') },
            ...eggColumns('bal', t('farm.col.bal_cartons', 'الرصيد الآن (كارتون)'), t('farm.col.bal_trays', 'الرصيد الآن (طبقة)'), (flock) => eggsBalanceNow(flock, today, today, queue.pending)?.eggs ?? null),
          ]),
      // الكمية بعمود الجدول بمراتب العمود الثابتة والوحدة برأسه (قانون المالك للأرقام والجداول).
      { key: 'feed', header: t('round.feed', 'العلف (كغم)'), kind: 'number', headWrap: true, cell: (hall) => (hall.flock ? <Num>{fmtQtyCell(hall.flock.feedKgTotal, feedDecimals)}</Num> : '—'), ...total(<Num>{fmtQtyCell(sums.feed, feedDecimals)}</Num>) },
      {
        key: 'actions',
        header: t('farm.col.actions', 'الإجراءات'),
        // «اصرف» وحده ظاهراً للفوج القائم، والباقي (و«افتح فوجاً» للقاعة الفارغة) في «المزيد».
        cell: (hall) => {
          const more = moreOf(site, hall);
          return (
            // ⋯ في آخر الخليّة دائماً (justify-end)، فيصطفّ في كلّ الصفوف بـ«اصرف» أو بلاه.
            <div className="flex items-center justify-end gap-2">
              {hall.flock && canIssue && hall.flock.status === 'active' ? (
                <Link to={givePath(hall.flock.id, base)} className="inline-flex h-9 items-center rounded-full border border-line-strong px-4 text-sm font-semibold hover:bg-surface-2" data-action="hall-issue">
                  {t('farm.flock.issue', 'اصرف')}
                </Link>
              ) : null}
              {more.length ? <RowMenu label={t('farm.more', 'المزيد: «{hall}»', { hall: hallLabel(hall.name) })} items={more} /> : null}
            </div>
          );
        },
      },
    ];
  };

  return (
    <div className="flex flex-col gap-4">
      <PageHeader
        title={farmTitle(kind)}
        subtitle={t('farm.subtitle', 'الحقول والقاعات والأفواج، وأرقام اليوم {day}', { day: fmtDay(today) })}
        actions={
          <div className="flex flex-wrap items-center gap-3">
            {/* تقرير القاعات اليومي (0027): كلّ قاعات النطاق ليوم واحد، برجوع إلى هذا الحقل. */}
            <Link to={`/halls/day?back=${base}`} className={LINK_CLASS} data-action="farm-day-report">
              {t('farm.day_report', 'تقرير اليوم')}
            </Link>
            {/* جدول اللقاحات الواحد لنوع الحقل (0026): يُقرأ لكلّ من يرى الحقل، ويعدّله المدير والمالك. */}
            <Link to={`/halls/vaccines?kind=${kind}`} className={LINK_CLASS} data-action="farm-vaccines">
              {t('farm.vaccines', 'جدول اللقاحات')}
            </Link>
            {canRound ? (
              <Link to={`${base}/round`} data-action="farm-round" className={BUTTON_LINK_CLASS}>
                <ClipboardList aria-hidden="true" className="size-5" />
                {t('farm.round', 'الجولة اليومية')}
              </Link>
            ) : null}
          </div>
        }
      />
      {state.error instanceof NotConnectedError ? (
        <Notice tone="info" title={describeError(state.error).title} />
      ) : state.error ? (
        <LoadFailed what={t('farm.what', 'الحقول')} error={state.error} onRetry={state.retry} />
      ) : null}
      {data?.savedAt ? <Notice tone="warning" title={t('farm.offline', 'بلا اتصال: هذه آخر نسخة محفوظة على الجهاز.')} /> : null}
      {data && sites.length === 0 ? (
        <Notice tone="info" title={t('farm.no_sites', 'لا حقول بعد.')}>
          {t('farm.no_sites.hint', 'أضف الحقل (موقعاً) من «المخزن» ثم «إعداد المخزن»، ثم القاعات من هنا.')}
        </Notice>
      ) : null}
      {sites.map((site) => {
        const sums = sumsOf(site);
        return (
          <section key={site.id} className="flex flex-col gap-3" data-action="farm-site" data-id={site.id}>
            {/* رأس الحقل: الاسم وسطر خلاصة بالأرقام، و«رتّب القاعات» و«أضف قاعة» لمن يدير الحقل. */}
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div className="flex min-w-0 flex-col gap-1">
                <h2 className="text-lg font-semibold">{site.name}</h2>
                {site.halls.length > 0 ? (
                  <p className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-ink-muted" data-action="farm-site-summary">
                    <span>
                      <Trans k="farm.sum.halls" text="القاعات بفوج: <b>{n}</b> من {total}" vars={{ n: sums.flocks, total: site.halls.length }} tags={bold} />
                    </span>
                    {sums.flocks > 0 ? (
                      <>
                        <span>
                          <Trans k="farm.sum.live" text="الحيّ: <b>{n}</b>" vars={{ n: sums.live }} tags={bold} />
                        </span>
                        <span>
                          {sums.deadToday === null ? (
                            t('farm.sum.dead_none', 'نافق اليوم: لم يُسجَّل')
                          ) : (
                            <Trans k="farm.sum.dead" text="نافق اليوم: <b>{n}</b>" vars={{ n: sums.deadToday }} tags={bold} />
                          )}
                        </span>
                      </>
                    ) : null}
                    {sums.active > 0 ? (
                      <span>
                        <Trans k="farm.sum.round" text="الجولة: سُجّلت <b>{done}</b> من {total}" vars={{ done: sums.done, total: sums.active }} tags={bold} />
                      </span>
                    ) : null}
                  </p>
                ) : null}
              </div>
              {site.canManage ? (
                <div className="flex flex-wrap items-center gap-2">
                  {site.halls.length >= 2 ? (
                    <Button size="sm" variant="secondary" icon={<ArrowDownUp aria-hidden="true" className="size-4" />} onClick={() => setEditing({ kind: 'arrange', site })} data-action="hall-arrange">
                      {t('farm.hall.arrange', 'رتّب القاعات')}
                    </Button>
                  ) : null}
                  <Button size="sm" variant="secondary" icon={<Plus aria-hidden="true" className="size-4" />} onClick={() => setEditing({ kind: 'add', site })} data-action="hall-add">
                    {t('farm.hall.add', 'أضف قاعة')}
                  </Button>
                </div>
              ) : null}
            </div>
            <DataTable
              caption={site.name}
              size="lg"
              tight={kind === 'layer'}
              columns={columns(site, sums)}
              rows={site.halls}
              rowKey={(hall) => hall.id}
              onRowClick={(hall) => navigate(hallPath(kind, hall.id))}
              rowTone={(hall) => (hall.flock?.status === 'active' && !roundDone(hall.flock) ? 'warn' : null)}
              empty={t('farm.no_halls', 'لا قاعات في هذا الحقل بعد.')}
              {...(withTotals(sums) ? { totalLabel: t('farm.total', 'المجموع') } : {})}
            />
          </section>
        );
      })}
      {editing?.kind === 'add' || editing?.kind === 'edit' ? <HallDialog site={editing.site} hall={editing.kind === 'edit' ? editing.hall : null} onClose={() => setEditing(null)} onSaved={done} onChanged={state.retry} onStale={state.retry} /> : null}
      {editing?.kind === 'open' ? <OpenFlockDialog hall={editing.hall} onClose={() => setEditing(null)} onOpened={done} /> : null}
      {/* القراءة من جديد بعد stale_flock لا تطوي النافذة: هي من حالة الصفحة لا من الجدول، فيبقى التلميح حتى تُغلق وتُفتح بالقيم الحالية. */}
      {editing?.kind === 'flock' ? <FlockEditDialog hallName={hallLabel(editing.hall.name)} flock={editing.flock} onClose={() => setEditing(null)} onSaved={done} onDeleted={done} onStale={state.retry} /> : null}
      {editing?.kind === 'delete' ? <DeleteHallDialog key={editing.hall.id} hall={editing.hall} onClose={() => setEditing(null)} onDeleted={done} onStale={state.retry} /> : null}
      {/* «رتّب القاعات» (0041): بعد الحفظ تُقرأ الصفحة من جديد فتظهر القاعات بترتيب الخادم الجديد. */}
      {editing?.kind === 'arrange' ? <HallArrangeDialog key={editing.site.id} site={editing.site} onClose={() => setEditing(null)} onSaved={done} onStale={state.retry} /> : null}
    </div>
  );
}
