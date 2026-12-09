import { useCallback, useDeferredValue, useId, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { PageHeader } from '../../../components/PageHeader';
import { Button } from '../../../components/ui/Button';
import { DataTable, Num, type Column } from '../../../components/ui/DataTable';
import { Field } from '../../../components/ui/Field';
import { LoadFailed } from '../../../components/ui/LoadFailed';
import { Notice } from '../../../components/ui/Notice';
import { CURRENCIES, SECTIONS, type Section } from '../../../domain/accountLines';
import type { Day } from '../../../domain/dates';
import { describeError, NotConnectedError } from '../../../lib/errors';
import { fmtDay, fmtInt, fmtPhone } from '../../../lib/format';
import { t } from '../../../lib/i18n';
import { isMissingFunction, loadSectionAccounts, type AccountRow, type CurrencyTotals } from '../../../lib/repo/register';
import { useSession } from '../../../lib/session';
import { useLoad } from '../../../lib/useLoad';
import { BackLink } from '../papers';
import { NewAccountDialog } from './dialogs';
import { currencyLabel, moneyIn, sectionLabel, sectionOfParam, sectionPath, sheetHref, SideMoney, sixthLabel } from './text';
import { Loading, SectionsMissing, Stats } from './ui';

// قسمٌ من «الحسابات» (عقد 0044، الشاشات ٢): أقراص التنقّل بين الأقسام، ومجاميع القسم بكلّ عملة منفصلة («لنا عندهم | لهم علينا | الصافي» من الخادم
// بلا جمع في الشاشة)، وجدول الحسابات (الاسم | العملة | الرصيد | آخر سطر | باقٍ) والصفّ يفتح ورقة الحساب، والبحث بالاسم أو الهاتف في الرابط (?q=)
// فالرجوع من الورقة يعيد القائمة كما كانت، و«حساب جديد».

const PILL = 'inline-flex h-9 items-center rounded-full border border-line-strong px-4 text-sm font-semibold hover:bg-surface-2';
const PILL_ON = 'inline-flex h-9 items-center rounded-full border border-brand-200 bg-brand-50 px-4 text-sm font-semibold text-brand-900 dark:border-brand-500/30 dark:bg-brand-500/15 dark:text-brand-100';
const PILL_OFF = 'inline-flex h-9 items-center rounded-full border border-line px-4 text-sm text-ink-muted';

/** أقراص الأقسام: القسم الحاليّ مضاء (aria-current)، والسادس معطّل. */
export function SectionPills({ current }: { current: Section }) {
  return (
    <nav aria-label={t('acs.strip.title', 'الأقسام')} className="flex flex-wrap gap-2" data-print="hide" data-action="acs-pills">
      {SECTIONS.map((section) =>
        section === current ? (
          <span key={section} className={PILL_ON} aria-current="page" data-action="acs-pill" data-section={section}>
            {sectionLabel(section)}
          </span>
        ) : (
          <Link key={section} to={sectionPath(section)} className={PILL} data-action="acs-pill" data-section={section}>
            {sectionLabel(section)}
          </Link>
        ),
      )}
      <span className={PILL_OFF} aria-disabled="true" data-action="acs-pill" data-section="sixth">
        {sixthLabel()}
      </span>
    </nav>
  );
}

/** «لنا عندهم | لهم علينا | الصافي» لكلّ عملة فيها حسابات، والدولار لا يُجمع مع الدينار. */
export function SectionTotals({ totals }: { totals: CurrencyTotals }) {
  const shown = CURRENCIES.filter((currency) => totals[currency] !== null);
  return (
    <div className="flex flex-col gap-3" data-action="acs-totals">
      {shown.map((currency) => {
        const total = totals[currency];
        if (!total) return null;
        const tag = shown.length > 1 ? t('acs.totals.in', ' ({currency})', { currency: currencyLabel(currency) }) : '';
        return (
          <div key={currency} data-currency={currency}>
            <Stats
              stats={[
                { key: 'ours', label: t('acs.totals.ours', 'لنا عندهم{tag}', { tag }), value: <Num>{moneyIn(total.owedToUs, currency)}</Num> },
                { key: 'theirs', label: t('acs.totals.theirs', 'لهم علينا{tag}', { tag }), value: <Num>{moneyIn(total.owedByUs, currency)}</Num> },
                { key: 'net', label: t('acs.totals.net', 'الصافي{tag}', { tag }), value: <SideMoney amount={total.balance} currency={currency} /> },
              ]}
            />
          </div>
        );
      })}
    </div>
  );
}

/** طريق القسم ببحثه (رجوع الورقة إليه). */
export function sectionBack(section: Section, search: string): string {
  return search ? `${sectionPath(section)}?${new URLSearchParams({ q: search }).toString()}` : sectionPath(section);
}

function AccountsTable({ section, rows, back, searching, onOpen }: { section: Section; rows: readonly AccountRow[]; back: string; searching: boolean; onOpen: (row: AccountRow) => void }) {
  const columns: Column<AccountRow>[] = [
    {
      key: 'name',
      header: t('acs.col.name', 'الاسم'),
      sticky: true,
      cell: (row) => (
        <>
          <Link to={sheetHref(section, row.partyId, back)} className="font-medium text-brand-700 hover:underline dark:text-brand-200" data-action="acs-account">
            {row.archived ? t('acs.account.archived', '{name} (مؤرشفة)', { name: row.name }) : row.name}
          </Link>
          {row.phone ? (
            <span className="block text-sm text-ink-muted">
              <bdi dir="ltr">{fmtPhone(row.phone)}</bdi>
            </span>
          ) : null}
        </>
      ),
    },
    { key: 'currency', header: t('acs.col.currency', 'العملة'), cell: (row) => currencyLabel(row.currency) },
    { key: 'balance', header: t('acs.col.balance', 'الرصيد'), kind: 'number', cell: (row) => <SideMoney amount={row.balance} currency={row.currency} /> },
    { key: 'last', header: t('acs.col.last', 'آخر سطر'), cell: (row) => (row.lastOn ? <Num>{fmtDay(row.lastOn)}</Num> : '—') },
    { key: 'pending', header: t('acs.col.pending', 'باقٍ'), kind: 'number', cell: (row) => (row.pending > 0 ? <Num>{fmtInt(row.pending)}</Num> : null) },
  ];
  return (
    <DataTable
      caption={t('acs.accounts.caption', 'حسابات «{section}»: الرصيد وآخر سطر والباقي بلا سعر', { section: sectionLabel(section) })}
      columns={columns}
      rows={rows}
      rowKey={(row) => row.partyId}
      empty={searching ? t('acs.accounts.empty.search', 'لا حساب بهذا الاسم أو الهاتف.') : t('acs.accounts.empty', 'لا حساب في هذا القسم بعد. افتح أوّل حساب بـ«حساب جديد».')}
      onRowClick={onOpen}
    />
  );
}

export default function SectionPage() {
  const params = useParams();
  const section = sectionOfParam(params.section);
  const session = useSession();
  const orgId = session.status === 'ready' ? session.workspace.orgId : 'none';
  const location = useLocation();
  const navigate = useNavigate();
  const searchId = useId();
  const [search, setSearch] = useState(() => new URLSearchParams(location.search).get('q') ?? '');
  const deferred = useDeferredValue(search);
  // دفتر القسم لحظة فتح «حساب جديد» (الرصيد السابق بالدينار يُكتب فيه): القراءة تفرغ أثناء البحث فلا تُقرأ من جديد هنا.
  // «حساب جديد» بدفتر القسم ويوم الخادم (section_accounts.today: تاريخ الرصيد السابق الافتراضيّ وحدّه، UIF-5).
  const [adding, setAdding] = useState<{ bookId: string; today: Day } | null>(null);
  const load = useCallback(() => (section ? loadSectionAccounts(section, deferred) : Promise.reject(new Error('section_unknown'))), [section, deferred]);
  const accounts = useLoad(load, `${orgId}|${section ?? ''}|${deferred}`);
  if (!section) return <Notice tone="info" title={t('acs.section.unknown', 'لا قسم بهذا الاسم في الحسابات.')} />;
  const back = sectionBack(section, search.trim());
  const header = (
    <>
      <BackLink to="/accounts" label={t('acs.back.hub', 'رجوع إلى الحسابات')} />
      <PageHeader
        title={sectionLabel(section)}
        subtitle={t('acs.section.subtitle', 'حساب لكلّ شخص في هذا القسم: «لنا» ما عليه، و«له» ما له.')}
        actions={
          <Button onClick={() => (accounts.data ? setAdding({ bookId: accounts.data.section.bookId, today: accounts.data.today }) : undefined)} disabled={!accounts.data} data-action="acs-new-account">
            {t('acs.account.new', 'حساب جديد')}
          </Button>
        }
      />
      <SectionPills current={section} />
    </>
  );
  if (accounts.error instanceof NotConnectedError) {
    const { title, detail } = describeError(accounts.error);
    return (
      <div className="flex flex-col gap-4">
        {header}
        <Notice tone="info" title={title}>
          {detail}
        </Notice>
      </div>
    );
  }
  const searchField = (
    <div className="grid gap-3 sm:grid-cols-2">
      <Field id={searchId} label={t('accounts.search', 'ابحث بالاسم أو الهاتف')}>
        <input
          id={searchId}
          type="search"
          className="input"
          value={search}
          autoComplete="off"
          data-action="acs-search"
          onChange={(event) => {
            setSearch(event.target.value);
            navigate({ search: event.target.value ? `?${new URLSearchParams({ q: event.target.value }).toString()}` : '' }, { replace: true });
          }}
        />
      </Field>
    </div>
  );
  return (
    <div className="flex flex-col gap-4">
      {header}
      {isMissingFunction(accounts.error) ? (
        <SectionsMissing />
      ) : accounts.error ? (
        <>
          {searchField}
          <LoadFailed what={t('acs.accounts.what', 'حسابات القسم')} error={accounts.error} onRetry={accounts.retry} />
        </>
      ) : (
        <>
          {accounts.data ? <SectionTotals totals={accounts.data.totals} /> : null}
          {searchField}
          {accounts.data ? (
            <AccountsTable section={section} rows={accounts.data.accounts} back={back} searching={deferred.trim() !== ''} onOpen={(row) => navigate(sheetHref(section, row.partyId, back))} />
          ) : (
            <Loading />
          )}
        </>
      )}
      {adding ? <NewAccountDialog section={section} bookId={adding.bookId} today={adding.today} onClose={() => setAdding(null)} onOpened={(partyId) => navigate(sheetHref(section, partyId, back))} /> : null}
    </div>
  );
}
