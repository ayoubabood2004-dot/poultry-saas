// الكشف الاحترافي والسندات وصفحة البيع (عقد 0024 F4 وF5 وF8، §4.4–§4.6 و§5 و§7؛ الخطّة §8.1 «1-د» و«1-هـ» و§9.1–§9.2): react-dom الحقيقي يرسم
// PartyStatementPage وVoucherPage وTransferVoucherPage وSaleDocPage الحقيقية وrepo/statement الحقيقي (المحلّلات وبناء النداءات) على core بديل يجيب
// بعيّنات القاعدة الحقيقية من fixtures/money-b.json. كلّ قيمة منتظرة تُحسب هنا من العيّنة (البيان ونوع المستند والروابط وما سدّده كلّ تسديد
// والمجاميع والكلمات)، فتبقى الحالات صحيحة إذا أُعيد توليدها؛ والفروع التي تخلو منها العيّنة (سطر شراء بلا سعر، ومصروف بالدين، ومفتوح بأعمار
// كثيرة، وسند بباقٍ بلا تخصيص أو بمصرف، وتحويل ملغى، وبيع ملغى أو نقديّ رُدّ مقبوضه) تُبنى من نسخة منها. والتفقيط نفسه مفحوص بجدوله
// (amount-words.test)، وهنا يُفحص أنّ الورقة تقول كلمات المبلغ الصحيح بجهته.
// الحالات: P المحلّلات وصرامتها وثوابت العيّنة (السلسلة والمواد = مبلغ القيد والتوزيع + الباقي = المبلغ)؛ S الكشف المختصر (الرأس والأعمدة
// والسطور والبيان وما سدّده والروابط والمجموع = مجموع الأعمدة والختام بالكلمات والأعمار والمفتوح والمطابقة والتوقيع وقياس A4 وترقيم الصفحات)؛
// D التفصيلي (موادّ كلّ مستند تحت سطره ومجموعها = مبلغ القيد)؛ O المفتوح فقط؛ X ملفّ إكسل (.xlsx بورقة لكلّ حساب، يُقرأ بقارئ مستقلّ عن الكاتب
// xlsx-read: الأرقام أرقامٌ وتنسيقها، وجمع العمودين = مجموع الفترة، والرأس مثبّت، والاستيراد الكسول وفشله)؛ H المشاركة والإرسال؛ W الطباعة بعنوانها؛ B الرجوع
// والحساب والصيغة بالرابط؛ L قائمة الإلغاء للمدير؛ V السندات؛ R سند التحويل؛ Q صفحة البيع.
// وفاتورة الطيور BR ومقبوضها (0028، العقد §6 و§10 الوكيل ب): كشف تاجر بحساب حقول اللحم من عيّنات العقد اليدوية (fixtures/bird-sales-contract.json) —
// فاتورة G1 قُبضت كلّها ثمّ أُلغيت (مقبوضها باقٍ رصيداً)، وفاتورة G4 بجزء مقبوض سدّد باقيَها الرصيدُ — يمرّ بأقسام P وS مع العيّنتين (نوع المستند «فاتورة
// بيع طيور» وبيانها ورابطها /sales/birds/:id و«قُبض عند البيع»)، وتفصيليّه بقسم BR (دجاج لحم حيّ بالوزن المحسوب وسعر الكيلو والتنزيل والمقبوض).
import { readFileSync } from 'node:fs';
import path from 'node:path';
import {
  BUCKETS,
  bucketOf,
  bundle,
  byAction,
  bookName,
  choose,
  click,
  clone,
  createEnv,
  daysWord,
  Element,
  FIXTURE,
  fils,
  fire,
  first,
  fmtDay,
  installDom,
  milli,
  money,
  qtyText,
  ROOT,
  SESSION,
  settle,
  setupTables,
  side,
  tableOf,
  tablesIn,
  text,
} from './money-b-dom.mjs';
import { everyoneLikeOwner, printOf } from './everyone-owner-kit.mjs';
import { find, kids, open, sheetCells } from './xlsx-read.mjs';

const ST = FIXTURE.party_statement_v2;
const BIRDS = JSON.parse(readFileSync(path.join(ROOT, 'scripts', 'tests', 'fixtures', 'bird-sales-contract.json'), 'utf8'));
ST.trader = {
  org: clone(ST.customer.org),
  party: { id: BIRDS.record_bird_sale.party_id, name: BIRDS.record_bird_sale.party_name, phone: null, archived: false, version: 1, is_customer: true, is_supplier: false },
  from: '2026-11-01',
  to: '2026-11-12',
  today: '2026-11-12',
  books: [clone(BIRDS.statement_book)],
};
const KIND = { invoice: 'فاتورة بيع', purchase: 'استلام', bill: 'مصروف بالدين', payment: 'قبض', payout: 'دفع', return: 'مرتجع بيع', supplier_return: 'مرتجع إلى المورّد', forgiveness: 'إعفاء', opening: 'الرصيد عند البداية', adjustment: 'تسوية', offset: 'مقاصّة' };
const TYPE = { purchase: 'فاتورة شراء', purchase_payment: 'دفع عند الشراء', purchase_charge: 'أجور شراء', sale: 'فاتورة بيع', sale_payment: 'قبض عند البيع', bird_sale: 'فاتورة بيع طيور', bird_sale_payment: 'قبض عند البيع', supplier_return: 'مرتجع إلى المورّد', expense: 'مصروف بالدين' };
/** الطيور بصيغة المعدود: «طير واحد»، «طيران»، «5 طيور»، «60 طيراً»، «4,000 طير». */
const birdsWord = (n) => {
  const shown = String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  if (n === 1) return 'طير واحد';
  if (n === 2) return 'طيران';
  return n % 100 >= 3 && n % 100 <= 10 ? `${shown} طيور` : n % 100 >= 11 ? `${shown} طيراً` : `${shown} طير`;
};
/** نسبة التنزيل بمرتبتين («0.50٪»). */
const pctWord = (value) => {
  const units = fils(value);
  return `${units / 100n}.${(units % 100n).toString().padStart(2, '0')}٪`;
};
// أسماء الأشهر كما تُكتب في العراق (منسّق خلاصة الشهر): بيان المصروف بالدين يقول الشهر باسمه لا «11/2026» (مراجعة 0024 L8).
const MONTHS = ['كانون الثاني', 'شباط', 'آذار', 'نيسان', 'أيار', 'حزيران', 'تموز', 'آب', 'أيلول', 'تشرين الأول', 'تشرين الثاني', 'كانون الأول'];
const UNIT = { kg: 'كغم', L: 'لتر', pc: 'قطعة', t: 'طن', g: 'غرام', mL: 'ملل' };
const CASH_KIND = { cash: 'نقد', bank: 'مصرف', wallet: 'محفظة' };
const SETTLERS = new Set(['payment', 'payout', 'return', 'supplier_return', 'forgiveness', 'offset']);
const LF = String.fromCharCode(10);
const XLSX_TYPE = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
const abs = (x) => (x < 0n ? -x : x);
const unitOf = (label) => UNIT[label] ?? label;
const itemsCount = (n) => (n === 2 ? 'مادّتين' : n % 100 >= 3 && n % 100 <= 10 ? `${n} موادّ` : `${n} مادّة`);
const balanceText = (amount) => `${money(abs(amount))}${side(amount)}`;
const localDayOf = (iso) => {
  const at = new Date(iso);
  return `${String(at.getFullYear()).padStart(4, '0')}-${String(at.getMonth() + 1).padStart(2, '0')}-${String(at.getDate()).padStart(2, '0')}`;
};

// ── البيان ونوع المستند وما سدّده والروابط: القواعد مكتوبة هنا من العقد وقرارات المنسّق، مستقلّة عن الشاشة ─────────────────
/**
 * نوع المستند بلا تفصيل (سطر الإلغاء والمفتوح، مراجعة 0024 M5): من نوع الحركة ونوع مستندها؛ وسند القبض أو الصرف لحركة بلا مستند وحدها،
 * و«الرصيد عند البداية» بقاموس المالك (M1).
 */
function kindType(kind, docKind) {
  if (docKind === 'receipt' && kind === 'purchase') return 'فاتورة شراء';
  if (docKind === 'receipt' && kind === 'payout') return 'دفع عند الشراء';
  if (docKind === 'sale' && kind === 'invoice') return 'فاتورة بيع';
  if (docKind === 'sale' && kind === 'payment') return 'قبض عند البيع';
  if (docKind === 'bird_sale' && kind === 'invoice') return 'فاتورة بيع طيور';
  if (docKind === 'bird_sale' && kind === 'payment') return 'قبض عند البيع';
  if (docKind === 'supplier_return') return 'مرتجع إلى المورّد';
  if (docKind === 'expense' && kind === 'bill') return 'مصروف بالدين';
  if (docKind === 'receipt_revalue') return kind === 'purchase' ? 'تسعير شراء' : kind === 'adjustment' ? 'تصحيح سعر' : 'تسعير أو تصحيح سعر';
  if (docKind === null && kind === 'payment') return 'سند قبض';
  if (docKind === null && kind === 'payout') return 'سند صرف';
  return KIND[kind];
}
function detailType(line) {
  const d = line.detail;
  if (!d) return kindType(line.kind, line.doc_kind);
  return d.type === 'revaluation' ? (d.pricing ? 'تسعير شراء' : 'تصحيح سعر') : TYPE[d.type];
}
/** نوع السطر، والإلغاء «إلغاء {نوع الأصل}» (الأصل من سطور الحساب إن كان فيها). */
function typeOf(line, lines = []) {
  if (!line.reverses) return detailType(line);
  const original = lines.find((entry) => entry.entry_id === line.reverses && !entry.reverses);
  return `إلغاء ${detailType(original ?? line)}`;
}

function memoOf(line) {
  const d = line.detail;
  let base;
  if (d) {
    const one = d.lines?.length === 1 ? d.lines[0] : null;
    switch (d.type) {
      case 'purchase': {
        const head = one
          ? one.unit_price === null
            ? `شراء ${qtyText(one.qty)} ${unitOf(one.unit_label)} ${one.item_name} بلا سعر — ${d.warehouse.name}`
            : `شراء ${qtyText(one.qty)} ${unitOf(one.unit_label)} ${one.item_name} بسعر ${money(fils(one.unit_price))} — ${d.warehouse.name}`
          : `شراء ${itemsCount(d.lines.length)} — ${d.warehouse.name}`;
        base = fils(d.discount) > 0n ? `${head}، بعد خصم ${money(fils(d.discount))}` : head;
        break;
      }
      case 'purchase_payment':
        base = `دُفع عند الشراء من «${(d.account ?? line.account).name}»`;
        break;
      case 'purchase_charge':
        base = `أجور ${d.label} عن ${d.doc_no} — ${d.warehouse.name}`;
        break;
      case 'sale': {
        const head = one ? `بيع ${qtyText(one.qty)} ${unitOf(one.base_unit)} ${one.item_name} بسعر ${money(fils(one.unit_price))} — ${d.warehouse.name}` : `بيع ${itemsCount(d.lines.length)} — ${d.warehouse.name}`;
        base = d.payment === 'cash' ? `${head}، نقداً` : head;
        break;
      }
      case 'sale_payment':
      case 'bird_sale_payment':
        base = `قُبض ثمن البيع في «${(d.account ?? line.account).name}»`;
        break;
      case 'bird_sale': {
        // الوزن في البيان هو المحسوب (بعد التنزيل): الوزن × السعر = مبلغ الحركة.
        const head =
          fils(d.deduction_pct) > 0n
            ? `بيع ${birdsWord(d.birds)} (${qtyText(d.billed_kg)} كغم بعد تنزيل ${pctWord(d.deduction_pct)}) بسعر ${money(fils(d.unit_price))} — ${d.site.name}`
            : `بيع ${birdsWord(d.birds)} (${qtyText(d.net_kg)} كغم) بسعر ${money(fils(d.unit_price))} — ${d.site.name}`;
        const paid = fils(d.paid_now);
        base = paid <= 0n ? head : paid >= fils(d.total) ? `${head}، نقداً` : `${head}، وقُبض منه ${money(paid)}`;
        break;
      }
      case 'supplier_return':
        base = one
          ? `إرجاع ${qtyText(one.qty)} ${unitOf(one.base_unit)} ${one.item_name} إلى المورّد من ${d.receipt_doc_no} — ${d.warehouse.name}`
          : `إرجاع ${itemsCount(d.lines.length)} إلى المورّد من ${d.receipt_doc_no} — ${d.warehouse.name}`;
        break;
      case 'expense': {
        const month = `${MONTHS[Number(d.for_month.slice(5, 7)) - 1]} ${d.for_month.slice(0, 4)}`;
        base = d.note ? `مصروف ${d.category} لشهر ${month}: ${d.note}` : `مصروف ${d.category} لشهر ${month}`;
        break;
      }
      case 'revaluation': {
        const qty = `${qtyText(d.qty)} ${unitOf(d.unit_label)}`;
        base = d.pricing
          ? d.unit_price === null
            ? `تسعير شراء ${qty} ${d.item_name} في ${d.receipt_doc_no} بمبلغ ${money(fils(d.new_total))}`
            : `تسعير شراء ${qty} ${d.item_name} في ${d.receipt_doc_no} بسعر ${money(fils(d.unit_price))}`
          : `تصحيح سعر ${d.item_name} في ${d.receipt_doc_no}: من ${money(fils(d.old_total))} إلى ${money(fils(d.new_total))}`;
        break;
      }
    }
  } else if (line.kind === 'payment') base = line.account ? `قبض في «${line.account.name}»` : 'قبض';
  else if (line.kind === 'payout') base = line.account ? `دفع من «${line.account.name}»` : 'دفع';
  else if (line.kind === 'opening') base = 'الرصيد عند بداية التعامل';
  else base = !line.reverses && line.reason ? `${KIND[line.kind]}: ${line.reason}` : KIND[line.kind];
  if (line.reverses) return line.reason ? `إلغاء: ${base} — السبب: ${line.reason}` : `إلغاء: ${base}`;
  return line.reversed ? `${base} (أُلغي)` : base;
}

const allocDoc = (a) => a.doc_no ?? `${KIND[a.kind]} ${fmtDay(a.on_date)}`;
/** الدفع عند الشراء والقبض عند البيع برقم الفاتورة نفسها: سطر الفاتورة يقولهما بكلمتهما لا برقمه هو (مراجعة 0024 L2). */
const settledDocOf = (a, own) =>
  a.doc_no !== null && a.doc_no === own && a.kind === 'payout' && a.doc_kind === 'receipt'
    ? 'دُفع عند الشراء'
    : a.doc_no !== null && a.doc_no === own && a.kind === 'payment' && (a.doc_kind === 'sale' || a.doc_kind === 'bird_sale')
      ? 'قُبض عند البيع'
      : allocDoc(a);
