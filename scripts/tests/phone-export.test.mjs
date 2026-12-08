// «إكسل» و«PDF» بالهاتف (مراجعة المرحلة ٢، X4؛ كلمة المالك 2026-12-05: «ملف اكسل وملف بي دي اف لكل شيء»): دون 640 تُعرض البطاقات ويُخفى الجدول
// بشريطه في موضعين وحدهما (أقسام المخزن في WarehousePage، وتبويب المشتريات في بطاقة المادّة؛ بحثٌ عن «hidden sm:block» في الصفحات كلّها)، فشريطٌ للهاتف
// فوق البطاقات (PhoneExport) يصدّر الجدول المخفيّ بخصائص شريطه. StockRoutes الحقيقية بـreact-dom/client في DOM الفحوص (dom.mjs) وحزمة التصدير
// الحقيقية (lib/export بـimport() داخل الحزمة نفسها)، والبدائل: القرّاء (بصفحتين، والثانية تُمسك عند الحاجة)، والجلسة، والتنبيه، وhtml-to-image، ونافذة
// المشاركة، وتخطيطٌ مزيّف للورقة (كـtable-export)، واستيراد حزمة التصدير من شريط الهاتف (يفشل عند الطلب: بلا نت أو نسخةٌ قديمة).
// L الشريط: في كلّ قسم وفي تبويب المشتريات، للهاتف وحده (sm:hidden) ولا يُطبع، وليس داخل غلافٍ مخفيّ، وزرّاه بشكل زرّي شريط الجدول حرفاً (h-11).
// F الملفّ نفسه: «إكسل» و«PDF» من شريط الهاتف = من شريط الجدول نفسه، كلٌّ على صفحةٍ جديدة: الاسم والأوراق والخلايا (وورقة PDF ورأسها وخلاياها)، بعد
//   تحميل الصفحة الثانية بالقارئ نفسه؛ و«مصحَّح» بجانب كلفة الشراء ملاحظةٌ في عمودٍ بجانبها والكلفة رقمٌ (X2).
// B أثناء التصدير: الجاري «يُجهَّز…» مشغول والزرّان معطّلان فضغطة «PDF» لا تبدأ تصديراً ثانياً، ثمّ يعود الشريط وملفٌّ واحد.
// O فشل استيراد الحزمة: بلا اتّصال «التصدير يحتاج اتصالاً أوّل مرّة»، وباتّصال «تعذّر تحميل التصدير: أعد تحميل الصفحة ثمّ حاول مرّة أخرى»، والشريط يعود.
// M طفرات في PhoneExport وموضعَيه: كلّ طفرة يمسكها هذا الفحص نفسه.
import { build } from 'esbuild';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { descendants, fire, installDom, settle } from './dom.mjs';
import { createHarness } from './harness.mjs';
import { find, kids, open, sheetCells } from './xlsx-read.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
// JPEG حقيقيّ بثلاث نقاط عرضاً وأربع ارتفاعاً (كـtable-export): الملفّ يُبنى منه بـsrc/lib/pdf.ts الحقيقيّ.
const JPEG = 'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAYEBQYFBAYGBQYHBwYIChAKCgkJChQODwwQFxQYGBcUFhYaHSUfGhsjHBYWICwgIyYnKSopGR8tMC0oMCUoKSj/2wBDAQcHBwoIChMKChMoGhYaKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCj/wAARCAAEAAMDASIAAhEBAxEB/8QAHwAAAQUBAQEBAQEAAAAAAAAAAAECAwQFBgcICQoL/8QAtRAAAgEDAwIEAwUFBAQAAAF9AQIDAAQRBRIhMUEGE1FhByJxFDKBkaEII0KxwRVS0fAkM2JyggkKFhcYGRolJicoKSo0NTY3ODk6Q0RFRkdISUpTVFVWV1hZWmNkZWZnaGlqc3R1dnd4eXqDhIWGh4iJipKTlJWWl5iZmqKjpKWmp6ipqrKztLW2t7i5usLDxMXGx8jJytLT1NXW19jZ2uHi4+Tl5ufo6erx8vP09fb3+Pn6/8QAHwEAAwEBAQEBAQEBAQAAAAAAAAECAwQFBgcICQoL/8QAtREAAgECBAQDBAcFBAQAAQJ3AAECAxEEBSExBhJBUQdhcRMiMoEIFEKRobHBCSMzUvAVYnLRChYkNOEl8RcYGRomJygpKjU2Nzg5OkNERUZHSElKU1RVVldYWVpjZGVmZ2hpanN0dXZ3eHl6goOEhYaHiImKkpOUlZaXmJmaoqOkpaanqKmqsrO0tba3uLm6wsPExcbHyMnK0tPU1dbX2Nna4uPk5ebn6Onq8vP09fb3+Pn6/9oADAMBAAIRAxEAPwD6pooooA//2Q==';
/** حشوة الورقة في التخطيط المزيّف: الإطار أضيق من الورقة بها. */
const PAD = 64;
const REAL_INV = JSON.stringify(path.join(ROOT, 'src', 'lib', 'repo', 'inventory.ts'));
const REAL_COUNTS = JSON.stringify(path.join(ROOT, 'src', 'lib', 'repo', 'counts.ts'));
const REAL_RECOVERY = JSON.stringify(path.join(ROOT, 'src', 'lib', 'pwa', 'recovery.ts'));
const OVERRIDES = ['loadOrgSetup', 'loadStoresOverview', 'loadStockOnHand', 'loadStockValues', 'loadStockValueTotals', 'loadItemPurchases', 'loadItemLots', 'loadItemLotValues', 'loadItemMoves', 'listItemUnits', 'listItems', 'listStockDocs'];
const STUBS = {
  inventory: `export * from ${REAL_INV}; ${OVERRIDES.map((n) => `export const ${n} = (...a) => globalThis.__pe.call('${n}', a);`).join(' ')}`,
  counts: `export * from ${REAL_COUNTS}; export const loadApprovals = () => Promise.resolve({ counts: 0, uses: 0 });`,
  session: 'export const useSession = () => globalThis.__pe.session; export const sessionStore = { get: () => globalThis.__pe?.session ?? { status: "loading" } };',
  repo: "export const workspace = { loadMyWorkspace: (...a) => globalThis.__pe.call('loadMyWorkspace', a) };",
  Toast: 'export const toast = (spec) => { globalThis.__pe.toasts.push(spec); }; export function Toaster() { return null; }',
  image: 'export const toBlob = () => Promise.reject(new Error("toBlob_unused")); export const toJpeg = (node, options) => { globalThis.__pe.shots.push({ node, options }); return Promise.resolve(globalThis.__pe.jpeg); };',
  // استيراد حزمة التصدير من شريط الهاتف وحده: الحقيقيّ، أو رفضٌ كطلبٍ لم يصل (importFails).
  recovery: `import { quietly as real } from ${REAL_RECOVERY}; export * from ${REAL_RECOVERY}; export const quietly = (load) => (globalThis.__pe?.importFails ? Promise.reject(new Error('import_failed')) : real(load));`,
};
const MUTABLE = /[\\/]src[\\/]pages[\\/]inventory[\\/](?:PhoneExport|WarehousePage|ItemCardPage)\.tsx$/;
const applied = new Set();

