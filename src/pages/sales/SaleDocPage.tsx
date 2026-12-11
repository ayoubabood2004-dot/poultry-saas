import { ChevronDown, HandCoins, PackagePlus, Pencil, Plus, Trash2 } from 'lucide-react';
import { Fragment, useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { BackButton } from '../../components/ui/BackButton';
import { Button } from '../../components/ui/Button';
import { DataTable, Num, type Column, type FooterRow } from '../../components/ui/DataTable';
import { Notice } from '../../components/ui/Notice';
import { toast } from '../../components/ui/Toast';
import type { Fils } from '../../domain/money';
import { can } from '../../domain/permissions';
import { fmtCounted, fmtDay, fmtMoney } from '../../lib/format';
import { t, Trans } from '../../lib/i18n';
import type { PartyRow } from '../../lib/repo/parties';
import { loadSaleInvoice, type DocRef, type InvoiceLine, type InvoicePayment, type InvoiceReturnRef, type ReturnBlock, type SaleInvoice, type SaleReturn } from '../../lib/repo/sales';
import { useSession } from '../../lib/session';
import { useLoad } from '../../lib/useLoad';
import { PaymentDialog } from '../accounts/shared';
import { backed, DocGate, DocSection, Hint, joinParts, money0, MoreMenu, PaperSlot, readFlag, ReceiptTop, RetryBanner, saleTone, SEP, StatusChip, useDocImage, useKept, useWide, VoidNotice, writeFlag, type DocImageSay, type MenuItem } from './docKit';
import { checkoutBack, dinars, inputMoney, invoiceImageName, invoiceTitle, InvoicePaper, lineQtyText, lineUnitLabel, newSalePath, PAPER_STYLE, priceText, returnPagePath } from './saleParts';
import { readReturnPending, returnPendingKey, SaleReturnDialog, storeReturnPending } from './SaleReturnDialog';
import { readVoidPending, SaleVoidDialog, storeVoidPending, voidPendingKey, voidTargetOf } from './SaleVoidDialog';

// صفحة الفاتورة (/sales/:id، عقد 0024 F8 ثمّ عقد 0033 «ب»، ثمّ تصميم المبيعات ٥ و٦ — كلمة المالك 2026-11-18: «شكل متطور سهل الاستخدام يسهل حياة المستخدم»):
// بطاقة إيصال أوّلاً (الحالة شريحةً بنصّ، والصافي كبيراً، وشريط المدفوع والباقي الآن، والزبون واليوم والمخزن، والربح مطويّاً: الهاتف كثيراً ما يواجه الزبون)،
// ثمّ أفعال بارتفاع الإصبع: «أرسل على واتساب» الأساسيّ، و«ملفّ PDF»، و«استلم دفعة» (بعلم can_collect)، و«⋯» فيها «ألغِ الفاتورة». والسطور في DataTable
// بأعمدة الهاتف بإجماليّها ثمّ الخصم مرّة واحدة، وسيقان الدفع جدولاً. وورقة الفاتورة (تُطبع وتُصوَّر) مطويّة تحت «الورقة كما تصل الزبون»، فاتحةً دائماً.
// وبعد الحفظ (?done=1) حالة نجاح تُعلَن لقارئ الشاشة (التركيز على «حُفظت» ومنطقة حيّة)، والرابط يُنظَّف منها بعد أوّل رسم فلا تعود بإعادة التحميل ولا
// بالرجوع ولا برابط منسوخ (مراجعة A9).
// والصورة تُجهَّز فور التحميل في وقت الفراغ، فاللمسة الأولى تنادي navigator.share داخل النقرة بملفّ جاهز؛ ولمسة ثانية والمشاركة مفتوحة لا تفعل شيئاً (A8).
// والصورة الجاهزة و«أرسلها» مربوطتان بالقراءة التي صُنعتا منها: بعد إلغاء أو قبض لا تُرسل صورة قديمة، والأفعال معطّلة حتى تصل قراءة جديدة، وفشلها يُقال
// بـ«أعد القراءة» (مراجعة A2). و«قديمة» بأرقام القراءات لا بهويّة الكائن: قراءة بدأت قبل أن تتمّ الكتابة قديمةٌ ولو وصلت بعدها (مراجعة Q3).
// والمرتجع والتصحيح (عقد شاشات 0046 «أ»): «مرتجع» بجانب الأفعال حين can_return وإلّا جملة سببه، و«المُرجَع» في الإيصال، وقائمة «المرتجعات» بروابطها،
// و«صحّح الفاتورة» في «⋯» قبل «ألغِ الفاتورة»، وجملة «ألغِ المرتجع أوّلاً» لفاتورة عليها مرتجعات، ورابطا «تصحيح للفاتورة …» و«صُحّحت بالفاتورة …». وما
// قرأته الصفحة من قاعدة قبل 0046 (لا can_return ولا return_block) يُعرض كما كان: بلا «صحّح» ولا «مرتجع».

/**
 * طريق الرجوع من الرابط: الرئيسية، أو مسار في الحسابات أو المبيعات أو المخزن (الفاتورة بعد حفظها من «بِع» في ملفّ المادّة، مراجعة 0033 D9) وحده (بترميز
 * URLSearchParams: المسافة «+»)، وإلّا صفحة المبيعات.
 */
export function saleBack(value: string | null): string {
  return value !== null && /^\/(?:$|(?:accounts|sales|inventory)(?:[/?][\w\-/=&%.?+*]*)?$)/u.test(value) ? value : '/sales';
}

/**
 * الدفع بكلماته: بلا مقابل، أو رُدّ المقبوض كلّه، أو زبون نقديّ، أو مدفوعة كلّها، أو بالدين، أو جزء مدفوع والباقي دين؛ وللملغاة ما حدث لمقبوضها (مراجعة
 * 0033 D7 وA3: ما دُفع لملغاة يُحسب للزبون فيُسدَّد به أقدم ما عليه). paymentRefunded = رُدّت ساق واحدة على الأقلّ، فـ«رُدّ» حين لا يبقى شيء مدفوعاً وحده.
 */
export function salePaymentText(sale: Pick<SaleInvoice, 'status' | 'total' | 'paid' | 'debt' | 'walkIn' | 'paymentRefunded'>): string {
  if (sale.status === 'void') {
    if (sale.paid > 0n) return t('saledoc.pay.void_credited', 'ملغاة، وما دُفع لها حُسب للزبون');
    if (sale.paymentRefunded) return t('invoice.pay.void_refunded', 'ملغاة، ورُدّ المقبوض');
    return t('invoice.pay.void', 'ملغاة');
  }
  if (sale.total === 0n) return t('sales.free', 'بلا مقابل');
  if (sale.paymentRefunded && sale.paid === 0n) return t('sales.refunded', 'نقداً، ثمّ رُدّ المبلغ');
  if (sale.walkIn) return t('invoice.pay.walk_in', 'زبون نقديّ، مدفوعة كلّها');
  if (sale.debt === 0n) return t('invoice.pay.paid', 'مدفوعة كلّها');
  if (sale.paid === 0n) return t('file.payment.credit', 'بالدين');
  return t('invoice.pay.partial', 'جزء مدفوع، والباقي دين');
}

/**
 * جملة الدفع حين تزيد على الشريحة: الملغاة (ما حدث لمقبوضها)، ونقداً ثمّ رُدّ، ودين قُبض منه بعد البيع («دين عند البيع … والباقي الآن …»)؛ وإلّا null
 * (الشريحة والشريط يقولان كلّ شيء).
 */
function paymentNote(sale: SaleInvoice): string | null {
  if (sale.status === 'void') return sale.paid > 0n || sale.paymentRefunded ? salePaymentText(sale) : null;
  if (sale.total > 0n && sale.paymentRefunded && sale.paid === 0n) return salePaymentText(sale);
  if (!sale.walkIn && sale.total > 0n && sale.open !== sale.debt) {
    return t('saledoc.debt_then', 'دين عند البيع {debt}، والباقي الآن {open}.', { debt: dinars(sale.debt), open: dinars(sale.open) });
  }
  return null;
}

/** رقم مستند رابطاً إلى صفحته (الرقم لا ينكسر ولا ينقلب: <bdi dir="ltr">). */
function docLink(to: string, docNo: string) {
  return (
    <Link to={to} className="sale-who-link">
      <bdi dir="ltr">{docNo}</bdi>
    </Link>
  );
}

/** أرقام المرتجعات القائمة على الفاتورة مفصولةً بفاصلة عربية، كلٌّ في <bdi> لا ينكسر عند شرطته (sale-nowrap، مراجعة 0046 UA2-4). */
function returnNumbers(returns: readonly InvoiceReturnRef[]) {
  return returns.map((row, index) => (
    <Fragment key={row.id}>
      {index > 0 ? t('list.separator', '، ') : null}
      <bdi dir="ltr" className="sale-nowrap">
        {row.docNo}
      </bdi>
    </Fragment>
  ));
}

/**
 * لماذا لا تُلغى (void_block) لمن يُلغي عادةً ولا يرى «⋯» (مراجعة A11)؛ الدور والملغاة بلا جملة. وعليها مرتجعات قائمة (has_returns، 0046): تسمّيها، فالمرتجع
 * يُلغى أوّلاً من صفحته. وسحبت من شراءٍ صُحّح سعره بعدها (lot_consumed) أو أقرّ جردٌ معتمد رصيد مادّتها (count_superseded، مراجعة القاعدة 2026-12-11):
 * لا «صحّح» ولا «ألغِ» (can_void = false)، والجملة تقول ما يُلغى أوّلاً كتلميح الخادم.
 */
function voidBlockText(block: string | null, returns: readonly InvoiceReturnRef[]): ReactNode {
  if (block === 'out_of_scope') return t('saledoc.void_block.scope', 'لا تُلغى هذه الفاتورة من هنا الآن: مخزنها أو دفترها لا يصل إليه حسابك. حدّث الصفحة ثمّ أعد المحاولة.');
  if (block === 'period_locked') return t('saledoc.void_block.locked', 'لا تُلغى هذه الفاتورة الآن: الفترة مقفلة، فتُفتح أوّلاً.');
  if (block === 'lot_consumed') return t('sales.doc.void_block.revalued', 'لا تُلغى هذه الفاتورة ولا تُصحَّح الآن: صُحّح بعد البيع سعر شراءٍ سُحبت منه بضاعتها. ألغِ تصحيح السعر أوّلاً.');
  if (block === 'count_superseded') return t('sales.doc.void_block.counted', 'لا تُلغى هذه الفاتورة ولا تُصحَّح الآن: جُردت مادّةٌ منها بجردٍ معتمد في يوم البيع أو بعده. ألغِ الجرد أوّلاً، أو سجّل مرتجعاً بما رجع.');
  if (block === 'has_returns') {
    const live = returns.filter((row) => row.status === 'posted');
    if (live.length > 1) return <Trans k="sales.doc.void_block.returns_many" text="لا تُلغى هذه الفاتورة ولا تُصحَّح الآن: عليها المرتجعات {list}؛ ألغِ المرتجعات أوّلاً ثمّ الفاتورة." vars={{ list: returnNumbers(live) }} />;
    if (live.length === 1) return <Trans k="sales.doc.void_block.returns_one" text="لا تُلغى هذه الفاتورة ولا تُصحَّح الآن: عليها المرتجع {list}؛ ألغِ المرتجع أوّلاً ثمّ الفاتورة." vars={{ list: returnNumbers(live) }} />;
    return t('sales.doc.void_block.returns', 'لا تُلغى هذه الفاتورة ولا تُصحَّح الآن: عليها مرتجع؛ ألغِ المرتجع أوّلاً ثمّ الفاتورة.');
  }
  return null;
}

/**
 * لماذا لا يُرجَع منها (return_block، فحوص record_sale_return بترتيبها) لمن يرى الفاتورة: الدور (forbidden) والملغاة (already_void: الشريحة تقولها) بلا
 * جملة.
 */
function returnBlockText(block: ReturnBlock | null, warehouseName: string): string | null {
  switch (block) {
    case 'out_of_scope':
      return t('sales.doc.return_block.scope', 'لا يُسجَّل على هذه الفاتورة مرتجع من هنا: مخزنها أو دفترها لا يصل إليه حسابك.');
    case 'period_locked':
      return t('sales.doc.return_block.locked', 'لا يُسجَّل على هذه الفاتورة مرتجع الآن: الفترة مقفلة، فتُفتح أوّلاً.');
    case 'warehouse_archived':
      return t('sales.doc.return_block.store', 'لا يُسجَّل على هذه الفاتورة مرتجع الآن: مخزنها «{store}» مؤرشف؛ أعِده من الأرشيف ليُرجَع إليه.', { store: warehouseName });
    case 'nothing_left':
      return t('sales.doc.return_block.nothing', 'رجع كلّ ما في هذه الفاتورة بمرتجعات سابقة، فلا يبقى منها ما يُرجَع.');
    case 'item_archived':
      return t('sales.doc.return_block.items', 'موادّ هذه الفاتورة التي لم ترجع مؤرشفة؛ أعِدها من الأرشيف ليُرجَع منها.');
    default:
      return null;
  }
}

/** «تصحيح للفاتورة …» و«صُحّحت بالفاتورة …» (0046) برابطيهما. */
function Correction({ corrects, correctedBy }: { corrects: DocRef | null; correctedBy: DocRef | null }) {
  if (!corrects && !correctedBy) return null;
  return (
    <>
      {corrects ? (
        <p className="sale-hint" data-action="sale-corrects">
          <Trans k="sales.doc.corrects" text="هذه تصحيح للفاتورة {doc}، وأُلغيت تلك بحفظ هذه." vars={{ doc: docLink(`/sales/${corrects.id}`, corrects.docNo) }} />
        </p>
      ) : null}
      {correctedBy ? (
        <p className="sale-hint" data-action="sale-corrected-by">
          <Trans k="sales.doc.corrected_by" text="صُحّحت هذه الفاتورة بالفاتورة {doc}." vars={{ doc: docLink(`/sales/${correctedBy.id}`, correctedBy.docNo) }} />
        </p>
      ) : null}
    </>
  );
}

/**
 * مرتجعات الفاتورة (0046) جدولاً: الرقم رابطاً إلى صفحته (ورجوعه إلى هذه الفاتورة) ويومه تحته والملغى بعلامته، والمبلغ، وما رُدّ منه نقداً. self: مسار
 * هذه الصفحة برجوعها.
 */
function PageReturns({ invoice, self }: { invoice: SaleInvoice; self: string }) {
  if (invoice.returns.length === 0) return null;
  const columns: Column<InvoiceReturnRef>[] = [
    {
      key: 'doc',
      header: t('sales.doc.returns.col', 'المرتجع'),
      wrap: true,
      cell: (row) => (
        <span className="sale-line">
          <span className="sale-line-name">
            <Link to={backed(returnPagePath(row.id), self)} className="sale-who-link" data-action="open-return">
              <bdi dir="ltr">{row.docNo}</bdi>
            </Link>
            {row.status === 'void' ? (
              <>
                {' '}
                <span className="sale-chip" data-tone="void" data-action="return-void-chip">
                  {t('paper.void', 'ملغى')}
                </span>
              </>
            ) : null}
          </span>
          <span className="sale-line-sub">
            <Num>{fmtDay(row.returnedOn)}</Num>
          </span>
        </span>
      ),
    },
    { key: 'amount', header: t('sales.col.amount', 'المبلغ'), kind: 'number', cell: (row) => money0(row.total) },
    { key: 'refunded', header: t('sales.doc.returns.refunded', 'رُدّ نقداً'), kind: 'number', cell: (row) => (row.refunded > 0n ? money0(row.refunded) : null) },
  ];
  return (
    <DocSection action="sale-returns" title={t('sales.doc.returns.title', 'المرتجعات')}>
      <div className="sale-table">
        <DataTable exportable={false} caption={t('sales.doc.returns.caption', 'مرتجعات الفاتورة {doc}', { doc: invoice.docNo })} columns={columns} rows={invoice.returns} rowKey={(row) => row.id} empty="" />
      </div>
    </DocSection>
  );
}

/** صورة الفاتورة لواتساب: اسم ملفّها وعنوانها (والطباعة)، وجملتا التنزيل وتعذّر التجهيز (useDocImage). */
const INVOICE_IMAGE: DocImageSay<SaleInvoice> = {
  name: (sale) => invoiceImageName(sale.docNo),
  title: (sale) => invoiceTitle(sale.docNo),
  downloaded: (name) => t('invoice.image.downloaded', 'حُفظت صورة الفاتورة «{name}» في التنزيلات على هذا الجهاز: أرسلها من هناك إلى الزبون.', { name }),
  failed: () => t('invoice.image.failed', 'تعذّر تجهيز صورة الفاتورة على هذا الجهاز. اطبعها أو احفظها PDF بدلاً من ذلك.'),
};

/** طرف الفاتورة لنافذة «قبضنا» (تقرأ المعرّف والاسم وحدهما). */
const partyOf = (sale: SaleInvoice): PartyRow => ({ id: sale.partyId, name: sale.partyName, version: 0, archived: false, phone: null, isCustomer: true, isSupplier: false });

/** المدفوع حتى الآن (عند البيع وبعده) = الصافي − الباقي الآن − ما طرحته المرتجعات (0046: الطرح ليس دفعاً). */
const paidSoFar = (sale: SaleInvoice): Fils => {
  const paid = sale.total - sale.open - sale.returnCredit;
  return paid > 0n ? paid : 0n;
};

/** حالة الفاتورة التي لا باقي عليها: «مدفوعة كلّها»، و«لا باقي عليها» حين طرح المرتجع منها شيئاً (فليس كلّه دفعاً). */
const settledText = (sale: SaleInvoice): string =>
  sale.returnCredit > 0n ? t('saledoc.settled', 'لا باقي عليها') : t('invoice.pay.paid', 'مدفوعة كلّها');

/** نسبة المدفوع من الصافي بالألف لعرض الشريط (لا تُعرض رقماً). */
const paidShare = (sale: SaleInvoice): number => (sale.total > 0n ? Number((paidSoFar(sale) * 1000n) / sale.total) / 10 : 0);
/**
 * حصّة ما طرحه المرتجع من الشريط بعد المدفوع (بأعشار النسبة نزولاً كالمدفوع، ولا يزيد مجموعهما على الشريط): الأرضيّة الصفراء «الباقي»، فما سوّاه المرتجع
 * لا يُترك عليها (صور الهاتف 0046: فاتورة سوّاها المرتجع كلّها كان شريطها أصفر كلّه وحالتها «لا باقي عليها»).
 */
const creditShare = (sale: SaleInvoice): number => {
  if (sale.total <= 0n || sale.returnCredit <= 0n) return 0;
  const credit = sale.returnCredit < sale.total ? sale.returnCredit : sale.total;
  return Math.min(Number((credit * 1000n) / sale.total) / 10, 100 - paidShare(sale));
};


/** مفاتيح ما يتذكّره الجهاز لكلّ مستخدم: «الربح» مفتوحاً، وشرح «استلم دفعة» قُرئ مرّة. */
const profitKey = (userId: string): string => `sales.profit.open:${userId}`;
const collectNoteKey = (userId: string): string => `sales.collect.note.seen:${userId}`;

/** ما يُعرض تحت اسم المادّة في خلية الهاتف: «2 كيس 50 كغم × 35,000» (والملغاة بكميتها وحدها). */
function lineSub(line: InvoiceLine, money: boolean) {
  const qty = fmtCounted(line.unitQty, lineUnitLabel(line));
  return (
    <span className="sale-line-sub">
      <span>{qty}</span>
      {money ? (
        <>
          <span aria-hidden="true"> × </span>
          <Num>{priceText(line.unitPrice)}</Num>
        </>
      ) : null}
      {money && line.lineDiscount > 0n ? (
        <span className="sale-line-off">{t('saledoc.line.off', 'خصم السطر {amount}', { amount: fmtMoney(line.lineDiscount, 0) })}</span>
      ) : null}
    </span>
  );
}

/**
 * موادّ الفاتورة في الصفحة: بالهاتف «المادّة والكمية» (الاسم وتحته الكمية × السعر) و«المبلغ»، وفي الشاشة العريضة المادّة والكمية والوحدة والسعر والمبلغ.
 * المبلغ إجماليّ السطر، فالمجموع ثمّ «الخصم» و«الصافي» في التذييل حين يوجد خصم (كالورقة). والملغاة بلا مبالغ.
 */
function PageLines({ invoice, wide, voided }: { invoice: SaleInvoice; wide: boolean; voided: boolean }) {
  const money = !voided;
  const caption = t('saledoc.lines.caption', 'موادّ الفاتورة {doc}', { doc: invoice.docNo });
  const columns: Column<InvoiceLine>[] = wide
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
              {lineSub(line, money)}
            </span>
          ),
        },
      ];
  if (!money) {
    return (
      <div className="sale-table">
        <DataTable exportable={false} caption={caption} columns={columns} rows={invoice.lines} rowKey={(line) => line.lineId} empty="" />
      </div>
    );
  }
  if (wide) {
    columns.push(
      { key: 'price', header: t('sales.col.price', 'السعر'), kind: 'number', cell: (line) => <Num>{priceText(line.unitPrice)}</Num> },
      { key: 'off', header: t('saledoc.col.line_off', 'خصم السطر'), kind: 'number', cell: (line) => (line.lineDiscount > 0n ? money0(line.lineDiscount) : null) },
    );
    if (!invoice.lines.some((line) => line.lineDiscount > 0n)) columns.pop();
  }
  columns.push({ key: 'amount', header: t('sales.col.amount', 'المبلغ'), kind: 'number', cell: (line) => money0(line.gross), total: money0(invoice.grossTotal) });
  const footers: FooterRow[] =
    invoice.discountTotal > 0n
      ? [
          { key: 'discount', label: t('invoice.col.discount', 'الخصم'), cells: { amount: money0(-invoice.discountTotal) } },
          { key: 'net', label: t('invoice.col.net', 'الصافي'), cells: { amount: money0(invoice.total) } },
        ]
      : [];
  return (
    <div className="sale-table">
      <DataTable
        exportable={false}
        caption={caption}
        columns={columns}
        rows={invoice.lines}
        rowKey={(line) => line.lineId}
        empty=""
        totalLabel={invoice.discountTotal > 0n ? t('saledoc.gross', 'المجموع قبل الخصم') : t('sales.report.total', 'المجموع')}
        footers={footers}
      />
    </div>
  );
}

