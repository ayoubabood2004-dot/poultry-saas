import { useCallback, useRef, useState } from 'react';
import { useParams, useSearchParams } from 'react-router-dom';
import { Button } from '../../components/ui/Button';
import { DataTable, Num } from '../../components/ui/DataTable';
import { LoadFailed } from '../../components/ui/LoadFailed';
import { Notice } from '../../components/ui/Notice';
import { PrintedAt, ReportFooter, ReportHeader, usePrintedAt, type InfoItem } from '../../components/ui/OfficialReport';
import { toast } from '../../components/ui/Toast';
import { roundHalfAway } from '../../domain/money';
import { RejectedError } from '../../lib/errors';
import { columnDecimals, fmtDay, fmtInt, fmtQtyCell } from '../../lib/format';
import { t, Trans } from '../../lib/i18n';
import { loadHallSheet, type HallSheet, type SheetMonth } from '../../lib/repo/hallSheet';
import { useSession } from '../../lib/session';
import { useLoad } from '../../lib/useLoad';
import { EggPart } from '../farm/eggsText';
import { MonthTabs, monthText, pickMonth, sheetHallName, startedMonths } from '../farm/FlockPage';
import { BackLink, backLabel, backTarget, dash, flockPath, pct, printAs } from './parts';
import { downloadFile, IMAGE_WIDTH, reportImage, sendFile } from './reportImage';

// «تقرير الشهر» (عقد 0042 «أ»، طلب المالك 2026-12-05: «تقرير الشهر لكلّ قاعة: الهلاكات والإنتاج والغاز والعلف»): /halls/month/:flockId?month=2026-12
// بقراءة hall_sheet واحدة ومجاميع الشهر من months في القاعدة (لا جمع في الشاشة): العدد أوّل الشهر وآخره، والهلاكات ونسبتها من العدد أوّل الشهر، والعلف
// والغاز والكاز؛ وللبيّاض جدول البيض بالكارتون والطبقة: رصيد أوّل الشهر والإنتاج والمكسور والتسويق ورصيد آخره. بالشكل الرسميّ كتقرير الوجبة (رأسٌ باسم
// المنشأة وشبكة البيانات، وتذييل بـ«أعدّه» و«طُبع في»)، و«أرسل صورة» (reportImage، فاتحةٌ دائماً) و«اطبع / PDF» (printAs)؛ وأوراق الأشهر فوقه لا تُطبع.

// الورقة A4 بالطول، والصورة بتخطيطها بخطّ 12 بحاشية (كتقرير الوجبة).
const PRINT_STYLE = [
  '@page { size: A4 portrait; margin: 10mm; }',
  '@media print {',
  '[data-action="month-report"] table { font-size: 11px; }',
  '[data-action="month-report"] tr { break-inside: avoid; }',
  '}',
  // الصورة على نسخة جذر الصفحة وحدها (:where فلا تتغيّر أولويّتها): ورقة «PDF» لجدولٍ في الصفحة نسخةٌ بـdata-capture أيضاً، بخطّ التصدير (المرحلة ٢ F4).
  '[data-capture]:where([data-action="month-report"]) { padding: 16px; }',
  '[data-capture]:where([data-action="month-report"]) .print\\:hidden { display: none !important; }',
  '[data-capture]:where([data-action="month-report"]) table { font-size: 12px; }',
].join(' ');

type SummaryRow = { key: string; label: string; value: string };
type EggRow = { key: string; label: string; eggs: number | null };

/** نسبة الهلاكات بالمئات من العدد أوّل الشهر (64 = 0.64٪)، أو null: لا طيور أوّله. */
export const monthMortality = (month: SheetMonth): bigint | null => (month.liveStart > 0 ? roundHalfAway(BigInt(month.dead) * 10000n, BigInt(month.liveStart)) : null);

/** خلاصة الشهر بصفوف «البند | القيمة» من months. */
export function monthSummaryRows(month: SheetMonth): SummaryRow[] {
  const mortality = monthMortality(month);
  return [
    { key: 'live_start', label: t('month.sum.live_start', 'العدد أوّل الشهر'), value: fmtInt(month.liveStart) },
    { key: 'live_end', label: t('month.sum.live_end', 'العدد آخر الشهر'), value: fmtInt(month.liveEnd) },
    { key: 'dead', label: t('month.sum.dead', 'الهلاكات'), value: fmtInt(month.dead) },
    { key: 'mortality', label: t('month.sum.mortality', 'نسبة الهلاكات (من العدد أوّل الشهر)'), value: mortality === null ? dash() : pct(mortality) },
    { key: 'feed', label: t('month.sum.feed', 'العلف المرسل (كغم)'), value: fmtQtyCell(month.feedKg, columnDecimals([month.feedKg], 3) as 0 | 1 | 2 | 3) },
    { key: 'gas', label: t('month.sum.gas', 'الغاز (قناني)'), value: fmtInt(month.gas) },
    { key: 'kerosene', label: t('month.sum.kerosene', 'الكاز (لتر)'), value: fmtInt(month.kerosene) },
  ];
}

