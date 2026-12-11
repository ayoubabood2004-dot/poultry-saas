import type { Day } from '../../../domain/dates';
import type { FlockKind } from '../../../domain/flocks';
import type { Milli } from '../../../domain/money';
import { naturalCompare } from '../../../domain/naturalOrder';
import { NOT_READ, okRead, type EventFacts, type HallFigure, type HallRef, type HallsFacts, type KindFacts, type Read, type SheetFacts, type StockLine, type StoreCounts, type StoryFacts, type StoryMode, type TopItem, type TransferLine, type TransfersFacts } from '../../../domain/story';
import type { DayBalanceSections } from '../../../lib/repo/dayBalance';
import type { FlocksOverview } from '../../../lib/repo/flocks';
import type { HallsHistory, HistoryKind } from '../../../lib/repo/hallReports';
import type { HallSheet } from '../../../lib/repo/hallSheet';
import type { CashBalances } from '../../../lib/repo/cash';
import type { MoneyMoves, MonthSummary } from '../../../lib/repo/money';
import type { AccountsSummary } from '../../../lib/repo/parties';
import type { SalesWithBirds } from '../../../lib/repo/birdSales';
import type { SalesReport, SalesReportRow } from '../../../lib/repo/purchases';
import type { StoryCounts } from '../../../lib/repo/storyCounts';

// أجوبة قرّاء الخادم القائمين كما يرجعها repo ← StoryFacts التي تبني منها domain/story جمل «التقرير المكتوب». منطق صافٍ بلا شبكة (load.ts يقرأ، وهذا
// يختار ويجمع)، فيمرّ منه جواب القاعدة الحقيقيّ في فحصها (supabase/tests/story.test) كما يمرّ في الصفحة. والقواعد:
// • المدّة [from, to]: اليوم نفسه، أو الشهر من أوّله حتى آخره أو حتى يوم الخادم.
// • القاعات من halls_history (تعريف halls_day نفسه، اللاحم ثمّ البيّاض): النوع حاضر إن كان له فوج قائم في يومٍ من المدّة. في اليوم صفّ يومه؛ وفي الشهر سطر
//   شهره كما قاله الخادم (لا جمع بالشاشة) إلّا عدد الجولات والمنتظرة منها فمجموع أيّامه، والأفواج أكبرها في يوم. والعلف والبيض «لم يُسجَّل» (null) ما لم
//   يُسجَّل في يومٍ من المدّة (سطر الشهر يقول صفراً حينها). وجوابٌ لشهرٍ غير شهر المدّة، أو نوعٌ له أيّام بفوج بلا سطر شهره، قراءةٌ لا تُصدَّق: تعذّرت.
// • أوراق القاعات (hall_sheet) لكلّ فوج قام في المدّة: هلاكات كلّ قاعة (عمود الورقة: النافق والمستبعد القديم)، والغاز والكاز والتسويق مجموعَ ما سُجّل وحده
//   (لا شيء مسجَّل = null لا صفر)، ورصيد البيض آخر المدّة لكلّ فوج قائم فيه، وعدد القاعات بطير حيّ آخر يوم المدّة (live_end > 0؛ لا عدد أفواج اليوم،
//   فهو يعدّ قاعة أُغلقت فيه). والقاعة نفسها بفوجين في المدّة (دورة أُغلقت وأخرى بدأت) سطر واحد.
// • المخزن: النافدة والقليلة برصيد آخر المدّة كما يصنّفها الخادم (day_balance_sections.state، تعريف «ألوان الرصيد» 0040)، بترتيب أقسامه وصفوفه؛ والنافدة
//   مادّةٌ دخلت ثمّ نفدت وحدها (entered، 0043: ما لم يدخل بعد لا يُذكر، جواب المالك «أخرجه»). وعدد الشراء (بسعر وبلا سعر، وما أُكمل سعره من قبل)
//   والإنتاج يوماً وشهراً من story_counts (0043)، وجواب مدّةٍ غير المدّة لا يُصدَّق؛ ومبلغ المشتريات والصرف إلى القاعات من خلاصة الشهر في الشهر وحده.
//   ومن خادمٍ قبل 0043 (counts = null: story_counts غير موجودة) عدد الشراء وإنتاج المعمل من خلاصة الشهر كما كانا قبلها.
// • المبيعات: مجاميع sales_overview للمدّة (المرحَّل، والملغى عدداً)، وأكثر الموادّ بيعاً أوّل ثلاث بالمبلغ من sales_report بالمادّة، وأوّل ثلاث بالكمية
//   بين موادّ وحدة أوّلها بالمبلغ (لا تُقارَن كميتان بوحدتين) إن خالف ترتيبُها بالكمية ترتيبَها بالمبلغ.
// • المال: حركة الصناديق من money_moves كلّها ناقص التحويل بين الصناديق وأرصدة البداية (تعريف خلاصة الشهر month_summary.cash)، وهل كان فيها تحويل أو
//   رصيد بداية؛ والتحويل بين الصناديق من money_moves بصنف التحويل (أوّل TRANSFER_ROWS وجهاً، وما بعدها عدداً ومجموعاً من مجاميعه)؛ وأرصدة الصناديق آخر
//   المدّة (report_cash_balances؛ المؤرشف برصيد صفر لا يُذكر)، و«لنا وعلينا» آخر المدّة (report_accounts_summary.project).
// • القاعات في كلّ قائمة (ومنها اللقاحات) بترتيب جدول الحقل (flocks_overview: الحقول ثمّ قاعات كلّ حقل بترتيب «رتّب القاعات»، 0041 يسري على التقارير)،
//   وما ليس فيه (قاعة حُذفت) بعده بأرقام الأسماء؛ وإن تعذّرت قراءته فبأرقام الأسماء كلّها (الترتيب ليس رقماً يُقال عنه «تعذّر»). وقاعاته كلّها بحقولها
//   (places) لتسمية القاعة بحقلها حين يتكرّر اسمها في حقل آخر.

