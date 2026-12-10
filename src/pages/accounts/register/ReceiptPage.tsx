import { useCallback, useDeferredValue, useEffect, useId, useRef, useState, type KeyboardEvent } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { PageHeader } from '../../../components/PageHeader';
import { Button } from '../../../components/ui/Button';
import { DataTable, type Column } from '../../../components/ui/DataTable';
import { Field } from '../../../components/ui/Field';
import { LoadFailed } from '../../../components/ui/LoadFailed';
import { MoneyInput } from '../../../components/ui/MoneyInput';
import { Notice } from '../../../components/ui/Notice';
import { toast } from '../../../components/ui/Toast';
import type { Day } from '../../../domain/dates';
import { can } from '../../../domain/permissions';
import { CopyNoteView, useCopiedForm } from '../../../lib/copiedForm';
import { describeError, NotConnectedError } from '../../../lib/errors';
import { noSubmit } from '../../../lib/formKeys';
import { holdRun } from '../../../lib/keptOwner';
import { fmtDay, fmtInt, fmtMoney, fmtPhone } from '../../../lib/format';
import { t } from '../../../lib/i18n';
import { onlineStore } from '../../../lib/online';
import * as cash from '../../../lib/repo/cash';
import * as parties from '../../../lib/repo/parties';
import type { BookRef, PaymentInput } from '../../../lib/repo/parties';
import { isMissingFunction, loadRegister, type RegisterPage as Page, type RegisterRow } from '../../../lib/repo/register';
import type { PartyStatement, StatementBook } from '../../../lib/repo/statement';
import * as statements from '../../../lib/repo/statement';
import { useDirtyForm } from '../../../lib/pwa/dirty';
import { useSession } from '../../../lib/session';
import { useStore } from '../../../lib/store';
import { useLoad } from '../../../lib/useLoad';
import { statementPath } from '../debts/DebtsPage';
import { BackLink, backTarget, moneyText } from '../papers';
import { afterFailure, BookPicker, bookLabel, CashAccountPicker, DayField, freshAttempt, FrozenAttempt, paymentProblems, paymentSentence, postingDay, recordedToast, type Attempt, type PaymentForm, type Sent } from '../shared';
import { readReceiptPending, receiptPendingKey, storeReceiptPending } from './receiptPending';
import { Remaining } from './RegisterPage';

// سند قبض مباشر (عقد 0042 هـ، كلمة المالك 2026-12-05: «سند قبض ببحث بسيط باسم الزبون وطباعة تُرسل بواتساب وحفظ»): بحث باسم الزبون أو هاتفه في سجلّ
// العملاء (parties_register)، ثمّ ما تبقى عليه لكلّ حساب من كشفه (party_statement_v2: الرصيد حتى يوم الخادم)، ثمّ المبلغ والصندوق (الواحد يُختار وحده)
// والتاريخ (يوم الخادم) والحساب (الواحد يُختار وحده)، و«احفظ» ← record_party_payment بطريق «قبضنا» نفسه (paymentProblems والمحاولة بمرجعها، shared.tsx)،
// ثمّ صفحة السند ?done=1 بإرسال واتساب. يحتاج الاتّصال: بلاه الزرّ معطّل بجملة. والطلب بمرجعه ومعرّف قيده يُحفظ خارج المكوّن قبل أن يخرج (receiptPending،
// درس 2026-11-10): الرجوع ثمّ العودة أو إعادة التحميل أو تبويب آخر قبل الجواب تعيد الشاشة مجمَّدة به، والإعادة به وحده؛ فلا قبض ثانٍ بمرجع جديد.
// ولا يوم من ساعة الجهاز في الشاشة (درس 2026-11-13): التاريخ الافتراضيّ وحدّ الأيام السبعة وأوّل مدّة الكشف كلّها يوم الخادم.

/** أوّل ما يُعرض من نتائج البحث (كمنتقي الجهة: «20 من المجموع N» ثمّ «اكتب أكثر»). */
const PICK_LIMIT = 20;

/** صفحة السند بعد الحفظ: حالة النجاح وإرسال واتساب، والرجوع إلى حيث بدأ القبض. */
export const voucherDonePath = (entryId: string, back: string): string => `/accounts/voucher/${entryId}?${new URLSearchParams({ done: '1', back }).toString()}`;

/** حسابات الجهة بشكل منتقي الحساب. */
const asBookRef = (book: StatementBook): BookRef => ({ id: book.bookId, divisionId: book.divisionId, divisionKind: book.divisionKind, code: book.code, name: book.name, goLiveOn: null });

