import { decimalText } from '../../domain/decimal';
import type { FlockKind } from '../../domain/flocks';
import type { Fils, Milli } from '../../domain/money';
import { BASE_UNITS, ITEM_KINDS, WAREHOUSE_KINDS, type ItemKind, type WarehouseKind } from '../../domain/stores';
import type { BaseUnit } from '../../domain/units';
import { call } from './core';
import { arr, bool, count, filsOf, moneyOf, obj, oneOf, optStr, qtyOf, RowShapeError, scaled, str } from './inventory';
import { arrangeOf, colorsOf, markOf, stateOf, type ItemMark, type StockState, type StoreColors } from './storeMarks';

// «المخزن ببساطة» (0017، كلمة المالك 2026-11-06: «لما اجي اكتب اسم مادة… راح ينفتحلي ملف الذرة بشكل بطاقة… هذا الملف يسجلي بالضبط
// كل شراء»): بطاقات المواد (items_overview)، وملفّ المادّة (item_file)، والشراء بدالّة واحدة تُحفظ فوراً (record_purchase) بدل ورقة
// الاستلام المقسومة بين الأمين والمحاسب. ملف كسول بحزمة شاشات المخزون (والمعمل يقرأ منه «عندك»)، وindex ما يصدّره (write-guard).
// الأرقام نصوص عشرية بالسلك (E3): الكمية بالآلاف (Milli) والمال بالفلس (Fils). والمال يظهر لأدوار الكلفة ولمن يسجّل الشراء
// (purchase.record، ومنهم الأمين: كلمة المالك «والأمين يرى أسعار الشراء والبيع»)، ويغيب مفتاحه كلّه لغيرهم فالشاشة تقرؤه ولا تفترضه.

type Row = Record<string, unknown>;

/** علامة منطقية جديدة (0020): غيابها (جواب خادم قبلها) = false، وحضورها منطقيّ إجباراً. */
const flagOr = (row: Row, field: string, absent: boolean): boolean => (row[field] === undefined ? absent : bool(row, field));

/** عدد صحيح غير سالب إجباري من الخادم. */
const nat = (row: Row, field: string): number => {
  const value = count(row, field);
  if (value === null) throw new RowShapeError(field);
  return value;
};

export type Payment = 'credit' | 'cash';
const PAYMENTS: readonly Payment[] = ['credit', 'cash'];

// ─── بطاقات المواد ─────────────────────────────────────────────────────────────────────────────────────────────

export interface OverviewMoney {
  /** سعر البيع الحالي لوحدة الأساس (سعر آخر شراء كُتب له سعر)، أو null. */
  sellPrice: Fils | null;
  /** متوسّط سعر الشراء لوحدة الأساس (من الخادم بمرتبتين)، أو null بلا شراء. */
  avgUnitPrice: Fils | null;
}

export interface OverviewItem {
  id: string;
  name: string;
  kind: ItemKind;
  baseUnit: BaseUnit;
  /** الموجود الآن بمخازن النطاق، بوحدة الأساس. */
  onHand: Milli;
  /** مجموع ما اشتُري (وجبات الشراء الجذر المرحَّلة بمخازن النطاق). */
  purchased: Milli;
  lastPurchaseOn: string | null;
  /** مشتريات دخلت بلا سعر ولم يُكمَّل سعرها (0020)؛ 0 من جواب قبلها. */
  unpricedCount: number;
  /** null: المال مخفيّ عن هذا الدور. */
  money: OverviewMoney | null;
  /** لونها باليد وحدّ قلّتها (0040)، أو null. */
  mark: ItemMark | null;
  /** نافدة أو قليلة بما عندك الآن (0040)، أو null. */
  state: StockState | null;
}

export interface ItemsOverview {
  today: string;
  /** can('purchase.record') من الخادم: «سجّل شراء». */
  canRecord: boolean;
  /** can('item.create') من الخادم: «أضف مادّة». */
  canAddItem: boolean;
  /** «لوّن تلقائيّاً» ولونا القلّة والنفاد (0040). */
  colors: StoreColors;
  /** can('stores.manage'): «رتّب» (0040). */
  canArrange: boolean;
  /** بترتيب القسم الذي اختاره (0040)، ثمّ التصنيف ثمّ الاسم. */
  items: readonly OverviewItem[];
}

export function parseItemsOverview(value: unknown): ItemsOverview {
  const json = obj(value, 'items_overview');
  return {
    today: str(json, 'today'),
    canRecord: bool(json, 'can_record'),
    canAddItem: bool(json, 'can_add_item'),
    colors: colorsOf(json),
    canArrange: arrangeOf(json),
    items: arr(json.items, 'items').map((entry) => {
      const row = obj(entry, 'items');
      const money = moneyOf(row);
      return {
        id: str(row, 'id'),
        name: str(row, 'name'),
        kind: oneOf(row, 'kind', ITEM_KINDS),
        baseUnit: oneOf(row, 'base_unit', BASE_UNITS),
        onHand: qtyOf(row, 'on_hand_qty'),
        purchased: qtyOf(row, 'purchased_qty'),
        lastPurchaseOn: optStr(row, 'last_purchase_on'),
        unpricedCount: row.unpriced_count === undefined ? 0 : nat(row, 'unpriced_count'),
        money: money ? { sellPrice: scaled(money, 'sell_price', 2), avgUnitPrice: scaled(money, 'avg_unit_price', 2) } : null,
        mark: markOf(row),
        state: stateOf(row),
      };
    }),
  };
}

/** كلّ المواد الفعّالة بأرقامها، بقراءة واحدة (بطاقات المخزن، و«عندك» في منتقيات المعمل). */
export async function loadItemsOverview(): Promise<ItemsOverview> {
  return parseItemsOverview(await call<unknown>('items_overview', {}));
}

// ─── ملفّ المادّة ───────────────────────────────────────────────────────────────────────────────────────────────

export interface FileItem {
  id: string;
  name: string;
  kind: ItemKind;
  baseUnit: BaseUnit;
  /** كغم/لتر بوحدة ١/١٠٠٠٠، للسائل بس. */
  density: bigint | null;
  archived: boolean;
  /** تتبّع تاريخ الانتهاء: الشراء يطلب «تاريخ الانتهاء» (مراجعة الجولة الأولى، م٣). */
  tracksExpiry: boolean;
  /** نسخة المادّة (0020): الحذف والإخفاء بشرطها؛ null من جواب قبلها. */
  version: number | null;
}

/** أين المادّة الآن بمخازن النطاق (0020): الرصيد، والمتاح غير المنتهي (البيع والتحويل والنقل منه)، والمنتهي. */
export interface FileStore {
  warehouseId: string;
  name: string;
  kind: WarehouseKind;
  qty: Milli;
  available: Milli;
  expired: Milli;
}

