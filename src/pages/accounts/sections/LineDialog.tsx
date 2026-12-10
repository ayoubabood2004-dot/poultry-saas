import { useCallback, useId, useState, type FormEvent } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Button } from '../../../components/ui/Button';
import { ConfirmDialog } from '../../../components/ui/ConfirmDialog';
import { DayField, postingDay } from '../../../components/ui/DayField';
import { Dialog } from '../../../components/ui/Dialog';
import { Field } from '../../../components/ui/Field';
import { LoadFailed } from '../../../components/ui/LoadFailed';
import { Notice } from '../../../components/ui/Notice';
import { Switch } from '../../../components/ui/Switch';
import { toast } from '../../../components/ui/Toast';
import {
  divisorOf,
  eggsFrom,
  hasHalls,
  lineAmount,
  priceUnitOf,
  sectionDirections,
  stockUnitPrice,
  stockValue,
  storeAllowed,
  type Currency,
  type Direction,
  type QtyUnit,
  type Section,
} from '../../../domain/accountLines';
import type { Day } from '../../../domain/dates';
import { CopyNoteView, useCopiedForm } from '../../../lib/copiedForm';
import { fmtDay } from '../../../lib/format';
import { t } from '../../../lib/i18n';
import { useDirtyForm } from '../../../lib/pwa/dirty';
import { lineArgs, loadFormOptions, type AccountSheet, type FormOptions, type NewLine } from '../../../lib/repo/register';
import { useLoad } from '../../../lib/useLoad';
import { blank, readAmount, readPrice, readQty, readRate, readWhole } from './form';
import { useWrite } from './pending';
import { currencyLabel, directionLabel, eggsPhrase, moneyIn, perUnitText, priceLabel, priceText, qtyText, sectionLabel } from './text';
import { Choice, Failure, FrozenWriteDialog, Loading, NumberField } from './ui';

// نافذة «سطر جديد» في ورقة الحساب (عقد 0044، الشاشات ٤) بحسب القسم: التاريخ (اليوم افتراضياً)، و«لنا/له» حيث يُسمح، والعدد (الأفراخ عدداً؛ البيض
// كراتين وطبقات، ولكلّ قاعة حين في المنشأة وجبة بيّاض قائمة يوم السطر؛ والعلف «كيلو | أكياس»)، والسعر (فارغاً في «لنا» = «باقٍ — يُسعَّر لاحقاً»)،
// والمادّة (العلف، والدواء مع المخزن)، و«يدخل المخزن» لـ«له» في العلف والأدوية مؤشَّراً افتراضياً والمخزن تلقائيّ إن كان واحداً، وسعر الصرف للدولار
// (مطلوب مع المخزن)، والملاحظة؛ والمبلغ معاينةً بمرآة حساب الخادم (domain/accountLines). Enter ينقل وفي آخر خانة يحفظ (lib/formKeys)، والطلب الذي لم
// تُعرف نتيجته يُحفظ خارج النافذة بمرجعه ومعرّفاته (pending.ts) فيعود مجمَّداً. والورقة من نسخة الجهاز تُقرأ من الخادم قبل أوّل حفظ (copiedForm،
// قرار المالك 2026-12-09): التاريخ الافتراضيّ يتبع يوم الخادم، والمكتوب يُحكم به.

export interface HallInput {
  cartons: string;
  trays: string;
}

export interface LineForm {
  /** التاريخ كما كُتب، أو null ما لم يُكتب: يوم الخادم (sheet.today)، فيتبعه إن قُرئت الورقة من الخادم قبل الحفظ (copiedForm). */
  day: string | null;
  direction: Direction;
  /** العلف: كيلو أو أكياس. */
  unit: 'kg' | 'bag';
  /** الأدوية في «له»: مبلغ، أو يدخل المخزن بمادّة وكمية وسعر. */
  mode: 'amount' | 'store';
  /** عدد الأفراخ، أو كمية العلف (كيلو أو أكياس)، أو كمية الدواء بوحدة مادّته. */
  qty: string;
  /** البيض بلا قاعات. */
  cartons: string;
  trays: string;
  /** البيض لكلّ وجبة (المفتاح معرّف الوجبة). */
  halls: Readonly<Record<string, HallInput>>;
  price: string;
  /** مبلغ الأدوية بلا مخزن. */
  amount: string;
  item: string;
  /** العلف في «له»: يدخل المخزن. */
  store: boolean;
  warehouse: string;
  rate: string;
  note: string;
}