/** ما سدّده السطر. periodEnd (فترة انتهت قبل اليوم، مراجعة 0024 H1): التسديدات حتى آخر الفترة وحدها، بلا الباقي. */
function settledOf(line, periodEnd = null) {
  if (line.reverses) return null;
  const shown = periodEnd === null ? line.allocations : line.allocations.filter((a) => a.on_date <= periodEnd);
  const items = shown.map((a) => `${settledDocOf(a, line.doc_no)} (${money(fils(a.amount))})`).join('، ');
  const settler = SETTLERS.has(line.kind);
  const head = items ? (settler ? `سدّد: ${items}` : `سُدّد منه: ${items}`) : null;
  if (periodEnd !== null) return head;
  const rest = fils(line.unallocated);
  if (!head) return settler && rest > 0n ? `لم يُخصَّص لفاتورة: ${money(rest)}` : null;
  if (rest === 0n) return head;
  return settler ? `${head}، وبقي ${money(rest)} غير مخصّص لفاتورة` : `${head}، والمتبقّي ${money(rest)}`;
}
const periodEndOf = (sample) => (sample.to < sample.today ? sample.to : null);

/** كلّ رابط من الكشف يحمل ?back= إليه بفترته (السند والفاتورة والاستلام والمرتجع، مراجعة 0024 M4). */
const backed = (path, here) => `${path}?back=${encodeURIComponent(here)}`;
function linkOf(line, here) {
  if (line.voucher_id) return backed(`/accounts/voucher/${line.voucher_id}`, here);
  const d = line.detail;
  if (d) {
    if (['purchase', 'purchase_payment', 'purchase_charge'].includes(d.type)) return backed(`/inventory/receipts/${d.doc_id}`, here);
    if (d.type === 'supplier_return') return backed(`/inventory/supplier-returns/${d.doc_id}`, here);
    if (d.type === 'revaluation') return backed(`/inventory/receipts/${d.receipt_id}`, here);
    if (d.type === 'sale' || d.type === 'sale_payment') return backed(`/sales/${d.doc_id}`, here);
    if (d.type === 'bird_sale' || d.type === 'bird_sale_payment') return backed(`/sales/birds/${d.doc_id}`, here);
    if (d.type === 'expense') return null;
  }
  return kindLink(line.doc_kind, line.doc_id, here);
}
function kindLink(docKind, docId, here) {
  if (!docId) return null;
  if (docKind === 'receipt') return backed(`/inventory/receipts/${docId}`, here);
  if (docKind === 'supplier_return') return backed(`/inventory/supplier-returns/${docId}`, here);
  if (docKind === 'sale') return backed(`/sales/${docId}`, here);
  if (docKind === 'bird_sale') return backed(`/sales/birds/${docId}`, here);
  return null;
}
function allocLink(a, here) {
  if (a.doc_kind === null && (a.kind === 'payment' || a.kind === 'payout') && a.doc_no) return backed(`/accounts/voucher/${a.entry_id}`, here);
  return kindLink(a.doc_kind, a.doc_id, here);
}
/** رقم الشراء ← معرّف استلامه من سطور الكشف ومفتوحه (فهرس روابط التسعير وتصحيح السعر المفتوحين، مراجعة 0024 L9). */
function receiptIdsOf(sample) {
  const ids = new Map();
  for (const book of sample.books) {
    for (const line of book.lines) {
      const d = line.detail;
      if (d && ['purchase', 'purchase_payment', 'purchase_charge'].includes(d.type)) ids.set(d.doc_no, d.doc_id);
      else if (d && (d.type === 'revaluation' || d.type === 'supplier_return')) ids.set(d.receipt_doc_no, d.receipt_id);
      else if (line.doc_kind === 'receipt' && line.doc_no && line.doc_id) ids.set(line.doc_no, line.doc_id);
    }
    for (const item of book.open_items) if (item.doc_kind === 'receipt' && item.doc_no && item.doc_id) ids.set(item.doc_no, item.doc_id);
  }
  return ids;
}
/** رابط المفتوح: الدفعة المقدّمة بسندها، والتسعير وتصحيح السعر باستلامهما، وما سواهما بمستنده. */
function openLink(item, here, ids) {
  if (item.doc_kind === null && (item.kind === 'payment' || item.kind === 'payout') && item.doc_no) return backed(`/accounts/voucher/${item.entry_id}`, here);
  if (item.doc_kind === 'receipt_revalue') return ids.has(item.doc_no) ? backed(`/inventory/receipts/${ids.get(item.doc_no)}`, here) : null;
  return kindLink(item.doc_kind, item.doc_id, here);
}
const openType = (item) => kindType(item.kind, item.doc_kind);
const voidableOf = (line) => (line.reverses || line.reversed ? null : line.kind === 'payment' || line.kind === 'payout' ? 'payment' : line.doc_kind !== null ? null : ['opening', 'adjustment', 'forgiveness'].includes(line.kind) ? 'entry' : null);
/** مراتب عمود الكمية: أقلّ مراتب تبيّن كلّ القيم (columnDecimals)، ثمّ الكمية بها (fmtQtyCell). */
const qtyCells = (values) => {
  const decimals = Math.max(0, ...values.map((value) => (milli(value) % 1000n).toString().padStart(3, '0').replace(/0+$/, '').length));
  return values.map((value) => {
    const units = milli(value);
    const whole = (units / 1000n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',');
    return decimals === 0 ? whole : `${whole}.${(units % 1000n).toString().padStart(3, '0').slice(0, decimals)}`;
  });
};
// ── ملفّ إكسل يُقرأ بقارئ مستقلّ عن الكاتب (xlsx-read: الضغط والـXML والخلايا)، والقيم المنتظرة تُكتب هنا من العيّنة ─────────────────────
/** رقمٌ في خليته بنصّه في <v> (لا نصّاً). */
const N = (value) => ({ n: value });
/** المبلغ رقماً كما يُكتب: الدينار من الفلس بمرتبتيه («-1234.50»). */
const dinars = (amount) => `${amount < 0n ? '-' : ''}${abs(amount) / 100n}.${(abs(amount) % 100n).toString().padStart(2, '0')}`;
/** الكمية رقماً كما تُكتب: من الآلاف بمراتبها الثلاث («250.500»). */
const kilos = (value) => {
  const units = milli(value);
  return `${units < 0n ? '-' : ''}${abs(units) / 1000n}.${(abs(units) % 1000n).toString().padStart(3, '0')}`;
};
/** رقم العمود من مرجع الخلية: A1 ← 0، وAA7 ← 26. */
const columnAt = (ref) => [...ref.replace(/\d+$/, '')].reduce((n, ch) => n * 26 + ch.charCodeAt(0) - 64, 0) - 1;
/** تنسيق عمود مال كالشاشة (moneyDecimals): مرتبتان حين يحمل أحد مبالغه فلساً، وإلّا بلا كسر؛ وفواصل الآلاف دائماً. */
const moneyFormat = (values) => (values.some((value) => value % 100n !== 0n) ? '#,##0.00' : '#,##0');

/**
 * ملفّ إكسل مقروءاً: لكلّ ورقة اسمها وعنوانها وسطرها الثاني، وصفوف الجدول بعدهما (الرأس ثمّ الجسم ثمّ المجاميع) مصفوفاتٍ بأعمدتها — النصّ نصّاً، والرقم
 * N(نصّه)، والفارغ «» — وتنسيق كلّ رقم بموضعه، وصفّ التجميد والاتّجاه والدمج، وهل فيها صيغة (<f>)؛ ومشكلات القراءة.
 */
function readXlsx(bytes) {
  const book = open(bytes);
  const styles = book.trees['xl/styles.xml'];
  const codes = new Map(kids(find(styles, 'numFmts'), 'numFmt').map((one) => [one.attrs.numFmtId, one.attrs.formatCode]));
  const formatOf = kids(find(styles, 'cellXfs'), 'xf').map((one) => codes.get(one.attrs.numFmtId) ?? 'General');
  const names = kids(find(book.trees['xl/workbook.xml'], 'sheets'), 'sheet').map((one) => one.attrs.name);
  const sheets = names.map((name, index) => {
    const tree = book.trees[`xl/worksheets/sheet${index + 1}.xml`];
    const grid = [];
    const shapes = [];
    for (const row of sheetCells(tree).rows) {
      const cells = [];
      const formats = [];
      for (const c of kids(row, 'c')) {
        const x = columnAt(c.attrs.r);
        const value = kids(c, 'v')[0];
        cells[x] = c.attrs.t === 'inlineStr' ? find(c, 't').text : value ? N(value.text) : '';
        formats[x] = value ? formatOf[Number(c.attrs.s)] : null;
      }
      grid.push(Array.from(cells, (cell) => cell ?? ''));
      shapes.push(Array.from(formats, (format) => format ?? null));
    }
    return {
      name,
      title: grid[0]?.[0] ?? '',
      subtitle: grid[1]?.[0] ?? '',
      rows: grid.slice(2),
      formats: shapes.slice(2),
      frozen: find(tree, 'pane')?.attrs.ySplit ?? null,
      rtl: find(tree, 'sheetView')?.attrs.rightToLeft ?? null,
      merges: kids(find(tree, 'mergeCells'), 'mergeCell').map((one) => one.attrs.ref),
      formulas: find(tree, 'f') !== null,
    };
  });
  return { names, sheets, problems: [...book.problems, ...book.broken] };
}
/** مجموع عمودٍ من خلاياه الرقمية (بالفلس من نصّ المرتبتين)، كما يجمعه إكسل. */
const columnSum = (rows, x) => rows.reduce((sum, row) => sum + (row[x]?.n === undefined ? 0n : BigInt(row[x].n.replace('.', ''))), 0n);

