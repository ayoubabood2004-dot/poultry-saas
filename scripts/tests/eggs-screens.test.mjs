// «قاعة البيض كورقة الإكسل» (عقد 0042 المرحلة ١، الشاشات أ وب وج؛ رسالة المالك 2026-12-05 بصورتي ورقته «قاعة البياض (2) شهر 2026-12»، وأجوبته):
// الشاشات الحقيقية (FarmRoutes: ورقة القاعة وجدول الحقل والجولة، وتقرير الشهر MonthReportPage) بـreact-dom/client الحقيقي على DOM صغير (dom.mjs)، والطابور
// الحقيقي على fake-indexeddb، والمحلّلات الحقيقية على العيّنة اليدوية للعقد (fixtures/eggs-0042.hand.json: ورقة المالك كما في صورته، ووجبة بشهرين يصير
// رصيدها سالباً؛ وعيّنات القاعدة الحقيقية معها في X)، والناقل الحقيقي على خادم PostgREST مزيّف. كلّ حالة تفشل على الشفرة قبلها (لا كارتون
// ولا تسويق ولا رصيد).
// D الوحدات (src/domain/eggs.ts): الخاصّية eggsOf(eggParts(n)) + rest = |n|، والحمل (20 كارتوناً و12 طبقة = 21 كارتوناً)، والحدّ، وقراءة الخانتين، والجملة.
// P المحلّلات: hall_sheet بمفاتيح 0042 وبلاها (قارئ قبلها: null وبلا أشهر)، والصرامة لكلّ مفتاح جديد، وملخّص الفوج، وأجوبة الكتّاب الثلاثة.
// T الناقل: set_flock_eggs_out وadd_flock_eggs_out وset_flock_eggs_opening بمعاملات العقد، وأجوبتها إلى نتيجة الطابور.
// O الطابور: تسويق الورقة يندمج بأحدثه، وإضافات الجولة تُجمع، والرصيد السابق بنسخته على الوجبة (0 = لم يُكتب)، ولا تدخل مجموع اليوم ولا تقطع دمجه،
//   والنسخة بعد الحفظ تنتقل إلى ما بعدها، والحدود.
// S الورقة: الأعمدة برأس من سطرين، وأوراق الأشهر (الحاليّ أوّلاً) وسطر مجموع الشهر من months، وسطر «رصيد سابق» (يُكتب في الشهر الأوّل، وللقراءة بعده)،
//   وكلّ خانة إلى عمليتها ونسختها، والرصيد للقراءة ويتبع ما على الجهاز، والسالب جملة، وقارئ قبل 0042.
// M تقرير الشهر. F جدول الحقل بالكارتون والطبقة (عمود لكلٍّ والوحدة في رأسه). R الجولة: التسويق add_flock_eggs_out، و«اليوم حتى الآن» والرصيد الآن،
//   ورفّ المراجعة لتسويقٍ ردّه الخادم (stale_eggs_out).
// X عيّنات القاعدة الحقيقية (fixtures/eggs-0042.json من supabase/tests/eggs.test.mjs بـEGGS_SAMPLES_OUT على هجرة 0042؛ غيابها يُفشل الملفّ لا يتخطّاه):
//   كلّ عيّنة بالمحلّلات الحقيقية وبالناقل الحقيقي، وورقة البيّاض منها بأوراق أشهرها وسطر مجموع كلّ شهر وسطر «رصيد سابق» (وجبة بعمر 0)، والجملة السالبة،
//   وورقة اللحم كما كانت، وتقرير الشهر، وجدول الحقل والجولة من ملخّص الفوج؛ والمركون بمفاتيحه الثلاثة (eggs_out وeggs_out_add وeggs_opening).
// ومنذ 0044 (عقد 0044 البند 7، كلمة المالك «التسويق يُعرض ولا يُكتب»): خانة التسويق في الورقة للعرض بتلميح «من «الحسابات»» وعنوانها يقوله، وبطاقة الجولة
//   بلا خانتيه؛ فحالات كتابة التسويق من الشاشتين صارت فحوصاً لامتناعها، وما بقي من منطقها المشترك (F3 في خانات البيض) يُفحص على الإنتاج، وما في طابور
//   الجهاز من قبل (تطبيقٌ قبل التحديث) يُعرض «بانتظار الرفع» ويرتفع ويُراجَع كما كان (S4 وS6 وV1 وV2 وV6 وR رفّ المراجعة).
import 'fake-indexeddb/auto';
import { build } from 'esbuild';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { descendants, Element, fire, installDom, settle } from './dom.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const FIX = JSON.parse(readFileSync(path.join(ROOT, 'scripts', 'tests', 'fixtures', 'eggs-0042.hand.json'), 'utf8'));
// عيّنات القاعدة الحقيقية (0042): تُقرأ عند تحميل الملفّ، فغيابها يُسقطه كلّه (لا تخطّي).
const REAL = JSON.parse(readFileSync(path.join(ROOT, 'scripts', 'tests', 'fixtures', 'eggs-0042.json'), 'utf8'));
const REAL_FLOCKS = JSON.stringify(path.join(ROOT, 'src', 'lib', 'repo', 'flocks.ts'));
const REAL_SHEET = JSON.stringify(path.join(ROOT, 'src', 'lib', 'repo', 'hallSheet.ts'));
const STUBS = {
  flocks: `export * from ${REAL_FLOCKS}; import { parseOverview as __parseOverview } from ${REAL_FLOCKS};
    export const loadOverviewJson = (...a) => globalThis.__eg.call('loadOverviewJson', a);
    export const loadOverview = async () => __parseOverview(await globalThis.__eg.call('loadOverviewJson', []));
    export const loadFlockDetail = (...a) => globalThis.__eg.call('loadFlockDetail', a);
    export const recordFlockWeight = (...a) => globalThis.__eg.call('record_flock_weight', a);
    export const flockDayTransport = { currentUserId: async () => globalThis.__eg.userId, send: (op) => globalThis.__eg.send(op), lookup: async () => null };`,
  hallSheet: `export * from ${REAL_SHEET}; import { parseHallSheet as __sheet, parseFeedSent as __sent } from ${REAL_SHEET};
    export const loadHallSheet = async (id) => __sheet(await globalThis.__eg.call('hall_sheet', [id]));
    export const sendFlockFeed = async (request) => __sent(await globalThis.__eg.call('send_flock_feed', [request]));
    export const voidSheetFeed = (...a) => globalThis.__eg.call('void_flock_issue', a);
    export const decideFlockReject = (...a) => globalThis.__eg.call('decide_flock_reject', a);`,
  session: 'export const useSession = () => globalThis.__eg.session; export const sessionStore = { get: () => globalThis.__eg?.session ?? { status: "loading" } };',
  Toast: 'export const toast = (spec) => { globalThis.__eg.toasts.push(spec); }; export function Toaster() { return null; }',
  FlockCard: 'export default function FlockCard() { return null; }',
  hallsChunk: `import FlockPage, { HallPage } from './src/pages/farm/FlockPage.tsx';
    const nothing = () => null;
    export const loadHalls = () => Promise.resolve({ HallPage, FlockPage, FlockCard: nothing, Reminders: nothing, FlockEditDialog: nothing, RoundFeed: nothing });`,
};

async function screens() {
  const entry = [
    "export { createElement as h } from 'react';",
    "export { createRoot } from 'react-dom/client';",
    "export { flushSync } from 'react-dom';",
    "export { MemoryRouter, Routes, Route, useLocation } from 'react-router-dom';",
    "export { default as FarmRoutes } from './src/pages/farm/FarmRoutes.tsx';",
    "export { default as MonthReportPage, monthSummaryRows, monthEggRows, monthMortality } from './src/pages/halls/MonthReportPage.tsx';",
    "export { sheetRows, sheetMonths, pickMonth, parkedOnce } from './src/pages/farm/FlockPage.tsx';",
    "export { eggsOf, eggParts, readEggs, signedPart, TRAY_EGGS, CARTON_TRAYS, CARTON_EGGS, MAX_EGGS } from './src/domain/eggs.ts';",
    "export { eggsPhrase } from './src/pages/farm/eggsText.tsx';",
    "export { eggsBalanceNow, eggsOutSoFar } from './src/pages/farm/roundText.ts';",
    "export { onlineStore } from './src/lib/online.ts';",
    "export { openOutbox, pendingOps, reviewEntries, saveRound, flush } from './src/lib/outbox/index.ts';",
    "export { uploadRounds } from './src/lib/roundUploads.ts';",
    "export { parseHallSheet } from './src/lib/repo/hallSheet.ts';",
    "export { parseOverview, parseFlock, eggsOutAnswer, eggsOpeningAnswer } from './src/lib/repo/flocks.ts';",
    "export { fmtDay } from './src/lib/format.ts';",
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
    plugins: [
      {
        name: 'eggs-stubs',
        setup(b) {
          b.onResolve({ filter: /\/lib\/session$|\/lib\/repo\/flocks$|\/lib\/repo\/hallSheet$|\/Toast$|\/lib\/hallsChunk$|\/halls\/FlockCard$/ }, (args) => ({ path: args.path.split('/').at(-1), namespace: 'eggs-stub' }));
          b.onLoad({ filter: /.*/, namespace: 'eggs-stub' }, (args) => ({ contents: STUBS[args.path], resolveDir: ROOT, loader: 'js' }));
        },
      },
    ],
  });
  return import(`data:text/javascript;base64,${Buffer.from(result.outputFiles[0].text).toString('base64')}`);
}

// الناقل الحقيقي (flocks.ts) على عميل PostgREST حقيقيّ بخادم مزيّف (كـfarm-round T1).
const CLIENT = `
import { PostgrestClient } from '@supabase/postgrest-js';
export async function getClient() {
  const rest = new PostgrestClient('http://fake.local/rest/v1', { fetch: (...a) => globalThis.__egServer.fetch(...a) });
  return {
    auth: { getSession: async () => ({ data: { session: { user: { id: 'u-eg' }, access_token: 'a' } }, error: null }), refreshSession: async () => ({ data: { session: {} }, error: null }) },
    from: (table) => rest.from(table),
    rpc: (fn, args) => rest.rpc(fn, args),
  };
}
export const STORED_SESSION = /^sb-.+-auth-token$/;
export function addAuthListener() { return () => {}; }
export async function dropClient() {}
`;

async function transport() {
  const result = await build({
    stdin: { contents: "export * as repo from './src/lib/repo/flocks.ts';", resolveDir: ROOT, loader: 'ts' },
    bundle: true,
    write: false,
    format: 'esm',
    platform: 'node',
    target: 'node20',
    logLevel: 'silent',
    define: { 'import.meta.env.DEV': 'false', __APP_VERSION__: '"test"' },
    plugins: [
      {
        name: 'eggs-client',
        setup(b) {
          b.onResolve({ filter: /^\.\/client$/ }, (args) => (args.importer.includes(`${path.sep}lib${path.sep}repo${path.sep}`) ? { path: 'client', namespace: 'eggs-client' } : undefined));
          b.onLoad({ filter: /.*/, namespace: 'eggs-client' }, () => ({ contents: CLIENT, resolveDir: ROOT, loader: 'js' }));
        },
      },
    ],
  });
  return import(`data:text/javascript;base64,${Buffer.from(result.outputFiles[0].text).toString('base64')}`);
}

const body = () => globalThis.document.body;
const all = () => descendants(body());
const byAction = (name, root = body()) => descendants(root).filter((n) => n.getAttribute('data-action') === name);
const textOf = (name, root = body()) => byAction(name, root)[0]?.textContent ?? null;
const hrefOf = (name, root = body()) => byAction(name, root)[0]?.getAttribute('href') ?? null;
const clone = (value) => JSON.parse(JSON.stringify(value));
/** الشهر كما تعرضه الشاشة: «2026-12» معزولاً LTR (LRI … PDI)، وإلّا انعرض في الجملة العربية «12-2026». */
const ISO = (month) => `\u{2066}${month}\u{2069}`;
const click = async (node, rounds = 60) => {
  if (node) fire(node, 'click', { button: 0, detail: 1 });
  await settle(rounds);
};
const tableBy = (caption) => all().find((n) => n.localName === 'table' && n.children.some((c) => c.localName === 'caption' && c.textContent === caption)) ?? null;
const section = (table, name) => table?.children.find((c) => c.localName === name) ?? null;
const bodyRows = (table) => (section(table, 'tbody')?.children ?? []).filter((c) => c.localName === 'tr');
const footRow = (table) => (section(table, 'tfoot')?.children ?? []).find((c) => c.localName === 'tr') ?? null;
const headers = (table) => descendants(section(table, 'thead') ?? body()).filter((n) => n.localName === 'th').map((n) => n.textContent);
const cells = (tr) => (tr?.children ?? []).filter((c) => c.localName === 'td' || c.localName === 'th').map((c) => c.textContent);
const dialogTitled = (start) => all().find((n) => n.getAttribute('role') === 'dialog' && descendants(n).some((c) => c.localName === 'h2' && c.textContent.startsWith(start))) ?? null;
const anyDialog = () => all().some((n) => n.getAttribute('role') === 'dialog');
/** مفتاح لوحة الأرقام (WeightPad) بقيمته داخل النافذة. */
const key = (dialog, value) => (dialog ? descendants(dialog).find((n) => n.localName === 'button' && n.getAttribute('aria-label') === value) ?? null : null);
/** لمسة إصبع على خانة (pointerdown من اللمس ثمّ click): في وضع التعديل تفتح ورقة الخانة السفلية. */
const tap = async (node, rounds = 60) => {
  if (node) {
    fire(node, 'pointerdown', { pointerType: 'touch', button: 0, buttons: 1 });
    fire(node, 'click', { button: 0, detail: 1 });
  }
  await settle(rounds);
};
/** «✎ تعديل الجدول»: وضع التعديل. */
const pencil = async () => {
  const button = byAction('sheet-pencil')[0] ?? null;
  if (button) fire(button, 'click', { button: 0, detail: 1 });
  await settle(30);
};
/** مفتاح على المركَّز (خانة الشبكة أو محرّرها) كالمتصفّح. */
const press = async (value, mods = {}, rounds = 30) => {
  fire(globalThis.document.activeElement ?? body(), 'keydown', { key: value, shiftKey: Boolean(mods.shift), ctrlKey: Boolean(mods.ctrl), metaKey: false, altKey: false });
  await settle(rounds);
};
/** نصّ محرّر الخانة المفتوح كما يُكتب فيه. */
const typeIn = async (text) => {
  const field = byAction('grid-input')[0] ?? null;
  if (field) {
    field.value = text;
    fire(field, 'input');
  }
  await settle(10);
};
/** الفأرة تنزل على خانة في وضع التعديل: تُحدَّد ويأخذها التركيز. */
const mouseDown = async (node, rounds = 20) => {
  if (node) fire(node, 'pointerdown', { pointerType: 'mouse', button: 0, buttons: 1 });
  await settle(rounds);
};
/** يرمي ويرجّع اسم الخانة، أو «parsed». */
const fieldOf = (fn) => {
  try {
    fn();
    return 'parsed';
  } catch (error) {
    return error?.field ?? `other:${error?.message}`;
  }
};

