import { useCallback, useState, type ReactNode } from 'react';
import { useParams, useSearchParams } from 'react-router-dom';
import { Button } from '../../components/ui/Button';
import { DataTable, Num, type Column } from '../../components/ui/DataTable';
import { LoadFailed } from '../../components/ui/LoadFailed';
import { Notice } from '../../components/ui/Notice';
import type { Day } from '../../domain/dates';
import type { Fils } from '../../domain/money';
import { RejectedError } from '../../lib/errors';
import { columnDecimals, fmtDay, fmtInt, fmtMoney, fmtQtyCell, fmtScaledCell } from '../../lib/format';
import { t } from '../../lib/i18n';
import { loadCycleReport, type CycleDay, type CycleDetail, type CycleKpis, type CycleReport, type CycleWeek } from '../../lib/repo/halls';
import { useSession } from '../../lib/session';
import { useLoad } from '../../lib/useLoad';
import { FeedChart, MortalityChart, WeightChart } from './charts';
import { CarryInNote, CloseSection, SalesSection } from './CloseSections';
import { signedCount } from './ticketParts';
import { BackLink, backLabel, backTarget, daysText, flockPath, kindLabel, linesText, ofDaysText, outsideKgText, printAs, STATE_INK, stateLabel, unitWord, VaccineName } from './parts';

// التقرير المفصّل للدورة (0026، كلمة المالك 2026-11-11: «بنهاية الدورة تقرير كامل بشنو انطوا علف»): /halls/cycle/:flockId بقراءة flock_cycle_report واحدة.
// ومنذ «القاعة كالورقة» (0035، طلب المالك 2026-11-21: تقارير مبسّطة بجداول أرقام) صار «تقرير الوجبة» في /halls/report/:flockId جدول الورقة وخلاصته
// (ReportPage)، وهذا التقرير المفصّل رابطٌ منه لمن يريد العلف بمستنداته والأدوية واللقاحات والكلفة، وفيه قسم الإغلاق و«أعد فتح الدورة» (?act=reopen).
// أقسامه جداول كلاسيكية (DataTable): الطيور (المسكَّن والنافق والمستبعد والحيّ ونسبة النفوق)، والعلف بكلّ نزول بتاريخه ومستنده وكيلوه وتراكمه (والقيمة
// لأدوار الكلفة وحدها)، ومجموعه لكلّ مادّة، وخلاصة علف القاعة (المنقول إليها والمصروف، وللمغلقة الراجع والمنقول عند الإغلاق والباقي الفعليّ الذي كُتب
// عنده، وعدد سطور العلف بلا وزن)، والأدوية من المخزن وبلا مخزن، واللقاحات المخطّطة والمنفَّذة بحالتها، وخلاصة المال لأدوار الكلفة. المال يغيب مفتاحه
// كلّه لغيرهم (repo/halls يقرأ الغياب null)، فلا عمود ولا قسم. و«اطبع التقرير» على A4 طولاً بعنوان التقرير، وبقيّة الصفحة لا تُطبع.
// و(0027، كلمة المالك 2026-11-12 «تقرير كامل بنهاية الدورة»، docs/HALLS_REPORTS_PLAN.md التسليم ١) أوّله مؤشّرات الدورة بجدول: كلّ مؤشّر ناقص المدخلات
// «—» وبجانبه سببه بجملة قصيرة، ثمّ ثلاثة رسوم صغيرة (charts.tsx) لا تحلّ محلّ الجداول، وجدول الأسابيع بعمر الطيور، وجدول الأيّام كلّها (يوم بلا جولة
// مكتوب «لم تُسجَّل الجولة» ولا يُعدّ صفراً)، وجدول الأوزان؛ وجدول الأيّام يُطبع على A4 عرضاً (صفحة باسمها). مجاميع الأيّام والأسابيع من مؤشّرات الخادم
// (kpis) لا من جمع الصفوف. وخادم قبل 0027 لا يرسل هذه المفاتيح: الأقسام القديمة وحدها بجملة.
// و0036 (جواب المالك «عوف سالفة العلف الماكول»): لا علف مأكول ولا «باقٍ في القاعة» محسوب منه في أيّ قسم؛ كلّ رقم علف من العلف المرسل، ومعامل التحويل
// ومؤشّر الإنتاج والعلف لكلّ طير من صافيه (المرسل والمنقول إليها − الراجع والمنقول عند الإغلاق)، وأسباب «—» أسباب الخادم نفسها.

type Birds = CycleReport['birds'];
type FeedLine = CycleReport['feed']['lines'][number];
type ByItem = CycleReport['feed']['byItem'][number];
type Medicine = CycleReport['medicines'][number];
type Vaccine = CycleReport['vaccines'][number];
type WeightRow = CycleDetail['weights'][number];
/** خلاصة علف القاعة بما وقع وحده (0036): المنقول إليها، والمصروف، والنازل كلّه، وللمغلقة الراجع والمنقول عند الإغلاق والباقي الفعليّ الذي كُتب عنده. */
type Balance = { carryIn: bigint | null; delivered: bigint; given: bigint | null; out: bigint | null; leftAtClose: bigint | null };
type CountDiff = NonNullable<CycleReport['countDiffs']>[number];
type MoneyRow = { key: string; label: string; amount: Fils };
/** صفّ مؤشّر: القيمة نصّ منسّق، أو null فتُعرض «—» وnote سببها. */
type Kpi = { key: string; label: string; value: string | null; note: string | null };

const PRINT_STYLE = [
  '@page { size: A4 portrait; margin: 12mm; }',
  '@page days { size: A4 landscape; margin: 10mm; }',
  '@media print {',
  '[data-action="cycle-report"] table { font-size: 11px; }',
  '[data-action="cycle-report"] th, [data-action="cycle-report"] td { padding: 3px 5px; white-space: normal; min-width: 0; }',
  '[data-action="cycle-report"] td bdi { white-space: nowrap; }',
  '[data-action="cycle-report"] tfoot { display: table-row-group; }',
  '[data-action="cycle-report"] tr { break-inside: avoid; }',
  '[data-action="cycle-report"] h2 { break-after: avoid; }',
  '[data-action="cycle-report"] section > p { break-after: avoid; }',
  '[data-action="vac-swatch"] { -webkit-print-color-adjust: exact; print-color-adjust: exact; }',
  '[data-action="rep-days"] { page: days; }',
  '[data-action="rep-days"] table { font-size: 10px; }',
  '[data-action="rep-charts"] svg { -webkit-print-color-adjust: exact; print-color-adjust: exact; }',
  '}',
].join(' ');

/** مراتب عمود كميات بالآلاف: أقلّ ما يبيّن كلّ قيمه (الفارغ لا يُحسب). */
const decimalsOf = (values: readonly (bigint | null)[]): 0 | 1 | 2 | 3 => columnDecimals(values.filter((value): value is bigint => value !== null), 3) as 0 | 1 | 2 | 3;
const pct = (hundredths: bigint): string => `${fmtScaledCell(hundredths, 2, 2)}%`;
/**
 * رقم اليوم منذ 1970 (أجزاء YYYY-MM-DD بالتقويم، بلا منطقة). لا diffDays من domain/dates: استيراده من هنا يُخرج دالّةً كانت محذوفة من حزمة التواريخ
 * المحفوظة فيكبّرها (47 بايتاً من هامش التثبيت المسبق).
 */
const dayIndex = (day: Day): number => Date.UTC(Number(day.slice(0, 4)), Number(day.slice(5, 7)) - 1, Number(day.slice(8, 10))) / 86_400_000;
const dash = () => t('halls.rep.dash', '—');
const WARN_INK = 'font-semibold text-warn-800 dark:text-warn-200';

/**
 * لماذا لا رقم من صافي العلف المرسل (0036، جواب المالك «عوف سالفة العلف الماكول»: معامل التحويل والعلف لكلّ طير)، بشروط private.report_days بترتيبها:
 * لا أيّام، ثمّ سطر علف بلا وزن بالكيلو (لتر بلا كثافة أو قطعة بلا وزن: لا يُعرف الصافي)، ثمّ صافٍ ليس فوق الصفر. unweighed: سطور العلف النازل بلا كتلة
 * حتى «حتى» (الخارج عند الإغلاق بلا كتلة مادّته نزلت بلا كتلة). null حين لا سبب من العلف.
 */