/** مخزن للمادّة فيه حركة (0022): لقسم «حركات المادّة» في الملفّ، ولو صار رصيدها فيه صفراً. */
export interface FileMoveStore {
  warehouseId: string;
  name: string;
  kind: WarehouseKind;
  qty: Milli;
}

/** مخزن فعّال يقبل نوع المادّة (0020): وجهات «انقل». */
export interface FileTarget {
  warehouseId: string;
  name: string;
  kind: WarehouseKind;
}

export interface FileMoney {
  /** مجموع مبالغ الشراء (بالدينار الصحيح من الخادم). */
  purchasedValue: Fils;
  avgUnitPrice: Fils | null;
  sellPrice: Fils | null;
  lastUnitPrice: Fils | null;
}

export interface FilePurchaseMoney {
  /** سعر الشراء لوحدة الأساس؛ null لشراء دخل بلا سعر (0020). */
  unitPrice: Fils | null;
  /** مبلغ السطر بالدينار الصحيح. */
  lineTotal: Fils;
  /** سعر البيع المكتوب مع هذا الشراء، أو null (والشراء القديم من ورقة الاستلام بلا سعر بيع). */
  sellPrice: Fils | null;
  /** على السطر تصحيح سعر مرحَّل: المجموع وسعر الشراء من آخر تصحيح (م٢)، والشاشة تقول «مصحَّح». */
  corrected: boolean;
}

export interface FilePurchase {
  lineId: string;
  docId: string;
  docNo: string;
  receivedOn: string;
  partyId: string;
  partyName: string;
  warehouseName: string;
  /** بوحدة أساس المادّة. */
  qty: Milli;
  payment: Payment;
  /** false: دخل بلا سعر ولم يُكمَّل بعد (0020)، فالسطر «بلا سعر». */
  priced: boolean;
  /** «أكمل السعر» لهذا السطر (لمن يسجّل الشراء وبنطاق دفتره). */
  canPrice: boolean;
  money: FilePurchaseMoney | null;
}

export interface ItemFile {
  today: string;
  canRecord: boolean;
  /** can('stores.manage'): «عدّل المادّة». */
  canEdit: boolean;
  /** «احذف» (0020): لمن يدير المخازن ولمادّة لم تُستعمل قطّ؛ وإلّا «أخفِ». */
  canDelete: boolean;
  /** أين استُعملت المادّة («لها مشتريات»…)، لسبب «أخفِ» بدل «احذف». */
  uses: readonly string[];
  /** «حوّل» و«انقل» و«بِع» بحكم الخادم (الدور، والمادّة فعّالة بموجود، ونوعها). */
  canConvert: boolean;
  canTransfer: boolean;
  canSell: boolean;
  /** «أكمل السعر» لسطر واحد على الأقلّ، وعدد المشتريات بلا سعر. */
  canPrice: boolean;
  unpricedCount: number;
  item: FileItem;
  stores: readonly FileStore[];
  /** مخازن حركات المادّة (0022 move_stores)؛ null من خادم قبل 0022، فيُستعمل stores. */
  moveStores: readonly FileMoveStore[] | null;
  transferTargets: readonly FileTarget[];
  onHand: Milli;
  purchased: Milli;
  purchasesCount: number;
  money: FileMoney | null;
  /** المرحَّل وحده، الأحدث أوّلاً، 200 صفّاً كحدّ أقصى. */
  purchases: readonly FilePurchase[];
  /** بعد الـ200 مشتريات أقدم لم تُرسل. */
  more: boolean;
  /**
   * الصناديق الفعّالة لنافذة «سجّل شراء» من الخادم (لمن يسجّل الشراء؛ وفارغة لغيره): الأمين لا يقرأ جدول الصناديق (سياسة
   * can_see_accounts المقيِّدة)، فالخادم يرسلها مع الملفّ. null: الجواب بلا المفتاح، فتُقرأ الصناديق من جدولها.
   */
  cashAccounts: readonly { id: string; name: string }[] | null;
}

export function parseItemFile(value: unknown): ItemFile {
  const json = obj(value, 'item_file');
  const item = obj(json.item, 'item');
  const money = moneyOf(json);
  return {
    today: str(json, 'today'),
    canRecord: bool(json, 'can_record'),
    canEdit: bool(json, 'can_edit'),
    item: {
      id: str(item, 'id'),
      name: str(item, 'name'),
      kind: oneOf(item, 'kind', ITEM_KINDS),
      baseUnit: oneOf(item, 'base_unit', BASE_UNITS),
      density: scaled(item, 'density_kg_per_l', 4),
      archived: bool(item, 'archived'),
      tracksExpiry: bool(item, 'tracks_expiry'),
      version: item.version === undefined ? null : nat(item, 'version'),
    },
    canDelete: flagOr(json, 'can_delete', false),
    uses: json.uses === undefined ? [] : arr(json.uses, 'uses').map((use) => {
      if (typeof use !== 'string' || use === '') throw new RowShapeError('uses');
      return use;
    }),
    canConvert: flagOr(json, 'can_convert', false),
    canTransfer: flagOr(json, 'can_transfer', false),
    canSell: flagOr(json, 'can_sell', false),
    canPrice: flagOr(json, 'can_price', false),
    unpricedCount: json.unpriced_count === undefined ? 0 : nat(json, 'unpriced_count'),
    stores:
      json.stores === undefined
        ? []
        : arr(json.stores, 'stores').map((entry) => {
            const row = obj(entry, 'stores');
            return { warehouseId: str(row, 'warehouse_id'), name: str(row, 'name'), kind: oneOf(row, 'kind', WAREHOUSE_KINDS), qty: qtyOf(row, 'qty'), available: qtyOf(row, 'available'), expired: qtyOf(row, 'expired') };
          }),
    moveStores:
      json.move_stores === undefined || json.move_stores === null
        ? null
        : arr(json.move_stores, 'move_stores').map((entry) => {
            const row = obj(entry, 'move_stores');
            return { warehouseId: str(row, 'warehouse_id'), name: str(row, 'name'), kind: oneOf(row, 'kind', WAREHOUSE_KINDS), qty: qtyOf(row, 'qty') };
          }),
    transferTargets:
      json.transfer_targets === undefined
        ? []
        : arr(json.transfer_targets, 'transfer_targets').map((entry) => {
            const row = obj(entry, 'transfer_targets');
            return { warehouseId: str(row, 'warehouse_id'), name: str(row, 'name'), kind: oneOf(row, 'kind', WAREHOUSE_KINDS) };
          }),
    onHand: qtyOf(json, 'on_hand_qty'),
    purchased: qtyOf(json, 'purchased_qty'),
    purchasesCount: nat(json, 'purchases_count'),
    money: money
      ? {
          purchasedValue: filsOf(money, 'purchased_value'),
          avgUnitPrice: scaled(money, 'avg_unit_price', 2),
          sellPrice: scaled(money, 'sell_price', 2),
          lastUnitPrice: scaled(money, 'last_unit_price', 2),
        }
      : null,
    purchases: arr(json.purchases, 'purchases').map((entry) => {
      const row = obj(entry, 'purchases');
      const rowMoney = moneyOf(row);
      return {
        lineId: str(row, 'line_id'),
        docId: str(row, 'doc_id'),
        docNo: str(row, 'doc_no'),
        receivedOn: str(row, 'received_on'),
        partyId: str(row, 'party_id'),
        partyName: str(row, 'party_name'),
        warehouseName: str(row, 'warehouse_name'),
        qty: qtyOf(row, 'qty'),
        payment: oneOf(row, 'payment', PAYMENTS),
        priced: flagOr(row, 'priced', true),
        canPrice: flagOr(row, 'can_price', false),
        // سعر الوحدة null لسطر بلا سعر وحده (0020)؛ والمسعَّر يُلزمه كما كان.
        money: rowMoney
          ? {
              unitPrice: flagOr(row, 'priced', true) ? filsOf(rowMoney, 'unit_price') : scaled(rowMoney, 'unit_price', 2),
              lineTotal: filsOf(rowMoney, 'line_total'),
              sellPrice: scaled(rowMoney, 'sell_price', 2),
              corrected: bool(rowMoney, 'corrected'),
            }
          : null,
      };
    }),
    more: bool(json, 'more'),
    cashAccounts:
      json.cash_accounts === undefined
        ? null
        : arr(json.cash_accounts, 'cash_accounts').map((entry) => {
            const row = obj(entry, 'cash_accounts');
            return { id: str(row, 'id'), name: str(row, 'name') };
          }),
  };
}