/** StockRoutes الحقيقية محزومة؛ mutant: نصٌّ في ملفّه مرّة واحدة بالضبط يُبدَّل. */
async function bundle(mutant = null) {
  const entry = [
    "export { createElement as h } from 'react';",
    "export { createRoot } from 'react-dom/client';",
    "export { flushSync } from 'react-dom';",
    "export { MemoryRouter, Routes, Route, useLocation } from 'react-router-dom';",
    "export { default as StockRoutes } from './src/pages/inventory/StockRoutes.tsx';",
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
    plugins: [
      {
        name: 'phone-export-stubs',
        setup(b) {
          b.onResolve({ filter: /\/lib\/session$|\/lib\/repo\/inventory$|\/lib\/repo\/counts$|\/lib\/repo$|\/Toast$/ }, (args) => ({ path: args.path.endsWith('/lib/repo') ? 'repo' : args.path.split('/').at(-1), namespace: 'pe-stub' }));
          b.onResolve({ filter: /^html-to-image$/ }, () => ({ path: 'image', namespace: 'pe-stub' }));
          b.onResolve({ filter: /\/pwa\/recovery$/ }, (args) => (/[\\/]PhoneExport\.tsx$/u.test(args.importer) ? { path: 'recovery', namespace: 'pe-stub' } : undefined));
          b.onLoad({ filter: /.*/, namespace: 'pe-stub' }, (args) => ({ contents: STUBS[args.path], resolveDir: ROOT, loader: 'js' }));
          if (mutant) {
            b.onLoad({ filter: MUTABLE }, (args) => {
              if (path.basename(args.path) !== mutant.file) return undefined;
              const parts = readFileSync(args.path, 'utf8').split(mutant.from);
              if (parts.length !== 2) throw new Error(`${mutant.id}: the text is in ${mutant.file} ${parts.length - 1} times`);
              applied.add(mutant.id);
              return { contents: parts.join(mutant.to), loader: 'tsx' };
            });
          }
        },
      },
    ],
  });
  return import(`data:text/javascript;base64,${Buffer.from(result.outputFiles[0].text).toString('base64')}`);
}