function feedReason(k: CycleKpis, unweighed: number): string | null {
  if (k.days === 0) return t('halls.rep.kpi.no_days', 'لا أيّام في التقرير بعد.');
  if (unweighed > 0) return t('halls.rep.kpi.unweighed', 'فيه سطر علف بلا وزن بالكيلو (لتر بلا كثافة أو قطعة بلا وزن)، فلا يُعرف صافي العلف.');
  const net = k.feedNetKg ?? k.feedGivenKg;
  if (net === null || net <= 0n) return t('halls.rep.kpi.no_feed', 'لم يُرسل علف للقاعة بعد.');
  return null;
}

/**
 * لماذا لا معامل تحويل: أسباب العلف (feedReason)، ثمّ طيور حيّة لم تُوزن (من بقي حيّاً بلا وزن لا معامل له، قاعدة 0028)، ثمّ لا حيّ موزون ولا مبيع
 * (المقام صفر).
 */
function fcrReason(k: CycleKpis, unweighed: number): string {
  const feed = feedReason(k, unweighed);
  if (feed !== null) return feed;
  const live = k.live ?? 0;
  if (live > 0 && k.lastWeight === null) return t('halls.rep.kpi.fcr.need_weight_live', 'يحتاج وزن عيّنة للطيور الحيّة.');
  if (live <= 0 && (k.soldNetKg ?? 0n) <= 0n) return t('halls.rep.kpi.fcr.nothing', 'لا طيور حيّة موزونة ولا مبيع بفاتورة.');
  return t('halls.rep.kpi.incomplete', 'مدخلاته غير مكتملة.');
}

/**
 * لماذا لا مؤشّر إنتاج: يحتاج معامل التحويل والحيوية والعمر والوزن كلّها فوق الصفر. و«لا طيور حيّة.» حين لا حيّ وحده (كسبب معامل التحويل): حيّ
 * فوق الصفر بحيوية قُرّبت إلى 0.00% (نفوق 99.995% فأكثر) سببه التقريب (مراجعة 0027 S4).
 */
function epefReason(k: CycleKpis): string {
  if (k.days === 0) return t('halls.rep.kpi.no_days', 'لا أيّام في التقرير بعد.');
  if (k.fcr === null) return t('halls.rep.kpi.epef.need_fcr', 'يحتاج معامل التحويل.');
  if (k.livabilityPct === null || k.livabilityPct <= 0n) {
    if (k.live === null || k.live <= 0) return t('halls.rep.kpi.no_live', 'لا طيور حيّة.');
    if (k.livabilityPct !== null) return t('halls.rep.kpi.epef.livability_zero', 'نسبة الحيوية قُرّبت إلى صفر.');
  }
  if (k.ageEnd === null || k.ageEnd <= 0) return t('halls.rep.kpi.epef.need_age', 'يحتاج عمراً أكبر من صفر.');
  if (k.lastWeight === null) return t('halls.rep.kpi.fcr.need_weight', 'يحتاج وزن عيّنة.');
  return t('halls.rep.kpi.incomplete', 'مدخلاته غير مكتملة.');
}

/**
 * أيّام الدورة التي تنتظر جولة (بدأت بطيور حيّة، مراجعة 0028 O7: expects_round) وكم منها بجولة مسجّلة: عدّ واحد لجملة قسم الأيّام («{days} بلا جولة
 * مسجّلة.») ولملاحظة «الحيّ» في المؤشّرات (مراجعة 0027 S2)، فلا تختلفان أبداً. ويومٌ بلا طير حيّ لا يُعدّ جولةً ناقصة.
 */
const roundsOf = (days: readonly CycleDay[]) => {
  const expected = days.filter((day) => day.expectsRound);
  return { recorded: expected.filter((day) => day.round).length, all: expected.length };
};

