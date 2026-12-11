// «التقرير المكتوب» (ق في المرحلة ٢؛ كلمة المالك «ملف تقرير يسولف كل شيء» وجوابه «تقرير واحد لليوم أو الشهر»): المنطق الصافي قبل الصفحة.
// B البنّاء (src/domain/story.ts) على حقائق مكتوبة هنا: العدد بصيغه (1 و2 والعشرات والمئات والآلاف)، والمعدود بعد الجرّ، والسالب كلمةً، والغائب
//   «تعذّرت قراءة …» لا صفراً (ويومٌ بلا جولة لا «لم يهلك»)، والفارغ جملةً أو بلا قسم (المنشأة بلا فوج قطّ)، واليوم والشهر بزمنهما (الآن، في آخر
//   اليوم، اليوم، في آخر الشهر)، وترتيب الأقسام.
// F المختار (src/pages/reports/story/facts.ts) على أجوبة القرّاء بالمحلّلات الحقيقية (repo محزوماً): الجواب لشهر غير شهر المدّة، والنوع بفوج قائم، وصفّ
//   اليوم وسطر الشهر (الجولات والمنتظرة مجموع الأيّام، والأفواج أكبرها)، والعلف والبيض «لم يُسجَّل»، والأوراق (هلاكات كلّ قاعة والقاعة بفوجين سطر واحد،
//   والغاز والكاز والتسويق المسجَّل وحده، والرصيد آخر المدّة)، وترتيب القاعات كجدول الحقل، والمخزن بحالة الخادم، وأكثر الموادّ بيعاً، وحركة الصناديق
//   بلا التحويل والبداية، والصناديق المؤرشفة بصفر؛ ثمّ الجمل من الطرفين معاً.
// X أجوبة القاعدة الحقيقية (fixtures/story-0043.json، يكتبها supabase/tests/story.test) تُعاد في load.ts نفسه ثمّ المحلّلات والمختار والبنّاء: الجمل
//   التي تثبتها القاعدة، والمدّة ويوم الخادم والعنوان، والنداءات بمعاملاتها بالضبط.
// L load.ts على تلك الأجوبة مبدَّلةً: المستقبل بلا قراءة، و«اليوم» يُرسَل null، ويوم الخادم من أيّ قارئ في الجولة الأولى، وكلّ قراءة تعذّرت وحدها جملتُها
//   والباقي كما هو، والتعذّر كلّه يُرمى (والترتيب وحده لا يكفي)، والأوراق (قائمة مقصوصة أو ورقة أو بلا دورات) وأربعاً أربعاً، ودورة قبل المدّة.
// M طفرات في الملفّات الثلاثة ومحلّلَي الرصيد اليوميّ وعدد التقرير (esbuild يحزمها بنصّ مبدَّل يوجد مرّة واحدة بالضبط): كلّ طفرة يمسكها هذا الفحص
//   نفسه.
// 0043 (B3 وB7 وB8 وB9 وF8–F11 وL13–L15): النافدة ما دخلت (entered)، والشراء عدداً يوماً وشهراً من story_counts (بسعر وبلا سعر، وما أُكمل سعره من قبل
//   بفرقه لمن يراه) ومبلغه في الشهر من خلاصته، و«لم يُنتج المعمل» لمن له معمل، والتحويل بين الصناديق بمبالغه وما بعد حدّ القراءة عدداً ومجموعاً، وأكثرها
//   بالكمية بين موادّ الوحدة الواحدة، والغاز والكاز المسجَّلان صفراً «صفراً».
// وخادمٌ قبل 0043 (B7b وF6 وF7b وL16 وP0): story_counts غائبة (PGRST202 أو 42883 بالمصنّف الحقيقيّ) فالمخزن يقول ما كان يقوله قبلها من خلاصة الشهر
//   (46bf9ad) لا «تعذّرت»، وكلّ علّة غيرها «تعذّرت»؛ والجزء من المرّات «واحدة» و«اثنتان» كلمةً.
// 0046 (عقد docs/plans/0046/screens-0046.md «ب» 3، src/pages/reports/story/returns.ts): R مرتجع المدّة من مجاميع sales_overview (عيّنة 0046 الحقيقية،
//   وقبلها null، وبلا مرتجع مرحَّل أو بلا مال null)، وجملته بصيغ العدد وما رُدّ منه نقداً والصافي بعده (والصفر والسالب كلمةً)، وموضعها في قسم المبيعات
//   بعد جملة الفواتير وباقيها وقبل أكثر الموادّ بيعاً، والتقرير بلا مرتجع كما هو؛ F12 «أكثر ما بيع» بالصافي (ما رجع كلّه خارجها)؛ L17 load.ts يعطي
//   المرتجع من جواب المبيعات نفسه والحقائق كما هي. والملفّ يُشغَّل على الالتزام قبل returns.ts (بدائل لا تقول شيئاً، فتفشل خطوات R وحدها).
import { build } from 'esbuild';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHarness } from './harness.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const fixture = (name) => JSON.parse(readFileSync(path.join(ROOT, 'scripts', 'tests', 'fixtures', name), 'utf8'));
const REAL = path.join(ROOT, 'scripts', 'tests', 'fixtures', 'story-0043.json');
const RETURNS = path.join(ROOT, 'src', 'pages', 'reports', 'story', 'returns.ts');
const clone = (value) => JSON.parse(JSON.stringify(value));

const ERRORS = JSON.stringify(path.join(ROOT, 'src', 'lib', 'errors.ts'));
const STUBS = {
  session: 'export const useSession = () => ({ status: "loading" }); export const sessionStore = { get: () => ({ status: "loading" }) };',
  Toast: 'export const toast = () => {}; export function Toaster() { return null; }',
};
// النداء يُعاد من globalThis.__story (X وL) وإلّا فلا نداء.
const CORE = `import { RejectedError, ZeroRowsError } from ${ERRORS};
export const call = async (fn, args) => {
  const replay = globalThis.__story?.replay;
  if (!replay) throw new Error('story: no calls outside a replay');
  return replay(fn, args);
};
export const send = async () => { throw new Error('story: no direct table access'); };
export const classifyPostgrest = (error) => new RejectedError(error.code ?? 'x', error.hint ?? null);
export const explained = async (error) => error;
export const updatedRows = () => { throw new ZeroRowsError(); };
export const authed = async () => ({ userId: null, db: null });
export const unknownConstraint = () => '';`;

const stubs = {
  name: 'story-stubs',
  setup(b) {
    b.onResolve({ filter: /\/lib\/session$|\/Toast$/ }, (args) => ({ path: args.path.split('/').at(-1), namespace: 'story-stub' }));
    b.onLoad({ filter: /.*/, namespace: 'story-stub' }, (args) => ({ contents: STUBS[args.path], resolveDir: ROOT, loader: 'js' }));
    b.onResolve({ filter: /^\.\/core$/ }, (args) => (args.importer.replace(/\\/g, '/').includes('src/lib/repo/') ? { path: 'core', namespace: 'story-core' } : undefined));
    b.onLoad({ filter: /.*/, namespace: 'story-core' }, () => ({ contents: CORE, resolveDir: ROOT, loader: 'js' }));
  },
};

/**
 * الملفّات الأربعة ومحلّلا الرصيد اليوميّ وعدد التقرير (0043) كما هي، أو بطفرة: نصٌّ يوجد في ملفّه مرّة واحدة بالضبط يُبدَّل (وإلّا فالطفرة لا تطفر شيئاً
 * ويفشل الفحص). والاسم وحده يميّز الملفّ، فلا يتكرّر اسمٌ بين الستّة. وطفرةٌ في ملفٍّ لم يدخل الحزمة (returns.ts قبل 0046) لا تنطبق (seen).
 */
const mutantPlugin = (mutant) => {
  // esbuild يرفض مفتاحاً غير name وsetup على الإضافة، فالعلم خارجها.
  const state = { seen: false };
  const plugin = {
    name: 'mutant',
    setup(b) {
      b.onLoad({ filter: /[\\/]src[\\/](domain[\\/]story|pages[\\/]reports[\\/]story[\\/](facts|load|returns)|lib[\\/]repo[\\/](dayBalance|storyCounts))\.ts$/ }, (args) => {
        const source = readFileSync(args.path, 'utf8');
        if (path.basename(args.path) !== mutant.file) return { contents: source, loader: 'ts' };
        const parts = source.split(mutant.from);
        if (parts.length !== 2) throw new Error(`${mutant.id}: the text is in ${mutant.file} ${parts.length - 1} times`);
        state.seen = true;
        return { contents: parts.join(mutant.to), loader: 'ts' };
      });
    },
  };
  return { plugin, state };
};

/** الحزمة بطفرتها، أو رمي حين لم يدخلها ملفّ الطفرة. */
async function mutated(contents, mutant) {
  if (!mutant) return load(contents, [stubs]);
  const { plugin, state } = mutantPlugin(mutant);
  const bundled = await load(contents, [stubs, plugin]);
  if (!state.seen) throw new Error(`${mutant.id}: ${mutant.file} is not in the bundle`);
  return bundled;
}

async function load(contents, plugins) {
  const result = await build({
    stdin: { contents, resolveDir: ROOT, loader: 'tsx' },
    bundle: true,
    write: false,
    format: 'esm',
    platform: 'node',
    // نسخة ESM من الحزم (lucide-react وsupabase) لا CJS: تُهزّ أشجارها فتصغر الحزمة من 2.7 م.ب إلى 1.4 ويُستورد كلٌّ من 217 طفرة في ثلث الزمن، والشفرة
    // المفحوصة كما هي (CI: lint-build تجاوز 15 دقيقة على 13a60c1).
    mainFields: ['module', 'main'],
    target: 'node20',
    jsx: 'automatic',
    logLevel: 'silent',
    loader: { '.css': 'empty' },
    define: { 'process.env.NODE_ENV': '"production"', 'import.meta.env.DEV': 'false', __APP_VERSION__: '"test"' },
    plugins,
  });
  return import(`data:text/javascript;base64,${Buffer.from(result.outputFiles[0].text).toString('base64')}`);
}

const logic = (mutant = null) =>
  mutated(
    [
      "export { buildStory, storyTitle } from './src/domain/story.ts';",
      "export { storyFacts, placeOrder, TOP_ITEMS } from './src/pages/reports/story/facts.ts';",
      "export { loadStory, coversPeriod } from './src/pages/reports/story/load.ts';",
      "export { eggsPhrase } from './src/pages/farm/eggsText.tsx';",
      // ما يرميه core (المصنّف) كما يرميه، للنداءات المعادة (L16)؛ والملفّ نفسه الذي يستورده بديل core فالصنف واحد.
      "export { NetworkError, RejectedError } from './src/lib/errors.ts';",
      // مرتجع المدّة (0046)؛ وعلى الالتزام قبله بدائل لا تقول شيئاً، فتفشل خطوات R (وL17) وحدها لا الحزمة كلّها.
      existsSync(RETURNS)
        ? "export { storyReturns, returnsSentence, withReturns } from './src/pages/reports/story/returns.ts';"
        : 'export const storyReturns = () => null; export const returnsSentence = () => null; export const withReturns = (story) => story;',
    ].join('\n'),
    mutant,
  );

/** المصنّف الحقيقيّ (core.ts بلا بديل) مع storyCountsMissing: الدالّة الغائبة كما يرجعها PostgREST فعلاً (كفحص register-receipt P5). */
async function classifierBundle() {
  const result = await build({
    stdin: { contents: "export { classifyPostgrest } from './src/lib/repo/core.ts'; export { storyCountsMissing } from './src/lib/repo/storyCounts.ts';", resolveDir: ROOT, loader: 'ts' },
    bundle: true,
    write: false,
    format: 'esm',
    platform: 'node',
    target: 'node20',
    logLevel: 'silent',
    define: { 'import.meta.env.DEV': 'false', __APP_VERSION__: '"test"' },
  });
  return import(`data:text/javascript;base64,${Buffer.from(result.outputFiles[0].text).toString('base64')}`);
}

/** محلّلا الرصيد اليوميّ وعدد التقرير: يحزمهما المختار (load.ts) والمحلّلات معاً، فطفرتهما في الحزمتين. */
const PARSER_FILES = ['dayBalance.ts', 'storyCounts.ts'];

/** المحلّلات الحقيقية، أو بطفرة في أحد PARSER_FILES. */
const parsers = (mutant = null) =>
  mutated(
    [
      "export { parseHallsHistory, parseFlockCycles } from './src/lib/repo/hallReports.ts';",
      "export { parseHallSheet } from './src/lib/repo/hallSheet.ts';",
      "export { parseDayBalanceSections } from './src/lib/repo/dayBalance.ts';",
      "export { parseOverview } from './src/lib/repo/flocks.ts';",
      "export { parseMoneyMoves, parseMonthSummary } from './src/lib/repo/money.ts';",
      "export { parseCashBalances } from './src/lib/repo/cash.ts';",
      "export { parseAccountsSummary } from './src/lib/repo/parties.ts';",
      "export { parseSalesOverview, parseSalesReport } from './src/lib/repo/purchases.ts';",
      "export { parseBirdSalesSection } from './src/lib/repo/birdSales.ts';",
      "export { parseStoryCounts } from './src/lib/repo/storyCounts.ts';",
    ].join('\n'),
    mutant,
  );

// ─── B: حقائق مكتوبة هنا ──────────────────────────────────────────────────────────────────────────────────────────

const TODAY = '2026-12-07';
const read = (value) => ({ ok: true, value });
const FAIL = { ok: false };
const ev = (over = {}) => ({ placed: [], closed: [], vaccines: [], weights: [], soldKg: 0n, ...over });
const sh = (over = {}) => read({ deadByHall: [], gas: null, kerosene: null, eggsOut: null, balances: [], liveHalls: 1, ...over });
const kind = (over = {}) => ({
  kind: 'broiler',
  flocks: 1,
  placed: 0,
  opened: 0,
  closed: 0,
  liveEnd: 1000,
  dead: 0,
  culled: 0,
  rounds: 1,
  roundsExpected: 1,
  feedKg: null,
  feedUnweighed: 0,
  sold: 0,
  countDiff: 0,
  eggsTotal: null,
  eggsBroken: null,
  hdep: null,
  events: ev(),
  sheets: sh(),
  ...over,
});
const layer = (over = {}) => kind({ kind: 'layer', ...over });
const NO_SALES = { items: { count: 0, voided: 0, money: { revenue: 0n, cash: 0n, credit: 0n, open: 0n } }, birds: { count: 0, voided: 0, birds: 0, netKg: 0n, money: { revenue: 0n, paidNow: 0n, credit: 0n } } };
const NO_MONTH = read({ purchases: { total: 0n, cash: 0n, credit: 0n }, feedIssues: null });
/** story_counts بلا شراء ولا معمل (0043). */
const NO_COUNTS = { purchases: { count: 0, priced: 0, unpriced: 0, later: { count: 0, diff: 0n } }, mill: null };
const NO_TRANSFERS = { lines: [], rest: null };
const facts = (over = {}) => ({
  mode: 'day',
  from: TODAY,
  to: TODAY,
  today: TODAY,
  monthLabel: 'كانون الأول 2026',
  halls: read({ any: true, kinds: [kind()], places: [] }),
  store: { stock: read({ out: [], low: [] }), counts: read(NO_COUNTS), month: null },
  sales: read(NO_SALES),
  top: read([]),
  topQty: read([]),
  money: {
    flow: read({ inflow: 0n, outflow: 0n, excluded: false }),
    transfers: read(NO_TRANSFERS),
    boxes: read({ total: 0n, boxes: [] }),
    owed: read({ receivable: 0n, payable: 0n }),
  },
  ...over,
});
/** الشهر الجاري (حتى يوم الخادم)، والشهر الماضي كلّه، واليوم الماضي. */
const THIS_MONTH = { mode: 'month', from: '2026-12-01', to: TODAY, store: { stock: read({ out: [], low: [] }), counts: read(NO_COUNTS), month: NO_MONTH } };
const PAST_MONTH = { mode: 'month', from: '2026-11-01', to: '2026-11-30', monthLabel: 'تشرين الثاني 2026', store: { stock: read({ out: [], low: [] }), counts: read(NO_COUNTS), month: NO_MONTH } };
const PAST_DAY = { from: '2026-12-05', to: '2026-12-05' };
const kinds = (...list) => ({ halls: read({ any: true, kinds: list, places: [] }) });
const A = (hall, value, site = 'حقل ألف') => ({ hall, site, value });
const box = (name, closing) => ({ name, closing });

