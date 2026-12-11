import { Plus, X } from 'lucide-react';
import { useCallback, useEffect, useId, useRef, useState, type FormEvent } from 'react';
import { Button } from '../../components/ui/Button';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { DayField, postingDay } from '../../components/ui/DayField';
import { Dialog } from '../../components/ui/Dialog';
import { Field } from '../../components/ui/Field';
import { MoneyInput, parseMoneyText } from '../../components/ui/MoneyInput';
import { Notice } from '../../components/ui/Notice';
import { Segmented } from '../../components/ui/Segmented';
import type { Day } from '../../domain/dates';
import type { Fils, Milli } from '../../domain/money';
import { toWesternDigits } from '../../domain/normalize';
import { splitReturn } from '../../domain/saleReturn';
import { parseQty } from '../../domain/units';
import { CopyNoteView, useCopiedForm } from '../../lib/copiedForm';
import { IdentityError, NetworkError, NotConnectedError, RejectedError, RetryableError } from '../../lib/errors';
import { fmtCounted, fmtDay, fmtMilli, fmtMoney } from '../../lib/format';
import { t } from '../../lib/i18n';
import { onlineStore } from '../../lib/online';
import { loadStoresOverview, type StoresOverview } from '../../lib/repo/inventory';
import { listBoxes, type BoxPick } from '../../lib/repo/purchasing';
import { recordSaleReturn, type InvoiceLine, type SaleInvoice, type SaleReturn, type SaleReturnRequest } from '../../lib/repo/sales';
import { useStore } from '../../lib/store';
import { useLoad } from '../../lib/useLoad';
import { FailureNotice, UnknownNotice } from '../inventory/ItemOps';
import { RetryBanner } from './docKit';
import { dinars, inputMoney, lineUnitLabel } from './saleParts';

// نافذة «مرتجع» من صفحة الفاتورة (عقد شاشات 0046 «أ»؛ كلمة المالك 2026-11-17: «المرتجع … على الفاتورة كلّها أو جزء منها، والبضاعة للمخزن بكلفتها،
// والمال يُطرح من الدين أو يُردّ نقداً من صندوق»). لكلّ سطر: المباع بوحدته وما رجع منه وما بقي، وخانة الكمية الراجعة بوحدة السطر و«الكلّ»، والمبلغ حيّاً
// من مرآة الخادم (splitReturn) وخطؤها بالفصحى عند الخانة؛ والسطر بلا باقٍ أو مادّته مؤرشفة معطّل بجملته. والمال: الزبون باسمه «يُطرح من دين الزبون»
// (الافتراضي) أو «يُردّ نقداً» من صندوق أو أكثر (حتى خمسة مختلفة، والمجموع حتى قيمة المرتجع؛ وخانة مبلغ فارغة = الباقي)، والزبون النقديّ يُردّ له المبلغ
// كلّه. والتاريخ يوم الخادم (stores_overview، كفاتورة البيع) ولا قبل يوم البيع، ويُقرأ قبل الحفظ إن كانت الصفحة من نسخة الجهاز (copiedForm). والحفظ
// بـConfirmDialog يسمّي ما يرجع للمخزن وما يُطرح وما يُردّ ومن أيّ صندوق. والطلب يُحفظ خارج النافذة قبل إرساله (sessionStorage بمفتاح المستخدم والمنشأة
// والفاتورة، والذاكرة إن تعذّر): نتيجته المجهولة تجمّده، والنافذة تعود به مجمَّدةً (بعد إغلاقها أو إعادة التحميل) وتعيده بمرجعه فلا يُسجَّل مرّتين؛
// والرفض الأكيد يبقي الخانات كما كُتبت بجملة الخادم ويقرأ الفاتورة من جديد (stale_return: تغيّر ما بقي منذ قُرئت).

const MAX_LEGS = 5;
const NOTE_MAX = 500;

// ─── الطلب المعلَّق ───────────────────────────────────────────────────────────────────────────────────────────────

/** طلبٌ أُرسل ولم يُعرف جوابه، وجمل تأكيده كما رآها البائع (تُعرض عنه بلا قراءة). */
export interface ReturnPending {
  request: SaleReturnRequest;
  said: readonly string[];
}

const pendingMemory = new Map<string, string>();

/** مفتاح المرتجع الذي لم يُعرف جوابه: المستخدم والمنشأة والفاتورة. */
export const returnPendingKey = (userId: string, orgId: string, saleId: string): string => `sales.return.pending:${userId}:${orgId}:${saleId}`;

const encodePending = (value: ReturnPending): string => JSON.stringify(value, (_key, raw: unknown) => (typeof raw === 'bigint' ? { big: raw.toString() } : raw));

const isText = (value: unknown): value is string => typeof value === 'string' && value !== '';
const isBig = (value: unknown): value is bigint => typeof value === 'bigint';

