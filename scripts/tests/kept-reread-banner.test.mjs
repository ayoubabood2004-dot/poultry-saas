// Phase 3 «ن» review finding N1 (the same as «ع» M3): fixed by making the outbox transport.reread a warmly read (src/lib/repo/flocks.ts); it fails
// on 2477d1c, where that re-read was a shown read. Same harness as kept-banner/kept-screens (the real Shell with its lazy KeptBanner and RoundQueue, the
// real useLoad on react-dom through dom.mjs, the real lib/repo on postgrest-js with the kept-kit fake server, copies in fake-indexeddb).
// N1 a background read started by the uploader (rereadSheets after a feed op is saved) recorded its copy against whatever page was open, so a page
//    that drew nothing from a copy showed «تعذّر الوصول إلى الخادم: المعروض آخر ما قُرئ…» with the hall sheet's time.
// Note for the merge: shown entries (lib/repo/kept Shown) now also carry `run` (the useLoad run that drew them, or null); `key` is unchanged.
import 'fake-indexeddb/auto';
import { descendants, installDom, settle } from './dom.mjs';
import { fakeServer, keptBundle, keysOf, pause, ready, ROOT, waitFor } from './kept-kit.mjs';

const STUBS = {
  session: 'export const useSession = () => globalThis.__ks.session; export const sessionStore = { get: () => globalThis.__ks?.session ?? { status: "loading" }, subscribe: () => () => {} };',
  Toast: 'export const toast = (spec) => { globalThis.__ks.toasts.push(spec); }; export function Toaster() { return null; }',
};
const stubs = {
  name: 'n1-reread-stubs',
  setup(b) {
    b.onResolve({ filter: /\/lib\/session$|\/Toast$/ }, (args) => ({ path: args.path.split('/').at(-1), namespace: 'n1-stub' }));
    b.onLoad({ filter: /.*/, namespace: 'n1-stub' }, (args) => ({ contents: STUBS[args.path], resolveDir: ROOT, loader: 'js' }));
  },
};

const screens = () =>
  keptBundle(
    [
      "export { createElement as h, useEffect } from 'react';",
      "export { createRoot } from 'react-dom/client';",
      "export { flushSync } from 'react-dom';",
      "export { MemoryRouter, Routes, Route, useNavigate, useParams, useSearchParams } from 'react-router-dom';",
      "export { Shell } from './src/components/shell/Shell.tsx';",
      "export { useLoad } from './src/lib/useLoad.ts';",
      "export { LoadFailed } from './src/components/ui/LoadFailed.tsx';",
      "export { keyOf, shownStore } from './src/lib/repo/kept.ts';",
      "export { followSession, freshly } from './src/lib/keptOwner.ts';",
      "export { call } from './src/lib/repo/core.ts';",
      "export { loadSiteHallOrder } from './src/lib/repo/hallAdmin.ts';",
      "export { openOutbox, saveRound, pendingOps } from './src/lib/outbox/index.ts';",
      "export { roundQueueStore } from './src/lib/roundUploads.ts';",
      "export { onlineStore } from './src/lib/online.ts';",
      "export { fmtMoment } from './src/lib/format.ts';",
    ],
    { loader: 'tsx', plugins: [stubs] },
  );

const WS = {
  userId: 'u-1', orgId: 'org-1', orgName: 'مزرعة', memberId: 'mm-1', displayName: 'علي', phone: null, role: 'owner', scopes: [], divisions: ['broiler', 'layer'],
  canSeeCost: true, canSeeAccounts: true, canSeeSales: true, invites: [], subscription: 'active', confirmedAt: 1,
};
const STAMP = { userId: 'u-1', orgId: 'org-1', displayName: 'علي' };

const body = () => globalThis.document.body;
const all = () => descendants(body());
const banner = () => all().find((node) => node.getAttribute('data-kept-banner') !== null) ?? null;
const probe = () => all().find((node) => node.getAttribute('data-probe') !== null) ?? null;
const bannerState = () => banner()?.getAttribute('data-kept-banner') ?? null;
const bannerText = () => banner()?.textContent ?? '';
const shown = (node) => (node ? `${node.getAttribute('data-probe') ?? ''}:${node.textContent}` : null);

