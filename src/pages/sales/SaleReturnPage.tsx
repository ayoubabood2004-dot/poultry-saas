import { Trash2 } from 'lucide-react';
import { useCallback, useEffect, useRef, useState, type ReactNode, type Ref } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import { BackButton } from '../../components/ui/BackButton';
import { Button } from '../../components/ui/Button';
import { DataTable, Num, type Column } from '../../components/ui/DataTable';
import { Notice } from '../../components/ui/Notice';
import { amountInWords } from '../../domain/amountWords';
import type { Fils } from '../../domain/money';
import { can } from '../../domain/permissions';
import { fmtCounted, fmtDay, fmtMoney } from '../../lib/format';
import { t, Trans } from '../../lib/i18n';
import { LEDGER_KINDS, type LedgerKind } from '../../lib/repo/purchases';
import { loadSaleReturn, voidSaleReturn, type SaleRefund, type SaleReturn, type SaleReturnApplied, type SaleReturnExtra, type SaleReturnLine } from '../../lib/repo/sales';
import { useSession } from '../../lib/session';
import { useLoad } from '../../lib/useLoad';
import { backed, DocGate, DocSection, Hint, joinParts, money0, MoreMenu, PaperSlot, ReceiptTop, RetryBanner, useDocImage, useKept, useWide, VoidNotice, type DocImageSay, type MenuItem } from './docKit';
import { saleBack } from './SaleDocPage';
import { dinars, INVOICE_LOGO, lineQtyText, lineUnitLabel, PAPER_STYLE } from './saleParts';
import { docPage } from '../inventory/ItemLedger';
import { goodsText } from './SaleReturnDialog';
import { readVoidPending, ReasonVoidDialog, storeVoidPending } from './SaleVoidDialog';

// صفحة مرتجع البيع (/sales/returns/:id، عقد شاشات 0046 «أ» البند ٣): بطاقة إيصال بأسلوب الفاتورة (الرقم والحالة واليوم والزبون والفاتورة برابطها
// والمخزن)، والسطور جدولاً (المادّة | الكمية بوحدتها | المبلغ، والكلفة لمن يراها)، والمجاميع (المرتجع، وما رُدّ نقداً ومن أيّ صندوق، وما طُرح من
// الحساب)، و«أين ذهب ما طُرح» من توزيع قيده (applied بروابط مستنداتها، وleft_credit «بقي رصيداً للزبون»)؛ و«أرسل على واتساب» صورةً وPDF A5 من ورقته
// (كورقة الفاتورة، بـdata-capture)؛ و«⋯ ألغِ المرتجع» بسبب إلزاميّ حين يُلغى (can_void)، وإلّا جملة سببه. وإلغاء لم يُعرف جوابه يُحفظ بمرجعه وسببه
// (sessionStorage بمفتاح المستخدم والمنشأة والمرتجع، كإلغاء الفاتورة) ويُعاد بهما فلا يُلغى مرّتين؛ والنتيجة تقول ما رجع للصناديق وما بقي على الزبون.

const RETURNS_LIST = '/sales?view=returns';

/** مفتاح إلغاء المرتجع الذي لم يُعرف جوابه. */
const voidKey = (userId: string, orgId: string, returnId: string): string => `sales.return.void.pending:${userId}:${orgId}:${returnId}`;

/** الكلفة بكسور الفلس (_mul_div_round2): مرتبتان في كلّ خلية ومجموعها، فيصطفّ العمود. */
const money2 = (amount: Fils) => <Num>{fmtMoney(amount)}</Num>;

const returnTitle = (docNo: string): string => t('sales.return.paper.title_no', 'مرتجع مبيعات {no}', { no: docNo });
const paperTitle = (): string => t('sales.return.paper.title', 'مرتجع مبيعات');
const voidLabel = (): string => t('sales.return.void.confirm', 'ألغِ المرتجع');