/** البيض في الشهر (البيّاض): رصيد أوّله والإنتاج والمكسور والتسويق ورصيد آخره؛ أو null: لحم. */
export function monthEggRows(month: SheetMonth): EggRow[] | null {
  if (month.eggsTotal === null) return null;
  return [
    { key: 'start', label: t('month.eggs.start', 'رصيد أوّل الشهر'), eggs: month.eggsBalanceStart },
    { key: 'total', label: t('month.eggs.total', 'الإنتاج'), eggs: month.eggsTotal },
    { key: 'broken', label: t('month.eggs.broken', 'المكسور'), eggs: month.eggsBroken },
    { key: 'out', label: t('month.eggs.out', 'التسويق'), eggs: month.eggsOut },
    { key: 'end', label: t('month.eggs.end', 'رصيد آخر الشهر'), eggs: month.eggsBalanceEnd },
  ];
}

function monthInfo(sheet: HallSheet, month: SheetMonth, printedAt: Date): InfoItem[] {
  const flock = sheet.flock;
  return [
    { key: 'hall', label: t('batch.info.hall', 'القاعة'), value: sheetHallName(flock.hallName) },
    { key: 'site', label: t('batch.info.site', 'الحقل'), value: flock.siteName },
    { key: 'placed_on', label: t('batch.info.placed_on', 'تاريخ الوجبة'), value: <Num>{fmtDay(flock.placedOn)}</Num> },
    { key: 'month', label: t('month.info.month', 'الشهر'), value: <Num>{month.month}</Num> },
    { key: 'period', label: t('month.info.period', 'الأيام'), value: <Trans k="month.info.period_value" text="من {from} إلى {to}" vars={{ from: <Num>{fmtDay(month.from)}</Num>, to: <Num>{fmtDay(month.to)}</Num> }} /> },
    { key: 'days', label: t('month.info.days', 'عدد الأيام'), value: <Num>{fmtInt(month.days)}</Num> },
    { key: 'report_day', label: t('report.info.day', 'تاريخ التقرير'), value: <Num>{fmtDay(sheet.today)}</Num> },
    { key: 'printed', label: t('report.info.printed', 'طُبع في'), value: <PrintedAt at={printedAt} /> },
  ];
}

function MonthBody({ month }: { month: SheetMonth }) {
  const eggs = monthEggRows(month);
  const negative = month.eggsBalanceEnd !== null && month.eggsBalanceEnd < 0;
  return (
    <>
      <section aria-label={t('month.summary', 'خلاصة الشهر')} data-action="month-summary">
        <DataTable
          variant="official"
          caption={t('month.summary', 'خلاصة الشهر')}
          columns={[
            { key: 'label', header: t('batch.col.item', 'البند'), cell: (row: SummaryRow) => row.label },
            { key: 'value', header: t('batch.col.value', 'القيمة'), kind: 'number', cell: (row: SummaryRow) => <Num>{row.value}</Num> },
          ]}
          rows={monthSummaryRows(month)}
          rowKey={(row) => row.key}
          empty={dash()}
        />
      </section>
      {eggs ? (
        <section aria-label={t('month.eggs', 'البيض')} data-action="month-eggs">
          <DataTable
            variant="official"
            caption={t('month.eggs', 'البيض')}
            columns={[
              { key: 'label', header: t('batch.col.item', 'البند'), cell: (row: EggRow) => row.label },
              { key: 'cartons', header: t('sheet.col.cartons', 'كارتون'), kind: 'number', cell: (row: EggRow) => (row.eggs === null ? '' : <EggPart eggs={row.eggs} part="cartons" />) },
              { key: 'trays', header: t('sheet.col.trays', 'طبقة'), kind: 'number', cell: (row: EggRow) => (row.eggs === null ? '' : <EggPart eggs={row.eggs} part="trays" />) },
            ]}
            rows={eggs}
            rowKey={(row) => row.key}
            empty={dash()}
          />
          {negative ? (
            <p className="text-sm font-semibold text-danger-700 dark:text-danger-300" data-action="month-negative">
              {t('month.eggs.negative', 'رصيد آخر الشهر سالب: راجع الرصيد السابق أو التسويق في ورقة القاعة.')}
            </p>
          ) : null}
        </section>
      ) : null}
    </>
  );
}

