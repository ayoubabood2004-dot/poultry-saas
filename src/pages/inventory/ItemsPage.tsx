import { Plus, X } from 'lucide-react';
import { useCallback, useDeferredValue, useId, useState, type FormEvent } from 'react';
import { flushSync } from 'react-dom';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { PageHeader } from '../../components/PageHeader';
import { Button, IconButton } from '../../components/ui/Button';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { DataTable, Num, type Column, type TableExport } from '../../components/ui/DataTable';
import { Dialog } from '../../components/ui/Dialog';
import { Field } from '../../components/ui/Field';
import { LoadFailed } from '../../components/ui/LoadFailed';
import { Notice } from '../../components/ui/Notice';
import { Segmented } from '../../components/ui/Segmented';
import { Switch } from '../../components/ui/Switch';
import { toast } from '../../components/ui/Toast';
import { decimalText, toScale } from '../../domain/decimal';
import { normalizeCode } from '../../domain/normalize';
import { can } from '../../domain/permissions';
import { BASE_UNITS, COUNTED_KINDS, dimensionOf, ITEM_KINDS, itemProblems, type ItemKind, type ItemProblem } from '../../domain/stores';
import { parseDensity, parseFactor, parseQty, type BaseUnit } from '../../domain/units';
import { describeError, NotConnectedError, ZeroRowsError } from '../../lib/errors';
import { noSubmit } from '../../lib/formKeys';
import { columnDecimals, fmtInt, fmtQtyCell, fmtScaledCell } from '../../lib/format';
import { t } from '../../lib/i18n';
import * as inventory from '../../lib/repo/inventory';
import type { ItemCursor, ItemFields, ItemRow, ItemTwin, ItemUnitRow, OrgSetup, PackTypeRow } from '../../lib/repo/inventory';
import { useSession } from '../../lib/session';
import { activeTwins, baseUnitLabel, buyPath, categoryNamedLikeItem, itemKindLabel, itemKindOption } from '../../lib/storeLabels';
import { useLoad } from '../../lib/useLoad';

// المواد (خطّة المرحلة 1 WP2، FOUNDATION ٢٦٨–٢٧٣ و٨١٢–٨١٣): جدول بالبحث بالاسم (searchable) والرمز (normalizeCode)، وصفحات
// بالمعرّف، و«N من المجموع» من القاعدة. النموذج: النوع ووحدة الأساس والكثافة وكتلة القطعة والانتهاء والخطوة والحدّ الأدنى
// والباركود والرموز الإضافية (تنضاف وتنشال من هنا بس، ماكو «اربط رمزاً بمادّة»). قبل الحفظ التوائم: نفس الاسم تنبيه يمرّ
// بالتأكيد، ونفس الرمز رفض (الرمز يدلّ على مادّة واحدة). ووحدات التعبئة من أحجام الإعدادات أو مخصّصة، بافتراضي واحد.
// والمادّة الجديدة بالتدفّق نفسه لنافذة «مادّة جديدة» في المخزن (الملاحظة #21، كلمة المالك 2026-11-04): التوأم الفعّال يقترح
// «سجّل شراءً جديداً لـ«س»» أوّلاً و«احفظ مادّة أخرى بالاسم نفسه» ثانياً، والنوع بأمثلة، والتصنيف قسم لا اسم مادّة.
// ونافذة «عدّل» بالرابط (مراجعة المعمل v2، الجولة السادسة، ب٦١): ?edit=<المادّة> يفتحها لتلك المادّة لمن يعدّل المواد — رابط «اكتب الكثافة»
// من بطاقة الخلطة وزرّ «عدّل المادّة» في بطاقة المادّة، فهنا وحدها تُكتب الكثافة — و?back= يرجع بعد الحفظ إلى بطاقة الخلطة بنسختها.

/**
 * مسار الرجوع بعد حفظ نافذة «عدّل» المفتوحة بالرابط (ب٦١): بطاقة خلطة في المعمل بنسختها وحدها (/mill/recipe/<المعرّف> وبعدها
 * ?version=<المعرّف> اختياراً)، وغيره null: لا تنقّل برابط مصنوع إلى مسار آخر أو إلى خارج التطبيق.
 */
export function recipeBack(value: string | null): string | null {
  // وملفّ المادّة نفسه (0017): «عدّل المادّة» من الملفّ يرجع إليه بعد الحفظ، ومعه طريق رجوعه إن كان (?back= واحد مرمَّز: الملفّ المفتوح من
  // «الرصيد اليومي» كان يعود بعد التعديل بلا طريقه فيصير رجوعه إلى البطاقات، مراجعة 0022 R7). الطريق الداخلي يفحصه الملفّ نفسه بـbackTarget
  // حين يستعمله (وما لا يقبله يصير «/inventory»)، وهنا شكله وحده: استيراد backTarget هنا يفصل BackButton حزمةً مثبّتة جديدة.
  return value !== null &&
    (/^\/mill\/recipe\/[\w-]+(?:\?version=[\w-]+)?$/u.test(value) || /^\/inventory\/items\/[\w-]+(?:\?back=%2F[\w\-%.]+)?$/u.test(value))
    ? value
    : null;
}

const PROBLEM_TEXT: Record<ItemProblem, () => string> = {
  name: () => t('constraint.items_name_check', 'اسم المادّة مطلوب، ولا يزيد على 120 حرفاً.'),
  name_norm: () => t('constraint.items_name_norm_check', 'اكتب اسماً بحروف؛ التطويل والتشكيل وحدهما لا يكفيان للبحث.'),
  count_kind: () => t('constraint.items_count_kinds_check', 'بيض التفقيس والأفراخ وبيض المائدة تُعدّ بالقطعة دائماً.'),
  density: () => t('constraint.items_density_check', 'الكثافة أكبر من صفر، بأربع مراتب عشرية كحدّ أقصى.'),
  density_unit: () => t('constraint.items_density_unit_check', 'الكثافة للمادّة السائلة (باللتر) فقط.'),
  piece_mass: () => t('constraint.items_piece_mass_check', 'كتلة القطعة أكبر من صفر، بثلاث مراتب عشرية كحدّ أقصى.'),
  piece_mass_unit: () => t('constraint.items_piece_mass_unit_check', 'كتلة القطعة للمادّة المعدودة (بالقطعة) فقط.'),
  step: () => t('constraint.items_scale_step_check', 'خطوة العدّاد أكبر من صفر، بثلاث مراتب عشرية كحدّ أقصى.'),
  min_qty: () => t('constraint.items_min_qty_check', 'الحدّ الأدنى صفر أو أكثر، بثلاث مراتب عشرية كحدّ أقصى.'),
  pieces_whole: () => t('constraint.items_pieces_whole_check', 'المادّة المعدودة خطوتها وحدّها الأدنى أعداد صحيحة.'),
};

