import type { Day } from '../../../domain/dates';
import { NOT_READ, okRead, type Read, type StoryFacts, type StoryMode } from '../../../domain/story';
import { loadSales } from '../../../lib/repo/birdSales';
import { loadCashBalances } from '../../../lib/repo/cash';
import { loadDayBalanceSections } from '../../../lib/repo/dayBalance';
import { loadOverview } from '../../../lib/repo/flocks';
import { loadFlockCycles, loadHallsHistory, type FlockCycles } from '../../../lib/repo/hallReports';
import { holdRun } from '../../../lib/keptOwner';
import { loadHallSheet, type HallSheet } from '../../../lib/repo/hallSheet';
import { loadMoneyMoves, loadMonthSummary } from '../../../lib/repo/money';
import { loadAccountsSummary } from '../../../lib/repo/parties';
import { loadSalesReport } from '../../../lib/repo/purchases';
import { loadStoryCounts, storyCountsMissing } from '../../../lib/repo/storyCounts';
import { monthDays, monthLabel, monthOf } from '../../halls/months';
import { storyFacts, TRANSFER_ROWS, type StoryAnswers } from './facts';
import { storyReturns, type StoryReturns } from './returns';

// قراءة «التقرير المكتوب» من قرّاء الخادم القائمين ومن story_counts (عدد الشراء والإنتاج للمدّة، 0043): جولتان. الأولى halls_history وflock_cycles
// وflocks_overview (ترتيب القاعات كجدول الحقل) معاً، ومنها يوم الخادم: المدّة تُحسب منه لا من ساعة الجهاز (درس 2026-11-13: «اليوم» و«هذا الشهر» يتبعان
// يوم الخادم، وكلّ اختيار بتاريخ صريح). والثانية كلّ قارئ للمدّة معاً، وكلٌّ منها قراءةٌ نجحت أو تعذّرت (Read): الجملة تقول «تعذّرت قراءة …» ولا تكتب
// صفراً. وإن تعذّرت القراءات كلّها رُميَ أوّل أسبابها (الصفحة تعرض «تعذّر التحميل» بزرّ إعادة) لا تقريرٌ كلّه «تعذّر». والتحويل بين الصناديق نداءٌ
// واحد بحدّ TRANSFER_ROWS وجهاً: مجاميعه تُطرح من حركة الصناديق، وصفوفه جملة التحويل.
// وstory_counts غائبة من خادمٍ قبل 0043 (storyCountsMissing: الشاشة نُشرت والهجرة لم تُطبَّق) ليست قراءةً تعذّرت: counts = null، فالمخزن يقول ما كان
// يقوله قبلها من خلاصة الشهر؛ وكلّ علّة غيرها تعذُّر.
// وflocks_overview من repo/flocks نفسها يُبقي حزمتها المثبَّتة (flocks: sections وconstraints-flocks وrepo/flocks) كما هي: هذه الصفحة تبلغ sections من
// hallSheet وconstraints-flocks من halls (أثرٌ جانبيّ عبر repo/flocks)، فلو لم تبلغ repo/flocks نفسها لانقسمت الحزمة المثبَّتة قسمين.

/** المطلوب: يومٌ أو شهر، بتاريخ صريح (أوّل الشهر في الشهر) أو null: يوم الخادم أو شهره. */
export interface StoryQuery {
  mode: StoryMode;
  anchor: Day | null;
}

/** returns: مرتجع المدّة المرحَّل لجملته في قسم المبيعات (0046، returns.ts)، أو null بلاه. */
export type StoryResult = { kind: 'story'; facts: StoryFacts; returns: StoryReturns | null } | { kind: 'future'; today: Day; from: Day };

/** أوراق القاعات تُقرأ أربعاً أربعاً. */
const SHEETS_AT_ONCE = 4;

type Settled<T> = { read: Read<T>; reason: unknown };

const settle = <T>(promise: Promise<T>): Promise<Settled<T>> =>
  promise.then(
    (value) => ({ read: okRead(value), reason: null }),
    (reason: unknown) => ({ read: NOT_READ, reason }),
  );

/**
 * قائمة الدورات المقصوصة (أكثر من حدّها) تكفي المدّة حين لا يغيب عنها إلّا ما أُغلق قبلها: flock_cycles يرسل القائمة الجارية أوّلاً ثمّ المغلقة بيوم الإغلاق
 * الأحدث فالأقدم، فالغائب أُغلق يوم أقدم إغلاقٍ فيها أو قبله، وهو خارج المدّة إن بدأت بعده (مراجعة ق: «أكثر» وحدها كانت تُسقط أوراق كلّ تقرير بعد 500 دورة).
 */
