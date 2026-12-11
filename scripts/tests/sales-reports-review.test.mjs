// مراجعة 0046 «ب»، الجولة UB2 (المرتجعات في قائمة المبيعات وتقاريرها وتصديرها): react-dom الحقيقي على DOM صغير (dom.mjs) يشغّل مسارات المبيعات الحقيقية
// (SalesRoutes) وrepo الحقيقي (محلّلا sales_overview وsales_report) على core بديل يجيب بأجوبة القاعدة الحقيقية (fixtures/sales-0046.json لما بعد 0046،
// وsales-0033.json لما قبله)، والتصدير الحقيقيّ (run.ts: barIn وkindsOf وsheetOf كما يقرأ زرّ «إكسل»، وpaper.ts: paperOf كما يبني «PDF» ورقته).
// R1 (UB2-1) اسم صفّ «حسب الزبون» و«حسب اليوم» رابطٌ يُنقل بنصّه إلى إكسل وPDF (كان زرّاً يُسقطه التصدير فالعمود الأوّل فارغ)، ويفتح فواتيره كما كان ·
// R2 (UB2-6) خلية الهاتف الأولى (الزبون، وتحته الرقم واليوم) في إكسل أجزاءٌ مفصولة بلا شريحة الحالة (عمود الحالة يقولها) في الفواتير والمرتجعات ·
// R3 (UB2-3) خادمٌ قبل 0046 ورابط ?view=seller|warehouse|kind|month: الفواتير كرابط «المرتجعات» قبله، لا رفضٌ يكرّره «أعد المحاولة» ·
// R4 (الشكّ ١) المرتجع من القائمة برجوعه إلى المرتجعات كما هي (المدّة في الرابط) · R5 (الشكّ ٢) صفّ تقريرٍ بلا فاتورة في المدّة (مرتجعٌ وحده) يفتح
// مرتجعاته لا قائمة فواتير فارغة، و«المرتجعات» بزبون الرابط · R6 (الشكّ ٣) نسخ الجهاز الحقيقية (kept.ts على fake-indexeddb وpostgrest-js وخادم مزيّف،
// kept-kit): تبديل التجميع بلا اتصال يعرض نسخة ما قُرئ، وما لم يُقرأ يقول ذلك ويبقى في تجميعه. REVIEW_ONLY=R1,R5 يشغّل خطوات بعينها.
// قبل installDom: fake-indexeddb يضع indexedDB على window إن وُجدت (DOM الفحوص) لا على globalThis الذي تقرؤه kept.ts.
import 'fake-indexeddb/auto';
import { build } from 'esbuild';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { descendants, fire, installDom, settle } from './dom.mjs';
import { fakeServer, keptBundle, keysOf, waitFor } from './kept-kit.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const S = JSON.parse(readFileSync(path.join(ROOT, 'scripts', 'tests', 'fixtures', 'sales-0046.json'), 'utf8'));
const OLD = JSON.parse(readFileSync(path.join(ROOT, 'scripts', 'tests', 'fixtures', 'sales-0033.json'), 'utf8'));
const clone = (value) => JSON.parse(JSON.stringify(value));
const real = (name) => JSON.stringify(path.join(ROOT, 'src', 'lib', 'repo', `${name}.ts`));
const routed = (file, names) => `export * from ${real(file)}; ${names.map((n) => `export const ${n} = (...a) => globalThis.__rl.call('${n}', a);`).join(' ')}`;
const ERRORS = JSON.stringify(path.join(ROOT, 'src', 'lib', 'errors.ts'));
const STUBS = {
  session: 'export const useSession = () => globalThis.__rl.session; export const sessionStore = { get: () => globalThis.__rl?.session ?? { status: "loading" }, subscribe: () => () => {} };',
  Toast: 'export const toast = (spec) => { globalThis.__rl.toasts.push(spec); }; export function Toaster() { return null; }',
  purchasing: routed('purchasing', ['searchSuppliers', 'supplierTwins', 'createCustomer', 'listBoxes']),
  image: 'export const toBlob = () => new Promise(() => {}); export const toJpeg = () => Promise.reject(new Error("toJpeg_unused"));',
};
const CORE = `import { RejectedError, ZeroRowsError } from ${ERRORS};
export const call = (fn, args) => globalThis.__rl.rpc(fn, args);
export const send = () => new Promise(() => {});
export const classifyPostgrest = (error) => new RejectedError(error.code ?? 'x', error.hint ?? null);
export const explained = async (error) => error;
export const updatedRows = () => { throw new ZeroRowsError(); };`;
const CORE_FOR = /src\/lib\/repo\/(?:sales|purchases|inventory|purchasing|parties|cash|statement|birdSales|weighTickets|scopes)\.ts$/u;
/** الجلسة والتنبيه والصورة وأنماط CSS بدائل؛ وcore بديلٌ (withCore) إلّا في حزمة R6: هناك core الحقيقي على عميلٍ مزيّف (kept-kit). */
const stubsPlugin = (withCore) => ({
  name: 'review-stubs',
  setup(b) {
    b.onResolve({ filter: withCore ? /\/lib\/session$|\/Toast$|\/lib\/repo\/purchasing$/ : /\/lib\/session$|\/Toast$/ }, (args) => ({ path: args.path.split('/').at(-1), namespace: 'rv-stub' }));
    b.onResolve({ filter: /^html-to-image$/ }, () => ({ path: 'image', namespace: 'rv-stub' }));
    b.onLoad({ filter: /.*/, namespace: 'rv-stub' }, (args) => ({ contents: STUBS[args.path], resolveDir: ROOT, loader: 'js' }));
    if (withCore) {
      b.onResolve({ filter: /^\.\/core$/ }, (args) => (CORE_FOR.test(args.importer.replace(/\\/g, '/')) ? { path: 'core', namespace: 'rv-core' } : undefined));
      b.onLoad({ filter: /.*/, namespace: 'rv-core' }, () => ({ contents: CORE, resolveDir: ROOT, loader: 'js' }));
    }
    b.onResolve({ filter: /\.css(\?raw)?$/ }, () => ({ path: 'css', namespace: 'rv-css' }));
    b.onLoad({ filter: /.*/, namespace: 'rv-css' }, () => ({ contents: "export default '';", loader: 'js' }));
  },
});

