// مراجعة «صحّح الفاتورة» العدائية (0046 UB1-1..UB1-8، review-ub1): react-dom الحقيقي على DOM صغير (dom.mjs) يشغّل مسارات المبيعات الحقيقية
// (SalesRoutes: /sales/new?correct=<id>) وrepo الحقيقي على core بديل يجيب بأجوبة القاعدة الحقيقية (fixtures/sales-0046.json)، بعدّة sales-correct
// نفسها. وكلّ عيّنة غيّرت حقلاً من عيّنة حقيقية تقول لماذا يُنتجها الخادم.
// R1 (UB1-1) زبون نقديّ دفع من صندوقين: تُنسخ السيقان بصناديقها ومبالغها وبمعرّفات جديدة · R2 (UB1-2) ما سُدِّد من القديمة بعد البيع يُسمّى في جملة الدفع
// ويبقى لزبونها، ولا ينتقل إلى زبون آخر، ولا يقفل «لمن؟» · R3 (UB1-3) وحدة تغيّر حجمها منذ البيع: يُقال ما سُلّم بوحدة الأساس، و«أبقِه كما سُلّم»
// بلمسة، وإقرار الأسعار لا يبيع كمية أخرى بصمت · R4 (UB1-4) رفض lot_consumed وcount_superseded من correct_sale: القديمة تُقرأ من جديد وتقول لماذا ·
// R5 (UB1-5) سلّة التصحيح المعدَّلة محفوظة على الجهاز بمفتاح القديمة كالفاتورة المفتوحة: تعود بعد «رجوع» وإعادة التحميل، و«انسخ الفاتورة من جديد»،
// وتُمحى حين تُحفظ أو تُصحَّح القديمة · R6 (UB1-6) مجمَّدة عادت والقديمة لم تُقرأ: رفضٌ أكيد يقرؤها من جديد، وخطأ قراءتها يُقال بـ«أعد المحاولة» ·
// R7 (UB1-7) دفعة القديمة أُلغيت في نافذة أخرى: التركيز أو الظهور يقرأ القديمة في الخلفية فيُفتح «لمن؟» والسلّة كما هي · R8 (UB1-8) جملتا «لا
// تُصحَّح»: العضوية لا الدور، والفترة المقفلة حتى تُفتح · S2 وS5 (شكّان لم يثبتا): تاريخٌ في فترة مقفلة وزبون مؤرشف رفضان أكيدان بجملة الخادم والسلّة
// كما هي. CORRECT_REVIEW_ONLY=R1,R3 يشغّل خطوات بعينها.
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
    name: 'scr-stubs',
    setup(b) {
      b.onResolve({ filter: /\/lib\/session$|\/Toast$|\/lib\/repo\/purchasing$/ }, (args) => ({ path: args.path.split('/').at(-1), namespace: 'scr-stub' }));
      b.onResolve({ filter: /^html-to-image$/ }, () => ({ path: 'image', namespace: 'scr-stub' }));
      b.onLoad({ filter: /.*/, namespace: 'scr-stub' }, (args) => ({ contents: STUBS[args.path], resolveDir: ROOT, loader: 'js' }));
      b.onResolve({ filter: /^\.\/core$/ }, (args) => (CORE_FOR.test(args.importer.replace(/\\/g, '/')) ? { path: 'core', namespace: 'scr-core' } : undefined));
      b.onLoad({ filter: /.*/, namespace: 'scr-core' }, () => ({ contents: CORE, resolveDir: ROOT, loader: 'js' }));
      b.onResolve({ filter: /\.css(\?raw)?$/ }, () => ({ path: 'css', namespace: 'scr-css' }));
      b.onLoad({ filter: /.*/, namespace: 'scr-css' }, () => ({ contents: "export default '';", loader: 'js' }));
    },
  },
];