export async function loadItemFile(itemId: string): Promise<ItemFile> {
  return parseItemFile(await call<unknown>('item_file', { p_item: itemId }));
}

// ─── سجّل شراء ──────────────────────────────────────────────────────────────────────────────────────────────────

/**
 * معرّفات الشراء ومرجعه: تولد بالجهاز مرّة لكلّ نافذة شراء، وتبقى نفسها لكلّ إعادة حتى تُعرف النتيجة (FOUNDATION ٥١٩): الخادم يرجّع
 * النتيجة المحفوظة للمرجع نفسه، ويعرف ورقة الاستلام بمعرّفها (المحتوى نفسه = النتيجة نفسها، وغيره id_conflict)، فلا شراء مرّتين.
 */
export interface PurchaseIds {
  clientRef: string;
  receiptId: string;
  lineId: string;
}

export function newPurchaseIds(): PurchaseIds {
  return { clientRef: crypto.randomUUID(), receiptId: crypto.randomUUID(), lineId: crypto.randomUUID() };
}

export interface PurchaseInput {
  itemId: string;
  partyId: string;
  /** YYYY-MM-DD. */
  receivedOn: string;
  /** بوحدة أساس المادّة. */
  qty: Milli;
  /** سعر الشراء لوحدة الأساس، أو null: «يدخل وأكمّل السعر بعدين» (0020، كلمة المالك 2026-11-08) — والشراء بلا سعر بالدين وحده. */
  unitPrice: Fils | null;
  sellPrice: Fils | null;
  payment: Payment;
  /** للنقد بس. */
  cashAccountId: string | null;
  /** null: الخادم يختار مخزن المادّة الوحيد (وstore_required إن كانت لها أكثر من مخزن). */
  warehouseId: string | null;
  /** YYYY-MM-DD لمادّة تتبّع الانتهاء، وnull لغيرها (م٣). */
  expiryOn: string | null;
  /** لحظة الفقس (ISO) للأفراخ وحدها، وnull لغيرها (م٣). */
  bornAt: string | null;
}

export interface RecordedPurchase {
  id: string;
  docNo: string;
  lineId: string;
  lotId: string;
  itemId: string;
  warehouseId: string;
  warehouseName: string;
  receivedOn: string;
  qty: Milli;
  payment: Payment;
  partyId: string;
  partyName: string;
  /** false: دخل بلا سعر (0020)؛ يُكمَّل من الملفّ. */
  priced: boolean;
  /** null لو رجعت النتيجة المحفوظة مقنَّعة (إعادة بالمرجع نفسه). سعر الوحدة null للشراء بلا سعر. */
  money: { unitPrice: Fils | null; lineTotal: Fils; sellPrice: Fils | null; paidNow: Fils } | null;
}

export function parseRecordPurchase(value: unknown): RecordedPurchase {
  const json = obj(value, 'record_purchase');
  const money = moneyOf(json);
  return {
    id: str(json, 'id'),
    docNo: str(json, 'doc_no'),
    lineId: str(json, 'line_id'),
    lotId: str(json, 'lot_id'),
    itemId: str(json, 'item_id'),
    warehouseId: str(json, 'warehouse_id'),
    warehouseName: str(json, 'warehouse_name'),
    receivedOn: str(json, 'received_on'),
    qty: qtyOf(json, 'qty'),
    payment: oneOf(json, 'payment', PAYMENTS),
    partyId: str(json, 'party_id'),
    partyName: str(json, 'party_name'),
    priced: flagOr(json, 'priced', true),
    money: money
      ? {
          unitPrice: flagOr(json, 'priced', true) ? filsOf(money, 'unit_price') : scaled(money, 'unit_price', 2),
          lineTotal: filsOf(money, 'line_total'),
          sellPrice: scaled(money, 'sell_price', 2),
          paidNow: filsOf(money, 'paid_now'),
        }
      : null,
  };
}

/** الشراء كلّه بمعاملة واحدة: ورقة الاستلام وسطرها ومبلغها وترحيلها (الدفعة والحركة وقيد المورّد، وحركة الصندوق للنقد). */
export async function recordPurchase(ids: PurchaseIds, input: PurchaseInput): Promise<RecordedPurchase> {
  return parseRecordPurchase(
    await call<unknown>('record_purchase', {
      p_client_ref: ids.clientRef,
      p_receipt_id: ids.receiptId,
      p_line_id: ids.lineId,
      p_item: input.itemId,
      p_party: input.partyId,
      p_received_on: input.receivedOn,
      p_qty: decimalText(input.qty, 3),
      p_unit_price: input.unitPrice === null ? null : decimalText(input.unitPrice, 2),
      p_sell_price: input.sellPrice === null ? null : decimalText(input.sellPrice, 2),
      p_payment: input.payment,
      p_cash_account: input.payment === 'cash' ? input.cashAccountId : null,
      p_warehouse: input.warehouseId,
      // المفتاحان دائماً (null لغير المعنيّ): توقيع الدالّة باثني عشر معاملاً وزيادتين في آخره (0017، م٣).
      // المفتاحان حاضران دائماً (فارغان لغير المادّة التي تتابع الانتهاء وغير الأفراخ): مفتاح ناقص يغيّر بصمة الإعادة.
      p_expiry_on: input.expiryOn ?? null,
      p_born_at: input.bornAt ?? null,
    }),
  );
}

