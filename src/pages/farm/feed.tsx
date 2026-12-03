import type { FlockKind } from '../../domain/flocks';
import type { Milli } from '../../domain/money';
import { fmtInt, fmtQty } from '../../lib/format';
import { t } from '../../lib/i18n';
import type { FlockFeed } from '../../lib/repo/flocks';

// علف القاعة بسطر واحد (0019، كلمة المالك 2026-11-07: «ويكلي شكد عندك واكدر اصرف منها للقاعة»): المصروف للقاعة من المخزن، وسطوره بلا وزن.
// و0036 (جواب المالك «عوف سالفة العلف الماكول»): لا «المستهلك المسجّل» ولا «الباقي في القاعة» المحسوب منه. في صفحة الصرف، صغيرة بلا أفعال. ومعه
// روابط القاعة المشتركة بين حزم الحقول والمخزن.

/** بالكيلوغرام دائماً («مجموع كيلوات»)، لا «1.2 طن». */
const kg = (qty: Milli): string => {
  const shown = fmtQty(qty, 'kg');
  return shown.sub ?? shown.main;
};

export function FeedLine({ feed }: { feed: FlockFeed }) {
  return (
    <div className="flex flex-col gap-1" data-action="feed-line">
      <p className="font-semibold">{t('feed.line', 'المصروف للقاعة: {issued}', { issued: kg(feed.issuedFeedKg) })}</p>
      {feed.issuedUnweighed > 0 ? (
        <p className="text-sm text-ink-muted" data-action="feed-unweighed">
          {t('feed.unweighed', 'سطور علف لا يُعرف وزنها (سائل بلا كثافة أو كيس بلا وزن) فلم تُحسب بالكيلو: {n}.', { n: fmtInt(feed.issuedUnweighed) })}
        </p>
      ) : null}
    </div>
  );
}

/**
 * أصناف روابط شاشات الحقول والصرف مرّة واحدة: الرابط النصّيّ بلون العلامة، والرابط بشكل الزرّ الكبير. نصّ الصنف الطويل كان يتكرّر في كلّ
 * رابط من حزم التثبيت المسبق (حدّه المقيس، DECISIONS «السقوف المقيسة»).
 */
export const LINK_CLASS = 'text-sm font-semibold text-brand-700 dark:text-brand-200';
export const BUTTON_LINK_CLASS = 'inline-flex h-11 items-center gap-2 rounded-full bg-brand-600 px-5 font-semibold text-white shadow-soft hover:bg-brand-700';
/** بطاقة قسم (الجولة والفوج والصرف). */
export const CARD_CLASS = 'card flex flex-col gap-3 p-4';

export const farmPath = (kind: FlockKind): string => (kind === 'broiler' ? '/broiler' : '/layers');

/**
 * صفحة القاعة (كلمة المالك 2026-11-16: «طريقة الدخول الها واضحة ومو مبهمة»): المكان ثابت والفوج يتغيّر كلّ دورة، فالرابط بالقاعة
 * ويفتح فوجها القائم أو يقول إنّها فارغة. ودفتر المادّة في المخزن (0041) يربط «صرف إلى «قاعه 4»» بها.
 */
export const hallPath = (kind: FlockKind, hallId: string): string => `${farmPath(kind)}/hall/${hallId}`;

const hallPage =
  (prefix: string) =>
  (flockId: string, back: string): string =>
    `${prefix}${flockId}?${new URLSearchParams({ back }).toString()}`;

/** سجلّ الصرف للفوج (ومنه «ألغِ»)، ومعه طريق الرجوع (صفحة الفوج أو الحقل). */
export const issuePath = hallPage('/inventory/issue/');

/**
 * «أضف للقاعة» (0026، كلمة المالك 2026-11-11): صفحة الإضافة لعدّة قاعات (علف أو دواء من المخزن، أو دواء بلا مخزن)، ومعها طريق الرجوع.
 * الطريق الواحد للصرف للقاعة: الحقل والفوج والجولة وسجلّ الصرف تدلّ عليها.
 */
export const givePath = hallPage('/halls/give/');
