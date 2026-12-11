// «التقرير المكتوب» (ق في المرحلة ٢، /reports/story؛ كلمة المالك «ملف تقرير يسولف كل شيء» وجوابه «تقرير واحد لليوم أو الشهر»): الصفحة بـreact-dom/client
// الحقيقي على DOM صغير (dom.mjs)، وload.ts وrepo الحقيقيّان على core بديل يعيد أجوبة القاعدة الحقيقية (fixtures/story-0043.json، يكتبها
// supabase/tests/story.test) ويسجّل كلّ نداء، وhtml-to-image بديل يرجع JPEG حقيقيّاً صغيراً فيُبنى ملفّ PDF بـsrc/lib/pdf.ts الحقيقيّ.
// U العنوان: ?day= و?month= و?mode=month وما سواها، والقيمة الفاسدة تتبع يوم الخادم، والعكس (storySearch)، واسم الملفّ.
// X أجوبة القاعدة الحقيقية في الصفحة: النداءات هي المسجّلة بالضبط، والعنوان والمنشأة وشبكة البيانات ومُعِدّ التقرير، والأقسام بأسمائها وجملها.
// N التنقّل: السهمان بتاريخ صريح وحدّهما يوم الخادم وشهره، و«اليوم»/«هذا الشهر» مع التاريخ الصريح وحده ويعيدان المتابعة (null)، والتبديل بين اليوم
//   والشهر، والسهمان والطباعة مقفولة أثناء القراءة، والمعروض فوق السهمين من آخر قراءة.
// F المستقبل: «لم يأتِ بعد» بزرّ يعيد إلى يوم الخادم، بلا قراءة للمدّة.
// E التعذّر: كلّه «تعذّر تحميل التقرير المكتوب» بإعادة، والترتيب وحده لا يكفي، وقراءة واحدة جملتها في قسمها.
// P «اطبع»: window.print داخل الضغطة نفسها بعنوان التقرير، ويعود العنوان بعد الطباعة (والمستمع يُشال).
// D «أرسل PDF»: نسخة الصفحة فاتحة بورق أبيض بعرض 720، وملفّ PDF حقيقيّ باسمه يُشارك بعنوان التقرير، أو يُنزَّل برسالة، والإلغاء، والملفّ الجاهز
//   بضغطة جديدة («أرسله» بلا تصوير ثانٍ و«نزّله») ويزول بتغيّر المعروض، والفشل برسالة، والزرّ مشغول أثناء التجهيز.
// H «التقارير»: بطاقة المدخل تفتح الصفحة (حزمة كسولة داخل /reports/*)، ومسار مجهول تحت /reports جملة؛ والتوصيل خارج التثبيت المسبق بالاسم.
// R مرتجع المدّة (0046، عقد docs/plans/0046/screens-0046.md «ب» 3): sales_overview بمجاميع 0046 فوق الأجوبة الحقيقية: جملة المرتجع في قسم المبيعات يوماً
//   نقداً وشهراً بباقٍ وشهراً بلا مبيعات بصافٍ سالب، والنداءات نفسها؛ وبلا مرتجع مرحَّل التقرير كما تثبته القاعدة.
// M طفرات في StoryPage.tsx (نصٌّ يوجد فيه مرّة واحدة بالضبط): كلّ طفرة يمسكها هذا الفحص نفسه.
import { build } from 'esbuild';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { Comment, descendants, Element, fire, installDom, settle, Text } from './dom.mjs';
import { createHarness } from './harness.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const REAL = JSON.parse(readFileSync(path.join(ROOT, 'scripts', 'tests', 'fixtures', 'story-0043.json'), 'utf8'));
const clone = (value) => JSON.parse(JSON.stringify(value));
const ERRORS = JSON.stringify(path.join(ROOT, 'src', 'lib', 'errors.ts'));
const STUBS = {
  session: 'export const useSession = () => globalThis.__st.session; export const sessionStore = { get: () => globalThis.__st?.session ?? { status: "loading" } };',
  Toast: 'export const toast = (spec) => { globalThis.__st.toasts.push(spec); }; export function Toaster() { return null; }',
  image: 'export const toBlob = () => Promise.reject(new Error("toBlob_unused")); export const toJpeg = (node, options) => globalThis.__st.toJpeg(node, options);',
};
const CORE = `import { RejectedError, ZeroRowsError } from ${ERRORS};
export const call = (fn, args) => globalThis.__st.rpc(fn, args);
export const send = async () => { throw new Error('story-screens: no direct table access'); };
export const classifyPostgrest = (error) => new RejectedError(error.code ?? 'x', error.hint ?? null);
export const explained = async (error) => error;
export const updatedRows = () => { throw new ZeroRowsError(); };
export const authed = async () => ({ userId: globalThis.__st?.session?.workspace?.userId ?? null, db: null });
export const unknownConstraint = () => '';`;

const stubs = {
  name: 'st-stubs',
  setup(b) {
    b.onResolve({ filter: /\/lib\/session$|\/Toast$/ }, (args) => ({ path: args.path.split('/').at(-1), namespace: 'st-stub' }));
    b.onResolve({ filter: /^html-to-image$/ }, () => ({ path: 'image', namespace: 'st-stub' }));
    b.onLoad({ filter: /.*/, namespace: 'st-stub' }, (args) => ({ contents: STUBS[args.path], resolveDir: ROOT, loader: 'js' }));
    b.onResolve({ filter: /^\.\/core$/ }, (args) => (args.importer.replace(/\\/g, '/').includes('src/lib/repo/') ? { path: 'core', namespace: 'st-core' } : undefined));
    b.onLoad({ filter: /.*/, namespace: 'st-core' }, () => ({ contents: CORE, resolveDir: ROOT, loader: 'js' }));
  },
};

/** StoryPage.tsx كما هي، أو بطفرة: نصٌّ يوجد فيها مرّة واحدة بالضبط يُبدَّل (وإلّا فالطفرة لا تطفر شيئاً ويفشل الفحص). */
const mutantPlugin = (mutant) => ({
  name: 'mutant',
  setup(b) {
    b.onLoad({ filter: /[\\/]src[\\/]pages[\\/]reports[\\/]story[\\/]StoryPage\.tsx$/ }, (args) => {
      const source = readFileSync(args.path, 'utf8');
      const parts = source.split(mutant.from);
      if (parts.length !== 2) throw new Error(`${mutant.id}: the text is in StoryPage.tsx ${parts.length - 1} times`);
      return { contents: parts.join(mutant.to), loader: 'tsx' };
    });
  },
});

async function bundle(mutant = null) {
  const entry = [
    "export { createElement as h, Suspense } from 'react';",
    "export { createRoot } from 'react-dom/client';",
    "export { flushSync } from 'react-dom';",
    "export { MemoryRouter, Routes, Route, useLocation } from 'react-router-dom';",
    "export { default as StoryPage, storyQuery, storySearch, storyPdfName } from './src/pages/reports/story/StoryPage.tsx';",
    "export { default as ReportsPage } from './src/pages/reports/ReportsPage.tsx';",
    "export { IMAGE_WIDTH } from './src/pages/halls/reportImage.ts';",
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
    loader: { '.css': 'empty' },
    define: { 'import.meta.env.DEV': 'false', __APP_VERSION__: '"test"', 'process.env.NODE_ENV': '"production"' },
    plugins: mutant ? [stubs, mutantPlugin(mutant)] : [stubs],
  });
  return import(`data:text/javascript;base64,${Buffer.from(result.outputFiles[0].text).toString('base64')}`);
}