/** مجاميع money_moves لمدّة بفلتر نوعٍ أو بلاه. */
export type MoveTotals = MoneyMoves['totals'];

/** كلّ ما قرأته الصفحة للمدّة: الجواب بشكله في repo، أو قراءة تعذّرت. */
export interface StoryAnswers {
  mode: StoryMode;
  from: Day;
  to: Day;
  today: Day;
  monthLabel: string;
  history: Read<HallsHistory>;
  /** أوراق كلّ فوج قام في المدّة، أو تعذّرت (ورقة واحدة تعذّرت = كلّها: هلاكات بعض القاعات تضلّل). */
  sheets: Read<readonly HallSheet[]>;
  stock: Read<DayBalanceSections>;
  /** عدد الشراء والإنتاج للمدّة (story_counts)؛ وnull: خادمٌ قبل 0043 لا يعرفها (فالعدد والإنتاج من خلاصة الشهر كما كانا قبلها). */
  counts: Read<StoryCounts> | null;
  /** خلاصة الشهر في تقرير الشهر وحده؛ null في تقرير اليوم. */
  month: Read<MonthSummary> | null;
  sales: Read<SalesWithBirds>;
  top: Read<SalesReport>;
  flow: Read<{ all: MoveTotals; transfer: MoveTotals; opening: MoveTotals }>;
  /** حركات التحويل بين الصناديق للمدّة بحدّ القراءة (money_moves بصنف التحويل)، ومجاميعها كلّها. */
  transfers: Read<MoneyMoves>;
  boxes: Read<CashBalances>;
  owed: Read<AccountsSummary>;
  /** ترتيب القاعات كجدول الحقل، أو تعذّر. */
  order: Read<FlocksOverview>;
}

const inPeriod = (on: Day, a: { from: Day; to: Day }): boolean => on >= a.from && on <= a.to;

type PlaceCompare = (x: HallRef, y: HallRef) => number;

const placeKey = (site: string, hall: string): string => JSON.stringify([site, hall]);

/**
 * القاعة بحقلها بترتيب جدول الحقل: موضعها في flocks_overview (الحقول بترتيبه، وقاعات الحقل بترتيب «رتّب القاعات» ثمّ بأرقام الأسماء)، والقاعة الغائبة
 * عنه بعد كلّ حاضرة بأرقام الأسماء (الحقل ثمّ القاعة). والمطابقة بالاسمين لأنّ أحداث halls_history تحمل الاسمين وحدهما.
 */
