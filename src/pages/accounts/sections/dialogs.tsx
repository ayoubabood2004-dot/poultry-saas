import { useId, useState, type ReactNode } from 'react';
import { Button } from '../../../components/ui/Button';
import { DayField, postingDay } from '../../../components/ui/DayField';
import { Dialog } from '../../../components/ui/Dialog';
import { Field } from '../../../components/ui/Field';
import { Notice } from '../../../components/ui/Notice';
import { toast } from '../../../components/ui/Toast';
import { divisorOf, lineAmount, priceUnitOf, SECTIONS, sectionCurrencies, type Currency, type Direction, type Section } from '../../../domain/accountLines';
import type { Day } from '../../../domain/dates';
import { CopyNoteView, useCopiedForm, type CopyNote } from '../../../lib/copiedForm';
import { parseDayText } from '../../../lib/dayText';
import { describeError } from '../../../lib/errors';
import { fmtDay, fmtMoney } from '../../../lib/format';
import { t } from '../../../lib/i18n';
import {
  cashOpeningArgs,
  fxOpeningArgs,
  fxPaymentArgs,
  openAccountArgs,
  priceArgs,
  sendWrite,
  transferArgs,
  voidFxArgs,
  voidLineArgs,
  voidTransferArgs,
  type AccountSheet,
  type SectionAccounts,
  type SheetLine,
  type SheetRow,
} from '../../../lib/repo/register';
import * as parties from '../../../lib/repo/parties';
import type { PartyRow } from '../../../lib/repo/parties';
import { useSession } from '../../../lib/session';
import { entryKindLabel, PartyDialog, PartyPicker, recordedToast } from '../shared';
import { blank, readAmount, readPrice, readRate } from './form';
import { pendingKey, runWrite, useWrite, type PendingWrite } from './pending';
import { currencyLabel, directionLabel, hallsText, moneyIn, priceLabel, priceText, qtyText, sectionLabel, sideText } from './text';
import { Choice, Failure, FrozenWriteDialog, NumberField } from './ui';

// نوافذ ورقة الحساب وقائمة القسم (عقد 0044، الشاشات ٢ و٣ و٥): «حساب جديد» (جهة قائمة أو جديدة، والعملة لقسمي التفقيس والأدوية، ورصيد سابق اختياري)،
// و«رصيد سابق» (الدينار record_opening_balance بدفتر القسم، والدولار record_fx_opening)، و«قبض/صرف» بالدولار إلى «صندوق الدولار» (الدينار بنافذة
// القبض والدفع القائمة PaymentDialog بدفتر القسم)، و«نقل» إلى حساب آخر (قسم وجهة)، و«سعّر» للباقي، وخطّة «ألغِ» لكلّ صفّ تسمّي ما سيحدث (القيد
// العكسي، والمخزن، والتسويق الذي ينقص) لنافذة الإلغاء القائمة (VoidDialog). وكلّ كتابة بخانة طلبها (pending.ts): ما لم تُعرف نتيجته يعود مجمَّداً.
// والورقة وقائمة القسم من نسخة الجهاز تُقرآن من الخادم قبل أوّل حفظ (copiedForm، قرار المالك 2026-12-09): التاريخ الافتراضيّ يتبع يوم الخادم
// والمكتوب يُحكم به، ويوم قيد «سعّر» كما يكتبه الخادم.

type Write = ReturnType<typeof useWrite>;

/** يرسل الطلب بخانته: حُفظ أو سُجّل من قبل ← done، والفشل يبقى في النافذة (والمجمَّد يعيدها مجمَّدة). */
export async function sendWith(write: Write, pending: PendingWrite, done: (saved: boolean) => void): Promise<void> {
  const outcome = await write.run(pending);
  if (outcome.kind === 'done') done(true);
  else if (outcome.kind === 'recorded') {
    recordedToast();
    done(false);
  }
}

/**
 * نافذة كتابة: الطلب المجمَّد يعود بالإعادة وحدها، وإلّا النموذج بزرّ الحفظ (Enter في آخر خانة يحفظ، lib/formKeys). والنافذة مقفولة ما دامت كتابتها أو
 * ما يتبعها في الطريق، و«فيها ما لم يُحفظ» بنموذجها (كلّ إرسال يحتاج خانة مكتوبة، فالمرسَل لا يكون نظيفاً) وبالمجمَّدة (FrozenWriteDialog، UIF-2).
 * والإغلاق بعد رفضٍ أو نتيجة مجهولة يطلب قراءة الورقة (onClose(true)، UIF-4): الرفض الذي يقول «حدّث الورقة» لا يتكرّر بالنسخة القديمة نفسها.
 */
export function WriteDialog({
  title,
  write,
  dirty,
  busy = false,
  saveLabel,
  action,
  disabled = false,
  wide = false,
  note = null,
  onClose,
  onSubmit,
  onRetry,
  children,
}: {
  title: string;
  write: Write;
  dirty: boolean;
  /** انشغال يتبع الكتابة (رصيد «حساب جديد» السابق بعد فتحه، والقراءة قبل الحفظ): يقفل النافذة كالكتابة نفسها. */
  busy?: boolean;
  saveLabel?: string;
  action: string;
  disabled?: boolean;
  wide?: boolean;
  /** جملة القراءة قبل الحفظ (copiedForm). */
  note?: CopyNote | null;
  onClose: (reread?: boolean) => void;
  onSubmit: () => void;
  onRetry: (pending: PendingWrite) => void;
  children: ReactNode;
}) {
  const formId = useId();
  const working = write.busy || busy;
  const close = () => onClose(write.failure !== null);
  if (write.frozen) {
    const frozen = write.frozen;
    return <FrozenWriteDialog title={title} pending={frozen} busy={working} failure={write.failure} onRetry={() => onRetry(frozen)} onClose={() => onClose(true)} />;
  }
  return (
    <Dialog
      open
      onClose={close}
      title={title}
      dirty={dirty}
      locked={working}
      size={wide ? 'wide' : 'normal'}
      footer={
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button variant="secondary" onClick={close} disabled={working}>
            {t('confirm.cancel', 'لا، تراجع')}
          </Button>
          <Button type="submit" form={formId} busy={working} disabled={disabled} data-action={action}>
            {saveLabel ?? t('org.save', 'احفظ')}
          </Button>
        </div>
      }
    >
      <form
        id={formId}
        className="flex flex-col gap-4"
        onSubmit={(event) => {
          event.preventDefault();
          if (!working) onSubmit();
        }}
        noValidate
      >
        {children}
        <CopyNoteView note={note} />
        <Failure error={write.failure} />
      </form>
    </Dialog>
  );
}