const PILL = 'inline-flex h-9 items-center rounded-full border border-line-strong px-4 text-sm font-semibold hover:bg-surface-2';

/** القبض بطريق الجهات القديم: لجهة لا حركة لها بعد (سجلّ العملاء لا يعرضها) أو حين لا سجلّ على الخادم. */
function OldReceiptLink() {
  return (
    <Link to="/accounts/parties?new=payment" className={PILL} data-action="old-receipt">
      {t('home.do.payment', 'قبضت من جهة')}
    </Link>
  );
}

/** البحث باسم الزبون أو هاتفه: النتائج بما تبقى على كلّ منها، والضغطة تختاره. */
function ReceiptSearch({ onPick }: { onPick: (row: RegisterRow) => void }) {
  const id = useId();
  const [search, setSearch] = useState('');
  const deferred = useDeferredValue(search);
  const load = useCallback(() => loadRegister({ search: deferred, limit: PICK_LIMIT }), [deferred]);
  const found = useLoad(load, deferred);
  // النتائج السابقة تبقى أثناء البحث الجديد (القائمة لا تومض مع كلّ حرف).
  const [kept, setKept] = useState<Page | null>(null);
  if (found.data !== null && found.data !== kept) setKept(found.data);
  const shown = found.data ?? kept;
  const missing = isMissingFunction(found.error);
  const onKey = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key !== 'Enter' || event.nativeEvent.isComposing) return;
    // Enter للبحث نفسه: يختار الزبون حين تبقى نتيجة واحدة، ولا ينتقل ولا يرسل شيئاً غير ذلك.
    event.preventDefault();
    const rows = found.data?.rows ?? [];
    if (rows.length === 1 && rows[0]) onPick(rows[0]);
  };
  if (found.error instanceof NotConnectedError) {
    const { title, detail } = describeError(found.error);
    return (
      <Notice tone="info" title={title}>
        {detail}
      </Notice>
    );
  }
  return (
    <section className="card flex flex-col gap-3 p-4 sm:p-6" data-action="receipt-search">
      <Field id={id} label={t('rcpt.search', 'ابحث باسم الزبون أو هاتفه')}>
        <input id={id} type="search" className="input" autoComplete="off" autoFocus value={search} onChange={(event) => setSearch(event.target.value)} onKeyDown={onKey} data-enter="own" data-action="receipt-search-input" />
      </Field>
      {missing ? (
        <div data-action="register-missing">
          <Notice tone="info" title={t('rcpt.missing.title', 'البحث بسجلّ العملاء لم يُفعَّل على الخادم بعد')} action={<OldReceiptLink />}>
            {t('rcpt.missing.detail', 'يعمل حين تُحدَّث قاعدة البيانات. إلى ذلك الحين سجّل القبض من «قبضت من جهة».')}
          </Notice>
        </div>
      ) : found.error ? (
        <LoadFailed what={t('register.what', 'سجلّ العملاء')} error={found.error} onRetry={found.retry} />
      ) : !shown ? (
        <p role="status" className="py-4 text-center text-sm text-ink-muted">
          {t('page.loading', 'جارٍ الفتح…')}
        </p>
      ) : (
        <>
          <ul className="flex flex-col divide-y divide-line overflow-hidden rounded-2xl border border-line" aria-busy={found.loading || undefined} data-action="receipt-results">
            {shown.rows.map((row) => (
              <li key={row.partyId}>
                <button type="button" className="flex w-full items-center justify-between gap-3 px-4 py-3 text-start hover:bg-surface-2" onClick={() => onPick(row)} data-action="pick-party">
                  <span className="min-w-0">
                    <span className="block font-medium">{row.name}</span>
                    {row.phone ? (
                      <span className="block text-sm text-ink-muted">
                        <bdi dir="ltr">{fmtPhone(row.phone)}</bdi>
                      </span>
                    ) : null}
                  </span>
                  <Remaining amount={row.balance} />
                </button>
              </li>
            ))}
            {shown.rows.length === 0 ? (
              <li className="px-4 py-3 text-sm text-ink-muted" data-action="receipt-none">
                {t('register.empty.search', 'لا جهة بهذا الاسم أو الهاتف.')}
              </li>
            ) : null}
          </ul>
          {shown.totals.parties > shown.rows.length ? (
            <p role="status" className="text-sm text-ink-muted" data-capped>
              {t('party.pick.capped', '{shown} من المجموع {total}؛ اكتب أكثر من الاسم لتضييق البحث.', { shown: fmtInt(shown.rows.length), total: fmtInt(shown.totals.parties) })}
            </p>
          ) : null}
          <p className="flex flex-wrap items-center gap-2 text-sm text-ink-muted">
            {t('rcpt.not_listed', 'جهة بلا حركة بعد لا تظهر هنا؛ سجّل قبضها من «قبضت من جهة».')}
            <OldReceiptLink />
          </p>
        </>
      )}
    </section>
  );
}

