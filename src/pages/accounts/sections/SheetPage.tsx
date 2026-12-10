import { useCallback, useId, useState, type ReactNode } from 'react';
import { useLocation, useParams } from 'react-router-dom';
import { PageHeader } from '../../../components/PageHeader';
import { Button } from '../../../components/ui/Button';
import { DataTable, Num, type Column } from '../../../components/ui/DataTable';
import { LoadFailed } from '../../../components/ui/LoadFailed';
import { Notice } from '../../../components/ui/Notice';
import { toast } from '../../../components/ui/Toast';
import type { Section } from '../../../domain/accountLines';
import { describeError, NotConnectedError } from '../../../lib/errors';
import { fmtDay, fmtInt } from '../../../lib/format';
import { t } from '../../../lib/i18n';
import { isMissingFunction, loadAccountSheet, type AccountSheet, type SheetLine, type SheetRow } from '../../../lib/repo/register';
import { useSession } from '../../../lib/session';
import { useLoad } from '../../../lib/useLoad';
import { BackLink, backTarget, DocText } from '../papers';
import { PaymentDialog, VoidDialog } from '../shared';
import { asPartyRow, FxPaymentDialog, OpeningDialog, PriceDialog, TransferDialog, voidPlan, type VoidPlan } from './dialogs';
import { LineDialog } from './LineDialog';
import { SectionPills } from './SectionPage';
import { currencyLabel, FX_BOX_PATH, linesText, moneyIn, pendingText, qtyPriceText, rowNote, sectionLabel, sectionOfParam, sectionPath, SideMoney, sideText } from './text';
import { Loading, SectionsMissing, Stats } from './ui';
import './sheet.css';

// ورقة الحساب (عقد 0044، الشاشات ٣) كورقة المالك: «الحساب الكلي» فوق الجدول (الرصيد بخطّ كبير، ومجموع «لنا» و«له»، والباقي، وللدولار «بالدينار»
// لما له سعر صرف وعدد السطور بلا سعر)، ثمّ الجدول الرسميّ «السيد: …» بالأعمدة ت | لنا | له | الرصيد | العدد/السعر | التاريخ | الملاحظات. الرصيد
// الجاري لكلّ صفّ من الخادم (لا جمع في الشاشة)، وصفّ الباقي مظلّل بلا مبلغ، والملغى مشطوب ويتبعه صفّ إلغائه. الملاحظة تُبنى من بيانات الصفّ
// (text.tsx: rowNote)، وفي خليتها «سعّر» للباقي و«ألغِ» بنافذة تسمّي ما سيحدث (dialogs.tsx: voidPlan). والأزرار فوق: «سطر جديد»، «قبض»، «صرف»،
// «رصيد سابق» (إن لم يوجد)، «نقل». القبض والصرف بالدينار بنافذة الحسابات القائمة بدفتر القسم، وبالدولار إلى «صندوق الدولار». والنوافذ بتاريخ تأخذ
// قارئ الورقة (load) لتقرأها من الخادم قبل الحفظ حين تُعرض من نسخة الجهاز (copiedForm).

type SheetDialog =
  | { kind: 'line' }
  | { kind: 'cash'; payment: 'payment' | 'payout' }
  | { kind: 'fx'; direction: 1 | -1 }
  | { kind: 'opening' }
  | { kind: 'transfer' }
  | { kind: 'price'; line: SheetLine }
  | { kind: 'void'; plan: VoidPlan };

/** المبلغ بعملة الحساب في رأس عموده. */
const moneyHeader = (side: 'ours' | 'theirs' | 'balance', sheet: AccountSheet): string => {
  const currency = currencyLabel(sheet.currency);
  if (side === 'ours') return t('acs.col.ours', 'لنا ({currency})', { currency });
  if (side === 'theirs') return t('acs.col.theirs', 'له ({currency})', { currency });
  return t('acs.col.balance.in', 'الرصيد ({currency})', { currency });
};

/** الصفّ الملغى مشطوب (المبلغ والعدد والسعر)، وملاحظته تقول «أُلغي» وسببه فتبقى مقروءة. */
const struck = (row: SheetRow, node: ReactNode): ReactNode => (row.status === 'void' && node !== null && node !== '' ? <s>{node}</s> : node);

