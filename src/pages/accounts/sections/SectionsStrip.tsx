import { Link } from 'react-router-dom';
import { LoadFailed } from '../../../components/ui/LoadFailed';
import { CURRENCIES } from '../../../domain/accountLines';
import { NotConnectedError } from '../../../lib/errors';
import { t } from '../../../lib/i18n';
import { isMissingFunction, loadSectionsOverview, type SectionCard } from '../../../lib/repo/register';
import { useSession } from '../../../lib/session';
import { useLoad } from '../../../lib/useLoad';
import { accountsText, currencyLabel, FX_BOX_PATH, linesText, moneyIn, sectionLabel, sectionPath, sideText, sixthLabel } from './text';

// شريط «الأقسام» أوّل «الحسابات» (عقد 0044، الشاشات ١): ستّ بطاقات كورقة المالك، الخمس بأسمائها وعدد حساباتها ورصيد كلّ عملة منفصلاً (الدولار
// لا يُجمع مع الدينار)، والسادسة «قسم سادس — يُحدَّد لاحقاً» معطّلة. خادمٌ قبل 0044 (الدالّة غائبة) أو بلا قاعدة: لا شريط، والصفحة كما كانت.

function Card({ card }: { card: SectionCard }) {
  const shown = CURRENCIES.filter((currency) => card.totals[currency] !== null && (currency === 'IQD' || card.accounts > 0));
  const body = (
    <>
      <span className="font-semibold">{sectionLabel(card.code)}</span>
      <span className="text-sm text-ink-muted" data-action="acs-card-count">
        {card.accounts === 0 ? t('acs.card.empty', 'لا حساب بعد') : accountsText(card.accounts)}
      </span>
      {shown.map((currency) => {
        const totals = card.totals[currency];
        return totals ? (
          <span key={currency} className="text-sm" data-action="acs-card-balance" data-currency={currency}>
            {t('acs.card.balance', 'الصافي ({currency}): {balance}', { currency: currencyLabel(currency), balance: sideText(totals.balance, currency) })}
          </span>
        ) : null;
      })}
      {card.pending > 0 ? (
        <span className="text-xs text-ink-muted" data-action="acs-card-pending">
          {t('acs.card.pending', 'باقٍ بلا سعر: {n}', { n: linesText(card.pending) })}
        </span>
      ) : null}
    </>
  );
  if (card.inScope === false || card.archived) {
    return (
      <div className="flex flex-col gap-1 rounded-2xl border border-line p-4 text-ink-muted" aria-disabled="true" data-action="acs-card" data-section={card.code} data-disabled="">
        {body}
        <span className="text-xs">{card.archived ? t('acs.card.archived', 'الدفتر مؤرشف') : t('acs.card.out_of_scope', 'دفتره لا يصل إليه حسابك')}</span>
      </div>
    );
  }
  return (
    <Link to={sectionPath(card.code)} className="flex flex-col gap-1 rounded-2xl border border-line p-4 hover:bg-surface-2" data-action="acs-card" data-section={card.code}>
      {body}
    </Link>
  );
}


export function SectionsStrip() {
  const session = useSession();
  const overview = useLoad(loadSectionsOverview, session.status === 'ready' ? session.workspace.orgId : 'none');
  if (overview.error instanceof NotConnectedError || isMissingFunction(overview.error)) return null;
  if (overview.error) return <LoadFailed what={t('acs.strip.what', 'أقسام الحسابات')} error={overview.error} onRetry={overview.retry} />;
  if (!overview.data) return null;
  const { fxBox } = overview.data;
  return (
    <section className="flex flex-col gap-2" aria-label={t('acs.strip.title', 'الأقسام')} data-action="acs-strip">
      <h2 className="text-lg font-semibold">{t('acs.strip.title', 'الأقسام')}</h2>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {overview.data.sections.map((card) => (
          <Card key={card.code} card={card} />
        ))}
        <div className="flex flex-col gap-1 rounded-2xl border border-line p-4 text-ink-muted" aria-disabled="true" data-action="acs-card" data-section="sixth" data-disabled="">
          <span className="font-semibold">{sixthLabel()}</span>
        </div>
      </div>
      {fxBox ? (
        <p className="text-sm">
          <Link to={FX_BOX_PATH} className="text-brand-700 dark:text-brand-200" data-action="acs-fx-box">
            {t('acs.strip.fx_box', '«{name}»: {balance} دولار', { name: fxBox.name, balance: moneyIn(fxBox.balance, 'USD') })}
          </Link>
        </p>
      ) : null}
    </section>
  );
}

