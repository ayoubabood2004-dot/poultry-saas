import { ChevronDown, Ellipsis, FileDown, Send, type LucideIcon } from 'lucide-react';
import { useEffect, useId, useLayoutEffect, useRef, useState, useSyncExternalStore, type ReactNode, type RefObject } from 'react';
import { Link } from 'react-router-dom';
import { Button } from '../../components/ui/Button';
import { Num } from '../../components/ui/DataTable';
import { LoadFailed } from '../../components/ui/LoadFailed';
import { Notice } from '../../components/ui/Notice';
import { toast } from '../../components/ui/Toast';
import type { Day } from '../../domain/dates';
import type { Fils } from '../../domain/money';
import { describeError, NotConnectedError } from '../../lib/errors';
import { fmtDay, fmtMoney } from '../../lib/format';
import { t } from '../../lib/i18n';
import type { SaleRow } from '../../lib/repo/purchases';
import { downloadFile, reportImage, sendFile } from '../halls/reportImage';
import { printAs } from './birdParts';
import { INVOICE_IMAGE_OPTIONS, INVOICE_IMAGE_WIDTH } from './saleParts';
import './doc.css';

// قطع شاشات ما بعد البيع (تصميم المبيعات ٥–٧، docs/SALES_UX_PLAN.md): حالة الفاتورة شريحةً بنصّ، و«الشاشة عريضة؟» لأعمدة الجداول. وأنماطها في doc.css
// يستوردها هذا الملف وحده، فتدخل CSS حزمة المخزون الكسولة (StockRoutes-*.css: خارج الإقلاع والتثبيت المسبق) ولا صنف Tailwind جديداً (CSS الإقلاع بسقفه).
//
// الكلمات (تدقيق 2026-11-18: ستّ كلمات للدين في شاشات البيع): «الباقي» = ما بقي على الفاتورة الآن (open: القبض اللاحق يُنقصه)، و«دين» = ما بقي عند البيع
// (debt: لا يتغيّر بالقبض)، و«المدفوع» ما دُفع. والحالة من «الباقي» وما طرحته المرتجعات (0046): مدفوعة (لا باقٍ ودُفع منها شيء)، سُوّيت بمرتجع (لا باقٍ
// وكلّها طرحتها المرتجعات)، بالدين (الباقي = الصافي بعد طرح المرتجع)، جزء مدفوع (بينهما).

export type SaleTone = 'paid' | 'partial' | 'credit' | 'void' | 'free' | 'returned';

/** حالة الفاتورة من الصافي والباقي الآن (والملغاة والتي بلا مقابل أوّلاً). */
export function saleTone(sale: { status: 'posted' | 'void'; total: Fils; open: Fils; returnCredit?: Fils }): SaleTone {
  if (sale.status === 'void') return 'void';
  if (sale.total === 0n) return 'free';
  // ما بقي يُدفع بعد ما طرحته المرتجعات: دين طُرح منه مرتجع ولم يُدفع منه شيء «بالدين» لا «جزء مدفوع»، وما طرحته كلّه «سُوّيت بمرتجع» لا «مدفوعة».
  const due = sale.total - (sale.returnCredit ?? 0n);
  if (sale.open <= 0n) return due > 0n ? 'paid' : 'returned';
  if (sale.open >= due) return 'credit';
  return 'partial';
}

/** حالة صفّ القائمة: من ماله إن وصل، وإلّا من الدفع كما يقوله الخادم (دور بلا مبالغ). */
export function rowTone(row: Pick<SaleRow, 'status' | 'free' | 'payment' | 'paymentRefunded' | 'money'>): SaleTone {
  if (row.status === 'void') return 'void';
  if (row.free) return 'free';
  if (row.money) return saleTone({ status: row.status, total: row.money.lineTotal, open: row.money.open, returnCredit: row.money.returnCredit });
  if (row.payment === 'cash' && !row.paymentRefunded) return 'paid';
  return row.payment === 'credit' || row.paymentRefunded ? 'credit' : 'partial';
}

export function toneText(tone: SaleTone): string {
  switch (tone) {
    case 'paid':
      return t('saledoc.tone.paid', 'مدفوعة');
    case 'partial':
      return t('saledoc.tone.partial', 'جزء مدفوع');
    case 'credit':
      return t('saledoc.tone.credit', 'بالدين');
    case 'void':
      return t('saledoc.tone.void', 'ملغاة');
    case 'returned':
      return t('saledoc.tone.returned', 'سُوّيت بمرتجع');
    default:
      return t('saledoc.tone.free', 'بلا مقابل');
  }
}