/** صفوف المؤشّرات بترتيبها؛ والوزن ومعامل التحويل ومؤشّر الإنتاج للّاحم (والوزن للبيّاض إن وُزن). */
function kpiRows(report: CycleReport, cycle: CycleDetail): Kpi[] {
  const k = cycle.kpis;
  const { flock } = report;
  const noDays = t('halls.rep.kpi.no_days', 'لا أيّام في التقرير بعد.');
  const kg = (value: bigint | null) => (value === null ? null : fmtQtyCell(value, decimalsOf([value])));
  const rows: Kpi[] = [];
  const add = (key: string, label: string, value: string | null, note: string | null, reason: string = noDays) => {
    rows.push({ key, label, value, note: value === null ? reason : note });
  };
  // اكتمال الجولات تحت «الحيّ»: الحيّ والنفوق والحيوية من الجولات المسجّلة وحدها، فيقال كم يوماً منها سُجّل؛ وبلا جولة أصلاً لا نافق ولا مستبعد يُذكر.
  const rounds = roundsOf(cycle.days);
  // سطور العلف النازل بلا كتلة حتى «حتى» (آخر يوم في التقرير)، وخادم بلا أيّام: سطور الصرف.
  const unweighed = cycle.days.at(-1)?.feedGivenCumUnweighed ?? report.feed.unweighed;
  const counted = k.dead !== null && k.culled !== null ? t('halls.rep.kpi.live_note', 'النافق {dead} والمستبعد {culled}.', { dead: k.dead, culled: k.culled }) : null;
  const liveNote =
    rounds.recorded === 0
      ? t('halls.rep.kpi.no_rounds', 'لم تُسجَّل جولة بعد.')
      : rounds.recorded < rounds.all
        ? [counted, t('halls.rep.kpi.rounds', 'سُجّلت الجولة في {n} من {days}.', { n: rounds.recorded, days: ofDaysText(rounds.all) })].filter((text) => text !== null).join(' ')
        : counted;
  add('days', t('halls.rep.kpi.days', 'أيّام الدورة'), fmtInt(k.days), k.days > 0 ? t('halls.rep.kpi.days_note', 'من {from} حتى {to}.', { from: fmtDay(flock.placedOn), to: fmtDay(report.through) }) : null);
  add('age', t('halls.rep.kpi.age', 'العمر (يوم)'), k.ageEnd === null ? null : fmtInt(k.ageEnd), t('halls.rep.kpi.age_note', 'العمر عند التسكين: {n}.', { n: flock.age0 }));
  add('placed', t('halls.rep.col.placed', 'المسكَّن'), fmtInt(k.placed), null);
  add('live', t('halls.rep.col.live', 'الحيّ'), k.live === null ? null : fmtInt(k.live), liveNote);
  add('mortality', t('halls.rep.col.mortality', 'نسبة النفوق'), k.mortalityPct === null ? null : pct(k.mortalityPct), null);
  add('livability', t('halls.rep.kpi.livability', 'نسبة الحيوية'), k.livabilityPct === null ? null : pct(k.livabilityPct), t('halls.rep.kpi.livability_note', 'نسبة ما بقي حيّاً من المسكَّن.'));
  add(
    'given',
    t('halls.rep.kpi.given', 'العلف النازل للقاعة (كغم)'),
    kg(k.feedGivenKg),
    report.feed.unweighed > 0 ? outsideKgText(report.feed.unweighed) : null,
  );
  // 0036: لا «العلف المأكول» ولا «الباقي في القاعة» المحسوب منه (جواب المالك)؛ والعلف لكلّ طير من صافي العلف المرسل بسبب «—» نفسه.
  add('per_bird', t('halls.rep.kpi.per_bird', 'العلف لكلّ طير مسكَّن (كغم)'), kg(k.feedPerBirdKg), null, feedReason(k, unweighed) ?? noDays);
  if (flock.kind === 'broiler' || k.lastWeight !== null) {
    add(
      'weight',
      t('halls.rep.kpi.weight', 'آخر وزن عيّنة (غم)'),
      k.lastWeight === null ? null : fmtScaledCell(k.lastWeight.avgG, 1, 1),
      k.lastWeight === null ? null : t('halls.rep.kpi.weight_note', 'يوم {day}، والعمر {age}.', { day: fmtDay(k.lastWeight.on), age: k.lastWeight.age }),
      t('halls.rep.kpi.weight_none', 'لم تُوزن عيّنة بعد.'),
    );
  }
  if (flock.kind === 'broiler') {
    add('fcr', t('halls.rep.kpi.fcr', 'معامل التحويل الغذائي'), k.fcr === null ? null : fmtScaledCell(k.fcr, 3, 3), t('halls.rep.kpi.fcr_note', 'كغم علف لكلّ كغم من الوزن الحيّ.'), fcrReason(k, unweighed));
    add(
      'epef',
      t('halls.rep.kpi.epef', 'مؤشّر الإنتاج (EPEF)'),
      k.epef === null ? null : fmtScaledCell(k.epef, 0, 0),
      t('halls.rep.kpi.epef_note', 'الحيوية × الوزن بالكيلو ÷ (العمر × معامل التحويل) × 100.'),
      epefReason(k),
    );
  }
  // 0028 (العقد §6): المباع من الفواتير ومعدّل وزنه وعمره، وفرق العدّ وحده لا مع النافق، والعلف المنقول والخارج والصافي، ومعامل التحويل ومؤشّر الإنتاج
  // النهائيّان للمغلقة. خادم قبل 0028 لا يرسلها (soldBirds null) فلا صفوف.
  if (flock.kind === 'broiler' && k.soldBirds !== null) {
    const closed = flock.status === 'closed';
    add('sold', t('halls.rep.kpi.sold', 'المباع (طير)'), fmtInt(k.soldBirds), t('halls.rep.kpi.sold_note', 'من الفواتير المرحّلة؛ والطيور تخرج من القاعة عند الفاتورة.'));
    add('sold_kg', t('halls.rep.kpi.sold_kg', 'صافي وزن المباع (كغم)'), kg(k.soldNetKg), null, t('halls.rep.kpi.no_sales', 'لا مبيع بفاتورة بعد.'));
    add('sold_avg', t('halls.rep.kpi.sold_avg', 'معدّل وزن البيع (كغم)'), k.soldAvgKg === null ? null : fmtScaledCell(k.soldAvgKg, 3, 3), t('halls.rep.kpi.sold_avg_note', 'صافي المباع ÷ عدد طيوره.'), t('halls.rep.kpi.no_sales', 'لا مبيع بفاتورة بعد.'));
    add('sale_age', t('halls.rep.kpi.sale_age', 'عمر البيع (يوم)'), k.saleAge === null ? null : fmtScaledCell(k.saleAge, 1, 1), t('halls.rep.kpi.sale_age_note', 'مرجَّحاً بعدد الطيور في كلّ يوم بيع.'), t('halls.rep.kpi.no_sales', 'لا مبيع بفاتورة بعد.'));
    if (k.countDiff !== null && k.countDiff !== 0) {
      // بأكثر من فرق: أسبابه في جدول «فروق العدّ» (مراجعة 0028 O3)، وبفرقٍ واحد سببه هنا؛ وخادم قبلها بسبب الإغلاق وحده.
      const diffs = report.countDiffs;
      const single = diffs !== null && diffs.length === 1 ? diffs[0] : undefined;
      const reason = diffs === null ? report.birds.countReason : (single?.reason ?? null);
      add(
        'count_diff',
        t('halls.rep.kpi.count_diff', 'فرق العدّ'),
        signedCount(k.countDiff),
        diffs !== null && diffs.length > 1
          ? t('halls.rep.kpi.count_diffs', 'أسبابه في جدول «فروق العدّ». يظهر وحده لا مع النافق.')
          : reason
            ? t('halls.rep.kpi.count_reason', 'السبب: {reason}. يظهر وحده لا مع النافق.', { reason })
            : t('halls.rep.kpi.count_note', 'يظهر وحده لا مع النافق.'),
      );
    }
    if (k.feedCarryInKg !== null && k.feedCarryInKg > 0n) add('carry_in', t('halls.rep.kpi.carry_in', 'العلف من الدورة السابقة (كغم)'), kg(k.feedCarryInKg), t('halls.rep.kpi.carry_in_note', 'منقول إلى هذه القاعة عند تسكينها، ومحسوب في النازل.'));
    if (closed) {
      add('feed_out', t('halls.rep.kpi.feed_out', 'العلف الخارج عند الإغلاق (كغم)'), kg(k.feedOutKg), t('halls.rep.kpi.feed_out_note', 'ما رجع إلى المخازن وما نُقل للدورة التالية.'), t('halls.rep.kpi.feed_out_none', 'فيه سطر بلا وزن.'));
      add('feed_net', t('halls.rep.kpi.feed_net', 'صافي العلف (كغم)'), kg(k.feedNetKg), t('halls.rep.kpi.feed_net_note', 'النازل للقاعة ناقص الخارج عند الإغلاق.'), t('halls.rep.kpi.feed_net_none', 'فيه سطر علف بلا وزن، فلا يُعرف الصافي بالكيلو.'));
    }
    add(
      'fcr_final',
      t('halls.rep.kpi.fcr_final', 'معامل التحويل النهائيّ'),
      k.fcrFinal === null ? null : fmtScaledCell(k.fcrFinal, 3, 3),
      t('halls.rep.kpi.fcr_final_note', 'صافي العلف ÷ صافي وزن المباع.'),
      closed ? t('halls.rep.kpi.fcr_final_none', 'يحتاج صافي العلف وصافي المباع.') : t('halls.rep.kpi.at_close', 'يُحسب عند إغلاق الدورة.'),
    );
    add(
      'epef_final',
      t('halls.rep.kpi.epef_final', 'مؤشّر الإنتاج النهائيّ (EPEF)'),
      k.epefFinal === null ? null : fmtScaledCell(k.epefFinal, 0, 0),
      t('halls.rep.kpi.epef_final_note', 'الحيوية × معدّل وزن البيع ÷ (عمر البيع × معامل التحويل النهائيّ) × 100.'),
      closed ? t('halls.rep.kpi.epef_final_none', 'يحتاج معامل التحويل النهائيّ وعمر البيع ووزنه.') : t('halls.rep.kpi.at_close', 'يُحسب عند إغلاق الدورة.'),
    );
  }
  return rows;
}

/** قسم بعنوانه وجدوله: حدّ ارتفاع الجدول وتمريره للشاشة وحدها (بالطباعة كلّ الصفوف). */
function Section({ title, action, note, children }: { title: string; action: string; note?: ReactNode; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-2" data-action={action}>
      <h2 className="text-lg font-semibold">{title}</h2>
      {note}
      <div className="print:[&>div]:max-h-none print:[&>div]:overflow-visible">{children}</div>
    </section>
  );
}

/**
 * مؤشّرات الدورة أوّل التقرير (0027): عمودان يتّسعان للهاتف، المؤشّر وتحته ملاحظته، والقيمة؛ والقيمة الناقصة «—» وتحت مؤشّرها سببها بحبر النصّ
 * (والملاحظة العاديّة باهتة).
 */
function KpiSection({ report, cycle }: { report: CycleReport; cycle: CycleDetail }) {
  const kpiColumns: Column<Kpi>[] = [
    {
      key: 'label',
      header: t('halls.rep.col.kpi', 'المؤشّر'),
      wrap: true,
      cell: (row) => (
        <>
          <span className="block" data-action="kpi-label" data-key={row.key}>
            {row.label}
          </span>
          {row.note === null ? null : (
            <span className={row.value === null ? 'block text-xs' : 'block text-xs text-ink-muted'} data-action={row.value === null ? 'kpi-reason' : 'kpi-note'} data-key={row.key}>
              {row.note}
            </span>
          )}
        </>
      ),
    },
    {
      key: 'value',
      header: t('halls.rep.col.value_kpi', 'القيمة'),
      kind: 'number',
      cell: (row) => (
        <span className="font-semibold" data-action="kpi-value" data-key={row.key}>
          {row.value === null ? dash() : <Num>{row.value}</Num>}
        </span>
      ),
    },
  ];
  return (
    <Section title={t('halls.rep.sec.kpis', 'مؤشّرات الدورة')} action="rep-kpis">
      <DataTable caption={t('halls.rep.sec.kpis', 'مؤشّرات الدورة')} columns={kpiColumns} rows={kpiRows(report, cycle)} rowKey={(row) => row.key} empty={dash()} />
    </Section>
  );
}