// ── العيّنة ──────────────────────────────────────────────────────────────────────────────────────────────────────

const ws = { userId: 'u-1', orgId: 'org-1', orgName: 'مزرعة النور', memberId: 'mm-1', displayName: 'علي', phone: null, role: 'manager', scopes: [], divisions: ['general', 'medicine'], canSeeCost: true, canSeeAccounts: true, canSeeSales: true, invites: [], subscription: 'active', confirmedAt: 1 };
const site = { id: 's-store', name: 'مخزن المشروع', kind: 'store', divisionId: 'd-gen', divisionKind: 'general' };
const card = {
  id: 'w-gen', name: 'المخزن العامّ', kind: 'general', siteId: 's-store', siteName: 'مخزن المشروع', siteKind: 'store', divisionId: 'd-gen', divisionKind: 'general',
  itemsCount: 5, belowMinimum: 1, nearExpiry: 0, expired: 0, stockValue: 402_500_00n, saleValue: 875_000_00n, expectedProfit: 575_000_00n, itemsUnpriced: 3,
};
const org = {
  divisions: [{ id: 'd-gen', kind: 'general', goLiveOn: '2026-10-01', frozen: true }],
  sites: [], packTypes: [], expenseCategories: [],
  itemCategories: [{ id: 'c-feed', version: 1, archived: false, name: 'مواد الأكل' }],
  warehouses: [{ id: 'w-gen', version: 1, archived: false, divisionId: 'd-gen', siteId: 's-store', name: 'المخزن العامّ', kind: 'general', hasBalance: false }],
};
const stockRow = (itemId, name, baseUnit, over = {}) => ({
  itemId, name, kind: 'raw', baseUnit, tracksExpiry: false, minQty: null, archived: false, categoryId: 'c-feed', categoryName: 'مواد الأكل', barcode: null,
  available: 500_000n, expired: 0n, nearExpiry: 0n, belowMin: false, chickAgeHours: null, oldChicks: 0n,
  money: { stockValue: 300_000_00n, sellPrice: 1_750_00n, saleValue: 875_000_00n, expectedProfit: 575_000_00n }, ...over,
});
const warehouse = { id: 'w-gen', name: 'المخزن العامّ', kind: 'general', divisionId: 'd-gen', divisionKind: 'general', archived: false, hasBalance: false };
const money = { stockValue: 402_500_00n, saleValue: 875_000_00n, expectedProfit: 575_000_00n, itemsUnpriced: 3 };
// صفحتان: في الأولى قسمان («مواد الأكل» بمادّتين و«دون تصنيف»)، وفي الثانية مادّتان أخريان لـ«مواد الأكل».
const stockPages = [
  {
    warehouse, asOf: '2026-11-02T09:05:00Z', total: 5, money, next: 'c2',
    rows: [
      stockRow('i-corn', 'ذرة صفراء', 'kg'),
      stockRow('i-soy', 'صويا', 'kg', { belowMin: true, money: { stockValue: 60_000_00n, sellPrice: null, saleValue: null, expectedProfit: null } }),
      stockRow('i-vac', 'لقاح نيوكاسل', 'pc', { kind: 'vaccine', available: 30_000n, categoryId: null, categoryName: null, money: { stockValue: 2_500_00n, sellPrice: null, saleValue: null, expectedProfit: null } }),
    ],
  },
  {
    warehouse, asOf: '2026-11-02T09:05:00Z', total: 5, money, next: null,
    rows: [
      stockRow('i-oil', 'زيت نباتي', 'L', { available: 200_000n, money: { stockValue: 40_000_00n, sellPrice: null, saleValue: null, expectedProfit: null } }),
      stockRow('i-add', 'مكمّل علفي', 'kg', { available: 0n, barcode: 'ADD-1', money: { stockValue: 0n, sellPrice: 2_000_00n, saleValue: 0n, expectedProfit: 0n } }),
    ],
  },
];
const purchase = (over) => ({
  lotId: 'l-1', receivedOn: '2026-10-28', docId: 'r-1', docNo: 'PU-2026-0003', partyId: 'p-1', partyName: 'مورّد الحبوب',
  warehouseId: 'w-gen', warehouseName: 'المخزن العامّ', lineId: 'rl-1', qtyIn: 500_000n, qtyLeft: 300_000n,
  qtyInUnit: 10_000n, unitLabel: 'كيس 50 كغم', unitCode: null, factor: 50_000_000n, baseUnit: 'kg', supplierLotNo: 'L-77', expiryOn: null,
  money: { invoiceTotal: 400_000_00n, landedValue: 402_500_00n, unitCost: 805_00n, corrected: true }, ...over,
});
const item = { id: 'i-corn', name: 'ذرة صفراء', kind: 'raw', baseUnit: 'kg', tracksExpiry: false, minQty: null, archived: false, sellPrice: 1_750_00n, costPrice: null };
const purchasePages = [
  { item, warehouse: null, today: '2026-11-02', total: 2, next: 'p2', rows: [purchase({})] },
  {
    item, warehouse: null, today: '2026-11-02', total: 2, next: null,
    rows: [purchase({ lotId: 'l-0', receivedOn: '2026-09-15', docId: 'r-0', docNo: 'PU-2026-0001', partyName: 'مورّد ثانٍ', qtyLeft: 0n, money: { invoiceTotal: 350_000_00n, landedValue: 350_000_00n, unitCost: 700_00n, corrected: false } })],
  },
];