/** شريحة الحالة: النصّ يقولها دائماً، واللون مساعد (أخضر مدفوعة، كهرمانيّ باقٍ، رماديّ ملغاة). */
export function StatusChip({ tone, action = 'sale-status', className = '', print }: { tone: SaleTone; action?: string; className?: string; print?: 'hide' }) {
  return (
    <span className={`sale-chip ${className}`} data-tone={tone} data-action={action} data-print={print}>
      {toneText(tone)}
    </span>
  );
}

/** علم يتذكّره الجهاز (localStorage): التخزين قد يرمي أو يعود فارغاً (نافذة خاصّة)، فالقراءة false والكتابة بلا أثر حينها. */
export function readFlag(key: string): boolean {
  try {
    return localStorage.getItem(key) === '1';
  } catch { // swallow-ok: تخزين ممنوع؛ الافتراض مطويّ
    return false;
  }
}

export function writeFlag(key: string, on: boolean): void {
  try {
    if (on) localStorage.setItem(key, '1');
    else localStorage.removeItem(key);
  } catch {
    /* swallow-ok: راحة لا حقيقة؛ بلا تخزين يعود الافتراض */
  }
}

const WIDE = '(min-width: 640px)';
const media = (): MediaQueryList | null => (typeof window !== 'undefined' && typeof window.matchMedia === 'function' ? window.matchMedia(WIDE) : null);
function subscribe(changed: () => void): () => void {
  const query = media();
  query?.addEventListener?.('change', changed);
  return () => query?.removeEventListener?.('change', changed);
}

/** الشاشة عريضة (sm فما فوق): أعمدة التفصيل في الجداول؛ والهاتف (وبيئة بلا matchMedia) بأعمدته القليلة. */
export function useWide(): boolean {
  return useSyncExternalStore(subscribe, () => media()?.matches ?? false, () => false);
}

/** بند في «⋯»: فعلٌ (onSelect) أو رابط (to)؛ والخطِر (الإلغاء) بلونه وآخر القائمة. */
export interface MenuItem {
  key: string;
  label: string;
  icon: LucideIcon;
  action: string;
  danger?: boolean;
  to?: string;
  onSelect?: () => void;
}

/** ما بين «⋯» وقائمته (0.375rem في .sale-menu). */
const MENU_GAP = 6;
/** ما بين القائمة والشريط السفليّ أو حافّة الشاشة. */
const MENU_EDGE = 8;

/** أعلى الشريط السفليّ الثابت حين يظهر (الهاتف، BottomBar بـdata-bottom-bar)، وإلّا أسفل الشاشة (كـfloorOf في جدول الحقل، 0041). */
function menuFloor(height: number): number {
  const bar = document.querySelector('[data-bottom-bar]')?.getBoundingClientRect?.();
  return bar && bar.height > 0 && bar.top > 0 && bar.top < height ? bar.top : height;
}

/** القائمة فوق «⋯» حين لا تتّسع تحته حتى floor، واتّسع ما فوقه لها أو كان أوسع ممّا تحته (كـplaceMenu في جدول الحقل، 0041). */
function menuOpensUp(button: { top: number; bottom: number }, height: number, floor: number): boolean {
  const below = floor - MENU_EDGE - (button.bottom + MENU_GAP);
  if (height <= below) return false;
  const above = button.top - MENU_GAP - MENU_EDGE;
  return height <= above || above > below;
}

/**
 * «⋯»: قائمة صغيرة لأفعال المستند النادرة (تصحيح الفاتورة وإلغاؤها، وإلغاء المرتجع): تُغلق بالنقر خارجها وEsc، وEsc يعيد التركيز إلى «⋯»؛ والتركيز على
 * أوّل بند حين تُفتح، والسهمان بين البنود. والبنود من مراجعها هي (لا بحث في الشجرة)، ومرجع «⋯» من الصفحة لتعيد إليه التركيز بعد النافذة. وتنفتح فوق
 * «⋯» (data-up) حين يغطّيها الشريط السفليّ تحته (مراجعة 0046 UA2-2: لمسةٌ تمرّر الصفحة لتظهرها تغلقها).
 */
