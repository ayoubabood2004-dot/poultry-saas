import { HandCoins } from 'lucide-react';
import { useCallback, useDeferredValue, useId, useState } from 'react';
import { flushSync } from 'react-dom';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { PageHeader } from '../../../components/PageHeader';
import { Button } from '../../../components/ui/Button';
import { DataTable, type Column, type FooterRow, type TableExport } from '../../../components/ui/DataTable';
import { Field } from '../../../components/ui/Field';
import { LoadFailed } from '../../../components/ui/LoadFailed';
import { Notice } from '../../../components/ui/Notice';
import { toast } from '../../../components/ui/Toast';
import type { Fils } from '../../../domain/money';
import { can } from '../../../domain/permissions';
import { describeError, NotConnectedError } from '../../../lib/errors';
import { fmtCounted, fmtInt, fmtPhone } from '../../../lib/format';
import { t } from '../../../lib/i18n';
import { isMissingFunction, loadRegister, type RegisterCursor, type RegisterPage as Page, type RegisterRow } from '../../../lib/repo/register';
import { useSession } from '../../../lib/session';
import { useLoad } from '../../../lib/useLoad';
import { statementPath } from '../debts/DebtsPage';
import { money, moneyText } from '../papers';

// سجلّ العملاء (عقد 0042 د، كلمة المالك 2026-12-05: «لنا | له | ما تبقى»، وجلال: كم سدّدنا وكم علينا): جدول لكلّ جهة لها حركة حتى اليوم بأرقام الخادم
// (parties_register): «لنا» مجموع ما عليها، و«له» مجموع ما لها، و«ما تبقى» الفرق بكلمته «لنا» أو «علينا» (الرقم أوّلاً فتصطفّ آحاد العمود). والمجموع من
// totals لكلّ الجهات المطابقة للبحث (لا للصفحة المحمّلة)، و«ما تبقى» فيه سطران «لنا عند الناس» و«علينا للناس» كما أرسلهما الخادم بلا حساب في الشاشة.
// وعلى الهاتف (مراجعة 0042، مقيس في Chromium بعرض 390): الهاتف تحت الاسم في خلية «الجهة» لا عموداً قبل المال (كان «ما تبقى» خارج الإطار كلّه)، وسطر
// «لنا عند الناس · علينا للناس» فوق الجدول من totals نفسها يُرى بلا سحب على أيّ عرض، و«سند قبض» آخر عمود.
// الصفّ يفتح كشف الجهة، و«سند قبض» لكلّ صفّ يفتح السند باسمها؛ والبحث في الرابط (?q=) فالرجوع من الكشف أو السند يعيد القائمة كما كانت. والخادم بلا
// الدالّة بعد (الهجرة لم تُطبَّق): جملة تقول ذلك بدل «تعذّر» يُعاد أبداً.

/** طريق السجلّ ببحثه (رجوع الكشف والسند إليه). */
export function registerPath(search: string): string {
  const params = new URLSearchParams();
  if (search) params.set('q', search);
  const query = params.toString();
  return query ? `/accounts/register?${query}` : '/accounts/register';
}

/** «سند قبض» لجهة (أو بلا جهة: يبدأ بالبحث)، والرجوع إلى حيث بدأ. */
export function receiptPath(partyId: string | null, back: string): string {
  const params = new URLSearchParams();
  if (partyId) params.set('party', partyId);
  params.set('back', back);
  return `/accounts/receipt/new?${params.toString()}`;
}

/**
 * «ما تبقى» بكلمته (عقد 0042 د): الموجب «لنا» والسالب «علينا» بلا إشارة، والرقم أوّلاً (طرف الخلية الأيمن) فتصطفّ آحاد العمود والكلمة بعده؛ والصفر «—».
 * الكلمة مكتوبة دائماً واللون لا يُعتمد عليه.
 */