/** الرسوم وجداول الأسابيع والأيّام والأوزان (0027)؛ مجاميعها من مؤشّرات الخادم. */
function CycleSections({ report, cycle }: { report: CycleReport; cycle: CycleDetail }) {
  const { days, weeks, weights, kpis } = cycle;
  const broiler = report.flock.kind === 'broiler';
  const layer = report.flock.kind === 'layer';
  const showWeight = broiler || weights.length > 0;
  const intCell = (value: number | null) => (value === null ? dash() : <Num>{fmtInt(value)}</Num>);
  const pctCell = (value: bigint | null) => (value === null ? dash() : <Num>{pct(value)}</Num>);
  const kgCell = (value: bigint | null, decimals: 0 | 1 | 2 | 3) => (value === null ? dash() : <Num>{fmtQtyCell(value, decimals)}</Num>);
  const grams = (tenths: bigint) => <Num>{fmtScaledCell(tenths, 1, 1)}</Num>;
  const rounds = roundsOf(days);
  const missing = rounds.all - rounds.recorded;
  // المجموع من المؤشّرات (kpis) كما هو، إلّا حين لا يُجمع شيء: دورة بلا جولة مسجّلة نافقها ومستبعدها «—» لا صفر (كصفوفها وكالأسبوع بلا جولة؛ مراجعة
  // 0027 S1).
  const anyRound = days.some((day) => day.round);
  const deadTotal = (value: number | null) => (anyRound ? intCell(value) : dash());
  // مجموع «النازل» من المؤشّرات وتحته سطور الدورة بلا وزن من الخادم (feed.unweighed، لا جمع هنا)، فلا «0» وحده لدورة نزل علفها بلا وزن (مراجعة 0027
  // RR27-S3b)؛ للأيّام وللأسابيع (0036) سواءً.
  const givenTotal = (decimals: 0 | 1 | 2 | 3, action: string) =>
    report.feed.unweighed > 0 ? (
      <>
        {kgCell(kpis.feedGivenKg, decimals)}
        <span className="block text-xs font-normal text-ink-muted" data-action={action} data-export-note="">
          {t('halls.rep.item_unweighed', 'و{lines} بلا وزن', { lines: linesText(report.feed.unweighed) })}
        </span>
      </>
    ) : (
      kgCell(kpis.feedGivenKg, decimals)
    );

  // 0036 (جواب المالك «عوف سالفة العلف الماكول»): النازل في كلّ أسبوع بدل المأكول، وسطوره بلا وزن تحت كيلوه (خادم قبل 0036 بلاه: «—»).
  const weekKg = decimalsOf([...weeks.map((week) => week.feedGivenKg), kpis.feedGivenKg]);
  const weekColumns: Column<CycleWeek>[] = [
    { key: 'week', header: t('halls.rep.col.week', 'الأسبوع'), cell: (week) => <Num>{fmtInt(week.week)}</Num> },
    {
      key: 'ages',
      header: t('halls.rep.col.ages', 'العمر (يوم)'),
      cell: (week) => <Num>{week.fromAge === week.toAge ? fmtInt(week.fromAge) : t('halls.rep.week.ages', '{from}–{to}', { from: week.fromAge, to: week.toAge })}</Num>,
    },
    { key: 'from', header: t('halls.rep.col.from', 'من'), cell: (week) => <Num>{fmtDay(week.fromOn)}</Num> },
    { key: 'to', header: t('halls.rep.col.to', 'إلى'), cell: (week) => <Num>{fmtDay(week.toOn)}</Num> },
    {
      key: 'rounds',
      header: t('halls.rep.col.rounds', 'الجولات'),
      // من أيّام الأسبوع التي تنتظر جولة (بدأت بطيور حيّة، مراجعة 0028 O7).
      cell: (week) => (
        <span className={week.roundDays < week.expectedDays ? WARN_INK : undefined} data-action="week-rounds">
          {t('halls.rep.week.rounds', '{n} من {m}', { n: week.roundDays, m: week.expectedDays })}
        </span>
      ),
    },
    { key: 'dead', header: t('round.dead', 'النافق'), kind: 'number', cell: (week) => intCell(week.dead), total: deadTotal(kpis.dead) },
    { key: 'culled', header: t('round.culled', 'المستبعد'), kind: 'number', cell: (week) => intCell(week.culled), total: deadTotal(kpis.culled) },
    { key: 'mortality', header: t('halls.rep.col.week_mortality', 'نفوق الأسبوع'), kind: 'number', cell: (week) => pctCell(week.mortalityPct) },
    { key: 'cum', header: t('halls.rep.col.mortality_cum', 'النفوق التراكميّ'), kind: 'number', cell: (week) => pctCell(week.mortalityCumPct) },
    { key: 'live', header: t('halls.rep.col.live_week_end', 'الحيّ آخر الأسبوع'), kind: 'number', cell: (week) => <Num>{fmtInt(week.liveEnd)}</Num> },
    {
      key: 'given',
      header: t('halls.rep.col.given', 'النازل (كغم)'),
      kind: 'number',
      cell: (week) =>
        week.feedGivenUnweighed !== null && week.feedGivenUnweighed > 0 ? (
          <>
            {kgCell(week.feedGivenKg, weekKg)}
            <span className="block text-xs text-ink-muted" data-action="rep-week-unweighed" data-export-note="">
              {t('halls.rep.item_unweighed', 'و{lines} بلا وزن', { lines: linesText(week.feedGivenUnweighed) })}
            </span>
          </>
        ) : (
          kgCell(week.feedGivenKg, weekKg)
        ),
      total: givenTotal(weekKg, 'rep-week-total-unweighed'),
    },
    {
      key: 'per_bird',
      header: t('halls.rep.col.g_per_bird', 'غم لكلّ طير في اليوم'),
      kind: 'number',
      cell: (week) => (week.feedGPerBirdDay === null ? dash() : <Num>{fmtScaledCell(week.feedGPerBirdDay, 1, 1)}</Num>),
    },
    ...(showWeight
      ? [{ key: 'weight', header: t('halls.rep.col.weight', 'الوزن (غم)'), kind: 'number' as const, cell: (week: CycleWeek) => (week.weight === null ? dash() : grams(week.weight.avgG)) }]
      : []),
    ...(broiler
      ? [{ key: 'fcr', header: t('halls.rep.col.fcr', 'معامل التحويل'), kind: 'number' as const, cell: (week: CycleWeek) => (week.fcr === null ? dash() : <Num>{fmtScaledCell(week.fcr, 3, 3)}</Num>) }]
      : []),
  ];

  const givenKg = decimalsOf([...days.map((day) => day.feedGivenKg), kpis.feedGivenKg]);
  const givenCumKg = decimalsOf(days.map((day) => day.feedGivenCumKg));
  const dayColumns: Column<CycleDay>[] = [
    { key: 'on', header: t('halls.rep.col.date', 'التاريخ'), sticky: true, cell: (day) => <Num>{fmtDay(day.on)}</Num> },
    { key: 'age', header: t('halls.rep.col.age_short', 'العمر'), kind: 'number', cell: (day) => <Num>{fmtInt(day.age)}</Num> },
    { key: 'start', header: t('halls.rep.col.live_start', 'الحيّ أوّل اليوم'), kind: 'number', cell: (day) => <Num>{fmtInt(day.liveStart)}</Num> },
    { key: 'dead', header: t('round.dead', 'النافق'), kind: 'number', cell: (day) => intCell(day.dead), total: deadTotal(kpis.dead) },
    { key: 'culled', header: t('round.culled', 'المستبعد'), kind: 'number', cell: (day) => intCell(day.culled), total: deadTotal(kpis.culled) },
    // المباع وفرق العدّ يومهما (0028)، حين في الدورة شيء منهما.
    ...(days.some((day) => (day.sold ?? 0) > 0)
      ? [{ key: 'sold', header: t('halls.rep.col.sold', 'المباع'), kind: 'number' as const, cell: (day: CycleDay) => (day.sold ? <Num>{fmtInt(day.sold)}</Num> : null), total: kpis.soldBirds === null ? undefined : <Num>{fmtInt(kpis.soldBirds)}</Num> }]
      : []),
    ...(days.some((day) => (day.adjust ?? 0) !== 0)
      ? [{ key: 'adjust', header: t('halls.rep.col.adjust', 'فرق العدّ'), kind: 'number' as const, cell: (day: CycleDay) => (day.adjust ? <Num>{signedCount(day.adjust)}</Num> : null), total: kpis.countDiff === null ? undefined : <Num>{signedCount(kpis.countDiff)}</Num> }]
      : []),
    { key: 'end', header: t('halls.rep.col.live_end', 'الحيّ آخر اليوم'), kind: 'number', cell: (day) => <Num>{fmtInt(day.liveEnd)}</Num> },
    { key: 'cum', header: t('halls.rep.col.mortality_cum', 'النفوق التراكميّ'), kind: 'number', cell: (day) => pctCell(day.mortalityCumPct) },
    // 0036 (جواب المالك «عوف سالفة العلف الماكول»): لا «المأكول» ولا «المأكول التراكميّ» ولا «الباقي في القاعة» المحسوب منه؛ العلف المرسل وحده.
    {
      key: 'given',
      header: t('halls.rep.col.given', 'النازل (كغم)'),
      kind: 'number',
      // سطور اليوم بلا وزن تحت كيلوه (كجدول المادّة)، فلا يبدو يوم نزلت فيه أكياس بلا وزن «0» لم ينزل فيه شيء (مراجعة 0027 S3).
      cell: (day) =>
        day.feedGivenUnweighed > 0 ? (
          <>
            {kgCell(day.feedGivenKg, givenKg)}
            <span className="block text-xs text-ink-muted" data-action="rep-day-unweighed" data-export-note="">
              {t('halls.rep.item_unweighed', 'و{lines} بلا وزن', { lines: linesText(day.feedGivenUnweighed) })}
            </span>
          </>
        ) : (
          kgCell(day.feedGivenKg, givenKg)
        ),
      // والمجموع كصفوفه: سطور الدورة بلا وزن من الخادم (feed.unweighed، لا جمع هنا) تحت كيلوه (مراجعة 0027 RR27-S3b).
      total: givenTotal(givenKg, 'rep-total-unweighed'),
    },
    { key: 'given_cum', header: t('halls.rep.col.given_cum', 'النازل التراكميّ (كغم)'), kind: 'number', cell: (day) => kgCell(day.feedGivenCumKg, givenCumKg) },
    ...(showWeight
      ? [{ key: 'weight', header: t('halls.rep.col.weight', 'الوزن (غم)'), kind: 'number' as const, cell: (day: CycleDay) => (day.weight === null ? null : grams(day.weight.avgG)) }]
      : []),
    ...(layer
      ? [
          { key: 'eggs', header: t('round.eggs_total', 'البيض (المجموع)'), kind: 'number' as const, cell: (day: CycleDay) => intCell(day.eggsTotal) },
          { key: 'hdep', header: t('flock.col.hdep', 'نسبة الإنتاج'), kind: 'number' as const, cell: (day: CycleDay) => pctCell(day.hdep) },
        ]
      : []),
    {
      key: 'note',
      header: t('halls.rep.col.note', 'الملاحظة'),
      wrap: true,
      cell: (day) => (
        <>
          {!day.round && day.expectsRound ? (
            <span className={`block ${WARN_INK}`} data-action="rep-no-round">
              {t('halls.rep.no_round', 'لم تُسجَّل الجولة')}
            </span>
          ) : !day.round ? (
            <span className="block text-ink-muted" data-action="rep-no-live">
              {t('halls.rep.no_live', 'لا طيور حيّة أوّل اليوم')}
            </span>
          ) : null}
          {day.note !== null ? <span className="block">{day.note}</span> : null}
        </>
      ),
    },
  ];

  const weightColumns: Column<WeightRow>[] = [
    { key: 'on', header: t('halls.rep.col.date', 'التاريخ'), cell: (row) => <Num>{fmtDay(row.on)}</Num> },
    { key: 'age', header: t('halls.rep.col.age_short', 'العمر'), kind: 'number', cell: (row) => <Num>{fmtInt(row.age)}</Num> },
    { key: 'samples', header: t('flock.weight.samples', 'عدد طيور العيّنة'), kind: 'number', cell: (row) => <Num>{fmtInt(row.sampleCount)}</Num> },
    { key: 'avg', header: t('flock.weight.avg', 'معدّل وزن الطير (غرام)'), kind: 'number', cell: (row) => grams(row.avgG) },
  ];

  return (
    <>
      <Section title={t('halls.rep.sec.charts', 'رسوم الدورة')} action="rep-charts">
        <div className="flex flex-wrap gap-4">
          <MortalityChart days={days} />
          <FeedChart weeks={weeks} />
          {showWeight ? <WeightChart days={days} weights={weights} /> : null}
        </div>
      </Section>
      <Section
        title={t('halls.rep.sec.weeks', 'الأسابيع')}
        action="rep-weeks"
        note={
          <p className="text-sm text-ink-muted" data-action="rep-weeks-note">
            {t('halls.rep.weeks_note', 'الأسبوع بعمر الطيور: الأوّل للأعمار حتى 7، والثاني من 8 إلى 14، وهكذا.')}
          </p>
        }
      >
        <DataTable caption={t('halls.rep.sec.weeks', 'الأسابيع')} columns={weekColumns} rows={weeks} rowKey={(week) => String(week.week)} empty={t('halls.rep.kpi.no_days', 'لا أيّام في التقرير بعد.')} totalLabel={t('halls.rep.total', 'المجموع')} />
      </Section>
      <Section
        title={t('halls.rep.sec.days', 'أيّام الدورة')}
        action="rep-days"
        note={
          missing > 0 || report.feed.unweighed > 0 ? (
            <>
              {missing > 0 ? (
                <p className={`text-sm ${WARN_INK}`} data-action="rep-days-missing">
                  {t('halls.rep.days_missing', '{days} بلا جولة مسجّلة.', { days: daysText(missing) })}
                </p>
              ) : null}
              {report.feed.unweighed > 0 ? (
                <p className="text-sm text-ink-muted" data-action="rep-days-unweighed">
                  {/* العدد فاعل لا مفعول (linesText بالرفع، مراجعة 0027 V2-G3-ACCUSATIVE): «لا يدخل … سطران بلا وزن»، والفعل قبل فاعله مفرد. */}
                  {t('halls.rep.days_unweighed_cum', 'لا يدخل في النازل التراكميّ {lines} بلا وزن.', { lines: linesText(report.feed.unweighed) })}
                </p>
              ) : null}
            </>
          ) : undefined
        }
      >
        <DataTable caption={t('halls.rep.sec.days', 'أيّام الدورة')} columns={dayColumns} rows={days} rowKey={(day) => day.on} empty={t('halls.rep.kpi.no_days', 'لا أيّام في التقرير بعد.')} totalLabel={t('halls.rep.total', 'المجموع')} />
      </Section>
      {showWeight ? (
        <Section title={t('halls.rep.sec.weights', 'أوزان العيّنات')} action="rep-weights">
          <DataTable caption={t('halls.rep.sec.weights', 'أوزان العيّنات')} columns={weightColumns} rows={weights} rowKey={(row) => row.on} empty={t('halls.rep.kpi.weight_none', 'لم تُوزن عيّنة بعد.')} />
        </Section>
      ) : null}
    </>
  );
}