export function MoreMenu({ items, trigger }: { items: readonly MenuItem[]; trigger: RefObject<HTMLButtonElement> }) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const menu = useRef<HTMLDivElement>(null);
  // البنود المرسومة بترتيبها: مرجع كلّ بند يضعه حين يُرسم ويمحوه (null) حين يُزال.
  const nodes = useRef<(HTMLElement | null)[]>([]);
  // الاتّجاه بقياس القائمة بعد رسمها تحت «⋯» وقبل ظهورها؛ بلا قياس (DOM بلا تخطيط) تبقى تحته. والقائمة تُرسم من جديد بكلّ فتح، فلا يبقى data-up قديم.
  useLayoutEffect(() => {
    if (!open) return;
    const node = menu.current;
    const at = trigger.current?.getBoundingClientRect?.();
    const size = node?.getBoundingClientRect?.();
    const height = window.innerHeight || 0;
    if (!node || !at || !size || height === 0) return;
    if (menuOpensUp(at, size.height, menuFloor(height))) node.setAttribute('data-up', '');
  }, [open, trigger]);
  useEffect(() => {
    if (!open) return;
    // التركيز على أوّل بند حين تُفتح (لوحة المفاتيح وقارئ الشاشة).
    nodes.current.find((node) => node !== null)?.focus?.();
    const away = (event: Event) => {
      if (box.current && !box.current.contains(event.target as Node)) setOpen(false);
    };
    const keys = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false);
        trigger.current?.focus?.();
        return;
      }
      if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
      const entries = nodes.current.filter((node): node is HTMLElement => node !== null);
      if (entries.length === 0) return;
      event.preventDefault();
      const at = entries.indexOf(document.activeElement as HTMLElement);
      const next = event.key === 'ArrowDown' ? (at + 1) % entries.length : (at <= 0 ? entries.length : at) - 1;
      entries[next]?.focus?.();
    };
    document.addEventListener('pointerdown', away);
    document.addEventListener('keydown', keys);
    return () => {
      document.removeEventListener('pointerdown', away);
      document.removeEventListener('keydown', keys);
    };
  }, [open, trigger]);
  return (
    <div className="sale-more" ref={box}>
      <Button
        ref={trigger}
        variant="secondary"
        className="sale-btn sale-btn-icon"
        aria-label={t('saledoc.more', 'أفعال أخرى')}
        title={t('saledoc.more', 'أفعال أخرى')}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={`${id}-menu`}
        onClick={() => setOpen(!open)}
        data-action="sale-more"
      >
        <Ellipsis aria-hidden="true" className="size-5" />
      </Button>
      {open ? (
        <div id={`${id}-menu`} ref={menu} role="menu" className="sale-menu">
          {items.map((item, index) => {
            const Icon = item.icon;
            const keep = (node: HTMLElement | null) => {
              nodes.current[index] = node;
            };
            const className = item.danger ? 'sale-menu-danger' : 'sale-menu-item';
            const content = (
              <>
                <Icon aria-hidden="true" className="size-5" />
                {item.label}
              </>
            );
            return item.to !== undefined ? (
              <Link key={item.key} ref={keep} to={item.to} role="menuitem" className={className} onClick={() => setOpen(false)} data-action={item.action}>
                {content}
              </Link>
            ) : (
              <button
                key={item.key}
                ref={keep}
                type="button"
                role="menuitem"
                className={className}
                onClick={() => {
                  setOpen(false);
                  item.onSelect?.();
                }}
                data-action={item.action}
              >
                {content}
              </button>
            );
          })}
        </div>
      ) : null}
    </div>
  );
}

/**
 * المستند قبل أن يُقرأ (الفاتورة والمرتجع): بلا اتصال (ولا نسخة على الجهاز)، أو تعذّرت القراءة بـ«أعد المحاولة»، أو جارٍ الفتح؛ والرجوع فوقه.
 */
export function DocGate({ back, error, what, onRetry }: { back: ReactNode; error: unknown; what: string; onRetry: () => void }) {
  const offline = error instanceof NotConnectedError ? describeError(error) : null;
  return (
    <div className="flex flex-col gap-4">
      {back}
      {offline ? (
        <Notice tone="info" title={offline.title}>
          {offline.detail}
        </Notice>
      ) : error ? (
        <LoadFailed what={what} error={error} onRetry={onRetry} />
      ) : (
        <p role="status" className="py-6 text-center text-sm text-ink-muted">
          {t('page.loading', 'جارٍ الفتح…')}
        </p>
      )}
    </div>
  );
}