/** نصّ رقم من القاعدة للحقل (بلا فواصل: الحقل يكتبه المستخدم ويقرأه parseQty). */
const fieldText = (value: bigint | null, scale: number) => (value === null ? '' : decimalText(value, scale).replace(/\.?0+$/, ''));

export interface ItemFormState {
  name: string;
  kind: ItemKind;
  baseUnit: BaseUnit;
  categoryId: string;
  density: string;
  pieceMass: string;
  tracksExpiry: boolean;
  step: string;
  minQty: string;
  barcode: string;
  altCodes: string[];
  /** اسم وحدة العدّ للمادّة المعدودة الجديدة («قنينة»): ينحفظ صفّاً في item_units بمعامل 1 وافتراضياً. */
  countName: string;
}

// نسخ صغيرة من stock-shared (countingLabel وcountName): استيراده من هنا يقسمه حزمة محفوظة تستورد stores-admin المستثناة (pwa-guard).
function countingLabel(unit: BaseUnit): string {
  if (unit === 'kg') return t('items.count.kg', 'بالوزن (كيلوغرام)');
  if (unit === 'L') return t('items.count.L', 'بالحجم (لتر)');
  return t('items.count.pc', 'بالعدد');
}

/** اسم وحدة العدّ: وحدة فعّالة بمعامل 1 لمادّة معدودة (مثل countName في stock-shared). */
function countName(item: Pick<ItemRow, 'baseUnit'>, rows: readonly ItemUnitRow[]): string | null {
  return item.baseUnit === 'pc' ? (rows.find((row) => !row.archived && row.factor === 1_000_000n)?.label ?? null) : null;
}

/** اقتراحات اسم وحدة العدّ (كلمة المالك 2026-10-31)، والكتابة الحرّة مسموحة. */
export function countNameSuggestions(): string[] {
  return [t('items.count_name.piece', 'قطعة'), t('items.count_name.bottle', 'قنينة'), t('items.count_name.sachet', 'ظرف'), t('items.count_name.box', 'علبة'), t('items.count_name.bag', 'كيس'), t('items.count_name.dose', 'جرعة'), t('items.count_name.ampoule', 'أمبولة')];
}

/** اسم وحدة العدّ الذي يُحفظ بعد إنشاء المادّة، أو null (بالوزن والحجم، أو فارغ، أو «قطعة» نفسها). */
export function countUnitToCreate(form: Pick<ItemFormState, 'baseUnit' | 'countName'>): string | null {
  const name = form.countName.trim();
  return form.baseUnit === 'pc' && name !== '' && name !== t('unit.pc', 'قطعة') ? name.slice(0, 40) : null;
}

export function formOf(item: ItemRow | null): ItemFormState {
  return {
    name: item?.name ?? '',
    kind: item?.kind ?? 'raw',
    baseUnit: item?.baseUnit ?? 'kg',
    categoryId: item?.categoryId ?? '',
    density: fieldText(item?.density ?? null, 4),
    pieceMass: fieldText(item?.pieceMassKg ?? null, 3),
    tracksExpiry: item?.tracksExpiry ?? false,
    step: item ? fieldText(item.scaleStep, 3) : '0.1',
    minQty: fieldText(item?.minQty ?? null, 3),
    barcode: item?.barcode ?? '',
    altCodes: [...(item?.altCodes ?? [])],
    countName: '',
  };
}

/** الحقول للكتابة، أو أخطاء الحقول بأسمائها (نفس قيود القاعدة، itemProblems). */
export function fieldsOf(form: ItemFormState): { fields: ItemFields; errors: Partial<Record<'name' | 'density' | 'pieceMass' | 'step' | 'minQty' | 'kind', string>> } {
  const density = form.density.trim() ? parseDensity(form.density) : null;
  const pieceMass = form.pieceMass.trim() ? parseQty(form.pieceMass) : null;
  const step = parseQty(form.step);
  const minQty = form.minQty.trim() ? parseQty(form.minQty) : null;
  const errors: ReturnType<typeof fieldsOf>['errors'] = {};
  const numberError = t('items.number.invalid', 'اكتب رقماً صحيحاً بمراتبه المسموحة.');
  if (form.density.trim() && density === null) errors.density = numberError;
  if (form.pieceMass.trim() && pieceMass === null) errors.pieceMass = numberError;
  if (step === null) errors.step = numberError;
  if (form.minQty.trim() && minQty === null) errors.minQty = numberError;
  const at: Record<ItemProblem, keyof typeof errors> = { name: 'name', name_norm: 'name', count_kind: 'kind', density: 'density', density_unit: 'density', piece_mass: 'pieceMass', piece_mass_unit: 'pieceMass', step: 'step', min_qty: 'minQty', pieces_whole: 'step' };
  for (const problem of itemProblems({ name: form.name, kind: form.kind, baseUnit: form.baseUnit, density, pieceMassKg: pieceMass, scaleStep: step ?? 1n, minQty })) {
    errors[at[problem]] ??= PROBLEM_TEXT[problem]();
  }
  return {
    errors,
    fields: {
      name: form.name.trim(),
      category_id: form.categoryId || null,
      kind: form.kind,
      base_unit: form.baseUnit,
      density_kg_per_l: density === null ? null : decimalText(density, 4),
      piece_mass_kg: pieceMass === null ? null : decimalText(pieceMass, 3),
      tracks_expiry: form.tracksExpiry,
      scale_step: decimalText(step ?? 0n, 3),
      min_qty: minQty === null ? null : decimalText(minQty, 3),
      barcode: normalizeCode(form.barcode) || null,
      alt_codes: [...new Set(form.altCodes.map(normalizeCode).filter(Boolean))],
    },
  };
}

/** الحقول المتغيّرة بس (FOUNDATION ٨١٧): التعديل يبعث اللي تغيّر عن النسخة اللي انفتحت. */
export function changedFields(before: ItemFields, after: ItemFields): Partial<ItemFields> {
  const patch: Partial<ItemFields> = {};
  for (const key of Object.keys(after) as (keyof ItemFields)[]) {
    if (JSON.stringify(before[key]) !== JSON.stringify(after[key])) Object.assign(patch, { [key]: after[key] });
  }
  return patch;
}

