import { useCallback, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Button } from '../../../components/ui/Button';
import { Num } from '../../../components/ui/DataTable';
import { LoadFailed } from '../../../components/ui/LoadFailed';
import { Notice } from '../../../components/ui/Notice';
import { PrintedAt, ReportFooter, ReportHeader, SectionBar, usePrintedAt, type InfoItem } from '../../../components/ui/officialParts';
import { Segmented } from '../../../components/ui/Segmented';
import { toast } from '../../../components/ui/Toast';
import { addDays, isDay, type Day } from '../../../domain/dates';
import { buildStory, type Story, type StoryFacts, type StoryMode } from '../../../domain/story';
import { fmtDay } from '../../../lib/format';
import { t } from '../../../lib/i18n';
import { useSession } from '../../../lib/session';
import { useLoad } from '../../../lib/useLoad';
import { eggsPhrase } from '../../farm/eggsText';
import { monthDays, monthLabel, monthOf, shiftMonth } from '../../halls/months';
import { downloadFile, IMAGE_WIDTH, PDF_MAX_PAGES, PDF_TOO_LONG, reportPdf, sendFile } from '../../halls/reportImage';
import { loadStory, type StoryQuery, type StoryResult } from './load';
import { withReturns } from './returns';
import './story.css';

// «التقرير المكتوب» (/reports/story، كلمة المالك «ملف تقرير يسولف كل شيء» وجوابه «تقرير واحد لليوم أو الشهر»): ورقة رسمية واحدة (قطع التقرير الرسميّ
// officialParts بأنماط official.css من story.css) فيها ما جرى في يوم أو شهر جملاً كاملة بالفصحى، قسماً لكلّ ما جرى (القاعات بنوعيها والمخزن والمبيعات
// والمال)، تُطبع وتُرسل PDF. الجمل من domain/story والأرقام من قرّاء الخادم القائمين (load.ts). والعنوان ?day=YYYY-MM-DD أو ?month=YYYY-MM اختيارٌ صريح،
// و?mode=month أو بلا شيء يتبع يوم الخادم أو شهره («اليوم» و«هذا الشهر» وحدهما يتبعان، درس 2026-11-13). صفحة كسولة خارج التثبيت المسبق بالاسم: كلّ ما
// فيها يُقرأ من الخادم.

const MONTH_SHAPE = /^\d{4}-(?:0[1-9]|1[0-2])$/u;

/** المطلوب من العنوان: ?day= يومٌ صريح، و?month= شهرٌ صريح (أوّل يومه)، و?mode=month شهر الخادم، وما سواها يوم الخادم. */
export function storyQuery(search: URLSearchParams): StoryQuery {
  const day = search.get('day');
  if (day !== null && isDay(day)) return { mode: 'day', anchor: day };
  const month = search.get('month');
  if (month !== null && MONTH_SHAPE.test(month)) return { mode: 'month', anchor: `${month}-01` };
  return { mode: search.get('mode') === 'month' ? 'month' : 'day', anchor: null };
}

/** العنوان للمطلوب (عكس storyQuery). */
export function storySearch(query: StoryQuery): URLSearchParams {
  if (query.mode === 'day') return new URLSearchParams(query.anchor === null ? {} : { day: query.anchor });
  return new URLSearchParams(query.anchor === null ? { mode: 'month' } : { month: query.anchor.slice(0, 7) });
}

/** اسم ملفّ PDF لاتينيّاً كأسماء ملفّات التقارير الأخرى (يُحفظ ويُرسل بلا مشكلة في كلّ جهاز). */
export const storyPdfName = (facts: Pick<StoryFacts, 'mode' | 'from'>): string => `story-${facts.mode === 'day' ? facts.from : facts.from.slice(0, 7)}.pdf`;

// الورقة A4 بالطول، وما يُخفى عند الطباعة يُخفى في ملفّ PDF (النسخة المصوَّرة [data-capture] بحشوتها). والقاعدتان على نسخة جذر الصفحة وحده (:where فلا
// تتغيّر أولويّتهما): ورقة «PDF» لجدولٍ في الصفحة (export/run.ts) نسخةٌ بـdata-capture أيضاً (مراجعة المرحلة ٢ F4، كصفحات القاعات).
const PAGE_STYLE = [
  '@page { size: A4 portrait; margin: 12mm; }',
  '[data-capture]:where([data-action="story-page"]) { padding: 16px; }',
  '[data-capture]:where([data-action="story-page"]) .print\\:hidden { display: none !important; }',
].join(' ');