const SCREENS = [
  "export { createElement as h } from 'react';",
  "export { createRoot } from 'react-dom/client';",
  "export { flushSync } from 'react-dom';",
  "export { MemoryRouter, Routes, Route, useLocation } from 'react-router-dom';",
  "export { SalesRoutes } from './src/pages/inventory/StockRoutes.tsx';",
  "export { onlineStore } from './src/lib/online.ts';",
];

/** الحزمة: المسارات الحقيقية وحدها، والتصدير الحقيقيّ (ما تصدّره قائمٌ قبل إصلاحات UB2، فيُشغَّل الملف على الالتزام قبلها). */
async function bundle() {
  const entry = [
    ...SCREENS,
    "export { RejectedError } from './src/lib/errors.ts';",
    "export * as run from './src/lib/export/run.ts';",
    "export * as paper from './src/lib/export/paper.ts';",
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
    plugins: [stubsPlugin(true)],
  });
  return import(`data:text/javascript;base64,${Buffer.from(`${result.outputFiles[0].text}\n// sales-reports-review bundle\n`).toString('base64')}`);
}

/** حزمة R6: core وkept الحقيقيان (نسخ الجهاز في IndexedDB) على postgrest-js الحقيقي وخادم kept-kit المزيّف. */
const keptScreens = () =>
  keptBundle([...SCREENS, "export { followSession } from './src/lib/keptOwner.ts';", "export { keyOf } from './src/lib/repo/kept.ts';"], { loader: 'tsx', plugins: [stubsPlugin(false)] });

const body = () => globalThis.document.body;
const all = () => descendants(body());
const byAction = (name, scope = body()) => descendants(scope).filter((n) => n.getAttribute('data-action') === name);
const first = (name, scope) => byAction(name, scope)[0] ?? null;
const textOf = (name, scope) => first(name, scope)?.textContent ?? null;
const click = async (node) => {
  if (!node) throw new Error('no node');
  fire(node, 'click', { button: 0 });
  await settle(20);
};
const tableIn = (action) => (first(action) ? descendants(first(action)).find((n) => n.localName === 'table') ?? null : null);
const sectionOf = (table, tag) => (table ? table.children.find((n) => n.localName === tag) : null);
const headersOf = (table) => (table ? descendants(table).filter((n) => n.localName === 'th' && n.getAttribute('scope') === 'col').map((n) => n.textContent) : null);
const bodyRows = (table) => (sectionOf(table, 'tbody')?.children ?? []).filter((n) => n.localName === 'tr');
const rowsOf = (table) => bodyRows(table).map((tr) => tr.children.map((td) => td.textContent));
const footOf = (table) => (sectionOf(table, 'tfoot')?.children ?? []).filter((n) => n.localName === 'tr').map((tr) => tr.children.map((td) => td.textContent));
const viewOption = (label) => all().find((n) => n.getAttribute('role') === 'radio' && n.textContent === label) ?? null;
const viewGroup = () => all().find((n) => n.getAttribute('role') === 'radiogroup' && n.getAttribute('aria-label') === 'العرض') ?? null;
const viewLabels = () => (viewGroup() ? descendants(viewGroup()).filter((n) => n.getAttribute('role') === 'radio').map((n) => n.textContent) : null);
const viewChecked = () => (viewGroup() ? descendants(viewGroup()).find((n) => n.getAttribute('role') === 'radio' && n.getAttribute('aria-checked') === 'true')?.textContent ?? null : null);
const alerts = () => all().filter((n) => n.getAttribute('role') === 'alert');
/** «13/11/2026» من «2026-11-13». */
const dmy = (day) => day.split('-').reverse().join('/');
/** نصّ خلية إكسل (XCell) أو null. */
const cellValue = (cell) => (cell && (cell.t === 's' || cell.t === 'n') ? cell.v : null);

