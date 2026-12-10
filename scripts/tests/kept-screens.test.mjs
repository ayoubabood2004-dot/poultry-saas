// نسخ القراءة على الجهاز في الشاشات (المرحلة ٣ «ن»): react-dom الحقيقي على dom.mjs، والقشرة الحقيقية بشريطها الكسول (KeptBanner)، وuseLoad
// وLoadFailed الحقيقيان، وlib/repo الحقيقي على postgrest-js وخادم مزيّف (kept-kit)، والنسخ في fake-indexeddb. الجلسة والإشعار بديلان (كـhome-today).
// ش١ أوّل قراءة لصفحة بلا اتصال تعرض نسخة الجهاز بلا طلب، والشريط «بلا اتصال: …» بوقت النسخة؛ ش٢ بلا نسخة LoadFailed بجملة العقد ولا شريط؛ ش٣
// «أعد المحاولة» (retry) من الخادم وحده؛ ش٤ useLoad بـfresh (قراءة بعد كتابة) لا تعرض نسخة؛ ش٥ عاد الاتصال: «عاد الاتصال…» وزرّ «اقرأ الصفحة من
// جديد» بلا قراءة تلقائية، ومعطّل بـ«احفظ ما كتبت أوّلاً» ما دام نموذجٌ لم يُحفظ، والضغط يعيد تركيب الصفحة ويقرأ من الخادم فيختفي الشريط؛ ش٦ الشريط
// لصفحته وحدها، وقراءة زيارة سابقة لا تُنسب إلى التالية؛ ش٧ لا يُطبع؛ ش٨ موقعٌ حقيقيّ لحكم كتابة: «ما وصل» في رفع رفّ التحويل (TransfersPage
// shelfDeps().linesOn) من الخادم وحده ولو كانت نسخة المستند على الجهاز؛ ش٩ نسيان الهويّة (lib/identity، طريق كلّ خروج) يمسح النسخ؛ ش١٠ التسخين بعد
// قراءة الحقول (farm/shared) بعيّنة القاعدة الحقيقية: ورقة الوجبة القائمة تُفتح بلا نت؛ ش١١ متحكّم الجلسة يكتب صاحب النسخ؛ ش١٢ الاتصال قائم
// والخادم متعذّر: الشريط «تعذّر الوصول إلى الخادم…» لا «عاد الاتصال»، وزرّه كزرّ العودة.
import 'fake-indexeddb/auto';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { descendants, fire, installDom, settle } from './dom.mjs';
import { allCopies, fakeServer, keptBundle, keysOf, outcome, pause, ready, ROOT, waitFor } from './kept-kit.mjs';

const STUBS = {
  session: 'export const useSession = () => globalThis.__ks.session; export const sessionStore = { get: () => globalThis.__ks?.session ?? { status: "loading" }, subscribe: () => () => {} };',
  Toast: 'export const toast = (spec) => { globalThis.__ks.toasts.push(spec); }; export function Toaster() { return null; }',
};
const stubs = {
  name: 'kept-screen-stubs',
  setup(b) {
    b.onResolve({ filter: /\/lib\/session$|\/Toast$/ }, (args) => ({ path: args.path.split('/').at(-1), namespace: 'ks-stub' }));
    b.onLoad({ filter: /.*/, namespace: 'ks-stub' }, (args) => ({ contents: STUBS[args.path], resolveDir: ROOT, loader: 'js' }));
  },
};