/** الجهة كما يعرفها منتقي الجهة (النسخة والصفات لا تلزم هنا: النوافذ تقرأ المعرّف والاسم). */
export const asPartyRow = (party: AccountSheet['party']): PartyRow => ({ id: party.id, version: 0, archived: party.archived, name: party.name, phone: party.phone, isCustomer: false, isSupplier: false });

/**
 * تاريخ رصيد سابق: اليوم أو قبله بلا حدّ الأيّام السبعة (check_opening_date). وbounded = false الصيغة وحدها: نموذجٌ من نسخة الجهاز ينتظر قراءة
 * يومه من الخادم (copiedForm) لا يُحكم بيوم النسخة.
 */
export function openingDay(text: string, today: Day, bounded = true): { day: Day | null; error: string | null } {
  const day = parseDayText(text);
  if (!day) return { day: null, error: t('day.invalid', 'اكتب التاريخ يوم/شهر/سنة، مثل 30/09/2026.') };
  if (!bounded) return { day, error: null };
  if (day > today) return { day: null, error: t('day.future', 'التاريخ بعد اليوم.') };
  return { day, error: null };
}

type Side = 'ours' | 'theirs';
const SIDES: readonly Side[] = ['ours', 'theirs'];
const sideOptions = () => SIDES.map((value) => ({ value, label: directionLabel(value === 'ours' ? 1 : -1) }));
const signed = (amount: bigint, side: Side): bigint => (side === 'ours' ? amount : -amount);
const amountError = (currency: Currency): string =>
  currency === 'IQD' ? t('acs.amount.iqd', 'اكتب مبلغاً أكبر من صفر بالدينار الصحيح.') : t('acs.amount.usd', 'اكتب مبلغاً أكبر من صفر بالدولار، حتى مرتبتين.');

/** الرصيد السابق المرسل: الدينار بدفتر القسم، والدولار بحساب القسم. */
export function openingPending(ids: { clientRef: string; id: string }, account: { party: string; partyName: string; section: Section; bookId: string; currency: Currency }, amount: bigint, onDate: Day): PendingWrite {
  const summary = t('acs.opening.summary', 'رصيد سابق {balance} لـ«{party}» في «{section}» بتاريخ {day}.', {
    balance: sideText(amount, account.currency),
    party: account.partyName,
    section: sectionLabel(account.section),
    day: fmtDay(onDate),
  });
  return account.currency === 'IQD'
    ? { v: 1, fn: 'record_opening_balance', args: cashOpeningArgs(ids.clientRef, { id: ids.id, party: account.party, bookId: account.bookId, amount, onDate }), summary }
    : { v: 1, fn: 'record_fx_opening', args: fxOpeningArgs(ids.clientRef, { id: ids.id, party: account.party, section: account.section, amount, onDate }), summary };
}

// ─── حساب جديد ─────────────────────────────────────────────────────────────────────────────────────────────────

/**
 * «حساب جديد» (UIF-1): الرصيد السابق المكتوب تالٍ (next) في طلب open_account نفسه بمرجعه ومعرّفه، فالإعادة بعد نتيجة مجهولة تفتح الحساب ثمّ ترسله
 * بالوسائط نفسها ولا يضيع. وحين يُفتح الحساب يُرسل الرصيد بخانة نافذة «رصيد سابق» في ورقته: نتيجته المجهولة تبقى هناك مجمَّدة تُعاد من «رصيد سابق»،
 * وتقول الرسالة ذلك؛ والرفض والانقطاع يقولان إنّه لم يُحفظ. واليوم من الخادم (section_accounts.today) لا من ساعة الجهاز (UIF-5)، وقائمة القسم من
 * نسخة الجهاز تُقرأ من الخادم قبل الحفظ (copiedForm). source: قائمة القسم كما كانت حين فُتحت النافذة، وreload قارئها.
 */