/** الطلب المحفوظ بشكله كاملاً، وإلّا null (نصّ تالف أو قديم لم تكتبه هذه النسخة). */
function decodePending(text: string): ReturnPending | null {
  let value: unknown;
  try {
    value = JSON.parse(text, (_key, raw: unknown) => {
      if (raw !== null && typeof raw === 'object' && !Array.isArray(raw)) {
        const big = (raw as { big?: unknown }).big;
        if (Object.keys(raw).length === 1 && typeof big === 'string' && /^-?\d+$/u.test(big)) return BigInt(big);
      }
      return raw;
    });
  } catch { // swallow-ok: نصّ تالف؛ لا مرتجع معلَّق
    return null;
  }
  if (value === null || typeof value !== 'object') return null;
  const { request, said } = value as { request?: Partial<SaleReturnRequest>; said?: unknown };
  if (!request || !Array.isArray(said) || !said.every((line) => typeof line === 'string')) return null;
  const lines = request.lines;
  const refunds = request.refunds;
  const ok =
    isText(request.clientRef) &&
    isText(request.returnId) &&
    isText(request.saleId) &&
    isText(request.returnedOn) &&
    (request.note === null || typeof request.note === 'string') &&
    Array.isArray(lines) &&
    lines.length > 0 &&
    lines.every((line) => isText(line.id) && isText(line.saleLineId) && isBig(line.qty) && isBig(line.amount) && (line.left === undefined || isBig(line.left))) &&
    Array.isArray(refunds) &&
    refunds.every((leg) => isText(leg.id) && isText(leg.cashAccountId) && isBig(leg.amount));
  return ok ? { request: request as SaleReturnRequest, said: said as string[] } : null;
}

export function readReturnPending(key: string): ReturnPending | null {
  if (key === '') return null;
  let stored: string | null;
  try {
    stored = sessionStorage.getItem(key);
  } catch { // swallow-ok: sessionStorage ممنوع؛ الذاكرة بعده
    stored = null;
  }
  const text = stored ?? pendingMemory.get(key) ?? null;
  return text === null ? null : decodePending(text);
}

export function storeReturnPending(key: string, value: ReturnPending | null): void {
  if (key === '') return;
  const text = value === null ? null : encodePending(value);
  if (text === null) pendingMemory.delete(key);
  else pendingMemory.set(key, text);
  try {
    if (text === null) sessionStorage.removeItem(key);
    else sessionStorage.setItem(key, text);
  } catch {
    /* swallow-ok: بلا sessionStorage، الذاكرة وحدها تحمي الإعادة في هذه النافذة */
  }
}

/**
 * لم يُسجَّل شيء أكيداً: رفض الخادم، أو لم يخرج الطلب أو لم يصل، أو تزاحم فرجع، أو لا قاعدة ولا جلسة (كـsurelyUnsaved في SaleCheckout). وغيرها نتيجة
 * مجهولة، ومنها جوابٌ لا يقرؤه هذا التطبيق بعد كتابة تمّت (SaleShapeError: هجرةٌ بعد نسخة الهاتف زادت نوعاً في الجواب، كما زادت 0046 نوعين، عقد 0046
 * DB-P3): المرتجع ربّما سُجّل، فالطلب يبقى بمرجعه ولا يُرسل غيره بمعرّفات جديدة فيُسجَّل مرّتين (مراجعة 0046 UA1 الشكّ ١).
 */
const surelyUnsaved = (problem: unknown): boolean =>
  problem instanceof RejectedError || problem instanceof NetworkError || problem instanceof RetryableError || problem instanceof NotConnectedError || problem instanceof IdentityError;

// ─── السطور والمال ───────────────────────────────────────────────────────────────────────────────────────────────

type LineState = { kind: 'off'; why: string } | { kind: 'empty' } | { kind: 'bad'; error: string } | { kind: 'ok'; qty: Milli; amount: Fils };

/** سطر الفاتورة بكميته المكتوبة: معطّل (لا باقٍ، أو مادّته مؤرشفة)، أو فارغ، أو خطأ المرآة بالفصحى، أو الكمية ومبلغها كما يحسبه الخادم. */
function lineState(line: InvoiceLine, text: string): LineState {
  if (line.left.unitQty <= 0n) return { kind: 'off', why: t('sales.return.line.none_left', 'رجع كلّه بمرتجعات سابقة.') };
  if (line.itemArchived) return { kind: 'off', why: t('sales.return.line.archived', 'المادّة مؤرشفة؛ أعِدها من الأرشيف ليُرجَع منها.') };
  if (text.trim() === '') return { kind: 'empty' };
  const qty = parseQty(text);
  if (qty === null) return { kind: 'bad', error: t('sales.return.qty.invalid', 'اكتب الكمية رقماً، بثلاث مراتب عشرية على الأكثر.') };
  const split = splitReturn(qty, line.factor, line.left, line.baseUnit === 'pc');
  if (split.ok) return { kind: 'ok', qty, amount: split.amount };
  switch (split.reason) {
    case 'not_positive':
      return { kind: 'bad', error: t('sales.return.qty.positive', 'اكتب كمية أكبر من صفر.') };
    case 'exceeds':
      return { kind: 'bad', error: t('sales.return.qty.exceeds', 'بقي {left} فقط؛ اكتب الباقي أو أقلّ منه.', { left: fmtCounted(line.left.unitQty, lineUnitLabel(line)) }) };
    case 'too_small':
      return { kind: 'bad', error: t('sales.return.qty.too_small', 'هذه الكمية تُقرَّب بوحدة الأساس إلى صفر؛ اكتب كمية أكبر.') };
    default:
      return { kind: 'bad', error: t('sales.return.qty.not_whole', '«{item}» تُعدّ بالقطعة؛ اكتب كمية تعطي عدداً صحيحاً من القطع، أو الباقي كلّه.', { item: line.itemName }) };
  }
}