function voidBlockText(block: NonNullable<SheetLine['voidBlock']>): string {
  return block === 'flock_closed' ? t('acs.void.block.flock_closed', 'لا يُلغى هنا: الوجبة مغلقة؛ أعِد فتحها أوّلاً.') : t('acs.void.block.period_locked', 'لا يُلغى هنا: يومه في فترة مقفلة.');
}

/** «سعّر» للباقي الحيّ، و«ألغِ» لما يُلغى من الورقة، وسبب المنع لسطر لا يُلغى (على الشاشة وحدها: الأزرار لا تُطبع ولا تُصدَّر). */
function RowActions({ sheet, row, onPrice, onVoid }: { sheet: AccountSheet; row: SheetRow; onPrice: (line: SheetLine) => void; onVoid: (plan: VoidPlan) => void }) {
  const line = row.line;
  const live = row.status === 'live' && !row.reverses && !row.reversed;
  const price = live && row.pending && line !== null && line.canPrice && !sheet.party.archived ? line : null;
  const plan = voidPlan(sheet, row);
  const blocked = live && line !== null && !line.canVoid ? line.voidBlock : null;
  if (price === null && plan === null && blocked === null) return null;
  return (
    <span className="mt-1 flex flex-wrap items-center gap-2" data-print="hide">
      {price ? (
        <Button size="sm" variant="secondary" onClick={() => onPrice(price)} data-action="acs-price">
          {t('acs.price.action', 'سعّر')}
        </Button>
      ) : null}
      {plan ? (
        <Button size="sm" variant="ghost" onClick={() => onVoid(plan)} data-action="acs-void">
          {t('void.confirm', 'ألغِ')}
        </Button>
      ) : null}
      {blocked ? (
        <span className="text-xs text-ink-muted" data-action="acs-void-block">
          {voidBlockText(blocked)}
        </span>
      ) : null}
    </span>
  );
}

export function SheetTable({ sheet, onPrice, onVoid }: { sheet: AccountSheet; onPrice: (line: SheetLine) => void; onVoid: (plan: VoidPlan) => void }) {
  const currency = sheet.currency;
  const money = (row: SheetRow, amount: bigint | null) => (amount === null || amount === 0n ? null : struck(row, <Num>{moneyIn(amount, currency)}</Num>));
  const columns: Column<SheetRow>[] = [
    { key: 'n', header: t('acs.col.n', 'ت'), kind: 'number', cell: (row) => <Num>{fmtInt(row.n)}</Num> },
    { key: 'ours', header: moneyHeader('ours', sheet), kind: 'number', cell: (row) => money(row, row.debit) },
    { key: 'theirs', header: moneyHeader('theirs', sheet), kind: 'number', cell: (row) => money(row, row.credit) },
    { key: 'balance', header: moneyHeader('balance', sheet), kind: 'number', cell: (row) => <SideMoney amount={row.balance} currency={currency} /> },
    { key: 'qty', header: t('acs.col.qty_price', 'العدد/السعر'), wrap: true, cell: (row) => (row.line ? struck(row, qtyPriceText(row.line, currency)) : null) },
    { key: 'date', header: t('ledger.date', 'التاريخ'), cell: (row) => <Num>{fmtDay(row.onDate)}</Num> },
    {
      key: 'note',
      header: t('acs.col.notes', 'الملاحظات'),
      wrap: true,
      cell: (row) => (
        <>
          <DocText text={rowNote(row, currency)} />
          <RowActions sheet={sheet} row={row} onPrice={onPrice} onVoid={onVoid} />
        </>
      ),
    },
  ];
  const name = sheet.party.name;
  const section = sectionLabel(sheet.section.code);
  return (
    <DataTable
      variant="official"
      title={t('acs.sheet.table', 'السيد: {name}', { name })}
      titleLevel={2}
      caption={t('acs.sheet.caption', 'ورقة حساب «{name}» في «{section}»', { name, section })}
      columns={columns}
      rows={sheet.rows}
      rowKey={(row) => row.key}
      rowTone={(row) => (row.pending && row.status === 'live' ? 'warn' : null)}
      empty={sheet.party.archived ? t('acs.sheet.empty.archived', 'لا سطر في هذا الحساب.') : t('acs.sheet.empty', 'لا سطر في هذا الحساب بعد. أضف أوّل سطر بـ«سطر جديد».')}
      exportScope={t('acs.sheet.scope', '«{section}»، بال{currency}', { section, currency: currencyLabel(currency) })}
    />
  );
}

