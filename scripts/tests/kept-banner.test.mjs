// شريط نسخ القراءة وما ترسمه الصفحة الآن (مراجعة «ن» N2–N4): القشرة الحقيقية بشريطها الكسول (KeptBanner)، وuseLoad وLoadFailed الحقيقيان على
// react-dom (dom.mjs)، وlib/repo الحقيقي على postgrest-js وخادم مزيّف (kept-kit)، والنسخ في fake-indexeddb. الجلسة والإشعار بديلان (كـkept-screens).
// N2 الشريط يتبع النسخ التي ترسمها الصفحة الآن لا المسار: (أ) مفتاحٌ في الاستعلام تغيّر وقُرئ الجديد من الخادم: لا شريط، والصفحة التي تُبقي آخر
//    ما قُرئ أثناء القراءة يبقى شريطها ما دامت ترسم النسخة؛ (ب) قارئان في صفحة: الثاني تغيّر مفتاحه وقُرئ من الخادم فيبقى الشريط بوقت نسخة الأوّل؛
//    (ج) وقت الشريط أقدم نسخةٍ مرسومة الآن، لا أقدم ما رُئي في المسار.
//    (د) قراءةٌ تبدأ بعد انتظار في load() (سند القبض: كشف الزبون بعد الصناديق) تحمل محاولتها، فتسقط نسختها حين يُغادَر الزبون إلى غيره والمسار
//    نفسه (?party=).
//    (هـ) محاولةٌ فشلت أو تُركت قبل أن تصل يسقط ما عرضته من نسخ، ونسخةٌ تصل بعد أن تُركت محاولتها لا تُعرض. (و) والمدّة التي قبلها في
//    untilToday (تُقرأ بعد انتظار حين لا نسخة للافتراضية) تحمل محاولة القارئ كذلك.
// N3 قراءةٌ بطيئة من زيارة سابقة نجحت لا تُسقط شريط الزيارة التي ترسم النسخة (من useLoad، وقراءةٌ بلا محاولة بقاعدة الزيارة)؛ (ب) ولا قراءةُ
//    قارئٍ آخر للمفتاح نفسه من الخادم وقارئٌ ما زال يرسم نسخته؛ (ج) ولا نجاحُ محاولةٍ تُركت في الزيارة نفسها والقارئ نفسه يرسم النسخة الآن.
// N4 قراءةٌ من الخادم وحده في الطريق (freshly أو «أعد المحاولة» في صفحة أخرى) لا تجعل أوّل قراءة لصفحة أخرى بلا نسخة؛ و«أعد المحاولة» نفسها
//    تبقى من الخادم وحده.
import 'fake-indexeddb/auto';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { descendants, installDom, settle } from './dom.mjs';
import { allCopies, fakeServer, keptBundle, pause, ready, ROOT, waitFor } from './kept-kit.mjs';

const STUBS = {
  session: 'export const useSession = () => globalThis.__ks.session; export const sessionStore = { get: () => globalThis.__ks?.session ?? { status: "loading" }, subscribe: () => () => {} };',
  Toast: 'export const toast = (spec) => { globalThis.__ks.toasts.push(spec); }; export function Toaster() { return null; }',
};
const stubs = {
  name: 'kept-banner-stubs',
  setup(b) {
    b.onResolve({ filter: /\/lib\/session$|\/Toast$/ }, (args) => ({ path: args.path.split('/').at(-1), namespace: 'kb-stub' }));
    b.onLoad({ filter: /.*/, namespace: 'kb-stub' }, (args) => ({ contents: STUBS[args.path], resolveDir: ROOT, loader: 'js' }));
  },
};

const screens = () =>
  keptBundle(
    [
      "export { createElement as h, useState } from 'react';",
      "export { createRoot } from 'react-dom/client';",
      "export { flushSync } from 'react-dom';",
      "export { MemoryRouter, Routes, Route, useNavigate, useParams, useSearchParams } from 'react-router-dom';",
      "export { Shell } from './src/components/shell/Shell.tsx';",
      "export { useLoad } from './src/lib/useLoad.ts';",
      "export { LoadFailed } from './src/components/ui/LoadFailed.tsx';",
      "export { keyOf, shownStore, enter } from './src/lib/repo/kept.ts';",
      "export { followSession, freshly } from './src/lib/keptOwner.ts';",
      "export { call } from './src/lib/repo/core.ts';",
      "export { loadSiteHallOrder } from './src/lib/repo/hallAdmin.ts';",
      "export { onlineStore } from './src/lib/online.ts';",
      "export { fmtMoment } from './src/lib/format.ts';",
      "export { default as ReceiptPage } from './src/pages/accounts/register/ReceiptPage.tsx';",
      "export { untilToday } from './src/pages/accounts/shared.tsx';",
    ],
    { loader: 'tsx', plugins: [stubs] },
  );

