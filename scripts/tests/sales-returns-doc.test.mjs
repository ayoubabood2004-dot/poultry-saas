// مرتجع البيع في صفحة الفاتورة ونافذته وصفحته (عقد شاشات 0046 «أ»، docs/plans/0046/screens-0046.md؛ كلمة المالك 2026-11-17: «المرتجع … على الفاتورة
// كلّها أو جزء منها، والبضاعة للمخزن بكلفتها، والمال يُطرح من الدين أو يُردّ نقداً من صندوق»).
// react-dom الحقيقي على DOM صغير (dom.mjs) يشغّل مسارات المبيعات الحقيقية (SalesRoutes)، وrepo الحقيقي على core بديل يجيب بأجوبة القاعدة الحقيقية
// (fixtures/sales-0046.json من supabase/tests/sale-returns.test بـSALES_RETURNS_SAMPLES_OUT=1، واليوم المثبَّت 2026-12-11).
// D صفحة الفاتورة: «مرتجع» حين can_return وإلّا جملة return_block (لا للدور ولا للملغاة)، و«المُرجَع» في الإيصال، وجدول «المرتجعات» بروابطه،
//   و«صحّح الفاتورة» أوّل «⋯» قبل «ألغِ الفاتورة»، وجملة has_returns تسمّي المرتجعات القائمة، ورابطا التصحيح، وجواب ما قبل 0046 كما كان.
// R نافذة المرتجع: المباع وما رجع وما بقي لكلّ سطر، والكمية بوحدة السطر و«الكلّ» والمبلغ حيّاً من مرآة الخادم وخطؤها بالفصحى، والسطر المعطّل بجملته،
//   والمال (يُطرح من الدين افتراضاً، أو يُردّ نقداً من صناديق حتى خمسة، والزبون النقديّ كلّه)، واليوم ولا قبل البيع، والقراءة قبل الحفظ من نسخة الجهاز،
//   والتأكيد يسمّي البضاعة والدين والصناديق، والرفض الأكيد يبقي الخانات، والنتيجة المجهولة مجمَّدة محفوظة تُعاد بمرجعها.
// P صفحة المرتجع: الإيصال والسطور والكلفة والمجاميع و«أين ذهب ما طُرح»، والصورة وPDF والورقة، و«⋯ ألغِ المرتجع» بسببه وجملة ما يمنعه، والنتيجة المجهولة.
// RT المساران: returns/:id وreturns قبل :id.
// كلّ خطوة فشلت على e96083a (أساس الشاشات بعد مراجعة القاعدة، قبل هذه الشاشات): الحزمة لا تستورد ملفّاً جديداً، فمفاتيح الحفظ مكتوبة هنا نصّاً.
import { build } from 'esbuild';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { descendants, Element, fire, installDom, settle, Text } from './dom.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const fixture = (name) => JSON.parse(readFileSync(path.join(ROOT, 'scripts', 'tests', 'fixtures', name), 'utf8'));
const F = fixture('sales-0046.json');
const R33 = fixture('sales-0033.json');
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
    name: 'returns-stubs',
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
    "export { MemoryRouter, Routes, Route, useLocation, useNavigate } from 'react-router-dom';",
    "export { SalesRoutes } from './src/pages/inventory/StockRoutes.tsx';",
    "export { voidPendingKey } from './src/pages/sales/SaleVoidDialog.tsx';",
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
  return import(`data:text/javascript;base64,${Buffer.from(`${result.outputFiles[0].text}\n// sales-returns-doc bundle\n`).toString('base64')}`);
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
const choose = async (select, value) => {
  if (!select) throw new Error('no select');
  select.value = value;
  fire(select, 'change');
  await settle();
};
const tableOf = (caption) => all().find((n) => n.localName === 'table' && descendants(n).some((c) => c.localName === 'caption' && c.textContent === caption)) ?? null;
const sectionOf = (table, tag) => (table ? table.children.find((n) => n.localName === tag) : null);
const headersOf = (caption) => (tableOf(caption) ? descendants(tableOf(caption)).filter((n) => n.localName === 'th' && n.getAttribute('scope') === 'col').map((n) => n.textContent) : null);
const rowsOf = (caption) => (sectionOf(tableOf(caption), 'tbody')?.children ?? []).filter((n) => n.localName === 'tr').map((tr) => tr.children.map((td) => td.textContent));
const footOf = (caption) => (sectionOf(tableOf(caption), 'tfoot')?.children ?? []).filter((n) => n.localName === 'tr').map((tr) => tr.children.map((td) => td.textContent));
/** النافذة العليا (التأكيد فوق النموذج). */
const dialog = () => all().filter((n) => n.getAttribute('role') === 'dialog').at(-1) ?? null;
const titleOf = () => (dialog() ? (descendants(dialog()).find((n) => n.localName === 'h2')?.textContent ?? null) : null);
const alerts = (scope = dialog()) => (scope ? descendants(scope).filter((n) => n.getAttribute('role') === 'alert').map((n) => n.textContent) : []);
const labelled = (label, scope = dialog()) => {
  const nodes = scope ? descendants(scope) : [];
  const id = nodes.find((n) => n.localName === 'label' && n.textContent === label)?.getAttribute('for');
  return id ? (nodes.find((n) => n.localName !== 'label' && n.getAttribute('id') === id) ?? null) : null;
};
const radio = (label) => all().find((n) => n.getAttribute('role') === 'radio' && n.textContent === label) ?? null;
const buttonNamed = (label) => all().find((n) => n.localName === 'button' && n.textContent === label) ?? null;
const menuItems = () => all().filter((n) => n.getAttribute('role') === 'menuitem').map((n) => [n.getAttribute('data-action'), n.textContent]);
const lineAt = (index) => byAction('return-line')[index] ?? null;
const legAt = (index) => byAction('refund-leg')[index] ?? null;
const legInput = (leg) => (leg ? (descendants(leg).find((n) => n.localName === 'input') ?? null) : null);
/** خيارات القائمة المختارة كما رسمها React (أوّل رسم: واحد). */
const selected = (select) => (select ? select.options.filter((option) => option.selected).map((option) => option.value) : null);
const hrefIn = (node) => (node ? (descendants(node).find((n) => n.localName === 'a')?.getAttribute('href') ?? null) : null);
const ltrNumbers = (node) => (node ? descendants(node).filter((n) => n.localName === 'bdi' && n.getAttribute('dir') === 'ltr').map((n) => n.textContent) : []);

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
/** الصناديق بمعرّفاتها في العيّنات (تتغيّر بكلّ توليد): المصرف أوّلاً، فصندوق الفاتورة (الصندوق) ليس أوّل القائمة. */
const boxId = (name) => [...F.sale_detail.walk_in.payments, ...F.sale_return_detail.two_boxes.refunds].find((leg) => leg.cash_account_name === name).cash_account_id;
const BOX = { bank: boxId('المصرف'), till: boxId('الصندوق'), wallet: boxId('المحفظة') };
const BOXES = [
  { id: BOX.bank, name: 'المصرف' },
  { id: BOX.till, name: 'الصندوق' },
  { id: BOX.wallet, name: 'المحفظة' },
];
/** مفاتيح الحفظ خارج النافذة (عقد «أ»: المستخدم والمنشأة والشيء). */
const returnKey = (saleId) => `sales.return.pending:u-manager:org-1:${saleId}`;
const voidKey = (returnId) => `sales.return.void.pending:u-manager:org-1:${returnId}`;
const back = (to) => encodeURIComponent(to);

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
    const fresh = (who, rpcs = {}, calls = {}) => {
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
          const handler = calls[name];
          if (!handler) return new Promise(() => {});
          return Promise.resolve().then(() => handler(args));
        },
        async toBlob(node, options) {
          captures.push({ node, options });
          return new Blob(['png'], { type: 'image/png' });
        },
      };
    };
    const named = (fn) => log.filter(([name]) => name === fn).map(([, args]) => args);
    const where = () => globalThis.__ux.location;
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
    const step = async (label, fn) => {
      store.clear();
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
    const sayings = () => (first('return-confirm') ? first('return-confirm').children.map((n) => n.textContent) : null);

    // ── D: صفحة الفاتورة ────────────────────────────────────────────────────────────────────────────────────────────
    const P = D.partial;
    const RET5 = P.returns[0].id;
    await step('D1 return button, returned amount, returns list', async () => {
      fresh(MANAGER, { sale_detail: () => clone(P) });
      await mount(`/sales/${P.id}`);
      t.same(
        [byAction('return-sale', first('sale-actions')).length, textOf('return-sale'), byAction('return-block').length],
        [1, 'مرتجع', 0],
        'D1 «مرتجع» بين أفعال الفاتورة حين can_return، بلا جملة منع',
      );
      t.eq(textOf('sale-returned'), 'المُرجَع منها: 6,000 دينار', 'D1 «المُرجَع منها» في الإيصال من returned_total');
      const caption = 'مرتجعات الفاتورة FD-2026-0002';
      t.same(
        [headersOf(caption), rowsOf(caption)],
        [['المرتجع', 'المبلغ', 'رُدّ نقداً'], [['SR-2026-000509/12/2026', '6,000', '3,500']]],
        'D1 جدول «المرتجعات»: الرقم ويومه تحته، والمبلغ، وما رُدّ منه نقداً',
      );
      const link = first('open-return');
      t.same(
        [link?.getAttribute('href'), ltrNumbers(link)],
        [`/sales/returns/${RET5}?back=${back(`/sales/${P.id}`)}`, ['SR-2026-0005']],
        'D1 الرقم رابط إلى صفحة المرتجع (رجوعها إلى الفاتورة) في <bdi dir="ltr">',
      );
      t.same(
        [textOf('void-block'), ltrNumbers(first('void-block')), byAction('sale-more').length],
        ['لا تُلغى هذه الفاتورة ولا تُصحَّح الآن: عليها المرتجع SR-2026-0005؛ ألغِ المرتجع أوّلاً ثمّ الفاتورة.', ['SR-2026-0005'], 0],
        'D1 has_returns بمرتجع واحد: الجملة تسمّيه (مكان «⋯»)',
      );
      await click(link);
      t.same([where(), named('sale_return_detail').map((args) => args.p_return)], [`/sales/returns/${RET5}?back=${back(`/sales/${P.id}`)}`, [RET5]], 'D1 الرابط يفتح صفحة المرتجع بمعرّفه');
      await unmount();
      // رجوع الفاتورة يُحمل إلى المرتجع: رجوعه إليها كما فُتحت.
      fresh(MANAGER, { sale_detail: () => clone(P) });
      await mount(`/sales/${P.id}?back=%2Fsales`);
      t.eq(first('open-return')?.getAttribute('href'), `/sales/returns/${RET5}?back=${back(`/sales/${P.id}?back=${back('/sales')}`)}`, 'D1 والفاتورة المفتوحة من القائمة: المرتجع يرجع إليها برجوعها');
      await unmount();
      // ضابط: جواب قاعدة قبل 0046 (لا can_return ولا returns) يُعرض كما كان.
      const OLD = R33.sale_detail.owner_multi;
      fresh(MANAGER, { sale_detail: () => clone(OLD) });
      await mount(`/sales/${OLD.id}`);
      t.same(
        ['return-sale', 'return-block', 'sale-returned', 'sale-returns', 'sale-corrects', 'sale-corrected-by'].map((name) => byAction(name).length),
        [0, 0, 0, 0, 0, 0],
        'D1 ضابط: جواب ما قبل 0046 بلا «مرتجع» ولا جملة ولا مرتجعات ولا روابط تصحيح',
      );
    });

    await step('D2 why no return', async () => {
      const fixed = (block) => ({ ...clone(D.fresh), can_return: false, return_block: block });
      const cases = [
        ['item_archived', D.archived_item, 'موادّ هذه الفاتورة التي لم ترجع مؤرشفة؛ أعِدها من الأرشيف ليُرجَع منها.'],
        ['warehouse_archived', D.archived_store, 'لا يُسجَّل على هذه الفاتورة مرتجع الآن: مخزنها «مخزن الوقود» مؤرشف؛ أعِده من الأرشيف ليُرجَع إليه.'],
        ['nothing_left', D.fully_returned, 'رجع كلّ ما في هذه الفاتورة بمرتجعات سابقة، فلا يبقى منها ما يُرجَع.'],
        ['out_of_scope', fixed('out_of_scope'), 'لا يُسجَّل على هذه الفاتورة مرتجع من هنا: مخزنها أو دفترها لا يصل إليه حسابك.'],
        ['period_locked', fixed('period_locked'), 'لا يُسجَّل على هذه الفاتورة مرتجع الآن: الفترة مقفلة، فتُفتح أوّلاً.'],
        ['forbidden', fixed('forbidden'), null],
        ['already_void', D.voided, null],
        ['before 0046', R33.sale_detail.owner_multi, null],
      ];
      const seen = [];
      for (const [name, answer] of cases) {
        fresh(MANAGER, { sale_detail: () => clone(answer) });
        await mount(`/sales/${answer.id}`);
        seen.push([name, byAction('return-sale').length, textOf('return-block')]);
        await unmount();
      }
      t.same(
        seen,
        cases.map(([name, , sentence]) => [name, 0, sentence]),
        'D2 لا «مرتجع» وجملة سببه بترتيب فحوص الكاتب (المادّة والمخزن المؤرشفان باسمه، ولا باقٍ، والنطاق، والفترة)؛ والدور والملغاة وجواب ما قبل 0046 بلا جملة',
      );
    });

    await step('D3 has_returns names the live returns', async () => {
      const FULL = D.fully_returned;
      fresh(MANAGER, { sale_detail: () => clone(FULL) });
      await mount(`/sales/${FULL.id}`);
      t.same(
        [textOf('void-block'), ltrNumbers(first('void-block'))],
        ['لا تُلغى هذه الفاتورة ولا تُصحَّح الآن: عليها المرتجعات SR-2026-0002، SR-2026-0003، SR-2026-0004؛ ألغِ المرتجعات أوّلاً ثمّ الفاتورة.', ['SR-2026-0002', 'SR-2026-0003', 'SR-2026-0004']],
        'D3 عليها ثلاثة مرتجعات قائمة: الجملة تسمّيها كلّها، كلٌّ في <bdi>، والملغى SR-2026-0001 لا يُسمّى',
      );
      t.same(
        rowsOf('مرتجعات الفاتورة FD-2026-0001'),
        [
          ['SR-2026-0001 ملغى09/12/2026', '34,349', ''],
          ['SR-2026-000209/12/2026', '34,350', ''],
          ['SR-2026-000311/12/2026', '70,877', '15,000'],
          ['SR-2026-000411/12/2026', '2,905', ''],
        ],
        'D3 المرتجعات كلّها بترتيب الخادم، والملغى بشريحة «ملغى»، و«رُدّ نقداً» لمن رُدّ له',
      );
      t.same([byAction('return-void-chip').length, textOf('sale-returned')], [1, 'المُرجَع منها: 108,132 دينار'], 'D3 «المُرجَع» من الخادم (القائمة وحدها لا تُجمع)');
      await unmount();
      fresh(MANAGER, { sale_detail: () => ({ ...clone(D.pieces), returns: [] }) });
      await mount(`/sales/${D.pieces.id}`);
      t.eq(textOf('void-block'), 'لا تُلغى هذه الفاتورة ولا تُصحَّح الآن: عليها مرتجع؛ ألغِ المرتجع أوّلاً ثمّ الفاتورة.', 'D3 has_returns بلا مرتجع قائم في القراءة: الجملة بلا رقم');
    });

    await step('D4 «صحّح الفاتورة» first in «⋯»', async () => {
      const FR = D.fresh;
      const href = `/sales/new?correct=${FR.id}&back=${back(`/sales/${FR.id}`)}`;
      fresh(MANAGER, { sale_detail: () => clone(FR) });
      await mount(`/sales/${FR.id}`);
      await click(first('sale-more'));
      t.same(menuItems(), [['correct-sale', 'صحّح الفاتورة'], ['void-sale', 'ألغِ الفاتورة']], 'D4 «⋯»: «صحّح الفاتورة» قبل «ألغِ الفاتورة»');
      t.same([first('correct-sale')?.getAttribute('href'), globalThis.document.activeElement?.getAttribute('data-action')], [href, 'correct-sale'], 'D4 «صحّح» رابط الفاتورة الجديدة منسوخةً منها، والتركيز عليه حين تُفتح القائمة');
      fire(globalThis.document, 'keydown', { key: 'ArrowDown' });
      await settle();
      t.eq(globalThis.document.activeElement?.getAttribute('data-action'), 'void-sale', 'D4 السهم ينقل إلى «ألغِ الفاتورة»');
      await click(first('correct-sale'));
      t.same([where(), menuItems().length], [href, 0], 'D4 «صحّح» يفتح الفاتورة الجديدة بالتصحيح ورجوعها إلى هذه');
      await unmount();
      // إلغاء لم يُعرف جوابه: قد تكون أُلغيت، فلا «صحّح»، و«ألغِ» يعيده.
      fresh(MANAGER, { sale_detail: () => clone(FR) });
      store.set(m.voidPendingKey('u-manager', 'org-1', FR.id), JSON.stringify({ ref: 'ref-void-1', reason: 'خطأ' }));
      await mount(`/sales/${FR.id}`);
      await click(first('sale-more'));
      t.same([menuItems().map(([action]) => action), byAction('void-pending-banner').length], [['void-sale'], 1], 'D4 والإلغاء معلَّق: «⋯» فيها «ألغِ الفاتورة» وحدها');
      await unmount();
      // ضابط: جواب ما قبل 0046 (لا correct_sale في قاعدته): «ألغِ» وحدها كما كانت.
      const OLD = R33.sale_detail.owner_multi;
      fresh(MANAGER, { sale_detail: () => clone(OLD) });
      await mount(`/sales/${OLD.id}`);
      await click(first('sale-more'));
      t.same(menuItems(), [['void-sale', 'ألغِ الفاتورة']], 'D4 ضابط: جواب ما قبل 0046 بلا «صحّح»');
    });

    await step('D5 correction links', async () => {
      const NEW = D.corrected_new;
      const OLD = D.corrected_old;
      fresh(MANAGER, { sale_detail: (args) => clone(args.p_sale === OLD.id ? OLD : NEW) });
      await mount(`/sales/${NEW.id}`);
      t.same(
        [textOf('sale-corrects'), hrefIn(first('sale-corrects')), ltrNumbers(first('sale-corrects'))],
        ['هذه تصحيح للفاتورة FD-2026-0011، وأُلغيت تلك بحفظ هذه.', `/sales/${OLD.id}`, ['FD-2026-0011']],
        'D5 الفاتورة المصحِّحة تقول إنّها تصحيح للقديمة برابطها',
      );
      await click(descendants(first('sale-corrects')).find((n) => n.localName === 'a'));
      t.same(
        [where(), named('sale_detail').map((args) => args.p_sale), textOf('sale-status'), textOf('sale-corrected-by'), hrefIn(first('sale-corrected-by'))],
        [`/sales/${OLD.id}`, [NEW.id, OLD.id], 'ملغاة', 'صُحّحت هذه الفاتورة بالفاتورة FD-2026-0013.', `/sales/${NEW.id}`],
        'D5 الرابط يفتح القديمة (تُقرأ من جديد بمعرّفها): ملغاة، وصُحّحت بالجديدة برابطها',
      );
      t.same([byAction('return-sale').length, byAction('return-block').length], [0, 0], 'D5 والقديمة الملغاة بلا «مرتجع» ولا جملة');
    });

    await step('D6 walk-in invoice with a voided return', async () => {
      const W = D.walk_in;
      fresh(MANAGER, { sale_detail: () => clone(W) });
      await mount(`/sales/${W.id}`);
      t.same(
        [byAction('return-sale').length, byAction('sale-returned').length, rowsOf('مرتجعات الفاتورة MD-2026-0001'), byAction('void-block').length],
        [1, 0, [['SR-2026-0008 ملغى11/12/2026', '4,500', '4,500']], 0],
        'D6 مرتجع ملغى لا يمنع: «مرتجع» باقٍ، ولا «المُرجَع» (returned_total صفر)، والملغى في القائمة بشريحته',
      );
      await click(first('sale-more'));
      t.same(menuItems().map(([action]) => action), ['correct-sale', 'void-sale'], 'D6 وتُصحَّح وتُلغى');
    });

    await step('D7 a revaluation or a count after the sale', async () => {
      const seen = [];
      for (const block of ['lot_consumed', 'count_superseded']) {
        fresh(MANAGER, { sale_detail: () => ({ ...clone(D.fresh), can_void: false, void_block: block }) });
        await mount(`/sales/${D.fresh.id}`);
        seen.push([block, byAction('sale-more').length, byAction('return-sale').length, textOf('void-block')]);
        await unmount();
      }
      t.same(
        seen,
        [
          ['lot_consumed', 0, 1, 'لا تُلغى هذه الفاتورة ولا تُصحَّح الآن: صُحّح بعد البيع سعر شراءٍ سُحبت منه بضاعتها. ألغِ تصحيح السعر أوّلاً.'],
          ['count_superseded', 0, 1, 'لا تُلغى هذه الفاتورة ولا تُصحَّح الآن: جُردت مادّةٌ منها بجردٍ معتمد في يوم البيع أو بعده. ألغِ الجرد أوّلاً، أو سجّل مرتجعاً بما رجع.'],
        ],
        'D7 تصحيح سعرٍ أو جردٌ معتمد بعد البيع (مراجعة القاعدة 2026-12-11): لا «⋯» (لا «صحّح» ولا «ألغِ») وجملة ما يُلغى أوّلاً، و«مرتجع» باقٍ',
      );
    });

    await step('D8 what returns took off the debt is not paid', async () => {
      // return_credit (0046) بأجوبة القاعدة الحقيقية: fully_returned (دُفع 10,000 ورُدّ أكثر منه نقداً، وطُرح 93,132 وبقي 5,000)، وpieces (دين طُرح
      // منه مرتجع 6,000 ولم يُدفع شيء)، وsettled_by_return (فاتورة لزبون له رصيد مرتجع سابق طُرح منها كلّها)، وfresh (دين بلا مرتجع).
      const seen = {};
      for (const [name, answer] of [['fully_returned', D.fully_returned], ['pieces', D.pieces], ['settled', D.settled_by_return], ['fresh', D.fresh]]) {
        fresh(MANAGER, { sale_detail: () => clone(answer) });
        await mount(`/sales/${answer.id}`);
        seen[name] = [textOf('sale-status'), textOf('sale-paid-sofar'), textOf('sale-credited'), textOf('sale-open'), textOf('sale-paid-all')];
        await unmount();
      }
      t.same(seen, {
        fully_returned: ['جزء مدفوع', '10,000', '93,132', '5,000', null],
        pieces: ['بالدين', '0', '6,000', '12,000', null],
        settled: ['سُوّيت بمرتجع', '0', '3,000', null, 'لا باقي عليها'],
        fresh: ['بالدين', '0', null, '41,000', null],
      }, 'D8 «المدفوع» = الصافي − الباقي − ما طرحته المرتجعات، و«طُرح بالمرتجع» جزء وحده، والحالة منهما (لا «مدفوعة» لما سوّاه المرتجع)');
    });

    await step('D8b the bar: paid, then what returns took off, then the rest', async () => {
      // الشريط أخضر للمدفوع على أرضيّة صفراء هي «الباقي»؛ وما طرحه المرتجع جزءٌ ثانٍ بلونه (صور الهاتف 0046: فاتورة سوّاها المرتجع كلّها كان شريطها أصفر كلّه
      // كأنّها باقية كلّها، وحالتها «لا باقي عليها»). عرض كلّ جزء بأعشار النسبة نزولاً، فمجموعهما لا يزيد على الشريط.
      const seen = {};
      for (const [name, answer] of [['fully_returned', D.fully_returned], ['pieces', D.pieces], ['settled', D.settled_by_return], ['fresh', D.fresh]]) {
        fresh(MANAGER, { sale_detail: () => clone(answer) });
        await mount(`/sales/${answer.id}`);
        const box = first('sale-paybox');
        const bar = box ? [...box.childNodes].find((node) => node.nodeType === 1) : null;
        seen[name] = bar ? [...bar.childNodes].filter((node) => node.nodeType === 1).map((span) => [span.getAttribute('data-part'), span.style.width]) : null;
        await unmount();
      }
      t.same(seen, {
        fully_returned: [[null, '9.2%'], ['credited', '86.1%']],
        pieces: [[null, '0%'], ['credited', '33.3%']],
        settled: [[null, '0%'], ['credited', '100%']],
        fresh: [[null, '0%']],
      }, 'D8b ما طرحه المرتجع جزءٌ في الشريط بعد المدفوع (لا أرضيّة «الباقي»)، وبلا مرتجع جزءٌ واحد كما كان');
    });

    // ── R: نافذة المرتجع ────────────────────────────────────────────────────────────────────────────────────────────
    const FR = D.fresh;
    await step('R1 lines: sold, left, qty in the line unit, «الكلّ», live amount', async () => {
      fresh(MANAGER, { sale_detail: () => clone(FR), stores_overview: () => clone(STORES) });
      await mount(`/sales/${FR.id}`);
      await openReturn();
      t.eq(titleOf(), 'مرتجع على الفاتورة FD-2026-0010', 'R1 عنوان النافذة برقم الفاتورة');
      const [one, two] = [lineAt(0), lineAt(1)];
      t.same(
        [textOf('return-line-sums', one), textOf('return-line-sums', two)],
        ['المباع 10 كغم، ولم يرجع منه شيء.', 'المباع 1 كيس 50 كغم، ولم يرجع منه شيء.'],
        'R1 لكلّ سطر المباع بوحدته',
      );
      t.same(
        [one, two].map((line) => descendants(line).find((n) => n.localName === 'label')?.textContent),
        ['الكمية الراجعة (كغم)', 'الكمية الراجعة (كيس 50 كغم)'],
        'R1 الكمية بوحدة السطر',
      );
      await type(first('return-qty', one), '3');
      t.same([textOf('return-amount', one), textOf('return-total')], ['= 1,800 دينار', 'قيمة المرتجع: 1,800 دينار'], 'R1 «3 كغم» من الباقي 10 بصافيه 6,000 = 1,800 حيّاً (مرآة الخادم)');
      await click(first('return-all', two));
      t.same(
        [first('return-qty', two)?.value, textOf('return-amount', two), textOf('return-total')],
        ['1', '= 35,000 دينار', 'قيمة المرتجع: 36,800 دينار'],
        'R1 «الكلّ» يكتب الباقي (1 كيس) ومبلغه الباقي كلّه، والمجموع',
      );
      await type(first('return-qty', one), '11');
      t.same([alerts(one), textOf('return-total')], [['بقي 10 كغم فقط؛ اكتب الباقي أو أقلّ منه.'], 'قيمة المرتجع: 35,000 دينار'], 'R1 أكثر من الباقي: الخطأ بالفصحى عند الخانة، والمجموع بلا السطر');
      await type(first('return-qty', one), '0');
      t.same(alerts(one), ['اكتب كمية أكبر من صفر.'], 'R1 الصفر');
      await type(first('return-qty', one), '3.5x');
      t.same(alerts(one), ['اكتب الكمية رقماً، بثلاث مراتب عشرية على الأكثر.'], 'R1 ما ليس رقماً');
      await type(first('return-qty', one), '\u{663}');
      t.same([first('return-qty', one)?.value, textOf('return-amount', one)], ['3', '= 1,800 دينار'], 'R1 الرقم الشرقيّ ينقلب لحظة الكتابة');
    });

    await step('R2 returned before, pieces and ampoules', async () => {
      fresh(MANAGER, { sale_detail: () => clone(P), stores_overview: () => clone(STORES) });
      await mount(`/sales/${P.id}`);
      await openReturn();
      t.eq(textOf('return-line-sums', lineAt(0)), 'المباع 20 كغم، ورجع منه 10 كغم، وبقي 10 كغم.', 'R2 ما رجع بمرتجعات سابقة وما بقي');
      await unmount();
      const PC = D.pieces;
      fresh(MANAGER, { sale_detail: () => clone(PC), stores_overview: () => clone(STORES) });
      await mount(`/sales/${PC.id}`);
      await openReturn();
      const line = lineAt(0);
      await type(first('return-qty', line), '0.05');
      t.same(alerts(line), ['«لقاح نيوكاسل» تُعدّ بالقطعة؛ اكتب كمية تعطي عدداً صحيحاً من القطع، أو الباقي كلّه.'], 'R2 بالقطعة: نصف قطعة لا يُرجَع (not_whole)');
      await type(first('return-qty', line), '0.1');
      t.same([alerts(line), textOf('return-amount', line)], [[], '= 600 دينار'], 'R2 وقطعة واحدة من عشرين باقية بصافيها 12,000 = 600');
      await unmount();
      const W = D.walk_in;
      fresh(MANAGER, { sale_detail: () => clone(W), stores_overview: () => clone(STORES) }, { listBoxes: () => clone(BOXES) });
      await mount(`/sales/${W.id}`);
      await openReturn();
      await type(first('return-qty', lineAt(1)), '0.001');
      t.same(alerts(lineAt(1)), ['هذه الكمية تُقرَّب بوحدة الأساس إلى صفر؛ اكتب كمية أكبر.'], 'R2 أمبولة ربع لتر: 0.001 منها صفر بوحدة الأساس (too_small)');
    });

    await step('R3 lines that cannot return', async () => {
      const off = clone(FR);
      off.lines[0] = { ...off.lines[0], item_archived: true };
      off.lines[1] = { ...off.lines[1], returned_unit_qty: '1.000', returned_qty_base: '50.000', returned_amount: '35000', left: { ...off.lines[1].left, unit_qty: '0.000', qty_base: '0.000', net: '0' } };
      const third = { ...clone(FR.lines[0]), line_id: 'f9b4f3a1-0000-4000-8000-000000000003', line_no: 3 };
      off.lines.push(third);
      fresh(MANAGER, { sale_detail: () => off, stores_overview: () => clone(STORES) });
      await mount(`/sales/${FR.id}`);
      await openReturn();
      t.same(
        [0, 1, 2].map((index) => [textOf('return-line-off', lineAt(index)), byAction('return-qty', lineAt(index)).length, lineAt(index)?.hasAttribute('data-off')]),
        [
          ['المادّة مؤرشفة؛ أعِدها من الأرشيف ليُرجَع منها.', 0, true],
          ['رجع كلّه بمرتجعات سابقة.', 0, true],
          [null, 1, false],
        ],
        'R3 السطر بلا باقٍ أو مادّته مؤرشفة معطّل بجملته وبلا خانة، والسليم بخانته',
      );
      t.eq(textOf('return-line-sums', lineAt(1)), 'المباع 1 كيس 50 كغم، ورجع منه 1 كيس 50 كغم، وبقي 0 كيس 50 كغم.', 'R3 والمعطّل يقول ما بيع وما رجع');
      await save();
      t.same([textOf('return-lines-error'), byAction('return-confirm').length, named('record_sale_return').length], ['اختر سطراً واحداً على الأقلّ واكتب كميته الراجعة.', 0, 0], 'R3 بلا كمية: لا تأكيد ولا إرسال');
    });

    await step('R4 debt: confirm names goods and debt, then the return page', async () => {
      let during = null;
      fresh(MANAGER, {
        sale_detail: () => clone(FR),
        stores_overview: () => clone(STORES),
        record_sale_return: () => {
          during = store.get(returnKey(FR.id)) ?? null;
          return clone(REC.spread);
        },
      });
      await mount(`/sales/${FR.id}`);
      await openReturn();
      t.same(
        [radio('يُطرح من دين الزبون')?.getAttribute('aria-checked'), textOf('return-debt-note'), byAction('return-refunds').length],
        ['true', 'تُطرح قيمته من حساب «مزرعة النور»: من هذه الفاتورة أوّلاً ثمّ من أقدم ما عليه، وما يزيد يبقى رصيداً له.', 0],
        'R4 الزبون باسمه: «يُطرح من دين الزبون» افتراضاً بجملة ما يحدث، بلا صناديق',
      );
      await type(first('return-qty', lineAt(0)), '3');
      await type(byAction('return-note')[0], 'كيس ممزّق');
      await save();
      t.same(
        [titleOf(), sayings()],
        [
          'تسجيل المرتجع على الفاتورة FD-2026-0010؟',
          [
            'ترجع إلى «رصيد العلف» بتاريخ 11/12/2026: 3 كغم من «علف نامي».',
            'وتُطرح قيمته (1,800 دينار) من حساب «مزرعة النور»: من هذه الفاتورة أوّلاً ثمّ من أقدم ما عليه، وما يزيد يبقى رصيداً له.',
          ],
        ],
        'R4 التأكيد يسمّي البضاعة ومخزنها ويومها، وما يُطرح من الدين وأين',
      );
      t.eq(named('record_sale_return').length, 0, 'R4 لا إرسال قبل التأكيد');
      await confirm();
      const sent = named('record_sale_return')[0];
      t.same(
        [sent?.p_sale_id, sent?.p_returned_on, sent?.p_lines?.map((line) => [line.sale_line_id, line.qty, line.amount, line.left]), sent?.p_refunds, sent?.p_note, typeof sent?.p_client_ref, typeof sent?.p_return_id],
        [FR.id, '2026-12-11', [[FR.lines[0].line_id, '3.000', '1800', '10.000']], [], 'كيس ممزّق', 'string', 'string'],
        'R4 record_sale_return بالفاتورة ويوم الخادم والسطر بكميته ومبلغه وما بقي منه كما رأته الشاشة (left)، وبلا صناديق (يُطرح من الدين)، والملاحظة',
      );
      const kept = JSON.parse(during ?? 'null');
      t.same([kept?.request?.clientRef === sent?.p_client_ref, kept?.said?.length, store.has(returnKey(FR.id))], [true, 2, false], 'R4 الطلب محفوظ خارج النافذة أثناء إرساله، ويُمحى بعد جوابه');
      t.same(
        [where(), globalThis.__ux.toasts.map((spec) => spec.title)],
        [`/sales/returns/${REC.spread.id}?back=${back(`/sales/${FR.id}`)}`, ['سُجّل المرتجع SR-2026-0006.']],
        'R4 بعد الحفظ: صفحة المرتجع (رجوعها إلى الفاتورة) و«سُجّل المرتجع» برقمه',
      );
    });

    await step('R5 cash from two boxes', async () => {
      fresh(MANAGER, { sale_detail: () => clone(FR), stores_overview: () => clone(STORES), record_sale_return: () => clone(REC.spread) }, { listBoxes: () => clone(BOXES) });
      await mount(`/sales/${FR.id}`);
      await openReturn();
      await type(first('return-qty', lineAt(0)), '3');
      await click(first('return-all', lineAt(1)));
      t.eq(named('listBoxes').length, 0, 'R5 الصناديق لا تُقرأ ما دام يُطرح من الدين');
      await click(radio('يُردّ نقداً'));
      await settle(20);
      t.same(
        [byAction('return-debt-note').length, byAction('refund-leg').length, selected(first('refund-box', legAt(0))), first('refund-box', legAt(0))?.options.map((option) => option.textContent)],
        [0, 1, [BOX.bank], ['اختر الصندوق', 'المصرف', 'الصندوق', 'المحفظة']],
        'R5 «يُردّ نقداً»: صندوق واحد مختار (لا دفع على الفاتورة: أوّل الصناديق)',
      );
      t.ok((legAt(0)?.textContent ?? '').includes('فارغةً: الباقي 36,800 دينار'), 'R5 خانة المبلغ الفارغة = الباقي من قيمة المرتجع');
      await type(legInput(legAt(0)), '10000');
      await click(first('refund-add'));
      t.same([byAction('refund-leg').length, selected(first('refund-box', legAt(1))), (legAt(1)?.textContent ?? '').includes('فارغةً: الباقي 26,800 دينار')], [2, [''], true], 'R5 صندوق ثانٍ بلا اختيار، وخانته الفارغة الباقي بعد الأوّل');
      await save();
      t.same([alerts(legAt(1)), byAction('return-confirm').length], [['اختر الصندوق الذي يُردّ منه.'], 0], 'R5 صندوق لم يُختر: لا تأكيد');
      await choose(first('refund-box', legAt(1)), BOX.bank);
      t.same(alerts(legAt(1)), ['كلّ صندوق مرّة واحدة؛ اجمع مبلغه في سطر واحد.'], 'R5 الصندوق نفسه مرّتين');
      await choose(first('refund-box', legAt(1)), BOX.till);
      await type(legInput(legAt(1)), '30000');
      t.eq(textOf('return-money-error'), 'المردود نقداً (40,000 دينار) أكثر من قيمة المرتجع (36,800 دينار).', 'R5 المردود أكثر من قيمة المرتجع');
      await type(legInput(legAt(1)), '5000');
      t.eq(byAction('return-money-error').length, 0, 'R5 15,000 من 36,800: لا خطأ');
      for (let i = 0; i < 3; i += 1) await click(first('refund-add'));
      t.same([byAction('refund-leg').length, byAction('refund-add').length], [5, 0], 'R5 حتى خمسة صناديق، ثمّ لا «أضف صندوقاً»');
      for (let i = 0; i < 3; i += 1) await click(byAction('refund-remove').at(-1));
      t.eq(byAction('refund-leg').length, 2, 'R5 «احذف هذا الصندوق»');
      await save();
      t.same(
        sayings(),
        [
          'ترجع إلى «رصيد العلف» بتاريخ 11/12/2026: 3 كغم من «علف نامي» و1 كيس 50 كغم من «علف بادئ».',
          'ويُردّ لـ«مزرعة النور» نقداً 15,000 دينار (10,000 دينار من «المصرف» و5,000 دينار من «الصندوق»)، ويُطرح الباقي (21,800 دينار) من حسابه: من هذه الفاتورة أوّلاً ثمّ من أقدم ما عليه، وما يزيد يبقى رصيداً له.',
        ],
        'R5 التأكيد يسمّي الصندوقين ومبلغيهما وما يُطرح من الحساب',
      );
      await confirm();
      const sent = named('record_sale_return')[0];
      t.same(
        [sent?.p_lines?.map((line) => [line.qty, line.amount, line.left]), sent?.p_refunds?.map((leg) => [leg.cash_account_id, leg.amount]), new Set(sent?.p_refunds?.map((leg) => leg.id)).size],
        [[['3.000', '1800', '10.000'], ['1.000', '35000', '1.000']], [[BOX.bank, '10000'], [BOX.till, '5000']], 2],
        'R5 السيقان بصناديقها ومبالغها، وكلّ ساق بمعرّفها',
      );
    });

    await step('R6 walk-in gets it all back, from the invoice box', async () => {
      const W = D.walk_in;
      fresh(MANAGER, { sale_detail: () => clone(W), stores_overview: () => clone(STORES), record_sale_return: () => clone(REC.walk_in) }, { listBoxes: () => clone(BOXES) });
      await mount(`/sales/${W.id}`);
      await openReturn();
      t.same(
        [textOf('return-walk-in'), all().filter((n) => n.getAttribute('role') === 'radio').length, byAction('return-debt-note').length],
        ['الزبون النقديّ يُردّ له المبلغ كلّه نقداً.', 0, 0],
        'R6 الزبون النقديّ: يُردّ له كلّه، بلا اختيار الدين',
      );
      await type(first('return-qty', lineAt(0)), '1');
      await settle(20);
      t.same(
        [textOf('return-amount', lineAt(0)), byAction('refund-leg').length, selected(first('refund-box', legAt(0)))],
        ['= 4,500 دينار', 1, [BOX.till]],
        'R6 قنينة من ثلاث = 4,500، والصندوق الذي دُفعت منه الفاتورة مختار (لا أوّل القائمة)',
      );
      await type(legInput(legAt(0)), '4000');
      t.eq(textOf('return-money-error'), 'الزبون النقديّ يُردّ له المبلغ كلّه (4,500 دينار)، والمكتوب 4,000 دينار.', 'R6 أقلّ من الكلّ للزبون النقديّ');
      await type(legInput(legAt(0)), '');
      await save();
      t.same(sayings()?.[1], 'ويُردّ للزبون النقديّ 4,500 دينار نقداً من «الصندوق».', 'R6 التأكيد: المبلغ كلّه من صندوقه');
      await confirm();
      const sent = named('record_sale_return')[0];
      t.same(
        [sent?.p_lines?.map((line) => [line.sale_line_id, line.qty, line.amount, line.left]), sent?.p_refunds?.map((leg) => [leg.cash_account_id, leg.amount]), where()],
        [[[W.lines[0].line_id, '1.000', '4500', '3.000']], [[BOX.till, '4500']], `/sales/returns/${REC.walk_in.id}?back=${back(`/sales/${W.id}`)}`],
        'R6 الساق الواحدة بالمبلغ كلّه، ثمّ صفحة المرتجع',
      );
    });

    await step('R7 day: the server day, not before the sale', async () => {
      fresh(MANAGER, { sale_detail: () => clone(FR), stores_overview: () => clone(STORES) });
      await mount(`/sales/${FR.id}`);
      await openReturn();
      const day = () => labelled('تاريخ المرتجع');
      t.same([day()?.value, day()?.hasAttribute('disabled')], ['11/12/2026', false], 'R7 اليوم يوم الخادم');
      await type(day(), '10/12/2026');
      t.ok(alerts().includes('تاريخ المرتجع قبل يوم البيع (11/12/2026).'), 'R7 قبل يوم البيع');
      await type(day(), '12/12/2026');
      t.ok(alerts().includes('التاريخ بعد اليوم.'), 'R7 بعد اليوم');
      await type(day(), '33/12/2026');
      t.ok(alerts().includes('اكتب التاريخ يوم/شهر/سنة، مثل 30/09/2026.'), 'R7 تاريخ غير صحيح');
      await unmount();
      fresh(MANAGER, { sale_detail: () => clone(P), stores_overview: () => clone(STORES), record_sale_return: () => clone(REC.spread) });
      await mount(`/sales/${P.id}`);
      await openReturn();
      await type(day(), '02/12/2026');
      t.ok(alerts().some((text) => text.startsWith('لا يُقبل تاريخ أقدم من 7 أيام')), 'R7 أقدم من سبعة أيام');
      await type(day(), '09/12/2026');
      await type(first('return-qty', lineAt(0)), '2');
      await save();
      t.eq(sayings()?.[0], 'ترجع إلى «رصيد العلف» بتاريخ 09/12/2026: 2 كغم من «علف نامي».', 'R7 يوم بعد البيع وقبل اليوم');
      await confirm();
      t.same(
        [named('record_sale_return')[0]?.p_returned_on, named('record_sale_return')[0]?.p_lines?.[0]?.amount, named('record_sale_return')[0]?.p_lines?.[0]?.left],
        ['2026-12-09', '1200', '10.000'],
        'R7 يُرسل باليوم المكتوب، وما بقي من السطر بعد المرتجع السابق',
      );
    });

    await step('R8 copied form reads the day before saving', async () => {
      m.shownStore.set({ path: '', visit: 1, shown: [{ key: 'u-manager:copy', at: 0, path: '', cut: true, run: null }] });
      fresh(MANAGER, {
        sale_detail: () => clone(P),
        stores_overview: (_args, n) => (n === 1 ? { ...clone(STORES), today: '2026-12-10' } : clone(STORES)),
        record_sale_return: () => clone(REC.spread),
      });
      await mount(`/sales/${P.id}`);
      await openReturn();
      t.eq(labelled('تاريخ المرتجع')?.value, '10/12/2026', 'R8 الصفحة من نسخة الجهاز: يوم النسخة');
      await type(first('return-qty', lineAt(0)), '2');
      await save();
      t.same(
        [named('stores_overview').length, textOf('copy-note'), byAction('return-confirm').length, labelled('تاريخ المرتجع')?.value],
        [2, 'قُرئ النموذج من الخادم الآن، واليوم 11/12/2026. راجع التاريخ ثمّ احفظ مرّة أخرى.', 0, '11/12/2026'],
        'R8 «سجّل» يقرأ يوم الخادم أوّلاً، وتغيّر اليوم: لا يُرسل ويقول ذلك، والتاريخ يوم الخادم',
      );
      await save();
      await confirm();
      t.same([named('stores_overview').length, named('record_sale_return')[0]?.p_returned_on], [2, '2026-12-11'], 'R8 ثمّ يُحفظ بيوم الخادم بلا قراءة ثانية');
    });

    await step('R9 a certain refusal keeps the fields', async () => {
      const refusal = REF.return_exceeds_all;
      fresh(MANAGER, {
        sale_detail: () => clone(FR),
        stores_overview: () => clone(STORES),
        record_sale_return: () => {
          throw new m.RejectedError(refusal.code, refusal.hint);
        },
      });
      await mount(`/sales/${FR.id}`);
      await openReturn();
      await type(first('return-qty', lineAt(0)), '3');
      await save();
      await confirm();
      t.same(
        [first('return-qty', lineAt(0))?.value, textOf('return-failed'), byAction('return-reread').length, store.has(returnKey(FR.id)), named('sale_detail').length, textOf('save-return')],
        ['3', refusal.hint, 0, false, 2, 'سجّل المرتجع'],
        'R9 رفض أكيد: الخانات كما كُتبت وجملة الخادم، والطلب ممحوّ، والفاتورة تُقرأ من جديد',
      );
      await save();
      await confirm();
      const [one, two] = named('record_sale_return');
      t.ok(two && one && two.p_client_ref !== one.p_client_ref && two.p_return_id !== one.p_return_id, 'R9 الحفظ بعد الرفض طلب جديد بمرجع جديد');
      await unmount();
      const stale = REF.stale_return;
      // جهاز آخر أرجع 3 كغم من السطر الأوّل بعد أن قرأت الشاشة: الباقي 7 بصافيه 4,200، فمبلغ 3 منه 1,800 كما كان (مراجعة 0046 DB-C4).
      const less = clone(FR);
      less.lines[0] = { ...less.lines[0], returned_unit_qty: '3.000', returned_qty_base: '3.000', returned_amount: '1800', left: { ...less.lines[0].left, unit_qty: '7.000', qty_base: '7.000', net: '4200' } };
      fresh(MANAGER, {
        sale_detail: (_args, n) => (n === 1 ? clone(FR) : clone(less)),
        stores_overview: () => clone(STORES),
        record_sale_return: () => {
          throw new m.RejectedError(stale.code, stale.hint);
        },
      });
      await mount(`/sales/${FR.id}`);
      await openReturn();
      await type(first('return-qty', lineAt(0)), '3');
      await save();
      await confirm();
      t.same(
        [textOf('return-reread'), first('return-qty', lineAt(0))?.value, named('sale_detail').length],
        ['قُرئت الفاتورة من جديد بما بقي منها الآن؛ راجع الكميات ثمّ احفظ.', '3', 2],
        'R9 stale_return: قُرئت الفاتورة بما بقي الآن، وتقول ذلك',
      );
      t.eq(textOf('return-line-sums', lineAt(0)), 'المباع 10 كغم، ورجع منه 3 كغم، وبقي 7 كغم.', 'R9 والسطر بما بقي بعد القراءة');
      await save();
      await confirm();
      t.same(
        named('record_sale_return').map((args) => [args.p_lines?.[0]?.qty, args.p_lines?.[0]?.amount, args.p_lines?.[0]?.left]),
        [['3.000', '1800', '10.000'], ['3.000', '1800', '7.000']],
        'R9 والحفظ بعدها بالباقي المقروء الآن (left 7) والمبلغ نفسه: الخادم يقارن الباقي لا المبلغ وحده',
      );
    });

    await step('R10 unknown outcome: frozen, kept, resent with the same ref', async () => {
      let n = 0;
      fresh(MANAGER, {
        sale_detail: () => clone(FR),
        stores_overview: () => clone(STORES),
        record_sale_return: () => {
          n += 1;
          if (n <= 2) throw new m.UnknownOutcomeError('fetch_failed');
          return clone(REC.spread);
        },
      });
      await mount(`/sales/${FR.id}`);
      await openReturn();
      await type(first('return-qty', lineAt(0)), '3');
      await save();
      await confirm();
      const firstCall = named('record_sale_return')[0];
      const kept = JSON.parse(store.get(returnKey(FR.id)) ?? 'null');
      t.same(
        [kept?.request?.clientRef === firstCall?.p_client_ref, kept?.request?.returnId === firstCall?.p_return_id, byAction('return-qty').length, textOf('save-return'), textOf('return-cancel')],
        [true, true, 0, 'أعد المحاولة', 'أغلق'],
        'R10 نتيجة مجهولة: الطلب محفوظ بمرجعه، والنافذة مجمَّدة بلا خانات، و«أعد المحاولة»',
      );
      t.ok((textOf('return-sent') ?? '').includes('3 كغم من «علف نامي»') && (textOf('return-sent') ?? '').includes('(1,800 دينار)'), 'R10 «المرسَل» كما أكّده البائع');
      await save();
      t.same(
        [byAction('op-retry-unknown').length, named('record_sale_return')[1]?.p_client_ref === firstCall?.p_client_ref, store.has(returnKey(FR.id))],
        [1, true, true],
        'R10 الإعادة مجهولة أيضاً: بالمرجع نفسه، وتقول ذلك، والطلب باقٍ',
      );
      const reads = named('sale_detail').length;
      await click(first('return-cancel'));
      await settle(20);
      t.same([named('sale_detail').length, byAction('return-pending-banner').length], [reads + 1, 1], 'R10 «أغلق» يقرأ الفاتورة من جديد، والصفحة تقول إنّ المرتجع لم يُعرف');
      await unmount();
      await mount(`/sales/${FR.id}`);
      await click(first('return-pending-retry'));
      await settle(20);
      t.same([byAction('return-sent').length, byAction('return-qty').length, textOf('save-return')], [1, 0, 'أعد المحاولة'], 'R10 بعد إعادة التحميل: «أعد المحاولة» تفتح النافذة مجمَّدةً بطلبها');
      await save();
      await settle(20);
      const last = named('record_sale_return').at(-1);
      t.same(
        [named('record_sale_return').length, last?.p_client_ref === firstCall?.p_client_ref, last?.p_return_id === firstCall?.p_return_id, JSON.stringify(last?.p_lines) === JSON.stringify(firstCall?.p_lines), store.has(returnKey(FR.id)), where()],
        [3, true, true, true, false, `/sales/returns/${REC.spread.id}?back=${back(`/sales/${FR.id}`)}`],
        'R10 الإعادة بالطلب نفسه (المرجع والمعرّفات والسطور)، ثمّ يُمحى وتُفتح صفحة المرتجع',
      );
    });

    await step('R11 the re-read shows the unknown return was saved', async () => {
      fresh(MANAGER, {
        sale_detail: (_args, n) => {
          if (n === 1) return clone(FR);
          const sent = named('record_sale_return')[0];
          return { ...clone(FR), returned_total: '1800', returns: [{ id: sent.p_return_id, total: '1800', doc_no: 'SR-2026-0012', status: 'posted', refunded: '0', returned_on: '2026-12-11' }] };
        },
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
      t.eq(store.has(returnKey(FR.id)), true, 'R11 ضابط: نتيجة مجهولة محفوظة');
      await click(first('return-cancel'));
      await settle(20);
      t.same(
        [byAction('return-pending-banner').length, store.has(returnKey(FR.id)), textOf('sale-returned'), rowsOf('مرتجعات الفاتورة FD-2026-0010').length],
        [0, false, 'المُرجَع منها: 1,800 دينار', 1],
        'R11 القراءة تُظهره في مرتجعات الفاتورة: سُجّل، فلا «أعد المحاولة» ويُمحى المحفوظ',
      );
    });

    await step('R12 offline', async () => {
      fresh(MANAGER, { sale_detail: () => clone(FR), stores_overview: () => clone(STORES) });
      await mount(`/sales/${FR.id}`);
      await openReturn();
      m.onlineStore.set(false);
      await settle();
      t.same([first('save-return')?.hasAttribute('disabled'), (dialog()?.textContent ?? '').includes('يحتاج اتصالاً')], [true, true], 'R12 بلا اتصال: «سجّل المرتجع» معطّل ويقول لماذا');
      await type(first('return-qty', lineAt(0)), '3');
      await save();
      t.same([byAction('return-confirm').length, named('record_sale_return').length], [0, 0], 'R12 ولا تأكيد ولا إرسال');
    });

    // ── P: صفحة المرتجع ─────────────────────────────────────────────────────────────────────────────────────────────
    const TB = RD.two_boxes;
    await step('P1 receipt, lines with cost, refunds, where the credit went', async () => {
      fresh(MANAGER, { sale_return_detail: () => clone(TB) });
      await mount(`/sales/returns/${TB.id}`);
      t.same(
        [textOf('return-title'), textOf('return-party'), textOf('return-store'), textOf('return-status'), textOf('return-net'), textOf('return-sale'), textOf('return-refunded'), textOf('return-credited')],
        ['مرتجع مبيعات SR-2026-0003', 'أبو علي', 'رصيد العلف', 'مسجَّل', '70,877دينار', 'عن الفاتورة FD-2026-0001', '15,000', '55,877'],
        'P1 بطاقة الإيصال: الرقم والزبون والمخزن والحالة والقيمة والفاتورة، وما رُدّ نقداً وما طُرح من الحساب',
      );
      const self = `/sales/returns/${TB.id}`;
      t.same(
        [first('open-sale')?.getAttribute('href'), hrefIn(first('return-party')), ltrNumbers(first('return-title'))],
        [`/sales/${TB.sale_id}?back=${back(self)}`, `/accounts/parties/${TB.party_id}`, ['SR-2026-0003']],
        'P1 الفاتورة رابطاً (رجوعها إلى المرتجع) والزبون رابطاً إلى دفتره',
      );
      const items = 'موادّ المرتجع SR-2026-0003';
      t.same(
        [headersOf(items), rowsOf(items), footOf(items)],
        [['المادّة والكمية', 'المبلغ', 'الكلفة'], [['علف بادئ2 كيس 50 كغم', '68,698', '60,000.10'], ['علف نامي3 كغم', '2,179', '1,650.01']], [['المجموع', '70,877', '61,650.11']]],
        'P1 السطور بكمياتها ومبالغها وكلفتها (لمن يراها) ومجموعها، والكلفة بكسور الفلس بمرتبتين (لا ترمي الصفحة)',
      );
      const refunds = 'ما رُدّ نقداً بالمرتجع SR-2026-0003';
      t.same([rowsOf(refunds), footOf(refunds)], [[['الصندوق', '10,000'], ['المصرف', '5,000']], [['المجموع', '15,000']]], 'P1 ما رُدّ نقداً من كلّ صندوق');
      const applied = 'ما طُرح بالمرتجع SR-2026-0003 من حساب «أبو علي»';
      t.same(
        [headersOf(applied), rowsOf(applied), first('applied-doc')?.getAttribute('href'), byAction('return-left-credit').length],
        [['المستند', 'يومه', 'طُرح منه'], [['FD-2026-0001', '08/12/2026', '55,877']], `/sales/${TB.sale_id}?back=${back(self)}`, 0],
        'P1 «أين ذهب ما طُرح»: المستند رابطاً ويومه وما طُرح منه',
      );
      t.same([byAction('sale-more').length, byAction('return-void-block').length, textOf('return-by')], [1, 0, 'سجّله: storekeeper'], 'P1 يُلغى: «⋯» بلا جملة منع، ومن سجّله');
      t.eq(all().find((n) => n.getAttribute('data-action') === 'back')?.getAttribute('href'), '/sales?view=returns', 'P1 الرجوع بلا ?back: قائمة المرتجعات');
    });

    await step('P2 left credit, spread, and back', async () => {
      fresh(MANAGER, { sale_return_detail: () => clone(RD.surplus) });
      await mount(`/sales/returns/${RD.surplus.id}`);
      t.same(
        [byAction('return-applied').length, descendants(first('return-applied') ?? body()).filter((n) => n.localName === 'table').length, textOf('return-left-credit'), byAction('return-void-block').length, byAction('sale-more').length],
        [1, 0, 'بقي رصيداً للزبون: 3,000 دينار', 0, 1],
        'P2 لا دين عليه: ما طُرح بقي رصيداً له؛ ويُلغى («⋯» بلا جملة منع)',
      );
      await unmount();
      const S = RD.spread;
      const from = `/sales/${S.sale_id}`;
      fresh(MANAGER, { sale_return_detail: () => clone(S) });
      await mount(`/sales/returns/${S.id}?back=${back(from)}`);
      const self = `/sales/returns/${S.id}?back=${back(from)}`;
      t.same(
        [rowsOf('ما طُرح بالمرتجع SR-2026-0006 من حساب «مزرعة النور»'), byAction('applied-doc').map((n) => n.getAttribute('href'))],
        [[['FD-2026-0002', '08/12/2026', '4,000'], ['FD-2026-0003', '10/12/2026', '2,000']], [`/sales/${S.applied[0].doc_id}?back=${back(self)}`, `/sales/${S.applied[1].doc_id}?back=${back(self)}`]],
        'P2 الطرح من هذه الفاتورة ثمّ من أقدم ما عليه: كلّ فاتورة رابطاً، ورجوعها إلى المرتجع برجوعه',
      );
      t.eq(all().find((n) => n.getAttribute('data-action') === 'back')?.getAttribute('href'), from, 'P2 الرجوع إلى الفاتورة التي فُتح منها');
      await unmount();
      fresh(MANAGER, { sale_return_detail: () => clone(S) });
      await mount(`/sales/returns/${S.id}?back=${back('https://example.com/')}`);
      t.eq(all().find((n) => n.getAttribute('data-action') === 'back')?.getAttribute('href'), '/sales', 'P2 رجوع ليس مساراً داخلياً: المبيعات');
    });

    await step('P3 a voided return', async () => {
      const V = RD.voided;
      fresh(MANAGER, { sale_return_detail: () => clone(V) });
      await mount(`/sales/returns/${V.id}`);
      t.same(
        [textOf('return-status'), first('return-status')?.getAttribute('data-tone'), textOf('return-void'), byAction('return-money').length, byAction('sale-more').length, byAction('return-void-block').length, byAction('return-refunds').length, byAction('return-applied').length],
        ['ملغى', 'void', 'السبب: كيس لم يرجعألغاه: manager', 0, 0, 0, 0, 0],
        'P3 الملغى: شريحة «ملغى» وسببه ومن ألغاه، بلا مال ولا «⋯» ولا جملة منع',
      );
      t.same([headersOf('موادّ المرتجع SR-2026-0001'), byAction('void-stamp').length, byAction('return-paper-total').length], [['المادّة والكمية'], 1, 0], 'P3 السطور بلا مبالغ، والورقة بختم «ملغى» بلا قيمة');
      t.eq(textOf('return-by'), 'ملاحظة (تظهر على الورقة): كيس ممزّق \u{B7}\u{A0}سجّله: storekeeper', 'P3 الملاحظة ومن سجّله');
    });

    const S = RD.spread;
    const voidedOf = (sample, reason) => ({ ...clone(sample), status: 'void', voided_at: '2026-12-11T19:00:00+00:00', void_reason: reason, voided_by_name: 'manager', can_void: false, void_block: 'already_void' });
    const voidAnswer = (sample, over = {}) => ({ ...clone(VOIDED.named), id: sample.id, doc_no: sample.doc_no, sale_id: sample.sale_id, ...over });
    await step('P4 void a named return with a reason', async () => {
      fresh(MANAGER, { sale_return_detail: (_args, n) => (n === 1 ? clone(S) : voidedOf(S, 'خطأ في الكمية')), void_sale_return: () => voidAnswer(S) });
      await mount(`/sales/returns/${S.id}`);
      await click(first('sale-more'));
      t.same([menuItems(), globalThis.document.activeElement?.getAttribute('data-action')], [[['void-return', 'ألغِ المرتجع']], 'void-return'], 'P4 «⋯» فيها «ألغِ المرتجع» والتركيز عليها');
      await click(first('void-return'));
      t.same(
        [titleOf(), textOf('void-return-goods'), textOf('void-return-credited'), byAction('void-return-refunded').length],
        ['إلغاء المرتجع SR-2026-0006؟', 'تخرج البضاعة الراجعة (10 كغم من «علف نامي») من «رصيد العلف»، ويُعكس قيد المرتجع.', 'وما طُرح من حساب «مزرعة النور» (6,000 دينار) يعود عليه ديناً.', 0],
        'P4 التأكيد يسمّي البضاعة الخارجة ومخزنها، وما يعود على الزبون ديناً',
      );
      await click(first('confirm-void-return'));
      t.same([alerts(), named('void_sale_return').length], [['اكتب سبب إلغاء المرتجع.'], 0], 'P4 السبب إلزاميّ: لا إرسال بلاه');
      await type(first('void-return-reason'), 'خطأ في الكمية');
      await click(first('confirm-void-return'));
      await settle(20);
      const sent = named('void_sale_return')[0];
      t.same([sent?.p_return_id, sent?.p_reason, typeof sent?.p_client_ref, named('sale_return_detail').length], [S.id, 'خطأ في الكمية', 'string', 2], 'P4 void_sale_return بالمرتجع والسبب والمرجع، ثمّ يُقرأ من جديد');
      t.same(
        [textOf('return-voided-note'), textOf('return-status'), byAction('sale-more').length, textOf('return-void'), store.has(voidKey(S.id))],
        ['أُلغي المرتجع SR-2026-0006.', 'ملغى', 0, 'السبب: خطأ في الكميةألغاه: manager', false],
        'P4 ثمّ «أُلغي المرتجع» و«ملغى» بلا «⋯»',
      );
    });

    await step('P5 what happens to the cash refunded', async () => {
      const kept = { ...clone(TB), can_void: true, void_block: null };
      fresh(MANAGER, { sale_return_detail: (_args, n) => (n === 1 ? clone(kept) : voidedOf(kept, 'خطأ')), void_sale_return: () => voidAnswer(kept, { refund_kept: '15000' }) });
      await mount(`/sales/returns/${kept.id}`);
      await click(first('sale-more'));
      await click(first('void-return'));
      t.same(
        [textOf('void-return-credited'), textOf('void-return-refunded')],
        ['وما طُرح من حساب «أبو علي» (55,877 دينار) يعود عليه ديناً.', 'وما رُدّ لـ«أبو علي» نقداً (15,000 دينار) يبقى عليه ديناً يُستلم بـ«استلم دفعة»، ولا يرجع إلى الصناديق.'],
        'P5 الزبون باسمه: ما طُرح يعود ديناً، وما رُدّ نقداً يبقى عليه ولا يرجع للصناديق',
      );
      await type(first('void-return-reason'), 'خطأ');
      await click(first('confirm-void-return'));
      await settle(20);
      t.eq(textOf('return-voided-note'), 'أُلغي المرتجع SR-2026-0003. وما رُدّ لـ«أبو علي» نقداً (15,000 دينار) بقي عليه ديناً يُستلم بـ«استلم دفعة».', 'P5 النتيجة من جواب الخادم (refund_kept)');
      await unmount();
      const walk = { ...clone(RD.walk_in_voided), status: 'posted', voided_at: null, void_reason: null, voided_by_name: null, can_void: true, void_block: null, refunds: clone(RD.walk_in_voided.refunds).map((leg) => ({ ...leg, reversed: false })) };
      fresh(MANAGER, { sale_return_detail: (_args, n) => (n === 1 ? clone(walk) : clone(RD.walk_in_voided)), void_sale_return: () => clone(VOIDED.walk_in) });
      await mount(`/sales/returns/${walk.id}`);
      t.same(
        [textOf('return-party'), hrefIn(first('return-party')), byAction('return-credited').length, byAction('return-applied').length, textOf('return-refunded')],
        ['زبون نقديّ', null, 0, 0, '4,500'],
        'P5 الزبون النقديّ: بلا دفتر ولا «طُرح من الحساب»، وما رُدّ نقداً',
      );
      await click(first('sale-more'));
      await click(first('void-return'));
      t.same([byAction('void-return-credited').length, textOf('void-return-refunded')], [0, 'وما رُدّ للزبون النقديّ (4,500 دينار) يرجع إلى صناديقه.'], 'P5 وما رُدّ له يرجع إلى الصناديق');
      await type(first('void-return-reason'), 'رجعت القنينة إلى الزبون');
      await click(first('confirm-void-return'));
      await settle(20);
      t.eq(textOf('return-voided-note'), 'أُلغي المرتجع SR-2026-0008. ورجع إلى الصناديق 4,500 دينار.', 'P5 النتيجة من جواب الخادم (refund_back)');
    });

    await step('P6 why a return cannot be voided', async () => {
      const fixed = (block) => ({ ...clone(S), can_void: false, void_block: block });
      // void_doc (0046): المستند الذي يمنع الإلغاء من جواب الخادم الحقيقيّ (فاتورة سحبت من دفعة الرجوع)، رابطاً إلى صفحته برجوعٍ إلى المرتجع؛ وجوابٌ
      // قبله (بلا void_doc) بالجملة العامّة؛ وتصحيح سعر على الدفعة (نوع بلا صفحة في الدفتر) باسمه بلا رابط.
      const sold = RD.lot_consumed.void_doc;
      const old = clone(RD.lot_consumed);
      delete old.void_doc;
      const revalued = { ...clone(RD.lot_consumed), void_doc: { id: sold.id, kind: 'receipt_revalue', label: 'تصحيح سعر RC-2026-0003' } };
      const cases = [
        ['lot_consumed', RD.lot_consumed, `لا يُلغى هذا المرتجع الآن: سُحب من بضاعته الراجعة بالمستند ${sold.label}؛ فيُلغى ذلك المستند أوّلاً.`,
          `/sales/${sold.id}?back=${encodeURIComponent(`/sales/returns/${RD.lot_consumed.id}`)}`],
        ['lot_consumed_old', old, 'لا يُلغى هذا المرتجع الآن: سُحب شيء من بضاعته الراجعة بمستند بعده، أو صُحّح سعرها؛ فيُلغى ذلك المستند أوّلاً.', null],
        ['lot_consumed_revalued', revalued, 'لا يُلغى هذا المرتجع الآن: على بضاعته الراجعة تصحيح سعر RC-2026-0003؛ فيُلغى ذلك أوّلاً.', null],
        ['count_superseded', RD.count_superseded, 'لا يُلغى هذا المرتجع الآن: جُردت مادّته في مخزنه بعده؛ ألغِ الجرد أوّلاً.', null],
        ['period_locked', fixed('period_locked'), 'لا يُلغى هذا المرتجع الآن: الفترة مقفلة، فتُفتح أوّلاً.', null],
        ['out_of_scope', fixed('out_of_scope'), 'لا يُلغى هذا المرتجع من هنا: مخزنه أو دفتره لا يصل إليه حسابك.', null],
        ['forbidden', fixed('forbidden'), null, null],
      ];
      const seen = [];
      for (const [name, answer] of cases) {
        fresh(MANAGER, { sale_return_detail: () => clone(answer) });
        await mount(`/sales/returns/${answer.id}`);
        const link = first('void-doc');
        seen.push([name, byAction('return-page').length, byAction('sale-more').length, textOf('return-void-block'), link?.getAttribute('href') ?? null]);
        await unmount();
      }
      t.same(seen, cases.map(([name, , sentence, href]) => [name, 1, 0, sentence, href]),
        'P6 لا «⋯» وجملة السبب (المستند الذي سحب من البضاعة الراجعة باسمه ورابطه، أو تصحيح سعرها، والجرد بعده، والفترة، والنطاق)؛ والدور بلا جملة');
    });

    await step('P7 an unknown void survives closing and reload', async () => {
      let n = 0;
      fresh(MANAGER, {
        sale_return_detail: (_args, count) => (n >= 2 && count > 2 ? voidedOf(S, 'زبون آخر') : clone(S)),
        void_sale_return: () => {
          n += 1;
          if (n === 1) throw new m.UnknownOutcomeError('fetch_failed');
          return voidAnswer(S);
        },
      });
      await mount(`/sales/returns/${S.id}`);
      await click(first('sale-more'));
      await click(first('void-return'));
      await type(first('void-return-reason'), 'زبون آخر');
      await click(first('confirm-void-return'));
      await settle(20);
      const firstRef = named('void_sale_return')[0]?.p_client_ref;
      const kept = JSON.parse(store.get(voidKey(S.id)) ?? 'null');
      t.same(
        [kept?.reason, kept?.ref === firstRef, byAction('void-return-unknown').length, first('void-return-reason')?.hasAttribute('disabled')],
        ['زبون آخر', true, 1, true],
        'P7 نتيجة مجهولة: السبب والمرجع محفوظان، والسبب مقفول',
      );
      const reads = named('sale_return_detail').length;
      await click(buttonNamed('لا، تراجع'));
      await settle(20);
      t.same([named('sale_return_detail').length, byAction('return-void-pending').length], [reads + 1, 1], 'P7 «لا، تراجع» يقرأ المرتجع من جديد، والصفحة تقول إنّ الإلغاء لم يُعرف');
      await unmount();
      await mount(`/sales/returns/${S.id}`);
      await click(first('return-void-retry'));
      t.same([first('void-return-reason')?.value, first('void-return-reason')?.hasAttribute('disabled')], ['زبون آخر', true], 'P7 بعد إعادة التحميل: الإلغاء يعود مجمَّداً بسببه');
      await click(first('confirm-void-return'));
      await settle(20);
      t.same(
        [named('void_sale_return').at(-1)?.p_client_ref === firstRef, named('void_sale_return').at(-1)?.p_reason, store.has(voidKey(S.id)), textOf('return-voided-note')],
        [true, 'زبون آخر', false, 'أُلغي المرتجع SR-2026-0006.'],
        'P7 والإعادة بالمرجع والسبب نفسيهما، ثمّ يُمحى',
      );
    });

    await step('P8 a retry that meets a void', async () => {
      let n = 0;
      const already = REF['void_return.already_void'];
      fresh(MANAGER, {
        sale_return_detail: (_args, count) => (count > 1 && n > 1 ? voidedOf(S, 'زبون آخر') : clone(S)),
        void_sale_return: () => {
          n += 1;
          if (n === 1) throw new m.UnknownOutcomeError('fetch_failed');
          throw new m.RejectedError(already.code, already.hint);
        },
      });
      await mount(`/sales/returns/${S.id}`);
      await click(first('sale-more'));
      await click(first('void-return'));
      await type(first('void-return-reason'), 'زبون آخر');
      await click(first('confirm-void-return'));
      await settle(20);
      await click(first('confirm-void-return'));
      await settle(20);
      t.same(
        [textOf('return-voided-note'), store.has(voidKey(S.id)), textOf('return-status')],
        ['أُلغي المرتجع SR-2026-0006 من قبل.', false, 'ملغى'],
        'P8 الإعادة لقيت المرتجع ملغى: «أُلغي من قبل» لا خطأ، ويُمحى المحفوظ',
      );
    });

    await step('P9 image and PDF from the paper', async () => {
      let calls = 0;
      const shared = [];
      setNavigator({
        onLine: true,
        canShare: () => true,
        share: async (data) => {
          calls += 1;
          if (calls === 1) throw Object.assign(new Error('no activation'), { name: 'NotAllowedError' });
          shared.push(data);
        },
      });
      fresh(MANAGER, { sale_return_detail: () => clone(TB) });
      await mount(`/sales/returns/${TB.id}`);
      await click(first('send-image'));
      await settle(20);
      t.same([captures.length, captures[0]?.node.getAttribute('data-action'), byAction('image-ready').length], [1, 'sale-paper', 1], 'P9 الصورة من ورقة المرتجع، والمشاركة المرفوضة (خارج اللمسة) تترك «أرسلها»');
      await click(first('send-ready'));
      await settle(20);
      t.same([shared.length, shared[0]?.files?.[0]?.name, shared[0]?.title, byAction('image-ready').length], [1, 'return-SR-2026-0003.png', 'مرتجع مبيعات SR-2026-0003', 0], 'P9 «أرسلها» يشارك الصورة الجاهزة باسم المرتجع');
      await click(first('print-sale'));
      t.same(prints, ['مرتجع مبيعات SR-2026-0003'], 'P9 «ملفّ PDF» يطبع الورقة باسم المرتجع');
    });

    await step('P10 the paper', async () => {
      fresh(MANAGER, { sale_return_detail: () => clone(TB) });
      await mount(`/sales/returns/${TB.id}`);
      const paper = first('sale-paper');
      t.same(
        ['return-paper-title', 'return-paper-no', 'return-paper-date', 'return-paper-customer', 'return-paper-sale', 'return-paper-total', 'return-paper-refunded', 'return-paper-credited'].map((name) => textOf(name, paper)),
        ['مرتجع مبيعات', 'رقم: SR-2026-0003', 'التاريخ: 11/12/2026', 'الزبون:أبو علي', 'عن الفاتورة:FD-2026-0001', 'قيمة المرتجع:70,877 دينار', 'رُدّ نقداً:15,000 دينار', 'طُرح من الحساب:55,877 دينار'],
        'P10 الورقة: المرتجع ورقمه ويومه، والزبون والفاتورة، والقيمة وما رُدّ وما طُرح',
      );
      const lines = 'سطور المرتجع SR-2026-0003';
      t.same(
        [headersOf(lines), rowsOf(lines), (textOf('return-paper-words', paper) ?? '').length > 0, textOf('signatures', paper)],
        [['المادّة', 'الكمية', 'الوحدة', 'المبلغ'], [['علف بادئ', '2', 'كيس 50 كغم', '68,698'], ['علف نامي', '3', 'كغم', '2,179']], true, 'البائعالزبون'],
        'P10 سطور الورقة بلا كلفة، والقيمة بالكلمات، والتوقيعان',
      );
      t.same([first('toggle-paper')?.getAttribute('aria-expanded'), all().find((n) => n.getAttribute('class') === 'sale-paper-slot')?.hasAttribute('data-open')], ['false', false], 'P10 الورقة مطويّة');
      await click(first('toggle-paper'));
      t.same([first('toggle-paper')?.getAttribute('aria-expanded'), all().find((n) => n.getAttribute('class') === 'sale-paper-slot')?.hasAttribute('data-open')], ['true', true], 'P10 وتُفتح بلمسة');
    });

    await step('P11 a refund leg voided from the customer statement', async () => {
      // ساق «المصرف» أُلغيت دفعتها من كشف الزبون (void_party_payment): الخادم يعدّ القائمة وحدها (refunded 10,000، وcredited = القيمة − ذلك).
      const legs = clone(TB);
      legs.refunds[1].reversed = true;
      legs.refunded = '10000';
      legs.credited = '60877';
      fresh(MANAGER, { sale_return_detail: () => legs });
      await mount(`/sales/returns/${TB.id}`);
      const refunds = 'ما رُدّ نقداً بالمرتجع SR-2026-0003';
      t.same(
        [rowsOf(refunds), footOf(refunds), byAction('refund-reversed').length, textOf('return-refunded'), textOf('return-credited')],
        [[['الصندوق', '10,000'], ['المصرف أُلغيت من كشف الزبون', '5,000']], [['المجموع', '10,000']], 1, '10,000', '60,877'],
        'P11 الساق الملغاة من كشف الزبون تبقى في الجدول بعلامتها «أُلغيت من كشف الزبون» ولا تُعدّ: المجموع وما رُدّ نقداً للقائمة وحدها',
      );
    });

    // ── RT: المساران ────────────────────────────────────────────────────────────────────────────────────────────────
    await step('RT1 /sales/returns opens the returns view of the list', async () => {
      fresh(MANAGER, {});
      await mount('/sales/returns');
      t.eq(where(), '/sales?view=returns', 'RT1 /sales/returns ← /sales?view=returns');
    });

    await step('RT2 returns/:id before :id, and the way to the invoice', async () => {
      const FULL = D.fully_returned;
      fresh(MANAGER, { sale_return_detail: () => clone(TB), sale_detail: () => clone(FULL) });
      await mount(`/sales/returns/${TB.id}`);
      t.same([named('sale_return_detail').map((args) => args.p_return), named('sale_detail').length, byAction('return-page').length], [[TB.id], 0, 1], 'RT2 returns/:id صفحة المرتجع، لا فاتورة بمعرّف «returns»');
      await click(first('open-sale'));
      t.same([where(), named('sale_detail').map((args) => args.p_sale)], [`/sales/${FULL.id}?back=${back(`/sales/returns/${TB.id}`)}`, [FULL.id]], 'RT2 والفاتورة من المرتجع برجوعها إليه');
      const other = byAction('open-return').find((n) => ltrNumbers(n)[0] === 'SR-2026-0002');
      await click(other);
      t.same(named('sale_return_detail').map((args) => args.p_return), [TB.id, FULL.returns[1].id], 'RT2 ومنها إلى مرتجع آخر يُقرأ بمعرّفه');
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