interface Leg {
  key: string;
  /** '' = لم يُختر (والأوّل يأخذ صندوق الفاتورة). */
  box: string;
  amount: string;
}

interface Form {
  qty: Readonly<Record<string, string>>;
  /** الزبون باسمه: يُردّ نقداً (وإلّا يُطرح من دينه). */
  cash: boolean;
  legs: readonly Leg[];
  /** التاريخ كما كُتب، أو null ما لم يُكتب: يوم الخادم. */
  day: string | null;
  note: string;
}

interface LegCheck {
  box: string;
  amount: Fils | null;
  boxError: string | null;
  amountError: string | null;
  /** الخانة فارغة: الباقي (للعرض). */
  rest: Fils | null;
}

interface Plan {
  lines: readonly { line: InvoiceLine; qty: Milli; amount: Fils }[];
  total: Fils;
  refunds: readonly { box: BoxPick; amount: Fils }[];
  day: Day;
  note: string | null;
}

/** «أ، ب وج». */
function listText(parts: readonly string[]): string {
  if (parts.length <= 1) return parts[0] ?? '';
  return t('sales.return.list', '{head} و{last}', { head: parts.slice(0, -1).join(t('list.separator', '، ')), last: parts.at(-1) ?? '' });
}

/** «2 كيس 50 كغم من «علف بادئ» و3 كغم من «علف نامي»»: الكمية بوحدة كلّ سطر (التأكيد هنا، وإلغاء المرتجع في صفحته). */
export function goodsText(rows: readonly { qty: Milli; unit: string; item: string }[]): string {
  return listText(rows.map(({ qty, unit, item }) => t('sales.return.goods_line', '{qty} من «{item}»', { qty: fmtCounted(qty, unit), item })));
}

/** جمل التأكيد (وهي ما يُعرض عن الطلب المجمَّد): البضاعة ويومها، والمال. */
function sayPlan(invoice: SaleInvoice, plan: Plan): string[] {
  const goods = goodsText(plan.lines.map(({ line, qty }) => ({ qty, unit: lineUnitLabel(line), item: line.itemName })));
  const refund = plan.refunds.reduce((sum, leg) => sum + leg.amount, 0n);
  const [only] = plan.refunds;
  const legs =
    plan.refunds.length === 1 && only
      ? t('sales.return.legs_one', 'من «{box}»', { box: only.box.name })
      : t('sales.return.legs_many', '({legs})', { legs: listText(plan.refunds.map((leg) => t('sales.return.leg', '{amount} من «{box}»', { amount: dinars(leg.amount), box: leg.box.name }))) });
  const party = invoice.partyName;
  let money: string;
  if (plan.total === 0n) money = t('sales.return.money.zero', 'وقيمته صفر، فلا يُطرح شيء ولا يُردّ شيء.');
  else if (invoice.walkIn) money = t('sales.return.money.walk_in', 'ويُردّ للزبون النقديّ {total} نقداً {legs}.', { total: dinars(plan.total), legs });
  else if (refund === 0n) money = t('sales.return.money.debt', 'وتُطرح قيمته ({total}) من حساب «{party}»: من هذه الفاتورة أوّلاً ثمّ من أقدم ما عليه، وما يزيد يبقى رصيداً له.', { total: dinars(plan.total), party });
  else if (refund === plan.total) money = t('sales.return.money.cash_all', 'ويُردّ لـ«{party}» {total} نقداً {legs}، فلا يُطرح شيء من حسابه.', { total: dinars(plan.total), legs, party });
  else {
    money = t('sales.return.money.cash_part', 'ويُردّ لـ«{party}» نقداً {refund} {legs}، ويُطرح الباقي ({credited}) من حسابه: من هذه الفاتورة أوّلاً ثمّ من أقدم ما عليه، وما يزيد يبقى رصيداً له.', {
      refund: dinars(refund),
      legs,
      credited: dinars(plan.total - refund),
      party,
    });
  }
  return [t('sales.return.goods', 'ترجع إلى «{store}» بتاريخ {day}: {goods}.', { store: invoice.warehouseName, day: fmtDay(plan.day), goods }), money];
}

const blankForm = (): Form => ({ qty: {}, cash: false, legs: [{ key: 'leg-0', box: '', amount: '' }], day: null, note: '' });