export function Remaining({ amount }: { amount: Fils }) {
  if (amount === 0n) return <>{t('file.none', '—')}</>;
  return (
    <span className="inline-flex items-center gap-1.5" data-action="remaining" data-side={amount > 0n ? 'ours' : 'theirs'}>
      {money(amount < 0n ? -amount : amount)}
      <span className="text-sm font-semibold">{amount > 0n ? t('register.ours', 'لنا') : t('register.theirs', 'علينا')}</span>
    </span>
  );
}

/** عدد الجهات بصيغة المعدود («جهة واحدة»، «جهتان»، «5 جهات»)، بمفاتيح قائمة الذمم نفسها. */
export const partiesText = (n: number): string =>
  fmtCounted(BigInt(n) * 1000n, t('debts.party', 'جهة'), { one: t('debts.party.one', 'جهة واحدة'), two: t('debts.party.two', 'جهتان'), few: t('debts.party.few', 'جهات'), many: t('debts.party.many', 'جهة') });

/** صفحات تُلحق بالأولى بلا تكرار جهة. */
export function mergeRegister(first: readonly RegisterRow[], extra: readonly RegisterRow[]): RegisterRow[] {
  const seen = new Set<string>();
  const rows: RegisterRow[] = [];
  for (const row of [...first, ...extra]) {
    if (seen.has(row.partyId)) continue;
    seen.add(row.partyId);
    rows.push(row);
  }
  return rows;
}

const PILL = 'inline-flex h-9 items-center rounded-full border border-line-strong px-4 text-sm font-semibold hover:bg-surface-2';

export function RegisterTable({
  page,
  rows,
  back,
  searching,
  canReceive,
  onOpen,
  exporting,
}: {
  page: Pick<Page, 'totals'>;
  rows: readonly RegisterRow[];
  /** طريق الرجوع من الكشف والسند إلى السجلّ. */
  back: string;
  /** بحث مكتوب: الجدول الفارغ يقول «لا جهة بهذا البحث» لا «لا حركة بعد». */
  searching: boolean;
  /** «سند قبض» لكلّ صفّ لمن يسجّل القبض. */
  canReceive: boolean;
  onOpen: (row: RegisterRow) => void;
  /** التصدير: البحث نطاقاً، وتحميل كلّ صفحات السجلّ (عقد المرحلة ٢ «ت»: «سجلّ العملاء» كلّه). */
  exporting?: TableExport;
}) {
  const { totals } = page;
  const columns: Column<RegisterRow>[] = [
    {
      key: 'name',
      header: t('debts.col.party', 'الجهة'),
      sticky: true,
      cell: (row) => (
        <>
          <Link to={statementPath(row.partyId, back)} className="font-medium text-brand-700 hover:underline dark:text-brand-200" data-action="party-link">
            {row.name}
          </Link>
          {row.phone ? (
            <span className="block text-sm text-ink-muted">
              <bdi dir="ltr">{fmtPhone(row.phone)}</bdi>
            </span>
          ) : null}
        </>
      ),
    },
    { key: 'debit', header: t('register.col.debit', 'لنا'), kind: 'number', cell: (row) => money(row.debit), total: money(totals.debit) },
    { key: 'credit', header: t('register.col.credit', 'له'), kind: 'number', cell: (row) => money(row.credit), total: money(totals.credit) },
    { key: 'balance', header: t('register.col.balance', 'ما تبقى'), kind: 'number', cell: (row) => <Remaining amount={row.balance} /> },
    ...(canReceive
      ? [
          {
            key: 'actions',
            header: t('org.col.actions', 'إجراءات'),
            cell: (row: RegisterRow) => (
              <Link to={receiptPath(row.partyId, back)} className={PILL} data-action="row-receipt">
                {t('voucher.receipt', 'سند قبض')}
              </Link>
            ),
          },
        ]
      : []),
  ];
  // «ما تبقى» للجميع سطران من الخادم: لنا عند الناس (مجموع الموجب) وعلينا لهم (مجموع السالب)، فلا يُطرح هنا شيء من شيء.
  const footers: FooterRow[] = [
    { key: 'receivable', label: t('home.accounts.receivable', 'لنا عند الناس'), cells: { balance: <Remaining amount={totals.receivable} /> } },
    { key: 'payable', label: t('home.accounts.payable', 'علينا للناس'), cells: { balance: <Remaining amount={-totals.payable} /> } },
  ];
  return (
    <>
      {/* الخلاصة فوق الجدول: على الهاتف عمود «ما تبقى» وسطرا مجموعه خارج الإطار حتى يُسحب، وهذا السطر يُرى بلا سحب. وعلى الهاتف نصفاه سطران
          (سطرٌ يلتفّ بعرض 360 أبقى «·» معلّقاً في آخره)، ومن عرض sm سطر واحد بينهما «·». */}
      <p className="flex flex-col flex-wrap gap-x-2 gap-y-1 font-semibold sm:flex-row sm:items-center" data-action="register-summary">
        <span className="whitespace-nowrap" data-action="summary-ours">
          {t('register.summary.ours', 'لنا عند الناس {amount}', { amount: moneyText(totals.receivable) })}
        </span>
        <span aria-hidden="true" className="hidden sm:block">
          ·
        </span>
        <span className="whitespace-nowrap" data-action="summary-theirs">
          {t('register.summary.theirs', 'علينا للناس {amount}', { amount: moneyText(totals.payable) })}
        </span>
      </p>
      <DataTable
        caption={t('register.caption', 'سجلّ العملاء: لكلّ جهة لنا وله وما تبقى')}
        columns={columns}
        rows={rows}
        rowKey={(row) => row.partyId}
        empty={searching ? t('register.empty.search', 'لا جهة بهذا الاسم أو الهاتف.') : t('register.empty', 'لا جهة لها حركة حتى اليوم.')}
        totalLabel={t('register.total.label', 'المجموع ({parties})', { parties: partiesText(totals.parties) })}
        footers={footers}
        onRowClick={onOpen}
        {...exporting}
      />
    </>
  );
}