const WS = {
  userId: 'u-1', orgId: 'org-1', orgName: 'مزرعة', memberId: 'mm-1', displayName: 'علي', phone: null, role: 'owner', scopes: [], divisions: ['broiler', 'layer'],
  canSeeCost: true, canSeeAccounts: true, canSeeSales: true, invites: [], subscription: 'active', confirmedAt: 1,
};

const clone = (value) => JSON.parse(JSON.stringify(value));
const PARTY = JSON.parse(readFileSync(path.join(ROOT, 'scripts', 'tests', 'fixtures', 'money-b.json'), 'utf8')).party_statement_v2.customer;
const BOX = { account_id: '00000000-0000-4000-8042-0000000000b1', name: 'الصندوق الرئيسي', kind: 'cash', archived: false, version: 1, has_opening: true, opening: '0', inflow: '0', outflow: '0', closing: '1000000' };

const body = () => globalThis.document.body;
const all = () => descendants(body());
const banner = () => all().find((node) => node.getAttribute('data-kept-banner') !== null) ?? null;
const probes = () => all().filter((node) => node.getAttribute('data-probe') !== null);
const bannerState = () => banner()?.getAttribute('data-kept-banner') ?? null;
const bannerText = () => banner()?.textContent ?? '';
/** ما ترسمه الصفحة: «اسم:نصّ» لكلّ مسبار بترتيبه. */
const drawn = () => probes().map((node) => `${node.getAttribute('data-probe')}:${node.textContent}`).join(' | ');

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
  // لكلّ حقل اسم قاعته، فما ترسمه الصفحة يقول من أيّ جواب جاء؛ وname يتغيّر ليُعرف جوابٌ أحدث من النسخة.
  let suffix = '';
  server.rpc.site_hall_order = (b) => ({ site_id: b.p_site, site_name: 'حقل', can_arrange: true, halls: [{ id: `h-${b.p_site}`, name: `قاعة ${b.p_site}${suffix}` }] });
  // سند القبض (N2د): الصناديق، وكشف الزبون باسمٍ من الطلب (عيّنة القاعدة الحقيقية) فيُعرف أيّ زبون مرسوم.
  server.rpc.report_cash_balances = (b) => ({ to: '2026-12-08', from: b.p_from, accounts: [BOX], total: { opening: '0', inflow: '0', outflow: '0', closing: '1000000' } });
  server.rpc.party_statement_v2 = (b) => ({ ...clone(PARTY), party: { ...clone(PARTY.party), id: b.p_party, name: `زبون ${b.p_party}` }, from: b.p_from, to: '2026-12-08', today: '2026-12-08' });
  globalThis.__ks = { session: { status: 'ready', workspace: WS, offline: false }, toasts: [], navigate: null, retry: null };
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
  const section = async (name, run) => {
    try {
      await run();
    } catch (error) {
      t.ok(false, `${name}: رمى ${error?.stack ?? error}`);
    }
  };
  try {
    const m = await screens();
    const owner = 'u-1:org-1';
    const SHO = (site) => m.keyOf(owner, 'site_hall_order', { p_site: site });

    const loads = new Map();
    const loadFor = (site) => {
      if (!loads.has(site)) loads.set(site, () => m.loadSiteHallOrder(site));
      return loads.get(site);
    };
    /** قارئ ترتيب قاعات حقل بـuseLoad؛ keep: يُبقي آخر ما قُرئ مرسوماً أثناء القراءة من جديد (كـuseKept في صفحة القاعة وDailyPage). */
    function Halls({ site, keep = false, probe = 'halls' }) {
      const { data, error, retry } = m.useLoad(loadFor(site), site);
      const [last, setLast] = m.useState(data);
      if (keep && data !== null && data !== last) setLast(data);
      globalThis.__ks.retry = retry;
      const shown = keep ? (data ?? last) : data;
      if (error && !shown) return m.h(m.LoadFailed, { what: 'ترتيب القاعات', error, onRetry: retry });
      if (!shown) return m.h('p', { 'data-probe': 'loading' }, '…');
      return m.h('p', { 'data-probe': probe }, shown.halls.map((hall) => hall.name).join('، '));
    }
    function SitePage() {
      const { id } = m.useParams();
      return m.h(Halls, { site: id });
    }
    // المفتاح في الاستعلام والمسار ثابت (كـ/inventory?day= في الرصيد اليومي، و?p= في المبيعات، ومدّة الكشف).
    function QueryPage({ keep = false }) {
      const [search] = m.useSearchParams();
      return m.h(Halls, { site: search.get('site') ?? 's-1', keep });
    }
    // قارئان في صفحة واحدة: الأوّل بمفتاح ثابت، والثاني مفتاحه في الاستعلام.
    function TwoPage() {
      const [search] = m.useSearchParams();
      return m.h('div', null, m.h(Halls, { site: 'two-a', probe: 'a' }), m.h(Halls, { site: search.get('b') ?? 'b-1', probe: 'b' }));
    }
    const pairs = new Map();
    const pairFor = (k) => {
      if (!pairs.has(k)) pairs.set(k, () => Promise.all([m.loadSiteHallOrder(`${k}-1`), m.loadSiteHallOrder(`${k}-2`)]));
      return pairs.get(k);
    };
    // قارئٌ واحد بقراءتين في load() واحدة، ومفتاحه في الاستعلام والمسار ثابت.
    function PairPage() {
      const [search] = m.useSearchParams();
      const k = search.get('k') ?? 'e';
      const { data, error, retry } = m.useLoad(pairFor(k), k);
      if (error) return m.h('div', { 'data-probe': 'failed' }, m.h(m.LoadFailed, { what: 'ترتيب القاعات', error, onRetry: retry }));
      if (!data) return m.h('p', { 'data-probe': 'loading' }, '…');
      return m.h('p', { 'data-probe': 'pair' }, data.map((order) => order.halls.map((hall) => hall.name).join('، ')).join(' + '));
    }
    const fallbacks = new Map();
    const fallbackFor = (k) => {
      // بلا untilToday (قبلها) يفشل القسم وحده ولا يسقط الشجرة.
      if (!fallbacks.has(k)) fallbacks.set(k, () => (m.untilToday ? m.untilToday(`${k}-new`, `${k}-old`, (site) => m.loadSiteHallOrder(site)) : Promise.reject(new Error('no_untilToday'))));
      return fallbacks.get(k);
    };
    // العرض الافتراضيّ ببديله (accounts/shared untilToday): الأولى بلا نسخة فتُقرأ التي قبلها بعد انتظار؛ ومفتاحه في الاستعلام والمسار ثابت.
    function FallbackPage() {
      const [search] = m.useSearchParams();
      const k = search.get('k') ?? 'x';
      const { data } = m.useLoad(fallbackFor(k), k);
      if (!data) return m.h('p', { 'data-probe': 'loading' }, '…');
      return m.h('p', { 'data-probe': 'fallback' }, data.halls.map((hall) => hall.name).join('، '));
    }
    // قارئان للمفتاح نفسه في زيارة واحدة: الثاني يظهر بـ?two=1 (المسار نفسه).
    function SamePage() {
      const [search] = m.useSearchParams();
      return m.h('div', null, m.h(Halls, { site: 'z', probe: 'a' }), search.get('two') ? m.h(Halls, { site: 'z', probe: 'b' }) : null);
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
            m.h(m.Route, { path: '/keep', element: m.h(QueryPage, { keep: true }) }),
            m.h(m.Route, { path: '/two', element: m.h(TwoPage) }),
            m.h(m.Route, { path: '/other', element: m.h('p', { 'data-probe': 'other' }, 'صفحة أخرى') }),
            m.h(m.Route, { path: '/accounts/receipt/new', element: m.h(m.ReceiptPage) }),
            m.h(m.Route, { path: '/pair', element: m.h(PairPage) }),
            m.h(m.Route, { path: '/same', element: m.h(SamePage) }),
            m.h(m.Route, { path: '/fallback', element: m.h(FallbackPage) }),
          ),
        ),
      );
    let root = null;
    const pathOf = (to) => to.split('?')[0];
    const loaded = () =>
      waitFor(async () => {
        await settle(5);
        return probes().length > 0 && probes().every((node) => node.getAttribute('data-probe') !== 'loading');
      });
    const mount = async (start, until = loaded) => {
      globalThis.location.pathname = pathOf(start);
      const container = globalThis.document.createElement('div');
      body().appendChild(container);
      root = m.createRoot(container);
      m.flushSync(() => root.render(app(start)));
      await settle(80);
      await until();
    };
    const unmount = async () => {
      if (root) m.flushSync(() => root.unmount());
      root = null;
      body().textContent = '';
      await settle();
    };
    /** تنقّلٌ كما يتنقّل المتصفّح (المسار والموجّه معاً) بلا انتظار القراءة. */
    const jump = async (to) => {
      globalThis.location.pathname = pathOf(to);
      m.flushSync(() => globalThis.__ks.navigate(to));
      await settle(40);
    };
    const go = async (to) => {
      await jump(to);
      await settle(40);
      await loaded();
    };
    const quiet = async () => {
      await settle(80);
      await pause(20);
      await settle(20);
    };
    const reset = async () => {
      await unmount();
      m.shownStore.set({ ...m.shownStore.get(), shown: [] });
      server.modes.length = 0;
      server.holds.length = 0;
      suffix = '';
      goOnline(m);
    };
    /** قراءة صفحة من الخادم الآن (والاتصال قائم) لتبقى نسختها بوقت هذه الساعة. */
    const readNow = async (start, keys) => {
      const at = clock;
      await mount(start);
      for (const key of keys) t.ok(await waitFor(async () => (await allCopies()).find((copy) => copy.key === key)?.at === at), `ضابط: نسخة ${key} بوقت ${at}`);
      await unmount();
      return at;
    };
    const timeIn = (at) => bannerText().includes(`(${m.fmtMoment(at)})`);

    m.followSession(ready('u-1', 'org-1'));

    // ── N2 (أ): مفتاحٌ في الاستعلام تغيّر وقُرئ من الخادم: الصفحة لا ترسم نسخةً، فلا شريط ──
    await section('N2a', async () => {
      await readNow('/q?site=s-1', [SHO('s-1')]);
      clock += 3 * 60 * 60_000;
      // إشارة ضعيفة: المتصفّح متّصل والخادم لا يجيب؛ s-1 من نسختها بشريط «تعذّر الوصول إلى الخادم».
      server.mode = 'fail';
      await mount('/q?site=s-1');
      t.same([drawn(), bannerState()], ['halls:قاعة s-1', 'cut'], 'N2أ ضابط: s-1 من النسخة بالشريط');
      // عادت الإشارة، والصفحة نفسها إلى المفتاح التالي («›» في الرصيد اليومي يغيّر ?day= والمسار /inventory).
      server.mode = 'ok';
      await go('/q?site=s-2');
      t.eq(drawn(), 'halls:قاعة s-2', 'N2أ ضابط: s-2 من الخادم');
      t.same(
        [bannerState(), m.shownStore.get().shown.map((entry) => entry.key)],
        [null, []],
        `N2أ: لا شيء في الصفحة من نسخة، فلا شريط (الشريط ${bannerState()}: «${bannerText()}»)`,
      );
      await reset();
    });

    // ── N2 (أ) وصفحةٌ تُبقي آخر ما قُرئ أثناء القراءة: الشريط يبقى ما دامت ترسم النسخة، ويذهب حين يصل الجديد ──
    await section('N2a-keep', async () => {
      const keptAt = await readNow('/keep?site=k-1', [SHO('k-1')]);
      clock += 60 * 60_000;
      server.mode = 'fail';
      await mount('/keep?site=k-1');
      t.same([drawn(), bannerState()], ['halls:قاعة k-1', 'cut'], 'N2أ ضابط: k-1 من النسخة بالشريط');
      server.mode = 'ok';
      server.modes.push('hold');
      await jump('/keep?site=k-2');
      t.ok(await waitFor(() => server.holds.length === 1), 'N2أ ضابط: قراءة k-2 في الطريق');
      t.same(
        [drawn(), bannerState(), timeIn(keptAt)],
        ['halls:قاعة k-1', 'cut', true],
        `N2أ: والصفحة ما زالت ترسم نسخة k-1 أثناء قراءة k-2، فالشريط باقٍ بوقتها (لا تُخفى نسخةٌ مرسومة؛ «${bannerText()}»)`,
      );
      server.holds.shift()?.();
      await quiet();
      t.same([drawn(), bannerState(), m.shownStore.get().shown.length], ['halls:قاعة k-2', null, 0], 'N2أ: وصل k-2 من الخادم: لا شريط');
      await reset();
    });

    // ── N2 (ب) و(ج): قارئان في صفحة؛ الثاني تغيّر مفتاحه وقُرئ من الخادم، والأوّل ما زال يرسم نسخته: الشريط باقٍ بوقت الأوّل ──
    await section('N2b', async () => {
      const olderAt = await readNow('/q?site=b-1', [SHO('b-1')]);
      clock += 60 * 60_000;
      const newerAt = await readNow('/q?site=two-a', [SHO('two-a')]);
      clock += 60 * 60_000;
      server.mode = 'fail';
      await mount('/two?b=b-1');
      t.same([drawn(), bannerState(), timeIn(olderAt)], ['a:قاعة two-a | b:قاعة b-1', 'cut', true], 'N2ب ضابط: القارئان من نسختيهما، ووقت الشريط أقدمهما (نسخة b-1)');
      server.mode = 'ok';
      await go('/two?b=b-2');
      t.eq(drawn(), 'a:قاعة two-a | b:قاعة b-2', 'N2ب ضابط: الثاني من الخادم والأوّل بنسخته (مفتاحه لم يتغيّر فلم يُقرأ)');
      t.same(
        [bannerState(), timeIn(newerAt), timeIn(olderAt)],
        ['cut', true, false],
        `N2ب/ج: الشريط باقٍ لأنّ الأوّل يرسم نسخته، بوقتها هي (أقدم نسخة مرسومة الآن)، لا بوقت نسخة b-1 التي لم تعد مرسومة («${bannerText()}»)`,
      );
      t.same(m.shownStore.get().shown.map((entry) => entry.key), [SHO('two-a')], 'N2ب: والمعروض من النسخ نسخة الأوّل وحدها');
      await reset();
    });

    // ── N2 (ج): قارئٌ واحد انتقل من نسخة إلى نسخة: الوقت وقت ما يرسمه الآن ──
    await section('N2c', async () => {
      const olderAt = await readNow('/q?site=c-1', [SHO('c-1')]);
      clock += 2 * 60 * 60_000;
      const newerAt = await readNow('/q?site=c-2', [SHO('c-2')]);
      clock += 60 * 60_000;
      server.mode = 'fail';
      await mount('/q?site=c-1');
      t.same([drawn(), timeIn(olderAt)], ['halls:قاعة c-1', true], 'N2ج ضابط: c-1 من نسختها بوقتها');
      await go('/q?site=c-2');
      t.same(
        [drawn(), bannerState(), timeIn(newerAt), timeIn(olderAt)],
        ['halls:قاعة c-2', 'cut', true, false],
        `N2ج: الصفحة ترسم نسخة c-2 وحدها، فالوقت وقتها لا وقت c-1 التي غادرتها («${bannerText()}»)`,
      );
      await reset();
    });

    // ── N2 (د): سند القبض يقرأ كشف الزبون بعد انتظار الصناديق؛ الزبون في الاستعلام (?party=) والمسار ثابت ──
    await section('N2d', async () => {
      const receipt = (party) => `/accounts/receipt/new?party=${party}`;
      const BOXES = m.keyOf(owner, 'report_cash_balances', { p_from: '2000-01-01', p_to: null });
      const STATEMENT = (party) => m.keyOf(owner, 'party_statement_v2', { p_party: party, p_book: null, p_from: '2026-12-08', p_to: null });
      const form = (party) =>
        waitFor(async () => {
          await settle(5);
          return all().some((node) => node.getAttribute('data-action') === 'receipt-party-name' && node.textContent === `زبون ${party}`);
        });
      const shownKeys = () => m.shownStore.get().shown.map((entry) => entry.key).sort();
      const at = clock;
      await mount(receipt('p-a'), () => form('p-a'));
      for (const key of [BOXES, STATEMENT('p-a')]) t.ok(await waitFor(async () => (await allCopies()).find((copy) => copy.key === key)?.at === at), `N2د ضابط: نسخة ${key}`);
      await unmount();
      clock += 60 * 60_000;
      goOffline(m);
      await mount(receipt('p-a'), () => form('p-a'));
      t.same([bannerState(), shownKeys()], ['offline', [BOXES, STATEMENT('p-a')].sort()], 'N2د ضابط: الزبون أ بلا اتصال من نسختي الصناديق وكشفه');
      goOnline(m);
      await jump(receipt('p-b'));
      t.ok(await form('p-b'), 'N2د ضابط: الزبون ب من الخادم');
      await quiet();
      t.same(
        [bannerState(), shownKeys(), server.requests.filter((request) => request.name === 'party_statement_v2').at(-1)?.body.p_party],
        [null, [], 'p-b'],
        `N2د: لا شيء من نسخة بعد الانتقال إلى الزبون ب (قُرئ من الخادم)، فلا شريط («${bannerText()}»)`,
      );
      await reset();
    });

    // ── N2 (هـ): محاولةٌ فشلت أو تُركت قبل أن تصل يسقط ما عرضته، ونسخةٌ تصل بعد أن تُركت محاولتها لا تُعرض ──
    await section('N2e', async () => {
      const shownKeys = () => m.shownStore.get().shown.map((entry) => entry.key);
      const kinds = () => probes().map((node) => node.getAttribute('data-probe'));
      for (const site of ['e-1', 'f-1', 'i-1']) await readNow(`/halls/site/${site}`, [SHO(site)]);
      // (1) فشلت: e-1 من نسختها (تعذّر الخادم)، ثمّ e-2 بلا نسخة يتعذّر: «تعذّر التحميل»، ولا شيء مرسوم من نسخة.
      server.modes.push('fail', 'hold-fail');
      await mount('/pair?k=e', () => waitFor(() => server.holds.length === 1));
      t.ok(await waitFor(() => shownKeys().includes(SHO('e-1'))), 'N2هـ ضابط: e-1 من نسختها والقراءة الثانية في الطريق');
      server.holds.shift()?.();
      await quiet();
      t.same([kinds(), bannerState(), shownKeys()], [['failed'], null, []], 'N2هـ: محاولةٌ فشلت لا يبقى ممّا عرضته شيء (الصفحة «تعذّر التحميل» بلا شريط)');
      await unmount();
      // (2) تُركت: f-1 من نسختها وf-2 في الطريق، ثمّ مفتاحٌ آخر في المسار نفسه وقراءتاه في الطريق.
      server.modes.push('fail', 'hold');
      await mount('/pair?k=f', () => waitFor(() => server.holds.length === 1));
      t.ok(await waitFor(() => shownKeys().includes(SHO('f-1'))), 'N2هـ ضابط: f-1 من نسختها وf-2 في الطريق');
      server.modes.push('hold', 'hold');
      await jump('/pair?k=h');
      t.ok(await waitFor(() => server.holds.length === 3), 'N2هـ ضابط: قراءتا h في الطريق');
      t.same([drawn(), bannerState(), shownKeys()], ['loading:…', null, []], 'N2هـ: محاولةٌ تُركت قبل أن تصل لا يبقى ممّا عرضته شيء');
      while (server.holds.length) server.holds.shift()?.();
      await quiet();
      await unmount();
      // (3) نسخة i-1 تصل بعد أن تُركت محاولتها (تعذّر الخادم بعد الانتقال إلى j).
      server.modes.push('hold-fail', 'hold');
      await mount('/pair?k=i', () => waitFor(() => server.holds.length === 2));
      server.modes.push('hold', 'hold');
      await jump('/pair?k=j');
      t.ok(await waitFor(() => server.holds.length === 4), 'N2هـ ضابط: قراءتا j في الطريق');
      server.holds.shift()?.();
      await quiet();
      t.same([drawn(), bannerState(), shownKeys()], ['loading:…', null, []], 'N2هـ: نسخةٌ وصلت بعد أن تُركت محاولتها لا تُعرض');
      while (server.holds.length) server.holds.shift()?.();
      await quiet();
      await reset();
    });

    // ── N2 (و): المدّة التي قبلها في untilToday تُقرأ بعد انتظار وتحمل محاولة القارئ: تسقط نسختها حين يصل جوابٌ بعدها في المسار نفسه ──
    await section('N2f', async () => {
      await readNow('/halls/site/x-old', [SHO('x-old')]);
      goOffline(m);
      await mount('/fallback?k=x');
      t.same(
        [drawn(), bannerState(), m.shownStore.get().shown.map((entry) => entry.key)],
        ['fallback:قاعة x-old', 'offline', [SHO('x-old')]],
        'N2و ضابط: لا نسخة للمدّة الافتراضية فتُعرض نسخة التي قبلها',
      );
      goOnline(m);
      await go('/fallback?k=y');
      t.same(
        [drawn(), bannerState(), m.shownStore.get().shown.length],
        ['fallback:قاعة y-new', null, 0],
        `N2و: مفتاحٌ آخر قُرئ من الخادم في المسار نفسه: لا يبقى في الشريط نسخة المدّة التي قبلها («${bannerText()}»)`,
      );
      await reset();
    });

    // ── N3: قراءةٌ بطيئة من زيارة سابقة تنجح بعد أن عرضت الزيارة التالية النسخة: الشريط باقٍ ──
    await section('N3', async () => {
      await readNow('/halls/site/s-3', [SHO('s-3')]);
      await mount('/other');
      clock += 60 * 60_000;
      // يفتح الصفحة والقراءة بطيئة (ممسوكة)، يرجع ثمّ يفتحها ثانيةً؛ هذه المرّة يتعذّر الطلب في الحال.
      server.modes.push('hold');
      await jump('/halls/site/s-3');
      t.ok(await waitFor(() => server.holds.length === 1), 'N3 ضابط: القراءة الأولى في الطريق');
      await jump('/other');
      server.modes.push('fail');
      await go('/halls/site/s-3');
      t.same([drawn(), bannerState()], ['halls:قاعة s-3', 'cut'], 'N3 ضابط: الزيارة الثانية ترسم النسخة بالشريط');
      // في أثنائها تغيّر اسم القاعة على الخادم، ثمّ وصل جواب القراءة الأولى به.
      suffix = ' الجديدة';
      server.holds.shift()?.();
      await quiet();
      const copy = (await allCopies()).find((entry) => entry.key === SHO('s-3'));
      t.same(
        [drawn(), bannerState()],
        ['halls:قاعة s-3', 'cut'],
        `N3: الصفحة ما زالت ترسم النسخة القديمة، فشريطها باقٍ (رسمت ${drawn()} بشريط ${bannerState()}؛ ونسخة الجهاز الآن «${copy?.json?.halls?.[0]?.name}»)`,
      );
      await reset();
    });

    // ── N3 بلا محاولة: قراءةٌ خارج useLoad (قاعدة الزيارة) من زيارة سابقة لا تُسقط ما عرضته زيارةٌ بعدها ──
    await section('N3-visit', async () => {
      globalThis.location.pathname = '/u';
      m.enter('/u');
      await m.call('site_hall_order', { p_site: 's-u' });
      t.ok(await waitFor(async () => (await allCopies()).some((copy) => copy.key === SHO('s-u'))), 'N3 ضابط: نسخة s-u على الجهاز');
      clock += 60 * 60_000;
      server.modes.push('hold');
      const slow = m.call('site_hall_order', { p_site: 's-u' });
      t.ok(await waitFor(() => server.holds.length === 1), 'N3 ضابط: القراءة الأولى (بلا محاولة) في الطريق');
      // غادر ثمّ عاد (زيارة جديدة)، وتعذّر الطلب فعُرضت النسخة.
      globalThis.location.pathname = '/other';
      m.enter('/other');
      globalThis.location.pathname = '/u';
      m.enter('/u');
      server.modes.push('fail');
      const again = await m.call('site_hall_order', { p_site: 's-u' });
      t.eq(again?.halls?.[0]?.name, 'قاعة s-u', 'N3 ضابط: الزيارة الثانية عُرضت فيها النسخة');
      t.same(m.shownStore.get().shown.map((entry) => entry.key), [SHO('s-u')], 'N3 ضابط: والنسخة معروضة');
      server.holds.shift()?.();
      await slow;
      await pause(20);
      t.same(m.shownStore.get().shown.map((entry) => entry.key), [SHO('s-u')], 'N3: نجاح قراءة الزيارة السابقة لا يُسقط ما عرضته الزيارة الحاليّة');
      // وقراءةٌ ناجحة في الزيارة نفسها تُسقطه (ما عُرض صار من الخادم).
      await m.call('site_hall_order', { p_site: 's-u' });
      t.same(m.shownStore.get().shown, [], 'N3: وقراءة ناجحة في الزيارة نفسها تُسقطه');
      await reset();
    });

    // ── N3 (ب): قارئان للمفتاح نفسه في زيارة واحدة: الثاني قرأه من الخادم والأوّل ما زال يرسم نسخته ──
    await section('N3b', async () => {
      await readNow('/same', [SHO('z')]);
      clock += 60 * 60_000;
      server.mode = 'fail';
      await mount('/same');
      t.same([drawn(), bannerState()], ['a:قاعة z', 'cut'], 'N3ب ضابط: الأوّل من نسخته');
      server.mode = 'ok';
      suffix = ' الجديدة';
      await go('/same?two=1');
      t.same(
        [drawn(), bannerState(), m.shownStore.get().shown.map((entry) => entry.key)],
        ['a:قاعة z | b:قاعة z الجديدة', 'cut', [SHO('z')]],
        'N3ب: قراءة الثاني من الخادم لا تُسقط نسخة الأوّل وهو يرسمها',
      );
      await reset();
    });

    // ── N3 (ج): محاولةٌ تُركت في الزيارة نفسها ثمّ نجحت، والقارئ نفسه يرسم نسخة المفتاح نفسه من محاولةٍ بعدها ──
    await section('N3c', async () => {
      await readNow('/halls/site/n-1', [SHO('n-1')]);
      server.modes.push('hold');
      await mount('/keep?site=n-1', () => waitFor(() => server.holds.length === 1));
      await go('/keep?site=n-2');
      server.mode = 'fail';
      await go('/keep?site=n-1');
      t.same([drawn(), bannerState()], ['halls:قاعة n-1', 'cut'], 'N3ج ضابط: n-1 من نسختها والمحاولة الأولى ما زالت في الطريق');
      server.holds.shift()?.();
      await quiet();
      t.same(
        [drawn(), bannerState(), m.shownStore.get().shown.map((entry) => entry.key)],
        ['halls:قاعة n-1', 'cut', [SHO('n-1')]],
        'N3ج: نجاح المحاولة التي تُركت لا يُسقط نسخة المحاولة التي ترسمها الصفحة الآن',
      );
      await reset();
    });

    // ── N4: قراءةٌ من الخادم وحده في الطريق لا تجعل أوّل قراءة لصفحة أخرى بلا نسخة ──
    await section('N4', async () => {
      await readNow('/halls/site/s-4', [SHO('s-4')]);
      await mount('/other');
      goOffline(m);
      // قراءة من الخادم وحده بلا اتصال في الطريق (تذكرة الوزن واللقاحات، أو فحصٌ قبل كتابة): ممسوكة هنا.
      server.modes.push('hold-fail');
      const pending = m.freshly(() => m.loadSiteHallOrder('s-5')).catch(() => null);
      t.ok(await waitFor(() => server.holds.length === 1), 'N4 ضابط: قراءة freshly في الطريق');
      await go('/halls/site/s-4');
      const text = body().textContent;
      t.ok(!text.includes('تعذّر تحميل') && drawn() === 'halls:قاعة s-4' && bannerState() === 'offline', `N4: بلا اتصال ونسختها على الجهاز: الصفحة تُفتح منها بشريطها (${drawn()}، ${bannerState()})`);
      server.holds.shift()?.();
      await pending;
      await quiet();
      t.same([drawn(), bannerState()], ['halls:قاعة s-4', 'offline'], 'N4: وتبقى بعد أن تفشل قراءة freshly');
      // كانت المراجعة تطلب أن «أعد المحاولة» في هذه الصفحة يُعيد النسخة. لكنّ الصفحة صارت تُفتح من نسختها فلا LoadFailed ولا زرّ، والزرّ نفسه
      // (useLoad.retry) هو القراءة من جديد بعد كتابةٍ نتيجتها مجهولة أو رُفضت لتغيّر: يُبنى عليها حكمُ كتابة، فعرض نسخة ما قبل الكتابة فيها قد
      // يجعل الشخص يسجّل الشراء نفسه مرّتين بمرجع جديد. فالمطلوب الآمن: retry من الخادم وحده، وبلا اتصال يقول الانقطاع لا النسخة.
      m.flushSync(() => globalThis.__ks.retry());
      await quiet();
      const after = body().textContent;
      t.ok(after.includes('تعذّر تحميل ترتيب القاعات') && after.includes('حاول مرّة أخرى عند عودة الاتصال.'), 'N4: retry («أعد المحاولة» والقراءة بعد كتابة) من الخادم وحده: بلا اتصال يقول الانقطاع لا نسخة ما قبل الكتابة');
      // ونسخة المحاولة السابقة تبقى في الشريط بعد فشل retry: useLoad لا يعرف أنّ هذه الصفحة طوت ما رسمته، وصفحاتٌ تُبقي آخر ما قُرئ (useKept في
      // صفحة القاعة، وDailyPage، وuseKeptLoad في المعمل) ما زالت ترسمه؛ وإظهار الشريط بلا حاجة أهون من إخفائه ونسخةٌ مرسومة.
      await reset();
    });

    // ── N4: «أعد المحاولة» في الطريق في صفحة لا يجعل أوّل قراءة لصفحة أخرى بلا نسخة ──
    await section('N4-retry', async () => {
      await readNow('/halls/site/s-6', [SHO('s-6')]);
      await readNow('/q?site=s-7', [SHO('s-7')]);
      await mount('/q?site=s-7');
      goOffline(m);
      server.modes.push('hold-fail');
      m.flushSync(() => globalThis.__ks.retry());
      t.ok(await waitFor(() => server.holds.length === 1), 'N4 ضابط: «أعد المحاولة» في الطريق في صفحة /q');
      await go('/halls/site/s-6');
      t.same([drawn(), bannerState()], ['halls:قاعة s-6', 'offline'], 'N4: الصفحة الأخرى تُفتح من نسختها بلا اتصال');
      server.holds.shift()?.();
      await quiet();
      t.same([drawn(), bannerState()], ['halls:قاعة s-6', 'offline'], 'N4: وفشل «أعد المحاولة» في الصفحة السابقة لا يمسّها');
      await reset();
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