export function NewAccountDialog({ section, source, reload, onClose, onOpened }: { section: Section; source: SectionAccounts; reload: () => Promise<SectionAccounts>; onClose: () => void; onOpened: (partyId: string) => void }) {
  const id = useId();
  const session = useSession();
  const write = useWrite(`open-account:${section}`);
  const currencies = sectionCurrencies(section);
  const bookId = source.section.bookId;
  const copied = useCopiedForm<SectionAccounts>();
  const today = (copied.pick(source) ?? source).today;
  const [party, setParty] = useState<PartyRow | null>(null);
  const [creating, setCreating] = useState(false);
  const [currency, setCurrency] = useState<Currency>('IQD');
  const [side, setSide] = useState<Side>('ours');
  const [opening, setOpening] = useState('');
  /** تاريخ الرصيد السابق كما كُتب، أو null ما لم يُكتب: يوم الخادم. */
  const [dayText, setDayText] = useState<string | null>(null);
  const [errors, setErrors] = useState<Partial<Record<'party' | 'opening' | 'day', string>>>({});
  const [busy, setBusy] = useState(false);
  const title = t('acs.account.new.title', 'حساب جديد في «{section}»', { section: sectionLabel(section) });

  /** الرصيد السابق بعد فتح الحساب، بخانة «رصيد سابق» في ورقته. */
  const sendOpening = async (partyId: string, next: PendingWrite) => {
    const key = session.status === 'ready' ? pendingKey(session.workspace.userId, session.workspace.orgId, `opening:${partyId}:${section}`) : '';
    setBusy(true);
    const outcome = await runWrite(key, next, false);
    setBusy(false);
    if (outcome.kind !== 'failed') return;
    if (outcome.keep === 'frozen') {
      toast({
        tone: 'warning',
        title: t('acs.account.opening_unknown', 'فُتح الحساب، ونتيجة الرصيد السابق غير معروفة'),
        detail: t('acs.account.opening_unknown.detail', 'افتح «رصيد سابق» في ورقة الحساب لإعادة المحاولة بالطلب نفسه؛ لا يُسجَّل مرّتين.'),
      });
      return;
    }
    const { title: failTitle, detail } = describeError(outcome.error);
    toast({ tone: 'warning', title: t('acs.account.opening_failed', 'فُتح الحساب ولم يُحفظ الرصيد السابق'), detail: `${failTitle}: ${detail}` });
  };

  /** يفتح الحساب ثمّ رصيده السابق إن كان؛ والفشل يبقى في النافذة (والمجهول مجمَّد بالاثنين). */
  const send = async (pending: PendingWrite) => {
    const outcome = await write.run(pending);
    if (outcome.kind === 'failed') return;
    const partyId = String(pending.args.p_party);
    if (outcome.kind === 'recorded') recordedToast();
    if (pending.next) await sendOpening(partyId, pending.next);
    if (outcome.kind === 'done') {
      const name = party?.id === partyId ? party.name : null;
      toast({ tone: 'success', title: name ? t('acs.account.opened', 'فُتح حساب «{party}»', { party: name }) : t('acs.account.opened.bare', 'فُتح الحساب') });
    }
    onOpened(partyId);
  };

  /** خانات النافذة بيوم مصدر: الرصيد السابق وتاريخه (إن كُتب رصيد)، وأخطاؤها. due: النسخة تنتظر قراءتها، فالتاريخ بصيغته وحدها. */
  const inputs = (day: Day, due: boolean) => {
    const found: Partial<Record<'party' | 'opening' | 'day', string>> = {};
    if (!party) found.party = t('party.required', 'اختر الجهة.');
    const amount = blank(opening) ? null : readAmount(opening, currency);
    if (!blank(opening) && amount === null) found.opening = amountError(currency);
    const onDate = blank(opening) ? null : openingDay(dayText ?? fmtDay(day), day, !due);
    if (onDate?.error) found.day = onDate.error;
    return { found, amount, onDate };
  };
  /** تاريخ الرصيد السابق الذي سيُرسل بيوم مصدر (أو خطؤه)، ولا شيء بلا رصيد: ما تقارنه القراءة قبل الحفظ. */
  const carried = (from: SectionAccounts, due: boolean): string => {
    const { onDate } = inputs(from.today, due);
    return onDate ? (onDate.day ?? onDate.error ?? '') : '';
  };

  const submit = () => {
    if (copied.checking) return;
    const { found, amount, onDate } = inputs(today, copied.due);
    setErrors(found);
    if (Object.keys(found).length || !party) return;
    const chosen = currency;
    // معرّفا الرصيد من معرّفات المحاولة (تبقى حتى جواب نهائي)، ومرجعه غير مرجع فتح الحساب.
    const next = amount !== null && onDate?.day ? openingPending({ clientRef: write.ids.receiptId, id: write.ids.id }, { party: party.id, partyName: party.name, section, bookId, currency: chosen }, signed(amount, side), onDate.day) : null;
    const head = t('acs.account.summary', 'فتح حساب «{party}» في «{section}» بال{currency}.', { party: party.name, section: sectionLabel(section), currency: currencyLabel(chosen) });
    const summary = next ? t('acs.account.summary.opening', '{account} ثمّ {opening}', { account: head, opening: next.summary }) : head;
    const args = openAccountArgs(write.ids.clientRef, party.id, section, chosen);
    const pending: PendingWrite = next ? { v: 1, fn: 'open_account', args, summary, next } : { v: 1, fn: 'open_account', args, summary };
    // من نسخة الجهاز: قائمة القسم من الخادم أوّلاً، ولا يُفتح الحساب إن تغيّر تاريخ الرصيد السابق (والخانة بخطئها من يوم الخادم)؛ وبلا نسخة فوراً.
    copied.gate(reload, source, carried, () => void send(pending), (fresh) => setErrors(inputs(fresh.today, false).found));
  };

  if (creating) {
    return (
      <PartyDialog
        party={null}
        onClose={() => setCreating(false)}
        onSaved={(saved) => {
          setParty(saved);
          setCreating(false);
        }}
      />
    );
  }
  return (
    <WriteDialog
      title={title}
      write={write}
      dirty={party !== null || opening !== ''}
      busy={busy || copied.checking}
      saveLabel={t('acs.account.open', 'افتح الحساب')}
      action="acs-open-account"
      note={copied.note}
      onClose={onClose}
      onSubmit={submit}
      onRetry={(pending) => void send(pending)}
    >
      <PartyPicker id={`${id}-party`} value={party} onChange={setParty} />
      {errors.party ? (
        <p role="alert" className="text-sm text-danger-700 dark:text-danger-300">
          {errors.party}
        </p>
      ) : null}
      {party ? null : (
        <Button variant="secondary" onClick={() => setCreating(true)} data-action="acs-new-party">
          {t('acs.account.new_party', 'اسم جديد')}
        </Button>
      )}
      {currencies.length > 1 ? (
        <Choice label={t('acs.account.currency', 'العملة')} options={currencies.map((value) => ({ value, label: currencyLabel(value) }))} value={currency} onChange={setCurrency} />
      ) : null}
      {bookId ? (
        <fieldset className="flex flex-col gap-3">
          <legend className="mb-1.5 font-medium">{t('acs.account.opening', 'رصيد سابق (اختياري)')}</legend>
          <Choice label={t('acs.opening.side', 'الرصيد')} options={sideOptions()} value={side} onChange={setSide} />
          <div className="grid gap-3 sm:grid-cols-2">
            <NumberField id={`${id}-opening`} label={t('acs.opening.amount', 'المبلغ ({currency})', { currency: currencyLabel(currency) })} value={opening} onChange={setOpening} error={errors.opening} />
            <DayField id={`${id}-day`} label={t('acs.opening.day', 'بتاريخ')} value={dayText ?? fmtDay(today)} onChange={setDayText} error={errors.day} />
          </div>
        </fieldset>
      ) : null}
    </WriteDialog>
  );
}