/**
 * اطبع بعنوان الصفحة عنوانَ التقرير (Chrome يسمّي ملفّ «احفظ PDF» بعنوان الصفحة)، ثمّ يعود العنوان بعد الطباعة. يُنادى داخل الضغطة نفسها قبل أيّ انتظار:
 * window.print() بعد await يرفضه سفاري الآيفون.
 */
function printAs(title: string): void {
  const before = document.title;
  const restore = () => {
    document.title = before;
    window.removeEventListener('afterprint', restore);
  };
  window.addEventListener('afterprint', restore);
  document.title = title;
  window.print();
}

function storyInfo(facts: StoryFacts, printedAt: Date): InfoItem[] {
  const printed = { key: 'printed', label: t('report.info.printed', 'طُبع في'), value: <PrintedAt at={printedAt} /> };
  if (facts.mode === 'day') return [{ key: 'day', label: t('story.info.day', 'اليوم'), value: <Num>{fmtDay(facts.from)}</Num> }, printed];
  return [
    { key: 'month', label: t('story.info.month', 'الشهر'), value: facts.monthLabel },
    { key: 'from', label: t('story.info.from', 'من'), value: <Num>{fmtDay(facts.from)}</Num> },
    { key: 'to', label: t('story.info.to', 'إلى'), value: <Num>{fmtDay(facts.to)}</Num> },
    printed,
  ];
}

/** الورقة: الرأس، ثمّ قسمٌ لكلّ ما جرى بشريط اسمه وفقرةٍ من جمله، ثمّ التذييل. */
function StoryPaper({ story, facts, org, by, printedAt }: { story: Story; facts: StoryFacts; org: string; by: string; printedAt: Date }) {
  return (
    <article className="ofc-paper" data-action="story-report">
      <ReportHeader org={org} orgAction="story-org" title={story.title} titleAction="story-title" info={storyInfo(facts, printedAt)} />
      {story.sections.map((section) => (
        <section key={section.key} className="story-section" aria-label={section.title} data-action="story-section" data-key={section.key}>
          <SectionBar>{section.title}</SectionBar>
          <p className="story-text">{section.sentences.join(' ')}</p>
        </section>
      ))}
      <ReportFooter by={by} at={printedAt} />
    </article>
  );
}

type Ready = { result: StoryResult; file: File; title: string };