/** سيقان الدفع عند البيع في التطبيق (بأسماء الصناديق؛ والورقة للزبون بالمبلغ وحده، مراجعة D24): الصندوق والمبلغ، والمردودة بعلامتها. */
function PageLegs({ invoice }: { invoice: SaleInvoice }) {
  if (invoice.payments.length === 0) return null;
  const columns: Column<InvoicePayment>[] = [
    {
      key: 'box',
      header: t('saledoc.col.box', 'الصندوق'),
      wrap: true,
      cell: (leg) =>
        leg.refunded ? (
          <span data-action="leg-refunded">{t('saledoc.leg.refunded', '{box} — رُدّ للزبون', { box: leg.cashAccountName })}</span>
        ) : (
          leg.cashAccountName
        ),
    },
    { key: 'amount', header: t('sales.col.amount', 'المبلغ'), kind: 'number', cell: (leg) => money0(leg.amount) },
  ];
  return (
    <section className="sale-section" data-action="sale-legs">
      <h2 className="sale-section-title">{t('saledoc.legs.title', 'المدفوع عند البيع')}</h2>
      <div className="sale-table">
        <DataTable exportable={false} caption={t('saledoc.legs.caption', 'المدفوع عند البيع للفاتورة {doc}', { doc: invoice.docNo })} columns={columns} rows={invoice.payments} rowKey={(leg) => String(leg.legNo)} empty="" />
      </div>
    </section>
  );
}

