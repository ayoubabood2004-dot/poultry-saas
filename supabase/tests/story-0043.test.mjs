// 0043 («التقرير المكتوب»: النافدة مادّةٌ دخلت ثمّ نفدت، وكلّ شراءٍ في مدّة تاريخه وحده، و«لم يُنتج المعمل»؛ أجوبة المالك 2026-12-08، العقد
// docs/plans/0043/contract-0043.md) على القاعدة الحقيقية:
// (١) entered في الرصيد اليوميّ بقاعدة الملغى «يبقى حتى يوم الإلغاء»: مادّة لم تدخل قطّ، وشراء أُلغي في يومه، وشراء أُلغي بعد اليوم، ومادّة دخلت ثمّ بيعت
//     كلّها (النافدة الحقيقية)، ومادّة تدخل بعد يوم الجدول (S10: الذرة في تشرين الأوّل)؛ والعمل: قراءات جدول الحركات في معاملة النداء = جسم 0040 بثابت على
//     ثلاثة آلاف حركة، والعدّ المكرَّر لكلّ صفّ طفرةٌ يمسكها الحدّ؛ وطفرات سطوره (بلا العكوس، وبالرصيد، وبلا حركة = داخلة) يمسكها يومٌ من أيّام البذرة.
// (٢) story_counts: شراء بلا سعر في تشرين الأوّل أُكمل سعره في الثاني يُعدّ في شهره وحده و«من قبل» في التالي، وشراء أُكمل سعره في شهره يبقى في شهره،
//     والملغى لا يُعدّ؛ وبسعر/بلا سعر بحال اليوم؛ ويومٌ فيه إكمال سعر شراء أقدم؛ والمعمل بدفعة ودفعة ملغاة ويوم بلا إنتاج ومنشأة بلا وحدة معمل؛ والقناع
//     لمن لا يرى الكلفة (جسم can_see_cost القديم من rollback_0034)؛ والمدّة الخاطئة؛ ومبلغ الشهر في خلاصته = شراءاته + «من قبل» + تصحيحات شهره.
// (٣) verify_story_counts صفر على البذرة، وطفرةٌ لكلّ فحص فيه يمسكها ولكلّ سطر من القارئ (الملغى، ومدّة القيد، وحال التصحيح بتصحيحٍ ملغى في معاملة ترجع،
//     وأوّل مدّة المعمل، والوزن صفراً)، و«بلا سعر» معكوساً (لا يحرسه الثابت) تمسكه أرقام الشهر. ومرشّحات النطاق (in_scope_book وin_scope_wh
//     وscope_touches_division) طفراتها متكافئة منذ 0034. و«من قبل» يعدّ الشراءات لا التصحيحات (count distinct، مراجعة 0043): شراءٌ صُحّح سعره مرّتين في
//     الشهر التالي في منشأة ثانية يُعدّ مرّة واحدة، وطفرة «بلا distinct» يمسكها الثابت وعدد القارئ.
// (٤) عيّنات القاعدة الحقيقية تمرّ بقارئ الصفحة الحقيقيّ محزوماً (src/pages/reports/story/load.ts بمحلّلاته وfacts.ts وdomain/story) كفحص story، بعد
//     بذرة تكمل الحالات الستّ: صندوقان بتحويل أكثر من حدّ القراءة في ت1، وتحويل أُلغي في اليوم التالي، وبيعٌ ترتيبه بالكمية غير ترتيبه بالمبلغ، وقاعة
//     سُجّل غازها وكازها صفراً؛ والتحويل يُقارن بجدول حركات الصناديق نفسه (قارئ مستقلّ).
// (٦) «لم يُنتج المعمل» للمعمل المستعمَل وحده (جواب المالك 2026-12-09 «لمن أنتج أو عنده خلطة»): الخلطة مؤرشفة والدفعة مرحَّلة مستعمَلٌ، ومعها الدفعة
//     ملغاة لا؛ ومنشأة ثالثة بوحدة المعمل من بذرتها: بلا خلطة لا، وبخلطة مسوّدة لا، وبتفعيلها مستعمَلٌ بلا إنتاج؛ وطفرةٌ لكلّ شقّ من الشرط يمسكها
//     القارئ، والجسم الأوّل (وحدة المعمل وحدها) يمسكه الثابت.
// منشآت هذا الملفّ وحدها: المعرّفات a5430000 والهواتف 96477054300، والثانية (شراءٌ بتصحيحين) a5430a00 و96477054310، والثالثة (معمل لم يُستعمل) a5430b00
// و96477054320.
import { build } from 'esbuild';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { call, makeOrg, uid } from './ledger-kit.mjs';
import { mutant } from './purchase-kit.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const TODAY = '2026-11-20';
const id = (n) => `a5430000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const phone = (n) => `96477054300${String(n).padStart(2, '0')}`;
/** المنشأة الثانية (شراءٌ بتصحيحَي سعر). */
const id2 = (n) => `a5430a00-0000-4000-8000-${String(n).padStart(12, '0')}`;
const phone2 = (n) => `96477054310${String(n).padStart(2, '0')}`;
/** المنشأة الثالثة (وحدة معمل من البذرة لم تُستعمل). */
const id3 = (n) => `a5430b00-0000-4000-8000-${String(n).padStart(12, '0')}`;
const phone3 = (n) => `96477054320${String(n).padStart(2, '0')}`;
/** شرط «المعمل المستعمَل» في story_counts كما في 0043 (جواب المالك 2026-12-09)، للطفرات. */
const USED_PRODUCED = "where b.org_id = v_org and b.status = 'posted' and public.in_scope_wh(b.input_warehouse_id))";
const USED_RECIPE = "\n      or exists (select 1 from public.recipes r join public.recipe_versions rv on rv.org_id = r.org_id and rv.recipe_id = r.id\n        where r.org_id = v_org and r.archived_at is null and rv.status = 'active')) then";
const USED = `\n    and (exists (select 1 from public.production_batches b ${USED_PRODUCED}${USED_RECIPE}`;
const SC = 'select public.story_counts($1, $2) as v';
const DBS = 'select public.day_balance_sections($1) as v';
const SC_SIG = 'public.story_counts(date, date)';
const DBS_SIG = 'public.day_balance_sections(date)';
const VERIFY = 'select check_name, violations::int as n from public.verify_story_counts() order by check_name';
const CHECKS = ['story_later_before', 'story_mill_batches', 'story_priced_split', 'story_purchase_count', 'story_purchases_total'];

/** جسم الدالّة كما في ملفّ هجرة (من «create or replace function name(» حتى «$$;»). */
function bodyIn(file, name) {
  const text = readFileSync(path.join(ROOT, 'supabase', 'migrations', file), 'utf8');
  const start = text.indexOf(`create or replace function ${name}(`);
  if (start < 0) throw new Error(`${file} بلا ${name}`);
  return text.slice(start, text.indexOf('\n$$;', start) + 4);
}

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

/** قارئ الصفحة الحقيقيّ والبنّاء ومنسّق البيض، على core يحوّل كلّ نداء إلى globalThis.__storyDb (كفحص story). */
async function storyBundle() {
  const result = await build({
    stdin: {
      contents: [
        "export { loadStory } from './src/pages/reports/story/load.ts';",
        "export { buildStory } from './src/domain/story.ts';",
        "export { eggsPhrase } from './src/pages/farm/eggsText.tsx';",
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
  const G = await makeOrg(db, { name: 'مزرعة أرقام الحكاية', id, phone, roles: [['owner', 'owner'], ['viewer', 'viewer']] });
  const { users: U, org } = G;
  const one = async (sql, params, user = U.owner) => {
    const result = await call(db, user, sql, params);
    if (!result.ok) throw new Error(`${sql}: ${result.code} ${result.hint}`);
    return result.value;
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
  // ت1: ذرة 1,000 بسعر (R1)، وصويا 500 بلا سعر (R2، أُكمل سعره 3 ت2)، ونخالة 200 بلا سعر (R3، أُكمل سعره 20 ت1 في شهره)، وجير 50 أُلغي في اليوم
  // التالي (R4). ت2: ذرة 200 بسعر (R5)، وكسبة 300 بلا سعر (R6)، وخميرة 10 يوم 7 أُلغيت يوم 9 (R7)، والنخالة بيعت كلّها يوم 10، ودفعة إنتاج يوم 12،
  // وأخرى يوم 13 أُلغيت يوم 14. والملح لم يدخل قطّ. والذرة الصفراء دخلت أوّل مرّة يوم 16 ت2 (S10).
  const item = (name, kind = 'raw') => one("insert into public.items (name, kind, base_unit) values ($1, $2, 'kg') returning id", [name, kind]);
  const I = {
    corn: await item('ذرة'),
    soy: await item('صويا'),
    bran: await item('نخالة'),
    lime: await item('جير'),
    cake: await item('كسبة'),
    yeast: await item('خميرة'),
    salt: await item('ملح'),
    yellow: await item('ذرة صفراء'),
    feed: await item('علف بادئ', 'feed'),
  };
  const supplier = await one("insert into public.parties (name, is_supplier) values ('مورّد الحبوب', true) returning id");
  const customer = await one("insert into public.parties (name, is_customer) values ('زبون النخالة', true) returning id");
  const R = Object.fromEntries([1, 2, 3, 4, 5, 6, 7, 8].map((n) => [`R${n}`, id(100 + n)]));
  const L = Object.fromEntries([1, 2, 3, 4, 5, 6, 7, 8].map((n) => [`R${n}`, id(200 + n)]));
  const buy = (key, itemId, qty, price, on) =>
    one("select public.record_purchase($1, $2, $3, $4, $5, $6, $7, $8, null, 'credit', null, $9) as v", [uid(), R[key], L[key], itemId, supplier, on, qty, price, W.raw]);
  const price = (key, unitPrice) => one('select public.price_purchase($1, $2, $3, null) as v', [uid(), L[key], unitPrice]);
  const voidReceipt = (key) => one('select public.void_receipt($1, $2, $3) as v', [R[key], 'أُدخل بالخطأ', uid()]);
  const recipe = { id: id(301), version: id(302) };
  const batch = { a: id(311), b: id(312) };
  const produce = (batchId, on) =>
    one('select public.produce_batch($1, $2, $3, $4, $5::jsonb, null, false, $6, null, null, null, null, $7) as v', [
      batchId, recipe.id, recipe.version, W.raw, JSON.stringify([{ item_id: I.corn, qty: '100' }, { item_id: I.soy, qty: '50' }]), on, uid(),
    ]);

  const counts = async (from, to, user = U.owner) => one(SC, [from, to], user);
  const purchasesOf = (v) => [v.purchases.count, v.purchases.priced, v.purchases.unpriced, v.purchases.later.count, v.purchases.later.diff];
  let octBefore = null;
  await section('البذرة', async () => {
    await at('2026-10-05', () => buy('R1', I.corn, 1000, '500', '2026-10-05'));
    await at('2026-10-10', () => buy('R2', I.soy, 500, null, '2026-10-10'));
    await at('2026-10-15', () => buy('R3', I.bran, 200, null, '2026-10-15'));
    await at('2026-10-20', () => price('R3', '300'));
    await at('2026-10-25', () => buy('R4', I.lime, 50, '100', '2026-10-25'));
    await at('2026-10-26', () => voidReceipt('R4'));
    // «بلا سعر» حال الشراء الآن (private.purchase_unpriced): ت1 يُقرأ هنا قبل إكمال سعر الصويا، ثمّ بعده في «الشراء».
    octBefore = await at('2026-10-31', () => counts('2026-10-01', '2026-10-31'));
    await at('2026-11-03', () => price('R2', '800'));
    await at('2026-11-05', () => buy('R5', I.corn, 200, '520', '2026-11-05'));
    await at('2026-11-06', () => buy('R6', I.cake, 300, null, '2026-11-06'));
    await at('2026-11-07', () => buy('R7', I.yeast, 10, '1000', '2026-11-07'));
    await at('2026-11-09', () => voidReceipt('R7'));
    await at('2026-11-10', () =>
      one("select public.record_sale($1, $2, $3, $4, $5, 200, 400, '2026-11-10', 'credit', null, $6) as v", [uid(), id(401), uid(), customer, I.bran, W.raw]));
    await at('2026-11-11', () =>
      one("select public.create_recipe($1, $2, 'علف بادئ', $3, null, $4::jsonb, '[]'::jsonb, true) as v", [
        recipe.id, recipe.version, I.feed, JSON.stringify([{ item_id: I.corn }, { item_id: I.soy }]),
      ]));
    await at('2026-11-12', () => produce(batch.a, '2026-11-12'));
    await at('2026-11-13', () => produce(batch.b, '2026-11-13'));
    await at('2026-11-14', () => one('select public.void_production($1, $2, $3) as v', [batch.b, 'وجبة مكرّرة', uid()]));
    await at('2026-11-16', () => buy('R8', I.yellow, 100, '450', '2026-11-16'));
  });
  const fact = async (sql, params) => (await db.admin(sql, params)).rows[0];
  const DIFF = {
    R2: (await fact('select diff::text as d from public.receipt_revaluations where receipt_id = $1', [R.R2]))?.d,
    R3: (await fact('select diff::text as d from public.receipt_revaluations where receipt_id = $1', [R.R3]))?.d,
  };
  const OUTPUT_A = (await fact('select output_qty_kg::text as kg from public.production_batches where id = $1', [batch.a]))?.kg;
  t.same([DIFF.R2, DIFF.R3, OUTPUT_A], ['400000', '60000', '150.000'], 'البذرة: فرق إكمال سعر الصويا (500 × 800) والنخالة (200 × 300)، وناتج الدفعة 150 كغم');

  // ── ١) entered في الرصيد اليوميّ ────────────────────────────────────────────────────────────────────────────────────
  const states = async (on, user = U.owner) => {
    const v = await one(DBS, [on], user);
    return Object.fromEntries(v.sections.flatMap((s) => s.rows).map((r) => [r.name, `${r.state ?? '-'}:${r.entered}`]));
  };
  const pick = (all, names) => Object.fromEntries(names.map((name) => [name, all[name]]));
  await section('entered', async () => {
    const names = ['ذرة', 'صويا', 'نخالة', 'جير', 'كسبة', 'خميرة', 'ملح', 'ذرة صفراء', 'علف بادئ'];
    const before = await states('2026-10-04');
    t.same(pick(before, names), Object.fromEntries(names.map((name) => [name, 'out:false'])), '4 ت1 قبل كلّ شراء: كلّ مادّة رصيدها صفر ولم تدخل (out بلا entered)');
    t.same(pick(await states('2026-10-25'), ['ذرة', 'جير', 'ملح']), { ذرة: '-:true', جير: '-:true', ملح: 'out:false' }, '25 ت1: الجير دخل يومه، والملح لم يدخل');
    t.same(pick(await states('2026-10-26'), ['جير']), { جير: 'out:false' }, '26 ت1: شراء الجير أُلغي في يومه فلم يدخل (يبقى حتى يوم الإلغاء)');
    t.same(pick(await states('2026-11-08'), ['خميرة']), { خميرة: '-:true' }, '8 ت2: الخميرة دخلت يوم 7 وأُلغيت يوم 9، فهي داخلة في آخر يوم 8');
    t.same(pick(await states('2026-11-09'), ['خميرة']), { خميرة: 'out:false' }, '9 ت2: يوم إلغاء شراء الخميرة لم تدخل');
    t.same(pick(await states('2026-11-09'), ['نخالة']), { نخالة: '-:true' }, '9 ت2: النخالة قبل بيعها داخلة بلا نفاد');
    t.same(pick(await states('2026-11-10'), ['نخالة']), { نخالة: 'out:true' }, '10 ت2: النخالة بيعت كلّها فهي نافدة حقّاً (out وentered)');
    t.same(pick(await states('2026-11-11'), ['علف بادئ']), { 'علف بادئ': 'out:false' }, '11 ت2: العلف لم يُنتج بعد');
    t.same(pick(await states('2026-11-12'), ['علف بادئ']), { 'علف بادئ': '-:true' }, '12 ت2: ناتج الدفعة دخل «رصيد العلف»');
    t.same(pick(await states('2026-11-15'), ['ذرة صفراء']), { 'ذرة صفراء': 'out:false' }, '15 ت2: الذرة الصفراء تدخل يوم 16 فلا تُقال نافدة قبله (S10)');
    const today = await states(TODAY);
    t.same(pick(today, names), {
      ذرة: '-:true',
      صويا: '-:true',
      نخالة: 'out:true',
      جير: 'out:false',
      كسبة: '-:true',
      خميرة: 'out:false',
      ملح: 'out:false',
      'ذرة صفراء': '-:true',
      'علف بادئ': '-:true',
    }, 'اليوم: النافدة الحقيقية النخالة وحدها، والجير والخميرة (ملغيان) والملح (لم يدخل) رصيدها صفر بلا entered');
    t.same(await states(TODAY, U.viewer), today, 'والمشاهد يرى الجدول نفسه (الكلّ مثل المالك)');
    const v = await one(DBS, [TODAY]);
    const row = v.sections.flatMap((s) => s.rows).find((r) => r.name === 'نخالة');
    t.same(Object.keys(row).sort(), ['base_unit', 'category', 'entered', 'item_id', 'kind', 'mark', 'name', 'note', 'qty', 'state'], 'مفاتيح الصفّ كما كانت ومعها entered وحده');
    // طفرات سطور entered، كلٌّ يكسر يوماً من أيّام البذرة أعلاه: بلا عدّ العكوس (الجير الملغى في يومه «دخل»)، وentered = للمادّة رصيد (التطبيق البديل المعقول:
    // النخالة المبيعة كلّها «لم تدخل»)، والمادّة بلا حركة «دخلت» (الملح).
    const enteredUnder = (anchor, replacement, day, name) =>
      mutant(db, U.owner, [[DBS_SIG, [[anchor, replacement]]]], async ({ attempt }) =>
        attempt(U.owner, async (q) => (await q(DBS, [day])).rows[0].v.sections.flatMap((s) => s.rows).find((r) => r.name === name).entered));
    const counted = 'count(*) filter (where m.qty > 0 and m.reverses_move_id is null) > count(*) filter (where m.qty < 0 and m.reverses_move_id is not null) as entered';
    t.same([
      await enteredUnder(' > count(*) filter (where m.qty < 0 and m.reverses_move_id is not null) as entered', ' > 0 as entered', '2026-10-26', 'جير'),
      await enteredUnder(counted, 'sum(m.qty) > 0 as entered', '2026-11-10', 'نخالة'),
      await enteredUnder("'entered', coalesce(b.entered, false)) as j", "'entered', coalesce(b.entered, true)) as j", '2026-10-25', 'ملح'),
    ], [{ ok: true, value: true }, { ok: true, value: false }, { ok: true, value: true }],
    'طفرات entered تُمسك: بلا العكوس يدخل الجير الملغى يوم 26 ت1، وبالرصيد لا تدخل النخالة النافدة يوم 10 ت2، وبلا حركة يدخل الملح يوم 25 ت1');
  });

  // ── ٢) الشراء في مدّة تاريخه ────────────────────────────────────────────────────────────────────────────────────────
  await section('الشراء', async () => {
    t.same(octBefore && purchasesOf(octBefore), [3, 2, 1, 0, '0'], 'ت1 في آخره قبل إكمال سعر الصويا: ثلاثة شراءات (الجير الملغى خارجها)، اثنان بسعر والصويا بلا سعر، ولا «من قبل»');
    const oct = await counts('2026-10-01', '2026-10-31');
    t.same(purchasesOf(oct), [3, 3, 0, 0, '0'], 'ت1 اليوم: الثلاثة في شهرها وحده، والصويا صار بسعر بعد إكماله في ت2 (الحال الآن)');
    const nov = await counts('2026-11-01', TODAY);
    t.same(purchasesOf(nov), [3, 2, 1, 1, DIFF.R2], 'ت2: ذرة وكسبة وذرة صفراء (الخميرة الملغاة خارجها)، والكسبة بلا سعر، و«من قبل» شراء الصويا بفرقه وحده');
    t.same(purchasesOf(await counts('2026-11-03', '2026-11-03')), [0, 0, 0, 1, DIFF.R2], 'يوم 3 ت2: لا شراء، وأُكمل سعر شراءٍ من قبل');
    t.same(purchasesOf(await counts('2026-10-20', '2026-10-20')), [0, 0, 0, 1, DIFF.R3], 'يوم 20 ت1: إكمال سعر النخالة (شراء يوم 15) «من قبل» اليوم');
    t.same(purchasesOf(await counts('2026-11-05', '2026-11-05')), [1, 1, 0, 0, '0'], 'يوم 5 ت2: شراء واحد بسعر');
    t.same(purchasesOf(await counts('2026-11-09', '2026-11-09')), [0, 0, 0, 0, '0'], 'يوم 9 ت2: إلغاء الخميرة لا يُعدّ شراءً');
    t.same([oct.from, oct.to, nov.from, nov.to], ['2026-10-01', '2026-10-31', '2026-11-01', TODAY], 'المدّة في الجواب كما طُلبت');
    // مبلغ الشهر في خلاصته = شراءات الشهر + «من قبل» + تصحيحات شهره (الثابت الخامس، هنا بأرقامه).
    const total = async (month) => (await one('select public.month_summary($1) as v', [month])).project.purchases;
    const [octSum, novSum] = [await total('2026-10-01'), await total('2026-11-01')];
    t.same([octSum.total, octSum.count, novSum.total, novSum.count], ['560000', 3, '549000', 4],
      'خلاصة الشهر كما هي: ت1 = 500,000 + 0 + 0 + تصحيح النخالة 60,000، وت2 = 104,000 + 0 + 45,000 + «من قبل» 400,000، وعدّها في ت2 يعدّ الصويا مرّة ثانية (S10)');
  });

  // ── ٣) المعمل ──────────────────────────────────────────────────────────────────────────────────────────────────────
  const millOf = (v) => [v.mill.exists, v.mill.batches, v.mill.output_kg];
  // جواب المالك 2026-12-09 «لمن أنتج أو عنده خلطة»، في معاملة ترجع: خلطة المنشأة مؤرشفة، ودفعة يوم 12 ملغاة أيضاً حين voidA (الأخرى ملغاة من قبل)؛
  // والجواب [ت2، ت1].
  const usedWhen = (voidA, pairs = []) =>
    mutant(db, U.owner, pairs, async ({ oq, attempt }) => {
      await oq('update public.recipes set archived_at = now() where org_id = $1', [org]);
      const voided = voidA ? await attempt(U.owner, (q) => q('select public.void_production($1, $2, $3)', [batch.a, 'تجربة الإلغاء', uid()])) : { ok: true };
      if (!voided.ok) return { ok: false, code: `void_production: ${voided.code}` };
      return attempt(U.owner, async (q) => [millOf((await q(SC, ['2026-11-01', TODAY])).rows[0].v), millOf((await q(SC, ['2026-10-01', '2026-10-31'])).rows[0].v)]);
    });
  await section('المعمل', async () => {
    t.same(millOf(await counts('2026-11-01', TODAY)), [true, 1, OUTPUT_A], 'ت2: دفعة واحدة مرحَّلة (الملغاة خارجها) بوزنها');
    t.same(millOf(await counts('2026-11-12', '2026-11-12')), [true, 1, OUTPUT_A], 'يوم 12: الدفعة');
    t.same(millOf(await counts('2026-11-13', '2026-11-13')), [true, 0, '0'], 'يوم 13: الدفعة الملغاة لا تُعدّ، فصفر لا فارغ');
    t.same(millOf(await counts('2026-11-15', '2026-11-15')), [true, 0, '0'], 'يوم 15: معمل بلا إنتاج');
    t.same(millOf(await counts('2026-10-01', '2026-10-31')), [true, 0, '0'], 'ت1: معمل بلا إنتاج');
    const archived = await db.asOwner(async (q) => {
      await q("update public.divisions set archived_at = now() where org_id = $1 and kind = 'feed_mill'", [org]);
      await q('set local role authenticated');
      return (await q(SC, ['2026-11-01', TODAY])).rows[0].v;
    }, U.owner);
    t.same(millOf(archived), [false, null, null], 'منشأة بلا وحدة معمل (أُرشفت في معاملة ترجع): exists = false والباقي فارغ');
    const [kept, gone] = [await usedWhen(false), await usedWhen(true)];
    t.same([kept, gone], [{ ok: true, value: [[true, 1, OUTPUT_A], [true, 0, '0']] }, { ok: true, value: [[false, null, null], [false, null, null]] }],
      'المعمل المستعمَل (جواب المالك 2026-12-09): الخلطة مؤرشفة ودفعة يوم 12 مرحَّلة مستعمَلٌ بإنتاجه (ت2 دفعته، وت1 صفر)؛ ومعها الدفعة ملغاة لا معمل مستعمَل');
  });

  // ── ٤) القناع والمدّة ──────────────────────────────────────────────────────────────────────────────────────────────
  const oldCost = bodyIn('rollback_0034.sql', 'public.can_see_cost');
  const maskedAs = (user) =>
    db.asOwner(async (q) => {
      await q(oldCost);
      await q('set local role authenticated');
      return (await q(SC, ['2026-11-01', TODAY])).rows[0].v;
    }, user);
  await section('القناع والمدّة', async () => {
    const [viewer, owner] = [await maskedAs(U.viewer), await maskedAs(U.owner)];
    t.same([purchasesOf(viewer), purchasesOf(owner)], [[3, 2, 1, 1, null], [3, 2, 1, 1, DIFF.R2]],
      'بجسم can_see_cost القديم: المشاهد يرى العدد بلا فرق «من قبل»، والمالك بفرقه');
    t.same(millOf(viewer), [true, 1, OUTPUT_A], 'والوزن ليس مالاً: يراه المشاهد');
    const unmasked = await mutant(db, U.viewer, [[SC_SIG, [["'diff', case when public.can_see_cost() then (select coalesce(sum(lt.diff), 0) from lt)::text end",
      "'diff', (select coalesce(sum(lt.diff), 0) from lt)::text"]]]], async ({ oq, attempt }) => {
      await oq(oldCost);
      return attempt(U.viewer, async (q) => (await q(SC, ['2026-11-01', TODAY])).rows[0].v.purchases.later.diff);
    });
    t.same(unmasked, { ok: true, value: DIFF.R2 }, 'ضابط: بلا القناع يرى المشاهد الفرق (الفحص يمسك)');
    const refused = async (from, to) => {
      const r = await call(db, U.owner, SC, [from, to]);
      return r.ok ? 'ok' : r.code;
    };
    t.same([await refused(null, TODAY), await refused('-infinity', TODAY), await refused('2026-11-02', '2026-11-01'), await refused('2025-11-01', TODAY),
      await refused('2025-11-19', TODAY), await refused('2025-11-20', TODAY)],
    ['date_required', 'date_required', 'bad_range', 'range_too_long', 'range_too_long', 'ok'],
    'المدّة: فارغة ولانهائية وبالعكس وأطول من سنة (ولو بيوم) تُرفض، وسنة بالضبط تُقبل');
    const anon = await db.asAnon((q) => q(SC, ['2026-11-01', TODAY])).then(() => 'ok', (error) => error.code);
    t.eq(anon, '42501', 'بلا دخول: لا تنفيذ');
  });

  // ── شراءٌ بتصحيحَي سعر (منشأة ثانية) ─────────────────────────────────────────────────────────────────────────────────
  // ذرة 1,000 كغم بسعر 500 يوم 5 ت1، وبيع 100 كغم يوم 10 (تصحيح السعر يشرط سحباً من الدفعة، not_drawn)، وتصحيح سعر الشراء إلى 520,000 يوم 3 ت2 ثمّ إلى
  // 510,000 يوم 4: «من قبل» في ت2 شراءٌ واحد بفرق التصحيحين معاً، وطفرة «بلا distinct» تعدّه شراءين (٥). في منشأة ثانية فلا تتغيّر أرقام الأقسام قبله ولا
  // عيّنات ٧، والثابت يقرأ المنشآت كلّها.
  const twice = { owner: null };
  await section('شراءٌ بتصحيحين', async () => {
    const G2 = await makeOrg(db, { name: 'مزرعة التصحيحين', id: id2, phone: phone2, roles: [['owner', 'owner']] });
    twice.owner = G2.users.owner;
    const own = (sql, params) => one(sql, params, twice.owner);
    const W2 = Object.fromEntries((await db.admin('select kind, id from public.warehouses where org_id = $1', [G2.org])).rows.map((r) => [r.kind, r.id]));
    const corn = await own("insert into public.items (name, kind, base_unit) values ('ذرة', 'raw', 'kg') returning id");
    const seller = await own("insert into public.parties (name, is_supplier) values ('مورّد الذرة', true) returning id");
    const buyer = await own("insert into public.parties (name, is_customer) values ('زبون الذرة', true) returning id");
    const R1 = { doc: id2(101), line: id2(201) };
    await at('2026-10-05', () =>
      own("select public.record_purchase($1, $2, $3, $4, $5, '2026-10-05', 1000, '500', null, 'credit', null, $6) as v", [uid(), R1.doc, R1.line, corn, seller, W2.raw]));
    await at('2026-10-10', () =>
      own("select public.record_sale($1, $2, $3, $4, $5, 100, 600, '2026-10-10', 'credit', null, $6) as v", [uid(), id2(401), uid(), buyer, corn, W2.raw]));
    const revalue = (total) =>
      own("select public.post_receipt_revalue($1, $2, public.preview_receipt_revalue($1, $2) ->> 'plan', 'فاتورة معدّلة', $3) as v", [R1.line, total, uid()]);
    await at('2026-11-03', () => revalue(520000));
    await at('2026-11-04', () => revalue(510000));
    const revs = (await fact("select count(*)::int as n from public.receipt_revaluations where receipt_id = $1 and status = 'posted'", [R1.doc])).n;
    t.same([revs, purchasesOf(await counts('2026-11-01', TODAY, twice.owner))], [2, [0, 0, 0, 1, '10000']],
      'شراء ذرة 5 ت1 صُحّح سعره مرّتين في ت2 (500,000 ثمّ 520,000 ثمّ 510,000): لا شراء في ت2، و«من قبل» شراءٌ واحد بفرق التصحيحين 10,000');
  });

  // ── معملٌ لم يُستعمل (منشأة ثالثة، جواب المالك 2026-12-09) ─────────────────────────────────────────────────────────────
  // المنشأة الجديدة تُبذر بوحدة المعمل: بشراءٍ وحده لا معمل مستعمَل (فلا «لم يُنتج»)، وبخلطة مسوّدة كذلك، وبتفعيلها (في معاملة ترجع) مستعمَلٌ بلا إنتاج،
  // فـ«لم يُنتج» صفراً لا فارغاً. في منشأة ثالثة فلا تتغيّر أرقام الأقسام قبلها ولا عيّنات ٧، والثابت يقرأها (لها شراء مرحَّل).
  const idle = { owner: null, version: id3(302) };
  const idleMill = (pairs = []) =>
    mutant(db, idle.owner, pairs, async ({ oq, attempt }) => {
      const read = () => attempt(idle.owner, async (q) => millOf((await q(SC, ['2026-11-01', TODAY])).rows[0].v));
      const before = await read();
      const row = (await oq('select version from public.recipe_versions where id = $1', [idle.version])).rows[0];
      const activated = await attempt(idle.owner, (q) => q('select public.activate_recipe_version($1, $2)', [idle.version, row?.version ?? null]));
      if (!before.ok || !activated.ok) return { ok: false, steps: [before, activated].map((x) => (x.ok ? 'ok' : x.code)) };
      const after = await read();
      return after.ok ? { ok: true, value: [before.value, after.value] } : after;
    });
  await section('معمل لم يُستعمل', async () => {
    const G3 = await makeOrg(db, { name: 'مزرعة المعمل الساكت', id: id3, phone: phone3, roles: [['owner', 'owner']] });
    idle.owner = G3.users.owner;
    const own = (sql, params) => one(sql, params, idle.owner);
    const W3 = Object.fromEntries((await db.admin('select kind, id from public.warehouses where org_id = $1', [G3.org])).rows.map((r) => [r.kind, r.id]));
    const unit = (await fact("select count(*)::int as n from public.divisions where org_id = $1 and kind = 'feed_mill' and archived_at is null", [G3.org])).n;
    const corn = await own("insert into public.items (name, kind, base_unit) values ('ذرة', 'raw', 'kg') returning id");
    const feed = await own("insert into public.items (name, kind, base_unit) values ('علف نامي', 'feed', 'kg') returning id");
    const seller = await own("insert into public.parties (name, is_supplier) values ('مورّد الذرة', true) returning id");
    await at('2026-11-05', () =>
      own("select public.record_purchase($1, $2, $3, $4, $5, '2026-11-05', 100, '500', null, 'credit', null, $6) as v", [uid(), id3(101), id3(201), corn, seller, W3.raw]));
    const bare = millOf(await counts('2026-11-01', TODAY, idle.owner));
    await at('2026-11-06', () =>
      own("select public.create_recipe($1, $2, 'علف نامي', $3, null, $4::jsonb, '[]'::jsonb, false) as v", [id3(301), idle.version, feed, JSON.stringify([{ item_id: corn }])]));
    t.same([unit, bare, await idleMill()], [1, [false, null, null], { ok: true, value: [[false, null, null], [true, 0, '0']] }],
      'منشأة بوحدة معمل من بذرتها لم تُنتج: بلا خلطة لا معمل مستعمَل (لا «لم يُنتج»)، وبخلطة مسوّدة كذلك، وبتفعيلها مستعمَلٌ بلا إنتاج (صفر لا فارغ)');
  });

  // ── ٥) الثابت وطفراته ─────────────────────────────────────────────────────────────────────────────────────────────
  const verifyAs = async (q) => Object.fromEntries((await q(VERIFY)).rows.map((r) => [r.check_name, r.n]));
  await section('الثابت', async () => {
    const zero = await db.asService(verifyAs);
    t.same(zero, Object.fromEntries(CHECKS.map((name) => [name, 0])), 'verify_story_counts صفر على البذرة بفحوصه الخمسة');
    const caught = async (label, anchor, replacement, check) => {
      const got = await mutant(db, U.owner, [[SC_SIG, [[anchor, replacement]]]], async ({ attempt }) => attempt(U.owner, verifyAs, 'service_role'));
      t.ok(got.ok && got.value[check] > 0, `${check} يمسك ${label} (${JSON.stringify(got.value ?? got)})`);
    };
    await caught('عدّ الشراء مرّة ثانية في شهر إكمال سعره (S10)', "'count', (select count(*) from r)::int",
      "'count', ((select count(*) from r) + (select count(distinct lt.receipt_id) from lt))::int", 'story_purchase_count');
    await caught('«من قبل» بلا شرط تاريخ الشراء', '      and d.received_on < p_from\n', '\n', 'story_later_before');
    await caught('«بسعر» = العدد كلّه', "'priced', (select count(*) filter (where not r.unpriced) from r)::int", "'priced', (select count(*) from r)::int", 'story_priced_split');
    await caught('الدفعة الملغاة معدودة', "b.status = 'posted' and b.produced_on between p_from and p_to", "b.status in ('posted', 'void') and b.produced_on between p_from and p_to",
      'story_mill_batches');
    await caught('فرق «من قبل» مضاعفاً', '(select coalesce(sum(lt.diff), 0) from lt)::text end', '(select coalesce(sum(lt.diff * 2), 0) from lt)::text end', 'story_purchases_total');
    await caught('الشراء الملغى معدوداً', "d.org_id = v_org and d.status = 'posted' and d.received_on between p_from and p_to",
      "d.org_id = v_org and d.status <> 'draft' and d.received_on between p_from and p_to", 'story_purchase_count');
    await caught('«من قبل» بلا مدّة القيد', "v.status = 'posted' and e.on_date between p_from and p_to and public.in_scope_book(e.book_id)",
      "v.status = 'posted' and public.in_scope_book(e.book_id)", 'story_later_before');
    await caught('وزن الناتج فارغاً بلا دفعة', 'coalesce(sum(b.output_qty_kg), 0)::text', 'sum(b.output_qty_kg)::text', 'story_mill_batches');
    await caught('«لم يُنتج» لوحدة معمل لم تُستعمل (الجسم الأوّل، قبل جواب المالك 2026-12-09)', USED, ' then', 'story_mill_batches');
    // وشقوق الشرط، كلٌّ يكسر حالةً من القسم ٣ أو المنشأة الثالثة: بلا الإنتاج (الخلطة مؤرشفة والدفعة مرحَّلة: لا)، وبالدفعة الملغاة (الخلطة مؤرشفة والدفعة
    // ملغاة: نعم)، وبالخلطة المؤرشفة (نعم)، وبلا الخلطة (التفعيل: لا)، وبالمسوّدة (قبل التفعيل: نعم).
    const sc = (anchor, replacement) => [[SC_SIG, [[anchor, replacement]]]];
    t.same([
      await usedWhen(false, sc(`\n    and (exists (select 1 from public.production_batches b ${USED_PRODUCED}\n      or exists`, '\n    and (exists')),
      await usedWhen(true, sc(USED_PRODUCED, 'where b.org_id = v_org and public.in_scope_wh(b.input_warehouse_id))')),
      await usedWhen(true, sc('where r.org_id = v_org and r.archived_at is null and rv.status', 'where r.org_id = v_org and rv.status')),
      await idleMill(sc(USED_RECIPE, ') then')),
      await idleMill(sc("and r.archived_at is null and rv.status = 'active')) then", "and r.archived_at is null and rv.status <> 'retired')) then")),
    ], [
      { ok: true, value: [[false, null, null], [false, null, null]] },
      { ok: true, value: [[true, 0, '0'], [true, 0, '0']] },
      { ok: true, value: [[true, 0, '0'], [true, 0, '0']] },
      { ok: true, value: [[false, null, null], [false, null, null]] },
      { ok: true, value: [[true, 0, '0'], [true, 0, '0']] },
    ], 'طفرات شرط المعمل المستعمَل يمسكها القارئ: بلا الإنتاج، والدفعة الملغاة، والخلطة المؤرشفة، وبلا الخلطة، والمسوّدة');
    // «من قبل» يعدّ الشراءات لا التصحيحات: على شراء المنشأة الثانية بتصحيحَيه تقول الطفرة «سعر شراءين من قبل»، والثابت يمسكها وعدد القارئ يقولها.
    const distinct = "jsonb_build_object('count', (select count(distinct lt.receipt_id) from lt)::int";
    const plain = "jsonb_build_object('count', (select count(lt.receipt_id) from lt)::int";
    await caught('«من قبل» يعدّ تصحيحات الشراء الواحد شراءات (بلا distinct)', distinct, plain, 'story_later_before');
    t.same(
      await mutant(db, twice.owner, [[SC_SIG, [[distinct, plain]]]], async ({ attempt }) =>
        attempt(twice.owner, async (q) => purchasesOf((await q(SC, ['2026-11-01', TODAY])).rows[0].v))),
      { ok: true, value: [0, 0, 0, 2, '10000'] },
      'وبلا distinct يقول القارئ «من قبل» شراءين والشراء واحد',
    );
    // وسطران لا يحرسهما الثابت على هذه البذرة تمسكهما أرقام القسمين ٢ و٣: «بلا سعر» معكوساً (بسعر + بلا سعر = العدد تبقى)، ودفعات المعمل بلا أوّل المدّة
    // (الثابت يقرأ الأشهر، ولا دفعة مرحَّلة إلّا في ت2).
    const under = (anchor, replacement, from, to, pickOf) =>
      mutant(db, U.owner, [[SC_SIG, [[anchor, replacement]]]], async ({ attempt }) => attempt(U.owner, async (q) => pickOf((await q(SC, [from, to])).rows[0].v)));
    t.same(await under('and private.purchase_unpriced(x.id)) as unpriced', 'and not private.purchase_unpriced(x.id)) as unpriced', '2026-11-01', TODAY, purchasesOf),
      { ok: true, value: [3, 1, 2, 1, DIFF.R2] }, '«بلا سعر» معكوساً يُمسك: ت2 بسعر واحد وبلا سعر اثنان بدل 2 و1');
    t.same(await under('b.produced_on between p_from and p_to and public.in_scope_wh', 'b.produced_on <= p_to and public.in_scope_wh', '2026-11-13', '2026-11-13', millOf),
      { ok: true, value: [true, 1, OUTPUT_A] }, 'دفعات المعمل بلا أوّل المدّة تُمسك: دفعة يوم 12 تُعدّ في يوم 13 بدل الصفر');
    // وجوابٌ رمى خرقٌ (لا صفر صامت).
    const thrown = await mutant(db, U.owner, [[SC_SIG, [["perform private.require('read');", "perform private.require('read');\n  raise exception 'probe' using hint = 'فحص';"]]]],
      async ({ attempt }) => attempt(U.owner, verifyAs, 'service_role'));
    t.ok(thrown.ok && thrown.value.story_purchase_count > 0, `وجوابٌ رمى يُعدّ خرقاً في story_purchase_count (${JSON.stringify(thrown.value ?? thrown)})`);
    // وحدة المعمل المؤرشفة: القارئ يقول exists = false والفحص يوافقه (لا خرق من الأرشفة وحدها)، وقارئٌ يتجاهل الأرشفة يُمسك.
    const archivedVerify = (pairs) =>
      mutant(db, U.owner, pairs, async ({ oq, attempt }) => {
        await oq("update public.divisions set archived_at = now() where org_id = $1 and kind = 'feed_mill'", [org]);
        return attempt(U.owner, verifyAs, 'service_role');
      });
    const honest = await archivedVerify([]);
    t.same(honest.ok && honest.value.story_mill_batches, 0, 'وحدة المعمل مؤرشفة: القارئ والفحص متّفقان');
    const blind = await archivedVerify([[SC_SIG, [["d.kind = 'feed_mill' and d.archived_at is null", "d.kind = 'feed_mill'"]]]]);
    t.ok(blind.ok && blind.value.story_mill_batches > 0, `story_mill_batches يمسك قارئاً يرى الوحدة المؤرشفة (${JSON.stringify(blind.value ?? blind)})`);
    // وتصحيحٌ ملغى لشراء قبل الشهر (لا تصحيح ملغى في البذرة): شراء ملح 28 ت1 بلا سعر، وإكمال سعره اليوم ثمّ إلغاء الإكمال، بالدوالّ الحقيقية في معاملة ترجع.
    // القارئ لا يعدّه «من قبل» والفحص يوافقه، وقارئٌ بلا شرط حال التصحيح يُمسك.
    const R9 = { doc: id(109), line: id(209) };
    const dayIs = (oq, on) => oq(`create or replace function public.app_today() returns date language sql stable set search_path = pg_catalog, pg_temp as $$ select date '${on}' $$`);
    const voidedLater = (pairs) =>
      mutant(db, U.owner, pairs, async ({ oq, attempt }) => {
        await dayIs(oq, '2026-10-28');
        const bought = await attempt(U.owner, (q) =>
          q("select public.record_purchase($1, $2, $3, $4, $5, '2026-10-28', 10, null, null, 'credit', null, $6) as v", [uid(), R9.doc, R9.line, I.salt, supplier, W.raw]));
        await dayIs(oq, TODAY);
        const priced = await attempt(U.owner, (q) => q('select public.price_purchase($1, $2, 100, null) as v', [uid(), R9.line]));
        const rev = (await oq('select id from public.receipt_revaluations where receipt_id = $1', [R9.doc])).rows[0]?.id ?? null;
        const voided = await attempt(U.owner, (q) => q('select public.void_receipt_revalue($1, $2, $3) as v', [rev, 'سعر خاطئ', uid()]));
        if (!bought.ok || !priced.ok || !voided.ok) return { ok: false, steps: [bought, priced, voided].map((s) => (s.ok ? 'ok' : s.code)) };
        return attempt(U.owner, verifyAs, 'service_role');
      });
    const honestVoided = await voidedLater([]);
    t.same(honestVoided.ok && honestVoided.value, zero, `تصحيحٌ ملغى لشراء قبل الشهر: القارئ والفحص متّفقان (${JSON.stringify(honestVoided.value ?? honestVoided)})`);
    const blindVoided = await voidedLater([[SC_SIG, [["where v.org_id = v_org and v.status = 'posted' and e.on_date", 'where v.org_id = v_org and e.on_date']]]]);
    t.ok(blindVoided.ok && blindVoided.value.story_later_before > 0, `story_later_before يمسك «من قبل» بتصحيحٍ ملغى (${JSON.stringify(blindVoided.value ?? blindVoided)})`);
    // وبيانات تعود بالزمن (كملفّات الحزمة): شراء ملح بتاريخ 5 ك1 أُكمل سعره ويوم التطبيق 15 ت2، فقيده في ت2 وشراؤه بعد آخر ت2. «تصحيحات شراءات الشهر
    // نفسه» من أوّل الشهر فصاعداً تقسم تصحيحات الشهر قسمين تامّين فلا خرق، وحدّها بآخر الشهر (الصيغة الأولى) خرقٌ كاذب في story_purchases_total.
    const R10 = { doc: id(110), line: id(210) };
    const travelled = (pairs) =>
      mutant(db, U.owner, pairs, async ({ oq, attempt }) => {
        await dayIs(oq, '2026-12-05');
        const bought = await attempt(U.owner, (q) =>
          q("select public.record_purchase($1, $2, $3, $4, $5, '2026-12-05', 10, null, null, 'credit', null, $6) as v", [uid(), R10.doc, R10.line, I.salt, supplier, W.raw]));
        await dayIs(oq, '2026-11-15');
        const priced = await attempt(U.owner, (q) => q('select public.price_purchase($1, $2, 100, null) as v', [uid(), R10.line]));
        await dayIs(oq, TODAY);
        if (!bought.ok || !priced.ok) return { ok: false, steps: [bought, priced].map((s) => (s.ok ? 'ok' : s.code)) };
        return attempt(U.owner, verifyAs, 'service_role');
      });
    const open = await travelled([]);
    t.same(open.ok && open.value, zero, `تصحيحٌ قيده قبل شرائه (بيانات تعود بالزمن): الثابت صفر (${JSON.stringify(open.value ?? open)})`);
    const closed = await travelled([['public.verify_story_counts()', [['and d.received_on >= v_month.m) then', 'and d.received_on between v_month.m and v_to) then']]]]);
    t.ok(closed.ok && closed.value.story_purchases_total > 0, `والحدّ بآخر الشهر خرقٌ كاذب هنا (${JSON.stringify(closed.value ?? closed)})`);
  });

  // ── ٦) العمل: entered بلا قراءة زائدة ─────────────────────────────────────────────────────────────────────────────
  // ثلاثة آلاف حركة داخلة للذرة (نسخ من حركة R1 بأرقام seq جديدة وأيّام 1–20 ت2، بلا محفّزات المستخدم) في معاملة ترجع، ثمّ قراءات جدول الحركات وفهارسه في
  // معاملة النداء: جسم 0043 = جسم 0040 (من ملفّه) بثابت، والعدّ المكرَّر لكلّ صفّ (طفرة معقولة) يزيد بعدد الحركات فيمسكه الحدّ نفسه.
  const READS = "select (pg_stat_get_xact_tuples_returned('public.stock_moves'::regclass) + coalesce((select sum(pg_stat_get_xact_tuples_returned(i.indexrelid)) from pg_index i where i.indrelid = 'public.stock_moves'::regclass), 0))::bigint as n";
  const old = bodyIn('0040_store_order_colors.sql', 'public.day_balance_sections');
  const recount = "'entered', (select count(*) filter (where x.qty > 0 and x.reverses_move_id is null) > count(*) filter (where x.qty < 0 and x.reverses_move_id is not null)"
    + ' from public.stock_moves x where x.org_id = v_org and x.item_id = p.id and x.moved_on <= v_on and x.warehouse_id in (select s.id from stores s))) as j';
  await section('العمل', async () => {
    const result = await mutant(db, U.owner, [], async ({ oq, attempt }) => {
      await oq('alter table public.stock_moves disable trigger user');
      const copies = (await oq(`insert into public.stock_moves
        select x.* from public.stock_moves m cross join generate_series(1, 3000) as k
        cross join lateral jsonb_populate_record(null::public.stock_moves, to_jsonb(m) || jsonb_build_object('id', gen_random_uuid(), 'seq', m.seq + 1000 + k,
          'moved_on', date '2026-11-01' + (k % 20))) as x
        where m.org_id = $1 and m.doc_kind = 'receipt' and m.doc_id = $2`, [org, R.R1])).rowCount;
      await oq('alter table public.stock_moves enable trigger user');
      await oq('analyze public.stock_moves');
      const reads = async () =>
        attempt(U.owner, async (q) => {
          const before = Number((await q(READS)).rows[0].n);
          const v = (await q(DBS, [TODAY])).rows[0].v;
          const corn = v.sections.flatMap((s) => s.rows).find((r) => r.name === 'ذرة');
          return { reads: Number((await q(READS)).rows[0].n) - before, corn: `${corn.qty}:${corn.entered}` };
        });
      const now = await reads();
      await oq('savepoint body_0040');
      await oq(old);
      const was = await reads();
      await oq('rollback to savepoint body_0040');
      const def = (await oq('select pg_get_functiondef($1::regprocedure) as d', [DBS_SIG])).rows[0].d;
      const anchor = "'entered', coalesce(b.entered, false)) as j";
      if (def.split(anchor).length !== 2) throw new Error(`طفرة ${DBS_SIG}: المرساة ليست مرّة واحدة`);
      await oq(def.split(anchor).join(recount));
      const slow = await reads();
      return { copies, now, was, slow };
    });
    const { copies, now, was, slow } = result;
    t.same([copies, now.ok, was.ok, slow.ok, now.value?.corn, slow.value?.corn], [3000, true, true, true, '3001100.000:true', '3001100.000:true'],
      'ثلاثة آلاف نسخة لحركة شراء الذرة، والجسمان والطفرة يقرؤون الرصيد نفسه');
    t.ok(now.value.reads >= 3000 && now.value.reads <= was.value.reads + 20,
      `entered بلا قراءة زائدة: ${now.value.reads} قراءة لجدول الحركات وفهارسه، وجسم 0040 ${was.value.reads} (الحدّ +20)`);
    t.ok(slow.value.reads > was.value.reads + 20, `والعدّ المكرَّر لكلّ صفّ يمسكه الحدّ نفسه: ${slow.value.reads} قراءة`);
    console.log(`    · entered على ثلاثة آلاف حركة: ${now.value.reads} قراءة (جسم 0040 ${was.value.reads}، والعدّ المكرَّر ${slow.value.reads})`);
  });

  // ── ٧) عيّنات القاعدة الحقيقية بقارئ الصفحة الحقيقيّ ───────────────────────────────────────────────────────────────────
  // تكملة البذرة بعد الأقسام السابقة (فلا تتغيّر أرقامها): صندوقان برصيد بداية 25 ت1 واثنا عشر تحويلاً يوم 28 ت1 (1,000 × رقمه: عشرة بأسمائها في الحدّ
  // ثمّ «وتحويلان آخران بمجموع 23,000»)، وتحويلان يوم 15 ت2 أُلغي ثانيهما يوم 16، وبيع ذرة صفراء 50 كغم بـ100,000 يوم 17 (أكبر مبلغاً من النخالة وأصغر
  // كمية)، وقاعة لحم سُكّنت 1 ت2 وسُجّل غازها وكازها صفراً يوم 15.
  await section('عيّنات القاعدة الحقيقية', async () => {
    const m = await storyBundle();
    const box = (name, kind) => one('insert into public.cash_accounts (name, kind) values ($1, $2) returning id', [name, kind]);
    const B = { cash: await box('الصندوق', 'cash'), bank: await box('المصرف', 'bank') };
    const transfer = (transferId, amount, on) => one('select public.transfer_cash($1, $2, $3, $4, $5, null, $6) as v', [transferId, B.cash, B.bank, amount, on, uid()]);
    await at('2026-10-25', () => one('select public.record_cash_opening($1, $2, 1000000, $3, $4) as v', [uid(), B.cash, '2026-10-25', uid()]));
    await at('2026-10-28', async () => {
      for (let k = 1; k <= 12; k += 1) await transfer(uid(), k * 1000, '2026-10-28');
    });
    const T2 = id(502);
    await at('2026-11-15', async () => {
      await transfer(id(501), 200000, '2026-11-15');
      await transfer(T2, 50000, '2026-11-15');
    });
    await at('2026-11-16', async () => {
      const leg = (await db.admin('select id from public.cash_moves where org_id = $1 and doc_id = $2 order by amount limit 1', [org, T2])).rows[0].id;
      await one('select public.void_cash_move($1, $2, $3) as v', [leg, 'تحويل مكرّر', uid()]);
    });
    await at('2026-11-17', () =>
      one("select public.record_sale($1, $2, $3, $4, $5, 50, 2000, '2026-11-17', 'credit', null, $6) as v", [uid(), id(402), uid(), customer, I.yellow, W.raw]));
    const farm = await one("insert into public.sites (division_id, name, kind) values ($1, 'حقل الأرقام', 'farm') returning id", [G.divisions.broiler]);
    const hall = await one("insert into public.halls (site_id, name) values ($1, 'قاعة الصفر') returning id", [farm]);
    const flock = (await at('2026-11-01', () => one('select public.open_flock($1, $2, 100, 0, null, $3) as v', [hall, '2026-11-01', uid()]))).flock_id;
    await at('2026-11-15', async () => {
      for (const [label, sql] of [
        ['غاز', 'select public.set_flock_gas($1, $2, 0, null, $3, false) as v'],
        ['كاز', 'select public.set_flock_kerosene($1, $2, 0, null, $3, false) as v'],
      ]) {
        const v = await one(sql, [flock, '2026-11-15', uid()]);
        if (v?.status !== 'saved') throw new Error(`${label} صفراً: ${JSON.stringify(v)}`);
      }
    });

    let calls = [];
    globalThis.__storyDb = {
      async call(fn, args) {
        const named = args ?? {};
        const names = Object.keys(named);
        const sql = `select public.${fn}(${names.map((name, i) => `${name} => $${i + 1}`).join(', ')}) as v`;
        const result = await call(db, U.owner, sql, names.map((name) => (named[name] !== null && typeof named[name] === 'object' ? JSON.stringify(named[name]) : named[name])), { commit: false });
        if (!result.ok) {
          calls.push(`${fn}: ${result.code}`);
          throw Object.assign(new Error(`${fn}: ${result.code}`), { code: result.code, hint: result.hint });
        }
        return result.value;
      },
    };
    const run = async (query) => {
      calls = [];
      const result = await m.loadStory(query);
      const sections = result.kind === 'story' ? Object.fromEntries(m.buildStory(result.facts, m.eggsPhrase).sections.map((x) => [x.key, x.sentences])) : {};
      return { kind: result.kind, failed: calls, facts: result.facts, sections };
    };
    try {
      const R = {
        nov: await run({ mode: 'month', anchor: null }),
        oct: await run({ mode: 'month', anchor: '2026-10-01' }),
        d3: await run({ mode: 'day', anchor: '2026-11-03' }),
        d13: await run({ mode: 'day', anchor: '2026-11-13' }),
        d15: await run({ mode: 'day', anchor: '2026-11-15' }),
        d16: await run({ mode: 'day', anchor: '2026-11-16' }),
      };
      t.same(Object.values(R).map((r) => [r.kind, r.failed]), Object.values(R).map(() => ['story', []]), 'ستّة تقارير (شهران وأربعة أيّام) بلا قراءة تعذّرت');

      // المخزن (عقد 0043 ١–٣): كلّ شراءٍ في مدّة تاريخه، و«من قبل» بفرقه، ومبلغ الشهر من خلاصته، و«لم يُنتج المعمل»، والنافدة ما دخلت وحدها.
      const fine = { day: 'ولم تكن في آخر اليوم مادّة نافدة أو قليلة.', month: 'ولم تكن في آخر الشهر مادّة نافدة أو قليلة.' };
      const bran = (when) => `والنافدة ${when} (رصيدها صفر أو أقلّ): نخالة.`;
      t.same(
        [R.nov.sections.store, R.oct.sections.store],
        [
          [
            'اشترينا 3 مرّات، اثنتان منها بسعر وواحدة بلا سعر مكتوب.',
            'وأُكمل أو صُحّح سعر شراء واحد من قبل بزيادة 400,000 دينار.',
            'ومبلغ المشتريات في حسابات هذا الشهر 549,000 دينار، كلّه بالدين.',
            'وأنتج المعمل 150 كغم في وجبة واحدة.',
            bran('اليوم'),
          ],
          ['اشترينا 3 مرّات بسعر مكتوب.', 'ومبلغ المشتريات في حسابات هذا الشهر 560,000 دينار، كلّه بالدين.', 'ولم يُنتج المعمل في هذا الشهر.', fine.month],
        ],
        'الشهران بالقرّاء الحقيقية: ت2 ثلاثة شراءات وإكمال سعر الصويا «من قبل» ومبلغ خلاصته والدفعة المرحَّلة والنخالة نافدة (لا الجير ولا الخميرة ولا الملح)؛ وت1 ثلاثة بسعر الآن بلا إنتاج ولا نافدة',
      );
      t.same(
        [R.d3.sections.store, R.d13.sections.store, R.d16.sections.store],
        [
          ['لم تُسجَّل مشتريات في هذا اليوم.', 'وأُكمل أو صُحّح سعر شراء واحد من قبل بزيادة 400,000 دينار.', 'ولم يُنتج المعمل في هذا اليوم.', fine.day],
          ['لم تُسجَّل مشتريات في هذا اليوم.', 'ولم يُنتج المعمل في هذا اليوم.', bran('في آخر اليوم')],
          ['اشترينا مرّة واحدة بسعر مكتوب.', 'ولم يُنتج المعمل في هذا اليوم.', bran('في آخر اليوم')],
        ],
        'الأيّام: 3 ت2 إكمال سعر شراءٍ من قبل بلا شراء، و13 ت2 الدفعة الملغاة «لم يُنتج»، و16 ت2 شراء الذرة الصفراء',
      );

      // التحويل (عقد 0043 ٤): الحدّ عشرون وجهاً (عشرة تحويلات) وما بعده عدداً ومجموعاً، والملغى وإلغاؤه، ويُقارن بجدول الحركات نفسه.
      const none = { day: 'لم يدخل الصناديق مال ولم يخرج منها في هذا اليوم، عدا التحويل بينها وأرصدة البداية.', month: 'لم يدخل الصناديق مال ولم يخرج منها في هذا الشهر، عدا التحويل بينها وأرصدة البداية.' };
      const ten = Array.from({ length: 10 }, (_, i) => `من «الصندوق» إلى «المصرف» ${i + 1},000 دينار`).join('، ');
      t.same(
        [R.oct.sections.money.slice(0, 2), R.nov.sections.money.slice(0, 2), R.d15.sections.money.slice(0, 2), R.d16.sections.money.slice(0, 2)],
        [
          [none.month, `وحُوِّل ${ten}، وتحويلان آخران بمجموع 23,000 دينار.`],
          [none.month, 'وحُوِّل من «الصندوق» إلى «المصرف» 200,000 دينار، من «الصندوق» إلى «المصرف» 50,000 دينار (أُلغي لاحقاً)، ومن «المصرف» إلى «الصندوق» 50,000 دينار (إلغاء تحويل).'],
          [none.day, 'وحُوِّل من «الصندوق» إلى «المصرف» 200,000 دينار ومن «الصندوق» إلى «المصرف» 50,000 دينار (أُلغي لاحقاً).'],
          [none.day, 'وحُوِّل من «المصرف» إلى «الصندوق» 50,000 دينار (إلغاء تحويل).'],
        ],
        'التحويل: ت1 اثنا عشر تحويلاً (عشرة بمبالغها ثمّ اثنان بمجموعهما)، وت2 والملغى وإلغاؤه، و15 ت2 قبل الإلغاء بعلامته، و16 ت2 حركة الإلغاء وحدها',
      );
      const outflow = async (from, to) =>
        BigInt(Math.round(Number((await fact("select coalesce(sum(-amount), 0)::text as v from public.cash_moves where org_id = $1 and kind = 'transfer' and amount < 0 and on_date between $2 and $3", [org, from, to])).v) * 100));
      const told = (r) => r.facts.money.transfers.value.lines.reduce((sum, line) => sum + line.amount, 0n) + (r.facts.money.transfers.value.rest?.total ?? 0n);
      t.same([told(R.oct), told(R.nov)], [await outflow('2026-10-01', '2026-10-31'), await outflow('2026-11-01', TODAY)],
        'ما قالته جمل التحويل (السطور وما بعد الحدّ) = الخارج من حركات التحويل في جدول الصناديق نفسه لكلّ شهر');

      // بالكمية (عقد 0043 ٥): الذرة الصفراء أكبر مبلغاً والنخالة أكبر كمية.
      t.same(
        R.nov.sections.sales.slice(-2),
        ['وأكثر ما بيع: ذرة صفراء (50 كغم، 100,000 دينار) ونخالة (200 كغم، 80,000 دينار).', 'وبالكمية: نخالة (200 كغم) وذرة صفراء (50 كغم).'],
        'المبيعات: أكثرها بالمبلغ ثمّ «وبالكمية» بترتيبها حين خالفه',
      );

      // الغاز والكاز (عقد 0043 ٦): المسجَّل صفراً «صفراً»، ويومٌ لم يُسجَّل فيه شيء لا يُذكر فيه.
      const fuel = (r) => (r.sections.broiler ?? []).filter((x) => x.includes('الغاز') || x.includes('الكاز'));
      t.same([fuel(R.nov), fuel(R.d15), fuel(R.d13)], [['وسُجّل الغاز والكاز صفراً.'], ['وسُجّل الغاز والكاز صفراً.'], []],
        'قاعة الصفر: الشهر ويوم 15 «وسُجّل الغاز والكاز صفراً»، ويوم 13 بلا تسجيل لا جملة');
    } finally {
      delete globalThis.__storyDb;
    }
  });
}