const ws = (role) => ({
  userId: `u-${role}`, orgId: 'org-1', orgName: 'مشروع الدواجن', memberId: 'm-1', displayName: 'علي', phone: null, role, scopes: [],
  divisions: ['feed_mill', 'broiler', 'layer', 'hatchery', 'medicine', 'general'], canSeeCost: true, canSeeAccounts: true, canSeeSales: true, invites: [], subscription: 'active', confirmedAt: 1,
});
const OWNER = { status: 'ready', workspace: ws('owner'), offline: false };
// مدّة العيّنة (من 04/12/2026 إلى 11/12/2026، يوم الخادم 11/12/2026) صريحةً في الرابط.
const PERIOD = 'p=range&from=2026-12-04&to=2026-12-11';
const OLD_PERIOD = 'p=range&from=2026-11-10&to=2026-11-17';
const overview46 = () => clone(S.sales_overview.owner);
const overview33 = () => clone(OLD.sales_overview.owner);
const report46 = (args) => clone(S.sales_report[args.p_group]);
const RETURNS = S.sales_overview.owner.returns;
const ABU = '2bf23506-6794-4fd0-9b4c-7685a92e9873';
const DAY = '2026-12-11';

/** مبلغ بنصّ القاعدة (numeric::text) ← فلوس bigint، وبالعكس بمرتبتين (الكلفة) أو بلا كسر (المبلغ). */
const fils = (text) => {
  const [whole, fraction = ''] = text.replace('-', '').split('.');
  const value = BigInt(whole) * 100n + BigInt((fraction + '00').slice(0, 2));
  return text.startsWith('-') ? -value : value;
};
const text2 = (value) => `${value < 0n ? '-' : ''}${(value < 0n ? -value : value) / 100n}.${String((value < 0n ? -value : value) % 100n).padStart(2, '0')}`;
const text0 = (value) => String(value / 100n);

/**
 * عالمٌ تصنعه القاعدة: في 11/12/2026 لم يُبَع شيء، ورجع أبو علي ثلاثة مرتجعات مرحَّلة (SR-2026-0009 وSR-2026-0004 وSR-2026-0003، من فاتورتيه MD-2026-0002
 * وFD-2026-0001 قبل اليوم) — صفوف العيّنة الحقيقية نفسها. sales_overview لهذا اليوم: صفر فاتورة، ومجاميع المرتجع ما جمعته القاعدة من صفوفها
 * (sum(total) وsum(refunded) وsum(cost) للمرحَّل)، والصافي = 0 − المرتجع (0046 §sales_overview). وsales_report بالجهة وباليوم: صفّ واحد count صفر
 * (count(distinct sale_id) وsale_id سطور المرتجع null)، والمبيعات والخصم صفر، والإيراد −المرتجع، والكلفة −كلفته، والربح = الإيراد − الكلفة.
 */