// ─── عمليات المخزن البسيطة (0020، كلمة المالك 2026-11-08) ──────────────────────────────────────────────────────────
// الحذف لمادّة لم يُشترَ منها ولم تتحرّك (وإلّا item_in_use و«أخفِها»)، و«أكمل السعر» لشراء دخل بلا سعر، والتحويل من مادّة إلى مادّة بالكلفة
// نفسها، والنقل من مخزن إلى مخزن بخطوة واحدة؛ ثمّ البيع (0021). كلّ واحدة نداء واحد يُحفظ فوراً بمعرّفات من الجهاز ومرجع، فالإعادة بعد
// نتيجة مجهولة بالنداء نفسه لا تُسجَّل مرّتين.

export interface OpIds {
  clientRef: string;
  docId: string;
  lineId: string;
}

export function newOpIds(): OpIds {
  return { clientRef: crypto.randomUUID(), docId: crypto.randomUUID(), lineId: crypto.randomUUID() };
}

/** حذف مادّة لم تُستعمل قطّ (stores.manage) بشرط نسختها؛ وإن كانت مستعملة يرفض الخادم item_in_use بتلميح يسمّي أين. */
export async function deleteItem(itemId: string, expectedVersion: number): Promise<void> {
  await call<unknown>('delete_item', { p_item: itemId, p_expected_version: expectedVersion });
}

export interface PriceInput {
  lineId: string;
  /** سعر الشراء لوحدة الأساس. */
  unitPrice: Fils;
  sellPrice: Fils | null;
}

export interface PricedPurchase {
  docNo: string;
  qty: Milli;
  /** صُرف منه شيء قبل السعر: كلفته «فرق سعر شراء». */
  usedBeforePricing: boolean;
  /** null لمن لا يرى المال (القناع). */
  money: { unitPrice: Fils; lineTotal: Fils } | null;
}

export function parsePricedPurchase(value: unknown): PricedPurchase {
  const json = obj(value, 'price_purchase');
  const money = moneyOf(json);
  return {
    docNo: str(json, 'doc_no'),
    qty: qtyOf(json, 'qty'),
    usedBeforePricing: bool(json, 'used_before_pricing'),
    money: money ? { unitPrice: filsOf(money, 'unit_price'), lineTotal: filsOf(money, 'line_total') } : null,
  };
}

/** «أكمل السعر» لشراء دخل بلا سعر: دين المورّد وقيمة الوجبة، وما صُرف قبله «فرق سعر شراء» (0020). */
export async function pricePurchase(clientRef: string, input: PriceInput): Promise<PricedPurchase> {
  return parsePricedPurchase(await call<unknown>('price_purchase', {
    p_client_ref: clientRef,
    p_line_id: input.lineId,
    p_unit_price: decimalText(input.unitPrice, 2),
    p_sell_price: input.sellPrice === null ? null : decimalText(input.sellPrice, 2),
  }));
}

export interface ConversionInput {
  fromItemId: string;
  /** بوحدة أساس المادّة الأولى. */
  fromQty: Milli;
  toItemId: string;
  /** بوحدة أساس المادّة الثانية. */
  toQty: Milli;
  /** YYYY-MM-DD. */
  on: string;
  fromWarehouseId: string | null;
  toWarehouseId: string | null;
}

export interface ConversionSide {
  itemName: string;
  warehouseName: string;
  qty: Milli;
  baseUnit: BaseUnit;
}

export interface RecordedConversion {
  docNo: string;
  from: ConversionSide;
  to: ConversionSide;
  /** قيمة ما انتقل (= قيمة المسحوب)، أو null لمن لا يرى الكلفة. */
  value: Fils | null;
}

export function parseRecordedConversion(value: unknown): RecordedConversion {
  const json = obj(value, 'record_conversion');
  const side = (field: 'from' | 'to'): ConversionSide => {
    const row = obj(json[field], field);
    return { itemName: str(row, 'item_name'), warehouseName: str(row, 'warehouse_name'), qty: qtyOf(row, 'qty'), baseUnit: oneOf(row, 'base_unit', BASE_UNITS) };
  };
  const money = moneyOf(json);
  return { docNo: str(json, 'doc_no'), from: side('from'), to: side('to'), value: money ? filsOf(money, 'value') : null };
}

/** «حوّل» مادّة إلى مادّة بالكلفة نفسها (ذرة ← خلطة، أكياس ← فلّ): سحب الأولى ووجبة من الثانية بقيمة المسحوب. */
export async function recordConversion(ids: OpIds, input: ConversionInput): Promise<RecordedConversion> {
  return parseRecordedConversion(await call<unknown>('record_conversion', {
    p_client_ref: ids.clientRef,
    p_doc_id: ids.docId,
    p_from_item: input.fromItemId,
    p_from_qty: decimalText(input.fromQty, 3),
    p_to_item: input.toItemId,
    p_to_qty: decimalText(input.toQty, 3),
    p_on: input.on,
    p_from_warehouse: input.fromWarehouseId,
    p_to_warehouse: input.toWarehouseId,
  }));
}

export interface TransferInput {
  itemId: string;
  qty: Milli;
  /** null: المخزن الوحيد الذي فيه المادّة. */
  fromWarehouseId: string | null;
  toWarehouseId: string;
  on: string;
}

export interface RecordedTransfer {
  docNo: string;
  qty: Milli;
  fromName: string;
  toName: string;
}

export function parseRecordedTransfer(value: unknown): RecordedTransfer {
  const json = obj(value, 'record_transfer');
  return { docNo: str(json, 'doc_no'), qty: qtyOf(json, 'qty'), fromName: str(json, 'from_warehouse_name'), toName: str(json, 'to_warehouse_name') };
}

/** «انقل» من مخزن إلى مخزن بخطوة واحدة (نواة التحويل نفسها، ويُلغى بإلغاء التحويل). */
export async function recordTransfer(ids: OpIds, input: TransferInput): Promise<RecordedTransfer> {
  return parseRecordedTransfer(await call<unknown>('record_transfer', {
    p_client_ref: ids.clientRef,
    p_doc_id: ids.docId,
    p_line_id: ids.lineId,
    p_item: input.itemId,
    p_qty: decimalText(input.qty, 3),
    p_from_warehouse: input.fromWarehouseId,
    p_to_warehouse: input.toWarehouseId,
    p_on: input.on,
  }));
}

// ─── البيع (0021) ──────────────────────────────────────────────────────────────────────────────────────────────

// «بِع» صار الفاتورة الاحترافيّة (عقد 0033، repo/sales: record_sale_v2)؛ record_sale باقية في الخادم للواجهة المنشورة قبل الدمج، ومحلّلات جوابها وقرّاؤها هنا.

export interface SaleMoney {
  unitPrice: Fils;
  lineTotal: Fils;
}