export default async function (t) {
  const restoreDom = installDom();
  const saved = {};
  for (const key of ['navigator', 'location', 'requestIdleCallback']) saved[key] = Object.getOwnPropertyDescriptor(globalThis, key);
  const realNow = Date.now;
  let clock = 1_800_000_000_000;
  Date.now = () => clock;
  const nav = { onLine: true };
  Object.defineProperty(globalThis, 'navigator', { value: nav, configurable: true, writable: true });
  Object.defineProperty(globalThis, 'location', { value: { pathname: '/' }, configurable: true, writable: true });
  Object.defineProperty(globalThis, 'requestIdleCallback', { value: (fn) => setImmediate(fn), configurable: true, writable: true });
  const server = (globalThis.__keptServer = fakeServer());
  // Each site has its own hall names, so what a page draws says which answer it came from.
  server.rpc.site_hall_order = (b) => ({ site_id: b.p_site, site_name: 'حقل', can_arrange: true, halls: [{ id: `h-${b.p_site}`, name: `قاعة ${b.p_site}` }] });
  // The feed op answer as the server sends it (feed-offline fixture), so the real uploader saves it and re-reads the sheet.
  server.rpc.send_flock_feed = (b) => ({
    status: 'saved',
    issue: { id: b.p_issue_id, qty: b.p_qty, unit: 'kg', doc_no: 'FI-2026-0501', for_day: b.p_for_day, item_id: b.p_item, issued_on: '2026-12-08', item_name: 'علف بادئ' },
    day: { on: b.p_for_day, feed_kg: '150.000' },
  });
  // A weak signal that only the hall sheet read meets: the request leaves and fetch fails (the browser still says online).
  let sheetDown = false;
  const baseFetch = server.fetch.bind(server);
  server.fetch = async (url, init) => {
    if (sheetDown && String(url).endsWith('/rpc/hall_sheet')) {
      server.requests.push({ name: 'hall_sheet', body: init?.body ? JSON.parse(init.body) : null, query: '' });
      throw new TypeError('Failed to fetch');
    }
    return baseFetch(url, init);
  };
  globalThis.__ks = { session: { status: 'ready', workspace: WS, offline: false }, toasts: [], navigate: null, retry: null };
  const section = async (name, run) => {
    try {
      await run();
    } catch (error) {
      t.ok(false, `${name} threw: ${error?.stack ?? error}`);
    }
  };
  try {
    const m = await screens();
    const owner = 'u-1:org-1';

    const loads = new Map();
    const loadFor = (site) => {
      if (!loads.has(site)) loads.set(site, () => m.loadSiteHallOrder(site));
      return loads.get(site);
    };
    function HallsPage({ site }) {
      const { data, error, retry } = m.useLoad(loadFor(site), site);
      globalThis.__ks.retry = retry;
      if (error) return m.h(m.LoadFailed, { what: 'ترتيب القاعات', error, onRetry: retry });
      if (!data) return m.h('p', { 'data-probe': 'loading' }, '…');
      return m.h('p', { 'data-probe': 'halls' }, data.halls.map((hall) => hall.name).join('، '));
    }
    function SitePage() {
      const { id } = m.useParams();
      return m.h(HallsPage, { site: id });
    }
    // The read key lives in the query, the pathname stays (as /inventory?day= in DayBalanceView, or the cards | day balance switch on /inventory).
    function QueryPage() {
      const [search] = m.useSearchParams();
      return m.h(HallsPage, { site: search.get('site') ?? 's-1' });
    }
    function Grab() {
      globalThis.__ks.navigate = m.useNavigate();
      return null;
    }
    const app = (start) =>
      m.h(
        m.MemoryRouter,
        { initialEntries: [start] },
        m.h(Grab),
        m.h(
          m.Shell,
          null,
          m.h(
            m.Routes,
            null,
            m.h(m.Route, { path: '/halls/site/:id', element: m.h(SitePage) }),
            m.h(m.Route, { path: '/q', element: m.h(QueryPage) }),
            m.h(m.Route, { path: '/other', element: m.h('p', { 'data-probe': 'other' }, 'صفحة أخرى') }),
          ),
        ),
      );
    let root = null;
    const pathOf = (to) => to.split('?')[0];
    const loaded = () =>
      waitFor(async () => {
        await settle(5);
        return probe() !== null && probe().getAttribute('data-probe') !== 'loading';
      });
    const mount = async (start) => {
      globalThis.location.pathname = pathOf(start);
      const container = globalThis.document.createElement('div');
      body().appendChild(container);
      root = m.createRoot(container);
      m.flushSync(() => root.render(app(start)));
      await settle(80);
      await loaded();
    };
    const unmount = async () => {
      if (root) m.flushSync(() => root.unmount());
      root = null;
      body().textContent = '';
      await settle();
    };
    const quiet = async () => {
      await settle(80);
      await pause(20);
      await settle(20);
    };

    m.followSession(ready('u-1', 'org-1'));

    // ── N1: the uploader's background re-read of a hall sheet puts the banner on an unrelated page ──────────────────────────────────────────────
    await section('N1', async () => {
      // The sheet of flock fl-a was read on this device earlier (opened, or warmed after the fields read).
      globalThis.location.pathname = '/broiler/hall/h-a';
      const sheetAt = clock;
      await m.call('hall_sheet', { p_flock: 'fl-a' });
      const sheetKey = m.keyOf(owner, 'hall_sheet', { p_flock: 'fl-a' });
      t.ok(await waitFor(async () => (await keysOf()).includes(sheetKey)), 'N1 control: the sheet copy is on the device');
      clock += 2 * 60 * 60_000;
      // A feed written offline on the sheet, waiting in the device queue; the person now opens another page with the connection back.
      const db = await m.openOutbox();
      await m.saveRound(db, STAMP, {
        fn: 'send_flock_feed',
        flockId: 'fl-a',
        day: '2026-12-08',
        payload: { issueId: '0b000000-0000-4000-8000-000000000001', lineId: '0c000000-0000-4000-8000-000000000001', itemId: '0d000000-0000-4000-8000-000000000001', qty: '50.000', forDay: '2026-12-08', itemName: 'علف بادئ', baseUnit: 'kg' },
        baseVersion: null,
        clientRef: '0a000000-0000-4000-8000-000000000001',
      });
      sheetDown = true;
      const sheetsBefore = server.calls('hall_sheet');
      await mount('/other');
      // The shell's RoundQueue uploads on mount; after the feed is saved the uploader re-reads the sheet in the background (uploader.ts:65-67).
      const uploaded = await waitFor(async () => {
        await settle(5);
        return server.calls('send_flock_feed') === 1 && server.calls('hall_sheet') > sheetsBefore;
      });
      t.ok(uploaded, 'N1 control: the shell uploaded the feed op and re-read the sheet in the background');
      await quiet();
      t.ok((await m.pendingOps(db, STAMP)).length === 0, 'N1 control: the feed op left the queue (saved)');
      t.same(
        [shown(probe()), bannerState()],
        ['other:صفحة أخرى', null],
        `N1: a page that drew nothing from a copy shows no banner (got ${bannerState()}: «${bannerText()}»; the time is the sheet copy's ${m.fmtMoment(sheetAt)}; shownStore ${JSON.stringify(m.shownStore.get().shown.map((entry) => [entry.key, entry.path, entry.cut]))})`,
      );
      sheetDown = false;
      await unmount();
      m.shownStore.set({ ...m.shownStore.get(), shown: [] });
    });
  } finally {
    Date.now = realNow;
    delete globalThis.__keptServer;
    delete globalThis.__ks;
    for (const [key, desc] of Object.entries(saved)) {
      if (desc) Object.defineProperty(globalThis, key, desc);
      else delete globalThis[key];
    }
    restoreDom();
  }
}