// ─── رصيد سابق ─────────────────────────────────────────────────────────────────────────────────────────────────

/** نوافذ الورقة بتاريخ: الورقة كما فُتحت النافذة، وقارئها للقراءة قبل الحفظ (copiedForm). */
interface SheetDialogProps {
  sheet: AccountSheet;
  reload: () => Promise<AccountSheet>;
  onClose: (reread?: boolean) => void;
  onSaved: () => void;
}

export function OpeningDialog({ sheet, reload, onClose, onSaved }: SheetDialogProps) {
  const id = useId();
  const section = sheet.section.code;
  const write = useWrite(`opening:${sheet.party.id}:${section}`);
  // الورقة من نسخة الجهاز: يومها من الخادم قبل الحفظ (copiedForm، قرار المالك 2026-12-09).
  const copied = useCopiedForm<AccountSheet>();
  const today = (copied.pick(sheet) ?? sheet).today;
  const [side, setSide] = useState<Side>('ours');
  const [amountText, setAmountText] = useState('');
  /** التاريخ كما كُتب، أو null ما لم يُكتب: يوم الخادم. */
  const [dayText, setDayText] = useState<string | null>(null);
  const [errors, setErrors] = useState<Partial<Record<'amount' | 'day', string>>>({});
  const done = (saved: boolean) => {
    if (saved) toast({ tone: 'success', title: t('acs.opening.saved', 'حُفظ الرصيد السابق') });
    onSaved();
  };
  /** الخانات بيوم مصدر وأخطاؤها (due: الصيغة وحدها، copiedForm). */
  const inputs = (day: Day, due: boolean) => {
    const amount = readAmount(amountText, sheet.currency);
    const onDate = openingDay(dayText ?? fmtDay(day), day, !due);
    const found: Partial<Record<'amount' | 'day', string>> = {};
    if (amount === null) found.amount = amountError(sheet.currency);
    if (onDate.error) found.day = onDate.error;
    return { found, amount, onDate };
  };
  const carried = (from: AccountSheet, due: boolean): string => {
    const { onDate } = inputs(from.today, due);
    return onDate.day ?? onDate.error ?? '';
  };
  const submit = () => {
    const { found, amount, onDate } = inputs(today, copied.due);
    setErrors(found);
    if (amount === null || !onDate.day) return;
    const account = { party: sheet.party.id, partyName: sheet.party.name, section, bookId: sheet.section.bookId, currency: sheet.currency };
    const pending = openingPending({ clientRef: write.ids.clientRef, id: write.ids.id }, account, signed(amount, side), onDate.day);
    copied.gate(reload, sheet, carried, () => void sendWith(write, pending, done), (fresh) => setErrors(inputs(fresh.today, false).found));
  };
  return (
    <WriteDialog
      title={t('acs.opening.title', 'رصيد سابق — {party}', { party: sheet.party.name })}
      write={write}
      dirty={amountText !== ''}
      busy={copied.checking}
      action="acs-opening-save"
      note={copied.note}
      onClose={onClose}
      onSubmit={submit}
      onRetry={(pending) => void sendWith(write, pending, done)}
    >
      <p className="text-sm text-ink-muted">{t('acs.opening.hint', 'ما كان على الحساب قبل أن يُكتب هنا: «لنا» ما عليه لنا، و«له» ما علينا له. يُكتب مرّة واحدة.')}</p>
      <Choice label={t('acs.opening.side', 'الرصيد')} options={sideOptions()} value={side} onChange={setSide} />
      <NumberField id={`${id}-amount`} label={t('acs.opening.amount', 'المبلغ ({currency})', { currency: currencyLabel(sheet.currency) })} value={amountText} onChange={setAmountText} error={errors.amount} />
      <DayField id={`${id}-day`} label={t('acs.opening.day', 'بتاريخ')} value={dayText ?? fmtDay(today)} onChange={setDayText} error={errors.day} hint={t('acs.opening.day.hint', 'اليوم أو قبله.')} />
    </WriteDialog>
  );
}

// ─── قبض وصرف بالدولار ─────────────────────────────────────────────────────────────────────────────────────────

