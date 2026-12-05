// «رتّب القاعات» وجدول الحقل أرتب (0041، كلمة المالك 2026-12-03: «خليلي قابلية الترتيب بالقاعات سهل وحسنلي شكل الواجهة حتى يصير احلى وارتب»؛ عقد
// docs/plans/0041/contract-0041.md «الشاشات» 1 و2). الشاشات الحقيقية (FarmRoutes: جدول الحقل، ونافذة «رتّب القاعات» ونوافذ القاعة من حزمة القاعات الحقيقية)
// بـreact-dom/client الحقيقي على DOM صغير (dom.mjs)، وrepo/hallAdmin الحقيقي (loadSiteHallOrder وsetHallOrder ومحلّلاهما) على core بديل يسجّل كلّ نداء
// ويجيب بعيّنات العقد (fixtures/hall-order-0041.hand.json، وعيّنات القاعدة الحقيقية hall-order-0041.json حين تصل من الجزء D)، وقراءة الحقل بديل.
// P المحلّلان بصرامة والنداءان بمعاملاتهما، ومساعدات الترتيب الصافية؛ F1 القاعات بترتيب الخادم كما تصل (لا ترتيب في الشاشة)؛ F2 «رتّب القاعات» لمن يدير
// الحقل وفيه قاعتان فأكثر؛ F3 سطر الخلاصة؛ F4 صفّ المجموع لحقل فيه قاعتان بفوج فأكثر؛ F5 «اصرف» وحده ظاهراً و«المزيد» (⋯) بأفعاله لكلّ حال وفتحه وإغلاقه
// ولوحة مفاتيحه، ولا ⋯ بلا إدارة؛ A النافذة: القراءة، والسهمان، والسحب، والحفظ بشرط القائمة التي عُرضت، ثمّ إغلاق وقراءة الحقل من جديد؛ C order_changed
// يقرأ الحقل من جديد ويُبقي ترتيبك (المحذوفة تخرج والمضافة في آخره)؛ U النتيجة المجهولة تُعاد بالطلب نفسه والقائمة ثابتة؛ N لم يصل الطلب؛ V بلا «رتّب»
// في جواب الخادم؛ O بلا حزمة القاعات؛ H السابقة والتالية في صفحة القاعة بترتيب الخادم؛ I العيّنات كلّها تمرّ بالمحلّلين.
// كلّ فحص هنا يفشل على 9cf1a4e (قبل 0041: الجدول يرتّب القاعات بأسمائها، ولا «رتّب القاعات» ولا ⋯ ولا خلاصة ولا مجموع) إلّا ما وُسم «ضابط».
// وR مراجعة 0041 (كلّ فحص فيها يفشل على b3cf440 إلّا «ضابط»): R1 السحب يتبع الإصبع بعد سقوط الإمساك وينتهي بالإفلات أينما كان؛ R2 التركيز بعد نافذة من ⋯
// وبعد «احفظ الترتيب»؛ R3 مكان القائمة بقياسها فوق الشريط السفليّ؛ R4 هلاكات الجهاز في الخلاصة والمجموع؛ R6 حشوة القائمة لا تفتح القاعة؛ R7 جملة النافذة
// لـorder_changed بعيّنة القاعدة؛ R8 جدول البيّاض أضيق حشوةً؛ R9 السهمان يُبقيان التركيز في صفّهما.
import 'fake-indexeddb/auto';
import { build } from 'esbuild';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { descendants, Element, fire, installDom, Node as DomNode, settle } from './dom.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const FIXTURES = path.join(ROOT, 'scripts', 'tests', 'fixtures');
const HAND = JSON.parse(readFileSync(path.join(FIXTURES, 'hall-order-0041.hand.json'), 'utf8'));
// عيّنات القاعدة الحقيقية (supabase/tests/hall-order-ledger.test.mjs بـHALL_ORDER_SAMPLES_OUT=1)، والفحص يقرأ أشكالها أينما كانت في الملف. وهي إلزامية
// بعد التكامل: ملفّ غائب يُفشل الفحص لا يتخطّاه بصمت (كعيّنات 0039).
const REAL_PATH = path.join(FIXTURES, 'hall-order-0041.json');
if (!existsSync(REAL_PATH)) throw new Error(`عيّنات القاعدة الحقيقية غائبة: ${REAL_PATH}`); // i18n-ok: رسالة فحص للمطوّر
const REAL = JSON.parse(readFileSync(REAL_PATH, 'utf8'));
const ERRORS = JSON.stringify(path.join(ROOT, 'src', 'lib', 'errors.ts'));
const REAL_FLOCKS = JSON.stringify(path.join(ROOT, 'src', 'lib', 'repo', 'flocks.ts'));
const REAL_HALLS = JSON.stringify(path.join(ROOT, 'src', 'pages', 'halls', 'HallsRoutes.tsx'));
const STUBS = {
  flocks: `export * from ${REAL_FLOCKS}; import { parseOverview as __parseOverview } from ${REAL_FLOCKS};
    export const loadOverviewJson = (...a) => globalThis.__ho.call('loadOverviewJson', a);
    export const loadOverview = async () => __parseOverview(await globalThis.__ho.call('loadOverviewJson', []));`,
  session: 'export const useSession = () => globalThis.__ho.session; export const sessionStore = { get: () => globalThis.__ho?.session ?? { status: "loading" } };',
  Toast: 'export const toast = (spec) => { globalThis.__ho.toasts.push(spec); }; export function Toaster() { return null; }',
  // حزمة القاعات الحقيقية (النوافذ وصفحة القاعة منها)، أو فشل تحميلها كما بلا نت (hallsFail).
  hallsChunk: `export const loadHalls = () => (globalThis.__ho?.hallsFail ? Promise.reject(new Error('offline')) : import(${REAL_HALLS}));`,
};
// repo القاعات الحقيقيّ يبني النداء ويقرأ الجواب؛ core بديل له وحده يسجّل النداء ويجيب.
const CORE = `import { RejectedError, ZeroRowsError } from ${ERRORS};
export const call = (fn, args) => globalThis.__ho.rpc(fn, args);
export const send = async (make) => ({ result: await make(null), wasOnline: true });
export const classifyPostgrest = (error) => new RejectedError(error.code ?? 'x', error.hint ?? null);
export const explained = async (error) => error;
export const updatedRows = (answer) => {
  if (answer.error) throw answer.error;
  const rows = answer.data === null ? [] : Array.isArray(answer.data) ? answer.data : [answer.data];
  if (!rows.length) throw new ZeroRowsError();
  return rows;
};
export const authed = async () => ({ db: null });
export const unknownConstraint = () => '';`;
const plugins = [
  {
    name: 'ho-stubs',
    setup(b) {
      b.onResolve({ filter: /\/lib\/session$|\/lib\/repo\/flocks$|\/Toast$|\/lib\/hallsChunk$/ }, (args) => ({ path: args.path.split('/').at(-1), namespace: 'ho-stub' }));
      b.onLoad({ filter: /.*/, namespace: 'ho-stub' }, (args) => ({ contents: STUBS[args.path], resolveDir: ROOT, loader: 'js' }));
      b.onResolve({ filter: /^\.\/core$/ }, (args) => (/src\/lib\/repo\/(?:flocks|flockEdits|hallSheet|hallDelete|hallAdmin|weighTickets)\.ts$/u.test(args.importer.replace(/\\/g, '/')) ? { path: 'core', namespace: 'ho-core' } : undefined));
      b.onLoad({ filter: /.*/, namespace: 'ho-core' }, () => ({ contents: CORE, resolveDir: ROOT, loader: 'js' }));
    },
  },
];
const OPTIONS = {
  bundle: true,
  write: false,
  format: 'esm',
  platform: 'node',
  target: 'node20',
  jsx: 'automatic',
  logLevel: 'silent',
  loader: { '.css': 'empty' },
  define: { 'import.meta.env.DEV': 'false', __APP_VERSION__: '"test"', 'process.env.NODE_ENV': '"production"' },
};
const load = async (contents) => {
  const result = await build({ ...OPTIONS, stdin: { contents, resolveDir: ROOT, loader: 'tsx' }, plugins });
  return import(`data:text/javascript;base64,${Buffer.from(result.outputFiles[0].text).toString('base64')}`);
};