/** صورة المرتجع لواتساب: اسم ملفّها وعنوانها (والطباعة)، وجملتا التنزيل وتعذّر التجهيز (useDocImage). */
const RETURN_IMAGE: DocImageSay<SaleReturn> = {
  name: (row) => `return-${row.docNo.replace(/[^\w-]+/gu, '-')}.png`,
  title: (row) => returnTitle(row.docNo),
  downloaded: (name) => t('sales.return.image.downloaded', 'حُفظت صورة المرتجع «{name}» في التنزيلات على هذا الجهاز.', { name }),
  failed: () => t('sales.return.image.failed', 'تعذّر تجهيز صورة المرتجع على هذا الجهاز. اطبعه أو احفظه PDF بدلاً من ذلك.'),
};

/** «أعد القراءة» بعد الإلغاء كزرّ صفحة الفاتورة: قراءة المرتجع من الخادم وحده (retry). */
function reread(onRetry: () => void): ReactNode {
  return (
    <Button size="sm" variant="secondary" className="sale-btn" onClick={onRetry} data-action="return-stale-reread">
      {t('saledoc.stale.retry', 'أعد القراءة')}
    </Button>
  );
}


/** المستند الذي يمنع الإلغاء (void_doc) رابطاً إلى صفحته إن كانت له صفحة (صفحات دفتر المادّة)، وإلّا رقمه. */
function voidDocPart(doc: NonNullable<SaleReturnExtra['voidDoc']>, back: string): ReactNode {
  const to = (LEDGER_KINDS as readonly string[]).includes(doc.kind) ? docPage({ kind: doc.kind as LedgerKind, docId: doc.id }) : null;
  return to ? (
    <Link to={backed(to, back)} className="sale-who-link" data-action="void-doc">
      <bdi>{doc.label}</bdi>
    </Link>
  ) : (
    <bdi data-action="void-doc">{doc.label}</bdi>
  );
}

/**
 * لماذا لا يُلغى (void_block بترتيب فحوص الكاتب)؛ الدور والملغى بلا جملة (الشريحة تقول الملغى). ومع lot_consumed يُسمّى المستند الذي يمنعه كما يسمّيه
 * الرفض (void_doc، 0046)، والجملة العامّة لجواب قبله.
 */
function voidBlockText(block: string | null, doc: SaleReturnExtra['voidDoc'], back: string): ReactNode {
  switch (block) {
    case 'lot_consumed':
      if (doc?.kind === 'receipt_revalue') {
        return <Trans k="sales.return.void_block.revalued" text="لا يُلغى هذا المرتجع الآن: على بضاعته الراجعة {doc}؛ فيُلغى ذلك أوّلاً." vars={{ doc: voidDocPart(doc, back) }} />;
      }
      if (doc) {
        return <Trans k="sales.return.void_block.lot_doc" text="لا يُلغى هذا المرتجع الآن: سُحب من بضاعته الراجعة بالمستند {doc}؛ فيُلغى ذلك المستند أوّلاً." vars={{ doc: voidDocPart(doc, back) }} />;
      }
      return t('sales.return.void_block.lot', 'لا يُلغى هذا المرتجع الآن: سُحب شيء من بضاعته الراجعة بمستند بعده، أو صُحّح سعرها؛ فيُلغى ذلك المستند أوّلاً.');
    case 'count_superseded':
      return t('sales.return.void_block.count', 'لا يُلغى هذا المرتجع الآن: جُردت مادّته في مخزنه بعده؛ ألغِ الجرد أوّلاً.');
    case 'period_locked':
      return t('sales.return.void_block.locked', 'لا يُلغى هذا المرتجع الآن: الفترة مقفلة، فتُفتح أوّلاً.');
    case 'out_of_scope':
      return t('sales.return.void_block.scope', 'لا يُلغى هذا المرتجع من هنا: مخزنه أو دفتره لا يصل إليه حسابك.');
    default:
      return null;
  }
}