function builderSuite(m, t) {
  const story = (f) => m.buildStory(f, m.eggsPhrase);
  const sec = (f, key) => story(f).sections.find((section) => section.key === key)?.sentences ?? null;
  const first = (f, key) => sec(f, key)?.[0] ?? null;

  // B0 التقرير الافتراضيّ كلّه: يوم جارٍ لم يجرِ فيه شيء.
  const base = story(facts());
  t.same(
    [base.title, base.sections.map((s) => [s.key, s.title, s.sentences])],
    [
      'ما جرى يوم 07/12/2026',
      [
        ['broiler', 'قاعات اللحم', ['في القاعات الآن 1,000 طير في قاعة واحدة.', 'ولم يهلك أيّ طير في الجولات المسجّلة.', 'ولم يُرسَل إلى القاعات علف.']],
        ['store', 'المخزن', ['لم تُسجَّل مشتريات في هذا اليوم.', 'ولم تكن الآن مادّة نافدة أو قليلة.']],
        ['sales', 'المبيعات', ['لم تُسجَّل مبيعات في هذا اليوم.']],
        ['money', 'المال', ['لم يدخل الصناديق مال ولم يخرج منها في هذا اليوم.', 'ولا صناديق مسجّلة.', 'ولم يكن لنا دين عند أحد ولا علينا لأحد الآن.']],
      ],
    ],
    'B0 يومٌ جارٍ بلا حدث: كلّ قسم بجملته، والعنوان بيوم المدّة',
  );
  t.same([m.storyTitle('day', '2026-11-05', 'x'), m.storyTitle('month', '2026-11-01', 'تشرين الثاني 2026')], ['ما جرى يوم 05/11/2026', 'ما جرى في تشرين الثاني 2026'], 'B0 العنوان: «يوم» بالتاريخ و«في» باسم الشهر');

  // B1 العدد بصيغه: الواحد والاثنان كلمة (والاثنان بعد «في» مجروراً، ومثنّى الطير «طائران»: «طيران» تُقرأ «الطيران»)، و3–10 جمع، و11–99 مفرد
  // منصوب، والمئات مفرد بباقيها.
  const live = (liveEnd, liveHalls) => first(facts(kinds(kind({ liveEnd, flocks: liveHalls, sheets: sh({ liveHalls }) }))), 'broiler');
  t.same(
    [[1, 1], [2, 2], [5, 3], [10, 10], [11, 11], [35, 12], [100, 100], [102, 1], [103, 1], [111, 1], [1000, 1], [12500, 2]].map(([n, h]) => live(n, h)),
    [
      'في القاعات الآن طير واحد في قاعة واحدة.',
      'في القاعات الآن طائران في قاعتين.',
      'في القاعات الآن 5 طيور في 3 قاعات.',
      'في القاعات الآن 10 طيور في 10 قاعات.',
      'في القاعات الآن 11 طيراً في 11 قاعة.',
      'في القاعات الآن 35 طيراً في 12 قاعة.',
      'في القاعات الآن 100 طير في 100 قاعة.',
      'في القاعات الآن 102 طير في قاعة واحدة.',
      'في القاعات الآن 103 طيور في قاعة واحدة.',
      'في القاعات الآن 111 طيراً في قاعة واحدة.',
      'في القاعات الآن 1,000 طير في قاعة واحدة.',
      'في القاعات الآن 12,500 طير في قاعتين.',
    ],
    'B1 الحيّ والقاعات بصيغة كلّ عدد: 1 و2 (بعد «في» قاعتين) و5 و10 و11 و35 و100 و102 و103 و111 و1,000 و12,500',
  );
  t.same(
    [live(0, 1), first(facts({ ...PAST_DAY, ...kinds(kind({ liveEnd: 2, flocks: 2, sheets: sh({ liveHalls: 2 }) })) }), 'broiler'), first(facts({ ...PAST_DAY, ...kinds(kind({ liveEnd: 0 })) }), 'broiler')],
    ['لا طير حيّ في القاعات الآن.', 'كان في القاعات في آخر اليوم طائران في قاعتين.', 'لم يبقَ في القاعات طير حيّ في آخر اليوم.'],
    'B1 الصفر جملةٌ لا «0 طير»، واليوم الماضي «في آخر اليوم»',
  );
  // عدد القاعات من الأوراق (قاعات بطير حيّ آخر اليوم) لا من الأفواج: قاعة أُغلقت دورتها في اليوم أو بيع كلّ طيرها لا تُعدّ، وبلا أوراق (أو بلا قاعة
  // حيّة فيها) تُقال الطيور وحدها (مراجعة ق).
  const where = (over, extra = {}) => first(facts({ ...extra, ...kinds(kind({ liveEnd: 590, flocks: 2, ...over })) }), 'broiler');
  t.same(
    [where({ sheets: sh({ liveHalls: 1 }) }), where({ sheets: sh({ liveHalls: 1 }) }, PAST_DAY), where({ sheets: FAIL }), where({ sheets: FAIL }, PAST_DAY), where({ sheets: sh({ liveHalls: 0 }) })],
    [
      'في القاعات الآن 590 طيراً في قاعة واحدة.',
      'كان في القاعات في آخر اليوم 590 طيراً في قاعة واحدة.',
      'في القاعات الآن 590 طيراً.',
      'كان في القاعات في آخر اليوم 590 طيراً.',
      'في القاعات الآن 590 طيراً.',
    ],
    'B1 قاعتان بفوج وقاعة واحدة بطير حيّ: «في قاعة واحدة»؛ والأوراق تعذّرت، أو بلا قاعة حيّة فيها: الطيور بلا عدد قاعات',
  );

  // B2 الهلاكات: بلا جولة غير معروفة (لا «لم يهلك»)، وبلا جولة منتظرة لا جملة، والقاعات من الأوراق، والتعادل، والأسماء المكرّرة، والجولات الناقصة.
  const deaths = (over, extra = {}) => sec(facts({ ...extra, ...kinds(kind(over)) }), 'broiler').filter((s) => /هلك|نفق|جولة|جولات|جولتان|جولتين/u.test(s) && !s.startsWith('في القاعات') && !s.startsWith('وفي'));
  t.same(deaths({ rounds: 0, roundsExpected: 2 }), ['ولم تُسجَّل جولة في أيّ قاعة في هذا اليوم، فالهلاكات غير معروفة.'], 'B2 يومٌ بلا جولة: الهلاكات غير معروفة، لا «لم يهلك»');
  t.same(deaths({ rounds: 0, roundsExpected: 30 }, THIS_MONTH), ['ولم تُسجَّل أيّ جولة في هذا الشهر، فالهلاكات غير معروفة.'], 'B2 شهرٌ بلا جولة');
  t.same(sec(facts(kinds(kind({ rounds: 0, roundsExpected: 0 }))), 'broiler'), ['في القاعات الآن 1,000 طير في قاعة واحدة.', 'ولم يُرسَل إلى القاعات علف.'], 'B2 بلا جولة منتظرة (سُكّن اليوم): لا جملة هلاكات');
  t.same(deaths({ dead: 5, sheets: sh() }), ['ونفق 5 طيور.'], 'B2 هلاكات بلا قاعات في الأوراق: العدد وحده');
  t.same(deaths({ dead: 2, culled: 1, sheets: sh({ deadByHall: [A('قاعة 1', 3)] }) }), ['وهلك 3 طيور (نفق 2 واستُبعد 1) في قاعة 1.'], 'B2 المستبعد مع النافق في المجموع، وقاعة واحدة باسمها');
  t.same(deaths({ dead: 5, sheets: sh({ deadByHall: [A('قاعة 1', 3), A('قاعة 2', 2)] }) }), ['ونفق 5 طيور في قاعتين، أكثرهما قاعة 1 (3 طيور).'], 'B2 قاعتان: «أكثرهما» بضمير المثنّى');
  t.same(deaths({ dead: 8, sheets: sh({ deadByHall: [A('قاعة 1', 4), A('قاعة 2', 4)] }) }), ['ونفق 8 طيور في قاعتين، في كلٍّ منهما 4 طيور.'], 'B2 القاعتان متساويتان: لا «أكثر»، «في كلٍّ منهما»');
  t.same(
    deaths({ dead: 7, sheets: sh({ deadByHall: [A('قاعة 1', 3), A('قاعة 2', 3), A('قاعة 3', 1)] }) }),
    ['ونفق 7 طيور في 3 قاعات، أكثرها قاعة 1 وقاعة 2 (3 طيور في كلٍّ منهما).'],
    'B2 تعادل قاعتين من ثلاث: «أكثرها» و«منهما»',
  );
  t.same(
    deaths({ dead: 7, sheets: sh({ deadByHall: [A('قاعة 1', 2), A('قاعة 2', 2), A('قاعة 3', 2), A('قاعة 4', 1)] }) }),
    ['ونفق 7 طيور في 4 قاعات، أكثرها قاعة 1، قاعة 2، وقاعة 3 (طائران في كلٍّ منها).'],
    'B2 تعادل ثلاث قاعات: كلّها بأسمائها',
  );
  t.same(
    deaths({ dead: 9, sheets: sh({ deadByHall: [A('قاعة 1', 2), A('قاعة 2', 2), A('قاعة 3', 2), A('قاعة 4', 2), A('قاعة 5', 1)] }) }),
    ['ونفق 9 طيور في 5 قاعات، أكثرها 4 قاعات، في كلٍّ منها طائران.'],
    'B2 تعادل أربع قاعات: بعددها',
  );
  t.same(
    deaths({ dead: 8, sheets: sh({ deadByHall: [A('قاعة 1', 2), A('قاعة 2', 2), A('قاعة 3', 2), A('قاعة 4', 2)] }) }),
    ['ونفق 8 طيور في 4 قاعات، في كلٍّ منها طائران.'],
    'B2 القاعات كلّها متساوية: لا «أكثرها 4 قاعات» (مراجعة ق)',
  );
  t.same([deaths({ dead: 100, sheets: sh({ deadByHall: [A('قاعة 1', 100)] }) }), deaths({ dead: 11, sheets: sh({ deadByHall: [A('قاعة 1', 11)] }) })], [['ونفق 100 طير في قاعة 1.'], ['ونفق 11 طيراً في قاعة 1.']], 'B2 المئات والعشرات');
  t.same(
    deaths({ dead: 5, sheets: sh({ deadByHall: [A('قاعة 1', 3), A('قاعة 1', 2, 'حقل باء')] }) }),
    ['ونفق 5 طيور في قاعتين، أكثرهما قاعة 1 في حقل ألف (3 طيور).'],
    'B2 اسم قاعة في حقلين: بحقله',
  );
  // والقاعة بحقلها حين يتكرّر اسمها في حقل آخر من جدول الحقل ولو لم يُذكر ذاك في القسم (places)، والقاعة الفريدة باسمها وحده (مراجعة ق).
  t.same(
    sec(
      facts({
        halls: read({
          any: true,
          kinds: [kind({ dead: 5, sheets: sh({ deadByHall: [A('قاعة 1', 5, 'حقل باء')] }), events: ev({ weights: [{ hall: 'قاعة 1', site: 'حقل باء', avgG: 12505n }, { hall: 'قاعة 2', site: 'حقل باء', avgG: 12000n }] }) })],
          places: [
            { hall: 'قاعة 1', site: 'حقل ألف' },
            { hall: 'قاعة 2', site: 'حقل باء' },
            { hall: 'قاعة 1', site: 'حقل باء' },
          ],
        }),
      }),
      'broiler',
    ),
    ['في القاعات الآن 1,000 طير في قاعة واحدة.', 'ونفق 5 طيور في قاعة 1 في حقل باء.', 'ولم يُرسَل إلى القاعات علف.', 'ووُزنت عيّنة في قاعة 1 في حقل باء: متوسّط وزن الطير 1,250.5 غم.', 'ووُزنت عيّنة في قاعة 2: متوسّط وزن الطير 1,200 غم.'],
    'B2 اسمٌ في حقلين من جدول الحقل بحقله في كلّ جملة، والفريد باسمه',
  );
  t.same(
    [deaths({ rounds: 1, roundsExpected: 3 }), deaths({ rounds: 1, roundsExpected: 2 })],
    [
      ['ولم يهلك أيّ طير في الجولات المسجّلة.', 'وبقيت قاعتان من 3 قاعات بلا جولة في هذا اليوم، فهلاكاتهما غير معدودة.'],
      ['ولم يهلك أيّ طير في الجولات المسجّلة.', 'وبقيت قاعة واحدة من قاعتين بلا جولة في هذا اليوم، فهلاكاتها غير معدودة.'],
    ],
    'B2 جولات اليوم الناقصة: الباقية بلا جولة فاعلُ «بقيت» مرفوعة، والكلّ بعد «من» مجرور، وضمير المثنّى «هما» (لا «لم تُسجَّل … في قاعة واحدة»: تُقرأ «ولا في قاعة»)',
  );
  t.same(
    [[25, 30], [28, 30], [1, 3], [1, 2], [99, 100]].map(([rounds, roundsExpected]) => deaths({ rounds, roundsExpected }, THIS_MONTH)[1]),
    [
      'وبقيت 5 جولات من 30 جولة منتظرة في أيّام هذا الشهر بلا تسجيل، فهلاكاتها غير معدودة.',
      'وبقيت جولتان من 30 جولة منتظرة في أيّام هذا الشهر بلا تسجيل، فهلاكاتهما غير معدودة.',
      'وبقيت جولتان من 3 جولات منتظرة في أيّام هذا الشهر بلا تسجيل، فهلاكاتهما غير معدودة.',
      'وبقيت جولة واحدة من جولتين منتظرتين في أيّام هذا الشهر بلا تسجيل، فهلاكاتها غير معدودة.',
      'وبقيت جولة واحدة من 100 جولة منتظرة في أيّام هذا الشهر بلا تسجيل، فهلاكاتها غير معدودة.',
    ],
    'B2 جولات الشهر الناقصة: المعدود فاعلُ «بقيت» مرفوعاً والمنتظرة مجرورة بصفتها، وضمير المثنّى «هما» (لا «لم تُسجَّل جولة واحدة»: تُقرأ «ولا جولة»)',
  );

  // B3 العلف والوقود: «لم يُرسَل» بلا سطر، والراجع أكثر بالكلمات، وبلا وزن وحده، والغاز والكاز بما سُجّل منهما، والمسجَّل صفراً في كلّ أيّامه «صفراً»
  // (0043: يومٌ كُتب فيه صفر غيرُ يومٍ لم يُكتب فيه شيء)، وغير المسجَّل لا يُذكر.
  const rest = (over) => sec(facts(kinds(kind(over))), 'broiler').slice(2);
  t.same(
    [
      rest({ feedKg: 1500000n }),
      rest({ feedKg: 750000n, feedUnweighed: 1 }),
      rest({ feedKg: -20000n }),
      rest({ feedKg: 0n, feedUnweighed: 2 }),
      rest({ feedKg: null, feedUnweighed: 3 }),
      rest({ feedKg: 0n }),
      rest({ feedKg: 250500n, feedUnweighed: 12 }),
    ],
    [
      ['وصافي العلف المرسل إلى القاعات 1.500 طن.'],
      ['وصافي العلف المرسل إلى القاعات 750 كغم.', 'وبقي خارج هذا الرقم سطر علف واحد بلا وزن.'],
      ['وكان الراجع من العلف أكثر من المرسل بـ20 كغم.'],
      ['وأُرسل علف بلا وزن في سطرَي علف، فوزنه غير معروف.'],
      ['وأُرسل علف بلا وزن في 3 سطور علف، فوزنه غير معروف.'],
      ['وصافي العلف المرسل إلى القاعات 0 كغم.'],
      ['وصافي العلف المرسل إلى القاعات 250.5 كغم.', 'وبقي خارج هذا الرقم 12 سطرَ علف بلا وزن.'],
    ],
    'B3 العلف: الطنّ والكيلو، والراجع أكثر بلا إشارة، وبلا وزن وحده (بعد «في» مجروراً)، والصفر الموزون رقم',
  );
  t.same(
    [
      rest({ sheets: sh({ gas: 0, kerosene: null }) }),
      rest({ sheets: sh({ gas: 1 }) }),
      rest({ sheets: sh({ gas: 12, kerosene: 2 }) }),
      rest({ sheets: sh({ gas: null, kerosene: 25 }) }),
      rest({ sheets: sh({ gas: 3, kerosene: 0 }) }),
      rest({ sheets: sh({ gas: 0, kerosene: 0 }) }),
      rest({ sheets: sh({ gas: null, kerosene: 0 }) }),
      rest({ sheets: sh({ gas: 0, kerosene: 7 }) }),
      rest({ sheets: sh({ gas: null, kerosene: null }) }),
    ].map((sentences) => sentences.slice(1)),
    [
      ['وسُجّل الغاز صفراً.'],
      ['وسُجّل من الغاز قنينة واحدة.'],
      ['وسُجّل من الغاز 12 قنينة ومن الكاز لتران.'],
      ['وسُجّل من الكاز 25 لتراً.'],
      ['وسُجّل من الغاز 3 قناني والكاز صفراً.'],
      ['وسُجّل الغاز والكاز صفراً.'],
      ['وسُجّل الكاز صفراً.'],
      ['وسُجّل الغاز صفراً ومن الكاز 7 لترات.'],
      [],
    ],
    'B3 الغاز والكاز (0043): المسجَّل صفراً «صفراً» وحده ومع الآخر وكلاهما، والمسجَّل بعدده، وغير المسجَّل لا يُذكر',
  );

  // B4 الأحداث: التسكين والبيع وفرق العدّ والإغلاق واللقاح والوزن، يوماً وشهراً.
  const placedDay = sec(facts(kinds(kind({ placed: 1200, events: ev({ placed: [A('قاعة 2', 1200)] }) }))), 'broiler');
  const placedBare = sec(facts(kinds(kind({ placed: 1, events: ev() }))), 'broiler');
  const placedTwo = sec(facts(kinds(kind({ placed: 3000, events: ev({ placed: [A('قاعة 1', 1000), A('قاعة 2', 2000)] }) }))), 'broiler');
  t.same([placedDay[1], placedBare[1], placedTwo[1]], ['وسُكّن في هذا اليوم 1,200 طير في قاعة 2.', 'وسُكّن في هذا اليوم طير واحد.', 'وسُكّن في هذا اليوم 3,000 طير في قاعة 1 وقاعة 2.'], 'B4 التسكين في اليوم بقاعاته');
  t.same(
    [[2, 3500], [1, 0], [0, 0]].map(([opened, placed]) => first(facts({ ...THIS_MONTH, ...kinds(kind({ opened, placed })) }), 'broiler')),
    ['بدأت في هذا الشهر دورتان، وسُكّن فيه 3,500 طير.', 'بدأت في هذا الشهر دورة واحدة.', 'لم تبدأ في هذا الشهر دورة جديدة.'],
    'B4 الدورات التي بدأت في الشهر',
  );
  const tail = (over, extra = {}) => sec(facts({ ...extra, ...kinds(kind(over)) }), 'broiler').slice(3);
  t.same(
    [
      tail({ sold: 900, events: ev({ soldKg: 2100000n }) }),
      tail({ sold: 1, events: ev() }),
      tail({ countDiff: 2 }),
      tail({ countDiff: -30 }),
      tail({ countDiff: -1 }),
    ],
    [['وبيع 900 طير بوزن صافٍ 2.100 طن.'], ['وبيع طير واحد.'], ['وصُحّح العدد بزيادة طائرين.'], ['وصُحّح العدد بنقص 30 طيراً.'], ['وصُحّح العدد بنقص طير واحد.']],
    'B4 البيع بوزنه، وفرق العدّ بالكلمات (بعد الباء مجروراً)',
  );
  const vaccines = [
    { hall: 'قاعة 1', site: 'حقل ألف', name: 'نيوكاسل' },
    { hall: 'قاعة 2', site: 'حقل ألف', name: 'نيوكاسل' },
    { hall: 'قاعة 2', site: 'حقل ألف', name: 'جمبورو' },
  ];
  t.same(
    tail({ events: ev({ closed: [{ hall: 'قاعة 3', site: 'حقل ألف' }], vaccines, weights: [{ hall: 'قاعة 2', site: 'حقل ألف', avgG: 4505n }, { hall: 'قاعة 1', site: 'حقل ألف', avgG: 12500n }] }) }),
    ['وأُغلقت الدورة في قاعة 3.', 'وأُعطي لقاح نيوكاسل في قاعة 1 وقاعة 2.', 'وأُعطي لقاح جمبورو في قاعة 2.', 'ووُزنت عيّنة في قاعة 2: متوسّط وزن الطير 450.5 غم.', 'ووُزنت عيّنة في قاعة 1: متوسّط وزن الطير 1,250 غم.'],
    'B4 أحداث اليوم: الإغلاق، واللقاح مجمَّعاً باسمه، والوزن بأعشار الغرام',
  );
  t.same(
    tail({ events: ev({ closed: [{ hall: 'قاعة 3', site: 'حقل ألف' }, { hall: 'قاعة 4', site: 'حقل ألف' }] }) }),
    ['وأُغلقت دورة كلٍّ من قاعة 3 وقاعة 4.'],
    'B4 إغلاق قاعتين في اليوم: دورة لكلّ قاعة (لا «الدورة في قاعة 3 وقاعة 4»)',
  );
  t.same(
    sec(facts({ ...PAST_MONTH, ...kinds(kind({ opened: 0, closed: 2, liveEnd: 4649, events: ev({ vaccines }) })) }), 'broiler'),
    ['لم تبدأ في هذا الشهر دورة جديدة.', 'ولم يهلك أيّ طير في الجولات المسجّلة.', 'ولم يُرسَل إلى القاعات علف.', 'وأُغلقت دورتان.', 'وسُجّل 3 تأشيرات لقاح.', 'وفي 30/11/2026 كان في القاعات 4,649 طيراً.'],
    'B4 الشهر الماضي: الإغلاق والتأشيرات بعددها، والحيّ بآخر يوم فيه آخراً',
  );
  t.same(sec(facts({ ...PAST_MONTH, ...kinds(kind({ liveEnd: 0 })) }), 'broiler').at(-1), 'ولم يبقَ في القاعات طير حيّ في 30/11/2026.', 'B4 الشهر بلا طير حيّ في آخره');

  // B5 البيض: الإنتاج بالكارتون والطبقة ونسبته والمكسور، والتسويق «لم يُسجَّل»، والرصيد بإشارته لكلّ قاعة ومجموعه.
  const eggs = (over, extra = {}) => sec(facts({ ...extra, ...kinds(layer(over)) }), 'layer');
  t.same(
    eggs({ liveEnd: 2992, dead: 1, eggsTotal: 2550, eggsBroken: 3, hdep: 8514n, sheets: sh({ deadByHall: [A('قاعة البيّاض', 1, 'حقل البيض')], eggsOut: 720, balances: [A('قاعة البيّاض', 4193, 'حقل البيض')] }) }),
    [
      'في القاعات الآن 2,992 طيراً في قاعة واحدة.',
      'ونفق طير واحد في قاعة البيّاض.',
      'ولم يُرسَل إلى القاعات علف.',
      'وإنتاج البيض 7 كراتين وطبقة واحدة، بنسبة إنتاج 85.14٪، والمكسور منه 3 بيضات.',
      'وسُوِّق كارتونان.',
      'ورصيد البيض الآن في قاعة البيّاض: 11 كارتوناً و7 طبقات و23 بيضة.',
    ],
    'B5 قاعة بيض في يوم جارٍ: كلّ جملة بترتيبها',
  );
  t.same(
    eggs({ eggsTotal: 360, eggsBroken: 0, hdep: null, sheets: sh({ eggsOut: null, balances: [A('قاعة 1', 360), A('قاعة 2', -3)] }) }).slice(3),
    ['وإنتاج البيض كارتون واحد.', 'ولم يُسجَّل تسويق.', 'وأرصدة البيض الآن: قاعة 1 (كارتون واحد) وقاعة 2 (سالب 3 بيضات)، ومجموعها 11 طبقة و27 بيضة.'],
    'B5 بلا نسبة ولا مكسور، والتسويق غير المسجَّل جملة، والرصيد السالب بالكلمات ومجموعه بإشارته',
  );
  t.same(
    [eggs({ eggsTotal: null }, PAST_DAY)[3], eggs({ eggsTotal: null }, THIS_MONTH)[3], eggs({ eggsTotal: 30, sheets: sh({ balances: [A('أ', 1), A('ب', 2), A('ج', 30)] }) }, PAST_DAY).at(-1)],
    ['ولم يُسجَّل إنتاج البيض في هذا اليوم.', 'ولم يُسجَّل إنتاج البيض في هذا الشهر.', 'وأرصدة البيض في آخر اليوم: أ (بيضة واحدة)، ب (بيضتان)، وج (طبقة واحدة)، ومجموعها طبقة واحدة و3 بيضات.'],
    'B5 الإنتاج غير المسجَّل يوماً وشهراً، وثلاثة أرصدة',
  );
  t.same(
    eggs({ dead: 5, eggsTotal: 720, sheets: FAIL }).slice(1),
    ['ونفق 5 طيور.', 'ولم يُرسَل إلى القاعات علف.', 'وإنتاج البيض كارتونان.', 'وتعذّرت قراءة أوراق القاعات، فلا يُذكر هنا ما يُقرأ منها: هلاكات كلّ قاعة والغاز والكاز والتسويق ورصيد البيض.'],
    'B5 الأوراق تعذّرت: لا تسويق ولا رصيد ولا قاعات، والجملة تقول ذلك',
  );
  t.same(
    sec(facts(kinds(kind({ dead: 5, sheets: FAIL }))), 'broiler').slice(1),
    ['ونفق 5 طيور.', 'ولم يُرسَل إلى القاعات علف.', 'وتعذّرت قراءة أوراق القاعات، فلا يُذكر هنا ما يُقرأ منها: هلاكات كلّ قاعة والغاز والكاز.'],
    'B5 أوراق اللحم تعذّرت',
  );

  // B6 القاعات: تعذّرت، والمنشأة بلا فوج قطّ بلا قسم، والقاعات بلا طيور في المدّة جملة، والنوعان بترتيبهما.
  t.same(
    [
      story(facts({ halls: FAIL })).sections.map((s) => [s.key, s.title, s.sentences.length === 1 ? s.sentences[0] : s.sentences.length])[0],
      story(facts({ halls: read({ any: false, kinds: [], places: [] }) })).sections.map((s) => s.key),
      sec(facts({ halls: read({ any: true, kinds: [], places: [] }) }), 'halls'),
      sec(facts({ ...THIS_MONTH, halls: read({ any: true, kinds: [], places: [] }) }), 'halls'),
      story(facts(kinds(kind(), layer()))).sections.map((s) => s.key),
    ],
    [
      ['halls', 'القاعات', 'تعذّرت قراءة القاعات، فلا يُذكر هنا ما جرى فيها.'],
      ['store', 'sales', 'money'],
      ['لم تكن في القاعات طيور في هذا اليوم.'],
      ['لم تكن في القاعات طيور في هذا الشهر.'],
      ['broiler', 'layer', 'store', 'sales', 'money'],
    ],
    'B6 القاعات: تعذّرت جملة، وبلا فوج قطّ بلا قسم، وبلا طيور في المدّة جملة، واللاحم ثمّ البيّاض ثمّ المخزن والمبيعات والمال',
  );

  // B7 المخزن (0043): الشراء عدداً يوماً وشهراً من story_counts (بسعر وبلا سعر، وما أُكمل سعره من قبل بفرقه لمن يراه، ولا يُعدّ شراءً)، ومبلغه في الشهر
  // من خلاصته، و«لم يُنتج المعمل» لمن له معمل، والصرف، وكلّ قراءة تعذّرت وحدها؛ والرصيد آخر المدّة بزمنه، وستّ موادّ بأسمائها ثمّ بعددها.
  const counts = (count, priced, later = [0, 0n], mill = null) => read({ purchases: { count, priced, unpriced: count - priced, later: { count: later[0], diff: later[1] } }, mill });
  const store = (c, month = null, extra = {}) => sec(facts({ ...extra, store: { stock: read({ out: [], low: [] }), counts: c, month } }), 'store').slice(0, -1);
  t.same(
    [
      store(counts(0, 0)),
      store(counts(0, 0), NO_MONTH, THIS_MONTH),
      store(counts(1, 1)),
      store(counts(2, 2)),
      store(counts(5, 5)),
      store(counts(1, 0)),
      store(counts(2, 0)),
      store(counts(11, 0)),
      store(counts(2, 1)),
      store(counts(5, 3)),
      store(counts(3, 1)),
      store(counts(3, 2)),
      store(counts(4, 2)),
      store(counts(100, 98)),
    ],
    [
      ['لم تُسجَّل مشتريات في هذا اليوم.'],
      ['لم تُسجَّل مشتريات في هذا الشهر.'],
      ['اشترينا مرّة واحدة بسعر مكتوب.'],
      ['اشترينا مرّتين بسعر مكتوب.'],
      ['اشترينا 5 مرّات بسعر مكتوب.'],
      ['اشترينا مرّة واحدة بلا سعر مكتوب.'],
      ['اشترينا مرّتين بلا سعر مكتوب.'],
      ['اشترينا 11 مرّة بلا سعر مكتوب.'],
      ['اشترينا مرّتين، إحداهما بسعر والأخرى بلا سعر مكتوب.'],
      ['اشترينا 5 مرّات، 3 منها بسعر واثنتان بلا سعر مكتوب.'],
      ['اشترينا 3 مرّات، واحدة منها بسعر واثنتان بلا سعر مكتوب.'],
      ['اشترينا 3 مرّات، اثنتان منها بسعر وواحدة بلا سعر مكتوب.'],
      ['اشترينا 4 مرّات، اثنتان منها بسعر واثنتان بلا سعر مكتوب.'],
      ['اشترينا 100 مرّة، 98 منها بسعر واثنتان بلا سعر مكتوب.'],
    ],
    'B7 الشراء عدداً (عقد 0043): لا شيء يوماً وشهراً، وبسعر كلّه، وبلا سعر كلّه، والقسمان (مرّتان «إحداهما والأخرى»، ومثال العقد «3 منها بسعر»، والواحدة والاثنتان كلمةً: «2 منها» ليس فصيحاً)، وصيغ المرّات 1 و2 و5 و11 و100',
  );
  t.same(
    [
      store(counts(0, 0, [1, 4000000n])),
      store(counts(0, 0, [2, -150050n])),
      store(counts(1, 1, [3, null])),
      store(counts(1, 1, [11, 0n])),
      store(counts(0, 0, [100, 100n])),
    ],
    [
      ['لم تُسجَّل مشتريات في هذا اليوم.', 'وأُكمل أو صُحّح سعر شراء واحد من قبل بزيادة 40,000 دينار.'],
      ['لم تُسجَّل مشتريات في هذا اليوم.', 'وأُكمل أو صُحّح سعر شراءين من قبل بنقص 1,500.50 دينار.'],
      ['اشترينا مرّة واحدة بسعر مكتوب.', 'وأُكمل أو صُحّح سعر 3 شراءات من قبل.'],
      ['اشترينا مرّة واحدة بسعر مكتوب.', 'وأُكمل أو صُحّح سعر 11 شراءً من قبل.'],
      ['لم تُسجَّل مشتريات في هذا اليوم.', 'وأُكمل أو صُحّح سعر 100 شراء من قبل بزيادة 1 دينار.'],
    ],
    'B7 «من قبل»: إكمال سعر شراءٍ أقدم أو تصحيحه لا يُعدّ شراءً، بزيادته أو نقصه (بلا إشارة)، وبلا مبلغ لمن لا يرى الكلفة (القناع) أو بفرقٍ صفر، وصيغ الشراء 1 و2 و3 و11 و100',
  );
  const month = (total, cash, credit, feedIssues = null) => read({ purchases: { total, cash, credit }, feedIssues });
  const made = (batches, outputKg) => ({ batches, outputKg });
  t.same(
    [
      store(counts(1, 1), month(15000000n, 15000000n, 0n, 0), THIS_MONTH),
      store(counts(2, 2), month(15000000n, 0n, 15000000n, 1), THIS_MONTH),
      store(counts(12, 10, [1, 5000000n]), month(125000050n, 25000000n, 100000050n, 3), THIS_MONTH),
      store(counts(2, 0), month(0n, 0n, 0n), THIS_MONTH),
      store(counts(2, 2), month(0n, 50000n, -50000n), THIS_MONTH),
      store(counts(2, 2, [0, 0n], made(2, 10000000n)), month(15000000n, 0n, 15000000n, 1), PAST_MONTH),
      store(counts(1, 1), FAIL, THIS_MONTH),
      store(FAIL, month(15000000n, 15000000n, 0n, 11), THIS_MONTH),
    ],
    [
      ['اشترينا مرّة واحدة بسعر مكتوب.', 'ومبلغ المشتريات في حسابات هذا الشهر 150,000 دينار، دُفع كلّه نقداً.'],
      ['اشترينا مرّتين بسعر مكتوب.', 'ومبلغ المشتريات في حسابات هذا الشهر 150,000 دينار، كلّه بالدين.', 'وسُجّلت عملية صرف واحدة من المخزن إلى القاعات.'],
      [
        'اشترينا 12 مرّة، 10 منها بسعر واثنتان بلا سعر مكتوب.',
        'وأُكمل أو صُحّح سعر شراء واحد من قبل بزيادة 50,000 دينار.',
        'ومبلغ المشتريات في حسابات هذا الشهر 1,250,000.50 دينار: 250,000 دينار نقداً و1,000,000.50 دينار بالدين.',
        'وسُجّلت 3 عمليات صرف من المخزن إلى القاعات.',
      ],
      ['اشترينا مرّتين بلا سعر مكتوب.'],
      ['اشترينا مرّتين بسعر مكتوب.', 'ومبلغ المشتريات في حسابات هذا الشهر 0 دينار: 500 دينار نقداً وسالب 500 دينار بالدين.'],
      ['اشترينا مرّتين بسعر مكتوب.', 'ومبلغ المشتريات في حسابات هذا الشهر 150,000 دينار، كلّه بالدين.', 'وأنتج المعمل 10.000 طن في وجبتين.', 'وسُجّلت عملية صرف واحدة من المخزن إلى القاعات.'],
      ['اشترينا مرّة واحدة بسعر مكتوب.', 'وتعذّرت قراءة مبلغ المشتريات والصرف إلى القاعات في هذا الشهر.'],
      ['تعذّرت قراءة المشتريات وإنتاج المعمل.', 'ومبلغ المشتريات في حسابات هذا الشهر 150,000 دينار، دُفع كلّه نقداً.', 'وسُجّلت 11 عمليةَ صرف من المخزن إلى القاعات.'],
    ],
    'B7 مبلغ الشهر من خلاصته بعد عدده: نقداً (وصرفٌ صفر لا جملة له)، وبالدين، والقسمان (بالفلس)، وبلا مبلغ (الشراء بلا سعر) لا جملة، ومبلغٌ صفر بنقدٍ ودينٍ سالب بقسميه، والترتيب (العدد ثمّ «من قبل» ثمّ المبلغ ثمّ المعمل ثمّ الصرف)، وكلّ قراءة تعذّرت وحدها',
  );
  t.same(
    [
      store(counts(0, 0, [0, 0n], made(0, 0n))),
      store(counts(0, 0, [0, 0n], made(0, 0n)), NO_MONTH, THIS_MONTH),
      store(counts(0, 0, [0, 0n], made(1, 1000000n))),
      store(counts(0, 0, [0, 0n], made(2, 10000000n)), NO_MONTH, THIS_MONTH),
      store(counts(0, 0, [0, 0n], made(5, 750000n)), NO_MONTH, PAST_MONTH),
      store(counts(0, 0, [0, 0n], null), NO_MONTH, PAST_MONTH),
    ],
    [
      ['لم تُسجَّل مشتريات في هذا اليوم.', 'ولم يُنتج المعمل في هذا اليوم.'],
      ['لم تُسجَّل مشتريات في هذا الشهر.', 'ولم يُنتج المعمل في هذا الشهر.'],
      ['لم تُسجَّل مشتريات في هذا اليوم.', 'وأنتج المعمل 1.000 طن في وجبة واحدة.'],
      ['لم تُسجَّل مشتريات في هذا الشهر.', 'وأنتج المعمل 10.000 طن في وجبتين.'],
      ['لم تُسجَّل مشتريات في هذا الشهر.', 'وأنتج المعمل 750 كغم في 5 وجبات.'],
      ['لم تُسجَّل مشتريات في هذا الشهر.'],
    ],
    'B7 المعمل يوماً وشهراً (عقد 0043): بلا إنتاج «لم يُنتج» لمن له معمل، والإنتاج بوزنه ووجباته، وبلا معمل لا جملة',
  );
  // B7b خادمٌ قبل 0043 (counts = null: story_counts غير موجودة عليه): المخزن يقول ما كان يقوله قبلها (46bf9ad، جملها نفسها) من خلاصة الشهر، لا «تعذّرت»؛
  // اليوم بلا قارئ مشتريات، والشهر بمشترياته عدداً ومبلغاً وإنتاجه وصرفه، والخلاصة تعذّرت.
  const before = (month, extra = THIS_MONTH) => sec(facts({ ...extra, store: { stock: read({ out: [], low: [] }), counts: null, month } }), 'store');
  const summary = (count, total, cash, credit, production = null, feedIssues = null) => read({ purchases: { count, total, cash, credit }, production, feedIssues });
  t.same(
    [
      before(summary(0, 0n, 0n, 0n)),
      before(summary(1, 15000000n, 15000000n, 0n, { batches: 0, outputKg: 0n }, 0)),
      before(summary(2, 15000000n, 0n, 15000000n, { batches: 1, outputKg: 1000000n }, 1)),
      before(summary(12, 125000050n, 25000000n, 100000050n, { batches: 2, outputKg: 10000000n }, 3)),
      before(summary(103, 100n, 100n, 0n, { batches: 5, outputKg: 750000n }, 11)),
      before(FAIL),
      before(null, {}),
      before(null, PAST_DAY),
    ],
    [
      ['لم تُسجَّل مشتريات في هذا الشهر.', 'ولم تكن اليوم مادّة نافدة أو قليلة.'],
      ['سُجّلت عملية شراء واحدة بمبلغ 150,000 دينار، دُفع كلّه نقداً.', 'ولم تكن اليوم مادّة نافدة أو قليلة.'],
      ['سُجّلت عمليتا شراء بمبلغ 150,000 دينار، كلّه بالدين.', 'وأنتج المعمل 1.000 طن في وجبة واحدة.', 'وسُجّلت عملية صرف واحدة من المخزن إلى القاعات.', 'ولم تكن اليوم مادّة نافدة أو قليلة.'],
      [
        'سُجّلت 12 عمليةَ شراء بمبلغ 1,250,000.50 دينار: 250,000 دينار نقداً و1,000,000.50 دينار بالدين.',
        'وأنتج المعمل 10.000 طن في وجبتين.',
        'وسُجّلت 3 عمليات صرف من المخزن إلى القاعات.',
        'ولم تكن اليوم مادّة نافدة أو قليلة.',
      ],
      ['سُجّلت 103 عمليات شراء بمبلغ 1 دينار، دُفع كلّه نقداً.', 'وأنتج المعمل 750 كغم في 5 وجبات.', 'وسُجّلت 11 عمليةَ صرف من المخزن إلى القاعات.', 'ولم تكن اليوم مادّة نافدة أو قليلة.'],
      ['تعذّرت قراءة مشتريات الشهر وإنتاجه.', 'ولم تكن اليوم مادّة نافدة أو قليلة.'],
      ['مشتريات اليوم وإنتاج المعمل فيه تظهر مجموعةً في تقرير الشهر.', 'ولم تكن الآن مادّة نافدة أو قليلة.'],
      ['مشتريات اليوم وإنتاج المعمل فيه تظهر مجموعةً في تقرير الشهر.', 'ولم تكن في آخر اليوم مادّة نافدة أو قليلة.'],
    ],
    'B7b خادمٌ قبل 0043: جمل ما قبلها (بلا شيء، ونقداً، وبالدين، والقسمان بالفلس، والمئات، والخلاصة تعذّرت؛ وبلا دفعة إنتاج ولا صرف لا جملة لهما؛ واليوم جملته)',
  );
  t.same(
    [before(summary(1, 0n, 0n, 0n))[0], before(summary(2, 0n, 0n, 0n))[0], before(summary(2, 0n, 50000n, -50000n))[0]],
    ['سُجّلت عملية شراء واحدة بلا سعر مكتوب.', 'سُجّلت عمليتا شراء بلا سعر مكتوب.', 'سُجّلت عمليتا شراء بمبلغ 0 دينار: 500 دينار نقداً وسالب 500 دينار بالدين.'],
    'B7b خادمٌ قبل 0043: الشراء بلا سعر (بالدين ومبلغه صفر) «بلا سعر مكتوب»، ومبلغٌ صفر بنقدٍ ودينٍ سالب بقسميه، كما كان',
  );
  const stock = (value, extra = {}) => sec(facts({ ...extra, store: { stock: value, counts: read(NO_COUNTS), month: extra.store?.month ?? null } }), 'store').slice(1);
  const kgLine = (name, qty) => ({ name, qty, unit: 'kg' });
  const outs = (n) => Array.from({ length: n }, (_, i) => kgLine(`م${i + 1}`, 0n));
  t.same(
    [
      stock(read({ out: outs(6), low: [] })),
      stock(read({ out: outs(7), low: [] })),
      stock(read({ out: outs(8), low: [] })),
      stock(read({ out: outs(9), low: [] })),
      stock(read({ out: [], low: [kgLine('ذرة', 50000n), { name: 'كاز', qty: 2000n, unit: 'L' }] }), PAST_DAY),
      stock(read({ out: [kgLine('ملح', 0n)], low: [kgLine('ذرة', 50000n)] }), PAST_MONTH),
      stock(FAIL),
    ],
    [
      ['والنافدة الآن (رصيدها صفر أو أقلّ): م1، م2، م3، م4، م5، وم6.'],
      ['والنافدة الآن (رصيدها صفر أو أقلّ): م1، م2، م3، م4، م5، م6، ومادّة أخرى.'],
      ['والنافدة الآن (رصيدها صفر أو أقلّ): م1، م2، م3، م4، م5، م6، ومادّتان أخريان.'],
      ['والنافدة الآن (رصيدها صفر أو أقلّ): م1، م2، م3، م4، م5، م6، و3 موادّ أخرى.'],
      ['والقليلة (عند حدّ قلّتها أو تحته): ذرة (50 كغم) وكاز (لتران).'],
      ['والنافدة في آخر الشهر (رصيدها صفر أو أقلّ): ملح.', 'والقليلة (عند حدّ قلّتها أو تحته): ذرة (50 كغم).'],
      ['وتعذّرت قراءة رصيد المخزن.'],
    ],
    'B7 النافدة والقليلة: ستّ بأسمائها ثمّ «مادّة أخرى» و«مادّتان أخريان» و«3 موادّ أخرى»، والقليلة بكمّيّتها، وآخر المدّة بزمنه',
  );
  t.same(
    [THIS_MONTH, PAST_MONTH, PAST_DAY, {}].map((extra) => sec(facts({ ...extra }), 'store').at(-1)),
    ['ولم تكن اليوم مادّة نافدة أو قليلة.', 'ولم تكن في آخر الشهر مادّة نافدة أو قليلة.', 'ولم تكن في آخر اليوم مادّة نافدة أو قليلة.', 'ولم تكن الآن مادّة نافدة أو قليلة.'],
    'B7 الزمن: اليوم (الشهر الجاري)، في آخر الشهر، في آخر اليوم، الآن (اليوم الجاري)',
  );

  // B8 المبيعات: النقد والدين والقسمان، والباقي الآن أو السداد، وأكثر الموادّ بيعاً، والطيور، والملغى، والمال المخفيّ.
  const items = (count, money, voided = 0) => ({ count, voided, money });
  const birdsOf = (count, birds, netKg, money, voided = 0) => ({ count, voided, birds, netKg, money });
  const sales = (value, top = read([]), extra = {}) => sec(facts({ ...extra, sales: value, top }), 'sales');
  t.same(
    [
      sales(read({ items: items(1, { revenue: 600000n, cash: 600000n, credit: 0n, open: 0n }), birds: null })),
      sales(read({ items: items(2, { revenue: 600000n, cash: 0n, credit: 600000n, open: 500000n }), birds: null })),
      sales(read({ items: items(7, { revenue: 87136000n, cash: 13150000n, credit: 73986000n, open: 0n }), birds: null })),
      sales(read({ items: items(3, null), birds: null })),
      sales(read({ items: items(11, { revenue: 100n, cash: 0n, credit: 100n, open: null }), birds: null })),
    ],
    [
      ['سُجّلت فاتورة بيع واحدة بمبلغ 6,000 دينار، قُبض كلّه عند البيع.'],
      ['سُجّلت فاتورتا بيع بمبلغ 6,000 دينار، كلّه بالدين.', 'والباقي منهما على الزبائن الآن 5,000 دينار.'],
      ['سُجّلت 7 فواتير بيع بمبلغ 871,360 دينار: قُبض منه عند البيع 131,500 دينار، و739,860 دينار بالدين.', 'وقد سُدّد دينها كلّه.'],
      ['سُجّلت 3 فواتير بيع.'],
      ['سُجّلت 11 فاتورةَ بيع بمبلغ 1 دينار، كلّه بالدين.'],
    ],
    'B8 فواتير الموادّ: نقداً، وبالدين والباقي الآن (والفاتورتان «منهما»)، والقسمان وقد سُدّد، وبلا مال، وباقٍ غير معروف (شكل 0021) لا يُقال',
  );
  t.same(
    [
      sales(read({ items: items(2, { revenue: 600000n, cash: 0n, credit: 600000n, open: 0n }), birds: null })),
      sales(read({ items: items(1, { revenue: 0n, cash: 0n, credit: 0n, open: 0n }), birds: null })),
      sales(read({ items: items(0, null), birds: birdsOf(1, 10, 20000n, { revenue: 0n, paidNow: 0n, credit: 0n }) })),
    ],
    [['سُجّلت فاتورتا بيع بمبلغ 6,000 دينار، كلّه بالدين.', 'وقد سُدّد دينهما كلّه.'], ['سُجّلت فاتورة بيع واحدة بلا ثمن.'], ['سُجّلت فاتورة طيور واحدة: 10 طيور بوزن صافٍ 20 كغم، بلا ثمن.']],
    'B8 الفاتورتان «دينهما»، والفاتورة بلا ثمن (0033) لا «قُبض كلّه» (مراجعة ق)',
  );
  const rows = [
    { label: 'علف بادئ', qty: 1075500n, unit: 'kg', revenue: 75101400n },
    { label: 'كاز', qty: 35000n, unit: 'L', revenue: null },
    { label: 'لقاح', qty: null, unit: null, revenue: 1200000n },
  ];
  t.same(
    [
      sales(read({ items: items(1, null), birds: null }), read(rows)).at(-1),
      sales(read({ items: items(1, null), birds: null }), read([{ label: 'شيء', qty: null, unit: null, revenue: null }])).at(-1),
      sales(read({ items: items(1, null), birds: null }), FAIL).at(-1),
      sales(read({ items: items(0, null), birds: null }), FAIL),
    ],
    ['وأكثر ما بيع: علف بادئ (1.0755 طن، 751,014 دينار)، كاز (35 لتراً)، ولقاح (12,000 دينار).', 'وأكثر ما بيع: شيء.', 'وتعذّرت قراءة أكثر الموادّ بيعاً.', ['لم تُسجَّل مبيعات في هذا اليوم.']],
    'B8 أكثر ما بيع بكمّيّته ومبلغه أو بأحدهما، وتعذّره جملة حين بيع شيء وحده',
  );
  const corn = { label: 'ذرة', qty: 300000n, unit: 'kg', revenue: 30000000n };
  const bran = { label: 'نخالة', qty: 1200000n, unit: 'kg', revenue: 8000000n };
  const kerosene = { label: 'كاز', qty: 35000n, unit: 'L', revenue: 10000n };
  const oil = { label: 'زيت', qty: 120000n, unit: 'L', revenue: 5000n };
  const bareSales = read({ items: items(2, null), birds: null });
  t.same(
    [
      sales(bareSales, read([corn, bran]), { topQty: read([bran, corn]) }).slice(-2),
      sales(bareSales, read([corn, bran]), { topQty: read([]) }).slice(-1),
      sales(bareSales, read([corn, bran]), { topQty: FAIL }).slice(-1),
      sales(bareSales, read([kerosene, oil]), { topQty: read([oil, kerosene]) }).slice(-1),
      sales(bareSales, read([corn]), { topQty: read([{ label: 'بلا وحدة', qty: null, unit: null, revenue: null }, corn]) }).slice(-1),
      sales(bareSales, FAIL, { topQty: FAIL }).slice(-1),
    ],
    [
      ['وأكثر ما بيع: ذرة (300 كغم، 300,000 دينار) ونخالة (1.200 طن، 80,000 دينار).', 'وبالكمية: نخالة (1.200 طن) وذرة (300 كغم).'],
      ['وأكثر ما بيع: ذرة (300 كغم، 300,000 دينار) ونخالة (1.200 طن، 80,000 دينار).'],
      ['وأكثر ما بيع: ذرة (300 كغم، 300,000 دينار) ونخالة (1.200 طن، 80,000 دينار).'],
      ['وبالكمية: زيت (120 لتراً) وكاز (35 لتراً).'],
      ['وبالكمية: بلا وحدة وذرة (300 كغم).'],
      ['وتعذّرت قراءة أكثر الموادّ بيعاً.'],
    ],
    'B8 أكثرها بالكمية (عقد 0043): جملة ثانية بكمية كلّ مادّة بوحدة أساسها حين خالف ترتيبُها ترتيبَ المبلغ، ولا جملة حين طابقه (فارغة) أو تعذّر، ولا جملة كمية بلا جملة المبلغ',
  );
  const split = { revenue: 1121454600n, paidNow: 500000000n, credit: 621454600n };
  t.same(
    [
      sales(read({ items: items(0, null), birds: birdsOf(1, 1800, 4100000n, split) })),
      sales(read({ items: items(1, null), birds: birdsOf(2, 2, 3000n, { revenue: 5000000n, paidNow: 5000000n, credit: 0n }) })),
      sales(read({ items: items(0, null), birds: birdsOf(1, 1800, 4100000n, { revenue: 5000000n, paidNow: 0n, credit: 5000000n }, 2) })),
      sales(read({ items: items(0, null, 1), birds: birdsOf(1, 1, 2500n, null) }), read([]), THIS_MONTH),
      sales(read({ items: items(0, null, 1), birds: birdsOf(0, 0, 0n, null) })),
    ],
    [
      ['سُجّلت فاتورة طيور واحدة: 1,800 طير بوزن صافٍ 4.100 طن، بمبلغ 11,214,546 دينار: قُبض منه عند البيع 5,000,000 دينار، و6,214,546 دينار بالدين.'],
      ['سُجّلت فاتورة بيع واحدة.', 'وسُجّلت فاتورتا طيور: طائران بوزن صافٍ 3 كغم، بمبلغ 50,000 دينار، قُبض كلّه عند البيع.'],
      ['سُجّلت فاتورة طيور واحدة: 1,800 طير بوزن صافٍ 4.100 طن، بمبلغ 50,000 دينار، كلّه بالدين.', 'وأُلغيت فاتورتا طيور.'],
      ['سُجّلت فاتورة طيور واحدة: طير واحد بوزن صافٍ 2.5 كغم.', 'وأُلغيت فاتورة بيع واحدة.'],
      ['لم تُسجَّل مبيعات في هذا اليوم.', 'وأُلغيت فاتورة بيع واحدة.'],
    ],
    'B8 فواتير الطيور أوّلاً بلا «و» حين لا فاتورة موادّ، وبعدها بـ«و»، والنقد والدين، وبلا مال، والملغى بعد المسجَّل',
  );
  t.same([sales(FAIL), sales(read({ items: items(0, null), birds: null }), read([]), PAST_MONTH)], [['تعذّرت قراءة المبيعات.'], ['لم تُسجَّل مبيعات في هذا الشهر.']], 'B8 المبيعات تعذّرت، والشهر بلا مبيعات');

  // B9 المال: حركة الصناديق، والأرصدة بزمنها (والسالب بالكلمات والفلس)، ولنا وعلينا.
  const money = (over, extra = {}) =>
    sec(
      facts({
        ...extra,
        money: { flow: read({ inflow: 0n, outflow: 0n, excluded: false }), transfers: read(NO_TRANSFERS), boxes: read({ total: 0n, boxes: [] }), owed: read({ receivable: 0n, payable: 0n }), ...over },
      }),
      'money',
    );
  t.same(
    [
      money({ flow: read({ inflow: 27000000n, outflow: 0n }) })[0],
      money({ flow: read({ inflow: 0n, outflow: 10000000n }) })[0],
      money({ flow: read({ inflow: 27000000n, outflow: 10000000n }) })[0],
      money({}, PAST_MONTH)[0],
      money({ flow: FAIL })[0],
    ],
    [
      'دخل الصناديق 270,000 دينار ولم يخرج منها شيء، عدا التحويل بينها وأرصدة البداية.',
      'لم يدخل الصناديق شيء، وخرج منها 100,000 دينار، عدا التحويل بينها وأرصدة البداية.',
      'دخل الصناديق 270,000 دينار وخرج منها 100,000 دينار، عدا التحويل بينها وأرصدة البداية.',
      'لم يدخل الصناديق مال ولم يخرج منها في هذا الشهر.',
      'تعذّرت قراءة حركة الصناديق.',
    ],
    'B9 حركة الصناديق: داخل وحده، وخارج وحده، والاثنان، ولا شيء في الشهر، وتعذّرت',
  );
  t.same(
    [money({ flow: read({ inflow: 0n, outflow: 0n, excluded: true }) }, PAST_MONTH)[0], money({ flow: read({ inflow: 0n, outflow: 0n, excluded: true }) })[0]],
    ['لم يدخل الصناديق مال ولم يخرج منها في هذا الشهر، عدا التحويل بينها وأرصدة البداية.', 'لم يدخل الصناديق مال ولم يخرج منها في هذا اليوم، عدا التحويل بينها وأرصدة البداية.'],
    'B9 مدّةٌ فيها تحويل أو رصيد بداية وحدهما: «لم يدخل ولم يخرج» تستثنيهما كأخواتها، فلا تناقض أرصدة الصناديق بعدها (مراجعة ق)',
  );
  t.same(
    [
      money({ boxes: read({ total: -30000n, boxes: [box('الصندوق الرئيسي', -30000n)] }) })[1],
      money({ boxes: read({ total: 545969950n, boxes: [box('الصندوق', 546000000n), box('المصرف', -30050n)] }) }, PAST_DAY)[1],
      money({ boxes: read({ total: 3n, boxes: [box('أ', 1n), box('ب', 1n), box('ج', 1n)] }) }, THIS_MONTH)[1],
      money({ boxes: FAIL })[1],
    ],
    [
      'ورصيد الصندوق الرئيسي الآن: سالب 300 دينار.',
      'وأرصدة الصناديق في آخر اليوم: الصندوق (5,460,000 دينار) والمصرف (سالب 300.50 دينار)، ومجموعها 5,459,699.50 دينار.',
      'وأرصدة الصناديق اليوم: أ (0.01 دينار)، ب (0.01 دينار)، وج (0.01 دينار)، ومجموعها 0.03 دينار.',
      'وتعذّرت قراءة أرصدة الصناديق.',
    ],
    'B9 الأرصدة: كلّ صندوق ورصيده بين قوسين (لا «صندوق 1 250,000» يُقرأ رقماً واحداً)، والسالب «سالب» بلا إشارة، والفلس بمرتبتين، والمجموع من الخادم، وتعذّرت',
  );
  t.same(
    [
      money({ owed: read({ receivable: 73986000n, payable: 0n }) })[2],
      money({ owed: read({ receivable: 0n, payable: 15000000n }) }, PAST_MONTH)[2],
      money({ owed: read({ receivable: 73986000n, payable: 15000000n }) }, THIS_MONTH)[2],
      money({ owed: FAIL })[2],
    ],
    [
      'ولنا عند الناس الآن 739,860 دينار، وليس علينا لأحد شيء.',
      'وعلينا للناس في آخر الشهر 150,000 دينار، وليس لنا عند أحد شيء.',
      'ولنا عند الناس اليوم 739,860 دينار، وعلينا لهم 150,000 دينار.',
      'وتعذّرت قراءة الديون.',
    ],
    'B9 لنا وعلينا بزمن آخر المدّة',
  );

  // B9 التحويل بين الصناديق (عقد 0043): من الصندوق إلى الصندوق بمبلغه (الاسم بين علامتين)، والملغى وإلغاؤه، وما بعد حدّ القراءة عدداً بصيغه ومجموعاً،
  // وتعذّره جملةٌ بعد حركةٍ قُرئت وحدها، وبلا تحويل لا جملة.
  const moved = (from, to, amount, over = {}) => ({ from, to, amount, voided: false, reversal: false, ...over });
  const transfers = (lines, rest = null) => ({ flow: read({ inflow: 0n, outflow: 0n, excluded: true }), transfers: read({ lines, rest }) });
  const one = [moved('أ', 'ب', 100n)];
  t.same(
    [
      money(transfers([moved('الصندوق', 'المصرف', 50000000n)])).slice(0, 2),
      money(transfers([moved('الصندوق', 'المصرف', 50000000n), moved('المصرف', 'صندوق 2', 1000050n)]))[1],
      money(transfers([moved('الصندوق', 'المصرف', 5000000n, { voided: true }), moved('المصرف', 'الصندوق', 5000000n, { reversal: true }), moved('أ', 'ب', 100n)]))[1],
      ...[1, 2, 3, 11, 100].map((count) => money(transfers(one, { count, total: 20000n }))[1]),
      money({ transfers: FAIL })[1],
      money({ flow: FAIL, transfers: FAIL }).slice(0, 2),
      money({}, THIS_MONTH).length,
    ],
    [
      ['لم يدخل الصناديق مال ولم يخرج منها في هذا اليوم، عدا التحويل بينها وأرصدة البداية.', 'وحُوِّل من «الصندوق» إلى «المصرف» 500,000 دينار.'],
      'وحُوِّل من «الصندوق» إلى «المصرف» 500,000 دينار ومن «المصرف» إلى «صندوق 2» 10,000.50 دينار.',
      'وحُوِّل من «الصندوق» إلى «المصرف» 50,000 دينار (أُلغي لاحقاً)، من «المصرف» إلى «الصندوق» 50,000 دينار (إلغاء تحويل)، ومن «أ» إلى «ب» 1 دينار.',
      'وحُوِّل من «أ» إلى «ب» 1 دينار وتحويل آخر بمبلغ 200 دينار.',
      'وحُوِّل من «أ» إلى «ب» 1 دينار وتحويلان آخران بمجموع 200 دينار.',
      'وحُوِّل من «أ» إلى «ب» 1 دينار و3 تحويلات أخرى بمجموع 200 دينار.',
      'وحُوِّل من «أ» إلى «ب» 1 دينار و11 تحويلاً آخر بمجموع 200 دينار.',
      'وحُوِّل من «أ» إلى «ب» 1 دينار و100 تحويل آخر بمجموع 200 دينار.',
      'وتعذّرت قراءة التحويل بين الصناديق.',
      ['تعذّرت قراءة حركة الصناديق.', 'ولا صناديق مسجّلة.'],
      3,
    ],
    'B9 التحويل: صندوقان بمبلغهما، وتحويلان، والملغى «أُلغي لاحقاً» وإلغاؤه «إلغاء تحويل»، وما بعد الحدّ 1 و2 و3 و11 و100، وتعذّره بعد حركةٍ قُرئت، وبعد حركةٍ تعذّرت لا يُكرَّر، وبلا تحويل لا جملة',
  );

  // B10 كلّ قراءة تعذّرت: لا رقم ولا صفر في أيّ قسم.
  const failed = story(
    facts({ ...THIS_MONTH, halls: FAIL, store: { stock: FAIL, counts: FAIL, month: FAIL }, sales: FAIL, top: FAIL, topQty: FAIL, money: { flow: FAIL, transfers: FAIL, boxes: FAIL, owed: FAIL } }),
  );
  t.same(
    failed.sections.map((s) => [s.key, s.sentences]),
    [
      ['halls', ['تعذّرت قراءة القاعات، فلا يُذكر هنا ما جرى فيها.']],
      ['store', ['تعذّرت قراءة المشتريات وإنتاج المعمل.', 'وتعذّرت قراءة مبلغ المشتريات والصرف إلى القاعات في هذا الشهر.', 'وتعذّرت قراءة رصيد المخزن.']],
      ['sales', ['تعذّرت قراءة المبيعات.']],
      ['money', ['تعذّرت قراءة حركة الصناديق.', 'وتعذّرت قراءة أرصدة الصناديق.', 'وتعذّرت قراءة الديون.']],
    ],
    'B10 كلّ قراءة تعذّرت: جملة «تعذّرت» لكلّ واحدة، ولا رقم',
  );
  t.ok(
    failed.sections.every((s) => s.sentences.every((sentence) => !/[0-9]/u.test(sentence))),
    'B10 ولا رقم في تقرير كلّه تعذّر',
  );
}

