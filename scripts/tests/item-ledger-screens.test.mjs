// دفتر المادّة في ملفّها شهراً بشهر (0041، كلمة المالك 2026-12-03 ورسالة الزبون: «الملف مالتها الوارد للذرة والصادر من عدها… ومنين أجت، من يا مورد،
// وإذا خرجت… يكتب لي بالملاحظات… استعن بسهولة ترتيب ملفات الاكسل»؛ عقد docs/plans/0041/contract-0041.md «الشاشات» 3). react-dom/client الحقيقي على DOM صغير
// (dom.mjs) يشغّل StockRoutes الحقيقية (ملفّ المادّة)، وrepo/purchases الحقيقي (parseItemLedger وloadItemLedger) على core بديل يسجّل كلّ نداء ويجيب بعيّنات
// العقد (fixtures/item-ledger-0041.hand.json، وعيّنات القاعدة الحقيقية item-ledger-0041.json حين تصل من الجزء D).
// P المحلّل بصرامة والنداء بمعاملاته، وكمية الدفعة بالطنّ؛ T الجدول: الأعمدة، وصفّ رصيد أوّل الشهر، والتسلسل، والمجموع ورصيد آخر الشهر (أو حتى اليوم)؛
// N ملاحظة كلّ نوع مستند بجملتها وروابطها ورقمه إلى صفحته وملاحظته المكتوبة؛ M الشهر في الرابط بالسهمين و«هذا الشهر» وزرّ الرجوع؛ V «أظهر كلّ الملغى»؛
// S المخازن (والأوّل بموجود، ومخزن واحد يُسمّى، وبلا مخازن لا قسم، والمادّة النافدة بمخزن حركاتها)؛ K إعادة قراءة الملفّ تُبقي الدفتر مرسوماً؛
// E الرفض والفشل والشهر الفارغ وحدّ السطور؛ O الدفتر قبل «المشتريات بأسعارها»؛ I العيّنات كلّها تمرّ بالمحلّل والجدول ومعادلات الرصيد.
// وهي «حركات المادّة» القديمة (S16 وR-R8 في day-balance) على الدفتر الجديد. كلّ فحص هنا يفشل على 9cf1a4e (لا item_ledger ولا دفتر) إلّا ما وُسم «ضابط».
// وR مراجعة 0041 (تفشل على b3cf440): R5 شريط الأشهر يلتفّ، وR10 لا سنة صفر، وR11 روابط السطر الملغى أخفت كجمله في كلّ عيّنة.
import { build } from 'esbuild';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { descendants, fire, installDom, settle } from './dom.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const FIXTURES = path.join(ROOT, 'scripts', 'tests', 'fixtures');
const HAND = JSON.parse(readFileSync(path.join(FIXTURES, 'item-ledger-0041.hand.json'), 'utf8'));
// عيّنات القاعدة الحقيقية (supabase/tests/hall-order-ledger.test.mjs بـHALL_ORDER_SAMPLES_OUT=1) إلزامية بعد التكامل: ملفّ غائب يُفشل الفحص.
const REAL_PATH = path.join(FIXTURES, 'item-ledger-0041.json');
if (!existsSync(REAL_PATH)) throw new Error(`عيّنات القاعدة الحقيقية غائبة: ${REAL_PATH}`); // i18n-ok: رسالة فحص للمطوّر
const REAL = JSON.parse(readFileSync(REAL_PATH, 'utf8'));
const real = (name) => JSON.stringify(path.join(ROOT, 'src', 'lib', 'repo', `${name}.ts`));
const routed = (file, names) => `export * from ${real(file)}; ${names.map((n) => `export const ${n} = (...a) => globalThis.__il.call('${n}', a);`).join(' ')}`;
const STUBS = {
  inventory: routed('inventory', ['loadOrgSetup', 'createItem', 'findItemTwins', 'listItems', 'createItemCategory', 'loadItem', 'setArchived', 'listItemUnits', 'loadItemPurchases', 'loadStoresOverview', 'loadStockOnHand', 'loadStockValues', 'loadItemLots', 'loadItemMoves', 'updateItem']),
  purchasing: routed('purchasing', ['searchSuppliers', 'supplierTwins', 'createSupplier', 'createCustomer', 'listBoxes']),
  counts: `export * from ${real('counts')}; export const loadApprovals = () => Promise.resolve({ counts: 0, uses: 0 });`,
  mill: routed('mill', ['loadMill', 'loadBuilder', 'loadRecipe', 'loadBatch', 'loadExpenseCategories', 'loadMillStores']),
  session: 'export const useSession = () => globalThis.__il.session; export const sessionStore = { get: () => globalThis.__il?.session ?? { status: "loading" } };',
  Toast: 'export const toast = (spec) => { globalThis.__il.toasts.push(spec); }; export function Toaster() { return null; }',
};
const CORE_FOR = /src\/lib\/repo\/(?:purchases|storeMarks|dayBalance)\.ts$/u;
const CORE = [
  'export const call = async (fn, args) => globalThis.__il.rpc(fn, args);',
  'export const send = () => new Promise(() => {});',
  'export const classifyPostgrest = (error) => Object.assign(new Error(error.code ?? "postgrest"), error);',
].join('\n');
const stubs = {
  name: 'il-stubs',
  setup(b) {
    b.onResolve({ filter: /\/lib\/session$|\/lib\/repo\/(inventory|purchasing|counts|mill)$|\/Toast$/ }, (args) => ({ path: args.path.split('/').at(-1), namespace: 'il-stub' }));
    b.onLoad({ filter: /.*/, namespace: 'il-stub' }, (args) => ({ contents: STUBS[args.path], resolveDir: ROOT, loader: 'js' }));
    b.onResolve({ filter: /^\.\/core$/ }, (args) => (CORE_FOR.test(args.importer.replace(/\\/g, '/')) ? { path: 'core', namespace: 'il-core' } : undefined));
    b.onLoad({ filter: /.*/, namespace: 'il-core' }, () => ({ contents: CORE, resolveDir: ROOT, loader: 'js' }));
  },
};

async function bundle() {
  const entry = [
    "export { createElement as h } from 'react';",
    "export { createRoot } from 'react-dom/client';",
    "export { flushSync } from 'react-dom';",
    "export { MemoryRouter, Routes, Route, useLocation, useNavigate } from 'react-router-dom';",
    "export { default as StockRoutes } from './src/pages/inventory/StockRoutes.tsx';",
    "export { parseItemLedger, ledgerMonth, loadItemLedger, LEDGER_KINDS } from './src/lib/repo/purchases.ts';",
    "export { batchText, shiftLedgerMonth, ledgerMonthLabel, docPage, firstMovesStore } from './src/pages/inventory/ItemLedger.tsx';",
    "export { RowShapeError } from './src/lib/repo/inventory.ts';",
    "export { onlineStore } from './src/lib/online.ts';",
    "export { RejectedError, NetworkError } from './src/lib/errors.ts';",
  ].join('\n');
  const result = await build({
    stdin: { contents: entry, resolveDir: ROOT, loader: 'tsx' },
    bundle: true,
    loader: { '.css': 'empty' },
    write: false,
    format: 'esm',
    platform: 'node',
    target: 'node20',
    jsx: 'automatic',
    logLevel: 'silent',
    define: { 'import.meta.env.DEV': 'false', __APP_VERSION__: '"test"', 'process.env.NODE_ENV': '"production"' },
    plugins: [stubs],
  });
  return import(`data:text/javascript;base64,${Buffer.from(result.outputFiles[0].text).toString('base64')}`);
}