/**
 * صفحة مستند ما طُرح إليه (كـdocHref في الحسابات): قيد الجهة المدين بمستنده — الفاتورة وفاتورة الطيور، ومرتجعٌ آخر أُلغي فبقي ردّه على الزبون (payout |
 * sale_return)، ودفعة شراء أُلغي فبقيت على الجهة (payout | receipt)، ومرتجع المورّد (مراجعة 0046 UA2 الشكّ ١). وما سواها بلا صفحة من هنا: سند الصرف بلا
 * مستند (صفحته بمعرّف قيده، والقارئ لا يرسله)، وسطر «الحسابات» (account_line، صفحته بقسمه)، والنقل بين حسابين والافتتاح والتسوية (لا صفحة لها).
 */
function appliedPage(docKind: string | null, docId: string): string | null {
  switch (docKind) {
    case 'sale':
      return `/sales/${docId}`;
    case 'bird_sale':
      return `/sales/birds/${docId}`;
    case 'sale_return':
      return `/sales/returns/${docId}`;
    case 'receipt':
      return `/inventory/receipts/${docId}`;
    case 'supplier_return':
      return `/inventory/supplier-returns/${docId}`;
    default:
      return null;
  }
}

/** مستند ما طُرح إليه: رابطٌ إلى صفحته إن كانت له (appliedPage)، وإلّا رقمه أو نوع قيده. */
function appliedDoc(row: SaleReturnApplied, back: string): ReactNode {
  const to = row.docId === null ? null : appliedPage(row.docKind, row.docId);
  if (to !== null && row.docNo !== null) {
    return (
      <Link to={backed(to, back)} className="sale-who-link" data-action="applied-doc">
        <bdi dir="ltr">{row.docNo}</bdi>
      </Link>
    );
  }
  if (row.docNo !== null) return <bdi dir="ltr">{row.docNo}</bdi>;
  return row.kind === 'opening' ? t('entry.kind.opening', 'الرصيد عند البداية') : t('sales.return.applied.entry', 'قيد سابق');
}

/** سطور المرتجع: الهاتف «المادّة والكمية» والمبلغ، والعريض المادّة والكمية والوحدة والمبلغ؛ والكلفة لمن يراها، والملغى بلا مبالغ. */
function ReturnLines({ data, wide, caption, costs }: { data: SaleReturn; wide: boolean; caption: string; costs: boolean }) {
  const money = data.status !== 'void';
  const columns: Column<SaleReturnLine>[] = wide
    ? [
        { key: 'item', header: t('sales.col.item', 'المادّة'), wrap: true, cell: (line) => line.itemName },
        { key: 'qty', header: t('sales.col.qty', 'الكمية'), kind: 'number', cell: (line) => <Num>{lineQtyText(line.unitQty)}</Num> },
        { key: 'unit', header: t('sales.col.unit', 'الوحدة'), cell: (line) => lineUnitLabel(line) },
      ]
    : [
        {
          key: 'item',
          header: t('saledoc.col.item_qty', 'المادّة والكمية'),
          wrap: true,
          cell: (line) => (
            <span className="sale-line">
              <span className="sale-line-name">{line.itemName}</span>
              <span className="sale-line-sub">{fmtCounted(line.unitQty, lineUnitLabel(line))}</span>
            </span>
          ),
        },
      ];
  if (money) {
    columns.push({ key: 'amount', header: t('sales.col.amount', 'المبلغ'), kind: 'number', cell: (line) => money0(line.amount), total: money0(data.total) });
    if (costs && data.cost) {
      columns.push({ key: 'cost', header: t('sales.return.col.cost', 'الكلفة'), kind: 'number', cell: (line) => (line.cost ? money2(line.cost.cost) : null), total: money2(data.cost.cost) });
    }
  }
  return (
    <DataTable
      exportable={false}
      caption={caption}
      columns={columns}
      rows={data.lines}
      rowKey={(line) => line.id}
      empty=""
      totalLabel={money ? t('sales.report.total', 'المجموع') : undefined}
    />
  );
}

const LOGO_STYLE = { width: '40px', height: '40px' } as const;

function PaperLine({ label, action, children }: { label: string; action: string; children: ReactNode }) {
  return (
    <div className="inv-line" data-action={action}>
      <span className="inv-line-label">{label}</span>
      <span className="inv-line-value">{children}</span>
    </div>
  );
}