// ─── F: أجوبة القرّاء بالمحلّلات الحقيقية ← الحقائق ───────────────────────────────────────────────────────────────────

const NOW = '2026-11-17';
const nov = (d) => `2026-11-${String(d).padStart(2, '0')}`;
const oct = (d) => `2026-10-${String(d).padStart(2, '0')}`;
const range = (from, to) => {
  const out = [];
  for (let on = from; on <= to; on = new Date(Date.parse(`${on}T00:00:00Z`) + 86400000).toISOString().slice(0, 10)) out.push(on);
  return out;
};
const hday = (on, over) => ({
  on,
  flocks: 1,
  rounds: 1,
  rounds_expected: 1,
  placed: 0,
  live_start: 1000,
  dead: 0,
  culled: 0,
  sold: 0,
  count_diff: 0,
  live_end: 1000,
  feed_kg: null,
  feed_unweighed: 0,
  given_kg: '0.000',
  given_unweighed: 0,
  eggs_total: null,
  eggs_broken: null,
  hdep: null,
  gas: null,
  ...over,
});
const hmonth = (month, over) => ({
  month,
  days: 0,
  placed: 0,
  dead: 0,
  culled: 0,
  sold: 0,
  count_diff: 0,
  feed_kg: '0.000',
  feed_unweighed: 0,
  given_kg: '0.000',
  given_unweighed: 0,
  eggs_total: null,
  eggs_broken: null,
  hdep: null,
  live_end: 0,
  opened: 0,
  closed: 0,
  gas: 0,
  ...over,
});
const htotal = { days: 1, placed: 0, dead: 0, culled: 0, sold: 0, count_diff: 0, feed_kg: '0.000', feed_unweighed: 0, given_kg: '0.000', given_unweighed: 0, eggs_total: null, eggs_broken: null, hdep: null, live_now: 0, opened: 0, closed: 0, halls: 1, gas: 0 };

/** لاحم تشرين الثاني حتى 17: قاعتان ثمّ ثلاث بعد التسكين، ويوم 3 بلا جولة، وبيع يوم 10، وفرق عدّ يوم 12، وعلف يومَي 1 و10 وسطر بلا وزن يوم 5. */
function broilerDays() {
  return range(nov(1), NOW).map((on) => {
    const d = Number(on.slice(8));
    const flocks = d >= 4 ? 2 : 1;
    const noRound = d === 3;
    return hday(on, {
      flocks,
      rounds: noRound ? 0 : flocks,
      rounds_expected: flocks,
      placed: d === 3 ? 800 : d === 4 ? 1200 : 0,
      dead: noRound ? null : d % 3,
      culled: noRound ? null : d === 10 ? 1 : 0,
      sold: d === 10 ? 400 : 0,
      count_diff: d === 12 ? -5 : 0,
      live_start: 3000 - d,
      live_end: 2999 - d,
      feed_kg: d === 1 ? '1500.000' : d === 10 ? '250.500' : null,
      feed_unweighed: d === 5 ? 1 : 0,
    });
  });
}
const BROILER_EVENTS = [
  { on: oct(28), hall: 'قاعة 1', site: 'حقل ألف', type: 'vaccine', name: 'قديم' },
  { on: nov(2), hall: 'قاعة 1', site: 'حقل ألف', type: 'vaccine', name: 'نيوكاسل' },
  { on: nov(2), hall: 'قاعة 3', site: 'حقل باء', type: 'closed' },
  { on: nov(3), hall: 'قاعة 3', site: 'حقل باء', type: 'placed', birds: 800 },
  { on: nov(4), hall: 'قاعة 2', site: 'حقل ألف', type: 'placed', birds: 1200 },
  { on: nov(10), hall: 'قاعة 1', site: 'حقل ألف', type: 'sold', birds: 400, kg: '900.000' },
  { on: nov(10), hall: 'قاعة 2', site: 'حقل ألف', type: 'vaccine', name: 'نيوكاسل' },
  { on: nov(10), hall: 'قاعة 2', site: 'حقل ألف', type: 'weight', avg_g: '450.5' },
  { on: nov(12), hall: 'قاعة 1', site: 'حقل ألف', type: 'count_diff', birds: -5 },
];
/** بيّاض تشرين الثاني: قاعتان حتى 8 ثمّ واحدة، ويوم 17 بلا جولة، وبيض كلّ يوم مسجَّل، وبلا علف. */
function layerDays(over = () => ({})) {
  return range(nov(1), NOW).map((on) => {
    const d = Number(on.slice(8));
    const flocks = d <= 8 ? 2 : 1;
    const noRound = d === 17;
    return hday(on, {
      flocks,
      rounds: noRound ? 0 : flocks,
      rounds_expected: flocks,
      dead: noRound ? null : d === 2 || d === 3 ? 1 : 0,
      culled: noRound ? null : 0,
      live_start: 3000,
      live_end: 2992,
      eggs_total: noRound ? null : 2550,
      eggs_broken: noRound ? null : 3,
      hdep: noRound ? null : '85.14',
      ...over(d),
    });
  });
}
function historyRaw({ month = nov(1), broiler = {}, layer = {} } = {}) {
  return {
    today: NOW,
    month,
    prev: true,
    next: false,
    notes: [],
    kinds: [
      {
        kind: 'broiler',
        start: oct(1),
        days: broiler.days ?? broilerDays(),
        months: broiler.months ?? [
          hmonth(oct(1), { days: 31, dead: 10, live_end: 2000 }),
          hmonth(nov(1), { days: 17, placed: 2000, dead: 18, culled: 1, sold: 400, count_diff: -5, feed_kg: '1750.500', feed_unweighed: 1, live_end: 2982, opened: 2, closed: 1 }),
        ],
        total: htotal,
        events: broiler.events ?? BROILER_EVENTS,
      },
      {
        kind: 'layer',
        start: oct(1),
        days: layer.days ?? layerDays(),
        months: layer.months ?? [
          hmonth(oct(1), { days: 31, eggs_total: 70000, eggs_broken: 100, hdep: '80.00', live_end: 3000 }),
          hmonth(nov(1), { days: 17, dead: 2, eggs_total: 40800, eggs_broken: 48, hdep: '85.04', live_end: 2992, closed: 1 }),
        ],
        total: htotal,
        events: layer.events ?? [],
      },
    ],
  };
}

const sheetDay = (on, over = {}) => ({ on, dead: 0, gas: null, kerosene: null, eggsOut: null, eggsBalance: null, liveEnd: 100, ...over });
const sheet = (id, kind, hallName, siteName, from, to, days = {}) => ({
  flock: { id, kind, hallName, siteName },
  days: range(from, to).map((on) => sheetDay(on, days[on] ?? {})),
});
/**
 * الأوراق بغير ترتيب جدول الحقل ولا الترتيب الطبيعيّ؛ وقاعة 3 بفوجين في الشهر (أُغلق يوم 2 وسُكّن يوم 3)، وقاعة 9 حُذفت (ليست في جدول الحقل)؛ ويوم
 * الإغلاق حيّه صفر (close_flock يشطب الباقي بفرق عدّ في يومه).
 */