// الموضعان: url الصفحة، وحدود البحث عن شريطَي الهاتف والجدول (أوّل قسم في المخزن؛ والصفحة كلّها في بطاقة المادّة)، وقارئ الصفحة الثانية.
const PLACES = [
  { id: 'store', label: 'قسم المخزن', url: '/inventory/store/w-gen', reader: 'loadStockOnHand', cursor: 'c2', scope: () => descendants(body()).find((n) => n.localName === 'details') ?? null },
  { id: 'item', label: 'مشتريات المادّة', url: '/inventory/items/i-corn/details', reader: 'loadItemPurchases', cursor: 'p2', scope: () => body() },
];

// ── أدوات ─────────────────────────────────────────────────────────────────────────────────────────────────────────

const env = () => globalThis.__pe;
const body = () => globalThis.document.body;
const classOf = (node) => node?.getAttribute?.('class') ?? '';
const tokens = (node) => classOf(node).split(' ');
const buttonsOf = (node) => (node ? descendants(node).filter((one) => one.localName === 'button') : []);
const phoneBars = (scope) => (scope ? descendants(scope).filter((n) => n.getAttribute('data-action') === 'phone-export') : []);
/** غلاف الجدول المخفيّ بالهاتف (hidden … sm:block) وشريط الجدول فيه. */
const wrapperOf = (scope) => (scope ? descendants(scope).find((n) => tokens(n).includes('hidden') && tokens(n).includes('sm:block')) ?? null : null);
const deskBar = (scope) => descendants(wrapperOf(scope) ?? body()).find((n) => n.localName === 'div' && tokens(n).includes('print:hidden')) ?? null;
const labels = (bar) => buttonsOf(bar).map((button) => button.textContent);
const off = (node) => node?.getAttribute('disabled') !== null && node?.getAttribute('disabled') !== undefined;
const ancestors = (node) => {
  const out = [];
  for (let at = node?.parentNode; at && at !== body(); at = at.parentNode) out.push(at);
  return out;
};
const setNavigator = (value) => Object.defineProperty(globalThis, 'navigator', { value, configurable: true, writable: true });
const sharing = () => setNavigator({ onLine: true, canShare: (data) => Array.isArray(data?.files) && data.files.length === 1, share: async (data) => env().shared.push(data) });
const value = (cell) => (cell?.type === 'inlineStr' ? cell.text : cell?.v != null ? Number(cell.v) : null);

/** الملفّ مقروءاً: أسماء الأوراق وخلايا كلّ ورقة بمراجعها ونمط كلّ خلية، ومشكلات القراءة. */
async function readBook(file) {
  const book = open(new Uint8Array(await file.arrayBuffer()));
  const names = kids(find(book.trees['xl/workbook.xml'], 'sheets'), 'sheet').map((sheet) => sheet.attrs.name);
  const sheets = names.map((_, index) => {
    const { cells } = sheetCells(book.trees[`xl/worksheets/sheet${index + 1}.xml`]);
    return Object.fromEntries([...cells].map(([ref, cell]) => [ref, [value(cell), cell.s ?? null]]));
  });
  return { names, sheets, problems: [...book.problems, ...book.broken] };
}