const screens = () =>
  keptBundle(
    [
      "export { createElement as h, useEffect } from 'react';",
      "export { createRoot } from 'react-dom/client';",
      "export { flushSync } from 'react-dom';",
      "export { MemoryRouter, Routes, Route, useNavigate, useParams } from 'react-router-dom';",
      "export { Shell } from './src/components/shell/Shell.tsx';",
      "export { useLoad } from './src/lib/useLoad.ts';",
      "export { LoadFailed } from './src/components/ui/LoadFailed.tsx';",
      "export { keyOf, shownStore } from './src/lib/repo/kept.ts';",
      "export { followSession, keptStamp } from './src/lib/keptOwner.ts';",
      "export { call } from './src/lib/repo/core.ts';",
      "export { loadSiteHallOrder } from './src/lib/repo/hallAdmin.ts';",
      "export { loadStockDoc } from './src/lib/repo/inventory.ts';",
      "export { parseOverview } from './src/lib/repo/flocks.ts';",
      "export { onlineStore } from './src/lib/online.ts';",
      "export { dirtyStore } from './src/lib/pwa/dirty.ts';",
      "export { shelfDeps } from './src/pages/inventory/TransfersPage.tsx';",
      "export { loadOverviewKept, openFlocks } from './src/pages/farm/shared.tsx';",
      "export { forgetIdentity } from './src/lib/identity.ts';",
      "export { createSessionController } from './src/lib/sessionFlow.ts';",
      "export { createStore } from './src/lib/store.ts';",
      "export { fmtMoment } from './src/lib/format.ts';",
    ],
    { loader: 'tsx', plugins: [stubs] },
  );

const WS = {
  userId: 'u-1', orgId: 'org-1', orgName: 'مزرعة', memberId: 'mm-1', displayName: 'علي', phone: null, role: 'owner', scopes: [], divisions: ['broiler', 'layer'],
  canSeeCost: true, canSeeAccounts: true, canSeeSales: true, invites: [], subscription: 'active', confirmedAt: 1,
};