const SHEETS = [
  sheet('f-e', 'broiler', 'قاعة 9', 'حقل ألف', nov(1), NOW, { [nov(12)]: { dead: 1 } }),
  sheet('f-a', 'broiler', 'قاعة 1', 'حقل ألف', oct(25), NOW, { [oct(30)]: { dead: 7, gas: 9 }, [nov(1)]: { dead: 1 }, [nov(5)]: { gas: 2 }, [nov(6)]: { gas: 0 }, [nov(10)]: { dead: 1 } }),
  sheet('f-d', 'broiler', 'قاعة 3', 'حقل باء', nov(3), NOW, { [nov(10)]: { dead: 1 } }),
  sheet('f-b', 'broiler', 'قاعة 2', 'حقل ألف', nov(4), NOW, { [nov(10)]: { gas: 1 }, [nov(11)]: { dead: 2 } }),
  sheet('f-c', 'broiler', 'قاعة 3', 'حقل باء', oct(20), nov(2), { [oct(30)]: { dead: 5 }, [nov(1)]: { dead: 2 }, [nov(2)]: { liveEnd: 0 } }),
  sheet('f-l', 'layer', 'قاعة البيّاض', 'حقل البيض', nov(1), NOW, {
    ...Object.fromEntries(range(nov(1), NOW).map((on) => [on, { eggsBalance: 1000 + Number(on.slice(8)) }])),
    [nov(2)]: { dead: 1, eggsBalance: 1002 },
    [nov(5)]: { eggsOut: 360, eggsBalance: 1000 },
    [nov(7)]: { kerosene: 5, eggsBalance: 1007 },
    [nov(10)]: { eggsOut: 0, eggsBalance: 2000 },
    [NOW]: { eggsBalance: 4193 },
  }),
  sheet('f-l2', 'layer', 'قاعة البيّاض 2', 'حقل البيض', oct(1), nov(8), { [nov(3)]: { dead: 1, eggsBalance: 310 }, [nov(5)]: { eggsBalance: 300 }, [nov(8)]: { eggsBalance: 100, liveEnd: 0 } }),
];

const overviewRaw = (sites) => ({
  today: NOW,
  feed_items: [],
  sites: sites.map(([name, kind, halls], i) => ({
    id: `site-${i}`,
    name,
    kind,
    division_id: `division-${kind}`,
    can_manage: true,
    halls: halls.map((hall, j) => ({ id: `hall-${i}-${j}`, name: hall, flock: null, version: 1, capacity: null, sections: 1 })),
  })),
});
/** جدول الحقل بترتيب «رتّب القاعات»: حقل باء أوّلاً، وقاعة 2 قبل قاعة 1، وقاعة البيّاض 2 قبل قاعة البيّاض. */
const ORDER = overviewRaw([
  ['حقل باء', 'broiler', ['قاعة 3']],
  ['حقل ألف', 'broiler', ['قاعة 2', 'قاعة 1']],
  ['حقل البيض', 'layer', ['قاعة البيّاض 2', 'قاعة البيّاض']],
]);
/** قاعات جدول الحقل كلّها بحقولها وبترتيبه (HallsFacts.places). */
const PLACES = [
  { hall: 'قاعة 3', site: 'حقل باء' },
  { hall: 'قاعة 2', site: 'حقل ألف' },
  { hall: 'قاعة 1', site: 'حقل ألف' },
  { hall: 'قاعة البيّاض 2', site: 'حقل البيض' },
  { hall: 'قاعة البيّاض', site: 'حقل البيض' },
];

const monthRaw = (over = {}) => ({
  month: nov(1),
  from: nov(1),
  to: NOW,
  cash: { net: '170000', inflow: '270000', outflow: '100000' },
  project: {
    sales: { cost: null, count: 0, gross: null, revenue: '0' },
    expenses: { total: '0', categories: [] },
    purchases: { cash: '150000', count: 3, total: '450000', credit: '300000' },
    feed_issue: { cost: null, issues: 4 },
    production: { cost: null, batches: 2, output_kg: '2000.000' },
    ...over,
  },
  divisions: [],
});
const movesRaw = (inflow, outflow, count) => ({ from: nov(1), to: NOW, account: null, running: true, opening: '0', totals: { inflow, outflow, count }, closing: '0', days: [], rows: [], next: null });
const account = (name, closing, archived = false) => ({
  account_id: `acc-${name}`,
  name,
  kind: 'cash',
  archived,
  version: 1,
  has_opening: true,
  opening: '0',
  inflow: '0',
  outflow: '0',
  closing,
});
const CASH = {
  to: NOW,
  accounts: [account('الصندوق', '5460000'), account('صندوق قديم', '0', true), account('مصرف مؤرشف', '-300.50', true), account('محفظة', '0')],
  total: { opening: '0', inflow: '0', outflow: '0', closing: '5459699.50' },
};
const OWED = { to: NOW, divisions: [], project: { receivable: '739860', payable: '150000', parties_nonzero: 2, parties_all: 5 }, book_totals: [], books: { visible: 7, total: 7 } };
const reportRow = (label, revenue, qty = '1.000', unit = 'kg') => ({ key: `k-${label}`, qty, count: 1, label, base_unit: unit, ...(revenue === null ? {} : { money: { revenue } }) });
const reportRaw = (rows) => ({ to: NOW, from: nov(1), rows, birds: { rows: [], totals: { birds: 0, count: 0, money: { revenue: '0' }, net_kg: '0' } }, group: 'item', today: NOW, totals: { count: rows.length } });
/** story_counts لتشرين الثاني حتى يوم الخادم (0043): ثلاثة شراءات (اثنان بسعر)، وإكمال سعر شراءٍ أقدم بفرقه، ووجبتا إنتاج. */
const countsRaw = (over = {}) => ({
  from: nov(1),
  to: NOW,
  purchases: { count: 3, priced: 2, unpriced: 1, later: { count: 1, diff: '400000' } },
  mill: { exists: true, batches: 2, output_kg: '2000.000' },
  ...over,
});
/** وجهٌ من حركات التحويل (money_moves بصنف التحويل) بشكل الخادم: الخارج والداخل، والصندوق الآخر اسماً كما يرسله. */
const leg = (n, account, counter, inflow, outflow, over = {}) => ({
  seq: String(n),
  kind: 'transfer',
  note: null,
  class: 'transfer',
  doc_id: `t-${Math.ceil(n / 2)}`,
  doc_no: null,
  inflow,
  balance: null,
  move_id: `m-${n}`,
  on_date: nov(15),
  outflow,
  voucher: 'transfer',
  category: null,
  doc_kind: 'cash_transfer',
  entry_id: null,
  party_id: null,
  reversed: false,
  reverses: null,
  account_id: `acc-${account}`,
  party_name: null,
  voucher_id: `t-${Math.ceil(n / 2)}`,
  account_name: account,
  counter_account: counter,
  ...over,
});
const transfersRaw = (rows, totals) => ({ from: nov(1), to: NOW, account: null, running: false, opening: null, totals, closing: null, days: [], rows, next: null });
/** تحويلان يوم 15 (الثاني أُلغي يوم 16 فله وجها إلغاء) في صفحة واحدة. */
const TRANSFERS = transfersRaw(
  [
    leg(1, 'الصندوق', 'المصرف', '0', '200000'),
    leg(2, 'المصرف', 'الصندوق', '200000', '0'),
    leg(3, 'الصندوق', 'المصرف', '0', '50000', { reversed: true }),
    leg(4, 'المصرف', 'الصندوق', '50000', '0', { reversed: true }),
    leg(5, 'المصرف', 'الصندوق', '0', '50000', { reverses: 'm-4', on_date: nov(16) }),
    leg(6, 'الصندوق', 'المصرف', '50000', '0', { reverses: 'm-3', on_date: nov(16) }),
  ],
  { inflow: '300000', outflow: '300000', count: 6 },
);

function mapperSuite(m, p, t) {
  const STORE = fixture('store-colors-0040.json');
  const SALES = fixture('sales-0033.json');
  const BIRDS = fixture('bird-sales-contract.json');
  const salesOf = (raw) => ({ ...p.parseSalesOverview(raw), birds: p.parseBirdSalesSection(raw.birds) });
  const totals = (raw) => p.parseMoneyMoves(raw).totals;
  const answers = (over = {}) => ({
    mode: 'month',
    from: nov(1),
    to: NOW,
    today: NOW,
    monthLabel: 'تشرين الثاني 2026',
    history: read(p.parseHallsHistory(historyRaw())),
    sheets: read(SHEETS),
    stock: read(p.parseDayBalanceSections(clone(STORE.day_balance_sections))),
    counts: read(p.parseStoryCounts(countsRaw())),
    month: read(p.parseMonthSummary(monthRaw())),
    sales: read(salesOf(clone(SALES.sales_overview.owner))),
    top: read(p.parseSalesReport(clone(SALES.sales_report.owner_item))),
    flow: read({ all: totals(movesRaw('620000', '550000', 9)), transfer: totals(movesRaw('200000', '200000', 2)), opening: totals(movesRaw('150000', '0', 1)) }),
    transfers: read(p.parseMoneyMoves(clone(TRANSFERS))),
    boxes: read(p.parseCashBalances(clone(CASH))),
    owed: read(p.parseAccountsSummary(clone(OWED))),
    order: read(p.parseOverview(clone(ORDER))),
    ...over,
  });
  const day = (on, over = {}) => answers({ mode: 'day', from: on, to: on, month: null, counts: read(p.parseStoryCounts(countsRaw({ from: on, to: on }))), ...over });
  const kindsOf = (f) => (f.halls.ok ? f.halls.value.kinds : null);
  const place = (rows) => rows.map((row) => `${row.hall}|${row.value}`);

  // F1 الشهر: سطر الشهر كما قاله الخادم، والجولات والمنتظرة مجموع الأيّام، والأفواج أكبرها، والعلف والبيض «لم يُسجَّل» ما لم يُسجَّل في يوم.
  const month = m.storyFacts(answers());
  const [br, ly] = kindsOf(month);
  t.same(
    [br.kind, br.flocks, br.placed, br.opened, br.closed, br.liveEnd, br.dead, br.culled, br.rounds, br.roundsExpected, br.feedKg, br.feedUnweighed, br.sold, br.countDiff, br.eggsTotal, br.hdep],
    ['broiler', 2, 2000, 2, 1, 2982, 18, 1, 30, 31, 1750500n, 1, 400, -5, null, null],
    'F1 لاحم الشهر: سطر الشهر (الهلاكات والبيع والعلف والحيّ والدورات) والجولات مجموع الأيّام والأفواج أكبرها',
  );
  t.same(
    [ly.kind, ly.flocks, ly.rounds, ly.roundsExpected, ly.feedKg, ly.eggsTotal, ly.eggsBroken, ly.hdep, ly.closed],
    ['layer', 2, 24, 25, null, 40800, 48, 8504n, 1],
    'F1 بيّاض الشهر: العلف غير المسجَّل في أيّ يوم null (سطر الشهر يقول 0.000)، والبيض ونسبته من سطر الشهر',
  );
  t.same(
    [place(br.events.placed), br.events.closed.map((r) => r.hall), br.events.vaccines.map((v) => `${v.hall}|${v.name}`), br.events.weights.map((w) => w.avgG), br.events.soldKg],
    [['قاعة 3|800', 'قاعة 2|1200'], ['قاعة 3'], ['قاعة 2|نيوكاسل', 'قاعة 1|نيوكاسل'], [4505n], 900000n],
    'F1 أحداث الشهر وحده (لقاح تشرين الأوّل خارجها)، والتسكين واللقاحات بترتيب جدول الحقل (الخادم يرسل اللقاحات بالأسماء حرفاً بحرف، مراجعة ق)',
  );

  // F2 الأوراق: هلاكات كلّ قاعة في المدّة وحدها (القاعة بفوجين سطر واحد، والصفر لا يُذكر)، والغاز والكاز والتسويق المسجَّل وحده، والرصيد آخر المدّة.
  t.same(
    [place(br.sheets.value.deadByHall), br.sheets.value.gas, br.sheets.value.kerosene, br.sheets.value.eggsOut, br.sheets.value.balances],
    [['قاعة 3|3', 'قاعة 2|2', 'قاعة 1|2', 'قاعة 9|1'], 3, null, null, []],
    'F2 لاحم الشهر من الأوراق: قاعة 3 بفوجيها سطر واحد، وقاعة 9 المحذوفة بعد جدول الحقل، والغاز مجموع المسجَّل (والصفر المسجَّل يُعدّ)، والكاز null',
  );
  t.same(
    [place(ly.sheets.value.deadByHall), ly.sheets.value.gas, ly.sheets.value.kerosene, ly.sheets.value.eggsOut, place(ly.sheets.value.balances)],
    [['قاعة البيّاض 2|1', 'قاعة البيّاض|1'], null, 5, 360, ['قاعة البيّاض|4193']],
    'F2 بيّاض الشهر: التسويق المسجَّل (والصفر المسجَّل)، والرصيد آخر المدّة للفوج القائم فيه وحده',
  );
  t.same(
    [br.sheets.value.liveHalls, ly.sheets.value.liveHalls, kindsOf(m.storyFacts(day(nov(2))))[0].sheets.value.liveHalls, kindsOf(m.storyFacts(day(nov(8))))[1].sheets.value.liveHalls],
    [4, 1, 2, 1],
    'F2 القاعات بطير حيّ آخر يوم المدّة: آخر الشهر (قاعة 3 بفوجيها واحدة، والبيّاض 2 أُغلق قبل آخره)، ويوم إغلاق قاعة 3 وقاعة البيّاض 2 بلاهما (عدد أفواج اليوم يعدّهما)',
  );

  // F3 اليوم: صفّه وأحداثه وأوراقه وحدها.
  const d10 = kindsOf(m.storyFacts(day(nov(10))));
  t.same(
    [d10.length, d10[0].flocks, d10[0].dead, d10[0].culled, d10[0].rounds, d10[0].feedKg, d10[0].sold, d10[0].liveEnd, d10[0].opened, d10[0].events.vaccines.map((v) => v.hall), d10[0].events.soldKg],
    [2, 2, 1, 1, 2, 250500n, 400, 2989, 0, ['قاعة 2'], 900000n],
    'F3 يومٌ: صفّه، وأحداثه وحده',
  );
  t.same([place(d10[0].sheets.value.deadByHall), d10[0].sheets.value.gas], [['قاعة 3|1', 'قاعة 1|1'], 1], 'F3 أوراق اليوم وحده (قاعة 2 بلا هلاكات لا تُذكر)');
  const d5 = kindsOf(m.storyFacts(day(nov(5))))[1];
  t.same([place(d5.sheets.value.balances), d5.sheets.value.eggsOut, d5.sheets.value.kerosene], [['قاعة البيّاض 2|300', 'قاعة البيّاض|1000'], 360, null], 'F3 رصيد البيض يوم 5 للقاعتين القائمتين فيه بترتيب جدول الحقل');
  const d3 = kindsOf(m.storyFacts(day(nov(3))))[0];
  t.same([d3.rounds, d3.roundsExpected, d3.dead, d3.culled, d3.placed, d3.opened, place(d3.events.placed)], [0, 1, 0, 0, 800, 1, ['قاعة 3|800']], 'F3 يومٌ بلا جولة: صفر جولات (الجملة «غير معروفة») والتسكين بقاعته');

  // F4 ترتيب القاعات: جدول الحقل، والغائب بعده بالأرقام، وبلا جدول الحقل بالأرقام كلّها.
  t.same(
    place(kindsOf(m.storyFacts(answers({ order: FAIL })))[0].sheets.value.deadByHall),
    ['قاعة 1|2', 'قاعة 2|2', 'قاعة 9|1', 'قاعة 3|3'],
    'F4 جدول الحقل تعذّر: الحقول ثمّ القاعات بأرقام الأسماء (والترتيب ليس رقماً يُقال عنه «تعذّر»)',
  );
  const compare = m.placeOrder(read(p.parseOverview(clone(ORDER))));
  const refs = [
    { hall: 'قاعة 10', site: 'حقل ألف' },
    { hall: 'قاعة 1', site: 'حقل ألف' },
    { hall: 'قاعة 2', site: 'حقل ألف' },
    { hall: 'قاعة 3', site: 'حقل باء' },
    { hall: 'قاعة 9', site: 'حقل ألف' },
  ];
  t.same(
    [[...refs].sort(compare).map((r) => r.hall), [...refs].sort(m.placeOrder(FAIL)).map((r) => r.hall)],
    [
      ['قاعة 3', 'قاعة 2', 'قاعة 1', 'قاعة 9', 'قاعة 10'],
      ['قاعة 1', 'قاعة 2', 'قاعة 9', 'قاعة 10', 'قاعة 3'],
    ],
    'F4 placeOrder: الحاضرة بموضعها والغائبة بعدها بأرقام الأسماء (9 قبل 10)',
  );
  t.same(
    [m.storyFacts(answers()).halls.value.places, m.storyFacts(answers({ order: FAIL })).halls.value.places],
    [PLACES, []],
    'F4 قاعات جدول الحقل كلّها بحقولها وبترتيبه لتسمية القاعة بحقلها (مراجعة ق)، وجدول الحقل تعذّر: لا شيء',
  );

  // F5 الجواب لا يُصدَّق: لشهر غير شهر المدّة، أو أيّام بفوج بلا سطر شهرها؛ والنوع بلا فوج قائم في المدّة غائب.
  t.same(
    [
      m.storyFacts(answers({ history: read(p.parseHallsHistory(historyRaw({ month: oct(1) }))) })).halls,
      m.storyFacts(answers({ history: read(p.parseHallsHistory(historyRaw({ layer: { months: [hmonth(oct(1), {})] } }))) })).halls,
      m.storyFacts(answers({ history: FAIL })).halls,
    ],
    [FAIL, FAIL, FAIL],
    'F5 شهرٌ غير شهر المدّة، وشهرٌ بلا سطره، وقراءة تعذّرت: القاعات تعذّرت كلّها',
  );
  const closedLayer = layerDays(() => ({ flocks: 0, rounds: 0, rounds_expected: 0, dead: null, culled: null, eggs_total: null, eggs_broken: null, hdep: null }));
  const gone = m.storyFacts(answers({ history: read(p.parseHallsHistory(historyRaw({ layer: { days: closedLayer } }))) })).halls;
  t.same([gone.ok, gone.value.any, gone.value.kinds.map((k) => k.kind)], [true, true, ['broiler']], 'F5 نوعٌ بلا فوج قائم في المدّة غائب، والمنشأة لها فوج');
  const empty = { today: NOW, month: nov(1), prev: false, next: false, notes: [], kinds: [] };
  t.same(m.storyFacts(answers({ history: read(p.parseHallsHistory(empty)) })).halls, read({ any: false, kinds: [], places: PLACES }), 'F5 المنشأة بلا فوج قطّ');
  const noEggs = layerDays(() => ({ eggs_total: null, eggs_broken: null, hdep: null }));
  const quiet = kindsOf(m.storyFacts(answers({ history: read(p.parseHallsHistory(historyRaw({ layer: { days: noEggs, months: [hmonth(nov(1), { eggs_total: 0, eggs_broken: 0, hdep: null })] } }))) })))[1];
  t.same([quiet.eggsTotal, quiet.eggsBroken, quiet.hdep], [null, null, null], 'F5 بيضٌ لم يُسجَّل في أيّ يوم: null لا صفر سطر الشهر');

  // F6 المخزن والمبيعات والمال.
  const all = m.storyFacts(answers());
  t.same(
    [all.store.stock.value.out.map((r) => r.name), all.store.stock.value.low.map((r) => `${r.name}|${r.qty}|${r.unit}`)],
    [['برمكس انتاجي', 'ملح', 'علف بادئ'], ['ذرة|50000|kg']],
    'F6 النافدة والقليلة بحالة الخادم وبترتيب أقسامه',
  );
  t.same(
    [all.store.month.value, m.storyFacts(answers({ month: read(p.parseMonthSummary(monthRaw({ production: null, feed_issue: null }))) })).store.month.value, m.storyFacts(day(nov(10))).store.month],
    [
      { purchases: { count: 3, total: 45000000n, cash: 15000000n, credit: 30000000n }, production: { batches: 2, outputKg: 2000000n }, feedIssues: 4 },
      { purchases: { count: 3, total: 45000000n, cash: 15000000n, credit: 30000000n }, production: null, feedIssues: null },
      null,
    ],
    'F6 مبلغ مشتريات الشهر وصرفه من خلاصة الشهر (وبلا صرف ولا دفعة null)، وعددها وإنتاجه منها لخادمٍ قبل 0043 وحده (بعدها من story_counts)، ولا شيء منها في اليوم',
  );
  t.same(
    [all.sales.value, m.storyFacts(answers({ sales: read(salesOf(clone(BIRDS.sales_overview))) })).sales.value.birds],
    [
      { items: { count: 7, voided: 0, money: { revenue: 87136000n, cash: 13150000n, credit: 73986000n, open: 73986000n } }, birds: { count: 0, voided: 0, birds: 0, netKg: 0n, money: { revenue: 0n, paidNow: 0n, credit: 0n } } },
      { count: 1, voided: 1, birds: 1800, netKg: 4100000n, money: { revenue: 1121454600n, paidNow: 500000000n, credit: 621454600n } },
    ],
    'F6 مجاميع المبيعات: الموادّ بالباقي الآن، والطيور بعددها ووزنها',
  );
  const top = (rows) => m.storyFacts(answers({ top: read(p.parseSalesReport(reportRaw(rows))) })).top.value.map((r) => `${r.label}|${r.revenue}`);
  t.same(
    [
      all.top.value.map((r) => `${r.label}|${r.qty}|${r.unit}|${r.revenue}`),
      top([reportRow('أ', null), reportRow('ب', '100'), reportRow('تبن', '300'), reportRow('بيض', '300'), reportRow('أرز', '300')]),
      top([reportRow('بلا مبلغ', null), reportRow('صغير', '1')]),
    ],
    [
      ['علف بادئ|1075500|kg|75101400', 'علف نامي|110000|kg|6484600', 'كاز|35000|L|3000000'],
      ['أرز|30000', 'بيض|30000', 'تبن|30000'],
      ['صغير|100', 'بلا مبلغ|null'],
    ],
    `F6 أكثر الموادّ بيعاً: أوّل ${m.TOP_ITEMS} بالمبلغ، والتعادل بالاسم، وبلا مبلغ بعد كلّ مبلغ`,
  );
  t.same(
    [all.money.flow.value, all.money.boxes.value, all.money.owed.value],
    [
      { inflow: 27000000n, outflow: 35000000n, excluded: true },
      { total: 545969950n, boxes: [{ name: 'الصندوق', closing: 546000000n }, { name: 'مصرف مؤرشف', closing: -30050n }, { name: 'محفظة', closing: 0n }] },
      { receivable: 73986000n, payable: 15000000n },
    ],
    'F6 حركة الصناديق كلّها ناقص التحويل والبداية، والمؤرشف بصفر لا يُذكر (والمؤرشف برصيد يُذكر، والقائم بصفر يُذكر)، ولنا وعلينا',
  );
  const zero = totals(movesRaw('0', '0', 0));
  const excludedOf = (transfer, opening) => m.storyFacts(answers({ flow: read({ all: totals(movesRaw('620000', '550000', 9)), transfer, opening }) })).money.flow.value.excluded;
  t.same(
    [excludedOf(zero, zero), excludedOf(totals(movesRaw('200000', '200000', 2)), zero), excludedOf(zero, totals(movesRaw('150000', '0', 1))), excludedOf(zero, totals(movesRaw('0', '150000', 1)))],
    [false, true, true, true],
    'F6 «عدا التحويل وأرصدة البداية» حين كان في المدّة شيء منهما وحده: لا شيء، وتحويل، ورصيد بداية داخل، ورصيد بداية خارج',
  );
  t.same(
    [m.storyFacts(answers({ flow: FAIL })).money.flow, m.storyFacts(answers({ stock: FAIL, counts: FAIL, sales: FAIL, top: FAIL, boxes: FAIL, owed: FAIL, month: FAIL })).store],
    [FAIL, { stock: FAIL, counts: FAIL, month: FAIL }],
    'F6 كلّ قراءة تعذّرت تبقى «تعذّرت»',
  );

  // F8 النافدة ما دخلت (0043، entered): الصفّ بلا entered (خادم قبل 0043) داخلٌ كما كان، وما لم يدخل (false) لا يُذكر نافداً ولو رصيده صفر، والقليلة كما
  // هي؛ وnull أو غير المنطقيّ خطأ شكل (الرصيد تعذّر، لا نافدةٌ بلا دليل).
  const withEntered = (names, value) => {
    const raw = clone(STORE.day_balance_sections);
    for (const section of raw.sections) for (const row of section.rows) if (names.includes(row.name)) row.entered = value;
    return raw;
  };
  const stockOf = (raw) => m.storyFacts(answers({ stock: read(p.parseDayBalanceSections(raw)) })).store.stock.value;
  const OUTS = ['برمكس انتاجي', 'ملح', 'علف بادئ'];
  t.same(
    [
      stockOf(clone(STORE.day_balance_sections)).out.map((r) => r.name),
      stockOf(withEntered(['ملح'], false)).out.map((r) => r.name),
      stockOf(withEntered(OUTS, true)).out.map((r) => r.name),
      stockOf(withEntered(OUTS, false)).out.map((r) => r.name),
      stockOf(withEntered(['ذرة', ...OUTS], false)).low.map((r) => r.name),
    ],
    [OUTS, ['برمكس انتاجي', 'علف بادئ'], OUTS, [], ['ذرة']],
    'F8 النافدة: بلا entered كما كان، والملح لم يدخل فخارجها، وكلّها داخلة، وكلّها لم تدخل، والقليلة لا تُصفّى بـentered',
  );
  const shapeOf = (fn) => {
    try {
      fn();
      return 'ok';
    } catch (error) {
      return error.message;
    }
  };
  t.same(
    [null, 'yes', 1, true].map((value) => shapeOf(() => p.parseDayBalanceSections(withEntered(['ملح'], value)))),
    ['row_shape:entered', 'row_shape:entered', 'row_shape:entered', 'ok'],
    'F8 entered: null والنصّ والرقم خطأ شكل، والمنطقيّ يُقرأ',
  );

  // F9 عدد الشراء والإنتاج (story_counts، 0043): جواب المدّة نفسها وحده (جوابٌ لمدّة أخرى تعذّر)، والمعمل null بلا معمل، والفرق المقنَّع null، والمحلّل
  // صارم.
  const countsOf = (raw) => m.storyFacts(answers({ counts: read(p.parseStoryCounts(raw)) })).store.counts;
  const COUNTED = { count: 3, priced: 2, unpriced: 1, later: { count: 1, diff: 40000000n } };
  t.same(
    [
      countsOf(countsRaw()),
      countsOf(countsRaw({ mill: { exists: false, batches: null, output_kg: null } })),
      countsOf(countsRaw({ purchases: { count: 0, priced: 0, unpriced: 0, later: { count: 2, diff: null } }, mill: { exists: true, batches: 0, output_kg: '0' } })),
      countsOf(countsRaw({ from: oct(1) })),
      countsOf(countsRaw({ to: nov(16) })),
      m.storyFacts(answers({ counts: FAIL })).store.counts,
      m.storyFacts(day(nov(10))).store.counts,
    ],
    [
      read({ purchases: COUNTED, mill: { batches: 2, outputKg: 2000000n } }),
      read({ purchases: COUNTED, mill: null }),
      read({ purchases: { count: 0, priced: 0, unpriced: 0, later: { count: 2, diff: null } }, mill: { batches: 0, outputKg: 0n } }),
      FAIL,
      FAIL,
      FAIL,
      read({ purchases: COUNTED, mill: { batches: 2, outputKg: 2000000n } }),
    ],
    'F9 story_counts: الشهر، وبلا معمل null، والقناع null والمعمل بلا إنتاج صفر، وجوابٌ يبدأ أو ينتهي بغير المدّة تعذّر، وقراءة تعذّرت، واليوم بجواب يومه',
  );
  t.same(
    [
      countsRaw(),
      countsRaw({ purchases: { count: 3, priced: 2, unpriced: 2, later: { count: 0, diff: '0' } } }),
      countsRaw({ purchases: { count: 3, priced: 2, unpriced: 1, later: { count: 0 } } }),
      countsRaw({ purchases: { count: 3, priced: 2, unpriced: 1, later: { count: null, diff: '0' } } }),
      countsRaw({ purchases: { count: -1, priced: 0, unpriced: 0, later: { count: 0, diff: '0' } } }),
      countsRaw({ mill: { exists: true, batches: null, output_kg: null } }),
      countsRaw({ mill: { exists: null, batches: 0, output_kg: '0' } }),
      countsRaw({ from: '2026-11-1' }),
    ].map((raw) => shapeOf(() => p.parseStoryCounts(raw))),
    ['ok', 'row_shape:purchases', 'row_shape:diff', 'row_shape:count', 'row_shape:count', 'row_shape:batches', 'row_shape:exists', 'row_shape:from'],
    'F9 محلّل story_counts صارم: بسعر + بلا سعر = العدد، وdiff حاضر (null للقناع وحده)، والعدد صحيح غير سالب، والمعمل الموجود بلا وجبات خطأ، والتاريخ بشكله',
  );

  // F10 التحويل بين الصناديق (0043): الوجه الخارج سطره بصندوقيه ومبلغه، والملغى وإلغاؤه بعلامتيهما، وما بعد حدّ القراءة عدداً (نصف الحركات) ومجموعاً (الخارج
  // ناقص ما قُرئ) من المجاميع، والجواب الذي لا يتّسق قراءةٌ تعذّرت.
  const transfersOf = (raw) => m.storyFacts(answers({ transfers: read(p.parseMoneyMoves(raw)) })).money.transfers;
  const moved = (from, to, amount, voided = false, reversal = false) => ({ from, to, amount, voided, reversal });
  const pair = TRANSFERS.rows.slice(0, 2);
  t.same(
    [
      transfersOf(clone(TRANSFERS)),
      transfersOf(transfersRaw(pair, { inflow: '1200000', outflow: '1200000', count: 8 })),
      transfersOf(transfersRaw([], { inflow: '0', outflow: '0', count: 0 })),
      transfersOf(transfersRaw([leg(1, 'الصندوق', { id: 'acc-x', name: 'المصرف' }, '0', '200000'), leg(2, 'المصرف', 'الصندوق', '200000', '0')], { inflow: '200000', outflow: '200000', count: 2 })),
      transfersOf(transfersRaw(pair, { inflow: '300000', outflow: '300000', count: 5 })),
      transfersOf(transfersRaw(TRANSFERS.rows.slice(0, 4), { inflow: '300000', outflow: '300000', count: 2 })),
      transfersOf(transfersRaw(pair, { inflow: '300000', outflow: '300000', count: 2 })),
      transfersOf(transfersRaw(pair, { inflow: '200000', outflow: '200000', count: 4 })),
      transfersOf(transfersRaw([], { inflow: '200000', outflow: '200000', count: 2 })),
      transfersOf(transfersRaw([{ ...pair[0], counter_account: null }, pair[1]], { inflow: '200000', outflow: '200000', count: 2 })),
      m.storyFacts(answers({ transfers: FAIL })).money.transfers,
    ],
    [
      read({ lines: [moved('الصندوق', 'المصرف', 20000000n), moved('الصندوق', 'المصرف', 5000000n, true), moved('المصرف', 'الصندوق', 5000000n, false, true)], rest: null }),
      read({ lines: [moved('الصندوق', 'المصرف', 20000000n)], rest: { count: 3, total: 100000000n } }),
      read({ lines: [], rest: null }),
      read({ lines: [moved('الصندوق', 'المصرف', 20000000n)], rest: null }),
      FAIL,
      FAIL,
      FAIL,
      FAIL,
      FAIL,
      FAIL,
      FAIL,
    ],
    'F10 التحويل: الصفحة كلّها، وما بعد الحدّ، ولا تحويل، والصندوق الآخر كائناً؛ ولا يتّسق: حركات بعدد فرديّ، وسطورٌ أكثر من التحويلات، ومبلغٌ بلا باقٍ، وباقٍ بلا مبلغ، وباقٍ بلا سطر مقروء، ووجهٌ خارج بلا صندوق آخر، وقراءة تعذّرت',
  );

  // F11 أكثرها بالكمية (0043): بين موادّ وحدة أوّلها بالمبلغ وحدها (لا تُقارَن كمية بالكيلو بكمية باللتر، وما بلا كمية خارجها)، والتعادل بترتيب المبلغ،
  // وفارغة حين طابق ترتيبُها بالكمية ترتيبَها بالمبلغ.
  const byQty = (rows) => m.storyFacts(answers({ top: read(p.parseSalesReport(reportRaw(rows))) })).topQty.value.map((r) => `${r.label}|${r.qty}|${r.unit}`);
  t.same(
    [
      byQty([reportRow('ذرة', '300000', '300.000'), reportRow('نخالة', '80000', '1200.000')]),
      byQty([reportRow('ذرة', '300000', '1200.000'), reportRow('نخالة', '80000', '300.000')]),
      byQty([reportRow('كاز', '500000', '35.000', 'L'), reportRow('ذرة', '300000', '300.000'), reportRow('نخالة', '80000', '1200.000'), reportRow('زيت', '1000', '900.000', 'L')]),
      byQty([reportRow('أ', '100', '5.000'), reportRow('ب', '90', '5.000'), reportRow('ج', '80', '7.000')]),
      byQty([reportRow('أ', '400', '1.000'), reportRow('ب', '300', '2.000'), reportRow('ج', '200', '3.000'), reportRow('د', '100', '4.000')]),
      byQty([reportRow('بلا كمية', '500', null), reportRow('ذرة', '300', '1.000'), reportRow('نخالة', '200', '2.000')]),
      byQty([reportRow('أ', '400', '9.000'), reportRow('ب', '300', '8.000'), reportRow('ج', '200', '7.000'), reportRow('د', '100', '10.000')]),
      byQty([]),
      m.storyFacts(answers({ top: FAIL })).topQty,
    ],
    [
      ['نخالة|1200000|kg', 'ذرة|300000|kg'],
      [],
      ['زيت|900000|L', 'كاز|35000|L'],
      ['ج|7000|kg', 'أ|5000|kg', 'ب|5000|kg'],
      ['د|4000|kg', 'ج|3000|kg', 'ب|2000|kg'],
      ['نخالة|2000|kg', 'ذرة|1000|kg'],
      ['د|10000|kg', 'أ|9000|kg', 'ب|8000|kg'],
      [],
      FAIL,
    ],
    'F11 بالكمية: خالف المبلغ، وطابقه (فارغة)، والوحدة وحدة أوّلها بالمبلغ (اللتر وحده)، والتعادل بالمبلغ، وأربعٌ أوّلها ثلاث، وبلا كمية خارجها، ورابعةٌ بالمبلغ أولى بالكمية، ولا مبيعات، وتعذّرت',
  );

  // F12 «أكثر ما بيع» بعد المرتجع (0046: المبلغ صافٍ بعده): ما رجع منه مثلُ ما بيع (صافٍ صفر) أو أكثر (سالب) لا يُذكر بالمبلغ ولا بالكمية، وما لم يرجع منه
  // شيء كما كان (ولو بلا ثمن)، وصفٌّ من خادمٍ قبل 0046 (بلا أجزاء) كما كان؛ وعيّنة 0046 الحقيقية بصافي كلّ مادّة.
  const partsRow = (label, sales, returns, qty) => ({ key: `k-${label}`, qty, count: 1, label, base_unit: 'kg', money: { sales, returns, revenue: String(Number(sales) - Number(returns)), discount: '0' } });
  const afterReturns = [partsRow('أ', '500000', '0', '10.000'), partsRow('ب', '90000', '90000', '900.000'), partsRow('ج', '20000', '50000', '800.000'), partsRow('د', '100000', '40000', '20.000'), partsRow('و', '0', '0', '5.000')];
  t.same(
    [
      top(afterReturns),
      byQty(afterReturns),
      top([reportRow('هـ', '70000'), partsRow('أ', '500000', '0', '10.000')]),
      m.storyFacts(answers({ top: read(p.parseSalesReport(clone(fixture('sales-0046.json').sales_report.item))) })).top.value.map((r) => `${r.label}|${r.revenue}`),
    ],
    [
      ['أ|50000000', 'د|6000000', 'و|0'],
      ['د|20000|kg', 'أ|10000|kg', 'و|5000|kg'],
      ['أ|50000000', 'هـ|7000000'],
      ['علف بادئ|10300000', 'علف ناهي|7000000', 'علف نامي|2160000'],
    ],
    'F12 بعد المرتجع: ما رجع كلّه أو أكثر خارج أكثرها بيعاً وبالكمية، وبلا مرتجع كما كان ولو بلا ثمن، وصفّ ما قبل 0046 كما كان، والعيّنة الحقيقية بالصافي',
  );
  // F12 والكمية صافيةٌ بعد المرتجع أيضاً، و«ما بيع» (sold) بالمبلغ وحده (مراجعة 0046 UB2-2): مادّةٌ صافي مبلغها موجب وصافي كميتها صفر أو سالب تُذكر بمبلغها
  // وحده، ولا تدخل «بالكمية». يصنعها الخادم (sales_report بالمادّة: qty = كمية فواتير المدّة − كمية مرتجعاتها، والمرتجع بسعر فاتورته): بيع 100 كغم ذرة في
  // المدّة بـ90,000 ورجع 150 كغم من فاتورة قبلها بسعر أدنى (30,000)، فالصافي 60,000 دينار و-50 كغم؛ وشعيرٌ رجع منه ما بيع (40 كغم) بربع ثمنه، فـ0 كغم.
  const netQty = [partsRow('ذرة', '90000', '30000', '-50.000'), partsRow('شعير', '40000', '10000', '0.000'), partsRow('نخالة', '20000', '0', '100.000'), partsRow('تبن', '10000', '0', '300.000')];
  const netFacts = m.storyFacts(answers({ top: read(p.parseSalesReport(reportRaw(netQty))) }));
  t.same(
    [
      netFacts.top.value.map((r) => `${r.label}|${r.qty}|${r.unit}|${r.revenue}`),
      byQty(netQty),
      m.buildStory(netFacts, m.eggsPhrase).sections.find((s) => s.key === 'sales')?.sentences.filter((s) => s.startsWith('وأكثر ما بيع') || s.startsWith('وبالكمية')),
    ],
    [
      ['ذرة|null|null|6000000', 'شعير|null|null|3000000', 'نخالة|100000|kg|2000000'],
      ['تبن|300000|kg', 'نخالة|100000|kg'],
      ['وأكثر ما بيع: ذرة (60,000 دينار)، شعير (30,000 دينار)، ونخالة (100 كغم، 20,000 دينار).', 'وبالكمية: تبن (300 كغم) ونخالة (100 كغم).'],
    ],
    'F12 صافي الكمية صفرٌ أو سالب: المادّة بمبلغها وحده (لا «-50 كغم» ولا «0 كغم»)، وخارج «بالكمية»',
  );

  // F7 الطرفان معاً: الجمل من أجوبة القرّاء.
  const story = m.buildStory(month, m.eggsPhrase);
  t.same(
    story.sections.map((s) => [s.key, s.sentences]).slice(0, 2),
    [
      [
        'broiler',
        [
          'بدأت في هذا الشهر دورتان، وسُكّن فيه 2,000 طير.',
          'وهلك 19 طيراً (نفق 18 واستُبعد 1) في 4 قاعات، أكثرها قاعة 3 (3 طيور).',
          'وبقيت جولة واحدة من 31 جولة منتظرة في أيّام هذا الشهر بلا تسجيل، فهلاكاتها غير معدودة.',
          'وصافي العلف المرسل إلى القاعات 1.7505 طن.',
          'وبقي خارج هذا الرقم سطر علف واحد بلا وزن.',
          'وسُجّل من الغاز 3 قناني.',
          'وبيع 400 طير بوزن صافٍ 900 كغم.',
          'وصُحّح العدد بنقص 5 طيور.',
          'وأُغلقت دورة واحدة.',
          'وسُجّل تأشيرا لقاح.',
          'وفي 17/11/2026 كان في القاعات 2,982 طيراً.',
        ],
      ],
      [
        'layer',
        [
          'لم تبدأ في هذا الشهر دورة جديدة.',
          'ونفق طائران في قاعتين، في كلٍّ منهما طير واحد.',
          'وبقيت جولة واحدة من 25 جولة منتظرة في أيّام هذا الشهر بلا تسجيل، فهلاكاتها غير معدودة.',
          'ولم يُرسَل إلى القاعات علف.',
          'وسُجّل من الكاز 5 لترات.',
          'وإنتاج البيض 113 كارتوناً و4 طبقات، بنسبة إنتاج 85.04٪، والمكسور منه طبقة واحدة و18 بيضة.',
          'وسُوِّق كارتون واحد.',
          'ورصيد البيض اليوم في قاعة البيّاض: 11 كارتوناً و7 طبقات و23 بيضة.',
          'وأُغلقت دورة واحدة.',
          'وفي 17/11/2026 كان في القاعات 2,992 طيراً.',
        ],
      ],
    ],
    'F7 الشهر الجاري من الأجوبة إلى الجمل: اللاحم ثمّ البيّاض',
  );
  t.same(
    m.buildStory(m.storyFacts(day(nov(10))), m.eggsPhrase).sections[0].sentences,
    [
      'كان في القاعات في آخر اليوم 2,989 طيراً في 4 قاعات.',
      'وهلك طائران (نفق 1 واستُبعد 1) في قاعتين، في كلٍّ منهما طير واحد.',
      'وصافي العلف المرسل إلى القاعات 250.5 كغم.',
      'وسُجّل من الغاز قنينة واحدة.',
      'وبيع 400 طير بوزن صافٍ 900 كغم.',
      'وأُعطي لقاح نيوكاسل في قاعة 2.',
      'ووُزنت عيّنة في قاعة 2: متوسّط وزن الطير 450.5 غم.',
    ],
    'F7 يومٌ ماضٍ من الأجوبة إلى الجمل',
  );
  t.same(
    m.buildStory(m.storyFacts(answers()), m.eggsPhrase).sections.slice(2).map((s) => [s.key, s.sentences]),
    [
      [
        'store',
        [
          'اشترينا 3 مرّات، اثنتان منها بسعر وواحدة بلا سعر مكتوب.',
          'وأُكمل أو صُحّح سعر شراء واحد من قبل بزيادة 400,000 دينار.',
          'ومبلغ المشتريات في حسابات هذا الشهر 450,000 دينار: 150,000 دينار نقداً و300,000 دينار بالدين.',
          'وأنتج المعمل 2.000 طن في وجبتين.',
          'وسُجّلت 4 عمليات صرف من المخزن إلى القاعات.',
          'والنافدة اليوم (رصيدها صفر أو أقلّ): برمكس انتاجي، ملح، وعلف بادئ.',
          'والقليلة (عند حدّ قلّتها أو تحته): ذرة (50 كغم).',
        ],
      ],
      [
        'sales',
        [
          'سُجّلت 7 فواتير بيع بمبلغ 871,360 دينار: قُبض منه عند البيع 131,500 دينار، و739,860 دينار بالدين.',
          'والباقي منها على الزبائن الآن 739,860 دينار.',
          'وأكثر ما بيع: علف بادئ (1.0755 طن، 751,014 دينار)، علف نامي (110 كغم، 64,846 دينار)، وكاز (35 لتراً، 30,000 دينار).',
        ],
      ],
      [
        'money',
        [
          'دخل الصناديق 270,000 دينار وخرج منها 350,000 دينار، عدا التحويل بينها وأرصدة البداية.',
          'وحُوِّل من «الصندوق» إلى «المصرف» 200,000 دينار، من «الصندوق» إلى «المصرف» 50,000 دينار (أُلغي لاحقاً)، ومن «المصرف» إلى «الصندوق» 50,000 دينار (إلغاء تحويل).',
          'وأرصدة الصناديق اليوم: الصندوق (5,460,000 دينار)، مصرف مؤرشف (سالب 300.50 دينار)، ومحفظة (0 دينار)، ومجموعها 5,459,699.50 دينار.',
          'ولنا عند الناس اليوم 739,860 دينار، وعلينا لهم 150,000 دينار.',
        ],
      ],
    ],
    'F7 المخزن والمبيعات والمال من الأجوبة إلى الجمل',
  );
  // F7b خادمٌ قبل 0043 (load.ts يرسل counts = null): المختار يبقيه null، والمخزن من خلاصة الشهر بجمل ما قبلها، واليوم جملته.
  const beforeStore = (a) => m.buildStory(m.storyFacts(a), m.eggsPhrase).sections.find((s) => s.key === 'store').sentences;
  t.same(
    [m.storyFacts(answers({ counts: null })).store.counts, beforeStore(answers({ counts: null })), beforeStore(day(nov(10), { counts: null })).slice(0, 1)],
    [
      null,
      [
        'سُجّلت 3 عمليات شراء بمبلغ 450,000 دينار: 150,000 دينار نقداً و300,000 دينار بالدين.',
        'وأنتج المعمل 2.000 طن في وجبتين.',
        'وسُجّلت 4 عمليات صرف من المخزن إلى القاعات.',
        'والنافدة اليوم (رصيدها صفر أو أقلّ): برمكس انتاجي، ملح، وعلف بادئ.',
        'والقليلة (عند حدّ قلّتها أو تحته): ذرة (50 كغم).',
      ],
      ['مشتريات اليوم وإنتاج المعمل فيه تظهر مجموعةً في تقرير الشهر.'],
    ],
    'F7b خادمٌ قبل 0043: counts = null يبقى null، والشهر عدده وإنتاجه من خلاصته بجمل ما قبلها، واليوم «تظهر مجموعةً في تقرير الشهر»',
  );
}

