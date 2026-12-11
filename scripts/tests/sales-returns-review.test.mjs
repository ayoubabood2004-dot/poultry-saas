// إصلاحات مراجعة شاشات 0046 (UA1 نافذة المرتجع وصفحته، وUA2 صفحة الفاتورة وقطع المستند): كلّ خطوة فشلت على 99247ef قبل إصلاحها.
// react-dom الحقيقي على DOM صغير (dom.mjs) يشغّل مسارات المبيعات الحقيقية (SalesRoutes)، وrepo الحقيقي على core بديل يجيب بأجوبة القاعدة الحقيقية
// (fixtures/sales-0046.json، واليوم المثبَّت 2026-12-11)؛ وكلّ جواب مغيَّر نسخةٌ من عيّنة حقيقية تغيّرت فيها خانات المشهد وحدها، وبجانبه لماذا يعطيه الخادم.
// UA1-1/UA2-1 بعد «ألغِ المرتجع» لا تُرسل صورة الورقة القديمة ولا تُطبع حتى يُقرأ المرتجع ملغى، والصفحة تقول ذلك وفيها «أعد القراءة».
// UA1-2 جملة «قُرئت الفاتورة من جديد» و«سجّل» بعد stale_return حين تصل فاتورة أحدث فقط، وتعذّر قراءتها يُقال بـ«أعد القراءة».
// UA1-3 الإلغاء المستعاد يبقي سببه، والرفض الأكيد يُقال قبل «اكتب السبب» (المرتجع والفاتورة: النافذة نفسها).
// UA1-4 الطلب المجمَّد محفوظ، فإغلاق النافذة لا يسأل عن «تجاهل».
// S1 جوابٌ لا يُقرأ بعد مرتجع ربّما سُجّل: نتيجة مجهولة، والطلب محفوظ ويُعاد بمرجعه (وجواب الإلغاء حالته void دائماً ومبالغه نصّ: لا ينكسر).
// S2 سطرا «أين ذهب ما طُرح» بالمستند واليوم نفسيهما: كلّ سطر مرّة بعد القراءة من جديد. UA2-S1 كلّ مستند له صفحة رابطٌ.
// UA2-2 «⋯» تنفتح فوق زرّها حين يغطّيها الشريط السفليّ (هندسة مزيّفة). UA2-3 لا غلاف فارغاً فوق الأفعال. UA2-4 رقم المرتجع لا ينكسر عند شرطته.
import { build } from 'esbuild';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { descendants, Element, fire, installDom, settle, Text } from './dom.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const fixture = (name) => JSON.parse(readFileSync(path.join(ROOT, 'scripts', 'tests', 'fixtures', name), 'utf8'));
const F = fixture('sales-0046.json');
const C33 = fixture('sales-0033-contract.json');
const clone = (value) => JSON.parse(JSON.stringify(value));
const real = (name) => JSON.stringify(path.join(ROOT, 'src', 'lib', 'repo', `${name}.ts`));
const routed = (file, names) => `export * from ${real(file)}; ${names.map((n) => `export const ${n} = (...a) => globalThis.__ux.call('${n}', a);`).join(' ')}`;
const ERRORS = JSON.stringify(path.join(ROOT, 'src', 'lib', 'errors.ts'));
const STUBS = {
  session: 'export const useSession = () => globalThis.__ux.session; export const sessionStore = { get: () => globalThis.__ux?.session ?? { status: "loading" } };',
  Toast: 'export const toast = (spec) => { globalThis.__ux.toasts.push(spec); }; export function Toaster() { return null; }',
  purchasing: routed('purchasing', ['searchSuppliers', 'supplierTwins', 'createCustomer', 'listBoxes']),
  image: 'export const toBlob = (node, options) => globalThis.__ux.toBlob(node, options); export const toJpeg = () => Promise.reject(new Error("toJpeg_unused"));',
};
const CORE = `import { RejectedError, ZeroRowsError } from ${ERRORS};
export const call = (fn, args) => globalThis.__ux.rpc(fn, args);
export const send = () => new Promise(() => {});
export const classifyPostgrest = (error) => new RejectedError(error.code ?? 'x', error.hint ?? null);
export const explained = async (error) => error;
export const updatedRows = () => { throw new ZeroRowsError(); };`;
const CORE_FOR = /src\/lib\/repo\/(?:sales|purchases|inventory|purchasing|parties|cash|statement|birdSales|weighTickets|scopes)\.ts$/u;
const plugins = [
  {
    name: 'returns-review-stubs',
    setup(b) {
      b.onResolve({ filter: /\/lib\/session$|\/Toast$|\/lib\/repo\/purchasing$/ }, (args) => ({ path: args.path.split('/').at(-1), namespace: 'ux-stub' }));
      b.onResolve({ filter: /^html-to-image$/ }, () => ({ path: 'image', namespace: 'ux-stub' }));
      b.onLoad({ filter: /.*/, namespace: 'ux-stub' }, (args) => ({ contents: STUBS[args.path], resolveDir: ROOT, loader: 'js' }));
      b.onResolve({ filter: /^\.\/core$/ }, (args) => (CORE_FOR.test(args.importer.replace(/\\/g, '/')) ? { path: 'core', namespace: 'ux-core' } : undefined));
      b.onLoad({ filter: /.*/, namespace: 'ux-core' }, () => ({ contents: CORE, resolveDir: ROOT, loader: 'js' }));
      b.onResolve({ filter: /\.css(\?raw)?$/ }, () => ({ path: 'css', namespace: 'ux-css' }));
      b.onLoad({ filter: /.*/, namespace: 'ux-css' }, () => ({ contents: '', loader: 'js' }));
    },
  },
];