/** طلبٌ لم يُعرف جوابه (إلغاء أو مرتجع): تنبيه في رأس الصفحة لا يُطبع، و«أعد المحاولة» تفتح نافذته مجمَّدةً به. */
export function RetryBanner({ action, retry, title, onRetry }: { action: string; retry: string; title: string; onRetry: () => void }) {
  return (
    <div className="print:hidden" data-action={action}>
      <Notice
        tone="warning"
        title={title}
        action={
          <Button size="sm" variant="secondary" className="sale-btn" onClick={onRetry} data-action={retry}>
            {t('purchase.retry', 'أعد المحاولة')}
          </Button>
        }
      />
    </div>
  );
}

/** ما يختلف بين صورتي الفاتورة والمرتجع: اسم الملفّ وعنوان المشاركة (والطباعة)، وجملتا التنزيل وتعذّر التجهيز. ثابتٌ في وحدة الصفحة. */
export interface DocImageSay<T> {
  name: (of: T) => string;
  title: (of: T) => string;
  downloaded: (name: string) => string;
  failed: () => string;
}

/**
 * «أرسل على واتساب» و«ملفّ PDF» لورقة المستند (الفاتورة والمرتجع، 0046 «أ»): الصورة تُجهَّز فور التحميل في وقت فراغ المتصفّح (الخطوط أوّلاً، ثمّ نسخة
 * الورقة بعرض ثابت وبالسمة الفاتحة)، فاللمسة الأولى تنادي navigator.share داخل النقرة بملفّ جاهز، وإلّا تُجهَّز عند اللمس؛ ولمسة ثانية والمشاركة مفتوحة لا
 * تفعل شيئاً (A8). والصورة الجاهزة و«أرسلها» مربوطتان بالقراءة التي صُنعتا منها (of): قراءة جديدة تغيّر الورقة فلا تُرسل القديمة، وblocked (قراءة قديمة
 * بعد كتابة، A2) يعطّل الإرسال والطباعة. reset بعد كتابة: لا صورة قديمة.
 */