// ─── X وL: أجوبة القاعدة الحقيقية تُعاد في load.ts نفسه (يكتبها supabase/tests/story.test) ──────────────────────────────────

const real = existsSync(REAL) ? JSON.parse(readFileSync(REAL, 'utf8')) : null;
const callKey = (fn, args) => `${fn} ${JSON.stringify(args ?? null)}`;
const said = (m, facts) => m.buildStory(facts, m.eggsPhrase).sections.map((section) => [section.key, section.sentences]);

/**
 * loadStory الحقيقيّ على نداءات مسجّلة: النداء بمعاملاته يرجع نسخة جوابه، وما لم يُسجَّل يرمي (قراءة تعذّرت). `alter(fn, args, recorded)` يرمي ليُفشل
 * نداءً، أو يرجع جواباً بديلاً، أو undefined للمسجَّل. ويُعدّ كلّ نداء (made) وأكثر الجاري معاً من كلّ دالّة (peak، مع `delay` وحده: الجواب بعد دورة).
 */
async function replay(m, calls, query, alter = () => undefined, delay = false) {
  const made = [];
  const running = new Map();
  const peak = new Map();
  const before = globalThis.__story;
  globalThis.__story = {
    replay: async (fn, args) => {
      made.push(callKey(fn, args));
      running.set(fn, (running.get(fn) ?? 0) + 1);
      peak.set(fn, Math.max(peak.get(fn) ?? 0, running.get(fn)));
      try {
        if (delay) await new Promise((resolve) => setTimeout(resolve, 0));
        const recorded = calls.find((c) => callKey(c.fn, c.args) === callKey(fn, args));
        const altered = alter(fn, args ?? null, recorded);
        if (altered !== undefined) return clone(altered);
        if (recorded === undefined) throw new Error(`no recorded ${callKey(fn, args)}`);
        if ('error' in recorded) throw new Error(recorded.error);
        return clone(recorded.value);
      } finally {
        running.set(fn, running.get(fn) - 1);
      }
    },
  };
  try {
    return { result: await m.loadStory(query), made, peak };
  } catch (error) {
    return { error, made, peak };
  } finally {
    if (before === undefined) delete globalThis.__story;
    else globalThis.__story = before;
  }
}

/** نداءات تُفشَل بأسمائها (رسالة الخطأ اسم الدالّة). */
const failing =
  (...fns) =>
  (fn) => {
    if (fns.includes(fn)) throw new Error(fn);
    return undefined;
  };

const TITLES = {
  '{"mode":"day","anchor":"2026-11-18"}': 'ما جرى يوم 18/11/2026',
  '{"mode":"month","anchor":null}': 'ما جرى في تشرين الثاني 2026',
  '{"mode":"month","anchor":"2026-10-01"}': 'ما جرى في تشرين الأول 2026',
};

async function realSuite(m, t) {
  if (real === null) return;
  for (const sample of real.samples) {
    const run = await replay(m, sample.calls, sample.query);
    if (run.error !== undefined || run.result.kind !== 'story') {
      t.ok(false, `X ${sample.name}: ${run.error?.stack ?? run.result.kind}`);
      continue;
    }
    const f = run.result.facts;
    t.same(
      [f.from, f.to, f.today, m.buildStory(f, m.eggsPhrase).title],
      [sample.period.from, sample.period.to, real.today, TITLES[JSON.stringify(sample.query)]],
      `X ${sample.name}: المدّة ويوم الخادم والعنوان`,
    );
    t.same(said(m, f), sample.expected, `X ${sample.name}: أجوبة القاعدة الحقيقية في load.ts والمحلّلات والمختار والبنّاء = الجمل التي تثبتها القاعدة`);
    t.same(
      [...run.made].sort(),
      sample.calls.map((c) => callKey(c.fn, c.args)).sort(),
      `X ${sample.name}: النداءات هي التي سُجّلت بالضبط (لا زائد ولا ناقص)`,
    );
  }
}