/**
 * أوّل مدّة الصناديق: ثابت لا من ساعة الجهاز. رصيدها الختاميّ (وهو ما يعرضه المنتقي) لا يتغيّر بأوّل المدّة، والمدّة حتى يوم الخادم (to = null) فجوابها
 * يحمل يومه؛ وأوّل سنة الجهاز (defaultPeriod) كان يُرفض «حدّد المدّة» حين تسبق ساعته يوم الخادم إلى سنة جديدة.
 */
const BOXES_FROM: Day = '2000-01-01';

/** الخانات كما كُتبت؛ والتاريخ null ما لم يُكتب: يوم الخادم حين يصل. */
type ReceiptFields = Omit<PaymentForm, 'party' | 'day'> & { day: string | null };

/** النموذج من طلبٍ رُفض أو لم يخرج (يعود إلى خاناته كما أُرسل). */
const formOf = (input: PaymentInput): ReceiptFields => ({ bookId: input.bookId, amount: fmtMoney(input.amount, 0), accountId: input.accountId, day: fmtDay(input.onDate) });

function ReceiptForm({ partyId, back, pendingKey, onChangeParty }: { partyId: string; back: string; pendingKey: string; onChangeParty: () => void }) {
  const id = useId();
  const navigate = useNavigate();
  const online = useStore(onlineStore);
  // الصناديق أوّلاً (حتى يوم الخادم)، ثمّ ما تبقى لكلّ حساب من كشف الجهة حتى يوم الخادم بمدّة تبدأ بيومه الذي أرسلته الصناديق (سطور يوم واحد، والرصيد
  // الختاميّ لا يتغيّر بأوّل المدّة): لا يوم من ساعة الجهاز في الطلبين، فجهاز متقدّم لا يطلب مدّة تبدأ بعد يوم الخادم فتُرفض.
  // والكشف يبدأ بعد انتظار الصناديق، فيحمل محاولة useLoad (holdRun): نسخته تسقط حين يُغادَر الزبون إلى غيره في المسار نفسه (مراجعة «ن» N2).
  const loadSheet = useCallback(async () => {
    const later = holdRun();
    const boxes = await cash.loadCashBalances(BOXES_FROM, null);
    const statement = await later(() => statements.loadPartyStatement(partyId, null, boxes.to, null));
    return { boxes, statement };
  }, [partyId]);
  const sheet = useLoad(loadSheet, partyId);
  // طلب معلَّق من فتح سابق أو قبل إعادة التحميل: تعود الشاشة مجمَّدة به (المفتاح بالجهة، فالمكوّن يُركَّب من جديد لكلّ جهة).
  const [attempt, setAttempt] = useState<Attempt<PaymentInput>>(() => {
    const pending = readReceiptPending(pendingKey);
    return pending && pending.input.partyId === partyId ? { ref: pending.ref, frozen: { input: pending.input, summary: pending.summary } } : freshAttempt<PaymentInput>();
  });
  const [form, setForm] = useState<ReceiptFields>({ bookId: '', amount: '', accountId: '', day: null });
  const [errors, setErrors] = useState<ReturnType<typeof paymentProblems>['errors']>({});
  const [failure, setFailure] = useState<unknown>(null);
  const [busy, setBusy] = useState(false);
  // لمستان سريعتان لا ترسلان مرّتين (الحالة تتأخّر رسمة)، ونتيجة تصل بعد مغادرة الشاشة تُقال بإشعار لا بانتقال.
  const sending = useRef(false);
  const live = useRef(true);
  useEffect(() => {
    live.current = true;
    return () => {
      live.current = false;
    };
  }, []);
  const statement = sheet.data?.statement ?? null;
  const party = statement?.party ?? null;
  const books = statement?.books ?? [];
  const accounts = sheet.data?.boxes.accounts ?? null;
  const activeBoxes = (accounts ?? []).filter((account) => !account.archived);
  // يوم الخادم (today في الكشف): التاريخ الافتراضيّ وحدّ الأيام السبعة، لا ساعة الجهاز؛ وإن عُرض الكشف من نسخة الجهاز فمن قراءة الخادم قبل الحفظ
  // (copiedForm، قرار المالك 2026-12-09).
  const copied = useCopiedForm<PartyStatement>();
  const today = copied.pick(statement)?.today ?? null;
  // الحساب الواحد والصندوق الواحد يُختاران وحدهما (العقد هـ)؛ وإلّا يختار المستخدم.
  const bookId = form.bookId || (books.length === 1 && books[0] ? books[0].bookId : '');
  const accountId = form.accountId || (activeBoxes.length === 1 && activeBoxes[0] ? activeBoxes[0].accountId : '');
  const current: PaymentForm = { party, bookId, amount: form.amount, accountId, day: form.day ?? (today ? fmtDay(today) : '') };
  const input = today ? paymentProblems(current, today, copied.due).input : null;
  const book = books.find((option) => option.bookId === bookId);
  const sentence = input && party && book ? paymentSentence('payment', party.name, bookLabel(book), input.amount) : '';
  // الفائض قبل الحفظ بجملة «قبضنا» نفسها (AllocationSummary): ما يزيد على ما تبقى على الجهة في الحساب المختار (وكلّه إن لم يبقَ عليها شيء) يبقى رصيداً لها فيه.
  // وما تبقى قد يحمل فلوساً والمبلغ بالدينار الصحيح، فالفائض بـmoneyText (fmtMoney بلا كسور يرمي على الكسر).
  const surplus = input && book ? input.amount - (book.closing > 0n ? book.closing : 0n) : 0n;
  const ready = Boolean(party && sheet.data && books.length > 0);
  const dirty = form.amount !== '' || form.bookId !== '' || form.accountId !== '';
  useDirtyForm(busy || attempt.frozen !== null || dirty);
  const set = (patch: Partial<ReceiptFields>) => setForm((before) => ({ ...before, ...patch }));

  /** يرسل بمرجع المحاولة: الطلب يُحفظ قبل أن يخرج، ويُمحى بجواب نهائي (حُفظ أو رُفض أكيداً)، ويبقى بنتيجة مجهولة فتتجمّد الشاشة به. */
  const send = async (sent: Sent<PaymentInput>, tried: Attempt<PaymentInput>) => {
    if (sending.current) return;
    sending.current = true;
    setBusy(true);
    setFailure(null);
    storeReceiptPending(pendingKey, { v: 1, ref: tried.ref, input: sent.input, summary: sent.summary });
    try {
      const posted = await parties.recordPayment(tried.ref, sent.input);
      storeReceiptPending(pendingKey, null);
      if (live.current) navigate(voucherDonePath(posted.id, back), { replace: true });
      else toast({ tone: 'success', title: t('payment.done', 'سُجّل القبض {doc}', { doc: posted.docNo ?? '' }) });
    } catch (caught) {
      const next = afterFailure(tried, sent, caught);
      if (next === 'recorded') {
        // المرجع محجوز لقبض ثبت من محاولة سابقة: لا يُسجَّل ثانيةً، والكشف يُظهره.
        storeReceiptPending(pendingKey, null);
        recordedToast();
        if (live.current) navigate(statementPath(sent.input.partyId, back), { replace: true });
        return;
      }
      if (next.frozen) {
        // لا نعرف إن حُفظ: الطلب باقٍ خارج المكوّن، والإعادة به وحده.
        if (live.current) {
          setAttempt(next);
          setFailure(caught);
        } else {
          toast({ tone: 'warning', title: t('rcpt.unknown_away', 'لم تُعرف نتيجة سند القبض: افتح «سند قبض» للجهة نفسها وأعد المحاولة؛ لن يُسجَّل مرّتين.') });
        }
        return;
      }
      // جواب أكيد بلا قبض (رفض، أو لم يخرج الطلب، أو رجع لتزاحم، أو الهويّة؛ afterFailure يجمّد ما سواها): ما أُرسل يعود إلى الخانات، والطلب المحفوظ يُمحى.
      storeReceiptPending(pendingKey, null);
      if (live.current) {
        setAttempt(next);
        setForm(formOf(sent.input));
        setFailure(caught);
      } else {
        const { title, detail } = describeError(caught);
        toast({ tone: 'danger', title: t('rcpt.refused_away', 'لم يُسجَّل سند القبض.'), detail: `${title}. ${detail}` });
      }
    } finally {
      sending.current = false;
      if (live.current) setBusy(false);
    }
  };

  /** يوم السند الذي يحمله النموذج بمصدر يومه (أو خطؤه): ما تقارنه القراءة قبل الحفظ. */
  const dayOf = (source: PartyStatement, due: boolean): string => {
    const at = postingDay(form.day ?? fmtDay(source.today), source.today, !due);
    return at.day ?? at.error ?? '';
  };

  const save = () => {
    if (busy || copied.checking || !online || !today || !statement || !sheet.data) return;
    const checked = paymentProblems(current, today, copied.due);
    setErrors(checked.errors);
    if (!checked.input || !ready || !sentence) return;
    const sent = { input: checked.input, summary: sentence };
    const from = sheet.data.boxes.to;
    const typed = form.day;
    // وقف الحفظ بعد القراءة: أخطاء الخانات بيوم الخادم (تُحفظ عند الضغط، والضغطة كانت بلا حدود يوم النسخة).
    const refuse = (fresh: PartyStatement) => setErrors(paymentProblems({ ...current, day: typed ?? fmtDay(fresh.today) }, fresh.today).errors);
    copied.gate(() => statements.loadPartyStatement(partyId, null, from, null), statement, dayOf, () => void send(sent, attempt), refuse);
  };

  const failed = failure ? describeError(failure) : null;
  const offline = !online ? (
    <p role="status" className="text-sm font-medium text-warn-700 dark:text-warn-300" data-action="receipt-offline">
      {attempt.frozen ? t('rcpt.offline.retry', 'بلا اتصال الآن: أعد المحاولة حين يعود الاتصال.') : t('rcpt.offline', 'بلا اتصال: سند القبض يُحفظ على الخادم، فاحفظه حين يعود الاتصال.')}
    </p>
  ) : null;

  if (attempt.frozen) {
    const frozen = attempt.frozen;
    return (
      <section className="card flex flex-col gap-4 p-4 sm:p-6" data-action="receipt-frozen">
        <FrozenAttempt sent={frozen} />
        {failed ? (
          <Notice tone="danger" title={failed.title}>
            {failed.detail}
          </Notice>
        ) : null}
        {offline}
        <div className="flex flex-wrap gap-2">
          <Button size="lg" busy={busy} disabled={!online} onClick={() => void send(frozen, attempt)} data-action="retry-receipt">
            {t('attempt.retry', 'أعد المحاولة')}
          </Button>
        </div>
      </section>
    );
  }

  const columns: Column<StatementBook>[] = [
    { key: 'book', header: t('book.pick', 'الحساب'), cell: (row) => bookLabel(row) },
    { key: 'remaining', header: t('register.col.balance', 'ما تبقى'), kind: 'number', cell: (row) => <Remaining amount={row.closing} /> },
  ];

  return (
    <div className="flex flex-col gap-4">
      <section className="card flex flex-col gap-3 p-4 sm:p-6" data-action="receipt-party">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="min-w-0">
            <p className="text-lg font-semibold" data-action="receipt-party-name">
              {party ? party.name : t('page.loading', 'جارٍ الفتح…')}
            </p>
            {party?.phone ? (
              <p className="text-sm text-ink-muted">
                <bdi dir="ltr">{fmtPhone(party.phone)}</bdi>
              </p>
            ) : null}
          </div>
          <Button size="sm" variant="secondary" onClick={onChangeParty} disabled={busy} data-action="change-party">
            {t('rcpt.change', 'زبون آخر')}
          </Button>
        </div>
        {sheet.error ? (
          <LoadFailed what={t('rcpt.sheet.what', 'ما تبقى على الجهة والصناديق')} error={sheet.error} onRetry={sheet.retry} />
        ) : statement ? (
          books.length === 0 ? (
            <Notice tone="info" title={t('rcpt.no_books', 'لا حساب لهذه الجهة بعد')} action={<OldReceiptLink />}>
              {t('rcpt.no_books.detail', 'لا حركة لها في حساباتك؛ سجّل قبضها من «قبضت من جهة».')}
            </Notice>
          ) : (
            <DataTable exportable={false} caption={t('rcpt.remaining.caption', 'ما تبقى على الجهة لكلّ حساب حتى اليوم')} columns={columns} rows={books} rowKey={(row) => row.bookId} empty={t('file.none', '—')} />
          )
        ) : null}
      </section>
      <form className="card flex flex-col gap-4 p-4 sm:p-6" onSubmit={noSubmit} noValidate data-action="receipt-form">
        {/* مقفولة أثناء الحفظ (fieldset يقفل كلّ ما فيه): ما يُكتب بعد الإرسال لا يُرسل، ولا يُمحى بصمت بما أُرسل حين يعود الرفض إلى الخانات. */}
        <fieldset disabled={busy || copied.checking} className="flex min-w-0 flex-col gap-4" data-action="receipt-fields">
          {books.length > 1 ? (
            <BookPicker id={`${id}-book`} books={books.map(asBookRef)} value={bookId} onChange={(value) => set({ bookId: value })} error={errors.book} />
          ) : book ? (
            <p className="text-sm" data-action="receipt-book">
              {t('rcpt.book', 'الحساب: {book}', { book: bookLabel(book) })}
            </p>
          ) : null}
          <MoneyInput id={`${id}-amount`} label={t('payment.amount', 'المبلغ (دينار)')} value={form.amount} onChange={(amount) => set({ amount })} error={errors.amount} autoFocus />
          <CashAccountPicker id={`${id}-box`} label={t('payment.box', 'الصندوق')} accounts={accounts} value={accountId} onChange={(value) => set({ accountId: value })} error={errors.account} />
          <DayField id={`${id}-day`} label={t('payment.day', 'التاريخ')} value={current.day} onChange={(day) => set({ day })} error={errors.day} hint={t('payment.day.hint', 'اليوم أو قبله حتى 7 أيام.')} />
        </fieldset>
        {sentence ? (
          <p className="rounded-2xl border border-line px-3 py-2 font-medium" data-action="receipt-sentence">
            {sentence}
          </p>
        ) : null}
        {surplus > 0n ? (
          <p className="text-sm" data-action="receipt-surplus">
            {t('payment.summary.surplus', 'الفائض {amount} يبقى رصيداً للجهة في الحساب نفسه.', { amount: moneyText(surplus) })}
          </p>
        ) : null}
        {failed ? (
          <Notice tone="danger" title={failed.title}>
            {failed.detail}
          </Notice>
        ) : null}
        <CopyNoteView note={copied.note} />
        {offline}
        <Button type="submit" size="lg" busy={busy || copied.checking} disabled={!online || !ready} onClick={save} data-action="save-receipt">
          {t('rcpt.save', 'احفظ')}
        </Button>
      </form>
    </div>
  );
}