const onlyReturns = () => {
  const returns = clone(RETURNS.filter((row) => row.party_id === ABU && row.returned_on === DAY && row.status === 'posted'));
  const amount = returns.reduce((sum, row) => sum + fils(row.total), 0n);
  const refunded = returns.reduce((sum, row) => sum + fils(row.refunded), 0n);
  const cost = returns.reduce((sum, row) => sum + fils(row.cost.money.cost), 0n);
  const money = { sales: '0', returns: text0(amount), revenue: text0(-amount), discount: '0' };
  const costs = { money: { cost: text2(-cost), profit: text2(-amount + cost) } };
  const reportOf = (group) => ({
    from: DAY,
    to: DAY,
    today: DAY,
    group,
    rows: [{ key: group === 'party' ? ABU : DAY, label: group === 'party' ? 'أبو علي' : dmy(DAY), count: 0, qty: null, base_unit: null, money, cost: costs }],
    totals: { count: 0, money, cost: costs },
    birds: clone(S.sales_report.party.birds),
  });
  const overview = {
    ...overview46(),
    from: DAY,
    to: DAY,
    rows: [],
    more: false,
    returns,
    returns_more: false,
    totals: {
      count: 0, voided: 0, total: '0', paid: '0', debt: '0', open: '0', discount_total: '0',
      money: { cash: '0', credit: '0', revenue: '0' },
      cost: { money: { cost: '0', profit: '0' } },
      returns: { count: returns.length, voided: 0, money: { amount: text0(amount), refunded: text0(refunded) }, cost: { money: { cost: text2(cost) } } },
      net: { money: { revenue: text0(-amount) }, cost: costs },
    },
  };
  return { returns, amount, refunded, overview, report: (args) => reportOf(args.p_group) };
};

