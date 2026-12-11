// المرتجعات في قائمة المبيعات وتقاريرها (عقد 0046 «ب» §٢، docs/plans/0046/screens-0046.md): react-dom الحقيقي على DOM صغير (dom.mjs) يشغّل مسارات المبيعات
// الحقيقية (SalesRoutes: /sales) وrepo الحقيقي (birdSales وpurchases: محلّلا sales_overview وsales_report) على core بديل يجيب بأجوبة القاعدة الحقيقية:
// fixtures/sales-0046.json (sales_overview.owner بمرتجعاته الثلاثة عشر ومجاميعه بفلوس الكلفة، وsales_report للتجميعات السبعة) لما بعد 0046، و
// fixtures/sales-0033.json (sales_overview.owner وsales_report.owner_party بلا returns ولا parts) لخادمٍ قبله.
// L1 «المرتجعات» بجانب الفواتير حين تقول القائمة إنّها بعد 0046، ولا شيء منها قبله · L2 جدول المرتجعات بالهاتف (الزبون وتحته الحالة والرقم واليوم وفاتورته
// | المبلغ | ما رُدّ | الحالة)، والملغى «—» خارج مجموع المرحَّل · L3 والعريض بأعمدة العقد السبعة · L4 الصفّ كلّه يفتح المرتجع · L5 «آخر 1,000 مرتجع» ·
// L6 الشريط: «المرتجع» (العدد والمبلغ وما رُدّ) و«الصافي بعد المرتجع»، والكلفة والربح بعده بفلوسهما (fmtMoney بلا مراتب كان يرمي) · L7 الشريط قبل 0046
// كما كان · L8 التقارير السبعة: الأربعة الجديدة شرائح «تقارير أخرى» بعد 0046 وحده · L9 أعمدة المبيعات | الخصم | المرتجع | الصافي، والصافي السالب ليومٍ
// مرتجعه أكبر من بيعه · L10 المادّة بكميتها ووحدتها · L11 النوع بالعربية، والشهر باسمه، والبائع والمخزن باسميهما · L12 التقرير قبل 0046 كما كان ·
// L13 رابط ?view=returns وخادمٌ قبل 0046: الفواتير. LIST_ONLY=L2,L9 يشغّل خطوات بعينها.
import { build } from 'esbuild';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { descendants, fire, installDom, settle } from './dom.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const S = JSON.parse(readFileSync(path.join(ROOT, 'scripts', 'tests', 'fixtures', 'sales-0046.json'), 'utf8'));
const OLD = JSON.parse(readFileSync(path.join(ROOT, 'scripts', 'tests', 'fixtures', 'sales-0033.json'), 'utf8'));
const clone = (value) => JSON.parse(JSON.stringify(value));
const real = (name) => JSON.stringify(path.join(ROOT, 'src', 'lib', 'repo', `${name}.ts`));
const routed = (file, names) => `export * from ${real(file)}; ${names.map((n) => `export const ${n} = (...a) => globalThis.__rl.call('${n}', a);`).join(' ')}`;
const ERRORS = JSON.stringify(path.join(ROOT, 'src', 'lib', 'errors.ts'));
const STUBS = {
  session: 'export const useSession = () => globalThis.__rl.session; export const sessionStore = { get: () => globalThis.__rl?.session ?? { status: "loading" } };',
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
const plugins = [
  {
    name: 'rl-stubs',
    setup(b) {
      b.onResolve({ filter: /\/lib\/session$|\/Toast$|\/lib\/repo\/purchasing$/ }, (args) => ({ path: args.path.split('/').at(-1), namespace: 'rl-stub' }));
      b.onResolve({ filter: /^html-to-image$/ }, () => ({ path: 'image', namespace: 'rl-stub' }));
      b.onLoad({ filter: /.*/, namespace: 'rl-stub' }, (args) => ({ contents: STUBS[args.path], resolveDir: ROOT, loader: 'js' }));
      b.onResolve({ filter: /^\.\/core$/ }, (args) => (CORE_FOR.test(args.importer.replace(/\\/g, '/')) ? { path: 'core', namespace: 'rl-core' } : undefined));
      b.onLoad({ filter: /.*/, namespace: 'rl-core' }, () => ({ contents: CORE, resolveDir: ROOT, loader: 'js' }));
      b.onResolve({ filter: /\.css(\?raw)?$/ }, () => ({ path: 'css', namespace: 'rl-css' }));
      b.onLoad({ filter: /.*/, namespace: 'rl-css' }, () => ({ contents: "export default '';", loader: 'js' }));
    },
  },
];

/** الحزمة: المسارات الحقيقية وحدها (ما تصدّره قائمٌ قبل 0046، فيُشغَّل الملف على الالتزام قبل البناء). */
async function bundle() {
  const entry = [
    "export { createElement as h } from 'react';",
    "export { createRoot } from 'react-dom/client';",
    "export { flushSync } from 'react-dom';",
    "export { MemoryRouter, Routes, Route, useLocation } from 'react-router-dom';",
    "export { SalesRoutes } from './src/pages/inventory/StockRoutes.tsx';",
    "export { onlineStore } from './src/lib/online.ts';",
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
  return import(`data:text/javascript;base64,${Buffer.from(`${result.outputFiles[0].text}\n// sales-returns-list bundle\n`).toString('base64')}`);
}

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
const captionOf = (table) => (table ? descendants(table).find((n) => n.localName === 'caption')?.textContent ?? null : null);
const viewOption = (label) => all().find((n) => n.getAttribute('role') === 'radio' && n.textContent === label) ?? null;
const viewLabels = () => {
  const group = all().find((n) => n.getAttribute('role') === 'radiogroup' && n.getAttribute('aria-label') === 'العرض');
  return group ? descendants(group).filter((n) => n.getAttribute('role') === 'radio').map((n) => n.textContent) : null;
};

const ws = (role) => ({
  userId: `u-${role}`, orgId: 'org-1', orgName: 'مشروع الدواجن', memberId: 'm-1', displayName: 'علي', phone: null, role, scopes: [],
  divisions: ['feed_mill', 'broiler', 'layer', 'hatchery', 'medicine', 'general'], canSeeCost: true, canSeeAccounts: true, canSeeSales: true, invites: [], subscription: 'active', confirmedAt: 1,
});
const OWNER = { status: 'ready', workspace: ws('owner'), offline: false };
// مدّة العيّنة (من 04/12/2026 إلى 11/12/2026، يوم الخادم 11/12/2026) صريحةً في الرابط، فالمعروض مدّة المطلوب لا «تُقرأ المدّة المختارة…».
const PERIOD = 'p=range&from=2026-12-04&to=2026-12-11';
const OLD_PERIOD = 'p=range&from=2026-11-10&to=2026-11-17';
const overview46 = () => clone(S.sales_overview.owner);
const overview33 = () => clone(OLD.sales_overview.owner);
const report46 = (args) => clone(S.sales_report[args.p_group]);
const RETURNS = S.sales_overview.owner.returns;

export default async function (t) {
  const restoreDom = installDom();
  let root = null;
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
    const mount = async (url) => {
      const container = globalThis.document.createElement('div');
      body().appendChild(container);
      root = m.createRoot(container);
      function Where() {
        const location = m.useLocation();
        globalThis.__rl.location = `${location.pathname}${location.search}`;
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
    const wideMedia = () => ({ matches: true, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} });
    const only = (process.env.LIST_ONLY ?? '').split(',').filter(Boolean);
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

    // ═══ L1–L5: عرض المرتجعات ═══

    await step('L1 the returns view sits next to the invoices on 0046 only', async () => {
      fresh(OK46);
      await mount(`/sales?${PERIOD}`);
      t.same(viewLabels(), ['الفواتير', 'المرتجعات', 'حسب الزبون', 'حسب المادّة', 'حسب اليوم'], 'L1 بعد 0046: «المرتجعات» بجانب «الفواتير»');
      t.same([named('sales_overview').length, byAction('sales-table').length, byAction('returns-table').length], [1, 1, 0], 'L1 والفواتير أوّلاً كما كانت');
      await unmount();
      fresh({ sales_overview: overview33 });
      await mount(`/sales?${OLD_PERIOD}`);
      t.same([viewLabels(), byAction('sales-reports').length], [['الفواتير', 'حسب الزبون', 'حسب المادّة', 'حسب اليوم'], 0], 'L1 قبل 0046 (totals.returns غائب): لا «المرتجعات» ولا «تقارير أخرى»');
    });

    await step('L2 the returns table on a phone', async () => {
      fresh(OK46);
      await mount(`/sales?${PERIOD}`);
      await click(viewOption('المرتجعات'));
      t.ok((where() ?? '').includes('view=returns'), `L2 «المرتجعات» في الرابط (${where()})`);
      t.same([named('sales_overview').length, byAction('sales-table').length, byAction('sales-search').length, byAction('sales-show').length], [1, 0, 0, 0], 'L2 من القراءة نفسها بلا قراءة ثانية، وبلا بحث الفواتير ولا تصفيتها');
      const table = tableIn('returns-table');
      t.eq(captionOf(table), 'مرتجعات البيع من 04/12/2026 إلى 11/12/2026، الأحدث أوّلاً', 'L2 عنوان الجدول بمدّته');
      t.same(headersOf(table), ['المرتجع', 'المبلغ', 'ما رُدّ', 'الحالة'], 'L2 أعمدة الهاتف: المال في الشاشة');
      const rows = bodyRows(table).map((tr) => [
        textOf('open-return', tr),
        textOf('return-status-inline', tr),
        descendants(tr).find((n) => n.localName === 'bdi')?.textContent,
        textOf('return-sale', tr),
        ...tr.children.slice(1).map((td) => td.textContent),
      ]);
      t.same(rows.length, RETURNS.length, 'L2 كلّ مرتجعات المدّة (13)');
      t.same(
        rows[0],
        ['مزرعة النور', 'مرحَّل', 'SR-2026-0013', 'من FD-2026-0017', '600', '0', 'مرحَّل'],
        'L2 الصفّ: الزبون، وتحته الحالة والرقم وفاتورته؛ ثمّ المبلغ وما رُدّ والحالة',
      );
      const walkIn = rows[RETURNS.findIndex((row) => row.doc_no === 'SR-2026-0008')];
      t.same(walkIn, ['زبون نقديّ', 'ملغى', 'SR-2026-0008', 'من MD-2026-0001', '—', '—', 'ملغى'], 'L2 الملغى (لزبون نقديّ): «—» لمبلغيه وحالته «ملغى»');
      t.same(rows[RETURNS.findIndex((row) => row.doc_no === 'SR-2026-0003')].slice(4), ['70,877', '15,000', 'مرحَّل'], 'L2 ما رُدّ نقداً من مرتجع');
      t.same(footOf(table), [['مجموع المرحَّل', '170,732', '18,500', '']], 'L2 المجموع للمرحَّل من الخادم (الملغى 4,500 ردّاً خارجه)');
    });

    await step('L3 wide columns', async () => {
      globalThis.window.matchMedia = wideMedia;
      fresh(OK46);
      await mount(`/sales?${PERIOD}&view=returns`);
      const table = tableIn('returns-table');
      t.same(headersOf(table), ['اليوم', 'الرقم', 'الزبون', 'الفاتورة', 'المبلغ', 'ما رُدّ', 'الحالة'], 'L3 العريض: اليوم | الرقم | الزبون | الفاتورة | المبلغ | ما رُدّ | الحالة');
      const rows = rowsOf(table);
      t.same(rows[0], ['11/12/2026', 'SR-2026-0013', 'مزرعة النور', 'FD-2026-0017', '600', '0', 'مرحَّل'], 'L3 الصفّ بأعمدته');
      t.same(rows.at(-1), ['09/12/2026', 'SR-2026-0001', 'أبو علي', 'FD-2026-0001', '—', '—', 'ملغى'], 'L3 والملغى «—»');
      t.same(footOf(table), [['مجموع المرحَّل', '170,732', '18,500', '']], 'L3 والمجموع تحت المبلغ وما رُدّ');
    });

    await step('L4 the whole row opens the return', async () => {
      fresh(OK46);
      await mount(`/sales?${PERIOD}&view=returns`);
      const table = tableIn('returns-table');
      // برجوعه إلى القائمة كما هي (مراجعة 0046 UB2، الشكّ ١؛ sales-reports-review R4).
      const back = `?${new URLSearchParams({ back: `/sales?${PERIOD}&view=returns` }).toString()}`;
      t.eq(first('open-return', bodyRows(table)[0])?.getAttribute('href'), `/sales/returns/${RETURNS[0].id}${back}`, 'L4 اسم الزبون رابط المرتجع (للوحة المفاتيح)');
      await click(bodyRows(table)[1].children[1]);
      t.eq(where(), `/sales/returns/${RETURNS[1].id}${back}`, 'L4 ولمس الصفّ في أيّ خليّة يفتح مرتجعه');
    });

    await step('L5 more than a thousand returns says so', async () => {
      fresh({ ...OK46, sales_overview: () => ({ ...overview46(), returns_more: true }) });
      await mount(`/sales?${PERIOD}&view=returns`);
      t.eq(textOf('returns-more'), 'تُعرض آخر 1,000 مرتجع؛ والمجاميع للمدّة كلّها.', 'L5 «آخر 1,000 مرتجع» حين لا تُعرض كلّها');
      await unmount();
      fresh(OK46);
      await mount(`/sales?${PERIOD}&view=returns`);
      t.eq(byAction('returns-more').length, 0, 'L5 وبلاه لا جملة');
    });

    // ═══ L6–L7: الشريط ═══

    await step('L6 the strip says returns and the net after them', async () => {
      fresh(OK46);
      await mount(`/sales?${PERIOD}`);
      t.same(
        [textOf('strip-sold'), textOf('strip-returns-count'), textOf('strip-returned'), textOf('strip-refunded'), textOf('strip-net')],
        ['441,332', 'المرتجع (10 مرتجعات)', '170,732', '18,500', '270,600'],
        'L6 البيع كما كان، وتحته المرتجع المرحَّل (العدد والمبلغ وما رُدّ نقداً) والصافي بعده',
      );
      await click(first('strip-more'));
      const detail = first('strip-detail');
      const labels = detail ? descendants(detail).filter((n) => n.localName === 'dt').map((n) => n.textContent) : null;
      t.same(
        [labels, textOf('strip-cost'), textOf('strip-profit')],
        [['المدفوع عند البيع', 'الكلفة بعد المرتجع', 'الربح بعد المرتجع'], '227,500.25', '43,099.75'],
        'L6 والكلفة والربح بعد المرتجع بفلوسهما (كلفة الوجبات بالكسر)',
      );
      await unmount();
      globalThis.window.matchMedia = wideMedia;
      fresh(OK46);
      await mount(`/sales?${PERIOD}&view=returns`);
      t.same([textOf('strip-net'), textOf('strip-cost')], ['270,600', '227,500.25'], 'L6 والشريط نفسه فوق المرتجعات (والتفاصيل ظاهرة في العريض)');
    });

    await step('L7 the strip before 0046 is as it was', async () => {
      fresh({ sales_overview: overview33 });
      await mount(`/sales?${OLD_PERIOD}`);
      await click(first('strip-more'));
      const detail = first('strip-detail');
      t.same(
        [byAction('strip-returns').length, textOf('strip-sold'), detail ? descendants(detail).filter((n) => n.localName === 'dt').map((n) => n.textContent) : null, textOf('strip-cost'), textOf('strip-profit')],
        [0, '871,360', ['المدفوع عند البيع', 'كلفة المبيع', 'الربح'], '759,575', '111,785'],
        'L7 بلا سطر مرتجع، والكلفة والربح باسميهما القديمين',
      );
    });

    // ═══ L8–L13: التقارير ═══

    await step('L8 seven reports: the four new ones only on 0046', async () => {
      fresh(OK46);
      await mount(`/sales?${PERIOD}`);
      const pills = first('sales-reports');
      t.same(
        [pills?.getAttribute('aria-label'), pills ? descendants(pills).filter((n) => n.localName === 'button').map((n) => [n.getAttribute('data-action'), n.textContent]) : null],
        ['تقارير أخرى', [['sales-reports-seller', 'حسب البائع'], ['sales-reports-warehouse', 'حسب المخزن'], ['sales-reports-kind', 'حسب النوع'], ['sales-reports-month', 'حسب الشهر']]],
        'L8 «تقارير أخرى»: البائع والمخزن والنوع والشهر (والثلاثة القديمة في العرض)',
      );
      await click(first('sales-reports-seller'));
      t.same([named('sales_report').map((a) => a.p_group), (where() ?? '').includes('view=seller'), first('sales-reports-seller')?.getAttribute('aria-pressed')], [['seller'], true, 'true'], 'L8 «حسب البائع» يقرأ تقريره ويبقى مختاراً');
      t.same(viewLabels()?.length, 5, 'L8 وأزرار العرض كما هي');
    });

    await step('L9 parts columns, and a negative day net', async () => {
      fresh(OK46);
      await mount(`/sales?${PERIOD}&view=day`);
      const table = tableIn('sales-report');
      t.same(headersOf(table), ['التاريخ', 'عدد الفواتير', 'المبيعات', 'الخصم', 'المرتجع', 'الصافي', 'الكلفة', 'الربح'], 'L9 الأعمدة: المبيعات | الخصم | المرتجع | الصافي ثمّ الكلفة والربح');
      const rows = rowsOf(table);
      t.same(rows[0], ['11/12/2026', '5', '51,200', '0', '125,382', '-74,182', '-66,550.06', '-7,631.94'], 'L9 يومٌ مرتجعه أكبر من بيعه: صافٍ وكلفة وربح سالبة بإشارتها');
      t.same(rows[3], ['08/12/2026', '3', '126,132', '1,999', '0', '126,132', '110,350.26', '15,781.74'], 'L9 ويومٌ بخصم بلا مرتجع');
      t.same(footOf(table), [['المجموع', '18', '441,332', '1,999', '170,732', '270,600', '227,500.25', '43,099.75']], 'L9 المجاميع من الخادم (الصافي = المبيعات − المرتجع)');
      t.eq(textOf('report-parts-hint'), 'المبيعات بعد الخصم، والمرتجع في يوم رجوعه، والصافي = المبيعات − المرتجع.', 'L9 وما تعنيه الأعمدة جملةً');
      t.eq(textOf('report-hint'), 'اضغط اليوم لترى فواتيره.', 'L9 واليوم ما زال يفتح فواتيره');
    });

    await step('L10 the item report keeps quantity and unit', async () => {
      fresh(OK46);
      await mount(`/sales?${PERIOD}&view=item`);
      const table = tableIn('sales-report');
      t.same(headersOf(table), ['المادّة', 'عدد الفواتير', 'الكمية', 'الوحدة', 'المبيعات', 'الخصم', 'المرتجع', 'الصافي', 'الكلفة', 'الربح'], 'L10 المادّة: الكمية والوحدة قبل المال');
      // مراتب الكمية من العمود كلّه (2.5 لتر من «مضاد حيوي»): 150.0.
      t.same(rowsOf(table)[0], ['علف بادئ', '3', '150.0', 'كغم', '206,048', '1,952', '103,048', '103,000', '90,000.15', '12,999.85'], 'L10 صفّ المادّة');
    });

    await step('L11 kind, month, seller and warehouse names', async () => {
      const labels = async (group) => {
        fresh(OK46);
        await mount(`/sales?${PERIOD}&view=${group}`);
        const table = tableIn('sales-report');
        const shown = [headersOf(table)?.[0], rowsOf(table).map((row) => row[0])];
        await unmount();
        return shown;
      };
      t.same(await labels('kind'), ['النوع', ['علف', 'أدوية', 'لقاحات', 'وقود']], 'L11 النوع بالعربية (الخادم يرسل رمزه)');
      t.same(await labels('month'), ['الشهر', ['كانون الأول 2026']], 'L11 الشهر باسمه');
      t.same(await labels('seller'), ['البائع', ['المالك', 'manager', 'storekeeper', 'accountant']], 'L11 البائع باسمه كما أرسله الخادم');
      t.same(await labels('warehouse'), ['المخزن', ['رصيد العلف', 'مخزن الأدوية', 'مخزن الوقود']], 'L11 المخزن باسمه');
    });

    await step('L12 a report before 0046 is as it was', async () => {
      fresh({ sales_overview: overview33, sales_report: () => clone(OLD.sales_report.owner_party) });
      await mount(`/sales?${OLD_PERIOD}&view=party`);
      const table = tableIn('sales-report');
      t.same(
        [headersOf(table), rowsOf(table)[0], byAction('report-parts-hint').length],
        [['الزبون', 'عدد الفواتير', 'المبلغ', 'الكلفة', 'الربح'], ['مزرعة النور', '3', '640,000', '555,775', '84,225'], 0],
        'L12 بلا parts: «المبلغ» وحده كما كان، بلا جملة الأعمدة',
      );
    });

    await step('L14 the invoice status counts what returns took off the debt', async () => {
      // return_credit في صفّ القائمة (0046): FD-2026-0016 طرح منها رصيد مرتجع سابق كلّها، وFD-2026-0017 وFD-2026-0015 دين طُرح منه مرتجع ولم يُدفع
      // منه شيء، وFD-2026-0002 دُفع منها جزء بعد ما طرحه المرتجع، وFD-2026-0003 دُفعت كلّها ومرتجعها طُرح منها بعد ذلك.
      fresh(OK46);
      await mount(`/sales?${PERIOD}`);
      const table = tableIn('sales-table');
      const status = (doc) => {
        const tr = bodyRows(table).find((row) => descendants(row).some((n) => n.localName === 'bdi' && n.textContent === doc));
        return tr ? textOf('sale-status-inline', tr) : null;
      };
      t.same(['FD-2026-0016', 'FD-2026-0017', 'FD-2026-0015', 'FD-2026-0002', 'FD-2026-0003'].map(status),
        ['سُوّيت بمرتجع', 'بالدين', 'بالدين', 'جزء مدفوع', 'مدفوعة'],
        'L14 الحالة من الباقي وما طرحته المرتجعات: «سُوّيت بمرتجع» لا «مدفوعة»، و«بالدين» لا «جزء مدفوع» لدينٍ لم يُدفع منه شيء');
    });

    await step('L13 a returns link on a server before 0046 shows the invoices', async () => {
      fresh({ sales_overview: overview33 });
      await mount(`/sales?${OLD_PERIOD}&view=returns`);
      t.same([byAction('returns-table').length, byAction('sales-table').length, named('sales_overview').length], [0, 1, 1], 'L13 لا مرتجعات قبل 0046: الفواتير من القراءة نفسها');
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
  }
}