async function loadSuite(m, t) {
  if (real === null) return;
  const sampleOf = (query) => real.samples.find((s) => JSON.stringify(s.query) === JSON.stringify(query));
  const DAY = sampleOf({ mode: 'day', anchor: '2026-11-18' });
  const MONTH = sampleOf({ mode: 'month', anchor: null });
  const pool = real.samples.flatMap((s) => s.calls);
  const TODAY_REAL = real.today;
  const november = MONTH.calls.find((c) => c.fn === 'halls_history').value;
  const sectionsOf = (sample, swaps) => sample.expected.map(([key, sentences]) => [key, swaps[key] ?? sentences]);
  const story = async (calls, query, alter, label) => {
    const run = await replay(m, calls, query, alter);
    if (run.error !== undefined || run.result.kind !== 'story') {
      t.ok(false, `${label}: ${run.error?.stack ?? run.result.kind}`);
      return null;
    }
    return run;
  };

  // L1 المستقبل: يومٌ أو شهرٌ بعد يوم الخادم لا يُقرأ له شيء بعد الجولة الأولى (halls_history يجيب بشهر المرساة كالخادم).
  for (const query of [
    { mode: 'day', anchor: '2026-11-21' },
    { mode: 'month', anchor: '2026-12-01' },
  ]) {
    const run = await replay(m, pool, query, (fn) => (fn === 'halls_history' ? november : undefined));
    t.same(
      [run.error?.message ?? null, run.result, [...run.made].sort()],
      [null, { kind: 'future', today: TODAY_REAL, from: query.anchor }, ['flock_cycles null', 'flocks_overview null', callKey('halls_history', { p_month: query.anchor })]],
      `L1 ${query.mode} ${query.anchor} بعد يوم الخادم: «لم يأتِ بعد» بلا قراءة للمدّة`,
    );
  }

  // L2 «اليوم» يتبع يوم الخادم: المرساة null تُرسَل null، والمدّة يوم الخادم نفسه (ليس مستقبلاً)، وبلا خلاصة شهر.
  {
    const run = await story(pool, { mode: 'day', anchor: null }, undefined, 'L2');
    if (run !== null) {
      t.same(
        [run.result.facts.from, run.result.facts.to, run.made.includes(callKey('halls_history', { p_month: null })), run.made.includes(callKey('day_balance_sections', { p_on: TODAY_REAL })), run.made.some((k) => k.startsWith('month_summary'))],
        [TODAY_REAL, TODAY_REAL, true, true, false],
        'L2 اليوم بلا مرساة: يوم الخادم، وhalls_history بـnull، والرصيد بيومه، وبلا month_summary',
      );
    }
  }

  // L3 القاعات تعذّرت وحدها: جملة واحدة مكانها والباقي كما هو (المدّة من المرساة الصريحة).
  {
    const run = await story(DAY.calls, DAY.query, failing('halls_history'), 'L3');
    if (run !== null) {
      t.same(
        said(m, run.result.facts),
        [['halls', ['تعذّرت قراءة القاعات، فلا يُذكر هنا ما جرى فيها.']], ...DAY.expected.filter(([key]) => key !== 'broiler' && key !== 'layer')],
        'L3 halls_history تعذّر: «تعذّرت قراءة القاعات» والمخزن والمبيعات والمال كما هي',
      );
    }
  }

  // L4 وL5 يوم الخادم من الدورات حين تعذّر الاثنان الآخران، ومن ترتيب القاعات حين تعذّرت الدورات أيضاً.
  for (const [id, fails] of [
    ['L4', ['halls_history', 'flocks_overview']],
    ['L5', ['halls_history', 'flock_cycles']],
  ]) {
    const run = await story(MONTH.calls, MONTH.query, failing(...fails), id);
    if (run !== null) {
      const f = run.result.facts;
      t.same([f.today, f.from, f.to], [TODAY_REAL, '2026-11-01', TODAY_REAL], `${id} ${fails.join(' و')} تعذّرا: يوم الخادم من الثالث والشهر منه`);
    }
  }

  // L6 الثلاثة تعذّرت: تُرمى علّة halls_history (الصفحة «تعذّر التحميل» بإعادة)، بلا قراءة للمدّة.
  {
    const run = await replay(m, MONTH.calls, MONTH.query, failing('halls_history', 'flock_cycles', 'flocks_overview'));
    t.same([run.error?.message ?? 'resolved', [...run.made].sort()], ['halls_history', ['flock_cycles null', 'flocks_overview null', 'halls_history {"p_month":null}']], 'L6 لا يوم خادم: تُرمى علّة halls_history');
  }

  // L7 كلّ قراءة رقمٍ تعذّرت وبقي ترتيب القاعات والدورات: التقرير تعذّر كلّه (علّة رصيد المخزن)، لا تقريرٌ كلّه «تعذّر».
  {
    const numbers = ['halls_history', 'day_balance_sections', 'story_counts', 'month_summary', 'sales_overview', 'sales_report', 'money_moves', 'report_cash_balances', 'report_accounts_summary'];
    const run = await replay(m, MONTH.calls, MONTH.query, failing(...numbers));
    t.eq(run.error?.message ?? 'resolved', 'day_balance_sections', 'L7 لم يُقرأ إلّا الترتيب والدورات (والأوراق): يُرمى');
    const one = await story(MONTH.calls, MONTH.query, failing(...numbers.filter((fn) => fn !== 'report_accounts_summary')), 'L7b');
    if (one !== null) {
      t.same(said(m, one.result.facts).at(-1), ['money', ['تعذّرت قراءة حركة الصناديق.', 'وتعذّرت قراءة أرصدة الصناديق.', 'ولنا عند الناس اليوم 150,000 دينار، وعلينا لهم 400,000 دينار.']], 'L7b قراءة رقمٍ واحدة نجحت: تقرير يقول ما قرأ');
    }
  }

  // L8 الأوراق تعذّرت (قائمة الدورات مقصوصة قد يغيب عنها فوجٌ في المدّة، أو ورقة واحدة، أو الدورات كلّها): الحيّ والهلاكات بلا قاعاتها، وبلا غاز وكاز
  // وتسويق ورصيد، وجملة «تعذّرت».
  {
    const broiler = [
      'كان في القاعات في آخر اليوم 2,965 طيراً.',
      'وهلك 4 طيور (نفق 3 واستُبعد 1).',
      'وبقيت قاعة واحدة من قاعتين بلا جولة في هذا اليوم، فهلاكاتها غير معدودة.',
      'وصافي العلف المرسل إلى القاعات 300 كغم.',
      'ووُزنت عيّنة في قاعة 1: متوسّط وزن الطير 1,250.5 غم.',
      'وتعذّرت قراءة أوراق القاعات، فلا يُذكر هنا ما يُقرأ منها: هلاكات كلّ قاعة والغاز والكاز.',
    ];
    const layer = [
      'كان في القاعات في آخر اليوم 2,998 طيراً.',
      'ونفق طائران.',
      'ولم يُرسَل إلى القاعات علف.',
      'وإنتاج البيض 7 كراتين وطبقة واحدة، بنسبة إنتاج 85.00٪، والمكسور منه 3 بيضات.',
      'وتعذّرت قراءة أوراق القاعات، فلا يُذكر هنا ما يُقرأ منها: هلاكات كلّ قاعة والغاز والكاز والتسويق ورصيد البيض.',
    ];
    const cycles = DAY.calls.find((c) => c.fn === 'flock_cycles').value;
    const layerSheet = cycles.cycles.find((c) => c.kind === 'layer').id;
    const closed = (id, on) => ({ ...cycles.cycles[0], id, status: 'closed', placed_on: '2026-08-01', closed_on: on, through: on ?? '2026-08-31' });
    const cut = (...extra) => (fn) => (fn === 'flock_cycles' ? { ...cycles, more: true, cycles: [...cycles.cycles, ...extra] } : undefined);
    for (const [label, alter] of [
      ['الدورات مقصوصة بلا دورة مغلقة فيها (more)', cut()],
      ['الدورات مقصوصة وأقدم إغلاقٍ فيها يوم المدّة (more)', cut(closed('closed-on-day', '2026-11-18'))],
      ['الدورات مقصوصة ودورة مغلقة بلا يوم إغلاق (more)', cut(closed('closed-old', '2026-09-15'), closed('closed-unknown', null))],
      ['ورقة البيّاض وحدها', (fn, args) => (fn === 'hall_sheet' && args.p_flock === layerSheet ? failing(fn)(fn) : undefined)],
      ['الدورات تعذّرت', failing('flock_cycles')],
    ]) {
      const run = await story(DAY.calls, DAY.query, alter, `L8 ${label}`);
      if (run === null) continue;
      t.same(said(m, run.result.facts), sectionsOf(DAY, { broiler, layer }), `L8 ${label}: الأوراق كلّها تعذّرت`);
      if (label.includes('more')) t.eq(run.made.filter((k) => k.startsWith('hall_sheet')).length, 0, `L8 ${label}: لا ورقة تُطلب`);
    }
    // L8b قائمة مقصوصة لا يغيب عنها إلّا ما أُغلق قبل المدّة (أقدم إغلاقٍ فيها قبل أوّلها): الأوراق تُقرأ والتقرير كاملاً (مراجعة ق: «أكثر» وحدها كانت
    // تُسقط أوراق كلّ تقرير بعد 500 دورة).
    const run = await story(DAY.calls, DAY.query, cut(closed('closed-a', '2026-10-01'), closed('closed-b', '2026-09-15')), 'L8b');
    if (run !== null) {
      t.same([said(m, run.result.facts), run.made.filter((k) => k.startsWith('hall_sheet')).length], [DAY.expected, 3], 'L8b الدورات مقصوصة وكلّ غائبٍ أُغلق قبل المدّة: أوراق الأفواج الثلاثة كاملة');
    }
  }

  // L12 coversPeriod: القائمة الكاملة تكفي، والمقصوصة تكفي حين بدأت المدّة بعد أقدم إغلاقٍ فيها (الغائب أُغلق يومه أو قبله)، ولا تكفي بلا دورة مغلقة
  // (قد يغيب فوجٌ جارٍ) أو بإغلاقٍ مجهول اليوم.
  {
    const list = (more, closedOn) => ({ today: '2026-11-20', more, cycles: closedOn.map((on, i) => ({ id: `c${i}`, status: on === 'active' ? 'active' : 'closed', closedOn: on === 'active' ? null : on })) });
    t.same(
      [
        m.coversPeriod(list(false, []), '2026-11-18'),
        m.coversPeriod(list(true, ['active']), '2026-11-18'),
        m.coversPeriod(list(true, ['active', '2026-10-01', '2026-09-15']), '2026-11-18'),
        m.coversPeriod(list(true, ['2026-11-18']), '2026-11-18'),
        m.coversPeriod(list(true, ['2026-11-19', '2026-11-17']), '2026-11-18'),
        m.coversPeriod(list(true, ['2026-09-15', null]), '2026-11-18'),
      ],
      [true, false, true, false, true, false],
      'L12 كاملة، ومقصوصة بلا مغلقة، وأقدم إغلاقٍ قبل المدّة، ويوم أوّلها، وأقدمها (لا أحدثها) قبلها، وإغلاقٌ مجهول',
    );
  }

  // L9 الأوراق أربعاً أربعاً: عشر دورات قائمة تُقرأ أوراقها كلّها، ولا يجري منها أكثر من أربع معاً.
  {
    const cycles = MONTH.calls.find((c) => c.fn === 'flock_cycles').value;
    const extra = Array.from({ length: 7 }, (_, i) => ({ ...cycles.cycles[0], id: `c${i}` }));
    const sheet = MONTH.calls.find((c) => c.fn === 'hall_sheet').value;
    const run = await replay(
      m,
      MONTH.calls,
      MONTH.query,
      (fn, args, recorded) => (fn === 'flock_cycles' ? { ...cycles, cycles: [...cycles.cycles, ...extra] } : fn === 'hall_sheet' && recorded === undefined ? sheet : undefined),
      true,
    );
    t.same(
      [run.error?.message ?? null, run.made.filter((k) => k.startsWith('hall_sheet')).length, run.peak.get('hall_sheet')],
      [null, 10, 4],
      'L9 عشر أوراق، أربعاً أربعاً',
    );
  }

  // L10 قراءةٌ واحدة تعذّرت: جملتها «تعذّرت» مكان ما تقوله والباقي كما هو (كلّ قراءة تُستقرّ وحدها، والغائب لا صفر).
  const monthStore = sectionsOf(MONTH, {}).find(([key]) => key === 'store')[1];
  const monthSales = sectionsOf(MONTH, {}).find(([key]) => key === 'sales')[1];
  const monthMoney = sectionsOf(MONTH, {}).find(([key]) => key === 'money')[1];
  for (const [label, alter, swaps] of [
    [
      'month_summary',
      failing('month_summary'),
      { store: [monthStore[0], 'وتعذّرت قراءة مبلغ المشتريات والصرف إلى القاعات في هذا الشهر.', ...monthStore.filter((s) => /المعمل|النافدة|القليلة/u.test(s))] },
    ],
    ['story_counts', failing('story_counts'), { store: ['تعذّرت قراءة المشتريات وإنتاج المعمل.', ...monthStore.filter((s) => /^ومبلغ|^وسُجّلت|النافدة|القليلة/u.test(s))] }],
    ['day_balance_sections', failing('day_balance_sections'), { store: [...monthStore.slice(0, -1), 'وتعذّرت قراءة رصيد المخزن.'] }],
    ['sales_overview', failing('sales_overview'), { sales: ['تعذّرت قراءة المبيعات.'] }],
    ['sales_report', failing('sales_report'), { sales: [...monthSales.slice(0, 2), 'وتعذّرت قراءة أكثر الموادّ بيعاً.'] }],
    // حركة الصناديق من ثلاثة نداءات: تعذّر أحدها يُسقط جملتها، والتحويل جملته من نداء صنفه وحده (0043): يبقى بعد تعذّر الآخرَين، ويغيب بلا جملة تعذّر
    // حين تعذّر نداؤه (جملة الحركة قالت التعذّر).
    ...[null, 'transfer', 'opening'].map((cls) => [
      `money_moves ${cls}`,
      (fn, args) => (fn === 'money_moves' && args.p_class === cls ? failing(fn)(fn) : undefined),
      { money: ['تعذّرت قراءة حركة الصناديق.', ...monthMoney.slice(cls === 'transfer' ? 2 : 1)] },
    ]),
    ['report_cash_balances', failing('report_cash_balances'), { money: [...monthMoney.slice(0, 2), 'وتعذّرت قراءة أرصدة الصناديق.', monthMoney[3]] }],
    ['report_accounts_summary', failing('report_accounts_summary'), { money: [...monthMoney.slice(0, 3), 'وتعذّرت قراءة الديون.'] }],
  ]) {
    const run = await story(MONTH.calls, MONTH.query, alter, `L10 ${label}`);
    if (run !== null) t.same(said(m, run.result.facts), sectionsOf(MONTH, swaps), `L10 ${label} تعذّر وحده`);
  }

  // L13 عدد الشراء والإنتاج والتحويل (0043): story_counts بالمدّة نفسها، والتحويل بحدّ قراءته، يوماً وشهراً؛ وجملة التحويل من صفوف نداء صنفه.
  for (const sample of [DAY, MONTH]) {
    const run = await story(sample.calls, sample.query, undefined, `L13 ${sample.name}`);
    if (run === null) continue;
    const { from, to } = run.result.facts;
    t.same(
      [run.made.includes(callKey('story_counts', { p_from: from, p_to: to })), run.made.includes(callKey('money_moves', { p_from: from, p_to: to, p_account: null, p_class: 'transfer', p_party: null, p_after: null, p_limit: 20 }))],
      [true, true],
      `L13 ${sample.name}: story_counts للمدّة، والتحويل بحدّ 20 وجهاً`,
    );
  }
  {
    const transfer = MONTH.calls.find((c) => c.fn === 'money_moves' && c.args.p_class === 'transfer').value;
    const legs = (n) => Array.from({ length: n }, (_, i) => ({ ...transfer.rows[i % 2], move_id: `x-${i}`, outflow: i % 2 === 0 ? '1000' : '0', inflow: i % 2 === 0 ? '0' : '1000' }));
    const run = await story(MONTH.calls, MONTH.query, (fn, args) => (fn === 'money_moves' && args.p_class === 'transfer' ? { ...transfer, rows: legs(20), totals: { inflow: '12000', outflow: '12000', count: 24 } } : undefined), 'L13b');
    if (run !== null) {
      const sentence = said(m, run.result.facts).find(([key]) => key === 'money')[1].find((s) => s.startsWith('وحُوِّل'));
      t.same(
        [sentence.split('من «').length - 1, sentence.endsWith('وتحويلان آخران بمجموع 2,000 دينار.')],
        [10, true],
        'L13b أكثر من الحدّ: عشرة تحويلات بأسمائها ثمّ «وتحويلان آخران» بمجموعهما من مجاميع القارئ',
      );
    }
  }

  // L14 كلّ قراءة رقمٍ تعذّرت إلّا story_counts: التقرير يقول ما قرأ منها (عدّها قراءةٌ كأخواتها)، لا يُرمى.
  {
    const numbers = ['halls_history', 'day_balance_sections', 'month_summary', 'sales_overview', 'sales_report', 'money_moves', 'report_cash_balances', 'report_accounts_summary'];
    const run = await story(MONTH.calls, MONTH.query, failing(...numbers), 'L14');
    if (run !== null) t.same(said(m, run.result.facts).find(([key]) => key === 'store')[1][0], monthStore[0], 'L14 عدد الشراء وحده قُرئ: جملته');
  }

  // L16 خادمٌ قبل 0043 (الشاشة نُشرت والهجرة لم تُطبَّق): story_counts غائبة كما يرميها core (RejectedError برمز PGRST202 من PostgREST أو 42883 من
  // بوستغريس، P0 بالمصنّف الحقيقيّ)، والرصيد اليوميّ بلا entered. المخزن يقول ما كان يقوله قبلها (46bf9ad على الأجوبة نفسها) من خلاصة الشهر، وبدفعة
  // إنتاج فيها جملتها، والخلاصة تعذّرت جملتها القديمة؛ والأقسام الأخرى كما هي. وكلّ علّة غير الغياب «تعذّرت» (L10 بخطأ عاديّ، وهنا رفضٌ برمز آخر، وانقطاع
  // الشبكة، وجوابٌ بلا شكله، وخطأٌ برمز PGRST202 لم يصنّفه core رفضاً).
  {
    const OCT = sampleOf({ mode: 'month', anchor: '2026-10-01' });
    const before = {
      [DAY.name]: ['مشتريات اليوم وإنتاج المعمل فيه تظهر مجموعةً في تقرير الشهر.', 'والنافدة في آخر اليوم (رصيدها صفر أو أقلّ): ملح.', 'والقليلة (عند حدّ قلّتها أو تحته): ذرة (1.700 طن).'],
      [MONTH.name]: [
        'سُجّلت عمليتا شراء بمبلغ 900,000 دينار: 500,000 دينار نقداً و400,000 دينار بالدين.',
        'وسُجّلت 4 عمليات صرف من المخزن إلى القاعات.',
        'والنافدة اليوم (رصيدها صفر أو أقلّ): ملح.',
        'والقليلة (عند حدّ قلّتها أو تحته): ذرة (1.700 طن).',
      ],
      [OCT.name]: ['لم تُسجَّل مشتريات في هذا الشهر.', 'والنافدة في آخر الشهر (رصيدها صفر أو أقلّ): ذرة وملح.'],
    };
    const oldServer =
      (code, over = {}) =>
      (fn, args, recorded) => {
        if (fn === 'story_counts') throw new m.RejectedError(code, null);
        if (fn === 'day_balance_sections' && recorded !== undefined) {
          const value = clone(recorded.value);
          for (const section of value.sections) for (const row of section.rows) delete row.entered;
          return value;
        }
        if (fn in over) return over[fn](recorded);
        return undefined;
      };
    for (const code of ['PGRST202', '42883']) {
      for (const sample of [DAY, MONTH, OCT]) {
        const run = await story(sample.calls, sample.query, oldServer(code), `L16 ${code} ${sample.name}`);
        if (run !== null) t.same(said(m, run.result.facts), sectionsOf(sample, { store: before[sample.name] }), `L16 ${code} ${sample.name}: المخزن بجمل ما قبل 0043 والباقي كما هو`);
      }
    }
    const produced = (production) => ({
      month_summary: (recorded) => {
        const value = clone(recorded.value);
        value.project.production = production;
        return value;
      },
    });
    const [bought, ...rest] = before[MONTH.name];
    for (const [label, over, store] of [
      ['ودفعة إنتاج', produced({ batches: 1, output_kg: '150.000', cost: '75000' }), [bought, 'وأنتج المعمل 150 كغم في وجبة واحدة.', ...rest]],
      ['ودفعتا إنتاج', produced({ batches: 2, output_kg: '10000.000', cost: null }), [bought, 'وأنتج المعمل 10.000 طن في وجبتين.', ...rest]],
      [
        'والخلاصة تعذّرت',
        {
          month_summary: () => {
            throw new Error('month_summary');
          },
        },
        ['تعذّرت قراءة مشتريات الشهر وإنتاجه.', ...rest.slice(1)],
      ],
    ]) {
      const run = await story(MONTH.calls, MONTH.query, oldServer('PGRST202', over), `L16 ${label}`);
      if (run !== null) t.same(said(m, run.result.facts), sectionsOf(MONTH, { store }), `L16 خادمٌ قبل 0043 ${label}: جمل ما قبلها`);
    }
    const failed = ['تعذّرت قراءة المشتريات وإنتاج المعمل.', ...monthStore.filter((s) => /^ومبلغ|^وسُجّلت|النافدة|القليلة/u.test(s))];
    const throws = (make) => () => {
      throw make();
    };
    for (const [label, answer] of [
      ['رفضٌ برمز آخر', throws(() => new m.RejectedError('range_too_long', 'المدّة أطول من سنة'))],
      ['انقطاع الشبكة', throws(() => new m.NetworkError())],
      ['رمز PGRST202 لم يصنّفه core رفضاً', throws(() => Object.assign(new Error('PGRST202'), { code: 'PGRST202' }))],
      ['جوابٌ بلا شكله', () => ({})],
    ]) {
      const run = await story(MONTH.calls, MONTH.query, (fn) => (fn === 'story_counts' ? answer() : undefined), `L16 ${label}`);
      if (run !== null) t.same(said(m, run.result.facts), sectionsOf(MONTH, { store: failed }), `L16 ${label}: «تعذّرت» لا جمل ما قبل 0043`);
    }
  }

  // L17 مرتجع المدّة (0046): مجاميع sales_overview بمرتجعٍ مرحَّل تعطي returns لجملة الصفحة (returns.ts) والحقائق كما هي؛ وجواب ما قبل 0046 (العيّنات
  // الحقيقية كلّها) أو مبيعاتٌ تعذّرت: null.
  {
    const overview = DAY.calls.find((c) => c.fn === 'sales_overview').value;
    const with0046 = {
      ...overview,
      totals: {
        ...overview.totals,
        returns: { count: 1, voided: 0, money: { amount: '40000', refunded: '40000' }, cost: { money: { cost: '30000.00' } } },
        net: { money: { revenue: '60000' }, cost: { money: { cost: '45000.00', profit: '15000.00' } } },
      },
      returns: [],
      returns_more: false,
    };
    const run = await story(DAY.calls, DAY.query, (fn) => (fn === 'sales_overview' ? with0046 : undefined), 'L17');
    if (run !== null) {
      t.same([run.result.returns, said(m, run.result.facts)], [{ count: 1, amount: 4000000n, refunded: 4000000n, net: 6000000n }, DAY.expected], 'L17 مرتجعٌ مرحَّل في المدّة: عدده ومبلغه وما رُدّ والصافي، والحقائق كما هي');
    }
    const plain = [];
    for (const sample of real.samples) {
      const recorded = await story(sample.calls, sample.query, undefined, `L17 ${sample.name}`);
      plain.push(recorded === null ? 'x' : recorded.result.returns);
    }
    const failed = await story(DAY.calls, DAY.query, failing('sales_overview'), 'L17 failed');
    t.same([plain, failed === null ? 'x' : failed.result.returns], [real.samples.map(() => null), null], 'L17 أجوبة ما قبل 0046 والمبيعات تعذّرت: لا مرتجع');
    t.same(
      [...plain.map((value) => value === undefined), failed?.result.returns === undefined],
      [...plain.map(() => false), false],
      'L17 والجواب يحمل returns دائماً (null لا غائباً)',
    );
  }

  // L11 دورةٌ أُغلقت قبل المدّة لا تُطلب ورقتها (ولو طُلبت لتعذّرت: لم تُسجَّل).
  {
    const cycles = DAY.calls.find((c) => c.fn === 'flock_cycles').value;
    const old = { ...cycles.cycles[0], id: 'closed-before', status: 'closed', placed_on: '2026-09-01', closed_on: '2026-10-15', through: '2026-10-15' };
    const run = await story(DAY.calls, DAY.query, (fn) => (fn === 'flock_cycles' ? { ...cycles, cycles: [...cycles.cycles, old] } : undefined), 'L11');
    if (run !== null) {
      t.same([said(m, run.result.facts), run.made.includes(callKey('hall_sheet', { p_flock: 'closed-before' }))], [DAY.expected, false], 'L11 الدورة المغلقة قبل اليوم خارج الأوراق');
    }
  }
}

// ─── R: مرتجع المدّة (0046، src/pages/reports/story/returns.ts) ──────────────────────────────────────────────────────────

function returnsSuite(m, p, t) {
  const S46 = fixture('sales-0046.json');
  const salesOf = (raw) => ({ ...p.parseSalesOverview(raw), birds: p.parseBirdSalesSection(raw.birds) });
  /** sales_overview الحقيقيّ (0046) بمجاميع مرتجعٍ وصافٍ بشكل الخادم، محلَّلاً. */
  const raw46 = (returns, net) => {
    const raw = clone(S46.sales_overview.owner);
    return read(salesOf({ ...raw, totals: { ...raw.totals, returns, net } }));
  };
  /** والمحلَّل نفسه بمجاميع مكتوبة بالنوع (كلّ حارس وحده، وإن لم يرسل الخادم مبلغاً دون ما رُدّ). */
  const with46 = (returns, net) => {
    const value = salesOf(clone(S46.sales_overview.owner));
    return read({ ...value, totals: { ...value.totals, returns, net } });
  };

  // R1 من جواب المبيعات: عيّنة 0046 الحقيقية (10 مرتجعات بـ170,732 رُدّ منها 18,500، والصافي 270,600)، والكسر والسالب؛ وnull قبل 0046 (عيّنة 0033)،
  // وبلا مرتجع مرحَّل (الملغى وحده)، وبلا مال، وكلّ حارسٍ وحده، والمبيعات تعذّرت.
  t.same(
    [
      m.storyReturns(read(salesOf(clone(S46.sales_overview.owner)))),
      m.storyReturns(raw46({ count: 1, voided: 0, money: { amount: '90000.50', refunded: '90000.50' } }, { money: { revenue: '-90000.50' } })),
    ],
    [
      { count: 10, amount: 17073200n, refunded: 1850000n, net: 27060000n },
      { count: 1, amount: 9000050n, refunded: 9000050n, net: -9000050n },
    ],
    'R1 مرتجع المدّة من مجاميع sales_overview: عيّنة 0046 الحقيقية، والكسر والصافي السالب',
  );
  const quiet = { count: 2, voided: 0, amount: 500n, refunded: 0n, cost: null };
  t.same(
    [
      m.storyReturns(read(salesOf(clone(fixture('sales-0033.json').sales_overview.owner)))),
      m.storyReturns(raw46({ count: 0, voided: 3, money: { amount: '0', refunded: '0' } }, { money: { revenue: '441332' } })),
      m.storyReturns(raw46({ count: 2, voided: 0 }, {})),
      m.storyReturns(with46({ ...quiet, amount: null }, { revenue: 5n, cost: null })),
      m.storyReturns(with46({ ...quiet, refunded: null }, { revenue: 5n, cost: null })),
      m.storyReturns(with46(quiet, null)),
      m.storyReturns(with46(quiet, { revenue: null, cost: null })),
      m.storyReturns(FAIL),
    ],
    [null, null, null, null, null, null, null, null],
    'R1 لا مرتجع: خادمٌ قبل 0046، والملغى وحده، وبلا مال، وبلا مبلغ أو ما رُدّ، وبلا صافٍ أو بلا مبلغه، والمبيعات تعذّرت',
  );

  // R2 الجملة: العدد بصيغه (واحد، مرتجعان، 3–10، 11–99، المئات، والآلاف بفاصلتها)، وما رُدّ نقداً (لا شيء، كلّه، بعضه)، والصافي (موجب، صفر كلمةً،
  // سالب كلمةً)، والكسر بمرتبتين.
  const sentence = (count, amount, refunded, net) => m.returnsSentence({ count, amount, refunded, net });
  t.same(
    [
      sentence(1, 6000000n, 0n, 4000000n),
      sentence(2, 6000000n, 6000000n, 4000000n),
      sentence(3, 6000000n, 15050n, 0n),
      sentence(11, 75050n, 0n, -75050n),
      sentence(100, 100n, 100n, 1n),
      sentence(1002, 10000000n, 2500000n, -100n),
    ],
    [
      'وسُجّل مرتجع واحد بمبلغ 60,000 دينار، لم يُردّ منه شيء نقداً؛ فصافي فواتير البيع بعد المرتجع 40,000 دينار.',
      'وسُجّل مرتجعان بمبلغ 60,000 دينار، رُدّ كلّه نقداً؛ فصافي فواتير البيع بعد المرتجع 40,000 دينار.',
      'وسُجّل 3 مرتجعات بمبلغ 60,000 دينار، رُدّ منه نقداً 150.50 دينار؛ فلم يبقَ من مبلغ فواتير البيع شيء بعد المرتجع.',
      'وسُجّل 11 مرتجعاً بمبلغ 750.50 دينار، لم يُردّ منه شيء نقداً؛ فزاد المرتجع على مبلغ فواتير البيع 750.50 دينار.',
      'وسُجّل 100 مرتجع بمبلغ 1 دينار، رُدّ كلّه نقداً؛ فصافي فواتير البيع بعد المرتجع 0.01 دينار.',
      'وسُجّل 1,002 مرتجع بمبلغ 100,000 دينار، رُدّ منه نقداً 25,000 دينار؛ فزاد المرتجع على مبلغ فواتير البيع 1 دينار.',
    ],
    'R2 جملة المرتجع بصيغ العدد وما رُدّ نقداً والصافي (والصفر والسالب كلمةً، والكسر بمرتبتين)',
  );

  // R3 موضعها في قسم المبيعات: بعد جملة فواتير الموادّ، وبعد جملة باقيها حين تُقال (دينٌ يُعرف باقيه: الباقي الآن أو «سُدّد»)، وقبل أكثر الموادّ بيعاً
  // والملغى؛ وبلا فاتورة موادّ بعد «لم تُسجَّل مبيعات…» أو جملة الطيور؛ وبلا مرتجع أو مبيعاتٍ تعذّرت التقرير نفسه، والأقسام الأخرى كما هي.
  const RET = { count: 1, amount: 4000000n, refunded: 4000000n, net: 6000000n };
  const RET_TEXT = 'وسُجّل مرتجع واحد بمبلغ 40,000 دينار، رُدّ كلّه نقداً؛ فصافي فواتير البيع بعد المرتجع 60,000 دينار.';
  const TOP = read([{ label: 'ذرة', qty: 100000n, unit: 'kg', revenue: 10000000n }]);
  const salesFacts = (items, birds = NO_SALES.birds) => facts({ sales: read({ items, birds }), top: TOP });
  const items = (count, voided, money) => ({ count, voided, money });
  const salesOfStory = (story) => story.sections.find((section) => section.key === 'sales')?.sentences ?? null;
  const placed = (f) => {
    const base = salesOfStory(m.buildStory(f, m.eggsPhrase));
    const shown = salesOfStory(m.withReturns(m.buildStory(f, m.eggsPhrase), f, RET));
    const at = shown === null ? -1 : shown.indexOf(RET_TEXT);
    // ما قبل الجملة وما بعدها هما جمل البنّاء نفسها بترتيبها.
    const kept = at < 0 ? null : JSON.stringify([...shown.slice(0, at), ...shown.slice(at + 1)]) === JSON.stringify(base);
    return [at, kept, at > 0 ? shown[at - 1] : null];
  };
  const cases = [
    placed(salesFacts(items(1, 0, { revenue: 10000000n, cash: 10000000n, credit: 0n, open: 0n }))),
    placed(salesFacts(items(2, 1, { revenue: 30000000n, cash: 10000000n, credit: 20000000n, open: 15000000n }))),
    placed(salesFacts(items(2, 0, { revenue: 30000000n, cash: 10000000n, credit: 20000000n, open: null }))),
    placed(salesFacts(items(1, 0, { revenue: 20000000n, cash: 0n, credit: 20000000n, open: 0n }))),
    placed(facts()),
    placed(salesFacts(items(0, 0, { revenue: 0n, cash: 0n, credit: 0n, open: 0n }), { count: 1, voided: 0, birds: 100, netKg: 250000n, money: { revenue: 5000000n, paidNow: 5000000n, credit: 0n } })),
    placed(salesFacts(items(1, 0, null))),
  ];
  t.same(
    cases,
    [
      [1, true, 'سُجّلت فاتورة بيع واحدة بمبلغ 100,000 دينار، قُبض كلّه عند البيع.'],
      [2, true, 'والباقي منهما على الزبائن الآن 150,000 دينار.'],
      [1, true, 'سُجّلت فاتورتا بيع بمبلغ 300,000 دينار: قُبض منه عند البيع 100,000 دينار، و200,000 دينار بالدين.'],
      [2, true, 'وقد سُدّد دينها كلّه.'],
      [1, true, 'لم تُسجَّل مبيعات في هذا اليوم.'],
      [1, true, 'سُجّلت فاتورة طيور واحدة: 100 طير بوزن صافٍ 250 كغم، بمبلغ 50,000 دينار، قُبض كلّه عند البيع.'],
      [1, true, 'سُجّلت فاتورة بيع واحدة.'],
    ],
    'R3 الجملة بعد الفواتير وباقيها (نقداً، وبباقٍ وملغاة، والباقي لا يُعرف، وسُدّد)، وبعد «لم تُسجَّل مبيعات» وجملة الطيور، وبلا مال؛ وما سواها جمل البنّاء بترتيبها',
  );
  const plain = salesFacts(items(1, 0, { revenue: 10000000n, cash: 10000000n, credit: 0n, open: 0n }));
  const story = m.buildStory(plain, m.eggsPhrase);
  const failed = facts({ sales: FAIL });
  const failedStory = m.buildStory(failed, m.eggsPhrase);
  t.same(
    [
      m.withReturns(story, plain, null) === story,
      m.withReturns(failedStory, failed, RET) === failedStory,
      JSON.stringify(m.withReturns(story, plain, RET).sections.filter((section) => section.key !== 'sales')) === JSON.stringify(story.sections.filter((section) => section.key !== 'sales')),
      [m.withReturns(story, plain, RET).title, m.withReturns(story, plain, RET).sections.map((section) => section.key)],
    ],
    [true, true, true, [story.title, story.sections.map((section) => section.key)]],
    'R3 بلا مرتجع أو والمبيعات تعذّرت: التقرير نفسه؛ والأقسام الأخرى والعنوان كما هي',
  );
}