export function placeOrder(order: Read<FlocksOverview>): PlaceCompare {
  const rank = new Map<string, number>();
  if (order.ok) {
    for (const site of order.value.sites) {
      for (const hall of site.halls) {
        const key = placeKey(site.name, hall.name);
        if (!rank.has(key)) rank.set(key, rank.size);
      }
    }
  }
  return (x, y) => {
    const rx = rank.get(placeKey(x.site, x.hall));
    const ry = rank.get(placeKey(y.site, y.hall));
    if (rx !== undefined && ry !== undefined) return rx - ry;
    if (rx !== undefined || ry !== undefined) return rx === undefined ? 1 : -1;
    return naturalCompare(x.site, y.site) || naturalCompare(x.hall, y.hall);
  };
}

/** مجموع ما سُجّل وحده: null حين لا قيمة مسجّلة في المدّة. */
const addRecorded = (sum: number | null, value: number | null): number | null => (value === null ? sum : (sum ?? 0) + value);

function sheetFacts(kind: FlockKind, sheets: readonly HallSheet[], a: { from: Day; to: Day }, byPlace: PlaceCompare): SheetFacts {
  const dead = new Map<string, HallFigure>();
  const balances: HallFigure[] = [];
  // القاعات بطير حيّ آخر يوم المدّة: يوم الإغلاق يُشطب فيه الباقي (فرق عدّ الإغلاق) فحيّه صفر، وكذا قاعة بيع كلّ طيرها.
  const live = new Set<string>();
  let gas: number | null = null;
  let kerosene: number | null = null;
  let eggsOut: number | null = null;
  for (const sheet of sheets) {
    if (sheet.flock.kind !== kind) continue;
    const place = { hall: sheet.flock.hallName, site: sheet.flock.siteName };
    const key = placeKey(place.site, place.hall);
    for (const day of sheet.days) {
      if (!inPeriod(day.on, a)) continue;
      if (day.dead > 0) dead.set(key, { ...place, value: (dead.get(key)?.value ?? 0) + day.dead });
      gas = addRecorded(gas, day.gas);
      kerosene = addRecorded(kerosene, day.kerosene);
      eggsOut = addRecorded(eggsOut, day.eggsOut);
      if (day.on === a.to && day.eggsBalance !== null) balances.push({ ...place, value: day.eggsBalance });
      if (day.on === a.to && day.liveEnd > 0) live.add(key);
    }
  }
  return { deadByHall: [...dead.values()].sort(byPlace), gas, kerosene, eggsOut, balances: balances.sort(byPlace), liveHalls: live.size };
}

function eventFacts(entry: HistoryKind, a: { from: Day; to: Day }, byPlace: PlaceCompare): EventFacts {
  const placed: HallFigure[] = [];
  const closed: { hall: string; site: string }[] = [];
  const vaccines: { hall: string; site: string; name: string }[] = [];
  const weights: { hall: string; site: string; avgG: bigint }[] = [];
  let soldKg: Milli = 0n;
  for (const event of entry.events) {
    if (!inPeriod(event.on, a)) continue;
    const place = { hall: event.hall, site: event.site };
    if (event.type === 'placed') placed.push({ ...place, value: event.birds });
    else if (event.type === 'closed') closed.push(place);
    else if (event.type === 'vaccine') vaccines.push({ ...place, name: event.name });
    else if (event.type === 'weight') weights.push({ ...place, avgG: event.avgG });
    else if (event.type === 'sold') soldKg += event.kg;
  }
  // اللقاحات بترتيب جدول الحقل كأخواتها (الخادم يرتّبها بأسماء القاعات حرفاً بحرف، مراجعة ق)؛ والترتيب ثابت فقاعةٌ بلقاحين تبقى بترتيب الخادم.
  return { placed: placed.sort(byPlace), closed: closed.sort(byPlace), vaccines: vaccines.sort(byPlace), weights: weights.sort(byPlace), soldKg };
}

