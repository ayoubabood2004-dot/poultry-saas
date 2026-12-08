// المدّة الافتراضية «حتى اليوم» ونسخ القراءة على الجهاز (مراجعة «ن» N6): الصفحات الحقيقية (كشف الجهة، وكشف الصندوق، والمصاريف، وصفحة الخلطة
// بسجلّها) على react-dom (dom.mjs)، وlib/repo الحقيقي على postgrest-js وخادم مزيّف (kept-kit) يحسب «اليوم» كالقاعدة (coalesce(p_to, app_today())
// ويرفض period_required)، والنسخ في fake-indexeddb، وساعة الجهاز تتحرّك (Date بديل). الجلسة والإشعار بديلان.
// د١ قُرئت الصفحة يوم D والاتصال قائم، ففُتحت بلا اتصال صباح D+1 من نسخة الأمس (كانت «لم تُقرأ هذه الصفحة…»: المفتاح كان يحمل يوم الجهاز)،
//    والمدّة المعروضة من الجواب (يوم نسخته) لا من ساعة الجهاز؛ والاتصال قائم: المفتاح نفسه والمدّة حتى يوم الخادم.
// د٢ صباح أوّل سنة (أو شهر للمصاريف) بلا اتصال: لا نسخة للمدّة الجديدة، فتُعرض نسخة المدّة التي قبلها بمدّتها؛ وساعة الجهاز سبقت الخادم إلى سنة
//    جديدة (الخادم يرفض period_required): تُقرأ التي قبلها من الخادم.
// د٣ سجلّ الخلطة: آخر 90 يوماً حتى يوم الخادم من قراءة الصفحة نفسها (items_overview)، فيُفتح بلا اتصال صباح الغد.
import 'fake-indexeddb/auto';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { descendants, installDom, settle } from './dom.mjs';
import { allCopies, fakeServer, json, keptBundle, pause, ready, ROOT, waitFor } from './kept-kit.mjs';

const STUBS = {
  session: 'export const useSession = () => globalThis.__ks.session; export const sessionStore = { get: () => globalThis.__ks?.session ?? { status: "loading" }, subscribe: () => () => {} };',
  Toast: 'export const toast = (spec) => { globalThis.__ks.toasts.push(spec); }; export function Toaster() { return null; }',
};
const stubs = {
  name: 'kept-dates-stubs',
  setup(b) {
    b.onResolve({ filter: /\/lib\/session$|\/Toast$/ }, (args) => ({ path: args.path.split('/').at(-1), namespace: 'kd-stub' }));
    b.onLoad({ filter: /.*/, namespace: 'kd-stub' }, (args) => ({ contents: STUBS[args.path], resolveDir: ROOT, loader: 'js' }));
  },
};

const screens = () =>
  keptBundle(
    [
      "export { createElement as h } from 'react';",
      "export { createRoot } from 'react-dom/client';",
      "export { flushSync } from 'react-dom';",
      "export { MemoryRouter, Routes, Route } from 'react-router-dom';",
      "export { default as PartyStatementPage } from './src/pages/accounts/PartyStatementPage.tsx';",
      "export { default as CashStatementPage } from './src/pages/accounts/CashStatementPage.tsx';",
      "export { default as ExpensesPage } from './src/pages/accounts/ExpensesPage.tsx';",
      "export { default as RecipePage } from './src/pages/mill/RecipePage.tsx';",
      "export { followSession } from './src/lib/keptOwner.ts';",
      "export { onlineStore } from './src/lib/online.ts';",
      "export { shownStore } from './src/lib/repo/kept.ts';",
    ],
    { loader: 'tsx', plugins: [stubs] },
  );

const fixture = (name) => JSON.parse(readFileSync(path.join(ROOT, 'scripts', 'tests', 'fixtures', name), 'utf8'));
const clone = (value) => JSON.parse(JSON.stringify(value));
const PARTY = fixture('money-b.json').party_statement_v2.customer;
const CASH = fixture('money-a.json').cash_statement;
const MILL = fixture('mill4-contract.json');
const ITEMS = fixture('store-colors-0040.json').items_overview;

const WS = {
  userId: 'u-1', orgId: 'org-1', orgName: 'مزرعة', memberId: 'mm-1', displayName: 'علي', phone: null, role: 'owner', scopes: [], divisions: ['feed_mill', 'broiler'],
  canSeeCost: true, canSeeAccounts: true, canSeeSales: true, invites: [], subscription: 'active', confirmedAt: 1,
};