/** «الحساب الكلي»: كلّ ما حتى اليوم من الخادم (بلا الملغى وعكسه). */
export function SheetTotal({ sheet }: { sheet: AccountSheet }) {
  const titleId = useId();
  const { summary, currency } = sheet;
  const amount = (value: bigint) => t('acs.money', '{amount} {currency}', { amount: moneyIn(value, currency), currency: currencyLabel(currency) });
  const stats = [
    { key: 'debit', label: t('acs.sheet.debit', 'مجموع «لنا»'), value: amount(summary.debit) },
    { key: 'credit', label: t('acs.sheet.credit', 'مجموع «له»'), value: amount(summary.credit) },
    { key: 'pending', label: t('acs.sheet.pending', 'الباقي بلا سعر'), value: pendingText(summary) },
    ...(currency === 'USD'
      ? [
          {
            key: 'converted',
            label: t('acs.sheet.converted', 'بالدينار (لما له سعر صرف)'),
            value: summary.converted === null ? '—' : sideText(summary.converted, 'IQD'),
          },
        ]
      : []),
  ];
  return (
    <section className="card flex flex-col gap-3 p-4" aria-labelledby={titleId} data-action="acs-total">
      <h2 id={titleId} className="text-sm text-ink-muted">
        {t('acs.sheet.total', 'الحساب الكلي')}
      </h2>
      <p className="text-2xl font-semibold tabular-nums" data-action="acs-total-balance">
        {sideText(summary.balance, currency)}
      </p>
      <Stats stats={stats} action="acs-total-stats" />
      {currency === 'USD' && summary.unrated > 0 ? (
        <p className="text-sm text-ink-muted" data-action="acs-total-unrated">
          {t('acs.sheet.unrated', '{lines} بلا سعر صرف', { lines: linesText(summary.unrated) })}
        </p>
      ) : null}
    </section>
  );
}

/** اسم وجهة الرجوع (UIF-7): «صندوق الدولار» حين جاءت الورقة منه، وإلّا القسم. */
export function backLabel(back: string, section: Section): string {
  return back === FX_BOX_PATH || back.startsWith(`${FX_BOX_PATH}?`) ? t('acs.back.fx_box', 'رجوع إلى «صندوق الدولار»') : t('acs.back.section', 'رجوع إلى «{section}»', { section: sectionLabel(section) });
}

