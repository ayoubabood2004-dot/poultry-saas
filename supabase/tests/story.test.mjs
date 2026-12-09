// «التقرير المكتوب» (ق في المرحلة ٢؛ كلمة المالك «ملف تقرير يسولف كل شيء» وجوابه «تقرير واحد لليوم أو الشهر») على القاعدة الحقيقية: الصفحة تقرأ بقرّاء
// الخادم القائمين ومعهم story_counts (عدد الشراء والإنتاج، 0043)، فهذا الفحص يشغّل قارئ الصفحة الحقيقيّ (src/pages/reports/story/load.ts محزوماً بـesbuild مع repo
// ومحلّلاته والمختار facts.ts والبنّاء domain/story) على core يحوّل كلّ نداء إلى دالّة القاعدة بأسماء معاملاتها كما يرسلها PostgREST (درس 2026-11-02:
// جواب القاعدة الحقيقيّ يمرّ بمحلّلات الشاشات الحقيقية، لا بنسخة ولا بجواب مكتوب باليد).
// البذرة تشرين الثاني 2026 حتى يوم الخادم المثبَّت (20 ت2): فوجا لحم في «حقل ألف» (1,000 في «قاعة 1» يوم 3، و2,000 في «قاعة 2» يوم 10) بجولة كلّ يوم إلّا
// «قاعة 2» يوم 18، ووزن عيّنة وغاز وصرف علف؛ وفوج بيّاض (3,000 بعمر 140 يوم 1) بجولة وبيض كلّ يوم وكاز وتسويق ورصيد سابق؛ وشراءان (نقداً وبالدين)، وبيعتان
// (بالدين ثمّ نقداً) وقبض، وصندوقان (رصيد بداية في تشرين الأوّل وآخر في الشهر، وتحويل بينهما)، وحدّ قلّة للذرة، والملح لم يدخل المخزن قطّ (ولا يُقال
// نافداً، 0043) والذرة لم تدخل قبل 5 ت2، ومعمل المنشأة بخلطة مفعَّلة لم يُنتج بها («لم يُنتج المعمل»، 0043؛ وجواب المالك 2026-12-09: الجملة لمن أنتج أو عنده
// خلطة).
// الفحوص: (١) ثلاث مدد بجملها كلّها مكتوبةً باليد من البذرة: يومٌ مضى (18 ت2)، والشهر الجاري (يتبع يوم الخادم)، وشهرٌ مضى بلا فوج ولا حركة (ت1)؛
// (٢) تقاطعٌ بين قارئين مستقلّين للحقيقة نفسها (درس 2026-12-03): هلاكات القاعات من الأوراق (hall_sheet) = النافق والمستبعد من «منذ أن بدأنا»
// (halls_history) لكلّ نوع، وحركة الصناديق بلا التحويل والبداية = نقد خلاصة الشهر (month_summary.cash)، والفواتير ومبالغها = جدول المبيعات نفسه،
// ورصيد الصناديق = مجموع حركاتها حتى آخر المدّة؛ (٣) كلّ نداء بمعاملاته كما يرسلها الخادم ولا قراءة تعذّرت؛ (٤) بعد العيّنات: دورة تُغلق يوم الخادم
// فتُعدّ في «منذ أن بدأنا» ولا تُعدّ قاعتها في جملة الحيّ (مراجعة ق S2).
// منشأة هذا الملفّ وحدها: المعرّفات a5170000 والهواتف 96477051700. وعيّنات القاعدة الحقيقية للفحوص الأخرى: STORY_SAMPLES_OUT=1 يكتب
// scripts/tests/fixtures/story-0043.json (النداءات بأجوبتها والجمل المتوقَّعة)، تقرؤه scripts/tests/story.test وstory-screens.test.
import { build } from 'esbuild';
import { writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { call, makeOrg, uid } from './ledger-kit.mjs';
import { postedOpening } from './stock-kit.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const FIXTURE = path.join(ROOT, 'scripts', 'tests', 'fixtures', 'story-0043.json');
const TODAY = '2026-11-20';
const nov = (d) => `2026-11-${String(d).padStart(2, '0')}`;
const id = (n) => `a5170000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const phone = (n) => `96477051700${String(n).padStart(2, '0')}`;

const ERRORS = JSON.stringify(path.join(ROOT, 'src', 'lib', 'errors.ts'));
const CORE = `import { RejectedError, ZeroRowsError } from ${ERRORS};
export const call = (fn, args) => globalThis.__storyDb.call(fn, args);
export const send = async () => { throw new Error('story: no direct table access'); };
export const classifyPostgrest = (error) => new RejectedError(error.code ?? 'x', error.hint ?? null);
export const explained = async (error) => error;
export const updatedRows = () => { throw new ZeroRowsError(); };
export const written = async () => { throw new Error('story: no direct writes'); };
export const withStatus = (value) => value;
export const authed = async () => ({ userId: null, db: null });
export const unknownConstraint = () => '';`;
const STUBS = {
  session: 'export const useSession = () => ({ status: "loading" }); export const sessionStore = { get: () => ({ status: "loading" }) };',
  Toast: 'export const toast = () => {}; export function Toaster() { return null; }',
};

/** قارئ الصفحة الحقيقيّ والمختار والبنّاء، على core يحوّل كلّ نداء إلى globalThis.__storyDb. */
async function storyBundle() {
  const result = await build({
    stdin: {
      contents: [
        "export { loadStory } from './src/pages/reports/story/load.ts';",
        "export { buildStory } from './src/domain/story.ts';",
        "export { eggsPhrase } from './src/pages/farm/eggsText.tsx';",
        "export { parseHallSheet } from './src/lib/repo/hallSheet.ts';",
        "export { parseMonthSummary } from './src/lib/repo/money.ts';",
      ].join('\n'),
      resolveDir: ROOT,
      loader: 'tsx',
    },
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
        name: 'story-db',
        setup(b) {
          b.onResolve({ filter: /\/lib\/session$|\/Toast$/ }, (args) => ({ path: args.path.split('/').at(-1), namespace: 'story-stub' }));
          b.onLoad({ filter: /.*/, namespace: 'story-stub' }, (args) => ({ contents: STUBS[args.path], resolveDir: ROOT, loader: 'js' }));
          b.onResolve({ filter: /^\.\/core$/ }, (args) => (args.importer.replace(/\\/g, '/').includes('src/lib/repo/') ? { path: 'core', namespace: 'story-core' } : undefined));
          b.onLoad({ filter: /.*/, namespace: 'story-core' }, () => ({ contents: CORE, resolveDir: ROOT, loader: 'js' }));
        },
      },
    ],
  });
  return import(`data:text/javascript;base64,${Buffer.from(result.outputFiles[0].text).toString('base64')}`);
}

export default async function (t, db) {
  await db.setToday(TODAY, () => scenario(t, db));
}

async function scenario(t, db) {
  const m = await storyBundle();
  const G = await makeOrg(db, { name: 'مزرعة الحكاية', id, phone, roles: [['owner', 'owner']] });
  const { users: U, divisions: D, books: BK, org } = G;
  const one = async (sql, params) => {
    const result = await call(db, U.owner, sql, params);
    if (!result.ok) throw new Error(`${sql}: ${result.code} ${result.hint}`);
    return result.value;
  };
  const saved = async (label, sql, params) => {
    const v = await one(sql, params);
    if (v?.status !== undefined && v.status !== 'saved') throw new Error(`${label}: ${JSON.stringify(v)}`);
    return v;
  };
  const at = (on, fn) => db.setToday(on, fn);
  const section = async (name, fn) => {
    try {
      await fn();
    } catch (error) {
      t.ok(false, `${name}: رمى ${error.stack ?? error.message}`);
    }
  };
  const W = Object.fromEntries((await db.admin('select kind, id from public.warehouses where org_id = $1', [org])).rows.map((r) => [r.kind, r.id]));

  // ── البذرة ─────────────────────────────────────────────────────────────────────────────────────────────────────────
  const site = (division, name) => one("insert into public.sites (division_id, name, kind) values ($1, $2, 'farm') returning id", [D[division], name]);
  const S = { a: await site('broiler', 'حقل ألف'), l: await site('layer', 'حقل البيض') };
  const hall = (siteId, name) => one('insert into public.halls (site_id, name) values ($1, $2) returning id', [siteId, name]);
  const H = { a1: await hall(S.a, 'قاعة 1'), a2: await hall(S.a, 'قاعة 2'), l1: await hall(S.l, 'قاعة البيّاض') };
  const item = (name, kind) => one("insert into public.items (name, kind, base_unit) values ($1, $2, 'kg') returning id", [name, kind]);
  const I = { feed: await item('علف بادئ', 'feed'), corn: await item('ذرة', 'raw'), salt: await item('ملح', 'raw') };
  const party = (name, customer, supplier) => one('insert into public.parties (name, is_customer, is_supplier) values ($1, $2, $3) returning id', [name, customer, supplier]);
  const P = { supplier: await party('مورّد الحبوب', false, true), customer: await party('زبون الذرة', true, false) };
  const box = (name, kind) => one('insert into public.cash_accounts (name, kind) values ($1, $2) returning id', [name, kind]);
  const B = { cash: await box('الصندوق', 'cash'), bank: await box('المصرف', 'bank') };

  // تشرين الأوّل: رصيد بداية العلف (10,000 كغم) والصندوق (1,000,000 دينار)، ولا شيء غيرهما.
  await postedOpening(db, U.owner, W.feed, '2026-10-20', [{ item: I.feed, qty: 10000, value: '5000000.00' }]);
  await at('2026-10-25', () => one('select public.record_cash_opening($1, $2, 1000000, $3, $4)', [uid(), B.cash, '2026-10-25', uid()]));
  // خلطة مفعَّلة بلا إنتاج: المعمل مستعمَل فيقول التقرير «لم يُنتج المعمل» (جواب المالك 2026-12-09 «لمن أنتج أو عنده خلطة»).
  await one("select public.create_recipe($1, $2, 'علف بادئ', $3, null, $4::jsonb, '[]'::jsonb, true) as v", [id(901), id(902), I.feed, JSON.stringify([{ item_id: I.corn }])]);

  const F = {};
  const place = async (hallId, on, count, age = 0) => (await one('select public.open_flock($1, $2, $3, $4, null, $5) as v', [hallId, on, count, age, uid()])).flock_id;
  const round = (flock, on, dead, culled, eggs = null) =>
    saved(`جولة ${on}`, 'select public.save_flock_day($1, $2, $3, $4, null, null, null, null, $5, $6, $7, null, null, $8, false) as v', [
      flock, on, dead, culled, eggs?.[0] ?? null, eggs === null ? null : 0, eggs?.[1] ?? null, uid(),
    ]);
  const issue = (flock, itemId, qty, on) => one('select public.record_flock_issue($1, $2, $3, $4, $5, $6, $7, $8) as v', [uid(), uid(), uid(), flock, itemId, qty, on, W.feed]);
  // تشرين الثاني يوماً بيوم (يوم الخادم يومُ الكتابة).
  for (let d = 1; d <= 20; d += 1) {
    const on = nov(d);
    await at(on, async () => {
      if (d === 1) {
        F.fl = await place(H.l1, on, 3000, 140);
        await saved('رصيد البيض السابق', 'select public.set_flock_eggs_opening($1, $2, null, $3, false) as v', [F.fl, 1000, uid()]);
        await issue(F.fl, I.feed, '1000', on);
      }
      if (d === 2) await one('select public.record_cash_opening($1, $2, 300000, $3, $4)', [uid(), B.bank, on, uid()]);
      if (d === 3) {
        F.f1 = await place(H.a1, on, 1000);
        await issue(F.f1, I.feed, '500', on);
      }
      if (d === 5) await one("select public.record_purchase($1, $2, $3, $4, $5, $6, 2000, 250, null, 'cash', $7, $8)", [uid(), uid(), uid(), I.corn, P.supplier, on, B.cash, W.raw]);
      if (d === 10) {
        F.f2 = await place(H.a2, on, 2000);
        await issue(F.f2, I.feed, '800', on);
        await one("select public.record_purchase($1, $2, $3, $4, $5, $6, 1000, 400, null, 'credit', null, $7)", [uid(), uid(), uid(), I.feed, P.supplier, on, W.feed]);
        await saved('تسويق 10 ت2', 'select public.set_flock_eggs_out($1, $2, 360, null, $3, false) as v', [F.fl, on, uid()]);
      }
      if (d === 12) await one("select public.record_sale($1, $2, $3, $4, $5, 200, 1000, $6, 'credit', null, $7)", [uid(), uid(), uid(), P.customer, I.corn, on, W.raw]);
      if (d === 15) {
        await one('select public.transfer_cash($1, $2, $3, 200000, $4, null, $5)', [uid(), B.cash, B.bank, on, uid()]);
        await saved('غاز 15 ت2', 'select public.add_flock_gas($1, $2, 1, $3, false) as v', [F.f2, on, uid()]);
      }
      if (d === 18) {
        await issue(F.f1, I.feed, '300', on);
        await saved('غاز 18 ت2', 'select public.add_flock_gas($1, $2, 2, $3, false) as v', [F.f1, on, uid()]);
        await saved('كاز 18 ت2', 'select public.set_flock_kerosene($1, $2, 20, null, $3, false) as v', [F.fl, on, uid()]);
        await saved('تسويق 18 ت2', 'select public.set_flock_eggs_out($1, $2, 720, null, $3, false) as v', [F.fl, on, uid()]);
        await saved('وزن 18 ت2', 'select public.record_flock_weight($1, $2, 50, $3, $4) as v', [F.f1, on, '1250.5', uid()]);
        await one("select public.record_sale($1, $2, $3, $4, $5, 100, 1000, $6, 'cash', $7, $8)", [uid(), uid(), uid(), P.customer, I.corn, on, B.cash, W.raw]);
        await one('select public.record_party_payment($1, $2, $3, 50000, $4, $5, $6)', [uid(), P.customer, BK.feed_mill, B.cash, on, uid()]);
      }
      // الجولات: البيّاض كلّ يوم (2,550 بيضة و3 مكسورة، ونفق اثنان يوم 18)، و«قاعة 1» كلّ يوم من 3 (نافق واحد، ويوم 18 ثلاثة ومستبعد)، و«قاعة 2» كلّ يوم
      // من 10 إلّا 18 (نافقان).
      await round(F.fl, on, d === 18 ? 2 : 0, 0, [2550, 3]);
      if (d >= 3) await round(F.f1, on, d === 18 ? 3 : 1, d === 18 ? 1 : 0);
      if (d >= 10 && d !== 18) await round(F.f2, on, 2, 0);
    });
  }
  await one('select public.set_item_low($1, 2000, 0) as v', [I.corn]);

  // ── القراءة بقارئ الصفحة الحقيقيّ ─────────────────────────────────────────────────────────────────────────────────────
  let calls = [];
  globalThis.__storyDb = {
    async call(fn, args) {
      const named = args ?? {};
      const names = Object.keys(named);
      const sql = `select public.${fn}(${names.map((name, i) => `${name} => $${i + 1}`).join(', ')}) as v`;
      const result = await call(db, U.owner, sql, names.map((name) => (named[name] !== null && typeof named[name] === 'object' ? JSON.stringify(named[name]) : named[name])), { commit: false });
      const entry = { fn, args: JSON.parse(JSON.stringify(args ?? null)) };
      if (!result.ok) {
        calls.push({ ...entry, error: { code: result.code, hint: result.hint } });
        throw Object.assign(new Error(`${fn}: ${result.code}`), { code: result.code, hint: result.hint });
      }
      calls.push({ ...entry, value: JSON.parse(JSON.stringify(result.value)) });
      return result.value;
    },
  };
  const samples = [];
  const run = async (name, query) => {
    calls = [];
    const result = await m.loadStory(query);
    return { name, query, result, calls };
  };
  const sentencesOf = (result) => m.buildStory(result.facts, m.eggsPhrase).sections.map((s) => [s.key, s.sentences]);
  const DAY = await run('يومٌ مضى (18 ت2)', { mode: 'day', anchor: nov(18) });
  const MONTH = await run('الشهر الجاري يتبع يوم الخادم (ت2 حتى 20)', { mode: 'month', anchor: null });
  const PAST = await run('شهرٌ مضى بلا فوج ولا حركة (ت1)', { mode: 'month', anchor: '2026-10-01' });

  const expected = {
    day: [
      [
        'broiler',
        [
          'كان في القاعات في آخر اليوم 2,965 طيراً في قاعتين.',
          'وهلك 4 طيور (نفق 3 واستُبعد 1) في قاعة 1.',
          'وبقيت قاعة واحدة من قاعتين بلا جولة في هذا اليوم، فهلاكاتها غير معدودة.',
          'وصافي العلف المرسل إلى القاعات 300 كغم.',
          'وسُجّل من الغاز قنينتان.',
          'ووُزنت عيّنة في قاعة 1: متوسّط وزن الطير 1,250.5 غم.',
        ],
      ],
      [
        'layer',
        [
          'كان في القاعات في آخر اليوم 2,998 طيراً في قاعة واحدة.',
          'ونفق طائران في قاعة البيّاض.',
          'ولم يُرسَل إلى القاعات علف.',
          'وسُجّل من الكاز 20 لتراً.',
          'وإنتاج البيض 7 كراتين وطبقة واحدة، بنسبة إنتاج 85.00٪، والمكسور منه 3 بيضات.',
          'وسُوِّق كارتونان.',
          'ورصيد البيض في آخر اليوم في قاعة البيّاض: 127 كارتوناً وطبقة واحدة و16 بيضة.',
        ],
      ],
      [
        'store',
        ['لم تُسجَّل مشتريات في هذا اليوم.', 'ولم يُنتج المعمل في هذا اليوم.', 'والقليلة (عند حدّ قلّتها أو تحته): ذرة (1.700 طن).'],
      ],
      ['sales', ['سُجّلت فاتورة بيع واحدة بمبلغ 100,000 دينار، قُبض كلّه عند البيع.', 'وأكثر ما بيع: ذرة (100 كغم، 100,000 دينار).']],
      [
        'money',
        [
          'دخل الصناديق 150,000 دينار ولم يخرج منها شيء، عدا التحويل بينها وأرصدة البداية.',
          'وأرصدة الصناديق في آخر اليوم: الصندوق (450,000 دينار) والمصرف (500,000 دينار)، ومجموعها 950,000 دينار.',
          'ولنا عند الناس في آخر اليوم 150,000 دينار، وعلينا لهم 400,000 دينار.',
        ],
      ],
    ],
    month: [
      [
        'broiler',
        [
          'بدأت في هذا الشهر دورتان، وسُكّن فيه 3,000 طير.',
          'وهلك 41 طيراً (نفق 40 واستُبعد 1) في قاعتين، أكثرهما قاعة 1 (21 طيراً).',
          'وبقيت جولة واحدة من 29 جولة منتظرة في أيّام هذا الشهر بلا تسجيل، فهلاكاتها غير معدودة.',
          'وصافي العلف المرسل إلى القاعات 1.600 طن.',
          'وسُجّل من الغاز 3 قناني.',
          'وفي 20/11/2026 كان في القاعات 2,959 طيراً.',
        ],
      ],
      [
        'layer',
        [
          'بدأت في هذا الشهر دورة واحدة، وسُكّن فيه 3,000 طير.',
          'ونفق طائران في قاعة البيّاض.',
          'وصافي العلف المرسل إلى القاعات 1.000 طن.',
          'وسُجّل من الكاز 20 لتراً.',
          'وإنتاج البيض 141 كارتوناً و8 طبقات، بنسبة إنتاج 85.01٪، والمكسور منه طبقتان.',
          'وسُوِّق 3 كراتين.',
          'ورصيد البيض اليوم في قاعة البيّاض: 141 كارتوناً و3 طبقات و10 بيضات.',
          'وفي 20/11/2026 كان في القاعات 2,998 طيراً.',
        ],
      ],
      [
        'store',
        [
          'اشترينا مرّتين بسعر مكتوب.',
          'ومبلغ المشتريات في حسابات هذا الشهر 900,000 دينار: 500,000 دينار نقداً و400,000 دينار بالدين.',
          'ولم يُنتج المعمل في هذا الشهر.',
          'وسُجّلت 4 عمليات صرف من المخزن إلى القاعات.',
          'والقليلة (عند حدّ قلّتها أو تحته): ذرة (1.700 طن).',
        ],
      ],
      [
        'sales',
        [
          'سُجّلت فاتورتا بيع بمبلغ 300,000 دينار: قُبض منه عند البيع 100,000 دينار، و200,000 دينار بالدين.',
          'والباقي منهما على الزبائن الآن 150,000 دينار.',
          'وأكثر ما بيع: ذرة (300 كغم، 300,000 دينار).',
        ],
      ],
      [
        'money',
        [
          'دخل الصناديق 150,000 دينار وخرج منها 500,000 دينار، عدا التحويل بينها وأرصدة البداية.',
          'وحُوِّل من «الصندوق» إلى «المصرف» 200,000 دينار.',
          'وأرصدة الصناديق اليوم: الصندوق (450,000 دينار) والمصرف (500,000 دينار)، ومجموعها 950,000 دينار.',
          'ولنا عند الناس اليوم 150,000 دينار، وعلينا لهم 400,000 دينار.',
        ],
      ],
    ],
    past: [
      ['halls', ['لم تكن في القاعات طيور في هذا الشهر.']],
      ['store', ['لم تُسجَّل مشتريات في هذا الشهر.', 'ولم يُنتج المعمل في هذا الشهر.', 'ولم تكن في آخر الشهر مادّة نافدة أو قليلة.']],
      ['sales', ['لم تُسجَّل مبيعات في هذا الشهر.']],
      [
        'money',
        [
          'لم يدخل الصناديق مال ولم يخرج منها في هذا الشهر، عدا التحويل بينها وأرصدة البداية.',
          'وأرصدة الصناديق في آخر الشهر: الصندوق (1,000,000 دينار) والمصرف (0 دينار)، ومجموعها 1,000,000 دينار.',
          'ولم يكن لنا دين عند أحد ولا علينا لأحد في آخر الشهر.',
        ],
      ],
    ],
  };

  // ── ١) الجمل كلّها مكتوبةً باليد من البذرة ─────────────────────────────────────────────────────────────────────────────
  for (const [sample, key, label] of [
    [DAY, 'day', 'يومٌ مضى (18 ت2): «في آخر اليوم»، والجولة الناقصة بقاعتها، والوزن، والبيض بالكارتون ونسبته ورصيده، ولا شراء ولا إنتاج في اليوم، والملح لم يدخل فلا نافدة'],
    [MONTH, 'month', 'الشهر الجاري: سطر الشهر من الخادم، والجولات الناقصة بالشهر، والشراءان عدداً ومبلغاً و«لم يُنتج المعمل» والصرف، والمبيعات بالباقي الآن، والحركة بلا التحويل والبداية والتحويل بمبلغه، و«اليوم»'],
    [PAST, 'past', 'شهرٌ مضى قبل أيّ فوج: القاعات بجملة، ولا شراء ولا إنتاج، والذرة والملح لم يدخلا بعد فلا نافدة، والصندوق المؤرشف وغير المؤرشف بصفر، ولا دين'],
  ]) {
    await section(sample.name, async () => {
      t.eq(sample.result.kind, 'story', `${sample.name}: تقرير لا «لم يأتِ بعد»`);
      const failed = sample.calls.filter((c) => c.error).map((c) => `${c.fn}: ${c.error.code}`);
      t.same(failed, [], `${sample.name}: لا قراءة تعذّرت`);
      t.same(sentencesOf(sample.result), expected[key], `${label}`);
      samples.push({ name: sample.name, query: sample.query, period: { from: sample.result.facts.from, to: sample.result.facts.to }, calls: sample.calls, expected: expected[key] });
    });
  }
  await section('العنوان والمدّة', async () => {
    t.same(
      [DAY, MONTH, PAST].map((s) => [s.result.facts.mode, s.result.facts.from, s.result.facts.to, s.result.facts.today, s.result.facts.monthLabel, m.buildStory(s.result.facts, m.eggsPhrase).title]),
      [
        ['day', nov(18), nov(18), TODAY, 'تشرين الثاني 2026', 'ما جرى يوم 18/11/2026'],
        ['month', nov(1), TODAY, TODAY, 'تشرين الثاني 2026', 'ما جرى في تشرين الثاني 2026'],
        ['month', '2026-10-01', '2026-10-31', TODAY, 'تشرين الأول 2026', 'ما جرى في تشرين الأول 2026'],
      ],
      'المدّة من يوم الخادم: اليوم نفسه، والشهر الجاري حتى يوم الخادم، والشهر الماضي حتى آخره',
    );
  });

  // ── ٢) تقاطعٌ بين قارئين مستقلّين للحقيقة نفسها ───────────────────────────────────────────────────────────────────────────
  await section('تقاطع القرّاء', async () => {
    const answer = (sample, fn, match = () => true) => sample.calls.find((c) => c.fn === fn && match(c.args))?.value;
    for (const sample of [DAY, MONTH]) {
      const kinds = sample.result.facts.halls.value.kinds;
      t.same(
        kinds.map((k) => [k.kind, k.sheets.value.deadByHall.reduce((sum, row) => sum + row.value, 0)]),
        kinds.map((k) => [k.kind, k.dead + k.culled]),
        `${sample.name}: هلاكات القاعات من أوراقها (hall_sheet) = النافق والمستبعد من «منذ أن بدأنا» (halls_history) لكلّ نوع`,
      );
    }
    const summary = m.parseMonthSummary(answer(MONTH, 'month_summary'));
    t.same(
      [MONTH.result.facts.money.flow.value.inflow, MONTH.result.facts.money.flow.value.outflow],
      [summary.cash.inflow, summary.cash.outflow],
      'حركة الصناديق في الشهر بلا التحويل بينها وأرصدة البداية = نقد خلاصة الشهر (month_summary.cash)',
    );
    for (const sample of [DAY, MONTH, PAST]) {
      const { from, to } = sample.result.facts;
      const sales = (
        await db.admin(
          `select count(*)::int as n, coalesce(sum(coalesce(s.total, (select sum(l.line_total) from public.sales_lines l where l.sale_id = s.id))), 0)::text as v
           from public.sales_invoices s where s.org_id = $1 and s.sold_on between $2 and $3 and s.status = 'posted'`,
          [org, from, to],
        )
      ).rows[0];
      const items = sample.result.facts.sales.value.items;
      t.same([items.count, String(items.money.revenue)], [sales.n, String(BigInt(Math.round(Number(sales.v) * 100)))], `${sample.name}: الفواتير ومبلغها = جدول المبيعات للمدّة`);
      const boxes = (await db.admin('select a.name, coalesce(sum(m.amount), 0)::text as v from public.cash_accounts a left join public.cash_moves m on m.account_id = a.id and m.on_date <= $2 where a.org_id = $1 group by a.name order by a.name', [org, to])).rows;
      const shown = sample.result.facts.money.boxes.value.boxes;
      t.same(
        [...shown].map((b) => [b.name, String(b.closing)]).sort(),
        boxes.map((b) => [b.name, String(BigInt(Math.round(Number(b.v) * 100)))]).sort(),
        `${sample.name}: رصيد كلّ صندوق آخر المدّة = مجموع حركاته حتى آخرها`,
      );
    }
  });

  // ── ٣) كلّ نداء بمعاملاته ─────────────────────────────────────────────────────────────────────────────────────────────
  await section('النداءات', async () => {
    const shape = (sample) => sample.calls.map((c) => `${c.fn}(${Object.keys(c.args ?? {}).join(',')})`).filter((v, i, all) => all.indexOf(v) === i).sort();
    t.same(
      shape(MONTH),
      [
        'day_balance_sections(p_on)',
        'flock_cycles()',
        'flocks_overview()',
        'hall_sheet(p_flock)',
        'halls_history(p_month)',
        'money_moves(p_from,p_to,p_account,p_class,p_party,p_after,p_limit)',
        'month_summary(p_month)',
        'report_accounts_summary(p_from,p_to)',
        'report_cash_balances(p_from,p_to)',
        'sales_overview(p_from,p_to)',
        'sales_report(p_from,p_to,p_group)',
        'story_counts(p_from,p_to)',
      ],
      'الشهر: قرّاء الخادم القائمون وstory_counts (0043) بأسماء معاملاتهم',
    );
    t.same(
      [DAY, MONTH, PAST].map((s) => [s.calls.filter((c) => c.fn === 'hall_sheet').length, s.calls.some((c) => c.fn === 'month_summary')]),
      [
        [3, false],
        [3, true],
        [0, true],
      ],
      'أوراق كلّ فوج قام في المدّة وحده، وخلاصة الشهر في تقرير الشهر وحده',
    );
  });

  // ── ٤) القاعات الحيّة من الأوراق (مراجعة ق S2) ─────────────────────────────────────────────────────────────────────────
  // دورةٌ أُغلقت اليوم تُعدّ في «منذ أن بدأنا» (flocks) ولا طير فيها آخر يومها (close_flock يكتب فرق العدّ بسالب الحيّ يوم الإغلاق)، فجملة الحيّ تسمّي
  // قاعة واحدة لا قاعتين. يُغلق فوج «قاعة 2» يوم الخادم بعد أخذ العيّنات (فلا تتغيّر) ثمّ يُقرأ تقرير اليوم.
  await section('دورة أُغلقت اليوم', async () => {
    const f = await one('select public.flock_close_form($1) as v', [F.f2]);
    await one('select public.close_flock($1, $2, $3, $4, $5, $6, $7::jsonb, $8, $9::jsonb, $10, $11) as v', [
      uid(), uid(), F.f2, TODAY, f.flock.live, f.sales.birds, JSON.stringify(f.items.map((i) => ({ item_id: i.item_id, qty: i.pool_qty }))), 'لم تُبَع بعد', '[]', null, f.plan,
    ]);
    const NOW = await run('اليوم بعد إغلاق دورة قاعة 2', { mode: 'day', anchor: null });
    const broiler = NOW.result.facts.halls.value.kinds.find((k) => k.kind === 'broiler');
    t.same(
      [broiler?.flocks, broiler?.sheets.value.liveHalls, broiler?.liveEnd],
      [2, 1, 979],
      'S2: الدورتان معدودتان في «منذ أن بدأنا» يوم إغلاق إحداهما، والقاعات الحيّة آخر اليوم من الأوراق واحدة، والحيّ 1,000 − 21',
    );
    t.same(
      sentencesOf(NOW.result).find(([key]) => key === 'broiler')?.[1].slice(0, 1),
      ['في القاعات الآن 979 طيراً في قاعة واحدة.'],
      'S2: «في القاعات الآن» تسمّي القاعة التي فيها طير حيّ وحدها، لا قاعة دورةٍ أُغلقت اليوم',
    );
  });
  delete globalThis.__storyDb;

  if (process.env.STORY_SAMPLES_OUT) {
    writeFileSync(
      FIXTURE,
      `${JSON.stringify(
        {
          _note: `عيّنات القاعدة الحقيقية (supabase/tests/story.test.mjs بـSTORY_SAMPLES_OUT=1، يوم الخادم المثبَّت ${TODAY}): كلّ نداء بمعاملاته وجوابه، والجمل المتوقَّعة مكتوبةً باليد من البذرة؛ تقرؤها scripts/tests/story.test وstory-screens.test.`,
          today: TODAY,
          org: 'مزرعة الحكاية',
          samples,
        },
        null,
        1,
      )}\n`,
    );
    t.ok(true, `عيّنات القاعدة كُتبت في ${path.relative(ROOT, FIXTURE)}`);
  }
}