export default async function (t) {
  const restore = installDom();
  // تمرير صفّ اليوم إلى وسط الجدول (كـhall-sheet): مواضع بسيطة لكلّ صفّ والحاوية بارتفاع 400.
  const savedRect = Object.getOwnPropertyDescriptor(Element.prototype, 'getBoundingClientRect');
  const savedClient = Object.getOwnPropertyDescriptor(Element.prototype, 'clientHeight');
  Element.prototype.getBoundingClientRect = function rect() {
    if (this.localName === 'tr') {
      const rows = (this.parentNode?.children ?? []).filter((c) => c.localName === 'tr');
      return { top: 40 + rows.indexOf(this) * 40, height: 40 };
    }
    return { top: 0, height: 400 };
  };
  Object.defineProperty(Element.prototype, 'clientHeight', { get: () => 400, configurable: true });
  Object.defineProperty(Element.prototype, 'scrollTop', { value: 0, writable: true, configurable: true });
  const RealDate = Date;
  try {
    const m = await screens();
    const OWNER = FIX.hall_sheet.owner;
    const TWO = FIX.hall_sheet.two_months;
    const OF = OWNER.flock.id;
    const TF = TWO.flock.id;
    const TODAY = OWNER.today;

    // ── D: الوحدات ─────────────────────────────────────────────────────────────────────────────────────────────────────────
    {
      t.same([m.TRAY_EGGS, m.CARTON_TRAYS, m.CARTON_EGGS, m.MAX_EGGS], [30, 12, 360, 10_000_000], 'D الطبقة 30 بيضة والكارتون 12 طبقة = 360 (كلمة المالك 2026-12-05)، والحدّ 10,000,000');
      // الخاصّية لكلّ n: عيّنة ببذرة ثابتة من −10,000,000 إلى 10,000,000 وحوافّها.
      let seed = 42;
      const next = () => {
        seed = (seed * 1103515245 + 12345) % 2147483648;
        return seed;
      };
      const values = [0, 1, 29, 30, 31, 359, 360, 361, 389, 390, 7559, 7560, 9_999_999, 10_000_000, -1, -30, -2040, -10_000_000];
      for (let i = 0; i < 4000; i += 1) values.push((next() % 20_000_001) - 10_000_000);
      const broken = values.filter((n) => {
        const p = m.eggParts(n);
        const back = m.eggsOf(p.cartons, p.trays);
        return back === null || back + p.rest !== Math.abs(n) || p.rest < 0 || p.rest >= 30 || p.trays < 0 || p.trays >= 12 || p.cartons < 0 || p.negative !== n < 0;
      });
      t.same(broken, [], `D eggsOf(eggParts(n)) + rest = |n| لكلّ n (${values.length} قيمة)، والطبقات أقلّ من 12 والباقي أقلّ من 30، والإشارة على الكلّ`);
      t.same(
        [m.eggsOf(20, 12), m.eggsOf(21, 0), m.eggsOf(0, 24), m.eggsOf(0, 0), m.eggsOf(27_777, 9), m.eggsOf(27_778, 0), m.eggsOf(0, 333_334), m.eggsOf(-1, 0), m.eggsOf(1.5, 0), m.eggsOf(0, Number.NaN)],
        [7560, 7560, 720, 0, 9_999_990, null, null, null, null, null],
        'D eggsOf: 20 كارتوناً و12 طبقة = 21 كارتوناً (الطبقات فوق 11 تُحمل)، والحدّ 10,000,000، والسالب والكسر لا',
      );
      t.same(
        [m.eggParts(-2040), m.signedPart(m.eggParts(-2040), 5), m.signedPart(m.eggParts(-2040), 0), m.eggParts(400)],
        [{ negative: true, cartons: 5, trays: 8, rest: 0 }, -5, 0, { negative: false, cartons: 1, trays: 1, rest: 10 }],
        'D eggParts: −2,040 = سالبٌ 5 كراتين و8 طبقات (الإشارة على كلّ جزء غير صفر)، و400 = كارتون وطبقة و10 بيضات',
      );
      t.same(
        [
          m.readEggs('', ''),
          m.readEggs(' 25 ', '4'),
          m.readEggs('3', ''),
          m.readEggs('', '24'),
          m.readEggs('2x', ''),
          m.readEggs('', '1.5'),
          m.readEggs('27778', ''),
          m.readEggs('', '333334'),
        ],
        [{ eggs: null }, { eggs: 9120 }, { eggs: 1080 }, { eggs: 720 }, { error: 'bad_count', part: 'cartons' }, { error: 'bad_count', part: 'trays' }, { error: 'over_max', part: 'cartons' }, { error: 'over_max', part: 'trays' }],
        'D readEggs: الخانتان فارغتان لا شيء، والفارغة منهما صفر، والحرف والكسر خطأ بخانته، وفوق الحدّ خطأ',
      );
      t.same(
        [m.eggsPhrase(9120), m.eggsPhrase(-2040), m.eggsPhrase(0), m.eggsPhrase(400), m.eggsPhrase(720), m.eggsPhrase(60), m.eggsPhrase(1)],
        ['25 كارتوناً و4 طبقات', 'سالب 5 كراتين و8 طبقات', 'صفر', 'كارتون واحد وطبقة واحدة و10 بيضات', 'كارتونان', 'طبقتان', 'بيضة واحدة'],
        'D الجملة بالفصحى: «25 كارتوناً و4 طبقات»، والسالب «سالب …»، والصفر، والواحد والاثنان كلمة',
      );
    }

    // ── P: المحلّلات ───────────────────────────────────────────────────────────────────────────────────────────────────────
    const stripped = (sheet) => {
      const copy = clone(sheet);
      delete copy.months;
      for (const day of copy.days) for (const k of ['live_start', 'eggs_out', 'eggs_out_version', 'eggs_balance']) delete day[k];
      for (const k of ['eggs_out', 'eggs_broken']) delete copy.totals[k];
      for (const k of ['eggs_opening', 'eggs_opening_version', 'eggs_total', 'eggs_broken', 'eggs_out', 'eggs_balance']) delete copy.summary[k];
      return copy;
    };
    {
      const sheet = m.parseHallSheet(clone(OWNER));
      const d1 = sheet.days[0];
      t.same(
        [d1.liveStart, d1.eggsTotal, d1.eggsOut, d1.eggsOutVersion, d1.eggsBalance, sheet.days[2].eggsOut, sheet.days[2].eggsOutVersion, sheet.days[3].eggsOutVersion],
        [13712, 9120, 7560, 1, 2040, null, null, 2],
        'P أيّام 0042: العدد أوّل اليوم، والتسويق بنسخة صفّه (لا صفّ: null)، والرصيد آخر اليوم',
      );
      t.same(
        [
          [sheet.totals.eggsTotal, sheet.totals.eggsOut, sheet.totals.eggsBroken],
          [sheet.summary.eggsOpening, sheet.summary.eggsOpeningVersion, sheet.summary.eggsTotal, sheet.summary.eggsBroken, sheet.summary.eggsOut, sheet.summary.eggsBalance],
        ],
        [[45960, 36360, 0], [480, 1, 45960, 0, 36360, 10080]],
        'P المجاميع والخلاصة: الرصيد السابق 480 (كارتون و4 طبقات) بنسخته، والرصيد آخر الورقة 10,080 = 480 + 45,960 − 0 − 36,360',
      );
      t.same(
        sheet.months,
        [{ month: '2026-12', from: '2026-12-01', to: '2026-12-05', days: 5, dead: 157, gas: 3, kerosene: 20, feedKg: 3000000n, liveStart: 13712, liveEnd: 13555, eggsTotal: 45960, eggsBroken: 0, eggsOut: 36360, eggsBalanceStart: 480, eggsBalanceEnd: 10080 }],
        'P months: شهر الورقة بمجاميعه من القاعدة (العلف بالآلاف)',
      );
      const two = m.parseHallSheet(clone(TWO));
      t.same(
        [two.months.map((entry) => [entry.month, entry.from, entry.to, entry.eggsBalanceStart, entry.eggsBalanceEnd]), two.days.map((day) => day.eggsBalance), two.summary.eggsOpening, two.summary.eggsOpeningVersion],
        [[['2026-11', '2026-11-29', '2026-11-30', 0, 60], ['2026-12', '2026-12-01', '2026-12-05', 60, 5580]], [3000, 60, -540, 2490, 2490, 5580, 5580], null, 0],
        'P وجبة بشهرين: الأشهر بترتيبها متّصلة، والرصيد السالب بإشارته (−540)، والرصيد السابق لم يُكتب قطّ (null بنسخة 0)',
      );
      const old = m.parseHallSheet(stripped(OWNER));
      t.same(
        [
          old.months,
          old.days.map((day) => [day.liveStart, day.eggsOut, day.eggsOutVersion, day.eggsBalance]).flat().every((value) => value === null),
          [old.totals.eggsOut, old.totals.eggsBroken],
          [old.summary.eggsOpening, old.summary.eggsOpeningVersion, old.summary.eggsTotal, old.summary.eggsBroken, old.summary.eggsOut, old.summary.eggsBalance],
          m.sheetMonths(old),
          m.sheetMonths(sheet)?.map((entry) => entry.month),
        ],
        [null, true, [null, null], [null, null, null, null, null, null], null, ['2026-12']],
        'P قارئ قبل 0042 (بلا مفاتيحه): كلّها null وبلا أشهر، فالورقة بلا أوراق أشهر؛ وبها ورقة شهر',
      );
      const bad = (edit) => fieldOf(() => {
        const copy = clone(TWO);
        edit(copy);
        m.parseHallSheet(copy);
      });
      t.same(
        [
          bad((s) => { s.days[2].eggs_out_version = null; }),
          bad((s) => { s.days[1].eggs_out_version = 0; }),
          bad((s) => { s.days[1].eggs_out = 10_000_001; }),
          bad((s) => { s.days[0].eggs_balance = '3000'; }),
          bad((s) => { s.summary.eggs_opening = 480; }),
          bad((s) => { s.summary.eggs_opening = 10_000_001; s.summary.eggs_opening_version = 1; }),
          bad((s) => { s.months[1].from = '2026-12-02'; }),
          bad((s) => { s.months = [s.months[0]]; }),
          bad((s) => { s.months[0].month = 'Nov-2026'; }),
          bad((s) => { s.months[1].month = '2026-11'; }),
          bad((s) => { s.months[0].eggs_out = -1; }),
          bad((s) => { s.months = []; }),
        ],
        ['eggs_out', 'eggs_out_version', 'eggs_out', 'eggs_balance', 'eggs_opening', 'eggs_opening', 'months', 'months', 'month', 'month', 'eggs_out', 'months'],
        'P الصرامة: تسويق بلا نسخة أو بنسخة صفر أو فوق الحدّ، ورصيد نصّاً، ورصيد سابق بلا نسخة أو فوق الحدّ، وشهر لا يتّصل أو لا يبلغ آخر الورقة أو بغير شكله أو بأيّام غيره، وتسويق شهر سالب',
      );
      const broiler = (edit) => fieldOf(() => {
        const copy = stripped(OWNER);
        copy.flock.kind = 'broiler';
        for (const day of copy.days) {
          day.eggs_total = null;
          day.eggs_broken = null;
        }
        copy.totals.eggs_total = null;
        edit(copy);
        m.parseHallSheet(copy);
      });
      t.same(
        [broiler(() => {}), broiler((s) => { s.days[0].eggs_balance = 0; }), broiler((s) => { s.summary.eggs_opening = 0; s.summary.eggs_opening_version = 1; }), broiler((s) => { s.months = [{ ...clone(OWNER.months[0]), eggs_total: 1 }]; })],
        ['parsed', 'eggs_out', 'eggs_opening', 'eggs_total'],
        'P اللحم بلا بيض: رصيدٌ أو رصيد سابق أو بيض شهر في وجبة لحم شكلٌ غريب',
      );

      // ملخّص الفوج (flock_summary): المفاتيح الأربعة، وغيابها null، والصرامة.
      const overview = m.parseOverview(clone(FIX.overview));
      const flocks = overview.sites[0].halls.map((hall) => hall.flock);
      t.same(
        flocks.map((flock) => (flock ? [flock.eggsBrokenToday, flock.eggsOutToday, flock.eggsOutTodayVersion, flock.eggsBalance] : null)),
        [[0, null, null, 10080], [null, null, null, 5580], null],
        'P ملخّص الفوج: مكسور اليوم وتسويقه بنسخته والرصيد الآن',
      );
      const plain = clone(FIX.overview);
      for (const hall of plain.sites[0].halls) if (hall.flock) for (const k of ['eggs_broken_today', 'eggs_out_today', 'eggs_out_today_version', 'eggs_balance']) delete hall.flock[k];
      t.same(
        m.parseOverview(plain).sites[0].halls.filter((hall) => hall.flock).map((hall) => [hall.flock.eggsBrokenToday, hall.flock.eggsOutToday, hall.flock.eggsOutTodayVersion, hall.flock.eggsBalance]),
        [[null, null, null, null], [null, null, null, null]],
        'P ملخّص فوج من خادم قبل 0042: المفاتيح الأربعة null',
      );
      const summaryBad = (edit) => fieldOf(() => {
        const copy = clone(FIX.overview);
        edit(copy.sites[0].halls[0].flock);
        m.parseOverview(copy);
      });
      t.same(
        [summaryBad((f) => { f.eggs_out_today = 360; }), summaryBad((f) => { f.eggs_out_today = 360; f.eggs_out_today_version = 0; }), summaryBad((f) => { f.eggs_broken_today = 10_000_001; }), summaryBad((f) => { f.eggs_balance = -540; })],
        ['eggs_out_today_version', 'eggs_out_today_version', 'eggs_broken_today', 'parsed'],
        'P ملخّص الفوج: تسويق بلا نسخة أو بنسخة صفر، ومكسور فوق الحدّ شكلٌ غريب؛ والرصيد السالب مقبول',
      );

      // أجوبة الكتّاب الثلاثة (العقد «أ» و«ب»).
      const A = FIX;
      t.same(
        [
          m.eggsOutAnswer(clone(A.set_flock_eggs_out.saved), 'set_flock_eggs_out'),
          m.eggsOutAnswer(clone(A.set_flock_eggs_out.cleared), 'set_flock_eggs_out'),
          m.eggsOutAnswer(clone(A.set_flock_eggs_out.stale), 'set_flock_eggs_out'),
          m.eggsOutAnswer(clone(A.set_flock_eggs_out.parked), 'set_flock_eggs_out'),
          m.eggsOutAnswer(clone(A.add_flock_eggs_out.saved), 'add_flock_eggs_out'),
          m.eggsOutAnswer(clone(A.add_flock_eggs_out.parked), 'add_flock_eggs_out'),
        ],
        [
          { kind: 'saved', version: 1, eggsOut: A.set_flock_eggs_out.saved.eggs_out },
          { kind: 'saved', version: 3, eggsOut: A.set_flock_eggs_out.cleared.eggs_out },
          { kind: 'stale_eggs_out', server: A.set_flock_eggs_out.stale.server },
          { kind: 'parked', reason: 'period_locked' },
          { kind: 'saved', version: 1, eggsOut: A.add_flock_eggs_out.saved.eggs_out },
          { kind: 'parked', reason: 'flock_closed' },
        ],
        'P جواب التسويق ← نتيجة الطابور: saved بنسخة صفّه (والممسوح بنسخته)، وstale_eggs_out بقيمة الخادم، وparked بسببه؛ والإضافة كذلك',
      );
      t.same(
        [m.eggsOpeningAnswer(clone(A.set_flock_eggs_opening.saved)), m.eggsOpeningAnswer(clone(A.set_flock_eggs_opening.stale)), m.eggsOpeningAnswer(clone(A.set_flock_eggs_opening.parked))],
        [{ kind: 'saved', version: 2, eggsOpening: A.set_flock_eggs_opening.saved.eggs_opening }, { kind: 'stale_eggs_opening', server: A.set_flock_eggs_opening.stale.server }, { kind: 'parked', reason: 'period_locked' }],
        'P جواب الرصيد السابق ← نتيجة الطابور',
      );
      t.same(
        [
          fieldOf(() => m.eggsOutAnswer({ status: 'saved', eggs_out: { on: TODAY, eggs: 360, version: null } }, 'set_flock_eggs_out')),
          fieldOf(() => m.eggsOutAnswer({ status: 'saved', eggs_out: { on: TODAY, eggs: 10_000_001, version: 1 } }, 'set_flock_eggs_out')),
          fieldOf(() => m.eggsOutAnswer({ status: 'saved', eggs_out: { on: TODAY, eggs: null, version: 2 } }, 'add_flock_eggs_out')),
          fieldOf(() => m.eggsOutAnswer({ status: 'stale_eggs_out', server: { on: TODAY, eggs: 1, version: 1 } }, 'add_flock_eggs_out')),
          fieldOf(() => m.eggsOutAnswer({ status: 'stale_kerosene', server: null }, 'set_flock_eggs_out')),
          fieldOf(() => m.eggsOpeningAnswer({ status: 'saved', eggs_opening: { eggs: 480, version: 0 } })),
          fieldOf(() => m.eggsOpeningAnswer({ status: 'stale_eggs_opening', server: { eggs: -1, version: 1 } })),
        ],
        ['version', 'eggs', 'eggs', 'status', 'status', 'version', 'eggs'],
        'P شكل غريب يرمي فتبقى العملية بالطابور: تسويق بلا نسخة أو فوق الحدّ، وإضافة لا تترك تسويقاً، وstale للإضافة، وحالة غير حالاته، ورصيد سابق مكتوب بنسخة 0 أو سالب',
      );
    }

    // ── X1: عيّنات القاعدة الحقيقية بالمحلّلات الحقيقية ───────────────────────────────────────────────────────────────────────
    {
      const raw = REAL.hall_sheet_layer;
      const layer = m.parseHallSheet(clone(raw));
      // الرصيد آخر كلّ يوم = الرصيد السابق + Σ(الإنتاج − المكسور) − Σ التسويق من يوم التسكين (العقد «ج»): المكسور فاقد، والمشعور لا يُطرح (14/11 فيه 10).
      let running = raw.summary.eggs_opening ?? 0;
      const identity = raw.days.map((day) => {
        running += (day.eggs_total ?? 0) - (day.eggs_broken ?? 0) - (day.eggs_out ?? 0);
        return running;
      });
      t.same(
        [
          layer.days.map((day) => day.eggsBalance),
          identity,
          [layer.days[0].on, layer.days[0].age, layer.days[0].liveStart, layer.days[0].eggsBalance],
          layer.days.filter((day) => day.eggsOutVersion !== null).map((day) => [day.on, day.eggsOut, day.eggsOutVersion]),
          [layer.summary.eggsOpening, layer.summary.eggsOpeningVersion, layer.summary.eggsBalance, layer.totals.eggsOut, layer.totals.eggsBroken, layer.totals.eggsTotal],
        ],
        [
          raw.days.map((day) => day.eggs_balance),
          raw.days.map((day) => day.eggs_balance),
          ['2026-11-13', 0, 1000, 2400],
          [['2026-11-15', 650, 2], ['2026-11-27', null, 2], ['2026-11-30', 700, 2], ['2026-12-02', 1000, 1], ['2026-12-03', 500, 1]],
          [2400, 4, 4193, 2850, 42, 4685],
        ],
        'X1 ورقة البيّاض الحقيقية بالمحلّل الحقيقي: رصيد كلّ يوم كما أرسله الخادم = الرصيد السابق + Σ(الإنتاج − المكسور) − Σ التسويق، ويوم 0 رصيده الرصيد السابق وعدده المسكَّن، والتسويق بنسخة صفّه والممسوح (27/11) بنسخته بلا بيض، والخلاصة والمجاميع',
      );
      t.same(
        layer.months,
        [
          { month: '2026-11', from: '2026-11-13', to: '2026-11-30', days: 18, dead: 4, gas: 2, kerosene: 40, feedKg: 200500n, liveStart: 1000, liveEnd: 996, eggsTotal: 2250, eggsBroken: 33, eggsOut: 1350, eggsBalanceStart: 2400, eggsBalanceEnd: 3267 },
          { month: '2026-12', from: '2026-12-01', to: '2026-12-03', days: 3, dead: 1, gas: 0, kerosene: 0, feedKg: 0n, liveStart: 996, liveEnd: 995, eggsTotal: 2435, eggsBroken: 9, eggsOut: 1500, eggsBalanceStart: 3267, eggsBalanceEnd: 4193 },
        ],
        'X1 months الحقيقية: شهرا الورقة بمجاميعهما (العلف نصّاً بثلاث مراتب ← بالآلاف)، ورصيد أوّل الشهر الثاني رصيد آخر الأوّل',
      );
      const negative = m.parseHallSheet(clone(REAL.hall_sheet_negative));
      t.same(
        [
          [negative.summary.eggsOpening, negative.summary.eggsOpeningVersion, negative.summary.eggsBalance],
          negative.months.map((entry) => [entry.month, entry.eggsBalanceStart, entry.eggsBalanceEnd]),
          negative.days.find((day) => (day.eggsBalance ?? 0) < 0)?.on ?? null,
        ],
        [[null, 0, -200], [['2026-11', 0, -300], ['2026-12', -300, -200]], '2026-11-30'],
        'X1 الرصيد السالب الحقيقي كما هو (لا حصر بصفر)، والرصيد السابق لم يُكتب قطّ: فارغ بنسخة 0',
      );
      const broiler = m.parseHallSheet(clone(REAL.hall_sheet_broiler));
      t.same(
        [
          [broiler.days.length, broiler.days[0].on, broiler.days.at(-1).on],
          broiler.days.every((day) => day.eggsTotal === null && day.eggsOut === null && day.eggsOutVersion === null && day.eggsBalance === null),
          broiler.months.map((entry) => [entry.month, entry.eggsTotal, entry.eggsOut, entry.eggsBalanceStart, entry.eggsBalanceEnd]),
          [broiler.summary.eggsOpening, broiler.summary.eggsOpeningVersion, broiler.summary.eggsBalance, broiler.totals.eggsOut, broiler.totals.eggsBroken],
          m.sheetMonths(broiler),
        ],
        [
          [46, '2026-11-23', '2027-01-07'],
          true,
          [['2026-11', null, null, null, null], ['2026-12', null, null, null, null], ['2027-01', null, null, null, null]],
          [null, null, null, null, null],
          null,
        ],
        'X1 ورقة اللحم الحقيقية: حتى التسكين + 45 يوماً (شهرٌ قادم في months)، ومفاتيح البيض كلّها فارغة، ولا أوراق أشهر للّاحم',
      );
      const flock = m.parseFlock(clone(REAL.flock_summary_layer));
      t.same(
        [flock.today?.eggsTotal ?? null, flock.eggsBrokenToday, flock.eggsOutToday, flock.eggsOutTodayVersion, flock.eggsBalance],
        [805, 3, 500, 1, 4193],
        'X1 ملخّص الفوج الحقيقي: إنتاج اليوم ومكسوره، وتسويقه بنسخة صفّه، والرصيد الآن',
      );
      t.same(
        [
          m.eggsOutAnswer(clone(REAL.set_flock_eggs_out_saved), 'set_flock_eggs_out'),
          m.eggsOutAnswer(clone(REAL.set_flock_eggs_out_stale), 'set_flock_eggs_out'),
          m.eggsOutAnswer(clone(REAL.set_flock_eggs_out_parked), 'set_flock_eggs_out'),
          m.eggsOutAnswer(clone(REAL.add_flock_eggs_out_saved), 'add_flock_eggs_out'),
          m.eggsOpeningAnswer(clone(REAL.set_flock_eggs_opening_saved)),
          m.eggsOpeningAnswer(clone(REAL.set_flock_eggs_opening_stale)),
          m.eggsOpeningAnswer(clone(REAL.set_flock_eggs_opening_parked)),
        ],
        [
          { kind: 'saved', version: 1, eggsOut: { on: '2026-11-15', eggs: 600, version: 1 } },
          { kind: 'stale_eggs_out', server: { on: '2026-11-15', eggs: 650, version: 2 } },
          { kind: 'parked', reason: 'period_locked' },
          { kind: 'saved', version: 2, eggsOut: { on: '2026-11-30', eggs: 700, version: 2 } },
          { kind: 'saved', version: 1, eggsOpening: { eggs: 2000, version: 1 } },
          { kind: 'stale_eggs_opening', server: { eggs: 2000, version: 1 } },
          { kind: 'parked', reason: 'period_locked' },
        ],
        'X1 أجوبة الكتّاب الثلاثة الحقيقية ← نتيجة الطابور: saved بالتسويق أو الرصيد السابق كما حُفظ، وstale بقيمة الخادم، وparked بسببه',
      );
    }

    // ── T: الناقل الحقيقي على خادم PostgREST مزيّف ────────────────────────────────────────────────────────────────────────
    {
      const savedNav = Object.getOwnPropertyDescriptor(globalThis, 'navigator');
      Object.defineProperty(globalThis, 'navigator', { value: { onLine: true }, configurable: true, writable: true });
      try {
        const { repo: tr } = await transport();
        const server = (globalThis.__egServer = {
          answer: null,
          status: 200,
          bodies: [],
          async fetch(url, init) {
            server.bodies.push({ url: String(url), body: init.body ? JSON.parse(init.body) : null });
            return new Response(JSON.stringify(server.answer), { status: server.status, headers: { 'content-type': 'application/json' } });
          },
        });
        const base = { userId: 'u-eg', orgId: 'org-eg', displayName: 'علي', flockId: OF, day: '2026-12-04', state: 'pending', attempts: 0, claimToken: null, claimedAt: null, createdAt: 1, updatedAt: 1, lastError: null };
        const send = async (op, answer) => {
          server.answer = answer;
          const result = await tr.sendFlockDay(op).then((value) => value, (error) => `throw:${error.name}`);
          const last = server.bodies.at(-1);
          return [last.url.split('/rpc/')[1], last.body, result];
        };
        t.same(
          await send({ ...base, id: 'op-eo', fn: 'set_flock_eggs_out', payload: { eggs_out: 21780 }, baseVersion: 2 }, FIX.set_flock_eggs_out.stale),
          ['set_flock_eggs_out', { p_flock: OF, p_on: '2026-12-04', p_eggs: 21780, p_expected_version: 2, p_client_ref: 'op-eo', p_queued: true }, { kind: 'stale_eggs_out', server: FIX.set_flock_eggs_out.stale.server }],
          'T set_flock_eggs_out بمعاملات العقد (p_flock وp_on وp_eggs وp_expected_version والمرجع معرّف العملية وp_queued)',
        );
        t.same(
          await send({ ...base, id: 'op-ea', fn: 'add_flock_eggs_out', day: TODAY, payload: { eggs_out_add: 810 }, baseVersion: null }, FIX.add_flock_eggs_out.saved),
          ['add_flock_eggs_out', { p_flock: OF, p_on: TODAY, p_add: 810, p_client_ref: 'op-ea', p_queued: true }, { kind: 'saved', version: 1, eggsOut: FIX.add_flock_eggs_out.saved.eggs_out }],
          'T add_flock_eggs_out بمعاملات العقد (p_add، بلا نسخة)',
        );
        t.same(
          await send({ ...base, id: 'op-op', fn: 'set_flock_eggs_opening', day: OWNER.flock.placed_on, payload: { eggs_opening: null }, baseVersion: 1 }, FIX.set_flock_eggs_opening.saved),
          ['set_flock_eggs_opening', { p_flock: OF, p_eggs: null, p_expected_version: 1, p_client_ref: 'op-op', p_queued: true }, { kind: 'saved', version: 2, eggsOpening: FIX.set_flock_eggs_opening.saved.eggs_opening }],
          'T set_flock_eggs_opening بمعاملات العقد (بلا يوم: يوم التسكين في الخادم، والفارغ يمسح)',
        );
        // أجوبة القاعدة الحقيقية بالناقل الحقيقي: الرصيد السابق المكتوب من جهاز آخر (stale_eggs_opening)، وإضافة تسويق فوق حدّ اليوم ترميها القاعدة
        // eggs_out_over بتلميحها العربيّ (لا تُركن) فتصل الطابور رفضاً برمزه وتلميحه.
        const RF = REAL.hall_sheet_layer.flock.id;
        t.same(
          await send({ ...base, id: 'op-xo', flockId: RF, fn: 'set_flock_eggs_opening', day: REAL.hall_sheet_layer.flock.placed_on, payload: { eggs_opening: 1800 }, baseVersion: 0 }, REAL.set_flock_eggs_opening_stale),
          ['set_flock_eggs_opening', { p_flock: RF, p_eggs: 1800, p_expected_version: 0, p_client_ref: 'op-xo', p_queued: true }, { kind: 'stale_eggs_opening', server: { eggs: 2000, version: 1 } }],
          'X2 الرصيد السابق لم يُكتب قطّ يُرسل بنسخة 0، وجواب القاعدة stale_eggs_opening بقيمتها',
        );
        server.status = 400;
        t.same(
          await send(
            { ...base, id: 'op-xv', flockId: RF, fn: 'add_flock_eggs_out', day: '2026-11-24', payload: { eggs_out_add: 2000 }, baseVersion: null },
            { code: 'P0001', message: REAL.add_flock_eggs_out_over.code, details: null, hint: REAL.add_flock_eggs_out_over.hint },
          ),
          ['add_flock_eggs_out', { p_flock: RF, p_on: '2026-11-24', p_add: 2000, p_client_ref: 'op-xv', p_queued: true }, { kind: 'rejected', code: 'eggs_out_over', hint: REAL.add_flock_eggs_out_over.hint }],
          'X2 إضافة فوق حدّ اليوم: رفض القاعدة eggs_out_over بتلميحه الحقيقيّ يصل الطابور rejected برمزه وتلميحه',
        );
        server.status = 200;
      } finally {
        delete globalThis.__egServer;
        if (savedNav) Object.defineProperty(globalThis, 'navigator', savedNav);
        else delete globalThis.navigator;
      }
    }

    // ── O: الطابور ─────────────────────────────────────────────────────────────────────────────────────────────────────────
    const owner = (userId) => ({ userId, orgId: 'org-eg', displayName: 'علي' });
    {
      const db = await m.openOutbox('eggs-outbox-o1');
      const ali = owner('u-eg-o1');
      const day = (fn, on, payload, baseVersion = null) => ({ fn, flockId: OF, day: on, payload, baseVersion });
      await m.saveRound(db, ali, day('set_flock_eggs_out', '2026-12-03', { eggs_out: 360 }, 1));
      await m.saveRound(db, ali, day('set_flock_eggs_out', '2026-12-03', { eggs_out: 720 }, 1));
      await m.saveRound(db, ali, day('set_flock_eggs_out', '2026-12-04', { eggs_out: 30 }));
      await m.saveRound(db, ali, day('set_flock_eggs_out', '2026-12-04', { eggs_out: null }));
      await m.saveRound(db, ali, day('add_flock_eggs_out', TODAY, { eggs_out_add: 360 }));
      await m.saveRound(db, ali, day('add_flock_eggs_out', TODAY, { eggs_out_add: 90 }));
      await m.saveRound(db, ali, day('add_flock_eggs_out', TODAY, { eggs_out_add: 9_999_800 }));
      await m.saveRound(db, ali, day('set_flock_eggs_opening', OWNER.flock.placed_on, { eggs_opening: 480 }, 0));
      await m.saveRound(db, ali, day('set_flock_eggs_opening', OWNER.flock.placed_on, { eggs_opening: null }, 0));
      await m.saveRound(db, ali, day('set_flock_eggs_opening', OWNER.flock.placed_on, { eggs_opening: 600 }, 1));
      await m.saveRound(db, ali, day('set_flock_eggs_opening', OWNER.flock.placed_on, { eggs_opening: null }, 1));
      // مجموع اليوم لا يدخله التسويق ولا يقطع دمجه.
      await m.saveRound(db, ali, day('save_flock_day', '2026-12-02', { eggs_total: 9210 }, 2));
      await m.saveRound(db, ali, day('set_flock_eggs_out', '2026-12-02', { eggs_out: 7200 }, 1));
      await m.saveRound(db, ali, day('save_flock_day', '2026-12-02', { dead: 35 }, 2));
      // الترتيب بين مفتاحين مختلفين (يوم ويوم) بالملّي ثانية ثمّ بالمعرّف العشوائيّ، فالمقارنة باليوم ثمّ الدالّة (والترتيب داخل المفتاح كما في الطابور).
      const byDay = (a, b) => (a[1] !== b[1] ? (a[1] < b[1] ? -1 : 1) : a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0);
      const ops = (await m.pendingOps(db, ali)).map((op) => [op.fn, op.day, op.payload, op.baseVersion]).sort(byDay);
      t.same(
        ops,
        [
          ['set_flock_eggs_opening', OWNER.flock.placed_on, { eggs_opening: null }, 1],
          ['save_flock_day', '2026-12-02', { eggs_total: 9210, dead: 35 }, 2],
          ['set_flock_eggs_out', '2026-12-02', { eggs_out: 7200 }, 1],
          ['set_flock_eggs_out', '2026-12-03', { eggs_out: 720 }, 1],
          ['add_flock_eggs_out', TODAY, { eggs_out_add: 450 }, null],
          ['add_flock_eggs_out', TODAY, { eggs_out_add: 9_999_800 }, null],
        ],
        'O تسويق الورقة يندمج بأحدثه لليوم بنسخته، ومسح ما لم يُرسل قطّ يحذفه؛ وإضافات الجولة تُجمع حتى الحدّ ثمّ عملية بجنبها؛ والرصيد السابق كذلك (0 = لم يُكتب قطّ)؛ ومجموع اليوم يندمج فوق التسويق',
      );
      const refused = [];
      for (const input of [
        day('set_flock_eggs_out', TODAY, { eggs_out: 10_000_001 }),
        day('set_flock_eggs_out', TODAY, { eggs_out: 1.5 }),
        day('add_flock_eggs_out', TODAY, { eggs_out_add: 0 }),
        day('add_flock_eggs_out', TODAY, { eggs_out_add: 30 }, 1),
        day('set_flock_eggs_opening', OWNER.flock.placed_on, { eggs_opening: -1 }, 0),
        day('set_flock_eggs_opening', OWNER.flock.placed_on, { eggs_opening: 30 }, -1),
      ]) {
        refused.push(await m.saveRound(db, ali, input).then(() => 'queued', (error) => error?.code ?? error?.message));
      }
      t.same(refused, Array(6).fill('not_queueable'), 'O الحدود قبل الطابور: التسويق حتى 10,000,000 عدداً صحيحاً، والإضافة بيضة على الأقلّ بلا نسخة، والرصيد السابق ونسخته غير سالبين');
      db.close();
    }
    {
      // النسخة بعد الحفظ: تصحيح تسويقٍ كُتب والأوّل في الطريق يُبنى على نسخة جواب الأوّل.
      const db = await m.openOutbox('eggs-outbox-o2');
      const ali = owner('u-eg-o2');
      await m.saveRound(db, ali, { fn: 'set_flock_eggs_out', flockId: OF, day: '2026-12-03', payload: { eggs_out: 360 }, baseVersion: null });
      const sent = [];
      let first = true;
      const report = await m.flush(db, ali, {
        currentUserId: async () => 'u-eg-o2',
        lookup: async () => null,
        send: async (op) => {
          sent.push([op.fn, op.payload, op.baseVersion]);
          if (first) {
            first = false;
            await m.saveRound(db, ali, { fn: 'set_flock_eggs_out', flockId: OF, day: '2026-12-03', payload: { eggs_out: 720 }, baseVersion: null });
            await m.saveRound(db, ali, { fn: 'add_flock_eggs_out', flockId: OF, day: '2026-12-03', payload: { eggs_out_add: 30 }, baseVersion: null });
            return { kind: 'saved', version: 4, eggsOut: { on: '2026-12-03', eggs: 360, version: 4 } };
          }
          return { kind: 'saved', version: 5 };
        },
      });
      t.same(
        [sent, report.saved, (await m.pendingOps(db, ali)).length],
        [[['set_flock_eggs_out', { eggs_out: 360 }, null], ['set_flock_eggs_out', { eggs_out: 720 }, 4], ['add_flock_eggs_out', { eggs_out_add: 30 }, null]], 3, 0],
        'O تصحيحٌ كُتب والأوّل في الطريق يُرسل بنسخة جواب الأوّل (4)، والإضافة بلا نسخة',
      );
      db.close();
    }

    /**
     * خادم صفّ الخانة الواحدة بقواعد كاتبيه (الغاز 0036، والتسويق 0042): التصحيح بنسخة صفّه (null: لا صفّ) يحلّ محلّه أو يُردّ stale بقيمة الخادم، والإضافة
     * تُضاف، وكلّ كتابة تزيد النسخة، ومسح ما لا صفّ له «حُفظ» بلا نسخة؛ والمرجع الذي وصله يُجاب بنتيجته (الإعادة بالمرجع).
     */
    const rowModel = () => {
      const rows = new Map();
      const answers = new Map();
      const keyOf = (gas, flockId, on) => `${gas ? 'gas' : 'out'}|${flockId}|${on}`;
      const send = (op) => {
        if (answers.has(op.id)) return answers.get(op.id);
        const gas = op.fn === 'set_flock_gas' || op.fn === 'add_flock_gas';
        const key = keyOf(gas, op.flockId, op.day);
        const row = rows.get(key) ?? { value: null, version: null };
        let answer = null;
        if (op.fn === 'set_flock_gas' || op.fn === 'set_flock_eggs_out') {
          const value = gas ? op.payload.cylinders : op.payload.eggs_out;
          if (op.baseVersion !== row.version) {
            answer = gas
              ? { kind: 'stale_gas', server: { on: op.day, cylinders: row.value, version: row.version } }
              : { kind: 'stale_eggs_out', server: { on: op.day, eggs: row.value, version: row.version } };
          } else if (value === null && row.version === null) answer = { kind: 'saved', version: null };
          else rows.set(key, { value, version: (row.version ?? 0) + 1 });
        } else rows.set(key, { value: (row.value ?? 0) + (gas ? op.payload.add : op.payload.eggs_out_add), version: (row.version ?? 0) + 1 });
        const now = rows.get(key) ?? row;
        answer ??= gas
          ? { kind: 'saved', version: now.version, gas: { on: op.day, cylinders: now.value, version: now.version } }
          : { kind: 'saved', version: now.version, eggsOut: { on: op.day, eggs: now.value, version: now.version } };
        answers.set(op.id, answer);
        return answer;
      };
      return { send, lookup: (op) => answers.get(op.id) ?? null, value: (gas, flockId, on) => rows.get(keyOf(gas, flockId, on))?.value ?? null };
    };
    const modelTransport = (userId, server) => ({ currentUserId: async () => userId, lookup: async (op) => server.lookup(op), send: async (op) => server.send(op) });
    {
      // F1 (مراجعة 0042): التصحيح والإضافة صفٌّ واحد (التسويق بنوعيه، والغاز بنوعيه منذ 0036): الكتابة تندمج بأحدث عملية للصفّ كلّه أو تحذفها بالمسح، وبس
      // إذا هي من نوعها ومنتظرة؛ وإلّا عملية بعدها بترتيب الكتابة. كان الدمج بأحدث عملية من النوع نفسه يتخطّى إضافةً بعدها فيُرسل قبلها بترتيبه القديم.
      // والتصحيح يحمل الإضافات التي رآها في قيمته (seen) كما تكتبه الورقة. كلّ حالة بطابورها على خادم الصفّ.
      const scenario = async (name, gas, writes) => {
        const db = await m.openOutbox(`eggs-outbox-f1-${name}`);
        const ali = owner(`u-eg-f1-${name}`);
        const ids = [];
        for (const write of writes) ids.push((await m.saveRound(db, ali, { flockId: OF, day: TODAY, baseVersion: null, ...write(ids) }))?.id ?? null);
        const queued = (await m.pendingOps(db, ali)).map((op) => [op.fn, op.payload]);
        const server = rowModel();
        await m.flush(db, ali, modelTransport(ali.userId, server));
        const review = (await m.reviewEntries(db, ali)).map((entry) => entry.reason);
        db.close();
        return [queued, server.value(gas, OF, TODAY), review];
      };
      const sell = (eggs, seen) => () => ({ fn: 'set_flock_eggs_out', payload: { eggs_out: eggs }, ...(seen ? { seen } : {}) });
      const sellSaw = (eggs, at) => (ids) => ({ fn: 'set_flock_eggs_out', payload: { eggs_out: eggs }, seen: [ids[at]] });
      const sold = (eggs) => () => ({ fn: 'add_flock_eggs_out', payload: { eggs_out_add: eggs } });
      const gasSet = (cylinders) => () => ({ fn: 'set_flock_gas', payload: { cylinders }, seen: [] });
      const gasSaw = (cylinders, at) => (ids) => ({ fn: 'set_flock_gas', payload: { cylinders }, seen: [ids[at]] });
      const gasAdd = (n) => () => ({ fn: 'add_flock_gas', payload: { add: n } });
      const SET = 'set_flock_eggs_out';
      const ADD = 'add_flock_eggs_out';
      t.same(
        [
          await scenario('a', false, [sold(720), sellSaw(3600, 0), sold(360)]),
          await scenario('b', false, [sell(3600, []), sold(720), sellSaw(1800, 1)]),
          await scenario('d', false, [sell(3600, []), sold(720), sellSaw(null, 1)]),
          await scenario('e', false, [sold(720), sellSaw(3600, 0), sell(1800, [])]),
          await scenario('f', false, [sold(720), sellSaw(3600, 0), sell(null, [])]),
          await scenario('g', false, [sold(720), sell(3600, []), sellSaw(1800, 0)]),
        ],
        [
          [[[ADD, { eggs_out_add: 720 }], [SET, { eggs_out: 3600 }], [ADD, { eggs_out_add: 360 }]], 3960, []],
          [[[SET, { eggs_out: 3600 }], [ADD, { eggs_out_add: 720 }], [SET, { eggs_out: 1800 }]], 1800, []],
          [[[SET, { eggs_out: 3600 }], [ADD, { eggs_out_add: 720 }], [SET, { eggs_out: null }]], null, []],
          [[[ADD, { eggs_out_add: 720 }], [SET, { eggs_out: 1800 }]], 1800, []],
          [[[ADD, { eggs_out_add: 720 }], [SET, { eggs_out: null }]], null, []],
          [[[ADD, { eggs_out_add: 720 }], [SET, { eggs_out: 1800 }]], 1800, []],
        ],
        'F1 التسويق صفٌّ واحد بنوعيه: (أ) إضافة ثمّ تصحيح 10 كراتين ثمّ إضافة: الثانية بعد التصحيح لا في الأولى (3,960 لا 3,600)؛ (ب) تصحيح ثمّ إضافة ثمّ تصحيح إلى 5 كراتين: الثاني بعد الإضافة لا في الأوّل (1,800 لا 2,520)؛ (د) والمسح بعد إضافة تصحيحٌ إلى لا شيء يُرسل بعدها، لا حذف للتصحيح الأوّل (لا 720)؛ (هـ) وتصحيحٌ ثانٍ يندمج في الأوّل ويُبقي الإضافة التي رآها الأوّل (لا stale)؛ (و) ومسحه كذلك يبقى تصحيحاً إلى لا شيء بعد الإضافة (لا يُحذف فتبقى 720)؛ (ز) وما رآه الثاني يُضاف إلى ما رآه الأوّل',
      );
      t.same(
        [
          await scenario('gas-a', true, [gasAdd(2), gasSaw(5, 0), gasAdd(1)]),
          await scenario('gas-b', true, [gasSet(5), gasAdd(2), gasSaw(3, 1)]),
          await scenario('gas-d', true, [gasSet(5), gasAdd(2), gasSaw(null, 1)]),
          await scenario('gas-e', true, [gasAdd(2), gasSaw(5, 0), gasSet(3)]),
          await scenario('gas-f', true, [gasAdd(2), gasSaw(5, 0), gasSet(null)]),
          await scenario('gas-g', true, [gasAdd(2), gasSet(5), gasSaw(3, 0)]),
        ],
        [
          [[['add_flock_gas', { add: 2 }], ['set_flock_gas', { cylinders: 5 }], ['add_flock_gas', { add: 1 }]], 6, []],
          [[['set_flock_gas', { cylinders: 5 }], ['add_flock_gas', { add: 2 }], ['set_flock_gas', { cylinders: 3 }]], 3, []],
          [[['set_flock_gas', { cylinders: 5 }], ['add_flock_gas', { add: 2 }], ['set_flock_gas', { cylinders: null }]], null, []],
          [[['add_flock_gas', { add: 2 }], ['set_flock_gas', { cylinders: 3 }]], 3, []],
          [[['add_flock_gas', { add: 2 }], ['set_flock_gas', { cylinders: null }]], null, []],
          [[['add_flock_gas', { add: 2 }], ['set_flock_gas', { cylinders: 3 }]], 3, []],
        ],
        'F1 والغاز كذلك منذ 0036: قنينة بعد تصحيح الورقة تُضاف بعده (6 لا 5)، وتصحيحٌ بعد قنينتي الجولة بعدهما (3 لا 5)، ومسحه بعدهما يمسح (لا 2)؛ والتصحيح الثاني ومسحه يندمجان في الأوّل بما رآه الاثنان',
      );
    }
    {
      // F2 (مراجعة 0042): إضافةٌ ترفع نسخة تصحيحٍ بعدها إن رآها وحده (كانت في قيمته المعروضة حين كُتب: seen). إضافةٌ نتيجتها مجهولة لا تُعرض (unsure)،
      // فالتصحيح المكتوب بعدها لم يرها: حين تُحفظ بإعادتها تبقى نسخته ويُردّ stale إلى رفّ المراجعة، لا يمحوها بصمت. والضابط: إضافةٌ رآها ترفع نسخته.
      const unsure = async (name, gas, saw, other = null) => {
        const db = await m.openOutbox(`eggs-outbox-f2-${name}`);
        const ali = owner(`u-eg-f2-${name}`);
        const added = await m.saveRound(db, ali, { fn: gas ? 'add_flock_gas' : 'add_flock_eggs_out', flockId: OF, day: TODAY, payload: gas ? { add: 2 } : { eggs_out_add: 720 }, baseVersion: null });
        if (!saw) {
          await m.flush(db, ali, {
            currentUserId: async () => ali.userId,
            lookup: async () => null,
            send: async () => {
              throw new Error('network');
            },
          });
        }
        const seen = saw ? [added.id] : [];
        await m.saveRound(db, ali, { fn: gas ? 'set_flock_gas' : 'set_flock_eggs_out', flockId: OF, day: TODAY, payload: gas ? { cylinders: 5 } : { eggs_out: 3600 }, baseVersion: null, seen });
        const server = rowModel();
        // جهاز آخر يكتب الصفّ قبل أن تصل الإضافة (other): لم يرَ التصحيح ما كتبه.
        if (other !== null) server.send({ id: `other-${name}`, fn: gas ? 'set_flock_gas' : 'set_flock_eggs_out', flockId: OF, day: TODAY, payload: gas ? { cylinders: other } : { eggs_out: other }, baseVersion: null });
        await m.flush(db, ali, modelTransport(ali.userId, server));
        const review = (await m.reviewEntries(db, ali)).map((entry) => entry.reason);
        db.close();
        return [server.value(gas, OF, TODAY), review];
      };
      t.same(
        [await unsure('out', false, false), await unsure('gas', true, false), await unsure('out-seen', false, true), await unsure('gas-seen', true, true)],
        [[720, ['stale_eggs_out']], [2, ['stale_gas']], [3600, []], [5, []]],
        'F2 إضافةٌ مجهولة النتيجة لم يرها التصحيح: تُحفظ بإعادتها (720 وقنينتان) والتصحيح يُردّ stale_eggs_out وstale_gas إلى الرفّ (كان يُرفع إلى نسختها فيمحوها: 3,600 و5 بلا مراجعة)؛ والضابط: إضافةٌ رآها ترفع نسخته (3,600 و5)',
      );
      t.same(
        [await unsure('out-other', false, true, 1800), await unsure('gas-other', true, true, 4)],
        [[2520, ['stale_eggs_out']], [6, ['stale_gas']]],
        'F2 وإضافةٌ رآها بعد كتابة جهاز آخر لم يرها (1,800 وأربع قناني قبلها، فنسختها بعدها 2 لا 1): لا ترفع نسخة التصحيح، فيُردّ إلى الرفّ بما في الخادم (2,520 وست قناني) لا يمحو ما كتبه ذاك بصمت',
      );
    }

    // ── الحامل ─────────────────────────────────────────────────────────────────────────────────────────────────────────────
    const ws = (userId) => ({
      userId, orgId: 'org-eg', orgName: 'مزرعة البيض', memberId: 'mm-eg', displayName: 'علي', phone: null, role: 'manager', scopes: [], divisions: ['broiler', 'layer'],
      canSeeCost: true, canSeeAccounts: true, canSeeSales: true, invites: [], subscription: 'active', confirmedAt: 1,
    });
    let root = null;
    let userSeq = 0;
    const fresh = (handlers, { send } = {}) => {
      const calls = [];
      const sent = [];
      userSeq += 1;
      const userId = `u-eg-${userSeq}`;
      globalThis.__eg = {
        session: { status: 'ready', workspace: ws(userId), offline: false },
        userId,
        toasts: [],
        location: null,
        call(name, args) {
          calls.push([name, args]);
          const handler = handlers[name];
          if (!handler) return new Promise(() => {});
          try {
            return Promise.resolve(handler(...args));
          } catch (error) {
            return Promise.reject(error);
          }
        },
        async send(op) {
          sent.push(op);
          return send ? send(op) : { kind: 'saved', version: 99 };
        },
      };
      return { calls, sent, userId };
    };
    const named = (calls, name) => calls.filter(([n]) => n === name).map(([, args]) => args);
    const mount = async (url, element) => {
      const container = globalThis.document.createElement('div');
      body().appendChild(container);
      root = m.createRoot(container);
      function Where() {
        const location = m.useLocation();
        globalThis.__eg.location = `${location.pathname}${location.search}`;
        return (
          element ??
          m.h(
            m.Routes,
            null,
            m.h(m.Route, { path: '/layers/*', element: m.h(m.FarmRoutes, { kind: 'layer' }) }),
            m.h(m.Route, { path: '/broiler/*', element: m.h(m.FarmRoutes, { kind: 'broiler' }) }),
            m.h(m.Route, { path: '/halls/month/:flockId', element: m.h(m.MonthReportPage) }),
          )
        );
      }
      m.flushSync(() => root.render(m.h(m.MemoryRouter, { initialEntries: [url] }, m.h(Where))));
      await settle(90);
    };
    const unmount = async () => {
      if (!root) return;
      m.flushSync(() => root.unmount());
      body().textContent = '';
      await settle();
      root = null;
    };
    const step = async (label, fn) => {
      m.onlineStore.set(true);
      try {
        await fn();
      } catch (error) {
        t.ok(false, `${label}: رمى ${error?.stack ?? error}`);
      }
      await unmount();
      m.onlineStore.set(true);
      globalThis.Date = RealDate;
    };
    const sheets = { [OF]: OWNER, [TF]: TWO };
    const setup = (extra = {}) => ({ loadOverviewJson: () => clone(FIX.overview), hall_sheet: (id) => clone(sheets[id]), ...extra });
    // العيّنات الحقيقية: «قاعة البيض 1» بملخّص فوجها الحقيقي (flock_summary_layer) في نظرة الحقول، وكلّ ورقة بقراءتها الحقيقية لفوجها.
    const RL = REAL.hall_sheet_layer;
    const RN = REAL.hall_sheet_negative;
    const RB = REAL.hall_sheet_broiler;
    const realOverview = () => {
      const overview = clone(FIX.overview);
      overview.today = RL.today;
      overview.sites[0].halls = [{ id: RL.flock.hall_id, name: RL.flock.hall_name, capacity: 1000, version: 1, flock: clone(REAL.flock_summary_layer) }];
      return overview;
    };
    const realSheets = { [RL.flock.id]: RL, [RN.flock.id]: RN, [RB.flock.id]: RB };
    const realSetup = (extra = {}) => ({ loadOverviewJson: () => realOverview(), hall_sheet: (id) => clone(realSheets[id]), ...extra });
    const tabsOf = () => byAction('sheet-month').map((n) => [n.textContent, n.getAttribute('aria-selected')]);
    const tabTo = (month) => click(byAction('sheet-month').find((n) => n.getAttribute('data-month') === month));
    const rowOn = (table, on) => bodyRows(table).find((tr) => cells(tr)[1]?.startsWith(m.fmtDay(on).slice(0, 5))) ?? null;
    const cellIn = (table, on, action) => (rowOn(table, on) ? byAction(action, rowOn(table, on))[0] ?? null : null);
    /** ما يُقرأ للخانة (aria-label خليّة الجدول، من نموذج الشبكة: spoken)؛ والنسخ بالقيمة نفسها. */
    const spokenIn = (table, on, action) => {
      let node = cellIn(table, on, action);
      while (node && !node.getAttribute?.('aria-label')) node = node.parentNode;
      return node?.getAttribute('aria-label') ?? null;
    };
    const ops = (sent) => sent.map((op) => [op.fn, op.day, op.payload, op.baseVersion]);
    const ownerTable = () => tableBy(`قاعة البيّاض (2) شهر ${ISO('2026-12')}`);
    // التسويق للعرض منذ 0044: عنوانه يقول من أين يُكتب، ولمسة خانته (أو كتابتها أو مسحها) تقول الجملة.
    const HEADS = ['العمر', 'التاريخ', 'العدد', 'الهلاكات', 'العلف (كغم)', 'الغاز', 'الكاز (لتر)', 'الإنتاج', 'التسويق (من «الحسابات»)', 'الرصيد', 'الملاحظات', 'كارتون', 'طبقة', 'كارتون', 'طبقة', 'كارتون', 'طبقة'];
    const OUT_HINT = 'التسويق من «الحسابات»: يُكتب هناك ببيع البيض من قاعاته، وهنا للعرض.';
    const queueOf = async (userId) => {
      const db = await m.openOutbox();
      const who = owner(userId);
      return { pending: await m.pendingOps(db, who), review: await m.reviewEntries(db, who) };
    };

    // ── S: الورقة ──────────────────────────────────────────────────────────────────────────────────────────────────────────
    await step('S1 ورقة المالك', async () => {
      const { calls } = fresh(setup());
      await mount(`/layers/hall/${OWNER.flock.hall_id}`);
      const table = ownerTable();
      t.same(named(calls, 'hall_sheet'), [[OF]], 'S1 الورقة بقراءة hall_sheet واحدة');
      t.same(
        [Boolean(table), headers(table), byAction('sheet-month').map((n) => [n.textContent, n.getAttribute('aria-selected')])],
        [true, HEADS, [[`شهر ${ISO('2026-12')}`, 'true']]],
        'S1 «قاعة البيّاض (2) شهر 2026-12» كورقة المالك: العمر | التاريخ | العدد | الهلاكات | العلف | الغاز | الكاز | الإنتاج | التسويق (من «الحسابات»، 0044) | الرصيد | الملاحظات، والبيض «كارتون | طبقة» تحت عناوينه؛ وورقة الشهر مختارة',
      );
      t.same(
        bodyRows(table).map(cells),
        [
          ['544', '30/11رصيد سابق', '13,712', '', '', '', '', '', '', '', '', '1', '4', ''],
          ['545', '01/12', '13,712', '30', '1,500', '1', '', '25', '4', '21', '0', '5', '8', ''],
          ['546', '02/12', '13,682', '35', '', '', '20', '25', '7', '20', '0', '11', '3', ''],
          ['547', '03/12', '13,647', '30', '1,500', '', '', '25', '9', '', '', '37', '0', ''],
          ['548', '04/12', '13,617', '30', '', '2', '', '25', '10', '60', '0', '2', '10', ''],
          ['549', '05/12اليوم', '13,587', '32', '', '', '', '25', '2', '', '', '28', '0', ''],
        ],
        'S1 الصفوف كورقة المالك: «رصيد سابق» 30/11 (العمر 544 والعدد 13,712) بكارتون و4 طبقات، ثمّ كلّ يوم بالعدد أوّله والإنتاج والتسويق (20 كارتوناً و12 طبقة تُرى 21 كارتوناً) والرصيد آخره',
      );
      t.same(
        cells(footRow(table)),
        ['مجموع الشهر', '157', '3,000', '3', '20', '127', '8', '101', '0', '28', '0', ''],
        'S1 سطر مجموع الشهر من months (لا جمع في الشاشة): الهلاكات والعلف والغاز والكاز والإنتاج والتسويق ورصيد آخر الشهر',
      );
      t.same(
        [hrefOf('sheet-month-report'), textOf('sheet-month-report'), byAction('sheet-eggs-negative').length],
        [`/halls/month/${OF}?month=2026-12&back=%2Flayers%2Fhall%2F${OWNER.flock.hall_id}`, `تقرير شهر ${ISO('2026-12')}`, 0],
        'S1 «تقرير شهر 2026-12» بشهره ورجوعه إلى القاعة، ولا جملة سالب',
      );
    });

    await step('S2 كلّ خانة إلى عمليتها', async () => {
      const { sent } = fresh(setup());
      await mount(`/layers/hall/${OWNER.flock.hall_id}`);
      await pencil();
      const write = async (on, action, title, digits) => {
        await tap(cellIn(ownerTable(), on, action));
        const dialog = dialogTitled(title);
        const current = textOf('cell-current', dialog ?? body());
        for (const digit of digits) await click(key(dialog, digit), 5);
        await click(byAction('cell-done', dialog ?? body())[0], 120);
        return [Boolean(dialog), current];
      };
      const opened = [await write(TODAY, 'cell-prod-trays', 'الإنتاج (طبقة) — يوم 05/12/2026 (العمر 549)', ['5'])];
      // التسويق للعرض (0044): لمسة خانتيه لا تفتح ورقة، والسبب جملة تقول من أين يُكتب (كانت 12 كارتوناً و6 طبقات والصفر يمسح).
      const outTaps = [];
      for (const [on, action] of [['2026-12-03', 'cell-out-cartons'], ['2026-12-04', 'cell-out-trays'], ['2026-12-02', 'cell-out-cartons']]) {
        await tap(cellIn(ownerTable(), on, action));
        outTaps.push([anyDialog(), textOf('grid-message')]);
      }
      opened.push(await write('2026-11-30', 'cell-bal-cartons', 'الرصيد (كارتون) — رصيد البيض قبل التسكين', ['2']));
      t.same(
        [opened, outTaps],
        [
          [
            [true, 'المسجّل الآن: 25 كارتوناً وطبقتان'],
            [true, 'المسجّل الآن: كارتون واحد و4 طبقات'],
          ],
          [
            [false, OUT_HINT],
            [false, OUT_HINT],
            [false, OUT_HINT],
          ],
        ],
        'S2 لمسة خانة الإنتاج أو الرصيد السابق تفتح ورقتها بالبيض المسجّل كلّه جملةً (والرصيد السابق في سطر «رصيد سابق»)؛ وخانة التسويق للعرض (0044): لا ورقة، وجملتها «من «الحسابات»»',
      );
      t.same(
        ops(sent),
        [
          ['save_flock_day', TODAY, { eggs_total: 9150 }, 1],
          ['set_flock_eggs_opening', OWNER.flock.placed_on, { eggs_opening: 840 }, 1],
        ],
        'S2 الإنتاج save_flock_day {eggs_total} بنسخة صفّ اليوم (5 طبقات مع الـ25 كارتوناً = 9,150)، والرصيد السابق set_flock_eggs_opening يوم التسكين بنسخته (كارتونان و4 طبقات = 840)؛ ولا set_flock_eggs_out من الورقة (0044)',
      );
      // الرصيد والعدد والعمر والتاريخ للقراءة: لا ورقة تُفتح، والسبب جملة.
      await tap(cellIn(ownerTable(), '2026-12-03', 'cell-bal-cartons'));
      const balWhy = textOf('grid-message');
      const balDialog = anyDialog();
      await tap(cellIn(ownerTable(), '2026-11-30', 'cell-prod-cartons'));
      t.same(
        [balDialog, balWhy, anyDialog(), textOf('grid-message'), sent.length],
        [false, 'الرصيد يُحسب: الرصيد السابق والإنتاج ناقص المكسور والتسويق.', false, 'سطر «رصيد سابق»: يُكتب فيه رصيد البيض قبل التسكين وحده.', 2],
        'S2 الرصيد للقراءة بسببه، وسطر «رصيد سابق» لا يُكتب فيه غير الرصيد السابق',
      );
    });

    await step('S3 وجبة بشهرين', async () => {
      const { sent } = fresh(setup());
      await mount(`/layers/hall/${TWO.flock.hall_id}`);
      const dec = tableBy(`قاعة البيّاض (5) شهر ${ISO('2026-12')}`);
      t.same(
        [byAction('sheet-month').map((n) => [n.textContent, n.getAttribute('aria-selected')]), bodyRows(dec).map((tr) => cells(tr).slice(0, 3))],
        [
          [[`شهر ${ISO('2026-12')}`, 'true'], [`شهر ${ISO('2026-11')}`, 'false']],
          [['301', '30/11رصيد سابق', '4,991'], ['302', '01/12', '4,991'], ['303', '02/12', '4,988'], ['304', '03/12', '4,986'], ['305', '04/12', '4,986'], ['306', '05/12اليوم', '4,985']],
        ],
        'S3 الأشهر كأوراق الإكسل والحاليّ أوّلاً ومختاراً، وورقته أيّامه وحدها بعد سطر «رصيد سابق» (آخر الشهر قبله)',
      );
      t.same(
        [bodyRows(dec).map((tr) => cells(tr).slice(11, 13)), cells(footRow(dec)), textOf('sheet-eggs-negative')],
        [
          [['0', '2'], ['-1', '-6'], ['6', '11'], ['6', '11'], ['15', '6'], ['15', '6']],
          ['مجموع الشهر', '6', '0', '1', '40', '25', '4و10 بيضات', '10', '0', '15', '6', ''],
          'رصيد البيض سالب من يوم 01/12/2026: راجع الرصيد السابق، أو التسويق في «الحسابات» حتى ذلك اليوم.',
        ],
        'S3 الرصيد: أوّل الشهر رصيد آخر الذي قبله (طبقتان)، والسالب بإشارته في الخانتين (−540 = −1 و−6) وجملةٌ تقول ما يُراجَع؛ ومجموع الشهر من months بما لا يكمل طبقة تحت الطبقات',
      );
      // وضع التعديل (الشبكة): نموذج كلّ خانة (ما يُقرأ ويُنسخ) بالإشارة نفسها في الخانتين.
      await pencil();
      t.same(
        [spokenIn(dec, '2026-12-01', 'cell-bal-cartons'), spokenIn(dec, '2026-12-01', 'cell-bal-trays'), spokenIn(dec, '2026-12-04', 'cell-prod-trays')],
        ['الرصيد (كارتون)، يوم 01/12/2026: -1', 'الرصيد (طبقة)، يوم 01/12/2026: -6', 'الإنتاج (طبقة)، يوم 04/12/2026: 7 و10 بيضات'],
        'S3 نموذج الشبكة (ما يُقرأ ويُنسخ) بالإشارة نفسها في الخانتين، وما لا يكمل طبقة مقروءاً مع الطبقات',
      );
      await tap(cellIn(dec, '2026-11-30', 'cell-bal-trays'));
      t.same([anyDialog(), textOf('grid-message')], [false, 'رصيد أوّل الشهر = رصيد آخر الشهر الذي قبله، للقراءة.'], 'S3 «رصيد سابق» في الشهر الثاني للقراءة');
      await click(byAction('sheet-month').find((n) => n.getAttribute('data-month') === '2026-11'));
      const nov = tableBy(`قاعة البيّاض (5) شهر ${ISO('2026-11')}`);
      t.same(
        [bodyRows(nov).map(cells), cells(footRow(nov)), hrefOf('sheet-month-report')?.split('?')[1]?.split('&')[0]],
        [
          [
            ['299', '28/11رصيد سابق', '5,000', '', '', '', '', '', '', '', '', '', '', ''],
            ['300', '29/11', '5,000', '5', '500', '', '', '8', '4', '', '', '8', '4', ''],
            ['301', '30/11', '4,995', '4', '', '', '', '8', '6', '16', '8', '0', '2', ''],
          ],
          ['مجموع الشهر', '9', '500', '0', '0', '16', '10', '16', '8', '0', '2', ''],
          'month=2026-11',
        ],
        'S3 ورقة الشهر الأوّل: «رصيد سابق» قبل التسكين فارغ (لم يُكتب)، وأيّامه، ومجموعه من months، و«تقرير الشهر» بشهرها',
      );
      await tap(cellIn(nov, '2026-11-28', 'cell-bal-trays'));
      const dialog = dialogTitled('الرصيد (طبقة) — رصيد البيض قبل التسكين');
      await click(key(dialog, '5'), 5);
      await click(byAction('cell-done', dialog ?? body())[0], 120);
      t.same([Boolean(dialog), ops(sent)], [true, [['set_flock_eggs_opening', TWO.flock.placed_on, { eggs_opening: 150 }, 0]]], 'S3 الرصيد السابق يُكتب في سطر الشهر الأوّل بنسخة 0 (لم يُكتب قطّ): 5 طبقات = 150');
    });

    await step('S7 رصيد أوّل الشهر كما يُرى', async () => {
      // إنتاجٌ على الجهاز في آخر يوم من الشهر الأوّل: «رصيد سابق» في ورقة الشهر التالي رصيدُ آخر ذلك اليوم كما يُرى، لا رصيد الخادم وحده.
      fresh(setup());
      m.onlineStore.set(false);
      await mount(`/layers/hall/${TWO.flock.hall_id}`);
      await click(byAction('sheet-month').find((n) => n.getAttribute('data-month') === '2026-11'));
      await pencil();
      await tap(cellIn(tableBy(`قاعة البيّاض (5) شهر ${ISO('2026-11')}`), '2026-11-30', 'cell-prod-trays'));
      const dialog = dialogTitled('الإنتاج (طبقة) — يوم 30/11/2026');
      await click(key(dialog, '9'), 5);
      await click(byAction('cell-done', dialog ?? body())[0], 120);
      const nov = bodyRows(tableBy(`قاعة البيّاض (5) شهر ${ISO('2026-11')}`)).map((tr) => cells(tr).slice(11, 13));
      await click(byAction('sheet-month').find((n) => n.getAttribute('data-month') === '2026-12'));
      const dec = bodyRows(tableBy(`قاعة البيّاض (5) شهر ${ISO('2026-12')}`)).map((tr) => cells(tr).slice(11, 13));
      t.same(
        [Boolean(dialog), nov, dec.slice(0, 2)],
        [true, [['', ''], ['8', '4'], ['0', '5']], [['0', '5'], ['-1', '-3']]],
        'S7 إنتاج 30/11 على الجهاز 8 كراتين و9 طبقات (+90): رصيد آخره 150 (5 طبقات)، و«رصيد سابق» ديسمبر 5 طبقات، و01/12 سالب كارتون و3 طبقات',
      );
    });

    await step('S4 الرصيد يتبع ما على الجهاز', async () => {
      // تسويقٌ في طابور الجهاز من قبل 0044 (كتبته الورقة قبل أن يصير للعرض، أو تطبيقٌ قديم): يُعرض «بانتظار الرفع» والرصيد يتبعه كما كان.
      const { userId } = fresh(setup());
      const db = await m.openOutbox();
      await m.saveRound(db, owner(userId), { fn: 'set_flock_eggs_out', flockId: OF, day: '2026-12-03', payload: { eggs_out: 3600 }, baseVersion: null });
      db.close();
      m.onlineStore.set(false);
      await mount(`/layers/hall/${OWNER.flock.hall_id}`);
      await pencil();
      const table = ownerTable();
      t.same(
        [
          cells(rowOn(table, '2026-12-03')).slice(9, 13),
          cells(rowOn(table, '2026-12-04')).slice(11, 13),
          cells(rowOn(table, TODAY)).slice(11, 13),
          textOf('sheet-eggs-negative'),
          (await queueOf(userId)).pending.map((op) => [op.fn, op.day, op.payload, op.baseVersion]),
        ],
        [
          ['10بانتظار الرفع', '0بانتظار الرفع', '27', '0'],
          ['-7', '-2'],
          ['18', '0'],
          'رصيد البيض سالب من يوم 04/12/2026: راجع الرصيد السابق، أو التسويق في «الحسابات» حتى ذلك اليوم.',
          [['set_flock_eggs_out', '2026-12-03', { eggs_out: 3600 }, null]],
        ],
        'S4 بلا اتصال: تسويق 10 كراتين في طابور الجهاز (من قبل 0044) «بانتظار الرفع»، والرصيد من يومه فما بعده بعده (37 ← 27 كارتوناً، و04/12 سالب 7 كراتين وطبقتين بجملته)',
      );
    });

    await step('S6 أوّل يوم سالب', async () => {
      // يومان سالبان بعد تسويقٍ في طابور الجهاز (من قبل 0044): الجملة تقول أوّلهما (يوم يبدأ منه المراجعة)، لا آخرهما.
      const { userId } = fresh(setup());
      const db = await m.openOutbox();
      await m.saveRound(db, owner(userId), { fn: 'set_flock_eggs_out', flockId: TF, day: '2026-12-02', payload: { eggs_out: 3600 }, baseVersion: null });
      db.close();
      m.onlineStore.set(false);
      await mount(`/layers/hall/${TWO.flock.hall_id}`);
      await pencil();
      const dec = tableBy(`قاعة البيّاض (5) شهر ${ISO('2026-12')}`);
      t.same(
        [bodyRows(dec).map((tr) => cells(tr).slice(11, 13)), textOf('sheet-eggs-negative')],
        [
          [['0', '2'], ['-1', '-6'], ['-3', '-1'], ['-3', '-1'], ['5', '6'], ['5', '6']],
          'رصيد البيض سالب من يوم 01/12/2026: راجع الرصيد السابق، أو التسويق في «الحسابات» حتى ذلك اليوم.',
        ],
        'S6 تسويق 10 كراتين يوم 02/12 في طابور الجهاز (من قبل 0044): 02/12 و03/12 سالبان أيضاً (−1,110 = −3 و−1)، و04/12 يعود موجباً (1,980)؛ والجملة من أوّل يوم سالب 01/12',
      );
    });

    await step('S5 قارئ قبل 0042', async () => {
      const old = stripped(OWNER);
      const { sent } = fresh(setup({ hall_sheet: () => clone(old) }));
      await mount(`/layers/hall/${OWNER.flock.hall_id}`);
      const table = tableBy('قاعة البيّاض (2)');
      t.same(
        [Boolean(table), byAction('sheet-months').length, byAction('sheet-month-report').length, bodyRows(table).length, cells(rowOn(table, '2026-12-01')), cells(footRow(table))],
        [
          true,
          0,
          0,
          5,
          ['545', '01/12', '', '30', '1,500', '1', '', '25', '4', '', '', '', '', ''],
          ['المجموع', '157', '3,000', '3', '20', '127', '8', '', '', '', '', ''],
        ],
        'S5 الورقة كلّها بلا أوراق أشهر ولا «رصيد سابق»، والإنتاج كارتوناً وطبقة؛ والعدد والتسويق والرصيد فارغة (لم يرسلها الخادم)',
      );
      await pencil();
      await tap(cellIn(table, '2026-12-03', 'cell-out-cartons'));
      t.same([anyDialog(), textOf('grid-message')], [false, OUT_HINT], 'S5 التسويق لا يُكتب من الورقة ولو قبل 0042 (0044: من «الحسابات»)، بجملته');
      await tap(cellIn(table, '2026-12-03', 'cell-prod-cartons'));
      const dialog = dialogTitled('الإنتاج (كارتون) — يوم 03/12/2026');
      await click(key(dialog, '2'), 5);
      await click(key(dialog, '6'), 5);
      await click(byAction('cell-done', dialog ?? body())[0], 120);
      t.same(ops(sent), [['save_flock_day', '2026-12-03', { eggs_total: 9630 }, 2]], 'S5 والإنتاج يُكتب كما كان: 26 كارتوناً مع الطبقات التسع = 9,630');
    });

    // ── X: الورقة من عيّنات القاعدة الحقيقية ────────────────────────────────────────────────────────────────────────────────
    await step('X3 ورقة البيّاض الحقيقية', async () => {
      const { calls, sent } = fresh(realSetup());
      await mount(`/layers/hall/${RL.flock.hall_id}`);
      const caption = (month) => `قاعة البيّاض (البيض 1) شهر ${ISO(month)}`;
      const dec = tableBy(caption('2026-12'));
      t.same(
        [named(calls, 'hall_sheet'), Boolean(dec), headers(dec), tabsOf()],
        [[[RL.flock.id]], true, HEADS, [[`شهر ${ISO('2026-12')}`, 'true'], [`شهر ${ISO('2026-11')}`, 'false']]],
        'X3 «قاعة البيض 1» من hall_sheet الحقيقية: الأعمدة برأسها ذي السطرين، وأوراق الأشهر من months والحاليّ (2026-12، يوم الخادم 03/12) أوّلاً ومختاراً',
      );
      t.same(
        [bodyRows(dec).map(cells), cells(footRow(dec))],
        [
          [
            ['17', '30/11رصيد سابق', '996', '', '', '', '', '', '', '', '', '9', '0و27 بيضة', ''],
            ['18', '01/12', '996', '1', '', '', '', '2', '3و10 بيضات', '', '', '11', '4وبيضة واحدة', ''],
            ['19', '02/12', '995', '0', '', '', '', '2', '3', '2', '9و10 بيضات', '10', '9و21 بيضة', ''],
            ['20', '03/12اليوم', '995', '0', '', '', '', '2', '2و25 بيضة', '1', '4و20 بيضة', '11', '7و23 بيضة', ''],
          ],
          ['مجموع الشهر', '1', '0.0', '0', '0', '6', '9و5 بيضات', '4', '2', '11', '7و23 بيضة', ''],
        ],
        'X3 ديسمبر: «رصيد سابق» 30/11 رصيد آخر نوفمبر (3,267 = 9 كراتين و27 بيضة) والعدد أوّل الشهر، وكلّ يوم بعدده أوّله وإنتاجه وتسويقه ورصيده كما أرسله الخادم، وسطر مجموع الشهر من months (والعلف "0.000" بمراتب العمود في الأشهر كلّها: 0.0)',
      );
      // مراجعة المرحلة ٢ X2 (2026-12-08): ما لا يكمل طبقةً («و27 بيضة» تحت خانة الطبقات، EggPart) ملاحظةٌ موسومةٌ للتصدير، فالطبقات في إكسل رقمٌ يُجمع
      // والبيض الباقي نصٌّ في عمودٍ بجانبها، لا «0و27 بيضة» نصّاً.
      const rests = byAction('egg-rest', dec ?? body());
      t.same([rests.length > 0, rests.filter((n) => n.getAttribute('data-export-note') !== '').map((n) => n.textContent)], [true, []], 'X3 «و… بيضة» تحت كلّ خانة طبقات موسومةٌ للتصدير (data-export-note)');
      await tabTo('2026-11');
      const nov = tableBy(caption('2026-11'));
      const rows = bodyRows(nov).map(cells);
      const on = (date) => rows.find((row) => row[1].startsWith(date)) ?? null;
      t.same(
        [rows.length, rows[0], on('13/11'), on('14/11'), on('15/11'), on('21/11'), on('27/11'), on('30/11'), cells(footRow(nov)), hrefOf('sheet-month-report')?.split('?')[1]?.split('&')[0]],
        [
          19,
          ['', '12/11رصيد سابق', '1,000', '', '', '', '', '', '', '', '', '6', '8', ''],
          ['0', '13/11', '1,000', '', '200.5', '', '', '', '', '', '', '6', '8', ''],
          ['1', '14/11', '1,000', '2', '', '', '', '1', '11و10 بيضات', '', '', '8', '7و5 بيضات', ''],
          ['2', '15/11', '998', '', '', '', '', '', '', '1', '9و20 بيضة', '6', '9و15 بيضة', ''],
          ['8', '21/11', '998', '1', '', '2', '40', '2', '1', '', '', '8', '9و25 بيضة', ''],
          ['14', '27/11', '997', '', '', '', '', '', '', '', '', '8', '9و25 بيضة', ''],
          ['17', '30/11', '996', '', '', '', '', '', '', '1', '11و10 بيضات', '9', '0و27 بيضة', ''],
          ['مجموع الشهر', '4', '200.5', '2', '40', '6', '3', '3', '9', '9', '0و27 بيضة', ''],
          'month=2026-11',
        ],
        'X3 نوفمبر (أوّل الوجبة، سُكّنت بعمر 0): «رصيد سابق» قبل يوم التسكين بلا عمر بالرصيد السابق (2,400) والعدد المسكَّن، ويوم 0 رصيده الرصيد السابق، والمشعور لا يُطرح (14/11)، والتسويق الممسوح (27/11) فارغ، ومجموعه من months',
      );
      // كلّ خانة إلى عمليتها بنسخ العيّنة: الرصيد السابق بنسخته 4، والإنتاج بنسخة اليوم؛ والتسويق للعرض (0044).
      await pencil();
      const hints = [];
      const write = async (table, date, action, title, digits) => {
        await tap(cellIn(table, date, action));
        const dialog = dialogTitled(title);
        const current = textOf('cell-current', dialog ?? body());
        hints.push(textOf('cell-eggs-hint', dialog ?? body()));
        for (const digit of digits) await click(key(dialog, digit), 5);
        await click(byAction('cell-done', dialog ?? body())[0], 120);
        return current;
      };
      const opened = [await write(tableBy(caption('2026-11')), '2026-11-12', 'cell-bal-trays', 'الرصيد (طبقة) — رصيد البيض قبل التسكين', ['9'])];
      // التسويق للعرض (0044): يومٌ مُسح (27/11) ويومٌ بما لا يكمل طبقة (02/12) لا تُفتح ورقتهما (كانا 360 بنسخة صفّه 2، و1,360).
      await tap(cellIn(tableBy(caption('2026-11')), '2026-11-27', 'cell-out-cartons'));
      const outSaid = [[anyDialog(), textOf('grid-message')]];
      await tabTo('2026-12');
      await tap(cellIn(tableBy(caption('2026-12')), '2026-12-02', 'cell-out-cartons'));
      outSaid.push([anyDialog(), textOf('grid-message')]);
      // وتلميح F3 في كراتين الإنتاج: يومٌ بلا ما لا يكمل طبقة (02/12: 810) ويومٌ به (01/12: 820)؛ والكراتين نفسها لا تكتب شيئاً.
      opened.push(await write(tableBy(caption('2026-12')), '2026-12-02', 'cell-prod-cartons', 'الإنتاج (كارتون) — يوم 02/12/2026', ['2']));
      opened.push(await write(tableBy(caption('2026-12')), '2026-12-01', 'cell-prod-cartons', 'الإنتاج (كارتون) — يوم 01/12/2026', ['2']));
      opened.push(await write(tableBy(caption('2026-12')), '2026-12-03', 'cell-prod-trays', 'الإنتاج (طبقة) — يوم 03/12/2026', ['3']));
      t.same(
        [opened, outSaid, ops(sent)],
        [
          ['المسجّل الآن: 6 كراتين و8 طبقات', 'المسجّل الآن: كارتونان و3 طبقات', 'المسجّل الآن: كارتونان و3 طبقات و10 بيضات', 'المسجّل الآن: كارتونان وطبقتان و25 بيضة'],
          [
            [false, OUT_HINT],
            [false, OUT_HINT],
          ],
          [
            ['set_flock_eggs_opening', '2026-11-13', { eggs_opening: 2430 }, 4],
            ['save_flock_day', '2026-12-03', { eggs_total: 835 }, 1],
          ],
        ],
        'X3 الرصيد السابق 6 كراتين و9 طبقات (2,430) يوم التسكين بنسخته 4، والإنتاج بنسخة اليوم (2 و3 و25 بيضة = 835)، والكراتين نفسها لا تُرسل شيئاً؛ والتسويق للعرض (0044): لا ورقة ولا set_flock_eggs_out، وجملتها «من «الحسابات»»',
      );
      t.same(
        hints,
        [
          'يُكتب هنا عدد الطبقات، والكراتين كما هي (والطبقات فوق 11 تصير كراتين).',
          'يُكتب هنا عدد الكراتين، والطبقات كما هي.',
          'يُكتب هنا عدد الكراتين، والطبقات و10 بيضات كما هي.',
          'يُكتب هنا عدد الطبقات، والكراتين و25 بيضة كما هي (والطبقات فوق 11 تصير كراتين).',
        ],
        'X3 F3: تلميح الورقة السفلية يسمّي ما لا يكمل طبقة ويقول إنّه يبقى (10 بيضات و25 بيضة)، وبلاه كما كان',
      );
    });

    await step('X4 الرصيد السالب الحقيقي', async () => {
      const { sent } = fresh(realSetup());
      await mount(`/layers/flock/${RN.flock.id}`);
      const caption = (month) => `قاعة البيّاض (البيض 2) شهر ${ISO(month)}`;
      const dec = tableBy(caption('2026-12'));
      t.same(
        [tabsOf(), bodyRows(dec).map((tr) => [cells(tr)[1], ...cells(tr).slice(7, 13)]), cells(footRow(dec)), textOf('sheet-eggs-negative')],
        [
          [[`شهر ${ISO('2026-12')}`, 'true'], [`شهر ${ISO('2026-11')}`, 'false']],
          [
            ['30/11رصيد سابق', '', '', '', '', '0', '-10'],
            ['01/12', '0', '3و10 بيضات', '', '', '0', '-6وسالب 20 بيضة'],
            ['02/12', '', '', '', '', '0', '-6وسالب 20 بيضة'],
            ['03/12اليوم', '', '', '', '', '0', '-6وسالب 20 بيضة'],
          ],
          ['مجموع الشهر', '0', '0', '0', '0', '0', '3و10 بيضات', '0', '0', '0', '-6وسالب 20 بيضة', ''],
          'رصيد البيض سالب من يوم 30/11/2026: راجع الرصيد السابق، أو التسويق في «الحسابات» حتى ذلك اليوم.',
        ],
        'X4 «قاعة البيض 2»: الرصيد السالب كما أرسله الخادم بإشارته (−300 = −10 طبقات، و−200 = −6 طبقات وسالب 20 بيضة: كلّ جزء بإشارة الكلّ)، والجملة من أوّل يوم سالب (30/11، تسويقٌ بلا إنتاج)',
      );
      await pencil();
      const spokenDec = [spokenIn(tableBy(caption('2026-12')), '2026-12-01', 'cell-bal-cartons'), spokenIn(tableBy(caption('2026-12')), '2026-12-01', 'cell-bal-trays')];
      await tabTo('2026-11');
      const nov = tableBy(caption('2026-11'));
      const carry = rowOn(nov, '2026-11-22');
      t.same(
        [spokenDec, carry ? descendants(carry).find((n) => n.getAttribute('role') === 'rowheader')?.getAttribute('aria-label') ?? null : null],
        [['الرصيد (كارتون)، يوم 01/12/2026: 0', 'الرصيد (طبقة)، يوم 01/12/2026: -6 وسالب 20 بيضة'], 'يوم 22/11/2026'],
        'X4 نموذج الشبكة: ما لا يكمل طبقة في الرصيد السالب سالبٌ مثل خانته (−200 = «-6 وسالب 20 بيضة» لا «-6 و20 بيضة» = −160)، وسطر «رصيد سابق» قبل وجبةٍ سُكّنت بعمر 0 بلا عمر (لا «العمر -1»)',
      );
      await tap(cellIn(nov, '2026-11-22', 'cell-bal-cartons'));
      const name = textOf('grid-name');
      const dialog = dialogTitled('الرصيد (كارتون) — رصيد البيض قبل التسكين');
      const current = textOf('cell-current', dialog ?? body());
      await click(key(dialog, '1'), 5);
      await click(byAction('cell-done', dialog ?? body())[0], 120);
      t.same(
        [name, current, ops(sent)],
        ['الرصيد (كارتون) · يوم 22/11/2026', 'لم يُسجَّل شيء لهذا اليوم بعد.', [['set_flock_eggs_opening', RN.flock.placed_on, { eggs_opening: 360 }, 0]]],
        'X4 اسم الخانة في سطر «رصيد سابق» بلا عمر؛ والرصيد السابق لم يُكتب قطّ (نسخة 0 في الخلاصة): يُكتب يوم التسكين بنسخة 0',
      );
    });

    await step('X5 ورقة اللحم الحقيقية كما هي', async () => {
      fresh(realSetup());
      await mount(`/broiler/flock/${RB.flock.id}`);
      const table = tableBy('هلاكات قاعة (اللحم)');
      const rows = bodyRows(table);
      t.same(
        [
          Boolean(table),
          headers(table),
          [rows.length, cells(rows[0]).slice(0, 2), cells(rows.at(-1)).slice(0, 2)],
          cells(footRow(table)),
          [byAction('sheet-months').length, byAction('sheet-month').length, byAction('sheet-month-report').length, byAction('sheet-carry').length, byAction('sheet-eggs-negative').length],
          table ? descendants(table).filter((n) => n.localName === 'thead').map((n) => n.getAttribute('data-grouped')) : null,
        ],
        [
          true,
          ['العمر', 'التاريخ', 'الهلاكات', 'الغاز', 'الكاز (لتر)', 'العلف (كغم)', 'الملاحظات'],
          [46, ['0', '23/11'], ['45', '07/01']],
          ['المجموع', '0', '0', '0', '0', ''],
          [0, 0, 0, 0, 0],
          [null],
        ],
        'X5 ورقة اللحم من hall_sheet الحقيقية كما كانت: «هلاكات قاعة (اللحم)» بأعمدتها، وكلّ أيامها حتى التسكين + 45 (ولو مرّ شهر قادم في months)، ومجموعها؛ بلا أوراق أشهر ولا تقرير شهر ولا «رصيد سابق» ولا رأس بسطرين',
      );
    });

    await step('S8 المركون بالبيض', async () => {
      // مركون الأجهزة بمفاتيح عملياته (0042): set_flock_eggs_out {eggs_out} (والمسح null)، وadd_flock_eggs_out {eggs_out_add}، وset_flock_eggs_opening
      // {eggs_opening} يوم التسكين؛ كلٌّ بجملته، والقرار بنسخته كما عُرض.
      const parked = clone(RL);
      const reject = (n, on, payload, version) => ({ id: `0042ec00-0000-4000-8000-00000000070${n}`, on, reason: 'period_locked', created_at: '2026-12-02T09:00:00+03:00', payload, version });
      parked.rejects = [
        reject(1, '2026-11-15', { eggs_out: 650 }, 1),
        reject(2, '2026-11-24', { eggs_out_add: 2000 }, 1),
        reject(3, RL.flock.placed_on, { eggs_opening: 2000 }, 2),
        reject(4, '2026-11-27', { eggs_out: null }, 1),
      ];
      const { calls } = fresh(realSetup({ hall_sheet: () => clone(parked), decide_flock_reject: () => ({ status: 'saved' }) }));
      await mount(`/layers/hall/${RL.flock.hall_id}`);
      const lines = byAction('sheet-reject').map((n) => descendants(n).find((c) => c.localName === 'span')?.textContent ?? null);
      t.same(
        lines,
        [
          'يوم 15/11/2026: التسويق كارتون واحد و9 طبقات و20 بيضة — كان اليوم في فترة حسابات مقفلة.',
          'يوم 24/11/2026: إضافة تسويق 5 كراتين و6 طبقات و20 بيضة — كان اليوم في فترة حسابات مقفلة.',
          'يوم 13/11/2026: رصيد البيض السابق 5 كراتين و6 طبقات و20 بيضة — كان اليوم في فترة حسابات مقفلة.',
          'يوم 27/11/2026: مسح التسويق — كان اليوم في فترة حسابات مقفلة.',
        ],
        'S8 كلّ مركون بيض بجملته: التسويق، وإضافة التسويق (eggs_out_add لا eggs_out)، والرصيد السابق يوم التسكين، ومسح التسويق',
      );
      await click(byAction('reject-handled')[1]);
      await click(byAction('reject-refused')[2]);
      t.same(
        named(calls, 'decide_flock_reject'),
        [[parked.rejects[1].id, 'handled', 1], [parked.rejects[2].id, 'refused', 2]],
        'S8 «أُدخلت» و«تجاهل» لمركون البيض بنسخته كما عُرض',
      );
    });

    {
      // X9 المركون عند الخادم ونسخته في رفّ هذا الجهاز شيءٌ واحد (parkedOnce/sameParked): الجهاز يركن بجواب الكاتب الحقيقيّ (parked بسببه)، والورقة
      // تقرأ المركون بمحلّلها الحقيقيّ بلا client_ref، فيُعدّ كلّ مركون بيض مرّة بمفاتيح عمليته؛ وإضافةٌ بعدد تسويقٍ مركون في يومه ليست هو.
      const db = await m.openOutbox('eggs-outbox-x9');
      const ali = owner('u-eg-x9');
      const RF = RL.flock.id;
      const queued = [
        ['set_flock_eggs_out', '2026-11-15', { eggs_out: 650 }, 1],
        ['add_flock_eggs_out', '2026-11-24', { eggs_out_add: 2000 }, null],
        ['set_flock_eggs_opening', RL.flock.placed_on, { eggs_opening: 2000 }, 4],
        ['set_flock_eggs_out', '2026-11-27', { eggs_out: null }, 2],
        ['add_flock_eggs_out', '2026-11-15', { eggs_out_add: 650 }, null],
      ];
      for (const [fn, day, payload, baseVersion] of queued) await m.saveRound(db, ali, { fn, flockId: RF, day, payload, baseVersion });
      await m.flush(db, ali, {
        currentUserId: async () => 'u-eg-x9',
        lookup: async () => null,
        send: async (op) => (op.fn === 'set_flock_eggs_opening' ? m.eggsOpeningAnswer(clone(REAL.set_flock_eggs_opening_parked)) : m.eggsOutAnswer(clone(REAL.set_flock_eggs_out_parked), op.fn)),
      });
      const review = await m.reviewEntries(db, ali);
      db.close();
      const server = clone(RL);
      const reject = (n, on, payload) => ({ id: `0042ec00-0000-4000-8000-00000000090${n}`, on, reason: 'period_locked', created_at: '2026-12-02T09:00:00+03:00', payload, version: 1 });
      server.rejects = [
        reject(1, '2026-11-15', { eggs_out: 650 }),
        reject(2, '2026-11-24', { eggs_out_add: 2000 }),
        reject(3, RL.flock.placed_on, { eggs_opening: 2000 }),
        reject(4, '2026-11-27', { eggs_out: null }),
      ];
      const paired = m.parkedOnce(m.parseHallSheet(server).rejects, review);
      const shape = (entry) => [entry.op.fn, entry.op.day, entry.op.payload, entry.reason, entry.hint];
      t.same(
        [paired.rejects.map((pair) => pair.copies.map(shape)), paired.deviceOnly.map(shape)],
        [
          [
            [['set_flock_eggs_out', '2026-11-15', { eggs_out: 650 }, 'parked', 'period_locked']],
            [['add_flock_eggs_out', '2026-11-24', { eggs_out_add: 2000 }, 'parked', 'period_locked']],
            [['set_flock_eggs_opening', RL.flock.placed_on, { eggs_opening: 2000 }, 'parked', 'period_locked']],
            [['set_flock_eggs_out', '2026-11-27', { eggs_out: null }, 'parked', 'period_locked']],
          ],
          [['add_flock_eggs_out', '2026-11-15', { eggs_out_add: 650 }, 'parked', 'period_locked']],
        ],
        'X9 كلّ مركون بيض عند الخادم ونسخته على الجهاز (من جواب الكاتب الحقيقيّ) يُعدّان مرّة: التسويق ومسحه بـeggs_out، والإضافة بـeggs_out_add، والرصيد السابق بـeggs_opening يوم التسكين؛ وإضافة 650 يوم تسويقٍ مركون بـ650 تبقى على الجهاز وحدها',
      );
    }

    // ── M: تقرير الشهر ─────────────────────────────────────────────────────────────────────────────────────────────────────
    await step('M تقرير الشهر', async () => {
      fresh(setup());
      await mount(`/halls/month/${TF}?month=2026-12`);
      const read = () => [
        textOf('month-title'),
        bodyRows(tableBy('خلاصة الشهر')).map(cells),
        bodyRows(tableBy('البيض')).map(cells),
        byAction('sheet-month').map((n) => [n.textContent, n.getAttribute('aria-selected')]),
      ];
      t.same(
        read(),
        [
          `تقرير شهر ${ISO('2026-12')} — قاعة 5 — حقل البيض`,
          [['العدد أوّل الشهر', '4,991'], ['العدد آخر الشهر', '4,985'], ['الهلاكات', '6'], ['نسبة الهلاكات (من العدد أوّل الشهر)', '0.12%'], ['العلف المرسل (كغم)', '0'], ['الغاز (قناني)', '1'], ['الكاز (لتر)', '40']],
          [['رصيد أوّل الشهر', '0', '2'], ['الإنتاج', '25', '4و10 بيضات'], ['المكسور', '0', '0و10 بيضات'], ['التسويق', '10', '0'], ['رصيد آخر الشهر', '15', '6']],
          [[`شهر ${ISO('2026-12')}`, 'true'], [`شهر ${ISO('2026-11')}`, 'false']],
        ],
        'M تقرير الشهر من months: العدد أوّله وآخره، والهلاكات ونسبتها من العدد أوّل الشهر، والعلف والغاز والكاز، والبيض بالكارتون والطبقة',
      );
      t.same([textOf('month-image'), textOf('month-print')], ['أرسل صورة', 'اطبع / PDF'], 'M «أرسل صورة» و«اطبع / PDF»');
      // أيّام الشهر تاريخان كلٌّ في عزله (Num لا ينكسر) والجملة تلتفّ بينهما: تاريخان في عزلٍ واحد كانا يُقصّان في الهاتف (390: «12/2026 – 05/12/2026»).
      const period = all().find((n) => n.getAttribute('data-info') === 'period') ?? null;
      const periodValue = period ? descendants(period).find((n) => n.localName === 'dd') ?? null : null;
      t.same(
        [periodValue?.textContent ?? null, periodValue ? descendants(periodValue).filter((n) => n.localName === 'bdi').map((n) => n.textContent) : null],
        [`من ${m.fmtDay('2026-12-01')} إلى ${m.fmtDay('2026-12-05')}`, [m.fmtDay('2026-12-01'), m.fmtDay('2026-12-05')]],
        'M «الأيام» من التاريخ الأوّل إلى الآخر، كلّ تاريخ وحده',
      );
      await click(byAction('sheet-month').find((n) => n.getAttribute('data-month') === '2026-11'));
      t.same(
        [globalThis.__eg.location, read()[0], read()[2]],
        [`/halls/month/${TF}?month=2026-11`, `تقرير شهر ${ISO('2026-11')} — قاعة 5 — حقل البيض`, [['رصيد أوّل الشهر', '0', '0'], ['الإنتاج', '16', '10'], ['المكسور', '0', '0'], ['التسويق', '16', '8'], ['رصيد آخر الشهر', '0', '2']]],
        'M ورقة شهر آخر تغيّر الرابط (?month=) والتقرير',
      );
      const month = m.parseHallSheet(clone(OWNER)).months[0];
      t.same(
        [m.monthMortality(month), m.monthMortality({ ...month, liveStart: 0 }), m.monthEggRows({ ...month, eggsTotal: null }), m.monthEggRows(month).map((row) => row.eggs)],
        [114n, null, null, [480, 45960, 0, 36360, 10080]],
        'M نسبة هلاكات شهر المالك 157 ÷ 13,712 = 1.14٪ (بالتقريب الواحد)، وبلا طيور أوّله لا نسبة، واللحم بلا جدول بيض',
      );
    });

    await step('M السالب', async () => {
      const negative = clone(TWO);
      negative.months[1].eggs_balance_end = -540;
      fresh(setup({ hall_sheet: () => clone(negative) }));
      await mount(`/halls/month/${TF}?month=2026-12`);
      t.same(
        [bodyRows(tableBy('البيض')).at(-1) ? cells(bodyRows(tableBy('البيض')).at(-1)) : null, textOf('month-negative')],
        [['رصيد آخر الشهر', '-1', '-6'], 'رصيد آخر الشهر سالب: راجع الرصيد السابق أو التسويق في ورقة القاعة.'],
        'M رصيد آخر الشهر السالب بإشارته وجملته',
      );
    });

    await step('X6 تقرير الشهر الحقيقي', async () => {
      fresh(realSetup());
      await mount(`/halls/month/${RL.flock.id}?month=2026-11`);
      const read = () => [textOf('month-title'), bodyRows(tableBy('خلاصة الشهر')).map(cells), bodyRows(tableBy('البيض')).map(cells), tabsOf(), textOf('month-negative')];
      t.same(
        read(),
        [
          `تقرير شهر ${ISO('2026-11')} — قاعة البيض 1 — حقل البيض`,
          [['العدد أوّل الشهر', '1,000'], ['العدد آخر الشهر', '996'], ['الهلاكات', '4'], ['نسبة الهلاكات (من العدد أوّل الشهر)', '0.40%'], ['العلف المرسل (كغم)', '200.5'], ['الغاز (قناني)', '2'], ['الكاز (لتر)', '40']],
          [['رصيد أوّل الشهر', '6', '8'], ['الإنتاج', '6', '3'], ['المكسور', '0', '1و3 بيضات'], ['التسويق', '3', '9'], ['رصيد آخر الشهر', '9', '0و27 بيضة']],
          [[`شهر ${ISO('2026-12')}`, 'false'], [`شهر ${ISO('2026-11')}`, 'true']],
          null,
        ],
        'X6 تقرير نوفمبر من months الحقيقية: العدد أوّله (المسكَّن) وآخره، والهلاكات 4 من 1,000، والعلف والغاز والكاز، والبيض من الرصيد السابق (2,400) إلى رصيد آخره (3,267)',
      );
      await tabTo('2026-12');
      t.same(
        [globalThis.__eg.location, read().slice(1, 3)],
        [
          `/halls/month/${RL.flock.id}?month=2026-12`,
          [
            [['العدد أوّل الشهر', '996'], ['العدد آخر الشهر', '995'], ['الهلاكات', '1'], ['نسبة الهلاكات (من العدد أوّل الشهر)', '0.10%'], ['العلف المرسل (كغم)', '0'], ['الغاز (قناني)', '0'], ['الكاز (لتر)', '0']],
            [['رصيد أوّل الشهر', '9', '0و27 بيضة'], ['الإنتاج', '6', '9و5 بيضات'], ['المكسور', '0', '0و9 بيضات'], ['التسويق', '4', '2'], ['رصيد آخر الشهر', '11', '7و23 بيضة']],
          ],
        ],
        'X6 تقرير ديسمبر: رصيد أوّله رصيد آخر نوفمبر، ونسبة الهلاكات 1 ÷ 996',
      );
      await unmount();
      fresh(realSetup());
      await mount(`/halls/month/${RN.flock.id}`);
      t.same(
        [bodyRows(tableBy('البيض')).map(cells), textOf('month-negative')],
        [
          [['رصيد أوّل الشهر', '0', '-10'], ['الإنتاج', '0', '3و10 بيضات'], ['المكسور', '0', '0'], ['التسويق', '0', '0'], ['رصيد آخر الشهر', '0', '-6وسالب 20 بيضة']],
          'رصيد آخر الشهر سالب: راجع الرصيد السابق أو التسويق في ورقة القاعة.',
        ],
        'X6 تقرير «قاعة البيض 2» (الشهر الحاليّ بلا ?month=): رصيد أوّله وآخره سالبان كما أرسلهما الخادم، وجملته',
      );
    });

    // ── F: جدول الحقل ──────────────────────────────────────────────────────────────────────────────────────────────────────
    await step('F جدول الحقل', async () => {
      const { userId } = fresh(setup());
      // على الجهاز ولم يُرفع: تسويق كارتونين من الجولة للمالك (والرصيد الآن ينقص بهما).
      m.onlineStore.set(false);
      const db = await m.openOutbox();
      await m.saveRound(db, owner(userId), { fn: 'add_flock_eggs_out', flockId: OF, day: TODAY, payload: { eggs_out_add: 720 }, baseVersion: null });
      // وزيارة بيض من الجولة لقاعة 5 لم تُرفع: إنتاج اليوم 900 بيضة (كارتونان و6 طبقات)، والرصيد الآن يزيد بها.
      const visit = { visitId: 'v-eg-farm', recordedAt: '2026-12-05T06:40:00.000Z', dead: null, culled: null, feed_kg: null, eggs_total: 900, eggs_cracked: null, eggs_broken: null, note: null, void: false };
      await m.saveRound(db, owner(userId), { fn: 'save_flock_visit', flockId: TF, day: TODAY, payload: visit, baseVersion: null });
      await mount('/layers');
      const table = all().find((n) => n.localName === 'table' && headers(n).includes('نسبة الإنتاج')) ?? null;
      // الرأس سطر واحد (الرأس بسطرين في ورقة القاعة وحدها، حزمة القاعات): عمودان لكلٍّ والوحدة في رأسه كـ«العلف (كغم)».
      t.same(
        [headers(table), table ? descendants(table).filter((n) => n.localName === 'thead').map((n) => n.getAttribute('data-grouped')) : null],
        [
          ['القاعة', 'جولة اليوم', 'العمر (يوم)', 'الحيّ', 'نافق اليوم', 'الهلاكات', 'النفوق', 'إنتاج اليوم (كارتون)', 'إنتاج اليوم (طبقة)', 'نسبة الإنتاج', 'الرصيد الآن (كارتون)', 'الرصيد الآن (طبقة)', 'العلف (كغم)', 'الإجراءات'],
          [null],
        ],
        'F رأس البيّاض: «إنتاج اليوم» و«الرصيد الآن» بالكارتون والطبقة عمودين لكلٍّ، و«نسبة الإنتاج» بينهما، برأس سطر واحد',
      );
      const rowOf = (label) => bodyRows(table).find((tr) => cells(tr)[0] === label) ?? null;
      // الخانات بترتيب الأعمدة: … النفوق (6) | إنتاج اليوم كارتون (7) طبقة (8) | نسبة الإنتاج (9) | الرصيد الآن كارتون (10) طبقة (11) | العلف (12).
      t.same(
        [cells(rowOf('قاعة 2')).slice(7, 12), cells(rowOf('قاعة 5')).slice(7, 12), cells(rowOf('قاعة 6')).slice(7, 12)],
        [
          ['25', '2', '66.68%', '26', '0'],
          ['2', '6', '—', '18', '0'],
          ['—', '—', '—', '—', '—'],
        ],
        'F إنتاج اليوم 9,060 = 25 كارتوناً وطبقتان، والرصيد الآن 10,080 ناقص تسويق كارتونين على الجهاز = 26 كارتوناً؛ وقاعة 5 بزيارة على الجهاز (900 بيضة = كارتونان و6 طبقات) ورصيدها 5,580 + 900 = 18 كارتوناً؛ والفارغة «—»',
      );
    });

    await step('X7 جدول الحقل من ملخّص الفوج الحقيقي', async () => {
      fresh(realSetup());
      await mount('/layers');
      const table = all().find((n) => n.localName === 'table' && headers(n).includes('نسبة الإنتاج')) ?? null;
      const row = bodyRows(table).find((tr) => cells(tr)[0] === 'قاعة البيض 1') ?? null;
      t.same(
        cells(row).slice(7, 12),
        ['2', '2و25 بيضة', '80.90%', '11', '7و23 بيضة'],
        'X7 «قاعة البيض 1» من flock_summary الحقيقيّ: إنتاج اليوم 805 = كارتونان وطبقتان و25 بيضة، ونسبة الإنتاج 80.90%، والرصيد الآن 4,193 = 11 كارتوناً و7 طبقات و23 بيضة',
      );
    });

    // ── R: الجولة ──────────────────────────────────────────────────────────────────────────────────────────────────────────
    let clock = new RealDate(2026, 11, 5, 9, 0).getTime();
    class FixedDate extends RealDate {
      constructor(...args) {
        if (args.length) super(...args);
        else super(clock);
      }
      static now() {
        clock += 1;
        return clock;
      }
    }
    const card = (flockId) => all().find((n) => n.getAttribute('data-flock') === flockId) ?? null;
    const inCard = (flockId, suffix) => (card(flockId) ? descendants(card(flockId)).find((n) => n.id.endsWith(suffix)) ?? null : null);
    const soFarIn = (flockId, field) => (card(flockId) ? descendants(card(flockId)).find((n) => n.getAttribute('data-action') === 'round-so-far' && n.getAttribute('data-field') === field)?.textContent ?? null : null);
    const balanceIn = (flockId) => (card(flockId) ? byAction('round-eggs-balance', card(flockId))[0]?.textContent ?? null : null);
    {
      // الرصيد الآن (eggsBalanceNow): رصيد القراءة وفوقه ما على الجهاز؛ وقراءةٌ من يوم سابق (نسخة الجهاز بلا اتصال) يُضاف إليها ما أُضيف يوم الجولة وحده.
      const db = await m.openOutbox('eggs-outbox-r0');
      const ali = owner('u-eg-r0');
      const visit = { visitId: 'v-eg-r0', recordedAt: '2026-12-05T06:40:00.000Z', dead: null, culled: null, feed_kg: null, eggs_total: 900, eggs_cracked: null, eggs_broken: null, note: null, void: false };
      await m.saveRound(db, ali, { fn: 'add_flock_eggs_out', flockId: OF, day: TODAY, payload: { eggs_out_add: 720 }, baseVersion: null });
      await m.saveRound(db, ali, { fn: 'save_flock_visit', flockId: OF, day: TODAY, payload: visit, baseVersion: null });
      const later = await m.pendingOps(db, ali);
      await m.saveRound(db, ali, { fn: 'set_flock_eggs_out', flockId: OF, day: '2026-12-03', payload: { eggs_out: 3600 }, baseVersion: null });
      const withOther = await m.pendingOps(db, ali);
      db.close();
      const stale = clone(FIX.overview);
      stale.today = '2026-12-04';
      stale.sites[0].halls[0].flock.today = { ...stale.sites[0].halls[0].flock.today, on_date: '2026-12-04', eggs_total: 9300, version: 2 };
      const staleFlock = m.parseOverview(stale).sites[0].halls[0].flock;
      const sameDay = m.parseOverview(clone(FIX.overview)).sites[0].halls[0].flock;
      t.same(
        [m.eggsBalanceNow(staleFlock, '2026-12-04', TODAY, later), m.eggsBalanceNow(staleFlock, '2026-12-04', TODAY, withOther), m.eggsBalanceNow(sameDay, TODAY, TODAY, later)],
        [{ eggs: 10260, other: false }, { eggs: 10260, other: true }, { eggs: 10260, other: false }],
        'R0 الرصيد الآن: 10,080 + زيارة 900 − تسويق 720 على الجهاز، من قراءة اليوم أو من قراءة أمس (ما أُضيف اليوم وحده)؛ وتسويقٌ ليوم آخر لا يُعرف فرقه هنا فيُقال (other)',
      );
    }

    await step('R الجولة', async () => {
      globalThis.Date = FixedDate;
      const { sent } = fresh(setup());
      await mount('/layers/round');
      t.same(
        [soFarIn(OF, 'prod'), soFarIn(OF, 'out'), balanceIn(OF), balanceIn(TF)],
        ['اليوم حتى الآن: 25 كارتوناً وطبقتان', 'اليوم حتى الآن: —', 'الرصيد الآن: 28 كارتوناً', 'الرصيد الآن: 15 كارتوناً و6 طبقات'],
        'R «اليوم حتى الآن» للإنتاج والتسويق، والرصيد الآن بالكارتون والطبقة',
      );
      // التسويق للعرض في الجولة (0044): لا خانتا كارتون وطبقة، وتلميحه يقول من أين يُكتب؛ والحفظ بلا شيء مكتوب لا يُرسل شيئاً (كانت 810 بيضة add_flock_eggs_out).
      t.same(
        [Boolean(inCard(OF, '-outCartons')), Boolean(inCard(OF, '-outTrays')), card(OF) ? byAction('round-out-hint', card(OF)).map((n) => n.textContent) : null],
        [false, false, ['من «الحسابات»']],
        'R التسويق للعرض (0044): لا خانة كارتون ولا طبقة له في الجولة، وتلميحه «من «الحسابات»»',
      );
      fire(byAction('round-save')[0] ?? body(), 'click');
      await settle(150);
      t.same(ops(sent), [], 'R ولا add_flock_eggs_out من الجولة (0044)');
    });

    await step('R الرصيد السالب', async () => {
      globalThis.Date = FixedDate;
      const overview = clone(FIX.overview);
      overview.sites[0].halls[1].flock.eggs_balance = -540;
      fresh(setup({ loadOverviewJson: () => clone(overview) }));
      await mount('/layers/round');
      t.same(
        [balanceIn(TF)?.startsWith('الرصيد الآن: سالب كارتون واحد و6 طبقات'), byAction('round-eggs-negative', card(TF) ?? body()).length],
        [true, 1],
        `R الرصيد السالب جملةٌ تقول ما يُراجَع (${balanceIn(TF)})`,
      );
    });

    await step('R رفّ المراجعة', async () => {
      // تصحيح تسويقٍ من الورقة ردّه الخادم stale_eggs_out: يصل رفّ الجولة باسمه، والجملة تسمّيه، والقيمتان بالكارتون والطبقة، وطريقه صفحة القاعة.
      // والعملية على الجهاز ترتفع بفتح الجولة (الرافع الواحد)، فيقول ملخّص الرفع إنّها تحتاج مراجعة.
      globalThis.Date = FixedDate;
      const { userId, sent } = fresh(setup(), { send: async () => ({ kind: 'stale_eggs_out', server: { on: '2026-12-03', eggs: 1830, version: 3 } }) });
      const db = await m.openOutbox();
      await m.saveRound(db, owner(userId), { fn: 'set_flock_eggs_out', flockId: OF, day: '2026-12-03', payload: { eggs_out: 3600 }, baseVersion: 2 });
      db.close();
      await mount('/layers/round');
      await settle(120);
      const shelf = all().find((n) => n.getAttribute('data-review') !== null) ?? null;
      const lines = shelf ? descendants(shelf).filter((n) => n.localName === 'p').map((n) => n.textContent) : [];
      const notice = all().find((n) => n.localName === 'p' && n.textContent.startsWith('تحتاج مراجعة في'))?.textContent ?? null;
      t.same(
        [
          ops(sent),
          notice?.includes(m.fmtDay('2026-12-03')) ?? null,
          lines[0]?.endsWith('— تسويق اليوم') ?? null,
          lines[1] ?? null,
          shelf ? byAction('review-eggs', shelf).map((n) => n.textContent) : null,
          shelf ? byAction('review-sheet-fix', shelf).map((n) => n.getAttribute('href')) : null,
        ],
        [
          [['set_flock_eggs_out', '2026-12-03', { eggs_out: 3600 }, 2]],
          true,
          true,
          'تغيّر «تسويق اليوم» من جهاز آخر قبل أن يصل تعديلك، فلم يُكتب فوقه.',
          ['10 كراتين', '5 كراتين وطبقة واحدة'],
          [`/layers/hall/${OWNER.flock.hall_id}`],
        ],
        `R رفّ المراجعة: الرفع يقول «تحتاج مراجعة» (${notice})، و«تسويق اليوم» بجملته، وجولتك 3,600 بيضة والمحفوظ 1,830 بالكارتون والطبقة، وطريق التصحيح صفحة القاعة (${JSON.stringify(lines)})`,
      );
    });

    await step('X8 الجولة من ملخّص الفوج الحقيقي', async () => {
      // يوم الجهاز = يوم الخادم في العيّنة (2026-12-03)، فـ«اليوم حتى الآن» من today الحقيقيّ و«الرصيد الآن» من eggs_balance الحقيقيّ.
      clock = new RealDate(2026, 11, 3, 9, 0).getTime();
      globalThis.Date = FixedDate;
      const RF = REAL.flock_summary_layer.id;
      const { sent } = fresh(realSetup());
      await mount('/layers/round');
      t.same(
        [soFarIn(RF, 'prod'), soFarIn(RF, 'out'), balanceIn(RF)],
        ['اليوم حتى الآن: كارتونان وطبقتان و25 بيضة', 'اليوم حتى الآن: كارتون واحد و4 طبقات و20 بيضة', 'الرصيد الآن: 11 كارتوناً و7 طبقات و23 بيضة'],
        'X8 الجولة: إنتاج اليوم 805 = كارتونان وطبقتان و25 بيضة، وتسويقه 500 = كارتون و4 طبقات و20 بيضة، والرصيد الآن 4,193 = 11 كارتوناً و7 طبقات و23 بيضة',
      );
      t.same(
        [Boolean(inCard(RF, '-outCartons')), Boolean(inCard(RF, '-outTrays')), card(RF) ? byAction('round-out-hint', card(RF)).map((n) => n.textContent) : null],
        [false, false, ['من «الحسابات»']],
        'X8 التسويق في الجولة للعرض (0044) بقيمته الحقيقية: لا خانة له، وتلميحه «من «الحسابات»»',
      );
      fire(byAction('round-save')[0] ?? body(), 'click');
      await settle(150);
      t.same(ops(sent), [], 'X8 ولا add_flock_eggs_out من الجولة (كان كارتون = 360 بيضة)');
    });

    // ── V: مراجعة 0042 على الشاشات الحقيقية ─────────────────────────────────────────────────────────────────────────────────
    /** القراءة الأولى للورقة، وكلّ قراءة بعدها في الطريق لا تصل (شبكة بطيئة): الورقة المعروضة قديمة وما حُفظ فوقها. */
    const slowRereads = (sheet) => {
      let reads = 0;
      return () => (reads++ === 0 ? clone(sheet) : new Promise(() => {}));
    };
    /** خانة يوم بورقتها السفلية: ما تقوله عن المسجّل، ثمّ الأرقام و«تم». */
    const writeCell = async (table, on, action, title, digits) => {
      await tap(cellIn(table, on, action));
      const dialog = dialogTitled(title);
      const current = textOf('cell-current', dialog ?? body());
      for (const digit of digits) await click(key(dialog, digit), 5);
      await click(byAction('cell-done', dialog ?? body())[0], 120);
      return current;
    };

    await step('V1 تصحيح التسويق بعد إضافة الجولة في الطابور (F1)', async () => {
      // منذ 0044 لا تكتب الورقة ولا الجولة التسويق؛ وما في طابور الجهاز من قبل (الورقة 10 كراتين، ثمّ الجولة كارتونين، ثمّ الورقة تصحّح إلى 5 بعد أن رأت
      // الكارتونين) يُعرض ويرتفع كما كان: الخانة 5 لا 7، والخادم 1,800 (كانت 2,520). وخانة التسويق لا تُكتب: لمستها تقول من أين يُكتب.
      const { userId } = fresh(setup());
      const db = await m.openOutbox();
      const stamp = owner(userId);
      const out = (eggs, seen) => ({ fn: 'set_flock_eggs_out', flockId: OF, day: TODAY, payload: { eggs_out: eggs }, baseVersion: null, ...(seen ? { seen } : {}) });
      await m.saveRound(db, stamp, out(3600));
      const added = await m.saveRound(db, stamp, { fn: 'add_flock_eggs_out', flockId: OF, day: TODAY, payload: { eggs_out_add: 720 }, baseVersion: null });
      await m.saveRound(db, stamp, out(1800, [added.id]));
      m.onlineStore.set(false);
      await mount(`/layers/hall/${OWNER.flock.hall_id}`);
      await pencil();
      const shown = cells(rowOn(ownerTable(), TODAY)).slice(9, 11);
      await tap(cellIn(ownerTable(), TODAY, 'cell-out-cartons'));
      const said = [anyDialog(), textOf('grid-message')];
      const { pending } = await queueOf(userId);
      const server = rowModel();
      await m.flush(db, stamp, modelTransport(userId, server));
      t.same(
        [shown, said, pending.map((op) => [op.fn, op.payload, op.baseVersion]), pending.at(-1)?.seen ?? null, server.value(false, OF, TODAY)],
        [
          ['5بانتظار الرفع', '0بانتظار الرفع'],
          [false, OUT_HINT],
          [
            ['set_flock_eggs_out', { eggs_out: 3600 }, null],
            ['add_flock_eggs_out', { eggs_out_add: 720 }, null],
            ['set_flock_eggs_out', { eggs_out: 1800 }, null],
          ],
          [added.id],
          1800,
        ],
        'V1 F1: تصحيح التسويق إلى 5 كراتين بعد كارتوني الجولة (في الطابور من قبل 0044) عملية بعد الإضافة، والخانة 5 لا 7، ويحمل الإضافة التي رآها، والخادم 1,800؛ والخانة لا تُكتب (من «الحسابات»)',
      );
    });

    await step('V2 إضافة مجهولة النتيجة ثمّ تصحيح الورقة (F2)', async () => {
      // قنينتا الجولة أُرسلتا وانقطع الجواب (unknown): الورقة لا تعرضهما، فتصحيحٌ إلى 5 قناني لم يرهما؛ وحين يعود الاتصال تُحفظان بإعادتهما ويُردّ التصحيح
      // stale_gas إلى الرفّ (كان يُرفع إلى نسختهما فيمحوهما: 5 بلا مراجعة). وكارتونا تسويقٍ في الطابور من قبل 0044 كذلك لا يُعرضان، لكنّ التسويق لا يُصحَّح من
      // الورقة منذ 0044 (لمسته تقول من أين يُكتب): يُحفظان بإعادتهما (720) ولا شيء إلى الرفّ (كان تصحيح 10 كراتين يُردّ stale_eggs_out). كلٌّ بطابوره: الإرسال
      // بترتيب صارم لليوم، فلا تصير إضافة ثانية مجهولة النتيجة خلف الأولى.
      const run = async (gas) => {
        const { userId } = fresh(setup());
        const db = await m.openOutbox();
        const stamp = owner(userId);
        await m.saveRound(db, stamp, gas ? { fn: 'add_flock_gas', flockId: OF, day: TODAY, payload: { add: 2 }, baseVersion: null } : { fn: 'add_flock_eggs_out', flockId: OF, day: TODAY, payload: { eggs_out_add: 720 }, baseVersion: null });
        await m.flush(db, stamp, {
          currentUserId: async () => userId,
          lookup: async () => null,
          send: async () => {
            throw new Error('network');
          },
        });
        const states = (await m.pendingOps(db, stamp)).map((op) => [op.fn, op.state]);
        m.onlineStore.set(false);
        await mount(`/layers/hall/${OWNER.flock.hall_id}`);
        await pencil();
        const tapOut = async () => {
          await tap(cellIn(ownerTable(), TODAY, 'cell-out-cartons'));
          return [anyDialog(), textOf('grid-message')];
        };
        const said = gas ? await writeCell(ownerTable(), TODAY, 'cell-gas', `الغاز — يوم ${m.fmtDay(TODAY)}`, ['5']) : await tapOut();
        await unmount();
        m.onlineStore.set(true);
        const server = rowModel();
        await m.flush(db, stamp, modelTransport(userId, server));
        const review = (await m.reviewEntries(db, stamp)).map((entry) => [entry.reason, entry.op.fn, entry.op.payload]);
        return [states, said, server.value(gas, OF, TODAY), review];
      };
      t.same(
        [await run(false), await run(true)],
        [
          [[['add_flock_eggs_out', 'unknown']], [false, OUT_HINT], 720, []],
          [[['add_flock_gas', 'unknown']], 'لم يُسجَّل شيء لهذا اليوم بعد.', 2, [['stale_gas', 'set_flock_gas', { cylinders: 5 }]]],
        ],
        'V2 F2: الإضافة المجهولة لا تُعرض، فتصحيح الغاز بعدها لم يرها: تُحفظ بإعادتها (قنينتان) والتصحيح إلى رفّ المراجعة بقيمة الخادم، لا يمحوها؛ والتسويق لا يُصحَّح من الورقة (0044): إضافته المجهولة تُحفظ بإعادتها (720) ولا شيء إلى الرفّ',
      );
    });

    const realTable = () => tableBy(`قاعة البيّاض (البيض 1) شهر ${ISO('2026-12')}`);
    /** العيّنة الحقيقية والحيّ أوّل 01/12 فيها 5,000: الإنتاج لا يزيد على الحيّ (996)، فتتّسع كراتينه لحالات F3 بعد أن صار التسويق للعرض (0044). */
    const roomy = () => {
      const sheet = clone(RL);
      sheet.days.find((day) => day.on === '2026-12-01').live_start = 5000;
      return sheet;
    };
    await step('V3 التراجع يعيد البيض كلّه (F3)', async () => {
      // منذ 0044 التسويق للعرض، فـF3 على الإنتاج: إنتاج 01/12 في العيّنة الحقيقية 820 = كارتونان و3 طبقات و10 بيضات (نسخة 1). كتابة 4 كراتين تُبقي الطبقات
      // وما لا يكمل طبقة (1,540 لا 1,530)، و«تراجع» يعيد البيض كلّه (820 لا 810)؛ و15 طبقة تُحمل كارتوناً (1,180 = 3 و3 و10) و«تراجع» يعيد 820 لا جزءه.
      let version = 1;
      const { sent } = fresh(realSetup({ hall_sheet: slowRereads(roomy()) }), {
        send: async () => {
          version += 1;
          return { kind: 'saved', version };
        },
      });
      await mount(`/layers/hall/${RL.flock.hall_id}`);
      await pencil();
      await mouseDown(cellIn(realTable(), '2026-12-01', 'cell-prod-cartons'));
      await press('4');
      await press('Enter', {}, 160);
      await press('z', { ctrl: true }, 160);
      const undone = textOf('grid-message');
      await mouseDown(cellIn(realTable(), '2026-12-01', 'cell-prod-trays'));
      await press('1');
      await typeIn('15');
      await press('Enter', {}, 160);
      const carried = cells(rowOn(realTable(), '2026-12-01')).slice(7, 9);
      await press('z', { ctrl: true }, 160);
      t.same(
        [ops(sent), undone, carried, cells(rowOn(realTable(), '2026-12-01')).slice(7, 9)],
        [
          [
            ['save_flock_day', '2026-12-01', { eggs_total: 1540 }, 1],
            ['save_flock_day', '2026-12-01', { eggs_total: 820 }, 2],
            ['save_flock_day', '2026-12-01', { eggs_total: 1180 }, 3],
            ['save_flock_day', '2026-12-01', { eggs_total: 820 }, 4],
          ],
          `أُعيدت القيمة السابقة: الإنتاج (كارتون) يوم ${m.fmtDay('2026-12-01')}.`,
          ['3', '3و10 بيضات'],
          ['2', '3و10 بيضات'],
        ],
        'V3 F3 (على الإنتاج منذ 0044): الكراتين تُكتب والطبقات وما لا يكمل طبقة كما هي (1,540)، و«تراجع» يعيد البيض كلّه كما كان (820)، والطبقات المحمولة كارتوناً (1,180 = 3 و3 و10) يعيدها التراجع 820',
      );
    });

    await step('V4 الصفر يُبقي ما لا يكمل طبقة، والمسح يشيله (F3)', async () => {
      // إنتاج 03/12 في العيّنة 805 = كارتونان وطبقتان و25 بيضة: «0» في خانة الطبقات يُبقي الكراتين والـ25 (745)، والمسح (Delete) يشيل ما في الخانة كلّه
      // معها (720)، كما يقول تأكيده. وإنتاج 02/12 في هذه النسخة 815 (كارتونان و3 طبقات و5 بيضات) لمسح نطاقٍ على الإنتاج بعد أن صار التسويق للعرض (0044).
      const sheet = clone(RL);
      sheet.days.find((day) => day.on === '2026-12-02').eggs_total = 815;
      let version = 1;
      const { sent } = fresh(realSetup({ hall_sheet: slowRereads(sheet) }), {
        send: async () => {
          version += 1;
          return { kind: 'saved', version };
        },
      });
      await mount(`/layers/hall/${RL.flock.hall_id}`);
      await pencil();
      await mouseDown(cellIn(realTable(), '2026-12-03', 'cell-prod-trays'));
      await press('0');
      await press('Enter', {}, 160);
      await mouseDown(cellIn(realTable(), '2026-12-03', 'cell-prod-trays'));
      await press('Delete', {}, 60);
      const confirm = textOf('grid-clear-text');
      await click(byAction('grid-clear-go')[0] ?? null, 160);
      // والمحرّر يُفرَّغ (Backspace ثمّ Enter) في إنتاج 01/12 (820 = كارتونان و3 طبقات و10 بيضات).
      await mouseDown(cellIn(realTable(), '2026-12-01', 'cell-prod-trays'));
      await press('Backspace', {}, 20);
      await press('Enter', {}, 60);
      const emptied = textOf('grid-clear-text');
      await click(byAction('grid-clear-go')[0] ?? null, 160);
      // ونطاق تسويق 02/12 و03/12 لا يُمسح (للعرض، 0044؛ كانا 1,000 ← 720 و500 ← 360)؛ ونطاق إنتاجهما يُمسح: 815 ← 720 (والـ5 مع الطبقات)، و03/12 بلا
      // طبقات بعد مسحها «بلا تغيير».
      await mouseDown(cellIn(realTable(), '2026-12-02', 'cell-out-trays'));
      await press('ArrowDown', { shift: true }, 20);
      await press('Delete', {}, 60);
      const outRange = [byAction('grid-batch').length, textOf('grid-message')];
      await mouseDown(cellIn(realTable(), '2026-12-02', 'cell-prod-trays'));
      await press('ArrowDown', { shift: true }, 20);
      await press('Delete', {}, 60);
      const range = byAction('grid-batch-status').map((n) => n.getAttribute('data-status'));
      await click(byAction('grid-batch-go')[0] ?? null, 200);
      t.same(
        [ops(sent), confirm, emptied, outRange, range],
        [
          [
            ['save_flock_day', '2026-12-03', { eggs_total: 745 }, 1],
            ['save_flock_day', '2026-12-03', { eggs_total: 720 }, 2],
            ['save_flock_day', '2026-12-01', { eggs_total: 720 }, 1],
            ['save_flock_day', '2026-12-02', { eggs_total: 720 }, 1],
          ],
          `يصير الإنتاج (طبقة) يوم ${m.fmtDay('2026-12-03')} صفراً بدل 0 و25 بيضة.`,
          `يصير الإنتاج (طبقة) يوم ${m.fmtDay('2026-12-01')} صفراً بدل 3 و10 بيضات.`,
          [0, 'لا شيء يُمسح في المحدّد.'],
          ['ok', 'same'],
        ],
        'V4 F3: «0» طبقات يُبقي ما لا يكمل طبقة (745)، والمسح بعده يشيله مع الطبقات (720) بعد تأكيد يسمّيه؛ وكذلك المحرّر المفرَّغ (820 ← 720) ومسح نطاق الإنتاج (815 ← 720، و03/12 بلا تغيير)؛ ونطاق التسويق لا يُمسح (0044)',
      );
    });

    await step('V5 مكسور زيارة محفوظة قبل أن تصل القراءة (C3)', async () => {
      // زيارة من الجولة بإنتاج 360 ومكسور 90 تُرفع في الخلفية، والقراءة بعدها لا تصل: الرصيد من صفّ اليوم بعد الزيارة كلّه (10,080 + 360 − 90 = 10,350 =
      // 28 كارتوناً و9 طبقات؛ كان المكسور من القراءة القديمة فيزيد 90: 29 كارتوناً)، وفحص الإنتاج يعدّ المكسور المحفوظ.
      const visit = { visitId: 'v-eg-c3', recordedAt: '2026-12-05T06:40:00.000Z', dead: null, culled: null, feed_kg: null, eggs_total: 360, eggs_cracked: null, eggs_broken: 90, note: null, void: false };
      const after = { on_date: TODAY, version: 2, dead_entered: false, dead_parts: null, dead: 32, culled: 0, feed_kg: null, temp_min: null, temp_max: null, eggs_total: 9420, eggs_cracked: null, eggs_broken: 90, note: null };
      const { userId, sent } = fresh(setup({ hall_sheet: slowRereads(OWNER) }), {
        send: async (op) => (op.fn === 'save_flock_visit' ? { kind: 'saved', version: 1, visit: null, day: clone(after) } : { kind: 'saved', version: 3 }),
      });
      await m.saveRound(await m.openOutbox(), owner(userId), { fn: 'save_flock_visit', flockId: OF, day: TODAY, payload: visit, baseVersion: null });
      m.onlineStore.set(false);
      await mount(`/layers/hall/${OWNER.flock.hall_id}`);
      m.onlineStore.set(true);
      await m.uploadRounds(owner(userId), async () => ({ currentUserId: async () => userId, send: (op) => globalThis.__eg.send(op), lookup: async () => null }));
      await settle(120);
      const row = cells(rowOn(ownerTable(), TODAY));
      await pencil();
      await tap(cellIn(ownerTable(), TODAY, 'cell-prod-cartons'));
      const dialog = dialogTitled(`الإنتاج (كارتون) — يوم ${m.fmtDay(TODAY)}`);
      const current = textOf('cell-current', dialog ?? body());
      await click(key(dialog, '0'), 5);
      await click(byAction('cell-done', dialog ?? body())[0], 120);
      const alert = dialog ? (descendants(dialog).find((n) => n.getAttribute('role') === 'alert')?.textContent ?? null) : null;
      t.same(
        [row.slice(7, 9), row.slice(11, 13), current, alert, sent.map((op) => op.fn)],
        [['26', '2'], ['28', '9'], 'المسجّل الآن: 26 كارتوناً وطبقتان', 'الإنتاج أقلّ من المكسور المسجّل لهذا اليوم (90 بيضة).', ['save_flock_visit']],
        'V5 C3: الزيارة المحفوظة بمكسورها: الرصيد 28 كارتوناً و9 طبقات (لا 29)، والإنتاج طبقتان (60) أقلّ من المكسور 90 لا يُكتب',
      );
    });

    await step('V6 ما رآه التصحيح من الشاشة لا من الطابور (F2)', async () => {
      // قنينتا الجولة على الجهاز قبل فتح الورقة («2 بانتظار الرفع»)، وكارتونا تسويقٍ في الطابور بعد قراءة الورقة (من نافذة بتطبيق قبل 0044؛ لا يُعرضان: الورقة
      // تقرأ الطابور بعد كتابتها أو رفعٍ). تصحيح الغاز إلى 5 رأى القنينتين فيُرفع إلى نسختهما (الخادم 5)؛ والتسويق لا يُصحَّح من الورقة منذ 0044 (لمسته تقول من
      // أين يُكتب)، فالكارتونان يُحفظان (720) ولا شيء إلى الرفّ. كان ما رآه يُؤخذ من الطابور لحظة الكتابة.
      const { userId } = fresh(setup());
      const db = await m.openOutbox();
      const stamp = owner(userId);
      const gasAdded = await m.saveRound(db, stamp, { fn: 'add_flock_gas', flockId: OF, day: TODAY, payload: { add: 2 }, baseVersion: null });
      m.onlineStore.set(false);
      await mount(`/layers/hall/${OWNER.flock.hall_id}`);
      await pencil();
      await m.saveRound(db, stamp, { fn: 'add_flock_eggs_out', flockId: OF, day: TODAY, payload: { eggs_out_add: 720 }, baseVersion: null });
      await tap(cellIn(ownerTable(), TODAY, 'cell-out-cartons'));
      const out = [anyDialog(), textOf('grid-message')];
      const gas = await writeCell(ownerTable(), TODAY, 'cell-gas', `الغاز — يوم ${m.fmtDay(TODAY)}`, ['5']);
      await unmount();
      m.onlineStore.set(true);
      const queued = (await m.pendingOps(db, stamp)).map((op) => [op.fn, op.payload, op.seen ?? []]);
      const server = rowModel();
      await m.flush(db, stamp, modelTransport(userId, server));
      const review = (await m.reviewEntries(db, stamp)).map((entry) => [entry.reason, entry.op.fn, entry.op.payload]);
      t.same(
        [out, gas, queued, server.value(false, OF, TODAY), server.value(true, OF, TODAY), review],
        [
          [false, OUT_HINT],
          'المسجّل الآن: 2',
          [
            ['add_flock_gas', { add: 2 }, []],
            ['add_flock_eggs_out', { eggs_out_add: 720 }, []],
            ['set_flock_gas', { cylinders: 5 }, [gasAdded.id]],
          ],
          720,
          5,
          [],
        ],
        'V6 F2: التصحيح يحمل ما عرضته خانته: القنينتان المعروضتان يرفعهما تصحيح الغاز (5)؛ والتسويق لا يُصحَّح من الورقة (0044): الكارتونان في الطابور يُحفظان (720) ولا شيء إلى الرفّ',
      );
    });

    await step('V7 التراجع لحظة الحفظ (F3)', async () => {
      // بلا اتصال: 15 طبقة في إنتاج 01/12 (820 ← 1,180؛ والتسويق للعرض منذ 0044)، و«تراجع» قبل أن يُقرأ الطابور بعد الحفظ (الخانة بما حُفظ للتوّ): يعيد 820
      // لا «تغيّرت من جهاز آخر». الخانة تعرض ما تحمله الطبقات المحمولة كارتوناً (3) لا المكتوب (15)، والتراجع يُفحص عليه.
      const { userId } = fresh(realSetup({ hall_sheet: slowRereads(roomy()) }));
      m.onlineStore.set(false);
      await mount(`/layers/hall/${RL.flock.hall_id}`);
      await pencil();
      await mouseDown(cellIn(realTable(), '2026-12-01', 'cell-prod-trays'));
      await press('1');
      await typeIn('15');
      await press('Enter', {}, 0);
      for (let i = 0; i < 400 && byAction('grid-undo')[0]?.getAttribute('disabled') !== null; i += 1) await settle(1);
      const during = cells(rowOn(realTable(), '2026-12-01')).slice(7, 9);
      await press('z', { ctrl: true }, 0);
      const said = textOf('grid-message');
      await settle(160);
      const { pending } = await queueOf(userId);
      t.same(
        [during, said, pending.map((op) => [op.fn, op.payload, op.baseVersion]), cells(rowOn(realTable(), '2026-12-01')).slice(7, 9)],
        [
          ['2', '3'],
          `أُعيدت القيمة السابقة: الإنتاج (طبقة) يوم ${m.fmtDay('2026-12-01')}.`,
          [['save_flock_day', { eggs_total: 820 }, 1]],
          ['2بانتظار الرفع', '3و10 بيضاتبانتظار الرفع'],
        ],
        'V7 F3 (على الإنتاج منذ 0044): الخانة لحظة الحفظ بطبقاتها بعد الحمل (3 لا 15)، و«تراجع» فيها يعيد البيض كلّه (820) لا «تغيّرت من جهاز آخر»',
      );
    });

    await step('V8 لصق الكراتين والطبقات معاً ثمّ التراجع (F3)', async () => {
      // «3 ⇥ 5» في إنتاج 01/12 (820 = كارتونان و3 طبقات و10 بيضات؛ والتسويق للعرض منذ 0044): عملية واحدة بـ3 كراتين و5 طبقات و10 بيضات (1,240)، و«تراجع»
      // يعيد البيض كلّه قبل اللصق (820)، لا ما بين الخانتين (1,180 بعد الكراتين وحدها).
      let version = 1;
      const { sent } = fresh(realSetup({ hall_sheet: slowRereads(roomy()) }), {
        send: async () => {
          version += 1;
          return { kind: 'saved', version };
        },
      });
      await mount(`/layers/hall/${RL.flock.hall_id}`);
      await pencil();
      await mouseDown(cellIn(realTable(), '2026-12-01', 'cell-prod-cartons'));
      await press('v', { ctrl: true });
      fire(globalThis.document.activeElement ?? body(), 'paste', { clipboardData: { getData: (type) => (type === 'text/plain' ? '3\t5' : '') } });
      await settle(30);
      await click(byAction('grid-batch-go')[0] ?? null, 200);
      const pasted = cells(rowOn(realTable(), '2026-12-01')).slice(7, 9);
      await press('z', { ctrl: true }, 160);
      const undone = [textOf('grid-message'), cells(rowOn(realTable(), '2026-12-01')).slice(7, 9)];
      await click(byAction('grid-redo')[0] ?? null, 160);
      t.same(
        [ops(sent), pasted, undone, textOf('grid-message'), cells(rowOn(realTable(), '2026-12-01')).slice(7, 9)],
        [
          [
            ['save_flock_day', '2026-12-01', { eggs_total: 1240 }, 1],
            ['save_flock_day', '2026-12-01', { eggs_total: 820 }, 2],
            ['save_flock_day', '2026-12-01', { eggs_total: 1240 }, 3],
          ],
          ['3', '5و10 بيضات'],
          ['أُعيدت القيمة السابقة: خانات: 2.', ['2', '3و10 بيضات']],
          'أُعيد التعديل: خانات: 2.',
          ['3', '5و10 بيضات'],
        ],
        'V8 F3 (على الإنتاج منذ 0044): لصق الخانتين عملية واحدة (1,240 بما لا يكمل طبقة)، و«تراجع» يعيد البيض كلّه قبل اللصق (820) أيّاً كان ترتيب الخانتين، و«إعادة» تعيده كلّه بعده (1,240)',
      );
    });

    await step('V9 حدود ما لا يكمل طبقة، ومسح الكراتين (F3)', async () => {
      // إنتاج 02/12 في هذه النسخة قرب حدّ البيض (27,777 كارتوناً و25 بيضة = 9,999,745؛ والتسويق للعرض منذ 0044): 9 طبقات تُبقي الـ25 فتتجاوز 10,000,000
      // (10,000,015) فتُرفض في الخانة لا في الخادم. ومكسور 03/12 بين ما بعد المسح وما قبله (730؛ الإنتاج 805 = كارتونان وطبقتان و25 بيضة، والمسح 720): المحرّر
      // المفرَّغ يُرفض في الخانة بما يكتبه الحفظ. ومسح كراتين إنتاج 01/12 يُبقي الطبقات وما لا يكمل طبقة (820 ← 100)؛ ومسح خانة التسويق يقول من أين يُكتب.
      const sheet = clone(RL);
      sheet.days.find((day) => day.on === '2026-12-02').eggs_total = 9999745;
      sheet.days.find((day) => day.on === '2026-12-03').eggs_broken = 730;
      let version = 1;
      const { sent } = fresh(realSetup({ hall_sheet: slowRereads(sheet) }), {
        send: async () => {
          version += 1;
          return { kind: 'saved', version };
        },
      });
      await mount(`/layers/hall/${RL.flock.hall_id}`);
      await pencil();
      await mouseDown(cellIn(realTable(), '2026-12-02', 'cell-prod-trays'));
      await press('9');
      await press('Enter', {}, 60);
      const max = textOf('grid-error');
      await press('Escape');
      await mouseDown(cellIn(realTable(), '2026-12-03', 'cell-prod-trays'));
      await press('Backspace', {}, 20);
      await press('Enter', {}, 60);
      const below = [textOf('grid-error'), textOf('grid-clear-text')];
      await press('Escape');
      await mouseDown(cellIn(realTable(), '2026-12-03', 'cell-out-cartons'));
      await press('Delete', {}, 60);
      const outClear = [textOf('grid-clear-text'), textOf('grid-message')];
      await mouseDown(cellIn(realTable(), '2026-12-01', 'cell-prod-cartons'));
      await press('Delete', {}, 60);
      const confirm = textOf('grid-clear-text');
      await click(byAction('grid-clear-go')[0] ?? null, 160);
      t.same(
        [max, below, outClear, confirm, ops(sent), cells(rowOn(realTable(), '2026-12-01')).slice(7, 9)],
        [
          'البيض حتى 10,000,000 بيضة.',
          ['الإنتاج أقلّ من المكسور المسجّل لهذا اليوم (730 بيضة).', null],
          [null, OUT_HINT],
          `يصير الإنتاج (كارتون) يوم ${m.fmtDay('2026-12-01')} صفراً بدل 2.`,
          [['save_flock_day', '2026-12-01', { eggs_total: 100 }, 1]],
          ['0', '3و10 بيضات'],
        ],
        'V9 F3 (على الإنتاج منذ 0044): ما لا يكمل طبقة لا يتجاوز به البيض 10,000,000، والمحرّر المفرَّغ يُفحص بما يكتبه المسح (720 أقلّ من المكسور 730)، ومسح الكراتين يُبقي الطبقات والـ10 (100)؛ ومسح التسويق لا يُكتب (من «الحسابات»)',
      );
    });
  } finally {
    globalThis.Date = RealDate;
    if (savedRect) Object.defineProperty(Element.prototype, 'getBoundingClientRect', savedRect);
    else delete Element.prototype.getBoundingClientRect;
    if (savedClient) Object.defineProperty(Element.prototype, 'clientHeight', savedClient);
    else delete Element.prototype.clientHeight;
    delete Element.prototype.scrollTop;
    delete globalThis.__eg;
    restore();
  }
}