/** الكلفة والربح: لأدوار الكلفة وحدها (cost.money يغيب لغيرها). */
export interface SaleCost {
  cost: Fils;
  profit: Fils;
}

/** قراءة cost.money إن حضرت. */
const costOf = (row: Row): SaleCost | null => {
  if (row.cost === undefined || row.cost === null) return null;
  const money = moneyOf(obj(row.cost, 'cost'));
  return money ? { cost: filsOf(money, 'cost'), profit: filsOf(money, 'profit') } : null;
};

const SALE_STATUSES = ['posted', 'void'] as const;
export type SaleStatus = (typeof SALE_STATUSES)[number];

export interface RecordedSale {
  id: string;
  docNo: string;
  status: SaleStatus;
  soldOn: string;
  payment: Payment;
  partyName: string;
  warehouseName: string;
  itemName: string;
  qty: Milli;
  baseUnit: BaseUnit;
  /** تسليم بلا مقابل (المبلغ صفر). */
  free: boolean;
  /** بيع نقديّ رُدّ مبلغه (ألغِ القبض): الدفع يُقرأ بالدين بعدها (مراجعة 0021). false من جواب قبلها. */
  paymentRefunded: boolean;
  /** null لمن لا يرى المبلغ (القناع). */
  money: SaleMoney | null;
  cost: SaleCost | null;
}

export function parseRecordedSale(value: unknown): RecordedSale {
  const json = obj(value, 'record_sale');
  const money = moneyOf(json);
  return {
    id: str(json, 'id'),
    docNo: str(json, 'doc_no'),
    status: oneOf(json, 'status', SALE_STATUSES),
    soldOn: str(json, 'sold_on'),
    payment: oneOf(json, 'payment', PAYMENTS),
    partyName: str(json, 'party_name'),
    warehouseName: str(json, 'warehouse_name'),
    itemName: str(json, 'item_name'),
    qty: qtyOf(json, 'qty'),
    baseUnit: oneOf(json, 'base_unit', BASE_UNITS),
    free: bool(json, 'free'),
    paymentRefunded: flagOr(json, 'payment_refunded', false),
    money: money ? { unitPrice: filsOf(money, 'unit_price'), lineTotal: filsOf(money, 'line_total') } : null,
    cost: costOf(json),
  };
}

export interface VoidedSale {
  docNo: string;
  /** المقبوض نقداً يبقى رصيداً للجهة (FOUNDATION ٥٨٣)، أو null لمن لا يرى المال. */
  paymentKept: Fils | null;
}

export function parseVoidedSale(value: unknown): VoidedSale {
  const json = obj(value, 'void_sale');
  const money = moneyOf(json);
  return { docNo: str(json, 'doc_no'), paymentKept: money ? filsOf(money, 'payment_kept') : null };
}

/** إلغاء البيع (void): البضاعة ترجع لوجباتها وقيد الفاتورة يُعكس، والمقبوض نقداً يبقى رصيداً للجهة. */
export async function voidSale(clientRef: string, saleId: string, reason: string): Promise<VoidedSale> {
  return parseVoidedSale(await call<unknown>('void_sale', { p_sale_id: saleId, p_reason: reason, p_client_ref: clientRef }));
}

/** دفع الفاتورة كما يقوله الخادم: نقد كلّه أو دين كلّه، ومنذ 0033 جزء نقداً (partial) أو من أكثر من صندوق (mixed). */
export type SalePayment = 'cash' | 'credit' | 'partial' | 'mixed';
const SALE_PAYMENTS: readonly SalePayment[] = ['cash', 'credit', 'partial', 'mixed'];

/** مال صفّ الفاتورة: الصافي والمدفوع الآن والدين والخصم (0033)، والسعر لسطر واحد بوحدة الأساس (0021) أو null لفاتورة بعدّة سطور. */
export interface SaleRowMoney {
  unitPrice: Fils | null;
  /** الصافي (مبلغ الفاتورة). */
  lineTotal: Fils;
  paid: Fils;
  /** الدين عند البيع (الصافي − المدفوع الآن؛ صفر للملغاة). */
  debt: Fils;
  /** الباقي على الفاتورة الآن بعد كلّ قبض لاحق (open، مراجعة 0033 A1)؛ = الدين في شكل 0021. */
  open: Fils;
  discountTotal: Fils;
  /** ما طرحته المرتجعات من دينها (return_credit، 0046؛ 0 قبلها): الحالة تُقرأ منه مع الباقي (docKit.saleTone). */
  returnCredit: Fils;
}

export interface SaleRow {
  id: string;
  docNo: string;
  soldOn: string;
  status: SaleStatus;
  payment: SalePayment;
  partyName: string;
  /** معرّف الجهة (party_id)، أو null من جواب بلاه: «حسب الزبون» يفتح فواتيره به (تصميم المبيعات ٧). */
  partyId: string | null;
  /** اسم المادّة الأولى. */
  itemName: string;
  /** عدد سطور الفاتورة (1 لفاتورة 0021). */
  lineCount: number;
  /** عدد الموادّ المختلفة في الفاتورة (items_count): المادّة نفسها بسطرين مادّة واحدة (مراجعة 0033 D8). */
  itemCount: number;
  /** زبون نقديّ بلا اسم (0033). */
  walkIn: boolean;
  /** الكمية بوحدة الأساس لفاتورة بسطر واحد، أو null لعدّة سطور (وحدات مختلفة). */
  qty: Milli | null;
  baseUnit: BaseUnit | null;
  free: boolean;
  /** رُدّ المقبوض كلّه (كلّ السيقان، مراجعة 0033 A3؛ الدفع يُقرأ بالدين). */
  paymentRefunded: boolean;
  /** «ألغِ» لهذه الفاتورة بفحوص void_sale نفسها (0033)، أو null لشكل 0021 (علم الصفحة). */
  canVoid: boolean | null;
  money: SaleRowMoney | null;
  cost: SaleCost | null;
  /** مجموع مرتجعاتها المرحَّلة (0046)، أو null من قاعدة قبلها. */
  returned: Fils | null;
  /** عليها مرتجع (ولو ملغى، 0046). */
  hasReturns: boolean;
}

/** المال في الصفّ نفسه أو في money منه (مكانه يقرّره دمج 0033 بالعيّنات؛ القيمة تُقرأ بصرامة). */
const rowMoney = (row: Row, money: Row | null): Row => ({ ...(money ?? {}), ...row });

/**
 * صفّ قائمة المبيعات: بشكل 0021 (سطر واحد في الجذر: المادّة والكمية والسعر والمبلغ في money، والدفع نقد كلّه أو دين كلّه) أو بشكل 0033 (lines_count
 * وwalk_in، والصافي والمدفوع والدين والخصم؛ والكمية والوحدة والسعر لسطر واحد وحده).
 */