let bundles = 0;
/** الحزمة كلّها؛ وكلّ نداء نسخة جديدة منها (ذاكرة جديدة = إعادة تحميل الصفحة). وما تصدّره قائمٌ قبل الإصلاح (يُشغَّل الملف على الالتزام قبله). */
async function bundle() {
  const entry = [
    "export { createElement as h } from 'react';",
    "export { createRoot } from 'react-dom/client';",
    "export { flushSync } from 'react-dom';",
    "export { MemoryRouter, Routes, Route, useLocation, useNavigationType } from 'react-router-dom';",
    "export { SalesRoutes } from './src/pages/inventory/StockRoutes.tsx';",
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
  return import(`data:text/javascript;base64,${Buffer.from(`${result.outputFiles[0].text}\n// sales-correct-review bundle ${bundles}\n`).toString('base64')}`);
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

// ─── العيّنات: القاعدة الحقيقية (0046)، ومعرّفاتها من الفاتورة القديمة نفسها (كما في sales-correct) ─────────────────────────────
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

/** FD-2026-0011 قبل تصحيحه (كما في sales-correct): عيّنة corrected_old بحالتها قبل correct_sale، ودينها الباقي. */
const beforeCorrection = () => ({ ...clone(OLD), status: 'posted', can_void: true, void_block: null, corrected_by: null, voided_at: null, void_reason: null, can_return: true, return_block: null, can_collect: true, debt: '60000', open: '60000' });
const correctable = (sample) => ({ ...clone(sample), status: 'posted', can_void: true, void_block: null, corrected_by: null });

const catalogItem = (over) => ({ kind: 'feed', name: '', units: [], barcode: null, expired: '0', item_id: '', category: null, sold_30d: 0, alt_codes: [], available: '0.000', base_unit: 'kg', sell_price: null, tracks_expiry: false, ...over });
const BOXES = [{ id: BOX, kind: 'cash', name: 'الصندوق' }, { id: WALLET, kind: 'wallet', name: 'المحفظة' }];
const feedCatalog = (units = [{ label: 'كيس 50 كغم', factor: '50', unit_id: BAG, is_default: true }]) => ({
  items: [
    catalogItem({ name: 'علف بادئ', item_id: STARTER, units, available: '1350.000', sell_price: '700', sold_30d: 3 }),
    catalogItem({ name: 'علف نامي', item_id: GROWER, available: '200.000', sell_price: '600', sold_30d: 1 }),
  ],
  cash_accounts: clone(BOXES),
});
/**
 * «علف بادئ» وقد عُدّل كيسه بعد البيع إلى 40 كغم (وحدات المادّة تُعدَّل في ملفّها، والخادم يقرأ unit_factor الحاليّ في sale_catalog، ومنه
 * فحص S12 «الحجم الذي كُتب السعر له»): الوحدة نفسها بمعرّفها، واسمها كما سمّاها المالك بعد التعديل.
 */
const resizedCatalog = () => feedCatalog([{ label: 'كيس 40 كغم', factor: '40', unit_id: BAG, is_default: true }]);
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
const storesOverview = (today = TODAY) => ({ today, can_manage: false, can_create_item: true, rows: [storeRow(FEED, FEED_NAME, 'feed', 'feed_mill'), storeRow(MED, D.walk_in.warehouse_name, 'medicine', 'medicine')], sites: [] });

const ws = (role) => ({
  userId: `u-${role}`, orgId: 'org-1', orgName: 'مشروع الدواجن', memberId: 'm-1', displayName: 'علي', phone: null, role, scopes: [], divisions: ['general', 'feed_mill', 'medicine'],
  canSeeCost: true, canSeeAccounts: true, canSeeSales: true, invites: [], subscription: 'active', confirmedAt: 1,
});
const MANAGER = { status: 'ready', workspace: ws('manager'), offline: false };
const DRAFT_KEY = 'sales.invoice.draft:u-manager:org-1';
const SALE_PENDING = 'sales.invoice.pending:u-manager:org-1';
const correctPending = (oldId) => `${SALE_PENDING}:correct:${oldId}`;
/** سلّة التصحيح المعدَّلة على الجهاز: المستخدم والمنشأة والقديمة (UB1-5). */
const CART = (oldId) => `sales.invoice.correct:u-manager:org-1:${oldId}`;
const correctUrl = (oldId) => `/sales/new?correct=${oldId}&back=${encodeURIComponent(`/sales/${oldId}`)}`;
/** سطور correct_sale كما أُرسلت: المادّة والوحدة والكمية والسعر والخصم والحجم الذي حُسبت به. */
const sentLines = (args) => (args ? args.p_lines.map((l) => [l.item_id, l.unit_id, l.qty, l.unit_price, l.discount, l.factor]) : null);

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
    const cartKeys = () => [...local.map.keys()].filter((key) => key.startsWith('sales.invoice.correct:'));
    const mount = async (entries, mm = current) => {
      const container = globalThis.document.createElement('div');
      body().appendChild(container);
      root = mm.createRoot(container);
      function Where() {
        const location = mm.useLocation();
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
    const reload = async () => {
      const mm = await bundle();
      mm.onlineStore.set(true);
      current = mm;
      return mm;
    };
    const only = (process.env.CORRECT_REVIEW_ONLY ?? '').split(',').filter(Boolean);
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
    const refuse = (code, hint) => () => {
      throw new current.RejectedError(code, hint);
    };

    // ═══ R1 (UB1-1): زبون نقديّ دفع من صندوقين ═══

    await step('R1 a walk-in invoice paid from two boxes is copied leg by leg', async () => {
      // MD-2026-0001 الحقيقيّة: 21,500 قُبضت 18,000 في «الصندوق» و3,500 في «المحفظة».
      const walkIn = correctable(D.walk_in);
      const answer = { ...clone(S.correct_sale.walk_in), old: { id: walkIn.id, doc_no: walkIn.doc_no } };
      fresh(server({ invoices: { [walkIn.id]: walkIn }, correct: () => answer }));
      await mount(correctUrl(walkIn.id));
      await d.openCart();
      await d.next();
      t.same(
        [d.pick('pay-kind', 'data-kind', 'part')?.getAttribute('aria-checked'), byAction('pay-leg').length, byAction('pay-amount').map((n) => n.textContent), textOf('sale-debt-live')],
        ['true', 2, ['18,000 دينار', '3,500 دينار'], 'مدفوعة كلّها: 21,500 دينار.'],
        'R1 (UB1-1) القديمة من صندوقين: «جزء الآن» بساقين بمبلغيهما، لا المبلغ كلّه في الصندوق الأوّل',
      );
      await d.save();
      await settle(40);
      const sent = named('correct_sale')[0];
      t.same(sent?.p_payments.map((p) => [p.cash_account_id, p.amount]) ?? null, [[BOX, '18000'], [WALLET, '3500']], 'R1 (UB1-1) correct_sale بساق لكلّ صندوق بمبلغها كما قُبضت');
      const oldLegs = new Set(D.walk_in.payments.map((leg) => leg.leg_id));
      const legIds = (sent?.p_payments ?? []).map((p) => p.leg_id);
      t.ok(legIds.length === 2 && new Set(legIds).size === 2 && legIds.every((id) => typeof id === 'string' && id !== '' && !oldLegs.has(id)), `R1 (UB1-1) بمعرّفي ساقين جديدين لا معرّفات سيقان القديمة: ${JSON.stringify(legIds)}`);
      await unmount();

      // ساق واحدة حيّة (قُبض كلّه في «الصندوق»): كما كانت، نقداً كلّه من صندوقها (C5 قبل الإصلاح).
      const single = { ...correctable(D.walk_in), payments: [{ ...clone(D.walk_in.payments[0]), amount: '21500' }] };
      fresh(server({ invoices: { [single.id]: single }, correct: () => answer }));
      await mount(correctUrl(single.id));
      await d.openCart();
      await d.next();
      t.same(
        [d.pick('pay-kind', 'data-kind', 'cash')?.getAttribute('aria-checked'), textOf('sale-debt-live')],
        ['true', 'مدفوعة كلّها: 21,500 دينار في «الصندوق».'],
        'R1 ساق واحدة: نقداً كلّه من صندوقها كما كان',
      );
      await d.save();
      await settle(40);
      t.same(named('correct_sale').map((a) => a.p_payments.map((p) => [p.cash_account_id, p.amount])), [[[BOX, '21500']]], 'R1 ساق واحدة بالمبلغ كلّه');
    });

    // ═══ R2 (UB1-2): ما سُدِّد من القديمة بعد البيع ═══

    await step('R2 money settled after the sale is named and stays with the old customer', async () => {
      // FD-2026-0010 (مزرعة النور، 41,000 بالدين كلّه، لا شيء عند البيع) وقد سُدِّد منها بعد البيع 30,000 («استلم دفعة»، أو رصيد مرتجعٍ من فاتورة أخرى
      // بالقاعدة 27): الخادم يُبقي debt (الصافي − المدفوع عند البيع) وينقص open وحده، كعيّنة pieces (debt 18,000 وopen 12,000).
      const collected = { ...correctable(D.fresh), open: '11000' };
      // جواب correct_sale الحقيقي (named) بقديمته هذه: الحفظ يُتمّ فلا يبقى طلبه معلَّقاً لزيارة بعده.
      const saved = () => ({ ...clone(S.correct_sale.named), old: { id: collected.id, doc_no: collected.doc_no } });
      fresh(server({ invoices: { [collected.id]: collected }, correct: saved }), { searchSuppliers: () => ({ parties: [{ id: PARTY, name: 'أبو علي' }], total: 1 }) });
      await mount(correctUrl(collected.id));
      await d.next();
      t.same(
        [textOf('correct-pay-note'), byAction('party-locked').length, byAction('sale-party-search').length],
        ['حين تُحفظ هذه تُلغى الفاتورة FD-2026-0010. وما سُدِّد منها بعد البيع (30,000 دينار) يبقى لـ«مزرعة النور» ويُسدِّد أقدم ديونه أوّلاً.', 0, 1],
        'R2 (UB1-2) ما سُدِّد بعد البيع جملةٌ في ورقة الدفع، و«لمن؟» حرّ (لا قفل: السؤال للمالك)',
      );
      await d.party('أبو');
      t.eq(
        textOf('correct-pay-note'),
        'حين تُحفظ هذه تُلغى الفاتورة FD-2026-0010. وما سُدِّد منها بعد البيع (30,000 دينار) يبقى لـ«مزرعة النور» ويُسدِّد أقدم ديونه أوّلاً. ولا ينتقل شيء منه إلى «أبو علي».',
        'R2 (UB1-2) زبون آخر: يُقال إنّ المال لا ينتقل إليه',
      );
      await d.save();
      await settle(40);
      t.same(named('correct_sale').map((a) => a.p_party), [PARTY], 'R2 والتصحيح يُرسل للزبون المختار (الخادم لا يمنعه: لم يُدفع منها عند البيع)');
      await unmount();

      fresh(server({ invoices: { [collected.id]: collected } }));
      await mount(correctUrl(collected.id));
      await d.next();
      await click(first('party-walk-in'));
      t.eq(
        textOf('correct-pay-note'),
        'حين تُحفظ هذه تُلغى الفاتورة FD-2026-0010. وما سُدِّد منها بعد البيع (30,000 دينار) يبقى لـ«مزرعة النور» ويُسدِّد أقدم ديونه أوّلاً. ولا ينتقل شيء منه إلى الزبون النقديّ.',
        'R2 (UB1-2) زبون نقديّ: يدفع هذه كلّها، والمال يبقى لمزرعة النور',
      );
      await unmount();

      // FD-2026-0011: 10,000 عند البيع، ثمّ سُدِّد منها 40,000 (debt 60,000 وopen 20,000): المبلغان، والقفل كما هو (دُفع منها عند البيع).
      fresh(server({ invoices: { [OLD.id]: () => ({ ...beforeCorrection(), open: '20000' }) } }));
      await mount(correctUrl(OLD.id));
      await d.next();
      t.same(
        [textOf('correct-pay-note'), textOf('party-locked')],
        [
          'حين تُحفظ هذه تُلغى الفاتورة FD-2026-0011. وما دُفع للقديمة عند البيع (10,000 دينار) وما سُدِّد منها بعده (40,000 دينار) يبقيان لـ«أبو علي» ويُسدِّدان أقدم ديونه أوّلاً.',
          'دُفع 10,000 دينار من الفاتورة FD-2026-0011 عند البيع، فتُصحَّح لـ«أبو علي» نفسه. لتغيير الزبون ألغِ الدفعة من كشفه أوّلاً.',
        ],
        'R2 (UB1-2) دُفع عند البيع وسُدِّد بعده: المبلغان في الجملة، والقفل بما دُفع عند البيع',
      );
    });

    // ═══ R3 (UB1-3): وحدة تغيّر حجمها منذ البيع ═══

    const resizedSentence = '«علف بادئ»: صار «كيس 40 كغم» 40 كغم بعد أن كان 50 كغم يوم البيع؛ فالسطر الآن 80 كغم، وقد سُلّم منه 100 كغم.';
    const deliveredLine = [[STARTER, null, '100.000', '700.00', '0', '1.000000']];

    await step('R3 a unit resized since the sale names the delivered quantity and keeps it in one tap', async () => {
      // FD-2026-0011: كيسان من «علف بادئ» بـ35,000 (الكيس يومها 50 كغم = 100 كغم سُلّمت)، والكيس الآن 40 كغم.
      fresh(server({ invoices: { [OLD.id]: beforeCorrection, [NEW.id]: NEW }, catalog: resizedCatalog, correct: () => clone(S.correct_sale.named) }));
      await mount(correctUrl(OLD.id));
      t.ok((textOf('correct-lines-problem') ?? '').includes(resizedSentence), `R3 (UB1-3) السطر يقول ما سُلّم وما صار إليه بوحدة الأساس: ${textOf('correct-lines-problem')}`);
      t.eq(textOf('correct-keep-qty'), 'أبقِه 100 كغم كما سُلّم', 'R3 (UB1-3) و«أبقِه كما سُلّم» بلمسة');
      if (!first('correct-keep-qty')) return;
      await click(first('correct-keep-qty'));
      t.same(byAction('correct-lines-problem').length, 0, 'R3 بعدها لا شيء يُراجَع');
      await d.next();
      t.eq(textOf('save-invoice'), 'احفظ — 70,000 دينار بالدين كلّه', 'R3 ومبلغ القديمة نفسه (100 كغم بـ700 = كيسان بـ35,000)');
      await d.save();
      await settle(40);
      t.same([byAction('prices-changes').length, sentLines(named('correct_sale')[0])], [0, deliveredLine], 'R3 (UB1-3) يُرسل 100 كغم بوحدة الأساس بلا سؤال');
    });

    await step('R3b the price dialog names the delivered quantity, and «keep» keeps it', async () => {
      fresh(server({ invoices: { [OLD.id]: beforeCorrection, [NEW.id]: NEW }, catalog: resizedCatalog, correct: () => clone(S.correct_sale.named) }));
      await mount(correctUrl(OLD.id));
      await d.next();
      await d.save();
      await settle(40);
      t.eq(
        textOf('prices-changes'),
        `${resizedSentence} «أبقِ أسعار الفاتورة واحفظ» يحفظه 100 كغم بسعره في الفاتورة، و«اعتمد الأسعار الجديدة» تجعله 80 كغم بسعر 28,000 دينار لـ«كيس 40 كغم».`,
        'R3 (UB1-3) نافذة الإقرار تسمّي ما سُلّم وما يصير إليه بكلّ زرّ',
      );
      await click(first('prices-keep'));
      await settle(60);
      t.same(sentLines(named('correct_sale')[0]), deliveredLine, 'R3 (UB1-3) «أبقِ أسعار الفاتورة واحفظ» يحفظ ما سُلّم (100 كغم) لا كيسين بالحجم الجديد (80 كغم)');
      t.same(named('correct_sale').length, 1, 'R3 مرّة واحدة');
    });

    await step('R3c «adopt the new prices» is the new size, said and then reviewed', async () => {
      fresh(server({ invoices: { [OLD.id]: beforeCorrection, [NEW.id]: NEW }, catalog: resizedCatalog, correct: () => clone(S.correct_sale.named) }));
      await mount(correctUrl(OLD.id));
      await d.next();
      await d.save();
      await settle(40);
      await click(first('prices-update'));
      t.same(
        [named('correct_sale').length, byAction('correct-lines-problem').length, textOf('sale-notice')],
        [0, 0, 'حُدّثت الأسعار في الفاتورة؛ راجع المجموع ثمّ احفظ.'],
        'R3 «اعتمد الأسعار الجديدة»: لا إرسال، والسطر بالحجم الجديد اختياراً (لا يُسأل عنه ثانيةً)',
      );
      // ورقة الدفع ما زالت مفتوحة تحت النافذة.
      await d.save();
      await settle(40);
      t.same(sentLines(named('correct_sale')[0]), [[STARTER, BAG, '2.000', '28000.00', '0', '40.000000']], 'R3 ثمّ كيسان بالحجم الجديد وسعره');
    });

    // ═══ R4 (UB1-4): رفوض void_sale داخل correct_sale بعد البيع ═══

    await step('R4 lot_consumed and count_superseded refusals re-read the old invoice and say why', async () => {
      const cases = [
        // check_draw_not_revalued (0010) بنصّه (عكس سحبٍ قبل تصحيح سعر شرائه؛ lot_consumed في العيّنات من check_lot_intact لإلغاء مرتجع، فلا يُنسخ)،
        // وstock_doc_label('receipt_revalue') = «تصحيح سعر» ورقم الاستلام PU.
        ['lot_consumed', 'سُحب «علف بادئ» بهذا المستند قبل تصحيح سعر PU-2026-0003، والتصحيح وزّع فرقه على ما بقي يومها؛ ألغِ التصحيح أوّلاً.'],
        // check_move_not_counted (0011) كما أجاب به الخادم في العيّنات (عكس حركةٍ أقرّها جرد معتمد، والجملة نفسها لعكس سحب البيع).
        ['count_superseded', S.refusals.count_superseded.hint],
      ];
      for (const [code, hint] of cases) {
        // قُرئت تُصحَّح، ثمّ صُحّح سعر شراءٍ سحبت منه أو اعتُمد جرد بعدها (void_block يقولهما بترتيب void_sale منذ DB-C1).
        const id = D.fresh.id;
        fresh(server({ invoices: { [id]: () => (named('sale_detail').length > 1 ? { ...correctable(D.fresh), can_void: false, void_block: code } : correctable(D.fresh)) }, correct: refuse(code, hint) }));
        await mount(correctUrl(id));
        await d.next();
        await d.save();
        await settle(40);
        t.same(
          [first('correct-blocked')?.getAttribute('data-block') ?? null, textOf('correct-said'), named('sale_detail').length, named('correct_sale').length, byAction('sale-item-card').length],
          [code, hint, 2, 1, 0],
          `R4 (UB1-4) رفض ${code}: جملة الخادم، والقديمة تُقرأ من جديد فتقول لماذا، بلا سلّة تُرسل ثانيةً`,
        );
        await unmount();
      }
    });

    // ═══ R5 (UB1-5): سلّة التصحيح المعدَّلة على الجهاز ═══

    await step('R5 an edited correction is kept on the device and comes back', async () => {
      fresh(server({ invoices: { [OLD.id]: beforeCorrection, [NEW.id]: NEW } }));
      await mount([`/sales/${OLD.id}`, correctUrl(OLD.id)]);
      t.same([cartKeys(), current.isWindowDirty()], [[], false], 'R5 السلّة كما نُسخت: لا شيء على الجهاز، ولا شيء يضيع');
      type(first('correct-reason'), 'السعر');
      await settle();
      await d.plus(STARTER);
      t.same(
        [d.cardQty(STARTER), typeof local.api.getItem(CART(OLD.id)), current.isWindowDirty()],
        ['3 كيس', 'string', false],
        'R5 (UB1-5) بعد تعديلها: محفوظة على الجهاز بمفتاح القديمة كالفاتورة المفتوحة، فالمغادرة لا تُفقد شيئاً',
      );
      await click(first('back'));
      t.eq(where(), `/sales/${OLD.id}`, 'R5 «رجوع» إلى الفاتورة');
      await unmount();
      await mount([`/sales/${OLD.id}`, correctUrl(OLD.id)]);
      t.same(
        [d.cardQty(STARTER), first('correct-reason')?.value ?? null, textOf('correct-restored')?.startsWith('تصحيح محفوظ على الجهاز، كما تركته.') ?? null],
        ['3 كيس', 'السعر', true],
        'R5 (UB1-5) العودة إلى «صحّح الفاتورة»: السلّة والسبب كما تُركا، ويُقال ذلك',
      );
      await unmount();
      const m2 = await reload();
      await mount(correctUrl(OLD.id), m2);
      t.same([d.cardQty(STARTER), first('correct-reason')?.value ?? null], ['3 كيس', 'السعر'], 'R5 (UB1-5) وبعد إعادة التحميل');
      await click(first('correct-start-over'));
      t.same(
        [d.cardQty(STARTER), first('correct-reason')?.value ?? null, byAction('correct-restored').length, local.api.getItem(CART(OLD.id))],
        ['2 كيس', '', 0, null],
        'R5 «انسخ الفاتورة من جديد»: السلّة كما نُسخت، ولا شيء على الجهاز',
      );
      await click(first('sell-undo'));
      t.same([d.cardQty(STARTER), first('correct-reason')?.value ?? null, typeof local.api.getItem(CART(OLD.id))], ['3 كيس', 'السعر', 'string'], 'R5 و«تراجع» يعيد ما عُدّل');
      t.same([local.api.getItem(DRAFT_KEY), local.api.getItem(CART(D.fresh.id))], [null, null], 'R5 والفاتورة المفتوحة للبيع العاديّ وسلّة قديمة أخرى لا تُمسّان');
    });

    await step('R5b a saved correction, or one corrected elsewhere, leaves nothing on the device', async () => {
      fresh(server({ invoices: { [OLD.id]: beforeCorrection, [NEW.id]: NEW }, correct: () => clone(S.correct_sale.named) }));
      await mount(correctUrl(OLD.id));
      await d.openLineOf(STARTER);
      await d.tab('price');
      await d.keys('34000');
      await d.done();
      t.eq(typeof local.api.getItem(CART(OLD.id)), 'string', 'R5b (قبله) السعر المعدَّل محفوظ على الجهاز');
      await d.next();
      await d.save();
      await settle(40);
      t.same([where(), local.api.getItem(CART(OLD.id)), local.api.getItem(DRAFT_KEY)], [`/sales/${NEW.id}?done=1`, null, null], 'R5b حُفظ التصحيح: سلّته تُمحى، والفاتورة المفتوحة كما هي');
      await unmount();

      fresh(server({ invoices: { [OLD.id]: beforeCorrection } }));
      await mount(correctUrl(OLD.id));
      await d.plus(STARTER);
      await unmount();
      // الفترة مقفلة الآن: قد تُفتح، فالسلّة تبقى.
      fresh(server({ invoices: { [OLD.id]: () => ({ ...beforeCorrection(), can_void: false, void_block: 'period_locked' }) } }));
      await mount(correctUrl(OLD.id));
      t.same([first('correct-blocked')?.getAttribute('data-block') ?? null, typeof local.api.getItem(CART(OLD.id))], ['period_locked', 'string'], 'R5b ما قد يزول (فترة مقفلة): السلّة باقية');
      await unmount();
      // صُحّحت من نافذة أو جهاز آخر (عيّنة corrected_old بحالتها بعد correct_sale): لا تعود سلّتها أبداً.
      fresh(server({ invoices: { [OLD.id]: OLD } }));
      await mount(correctUrl(OLD.id));
      t.same([first('correct-blocked')?.getAttribute('data-block') ?? null, local.api.getItem(CART(OLD.id))], ['corrected', null], 'R5b صُحّحت من قبل: سلّتها تُمحى');
    });

    await step('R5c without storage the leave guard holds', async () => {
      const setItem = local.api.setItem;
      local.api.setItem = () => {
        throw new Error('QuotaExceededError');
      };
      try {
        fresh(server({ invoices: { [OLD.id]: beforeCorrection } }));
        await mount(correctUrl(OLD.id));
        t.eq(current.isWindowDirty(), false, 'R5c بلا تخزين والسلّة كما نُسخت: لا شيء يضيع');
        await d.plus(STARTER);
        t.eq(current.isWindowDirty(), true, 'R5c بلا تخزين وبعد تعديلها: «تعديل لم يُحفظ» يحرس المغادرة');
      } finally {
        local.api.setItem = setItem;
      }
    });

    // ═══ R6 (UB1-6): مجمَّدة عادت والقديمة لم تُقرأ ═══

    const stock = S.refusals['correct.insufficient_stock'];
    /** طلب تصحيح مجمَّد بنتيجة مجهولة (الإرسال الأوّل يضيع جوابه)، ثمّ رفضٌ أكيد بالإعادة. */
    const freezeThenRefuse = () => {
      let sends = 0;
      return () => {
        sends += 1;
        if (sends === 1) throw new Error('connection reset after commit');
        throw new current.RejectedError(stock.code, stock.hint);
      };
    };
    const freeze = async (correct) => {
      fresh(server({ invoices: { [OLD.id]: beforeCorrection }, correct }));
      await mount(correctUrl(OLD.id), await reload());
      await d.next();
      await d.save();
      await settle(40);
      t.same([byAction('sale-frozen').length, typeof session.api.getItem(correctPending(OLD.id))], [1, 'string'], 'R6 (قبله) نتيجة مجهولة: مجمَّدة بطلبها');
      await unmount();
    };

    await step('R6 a frozen correction whose old invoice was not read re-reads it after a sure refusal', async () => {
      const correct = freezeThenRefuse();
      await freeze(correct);
      const m2 = await reload();
      // بعد إعادة التحميل تعذّرت قراءة القديمة أوّل مرّة (انقطاع)، ثمّ تُقرأ.
      let reads = 0;
      fresh(server({
        invoices: {
          [OLD.id]: () => {
            reads += 1;
            if (reads === 1) throw new Error('Failed to fetch');
            return beforeCorrection();
          },
        },
        correct,
      }));
      await mount(correctUrl(OLD.id), m2);
      t.same(byAction('sale-frozen').length, 1, 'R6 تعود مجمَّدة');
      await click(first('sale-retry'));
      await settle(40);
      t.same([byAction('sale-frozen').length, named('sale_detail').length], [0, 2], 'R6 (UB1-6) رفضٌ أكيد والقديمة لم تُقرأ: تُقرأ من جديد');
      t.ok((d.card(STARTER)?.textContent ?? '').includes('يبقى 27 كيساً'), `R6 (UB1-6) ومعها ما أخذته من المخزن: ${d.card(STARTER)?.textContent}`);
      await d.next();
      t.same(
        [byAction('party-locked').length, textOf('correct-pay-note')],
        [1, 'حين تُحفظ هذه تُلغى الفاتورة FD-2026-0011. وما دُفع للقديمة (10,000 دينار) يبقى لـ«أبو علي» ويُسدِّد أقدم ديونه أوّلاً.'],
        'R6 (UB1-6) والقفل وجملة الدفع',
      );
    });

    await step('R6b the old invoice read failing again is said with a retry, and saving waits for it', async () => {
      const correct = freezeThenRefuse();
      await freeze(correct);
      const m2 = await reload();
      let up = false;
      fresh(server({
        invoices: {
          [OLD.id]: () => {
            if (!up) throw new Error('Failed to fetch');
            return beforeCorrection();
          },
        },
        correct,
      }));
      await mount(correctUrl(OLD.id), m2);
      await click(first('sale-retry'));
      await settle(40);
      const failed = first('correct-old-failed');
      t.same(
        [failed !== null, (failed?.textContent ?? '').includes('تعذّر تحميل الفاتورة التي تُصحَّح'), failed ? first('retry', failed) !== null : false],
        [true, true, true],
        'R6b (UB1-6) قراءتها تعذّرت ثانيةً: يُقال بـ«أعد المحاولة»',
      );
      await d.next();
      await d.save();
      await settle(20);
      // correct_sale مرّة واحدة منذ إعادة التحميل: الإعادة التي رُفضت؛ والحفظ لم يُرسل.
      t.same(
        [textOf('sale-blocked'), named('correct_sale').length],
        ['لم تُقرأ الفاتورة التي تُصحَّح بعد، فلم يُرسل شيء؛ انتظر لحظة أو أعد المحاولة.', 1],
        'R6b (UB1-6) والحفظ ينتظرها (ما يصير إليه دفعها ومن يُصحَّح له لم يُقل بعد)',
      );
      up = true;
      const again = first('correct-old-failed');
      await click(again ? first('retry', again) : null);
      await settle(40);
      t.same([byAction('correct-old-failed').length, byAction('party-locked').length], [0, 1], 'R6b «أعد المحاولة»: قُرئت، والقفل');
    });

    // ═══ R7 (UB1-7): دفعة القديمة أُلغيت في نافذة أخرى ═══

    await step('R7 focus or visibility re-reads the old invoice for the lock alone', async () => {
      for (const [label, wake] of [
        ['focus', () => fire(globalThis.window, 'focus', { bubbles: false })],
        ['visibilitychange', () => fire(globalThis.document, 'visibilitychange', { bubbles: false })],
      ]) {
        // ساق البيع (10,000) أُلغيت من كشف أبي علي (void_party_payment): sale_paid لا يعدّها (refunded)، فـpaid 0 وdebt الصافي، وopen يعود 70,000.
        // وكلّ حالةٍ زيارةٌ أولى (سلّة الحالة قبلها محفوظة على الجهاز بمفتاح القديمة نفسها).
        local.map.clear();
        let voided = false;
        const later = () => ({ ...beforeCorrection(), paid: '0', debt: '70000', open: '70000', payment_refunded: true, payments: [{ ...clone(OLD.payments[0]), refunded: true }] });
        fresh(server({ invoices: { [OLD.id]: () => (voided ? later() : beforeCorrection()) } }));
        await mount(correctUrl(OLD.id));
        await d.plus(STARTER);
        await d.next();
        t.same(byAction('party-locked').length, 1, `R7 ${label} (قبله) مقفول بما دُفع عند البيع`);
        voided = true;
        wake();
        await settle(40);
        t.same(
          [named('sale_detail').length, byAction('party-locked').length, byAction('sale-party-search').length, textOf('correct-pay-note')],
          [2, 0, 1, 'حين تُحفظ هذه تُلغى الفاتورة FD-2026-0011.'],
          `R7 (UB1-7) ${label}: القديمة تُقرأ في الخلفية، فيُفتح «لمن؟» وتتبعها جملة الدفع`,
        );
        t.same([d.cardQty(STARTER), byAction('correct-banner').length, byAction('sale-pay').length], ['3 كيس', 1, 1], `R7 (UB1-7) ${label}: والسلّة والورقة كما هما (لا تُطوى ولا تُقرأ من جديد)`);
        await unmount();
      }
    });

    // ═══ R8 (UB1-8): جملتا «لا تُصحَّح» ═══

    await step('R8 forbidden speaks of membership, period_locked says until the period opens', async () => {
      const cases = [
        [{ ...correctable(D.fresh), can_void: false }, 'forbidden', 'لا تُصحَّح الفاتورة FD-2026-0010 الآن: التصحيح يُلغيها، والإلغاء يحتاج عضويةً فعّالة في المنشأة.'],
        [{ ...correctable(D.fresh), can_void: false, void_block: 'period_locked' }, 'period_locked', 'الفاتورة FD-2026-0010 في فترة مقفلة، فلا تُصحَّح حتى تُفتح الفترة.'],
      ];
      for (const [sample, block, sentence] of cases) {
        fresh(server({ invoices: { [sample.id]: sample } }));
        await mount(correctUrl(sample.id));
        const shown = first('correct-blocked');
        const text = shown ? (descendants(shown).find((n) => n.localName === 'p')?.textContent ?? null) : null;
        t.same([shown?.getAttribute('data-block') ?? null, text], [block, sentence], `R8 (UB1-8) ${block}: ${text}`);
        t.ok(text !== null && !/حسابك لا/u.test(text), `R8 (UB1-8) ${block}: بلا «حسابك لا…» (الكلّ مثل المالك، 0034)`);
        await unmount();
      }
    });

    // ═══ S2 وS5: شكّان لم يثبتا (يمرّان قبل الإصلاح وبعده) ═══

    await step('S2 a copied day in a locked period is a sure refusal that keeps the cart', async () => {
      // check_doc_date (0001) لتاريخ الجديدة (يوم القديمة 10/12) والفترة مقفلة حتى 10/12 واليوم بعدها: void_block لا يقوله (إلغاء القديمة بتاريخ اليوم).
      const hint = 'الحسابات مقفلة حتى 10/12/2026 (هذا اليوم وما قبله)، فلا يُسجَّل مستند بتاريخ 10/12/2026. إن كان التاريخ صحيحاً فاطلب من مالك المنشأة فتح الفترة.';
      fresh(server({ invoices: { [OLD.id]: beforeCorrection }, correct: refuse('period_locked', hint) }));
      await mount(correctUrl(OLD.id));
      await d.next();
      await d.save();
      await settle(40);
      t.same(
        [textOf('sale-failure'), byAction('correct-blocked').length, byAction('correct-banner').length, d.cardQty(STARTER), named('sale_detail').length],
        [hint, 0, 1, '2 كيس', 1],
        'S2 رفض period_locked لليوم المنسوخ: جملة الخادم، والسلّة باقية واليوم يُغيَّر من «المزيد» (لا «لم تعد تُصحَّح»)',
      );
    });

    await step('S5 an archived customer under the lock is a sure refusal with its sentence', async () => {
      const hint = 'الجهة «أبو علي» مؤرشفة، فلا يُسجَّل لها بيع جديد. أعِدها من الأرشيف أوّلاً.';
      fresh(server({ invoices: { [OLD.id]: beforeCorrection }, correct: refuse('party_archived', hint) }));
      await mount(correctUrl(OLD.id));
      await d.next();
      await d.save();
      await settle(40);
      t.same(
        [textOf('sale-failure'), byAction('sale-frozen').length, d.cardQty(STARTER), named('correct_sale').length, toasts().length],
        [hint, 0, '2 كيس', 1, 0],
        'S5 زبون القديمة مؤرشف والقفل عليه: رفض party_archived بجملة تقول ما يُفعل، والسلّة باقية',
      );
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