const body = () => globalThis.document.body;
const all = () => descendants(body());
const byAction = (name, root = body()) => descendants(root).filter((n) => n.getAttribute('data-action') === name);
const text = () => body().textContent;
const disabled = (node) => Boolean(node?.hasAttribute('disabled'));
const click = async (node, init = {}) => {
  if (node) fire(node, 'click', { button: 0, ...init });
  await settle();
  await settle();
};
const clone = (value) => JSON.parse(JSON.stringify(value));
const safe = (fn) => {
  try {
    return fn();
  } catch (error) {
    return `threw:${error?.message ?? error}`;
  }
};
const deferred = () => {
  let resolve;
  const promise = new Promise((ok) => {
    resolve = ok;
  });
  return { promise, resolve };
};

/** كلّ كائن في الشجرة بمفاتيح شكلٍ (عيّنات الجزء D أينما كانت في ملفّها). */
function shapes(root, keys) {
  const found = [];
  const walk = (value) => {
    if (Array.isArray(value)) value.forEach(walk);
    else if (value && typeof value === 'object') {
      if (keys.every((key) => key in value)) found.push(value);
      Object.values(value).forEach(walk);
    }
  };
  walk(root);
  return found;
}

const section = () => byAction('item-ledger')[0] ?? null;
const table = () => (section() ? descendants(section()).find((n) => n.localName === 'table') ?? null : null);
const part = (name) => (table() ? table().children.find((n) => n.localName === name) ?? null : null);
const heads = () => (part('thead') ? descendants(part('thead')).filter((n) => n.localName === 'th').map((n) => n.textContent) : null);
const bodyRows = () => (part('tbody') ? part('tbody').children.filter((n) => n.localName === 'tr') : []);
const cells = (tr) => (tr?.children ?? []).map((n) => n.textContent);
const footCells = () => (part('tfoot') ? descendants(part('tfoot')).filter((n) => n.localName === 'td' || n.localName === 'th').map((n) => n.textContent) : null);
/** سطر الدفتر (tr) برقم مستنده. */
const rowWith = (doc, nth = 0) => bodyRows().filter((tr) => byAction('ledger-doc', tr).some((n) => n.textContent === doc))[nth] ?? null;
const phrase = (tr) => byAction('ledger-phrase', tr)[0]?.textContent ?? null;
const links = (tr) => (tr ? descendants(tr).filter((n) => n.localName === 'a').map((n) => [n.getAttribute('data-action'), n.textContent, n.getAttribute('href')]) : null);