function saleRow(row: Row): SaleRow {
  const money = moneyOf(row);
  const head = {
    id: str(row, 'id'),
    docNo: str(row, 'doc_no'),
    soldOn: str(row, 'sold_on'),
    status: oneOf(row, 'status', SALE_STATUSES),
    payment: oneOf(row, 'payment', SALE_PAYMENTS),
    partyName: str(row, 'party_name'),
    partyId: optStr(row, 'party_id'),
    itemName: str(row, 'item_name'),
    free: bool(row, 'free'),
    paymentRefunded: flagOr(row, 'payment_refunded', false),
    cost: costOf(row),
    returned: scaled(row, 'returned', 2),
    hasReturns: flagOr(row, 'has_returns', false),
  };
  // عدد السطور lines_count كما ترسله القاعدة (عيّنات sales-0033.json)؛ غيابه = صفّ 0021 بسطر واحد.
  if (row.lines_count === undefined) {
    const total = money ? filsOf(money, 'line_total') : null;
    const paid = total !== null && head.payment === 'cash' ? total : 0n;
    return {
      ...head,
      lineCount: 1,
      itemCount: 1,
      walkIn: false,
      canVoid: null,
      qty: qtyOf(row, 'qty'),
      baseUnit: oneOf(row, 'base_unit', BASE_UNITS),
      money: money && total !== null ? { unitPrice: filsOf(money, 'unit_price'), lineTotal: total, paid, debt: total - paid, open: total - paid, discountTotal: 0n, returnCredit: 0n } : null,
    };
  }
  const lineCount = nat(row, 'lines_count');
  const single = lineCount === 1 && row.qty !== undefined && row.qty !== null;
  const all = rowMoney(row, money);
  return {
    ...head,
    lineCount,
    itemCount: nat(row, 'items_count'),
    walkIn: bool(row, 'walk_in'),
    canVoid: bool(row, 'can_void'),
    qty: single ? qtyOf(row, 'qty') : null,
    baseUnit: single ? oneOf(row, 'base_unit', BASE_UNITS) : null,
    money: money
      ? { unitPrice: single ? scaled(all, 'unit_price', 2) : null, lineTotal: filsOf(all, 'total'), paid: filsOf(all, 'paid'), debt: filsOf(all, 'debt'), open: filsOf(all, 'open'), discountTotal: filsOf(all, 'discount_total'),
        returnCredit: all.return_credit === undefined || all.return_credit === null ? 0n : filsOf(all, 'return_credit') }
      : null,
  };
}

/** مرتجع في قائمة المبيعات (0046)، بيومه. */
export interface SaleReturnRow {
  id: string;
  docNo: string;
  returnedOn: string;
  status: SaleStatus;
  saleId: string;
  saleDocNo: string;
  partyId: string;
  partyName: string;
  walkIn: boolean;
  warehouseName: string;
  total: Fils;
  refunded: Fils;
  linesCount: number;
  firstItemName: string;
  /** كلفة ما رجع للمخزن. */
  cost: Fils | null;
}

/** مرتجعات المدّة (0046): العدد والملغى، والمبلغ وما رُدّ نقداً، وكلفة ما رجع. */
export interface SalesReturnsTotals {
  count: number;
  voided: number;
  amount: Fils | null;
  refunded: Fils | null;
  cost: Fils | null;
}

/** صافي المدّة بعد المرتجع (0046): الإيراد، والكلفة والربح. */
export interface SalesNetTotals {
  revenue: Fils | null;
  cost: SaleCost | null;
}

export interface SalesOverview {
  from: string;
  to: string;
  today: string;
  canRecord: boolean;
  canVoid: boolean;
  rows: readonly SaleRow[];
  /** بعد الـ1,000 فواتير أقدم لم تُرسل (المجاميع على الفترة كلّها). */
  more: boolean;
  /** open: الباقي على فواتير الفترة الآن (0033)، أو null لشكل 0021. returns وnet من 0046 (null قبلها: لا مرتجع ولا تقارير جديدة). */
  totals: {
    count: number;
    voided: number;
    money: { revenue: Fils; cash: Fils; credit: Fils; open: Fils | null } | null;
    cost: SaleCost | null;
    returns: SalesReturnsTotals | null;
    net: SalesNetTotals | null;
  };
  /** مرتجعات المدّة بيومها، الأحدث أوّلاً ([] قبل 0046). */
  returns: readonly SaleReturnRow[];
  /** بعد الـ1,000 مرتجعات أقدم لم تُرسل. */
  returnsMore: boolean;
}

/** الكلفة وحدها من cost.money. */
const costAlone = (row: Row): Fils | null => {
  if (row.cost === undefined || row.cost === null) return null;
  const money = moneyOf(obj(row.cost, 'cost'));
  return money ? filsOf(money, 'cost') : null;
};

function saleReturnRow(entry: unknown): SaleReturnRow {
  const row = obj(entry, 'returns');
  return {
    id: str(row, 'id'),
    docNo: str(row, 'doc_no'),
    returnedOn: str(row, 'returned_on'),
    status: oneOf(row, 'status', SALE_STATUSES),
    saleId: str(row, 'sale_id'),
    saleDocNo: str(row, 'sale_doc_no'),
    partyId: str(row, 'party_id'),
    partyName: str(row, 'party_name'),
    walkIn: bool(row, 'walk_in'),
    warehouseName: str(row, 'warehouse_name'),
    total: filsOf(row, 'total'),
    refunded: filsOf(row, 'refunded'),
    linesCount: nat(row, 'lines_count'),
    firstItemName: str(row, 'first_item_name'),
    cost: costAlone(row),
  };
}

function returnsTotals(totals: Row): { returns: SalesReturnsTotals | null; net: SalesNetTotals | null } {
  if (totals.returns === undefined) return { returns: null, net: null };
  const returns = obj(totals.returns, 'returns');
  const returnsMoney = moneyOf(returns);
  const net = obj(totals.net, 'net');
  const netMoney = moneyOf(net);
  return {
    returns: {
      count: nat(returns, 'count'),
      voided: nat(returns, 'voided'),
      amount: returnsMoney ? filsOf(returnsMoney, 'amount') : null,
      refunded: returnsMoney ? filsOf(returnsMoney, 'refunded') : null,
      cost: costAlone(returns),
    },
    net: { revenue: netMoney ? filsOf(netMoney, 'revenue') : null, cost: costOf(net) },
  };
}