// ─── أجوبة القاعدة الحقيقية ──────────────────────────────────────────────────────────────────────────────────────────

const TODAY = REAL.today;
const sampleOf = (query) => REAL.samples.find((s) => JSON.stringify(s.query) === JSON.stringify(query));
const DAY = sampleOf({ mode: 'day', anchor: '2026-11-18' });
const MONTH = sampleOf({ mode: 'month', anchor: null });
const PAST = sampleOf({ mode: 'month', anchor: '2026-10-01' });
const POOL = REAL.samples.flatMap((s) => s.calls);
const key = (fn, args) => `${fn} ${JSON.stringify(args ?? null)}`;

/**
 * جواب القاعدة الحقيقيّ للنداء بمعاملاته؛ وما لم يُسجَّل بها (التنقّل إلى أيّام لم تُسجَّل) فجواب حقيقيّ للدالّة نفسها: halls_history لشهره وحده (يحمل
 * يوم الخادم والشهر، فشهرٌ غيره لا يُصدَّق)، وغيره أوّل ما سُجّل لها. وما لا جواب له يرفض (قراءة تعذّرت).
 */
function answerFor(fn, args) {
  const exact = POOL.find((c) => key(c.fn, c.args) === key(fn, args));
  if (exact) return exact.value;
  if (fn === 'halls_history') {
    const month = `${(args?.p_month ?? TODAY).slice(0, 7)}-01`;
    return POOL.find((c) => c.fn === fn && c.value.month === month)?.value;
  }
  return POOL.find((c) => c.fn === fn)?.value;
}

// JPEG حقيقيّ صغير (3×4 نقاط، من Pillow، عيّنة day-balance.test): ملفّ PDF يُبنى منه بـsrc/lib/pdf.ts الحقيقيّ.
const JPEG =
  'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAYEBQYFBAYGBQYHBwYIChAKCgkJChQODwwQFxQYGBcUFhYaHSUfGhsjHBYWICwgIyYnKSopGR8tMC0oMCUoKSj/2wBDAQcHBwoIChMKChMoGhYaKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCj/wAARCAAEAAMDASIAAhEBAxEB/8QAHwAAAQUBAQEBAQEAAAAAAAAAAAECAwQFBgcICQoL/8QAtRAAAgEDAwIEAwUFBAQAAAF9AQIDAAQRBRIhMUEGE1FhByJxFDKBkaEII0KxwRVS0fAkM2JyggkKFhcYGRolJicoKSo0NTY3ODk6Q0RFRkdISUpTVFVWV1hZWmNkZWZnaGlqc3R1dnd4eXqDhIWGh4iJipKTlJWWl5iZmqKjpKWmp6ipqrKztLW2t7i5usLDxMXGx8jJytLT1NXW19jZ2uHi4+Tl5ufo6erx8vP09fb3+Pn6/8QAHwEAAwEBAQEBAQEBAQAAAAAAAAECAwQFBgcICQoL/8QAtREAAgECBAQDBAcFBAQAAQJ3AAECAxEEBSExBhJBUQdhcRMiMoEIFEKRobHBCSMzUvAVYnLRChYkNOEl8RcYGRomJygpKjU2Nzg5OkNERUZHSElKU1RVVldYWVpjZGVmZ2hpanN0dXZ3eHl6goOEhYaHiImKkpOUlZaXmJmaoqOkpaanqKmqsrO0tba3uLm6wsPExcbHyMnK0tPU1dbX2Nna4uPk5ebn6Onq8vP09fb3+Pn6/9oADAMBAAIRAxEAPwD6pooooA//2Q==';

// الجلسة مرآة my_workspace (درس 0034).
const ws = (over = {}) => ({
  userId: 'u-1', orgId: 'org-1', orgName: 'مزرعة الحكاية', memberId: 'm-1', displayName: 'أبو علي', phone: null, role: 'owner', scopes: [],
  divisions: ['feed_mill', 'broiler', 'layer', 'hatchery', 'medicine', 'general'], canSeeCost: true,
  canSeeAccounts: true, canSeeSales: true, invites: [], subscription: 'active', confirmedAt: 1, ...over,
});
const OWNER = { status: 'ready', workspace: ws(), offline: false };

const TITLES = {
  [JSON.stringify(DAY.query)]: 'ما جرى يوم 18/11/2026',
  [JSON.stringify(MONTH.query)]: 'ما جرى في تشرين الثاني 2026',
  [JSON.stringify(PAST.query)]: 'ما جرى في تشرين الأول 2026',
};
const INFO = {
  [JSON.stringify(DAY.query)]: [['day', 'اليوم', '18/11/2026'], ['printed', 'طُبع في', null]],
  [JSON.stringify(MONTH.query)]: [['month', 'الشهر', 'تشرين الثاني 2026'], ['from', 'من', '01/11/2026'], ['to', 'إلى', '20/11/2026'], ['printed', 'طُبع في', null]],
  [JSON.stringify(PAST.query)]: [['month', 'الشهر', 'تشرين الأول 2026'], ['from', 'من', '01/10/2026'], ['to', 'إلى', '31/10/2026'], ['printed', 'طُبع في', null]],
};
const SECTION_TITLES = { broiler: 'قاعات اللحم', layer: 'قاعات البيض', halls: 'القاعات', store: 'المخزن', sales: 'المبيعات', money: 'المال' };
const ROUND_ONE = (anchor) => ['flock_cycles null', 'flocks_overview null', key('halls_history', { p_month: anchor })];