export type LineField = 'day' | 'qty' | 'eggs' | 'halls' | 'price' | 'amount' | 'item' | 'warehouse' | 'rate';

export interface LineCheck {
  line: NewLine | null;
  errors: Partial<Record<LineField, string>>;
  /** المبلغ بمرآة الخادم بالوحدة الصغرى، أو null (الباقي، أو خانة ناقصة). */
  amount: bigint | null;
  /** سطر «لنا» بلا سعر: يُسعَّر لاحقاً. */
  pending: boolean;
  qty: bigint | null;
  qtyUnit: QtyUnit | null;
  price: bigint | null;
}

/**
 * لماذا لا تدخل المادّة المخزن من سطر الحساب (store_ok كاذب، 0044): العلف بوحدة غير الكيلو (store_unit_kg)، وإلّا تتابع تاريخ الانتهاء ولا خانة له في
 * السطر (store_expiry_tracked) — للعلف والأدوية معاً (UIF-6)؛ والبديل بحسب القسم: «أطفئ «يدخل المخزن»» للعلف، و«مبلغ» للأدوية.
 */
export function storeRefusal(section: Section, item: { name: string; baseUnit: string }): string {
  if (section === 'feed' && item.baseUnit !== 'kg') return t('acs.line.item.not_kg', '«{item}» تُستلم بوحدة غير الكيلو؛ سجّل شراءها من ملفّ المادّة، أو أطفئ «يدخل المخزن».', { item: item.name });
  return section === 'feed'
    ? t('acs.line.item.expiry.feed', '«{item}» تتابع تاريخ الانتهاء؛ سجّل شراءها من ملفّ المادّة لتكتب تاريخ انتهائها، أو أطفئ «يدخل المخزن».', { item: item.name })
    : t('acs.line.item.expiry.medicine', '«{item}» تتابع تاريخ الانتهاء؛ سجّل شراءها من ملفّ المادّة لتكتب تاريخ انتهائها، أو اكتب السطر «مبلغ».', { item: item.name });
}

/** «له» افتراضاً للعلف والأدوية (الشراء)، و«لنا» لما لا يكون إلّا بيعاً؛ والتاريخ يوم الخادم (null) ما لم يُكتب. */
export function blankLine(section: Section): LineForm {
  const directions = sectionDirections(section);
  return {
    day: null,
    direction: directions.includes(-1) ? -1 : 1,
    unit: 'kg',
    mode: 'store',
    qty: '',
    cartons: '',
    trays: '',
    halls: {},
    price: '',
    amount: '',
    item: '',
    store: true,
    warehouse: '',
    rate: '',
    note: '',
  };
}

/** يدخل المخزن: «له» في العلف بمفتاحه، وفي الأدوية بوضع «يدخل المخزن». */
export const storeOf = (section: Section, form: Pick<LineForm, 'direction' | 'store' | 'mode'>): boolean =>
  storeAllowed(section, form.direction) && (section === 'feed' ? form.store : form.mode === 'store');

/** المخزن المختار، أو الوحيد تلقائيّاً. */
export const warehouseOf = (form: Pick<LineForm, 'warehouse'>, options: Pick<FormOptions, 'warehouses'> | null): string =>
  form.warehouse || (options?.warehouses.length === 1 ? (options.warehouses[0]?.id ?? '') : '');

/**
 * يقرأ النافذة كما يقرؤها الخادم (عقد 0044 «د» ٢): يرجّع السطر المرسل، أو أخطاء كلّ خانة؛ والمبلغ بالمرآة. options غائبة (لم تُقرأ بعد) لا تمنع
 * القراءة إلّا للقاعات والمادّة والمخزن، والإرسال ينتظرها. today يوم الخادم (التاريخ الفارغ هو، والحكم به: اليوم أو قبله لحدّ 7 أيام)؛ وdue: الورقة من
 * نسخة الجهاز تنتظر قراءتها (copiedForm)، فالتاريخ بصيغته وحدها.
 */
