// «صحّح الفاتورة» (عقد 0046 «ب» §١، docs/plans/0046/screens-0046.md): react-dom الحقيقي على DOM صغير (dom.mjs) يشغّل مسارات المبيعات الحقيقية
// (SalesRoutes: /sales/new?correct=<id>) وrepo الحقيقي (sales وinventory وpurchases: المحلّلات وبناء نداء correct_sale والطلب المعلَّق) على core بديل يجيب
// بأجوبة القاعدة الحقيقية (fixtures/sales-0046.json: sale_detail وcorrect_sale ورفوضه)، وlocalStorage وsessionStorage بالذاكرة، وكلّ نسخة من الحزمة
// ذاكرة جديدة (= إعادة تحميل الصفحة).
// لا عيّنة 0046 لـsale_catalog ولا stores_overview (لم يتغيّرا في 0046): بشكل عيّنتَي 0033 (sale_catalog.storekeeper_feed وstores_overview للعقد)
// بمعرّفات 0046 (المخزن والموادّ والوحدات والصناديق من الفاتورة القديمة نفسها). وFD-2026-0011 قبل تصحيحه = عيّنة corrected_old بحالتها قبله (مرحَّلة
// تُلغى، بلا «صُحّحت بـ»)؛ وجواب حفظه correct_sale.named الحقيقيّ (FD-2026-0011 ← FD-2026-0013 بسعر الكيس 34,000).
// C1 السلّة من القديمة (المخزن والزبون والوحدة والكمية والسعر كما بيعت) والمتاح بما أخذته القديمة، والشريط والعنوان، ولا شيء لم يُحفظ ·
// C2 الحفظ بنداء correct_sale (السبب والسعر الجديد والدين لزبون باسمه وجملة ما دُفع للقديمة)، ثمّ الجديدة مكان الشاشة و«صُحّحت الفاتورة … بهذه»،
// والفاتورة المفتوحة على الجهاز كما هي (وتعود في البيع العاديّ) · C3 يوم القديمة خارج الأيّام السبعة: اليوم، ويُقال لماذا · C4 ما لا يُصحَّح جملةٌ
// بسببه ورابطه بلا سلّة (صُحّحت، ملغاة، مرتجع، مرتجعات، لا تُلغى، سعر شراء صُحّح، جرد معتمد) · C5 الزبون النقديّ: سيقانه بصناديقها ومبالغها (مراجعة UB1-1)، وما قُبض يُردّ · C6 مادّة لم
// تعد تُباع: السطر باقٍ بجملته والحفظ ممنوع · C7 وحدة غابت: السطر بجملته والسعر يُمحى · C8 مخزن القديمة لا يُباع منه · C9 نتيجة مجهولة: مجمَّدة
// بمفتاح التصحيح وحده، وتعود بعد إعادة التحميل قبل أيّ قراءة، والإعادة بالطلب نفسه · C10 رفض «لم تعد تُصحَّح»: جملة الخادم والقديمة من جديد ·
// C11 رفض أكيد آخر: السلّة والسبب كما كُتبا · C12 الفاتورة القديمة لا تُعدّ «تعديلاً لم يُحفظ» ما لم تتغيّر، وتعديلها يُحفظ على الجهاز (UB1-5) · C13 خصم السطر والفاتورة وسطر الأساس
// والملاحظة كما بيعت · C14 قديمة دُفع منها عند البيع (paid_party_change، مراجعة القاعدة DB-M1): «لمن؟» مقفول على زبونها بجملة (باسمه، ونقديّ و«دين
// كلّه» مقفول)، ولم يُدفع منها شيء حرّ، والرفض إن وصل بجملته · C15 إعادة تصحيحٍ مجمَّد حُفظ ثمّ أُلغيت جديدته أو صُحّحت (id_conflict، DB-C2): جملة الخادم
// ورابطا ما تسمّيه والقديمة، والطلب ممحوّ بلا سلّة ولا قراءة. CORRECT_ONLY=C1,C9 يشغّل خطوات بعينها.
import { build } from 'esbuild';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { descendants, fire, installDom, settle } from './dom.mjs';
import { sellDriver } from './sell-ui.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const S = JSON.parse(readFileSync(path.join(ROOT, 'scripts', 'tests', 'fixtures', 'sales-0046.json'), 'utf8'));
const clone = (value) => JSON.parse(JSON.stringify(value));
const real = (name) => JSON.stringify(path.join(ROOT, 'src', 'lib', 'repo', `${name}.ts`));
const routed = (file, names) => `export * from ${real(file)}; ${names.map((n) => `export const ${n} = (...a) => globalThis.__sc.call('${n}', a);`).join(' ')}`;
const ERRORS = JSON.stringify(path.join(ROOT, 'src', 'lib', 'errors.ts'));
const STUBS = {
  session: 'export const useSession = () => globalThis.__sc.session; export const sessionStore = { get: () => globalThis.__sc?.session ?? { status: "loading" } };',
  Toast: 'export const toast = (spec) => { globalThis.__sc.toasts.push(spec); }; export function Toaster() { return null; }',
  purchasing: routed('purchasing', ['searchSuppliers', 'supplierTwins', 'createCustomer', 'listBoxes']),
  image: 'export const toBlob = () => new Promise(() => {}); export const toJpeg = () => Promise.reject(new Error("toJpeg_unused"));',
};
const CORE = `import { RejectedError, ZeroRowsError } from ${ERRORS};
export const call = (fn, args) => globalThis.__sc.rpc(fn, args);
export const send = () => new Promise(() => {});
export const classifyPostgrest = (error) => new RejectedError(error.code ?? 'x', error.hint ?? null);
export const explained = async (error) => error;
export const updatedRows = () => { throw new ZeroRowsError(); };`;
const CORE_FOR = /src\/lib\/repo\/(?:sales|purchases|inventory|purchasing|parties|cash|statement|birdSales|weighTickets|scopes|saleReturns)\.ts$/u;
const plugins = [
  {
    name: 'sc-stubs',
    setup(b) {
      b.onResolve({ filter: /\/lib\/session$|\/Toast$|\/lib\/repo\/purchasing$/ }, (args) => ({ path: args.path.split('/').at(-1), namespace: 'sc-stub' }));
      b.onResolve({ filter: /^html-to-image$/ }, () => ({ path: 'image', namespace: 'sc-stub' }));
      b.onLoad({ filter: /.*/, namespace: 'sc-stub' }, (args) => ({ contents: STUBS[args.path], resolveDir: ROOT, loader: 'js' }));
      b.onResolve({ filter: /^\.\/core$/ }, (args) => (CORE_FOR.test(args.importer.replace(/\\/g, '/')) ? { path: 'core', namespace: 'sc-core' } : undefined));
      b.onLoad({ filter: /.*/, namespace: 'sc-core' }, () => ({ contents: CORE, resolveDir: ROOT, loader: 'js' }));
      b.onResolve({ filter: /\.css(\?raw)?$/ }, () => ({ path: 'css', namespace: 'sc-css' }));
      b.onLoad({ filter: /.*/, namespace: 'sc-css' }, () => ({ contents: "export default '';", loader: 'js' }));
    },
  },
];