export default function ReceiptPage() {
  const session = useSession();
  const workspace = session.status === 'ready' ? session.workspace : null;
  const location = useLocation();
  const navigate = useNavigate();
  const params = new URLSearchParams(location.search);
  const partyId = params.get('party');
  const back = backTarget(params.get('back'), '/accounts/register');
  const canReceive = workspace ? can(workspace.role, 'payment.post') : false;
  const pendingKey = workspace && partyId ? receiptPendingKey(workspace.userId, workspace.orgId, partyId) : '';
  // الجهة في الرابط (?party=): الرجوع من السند أو إعادة التحميل تعيدها؛ والاختيار يحلّ محلّ البحث في السجلّ (لا خطوة رجوع إليه).
  const choose = (id: string | null) => {
    const next = new URLSearchParams(location.search);
    if (id) next.set('party', id);
    else next.delete('party');
    navigate({ search: `?${next.toString()}` }, { replace: true });
  };
  const header = (
    <>
      <BackLink to={back} label={t('paper.back', 'رجوع')} />
      <PageHeader title={t('voucher.receipt', 'سند قبض')} subtitle={t('rcpt.subtitle', 'اختر الزبون، واكتب المبلغ، واحفظ: يُفتح السند لترسله على واتساب أو تطبعه.')} />
    </>
  );
  if (workspace && !canReceive) {
    return (
      <div className="flex flex-col gap-4">
        {header}
        <Notice tone="info" title={t('rcpt.not_allowed', 'تسجيل القبض ليس من صلاحياتك في هذه المنشأة.')} />
      </div>
    );
  }
  return (
    <div className="flex flex-col gap-4">
      {header}
      {partyId ? (
        <ReceiptForm key={pendingKey || partyId} partyId={partyId} back={back} pendingKey={pendingKey} onChangeParty={() => choose(null)} />
      ) : (
        <ReceiptSearch onPick={(row) => choose(row.partyId)} />
      )}
    </div>
  );
}