export function FxPaymentDialog({ sheet, direction, reload, onClose, onSaved }: SheetDialogProps & { direction: Direction }) {
  const id = useId();
  const section = sheet.section.code;
  const write = useWrite(`fx-pay:${direction}:${sheet.party.id}:${section}`);
  const copied = useCopiedForm<AccountSheet>();
  const today = (copied.pick(sheet) ?? sheet).today;
  const [amountText, setAmountText] = useState('');
  const [rateText, setRateText] = useState('');
  /** التاريخ كما كُتب، أو null ما لم يُكتب: يوم الخادم. */
  const [dayText, setDayText] = useState<string | null>(null);
  const [errors, setErrors] = useState<Partial<Record<'amount' | 'rate' | 'day', string>>>({});
  const receiving = direction === -1;
  const done = (saved: boolean) => {
    if (saved) toast({ tone: 'success', title: receiving ? t('acs.fx.received', 'سُجّل القبض بالدولار') : t('acs.fx.paid', 'سُجّل الصرف بالدولار') });
    onSaved();
  };
  /** الخانات بيوم مصدر وأخطاؤها (due: الصيغة وحدها، copiedForm). */
  const inputs = (day: Day, due: boolean) => {
    const amount = readAmount(amountText, 'USD');
    const rate = blank(rateText) ? null : readRate(rateText);
    const onDate = postingDay(dayText ?? fmtDay(day), day, !due);
    const found: Partial<Record<'amount' | 'rate' | 'day', string>> = {};
    if (amount === null) found.amount = amountError('USD');
    if (!blank(rateText) && rate === null) found.rate = t('acs.line.rate.bad', 'اكتب سعر الصرف (دينار للدولار) أكبر من صفر، حتى مرتبتين.');
    if (onDate.error) found.day = onDate.error;
    return { found, amount, rate, onDate };
  };
  const carried = (from: AccountSheet, due: boolean): string => {
    const { onDate } = inputs(from.today, due);
    return onDate.day ?? onDate.error ?? '';
  };
  const submit = () => {
    const { found, amount, rate, onDate } = inputs(today, copied.due);
    setErrors(found);
    if (amount === null || !onDate.day || found.rate) return;
    const vars = { amount: moneyIn(amount, 'USD'), party: sheet.party.name, section: sectionLabel(section), day: fmtDay(onDate.day) };
    const summary = receiving
      ? t('acs.fx.receive.summary', 'قبض {amount} دولار من «{party}» في «{section}» إلى «صندوق الدولار» يوم {day}.', vars)
      : t('acs.fx.pay.summary', 'صرف {amount} دولار لـ«{party}» في «{section}» من «صندوق الدولار» يوم {day}.', vars);
    const pending: PendingWrite = { v: 1, fn: 'record_fx_payment', args: fxPaymentArgs(write.ids.clientRef, { id: write.ids.id, party: sheet.party.id, section, direction, amount, onDate: onDate.day, rate }), summary };
    copied.gate(reload, sheet, carried, () => void sendWith(write, pending, done), (fresh) => setErrors(inputs(fresh.today, false).found));
  };
  return (
    <WriteDialog
      title={receiving ? t('acs.fx.receive', 'قبض بالدولار من «{party}»', { party: sheet.party.name }) : t('acs.fx.pay', 'صرف بالدولار لـ«{party}»', { party: sheet.party.name })}
      write={write}
      dirty={amountText !== '' || rateText !== ''}
      busy={copied.checking}
      action={receiving ? 'acs-fx-receive' : 'acs-fx-pay'}
      note={copied.note}
      onClose={onClose}
      onSubmit={submit}
      onRetry={(pending) => void sendWith(write, pending, done)}
    >
      <p className="text-sm text-ink-muted">
        {receiving ? t('acs.fx.receive.hint', 'يدخل المبلغ «صندوق الدولار» ويُكتب «له» في هذا الحساب.') : t('acs.fx.pay.hint', 'يخرج المبلغ من «صندوق الدولار» ويُكتب «لنا» في هذا الحساب.')}
      </p>
      <NumberField id={`${id}-amount`} label={t('acs.fx.amount', 'المبلغ (دولار)')} value={amountText} onChange={setAmountText} error={errors.amount} />
      <NumberField id={`${id}-rate`} label={t('acs.line.rate', 'سعر الصرف (دينار للدولار، اختياري)')} value={rateText} onChange={setRateText} error={errors.rate} />
      <DayField id={`${id}-day`} label={t('acs.line.day', 'التاريخ')} value={dayText ?? fmtDay(today)} onChange={setDayText} error={errors.day} hint={t('payment.day.hint', 'اليوم أو قبله حتى 7 أيام.')} />
    </WriteDialog>
  );
}

// ─── نقل ───────────────────────────────────────────────────────────────────────────────────────────────────────