/**
 * فروق العدّ بأسبابها (مراجعة 0028 O3: count_diffs)، وحدها لا مع النافق: كلّ فرق بيومه وعدده بإشارته ومصدره (سُجّل يدويّاً أو كُتب مع الإغلاق) وسببه،
 * والمجموع فرق العدّ من الخادم.
 */
function CountDiffsSection({ diffs, total }: { diffs: readonly CountDiff[]; total: number | null }) {
  const columns: Column<CountDiff>[] = [
    { key: 'on', header: t('halls.rep.col.date', 'التاريخ'), cell: (row) => <Num>{fmtDay(row.on)}</Num> },
    { key: 'birds', header: t('halls.rep.col.adjust', 'فرق العدّ'), kind: 'number', cell: (row) => <Num>{signedCount(row.birds)}</Num>, ...(total === null ? {} : { total: <Num>{signedCount(total)}</Num> }) },
    { key: 'source', header: t('halls.rep.col.source', 'المصدر'), cell: (row) => (row.source === 'close' ? t('halls.rep.count.close', 'عند الإغلاق') : t('halls.rep.count.manual', 'سُجّل يدويّاً')) },
    { key: 'reason', header: t('halls.rep.col.reason', 'السبب'), wrap: true, cell: (row) => row.reason },
  ];
  return (
    <Section
      title={t('halls.rep.sec.count_diffs', 'فروق العدّ')}
      action="rep-count-diffs"
      note={
        <p className="text-sm text-ink-muted" data-action="rep-count-diffs-note">
          {t('halls.rep.count_diffs_note', 'الفرق بين العدّ الفعليّ والحيّ بحسب النظام، بسببه؛ ويظهر وحده لا مع النافق.')}
        </p>
      }
    >
      <DataTable caption={t('halls.rep.sec.count_diffs', 'فروق العدّ')} columns={columns} rows={diffs} rowKey={(row, index) => `${row.on}|${index}`} empty={dash()} totalLabel={t('halls.rep.total', 'المجموع')} />
    </Section>
  );
}