/**
 * الصافي والمدفوع حتى الآن والباقي الآن، والشريط بينهما؛ و«مدفوعة كلّها» مكان «الباقي 0» («الباقي» للدين القائم وحده، D8). وما طرحته المرتجعات من دينها
 * جزء ثالث «طُرح بالمرتجع» (0046) لا يُعدّ من المدفوع ولا من الشريط.
 */
function PaidBar({ invoice }: { invoice: SaleInvoice }) {
  if (invoice.total === 0n) return null;
  const settled = invoice.open === 0n;
  return (
    <div className="sale-paybox" data-action="sale-paybox">
      <div className="sale-bar" role="presentation">
        <span style={{ width: `${paidShare(invoice)}%` }} />
        {invoice.returnCredit > 0n ? <span data-part="credited" style={{ width: `${creditShare(invoice)}%` }} /> : null}
      </div>
      <dl className="sale-split">
        <div data-part="paid">
          <dt>{t('saledoc.paid', 'المدفوع')}</dt>
          <dd data-action="sale-paid-sofar">{money0(paidSoFar(invoice))}</dd>
        </div>
        {invoice.returnCredit > 0n ? (
          <div data-part="credited">
            <dt>{t('saledoc.credited', 'طُرح بالمرتجع')}</dt>
            <dd data-action="sale-credited">{money0(invoice.returnCredit)}</dd>
          </div>
        ) : null}
        {settled ? (
          <div data-part="settled">
            <dt>{t('saledoc.state', 'الحالة')}</dt>
            <dd data-action="sale-paid-all">{settledText(invoice)}</dd>
          </div>
        ) : (
          <div data-part="open">
            <dt>{t('saledoc.open', 'الباقي')}</dt>
            <dd data-action="sale-open">{money0(invoice.open)}</dd>
          </div>
        )}
      </dl>
    </div>
  );
}