/** النوع في المدّة، أو null: بلا فوج قائم فيها؛ أو 'mismatch': أيّام بفوج بلا سطر شهرها (جوابٌ لا يُصدَّق). */
function kindFacts(entry: HistoryKind, a: StoryAnswers, sheets: Read<readonly HallSheet[]>, byPlace: PlaceCompare): KindFacts | null | 'mismatch' {
  const days = entry.days.filter((day) => inPeriod(day.on, a));
  if (!days.some((day) => day.flocks > 0)) return null;
  const events = eventFacts(entry, a, byPlace);
  const sheetRead: Read<SheetFacts> = sheets.ok ? okRead(sheetFacts(entry.kind, sheets.value, a, byPlace)) : NOT_READ;
  const feedRecorded = days.some((day) => day.feedKg !== null);
  const eggsRecorded = days.some((day) => day.eggsTotal !== null);
  const brokenRecorded = days.some((day) => day.eggsBroken !== null);
  if (a.mode === 'day') {
    const day = days[0];
    if (day === undefined || days.length !== 1) return 'mismatch';
    return {
      kind: entry.kind,
      flocks: day.flocks,
      placed: day.placed,
      opened: events.placed.length,
      closed: events.closed.length,
      liveEnd: day.liveEnd,
      dead: day.dead ?? 0,
      culled: day.culled ?? 0,
      rounds: day.rounds,
      roundsExpected: day.roundsExpected,
      feedKg: day.feedKg,
      feedUnweighed: day.feedUnweighed,
      sold: day.sold,
      countDiff: day.countDiff,
      eggsTotal: day.eggsTotal,
      eggsBroken: day.eggsBroken,
      hdep: day.hdep,
      events,
      sheets: sheetRead,
    };
  }
  const month = entry.months.find((row) => row.month === a.from);
  if (month === undefined) return 'mismatch';
  return {
    kind: entry.kind,
    flocks: days.reduce((top, day) => (day.flocks > top ? day.flocks : top), 0),
    placed: month.placed,
    opened: month.opened,
    closed: month.closed,
    liveEnd: month.liveEnd,
    dead: month.dead,
    culled: month.culled,
    rounds: days.reduce((sum, day) => sum + day.rounds, 0),
    roundsExpected: days.reduce((sum, day) => sum + day.roundsExpected, 0),
    feedKg: feedRecorded ? month.feedKg : null,
    feedUnweighed: month.feedUnweighed,
    sold: month.sold,
    countDiff: month.countDiff,
    eggsTotal: eggsRecorded ? month.eggsTotal : null,
    eggsBroken: brokenRecorded ? month.eggsBroken : null,
    hdep: eggsRecorded ? month.hdep : null,
    events,
    sheets: sheetRead,
  };
}

function hallsFacts(a: StoryAnswers): Read<HallsFacts> {
  if (!a.history.ok) return NOT_READ;
  const history = a.history.value;
  // الجواب لشهر المدّة وحده: halls_history يُطلب بيومٍ من الشهر (أو null لشهر يوم الخادم)، وأيّامه وأحداثه لذلك الشهر.
  if (history.month !== `${a.from.slice(0, 7)}-01`) return NOT_READ;
  const kinds: KindFacts[] = [];
  const byPlace = placeOrder(a.order);
  for (const entry of history.kinds) {
    const facts = kindFacts(entry, a, a.sheets, byPlace);
    if (facts === 'mismatch') return NOT_READ;
    if (facts !== null) kinds.push(facts);
  }
  const places = a.order.ok ? a.order.value.sites.flatMap((site) => site.halls.map((hall) => ({ hall: hall.name, site: site.name }))) : [];
  return okRead({ any: history.kinds.length > 0, kinds, places });
}

const line = (row: { name: string; qty: Milli; baseUnit: StockLine['unit'] }): StockLine => ({ name: row.name, qty: row.qty, unit: row.baseUnit });

/** أوّل ثلاث موادّ بالمبلغ (الأكبر أوّلاً، وبلا مبلغ بعد كلّ مبلغ)، ثمّ بالاسم. */
export const TOP_ITEMS = 3;

const byAmount = (rows: readonly SalesReportRow[]): SalesReportRow[] =>
  [...rows].sort((x, y) => {
    if (x.revenue !== null && y.revenue !== null && x.revenue !== y.revenue) return x.revenue > y.revenue ? -1 : 1;
    if ((x.revenue === null) !== (y.revenue === null)) return x.revenue === null ? 1 : -1;
    return naturalCompare(x.label, y.label);
  });