export function checkLine(section: Section, currency: Currency, party: string, form: LineForm, options: FormOptions | null, today: Day, due = false): LineCheck {
  const errors: Partial<Record<LineField, string>> = {};
  const day = postingDay(form.day ?? fmtDay(today), today, !due);
  if (day.error) errors.day = day.error;
  const store = storeOf(section, form);
  const amountMode = section === 'medicine' && !store;
  let qty: bigint | null = null;
  let qtyUnit: QtyUnit | null = null;
  let halls: { flock: string; eggs: number }[] | null = null;
  if (hasHalls(section)) {
    qtyUnit = 'egg';
    if (options && options.flocks.length > 0) {
      halls = [];
      let total = 0n;
      let bad = false;
      for (const flock of options.flocks) {
        const input = form.halls[flock.flockId];
        if (input === undefined) continue;
        const cartons = readWhole(input.cartons);
        const trays = readWhole(input.trays);
        if (cartons === null || trays === null) {
          bad = true;
          continue;
        }
        const eggs = eggsFrom(cartons, trays);
        if (eggs > 0n) {
          halls.push({ flock: flock.flockId, eggs: Number(eggs) });
          total += eggs;
        }
      }
      if (bad) errors.halls = t('acs.line.halls.bad', 'اكتب كراتين كلّ قاعة وطبقاتها أعداداً صحيحة.');
      else if (total === 0n) errors.halls = t('acs.line.halls.required', 'اختر القاعة التي خرج منها البيض، وكراتين كلّ قاعة.');
      else qty = total * 1000n;
    } else {
      const cartons = readWhole(form.cartons);
      const trays = readWhole(form.trays);
      const eggs = cartons === null || trays === null ? null : eggsFrom(cartons, trays);
      if (eggs === null) errors.eggs = t('acs.line.eggs.bad', 'اكتب الكراتين والطبقات أعداداً صحيحة.');
      else if (eggs === 0n) errors.eggs = t('acs.line.eggs.required', 'اكتب عدد البيض: كراتين أو طبقات.');
      else qty = eggs * 1000n;
    }
  } else if (section === 'chicks') {
    qtyUnit = 'chick';
    qty = readQty(form.qty, 0);
    if (qty === null) errors.qty = t('acs.line.chicks.required', 'اكتب عدد الأفراخ عدداً صحيحاً أكبر من صفر.');
  } else if (section === 'feed') {
    qtyUnit = form.unit;
    qty = readQty(form.qty, form.unit === 'bag' ? 0 : 3);
    if (qty === null) errors.qty = form.unit === 'bag' ? t('acs.line.bags.required', 'اكتب عدد الأكياس عدداً صحيحاً أكبر من صفر.') : t('acs.line.kg.required', 'اكتب الكمية بالكيلو أكبر من صفر، حتى ثلاث مراتب.');
  } else if (store) {
    qtyUnit = 'base';
    qty = readQty(form.qty, 3);
    if (qty === null) errors.qty = t('acs.line.base.required', 'اكتب الكمية أكبر من صفر، حتى ثلاث مراتب.');
  }
  const needsItem = section === 'feed' || store;
  const item = needsItem ? (options?.items.find((option) => option.id === form.item) ?? null) : null;
  if (needsItem && !item) errors.item = t('acs.line.item.required', 'اختر المادّة.');
  if (store && item && !item.storeOk) errors.item = storeRefusal(section, item);
  let price: bigint | null = null;
  let amount: bigint | null = null;
  let pending = false;
  if (amountMode) {
    amount = readAmount(form.amount, currency);
    if (amount === null) errors.amount = currency === 'IQD' ? t('acs.line.amount.iqd', 'اكتب مبلغاً أكبر من صفر بالدينار الصحيح.') : t('acs.line.amount.usd', 'اكتب مبلغاً أكبر من صفر بالدولار، حتى مرتبتين.');
  } else if (blank(form.price)) {
    if (form.direction === 1) pending = true;
    else errors.price = t('acs.line.price.required', 'اكتب السعر: ما يُشترى لا يبقى بلا سعر.');
  } else {
    price = readPrice(form.price, currency);
    if (price === null) errors.price = currency === 'IQD' ? t('acs.line.price.iqd', 'اكتب السعر أكبر من صفر بالدينار، حتى مرتبتين.') : t('acs.line.price.usd', 'اكتب السعر أكبر من صفر بالدولار، حتى أربع مراتب.');
  }
  if (price !== null && qty !== null && qtyUnit !== null) {
    amount = lineAmount(qty, price, divisorOf(section), currency);
    if (amount === 0n) errors.price = t('acs.line.zero', 'المبلغ صفر بعد التقريب؛ راجع العدد والسعر.');
  }
  let rate: bigint | null = null;
  if (currency === 'USD' && !blank(form.rate)) {
    rate = readRate(form.rate);
    if (rate === null) errors.rate = t('acs.line.rate.bad', 'اكتب سعر الصرف (دينار للدولار) أكبر من صفر، حتى مرتبتين.');
  } else if (currency === 'USD' && store) errors.rate = t('acs.line.rate.required', 'سعر الصرف مطلوب لما يدخل المخزن بالدولار.');
  const warehouse = store ? warehouseOf(form, options) : '';
  if (store && options && !warehouse) errors.warehouse = options.warehouses.length ? t('acs.line.store.pick', 'اختر المخزن.') : t('acs.line.store.none', 'لا مخزن يستلم في هذا القسم؛ أطفئ «يدخل المخزن» أو أضف مخزناً.');
  if (store && price !== null && qtyUnit !== null && !errors.rate) {
    const unitPrice = stockUnitPrice(price, qtyUnit, currency, rate);
    if (!unitPrice.ok && unitPrice.reason === 'bag_price_split') errors.price = t('acs.line.bag_split', 'سعر الكيس يُقسم على 50 كيلو للمخزن بمرتبتين؛ اكتبه بحيث يُقسم، أو بالكيلو.');
  }
  const ready = options !== null || !(hasHalls(section) || needsItem || store);
  if (Object.keys(errors).length || !day.day || !ready || (qtyUnit !== null && qty === null) || (!pending && amount === null)) {
    return { line: null, errors, amount: errors.price ? null : amount, pending, qty, qtyUnit, price };
  }
  const note = form.note.trim();
  return {
    line: {
      party,
      section,
      direction: form.direction,
      onDate: day.day,
      qty,
      qtyUnit,
      price,
      amount: amountMode ? amount : null,
      currency,
      rate,
      item: item?.id ?? null,
      store,
      warehouse: store ? warehouse : null,
      halls,
      note: note === '' ? null : note,
    },
    errors,
    amount,
    pending,
    qty,
    qtyUnit,
    price,
  };
}

