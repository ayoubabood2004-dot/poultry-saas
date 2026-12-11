import { FILS_PER_DINAR, type Fils } from '../../../domain/money';
import type { Read, SalesFacts, Story, StoryFacts } from '../../../domain/story';
import { countForm, fmtInt, fmtMoney } from '../../../lib/format';
import { t } from '../../../lib/i18n';
import type { SalesWithBirds } from '../../../lib/repo/birdSales';

// مرتجع المبيعات في «التقرير المكتوب» (0046، عقد docs/plans/0046/screens-0046.md «ب» 3): حين في المدّة مرتجعٌ مرحَّل جملةٌ به في قسم المبيعات (العدد
// والمبلغ وما رُدّ منه نقداً)، والإيراد صافٍ بعده («فصافي فواتير البيع بعد المرتجع …»، ويومٌ مرتجعه أكبر من بيعه «فزاد المرتجع على مبلغ فواتير البيع …»)؛ وبلا مرتجع
// (أو من خادمٍ قبل 0046، أو لمن لا يرى المال) التقرير كما كان حرفاً بحرف. والجملة تُضاف إلى ما يبنيه domain/story (المجمّد) بعد جملة فواتير الموادّ
// وباقيها، وقبل أكثر الموادّ بيعاً؛ والمبالغ من مجاميع sales_overview نفسها (totals.returns وtotals.net) التي يقرؤها قسم المبيعات.

/** مرتجع المدّة المرحَّل: عدده ومبلغه وما رُدّ منه نقداً، وصافي المبيعات بعده (قد يكون سالباً). */
export interface StoryReturns {
  count: number;
  amount: Fils;
  refunded: Fils;
  net: Fils;
}

/** من جواب المبيعات للمدّة: null بلا مرتجع مرحَّل، أو قراءةٍ تعذّرت، أو خادمٍ قبل 0046 (returns = null)، أو بلا مال. */
export function storyReturns(sales: Read<SalesWithBirds>): StoryReturns | null {
  if (!sales.ok) return null;
  const { returns, net } = sales.value.totals;
  if (returns === null || returns.count === 0 || returns.amount === null || returns.refunded === null) return null;
  if (net === null || net.revenue === null) return null;
  return { count: returns.count, amount: returns.amount, refunded: returns.refunded, net: net.revenue };
}

/** «مرتجع واحد»، «مرتجعان»، «3 مرتجعات»، «11 مرتجعاً»، «100 مرتجع». */
function returnsCount(n: number): string {
  if (n === 1) return t('story.n.return.one', 'مرتجع واحد');
  if (n === 2) return t('story.n.return.two', 'مرتجعان');
  const form = countForm(n);
  if (form === 'few') return t('story.n.return.few', '{n} مرتجعات', { n: fmtInt(n) });
  if (form === 'many') return t('story.n.return.many', '{n} مرتجعاً', { n: fmtInt(n) });
  return t('story.n.return', '{n} مرتجع', { n: fmtInt(n) });
}

/** «1,250,000 دينار» بمفاتيح domain/story نفسها ونصوصها (والكسر بمرتبتين). المبلغ هنا موجبٌ دائماً: الإشارة بالكلمات. */
function dinar(amount: Fils): string {
  return t('story.dinar', '{amount} دينار', { amount: fmtMoney(amount, amount % FILS_PER_DINAR === 0n ? 0 : 2) });
}

/**
 * الإيراد صافياً بعد المرتجع، والسالب كلمةً. «فواتير البيع» لا «المبيعات»: الصافي من مجاميع sales_overview وهي فواتير الموادّ وحدها (جملة «سُجّلت …
 * فواتير بيع» قبلها)، وفواتير الطيور في القسم نفسه خارجه.
 */
function netText(net: Fils): string {
  if (net > 0n) return t('story.returns.net', 'فصافي فواتير البيع بعد المرتجع {net}', { net: dinar(net) });
  if (net === 0n) return t('story.returns.net_zero', 'فلم يبقَ من مبلغ فواتير البيع شيء بعد المرتجع');
  return t('story.returns.net_over', 'فزاد المرتجع على مبلغ فواتير البيع {over}', { over: dinar(-net) });
}

/** جملة المرتجع: ما رُدّ منه نقداً كلّه أو بعضه أو لا شيء (والباقي من حساب الزبون). */
export function returnsSentence(r: StoryReturns): string {
  const returns = returnsCount(r.count);
  const amount = dinar(r.amount);
  const net = netText(r.net);
  if (r.refunded === 0n) return t('story.returns.kept', 'وسُجّل {returns} بمبلغ {amount}، لم يُردّ منه شيء نقداً؛ {net}.', { returns, amount, net });
  if (r.refunded === r.amount) return t('story.returns.cash', 'وسُجّل {returns} بمبلغ {amount}، رُدّ كلّه نقداً؛ {net}.', { returns, amount, net });
  return t('story.returns.split', 'وسُجّل {returns} بمبلغ {amount}، رُدّ منه نقداً {refunded}؛ {net}.', { returns, amount, refunded: dinar(r.refunded), net });
}

/**
 * موضع الجملة في قسم المبيعات (مرآة salesSection في domain/story): بعد جملة فواتير الموادّ، وبعد جملة باقيها حين تُقال (فيها دين ويُعرف الباقي)؛ وبلا
 * فاتورة موادّ بعد أوّل جملة («لم تُسجَّل مبيعات…» أو فواتير الطيور)، فلا يبدأ القسم بـ«و».
 */
function returnsAt(sales: SalesFacts): number {
  const { items } = sales;
  if (items.count === 0) return 1;
  const money = items.money;
  return money !== null && money.open !== null && money.credit > 0n ? 2 : 1;
}

/** التقرير بجملة المرتجع في قسم المبيعات، أو كما هو بلا مرتجع. */
export function withReturns(story: Story, facts: StoryFacts, returns: StoryReturns | null): Story {
  if (returns === null || !facts.sales.ok) return story;
  const at = returnsAt(facts.sales.value);
  return {
    ...story,
    sections: story.sections.map((section) => {
      if (section.key !== 'sales') return section;
      const sentences = [...section.sentences];
      sentences.splice(Math.min(at, sentences.length), 0, returnsSentence(returns));
      return { ...section, sentences };
    }),
  };
}