export default async function (t) {
  const I = HAND.ids;
  const restore = installDom();
  let root = null;
  let m = null;
  try {
    m = await bundle();
    m.onlineStore.set(true);

    // ── P: المحلّل والنداء وكمية الدفعة ────────────────────────────────────────────────────────────────────────────────
    const corn = HAND.corn;
    const shape = (fn) => {
      try {
        fn();
        return 'ok';
      } catch (error) {
        return error instanceof m.RowShapeError ? error.message : `threw:${error?.message ?? error}`;
      }
    };
    {
      const parsed = safe(() => m.parseItemLedger(corn, I.corn, I.raw_store));
      t.same(
        safe(() => [parsed.item, parsed.warehouse, parsed.month, parsed.today, parsed.prev, parsed.next, parsed.voided, parsed.opening, parsed.inTotal, parsed.outTotal, parsed.closing, parsed.rows.length, parsed.more]),
        [{ id: I.corn, name: 'ذره', baseUnit: 'kg' }, { id: I.raw_store, name: 'مخزن المواد الأوّلية' }, '2026-11-01', '2026-12-03', true, true, false, 12_500_000n, 61_860_500n, 8_432_500n, 65_928_000n, 12, false],
        'P رأس الدفتر: المادّة ووحدتها والمخزن والشهر واليوم والسابق والتالي، والكمّيات بالآلاف',
      );
      t.same(
        safe(() => parsed.rows[1]),
        {
          on: '2026-11-05', kind: 'production', docId: corn.rows[1].doc_id, doc: 'PD-2026-0020', in: null, out: 1_550_000n, balance: 72_248_000n, reversal: false, voided: false,
          party: null, recipe: { name: 'جرش بياض احمر', batchKg: 5_000_000n, output: false }, hall: null, store: null, otherItem: null, category: null, reason: null, note: null, ofSale: null,
        },
        'P سطر الإنتاج: الصادر وحده، والخلطة وكمية دفعتها، والباقي null',
      );
      t.same(
        safe(() => [parsed.rows[0].party, parsed.rows[0].note, parsed.rows[3].store, parsed.rows[6].otherItem, parsed.rows[8].category]),
        [{ id: I.supplier, name: 'مكتب الحاج علي' }, 'دفعة الشهر', { id: I.field_store, name: 'مخزن الحقل' }, { id: I.ground, name: 'ذرة مجروشة' }, 'تجارب'],
        'P ما يملأ كلّ نوع: المورّد وملاحظة المستند، والمخزن الآخر، والمادّة الأخرى، وفئة المصروف',
      );
      t.same(safe(() => m.parseItemLedger(HAND.feed).rows[1].hall), { id: I.hall4, name: 'قاعه 4', site: 'حقل لحم', kind: 'broiler' }, 'P القاعة بحقلها ونوع قسمه');
      t.same(safe(() => m.parseItemLedger(HAND.corn_voided).rows.map((row) => [row.voided, row.reversal, row.reason])), [[false, false, null], [true, false, null], [false, true, 'خطأ في الكمية'], [false, false, null]], 'P الملغى: الأصل voided والعكس reversal بسببه');
      const row = (over) => ({ ...clone(corn), rows: [{ ...clone(corn.rows[0]), ...over }] });
      t.same(
        [
          shape(() => m.parseItemLedger(corn, I.feed)),
          shape(() => m.parseItemLedger(corn, I.corn, I.field_store)),
          shape(() => m.parseItemLedger({ ...clone(corn), month: '2026-11-15' })),
          shape(() => m.parseItemLedger({ ...clone(corn), month: '2026-13-01' })),
          shape(() => m.parseItemLedger({ ...clone(corn), today: '3/12/2026' })),
          shape(() => m.parseItemLedger({ ...clone(corn), opening: '12.5 طن' })),
          shape(() => m.parseItemLedger({ ...clone(corn), closing: null })),
          shape(() => m.parseItemLedger({ ...clone(corn), more: 'no' })),
          shape(() => m.parseItemLedger(row({ kind: 'receipt_revalue' }))),
          shape(() => m.parseItemLedger(row({ in: null, out: null }))),
          shape(() => m.parseItemLedger(row({ in: '-1.000' }))),
          shape(() => m.parseItemLedger(row({ out: '0.000' }))),
          shape(() => m.parseItemLedger(row({ on: '2026-10-31' }))),
          shape(() => m.parseItemLedger(row({ reversal: true, voided: true }))),
          shape(() => m.parseItemLedger(row({ party: { id: I.supplier } }))),
          shape(() => m.parseItemLedger(row({ hall: { id: I.hall4, name: 'قاعه 4', site: 'حقل لحم', kind: 'hatchery' } }))),
          shape(() => m.parseItemLedger(row({ recipe: { name: 'م/1', batch_kg: '0.000', output: false } }))),
          shape(() => m.parseItemLedger(row({ recipe: { name: 'م/1', batch_kg: null, output: 'no' } }))),
          shape(() => m.parseItemLedger(row({ doc: '' }))),
          shape(() => m.parseItemLedger({ ...clone(corn), item: { ...corn.item, base_unit: 'ton' } })),
          shape(() => m.parseItemLedger(row({ note: '', category: null, recipe: { name: 'م/1', batch_kg: null, output: false } }))),
        ],
        [
          'row_shape:item', 'row_shape:warehouse', 'row_shape:month', 'row_shape:month', 'row_shape:today', 'row_shape:opening', 'row_shape:closing', 'row_shape:more',
          'row_shape:kind', 'row_shape:in', 'row_shape:in', 'row_shape:out', 'row_shape:on', 'row_shape:voided', 'row_shape:name', 'row_shape:kind', 'row_shape:batch_kg', 'row_shape:output',
          'row_shape:doc', 'row_shape:base_unit', 'ok',
        ],
        'P الصرامة: مادّة أو مخزن غير المطلوب، وشهر لا يبدأ بأوّله أو غير صالح، ويوم بغير YYYY-MM-DD، وكمية ليست رقماً أو غائبة، ونوع مستند مجهول، وسطر بلا وارد ولا صادر، وكمية سالبة أو صفر، ويوم خارج الشهر، وأصل وعكس معاً، وجهة بلا اسم، وقاعة بنوع غريب، ودفعة بلا كمية موجبة؛ وما يأتي null أو فارغاً يُقرأ null',
      );
      t.same(
        [m.ledgerMonth('2026-11'), m.ledgerMonth('2026-13'), m.ledgerMonth('2026-11-01'), m.ledgerMonth(null), m.ledgerMonth('11-2026')],
        ['2026-11', null, null, null, null],
        'P الشهر في الرابط «YYYY-MM» وحده، وغيره شهر اليوم',
      );
      t.same([m.ledgerMonth('0000-01'), m.ledgerMonth('0001-01')], [null, '0001-01'], 'R10 لا سنة صفر في PostgreSQL: «0000-01» شهر اليوم لا رفضٌ من الخادم، و«0001-01» شهر صالح');
      t.same(
        [m.batchText(5_000_000n), m.batchText(12_250_000n), m.batchText(1_000_000n), m.batchText(750_000n), m.batchText(1_000_500n), m.batchText(999_999_000n)],
        ['5 أطنان', '12.25 طنّ', 'طنّ واحد', '750 كغم', '1,000.5 كغم', '999.999 طنّ'],
        'P كمية الدفعة: من ألف كيلو فأكثر بالطنّ بلا أصفار زائدة، وأقلّ بالكيلو، وكسر الكيلو فوق الطنّ بالكيلو فلا يختفي',
      );
      // بعد «لإنتاج» مرآة private.batch_text في 0041 حرفاً بحرف (مراجعة 0041): الجدول بحروف مرمّزة فلا يخفي النسخ شدّةً أو تنويناً (طنّ بالشدّة U+0651،
      // وطنّاً بالألف وتنوين الفتح U+064B، وأطنان بالهمزة U+0623)، ثمّ جدول batch_text في عيّنات القاعدة الحقيقية حين يكون فيها.
      const TON = '\u{637}\u{646}\u{651}'; // i18n-ok: حروف الطنّ لجدول الفحص
      const KG = '\u{643}\u{63A}\u{645}'; // i18n-ok: حروف الكيلو لجدول الفحص
      const FEW = '\u{623}\u{637}\u{646}\u{627}\u{646}'; // i18n-ok: «أطنان» لجدول الفحص
      const MANY = `${TON}\u{627}\u{64B}`;
      const BATCH = [
        ['1000.000', `${TON} \u{648}\u{627}\u{62D}\u{62F}`],
        ['2000.000', `${TON}\u{64A}\u{646}`],
        ['3000.000', `3 ${FEW}`],
        ['10000.000', `10 ${FEW}`],
        ['11000.000', `11 ${MANY}`],
        ['20000.000', `20 ${MANY}`],
        ['99000.000', `99 ${MANY}`],
        ['100000.000', `100 ${TON}`],
        ['101000.000', `101 ${TON}`],
        ['102000.000', `102 ${TON}`],
        ['103000.000', `103 ${FEW}`],
        ['111000.000', `111 ${MANY}`],
        ['1250000.000', `1,250 ${MANY}`],
        ['2500.000', `2.5 ${TON}`],
        ['12250.000', `12.25 ${TON}`],
        ['1234567.000', `1,234.567 ${TON}`],
        ['1000.500', `1,000.5 ${KG}`],
        ['750.000', `750 ${KG}`],
        ['999.000', `999 ${KG}`],
        ['0.250', `0.25 ${KG}`],
        ['0.000', `0 ${KG}`],
        [null, '\u{2014}'],
      ];
      /** «1000.500» (كمية الخادم بثلاث مراتب) بالآلاف. */
      const milliOf = (text) => {
        const [whole, fraction = ''] = text.split('.');
        return BigInt(whole) * 1000n + BigInt(`${fraction}000`.slice(0, 3));
      };
      const texts = (pairs) => pairs.map(([kg]) => safe(() => m.batchText(kg === null ? null : milliOf(kg))));
      t.same(
        texts(BATCH),
        BATCH.map(([, words]) => words),
        'P الطنّ بصيغة العدد كـprivate.batch_text: «طنّ واحد» و«طنّين» بلا رقم، و«3 أطنان» و«103 أطنان»، و«11 طنّاً» و«1,250 طنّاً»، و«100 طنّ» و«101 طنّ» و«102 طنّ»، والكسر «2.5 طنّ» و«1,234.567 طنّ»؛ وتحت الطنّ وكسر الكيلو بالكيلو («0 كغم» و«1,000.5 كغم»)، وبلا كمية «—»',
      );
      // جدول القاعدة نفسه (عيّنات 0041 بعد batch_text): كلّ زوج فيه كما يكتبه المنسّق. والجدول إلزاميّ بعد التكامل كالعيّنات نفسها: عيّنات بلا جدول
      // تُفشل الفحص (لا ضابطاً يعبر).
      const realPairs = Array.isArray(REAL.batch_text) ? REAL.batch_text : [];
      t.ok(realPairs.length >= 20, `P عيّنات القاعدة الحقيقية فيها جدول batch_text (${realPairs.length} زوجاً)`);
      t.same(texts(realPairs), realPairs.map(([, words]) => words), `P batch_text في عيّنات القاعدة الحقيقية (${realPairs.length} زوجاً): المنسّق يكتب كلّ كمية كما تكتبها القاعدة`);
      t.same([m.shiftLedgerMonth('2026-01', -1), m.shiftLedgerMonth('2026-12', 1), m.shiftLedgerMonth('2026-11', -13), m.ledgerMonthLabel('2026-11-01'), m.ledgerMonthLabel('2027-01')], ['2025-12', '2027-01', '2025-10', 'تشرين الثاني 2026', 'كانون الثاني 2027'], 'P الشهر السابق والتالي عبر السنة، واسمه كما يُكتب في العراق');
      t.same([m.firstMovesStore([{ warehouseId: 'a', qty: 0n }, { warehouseId: 'b', qty: 5n }]), m.firstMovesStore([{ warehouseId: 'a', qty: 0n }]), m.firstMovesStore([])], ['b', 'a', null], 'P المخزن الأوّل: أوّل مخزن فيه شيء، وإلّا الأوّل');
      const calls = [];
      globalThis.__il = { rpc: async (fn, args) => (calls.push([fn, args]), clone(corn)) };
      await safe(() => m.loadItemLedger(I.corn, I.raw_store, null, false));
      await safe(() => m.loadItemLedger(I.corn, I.raw_store, '2026-10', true));
      t.same(
        calls,
        [
          ['item_ledger', { p_item: I.corn, p_warehouse: I.raw_store, p_month: null, p_voided: false }],
          ['item_ledger', { p_item: I.corn, p_warehouse: I.raw_store, p_month: '2026-10-01', p_voided: true }],
        ],
        'P النداء item_ledger بالمادّة والمخزن وأوّل الشهر (null: شهر اليوم) والملغى',
      );
      delete globalThis.__il;
    }

    // ── الشاشة ─────────────────────────────────────────────────────────────────────────────────────────────────────
    const ws = (role, over = {}) => ({
      userId: `u-${role}`, orgId: 'org-1', orgName: 'مشروع الدواجن', memberId: 'm-1', displayName: 'علي', phone: null, role, scopes: [],
      divisions: ['feed_mill', 'general'], canSeeCost: true, canSeeAccounts: true, canSeeSales: true, invites: [], subscription: 'active', confirmedAt: 1, ...over,
    });
    const KEEPER = { status: 'ready', workspace: ws('storekeeper') };
    const store = (id, name, qty) => ({ warehouse_id: id, name, kind: 'raw', qty, available: qty, expired: '0.000' });
    const fileOf = (over = {}) => ({
      today: '2026-12-03', can_record: false, can_edit: false,
      item: { id: I.corn, name: 'ذره', kind: 'raw', base_unit: 'kg', density_kg_per_l: null, archived: false, tracks_expiry: false, version: 2 },
      on_hand_qty: '65928.000', purchased_qty: '61298.000', purchases_count: 0, purchases: [], more: false,
      stores: [store(I.raw_store, 'مخزن المواد الأوّلية', '65928.000')], ...over,
    });
    const TWO_STORES = { stores: [store(I.field_store, 'مخزن الحقل', '0.000'), store(I.raw_store, 'مخزن المواد الأوّلية', '65928.000')] };
    let where = '';
    let go = null;
    const fresh = (rpcs = {}) => {
      const log = [];
      globalThis.__il = {
        session: KEEPER,
        toasts: [],
        call: () => new Promise(() => {}),
        rpc(fn, args) {
          log.push([fn, args]);
          const handler = rpcs[fn];
          if (!handler) return new Promise(() => {});
          return handler(args, log.filter(([name]) => name === fn).length);
        },
      };
      return log;
    };
    const named = (log, name) => log.filter(([n]) => n === name).map(([, args]) => args);
    function Probe() {
      const location = m.useLocation();
      go = m.useNavigate();
      where = `${location.pathname}${location.search}`;
      return null;
    }
    const mount = async (url) => {
      const container = globalThis.document.createElement('div');
      body().appendChild(container);
      root = m.createRoot(container);
      m.flushSync(() => root.render(m.h(m.MemoryRouter, { initialEntries: [url] }, m.h(Probe), m.h(m.Routes, null, m.h(m.Route, { path: '/inventory/*', element: m.h(m.StockRoutes) })))));
      await settle();
      await settle();
    };
    const step = async (label, fn) => {
      try {
        await fn();
      } catch (error) {
        t.ok(false, `${label}: رمى ${error?.stack ?? error}`);
      }
      if (root) {
        m.flushSync(() => root.unmount());
        root = null;
      }
      body().textContent = '';
      delete globalThis.__il;
    };
    const FILE_URL = `/inventory/items/${I.corn}`;
    /** دفتر بشهره من العيّنات: corn لتشرين الثاني، وcorn_plain/corn_voided لتشرين الأوّل، وcorn_empty لأيلول، وشهر اليوم فارغ. */
    const ledgerBy = (args) => {
      if (args.p_month === '2026-10-01') return clone(args.p_voided ? HAND.corn_voided : HAND.corn_plain);
      if (args.p_month === '2026-09-01') return clone(HAND.corn_empty);
      if (args.p_month === '2027-01-01') return Promise.reject(new m.RejectedError(HAND.future_month.code, HAND.future_month.hint));
      if (args.p_month === null) return { ...clone(HAND.corn_empty), month: '2026-12-01', prev: true, next: false };
      return { ...clone(corn), warehouse: { id: args.p_warehouse, name: args.p_warehouse === I.field_store ? 'مخزن الحقل' : corn.warehouse.name } };
    };
    const RPCS = (file = fileOf()) => ({ item_file: async () => clone(file), item_mark: async () => Promise.reject(new m.RejectedError('internal', null)), item_ledger: async (args) => ledgerBy(args) });

    // ── T: الجدول ───────────────────────────────────────────────────────────────────────────────────────────────────
    await step('T', async () => {
      const log = fresh(RPCS());
      await mount(`${FILE_URL}?month=2026-11`);
      t.same(named(log, 'item_ledger'), [{ p_item: I.corn, p_warehouse: I.raw_store, p_month: '2026-11-01', p_voided: false }], 'T الدفتر يُقرأ للمادّة ومخزنها وشهر الرابط بلا الملغى');
      t.same(descendants(section() ?? body()).find((n) => n.localName === 'h2')?.textContent ?? null, 'دفتر ذره', 'T العنوان «دفتر {المادّة}»');
      t.same(heads(), ['ت', 'التاريخ', 'الوارد (كغم)', 'الصادر (كغم)', 'الرصيد (كغم)', 'الملاحظات'], 'T الأعمدة كورقة الزبون: ت | التاريخ | الوارد | الصادر | الرصيد | الملاحظات، والوحدة في الرأس');
      // الهاتف (التكامل 0041، المقيس في Chromium على 390): رؤوس الكمّيات الثلاث تلتفّ عند الحاجة («الوارد» فوق «(كغم)») فيظهر ت والتاريخ والوارد والصادر
      // والرصيد بلا تمرير (355 من 356 بكسلاً، وكانت 427 فيُقصّ الرصيد)، والملاحظات وحدها بالتمرير داخل إطار الجدول؛ وعلى الحاسوب سطر واحد كما كانت،
      // والأرقام نفسها لا تلتفّ.
      const nowrap = (n) => (n.getAttribute('class') ?? '').split(/\s+/u).includes('whitespace-nowrap');
      const headCells = descendants(part('thead')).filter((n) => n.localName === 'th');
      t.same(
        [headCells.map(nowrap), (bodyRows()[1]?.children ?? []).slice(2, 5).map(nowrap)],
        [[true, true, false, false, false, false], [true, true, true]],
        'T رؤوس الوارد والصادر والرصيد تلتفّ (والتسلسل والتاريخ سطر واحد، والملاحظات تلتفّ كما كانت)، وخلايا الكمّيات لا تلتفّ',
      );
      const rows = bodyRows();
      t.same(cells(rows[0]), ['', '01/11/2026', '', '', '12,500.0', 'رصيد أوّل الشهر'], 'T أوّله صفّ «رصيد أوّل الشهر» بالرصيد وحده');
      t.same(rows.slice(1).map((tr) => cells(tr)[0]), ['1', '2', '3', '4', '5', '6', '7', '8', '9', '10', '11', '12'], 'T التسلسل «ت» لكلّ سطر بالأقدم أوّلاً');
      t.same(cells(rows[1]).slice(1, 5), ['03/11/2026', '61,298.0', '', '73,798.0'], 'T سطر الشراء: التاريخ والوارد والرصيد بعده بمراتب العمود');
      t.same(cells(rows[2]).slice(1, 5), ['05/11/2026', '', '1,550.0', '72,248.0'], 'T سطر الاستهلاك: الصادر والرصيد بعده');
      t.same(footCells(), ['المجموع', '61,860.5', '8,432.5', '65,928.0', 'رصيد آخر الشهر'], 'T آخره المجموع: الوارد والصادر ورصيد آخر الشهر');
      t.same(byAction('ledger-month')[0]?.textContent ?? null, 'تشرين الثاني 2026', 'T شريط الشهر باسمه');
    });
    await step('T اللتر وشهر اليوم', async () => {
      const oil = { ...fileOf(), item: { ...fileOf().item, id: I.oil, name: 'زيت', base_unit: 'L' } };
      fresh({ item_file: async () => clone(oil), item_ledger: async () => clone(HAND.oil) });
      await mount(`/inventory/items/${I.oil}`);
      t.same([heads()?.slice(2, 5), footCells()?.at(-1), byAction('ledger-next').map(disabled), byAction('ledger-prev').map(disabled), byAction('ledger-this-month').length], [['الوارد (لتر)', 'الصادر (لتر)', 'الرصيد (لتر)'], 'الرصيد حتى اليوم 03/12/2026', [true], [true], 0], 'T اللتر في الرؤوس، وشهر اليوم: «الرصيد حتى اليوم»، بلا تالٍ ولا سابق (prev=false) ولا «هذا الشهر»');
      t.same([phrase(rowWith('رصيد افتتاح بتاريخ 01/12/2026')), links(rowWith('رصيد افتتاح بتاريخ 01/12/2026'))], ['رصيد بداية', [['ledger-doc', 'رصيد افتتاح بتاريخ 01/12/2026', `/inventory/openings/${HAND.oil.rows[0].doc_id}`]]], 'N الافتتاح: «رصيد بداية» ورقمه إلى صفحة الافتتاح');
    });

    // ── N: ملاحظة كلّ نوع ───────────────────────────────────────────────────────────────────────────────────────────
    await step('N', async () => {
      fresh(RPCS());
      await mount(`${FILE_URL}?month=2026-11`);
      const doc = (index) => corn.rows[index].doc_id;
      const expect = [
        ['PU-2026-0016', 'شراء من «مكتب الحاج علي»', [['ledger-party', 'مكتب الحاج علي', `/accounts/parties/${I.supplier}`], ['ledger-doc', 'PU-2026-0016', `/inventory/receipts/${doc(0)}`]]],
        ['PD-2026-0020', 'استهلاك في خلطة «جرش بياض احمر» لإنتاج 5 أطنان', [['ledger-recipe', 'جرش بياض احمر', `/mill/batch/${doc(1)}`], ['ledger-doc', 'PD-2026-0020', `/mill/batch/${doc(1)}`]]],
        ['PD-2026-0021', 'استهلاك في خلطة «م/1» لإنتاج 750 كغم', [['ledger-recipe', 'م/1', `/mill/batch/${doc(2)}`], ['ledger-doc', 'PD-2026-0021', `/mill/batch/${doc(2)}`]]],
        ['TR-2026-0004', 'نقل إلى «مخزن الحقل»', [['ledger-store', 'مخزن الحقل', `/inventory/store/${I.field_store}`], ['ledger-doc', 'TR-2026-0004', `/inventory/transfers/${doc(3)}`]]],
        ['TR-2026-0005', 'نقل من «مخزن الحقل»', [['ledger-store', 'مخزن الحقل', `/inventory/store/${I.field_store}`], ['ledger-doc', 'TR-2026-0005', `/inventory/transfers/${doc(4)}`]]],
        ['FD-2026-0012', 'بيع إلى «أبو أحمد»', [['ledger-party', 'أبو أحمد', `/accounts/parties/${I.customer}`], ['ledger-doc', 'FD-2026-0012', `/sales/${doc(5)}`]]],
        ['CV-2026-0003', 'تحويل إلى «ذرة مجروشة»', [['ledger-item', 'ذرة مجروشة', `/inventory/items/${I.ground}`]]],
        ['CV-2026-0004', 'تحويل من «ذرة صفراء»', [['ledger-item', 'ذرة صفراء', `/inventory/items/${I.yellow}`]]],
        ['SU-2026-0007', 'صرف: تجارب', [['ledger-doc', 'SU-2026-0007', `/inventory/uses/${doc(8)}`]]],
        ['CT-2026-0002', 'جرد', [['ledger-doc', 'CT-2026-0002', `/inventory/counts/${doc(9)}`]]],
        ['RT-2026-0001', 'مرتجع إلى «مكتب الحاج علي»', [['ledger-party', 'مكتب الحاج علي', `/accounts/parties/${I.supplier}`], ['ledger-doc', 'RT-2026-0001', `/inventory/supplier-returns/${doc(10)}`]]],
        ['PD-2026-0030', 'استهلاك في خلطة «جرش بياض احمر» لإنتاج 10 أطنان', [['ledger-recipe', 'جرش بياض احمر', `/mill/batch/${doc(11)}`], ['ledger-doc', 'PD-2026-0030', `/mill/batch/${doc(11)}`]]],
      ];
      t.same(expect.map(([no]) => [phrase(rowWith(no)), links(rowWith(no))]), expect.map(([, words, hrefs]) => [words, hrefs]), 'N جملة كلّ نوع وكلّ جزء فيها رابط: المورّد والزبون إلى كشفه، والخلطة إلى دفعتها، والمخزن الآخر إلى صفحته، والمادّة الأخرى إلى ملفّها؛ ورقم المستند إلى صفحته');
      t.same(
        [byAction('ledger-doc', rowWith('CV-2026-0003') ?? body())[0]?.localName ?? null, byAction('ledger-doc-note', rowWith('PU-2026-0016') ?? body())[0]?.textContent ?? null, byAction('ledger-doc-note', rowWith('TR-2026-0004') ?? body())[0]?.textContent ?? null, byAction('ledger-doc-note').length],
        ['span', '(دفعة الشهر)', '(نقل للحقل)', 2],
        'N التحويل بين المادّتين بلا صفحة: رقمه نصّ لا رابط؛ وملاحظة المستند المكتوبة بعد رقمه، ولا ملاحظة مخترعة',
      );
    });
    await step('N المادّة الناتجة', async () => {
      const feed = { ...fileOf(), item: { ...fileOf().item, id: I.feed, name: 'علف بياض', kind: 'feed' }, stores: [store(I.feed_store, 'رصيد العلف', '2000.000')] };
      fresh({ item_file: async () => clone(feed), item_ledger: async () => clone(HAND.feed) });
      await mount(`/inventory/items/${I.feed}`);
      const doc = (index) => HAND.feed.rows[index].doc_id;
      t.same(
        [
          [phrase(rowWith('PD-2026-0020')), links(rowWith('PD-2026-0020'))],
          [phrase(rowWith('FI-2026-0031')), links(rowWith('FI-2026-0031'))],
          [phrase(rowWith('FR-2026-0002')), links(rowWith('FR-2026-0002'))],
          [phrase(rowWith('FI-2026-0035')), links(rowWith('FI-2026-0035'))],
        ],
        [
          ['إنتاج «جرش بياض احمر»', [['ledger-recipe', 'جرش بياض احمر', `/mill/batch/${doc(0)}`], ['ledger-doc', 'PD-2026-0020', `/mill/batch/${doc(0)}`]]],
          ['صرف إلى «قاعه 4» (حقل لحم)', [['ledger-hall', 'قاعه 4', `/broiler/hall/${I.hall4}`]]],
          ['إرجاع من «قاعه 4» (حقل لحم)', [['ledger-hall', 'قاعه 4', `/broiler/hall/${I.hall4}`]]],
          ['صرف إلى «قاعة البيض» (حقل بيض)', [['ledger-hall', 'قاعة البيض', `/layers/hall/${I.layer_hall}`]]],
        ],
        'N الإنتاج «إنتاج «X»» إلى دفعته، والصرف والإرجاع بالقاعة وحقلها إلى صفحة القاعة بنوع قسمها (اللحم والبيض)',
      );
      t.same([byAction('ledger-prev').map(disabled), footCells()?.slice(1, 4)], [[true], ['5,150', '3,150', '2,000']], 'N أوّل شهر للمادّة (prev=false): «الشهر السابق» معطّل، والمجاميع بلا مراتب حين لا كسر');
    });

    // ── M: الشهر في الرابط ───────────────────────────────────────────────────────────────────────────────────────────
    await step('M', async () => {
      const log = fresh(RPCS());
      await mount(FILE_URL);
      t.same([named(log, 'item_ledger')[0]?.p_month, byAction('ledger-month')[0]?.textContent, byAction('ledger-this-month').length], [null, 'كانون الأول 2026', 0], 'M بلا شهر في الرابط: شهر اليوم عند الخادم (p_month null) باسمه، بلا «هذا الشهر»');
      await click(byAction('ledger-prev')[0]);
      t.same([where, named(log, 'item_ledger').at(-1)?.p_month, byAction('ledger-month')[0]?.textContent], [`${FILE_URL}?month=2026-11`, '2026-11-01', 'تشرين الثاني 2026'], 'M «الشهر السابق»: الشهر في الرابط (?month=2026-11) ويُقرأ دفتره');
      await click(byAction('ledger-prev')[0]);
      t.same([where, named(log, 'item_ledger').at(-1)?.p_month, byAction('ledger-this-month').length], [`${FILE_URL}?month=2026-10`, '2026-10-01', 1], 'M ثمّ تشرين الأوّل، و«هذا الشهر» يظهر');
      t.ok((byAction('ledger-months')[0]?.getAttribute('class') ?? '').split(' ').includes('flex-wrap'), 'R5 شريط الأشهر يلتفّ (flex-wrap): «هذا الشهر» في شهر مضى كان يعرّض الصفحة أفقيّاً على الهاتف');
      // زرّ الرجوع: من مستند في الدفتر ثمّ رجوع، فالشهر من الرابط نفسه.
      await click(byAction('ledger-doc', rowWith('PU-2026-0009') ?? body())[0]);
      t.eq(where, `/inventory/receipts/${HAND.corn_plain.rows[0].doc_id}`, 'M رقم المستند يفتح صفحته');
      go(-1);
      await settle();
      await settle();
      t.same([where, named(log, 'item_ledger').at(-1)?.p_month, byAction('ledger-month')[0]?.textContent], [`${FILE_URL}?month=2026-10`, '2026-10-01', 'تشرين الأول 2026'], 'M زرّ الرجوع يعود إلى الشهر نفسه');
      await click(byAction('ledger-next')[0]);
      t.same([where, named(log, 'item_ledger').at(-1)?.p_month], [`${FILE_URL}?month=2026-11`, '2026-11-01'], 'M «الشهر التالي»');
      await click(byAction('ledger-next')[0]);
      t.same([where, named(log, 'item_ledger').at(-1)?.p_month], [FILE_URL, null], 'M «الشهر التالي» إلى شهر اليوم يشيل الشهر من الرابط (يتبع يوم الخادم)');
      await click(byAction('ledger-prev')[0]);
      await click(byAction('ledger-prev')[0]);
      await click(byAction('ledger-this-month')[0]);
      t.same([where, named(log, 'item_ledger').at(-1)?.p_month], [FILE_URL, null], 'M «هذا الشهر» يعود إلى شهر اليوم');
    });
    await step('M الرابط يحفظ غيره', async () => {
      fresh(RPCS());
      await mount(`${FILE_URL}?back=%2Finventory%3Fview%3Dday&month=2026-11`);
      await click(byAction('ledger-prev')[0]);
      t.eq(new URLSearchParams(where.split('?')[1]).get('back'), '/inventory?view=day', 'M تغيير الشهر يُبقي طريق الرجوع (?back=) في الرابط');
    });

    // ── V: «أظهر كلّ الملغى» ───────────────────────────────────────────────────────────────────────────────────────
    await step('V', async () => {
      const log = fresh(RPCS());
      await mount(`${FILE_URL}?month=2026-10`);
      const box = byAction('ledger-voided')[0];
      t.same([box?.getAttribute('type'), box?.checked ?? false, bodyRows().length, byAction('ledger-voided-tag').length], ['checkbox', false, 3, 0], 'V «أظهر كلّ الملغى» مربّع اختيار، والملغى في يومه غائب «كأنه لم يكن» (رصيد أوّل الشهر وسطران)');
      // اسمه «أظهر كلّ الملغى» (رسالة المنسّق 2026-12-03): الملغى في يوم لاحق يظهر بلا طلب، والمربّع يزيد الملغى في يومه.
      t.same([box?.parentNode?.textContent ?? null, text().includes('أظهر الملغى')], ['أظهر كلّ الملغى', false], 'V اسم المربّع «أظهر كلّ الملغى» لا «أظهر الملغى»');
      box.checked = true;
      fire(box, 'click');
      await settle();
      await settle();
      t.same([where, named(log, 'item_ledger').at(-1)], [`${FILE_URL}?month=2026-10&voided=1`, { p_item: I.corn, p_warehouse: I.raw_store, p_month: '2026-10-01', p_voided: true }], 'V يُقرأ الدفتر بالملغى، وفي الرابط');
      const voided = rowWith('PD-2026-0015', 0);
      const reversal = rowWith('PD-2026-0015', 1);
      t.same(
        [byAction('ledger-voided-tag', voided ?? body()).map((n) => n.textContent), descendants(voided ?? body()).filter((n) => (n.getAttribute('class') ?? '').includes('text-ink-subtle')).length >= 5, byAction('ledger-reversal', reversal ?? body())[0]?.textContent ?? null],
        [['ملغى'], true, 'إلغاء PD-2026-0015، والسبب: خطأ في الكمية'],
        'V الأصل أخفت وبجانبه «ملغى»، وسطر العكس «إلغاء {المستند}» بسببه',
      );
      t.eq(byAction('ledger-doc', reversal ?? body())[0]?.getAttribute('href') ?? null, `/mill/batch/${HAND.corn_voided.rows[1].doc_id}`, 'V رقم المستند في سطر العكس رابط إلى صفحته');
      const off = byAction('ledger-voided')[0];
      off.checked = false;
      fire(off, 'click');
      await settle();
      await settle();
      t.same([where, named(log, 'item_ledger').at(-1)?.p_voided, byAction('ledger-voided-tag').length], [`${FILE_URL}?month=2026-10`, false, 0], 'V وإطفاؤه يشيله من الرابط ويقرأ بلاه');
    });

    // ── S: المخازن ─────────────────────────────────────────────────────────────────────────────────────────────────
    await step('S', async () => {
      const log = fresh(RPCS(fileOf(TWO_STORES)));
      await mount(`${FILE_URL}?month=2026-11`);
      t.same(byAction('ledger-store-pick').map((n) => [n.textContent, n.getAttribute('aria-pressed')]), [['مخزن الحقل', 'false'], ['مخزن المواد الأوّلية', 'true']], 'S زرّ لكلّ مخزن، والأوّل بموجود مختار');
      t.eq(named(log, 'item_ledger')[0]?.p_warehouse, I.raw_store, 'S دفتر ذلك المخزن');
      await click(byAction('ledger-store-pick')[0]);
      t.same([new URLSearchParams(where.split('?')[1]).get('wh'), new URLSearchParams(where.split('?')[1]).get('month'), named(log, 'item_ledger').at(-1)?.p_warehouse, named(log, 'item_ledger').at(-1)?.p_month], [I.field_store, '2026-11', I.field_store, '2026-11-01'], 'S مخزن آخر في الرابط (?wh=) بالشهر نفسه، ويُقرأ دفتره');
    });
    await step('S مخزن واحد', async () => {
      const log = fresh(RPCS());
      await mount(FILE_URL);
      t.same([byAction('ledger-store-pick').length, named(log, 'item_ledger')[0]?.p_warehouse, text().includes('في «مخزن المواد الأوّلية» شهراً بشهر')], [0, I.raw_store, true], 'S مخزن واحد: بلا أزرار، ويسمّيه');
    });
    await step('S بلا مخازن', async () => {
      const log = fresh(RPCS(fileOf({ stores: [] })));
      await mount(FILE_URL);
      t.same([section(), named(log, 'item_ledger').length, text().includes('المشتريات بأسعارها')], [null, 0, true], 'S بلا مخازن: بلا دفتر ولا قراءة، والمشتريات كما هي');
    });
    await step('S نفدت', async () => {
      const gone = fileOf({ stores: [], move_stores: [{ warehouse_id: I.raw_store, name: 'مخزن المواد الأوّلية', kind: 'raw', qty: '0.000' }] });
      const log = fresh(RPCS(gone));
      await mount(FILE_URL);
      t.same([section() !== null, named(log, 'item_ledger')[0]?.p_warehouse], [true, I.raw_store], 'S مادّة نفدت: الدفتر بمخزن حركاتها (move_stores)');
    });

    await step('S نفدت (عيّنة القاعدة)', async () => {
      // جواب القاعدة الحقيقي لمادّة بيعت كلّها (0022 move_stores، fixtures/day-balance-0022.json): stores فارغة، ومخزن حركاتها فيه برصيد صفر.
      const gone = JSON.parse(readFileSync(path.join(FIXTURES, 'day-balance-0022.json'), 'utf8')).item_file.owner_gone;
      const at = gone.move_stores[0];
      const log = fresh({
        item_file: async () => clone(gone),
        item_ledger: async () => ({ ...clone(HAND.corn_empty), item: { id: gone.item.id, name: gone.item.name, base_unit: gone.item.base_unit }, warehouse: { id: at.warehouse_id, name: at.name } }),
      });
      await mount(`/inventory/items/${gone.item.id}`);
      t.same(
        [gone.stores.length, section() !== null, named(log, 'item_ledger')[0]?.p_warehouse, text().includes(`في «${at.name}» شهراً بشهر`)],
        [0, true, at.warehouse_id, true],
        'S عيّنة القاعدة لمادّة نفدت: الدفتر يظهر بمخزن حركاتها ويسمّيه',
      );
    });

    // ── K: إعادة قراءة الملفّ ───────────────────────────────────────────────────────────────────────────────────────
    await step('K', async () => {
      const refile = deferred();
      const reledger = deferred();
      const file = (archived) => ({ ...fileOf(), can_edit: true, item: { ...fileOf().item, archived } });
      const log = fresh({
        item_file: (_args, n) => (n === 1 ? Promise.resolve(file(true)) : refile.promise.then(() => file(false))),
        item_mark: async () => Promise.reject(new m.RejectedError('internal', null)),
        item_ledger: (args, n) => (n === 1 ? Promise.resolve(ledgerBy(args)) : reledger.promise.then(() => ledgerBy(args))),
      });
      globalThis.__il.call = (name) => (name === 'loadItem' ? Promise.resolve({ id: I.corn, version: 2, archived: true }) : name === 'setArchived' ? Promise.resolve(3) : new Promise(() => {}));
      await mount(`${FILE_URL}?month=2026-11`);
      await click(byAction('show-item')[0]);
      await click(byAction('confirm-hide-item')[0]);
      refile.resolve();
      await settle();
      await settle();
      const shown = section()?.textContent ?? '';
      t.same([named(log, 'item_ledger').length, shown.includes('شراء من «مكتب الحاج علي»'), shown.includes('جارٍ الفتح')], [2, true, false], 'K إعادة قراءة الملفّ تقرأ الدفتر من جديد، وما في الشاشة يبقى مرسوماً حتى يصل');
      reledger.resolve();
      await settle();
      await settle();
      t.eq(bodyRows().length, 13, 'K ثمّ الدفتر الجديد');
    });

    // ── E: الرفض والفشل والفراغ والحدّ ────────────────────────────────────────────────────────────────────────────────
    await step('E شهر قادم', async () => {
      fresh(RPCS());
      await mount(`${FILE_URL}?month=2027-01`);
      t.same([text().includes(HAND.future_month.hint), table(), byAction('ledger-this-month').length], [true, null, 1], 'E شهر بعد شهر اليوم: تلميح الخادم و«هذا الشهر»، بلا جدول');
      await click(byAction('ledger-this-month')[0]);
      t.same([where, byAction('ledger-month')[0]?.textContent], [FILE_URL, 'كانون الأول 2026'], 'E «هذا الشهر» يعود إلى شهر اليوم');
    });
    await step('E فشل', async () => {
      let attempt = 0;
      const log = fresh({ ...RPCS(), item_ledger: async (args) => (attempt++ === 0 ? Promise.reject(new m.NetworkError()) : ledgerBy(args)) });
      await mount(`${FILE_URL}?month=2026-11`);
      t.same([text().includes('تعذّر تحميل دفتر المادّة'), byAction('retry').length > 0], [true, true], 'E فشل القراءة بجملته و«أعد المحاولة»');
      await click(byAction('retry').find((n) => section()?.contains?.(n)) ?? byAction('retry')[0]);
      t.same([named(log, 'item_ledger').length, bodyRows().length], [2, 13], 'E «أعد المحاولة» يقرأ الدفتر');
    });
    await step('E شهر فارغ', async () => {
      fresh(RPCS());
      await mount(`${FILE_URL}?month=2026-09`);
      t.same([bodyRows().map(cells), footCells(), byAction('ledger-quiet')[0]?.textContent ?? null], [[['', '01/09/2026', '', '', '0', 'رصيد أوّل الشهر']], ['المجموع', '0', '0', '0', 'رصيد آخر الشهر'], 'لا حركات في أيلول 2026.'], 'E شهر بلا حركات: رصيد أوّله والمجموع، وجملة تقوله');
    });
    await step('E الحدّ', async () => {
      fresh({ ...RPCS(), item_ledger: async () => ({ ...clone(corn), more: true }) });
      await mount(`${FILE_URL}?month=2026-11`);
      t.eq(byAction('ledger-more')[0]?.textContent ?? null, 'تُعرض أوّل 12 حركة من الشهر، والمجموع ورصيد آخر الشهر للشهر كلّه.', 'E بعد الحدّ سطور أخرى: جملة تقول ذلك، والمجموع للشهر كلّه');
    });

    // ── O: الدفتر قبل المشتريات ────────────────────────────────────────────────────────────────────────────────────
    await step('O', async () => {
      fresh(RPCS());
      await mount(FILE_URL);
      const order = all().filter((n) => n.getAttribute('data-action') === 'item-ledger' || (n.localName === 'h2' && n.textContent === 'المشتريات بأسعارها'));
      t.same([order.map((n) => n.getAttribute('data-action') ?? n.textContent), byAction('file-moves').length], [['item-ledger', 'المشتريات بأسعارها'], 0], 'O «دفتر {المادّة}» قبل «المشتريات بأسعارها»، و«حركات المادّة» القديمة شيلت');
    });

    // ── I: كلّ عيّنة (اليدوية والحقيقية حين تصل) تمرّ بالمحلّل والجدول، ومعادلات الرصيد فيها ───────────────────────────────
    const samples = [HAND, ...(REAL ? [REAL] : [])].flatMap((sample) => shapes(sample, ['item', 'warehouse', 'month', 'rows', 'opening', 'closing']));
    t.ok(samples.length >= 6, `I ضابط: العيّنات وُجدت بأشكالها (${samples.length}${REAL ? '، ومعها عيّنات القاعدة الحقيقية' : ''})`);
    const parsedAll = samples.map((sample) => safe(() => m.parseItemLedger(sample)));
    t.same(parsedAll.filter((one) => typeof one === 'string'), [], 'I كلّ عيّنة تمرّ بالمحلّل بلا خطأ شكل');
    t.same(
      parsedAll.filter((one) => typeof one !== 'string').flatMap((ledger) => {
        const problems = [];
        let balance = ledger.opening;
        for (const row of ledger.rows) {
          balance += (row.in ?? 0n) - (row.out ?? 0n);
          if (row.balance !== balance) problems.push(`${ledger.item.name} ${ledger.month} ${row.doc}: الرصيد ${row.balance} لا ${balance}`);
        }
        if (!ledger.more && ledger.opening + ledger.inTotal - ledger.outTotal !== ledger.closing) problems.push(`${ledger.item.name} ${ledger.month}: أوّل الشهر + الوارد − الصادر ≠ آخره`);
        if (!ledger.more && ledger.rows.length > 0 && ledger.rows.at(-1).balance !== ledger.closing) problems.push(`${ledger.item.name} ${ledger.month}: آخر رصيد ≠ آخر الشهر`);
        return problems;
      }),
      [],
      'I المعادلات: الرصيد بعد كلّ سطر = ما قبله + الوارد − الصادر، وأوّل الشهر + الوارد − الصادر = آخره',
    );
    // R11: روابط السطر الملغى (المستند والجهة والخلطة والقاعة والمخزن والمادّة) أخفت كجمله، لا بلون العلامة؛ في كلّ عيّنة فيها ملغى.
    let voidedRows = 0;
    let dimLinks = 0;
    for (const [index, sample] of samples.entries()) {
      await step(`I ${index}`, async () => {
        const file = { ...fileOf(), item: { ...fileOf().item, id: sample.item.id, name: sample.item.name, base_unit: sample.item.base_unit }, stores: [store(sample.warehouse.id, sample.warehouse.name, sample.closing)] };
        fresh({ item_file: async () => clone(file), item_ledger: async () => clone(sample) });
        await mount(`/inventory/items/${sample.item.id}?month=${sample.month.slice(0, 7)}${sample.voided ? '&voided=1' : ''}`);
        const notes = bodyRows().slice(1).map((tr) => byAction('ledger-note', tr)[0]?.textContent ?? '');
        t.same([bodyRows().length, notes.filter((note) => note.trim() === '').length, footCells()?.[0] ?? null], [sample.rows.length + 1, 0, 'المجموع'], `I عيّنة «${sample.item.name}» ${sample.month}: صفّ لكلّ سطر بعد رصيد أوّل الشهر، وملاحظة لكلّ سطر، والمجموع`);
        const voided = bodyRows().filter((tr) => byAction('ledger-voided-tag', tr).length > 0);
        const anchors = voided.flatMap((tr) => descendants(tr).filter((n) => n.localName === 'a'));
        voidedRows += voided.length;
        dimLinks += anchors.filter((n) => (n.getAttribute('class') ?? '').includes('text-ink-subtle')).length;
        t.same(
          anchors.filter((n) => (n.getAttribute('class') ?? '').includes('text-brand-700')).map((n) => n.textContent),
          [],
          `R11 عيّنة «${sample.item.name}» ${sample.month}: لا رابط بلون العلامة في سطر ملغى (${voided.length} سطراً ملغى)`,
        );
      });
    }
    t.ok(voidedRows > 0 && dimLinks > 0, `R11 ضابط: في العيّنات سطور ملغاة بروابط أخفت (${voidedRows} سطراً و${dimLinks} رابطاً)`);
    // F1 على الشاشة (مراجعة 0041 للقاعدة): نوفمبر بلا «أظهر كلّ الملغى» من القاعدة الحقيقية — ما أُلغي بعد يومه سطران كما يكتبهما الخادم: أصله «ملغى» في
    // يومه وعكسه «إلغاء» في يوم إلغائه (شراء 250 يوم 24 وعكسه 26، وإنتاج 500 يوم 28 وعكسه 29)، وشراء 300 يوم 30 أُلغي في ديسمبر «ملغى» بلا عكس في
    // نوفمبر؛ وما أُلغي في يومه (شراء 400 يوم 18) غائب، فرصيد آخر كلّ يوم كرصيده في «الرصيد اليوميّ».
    await step('F1', async () => {
      const sample = REAL.item_ledger;
      const file = { ...fileOf(), item: { ...fileOf().item, id: sample.item.id, name: sample.item.name, base_unit: sample.item.base_unit }, stores: [store(sample.warehouse.id, sample.warehouse.name, sample.closing)] };
      fresh({ item_file: async () => clone(file), item_ledger: async () => clone(sample) });
      await mount(`/inventory/items/${sample.item.id}?month=2026-11`);
      const docOf = (tr) => byAction('ledger-doc', tr)[0]?.textContent ?? null;
      t.same(
        [
          sample.voided,
          bodyRows().filter((tr) => byAction('ledger-voided-tag', tr).length > 0).map(docOf),
          bodyRows().filter((tr) => byAction('ledger-reversal', tr).length > 0).map(docOf),
          bodyRows().some((tr) => docOf(tr) === 'PU-2026-0004'),
          byAction('ledger-voided')[0]?.checked ?? null,
        ],
        [false, ['PU-2026-0005', 'PD-2026-0003', 'PU-2026-0006'], ['PU-2026-0005', 'PD-2026-0003'], false, false],
        'F1 نوفمبر بلا «أظهر كلّ الملغى» (القاعدة الحقيقية): ما أُلغي بعد يومه «ملغى» في يومه و«إلغاء» في يوم إلغائه، وما أُلغي في يومه غائب',
      );
    });
  } finally {
    if (root && m) m.flushSync(() => root.unmount());
    restore();
    delete globalThis.__il;
  }
}