export default function StoryPage() {
  const session = useSession();
  const org = session.status === 'ready' ? session.workspace.orgName : '';
  const by = session.status === 'ready' ? session.workspace.displayName : '';
  const [search, setSearch] = useSearchParams();
  const { mode, anchor } = storyQuery(search);
  const here = storySearch({ mode, anchor }).toString();
  const load = useCallback(() => loadStory({ mode, anchor }), [mode, anchor]);
  const state = useLoad(load, here);
  // آخر قراءة ناجحة: يوم الخادم منها للأسهم أثناء قراءة مدّة أخرى، فلا تختفي.
  const [kept, setKept] = useState<StoryResult | null>(null);
  if (state.data !== null && kept !== state.data) setKept(state.data);
  const result = state.data;
  const meta = result ?? kept;
  const today = meta === null ? null : meta.kind === 'story' ? meta.facts.today : meta.today;
  const go = (query: StoryQuery) => setSearch(storySearch(query));
  const printed = usePrintedAt();
  const pageRef = useRef<HTMLDivElement>(null);
  const [making, setMaking] = useState(false);
  const [ready, setReady] = useState<Ready | null>(null);
  // الملفّ الجاهز لما يُعرض وحده: لا يبقى لمدّة أخرى ولا بعد قراءة جديدة.
  if (ready !== null && ready.result !== result) setReady(null);
  const facts = result?.kind === 'story' ? result.facts : null;
  // ومرتجع المدّة جملةٌ في قسم المبيعات (0046، returns.ts)، وبلاه التقرير كما يبنيه domain/story.
  const story = result?.kind === 'story' ? withReturns(buildStory(result.facts, eggsPhrase), result.facts, result.returns) : null;

  // المدّة المعروضة (أو المطلوبة) للأسهم: اليوم أو أوّل الشهر.
  const shownDay: Day | null = anchor ?? (today === null ? null : mode === 'day' ? today : `${monthOf(today)}-01`);
  const step = (delta: -1 | 1): StoryQuery | null => {
    if (shownDay === null || today === null) return null;
    if (mode === 'day') {
      const next = addDays(shownDay, delta);
      return next > today ? null : { mode, anchor: next };
    }
    const next = shiftMonth(monthOf(shownDay), delta);
    return next > monthOf(today) ? null : { mode, anchor: `${next}-01` };
  };
  const prev = step(-1);
  const next = step(1);
  const switchMode = (to: StoryMode) => {
    if (to === mode) return;
    // من يومٍ صريح إلى شهره صريحاً، ومن شهرٍ صريح إلى آخر يومٍ فيه حتى يوم الخادم؛ والمتابع يبقى متابعاً. وآخر يومٍ من الشهر نفسه لا من جوابٍ محمَّل:
    // الضغط على «يوم» والشهر يُقرأ أو تعذّر كان يذهب إلى أوّله (مراجعة ق).
    if (anchor === null) go({ mode: to, anchor: null });
    else if (to === 'month') go({ mode: to, anchor: `${monthOf(anchor)}-01` });
    else {
      const last = monthDays(monthOf(anchor)).at(-1) ?? anchor;
      go({ mode: to, anchor: today !== null && last > today ? today : last });
    }
  };
  const title = story?.title ?? t('story.page', 'التقرير المكتوب');

  const downloaded = (file: File) => toast({ tone: 'success', title: t('story.pdf.downloaded', 'حُفظ الملفّ «{name}» في التنزيلات على هذا الجهاز: أرسله من هناك إلى من تريد.', { name: file.name }) });
  const deliver = async (file: File, fileTitle: string, from: StoryResult) => {
    const outcome = await sendFile(file, fileTitle);
    setReady(outcome === 'blocked' ? { result: from, file, title: fileTitle } : null);
    if (outcome === 'downloaded') downloaded(file);
  };
  const sendPdf = async () => {
    const page = pageRef.current;
    if (result === null || facts === null || page === null || making) return;
    setMaking(true);
    setReady(null);
    // «طُبع في» لحظة الملفّ، مكتوبةً في الورقة قبل أن تُنسخ.
    printed.stamp();
    let file: File;
    try {
      // فاتحٌ دائماً على ورقة بيضاء كالمطبوع: يُرسل لغير صاحب الجهاز، ولو كانت الصفحة بالسمة الداكنة.
      file = await reportPdf(page, storyPdfName(facts), title, IMAGE_WIDTH, { light: true, background: 'rgb(255, 255, 255)' });
    } catch (error) {
      setMaking(false);
      // الأطول من PDF_MAX_PAGES صفحة يُرفض قبل أيّ رسم (مراجعة المرحلة ٢ X1): الرسالة تقول ذلك وبديله، لا «تعذّر على هذا الجهاز».
      const long = error instanceof Error && error.message === PDF_TOO_LONG;
      toast({
        tone: 'danger',
        title: long
          ? t('story.pdf.long', '«{title}» أطول من {pages} صفحة في ملفّ PDF: اطبعه واختر «حفظ بصيغة PDF» بدلاً من ذلك.', { title, pages: PDF_MAX_PAGES })
          : t('story.pdf.failed', 'تعذّر تجهيز ملفّ PDF على هذا الجهاز. اطبع التقرير واختر «حفظ بصيغة PDF» بدلاً من ذلك.'),
      });
      return;
    }
    setMaking(false);
    await deliver(file, title, result);
  };

  return (
    <div ref={pageRef} className="flex flex-col gap-5" data-action="story-page">
      <style>{PAGE_STYLE}</style>
      <Link
        to="/reports"
        className="inline-flex h-10 items-center gap-2 self-start rounded-full border border-line-strong px-4 text-sm font-semibold hover:bg-surface-2 print:hidden"
        data-action="back"
      >
        {t('story.back', 'التقارير')}
      </Link>

      <div className="flex flex-col gap-3 print:hidden" data-action="story-controls">
        <Segmented<StoryMode>
          label={t('story.mode', 'التقرير عن')}
          options={[
            { value: 'day', label: t('story.mode.day', 'يوم') },
            { value: 'month', label: t('story.mode.month', 'شهر') },
          ]}
          value={mode}
          onChange={switchMode}
        />
        <div className="flex flex-wrap items-center gap-2" data-action="story-bar">
          <Button variant="secondary" disabled={prev === null || state.loading} onClick={() => (prev ? go(prev) : undefined)} data-action="story-prev">
            {mode === 'day' ? t('story.prev.day', 'اليوم السابق') : t('story.prev.month', 'الشهر السابق')}
          </Button>
          {shownDay !== null ? (
            <span className="px-2 font-semibold" data-action="story-shown">
              {mode === 'day' ? fmtDay(shownDay) : monthLabel(monthOf(shownDay))}
            </span>
          ) : null}
          <Button variant="secondary" disabled={next === null || state.loading} onClick={() => (next ? go(next) : undefined)} data-action="story-next">
            {mode === 'day' ? t('story.next.day', 'اليوم التالي') : t('story.next.month', 'الشهر التالي')}
          </Button>
          {anchor !== null ? (
            <Button variant="ghost" onClick={() => go({ mode, anchor: null })} data-action="story-current">
              {mode === 'day' ? t('story.today', 'اليوم') : t('story.this_month', 'هذا الشهر')}
            </Button>
          ) : null}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="secondary" disabled={story === null} onClick={() => printAs(title)} data-action="story-print">
            {t('story.print', 'اطبع أو احفظ PDF')}
          </Button>
          <Button busy={making} disabled={story === null} onClick={() => void sendPdf()} data-action="story-pdf">
            {making ? t('story.pdf.making', 'جارٍ تجهيز الملفّ…') : t('story.pdf.send', 'أرسل PDF')}
          </Button>
        </div>
        {ready !== null ? (
          <Notice
            tone="info"
            title={t('story.pdf.ready', 'الملفّ جاهز: اضغط «أرسله» لتختار التطبيق ومن ترسله إليه.')}
            action={
              <div className="flex flex-wrap gap-2">
                <Button onClick={() => void deliver(ready.file, ready.title, ready.result)} data-action="story-pdf-send-ready">
                  {t('story.pdf.send_ready', 'أرسله')}
                </Button>
                <Button
                  variant="secondary"
                  onClick={() => {
                    downloadFile(ready.file);
                    setReady(null);
                    downloaded(ready.file);
                  }}
                  data-action="story-pdf-download-ready"
                >
                  {t('story.pdf.download', 'نزّله')}
                </Button>
              </div>
            }
          />
        ) : null}
      </div>

      {state.error !== null ? (
        <div className="print:hidden" data-action="story-error">
          <LoadFailed what={t('story.what', 'التقرير المكتوب')} error={state.error} onRetry={state.retry} />
        </div>
      ) : result?.kind === 'future' ? (
        <div className="print:hidden" data-action="story-future">
          <Notice
            tone="info"
            title={mode === 'day' ? t('story.future.day', 'هذا اليوم لم يأتِ بعد.') : t('story.future.month', 'هذا الشهر لم يأتِ بعد.')}
            action={
              <Button variant="secondary" onClick={() => go({ mode, anchor: null })} data-action="story-future-current">
                {mode === 'day' ? t('story.today', 'اليوم') : t('story.this_month', 'هذا الشهر')}
              </Button>
            }
          />
        </div>
      ) : story !== null && facts !== null ? (
        <StoryPaper story={story} facts={facts} org={org} by={by} printedAt={printed.at} />
      ) : (
        <p role="status" className="text-sm text-ink-muted">
          {t('page.loading', 'جارٍ الفتح…')}
        </p>
      )}
    </div>
  );
}