export function useDocImage<T>(of: T | null, paperRef: RefObject<HTMLElement>, say: DocImageSay<T>, blocked: boolean) {
  const [imaging, setImaging] = useState(false);
  // مشاركة مفتوحة الآن: لمسة ثانية لا تفتح أخرى ولا تنزّل الصورة (InvalidStateError، مراجعة A8). المرجع للّمستين في الحدث نفسه، والحالة للزرّ.
  const sharingNow = useRef(false);
  const [sharing, setSharing] = useState(false);
  const [prepared, setPrepared] = useState<{ of: T; file: File } | null>(null);
  const preparedFor = useRef<T | null>(null);
  const [ready, setReady] = useState<{ of: T; file: File; title: string } | null>(null);

  useEffect(() => {
    if (!of) return;
    let cancelled = false;
    const run = () => {
      const paper = paperRef.current;
      if (cancelled || !paper || preparedFor.current === of) return;
      preparedFor.current = of;
      const fonts = typeof document !== 'undefined' && 'fonts' in document ? document.fonts.ready : Promise.resolve();
      fonts
        .then(() => (cancelled ? null : reportImage(paper, say.name(of), INVOICE_IMAGE_WIDTH, INVOICE_IMAGE_OPTIONS)))
        .then(
          (file) => {
            if (file && !cancelled) setPrepared({ of, file });
            else if (preparedFor.current === of) preparedFor.current = null;
          },
          () => {
            preparedFor.current = null;
            // swallow-ok: التجهيز المسبق تحسين؛ تعذّره يُبقي الطريق القديم (تُجهَّز عند اللمس ويُقال إن تعذّرت).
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
  }, [of, paperRef, say]);

  const deliver = async (file: File, title: string, from: T) => {
    sharingNow.current = true;
    setSharing(true);
    try {
      const outcome = await sendFile(file, title);
      setReady(outcome === 'blocked' ? { of: from, file, title } : null);
      if (outcome === 'downloaded') toast({ tone: 'success', title: say.downloaded(file.name) });
    } finally {
      sharingNow.current = false;
      setSharing(false);
    }
  };
  const renderAndSend = async (from: T) => {
    const paper = paperRef.current;
    if (!paper || imaging) return;
    preparedFor.current = from;
    setImaging(true);
    setReady(null);
    let file: File;
    try {
      // فاتحةً ولو كان الجهاز بالسمة الداكنة: الصورة للزبون (مراجعة 0033 D2).
      file = await reportImage(paper, say.name(from), INVOICE_IMAGE_WIDTH, INVOICE_IMAGE_OPTIONS);
    } catch {
      preparedFor.current = null;
      setImaging(false);
      toast({ tone: 'danger', title: say.failed() });
      return;
    }
    setImaging(false);
    setPrepared({ of: from, file });
    await deliver(file, say.title(from), from);
  };
  // الصورة الجاهزة تُشارك داخل النقرة نفسها (sendFile ينادي share قبل أيّ انتظار)؛ وإلّا تُجهَّز الآن. ومشاركة مفتوحة أو قراءة قديمة: لا شيء.
  const send = () => {
    if (!of || sharingNow.current || blocked) return;
    if (prepared && prepared.of === of) {
      setReady(null);
      void deliver(prepared.file, say.title(of), of);
      return;
    }
    void renderAndSend(of);
  };
  const shown = ready !== null && ready.of === of && !blocked ? ready : null;
  return {
    /** بعد كتابة (إلغاء أو قبض): الصورة القديمة لا تُرسل. */
    reset: () => {
      setReady(null);
      setPrepared(null);
      preparedFor.current = null;
    },
    /** «أرسل على واتساب»: primary حين هو الفعل الأوّل، وxl في بطاقة النجاح. */
    sendButton: (primary: boolean, xl = false) => (
      <Button
        variant={primary ? 'primary' : 'secondary'}
        className={`sale-btn sale-send ${xl ? 'sale-btn-xl' : ''}`}
        size="lg"
        busy={imaging || sharing}
        disabled={blocked}
        onClick={send}
        icon={<Send aria-hidden="true" className="size-5" />}
        data-action="send-image"
      >
        {imaging ? t('invoice.image.making', 'جارٍ تجهيز الصورة…') : t('saledoc.send', 'أرسل على واتساب')}
      </Button>
    ),
    printButton: (
      <Button
        variant="secondary"
        className="sale-btn"
        disabled={blocked}
        onClick={() => (of ? printAs(say.title(of)) : undefined)}
        icon={<FileDown aria-hidden="true" className="size-5" />}
        data-action="print-sale"
        title={t('invoice.print', 'اطبع أو احفظ PDF')}
      >
        {t('saledoc.pdf', 'ملفّ PDF')}
      </Button>
    ),
    /** المشاركة رُفضت خارج اللمسة (blocked): «أرسلها» بلمسة جديدة، أو «نزّلها». */
    notice: shown ? (
      <div className="print:hidden" data-action="image-ready">
        <Notice
          tone="info"
          title={t('invoice.image.ready', 'الصورة جاهزة: اضغط «أرسلها» لتختار التطبيق والزبون.')}
          action={
            <div className="flex flex-wrap gap-2">
              <Button className="sale-btn" busy={sharing} onClick={() => (sharingNow.current ? undefined : void deliver(shown.file, shown.title, shown.of))} data-action="send-ready">
                {t('halls.day.image.send', 'أرسلها')}
              </Button>
              <Button
                variant="secondary"
                className="sale-btn"
                onClick={() => {
                  downloadFile(shown.file);
                  setReady(null);
                  toast({ tone: 'success', title: say.downloaded(shown.file.name) });
                }}
                data-action="download-ready"
              >
                {t('invoice.image.download', 'نزّلها')}
              </Button>
            </div>
          }
        />
      </div>
    ) : null,
  };
}

/** قسمٌ في صفحة المستند لا يُطبع (الورقة تُطبع وحدها): عنوانه ثمّ ما فيه. */
export function DocSection({ action, title, children }: { action: string; title: string; children: ReactNode }) {
  return (
    <section className="sale-section print:hidden" data-action={action}>
      <h2 className="sale-section-title">{title}</h2>
      {children}
    </section>
  );
}

/** «الورقة كما تصل الزبون» مطويّةً آخر الصفحة بزرّ يفتحها؛ وهي ما يُطبع ويُصوَّر مفتوحةً أو مطويّة. */
export function PaperSlot({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" className="sale-disclosure print:hidden" aria-expanded={open} onClick={() => setOpen(!open)} data-action="toggle-paper">
        <span>{open ? t('saledoc.paper.hide', 'أخفِ الورقة') : t('saledoc.paper.show', 'الورقة كما تصل الزبون')}</span>
        <ChevronDown aria-hidden="true" className="size-5 sale-disclosure-icon" />
      </button>
      <div className="sale-paper-slot" data-open={open ? '' : undefined}>
        {children}
      </div>
    </>
  );
}

/** المبلغ بالدينار الصحيح (خلية أو سطر). */
export const money0 = (amount: Fils) => <Num>{fmtMoney(amount, 0)}</Num>;

/** مسار برجوعه (?back=). */
export const backed = (path: string, back: string): string => `${path}?back=${encodeURIComponent(back)}`;

/** آخر قراءة ناجحة تبقى معروضة أثناء القراءة من جديد (بعد كتابة). الصفحة بمفتاح معرّفها، فلا تبقى فيها قراءة مستند آخر. */
export function useKept<T>(value: T | null): T | null {
  const [kept, setKept] = useState<T | null>(null);
  if (value !== null && value !== kept) setKept(value);
  return value ?? kept;
}

/** المستند الذي يُعرض أعلى إيصاله (الفاتورة والمرتجع). */
interface ReceiptDoc {
  walkIn: boolean;
  partyId: string;
  partyName: string;
  warehouseName: string;
}

/**
 * أعلى بطاقة الإيصال (kind: «sale» أو «return» في أسماء أجزائها): الزبون (النقديّ بكلمته، وباسمه رابطاً إلى كشفه لمن يرى الحسابات)، واليوم والمخزن بفاصل
 * ملتصق بالمخزن لا آخر السطر (مراجعة Q12)، والشريحة؛ ثمّ ما بين ذلك والصافي (children)، والصافي كبيراً (والملغى مشطوباً).
 */
export function ReceiptTop({ kind, doc, day, total, voided, accounts, chip, children }: { kind: string; doc: ReceiptDoc; day: Day; total: Fils; voided: boolean; accounts: boolean; chip: ReactNode; children?: ReactNode }) {
  return (
    <>
      <div className="sale-receipt-top">
        <div className="min-w-0">
          <p className="sale-who" data-action={`${kind}-party`}>
            {doc.walkIn ? (
              t('invoice.walk_in', 'زبون نقديّ')
            ) : accounts ? (
              <Link to={`/accounts/parties/${doc.partyId}`} className="sale-who-link">
                {doc.partyName}
              </Link>
            ) : (
              doc.partyName
            )}
          </p>
          <p className="sale-meta">
            <Num>{fmtDay(day)}</Num>
            <span>
              <span aria-hidden="true">{'\u{B7}\u{A0}'}</span>
              <span data-action={`${kind}-store`}>{doc.warehouseName}</span>
            </span>
          </p>
        </div>
        {chip}
      </div>
      {children}
      <p className={`sale-net ${voided ? 'sale-net-void' : ''}`} data-action={`${kind}-net`}>
        {money0(total)}
        <span className="sale-net-unit">{t('saledoc.dinar', 'دينار')}</span>
      </p>
    </>
  );
}

/** المستند ملغى: العنوان وسببه، وما يزيده كلّ مستند (children). */
export function VoidNotice({ action, title, reason, children }: { action: string; title: string; reason: string | null | undefined; children: ReactNode }) {
  return (
    <div className="print:hidden">
      <Notice tone="warning" title={title}>
        <span className="flex flex-col gap-1" data-action={action}>
          {reason ? <span>{t('sale.doc.void.reason', 'السبب: {reason}', { reason })}</span> : null}
          {children}
        </span>
      </Notice>
    </div>
  );
}

/** جملة تحت الأفعال لا تُطبع (لماذا لا يُفعل شيء، ومن سجّل)؛ ولا شيء بلا نصّ. */
export function Hint({ action, children }: { action: string; children: ReactNode }) {
  return children ? (
    <p className="sale-hint print:hidden" data-action={action}>
      {children}
    </p>
  ) : null;
}

/** فاصل «·» ملتصق بما بعده (مسافة لا تنكسر)، فلا يبقى وحده آخر السطر (مراجعة Q12). */
export const SEP = ' \u{B7}\u{A0}';

/** أجزاء سطرٍ بالفاصل، بلا الغائبة. */
export const joinParts = (parts: readonly (string | null)[]): string => parts.filter((part): part is string => part !== null).join(SEP);