/** ورقة المرتجع (تُطبع A5 وتُصوَّر لواتساب، فاتحةً دائماً) بأسلوب ورقة الفاتورة: المرتجع ورقمه ويومه، والزبون والفاتورة، والسطور، والقيمة بالكلمات، وما رُدّ وما طُرح. */
function ReturnPaper({ data, orgName, paperRef }: { data: SaleReturn; orgName: string; paperRef: Ref<HTMLElement> }) {
  const voided = data.status === 'void';
  const note = data.detail?.note ?? null;
  return (
    <article ref={paperRef} className="card inv-sheet" data-action="sale-paper">
      <header className="inv-head">
        <div className="inv-org">
          <img src={INVOICE_LOGO} alt="" aria-hidden="true" width={40} height={40} style={LOGO_STYLE} />
          <p className="inv-org-name">{orgName}</p>
        </div>
        <div className="inv-title">
          <h2 className="inv-title-text" data-action="return-paper-title">
            {paperTitle()}
          </h2>
          <p className="inv-meta" data-action="return-paper-no">
            {t('voucher.no', 'رقم:')} <Num>{data.docNo}</Num>
          </p>
          <p className="inv-meta" data-action="return-paper-date">
            {t('voucher.date', 'التاريخ:')} <Num>{fmtDay(data.returnedOn)}</Num>
          </p>
        </div>
      </header>
      {voided ? (
        <div className="inv-stamp" role="status" data-action="void-stamp">
          <strong className="text-2xl">{t('paper.void', 'ملغى')}</strong>
        </div>
      ) : null}
      <div className="inv-parties">
        <PaperLine label={t('invoice.paper.customer', 'الزبون:')} action="return-paper-customer">
          {data.walkIn ? t('invoice.walk_in', 'زبون نقديّ') : data.partyName}
        </PaperLine>
        <PaperLine label={t('sales.return.paper.sale', 'عن الفاتورة:')} action="return-paper-sale">
          <Num>{data.saleDocNo}</Num>
        </PaperLine>
      </div>
      <ReturnLines data={data} wide caption={t('sales.return.lines.caption', 'سطور المرتجع {doc}', { doc: data.docNo })} costs={false} />
      {voided ? null : (
        <div className="inv-sums">
          <div className="inv-due">
            <p className="inv-due-row" data-action="return-paper-total">
              <span>{t('sales.return.paper.total', 'قيمة المرتجع:')}</span>
              <strong>{dinars(data.total)}</strong>
            </p>
            <p className="inv-words" data-action="return-paper-words">
              {amountInWords(data.total)}
            </p>
          </div>
          {data.refunded > 0n ? (
            <PaperLine label={t('sales.return.paper.refunded', 'رُدّ نقداً:')} action="return-paper-refunded">
              {dinars(data.refunded)}
            </PaperLine>
          ) : null}
          {!data.walkIn && data.credited > 0n ? (
            <PaperLine label={t('sales.return.paper.credited', 'طُرح من الحساب:')} action="return-paper-credited">
              {dinars(data.credited)}
            </PaperLine>
          ) : null}
        </div>
      )}
      {note !== null ? (
        <p className="text-sm" data-action="return-paper-note">
          {t('invoice.paper.note', 'ملاحظة: {note}', { note })}
        </p>
      ) : null}
      <div className="inv-signs" data-action="signatures">
        {[t('invoice.sign.seller', 'البائع'), t('sales.return.sign.customer', 'الزبون')].map((role) => (
          <div key={role} className="inv-sign">
            {role}
          </div>
        ))}
      </div>
    </article>
  );
}

/**
 * «ألغِ المرتجع» بسبب إلزاميّ: البضاعة الراجعة تخرج من مخزنها، ويُعكس قيد المرتجع؛ وما رُدّ للزبون باسمه يبقى عليه، وما رُدّ للزبون النقديّ يرجع
 * للصناديق (void_sale_return). والطلب المعلَّق كإلغاء الفاتورة (ReasonVoidDialog).
 */