function MonthView({ flockId }: { flockId: string }) {
  const [search, setSearch] = useSearchParams();
  const session = useSession();
  const orgName = session.status === 'ready' ? session.workspace.orgName : '';
  const by = session.status === 'ready' ? session.workspace.displayName : '';
  const printed = usePrintedAt();
  const load = useCallback(() => loadHallSheet(flockId), [flockId]);
  const state = useLoad(load, flockId);
  const sheet = state.data;
  const flock = sheet?.flock ?? null;
  const back = backTarget(search.get('back'), flock ? flockPath(flock.kind, flock.id) : '/');
  const months = sheet ? startedMonths(sheet) : null;
  const month = sheet && months ? pickMonth(months, search.get('month'), sheet.today) : null;
  const title =
    flock && month
      ? t('month.title', 'تقرير شهر {month} — قاعة {hall} — {site}', { month: monthText(month.month), hall: sheetHallName(flock.hallName), site: flock.siteName })
      : t('month.title_only', 'تقرير الشهر');
  const pageRef = useRef<HTMLDivElement>(null);
  const [imaging, setImaging] = useState(false);
  const [ready, setReady] = useState<{ file: File; title: string } | null>(null);

  const deliver = async (file: File, imageTitle: string) => {
    const outcome = await sendFile(file, imageTitle);
    setReady(outcome === 'blocked' ? { file, title: imageTitle } : null);
    if (outcome === 'downloaded') toast({ tone: 'success', title: t('halls.day.image.downloaded', 'حُفظت الصورة «{name}» في التنزيلات على هذا الجهاز: أرسلها من هناك إلى من تريد.', { name: file.name }) });
  };
  const sendImage = async () => {
    const page = pageRef.current;
    if (!sheet || !month || !page || imaging) return;
    setImaging(true);
    setReady(null);
    // «طُبع في» لحظة الصورة، مكتوبةً في الصفحة قبل أن تُنسخ.
    printed.stamp();
    let file: File;
    try {
      // فاتحةٌ دائماً كالورقة المطبوعة: تُرسل لغير صاحب الجهاز، ولو كانت الصفحة بالسمة الداكنة.
      file = await reportImage(page, `month-report-${month.month}-${sheet.flock.placedOn}.png`, IMAGE_WIDTH, { light: true });
    } catch {
      setImaging(false);
      toast({ tone: 'danger', title: t('halls.day.image.failed', 'تعذّر تجهيز الصورة على هذا الجهاز. اطبع التقرير أو احفظه PDF بدلاً من ذلك.') });
      return;
    }
    setImaging(false);
    await deliver(file, title);
  };
  const choose = (next: string) => {
    const params = new URLSearchParams(search);
    params.set('month', next);
    setReady(null);
    setSearch(params, { replace: true });
  };

  return (
    <div ref={pageRef} className="flex flex-col gap-5" data-action="month-report">
      <style>{PRINT_STYLE}</style>
      <div className="print:hidden">
        <BackLink to={back} label={backLabel(back)} />
      </div>
      {sheet && months && month ? (
        <div className="flex flex-col gap-2 print:hidden">
          <MonthTabs months={months} value={month.month} onChange={choose} label={t('month.months', 'أشهر الوجبة')} />
          <div className="flex flex-wrap items-center gap-2">
            <Button busy={imaging} onClick={() => void sendImage()} data-action="month-image">
              {t('batch.image', 'أرسل صورة')}
            </Button>
            <Button variant="secondary" onClick={() => printAs(title)} data-action="month-print">
              {t('batch.print', 'اطبع / PDF')}
            </Button>
          </div>
          {ready ? (
            <Notice
              tone="info"
              title={t('halls.day.image.ready', 'الصورة جاهزة: اضغط «أرسلها» لتختار التطبيق ومن ترسلها إليه.')}
              action={
                <div className="flex flex-wrap gap-2">
                  <Button onClick={() => void deliver(ready.file, ready.title)} data-action="month-send-ready">
                    {t('halls.day.image.send', 'أرسلها')}
                  </Button>
                  <Button
                    variant="secondary"
                    onClick={() => {
                      downloadFile(ready.file);
                      setReady(null);
                    }}
                    data-action="month-download-ready"
                  >
                    {t('halls.day.image.download', 'نزّلها')}
                  </Button>
                </div>
              }
            />
          ) : null}
        </div>
      ) : null}
      <article className="ofc-paper" data-action="month-paper">
        <ReportHeader org={orgName} orgAction="rep-org" title={title} titleAction="month-title" info={sheet && month ? monthInfo(sheet, month, printed.at) : []} />
        {state.error ? (
          state.error instanceof RejectedError && state.error.hint ? (
            <Notice tone="warning" title={state.error.hint} />
          ) : (
            <LoadFailed what={t('month.what', 'تقرير الشهر')} error={state.error} onRetry={state.retry} />
          )
        ) : sheet && month ? (
          <MonthBody month={month} />
        ) : sheet ? (
          <Notice tone="info" title={t('month.none', 'لا أشهر لهذه الوجبة بعد: تقرير الشهر يحتاج تحديث الخادم أو يوماً في الوجبة.')} />
        ) : (
          <p role="status" className="text-sm text-ink-muted" data-action="month-loading">
            {t('page.loading', 'جارٍ الفتح…')}
          </p>
        )}
        {sheet && month && !state.error ? <ReportFooter by={by} at={printed.at} /> : null}
      </article>
    </div>
  );
}

export default function MonthReportPage() {
  const { flockId = '' } = useParams();
  return <MonthView key={flockId} flockId={flockId} />;
}