export function parseSalesOverview(value: unknown): SalesOverview {
  const json = obj(value, 'sales_overview');
  const totals = obj(json.totals, 'totals');
  const totalMoney = moneyOf(totals);
  return {
    from: str(json, 'from'),
    to: str(json, 'to'),
    today: str(json, 'today'),
    canRecord: bool(json, 'can_record'),
    canVoid: bool(json, 'can_void'),
    rows: arr(json.rows, 'rows').map((entry) => saleRow(obj(entry, 'rows'))),
    more: bool(json, 'more'),
    totals: {
      count: nat(totals, 'count'),
      voided: nat(totals, 'voided'),
      money: totalMoney
        ? { revenue: filsOf(totalMoney, 'revenue'), cash: filsOf(totalMoney, 'cash'), credit: filsOf(totalMoney, 'credit'), open: totals.open === undefined ? null : filsOf(totals, 'open') }
        : null,
      cost: costOf(totals),
      ...returnsTotals(totals),
    },
    returns: json.returns === undefined ? [] : arr(json.returns, 'returns').map(saleReturnRow),
    returnsMore: flagOr(json, 'returns_more', false),
  };
}

/** فواتير البيع بفترة (من ← إلى)، الأحدث أوّلاً، ومجاميعها. */
export async function loadSalesOverview(from: string, to: string): Promise<SalesOverview> {
  return parseSalesOverview(await call<unknown>('sales_overview', { p_from: from, p_to: to }));
}

/** التجميع: الثلاثة الأولى منذ 0021، والأربعة بعدها من 0046 (تُعرض حين تقول القائمة إنّ القاعدة فيها: totals.returns غير null). */
export type SalesGroup = 'party' | 'item' | 'day' | 'seller' | 'warehouse' | 'kind' | 'month';
export const SALES_GROUPS: readonly SalesGroup[] = ['party', 'item', 'day', 'seller', 'warehouse', 'kind', 'month'];

/** المبيعات قبل المرتجع، والمرتجع، والخصم (0046)؛ revenue بعدها صافٍ (المبيعات − المرتجع، وقد يكون سالباً ليوم مرتجعه أكبر من بيعه). */
export interface SalesParts {
  sales: Fils;
  returns: Fils;
  discount: Fils;
}

const partsOf = (money: Row | null): SalesParts | null =>
  money === null || money.sales === undefined ? null : { sales: filsOf(money, 'sales'), returns: filsOf(money, 'returns'), discount: filsOf(money, 'discount') };

export interface SalesReportRow {
  key: string;
  label: string;
  count: number;
  /** للتجميع بالمادّة وحده (وحدة واحدة). */
  qty: Milli | null;
  baseUnit: BaseUnit | null;
  revenue: Fils | null;
  cost: SaleCost | null;
  /** null من قاعدة قبل 0046 أو بلا مال. */
  parts: SalesParts | null;
}

export interface SalesReport {
  group: SalesGroup;
  /** يوم الخادم (0033 بعد مراجعة A7)، أو null من جواب قبله: المدّة الافتراضية للتقرير منه لا من ساعة الجهاز. */
  today: string | null;
  rows: readonly SalesReportRow[];
  totals: { count: number; revenue: Fils | null; cost: SaleCost | null; parts: SalesParts | null };
}

export function parseSalesReport(value: unknown): SalesReport {
  const json = obj(value, 'sales_report');
  const totals = obj(json.totals, 'totals');
  const totalMoney = moneyOf(totals);
  return {
    group: oneOf(json, 'group', SALES_GROUPS),
    today: optStr(json, 'today'),
    rows: arr(json.rows, 'rows').map((entry) => {
      const row = obj(entry, 'rows');
      const money = moneyOf(row);
      return {
        key: str(row, 'key'),
        label: str(row, 'label'),
        count: nat(row, 'count'),
        qty: scaled(row, 'qty', 3),
        baseUnit: optStr(row, 'base_unit') === null ? null : oneOf(row, 'base_unit', BASE_UNITS),
        revenue: money ? filsOf(money, 'revenue') : null,
        cost: costOf(row),
        parts: partsOf(money),
      };
    }),
    totals: { count: nat(totals, 'count'), revenue: totalMoney ? filsOf(totalMoney, 'revenue') : null, cost: costOf(totals), parts: partsOf(totalMoney) },
  };
}

/** تقرير المبيعات بفترة مجمَّعاً بالجهة أو المادّة أو اليوم (المرحَّل وحده). */
export async function loadSalesReport(from: string, to: string, group: SalesGroup): Promise<SalesReport> {
  return parseSalesReport(await call<unknown>('sales_report', { p_from: from, p_to: to, p_group: group }));
}

// ─── دفتر المادّة شهراً بشهر (0041) ─────────────────────────────────────────────────────────────────────────────────
// كلمة المالك 2026-12-03 ورسالة الزبون («الملف مالتها الوارد للذرة والصادر من عدها… ومنين أجت، من يا مورد، وإذا خرجت… يكتب لي بالملاحظات»، عقد
// docs/plans/0041/contract-0041.md): item_ledger لمادّة في مخزن واحد وشهر واحد كورقة إكسل الزبون — رصيد أوّل الشهر، وسطر لكلّ مستند في اليوم بوارده وصادره
// والرصيد بعده، ومجموع الشهر ورصيد آخره، وما يصف كلّ سطر من المستند نفسه (المورّد أو الزبون، والخلطة وكمية دفعتها، والقاعة، والمخزن الآخر، والمادّة
// الأخرى، وفئة المصروف، وملاحظة المستند المكتوبة). الكمّيات نصوص بثلاث مراتب (Milli)، وكلّ خانة قد تأتي null تُقرأ null، وما يُرسل بشكله كلّه أو يُرفض.

export type LedgerKind = 'receipt' | 'supplier_return' | 'sale' | 'sale_return' | 'production' | 'flock_issue' | 'flock_return' | 'transfer' | 'conversion' | 'stock_use' | 'opening' | 'count';
export const LEDGER_KINDS: readonly LedgerKind[] = ['receipt', 'supplier_return', 'sale', 'sale_return', 'production', 'flock_issue', 'flock_return', 'transfer', 'conversion', 'stock_use', 'opening', 'count'];
const FLOCK_KINDS: readonly FlockKind[] = ['broiler', 'layer'];

/** جهة أو مخزن أو مادّة بمعرّفها واسمها. */
export interface LedgerRef {
  id: string;
  name: string;
}

/** خلطة دفعة الإنتاج: اسمها من نسخة الدفعة، وكمية الدفعة بالكيلو (أو null)، وoutput: هذا المخزن مخزن ناتجها (إنتاج لا استهلاك). */
export interface LedgerRecipe {
  name: string;
  batchKg: Milli | null;
  output: boolean;
}

/** القاعة التي صُرف لها أو أُرجع منها، باسم حقلها ونوع قسمه (لصفحتها). */
export interface LedgerHall {
  id: string;
  name: string;
  site: string;
  kind: FlockKind;
}