function ReturnVoidDialog({ data, pendingKey, onCancel, onDone }: { data: SaleReturn; pendingKey: string; onCancel: (asked: boolean) => void; onDone: (text: string) => void }) {
  const party = data.partyName;
  return (
    <ReasonVoidDialog
      pendingKey={pendingKey}
      base="void-return"
      title={t('sales.return.void.title', 'إلغاء المرتجع {no}؟', { no: data.docNo })}
      body={
        <>
          <p data-action="void-return-goods">
            {t('sales.return.void.goods', 'تخرج البضاعة الراجعة ({goods}) من «{store}»، ويُعكس قيد المرتجع.', { goods: goodsText(data.lines.map((line) => ({ qty: line.unitQty, unit: lineUnitLabel(line), item: line.itemName }))), store: data.warehouseName })}
          </p>
          {!data.walkIn && data.credited > 0n ? (
            <p data-action="void-return-credited">{t('sales.return.void.credited', 'وما طُرح من حساب «{party}» ({amount}) يعود عليه ديناً.', { party, amount: dinars(data.credited) })}</p>
          ) : null}
          {data.refunded > 0n ? (
            <p data-action="void-return-refunded">
              {data.walkIn
                ? t('sales.return.void.back', 'وما رُدّ للزبون النقديّ ({amount}) يرجع إلى صناديقه.', { amount: dinars(data.refunded) })
                : t('sales.return.void.kept', 'وما رُدّ لـ«{party}» نقداً ({amount}) يبقى عليه ديناً يُستلم بـ«استلم دفعة»، ولا يرجع إلى الصناديق.', { party, amount: dinars(data.refunded) })}
            </p>
          ) : null}
        </>
      }
      unknown={t('sales.return.void.unknown', 'لم يُعرف إن أُلغي؛ «ألغِ المرتجع» يعيده بالسبب نفسه، ولن يُلغى مرّتين.')}
      required={t('sales.return.void.reason_required', 'اكتب سبب إلغاء المرتجع.')}
      confirmLabel={voidLabel()}
      run={(ref, reason) =>
        voidSaleReturn(ref, data.id, reason).then((voided) => {
          const back = voided.refundBack > 0n ? t('sales.return.void.done_back', ' ورجع إلى الصناديق {amount}.', { amount: dinars(voided.refundBack) }) : '';
          const kept =
            voided.refundKept > 0n ? t('sales.return.void.done_kept', ' وما رُدّ لـ«{party}» نقداً ({amount}) بقي عليه ديناً يُستلم بـ«استلم دفعة».', { party, amount: dinars(voided.refundKept) }) : '';
          return `${t('sales.return.void.done', 'أُلغي المرتجع {no}.', { no: voided.docNo })}${back}${kept}`;
        })
      }
      already={t('sales.return.void.already', 'أُلغي المرتجع {no} من قبل.', { no: data.docNo })}
      onCancel={onCancel}
      onDone={onDone}
    />
  );
}

/** المرتجع بمفتاح معرّفه: رابطٌ من مرتجع إلى آخر يركّب الصفحة من جديد، فلا يبقى فيها ما قُرئ أو كُتب للسابق. */
export default function SaleReturnPage() {
  const { id = '' } = useParams();
  return <SaleReturnView key={id} />;
}