export function TransferDialog({ sheet, reload, onClose, onSaved }: SheetDialogProps) {
  const id = useId();
  const section = sheet.section.code;
  const write = useWrite(`transfer:${sheet.party.id}:${section}`);
  const copied = useCopiedForm<AccountSheet>();
  const today = (copied.pick(sheet) ?? sheet).today;
  const [way, setWay] = useState<'out' | 'in'>('out');
  const [otherSection, setOtherSection] = useState<Section>(() => SECTIONS.find((code) => code !== section) ?? section);
  const [other, setOther] = useState<PartyRow | null>(() => asPartyRow(sheet.party));
  const [amountText, setAmountText] = useState('');
  /** التاريخ كما كُتب، أو null ما لم يُكتب: يوم الخادم. */
  const [dayText, setDayText] = useState<string | null>(null);
  const [note, setNote] = useState('');
  const [errors, setErrors] = useState<Partial<Record<'other' | 'amount' | 'day', string>>>({});
  const done = (saved: boolean) => {
    if (saved) toast({ tone: 'success', title: t('acs.transfer.saved', 'سُجّل النقل') });
    onSaved();
  };
  /** الخانات بيوم مصدر وأخطاؤها (due: الصيغة وحدها، copiedForm). */
  const inputs = (day: Day, due: boolean) => {
    const amount = readAmount(amountText, sheet.currency);
    const onDate = postingDay(dayText ?? fmtDay(day), day, !due);
    const found: Partial<Record<'other' | 'amount' | 'day', string>> = {};
    if (!other) found.other = t('party.required', 'اختر الجهة.');
    else if (other.id === sheet.party.id && otherSection === section) found.other = t('acs.transfer.same', 'اختر حساباً آخر: قسماً آخر أو شخصاً آخر.');
    if (amount === null) found.amount = amountError(sheet.currency);
    if (onDate.error) found.day = onDate.error;
    return { found, amount, onDate };
  };
  const carried = (from: AccountSheet, due: boolean): string => {
    const { onDate } = inputs(from.today, due);
    return onDate.day ?? onDate.error ?? '';
  };
  const submit = () => {
    const { found, amount, onDate: day } = inputs(today, copied.due);
    setErrors(found);
    if (!other || amount === null || !day.day || found.other) return;
    const here = { party: sheet.party.id, name: sheet.party.name, section };
    const there = { party: other.id, name: other.name, section: otherSection };
    const [from, to] = way === 'out' ? [here, there] : [there, here];
    const summary = t('acs.transfer.summary', 'نقل {amount} {currency} من «{from}» في «{fromSection}» إلى «{to}» في «{toSection}» يوم {day}.', {
      amount: moneyIn(amount, sheet.currency),
      currency: currencyLabel(sheet.currency),
      from: from.name,
      fromSection: sectionLabel(from.section),
      to: to.name,
      toSection: sectionLabel(to.section),
      day: fmtDay(day.day),
    });
    const trimmed = note.trim();
    const pending: PendingWrite = {
      v: 1,
      fn: 'record_account_transfer',
      args: transferArgs(write.ids.clientRef, { id: write.ids.id, fromParty: from.party, fromSection: from.section, toParty: to.party, toSection: to.section, amount, currency: sheet.currency, onDate: day.day, note: trimmed === '' ? null : trimmed }),
      summary,
    };
    copied.gate(reload, sheet, carried, () => void sendWith(write, pending, done), (fresh) => setErrors(inputs(fresh.today, false).found));
  };
  return (
    <WriteDialog
      title={t('acs.transfer.title', 'نقل من حساب إلى حساب')}
      write={write}
      dirty={amountText !== '' || note !== ''}
      busy={copied.checking}
      action="acs-transfer-save"
      note={copied.note}
      onClose={onClose}
      onSubmit={submit}
      onRetry={(pending) => void sendWith(write, pending, done)}
    >
      <Choice
        label={t('acs.transfer.way', 'الاتّجاه')}
        options={[
          { value: 'out', label: t('acs.transfer.out', 'من هذا الحساب') },
          { value: 'in', label: t('acs.transfer.in', 'إلى هذا الحساب') },
        ]}
        value={way}
        onChange={setWay}
      />
      <p className="text-sm text-ink-muted">
        {way === 'out' ? t('acs.transfer.out.hint', 'يُكتب «له» في هذا الحساب و«لنا» في الحساب الآخر.') : t('acs.transfer.in.hint', 'يُكتب «لنا» في هذا الحساب و«له» في الحساب الآخر.')}
      </p>
      <Field id={`${id}-section`} label={t('acs.transfer.section', 'قسم الحساب الآخر')}>
        <select id={`${id}-section`} className="input" value={otherSection} onChange={(event) => setOtherSection(SECTIONS.find((code) => code === event.target.value) ?? section)} data-action="acs-transfer-section">
          {SECTIONS.map((code) => (
            <option key={code} value={code}>
              {sectionLabel(code)}
            </option>
          ))}
        </select>
      </Field>
      <PartyPicker id={`${id}-party`} value={other} onChange={setOther} />
      {errors.other ? (
        <p role="alert" className="text-sm text-danger-700 dark:text-danger-300">
          {errors.other}
        </p>
      ) : null}
      <NumberField id={`${id}-amount`} label={t('acs.opening.amount', 'المبلغ ({currency})', { currency: currencyLabel(sheet.currency) })} value={amountText} onChange={setAmountText} error={errors.amount} />
      <DayField id={`${id}-day`} label={t('acs.line.day', 'التاريخ')} value={dayText ?? fmtDay(today)} onChange={setDayText} error={errors.day} hint={t('payment.day.hint', 'اليوم أو قبله حتى 7 أيام.')} />
      <Field id={`${id}-note`} label={t('acs.line.note', 'الملاحظة (اختيارية)')}>
        <input id={`${id}-note`} className="input" maxLength={500} value={note} onChange={(event) => setNote(event.target.value)} />
      </Field>
    </WriteDialog>
  );
}

// ─── سعّر الباقي ───────────────────────────────────────────────────────────────────────────────────────────────