/** ما يُقارن من ملفّ PDF: الاسم وعرض الورقة المصوَّرة ورأسها وخلايا جدولها ونوع الملفّ. */
async function readPdf(file, shot) {
  const nodes = shot?.node ? descendants(shot.node) : [];
  const textOf = (cls) => nodes.find((n) => tokens(n).includes(cls))?.textContent ?? null;
  const table = nodes.find((n) => n.localName === 'table') ?? null;
  const text = file ? Buffer.from(await file.arrayBuffer()).toString('latin1') : '';
  return {
    name: file?.name ?? null,
    type: file?.type ?? null,
    pdf: text.startsWith('%PDF-1.4'),
    width: shot?.options.width ?? null,
    head: [textOf('ofc-org'), textOf('ofc-title'), textOf('ofc-sub')],
    cells: (table ? descendants(table) : []).filter((n) => n.localName === 'td' || n.localName === 'th').map((n) => n.textContent),
  };
}

async function waitFor(done, rounds = 60) {
  for (let round = 0; round < rounds && !done(); round += 1) await settle(5);
}

// ── الفحص ────────────────────────────────────────────────────────────────────────────────────────────────────────

async function suite(m, t) {
  let root = null;
  /** القرّاء بصفحتيهما؛ gate: الصفحة الثانية تنتظر release. */
  const fresh = ({ gate = false } = {}) => {
    const asked = [];
    let release = null;
    const held = gate ? new Promise((resolve) => (release = resolve)) : null;
    const second = (reader, page) => {
      asked.push(reader);
      return held ? held.then(() => page) : page;
    };
    const handlers = {
      loadOrgSetup: () => org,
      loadStoresOverview: () => ({ today: '2026-11-02', canManage: true, canCreateItem: true, rows: [card], sites: [site] }),
      loadStockOnHand: (_warehouse, cursor) => (cursor === 'c2' ? second('c2', stockPages[1]) : stockPages[0]),
      loadStockValueTotals: () => ({ units: [], available: 0n, expired: 0n, total: 0n }),
      loadItemPurchases: (_item, _warehouse, cursor) => (cursor === 'p2' ? second('p2', purchasePages[1]) : purchasePages[0]),
      listItemUnits: () => [],
      listItems: () => ({ rows: [], total: 0, next: null }),
      listStockDocs: () => ({ rows: [], next: null, total: 0 }),
      loadMyWorkspace: () => ({ kind: 'member', workspace: ws }),
    };
    Object.assign(env(), { toasts: [], shared: [], shots: [], importFails: false });
    env().call = (name, args) => {
      const handler = handlers[name];
      if (!handler) return new Promise(() => {});
      try {
        return Promise.resolve(handler(...args));
      } catch (error) {
        return Promise.reject(error);
      }
    };
    sharing();
    return { asked, release: () => release?.() };
  };
  const mount = async (url) => {
    const container = globalThis.document.createElement('div');
    body().appendChild(container);
    root = m.createRoot(container);
    function Keyed() {
      const location = m.useLocation();
      return m.h(m.Routes, { key: location.pathname }, m.h(m.Route, { path: '/inventory/*', element: m.h(m.StockRoutes) }));
    }
    m.flushSync(() => root.render(m.h(m.MemoryRouter, { initialEntries: [url] }, m.h(Keyed))));
    await settle();
  };
  const unmount = async () => {
    if (!root) return;
    m.flushSync(() => root.unmount());
    root = null;
    body().textContent = '';
    await settle();
  };
  /** ضغطة في شريطٍ (الهاتف أو الجدول) ثمّ انتظار الملفّ؛ والملفّ والصورة والقرّاء المطلوبة والتنبيهات. */
  const exportBy = async (place, how, kind) => {
    const { asked } = fresh();
    await mount(place.url);
    const scope = place.scope();
    const bar = how === 'phone' ? phoneBars(scope)[0] : deskBar(scope);
    const button = buttonsOf(bar)[kind === 'xlsx' ? 0 : 1] ?? null;
    if (button) fire(button, 'click');
    await waitFor(() => env().shared.length > 0 || env().toasts.length > 0);
    await settle();
    const file = env().shared[0]?.files?.[0] ?? null;
    const out = { asked, file, shot: env().shots[0] ?? null, toasts: env().toasts.map((toast) => [toast.tone, toast.title]), pressed: button !== null };
    await unmount();
    return out;
  };

  try {
    for (const place of PLACES) {
      // ── L: الشريط ──────────────────────────────────────────────────────────────────────────────────────────────
      {
        fresh();
        await mount(place.url);
        const scope = place.scope();
        const bars = phoneBars(scope);
        const phone = bars[0] ?? null;
        const desk = deskBar(scope);
        const sections = descendants(body()).filter((n) => n.localName === 'details');
        t.same(
          [
            bars.length,
            place.id === 'store' ? sections.map((one) => phoneBars(one).length) : null,
            ['sm:hidden', 'print:hidden'].map((cls) => tokens(phone).includes(cls)),
            ancestors(phone).some((n) => tokens(n).includes('hidden')),
            labels(phone),
            buttonsOf(phone).map((button) => [button.getAttribute('type'), classOf(button)]),
          ],
          [
            1,
            place.id === 'store' ? [1, 1] : null,
            [true, true],
            false,
            ['إكسل', 'PDF'],
            buttonsOf(desk).map((button) => [button.getAttribute('type'), classOf(button)]),
          ],
          `L1 ${place.label}: شريط هاتفٍ واحد (وفي كلّ قسم شريطه) للهاتف وحده ولا يُطبع، ليس في غلافٍ مخفيّ، و«إكسل» و«PDF» بشكل زرّي شريط الجدول حرفاً`,
        );
        t.ok(buttonsOf(phone).every((button) => tokens(button).includes('h-11')), `L2 ${place.label}: زرّا الهاتف بارتفاع الإصبع (h-11 = 44 نقطة)`);
        await unmount();
      }

      // ── F: الملفّ نفسه ─────────────────────────────────────────────────────────────────────────────────────────
      {
        const phone = await exportBy(place, 'phone', 'xlsx');
        const desk = await exportBy(place, 'desk', 'xlsx');
        const phoneBook = phone.file ? await readBook(phone.file) : null;
        const deskBook = desk.file ? await readBook(desk.file) : null;
        t.same(
          [phone.file?.name ?? null, phoneBook, phone.asked, phone.toasts],
          [desk.file?.name ?? null, deskBook, desk.asked, desk.toasts],
          `F1 ${place.label}: «إكسل» الهاتف = «إكسل» الجدول: الاسم والأوراق وكلّ خلية بقيمتها ونمطها، بعد تحميل الصفحة الثانية بالقارئ نفسه`,
        );
        const sheet = phoneBook?.sheets[0] ?? {};
        t.same(
          [phone.pressed, phone.asked, phoneBook?.problems, (sheet.A2?.[0] ?? '').includes('· كلّ الصفحات ·'), place.id === 'store' ? ['A4', 'A5', 'A6', 'A7'].map((ref) => sheet[ref]?.[0] ?? null) : ['A4', 'A5'].map((ref) => sheet[ref]?.[0] ?? null)],
          [true, [place.cursor], [], true, place.id === 'store' ? ['ذرة صفراء', 'صويا', 'زيت نباتي', 'مكمّل علفي'] : ['28/10/2026', '15/09/2026']],
          `F2 ${place.label}: ملفّ الهاتف بالصفوف كلّها (الصفحة الثانية حُمّلت) و«كلّ الصفحات» في نطاقه (${sheet.A2?.[0]})`,
        );
        if (place.id === 'item') {
          t.same(
            ['I3', 'I4', 'I5', 'J3', 'J4', 'J5', 'K3'].map((ref) => sheet[ref]?.[0] ?? null),
            ['الكلفة بعد التحميلات', 402500, 350000, 'ملاحظة الكلفة بعد التحميلات', 'مصحَّح', null, 'المتبقّي من الوجبة (كغم)'],
            'F5 مشتريات المادّة: الكلفة بعد التحميلات رقمٌ يُجمع، و«مصحَّح» بجانبها ملاحظةٌ في عمودٍ بعدها (مراجعة المرحلة ٢ X2)',
          );
        }
      }
      {
        const phone = await exportBy(place, 'phone', 'pdf');
        const desk = await exportBy(place, 'desk', 'pdf');
        const phonePdf = await readPdf(phone.file, phone.shot);
        const deskPdf = await readPdf(desk.file, desk.shot);
        t.same(
          [phonePdf, phone.asked],
          [deskPdf, desk.asked],
          `F3 ${place.label}: «PDF» الهاتف = «PDF» الجدول: الاسم والنوع وعرض الورقة ورأسها (المنشأة والعنوان والنطاق) وكلّ خلية`,
        );
        t.same([phonePdf.pdf, phonePdf.type, phonePdf.cells.length > 4], [true, 'application/pdf', true], `F4 ${place.label}: ملفّ PDF حقيقيّ بجدوله`);
      }
    }

    // ── B: أثناء التصدير ────────────────────────────────────────────────────────────────────────────────────────
    for (const place of PLACES) {
      const { asked, release } = fresh({ gate: true });
      await mount(place.url);
      const phone = phoneBars(place.scope())[0] ?? null;
      const [xlsx, pdf] = buttonsOf(phone);
      if (xlsx) fire(xlsx, 'click');
      await settle(10);
      const during = [labels(phone), buttonsOf(phone).map(off), buttonsOf(phone)[0]?.getAttribute('aria-busy') ?? null];
      if (pdf) fire(pdf, 'click');
      await settle(10);
      release();
      await waitFor(() => labels(phone)[0] === 'إكسل' && env().shared.length > 0);
      await settle();
      t.same(
        [during, asked, labels(phone), buttonsOf(phone).map(off), env().shared.map((data) => (data.files?.[0]?.name ?? '').endsWith('.xlsx'))],
        [[['يُجهَّز…', 'PDF'], [true, true], 'true'], [place.cursor], ['إكسل', 'PDF'], [false, false], [true]],
        `B1 ${place.label}: أثناء التصدير «يُجهَّز…» مشغولٌ والزرّان معطّلان فضغطة «PDF» لا تبدأ تصديراً ثانياً؛ ثمّ يعود الشريط وملفٌّ واحد`,
      );
      await unmount();
    }

    // ── O: فشل استيراد الحزمة ───────────────────────────────────────────────────────────────────────────────────
    {
      const place = PLACES[0];
      fresh();
      await mount(place.url);
      const phone = phoneBars(place.scope())[0] ?? null;
      env().importFails = true;
      setNavigator({ onLine: false });
      const [first, second] = buttonsOf(phone);
      if (first) fire(first, 'click');
      await waitFor(() => env().toasts.length > 0);
      await settle();
      const offline = [env().toasts.map((toast) => [toast.tone, toast.title]), labels(phone), buttonsOf(phone).map(off)];
      env().toasts.length = 0;
      setNavigator({ onLine: true });
      if (second) fire(second, 'click');
      await waitFor(() => env().toasts.length > 0);
      await settle();
      const online = [env().toasts.map((toast) => [toast.tone, toast.title]), labels(phone), buttonsOf(phone).map(off)];
      t.same(
        [offline, online, env().shared.length],
        [
          [[['warning', 'التصدير يحتاج اتصالاً أوّل مرّة']], ['إكسل', 'PDF'], [false, false]],
          [[['warning', 'تعذّر تحميل التصدير: أعد تحميل الصفحة ثمّ حاول مرّة أخرى']], ['إكسل', 'PDF'], [false, false]],
          0,
        ],
        'O1 الحزمة لم تُحمَّل: بلا اتّصال «التصدير يحتاج اتصالاً أوّل مرّة»، وباتّصال (نسخةٌ قديمة) «أعد تحميل الصفحة»، والشريط يعود بلا ملفّ',
      );
      await unmount();
    }
  } finally {
    await unmount();
  }
}