/** الخانات كما أُرسلت (طلبٌ عاد من التخزين بعد إعادة تحميل): رفضه الأكيد يعيدها كما كُتبت لا فارغة. */
const formOf = (request: SaleReturnRequest): Form => ({
  qty: Object.fromEntries(request.lines.map((line) => [line.saleLineId, fmtMilli(line.qty)])),
  cash: request.refunds.length > 0,
  legs: request.refunds.length > 0 ? request.refunds.map((leg, index) => ({ key: `leg-${index}`, box: leg.cashAccountId, amount: inputMoney(leg.amount) })) : blankForm().legs,
  day: fmtDay(request.returnedOn),
  note: request.note ?? '',
});

/**
 * «مرتجع» على الفاتورة. pendingKey: مفتاح حفظ الطلب المجهول ('' بلا منشأة). onCancel(asked): أُرسل طلب قبل الإغلاق (جوابه مجهول أو رُفض)، فالصفحة تقرأ
 * الفاتورة من جديد؛ onReread: رُفض رفضاً أكيداً والنافذة باقية (أو «أعد القراءة»)، فتُقرأ الفاتورة بما بقي الآن؛ readError: خطأ تلك القراءة إن فشلت
 * (والفاتورة المعروضة آخر ما قُرئ قبلها)؛ onDone: سُجّل (جواب الكاتب).
 */