/** كتابة تمّت: آخر قراءة بدأت قبل تمامها (after)، ونوعها. كلّ قراءة رقمها حتى after قديمة بعدها. */
interface Written {
  after: number;
  kind: 'void' | 'collect';
}

/** الفاتورة ورقم القراءة التي جاءت بها (برقم بدئها). */
interface Read {
  sale: SaleInvoice;
  n: number;
}

/**
 * الفاتورة بمفتاح معرّفها: رابطٌ من فاتورة إلى أخرى في المسار نفسه (التصحيح والمرتجعات، 0046) يركّب الصفحة من جديد، فلا يبقى فيها ما قُرئ أو كُتب
 * للسابقة (القراءة المحفوظة والنوافذ والطلب المعلَّق).
 */
export default function SaleDocPage() {
  const { id = '' } = useParams();
  return <SaleDocView key={id} />;
}

function SaleDocView() {
  const { id = '' } = useParams();
  const location = useLocation();
  const navigate = useNavigate();
  const session = useSession();
  const workspace = session.status === 'ready' ? session.workspace : null;
  const accounts = workspace ? can(workspace.role, 'accounts.view') : false;
  const mayCollect = workspace ? can(workspace.role, 'payment.post') : false;
  const maySell = workspace ? can(workspace.role, 'sale.record') : false;
  const mayVoid = workspace ? can(workspace.role, 'void') : false;
  const mayReturn = workspace ? can(workspace.role, 'sale_return.post') : false;
  const userId = workspace?.userId ?? '';
  const orgName = workspace?.orgName ?? '';
  // كلّ قراءة برقم بدئها (مراجعة Q3): بعد كتابة لا تُعرض فاتورة قراءةٍ بدأت قبل تمامها كأنّها جديدة.
  const reads = useRef(0);
  const load = useCallback((): Promise<Read> => {
    reads.current += 1;
    const n = reads.current;
    return loadSaleInvoice(id).then((sale) => ({ sale, n }));
  }, [id]);
  const state = useLoad(load, id);
  // آخر قراءة ناجحة تبقى معروضة أثناء القراءة من جديد (بعد «استلم دفعة» أو الإلغاء).
  const shown = useKept(state.data);
  const data = shown?.sale ?? null;
  const search = new URLSearchParams(location.search);
  const backParam = search.get('back');
  const back = saleBack(backParam);
  const backButton = <BackButton to={back} label={t('sale.doc.back', 'رجوع')} />;
  const wide = useWide();
  const paperRef = useRef<HTMLElement>(null);
  const doneTitle = useRef<HTMLHeadingElement>(null);
  const pageTitle = useRef<HTMLHeadingElement>(null);
  const moreTrigger = useRef<HTMLButtonElement>(null);
  // بعد إغلاق نافذة (الإلغاء أو «استلم دفعة») يعود التركيز إلى «⋯» أو العنوان: ما فتحها قد يكون زال (مراجعة Q7).
  const [refocus, setRefocus] = useState(0);
  const [collecting, setCollecting] = useState(false);
  const [voiding, setVoiding] = useState(false);
  const [returning, setReturning] = useState(false);
  const [voided, setVoided] = useState<string | null>(null);
  const [written, setWritten] = useState<Written | null>(null);
  const [profitOpen, setProfitOpen] = useState(() => userId !== '' && readFlag(profitKey(userId)));
  // شرح «استلم دفعة» يُعرض أوّل مرّة وحده (مراجعة D22).
  const [noteSeen] = useState(() => userId !== '' && readFlag(collectNoteKey(userId)));
  const pendingKey = workspace ? voidPendingKey(workspace.userId, workspace.orgId, id) : '';
  const pendingVoid = readVoidPending(pendingKey);
  // مرتجع أُرسل ولم يُعرف جوابه (عقد 0046 «أ»): محفوظ بمفتاح المستخدم والمنشأة والفاتورة، و«أعد المحاولة» تعيد النافذة مجمَّدةً به.
  const returnKey = workspace ? returnPendingKey(workspace.userId, workspace.orgId, id) : '';
  const pendingReturn = readReturnPending(returnKey);
  // ظهر في مرتجعات الفاتورة: حُفظ، فلا شيء يُعاد.
  const pendingSaved = pendingReturn !== null && data !== null && data.returns.some((row) => row.id === pendingReturn.request.returnId);

  // لم تصل قراءة بدأت بعد الكتابة: الفاتورة المعروضة قديمة.
  const stale = shown !== null && written !== null && shown.n <= written.after;
  const isVoid = data !== null && (data.status === 'void' || (stale && written?.kind === 'void'));
  const done = data !== null && search.get('done') === '1' && !isVoid;
  const canCollect = data !== null && mayCollect && data.canCollect && !isVoid && !data.walkIn && !stale;
  const showCollectNote = canCollect && !done && !noteSeen;

  // الصورة لواتساب و«ملفّ PDF» (useDocImage): تُجهَّز فور التحميل في وقت الفراغ، وقراءة قديمة بعد كتابة لا تُرسل ولا تُطبع (A2).
  const image = useDocImage(data, paperRef, INVOICE_IMAGE, stale);

  // حالة النجاح لهذه الزيارة وحدها: «حُفظت» تُعلَن (التركيز عليها، A6)، و?done=1 يُمحى من سجلّ المتصفّح نفسه بلا انتقال (الموجّه يبقى بحالته فتبقى
  // البطاقة على الشاشة)، فلا تعود بإعادة التحميل ولا بالرجوع والتقدّم ولا برابط منسوخ (A9).
  useEffect(() => {
    if (!done) return;
    doneTitle.current?.focus?.({ preventScroll: true });
    const history = typeof window !== 'undefined' ? window.history : undefined;
    const here = typeof window !== 'undefined' ? window.location : undefined;
    if (!history || typeof history.replaceState !== 'function' || !here || typeof here.search !== 'string') return;
    const params = new URLSearchParams(here.search);
    if (params.get('done') !== '1') return;
    params.delete('done');
    const query = params.toString();
    history.replaceState(history.state, '', `${here.pathname}${query ? `?${query}` : ''}${here.hash ?? ''}`);
  }, [done]);

  // بطاقة النجاح زالت (أُلغيت الفاتورة منها، أو فُتحت ملغاةً): ?done=1 يُمحى من الموجّه أيضاً، فالرابط وحالة الصفحة سواء ويعود الشريط السفليّ الذي يغيب
  // في حالة النجاح (مراجعة D7 ثمّ Q4). بالموجّه هنا لا في الشريط: حزمته في التثبيت المسبق، وهذه الصفحة خارجه.
  const doneGone = data !== null && search.get('done') === '1' && isVoid;
  useEffect(() => {
    if (!doneGone) return;
    const params = new URLSearchParams(location.search);
    params.delete('done');
    const query = params.toString();
    navigate({ pathname: location.pathname, search: query ? `?${query}` : '', hash: location.hash }, { replace: true });
  }, [doneGone, location.pathname, location.search, location.hash, navigate]);

  useEffect(() => {
    if (refocus === 0) return;
    // ما فتح النافذة باقٍ والتركيز عاد إليه: لا شيء؛ وإلّا فـ«⋯» أو العنوان، لا جسم الصفحة.
    const active = document.activeElement;
    if (active && active !== document.body && document.body.contains(active)) return;
    (moreTrigger.current ?? doneTitle.current ?? pageTitle.current)?.focus?.({ preventScroll: true });
  }, [refocus]);

  // شرح «استلم دفعة» عُرض: لا يُعرض ثانيةً على هذا الجهاز.
  useEffect(() => {
    if (showCollectNote && userId !== '') writeFlag(collectNoteKey(userId), true);
  }, [showCollectNote, userId]);

  // إلغاء معلَّق والفاتورة صارت ملغاة: أُلغيت فعلاً، فلا شيء يُعاد.
  useEffect(() => {
    if (data?.status === 'void' && pendingVoid) storeVoidPending(pendingKey, null);
  }, [data, pendingVoid, pendingKey]);

  useEffect(() => {
    if (pendingSaved) storeReturnPending(returnKey, null);
  }, [pendingSaved, returnKey]);

  if (!data) return <DocGate back={backButton} error={state.error} what={t('sale.doc.what', 'فاتورة البيع')} onRetry={state.retry} />;

  const tone = saleTone({ status: isVoid ? 'void' : data.status, total: data.total, open: data.open, returnCredit: data.returnCredit });
  const canVoid = data.canVoid && !isVoid && !stale;
  const blockText = !data.canVoid && !isVoid && mayVoid ? voidBlockText(data.voidBlock, data.returns) : null;
  // جواب قاعدة 0046 (can_return أو return_block فيه): قبلها لا «صحّح» ولا «مرتجع»، فتُعرض الفاتورة كما كانت.
  const has0046 = data.canReturn || data.returnBlock !== null;
  const canReturnNow = data.canReturn && mayReturn && !isVoid && !stale;
  const returnBlock = !data.canReturn && !isVoid && mayReturn ? returnBlockText(data.returnBlock, data.warehouseName) : null;
  // هذه الصفحة برجوعها (إن قُبل): رجوع المرتجع إليها.
  const self = backParam !== null && back === backParam ? backed(`/sales/${id}`, back) : `/sales/${id}`;
  const note = isVoid && data.status !== 'void' ? null : paymentNote(data);
  // «بيع جديد» بالمخزن نفسه لمن يبيع، ورجوعه حيث بدأ البيع إن كان طريقاً تقبله الفاتورة الجديدة.
  const nextSale = maySell ? newSalePath({ store: data.warehouseId, ...(backParam !== null && checkoutBack(backParam) === backParam ? { back: backParam } : {}) }) : null;
  // الزبون النقديّ بلا جهة اتصال يُرسل إليها: الخطوة التالية «بيع جديد» (D7).
  const nextFirst = done && data.walkIn && nextSale !== null;

  // بعد كتابة (إلغاء أو قبض): الصورة القديمة لا تُرسل، والقراءة الجديدة تُنتظر (A2). «قديمة» = كلّ قراءة بدأت حتى الآن، لا الفاتورة المعروضة
  // حين فُتحت النافذة (قراءة وصلت أثناء الطلب ليست بعده، Q3).
  const afterWrite = (kind: Written['kind']) => {
    setWritten({ after: reads.current, kind });
    image.reset();
    state.retry();
  };

  const sendButton = image.sendButton(!(isVoid || nextFirst), done && !nextFirst);
  const printButton = image.printButton;
  const collectButton = canCollect ? (
    <Button variant="secondary" className="sale-btn" onClick={() => setCollecting(true)} icon={<HandCoins aria-hidden="true" className="size-5" />} data-action="collect-sale">
      {t('saledoc.collect', 'استلم دفعة')}
    </Button>
  ) : null;
  const returnButton = canReturnNow ? (
    <Button variant="secondary" className="sale-btn" onClick={() => setReturning(true)} icon={<PackagePlus aria-hidden="true" className="size-5" />} data-action="return-sale">
      {t('sales.doc.return', 'مرتجع')}
    </Button>
  ) : null;
  const menuItems: MenuItem[] = [];
  // «صحّح الفاتورة» (0046): فاتورة جديدة منسوخة منها تُلغيها حين تُحفظ؛ لا والإلغاء معلَّق (قد تكون أُلغيت)، و«ألغِ الفاتورة» آخر القائمة.
  if (canVoid && maySell && has0046 && !pendingVoid) {
    menuItems.push({ key: 'correct', label: t('sales.doc.correct', 'صحّح الفاتورة'), icon: Pencil, action: 'correct-sale', to: newSalePath({ correct: data.id, back: `/sales/${data.id}` }) });
  }
  if (canVoid || (pendingVoid && !isVoid)) menuItems.push({ key: 'void', label: t('saledoc.void', 'ألغِ الفاتورة'), icon: Trash2, action: 'void-sale', danger: true, onSelect: () => setVoiding(true) });
  const moreMenu = menuItems.length > 0 ? <MoreMenu items={menuItems} trigger={moreTrigger} /> : null;
  // قراءة قديمة بشارة بنصّ كامل التباين لا بالخفوت (مراجعة Q8).
  const staleBadge = stale ? (
    <span className="sale-stale-badge" data-action="stale-badge">
      {t('saledoc.stale.badge', 'قبل التعديل')}
    </span>
  ) : null;
  const nextLink = nextSale ? (
    <Link to={nextSale} className="sale-linkbtn" data-primary={nextFirst ? '' : undefined} data-action="sale-next">
      <Plus aria-hidden="true" className="size-5" />
      {t('sales.new', 'بيع جديد')}
    </Link>
  ) : null;

  return (
    <div className="sale-ui flex flex-col gap-4" data-action="sale-page">
      <style>{PAPER_STYLE}</style>
      <div className="print:hidden">{backButton}</div>
      {voided ? (
        <div className="print:hidden" data-action="sale-voided-note">
          <Notice tone="info" title={voided} />
        </div>
      ) : null}
      {stale ? (
        <div className="print:hidden" data-action="sale-stale">
          {state.error ? (
            <Notice
              tone="warning"
              title={t('saledoc.stale.failed', 'قد لا تكون الفاتورة محدّثة — أعد القراءة.')}
              action={
                <Button size="sm" variant="secondary" className="sale-btn" onClick={state.retry} data-action="sale-reread">
                  {t('saledoc.stale.retry', 'أعد القراءة')}
                </Button>
              }
            >
              {t('saledoc.stale.why', 'حُفظ التعديل، ولم تُقرأ الفاتورة بعده؛ الإرسال والطباعة بعد أن تُقرأ.')}
            </Notice>
          ) : (
            <p role="status" className="sale-hint">
              {t('saledoc.stale.loading', 'جارٍ قراءة الفاتورة بعد التعديل…')}
            </p>
          )}
        </div>
      ) : null}
      {pendingReturn && !pendingSaved && !returning && !isVoid ? (
        <RetryBanner
          action="return-pending-banner"
          retry="return-pending-retry"
          title={t('sales.doc.return_pending', 'لم يُعرف إن سُجّل المرتجع على هذه الفاتورة — أعد المحاولة؛ لن يُسجَّل مرّتين.')}
          onRetry={() => setReturning(true)}
        />
      ) : null}
      {pendingVoid && !isVoid && !voiding ? (
        <RetryBanner
          action="void-pending-banner"
          retry="void-pending-retry"
          title={t('saledoc.void_pending', 'لم يُعرف إن أُلغيت هذه الفاتورة — أعد المحاولة؛ لن تُلغى مرّتين.')}
          onRetry={() => setVoiding(true)}
        />
      ) : null}
      {done ? (
        <section className="card sale-done print:hidden" aria-labelledby={`${data.id}-done`} data-action="sale-done" data-stale={stale ? '' : undefined}>
          {moreMenu}
          <div className="sale-done-head" role="status">
            <span className="sale-done-mark" aria-hidden="true">
              <svg viewBox="0 0 24 24" width="36" height="36" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round">
                <path d="M5 12.5l4.5 4.5L19 7.5" />
              </svg>
            </span>
            <h1 ref={doneTitle} tabIndex={-1} id={`${data.id}-done`} className="sale-done-title" data-action="sale-done-title">
              {t('saledoc.done.saved', 'حُفظت')} <bdi dir="ltr">{data.docNo}</bdi>
            </h1>
          </div>
          <p className="sale-done-who">
            {data.walkIn ? t('invoice.walk_in', 'زبون نقديّ') : data.partyName}
            {/* الفاصل مع ما بعده لا آخر السطر (مراجعة Q12). */}
            {SEP}
            <Num>{fmtDay(data.soldOn)}</Num>
          </p>
          <Correction corrects={data.corrects} correctedBy={data.correctedBy} />
          {staleBadge}
          <dl className="sale-done-sums" data-cells={data.open === 0n ? '2' : '3'}>
            <div>
              <dt>{t('saledoc.net', 'الصافي')}</dt>
              <dd data-action="done-net">{money0(data.total)}</dd>
            </div>
            {data.total === 0n ? (
              <div>
                <dt>{t('saledoc.state', 'الحالة')}</dt>
                <dd data-action="done-free">{t('sales.free', 'بلا مقابل')}</dd>
              </div>
            ) : data.open === 0n ? (
              <div data-part="settled">
                <dt>{t('saledoc.state', 'الحالة')}</dt>
                <dd data-action="done-paid-all">{settledText(data)}</dd>
              </div>
            ) : (
              <>
                <div>
                  <dt>{t('saledoc.paid', 'المدفوع')}</dt>
                  <dd data-action="done-paid">{money0(paidSoFar(data))}</dd>
                </div>
                <div data-part="open">
                  <dt>{t('saledoc.open', 'الباقي')}</dt>
                  <dd data-action="done-open">{money0(data.open)}</dd>
                </div>
              </>
            )}
          </dl>
          {/* فاتورة جديدة لزبون له رصيد مرتجع يُطرح منه فوراً (القاعدة 27): الفرق بين الصافي والمدفوع والباقي يُقال. */}
          {data.returnCredit > 0n ? (
            <p className="sale-note" data-action="done-credited">
              {t('saledoc.done.credited', 'طُرح منها {amount} بمرتجع.', { amount: dinars(data.returnCredit) })}
            </p>
          ) : null}
          <div className="sale-done-actions">
            {nextFirst ? nextLink : sendButton}
            <div className="sale-done-row">
              {nextFirst ? sendButton : null}
              {printButton}
              {collectButton}
            </div>
            {nextFirst ? null : nextLink}
          </div>
        </section>
      ) : (
        <>
          <h1 ref={pageTitle} tabIndex={-1} className="sale-doc-title print:hidden" data-action="sale-title">
            {t('invoice.paper.title', 'فاتورة بيع')} <bdi dir="ltr">{data.docNo}</bdi>
          </h1>
          <section className="card sale-receipt print:hidden" data-action="sale-head" data-stale={stale ? '' : undefined}>
            <ReceiptTop kind="sale" doc={data} day={data.soldOn} total={data.total} voided={isVoid} accounts={accounts} chip={<StatusChip tone={tone} />}>
              {staleBadge}
            </ReceiptTop>
            {isVoid ? null : <PaidBar invoice={data} />}
            {note ? (
              <p className="sale-note" data-action="sale-payment">
                {note}
              </p>
            ) : null}
            {data.returnedTotal > 0n && !isVoid ? (
              <p className="sale-note" data-action="sale-returned">
                {t('sales.doc.returned', 'المُرجَع منها: {amount}', { amount: dinars(data.returnedTotal) })}
              </p>
            ) : null}
            {data.cost && !isVoid ? (
              <div className="sale-profit">
                <button
                  type="button"
                  className="sale-profit-toggle"
                  aria-expanded={profitOpen}
                  onClick={() => {
                    setProfitOpen(!profitOpen);
                    if (userId !== '') writeFlag(profitKey(userId), !profitOpen);
                  }}
                  data-action="profit-toggle"
                >
                  {t('sales.stat.profit', 'الربح')}
                  <ChevronDown aria-hidden="true" className="size-4 sale-disclosure-icon" />
                </button>
                {profitOpen ? (
                  <dl className="sale-cost" data-action="sale-cost">
                    <div>
                      <dt>{t('sales.stat.cost', 'كلفة المبيع')}</dt>
                      <dd>{dinars(data.cost.cost)}</dd>
                    </div>
                    <div>
                      <dt>{t('sales.stat.profit', 'الربح')}</dt>
                      <dd>{dinars(data.cost.profit)}</dd>
                    </div>
                  </dl>
                ) : null}
              </div>
            ) : null}
          </section>
          {isVoid ? (
            <VoidNotice action="sale-void" title={t('sale.doc.void.title', 'أُلغيت هذه الفاتورة')} reason={data.voidReason}>
              <span>{t('saledoc.void.money', 'لا يُحتسب مبلغها ولا ربحها، ولا دين بها على الزبون.')}</span>
            </VoidNotice>
          ) : null}
          {/* غلاف جملة التصحيح لفاتورة صُحّحت أو صحّحت أخرى وحدها: فارغاً يزيد فجوة الصفحة (gap-4) فوق الأفعال (مراجعة 0046 UA2-3). */}
          {data.corrects || data.correctedBy ? (
            <div className="print:hidden">
              <Correction corrects={data.corrects} correctedBy={data.correctedBy} />
            </div>
          ) : null}
          <div className="sale-actions print:hidden" data-action="sale-actions">
            {sendButton}
            {printButton}
            {collectButton}
            {returnButton}
            {moreMenu}
          </div>
          <Hint action="void-block">{blockText}</Hint>
          <Hint action="return-block">{returnBlock}</Hint>
        </>
      )}
      {image.notice}
      {showCollectNote ? (
        <Hint action="collect-note">
          {t('saledoc.collect.note', '«استلم دفعة» يسجّل قبضاً على حساب «{party}» يُسدِّد أقدم ديونه أوّلاً، والمعاينة قبل الحفظ تسمّي ما يُسدَّد.', { party: data.partyName })}
        </Hint>
      ) : null}
      <DocSection action="sale-lines" title={t('saledoc.lines.title', 'الموادّ')}>
        <PageLines invoice={data} wide={wide} voided={isVoid} />
      </DocSection>
      {isVoid ? null : (
        <div className="print:hidden">
          <PageLegs invoice={data} />
        </div>
      )}
      <PageReturns invoice={data} self={self} />
      <Hint action="sale-by">
        {joinParts([
          // الملاحظة تُطبع على ورقة الزبون، فتقول ذلك هنا (مراجعة Q6).
          data.note !== null ? t('saledoc.note_on_paper', 'ملاحظة (تظهر على الفاتورة): {note}', { note: data.note }) : null,
          data.postedByName !== null ? t('invoice.paper.seller', 'البائع: {name}', { name: data.postedByName }) : null,
        ])}
      </Hint>
      <PaperSlot>
        <InvoicePaper invoice={data} orgName={orgName} paperRef={paperRef} />
      </PaperSlot>
      {collecting ? (
        <PaymentDialog
          kind="payment"
          party={partyOf(data)}
          bookId={data.bookId}
          amount={inputMoney(data.open)}
          onClose={() => {
            setCollecting(false);
            setRefocus((n) => n + 1);
          }}
          onPosted={() => {
            setCollecting(false);
            setRefocus((n) => n + 1);
            afterWrite('collect');
          }}
        />
      ) : null}
      {returning ? (
        <SaleReturnDialog
          invoice={data}
          pendingKey={returnKey}
          onCancel={(asked) => {
            setReturning(false);
            setRefocus((n) => n + 1);
            // أُرسل فلم يُعرف جوابه أو رُفض: قراءة جديدة تقول ما بقي منها الآن.
            if (asked || readReturnPending(returnKey)) state.retry();
          }}
          onReread={state.retry}
          readError={state.error}
          onDone={(saved: SaleReturn) => {
            setReturning(false);
            toast({ tone: 'success', title: t('sales.return.saved', 'سُجّل المرتجع {no}.', { no: saved.docNo }) });
            navigate(backed(returnPagePath(saved.id), self));
          }}
        />
      ) : null}
      {voiding ? (
        <SaleVoidDialog
          target={voidTargetOf(data)}
          pendingKey={pendingKey}
          onCancel={(asked) => {
            setVoiding(false);
            setRefocus((n) => n + 1);
            // طُلب الإلغاء فلم يُعرف جوابه أو رُفض: قراءة جديدة تقول حال الفاتورة الآن (A11 ثمّ Q2: قد يكون جهاز آخر ألغاها).
            if (asked || readVoidPending(pendingKey)) state.retry();
          }}
          onDone={(text) => {
            setVoiding(false);
            setVoided(text);
            setRefocus((n) => n + 1);
            afterWrite('void');
          }}
        />
      ) : null}
    </div>
  );
}
