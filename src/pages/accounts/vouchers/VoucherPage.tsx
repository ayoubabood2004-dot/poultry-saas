import { Printer, Share2 } from 'lucide-react';
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import { PageHeader } from '../../../components/PageHeader';
import { Button } from '../../../components/ui/Button';
import { LoadFailed } from '../../../components/ui/LoadFailed';
import { Notice } from '../../../components/ui/Notice';
import { toast } from '../../../components/ui/Toast';
import { can } from '../../../domain/permissions';
import { describeError, NotConnectedError } from '../../../lib/errors';
import { fmtDay, fmtPhone } from '../../../lib/format';
import { t } from '../../../lib/i18n';
import type { CashBox, VoucherDetail } from '../../../lib/repo/statement';
import * as statements from '../../../lib/repo/statement';
import { useSession } from '../../../lib/session';
import { useLoad } from '../../../lib/useLoad';
import { downloadFile, reportImage, reportPdf, sendFile } from '../../halls/reportImage';
import { BackLink, backTarget, DocText, moneyText, PageStyle, printAs } from '../papers';
import { receiptPath } from '../register/RegisterPage';
import { bookLabel, cashKindLabel, entryKindLabel } from '../shared';
import { allocationLink } from '../statement/text';
import { VoucherLine, VoucherPaper } from './VoucherPaper';

// سند القبض (RC) وسند الصرف (PY) (عقد 0024 F5 و§4.5، الخطّة §9.2): «استلمنا من السيّد» أو «دفعنا إلى السيّد»، والمبلغ بالأرقام والكلمات،
// و«وذلك عن» ما سدّده من التوزيع القائم وما بقي بلا تخصيص، وطريقة الدفع بصندوقها، والتواقيع؛ يُطبع A5. وقيد الإلغاء يفتح سنده الأصلي
// (الخادم يحلّه) بختم «ملغى» وتاريخه وسببه، وتوزيعه فارغ لأنّ الإلغاء فكّه. الرجوع إلى ?back= وإلّا كشف الجهة.
// و«سند قبض» المباشر (عقد 0042 هـ): بعد الحفظ يُفتح السند بـ?done=1 بحالة نجاح تُعلَن (التركيز على «حُفظ»، والرابط يُنظَّف منها بعد أوّل رسم فلا تعود
// بإعادة التحميل)، و«أرسل على واتساب» أوّلاً: صورة الورقة تُجهَّز فور التحميل في وقت فراغ المتصفّح، والمشاركة تُنادى داخل الضغطة نفسها قبل أيّ انتظار
// (المتصفّح يرفضها بعد انتظار)؛ و«ملفّ PDF» ملفٌّ حقيقيّ من الورقة نفسها يُرسل أو يُنزَّل، و«اطبع» بقياس A5. والصورة والملفّ فاتحان على ورق أبيض ولو كان
// الجهاز داكناً (يُرسلان لغير صاحب الجهاز)، كفاتورة البيع (SaleDocPage).

/** عرض صورة السند وملفّه بنقاط CSS: عرض صورة فاتورة البيع نفسه، فالورقة تُقرأ على الهاتف بلا تكبير. */
export const VOUCHER_IMAGE_WIDTH = 560;

/** فاتحة على ورق أبيض ولو كان الجهاز داكناً. */
const VOUCHER_IMAGE_OPTIONS = { light: true, background: 'rgb(255, 255, 255)' } as const;

/** اسم ملفّ السند برقمه (لاتينيّ: يُحفظ في كلّ جهاز). */
export const voucherFileName = (docNo: string, extension: 'png' | 'pdf'): string => `voucher-${docNo.replace(/[^\w-]+/gu, '-')}.${extension}`;

/** طريقة الدفع بنوع الصندوق: نقداً في الصندوق أو منه، وإيداعاً في المصرف أو تحويلاً منه، والمحفظة. */
export function methodText(type: VoucherDetail['type'], box: CashBox): string {
  const vars = { box: box.name, kind: cashKindLabel(box.kind) };
  if (type === 'receipt') {
    if (box.kind === 'bank') return t('voucher.method.in.bank', 'إيداعاً في «{box}» ({kind})', vars);
    if (box.kind === 'wallet') return t('voucher.method.in.wallet', 'في المحفظة «{box}»', vars);
    return t('voucher.method.in.cash', 'نقداً في صندوق «{box}»', vars);
  }
  if (box.kind === 'bank') return t('voucher.method.out.bank', 'تحويلاً من «{box}» ({kind})', vars);
  if (box.kind === 'wallet') return t('voucher.method.out.wallet', 'من المحفظة «{box}»', vars);
  return t('voucher.method.out.cash', 'نقداً من صندوق «{box}»', vars);
}