async function bundle() {
  const entry = [
    "export { createElement as h } from 'react';",
    "export { createRoot } from 'react-dom/client';",
    "export { flushSync } from 'react-dom';",
    "export { MemoryRouter, Routes, Route, useLocation } from 'react-router-dom';",
    "export { SalesRoutes } from './src/pages/inventory/StockRoutes.tsx';",
    "export { voidPendingKey, storeVoidPending } from './src/pages/sales/SaleVoidDialog.tsx';",
    "export { storeReturnPending } from './src/pages/sales/SaleReturnDialog.tsx';",
    "export { onlineStore } from './src/lib/online.ts';",
    "export { shownStore } from './src/lib/repo/kept.ts';",
    "export { RejectedError, UnknownOutcomeError } from './src/lib/errors.ts';",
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
  return import(`data:text/javascript;base64,${Buffer.from(`${result.outputFiles[0].text}\n// sales-returns-review bundle\n`).toString('base64')}`);
}

const body = () => globalThis.document.body;
const all = () => descendants(body());
const byAction = (name, scope = body()) => (scope ? descendants(scope).filter((n) => n.getAttribute('data-action') === name) : []);
const first = (name, scope) => byAction(name, scope)[0] ?? null;
const textOf = (name, scope) => first(name, scope)?.textContent ?? null;
const click = async (node) => {
  if (!node) throw new Error('no node');
  fire(node, 'click', { button: 0 });
  await settle();
};
const type = async (input, value) => {
  if (!input) throw new Error('no input');
  input.value = value;
  fire(input, 'input');
  await settle();
};
const tableOf = (caption) => all().find((n) => n.localName === 'table' && descendants(n).some((c) => c.localName === 'caption' && c.textContent === caption)) ?? null;
const sectionOf = (table, tag) => (table ? table.children.find((n) => n.localName === tag) : null);
const rowsOf = (caption) => (sectionOf(tableOf(caption), 'tbody')?.children ?? []).filter((n) => n.localName === 'tr').map((tr) => tr.children.map((td) => td.textContent));
/** النافذة العليا (التأكيد فوق النموذج). */
const dialog = () => all().filter((n) => n.getAttribute('role') === 'dialog').at(-1) ?? null;
const alerts = (scope = dialog()) => (scope ? descendants(scope).filter((n) => n.getAttribute('role') === 'alert').map((n) => n.textContent) : []);
const buttonNamed = (label) => all().find((n) => n.localName === 'button' && n.textContent === label) ?? null;
const menuItems = () => all().filter((n) => n.getAttribute('role') === 'menuitem').map((n) => n.getAttribute('data-action'));
const lineAt = (index) => byAction('return-line')[index] ?? null;
const disabled = (name) => first(name)?.hasAttribute('disabled') ?? null;
/** الورقة كما تُصوَّر: ختم «ملغى» وقيمتها. */
const paperFacts = (node) => (node ? { stamp: descendants(node).some((n) => n.getAttribute('data-action') === 'void-stamp'), total: textOf('return-paper-total', node) } : null);

const ws = (role, over = {}) => ({
  userId: `u-${role}`, orgId: 'org-1', orgName: 'مشروع الدواجن', memberId: 'm-1', displayName: 'علي', phone: null, role, scopes: [],
  divisions: ['feed_mill', 'broiler', 'layer', 'hatchery', 'medicine', 'general'], canSeeCost: true,
  canSeeAccounts: true, canSeeSales: true, invites: [], subscription: 'active', confirmedAt: 1, ...over,
});
const MANAGER = { status: 'ready', workspace: ws('manager'), offline: false };

const D = F.sale_detail;
const RD = F.sale_return_detail;
const REC = F.record_sale_return;
const VOIDED = F.void_sale_return;
const REF = F.refusals;
/** يوم الخادم في العيّنات (stores_overview الحقيقيّ بيوم 0046). */
const STORES = { ...clone(C33.stores_overview), today: '2026-12-11' };
/** مفاتيح الحفظ خارج النافذة (عقد «أ»: المستخدم والمنشأة والشيء). */
const returnKey = (saleId) => `sales.return.pending:u-manager:org-1:${saleId}`;
const voidKey = (returnId) => `sales.return.void.pending:u-manager:org-1:${returnId}`;
const back = (to) => encodeURIComponent(to);

const FR = D.fresh;
const S = RD.spread;
const P = D.partial;
/** المرتجع نفسه مقروءاً بعد إلغائه، بخانات العيّنة الحقيقيّة الملغاة (sale_return_detail.voided): الحالة والسبب ومن ألغاه، ولا إلغاء، ولا توزيع لقيده المعكوس. */
const voidedOf = (sample, reason) => ({
  ...clone(sample),
  status: 'void',
  voided_at: '2026-12-11T19:00:00+00:00',
  void_reason: reason,
  voided_by_name: 'manager',
  can_void: false,
  void_block: 'already_void',
  applied: [],
  left_credit: '0',
});
const voidAnswer = (sample, over = {}) => ({ ...clone(VOIDED.named), id: sample.id, doc_no: sample.doc_no, sale_id: sample.sale_id, ...over });
// جهاز آخر أرجع 3 كغم من السطر الأوّل بعد أن قرأت الشاشة (كخطوة R9 في sales-returns-doc، مراجعة 0046 DB-C4): الباقي 7 بصافيه 4,200.
const less = clone(FR);
less.lines[0] = { ...less.lines[0], returned_unit_qty: '3.000', returned_qty_base: '3.000', returned_amount: '1800', left: { ...less.lines[0].left, unit_qty: '7.000', qty_base: '7.000', net: '4200' } };
/** مستطيل كما يرجعه getBoundingClientRect. */
const rect = (top, height, width = 200) => ({ top, bottom: top + height, left: 0, right: width, width, height, x: 0, y: top });

export default async function (t) {
  const restoreDom = installDom();
  const saved = {
    session: Object.getOwnPropertyDescriptor(globalThis, 'sessionStorage'),
    local: Object.getOwnPropertyDescriptor(globalThis, 'localStorage'),
    navigator: Object.getOwnPropertyDescriptor(globalThis, 'navigator'),
    clone: Object.getOwnPropertyDescriptor(Element.prototype, 'cloneNode'),
    textClone: Object.getOwnPropertyDescriptor(Text.prototype, 'cloneNode'),
  };
  const store = new Map();
  Object.defineProperty(globalThis, 'sessionStorage', { value: { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, String(v)), removeItem: (k) => store.delete(k), clear: () => store.clear() }, configurable: true, writable: true });
  const local = new Map();
  Object.defineProperty(globalThis, 'localStorage', { value: { getItem: (k) => local.get(k) ?? null, setItem: (k, v) => local.set(k, String(v)), removeItem: (k) => local.delete(k), clear: () => local.clear() }, configurable: true, writable: true });
  const setNavigator = (value) => Object.defineProperty(globalThis, 'navigator', { value, configurable: true, writable: true });
  let prints = [];
  globalThis.window.print = () => {
    prints.push(globalThis.document.title);
  };
  // الصورة لا تُجهَّز في وقت الفراغ (useDocImage): تُصنع عند اللمس وحده، فيُعرف من أيّ ورقة صُنعت (لا مهلة 250 م.ث تسبق اللمس أو تتأخّر عنه).
  globalThis.window.requestIdleCallback = () => 1;
  globalThis.window.cancelIdleCallback = () => {};
  const cloneOf = function cloneNode(deep) {
    if (this.nodeType === 3) return this.ownerDocument.createTextNode(this.nodeValue);
    if (this.nodeType === 8) return this.ownerDocument.createComment(this.nodeValue);
    const copy = this.ownerDocument.createElement(this.localName);
    for (const [key, value] of this._attrs) copy._attrs.set(key, value);
    if (deep) for (const child of this.childNodes) copy.appendChild(child.cloneNode(true));
    return copy;
  };
  Element.prototype.cloneNode = cloneOf;
  Text.prototype.cloneNode = cloneOf;
  let root = null;
  let m = null;
  try {
    m = await bundle();
    let log = [];
    let captures = [];
    const fresh = (who, rpcs = {}) => {
      log = [];
      captures = [];
      globalThis.__ux = {
        session: who,
        toasts: [],
        location: null,
        rpc(fn, args) {
          log.push([fn, args]);
          const handler = rpcs[fn];
          if (!handler) return new Promise(() => {});
          const count = log.filter(([name]) => name === fn).length;
          return Promise.resolve().then(() => handler(args, count));
        },
        call(name, args) {
          log.push([name, args]);
          return new Promise(() => {});
        },
        async toBlob(node, options) {
          captures.push({ node, options });
          return new Blob(['png'], { type: 'image/png' });
        },
      };
    };
    const named = (fn) => log.filter(([name]) => name === fn).map(([, args]) => args);
    const mount = async (url) => {
      const container = globalThis.document.createElement('div');
      body().appendChild(container);
      root = m.createRoot(container);
      function Where() {
        const location = m.useLocation();
        globalThis.__ux.location = `${location.pathname}${location.search}`;
        return m.h(m.Routes, null, m.h(m.Route, { path: '/sales/*', element: m.h(m.SalesRoutes) }), m.h(m.Route, { path: '*', element: null }));
      }
      m.flushSync(() => root.render(m.h(m.MemoryRouter, { initialEntries: [url] }, m.h(Where))));
      await settle(40);
    };
    const unmount = async () => {
      if (!root) return;
      const mounted = root;
      root = null;
      m.flushSync(() => mounted.unmount());
      body().textContent = '';
      await settle();
    };
    /** الطلب المحفوظ خارج النافذة في sessionStorage وفي ذاكرة الوحدة معاً (pendingMemory تبقى بين الخطوات): يُمحى من الطريقين. */
    const forget = () => {
      for (const key of [...store.keys()]) {
        if (key.startsWith('sales.return.pending:')) m.storeReturnPending(key, null);
        else if (key.startsWith('sales.void.pending:') || key.startsWith('sales.return.void.pending:')) m.storeVoidPending(key, null);
      }
      store.clear();
    };
    const step = async (label, fn) => {
      forget();
      local.clear();
      prints = [];
      m.shownStore.set({ path: '', visit: 0, shown: [] });
      m.onlineStore.set(true);
      try {
        await fn();
      } catch (error) {
        t.ok(false, `${label}: رمى ${error?.stack ?? error}`);
      }
      await unmount();
    };
    /** «مرتجع» ثمّ يوم الخادم (stores_overview). */
    const openReturn = async () => {
      await click(first('return-sale'));
      await settle(20);
    };
    /** «سجّل المرتجع»: زرّ submit بخاصيّة form خارج النموذج (في تذييل النافذة)، فيُرسل نموذجه بمعرّفه كما يفعل المتصفّح. */
    const save = async () => {
      const id = first('save-return')?.getAttribute('form');
      const form = id ? all().find((n) => n.localName === 'form' && n.getAttribute('id') === id) : null;
      if (!form) throw new Error('no form for save-return');
      fire(form, 'submit');
      await settle(20);
    };
    const confirm = async () => {
      await click(first('confirm-sale-return'));
      await settle(20);
    };
    /** «⋯ ألغِ المرتجع» بسببه ثمّ التأكيد. */
    const voidIt = async (reason) => {
      await click(first('sale-more'));
      await click(first('void-return'));
      await type(first('void-return-reason'), reason);
      await click(first('confirm-void-return'));
      await settle(20);
    };
    const sharing = () => {
      const shared = [];
      setNavigator({ onLine: true, canShare: () => true, share: async (data) => { shared.push(data); } });
      return shared;
    };
    /** «أرسل على واتساب» و«ملفّ PDF» كما يلمسهما البائع: ما صُوِّر وما شورك وما طُبع. */
    const sendAndPrint = async (shared) => {
      const before = { captures: captures.length, shared: shared.length, prints: prints.length };
      await click(first('send-image'));
      await settle(20);
      await click(first('print-sale'));
      return { captured: captures.length - before.captures, shared: shared.length - before.shared, printed: prints.slice(before.prints) };
    };

    // ── UA1-1 وUA2-1: الصورة وPDF بعد الإلغاء ─────────────────────────────────────────────────────────────────────────
    const STALE_LOADING = 'جارٍ قراءة المرتجع بعد الإلغاء…أعد القراءة';
    const STALE_FAILED = 'قد لا يكون المرتجع محدّثاً — أعد القراءة.أُلغي المرتجع ولم يُقرأ بعد الإلغاء؛ الإرسال والطباعة بعد أن يُقرأ.أعد القراءة';
    await step('UA1-1a after a void with the re-read in flight', async () => {
      const shared = sharing();
      fresh(MANAGER, {
        sale_return_detail: (_args, n) => (n === 1 ? clone(S) : n === 2 ? new Promise(() => {}) : voidedOf(S, 'خطأ في الكمية')),
        void_sale_return: () => voidAnswer(S),
      });
      await mount(`/sales/returns/${S.id}`);
      await voidIt('خطأ في الكمية');
      t.same(
        [textOf('return-voided-note'), textOf('return-status'), named('sale_return_detail').length, paperFacts(first('sale-paper'))],
        ['أُلغي المرتجع SR-2026-0006.', 'ملغى', 2, { stamp: false, total: 'قيمة المرتجع:6,000 دينار' }],
        'UA1-1a ضابط: أُلغي، والقراءة من جديد في الطريق، والورقة المعروضة ما زالت «مسجَّلة» بقيمتها',
      );
      t.same(
        [disabled('send-image'), disabled('print-sale'), textOf('return-stale'), byAction('return-stale-reread').length],
        [true, true, STALE_LOADING, 1],
        'UA1-1a القراءة في الطريق: «أرسل» و«ملفّ PDF» معطّلان، والصفحة تقول إنّها تقرأ المرتجع وفيها «أعد القراءة»',
      );
      t.same(await sendAndPrint(shared), { captured: 0, shared: 0, printed: [] }, 'UA1-1a ولا صورة ولا مشاركة ولا طباعة لورقة «مسجَّلة» بعد الإلغاء');
      await click(first('return-stale-reread'));
      await settle(20);
      t.same(
        [named('sale_return_detail').length, byAction('return-stale').length, disabled('send-image'), disabled('print-sale'), paperFacts(first('sale-paper'))],
        [3, 0, false, false, { stamp: true, total: null }],
        'UA1-1a «أعد القراءة» يقرأ المرتجع من جديد، فيُقرأ ملغى: الإرسال والطباعة من ورقته المختومة',
      );
    });

    await step('UA1-1b after a void with the re-read failed', async () => {
      const shared = sharing();
      fresh(MANAGER, {
        sale_return_detail: (_args, n) => {
          if (n === 1) return clone(S);
          if (n === 2) throw new m.UnknownOutcomeError('timeout');
          return voidedOf(S, 'خطأ في الكمية');
        },
        void_sale_return: () => voidAnswer(S),
      });
      await mount(`/sales/returns/${S.id}`);
      await voidIt('خطأ في الكمية');
      t.same(
        [textOf('return-voided-note'), textOf('return-status'), named('sale_return_detail').length],
        ['أُلغي المرتجع SR-2026-0006.', 'ملغى', 2],
        'UA1-1b ضابط: أُلغي، والقراءة من جديد فشلت',
      );
      t.same(
        [disabled('send-image'), disabled('print-sale'), textOf('return-stale'), byAction('return-stale-reread').length],
        [true, true, STALE_FAILED, 1],
        'UA1-1b القراءة فشلت: «أرسل» و«ملفّ PDF» معطّلان، والصفحة تقول إنّ المرتجع قد لا يكون محدّثاً وفيها «أعد القراءة»',
      );
      t.same(await sendAndPrint(shared), { captured: 0, shared: 0, printed: [] }, 'UA1-1b ولا صورة ولا مشاركة ولا طباعة لورقة «مسجَّلة» بعد الإلغاء');
      await click(first('return-stale-reread'));
      await settle(20);
      t.same(
        [named('sale_return_detail').length, byAction('return-stale').length, disabled('send-image'), disabled('print-sale'), paperFacts(first('sale-paper'))],
        [3, 0, false, false, { stamp: true, total: null }],
        'UA1-1b «أعد القراءة»: المرتجع ملغى، والزرّان يعملان من الورقة المختومة',
      );
      const sent = await sendAndPrint(shared);
      const node = captures.at(-1)?.node ?? null;
      t.same(
        [sent, node?.getAttribute('data-action'), paperFacts(node), shared[0]?.title, shared[0]?.files?.[0]?.name],
        [{ captured: 1, shared: 1, printed: ['مرتجع مبيعات SR-2026-0006'] }, 'sale-paper', { stamp: true, total: null }, 'مرتجع مبيعات SR-2026-0006', 'return-SR-2026-0006.png'],
        'UA1-1b الصورة من الورقة بختم «ملغى» بلا قيمة، وPDF باسم المرتجع',
      );
    });

    await step('UA2-1c after a void, a pre-void copy still shown', async () => {
      // جواب الخادم الحقيقيّ للمرتجع قبل الإلغاء يصل قراءةً بعده: لا يحدث اليوم (useLoad يقرأ retry من الخادم وحده)، إلّا بنسخة جهاز (المرحلة ٣) أو قراءة
      // عبرت الإلغاء؛ والحكم بالحالة المعروضة لا بمصدر القراءة (UA2 الشكّ ٣).
      sharing();
      fresh(MANAGER, {
        sale_return_detail: (_args, n) => (n <= 2 ? clone(S) : voidedOf(S, 'خطأ في الكمية')),
        void_sale_return: () => voidAnswer(S),
      });
      await mount(`/sales/returns/${S.id}`);
      await voidIt('خطأ في الكمية');
      t.same(
        [named('sale_return_detail').length, textOf('return-status'), disabled('send-image'), disabled('print-sale'), textOf('return-stale'), byAction('return-stale-reread').length],
        [2, 'ملغى', true, true, STALE_FAILED, 1],
        'UA2-1c قراءة بعد الإلغاء تقول «مسجَّل»: الحالة المعروضة ليست «ملغى» فلا إرسال ولا طباعة، والصفحة تقول ذلك وفيها «أعد القراءة»',
      );
      await click(first('return-stale-reread'));
      await settle(20);
      t.same([byAction('return-stale').length, disabled('send-image'), disabled('print-sale')], [0, false, false], 'UA2-1c وبعد قراءة تقول «ملغى» يعودان');
    });

    // ── UA1-2: stale_return والقراءة بعده ──────────────────────────────────────────────────────────────────────────
    await step('UA1-2 stale_return: the sentence and the save wait for a newer invoice', async () => {
      const stale = REF.stale_return;
      let fail = null;
      fresh(MANAGER, {
        sale_detail: (_args, n) => {
          if (n === 1) return clone(FR);
          if (n === 2) {
            return new Promise((_resolve, reject) => {
              fail = reject;
            });
          }
          return clone(less);
        },
        stores_overview: () => clone(STORES),
        record_sale_return: (_args, n) => {
          if (n === 1) throw new m.RejectedError(stale.code, stale.hint);
          return clone(REC.spread);
        },
      });
      await mount(`/sales/${FR.id}`);
      await openReturn();
      await type(first('return-qty', lineAt(0)), '3');
      await save();
      await confirm();
      t.same(
        [named('sale_detail').length, (textOf('return-failed') ?? '').startsWith(stale.hint), byAction('return-reread').length, textOf('return-rereading'), disabled('save-return')],
        [2, true, 0, 'جارٍ قراءة الفاتورة بما بقي منها الآن…', true],
        'UA1-2 الرفض وقراءة الفاتورة في الطريق: جملة الخادم، و«جارٍ قراءة الفاتورة» لا «قُرئت»، و«سجّل المرتجع» معطّل',
      );
      await save();
      t.same([byAction('return-confirm').length, named('record_sale_return').length], [0, 1], 'UA1-2 ولا حفظ قبل أن تُقرأ (لا تأكيد ولا إرسال)');
      fail(new m.UnknownOutcomeError('timeout'));
      await settle(20);
      t.same(
        [byAction('return-reread').length, byAction('return-rereading').length, textOf('return-invoice-failed'), byAction('return-invoice-reread').length, disabled('save-return')],
        [0, 0, 'تعذّرت قراءة الفاتورة بما بقي منها الآن؛ لا يُحفظ المرتجع قبل أن تُقرأ.أعد القراءة', 1, true],
        'UA1-2 القراءة فشلت: «تعذّرت قراءة الفاتورة» و«أعد القراءة»، لا «قُرئت الفاتورة من جديد»، والحفظ معطّل',
      );
      await click(first('return-invoice-reread'));
      await settle(20);
      t.same(
        [named('sale_detail').length, textOf('return-reread'), byAction('return-invoice-failed').length, textOf('return-line-sums', lineAt(0)), disabled('save-return')],
        [3, 'قُرئت الفاتورة من جديد بما بقي منها الآن؛ راجع الكميات ثمّ احفظ.', 0, 'المباع 10 كغم، ورجع منه 3 كغم، وبقي 7 كغم.', false],
        'UA1-2 «أعد القراءة» من النافذة: وصلت فاتورة أحدث، فتقول «قُرئت» والسطر بما بقي، والحفظ يعود',
      );
      await save();
      await confirm();
      t.same(named('record_sale_return').map((args) => args.p_lines?.[0]?.left), ['10.000', '7.000'], 'UA1-2 والحفظ بعدها بالباقي المقروء الآن (left 7)');
    });

    // ── UA1-3: الإلغاء المستعاد ورفضه الأكيد ──────────────────────────────────────────────────────────────────────────
    await step('UA1-3a a restored return void refused for certain', async () => {
      const lot = REF.lot_consumed;
      let n = 0;
      fresh(MANAGER, {
        sale_return_detail: () => clone(S),
        void_sale_return: () => {
          n += 1;
          if (n === 1) throw new m.UnknownOutcomeError('fetch_failed');
          throw new m.RejectedError(lot.code, lot.hint);
        },
      });
      await mount(`/sales/returns/${S.id}`);
      await voidIt('زبون آخر');
      const firstRef = named('void_sale_return')[0]?.p_client_ref;
      await click(buttonNamed('لا، تراجع'));
      await settle(20);
      await click(first('return-void-retry'));
      t.same([first('void-return-reason')?.value, disabled('void-return-reason')], ['زبون آخر', true], 'UA1-3a ضابط: الإلغاء يعود مجمَّداً بسببه');
      await click(first('confirm-void-return'));
      await settle(20);
      t.same(
        [named('void_sale_return')[1]?.p_client_ref === firstRef, first('void-return-reason')?.value, disabled('void-return-reason'), alerts(), store.has(voidKey(S.id))],
        [true, 'زبون آخر', false, [lot.hint], false],
        'UA1-3a الرفض الأكيد: السبب كما أُرسل مفتوحاً، وجملة الخادم لا «اكتب سبب الإلغاء»، والمحفوظ ممحوّ',
      );
      await click(first('confirm-void-return'));
      await settle(20);
      const third = named('void_sale_return')[2];
      t.same([third?.p_reason, Boolean(third?.p_client_ref) && third?.p_client_ref !== firstRef], ['زبون آخر', true], 'UA1-3a والتأكيد بعده بالسبب نفسه ومرجع جديد');
    });

    await step('UA1-3b the invoice void: restored reason, the server sentence, then a missing reason', async () => {
      const has = REF.has_returns;
      const key = m.voidPendingKey('u-manager', 'org-1', P.id);
      fresh(MANAGER, {
        sale_detail: () => clone(P),
        void_sale: () => {
          throw new m.RejectedError(has.code, has.hint);
        },
      });
      // إلغاءٌ أُرسل ولم يُعرف جوابه ثمّ أُعيد تحميل الصفحة: الفاتورة عليها المرتجع SR-2026-0005، فالخادم يرفضه has_returns (رفض الكاتب الحقيقيّ).
      store.set(key, JSON.stringify({ ref: '5e0d1a7e-3b1c-4d2e-9f00-00000000c0de', reason: 'زبون آخر' }));
      await mount(`/sales/${P.id}`);
      await click(first('void-pending-retry'));
      t.same([first('void-sale-reason')?.value, disabled('void-sale-reason')], ['زبون آخر', true], 'UA1-3b ضابط: إلغاء الفاتورة يعود مجمَّداً بسببه');
      await click(first('confirm-void-sale'));
      await settle(20);
      t.same(
        [named('void_sale')[0]?.p_client_ref, first('void-sale-reason')?.value, disabled('void-sale-reason'), alerts(), store.has(key)],
        ['5e0d1a7e-3b1c-4d2e-9f00-00000000c0de', 'زبون آخر', false, [has.hint], false],
        'UA1-3b الرفض الأكيد: السبب باقٍ، وجملة الخادم أوّلاً',
      );
      await type(first('void-sale-reason'), '');
      await click(first('confirm-void-sale'));
      await settle(20);
      t.same([alerts(), named('void_sale').length], [['اكتب سبب الإلغاء.'], 1], 'UA1-3b ثمّ السبب ممحوّ والتأكيد: «اكتب سبب الإلغاء» بلا إرسال');
    });

    // ── UA1-4: الطلب المجمَّد ليس «ما لم يُحفظ» ───────────────────────────────────────────────────────────────────────
    await step('UA1-4 closing a frozen return does not ask to discard it', async () => {
      fresh(MANAGER, {
        sale_detail: () => clone(FR),
        stores_overview: () => clone(STORES),
        record_sale_return: () => {
          throw new m.UnknownOutcomeError('fetch_failed');
        },
      });
      await mount(`/sales/${FR.id}`);
      await openReturn();
      await type(first('return-qty', lineAt(0)), '3');
      await save();
      await confirm();
      t.same([byAction('return-sent').length, store.has(returnKey(FR.id))], [1, true], 'UA1-4 ضابط: مجمَّد ومحفوظ');
      await click(first('dialog-close'));
      await settle(20);
      t.same(
        [byAction('dialog-discard').length, byAction('return-sent').length, store.has(returnKey(FR.id)), byAction('return-pending-banner').length],
        [0, 0, true, 1],
        'UA1-4 «×» يغلق بلا «تجاهل»: الطلب محفوظ، والصفحة تقول إنّه لم يُعرف',
      );
      await unmount();
      forget();
      fresh(MANAGER, { sale_detail: () => clone(FR), stores_overview: () => clone(STORES) });
      await mount(`/sales/${FR.id}`);
      await openReturn();
      await type(first('return-qty', lineAt(0)), '3');
      await click(first('dialog-close'));
      t.eq(byAction('dialog-discard').length, 1, 'UA1-4 ضابط: ما كُتب ولم يُرسل يُسأل عنه');
    });

    // ── S1: جوابٌ لا يُقرأ بعد كتابة ربّما حُفظت ─────────────────────────────────────────────────────────────────────────
    await step('S1a a return answer this app cannot read', async () => {
      // هجرةٌ بعد 0046 تزيد حالةً للمرتجع لا يعرفها محلّل هاتفٍ لم يحدّث تطبيقه، كما زادت 0046 نوعي القيد sale_return/sale_refund فرفضتهما المحلّلات
      // المنشورة (عقد 0046، مراجعة DB-P3): المرتجع سُجّل في الخادم، وجوابه وحده لا يُقرأ (SaleShapeError في parseSaleReturn).
      const newer = { ...clone(REC.spread), status: 'pending' };
      fresh(MANAGER, { sale_detail: () => clone(FR), stores_overview: () => clone(STORES), record_sale_return: () => clone(newer) });
      await mount(`/sales/${FR.id}`);
      await openReturn();
      await type(first('return-qty', lineAt(0)), '3');
      await save();
      await confirm();
      const one = named('record_sale_return')[0];
      const kept = JSON.parse(store.get(returnKey(FR.id)) ?? 'null');
      t.same(
        [byAction('return-sent').length, byAction('return-failed').length, kept?.request?.clientRef === one?.p_client_ref, textOf('save-return')],
        [1, 0, true, 'أعد المحاولة'],
        'S1a جواب لا يُقرأ: نتيجة مجهولة، فالطلب مجمَّد محفوظ بمرجعه، لا «لم يُحفظ» يُمحى بعده',
      );
      await save();
      const two = named('record_sale_return')[1];
      t.same(
        [two?.p_client_ref === one?.p_client_ref, two?.p_return_id === one?.p_return_id, byAction('op-retry-unknown').length, store.has(returnKey(FR.id))],
        [true, true, 1, true],
        'S1a والإعادة بالمرجع والمعرّف نفسيهما (الخادم يعيد النتيجة الأولى فلا يُسجَّل مرّتين)، والطلب باقٍ',
      );
    });

    // ── S2 وUA2-S1: «أين ذهب ما طُرح» ───────────────────────────────────────────────────────────────────────────────
    const R2 = 'c2a6f0d4-5e1b-4a7c-9d3e-0b4f6a8c2e10';
    const APPLIED = 'ما طُرح بالمرتجع SR-2026-0006 من حساب «مزرعة النور»';
    await step('S2 applied rows with the same document and day', async () => {
      // مرتجعٌ آخر لهذا الزبون (SR-2026-0012) ردّ له 2,000 نقداً من صندوقين ثمّ أُلغي: ما رُدّ لزبون باسمه يبقى عليه ديناً (void_sale_return، P5)، فقيدا الردّ
      // قائمان بالمستند واليوم نفسيهما (payout | sale_return)، وطُرح منهما بهذا المرتجع؛ ثمّ ألغى جهاز آخر الفاتورة FD-2026-0002 (بعد مرتجعها) فرجع ما طُرح
      // منها رصيداً للزبون (لا دين مفتوح غيرها). والمجموع 6,000 في الجوابين.
      const payout = (amount) => ({ kind: 'payout', amount, doc_id: R2, doc_no: 'SR-2026-0012', on_date: '2026-12-09', doc_kind: 'sale_return' });
      const before = { ...clone(S), applied: [{ ...clone(S.applied[0]), amount: '2000' }, payout('1000'), payout('1000'), clone(S.applied[1])] };
      const after = { ...clone(S), applied: [payout('1000'), payout('1000'), clone(S.applied[1])], left_credit: '2000' };
      fresh(MANAGER, {
        sale_return_detail: (_args, n) => (n === 1 ? before : after),
        void_sale_return: () => {
          throw new m.UnknownOutcomeError('fetch_failed');
        },
      });
      await mount(`/sales/returns/${S.id}`);
      t.eq(rowsOf(APPLIED).length, 4, 'S2 ضابط: أربعة سطور، اثنان منها بالمستند واليوم نفسيهما');
      await voidIt('زبون آخر');
      await click(buttonNamed('لا، تراجع'));
      await settle(20);
      t.same(
        [named('sale_return_detail').length, rowsOf(APPLIED), textOf('return-left-credit')],
        [2, [['SR-2026-0012', '09/12/2026', '1,000'], ['SR-2026-0012', '09/12/2026', '1,000'], ['FD-2026-0003', '10/12/2026', '2,000']], 'بقي رصيداً للزبون: 2,000 دينار'],
        'S2 بعد القراءة من جديد: كلّ سطر مرّة (لا سطر يتيم من مفتاح مكرّر)',
      );
    });

    await step('UA2-S1 every applied document that has a page is a link', async () => {
      // الجهة تبيعنا وتشتري منّا في الدفتر نفسه، فطُرح من قيودها المدينة كلّها بترتيب أيّامها: سندُ صرفٍ بلا مستند (رقمه PY، وصفحته بمعرّف القيد الذي لا
      // يرسله القارئ)، ومرتجعٌ إليها (supplier_return)، ودفعةُ شراءٍ أُلغي فبقيت عليها (payout | receipt، 0009)، وردُّ مرتجعٍ آخر أُلغي (payout | sale_return)،
      // ثمّ فاتورة هذا المرتجع. والمجموع 6,000.
      const RT = '7b1d2f3a-4c5e-4f60-8a1b-2c3d4e5f6a70';
      const PU = '9c8b7a6f-5e4d-4c3b-8a2f-1e0d9c8b7a60';
      const variant = {
        ...clone(S),
        applied: [
          { kind: 'payout', amount: '1000', doc_id: null, doc_no: 'PY-2026-0003', on_date: '2026-12-05', doc_kind: null },
          { kind: 'supplier_return', amount: '1500', doc_id: RT, doc_no: 'RT-2026-0002', on_date: '2026-12-06', doc_kind: 'supplier_return' },
          { kind: 'payout', amount: '1000', doc_id: PU, doc_no: 'PU-2026-0004', on_date: '2026-12-07', doc_kind: 'receipt' },
          { kind: 'payout', amount: '500', doc_id: R2, doc_no: 'SR-2026-0012', on_date: '2026-12-09', doc_kind: 'sale_return' },
          clone(S.applied[1]),
        ],
      };
      fresh(MANAGER, { sale_return_detail: () => clone(variant) });
      await mount(`/sales/returns/${S.id}`);
      const self = back(`/sales/returns/${S.id}`);
      t.same(
        [rowsOf(APPLIED).map((row) => row[0]), byAction('applied-doc').map((n) => n.getAttribute('href'))],
        [
          ['PY-2026-0003', 'RT-2026-0002', 'PU-2026-0004', 'SR-2026-0012', 'FD-2026-0003'],
          [`/inventory/supplier-returns/${RT}?back=${self}`, `/inventory/receipts/${PU}?back=${self}`, `/sales/returns/${R2}?back=${self}`, `/sales/${S.applied[1].doc_id}?back=${self}`],
        ],
        'UA2-S1 مرتجع المورّد والشراء والمرتجع الآخر والفاتورة روابط إلى صفحاتها برجوعها إلى المرتجع، والسند بلا مستند برقمه',
      );
    });

    // ── UA2-2: «⋯» فوق الشريط السفليّ ───────────────────────────────────────────────────────────────────────────────
    await step('UA2-2 «⋯» opens upward when the bottom bar would cover it', async () => {
      const proto = Element.prototype;
      const had = Object.getOwnPropertyDescriptor(proto, 'getBoundingClientRect');
      const query = globalThis.document.querySelector;
      const height = Object.getOwnPropertyDescriptor(globalThis.window, 'innerHeight');
      let top = 600;
      // هاتف 390×740: الشريط السفليّ من 676، و«⋯» (44) في صفّ الأفعال، والقائمة ببندين (108) تُرسم تحته أوّلاً.
      const bar = { getBoundingClientRect: () => rect(676, 64) };
      try {
        proto.getBoundingClientRect = function getBoundingClientRect() {
          if (this.getAttribute('data-action') === 'sale-more') return rect(top, 44);
          if (this.getAttribute('role') === 'menu') return rect(top + 50, 108);
          return rect(0, 0);
        };
        globalThis.document.querySelector = (selector) => (selector === '[data-bottom-bar]' ? bar : null);
        globalThis.window.innerHeight = 740;
        fresh(MANAGER, { sale_detail: () => clone(FR) });
        await mount(`/sales/${FR.id}`);
        await click(first('sale-more'));
        const low = all().find((n) => n.getAttribute('role') === 'menu') ?? null;
        t.same([menuItems(), low?.hasAttribute('data-up')], [['correct-sale', 'void-sale'], true], 'UA2-2 «⋯» فوق الشريط بقليل: القائمة تنفتح فوقه لا تحت الشريط');
        await click(first('sale-more'));
        top = 300;
        await click(first('sale-more'));
        const high = all().find((n) => n.getAttribute('role') === 'menu') ?? null;
        t.same([menuItems().length, high?.hasAttribute('data-up')], [2, false], 'UA2-2 ضابط: ما تحته يتّسع لها، فتنفتح تحته كما كانت');
      } finally {
        if (had) Object.defineProperty(proto, 'getBoundingClientRect', had);
        else delete proto.getBoundingClientRect;
        globalThis.document.querySelector = query;
        if (height) Object.defineProperty(globalThis.window, 'innerHeight', height);
        else delete globalThis.window.innerHeight;
      }
    });

    // ── UA2-3 وUA2-4: صفحة الفاتورة ────────────────────────────────────────────────────────────────────────────────
    const previousOf = (node) => {
      const kids = node?.parentNode?.children ?? [];
      return kids[kids.indexOf(node) - 1] ?? null;
    };
    await step('UA2-3 no empty wrapper above the actions without a correction', async () => {
      fresh(MANAGER, { sale_detail: () => clone(FR) });
      await mount(`/sales/${FR.id}`);
      t.eq(previousOf(first('sale-actions'))?.getAttribute('data-action') ?? null, 'sale-head', 'UA2-3 فاتورة بلا تصحيح: الأفعال بعد بطاقتها مباشرةً، بلا غلاف فارغ يزيد فجوة');
      await unmount();
      const N = D.corrected_new;
      fresh(MANAGER, { sale_detail: () => clone(N) });
      await mount(`/sales/${N.id}`);
      const wrap = previousOf(first('sale-actions'));
      t.same([wrap?.getAttribute('class'), byAction('sale-corrects', wrap).length], ['print:hidden', 1], 'UA2-3 ضابط: فاتورة تصحيح: جملة التصحيح قبل الأفعال');
    });

    await step('UA2-4 a return number in the void sentence keeps its hyphen', async () => {
      fresh(MANAGER, { sale_detail: () => clone(P) });
      await mount(`/sales/${P.id}`);
      t.same(
        descendants(first('void-block') ?? body()).filter((n) => n.localName === 'bdi').map((n) => [n.textContent, n.getAttribute('class')]),
        [['SR-2026-0005', 'sale-nowrap']],
        'UA2-4 رقم المرتجع في جملة المنع لا ينكسر عند شرطته (sale-nowrap)',
      );
    });
  } catch (error) {
    t.ok(false, `رمى خارج الخطوات: ${error?.stack ?? error}`);
  } finally {
    if (root && m) {
      const mounted = root;
      root = null;
      m.flushSync(() => mounted.unmount());
    }
    restoreDom();
    for (const [key, desc] of [['sessionStorage', saved.session], ['localStorage', saved.local], ['navigator', saved.navigator]]) {
      if (desc) Object.defineProperty(globalThis, key, desc);
      else delete globalThis[key];
    }
    if (saved.clone) Object.defineProperty(Element.prototype, 'cloneNode', saved.clone);
    else delete Element.prototype.cloneNode;
    if (saved.textClone) Object.defineProperty(Text.prototype, 'cloneNode', saved.textClone);
    else delete Text.prototype.cloneNode;
    delete globalThis.__ux;
  }
}