export function PriceDialog({ sheet, line, reload, onClose, onSaved }: SheetDialogProps & { line: SheetLine }) {
  const id = useId();
  const section = sheet.section.code;
  const currency = sheet.currency;
  const write = useWrite(`price:${line.id}`);
  const copied = useCopiedForm<AccountSheet>();
  const [priceInput, setPriceText] = useState('');
  const [rateText, setRateText] = useState('');
  const [errors, setErrors] = useState<Partial<Record<'price' | 'rate', string>>>({});
  const unit = line.qtyUnit ?? 'base';
  const price = readPrice(priceInput, currency);
  const amount = price !== null && line.qty !== null ? lineAmount(line.qty, price, divisorOf(section), currency) : null;
  const qty = line.qty !== null ? qtyText(line.qty, unit, line.item?.baseUnit ?? null) : '';
  /**
   * تاريخ القيد كما يكتبه price_account_line (account_price_on) بورقة مصدر: يوم السطر ضمن الأيّام السبعة وخارج فترة مقفلة، وإلّا اليوم؛ من الخادم
   * (UIF-5)، ومن الورقة كما قُرئت قبل الحفظ إن كانت من نسخة الجهاز (copiedForm): يومٌ ضمن السبعة أمسِ قد يخرج منها اليوم.
   */
  const entryDayIn = (from: AccountSheet): Day => from.rows.find((row) => row.line?.id === line.id)?.line?.priceOn ?? from.today;
  const entryDay = entryDayIn(copied.pick(sheet) ?? sheet);
  const done = (saved: boolean) => {
    if (saved) toast({ tone: 'success', title: t('acs.price.saved', 'سُعِّر السطر') });
    onSaved();
  };
  const submit = () => {
    const rate = currency === 'USD' && !blank(rateText) ? readRate(rateText) : null;
    const found: Partial<Record<'price' | 'rate', string>> = {};
    if (price === null) found.price = currency === 'IQD' ? t('acs.line.price.iqd', 'اكتب السعر أكبر من صفر بالدينار، حتى مرتبتين.') : t('acs.line.price.usd', 'اكتب السعر أكبر من صفر بالدولار، حتى أربع مراتب.');
    else if (amount === 0n) found.price = t('acs.line.zero', 'المبلغ صفر بعد التقريب؛ راجع العدد والسعر.');
    if (currency === 'USD' && !blank(rateText) && rate === null) found.rate = t('acs.line.rate.bad', 'اكتب سعر الصرف (دينار للدولار) أكبر من صفر، حتى مرتبتين.');
    setErrors(found);
    if (price === null || amount === null || Object.keys(found).length) return;
    const summary = t('acs.price.summary', 'تسعير {qty} لـ«{party}» بـ{price} = {amount} {currency}، بتاريخ {day}.', {
      qty,
      party: sheet.party.name,
      price: priceText(price, priceUnitOf(section, unit), currency),
      amount: moneyIn(amount, currency),
      currency: currencyLabel(currency),
      day: fmtDay(entryDay),
    });
    const pending: PendingWrite = { v: 1, fn: 'price_account_line', args: priceArgs(write.ids.clientRef, line.id, line.version, price, rate), summary };
    // من نسخة الجهاز: الورقة من الخادم أوّلاً، ولا يُرسل إن تغيّر يوم القيد (والمعاينة تقول يومه من الخادم)؛ وبلا نسخة فوراً.
    copied.gate(reload, sheet, entryDayIn, () => void sendWith(write, pending, done));
  };
  return (
    <WriteDialog
      title={t('acs.price.title', 'سعّر الباقي — {day}', { day: fmtDay(line.onDate) })}
      write={write}
      dirty={priceInput !== '' || rateText !== ''}
      busy={copied.checking}
      action="acs-price-save"
      note={copied.note}
      onClose={onClose}
      onSubmit={submit}
      onRetry={(pending) => void sendWith(write, pending, done)}
    >
      <p>{t('acs.price.what', '{qty} يوم {day}.', { qty, day: fmtDay(line.onDate) })}</p>
      {line.halls.length ? <p className="text-sm text-ink-muted">{t('acs.note.halls', 'من {halls}', { halls: hallsText(line.halls) })}</p> : null}
      <NumberField id={`${id}-price`} label={priceLabel(priceUnitOf(section, unit), currency)} value={priceInput} onChange={setPriceText} error={errors.price} />
      {currency === 'USD' ? <NumberField id={`${id}-rate`} label={t('acs.line.rate', 'سعر الصرف (دينار للدولار، اختياري)')} value={rateText} onChange={setRateText} error={errors.rate} /> : null}
      {amount !== null && amount > 0n ? (
        <Notice tone="info" title={t('acs.line.preview', 'المعاينة')}>
          <span data-action="acs-price-preview">{t('acs.price.preview', '{qty} × {price} = {amount} {currency}، ويُكتب القيد بتاريخ {day}.', { qty, price: priceText(price ?? 0n, priceUnitOf(section, unit), currency), amount: moneyIn(amount, currency), currency: currencyLabel(currency), day: fmtDay(entryDay) })}</span>
        </Notice>
      ) : null}
    </WriteDialog>
  );
}

// ─── ألغِ ──────────────────────────────────────────────────────────────────────────────────────────────────────

/** ما تحتاجه نافذة الإلغاء القائمة (VoidDialog): خانة المحاولة، والعنوان، وما سيحدث، والنداء بمرجعها. */
export interface VoidPlan {
  slot: string;
  title: string;
  consequence: string;
  run: (clientRef: string, reason: string) => Promise<unknown>;
}

/** قيد دينار يُلغى من الورقة كما في كشف الجهة (voidable): القبض والدفع بسندهما، والرصيد السابق والتسوية والإعفاء بلا مستند. */
function cashVoidable(row: SheetRow): 'payment' | 'entry' | null {
  if (row.kind === 'payment' || row.kind === 'payout') return 'payment';
  if (row.docKind !== null) return null;
  return row.kind === 'opening' || row.kind === 'adjustment' || row.kind === 'forgiveness' ? 'entry' : null;
}