export function coversPeriod(cycles: FlockCycles, from: Day): boolean {
  if (!cycles.more) return true;
  const closed = cycles.cycles.filter((cycle) => cycle.status === 'closed');
  if (closed.length === 0 || closed.some((cycle) => cycle.closedOn === null)) return false;
  const oldest = closed.reduce((low, cycle) => ((cycle.closedOn as Day) < low ? (cycle.closedOn as Day) : low), closed[0]?.closedOn as Day);
  return from > oldest;
}

type Held = ReturnType<typeof holdRun>;

/** ورقة كلّ فوج قام في المدّة (من التسكين حتى الإغلاق أو اليوم)؛ وقائمة مقصوصة قد يغيب عنها فوجٌ في المدّة: تعذّرت. وكلّ دفعة في محاولة القارئ (held). */
async function loadSheets(cycles: FlockCycles | null, from: Day, to: Day, held: Held): Promise<HallSheet[]> {
  if (cycles === null) throw new Error('flock_cycles');
  if (!coversPeriod(cycles, from)) throw new Error('flock_cycles.more');
  const wanted = cycles.cycles.filter((cycle) => cycle.placedOn <= to && cycle.through >= from);
  const sheets: HallSheet[] = [];
  for (let start = 0; start < wanted.length; start += SHEETS_AT_ONCE) {
    sheets.push(...(await held(() => Promise.all(wanted.slice(start, start + SHEETS_AT_ONCE).map((cycle) => loadHallSheet(cycle.id))))));
  }
  return sheets;
}

export async function loadStory(query: StoryQuery): Promise<StoryResult> {
  // محاولة القارئ (useLoad) لما يبدأ بعد أوّل انتظار: الجولة الثانية والأوراق بعد الأربع. فكلّ نسخة جهازٍ يعرضها التقرير مربوطةٌ بقارئه، وتسقط من
  // الشريط حين يصل جوابٌ بعدها؛ ويوم التقرير وشهره في الاستعلام والمسار واحد، فبلاها بقي شريط اليوم السابق بعد أن قُرئ غيره من الخادم (مراجعة «ن» N2،
  // scripts/tests/kept-story-run).
  const held = holdRun();
  const [history, cycles, order] = await Promise.all([settle(loadHallsHistory(query.anchor)), settle(loadFlockCycles()), settle(loadOverview())]);
  const today = history.read.ok ? history.read.value.today : cycles.read.ok ? cycles.read.value.today : order.read.ok ? order.read.value.today : null;
  if (today === null) throw history.reason;
  const from = query.anchor ?? (query.mode === 'day' ? today : `${monthOf(today)}-01`);
  if (from > today) return { kind: 'future', today, from };
  const end = query.mode === 'day' ? from : (monthDays(monthOf(from)).at(-1) ?? from);
  const to = end > today ? today : end;
  const [sheets, stock, counts, month, sales, top, all, transfer, opening, boxes, owed] = await held(() =>
    Promise.all([
      settle(loadSheets(cycles.read.ok ? cycles.read.value : null, from, to, held)),
      settle(loadDayBalanceSections(to)),
      settle(loadStoryCounts(from, to)),
      query.mode === 'month' ? settle(loadMonthSummary(from)) : Promise.resolve(null),
      settle(loadSales(from, to)),
      settle(loadSalesReport(from, to, 'item')),
      settle(loadMoneyMoves({ from, to, limit: 1 })),
      settle(loadMoneyMoves({ from, to, cls: 'transfer', limit: TRANSFER_ROWS })),
      settle(loadMoneyMoves({ from, to, cls: 'opening', limit: 1 })),
      settle(loadCashBalances(from, to)),
      settle(loadAccountsSummary(from, to)),
    ]),
  );
  // الترتيب ليس رقماً: تقريرٌ لم يُقرأ منه إلّا ترتيب القاعات تعذّر كلّه.
  const reads = [history, stock, counts, month, sales, top, all, transfer, opening, boxes, owed].filter((entry) => entry !== null);
  if (reads.every((entry) => !entry.read.ok)) throw stock.reason;
  const answers: StoryAnswers = {
    mode: query.mode,
    from,
    to,
    today,
    monthLabel: monthLabel(monthOf(from)),
    history: history.read,
    sheets: sheets.read,
    stock: stock.read,
    counts: storyCountsMissing(counts.reason) ? null : counts.read,
    month: month === null ? null : month.read,
    sales: sales.read,
    top: top.read,
    flow: all.read.ok && transfer.read.ok && opening.read.ok ? okRead({ all: all.read.value.totals, transfer: transfer.read.value.totals, opening: opening.read.value.totals }) : NOT_READ,
    transfers: transfer.read,
    boxes: boxes.read,
    owed: owed.read,
    order: order.read,
  };
  return { kind: 'story', facts: storyFacts(answers), returns: storyReturns(answers.sales) };
}