export interface LedgerRow {
  on: string;
  kind: LedgerKind;
  docId: string;
  /** رقم المستند (stock_doc_label). */
  doc: string;
  /** مجموع الموجب، أو null. */
  in: Milli | null;
  /** مجموع السالب موجباً، أو null. */
  out: Milli | null;
  /** الرصيد بعد هذا السطر. */
  balance: Milli;
  /** سطر العكس (إلغاء المستند). */
  reversal: boolean;
  /** سطر أصلٍ حركاته معكوسة: الملغى في يوم لاحق يظهر دائماً، والملغى في يومه مع «أظهر كلّ الملغى» وحده. */
  voided: boolean;
  party: LedgerRef | null;
  recipe: LedgerRecipe | null;
  hall: LedgerHall | null;
  store: LedgerRef | null;
  otherItem: LedgerRef | null;
  /** اسم فئة المصروف لصرف المخزن، أو null. */
  category: string | null;
  /** سبب إلغاء المستند (لسطر العكس)، أو null. */
  reason: string | null;
  /** ملاحظة المستند المكتوبة بيد المستخدم، أو null. */
  note: string | null;
  /** فاتورة المرتجع (0046)، أو null. */
  ofSale: { id: string; docNo: string } | null;
}

export interface ItemLedger {
  item: { id: string; name: string; baseUnit: BaseUnit };
  warehouse: LedgerRef;
  /** أوّل الشهر (YYYY-MM-01). */
  month: string;
  /** يوم الخادم. */
  today: string;
  /** حركات قبل أوّل الشهر (فالشهر السابق له ما يُعرض). */
  prev: boolean;
  /** الشهر قبل شهر اليوم. */
  next: boolean;
  voided: boolean;
  opening: Milli;
  inTotal: Milli;
  outTotal: Milli;
  closing: Milli;
  /** بالأقدم أوّلاً. */
  rows: readonly LedgerRow[];
  /** بعد حدّ السطور سطور أخرى في الشهر (والمجاميع للشهر كلّه). */
  more: boolean;
}

const DAY_TEXT = /^\d{4}-\d{2}-\d{2}$/u;
const MONTH_START = /^\d{4}-(?:0[1-9]|1[0-2])-01$/u;

const dayOf = (row: Row, field: string, shape = DAY_TEXT): string => {
  const value = str(row, field);
  if (!shape.test(value)) throw new RowShapeError(field);
  return value;
};

const boxOf = (row: Row, field: string): Row | null => (row[field] === null || row[field] === undefined ? null : obj(row[field], field));

const refOf = (row: Row, field: string): LedgerRef | null => {
  const box = boxOf(row, field);
  return box ? { id: str(box, 'id'), name: str(box, 'name') } : null;
};

/** كمية لا تكون إلّا موجبة: null أو موجبة. */
const positiveOf = (row: Row, field: string): Milli | null => {
  const value = scaled(row, field, 3);
  if (value !== null && value <= 0n) throw new RowShapeError(field);
  return value;
};

/** نصّ اختياريّ: null (والفارغ null) أو نصّ. */
const textOf = (row: Row, field: string): string | null => {
  const value = optStr(row, field);
  return value === null || value === '' ? null : value;
};

function ledgerRowOf(entry: unknown, month: string): LedgerRow {
  const row = obj(entry, 'rows');
  const on = dayOf(row, 'on');
  if (on.slice(0, 7) !== month.slice(0, 7)) throw new RowShapeError('on');
  const into = positiveOf(row, 'in');
  const out = positiveOf(row, 'out');
  if (into === null && out === null) throw new RowShapeError('in');
  const reversal = bool(row, 'reversal');
  const voided = bool(row, 'voided');
  if (reversal && voided) throw new RowShapeError('voided');
  const recipe = boxOf(row, 'recipe');
  const hall = boxOf(row, 'hall');
  return {
    on,
    kind: oneOf(row, 'kind', LEDGER_KINDS),
    docId: str(row, 'doc_id'),
    doc: str(row, 'doc'),
    in: into,
    out,
    balance: qtyOf(row, 'balance'),
    reversal,
    voided,
    party: refOf(row, 'party'),
    recipe: recipe ? { name: str(recipe, 'name'), batchKg: positiveOf(recipe, 'batch_kg'), output: bool(recipe, 'output') } : null,
    hall: hall ? { id: str(hall, 'id'), name: str(hall, 'name'), site: str(hall, 'site'), kind: oneOf(hall, 'kind', FLOCK_KINDS) } : null,
    store: refOf(row, 'store'),
    otherItem: refOf(row, 'other_item'),
    category: textOf(row, 'category'),
    reason: textOf(row, 'reason'),
    note: textOf(row, 'note'),
    ofSale: ofSaleOf(row),
  };
}

const ofSaleOf = (row: Row): { id: string; docNo: string } | null => {
  const box = boxOf(row, 'of_sale');
  return box ? { id: str(box, 'id'), docNo: str(box, 'doc_no') } : null;
};

/** جواب item_ledger بشكله كلّه؛ والمادّة والمخزن المطلوبان نفساهما حين يُعطيان. */
export function parseItemLedger(value: unknown, itemId?: string, warehouseId?: string): ItemLedger {
  const json = obj(value, 'item_ledger');
  const item = obj(json.item, 'item');
  const warehouse = obj(json.warehouse, 'warehouse');
  const id = str(item, 'id');
  const storeId = str(warehouse, 'id');
  if (itemId !== undefined && id !== itemId) throw new RowShapeError('item');
  if (warehouseId !== undefined && storeId !== warehouseId) throw new RowShapeError('warehouse');
  const month = dayOf(json, 'month', MONTH_START);
  return {
    item: { id, name: str(item, 'name'), baseUnit: oneOf(item, 'base_unit', BASE_UNITS) },
    warehouse: { id: storeId, name: str(warehouse, 'name') },
    month,
    today: dayOf(json, 'today'),
    prev: bool(json, 'prev'),
    next: bool(json, 'next'),
    voided: bool(json, 'voided'),
    opening: qtyOf(json, 'opening'),
    inTotal: qtyOf(json, 'in_total'),
    outTotal: qtyOf(json, 'out_total'),
    closing: qtyOf(json, 'closing'),
    rows: arr(json.rows, 'rows').map((entry) => ledgerRowOf(entry, month)),
    more: bool(json, 'more'),
  };
}

/** الشهر في الرابط «YYYY-MM» (من 01 إلى 12، والسنة من 0001: لا سنة صفر في PostgreSQL، مراجعة 0041)، وإلّا null (شهر اليوم عند الخادم). */
export function ledgerMonth(value: string | null): string | null {
  return value !== null && /^(?!0000)\d{4}-(?:0[1-9]|1[0-2])$/u.test(value) ? value : null;
}

/** دفتر المادّة في مخزن لشهر («YYYY-MM»، وnull: شهر اليوم عند الخادم)، والملغى معه أو بلاه. */
export async function loadItemLedger(itemId: string, warehouseId: string, month: string | null, voided: boolean): Promise<ItemLedger> {
  return parseItemLedger(
    await call<unknown>('item_ledger', { p_item: itemId, p_warehouse: warehouseId, p_month: month === null ? null : `${month}-01`, p_voided: voided }),
    itemId,
    warehouseId,
  );
}