export default async function (t) {
  const restoreDom = installDom();
  const savedNavigator = Object.getOwnPropertyDescriptor(globalThis, 'navigator');
  const savedCreate = URL.createObjectURL;
  const savedRevoke = URL.revokeObjectURL;
  const proto = Element.prototype;
  const savedClick = Object.getOwnPropertyDescriptor(proto, 'click');
  let shared = [];
  let copied = [];
  let blobs = [];
  let clicked = [];
  const setNavigator = ({ share = true, clipboard = true } = {}) => {
    shared = [];
    copied = [];
    const fake = { onLine: true, userAgent: 'node' };
    if (share) fake.share = async (data) => void shared.push(data);
    if (clipboard) fake.clipboard = { writeText: async (value) => void copied.push(value) };
    Object.defineProperty(globalThis, 'navigator', { value: fake, configurable: true, writable: true });
  };
  try {
    const m = await bundle([
      "export { default as PartyStatementPage, voidable } from './src/pages/accounts/PartyStatementPage.tsx';",
      "export { default as VoucherPage } from './src/pages/accounts/vouchers/VoucherPage.tsx';",
      "export { default as TransferVoucherPage } from './src/pages/accounts/vouchers/TransferVoucherPage.tsx';",
      "export { default as SaleDocPage } from './src/pages/sales/SaleDocPage.tsx';",
      "export { parsePartyStatement, parseVoucher, parseTransfer, parseSaleDoc } from './src/lib/repo/statement.ts';",
      "export { amountInWords } from './src/domain/amountWords.ts';",
      "export { docType, settlementText, statementSheets } from './src/pages/accounts/statement/text.ts';",
      "export { buildXlsx } from './src/lib/export/xlsx.ts';",
      "export { exportSheets } from './src/lib/export/run.ts';",
      "export { Toaster } from './src/components/ui/Toast.tsx';",
    ]);
    const env = createEnv(m);
    const step = async (name, fn) => {
      try {
        await fn();
      } catch (error) {
        t.ok(false, `${name}: رمى ${error?.stack ?? error}`);
      }
      await env.unmount();
    };
    URL.createObjectURL = (blob) => {
      blobs.push(blob);
      return `blob:test/${blobs.length}`;
    };
    URL.revokeObjectURL = () => {};
    proto.click = function () {
      clicked.push({ href: this.href, download: this.download });
    };
    const allBooks = [...ST.supplier.books, ...ST.customer.books, ...ST.trader.books].map((book) => ({ book_id: book.book_id, division_id: book.division_id, division_kind: book.division_kind, code: book.code, name: book.name }));
    const tables = setupTables([...new Map([...FIXTURE.debts_overview.receivable.books, ...allBooks].map((book) => [book.book_id, book])).values()]);
    const statementRoute = [['/accounts/parties/:id', m.PartyStatementPage]];
    // الكشف والتنبيهات معاً (Toaster الحقيقيّ): ما يقوله التصدير بعد الضغط يُقرأ من الصفحة.
    const StatementWithToasts = () => m.h('div', null, m.h(m.PartyStatementPage), m.h(m.Toaster));
    const statementToasts = [['/accounts/parties/:id', StatementWithToasts]];
    /** نصّ كلّ تنبيه ظاهر بترتيبه (العنوان ثمّ التفصيل). */
    const toasts = () => (descendantsOf('div').find((n) => n.getAttribute('data-toaster') !== null)?.children ?? []).map((n) => n.textContent);
    /** أوراق ملفّ الكشف بصيغته بالكاتب الحقيقيّ (بلا وقت التصدير: تزيده الحزمة ساعة الضغط)، مقروءةً. */
    const xlsxOf = (statement, mode) => readXlsx(m.buildXlsx(m.statementSheets(m.parsePartyStatement(clone(statement)), mode)));
    /** صفوف كلّ الأوراق متتابعة (لكلّ حساب رأسه وجسمه ومجاميعه). */
    const xlsxRows = (statement, mode) => xlsxOf(statement, mode).sheets.flatMap((sheet) => sheet.rows);
    const words =(amount) => (amount === 0n ? m.amountInWords(0n) : `${m.amountInWords(amount)} — ${side(amount)}`);

    // ── P: المحلّلات وثوابت العيّنة ──────────────────────────────────────────────────────────────────────────
    for (const [who, sample] of Object.entries(ST)) {
      const parsed = m.parsePartyStatement(clone(sample));
      t.same([parsed.orgName, parsed.party.id, parsed.party.phone, parsed.from, parsed.to, parsed.today, parsed.books.length], [sample.org.name, sample.party.id, sample.party.phone, sample.from, sample.to, sample.today, sample.books.length], `P ${who}: المنشأة والجهة والفترة واليوم والحسابات`);
      sample.books.forEach((book, b) => {
        const pb = parsed.books[b];
        t.same(
          pb.lines.map((line) => [line.entryId, line.debit, line.credit, line.balance, line.voucherId, line.reverses, line.detail?.type ?? null, line.allocations.length, line.unallocated, line.account?.name ?? null]),
          book.lines.map((line) => [line.entry_id, fils(line.debit), fils(line.credit), fils(line.balance), line.voucher_id, line.reverses, line.detail?.type ?? null, line.allocations.length, fils(line.unallocated), line.account?.name ?? null]),
          `P ${who} ${book.name}: السطور بمبالغها وروابطها وتفاصيلها`,
        );
        t.same([pb.aging.side, ...BUCKETS.map((bucket) => pb.aging[bucket]), pb.openItems.map((item) => [item.remaining, item.ageDays, item.side])], [book.aging.side, ...BUCKETS.map((bucket) => fils(book.aging[bucket])), book.open_items.map((item) => [fils(item.remaining), item.age_days, item.side])], `P ${who} ${book.name}: الأعمار والمفتوح`);
        // ثوابت العقد على العيّنة: السلسلة، والمواد = مبلغ القيد، والتوزيع + الباقي = المبلغ.
        let running = fils(book.brought_forward);
        const chain = book.lines.map((line) => {
          running += fils(line.debit) - fils(line.credit);
          return running === fils(line.balance);
        });
        t.same([chain.every(Boolean), running, book.lines.reduce((s, l) => s + fils(l.debit), 0n), book.lines.reduce((s, l) => s + fils(l.credit), 0n)], [true, fils(book.closing), fils(book.total_debit), fils(book.total_credit)], `ثابت ${who} ${book.name}: الرصيد = المدوَّر + الجاري، والختام والمجموعان`);
        for (const line of book.lines) {
          const amount = fils(line.debit) + fils(line.credit);
          const d = line.detail;
          if (d?.type === 'purchase') {
            const priced = d.lines.reduce((s, l) => s + (l.amount === null ? 0n : fils(l.amount)), 0n);
            t.same([priced, fils(d.lines_total) - fils(d.discount), fils(d.net)], [fils(d.lines_total), fils(d.net), fils(line.credit)], `ثابت ${d.doc_no}: مجموع الموادّ − الخصم = الصافي = «له» القيد`);
          }
          if (d?.type === 'sale' || d?.type === 'supplier_return') t.same([d.lines.reduce((s, l) => s + fils(l.amount), 0n), fils(d.total)], [fils(d.total), fils(line.debit) + fils(line.credit)], `ثابت ${d.doc_no}: مجموع الموادّ = مبلغ القيد`);
          if (d?.type === 'revaluation') t.eq(fils(d.new_total) - fils(d.old_total), fils(d.diff), `ثابت ${d.receipt_doc_no}: الجديد − القديم = الفرق`);
          if (d?.type === 'bird_sale') t.eq(fils(d.total), fils(line.debit) + fils(line.credit), `ثابت ${d.doc_no}: مبلغ فاتورة الطيور = مبلغ القيد`);
          if (!line.reverses && !line.reversed) t.eq(line.allocations.reduce((s, a) => s + fils(a.amount), 0n) + fils(line.unallocated), amount, `ثابت ${line.doc_no ?? line.kind}: ما سدّده (أو سُدّد منه) + الباقي = مبلغه`);
        }
      });
    }
    t.ok(
      ['purchase', 'purchase_payment', 'sale', 'sale_payment', 'supplier_return', 'revaluation'].every((type) => [...ST.supplier.books, ...ST.customer.books].some((book) => book.lines.some((line) => line.detail?.type === type))) &&
        [...ST.supplier.books, ...ST.customer.books].some((book) => book.lines.some((line) => line.reverses)) &&
        ST.supplier.books.length >= 2,
      'شرط العيّنة: شراء ودفعه وبيع وقبضه ومرتجع وتسعير، وإلغاء بسطر عكسه، والمورّد بحسابين',
    );
    const strict = (name, value) => t.throws(() => m.parsePartyStatement(value), `P صارم: ${name}`);
    const supplier = () => clone(ST.supplier);
    strict('مبلغ رقماً لا نصّاً', (() => { const x = supplier(); x.books[0].lines[0].debit = 0; return x; })());
    strict('نوع تفصيل مجهول', (() => { const x = supplier(); x.books[0].lines[0].detail = { type: 'gift' }; return x; })());
    strict('سطر بلا توزيع', (() => { const x = supplier(); delete x.books[0].lines[0].allocations; return x; })());
    strict('جهة أعمار مجهولة', (() => { const x = supplier(); x.books[0].aging.side = 'both'; return x; })());
    const nullable = supplier();
    const purchase = nullable.books.flatMap((book) => book.lines).find((line) => line.detail?.type === 'purchase');
    purchase.detail.lines[0].amount = null;
    purchase.detail.lines[0].unit_price = null;
    purchase.detail.account = null;
    t.same(m.parsePartyStatement(nullable).books.flatMap((book) => book.lines).find((line) => line.entryId === purchase.entry_id).detail.lines[0].amount, null, 'P سطر شراء بلا سعر: المبلغ null');
    for (const [name, sample] of Object.entries(FIXTURE.voucher_detail)) {
      const v = m.parseVoucher(clone(sample));
      t.same([v.type, v.docNo, v.amount, v.allocations.length, v.unallocated, v.account.kind, v.void?.reason ?? null], [sample.type, sample.doc_no, fils(sample.amount), sample.allocations.length, fils(sample.unallocated), sample.account.kind, sample.void?.reason ?? null], `P سند ${name}`);
    }
    t.throws(() => m.parseVoucher({ ...clone(FIXTURE.voucher_detail.receipt), type: 'gift' }), 'P صارم: نوع سند مجهول');
    const tr = m.parseTransfer(clone(FIXTURE.transfer_detail.live));
    t.same([tr.from.kind, tr.to.kind, tr.amount, tr.note, tr.void], [FIXTURE.transfer_detail.live.from.kind, FIXTURE.transfer_detail.live.to.kind, fils(FIXTURE.transfer_detail.live.amount), FIXTURE.transfer_detail.live.note, null], 'P سند التحويل');
    const sd = m.parseSaleDoc(clone(FIXTURE.sale_detail));
    t.same([sd.docNo, sd.qty, sd.money?.lineTotal, sd.cost?.profit ?? null, sd.draws.length], [FIXTURE.sale_detail.doc_no, milli(FIXTURE.sale_detail.qty), fils(FIXTURE.sale_detail.money.line_total), FIXTURE.sale_detail.cost?.money ? fils(FIXTURE.sale_detail.cost.money.profit) : null, FIXTURE.sale_detail.draws.length], 'P صفحة البيع');
    t.eq(m.parseSaleDoc({ ...clone(FIXTURE.sale_detail), cost: {} }).cost, null, 'P البيع بلا كلفة لغير أدوار الكلفة (cost بلا money)');

    // ── S: الكشف المختصر لكلّ جهة ───────────────────────────────────────────────────────────────────────────
    for (const [who, sample] of Object.entries(ST)) {
      await step(`S ${who}`, async () => {
        env.fresh({ session: SESSION('accountant'), rpc: { party_statement_v2: async () => clone(sample) }, tables });
        const here = `/accounts/parties/${sample.party.id}`;
        await env.mount(here, statementRoute);
        const [args] = env.calls('party_statement_v2');
        const today = localDayOf(new Date().toISOString());
        // «ن» N6: العرض الافتراضيّ «حتى اليوم» يرسل p_to = null فيقرأ الخادم حتى يومه هو (لا يوم الجهاز)،
        // ومفتاح النسخة لا يتغيّر بتغيّر اليوم؛ والفترة المعروضة من جواب الخادم (السطر التالي).
        t.same(args, { p_party: sample.party.id, p_book: null, p_from: `${today.slice(0, 4)}-01-01`, p_to: null }, `S ${who}: النداء بالجهة وكلّ الحسابات والسنة الجارية حتى يوم الخادم`);
        t.same(
          [text(first('org-name')), text(first('party-name')), text(first('head-book')), text(first('head-period')), text(first('head-printed'))],
          [sample.org.name, sample.party.phone ? `${sample.party.name} — ${sample.party.phone}` : sample.party.name, 'كلّ حسابات الجهة', `من ${fmtDay(sample.from)} إلى ${fmtDay(sample.to)}`, fmtDay(sample.today)],
          `S ${who}: الرأس — المنشأة والجهة وهاتفها والحساب والفترة وتاريخ الطباعة`,
        );
        t.ok(text(first('statement-head')).includes('كشف حساب') && text(first('statement-head')).includes('العملة: دينار عراقي') && text(first('statement-head')).includes('مختصر'), `S ${who}: «كشف حساب» والعملة والصيغة`);
        const style = descendantsOf('style').find((n) => n.getAttribute('data-page-style') === 'A4');
        t.ok(Boolean(style) && ['size: A4 portrait', '"صفحة "', 'counter(page)', '" من "', 'counter(pages)', '@bottom-center'].every((part) => style.textContent.includes(part)), `S ${who}: A4 عمودياً و«صفحة س من ص» بهامش الصفحة من t()`);
        for (const book of sample.books) {
          const section = descendantsOf('section').find((n) => n.getAttribute('data-book') === book.book_id);
          t.eq(descendantsOf('h3', section)[0]?.textContent, `الحساب: ${bookName(book)}`, `S ${who}: عنوان الحساب ${book.name}`);
          const table = tableOf(tablesIn(section)[0]);
          t.same(table.headers, ['التاريخ', 'رقم المستند', 'نوع المستند', 'البيان', 'عليه (مدين)', 'له (دائن)', 'الرصيد'], `S ${who} ${book.name}: سبعة أعمدة`);
          t.same(table.body[0], [fmtDay(sample.from), '', '', 'رصيد سابق', '', '', fils(book.brought_forward) === 0n ? '0' : balanceText(fils(book.brought_forward))], `S ${who} ${book.name}: أوّل سطر «رصيد سابق»`);
          t.same(
            table.body.slice(1),
            book.lines.map((line) => [
              fmtDay(line.on_date),
              line.doc_no ?? '',
              typeOf(line, book.lines),
              `${memoOf(line)}${settledOf(line, periodEndOf(sample)) ?? ''}`,
              fils(line.debit) === 0n ? '' : money(fils(line.debit)),
              fils(line.credit) === 0n ? '' : money(fils(line.credit)),
              fils(line.balance) === 0n ? '0' : balanceText(fils(line.balance)),
            ]),
            `S ${who} ${book.name}: كلّ سطر بتاريخه ورقمه ونوعه وبيانه من مستنده وما سدّده ومبلغه ورصيده بجهته`,
          );
          const sum = (col) => table.body.slice(1).reduce((s, row) => s + (row[col] ? BigInt(row[col].replace(/,/g, '')) * 100n : 0n), 0n);
          t.same(table.foot[0], ['مجموع الفترة', money(sum(4)), money(sum(5)), fils(book.closing) === 0n ? '0' : balanceText(fils(book.closing))], `S ${who} ${book.name}: «مجموع الفترة» = مجموع العمودين، والرصيد الأخير = الختام`);
          t.same([sum(4), sum(5)], [fils(book.total_debit), fils(book.total_credit)], `S ${who} ${book.name}: ومجموعا العمودين = مجموعي الخادم`);
          const links = byAction('doc-link', section).map((n) => [n.textContent, n.getAttribute('href')]);
          t.same(links, book.lines.filter((line) => line.doc_no && linkOf(line, here)).map((line) => [line.doc_no, linkOf(line, here)]), `S ${who} ${book.name}: رقم المستند يفتح سنده أو مستنده (§5)`);
          const closing = fils(book.closing);
          t.eq(text(first('closing', section)), `${closing === 0n ? 'الرصيد الختامي: لا شيء عليه ولا له' : `الرصيد الختامي: ${money(abs(closing))} دينار ${side(closing)}`}${words(closing)}`, `S ${who} ${book.name}: الرصيد الختامي بالأرقام والكلمات وجهته`);
          const aging = tableOf(tablesIn(first('aging', section))[0]);
          const agingTotal = BUCKETS.reduce((s, bucket) => s + fils(book.aging[bucket]), 0n);
          t.same(aging.body[0], [book.aging.side === 'debit' ? 'عليه' : book.aging.side === 'credit' ? 'له' : 'لا مفتوح', ...BUCKETS.map((bucket) => money(fils(book.aging[bucket]))), money(agingTotal)], `S ${who} ${book.name}: أعمار الرصيد اليوم بجهتها`);
          t.eq(byAction('aging-today', section).length, sample.to < sample.today ? 1 : 0, `S ${who} ${book.name}: تنبيه «محسوبة لليوم» حين تنتهي الفترة قبله فقط`);
          t.same(
            byAction('settled-note', section).map((n) => n.textContent),
            periodEndOf(sample) && book.lines.length ? ['التسديدات المذكورة حتى نهاية الفترة، بحسب التوزيع القائم اليوم.'] : [],
            `S ${who} ${book.name}: كشف فترة مضت يقول تحت جدوله إنّ التسديدات حتى آخر الفترة بتوزيع اليوم (H1)، ولا جملة لكشف يصل إلى اليوم`,
          );
          const open = book.open_items.map((item) => `${item.doc_no ?? openType(item)} (متبقٍّ ${money(fils(item.remaining))}، عمره ${daysWord(item.age_days)})`).join('، ');
          t.eq(text(first('open-summary', section)), open ? `المفتوح اليوم: ${open}` : '', `S ${who} ${book.name}: المفتوح اليوم بمتبقّيه وعمره`);
        }
        t.eq(text(first('confirm-sentence')), 'نرجو مطابقة الرصيد، وإعلامنا بأيّ اختلاف خلال 15 يوماً من تاريخه.', `S ${who}: عبارة المطابقة`);
        t.same(byAction('signatures').map((n) => n.children.map((c) => c.textContent)), [['المحاسب', 'المدير']], `S ${who}: سطرا التوقيع`);
        t.eq(first('back')?.getAttribute('href'), '/accounts/debts', `S ${who}: الرجوع بلا ?back إلى قائمة الذمم`);
        t.eq(byAction('void-entry').length, sample.books.flatMap((book) => book.lines.filter((line) => voidableOf(line) !== null)).length, `S ${who}: المحاسب يلغي كالمدير (0034): قيود القبض والدفع الحيّة`);
      });
    }

    // ── D: التفصيلي — موادّ كلّ مستند تحت سطره ───────────────────────────────────────────────────────────────
    const detailed = clone(ST.supplier);
    const unpricedLine = detailed.books.flatMap((book) => book.lines).find((line) => line.detail?.type === 'purchase');
    // فرع تخلو منه العيّنة: سطر شراء ثالث بلا سعر (المبلغ والسعر null)، والمجاميع كما هي (السطر بلا سعر خارج المجموع).
    unpricedLine.detail.lines.push({ ...clone(unpricedLine.detail.lines[0]), line_no: unpricedLine.detail.lines.length + 1, item_name: 'نخالة', qty: '250.500', amount: null, unit_price: null });
    for (const [who, sample] of [['supplier', detailed], ['customer', ST.customer]]) {
      await step(`D ${who}`, async () => {
        env.fresh({ session: SESSION('accountant'), rpc: { party_statement_v2: async () => clone(sample) }, tables });
        await env.mount(`/accounts/parties/${sample.party.id}?mode=detailed`, statementRoute);
        t.ok(text(first('statement-head')).includes('تفصيلي'), `D ${who}: الصيغة «تفصيلي» من الرابط`);
        for (const book of sample.books) {
          const section = descendantsOf('section').find((n) => n.getAttribute('data-book') === book.book_id);
          const outer = tablesIn(section)[0];
          const subRows = tableOf(outer).rows.filter((tr) => tr.getAttribute('data-sub-row') !== null);
          const withItems = book.lines.filter((line) => !line.reverses && ['purchase', 'sale', 'supplier_return', 'revaluation'].includes(line.detail?.type));
          t.eq(subRows.length, withItems.length, `D ${who} ${book.name}: جدول موادّ تحت كلّ شراء وبيع ومرتجع وتسعير (لا تحت سطر الإلغاء)`);
          for (const line of withItems) {
            const block = byAction('doc-items', section).find((n) => n.getAttribute('data-entry') === line.entry_id);
            const items = tableOf(tablesIn(block)[0]);
            const d = line.detail;
            const amount = fils(line.debit) + fils(line.credit);
            if (d.type === 'purchase') {
              t.same(items.headers, ['المادّة', 'الكمية', 'الوحدة', 'السعر', 'المبلغ'], `D ${d.doc_no}: أعمدة الموادّ`);
              const qty = qtyCells(d.lines.map((l) => l.qty));
              t.same(items.body, d.lines.map((l, i) => [l.item_name, qty[i], unitOf(l.unit_label), l.unit_price === null ? 'بلا سعر' : money(fils(l.unit_price)), l.amount === null ? 'بلا سعر' : money(fils(l.amount))]), `D ${d.doc_no}: كلّ مادّة بكميتها ووحدتها (لا «kg» خاماً) وسعرها ومبلغها، وبلا سعر «بلا سعر»`);
              const charges = d.charges.map((c) => [c.paid === 'cash' ? `أجور ${c.label} ${money(fils(c.amount))}: نقداً، خارج هذه الحركة` : `أجور ${c.label} ${money(fils(c.amount))}: على حساب جهة الأجرة، خارج هذه الحركة`, '']);
              t.same(items.foot, [['مجموع الموادّ', money(fils(d.lines_total))], ...(fils(d.discount) > 0n ? [['الخصم', money(-fils(d.discount))]] : []), ...charges, ['الصافي (مبلغ الحركة)', money(amount)]], `D ${d.doc_no}: المجموع ثمّ الخصم ثمّ الأجور (خارج الحركة، بلا مبلغ في عموده) ثمّ الصافي = مبلغ الحركة (بقاموس المالك: «حركة» لا «قيد»)`);
              t.eq(fils(d.lines_total) - fils(d.discount), amount, `D ${d.doc_no}: المجموع − الخصم = مبلغ القيد بالضبط`);
              const paid = fils(d.paid_now) > 0n ? (d.account ? `دُفع منه عند الشراء ${money(fils(d.paid_now))} من «${d.account.name}».` : `دُفع منه عند الشراء ${money(fils(d.paid_now))}.`) : '';
              t.eq(text(first('doc-note', block)), paid, `D ${d.doc_no}: المدفوع عند الشراء وصندوقه`);
            } else if (d.type === 'sale') {
              t.same(items.body, d.lines.map((l, i) => [l.item_name, qtyCells(d.lines.map((x) => x.qty))[i], unitOf(l.base_unit), money(fils(l.unit_price)), money(fils(l.amount))]), `D ${d.doc_no}: موادّ البيع`);
              t.same(items.foot, [['مجموع الفاتورة (مبلغ الحركة)', money(amount)]], `D ${d.doc_no}: مجموع الفاتورة = مبلغ الحركة`);
            } else if (d.type === 'supplier_return') {
              t.same(items.headers, ['المادّة', 'الكمية', 'الوحدة', 'المبلغ'], `D ${d.doc_no}: المرتجع بلا عمود سعر`);
              t.same(items.foot, [['مجموع المرتجع (مبلغ الحركة)', money(amount)]], `D ${d.doc_no}: مجموع المرتجع = مبلغ الحركة`);
            } else {
              t.same(items.body, [[d.item_name, qtyCells([d.qty])[0], unitOf(d.unit_label), d.unit_price === null ? 'بلا سعر' : money(fils(d.unit_price)), money(fils(d.new_total))]], `D ${d.receipt_doc_no}: التسعير بكميته ووحدته (لا «L» خاماً) وسعره`);
              t.same(items.foot, [['المبلغ قبله', money(fils(d.old_total))], ['الفرق (مبلغ الحركة)', money(amount)]], `D ${d.receipt_doc_no}: القديم ثمّ الفرق = مبلغ الحركة`);
            }
          }
        }
      });
    }

    // ── BR: فاتورة الطيور في التفصيلي — دجاج لحم حيّ بالوزن المحسوب وسعر الكيلو تحت سطرها ─────────────────────────────────
    t.ok(
      ['bird_sale', 'bird_sale_payment'].every((type) => ST.trader.books[0].lines.some((line) => line.detail?.type === type)) && ST.trader.books[0].lines.some((line) => line.reverses && line.doc_kind === 'bird_sale'),
      'شرط عيّنة التاجر: فاتورة طيور ومقبوضها وإلغاء فاتورة طيور بسطر عكسه',
    );
    await step('BR detailed', async () => {
      const sample = ST.trader;
      env.fresh({ session: SESSION('accountant'), rpc: { party_statement_v2: async () => clone(sample) }, tables });
      await env.mount(`/accounts/parties/${sample.party.id}?mode=detailed`, statementRoute);
      const [book] = sample.books;
      const section = descendantsOf('section').find((n) => n.getAttribute('data-book') === book.book_id);
      const subRows = tableOf(tablesIn(section)[0]).rows.filter((tr) => tr.getAttribute('data-sub-row') !== null);
      const withItems = book.lines.filter((line) => !line.reverses && line.detail?.type === 'bird_sale');
      t.same([subRows.length, withItems.length], [2, 2], 'BR جدول تحت كلّ فاتورة طيور (والملغاة لاحقاً)، لا تحت المقبوض ولا سطر الإلغاء');
      for (const line of withItems) {
        const block = byAction('doc-items', section).find((n) => n.getAttribute('data-entry') === line.entry_id);
        const items = tableOf(tablesIn(block)[0]);
        const d = line.detail;
        t.same(items.headers, ['المادّة', 'الكمية', 'الوحدة', 'السعر', 'المبلغ'], `BR ${d.doc_no}: أعمدة الموادّ`);
        t.same(items.body, [[`دجاج لحم حيّ (${birdsWord(d.birds)}، الصافي ${qtyText(d.net_kg)} كغم)`, qtyCells([d.billed_kg])[0], 'كغم', money(fils(d.unit_price)), money(fils(d.total))]], `BR ${d.doc_no}: الطيور بصافيها، والكمية الوزن المحسوب بسعر الكيلو ومبلغه`);
        t.same(
          items.foot,
          [...(fils(d.deduction_pct) > 0n ? [[`الكمية هي الوزن المحسوب بعد تنزيل ${pctWord(d.deduction_pct)} من الصافي`, '']] : []), ['مجموع الفاتورة (مبلغ الحركة)', money(fils(line.debit) + fils(line.credit))]],
          `BR ${d.doc_no}: التنزيل بلا مبلغ في عموده، ثمّ مجموع الفاتورة = مبلغ الحركة`,
        );
        const paid = fils(d.paid_now);
        t.eq(text(first('doc-note', block)), paid > 0n ? `قُبض منه عند البيع ${money(paid)} في «${d.account.name}».` : '', `BR ${d.doc_no}: المقبوض عند البيع وصندوقه`);
      }
      const items = xlsxRows(sample, 'detailed').filter((row) => row[2] === 'مادّة');
      t.same(
        items.map((row) => [row[1], row[3], row[8], row[9], row[10], row[11]]),
        withItems.map((line) => [line.doc_no, `دجاج لحم حيّ (${birdsWord(line.detail.birds)}، الصافي ${qtyText(line.detail.net_kg)} كغم)`, N(kilos(line.detail.billed_kg)), 'كغم', N(dinars(fils(line.detail.unit_price))), N(dinars(fils(line.detail.total)))]),
        'BR إكسل التفصيلي: صفّ الطيور بأرقامه في خلاياها (الوزن المحسوب بمراتبه الثلاث، والسعر والمبلغ بالدينار)',
      );
    });

    // ── O: المفتوح فقط، ومفتوح بأعمار كثيرة (فرع تخلو منه العيّنة) ────────────────────────────────────────────────
    const aged = clone(ST.supplier);
    const [template] = aged.books[0].open_items;
    aged.books[0].open_items = [10, 45, 75, 120].map((age, i) => ({ ...clone(template), entry_id: `${template.entry_id.slice(0, -2)}${i}0`, age_days: age, doc_no: i === 3 ? null : template.doc_no, doc_kind: i === 3 ? null : template.doc_kind, doc_id: i === 3 ? null : template.doc_id, kind: i === 3 ? 'opening' : template.kind }));
    await step('O open', async () => {
      env.fresh({ session: SESSION('accountant'), rpc: { party_statement_v2: async () => clone(aged) }, tables });
      const here = `/accounts/parties/${aged.party.id}`;
      await env.mount(`${here}?mode=open`, statementRoute);
      for (const book of aged.books) {
        const section = descendantsOf('section').find((n) => n.getAttribute('data-book') === book.book_id);
        const table = tableOf(tablesIn(section)[0]);
        t.same(table.headers, ['التاريخ', 'رقم المستند', 'نوع المستند', 'المبلغ', 'المسدَّد', 'المتبقّي', 'العمر'], `O ${book.name}: أعمدة المفتوح`);
        t.same(table.body, book.open_items.map((item) => [fmtDay(item.on_date), item.doc_no ?? '', openType(item), money(fils(item.amount)), money(fils(item.settled)), money(fils(item.remaining)), daysWord(item.age_days)]), `O ${book.name}: كلّ مفتوح بمبلغه ومسدَّده ومتبقّيه وعمره`);
        const total = (key) => money(book.open_items.reduce((s, item) => s + fils(item[key]), 0n));
        t.same(table.foot[0], ['المجموع', total('amount'), total('settled'), total('remaining'), ''], `O ${book.name}: المجاميع = مجموع الأعمدة`);
        t.same(
          descendantsOf('span', section).filter((n) => n.getAttribute('data-age') !== null).map((n) => n.getAttribute('data-bucket')),
          book.open_items.map((item) => bucketOf(item.age_days)),
          `O ${book.name}: العمر بلون فئته`,
        );
        const ids = receiptIdsOf(aged);
        const openHere = `${here}?mode=open`;
        t.same(byAction('doc-link', section).map((n) => n.getAttribute('href')), book.open_items.filter((item) => item.doc_no && openLink(item, openHere, ids)).map((item) => openLink(item, openHere, ids)), `O ${book.name}: روابط المفتوح (والتسعير يفتح استلامه)`);
        t.eq(byAction('open-summary', section).length, 0, `O ${book.name}: بلا سطر «المفتوح اليوم» (الجدول هو المفتوح)`);
      }
    });

    // ── X: الإكسل، وH: المشاركة، وW: الطباعة ─────────────────────────────────────────────────────────────────
    // الإكسل ملفّ .xlsx حقيقيّ (مراجعة المرحلة ٢، البند ١ من التسليم): ورقة لكلّ حساب بالصفوف التي كانت في CSV، والمبالغ أرقامٌ في خلاياها.
    await step('X xlsx', async () => {
      blobs = [];
      clicked = [];
      const sample = ST.supplier;
      const title = `كشف حساب — ${sample.party.name} — ${fmtDay(sample.from)} إلى ${fmtDay(sample.to)}`;
      const nameOf = (stamp) => `${Array.from(title.replace(/(\d)\/(?=\d)/g, '$1-').replace(/\s+/g, ' ').trim()).slice(0, 80).join('').replace(/^[\s.]+|[\s.]+$/g, '')} ${stamp}.xlsx`;
      // المشاركة بالملفّات (الهاتف) معلّقة حتى تُطلق: الزرّ «يُجهَّز…» معطّلٌ ما دام الملفّ في الطريق، وضغطةٌ ثانية لا تصنع ملفّاً ثانياً.
      let release = () => {};
      const sharedFiles = [];
      Object.defineProperty(globalThis, 'navigator', {
        value: {
          onLine: true,
          userAgent: 'node',
          canShare: (data) => Array.isArray(data?.files),
          share: (data) =>
            new Promise((resolve) => {
              sharedFiles.push(data);
              release = resolve;
            }),
        },
        configurable: true,
        writable: true,
      });
      env.fresh({ session: SESSION('accountant'), rpc: { party_statement_v2: async () => clone(sample) }, tables });
      await env.mount(`/accounts/parties/${sample.party.id}`, statementToasts);
      t.same([first('export-csv') === null, text(first('export-xlsx'))], [true, 'إكسل'], 'X زرّ «إكسل» لملفّ إكسل (لا CSV)');
      await click(first('export-xlsx'));
      const busy = first('export-xlsx');
      t.same([text(busy), busy?.getAttribute('disabled') !== null, busy?.getAttribute('aria-busy')], ['يُجهَّز…', true, 'true'], 'X «يُجهَّز…» والزرّ معطّل ما دام الملفّ في الطريق');
      await click(busy);
      release();
      await settle();
      t.same(
        [sharedFiles.length, sharedFiles[0]?.files?.length, sharedFiles[0]?.title, text(first('export-xlsx')), first('export-xlsx')?.getAttribute('disabled')],
        [1, 1, title, 'إكسل', null],
        'X ملفّ واحد للمشاركة بعنوان الكشف (والضغطة الثانية أثناء التجهيز لا تصنع غيره)، ثمّ يعود الزرّ',
      );
      const shared = sharedFiles[0]?.files?.[0];
      const today = localDayOf(new Date().toISOString());
      t.same([shared?.name, shared?.type], [nameOf(today), XLSX_TYPE], 'X ملفّ .xlsx باسم الكشف واليوم');
      const book = shared ? readXlsx(new Uint8Array(await shared.arrayBuffer())) : { problems: ['no file'], names: [], sheets: [] };
      t.same([book.problems, book.names], [[], sample.books.map((one) => bookName(one))], 'X ملفّ سليم بورقة لكلّ حساب باسمه');
      sample.books.forEach((one, index) => {
        const sheet = book.sheets[index];
        const bf = fils(one.brought_forward);
        const lines = one.lines.map((line) => {
          const settled = settledOf(line, periodEndOf(sample));
          return [
            fmtDay(line.on_date),
            line.doc_no ?? '',
            typeOf(line, one.lines),
            settled ? `${memoOf(line)} — ${settled}` : memoOf(line),
            fils(line.debit) === 0n ? '' : N(dinars(fils(line.debit))),
            fils(line.credit) === 0n ? '' : N(dinars(fils(line.credit))),
            N(dinars(abs(fils(line.balance)))),
            side(fils(line.balance)),
          ];
        });
        t.same(
          sheet?.rows,
          [
            ['التاريخ', 'رقم المستند', 'نوع المستند', 'البيان', 'عليه (مدين)', 'له (دائن)', 'الرصيد', 'عليه أو له'],
            [fmtDay(sample.from), '', '', 'رصيد سابق', '', '', N(dinars(abs(bf))), side(bf)],
            ...lines,
            ['', '', '', 'مجموع الفترة', N(dinars(fils(one.total_debit))), N(dinars(fils(one.total_credit))), N(dinars(abs(fils(one.closing)))), side(fils(one.closing))],
          ],
          `X ${one.name}: الرأس ورصيد سابق وكلّ سطر بقيمه ومجموع الفترة، والمبالغ أرقامٌ في خلاياها`,
        );
        t.ok(
          sheet?.title === title && sheet.subtitle.startsWith(`الحساب: ${bookName(one)} · المنشأة: ${sample.org.name} · الصيغة: مختصر · العملة: دينار عراقي · صُدِّر في ${fmtDay(today)} الساعة `),
          `X ${one.name}: العنوان الجهة والفترة، والسطر الثاني الحساب والمنشأة والصيغة والعملة ووقت التصدير («${sheet?.subtitle}»)`,
        );
        t.same([sheet?.rtl, sheet?.frozen, sheet?.formulas], ['1', '3', false], `X ${one.name}: من اليمين، والعنوان والرأس مثبّتان فوق ما يُمرَّر، ولا صيغة`);
        const body = sheet?.rows.slice(1, -1) ?? [];
        t.same([columnSum(body, 4), columnSum(body, 5)], [fils(one.total_debit), fils(one.total_credit)], `X ${one.name}: جمع عمودَي «عليه» و«له» كما يجمعه إكسل = مجموع الفترة`);
        const money = [4, 5, 6].map((x) => moneyFormat((sheet?.rows ?? []).slice(1).flatMap((row) => (row[x]?.n === undefined ? [] : [BigInt(row[x].n.replace('.', ''))]))));
        t.ok(
          (sheet?.formats ?? []).flat().filter((format) => format !== null).length > 0 && (sheet?.formats ?? []).every((formats) => formats.every((format, x) => format === null || format === money[x - 4])),
          `X ${one.name}: كلّ مبلغ بفواصل الآلاف، وبلا كسر ما دام عموده بلا فلس (${money.join(' | ')})`,
        );
      });
      // بلا مشاركة بالملفّات (الحاسوب): يُنزَّل ويقول ذلك باسمه.
      setNavigator();
      await click(first('export-xlsx'));
      await settle();
      t.same([clicked.length, clicked[0]?.download, blobs[0]?.type], [1, nameOf(today), XLSX_TYPE], 'X بلا مشاركة بالملفّات: يُنزَّل الملفّ باسمه');
      t.eq(toasts().at(-1), `نُزِّل الملفّ: ${nameOf(today)}`, 'X ويقول «نُزِّل الملفّ» باسمه');
      await click(descendantsOf('button').find((n) => n.getAttribute('role') === 'radio' && n.textContent === 'المفتوح فقط'));
      await click(first('export-xlsx'));
      await settle();
      const openBook = blobs[1] ? readXlsx(new Uint8Array(await blobs[1].arrayBuffer())) : { problems: ['no file'], sheets: [] };
      t.same(
        [openBook.problems, openBook.sheets.map((sheet) => sheet.rows)],
        [
          [],
          sample.books.map((one) => [
            ['التاريخ', 'رقم المستند', 'نوع المستند', 'المبلغ', 'المسدَّد', 'المتبقّي', 'العمر بالأيام', 'عليه أو له'],
            ...one.open_items.map((item) => [fmtDay(item.on_date), item.doc_no ?? '', openType(item), N(dinars(fils(item.amount))), N(dinars(fils(item.settled))), N(dinars(fils(item.remaining))), N(String(item.age_days)), item.side === 'debit' ? 'عليه' : 'له']),
          ]),
        ],
        'X بصيغة «المفتوح فقط» ورقة لكلّ حساب بمفتوحه: المبالغ والعمر بالأيام أرقامٌ',
      );
      t.ok(openBook.sheets.length > 0 && openBook.sheets.every((sheet) => sheet.subtitle.includes('الصيغة: المفتوح فقط')), 'X والصيغة «المفتوح فقط» في السطر الثاني');
      t.ok(sample.books.some((one) => one.open_items.length > 0), 'شرط العيّنة: مفتوحٌ في حساب واحد على الأقلّ');
      // ورقةٌ لا تُبنى أو لا يقبلها الكاتب: تنبيه الفشل باسم الكشف، لا صمت ولا ملفّ.
      await m.exportSheets(() => {
        throw new Error('sheet_boom');
      }, 'كشف تجربة');
      await settle();
      t.eq(toasts().at(-1), 'لم يُصنع ملفّ إكسللم يُرسَل شيء ولم يُنزَّل من «كشف تجربة». أعد المحاولة.', 'X ورقة لا تُبنى: «لم يُصنع ملفّ إكسل» باسم الكشف');
      await m.exportSheets(() => [{ name: 'x', head: [], body: [[{ t: 'n', v: 'NaN', dec: 0 }]], foot: [] }], 'كشف تجربة ثانٍ');
      await settle();
      t.same([clicked.length, toasts().at(-1)], [2, 'لم يُصنع ملفّ إكسللم يُرسَل شيء ولم يُنزَّل من «كشف تجربة ثانٍ». أعد المحاولة.'], 'X رقمٌ لا يقبله الكاتب: تنبيه الفشل ولا ملفّ');
    });

    // حزمة التصدير لا تُحمَّل (الاستيراد الكسول يُرفض): جملةٌ بحال الاتّصال، والزرّ يعود، ولا ملفّ.
    await step('X lazy import fails', async () => {
      const off = await bundle(["export { default as PartyStatementPage } from './src/pages/accounts/PartyStatementPage.tsx';", "export { Toaster } from './src/components/ui/Toast.tsx';"], { offline: true });
      const offEnv = createEnv(off);
      const OffPage = () => off.h('div', null, off.h(off.PartyStatementPage), off.h(off.Toaster));
      const sample = ST.supplier;
      for (const [onLine, said] of [
        [false, 'التصدير يحتاج اتصالاً أوّل مرّة'],
        [true, 'تعذّر تحميل التصدير: أعد تحميل الصفحة ثمّ حاول مرّة أخرى'],
      ]) {
        Object.defineProperty(globalThis, 'navigator', { value: { onLine, userAgent: 'node' }, configurable: true, writable: true });
        blobs = [];
        clicked = [];
        offEnv.fresh({ session: SESSION('accountant'), rpc: { party_statement_v2: async () => clone(sample) }, tables });
        await offEnv.mount(`/accounts/parties/${sample.party.id}`, [['/accounts/parties/:id', OffPage]]);
        await click(first('export-xlsx'));
        await settle();
        t.same(
          [toasts().at(-1), text(first('export-xlsx')), first('export-xlsx')?.getAttribute('disabled'), clicked.length + blobs.length],
          [said, 'إكسل', null, 0],
          `X حزمة التصدير لا تُحمَّل ${onLine ? 'باتّصال' : 'بلا اتّصال'}: «${said}»، والزرّ يعود ولا ملفّ`,
        );
        await offEnv.unmount();
      }
    });

    const shareTextOf = (sample) =>
      [
        `كشف حساب «${sample.party.name}» من ${sample.org.name}`,
        `الفترة: ${fmtDay(sample.from)} — ${fmtDay(sample.to)}`,
        ...sample.books.map((book) => (fils(book.closing) === 0n ? `${bookName(book)}: لا رصيد` : `${bookName(book)}: ${money(abs(fils(book.closing)))} دينار ${side(fils(book.closing))}`)),
        ...(sample.books.length === 1 && fils(sample.books[0].closing) !== 0n ? [words(fils(sample.books[0].closing))] : []),
      ].join(LF);
    await step('H share', async () => {
      setNavigator();
      for (const sample of Object.values(ST)) {
        env.fresh({ session: SESSION('accountant'), rpc: { party_statement_v2: async () => clone(sample) }, tables });
        await env.mount(`/accounts/parties/${sample.party.id}`, statementRoute);
        await click(first('share-statement'));
        t.same(shared.at(-1), { title: `كشف حساب — ${sample.party.name} — ${fmtDay(sample.from)} إلى ${fmtDay(sample.to)}`, text: shareTextOf(sample), url: `http://localhost/accounts/parties/${sample.party.id}` }, `H «شارك» بنصّ الخلاصة ورابط الكشف (${sample.party.name})`);
        await env.unmount();
      }
      setNavigator({ share: false });
      const sample = ST.customer;
      env.fresh({ session: SESSION('accountant'), rpc: { party_statement_v2: async () => clone(sample) }, tables });
      await env.mount(`/accounts/parties/${sample.party.id}`, statementRoute);
      await click(first('share-statement'));
      t.same(copied, [`${shareTextOf(sample)}${LF}http://localhost/accounts/parties/${sample.party.id}`], 'H بلا مشاركة بالجهاز: يُنسخ النصّ والرابط');
      await env.unmount();
      setNavigator({ share: false, clipboard: false });
      env.fresh({ session: SESSION('accountant'), rpc: { party_statement_v2: async () => clone(sample) }, tables });
      await env.mount(`/accounts/parties/${sample.party.id}`, statementRoute);
      await click(first('share-statement'));
      t.eq(first('share-text')?.value ?? first('share-text')?.textContent, `${shareTextOf(sample)}${LF}http://localhost/accounts/parties/${sample.party.id}`, 'H بلا مشاركة ولا نسخ: نافذة بالنصّ لنسخه يدوياً');
      await env.unmount();
      setNavigator();
      env.fresh({ session: SESSION('accountant'), rpc: { party_statement_v2: async () => clone(sample) }, tables });
      await env.mount(`/accounts/parties/${sample.party.id}?send=1&back=${encodeURIComponent('/accounts/debts?side=receivable')}`, statementRoute);
      t.ok(Boolean(first('share-text')) && text().includes(`أرسل كشف «${sample.party.name}»`), 'H «أرسل الكشف» (?send=1) يفتح نافذة المشاركة');
      await click(first('share-now'));
      t.same([shared.length, first('share-text'), env.search().send], [1, null, undefined], 'H «شارك» من النافذة يشارك ويغلقها ويشيل send من الرابط');
      t.eq(first('back')?.getAttribute('href'), '/accounts/debts?side=receivable', 'B الرجوع إلى ?back (قائمة الذمم بتبويبها)');
    });

    await step('W print', async () => {
      const sample = ST.supplier;
      let printedTitle = null;
      globalThis.window.print = () => {
        printedTitle = globalThis.document.title;
      };
      globalThis.document.title = 'نظام الدواجن';
      env.fresh({ session: SESSION('accountant'), rpc: { party_statement_v2: async () => clone(sample) }, tables });
      await env.mount(`/accounts/parties/${sample.party.id}?back=https://example.com`, statementRoute);
      t.eq(first('back')?.getAttribute('href'), '/accounts/debts', 'B ?back خارج الحسابات والمبيعات لا يُتّبع');
      await click(first('print-statement'));
      t.eq(printedTitle, `كشف حساب — ${sample.party.name} — ${fmtDay(sample.from)} إلى ${fmtDay(sample.to)}`, 'W الطباعة بعنوان «كشف حساب — الاسم — الفترة»');
      fire(globalThis.window, 'afterprint');
      t.eq(globalThis.document.title, 'نظام الدواجن', 'W ويعود العنوان بعد الطباعة');
      const area = descendantsOf('div').find((n) => n.getAttribute('data-print-area') !== null);
      const hidden = descendantsOf('*', area).filter((n) => n.getAttribute('data-print') === 'hide');
      const inside = (action) => hidden.some((h) => byAction(action, h).length > 0 || h.getAttribute('data-action') === action);
      t.ok(['print-statement', 'export-xlsx', 'share-statement', 'statement-book', 'back', 'apply-period'].every(inside), 'W الأزرار والفلاتر والرجوع خارج الورقة المطبوعة');
      t.ok(!hidden.some((h) => byAction('statement-sheet', h).length > 0), 'W والورقة نفسها تُطبع');
    });

    // ── B: الحساب والصيغة بالرابط ───────────────────────────────────────────────────────────────────────────────
    await step('B book and mode', async () => {
      const sample = ST.supplier;
      const [book] = sample.books;
      env.fresh({ session: SESSION('accountant'), rpc: { party_statement_v2: async (args) => (args.p_book ? { ...clone(sample), books: clone(sample.books.filter((b) => b.book_id === args.p_book)) } : clone(sample)) }, tables });
      await env.mount(`/accounts/parties/${sample.party.id}`, statementRoute);
      await choose(first('statement-book'), book.book_id);
      t.same([env.search().book, env.calls('party_statement_v2').at(-1).p_book], [book.book_id, book.book_id], 'B الحساب بالرابط وفي النداء');
      t.same([descendantsOf('section').filter((n) => n.getAttribute('data-book') !== null).length, text(first('head-book'))], [1, bookName(book)], 'B كشف حساب واحد باسمه في الرأس');
      await click(descendantsOf('button').find((n) => n.getAttribute('role') === 'radio' && n.textContent === 'تفصيلي'));
      t.same([env.search().mode, env.search().book], ['detailed', book.book_id], 'B الصيغة بالرابط مع الحساب');
      await click(descendantsOf('button').find((n) => n.getAttribute('role') === 'radio' && n.textContent === 'مختصر'));
      t.eq(env.search().mode, undefined, 'B المختصر بلا ?mode');
    });

    // ── L: قائمة الإلغاء للمدير ──────────────────────────────────────────────────────────────────────────────────
    await step('L voids', async () => {
      const sample = ST.customer;
      env.fresh({ session: SESSION('manager'), rpc: { party_statement_v2: async () => clone(sample) }, tables });
      await env.mount(`/accounts/parties/${sample.party.id}`, statementRoute);
      const expected = sample.books.flatMap((book) => book.lines.filter((line) => voidableOf(line) !== null));
      t.eq(byAction('void-entry').length, expected.length, 'L قيود القبض والدفع الحيّة وحدها تُلغى من الكشف (لا الملغى ولا سطر إلغائه ولا الفاتورة)');
      t.ok(expected.length > 0 && sample.books.flatMap((book) => book.lines).every((line) => m.voidable({ kind: line.kind, docKind: line.doc_kind, reverses: line.reverses, reversed: line.reversed }) === voidableOf(line)), 'L قاعدة الإلغاء لكلّ سطر من العيّنة');
      await click(byAction('void-entry')[0]);
      t.ok(text().includes('ويخرج') || text().includes('ويعود'), 'L تأكيد الإلغاء يسمّي حركة الصندوق العكسية');
    });

    // ── E «الكلّ مثل المالك» (0034): كشف الجهة (تسوية وإعفاء وإلغاء) وفاتورة البيع (ألغِ) بجواب الخادم نفسه لكلّ دور كما للمالك ──
    await step('E', async () => {
      const at = (url, routes, rpc) => async (role) => {
        env.fresh({ session: SESSION(role), rpc, tables });
        await env.mount(url, routes);
        const print = printOf(globalThis.document.body);
        await env.unmount();
        return print;
      };
      const customer = ST.customer;
      await everyoneLikeOwner(t, 'E كشف الجهة', at(`/accounts/parties/${customer.party.id}`, statementRoute, { party_statement_v2: async () => clone(customer) }), ['data-action="adjust-book"', 'data-action="forgive-book"', 'data-action="void-entry"']);
      const sale = FIXTURE.sale_detail;
      // «ألغِ الفاتورة» في قائمة «المزيد» حين can_void؛ وحين يمنعه الخادم للمالك نفسه (فترة مقفلة) فجملة السبب لكلّ دور مثله.
      await everyoneLikeOwner(t, 'E فاتورة البيع', at(`/sales/${sale.id}`, [['/sales/:id', m.SaleDocPage]], { sale_detail: async () => clone(sale) }), ['data-action="sale-more"']);
      const locked = { ...clone(sale), can_void: false, void_block: 'period_locked' };
      await everyoneLikeOwner(t, 'E فاتورة البيع في فترة مقفلة', at(`/sales/${sale.id}`, [['/sales/:id', m.SaleDocPage]], { sale_detail: async () => clone(locked) }), ['الفترة مقفلة']);
    });

    // ── V: السندات ─────────────────────────────────────────────────────────────────────────────────────────────
    const voucherRoute = [['/accounts/voucher/:id', m.VoucherPage]];
    const voucherCases = Object.entries(FIXTURE.voucher_detail);
    const noAlloc = clone(FIXTURE.voucher_detail.receipt);
    const [firstAlloc] = noAlloc.allocations;
    noAlloc.allocations = [];
    noAlloc.unallocated = firstAlloc ? firstAlloc.amount : noAlloc.amount;
    noAlloc.account = { ...noAlloc.account, kind: 'bank' };
    const payRest = clone(FIXTURE.voucher_detail.payment);
    payRest.unallocated = payRest.amount;
    payRest.allocations = [];
    payRest.account = { ...payRest.account, kind: 'wallet' };
    for (const [name, sample] of [...voucherCases, ['receipt-unallocated-bank', noAlloc], ['payment-unallocated-wallet', payRest]]) {
      await step(`V ${name}`, async () => {
        env.fresh({ session: SESSION('accountant'), rpc: { voucher_detail: async () => clone(sample) }, tables });
        const here = `/accounts/voucher/${sample.entry_id}`;
        await env.mount(here, voucherRoute);
        t.same(env.calls('voucher_detail'), [{ p_entry: sample.entry_id }], `V ${name}: النداء بقيد السند`);
        const receipt = sample.type === 'receipt';
        t.same(
          [text(first('voucher-title')), text(first('voucher-no')), text(first('voucher-date')), text(first('org-name'))],
          [receipt ? 'سند قبض' : 'سند صرف', `رقم: ${sample.doc_no}`, `التاريخ: ${fmtDay(sample.on_date)}`, sample.org.name],
          `V ${name}: اسم السند ورقمه وتاريخه والمنشأة`,
        );
        t.eq(text(first('voucher-party')), `${receipt ? 'استلمنا من السيّد:' : 'دفعنا إلى السيّد:'}${sample.party.name}${sample.party.phone ? ` — ${sample.party.phone}` : ''}`, `V ${name}: الجهة`);
        t.eq(text(first('voucher-amount')), `مبلغاً قدره:${money(fils(sample.amount))} دينار`, `V ${name}: المبلغ بالأرقام`);
        t.eq(text(first('voucher-words')), m.amountInWords(fils(sample.amount)), `V ${name}: المبلغ بالكلمات`);
        const allocations = byAction('voucher-allocation');
        t.same(allocations.map((n) => n.textContent), sample.allocations.map((a) => `تسديد ${allocDoc(a)} بتاريخ ${fmtDay(a.on_date)} (${money(fils(a.amount))})`), `V ${name}: «وذلك عن» ما سدّده بمبالغه`);
        t.same(allocations.map((n) => byAction('voucher-allocation', n).length === 0 && n.childNodes.find((c) => c.localName === 'a')?.getAttribute('href')), sample.allocations.map((a) => allocLink(a, here) ?? undefined), `V ${name}: كلّ مستند مسدَّد رابط (§5)`);
        const rest = fils(sample.unallocated);
        t.eq(text(first('voucher-rest')), rest > 0n ? (receipt ? `ومبلغ ${money(rest)} دفعة مقدّمة تبقى رصيداً للجهة.` : `ومبلغ ${money(rest)} دفعة مقدّمة للجهة لم تُخصَّص لفاتورة.`) : '', `V ${name}: الباقي بلا تخصيص`);
        if (!sample.allocations.length && rest === 0n) t.eq(text(first('voucher-for')), sample.void ? 'وذلك عن:لا شيء: فكّ الإلغاء ما سدّده.' : 'وذلك عن:دفعة بلا تخصيص.', `V ${name}: بلا توزيع`);
        const box = sample.account;
        const method = receipt
          ? box.kind === 'bank' ? `إيداعاً في «${box.name}» (${CASH_KIND.bank})` : box.kind === 'wallet' ? `في المحفظة «${box.name}»` : `نقداً في صندوق «${box.name}»`
          : box.kind === 'bank' ? `تحويلاً من «${box.name}» (${CASH_KIND.bank})` : box.kind === 'wallet' ? `من المحفظة «${box.name}»` : `نقداً من صندوق «${box.name}»`;
        t.eq(text(first('voucher-method')), `طريقة الدفع:${method}`, `V ${name}: طريقة الدفع بصندوقها`);
        t.eq(text(first('voucher-book')), `الحساب:${bookName({ code: sample.book.code, division_kind: sample.book.division_kind })}`, `V ${name}: الحساب`);
        t.eq(text(first('voucher-posted')), sample.posted_by ? `سجّله ${sample.posted_by} يوم ${fmtDay(localDayOf(sample.posted_at))}.` : `سُجّل يوم ${fmtDay(localDayOf(sample.posted_at))}.`, `V ${name}: من سجّله ومتى`);
        t.same(byAction('signatures').map((n) => n.children.map((c) => c.textContent)), [['المستلم', 'أمين الصندوق', 'المحاسب']], `V ${name}: التواقيع الثلاثة`);
        t.eq(text(first('void-stamp')), sample.void ? `ملغى${sample.void.by ? `أُلغي بتاريخ ${fmtDay(sample.void.on_date)} بيد ${sample.void.by}. السبب: ${sample.void.reason}` : `أُلغي بتاريخ ${fmtDay(sample.void.on_date)}. السبب: ${sample.void.reason}`}` : '', `V ${name}: ختم «ملغى» بتاريخه وسببه ومن ألغاه`);
        const style = descendantsOf('style').find((n) => n.getAttribute('data-page-style') === 'A5');
        t.ok(Boolean(style) && style.textContent.includes('size: A5 portrait'), `V ${name}: يُطبع A5`);
        t.eq(first('back')?.getAttribute('href'), `/accounts/parties/${sample.party.id}`, `V ${name}: الرجوع إلى كشف الجهة`);
      });
    }
    t.ok(FIXTURE.voucher_detail.void.void !== null && FIXTURE.voucher_detail.void.allocations.length === 0 && FIXTURE.voucher_detail.receipt.allocations.length > 0, 'شرط العيّنة: سند ملغى بلا توزيع، وسند قبض بتوزيع');

    // ── R: سند التحويل ─────────────────────────────────────────────────────────────────────────────────────────
    const voidTransfer = { ...clone(FIXTURE.transfer_detail.live), note: null, void: { on_date: FIXTURE.transfer_detail.live.on_date, reason: 'نقل مكرّر', by: null } };
    for (const [name, sample] of [['live', FIXTURE.transfer_detail.live], ['void', voidTransfer]]) {
      await step(`R ${name}`, async () => {
        env.fresh({ session: SESSION('accountant'), rpc: { transfer_detail: async () => clone(sample) }, tables });
        await env.mount(`/accounts/transfer/${sample.id}`, [['/accounts/transfer/:id', m.TransferVoucherPage]]);
        t.same(env.calls('transfer_detail'), [{ p_id: sample.id }], `R ${name}: النداء بمعرّف التحويل`);
        t.same([text(first('voucher-title')), byAction('voucher-no').length, text(first('voucher-date'))], ['سند نقل بين الصناديق', 0, `التاريخ: ${fmtDay(sample.on_date)}`], `R ${name}: سند النقل بلا رقم (الترقيم مؤجّل)، و«نقل» لا «تحويل» (L8)`);
        t.same([text(first('transfer-from')), text(first('transfer-to'))], [`نُقل من:صندوق «${sample.from.name}» (${CASH_KIND[sample.from.kind]})`, `إلى:صندوق «${sample.to.name}» (${CASH_KIND[sample.to.kind]})`], `R ${name}: «نُقل من صندوق … إلى صندوق …» بنوعيهما (L8)`);
        t.same([text(first('voucher-amount')), text(first('voucher-words'))], [`مبلغاً قدره:${money(fils(sample.amount))} دينار`, m.amountInWords(fils(sample.amount))], `R ${name}: المبلغ بالأرقام والكلمات`);
        t.eq(text(first('transfer-note')), `البيان:${sample.note ?? 'نقل بين الصناديق'}`, `R ${name}: البيان`);
        t.eq(text(first('void-stamp')), sample.void ? `ملغىأُلغي بتاريخ ${fmtDay(sample.void.on_date)}. السبب: ${sample.void.reason}` : '', `R ${name}: ختم «ملغى»`);
        t.same(byAction('open-box').map((n) => n.getAttribute('href')), [`/accounts/cash/${sample.from.id}`, `/accounts/cash/${sample.to.id}`], `R ${name}: كشفا الصندوقين`);
        t.eq(first('back')?.getAttribute('href'), `/accounts/cash/${sample.from.id}`, `R ${name}: الرجوع إلى كشف الصندوق المحوِّل`);
      });
    }

    // ── Q: صفحة البيع ─────────────────────────────────────────────────────────────────────────────────────────
    const S = FIXTURE.sale_detail;
    const cashRefunded = { ...clone(S), payment: 'credit', payment_refunded: true };
    const voided = { ...clone(S), status: 'void', voided_at: '2026-11-10T10:00:00Z', void_reason: 'بيع مكرّر', can_void: false };
    const noCost = { ...clone(S), cost: {} };
    const saleRoute = [['/sales/:id', m.SaleDocPage]];
    for (const [name, sample, role, url] of [
      ['posted', S, 'manager', `/sales/${S.id}?back=${encodeURIComponent(`/accounts/parties/${S.party_id}`)}`],
      ['refunded', cashRefunded, 'manager', `/sales/${S.id}`],
      ['void', voided, 'manager', `/sales/${S.id}?back=https://example.com`],
      ['storekeeper', noCost, 'storekeeper', `/sales/${S.id}`],
    ]) {
      await step(`Q ${name}`, async () => {
        env.fresh({ session: SESSION(role, { canSeeCost: true }), rpc: { sale_detail: async () => clone(sample) }, tables });
        await env.mount(url, saleRoute);
        t.same(env.calls('sale_detail'), [{ p_sale: S.id }], `Q ${name}: النداء بالفاتورة`);
        t.ok(text().includes(`فاتورة بيع ${sample.doc_no}`), `Q ${name}: العنوان`);
        const party = first('sale-party');
        const link = party?.childNodes.find((c) => c.localName === 'a');
        t.same([text(party), link?.getAttribute('href') ?? null], [sample.party_name, `/accounts/parties/${sample.party_id}`], `Q ${name}: الجهة ورابط كشفها لكلّ دور (0034)`);
        // جملة الدفع حين تزيد على الشريحة وحدها (تصميم المبيعات ٦): نقداً ثمّ رُدّ؛ والملغاة بلا مقبوض تقولها الشريحة.
        t.eq(text(first('sale-payment')), sample.status !== 'void' && sample.payment_refunded ? 'نقداً، ثمّ رُدّ المبلغ' : '', `Q ${name}: الدفع بكلماته`);
        t.eq(text(first('sale-status')), sample.status === 'void' ? 'ملغاة' : sample.free ? 'بلا مقابل' : sample.payment === 'cash' && !sample.payment_refunded ? 'مدفوعة' : 'بالدين', `Q ${name}: الحالة شريحةً بنصّ`);
        // ورقة الفاتورة (تُطبع وتُصوَّر) بجدولها، تحت جدول موادّ الصفحة.
        const lines = tableOf(tablesIn(first('sale-paper'))[0]);
        const price = fils(sample.money.unit_price);
        const voidSale = sample.status === 'void';
        t.same(
          lines.body,
          // ورقة الفاتورة (عقد 0033): السعر بمراتب عمود الأسعار (دينار صحيح بلا كسر).
          [[sample.item_name, qtyCells([sample.qty])[0], UNIT[sample.base_unit], ...(voidSale ? [] : [money(price), money(fils(sample.money.line_total))])]],
          `Q ${name}: سطر الفاتورة بالكمية والوحدة والسعر والمبلغ (والملغاة بلا سعر ولا مبلغ، L6)`,
        );
        t.same(lines.foot, voidSale ? [] : [['المجموع', money(fils(sample.money.line_total))]], `Q ${name}: المجموع (والملغاة بلا مجموع)`);
        // عقد 0033: الصافي والمدفوع والدين على ورقة الفاتورة، والكلفة والربح تحتها لأدوار الكلفة.
        const stats = descendantsOf('dt').map((n) => n.textContent);
        const paper = ['sale-paper-total', 'sale-paper-paid', 'sale-paper-open'].map((action) => text(first(action)));
        const total = fils(sample.money.line_total);
        const paid = fils(sample.money.paid_now);
        t.ok(
          voidSale
            ? paper.every((value) => value === '') && ['كلفة المبيع', 'الربح'].every((label) => !stats.includes(label))
            : paper[0] === `الصافي:${money(total)} دينار` && paper[1] === (sample.payment_refunded ? 'المدفوع عند البيع:قُبض ثمّ رُدّ للزبون، فالمبلغ كلّه بالدين' : paid === 0n ? 'المدفوع عند البيع:لا شيء (المبلغ كلّه بالدين)' : `المدفوع عند البيع:${money(paid)} دينار`) &&
                paper[2] === `الباقي:${money(total - paid)} دينار` && !stats.includes('الربح') && (first('profit-toggle') !== null) === Boolean(sample.cost?.money),
          `Q ${name}: الصافي والمدفوع والدين على الورقة، والكلفة والربح لأدوار الكلفة وحدها (مطويّان خلف «الربح»، D18)؛ والملغاة بلا أيّ منها (لا تُقرأ ديناً قائماً، L6) (${paper.join(' | ')})`,
        );
        t.eq(first('back')?.getAttribute('href'), name === 'posted' ? `/accounts/parties/${S.party_id}` : '/sales', `Q ${name}: الرجوع إلى ?back (الحسابات أو المبيعات) وإلّا المبيعات`);
        if (sample.status === 'void') t.ok(text().includes('أُلغيت هذه الفاتورة') && text().includes(`السبب: ${sample.void_reason}`), 'Q الملغاة بسببها');
      });
    }

    // ── مراجعة 0024 (الشاشات): كلّ إصلاح بفحص يفشل على الشفرة قبله، بالعيّنات الحقيقية أو نسخ منها ─────────────────────────────
    const PAST = ST.supplier_past;
    const SINCE = ST.supplier_since;
    t.ok(
      PAST.to < PAST.today && PAST.books[0].lines.some((line) => line.allocations.some((a) => a.on_date > PAST.to)) && fils(PAST.books[0].closing) !== 0n && fils(SINCE.books[0].brought_forward) !== 0n,
      'شرط العيّنتين: supplier_past فترة انتهت قبل اليوم وسطر سُدّد بعد آخرها، وsupplier_since برصيد سابق غير صفر',
    );

    // H1: كشف فترة مضت (supplier_past الحقيقية: الفترة إلى 15/10 واليوم 10/11): سطر الشراء لا يذكر تسديداً بعد آخر الفترة ولا «والمتبقّي»
    // (باقي اليوم 635,000 يناقض الختام 980,000 له)، وتحت الجدول جملة واحدة تقول إنّ التسديدات حتى آخر الفترة بتوزيع اليوم؛ وإكسل كذلك.
    await step('H1 past period', async () => {
      env.fresh({ session: SESSION('accountant'), rpc: { party_statement_v2: async () => clone(PAST) }, tables });
      await env.mount(`/accounts/parties/${PAST.party.id}?from=${PAST.from}&to=${PAST.to}`, statementRoute);
      const book = PAST.books[0];
      const purchase = book.lines.find((line) => line.detail?.type === 'purchase');
      const settled = text(first('settled', byAction('memo').find((n) => n.getAttribute('data-entry') === purchase.entry_id)));
      const within = purchase.allocations.filter((a) => a.on_date <= PAST.to);
      const after = purchase.allocations.filter((a) => a.on_date > PAST.to);
      t.ok(after.length > 0 && after.every((a) => !settled.includes(a.doc_no)) && !settled.includes('المتبقّي') && !settled.includes(money(fils(purchase.unallocated))), `H1 لا تسديد بعد آخر الفترة ولا باقي اليوم: «${settled}»`);
      t.eq(settled, `سُدّد منه: ${within.map((a) => `${settledDocOf(a, purchase.doc_no)} (${money(fils(a.amount))})`).join('، ')}`, 'H1 التسديدات المؤرّخة حتى آخر الفترة وحدها');
      t.eq(fils(purchase.credit) - within.reduce((sum, a) => sum + fils(a.amount), 0n), -fils(book.closing), 'H1 الشراء − المذكور = الرصيد الختامي للفترة (980,000 له): السطر لا يناقض الختام');
      t.same(byAction('settled-note').map((n) => n.textContent), ['التسديدات المذكورة حتى نهاية الفترة، بحسب التوزيع القائم اليوم.'], 'H1 جملة واحدة تحت جدول الحساب ذي السطور (والحساب بلا سطور بلا جملة)');
      t.eq(byAction('aging-today').length, PAST.books.length, 'H1 وتنبيه «الأعمار محسوبة لليوم» لكلّ حساب (MUT-7)');
      const sheets = xlsxOf(PAST, 'summary').sheets;
      const sheetPurchase = sheets.flatMap((sheet) => sheet.rows).find((row) => row[0] === fmtDay(purchase.on_date) && row[2] === 'فاتورة شراء');
      t.ok(sheetPurchase && after.every((a) => !sheetPurchase[3].includes(a.doc_no)) && !sheetPurchase[3].includes('المتبقّي'), `H1 إكسل: البيان بلا تسديد بعد الفترة ولا الباقي: «${sheetPurchase?.[3]}»`);
      // الجملة آخر صفّ في ورقة كلّ حساب ذي سطور، تحت «مجموع الفترة» وبعرض الجدول (دمجٌ من A إلى H)؛ والحساب بلا سطور بلا جملة.
      const note = 'التسديدات المذكورة حتى نهاية الفترة، بحسب التوزيع القائم اليوم.';
      t.same(
        sheets.map((sheet) => {
          const at = sheet.rows.findIndex((row) => row[0] === note);
          return at < 0 ? null : [at === sheet.rows.length - 1, sheet.rows[at - 1]?.[3], sheet.merges.includes(`A${at + 3}:H${at + 3}`)];
        }),
        PAST.books.map((one) => (one.lines.length ? [true, 'مجموع الفترة', true] : null)),
        'H1 إكسل: والجملة تحت مجموع الفترة بعرض الجدول، لكلّ حساب ذي سطور',
      );
      t.eq(m.settlementText(m.parsePartyStatement(clone(ST.supplier)).books[0].lines.find((line) => line.detail?.type === 'purchase'), null), settledOf(ST.supplier.books[0].lines.find((line) => line.detail?.type === 'purchase')), 'H1 كشف يصل إلى اليوم: التوزيع كلّه والمتبقّي كما كان');
    });

    // MUT-6 وMUT-8: «رصيد سابق» بقيمته (supplier_since الحقيقية، 680,000 له) على الورقة وفي إكسل.
    await step('MUT-6/8 brought forward', async () => {
      env.fresh({ session: SESSION('accountant'), rpc: { party_statement_v2: async () => clone(SINCE) }, tables });
      await env.mount(`/accounts/parties/${SINCE.party.id}`, statementRoute);
      const book = SINCE.books[0];
      const bf = fils(book.brought_forward);
      const section = descendantsOf('section').find((n) => n.getAttribute('data-book') === book.book_id);
      t.same(tableOf(tablesIn(section)[0]).body[0], [fmtDay(SINCE.from), '', '', 'رصيد سابق', '', '', balanceText(bf)], 'MUT-6 أوّل سطر «رصيد سابق» برصيد ما قبل الفترة وجهته');
      t.same(xlsxRows(SINCE, 'summary').find((row) => row[3] === 'رصيد سابق'), [fmtDay(SINCE.from), '', '', 'رصيد سابق', '', '', N(dinars(abs(bf))), side(bf)], 'MUT-8 إكسل: «رصيد سابق» برقمه في خليته وجهته');
    });

    // M1: قاموس المالك (DECISIONS 2026-10-31 §1): «الرصيد عند البداية» لا «رصيد افتتاحي»، و«حركة» لا «قيد».
    t.eq(m.docType({ entryId: 'o', kind: 'opening', docKind: null, detail: null, reverses: null }), 'الرصيد عند البداية', 'M1 نوع مستند الرصيد عند البداية بكلمة المالك');
    t.eq(m.docType({ entryId: 'r', kind: 'opening', docKind: null, detail: null, reverses: 'o' }), 'إلغاء الرصيد عند البداية', 'M1 وإلغاؤه');
    await step('M1 words', async () => {
      const empty = { ...clone(ST.customer), books: [] };
      env.fresh({ session: SESSION('manager'), rpc: { party_statement_v2: async () => clone(empty) }, tables });
      await env.mount(`/accounts/parties/${empty.party.id}`, statementRoute);
      t.ok(text().includes('لا حركات لهذه الجهة بعد.') && !text().includes('قيد'), 'M1 كشف بلا حركات: «لا حركات…» بلا كلمة «قيد»');
      // وملفّ إكسل كشفٍ بلا حسابات ورقةٌ واحدة تقول ما تقوله الشاشة بعرض الجدول (لا ملفّ بلا أوراق لا يفتحه إكسل).
      for (const mode of ['summary', 'open']) {
        const book = xlsxOf(empty, mode);
        t.same(
          [book.problems, book.names, book.sheets.map((sheet) => [sheet.title, sheet.subtitle.startsWith(`الحساب: كلّ حسابات الجهة · المنشأة: ${empty.org.name} · `), sheet.rows.slice(1), sheet.merges])],
          [[], ['كشف حساب'], [[`كشف حساب — ${empty.party.name} — ${fmtDay(empty.from)} إلى ${fmtDay(empty.to)}`, true, [['لا حركات لهذه الجهة بعد.', '', '', '', '', '', '', '']], ['A1:H1', 'A2:H2', 'A4:H4']]]],
          `M1 إكسل كشفٍ بلا حسابات (${mode}): ورقة واحدة «لا حركات لهذه الجهة بعد.» بعرض الجدول`,
        );
      }
      await env.unmount();
      env.fresh({ session: SESSION('manager'), rpc: { party_statement_v2: async () => clone(ST.customer) }, tables });
      await env.mount(`/accounts/parties/${ST.customer.party.id}?mode=detailed`, statementRoute);
      const shown = text();
      t.ok(shown.includes('حركات تُلغى من') && !/قيد|القيود|قيود|افتتاحي/u.test(shown), 'M1 الكشف التفصيلي وقائمة الإلغاء بلا «قيد» ولا «افتتاحي» («حركات تُلغى من …»)');
    });

    // M3: الفترة بالرابط: «اعرض المدّة» يكتبها فيه، وسند من الكشف يرجع إليه بفترته، والمشاركة ترسل رابطاً بها.
    await step('M3 period in the URL', async () => {
      setNavigator();
      const sample = ST.customer;
      env.fresh({ session: SESSION('accountant'), rpc: { party_statement_v2: async () => clone(sample), voucher_detail: async () => clone(FIXTURE.voucher_detail.receipt) }, tables });
      await env.mount(`/accounts/parties/${sample.party.id}?mode=detailed`, [...statementRoute, ['/accounts/voucher/:id', m.VoucherPage]]);
      const form = first('apply-period')?.parentNode;
      const inputs = descendantsOf('input', form);
      for (const [input, value] of [[inputs[0], '01/10/2026'], [inputs[1], '31/10/2026']]) {
        input.value = value;
        fire(input, 'input');
        await settle();
      }
      fire(form, 'submit');
      await settle();
      await settle();
      t.same([env.search().from, env.search().to, env.search().mode], ['2026-10-01', '2026-10-31', 'detailed'], 'M3 المدّة بالرابط مع الصيغة');
      t.same([env.calls('party_statement_v2').at(-1)?.p_from, env.calls('party_statement_v2').at(-1)?.p_to], ['2026-10-01', '2026-10-31'], 'M3 والنداء بها');
      const here = `/accounts/parties/${sample.party.id}?mode=detailed&from=2026-10-01&to=2026-10-31`;
      const voucher = byAction('doc-link').find((n) => (n.getAttribute('href') ?? '').startsWith('/accounts/voucher/'));
      t.eq(new URLSearchParams(voucher?.getAttribute('href')?.split('?')[1] ?? '').get('back'), here, 'M3 رابط السند يرجع إلى الكشف بفترته وصيغته');
      await click(first('share-statement'));
      t.eq(shared.at(-1)?.url, `http://localhost/accounts/parties/${sample.party.id}?from=2026-10-01&to=2026-10-31`, 'M3 رابط المشاركة بالفترة المختارة');
      fire(voucher, 'click', { button: 0 });
      await settle();
      await settle();
      t.eq(first('back')?.getAttribute('href'), here, 'M3 «رجوع» السند إلى الكشف بفترته');
      fire(first('back'), 'click', { button: 0 });
      await settle();
      await settle();
      t.same([env.calls('party_statement_v2').at(-1)?.p_from, env.calls('party_statement_v2').at(-1)?.p_to, env.search().mode], ['2026-10-01', '2026-10-31', 'detailed'], 'M3 الكشف يعود بالفترة نفسها والصيغة (REV-3)');
    });

    // M4: الرجوع إلى قائمة الذمم ببحث فيه مسافة (URLSearchParams يكتبها «+») يُقبل في الكشف وفاتورة البيع، فالقائمة تعود ببحثها.
    await step('M4 back with a search', async () => {
      const debtsBack = `/accounts/debts?${new URLSearchParams({ side: 'receivable', q: 'أبو علي', min: '100,000', sort: 'age' }).toString()}`;
      t.ok(debtsBack.includes('+'), 'شرط: طريق القائمة فيه «+»');
      env.fresh({ session: SESSION('accountant'), rpc: { party_statement_v2: async () => clone(ST.customer) }, tables });
      await env.mount(`/accounts/parties/${ST.customer.party.id}?back=${encodeURIComponent(debtsBack)}`, statementRoute);
      t.eq(first('back')?.getAttribute('href'), debtsBack, 'M4 «رجوع» الكشف إلى قائمة الذمم ببحثها وفلاترها');
      await env.unmount();
      env.fresh({ session: SESSION('manager'), rpc: { sale_detail: async () => clone(FIXTURE.sale_detail) }, tables });
      const movesBack = `/accounts/moves?${new URLSearchParams({ party: FIXTURE.sale_detail.party_id, from: '2026-11-01', to: '2026-11-10' }).toString()}`;
      await env.mount(`/sales/${FIXTURE.sale_detail.id}?back=${encodeURIComponent(debtsBack)}`, [['/sales/:id', m.SaleDocPage]]);
      t.eq(first('back')?.getAttribute('href'), debtsBack, 'M4 «رجوع» فاتورة البيع كذلك');
      await env.unmount();
      env.fresh({ session: SESSION('manager'), rpc: { sale_detail: async () => clone(FIXTURE.sale_detail) }, tables });
      await env.mount(`/sales/${FIXTURE.sale_detail.id}?back=${encodeURIComponent(movesBack)}`, [['/sales/:id', m.SaleDocPage]]);
      t.eq(first('back')?.getAttribute('href'), movesBack, 'M4 والرجوع إلى حركة الأموال بفلاترها');
    });

    // M5: سطر الإلغاء بلا تفصيل يسمّي ما يلغيه من نوع الحركة ومستندها (العكس يحمل نوع الأصل ومستنده، REV-14)، لا «سند صرف».
    {
      const supplier = clone(ST.supplier);
      const paid = supplier.books[0].lines.find((line) => line.detail?.type === 'purchase_payment');
      supplier.books[0].lines.push({ ...clone(paid), entry_id: '00000000-0000-4000-8000-000000000014', seq: '9', on_date: supplier.today, debit: '0', credit: paid.debit, reverses: paid.entry_id, reversed: false, detail: null, allocations: [], unallocated: '0', reason: 'دفع مكرّر', voucher_id: null });
      const parsed = m.parsePartyStatement(supplier);
      const reversal = parsed.books[0].lines.at(-1);
      t.same([m.docType(reversal), m.docType(reversal, parsed.books[0].lines)], ['إلغاء دفع عند الشراء', 'إلغاء دفع عند الشراء'], 'M5 إلغاء الدفع عند الشراء باسمه، بأصله وبلاه');
      const cases = [
        ['payout', 'receipt', 'دفع عند الشراء'],
        ['payment', 'sale', 'قبض عند البيع'],
        ['purchase', 'receipt', 'فاتورة شراء'],
        ['invoice', 'sale', 'فاتورة بيع'],
        ['supplier_return', 'supplier_return', 'مرتجع إلى المورّد'],
        ['bill', 'expense', 'مصروف بالدين'],
        ['adjustment', 'receipt_revalue', 'تصحيح سعر'],
        ['purchase', 'receipt_revalue', 'تسعير شراء'],
        ['payment', null, 'سند قبض'],
        ['payout', null, 'سند صرف'],
      ];
      t.same(
        cases.map(([kind, docKind]) => m.docType({ entryId: 'r', kind, docKind, detail: null, reverses: 'x' })),
        cases.map(([, , type]) => `إلغاء ${type}`),
        'M5 نوع الإلغاء من نوع الحركة ومستندها لكلّ نوع (وسند القبض والصرف لحركة بلا مستند وحدها)',
      );
      const charge = { entryId: 'c', kind: 'purchase', docKind: 'receipt', detail: { type: 'purchase_charge' }, reverses: null };
      t.eq(m.docType({ entryId: 'rc', kind: 'purchase', docKind: 'receipt', detail: null, reverses: 'c' }, [charge]), 'إلغاء أجور شراء', 'M5 إلغاء أجرة الشراء من أصلها في سطور الحساب (لا «فاتورة شراء»)');
      // 0044: سطر «الحسابات» (account_line: لنا invoice وله bill) والنقل بين حسابين (account_transfer offset) باسميهما، لا «فاتورة بيع» و«مصروف بالدين» و«مقاصّة».
      t.same(
        [['invoice', 'account_line', null], ['bill', 'account_line', null], ['offset', 'account_transfer', null], ['bill', 'account_line', 'x'], ['offset', 'account_transfer', 'x']]
          .map(([kind, docKind, reverses]) => m.docType({ entryId: 'a', kind, docKind, detail: null, reverses })),
        ['سطر من «الحسابات»', 'سطر من «الحسابات»', 'نقل بين حسابين', 'إلغاء سطر من «الحسابات»', 'إلغاء نقل بين حسابين'],
        '0044 نوع مستند سطر «الحسابات» والنقل بين حسابين، وإلغاؤهما',
      );
    }

    // M6: إكسل لا يقرأ نصّاً صيغةً: في ملفّ .xlsx كلّ نصّ خليةُ نصّ (inlineStr) ولا صيغة (<f>) في أيّ ورقة، فاسم جهة أو منشأة أو مادّة يبدأ بـ= أو + أو
    // - أو @ أو جدولة يبقى كما كُتب بلا فاصلة عليا (كانت لـCSV)، والأرقام التي تكتبها الشاشة (والسالبة منها) أرقامٌ في خلاياها.
    {
      const TAB = String.fromCharCode(9);
      const evil = clone(ST.supplier);
      evil.party.name = '=HYPERLINK("http://example.invalid/x","افتح")';
      evil.org.name = `${TAB}@SUM(A1)`;
      const purchase = evil.books[0].lines.find((line) => line.detail?.type === 'purchase');
      purchase.detail.lines[0].item_name = '+cmd|calc';
      purchase.detail.lines[1].item_name = '-2+3';
      purchase.detail.warehouse.name = '@مخزن';
      const book = xlsxOf(evil, 'detailed');
      const rows = book.sheets.flatMap((sheet) => sheet.rows);
      t.same([book.problems, book.sheets.map((sheet) => sheet.formulas)], [[], evil.books.map(() => false)], 'M6 ملفّ سليم بلا صيغة في أيّ ورقة');
      t.ok(
        book.sheets.every((sheet) => sheet.title === `كشف حساب — =HYPERLINK("http://example.invalid/x","افتح") — ${fmtDay(evil.from)} إلى ${fmtDay(evil.to)}` && sheet.subtitle.includes(`المنشأة: ${TAB}@SUM(A1) · `)),
        'M6 اسم الجهة والمنشأة نصّاً كما كُتبا (REV-6)',
      );
      t.same(rows.filter((row) => row[2] === 'مادّة' && row[1] === purchase.doc_no).map((row) => row[3]), ['+cmd|calc', '-2+3'], 'M6 أسماء الموادّ نصّاً كما كُتبت');
      t.ok(rows.filter((row) => row[2] === 'فاتورة شراء').every((row) => row[3].startsWith('شراء')), 'M6 البيان كما هو');
      t.ok(fils(purchase.detail.discount) > 0n && rows.some((row) => row[3] === 'الخصم' && JSON.stringify(row[11]) === JSON.stringify(N(dinars(-fils(purchase.detail.discount))))), 'M6 الخصم سالباً رقماً في خليته');
      const cr = xlsxOf({ ...clone(ST.supplier), party: { ...clone(ST.supplier.party), name: `${String.fromCharCode(13)}x` } }, 'summary');
      t.same([cr.problems, cr.sheets[0]?.formulas, cr.sheets[0]?.title], [[], false, `كشف حساب — x — ${fmtDay(ST.supplier.from)} إلى ${fmtDay(ST.supplier.to)}`], 'M6 ورجوع السطر (لا يقبله نصّ XML) يُحذف والاسم نصّ');
    }

    // L2: سطر الشراء أو البيع لا يذكر رقمه هو: الدفع عند الشراء والقبض عند البيع بكلمتهما.
    await step('L2 own number', async () => {
      for (const sample of [ST.supplier, ST.customer]) {
        env.fresh({ session: SESSION('accountant'), rpc: { party_statement_v2: async () => clone(sample) }, tables });
        await env.mount(`/accounts/parties/${sample.party.id}`, statementRoute);
        for (const line of sample.books.flatMap((book) => book.lines).filter((entry) => entry.detail?.type === 'purchase' || entry.detail?.type === 'sale')) {
          const settled = text(first('settled', byAction('memo').find((n) => n.getAttribute('data-entry') === line.entry_id)));
          const own = line.allocations.find((a) => a.doc_no === line.doc_no);
          if (!own) continue;
          t.ok(!settled.includes(`${line.doc_no} (`) && settled.includes(`${line.detail.type === 'purchase' ? 'دُفع عند الشراء' : 'قُبض عند البيع'} (${money(fils(own.amount))})`), `L2 ${line.doc_no}: «${settled}»`);
        }
        await env.unmount();
      }
    });

    // L3: سند سدّد الرصيد عند البداية: تاريخه مرّة واحدة (REV-9).
    await step('L3 voucher opening', async () => {
      const v = clone(FIXTURE.voucher_detail.receipt);
      v.allocations = [{ kind: 'opening', amount: v.amount, doc_id: null, doc_no: null, on_date: '2026-09-26', doc_kind: null, entry_id: '00000000-0000-4000-8000-000000000009' }];
      env.fresh({ session: SESSION('accountant'), rpc: { voucher_detail: async () => v }, tables });
      await env.mount(`/accounts/voucher/${v.entry_id}`, voucherRoute);
      t.eq(text(first('voucher-allocation')), `تسديد الرصيد عند البداية بتاريخ ${fmtDay('2026-09-26')} (${money(fils(v.amount))})`, 'L3 التاريخ مرّة واحدة');
    });

    // L5: عمود السعر وعمود المبلغ في موادّ التفصيلي بمراتب واحدة لكلّ عمود (450.00 مع 333.33، REV-11).
    await step('L5 decimals per column', async () => {
      const x = clone(ST.supplier);
      const purchase = x.books[0].lines.find((line) => line.detail?.type === 'purchase');
      purchase.detail.lines[1].unit_price = '333.33';
      env.fresh({ session: SESSION('accountant'), rpc: { party_statement_v2: async () => clone(x) }, tables });
      await env.mount(`/accounts/parties/${x.party.id}?mode=detailed`, statementRoute);
      const block = byAction('doc-items').find((n) => n.getAttribute('data-entry') === purchase.entry_id);
      const items = tableOf(tablesIn(block)[0]);
      t.same(items.body.map((row) => row[3]), purchase.detail.lines.map((line) => `${money(fils(line.unit_price)).split('.')[0]}.${(fils(line.unit_price) % 100n).toString().padStart(2, '0')}`), 'L5 السعر بمرتبتين في العمود كلّه («450.00» مع «333.33»)');
      t.same(items.body.map((row) => row[4]), purchase.detail.lines.map((line) => money(fils(line.amount))), 'L5 والمبلغ بلا كسور (عموده كلّه صحيح)');
    });

    // L7: إكسل التفصيلي فيه موادّ كلّ مستند تحت سطره (REV-7): المادّة وكميتها ووحدتها وسعرها ومبلغها، ثمّ المجموع والخصم والأجور والصافي؛ والأرقام في
    // خلاياها، والكمية بمراتب عمودها كالشاشة (أقلّ ما يبيّن كلّ الكميات).
    {
      const rows = xlsxRows(ST.supplier, 'detailed');
      t.same(rows.find((row) => row[0] === 'التاريخ'), ['التاريخ', 'رقم المستند', 'نوع المستند', 'البيان', 'عليه (مدين)', 'له (دائن)', 'الرصيد', 'عليه أو له', 'الكمية', 'الوحدة', 'السعر', 'المبلغ'], 'L7 رأس التفصيلي بأعمدة الموادّ بعد أعمدة الكشف');
      const purchase = ST.supplier.books[0].lines.find((line) => line.detail?.type === 'purchase');
      const d = purchase.detail;
      const at = rows.findIndex((row) => row[0] === fmtDay(purchase.on_date) && row[2] === 'فاتورة شراء');
      t.same(
        rows.slice(at + 1, at + 1 + d.lines.length),
        d.lines.map((line) => ['', d.doc_no, 'مادّة', line.item_name, '', '', '', '', N(kilos(line.qty)), unitOf(line.unit_label), N(dinars(fils(line.unit_price))), N(dinars(fils(line.amount)))]),
        'L7 صفّ لكلّ مادّة تحت سطر الشراء، وأرقامه في خلاياها',
      );
      const footers = [
        ['مجموع الموادّ', N(dinars(fils(d.lines_total)))],
        ...(fils(d.discount) > 0n ? [['الخصم', N(dinars(-fils(d.discount)))]] : []),
        ...d.charges.map((c) => [c.paid === 'cash' ? `أجور ${c.label} ${money(fils(c.amount))}: نقداً، خارج هذه الحركة` : `أجور ${c.label} ${money(fils(c.amount))}: على حساب جهة الأجرة، خارج هذه الحركة`, '']),
        ['الصافي (مبلغ الحركة)', N(dinars(fils(d.net)))],
      ];
      const foot = rows.slice(at + 1 + d.lines.length, at + 1 + d.lines.length + footers.length);
      t.same(foot.map((row) => [row[3], row[11] ?? '']), footers, 'L7 ثمّ المجموع والخصم والأجور والصافي = مبلغ الحركة (في عمود المبلغ)');
      t.eq(xlsxRows(ST.supplier, 'summary').filter((row) => row[2] === 'مادّة').length, 0, 'L7 والمختصر بلا موادّ');
      const [sheet] = xlsxOf(ST.supplier, 'detailed').sheets;
      const qtyDecimals = Math.max(0, ...ST.supplier.books[0].lines.flatMap((line) => (['purchase', 'sale', 'supplier_return'].includes(line.detail?.type) && !line.reverses ? line.detail.lines.map((one) => one.qty) : line.detail?.type === 'revaluation' && !line.reverses ? [line.detail.qty] : [])).map((value) => (milli(value) % 1000n).toString().padStart(3, '0').replace(/0+$/, '').length));
      t.ok(
        sheet.formats.every((formats) => formats[8] === undefined || formats[8] === null || formats[8] === (qtyDecimals ? `#,##0.${'0'.repeat(qtyDecimals)}` : '#,##0')),
        `L7 الكمية بمراتب عمودها كالشاشة (${qtyDecimals}) وفواصل الآلاف`,
      );
      // كميةٌ بكسر وسعرٌ بفلس: عمود الكمية بمرتبة واحدة كالشاشة (250.5 و500.0) والقيمة كاملة بمراتبها الثلاث، وعمود السعر بمرتبتين (333.33 و1,200.00)؛
      // وفي العيّنة بلا كسر ولا فلس العمودان بلا كسر.
      const fraction = clone(ST.supplier);
      const fp = fraction.books[0].lines.find((line) => line.detail?.type === 'purchase');
      fp.detail.lines[0].qty = '250.5';
      fp.detail.lines[0].unit_price = '333.33';
      const cellsOf = (statement, line) => {
        const [one] = xlsxOf(statement, 'detailed').sheets;
        const y = one.rows.findIndex((row) => row[0] === fmtDay(line.on_date) && row[2] === 'فاتورة شراء');
        return line.detail.lines.map((_, i) => [one.rows[y + 1 + i]?.[8], one.formats[y + 1 + i]?.[8], one.rows[y + 1 + i]?.[10], one.formats[y + 1 + i]?.[10]]);
      };
      t.same(
        cellsOf(fraction, fp),
        [
          [N('250.500'), '#,##0.0', N('333.33'), '#,##0.00'],
          [N(kilos(fp.detail.lines[1].qty)), '#,##0.0', N(dinars(fils(fp.detail.lines[1].unit_price))), '#,##0.00'],
        ],
        'L7 كميةٌ بكسر: عمود الكمية بمرتبة واحدة والقيمة كاملة؛ وسعرٌ بفلس: عمود السعر بمرتبتين',
      );
      t.same(
        cellsOf(ST.supplier, purchase).map((cells) => [cells[1], cells[3]]),
        purchase.detail.lines.map(() => ['#,##0', '#,##0']),
        'L7 وبلا كسر ولا فلس: العمودان بلا كسر وبفواصل الآلاف',
      );
    }

    // L8: عمود الجهة في أعمار الكشف «عليه أو له»، وشهر المصروف بالدين باسمه لا «11/2026».
    await step('L8 words', async () => {
      const x = clone(ST.supplier);
      const [book] = x.books;
      const template = book.lines[0];
      book.lines.push({ ...clone(template), entry_id: '00000000-0000-4000-8000-000000000081', seq: '20', kind: 'bill', doc_kind: 'expense', doc_id: '00000000-0000-4000-8000-000000000082', doc_no: null, debit: '0', credit: '25000', detail: { type: 'expense', expense_id: '00000000-0000-4000-8000-000000000082', category: 'كهرباء', division_kind: 'feed_mill', note: null, for_month: '2026-10-01' }, allocations: [], unallocated: '25000' });
      env.fresh({ session: SESSION('accountant'), rpc: { party_statement_v2: async () => clone(x) }, tables });
      await env.mount(`/accounts/parties/${x.party.id}`, statementRoute);
      const memo = text(byAction('memo').find((n) => n.getAttribute('data-entry') === '00000000-0000-4000-8000-000000000081'));
      t.ok(memo.startsWith('مصروف كهرباء لشهر تشرين الأول 2026') && !memo.includes('10/2026'), `L8 شهر المصروف باسمه: «${memo}»`);
      t.eq(tableOf(tablesIn(first('aging'))[0]).headers[0], 'عليه أو له', 'L8 عمود الجهة في الأعمار «عليه أو له»');
    });

    // L9: «المفتوح فقط»: دفعة مقدّمة بسند قبض تفتح سندها، والتسعير المفتوح يفتح استلامه (بفهرس رقم الشراء).
    await step('L9 open links', async () => {
      const x = clone(ST.supplier);
      const [book] = x.books;
      book.open_items.push({ kind: 'payout', side: 'debit', amount: '70000', doc_id: null, doc_no: 'PY-2026-0009', on_date: '2026-11-01', settled: '0', age_days: 9, doc_kind: null, entry_id: '00000000-0000-4000-8000-000000000091', remaining: '70000' });
      env.fresh({ session: SESSION('accountant'), rpc: { party_statement_v2: async () => clone(x) }, tables });
      const here = `/accounts/parties/${x.party.id}?mode=open`;
      await env.mount(here, statementRoute);
      const links = byAction('doc-link').map((n) => [n.textContent, n.getAttribute('href')]);
      t.ok(links.some(([doc, href]) => doc === 'PY-2026-0009' && href === backed('/accounts/voucher/00000000-0000-4000-8000-000000000091', here)), 'L9 الدفعة المقدّمة تفتح سندها');
      const revalue = x.books.flatMap((entry) => entry.open_items).find((item) => item.doc_kind === 'receipt_revalue');
      const receipt = x.books.flatMap((entry) => entry.lines).find((line) => line.detail?.type === 'revaluation').detail.receipt_id;
      t.ok(links.some(([doc, href]) => doc === revalue.doc_no && href === backed(`/inventory/receipts/${receipt}`, here)), 'L9 التسعير المفتوح يفتح استلامه');
    });
  } finally {
    restoreDom();
    delete globalThis.__mb;
    if (savedNavigator) Object.defineProperty(globalThis, 'navigator', savedNavigator);
    URL.createObjectURL = savedCreate;
    URL.revokeObjectURL = savedRevoke;
    if (savedClick) Object.defineProperty(proto, 'click', savedClick);
    else delete proto.click;
  }

  function descendantsOf(tag, scope = globalThis.document.body) {
    const out = [];
    const walk = (node) => {
      for (const child of node?.childNodes ?? []) {
        if (child.nodeType === 1) {
          if (tag === '*' || child.localName === tag) out.push(child);
          walk(child);
        }
      }
    };
    walk(scope);
    return out;
  }
}
