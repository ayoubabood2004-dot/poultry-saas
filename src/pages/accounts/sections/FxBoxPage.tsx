import { useCallback, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { PageHeader } from '../../../components/PageHeader';
import { LedgerTable, type LinkedEntry, type SideLabels } from '../../../components/ui/LedgerTable';
import { LoadFailed } from '../../../components/ui/LoadFailed';
import { Notice } from '../../../components/ui/Notice';
import { describeError, NotConnectedError } from '../../../lib/errors';
import { fmtDay } from '../../../lib/format';
import { t } from '../../../lib/i18n';
import { isMissingFunction, loadFxStatement, type FxMove, type FxStatement } from '../../../lib/repo/register';
import { useSession } from '../../../lib/session';
import { useLoad } from '../../../lib/useLoad';
import { BackLink } from '../papers';
import { defaultPeriod, PeriodFilter } from '../shared';
import { sectionLabel, sheetHref } from './text';
import { Loading, SectionsMissing } from './ui';

// كشف «صندوق الدولار» (عقد 0044، الشاشات ٦): التاريخ | المستند | البيان | داخل | خارج | الرصيد بمدّة، بالدولار بمرتبتين. الرصيد الجاري يحسبه
// الجدول من رصيد أوّل المدّة (opening من الخادم) كما في كشف الصندوق، وصفّ المستند يفتح ورقة حساب الجهة في قسمه.

const fxSides = (): SideLabels => ({ debit: t('acs.fx.in', 'داخل'), credit: t('acs.fx.out', 'خارج'), balanceDebit: null, balanceCredit: null });

export function fxMemo(move: FxMove): string {
  const vars = { party: move.entry.partyName, section: sectionLabel(move.entry.section) };
  const base = move.kind === 'party_payment' ? t('acs.fx.memo.in', 'قبض من «{party}» في «{section}»', vars) : t('acs.fx.memo.out', 'صرف لـ«{party}» في «{section}»', vars);
  return move.reverses ? t('acs.fx.memo.reversal', 'إلغاء {memo}', { memo: base }) : base;
}

export function fxEntries(statement: FxStatement, back: string): LinkedEntry[] {
  return statement.rows.map((move) => ({
    date: move.onDate,
    doc: move.entry.docNo ?? '',
    memo: fxMemo(move),
    debit: move.amount > 0n ? move.amount : 0n,
    credit: move.amount < 0n ? -move.amount : 0n,
    href: sheetHref(move.entry.section, move.entry.partyId, back),
  }));
}

export default function FxBoxPage() {
  const location = useLocation();
  const session = useSession();
  const orgId = session.status === 'ready' ? session.workspace.orgId : 'none';
  const [period, setPeriod] = useState(defaultPeriod);
  const load = useCallback(() => loadFxStatement(period.from, period.to), [period]);
  const statement = useLoad(load, `${orgId}|${period.from}|${period.to}`);
  const data = statement.data;
  const header = (
    <>
      <BackLink to="/accounts" label={t('acs.back.hub', 'رجوع إلى الحسابات')} />
      <PageHeader title={data?.box ? data.box.name : t('acs.fx.box', 'صندوق الدولار')} subtitle={t('acs.fx.box.subtitle', 'قبض الحسابات بالدولار وصرفها، بالدولار وحده.')} />
    </>
  );
  if (statement.error instanceof NotConnectedError) {
    const { title, detail } = describeError(statement.error);
    return (
      <div className="flex flex-col gap-4">
        {header}
        <Notice tone="info" title={title}>
          {detail}
        </Notice>
      </div>
    );
  }
  if (data && data.box === null) {
    return (
      <div className="flex flex-col gap-4">
        {header}
        <Notice tone="info" title={t('acs.fx.none.title', 'لا صندوق دولار في هذه المنشأة بعد')}>
          {t('acs.fx.none.detail', 'يُنشأ «صندوق الدولار» مع أوّل قبض أو دفع بالدولار من ورقة حساب بالدولار.')}
        </Notice>
      </div>
    );
  }
  const box = data?.box ?? null;
  return (
    <div className="flex flex-col gap-4" data-print-area>
      {header}
      <PeriodFilter from={period.from} to={period.to} onApply={setPeriod} />
      {isMissingFunction(statement.error) ? (
        <SectionsMissing />
      ) : statement.error ? (
        <LoadFailed what={t('acs.fx.box', 'صندوق الدولار')} error={statement.error} onRetry={statement.retry} />
      ) : !data || !box ? (
        <Loading />
      ) : (
        <>
          {data.closing < 0n ? <Notice tone="warning" title={t('cash.negative.title.now', 'رصيد الصندوق سالب')} /> : null}
          <LedgerTable
            caption={t('acs.fx.statement', 'كشف «{name}» بالدولار', { name: box.name })}
            entries={fxEntries(data, `${location.pathname}${location.search}`)}
            opening={data.opening}
            decimals={2}
            sides={fxSides()}
            exporting={{ exportScope: t('export.scope.period', 'من {from} إلى {to}', { from: fmtDay(data.from), to: fmtDay(data.to) }) }}
          />
        </>
      )}
    </div>
  );
}