/**
 * «وذلك عن»: المستندات التي سدّدها السند بمبالغها وتواريخها، وما بقي منه بلا تخصيص. الحركة بلا رقم (الرصيد عند البداية) باسم نوعها
 * وحده، فتاريخها يُذكر مرّة واحدة («تسديد الرصيد عند البداية بتاريخ 26/09/2026»، مراجعة 0024 L3).
 */
export function VoucherFor({ voucher, back }: { voucher: VoucherDetail; back: string }) {
  const rest =
    voucher.unallocated > 0n
      ? voucher.type === 'receipt'
        ? t('voucher.rest.receipt', 'ومبلغ {amount} دفعة مقدّمة تبقى رصيداً للجهة.', { amount: moneyText(voucher.unallocated) })
        : t('voucher.rest.payment', 'ومبلغ {amount} دفعة مقدّمة للجهة لم تُخصَّص لفاتورة.', { amount: moneyText(voucher.unallocated) })
      : null;
  return (
    <VoucherLine label={t('voucher.for', 'وذلك عن:')} action="voucher-for">
      {voucher.allocations.length === 0 && !rest ? (
        voucher.void ? t('voucher.for.void', 'لا شيء: فكّ الإلغاء ما سدّده.') : t('voucher.for.none', 'دفعة بلا تخصيص.')
      ) : (
        <ul className="flex flex-col gap-0.5">
          {voucher.allocations.map((allocation) => {
            const href = allocationLink(allocation, back);
            const doc = <DocText text={allocation.docNo ?? entryKindLabel(allocation.kind)} />;
            return (
              <li key={allocation.entryId} data-action="voucher-allocation">
                {t('voucher.for.settle', 'تسديد')}{' '}
                {href ? (
                  <Link to={href} className="text-brand-700 hover:underline dark:text-brand-200">
                    {doc}
                  </Link>
                ) : (
                  doc
                )}{' '}
                {t('voucher.for.item', 'بتاريخ {day} ({amount})', { day: fmtDay(allocation.onDate), amount: moneyText(allocation.amount) })}
              </li>
            );
          })}
          {rest ? <li data-action="voucher-rest">{rest}</li> : null}
        </ul>
      )}
    </VoucherLine>
  );
}

