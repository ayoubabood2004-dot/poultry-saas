// شريط نسخ القراءة وما ترسمه الصفحة الآن (مراجعة «ن» N2–N4): القشرة الحقيقية بشريطها الكسول (KeptBanner)، وuseLoad وLoadFailed الحقيقيان على
// react-dom (dom.mjs)، وlib/repo الحقيقي على postgrest-js وخادم مزيّف (kept-kit)، والنسخ في fake-indexeddb. الجلسة والإشعار بديلان (كـkept-screens).
// N2 الشريط يتبع النسخ التي ترسمها الصفحة الآن لا المسار: (أ) مفتاحٌ في الاستعلام تغيّر وقُرئ الجديد من الخادم: لا شريط، والصفحة التي تُبقي آخر
//    ما قُرئ أثناء القراءة يبقى شريطها ما دامت ترسم النسخة؛ (ب) قارئان في صفحة: الثاني تغيّر مفتاحه وقُرئ من الخادم فيبقى الشريط بوقت نسخة الأوّل؛
//    (ج) وقت الشريط أقدم نسخةٍ مرسومة الآن، لا أقدم ما رُئي في المسار.
//    (د) قراءةٌ تبدأ بعد انتظار في load() (سند القبض: كشف الزبون بعد الصناديق) تحمل محاولتها، فتسقط نسختها حين يُغادَر الزبون إلى غيره والمسار
//    نفسه (?party=).
// N3 قراءةٌ بطيئة من زيارة سابقة نجحت لا تُسقط شريط الزيارة التي ترسم النسخة (من useLoad، وقراءةٌ بلا محاولة بقاعدة الزيارة).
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