export default async function (t) {
  const restoreDom = installDom();
  // ورقة PDF نسخٌ من خلايا الشاشة (paper.ts: cloneNode)، وDOM الفحوص بلاها: نسخةٌ بسماتها وأبنائها كما في table-export.
  const proto = Object.getPrototypeOf(globalThis.document.body);
  const textProto = Object.getPrototypeOf(globalThis.document.createTextNode(''));
  const commentProto = Object.getPrototypeOf(globalThis.document.createComment(''));
  const cloneOf = function cloneNode(deep) {
    if (this.nodeType === 3) return this.ownerDocument.createTextNode(this.nodeValue);
    if (this.nodeType === 8) return this.ownerDocument.createComment(this.nodeValue);
    const copy = this.ownerDocument.createElement(this.localName);
    for (const [key, value] of this._attrs) copy._attrs.set(key, value);
    if (deep) for (const child of this.childNodes) copy.appendChild(child.cloneNode(true));
    return copy;
  };
  proto.cloneNode = cloneOf;
  textProto.cloneNode = cloneOf;
  commentProto.cloneNode = cloneOf;
  let root = null;
  let rootOf = null;
  let m = null;
  try {
    m = await bundle();
    m.onlineStore.set(true);
    let log = [];
    const fresh = (rpcs = {}) => {
      log = [];
      globalThis.__rl = {
        session: OWNER,
        toasts: [],
        location: null,
        rpc(fn, args) {
          log.push([fn, args]);
          const handler = rpcs[fn];
          if (!handler) return new Promise(() => {});
          return Promise.resolve().then(() => handler(args));
        },
        call() {
          return new Promise(() => {});
        },
      };
    };
    const named = (fn) => log.filter(([name]) => name === fn).map(([, args]) => args);
    const where = () => globalThis.__rl.location;
    const mount = async (url, mod = m) => {
      const container = globalThis.document.createElement('div');
      body().appendChild(container);
      root = mod.createRoot(container);
      rootOf = mod;
      function Where() {
        const location = mod.useLocation();
        globalThis.__rl.location = `${location.pathname}${location.search}`;
        return mod.h(mod.Routes, null, mod.h(mod.Route, { path: '/sales/*', element: mod.h(mod.SalesRoutes) }), mod.h(mod.Route, { path: '*', element: null }));
      }
      mod.flushSync(() => root.render(mod.h(mod.MemoryRouter, { initialEntries: [url] }, mod.h(Where))));
      await settle(40);
    };
    const unmount = async () => {
      if (!root) return;
      const mounted = root;
      root = null;
      rootOf.flushSync(() => mounted.unmount());
      body().textContent = '';
      await settle();
    };
    const wideMedia = () => ({ matches: true, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} });
    const only = (process.env.REVIEW_ONLY ?? '').split(',').filter(Boolean);
    const step = async (label, fn) => {
      if (only.length > 0 && !only.includes(label.split(' ')[0])) return;
      const media = globalThis.window.matchMedia;
      try {
        await fn();
      } catch (error) {
        t.ok(false, `${label}: رمى ${error?.stack ?? error}`);
      }
      globalThis.window.matchMedia = media;
      await unmount();
    };
    const OK46 = { sales_overview: overview46, sales_report: report46 };
    /**
     * ما يصدّره زرّا الجدول تحت data-action (كما يقرأ exportTable جدولَ شريطه): أنواع الأعمدة من columns الشريط، وورقة إكسل (sheetOf) وورقة PDF
     * (paperOf، صفوف جسمها) ونطاق الجدول (exportScope).
     */
    const exported = (action) => {
      const wrapper = first(action);
      const found = wrapper ? m.run.barIn(wrapper) : null;
      if (!found?.bar.props) return null;
      const kinds = m.run.kindsOf(found.bar.props.columns);
      const sheet = m.run.sheetOf(found.table, kinds, 'ورقة', 'نطاق');
      const { page } = m.paper.paperOf(found.table, kinds, { org: '', title: 'ورقة', scope: '' });
      const paperTable = descendants(page).find((n) => n.localName === 'table');
      return { sheet, paperRows: bodyRows(paperTable), scope: found.bar.props.exportScope ?? null };
    };

    // ═══ R1 (UB2-1): اسم صفّ التقرير في إكسل وPDF، ورابطه ═══

    await step('R1 the report label is a link the export keeps', async () => {
      for (const group of ['party', 'day']) {
        fresh(OK46);
        await mount(`/sales?${PERIOD}&view=${group}`);
        const table = tableIn('sales-report');
        const shown = bodyRows(table).map((tr) => tr.children[0]?.textContent ?? null);
        t.same(shown, S.sales_report[group].rows.map((row) => row.label), `R1 ${group}: الاسم في الشاشة كما أرسله الخادم`);
        const out = exported('sales-report');
        t.same(out?.sheet.body.map((row) => cellValue(row[0])), shown, `R1 ${group}: العمود الأوّل في إكسل اسم كلّ صفّ (كان فارغاً: الزرّ لا يُصدَّر)`);
        t.same(out?.paperRows.map((tr) => tr.children[0]?.textContent ?? null), shown, `R1 ${group}: والعمود الأوّل في ورقة PDF كذلك`);
        const links = bodyRows(table).map((tr) => first('report-open', tr));
        t.same(links.map((node) => node?.localName ?? null), shown.map(() => 'a'), `R1 ${group}: الاسم رابطٌ في كلّ صفّ (للوحة المفاتيح، وزرّ الفأرة الأوسط)`);
        await unmount();
      }
      // الرابط يفتح ما كان الزرّ يفتحه: فواتير الزبون في المدّة (والبحث فارغ)، وفواتير اليوم؛ بخطوة جديدة يعود منها «رجوع» إلى التقرير (A5).
      fresh(OK46);
      await mount(`/sales?${PERIOD}&view=party&q=${encodeURIComponent('قديم')}`);
      const nour = S.sales_report.party.rows.find((row) => row.label === 'مزرعة النور');
      const link = bodyRows(tableIn('sales-report')).map((tr) => first('report-open', tr)).find((node) => node?.textContent === 'مزرعة النور');
      const partyHref = `/sales?${new URLSearchParams({ p: 'range', from: '2026-12-04', to: '2026-12-11', party: nour.key, pn: 'مزرعة النور' }).toString()}`;
      t.eq(link?.getAttribute('href'), partyHref, 'R1 رابط الزبون: فواتيره في المدّة نفسها (بلا العرض ولا البحث)');
      await click(link);
      t.same(
        [where(), byAction('sales-table').length, textOf('party-off'), first('sales-search')?.value ?? null],
        [partyHref, 1, 'فواتير «مزرعة النور»اعرض كلّ الزبائن', ''],
        'R1 والضغط على الرابط يفتحها، والبحث فارغ',
      );
      await unmount();
      fresh(OK46);
      await mount(`/sales?${PERIOD}&view=day`);
      const dayRow = bodyRows(tableIn('sales-report'))[1];
      const dayHref = `/sales?${new URLSearchParams({ p: 'range', from: '2026-12-10', to: '2026-12-10' }).toString()}`;
      t.eq(first('report-open', dayRow)?.getAttribute('href'), dayHref, 'R1 رابط اليوم: فواتير يومه');
      await click(dayRow.children[2]);
      t.same([where(), named('sales_overview').at(-1)], [dayHref, { p_from: '2026-12-10', p_to: '2026-12-10' }], 'R1 ولمس الصفّ في غير الاسم يفتحها كما كان');
      await unmount();
      fresh(OK46);
      await mount(`/sales?${PERIOD}&view=item`);
      const items = exported('sales-report');
      t.same(
        [byAction('report-open').length, items?.sheet.body.map((row) => cellValue(row[0]))],
        [0, S.sales_report.item.rows.map((row) => row.label)],
        'R1 والمادّة بلا رابط (لا يُفتح صفّها) واسمها في إكسل كما كان',
      );
    });

    // ═══ R2 (UB2-6): خلية الهاتف الأولى في إكسل ═══

    await step('R2 the phone first cell exports as separate parts without the status chip', async () => {
      fresh(OK46);
      await mount(`/sales?${PERIOD}`);
      const invoices = S.sales_overview.owner.rows;
      const out = exported('sales-table');
      const name = (row) => (row.walk_in ? 'زبون نقديّ' : row.party_name);
      t.same(
        out?.sheet.body.map((row) => cellValue(row[0])),
        invoices.map((row) => `${name(row)} ${row.doc_no} ${dmy(row.sold_on)}`),
        'R2 الفواتير: «الزبون الرقم اليوم» مفصولةً، بلا الحالة (كانت «سالممدفوعةFD-…11/12/2026»)',
      );
      t.same(
        [out?.sheet.head[0]?.map(cellValue).at(-1), out?.sheet.body.every((row) => cellValue(row.at(-1)) !== null)],
        ['الحالة', true],
        'R2 والحالة في عمودها في الملفّ',
      );
      t.same(
        [byAction('sale-status-inline').length, out?.paperRows.filter((tr) => byAction('sale-status-inline', tr).length > 0).length],
        [invoices.length, 0],
        'R2 والشريحة في الشاشة كما هي، ولا تُنسخ إلى ورقة PDF',
      );
      await unmount();
      fresh(OK46);
      await mount(`/sales?${PERIOD}&view=returns`);
      const returns = exported('returns-table');
      t.same(
        returns?.sheet.body.map((row) => cellValue(row[0])),
        RETURNS.map((row) => `${name(row)} ${row.doc_no} ${dmy(row.returned_on)} من ${row.sale_doc_no}`),
        'R2 المرتجعات: «الزبون الرقم اليوم من الفاتورة» مفصولةً، بلا الحالة',
      );
      t.same(
        [byAction('return-status-inline').length, returns?.paperRows.filter((tr) => byAction('return-status-inline', tr).length > 0).length],
        [RETURNS.length, 0],
        'R2 وشريحة المرتجع في الشاشة كما هي، ولا تُنسخ إلى الورقة',
      );
    });

    // ═══ R3 (UB2-3): خادمٌ قبل 0046 ورابط تجميعٍ جديد ═══

    await step('R3 a new-group link on a server before 0046 shows the invoices', async () => {
      // 0033 (sales_report): p_group خارج الجهة والمادّة واليوم يُرفض P0001 «bad_group» بتلميحه، وcore الحقيقي يصنّفه RejectedError(message, hint).
      const old = {
        sales_overview: overview33,
        sales_report: (args) => {
          if (['party', 'item', 'day'].includes(args.p_group)) return clone(OLD.sales_report.owner_party);
          throw new m.RejectedError('bad_group', 'اختر التجميع: بالجهة أو بالمادّة أو باليوم.');
        },
      };
      for (const group of ['seller', 'warehouse', 'kind', 'month']) {
        fresh(old);
        await mount(`/sales?${OLD_PERIOD}&view=${group}`);
        t.same(
          [byAction('sales-table').length, alerts().length, named('sales_report').map((args) => args.p_group), named('sales_overview').length, viewLabels(), viewChecked()],
          [1, 0, [group], 1, ['الفواتير', 'حسب الزبون', 'حسب المادّة', 'حسب اليوم'], 'الفواتير'],
          `R3 ?view=${group} قبل 0046: الفواتير (قراءة تقرير واحدة رُفضت بلا إعادة)، لا «تعذّر التحميل»`,
        );
        await unmount();
      }
      fresh(old);
      await mount(`/sales?${OLD_PERIOD}&view=party`);
      t.same([byAction('sales-report').length, rowsOf(tableIn('sales-report'))[0]?.[0]], [1, 'مزرعة النور'], 'R3 والتجميع القديم يُقرأ كما كان');
    });

    // ═══ R4 (الشكّ ١): رجوع المرتجع إلى القائمة كما هي ═══

    await step('R4 a return opened from the list goes back to the same list', async () => {
      fresh(OK46);
      await mount(`/sales?${PERIOD}&view=returns`);
      const list = `/sales?${PERIOD}&view=returns`;
      const returnHref = (id) => `/sales/returns/${id}?${new URLSearchParams({ back: list }).toString()}`;
      const table = tableIn('returns-table');
      t.eq(first('open-return', bodyRows(table)[0])?.getAttribute('href'), returnHref(RETURNS[0].id), 'R4 رابط المرتجع (الهاتف) برجوعه');
      await click(bodyRows(table)[1].children[1]);
      t.eq(where(), returnHref(RETURNS[1].id), 'R4 ولمس الصفّ كذلك');
      for (let i = 0; i < 40 && !first('back'); i += 1) await settle(5);
      t.eq(first('back')?.getAttribute('href'), list, 'R4 «رجوع» صفحة المرتجع إلى المرتجعات بالمدّة نفسها');
      await click(first('back'));
      // والقائمة تُقرأ بالمدّة المختارة (القارئ المزيّف يجيب بالعيّنة نفسها لأيّ مدّة، فالمعاملات هي الشاهد لا العنوان).
      t.same(
        [where(), named('sales_overview').at(-1), byAction('returns-table').length],
        [list, { p_from: '2026-12-04', p_to: '2026-12-11' }, 1],
        'R4 والرجوع يعيد المرتجعات بالمدّة المختارة لا الافتراضية',
      );
      await unmount();
      globalThis.window.matchMedia = wideMedia;
      fresh(OK46);
      await mount(`/sales?${PERIOD}&view=returns`);
      t.eq(first('open-return', bodyRows(tableIn('returns-table'))[0])?.getAttribute('href'), returnHref(RETURNS[0].id), 'R4 ورابط الرقم في الشاشة العريضة كذلك');
    });

    // ═══ R5 (الشكّ ٢): صفّ تقريرٍ بمرتجعٍ وحده ═══

    await step('R5 a report row with returns only opens its returns', async () => {
      const world = onlyReturns();
      const rpcs = { sales_overview: () => clone(world.overview), sales_report: world.report };
      const one = `p=range&from=${DAY}&to=${DAY}`;
      fresh(rpcs);
      await mount(`/sales?${one}&view=party`);
      t.same(rowsOf(tableIn('sales-report')).map((row) => row.slice(0, 2)), [['أبو علي', '0']], 'R5 أبو علي في 11/12: صفر فاتورة ومرتجعٌ وحده');
      const target = `/sales?${new URLSearchParams({ p: 'range', from: DAY, to: DAY, view: 'returns', party: ABU, pn: 'أبو علي' }).toString()}`;
      const link = first('report-open', bodyRows(tableIn('sales-report'))[0]);
      t.eq(link?.getAttribute('href'), target, 'R5 رابطه مرتجعاته (لا فواتير ليست له)');
      await click(link);
      const docs = (table) => bodyRows(table).map((tr) => descendants(tr).find((n) => n.localName === 'bdi')?.textContent ?? null);
      t.same(
        [where(), byAction('sales-table').length, docs(tableIn('returns-table')), textOf('party-off'), footOf(tableIn('returns-table'))],
        [target, 0, world.returns.map((row) => row.doc_no), 'مرتجعات «أبو علي»اعرض كلّ الزبائن', []],
        'R5 والضغط يفتح مرتجعاته الثلاثة باسمه (والمجموع للمدّة كلّها لا يُكتب تحت مرتجعات زبون)',
      );
      await click(first('party-off'));
      t.same(
        [where(), docs(tableIn('returns-table')), footOf(tableIn('returns-table'))],
        [`/sales?${one}&view=returns`, world.returns.map((row) => row.doc_no), [['مجموع المرحَّل', '79,782', '15,000', '']]],
        'R5 و«×» يعيد مرتجعات الكلّ بمجموع الخادم',
      );
      await unmount();
      fresh(rpcs);
      await mount(`/sales?${one}&view=day`);
      t.same(rowsOf(tableIn('sales-report')).map((row) => row.slice(0, 2)), [['11/12/2026', '0']], 'R5 اليوم نفسه بالتاريخ: صفر فاتورة');
      await click(bodyRows(tableIn('sales-report'))[0].children[1]);
      t.same([where(), byAction('sales-table').length, docs(tableIn('returns-table'))], [`/sales?${one}&view=returns`, 0, world.returns.map((row) => row.doc_no)], 'R5 ولمس صفّ اليوم يفتح مرتجعاته');
      await unmount();
      // «المرتجعات» بزبون الرابط في المدّة كلّها (عيّنة القاعدة): مرتجعاته وحدها (والملغى منها)، ونطاق التصدير يسمّيه.
      fresh(OK46);
      await mount(`/sales?${PERIOD}&view=returns&party=${ABU}&pn=${encodeURIComponent('أبو علي')}`);
      const mine = RETURNS.filter((row) => row.party_id === ABU);
      t.same(
        [docs(tableIn('returns-table')), footOf(tableIn('returns-table')), exported('returns-table')?.scope, exported('returns-table')?.sheet.foot],
        [mine.map((row) => row.doc_no), [], 'مرتجعات «أبو علي»', []],
        'R5 «المرتجعات» بزبون: مرتجعاته وحدها بلا مجموع المدّة، ونطاق الملفّ باسمه',
      );
    });

    // ═══ R6 (الشكّ ٣): نسخ الجهاز الحقيقية وتبديل التجميع بلا اتصال ═══

    await step('R6 offline group switch shows the device copies', async () => {
      const saved = {};
      for (const key of ['navigator', 'location', 'requestIdleCallback']) saved[key] = Object.getOwnPropertyDescriptor(globalThis, key);
      const nav = { onLine: true };
      Object.defineProperty(globalThis, 'navigator', { value: nav, configurable: true, writable: true });
      Object.defineProperty(globalThis, 'location', { value: { pathname: '/sales' }, configurable: true, writable: true });
      Object.defineProperty(globalThis, 'requestIdleCallback', { value: (fn) => setImmediate(fn), configurable: true, writable: true });
      const server = (globalThis.__keptServer = fakeServer());
      server.rpc.sales_overview = () => overview46();
      server.rpc.sales_report = (args) => report46(args);
      try {
        const k = await keptScreens();
        fresh({});
        k.onlineStore.set(true);
        k.followSession(OWNER);
        const owner = `${OWNER.workspace.userId}:${OWNER.workspace.orgId}`;
        const reportKey = (group) => k.keyOf(owner, 'sales_report', { p_from: '2026-12-04', p_to: '2026-12-11', p_group: group });
        const head = () => headersOf(tableIn('sales-report'))?.[0] ?? null;
        const labels = () => rowsOf(tableIn('sales-report')).map((row) => row[0]);
        await mount(`/sales?${PERIOD}&view=party`, k);
        await waitFor(() => head() === 'الزبون');
        await click(viewOption('حسب المادّة'));
        await waitFor(() => head() === 'المادّة');
        const kept = await waitFor(async () => {
          const keys = await keysOf();
          return keys.includes(reportKey('party')) && keys.includes(reportKey('item'));
        });
        t.same([kept, server.calls('sales_report')], [true, 2], 'R6 بالاتصال: التقريران من الخادم ونسختاهما على الجهاز');
        nav.onLine = false;
        server.mode = 'fail';
        k.onlineStore.set(false);
        const sent = server.requests.length;
        await click(viewOption('حسب الزبون'));
        await waitFor(() => head() === 'الزبون');
        t.same(
          [labels(), alerts().length, server.requests.length - sent, where()],
          [S.sales_report.party.rows.map((row) => row.label), 0, 0, `/sales?${PERIOD}&view=party`],
          'R6 بلا اتصال: «حسب الزبون» من نسخته بلا طلب',
        );
        await click(viewOption('حسب اليوم'));
        await waitFor(() => alerts().length > 0);
        const noCopy = 'لم تُقرأ هذه الصفحة على هذا الجهاز قبل انقطاع الاتصال';
        t.same(
          [alerts().some((node) => node.textContent.includes(noCopy)), where(), viewChecked(), byAction('sales-table').length],
          [true, `/sales?${PERIOD}&view=day`, 'حسب اليوم', 0],
          'R6 وما لم يُقرأ (اليوم) يقول ذلك ويبقى في تجميعه',
        );
        await click(first('sales-reports-seller'));
        await waitFor(() => (where() ?? '').includes('view=seller') && alerts().length > 0);
        t.same(
          [alerts().some((node) => node.textContent.includes(noCopy)), where(), byAction('sales-table').length, viewLabels()?.length],
          [true, `/sales?${PERIOD}&view=seller`, 0, 5],
          'R6 وتجميعٌ جديد لم يُقرأ (البائع) كذلك: لا يُحسب الانقطاع خادماً قبل 0046 (UB2-3 للرفض وحده)',
        );
        await click(viewOption('حسب المادّة'));
        await waitFor(() => head() === 'المادّة');
        t.same([labels(), alerts().length], [S.sales_report.item.rows.map((row) => row.label), 0], 'R6 و«حسب المادّة» من نسختها');
      } finally {
        await unmount();
        for (const [key, descriptor] of Object.entries(saved)) {
          if (descriptor) Object.defineProperty(globalThis, key, descriptor);
          else delete globalThis[key];
        }
        m.onlineStore.set(true);
      }
    });
  } catch (error) {
    t.ok(false, `رمى خارج الخطوات: ${error?.stack ?? error}`);
  } finally {
    if (root && rootOf) {
      const mounted = root;
      root = null;
      rootOf.flushSync(() => mounted.unmount());
    }
    delete proto.cloneNode;
    delete textProto.cloneNode;
    delete commentProto.cloneNode;
    restoreDom();
  }
}
