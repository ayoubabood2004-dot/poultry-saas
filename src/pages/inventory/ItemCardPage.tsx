import { Pencil } from 'lucide-react';
import { useCallback, useId, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { PageHeader } from '../../components/PageHeader';
import { BackButton, backTarget } from '../../components/ui/BackButton';
import { Button } from '../../components/ui/Button';
import { DataTable, Num, type Column, type TableExport } from '../../components/ui/DataTable';
import { Segmented } from '../../components/ui/Segmented';
import { LoadFailed } from '../../components/ui/LoadFailed';
import { MoneyInput, parseMoneyText } from '../../components/ui/MoneyInput';
import { Notice } from '../../components/ui/Notice';
import type { Fils, Milli } from '../../domain/money';
import { unitCost4 } from '../../domain/money';
import { can } from '../../domain/permissions';
import { CHICK_WARNING_HOURS } from '../../domain/stock';
import type { BaseUnit } from '../../domain/units';
import { columnDecimals, fmtCounted, fmtDay, fmtMoney, fmtPercent, fmtQty, fmtQtyCell, fmtScaledCell, fmtUnitCost } from '../../lib/format';
import { toast } from '../../components/ui/Toast';
import { describeError } from '../../lib/errors';
import { noSubmit } from '../../lib/formKeys';
import { t, Trans } from '../../lib/i18n';
import * as inventory from '../../lib/repo/inventory';
import type { ItemLots, ItemMoves, ItemPurchases, LastProduction, LotRow, MoveRow, PurchaseItem, PurchaseRow } from '../../lib/repo/inventory';
import { useSession } from '../../lib/session';
import { baseUnitLabel, itemKindLabel } from '../../lib/storeLabels';
import { useLoad, type LoadState } from '../../lib/useLoad';
import { PhoneExport } from './PhoneExport';
import { countingLabel, countName, PageFooter, qtyCell, qtyColumns, qtyDecimals, scopedStores, StoreSelect, storesOf, unitName } from './stock-shared';

// بطاقة المادّة (الخطّة WP4، FOUNDATION ٧٨٥): دفعاتها المتبقّية بترتيب السحب بعمرها (ساعات من الفقس للأفراخ وتنبيه 48 ساعة،
// وأيام من استلام الجذر لغيرها، E24) وانتهائها ومصدرها ورقم دفعة المورّد، وللكلفة القيمة المتبقّية وكلفة الوحدة بأربع مراتب
// (القاعدة 9، من item_lots_value)؛ وحركاتها برصيد جارٍ، والعكسية والمعكوسة بعلامتيهما والمستند رابط لمستنده؛ ووحدات التعبئة
// والكثافة والحدّ الأدنى. القائمتان بصفحات (keyset، «المزيد» بمؤشّر كل قائمة) ويّا «N من المجموع» من الخادم (§2.8).

export interface LotValue {
  qtyLeft: Milli;
  valueLeft: Fils;
}

/** العمر بصيغة العدد بالفصحى: «ساعتان»، «5 أيام»، «15 يوماً». */
function age(lot: LotRow): string {
  if (lot.ageHours !== null) {
    return fmtCounted(lot.ageHours * 1000n, t('stock.age.hour', 'ساعة'), { one: t('stock.age.hour.one', 'ساعة واحدة'), two: t('stock.age.hour.two', 'ساعتان'), few: t('stock.age.hour.few', 'ساعات'), many: t('stock.age.hour.many', 'ساعة') });
  }
  return fmtCounted(BigInt(lot.ageDays) * 1000n, t('stock.age.day', 'يوم'), { one: t('stock.age.day.one', 'يوم واحد'), two: t('stock.age.day.two', 'يومان'), few: t('stock.age.day.few', 'أيام'), many: t('stock.age.day.many', 'يوماً') });
}

/**
 * مصدر الدفعة (ج٦، كلمة المالك «المادة المنتجة تروح لمخزن خاص واعرف منين صنعتها بالضبط»): دفعة العلف المنتج تقول «صُنعت
 * بدفعة PD-…» برابط صفحة الدفعة في المعمل (المواد التي سُحبت منها وكلفتها)؛ وغيرها رقم مستندها كما كان. الرابط يُفتح لكلّ من يرى
 * الوجبة (ج٢، ق٢٥): وجبة الإنتاج الجذر في مخزن الناتج نفسه (المنقولة وجبة تحويل بمستندها)، والدفعة تُقرأ من طرفيها كالتحويل.
 */
function LotSource({ lot }: { lot: LotRow }) {
  if (lot.sourceKind === 'sale_return') {
    // 0046: دفعة رجعت بمرتجع بيع، ورقمه رابطاً إلى صفحته.
    return (
      <Link className="font-medium text-brand-700 dark:text-brand-200" to={`/sales/returns/${lot.sourceId}`} data-action="open-sale-return">
        <Trans k="stock.lot.sale_return" text="مرتجع بيع {no}" vars={{ no: <bdi dir="ltr">{lot.source}</bdi> }} />
      </Link>
    );
  }
  if (lot.sourceKind !== 'production') return <bdi dir="ltr">{lot.source}</bdi>;
  return (
    <Link className="font-medium text-brand-700 dark:text-brand-200" to={`/mill/batch/${lot.sourceId}`} data-action="open-production">
      <Trans k="stock.lot.made_in" text="صُنعت بدفعة {no}" vars={{ no: <bdi dir="ltr">{lot.source}</bdi> }} />
    </Link>
  );
}

/** دفعات المادّة. values = null لدور بلا كلفة: عمودا القيمة وكلفة الوحدة ما ينبنون أصلاً. */
export function LotsTable({ lots, values, baseUnit, unitLabel, exporting }: { lots: readonly LotRow[]; values: ReadonlyMap<string, LotValue> | null; baseUnit: BaseUnit; unitLabel?: string; exporting?: TableExport }) {
  const decimals = qtyDecimals(lots.map((lot) => lot.qtyLeft), baseUnit);
  const columns: Column<LotRow>[] = [
    { key: 'source', header: t('stock.lot.source', 'المصدر'), wrap: true, cell: (lot) => <LotSource lot={lot} /> },
    { key: 'received', header: t('stock.lot.received', 'الاستلام'), cell: (lot) => fmtDay(lot.receivedOn) },
    {
      key: 'age',
      header: t('stock.lot.age', 'العمر'),
      cell: (lot) => (
        <span className={lot.ageHours !== null && lot.ageHours >= BigInt(CHICK_WARNING_HOURS) ? 'font-semibold text-warn-800 dark:text-warn-200' : ''}>{age(lot)}</span>
      ),
    },
    {
      key: 'expiry',
      header: t('stock.lot.expiry', 'الانتهاء'),
      cell: (lot) => (lot.expiryOn ? (lot.expired ? t('stock.lot.expired', '{day} (منتهٍ)', { day: fmtDay(lot.expiryOn) }) : fmtDay(lot.expiryOn)) : '—'),
    },
    { key: 'supplier', header: t('stock.lot.supplier_no', 'وجبة المورّد'), cell: (lot) => (lot.supplierLotNo ? <bdi dir="ltr">{lot.supplierLotNo}</bdi> : '—') },
    { key: 'qty', header: t('stock.lot.qty', 'المتبقّي ({unit})', { unit: unitLabel ?? baseUnitLabel(baseUnit) }), kind: 'number', cell: (lot) => <Num>{qtyCell(lot.qtyLeft, decimals)}</Num> },
  ];
  if (values) {
    columns.push(
      // قيمة ما انقرت بعد «—» مو 0.00 (الدفعة المتبقّية بيها كمية).
      {
        key: 'value',
        header: t('stock.lot.value', 'القيمة المتبقّية'),
        kind: 'number',
        cell: (lot) => {
          const value = values.get(lot.lotId);
          return value ? <Num>{fmtMoney(value.valueLeft)}</Num> : '—';
        },
      },
      {
        key: 'unit_cost',
        header: t('stock.lot.unit_cost', 'كلفة الوحدة'),
        kind: 'number',
        cell: (lot) => {
          const value = values.get(lot.lotId);
          return value && value.qtyLeft > 0n ? <Num>{fmtUnitCost(unitCost4(value.valueLeft, value.qtyLeft))}</Num> : '—';
        },
      },
    );
  }
  return <DataTable caption={t('stock.lots.caption', 'الوجبات المتبقّية بترتيب السحب')} columns={columns} rows={lots} rowKey={(lot) => lot.lotId} empty={t('stock.lots.empty', 'لا وجبات متبقّية.')} {...exporting} />;
}

/**
 * مستند الحركة (والعكسية بمستند أصلها نفسه) رابط لشاشته: التحويل أو الافتتاح أو دفعة الإنتاج (سحب المادّة الأوّلية أو دخول العلف،
 * فيُعرف إلى أين ذهبت المادّة ومن أين جاء العلف)؛ غيرها (الحزم الجاية) نصّ لحد ما تنبني شاشته. حركة الدفعة في مخزن مدخلاتها أو
 * مخزن ناتجها، ومن يرى دفتر أحدهما يفتح الدفعة (ج٢، ق٢٥: production_detail بالطرفين).
 */
function DocLabel({ move }: { move: MoveRow }) {
  const to =
    move.docKind === 'transfer'
      ? `/inventory/transfers/${move.docId}`
      : move.docKind === 'opening'
        ? `/inventory/openings/${move.docId}`
        : move.docKind === 'production'
          ? `/mill/batch/${move.docId}`
          : null;
  if (!to) return <bdi dir="ltr">{move.doc}</bdi>;
  return (
    <Link className="font-medium text-brand-700 dark:text-brand-200" to={to} data-action="open-move-doc">
      <bdi dir="ltr">{move.doc}</bdi>
    </Link>
  );
}

/**
 * صفحة «المزيد» من دفتر المادّة بعد ما في الشاشة. الصفحات برقم الصفّ بترتيب التاريخ ثمّ الترحيل (0022): حركة بتاريخ قبل آخر صفّ معروض رُحّلت
 * بين الصفحتين تُزيح الترقيم فتعود في الصفحة التالية صفوفٌ معروضة، وأرصدتها الجارية تحسب حركة لا تُرى (مراجعة 0022 R9). التكرار بمعرّف الحركة
 * يعني ذلك دائماً (الحركات لا تُحذف، فالإزاحة إلى الأمام وحدها)، فالجواب null: تُقرأ القائمة من أوّلها بدل أن تُلصق.
 */
export function appendMovesPage(pages: readonly ItemMoves[], page: ItemMoves): ItemMoves[] | null {
  const shown = new Set(pages.flatMap((entry) => entry.rows.map((row) => row.moveId)));
  return page.rows.some((row) => shown.has(row.moveId)) ? null : [...pages, page];
}

/** يُقال حين تُقرأ الحركات من أوّلها بعد صفحة تكرّرت. */
export const movesShiftedText = (): string => t('stock.moves.shifted', 'رُحّلت حركة بتاريخ أقدم أثناء عرض الحركات، فقُرئت من أوّلها.');

/**
 * دفتر المادّة بترتيب الكشف الذي اختاره المالك (2026-11-02: «ترتيب دفتر الديون الي بدكتور فيت يصير مثله لكن خاص بكل
 * مادة»): التاريخ | المستند | البيان | داخل | خارج | الرصيد، ويّا قيمة الحركة والرصيد القيمي لأدوار الكلفة. خانة الجهة
 * الفارغة تبقى فارغة مثل الدفتر الورقي، والبيان من الخادم (0014) يقول من أين جاءت الحركة أو إلى أين ذهبت.
 */
export function MovesTable({ moves, baseUnit, unitLabel, exporting }: { moves: readonly MoveRow[]; baseUnit: BaseUnit; unitLabel?: string; exporting?: TableExport }) {
  const decimals = qtyDecimals(moves.flatMap((move) => [move.qty, move.running]), baseUnit);
  const unit = unitLabel ?? baseUnitLabel(baseUnit);
  const costs = moves.some((move) => move.money !== null);
  const columns: Column<MoveRow>[] = [
    { key: 'day', header: t('ledger.date', 'التاريخ'), sticky: true, cell: (move) => fmtDay(move.movedOn) },
    {
      key: 'doc',
      header: t('ledger.doc', 'المستند'),
      cell: (move) => (
        <span className="inline-flex items-center gap-2">
          <DocLabel move={move} />
          {move.reversesMoveId ? <span className="text-xs text-ink-muted">{t('stock.move.reversal', 'عكس')}</span> : null}
          {move.reversed ? <span className="text-xs text-ink-muted">{t('stock.move.reversed', 'أُلغي')}</span> : null}
        </span>
      ),
    },
    { key: 'memo', header: t('ledger.memo', 'البيان'), wrap: true, cell: (move) => move.memo },
    { key: 'in', header: t('stock.move.in', 'داخل ({unit})', { unit }), kind: 'number', cell: (move) => (move.qty > 0n ? <Num>{qtyCell(move.qty, decimals)}</Num> : null) },
    { key: 'out', header: t('stock.move.out', 'خارج ({unit})', { unit }), kind: 'number', cell: (move) => (move.qty < 0n ? <Num>{qtyCell(-move.qty, decimals)}</Num> : null) },
    { key: 'running', header: t('stock.move.running', 'الرصيد ({unit})', { unit }), kind: 'number', cell: (move) => <Num>{qtyCell(move.running, decimals)}</Num> },
  ];
  if (costs) {
    columns.push(
      { key: 'value', header: t('stock.move.value', 'قيمة الحركة'), kind: 'number', cell: (move) => (move.money ? <Num>{fmtMoney(move.money.value)}</Num> : '—') },
      { key: 'running_value', header: t('stock.move.running_value', 'الرصيد بالقيمة'), kind: 'number', cell: (move) => (move.money ? <Num>{fmtMoney(move.money.runningValue)}</Num> : '—') },
    );
  }
  return <DataTable caption={t('stock.moves.caption', 'دفتر المادّة برصيد جارٍ')} columns={columns} rows={moves} rowKey={(move) => move.moveId} empty={t('stock.moves.empty', 'لا حركات.')} {...exporting} />;
}

interface More {
  busy: boolean;
  error: unknown;
}

// ─── تبويب «المشتريات» (كلمة المالك 2026-11-02، spec ب-3) ──────────────────────────────────────────────────────
// «من كل مادة اني اعرف منين اشتريتها في وقتها وشنو الوحدات الي اني اقيس بيها المادة، وبكل شراء مادة تنضاف الحركة لجدول
// هاي المادة بكل تفاصيلها منين اشتريناها وشوكت وبيش جان سعرها»: صفّ لكل وجبة جذر من استلام مرحَّل (item_purchases)،
// الأحدث أوّلاً وبصفحات، ومخزن فارغ = كل مخازن النطاق فـ«آخر شراء» على المنشأة كلها. money يختفي لغير أدوار الكلفة،
// فالأمين يرى من اشترى ومتى وبأي وحدة وكم بقي بلا أسعار (الشاشة تقرأ row.money ولا تفترضه).

export type ItemTab = 'purchases' | 'lots' | 'moves';

/** التبويب بالرابط حتى ينُشر ويرجع بزرّ الرجوع؛ غير المعروف = المشتريات. */
export function tabOf(value: string | null): ItemTab {
  return value === 'lots' || value === 'moves' ? value : 'purchases';
}

/** وسائط الرابط: المخزن إن اختير، والتبويب إن كان غير الافتراضي. */
export function cardParams(warehouseId: string, tab: ItemTab): Record<string, string> {
  const out: Record<string, string> = {};
  if (warehouseId) out.wh = warehouseId;
  if (tab !== 'purchases') out.tab = tab;
  return out;
}

/** مقارنة سعر آخر شراء بالذي قبله. null = بلا كلفة، أو ما قبله شراء. */
export type PriceCompare = { kind: 'up' | 'down'; diff: Fils; base: Fils } | { kind: 'same' } | null;

export function comparePrices(rows: readonly PurchaseRow[]): PriceCompare {
  const last = rows[0]?.money ?? null;
  const previous = rows[1]?.money ?? null;
  if (!last || !previous) return null;
  const diff = last.unitCost - previous.unitCost;
  if (diff === 0n) return { kind: 'same' };
  return { kind: diff > 0n ? 'up' : 'down', diff: diff > 0n ? diff : -diff, base: previous.unitCost };
}

function compareText(compare: NonNullable<PriceCompare>): string {
  if (compare.kind === 'same') return t('purchases.same', 'بالسعر نفسه الذي قبله.');
  // النسبة من سعر الشراء الذي قبله؛ وسعر صفر ما تنحسب منه نسبة (fmtPercent يرفض الكلّ صفراً).
  const diff = fmtMoney(compare.diff);
  if (compare.base === 0n) {
    return compare.kind === 'up' ? t('purchases.up', 'أعلى من الشراء الذي قبله بـ{diff}.', { diff }) : t('purchases.down', 'أقلّ من الشراء الذي قبله بـ{diff}.', { diff });
  }
  const pct = fmtPercent(compare.diff, compare.base);
  return compare.kind === 'up'
    ? t('purchases.up.pct', 'أعلى من الشراء الذي قبله بـ{diff} ({pct}%).', { diff, pct })
    : t('purchases.down.pct', 'أقلّ من الشراء الذي قبله بـ{diff} ({pct}%).', { diff, pct });
}

/** الكمية كما كُتبت بوحدة التعبئة: «10 كيس 50 كغم» (الوحدة تختلف من شراء لشراء، فهي بالخلية لا برأس العمود). */
export function packQty(row: Pick<PurchaseRow, 'qtyInUnit' | 'unitLabel'>): string {
  return t('purchases.qty_unit', '{qty} {unit}', { qty: fmtQtyCell(row.qtyInUnit, columnDecimals([row.qtyInUnit], 3) as 0 | 1 | 2 | 3), unit: row.unitLabel });
}

/** مبلغ الفاتورة بالدينار الصحيح (مثل شاشات الاستلام)، وبمرتبتين إن جاء بكسر فلا يرمي العرض. */
function InvoiceText({ amount }: { amount: Fils }) {
  return <Num>{amount % 100n === 0n ? fmtMoney(amount, 0) : fmtMoney(amount)}</Num>;
}

/** سطر «آخر شراء» في الأعلى: من مَن وبكم ومتى، ومقارنة بسعر الشراء الذي قبله. */
export function LastPurchase({ rows }: { rows: readonly PurchaseRow[] }) {
  const last = rows[0];
  if (!last) return null;
  const compare = comparePrices(rows);
  const unit = baseUnitLabel(last.baseUnit);
  return (
    <section className="card flex flex-col gap-1.5 p-4" aria-label={t('purchases.last', 'آخر شراء')}>
      <h3 className="font-semibold">{t('purchases.last', 'آخر شراء')}</h3>
      <p>{t('purchases.last.who', 'من {supplier}، بتاريخ {day}، {qty} إلى {store}.', { supplier: last.partyName, day: fmtDay(last.receivedOn), qty: packQty(last), store: last.warehouseName })}</p>
      {last.money ? (
        <p>
          {t('purchases.last.price', 'سعر الوحدة')}: <Num>{fmtMoney(last.money.unitCost)}</Num> {t('purchases.per_unit', 'لكل {unit}', { unit })}
        </p>
      ) : null}
      {compare ? <p className={compare.kind === 'up' ? 'font-medium text-warn-800 dark:text-warn-200' : 'font-medium'}>{compareText(compare)}</p> : null}
    </section>
  );
}

/** بطاقة شراء واحد بالهاتف (spec ب-3: «وبالهاتف بطاقة لكل شراء»). */
function PurchaseCard({ row }: { row: PurchaseRow }) {
  return (
    <li className="card flex flex-col gap-1 p-3 text-sm">
      <span className="flex flex-wrap items-center gap-2 font-medium">
        {fmtDay(row.receivedOn)}
        <Link className="text-brand-700 dark:text-brand-200" to={`/inventory/receipts/${row.docId}`} data-action="open-purchase-doc">
          <bdi dir="ltr">{row.docNo}</bdi>
        </Link>
      </span>
      <span>{t('purchases.card.who', 'المورّد: {supplier}', { supplier: row.partyName })}</span>
      <span className="text-ink-muted">{t('purchases.card.store', 'المخزن: {store}', { store: row.warehouseName })}</span>
      <span>{t('purchases.card.qty', 'الكمية: {pack} = {base}', { pack: packQty(row), base: fmtQty(row.qtyIn, row.baseUnit).main })}</span>
      {row.money ? (
        <>
          <span>
            {t('purchases.last.price', 'سعر الوحدة')}: <Num>{fmtMoney(row.money.unitCost)}</Num>
          </span>
          <span>
            {t('purchases.col.invoice', 'مبلغ الفاتورة')}: <InvoiceText amount={row.money.invoiceTotal} />
          </span>
          <span>
            {t('purchases.col.landed', 'الكلفة بعد التحميلات')}: <Num>{fmtMoney(row.money.landedValue)}</Num>
            {row.money.corrected ? <span className="text-xs text-ink-muted"> {t('purchases.corrected', '(سعره مصحَّح)')}</span> : null}
          </span>
        </>
      ) : null}
      <span className="text-ink-muted">{t('purchases.card.left', 'المتبقّي من الوجبة: {qty}', { qty: fmtQty(row.qtyLeft, row.baseUnit).main })}</span>
    </li>
  );
}

/**
 * «صُنعت في المعمل — آخر دفعة PD-… بتاريخ …، الكمية» فوق التبويبات (الملاحظة #20): بطاقة العلف المنتج تُفتح من مخزن العلف على
 * «المشتريات»، فالسطر يقول من أوّل نظرة إنّ المادّة تُصنع، ورقم آخر دفعة رابط لصفحتها (من أيّ موادّ صُنعت وبكم). بلا مال.
 * last_production بنطاق مخزن الناتج، والدفعة تُفتح منه (ج٢، ق٢٥، الملاحظتان #7 و#15)، فالرقم رابط لكلّ من يرى السطر.
 */
export function MadeInMill({ made }: { made: LastProduction }) {
  return (
    <p className="card p-3 text-sm">
      <Trans
        k="item_card.made_in_mill"
        text="صُنعت في المعمل — آخر دفعة {no} بتاريخ {day}، {qty}"
        vars={{
          no: (
            <Link className="font-medium text-brand-700 dark:text-brand-200" to={`/mill/batch/${made.batchId}`} data-action="open-last-production">
              <bdi dir="ltr">{made.docNo}</bdi>
            </Link>
          ),
          day: fmtDay(made.producedOn),
          qty: fmtQty(made.qtyKg, 'kg').main,
        }}
      />
    </p>
  );
}

/** نصّ فراغ المشتريات: المادّة التي تُصنع في المعمل لا تُشترى، فالفراغ يقول ذلك بدل «لا شراء بعد». */
function purchasesEmpty(made: boolean): string {
  return made ? t('purchases.empty.made', 'لا شراء لهذه المادّة: تُصنع في المعمل.') : t('purchases.empty', 'لا شراء لهذه المادّة بعد.');
}

/** جدول المشتريات: التاريخ ورقم الاستلام والمورّد والمخزن والكمية بوحدتيها والأسعار والمتبقّي. بلا كلفة: بلا أعمدة مال. */
export function PurchasesTable({ rows, costs, made = false, exporting }: { rows: readonly PurchaseRow[]; costs: boolean; made?: boolean; exporting?: TableExport }) {
  const columns: Column<PurchaseRow>[] = [
    { key: 'day', header: t('ledger.date', 'التاريخ'), sticky: true, cell: (row) => fmtDay(row.receivedOn) },
    {
      key: 'doc',
      header: t('purchases.col.doc', 'رقم الاستلام'),
      cell: (row) => (
        <Link className="font-medium text-brand-700 dark:text-brand-200" to={`/inventory/receipts/${row.docId}`} data-action="open-purchase-doc">
          <bdi dir="ltr">{row.docNo}</bdi>
        </Link>
      ),
    },
    { key: 'party', header: t('purchases.col.party', 'المورّد'), wrap: true, cell: (row) => row.partyName },
    { key: 'store', header: t('stock.store', 'المخزن'), cell: (row) => row.warehouseName },
    { key: 'pack', header: t('purchases.col.pack', 'الكمية (بوحدة التعبئة)'), cell: (row) => <bdi dir="ltr">{packQty(row)}</bdi> },
    ...qtyColumns(rows, (row) => row.qtyIn, (unit) => t('purchases.col.base', 'الكمية ({unit})', { unit })),
  ];
  if (costs) {
    columns.push(
      { key: 'unit_cost', header: t('purchases.col.unit_cost', 'سعر الوحدة'), kind: 'number', cell: (row) => (row.money ? <Num>{fmtMoney(row.money.unitCost)}</Num> : '—') },
      { key: 'invoice', header: t('purchases.col.invoice', 'مبلغ الفاتورة'), kind: 'number', cell: (row) => (row.money ? <InvoiceText amount={row.money.invoiceTotal} /> : '—') },
      {
        key: 'landed',
        header: t('purchases.col.landed', 'الكلفة بعد التحميلات'),
        kind: 'number',
        // «مصحَّح» ملاحظةٌ بجانب الرقم موسومةٌ للتصدير (data-export-note، مراجعة المرحلة ٢ X2): في إكسل الكلفة رقمٌ يُجمع والملاحظة في عمودٍ بجانبه.
        cell: (row) =>
          row.money ? (
            <span className="inline-flex items-center gap-1">
              <Num>{fmtMoney(row.money.landedValue)}</Num>
              {row.money.corrected ? (
                <span className="text-xs text-ink-muted" data-export-note="">
                  {t('purchases.corrected.short', 'مصحَّح')}
                </span>
              ) : null}
            </span>
          ) : (
            '—'
          ),
      },
    );
  }
  columns.push(...qtyColumns(rows, (row) => row.qtyLeft, (unit) => t('purchases.col.left', 'المتبقّي من الوجبة ({unit})', { unit })));
  return <DataTable caption={t('purchases.caption', 'مشتريات المادّة، الأحدث أوّلاً')} columns={columns} rows={rows} rowKey={(row) => row.lotId} empty={purchasesEmpty(made)} {...exporting} />;
}

/**
 * سعر البيع والربح المتوقّع (كلمة المالك 2026-11-02: «اريد تسويلي سعر البيع والربح المتوقع»): السعر الحالي لوحدة الأساس،
 * وكلفة آخر شراء بجنبه، والفرق بينهما ونسبته — فيُقرأ «بيش اشتريتها وبيش راح ابيعه» بنظرة واحدة. ومَن يدير المخازن يغيّره
 * هنا بدالّته المشروطة بالسعر الذي شافته الشاشة (price_changed إن غيّره غيره).
 */
export function SellPriceNumbers({ sellPrice, lastCost, baseUnit }: { sellPrice: Fils | null; lastCost: Fils | null; baseUnit: BaseUnit }) {
  const unit = baseUnitLabel(baseUnit);
  if (sellPrice === null) {
    return <p className="text-sm text-ink-muted">{t('items.sell_price.empty', 'لم يُكتب سعر بيع لهذه المادّة، فلا تُحسب لها قيمة بيع ولا ربح متوقّع.')}</p>;
  }
  const margin = lastCost === null || lastCost <= 0n ? null : sellPrice - lastCost;
  return (
    <>
      <p>
        {t('items.sell_price.now', 'سعر البيع الآن')}: <Num>{fmtMoney(sellPrice)}</Num> {t('purchases.per_unit', 'لكل {unit}', { unit })}
      </p>
      {lastCost !== null ? (
        <p>
          {t('items.sell_price.cost', 'كلفة آخر شراء')}: <Num>{fmtMoney(lastCost)}</Num> {t('purchases.per_unit', 'لكل {unit}', { unit })}
        </p>
      ) : null}
      {margin !== null && lastCost !== null ? (
        <p className={margin < 0n ? 'font-medium text-danger-800 dark:text-danger-100' : 'font-medium'}>
          {margin < 0n
            ? t('items.margin.loss', 'أقلّ من كلفتها بـ{diff} لكل {unit} ({pct}%).', { diff: fmtMoney(-margin), unit, pct: fmtPercent(-margin, lastCost) })
            : t('items.margin.gain', 'الربح المتوقّع {diff} لكل {unit} ({pct}% من الكلفة).', { diff: fmtMoney(margin), unit, pct: fmtPercent(margin, lastCost) })}
        </p>
      ) : null}
    </>
  );
}

/**
 * سعر الكلفة المكتوب (0016، كلمة المالك D1: «يكون اكو سعر شراء لكل مادة وايضا اكتب سعر كلفة كل مادة بعدها يعني همين اني
 * اكتبها»): سعر الشراء تلقائي من مشترياتها الفعلية (آخر شراء)، وسعر الكلفة يكتبه هو. المكتوب للتخطيط وحده — كلفة الطنّ المتوقّعة
 * في خلطات المعمل — وكلفة المخزون الفعلية من الشراء نفسه (FOUNDATION القاعدة ٢١)، فالبطاقة تقول ذلك ولا تخلط بينهما.
 */
export function CostPriceNumbers({ costPrice, lastCost, baseUnit }: { costPrice: Fils | null; lastCost: Fils | null; baseUnit: BaseUnit }) {
  const unit = baseUnitLabel(baseUnit);
  return (
    <>
      {costPrice === null ? (
        <p className="text-sm text-ink-muted">{t('item_card.cost_price.empty', 'لم يُكتب سعر كلفة لهذه المادّة، فتُحسب كلفتها المتوقّعة في خلطات المعمل بسعر آخر شراء.')}</p>
      ) : (
        <p>
          {t('item_card.cost_price.now', 'سعر الكلفة الآن')}: <Num>{fmtMoney(costPrice)}</Num> {t('purchases.per_unit', 'لكل {unit}', { unit })}
        </p>
      )}
      {lastCost !== null ? (
        <p>
          {t('item_card.cost_price.bought', 'سعر الشراء (آخر شراء، تلقائياً)')}: <Num>{fmtMoney(lastCost)}</Num> {t('purchases.per_unit', 'لكل {unit}', { unit })}
        </p>
      ) : null}
      <p className="text-xs text-ink-muted">{t('item_card.cost_price.hint', 'للتخطيط فقط: منه تُحسب كلفة الطنّ المتوقّعة في خلطات المعمل، وكلفة المخزون الفعلية من الشراء نفسه.')}</p>
    </>
  );
}

type PriceKind = 'sell' | 'cost';

/** كلمات المحرّر لكلّ سعر: المحرّر واحد (كلمة العقد «بنفس محرّر سعر البيع»)، والنصوص والأفعال لكلّ نوع. */
function priceWords(kind: PriceKind, unit: string) {
  return kind === 'sell'
    ? {
        title: t('items.sell_price', 'سعر البيع'),
        set: t('items.sell_price.set', 'اكتب سعر البيع'),
        label: t('items.sell_price.for', 'سعر البيع لكل {unit} (اختياري)', { unit }),
        clear: t('items.sell_price.clear', 'اتركه فارغاً لتشيل السعر، فلا تُحسب لها قيمة بيع.'),
        invalid: t('items.sell_price.invalid', 'اكتب سعر البيع بالدينار، رقماً أكبر من صفر.'),
        edit: 'edit-sell-price',
        save: 'save-sell-price',
        input: 'sell',
      }
    : {
        title: t('item_card.cost_price', 'سعر الكلفة'),
        set: t('item_card.cost_price.set', 'اكتب سعر الكلفة'),
        label: t('item_card.cost_price.for', 'سعر الكلفة لكل {unit} (اختياري)', { unit }),
        clear: t('item_card.cost_price.clear', 'اتركه فارغاً لحذف السعر، فتُحسب الخلطات بسعر آخر شراء.'),
        invalid: t('item_card.cost_price.invalid', 'اكتب سعر الكلفة بالدينار، رقماً أكبر من صفر.'),
        edit: 'edit-cost-price',
        save: 'save-cost-price',
        input: 'cost',
      };
}

/**
 * بطاقة سعر بمحرّرها — سعر البيع (0014) أو سعر الكلفة المكتوب (0016) — تُعرض لأدوار الكلفة، والتغيير لمن يدير المخازن (صلاحية
 * الدالّتين واحدة). الكتابة مشروطة بالسعر الذي شافته الشاشة (price_changed إن غيّره غيره). والسعر المحفوظ يرجع للأب من جواب
 * الخادم نفسه (ع٤): لا قراءة من جديد تطوي البطاقتين وتمسح تعديلاً جارياً في البطاقة الأخرى.
 */
function PriceCard({ kind, itemId, item, lastCost, canEdit, onSaved }: { kind: PriceKind; itemId: string; item: PurchaseItem; lastCost: Fils | null; canEdit: boolean; onSaved: (price: Fils | null) => void }) {
  const id = useId();
  const [editing, setEditing] = useState(false);
  const [text, setText] = useState('');
  const [failure, setFailure] = useState<unknown>(null);
  const [busy, setBusy] = useState(false);
  const saved = kind === 'sell' ? item.sellPrice : item.costPrice;
  const words = priceWords(kind, baseUnitLabel(item.baseUnit));
  const next = text.trim() === '' ? null : parseMoneyText(text, false);
  const bad = text.trim() !== '' && (next === null || next <= 0n);
  const save = async () => {
    setFailure(null);
    if (bad) return;
    setBusy(true);
    try {
      const price = kind === 'sell' ? await inventory.setItemSellPrice(itemId, next, saved) : await inventory.setItemCostPrice(itemId, next, saved);
      setEditing(false);
      onSaved(price);
    } catch (caught) {
      setFailure(caught);
    } finally {
      setBusy(false);
    }
  };
  const failed = failure ? describeError(failure, 'once') : null;
  return (
    <section className="card flex flex-col gap-1.5 p-4" aria-label={words.title}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="font-semibold">{words.title}</h3>
        {canEdit && !editing ? (
          <Button
            variant="secondary"
            onClick={() => {
              setText(saved === null ? '' : fmtMoney(saved));
              setEditing(true);
            }}
            data-action={words.edit}
          >
            {saved === null ? words.set : t('items.sell_price.change', 'غيّر السعر')}
          </Button>
        ) : null}
      </div>
      {editing ? (
        <form className="flex flex-col gap-3" onSubmit={noSubmit} noValidate>
          <MoneyInput id={`${id}-${words.input}`} label={words.label} hint={words.clear} error={bad ? words.invalid : null} whole={false} value={text} onChange={setText} autoFocus />
          <div className="flex flex-col-reverse gap-2 sm:flex-row">
            <Button variant="secondary" onClick={() => setEditing(false)} disabled={busy}>
              {t('confirm.cancel', 'لا، تراجع')}
            </Button>
            <Button type="submit" onClick={() => void save()} busy={busy} data-action={words.save}>
              {t('org.save', 'احفظ')}
            </Button>
          </div>
        </form>
      ) : kind === 'sell' ? (
        <SellPriceNumbers sellPrice={item.sellPrice} lastCost={lastCost} baseUnit={item.baseUnit} />
      ) : (
        <CostPriceNumbers costPrice={item.costPrice} lastCost={lastCost} baseUnit={item.baseUnit} />
      )}
      {failed ? (
        <Notice tone="danger" title={failed.title}>
          {failed.detail}
        </Notice>
      ) : null}
    </section>
  );
}

/**
 * السعران كما حفظتهما البطاقة (ع٤): من جواب الخادم، ولقراءة بعينها (قراءة جديدة تأتي بما في الخادم فتغلبهما). يحفظهما
 * ItemCardPage لا تبويب المشتريات (ج١، الملاحظة #9): التبويب يُزال من الشاشة حين يُبدَّل فتضيع حالته، فكان السعر القديم يرجع
 * والتعديل التالي يُرسله سعراً سابقاً فيرفضه الخادم price_changed.
 */
interface SavedPrices {
  of: ItemPurchases | null;
  sell?: Fils | null;
  cost?: Fils | null;
}

const NO_SAVED_PRICES: SavedPrices = { of: null };

/** السعر المحفوظ من جواب الخادم فوق القراءة التي رآها المحرّر: لقراءة أخرى يبدأ من جديد، وإلّا يُبقي السعر الآخر. */
function savePrice(current: SavedPrices, of: ItemPurchases, kind: PriceKind, price: Fils | null): SavedPrices {
  return { ...(current.of === of ? current : {}), of, [kind]: price };
}

/** المادّة بالسعرين المحفوظين من البطاقة فوق القراءة نفسها. */
export function withSavedPrices(item: PurchaseItem, saved: Pick<SavedPrices, 'sell' | 'cost'>): PurchaseItem {
  return { ...item, sellPrice: saved.sell !== undefined ? saved.sell : item.sellPrice, costPrice: saved.cost !== undefined ? saved.cost : item.costPrice };
}

/**
 * تبويب المشتريات بصفحاته: المخزن فارغ = كل مخازن النطاق. الصفحة الأولى تقرؤها البطاقة نفسها (first) لأنّ سطر «صُنعت في المعمل»
 * فوق التبويبات منها، فلا قراءتان. والسعران المحفوظان من البطاقة أيضاً (saved، ج١)، فيبقيان بعد تبديل التبويب.
 */
function PurchasesTab({
  first,
  itemId,
  warehouseId,
  costs,
  canManage,
  saved,
  onSaved,
}: {
  first: LoadState<ItemPurchases>;
  itemId: string;
  warehouseId: string;
  costs: boolean;
  canManage: boolean;
  saved: SavedPrices;
  onSaved: (of: ItemPurchases, kind: PriceKind, price: Fils | null) => void;
}) {
  const [pages, setPages] = useState<ItemPurchases[]>([]);
  const [more, setMore] = useState<More>({ busy: false, error: null });
  // غلاف جدول المشتريات المخفيّ بالهاتف: «إكسل» و«PDF» فوق البطاقات تصدّره بخصائص شريطه (PhoneExport، مراجعة المرحلة ٢ X4).
  const tableBox = useRef<HTMLDivElement>(null);
  if (first.error) return <LoadFailed what={t('purchases.what', 'مشتريات المادّة')} error={first.error} onRetry={first.retry} />;
  if (!first.data) return <p role="status" className="text-sm text-ink-muted">{t('page.loading', 'جارٍ الفتح…')}</p>;
  const data = first.data;
  const item = withSavedPrices(data.item, saved.of === data ? saved : {});
  const savedFor = (kind: PriceKind) => (price: Fils | null) => onSaved(data, kind, price);
  const made = Boolean(data.lastProduction);
  const all = [data, ...pages];
  const rows = all.flatMap((page) => page.rows);
  const next = all.at(-1)?.next ?? null;
  const loadMore = () => {
    if (!next) return;
    setMore({ busy: true, error: null });
    inventory.loadItemPurchases(itemId, warehouseId || null, next).then(
      (page) => {
        setPages((current) => [...current, page]);
        setMore({ busy: false, error: null });
      },
      (error: unknown) => setMore({ busy: false, error }),
    );
  };
  // التصدير (عقد المرحلة ٢ «ت»): باقي المشتريات بالقارئ نفسه ثمّ تُرسم كلّها (flushSync)؛ و«المزيد» مشغولٌ أثناءه فلا تُلصق صفحةٌ مرّتين.
  const exportAll = async () => {
    if (more.busy) throw new Error('export_busy');
    setMore({ busy: true, error: null });
    try {
      const list: ItemPurchases[] = [];
      for (let after = next; after; ) {
        const page = await inventory.loadItemPurchases(itemId, warehouseId || null, after);
        list.push(page);
        after = page.next;
      }
      flushSync(() => setPages([...pages, ...list]));
    } finally {
      setMore({ busy: false, error: null });
    }
  };
  // نطاق الجدول: المادّة (عنوان الصفحة لا يسمّيها) والمخزن أو كلّ المخازن.
  const exportScope = [data.item.name, data.warehouse?.name ?? t('export.scope.stores', 'كلّ مخازنك')].join(' · ');
  const lastCost = rows[0]?.money?.unitCost ?? null;
  return (
    <div className="flex flex-col gap-3">
      {costs ? (
        <div className="grid gap-3 sm:grid-cols-2">
          <PriceCard kind="sell" itemId={itemId} item={item} lastCost={lastCost} canEdit={canManage} onSaved={savedFor('sell')} />
          <PriceCard kind="cost" itemId={itemId} item={item} lastCost={lastCost} canEdit={canManage} onSaved={savedFor('cost')} />
        </div>
      ) : null}
      <LastPurchase rows={rows} />
      <PhoneExport table={tableBox} />
      <ul className="flex flex-col gap-2 sm:hidden">
        {rows.map((row) => (
          <PurchaseCard key={row.lotId} row={row} />
        ))}
        {rows.length === 0 ? <li className="card p-4 text-center text-sm text-ink-muted">{purchasesEmpty(made)}</li> : null}
      </ul>
      <div ref={tableBox} className="hidden sm:block">
        <PurchasesTable rows={rows} costs={costs} made={made} exporting={{ exportScope, exportAll }} />
      </div>
      <PageFooter shown={rows.length} total={data.total} next={Boolean(next)} busy={more.busy} error={more.error} what={t('purchases.what', 'مشتريات المادّة')} onMore={loadMore} action="more-purchases" />
    </div>
  );
}

/** تبويبا «الوجبات المتبقّية» و«الحركات» (الموجودان كما هما) ومعلومات المادّة: الحركات ما تنقرا إلا بتبويبها. */
function Card({ itemId, warehouseId, place, costs, only }: { itemId: string; warehouseId: string; place: string; costs: boolean; only: 'lots' | 'moves' }) {
  const loadLots = useCallback(() => inventory.loadItemLots(itemId, warehouseId), [itemId, warehouseId]);
  const loadMoves = useCallback(() => (only === 'moves' ? inventory.loadItemMoves(itemId, warehouseId) : Promise.resolve(null)), [itemId, warehouseId, only]);
  const loadValues = useCallback(() => (costs ? inventory.loadItemLotValues(itemId, warehouseId) : Promise.resolve(null)), [itemId, warehouseId, costs]);
  const loadUnits = useCallback(() => inventory.listItemUnits(itemId), [itemId]);
  const lots = useLoad(loadLots, `${itemId}:${warehouseId}`);
  const moves = useLoad(loadMoves, `${itemId}:${warehouseId}:${only}`);
  const values = useLoad(loadValues, `${itemId}:${warehouseId}:${costs}`);
  const units = useLoad(loadUnits, itemId);
  // الصفحات بعد الأولى: الدفعات وقيمها بنفس مؤشّر الدفعة (item_lots_value بترتيب item_lots_qty)، والحركات بعد آخر رقم.
  const [lotPages, setLotPages] = useState<{ lots: ItemLots; values: ReadonlyMap<string, LotValue> | null }[]>([]);
  const [movePages, setMovePages] = useState<ItemMoves[]>([]);
  const [moreLots, setMoreLots] = useState<More>({ busy: false, error: null });
  const [moreMoves, setMoreMoves] = useState<More>({ busy: false, error: null });
  if (lots.error) return <LoadFailed what={t('stock.lots.what', 'وجبات المادّة')} error={lots.error} onRetry={lots.retry} />;
  if (!lots.data) return <p role="status" className="text-sm text-ink-muted">{t('page.loading', 'جارٍ الفتح…')}</p>;
  const item = lots.data.item;
  const named = countName(item, units.data);
  const allLots = [lots.data, ...lotPages.map((page) => page.lots)];
  const lastLots = allLots.at(-1);
  const lotValues = costs && values.data ? new Map([...values.data, ...lotPages.flatMap((page) => (page.values ? [...page.values] : []))]) : null;
  const allMoves = moves.data ? [moves.data, ...movePages] : [];
  const lastMoves = allMoves.at(-1);
  const loadMoreLots = () => {
    const after = lastLots?.next;
    if (!after) return;
    setMoreLots({ busy: true, error: null });
    Promise.all([inventory.loadItemLots(itemId, warehouseId, after), costs ? inventory.loadItemLotValues(itemId, warehouseId, after) : Promise.resolve(null)]).then(
      ([page, pageValues]) => {
        setLotPages((current) => [...current, { lots: page, values: pageValues }]);
        setMoreLots({ busy: false, error: null });
      },
      (error: unknown) => setMoreLots({ busy: false, error }),
    );
  };
  const loadMoreMoves = () => {
    const after = lastMoves?.next;
    if (after === null || after === undefined) return;
    setMoreMoves({ busy: true, error: null });
    inventory.loadItemMoves(itemId, warehouseId, after).then(
      (page) => {
        const next = moves.data ? appendMovesPage([moves.data, ...movePages], page) : null;
        setMoreMoves({ busy: false, error: null });
        if (next) {
          setMovePages(next.slice(1));
          return;
        }
        setMovePages([]);
        moves.retry();
        toast({ tone: 'info', title: movesShiftedText() });
      },
      (error: unknown) => setMoreMoves({ busy: false, error }),
    );
  };
  // التصدير (عقد المرحلة ٢ «ت»): باقي الوجبات (وقيمها) أو الحركات بالقارئ نفسه ثمّ تُرسم كلّها (flushSync)؛ و«المزيد» مشغولٌ أثناءه فلا تُلصق
  // صفحةٌ مرّتين، والحركات المنزاحة (appendMovesPage) تُقرأ من أوّلها كـ«المزيد» ويُعاد التصدير بعدها. والنطاق المادّة والمخزن.
  const exportScope = [item.name, place].filter(Boolean).join(' · ');
  const exportLots = async () => {
    if (moreLots.busy) throw new Error('export_busy');
    setMoreLots({ busy: true, error: null });
    try {
      const loaded: typeof lotPages = [];
      for (let after = lastLots?.next ?? null; after; ) {
        const [page, pageValues] = await Promise.all([inventory.loadItemLots(itemId, warehouseId, after), costs ? inventory.loadItemLotValues(itemId, warehouseId, after) : Promise.resolve(null)]);
        loaded.push({ lots: page, values: pageValues });
        after = page.next;
      }
      flushSync(() => setLotPages([...lotPages, ...loaded]));
    } finally {
      setMoreLots({ busy: false, error: null });
    }
  };
  const exportMoves = async () => {
    if (moreMoves.busy) throw new Error('export_busy');
    setMoreMoves({ busy: true, error: null });
    try {
      let list = moves.data ? [moves.data, ...movePages] : [];
      for (let after = list.at(-1)?.next ?? null; after !== null; ) {
        const page = await inventory.loadItemMoves(itemId, warehouseId, after);
        const joined = appendMovesPage(list, page);
        if (!joined) {
          setMovePages([]);
          moves.retry();
          toast({ tone: 'info', title: movesShiftedText() });
          throw new Error('export_stale');
        }
        list = joined;
        after = page.next;
      }
      flushSync(() => setMovePages(list.slice(1)));
    } finally {
      setMoreMoves({ busy: false, error: null });
    }
  };
  return (
    <div className="flex flex-col gap-4">
      <dl className="card grid grid-cols-1 gap-3 p-4 sm:grid-cols-4">
        <div>
          <dt className="text-sm text-ink-muted">{t('stock.item.kind', 'النوع')}</dt>
          <dd>{itemKindLabel(item.kind)}</dd>
        </div>
        <div>
          <dt className="text-sm text-ink-muted">{t('stock.item.base', 'تُعدّ')}</dt>
          <dd>{named ? t('stock.item.count_name', '{how}، والوحدة «{name}»', { how: countingLabel(item.baseUnit), name: named }) : countingLabel(item.baseUnit)}</dd>
        </div>
        <div>
          <dt className="text-sm text-ink-muted">{t('stock.item.min', 'الحدّ الأدنى')}</dt>
          <dd>{item.minQty !== null ? fmtQty(item.minQty, item.baseUnit, named ? { pieceLabel: named } : {}).main : '—'}</dd>
        </div>
        <div>
          <dt className="text-sm text-ink-muted">{t('stock.item.density', 'الكثافة (كغم/لتر)')}</dt>
          <dd>{item.density !== null ? <bdi dir="ltr">{fmtScaledCell(item.density, 4, 4)}</bdi> : '—'}</dd>
        </div>
        <div className="sm:col-span-4">
          <dt className="text-sm text-ink-muted">{t('stock.item.packs', 'وحدات التعبئة')}</dt>
          <dd>{units.error ? t('stock.item.packs_failed', 'تعذّر تحميلها') : units.data ? units.data.filter((u) => !u.archived).map((u) => u.label).join(t('list.separator', '، ')) || '—' : '…'}</dd>
        </div>
      </dl>
      {only === 'lots' ? (
      <section className="flex flex-col gap-2">
        <h2 className="font-semibold">{t('stock.lots.title', 'الوجبات')}</h2>
        {costs && values.error ? <LoadFailed what={t('stock.values.what', 'قيم المخزون')} error={values.error} onRetry={values.retry} /> : null}
        <LotsTable lots={allLots.flatMap((page) => page.rows)} values={lotValues} baseUnit={item.baseUnit} unitLabel={unitName(item.baseUnit, named)} exporting={{ exportScope, exportAll: exportLots }} />
        <PageFooter
          shown={allLots.reduce((sum, page) => sum + page.rows.length, 0)}
          total={lots.data.total}
          next={Boolean(lastLots?.next)}
          busy={moreLots.busy}
          error={moreLots.error}
          what={t('stock.lots.what', 'وجبات المادّة')}
          onMore={loadMoreLots}
          action="more-lots"
        />
      </section>
      ) : null}
      {only === 'moves' ? (
      <section className="flex flex-col gap-2">
        <h2 className="font-semibold">{t('stock.ledger.title', 'دفتر المادّة')}</h2>
        {moves.error ? (
          <LoadFailed what={t('stock.moves.what', 'حركات المادّة')} error={moves.error} onRetry={moves.retry} />
        ) : moves.data ? (
          <>
            <MovesTable moves={allMoves.flatMap((page) => page.rows)} baseUnit={item.baseUnit} unitLabel={unitName(item.baseUnit, named)} exporting={{ exportScope, exportAll: exportMoves }} />
            <PageFooter
              shown={allMoves.reduce((sum, page) => sum + page.rows.length, 0)}
              total={moves.data.total}
              next={lastMoves?.next !== null && lastMoves?.next !== undefined}
              busy={moreMoves.busy}
              error={moreMoves.error}
              what={t('stock.moves.what', 'حركات المادّة')}
              onMore={loadMoreMoves}
              action="more-moves"
            />
          </>
        ) : null}
      </section>
      ) : null}
    </div>
  );
}

export default function ItemCardPage() {
  const id = useId();
  const { id: itemId = '' } = useParams();
  const [search, setSearch] = useSearchParams();
  const session = useSession();
  const workspace = session.status === 'ready' ? session.workspace : null;
  const setup = useLoad(inventory.loadOrgSetup);
  const [picked, setPicked] = useState(search.get('wh') ?? '');
  const tab = tabOf(search.get('tab'));
  const stores = setup.data ? scopedStores(storesOf(setup.data), workspace) : [];
  const warehouseId = stores.some((store) => store.id === picked) ? picked : '';
  const costs = Boolean(workspace?.canSeeCost);
  const canManage = workspace ? can(workspace.role, 'stores.manage') : false;
  // «المخزن ببساطة» (كلمة المالك 2026-11-06): هذه البطاقة صارت «دفتر المادّة والوجبات» تحت ملفّ المادّة (/details)، والشراء من الملفّ
  // وحده («سجّل شراء»)، فلا زرّ «اشترِ كمية» هنا بعد اليوم.
  // «عدّل المادّة» (مراجعة المعمل v2، الجولة السادسة، ب٦١) لمن يعدّل المواد: الكثافة والوحدة وغيرهما تُكتب في نافذة «عدّل» من «المواد» لا
  // هنا (البطاقة تعرضها قراءةً)، فالزرّ يفتح تلك النافذة لهذه المادّة؛ ولا زرّ لمؤرشفة (لا تُعدَّل) ولا قبل قراءة المادّة.
  const loadRow = useCallback(() => (canManage ? inventory.loadItem(itemId) : Promise.resolve(null)), [itemId, canManage]);
  const row = useLoad(loadRow, `${itemId}#${canManage}`);
  // الصفحة الأولى من المشتريات تُقرأ هنا لكلّ تبويب (الملاحظة #20): منها سطر «صُنعت في المعمل» فوق التبويبات، وتبويب المشتريات
  // يعرضها كما هي بلا قراءة ثانية.
  const loadPurchases = useCallback(() => inventory.loadItemPurchases(itemId, warehouseId || null), [itemId, warehouseId]);
  const purchases = useLoad(loadPurchases, `${itemId}:${warehouseId}`);
  // السعران المحفوظان من بطاقتيهما (ج١، الملاحظة #9) هنا مع القراءة نفسها، لا في التبويب الذي يُزال حين يُبدَّل.
  const [saved, setSaved] = useState<SavedPrices>(NO_SAVED_PRICES);
  const onSavedPrice = useCallback((of: ItemPurchases, kind: PriceKind, price: Fils | null) => setSaved((current) => savePrice(current, of, kind, price)), []);
  const made = purchases.data?.lastProduction ?? null;
  const editItem = canManage && row.data && !row.data.archived ? row.data : null;
  // الرجوع إلى حيث جاء (?back=: المخزن أو دفعة المعمل)، وإلّا إلى ملفّ المادّة (كلمة المالك 2026-11-08: زرّ رجوع واضح).
  const filePath = `/inventory/items/${itemId}`;
  const back = backTarget(search.get('back'), filePath);
  return (
    <div className="flex flex-col gap-4">
      {/* الرجوع إلى حيث جاء، ورابط ملفّ المادّة بجانبه ما دام الرجوع إلى غيره (مراجعة 0020 M2): لا يضيع الطريق إلى الملفّ. */}
      <div className="flex flex-wrap items-center gap-3">
        <BackButton
          to={back}
          label={back.startsWith('/inventory/store/') ? t('back.store', 'رجوع إلى المخزن') : back.startsWith('/mill') ? t('back.mill', 'رجوع إلى المعمل') : t('back.file', 'رجوع إلى ملفّ المادّة')}
          action="back-to-file"
        />
        {back !== filePath ? (
          <Link to={filePath} className="text-sm font-medium text-brand-700 dark:text-brand-200" data-action="open-item-file">
            {t('file.back', 'ملفّ المادّة')}
          </Link>
        ) : null}
      </div>
      <PageHeader
        title={t('file.details', 'دفتر المادّة والوجبات')}
        subtitle={t('stock.card.subtitle', 'سجلّ المادّة: من اشتريتها ومتى وبأي سعر وبكم تُباع، ودفترها الداخل والخارج برصيده، ووجباتها المتبقّية.')}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {editItem ? (
              <Link
                to={`/inventory/items?${new URLSearchParams({ edit: editItem.id }).toString()}`}
                className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full border border-line-strong px-4 text-sm font-semibold hover:bg-surface-2"
                data-action="edit-item-card"
              >
                <Pencil aria-hidden="true" className="size-4" />
                {t('item_card.edit', 'عدّل المادّة')}
              </Link>
            ) : null}
          </div>
        }
      />
      {setup.error ? (
        <LoadFailed what={t('stock.stores.what', 'قائمة المخازن')} error={setup.error} onRetry={setup.retry} />
      ) : !setup.data ? null : (
        <StoreSelect
          id={`${id}-store`}
          label={t('stock.card.store', 'المخزن (اتركه فارغاً لكل مخازنك)')}
          stores={stores}
          value={warehouseId}
          onChange={(next) => {
            setPicked(next);
            setSearch(cardParams(next, tab));
          }}
        />
      )}
      {made ? <MadeInMill made={made} /> : null}
      <Segmented<ItemTab>
        label={t('stock.card.tabs', 'أقسام بطاقة المادّة')}
        options={[
          { value: 'purchases', label: t('purchases.title', 'المشتريات') },
          { value: 'moves', label: t('stock.ledger.title', 'دفتر المادّة') },
          { value: 'lots', label: t('stock.lots.title_left', 'الوجبات المتبقّية') },
        ]}
        value={tab}
        onChange={(next) => setSearch(cardParams(picked, next))}
      />
      {tab === 'purchases' ? (
        <PurchasesTab
          key={`${itemId}:${warehouseId}`}
          first={purchases}
          itemId={itemId}
          warehouseId={warehouseId}
          costs={costs}
          canManage={canManage}
          saved={saved.of !== null && saved.of === purchases.data ? saved : NO_SAVED_PRICES}
          onSaved={onSavedPrice}
        />
      ) : warehouseId ? (
        <Card key={warehouseId} itemId={itemId} warehouseId={warehouseId} place={stores.find((store) => store.id === warehouseId)?.name ?? ''} costs={costs} only={tab} />
      ) : setup.data ? (
        <Notice tone="info" title={t('stock.card.pick', 'اختر المخزن لعرض وجبات المادّة وحركاتها.')} />
      ) : null}
    </div>
  );
}