export default function VoucherPage() {
  const { id = '' } = useParams();
  const location = useLocation();
  const session = useSession();
  const workspace = session.status === 'ready' ? session.workspace : null;
  const load = useCallback(() => statements.loadVoucher(id), [id]);
  const voucher = useLoad(load, id);
  const data = voucher.data;
  const search = new URLSearchParams(location.search);
  const back = backTarget(search.get('back'), data ? `/accounts/parties/${data.party.id}` : '/accounts/debts');
  // طريق الرجوع إلى هذا السند بلا ?done=1: الموجّه ما زال يحمله (يُمحى من سجلّ المتصفّح وحده)، فرجوعٌ من مستند سدّده السند كان يعيد «حُفظ» (مراجعة 0042).
  const hereSearch = new URLSearchParams(location.search);
  hereSearch.delete('done');
  const hereQuery = hereSearch.toString();
  const here = `${location.pathname}${hereQuery ? `?${hereQuery}` : ''}`;
  const title = data ? (data.type === 'receipt' ? t('voucher.receipt', 'سند قبض') : t('voucher.payment', 'سند صرف')) : t('voucher.title', 'السند');
  // حالة النجاح بعد «احفظ» في «سند قبض» لهذه الزيارة وحدها، ولا تُعرض لسند ملغى.
  const done = data !== null && search.get('done') === '1' && data.void === null;
  const paperRef = useRef<HTMLElement>(null);
  const doneTitle = useRef<HTMLHeadingElement>(null);
  const [imaging, setImaging] = useState(false);
  const [making, setMaking] = useState(false);
  // مشاركة مفتوحة الآن: لمسة ثانية لا تفتح أخرى (InvalidStateError). المرجع للّمستين في الحدث نفسه، والحالة للزرّ.
  const sharingNow = useRef(false);
  const [sharing, setSharing] = useState(false);
  // الصورة المجهَّزة مسبقاً للقراءة نفسها (of)، والملفّ الجاهز بضغطة جديدة حين رفض المتصفّح فتح المشاركة (blocked).
  const [prepared, setPrepared] = useState<{ of: VoucherDetail; file: File } | null>(null);
  const preparedFor = useRef<VoucherDetail | null>(null);
  const [ready, setReady] = useState<{ of: VoucherDetail; file: File; title: string } | null>(null);

  // تجهيز الصورة فور التحميل في وقت فراغ المتصفّح (لا يثقل أوّل رسم): الخطوط أوّلاً، ثمّ نسخة الورقة بعرض ثابت وبالسمة الفاتحة.
  useEffect(() => {
    if (!data) return;
    let cancelled = false;
    const run = () => {
      const paper = paperRef.current;
      if (cancelled || !paper || preparedFor.current === data) return;
      preparedFor.current = data;
      const fonts = typeof document !== 'undefined' && 'fonts' in document ? document.fonts.ready : Promise.resolve();
      fonts
        .then(() => (cancelled ? null : reportImage(paper, voucherFileName(data.docNo, 'png'), VOUCHER_IMAGE_WIDTH, VOUCHER_IMAGE_OPTIONS)))
        .then(
          (file) => {
            if (file && !cancelled) setPrepared({ of: data, file });
            else if (preparedFor.current === data) preparedFor.current = null;
          },
          () => {
            preparedFor.current = null;
            // swallow-ok: التجهيز المسبق تحسين؛ تعذّره يُبقي الطريق الآخر (تُجهَّز عند اللمس ويُقال إن تعذّرت).
          },
        );
    };
    // سفاري بلا requestIdleCallback: مهلة قصيرة بعد الرسم.
    const idle = typeof window.requestIdleCallback === 'function' && typeof window.cancelIdleCallback === 'function';
    const handle = idle ? window.requestIdleCallback(run, { timeout: 1200 }) : setTimeout(run, 250);
    return () => {
      cancelled = true;
      if (idle) window.cancelIdleCallback(handle);
      else clearTimeout(handle);
    };
  }, [data]);

  // «حُفظ» تُعلَن (التركيز عليها)، و?done=1 يُمحى من سجلّ المتصفّح نفسه بلا انتقال (الموجّه يبقى بحالته فتبقى البطاقة على الشاشة)، فلا تعود بإعادة
  // التحميل ولا بالرجوع والتقدّم ولا برابط منسوخ.
  useEffect(() => {
    if (!done) return;
    doneTitle.current?.focus?.({ preventScroll: true });
    const history = typeof window !== 'undefined' ? window.history : undefined;
    const at = typeof window !== 'undefined' ? window.location : undefined;
    if (!history || typeof history.replaceState !== 'function' || !at || typeof at.search !== 'string') return;
    const params = new URLSearchParams(at.search);
    if (params.get('done') !== '1') return;
    params.delete('done');
    const query = params.toString();
    history.replaceState(history.state, '', `${at.pathname}${query ? `?${query}` : ''}${at.hash ?? ''}`);
  }, [done]);

  const header = (actions: ReactNode) => (
    <div data-print="hide">
      <PageHeader title={data ? t('voucher.heading', '{title} {doc}', { title, doc: data.docNo }) : title} subtitle={t('voucher.subtitle', 'يُطبع على ورقة A5 بالتواقيع.')} actions={actions} />
    </div>
  );
  if (voucher.error instanceof NotConnectedError) {
    const { title: failed, detail } = describeError(voucher.error);
    return (
      <div className="flex flex-col gap-4">
        <BackLink to={back} label={t('paper.back', 'رجوع')} />
        {header(undefined)}
        <Notice tone="info" title={failed}>
          {detail}
        </Notice>
      </div>
    );
  }
  if (!data) {
    return (
      <div className="flex flex-col gap-4">
        <BackLink to={back} label={t('paper.back', 'رجوع')} />
        {header(undefined)}
        {voucher.error ? (
          <LoadFailed what={t('voucher.what', 'السند')} error={voucher.error} onRetry={voucher.retry} />
        ) : (
          <p role="status" className="py-6 text-center text-sm text-ink-muted">
            {t('page.loading', 'جارٍ الفتح…')}
          </p>
        )}
      </div>
    );
  }

  const fileTitle = t('voucher.print.title', '{title} {doc} — {party}', { title, doc: data.docNo, party: data.party.name });
  const deliver = async (file: File, of: VoucherDetail) => {
    sharingNow.current = true;
    setSharing(true);
    try {
      const outcome = await sendFile(file, fileTitle);
      setReady(outcome === 'blocked' ? { of, file, title: fileTitle } : null);
      if (outcome === 'downloaded') toast({ tone: 'success', title: t('dayb.pdf.downloaded', 'حُفظ الملفّ «{name}» في التنزيلات على هذا الجهاز: أرسله من هناك إلى من تريد.', { name: file.name }) });
    } finally {
      sharingNow.current = false;
      setSharing(false);
    }
  };
  const renderAndSend = async () => {
    const paper = paperRef.current;
    if (!paper || imaging) return;
    const of = data;
    preparedFor.current = of;
    setImaging(true);
    setReady(null);
    let file: File;
    try {
      file = await reportImage(paper, voucherFileName(of.docNo, 'png'), VOUCHER_IMAGE_WIDTH, VOUCHER_IMAGE_OPTIONS);
    } catch {
      preparedFor.current = null;
      setImaging(false);
      toast({ tone: 'danger', title: t('voucher.image.failed', 'تعذّر تجهيز صورة السند على هذا الجهاز. احفظه ملفّ PDF أو اطبعه بدلاً من ذلك.') });
      return;
    }
    setImaging(false);
    setPrepared({ of, file });
    await deliver(file, of);
  };
  // الصورة الجاهزة تُشارك داخل النقرة نفسها (sendFile ينادي share قبل أيّ انتظار)؛ وإلّا تُجهَّز الآن. ومشاركة مفتوحة: لا شيء.
  const send = () => {
    if (sharingNow.current) return;
    if (prepared && prepared.of === data) {
      setReady(null);
      void deliver(prepared.file, data);
      return;
    }
    void renderAndSend();
  };
  const sendPdf = async () => {
    const paper = paperRef.current;
    if (!paper || making || sharingNow.current) return;
    const of = data;
    setMaking(true);
    setReady(null);
    let file: File;
    try {
      file = await reportPdf(paper, voucherFileName(of.docNo, 'pdf'), fileTitle, VOUCHER_IMAGE_WIDTH, VOUCHER_IMAGE_OPTIONS);
    } catch {
      setMaking(false);
      toast({ tone: 'danger', title: t('voucher.pdf.failed', 'تعذّر تجهيز ملفّ PDF على هذا الجهاز. اطبع السند واختر «حفظ بصيغة PDF» بدلاً من ذلك.') });
      return;
    }
    setMaking(false);
    await deliver(file, of);
  };
  const readyNow = ready !== null && ready.of === data ? ready : null;
  const big = done ? 'lg' : 'sm';
  const sendButton = (
    <Button size={big} variant={done ? 'primary' : 'secondary'} busy={imaging || sharing} onClick={send} icon={<Share2 aria-hidden="true" className={done ? 'size-5' : 'size-4'} />} data-action="send-voucher">
      {imaging ? t('invoice.image.making', 'جارٍ تجهيز الصورة…') : t('saledoc.send', 'أرسل على واتساب')}
    </Button>
  );
  const pdfButton = (
    <Button size={big} variant="secondary" busy={making} onClick={() => void sendPdf()} data-action="pdf-voucher">
      {t('saledoc.pdf', 'ملفّ PDF')}
    </Button>
  );
  const printButton = (
    <Button size={big} variant="secondary" icon={<Printer aria-hidden="true" className={done ? 'size-5' : 'size-4'} />} onClick={() => printAs(fileTitle)} data-action="print-voucher">
      {done ? t('voucher.print.short', 'اطبع') : t('voucher.print', 'اطبع السند')}
    </Button>
  );
  const canReceive = workspace ? can(workspace.role, 'payment.post') : false;

  return (
    <div className="flex flex-col gap-4" data-print-area>
      <PageStyle size="A5" />
      <BackLink to={back} label={t('paper.back', 'رجوع')} />
      {done ? (
        <section className="card flex flex-col gap-4 p-4 sm:p-6" aria-labelledby={`${data.entryId}-done`} data-print="hide" data-action="voucher-done">
          <div className="flex items-center gap-3" role="status">
            <span className="voucher-done-mark" aria-hidden="true">
              <svg viewBox="0 0 24 24" width="32" height="32" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round">
                <path d="M5 12.5l4.5 4.5L19 7.5" />
              </svg>
            </span>
            <h1 ref={doneTitle} tabIndex={-1} id={`${data.entryId}-done`} className="text-2xl font-semibold" data-action="voucher-done-title">
              {data.type === 'receipt' ? t('voucher.done.receipt', 'حُفظ سند القبض') : t('voucher.done.payment', 'حُفظ سند الصرف')}{' '}
              {/* الرقم كتلة واحدة لا تنكسر عند الشرطة («RC-» في سطر والباقي في الذي بعده على الهاتف). */}
              <bdi dir="ltr" className="whitespace-nowrap">
                {data.docNo}
              </bdi>
            </h1>
          </div>
          <p className="text-lg" data-action="voucher-done-sum">
            {data.type === 'receipt'
              ? t('voucher.done.sum.receipt', 'قبضنا {amount} دينار من «{party}» بتاريخ {day}.', { amount: moneyText(data.amount), party: data.party.name, day: fmtDay(data.onDate) })
              : t('voucher.done.sum.payment', 'دفعنا {amount} دينار إلى «{party}» بتاريخ {day}.', { amount: moneyText(data.amount), party: data.party.name, day: fmtDay(data.onDate) })}
          </p>
          <div className="grid gap-2 sm:grid-cols-3">
            {sendButton}
            {pdfButton}
            {printButton}
          </div>
          {canReceive && data.type === 'receipt' ? (
            <Link to={receiptPath(null, back)} className="inline-flex h-9 items-center self-start rounded-full border border-line-strong px-4 text-sm font-semibold hover:bg-surface-2" data-action="next-receipt">
              {t('voucher.next_receipt', 'سند قبض جديد')}
            </Link>
          ) : null}
        </section>
      ) : (
        header(
          <>
            {sendButton}
            {pdfButton}
            {printButton}
          </>,
        )
      )}
      {readyNow ? (
        <div data-print="hide" data-action="file-ready">
          <Notice
            tone="info"
            title={t('voucher.ready', 'الملفّ جاهز: اضغط «أرسله» لتختار التطبيق والجهة.')}
            action={
              <div className="flex flex-wrap gap-2">
                <Button size="sm" busy={sharing} onClick={() => (sharingNow.current ? undefined : void deliver(readyNow.file, readyNow.of))} data-action="send-ready">
                  {t('voucher.ready.send', 'أرسله')}
                </Button>
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => {
                    downloadFile(readyNow.file);
                    setReady(null);
                    toast({ tone: 'success', title: t('dayb.pdf.downloaded', 'حُفظ الملفّ «{name}» في التنزيلات على هذا الجهاز: أرسله من هناك إلى من تريد.', { name: readyNow.file.name }) });
                  }}
                  data-action="download-ready"
                >
                  {t('voucher.ready.download', 'نزّله')}
                </Button>
              </div>
            }
          />
        </div>
      ) : null}
      <VoucherPaper
        paperRef={paperRef}
        orgName={data.orgName}
        title={title}
        docNo={data.docNo}
        onDate={data.onDate}
        amount={data.amount}
        voided={data.void}
        postedBy={data.postedBy}
        postedAt={data.postedAt}
        lead={
          <VoucherLine label={data.type === 'receipt' ? t('voucher.from', 'استلمنا من السيّد:') : t('voucher.to', 'دفعنا إلى السيّد:')} action="voucher-party">
            {data.party.name}
            {data.party.phone ? (
              <>
                {' — '}
                <bdi dir="ltr">{fmtPhone(data.party.phone)}</bdi>
              </>
            ) : null}
          </VoucherLine>
        }
      >
        <VoucherFor voucher={data} back={here} />
        <VoucherLine label={t('voucher.method', 'طريقة الدفع:')} action="voucher-method">
          {methodText(data.type, data.account)}
        </VoucherLine>
        <VoucherLine label={t('voucher.book', 'الحساب:')} action="voucher-book">
          {bookLabel(data.book)}
        </VoucherLine>
      </VoucherPaper>
      <div className="flex flex-wrap gap-2" data-print="hide">
        <Link to={`/accounts/parties/${data.party.id}?book=${encodeURIComponent(data.book.id)}`} className="inline-flex h-9 items-center rounded-full border border-line-strong px-4 text-sm font-semibold hover:bg-surface-2" data-action="open-statement">
          {t('voucher.statement', 'كشف «{party}»', { party: data.party.name })}
        </Link>
      </div>
    </div>
  );
}