/**
 * كلفة ما يدخل المخزن بالدينار لسطر بالدولار (DB-W3): كمية المخزن × سعر وحدته بالدينار (round(السعر × سعر الصرف, 2))، مقرّبةً إلى دينار كما يكتبها
 * record_purchase؛ قد تختلف عن «بالدينار» بدنانير قليلة لتقريبين، فتُقال وحدها. null لما لا يدخل المخزن أو للدينار (الكلفة = المبلغ بالضبط).
 */
export function storeCostText(line: NewLine): string | null {
  if (!line.store || line.currency !== 'USD' || line.price === null || line.qty === null || line.qtyUnit === null) return null;
  const unit = stockUnitPrice(line.price, line.qtyUnit, line.currency, line.rate);
  if (!unit.ok) return null;
  const per = perUnitText(line.qtyUnit === 'bag' || line.qtyUnit === 'kg' ? 'kg' : 'base');
  return t('acs.line.store.cost', 'يدخل المخزن بكلفة {value} دينار ({unit} دينار {per}).', { value: moneyIn(stockValue(line.qty, line.qtyUnit, unit.fils), 'IQD'), unit: moneyIn(unit.fils, 'IQD'), per });
}

/** جملة السطر للمعاينة والطلب المحفوظ: «لنا لـ«فلان» في «الأفراخ» يوم 05/12/2026: 1,000 فرخ × 750 دينار للفرخ = 750,000 دينار». */
export function lineSummary(sheet: Pick<AccountSheet, 'party' | 'currency'> & { section: { code: Section } }, line: NewLine, check: Pick<LineCheck, 'amount' | 'pending'>, baseUnit: string | null): string {
  const head = t('acs.line.summary.head', '{side} «{party}» في «{section}» يوم {day}', { side: directionLabel(line.direction), party: sheet.party.name, section: sectionLabel(line.section), day: fmtDay(line.onDate) });
  const qty = line.qty !== null && line.qtyUnit !== null ? qtyText(line.qty, line.qtyUnit, baseUnit) : null;
  const body =
    check.pending && qty !== null
      ? t('acs.line.summary.pending', '{qty} — باقٍ يُسعَّر لاحقاً', { qty })
      : qty !== null && line.price !== null && line.qtyUnit !== null && check.amount !== null
        ? t('acs.line.summary.priced', '{qty} × {price} = {amount} {currency}', { qty, price: priceText(line.price, priceUnitOf(line.section, line.qtyUnit), line.currency), amount: moneyIn(check.amount, line.currency), currency: currencyLabel(line.currency) })
        : check.amount !== null
          ? t('acs.line.summary.amount', '{amount} {currency}', { amount: moneyIn(check.amount, line.currency), currency: currencyLabel(line.currency) })
          : '';
  return t('acs.line.summary', '{head}: {body}.', { head, body });
}