// ─── الطفرات ─────────────────────────────────────────────────────────────────────────────────────────────────────────

const MUTANTS = [
  { id: 'S1', file: 'story.ts', from: 'if (n === 2) return gen ? (forms.twoGen ?? forms.two) : forms.two;', to: 'if (n === 2) return forms.two;', why: 'المثنّى بعد «في» مرفوعاً' },
  { id: 'S2', file: 'story.ts', from: "form === 'many' ? forms.many : forms.base", to: 'forms.many', why: '100 طيراً' },
  { id: 'S3', file: 'story.ts', from: 'if (n === 1) return forms.one;', to: '', why: '«1 طير» بدل «طير واحد»' },
  { id: 'S4', file: 'story.ts', from: 'const abs = amount < 0n ? -amount : amount;', to: 'const abs = amount;', why: 'السالب بإشارة مع «سالب»' },
  { id: 'S5', file: 'story.ts', from: 'abs % FILS_PER_DINAR === 0n ? 0 : 2', to: '2', why: 'الدينار الصحيح بمرتبتين' },
  { id: 'S6', file: 'story.ts', from: "fmtQty(qty < 0n ? -qty : qty, 'kg')", to: "fmtQty(qty, 'kg')", why: 'الراجع بإشارة' },
  { id: 'S7', file: 'story.ts', from: "items.length === 2 ? t('story.list.two'", to: "items.length === 3 ? t('story.list.two'", why: '«أ، وب» لاثنين' },
  { id: 'S8', file: 'story.ts', from: '(sites.get(ref.hall)?.size ?? 0) > 1', to: '(sites.get(ref.hall)?.size ?? 0) > 2', why: 'اسم قاعة في حقلين بلا حقله' },
  { id: 'S9', file: 'story.ts', from: 'facts.to === facts.today', to: 'facts.from === facts.today', why: 'الشهر الجاري «في آخر الشهر»' },
  { id: 'S10', file: 'story.ts', from: "current(facts) ? t('story.at.now', 'الآن')", to: "!current(facts) ? t('story.at.now', 'الآن')", why: 'اليوم الماضي «الآن»' },
  { id: 'S11', file: 'story.ts', from: 'if (tied.length === 3)', to: 'if (tied.length >= 3)', why: 'أربع قاعات متعادلة بأسمائها' },
  { id: 'S12', file: 'story.ts', from: "if (tied.length === 2) return t('story.dead.worst_two'", to: "if (tied.length === 0) return t('story.dead.worst_two'", why: 'قاعتان متعادلتان «منها»' },
  { id: 'S13', file: 'story.ts', from: '  if (k.rounds === 0) {', to: '  if (k.rounds < 0) {', why: 'بلا جولة «لم يهلك»' },
  { id: 'S14', file: 'story.ts', from: 'if (k.roundsExpected === 0 && k.rounds === 0) return [];', to: '', why: 'بلا جولة منتظرة «غير معروفة»' },
  { id: 'S15', file: 'story.ts', from: 'const total = k.dead + k.culled;', to: 'const total = k.dead;', why: 'المستبعد خارج المجموع' },
  { id: 'S16', file: 'story.ts', from: 'if (missing > 0) {', to: 'if (missing > 1) {', why: 'جولة واحدة ناقصة لا تُقال' },
  { id: 'S17', file: 'story.ts', from: 'all: expectedRounds(k.roundsExpected)', to: 'all: rounds(k.roundsExpected)', why: 'المنتظرة مرفوعة بلا صفتها' },
  { id: 'S18', file: 'story.ts', from: 'const weighed = k.feedKg !== null && (k.feedKg !== 0n || k.feedUnweighed === 0);', to: 'const weighed = k.feedKg !== null;', why: 'بلا وزن وحده «0 كغم»' },
  { id: 'S19', file: 'story.ts', from: 'k.feedKg !== null && k.feedKg < 0n) out.push', to: 'k.feedKg !== null && k.feedKg > 0n) out.push', why: 'الراجع أكثر بلا جملته' },
  { id: 'S20', file: 'story.ts', from: "sheets.gas > 0 ? t('story.fuel.gas_part'", to: "sheets.gas >= 0 ? t('story.fuel.gas_part'", why: 'غاز مسجَّل صفراً «0 قنينة»' },
  { id: 'S21', file: 'story.ts', from: "sheets.kerosene > 0 ? t('story.fuel.kerosene_part'", to: "sheets.kerosene >= 0 ? t('story.fuel.kerosene_part'", why: 'كاز مسجَّل صفراً «0 لتر»' },
  { id: 'S22', file: 'story.ts', from: 'k.eggsBroken !== null && k.eggsBroken > 0', to: 'k.eggsBroken !== null', why: 'المكسور صفراً يُذكر' },
  { id: 'S23', file: 'story.ts', from: 'if (!k.sheets.ok) return out;', to: 'if (!k.sheets.ok) return [...out, t("story.eggs.out.none", "ولم يُسجَّل تسويق.")];', why: 'أوراقٌ تعذّرت «لم يُسجَّل تسويق»' },
  { id: 'S24', file: 'story.ts', from: 'sum + row.value', to: 'sum + Math.abs(row.value)', why: 'مجموع الأرصدة بلا إشارتها' },
  { id: 'S25', file: 'story.ts', from: "if (k.liveEnd <= 0) return t('story.live.now_none'", to: "if (k.liveEnd < 0) return t('story.live.now_none'", why: '«الآن 0 طير»' },
  { id: 'S26', file: 'story.ts', from: '    if (k.placed > 0) {', to: '    if (k.placed >= 0) {', why: '«سُكّن 0 طير»' },
  { id: 'S27', file: 'story.ts', from: 'e.placed.length > 0', to: 'e.placed.length > 1', why: 'التسكين بلا قاعته' },
  { id: 'S28', file: 'story.ts', from: '} else if (k.opened > 0) {', to: '} else if (k.opened > 1) {', why: 'دورة واحدة بدأت لا تُقال' },
  { id: 'S29', file: 'story.ts', from: 'e.soldKg > 0n', to: 'e.soldKg >= 0n', why: 'بيع بلا وزن «0 كغم»' },
  { id: 'S30', file: 'story.ts', from: 'birds(k.countDiff, true)', to: 'birds(k.countDiff)', why: '«بزيادة طائران»' },
  { id: 'S31', file: 'story.ts', from: 'byVaccine.set(v.name, [...(byVaccine.get(v.name) ?? []), name(v)]);', to: 'byVaccine.set(v.name, [name(v)]);', why: 'اللقاح لا يجمع قاعاته' },
  { id: 'S32', file: 'story.ts', from: 'avgG % 10n === 0n ? 0 : 1', to: '1', why: '«1,250.0 غم»' },
  { id: 'S33', file: 'story.ts', from: 'if (!any) return [];', to: '', why: 'منشأة بلا فوج قطّ بقسم قاعات' },
  { id: 'S34', file: 'story.ts', from: 'const NAMED_ITEMS = 6;', to: 'const NAMED_ITEMS = 7;', why: 'سبع موادّ بأسمائها' },
  { id: 'S35', file: 'story.ts', from: "if (p.credit === 0n) return t('story.purchases.amount.cash'", to: "if (p.credit === 1n) return t('story.purchases.amount.cash'", why: 'شراء نقداً «و0 دينار بالدين»' },
  { id: 'S36', file: 'story.ts', from: 'mill !== null && mill.batches > 0', to: 'mill !== null && mill.batches >= 0', why: '«أنتج المعمل 0 كغم»' },
  { id: 'S37', file: 'story.ts', from: 'issued !== null && issued > 0', to: 'issued !== null', why: '«0 عملية صرف»' },
  { id: 'S38', file: 'story.ts', from: 'gone.length === 0 && low.length === 0', to: 'gone.length === 0', why: 'قليلة مع «لم تكن قليلة»' },
  { id: 'S39', file: 'story.ts', from: 'm.open !== null && m.credit > 0n', to: 'm.open !== null', why: 'نقدٌ كلّه «سُدّد دينها»' },
  { id: 'S40', file: 'story.ts', from: "else if (m.cash === 0n) out.push(t('story.sales.credit'", to: "else if (m.cash === 1n) out.push(t('story.sales.credit'", why: 'دين كلّه «قُبض منه 0»' },
  { id: 'S41', file: 'story.ts', from: 'if (qty !== null && row.revenue !== null)', to: 'if (qty !== null && row.revenue === 0n)', why: 'أكثر ما بيع بلا مبلغه' },
  { id: 'S42', file: 'story.ts', from: "items.count > 0 ? t('story.birds'", to: "true ? t('story.birds'", why: 'الطيور أوّلاً بـ«و»' },
  { id: 'S43', file: 'story.ts', from: 'else if (m.paidNow === 0n)', to: 'else if (m.paidNow === 1n)', why: 'طيور بالدين «قُبض منه 0»' },
  { id: 'S44', file: 'story.ts', from: 'if (items.voided > 0)', to: 'if (items.voided > 1)', why: 'فاتورة ملغاة واحدة لا تُقال' },
  { id: 'S45', file: 'story.ts', from: '} else if (outflow === 0n)', to: '} else if (outflow === 1n)', why: 'داخل وحده «خرج 0»' },
  { id: 'S46', file: 'story.ts', from: 'boxes.value.boxes.length === 1', to: 'boxes.value.boxes.length === 0', why: 'صندوق واحد بلا رصيده' },
  { id: 'S47', file: 'story.ts', from: 'else if (payable === 0n)', to: 'else if (payable === 1n)', why: 'لنا وحده «علينا 0»' },
  { id: 'S48', file: 'story.ts', from: 'storeSection(facts), salesSection(facts), moneySection(facts)', to: 'salesSection(facts), storeSection(facts), moneySection(facts)', why: 'الأقسام بغير ترتيبها' },
  { id: 'S49', file: 'story.ts', from: "{ day: fmtDay(from) }", to: '{ day: from }', why: 'العنوان بتاريخ الآلة' },
  { id: 'S50', file: 'story.ts', from: 'k.hdep !== null\n        ?', to: 'false\n        ?', why: 'البيض بلا نسبته' },
  { id: 'S51', file: 'story.ts', from: 'const two = missing === 2;', to: 'const two = false;', why: 'قاعتان أو جولتان باقيتان بضمير المفرد «ها»' },
  { id: 'S52', file: 'story.ts', from: "{ missing: halls(missing), all: halls(k.roundsExpected, true) }", to: "{ missing: halls(missing, true), all: halls(k.roundsExpected, true) }", why: 'الباقية فاعلاً بصيغة الجرّ («وبقيت قاعتين»)' },
  { id: 'S53', file: 'story.ts', from: "'وبقيت {missing} من {all} في أيّام هذا الشهر بلا تسجيل، فهلاكاتها غير معدودة.'", to: "'ولم تُسجَّل {missing} من {all} في أيّام هذا الشهر، فهلاكات أيّامها غير معدودة.'", why: 'الجملة القديمة: «لم تُسجَّل جولة واحدة» تُقرأ «ولا جولة»' },
  // مراجعة ق: الصيغ والقاعات الحيّة والأسماء والمبالغ.
  { id: 'S54', file: 'story.ts', from: 'const two = rows.length === 2;', to: 'const two = false;', why: '«أكثرها» بعد قاعتين' },
  { id: 'S55', file: 'story.ts', from: 'if (tied.length === rows.length) {', to: 'if (false) {', why: 'القاعات المتساوية كلّها «أكثرها»' },
  { id: 'S56', file: 'story.ts', from: 'hallNamer([...places, ...e.placed', to: 'hallNamer([...e.placed', why: 'اسمٌ في حقل آخر من جدول الحقل بلا حقله' },
  { id: 'S57', file: 'story.ts', from: 'if (e.closed.length === 1)', to: 'if (e.closed.length >= 1)', why: 'إغلاق قاعتين «الدورة» بأولاهما' },
  { id: 'S58', file: 'story.ts', from: 'if (p.total === 0n && p.cash === 0n) return null;', to: '', why: 'الشراء بلا سعر «مبلغه 0 دينار، دُفع كلّه نقداً»' },
  { id: 'S59', file: 'story.ts', from: 'if (p.total === 0n && p.cash === 0n) return null;', to: 'if (p.total === 0n) return null;', why: 'مبلغٌ صفر بنقدٍ «بلا سعر»' },
  { id: 'S60', file: 'story.ts', from: "else if (m.revenue === 0n) out.push(t('story.sales.free'", to: "else if (false) out.push(t('story.sales.free'", why: 'فاتورة بلا ثمن «قُبض كلّه»' },
  { id: 'S61', file: 'story.ts', from: "else if (m.revenue === 0n) out.push(t('story.birds.free'", to: "else if (false) out.push(t('story.birds.free'", why: 'طيور بلا ثمن «قُبض كلّه»' },
  { id: 'S62', file: 'story.ts', from: 'const pair = items.count === 2;', to: 'const pair = false;', why: 'الفاتورتان «منها» و«دينها»' },
  { id: 'S63', file: 'story.ts', from: 'const where = k.sheets.ok && k.sheets.value.liveHalls > 0 ? halls(k.sheets.value.liveHalls, true) : null;', to: 'const where = halls(k.flocks, true);', why: 'القاعات عدد الأفواج' },
  { id: 'S64', file: 'story.ts', from: 'k.sheets.value.liveHalls > 0 ?', to: 'k.sheets.value.liveHalls >= 0 ?', why: '«في 0 قاعة»' },
  { id: 'S65', file: 'story.ts', from: 'excluded\n          ? day', to: 'false\n          ? day', why: 'لا دخل ولا خرج والتحويل يغيّر الأرصدة' },
  { id: 'S66', file: 'story.ts', from: "t('story.eggs.balance.hall', '{hall} ({eggs})'", to: "t('story.eggs.balance.hall', '{hall} {eggs}'", why: 'رصيد البيض ملاصقاً اسم قاعته' },
  { id: 'S67', file: 'story.ts', from: "t('story.boxes.box', '{box} ({amount})'", to: "t('story.boxes.box', '{box} {amount}'", why: 'رصيد الصندوق ملاصقاً رقم اسمه' },
  { id: 'S68', file: 'story.ts', from: "t('story.n.bird.two', 'طائران')", to: "t('story.n.bird.two', 'طيران')", why: '«طيران» تُقرأ «الطيران»' },
  { id: 'F1', file: 'facts.ts', from: "if (history.month !== `${a.from.slice(0, 7)}-01`) return NOT_READ;", to: '', why: 'جوابٌ لشهر آخر يُصدَّق' },
  { id: 'F2', file: 'facts.ts', from: 'if (!days.some((day) => day.flocks > 0)) return null;', to: 'if (days.length === 0) return null;', why: 'نوعٌ بلا فوج قائم حاضر' },
  { id: 'F3', file: 'facts.ts', from: 'rounds: days.reduce((sum, day) => sum + day.rounds, 0),', to: 'rounds: days.length,', why: 'جولات الشهر عدد أيّامه' },
  { id: 'F4', file: 'facts.ts', from: 'roundsExpected: days.reduce((sum, day) => sum + day.roundsExpected, 0),', to: 'roundsExpected: days.length,', why: 'المنتظرة عدد الأيّام' },
  { id: 'F5', file: 'facts.ts', from: 'day.flocks > top ? day.flocks : top', to: 'day.flocks', why: 'الأفواج آخر يوم لا أكبرها' },
  { id: 'F6', file: 'facts.ts', from: 'feedKg: feedRecorded ? month.feedKg : null,', to: 'feedKg: month.feedKg,', why: 'علف لم يُسجَّل «0 كغم»' },
  { id: 'F7', file: 'facts.ts', from: 'eggsTotal: eggsRecorded ? month.eggsTotal : null,', to: 'eggsTotal: month.eggsTotal,', why: 'بيض لم يُسجَّل صفراً' },
  { id: 'F8', file: 'facts.ts', from: 'eggsBroken: brokenRecorded ? month.eggsBroken : null,', to: 'eggsBroken: month.eggsBroken,', why: 'مكسور لم يُسجَّل صفراً' },
  { id: 'F9', file: 'facts.ts', from: '  for (const event of entry.events) {\n    if (!inPeriod(event.on, a)) continue;', to: '  for (const event of entry.events) {', why: 'أحداث الشهر كلّه في اليوم' },
  { id: 'F10', file: 'facts.ts', from: '    for (const day of sheet.days) {\n      if (!inPeriod(day.on, a)) continue;', to: '    for (const day of sheet.days) {', why: 'أيّام الورقة كلّها' },
  { id: 'F11', file: 'facts.ts', from: 'if (sheet.flock.kind !== kind) continue;', to: '', why: 'أوراق النوع الآخر' },
  { id: 'F12', file: 'facts.ts', from: 'if (day.dead > 0) dead.set(', to: 'if (day.dead >= 0) dead.set(', why: 'قاعة بلا هلاكات تُذكر' },
  { id: 'F13', file: 'facts.ts', from: 'const key = placeKey(place.site, place.hall);', to: 'const key = sheet.flock.id;', why: 'القاعة بفوجين سطران' },
  { id: 'F14', file: 'facts.ts', from: '(value === null ? sum : (sum ?? 0) + value)', to: '(value === null ? (sum ?? 0) : (sum ?? 0) + value)', why: 'غير المسجَّل صفراً' },
  { id: 'F15', file: 'facts.ts', from: 'if (day.on === a.to && day.eggsBalance !== null)', to: 'if (day.eggsBalance !== null)', why: 'رصيد كلّ يوم لا آخره' },
  { id: 'F16', file: 'facts.ts', from: 'return rx - ry;', to: 'return ry - rx;', why: 'جدول الحقل مقلوباً' },
  { id: 'F17', file: 'facts.ts', from: 'return rx === undefined ? 1 : -1;', to: 'return rx === undefined ? -1 : 1;', why: 'المحذوفة قبل الحاضرة' },
  { id: 'F18', file: 'facts.ts', from: 'return naturalCompare(x.site, y.site) || naturalCompare(x.hall, y.hall);', to: 'return 0;', why: 'بلا جدول الحقل بترتيب الأوراق' },
  { id: 'F19', file: 'facts.ts', from: 'export const TOP_ITEMS = 3;', to: 'export const TOP_ITEMS = 4;', why: 'أربع موادّ' },
  { id: 'F20', file: 'facts.ts', from: 'return x.revenue > y.revenue ? -1 : 1;', to: 'return x.revenue > y.revenue ? 1 : -1;', why: 'الأصغر أوّلاً' },
  { id: 'F21', file: 'facts.ts', from: 'return x.revenue === null ? 1 : -1;', to: 'return x.revenue === null ? -1 : 1;', why: 'بلا مبلغ أوّلاً' },
  { id: 'F22', file: 'facts.ts', from: 'return naturalCompare(x.label, y.label);', to: 'return 0;', why: 'التعادل بترتيب الخادم' },
  { id: 'F23', file: 'facts.ts', from: "row.state === 'out' && row.entered)", to: "row.state !== null && row.entered)", why: 'القليلة نافدة' },
  { id: 'F24', file: 'facts.ts', from: ' - a.flow.value.opening.inflow', to: '', why: 'أرصدة البداية داخلة' },
  { id: 'F25', file: 'facts.ts', from: ' - a.flow.value.transfer.outflow', to: '', why: 'التحويل خارج' },
  { id: 'F26', file: 'facts.ts', from: '!(box.archived && box.closing === 0n)', to: '!box.archived', why: 'المؤرشف برصيد يُخفى' },
  { id: 'F27', file: 'facts.ts', from: 'month.value.project.feedIssue ? month.value.project.feedIssue.issues : null', to: '(month.value.project.feedIssue?.issues ?? 0)', why: 'بلا صرف «0»' },
  { id: 'F28', file: 'facts.ts', from: 'if (day.on === a.to && day.liveEnd > 0) live.add(key);', to: 'if (day.liveEnd > 0) live.add(key);', why: 'قاعة أُغلقت أثناء الشهر حيّةٌ آخره' },
  { id: 'F29', file: 'facts.ts', from: 'day.liveEnd > 0) live.add', to: 'day.liveEnd >= 0) live.add', why: 'قاعة أُغلقت في اليوم حيّة' },
  { id: 'F30', file: 'facts.ts', from: 'vaccines: vaccines.sort(byPlace)', to: 'vaccines', why: 'اللقاحات بترتيب الخادم' },
  { id: 'F31', file: 'facts.ts', from: 'const places = a.order.ok ? a.order.value.sites.flatMap((site) => site.halls.map((hall) => ({ hall: hall.name, site: site.name }))) : [];', to: 'const places = [];', why: 'بلا قاعات جدول الحقل' },
  { id: 'F32', file: 'facts.ts', from: '[a.flow.value.transfer, a.flow.value.opening].some(', to: '[a.flow.value.transfer].some(', why: 'رصيد البداية لا يُستثنى' },
  { id: 'F33', file: 'facts.ts', from: 'part.inflow !== 0n || part.outflow !== 0n', to: 'part.inflow !== 0n', why: 'الخارج لا يُستثنى' },
  { id: 'L1', file: 'load.ts', from: 'if (from > today) return', to: 'if (from >= today) return', why: '«اليوم» مستقبلاً' },
  { id: 'L2', file: 'load.ts', from: 'const to = end > today ? today : end;', to: 'const to = end;', why: 'الشهر الجاري حتى آخره لا حتى يوم الخادم' },
  { id: 'L3', file: 'load.ts', from: 'monthDays(monthOf(from)).at(-1)', to: 'monthDays(monthOf(from)).at(0)', why: 'الشهر الماضي يومه الأوّل وحده' },
  { id: 'L4', file: 'load.ts', from: "(query.mode === 'day' ? today : `${monthOf(today)}-01`)", to: '(today)', why: 'هذا الشهر من يوم الخادم لا من أوّله' },
  { id: 'L5', file: 'load.ts', from: 'cycles.read.ok ? cycles.read.value.today : ', to: '', why: 'يوم الخادم لا يُؤخذ من الدورات' },
  { id: 'L6', file: 'load.ts', from: 'order.read.ok ? order.read.value.today : null', to: 'null', why: 'يوم الخادم لا يُؤخذ من ترتيب القاعات' },
  { id: 'L7', file: 'load.ts', from: 'if (today === null) throw history.reason;', to: "if (today === null) throw new Error('none');", why: 'علّةٌ غير علّة القاعات' },
  { id: 'L8', file: 'load.ts', from: "if (!coversPeriod(cycles, from)) throw new Error('flock_cycles.more');", to: '', why: 'قائمة مقصوصة تُعدّ كاملة' },
  { id: 'L9', file: 'load.ts', from: 'cycle.placedOn <= to && cycle.through >= from', to: 'cycle.placedOn <= to', why: 'ورقة دورة أُغلقت قبل المدّة' },
  { id: 'L10', file: 'load.ts', from: 'cycle.placedOn <= to && ', to: '', why: 'ورقة دورة بدأت بعد المدّة' },
  { id: 'L11', file: 'load.ts', from: 'const SHEETS_AT_ONCE = 4;', to: 'const SHEETS_AT_ONCE = 10;', why: 'الأوراق كلّها معاً' },
  { id: 'L12', file: 'load.ts', from: 'wanted.slice(start, start + SHEETS_AT_ONCE)', to: 'wanted.slice(start, start + 1)', why: 'ورقة من كلّ أربع' },
  { id: 'L13', file: 'load.ts', from: 'reads.every((entry) => !entry.read.ok)', to: 'reads.some((entry) => !entry.read.ok)', why: 'قراءة واحدة تعذّرت تُسقط التقرير' },
  { id: 'L14', file: 'load.ts', from: 'if (reads.every((entry) => !entry.read.ok)) throw stock.reason;', to: '', why: 'تقريرٌ كلّه «تعذّر»' },
  { id: 'L15', file: 'load.ts', from: 'const reads = [history, stock,', to: 'const reads = [order, history, stock,', why: 'الترتيب وحده يُعدّ قراءة' },
  { id: 'L16', file: 'load.ts', from: 'all.read.ok && transfer.read.ok && opening.read.ok', to: 'all.read.ok && transfer.read.ok', why: 'حركةٌ وأرصدة البداية تعذّرت' },
  { id: 'L17', file: 'load.ts', from: 'monthLabel: monthLabel(monthOf(from)),', to: 'monthLabel: monthLabel(monthOf(today)),', why: 'الشهر الماضي باسم الجاري' },
  { id: 'L18', file: 'load.ts', from: "query.mode === 'month' ? settle(loadMonthSummary(from)) : Promise.resolve(null)", to: 'settle(loadMonthSummary(from))', why: 'اليوم بخلاصة شهر' },
  { id: 'L19', file: 'load.ts', from: 'settle(loadDayBalanceSections(to))', to: 'settle(loadDayBalanceSections(from))', why: 'الرصيد أوّل المدّة' },
  { id: 'L20', file: 'load.ts', from: "cls: 'transfer'", to: "cls: 'opening'", why: 'التحويل لا يُطرح' },
  { id: 'L21', file: 'load.ts', from: 'settle(loadHallsHistory(query.anchor))', to: 'settle(loadHallsHistory(null))', why: 'الشهر الماضي بقاعات الجاري' },
  { id: 'L22', file: 'load.ts', from: 'return from > oldest;', to: 'return from >= oldest;', why: 'الغائب أُغلق في أوّل المدّة' },
  { id: 'L23', file: 'load.ts', from: 'closed.length === 0 || closed.some((cycle) => cycle.closedOn === null)', to: 'closed.length === 0', why: 'إغلاقٌ مجهول اليوم' },
  { id: 'L24', file: 'load.ts', from: 'if (!cycles.more) return true;', to: 'if (cycles.more) return true;', why: 'المقصوصة كاملة والكاملة مقصوصة' },
  // 0043: الشراء عدداً، و«لم يُنتج المعمل»، والنافدة ما دخلت، والتحويل، وبالكمية، والغاز والكاز صفراً، والمحلّلان.
  { id: 'S69', file: 'story.ts', from: 'fmtCounted(BigInt(n) * MILLI_PER_UNIT, label, forms)', to: 'fmtCounted(BigInt(n), label, forms)', why: 'العدد بالآلاف «0.005 مرّة»' },
  { id: 'S70', file: 'story.ts', from: "two: t('story.n.time.two', 'مرّتين')", to: "two: t('story.n.time.two', 'مرّتان')", why: '«اشترينا مرّتان»' },
  { id: 'S71', file: 'story.ts', from: "two: t('story.n.earlier.two', 'شراءين')", to: "two: t('story.n.earlier.two', 'شراءان')", why: '«سعر شراءان»' },
  { id: 'S72', file: 'story.ts', from: "many: t('story.n.transfer.many', 'تحويلاً آخر')", to: "many: t('story.n.transfer.many', 'تحويل آخر')", why: '«11 تحويل آخر»' },
  { id: 'S73', file: 'story.ts', from: "if (sheets.gas === 0 && sheets.kerosene === 0) return t('story.fuel.zero', 'وسُجّل الغاز والكاز صفراً.');", to: '', why: '«الغاز صفراً والكاز صفراً»' },
  { id: 'S74', file: 'story.ts', from: 'sheets.gas === null ? null :', to: 'false ? null :', why: 'غاز لم يُسجَّل «صفراً»' },
  { id: 'S75', file: 'story.ts', from: 'sheets.kerosene === null ? null :', to: 'false ? null :', why: 'كاز لم يُسجَّل «صفراً»' },
  { id: 'S76', file: 'story.ts', from: "if (gas !== null && kerosene !== null) return t('story.fuel.pair'", to: "if (false) return t('story.fuel.pair'", why: 'الغاز وحده حين سُجّل الاثنان' },
  { id: 'S77', file: 'story.ts', from: 'return only === null ? null :', to: 'return only !== null ? null :', why: 'الواحد منهما لا يُقال' },
  { id: 'S78', file: 'story.ts', from: "mode === 'day' ? t('story.purchases.none.day'", to: "mode !== 'day' ? t('story.purchases.none.day'", why: 'اليوم «في هذا الشهر»' },
  { id: 'S79', file: 'story.ts', from: '} else if (p.unpriced === 0) out.push(', to: '} else if (p.unpriced < 0) out.push(', why: 'بسعر كلّه «و0 بلا سعر»' },
  { id: 'S80', file: 'story.ts', from: 'else if (p.priced === 0) out.push(', to: 'else if (p.priced < 0) out.push(', why: 'بلا سعر كلّه «0 منها بسعر»' },
  { id: 'S81', file: 'story.ts', from: "else if (p.count === 2) out.push(t('story.purchases.split_two'", to: "else if (p.count === 3) out.push(t('story.purchases.split_two'", why: 'مرّتان «واحدة منها وواحدة»' },
  { id: 'S82', file: 'story.ts', from: "n === 1 ? t('story.part.one', 'واحدة')", to: "n === 0 ? t('story.part.one', 'واحدة')", why: '«1 منها»' },
  { id: 'S83', file: 'story.ts', from: 'priced: part(p.priced), unpriced: part(p.unpriced)', to: 'priced: part(p.unpriced), unpriced: part(p.priced)', why: 'القسمان مقلوبان' },
  { id: 'S84', file: 'story.ts', from: 'if (p.later.count > 0) {', to: 'if (p.later.count > 1) {', why: 'شراء واحد أُكمل سعره لا يُقال' },
  { id: 'S85', file: 'story.ts', from: "if (diff !== null && diff > 0n) out.push(t('story.later.up'", to: "if (diff !== null && diff >= 0n) out.push(t('story.later.up'", why: '«بزيادة 0 دينار»' },
  { id: 'S86', file: 'story.ts', from: 'diff: dinar(-diff)', to: 'diff: dinar(diff)', why: '«بنقص سالب»' },
  { id: 'S87', file: 'story.ts', from: "else if (diff !== null && diff < 0n) out.push(t('story.later.down'", to: "else if (false) out.push(t('story.later.down'", why: 'النقص بلا مبلغه' },
  { id: 'S88', file: 'story.ts', from: "if (p.cash === 0n) return t('story.purchases.amount.credit'", to: "if (p.cash === 1n) return t('story.purchases.amount.credit'", why: 'دين كلّه «0 دينار نقداً»' },
  { id: 'S89', file: 'story.ts', from: "if (!counts.ok) out.push(t('story.counts.failed', 'تعذّرت قراءة المشتريات وإنتاج المعمل.'));", to: 'if (!counts.ok) out.push();', why: 'العدد تعذّر بلا جملة' },
  { id: 'S90', file: 'story.ts', from: 'else out.push(...purchaseSentences(counts.value.purchases, facts.mode));', to: "else out.push(...purchaseSentences(counts.value.purchases, 'month'));", why: 'اليوم بشراء الشهر' },
  { id: 'S91', file: 'story.ts', from: "if (month !== null && !month.ok) out.push(t('story.month.failed'", to: "if (false) out.push(t('story.month.failed'", why: 'مبلغ الشهر تعذّر بلا جملة' },
  { id: 'S92', file: 'story.ts', from: 'const amount = month !== null && month.ok ? amountSentence(month.value.purchases) : null;', to: 'const amount = null;', why: 'الشهر بلا مبلغه' },
  { id: 'S93', file: 'story.ts', from: "else if (mill !== null) out.push(facts.mode === 'day'", to: "else if (false) out.push(facts.mode === 'day'", why: 'معمل بلا إنتاج لا يُقال' },
  { id: 'S94', file: 'story.ts', from: "facts.mode === 'day' ? t('story.production.none.day'", to: "facts.mode !== 'day' ? t('story.production.none.day'", why: '«لم يُنتج في هذا الشهر» يوماً' },
  { id: 'S95', file: 'story.ts', from: 'const mill = counts.ok ? counts.value.mill : null;', to: 'const mill = null;', why: 'المعمل لا يُقال' },
  { id: 'S96', file: 'story.ts', from: 'const issued = month !== null && month.ok ? month.value.feedIssues : null;', to: 'const issued = null;', why: 'الصرف لا يُقال' },
  { id: 'S97', file: 'story.ts', from: "if (named.length > 0) out.push(t('story.top.qty'", to: "if (false) out.push(t('story.top.qty'", why: 'بالكمية لا يُقال' },
  { id: 'S98', file: 'story.ts', from: 'const byQty = facts.topQty.ok ? facts.topQty.value : [];', to: 'const byQty = facts.top.ok ? facts.top.value : [];', why: 'بالكمية = بالمبلغ' },
  { id: 'S99', file: 'story.ts', from: "row.qty !== null && row.unit !== null ? t('story.top.item_qty'", to: "false ? t('story.top.item_qty'", why: 'بالكمية بلا كمّيّاتها' },
  { id: 'S100', file: 'story.ts', from: "if (flow.ok) out.push(t('story.transfer.failed'", to: "if (true) out.push(t('story.transfer.failed'", why: 'تعذّر التحويل مرّتين' },
  { id: 'S101', file: 'story.ts', from: '} else if (transfers.value.lines.length > 0) {', to: '} else if (transfers.value.lines.length >= 0) {', why: '«وحُوِّل .» بلا تحويل' },
  { id: 'S102', file: 'story.ts', from: 'if (rest !== null) {', to: 'if (false) {', why: 'ما بعد الحدّ يُسكت عنه' },
  { id: 'S103', file: 'story.ts', from: "rest.count === 1 ? t('story.transfer.rest_one'", to: "rest.count === 0 ? t('story.transfer.rest_one'", why: '«تحويل آخر بمجموع»' },
  { id: 'S104', file: 'story.ts', from: "if (line.reversal) return t('story.transfer.reversal'", to: "if (false) return t('story.transfer.reversal'", why: 'الإلغاء تحويلٌ جديد' },
  { id: 'S105', file: 'story.ts', from: "if (line.voided) return t('story.transfer.voided'", to: "if (false) return t('story.transfer.voided'", why: 'الملغى بلا علامته' },
  { id: 'S106', file: 'story.ts', from: "'من «{from}» إلى «{to}» {amount}'", to: "'من {from} إلى {to} {amount}'", why: '«صندوق 2 500,000» رقماً واحداً' },
  { id: 'F34', file: 'facts.ts', from: "row.state === 'out' && row.entered", to: "row.state === 'out'", why: 'ما لم يدخل نافد' },
  { id: 'F35', file: 'facts.ts', from: 'a.counts.value.from !== a.from || ', to: '', why: 'جوابٌ يبدأ بغير المدّة يُصدَّق' },
  { id: 'F36', file: 'facts.ts', from: ' || a.counts.value.to !== a.to', to: '', why: 'جوابٌ ينتهي بغير المدّة يُصدَّق' },
  { id: 'F37', file: 'facts.ts', from: 'mill: a.counts.value.mill })', to: 'mill: null })', why: 'المعمل لا يُقال' },
  { id: 'F38', file: 'facts.ts', from: 'export const TRANSFER_ROWS = 20;', to: 'export const TRANSFER_ROWS = 10;', why: 'حدٌّ غير الذي سُجّل' },
  { id: 'F39', file: 'facts.ts', from: 'if (row.outflow === 0n) continue;', to: '', why: 'الوجه الداخل تحويلٌ ثانٍ' },
  { id: 'F40', file: 'facts.ts', from: 'if (row.counterAccount === null) return NOT_READ;', to: '', why: 'وجهٌ بلا صندوق آخر' },
  { id: 'F41', file: 'facts.ts', from: 'voided: row.reversed,', to: 'voided: false,', why: 'الملغى بلا علامته' },
  { id: 'F42', file: 'facts.ts', from: 'reversal: row.reverses !== null', to: 'reversal: false', why: 'الإلغاء بلا علامته' },
  { id: 'F43', file: 'facts.ts', from: 'moves.totals.count / 2 - lines.length', to: 'moves.totals.count - lines.length', why: 'الباقي بالحركات لا بالتحويلات' },
  { id: 'F44', file: 'facts.ts', from: 'moves.totals.outflow - lines.reduce((sum, line) => sum + line.amount, 0n)', to: 'moves.totals.outflow', why: 'مجموع الباقي بما قُرئ' },
  { id: 'F45', file: 'facts.ts', from: '!Number.isInteger(count) || ', to: '', why: 'نصف تحويل' },
  { id: 'F46', file: 'facts.ts', from: 'count < 0 || ', to: '', why: 'باقٍ سالب' },
  { id: 'F47', file: 'facts.ts', from: '(count === 0) !== (total === 0n) || ', to: '', why: 'مبلغٌ بلا باقٍ' },
  { id: 'F48', file: 'facts.ts', from: ' || (lines.length === 0 && count > 0)', to: '', why: 'تحويلٌ موجود يُسكت عنه' },
  { id: 'F49', file: 'facts.ts', from: 'rest: count === 0 ? null : { count, total }', to: 'rest: null', why: 'ما بعد الحدّ يُسقط' },
  { id: 'F50', file: 'facts.ts', from: 'const same = amount.filter((row) => row.baseUnit === unit);', to: 'const same = amount;', why: 'كيلو ولتر في ترتيب واحد' },
  { id: 'F51', file: 'facts.ts', from: '.filter((row) => positive(row) && row.baseUnit !== null)', to: '.filter(() => true)', why: 'بلا كمية في الترتيب' },
  { id: 'F52', file: 'facts.ts', from: '(x.qty as Milli) > (y.qty as Milli) ? -1 : 1', to: '(x.qty as Milli) > (y.qty as Milli) ? 1 : -1', why: 'الأقلّ أوّلاً' },
  { id: 'F53', file: 'facts.ts', from: 'qty.every((row, i) => row === same[i]) ? [] :', to: 'false ? [] :', why: 'الترتيب نفسه مرّتين' },
  { id: 'F54', file: 'facts.ts', from: 'topQty: a.top.ok ? okRead(topByQty(a.top.value)) : NOT_READ,', to: 'topQty: a.top.ok ? okRead([]) : NOT_READ,', why: 'بالكمية لا يُقال' },
  { id: 'F55', file: 'facts.ts', from: 'transfers: a.transfers.ok ? transfersFacts(a.transfers.value) : NOT_READ,', to: 'transfers: NOT_READ,', why: 'التحويل تعذّر دائماً' },
  { id: 'F56', file: 'facts.ts', from: 'cash: month.value.project.purchases.cash, credit: month.value.project.purchases.credit', to: 'cash: month.value.project.purchases.credit, credit: month.value.project.purchases.cash', why: 'النقد والدين مقلوبان' },
  { id: 'L25', file: 'load.ts', from: 'settle(loadStoryCounts(from, to))', to: 'settle(loadStoryCounts(from, from))', why: 'الشهر بعدد يومه الأوّل' },
  { id: 'L26', file: 'load.ts', from: "cls: 'transfer', limit: TRANSFER_ROWS", to: "cls: 'transfer', limit: 1", why: 'التحويل بحدّ وجه واحد' },
  { id: 'L27', file: 'load.ts', from: 'const reads = [history, stock, counts, month,', to: 'const reads = [history, stock, month,', why: 'عدد الشراء ليس قراءة' },
  { id: 'L28', file: 'load.ts', from: 'counts: storyCountsMissing(counts.reason) ? null : counts.read,', to: 'counts: storyCountsMissing(counts.reason) ? null : NOT_READ,', why: 'العدد تعذّر دائماً' },
  { id: 'L29', file: 'load.ts', from: 'transfers: transfer.read,', to: 'transfers: NOT_READ,', why: 'التحويل تعذّر دائماً' },
  { id: 'P1', file: 'dayBalance.ts', from: "entered: 'entered' in row ? bool(row, 'entered') : true,", to: "entered: 'entered' in row ? bool(row, 'entered') : false,", why: 'خادم قبل 0043 بلا نافدة' },
  { id: 'P2', file: 'dayBalance.ts', from: "entered: 'entered' in row ? bool(row, 'entered') : true,", to: 'entered: true,', why: 'entered لا يُقرأ' },
  { id: 'P3', file: 'storyCounts.ts', from: "if (counts.priced + counts.unpriced !== counts.count) throw new RowShapeError('purchases');", to: '', why: 'قسمان لا يجمعان العدد' },
  { id: 'P4', file: 'storyCounts.ts', from: "diff: later.diff === null ? null : filsOf(later, 'diff')", to: "diff: filsOf(later, 'diff')", why: 'القناع يرمي' },
  { id: 'P5', file: 'storyCounts.ts', from: "mill: bool(mill, 'exists') ? {", to: 'mill: true ? {', why: 'بلا معمل يرمي' },
  { id: 'P6', file: 'storyCounts.ts', from: 'if (!DAY_SHAPE.test(value)) throw new RowShapeError(field);', to: '', why: 'تاريخ بلا شكله' },
  { id: 'P7', file: 'storyCounts.ts', from: 'if (value === null) throw new RowShapeError(field);', to: '', why: 'عددٌ فارغ يُقبل' },
  // خادمٌ قبل 0043 (B7b وF6 وF7b وL16)، والجزء «اثنتان».
  { id: 'S107', file: 'story.ts', from: "n === 2 ? t('story.part.two', 'اثنتان')", to: "n === 0 ? t('story.part.two', 'اثنتان')", why: '«2 منها»' },
  { id: 'S108', file: 'story.ts', from: 'const out = counts === null ? storeBefore0043(facts) : countedStore(facts, counts);', to: 'const out = countedStore(facts, counts ?? NOT_READ);', why: 'خادمٌ قبل 0043 «تعذّرت»' },
  { id: 'S109', file: 'story.ts', from: "if (month === null) return [t('story.store.day_note', 'مشتريات اليوم وإنتاج المعمل فيه تظهر مجموعةً في تقرير الشهر.')];", to: 'if (month === null) return [];', why: 'يومٌ من خادمٍ قبل 0043 بلا جملته' },
  { id: 'S110', file: 'story.ts', from: "if (!month.ok) return [t('story.store.month_failed', 'تعذّرت قراءة مشتريات الشهر وإنتاجه.')];", to: 'if (!month.ok) return [];', why: 'الخلاصة تعذّرت بلا جملة' },
  { id: 'S111', file: 'story.ts', from: "if (p.count === 0) out.push(t('story.purchases.none'", to: "if (p.count < 0) out.push(t('story.purchases.none'", why: '«سُجّلت 0 عملية شراء»' },
  { id: 'S112', file: 'story.ts', from: 'else if (p.total === 0n && p.cash === 0n) out.push(', to: 'else if (p.total === 0n) out.push(', why: 'مبلغٌ صفر بنقدٍ «بلا سعر» (قبل 0043)' },
  { id: 'S113', file: 'story.ts', from: "else if (p.credit === 0n) out.push(t('story.purchases.cash'", to: "else if (p.credit === 1n) out.push(t('story.purchases.cash'", why: 'نقداً كلّه «و0 دينار بالدين» (قبل 0043)' },
  { id: 'S114', file: 'story.ts', from: "else if (p.cash === 0n) out.push(t('story.purchases.credit'", to: "else if (p.cash === 1n) out.push(t('story.purchases.credit'", why: 'دينٌ كلّه «0 دينار نقداً» (قبل 0043)' },
  { id: 'S115', file: 'story.ts', from: 'made !== null && made.batches > 0', to: 'made !== null && made.batches >= 0', why: '«أنتج المعمل 0 كغم» (قبل 0043)' },
  { id: 'S116', file: 'story.ts', from: 'const made = month.value.production;', to: 'const made = null;', why: 'إنتاج الشهر لا يُقال (قبل 0043)' },
  { id: 'S117', file: 'story.ts', from: "many: t('story.n.purchase.many', 'عمليةَ شراء')", to: "many: t('story.n.purchase.many', 'عملية شراء')", why: '«12 عملية شراء»' },
  { id: 'F57', file: 'facts.ts', from: 'count: month.value.project.purchases.count,', to: 'count: 0,', why: 'عدد الشراء من الخلاصة صفرٌ (قبل 0043)' },
  { id: 'F58', file: 'facts.ts', from: 'production: month.value.project.production ?', to: 'production: false ?', why: 'إنتاج الشهر لا يُقرأ (قبل 0043)' },
  { id: 'F59', file: 'facts.ts', from: 'if (a.counts === null) return null;', to: 'if (a.counts === null) return NOT_READ;', why: 'خادمٌ قبل 0043 «تعذّرت»' },
  { id: 'L30', file: 'load.ts', from: 'storyCountsMissing(counts.reason) ? null : counts.read', to: 'counts.read', why: 'خادمٌ قبل 0043 «تعذّرت»' },
  { id: 'L31', file: 'load.ts', from: 'storyCountsMissing(counts.reason) ? null', to: 'counts.read.ok === false ? null', why: 'كلّ تعذّرٍ بجمل ما قبل 0043' },
  { id: 'P8', file: 'storyCounts.ts', from: "error.code === 'PGRST202' || error.code === '42883'", to: "error.code === 'PGRST202'", why: '42883 «تعذّرت»' },
  { id: 'P9', file: 'storyCounts.ts', from: "(error.code === 'PGRST202' || error.code === '42883')", to: "error.code === '42883'", why: 'PGRST202 «تعذّرت»' },
  { id: 'P10', file: 'storyCounts.ts', from: 'error instanceof RejectedError && ', to: "error !== null && typeof error === 'object' && 'code' in error && ", why: 'ما لم يصنّفه core رفضاً غيابٌ' },
  // 0046: «أكثر ما بيع» بعد المرتجع (F12)، والمرتجع من load.ts (L17)، وreturns.ts (R1–R3).
  { id: 'F60', file: 'facts.ts', from: 'row.parts === null || row.parts.returns === 0n || row.parts.sales > row.parts.returns', to: 'true', why: 'ما رجع كلّه في «أكثر ما بيع»' },
  { id: 'F61', file: 'facts.ts', from: 'row.parts.returns === 0n || ', to: '', why: 'ما بيع بلا ثمن ولا مرتجع يسقط' },
  { id: 'F62', file: 'facts.ts', from: 'row.parts.sales > row.parts.returns', to: 'row.parts.sales >= row.parts.returns', why: 'ما رجع كلّه بصافٍ صفر يُذكر' },
  { id: 'F63', file: 'facts.ts', from: 'row.parts === null || ', to: '', why: 'صفّ ما قبل 0046 يرمي' },
  { id: 'F64', file: 'facts.ts', from: 'return byAmount(report.rows.filter(sold)).slice(0, TOP_ITEMS)', to: 'return byAmount(report.rows).slice(0, TOP_ITEMS)', why: 'أكثرها بيعاً بما رجع كلّه' },
  { id: 'F65', file: 'facts.ts', from: 'const amount = byAmount(report.rows.filter(sold))', to: 'const amount = byAmount(report.rows)', why: 'بالكمية بما رجع كلّه' },
  // مراجعة 0046 UB2-2: كمية الصافي صفرٌ أو سالبة.
  { id: 'F66', file: 'facts.ts', from: 'qty: positive(row) ? row.qty : null,', to: 'qty: row.qty,', why: '«ذرة (-50 كغم…)» في أكثر ما بيع' },
  { id: 'F67', file: 'facts.ts', from: '.filter((row) => positive(row) && row.baseUnit !== null)', to: '.filter((row) => row.qty !== null && row.baseUnit !== null)', why: 'بالكمية بصافٍ صفر أو سالب' },
  { id: 'L32', file: 'load.ts', from: 'returns: storyReturns(answers.sales) }', to: 'returns: null }', why: 'المرتجع لا يصل الصفحة' },
  { id: 'R1', file: 'returns.ts', from: '  if (!sales.ok) return null;\n', to: '', why: 'المبيعات تعذّرت فترمي' },
  { id: 'R2', file: 'returns.ts', from: 'if (returns === null || returns.count === 0 ||', to: 'if (returns.count === 0 ||', why: 'خادمٌ قبل 0046 يرمي' },
  { id: 'R3', file: 'returns.ts', from: 'returns.count === 0 || ', to: '', why: 'الملغى وحده «سُجّل 0 مرتجع»' },
  { id: 'R4', file: 'returns.ts', from: 'returns.amount === null || ', to: '', why: 'بلا مبلغ' },
  { id: 'R5', file: 'returns.ts', from: ' || returns.refunded === null) return null;', to: ') return null;', why: 'بلا ما رُدّ' },
  { id: 'R6', file: 'returns.ts', from: 'if (net === null || net.revenue === null) return null;', to: 'if (net.revenue === null) return null;', why: 'بلا صافٍ يرمي' },
  { id: 'R7', file: 'returns.ts', from: 'if (net === null || net.revenue === null) return null;', to: 'if (net === null) return null;', why: 'صافٍ بلا مبلغه' },
  { id: 'R8', file: 'returns.ts', from: 'amount: returns.amount, refunded: returns.refunded', to: 'amount: returns.refunded, refunded: returns.amount', why: 'المبلغ وما رُدّ مقلوبان' },
  { id: 'R9', file: 'returns.ts', from: "if (n === 1) return t('story.n.return.one'", to: "if (n === 0) return t('story.n.return.one'", why: '«1 مرتجع»' },
  { id: 'R10', file: 'returns.ts', from: "if (n === 2) return t('story.n.return.two'", to: "if (n === 0) return t('story.n.return.two'", why: '«2 مرتجع»' },
  { id: 'R11', file: 'returns.ts', from: "if (form === 'few')", to: 'if (false)', why: '«3 مرتجع»' },
  { id: 'R12', file: 'returns.ts', from: "if (form === 'many')", to: 'if (false)', why: '«11 مرتجع»' },
  { id: 'R13', file: 'returns.ts', from: 'amount % FILS_PER_DINAR === 0n ? 0 : 2', to: '2', why: 'الدينار الصحيح بمرتبتين' },
  { id: 'R14', file: 'returns.ts', from: 'amount % FILS_PER_DINAR === 0n ? 0 : 2', to: '0', why: 'الكسر يرمي' },
  { id: 'R15', file: 'returns.ts', from: 'if (net > 0n)', to: 'if (net >= 0n)', why: '«الصافي 0 دينار»' },
  { id: 'R16', file: 'returns.ts', from: 'if (net === 0n)', to: 'if (false)', why: '«زاد المرتجع 0 دينار»' },
  { id: 'R17', file: 'returns.ts', from: '{ over: dinar(-net) }', to: '{ over: dinar(net) }', why: 'السالب بإشارة' },
  { id: 'R18', file: 'returns.ts', from: 'if (r.refunded === 0n)', to: 'if (false)', why: '«رُدّ منه نقداً 0 دينار»' },
  { id: 'R19', file: 'returns.ts', from: 'if (r.refunded === r.amount)', to: 'if (false)', why: '«رُدّ منه نقداً» كلّه' },
  { id: 'R20', file: 'returns.ts', from: 'refunded: dinar(r.refunded)', to: 'refunded: dinar(r.amount)', why: 'ما رُدّ = المبلغ' },
  { id: 'R21', file: 'returns.ts', from: 'return money !== null && money.open !== null && money.credit > 0n ? 2 : 1;', to: 'return 1;', why: 'قبل جملة الباقي' },
  { id: 'R22', file: 'returns.ts', from: 'money.open !== null && ', to: '', why: 'بعد جملة باقٍ لا تُقال' },
  { id: 'R23', file: 'returns.ts', from: 'money.credit > 0n ? 2 : 1', to: 'money.credit >= 0n ? 2 : 1', why: 'نقداً كلّه بعد أكثرها بيعاً' },
  { id: 'R24', file: 'returns.ts', from: 'money !== null && money.open', to: 'money.open', why: 'بلا مال يرمي' },
  { id: 'R25', file: 'returns.ts', from: 'if (returns === null || !facts.sales.ok) return story;', to: 'if (returns === null) return story;', why: 'المبيعات تعذّرت فيرمي' },
  { id: 'R26', file: 'returns.ts', from: 'if (returns === null || !facts.sales.ok) return story;', to: 'if (!facts.sales.ok) return story;', why: 'بلا مرتجع يرمي' },
  { id: 'R27', file: 'returns.ts', from: "if (section.key !== 'sales') return section;", to: 'if (false) return section;', why: 'الجملة في كلّ قسم' },
  { id: 'R28', file: 'returns.ts', from: 'sentences.splice(at, 0, returnsSentence(returns));', to: 'sentences.push(returnsSentence(returns));', why: 'آخر القسم بعد الملغى' },
];