/**
 * الكمية في الجملة صافيةٌ بعد المرتجع (0046)، و`sold` يقارن المال وحده: مادّةٌ بيعت بمبلغ أكبر ممّا رجع منها قد يرجع منها كميةٌ أكبر (مرتجع بيعٍ قبل المدّة بسعر أدنى)
 * فصافي كميتها صفر أو سالب. تُذكر حينها بمبلغها وحده، لا «ذرة (-50 كغم…)» ولا «0 كغم» (مراجعة 0046 UB2-2).
 */
const positive = (row: SalesReportRow): boolean => row.qty !== null && row.qty > 0n;

const topItem = (row: SalesReportRow): TopItem => ({
  label: row.label,
  qty: positive(row) ? row.qty : null,
  unit: positive(row) ? row.baseUnit : null,
  revenue: row.revenue,
});

/**
 * ما بيع فعلاً (0046: الصافي بعد المرتجع): صفٌّ رجع منه في المدّة شيءٌ يبقى ما دام ما بيع منه أكثر ممّا رجع (صافيه موجب)، فمادّةٌ رجع منها أكثر ممّا بيع (أو مثله) لا تُذكر في
 * «أكثر ما بيع» بمبلغ سالب؛ وصفٌّ بلا مرتجع (أو من خادمٍ قبل 0046) كما كان.
 */
const sold = (row: SalesReportRow): boolean => row.parts === null || row.parts.returns === 0n || row.parts.sales > row.parts.returns;

function topItems(report: SalesReport): TopItem[] {
  return byAmount(report.rows.filter(sold)).slice(0, TOP_ITEMS).map(topItem);
}

/**
 * أوّل ثلاث بالكمية (الأكبر أوّلاً، والتعادل بترتيب المبلغ) بين موادّ وحدة أوّلها بالمبلغ وحدها: كمية بالكيلوغرام لا تُقارَن بكمية بالقطعة (عقد 0043 «لا
 * تُجمع موادّ بوحدات مختلفة في رقم واحد»). وفارغة حين تطابق أوّلَ ثلاث من الموادّ نفسها بالمبلغ: لا جملة تعيد الترتيب نفسه. والكمية الصافية فوق الصفر وحدها
 * (`positive`): ما صافيه صفر أو سالب ليس «أكثر ما بيع بالكمية».
 */
function topByQty(report: SalesReport): TopItem[] {
  const amount = byAmount(report.rows.filter(sold)).filter((row) => positive(row) && row.baseUnit !== null);
  const unit = amount[0]?.baseUnit;
  const same = amount.filter((row) => row.baseUnit === unit);
  const qty = [...same].sort((x, y) => (x.qty === y.qty ? 0 : (x.qty as Milli) > (y.qty as Milli) ? -1 : 1)).slice(0, TOP_ITEMS);
  return qty.every((row, i) => row === same[i]) ? [] : qty.map(topItem);
}

/** جواب story_counts للمدّة نفسها وحدها (جوابٌ لمدّة غيرها لا يُصدَّق: تعذّرت)؛ وخادمٌ قبل 0043 (null) يبقى null. */
function countsFacts(a: StoryAnswers): Read<StoreCounts> | null {
  if (a.counts === null) return null;
  if (!a.counts.ok || a.counts.value.from !== a.from || a.counts.value.to !== a.to) return NOT_READ;
  return okRead({ purchases: a.counts.value.purchases, mill: a.counts.value.mill });
}

/** حدّ قراءة التحويل بين الصناديق بالحركات (وجهان لكلّ تحويل): ما بعده عددٌ ومجموع من مجاميع القارئ. */
export const TRANSFER_ROWS = 20;

/**
 * كلّ تحويل (أو إلغاء تحويل) وجهان بتاريخ واحد في صندوقين، فوجهه الخارج سطره: من صندوقه إلى الصندوق الآخر بمبلغه. وما لم يُقرأ بعد حدّ القراءة
 * عددُ التحويلات (نصف الحركات) ومجموعها (الخارج كلّه) ناقص ما قُرئ. وجوابٌ لا يتّسق (وجهٌ خارج بلا صندوق آخر، أو حركات بعدد فرديّ، أو باقٍ بلا مبلغ أو
 * مبلغٌ بلا باقٍ، أو باقٍ بلا سطر مقروء والحدّ فوق الصفر) قراءةٌ تعذّرت: لا يُسكت عن تحويلٍ موجود.
 */