/** التوائم بعد الاستثناء: الرموز المشتركة ويّا مادّة فعّالة (رفض)، والاسم نفسه (تنبيه). */
export function twinVerdict(twins: readonly ItemTwin[], selfId: string | null): { codes: ItemTwin[]; names: ItemTwin[] } {
  const others = twins.filter((twin) => twin.id !== selfId);
  return { codes: others.filter((twin) => !twin.archived && twin.codes.length > 0), names: others.filter((twin) => twin.sameName) };
}

/**
 * التوائم التي يُسجَّل لها شراء بدل مادّة ثانية (#21، مثل نافذة «مادّة جديدة»): الفعّالة بالاسم نفسه أو برمز مشترك، بلا تكرار،
 * وثلاث على الأكثر. للمادّة الجديدة وحدها: تعديل مادّة قائمة باسم توأمها لا يُحلّ بشراء.
 */
export function buyableTwins(verdict: { codes: readonly ItemTwin[]; names: readonly ItemTwin[] }): ItemTwin[] {
  const out: ItemTwin[] = [];
  for (const twin of activeTwins([...verdict.codes, ...verdict.names])) if (!out.some((other) => other.id === twin.id)) out.push(twin);
  return out.slice(0, 3);
}

/**
 * «سجّل شراءً جديداً لـ«س»» رابطاً إلى ملفّ المادّة الموجودة ونافذة شرائها (buyPath، «المخزن ببساطة» 2026-11-06). نسخة من
 * زرّ BuyLink الأوّل في stock-shared بأصنافه نفسها: استيراده من هنا يقسمه حزمة محفوظة تستورد stores-admin المستثناة (pwa-guard).
 */
function TwinBuyLink({ twin }: { twin: ItemTwin }) {
  return (
    <Link
      to={buyPath(twin.id)}
      className="inline-flex h-11 shrink-0 items-center justify-center gap-2 rounded-full bg-brand-600 px-5 font-semibold text-white shadow-soft hover:bg-brand-700 dark:bg-brand-500 dark:hover:bg-brand-400"
      data-action="buy-item"
    >
      {t('twin.buy', 'سجّل شراءً جديداً لـ«{name}»', { name: twin.name })}
    </Link>
  );
}

/**
 * الحدّ الأدنى عمود لكل وحدة أساس بالصفحة، والوحدة برأسه (قانون الجداول وE23): الكمية بـfmtQtyCell بمراتب ثابتة للعمود، ثلاث
 * للكيلو واللتر وصفر للقطع (القطع أعداد صحيحة، items_pieces_whole_check). عمود واحد لكل الوحدات كان يطلّع «10.0» قطع.
 */
function minColumns(rows: readonly ItemRow[]): Column<ItemRow>[] {
  return BASE_UNITS.filter((unit) => rows.some((row) => row.baseUnit === unit)).map((unit): Column<ItemRow> => ({
    key: `min-${unit}`,
    header: t('items.col.min.unit', 'الحدّ الأدنى ({unit})', { unit: baseUnitLabel(unit) }),
    kind: 'number',
    cell: (item) => (item.baseUnit !== unit ? '' : item.minQty === null ? '—' : <Num>{fmtQtyCell(item.minQty, unit === 'pc' ? 0 : 3)}</Num>),
  }));
}

export function ItemsTable({
  rows,
  categories,
  onOpen,
  exporting,
}: {
  rows: readonly ItemRow[];
  categories: OrgSetup['itemCategories'];
  onOpen?: (item: ItemRow, action: 'edit' | 'units' | 'archive') => void;
  /** التصدير: البحث و«المؤرشفة أيضاً» نطاقاً، وتحميل كلّ صفحات المواد (عقد المرحلة ٢ «ت»: «قائمة الموادّ» كلّها). */
  exporting?: TableExport;
}) {
  const names = new Map(categories.map((category) => [category.id, category.name]));
  const columns: Column<ItemRow>[] = [
    { key: 'name', header: t('items.col.name', 'المادّة'), wrap: true, cell: (item) => (item.archived ? t('items.archived.name', '{name} (مؤرشفة)', { name: item.name }) : item.name) },
    { key: 'kind', header: t('items.col.kind', 'النوع'), cell: (item) => itemKindLabel(item.kind) },
    { key: 'category', header: t('items.col.category', 'التصنيف'), cell: (item) => (item.categoryId ? (names.get(item.categoryId) ?? '—') : '—') },
    { key: 'unit', header: t('items.col.unit', 'تُعدّ'), cell: (item) => countingLabel(item.baseUnit) },
    { key: 'codes', header: t('items.col.codes', 'الرموز'), cell: (item) => (item.barcode || item.altCodes.length ? <bdi dir="ltr">{[item.barcode, ...item.altCodes].filter(Boolean).join(t('list.separator', '، '))}</bdi> : '—') },
    ...minColumns(rows),
  ];
  if (onOpen) {
    columns.unshift({
      key: 'actions',
      header: t('org.col.actions', 'إجراءات'),
      cell: (item) => (
        <div className="flex gap-1.5">
          {item.archived ? null : (
            <>
              <Button size="sm" variant="secondary" onClick={() => onOpen(item, 'edit')} aria-label={t('items.edit.for', 'عدّل {name}', { name: item.name })} data-action="edit-item">
                {t('items.edit', 'عدّل')}
              </Button>
              <Button size="sm" variant="secondary" onClick={() => onOpen(item, 'units')} aria-label={t('items.units.for', 'وحدات {name}', { name: item.name })} data-action="item-units">
                {t('items.units', 'التعبئة')}
              </Button>
            </>
          )}
          <Button size="sm" variant="ghost" onClick={() => onOpen(item, 'archive')} data-action={item.archived ? 'restore-item' : 'archive-item'}>
            {item.archived ? t('org.restore', 'أعِد') : t('org.archive', 'أرشف')}
          </Button>
        </div>
      ),
    });
  }
  return <DataTable caption={t('items.caption', 'المواد')} columns={columns} rows={rows} rowKey={(item) => item.id} empty={t('items.empty', 'لا موادّ بهذا البحث.')} {...exporting} />;
}

