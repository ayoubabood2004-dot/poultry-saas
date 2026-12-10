import { useCallback, useId, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { Button } from '../../components/ui/Button';
import { DayField, postingDay } from '../../components/ui/DayField';
import { Dialog } from '../../components/ui/Dialog';
import { Field } from '../../components/ui/Field';
import { LoadFailed } from '../../components/ui/LoadFailed';
import { MoneyInput, parseMoneyText } from '../../components/ui/MoneyInput';
import { Notice } from '../../components/ui/Notice';
import { Segmented } from '../../components/ui/Segmented';
import { decimalText } from '../../domain/decimal';
import { FILS_PER_DINAR, lineAmount, MILLI_PER_UNIT, type Fils, type Milli } from '../../domain/money';
import { toWesternDigits } from '../../domain/normalize';
import { can } from '../../domain/permissions';
import { RECEIVING_KINDS } from '../../domain/stock';
import type { ItemKind } from '../../domain/stores';
import { parseQty } from '../../domain/units';
import { CopyNoteView, useCopiedForm } from '../../lib/copiedForm';
import { parseDayText, parseMomentText } from '../../lib/dayText';
import { describeError, RejectedError, UnknownOutcomeError } from '../../lib/errors';
import { fmtDay, fmtMoney } from '../../lib/format';
import { t } from '../../lib/i18n';
import { onlineStore } from '../../lib/online';
import * as inventory from '../../lib/repo/inventory';
import * as purchasing from '../../lib/repo/purchasing';
import type { BoxPick, PartyPick } from '../../lib/repo/purchasing';
import * as purchases from '../../lib/repo/purchases';
import type { ItemFile, Payment, PurchaseInput, RecordedPurchase } from '../../lib/repo/purchases';
import { useSession } from '../../lib/session';
import { baseUnitLabel, warehouseKindLabel } from '../../lib/storeLabels';
import { useStore } from '../../lib/store';
import { useLoad } from '../../lib/useLoad';
import { BoxPicker, SupplierPicker } from './purchase-shared';
import { baseQty, itemFilePath } from './simple-shared';
import { readTime, scopedStores, StoreSelect, storesOf, type StoreRef } from './stock-shared';

// «سجّل شراء» (كلمة المالك 2026-11-06، «المخزن ببساطة»: «اشتريت بهذا اليوم من هذا المورد هاي الكمية وبهذا السعر وراح ابيعه بهذا
// السعر»): نافذة واحدة تُحفظ فوراً بدالّة record_purchase — التاريخ والمورّد والكمية وسعر الشراء لوحدة الأساس، والمجموع حيّاً بالدينار
// الصحيح (التقريب الوحيد roundHalfAway، مرآة _mul_div_round بالخادم)، وسعر البيع (اختياري، معبّأ من الملفّ)، والدفع بالدين (الافتراضي،
// جواب المالك ١) أو نقداً من صندوق. زرّ الحفظ يسمّي أثره كاملاً. والمخزن يختاره الخادم من نوع المادّة؛ فإن كان لها أكثر من مخزن
// (store_required) تظهر قائمة المخازن ويُعاد بالمعرّفات نفسها. والمعرّفات والمرجع تولد مرّة لكلّ نافذة، فالنتيجة المجهولة (انقطع
// الاتصال بعد الإرسال) تُعاد بالشراء نفسه كما أُرسل لا بما في الحقول، ولا يُسجَّل مرّتين.
// مراجعة الجولة الأولى: إعادة نتيجة مجهولة تفشل بغير رفض (تزاحم 55P03 خلف الأصل الذي ما زال يعمل، أو انقطاع) تُبقي النتيجة مجهولة
// (م١)؛ و«تاريخ الانتهاء» لمادّة تتبّعه و«وقت الفقس» للأفراخ بقواعد سطر الاستلام نفسها (م٣)؛ وقائمة المخازن بعد store_required
// تقول «جارٍ التحميل» وتعرض فشلها بزرّ «أعد المحاولة» (ل٧).
// وكلمة المالك بعد تجربته على الآيباد (2026-11-06، «الصفحة صغيرة سويها واسعة»): النافذة عريضة، وحقولها بعمودين من sm فما فوق.
// ويوم المالك (2026-11-07): «كاز» المسجَّل «مادّة للمعمل» دخل مخزن المواد الأوّلية بلا أن يُقال له قبل الحفظ؛ فأوّل النافذة سطر يسمّي أين يدخل
// الشراء (المخازن بنطاقك التي تستلم نوع المادّة، مرآة receiving_kinds وin_scope_wh، والحكم للخادم)، ولمن يعدّل الموادّ رابط «عدّل نوع
// المادّة» ما دامت بلا مخزون ولا شراء (النوع يُجمَّد بأوّل حركة). والمخازن تُقرأ مرّة عند الفتح، وتخدم قائمة store_required نفسها.
// وكلمة المالك 2026-11-08 («خلي ادخال السعر اختياري»، وجوابه «يدخل وأكمّل السعر بعدين»): سعر الشراء اختياريّ؛ فارغاً يدخل المخزن الآن بالدين
// وحده (لا مبلغ يُدفع نقداً بعد)، وسطر يقول ذلك مكان الدفع، ويُكمَّل السعر لاحقاً من ملفّ المادّة («أكمل السعر»).

export interface PurchaseForm {
  /** التاريخ كما كُتب، أو null ما لم يُكتب: يوم الخادم (today)، فيتبعه إن قُرئ الملفّ من الخادم قبل الحفظ (copiedForm). */
  day: string | null;
  party: PartyPick | null;
  qty: string;
  price: string;
  sell: string;
  payment: Payment;
  box: string;
  /** تاريخ الانتهاء يوم/شهر/سنة، لمادّة تتبّع الانتهاء وحدها. */
  expiry: string;
  /** وقت الفقس «يوم/شهر/سنة ساعة:دقيقة»، للأفراخ وحدها؛ أو null ما لم يُكتب: يوم الخادم الساعة 00:00 (bornDefault). */
  born: string | null;
}

/** وقت فقس الأفراخ المشتراة يبدأ بيوم الشراء الافتراضيّ (E21، كورقة الاستلام). */
const bornDefault = (today: string): string => `${fmtDay(today)} 00:00`;

export type PurchaseField = 'day' | 'party' | 'qty' | 'price' | 'total' | 'sell' | 'box' | 'expiry' | 'born';

/** مجموع الشراء بالدينار الصحيح كما يحسبه الخادم، وهل قُرِّب (الكمية × السعر ليس ديناراً صحيحاً). */
export function purchaseTotal(qty: Milli, price: Fils): { total: Fils; rounded: boolean } {
  return { total: lineAmount(qty, price), rounded: (qty * price) % (MILLI_PER_UNIT * FILS_PER_DINAR) !== 0n };
}

/** نصّ سعر محفوظ في الحقل: «600» لدينار صحيح و«1.25» بكسره. */
export function priceText(price: Fils | null): string {
  if (price === null) return '';
  return price % FILS_PER_DINAR === 0n ? decimalText(price / FILS_PER_DINAR, 0) : decimalText(price, 2);
}

/** الدفع الفعليّ: بلا سعر بالدين وحده (لا مبلغ يُدفع نقداً قبل السعر)، واختيار النقد يعود إن كُتب السعر. */
export function paymentOf(form: Pick<PurchaseForm, 'price' | 'payment'>): Payment {
  return form.price.trim() === '' ? 'credit' : form.payment;
}

/**
 * الشراء من النموذج (بلا المخزن)، أو أخطاء حقوله بأسمائها. today يوم الخادم (قاعدة التاريخ: اليوم أو قبله لحدّ 7 أيام)؛ وdue: الملفّ من نسخة الجهاز
 * ينتظر قراءته (copiedForm)، فالتاريخ بصيغته وحدها.
 */
export function purchaseInput(form: PurchaseForm, file: Pick<ItemFile, 'item' | 'today'>, box: string, due = false): { input: Omit<PurchaseInput, 'warehouseId'> | null; errors: Partial<Record<PurchaseField, string>> } {
  const errors: Partial<Record<PurchaseField, string>> = {};
  const day = postingDay(form.day ?? fmtDay(file.today), file.today, !due);
  if (day.error) errors.day = day.error;
  if (!form.party) errors.party = t('purchase.party.required', 'اختر المورّد، أو أضفه باسمه.');
  const unit = file.item.baseUnit;
  const qty = form.qty.trim() ? parseQty(form.qty) : null;
  if (qty === null || qty <= 0n) errors.qty = t('purchase.qty.required', 'اكتب الكمية ({unit}) رقماً أكبر من صفر، بثلاث مراتب عشرية كحدّ أقصى.', { unit: baseUnitLabel(unit) });
  else if (unit === 'pc' && qty % MILLI_PER_UNIT !== 0n) errors.qty = t('purchase.qty.whole', 'القطع تُعدّ عدداً صحيحاً.');
  // السعر اختياريّ (0020): الفارغ «بلا سعر» والدفع بالدين وحده؛ والمكتوب رقم أكبر من صفر.
  const priced = form.price.trim() !== '';
  const price = priced ? parseMoneyText(form.price, false) : null;
  if (priced && (price === null || price <= 0n)) errors.price = t('purchase.price.invalid', 'اكتب سعر الشراء لكل {unit} بالدينار رقماً أكبر من صفر، أو اتركه فارغاً وأكمله لاحقاً.', { unit: baseUnitLabel(unit) });
  const payment = paymentOf(form);
  const sell = form.sell.trim() ? parseMoneyText(form.sell, false) : null;
  if (form.sell.trim() && (sell === null || sell <= 0n)) errors.sell = t('purchase.sell.invalid', 'اكتب سعر البيع بالدينار رقماً أكبر من صفر، أو اتركه فارغاً.');
  if (payment === 'cash' && !box) errors.box = t('purchase.box.required', 'اختر الصندوق الذي دُفع منه.');
  // قواعد سطر الاستلام (م٣): الانتهاء إلزامي لمادّة تتبّعه، ووقت الفقس للأفراخ؛ وما بعدهما (المنتهي يوم الشراء، والفقس في المستقبل)
  // يحكمه الخادم بتلميح يسمّي الحقل.
  const expiryOn = file.item.tracksExpiry ? parseDayText(form.expiry) : null;
  if (file.item.tracksExpiry && !expiryOn) errors.expiry = t('receipt.line.expiry_required', 'اكتب تاريخ انتهاء «{item}».', { item: file.item.name });
  const born = file.item.kind === 'chick' ? parseMomentText(form.born ?? bornDefault(file.today)) : null;
  if (file.item.kind === 'chick' && !born) errors.born = t('opening.born.invalid', 'اكتب وقت الفقس يوم/شهر/سنة ثم الساعة والدقيقة، مثل 28/10/2026 06:00.');
  if (qty !== null && qty > 0n && price !== null && price > 0n && !errors.qty && purchaseTotal(qty, price).total === 0n) {
    errors.total = t('purchase.total.zero', 'المجموع صفر بعد التقريب لأقرب دينار؛ راجع الكمية والسعر.');
  }
  if (Object.keys(errors).length || !day.day || !form.party || qty === null || (priced && price === null)) return { input: null, errors };
  return {
    input: {
      itemId: file.item.id,
      partyId: form.party.id,
      receivedOn: day.day,
      qty,
      unitPrice: price,
      sellPrice: sell,
      payment,
      cashAccountId: payment === 'cash' ? box : null,
      expiryOn,
      bornAt: born?.iso ?? null,
    },
    errors,
  };
}

/** نصّ زرّ الحفظ يسمّي أثره: «احفظ الشراء: 1,000 كغم ذرة بـ450,000 دينار بالدين على محمد علي». */
export function saveLabel(input: Omit<PurchaseInput, 'warehouseId'> | null, file: Pick<ItemFile, 'item'>, partyName: string, boxName: string | null): string {
  if (!input) return t('purchase.save', 'احفظ الشراء');
  if (input.unitPrice === null) return t('purchase.save.unpriced', 'احفظ الشراء: {qty} {item} بلا سعر، بالدين على {party}', { qty: baseQty(input.qty, file.item.baseUnit), item: file.item.name, party: partyName });
  const vars = { qty: baseQty(input.qty, file.item.baseUnit), item: file.item.name, total: fmtMoney(purchaseTotal(input.qty, input.unitPrice).total, 0), party: partyName, box: boxName ?? '' };
  if (input.payment === 'credit') return t('purchase.save.credit', 'احفظ الشراء: {qty} {item} بـ{total} دينار بالدين على {party}', vars);
  return boxName ? t('purchase.save.cash', 'احفظ الشراء: {qty} {item} بـ{total} دينار نقداً من {box}', vars) : t('purchase.save.cash_any', 'احفظ الشراء: {qty} {item} بـ{total} دينار نقداً', vars);
}

/** المخازن بنطاقك التي تستلم نوع المادّة (مرآة private.receiving_kinds؛ والحكم للخادم). */
export function receivingStores(kind: ItemKind, stores: readonly StoreRef[]): StoreRef[] {
  return stores.filter((store) => !store.archived && RECEIVING_KINDS[kind].includes(store.kind));
}

/** سطر «أين يدخل» قبل الحفظ: المخزن الوحيد باسمه، أو المخازن إن كانت أكثر من واحد، أو نوع المخزن الناقص. */
export function destinationText(kind: ItemKind, stores: readonly StoreRef[]): string {
  const quoted = (name: string) => t('purchase.dest.name', '«{name}»', { name });
  const [only] = stores;
  if (only && stores.length === 1) return t('purchase.dest.one', 'يدخل «{store}».', { store: only.name });
  if (stores.length > 1) {
    return t('purchase.dest.many', 'يدخل أحد هذه المخازن: {stores}؛ يُطلب اختياره عند الحفظ.', { stores: stores.map((store) => quoted(store.name)).join(t('list.separator', '، ')) });
  }
  const kinds = RECEIVING_KINDS[kind];
  if (!kinds.length) return t('purchase.dest.never', 'لا يستلم أيّ مخزن هذا النوع من الموادّ، فلن يُحفظ شراؤها.');
  return t('purchase.dest.none', 'لا يوجد مخزن {kinds} يستلم هذه المادّة، فلن يُحفظ شراؤها.', {
    kinds: kinds.map((store) => quoted(warehouseKindLabel(store))).join(t('purchase.dest.or', ' أو ')),
  });
}

/** المخزن المختار يُرسل لمن طلب الخادم اختياره، والصندوق الوحيد يُختار وحده. */
function effectiveBox(form: PurchaseForm, boxes: readonly BoxPick[] | null): string {
  if (form.box) return form.box;
  return boxes && boxes.length === 1 && boxes[0] ? boxes[0].id : '';
}

interface SendState {
  busy: boolean;
  failure: unknown;
  /** أُرسل ولم تُعرف نتيجته: الإعادة بهذا نفسه (لا بما في الحقول). */
  unknown: PurchaseInput | null;
}

const IDLE: SendState = { busy: false, failure: null, unknown: null };

/**
 * onClose: إغلاق بلا إرسال (أو بعد رفض أكيد). وإغلاق بعد نتيجة مجهولة يمرّ بـonAbandon: ربّما حُفظ الشراء، فالملفّ يُقرأ من جديد ليظهر
 * إن كان قد حُفظ.
 */
export function PurchaseDialog({ file, onClose, onAbandon, onSaved }: { file: ItemFile; onClose: () => void; onAbandon: () => void; onSaved: (result: RecordedPurchase) => void }) {
  const id = useId();
  const session = useSession();
  const workspace = session.status === 'ready' ? session.workspace : null;
  const online = useStore(onlineStore);
  // المعرّفات والمرجع مرّة لكلّ نافذة (FOUNDATION ٥١٩): كلّ إعادة بها حتى تُعرف النتيجة.
  const [ids] = useState(purchases.newPurchaseIds);
  const unit = baseUnitLabel(file.item.baseUnit);
  // التاريخ ووقت فقس الأفراخ (يبدأ بيوم الشراء، E21) من يوم الخادم ما لم يُكتبا.
  const [form, setForm] = useState<PurchaseForm>(() => ({
    day: null,
    party: null,
    qty: '',
    price: '',
    sell: priceText(file.money?.sellPrice ?? null),
    payment: 'credit',
    box: '',
    expiry: '',
    born: file.item.kind === 'chick' ? null : '',
  }));
  // صفحة من نسخة الجهاز: يوم الملفّ من الخادم قبل الحفظ (copiedForm، قرار المالك 2026-12-09).
  const copied = useCopiedForm<ItemFile>();
  const today = (copied.pick(file) ?? file).today;
  const [tried, setTried] = useState(false);
  const [state, setState] = useState<SendState>(IDLE);
  // store_required: الخادم وجد للمادّة أكثر من مخزن يستلمها، فتظهر القائمة (من المخازن بنطاقك التي تستلم نوعها). والمخازن نفسها تُقرأ
  // عند الفتح لسطر «يدخل…».
  const [storeHint, setStoreHint] = useState<string | null>(null);
  const [warehouseId, setWarehouseId] = useState('');
  const pickStore = storeHint !== null;
  const setup = useLoad(inventory.loadOrgSetup);
  const stores = setup.data ? receivingStores(file.item.kind, scopedStores(storesOf(setup.data), workspace)) : [];
  // النوع يُجمَّد بأوّل حركة مخزون؛ والملفّ لا يقول «بلا حركة» فالقرينة: لا موجود ولا شراء (وإن كانت له حركة يرفض الخادم التعديل بسببه).
  const editKind = file.canEdit && !file.item.archived && file.onHand === 0n && file.purchasesCount === 0;
  // الصناديق من الملفّ نفسه (الأمين لا يقرأ جدولها)، ومن جدولها إن لم يرسلها الخادم.
  const fromFile = file.cashAccounts;
  const wantsBoxes = paymentOf(form) === 'cash' && fromFile === null;
  const loadBoxes = useCallback(() => (wantsBoxes ? purchasing.listBoxes() : Promise.resolve(null)), [wantsBoxes]);
  const listed = useLoad(loadBoxes, `${wantsBoxes}`);
  const boxes = fromFile ?? listed.data;
  const box = effectiveBox(form, boxes);
  const set = (patch: Partial<PurchaseForm>) => setForm((current) => ({ ...current, ...patch }));

  const { input, errors } = purchaseInput(form, { item: file.item, today }, box, copied.due);
  const shown = tried ? errors : {};
  const qty = form.qty.trim() ? parseQty(form.qty) : null;
  const price = form.price.trim() ? parseMoneyText(form.price, false) : null;
  const live = qty !== null && qty > 0n && price !== null && price > 0n ? purchaseTotal(qty, price) : null;
  const boxName = boxes?.find((row) => row.id === box)?.name ?? null;
  const pending = state.unknown;
  const storeMissing = pickStore && !warehouseId;

  const send = async (sent: PurchaseInput) => {
    // إعادة لنتيجة مجهولة (م١): ما لم يرفضها الخادم رفضاً أكيداً تبقى النتيجة مجهولة — 55P03 يعني أنّ الإعادة انتظرت خلف الأصل الذي ما زال
    // يعمل، والانقطاع لا يقول شيئاً عن الأصل — فلا «لم يُحفظ شيء»، والإغلاق يقرأ الملفّ من جديد.
    const retrying = pending !== null;
    setState({ busy: true, failure: null, unknown: pending });
    try {
      onSaved(await purchases.recordPurchase(ids, sent));
    } catch (error) {
      if (error instanceof RejectedError && error.code === 'store_required') {
        setStoreHint(error.hint ?? '');
        setState(IDLE);
        return;
      }
      const unknown = error instanceof UnknownOutcomeError || (retrying && !(error instanceof RejectedError));
      setState({ busy: false, failure: error, unknown: unknown ? sent : null });
    }
  };

  /** التاريخ ووقت الفقس اللذان سيُرسلان بيوم مصدر (أو خطؤهما): ما تقارنه القراءة قبل الحفظ. */
  const carried = (source: ItemFile, due: boolean): string => {
    const next = purchaseInput(form, { item: file.item, today: source.today }, box, due);
    return `${next.input?.receivedOn ?? next.errors.day ?? ''}|${next.input?.bornAt ?? next.errors.born ?? ''}`;
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!online || state.busy || copied.checking) return;
    if (pending) {
      void send(pending);
      return;
    }
    setTried(true);
    if (!input || storeMissing) return;
    const sent = { ...input, warehouseId: pickStore ? warehouseId : null };
    // من نسخة الجهاز: الملفّ من الخادم أوّلاً، ولا يُرسل إن تغيّر التاريخ أو وقت الفقس (copiedForm)؛ وبلا نسخة فوراً.
    copied.gate(() => purchases.loadItemFile(file.item.id), file, carried, () => void send(sent));
  };

  const formId = `${id}-form`;
  const failed = state.failure && !pending ? describeError(state.failure) : null;
  const noStore = state.failure instanceof RejectedError && state.failure.code === 'no_receiving_store';
  const canSetup = workspace ? can(workspace.role, 'stores.manage') : false;
  const dirty = form.party !== null || form.qty.trim() !== '' || form.price.trim() !== '';
  const close = pending ? onAbandon : onClose;
  return (
    <Dialog
      open
      onClose={close}
      title={t('purchase.title', 'سجّل شراء «{name}»', { name: file.item.name })}
      size="wide"
      dirty={dirty && !pending}
      locked={state.busy || copied.checking}
      footer={
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button variant="secondary" onClick={close} disabled={state.busy || copied.checking} data-action="purchase-cancel">
            {pending ? t('purchase.close', 'أغلق') : t('confirm.cancel', 'لا، تراجع')}
          </Button>
          <Button type="submit" form={formId} busy={state.busy || copied.checking} disabled={!online || (!pending && storeMissing)} data-action="save-purchase">
            {pending ? t('purchase.retry', 'أعد المحاولة') : saveLabel(input, file, form.party?.name ?? '', boxName)}
          </Button>
        </div>
      }
    >
      <form id={formId} className="flex flex-col gap-4" onSubmit={submit} noValidate>
        {!online ? (
          <Notice tone="warning" title={t('purchase.offline', 'يحتاج اتصالاً')}>
            {t('purchase.offline.detail', 'الشراء يُحفظ في الخادم فوراً؛ أعد المحاولة حين يعود الاتصال.')}
          </Notice>
        ) : null}
        {pending ? (
          <>
            <Notice tone="warning" title={t('purchase.unknown', 'لم يُعرف إن حُفظ؛ أعد المحاولة')}>
              {t('purchase.unknown.detail', 'أُرسل الشراء ولم يصل الردّ. «أعد المحاولة» يرسله نفسه، ولن يُسجَّل مرّتين.')}
              {state.failure ? (
                <span className="mt-1 block" data-action="purchase-retry-unknown">
                  {t('purchase.unknown.again', 'ولم تكتمل الإعادة أيضاً؛ أعد المحاولة بعد قليل، أو أغلق لترى ما حُفظ.')}
                </span>
              ) : null}
            </Notice>
            <p className="text-sm" data-action="purchase-sent">
              {pending.unitPrice === null
                ? t('purchase.sent.unpriced', 'المرسَل: {qty} {item} بلا سعر، بتاريخ {day}.', { qty: baseQty(pending.qty, file.item.baseUnit), item: file.item.name, day: fmtDay(pending.receivedOn) })
                : t('purchase.sent', 'المرسَل: {qty} {item} بـ{total} دينار، بتاريخ {day}.', {
                    qty: baseQty(pending.qty, file.item.baseUnit),
                    item: file.item.name,
                    total: fmtMoney(purchaseTotal(pending.qty, pending.unitPrice).total, 0),
                    day: fmtDay(pending.receivedOn),
                  })}
            </p>
          </>
        ) : (
          // من sm فما فوق عمودان (كلمة المالك على الآيباد): التاريخ | المورّد، الكمية | سعر الشراء، المجموع بعرضها، سعر البيع | الدفع.
          <div className="grid gap-4 sm:grid-cols-2" data-action="purchase-grid">
            {/* أين يدخل الشراء، أوّلَ النافذة (يوم المالك 2026-11-07)؛ وبعد store_required تقوله القائمة. */}
            {!pickStore ? (
              <div className="flex flex-col gap-2 sm:col-span-2">
                {setup.error ? (
                  <LoadFailed what={t('stock.stores.what', 'قائمة المخازن')} error={setup.error} onRetry={setup.retry} />
                ) : setup.data ? (
                  <p className="text-sm">
                    <span data-action="purchase-destination">{destinationText(file.item.kind, stores)}</span>
                    {editKind ? (
                      <Link
                        to={`/inventory/items?${new URLSearchParams({ edit: file.item.id, back: itemFilePath(file.item.id) }).toString()}`}
                        className="ms-2 font-medium text-brand-700 dark:text-brand-200"
                        data-action="purchase-edit-kind"
                      >
                        {t('purchase.edit_kind', 'عدّل نوع المادّة')}
                      </Link>
                    ) : null}
                    {!stores.length && canSetup && !noStore ? (
                      <Link to="/inventory/setup" className="ms-2 font-medium text-brand-700 dark:text-brand-200" data-action="purchase-dest-setup">
                        {t('stores.setup.title', 'إعداد المخزن')}
                      </Link>
                    ) : null}
                  </p>
                ) : null}
              </div>
            ) : null}
            <DayField id={`${id}-day`} label={t('purchase.day', 'التاريخ')} value={form.day ?? fmtDay(today)} onChange={(day) => set({ day: toWesternDigits(day) })} error={shown.day} />
            <div className="flex flex-col gap-1.5">
              <SupplierPicker id={`${id}-party`} label={t('receipt.party', 'المورّد')} value={form.party} onChange={(party) => set({ party })} />
              {shown.party ? (
                <p role="alert" className="text-sm text-danger-700 dark:text-danger-300">
                  {shown.party}
                </p>
              ) : null}
            </div>
            <Field id={`${id}-qty`} label={t('purchase.qty', 'الكمية ({unit})', { unit })} error={shown.qty} hint={qty !== null && qty > 0n ? t('purchase.qty.read_back', '= {qty}', { qty: baseQty(qty, file.item.baseUnit) }) : undefined}>
              <input id={`${id}-qty`} inputMode="decimal" dir="ltr" autoComplete="off" className="input text-end tabular-nums" value={form.qty} onChange={(event) => set({ qty: toWesternDigits(event.target.value) })} data-action="purchase-qty" />
            </Field>
            <MoneyInput
              id={`${id}-price`}
              label={t('purchase.price.optional', 'سعر الشراء لكل {unit} (اختياري)', { unit })}
              hint={t('purchase.price.hint', 'إن لم تعرفه الآن فاتركه فارغاً، وأكمله لاحقاً من ملفّ المادّة.')}
              whole={false}
              value={form.price}
              onChange={(text) => set({ price: text })}
              error={shown.price}
            />
            <div className="flex flex-col gap-1.5 sm:col-span-2">
              <p className="rounded-2xl bg-surface-2 px-4 py-3 text-lg font-semibold" data-action="purchase-total">
                {live
                  ? t('purchase.total', 'المجموع: {total} دينار', { total: fmtMoney(live.total, 0) })
                  : form.price.trim() === '' && qty !== null && qty > 0n
                    ? t('purchase.total.unpriced', 'المجموع: يُحسب حين تكتب السعر')
                    : t('purchase.total.empty', 'المجموع: اكتب الكمية والسعر')}
                {live?.rounded ? <span className="ms-2 text-sm font-normal text-ink-muted">{t('purchase.total.rounded', '(مقرَّب لأقرب دينار)')}</span> : null}
              </p>
              {shown.total ? (
                <p role="alert" className="text-sm text-danger-700 dark:text-danger-300">
                  {shown.total}
                </p>
              ) : null}
            </div>
            <MoneyInput
              id={`${id}-sell`}
              label={t('purchase.sell', 'سعر البيع لكل {unit} (اختياري)', { unit })}
              hint={t('purchase.sell.hint', 'يصير سعر البيع الحالي للمادّة.')}
              whole={false}
              value={form.sell}
              onChange={(text) => set({ sell: text })}
              error={shown.sell}
            />
            <div className="flex flex-col gap-2">
              <span className="text-sm font-medium">{t('purchase.payment', 'الدفع')}</span>
              {form.price.trim() === '' ? (
                // بلا سعر بالدين وحده (0020): لا مبلغ يُدفع نقداً قبل السعر، فلا اختيار هنا.
                <p className="rounded-2xl bg-surface-2 px-4 py-3 text-sm" data-action="purchase-unpriced">
                  {t('purchase.unpriced', 'بالدين على المورّد: يدخل المخزن الآن، وتكمّل السعر لاحقاً.')}
                </p>
              ) : (
                <Segmented<Payment>
                  label={t('purchase.payment', 'الدفع')}
                  options={[
                    { value: 'credit', label: t('purchase.payment.credit', 'بالدين على المورّد') },
                    { value: 'cash', label: t('purchase.payment.cash', 'نقداً من الصندوق') },
                  ]}
                  value={form.payment}
                  onChange={(payment) => set({ payment })}
                />
              )}
              {paymentOf(form) === 'cash' ? (
                <>
                  <BoxPicker id={`${id}-box`} label={t('purchase.box', 'الصندوق')} boxes={boxes} value={box} onChange={(value) => set({ box: value })} />
                  {shown.box ? (
                    <p role="alert" className="text-sm text-danger-700 dark:text-danger-300">
                      {shown.box}
                    </p>
                  ) : null}
                </>
              ) : null}
            </div>
            {file.item.tracksExpiry ? (
              <div data-action="purchase-expiry">
                <DayField
                  id={`${id}-expiry`}
                  label={t('receipt.line.expiry', 'تاريخ الانتهاء')}
                  value={form.expiry}
                  onChange={(expiry) => set({ expiry: toWesternDigits(expiry) })}
                  hint={t('receipt.line.expiry_hint', 'كما على العبوة.')}
                  error={shown.expiry}
                />
              </div>
            ) : null}
            {file.item.kind === 'chick' ? (
              <Field
                id={`${id}-born`}
                label={t('opening.born', 'وقت الفقس (يوم/شهر/سنة ساعة:دقيقة)')}
                error={shown.born}
                hint={(() => {
                  const read = parseMomentText(form.born ?? bornDefault(today));
                  return read ? t('opening.born.read', 'يُقرأ: {day} الساعة {time}', { day: fmtDay(read.day), time: readTime(read.iso) }) : t('opening.born.hint', 'مثل 28/10/2026 06:00');
                })()}
              >
                <input id={`${id}-born`} className="input" dir="ltr" autoComplete="off" value={form.born ?? bornDefault(today)} onChange={(event) => set({ born: toWesternDigits(event.target.value) })} data-action="purchase-born" />
              </Field>
            ) : null}
            {pickStore ? (
              <div className="flex flex-col gap-2 sm:col-span-2" data-action="purchase-store-pick">
                <Notice tone="info" title={t('purchase.store.pick', 'لهذه المادّة أكثر من مخزن؛ اختر المخزن الذي دخلته')}>
                  {storeHint || null}
                </Notice>
                {/* قائمة المخازن تُقرأ حين يطلبها الخادم (ل٧): «جارٍ التحميل» أثناءها، وفشلها بزرّ «أعد المحاولة» لا قائمة فارغة صامتة. */}
                {setup.error ? (
                  <LoadFailed what={t('stock.stores.what', 'قائمة المخازن')} error={setup.error} onRetry={setup.retry} />
                ) : !setup.data ? (
                  <p role="status" className="text-sm text-ink-muted" data-action="purchase-stores-loading">
                    {t('purchase.stores.loading', 'جارٍ تحميل المخازن…')}
                  </p>
                ) : (
                  <StoreSelect id={`${id}-store`} label={t('stock.store', 'المخزن')} stores={stores} value={warehouseId} onChange={setWarehouseId} error={tried && storeMissing ? t('purchase.store.required', 'اختر المخزن.') : null} />
                )}
              </div>
            ) : null}
          </div>
        )}
        <CopyNoteView note={copied.note} />
        {failed ? (
          <Notice tone="danger" title={failed.title}>
            <span className="flex flex-col gap-2">
              {failed.detail}
              {noStore && canSetup ? (
                <Link to="/inventory/setup" className="font-medium text-brand-700 dark:text-brand-200" data-action="open-store-setup">
                  {t('stores.setup.title', 'إعداد المخزن')}
                </Link>
              ) : null}
            </span>
          </Notice>
        ) : null}
      </form>
    </Dialog>
  );
}