const body = () => globalThis.document.body;
const all = () => descendants(body());
const byAction = (name) => all().filter((node) => node.getAttribute('data-action') === name);
const text = () => body().textContent;
/** خانتا «من» و«إلى» في PeriodFilter بقيمتيهما كما تُعرضان. */
const periodInputs = () => {
  const inputs = all().filter((node) => node.localName === 'input');
  return [inputs.find((node) => node.id.endsWith('-from'))?.value ?? null, inputs.find((node) => node.id.endsWith('-to'))?.value ?? null];
};
const fmt = (day) => `${day.slice(8, 10)}/${day.slice(5, 7)}/${day.slice(0, 4)}`;
const NO_COPY = 'لم تُقرأ هذه الصفحة على هذا الجهاز';

export default async function (t) {
  const restoreDom = installDom();
  const saved = {};
  for (const key of ['navigator', 'location', 'requestIdleCallback']) saved[key] = Object.getOwnPropertyDescriptor(globalThis, key);
  const RealDate = globalThis.Date;
  // ساعة الجهاز: ظهراً بالتوقيت العالمي، فيوم الجهاز واحد بالتوقيت العالمي وببغداد (+3).
  let clock = RealDate.UTC(2026, 11, 8, 12, 0, 0);
  class DeviceDate extends RealDate {
    constructor(...args) {
      if (args.length === 0) super(clock);
      else super(...args);
    }
    static now() {
      return clock;
    }
  }
  globalThis.Date = DeviceDate;
  const nav = { onLine: true };
  Object.defineProperty(globalThis, 'navigator', { value: nav, configurable: true, writable: true });
  Object.defineProperty(globalThis, 'location', { value: { pathname: '/' }, configurable: true, writable: true });
  Object.defineProperty(globalThis, 'requestIdleCallback', { value: (fn) => setImmediate(fn), configurable: true, writable: true });
  globalThis.__ks = { session: { status: 'ready', workspace: WS, offline: false }, toasts: [] };

  // الخادم: «اليوم» يومه هو (app_today)، وآخر المدّة null = يومه، وأوّلها بعد آخرها مرفوض (period_required) كما في 0016 و0024.
  let serverToday = '2026-12-08';
  const server = (globalThis.__keptServer = fakeServer());
  const PERIODS = new Set(['party_statement_v2', 'report_cash_statement', 'report_expenses']);
  server.rpc.party_statement_v2 = (b) => ({ ...clone(PARTY), from: b.p_from, to: b.p_to ?? serverToday, today: serverToday });
  server.rpc.report_cash_statement = (b) => ({ ...clone(CASH), from: b.p_from, to: b.p_to ?? serverToday });
  server.rpc.report_expenses = (b) => ({
    from: `${b.p_from.slice(0, 7)}-01`,
    to: b.p_to ?? serverToday,
    division_id: b.p_division,
    divisions: { visible: 1, total: 1 },
    rows: [],
    next: null,
    totals: { total: '0', count: 0, by_category: [], by_source: [], by_month: [] },
  });
  server.rpc.recipe_detail = () => clone(MILL.recipe_detail.materials_only);
  server.rpc.recipe_history = () => clone(MILL.recipe_history.period);
  server.rpc.items_overview = () => ({ ...clone(ITEMS), today: serverToday });
  const baseFetch = server.fetch.bind(server);
  server.fetch = async (url, init) => {
    const name = /\/rpc\/([a-z0-9_]+)$/.exec(new URL(String(url)).pathname)?.[1] ?? null;
    if (name && PERIODS.has(name) && server.mode === 'ok' && server.modes.length === 0) {
      const b = init?.body ? JSON.parse(init.body) : {};
      if (b.p_from > (b.p_to ?? serverToday)) {
        server.requests.push({ name, body: b, query: '' });
        return json({ code: 'P0001', message: 'period_required', hint: 'حدّد المدّة: من تاريخ إلى تاريخ لا يسبقه.', details: null }, 400);
      }
    }
    return baseFetch(url, init);
  };
  const sent = (name, from = 0) => server.requests.slice(from).filter((request) => request.name === name).map((request) => request.body);
  const goOffline = (m) => {
    nav.onLine = false;
    server.mode = 'fail';
    m.onlineStore.set(false);
  };
  const goOnline = (m) => {
    nav.onLine = true;
    server.mode = 'ok';
    m.onlineStore.set(true);
  };
  /** الجهاز في يومٍ (07:00 ببغداد = 04:00 بالتوقيت العالمي، ويوم الجهاز واحد بهما) والخادم في يومه. */
  const at = (deviceDay, serverDay = deviceDay) => {
    clock = RealDate.UTC(Number(deviceDay.slice(0, 4)), Number(deviceDay.slice(5, 7)) - 1, Number(deviceDay.slice(8, 10)), 4, 0, 0);
    serverToday = serverDay;
  };
  const section = async (name, run) => {
    try {
      await run();
    } catch (error) {
      t.ok(false, `${name}: رمى ${error?.stack ?? error}`);
    }
  };

  let m = null;
  let root = null;
  const unmount = async () => {
    if (root) m.flushSync(() => root.unmount());
    root = null;
    body().textContent = '';
    m.shownStore.set({ ...m.shownStore.get(), shown: [] });
    await settle();
  };
  /** يركّب الصفحة بمسارها وينتظر حتى تنتهي قراءاتها (done)، ويرجع الطلبات التي خرجت. */
  const open = async (start, pattern, Page, done) => {
    await unmount();
    const before = server.requests.length;
    globalThis.location.pathname = start.split('?')[0];
    const container = globalThis.document.createElement('div');
    body().appendChild(container);
    root = m.createRoot(container);
    m.flushSync(() => root.render(m.h(m.MemoryRouter, { initialEntries: [start] }, m.h(m.Routes, null, m.h(m.Route, { path: pattern, element: m.h(Page) })))));
    await settle(80);
    await waitFor(async () => {
      await settle(5);
      return done();
    });
    await settle(40);
    await pause(20);
    await settle(20);
    return before;
  };
  const saves = async (name, count) => waitFor(async () => (await allCopies()).filter((copy) => copy.name === name).length >= count);

  try {
    m = await screens();
    m.followSession(ready('u-1', 'org-1'));
    const partyId = PARTY.party.id;
    const accountId = CASH.account.id;

    // ── كشف الجهة ──
    await section('party', async () => {
      const page = () => open(`/accounts/parties/${partyId}`, '/accounts/parties/:id', m.PartyStatementPage, () => byAction('head-period').length > 0 || text().includes('تعذّر تحميل'));
      const shownPeriod = () => byAction('head-period')[0]?.textContent ?? `(بلا كشف: ${text().slice(0, 200)})`;
      at('2026-12-08');
      goOnline(m);
      let from = await page();
      t.same(sent('party_statement_v2', from), [{ p_party: partyId, p_book: null, p_from: '2026-01-01', p_to: null }], 'د١ كشف الجهة: العرض الافتراضيّ حتى يوم الخادم (p_to = null)');
      t.eq(shownPeriod(), `من ${fmt('2026-01-01')} إلى ${fmt('2026-12-08')}`, 'د١ كشف الجهة: المدّة من الجواب');
      t.ok(await saves('party_statement_v2', 1), 'د١ كشف الجهة: ونسخته على الجهاز');

      // صباح الغد في المكتب بلا اتصال.
      at('2026-12-09', '2026-12-09');
      goOffline(m);
      from = await page();
      t.same(
        [text().includes(NO_COPY), shownPeriod(), periodInputs(), sent('party_statement_v2', from).length],
        [false, `من ${fmt('2026-01-01')} إلى ${fmt('2026-12-08')}`, [fmt('2026-01-01'), fmt('2026-12-08')], 0],
        'د١ كشف الجهة: بلا اتصال صباح الغد يُفتح من نسخة الأمس بمدّتها (حتى يوم نسختها لا يوم الجهاز، في رأس الكشف وفي خانتي المدّة)',
      );

      // عاد الاتصال: المفتاح نفسه، والمدّة حتى يوم الخادم الجديد.
      goOnline(m);
      from = await page();
      t.same(sent('party_statement_v2', from), [{ p_party: partyId, p_book: null, p_from: '2026-01-01', p_to: null }], 'د١ كشف الجهة: والاتصال قائم: الطلب نفسه');
      t.eq(shownPeriod(), `من ${fmt('2026-01-01')} إلى ${fmt('2026-12-09')}`, 'د١ كشف الجهة: والمدّة حتى يوم الخادم الجديد');

      // صباح أوّل سنة بلا اتصال: لا نسخة لسنة 2027، فتُعرض نسخة 2026 بمدّتها.
      at('2027-01-01', '2027-01-01');
      goOffline(m);
      await page();
      t.same(
        [text().includes(NO_COPY), shownPeriod(), periodInputs()],
        [false, `من ${fmt('2026-01-01')} إلى ${fmt('2026-12-09')}`, [fmt('2026-01-01'), fmt('2026-12-09')]],
        'د٢ كشف الجهة: صباح أوّل سنة بلا اتصال يعرض آخر ما قُرئ (سنة 2026 بمدّتها)، لا «لم تُقرأ هذه الصفحة»',
      );

      // ساعة الجهاز سبقت الخادم إلى سنة جديدة: الخادم يرفض أوّل المدّة بعد يومه، فتُقرأ السنة التي قبلها منه.
      at('2027-01-01', '2026-12-31');
      goOnline(m);
      from = await page();
      t.same(
        sent('party_statement_v2', from).map((args) => [args.p_from, args.p_to]),
        [['2027-01-01', null], ['2026-01-01', null]],
        'د٢ كشف الجهة: period_required ثمّ السنة التي قبلها',
      );
      t.same([text().includes('تعذّر تحميل'), shownPeriod()], [false, `من ${fmt('2026-01-01')} إلى ${fmt('2026-12-31')}`], 'د٢ كشف الجهة: والكشف حتى يوم الخادم');

      // والخادم في السنة الجديدة: السنة الجديدة وحدها.
      at('2027-01-01', '2027-01-01');
      from = await page();
      t.same(sent('party_statement_v2', from).map((args) => [args.p_from, args.p_to]), [['2027-01-01', null]], 'د٢ كشف الجهة: والخادم في السنة الجديدة: طلبٌ واحد');
      t.eq(shownPeriod(), `من ${fmt('2027-01-01')} إلى ${fmt('2027-01-01')}`, 'د٢ كشف الجهة: بمدّة السنة الجديدة');

      // مدّةٌ صريحة في الرابط تُطلب كما هي.
      from = await open(`/accounts/parties/${partyId}?from=2026-10-01&to=2026-10-31`, '/accounts/parties/:id', m.PartyStatementPage, () => byAction('head-period').length > 0);
      t.same(sent('party_statement_v2', from).map((args) => [args.p_from, args.p_to]), [['2026-10-01', '2026-10-31']], 'د١ كشف الجهة: المدّة المختارة تُطلب بآخرها');
      await unmount();
    });

    // ── كشف الصندوق ──
    await section('cash', async () => {
      const page = () => open(`/accounts/cash/${accountId}`, '/accounts/cash/:id', m.CashStatementPage, () => text().includes(CASH.account.name) || text().includes('تعذّر تحميل'));
      at('2026-12-08');
      goOnline(m);
      let from = await page();
      t.same(sent('report_cash_statement', from), [{ p_account: accountId, p_from: '2026-01-01', p_to: null }], 'د١ كشف الصندوق: حتى يوم الخادم (p_to = null)');
      t.same(periodInputs(), [fmt('2026-01-01'), fmt('2026-12-08')], 'د١ كشف الصندوق: المدّة المعروضة من الجواب');
      t.ok(await saves('report_cash_statement', 1), 'د١ كشف الصندوق: ونسخته على الجهاز');

      at('2026-12-09', '2026-12-09');
      goOffline(m);
      await page();
      t.same([text().includes(NO_COPY), text().includes(CASH.account.name), periodInputs()], [false, true, [fmt('2026-01-01'), fmt('2026-12-08')]], 'د١ كشف الصندوق: بلا اتصال صباح الغد من نسخة الأمس بمدّتها');

      at('2027-01-01', '2027-01-01');
      await page();
      t.same([text().includes(NO_COPY), periodInputs()], [false, [fmt('2026-01-01'), fmt('2026-12-08')]], 'د٢ كشف الصندوق: صباح أوّل سنة بلا اتصال: نسخة السنة التي قبلها');

      at('2027-01-01', '2026-12-31');
      goOnline(m);
      from = await page();
      t.same(sent('report_cash_statement', from).map((args) => [args.p_from, args.p_to]), [['2027-01-01', null], ['2026-01-01', null]], 'د٢ كشف الصندوق: period_required ثمّ السنة التي قبلها');
      t.same(periodInputs(), [fmt('2026-01-01'), fmt('2026-12-31')], 'د٢ كشف الصندوق: حتى يوم الخادم');
      await unmount();
    });

    // ── المصاريف ──
    await section('expenses', async () => {
      const page = () => open('/accounts/expenses', '/accounts/expenses', m.ExpensesPage, () => periodInputs()[0] !== null && (sent('report_expenses').length > 0 || text().includes('تعذّر تحميل')) && !text().includes('جارٍ الفتح'));
      at('2026-12-08');
      goOnline(m);
      let from = await page();
      t.same(sent('report_expenses', from), [{ p_from: '2026-12-01', p_to: null, p_division: null, p_after: null, p_limit: 50 }], 'د١ المصاريف: من أوّل الشهر حتى يوم الخادم (p_to = null)');
      t.same(periodInputs(), [fmt('2026-12-01'), fmt('2026-12-08')], 'د١ المصاريف: المدّة من الجواب');
      t.ok(await saves('report_expenses', 1), 'د١ المصاريف: ونسختها على الجهاز');

      at('2026-12-09', '2026-12-09');
      goOffline(m);
      await page();
      t.same([text().includes(NO_COPY), periodInputs()], [false, [fmt('2026-12-01'), fmt('2026-12-08')]], 'د١ المصاريف: بلا اتصال صباح الغد من نسخة الأمس بمدّتها');

      // أوّل الشهر (وأوّل السنة) بلا اتصال: نسخة الشهر الذي قبله.
      at('2027-01-01', '2027-01-01');
      await page();
      t.same([text().includes(NO_COPY), periodInputs()], [false, [fmt('2026-12-01'), fmt('2026-12-08')]], 'د٢ المصاريف: صباح أوّل شهر بلا اتصال: نسخة الشهر الذي قبله بمدّتها');

      at('2027-01-01', '2026-12-31');
      goOnline(m);
      from = await page();
      t.same(sent('report_expenses', from).map((args) => [args.p_from, args.p_to]), [['2027-01-01', null], ['2026-12-01', null]], 'د٢ المصاريف: period_required ثمّ الشهر الذي قبله');
      t.same(periodInputs(), [fmt('2026-12-01'), fmt('2026-12-31')], 'د٢ المصاريف: حتى يوم الخادم');
      await unmount();
    });

    // ── سجلّ الخلطة ──
    await section('recipe', async () => {
      const period = () => byAction('history-period')[0]?.textContent ?? '';
      const page = () => open('/mill/recipe/r-1', '/mill/recipe/:id', m.RecipePage, () => byAction('history-totals').length > 0 || byAction('recipe-history').some((node) => node.textContent.includes('تعذّر تحميل')));
      at('2026-12-08');
      goOnline(m);
      let from = await page();
      t.same(sent('recipe_history', from), [{ p_recipe: 'r-1', p_from: '2026-09-10', p_to: '2026-12-08' }], 'د٣ السجلّ: آخر 90 يوماً حتى يوم الخادم (items_overview)');
      t.eq(period(), `من ${fmt('2026-09-10')} إلى ${fmt('2026-12-08')}`, 'د٣ السجلّ: والمدّة مكتوبة');
      t.ok(await saves('recipe_history', 1), 'د٣ السجلّ: ونسخته على الجهاز');

      at('2026-12-09', '2026-12-09');
      goOffline(m);
      await page();
      const section3 = byAction('recipe-history')[0]?.textContent ?? '';
      t.same(
        [section3.includes(NO_COPY), byAction('history-totals').length, period()],
        [false, 1, `من ${fmt('2026-09-10')} إلى ${fmt('2026-12-08')}`],
        `د٣ السجلّ: بلا اتصال صباح الغد يُفتح من نسخة الأمس بمدّتها (${section3.slice(0, 160)})`,
      );

      goOnline(m);
      from = await page();
      t.same(sent('recipe_history', from), [{ p_recipe: 'r-1', p_from: '2026-09-11', p_to: '2026-12-09' }], 'د٣ السجلّ: والاتصال قائم: حتى يوم الخادم الجديد');
      await unmount();
    });
  } finally {
    globalThis.Date = RealDate;
    delete globalThis.__keptServer;
    delete globalThis.__ks;
    for (const [key, desc] of Object.entries(saved)) {
      if (desc) Object.defineProperty(globalThis, key, desc);
      else delete globalThis[key];
    }
    restoreDom();
  }
}