export function SaleReturnDialog({
  invoice,
  pendingKey,
  onCancel,
  onReread,
  readError = null,
  onDone,
}: {
  invoice: SaleInvoice;
  pendingKey: string;
  onCancel: (asked: boolean) => void;
  onReread: () => void;
  readError?: unknown;
  onDone: (saved: SaleReturn) => void;
}) {
  const id = useId();
  const online = useStore(onlineStore);
  // طلب سابق لم يُعرف جوابه (أُغلقت النافذة أو أُعيد التحميل): تعود مجمَّدةً به.
  const [restored] = useState(() => {
    const kept = readReturnPending(pendingKey);
    return kept !== null && kept.request.saleId === invoice.id ? kept : null;
  });
  const [frozen, setFrozen] = useState<ReturnPending | null>(restored);
  const [form, setForm] = useState<Form>(() => (restored ? formOf(restored.request) : blankForm()));
  const [tried, setTried] = useState(false);
  const [busy, setBusy] = useState(false);
  const [asked, setAsked] = useState(restored !== null);
  const [ask, setAsk] = useState<ReturnPending | null>(null);
  const [failure, setFailure] = useState<unknown>(null);
  // أُعيد الطلب المجمَّد فلم يُعرف جوابه مرّة أخرى.
  const [again, setAgain] = useState(false);
  // رُفض stale_return: الفاتورة المعروضة لحظتها. جملة «قُرئت الفاتورة من جديد» و«سجّل» تنتظران فاتورة أحدث منها (قراءة onReread)، فلا تُقال عن
  // الفاتورة القديمة ولا يُحفظ بباقيها (مراجعة 0046 UA1-2).
  const [staleFrom, setStaleFrom] = useState<SaleInvoice | null>(null);
  const shownInvoice = useRef(invoice);
  useEffect(() => {
    shownInvoice.current = invoice;
  }, [invoice]);
  const waiting = staleFrom !== null && staleFrom === invoice;
  const live = useRef(true);
  useEffect(() => {
    live.current = true;
    return () => {
      live.current = false;
    };
  }, []);
  const set = (patch: Partial<Form>) => setForm((current) => ({ ...current, ...patch }));

  // يوم الخادم (كفاتورة البيع): يُقرأ من الخادم قبل الحفظ إن عُرض من نسخة الجهاز (copiedForm، قرار المالك 2026-12-09).
  const stores = useLoad(loadStoresOverview, 'stores');
  const copied = useCopiedForm<StoresOverview>();
  const today = copied.pick(stores.data)?.today ?? null;
  const walkIn = invoice.walkIn;
  const wantsCash = walkIn || form.cash;
  const loadBoxes = useCallback(() => (wantsCash ? listBoxes() : Promise.resolve(null)), [wantsCash]);
  const boxes = useLoad(loadBoxes, wantsCash ? 'boxes' : 'none');
  const boxList = boxes.data ?? [];
  // الصندوق الأوّل افتراضاً: صندوق دُفعت منه الفاتورة (ولم يُردّ) إن بقي فعّالاً، وإلّا أوّل الصناديق.
  const paidFrom = invoice.payments.find((leg) => !leg.refunded && boxList.some((box) => box.id === leg.cashAccountId))?.cashAccountId;
  const defaultBox = paidFrom ?? boxList[0]?.id ?? '';
  const boxOf = (leg: Leg, index: number): string => (leg.box !== '' ? leg.box : index === 0 ? defaultBox : '');

  // ─── الحكم ──────────────────────────────────────────────────────────────────────────────────────────────────
  const states = new Map(invoice.lines.map((line) => [line.lineId, lineState(line, form.qty[line.lineId] ?? '')]));
  const chosen = invoice.lines.flatMap((line) => {
    const state = states.get(line.lineId);
    return state?.kind === 'ok' ? [{ line, qty: state.qty, amount: state.amount }] : [];
  });
  const badLine = [...states.values()].some((state) => state.kind === 'bad');
  const total = chosen.reduce((sum, row) => sum + row.amount, 0n);
  const linesError = chosen.length === 0 && !badLine ? t('sales.return.lines_required', 'اختر سطراً واحداً على الأقلّ واكتب كميته الراجعة.') : null;

  const legsShown = wantsCash && total > 0n;
  const written = form.legs.map((leg) => (leg.amount.trim() === '' ? null : parseMoneyText(leg.amount)));
  const writtenSum = written.reduce<Fils>((sum, amount) => sum + (amount !== null && amount > 0n ? amount : 0n), 0n);
  const emptyAt = form.legs.findIndex((leg) => leg.amount.trim() === '');
  const seen = new Set<string>();
  const legs: LegCheck[] = form.legs.map((leg, index) => {
    const box = boxOf(leg, index);
    let boxError: string | null = null;
    if (box === '') boxError = t('sales.return.box_required', 'اختر الصندوق الذي يُردّ منه.');
    else if (!boxList.some((row) => row.id === box)) boxError = t('sell.leg.box_gone', 'هذا الصندوق لم يعد فعّالاً؛ اختر صندوقاً آخر.');
    else if (seen.has(box)) boxError = t('sales.return.box_twice', 'كلّ صندوق مرّة واحدة؛ اجمع مبلغه في سطر واحد.');
    seen.add(box);
    const text = leg.amount.trim();
    if (text === '') {
      // خانة فارغة واحدة = الباقي من قيمة المرتجع؛ والثانية تُكتب.
      if (index !== emptyAt) return { box, amount: null, boxError, amountError: t('sales.return.amount_required', 'اكتب المبلغ؛ خانة واحدة فقط تبقى فارغةً للباقي.'), rest: null };
      const rest = total - writtenSum;
      return rest > 0n
        ? { box, amount: rest, boxError, amountError: null, rest }
        : { box, amount: null, boxError, amountError: t('sales.return.nothing_rest', 'لا يبقى من قيمة المرتجع شيء لهذا الصندوق؛ اكتب مبلغه أو احذفه.'), rest: null };
    }
    const amount = written[index] ?? null;
    if (amount === null) return { box, amount: null, boxError, amountError: null, rest: null };
    return { box, amount: amount > 0n ? amount : null, boxError, amountError: amount > 0n ? null : t('sales.return.amount_positive', 'المبلغ أكبر من صفر.'), rest: null };
  });
  const legsOk = legs.every((leg) => leg.amount !== null && leg.boxError === null && leg.amountError === null);
  const refundSum = legs.reduce((sum, leg) => sum + (leg.amount ?? 0n), 0n);
  let moneyError: string | null = null;
  if (legsShown && boxes.data !== null && boxList.length === 0) moneyError = t('sales.return.no_boxes', 'لا صندوق فعّالاً يُردّ منه؛ أضف صندوقاً في الحسابات أوّلاً.');
  else if (legsShown && legsOk && !walkIn && refundSum > total) moneyError = t('sales.return.refund_over', 'المردود نقداً ({sum}) أكثر من قيمة المرتجع ({total}).', { sum: dinars(refundSum), total: dinars(total) });
  else if (legsShown && legsOk && walkIn && refundSum !== total) moneyError = t('sales.return.walk_in_all', 'الزبون النقديّ يُردّ له المبلغ كلّه ({total})، والمكتوب {sum}.', { total: dinars(total), sum: dinars(refundSum) });

  const dayText = form.day ?? (today !== null ? fmtDay(today) : '');
  const at = today !== null ? postingDay(dayText, today, !copied.due) : null;
  const dayError = at?.error ?? (at?.day && at.day < invoice.soldOn ? t('sales.return.before_sale', 'تاريخ المرتجع قبل يوم البيع ({day}).', { day: fmtDay(invoice.soldOn) }) : null);
  const note = form.note.trim();
  const noteError = note.length > NOTE_MAX ? t('sales.return.note_long', 'الملاحظة حتى 500 حرف.') : null;

  const plan: Plan | null =
    chosen.length > 0 && !badLine && at?.day && dayError === null && noteError === null && moneyError === null && (!legsShown || (boxes.data !== null && legsOk))
      ? {
          lines: chosen,
          total,
          refunds: legsShown ? legs.map((leg) => ({ box: boxList.find((row) => row.id === leg.box) ?? { id: leg.box, name: '' }, amount: leg.amount ?? 0n })) : [],
          day: at.day,
          note: note === '' ? null : note,
        }
      : null;

  /** يوم المرتجع الذي سيُرسل بيوم مصدر (أو خطؤه): ما تقارنه القراءة قبل الحفظ. */
  const carried = (source: StoresOverview, due: boolean): string => {
    const next = postingDay(form.day ?? fmtDay(source.today), source.today, !due);
    return next.day ?? next.error ?? '';
  };

  // ─── الإرسال ────────────────────────────────────────────────────────────────────────────────────────────────
  const send = (pending: ReturnPending) => {
    const retrying = frozen !== null;
    setBusy(true);
    setAsked(true);
    setFailure(null);
    setStaleFrom(null);
    // محفوظ قبل أن يخرج: إعادة تحميل والطلب في الطريق تعود به مجمَّداً، فلا يُرسل غيره بمعرّفات أخرى.
    storeReturnPending(pendingKey, pending);
    recordSaleReturn(pending.request).then(
      (saved) => {
        storeReturnPending(pendingKey, null);
        if (live.current) onDone(saved);
      },
      (caught: unknown) => {
        // نتيجة مجهولة (أو إعادة لها لم تُرفض رفضاً أكيداً): الطلب يبقى محفوظاً ويتجمّد؛ وإلّا لم يُسجَّل، فيُمحى والخانات كما كُتبت.
        const unknown = !surelyUnsaved(caught) || (retrying && !(caught instanceof RejectedError));
        if (!unknown) storeReturnPending(pendingKey, null);
        if (!live.current) return;
        setBusy(false);
        setAsk(null);
        setFailure(caught);
        setAgain(unknown && retrying);
        setFrozen(unknown ? pending : null);
        if (caught instanceof RejectedError) {
          setStaleFrom(caught.code === 'stale_return' ? shownInvoice.current : null);
          onReread();
        }
      },
    );
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!online || busy || copied.checking || waiting) return;
    if (frozen) {
      send(frozen);
      return;
    }
    setTried(true);
    if (!plan || !stores.data) return;
    const sent = plan;
    // من نسخة الجهاز: يوم الخادم أوّلاً، ولا يُرسل إن تغيّر يوم المرتجع (copiedForm)؛ وبلا نسخة فوراً.
    copied.gate(loadStoresOverview, stores.data, carried, () => {
      const request: SaleReturnRequest = {
        clientRef: crypto.randomUUID(),
        returnId: crypto.randomUUID(),
        saleId: invoice.id,
        returnedOn: sent.day,
        // left: الباقي الذي عرضته الشاشة، فيرفض الخادم stale_return إن رجع منه شيء من جهاز آخر ولو بقي المبلغ نفسه.
        lines: sent.lines.map(({ line, qty, amount }) => ({ id: crypto.randomUUID(), saleLineId: line.lineId, qty, amount, left: line.left.unitQty })),
        refunds: sent.refunds.map(({ box, amount }) => ({ id: crypto.randomUUID(), cashAccountId: box.id, amount })),
        note: sent.note,
      };
      setAsk({ request, said: sayPlan(invoice, sent) });
    });
  };

  const title = t('sales.return.title', 'مرتجع على الفاتورة {doc}', { doc: invoice.docNo });
  if (ask) {
    return (
      <ConfirmDialog
        open
        title={t('sales.return.confirm.title', 'تسجيل المرتجع على الفاتورة {doc}؟', { doc: invoice.docNo })}
        consequence={
          <div className="flex flex-col gap-3" data-action="return-confirm">
            {ask.said.map((line) => (
              <p key={line}>{line}</p>
            ))}
          </div>
        }
        confirmLabel={t('sales.return.save', 'سجّل المرتجع')}
        tone="primary"
        busy={busy}
        action="confirm-sale-return"
        onCancel={() => setAsk(null)}
        onConfirm={() => send(ask)}
      />
    );
  }

  const formId = `${id}-form`;
  const close = () => onCancel(asked);
  const failureView = failure && !frozen ? (
    <div className="flex flex-col gap-2" data-action="return-failed">
      <FailureNotice failure={failure} />
      {waiting ? (
        readError ? (
          <div data-action="return-invoice-failed">
            <Notice
              tone="warning"
              title={t('sales.return.reread_failed', 'تعذّرت قراءة الفاتورة بما بقي منها الآن؛ لا يُحفظ المرتجع قبل أن تُقرأ.')}
              action={
                <Button size="sm" variant="secondary" onClick={onReread} data-action="return-invoice-reread">
                  {t('saledoc.stale.retry', 'أعد القراءة')}
                </Button>
              }
            />
          </div>
        ) : (
          <p role="status" className="text-sm" data-action="return-rereading">
            {t('sales.return.rereading', 'جارٍ قراءة الفاتورة بما بقي منها الآن…')}
          </p>
        )
      ) : staleFrom !== null ? (
        <p className="text-sm" data-action="return-reread">
          {t('sales.return.reread', 'قُرئت الفاتورة من جديد بما بقي منها الآن؛ راجع الكميات ثمّ احفظ.')}
        </p>
      ) : null}
    </div>
  ) : null;
  return (
    <Dialog
      open
      onClose={close}
      title={title}
      size="wide"
      // ما كُتب ولم يُرسل وحده: الطلب المجمَّد محفوظ خارج النافذة وتعود به «أعد المحاولة»، فإغلاقها لا يُضيّعه ولا يُسأل عنه (مراجعة 0046 UA1-4).
      dirty={frozen === null && (Object.values(form.qty).some((text) => text.trim() !== '') || note !== '')}
      locked={busy || copied.checking}
      footer={
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button variant="secondary" onClick={close} disabled={busy || copied.checking} data-action="return-cancel">
            {frozen ? t('purchase.close', 'أغلق') : t('confirm.cancel', 'لا، تراجع')}
          </Button>
          <Button type="submit" form={formId} busy={busy || copied.checking} disabled={!online || waiting} data-action="save-return">
            {frozen ? t('purchase.retry', 'أعد المحاولة') : t('sales.return.save', 'سجّل المرتجع')}
          </Button>
        </div>
      }
    >
      <form id={formId} className="flex flex-col gap-4" onSubmit={submit} noValidate>
        {!online ? <Notice tone="warning" title={t('purchase.offline', 'يحتاج اتصالاً')} /> : null}
        {frozen ? (
          <>
            <UnknownNotice again={again} />
            <div className="flex flex-col gap-1 text-sm" data-action="return-sent">
              <p className="font-semibold">{t('sales.return.sent', 'المرسَل:')}</p>
              {frozen.said.map((line) => (
                <p key={line}>{line}</p>
              ))}
            </div>
          </>
        ) : (
          <>
            <div className="flex flex-col gap-3" data-action="return-lines">
              {invoice.lines.map((line) => {
                const state = states.get(line.lineId) ?? { kind: 'empty' };
                const unit = lineUnitLabel(line);
                const inputId = `${id}-qty-${line.lineId}`;
                return (
                  <div key={line.lineId} className="flex flex-col gap-2 rounded-2xl bg-surface-2 px-4 py-3" data-action="return-line" data-off={state.kind === 'off' ? '' : undefined}>
                    <p className="font-semibold">{line.itemName}</p>
                    <p className="text-sm text-ink-muted" data-action="return-line-sums">
                      {line.returnedUnitQty > 0n
                        ? t('sales.return.line.sums', 'المباع {sold}، ورجع منه {back}، وبقي {left}.', { sold: fmtCounted(line.unitQty, unit), back: fmtCounted(line.returnedUnitQty, unit), left: fmtCounted(line.left.unitQty, unit) })
                        : t('sales.return.line.sums_fresh', 'المباع {sold}، ولم يرجع منه شيء.', { sold: fmtCounted(line.unitQty, unit) })}
                    </p>
                    {state.kind === 'off' ? (
                      <p className="text-sm" data-action="return-line-off">
                        {state.why}
                      </p>
                    ) : (
                      <>
                        <div className="flex items-end gap-2">
                          <div className="min-w-0 flex-1">
                            <Field id={inputId} label={t('sales.return.qty', 'الكمية الراجعة ({unit})', { unit })} error={state.kind === 'bad' ? state.error : null}>
                              <input
                                id={inputId}
                                inputMode="decimal"
                                dir="ltr"
                                autoComplete="off"
                                className="input text-end tabular-nums"
                                value={form.qty[line.lineId] ?? ''}
                                onChange={(event) => {
                                  const text = toWesternDigits(event.target.value);
                                  setForm((current) => ({ ...current, qty: { ...current.qty, [line.lineId]: text } }));
                                }}
                                data-action="return-qty"
                              />
                            </Field>
                          </div>
                          <Button
                            variant="secondary"
                            onClick={() => setForm((current) => ({ ...current, qty: { ...current.qty, [line.lineId]: fmtMilli(line.left.unitQty) } }))}
                            title={t('sales.return.all.title', 'الباقي كلّه: {left}', { left: fmtCounted(line.left.unitQty, unit) })}
                            data-action="return-all"
                          >
                            {t('sales.return.all', 'الكلّ')}
                          </Button>
                        </div>
                        {state.kind === 'ok' ? (
                          <p className="text-sm" data-action="return-amount">
                            {t('money.input.read_back', '= {amount} دينار', { amount: fmtMoney(state.amount, 0) })}
                          </p>
                        ) : null}
                      </>
                    )}
                  </div>
                );
              })}
            </div>
            <p className="font-semibold" data-action="return-total">
              {t('sales.return.total', 'قيمة المرتجع: {total}', { total: dinars(total) })}
            </p>
            {tried && linesError ? (
              <p role="alert" className="text-sm text-danger-700 dark:text-danger-300" data-action="return-lines-error">
                {linesError}
              </p>
            ) : null}
            <div className="flex flex-col gap-3" data-action="return-money">
              {walkIn ? (
                <p className="text-sm" data-action="return-walk-in">
                  {t('sales.return.walk_in', 'الزبون النقديّ يُردّ له المبلغ كلّه نقداً.')}
                </p>
              ) : (
                <Segmented
                  label={t('sales.return.money', 'مال المرتجع')}
                  options={[
                    { value: 'debt', label: t('sales.return.debt', 'يُطرح من دين الزبون') },
                    { value: 'cash', label: t('sales.return.cash', 'يُردّ نقداً') },
                  ]}
                  value={form.cash ? 'cash' : 'debt'}
                  onChange={(value) => set({ cash: value === 'cash' })}
                />
              )}
              {!walkIn && !form.cash ? (
                <p className="text-sm text-ink-muted" data-action="return-debt-note">
                  {t('sales.return.debt_note', 'تُطرح قيمته من حساب «{party}»: من هذه الفاتورة أوّلاً ثمّ من أقدم ما عليه، وما يزيد يبقى رصيداً له.', { party: invoice.partyName })}
                </p>
              ) : null}
              {wantsCash && total === 0n && chosen.length > 0 ? (
                <p className="text-sm text-ink-muted" data-action="return-zero">
                  {t('sales.return.zero', 'قيمة المرتجع صفر، فلا يُردّ شيء.')}
                </p>
              ) : null}
              {legsShown && boxes.error && !boxes.data ? (
                <RetryBanner action="return-boxes-failed" retry="return-boxes-retry" title={t('sales.return.boxes_failed', 'تعذّرت قراءة الصناديق.')} onRetry={boxes.retry} />
              ) : null}
              {legsShown && boxes.data !== null && boxList.length > 0 ? (
                <div className="flex flex-col gap-3" data-action="return-refunds">
                  {form.legs.map((leg, index) => {
                    const check = legs[index];
                    const boxId = `${id}-box-${leg.key}`;
                    const editLeg = (patch: Partial<Leg>) => setForm((current) => ({ ...current, legs: current.legs.map((row) => (row.key === leg.key ? { ...row, ...patch } : row)) }));
                    const remove = t('sales.return.leg_remove', 'احذف هذا الصندوق');
                    return (
                      <div key={leg.key} className="grid gap-3 sm:grid-cols-2" data-action="refund-leg">
                        <Field id={boxId} label={t('sales.return.box', 'يُردّ من صندوق')} error={tried || leg.box !== '' ? (check?.boxError ?? null) : null}>
                          <select id={boxId} className="input" value={boxOf(leg, index)} onChange={(event) => editLeg({ box: event.target.value })} data-action="refund-box">
                            <option value="">{t('sales.return.box_pick', 'اختر الصندوق')}</option>
                            {boxList.map((box) => (
                              <option key={box.id} value={box.id}>
                                {box.name}
                              </option>
                            ))}
                          </select>
                        </Field>
                        <div className="flex items-end gap-2">
                          <div className="min-w-0 flex-1">
                            <MoneyInput
                              id={`${id}-amount-${leg.key}`}
                              label={t('sales.return.refund_amount', 'المبلغ المردود')}
                              value={leg.amount}
                              onChange={(text) => editLeg({ amount: text })}
                              error={tried || leg.amount.trim() !== '' ? (check?.amountError ?? null) : null}
                              hint={check?.rest != null ? t('sales.return.rest', 'فارغةً: الباقي {amount}', { amount: dinars(check.rest) }) : undefined}
                            />
                          </div>
                          {form.legs.length > 1 ? (
                            <Button
                              variant="secondary"
                              aria-label={remove}
                              title={remove}
                              onClick={() => setForm((current) => ({ ...current, legs: current.legs.filter((row) => row.key !== leg.key) }))}
                              data-action="refund-remove"
                            >
                              <X aria-hidden="true" className="size-5" />
                            </Button>
                          ) : null}
                        </div>
                      </div>
                    );
                  })}
                  {form.legs.length < MAX_LEGS ? (
                    <Button
                      variant="secondary"
                      icon={<Plus aria-hidden="true" className="size-5" />}
                      onClick={() => setForm((current) => ({ ...current, legs: [...current.legs, { key: crypto.randomUUID(), box: '', amount: '' }] }))}
                      data-action="refund-add"
                    >
                      {t('sales.return.leg_add', 'أضف صندوقاً')}
                    </Button>
                  ) : null}
                </div>
              ) : null}
              {legsShown && boxes.data === null && !boxes.error ? (
                <p role="status" className="text-sm text-ink-muted">
                  {t('sales.return.boxes_loading', 'جارٍ قراءة الصناديق…')}
                </p>
              ) : null}
              {moneyError ? (
                <p role="alert" className="text-sm text-danger-700 dark:text-danger-300" data-action="return-money-error">
                  {moneyError}
                </p>
              ) : null}
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <DayField
                id={`${id}-day`}
                label={t('sales.return.day', 'تاريخ المرتجع')}
                value={dayText}
                onChange={(day) => set({ day: toWesternDigits(day) })}
                error={tried || form.day !== null ? dayError : null}
                disabled={today === null}
              />
              <Field id={`${id}-note`} label={t('sales.return.note', 'ملاحظة (اختيارية)')} error={noteError}>
                <input id={`${id}-note`} className="input" maxLength={NOTE_MAX} value={form.note} onChange={(event) => set({ note: event.target.value })} data-action="return-note" />
              </Field>
            </div>
            {stores.error && !stores.data ? (
              <RetryBanner action="return-day-failed" retry="return-day-retry" title={t('sales.return.day_failed', 'تعذّرت قراءة يوم اليوم من الخادم، فلا يُحفظ المرتجع الآن.')} onRetry={stores.retry} />
            ) : null}
          </>
        )}
        {failureView}
        <CopyNoteView note={copied.note} />
      </form>
    </Dialog>
  );
}