/** الخادم بلا parties_register بعد: جملة ثابتة وطريقان قائمان، لا «تعذّر» يُعاد. */
export function RegisterMissing() {
  return (
    <div data-action="register-missing">
      <Notice
        tone="info"
        title={t('register.missing.title', 'سجلّ العملاء لم يُفعَّل على الخادم بعد')}
        action={
          <span className="flex flex-wrap gap-2">
            <Link to="/accounts/parties" className={PILL} data-action="missing-parties">
              {t('hub.parties', 'كلّ الجهات')}
            </Link>
            <Link to="/accounts/debts" className={PILL} data-action="missing-debts">
              {t('debts.title', 'الذمم')}
            </Link>
          </span>
        }
      >
        {t('register.missing.detail', 'يعمل حين تُحدَّث قاعدة البيانات. إلى ذلك الحين: رصيد كلّ جهة في «كلّ الجهات»، ومن لنا عندهم ومن علينا لهم في «الذمم».')}
      </Notice>
    </div>
  );
}

export default function RegisterPage() {
  const session = useSession();
  const workspace = session.status === 'ready' ? session.workspace : null;
  const canReceive = workspace ? can(workspace.role, 'payment.post') : false;
  const location = useLocation();
  const navigate = useNavigate();
  const searchId = useId();
  // البحث يبدأ بما في الرابط ويُكتب فيه مع كلّ حرف (الحقل لا ينتظر الرابط فلا يقفز المؤشّر).
  const [search, setSearch] = useState(() => new URLSearchParams(location.search).get('q') ?? '');
  const deferred = useDeferredValue(search);
  const key = `${workspace?.orgId ?? 'none'}|${deferred}`;
  const query = useCallback((after: RegisterCursor | null) => loadRegister({ search: deferred, after }), [deferred]);
  const loadFirst = useCallback(() => query(null), [query]);
  const first = useLoad(loadFirst, key);
  // صفحات «حمّل المزيد» لهذا البحث وحده (بحث جديد يبدأ من الأولى).
  const [more, setMore] = useState<{ key: string; rows: readonly RegisterRow[]; next: RegisterCursor | null } | null>(null);
  const [loadingMore, setLoadingMore] = useState(false);
  const extra = more?.key === key ? more : null;
  const rows = first.data ? mergeRegister(first.data.rows, extra?.rows ?? []) : [];
  const next = extra ? extra.next : (first.data?.next ?? null);
  const back = registerPath(search);
  const loadMore = () => {
    if (!next || loadingMore) return;
    setLoadingMore(true);
    query(next)
      .then(
        (page) => setMore({ key, rows: [...(extra?.rows ?? []), ...page.rows], next: page.next }),
        (error: unknown) => {
          const { title, detail } = describeError(error, 'read');
          toast({ tone: 'danger', title, detail });
        },
      )
      .finally(() => setLoadingMore(false));
  };
  // التصدير: باقي صفحات السجلّ بالقارئ نفسه ثمّ تُرسم كلّها (flushSync) فيقرأها الملفّ.
  const exportAll = async () => {
    let loaded = extra?.rows ?? [];
    for (let after = next; after; ) {
      const page = await query(after);
      loaded = [...loaded, ...page.rows];
      after = page.next;
    }
    flushSync(() => setMore({ key, rows: loaded, next: null }));
  };
  const header = (
    <PageHeader
      title={t('register.title', 'سجلّ العملاء')}
      subtitle={t('register.subtitle', 'كلّ جهة لها حركة حتى اليوم: «لنا» مجموع ما عليها، و«له» مجموع ما لها، و«ما تبقى» الفرق بينهما.')}
      actions={
        canReceive ? (
          <Link to={receiptPath(null, back)} className="inline-flex h-11 items-center gap-2 rounded-full bg-brand-600 px-5 font-semibold text-white shadow-soft hover:bg-brand-700" data-action="new-receipt">
            <HandCoins aria-hidden="true" className="size-5" />
            {t('voucher.receipt', 'سند قبض')}
          </Link>
        ) : undefined
      }
    />
  );
  if (first.error instanceof NotConnectedError) {
    const { title, detail } = describeError(first.error);
    return (
      <div className="flex flex-col gap-4">
        {header}
        <Notice tone="info" title={title}>
          {detail}
        </Notice>
      </div>
    );
  }
  return (
    <div className="flex flex-col gap-4">
      {header}
      <div className="grid gap-3 sm:grid-cols-2">
        <Field id={searchId} label={t('accounts.search', 'ابحث بالاسم أو الهاتف')}>
          <input
            id={searchId}
            type="search"
            className="input"
            value={search}
            onChange={(event) => {
              setSearch(event.target.value);
              navigate({ search: event.target.value ? `?${new URLSearchParams({ q: event.target.value }).toString()}` : '' }, { replace: true });
            }}
            autoComplete="off"
            data-action="register-search"
          />
        </Field>
      </div>
      {isMissingFunction(first.error) ? (
        <RegisterMissing />
      ) : first.error ? (
        <LoadFailed what={t('register.what', 'سجلّ العملاء')} error={first.error} onRetry={first.retry} />
      ) : !first.data ? (
        <p role="status" className="py-6 text-center text-sm text-ink-muted">
          {t('page.loading', 'جارٍ الفتح…')}
        </p>
      ) : (
        <>
          <RegisterTable
            page={first.data}
            rows={rows}
            back={back}
            searching={deferred.trim() !== ''}
            canReceive={canReceive}
            onOpen={(row) => navigate(statementPath(row.partyId, back))}
            exporting={{ exportScope: deferred.trim() ? t('export.scope.search', 'البحث: «{text}»', { text: deferred.trim() }) : undefined, exportAll }}
          />
          <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-ink-muted">
            <span data-action="register-count">{t('items.count', '{shown} من المجموع {total}', { shown: fmtInt(rows.length), total: fmtInt(first.data.totals.parties) })}</span>
            {next ? (
              <Button size="sm" variant="secondary" busy={loadingMore} onClick={loadMore} data-action="more-register">
                {t('items.more', 'حمّل المزيد')}
              </Button>
            ) : null}
          </div>
        </>
      )}
    </div>
  );
}