let bundles = 0;
/** الحزمة كلّها؛ وكلّ نداء نسخة جديدة منها (ذاكرة جديدة = إعادة تحميل الصفحة). وما تصدّره قائمٌ قبل 0046 (يُشغَّل الملف على الالتزام قبل البناء). */
async function bundle() {
  const entry = [
    "export { createElement as h } from 'react';",
    "export { createRoot } from 'react-dom/client';",
    "export { flushSync } from 'react-dom';",
    "export { MemoryRouter, Routes, Route, useLocation, useNavigationType } from 'react-router-dom';",
    "export { SalesRoutes } from './src/pages/inventory/StockRoutes.tsx';",
    "export { readSaleDraftSummary, saleDraftKey } from './src/pages/sales/saleDraft.ts';",
    "export { isWindowDirty } from './src/lib/pwa/dirty.ts';",
    "export { onlineStore } from './src/lib/online.ts';",
    "export { RejectedError } from './src/lib/errors.ts';",
  ].join('\n');
  const result = await build({
    stdin: { contents: entry, resolveDir: ROOT, loader: 'tsx' },
    bundle: true,
    write: false,
    format: 'esm',
    platform: 'node',
    target: 'node20',
    jsx: 'automatic',
    logLevel: 'silent',
    define: { 'import.meta.env.DEV': 'false', __APP_VERSION__: '"test"', 'process.env.NODE_ENV': '"production"' },
    plugins,
  });
  bundles += 1;
  return import(`data:text/javascript;base64,${Buffer.from(`${result.outputFiles[0].text}\n// sales-correct bundle ${bundles}\n`).toString('base64')}`);
}

function memoryStorage() {
  const map = new Map();
  return { map, api: { getItem: (key) => (map.has(key) ? map.get(key) : null), setItem: (key, value) => map.set(key, String(value)), removeItem: (key) => map.delete(key), clear: () => map.clear(), key: (i) => [...map.keys()][i] ?? null, get length() { return map.size; } } };
}

const body = () => globalThis.document.body;
const byAction = (name, scope = body()) => descendants(scope).filter((n) => n.getAttribute('data-action') === name);
const first = (name, scope) => byAction(name, scope)[0] ?? null;
const textOf = (name, scope) => first(name, scope)?.textContent ?? null;
const click = async (node) => {
  if (!node) throw new Error('no node');
  fire(node, 'click', { button: 0 });
  await settle();
};
const type = (input, value) => {
  if (!input) throw new Error('no input');
  input.value = value;
  fire(input, 'input');
};

// ─── العيّنات: القاعدة الحقيقية (0046)، ومعرّفاتها من الفاتورة القديمة نفسها ───────────────────────────────────────────────
const D = S.sale_detail;
const OLD = D.corrected_old;
const NEW = D.corrected_new;
const FEED = OLD.warehouse_id;
const FEED_NAME = OLD.warehouse_name;
const MED = D.walk_in.warehouse_id;
const STARTER = OLD.lines[0].item_id;
const BAG = OLD.lines[0].unit_id;
const GROWER = D.fresh.lines.find((line) => line.item_name === 'علف نامي').item_id;
const BOX = OLD.payments[0].cash_account_id;
const WALLET = D.walk_in.payments.find((leg) => leg.cash_account_name === 'المحفظة').cash_account_id;
const DRUG = D.walk_in.lines[0].item_id;
const BOTTLE = D.walk_in.lines[0].unit_id;
const AMPOULE = D.walk_in.lines[1].unit_id;
const PARTY = OLD.party_id;
const TODAY = '2026-12-11';

/** FD-2026-0011 قبل تصحيحه: عيّنة corrected_old بحالتها قبل correct_sale (مرحَّلة تُلغى، بلا «صُحّحت بـ» ولا إلغاء، ودينها الباقي). */
const beforeCorrection = () => ({ ...clone(OLD), status: 'posted', can_void: true, void_block: null, corrected_by: null, voided_at: null, void_reason: null, can_return: true, return_block: null, can_collect: true, debt: '60000', open: '60000' });
/** فاتورة صالحة للتصحيح من عيّنة (مرحَّلة تُلغى). */
const correctable = (sample) => ({ ...clone(sample), status: 'posted', can_void: true, void_block: null, corrected_by: null });

const catalogItem = (over) => ({ kind: 'feed', name: '', units: [], barcode: null, expired: '0', item_id: '', category: null, sold_30d: 0, alt_codes: [], available: '0.000', base_unit: 'kg', sell_price: null, tracks_expiry: false, ...over });
const BOXES = [{ id: BOX, kind: 'cash', name: 'الصندوق' }, { id: WALLET, kind: 'wallet', name: 'المحفظة' }];
/** موادّ «رصيد العلف» بشكل sale_catalog (0033): «عندك 1,350 كغم» من رفض insufficient_stock الحقيقيّ. */
const feedCatalog = (units = [{ label: 'كيس 50 كغم', factor: '50', unit_id: BAG, is_default: true }]) => ({
  items: [
    catalogItem({ name: 'علف بادئ', item_id: STARTER, units, available: '1350.000', sell_price: '700', sold_30d: 3 }),
    catalogItem({ name: 'علف نامي', item_id: GROWER, available: '200.000', sell_price: '600', sold_30d: 1 }),
  ],
  cash_accounts: clone(BOXES),
});
const medCatalog = () => ({
  items: [
    catalogItem({
      kind: 'medicine',
      name: 'مضاد حيوي',
      item_id: DRUG,
      base_unit: 'L',
      units: [
        { label: 'قنينة نصف لتر', factor: '0.5', unit_id: BOTTLE, is_default: true },
        { label: 'أمبولة ربع لتر', factor: '0.25', unit_id: AMPOULE, is_default: false },
      ],
      available: '10.000',
      sell_price: '9000',
      sold_30d: 2,
    }),
  ],
  cash_accounts: clone(BOXES),
});
const catalogFor = (args) => (args.p_warehouse === MED ? medCatalog() : feedCatalog());
const storeRow = (id, name, kind, divisionKind) => ({ id, name, kind, site_id: `s-${kind}`, site_name: 'المخازن', site_kind: 'store', division_id: `d-${kind}`, division_kind: divisionKind, items_count: 2, below_minimum: 0, near_expiry: 0, expired: 0 });
/** المخازن (stores_overview بشكل 0033): «رصيد العلف» و«مخزن الأدوية»؛ و«مخزن الوقود» (مخزن MS-2026-0001) مؤرشف فليس فيها. */
const storesOverview = (today = TODAY) => ({ today, can_manage: false, can_create_item: true, rows: [storeRow(FEED, FEED_NAME, 'feed', 'feed_mill'), storeRow(MED, D.walk_in.warehouse_name, 'medicine', 'medicine')], sites: [] });

const ws = (role) => ({
  userId: `u-${role}`, orgId: 'org-1', orgName: 'مشروع الدواجن', memberId: 'm-1', displayName: 'علي', phone: null, role, scopes: [], divisions: ['general', 'feed_mill', 'medicine'],
  canSeeCost: true, canSeeAccounts: true, canSeeSales: true, invites: [], subscription: 'active', confirmedAt: 1,
});
const MANAGER = { status: 'ready', workspace: ws('manager'), offline: false };
const DRAFT_KEY = 'sales.invoice.draft:u-manager:org-1';
const SALE_PENDING = 'sales.invoice.pending:u-manager:org-1';
const correctPending = (oldId) => `${SALE_PENDING}:correct:${oldId}`;
const correctUrl = (oldId) => `/sales/new?correct=${oldId}&back=${encodeURIComponent(`/sales/${oldId}`)}`;

export default async function (t) {
  const restoreDom = installDom();
  const saved = {
    session: Object.getOwnPropertyDescriptor(globalThis, 'sessionStorage'),
    local: Object.getOwnPropertyDescriptor(globalThis, 'localStorage'),
  };
  const session = memoryStorage();
  const local = memoryStorage();
  Object.defineProperty(globalThis, 'sessionStorage', { value: session.api, configurable: true, writable: true });
  Object.defineProperty(globalThis, 'localStorage', { value: local.api, configurable: true, writable: true });
  let root = null;
  let m = null;
  let current = null;
  try {
    m = await bundle();
    current = m;
    m.onlineStore.set(true);
    let log = [];
    let navType = null;
    const fresh = (rpcs = {}, calls = {}) => {
      log = [];
      globalThis.__sc = {
        session: MANAGER,
        toasts: [],
        location: null,
        rpc(fn, args) {
          log.push([fn, args]);
          const handler = rpcs[fn];
          if (!handler) return new Promise(() => {});
          const count = log.filter(([name]) => name === fn).length;
          return Promise.resolve().then(() => handler(args, count));
        },
        call(fn, args) {
          log.push([fn, args]);
          const handler = calls[fn];
          if (!handler) return new Promise(() => {});
          return Promise.resolve().then(() => handler(...args));
        },
      };
    };
    const named = (fn) => log.filter(([name]) => name === fn).map(([, args]) => args);
    const where = () => globalThis.__sc.location;
    const toasts = () => globalThis.__sc.toasts.map((spec) => spec.title);
    const mount = async (entries, mm = current) => {
      const container = globalThis.document.createElement('div');
      body().appendChild(container);
      root = mm.createRoot(container);
      function Where() {
        const location = mm.useLocation();
        navType = mm.useNavigationType();
        globalThis.__sc.location = `${location.pathname}${location.search}`;
        return mm.h(mm.Routes, null, mm.h(mm.Route, { path: '/sales/*', element: mm.h(mm.SalesRoutes) }), mm.h(mm.Route, { path: '*', element: null }));
      }
      const list = Array.isArray(entries) ? entries : [entries];
      mm.flushSync(() => root.render(mm.h(mm.MemoryRouter, { initialEntries: list, initialIndex: list.length - 1 }, mm.h(Where))));
      await settle(40);
    };
    const unmount = async () => {
      if (!root) return;
      const mounted = root;
      root = null;
      current.flushSync(() => mounted.unmount());
      body().textContent = '';
      await settle();
    };
    /** نسخة جديدة من الحزمة (= إعادة تحميل الصفحة: ذاكرة جديدة، والتخزين كما هو). */
    const reload = async () => {
      const mm = await bundle();
      mm.onlineStore.set(true);
      current = mm;
      return mm;
    };
    const only = (process.env.CORRECT_ONLY ?? '').split(',').filter(Boolean);
    const step = async (label, fn) => {
      if (only.length > 0 && !only.includes(label.split(' ')[0])) return;
      session.map.clear();
      local.map.clear();
      try {
        await fn();
      } catch (error) {
        t.ok(false, `${label}: رمى ${error?.stack ?? error}`);
      }
      await unmount();
      current = m;
      current.onlineStore.set(true);
    };
    const d = sellDriver({ body, descendants, fire, settle });
    /** الخادم: القديمة (وأيّ فاتورة بمعرّفها) والمخازن والموادّ، وcorrect_sale إن أُعطي. */
    const server = ({ invoices, today = TODAY, catalog = catalogFor, correct = null }) => ({
      sale_detail: (args) => {
        const found = invoices[args.p_sale];
        if (!found) throw new current.RejectedError('doc_not_found', S.refusals['correct.doc_not_found'].hint);
        return typeof found === 'function' ? found() : clone(found);
      },
      stores_overview: () => storesOverview(today),
      sale_catalog: (args) => catalog(args),
      ...(correct ? { correct_sale: correct } : {}),
    });
    const lineCount = () => d.lines().length;

    // ═══ C1–C3: سلّة من الفاتورة القديمة، وحفظها بنداء واحد ═══

    await step('C1 the old invoice becomes the cart', async () => {
      fresh(server({ invoices: { [OLD.id]: beforeCorrection } }));
      await mount([`/sales/${OLD.id}`, correctUrl(OLD.id)]);
      t.same(named('sale_detail'), [{ p_sale: OLD.id }], 'C1 القديمة تُقرأ من الخادم بمعرّفها');
      t.same(
        [textOf('correct-banner')?.startsWith('تصحيح الفاتورة FD-2026-0011: تُلغى حين تُحفظ هذه.'), descendants(body()).find((n) => n.localName === 'h1')?.textContent],
        [true, 'تصحيح فاتورة'],
        'C1 الشريط يسمّي القديمة وما يصير إليها، والعنوان «تصحيح فاتورة»',
      );
      t.same(named('sale_catalog'), [{ p_warehouse: FEED }], 'C1 من مخزن القديمة بلا سؤال «من أيّ مخزن؟»');
      t.same([d.cardQty(STARTER), d.cardQty(GROWER)], ['2 كيس', null], 'C1 سطر القديمة بوحدته وكميته: كيسان من «علف بادئ»');
      // 1,350 كغم في المخزن + 100 أخذتها القديمة (تعود حين تُلغى) = 1,450 = 29 كيساً، يبقى منها بعد السلّة (كيسان) 27؛ وبلاها 25.
      t.ok((d.card(STARTER)?.textContent ?? '').includes('يبقى 27 كيساً'), `C1 المتاح يشمل ما أخذته القديمة (يبقى 27 كيساً بعد السلّة لا 25): ${d.card(STARTER)?.textContent}`);
      t.ok((textOf('correct-banner') ?? '').includes('المتاح هنا يشمل ما أخذته القديمة من المخزن'), 'C1 ويُقال ذلك في الشريط');
      await d.openCart();
      t.same(lineCount(), 1, 'C1 السلّة بسطر القديمة الواحد');
      t.ok((d.cartSheet()?.textContent ?? '').includes('35,000'), 'C1 بسعرها كما بيعت (35,000 للكيس)');
      await d.next();
      t.same(
        [d.pick('pay-kind', 'data-kind', 'debt')?.getAttribute('aria-checked'), textOf('sale-debt-live')],
        ['true', 'يبقى ديناً على «أبو علي»: 70,000 دينار.'],
        'C1 الزبون باسمه كما في القديمة، والدفع كالبيع: الدين كلّه',
      );
      t.eq(
        textOf('correct-pay-note'),
        'حين تُحفظ هذه تُلغى الفاتورة FD-2026-0011. وما دُفع للقديمة (10,000 دينار) يبقى لـ«أبو علي» ويُسدِّد أقدم ديونه أوّلاً.',
        'C1 ما دُفع للقديمة يبقى للزبون ويُسدِّد أقدم ديونه، جملةً في ورقة الدفع',
      );
    });

    await step('C2 save posts correct_sale once and opens the new invoice', async () => {
      // فاتورة بيع عاديّة مفتوحة على الجهاز قبل التصحيح (الشاشة نفسها كتبتها).
      fresh(server({ invoices: {} }));
      await mount(`/sales/new?store=${FEED}`);
      await d.tap(GROWER);
      await d.keys('5');
      await d.done();
      await unmount();
      const openSale = local.api.getItem(DRAFT_KEY);
      t.same(m.readSaleDraftSummary('u-manager', 'org-1')?.lines, 1, 'C2 (قبله) فاتورة عاديّة مفتوحة على الجهاز');
      fresh(server({ invoices: { [OLD.id]: beforeCorrection, [NEW.id]: NEW }, correct: () => clone(S.correct_sale.named) }));
      await mount([`/sales/${OLD.id}`, correctUrl(OLD.id)]);
      t.same([byAction('sale-restored').length, d.cardQty(GROWER)], [0, null], 'C2 التصحيح لا يأخذ الفاتورة المفتوحة على الجهاز');
      type(first('correct-reason'), 'السعر');
      await settle();
      await d.openLineOf(STARTER);
      await d.tab('price');
      await d.keys('34000');
      await d.done();
      await d.next();
      t.eq(textOf('save-invoice'), 'احفظ — 68,000 دينار بالدين كلّه', 'C2 الزرّ يسمّي النتيجة بالسعر الجديد');
      await d.save();
      await settle(40);
      const sent = named('correct_sale');
      t.same(named('record_sale_v2').length, 0, 'C2 لا record_sale_v2: التصحيح نداء واحد');
      t.same(
        sent.map((a) => ({ old: a.p_old_sale, reason: a.p_reason, warehouse: a.p_warehouse, party: a.p_party, on: a.p_sold_on, discount: a.p_invoice_discount, note: a.p_note, payments: a.p_payments, lines: a.p_lines.map((l) => [l.item_id, l.unit_id, l.qty, l.unit_price, l.discount]) })),
        [{ old: OLD.id, reason: 'السعر', warehouse: FEED, party: PARTY, on: '2026-12-10', discount: '0', note: null, payments: [], lines: [[STARTER, BAG, '2.000', '34000.00', '0']] }],
        'C2 correct_sale بالقديمة والسبب، والسلّة كما صُحّحت بيوم القديمة (ضمن الأيّام السبعة)، والدين كلّه',
      );
      t.ok(typeof sent[0]?.p_client_ref === 'string' && typeof sent[0]?.p_sale_id === 'string' && sent[0].p_sale_id !== OLD.id, 'C2 بمرجع ومعرّف فاتورة جديدين');
      t.same([where(), navType], [`/sales/${NEW.id}?done=1`, 'REPLACE'], 'C2 الجديدة مكان الشاشة بحالة النجاح، بلا رجوع إلى القديمة وقد أُلغيت');
      t.ok(toasts().includes('صُحّحت الفاتورة FD-2026-0011 بهذه.'), `C2 «صُحّحت الفاتورة FD-2026-0011 بهذه.» (${JSON.stringify(toasts())})`);
      t.same([session.api.getItem(correctPending(OLD.id)), session.api.getItem(SALE_PENDING), local.api.getItem(DRAFT_KEY) === openSale], [null, null, true], 'C2 لا طلب معلَّق بعد الحفظ، والفاتورة المفتوحة على الجهاز كما كانت حرفاً');
      await unmount();
      fresh(server({ invoices: {} }));
      await mount('/sales/new');
      t.same([byAction('sale-restored').length, d.cardQty(GROWER)], [1, '5 كغم'], 'C2 والبيع العاديّ بعده يعيدها كما تُركت');
    });

    await step('C3 an old day outside the seven days becomes today, and says why', async () => {
      fresh(server({ invoices: { [OLD.id]: beforeCorrection, [NEW.id]: NEW }, today: '2026-12-18', correct: () => clone(S.correct_sale.named) }));
      await mount(correctUrl(OLD.id));
      t.eq(textOf('sale-notice'), 'بيعت الفاتورة القديمة يوم 10/12/2026، وهو خارج الأيّام السبعة؛ تاريخ التصحيح اليوم.', 'C3 يوم القديمة أقدم من سبعة أيّام: يُقال لماذا صار اليوم');
      t.eq(m.isWindowDirty(), false, 'C3 وتغيير اليوم وحده ليس «تعديلاً لم يُحفظ»');
      await d.next();
      await d.save();
      await settle(40);
      t.same(named('correct_sale').map((a) => a.p_sold_on), ['2026-12-18'], 'C3 ويُرسل بيوم الخادم');
    });

    // ═══ C4: ما لا يُصحَّح ═══

    await step('C4 a non-correctable invoice is one sentence and a link, no cart', async () => {
      const cases = [
        [OLD, 'corrected', 'صُحّحت الفاتورة FD-2026-0011 من قبل بالفاتورة FD-2026-0013، فلا تُصحَّح ثانيةً؛ صحّح الجديدة إن لزم.', NEW.id, 'افتح الفاتورة FD-2026-0013'],
        [D.voided, 'already_void', 'الفاتورة FD-2026-0009 ملغاة، فلا تُصحَّح.', D.voided.id, 'افتح الفاتورة FD-2026-0009'],
        [D.partial, 'has_returns', 'على الفاتورة FD-2026-0002 المرتجع SR-2026-0005؛ ألغِه أوّلاً ثمّ صحّح الفاتورة.', D.partial.id, 'افتح الفاتورة FD-2026-0002'],
        [D.fully_returned, 'has_returns', 'على الفاتورة FD-2026-0001 مرتجعات (SR-2026-0002، SR-2026-0003، SR-2026-0004)؛ ألغِها أوّلاً ثمّ صحّح الفاتورة.', D.fully_returned.id, 'افتح الفاتورة FD-2026-0001'],
        [{ ...correctable(D.fresh), can_void: false }, 'forbidden', 'لا تُصحَّح الفاتورة FD-2026-0010 الآن: التصحيح يُلغيها، والإلغاء يحتاج عضويةً فعّالة في المنشأة.', D.fresh.id, 'افتح الفاتورة FD-2026-0010'],
        [{ ...correctable(D.fresh), can_void: false, void_block: 'period_locked' }, 'period_locked', 'الفاتورة FD-2026-0010 في فترة مقفلة، فلا تُصحَّح حتى تُفتح الفترة.', D.fresh.id, 'افتح الفاتورة FD-2026-0010'],
        // «الكلّ مثل المالك» (0034): السبب الحقيقيّ بلا «نطاق» (role-copy).
        [{ ...correctable(D.fresh), can_void: false, void_block: 'out_of_scope' }, 'out_of_scope', 'لا تُصحَّح الفاتورة FD-2026-0010 من هنا الآن: مخزنها أو دفترها لا يصل إليه حسابك. حدّث الصفحة ثمّ أعد المحاولة.', D.fresh.id, 'افتح الفاتورة FD-2026-0010'],
        // بعد مراجعة القاعدة (DB-C1): void_block يقول lot_consumed وcount_superseded بترتيب void_sale.
        [{ ...correctable(D.fresh), can_void: false, void_block: 'lot_consumed' }, 'lot_consumed', 'صُحّح بعد البيع سعر شراءٍ سحبت منه الفاتورة FD-2026-0010، فلا تُلغى ولا تُصحَّح قبل إلغاء تصحيح السعر.', D.fresh.id, 'افتح الفاتورة FD-2026-0010'],
        [{ ...correctable(D.fresh), can_void: false, void_block: 'count_superseded' }, 'count_superseded', 'جُرد ما بيع بالفاتورة FD-2026-0010 بجرد معتمد بعد البيع، فلا تُلغى ولا تُصحَّح قبل إلغاء الجرد.', D.fresh.id, 'افتح الفاتورة FD-2026-0010'],
      ];
      for (const [sample, block, sentence, target, link] of cases) {
        fresh(server({ invoices: { [sample.id]: sample } }));
        await mount(correctUrl(sample.id));
        const shown = first('correct-blocked');
        t.same(
          [shown?.getAttribute('data-block'), shown ? descendants(shown).find((n) => n.localName === 'p')?.textContent : null, first('correct-blocked-link')?.getAttribute('href'), textOf('correct-blocked-link')],
          [block, sentence, `/sales/${target}`, link],
          `C4 ${sample.doc_no} (${block}): جملةٌ بسببها ورابطها`,
        );
        t.same([byAction('sale-item-card').length, byAction('correct-banner').length, named('stores_overview').length, named('sale_catalog').length], [0, 0, 0, 0], `C4 ${sample.doc_no}: بلا سلّة ولا قراءة موادّ`);
        await unmount();
      }
    });

    // ═══ C5–C8: الزبون النقديّ، وما لم يعد يُباع كما بيع ═══

    await step('C5 a walk-in invoice is corrected with its legs, box by box', async () => {
      const walkIn = correctable(D.walk_in);
      const answer = { ...clone(S.correct_sale.walk_in), old: { id: walkIn.id, doc_no: walkIn.doc_no } };
      fresh(server({ invoices: { [walkIn.id]: walkIn }, correct: () => answer }));
      await mount(correctUrl(walkIn.id));
      t.same(named('sale_catalog'), [{ p_warehouse: MED }], 'C5 من مخزن القديمة («مخزن الأدوية»)');
      await d.openCart();
      t.same(lineCount(), 2, 'C5 سطرا القديمة بوحدتيهما (القنينة والأمبولة من المادّة نفسها)');
      await d.next();
      // مراجعة 0046 UB1-1: MD-2026-0001 قُبضت من صندوقين (18,000 و3,500)، فتُنسخ «جزء الآن» بساقيها لا المبلغ كلّه في الصندوق الأوّل.
      t.same(
        [first('party-walk-in')?.getAttribute('aria-checked'), d.pick('pay-kind', 'data-kind', 'part')?.getAttribute('aria-checked'), textOf('sale-debt-live')],
        ['true', 'true', 'مدفوعة كلّها: 21,500 دينار.'],
        'C5 الزبون النقديّ يدفع هذه كلّها بصندوقي القديمة ومبلغيهما',
      );
      t.eq(textOf('correct-pay-note'), 'حين تُحفظ هذه تُلغى الفاتورة MD-2026-0001. وما قُبض فيها (21,500 دينار) يُردّ من صناديقه، فيدفع الزبون النقديّ هذه كلّها.', 'C5 وما قُبض في القديمة يُردّ');
      await d.save();
      await settle(40);
      t.same(
        named('correct_sale').map((a) => ({ party: a.p_party, payments: a.p_payments.map((p) => [p.cash_account_id, p.amount]), lines: a.p_lines.map((l) => [l.unit_id, l.qty, l.unit_price]) })),
        [{ party: null, payments: [[BOX, '18000'], [WALLET, '3500']], lines: [[BOTTLE, '3.000', '4500.00'], [AMPOULE, '4.000', '2000.00']] }],
        'C5 correct_sale بلا زبون، وساق لكلّ صندوق بمبلغها كما قُبضت، والسطران كما بيعا',
      );
      t.eq(where(), `/sales/${answer.sale.sale_id}?done=1`, 'C5 ثمّ الجديدة مكان الشاشة');
    });

    await step('C6 an item no longer sold here stays with its sentence and blocks saving', async () => {
      const archived = correctable(D.archived_item);
      fresh(server({ invoices: { [archived.id]: archived }, correct: () => clone(S.correct_sale.named) }));
      await mount(correctUrl(archived.id));
      t.ok((textOf('correct-lines-problem') ?? '').includes('لم تعد «علف قديم» تُباع من «رصيد العلف»؛ احذفها من الفاتورة.'), `C6 السطر يُقال لماذا لا يُباع: ${textOf('correct-lines-problem')}`);
      await click(first('correct-open-cart'));
      t.same(lineCount(), 1, 'C6 والسطر في السلّة لا يسقط بصمت');
      await d.next();
      await d.save();
      await settle(20);
      t.same(named('correct_sale').length, 0, 'C6 والحفظ ممنوع حتى يُراجع');
    });

    await step('C7 a unit that is gone keeps the line, clears its price and says why', async () => {
      fresh(server({ invoices: { [OLD.id]: beforeCorrection }, catalog: () => feedCatalog([{ label: 'كيس 25 كغم', factor: '25', unit_id: 'u-bag-25', is_default: true }]), correct: () => clone(S.correct_sale.named) }));
      await mount(correctUrl(OLD.id));
      t.ok((textOf('correct-lines-problem') ?? '').includes('«علف بادئ»: الوحدة التي بيعت بها لم تعد من وحداتها؛ اختر وحدةً وراجع السعر.'), `C7 الوحدة الغائبة تُقال: ${textOf('correct-lines-problem')}`);
      await click(first('correct-open-cart'));
      t.same(lineCount(), 1, 'C7 السطر باقٍ');
      t.ok(!(d.cartSheet()?.textContent ?? '').includes('35,000'), 'C7 وسعره الذي كان لوحدةٍ غابت يُمحى');
      await d.next();
      await d.save();
      await settle(20);
      t.same(named('correct_sale').length, 0, 'C7 والحفظ ممنوع حتى تُختار الوحدة');
    });

    await step('C8 the old store is no longer sold from: choose a store, the lines stay', async () => {
      const lost = correctable(D.archived_store);
      fresh(server({ invoices: { [lost.id]: lost } }));
      await mount(correctUrl(lost.id));
      t.eq(textOf('sale-notice'), 'المخزن «مخزن الوقود» الذي بيعت منه الفاتورة MS-2026-0001 لا يُباع منه الآن؛ اختر مخزناً وراجع السطور عليه.', 'C8 مخزن القديمة لا يُباع منه: يُقال، ويُختار مخزن');
      t.ok(byAction('sale-store-option').length > 0, 'C8 «من أيّ مخزن تبيع؟»');
      await d.store(FEED);
      await click(first('correct-open-cart'));
      t.same(lineCount(), 1, 'C8 وسطر القديمة باقٍ يُراجَع على المخزن المختار');
      t.ok((textOf('correct-lines-problem') ?? '').includes('لم تعد «سولار» تُباع من «رصيد العلف»'), 'C8 ويُقال لماذا لا يُباع منه');
    });

    // ═══ C9–C11: الطلب في الطريق، والرفض ═══

    await step('C9 an unknown outcome freezes under the correction key and comes back after a reload', async () => {
      let firstSend = true;
      const correct = () => {
        if (firstSend) {
          firstSend = false;
          throw new Error('connection reset after commit');
        }
        return clone(S.correct_sale.named);
      };
      fresh(server({ invoices: { [OLD.id]: beforeCorrection, [NEW.id]: NEW }, correct }));
      await mount(correctUrl(OLD.id), await reload());
      type(first('correct-reason'), 'السعر');
      await settle();
      await d.openLineOf(STARTER);
      await d.tab('price');
      await d.keys('34000');
      await d.done();
      await d.next();
      await d.save();
      await settle(40);
      t.same(
        [byAction('sale-frozen').length, textOf('sale-sent')?.startsWith('المرسَل: تصحيح الفاتورة FD-2026-0011 (تُلغى حين تُحفظ هذه): '), typeof session.api.getItem(correctPending(OLD.id)), session.api.getItem(SALE_PENDING), local.api.getItem(DRAFT_KEY)],
        [1, true, 'string', null, null],
        'C9 نتيجة مجهولة: مجمَّدة بطلبها، محفوظاً بمفتاح التصحيح وحده (لا طلب البيع العاديّ ولا الفاتورة المفتوحة على الجهاز)',
      );
      const firstArgs = named('correct_sale')[0];
      await unmount();
      const m2 = await reload();
      // القديمة لا تُجيب بعد إعادة التحميل: الطلب المحفوظ يكفي.
      fresh({ ...server({ invoices: { [NEW.id]: NEW }, correct }), sale_detail: (args) => (args.p_sale === NEW.id ? clone(NEW) : new Promise(() => {})) });
      await mount(correctUrl(OLD.id), m2);
      t.same([byAction('sale-frozen').length, byAction('sale-item-card').length], [1, 0], 'C9 بعد إعادة التحميل تعود مجمَّدة قبل أن تُقرأ القديمة');
      await click(first('sale-retry'));
      await settle(40);
      const again = named('correct_sale')[0];
      t.same(JSON.stringify(again), JSON.stringify(firstArgs), 'C9 «أعد المحاولة» يرسل الطلب نفسه حرفاً (المرجع والمعرّف والسبب)');
      t.same([where(), session.api.getItem(correctPending(OLD.id))], [`/sales/${NEW.id}?done=1`, null], 'C9 ثمّ الجديدة مكان الشاشة، والطلب ممحوّ');
    });

    await step('C10 a refusal that the old invoice can no longer be corrected re-reads it and says why', async () => {
      const refusal = S.refusals['correct.already_void'];
      fresh(server({
        invoices: { [OLD.id]: () => (named('sale_detail').length > 1 ? clone(OLD) : beforeCorrection()) },
        correct: () => {
          throw new current.RejectedError(refusal.code, refusal.hint);
        },
      }));
      await mount(correctUrl(OLD.id));
      await d.next();
      await d.save();
      await settle(40);
      t.same(
        [textOf('correct-said'), named('sale_detail').length, first('correct-blocked')?.getAttribute('data-block'), byAction('sale-item-card').length],
        [refusal.hint, 2, 'corrected', 0],
        'C10 الرفض بجملة الخادم، والقديمة تُقرأ من جديد فتقول لماذا لا تُصحَّح (صُحّحت من قبل)، بلا سلّة',
      );
    });

    await step('C11 another sure refusal keeps the cart and the reason as typed', async () => {
      const refusal = S.refusals['correct.insufficient_stock'];
      fresh(server({
        invoices: { [OLD.id]: beforeCorrection },
        correct: () => {
          throw new current.RejectedError(refusal.code, refusal.hint);
        },
      }));
      await mount(correctUrl(OLD.id));
      type(first('correct-reason'), 'الكمية');
      await settle();
      await d.next();
      await d.save();
      await settle(40);
      t.same(
        [byAction('sale-frozen').length, first('correct-reason')?.value, d.cardQty(STARTER), session.api.getItem(correctPending(OLD.id)), byAction('correct-banner').length],
        [0, 'الكمية', '2 كيس', null, 1],
        'C11 رفض أكيد غير «لم تعد تُصحَّح»: السلّة والسبب كما هما، ولا طلب معلَّق',
      );
    });

    await step('C12 an unchanged copy is not unsaved work; a change is kept on the device', async () => {
      fresh(server({ invoices: { [OLD.id]: beforeCorrection } }));
      await mount(correctUrl(OLD.id));
      t.eq(m.isWindowDirty(), false, 'C12 السلّة كما نُسخت: لا «تعديل لم يُحفظ» (لا شيء يضيع بالمغادرة)');
      await d.plus(STARTER);
      // مراجعة 0046 UB1-5: تعديلها يُحفظ على الجهاز بمفتاح القديمة كالفاتورة المفتوحة، فالمغادرة لا تُفقده (وبلا تخزين يحرسها: sales-correct-review R5c).
      t.same(
        [m.isWindowDirty(), typeof local.api.getItem(`sales.invoice.correct:u-manager:org-1:${OLD.id}`)],
        [false, 'string'],
        'C12 بعد تعديلها: محفوظة على الجهاز، فلا «تعديل لم يُحفظ»',
      );
    });

    await step('C13 discounts, a base-unit line and the note are copied as sold', async () => {
      // FD-2026-0001 الحقيقيّة (كيسان بخصم سطر 1,000 و7 كغم بوحدة الأساس، وخصم فاتورة 999) قبل مرتجعاتها، بملاحظة.
      const sample = { ...correctable(D.fully_returned), returns: [], returned_total: '0', note: 'تسليم بالسيارة' };
      sample.lines = sample.lines.map((line) => ({ ...line, returned_qty_base: '0', returned_unit_qty: '0', returned_amount: '0' }));
      fresh(server({ invoices: { [sample.id]: sample }, correct: () => clone(S.correct_sale.named) }));
      await mount(correctUrl(sample.id));
      await d.next();
      t.eq(textOf('save-invoice'), 'احفظ — 108,132 دينار بالدين كلّه', 'C13 صافي القديمة نفسه (108,132) بخصميها');
      await d.save();
      await settle(40);
      t.same(
        named('correct_sale').map((a) => ({ discount: a.p_invoice_discount, note: a.p_note, on: a.p_sold_on, lines: a.p_lines.map((l) => [l.item_id, l.unit_id, l.qty, l.unit_price, l.discount]) })),
        [{ discount: '999', note: 'تسليم بالسيارة', on: sample.sold_on, lines: [[STARTER, BAG, '3.000', '35000.00', '1000'], [GROWER, null, '7.000', '733.00', '0']] }],
        'C13 خصم السطر والفاتورة والملاحظة كما في القديمة، وسطر الأساس بلا وحدة',
      );
    });

    // ═══ C14–C15: بعد مراجعة القاعدة (paid_party_change، وid_conflict لإعادة تصحيحٍ أُلغيت جديدته) ═══

    await step('C14 a paid old invoice locks the customer on its own', async () => {
      // زبون باسمه دُفع منه عند البيع (FD-2026-0011: 10,000 دينار لأبي علي): شريحته وحدها مختارة لا تُلمس، بلا بحث، وجملة تقول لماذا وكيف يتغيّر.
      fresh(server({ invoices: { [OLD.id]: beforeCorrection } }));
      await mount(correctUrl(OLD.id));
      await d.next();
      const chip = first('party-recent');
      t.same(
        [byAction('party-recent').length, chip?.getAttribute('data-party'), chip?.getAttribute('aria-checked'), chip?.hasAttribute('disabled'), byAction('party-walk-in').length, byAction('sale-party-search').length],
        [1, PARTY, 'true', true, 0, 0],
        'C14 زبون باسمه دُفع منه: «أبو علي» وحده مختاراً لا يُلمس، بلا «زبون نقديّ» ولا بحث',
      );
      t.eq(
        textOf('party-locked'),
        'دُفع 10,000 دينار من الفاتورة FD-2026-0011 عند البيع، فتُصحَّح لـ«أبو علي» نفسه. لتغيير الزبون ألغِ الدفعة من كشفه أوّلاً.',
        'C14 والجملة تقول ما دُفع ولمن وكيف يتغيّر الزبون',
      );
      t.same([d.pick('pay-kind', 'data-kind', 'debt')?.hasAttribute('disabled'), d.pick('pay-kind', 'data-kind', 'debt')?.getAttribute('aria-checked')], [false, 'true'], 'C14 والدين له كالبيع');
      await unmount();

      // زبون نقديّ قُبض منه (MD-2026-0001: 21,500 دينار): «زبون نقديّ» مقفول، و«دين كلّه» لا يُختار ولا يفتح البحث.
      const walkIn = correctable(D.walk_in);
      fresh(server({ invoices: { [walkIn.id]: walkIn } }));
      await mount(correctUrl(walkIn.id));
      await d.openCart();
      await d.next();
      const debtCard = d.pick('pay-kind', 'data-kind', 'debt');
      t.same(
        [first('party-walk-in')?.getAttribute('aria-checked'), first('party-walk-in')?.hasAttribute('disabled'), byAction('party-recent').length, byAction('sale-party-search').length, debtCard?.hasAttribute('disabled'), debtCard?.textContent],
        ['true', true, 0, 0, true, 'دين كلّهلا دين على زبون نقديّ'],
        'C14 زبون نقديّ قُبض منه: «زبون نقديّ» مختاراً لا يُلمس، بلا بحث ولا أسماء، و«دين كلّه» مقفول بسببه',
      );
      t.eq(
        textOf('party-locked'),
        'قُبض ثمن الفاتورة MD-2026-0001 (21,500 دينار) من زبون نقديّ، فتُصحَّح لزبون نقديّ. لتكون لزبون باسمه ألغِها وسجّل له فاتورة جديدة بما دفعه فعلاً.',
        'C14 والجملة تقول لماذا يبقى نقديّاً',
      );
      await click(debtCard);
      // بساقي القديمة (UB1-1): «جزء الآن» بصندوقيها.
      t.same(
        [d.pick('pay-kind', 'data-kind', 'part')?.getAttribute('aria-checked'), first('party-walk-in')?.getAttribute('aria-checked'), byAction('sale-party-search').length, textOf('sale-debt-live')],
        ['true', 'true', 0, 'مدفوعة كلّها: 21,500 دينار.'],
        'C14 لمسة «دين كلّه» لا تغيّر شيئاً: ساقا القديمة كما هما لزبون نقديّ',
      );
      await unmount();

      // لم يُدفع منها شيء (FD-2026-0010): الاختيار حرّ كالبيع.
      const unpaid = correctable(D.fresh);
      fresh(server({ invoices: { [unpaid.id]: unpaid } }));
      await mount(correctUrl(unpaid.id));
      await d.next();
      t.same(
        [byAction('party-locked').length, byAction('sale-party-search').length, first('party-walk-in')?.hasAttribute('disabled'), d.pick('pay-kind', 'data-kind', 'debt')?.hasAttribute('disabled')],
        [0, 1, false, false],
        'C14 قديمة لم يُدفع منها شيء: «لمن؟» حرّ بالبحث و«زبون نقديّ»',
      );
      await unmount();

      // والرفض إن وصل مع ذلك (paid_party_change بنصّ الخادم): جملته كسائر الرفوض، والسلّة كما هي.
      const hint = 'دُفع 10,000 دينار من الفاتورة FD-2026-0011 عند البيع، وهو مسجَّل لـ«أبو علي». صحّحها لـ«أبو علي» نفسه، أو ألغِ الدفعة من كشف «أبو علي» أوّلاً ثمّ صحّحها لغيره.';
      fresh(server({
        invoices: { [OLD.id]: beforeCorrection },
        correct: () => {
          throw new current.RejectedError('paid_party_change', hint);
        },
      }));
      await mount(correctUrl(OLD.id));
      await d.next();
      await d.save();
      await settle(40);
      t.same(
        [textOf('sale-failure'), byAction('sale-frozen').length, d.cardQty(STARTER), session.api.getItem(correctPending(OLD.id)), named('correct_sale').length],
        [hint, 0, '2 كيس', null, 1],
        'C14 رفض paid_party_change: جملة الخادم، والسلّة باقية، ولا طلب معلَّق',
      );
    });

    await step('C15 a frozen correction whose new invoice was voided or corrected since: the sentence and links, no cart', async () => {
      const NEXT = { id: 'a7c1d0de-0000-4000-8000-000000000016', doc_no: 'FD-2026-0016' };
      const cases = [
        ['voided', null, `صُحّحت الفاتورة FD-2026-0011 من قبل بالفاتورة ${NEW.doc_no}، ثمّ أُلغيت ${NEW.doc_no}. افتح الفاتورة ${NEW.doc_no} لترى ما سُجّل.`],
        ['corrected', NEXT, `صُحّحت الفاتورة FD-2026-0011 من قبل بالفاتورة ${NEW.doc_no}، ثمّ صُحّحت ${NEW.doc_no} بالفاتورة ${NEXT.doc_no}. افتح الفاتورة ${NEXT.doc_no}.`],
      ];
      for (const [label, next, hint] of cases) {
        session.map.clear();
        let sends = 0;
        const correct = () => {
          sends += 1;
          if (sends === 1) throw new Error('connection reset after commit');
          throw new current.RejectedError('id_conflict', hint);
        };
        // الجديدة بالمعرّف الذي أرسلته الشاشة: محفوظة بالإرسال الأوّل ثمّ أُلغيت (أو صُحّحت بـFD-2026-0016).
        const sentId = () => named('correct_sale')[0]?.p_sale_id;
        const newer = () => ({ ...clone(NEW), id: sentId(), status: 'void', can_void: false, void_block: 'already_void', corrected_by: next === null ? null : clone(next) });
        fresh({
          ...server({ invoices: { [OLD.id]: beforeCorrection }, correct }),
          sale_detail: (args) => {
            if (args.p_sale === OLD.id) return beforeCorrection();
            if (args.p_sale === sentId()) return newer();
            throw new current.RejectedError('doc_not_found', S.refusals['correct.doc_not_found'].hint);
          },
        });
        await mount([`/sales/${OLD.id}`, correctUrl(OLD.id)], await reload());
        await d.next();
        await d.save();
        await settle(40);
        t.same([byAction('sale-frozen').length, typeof session.api.getItem(correctPending(OLD.id))], [1, 'string'], `C15 ${label}: نتيجة مجهولة، مجمَّدة بطلبها`);
        const firstArgs = JSON.stringify(named('correct_sale')[0]);
        await click(first('sale-retry'));
        await settle(40);
        const opened = next ?? { id: sentId(), doc_no: NEW.doc_no };
        t.same(
          [textOf('correct-said'), first('correct-replaced-link')?.getAttribute('href'), textOf('correct-replaced-link'), first('correct-old-link')?.getAttribute('href'), textOf('correct-old-link')],
          [hint, `/sales/${opened.id}`, `افتح الفاتورة ${opened.doc_no}`, `/sales/${OLD.id}`, 'افتح الفاتورة FD-2026-0011'],
          `C15 ${label}: جملة الخادم، ورابط ما تسمّيه، ورابط القديمة`,
        );
        t.same(
          [byAction('sale-frozen').length, byAction('sale-item-card').length, byAction('correct-banner').length, byAction('correct-blocked').length, session.api.getItem(correctPending(OLD.id))],
          [0, 0, 0, 0, null],
          `C15 ${label}: الطلب ممحوّ، ولا سلّة تُرسل على قديمة أُلغيت`,
        );
        t.same(
          [named('correct_sale').length, JSON.stringify(named('correct_sale')[1]) === firstArgs, named('sale_detail').filter((a) => a.p_sale === OLD.id).length, toasts().some((title) => title.startsWith('صُحّحت')), where()],
          [2, true, 1, false, correctUrl(OLD.id)],
          `C15 ${label}: الإعادة بالطلب نفسه مرّة، ولا قراءة للقديمة بعدها، ولا «صُحّحت»، والشاشة مكانها`,
        );
        await unmount();
      }
    });
  } catch (error) {
    t.ok(false, `رمى خارج الخطوات: ${error?.stack ?? error}`);
  } finally {
    if (root && current) {
      const mounted = root;
      root = null;
      current.flushSync(() => mounted.unmount());
    }
    restoreDom();
    for (const [key, desc] of [['sessionStorage', saved.session], ['localStorage', saved.local]]) {
      if (desc) Object.defineProperty(globalThis, key, desc);
      else delete globalThis[key];
    }
  }
}