export default async function (t) {
  t.ok(real !== null, 'fixtures/story-0043.json موجودة (يكتبها supabase/tests/story.test بـSTORY_SAMPLES_OUT=1)');
  // P0 المصنّف الحقيقيّ: story_counts الغائبة كما يرجعها PostgREST (PGRST202 بـ404) وبوستغريس (42883) «غير موجودة» (L16 يعيدها كما يرميها)، والرفض
  // برمز آخر وانقطاع الشبكة والبوّابة وصلاحية الدالّة وما لم يصنّفه core لا: تعذُّرٌ لا جمل ما قبل 0043.
  try {
    const core = await classifierBundle();
    const missing = (failure, status, wasOnline = true) => core.storyCountsMissing(core.classifyPostgrest(failure, status, 'rpc', wasOnline));
    t.same(
      [
        missing({ code: 'PGRST202', message: 'Could not find the function public.story_counts(p_from, p_to) in the schema cache', hint: null }, 404),
        missing({ code: '42883', message: 'function public.story_counts(date, date) does not exist' }, 404),
        missing({ code: 'P0001', message: 'range_too_long', hint: 'المدّة أطول من سنة' }, 400),
        missing({ code: 'PGRST203', message: 'Could not choose the best candidate function' }, 300),
        missing({ code: '42501', message: 'permission denied for function story_counts' }, 403),
        missing({}, 0, false),
        missing({}, 504),
      ],
      [true, true, false, false, false, false, false],
      'P0 story_counts الغائبة كما يصنّفها core الحقيقيّ (PGRST202 بـ404، و42883): «غير موجودة»؛ والرفض والالتباس والصلاحية والانقطاع والبوّابة لا',
    );
    t.same(
      [core.storyCountsMissing({ code: 'PGRST202' }), core.storyCountsMissing(Object.assign(new Error('PGRST202'), { code: 'PGRST202' })), core.storyCountsMissing(null)],
      [false, false, false],
      'P0 ما لم يصنّفه core رفضاً لا يُعدّ غياباً',
    );
  } catch (error) {
    t.ok(false, `P0: رمى ${error?.stack ?? error}`);
  }
  const p = await parsers();
  const suite = async (m, pm, h) => {
    builderSuite(m, h);
    mapperSuite(m, pm, h);
    await realSuite(m, h);
    await loadSuite(m, h);
    returnsSuite(m, pm, h);
  };
  await suite(await logic(), p, t);
  let caught = 0;
  for (const mutant of MUTANTS) {
    let m;
    let pm = p;
    try {
      m = await logic(mutant);
      if (PARSER_FILES.includes(mutant.file)) pm = await parsers(mutant);
    } catch (error) {
      t.ok(false, `${mutant.id} لا تنطبق: ${error.message}`);
      continue;
    }
    const probe = createHarness();
    try {
      await suite(m, pm, probe.t);
    } catch {
      probe.t.ok(false, 'crashed');
    }
    const hit = probe.result().failures.length > 0;
    if (hit) caught += 1;
    t.ok(hit, `${mutant.id} (${mutant.why}) يمسكها الفحص`);
  }
  console.log(`  story: ${caught} of ${MUTANTS.length} mutants caught`);
}