const body = () => globalThis.document.body;
const all = () => descendants(body());
const banner = () => all().find((node) => node.getAttribute('data-kept-banner') !== null) ?? null;
const probe = () => all().find((node) => node.getAttribute('data-probe') !== null) ?? null;
const reread = () => all().find((node) => node.getAttribute('data-action') === 'kept-reread') ?? null;
/** حال الشريط للمقارنة: online أو offline أو cut أو null (لا عقد DOM داخل المقارنات). */
const bannerState = () => banner()?.getAttribute('data-kept-banner') ?? null;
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
  globalThis.__ks = { session: { status: 'ready', workspace: WS, offline: false }, toasts: [], navigate: null, retry: null };
  const offline = (m) => {
    nav.onLine = false;
    server.mode = 'fail';
    m.onlineStore.set(false);
  };
  const online = (m) => {
    nav.onLine = true;
    server.mode = 'ok';
    m.onlineStore.set(true);
  };
  try {
    const m = await screens();
    const owner = 'u-1:org-1';
    const SHO = (site) => m.keyOf(owner, 'site_hall_order', { p_site: site });

    // صفحة تقرأ ترتيب قاعات حقل (قارئ يُنسخ) بـuseLoad، والخطأ بـLoadFailed؛ وعدّاد تركيبها.
    const loads = new Map();
    const loadFor = (site) => {
      if (!loads.has(site)) loads.set(site, () => m.loadSiteHallOrder(site));
      return loads.get(site);
    };
    let mounts = 0;
    function HallsPage({ site, fresh }) {
      m.useEffect(() => {
        mounts += 1;
      }, []);
      const { data, error, retry } = m.useLoad(loadFor(site), site, fresh);
      globalThis.__ks.retry = retry;
      if (error) return m.h(m.LoadFailed, { what: 'ترتيب القاعات', error, onRetry: retry });
      if (!data) return m.h('p', { 'data-probe': 'loading' }, '…');
      return m.h('p', { 'data-probe': 'halls' }, data.halls.map((hall) => hall.name).join('، '));
    }
    function SitePage({ fresh = false }) {
      const { id } = m.useParams();
      return m.h(HallsPage, { site: id, fresh });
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
            m.h(m.Route, { path: '/fresh/:id', element: m.h(SitePage, { fresh: true }) }),
            m.h(m.Route, { path: '/other', element: m.h('p', { 'data-probe': 'other' }, 'صفحة أخرى') }),
          ),
        ),
      );
    let root = null;
    const mount = async (start) => {
      globalThis.location.pathname = start;
      const container = globalThis.document.createElement('div');
      body().appendChild(container);
      root = m.createRoot(container);
      m.flushSync(() => root.render(app(start)));
      await settle(80);
      await waitFor(async () => {
        await settle(5);
        return probe() !== null && probe().getAttribute('data-probe') !== 'loading';
      });
    };
    const unmount = async () => {
      m.flushSync(() => root.unmount());
      body().textContent = '';
      await settle();
    };
    /** تنقّلٌ كما يتنقّل المتصفّح (المسار والموجّه معاً) بلا انتظار القراءة. */
    const jump = async (to) => {
      globalThis.location.pathname = to;
      m.flushSync(() => globalThis.__ks.navigate(to));
      await settle(40);
    };
    const go = async (to) => {
      await jump(to);
      await settle(40);
      await waitFor(async () => {
        await settle(5);
        return probe() !== null && probe().getAttribute('data-probe') !== 'loading';
      });
    };
    const quiet = async () => {
      await settle(80);
      await pause(20);
      await settle(20);
    };

    m.followSession(ready('u-1', 'org-1'));

    // ── ش١: قراءة الصفحة والاتصال قائم تُحفظ بلا شريط؛ ثمّ بلا اتصال تُعرض النسخة فوراً والشريط بوقتها ──
    const readAt = clock;
    {
      await mount('/halls/site/s-1');
      t.same([shown(probe()), bannerState()], ['halls:قاعة 1', null], 'ش١: من الخادم: القاعات بلا شريط');
      t.ok(await waitFor(async () => (await keysOf()).includes(SHO('s-1'))), 'ش١: ونسختها على الجهاز');
      await unmount();

      clock += 3 * 60 * 60_000;
      offline(m);
      const before = server.requests.length;
      await mount('/halls/site/s-1');
      t.same([shown(probe()), server.requests.length - before], ['halls:قاعة 1', 0], 'ش١: بلا اتصال: النسخة فوراً بلا طلب');
      const bar = banner();
      t.eq(bar?.getAttribute('data-kept-banner'), 'offline', 'ش١: والشريط ظاهرٌ بحال «بلا اتصال»');
      const time = m.fmtMoment(readAt);
      t.ok(/^\d{2}\/\d{2}\/\d{4} الساعة \d{2}:\d{2}$/u.test(time), `ش١: الوقت يوم الجهاز وساعته (${time})`);
      t.ok(bar?.textContent.includes(`بلا اتصال: المعروض آخر ما قُرئ على هذا الجهاز (${time}).`), `ش١: عنوانه بوقت قراءة النسخة لا وقت عرضها (${bar?.textContent})`);
      t.ok(bar?.textContent.includes('ما يُكتب في ورقة القاعة والجولة يُحفظ ويُرسل حين يعود الاتصال، وغيره ينتظر الاتصال.'), 'ش١: وجملته الثانية كما في العقد');

      // ── ش٧: لا يُطبع ──
      t.ok((bar?.getAttribute('class') ?? '').split(' ').includes('print:hidden'), 'ش٧: الشريط print:hidden');
    }

    // ── ش٢: صفحة لم تُقرأ على الجهاز: LoadFailed بجملة العقد، ولا شريط ──
    {
      const before = server.requests.length;
      await go('/halls/site/s-9');
      const text = body().textContent;
      t.ok(text.includes('تعذّر تحميل ترتيب القاعات') && text.includes('لم تُقرأ هذه الصفحة على هذا الجهاز قبل انقطاع الاتصال؛ افتحها مرّةً والاتصال قائم لتبقى نسختها عليه.'), 'ش٢: LoadFailed بجملة «لم تُقرأ هذه الصفحة على هذا الجهاز…»');
      t.same([bannerState(), server.requests.length - before], [null, 0], 'ش٢: ولا شريط (لا نسخة معروضة في هذه الصفحة) ولا طلب');
    }

    // ── ش٣: «أعد المحاولة» من الخادم وحده: لا NoCopyError ولا نسخة ──
    {
      const retryButton = all().find((node) => node.getAttribute('data-action') === 'retry');
      const before = server.requests.length;
      m.flushSync(() => fire(retryButton, 'click'));
      await quiet();
      const text = body().textContent;
      t.ok(text.includes('حاول مرّة أخرى عند عودة الاتصال.') && !text.includes('لم تُقرأ هذه الصفحة'), 'ش٣: «أعد المحاولة» يخرج إلى الخادم ويقول الانقطاع (لا «لم تُقرأ»)');
      t.eq(server.requests.length - before, 1, 'ش٣: بطلب إلى الخادم');

      // صفحة بنسختها: «أعد المحاولة» (retry) لا يعرض النسخة ولو وُجدت.
      await go('/halls/site/s-1');
      t.eq(shown(probe()), 'halls:قاعة 1', 'ش٣: ضابط: الصفحة بنسختها');
      const at = server.requests.length;
      m.flushSync(() => globalThis.__ks.retry());
      await quiet();
      t.ok(body().textContent.includes('تعذّر تحميل ترتيب القاعات') && server.requests.length - at === 1, 'ش٣: retry بعد كتابة أو «أعد المحاولة»: الخطأ من الخادم، لا النسخة');
    }

    // ── ش٤: useLoad بـfresh (القراءة بعد كتابة بعدّاد) لا تعرض نسخة ──
    {
      const before = server.requests.length;
      await go('/fresh/s-1');
      t.ok(body().textContent.includes('حاول مرّة أخرى عند عودة الاتصال.') && server.requests.length - before === 1, 'ش٤: fresh بلا اتصال: إلى الخادم والخطأ، لا النسخة');
    }

    // ── ش٦: الشريط لصفحته وحدها، والعودة زيارة جديدة ──
    {
      await go('/halls/site/s-1');
      t.eq(banner()?.getAttribute('data-kept-banner'), 'offline', 'ش٦: ضابط: الشريط في صفحة النسخة');
      await go('/other');
      t.same([shown(probe()), bannerState()], ['other:صفحة أخرى', null], 'ش٦: صفحة أخرى بلا قراءة: لا شريط');
      await go('/halls/site/s-1');
      t.eq(banner()?.getAttribute('data-kept-banner'), 'offline', 'ش٦: والعودة تقرأ النسخة من جديد فيعود الشريط');

      // قراءةٌ بدأت في زيارة وانتهت بنسخة بعد مغادرتها: لا تُنسب إلى الصفحة التالية.
      online(m);
      await go('/other');
      server.modes.push('hold-fail');
      await jump('/halls/site/s-1');
      t.ok(await waitFor(() => server.holds.length === 1), 'ش٦: ضابط: القراءة في الطريق');
      await jump('/other');
      server.holds.shift()?.();
      await quiet();
      t.same([shown(probe()), bannerState(), m.shownStore.get().shown], ['other:صفحة أخرى', null, []], 'ش٦: نسخةٌ عُرضت لزيارة انتهت لا تظهر في الصفحة التالية');
    }

    // ── ش٥: عاد الاتصال والمعروض ما زال النسخة: لا قراءة تلقائية، والزرّ معطّل ما دام نموذجٌ لم يُحفظ، والضغط يعيد تركيب الصفحة ──
    {
      offline(m);
      await go('/halls/site/s-1');
      t.eq(banner()?.getAttribute('data-kept-banner'), 'offline', 'ش٥: ضابط: بلا اتصال والشريط ظاهر');
      const before = server.requests.length;
      online(m);
      await quiet();
      const bar = banner();
      t.eq(bar?.getAttribute('data-kept-banner'), 'online', 'ش٥: عاد الاتصال: الشريط بحال «عاد الاتصال»');
      t.ok(bar?.textContent.includes(`عاد الاتصال، والمعروض ما زال آخر ما قُرئ على الجهاز (${m.fmtMoment(readAt)})`), `ش٥: بعنوانه ووقت النسخة (${bar?.textContent})`);
      t.eq(server.requests.length - before, 0, 'ش٥: ولا قراءة تلقائية حين يعود الاتصال');
      t.ok(reread() && reread().getAttribute('disabled') === null && reread().textContent.includes('اقرأ الصفحة من جديد'), 'ش٥: وزرّ «اقرأ الصفحة من جديد» مفعّل');

      m.dirtyStore.set(true);
      await settle(20);
      t.ok(reread()?.getAttribute('disabled') !== null && banner()?.textContent.includes('احفظ ما كتبت أوّلاً'), 'ش٥: نموذجٌ لم يُحفظ: الزرّ معطّل و«احفظ ما كتبت أوّلاً»');
      m.dirtyStore.set(false);
      await settle(20);
      t.ok(reread()?.getAttribute('disabled') === null && !banner()?.textContent.includes('احفظ ما كتبت أوّلاً'), 'ش٥: حُفظ: الزرّ مفعّل من جديد');

      const mounted = mounts;
      // القراءة الجديدة تُمسك في الطريق: الصفحة الجديدة تُحمَّل (لا تعرض نسخة)، فالشريط يختفي لحظة الضغط لا بعد جواب الخادم.
      server.modes.push('hold');
      const button = reread();
      t.ok(button, 'ش٥: ضابط: الزرّ موجود');
      if (button) m.flushSync(() => fire(button, 'click'));
      await quiet();
      t.ok(await waitFor(() => server.holds.length === 1), 'ش٥: ضابط: القراءة الجديدة في الطريق');
      t.same([shown(probe()), bannerState()], ['loading:…', null], 'ش٥: الضغط يعيد تركيب الصفحة (تُحمَّل) ويختفي الشريط في الحال');
      server.holds.shift()?.();
      await waitFor(async () => {
        await settle(5);
        return shown(probe()) === 'halls:قاعة 1';
      });
      t.same([mounts - mounted, server.requests.length - before, bannerState()], [1, 1, null], 'ش٥: الضغط يعيد تركيب الصفحة مرّة ويقرأ من الخادم مرّة، ويختفي الشريط');
      t.same(m.shownStore.get().shown, [], 'ش٥: ولا شيء معروض من نسخة بعدها');
      await unmount();
    }

    // ── ش١٢: الاتصال قائم والخادم متعذّر (إشارة ضعيفة في الحقل): الشريط لا يقول «عاد الاتصال» عن اتصالٍ لم ينقطع، وزرّه كزرّ العودة ──
    {
      online(m);
      await mount('/halls/site/s-1');
      t.same([shown(probe()), bannerState()], ['halls:قاعة 1', null], 'ش١٢: ضابط: من الخادم بلا شريط');
      const readOn = clock;
      t.ok(await waitFor(async () => (await allCopies()).find((copy) => copy.key === SHO('s-1'))?.at === readOn), 'ش١٢: ضابط: النسخة بوقت هذه القراءة');
      await unmount();

      clock += 45 * 60_000;
      server.mode = 'fail';
      const before = server.requests.length;
      await mount('/halls/site/s-1');
      t.same([shown(probe()), server.requests.length - before], ['halls:قاعة 1', 1], 'ش١٢: ضابط: الطلب خرج وتعذّر فعُرضت النسخة');
      const bar = banner();
      t.eq(bar?.getAttribute('data-kept-banner'), 'cut', 'ش١٢: الشريط بحال «تعذّر الوصول إلى الخادم» لا «عاد الاتصال»');
      t.ok(
        (bar?.textContent ?? '').includes(`تعذّر الوصول إلى الخادم: المعروض آخر ما قُرئ على هذا الجهاز (${m.fmtMoment(readOn)}).`) && !(bar?.textContent ?? '').includes('عاد الاتصال'),
        `ش١٢: بعنوانه ووقت النسخة، ولا «عاد الاتصال» (${bar?.textContent})`,
      );
      t.ok(reread() && reread().getAttribute('disabled') === null, 'ش١٢: وزرّ «اقرأ الصفحة من جديد» مفعّل');
      m.dirtyStore.set(true);
      await settle(20);
      t.ok(reread()?.getAttribute('disabled') !== null && banner()?.textContent.includes('احفظ ما كتبت أوّلاً'), 'ش١٢: نموذجٌ لم يُحفظ: الزرّ معطّل و«احفظ ما كتبت أوّلاً»');
      m.dirtyStore.set(false);
      await settle(20);

      // ما عُرض في الزيارة نفسها بلا اتصال يعني أنّ الاتصال انقطع فعلاً ثمّ عاد: «عاد الاتصال».
      const state = m.shownStore.get();
      m.flushSync(() => m.shownStore.set({ ...state, shown: [...state.shown, { key: 'x', at: readOn + 1, path: state.path, cut: false }] }));
      await settle(20);
      t.eq(bannerState(), 'online', 'ش١٢: ومعها نسخةٌ عُرضت بلا اتصال في الزيارة نفسها: «عاد الاتصال»');
      m.flushSync(() => m.shownStore.set(state));
      await settle(20);

      // انقطع بعدها: «بلا اتصال»؛ وعاد: «تعذّر الوصول» من جديد (آخر ما جُرّب تعذّر)، بلا قراءة تلقائية.
      nav.onLine = false;
      m.flushSync(() => m.onlineStore.set(false));
      await settle(20);
      t.eq(bannerState(), 'offline', 'ش١٢: انقطع الاتصال: الشريط «بلا اتصال»');
      const quietAt = server.requests.length;
      online(m);
      await quiet();
      t.same([bannerState(), server.requests.length - quietAt], ['cut', 0], 'ش١٢: وعاد: «تعذّر الوصول» بلا قراءة تلقائية');

      const button = reread();
      if (button) m.flushSync(() => fire(button, 'click'));
      await waitFor(async () => {
        await settle(5);
        return shown(probe()) === 'halls:قاعة 1' && bannerState() === null;
      });
      t.same([bannerState(), m.shownStore.get().shown, server.requests.length - quietAt], [null, [], 1], 'ش١٢: الخادم عاد: الضغط يقرأ منه مرّة ويختفي الشريط');
      await unmount();
    }

    // ── ش٨: «ما وصل» في رفع رفّ التحويل (TransfersPage) من الخادم وحده ──
    {
      const docKey = m.keyOf(owner, 'loadStockDoc', { kind: 'transfer', id: 'T' });
      const doc = await m.loadStockDoc('transfer', 'T');
      t.same(doc.transferLines.map((line) => line.id), ['L1'], 'ش٨: ضابط: المستند من الخادم بسطره');
      t.ok(await waitFor(async () => (await keysOf()).includes(docKey)), 'ش٨: ونسخته على الجهاز');
      globalThis.location.pathname = '/inventory/transfers/T';
      server.mode = 'gateway';
      const page = await outcome(m.loadStockDoc('transfer', 'T'));
      t.same(page.ok?.transferLines?.map((line) => line.id), ['L1'], 'ش٨: ضابط: قراءة الصفحة نفسها عند الانقطاع تعرض النسخة');
      const lines = await outcome(m.shelfDeps().linesOn('T'));
      t.ok(lines.error && !lines.ok, `ش٨: linesOn (حكمٌ على ما وصل قبل نقل السطور) يرمي ولا يقرأ النسخة (${JSON.stringify(lines)})`);
      nav.onLine = false;
      const off = await outcome(m.shelfDeps().linesOn('T'));
      nav.onLine = true;
      t.ok(off.error && !off.ok, `ش٨: وبلا اتصال كذلك (${JSON.stringify(off)})`);
      server.mode = 'ok';
      server.tables.transfer_lines = [...server.tables.transfer_lines, { ...server.tables.transfer_lines[0], id: 'L2', line_no: 2 }];
      const now = await outcome(m.shelfDeps().linesOn('T'));
      t.same(now.ok ? [...now.ok].sort() : now, ['L1', 'L2'], 'ش٨: والاتصال قائم: ما على الخادم الآن');
      server.tables.transfer_lines = server.tables.transfer_lines.slice(0, 1);
      m.shownStore.set({ ...m.shownStore.get(), shown: [] });
    }

    // ── ش١٠: التسخين بعد قراءة الحقول بعيّنة القاعدة الحقيقية: ورقة الوجبة القائمة على الجهاز وتُفتح بلا نت ──
    {
      const fixture = JSON.parse(readFileSync(path.join(ROOT, 'scripts', 'tests', 'fixtures', 'hall-order-0041.json'), 'utf8'));
      const open = m.openFlocks(m.parseOverview(fixture.flocks_overview));
      t.same(open, ['08418d38-b47c-44c8-b906-8e68a7a69cdb'], 'ش١٠: ضابط: وجبة قائمة واحدة في العيّنة');
      // الوجبة المنتهية لا تُسخَّن: الوجبة نفسها منتهيةً في قاعة أخرى من العيّنة.
      const withClosed = JSON.parse(JSON.stringify(fixture.flocks_overview));
      const active = withClosed.sites.flatMap((site) => site.halls).find((hall) => hall.flock)?.flock;
      const empty = withClosed.sites.flatMap((site) => site.halls).find((hall) => !hall.flock);
      empty.flock = { ...active, id: 'f-closed', status: 'closed' };
      t.same(m.openFlocks(m.parseOverview(withClosed)), open, 'ش١٠: الوجبة المنتهية لا تُسخَّن (القائمة والتي قيد التجهيز وحدهما)');
      server.rpc.flocks_overview = () => JSON.parse(JSON.stringify(fixture.flocks_overview));
      const before = server.calls('hall_sheet');
      await m.loadOverviewKept({ userId: 'u-1', orgId: 'org-1', displayName: 'علي' });
      const sheetKey = m.keyOf(owner, 'hall_sheet', { p_flock: open[0] });
      t.ok(await waitFor(async () => (await keysOf()).includes(sheetKey)), 'ش١٠: قراءة الحقول تسخّن ورقة الوجبة القائمة');
      t.same(server.requests.filter((request) => request.name === 'hall_sheet').slice(before).map((request) => request.body.p_flock), open, 'ش١٠: ورقتها وحدها');
      globalThis.location.pathname = `/broiler/hall/x`;
      nav.onLine = false;
      const at = server.requests.length;
      const sheet = await outcome(m.call('hall_sheet', { p_flock: open[0] }));
      nav.onLine = true;
      t.same([sheet.ok?.flock?.id, server.requests.length - at], [open[0], 0], 'ش١٠: وبلا اتصال تُفتح من الجهاز بلا طلب');
      m.shownStore.set({ ...m.shownStore.get(), shown: [] });
    }

    // ── ش٩: نسيان الهويّة (deps.forget في كلّ خروج) يمسح نسخ المستخدم ──
    {
      t.ok((await keysOf()).some((key) => key.startsWith('u-1:')), 'ش٩: ضابط: نسخ u-1 على الجهاز');
      await m.forgetIdentity('u-1');
      t.same((await keysOf()).filter((key) => key.startsWith('u-1:')), [], 'ش٩: forgetIdentity يمسح كلّ نسخ المستخدم');
    }

    // ── ش١١: متحكّم الجلسة يكتب صاحب النسخ من الحالة الجاهزة ──
    {
      const store = m.createStore({ status: 'loading' });
      m.createSessionController(store, {});
      t.eq(m.keptStamp(), null, 'ش١١: جلسة تُحمَّل: لا صاحب');
      store.set(ready('u-5', 'org-5'));
      t.eq(m.keptStamp()?.owner, 'u-5:org-5', 'ش١١: جاهزة: الصاحب المستخدم والمنشأة');
      store.set({ status: 'signed_out', expired: false });
      t.eq(m.keptStamp(), null, 'ش١١: خرج: لا صاحب');
    }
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