const SECTION_HINT: Readonly<Record<Section, () => string>> = {
  chicks: () => t('acs.line.hint.chicks', 'الأفراخ عدداً، والسعر للفرخ.'),
  hatching_eggs: () => t('acs.line.hint.hatching', 'البيض كراتين وطبقات (الكارتون 360 بيضة والطبقة 30)، والسعر للبيضة.'),
  table_eggs: () => t('acs.line.hint.table', 'البيض كراتين وطبقات (الكارتون 360 بيضة والطبقة 30)، والسعر للكارتون.'),
  feed: () => t('acs.line.hint.feed', 'المادّة وكميتها بالكيلو أو بالأكياس (الكيس 50 كيلو)، والسعر للكيلو أو للكيس.'),
  medicine: () => t('acs.line.hint.medicine', 'مبلغ، أو مادّة تدخل المخزن بكميتها وسعر الوحدة.'),
};

export function LineDialog({ sheet, reload, onClose, onSaved }: { sheet: AccountSheet; reload: () => Promise<AccountSheet>; onClose: (reread?: boolean) => void; onSaved: () => void }) {
  const id = useId();
  const navigate = useNavigate();
  const location = useLocation();
  const [leaving, setLeaving] = useState(false);
  const section = sheet.section.code;
  const currency = sheet.currency;
  const write = useWrite(`line:${sheet.party.id}:${section}`);
  const [form, setForm] = useState<LineForm>(() => blankLine(section));
  const [shown, setShown] = useState<Partial<Record<LineField, string>>>({});
  // الورقة من نسخة الجهاز: يومها من الخادم قبل الحفظ (copiedForm، قرار المالك 2026-12-09).
  const copied = useCopiedForm<AccountSheet>();
  const today = (copied.pick(sheet) ?? sheet).today;
  const on = postingDay(form.day ?? fmtDay(today), today, !copied.due).day ?? today;
  const load = useCallback(() => loadFormOptions(section, on), [section, on]);
  const options = useLoad(load, `${section}|${on}`);
  const check = checkLine(section, currency, sheet.party.id, form, options.data, today, copied.due);
  const set = (patch: Partial<LineForm>) => setForm((before) => ({ ...before, ...patch }));
  const setHall = (flockId: string, patch: Partial<HallInput>) => setForm((before) => ({ ...before, halls: { ...before.halls, [flockId]: { cartons: '', trays: '', ...before.halls[flockId], ...patch } } }));
  const dirty = JSON.stringify(form) !== JSON.stringify(blankLine(section));
  const working = write.busy || copied.checking;
  const store = storeOf(section, form);
  const item = options.data?.items.find((option) => option.id === form.item) ?? null;
  const formId = `${id}-form`;
  const title = t('acs.line.title', 'سطر جديد — {section}', { section: sectionLabel(section) });
  // ما كُتب يبقى «لم يُحفظ» أثناء سؤال «أضف مادّة» (النافذة مستبدلة بالسؤال، UIF-3).
  useDirtyForm(leaving && dirty);
  // بعد رفضٍ أو نتيجة مجهولة يُطلب قراءة الورقة عند الإغلاق (UIF-4).
  const close = () => onClose(write.failure !== null);
  // «أضف مادّة» في المخزن ثمّ الرجوع إلى هذه الورقة (?add=&back=، UIF-3): العلف مادّة للمعمل، والأدوية دواء.
  const addItem = () => navigate(`/inventory?${new URLSearchParams({ add: section === 'feed' ? 'raw' : 'medicine', back: `${location.pathname}${location.search}` }).toString()}`);

  const done = (saved: boolean) => {
    if (saved) toast({ tone: 'success', title: t('acs.line.saved', 'حُفظ السطر') });
    onSaved();
  };
  const send = async (pending: Parameters<typeof write.run>[0]) => {
    const outcome = await write.run(pending);
    if (outcome.kind === 'done') done(true);
    else if (outcome.kind === 'recorded') {
      toast({ tone: 'warning', title: t('attempt.recorded', 'سُجّلت العملية من محاولة سابقة'), detail: t('attempt.recorded.detail', 'حُدّثت القوائم؛ راجع الكشف قبل أي تسجيل آخر.') });
      done(false);
    }
  };
  /** التاريخ الذي سيُرسل بيوم مصدر (أو خطؤه): ما تقارنه القراءة قبل الحفظ. */
  const carried = (source: AccountSheet, due: boolean): string => {
    const day = postingDay(form.day ?? fmtDay(source.today), source.today, !due);
    return day.day ?? day.error ?? '';
  };
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (working) return;
    setShown(check.errors);
    if (!check.line) return;
    const summary = lineSummary(sheet, check.line, check, item?.baseUnit ?? null);
    const pending = { v: 1, fn: 'record_account_line', args: lineArgs(write.ids.clientRef, { id: write.ids.id, receiptId: write.ids.receiptId, receiptLineId: write.ids.receiptLineId }, check.line), summary } as const;
    // من نسخة الجهاز: الورقة من الخادم أوّلاً، ولا يُرسل إن تغيّر التاريخ (والخانة بخطئها من يوم الخادم)؛ وبلا نسخة فوراً.
    copied.gate(reload, sheet, carried, () => void send(pending), (fresh) => setShown(checkLine(section, currency, sheet.party.id, form, options.data, fresh.today).errors));
  };

  if (write.frozen) {
    const frozen = write.frozen;
    return <FrozenWriteDialog title={title} pending={frozen} busy={write.busy} failure={write.failure} onRetry={() => void send(frozen)} onClose={() => onClose(true)} />;
  }
  if (leaving) {
    return (
      <ConfirmDialog
        open
        tone="primary"
        title={t('acs.line.leave.title', 'تترك السطر الذي كتبته؟')}
        consequence={t('acs.line.leave.detail', 'ما كتبته في «سطر جديد» لا يُحفظ. تُفتح «أضف مادّة» في المخزن، وبعد حفظ المادّة تعود إلى ورقة «{party}» لتكتب السطر من جديد.', { party: sheet.party.name })}
        confirmLabel={t('acs.line.leave.confirm', 'اترك السطر وأضف المادّة')}
        cancelLabel={t('acs.line.leave.cancel', 'ابقَ في السطر')}
        action="acs-line-leave"
        onConfirm={addItem}
        onCancel={() => setLeaving(false)}
      />
    );
  }
  const error = (field: LineField) => shown[field] ?? null;
  const directions = sectionDirections(section);
  const unit = check.qtyUnit ?? (section === 'feed' ? form.unit : section === 'chicks' ? 'chick' : hasHalls(section) ? 'egg' : 'base');
  const preview = check.line ? lineSummary(sheet, check.line, check, item?.baseUnit ?? null) : null;
  const storeCost = check.line ? storeCostText(check.line) : null;
  return (
    <Dialog
      open
      onClose={close}
      title={title}
      dirty={dirty}
      locked={working}
      size="wide"
      footer={
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button variant="secondary" onClick={close} disabled={working}>
            {t('confirm.cancel', 'لا، تراجع')}
          </Button>
          <Button type="submit" form={formId} busy={working} disabled={!options.data} data-action="acs-line-save">
            {t('org.save', 'احفظ')}
          </Button>
        </div>
      }
    >
      <form id={formId} className="flex flex-col gap-4" onSubmit={submit} noValidate>
        <p className="text-sm text-ink-muted">{SECTION_HINT[section]()}</p>
        <div className="grid gap-4 sm:grid-cols-2">
          <DayField id={`${id}-day`} label={t('acs.line.day', 'التاريخ')} value={form.day ?? fmtDay(today)} onChange={(day) => set({ day })} error={error('day')} hint={t('payment.day.hint', 'اليوم أو قبله حتى 7 أيام.')} />
          {directions.length > 1 ? (
            <Choice label={t('acs.line.side', 'الجهة')} options={directions.map((value) => ({ value: value === 1 ? 'ours' : 'theirs', label: directionLabel(value) }))} value={form.direction === 1 ? 'ours' : 'theirs'} onChange={(value) => set({ direction: value === 'ours' ? 1 : -1 })} />
          ) : null}
        </div>
        {section === 'medicine' && form.direction === -1 ? (
          <Choice
            label={t('acs.line.mode', 'نوع السطر')}
            options={[
              { value: 'store', label: t('acs.line.mode.store', 'يدخل المخزن') },
              { value: 'amount', label: t('acs.line.mode.amount', 'مبلغ') },
            ]}
            value={form.mode}
            onChange={(mode) => set({ mode })}
          />
        ) : null}
        {section === 'feed' || store ? (
          options.error ? null : (
            <Field id={`${id}-item`} label={t('acs.line.item', 'المادّة')} error={error('item')} hint={t('acs.line.item.hint.back', 'مادّة غير موجودة؟ أضفها من «المخزن»، وبعد حفظها تعود إلى هذه الورقة.')}>
              <select id={`${id}-item`} className="input" value={form.item} onChange={(event) => set({ item: event.target.value })} data-action="acs-line-item">
                <option value="">{t('acs.line.item.none', 'اختر المادّة')}</option>
                {(options.data?.items ?? []).map((option) => (
                  <option key={option.id} value={option.id}>
                    {option.name}
                  </option>
                ))}
              </select>
            </Field>
          )
        ) : null}
        {section === 'feed' || store ? (
          <Button variant="ghost" size="sm" className="self-start" onClick={() => (dirty ? setLeaving(true) : addItem())} disabled={working} data-action="acs-line-add-item">
            {t('acs.line.item.add', 'أضف مادّة من «المخزن»')}
          </Button>
        ) : null}
        {hasHalls(section) ? (
          options.error ? null : !options.data ? (
            <Loading />
          ) : options.data.flocks.length > 0 ? (
            <fieldset className="flex flex-col gap-3" data-action="acs-line-halls">
              <legend className="mb-1.5 font-medium">{t('acs.line.halls', 'القاعات التي خرج منها البيض')}</legend>
              <div className="grid gap-3 sm:grid-cols-2">
                {options.data.flocks.map((flock) => {
                  const input = form.halls[flock.flockId] ?? { cartons: '', trays: '' };
                  return (
                    <div key={flock.flockId} className="card flex flex-col gap-2 p-3" data-action="acs-line-hall" data-flock={flock.flockId}>
                      <p className="font-semibold">{t('acs.line.hall.name', '{hall} — {site}', { hall: flock.hallName, site: flock.siteName })}</p>
                      <p className="text-sm text-ink-muted">{t('acs.line.hall.balance', 'الرصيد الآن: {eggs}', { eggs: eggsPhrase(flock.eggsBalance) })}</p>
                      <div className="grid grid-cols-2 gap-2">
                        <NumberField id={`${id}-c-${flock.flockId}`} label={t('acs.line.cartons', 'كراتين')} value={input.cartons} onChange={(cartons) => setHall(flock.flockId, { cartons })} integer />
                        <NumberField id={`${id}-t-${flock.flockId}`} label={t('acs.line.trays', 'طبقات')} value={input.trays} onChange={(trays) => setHall(flock.flockId, { trays })} integer />
                      </div>
                    </div>
                  );
                })}
              </div>
              {error('halls') ? (
                <p role="alert" className="text-sm text-danger-700 dark:text-danger-300">
                  {error('halls')}
                </p>
              ) : null}
              {check.qty !== null ? <p className="text-sm font-medium" data-action="acs-line-halls-total">{t('acs.line.halls.total', 'المجموع: {eggs}', { eggs: qtyText(check.qty, 'egg', null) })}</p> : null}
            </fieldset>
          ) : (
            <div className="grid grid-cols-2 gap-4">
              <NumberField id={`${id}-cartons`} label={t('acs.line.cartons', 'كراتين')} value={form.cartons} onChange={(cartons) => set({ cartons })} error={error('eggs')} integer />
              <NumberField id={`${id}-trays`} label={t('acs.line.trays', 'طبقات')} value={form.trays} onChange={(trays) => set({ trays })} integer />
            </div>
          )
        ) : null}
        <div className="grid gap-4 sm:grid-cols-2">
          {section === 'feed' ? (
            <Choice
              label={t('acs.line.unit', 'الوحدة')}
              options={[
                { value: 'kg', label: t('acs.line.unit.kg', 'كيلو') },
                { value: 'bag', label: t('acs.line.unit.bag', 'أكياس') },
              ]}
              value={form.unit}
              onChange={(unitValue) => set({ unit: unitValue })}
            />
          ) : null}
          {section === 'chicks' || section === 'feed' || (section === 'medicine' && store) ? (
            <NumberField
              id={`${id}-qty`}
              label={
                section === 'chicks'
                  ? t('acs.line.qty.chicks', 'عدد الأفراخ')
                  : section === 'feed'
                    ? form.unit === 'bag'
                      ? t('acs.line.qty.bags', 'عدد الأكياس')
                      : t('acs.line.qty.kg', 'الكمية (كيلو)')
                    : t('acs.line.qty.base', 'الكمية')
              }
              value={form.qty}
              onChange={(qty) => set({ qty })}
              error={error('qty')}
              integer={section === 'chicks' || (section === 'feed' && form.unit === 'bag')}
            />
          ) : null}
          {section === 'medicine' && !store ? (
            <NumberField id={`${id}-amount`} label={t('acs.line.amount', 'المبلغ ({currency})', { currency: currencyLabel(currency) })} value={form.amount} onChange={(amount) => set({ amount })} error={error('amount')} />
          ) : (
            <NumberField
              id={`${id}-price`}
              label={priceLabel(priceUnitOf(section, unit), currency)}
              value={form.price}
              onChange={(price) => set({ price })}
              error={error('price')}
              hint={form.direction === 1 ? t('acs.line.price.later', 'فارغاً: باقٍ يُسعَّر لاحقاً.') : null}
            />
          )}
          {currency === 'USD' ? (
            <NumberField
              id={`${id}-rate`}
              label={store ? t('acs.line.rate.store', 'سعر الصرف (دينار للدولار)') : t('acs.line.rate', 'سعر الصرف (دينار للدولار، اختياري)')}
              value={form.rate}
              onChange={(rate) => set({ rate })}
              error={error('rate')}
            />
          ) : null}
        </div>
        {section === 'feed' && form.direction === -1 ? (
          <Switch id={`${id}-store`} label={t('acs.line.store', 'يدخل المخزن')} description={t('acs.line.store.hint', 'يُسجَّل استلاماً في المخزن بالسعر نفسه، ويظهر في رصيد المادّة.')} checked={form.store} onChange={(checked) => set({ store: checked })} />
        ) : null}
        {store && options.data ? (
          options.data.warehouses.length === 1 ? (
            <p className="text-sm text-ink-muted" data-action="acs-line-warehouse-auto">
              {t('acs.line.store.auto', 'إلى مخزن «{store}».', { store: options.data.warehouses[0]?.name ?? '' })}
            </p>
          ) : (
            <Field id={`${id}-warehouse`} label={t('acs.line.warehouse', 'المخزن')} error={error('warehouse')}>
              <select id={`${id}-warehouse`} className="input" value={form.warehouse} onChange={(event) => set({ warehouse: event.target.value })} data-action="acs-line-warehouse">
                <option value="">{t('acs.line.store.pick.none', 'اختر المخزن')}</option>
                {options.data.warehouses.map((option) => (
                  <option key={option.id} value={option.id}>
                    {option.name}
                  </option>
                ))}
              </select>
            </Field>
          )
        ) : null}
        <Field id={`${id}-note`} label={t('acs.line.note', 'الملاحظة (اختيارية)')}>
          <input id={`${id}-note`} className="input" maxLength={500} value={form.note} onChange={(event) => set({ note: event.target.value })} />
        </Field>
        {options.error ? <LoadFailed what={t('acs.line.options', 'خيارات السطر')} error={options.error} onRetry={options.retry} /> : null}
        {preview ? (
          <Notice tone="info" title={t('acs.line.preview', 'المعاينة')}>
            <span data-action="acs-line-preview">{preview}</span>
            {storeCost ? (
              <span className="block" data-action="acs-line-store-cost">
                {storeCost}
              </span>
            ) : null}
          </Notice>
        ) : null}
        <CopyNoteView note={copied.note} />
        <Failure error={write.failure} />
      </form>
    </Dialog>
  );
}