const body = () => globalThis.document.body;
const all = () => descendants(body());
const byAction = (name, root = body()) => descendants(root).filter((n) => n.getAttribute('data-action') === name);
const withId = (action, id, root = body()) => byAction(action, root).find((n) => n.getAttribute('data-id') === id) ?? null;
const click = async (node, rounds = 40) => {
  if (node) fire(node, 'click', { button: 0 });
  await settle(rounds);
};
const disabled = (node) => Boolean(node) && node.getAttribute('disabled') !== null;
const clone = (value) => JSON.parse(JSON.stringify(value));
/** نداء قد يرمي على الشفرة القديمة (دالّة غير موجودة): نتيجته أو «threw:…»، فيفشل كلّ فحص وحده بدل أن يسقط الملفّ. */
const safe = (fn) => {
  try {
    return fn();
  } catch (error) {
    return `threw:${error?.message ?? error}`;
  }
};
const settled = async (promise) => {
  try {
    return await promise;
  } catch (error) {
    return `threw:${error?.message ?? error}`;
  }
};

/** صفوف جسم جدول الحقل (tbody tr) بأسماء القاعات من رابطها. */
const hallRows = () => all().filter((n) => n.localName === 'tr' && byAction('hall-open', n).length === 1);
const hallOrder = () => hallRows().map((tr) => byAction('hall-open', tr)[0].textContent);
const rowOf = (name) => hallRows().find((tr) => byAction('hall-open', tr)[0].textContent === name) ?? null;
const inRow = (name, action) => {
  const row = rowOf(name);
  return row ? byAction(action, row) : [];
};
const dialogs = () => all().filter((n) => n.getAttribute('role') === 'dialog');
const dialogTitled = (start) => dialogs().find((n) => descendants(n).some((c) => c.localName === 'h2' && c.textContent.startsWith(start))) ?? null;
const arrangeDialog = () => dialogTitled('رتّب قاعات');
const names = () => byAction('hall-arrange-name').map((n) => n.textContent);
const menu = () => byAction('row-menu')[0] ?? null;
const menuItems = () => (menu() ? descendants(menu()).filter((n) => n.getAttribute('role') === 'menuitem').map((n) => n.textContent) : null);
const tfootCells = (table) => {
  const foot = descendants(table).find((n) => n.localName === 'tfoot');
  return foot ? descendants(foot).filter((n) => n.localName === 'td' || n.localName === 'th').map((n) => n.textContent) : null;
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

export default async function (t) {
  const I = HAND.ids;
  // ── P: المحلّلان والنداءان ومساعدات الترتيب ───────────────────────────────────────────────────────────────────────
  let p = {};
  try {
    p = await load(
      [
        "export * from './src/lib/repo/hallAdmin.ts';",
        "export { FlockShapeError } from './src/lib/repo/flocks.ts';",
        "export { moveItem, indexAt, reconcile, sameOrder } from './src/domain/arrange.ts';",
        "export { RejectedError } from './src/lib/errors.ts';",
      ].join('\n'),
    );
  } catch (error) {
    t.ok(false, `P حزمة المحلّلين لا تُبنى: ${String(error?.message ?? error).split('\n')[0]}`);
  }
  const shape = (fn) => {
    try {
      fn();
      return 'ok';
    } catch (error) {
      return p.FlockShapeError && error instanceof p.FlockShapeError ? error.message : `threw:${error?.message ?? error}`;
    }
  };
  t.ok(REAL !== null || !existsSync(REAL_PATH), `I ضابط: عيّنات القاعدة الحقيقية ${REAL ? 'موجودة' : 'لم تصل بعد'} (${path.basename(REAL_PATH)})`);
  {
    const order = HAND.site_hall_order;
    t.same(
      safe(() => p.parseSiteHallOrder(order, I.site)),
      { siteId: I.site, siteName: 'حقل لحم', canArrange: true, halls: order.halls.map((hall) => ({ id: hall.id, name: hall.name })) },
      'P site_hall_order: الحقل واسمه و«رتّب» والقاعات بترتيب الخادم كما هي',
    );
    const halls = (list) => ({ ...clone(order), halls: list });
    t.same(
      [
        shape(() => p.parseSiteHallOrder(order, I.site_layers)),
        shape(() => p.parseSiteHallOrder({ ...clone(order), can_arrange: 'yes' }, I.site)),
        shape(() => p.parseSiteHallOrder({ ...clone(order), site_name: '' }, I.site)),
        shape(() => p.parseSiteHallOrder({ ...clone(order), halls: null }, I.site)),
        shape(() => p.parseSiteHallOrder(halls([order.halls[0], order.halls[0]]), I.site)),
        shape(() => p.parseSiteHallOrder(halls([{ id: I.h1 }]), I.site)),
        shape(() => p.parseSiteHallOrder([order], I.site)),
        shape(() => p.parseSiteHallOrder(halls([]), I.site)),
      ],
      ['flock_shape:site_id', 'flock_shape:can_arrange', 'flock_shape:site_name', 'flock_shape:halls', 'flock_shape:id', 'flock_shape:name', 'flock_shape:site_hall_order', 'ok'],
      'P الصرامة: حقل غير المطلوب، و«رتّب» غير منطقيّ، واسم فارغ، وقاعات ليست قائمة، وقاعة مكرّرة أو بلا اسم، وجواب ليس كائناً؛ والقائمة الفارغة مقبولة',
    );
    t.same(safe(() => p.parseHallOrderResult(HAND.set_hall_order, I.site)), { count: 6, version: 2 }, 'P set_hall_order: العدد والنسخة');
    t.same(
      [
        shape(() => p.parseHallOrderResult(HAND.set_hall_order, I.site_layers)),
        shape(() => p.parseHallOrderResult({ ...HAND.set_hall_order, version: 0 }, I.site)),
        shape(() => p.parseHallOrderResult({ ...HAND.set_hall_order, count: -1 }, I.site)),
        shape(() => p.parseHallOrderResult({ ...HAND.set_hall_order, count: '6' }, I.site)),
      ],
      ['flock_shape:site_id', 'flock_shape:version', 'flock_shape:count', 'flock_shape:count'],
      'P صرامة جواب الحفظ: الحقل المطلوب، والنسخة ≥ 1، والعدد صحيح غير سالب',
    );
    const calls = [];
    globalThis.__ho = {
      rpc(fn, args) {
        calls.push([fn, args]);
        if (fn === 'set_hall_order' && args.p_halls.length === 0) return Promise.reject(new p.RejectedError('halls_required', 'رتّب كلّ القاعات.'));
        return Promise.resolve(fn === 'site_hall_order' ? clone(HAND.site_hall_order) : clone(HAND.set_hall_order));
      },
    };
    const ids = order.halls.map((hall) => hall.id);
    const loaded = await settled(Promise.resolve().then(() => p.loadSiteHallOrder(I.site)));
    const saved = await settled(Promise.resolve().then(() => p.setHallOrder(I.site, [...ids].reverse(), ids)));
    const refused = await settled(Promise.resolve().then(() => p.setHallOrder(I.site, [], ids)));
    t.same(
      [calls.slice(0, 2), loaded?.halls?.length, saved],
      [
        [
          ['site_hall_order', { p_site: I.site }],
          ['set_hall_order', { p_site: I.site, p_halls: [...ids].reverse(), p_expected: ids }],
        ],
        6,
        { count: 6, version: 2 },
      ],
      'P النداءان: site_hall_order بالحقل، وset_hall_order بالحقل والترتيب كاملاً والقائمة التي عُرضت',
    );
    t.eq(typeof refused === 'string' ? refused : 'resolved', 'threw:halls_required', 'P الرفض RejectedError برمزه كما يرسله الخادم');
    delete globalThis.__ho;
    t.same(
      [safe(() => p.moveItem(['a', 'b', 'c', 'd'], 3, 0)), safe(() => p.moveItem(['a', 'b'], 0, 5)), safe(() => p.indexAt([{ top: 0, bottom: 40 }, { top: 44, bottom: 84 }], 70)), safe(() => p.reconcile(['c', 'a', 'x'], ['a', 'b', 'c'])), safe(() => [p.sameOrder(['a', 'b'], ['a', 'b']), p.sameOrder(['a', 'b'], ['b', 'a'])])],
      [['d', 'a', 'b', 'c'], ['a', 'b'], 1, ['c', 'a', 'b'], [true, false]],
      'P مساعدات الترتيب في domain/arrange: النقل والزحزحة، وما خارج القائمة لا يغيّر شيئاً، ومكان الإصبع، وترتيبك على قراءة جديدة',
    );
  }

  // ── I: كلّ عيّنة بأشكال العقد (اليدوية والحقيقية حين تصل) تمرّ بالمحلّلين ─────────────────────────────────────────────
  {
    const samples = [HAND, ...(REAL ? [REAL] : [])];
    const orders = samples.flatMap((root) => shapes(root, ['site_id', 'site_name', 'can_arrange', 'halls']));
    const results = samples.flatMap((root) => shapes(root, ['site_id', 'count', 'version']));
    t.same(
      [orders.filter((one) => typeof safe(() => p.parseSiteHallOrder(one, one.site_id)) === 'string').length, results.filter((one) => typeof safe(() => p.parseHallOrderResult(one, one.site_id)) === 'string').length],
      [0, 0],
      `I العيّنات (${orders.length} لقاعات الحقل و${results.length} للحفظ${REAL ? '، ومعها عيّنات القاعدة الحقيقية' : ''}) تمرّ بالمحلّلين بلا خطأ شكل`,
    );
    t.ok(orders.length >= 3 && results.length >= 1, 'I ضابط: العيّنات وُجدت بأشكالها');
  }

  const restore = installDom();
  let root = null;
  try {
    const m = await load(
      [
        "export { createElement as h } from 'react';",
        "export { createRoot } from 'react-dom/client';",
        "export { flushSync } from 'react-dom';",
        "export { MemoryRouter, Routes, Route, useLocation } from 'react-router-dom';",
        "export { default as FarmRoutes } from './src/pages/farm/FarmRoutes.tsx';",
        "export { onlineStore } from './src/lib/online.ts';",
        "export { parseOverview } from './src/lib/repo/flocks.ts';",
        "export { RejectedError, NetworkError, UnknownOutcomeError } from './src/lib/errors.ts';",
        "export { openOutbox, saveRound } from './src/lib/outbox/index.ts';",
      ].join('\n'),
    );
    m.onlineStore.set(true);
    const OVERVIEW = HAND.flocks_overview;
    const SERVER_ORDER = OVERVIEW.sites[0].halls.map((hall) => hall.name);
    const ws = (role) => ({
      userId: 'u-1', orgId: 'org-1', orgName: 'مزرعة', memberId: 'mm-1', displayName: 'علي', phone: null, role, scopes: [], divisions: ['broiler', 'layer'],
      canSeeCost: true, canSeeAccounts: true, canSeeSales: true, invites: [], subscription: 'active', confirmedAt: 1,
    });
    const fresh = (handlers, rpc = {}) => {
      const calls = [];
      globalThis.__ho = {
        session: { status: 'ready', workspace: ws('manager'), offline: false },
        toasts: [],
        call(name, args) {
          calls.push([name, args]);
          const handler = handlers[name];
          if (!handler) return new Promise(() => {});
          try {
            return Promise.resolve(handler(...args));
          } catch (error) {
            return Promise.reject(error);
          }
        },
        rpc(fn, args) {
          calls.push([`rpc:${fn}`, args]);
          const handler = rpc[fn];
          if (!handler) return new Promise(() => {});
          try {
            return Promise.resolve(handler(args, calls.filter(([n]) => n === `rpc:${fn}`).length));
          } catch (error) {
            return Promise.reject(error);
          }
        },
      };
      return calls;
    };
    const named = (calls, name) => calls.filter(([n]) => n === name).map(([, args]) => args);
    const reads = (calls) => named(calls, 'loadOverviewJson').length;
    let where = '';
    function Where() {
      const location = m.useLocation();
      where = `${location.pathname}${location.search}`;
      return null;
    }
    const mount = async (url = '/broiler') => {
      const container = globalThis.document.createElement('div');
      body().appendChild(container);
      root = m.createRoot(container);
      m.flushSync(() =>
        root.render(
          m.h(
            m.MemoryRouter,
            { initialEntries: [url] },
            m.h(Where),
            m.h(m.Routes, null, m.h(m.Route, { path: '/broiler/*', element: m.h(m.FarmRoutes, { kind: 'broiler' }) }), m.h(m.Route, { path: '/layers/*', element: m.h(m.FarmRoutes, { kind: 'layer' }) })),
          ),
        ),
      );
      await settle(60);
    };
    const step = async (label, fn) => {
      try {
        await fn();
      } catch (error) {
        t.ok(false, `${label}: رمى ${error?.stack ?? error}`);
      }
      if (root) {
        m.flushSync(() => root.unmount());
        body().textContent = '';
        await settle();
        root = null;
      }
      delete globalThis.__ho;
    };
    const toasts = () => globalThis.__ho.toasts.map((spec) => [spec.tone, spec.title]);
    const overview = (edit = (json) => json) => edit(clone(OVERVIEW));
    const reject = (sample) => Promise.reject(new m.RejectedError(sample.code, sample.hint));
    const ORDER = HAND.site_hall_order.halls.map((hall) => hall.id);
    const openMenu = async (name) => {
      await click(inRow(name, 'row-more')[0]);
    };

    // ── F1: القاعات بترتيب الخادم كما تصل ──────────────────────────────────────────────────────────────────────────
    await step('F1', async () => {
      const calls = fresh({ loadOverviewJson: () => overview() });
      await mount();
      t.same(SERVER_ORDER, ['قاعه سيد صفاء', 'قاعة 7', 'قاعه 1', 'قاعه 4', 'قاعه 5', 'قاعه 6'], 'F1 ضابط: ترتيب الخادم في العيّنة ليس ترتيب الأسماء (رتّبه المستخدم)');
      t.same(hallOrder(), SERVER_ORDER, 'F1 جدول الحقل بترتيب الخادم كما يصل: لا ترتيب بالأسماء في الشاشة («قاعة 7» بالتاء لا تقفز أوّلاً، و«سيد صفاء» أوّلاً كما رُتّبت)');
      t.eq(reads(calls), 1, 'F1 ضابط: قراءة الحقل مرّة');
    });

    // ── F2: «رتّب القاعات» لمن يدير الحقل وفيه قاعتان فأكثر ────────────────────────────────────────────────────────────
    await step('F2', async () => {
      fresh({ loadOverviewJson: () => overview() });
      await mount();
      const site = byAction('farm-site')[0];
      t.same(
        [byAction('hall-arrange', site).map((n) => n.textContent), byAction('hall-add', site).map((n) => n.textContent)],
        [['رتّب القاعات'], ['أضف قاعة']],
        'F2 «رتّب القاعات» بجانب «أضف قاعة» في رأس الحقل',
      );
    });
    await step('F2 قاعة واحدة', async () => {
      fresh({ loadOverviewJson: () => overview() });
      await mount('/layers');
      t.same([byAction('hall-arrange').length, byAction('hall-add').length, hallOrder()], [0, 1, ['قاعة البيض']], 'F2 حقل فيه قاعة واحدة: «أضف قاعة» وحده، بلا «رتّب القاعات»');
    });
    await step('F2 بلا إدارة', async () => {
      fresh({ loadOverviewJson: () => overview((json) => ({ ...json, sites: json.sites.map((site) => ({ ...site, can_manage: false })) })) });
      await mount();
      t.same([hallOrder().length, byAction('hall-arrange').length, byAction('hall-add').length], [6, 0, 0], 'F2 الخادم أجاب can_manage=false: لا «رتّب القاعات» ولا «أضف قاعة»');
    });

    // ── F3: سطر الخلاصة ──────────────────────────────────────────────────────────────────────────────────────────────
    await step('F3', async () => {
      fresh({ loadOverviewJson: () => overview() });
      await mount();
      const summary = byAction('farm-site-summary')[0];
      t.same(
        summary ? summary.children.map((n) => n.textContent) : null,
        ['القاعات بفوج: 5 من 6', 'الحيّ: 98,185', 'نافق اليوم: 35', 'الجولة: سُجّلت 2 من 4'],
        'F3 سطر الخلاصة: القاعات بفوج (قائم أو قيد التجهيز) من كلّ القاعات، والحيّ، ونافق اليوم، والجولة سُجّلت من الأفواج القائمة',
      );
    });
    await step('F3 بلا نافق', async () => {
      fresh({ loadOverviewJson: () => overview((json) => { for (const hall of json.sites[0].halls) if (hall.flock) hall.flock.today = null; return json; }) });
      await mount();
      t.same(byAction('farm-site-summary')[0]?.children.map((n) => n.textContent) ?? null, ['القاعات بفوج: 5 من 6', 'الحيّ: 98,185', 'نافق اليوم: لم يُسجَّل', 'الجولة: سُجّلت 0 من 4'], 'F3 لم يُسجَّل نافق اليوم لأيّ قاعة: «لم يُسجَّل» لا صفر');
    });

    // ── F4: صفّ المجموع ─────────────────────────────────────────────────────────────────────────────────────────────
    await step('F4', async () => {
      fresh({ loadOverviewJson: () => overview() });
      await mount();
      const table = descendants(byAction('farm-site')[0]).find((n) => n.localName === 'table');
      const heads = descendants(table).filter((n) => n.localName === 'th' && n.getAttribute('scope') === 'col').map((n) => n.textContent);
      t.same(heads, ['القاعة', 'جولة اليوم', 'العمر (يوم)', 'الحيّ', 'نافق اليوم', 'الهلاكات', 'النفوق', 'معامل التحويل', 'العلف (كغم)', 'الإجراءات'], 'F4 ضابط: أعمدة اللحم كلّها كما كانت');
      t.same(tfootCells(table), ['المجموع', '98,185', '35', '2,565', '', '', '116,870.5', ''], 'F4 صفّ المجموع: الحيّ ونافق اليوم والهلاكات والعلف (بمراتب العمود)، و«المجموع» مكان القاعة والجولة والعمر');
      const head = (key) => descendants(table).find((n) => n.localName === 'th' && n.textContent === key);
      t.same(
        [head('معامل التحويل')?.getAttribute('class')?.includes('whitespace-nowrap'), head('القاعة')?.getAttribute('class')?.includes('whitespace-nowrap')],
        [false, true],
        'F4 رأس العمود الرقميّ يلتفّ («معامل» فوق «التحويل») فلا يتمرّر الجدول أفقيّاً على الحاسوب المحمول، ورأس القاعة سطر واحد',
      );
    });
    await step('F4 فوج واحد', async () => {
      fresh({ loadOverviewJson: () => overview((json) => { json.sites[0].halls = json.sites[0].halls.slice(0, 2); return json; }) });
      await mount();
      const table = descendants(byAction('farm-site')[0]).find((n) => n.localName === 'table');
      t.same([hallOrder().length, tfootCells(table)], [2, null], 'F4 حقل فيه قاعة واحدة بفوج: لا صفّ مجموع');
    });

    // ── F5: «اصرف» وحده ظاهراً، والباقي في «المزيد» ─────────────────────────────────────────────────────────────────────
    await step('F5', async () => {
      fresh({ loadOverviewJson: () => overview() });
      await mount();
      t.same(
        SERVER_ORDER.map((name) => [inRow(name, 'hall-issue').map((n) => n.textContent).join('|'), inRow(name, 'row-more').length]),
        [['', 1], ['اصرف', 1], ['اصرف', 1], ['اصرف', 1], ['', 1], ['اصرف', 1]],
        'F5 «اصرف» زرّاً ظاهراً للفوج القائم وحده، و⋯ واحد في كلّ صفّ',
      );
      t.same(
        [byAction('flock-edit').length, byAction('hall-edit').length, byAction('hall-delete').length, byAction('flock-open').length],
        [0, 0, 0, 0],
        'F5 «عدّل الفوج» و«عدّل القاعة» و«احذف» و«افتح فوجاً» ليست أزراراً ظاهرة في الصفوف',
      );
      t.eq(hrefOf(inRow('قاعه 4', 'hall-issue')[0]), `/halls/give/${I.f4}?back=%2Fbroiler`, 'F5 «اصرف» إلى صفحة الإضافة لفوج القاعة برجوع إلى الحقل');
      const more = inRow('قاعه 4', 'row-more')[0];
      t.same([more?.getAttribute('aria-haspopup'), more?.getAttribute('aria-expanded'), more?.getAttribute('aria-label')], ['menu', 'false', 'المزيد: «قاعه 4»'], 'F5 ⋯ زرّ قائمة باسم القاعة');
      await openMenu('قاعه 4');
      t.same([menuItems(), more?.getAttribute('aria-expanded'), where], [['عدّل الفوج', 'عدّل القاعة', 'احذف القاعة'], 'true', '/broiler'], 'F5 ⋯ لفوج قائم: «عدّل الفوج» و«عدّل القاعة» و«احذف القاعة»، والصفّ لا يفتح القاعة');
      t.ok((byAction('hall-delete')[0]?.getAttribute('class') ?? '').includes('text-danger-700'), 'F5 «احذف القاعة» بلون الخطر');
      t.eq(globalThis.document.activeElement?.textContent ?? null, 'عدّل الفوج', 'F5 التركيز على أوّل بند حين تُفتح');
      fire(globalThis.document, 'keydown', { key: 'ArrowDown' });
      await settle();
      t.eq(globalThis.document.activeElement?.textContent ?? null, 'عدّل القاعة', 'F5 السهم إلى الأسفل ينقل إلى البند التالي');
      fire(globalThis.document, 'keydown', { key: 'End' });
      await settle();
      t.eq(globalThis.document.activeElement?.textContent ?? null, 'احذف القاعة', 'F5 End إلى آخر بند');
      fire(globalThis.document, 'keydown', { key: 'ArrowDown' });
      await settle();
      t.eq(globalThis.document.activeElement?.textContent ?? null, 'عدّل الفوج', 'F5 بعد آخر بند يعود إلى أوّلها');
      fire(globalThis.document, 'keydown', { key: 'Escape' });
      await settle();
      t.same([menu(), globalThis.document.activeElement === more], [null, true], 'F5 Esc يغلق القائمة ويعيد التركيز إلى ⋯');
      await openMenu('قاعه سيد صفاء');
      t.same(menuItems(), ['افتح فوجاً', 'عدّل القاعة', 'احذف القاعة'], 'F5 ⋯ لقاعة فارغة: «افتح فوجاً» أوّلاً');
      fire(byAction('farm-site-summary')[0], 'pointerdown');
      await settle();
      t.eq(menu(), null, 'F5 النقر خارج القائمة يغلقها');
      await openMenu('قاعه 5');
      t.same(menuItems(), ['عدّل القاعة', 'احذف القاعة'], 'F5 ⋯ لفوج قيد التجهيز: «عدّل القاعة» و«احذف القاعة»');
      // في المتصفّح تسبق النقرةَ pointerdown على ⋯ الصفّ الآخر، خارج القائمة المفتوحة.
      fire(inRow('قاعه 6', 'row-more')[0], 'pointerdown');
      await openMenu('قاعه 6');
      t.same(menuItems(), ['عدّل الفوج', 'عدّل القاعة', 'احذف القاعة'], 'F5 فتح ⋯ صفّ آخر يغلق الأولى (قائمة واحدة)');
      t.eq(byAction('row-menu').length, 1, 'F5 قائمة واحدة مفتوحة');
    });
    await step('F5 الأفعال', async () => {
      fresh({ loadOverviewJson: () => overview() }, { delete_hall_preview: () => new Promise(() => {}) });
      await mount();
      const via = async (hall, action) => {
        await openMenu(hall);
        await click(byAction(action, menu() ?? body())[0]);
        await settle(40);
      };
      await via('قاعه 4', 'flock-edit');
      t.ok(dialogTitled('تعديل فوج «قاعه 4»') !== null, 'F5 «عدّل الفوج» يفتح نافذة الفوج لهذه القاعة');
      t.eq(menu(), null, 'F5 والقائمة تُغلق باختيار بند');
      fire(globalThis.document, 'keydown', { key: 'Escape' });
      await settle(40);
      await via('قاعه 4', 'hall-edit');
      t.ok(dialogs().some((n) => n.textContent.includes('قاعه 4')), 'F5 «عدّل القاعة» يفتح نافذة القاعة');
      fire(globalThis.document, 'keydown', { key: 'Escape' });
      await settle(40);
      await via('قاعه 4', 'hall-delete');
      t.ok(dialogTitled('حذف القاعة «قاعه 4»؟') !== null, 'F5 «احذف القاعة» يفتح نافذة الحذف');
      fire(globalThis.document, 'keydown', { key: 'Escape' });
      await settle(40);
      await via('قاعه سيد صفاء', 'flock-open');
      t.ok(dialogs().some((n) => n.textContent.includes('قاعه سيد صفاء')), 'F5 «افتح فوجاً» يفتح نافذة الفوج الجديد لهذه القاعة');
    });
    await step('F5 بلا إدارة', async () => {
      fresh({ loadOverviewJson: () => overview((json) => ({ ...json, sites: json.sites.map((site) => ({ ...site, can_manage: false })) })) });
      await mount();
      t.same([byAction('row-more').length, byAction('hall-issue').length], [0, 4], 'F5 بلا إدارة: لا ⋯، و«اصرف» لكلّ فوج قائم');
    });

    // ── A: النافذة ──────────────────────────────────────────────────────────────────────────────────────────────────
    const openArrange = async () => {
      await click(byAction('hall-arrange')[0]);
      await settle(40);
    };
    await step('A', async () => {
      let answer = () => {};
      const calls = fresh(
        { loadOverviewJson: () => overview() },
        {
          site_hall_order: () => clone(HAND.site_hall_order),
          set_hall_order: () =>
            new Promise((resolve) => {
              answer = () => resolve(clone(HAND.set_hall_order));
            }),
        },
      );
      await mount();
      await openArrange();
      t.same([arrangeDialog() !== null, named(calls, 'rpc:site_hall_order'), names()], [true, [{ p_site: I.site }], ['قاعه 1', 'قاعه 4', 'قاعه 5', 'قاعه 6', 'قاعة 7', 'قاعه سيد صفاء']], 'A «رتّب القاعات» تقرأ قاعات الحقل كلّها بترتيبها');
      t.ok(disabled(byAction('hall-arrange-save')[0]), 'A «احفظ الترتيب» معطّل قبل أيّ تغيير');
      t.same([disabled(withId('hall-arrange-up', I.h1)), disabled(withId('hall-arrange-down', I.hs))], [true, true], 'A لا «قدّم» للأولى ولا «أخّر» للأخيرة');
      await click(withId('hall-arrange-up', I.hs));
      t.same(names(), ['قاعه 1', 'قاعه 4', 'قاعه 5', 'قاعه 6', 'قاعه سيد صفاء', 'قاعة 7'], 'A «قدّم» يرفع القاعة مكاناً');
      await click(withId('hall-arrange-down', I.h1));
      t.same(names(), ['قاعه 4', 'قاعه 1', 'قاعه 5', 'قاعه 6', 'قاعه سيد صفاء', 'قاعة 7'], 'A «أخّر» ينزلها مكاناً');
      // السحب: كلّ صفّ بارتفاع 56 وفراغ 4، ومكانه من موضعه في القائمة الآن (كما يحسبه المتصفّح).
      for (const row of byAction('hall-arrange-row')) {
        row.getBoundingClientRect = () => {
          const index = row.parentNode.children.indexOf(row);
          return { top: index * 60, bottom: index * 60 + 56 };
        };
      }
      const handle = withId('hall-arrange-row', I.h7)?.children.find((n) => n.getAttribute('data-action') === 'hall-arrange-handle');
      fire(handle, 'pointerdown', { pointerId: 1, clientY: 330 });
      await settle();
      t.ok((withId('hall-arrange-row', I.h7)?.getAttribute('class') ?? '').includes('shadow-soft'), 'A القاعة الممسوكة مميَّزة');
      fire(handle, 'pointermove', { pointerId: 1, clientY: 70 });
      fire(handle, 'pointermove', { pointerId: 1, clientY: 10 });
      await settle();
      fire(handle, 'pointerup', { pointerId: 1, clientY: 10 });
      await settle();
      const mine = ['قاعة 7', 'قاعه 4', 'قاعه 1', 'قاعه 5', 'قاعه 6', 'قاعه سيد صفاء'];
      t.same(names(), mine, 'A سحب «قاعة 7» إلى الأعلى بحركتين قبل الرسم: أوّلاً وما بينهما يتزحزح');
      await click(byAction('hall-arrange-save')[0]);
      const byName = new Map(HAND.site_hall_order.halls.map((hall) => [hall.name, hall.id]));
      t.same(named(calls, 'rpc:set_hall_order'), [{ p_site: I.site, p_halls: mine.map((name) => byName.get(name)), p_expected: ORDER }], 'A الترتيب كاملاً بشرط القائمة التي عُرضت');
      t.same([byAction('hall-arrange-save')[0]?.getAttribute('aria-busy'), disabled(withId('hall-arrange-up', I.h4))], ['true', true], 'A مشغول أثناء الحفظ والقائمة ثابتة');
      answer();
      await settle(60);
      t.same(
        [arrangeDialog(), toasts(), reads(calls)],
        [null, [['success', 'حُفظ ترتيب قاعات «حقل لحم»: بهذا الترتيب تظهر في جدول الحقل والجولة وصفحة القاعة والتقرير اليوميّ.']], 2],
        'A تُغلق وتقول ما حُفظ، وتُقرأ الصفحة من جديد',
      );
    });

    // ── C: order_changed ───────────────────────────────────────────────────────────────────────────────────────────
    await step('C', async () => {
      const calls = fresh(
        { loadOverviewJson: () => overview() },
        {
          site_hall_order: (_args, n) => clone(n === 1 ? HAND.site_hall_order : HAND.site_hall_order_changed),
          set_hall_order: (_args, n) => (n === 1 ? reject(HAND.order_changed) : clone(HAND.set_hall_order)),
        },
      );
      await mount();
      await openArrange();
      await click(withId('hall-arrange-up', I.hs));
      await click(withId('hall-arrange-up', I.hs));
      t.same(names(), ['قاعه 1', 'قاعه 4', 'قاعه 5', 'قاعه سيد صفاء', 'قاعه 6', 'قاعة 7'], 'C ضابط: ترتيبي قبل الحفظ');
      await click(byAction('hall-arrange-save')[0]);
      t.same(
        [arrangeDialog() !== null, byAction('hall-arrange-problem')[0]?.textContent ?? null, named(calls, 'rpc:site_hall_order').length],
        [true, 'تغيّرت قاعات الحقل من جهاز آخر: قُرئت من جديد وبقي ترتيبك، فراجعه ثمّ احفظ.', 2],
        'C order_changed بجملة النافذة (قُرئ الحقل وبقي ترتيبك؛ لا «حدّث الشاشة» من تلميح الخادم، مراجعة 0041)، والحقل يُقرأ من جديد والنافذة باقية',
      );
      t.same(names(), ['قاعه 1', 'قاعه 4', 'قاعه سيد صفاء', 'قاعه 6', 'قاعة 7', 'قاعه 9'], 'C ترتيبك باقٍ لما بقي، والمحذوفة («قاعه 5») خرجت، والمضافة («قاعه 9») في آخره');
      t.ok(!disabled(byAction('hall-arrange-save')[0]), 'C «احفظ الترتيب» متاح على القراءة الجديدة');
      await click(byAction('hall-arrange-save')[0]);
      const changedIds = HAND.site_hall_order_changed.halls.map((hall) => hall.id);
      t.same(
        named(calls, 'rpc:set_hall_order')[1],
        { p_site: I.site, p_halls: [I.h1, I.h4, I.hs, I.h6, I.h7, I.added], p_expected: changedIds },
        'C الحفظ الثاني بشرط القائمة التي قُرئت من جديد',
      );
      t.same([arrangeDialog(), reads(calls)], [null, 2], 'C ثمّ تُغلق وتُقرأ الصفحة');
    });
    await step('C قراءة فاشلة', async () => {
      const calls = fresh(
        { loadOverviewJson: () => overview() },
        {
          site_hall_order: (_args, n) => (n === 2 ? Promise.reject(new m.NetworkError()) : clone(n === 1 ? HAND.site_hall_order : HAND.site_hall_order_changed)),
          set_hall_order: () => reject(HAND.order_changed),
        },
      );
      await mount();
      await openArrange();
      await click(withId('hall-arrange-up', I.hs));
      await click(byAction('hall-arrange-save')[0]);
      const dialog = arrangeDialog() ?? body();
      t.same(
        [byAction('retry', dialog).length, disabled(byAction('hall-arrange-save')[0]), names().length],
        [1, true, 6],
        'C فشل القراءة بعد order_changed يُقال بـ«أعد المحاولة»، والحفظ معطّل على القائمة القديمة (يُرفض ثانية)، وترتيبك باقٍ',
      );
      await click(byAction('retry', dialog)[0]);
      t.same([named(calls, 'rpc:site_hall_order').length, byAction('retry', arrangeDialog() ?? body()).length, disabled(byAction('hall-arrange-save')[0])], [3, 0, false], 'C «أعد المحاولة» تقرأ القاعات، فيعود الحفظ');
    });
    await step('C مكرّرة', async () => {
      const calls = fresh({ loadOverviewJson: () => overview() }, { site_hall_order: () => clone(HAND.site_hall_order), set_hall_order: () => reject(HAND.duplicate_hall) });
      await mount();
      await openArrange();
      await click(withId('hall-arrange-up', I.hs));
      await click(byAction('hall-arrange-save')[0]);
      t.same([byAction('hall-arrange-problem')[0]?.textContent ?? null, named(calls, 'rpc:site_hall_order').length], ['تغيّرت قاعات الحقل من جهاز آخر: قُرئت من جديد وبقي ترتيبك، فراجعه ثمّ احفظ.', 2], 'C duplicate_hall يُقرأ الحقل من جديد كذلك، بجملة النافذة');
    });

    // ── U: النتيجة المجهولة ─────────────────────────────────────────────────────────────────────────────────────────
    await step('U', async () => {
      const calls = fresh(
        { loadOverviewJson: () => overview() },
        {
          site_hall_order: () => clone(HAND.site_hall_order),
          set_hall_order: (_args, n) => {
            if (n === 1) throw new m.UnknownOutcomeError();
            if (n === 2) throw new m.NetworkError();
            return clone(HAND.set_hall_order);
          },
        },
      );
      await mount();
      await openArrange();
      await click(withId('hall-arrange-down', I.h1));
      await click(byAction('hall-arrange-save')[0]);
      const retry = () => byAction('hall-arrange-retry')[0] ?? null;
      t.same(
        [retry()?.textContent ?? null, byAction('hall-arrange-problem')[0]?.textContent ?? null, disabled(withId('hall-arrange-up', I.h5)), byAction('hall-arrange-handle').every(disabled), named(calls, 'rpc:site_hall_order').length],
        ['أعد المحاولة', 'لا نعرف إن حُفظ الترتيب: أعد المحاولة، ولن يتغيّر شيء غير ترتيب القاعات.', true, true, 1],
        'U جواب ضاع: «أعد المحاولة» وجملتها، والقائمة ثابتة (لا سهم ولا سحب)، بلا قراءة جديدة',
      );
      await click(retry());
      t.same(
        [retry()?.textContent ?? null, byAction('hall-arrange-problem')[0]?.textContent ?? null],
        ['أعد المحاولة', 'لم تكتمل هذه المحاولة، فنتيجة الحفظ الأوّل ما زالت لا تُعرف. أعد المحاولة بعد قليل.'],
        'U إعادة لم تصل لا تمحو «لا تُعرف»: الأولى ربّما حُفظت',
      );
      await click(retry());
      const [first, second, third] = named(calls, 'rpc:set_hall_order');
      t.same([second, third], [first, first], 'U الإعادة بالطلب نفسه حرفاً (الترتيب والقائمة التي عُرضت)');
      t.same([arrangeDialog(), reads(calls)], [null, 2], 'U ثمّ تُحفظ وتُغلق وتُقرأ الصفحة');
    });
    await step('U إغلاق', async () => {
      const calls = fresh(
        { loadOverviewJson: () => overview() },
        {
          site_hall_order: () => clone(HAND.site_hall_order),
          set_hall_order: () => {
            throw new m.UnknownOutcomeError();
          },
        },
      );
      await mount();
      await openArrange();
      await click(withId('hall-arrange-down', I.h1));
      await click(byAction('hall-arrange-save')[0]);
      await click(byAction('hall-arrange-cancel')[0]);
      t.same([arrangeDialog(), reads(calls)], [null, 2], 'U إغلاق النافذة والنتيجة لا تُعرف: الصفحة تُقرأ من جديد (ربّما حُفظ)');
    });
    await step('N', async () => {
      const calls = fresh(
        { loadOverviewJson: () => overview() },
        {
          site_hall_order: () => clone(HAND.site_hall_order),
          set_hall_order: (_args, n) => {
            if (n === 1) throw new m.NetworkError();
            return clone(HAND.set_hall_order);
          },
        },
      );
      await mount();
      await openArrange();
      await click(withId('hall-arrange-down', I.h1));
      await click(byAction('hall-arrange-save')[0]);
      t.same(
        [byAction('hall-arrange-retry').length, byAction('hall-arrange-save')[0]?.textContent ?? null, (byAction('hall-arrange-problem')[0]?.textContent ?? '').includes('تعذّر الوصول إلى الخادم'), disabled(withId('hall-arrange-up', I.h5))],
        [0, 'احفظ الترتيب', true, false],
        'N لم يصل الطلب: جملته، و«احفظ الترتيب» باقٍ وترتيبك قابل للتعديل',
      );
      await click(byAction('hall-arrange-save')[0]);
      t.same([named(calls, 'rpc:set_hall_order').length, arrangeDialog()], [2, null], 'N المحاولة الثانية تحفظ وتُغلق');
    });

    // ── V وO: بلا «رتّب» في جواب الخادم، وبلا حزمة القاعات ──────────────────────────────────────────────────────────────
    await step('V', async () => {
      fresh({ loadOverviewJson: () => overview() }, { site_hall_order: () => clone(HAND.site_hall_order_viewer) });
      await mount();
      await openArrange();
      t.same(
        [byAction('hall-arrange-save').length, (arrangeDialog()?.textContent ?? '').includes('ترتيب القاعات لمن يدير الحقل.'), byAction('hall-arrange-up').every(disabled), names()],
        [0, true, true, ['قاعه 1', 'قاعه 4']],
        'V الخادم أجاب can_arrange=false: القاعات تُعرض بلا حفظ ولا تحريك، وجملة تقول السبب',
      );
    });
    await step('O', async () => {
      fresh({ loadOverviewJson: () => overview() });
      globalThis.__ho.hallsFail = true;
      await mount();
      await openArrange();
      t.same([byAction('dialog-offline').length, arrangeDialog()], [1, null], 'O بلا حزمة القاعات (بلا نت): نافذة تقول إنّها تحتاج اتصالاً');
    });

    // ── H: السابقة والتالية في صفحة القاعة بترتيب الخادم ───────────────────────────────────────────────────────────────
    await step('H', async () => {
      fresh({ loadOverviewJson: () => overview() });
      await mount(`/broiler/hall/${I.hs}`);
      await settle(60);
      const nav = (name) => [byAction(name)[0]?.textContent ?? null, byAction(name)[0]?.getAttribute('href') ?? null];
      t.ok(all().some((n) => n.localName === 'h1' && n.textContent === 'قاعه سيد صفاء'), 'H ضابط: صفحة القاعة الأولى في ترتيب الخادم');
      t.same([byAction('hall-prev').length, nav('hall-next')], [0, ['قاعة 7', `/broiler/hall/${I.h7}`]], 'H القاعة الأولى في ترتيب الخادم: لا سابقة، والتالية «قاعة 7» كما في جدول الحقل');
    });
    await step('H الأخيرة', async () => {
      fresh({ loadOverviewJson: () => overview((json) => { json.sites[0].halls = [json.sites[0].halls[5], ...json.sites[0].halls.slice(0, 5)]; return json; }) });
      await mount(`/broiler/hall/${I.hs}`);
      await settle(60);
      t.same(
        [byAction('hall-prev')[0]?.textContent ?? null, byAction('hall-next')[0]?.textContent ?? null],
        ['قاعه 6', 'قاعة 7'],
        'H «سيد صفاء» ثانيةً بترتيب الخادم: السابقة «قاعه 6» والتالية «قاعة 7» (لا ترتيب بالأسماء)',
      );
    });
    // ── R: مراجعة 0041 ─────────────────────────────────────────────────────────────────────────────────────────────
    // DOM الفحص كالمتصفّح حيث يلزم، ويعود كما كان بعد الفحص: isConnected (focus.ts يعيد التركيز إلى ما فتح النافذة إن بقي في الصفحة)، والتركيز يسقط إلى
    // الصفحة حين يُزال العنصر المركَّز أو أحد آبائه (إعادة إدراج React للصفّ المنقول، وجدول يختفي أثناء قراءة)؛ والزرّ المنقور يأخذ التركيز (press).
    const browserFocus = () => {
      const remove = DomNode.prototype.removeChild;
      DomNode.prototype.removeChild = function removeChild(child) {
        const doc = globalThis.document;
        if (doc?.activeElement && child.contains(doc.activeElement)) doc.activeElement = doc.body;
        return remove.call(this, child);
      };
      Object.defineProperty(Element.prototype, 'isConnected', {
        get() {
          for (let n = this; n; n = n.parentNode) if (n === globalThis.document) return true;
          return false;
        },
        configurable: true,
      });
      return () => {
        DomNode.prototype.removeChild = remove;
        delete Element.prototype.isConnected;
      };
    };
    const press = async (node, rounds = 40) => {
      node?.focus();
      await click(node, rounds);
    };
    const focused = () => globalThis.document.activeElement;
    /** صفوف النافذة بارتفاع 56 وفراغ 4، ومكان كلّ صفّ من موضعه في القائمة الآن (كما يحسبه المتصفّح). */
    const rowsAt = () => {
      for (const row of byAction('hall-arrange-row')) {
        row.getBoundingClientRect = () => {
          const index = row.parentNode.children.indexOf(row);
          return { top: index * 60, bottom: index * 60 + 56, left: 0, right: 320, width: 320, height: 56 };
        };
      }
    };
    const heldRows = () => byAction('hall-arrange-row').filter((row) => (row.getAttribute('class') ?? '').includes('shadow-soft')).length;
    const handleOf = (id) => withId('hall-arrange-row', id)?.children.find((n) => n.getAttribute('data-action') === 'hall-arrange-handle') ?? null;
    const arrangeOnly = () => fresh({ loadOverviewJson: () => overview() }, { site_hall_order: () => clone(HAND.site_hall_order) });

    // R1: السحب إلى أسفل يعيد إدراج الصفّ فيُسقط المتصفّح إمساك المقبض؛ فالحركة والإفلات خارج المقبض كانا يُتركان (المراجعة: انحراف 30 بكسل يوقف القاعة
    // قبل مكانها، والصفّ يبقى ممسوكاً بعد الإفلات، والفأرة بلا زرّ تحرّكه كلّما مرّت على مقبض).
    await step('R1', async () => {
      arrangeOnly();
      await mount();
      await openArrange();
      rowsAt();
      const handle = handleOf(I.h1);
      fire(handle, 'pointerdown', { pointerId: 1, clientY: 28, buttons: 1 });
      await settle();
      fire(handle, 'pointermove', { pointerId: 1, clientY: 70, buttons: 1 });
      await settle();
      fire(handle, 'lostpointercapture', { pointerId: 1 });
      fire(withId('hall-arrange-row', I.h5), 'pointermove', { pointerId: 1, clientY: 130, buttons: 1 });
      await settle();
      const placed = ['قاعه 4', 'قاعه 5', 'قاعه 1', 'قاعه 6', 'قاعة 7', 'قاعه سيد صفاء'];
      t.same(names(), placed, 'R1 السحب يتبع الإصبع خارج المقبض بعد سقوط الإمساك: «قاعه 1» تصل مكانها الثالث');
      fire(withId('hall-arrange-row', I.h1), 'pointerup', { pointerId: 1, clientY: 130, buttons: 0 });
      await settle();
      t.eq(heldRows(), 0, 'R1 الإفلات على الصفّ لا على المقبض يُنهي السحب: لا قاعة ممسوكة');
      fire(handleOf(I.h6), 'pointermove', { pointerId: 1, clientY: 330, buttons: 0 });
      await settle();
      t.same(names(), placed, 'R1 والفأرة بعده تمرّ على مقبض آخر بلا زرّ مضغوط: لا تتحرّك قاعة');
    });
    await step('R1 خارج النافذة', async () => {
      arrangeOnly();
      await mount();
      await openArrange();
      rowsAt();
      const handle = handleOf(I.h1);
      fire(handle, 'pointerdown', { pointerId: 1, clientY: 28, buttons: 1 });
      await settle();
      fire(handle, 'pointermove', { pointerId: 1, clientY: 70, buttons: 1 });
      await settle();
      const placed = ['قاعه 4', 'قاعه 1', 'قاعه 5', 'قاعه 6', 'قاعة 7', 'قاعه سيد صفاء'];
      fire(handleOf(I.h6), 'pointermove', { pointerId: 2, clientY: 330, buttons: 1 });
      await settle();
      t.same(names(), placed, 'R1 حركة إصبع آخر (pointerId غيره) لا تحرّك القاعة الممسوكة');
      // أُفلت الزرّ خارج النافذة فلم يصل pointerup: أوّل حركة بلا زرّ مضغوط تُنهي السحب ولا تحرّك.
      fire(handleOf(I.h6), 'pointermove', { pointerId: 1, clientY: 330, buttons: 0 });
      await settle();
      t.same([names(), heldRows()], [placed, 0], 'R1 أوّل حركة بلا زرّ مضغوط (أُفلت خارج النافذة) تُنهي السحب بلا تحريك');
    });

    // R2: البند يعيد التركيز إلى ⋯ قبل أن يفتح نافذته (كان البند يختفي والنافذة تعيده إلى الصفحة)، والجدول يبقى أثناء القراءة بعد الحفظ.
    await step('R2', async () => {
      const undo = browserFocus();
      try {
        fresh({ loadOverviewJson: () => overview() });
        await mount();
        const more = inRow('قاعه 4', 'row-more')[0];
        await press(more);
        await press(byAction('hall-edit', menu() ?? body())[0]);
        t.ok(dialogs().some((n) => n.textContent.includes('قاعه 4')), 'R2 ضابط: «عدّل القاعة» فُتحت من ⋯');
        await press(byAction('dialog-close', dialogs()[0] ?? body())[0]);
        t.same([dialogs().length, focused() === more], [0, true], 'R2 النافذة المفتوحة من ⋯ تعيد التركيز حين تُغلق (X) إلى ⋯ صفّها لا إلى الصفحة');
      } finally {
        undo();
      }
    });
    await step('R2 الحفظ', async () => {
      const undo = browserFocus();
      try {
        let release = null;
        const calls = fresh(
          {
            loadOverviewJson: () =>
              reads(calls) === 1
                ? overview()
                : new Promise((resolve) => {
                    release = () => resolve(overview());
                  }),
          },
          { site_hall_order: () => clone(HAND.site_hall_order), set_hall_order: () => clone(HAND.set_hall_order) },
        );
        await mount();
        const arrange = byAction('hall-arrange')[0];
        await press(arrange);
        await press(withId('hall-arrange-down', I.h1));
        await press(byAction('hall-arrange-save')[0], 60);
        t.same([arrangeDialog(), reads(calls), hallOrder().length], [null, 2, 6], 'R2 بعد «احفظ الترتيب» تُغلق النافذة وجدول الحقل باقٍ أثناء قراءته من جديد');
        t.same([focused() === arrange, byAction('hall-arrange')[0] === arrange], [true, true], 'R2 والتركيز يعود إلى «رتّب القاعات» نفسها التي فتحت النافذة');
        release?.();
        await settle(60);
        t.same([hallOrder().length, focused() === byAction('hall-arrange')[0]], [6, true], 'R2 وبعد وصول القراءة يبقى عليها');
      } finally {
        undo();
      }
    });

    // R3: مكان القائمة بقياسها بعد الرسم، وما تحت الزرّ حتى الشريط السفليّ في الهاتف (كان تقديراً ثابتاً لـ3 بنود حتى أسفل الشاشة).
    await step('R3', async () => {
      const win = globalThis.window;
      const doc = globalThis.document;
      const savedRect = Object.getOwnPropertyDescriptor(Element.prototype, 'getBoundingClientRect');
      const savedQuery = doc.querySelector;
      const bar = doc.createElement('nav');
      bar.setAttribute('data-bottom-bar', '');
      let button = null;
      let menuHeight = 150;
      let barRect = { top: 780, bottom: 844, left: 0, right: 390, width: 390, height: 64 };
      let buttonRect = { top: 626, bottom: 670, left: 20, right: 64, width: 44, height: 44 };
      Element.prototype.getBoundingClientRect = function rect() {
        if (this === bar) return barRect;
        if (this === button) return buttonRect;
        if (this.getAttribute('data-action') === 'row-menu') return { top: 0, bottom: menuHeight, left: 0, right: 192, width: 192, height: menuHeight };
        return { top: 0, bottom: 0, left: 0, right: 0, width: 0, height: 0 };
      };
      doc.querySelector = (selector) => (selector === '[data-bottom-bar]' ? bar : null);
      win.innerWidth = 390;
      win.innerHeight = 844;
      try {
        fresh({ loadOverviewJson: () => overview() });
        await mount();
        body().appendChild(bar);
        button = inRow('قاعه 4', 'row-more')[0];
        await openMenu('قاعه 4');
        t.same(
          [menu()?.style.top ?? null, menu()?.style.left ?? null],
          ['472px', '20px'],
          'R3 الهاتف 390×844: ما تحت ⋯ لا يتّسع للقائمة قبل الشريط السفليّ (أعلاه 780) فتُفتح فوق الزرّ (626 − 4 − 150)، لا تحت الشريط',
        );
        await openMenu('قاعه 4');
        // الحاسوب المحمول بحجم العرض 125%: القائمة أطول من التقدير القديم (187 لا 168)، والشريط السفليّ مخفيّ.
        win.innerWidth = 1366;
        win.innerHeight = 768;
        barRect = { top: 0, bottom: 0, left: 0, right: 0, width: 0, height: 0 };
        buttonRect = { top: 535, bottom: 590, left: 300, right: 355, width: 55, height: 55 };
        menuHeight = 187;
        await openMenu('قاعه 4');
        t.same(
          [menu()?.style.top ?? null, menu()?.style.left ?? null],
          ['344px', '300px'],
          'R3 الحاسوب 1366×768 بحجم 125%: القائمة بطولها المقيس (187) لا تتّسع تحت ⋯ فتُفتح فوقه (535 − 4 − 187) داخل الشاشة',
        );
      } finally {
        if (savedRect) Object.defineProperty(Element.prototype, 'getBoundingClientRect', savedRect);
        else delete Element.prototype.getBoundingClientRect;
        doc.querySelector = savedQuery;
        delete win.innerWidth;
        delete win.innerHeight;
      }
    });

    // R4: هلاكات اليوم على هذا الجهاز ولم تُرفع تُعدّ في الخلاصة والخليّة والمجموع كما تعدّها الجولة وعلامة «سُجّلت» (soFar).
    await step('R4', async () => {
      // مستخدم ومنشأة لهذا الفحص وحده: طابور IndexedDB واحد لكلّ فحوص العملية.
      const owner = { userId: 'u-ho-r4', orgId: 'org-ho-r4', displayName: 'علي' };
      fresh({ loadOverviewJson: () => overview() });
      globalThis.__ho.session = { status: 'ready', workspace: { ...ws('manager'), userId: owner.userId, orgId: owner.orgId }, offline: false };
      const db = await m.openOutbox();
      await m.saveRound(db, owner, { fn: 'set_flock_dead', flockId: I.f1, day: OVERVIEW.today, payload: { dead: 7 }, baseVersion: null });
      await m.saveRound(db, owner, { fn: 'set_flock_dead', flockId: I.f4, day: OVERVIEW.today, payload: { dead: 5 }, baseVersion: null });
      await mount();
      await settle(60);
      const table = descendants(byAction('farm-site')[0]).find((n) => n.localName === 'table');
      const deadCell = (name) => rowOf(name)?.children[4]?.textContent ?? null;
      t.same(
        [byAction('farm-site-summary')[0]?.children.map((n) => n.textContent) ?? null, deadCell('قاعه 1'), deadCell('قاعه 4'), tfootCells(table)?.[2] ?? null],
        [['القاعات بفوج: 5 من 6', 'الحيّ: 98,185', 'نافق اليوم: 42', 'الجولة: سُجّلت 3 من 4'], '7', '20', '42'],
        'R4 هلاكات الجهاز التي لم تُرفع: «قاعه 1» 7 في خليّتها والمجموع والخلاصة 42؛ و5 «قاعه 4» لا تُضاف إلى يوم سُجّلت هلاكاته (20)، كالجولة',
      );
    });

    // R6: النقر على حشوة القائمة (بين بنودها) كان يصل صفّ الجدول فيفتح صفحة القاعة.
    await step('R6', async () => {
      fresh({ loadOverviewJson: () => overview() });
      await mount();
      await openMenu('قاعه 4');
      await click(menu());
      t.same([where, menu() !== null], ['/broiler', true], 'R6 النقر على حشوة القائمة لا يفتح صفحة القاعة، والقائمة باقية');
    });

    // R7: order_changed بتلميح القاعدة الحقيقيّ («حدّث الشاشة ورتّب من جديد») والنافذة قرأت الحقل وأبقت الترتيب: تقول جملتها هي.
    await step('R7', async () => {
      const sample = REAL.refusals.order_changed;
      fresh({ loadOverviewJson: () => overview() }, { site_hall_order: () => clone(HAND.site_hall_order), set_hall_order: () => reject(sample) });
      await mount();
      await openArrange();
      await click(withId('hall-arrange-up', I.hs));
      await click(byAction('hall-arrange-save')[0]);
      t.same(
        [sample.code, byAction('hall-arrange-problem')[0]?.textContent ?? null, (arrangeDialog()?.textContent ?? '').includes(sample.hint)],
        ['order_changed', 'تغيّرت قاعات الحقل من جهاز آخر: قُرئت من جديد وبقي ترتيبك، فراجعه ثمّ احفظ.', false],
        'R7 order_changed بعيّنة القاعدة الحقيقية: جملة النافذة لا تلميح الخادم',
      );
    });

    // R8: جدول البيّاض (11 عموداً، و14 بالكارتون والطبقة في 0042) يتمرّر أفقيّاً على 1366 و1349 بحشوة اللحم: حشوته أضيق (px-2 في 0042)، واللحم كما كان.
    const tdClasses = () => descendants(byAction('farm-site')[0] ?? body()).filter((n) => n.localName === 'td').map((n) => n.getAttribute('class') ?? '');
    await step('R8', async () => {
      fresh({ loadOverviewJson: () => overview() });
      await mount('/layers');
      const cells = tdClasses();
      t.same([cells.length > 0, cells.every((c) => c.includes('px-2 py-3')), cells.some((c) => c.includes('px-4'))], [true, true, false], 'R8 خلايا جدول البيّاض بحشوة px-2 لا px-4');
    });
    await step('R8 اللحم', async () => {
      fresh({ loadOverviewJson: () => overview() });
      await mount();
      const cells = tdClasses();
      t.same([cells.length > 0, cells.every((c) => c.includes('px-4 py-3'))], [true, true], 'R8 ضابط: جدول اللحم بحشوته كما كان (px-4)');
    });

    // R9: «قدّم» إلى الأوّل يعطّل سهمه، و«أخّر» يعيد React إدراج الصفّ: كان التركيز يسقط إلى الصفحة في الحالين.
    await step('R9', async () => {
      const undo = browserFocus();
      try {
        arrangeOnly();
        await mount();
        await openArrange();
        await press(withId('hall-arrange-up', I.h4));
        t.same([names()[0], focused() === withId('hall-arrange-down', I.h4)], ['قاعه 4', true], 'R9 «قدّم» إلى أوّل القائمة يعطّل سهمها: التركيز إلى «أخّر» في صفّها');
        await press(withId('hall-arrange-down', I.h5));
        t.same([names().indexOf('قاعه 5'), focused() === withId('hall-arrange-down', I.h5)], [3, true], 'R9 ضابط: «أخّر» من وسط القائمة (React يعيد إدراج الصفّ ثمّ يعيد التركيز إلى السهم بعد الرسم): التركيز باقٍ على «أخّر» صفّها');
        await press(withId('hall-arrange-down', I.h7));
        t.same([names().at(-1), focused() === withId('hall-arrange-up', I.h7)], ['قاعة 7', true], 'R9 «أخّر» إلى آخر القائمة: التركيز إلى «قدّم» في صفّها');
      } finally {
        undo();
      }
    });
  } finally {
    if (root) root.unmount();
    restore();
    delete globalThis.__ho;
  }
}

function hrefOf(node) {
  return node?.getAttribute('href') ?? null;
}
