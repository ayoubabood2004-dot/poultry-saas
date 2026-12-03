// ترتيب القاعات بيد المستخدم ودفتر المادّة شهراً بشهر (0041؛ رسالة الزبون الصوتية وصوره الثلاث 2026-11-30 وكلمة المالك؛ DECISIONS 2026-12-03؛ العقد
// docs/plans/0041/contract-0041.md القسم «القاعدة»):
// (١) مفتاح الترتيب الطبيعيّ: ة/ه وأشكال الألف والياء حرف واحد، والأرقام الهندية والفارسية غربية، و«قاعه 5» قبل «قاعه 44»، والتطويل والتشكيل والفراغات،
//     واللاتيني بقائمة صريحة، والسلسلة الأطول من 12 خانة كما هي؛
// (٢) ترتيب القاعات: الترتيب الطبيعيّ قبل أيّ حفظ في site_hall_order وflocks_overview وhalls_day، والحفظ بشرط القائمة التي رآها الكاتب وكلّ رفض بترتيب
//     set_store_order (0040)، والإعادة بلا كتابة، والقاعة المضافة بعد الترتيب (آخر القائمة) والمحذوفة (تبقى في القائمة ويتجاهلها القرّاء)، والحقل الآخر
//     بترتيبه الطبيعيّ؛ وجلستان حقيقيتان (order_changed أوّل مرّة بلا صفّ وبعدها بصفّ، والترتيب نفسه نجاح) وضابطهما قراءة القائمة قبل القفل؛
//     وverify_hall_order بضابطه؛
// (٣) دفتر المادّة: رصيد أوّل الشهر وآخره = مجموع الحركات وprivate.stock_at، وكلّ شهر يبدأ بما انتهى به الذي قبله، والمجموع، وسطر واحد لإنتاج سحب من
//     دفعتين، والملغى يغيب (ولو عبر شهرين) ويظهر بـp_voided، وكلّ نوع بحقوله والباقي null، والنطاق وfuture_month وbad_month؛ وبيان الإنتاج بكمية الدفعة؛
// (٤) طفرات تكسر كلّ قاعدة فيفشل فحصها.
// منشأة هذا الملفّ: المعرّفات d4141000 والهواتف 964770414100+، والمنشأة الثانية بالمعرّفات d4141000-…-0000000009xx والهواتف 96477041419+.
// وعيّنات القاعدة الحقيقية للشاشات: HALL_ORDER_SAMPLES_OUT=1 يكتب scripts/tests/fixtures/hall-order-0041.json وitem-ledger-0041.json.
import { writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { call, makeOrg, uid } from './ledger-kit.mjs';
import { mutant } from './purchase-kit.mjs';
import { creditReturn, postReturn, returnDraft } from './return-kit.mjs';
import { postedOpening } from './stock-kit.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const FIXTURES = path.join(ROOT, 'scripts', 'tests', 'fixtures');
const TODAY = '2026-12-03';
const id = (n) => `d4141000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const phone = (n) => `96477041410${String(n).padStart(2, '0')}`;
const otherId = (n) => `d4141000-0000-4000-8000-0000000009${String(n).padStart(2, '0')}`;
const otherPhone = (n) => `96477041419${String(n).padStart(2, '0')}`;

const ORDER = 'select public.set_hall_order($1, $2::uuid[], $3::uuid[]) as v';
const SITE = 'select public.site_hall_order($1) as v';
const LEDGER = 'select public.item_ledger($1, $2, $3::date, $4) as v';
const CR = 'select public.create_recipe($1, $2, $3, $4, $5, $6::jsonb, $7::jsonb, $8) as v';
const PB = 'select public.produce_batch($1, $2, $3, $4, $5::jsonb, $6, $7, $8, $9, $10, $11, $12, $13) as v';
const CLOSE = 'select public.close_flock($1, $2, $3, $4, $5, $6, $7::jsonb, $8, $9::jsonb, $10, $11) as v';
const SIG = {
  order: 'public.set_hall_order(uuid, uuid[], uuid[])',
  key: 'private.natural_key(text)',
  overview: 'public.flocks_overview()',
  hallsDay: 'public.halls_day(date)',
  ledger: 'public.item_ledger(uuid, uuid, date, boolean)',
  inScopeSite: 'public.in_scope_site(uuid)',
  inScopeWh: 'public.in_scope_wh(uuid)',
};
const NEW_ORDER = 'order by array_position(o.hall_ids, h.id) nulls last, private.natural_key(h.name) collate "C", h.id)';
const ROW_KEYS = ['balance', 'category', 'doc', 'doc_id', 'hall', 'in', 'kind', 'note', 'on', 'other_item', 'out', 'party', 'reason', 'recipe', 'reversal', 'store', 'voided'];
const LEDGER_KEYS = ['closing', 'in_total', 'item', 'month', 'more', 'next', 'opening', 'out_total', 'prev', 'rows', 'today', 'voided', 'warehouse'];

/** مفاتيح كلّ كائن بترتيب ثابت (jsonb يرتّبها بالطول ثمّ بالبايت). */
const sorted = (v) => (Array.isArray(v) ? v.map(sorted) : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, sorted(v[k])])) : v ?? null);
/** رقم الكمية نصّاً بثلاث مراتب (كما يرسلها القارئ). */
const q3 = (n) => (n === null ? null : Number(n).toFixed(3));

export default async function (t, db) {
  await db.setToday(TODAY, () => scenario(t, db));
}

async function scenario(t, db) {
  const same = (actual, expected, label) => t.same(sorted(actual), sorted(expected), label);
  const section = async (name, fn) => {
    try {
      await fn();
    } catch (error) {
      t.ok(false, `${name}: رمى ${error.stack ?? error.message}`);
    }
  };
  const G = await makeOrg(db, {
    name: 'مزرعة الترتيب والدفتر',
    id,
    phone,
    roles: [
      ['owner', 'owner'],
      ['manager', 'manager'],
      ['keeper', 'storekeeper'],
      ['worker', 'hall_worker', ['broiler']],
      ['viewer', 'viewer'],
    ],
  });
  const { users: U, divisions: D, org } = G;
  const other = await makeOrg(db, { name: 'منشأة الترتيب الأخرى', id: otherId, phone: otherPhone, roles: [['owner', 'owner']] });
  const guest = id(60);
  await db.admin('insert into auth.users (id, phone, phone_confirmed_at) values ($1, $2, now())', [guest, phone(60)]);
  const one = async (user, sql, params) => {
    const result = await call(db, user, sql, params);
    if (!result.ok) throw new Error(`${sql}: ${result.code} ${result.hint}`);
    return result.value;
  };
  const code = (result) => (result.ok ? 'ok' : result.code);
  const scalar = async (sql, params = []) => Object.values((await db.admin(sql, params)).rows[0] ?? {})[0];
  const at = (on, fn) => db.setToday(on, fn);
  const W = Object.fromEntries((await db.admin('select kind, id from public.warehouses where org_id = $1', [org])).rows.map((r) => [r.kind, r.id]));
  const millSite = await scalar('select site_id from public.warehouses where id = $1', [W.raw]);
  const OW = Object.fromEntries((await db.admin('select kind, id from public.warehouses where org_id = $1', [other.org])).rows.map((r) => [r.kind, r.id]));
  const otherSite = await one(other.users.owner, "insert into public.sites (division_id, name, kind) values ($1, 'حقل المنشأة الأخرى', 'farm') returning id", [other.divisions.broiler]);
  const otherItem = await one(other.users.owner, "insert into public.items (name, kind, base_unit) values ('ذره', 'raw', 'kg') returning id");
  const samples = { order: { refusals: {} }, ledger: { refusals: {} } };

  // ── ١) مفتاح الترتيب الطبيعيّ ──────────────────────────────────────────────────────────────────────────────────────
  await section('مفتاح الترتيب الطبيعيّ', async () => {
    const keys = (names) => db.asOwner(async (oq) => (await oq('select private.natural_key(x.n) as k from unnest($1::text[]) with ordinality as x(n, i) order by x.i', [names])).rows.map((r) => r.k));
    same(
      await keys(['قاعه 5', 'قاعة 7', 'قاعه 7', 'قاعه ٥', 'قاعه ۵', '  قاعه   05 ', 'قـاعَة 5', 'أإآٱ', 'مبنى', 'Hall B2', '1234567890123', 'قاعة 10', 'قاعه سيد صفاء']),
      ['قاعه 000000000005', 'قاعه 000000000007', 'قاعه 000000000007', 'قاعه 000000000005', 'قاعه 000000000005', 'قاعه 000000000005', 'قاعه 000000000005',
        'اااا', 'مبني', 'hall b000000000002', '1234567890123', 'قاعه 000000000010', 'قاعه سيد صفاء'],
      'natural_key: ة ← ه، والأرقام الهندية والفارسية غربية، والفراغات والصفر البادئ والتطويل والتشكيل لا تفرّق، وأشكال الألف والياء حرف واحد، واللاتيني صغير، وكلّ سلسلة أرقام 12 خانة والأطول كما هي',
    );
    t.eq(await db.asOwner(async (oq) => (await oq('select private.natural_key(null) as k')).rows[0].k), null, 'natural_key(null) = null');
    const order = await db.asOwner(async (oq) => (await oq('select array_agg(x.n order by private.natural_key(x.n) collate "C", x.n collate "C") as v from unnest($1::text[]) as x(n)',
      [['قاعة 7', 'قاعه 1', 'قاعه 4', 'قاعه 5', 'قاعه 6', 'قاعه سيد صفاء', 'قاعه 44', 'قاعه ٣', 'قاعة 10', 'قاعة 9']])).rows[0].v);
    same(order, ['قاعه 1', 'قاعه ٣', 'قاعه 4', 'قاعه 5', 'قاعه 6', 'قاعة 7', 'قاعة 9', 'قاعة 10', 'قاعه 44', 'قاعه سيد صفاء'],
      'الترتيب بالمفتاح: «قاعة 7» بالتاء المربوطة بين «قاعه 6» و«قاعه 44»، و5 قبل 44 و9 قبل 10، و«قاعه ٣» الهندية في مكان 3، والأسماء بلا رقم بعدها');
  });

  // ── البذرة: الحقول والقاعات كحقل الزبون، وحقل بيض، وحقل للسباق، وحقل مؤرشف ─────────────────────────────────────────────
  const site = (division, name) => one(U.owner, "insert into public.sites (division_id, name, kind) values ($1, $2, 'farm') returning id", [D[division], name]);
  const S = { broiler: await site('broiler', 'حقل لحم'), layer: await site('layer', 'حقل البيض'), race: await site('broiler', 'حقل السباق'), gone: await site('broiler', 'حقل مؤرشف') };
  await one(U.owner, 'update public.sites set archived_at = now() where id = $1 returning id', [S.gone]);
  const H = {};
  const NAME = {};
  const hall = async (key, siteId, name) => {
    H[key] = await one(U.owner, 'insert into public.halls (site_id, name) values ($1, $2) returning id', [siteId, name]);
    NAME[H[key]] = name;
  };
  for (const [key, name] of [['h7', 'قاعة 7'], ['h1', 'قاعه 1'], ['h4', 'قاعه 4'], ['h5', 'قاعه 5'], ['h6', 'قاعه 6'], ['saad', 'قاعه سيد صفاء']]) await hall(key, S.broiler, name);
  for (const [key, name] of [['l44', 'قاعه 44'], ['l5', 'قاعه 5'], ['l3', 'قاعه ٣']]) await hall(key, S.layer, name);
  for (const [key, name] of [['r1', 'قاعة أ'], ['r2', 'قاعة ب'], ['r3', 'قاعة ج']]) await hall(key, S.race, name);
  const names = (ids) => ids.map((x) => NAME[x] ?? x);

  // ── البذرة: الذرة في المعمل من أكتوبر إلى اليوم ─────────────────────────────────────────────────────────────────────
  // أكتوبر: رصيد افتتاح 1,000. نوفمبر: شراءان (61,298 ثمّ 11,965 بملاحظة) = 73,263، وإنتاجان (3,000 من دفعتين لخلطة 5 طنّ، و1,100 لخلطة 1.55 طنّ)، وبيع
  // 2,000 بملاحظة، وصرف 500 لـ«قاعه 4»، ونقل 1,000 إلى المخزن الثاني، وإنتاج 500 أُلغي في اليوم التالي، وشراء 300 يوم 30 أُلغي في ديسمبر. ديسمبر: مرتجع
  // 100 للمورّد، وتحويل 200 إلى جريش، وصرف 50 تلفاً بملاحظة، وإرجاع 100 من «قاعه 4» عند إغلاق دورتها، وجرد بنقص 10.
  const item = (name, kind) => one(U.owner, "insert into public.items (name, kind, base_unit) values ($1, $2, 'kg') returning id", [name, kind]);
  const I = { corn: await item('ذره', 'raw'), soy: await item('صويا', 'raw'), grits: await item('جريش ذرة', 'raw'), red: await item('علف جرش بياض احمر', 'feed'), m1: await item('علف م/1', 'feed') };
  W.raw2 = await one(U.owner, "insert into public.warehouses (division_id, site_id, name, kind) values ($1, $2, 'مخزن المواد الثاني', 'raw') returning id", [D.feed_mill, millSite]);
  const supplier = await one(U.owner, "insert into public.parties (name, is_supplier) values ('ادخال البيانات', true) returning id");
  const customer = await one(U.owner, "insert into public.parties (name, is_customer) values ('زبون الذرة', true) returning id");
  const damage = await one(U.owner, "insert into public.expense_categories (name) values ('تلف') returning id");
  const R = { red: { id: id(101), version: id(102) }, m1: { id: id(103), version: id(104) } };
  for (const [recipe, name, output] of [[R.red, 'جرش بياض احمر', I.red], [R.m1, 'م/1', I.m1]]) {
    await one(U.manager, CR, [recipe.id, recipe.version, name, output, null, JSON.stringify([{ item_id: I.corn }, { item_id: I.soy }]), '[]', true]);
  }
  const DOC = {};
  const F = {};
  const buy = (itemId, qty, price, on, receipt = uid()) =>
    one(U.owner, "select public.record_purchase($1, $2, $3, $4, $5, $6, $7, $8, null, 'credit', null, $9) as v", [uid(), receipt, uid(), itemId, supplier, on, qty, price, W.raw]);
  const produce = (batch, recipe, lines, on, note) =>
    one(U.manager, PB, [batch, recipe.id, recipe.version, W.raw, JSON.stringify(lines.map(([itemId, qty]) => ({ item_id: itemId, qty: String(qty) }))), null, false, on, null, null, null, note, uid()]);
  const openFlock = async (hallId, on, birds) => (await one(U.owner, 'select public.open_flock($1, $2, $3, 0, null, $4) as v', [hallId, on, birds, uid()])).flock_id;
  await section('بذرة الدفتر', async () => {
    await at('2026-10-20', () => postedOpening(db, U.owner, W.raw, '2026-10-20', [{ item: I.corn, qty: 1000, value: '400000.00' }]));
    DOC.opening = await scalar("select doc_id from public.stock_moves where item_id = $1 and doc_kind = 'opening'", [I.corn]);
    await at('2026-11-15', async () => {
      DOC.a = id(110);
      await buy(I.corn, 61298, '450', '2026-11-15', DOC.a);
      await buy(I.soy, 20000, '900', '2026-11-15');
    });
    await at('2026-11-16', async () => {
      DOC.b = id(111);
      DOC.bLine = id(112);
      await db.asUser(U.owner, async (q) => {
        await q("insert into public.receipts (id, party_id, warehouse_id, received_on, note) values ($1, $2, $3, '2026-11-16', 'دفعة الحصاد الثانية')", [DOC.b, supplier, W.raw]);
        await q('insert into public.receipt_lines (id, doc_id, item_id, qty_in_unit) values ($1, $2, $3, 11965)', [DOC.bLine, DOC.b, I.corn]);
        await q('insert into public.receipt_line_amounts (line_id, line_total) values ($1, 5384250)', [DOC.bLine]);
      }, { commit: true });
      await one(U.owner, 'select public.post_receipt($1, (select version from public.receipts where id = $1), $2) as v', [DOC.b, uid()]);
    });
    await at('2026-11-20', async () => {
      F.h4 = await openFlock(H.h4, '2026-11-20', 5000);
    });
    await at('2026-11-21', () => produce((DOC.p1 = id(120)), R.red, [[I.corn, 3000], [I.soy, 2000]], '2026-11-21', 'وجبة الصباح'));
    await at('2026-11-22', () => produce((DOC.p2 = id(121)), R.m1, [[I.corn, 1100], [I.soy, 450]], '2026-11-22', null));
    await at('2026-11-25', async () => {
      DOC.sale = id(122);
      await one(U.owner, 'select public.record_sale_v2($1, $2, $3, $4, $5, $6::jsonb, $7, $8::jsonb, $9) as v', [uid(), DOC.sale, W.raw, customer, '2026-11-25',
        JSON.stringify([{ line_id: uid(), item_id: I.corn, unit_id: null, qty: '2000', unit_price: '600', discount: '0' }]), 0, '[]', 'بيع للمزرعة المجاورة']);
      F.h1 = await openFlock(H.h1, '2026-11-25', 8000);
    });
    await at('2026-11-26', async () => {
      DOC.issue = id(123);
      await one(U.keeper, 'select public.record_flock_issue($1, $2, $3, $4, $5, $6, $7, $8) as v', [uid(), DOC.issue, uid(), F.h4, I.corn, 500, '2026-11-26', W.raw]);
    });
    await at('2026-11-27', async () => {
      DOC.transfer = id(124);
      await one(U.keeper, 'select public.record_transfer($1, $2, $3, $4, $5, $6, $7, $8) as v', [uid(), DOC.transfer, uid(), I.corn, 1000, W.raw, W.raw2, '2026-11-27']);
    });
    await at('2026-11-28', () => produce((DOC.p3 = id(125)), R.red, [[I.corn, 500], [I.soy, 300]], '2026-11-28', 'وجبة تجريبية'));
    await at('2026-11-29', () => one(U.manager, 'select public.void_production($1, $2, $3) as v', [DOC.p3, 'خطأ في الوزن', uid()]));
    await at('2026-11-30', () => buy(I.corn, 300, '450', '2026-11-30', (DOC.c = id(126))));
    await at('2026-12-01', async () => {
      await one(U.manager, 'select public.void_receipt($1, $2, $3) as v', [DOC.c, 'شراء مكرّر', uid()]);
      const draft = await returnDraft(db, U.keeper, { receipt: DOC.b, on: '2026-12-01', lines: [{ receiptLine: DOC.bLine, qty: 100 }] });
      const version = await creditReturn(db, U.owner, draft, [45000]);
      const posted = await postReturn(db, U.owner, draft.id, version);
      if (!posted.ok) throw new Error(`مرتجع ما انرحّل: ${posted.code} ${posted.hint}`);
      DOC.ret = draft.id;
      DOC.conversion = id(127);
      await one(U.keeper, 'select public.record_conversion($1, $2, $3, $4, $5, $6, $7, $8, $9) as v', [uid(), DOC.conversion, I.corn, 200, I.grits, 200, '2026-12-01', W.raw, W.raw]);
    });
    await at('2026-12-02', async () => {
      DOC.use = id(128);
      await db.asUser(U.keeper, async (q) => {
        await q("insert into public.stock_uses (id, warehouse_id, category_id, used_on, note) values ($1, $2, $3, '2026-12-02', 'تلف بالرطوبة')", [DOC.use, W.raw, damage]);
        await q('insert into public.stock_use_lines (doc_id, item_id, qty_in_unit) values ($1, $2, 50)', [DOC.use, I.corn]);
      }, { commit: true });
      await one(U.keeper, "select public.post_stock_use($1, (select version from public.stock_uses where id = $1), public.preview_stock_use($1) ->> 'plan', $2) as v", [DOC.use, uid()]);
      const form = await one(U.manager, 'select public.flock_close_form($1) as v', [F.h4]);
      await one(U.manager, CLOSE, [uid(), id(129), F.h4, '2026-12-02', form.flock.live, form.sales.birds, JSON.stringify(form.items.map((x) => ({ item_id: x.item_id, qty: x.pool_qty }))),
        'بيعت خارج النظام', JSON.stringify([{ item_id: I.corn, qty: '100', action: 'return', warehouse_id: W.raw }]), null, form.plan]);
      DOC.back = await scalar('select id from public.flock_returns where close_id = $1', [id(129)]);
    });
    const system = Number(await scalar('select qty from public.stock_balances where item_id = $1 and warehouse_id = $2', [I.corn, W.raw]));
    DOC.count = id(130);
    await db.asUser(U.manager, async (q) => {
      await q('insert into public.stock_counts (id, warehouse_id, counted_on) values ($1, $2, $3)', [DOC.count, W.raw, TODAY]);
      await q('insert into public.stock_count_lines (doc_id, item_id, counted_qty) values ($1, $2, $3)', [DOC.count, I.corn, system - 10]);
    }, { commit: true });
    const countVersion = async () => scalar('select version from public.stock_counts where id = $1', [DOC.count]);
    await one(U.manager, 'select public.submit_count($1, $2, $3) as v', [DOC.count, await countVersion(), uid()]);
    await one(U.manager, "update public.stock_count_lines set reason = 'فرق الفحص', reason_diff = diff, reason_expired_diff = expired_diff where doc_id = $1 returning id", [DOC.count]);
    await one(U.manager, "select public.post_count($1, $2, public.preview_count($1) ->> 'plan', $3) as v", [DOC.count, await countVersion(), uid()]);
    t.same([system, Number(await scalar('select qty from public.stock_balances where item_id = $1 and warehouse_id = $2', [I.corn, W.raw]))], [66413, 66403],
      'البذرة: الذرة في مخزن المواد 66,413 قبل الجرد و66,403 بعده');
  });

  // ── ٢) ترتيب القاعات ───────────────────────────────────────────────────────────────────────────────────────────────
  const listOf = async (user, siteId) => (await one(user, SITE, [siteId])).halls.map((h) => h.id);
  const overviewOf = async (user, siteId) => ((await one(user, 'select public.flocks_overview() as v', [])).sites.find((s) => s.id === siteId)?.halls ?? []).map((h) => h.id);
  const dayOf = async (user, siteId, on = TODAY) => ((await one(user, 'select public.halls_day($1) as v', [on])).sites.find((s) => s.id === siteId)?.halls ?? []).map((h) => h.hall_id);
  const NATURAL = [H.h1, H.h4, H.h5, H.h6, H.h7, H.saad];
  const LAYER = [H.l3, H.l5, H.l44];
  const WANTED = [H.saad, H.h7, H.h1, H.h4, H.h5, H.h6];
  const refusal = (key, result) => {
    if (!result.ok) samples.order.refusals[key] = { code: result.code, hint: result.hint };
    return code(result);
  };
  await section('ترتيب القاعات', async () => {
    const shape = await one(U.viewer, SITE, [S.broiler]);
    same(Object.keys(shape).sort(), ['can_arrange', 'halls', 'site_id', 'site_name'], 'site_hall_order: المفاتيح كما في العقد');
    same([shape.site_id, shape.site_name, shape.can_arrange, Object.keys(shape.halls[0]).sort()], [S.broiler, 'حقل لحم', true, ['id', 'name']],
      'site_hall_order: الحقل باسمه، وcan_arrange للمشاهد (flock.manage لكلّ عضو منذ 0034)، وكلّ قاعة بمعرّفها واسمها');
    samples.order.site_hall_order_natural = shape;
    same(names(await listOf(U.viewer, S.broiler)), names(NATURAL), 'قبل أيّ ترتيب: «قاعه 1، 4، 5، 6» ثمّ «قاعة 7» برقمها (لا أوّلاً بنقطة الشفرة) ثمّ «قاعه سيد صفاء»');
    same(names(await overviewOf(U.worker, S.broiler)), names(NATURAL), 'وجدول الحقل (flocks_overview) بالترتيب نفسه');
    same(names(await dayOf(U.worker, S.broiler)), names(NATURAL), 'والتقرير اليوميّ (halls_day) بالترتيب نفسه');
    same([names(await listOf(U.viewer, S.layer)), names(await overviewOf(U.viewer, S.layer)), names(await dayOf(U.viewer, S.layer))], [names(LAYER), names(LAYER), names(LAYER)],
      'حقل البيض: «قاعه ٣» الهندية ثمّ «قاعه 5» ثمّ «قاعه 44» في القرّاء الثلاثة');
    t.eq(Number(await scalar('select count(*) from public.hall_orders where org_id = $1', [org])), 0, 'القراءة لا تكتب صفّ ترتيب');

    const saved = await call(db, U.keeper, ORDER, [S.broiler, WANTED, NATURAL]);
    same([code(saved), saved.value], ['ok', { site_id: S.broiler, count: 6, version: 2 }], 'الأمين يرتّب: «قاعه سيد صفاء» و«قاعة 7» أوّلاً (كلمة الزبون: «خليلي قابلية الترتيب بالقاعات سهل»)');
    samples.order.set_hall_order = saved.value;
    same(names(await listOf(U.viewer, S.broiler)), names(WANTED), 'site_hall_order بالترتيب المحفوظ');
    same(names(await overviewOf(U.worker, S.broiler)), names(WANTED), 'وجدول الحقل بالترتيب المحفوظ');
    same(names(await dayOf(U.worker, S.broiler)), names(WANTED), 'والتقرير اليوميّ بالترتيب المحفوظ');
    same(names(await dayOf(U.worker, S.broiler, '2026-11-26')), names(WANTED), 'والتقرير اليوميّ ليوم مضى بالترتيب المحفوظ نفسه');
    same(names(await listOf(U.viewer, S.layer)), names(LAYER), 'وحقل البيض بترتيبه الطبيعيّ كما هو (الترتيب لكلّ حقل)');
    samples.order.site_hall_order = await one(U.keeper, SITE, [S.broiler]);
    samples.order.site_hall_order_layer = await one(U.keeper, SITE, [S.layer]);
    samples.order.flocks_overview = await one(U.keeper, 'select public.flocks_overview() as v', []);

    const again = await call(db, U.keeper, ORDER, [S.broiler, WANTED, NATURAL]);
    same([code(again), again.value?.version, Number(await scalar('select version from public.hall_orders where site_id = $1', [S.broiler]))], ['ok', 2, 2],
      'الإعادة بعد جواب ضاع (الترتيب نفسه بالقائمة القديمة): نجاح بلا كتابة، والنسخة 2 كما هي');
    t.eq(refusal('order_changed', await call(db, U.manager, ORDER, [S.broiler, [H.h1, H.h4, H.h5, H.h6, H.h7, H.saad], NATURAL])), 'order_changed',
      'ترتيب بُني على قائمة قديمة رتّبها جهاز آخر: order_changed');
    t.ok(samples.order.refusals.order_changed?.hint.includes('«حقل لحم»'), 'وتلميحه يسمّي الحقل');
    same([
      refusal('halls_required', await call(db, U.manager, ORDER, [S.broiler, null, WANTED])),
      code(await call(db, U.manager, ORDER, [S.broiler, WANTED, null])),
      refusal('halls_required_partial', await call(db, U.manager, ORDER, [S.broiler, WANTED.slice(0, 5), WANTED])),
    ], ['halls_required', 'halls_required', 'halls_required'], 'بلا ترتيب، أو بلا ما رآه، أو ترتيب لا يشمل كلّ قاعات الحقل: halls_required');
    same([
      refusal('hall_not_found_null', await call(db, U.manager, ORDER, [S.broiler, [...WANTED.slice(0, 5), null], WANTED])),
      refusal('hall_not_found', await call(db, U.manager, ORDER, [S.broiler, [...WANTED.slice(0, 5), H.l5], WANTED])),
      code(await call(db, U.manager, ORDER, [S.broiler, [...WANTED.slice(0, 5), uid()], WANTED])),
    ], ['hall_not_found', 'hall_not_found', 'hall_not_found'], 'معرّف فارغ، وقاعة من حقل آخر، ومعرّف لا قاعة له: hall_not_found');
    t.eq(refusal('duplicate_hall', await call(db, U.manager, ORDER, [S.broiler, [H.saad, H.saad, H.h1, H.h4, H.h5, H.h6], WANTED])), 'duplicate_hall', 'قاعة مكرّرة: duplicate_hall');
    same([
      refusal('site_not_found', await call(db, U.manager, ORDER, [uid(), [], []])),
      code(await call(db, U.manager, ORDER, [otherSite, [], []])),
      refusal('site_not_farm', await call(db, U.manager, ORDER, [millSite, [], []])),
      code(await call(db, U.manager, ORDER, [S.gone, [], []])),
      code(await call(db, U.manager, SITE, [uid()])),
      code(await call(db, U.manager, SITE, [otherSite])),
      code(await call(db, U.manager, SITE, [millSite])),
      code(await call(db, U.manager, SITE, [S.gone])),
    ], Array(8).fill('site_not_found'), 'حقل غير موجود، وحقل منشأة أخرى، وموقع المعمل، وحقل مؤرشف: site_not_found في الكاتب والقارئ');
    same([code(await call(db, guest, ORDER, [S.broiler, WANTED, WANTED])), code(await call(db, guest, SITE, [S.broiler]))], ['forbidden', 'forbidden'], 'من بلا منشأة: forbidden');
    await mutant(db, U.manager, [[SIG.inScopeSite, [['  select exists (', '  select false and exists (']]]], async ({ attempt }) => {
      const read = await attempt(U.manager, async (q) => (await q(SITE, [S.broiler])).rows[0].v);
      const write = await attempt(U.manager, async (q) => (await q(ORDER, [S.broiler, WANTED, WANTED])).rows[0].v);
      same([read.code, write.code], ['out_of_scope', 'out_of_scope'], 'خارج النطاق (لا يقع بعد 0034 لعضو في منشأته؛ داخل معاملة ترجع ودالّة النطاق تقول لا): out_of_scope في القارئ والكاتب');
    });

    // قاعة أُضيفت بعد الترتيب: آخر القائمة، والترتيب المبنيّ قبلها order_changed، والناقص منها halls_required.
    await hall('h2', S.broiler, 'قاعه 2');
    const seven = [...WANTED, H.h2];
    same([names(await listOf(U.viewer, S.broiler)), names(await overviewOf(U.viewer, S.broiler)), names(await dayOf(U.viewer, S.broiler))], [names(seven), names(seven), names(seven)],
      'قاعة أُضيفت بعد الترتيب: بعده في آخر القائمة (القرّاء الثلاثة)');
    same([
      code(await call(db, U.manager, ORDER, [S.broiler, [H.h7, H.saad, H.h1, H.h4, H.h5, H.h6], WANTED])),
      code(await call(db, U.manager, ORDER, [S.broiler, WANTED, seven])),
    ], ['order_changed', 'halls_required'], 'وترتيب بُني قبلها: order_changed، وترتيب بلاها على القائمة الجديدة: halls_required');
    const withTwo = [H.saad, H.h7, H.h1, H.h2, H.h4, H.h5, H.h6];
    same((await call(db, U.worker, ORDER, [S.broiler, withTwo, seven])).value, { site_id: S.broiler, count: 7, version: 3 }, 'عامل القاعة يضعها في مكانها: النسخة 3');
    // قاعة حُذفت بعد الترتيب: تبقى في القائمة المحفوظة ويتجاهلها القرّاء والكاتب.
    await one(U.owner, 'update public.halls set archived_at = now() where id = $1 returning id', [H.h6]);
    const six = withTwo.filter((x) => x !== H.h6);
    same([names(await listOf(U.viewer, S.broiler)), names(await overviewOf(U.viewer, S.broiler)), names(await dayOf(U.viewer, S.broiler))], [names(six), names(six), names(six)],
      'قاعة حُذفت بعد الترتيب: تغيب من القرّاء الثلاثة والباقي بترتيبه');
    same((await db.admin('select hall_ids::text[] as ids from public.hall_orders where site_id = $1', [S.broiler])).rows[0].ids, withTwo, 'وتبقى في القائمة المحفوظة');
    t.eq(code(await call(db, U.manager, ORDER, [S.broiler, withTwo, six])), 'hall_not_found', 'والترتيب الذي يحملها: hall_not_found');
    same((await call(db, U.manager, ORDER, [S.broiler, six, six])).value?.version, 3, 'والترتيب الباقي نفسه: نجاح بلا كتابة');
    t.same(await db.asService(async (q) => (await q('select check_name, violations::int as v from public.verify_hall_order()')).rows), [{ check_name: 'hall_order_foreign', v: 0 }],
      'verify_hall_order صفر: القاعة المحذوفة بعد الترتيب ليست خرقاً');
  });

  // ── جلستان حقيقيتان ────────────────────────────────────────────────────────────────────────────────────────────────
  /** الجلسة waiter محبوسة على قفل تمسكه holder بعينها (pg_blocking_pids). */
  const blockedBy = async (waiter, holder, pending, ms = 5000) => {
    let done = false;
    pending.then(() => {
      done = true;
    });
    const until = Date.now() + ms;
    while (Date.now() < until) {
      if (done) return false;
      if ((await db.admin('select $1::int = any (pg_blocking_pids($2::int)) as b', [holder, waiter])).rows[0].b) return true;
      await new Promise((resolve) => setTimeout(resolve, 20));
    }
    return false;
  };
  const duel = async (first, second) => {
    const a = await db.session(first.user);
    const b = await db.session(second.user);
    try {
      const one1 = await a.run(ORDER, first.params);
      const pending = b.run(ORDER, second.params);
      const blocked = await blockedBy(b.pid, a.pid, pending);
      if (one1.ok) await a.commit();
      else await a.rollback();
      const two = await pending;
      if (two.ok) await b.commit();
      else await b.rollback();
      const out = (r) => (r.ok ? `ok:${r.rows[0].v.version}` : r.error);
      return { first: out(one1), blocked, second: out(two) };
    } finally {
      await a.rollback();
      await b.rollback();
    }
  };
  /** دالّة مثبَّتة بطفرة للجلستين، ثمّ تعود حرفاً (pg_get_functiondef). */
  const committedMutation = async (signature, pairs, fn) => {
    const original = (await db.admin('select pg_get_functiondef($1::regprocedure) as d', [signature])).rows[0].d;
    let broken = original;
    for (const [from, to] of pairs) {
      if (broken.split(from).length !== 2) throw new Error(`طفرة ${signature}: المرساة ليست مرّة واحدة: ${from}`);
      broken = broken.split(from).join(to);
    }
    await db.asOwner((oq) => oq(broken), null, { commit: true });
    try {
      return await fn();
    } finally {
      await db.asOwner((oq) => oq(original), null, { commit: true });
    }
  };
  await section('جلستان', async () => {
    const R1 = [H.r1, H.r2, H.r3];
    same(names(await listOf(U.owner, S.race)), names(R1), 'حقل السباق بترتيبه الطبيعيّ: أ ثمّ ب ثمّ ج');
    same(await duel({ user: U.owner, params: [S.race, [H.r3, H.r2, H.r1], R1] }, { user: U.manager, params: [S.race, [H.r2, H.r1, H.r3], R1] }),
      { first: 'ok:2', blocked: true, second: 'order_changed' },
      'أوّل ترتيب للحقل من جهازين بالقائمة نفسها: الثاني ينتظر صفّ الأوّل الجديد ثمّ order_changed (لا يكتب فوقه)');
    same(names(await listOf(U.owner, S.race)), names([H.r3, H.r2, H.r1]), 'والمحفوظ ترتيب الأوّل');
    same(await duel({ user: U.owner, params: [S.race, [H.r1, H.r3, H.r2], [H.r3, H.r2, H.r1]] }, { user: U.worker, params: [S.race, [H.r2, H.r3, H.r1], [H.r3, H.r2, H.r1]] }),
      { first: 'ok:3', blocked: true, second: 'order_changed' }, 'ومرّة ثانية والصفّ قائم: الثاني ينتظر قفل الصفّ ثمّ order_changed');
    same(await duel({ user: U.manager, params: [S.race, [H.r2, H.r1, H.r3], [H.r1, H.r3, H.r2]] }, { user: U.keeper, params: [S.race, [H.r2, H.r1, H.r3], [H.r1, H.r3, H.r2]] }),
      { first: 'ok:4', blocked: true, second: 'ok:4' }, 'والترتيب نفسه من جهازين: الثاني ينتظر ثمّ ينجح بلا كتابة (النسخة 4)');
    same(names(await listOf(U.owner, S.race)), names([H.r2, H.r1, H.r3]), 'والمحفوظ آخر ترتيب كُتب');
    // ضابط السباق: قراءة القائمة قبل قفل الصفّ (ما قُرئ قبل انتظار قفل قديم بعده) تكتب فوق ترتيب الجهاز الأوّل.
    const raced = await committedMutation(SIG.order, [
      ['  v_now := private.site_hall_ids(s.id);\n  if exists', '  if exists'],
      ['  insert into public.hall_orders (org_id, site_id)', '  v_now := private.site_hall_ids(s.id);\n  insert into public.hall_orders (org_id, site_id)'],
    ], () => duel({ user: U.owner, params: [S.race, [H.r3, H.r1, H.r2], [H.r2, H.r1, H.r3]] }, { user: U.manager, params: [S.race, [H.r1, H.r2, H.r3], [H.r2, H.r1, H.r3]] }));
    same(raced, { first: 'ok:5', blocked: true, second: 'ok:6' }, 'ضابط: القائمة تُقرأ قبل القفل فيكتب الثاني فوق الأوّل بلا order_changed، فيفشل فحص السباق');
  });

  // ── الثابت وطفرات الترتيب ──────────────────────────────────────────────────────────────────────────────────────────
  await section('الثابت وطفرات الترتيب', async () => {
    const verifyHall = async (q) => (await q('select check_name, violations::int as v from public.verify_hall_order()')).rows.map((r) => [r.check_name, r.v]);
    same(await db.asService(verifyHall), [['hall_order_foreign', 0]], 'verify_hall_order صفر');
    const broken = await db.asOwner(async (oq) => {
      await oq('update public.hall_orders set hall_ids = hall_ids || $1::uuid where site_id = $2', [H.l5, S.broiler]);
      const foreign = await verifyHall(oq);
      await oq('update public.hall_orders set hall_ids = hall_ids || $1::uuid where site_id = $2', [uid(), S.broiler]);
      return [foreign, await verifyHall(oq)];
    });
    same(broken, [[['hall_order_foreign', 1]], [['hall_order_foreign', 2]]], 'ضابط: قاعة من حقل آخر في القائمة خرق، ومعرّف لا قاعة له خرق ثانٍ');
    await t.rejects(db.asUser(U.owner, verifyHall), 'verify_hall_order ليست للواجهة', /permission denied/);
    // الطفرات: كلّ واحدة داخل معاملة ترجع تكسر قاعدة فيفشل فحصها.
    const current = await listOf(U.manager, S.broiler);
    await mutant(db, U.manager, [[SIG.order, [['  if v_now <> p_halls and v_now <> p_expected then', '  if false then']]]], async ({ attempt }) => {
      const r = await attempt(U.manager, async (q) => (await q(ORDER, [S.broiler, [...current].reverse(), WANTED])).rows[0].v);
      t.eq(r.ok, true, 'طفرة: بلا شرط القائمة يكتب ترتيب بُني على قائمة قديمة فوق ترتيب غيره، فيفشل فحص order_changed');
    });
    await mutant(db, U.manager, [[SIG.key, [["lpad(x.part[1], greatest(12, length(x.part[1])), '0')", 'x.part[1]']]]], async ({ attempt }) => {
      const r = await attempt(U.viewer, async (q) => (await q(SITE, [S.layer])).rows[0].v.halls.map((h) => h.id));
      same(names(r.value), names([H.l3, H.l44, H.l5]), 'طفرة: بلا تبطين الأرقام تأتي «قاعه 44» قبل «قاعه 5»، فيفشل فحص الترتيب الطبيعيّ');
    });
    await mutant(db, U.manager, [[SIG.overview, [[NEW_ORDER, 'order by h.name, h.id)']]]], async ({ attempt }) => {
      const r = await attempt(U.viewer, async (q) => (await q('select public.flocks_overview() as v')).rows[0].v.sites.find((s) => s.id === S.broiler).halls.map((h) => h.id));
      t.ok(r.ok && r.value[0] === H.h7, 'طفرة: جدول الحقل بالاسم يعيد «قاعة 7» أوّلاً ولا يتبع الترتيب المحفوظ، فيفشل فحصه');
    });
    await mutant(db, U.manager, [[SIG.hallsDay, [[`${NEW_ORDER} as halls`, 'order by h.name collate "C", h.id) as halls']]]], async ({ attempt }) => {
      const r = await attempt(U.viewer, async (q) => (await q('select public.halls_day($1) as v', [TODAY])).rows[0].v.sites.find((s) => s.id === S.broiler).halls.map((h) => h.hall_id));
      t.ok(r.ok && r.value[0] === H.h7, 'طفرة: التقرير اليوميّ بالاسم يعيد «قاعة 7» أوّلاً، فيفشل فحصه');
    });
  });

  // ── ٣) دفتر المادّة ─────────────────────────────────────────────────────────────────────────────────────────────────
  const ledger = (user, itemId, wh, month, voided) => call(db, user, LEDGER, [itemId, wh, month, voided]);
  const book = async (user, itemId, wh, month, voided) => {
    const result = await ledger(user, itemId, wh, month, voided);
    if (!result.ok) throw new Error(`item_ledger: ${result.code} ${result.hint}`);
    return result.value;
  };
  const brief = (v) => v.rows.map((r) => [r.on, r.kind, r.in, r.out, r.balance, r.reversal, r.voided]);
  /** الحركات الخام لـ(مادّة، مخزن): المجموع قبل يوم، وبلا الملغى (الأصل المعكوس والعكس). */
  const rawSum = async (itemId, wh, before, voided) => Number(await scalar(`select coalesce(sum(m.qty), 0) from public.stock_moves m
    where m.item_id = $1 and m.warehouse_id = $2 and m.moved_on < $3 and ($4 or (m.reverses_move_id is null and not exists (select 1 from public.stock_moves r where r.reverses_move_id = m.id)))`,
  [itemId, wh, before, voided]));
  await section('دفتر المادّة', async () => {
    const nov = await book(U.viewer, I.corn, W.raw, '2026-11-17', false);
    same(Object.keys(nov).sort(), LEDGER_KEYS, 'item_ledger: المفاتيح كما في العقد');
    same(Object.keys(nov.rows[0]).sort(), ROW_KEYS, 'وكلّ سطر بمفاتيحه كما في العقد');
    same([nov.item, nov.warehouse, nov.month, nov.today, nov.prev, nov.next, nov.voided, nov.more],
      [{ id: I.corn, name: 'ذره', base_unit: 'kg' }, { id: W.raw, name: 'مخزن المواد الأوّلية' }, '2026-11-01', TODAY, true, true, false, false],
      'رأس الدفتر: المادّة بوحدتها، والمخزن، وأوّل الشهر من يوم في وسطه، واليوم، وقبله حركة، وبعده شهر، وبلا الملغى');
    same(brief(nov), [
      ['2026-11-15', 'receipt', '61298.000', null, '62298.000', false, false],
      ['2026-11-16', 'receipt', '11965.000', null, '74263.000', false, false],
      ['2026-11-21', 'production', null, '3000.000', '71263.000', false, false],
      ['2026-11-22', 'production', null, '1100.000', '70163.000', false, false],
      ['2026-11-25', 'sale', null, '2000.000', '68163.000', false, false],
      ['2026-11-26', 'flock_issue', null, '500.000', '67663.000', false, false],
      ['2026-11-27', 'transfer', null, '1000.000', '66663.000', false, false],
    ], 'نوفمبر بلا الملغى: سطر لكلّ مستند بوارده أو صادره والرصيد بعده، والإنتاج الملغى وعكسه والشراء الملغى في ديسمبر غائبة');
    same([nov.opening, nov.in_total, nov.out_total, nov.closing], ['1000.000', '73263.000', '7600.000', '66663.000'],
      'رصيد أوّل الشهر 1,000 (افتتاح أكتوبر)، والوارد 73,263، والصادر 7,600، ورصيد آخر الشهر 66,663');
    const p1Moves = (await db.admin("select lot_id from public.stock_moves where doc_kind = 'production' and doc_id = $1 and item_id = $2 and warehouse_id = $3", [DOC.p1, I.corn, W.raw])).rows;
    same([p1Moves.length, new Set(p1Moves.map((m) => m.lot_id)).size, nov.rows.filter((r) => r.doc_id === DOC.p1).length], [2, 2, 1],
      'إنتاج سحب 3,000 من دفعتين (الافتتاح 1,000 والشراء الأوّل 2,000): حركتان في المخزون وسطر واحد في الدفتر');
    const docNo = async (table, docId) => scalar(`select doc_no from public.${table} where id = $1`, [docId]);
    const byDoc = (v, docId, reversal = false) => v.rows.find((r) => r.doc_id === docId && r.reversal === reversal);
    const NULLS = { party: null, recipe: null, hall: null, store: null, other_item: null, category: null, reason: null, note: null };
    const fields = (row) => (row ? Object.fromEntries(Object.keys(NULLS).map((k) => [k, row[k]])) : null);
    same([byDoc(nov, DOC.a).doc, fields(byDoc(nov, DOC.a))], [await docNo('receipts', DOC.a), { ...NULLS, party: { id: supplier, name: 'ادخال البيانات' } }],
      'الشراء: رقمه، والمورّد بمعرّفه واسمه، والباقي null (شراء الخطوة الواحدة بلا ملاحظة)');
    same(fields(byDoc(nov, DOC.b)), { ...NULLS, party: { id: supplier, name: 'ادخال البيانات' }, note: 'دفعة الحصاد الثانية' }, 'والشراء بورقته: ملاحظته المكتوبة');
    same([byDoc(nov, DOC.p1).doc, fields(byDoc(nov, DOC.p1))],
      [await docNo('production_batches', DOC.p1), { ...NULLS, recipe: { name: 'جرش بياض احمر', batch_kg: '5000.000', output: false }, note: 'وجبة الصباح' }],
      'الإنتاج: رقم الدفعة، والخلطة باسمها وكمية دفعتها 5,000 كغم، واستهلاك لا ناتج، وملاحظة الدفعة');
    same(fields(byDoc(nov, DOC.p2)), { ...NULLS, recipe: { name: 'م/1', batch_kg: '1550.000', output: false } }, 'والإنتاج الثاني بخلطة «م/1» ودفعة 1,550 كغم بلا ملاحظة');
    same([byDoc(nov, DOC.sale).doc, fields(byDoc(nov, DOC.sale))], [await docNo('sales_invoices', DOC.sale), { ...NULLS, party: { id: customer, name: 'زبون الذرة' }, note: 'بيع للمزرعة المجاورة' }],
      'البيع: رقم الفاتورة، والزبون، وملاحظتها');
    same([byDoc(nov, DOC.issue).doc, fields(byDoc(nov, DOC.issue))],
      [await docNo('flock_issues', DOC.issue), { ...NULLS, hall: { id: H.h4, name: 'قاعه 4', site: 'حقل لحم', kind: 'broiler' } }],
      'الصرف لقاعة: رقمه، والقاعة بحقلها ونوع قسمها (لا ملاحظة للصرف لفوج)');
    same([byDoc(nov, DOC.transfer).doc, fields(byDoc(nov, DOC.transfer))], [await docNo('transfers', DOC.transfer), { ...NULLS, store: { id: W.raw2, name: 'مخزن المواد الثاني' } }],
      'النقل: رقمه، والمخزن الآخر');

    const novAll = await book(U.keeper, I.corn, W.raw, '2026-11-01', true);
    same(brief(novAll).slice(7), [
      ['2026-11-28', 'production', null, '500.000', '66163.000', false, true],
      ['2026-11-29', 'production', '500.000', null, '66663.000', true, false],
      ['2026-11-30', 'receipt', '300.000', null, '66963.000', false, true],
    ], 'بالملغى: الإنتاج الملغى «ملغى» وعكسه في اليوم التالي، والشراء الذي أُلغي في ديسمبر «ملغى» في نوفمبر');
    same(brief(novAll).slice(0, 7), brief(nov), 'والباقي كما هو بلا الملغى');
    same([novAll.voided, novAll.opening, novAll.in_total, novAll.out_total, novAll.closing], [true, '1000.000', '74063.000', '8100.000', '66963.000'],
      'ومجموع الشهر ورصيد آخره بالملغى');
    same([fields(byDoc(novAll, DOC.p3)), fields(byDoc(novAll, DOC.p3, true)), byDoc(novAll, DOC.p3, true).doc],
      [{ ...NULLS, recipe: { name: 'جرش بياض احمر', batch_kg: '800.000', output: false }, reason: 'خطأ في الوزن', note: 'وجبة تجريبية' },
        { ...NULLS, recipe: { name: 'جرش بياض احمر', batch_kg: '800.000', output: false }, reason: 'خطأ في الوزن', note: 'وجبة تجريبية' }, await docNo('production_batches', DOC.p3)],
      'الإنتاج الملغى وعكسه: سبب الإلغاء على السطرين، والخلطة وملاحظتها، ورقم الدفعة نفسه');

    const dec = await book(U.worker, I.corn, W.raw, null, false);
    same([dec.month, dec.opening, dec.prev, dec.next], ['2026-12-01', '66663.000', true, false], 'ديسمبر بلا شهر مختار: شهر اليوم، ويبدأ بما انتهى به نوفمبر، ولا شهر بعده');
    same(brief(dec), [
      ['2026-12-01', 'supplier_return', null, '100.000', '66563.000', false, false],
      ['2026-12-01', 'conversion', null, '200.000', '66363.000', false, false],
      ['2026-12-02', 'stock_use', null, '50.000', '66313.000', false, false],
      ['2026-12-02', 'flock_return', '100.000', null, '66413.000', false, false],
      ['2026-12-03', 'count', null, '10.000', '66403.000', false, false],
    ], 'ديسمبر: المرتجع والتحويل والصرف والإرجاع من القاعة والجرد، وعكس الشراء الملغى غائب');
    same([fields(byDoc(dec, DOC.ret)), fields(byDoc(dec, DOC.conversion)), fields(byDoc(dec, DOC.use)), fields(byDoc(dec, DOC.back)), fields(byDoc(dec, DOC.count))], [
      { ...NULLS, party: { id: supplier, name: 'ادخال البيانات' } },
      { ...NULLS, other_item: { id: I.grits, name: 'جريش ذرة' } },
      { ...NULLS, category: 'تلف', note: 'تلف بالرطوبة' },
      { ...NULLS, hall: { id: H.h4, name: 'قاعه 4', site: 'حقل لحم', kind: 'broiler' } },
      NULLS,
    ], 'كلّ نوع بحقوله: المرتجع بالمورّد، والتحويل بالمادّة الأخرى، والصرف بفئته وملاحظته، والإرجاع بالقاعة، والجرد بلا شيء');
    same([byDoc(dec, DOC.ret).doc, byDoc(dec, DOC.conversion).doc, byDoc(dec, DOC.use).doc, byDoc(dec, DOC.back).doc, byDoc(dec, DOC.count).doc],
      [await docNo('supplier_returns', DOC.ret), await docNo('stock_conversions', DOC.conversion), await docNo('stock_uses', DOC.use), await docNo('flock_returns', DOC.back),
        await docNo('stock_counts', DOC.count)], 'ورقم كلّ مستند (stock_doc_label)');
    const decAll = await book(U.worker, I.corn, W.raw, TODAY, true);
    same([decAll.opening, brief(decAll)[0], fields(decAll.rows[0]), decAll.closing], ['66963.000', ['2026-12-01', 'receipt', null, '300.000', '66663.000', true, false],
      { ...NULLS, party: { id: supplier, name: 'ادخال البيانات' }, reason: 'شراء مكرّر' }, '66403.000'],
    'ديسمبر بالملغى: يبدأ بما انتهى به نوفمبر بالملغى، وأوّله عكس الشراء بسببه، وينتهي بالرصيد نفسه');
    const oct = await book(U.viewer, I.corn, W.raw, '2026-10-05', false);
    same([oct.month, oct.prev, oct.next, oct.opening, brief(oct), fields(oct.rows[0]), oct.rows[0].doc],
      ['2026-10-01', false, true, '0.000', [['2026-10-20', 'opening', '1000.000', null, '1000.000', false, false]], NULLS, 'رصيد افتتاح بتاريخ 20/10/2026'],
      'أكتوبر: رصيد بداية بلا حقول، ولا شيء قبله');

    // الرصيد: أوّل كلّ شهر = مجموع الحركات قبله (بالملغى وبلاه)، وآخره = أوّل الذي بعده، وآخر شهر اليوم = الرصيد الآن = stock_at.
    const MONTHS = ['2026-10-01', '2026-11-01', '2026-12-01'];
    const chain = [];
    for (const voided of [false, true]) {
      const books = [];
      for (const month of MONTHS) books.push(await book(U.owner, I.corn, W.raw, month, voided));
      for (const [k, v] of books.entries()) {
        chain.push([voided, MONTHS[k], v.opening === q3(await rawSum(I.corn, W.raw, MONTHS[k], voided)), k === 0 || v.opening === books[k - 1].closing,
          v.closing === q3(Number(v.opening) + Number(v.in_total) - Number(v.out_total)), v.rows.length === 0 || v.rows.at(-1).balance === v.closing,
          v.in_total === q3(v.rows.reduce((s, r) => s + Number(r.in ?? 0), 0)), v.out_total === q3(v.rows.reduce((s, r) => s + Number(r.out ?? 0), 0))]);
      }
      chain.push([voided, 'closing', books.at(-1).closing]);
    }
    const balance = await scalar('select qty::text from public.stock_balances where item_id = $1 and warehouse_id = $2', [I.corn, W.raw]);
    const stockAt = await db.asOwner(async (oq) => (await oq('select (s.available + s.expired + s.later)::text as v from private.stock_at($1, $2, $3) as s', [I.corn, W.raw, TODAY])).rows[0].v, U.owner);
    same(chain, [
      [false, '2026-10-01', true, true, true, true, true, true], [false, '2026-11-01', true, true, true, true, true, true], [false, '2026-12-01', true, true, true, true, true, true],
      [false, 'closing', '66403.000'],
      [true, '2026-10-01', true, true, true, true, true, true], [true, '2026-11-01', true, true, true, true, true, true], [true, '2026-12-01', true, true, true, true, true, true],
      [true, 'closing', '66403.000'],
    ], 'كلّ شهر بالملغى وبلاه: أوّله مجموع الحركات قبله، وأوّله آخر الذي قبله، وآخره أوّله + الوارد − الصادر = رصيد آخر سطر، والمجموع مجموع السطور؛ وآخر شهر اليوم 66,403');
    same([q3(balance), q3(stockAt)], ['66403.000', '66403.000'], 'ورصيد آخر شهر اليوم = الرصيد الآن (stock_balances) = stock_at (المتاح + المنتهي + اللاحق)');

    // الناتج في «رصيد العلف»، والطرف الآخر للنقل، والمادّة المحوَّل إليها.
    const output = await book(U.viewer, I.red, W.feed, '2026-11-01', true);
    same([brief(output), output.rows.map((r) => r.recipe?.output), output.rows.map((r) => r.reason), output.closing, output.prev], [[
      ['2026-11-21', 'production', '5000.000', null, '5000.000', false, false],
      ['2026-11-28', 'production', '800.000', null, '5800.000', false, true],
      ['2026-11-29', 'production', null, '800.000', '5000.000', true, false],
    ], [true, true, true], [null, 'خطأ في الوزن', 'خطأ في الوزن'], '5000.000', false],
    'ناتج «جرش بياض احمر» في «رصيد العلف»: إنتاج (output = true) لا استهلاك، والملغى وعكسه بسببهما، ولا شيء قبل نوفمبر');
    same(brief(await book(U.viewer, I.red, W.feed, '2026-11-01', false)), [['2026-11-21', 'production', '5000.000', null, '5000.000', false, false]], 'وبلا الملغى: الإنتاج الباقي وحده');
    const incoming = await book(U.viewer, I.corn, W.raw2, '2026-11-01', false);
    same([brief(incoming), fields(incoming.rows[0])], [[['2026-11-27', 'transfer', '1000.000', null, '1000.000', false, false]], { ...NULLS, store: { id: W.raw, name: 'مخزن المواد الأوّلية' } }],
      'النقل في المخزن الثاني: وارد، والمخزن الآخر هو المرسِل');
    const grits = await book(U.viewer, I.grits, W.raw, TODAY, false);
    same([brief(grits), fields(grits.rows[0])], [[['2026-12-01', 'conversion', '200.000', null, '200.000', false, false]], { ...NULLS, other_item: { id: I.corn, name: 'ذره' } }],
      'والتحويل في المادّة الأخرى: وارد، والمادّة الأخرى هي المحوَّل منها');
    same([brief(await book(U.viewer, I.soy, W.raw2, TODAY, false)), (await book(U.viewer, I.soy, W.raw2, TODAY, false)).closing, (await book(U.viewer, I.soy, W.raw2, TODAY, false)).prev],
      [[], '0.000', false], 'مادّة بلا حركة في المخزن: دفتر فارغ برصيد صفر');

    // النطاق والشهر والهويّة.
    const refuse = async (key, args, user = U.viewer) => {
      const result = await ledger(user, ...args);
      if (!result.ok) samples.ledger.refusals[key] = { code: result.code, hint: result.hint };
      return code(result);
    };
    same([
      await refuse('item_not_found', [otherItem, W.raw, null, false]),
      code(await ledger(U.viewer, uid(), W.raw, null, false)),
      await refuse('out_of_scope', [I.corn, OW.raw, null, false]),
      code(await ledger(U.viewer, I.corn, uid(), null, false)),
      code(await ledger(U.viewer, I.corn, null, null, false)),
      await refuse('future_month', [I.corn, W.raw, '2027-01-01', false]),
      code(await ledger(U.viewer, I.corn, W.raw, '2026-12-31', false)),
      await refuse('bad_month', [I.corn, W.raw, 'infinity', false]),
      code(await ledger(guest, I.corn, W.raw, null, false)),
    ], ['item_not_found', 'item_not_found', 'out_of_scope', 'out_of_scope', 'out_of_scope', 'future_month', 'ok', 'bad_month', 'forbidden'],
    'مادّة منشأة أخرى أو غير موجودة item_not_found، ومخزن منشأة أخرى أو غير موجود أو فارغ out_of_scope، وشهر بعد شهر اليوم future_month (وآخر يوم منه مقبول)، وتاريخ غير منته bad_month، ومن بلا منشأة forbidden');
    t.ok(samples.ledger.refusals.future_month?.hint.includes('01/2027'), 'وتلميح future_month يسمّي الشهر');
    await mutant(db, U.viewer, [[SIG.inScopeWh, [['  select exists (', '  select false and exists (']]]], async ({ attempt }) => {
      const r = await attempt(U.viewer, async (q) => (await q(LEDGER, [I.corn, W.raw, null, false])).rows[0].v);
      t.eq(r.code, 'out_of_scope', 'مخزن خارج النطاق (داخل معاملة ترجع ودالّة النطاق تقول لا): out_of_scope');
    });
    same((await book(U.worker, I.corn, W.raw, null, true)).rows.length, decAll.rows.length, 'عامل القاعة يقرأ دفتر مخزن المعمل كالمالك (0034)');

    // طفرات الدفتر.
    await mutant(db, U.viewer, [[SIG.ledger, [['select mv.* from mv where v_voided or not (mv.reversal or mv.reversed)', 'select mv.* from mv where true']]]], async ({ attempt }) => {
      const r = await attempt(U.viewer, async (q) => (await q(LEDGER, [I.corn, W.raw, '2026-11-01', false])).rows[0].v);
      t.eq(r.value?.rows.length, 10, 'طفرة: بلا تصفية الملغى يظهر الإنتاج الملغى وعكسه والشراء الملغى بلا p_voided (10 سطور لا 7)، فيفشل فحص نوفمبر');
    });
    await mutant(db, U.viewer, [[SIG.ledger, [['group by c.moved_on, c.doc_kind, c.doc_id, c.reversal', 'group by c.moved_on, c.doc_kind, c.doc_id, c.reversal, c.seq']]]], async ({ attempt }) => {
      const r = await attempt(U.viewer, async (q) => (await q(LEDGER, [I.corn, W.raw, '2026-11-01', false])).rows[0].v);
      t.eq(r.value?.rows.filter((x) => x.doc_id === DOC.p1).length, 2, 'طفرة: سطر لكلّ حركة يجعل إنتاج الدفعتين سطرين، فيفشل فحص السطر الواحد');
    });
    await mutant(db, U.viewer, [[SIG.ledger, [['where q.n <= 2000', 'where q.n <= 2'], ["'more', v_count > 2000", "'more', v_count > 2"]]]], async ({ attempt }) => {
      const r = await attempt(U.viewer, async (q) => (await q(LEDGER, [I.corn, W.raw, '2026-11-01', false])).rows[0].v);
      same([r.value?.rows.length, r.value?.more, r.value?.in_total, r.value?.out_total, r.value?.closing, r.value?.rows.at(-1)?.balance],
        [2, true, '73263.000', '7600.000', '66663.000', '74263.000'], 'حدّ السطور (مصغَّراً إلى 2 داخل معاملة ترجع): سطران وmore، والمجموع ورصيد آخر الشهر على الشهر كلّه');
    });
  });

  // ── ٤) بيان الإنتاج في الدفتر القديم ─────────────────────────────────────────────────────────────────────────────
  await section('بيان الإنتاج', async () => {
    const memos = async (itemId, wh) => (await one(U.viewer, 'select public.item_moves_qty($1, $2, null, 200) as v', [itemId, wh])).rows
      .filter((r) => r.doc_kind === 'production').map((r) => r.memo);
    same(await memos(I.corn, W.raw), [
      'استهلاك في خلطة جرش بياض احمر لإنتاج 5 طن', 'استهلاك في خلطة جرش بياض احمر لإنتاج 5 طن', 'استهلاك في خلطة م/1 لإنتاج 1.55 طن',
      'استهلاك في خلطة جرش بياض احمر لإنتاج 800 كغم', 'استهلاك في خلطة جرش بياض احمر لإنتاج 800 كغم',
    ], 'الاستهلاك بكمية الدفعة: 5 طنّ بلا أصفار، و1.55 طنّ، و800 كغم دون الألف (والإنتاج الذي سحب من دفعتين حركتان بالبيان نفسه)');
    same(await memos(I.red, W.feed), ['إنتاج خلطة جرش بياض احمر', 'إنتاج خلطة جرش بياض احمر', 'إنتاج خلطة جرش بياض احمر'], 'والإنتاج كما هو');
    const big = await db.asOwner(async (oq) => {
      await oq('alter table public.production_batches disable trigger production_batches_guard');
      await oq('update public.production_batches set output_qty_kg = 1234567.5 where id = $1', [DOC.p2]);
      return (await oq("select private.stock_doc_memo('production', $1, $2) as v", [DOC.p2, W.raw])).rows[0].v;
    }, U.owner);
    t.eq(big, 'استهلاك في خلطة م/1 لإنتاج 1,234.5675 طن', 'الطنّ بفواصل الآلاف وبلا أصفار زائدة (داخل معاملة ترجع)');
  });

  // ── عيّنات الشاشات ───────────────────────────────────────────────────────────────────────────────────────────────
  if (process.env.HALL_ORDER_SAMPLES_OUT) {
    const order = {
      _note: `عيّنات القاعدة الحقيقية (supabase/tests/hall-order-ledger.test.mjs بـHALL_ORDER_SAMPLES_OUT=1، اليوم المثبَّت ${TODAY})؛ محلّلات الشاشات تقرؤها. «حقل لحم» بقاعات الزبون («قاعة 7» و«قاعه 1، 4، 5، 6» و«قاعه سيد صفاء») قبل الترتيب (site_hall_order_natural) وبعد set_hall_order («قاعه سيد صفاء» و«قاعة 7» أوّلاً) في site_hall_order وflocks_overview، و«حقل البيض» بترتيبه الطبيعيّ («قاعه ٣» ثمّ 5 ثمّ 44)، والرفض بتلميحه.`,
      ids: { site: S.broiler, layer: S.layer, halls: Object.fromEntries(Object.entries(H).map(([k, v]) => [k, v])) },
      ...samples.order,
    };
    const ledgerSamples = {
      _note: `عيّنات القاعدة الحقيقية (supabase/tests/hall-order-ledger.test.mjs بـHALL_ORDER_SAMPLES_OUT=1، اليوم المثبَّت ${TODAY})؛ محلّلات الشاشات تقرؤها. دفتر «ذره» في «مخزن المواد الأوّلية»: نوفمبر بلا الملغى (item_ledger) وبه (item_ledger_voided): شراءان من «ادخال البيانات» (الثاني بملاحظة)، وإنتاجان («جرش بياض احمر» 5 طنّ سحب من دفعتين في سطر واحد، و«م/1» 1.55 طنّ)، وبيع بملاحظة، وصرف لـ«قاعه 4»، ونقل إلى «مخزن المواد الثاني»، وإنتاج 800 كغم أُلغي وشراء 300 أُلغي في ديسمبر؛ وديسمبر بالملغى (item_ledger_dec): عكس الشراء ومرتجع وتحويل إلى جريش وصرف تلفاً بملاحظة وإرجاع من القاعة وجرد؛ وناتج الخلطة في «رصيد العلف» (item_ledger_output)، والنقل في المخزن الثاني (item_ledger_transfer_in)، والتحويل في الجريش (item_ledger_conversion_in)، ومادّة بلا حركة (item_ledger_empty).`,
      ids: { item: I.corn, warehouse: W.raw, warehouse2: W.raw2, output: I.red, feed: W.feed, grits: I.grits, supplier, customer, hall: H.h4, docs: DOC },
      item_ledger: await book(U.viewer, I.corn, W.raw, '2026-11-01', false),
      item_ledger_voided: await book(U.viewer, I.corn, W.raw, '2026-11-01', true),
      item_ledger_dec: await book(U.viewer, I.corn, W.raw, null, true),
      item_ledger_oct: await book(U.viewer, I.corn, W.raw, '2026-10-01', false),
      item_ledger_output: await book(U.viewer, I.red, W.feed, '2026-11-01', true),
      item_ledger_transfer_in: await book(U.viewer, I.corn, W.raw2, '2026-11-01', false),
      item_ledger_conversion_in: await book(U.viewer, I.grits, W.raw, null, false),
      item_ledger_empty: await book(U.viewer, I.soy, W.raw2, null, false),
      refusals: samples.ledger.refusals,
    };
    writeFileSync(path.join(FIXTURES, 'hall-order-0041.json'), `${JSON.stringify(order, null, 2)}\n`);
    writeFileSync(path.join(FIXTURES, 'item-ledger-0041.json'), `${JSON.stringify(ledgerSamples, null, 2)}\n`);
  }

  // ── الثوابت ───────────────────────────────────────────────────────────────────────────────────────────────────────
  for (const fn of ['verify_hall_order', 'verify_stock', 'verify_stores', 'verify_flocks', 'verify_flock_close']) {
    const bad = (await db.admin(`select * from public.${fn}()`)).rows.filter((r) => Number(r.violations) !== 0);
    t.same(bad, [], `${fn} صفر`);
  }
}