function ReportBody({ report, here, reopenFirst, onChanged }: { report: CycleReport; here: string; reopenFirst: boolean; onChanged: () => void }) {
  const { birds, feed, medicines, vaccines, money, cycle } = report;
  const lineQty = decimalsOf(feed.lines.map((line) => line.qty));
  const kgDecimals = decimalsOf([...feed.lines.map((line) => line.kg), ...feed.lines.map((line) => line.cumKg), feed.deliveredKg, ...feed.byItem.map((row) => row.kg)]);
  const itemQty = decimalsOf(feed.byItem.map((row) => row.qty));
  // العلف المنقول إليها من الدورة السابقة محسوب في «العلف النازل للقاعة» (المؤشّر)، فالجدول يعرضه عموداً بجانب المصروف، ثمّ النازل كلّه من المؤشّر نفسه
  // (مراجعة 0028: كان «المصروف للقاعة» 0 والمؤشّر 250 في صفحة واحدة).
  const carryInKg = cycle && cycle.kpis.feedCarryInKg !== null && cycle.kpis.feedCarryInKg > 0n ? cycle.kpis.feedCarryInKg : null;
  const givenKg = carryInKg !== null ? cycle?.kpis.feedGivenKg ?? null : null;
  // 0036 (جواب المالك «عوف سالفة العلف الماكول»): ما وقع وحده — لا «المستهلك المسجّل» ولا «الباقي في القاعة» المحسوب منه؛ وللمغلقة الراجع والمنقول عند
  // الإغلاق (المؤشّرات) والباقي الفعليّ الذي كُتب عنده لكلّ مادّة علف (feed_close_left_kg، والخادم قبل 0036 بلاه: «—»).
  const closed = report.flock.status === 'closed' && cycle !== null;
  const outKg = closed ? cycle.kpis.feedOutKg : null;
  const leftAtCloseKg = closed ? cycle.kpis.feedCloseLeftKg : null;
  const balance: Balance = { carryIn: carryInKg, delivered: feed.deliveredKg, given: givenKg, out: outKg, leftAtClose: leftAtCloseKg };
  const balanceDecimals = decimalsOf([feed.deliveredKg, carryInKg, givenKg, outKg, leftAtCloseKg]);
  // سطور العلف بلا كتلة خارج الكيلو في الخلاصة: النازل كلّه حتى «حتى» (الصرف والمنقول إليها)، وما كُتب بلا كتلة عند الإغلاق.
  const balanceUnweighed = (cycle?.days.at(-1)?.feedGivenCumUnweighed ?? feed.unweighed) + (closed ? (cycle.kpis.feedCloseLeftUnweighed ?? 0) : 0);
  const medQty = decimalsOf(medicines.map((row) => row.qty));
  const kgCell = (kg: bigint | null, decimals: 0 | 1 | 2 | 3) => (kg === null ? dash() : <Num>{fmtQtyCell(kg, decimals)}</Num>);

  const birdColumns: Column<Birds>[] = [
    { key: 'placed', header: t('halls.rep.col.placed', 'المسكَّن'), kind: 'number', cell: (row) => <Num>{fmtInt(row.placed)}</Num> },
    { key: 'dead', header: t('round.dead', 'النافق'), kind: 'number', cell: (row) => <Num>{fmtInt(row.dead)}</Num> },
    { key: 'culled', header: t('round.culled', 'المستبعد'), kind: 'number', cell: (row) => <Num>{fmtInt(row.culled)}</Num> },
    // المباع وفرق العدّ (0028) حين يرسلهما الخادم: الحيّ = المسكَّن − النافق − المستبعد − المباع ± فرق العدّ.
    ...(birds.sold !== null ? [{ key: 'sold', header: t('halls.rep.col.sold', 'المباع'), kind: 'number' as const, cell: (row: Birds) => <Num>{fmtInt(row.sold ?? 0)}</Num> }] : []),
    ...(birds.countDiff !== null && birds.countDiff !== 0 ? [{ key: 'count_diff', header: t('halls.rep.col.adjust', 'فرق العدّ'), kind: 'number' as const, cell: (row: Birds) => <Num>{signedCount(row.countDiff ?? 0)}</Num> }] : []),
    { key: 'live', header: t('halls.rep.col.live', 'الحيّ'), kind: 'number', cell: (row) => <Num>{fmtInt(row.live)}</Num> },
    { key: 'mortality', header: t('halls.rep.col.mortality', 'نسبة النفوق'), kind: 'number', cell: (row) => <Num>{pct(row.mortalityPct)}</Num> },
  ];

  const lineColumns: Column<FeedLine>[] = [
    { key: 'on', header: t('halls.rep.col.date', 'التاريخ'), cell: (row) => <Num>{fmtDay(row.on)}</Num> },
    { key: 'doc', header: t('halls.rep.col.doc', 'المستند'), cell: (row) => <Num>{row.docNo}</Num> },
    { key: 'item', header: t('halls.rep.col.item', 'المادّة'), wrap: true, cell: (row) => row.itemName },
    { key: 'qty', header: t('halls.rep.col.qty', 'الكمية'), kind: 'number', cell: (row) => <Num>{fmtQtyCell(row.qty, lineQty)}</Num> },
    { key: 'unit', header: t('halls.rep.col.unit', 'الوحدة'), cell: (row) => unitWord(row.baseUnit) },
    { key: 'kg', header: t('halls.rep.col.kg', 'الكيلو (كغم)'), kind: 'number', cell: (row) => kgCell(row.kg, kgDecimals), total: <Num>{fmtQtyCell(feed.deliveredKg, kgDecimals)}</Num> },
    { key: 'cum', header: t('halls.rep.col.cum', 'التراكمي (كغم)'), kind: 'number', cell: (row) => <Num>{fmtQtyCell(row.cumKg, kgDecimals)}</Num> },
    ...(money
      ? [
          {
            key: 'value',
            header: t('halls.rep.col.value', 'القيمة'),
            kind: 'number' as const,
            cell: (row: FeedLine) => (row.value === null ? dash() : <Num>{fmtMoney(row.value)}</Num>),
            total: <Num>{fmtMoney(money.feed)}</Num>,
          },
        ]
      : []),
  ];

  // كيلو المادّة مجموع سطورها الموزونة، فالعمود يُجمع إلى «المصروف للقاعة»؛ ومادّة بعض سطورها بلا وزن تقول ذلك تحت رقمها، فلا يبدو كيلوها كاملاً
  // (مراجعة 0026 C: كان «—» للمادّة كلّها، والمجموع أكبر من الصفوف).
  const itemColumns: Column<ByItem>[] = [
    { key: 'item', header: t('halls.rep.col.item', 'المادّة'), wrap: true, cell: (row) => row.name },
    { key: 'qty', header: t('halls.rep.col.qty', 'الكمية'), kind: 'number', cell: (row) => <Num>{fmtQtyCell(row.qty, itemQty)}</Num> },
    { key: 'unit', header: t('halls.rep.col.unit', 'الوحدة'), cell: (row) => unitWord(row.baseUnit) },
    {
      key: 'kg',
      header: t('halls.rep.col.kg', 'الكيلو (كغم)'),
      kind: 'number',
      cell: (row) =>
        row.kg !== null && row.unweighed > 0 ? (
          <>
            <Num>{fmtQtyCell(row.kg, kgDecimals)}</Num>
            <span className="block text-xs text-ink-muted" data-action="rep-item-unweighed" data-export-note="">
              {t('halls.rep.item_unweighed', 'و{lines} بلا وزن', { lines: linesText(row.unweighed) })}
            </span>
          </>
        ) : (
          kgCell(row.kg, kgDecimals)
        ),
      total: <Num>{fmtQtyCell(feed.deliveredKg, kgDecimals)}</Num>,
    },
  ];

  const balanceColumns: Column<Balance>[] = [
    ...(carryInKg !== null
      ? [{ key: 'carry_in', header: t('halls.rep.col.carry_in', 'من الدورة السابقة (كغم)'), kind: 'number' as const, cell: (row: Balance) => kgCell(row.carryIn, balanceDecimals) }]
      : []),
    { key: 'delivered', header: t('halls.rep.col.delivered', 'المصروف للقاعة (كغم)'), kind: 'number', cell: (row) => <Num>{fmtQtyCell(row.delivered, balanceDecimals)}</Num> },
    ...(carryInKg !== null ? [{ key: 'given', header: t('halls.rep.col.given_hall', 'النازل للقاعة (كغم)'), kind: 'number' as const, cell: (row: Balance) => kgCell(row.given, balanceDecimals) }] : []),
    ...(closed
      ? [
          { key: 'out', header: t('halls.rep.col.out_at_close', 'الراجع والمنقول عند الإغلاق (كغم)'), kind: 'number' as const, cell: (row: Balance) => kgCell(row.out, balanceDecimals) },
          { key: 'left_at_close', header: t('halls.rep.col.left_at_close', 'الباقي الفعليّ عند الإغلاق (كغم)'), kind: 'number' as const, cell: (row: Balance) => kgCell(row.leftAtClose, balanceDecimals) },
        ]
      : []),
  ];

  const medicineColumns: Column<Medicine>[] = [
    { key: 'on', header: t('halls.rep.col.date', 'التاريخ'), cell: (row) => <Num>{fmtDay(row.on)}</Num> },
    { key: 'name', header: t('halls.rep.col.medicine', 'الدواء'), wrap: true, cell: (row) => row.name },
    {
      key: 'source',
      header: t('halls.rep.col.source', 'المصدر'),
      cell: (row) => (row.source === 'store' ? t('halls.rep.source.store', 'من المخزن') : t('halls.rep.source.log', 'بلا مخزن')),
    },
    { key: 'qty', header: t('halls.rep.col.qty', 'الكمية'), kind: 'number', cell: (row) => (row.qty === null ? dash() : <Num>{fmtQtyCell(row.qty, medQty)}</Num>) },
    { key: 'unit', header: t('halls.rep.col.unit', 'الوحدة'), cell: (row) => (row.baseUnit === null ? dash() : unitWord(row.baseUnit)) },
    { key: 'dose', header: t('halls.rep.col.dose', 'الجرعة'), wrap: true, cell: (row) => row.dose ?? dash() },
    { key: 'doc', header: t('halls.rep.col.doc', 'المستند'), cell: (row) => (row.docNo === null ? dash() : <Num>{row.docNo}</Num>) },
  ];

  const vaccineColumns: Column<Vaccine>[] = [
    { key: 'age', header: t('halls.rep.col.age', 'يوم العمر'), kind: 'number', cell: (row) => <Num>{fmtInt(row.ageDay)}</Num> },
    { key: 'name', header: t('halls.rep.col.vaccine', 'اللقاح'), cell: (row) => <VaccineName name={row.name} color={row.color} /> },
    { key: 'due', header: t('halls.rep.col.due', 'الموعد'), cell: (row) => <Num>{fmtDay(row.dueOn)}</Num> },
    { key: 'state', header: t('halls.rep.col.state', 'الحالة'), cell: (row) => <span className={`font-semibold ${STATE_INK[row.state]}`}>{stateLabel(row.state)}</span> },
    { key: 'done', header: t('halls.rep.col.done', 'يوم التأشير'), cell: (row) => (row.doneOn === null ? dash() : <Num>{fmtDay(row.doneOn)}</Num>) },
    { key: 'doc', header: t('halls.rep.col.doc', 'المستند'), cell: (row) => (row.docNo === null ? dash() : <Num>{row.docNo}</Num>) },
  ];

  const moneyRows: readonly MoneyRow[] = money
    ? [
        { key: 'feed', label: t('halls.rep.money.feed', 'العلف'), amount: money.feed },
        { key: 'medicine', label: t('halls.rep.money.medicine', 'الأدوية'), amount: money.medicine },
        { key: 'vaccine', label: t('halls.rep.money.vaccine', 'اللقاحات'), amount: money.vaccine },
        { key: 'other', label: t('halls.rep.money.other', 'أخرى'), amount: money.other },
      ]
    : [];
  const moneyColumns: Column<MoneyRow>[] = [
    { key: 'label', header: t('halls.rep.col.cost', 'البند'), cell: (row) => row.label },
    { key: 'amount', header: t('halls.rep.col.amount', 'المبلغ'), kind: 'number', cell: (row) => <Num>{fmtMoney(row.amount)}</Num>, total: money ? <Num>{fmtMoney(money.total)}</Num> : undefined },
  ];
  // 0028 (أدوار الكلفة وحدها): إيراد الفواتير، وما رجع إلى المخازن وما نُقل من الدورة السابقة وإلى التالية. البنود فوقها صافية بعدها؛ والربح لاحقاً
  // (كلمة المالك: بعد كلفة الفراخ).
  const flowRows: readonly MoneyRow[] = money
    ? [
        ...(money.revenue !== null ? [{ key: 'revenue', label: t('halls.rep.money.revenue', 'إيراد فواتير الطيور'), amount: money.revenue }] : []),
        ...(money.returned !== null && money.returned !== 0n ? [{ key: 'returned', label: t('halls.rep.money.returned', 'العلف الراجع إلى المخازن'), amount: money.returned }] : []),
        ...(money.carriedIn !== null && money.carriedIn !== 0n ? [{ key: 'carried_in', label: t('halls.rep.money.carried_in', 'العلف من الدورة السابقة'), amount: money.carriedIn }] : []),
        ...(money.carriedOut !== null && money.carriedOut !== 0n ? [{ key: 'carried_out', label: t('halls.rep.money.carried_out', 'العلف المنقول للدورة التالية'), amount: money.carriedOut }] : []),
      ]
    : [];
  const flowColumns: Column<MoneyRow>[] = [
    { key: 'label', header: t('halls.rep.col.flow', 'البيان'), cell: (row) => row.label },
    { key: 'amount', header: t('halls.rep.col.amount', 'المبلغ'), kind: 'number', cell: (row) => <Num>{fmtMoney(row.amount)}</Num> },
  ];

  const done = vaccines.filter((row) => row.state === 'done').length;
  const missed = vaccines.filter((row) => row.state === 'missed').length;

  return (
    <div className="flex flex-col gap-6" data-action="cycle-report">
      {cycle ? (
        <KpiSection report={report} cycle={cycle} />
      ) : (
        <p className="text-sm text-ink-muted" data-action="rep-no-cycle">
          {t('halls.rep.no_cycle', 'المؤشّرات وجداول الأسابيع والأيّام تظهر بعد تحديث الخادم.')}
        </p>
      )}
      {report.close ? <CloseSection close={report.close} reopenFirst={reopenFirst} onChanged={onChanged} /> : null}
      <Section title={t('halls.rep.sec.birds', 'الطيور')} action="rep-birds">
        <DataTable caption={t('halls.rep.sec.birds', 'الطيور')} columns={birdColumns} rows={[birds]} rowKey={() => 'birds'} empty={dash()} />
      </Section>
      {report.countDiffs && report.countDiffs.length ? <CountDiffsSection diffs={report.countDiffs} total={birds.countDiff} /> : null}
      {report.sales ? <SalesSection sales={report.sales} back={here} /> : null}
      <CarryInNote lines={report.carryIn} />
      {cycle ? <CycleSections report={report} cycle={cycle} /> : null}
      <Section title={t('halls.rep.sec.feed', 'العلف النازل للقاعة')} action="rep-feed">
        <DataTable caption={t('halls.rep.sec.feed', 'العلف النازل للقاعة')} columns={lineColumns} rows={feed.lines} rowKey={(row, index) => `${row.docNo}|${index}`} empty={t('halls.rep.feed_empty', 'لم ينزل علف لهذه القاعة بعد.')} totalLabel={t('halls.rep.total', 'المجموع')} />
      </Section>
      <Section title={t('halls.rep.sec.by_item', 'العلف حسب المادّة')} action="rep-by-item">
        <DataTable caption={t('halls.rep.sec.by_item', 'العلف حسب المادّة')} columns={itemColumns} rows={feed.byItem} rowKey={(row) => row.itemId} empty={t('halls.rep.feed_empty', 'لم ينزل علف لهذه القاعة بعد.')} totalLabel={t('halls.rep.total', 'المجموع')} />
      </Section>
      <Section
        title={t('halls.rep.sec.balance', 'خلاصة علف القاعة')}
        action="rep-balance"
        note={
          balanceUnweighed > 0 || closed ? (
            <>
              {balanceUnweighed > 0 ? (
                <p className="text-sm text-ink-muted" data-action="rep-unweighed">
                  {/* الفعل قبل فاعله العدد فهو مفرد مذكّر لكلّ عدد: «لم يُحسب … سطر واحد» و«… سطران» و«… 3 سطور» (مراجعة 0027 V3-H2-BALANCE-VERB). */}
                  {t('halls.rep.unweighed', 'لم يُحسب في الكيلو {lines} بلا وزن (لتر بلا كثافة أو قطعة بلا وزن).', { lines: linesText(balanceUnweighed) })}
                </p>
              ) : null}
              {closed ? (
                <p className="text-sm text-ink-muted" data-action="rep-close-note">
                  {t('halls.rep.close_left_note', 'الباقي الفعليّ ما كُتب عند الإغلاق لكلّ مادّة علف: منه ما رجع إلى المخزن أو نُقل للدورة التالية، والباقي حُسب مستهلَكاً.')}
                </p>
              ) : null}
            </>
          ) : undefined
        }
      >
        <DataTable
          caption={t('halls.rep.sec.balance', 'خلاصة علف القاعة')}
          columns={balanceColumns}
          rows={[balance]}
          rowKey={() => 'balance'}
          empty={dash()}
        />
      </Section>
      <Section title={t('halls.rep.sec.medicines', 'الأدوية')} action="rep-medicines">
        <DataTable caption={t('halls.rep.sec.medicines', 'الأدوية')} columns={medicineColumns} rows={medicines} rowKey={(row, index) => `${row.on}|${row.name}|${index}`} empty={t('halls.rep.medicines_empty', 'لم يُعطَ دواء لهذه القاعة بعد.')} />
      </Section>
      <Section
        title={t('halls.rep.sec.vaccines', 'اللقاحات')}
        action="rep-vaccines"
        note={
          vaccines.length ? (
            <p className="text-sm text-ink-muted" data-action="rep-vaccines-summary">
              {t('halls.rep.vaccines_summary', 'المواعيد: {all}، المنفَّذ منها: {done}، والفائت: {missed}.', { all: vaccines.length, done, missed })}
            </p>
          ) : undefined
        }
      >
        <DataTable caption={t('halls.rep.sec.vaccines', 'اللقاحات')} columns={vaccineColumns} rows={vaccines} rowKey={(row) => `${row.vaccineId}|${row.ageDay}`} empty={t('halls.rep.vaccines_empty', 'لا مواعيد لقاحات لهذه القاعة.')} />
      </Section>
      {money ? (
        <Section title={t('halls.rep.sec.money', 'كلفة الدورة')} action="rep-money">
          <DataTable caption={t('halls.rep.sec.money', 'كلفة الدورة')} columns={moneyColumns} rows={moneyRows} rowKey={(row) => row.key} empty={dash()} totalLabel={t('halls.rep.total', 'المجموع')} />
          {flowRows.length ? <DataTable caption={t('halls.rep.sec.money_flow', 'الإيراد والعلف الراجع والمنقول')} columns={flowColumns} rows={flowRows} rowKey={(row) => row.key} empty={dash()} /> : null}
        </Section>
      ) : null}
    </div>
  );
}