// ── الطفرات ──────────────────────────────────────────────────────────────────────────────────────────────────────

const MUTANTS = [
  { id: 'PE1', file: 'PhoneExport.tsx', from: '"flex justify-end gap-2 sm:hidden print:hidden"', to: '"flex justify-end gap-2 print:hidden"', why: 'الشريط في الحاسوب أيضاً (فوق الجدول بشريطه)' },
  { id: 'PE2', file: 'PhoneExport.tsx', from: 'disabled={!!busy}', to: 'disabled={false}', why: 'ضغطة ثانية تبدأ تصديراً ثانياً' },
  { id: 'PE3', file: 'PhoneExport.tsx', from: '.finally(() => setBusy(null));', to: ';', why: 'الشريط يبقى مشغولاً' },
  { id: 'PE4', file: 'PhoneExport.tsx', from: 'navigator.onLine === false ?', to: 'true ?', why: 'باتّصالٍ «يحتاج اتصالاً» لا «أعد تحميل الصفحة»' },
  { id: 'PE5', file: 'PhoneExport.tsx', from: "busy === kind ? t('export.busy', 'يُجهَّز…') :", to: '', why: 'بلا «يُجهَّز…»' },
  { id: 'PE6', file: 'PhoneExport.tsx', from: 'exporter.exportIn(kind, table.current)', to: "exporter.exportIn('xlsx', table.current)", why: '«PDF» يصنع إكسل' },
  { id: 'PE7', file: 'PhoneExport.tsx', from: 'variant="secondary"', to: 'variant="primary"', why: 'شكلٌ غير شكل شريط الجدول' },
  { id: 'PE8', file: 'WarehousePage.tsx', from: '<div ref={tableBox} className="hidden pt-4 sm:block">', to: '<div className="hidden pt-4 sm:block">', why: 'قسم المخزن بلا غلاف: الهاتف بلا ملفّ' },
  { id: 'PE9', file: 'ItemCardPage.tsx', from: '<PhoneExport table={tableBox} />', to: '', why: 'المشتريات بلا شريط هاتف' },
  { id: 'PE10', file: 'WarehousePage.tsx', from: '<PhoneExport table={tableBox} />', to: '', why: 'قسم المخزن بلا شريط هاتف' },
  { id: 'PE11', file: 'ItemCardPage.tsx', from: '<span className="text-xs text-ink-muted" data-export-note="">', to: '<span className="text-xs text-ink-muted">', why: '«مصحَّح» داخل الرقم: الكلفة نصٌّ لا يُجمع (X2)' },
];