const body = () => globalThis.document.body;
const all = () => descendants(body());
const byAction = (name) => all().filter((n) => n.getAttribute('data-action') === name);
const first = (name) => byAction(name)[0] ?? null;
const textOf = (name) => first(name)?.textContent ?? null;
const disabled = (node) => (node ? node.hasAttribute('disabled') : null);
const radio = (label) => all().find((n) => n.getAttribute('role') === 'radio' && n.textContent === label) ?? null;
const click = async (node) => {
  if (!node) throw new Error('no node');
  fire(node, 'click', { button: 0 });
  await settle();
};
const deferred = () => {
  let resolve;
  let reject;
  const promise = new Promise((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
};
const sectionsShown = () => byAction('story-section').map((n) => [n.getAttribute('data-key'), n.getAttribute('aria-label'), descendants(n).find((c) => c.localName === 'p')?.textContent ?? null]);
const expectedShown = (expected) => expected.map(([k, sentences]) => [k, SECTION_TITLES[k], sentences.join(' ')]);
const infoShown = () =>
  descendants(first('report-info') ?? body())
    .filter((n) => n.hasAttribute('data-info'))
    .map((n) => {
      const name = n.getAttribute('data-info');
      const dt = descendants(n).find((c) => c.localName === 'dt')?.textContent ?? null;
      const dd = descendants(n).find((c) => c.localName === 'dd')?.textContent ?? null;
      return [name, dt, name === 'printed' ? null : dd];
    });
/** عناوين العيّنات مكتوبةً هنا (لا storySearch: الفحص لا يبني عنوانه بالشفرة التي يفحصها). */
const URLS = {
  [JSON.stringify(DAY.query)]: '/reports/story?day=2026-11-18',
  [JSON.stringify(MONTH.query)]: '/reports/story?mode=month',
  [JSON.stringify(PAST.query)]: '/reports/story?month=2026-10',
};
const urlOf = (query) => URLS[JSON.stringify(query)];
const READY = 'الملفّ جاهز: اضغط «أرسله» لتختار التطبيق ومن ترسله إليه.';

/** الفحص كلّه على حزمة (الأصل أو طفرة). */
async function suite(m, t, env) {
  let root = null;
  const unmount = async () => {
    if (!root) return;
    const mounted = root;
    root = null;
    m.flushSync(() => mounted.unmount());
    body().textContent = '';
    await settle();
  };
  /** الصفحة في مسارها (والرجوع إلى «التقارير» بديل)، أو «التقارير» كلّها (hub) كما في App: /reports/* بحدّ Suspense. */
  const mount = async (url, { hub = false } = {}) => {
    const container = globalThis.document.createElement('div');
    body().appendChild(container);
    root = m.createRoot(container);
    function Shell() {
      const location = m.useLocation();
      globalThis.__st.location = `${location.pathname}${location.search}`;
      return hub
        ? m.h(m.Suspense, { fallback: null }, m.h(m.Routes, null, m.h(m.Route, { path: '/reports/*', element: m.h(m.ReportsPage) })))
        : m.h(m.Routes, null, m.h(m.Route, { path: '/reports/story', element: m.h(m.StoryPage) }), m.h(m.Route, { path: '/reports', element: m.h('p', { 'data-action': 'hub-stub' }) }));
    }
    m.flushSync(() => root.render(m.h(m.MemoryRouter, { initialEntries: [url] }, m.h(Shell))));
    await settle();
    await settle();
  };
  const step = async (label, fn) => {
    try {
      await fn();
    } catch (error) {
      t.ok(false, `${label}: رمى ${error?.stack ?? error}`);
    }
    await unmount();
    globalThis.document.title = 'نظام الدواجن';
  };
  /**
   * جلسة جديدة: rpc يجيب بأجوبة القاعدة الحقيقية (answerFor) بعد hold إن عُلّق، أو بما يرجعه alter أو يرميه؛ وtoJpeg يرجع JPEG أو ما يرجعه jpeg.
   * alter وhold يُبدَّلان أثناء الفحص (globalThis.__st).
   */
  const fresh = ({ session = OWNER, alter = null, hold = null, jpeg = null } = {}) => {
    const rpcLog = [];
    const jpegs = [];
    globalThis.__st = {
      session,
      toasts: [],
      location: null,
      alter,
      hold,
      rpc(fn, args) {
        rpcLog.push(key(fn, args));
        const wait = globalThis.__st.hold?.promise ?? null;
        const change = globalThis.__st.alter;
        return (async () => {
          if (wait) await wait;
          const altered = change ? change(fn, args ?? null) : undefined;
          if (altered !== undefined) return clone(altered);
          const value = answerFor(fn, args ?? null);
          if (value === undefined) throw new Error(`story-screens: no answer for ${key(fn, args)}`);
          return clone(value);
        })();
      },
      async toJpeg(node, options) {
        jpegs.push({ node, options, inBody: body().contains(node), capture: node.hasAttribute('data-capture'), width: node.style.width });
        return jpeg ? jpeg(node, options) : JPEG;
      },
    };
    return { rpcLog, jpegs };
  };
  const failing =
    (...fns) =>
    (fn) => {
      if (fns.includes(fn)) throw new Error(fn);
      return undefined;
    };
  const toasts = () => globalThis.__st.toasts.map((spec) => [spec.tone, spec.title]);

  // ── U: العنوان ────────────────────────────────────────────────────────────────────────────────────────────────────
  {
    const q = (search) => m.storyQuery(new URLSearchParams(search));
    t.same(
      [
        q('day=2026-11-18'),
        q('month=2026-10'),
        q('mode=month'),
        q(''),
        q('mode=day'),
        q('day=2026-13-40'),
        q('day=2026-11-18x'),
        q('month=2026-13'),
        q('month=2026-1'),
        q('month=2026-10&mode=day'),
        q('day=2026-11-18&month=2026-10'),
        q('day=bad&month=2026-10'),
      ],
      [
        { mode: 'day', anchor: '2026-11-18' },
        { mode: 'month', anchor: '2026-10-01' },
        { mode: 'month', anchor: null },
        { mode: 'day', anchor: null },
        { mode: 'day', anchor: null },
        { mode: 'day', anchor: null },
        { mode: 'day', anchor: null },
        { mode: 'day', anchor: null },
        { mode: 'day', anchor: null },
        { mode: 'month', anchor: '2026-10-01' },
        { mode: 'day', anchor: '2026-11-18' },
        { mode: 'month', anchor: '2026-10-01' },
      ],
      'U1 ?day= يومٌ صريح، و?month= شهرٌ صريح (أوّل يومه)، و?mode=month شهر الخادم، والفاسد وما سواه يوم الخادم (null)',
    );
    const queries = [
      { mode: 'day', anchor: '2026-11-18' },
      { mode: 'day', anchor: null },
      { mode: 'month', anchor: '2026-10-01' },
      { mode: 'month', anchor: null },
    ];
    t.same(
      [queries.map((query) => m.storySearch(query).toString()), queries.map((query) => m.storyQuery(m.storySearch(query)))],
      [['day=2026-11-18', '', 'month=2026-10', 'mode=month'], queries],
      'U2 العنوان للمطلوب وعكسه: «اليوم» بلا شيء، و«هذا الشهر» ?mode=month',
    );
    t.same(
      [m.storyPdfName({ mode: 'day', from: '2026-11-18' }), m.storyPdfName({ mode: 'month', from: '2026-10-01' })],
      ['story-2026-11-18.pdf', 'story-2026-10.pdf'],
      'U3 اسم الملفّ لاتينيّ باليوم أو بالشهر',
    );
  }

  // ── X: أجوبة القاعدة الحقيقية في الصفحة ──────────────────────────────────────────────────────────────────────────
  for (const sample of [DAY, MONTH, PAST]) {
    await step(`X ${sample.name}`, async () => {
      const { rpcLog } = fresh();
      await mount(urlOf(sample.query));
      const id = JSON.stringify(sample.query);
      t.same(
        [[...rpcLog].sort(), textOf('story-title'), textOf('story-org'), infoShown(), textOf('report-by'), sectionsShown()],
        [sample.calls.map((c) => key(c.fn, c.args)).sort(), TITLES[id], 'مزرعة الحكاية', INFO[id], 'أعدّه: أبو علي', expectedShown(sample.expected)],
        `X ${sample.name}: النداءات هي المسجّلة بالضبط، والرأس والتذييل، والأقسام بجملها كما تثبتها القاعدة`,
      );
      const current = first('story-current');
      t.same(
        [textOf('story-shown'), disabled(first('story-prev')), disabled(first('story-next')), current === null ? null : current.textContent, disabled(first('story-print')), disabled(first('story-pdf'))],
        sample === DAY
          ? ['18/11/2026', false, false, 'اليوم', false, false]
          : sample === MONTH
            ? ['تشرين الثاني 2026', false, true, null, false, false]
            : ['تشرين الأول 2026', false, false, 'هذا الشهر', false, false],
        `X ${sample.name}: المعروض فوق السهمين، والتالي مقفول عند يوم الخادم أو شهره، و«اليوم»/«هذا الشهر» مع التاريخ الصريح وحده`,
      );
    });
  }

  // ── N: التنقّل ───────────────────────────────────────────────────────────────────────────────────────────────────
  await step('N1 الأيّام', async () => {
    const { rpcLog } = fresh();
    await mount(urlOf(DAY.query));
    await click(first('story-prev'));
    const back = [globalThis.__st.location, textOf('story-shown'), rpcLog.includes(key('halls_history', { p_month: '2026-11-17' })), rpcLog.includes(key('day_balance_sections', { p_on: '2026-11-17' }))];
    await click(first('story-next'));
    await click(first('story-next'));
    const before = [globalThis.__st.location, disabled(first('story-next'))];
    await click(first('story-next'));
    const last = [globalThis.__st.location, disabled(first('story-next')), textOf('story-current')];
    await click(first('story-current'));
    t.same(
      [back, before, last, [globalThis.__st.location, byAction('story-current').length, textOf('story-shown'), rpcLog.includes(key('halls_history', { p_month: null }))]],
      [
        ['/reports/story?day=2026-11-17', '17/11/2026', true, true],
        ['/reports/story?day=2026-11-19', false],
        ['/reports/story?day=2026-11-20', true, 'اليوم'],
        ['/reports/story', 0, '20/11/2026', true],
      ],
      'N1 «اليوم السابق» و«التالي» بتاريخ صريح يُقرأ به، والتالي مقفول عند يوم الخادم، و«اليوم» يعيد المتابعة (halls_history بـnull) ويختفي',
    );
  });

  await step('N2 الأشهر', async () => {
    const { rpcLog } = fresh();
    await mount(urlOf(PAST.query));
    await click(first('story-next'));
    const next = [globalThis.__st.location, disabled(first('story-next')), textOf('story-current'), rpcLog.includes(key('month_summary', { p_month: '2026-11-01' }))];
    await click(first('story-current'));
    const current = [globalThis.__st.location, byAction('story-current').length, textOf('story-shown')];
    await click(first('story-prev'));
    t.same(
      [next, current, globalThis.__st.location],
      [['/reports/story?month=2026-11', true, 'هذا الشهر', true], ['/reports/story?mode=month', 0, 'تشرين الثاني 2026'], '/reports/story?month=2026-10'],
      'N2 «الشهر التالي» حتى شهر الخادم، و«هذا الشهر» يعيد المتابعة، و«الشهر السابق» منه صريح',
    );
  });

  await step('N3 يوم وشهر', async () => {
    const seen = [];
    for (const [url, to] of [
      [urlOf(DAY.query), 'شهر'],
      [urlOf(PAST.query), 'يوم'],
      ['/reports/story?month=2026-11', 'يوم'],
      ['/reports/story', 'شهر'],
      ['/reports/story?mode=month', 'يوم'],
    ]) {
      fresh();
      await mount(url);
      await click(radio(to));
      seen.push(globalThis.__st.location);
      await unmount();
    }
    t.same(
      seen,
      ['/reports/story?month=2026-11', '/reports/story?day=2026-10-31', '/reports/story?day=2026-11-20', '/reports/story?mode=month', '/reports/story'],
      'N3 من يومٍ صريح إلى شهره صريحاً، ومن شهرٍ صريح إلى آخر يومٍ فيه (حتى يوم الخادم)، والمتابع يبقى متابعاً',
    );
  });

  // مراجعة ق S11: آخر يوم الشهر من الشهر نفسه لا من جوابٍ محمَّل؛ كان الضغط على «يوم» والشهر يُقرأ (أو تعذّر) يذهب إلى أوّل الشهر.
  await step('N3b من الشهر إلى يومٍ أثناء قراءته', async () => {
    fresh();
    await mount(urlOf(DAY.query));
    globalThis.__st.hold = deferred();
    await click(radio('شهر'));
    const month = globalThis.__st.location;
    await click(radio('يوم'));
    const reading = globalThis.__st.location;
    const pending = globalThis.__st.hold;
    globalThis.__st.hold = null;
    pending.resolve();
    await settle();
    await unmount();
    fresh({ hold: deferred() });
    await mount(urlOf(PAST.query));
    await click(radio('يوم'));
    const unknown = globalThis.__st.location;
    const opening = globalThis.__st.hold;
    globalThis.__st.hold = null;
    opening.resolve();
    await settle();
    t.same(
      [month, reading, unknown],
      ['/reports/story?month=2026-11', '/reports/story?day=2026-11-20', '/reports/story?day=2026-10-31'],
      'N3b «يوم» والشهر يُقرأ: آخر يوم الشهر حتى يوم الخادم من آخر قراءة (20 ت2)، وبلا قراءةٍ بعدُ آخر يوم الشهر الماضي (31 ت1) لا أوّله',
    );
  });

  await step('N4 أثناء القراءة', async () => {
    fresh();
    await mount(urlOf(DAY.query));
    globalThis.__st.hold = deferred();
    await click(first('story-prev'));
    const waiting = [disabled(first('story-prev')), disabled(first('story-next')), textOf('story-shown'), byAction('story-report').length, disabled(first('story-print')), disabled(first('story-pdf'))];
    const hold = globalThis.__st.hold;
    globalThis.__st.hold = null;
    hold.resolve();
    await settle();
    t.same(
      [waiting, [disabled(first('story-prev')), disabled(first('story-next')), textOf('story-shown'), byAction('story-report').length, disabled(first('story-print')), disabled(first('story-pdf'))]],
      [
        [true, true, '17/11/2026', 0, true, true],
        [false, false, '17/11/2026', 1, false, false],
      ],
      'N4 أثناء قراءة يومٍ آخر: السهمان والطباعة والملفّ مقفولة ولا ورقة قديمة، ثمّ تعود',
    );
    await unmount();
    fresh();
    await mount('/reports/story');
    globalThis.__st.hold = deferred();
    await click(radio('شهر'));
    const following = [globalThis.__st.location, textOf('story-shown')];
    const pending = globalThis.__st.hold;
    globalThis.__st.hold = null;
    pending.resolve();
    await settle();
    t.same(following, ['/reports/story?mode=month', 'تشرين الثاني 2026'], 'N5 «هذا الشهر» أثناء قراءته يُعرض بيوم الخادم من آخر قراءة');
  });

  // ── F: المستقبل ──────────────────────────────────────────────────────────────────────────────────────────────────
  await step('F1 يومٌ لم يأتِ', async () => {
    const { rpcLog } = fresh();
    await mount('/reports/story?day=2026-11-21');
    const shown = [
      (textOf('story-future') ?? '').includes('هذا اليوم لم يأتِ بعد.'),
      [...rpcLog].sort(),
      disabled(first('story-prev')),
      disabled(first('story-next')),
      disabled(first('story-print')),
      disabled(first('story-pdf')),
      byAction('story-report').length,
    ];
    await click(first('story-future-current'));
    t.same(
      [shown, globalThis.__st.location],
      [[true, ROUND_ONE('2026-11-21'), false, true, true, true, 0], '/reports/story'],
      'F1 «هذا اليوم لم يأتِ بعد» بلا قراءة للمدّة، والسابق (يوم الخادم) مفتوح، وزرّ «اليوم» يعيد المتابعة',
    );
  });
  await step('F2 شهرٌ لم يأتِ', async () => {
    const { rpcLog } = fresh();
    await mount('/reports/story?month=2026-12');
    const shown = [(textOf('story-future') ?? '').includes('هذا الشهر لم يأتِ بعد.'), [...rpcLog].sort()];
    await click(first('story-future-current'));
    t.same([shown, globalThis.__st.location], [[true, ROUND_ONE('2026-12-01')], '/reports/story?mode=month'], 'F2 «هذا الشهر لم يأتِ بعد» وزرّ «هذا الشهر»');
  });

  // ── E: التعذّر ───────────────────────────────────────────────────────────────────────────────────────────────────
  await step('E1 كلّ القراءات تعذّرت', async () => {
    fresh({ alter: () => { throw new Error('offline'); } });
    await mount(urlOf(DAY.query));
    const failed = [(textOf('story-error') ?? '').includes('تعذّر تحميل التقرير المكتوب'), byAction('retry').length, byAction('story-report').length, disabled(first('story-prev')), textOf('story-shown'), disabled(first('story-print'))];
    globalThis.__st.alter = null;
    await click(first('retry'));
    t.same(
      [failed, byAction('story-error').length, sectionsShown()],
      [[true, 1, 0, true, '18/11/2026', true], 0, expectedShown(DAY.expected)],
      'E1 «تعذّر تحميل التقرير المكتوب» بإعادة (لا تقرير كلّه «تعذّر»)، والإعادة تقرأ من جديد',
    );
  });
  await step('E2 الترتيب والدورات وحدها', async () => {
    fresh({ alter: (fn) => (['flocks_overview', 'flock_cycles', 'hall_sheet'].includes(fn) ? undefined : failing(fn)(fn)) });
    await mount(urlOf(MONTH.query));
    t.same([byAction('story-error').length, byAction('story-report').length], [1, 0], 'E2 لم يُقرأ رقم: «تعذّر التحميل»');
  });
  await step('E3 قراءة واحدة', async () => {
    fresh({ alter: failing('sales_overview') });
    await mount(urlOf(DAY.query));
    t.same(
      sectionsShown(),
      expectedShown(DAY.expected.map(([k, s]) => [k, k === 'sales' ? ['تعذّرت قراءة المبيعات.'] : s])),
      'E3 المبيعات تعذّرت: جملتها في قسمها والباقي كما هو',
    );
  });

  // ── R: مرتجع المدّة (0046) ───────────────────────────────────────────────────────────────────────────────────────
  // sales_overview بمجاميع 0046 (شكل عيّنة sales-0046.json) فوق جواب المدّة الحقيقيّ: جملة المرتجع في قسم المبيعات بعد جملة الفواتير وباقيها، والنداءات
  // نفسها؛ وبلا مرتجع مرحَّل التقرير كما تثبته القاعدة.
  const with0046 = (returns, revenue) => (fn, args) => {
    if (fn !== 'sales_overview') return undefined;
    const value = clone(answerFor(fn, args));
    return {
      ...value,
      totals: { ...value.totals, returns: { ...returns, cost: { money: { cost: '0.00' } } }, net: { money: { revenue }, cost: { money: { cost: '0.00', profit: revenue } } } },
      returns: [],
      returns_more: false,
    };
  };
  const withSales = (expected, at, sentence) => expected.map(([k, s]) => [k, k === 'sales' ? [...s.slice(0, at), sentence, ...s.slice(at)] : s]);
  const returnsCases = [
    [
      'R1 يومٌ نقداً',
      DAY,
      { count: 1, voided: 0, money: { amount: '40000', refunded: '40000' } },
      '60000',
      1,
      'وسُجّل مرتجع واحد بمبلغ 40,000 دينار، رُدّ كلّه نقداً؛ فصافي فواتير البيع بعد المرتجع 60,000 دينار.',
    ],
    [
      'R2 شهرٌ بباقٍ على الزبائن',
      MONTH,
      { count: 2, voided: 1, money: { amount: '120000', refunded: '20000' } },
      '180000',
      2,
      'وسُجّل مرتجعان بمبلغ 120,000 دينار، رُدّ منه نقداً 20,000 دينار؛ فصافي فواتير البيع بعد المرتجع 180,000 دينار.',
    ],
    [
      'R3 شهرٌ بلا مبيعات',
      PAST,
      { count: 3, voided: 0, money: { amount: '750.50', refunded: '0' } },
      '-750.50',
      1,
      'وسُجّل 3 مرتجعات بمبلغ 750.50 دينار، لم يُردّ منه شيء نقداً؛ فزاد المرتجع على مبلغ فواتير البيع 750.50 دينار.',
    ],
  ];
  for (const [label, sample, returns, revenue, at, sentence] of returnsCases) {
    await step(label, async () => {
      const { rpcLog } = fresh({ alter: with0046(returns, revenue) });
      await mount(urlOf(sample.query));
      t.same(
        [sectionsShown(), [...rpcLog].sort()],
        [expectedShown(withSales(sample.expected, at, sentence)), sample.calls.map((c) => key(c.fn, c.args)).sort()],
        `${label}: جملة المرتجع في قسم المبيعات بعد الفواتير وباقيها، والنداءات هي المسجّلة`,
      );
    });
  }
  await step('R4 بلا مرتجع مرحَّل', async () => {
    fresh({ alter: with0046({ count: 0, voided: 2, money: { amount: '0', refunded: '0' } }, '100000') });
    await mount(urlOf(DAY.query));
    t.same(sectionsShown(), expectedShown(DAY.expected), 'R4 مجاميع 0046 والمرتجع ملغى كلّه: التقرير كما تثبته القاعدة');
  });

  // ── P: الطباعة ───────────────────────────────────────────────────────────────────────────────────────────────────
  await step('P1 اطبع', async () => {
    fresh({ hold: deferred() });
    await mount(urlOf(DAY.query));
    const before = [disabled(first('story-print')), disabled(first('story-pdf'))];
    const hold = globalThis.__st.hold;
    globalThis.__st.hold = null;
    hold.resolve();
    await settle();
    env.printed.length = 0;
    fire(first('story-print'), 'click', { button: 0 });
    const sync = [...env.printed];
    const during = globalThis.document.title;
    fire(globalThis.window, 'afterprint', { bubbles: false });
    const after = globalThis.document.title;
    globalThis.document.title = 'غيره';
    fire(globalThis.window, 'afterprint', { bubbles: false });
    t.same(
      [before, textOf('story-print'), sync, during, after, globalThis.document.title],
      [[true, true], 'اطبع أو احفظ PDF', ['ما جرى يوم 18/11/2026'], 'ما جرى يوم 18/11/2026', 'نظام الدواجن', 'غيره'],
      'P1 مقفول حتى يصل التقرير، ثمّ window.print داخل الضغطة نفسها بعنوان التقرير (اسم ملفّ «حفظ PDF»)، ويعود العنوان بعد الطباعة مرّة واحدة',
    );
  });

  // ── D: «أرسل PDF» ────────────────────────────────────────────────────────────────────────────────────────────────
  await step('D1 المشاركة', async () => {
    const shared = [];
    env.setNavigator({ onLine: true, canShare: (data) => Array.isArray(data?.files) && data.files.every((f) => f.type === 'application/pdf'), share: async (data) => shared.push(data) });
    const { jpegs } = fresh();
    await mount(urlOf(DAY.query));
    const label = textOf('story-pdf');
    env.downloads.length = 0;
    await click(first('story-pdf'));
    const [capture] = jpegs;
    const file = shared[0]?.files?.[0];
    const content = file ? Buffer.from(await file.arrayBuffer()).toString('latin1') : '';
    const style = descendants(first('story-page') ?? body()).find((n) => n.localName === 'style')?.textContent ?? '';
    t.same(
      [
        label,
        jpegs.length,
        [capture?.inBody, capture?.capture, capture?.node.getAttribute('data-action'), capture?.width],
        [capture?.options?.width, capture?.options?.backgroundColor, typeof capture?.options?.imagePlaceholder, capture?.options?.quality],
        style.includes('[data-capture]:where([data-action="story-page"]) .print\\:hidden { display: none !important; }') &&
          !/\[data-capture\](?!:where\(\[data-action="story-page"\]\))/u.test(style),
      ],
      ['أرسل PDF', 1, [true, true, 'story-page', '632px'], [632, 'rgb(255, 255, 255)', 'string', 0.92], true],
      'D1 الملفّ من نسخة الصفحة (data-capture في المستند بعرض تخطيط 632: عرض التصدير 720 ÷ 1.14 تكبير خطّ كلّ تصدير، المرحلة ٢ «خ»؛ وما يُخفى عند الطباعة يُخفى فيها، وقواعد الصورة على نسخة جذر الصفحة وحده: مراجعة المرحلة ٢ F4)، فاتحةً بورق أبيض كالمطبوع',
    );
    t.same(
      [shared.length, file?.name, file?.type, content.startsWith('%PDF-1.4'), content.includes('/Filter /DCTDecode'), shared[0]?.title, all().filter((n) => n.hasAttribute('data-capture')).length, toasts(), env.downloads.length, textOf('story-pdf'), disabled(first('story-pdf'))],
      [1, 'story-2026-11-18.pdf', 'application/pdf', true, true, 'ما جرى يوم 18/11/2026', 0, [], 0, 'أرسل PDF', false],
      'D1 ثمّ navigator.share بملفّ PDF حقيقيّ باسم اليوم وعنوان التقرير، والنسخة أُزيلت، بلا رسالة ولا تنزيل',
    );
  });

  await step('D2 التنزيل', async () => {
    env.setNavigator({ onLine: true, share: async () => {} });
    fresh();
    await mount(urlOf(MONTH.query));
    env.downloads.length = 0;
    await click(first('story-pdf'));
    t.same(
      [env.downloads.map((d) => d.download), toasts()],
      [['story-2026-11.pdf'], [['success', 'حُفظ الملفّ «story-2026-11.pdf» في التنزيلات على هذا الجهاز: أرسله من هناك إلى من تريد.']]],
      'D2 نافذة مشاركة لا تقبل الملفّات: يُنزَّل الملفّ باسم الشهر ويُقال أين حُفظ',
    );
  });

  await step('D3 الإلغاء والملفّ الجاهز', async () => {
    env.setNavigator({ onLine: true, canShare: () => true, share: async () => { throw Object.assign(new Error('x'), { name: 'AbortError' }); } });
    fresh();
    await mount(urlOf(DAY.query));
    env.downloads.length = 0;
    await click(first('story-pdf'));
    const cancelled = [toasts(), env.downloads.length, byAction('story-pdf-send-ready').length];
    await unmount();

    const shared = [];
    let refuse = 1;
    env.setNavigator({
      onLine: true,
      canShare: () => true,
      share: async (data) => {
        if (refuse > 0) {
          refuse -= 1;
          throw Object.assign(new Error('x'), { name: 'NotAllowedError' });
        }
        shared.push(data);
      },
    });
    const { jpegs } = fresh();
    await mount(urlOf(DAY.query));
    await click(first('story-pdf'));
    const ready = [all().some((n) => n.textContent === READY), textOf('story-pdf-send-ready'), textOf('story-pdf-download-ready'), jpegs.length];
    await click(first('story-pdf-send-ready'));
    const sent = [shared.map((d) => [d.files[0].name, d.title]), jpegs.length, byAction('story-pdf-send-ready').length];

    refuse = 1;
    await click(first('story-pdf'));
    await click(first('story-pdf-download-ready'));
    t.same(
      [cancelled, ready, sent, env.downloads.map((d) => d.download), toasts().at(-1), byAction('story-pdf-download-ready').length],
      [
        [[], 0, 0],
        [true, 'أرسله', 'نزّله', 1],
        [[['story-2026-11-18.pdf', 'ما جرى يوم 18/11/2026']], 1, 0],
        ['story-2026-11-18.pdf'],
        ['success', 'حُفظ الملفّ «story-2026-11-18.pdf» في التنزيلات على هذا الجهاز: أرسله من هناك إلى من تريد.'],
        0,
      ],
      'D3 إغلاق المشاركة ليس فشلاً؛ ورفض المتصفّح بعد التجهيز يُبقي الملفّ جاهزاً: «أرسله» يشاركه بضغطة جديدة بلا تصوير ثانٍ، و«نزّله» ينزّله برسالة',
    );
  });

  await step('D4 الجاهز يزول بتغيّر المعروض', async () => {
    env.setNavigator({ onLine: true, canShare: () => true, share: async () => { throw Object.assign(new Error('x'), { name: 'NotAllowedError' }); } });
    fresh();
    await mount(urlOf(DAY.query));
    await click(first('story-pdf'));
    const ready = byAction('story-pdf-send-ready').length;
    await click(first('story-prev'));
    t.same([ready, byAction('story-pdf-send-ready').length, globalThis.__st.location], [1, 0, '/reports/story?day=2026-11-17'], 'D4 ملفّ يومٍ لا يبقى جاهزاً بعد الانتقال إلى غيره');
  });

  await step('D5 الفشل والانتظار', async () => {
    env.setNavigator({ onLine: true, canShare: () => true, share: async () => {} });
    fresh({ jpeg: () => Promise.reject(new Error('canvas')) });
    await mount(urlOf(DAY.query));
    await click(first('story-pdf'));
    t.same(
      [toasts(), all().filter((n) => n.hasAttribute('data-capture')).length, disabled(first('story-pdf')), textOf('story-pdf')],
      [[['danger', 'تعذّر تجهيز ملفّ PDF على هذا الجهاز. اطبع التقرير واختر «حفظ بصيغة PDF» بدلاً من ذلك.']], 0, false, 'أرسل PDF'],
      'D5 تعذّر التصوير: رسالة بطريق الطباعة، والنسخة أُزيلت، والزرّ يعود',
    );
    await unmount();
    const shared = [];
    env.setNavigator({ onLine: true, canShare: () => true, share: async (data) => shared.push(data) });
    const held = deferred();
    fresh({ jpeg: () => held.promise });
    await mount(urlOf(DAY.query));
    await click(first('story-pdf'));
    const busy = [textOf('story-pdf'), disabled(first('story-pdf')), first('story-pdf')?.getAttribute('aria-busy')];
    held.resolve(JPEG);
    await settle();
    t.same([busy, shared.length, textOf('story-pdf')], [['جارٍ تجهيز الملفّ…', true, 'true'], 1, 'أرسل PDF'], 'D5 أثناء التجهيز: الزرّ مشغول بـ«جارٍ تجهيز الملفّ…»');
  });
  await step('D6 الأطول من 100 صفحة', async () => {
    // ورقةٌ أطول من 100 صفحة (مراجعة المرحلة ٢ X1): تُرفض قبل أيّ رسم، والرسالة تسمّي التقرير وتقول السبب وبديله (الطباعة)، لا «تعذّر على هذا الجهاز».
    // 200,000 نقطة بعرض تخطيط 632: فوق حدّ نقاط اللوحة (قطع)، ونحو 217 صفحة A4.
    const tall = 200000;
    const shared = [];
    env.setNavigator({ onLine: true, canShare: () => true, share: async (data) => shared.push(data) });
    const { jpegs } = fresh();
    const measured = (node) => node.hasAttribute('data-capture');
    Element.prototype.getBoundingClientRect = function measure() {
      return measured(this) ? { top: 0, bottom: tall, left: 0, right: 632, width: 632, height: tall } : { top: 0, bottom: 0, left: 0, right: 0, width: 0, height: 0 };
    };
    Object.defineProperty(Element.prototype, 'clientHeight', { get() { return measured(this) ? tall : 0; }, configurable: true });
    try {
      await mount(urlOf(DAY.query));
      await click(first('story-pdf'));
    } finally {
      Element.prototype.getBoundingClientRect = () => ({ top: 0, bottom: 0, left: 0, right: 0, width: 0, height: 0 });
      delete Element.prototype.clientHeight;
    }
    t.same(
      [toasts(), jpegs.length, shared.length, all().filter((n) => n.hasAttribute('data-capture')).length, disabled(first('story-pdf')), textOf('story-pdf')],
      [[['danger', '«ما جرى يوم 18/11/2026» أطول من 100 صفحة في ملفّ PDF: اطبعه واختر «حفظ بصيغة PDF» بدلاً من ذلك.']], 0, 0, 0, false, 'أرسل PDF'],
      'D6 ورقةٌ أطول من 100 صفحة تُرفض بلا رسم، والرسالة تسمّي التقرير وتقول السبب وبديله، والنسخة أُزيلت، والزرّ يعود (مراجعة المرحلة ٢ X1)',
    );
    await unmount();
  });

  // ── H: «التقارير» ────────────────────────────────────────────────────────────────────────────────────────────────
  await step('H1 بطاقة المدخل', async () => {
    const { rpcLog } = fresh();
    await mount('/reports', { hub: true });
    const card = first('reports-story-card');
    const shown = [card?.getAttribute('href'), descendants(card ?? body()).filter((n) => n.localName === 'span').map((n) => n.textContent)[0]];
    await click(card);
    await settle();
    t.same(
      [shown, globalThis.__st.location, byAction('story-page').length, rpcLog.includes(key('halls_history', { p_month: null })), first('back')?.getAttribute('href')],
      [['/reports/story', 'التقرير المكتوب'], '/reports/story', 1, true, '/reports'],
      'H1 «التقرير المكتوب» في «التقارير» يفتح الصفحة (حزمة كسولة) بيوم الخادم، والرجوع إلى «التقارير»',
    );
    await unmount();
    fresh();
    await mount('/reports/nope', { hub: true });
    t.ok(all().some((n) => n.textContent === 'هذه الصفحة غير موجودة في التقارير.'), 'H1 مسار مجهول تحت /reports: جملة لا صفحة فارغة');
  });
}

// ─── الطفرات ─────────────────────────────────────────────────────────────────────────────────────────────────────────

const MUTANTS = [
  { id: 'P1', from: 'if (day !== null && isDay(day)) return', to: 'if (day !== null) return', why: 'يومٌ فاسد يُقرأ' },
  { id: 'P2', from: String.raw`/^\d{4}-(?:0[1-9]|1[0-2])$/u`, to: String.raw`/^\d{4}-\d{1,2}$/u`, why: 'شهرٌ فاسد يُقرأ' },
  { id: 'P3', from: "search.get('mode') === 'month' ? 'month' : 'day'", to: "'day'", why: '?mode=month يوماً' },
  { id: 'P4', from: '{ month: query.anchor.slice(0, 7) }', to: '{ month: query.anchor }', why: 'الشهر الصريح بيومه في العنوان' },
  { id: 'P5', from: "{ day: query.anchor }", to: "{ day: query.anchor, mode: 'day' }", why: 'عنوان اليوم بزيادة' },
  { id: 'P6', from: ': facts.from.slice(0, 7)}.pdf', to: ': facts.from}.pdf', why: 'ملفّ الشهر بيومه' },
  { id: 'P7', from: 'return next > today ? null : { mode, anchor: next };', to: 'return next >= today ? null : { mode, anchor: next };', why: 'يوم الخادم لا يُبلغ بالتالي' },
  { id: 'P8', from: 'return next > monthOf(today) ? null', to: 'return next >= monthOf(today) ? null', why: 'شهر الخادم لا يُبلغ بالتالي' },
  { id: 'P9', from: '{anchor !== null ? (', to: '{true ? (', why: '«اليوم» مع المتابعة' },
  { id: 'P10', from: 'onClick={() => go({ mode, anchor: null })} data-action="story-current"', to: 'onClick={() => go({ mode, anchor })} data-action="story-current"', why: '«اليوم» يبقى على التاريخ' },
  { id: 'P11', from: 'if (anchor === null) go({ mode: to, anchor: null });', to: 'if (anchor === null) go({ mode: to, anchor: today });', why: 'المتابع يصير صريحاً' },
  { id: 'P12', from: "else if (to === 'month') go({ mode: to, anchor: `${monthOf(anchor)}-01` });", to: "else if (to === 'month') go({ mode: to, anchor: null });", why: 'شهر اليوم الصريح يصير متابعاً' },
  { id: 'P13', from: 'const last = monthDays(monthOf(anchor)).at(-1) ?? anchor;', to: 'const last = anchor;', why: 'من الشهر إلى أوّل يومه' },
  { id: 'P31', from: 'anchor: today !== null && last > today ? today : last', to: 'anchor: last', why: 'من الشهر الجاري إلى يومٍ لم يأتِ' },
  { id: 'P14', from: 'disabled={prev === null || state.loading}', to: 'disabled={prev === null}', why: 'السابق أثناء القراءة' },
  { id: 'P15', from: 'disabled={next === null || state.loading}', to: 'disabled={next === null}', why: 'التالي أثناء القراءة' },
  { id: 'P16', from: '  document.title = title;\n', to: '', why: 'الطباعة بعنوان الصفحة' },
  { id: 'P17', from: "window.addEventListener('afterprint', restore);", to: '', why: 'العنوان لا يعود' },
  { id: 'P18', from: 'window.print();', to: 'setTimeout(() => window.print(), 0);', why: 'الطباعة بعد انتظار' },
  { id: 'P19', from: "{ light: true, background: 'rgb(255, 255, 255)' }", to: "{ light: false, background: 'rgb(255, 255, 255)' }", why: 'الملفّ بسمة الصفحة' },
  { id: 'P20', from: "setReady(outcome === 'blocked' ? { result: from, file, title: fileTitle } : null);", to: 'setReady(null);', why: 'المرفوض بلا ملفّ جاهز' },
  { id: 'P21', from: "if (outcome === 'downloaded') downloaded(file);", to: '', why: 'التنزيل بلا رسالة' },
  { id: 'P22', from: 'if (ready !== null && ready.result !== result) setReady(null);', to: '', why: 'الجاهز يبقى لغير المعروض' },
  { id: 'P23', from: '} catch (error) {\n      setMaking(false);\n', to: '} catch (error) {\n', why: 'الزرّ مشغول بعد الفشل' },
  { id: 'P24', from: "toast({\n        tone: 'danger',\n        title: long", to: "void ({\n        tone: 'danger',\n        title: long", why: 'الفشل بلا رسالة' },
  { id: 'P31', from: 'const long = error instanceof Error && error.message === PDF_TOO_LONG;', to: 'const long = false;', why: 'الأطول من 100 صفحة «تعذّر على هذا الجهاز»' },
  { id: 'P32', from: "'[data-capture]:where([data-action=\"story-page\"]) .print", to: "'[data-capture] .print", why: 'قاعدة الصورة على كلّ نسخة (ورقة جدولٍ في الصفحة بحشوتها)' },
  { id: 'P25', from: 'disabled={story === null} onClick={() => printAs(title)}', to: 'disabled={false} onClick={() => printAs(title)}', why: 'الطباعة قبل التقرير' },
  { id: 'P26', from: 'const meta = result ?? kept;', to: 'const meta = result;', why: 'يوم الخادم يضيع أثناء القراءة' },
  { id: 'P27', from: "meta.kind === 'story' ? meta.facts.today : meta.today", to: "meta.kind === 'story' ? meta.facts.today : null", why: 'المستقبل بلا يوم الخادم' },
  { id: 'P28', from: 'downloadFile(ready.file);', to: '', why: '«نزّله» لا ينزّل' },
  { id: 'P29', from: 'onClick={() => void deliver(ready.file, ready.title, ready.result)}', to: 'onClick={() => void sendPdf()}', why: '«أرسله» يصوّر من جديد' },
  { id: 'P30', from: 'const here = storySearch({ mode, anchor }).toString();', to: "const here = '';", why: 'الورقة القديمة أثناء القراءة' },
  { id: 'P33', from: 'withReturns(buildStory(result.facts, eggsPhrase), result.facts, result.returns)', to: 'buildStory(result.facts, eggsPhrase)', why: 'المرتجع لا يُقال (0046)' },
];

export default async function (t) {
  const restoreDom = installDom();
  const saved = {
    navigator: Object.getOwnPropertyDescriptor(globalThis, 'navigator'),
    clone: Object.getOwnPropertyDescriptor(Element.prototype, 'cloneNode'),
    textClone: Object.getOwnPropertyDescriptor(Text.prototype, 'cloneNode'),
    commentClone: Object.getOwnPropertyDescriptor(Comment.prototype, 'cloneNode'),
    rect: Object.getOwnPropertyDescriptor(Element.prototype, 'getBoundingClientRect'),
    click: Object.getOwnPropertyDescriptor(Element.prototype, 'click'),
    createUrl: URL.createObjectURL,
    revokeUrl: URL.revokeObjectURL,
  };
  // ما لا يحمله dom.mjs ويحتاجه تصوير الورقة: نسخ العقد، وقياسها (بلا تخطيط: صفر)، والنقر على رابط التنزيل (يُسجَّل)، والطباعة (تُسجَّل بعنوانها).
  const cloneOf = function cloneNode(deep) {
    if (this.nodeType === 3) return this.ownerDocument.createTextNode(this.nodeValue);
    if (this.nodeType === 8) return this.ownerDocument.createComment(this.nodeValue);
    const copy = this.ownerDocument.createElement(this.localName);
    for (const [name, value] of this._attrs) copy._attrs.set(name, value);
    if (deep) for (const child of this.childNodes) copy.appendChild(child.cloneNode(true));
    return copy;
  };
  Element.prototype.cloneNode = cloneOf;
  Text.prototype.cloneNode = cloneOf;
  Comment.prototype.cloneNode = cloneOf;
  Element.prototype.getBoundingClientRect = () => ({ top: 0, bottom: 0, left: 0, right: 0, width: 0, height: 0 });
  const env = {
    printed: [],
    downloads: [],
    setNavigator: (value) => Object.defineProperty(globalThis, 'navigator', { value, configurable: true, writable: true }),
  };
  Element.prototype.click = function recordClick() {
    env.downloads.push({ tag: this.localName, download: this.download, href: this.href });
  };
  URL.createObjectURL = () => 'blob:story';
  URL.revokeObjectURL = () => {};
  globalThis.window.print = () => env.printed.push(globalThis.document.title);
  globalThis.window.getComputedStyle = () => ({ getPropertyValue: (name) => (name === '--surface' ? ' 8 13 23 ' : '') });
  globalThis.document.title = 'نظام الدواجن';
  try {
    // ── S: التوصيل ─────────────────────────────────────────────────────────────────────────────────────────────────
    {
      const app = readFileSync(path.join(ROOT, 'src', 'App.tsx'), 'utf8');
      const reports = readFileSync(path.join(ROOT, 'src', 'pages', 'reports', 'ReportsPage.tsx'), 'utf8');
      const vite = readFileSync(path.join(ROOT, 'vite.config.ts'), 'utf8');
      const pwa = await import(pathToFileURL(path.join(ROOT, 'scripts', 'guards', 'pwa-guard.mjs')).href);
      t.same(
        [
          app.includes('<Route path="/reports/*" element={<ReportsPage />} />'),
          reports.includes("const StoryPage = page(() => import('./story/StoryPage'));"),
          reports.includes('<Route path="story" element={<StoryPage />} />'),
          vite.includes("'**/StoryPage-*.{js,css}'"),
          pwa.EXCLUDED_BY_NAME.some((entry) => entry.name === 'StoryPage' && entry.pattern.test('assets/StoryPage-Ab12_x-Y.js') && entry.pattern.test('assets/StoryPage-Ab12_x-Y.css')),
          pwa.NOT_PRECACHED.some((pattern) => pattern.test('assets/StoryPage-Ab12_x-Y.js')),
          pwa.NOT_PRECACHED.some((pattern) => pattern.test('assets/StoryPageX-Ab12_x-Y.js')),
        ],
        [true, true, true, false, false, false, false],
        'S «التقرير المكتوب» /reports/story داخل /reports/* بحزمة كسولة، وفي التثبيت المسبق (المرحلة ٣، كلمة المالك 2026-12-05: كلّ الصفحات تنفتح بلا نت): لا globIgnores لها ولا استثناء بالاسم في pwa-guard',
      );
    }
    await suite(await bundle(), t, env);
    let caught = 0;
    for (const mutant of MUTANTS) {
      let m;
      try {
        m = await bundle(mutant);
      } catch (error) {
        t.ok(false, `${mutant.id} لا تنطبق: ${error.message}`);
        continue;
      }
      const probe = createHarness();
      try {
        await suite(m, probe.t, env);
      } catch {
        probe.t.ok(false, 'crashed');
      }
      const hit = probe.result().failures.length > 0;
      if (hit) caught += 1;
      t.ok(hit, `${mutant.id} (${mutant.why}) يمسكها الفحص`);
    }
    console.log(`  story-screens: ${caught} of ${MUTANTS.length} mutants caught`);
  } finally {
    delete globalThis.__st;
    restoreDom();
    if (saved.navigator) Object.defineProperty(globalThis, 'navigator', saved.navigator);
    else delete globalThis.navigator;
    for (const [proto, name, descriptor] of [
      [Element.prototype, 'cloneNode', saved.clone],
      [Text.prototype, 'cloneNode', saved.textClone],
      [Comment.prototype, 'cloneNode', saved.commentClone],
      [Element.prototype, 'getBoundingClientRect', saved.rect],
      [Element.prototype, 'click', saved.click],
    ]) {
      if (descriptor) Object.defineProperty(proto, name, descriptor);
      else delete proto[name];
    }
    URL.createObjectURL = saved.createUrl;
    URL.revokeObjectURL = saved.revokeUrl;
  }
}