function SaleReturnView() {
  const { id = '' } = useParams();
  const location = useLocation();
  const session = useSession();
  const workspace = session.status === 'ready' ? session.workspace : null;
  const accounts = workspace ? can(workspace.role, 'accounts.view') : false;
  const mayVoid = workspace ? can(workspace.role, 'void') : false;
  const orgName = workspace?.orgName ?? '';
  const load = useCallback(() => loadSaleReturn(id), [id]);
  const state = useLoad(load, id);
  // آخر قراءة ناجحة تبقى معروضة أثناء القراءة من جديد (بعد الإلغاء).
  const data = useKept(state.data);
  const backParam = new URLSearchParams(location.search).get('back');
  const back = backParam === null ? RETURNS_LIST : saleBack(backParam);
  // هذه الصفحة برجوعها (إن قُبل): رجوع الفاتورة والمستندات إليها.
  const self = backParam !== null && back === backParam ? backed(`/sales/returns/${id}`, back) : `/sales/returns/${id}`;
  const backButton = <BackButton to={back} label={t('sale.doc.back', 'رجوع')} />;
  const wide = useWide();
  const paperRef = useRef<HTMLElement>(null);
  const pageTitle = useRef<HTMLHeadingElement>(null);
  const moreTrigger = useRef<HTMLButtonElement>(null);
  const [refocus, setRefocus] = useState(0);
  const [voiding, setVoiding] = useState(false);
  const [voided, setVoided] = useState<string | null>(null);
  const pendingKey = workspace ? voidKey(workspace.userId, workspace.orgId, id) : '';
  const pendingVoid = readVoidPending(pendingKey);
  const isVoid = data !== null && (data.status === 'void' || voided !== null);

  useEffect(() => {
    if (refocus === 0) return;
    const active = document.activeElement;
    if (active && active !== document.body && document.body.contains(active)) return;
    (moreTrigger.current ?? pageTitle.current)?.focus?.({ preventScroll: true });
  }, [refocus]);

  // إلغاء معلَّق والمرتجع صار ملغى: أُلغي فعلاً، فلا شيء يُعاد.
  useEffect(() => {
    if (data?.status === 'void' && pendingVoid) storeVoidPending(pendingKey, null);
  }, [data, pendingVoid, pendingKey]);

  // أُلغي المرتجع والمعروض لم يُقرأ ملغى بعد (القراءة من جديد في الطريق، أو فشلت، أو جاءت بنسخة قبل الإلغاء): ورقته «مسجَّلة» بقيمتها، فلا تُرسل
  // صورتها ولا تُطبع حتى يُقرأ ملغى (كـstale صفحة الفاتورة، مراجعة 0046 UA1-1 وUA2-1). والحكم بالحالة المعروضة لا بمصدر القراءة.
  const stale = voided !== null && data !== null && data.status !== 'void';

  // الصورة لواتساب و«ملفّ PDF» كالفاتورة (useDocImage): تُجهَّز فور التحميل في وقت الفراغ، فتُشارك داخل النقرة.
  const image = useDocImage(data, paperRef, RETURN_IMAGE, stale);

  if (!data) return <DocGate back={backButton} error={state.error} what={t('sales.return.what', 'مرتجع البيع')} onRetry={state.retry} />;

  const detail = data.detail;
  const canVoid = (detail?.canVoid ?? false) && mayVoid && !isVoid;
  const blockText = !canVoid && !isVoid && mayVoid ? voidBlockText(detail?.voidBlock ?? null, detail?.voidDoc ?? null, self) : null;
  const applied = detail?.applied ?? [];
  const leftCredit = detail?.leftCredit ?? 0n;
  const showApplied = !isVoid && !data.walkIn && data.credited > 0n && (applied.length > 0 || leftCredit > 0n);

  const menuItems: MenuItem[] =
    canVoid || (pendingVoid && !isVoid) ? [{ key: 'void', label: voidLabel(), icon: Trash2, action: 'void-return', danger: true, onSelect: () => setVoiding(true) }] : [];
  const saleLink = (
    <Link to={backed(`/sales/${data.saleId}`, self)} className="sale-who-link" data-action="open-sale">
      <bdi dir="ltr">{data.saleDocNo}</bdi>
    </Link>
  );
  // ساقٌ أُلغيت دفعتها من كشف الزبون (reversed، مراجعة القاعدة 2026-12-11) تبقى في الجدول بعلامتها ومبلغها مشطوباً، ولا تُعدّ: المجموع
  // refunded الخادم، وهو للسيقان القائمة وحدها.
  const refundColumns: Column<SaleRefund>[] = [
    {
      key: 'box',
      header: t('saledoc.col.box', 'الصندوق'),
      wrap: true,
      cell: (leg) =>
        leg.reversed ? (
          <>
            {leg.cashAccountName}{' '}
            <span className="sale-chip" data-tone="void" data-action="refund-reversed">
              {t('sales.return.leg_reversed', 'أُلغيت من كشف الزبون')}
            </span>
          </>
        ) : (
          leg.cashAccountName
        ),
    },
    { key: 'amount', header: t('sales.col.amount', 'المبلغ'), kind: 'number', cell: (leg) => (leg.reversed ? <s>{money0(leg.amount)}</s> : money0(leg.amount)), total: money0(data.refunded) },
  ];
  const appliedColumns: Column<SaleReturnApplied>[] = [
    { key: 'doc', header: t('sales.return.applied.doc', 'المستند'), wrap: true, cell: (row) => appliedDoc(row, self) },
    { key: 'day', header: t('sales.return.applied.day', 'يومه'), kind: 'number', cell: (row) => (row.onDate ? <Num>{fmtDay(row.onDate)}</Num> : null) },
    { key: 'amount', header: t('sales.return.applied.amount', 'طُرح منه'), kind: 'number', cell: (row) => money0(row.amount) },
  ];

  return (
    <div className="sale-ui flex flex-col gap-4" data-action="return-page">
      <style>{PAPER_STYLE}</style>
      <div className="print:hidden">{backButton}</div>
      {voided ? (
        <div className="print:hidden" data-action="return-voided-note">
          <Notice tone="info" title={voided} />
        </div>
      ) : null}
      {stale ? (
        <div className="print:hidden" data-action="return-stale">
          {state.loading ? (
            <Notice tone="info" title={t('sales.return.stale.loading', 'جارٍ قراءة المرتجع بعد الإلغاء…')} action={reread(state.retry)} />
          ) : (
            <Notice tone="warning" title={t('sales.return.stale.failed', 'قد لا يكون المرتجع محدّثاً — أعد القراءة.')} action={reread(state.retry)}>
              {t('sales.return.stale.why', 'أُلغي المرتجع ولم يُقرأ بعد الإلغاء؛ الإرسال والطباعة بعد أن يُقرأ.')}
            </Notice>
          )}
        </div>
      ) : null}
      {pendingVoid && !isVoid && !voiding ? (
        <RetryBanner
          action="return-void-pending"
          retry="return-void-retry"
          title={t('sales.return.void.pending', 'لم يُعرف إن أُلغي هذا المرتجع — أعد المحاولة؛ لن يُلغى مرّتين.')}
          onRetry={() => setVoiding(true)}
        />
      ) : null}
      <h1 ref={pageTitle} tabIndex={-1} className="sale-doc-title print:hidden" data-action="return-title">
        {paperTitle()} <bdi dir="ltr">{data.docNo}</bdi>
      </h1>
      <section className="card sale-receipt print:hidden" data-action="return-head">
        <ReceiptTop
          kind="return"
          doc={data}
          day={data.returnedOn}
          total={data.total}
          voided={isVoid}
          accounts={accounts}
          chip={
            <span className="sale-chip" data-tone={isVoid ? 'void' : undefined} data-action="return-status">
              {isVoid ? t('paper.void', 'ملغى') : t('sales.return.posted', 'مسجَّل')}
            </span>
          }
        />
        <p className="sale-note" data-action="return-sale">
          <Trans k="sales.return.of_sale" text="عن الفاتورة {doc}" vars={{ doc: saleLink }} />
        </p>
        {isVoid ? null : (
          <dl className="sale-split" data-action="return-money">
            <div>
              <dt>{t('sales.return.refunded', 'رُدّ نقداً')}</dt>
              <dd data-action="return-refunded">{money0(data.refunded)}</dd>
            </div>
            {data.walkIn ? null : (
              <div>
                <dt>{t('sales.return.credited', 'طُرح من الحساب')}</dt>
                <dd data-action="return-credited">{money0(data.credited)}</dd>
              </div>
            )}
          </dl>
        )}
      </section>
      {isVoid && data.status === 'void' ? (
        <VoidNotice action="return-void" title={t('sales.return.void.title_done', 'أُلغي هذا المرتجع')} reason={detail?.voidReason}>
          {detail?.voidedByName ? <span>{t('sales.return.void.by', 'ألغاه: {name}', { name: detail.voidedByName })}</span> : null}
        </VoidNotice>
      ) : null}
      <div className="sale-actions print:hidden" data-action="return-actions">
        {image.sendButton(!isVoid)}
        {image.printButton}
        {menuItems.length > 0 ? <MoreMenu items={menuItems} trigger={moreTrigger} /> : null}
      </div>
      <Hint action="return-void-block">{blockText}</Hint>
      {image.notice}
      <DocSection action="return-lines" title={t('saledoc.lines.title', 'الموادّ')}>
        <div className="sale-table">
          <ReturnLines data={data} wide={wide} caption={t('sales.return.items.caption', 'موادّ المرتجع {doc}', { doc: data.docNo })} costs />
        </div>
      </DocSection>
      {!isVoid && data.refunds.length > 0 ? (
        <DocSection action="return-refunds" title={t('sales.return.refunds.title', 'ما رُدّ نقداً')}>
          <div className="sale-table">
            <DataTable
              exportable={false}
              caption={t('sales.return.refunds.caption', 'ما رُدّ نقداً بالمرتجع {doc}', { doc: data.docNo })}
              columns={refundColumns}
              rows={data.refunds}
              rowKey={(leg) => leg.id}
              empty=""
              totalLabel={t('sales.report.total', 'المجموع')}
            />
          </div>
        </DocSection>
      ) : null}
      {showApplied ? (
        <DocSection action="return-applied" title={t('sales.return.applied.title', 'أين ذهب ما طُرح')}>
          {applied.length > 0 ? (
            <div className="sale-table">
              <DataTable
                exportable={false}
                caption={t('sales.return.applied.caption', 'ما طُرح بالمرتجع {doc} من حساب «{party}»', { doc: data.docNo, party: data.partyName })}
                columns={appliedColumns}
                rows={applied}
                // موضع السطر في المفتاح: قيدان بالمستند واليوم نفسيهما (سندا صرف بلا مستند في يوم، أو ساقا ردّ لمرتجع آخر أُلغي) سطران، والقارئ لا يرسل
                // معرّف القيد (sale_return_detail.applied في 0046)؛ والسطور من جواب واحد بترتيبه، لا تُدرج ولا تُرتَّب هنا (مراجعة 0046 UA1 الشكّ ٢).
                rowKey={(row, index) => `${index}:${row.docKind ?? row.kind}:${row.docId ?? ''}:${row.onDate ?? ''}`}
                empty=""
              />
            </div>
          ) : null}
          {leftCredit > 0n ? (
            <p className="sale-note" data-action="return-left-credit">
              {t('sales.return.left_credit', 'بقي رصيداً للزبون: {amount}', { amount: dinars(leftCredit) })}
            </p>
          ) : null}
        </DocSection>
      ) : null}
      <Hint action="return-by">
        {joinParts([
          detail?.note ? t('sales.return.note_on_paper', 'ملاحظة (تظهر على الورقة): {note}', { note: detail.note }) : null,
          detail?.postedByName ? t('sales.return.by', 'سجّله: {name}', { name: detail.postedByName }) : null,
        ])}
      </Hint>
      <PaperSlot>
        <ReturnPaper data={data} orgName={orgName} paperRef={paperRef} />
      </PaperSlot>
      {voiding ? (
        <ReturnVoidDialog
          data={data}
          pendingKey={pendingKey}
          onCancel={(asked) => {
            setVoiding(false);
            setRefocus((n) => n + 1);
            // طُلب الإلغاء فلم يُعرف جوابه أو رُفض: قراءة جديدة تقول حال المرتجع الآن.
            if (asked || readVoidPending(pendingKey)) state.retry();
          }}
          onDone={(text) => {
            setVoiding(false);
            setVoided(text);
            setRefocus((n) => n + 1);
            // الصورة المجهَّزة قبل الإلغاء لا تُرسل: تُجهَّز من الورقة عند اللمس، ومن القراءة الجديدة حين تصل.
            image.reset();
            state.retry();
          }}
        />
      ) : null}
    </div>
  );
}