export function ItemForm({ form, setForm, categories, errors, id, isNew = false }: { form: ItemFormState; setForm: (form: ItemFormState) => void; categories: OrgSetup['itemCategories']; errors: ReturnType<typeof fieldsOf>['errors']; id: string; isNew?: boolean }) {
  const [code, setCode] = useState('');
  const set = (patch: Partial<ItemFormState>) => setForm({ ...form, ...patch });
  const addCode = () => {
    const normalized = normalizeCode(code);
    if (normalized && !form.altCodes.map(normalizeCode).includes(normalized)) set({ altCodes: [...form.altCodes, normalized] });
    setCode('');
  };
  return (
    <div className="flex flex-col gap-4">
      <Field id={`${id}-name`} label={t('items.name', 'اسم المادّة')} error={errors.name}>
        <input id={`${id}-name`} className="input" maxLength={120} value={form.name} onChange={(event) => set({ name: event.target.value })} data-autofocus />
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field id={`${id}-kind`} label={t('items.kind', 'النوع')} error={errors.kind} hint={t('item_form.kind.hint', 'النوع يحدّد المخزن الذي تُستلم فيه المادّة.')}>
          <select id={`${id}-kind`} className="input" value={form.kind} onChange={(event) => {
            const kind = event.target.value as ItemKind;
            set(COUNTED_KINDS.has(kind) ? { kind, baseUnit: 'pc', step: '1', density: '' } : { kind });
          }} data-action="pick-kind">
            {ITEM_KINDS.map((kind) => (
              <option key={kind} value={kind}>
                {itemKindOption(kind)}
              </option>
            ))}
          </select>
        </Field>
        <div className="flex flex-col gap-2 sm:col-span-2">
          <span className="text-sm font-medium" id={`${id}-unit`}>
            {t('items.base_unit', 'كيف تُعدّ هذه المادّة؟')}
          </span>
          <Segmented<BaseUnit>
            label={t('items.base_unit', 'كيف تُعدّ هذه المادّة؟')}
            options={(COUNTED_KINDS.has(form.kind) ? (['pc'] as const) : BASE_UNITS).map((unit) => ({ value: unit, label: countingLabel(unit) }))}
            value={form.baseUnit}
            onChange={(baseUnit) => set({ baseUnit, density: baseUnit === 'L' ? form.density : '', pieceMass: baseUnit === 'pc' ? form.pieceMass : '', step: baseUnit === 'pc' ? '1' : form.step === '1' ? '0.1' : form.step, countName: baseUnit === 'pc' ? form.countName : '' })}
          />
          <p className="text-sm text-ink-muted">
            {form.baseUnit === 'pc'
              ? t('items.base_unit.hint.pc', 'الرصيد يُحسب بالعدد دائماً.')
              : t('items.base_unit.hint.small', 'الرصيد يُحسب بال{unit} دائماً، ويمكن كتابة الكمية الصغيرة بال{small}.', { unit: form.baseUnit === 'kg' ? t('items.unit.kg_word', 'كيلوغرام') : t('items.unit.L_word', 'لتر'), small: form.baseUnit === 'kg' ? t('unit.g', 'غرام') : t('unit.mL', 'ملل') })}
          </p>
        </div>
        {form.baseUnit === 'pc' && isNew ? (
          <Field id={`${id}-count-name`} label={t('items.count_name', 'ما اسم الوحدة؟')} hint={t('items.count_name.hint', 'مثل قنينة أو ظرف، فتظهر الكمية «12 قنينة». اتركه فارغاً لـ«قطعة».')}>
            <input id={`${id}-count-name`} className="input" maxLength={40} list={`${id}-count-names`} value={form.countName} onChange={(event) => set({ countName: event.target.value })} />
            <datalist id={`${id}-count-names`}>
              {countNameSuggestions().map((name) => (
                <option key={name} value={name} />
              ))}
            </datalist>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {countNameSuggestions().map((name) => (
                <Button key={name} size="sm" variant={form.countName.trim() === name ? 'primary' : 'secondary'} onClick={() => set({ countName: name })} data-action="pick-count-name">
                  {name}
                </Button>
              ))}
            </div>
          </Field>
        ) : null}
        <Field id={`${id}-category`} label={t('items.category', 'التصنيف')} hint={t('item_form.category.hint', 'التصنيف قسم يجمع موادّ متشابهة، مثل «الغذاء» أو «الإضافات».')}>
          <select id={`${id}-category`} className="input" value={form.categoryId} onChange={(event) => set({ categoryId: event.target.value })} data-action="pick-category">
            <option value="">{t('items.category.none', 'دون تصنيف')}</option>
            {categories.filter((category) => !category.archived || category.id === form.categoryId).map((category) => (
              <option key={category.id} value={category.id}>
                {category.name}
              </option>
            ))}
          </select>
        </Field>
        {categoryNamedLikeItem(form.name, categories.find((category) => category.id === form.categoryId)) ? (
          <div className="sm:col-span-2">
            <Notice tone="warning" title={t('item_form.category.same_name', 'اسم التصنيف مثل اسم المادّة')}>
              {t('item_form.category.same_name.detail', 'التصنيف قسم يجمع موادّ كثيرة؛ اختر قسماً أعمّ مثل «الغذاء»، أو اترك المادّة دون تصنيف.')}
            </Notice>
          </div>
        ) : null}
        {form.baseUnit === 'L' ? (
          <Field id={`${id}-density`} label={t('items.density', 'الكثافة (كغم لكل لتر)')} hint={t('items.density.hint', 'أربع مراتب كحدّ أقصى، مثل 0.92.')} error={errors.density}>
            <input id={`${id}-density`} inputMode="decimal" dir="ltr" className="input tabular-nums" value={form.density} onChange={(event) => set({ density: event.target.value })} />
          </Field>
        ) : null}
        {form.baseUnit === 'pc' ? (
          <Field id={`${id}-piece`} label={t('items.piece_mass', 'كتلة القطعة (كغم)')} hint={t('items.piece_mass.hint', 'اختيارية، لتقسيم مصاريف النقل بالوزن.')} error={errors.pieceMass}>
            <input id={`${id}-piece`} inputMode="decimal" dir="ltr" className="input tabular-nums" value={form.pieceMass} onChange={(event) => set({ pieceMass: event.target.value })} />
          </Field>
        ) : null}
        <Field id={`${id}-step`} label={t('items.step', 'خطوة العدّاد')} error={errors.step}>
          <input id={`${id}-step`} inputMode="decimal" dir="ltr" className="input tabular-nums" value={form.step} onChange={(event) => set({ step: event.target.value })} />
        </Field>
        <Field id={`${id}-min`} label={t('items.min', 'الحدّ الأدنى للتنبيه')} hint={t('items.min.hint', 'بالوحدة التي تُعدّ بها المادّة، للتنبيه فقط.')} error={errors.minQty}>
          <input id={`${id}-min`} inputMode="decimal" dir="ltr" className="input tabular-nums" value={form.minQty} onChange={(event) => set({ minQty: event.target.value })} />
        </Field>
      </div>
      <Switch id={`${id}-expiry`} label={t('items.expiry', 'تتبّع تاريخ الانتهاء')} description={t('items.expiry.detail', 'السحب بالأقرب انتهاءً أوّلاً، والمنتهي لا يُسحب تلقائياً.')} checked={form.tracksExpiry} onChange={(tracksExpiry) => set({ tracksExpiry })} />
      <Field id={`${id}-barcode`} label={t('items.barcode', 'الباركود')}>
        <input id={`${id}-barcode`} dir="ltr" autoComplete="off" className="input" value={form.barcode} onChange={(event) => set({ barcode: event.target.value })} />
      </Field>
      <Field id={`${id}-code`} label={t('items.alt_codes', 'رموز إضافية')} hint={t('items.alt_codes.hint', 'تُضاف وتُحذف من هنا فقط، وكل رمز يدلّ على مادّة واحدة.')}>
        <div className="flex gap-2">
          <input
            id={`${id}-code`}
            dir="ltr"
            autoComplete="off"
            className="input"
            value={code}
            onChange={(event) => setCode(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Enter') {
                event.preventDefault();
                addCode();
              }
            }}
            data-enter="own"
          />
          <Button variant="secondary" onClick={addCode} data-action="add-code">
            {t('items.alt_codes.add', 'أضف')}
          </Button>
        </div>
      </Field>
      {form.altCodes.length ? (
        <ul className="flex flex-wrap gap-2">
          {form.altCodes.map((alt) => (
            <li key={alt} className="flex items-center gap-1 rounded-full border border-line ps-3">
              <bdi dir="ltr">{alt}</bdi>
              <IconButton label={t('items.alt_codes.remove', 'احذف الرمز {code}', { code: alt })} onClick={() => set({ altCodes: form.altCodes.filter((x) => x !== alt) })}>
                <X aria-hidden="true" className="size-4" />
              </IconButton>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}

function ItemDialog({ item, setup, canBuy, onClose, onSaved }: { item: ItemRow | null; setup: Pick<OrgSetup, 'itemCategories'>; canBuy: boolean; onClose: () => void; onSaved: (item: ItemRow) => void }) {
  const id = useId();
  const [form, setForm] = useState(() => formOf(item));
  const [errors, setErrors] = useState<ReturnType<typeof fieldsOf>['errors']>({});
  const [twins, setTwins] = useState<{ codes: ItemTwin[]; names: ItemTwin[] } | null>(null);
  const [failure, setFailure] = useState<unknown>(null);
  const [busy, setBusy] = useState(false);
  const original = fieldsOf(formOf(item)).fields;
  const { fields, errors: found } = fieldsOf(form);
  const patch = item ? changedFields(original, fields) : fields;
  const dirty = Object.keys(item ? patch : changedFields(original, fields)).length > 0;
  // التنبيه بالاسم يمرّ بالتأكيد مرّة لنفس الاسم: تغيير الاسم بعده يرجّع الفحص.
  const confirmed = twins !== null && twins.codes.length === 0 && twins.names.length > 0;
  // مادّة جديدة وتوأمها فعّال (#21): الفعل الأوّل «سجّل شراءً جديداً» له (المادّة تُضاف مرّة واحدة، وكلّ شراء ورقة استلام)،
  // و«احفظ مادّة أخرى بالاسم نفسه» ثانياً. بلا صلاحية الاستلام يبقى التنبيه كما كان.
  const buyable = item === null && canBuy && twins !== null ? buyableTwins(twins) : [];
  const twinNames = (list: readonly ItemTwin[]) => list.map((twin) => (twin.archived ? t('items.archived.name', '{name} (مؤرشفة)', { name: twin.name }) : twin.name)).join(t('list.separator', '، '));

  const save = async (event: FormEvent) => {
    event.preventDefault();
    setErrors(found);
    setFailure(null);
    if (Object.keys(found).length) return;
    setBusy(true);
    try {
      if (!confirmed) {
        const verdict = twinVerdict(await inventory.findItemTwins(fields.name, [fields.barcode ?? '', ...fields.alt_codes]), item?.id ?? null);
        if (verdict.codes.length || verdict.names.length) {
          setTwins(verdict);
          return;
        }
      }
      if (item) {
        onSaved(await inventory.updateItem(item.id, item.version, patch));
        return;
      }
      const created = await inventory.createItem(fields);
      const countUnit = countUnitToCreate(form);
      if (countUnit) {
        // اسم وحدة العدّ صفّ بمعامل 1 وافتراضي: فشله لا يلغي المادّة، ويُضاف بعدها من «التعبئة».
        await inventory
          .createItemUnit(created.id, null, { label: countUnit, factor_to_base: '1.000000', is_default: true, for_purchase: true, for_sale: true, for_recipe: true })
          .catch(() => toast({ tone: 'warning', title: t('items.count_name.failed', 'حُفظت المادّة ولم يُحفظ اسم الوحدة «{name}»', { name: countUnit }), detail: t('items.count_name.failed.detail', 'أضفه من «التعبئة الأكبر» في صفّ المادّة.') }));
      }
      onSaved(created);
    } catch (caught) {
      setFailure(caught);
    } finally {
      setBusy(false);
    }
  };

  const formId = `${id}-form`;
  const failed = failure ? describeError(failure, 'once') : null;
  return (
    <Dialog
      open
      onClose={onClose}
      title={item ? t('items.edit.title', 'تعديل {name}', { name: item.name }) : t('items.new', 'مادّة جديدة')}
      dirty={dirty}
      locked={busy}
      footer={
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button variant="secondary" onClick={onClose} disabled={busy}>
            {t('confirm.cancel', 'لا، تراجع')}
          </Button>
          <Button type="submit" form={formId} busy={busy} variant={buyable.length ? 'secondary' : 'primary'} disabled={(item !== null && !dirty) || (twins?.codes.length ?? 0) > 0} data-action={confirmed ? 'save-item-twin' : 'save-item'}>
            {confirmed && buyable.length ? t('twin.save_other', 'احفظ مادّة أخرى بالاسم نفسه') : confirmed ? t('items.save.twin', 'احفظ رغم التشابه') : t('org.save', 'احفظ')}
          </Button>
          {buyable.map((twin) => (
            <TwinBuyLink key={twin.id} twin={twin} />
          ))}
        </div>
      }
    >
      <form id={formId} className="flex flex-col gap-4" onSubmit={(event) => void save(event)} noValidate>
        <ItemForm id={id} isNew={item === null} form={form} categories={setup.itemCategories} errors={errors} setForm={(next) => {
          setForm(next);
          setTwins(null);
        }} />
        {twins?.codes.length ? (
          <Notice tone="danger" title={t('items.twin.codes', 'رمز مستعمل لمادّة أخرى')}>
            {twins.codes.map((twin) => t('items.twin.code', '«{codes}» للمادّة «{name}».', { codes: twin.codes.join(t('list.separator', '، ')), name: twin.name })).join(' ')}
            {buyable.length ? ` ${t('twin.buy.code', 'الرمز يدلّ على المادّة نفسها: سجّل لها شراءً جديداً بدل مادّة ثانية.')}` : null}
          </Notice>
        ) : twins?.names.length ? (
          <Notice tone="warning" title={t('items.twin.names', 'مادّة بالاسم نفسه موجودة')}>
            {buyable.length
              ? t('twin.buy.detail', 'تشبهها: {names}. المادّة تُضاف مرّة واحدة، وكلّ شراء جديد (بكميته وسعره) يُسجَّل في ملفّها.', { names: twinNames(twins.names) })
              : t('items.twin.names.detail', 'تشبهها: {names}. احفظ إن كانت مادّة أخرى فعلاً.', { names: twinNames(twins.names) })}
          </Notice>
        ) : null}
        {failed ? <Notice tone="danger" title={failed.title}>{failed.detail}</Notice> : null}
      </form>
    </Dialog>
  );
}

/**
 * معامل وحدة المادّة بستّ مراتب (الخطّة §2.7، item_units_factor_check): من حجم التعبئة كما هو، أو المخصّص من نصّ المستخدم
 * (أمبولة 2.5 مل = 0.0025 لتر). موجب، أو null. ثلاث مراتب كانت تدفع المستخدم يكتب 0.003 فتنرحّل 1,000 أمبولة 3 لترات.
 */
export function unitFactor(pack: Pick<PackTypeRow, 'factor'> | null, text: string): bigint | null {
  if (pack) return pack.factor > 0n ? pack.factor : null;
  const value = parseFactor(text);
  return value === null ? null : toScale(value, 6);
}

/** نافذة الوحدات وسخة بأيّ حقل مكتوب: Esc والنقرة برّا وX يسألون قبل ما تضيع الكتابة (§2.9). */
export function unitsDirty(state: { packId: string; label: string; factor: string; isDefault: boolean }): boolean {
  return state.packId !== '' || state.label !== '' || state.factor !== '' || state.isDefault;
}

function UnitsDialog({ item, packs, onClose }: { item: ItemRow; packs: OrgSetup['packTypes']; onClose: () => void }) {
  const id = useId();
  const loadUnits = useCallback(() => inventory.listItemUnits(item.id), [item.id]);
  const units = useLoad(loadUnits, item.id);
  const usable = packs.filter((pack) => !pack.archived && pack.dimension === dimensionOf(item.baseUnit));
  const [packId, setPackId] = useState('');
  const [label, setLabel] = useState('');
  const [factor, setFactor] = useState('');
  const [isDefault, setDefault] = useState(false);
  const [nameText, setNameText] = useState('');
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<unknown>(null);
  const pack = usable.find((option) => option.id === packId) ?? null;
  const run = (work: () => Promise<unknown>) => {
    setBusy(true);
    setFailure(null);
    work()
      .then(() => {
        units.retry();
        setPackId('');
        setLabel('');
        setFactor('');
        setDefault(false);
        setNameText('');
      }, setFailure)
      .finally(() => setBusy(false));
  };
  const add = (event: FormEvent) => {
    event.preventDefault();
    const units6 = unitFactor(pack, factor);
    if (!(pack?.label ?? label).trim() || units6 === null) {
      setFailure(new Error('unit_fields'));
      return;
    }
    run(() =>
      inventory.createItemUnit(item.id, pack?.id ?? null, {
        label: (pack?.label ?? label).trim(),
        factor_to_base: decimalText(units6, 6),
        is_default: isDefault,
        for_purchase: true,
        for_sale: true,
        for_recipe: true,
      }),
    );
  };
  const rows = units.data ?? [];
  const named = countName(item, rows);
  const unit = named ?? baseUnitLabel(item.baseUnit);
  const saveName = () => {
    const name = countUnitToCreate({ baseUnit: item.baseUnit, countName: nameText });
    if (!name) return;
    run(() => inventory.createItemUnit(item.id, null, { label: name, factor_to_base: '1.000000', is_default: !rows.some((row) => row.isDefault && !row.archived), for_purchase: true, for_sale: true, for_recipe: true }));
  };
  const decimals = columnDecimals(rows.map((unit) => unit.factor), 6);
  const columns: Column<ItemUnitRow>[] = [
    {
      key: 'actions',
      header: t('org.col.actions', 'إجراءات'),
      cell: (unit) => (
        <div className="flex gap-1.5">
          {!unit.archived && !unit.isDefault ? (
            <Button size="sm" variant="secondary" disabled={busy} onClick={() => run(() => inventory.updateItemUnit(unit.id, unit.version, { is_default: true }))} data-action="default-unit">
              {t('items.unit.make_default', 'اجعلها الافتراضية')}
            </Button>
          ) : null}
          <Button size="sm" variant="ghost" disabled={busy} onClick={() => run(() => inventory.setArchived('item_units', unit.id, unit.version, !unit.archived))} data-action={unit.archived ? 'restore-unit' : 'archive-unit'}>
            {unit.archived ? t('org.restore', 'أعِد') : t('org.archive', 'أرشف')}
          </Button>
        </div>
      ),
    },
    { key: 'label', header: t('items.unit.label', 'الوحدة'), cell: (row) => (named !== null && row.label === named && row.factor === 1_000_000n ? t('items.unit.count_name', '{label} (اسم وحدة العدّ)', { label: row.label }) : row.isDefault ? t('items.unit.default', '{label} (الافتراضية)', { label: row.label }) : row.label) },
    { key: 'factor', header: t('items.unit.factor', 'تساوي ({unit})', { unit }), kind: 'number', cell: (unit) => <Num>{fmtScaledCell(unit.factor, 6, decimals)}</Num> },
    { key: 'status', header: t('org.status', 'الحالة'), cell: (unit) => (unit.archived ? t('org.status.archived', 'مؤرشف') : t('org.status.active', 'فعّال')) },
  ];
  const failed = failure instanceof Error && failure.message === 'unit_fields' ? { title: t('items.unit.required', 'اختر حجماً أو اكتب اسم الوحدة ومعاملها'), detail: t('items.unit.required.detail', 'المعامل رقم أكبر من صفر، بستّ مراتب عشرية كحدّ أقصى.') } : failure ? describeError(failure, 'once') : null;
  return (
    <Dialog open onClose={onClose} title={t('items.units.title', 'وحدات «{name}»', { name: item.name })} dirty={unitsDirty({ packId, label, factor, isDefault }) || nameText !== ''} locked={busy}>
      <div className="flex flex-col gap-4">
        {units.error ? <LoadFailed what={t('items.units', 'التعبئة')} error={units.error} onRetry={units.retry} /> : <DataTable caption={t('items.units', 'التعبئة')} columns={columns} rows={rows} rowKey={(unit) => unit.id} empty={units.data ? t('items.units.empty', 'لا تعبئة أكبر بعد؛ تُكتب الكمية بالوحدة التي تُعدّ بها المادّة.') : t('page.loading', 'جارٍ الفتح…')} />}
        {item.baseUnit === 'pc' && units.data && named === null ? (
          <form className="flex flex-col gap-2 rounded-2xl border border-line p-3" onSubmit={noSubmit} noValidate>
            <Field id={`${id}-count-name`} label={t('items.count_name', 'ما اسم الوحدة؟')} hint={t('items.count_name.hint.edit', 'مثل قنينة أو ظرف، فتظهر الكمية «12 قنينة» بدل «12 قطعة».')}>
              <input id={`${id}-count-name`} className="input" maxLength={40} value={nameText} onChange={(event) => setNameText(event.target.value)} />
            </Field>
            <div className="flex flex-wrap gap-1.5">
              {countNameSuggestions().slice(1).map((name) => (
                <Button key={name} size="sm" variant={nameText.trim() === name ? 'primary' : 'secondary'} onClick={() => setNameText(name)} data-action="pick-count-name">
                  {name}
                </Button>
              ))}
            </div>
            <Button type="submit" busy={busy} disabled={countUnitToCreate({ baseUnit: 'pc', countName: nameText }) === null} onClick={saveName} data-action="save-count-name">
              {t('items.count_name.save', 'احفظ اسم الوحدة')}
            </Button>
          </form>
        ) : null}
        <h3 className="font-semibold">{t('items.units.bigger', 'التعبئة الأكبر (اختياري)')}</h3>
        <p className="text-sm text-ink-muted">{t('items.units.example', 'مثل «كرتون» = 12 {unit}، فتُكتب الكمية بالكرتون أو بال{unit}.', { unit })}</p>
        <form className="flex flex-col gap-3" onSubmit={add} noValidate>
          <Field id={`${id}-pack`} label={t('items.unit.pack', 'من أحجام التعبئة')}>
            <select id={`${id}-pack`} className="input" value={packId} onChange={(event) => setPackId(event.target.value)}>
              <option value="">{t('items.unit.custom', 'وحدة مخصّصة')}</option>
              {usable.map((option) => (
                <option key={option.id} value={option.id}>
                  {option.label}
                </option>
              ))}
            </select>
          </Field>
          {pack ? null : (
            <div className="grid gap-3 sm:grid-cols-2">
              <Field id={`${id}-label`} label={t('items.unit.label', 'الوحدة')}>
                <input id={`${id}-label`} className="input" maxLength={40} value={label} onChange={(event) => setLabel(event.target.value)} />
              </Field>
              <Field id={`${id}-factor`} label={t('items.unit.factor', 'تساوي ({unit})', { unit })}>
                <input id={`${id}-factor`} inputMode="decimal" dir="ltr" className="input tabular-nums" value={factor} onChange={(event) => setFactor(event.target.value)} />
              </Field>
            </div>
          )}
          <Switch id={`${id}-default`} label={t('items.unit.default.switch', 'الوحدة الافتراضية')} description={t('items.unit.default.detail', 'تحلّ محلّ الافتراضية السابقة.')} checked={isDefault} onChange={setDefault} />
          {failed ? <Notice tone="danger" title={failed.title}>{failed.detail}</Notice> : null}
          <Button type="submit" busy={busy} icon={<Plus aria-hidden="true" className="size-4" />} data-action="add-unit">
            {t('items.unit.add', 'أضف الوحدة')}
          </Button>
        </form>
      </div>
    </Dialog>
  );
}

type DialogState = null | { kind: 'new' } | { kind: 'edit' | 'units' | 'archive'; item: ItemRow };

export default function ItemsPage() {
  const session = useSession();
  const workspace = session.status === 'ready' ? session.workspace : null;
  const manage = workspace ? can(workspace.role, 'stores.manage') : false;
  // «سجّل شراءً جديداً» للتوأم لمن يكتب ورقة الاستلام (#21)، مثل نافذة «مادّة جديدة» في المخزن.
  const canBuy = workspace ? can(workspace.role, 'purchase.record') : false;
  const [search, setSearch] = useState('');
  const [archived, setArchived] = useState(false);
  const searchId = useId();
  const archivedId = useId();
  const deferred = useDeferredValue(search);
  const key = `${workspace?.orgId ?? 'none'}|${deferred}|${archived}`;
  const loadFirst = useCallback(() => inventory.listItems({ search: deferred, archived }), [deferred, archived]);
  const first = useLoad(loadFirst, key);
  const setup = useLoad(inventory.loadOrgSetup, workspace?.orgId ?? 'none');
  const [more, setMore] = useState<{ key: string; rows: readonly ItemRow[]; next: ItemCursor | null } | null>(null);
  const [loadingMore, setLoadingMore] = useState(false);
  const [dialog, setDialog] = useState<DialogState>(null);
  const [busy, setBusy] = useState(false);
  // ?edit= (ب٦١): المادّة تُقرأ بمعرّفها (قد لا تكون في الصفحة الأولى من الجدول) لمن يعدّل المواد وحده، ولغيره تفتح الصفحة بلا نافذة.
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();
  const editId = manage ? params.get('edit') || null : null;
  const back = recipeBack(params.get('back'));
  const loadLinked = useCallback(() => (editId ? inventory.loadItem(editId) : Promise.resolve(null)), [editId]);
  const linked = useLoad(loadLinked, editId ?? '');
  const linkedItem = editId !== null && linked.data !== null && linked.data.id === editId && !linked.data.archived ? linked.data : null;
  // إغلاق النافذة المفتوحة بالرابط يشيل المعاملين فتبقى الصفحة كما هي (والرجوع في المتصفّح إلى ما قبلها).
  const leaveLink = () => setParams({}, { replace: true });
  const extra = more?.key === key ? more : null;
  const rows = first.data ? [...first.data.rows, ...(extra?.rows ?? [])] : [];
  const next = extra ? extra.next : (first.data?.next ?? null);

  const refresh = () => {
    setMore(null);
    first.retry();
  };
  const loadMore = () => {
    if (!next) return;
    setLoadingMore(true);
    inventory
      .listItems({ search: deferred, archived, after: next })
      .then(
        (page) => setMore({ key, rows: [...(extra?.rows ?? []), ...page.rows], next: page.next }),
        (error: unknown) => {
          const { title, detail } = describeError(error, 'read');
          toast({ tone: 'danger', title, detail });
        },
      )
      .finally(() => setLoadingMore(false));
  };

  // التصدير: باقي صفحات المواد بالقارئ نفسه ثمّ تُرسم كلّها (flushSync) فيقرأها الملفّ.
  const exportAll = async () => {
    let loaded = extra?.rows ?? [];
    for (let after = next; after; ) {
      const page = await inventory.listItems({ search: deferred, archived, after });
      loaded = [...loaded, ...page.rows];
      after = page.next;
    }
    flushSync(() => setMore({ key, rows: loaded, next: null }));
  };
  const exportScope = [deferred.trim() ? t('export.scope.search', 'البحث: «{text}»', { text: deferred.trim() }) : '', archived ? t('items.show_archived', 'المؤرشفة أيضاً') : '']
    .filter(Boolean)
    .join(' · ');

  const header = (
    <PageHeader
      title={t('items.title', 'المواد')}
      subtitle={t('items.subtitle', 'الموادّ ووحدة أساسها ووحدات تعبئتها ورموزها.')}
      actions={
        manage && setup.data ? (
          <Button icon={<Plus aria-hidden="true" className="size-4" />} onClick={() => setDialog({ kind: 'new' })} data-action="new-item">
            {t('items.new', 'مادّة جديدة')}
          </Button>
        ) : null
      }
    />
  );
  const error = first.error ?? setup.error;
  if (error instanceof NotConnectedError) {
    const { title, detail } = describeError(error);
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
    <div className="flex flex-col gap-4">
      {header}
      {editId !== null && !linked.loading && linkedItem === null ? (
        // الرابط لا يفتح نافذة لمادّة غائبة أو مؤرشفة، ويقول ذلك بدل أن يسكت.
        linked.error ? (
          <LoadFailed what={t('items.linked.what', 'المادّة المطلوبة للتعديل')} error={linked.error} onRetry={linked.retry} />
        ) : (
          <Notice tone="warning" title={t('items.linked.missing', 'لا تُفتح هذه المادّة للتعديل: ليست في منشأتك، أو مؤرشفة.')} />
        )
      ) : null}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
        <div className="min-w-0 flex-1">
          <Field id={searchId} label={t('items.search', 'ابحث بالاسم أو الرمز')}>
            <input id={searchId} type="search" className="input" value={search} onChange={(event) => setSearch(event.target.value)} autoComplete="off" />
          </Field>
        </div>
        <Switch id={archivedId} label={t('items.show_archived', 'المؤرشفة أيضاً')} checked={archived} onChange={setArchived} />
      </div>
      {error ? (
        <LoadFailed what={t('items.caption', 'المواد')} error={error} onRetry={refresh} />
      ) : !first.data || !setup.data ? (
        <p role="status" className="py-6 text-center text-sm text-ink-muted">
          {t('page.loading', 'جارٍ الفتح…')}
        </p>
      ) : (
        <>
          <ItemsTable rows={rows} categories={setup.data.itemCategories} onOpen={manage ? (item, kind) => setDialog({ kind, item }) : undefined} exporting={{ exportScope, exportAll }} />
          <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-ink-muted">
            <span>{t('items.count', '{shown} من المجموع {total}', { shown: fmtInt(rows.length), total: fmtInt(first.data.total ?? rows.length) })}</span>
            {next ? (
              <Button size="sm" variant="secondary" busy={loadingMore} onClick={loadMore} data-action="more-items">
                {t('items.more', 'حمّل المزيد')}
              </Button>
            ) : null}
          </div>
        </>
      )}
      {(dialog?.kind === 'new' || dialog?.kind === 'edit') && setup.data ? (
        <ItemDialog
          item={dialog.kind === 'edit' ? dialog.item : null}
          setup={setup.data}
          canBuy={canBuy}
          onClose={() => setDialog(null)}
          onSaved={(item) => {
            setDialog(null);
            refresh();
            toast({ tone: 'success', title: t('items.saved', 'حُفظت المادّة «{name}»', { name: item.name }) });
          }}
        />
      ) : null}
      {linkedItem && dialog === null && setup.data ? (
        <ItemDialog
          item={linkedItem}
          setup={setup.data}
          canBuy={canBuy}
          onClose={leaveLink}
          onSaved={(item) => {
            toast({ tone: 'success', title: t('items.saved', 'حُفظت المادّة «{name}»', { name: item.name }) });
            // بعد الحفظ إلى بطاقة الخلطة بنسختها إن جاء منها (مكان هذه الصفحة في السجلّ، فلا يعيد الرجوع فتح النافذة)، وإلّا تبقى الصفحة.
            if (back) {
              navigate(back, { replace: true });
              return;
            }
            leaveLink();
            refresh();
          }}
        />
      ) : null}
      {dialog?.kind === 'units' && setup.data ? <UnitsDialog item={dialog.item} packs={setup.data.packTypes} onClose={() => setDialog(null)} /> : null}
      <ConfirmDialog
        open={dialog?.kind === 'archive'}
        tone={dialog?.kind === 'archive' && dialog.item.archived ? 'primary' : 'danger'}
        title={dialog?.kind === 'archive' ? (dialog.item.archived ? t('org.restore.title', 'إعادة «{name}»', { name: dialog.item.name }) : t('org.archive.title', 'أرشفة «{name}»', { name: dialog.item.name })) : ''}
        consequence={
          dialog?.kind === 'archive'
            ? dialog.item.archived
              ? t('items.restore.consequence', 'تعود «{name}» إلى القوائم برموزها، إن لم يأخذ رموزها غيرها.', { name: dialog.item.name })
              : t('items.archive.consequence', 'تختفي «{name}» من القوائم الجديدة وتتحرّر رموزها، ويبقى سجلّها.', { name: dialog.item.name })
            : null
        }
        confirmLabel={dialog?.kind === 'archive' && dialog.item.archived ? t('org.restore', 'أعِد') : t('org.archive', 'أرشف')}
        busy={busy}
        action="confirm-archive-item"
        onCancel={() => setDialog(null)}
        onConfirm={() => {
          if (dialog?.kind !== 'archive') return;
          setBusy(true);
          inventory
            .setArchived('items', dialog.item.id, dialog.item.version, !dialog.item.archived)
            .then(
              () => {
                setDialog(null);
                refresh();
              },
              (caught: unknown) => {
                setDialog(null);
                if (caught instanceof ZeroRowsError) refresh();
                const { title, detail } = describeError(caught, 'once');
                toast({ tone: 'danger', title, detail });
              },
            )
            .finally(() => setBusy(false));
        }}
      />
    </div>
  );
}