export default function SheetPage() {
  const params = useParams();
  const section = sectionOfParam(params.section);
  const partyId = params.partyId ?? '';
  const location = useLocation();
  const session = useSession();
  const orgId = session.status === 'ready' ? session.workspace.orgId : 'none';
  const [dialog, setDialog] = useState<SheetDialog | null>(null);
  const load = useCallback(() => (section ? loadAccountSheet(partyId, section, null) : Promise.reject(new Error('section_unknown'))), [partyId, section]);
  const sheet = useLoad(load, `${orgId}|${section ?? ''}|${partyId}`);
  if (!section) return <Notice tone="info" title={t('acs.section.unknown', 'لا قسم بهذا الاسم في الحسابات.')} />;
  const back = backTarget(new URLSearchParams(location.search).get('back'), sectionPath(section));
  const data = sheet.data;
  // الإغلاق بعد رفضٍ أو نتيجة مجهولة يقرأ الورقة (UIF-4): رفضٌ يقول «حدّث الورقة» لا يتكرّر بنسختها القديمة.
  const close = (reread = false) => {
    setDialog(null);
    if (reread) sheet.retry();
  };
  const saved = () => {
    setDialog(null);
    sheet.retry();
  };
  const header = (
    <>
      <BackLink to={back} label={backLabel(back, section)} />
      <PageHeader
        title={data ? t('acs.sheet.page', 'حساب «{name}»', { name: data.party.name }) : sectionLabel(section)}
        subtitle={data ? t('acs.sheet.subtitle', 'في «{section}»، بال{currency}', { section: sectionLabel(section), currency: currencyLabel(data.currency) }) : undefined}
        actions={
          data ? (
            <>
              {data.party.archived ? null : (
                <Button onClick={() => setDialog({ kind: 'line' })} data-action="acs-new-line" data-print="hide">
                  {t('acs.line.new', 'سطر جديد')}
                </Button>
              )}
              <Button variant="secondary" onClick={() => setDialog(data.currency === 'IQD' ? { kind: 'cash', payment: 'payment' } : { kind: 'fx', direction: -1 })} data-action="acs-receive" data-print="hide">
                {t('acs.receive', 'قبض')}
              </Button>
              <Button variant="secondary" onClick={() => setDialog(data.currency === 'IQD' ? { kind: 'cash', payment: 'payout' } : { kind: 'fx', direction: 1 })} data-action="acs-pay" data-print="hide">
                {t('acs.pay', 'صرف')}
              </Button>
              {!data.summary.openingExists && !data.party.archived ? (
                <Button variant="secondary" onClick={() => setDialog({ kind: 'opening' })} data-action="acs-opening" data-print="hide">
                  {t('acs.opening', 'رصيد سابق')}
                </Button>
              ) : null}
              {data.party.archived ? null : (
                <Button variant="secondary" onClick={() => setDialog({ kind: 'transfer' })} data-action="acs-transfer" data-print="hide">
                  {t('acs.transfer', 'نقل')}
                </Button>
              )}
            </>
          ) : undefined
        }
      />
      <SectionPills current={section} />
    </>
  );
  if (sheet.error instanceof NotConnectedError) {
    const { title, detail } = describeError(sheet.error);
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
    <div className="flex flex-col gap-4" data-print-area>
      {header}
      {isMissingFunction(sheet.error) ? (
        <SectionsMissing />
      ) : sheet.error ? (
        <LoadFailed what={t('acs.sheet.what', 'ورقة الحساب')} error={sheet.error} onRetry={sheet.retry} />
      ) : !data ? (
        <Loading />
      ) : (
        <>
          {data.party.archived ? (
            <div data-print="hide">
              <Notice tone="warning" title={t('acs.sheet.archived.accepts', 'الجهة مؤرشفة: تقبل القبض والصرف والإلغاء، ولا يُكتب لها سطر ولا رصيد سابق ولا نقل حتى تُعاد.')} />
            </div>
          ) : null}
          <SheetTotal sheet={data} />
          <SheetTable sheet={data} onPrice={(line) => setDialog({ kind: 'price', line })} onVoid={(plan) => setDialog({ kind: 'void', plan })} />
        </>
      )}
      {data && dialog?.kind === 'line' ? <LineDialog sheet={data} reload={load} onClose={close} onSaved={saved} /> : null}
      {data && dialog?.kind === 'cash' ? <PaymentDialog kind={dialog.payment} party={asPartyRow(data.party)} bookId={data.section.bookId} onClose={() => close()} onPosted={saved} /> : null}
      {data && dialog?.kind === 'fx' ? <FxPaymentDialog sheet={data} reload={load} direction={dialog.direction} onClose={close} onSaved={saved} /> : null}
      {data && dialog?.kind === 'opening' ? <OpeningDialog sheet={data} reload={load} onClose={close} onSaved={saved} /> : null}
      {data && dialog?.kind === 'transfer' ? <TransferDialog sheet={data} reload={load} onClose={close} onSaved={saved} /> : null}
      {data && dialog?.kind === 'price' ? <PriceDialog sheet={data} reload={load} line={dialog.line} onClose={close} onSaved={saved} /> : null}
      {dialog?.kind === 'void' ? (
        <VoidDialog
          slot={dialog.plan.slot}
          title={dialog.plan.title}
          consequence={dialog.plan.consequence}
          run={dialog.plan.run}
          onClose={() => close()}
          onDone={() => {
            toast({ tone: 'success', title: t('void.done', 'أُلغيت الحركة') });
            saved();
          }}
        />
      ) : null}
    </div>
  );
}