export default async function (t) {
  const restore = installDom();
  const saved = { navigator: Object.getOwnPropertyDescriptor(globalThis, 'navigator'), Date: globalThis.Date };
  const proto = Object.getPrototypeOf(globalThis.document.body);
  const textProto = Object.getPrototypeOf(globalThis.document.createTextNode(''));
  const commentProto = Object.getPrototypeOf(globalThis.document.createComment(''));
  // ما لا يحمله dom.mjs وتحتاجه الورقة (كـtable-export): نسخ العقد، وتخطيطٌ مزيّف (الإطار عرض الورقة ناقص حشوتها، والجدول 300 أو الإطار).
  const cloneOf = function cloneNode(deep) {
    if (this.nodeType === 3) return this.ownerDocument.createTextNode(this.nodeValue);
    if (this.nodeType === 8) return this.ownerDocument.createComment(this.nodeValue);
    const copy = this.ownerDocument.createElement(this.localName);
    for (const [key, val] of this._attrs) copy._attrs.set(key, val);
    if (deep) for (const child of this.childNodes) copy.appendChild(child.cloneNode(true));
    return copy;
  };
  const paperWidthOf = (node) => {
    for (let at = node; at; at = at.parentNode) if (at.getAttribute?.('data-export') !== null && at.getAttribute?.('data-export') !== undefined) return Number.parseFloat(at.style.width) || 0;
    return 0;
  };
  const rect = (width) => ({ top: 0, bottom: 0, left: 0, right: width, width, height: 0 });
  proto.cloneNode = cloneOf;
  textProto.cloneNode = cloneOf;
  commentProto.cloneNode = cloneOf;
  proto.getBoundingClientRect = function boundingRect() {
    return this.localName === 'table' ? rect(Math.max(300, paperWidthOf(this) - PAD)) : rect(0);
  };
  Object.defineProperty(proto, 'clientWidth', {
    configurable: true,
    get() {
      return tokens(this).includes('ofc-frame') ? Math.max(0, paperWidthOf(this) - PAD) : 0;
    },
  });
  // ساعة الجهاز ثابتة: «صُدِّر في» واسم الملفّ واحدٌ في الطريقين.
  const RealDate = Date;
  const clock = new RealDate(2026, 10, 2, 9, 5).getTime();
  class FixedDate extends RealDate {
    constructor(...args) {
      if (args.length) super(...args);
      else super(clock);
    }
    static now() {
      return clock;
    }
  }
  globalThis.__pe = { session: { status: 'ready', workspace: ws }, jpeg: JPEG, toasts: [], shared: [], shots: [], importFails: false, call: () => new Promise(() => {}) };
  globalThis.Date = FixedDate;
  try {
    await suite(await bundle(), t);
    let caught = 0;
    for (const mutant of MUTANTS) {
      let m;
      try {
        m = await bundle(mutant);
      } catch (error) {
        t.ok(false, `${mutant.id} لا تنطبق: ${error.message}`);
        continue;
      }
      if (!applied.has(mutant.id)) {
        t.ok(false, `${mutant.id} لا تنطبق: ${mutant.file} ليس في الحزمة`);
        continue;
      }
      const probe = createHarness();
      try {
        await suite(m, probe.t);
      } catch {
        probe.t.ok(false, 'crashed');
      }
      const hit = probe.result().failures.length > 0;
      if (hit) caught += 1;
      t.ok(hit, `${mutant.id} (${mutant.why}) يمسكها الفحص`);
    }
    console.log(`  phone-export: ${caught} of ${MUTANTS.length} mutants caught`);
  } finally {
    globalThis.Date = saved.Date;
    delete proto.cloneNode;
    delete textProto.cloneNode;
    delete commentProto.cloneNode;
    delete proto.getBoundingClientRect;
    delete proto.clientWidth;
    if (saved.navigator) Object.defineProperty(globalThis, 'navigator', saved.navigator);
    else delete globalThis.navigator;
    delete globalThis.__pe;
    restore();
  }
}