function transfersFacts(moves: MoneyMoves): Read<TransfersFacts> {
  const lines: TransferLine[] = [];
  for (const row of moves.rows) {
    if (row.outflow === 0n) continue;
    if (row.counterAccount === null) return NOT_READ;
    lines.push({ from: row.accountName, to: row.counterAccount.name, amount: row.outflow, voided: row.reversed, reversal: row.reverses !== null });
  }
  const count = moves.totals.count / 2 - lines.length;
  const total = moves.totals.outflow - lines.reduce((sum, line) => sum + line.amount, 0n);
  if (!Number.isInteger(count) || count < 0 || (count === 0) !== (total === 0n) || (lines.length === 0 && count > 0)) return NOT_READ;
  return okRead({ lines, rest: count === 0 ? null : { count, total } });
}

/** الأجوبة ← حقائق التقرير. */
export function storyFacts(a: StoryAnswers): StoryFacts {
  const month = a.month;
  return {
    mode: a.mode,
    from: a.from,
    to: a.to,
    today: a.today,
    monthLabel: a.monthLabel,
    halls: hallsFacts(a),
    store: {
      stock: a.stock.ok
        ? okRead({
            out: a.stock.value.sections.flatMap((section) => section.rows.filter((row) => row.state === 'out' && row.entered).map(line)),
            low: a.stock.value.sections.flatMap((section) => section.rows.filter((row) => row.state === 'low').map(line)),
          })
        : NOT_READ,
      counts: countsFacts(a),
      month:
        month === null
          ? null
          : month.ok
            ? okRead({
                purchases: { count: month.value.project.purchases.count, total: month.value.project.purchases.total, cash: month.value.project.purchases.cash, credit: month.value.project.purchases.credit },
                production: month.value.project.production ? { batches: month.value.project.production.batches, outputKg: month.value.project.production.outputKg } : null,
                feedIssues: month.value.project.feedIssue ? month.value.project.feedIssue.issues : null,
              })
            : NOT_READ,
    },
    sales: a.sales.ok
      ? okRead({
          items: {
            count: a.sales.value.totals.count,
            voided: a.sales.value.totals.voided,
            money: a.sales.value.totals.money
              ? { revenue: a.sales.value.totals.money.revenue, cash: a.sales.value.totals.money.cash, credit: a.sales.value.totals.money.credit, open: a.sales.value.totals.money.open }
              : null,
          },
          birds: a.sales.value.birds
            ? {
                count: a.sales.value.birds.totals.count,
                voided: a.sales.value.birds.totals.voided,
                birds: a.sales.value.birds.totals.birds,
                netKg: a.sales.value.birds.totals.netKg,
                money: a.sales.value.birds.totals.money,
              }
            : null,
        })
      : NOT_READ,
    top: a.top.ok ? okRead(topItems(a.top.value)) : NOT_READ,
    topQty: a.top.ok ? okRead(topByQty(a.top.value)) : NOT_READ,
    money: {
      flow: a.flow.ok
        ? okRead({
            inflow: a.flow.value.all.inflow - a.flow.value.transfer.inflow - a.flow.value.opening.inflow,
            outflow: a.flow.value.all.outflow - a.flow.value.transfer.outflow - a.flow.value.opening.outflow,
            excluded: [a.flow.value.transfer, a.flow.value.opening].some((part) => part.inflow !== 0n || part.outflow !== 0n),
          })
        : NOT_READ,
      transfers: a.transfers.ok ? transfersFacts(a.transfers.value) : NOT_READ,
      boxes: a.boxes.ok
        ? okRead({
            total: a.boxes.value.total.closing,
            boxes: a.boxes.value.accounts.filter((box) => !(box.archived && box.closing === 0n)).map((box) => ({ name: box.name, closing: box.closing })),
          })
        : NOT_READ,
      owed: a.owed.ok ? okRead({ receivable: a.owed.value.project.receivable, payable: a.owed.value.project.payable }) : NOT_READ,
    },
  };
}