/**
 * خطّة «ألغِ» لصفّ حيّ، أو null (لا يُلغى من هنا، أو أُلغي، أو هو إلغاء). السطر يُلغى بدالّته والنتيجة تسمّي القيد العكسي والاستلام والتسويق الذي ينقص؛
 * والنقل بدالّته من الحسابين معاً؛ وقبض الدولار ودفعه ورصيده السابق بـvoid_fx_entry؛ وقيود الدينار بدوالّ كشف الجهة.
 */
export function voidPlan(sheet: AccountSheet, row: SheetRow): VoidPlan | null {
  if (row.status !== 'live' || row.reverses || row.reversed) return null;
  const currency = sheet.currency;
  const section = sectionLabel(sheet.section.code);
  const amount = row.debit ?? row.credit;
  if (row.line) {
    const line = row.line;
    if (!line.canVoid) return null;
    const parts = [
      amount !== null
        ? t('acs.void.line.entry', 'يُكتب قيد عكسيّ بـ{amount} {currency} بتاريخ اليوم في «{section}»، ويبقى السطر مشطوباً بيومه.', { amount: moneyIn(amount, currency), currency: currencyLabel(currency), section })
        : t('acs.void.line.pending', 'يُلغى السطر الباقي ويبقى مشطوباً بيومه (لا قيد له بعد).'),
    ];
    if (line.store && line.receipt) {
      parts.push(
        line.receipt.warehouseName
          ? t('acs.void.line.store', 'ويُلغى الاستلام {doc} فيخرج ما دخل منه مخزن «{store}».', { doc: line.receipt.docNo ?? '', store: line.receipt.warehouseName })
          : t('acs.void.line.store_bare', 'ويُلغى الاستلام {doc} فيخرج ما دخل منه المخزن.', { doc: line.receipt.docNo ?? '' }),
      );
    }
    if (line.halls.length) parts.push(t('acs.void.line.halls', 'وينقص تسويق {halls} يوم {day}.', { halls: hallsText(line.halls), day: fmtDay(line.onDate) }));
    return {
      slot: `acs-line:${line.id}`,
      title: t('acs.void.line.title', 'إلغاء سطر {day}', { day: fmtDay(line.onDate) }),
      consequence: parts.join(' '),
      run: (clientRef, reason) => sendWrite('void_account_line', voidLineArgs(clientRef, line.id, reason)),
    };
  }
  if (row.transfer) {
    const transfer = row.transfer;
    if (transfer.status !== 'live') return null;
    return {
      slot: `acs-transfer:${transfer.id}`,
      title: t('acs.void.transfer.title', 'إلغاء النقل {doc}', { doc: transfer.docNo }),
      consequence: t('acs.void.transfer', 'يُلغى النقل {doc} من الحسابين معاً («{name}» في «{section}» أيضاً) بقيدين عكسيّين بتاريخ اليوم.', { doc: transfer.docNo, name: transfer.other.name, section: sectionLabel(transfer.other.section) }),
      run: (clientRef, reason) => sendWrite('void_account_transfer', voidTransferArgs(clientRef, transfer.id, reason)),
    };
  }
  const entryId = row.entryId;
  if (row.source !== 'entry' || entryId === null || amount === null) return null;
  const doc = row.voucher?.docNo ?? row.docNo ?? fmtDay(row.onDate);
  const box = row.voucher?.box?.name ?? t('void.box.unknown', 'صندوقه');
  if (currency === 'USD') {
    if (row.kind !== 'payment' && row.kind !== 'payout' && row.kind !== 'opening') return null;
    const vars = { amount: moneyIn(amount, 'USD'), section, box };
    const base = t('acs.void.fx', 'يُكتب قيد عكسيّ بـ{amount} دولار بتاريخ اليوم في «{section}»، ويبقى الأصل بيومه.', vars);
    return {
      slot: `acs-fx:${entryId}`,
      title: t('void.title', 'إلغاء {kind} {doc}', { kind: entryKindLabel(row.kind), doc }),
      consequence:
        row.kind === 'payment'
          ? t('acs.void.fx.payment', '{base} ويخرج {amount} دولار من «{box}» بتاريخ اليوم.', { ...vars, base })
          : row.kind === 'payout'
            ? t('acs.void.fx.payout', '{base} ويعود {amount} دولار إلى «{box}» بتاريخ اليوم.', { ...vars, base })
            : base,
      run: (clientRef, reason) => sendWrite('void_fx_entry', voidFxArgs(clientRef, entryId, reason)),
    };
  }
  if (row.kind === 'line') return null;
  const how = cashVoidable(row);
  if (!how) return null;
  const money = fmtMoney(amount, 0);
  const entry = t('void.consequence', 'تُكتب حركة تلغي السابقة بمبلغ {amount} بتاريخ اليوم في «{book}» ويُعاد تسديد ما انفكّ من الأقدم، ويبقى الأصل بيومه.', { amount: money, book: sheet.section.bookName });
  return {
    slot: entryId,
    title: t('void.title', 'إلغاء {kind} {doc}', { kind: entryKindLabel(row.kind), doc }),
    consequence:
      how !== 'payment'
        ? entry
        : row.kind === 'payment'
          ? t('void.consequence.payment', '{entry} ويخرج {amount} من «{box}» بتاريخ اليوم (قد يصير رصيده سالباً).', { entry, amount: money, box })
          : t('void.consequence.payout', '{entry} ويعود {amount} إلى «{box}» بتاريخ اليوم.', { entry, amount: money, box }),
    run: (clientRef, reason) => (how === 'payment' ? parties.voidPayment(clientRef, entryId, reason) : parties.voidEntry(clientRef, entryId, reason)),
  };
}