function ReportView({ flockId }: { flockId: string }) {
  const [search] = useSearchParams();
  const session = useSession();
  const orgName = session.status === 'ready' ? session.workspace.orgName : '';
  const load = useCallback(() => loadCycleReport(flockId), [flockId]);
  const state = useLoad(load, flockId);
  const report = state.data;
  const flock = report?.flock ?? null;
  const back = backTarget(search.get('back'), flock ? flockPath(flock.kind, flock.id) : '/');
  const title = flock ? t('halls.rep.heading', 'تقرير دورة {hall} — {site}', { hall: flock.hallName, site: flock.siteName }) : t('halls.report.title', 'تقرير الدورة');
  const age = report && report.through >= report.flock.placedOn ? report.flock.age0 + dayIndex(report.through) - dayIndex(report.flock.placedOn) : null;
  // رجوع التذاكر من هذا التقرير إليه برجوعه هو؛ و?act=reopen من بطاقة الفوج يفتح «أعد فتح الدورة» أوّل الفتح (لمن يجوز له) مرّةً واحدة: كلّ فعل في قسم
  // الإغلاق يقرأ التقرير من جديد فيُرسم القسم من جديد، فلا يعود يفتحها وحده بعد «تراجع» ثمّ «أرجعه إلى مخزن» (مراجعة 0028 S8).
  const backParam = search.get('back');
  const here = `/halls/cycle/${flockId}${backParam !== null && back === backParam ? `?${new URLSearchParams({ back: backParam }).toString()}` : ''}`;
  const [reopenFirst, setReopenFirst] = useState(() => search.get('act') === 'reopen');
  const changed = () => {
    setReopenFirst(false);
    state.retry();
  };

  return (
    <div className="flex flex-col gap-5" data-action="report-page">
      <style>{PRINT_STYLE}</style>
      <BackLink to={back} label={backLabel(back)} />
      <header className="flex flex-col gap-1">
        {orgName ? (
          <p className="hidden text-sm text-ink-muted print:block" data-action="rep-org">
            {orgName}
          </p>
        ) : null}
        <h1 className="text-2xl font-semibold" data-action="rep-title">
          {title}
        </h1>
        {report && flock ? (
          <>
            {/* data-export-scope: السطران نطاقُ كلّ جدول في التقرير حين يُصدَّر (lib/export/run pageScope). */}
            <p className="text-ink-muted" data-action="rep-flock" data-export-scope="">
              {t('halls.rep.flock_line', 'فوج {kind} سُكّن يوم {day}، بعدد {count}.', { kind: kindLabel(flock.kind), day: fmtDay(flock.placedOn), count: flock.placedCount })}
              {flock.closedOn !== null ? t('halls.rep.closed', ' أُغلق يوم {day}.', { day: fmtDay(flock.closedOn) }) : ''}
            </p>
            <p className="text-ink-muted" data-action="rep-through" data-export-scope="">
              {age !== null
                ? t('halls.rep.through', 'التقرير حتى {day} (العمر: {age}).', { day: fmtDay(report.through), age: daysText(age) })
                : t('halls.rep.through_only', 'التقرير حتى {day}.', { day: fmtDay(report.through) })}
              {flock.endOn !== null && flock.endAge !== null ? t('halls.rep.end', ' نهاية الدورة المخطّطة: {day} (العمر: {age}).', { day: fmtDay(flock.endOn), age: daysText(flock.endAge) }) : ''}
            </p>
          </>
        ) : null}
      </header>
      {report && flock ? (
        <div className="flex flex-wrap items-center gap-2 print:hidden">
          <Button size="sm" variant="secondary" onClick={() => printAs(t('halls.rep.print_title', 'تقرير دورة {hall} — {site} {day}', { hall: flock.hallName, site: flock.siteName, day: fmtDay(report.through) }))} data-action="print-report">
            {t('halls.rep.print', 'اطبع التقرير')}
          </Button>
        </div>
      ) : null}
      {state.error ? (
        state.error instanceof RejectedError && state.error.hint ? (
          <Notice tone="warning" title={state.error.hint} />
        ) : (
          <LoadFailed what={t('halls.rep.what', 'تقرير الدورة')} error={state.error} onRetry={state.retry} />
        )
      ) : report ? (
        <ReportBody report={report} here={here} reopenFirst={reopenFirst} onChanged={changed} />
      ) : (
        <p role="status" className="text-sm text-ink-muted" data-action="rep-loading">
          {t('page.loading', 'جارٍ الفتح…')}
        </p>
      )}
    </div>
  );
}

export default function CycleReportPage() {
  const { flockId = '' } = useParams();
  return <ReportView key={flockId} flockId={flockId} />;
}
