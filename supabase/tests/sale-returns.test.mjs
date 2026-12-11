// مرتجع البيع وإلغاؤه والتصحيح وتقارير المبيعات (0046؛ المرحلة ٢ من خطّة المبيعات docs/SALES_PLAN.md، والعقد docs/plans/0046/contract-0046.md):
// (١) المرتجع على جزء من فاتورة ثمّ على ما بقي منها، والمبلغ بنسبته من الباقي والباقي كلّه بالضبط، و«تغيّر المبلغ منذ قرأت الشاشة» (stale_return)،
// والبضاعة لمخزنها بدفعة بكلفتها وترتيب أوّل دفعة سُحب منها وأقرب انتهاء؛ (٢) المال: الطرح من الدين لفاتورته أوّلاً ثمّ الأقدم والفائض رصيد للزبون،
// والردّ النقديّ من صندوق أو أكثر مخصَّص لقيد المرتجع أوّلاً، والزبون النقديّ يُردّ له كلّه؛ (٣) إلغاء المرتجع (ردّ الزبون باسمه يبقى عليه، وردّ النقديّ
// يرجع للصندوق، وما سُحب من دفعة الرجوع lot_consumed، وجرد معتمد بعده count_superseded)؛ (٤) الإعادة بالمرجع وبالمعرّف؛ (٥) كلّ رفض برمزه وتلميحه؛
// (٦) الفاتورة بمرتجع لا تُلغى (has_returns)؛ (٧) قفل الفترة؛ (٨) التصحيح بمعاملة واحدة (السعر، والكمية، والجهة، والنقديّ، ورفضه كلّه بجملته)؛
// (٩) التزامن؛ (١٠) القرّاء (sale_detail وsale_return_detail وsales_overview وsales_report بتجميعاته السبعة وmoney_sales وentry_detail وmoney_moves
// وitem_ledger والبيان)؛ (١١) الثوابت وضوابطها؛ (١٢) طفرات تكسر كلّ قاعدة فيفشل فحصها؛ (١٣) تطابق splitReturn مع private.sale_return_split.
// وعيّنات القاعدة الحقيقية للشاشات: SALES_RETURNS_SAMPLES_OUT=1 يكتب scripts/tests/fixtures/sales-0046.json (شغّل هذا الملف وحده بها).
import { writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadSrc } from '../../scripts/tests/load-src.mjs';
import { balance, call, canon, makeOrg, uid } from './ledger-kit.mjs';
import { mutant } from './purchase-kit.mjs';
import { postedOpening } from './stock-kit.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const FIXTURE = path.join(ROOT, 'scripts', 'tests', 'fixtures', 'sales-0046.json');
const TODAY = '2026-12-11';
const id = (n) => `d4646000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const phone = (n) => `96477046460${String(n).padStart(2, '0')}`;
const day = (offset) => new Date(Date.parse(`${TODAY}T00:00:00Z`) + offset * 86400000).toISOString().slice(0, 10);

const V2 = 'select public.record_sale_v2($1, $2, $3, $4, $5, $6::jsonb, $7, $8::jsonb, $9) as v';
const SR = 'select public.record_sale_return($1, $2, $3, $4, $5::jsonb, $6::jsonb, $7) as v';
const VR = 'select public.void_sale_return($1, $2, $3) as v';
const CS = 'select public.correct_sale($1, $2, $3, $4, $5, $6, $7, $8::jsonb, $9, $10::jsonb, $11) as v';
const VS = 'select public.void_sale($1, $2, $3) as v';
const DT = 'select public.sale_detail($1) as v';
const RD = 'select public.sale_return_detail($1) as v';
const OV = 'select public.sales_overview($1, $2) as v';
const RE = 'select public.sales_report($1, $2, $3) as v';
const MS = 'select private.money_sales($1, $2, null) as v';
const MM = "select public.money_moves($1, $2, null, 'sale_refund', null, null, 100) as v";
const LG = 'select public.item_ledger($1, $2, $3) as v';
const PAY = 'select public.record_party_payment($1, $2, $3, 1000, $4, $5, $6) as v';
const FN = {
  record: 'public.record_sale_return(uuid, uuid, uuid, date, jsonb, jsonb, text)',
  unreturn: 'public.void_sale_return(uuid, text, uuid)',
  correct: 'public.correct_sale(uuid, uuid, text, uuid, uuid, uuid, date, jsonb, numeric, jsonb, text)',
  voidSale: 'public.void_sale(uuid, text, uuid)',
  left: 'private.sale_line_left(uuid)',
  split: 'private.sale_return_split(numeric, numeric, numeric, numeric, numeric, numeric, boolean)',
  block: 'private.sale_return_block(uuid)',
  voidBlock: 'private.sale_void_block(uuid)',
  overview: 'public.sales_overview(date, date)',
  report: 'public.sales_report(date, date, text)',
  money: 'private.money_sales(date, date, uuid)',
  verify: 'public.verify_sale_returns()',
  cashClass: 'private.cash_class(text, text)',
};
const RETURN_ZERO = { return_shape: 0, return_limits: 0, return_moves: 0, return_entries: 0, return_orphans: 0, return_numbers: 0, sale_corrections: 0, return_snapshots: 0 };

/** نصّ عشري بلا أصفار زائدة («1500.000» ← «1500»)، والفارغ كما هو. */
const norm = (value) => {
  if (value === null || value === undefined) return value;
  const text = String(value);
  return text.includes('.') ? text.replace(/0+$/u, '').replace(/\.$/u, '') : text;
};
/** نصّ عشري ← عدد صحيح بمقياس 10⁻ˢ (بلا تقريب: النصّ بمراتب ≤ s). */
const units = (text, scale) => {
  const value = String(text);
  const negative = value.startsWith('-');
  const [whole, fraction = ''] = (negative ? value.slice(1) : value).split('.');
  const n = BigInt(whole || '0') * 10n ** BigInt(scale) + BigInt((fraction + '0'.repeat(scale)).slice(0, scale) || '0');
  return negative ? -n : n;
};
/** عدد صحيح بمقياس 10⁻ˢ ← نصّ عشري بـs مراتب. */
const dec = (n, scale) => {
  const negative = n < 0n;
  const digits = (negative ? -n : n).toString().padStart(scale + 1, '0');
  const text = scale === 0 ? digits : `${digits.slice(0, -scale)}.${digits.slice(-scale)}`;
  return negative ? `-${text}` : text;
};
const cents = (text) => units(text, 2);
const shownOf = (result) => (result.ok ? 'ok' : result.code);

/** أرقام عشوائية ببذرة ثابتة (mulberry32): نفس الحالات كلّ تشغيل. */
function seeded(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let x = Math.imul(a ^ (a >>> 15), 1 | a);
    x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x;
    return (x ^ (x >>> 14)) >>> 0;
  };
}

export default async function (t, db) {
  await db.setToday(TODAY, () => scenario(t, db));
}

async function scenario(t, db) {
  // ── المنشأة: الأدوار الستّة، وأمين بنطاق المعمل والعامّة والأدوية (والكلّ مثل المالك منذ 0034) ─────────────────────────────────────
  const G = await makeOrg(db, {
    name: 'مزرعة المرتجع',
    id,
    phone,
    roles: [
      ['owner', 'owner'],
      ['manager', 'manager'],
      ['storekeeper', 'storekeeper', ['feed_mill', 'general', 'medicine']],
      ['accountant', 'accountant'],
      ['hallWorker', 'hall_worker', ['broiler']],
      ['viewer', 'viewer'],
    ],
  });
  const { users: U, books: BK, divisions: D, org } = G;
  const one = async (user, sql, params) => {
    const result = await call(db, user, sql, params);
    if (!result.ok) throw new Error(`${sql}: ${result.code} ${result.hint}`);
    return result.value;
  };
  const scalar = async (sql, params) => (await db.admin(sql, params)).rows[0]?.v ?? null;
  const W = Object.fromEntries((await db.admin('select kind, id from public.warehouses where org_id = $1', [org])).rows.map((r) => [r.kind, r.id]));
  W.fuel = await one(U.owner, "insert into public.warehouses (division_id, site_id, name, kind) values ($1, (select site_id from public.warehouses where id = $2), 'مخزن الوقود', 'general') returning id",
    [D.general, W.general]);
  const feedName = await scalar('select name as v from public.warehouses where id = $1', [W.feed]);
  const item = (name, kind, unit, tracksExpiry = false) =>
    one(U.owner, 'insert into public.items (name, kind, base_unit, tracks_expiry) values ($1, $2, $3, $4) returning id', [name, kind, unit, tracksExpiry]);
  const I = {
    starter: await item('علف بادئ', 'feed', 'kg'),
    grower: await item('علف نامي', 'feed', 'kg'),
    finisher: await item('علف ناهي', 'feed', 'kg'),
    race: await item('علف التزامن', 'feed', 'kg'),
    old: await item('علف قديم', 'feed', 'kg'),
    counted: await item('علف الجرد', 'feed', 'kg'),
    vaccine: await item('لقاح نيوكاسل', 'vaccine', 'pc', true),
    antibiotic: await item('مضاد حيوي', 'medicine', 'L'),
    diesel: await item('سولار', 'fuel', 'L'),
  };
  const unit = (itemId, label, factor, isDefault = false) =>
    one(U.owner, 'insert into public.item_units (item_id, label, factor_to_base, for_sale, is_default) values ($1, $2, $3, true, $4) returning id', [itemId, label, factor, isDefault]);
  const UN = {
    bag: await unit(I.starter, 'كيس 50 كغم', 50, true),
    box10: await unit(I.vaccine, 'علبة 10', 10),
    bottle: await unit(I.antibiotic, 'قنينة نصف لتر', 0.5),
    ampoule: await unit(I.antibiotic, 'أمبولة ربع لتر', 0.25),
  };
  const FACTOR = { [UN.bag]: 50, [UN.box10]: 10, [UN.bottle]: 0.5, [UN.ampoule]: 0.25 };
  // الافتتاح يوم -5 بقيم كسرية (600.001 للكيلو)، فكلفة كيس 30,000.05 وكلفة سطر بنسبته من الباقي تقرَّب للفلس.
  await postedOpening(db, U.owner, W.feed, day(-5), [
    { item: I.starter, qty: 1000, value: '600001.00' },
    { item: I.grower, qty: 1000, value: '550003.00' },
    { item: I.finisher, qty: 100, value: '50000.00' },
    { item: I.race, qty: 100, value: '60000.00' },
    { item: I.old, qty: 10, value: '4000.00' },
    { item: I.counted, qty: 100, value: '30000.00' },
  ]);
  await postedOpening(db, U.owner, W.medicine, day(-5), [{ item: I.vaccine, qty: 20, value: '10000.00', expiry: '2027-03-31' }, { item: I.antibiotic, qty: 50, value: '400000.00' }]);
  await postedOpening(db, U.owner, W.fuel, day(-5), [{ item: I.diesel, qty: 10, value: '9000.00' }]);
  const supplier = await one(U.owner, "insert into public.parties (name, is_supplier) values ('مورّد العلف', true) returning id");
  const BUY = "select public.record_purchase(gen_random_uuid(), gen_random_uuid(), gen_random_uuid(), $1, $2, $3, $4, $5, null, 'credit', null, $6, $7) ->> 'doc_no' as v";
  await one(U.owner, BUY, [I.starter, supplier, day(-4), 500, 650, W.feed, null]);
  await one(U.owner, BUY, [I.finisher, supplier, day(-4), 100, 520, W.feed, null]);
  await one(U.owner, BUY, [I.vaccine, supplier, day(-4), 100, 520, W.medicine, '2027-06-30']);
  const party = (name) => one(U.owner, 'insert into public.parties (name, is_customer) values ($1, true) returning id', [name]);
  const P = { ali: await party('أبو علي'), farm: await party('مزرعة النور'), salem: await party('سالم'), race: await party('زبون التزامن') };
  const box = (name, kind) => one(U.owner, 'insert into public.cash_accounts (name, kind) values ($1, $2) returning id', [name, kind]);
  const BX = { cash: await box('الصندوق', 'cash'), bank: await box('المصرف', 'bank'), wallet: await box('المحفظة', 'wallet'), closed: await box('صندوق قديم', 'cash') };
  await one(U.owner, 'update public.cash_accounts set archived_at = now() where id = $1 returning id', [BX.closed]);

  const samples = { refusals: {} };
  const refusal = (key, result) => {
    if (!result.ok) samples.refusals[key] = { code: result.code, hint: result.hint };
    return result;
  };
  const line = (itemId, qty, price, o = {}) => ({ line_id: o.id ?? uid(), item_id: itemId, unit_id: o.unit ?? null, qty: String(qty), unit_price: String(price),
    discount: String(o.discount ?? 0), ...(o.unit ? { factor: String(FACTOR[o.unit]) } : {}) });
  const leg = (boxId, amount) => ({ leg_id: uid(), cash_account_id: boxId, amount: String(amount) });
  const saleArgs = (o) => [o.ref ?? uid(), o.sale ?? uid(), o.wh === undefined ? W.feed : o.wh, o.party === undefined ? P.ali : o.party, o.on ?? TODAY,
    JSON.stringify(o.lines), o.discount ?? 0, JSON.stringify(o.payments ?? []), o.note ?? null];
  /** فاتورة مرحَّلة بالمالك: o.sale ومعرّفات سطورها o.l بالترتيب، وجوابها o.result ورقمها o.doc. */
  const invoice = async (o) => {
    o.sale = o.sale ?? uid();
    const result = await call(db, U.owner, V2, saleArgs(o));
    if (!result.ok) throw new Error(`فاتورة: ${result.code} ${result.hint}`);
    o.result = result.value;
    o.doc = result.value.doc_no;
    o.l = o.lines.map((x) => x.line_id);
    return o;
  };
  const rl = (saleLine, qty, amount, lineId = uid()) => ({ id: lineId, sale_line_id: saleLine, qty: String(qty), amount: String(amount) });
  const rf = (boxId, amount, legId = uid()) => ({ id: legId, cash_account_id: boxId, amount: String(amount) });
  const retArgs = (o) => [o.ref ?? uid(), o.id === undefined ? uid() : o.id, o.sale, o.on ?? TODAY, o.rawLines ?? JSON.stringify(o.lines ?? []),
    o.rawRefunds ?? JSON.stringify(o.refunds ?? []), o.note ?? null];
  const giveBack = (user, o, options) => call(db, user, SR, retArgs(o), options);
  /** مرتجع مرحَّل: o.ref وo.id ثابتان للإعادة، وجوابه o.result ورقمه o.doc. */
  const returned = async (user, o) => {
    o.ref = o.ref ?? uid();
    o.id = o.id ?? uid();
    const result = await giveBack(user, o);
    if (!result.ok) throw new Error(`مرتجع: ${result.code} ${result.hint}`);
    o.result = result.value;
    o.doc = result.value.doc_no;
    return o;
  };
  const unreturn = (user, returnId, reason = 'مرتجع خاطئ', ref = uid()) => call(db, user, VR, [returnId, reason, ref]);
  const corrArgs = (o) => [o.ref ?? uid(), o.old === undefined ? uid() : o.old, o.reason ?? null, o.sale === undefined ? uid() : o.sale, o.wh === undefined ? W.feed : o.wh,
    o.party === undefined ? P.ali : o.party, o.on ?? TODAY, o.rawLines ?? JSON.stringify(o.lines ?? []), o.discount ?? 0, JSON.stringify(o.payments ?? []), o.note ?? null];
  const correct = (user, o, options) => call(db, user, CS, corrArgs(o), options);
  const read = async (user, sql, params) => {
    const result = await call(db, user, sql, params, { commit: false });
    if (!result.ok) throw new Error(`${sql}: ${result.code} ${result.hint}`);
    return result.value;
  };
  const detail = (sale) => read(U.owner, DT, [sale]);
  const retDetail = (ret) => read(U.owner, RD, [ret]);
  const openOf = async (sale) => norm((await detail(sale)).open);
  const boxBalance = async (boxId) => Number((await db.admin('select coalesce(sum(amount), 0)::text as v from public.cash_moves where account_id = $1', [boxId])).rows[0].v);
  const verifyMap = async (q, fn) => Object.fromEntries((await q(`select check_name, violations::int as v from public.${fn}()`)).rows.map((r) => [r.check_name, r.v]));
  const zeroOf = async (fn) => Object.entries(await db.asService((q) => verifyMap(q, fn))).filter(([, v]) => v !== 0);
  const walkInId = async () => scalar("select id as v from public.parties where org_id = $1 and system_kind = 'walk_in'", [org]);
  const lotOf = async (returnLineId) => (await db.admin(`select trim_scale(t.qty_in)::text as qty_in, t.value_in::text as value_in, trim_scale(t.qty_left)::text as qty_left,
      t.value_left::text as value_left, t.received_on::text as received_on, t.expiry_on::text as expiry_on, t.fifo_seq::text as fifo
    from public.stock_lots t join public.sales_return_lines y on y.lot_id = t.id where y.id = $1`, [returnLineId])).rows[0];
  const fifoOf = (itemId, wh, kind) => scalar('select fifo_seq::text as v from public.stock_lots where item_id = $1 and warehouse_id = $2 and source_kind = $3 order by fifo_seq limit 1',
    [itemId, wh, kind]);
  const entriesOf = async (ret) => (await db.admin(`select kind, amount::text as amount from public.party_entries
    where doc_kind = 'sale_return' and doc_id = $1 and reverses_entry_id is null order by seq, created_at`, [ret])).rows.map((e) => [e.kind, e.amount]);
  const stockOf = (itemId, wh) => scalar('select trim_scale(qty)::text as v from public.stock_balances where item_id = $1 and warehouse_id = $2', [itemId, wh]);
  const lineView = (l) => [norm(l.unit_qty), norm(l.qty_base), norm(l.amount), norm(l.cost.money.cost), norm(l.cost.money.profit)];
  const applied = (d) => d.applied.map((a) => [a.doc_no, a.kind, norm(a.amount)]);

  // ── ١) فاتورة A بسطرين وخصمين (أبو علي، يوم -3)، ثمّ مرتجعاتها: كيس، و«تغيّر المبلغ»، وكيس ثانٍ، وإلغاء الأوّل، والباقي بصندوقين، وآخر السطر الثاني ───────
  const A = await invoice({ party: P.ali, on: day(-3), lines: [line(I.starter, 3, '35000', { unit: UN.bag, discount: 1000 }), line(I.grower, 7, '733')], discount: 999 });
  const linesA = (await db.admin(`select l.line_total::text as n, l.invoice_discount_share::text as s, c.cost::text as c from public.sales_lines l
    join public.sales_line_costs c on c.line_id = l.id where l.sale_id = $1 order by l.line_no`, [A.sale])).rows;
  t.same([A.doc, norm(A.result.total), linesA.map((l) => [l.n, l.s, l.c])], ['FD-2026-0001', '108132', [['103048', '952', '90000.15'], ['5084', '47', '3850.02']]],
    'الفاتورة A: صافي الكيسين 103,048 بعد خصم السطر ونصيب 952 من خصم الفاتورة، والنامي 5,084، وكلفتاهما 90,000.15 و3,850.02 (600.001 و550.003 للكيلو)');
  const openingStarterFifo = await fifoOf(I.starter, W.feed, 'opening');
  const R1 = await returned(U.storekeeper, { sale: A.sale, on: day(-2), lines: [rl(A.l[0], 1, 34349)], note: 'كيس ممزّق' });
  t.same([R1.doc, norm(R1.result.total), norm(R1.result.refunded), norm(R1.result.credited), R1.result.lines.map(lineView), R1.result.status, R1.result.sale_doc_no, R1.result.party_name,
    R1.result.walk_in, R1.result.warehouse_name, norm(R1.result.cost.money.profit)],
  ['SR-2026-0001', '34349', '0', '34349', [['1', '50', '34349', '30000.05', '4348.95']], 'posted', 'FD-2026-0001', 'أبو علي', false, feedName, '4348.95'],
  'كيس من ثلاثة: الأساس 50 كغم، والمبلغ 50×103,048÷150 = 34,349.33 ← 34,349، والكلفة 30,000.05، والربح المعكوس 4,348.95، ورقمه SR بسنة يومه');
  t.same(await lotOf(R1.result.lines[0].id), { qty_in: '50', value_in: '30000.05', qty_left: '50', value_left: '30000.05', received_on: day(-2), expiry_on: null, fifo: openingStarterFifo },
    'دفعة الرجوع: 50 كغم بكلفتها في مخزن الفاتورة بيوم المرتجع، بترتيب الدفعة التي سُحب منها السطر');
  t.same(await entriesOf(R1.id), [['return', '-34349']], 'قيد return بـ−المبلغ على الزبون بدفتر الفاتورة، بلا ردّ نقديّ');
  const stale = refusal('stale_return', await giveBack(U.manager, { sale: A.sale, on: day(-2), lines: [rl(A.l[0], 1, 34349)] }));
  t.same([stale.code, stale.hint.includes('34,350') && stale.hint.includes('34,349') && stale.hint.includes('FD-2026-0001')], ['stale_return', true],
    `كيس ثانٍ بالمبلغ الذي رأته الشاشة قبل الأوّل: الباقي صار 68,699 على 100 كغم، فالكيس 34,349.5 ← 34,350 (${stale.hint})`);
  const R2 = await returned(U.manager, { sale: A.sale, on: day(-2), lines: [rl(A.l[0], 1, 34350)] });
  t.same([R2.doc, norm(R2.result.total), R2.result.lines.map(lineView)], ['SR-2026-0002', '34350', [['1', '50', '34350', '30000.05', '4349.95']]],
    'الكيس الثاني بمبلغه الجديد 34,350، وكلفته 50×60,000.10÷100 = 30,000.05');
  t.same(await lotOf(R2.result.lines[0].id), { qty_in: '50', value_in: '30000.05', qty_left: '50', value_left: '30000.05', received_on: day(-2), expiry_on: null, fifo: openingStarterFifo },
    'دفعة رجوع الكيس الثاني كالأولى');
  const voidR1 = await unreturn(U.manager, R1.id, 'كيس لم يرجع');
  t.same([voidR1.ok, voidR1.value?.status, voidR1.value?.doc_no, voidR1.value?.voided_on, norm(voidR1.value?.refund_kept), norm(voidR1.value?.refund_back), await openOf(A.sale),
    (await lotOf(R1.result.lines[0].id)).qty_left, (await lotOf(R1.result.lines[0].id)).value_left],
  [true, 'void', 'SR-2026-0001', TODAY, '0', '0', '73782', '0', '0.00'],
  'إلغاء المرتجع الأوّل: البضاعة تخرج من دفعته بيوم الإلغاء، وقيده يُعكس فيعود دين الفاتورة 108,132 − 34,350 = 73,782');
  const redoRef = refusal('id_conflict_void', await giveBack(U.storekeeper, R1));
  const redoId = await giveBack(U.storekeeper, { ...R1, ref: uid() });
  const voidAgain = await unreturn(U.manager, R1.id, 'مرّة ثانية');
  t.same([redoRef.code, redoRef.hint.includes('أُلغي'), redoId.code, redoId.hint.includes('أُلغي'), voidAgain.code], ['id_conflict', true, 'id_conflict', true, 'already_void'],
    'إعادة مرتجع أُلغي بمرجعه أو بمعرّفه id_conflict «أُلغي»، وإلغاء ثانٍ already_void');
  const cashBefore = await boxBalance(BX.cash);
  const bankBefore = await boxBalance(BX.bank);
  const R3 = await returned(U.storekeeper, { sale: A.sale, lines: [rl(A.l[0], 2, 68698), rl(A.l[1], 3, 2179)], refunds: [rf(BX.cash, 10000), rf(BX.bank, 5000)] });
  t.same([R3.doc, norm(R3.result.total), norm(R3.result.refunded), norm(R3.result.credited), R3.result.lines.map(lineView), R3.result.refunds.map((g) => [g.leg_no, g.cash_account_name, norm(g.amount)])],
    ['SR-2026-0003', '70877', '15000', '55877', [['2', '100', '68698', '60000.1', '8697.9'], ['3', '3', '2179', '1650.01', '528.99']], [[1, 'الصندوق', '10000'], [2, 'المصرف', '5000']]],
    'الباقي من الكيسين بالضبط (68,698 و60,000.10)، و3 كغم نامي 3×5,084÷7 = 2,178.86 ← 2,179 بكلفة 1,650.01، والردّ 15,000 من صندوقين');
  t.same([await entriesOf(R3.id), cashBefore - (await boxBalance(BX.cash)), bankBefore - (await boxBalance(BX.bank)), await openOf(A.sale)],
    [[['return', '-70877'], ['payout', '10000'], ['payout', '5000']], 10000, 5000, '17905'],
    'قيد return وقيدا payout وحركتا صندوق، وما طُرح من الدين (55,877) لفاتورته: الباقي عليها 17,905');
  const detailR3 = await retDetail(R3.id);
  t.same([applied(detailR3), norm(detailR3.left_credit), detailR3.can_void, detailR3.void_block, detailR3.posted_by_name, detailR3.note],
    [[['FD-2026-0001', 'invoice', '55877']], '0', true, null, 'storekeeper', null], 'صفحة المرتجع: أين ذهب ما طُرح من الدين (فاتورته)، ولا رصيد باقٍ للزبون، و«ألغِ» ممكن');
  const exceeded = refusal('return_exceeds_all', await giveBack(U.owner, { sale: A.sale, lines: [rl(A.l[0], 1, 0)] }));
  t.same([exceeded.code, exceeded.hint.includes('كلّه من قبل') && exceeded.hint.includes('علف بادئ')], ['return_exceeds', true], `سطر رجع كلّه: return_exceeds «كلّه من قبل» (${exceeded.hint})`);
  const R4 = await returned(U.accountant, { sale: A.sale, lines: [rl(A.l[1], 4, 2905)] });
  const detailA = await detail(A.sale);
  t.same([R4.result.lines.map(lineView), detailA.lines.map((l) => [norm(l.returned_unit_qty), norm(l.returned_qty_base), norm(l.returned_amount), norm(l.left.unit_qty),
    norm(l.left.qty_base), norm(l.left.net), norm(l.left.cost.money.cost), l.item_archived]),
  detailA.returns.map((r) => [r.doc_no, r.status, norm(r.total), norm(r.refunded)]), norm(detailA.returned_total), detailA.can_return, detailA.return_block, norm(detailA.open),
  detailA.can_void, detailA.void_block, await balance(db, P.ali, BK.feed_mill)],
  [[['4', '4', '2905', '2200.01', '704.99']], [['3', '150', '103048', '0', '0', '0', '0', false], ['7', '7', '5084', '0', '0', '0', '0', false]],
    [['SR-2026-0001', 'void', '34349', '0'], ['SR-2026-0002', 'posted', '34350', '0'], ['SR-2026-0003', 'posted', '70877', '15000'], ['SR-2026-0004', 'posted', '2905', '0']],
    '108132', false, 'nothing_left', '15000', false, 'has_returns', '15000'],
  'آخر 4 كغم بالباقي بالضبط؛ فالفاتورة رجعت كلّها (108,132 = مجموع المرتجعات المرحَّلة، والملغى خارجها)، ولا «سجّل مرتجعاً» ولا «ألغِ»، والباقي على الزبون 15,000 = ما رُدّ له نقداً');

  // ── ٢) التوزيع: الطرح لفاتورته أوّلاً ثمّ الأقدم (مزرعة النور) ───────────────────────────────────────────────────────────────
  const B = await invoice({ party: P.farm, on: day(-3), lines: [line(I.grower, 20, '600')], payments: [leg(BX.cash, 5000)] });
  const RB = await returned(U.accountant, { sale: B.sale, on: day(-2), lines: [rl(B.l[0], 10, 6000)], refunds: [rf(BX.cash, 2000), rf(BX.bank, 1500)] });
  const detailRB = await retDetail(RB.id);
  t.same([norm(RB.result.total), norm(RB.result.credited), norm(RB.result.lines[0].cost.money.cost), applied(detailRB), await openOf(B.sale)],
    ['6000', '2500', '5500.03', [[B.doc, 'invoice', '2500']], '4500'], 'نصف فاتورة مدفوع بعضها: الردّ 3,500 والمطروح 2,500 لفاتورته');
  const Dd = await invoice({ party: P.farm, on: day(-1), lines: [line(I.grower, 10, '600')], payments: [leg(BX.cash, 4000)] });
  const RDd = await returned(U.storekeeper, { sale: Dd.sale, lines: [rl(Dd.l[0], 10, 6000)] });
  const detailRD = await retDetail(RDd.id);
  t.same([applied(detailRD), norm(detailRD.left_credit), await openOf(Dd.sale), await openOf(B.sale)], [[[B.doc, 'invoice', '4000'], [Dd.doc, 'invoice', '2000']], '0', '0', '500'],
    'مرتجع فاتورة كلّها: 2,000 لفاتورته أوّلاً ثمّ 4,000 للأقدم (B)، والتوزيعات بترتيب أيّامها');

  // ── ٣) الفائض: مرتجع على فاتورة مدفوعة كلّها يبقى رصيداً للزبون (سالم) ─────────────────────────────────────────────────────────
  const S = await invoice({ party: P.salem, on: day(-3), lines: [line(I.grower, 10, '600')], payments: [leg(BX.cash, 6000)] });
  const RS = await returned(U.owner, { sale: S.sale, on: day(-2), lines: [rl(S.l[0], 5, 3000)] });
  const detailRS = await retDetail(RS.id);
  t.same([applied(detailRS), norm(detailRS.left_credit), await balance(db, P.salem, BK.feed_mill)], [[], '3000', '-3000'],
    'فاتورة مدفوعة كلّها: المرتجع 3,000 رصيد للزبون (left_credit)، وما طُرح من شيء');

  // ── ٤) الزبون النقديّ: يُردّ له كلّه، وإلغاء مرتجعه يرجع المبلغ للصندوق ───────────────────────────────────────────────────────────
  const W1 = await invoice({ party: null, wh: W.medicine, on: day(-2),
    lines: [line(I.antibiotic, 3, '4500', { unit: UN.bottle }), line(I.antibiotic, 4, '2000', { unit: UN.ampoule })], payments: [leg(BX.cash, 18000), leg(BX.wallet, 3500)] });
  const walkParty = await walkInId();
  const partial = refusal('walk_in_refund', await giveBack(U.owner, { sale: W1.sale, lines: [rl(W1.l[0], 1, 4500)], refunds: [rf(BX.cash, 4000)] }));
  const tiny = refusal('return_too_small', await giveBack(U.owner, { sale: W1.sale, lines: [rl(W1.l[1], '0.001', 0)], refunds: [] }));
  t.same([partial.code, partial.hint.includes('4,500') && partial.hint.includes('4,000'), tiny.code], ['walk_in_refund', true, 'return_too_small'],
    `الزبون النقديّ يُردّ له كلّه (${partial.hint})، وأمبولة 0.001 تُقرَّب أساسها صفراً`);
  const cashW = await boxBalance(BX.cash);
  const RW = await returned(U.manager, { sale: W1.sale, lines: [rl(W1.l[0], 1, 4500)], refunds: [rf(BX.cash, 4500)] });
  t.same([RW.result.walk_in, RW.result.party_name, RW.result.lines.map(lineView), norm(RW.result.refunded), await balance(db, walkParty, BK.medicine), cashW - (await boxBalance(BX.cash))],
    [true, 'زبون نقديّ', [['1', '0.5', '4500', '4000', '500']], '4500', '0', 4500], 'قنينة من ثلاث: نصف لتر بـ4,500 وكلفة 4,000، تُردّ كلّها نقداً، ورصيد الزبون النقديّ صفر');
  const cashRW = await boxBalance(BX.cash);
  const voidRW = await unreturn(U.manager, RW.id, 'رجعت القنينة إلى الزبون');
  t.same([voidRW.ok, norm(voidRW.value?.refund_back), norm(voidRW.value?.refund_kept), (await boxBalance(BX.cash)) - cashRW, await balance(db, walkParty, BK.medicine)],
    [true, '4500', '0', 4500, '0'], 'إلغاء مرتجع النقديّ: الردّ يُعكس قيداً وحركةً فيرجع 4,500 للصندوق، ورصيده صفر');

  // ── ٥) القطعة: علبة لقاح من ثلاث، والكسر لا يُقبل، ودفعة الرجوع بأقرب انتهاء ─────────────────────────────────────────────────────
  const V = await invoice({ party: P.ali, wh: W.medicine, on: day(-1), lines: [line(I.vaccine, 3, '6000', { unit: UN.box10 })] });
  const notWhole = refusal('return_not_whole', await giveBack(U.owner, { sale: V.sale, lines: [rl(V.l[0], '0.25', 1500)] }));
  const RV = await returned(U.owner, { sale: V.sale, lines: [rl(V.l[0], 1, 6000)] });
  const lotV = await lotOf(RV.result.lines[0].id);
  t.same([notWhole.code, norm((await detail(V.sale)).lines[0].cost.money.cost), RV.result.lines.map(lineView), [lotV.qty_in, lotV.expiry_on, lotV.fifo === (await fifoOf(I.vaccine, W.medicine, 'opening'))]],
    ['return_not_whole', '15200', [['1', '10', '6000', '5066.67', '933.33']], ['10', '2027-03-31', true]],
    'ربع علبة = 2.5 قطعة يُرفض؛ وعلبة = 10 قطع بكلفة 10×15,200÷30، ودفعتها بأقرب انتهاء (31/03/2027) وترتيب أوّل دفعة سُحب منها');

  // ── ٦) ما سُحب من دفعة الرجوع: إلغاء المرتجع lot_consumed حتى يُلغى ما سحب منها ─────────────────────────────────────────────────
  const Gs = await invoice({ party: P.race, on: day(-2), lines: [line(I.finisher, 100, '700')] });
  const RG = await returned(U.owner, { sale: Gs.sale, on: day(-1), lines: [rl(Gs.l[0], 40, 28000)] });
  const G2 = await invoice({ party: P.race, lines: [line(I.finisher, 50, '700')] });
  const consumed = refusal('lot_consumed', await unreturn(U.owner, RG.id));
  const detailRG = await retDetail(RG.id);
  samples.lotConsumed = detailRG;
  t.same([norm(RG.result.lines[0].cost.money.cost), norm((await detail(G2.sale)).lines[0].cost.money.cost), consumed.code, consumed.hint.includes(G2.doc), detailRG.can_void, detailRG.void_block],
    ['20000', '25200', 'lot_consumed', true, false, 'lot_consumed'],
    `40 كغم رجعت بكلفة 20,000 وسحبتها فاتورة اليوم أوّلاً (ترتيبها قبل الشراء): 20,000 + 10×520؛ فإلغاء المرتجع يُرفض باسم الفاتورة (${consumed.hint})`);
  t.same(detailRG.void_doc, { id: G2.sale, kind: 'sale', label: G2.doc }, 'صفحة المرتجع تسمّي الفاتورة التي سحبت من دفعته (void_doc) كما يسمّيها الرفض');
  const voidG2 = await call(db, U.owner, VS, [G2.sale, 'فاتورة خاطئة', uid()]);
  const voidRG = await unreturn(U.owner, RG.id);
  t.same([voidG2.ok, voidRG.ok, await stockOf(I.finisher, W.feed)], [true, true, '100'], 'بعد إلغاء الفاتورة التي سحبت: المرتجع يُلغى، ورصيد الناهي 100 (الشراء وحده)');

  // ── ٧) جرد معتمد بعد المرتجع: إلغاؤه count_superseded ──────────────────────────────────────────────────────────────────────
  const K = await invoice({ party: P.farm, on: day(-2), lines: [line(I.counted, 10, '400')] });
  const RK = await returned(U.owner, { sale: K.sale, on: day(-1), lines: [rl(K.l[0], 5, 2000)] });
  const countId = await db.asUser(U.manager, async (q) => {
    const created = (await q('insert into public.stock_counts (warehouse_id, counted_on) values ($1, $2) returning id', [W.feed, TODAY])).rows[0].id;
    await q('insert into public.stock_count_lines (doc_id, item_id, counted_qty) values ($1, $2, 95)', [created, I.counted]);
    return created;
  }, { commit: true });
  const countVersion = () => scalar('select version as v from public.stock_counts where id = $1', [countId]);
  await one(U.manager, 'select public.submit_count($1, $2, $3)', [countId, await countVersion(), uid()]);
  await one(U.manager, "select public.post_count($1, $2, public.preview_count($1) ->> 'plan', $3)", [countId, await countVersion(), uid()]);
  const superseded = refusal('count_superseded', await unreturn(U.owner, RK.id));
  const detailRK = await retDetail(RK.id);
  samples.countSuperseded = detailRK;
  t.same([superseded.code, detailRK.void_block, detailRK.can_void, await openOf(K.sale)], ['count_superseded', 'count_superseded', false, '2000'],
    'جرد اليوم المعتمد بعد المرتجع: إلغاؤه يُرفض، والصفحة تقول لماذا، والمرتجع طرح 2,000 من فاتورته');
  t.same(detailRK.void_doc, null, 'count_superseded: لا مستند سحب يُسمّى (void_doc null)');

  // ── ٨) مادّة مؤرشفة، ومخزن مؤرشف، وفاتورة ملغاة ────────────────────────────────────────────────────────────────────────────
  const O = await invoice({ party: P.farm, on: day(-2), lines: [line(I.old, 10, '500')] });
  await one(U.owner, 'update public.items set archived_at = now() where id = $1 returning id', [I.old]);
  const Z = await invoice({ party: P.farm, wh: W.fuel, on: day(-2), lines: [line(I.diesel, 10, '1000')] });
  await one(U.owner, 'update public.warehouses set archived_at = now() where id = $1 returning id', [W.fuel]);
  const X = await invoice({ party: P.farm, on: day(-2), lines: [line(I.grower, 1, '600')] });
  await one(U.owner, VS, [X.sale, 'فاتورة خاطئة', uid()]);
  const detailO = await detail(O.sale);
  t.same([detailO.return_block, detailO.can_return, detailO.lines[0].item_archived, (await detail(Z.sale)).return_block, (await detail(X.sale)).return_block],
    ['item_archived', false, true, 'warehouse_archived', 'already_void'], 'return_block بترتيب فحوص الكاتب: كلّ ما بقي من موادّ مؤرشفة، والمخزن مؤرشف، والفاتورة ملغاة');

  // ── ٩) الرفض: كلّ حالة برمزها (فاتورة T اليوم: 10 كغم نامي وكيس بادئ) ─────────────────────────────────────────────────────────
  const T = await invoice({ party: P.farm, lines: [line(I.grower, 10, '600'), line(I.starter, 1, '35000', { unit: UN.bag })] });
  const tl = () => [rl(T.l[0], 1, 600)];
  const R = {
    id_required: await giveBack(U.owner, { id: null, sale: T.sale, lines: tl() }),
    id_required_line: await giveBack(U.owner, { sale: T.sale, lines: [{ ...rl(T.l[0], 1, 600), id: 'ليس معرّفاً' }] }),
    bad_lines: await giveBack(U.owner, { sale: T.sale, rawLines: JSON.stringify({ sale_line_id: T.l[0] }) }),
    no_lines: await giveBack(U.owner, { sale: T.sale, lines: [] }),
    too_many_lines: await giveBack(U.owner, { sale: T.sale, lines: Array.from({ length: 101 }, () => rl(T.l[0], 1, 600)) }),
    bad_lines_twice: await giveBack(U.owner, { sale: T.sale, lines: [rl(T.l[0], 1, 600), rl(T.l[0], 2, 1200)] }),
    bad_lines_amount: await giveBack(U.owner, { sale: T.sale, lines: [{ id: uid(), sale_line_id: T.l[0], qty: '1' }] }),
    bad_refunds: await giveBack(U.owner, { sale: T.sale, lines: tl(), rawRefunds: '{"x": 1}' }),
    too_many_refunds: await giveBack(U.owner, { sale: T.sale, lines: tl(), refunds: Array.from({ length: 6 }, () => rf(uid(), 1)) }),
    cash_account_required: await giveBack(U.owner, { sale: T.sale, lines: tl(), refunds: [{ id: uid(), cash_account_id: null, amount: '100' }] }),
    duplicate_box: await giveBack(U.owner, { sale: T.sale, lines: tl(), refunds: [rf(BX.cash, 100), rf(BX.cash, 200)] }),
    amount_not_positive: await giveBack(U.owner, { sale: T.sale, lines: tl(), refunds: [rf(BX.cash, 0)] }),
    amount_not_whole_dinar: await giveBack(U.owner, { sale: T.sale, lines: tl(), refunds: [rf(BX.cash, '100.5')] }),
    bad_note: await giveBack(U.owner, { sale: T.sale, lines: tl(), note: 'م'.repeat(501) }),
    date_in_future: await giveBack(U.owner, { sale: T.sale, lines: tl(), on: day(1) }),
    date_too_old: await giveBack(U.owner, { sale: T.sale, lines: tl(), on: day(-8) }),
    doc_not_found: await giveBack(U.owner, { sale: uid(), lines: tl() }),
    sale_void: await giveBack(U.owner, { sale: X.sale, lines: [rl(X.l[0], 1, 600)] }),
    return_before_sale: await giveBack(U.owner, { sale: T.sale, lines: tl(), on: day(-1) }),
    line_not_in_sale: await giveBack(U.owner, { sale: T.sale, lines: [rl(B.l[0], 1, 600)] }),
    qty_not_positive: await giveBack(U.owner, { sale: T.sale, lines: [rl(T.l[0], 0, 0)] }),
    qty_not_positive_digits: await giveBack(U.owner, { sale: T.sale, lines: [rl(T.l[0], '1.2345', 741)] }),
    return_exceeds: await giveBack(U.owner, { sale: T.sale, lines: [rl(T.l[0], 11, 6600)] }),
    refund_exceeds: await giveBack(U.owner, { sale: T.sale, lines: tl(), refunds: [rf(BX.cash, 700)] }),
    cash_account_not_found: await giveBack(U.owner, { sale: T.sale, lines: tl(), refunds: [rf(uid(), 100)] }),
    cash_account_archived: await giveBack(U.owner, { sale: T.sale, lines: tl(), refunds: [rf(BX.closed, 100)] }),
    item_archived: await giveBack(U.owner, { sale: O.sale, lines: [rl(O.l[0], 1, 500)] }),
    warehouse_archived: await giveBack(U.owner, { sale: Z.sale, lines: [rl(Z.l[0], 1, 1000)] }),
    id_conflict: await giveBack(U.owner, { id: R2.id, sale: T.sale, lines: tl() }),
    ref_reused: await giveBack(U.manager, { ...R2, note: 'ملاحظة أخرى' }),
  };
  const SAME_AS = { id_required_line: 'id_required', bad_lines_twice: 'bad_lines', bad_lines_amount: 'bad_lines', qty_not_positive_digits: 'qty_not_positive' };
  for (const [key, result] of Object.entries(R)) refusal(`return.${key}`, result);
  t.same(Object.fromEntries(Object.entries(R).map(([key, result]) => [key, shownOf(result)])), Object.fromEntries(Object.keys(R).map((key) => [key, SAME_AS[key] ?? key])),
    'رفض المرتجع: كلّ حالة برمزها');
  t.ok(R.return_exceeds.hint.includes('10 كغم') && R.return_exceeds.hint.includes('11 كغم') && R.return_exceeds.hint.includes(T.doc),
    `أكثر من الباقي يسمّي الباقي والمكتوب وفاتورته (${R.return_exceeds.hint})`);
  t.ok(R.refund_exceeds.hint.includes('700') && R.refund_exceeds.hint.includes('600'), `الردّ أكثر من المرتجع يسمّيهما (${R.refund_exceeds.hint})`);
  t.ok(R.sale_void.hint.includes(X.doc) && R.return_before_sale.hint.includes(T.doc) && R.id_conflict.hint.includes('غير الذي أرسلته'),
    `الفاتورة الملغاة والتاريخ قبل البيع بأرقامهما، والمعرّف المستعمل (${R.sale_void.hint} | ${R.return_before_sale.hint})`);
  const VRF = {
    reason_required: await unreturn(U.owner, R2.id, '  '),
    doc_not_found: await unreturn(U.owner, uid()),
    already_void: await unreturn(U.owner, R1.id),
  };
  for (const [key, result] of Object.entries(VRF)) refusal(`void_return.${key}`, result);
  t.same(Object.fromEntries(Object.entries(VRF).map(([key, result]) => [key, shownOf(result)])), { reason_required: 'reason_required', doc_not_found: 'doc_not_found', already_void: 'already_void' },
    'رفض إلغاء المرتجع: بلا سبب، وغير موجود، وملغى');
  t.eq(await openOf(T.sale), '41000', 'لا رفض يمسّ الفاتورة: دينها كما هو');

  // ── ١٠) الصلاحيات: كلّ عضو يسجّل المرتجع ويلغيه ويصحّح (0034 «الكلّ مثل المالك»، بمعاملة ترجع) ─────────────────────────────────────
  const permOf = async (user) => db.asUser(user, async (q) => {
    const ret = uid();
    const a = (await q(SR, retArgs({ id: ret, sale: T.sale, lines: tl() }))).rows[0].v.status;
    const b = (await q(VR, [ret, 'تجربة', uid()])).rows[0].v.status;
    const c = (await q(RD, [ret])).rows[0].v.status;
    const d = (await q(CS, corrArgs({ old: T.sale, party: P.farm, lines: [line(I.grower, 10, '600')] }))).rows[0].v.sale.status;
    return [a, b, c, d].join('/');
  }).catch((error) => error.message);
  const roles = ['owner', 'manager', 'storekeeper', 'accountant', 'hallWorker', 'viewer'];
  const perms = {};
  for (const role of roles) perms[role] = await permOf(U[role]);
  t.same(perms, Object.fromEntries(roles.map((role) => [role, 'posted/void/void/posted'])), 'كلّ عضو: مرتجع ثمّ إلغاؤه ثمّ صفحته ثمّ تصحيح الفاتورة');

  // ── ١١) فاتورة بمرتجع لا تُلغى ولا تُصحَّح قبله ────────────────────────────────────────────────────────────────────────────
  const hasReturns = refusal('has_returns', await call(db, U.owner, VS, [B.sale, 'فاتورة خاطئة', uid()]));
  const detailB = await detail(B.sale);
  t.same([hasReturns.code, hasReturns.hint.includes(RB.doc) && hasReturns.hint.includes(B.doc), detailB.can_void, detailB.void_block, detailB.can_return, detailB.return_block,
    detailB.lines.map((l) => [norm(l.returned_unit_qty), norm(l.left.unit_qty), norm(l.left.net), norm(l.left.cost.money.cost)])],
  ['has_returns', true, false, 'has_returns', true, null, [['10', '10', '6000', '5500.03']]], `إلغاء فاتورة عليها مرتجع يسمّيه (${hasReturns.hint})`);

  // ── ١٢) قفل الفترة (بمعاملة ترجع) ─────────────────────────────────────────────────────────────────────────────────────
  const locked = await mutant(db, U.owner, [], async ({ attempt }) => {
    const lock = await attempt(U.owner, async (q) => (await q('select public.set_period_lock($1) as v', [day(-1)])).rows[0].v);
    const before = await attempt(U.owner, async (q) => (await q(SR, retArgs({ sale: T.sale, on: day(-1), lines: tl() }))).rows[0].v);
    const through = await attempt(U.owner, async (q) => (await q('update public.period_locks set locked_through = $1 where org_id = $2 returning locked_through::text as v', [TODAY, org])).rows[0].v, 'postgres');
    const unvoid = await attempt(U.owner, async (q) => (await q(VR, [RS.id, 'تجربة', uid()])).rows[0].v);
    const corr = await attempt(U.owner, async (q) => (await q(CS, corrArgs({ old: T.sale, party: P.farm, lines: [line(I.grower, 10, '600')] }))).rows[0].v);
    const blocks = await attempt(U.owner, async (q) => [(await q(RD, [RS.id])).rows[0].v.void_block, (await q(DT, [T.sale])).rows[0].v.return_block]);
    return { lock: lock.ok, through: through.value, before: shownOf(before), unvoid: shownOf(unvoid), corr: shownOf(corr), blocks: blocks.value };
  });
  t.same(locked, { lock: true, through: TODAY, before: 'period_locked', unvoid: 'period_locked', corr: 'period_locked', blocks: ['period_locked', 'period_locked'] },
    'قفل الفترة: لا مرتجع بيوم مقفل، ولا إلغاء ولا تصحيح واليوم ضمن القفل، والصفحتان تقولان لماذا');

  // ── ١٣) التصحيح: الإلغاء والفاتورة الجديدة بمعاملة واحدة ─────────────────────────────────────────────────────────────────────
  const E = await invoice({ party: P.ali, on: day(-1), lines: [line(I.starter, 2, '35000', { unit: UN.bag })], payments: [leg(BX.cash, 10000)] });
  const F = await invoice({ party: P.ali, on: day(-1), lines: [line(I.grower, 5, '600')] });
  const aliBefore = Number(await balance(db, P.ali, BK.feed_mill));
  const corrE = { ref: uid(), old: E.sale, reason: 'السعر', sale: uid(), party: P.ali, on: day(-1), lines: [line(I.starter, 2, '34000', { unit: UN.bag })] };
  const fixedE = await correct(U.manager, corrE);
  const fixedAgain = await correct(U.manager, corrE);
  const dE = await detail(E.sale);
  const dE2 = await detail(corrE.sale);
  t.same([fixedE.ok, fixedE.value?.old, norm(fixedE.value?.sale?.total), fixedE.value?.sale?.status, canon(fixedAgain.value) === canon(fixedE.value),
    dE.status, dE.void_reason, dE.corrected_by, dE.corrects, dE2.corrects, dE2.corrected_by, Number(await balance(db, P.ali, BK.feed_mill)) - aliBefore],
  [true, { id: E.sale, doc_no: E.doc }, '68000', 'posted', true, 'void', 'تصحيح: السعر', { id: corrE.sale, doc_no: fixedE.value?.sale?.doc_no }, null,
    { id: E.sale, doc_no: E.doc }, null, -2000],
  `تصحيح السعر: القديمة ملغاة بسبب «تصحيح: السعر» والجديدة مرحَّلة وكلّ منهما تشير للأخرى، والإعادة بالمرجع ترجع الجواب نفسه، ودين الزبون نقص 2,000 والمدفوع باقٍ له (${fixedE.code ?? ''} ${fixedE.hint ?? ''})`);
  const invoicesBefore = Number(await scalar("select count(*)::int as v from public.sales_invoices where org_id = $1 and status = 'posted'", [org]));
  const C = {
    already_void: await correct(U.manager, { old: E.sale, party: P.ali, lines: [line(I.grower, 1, '600')] }),
    id_conflict_same: await correct(U.manager, { old: F.sale, sale: F.sale, lines: [line(I.grower, 1, '600')] }),
    id_conflict_taken: await correct(U.manager, { old: F.sale, sale: A.sale, lines: [line(I.grower, 1, '600')] }),
    has_returns: await correct(U.manager, { old: B.sale, party: P.farm, lines: [line(I.grower, 1, '600')] }),
    insufficient_stock: await correct(U.manager, { old: F.sale, lines: [line(I.starter, 100, '35000', { unit: UN.bag })] }),
    no_lines: await correct(U.manager, { old: F.sale, lines: [] }),
    doc_not_found: await correct(U.manager, { old: uid(), lines: [line(I.grower, 1, '600')] }),
    id_required: await correct(U.manager, { old: null, lines: [line(I.grower, 1, '600')] }),
  };
  const C_SAME = { id_conflict_same: 'id_conflict', id_conflict_taken: 'id_conflict' };
  for (const [key, result] of Object.entries(C)) refusal(`correct.${key}`, result);
  t.same(Object.fromEntries(Object.entries(C).map(([key, result]) => [key, shownOf(result)])), Object.fromEntries(Object.keys(C).map((key) => [key, C_SAME[key] ?? key])),
    'رفض التصحيح: كلّ حالة برمزها، ورفض الفاتورة الجديدة (النقص وبلا سطور) يُرجع الإلغاء معه');
  t.same([(await detail(F.sale)).status, (await detail(corrE.sale)).status, Number(await scalar("select count(*)::int as v from public.sales_invoices where org_id = $1 and status = 'posted'", [org]))],
    ['posted', 'posted', invoicesBefore], 'بعد كلّ رفض: القديمة مرحَّلة كما كانت، ولا فاتورة جديدة');
  const Q = await invoice({ party: P.race, on: day(-1), lines: [line(I.race, 100, '650')] });
  const corrQ = { old: Q.sale, sale: uid(), party: P.race, on: day(-1), lines: [line(I.race, 90, '650')] };
  const fixedQ = await correct(U.storekeeper, corrQ);
  const Q2 = { sale: corrQ.sale, l: corrQ.lines.map((x) => x.line_id), doc: fixedQ.value?.sale?.doc_no };
  t.same([fixedQ.ok, norm(fixedQ.value?.sale?.total), (await detail(Q.sale)).void_reason, await stockOf(I.race, W.feed)], [true, '58500', 'تصحيح', '10'],
    'تصحيح الكمية (الأمين، بلا سبب): «تصحيح»، والمخزون 100 رجعت و90 خرجت');
  const corrF = { old: F.sale, sale: uid(), party: P.salem, on: day(-1), lines: [line(I.grower, 5, '600')] };
  const aliF = Number(await balance(db, P.ali, BK.feed_mill));
  const salemF = Number(await balance(db, P.salem, BK.feed_mill));
  const fixedF = await correct(U.accountant, corrF);
  t.same([fixedF.ok, fixedF.value?.sale?.party_name, Number(await balance(db, P.ali, BK.feed_mill)) - aliF, Number(await balance(db, P.salem, BK.feed_mill)) - salemF],
    [true, 'سالم', -3000, 3000], 'تصحيح الجهة: الدين ينتقل من أبي علي إلى سالم');
  const W2 = await invoice({ party: null, wh: W.medicine, on: day(-1), lines: [line(I.vaccine, 2, '6000', { unit: UN.box10 })], payments: [leg(BX.cash, 12000)] });
  const cashW2 = await boxBalance(BX.cash);
  const corrW = { old: W2.sale, sale: uid(), wh: W.medicine, party: null, lines: [line(I.vaccine, 1, '6000', { unit: UN.box10 })], payments: [leg(BX.cash, 6000)] };
  const fixedW = await correct(U.owner, corrW);
  t.same([fixedW.ok, fixedW.value?.sale?.walk_in, (await boxBalance(BX.cash)) - cashW2, await balance(db, walkParty, BK.medicine)], [true, true, -6000, '0'],
    'تصحيح فاتورة نقديّة: سيقان القديمة تُردّ والجديدة تُقبض، فالصندوق −6,000 ورصيد النقديّ صفر');

  // ── ١٤) التزامن ───────────────────────────────────────────────────────────────────────────────────────────────────
  const race2 = async (userA, sqlA, argsA, userB, sqlB, argsB) => {
    const a = await db.session(userA);
    const b = await db.session(userB);
    try {
      const a1 = await a.run(sqlA, argsA);
      const p2 = b.run(sqlB, argsB);
      const st2 = await db.settle(p2, b.pid);
      await a.commit();
      const b1 = await p2;
      await b.commit();
      return { a1, st2, b1 };
    } finally {
      await a.rollback();
      await b.rollback();
    }
  };
  const twoReturns = await race2(U.manager, SR, retArgs({ sale: Q2.sale, lines: [rl(Q2.l[0], 60, 39000)] }), U.storekeeper, SR, retArgs({ sale: Q2.sale, lines: [rl(Q2.l[0], 60, 39000)] }));
  t.same([twoReturns.a1.ok, twoReturns.st2, twoReturns.b1.ok, twoReturns.b1.error], [true, 'blocked', false, 'return_exceeds'],
    `مرتجعان معاً لـ60 كغم من 90: الثاني ينتظر الأوّل ثمّ يرى الباقي 30 (${twoReturns.a1.error ?? ''})`);
  const H = await invoice({ party: P.farm, lines: [line(I.grower, 2, '600')] });
  const retVsVoid = await race2(U.manager, SR, retArgs({ sale: H.sale, lines: [rl(H.l[0], 1, 600)] }), U.owner, VS, [H.sale, 'تجربة', uid()]);
  const H2 = await invoice({ party: P.farm, lines: [line(I.grower, 2, '600')] });
  const voidVsRet = await race2(U.owner, VS, [H2.sale, 'تجربة', uid()], U.manager, SR, retArgs({ sale: H2.sale, lines: [rl(H2.l[0], 1, 600)] }));
  const I1 = await invoice({ party: P.farm, lines: [line(I.grower, 3, '600')] });
  const corrVsSale = await race2(U.manager, CS, corrArgs({ old: I1.sale, party: P.farm, lines: [line(I.grower, 4, '600')] }), U.storekeeper, V2,
    saleArgs({ party: P.salem, lines: [line(I.grower, 1, '600')] }));
  t.same([[retVsVoid.a1.ok, retVsVoid.st2, retVsVoid.b1.error], [voidVsRet.a1.ok, voidVsRet.st2, voidVsRet.b1.error], [corrVsSale.a1.ok, corrVsSale.st2, corrVsSale.b1.ok]],
    [[true, 'blocked', 'has_returns'], [true, 'blocked', 'sale_void'], [true, 'blocked', true]],
    'المرتجع والإلغاء معاً (أيّهما أوّلاً)، والتصحيح وبيع المادّة نفسها: الثاني ينتظر ثمّ يرى ما ثبت');

  // ── ١٥) القرّاء ──────────────────────────────────────────────────────────────────────────────────────────────────
  const ov = await read(U.owner, OV, [day(-7), TODAY]);
  const indep = (await db.admin(`select
      (select coalesce(sum(total), 0) from public.sales_invoices where org_id = $1 and status = 'posted' and sold_on between $2 and $3)::text as sales,
      (select coalesce(sum(c.cost), 0) from public.sales_line_costs c join public.sales_invoices s on s.id = c.sale_id
        where s.org_id = $1 and s.status = 'posted' and s.sold_on between $2 and $3)::text as scost,
      (select count(*) from public.sales_invoices where org_id = $1 and status = 'posted' and sold_on between $2 and $3)::int as sn,
      (select coalesce(sum(total), 0) from public.sales_returns where org_id = $1 and status = 'posted' and returned_on between $2 and $3)::text as returns,
      (select coalesce(sum(refunded), 0) from public.sales_returns where org_id = $1 and status = 'posted' and returned_on between $2 and $3)::text as refunded,
      (select coalesce(sum(y.cost), 0) from public.sales_return_lines y join public.sales_returns h on h.id = y.return_id
        where h.org_id = $1 and h.status = 'posted' and h.returned_on between $2 and $3)::text as rcost,
      (select count(*) from public.sales_returns where org_id = $1 and status = 'posted' and returned_on between $2 and $3)::int as rn,
      (select count(*) from public.sales_returns where org_id = $1 and status = 'void' and returned_on between $2 and $3)::int as rv`, [org, day(-7), TODAY])).rows[0];
  const netRevenue = dec(cents(indep.sales) - cents(indep.returns), 2);
  const netCost = dec(cents(indep.scost) - cents(indep.rcost), 2);
  const netProfit = dec(cents(indep.sales) - cents(indep.returns) - cents(indep.scost) + cents(indep.rcost), 2);
  t.same([ov.totals.returns.count, ov.totals.returns.voided, norm(ov.totals.returns.money.amount), norm(ov.totals.returns.money.refunded), norm(ov.totals.returns.cost.money.cost),
    norm(ov.totals.net.money.revenue), norm(ov.totals.net.cost.money.cost), norm(ov.totals.net.cost.money.profit), ov.returns.length, ov.returns_more, norm(ov.totals.money.revenue)],
  [indep.rn, indep.rv, norm(indep.returns), norm(indep.refunded), norm(indep.rcost), norm(netRevenue), norm(netCost), norm(netProfit), indep.rn + indep.rv, false, norm(indep.sales)],
  'sales_overview: مرتجعات المدّة بيومها ومجاميعها، والصافي = المبيعات − المرتجع (والمفتاح القديم revenue بمعناه)');
  t.ok(indep.rn >= 9 && indep.rv >= 3 && cents(indep.returns) > 0n, `ضابط: في المدّة مرتجعات مرحَّلة (${indep.rn}) وملغاة (${indep.rv})`);
  const rowOf = (sale) => ov.rows.find((r) => r.id === sale);
  const retRow = ov.returns.find((r) => r.id === R3.id);
  t.same([[norm(rowOf(A.sale).returned), rowOf(A.sale).has_returns, rowOf(A.sale).can_void], [norm(rowOf(B.sale).returned), rowOf(B.sale).has_returns], [norm(rowOf(T.sale).returned), rowOf(T.sale).has_returns],
    [retRow.doc_no, retRow.sale_doc_no, retRow.party_name, norm(retRow.total), norm(retRow.refunded), retRow.lines_count, retRow.first_item_name, retRow.status]],
  [['108132', true, false], ['6000', true], ['0', false], ['SR-2026-0003', 'FD-2026-0001', 'أبو علي', '70877', '15000', 2, 'علف بادئ', 'posted']],
  'لكلّ فاتورة ما رجع منها (المرحَّل)، وصفّ المرتجع برقمه وفاتورته وجهته ومبلغه ومردوده');
  const raw = (await db.admin(`select s.id as sale_id, s.sold_on::text as on_date, s.party_id, s.posted_by, s.warehouse_id, l.item_id, i.kind,
      l.line_total::text as sales, '0' as returns, (l.line_discount + l.invoice_discount_share)::text as discount, c.cost::text as cost, l.qty::text as qty
    from public.sales_invoices s join public.sales_lines l on l.sale_id = s.id join public.sales_line_costs c on c.line_id = l.id join public.items i on i.id = l.item_id
    where s.org_id = $1 and s.status = 'posted' and s.sold_on between $2 and $3
    union all
    select null, h.returned_on::text, s.party_id, s.posted_by, s.warehouse_id, l.item_id, i.kind, '0', y.amount::text, '0', (-y.cost)::text, (-y.qty_base)::text
    from public.sales_returns h join public.sales_return_lines y on y.return_id = h.id join public.sales_lines l on l.id = y.sale_line_id
    join public.sales_invoices s on s.id = h.sale_id join public.items i on i.id = l.item_id
    where h.org_id = $1 and h.status = 'posted' and h.returned_on between $2 and $3`, [org, day(-7), TODAY])).rows;
  const sortedKeys = (o) => Object.fromEntries(Object.entries(o).sort(([x], [y]) => (x < y ? -1 : x > y ? 1 : 0)));
  const keyOf = { party: (r) => r.party_id, item: (r) => r.item_id, day: (r) => r.on_date, seller: (r) => r.posted_by, warehouse: (r) => r.warehouse_id, kind: (r) => r.kind,
    month: (r) => r.on_date.slice(0, 7) };
  const grouped = (group) => {
    const m = new Map();
    for (const r of raw) {
      const k = keyOf[group](r);
      const g = m.get(k) ?? { sales: new Set(), sold: 0n, back: 0n, discount: 0n, cost: 0n, qty: 0n };
      if (r.sale_id) g.sales.add(r.sale_id);
      g.sold += cents(r.sales);
      g.back += cents(r.returns);
      g.discount += cents(r.discount);
      g.cost += cents(r.cost);
      g.qty += units(r.qty, 3);
      m.set(k, g);
    }
    return Object.fromEntries([...m].map(([k, g]) => [k, [g.sales.size, norm(dec(g.sold - g.back, 2)), norm(dec(g.sold, 2)), norm(dec(g.back, 2)), norm(dec(g.discount, 2)),
      norm(dec(g.cost, 2)), norm(dec(g.sold - g.back - g.cost, 2)), group === 'item' ? norm(dec(g.qty, 3)) : null]]));
  };
  const reports = {};
  for (const group of ['party', 'item', 'day', 'seller', 'warehouse', 'kind', 'month']) {
    const rep = await read(U.owner, RE, [day(-7), TODAY, group]);
    reports[group] = rep;
    const got = Object.fromEntries(rep.rows.map((r) => [r.key, [r.count, norm(r.money.revenue), norm(r.money.sales), norm(r.money.returns), norm(r.money.discount),
      norm(r.cost.money.cost), norm(r.cost.money.profit), group === 'item' ? norm(r.qty) : null]]));
    t.same(sortedKeys(got), sortedKeys(grouped(group)), `sales_report بـ${group}: لكلّ مفتاح عدد فواتير المدّة والصافي والمبيعات والمرتجع والخصم والكلفة والربح`);
  }
  t.same([norm(reports.party.totals.money.revenue), norm(reports.month.totals.money.returns), reports.party.totals.count],
    [norm(ov.totals.net.money.revenue), norm(indep.returns), indep.sn], 'مجموع التقرير = صافي المبيعات، ومرتجعه = مرتجع المدّة، وعدده فواتيرها');
  const sellerRow = reports.seller.rows.find((r) => r.key === U.storekeeper);
  const dayRow = reports.day.rows.find((r) => r.key === TODAY);
  t.same([sellerRow?.label, typeof dayRow?.count, (await call(db, U.owner, RE, [day(-7), TODAY, 'week'], { commit: false })).code],
    ['storekeeper', 'number', 'bad_group'], 'البائع باسمه، واليوم بعدد فواتيره وحدها، والتجميع غير المعروف bad_group');
  const money = await db.asOwner(async (q) => (await q(MS, [day(-7), TODAY])).rows[0].v, U.owner);
  t.same([money.count, norm(money.revenue), norm(money.cost), norm(money.gross), money.returns.count, norm(money.returns.amount), norm(money.returns.cost)],
    [indep.sn, norm(netRevenue), norm(netCost), norm(netProfit), indep.rn, norm(indep.returns), norm(indep.rcost)], 'money_sales: الإيراد والكلفة صافيان بعد مرتجع المدّة، ومفتاح returns');
  const entryOf = (sql, params) => db.asOwner(async (q) => (await q(sql, params)).rows[0].v, U.owner);
  const retEntry = await entryOf('select private.entry_detail(return_entry_id) as v from public.sales_returns where id = $1', [R3.id]);
  const refundEntry = await entryOf('select private.entry_detail(payout_entry_id) as v from public.sales_return_refunds where return_id = $1 and leg_no = 2', [R3.id]);
  t.same([retEntry.type, retEntry.doc_no, retEntry.status, retEntry.sale.doc_no, retEntry.warehouse.name,
    retEntry.lines.map((l) => [l.item_name, l.unit_label, norm(l.unit_qty), norm(l.qty), l.base_unit, norm(l.amount)]), norm(retEntry.total), norm(retEntry.refunded), retEntry.walk_in,
    refundEntry.type, refundEntry.doc_no, refundEntry.account.name, refundEntry.leg_no, refundEntry.sale.doc_no, refundEntry.walk_in],
  ['sale_return', 'SR-2026-0003', 'posted', 'FD-2026-0001', feedName, [['علف بادئ', 'كيس 50 كغم', '2', '100', 'kg', '68698'], ['علف نامي', 'kg', '3', '3', 'kg', '2179']], '70877', '15000', false,
    'sale_refund', 'SR-2026-0003', 'المصرف', 2, 'FD-2026-0001', false],
  'تفصيل القيد في الكشف: المرتجع بسطوره ووحداتها، والردّ النقديّ بصندوق ساقه وفاتورته');
  const mm = await read(U.owner, MM, [day(-7), TODAY]);
  t.same(mm.rows.filter((r) => r.doc_id === R3.id).map((r) => [r.class, r.kind, r.doc_kind, r.account_name, norm(r.inflow), norm(r.outflow), r.doc_no, r.party_name])
    .sort((a, b) => a[3].localeCompare(b[3])),
  [['sale_refund', 'party_payout', 'sale_return', 'الصندوق', '0', '10000', 'SR-2026-0003', 'أبو علي'], ['sale_refund', 'party_payout', 'sale_return', 'المصرف', '0', '5000', 'SR-2026-0003', 'أبو علي']]
    .sort((a, b) => a[3].localeCompare(b[3])),
  'حركة الأموال: الردّ النقديّ صنفه sale_refund بصندوقه ورقم مرتجعه وجهته');
  t.ok(mm.rows.length > 0 && mm.rows.every((r) => r.class === 'sale_refund'), `التصفية بالصنف sale_refund وحده (${mm.rows.length} حركة)`);
  const led = await read(U.owner, LG, [I.starter, W.feed, TODAY]);
  t.same(led.rows.filter((r) => r.kind === 'sale_return').map((r) => [r.on, r.doc, norm(r.in), norm(r.out), r.reversal, r.voided, r.of_sale?.doc_no, r.party?.name, r.reason, r.note]), [
    [day(-2), 'SR-2026-0001', '50', null, false, true, 'FD-2026-0001', 'أبو علي', 'كيس لم يرجع', 'كيس ممزّق'],
    [day(-2), 'SR-2026-0002', '50', null, false, false, 'FD-2026-0001', 'أبو علي', null, null],
    [TODAY, 'SR-2026-0001', null, '50', true, false, 'FD-2026-0001', 'أبو علي', 'كيس لم يرجع', 'كيس ممزّق'],
    [TODAY, 'SR-2026-0003', '100', null, false, false, 'FD-2026-0001', 'أبو علي', null, null],
  ], 'دفتر المادّة: المرتجع وارد بيومه برقمه وفاتورته وجهته، والملغى بعد يومه سطران («ملغى» ثمّ عكسه بسببه)');
  const memo = await db.asOwner(async (q) => (await q("select private.stock_doc_memo('sale_return', $1, $2) as m, private.stock_doc_label('sale_return', $1) as l", [R2.id, W.feed])).rows[0], U.owner);
  t.same([memo.m, memo.l], ['مرتجع من أبو علي (الفاتورة FD-2026-0001)', 'SR-2026-0002'], 'بيان الحركة ورقمها في حركات المادّة');

  // ── ١٦) الثوابت وضوابطها ─────────────────────────────────────────────────────────────────────────────────────────
  t.same(await db.asService((q) => verifyMap(q, 'verify_sale_returns')), RETURN_ZERO, 'verify_sale_returns صفر: جزئيّ وباقٍ وصندوقان ونقديّ وملغى وقطعة وتصحيحات');
  t.same([await zeroOf('verify_sales'), await zeroOf('verify_ledger'), await zeroOf('verify_stock'), await zeroOf('verify_money')], [[], [], [], []],
    'verify_sales وverify_ledger وverify_stock وverify_money صفر بعد المرتجعات والتصحيحات');
  const planted = async (statements) => db.asOwner(async (q) => {
    for (const [sql, params] of statements) await q(sql, params);
    return verifyMap(q, 'verify_sale_returns');
  });
  const off = (table) => [`alter table public.${table} disable trigger user`];
  const R3A1 = R3.result.lines[0].id;
  const controls = {
    return_shape: await planted([off('sales_returns'), ['update public.sales_returns set total = total + 1 where id = $1', [R2.id]]]),
    // المبلغ ولقطة الباقي معاً (قيد الصفّ: المبلغ لا يزيد على لقطته)، فيعبر شكل السطر ويزيد ما رجع من السطر على صافيه.
    return_limits: await planted([off('sales_return_lines'), ['update public.sales_return_lines set amount = amount + 1, left_net = left_net + 1 where id = $1', [R3A1]]]),
    return_moves: await planted([off('stock_lots'), ['update public.stock_lots set fifo_seq = fifo_seq + 1 where id = (select lot_id from public.sales_return_lines where id = $1)', [R2.result.lines[0].id]]]),
    return_entries: await planted([off('cash_moves'), ['update public.cash_moves set on_date = on_date - 1 where id = (select cash_move_id from public.sales_return_refunds where return_id = $1 and leg_no = 1)', [R3.id]]]),
    return_orphans: await planted([off('party_entries'), ['update public.party_entries set doc_id = gen_random_uuid() where id = (select return_entry_id from public.sales_returns where id = $1)', [R4.id]]]),
    return_numbers: await planted([off('sales_returns'), ["update public.sales_returns set doc_no = 'SR-2026-0099' where id = $1", [R2.id]]]),
    sale_corrections: await planted([off('sale_corrections'), ["update public.sale_corrections set reason = 'سبب آخر' where new_sale_id = $1", [corrE.sale]]]),
  };
  t.same(Object.fromEntries(Object.entries(controls).map(([key, v]) => [key, v[key]])), Object.fromEntries(Object.keys(controls).map((key) => [key, 1])),
    `ضوابط: كلّ فحص يمسك ما زُرع له (${JSON.stringify(controls)})`);

  // ── ١٧) الطفرات: كلّ قاعدة بتطبيق بديل معقول يكسرها، فيفشل فحصها ─────────────────────────────────────────────────────────
  const code = (expected, hint) => (r) => !r.ok && r.code === expected && (!hint || r.hint.includes(hint));
  const okWith = (pick, value) => (r) => r.ok && JSON.stringify(pick(r.value)) === JSON.stringify(value);
  const srAs = (user, o) => async ({ attempt }) => attempt(user, async (q) => (await q(SR, retArgs(o))).rows[0].v);
  const valueOf = (user, sql, params, pick, role) => async ({ attempt }) => attempt(user, async (q) => pick((await q(sql, params)).rows[0].v), role);
  const refundCount = mm.rows.filter((r) => r.doc_id === R3.id).length;
  const todayPosted = Number(await scalar("select count(*)::int as v from public.sales_invoices where org_id = $1 and status = 'posted' and sold_on = $2", [org, TODAY]));
  const CASES = [
    {
      name: 'المبلغ الذي رأته الشاشة يُقارن تحت الأقفال (stale_return)',
      fns: [[FN.record, [['    if v_seen[k] <> sp.amount then\n', '    if false then\n']]]],
      run: srAs(U.owner, { sale: T.sale, lines: [rl(T.l[0], 1, 1)] }),
      expect: code('stale_return'),
    },
    {
      name: 'الردّ النقديّ لا يزيد على المرتجع',
      fns: [[FN.record, [['  if v_refunded > v_total then\n', '  if false then\n']]]],
      run: srAs(U.owner, { sale: T.sale, lines: tl(), refunds: [rf(BX.cash, 700)] }),
      expect: code('refund_exceeds'),
    },
    {
      name: 'الزبون النقديّ يُردّ له كلّه',
      fns: [[FN.record, [['  if x.walk_in and v_refunded <> v_total then\n', '  if false then\n']]]],
      run: srAs(U.owner, { sale: W1.sale, lines: [rl(W1.l[1], 1, 2000)], refunds: [rf(BX.cash, 1000)] }),
      expect: code('walk_in_refund'),
    },
    {
      name: 'لا مرتجع قبل يوم البيع',
      fns: [[FN.record, [['  if p_returned_on < x.sold_on then\n', '  if false then\n']]]],
      run: srAs(U.owner, { sale: T.sale, lines: tl(), on: day(-1) }),
      expect: code('return_before_sale'),
    },
    {
      name: 'سطر المرتجع من سطور فاتورته',
      fns: [[FN.record, [['    if sl.id is null or sl.sale_id <> x.id then\n', '    if sl.id is null then\n']]]],
      run: srAs(U.owner, { sale: T.sale, lines: [rl(B.l[0], 1, 600)] }),
      expect: code('line_not_in_sale'),
    },
    {
      name: 'لا مرتجع على فاتورة ملغاة',
      fns: [[FN.record, [["  if x.status <> 'posted' then\n    raise exception 'sale_void'", "  if false then\n    raise exception 'sale_void'"]]]],
      run: srAs(U.owner, { sale: X.sale, lines: [rl(X.l[0], 1, 600)] }),
      expect: code('sale_void'),
    },
    {
      name: 'إعادة مرتجع أُلغي بمرجعه لا ترجع جوابه القديم',
      fns: [[FN.record, [["'void') then\n      raise exception 'id_conflict'", "'void') and false then\n      raise exception 'id_conflict'"]]]],
      run: srAs(U.storekeeper, R1),
      expect: code('id_conflict', 'أُلغي'),
    },
    {
      name: 'ما يُطرح من الدين لفاتورته أوّلاً ثمّ الأقدم',
      fns: [[FN.record, [['    perform private.allocate_entry(re.id, x.invoice_entry_id);\n', '    perform private.allocate_entry(re.id, null);\n']]]],
      run: async ({ attempt }) => attempt(U.owner, async (q) => {
        await q(SR, retArgs({ sale: T.sale, lines: tl() }));
        return norm((await q(DT, [T.sale])).rows[0].v.open);
      }),
      expect: okWith((v) => v, '40400'),
    },
    {
      name: 'الردّ النقديّ مخصَّص لقيد مرتجعه أوّلاً',
      fns: [[FN.record, [['    perform private.allocate_entry(pay.id, re.id);\n', '    perform private.allocate_entry(pay.id, null);\n']]]],
      run: async ({ attempt }) => attempt(U.owner, async (q) => {
        await q(PAY, [uid(), P.salem, BK.feed_mill, BX.cash, TODAY, uid()]);
        await q(SR, retArgs({ sale: S.sale, lines: [rl(S.l[0], 1, 600)], refunds: [rf(BX.cash, 300)] }));
        return (await q("select violations::int as v from public.verify_sale_returns() where check_name = 'return_entries'")).rows[0].v;
      }, 'postgres'),
      expect: okWith((v) => v, 0),
    },
    {
      name: 'دفعة الرجوع بترتيب أوّل دفعة سُحب منها وأقرب انتهاء',
      fns: [[FN.record, [['select min(t.fifo_seq), min(t.expiry_on) into v_seq_one, v_expiry_one', 'select max(t.fifo_seq), max(t.expiry_on) into v_seq_one, v_expiry_one']]]],
      run: async ({ attempt }) => attempt(U.owner, async (q) => {
        const ret = uid();
        await q(SR, retArgs({ id: ret, sale: V.sale, lines: [rl(V.l[0], 1, 6000)] }));
        return (await q("select fifo_seq::text as f, expiry_on::text as e from public.stock_lots where source_kind = 'sale_return' and source_id = $1", [ret])).rows[0];
      }),
      expect: okWith((v) => [v.f, v.e], [lotV.fifo, '2027-03-31']),
    },
    {
      name: 'إلغاء مرتجع النقديّ يردّ المبلغ للصندوق',
      fns: [[FN.unreturn, [['    if h.walk_in then\n      v_rev := private.void_entry(g.payout_entry_id, v_reason);', '    if false then\n      v_rev := private.void_entry(g.payout_entry_id, v_reason);']]]],
      run: async ({ attempt }) => attempt(U.owner, async (q) => {
        const ret = uid();
        await q(SR, retArgs({ id: ret, sale: W1.sale, lines: [rl(W1.l[1], 1, 2000)], refunds: [rf(BX.cash, 2000)] }));
        return norm((await q(VR, [ret, 'تجربة', uid()])).rows[0].v.refund_back);
      }),
      expect: okWith((v) => v, '2000'),
    },
    {
      name: 'إلغاء مرتجع الزبون باسمه يُبقي ردّه عليه',
      fns: [[FN.unreturn, [['    if h.walk_in then\n      v_rev := private.void_entry(g.payout_entry_id, v_reason);', '    if true then\n      v_rev := private.void_entry(g.payout_entry_id, v_reason);']]]],
      run: async ({ attempt }) => attempt(U.owner, async (q) => {
        const ret = uid();
        await q(SR, retArgs({ id: ret, sale: S.sale, lines: [rl(S.l[0], 1, 600)], refunds: [rf(BX.cash, 200)] }));
        return norm((await q(VR, [ret, 'تجربة', uid()])).rows[0].v.refund_kept);
      }),
      expect: okWith((v) => v, '200'),
    },
    {
      name: 'إلغاء المرتجع يفحص دفعات الرجوع قبل عكسها',
      fns: [[FN.unreturn, [['    perform private.check_lot_intact(y.lot_id);\n', '']]]],
      run: async ({ attempt }) => attempt(U.owner, async (q) => {
        const ret = uid();
        await q(SR, retArgs({ id: ret, sale: Gs.sale, lines: [rl(Gs.l[0], 30, 21000)] }));
        await q(V2, saleArgs({ party: P.race, lines: [line(I.finisher, 10, '700')] }));
        return (await q(VR, [ret, 'تجربة', uid()])).rows[0].v;
      }),
      expect: code('lot_consumed', 'انسحب من دفعة'),
    },
    {
      name: 'الفاتورة بمرتجع مرحَّل لا تُلغى قبله',
      fns: [[FN.voidSale, [['  if v_ret is not null then\n', '  if false then\n']]]],
      run: async ({ attempt }) => attempt(U.owner, async (q) => (await q(VS, [B.sale, 'تجربة', uid()])).rows[0].v),
      expect: code('has_returns'),
    },
    {
      name: 'التصحيح يلغي القديمة في معاملته',
      fns: [[FN.correct, [['  perform public.void_sale(p_old_sale, v_reason, private.derived_ref(p_client_ref, 1));\n', '']]]],
      run: async ({ attempt }) => attempt(U.owner, async (q) => {
        await q(CS, corrArgs({ old: corrF.sale, party: P.salem, lines: [line(I.grower, 4, '600')] }));
        return (await q(DT, [corrF.sale])).rows[0].v.status;
      }),
      expect: okWith((v) => v, 'void'),
    },
    {
      name: 'الباقي كلّه بالضبط (لا بالنسبة)',
      fns: [[FN.split, [['  if p_q = p_left_unit then\n', '  if false then\n']]]],
      run: srAs(U.owner, { sale: T.sale, lines: [rl(T.l[1], 1, 35000)] }),
      expect: okWith((v) => norm(v.total), '35000'),
    },
    {
      name: 'المادّة بالقطعة ترجع بعدد صحيح',
      fns: [[FN.split, [['  if p_whole_base and v_base <> trunc(v_base) then\n', '  if false then\n']]]],
      run: srAs(U.owner, { sale: V.sale, lines: [rl(V.l[0], '0.25', 1500)] }),
      expect: code('return_not_whole'),
    },
    {
      name: 'الباقي من السطر بالمرتجعات المرحَّلة وحدها',
      fns: [[FN.left, [["where y.org_id = l.org_id and y.sale_line_id = l.id and h.status = 'posted'", 'where y.org_id = l.org_id and y.sale_line_id = l.id']]]],
      run: valueOf(U.owner, DT, [A.sale], (v) => norm(v.lines[0].returned_unit_qty)),
      expect: okWith((v) => v, '3'),
    },
    {
      name: 'return_block: لا باقٍ = nothing_left',
      fns: [[FN.block, [["f.unit_qty > 0) then 'nothing_left'", "f.unit_qty >= 0) then 'nothing_left'"]]]],
      run: valueOf(U.owner, DT, [A.sale], (v) => v.return_block),
      expect: okWith((v) => v, 'nothing_left'),
    },
    {
      name: 'return_block: ما بقي كلّه موادّ مؤرشفة',
      fns: [[FN.block, [[" and f.unit_qty > 0 and i.archived_at is null) then 'item_archived'", " and f.unit_qty > 0) then 'item_archived'"]]]],
      run: valueOf(U.owner, DT, [O.sale], (v) => v.return_block),
      expect: okWith((v) => v, 'item_archived'),
    },
    {
      name: 'sale_void_block مرآة void_sale (has_returns)',
      fns: [[FN.voidBlock, [["    when exists (select 1 from public.sales_returns r where r.org_id = s.org_id and r.sale_id = s.id and r.status = 'posted') then 'has_returns'\n", '']]]],
      run: valueOf(U.owner, DT, [B.sale], (v) => v.void_block),
      expect: okWith((v) => v, 'has_returns'),
    },
    {
      name: 'التقرير: الإيراد = المبيعات − المرتجع',
      fns: [[FN.report, [['sum(r.sales) - sum(r.returns) as revenue', 'sum(r.sales) as revenue']]]],
      run: valueOf(U.owner, RE, [day(-7), TODAY, 'party'], (v) => [v.totals.money.revenue, v.totals.money.sales, v.totals.money.returns]),
      expect: (r) => r.ok && cents(r.value[0]) === cents(r.value[1]) - cents(r.value[2]) && cents(r.value[2]) > 0n,
    },
    {
      name: 'التقرير: العدد فواتير المدّة وحدها (لا فاتورة المرتجع)',
      fns: [[FN.report, [['select null::uuid, h.returned_on', 'select h.sale_id, h.returned_on']]]],
      run: valueOf(U.owner, RE, [day(-7), TODAY, 'day'], (v) => v.rows.find((r) => r.key === TODAY).count),
      expect: okWith((v) => v, todayPosted),
    },
    {
      name: 'المبيعات: الصافي بعد المرتجع',
      fns: [[FN.overview, [["  v_revenue := (v_result #>> '{totals,money,revenue}')::numeric - (v_ret ->> 'amount')::numeric;\n", "  v_revenue := (v_result #>> '{totals,money,revenue}')::numeric;\n"]]]],
      run: valueOf(U.owner, OV, [day(-7), TODAY], (v) => norm(v.totals.net.money.revenue)),
      expect: okWith((v) => v, norm(netRevenue)),
    },
    {
      name: 'خلاصة المال: الإيراد صافٍ بعد المرتجع',
      fns: [[FN.money, [["'revenue', (coalesce(sum(x.line_total), 0) - (select r.amount from r))::text,", "'revenue', (coalesce(sum(x.line_total), 0))::text,"]]]],
      run: valueOf(U.owner, MS, [day(-7), TODAY], (v) => norm(v.revenue), 'postgres'),
      expect: okWith((v) => v, norm(netRevenue)),
    },
    {
      name: 'verify_sale_returns: مبالغ السطر بالمساعد من لقطته',
      fns: [[FN.verify, [['or k.n = 0 or k.n > 100 or k.bad > 0 or k.total <> h.total', 'or k.n = 0 or k.n > 100 or k.total <> h.total']]]],
      run: async ({ attempt }) => attempt(U.owner, async (q) => {
        await q('alter table public.sales_return_lines disable trigger user');
        await q('update public.sales_return_lines set cost = cost + 0.01 where id = $1', [R2.result.lines[0].id]);
        return (await q("select violations::int as v from public.verify_sale_returns() where check_name = 'return_shape'")).rows[0].v;
      }, 'postgres'),
      expect: okWith((v) => v, 1),
    },
    {
      name: 'الردّ النقديّ من مرتجع صنفه sale_refund',
      fns: [[FN.cashClass, [["    when p_kind = 'party_payout' and p_doc_kind = 'sale_return' then 'sale_refund'\n", '']]]],
      run: valueOf(U.owner, MM, [day(-7), TODAY], (v) => v.rows.filter((r) => r.doc_id === R3.id).length),
      expect: okWith((v) => v, refundCount),
    },
  ];
  const mutationOutcomes = [];
  for (const c of CASES) {
    const realOutcome = await mutant(db, U.manager, [], c.run);
    const broken = await mutant(db, U.manager, c.fns, c.run);
    mutationOutcomes.push({ name: c.name, real: c.expect(realOutcome), caught: !c.expect(broken), realOutcome, broken });
  }
  const show = (o) => (o.ok ? `ok:${JSON.stringify(o.value)?.slice(0, 80)}` : `${o.code} (${o.hint.slice(0, 60)})`);
  t.same(mutationOutcomes.filter((o) => !o.real).map((o) => `${o.name}: ${show(o.realOutcome)}`), [], `الطفرات (${CASES.length}): كلّ حالة على الشفرة الحقيقية بنتيجتها`);
  t.same(mutationOutcomes.filter((o) => !o.caught).map((o) => `${o.name}: ${show(o.broken)}`), [], `الطفرات: ${mutationOutcomes.filter((o) => o.caught).length} من ${CASES.length} مُسكت`);

  // ── ١٨) التطابق: splitReturn (الشاشة) = private.sale_return_split (الخادم) فلساً بفلس ──────────────────────────────────────────────
  const { splitReturn } = await loadSrc('src/domain/saleReturn.ts');
  const next = seeded(46046);
  const FACTORS = [1_000_000n, 50_000_000n, 500_000n, 250_000n, 10_000_000n, 1_000_000_000n, 1_000n, 2_500_000n, 333_333n, 1_234_567n];
  const cases = [
    // حالات اليد: كيس من ثلاثة (34,349.33 ← 34,349)، ثمّ كيس من اثنين بعده (34,349.5 ← 34,350)، والباقي كلّه.
    { q: 1000n, f: 50_000_000n, lu: 3000n, lb: 150_000n, ln: 10_304_800n, lc: 9_000_015n, w: false },
    { q: 1000n, f: 50_000_000n, lu: 2000n, lb: 100_000n, ln: 6_869_900n, lc: 6_000_010n, w: false },
    { q: 2000n, f: 50_000_000n, lu: 2000n, lb: 100_000n, ln: 6_869_800n, lc: 6_000_010n, w: false },
  ];
  for (let i = 0; cases.length < 3000; i += 1) {
    const kind = i % 8;
    if (kind === 7) {
      // تعادل نصف دينار بالضبط: نصف الأساس من صافٍ فرديّ.
      const m = BigInt(1 + (next() % 100_000));
      cases.push({ q: m, f: 1_000_000n, lu: 2n * m, lb: 2n * m, ln: (2n * BigInt(next() % 1_000_000) + 1n) * 100n, lc: BigInt(next() % 100_000_000), w: false });
      continue;
    }
    const f = i % 5 === 4 ? BigInt(1 + (next() % 99_999_999)) : FACTORS[next() % FACTORS.length];
    const lu = BigInt(1 + (next() % 5_000_000));
    const exact = (lu * f + 500_000n) / 1_000_000n;
    const shifted = exact + BigInt(next() % 5) - 2n;
    const lb = shifted > 0n ? shifted : 1n;
    const ln = BigInt(next() % 100_000_000) * 100n;
    const lc = next() % 5 === 0 ? null : BigInt(next() % 1_000_000_000);
    const w = next() % 3 === 0;
    let q;
    if (kind === 0) q = lu;
    else if (kind === 1) q = lu + BigInt(1 + (next() % 1000));
    else if (kind === 2) q = -BigInt(next() % 1000);
    else if (kind === 3) q = BigInt(1 + (next() % 3));
    else q = BigInt(1 + (next() % Number(lu)));
    cases.push({ q, f, lu, lb, ln, lc, w });
  }
  const sqlRows = (await db.admin(`select x.i, s.reason, s.qty_base::text as qb, s.amount::text as am, s.cost::text as co, s.rest
    from jsonb_to_recordset($1::jsonb) as x(i int, q text, f text, lu text, lb text, ln text, lc text, w boolean)
    cross join lateral private.sale_return_split(x.q::numeric, x.f::numeric, x.lu::numeric, x.lb::numeric, x.ln::numeric, x.lc::numeric, x.w) as s
    order by x.i`, [JSON.stringify(cases.map((c, i) => ({ i, q: dec(c.q, 3), f: dec(c.f, 6), lu: dec(c.lu, 3), lb: dec(c.lb, 3), ln: dec(c.ln / 100n, 0),
    lc: c.lc === null ? null : dec(c.lc, 2), w: c.w })))])).rows;
  const fromSql = (r) => (r.reason ? [r.reason, null, null, null, null]
    : [null, dec(units(r.qb, 3), 3), dec(units(r.am, 2), 2), r.co === null ? null : dec(units(r.co, 2), 2), r.rest]);
  const fromJs = (c) => {
    const s = splitReturn(c.q, c.f, { unitQty: c.lu, qtyBase: c.lb, net: c.ln, cost: c.lc }, c.w);
    return s.ok ? [null, dec(s.qtyBase, 3), dec(s.amount, 2), s.cost === null ? null : dec(s.cost, 2), s.rest] : [s.reason, null, null, null, null];
  };
  const bad = [];
  sqlRows.forEach((r, i) => {
    const a = fromSql(r);
    const b = fromJs(cases[i]);
    if (JSON.stringify(a) !== JSON.stringify(b)) bad.push({ i, sql: a, js: b });
  });
  t.eq(sqlRows.length, cases.length, `حالات التطابق (${cases.length})`);
  t.same(bad.slice(0, 5), [], `splitReturn = sale_return_split بكلّ الحالات (${bad.length} اختلاف)`);
  const reasons = {};
  for (const r of sqlRows) reasons[r.reason ?? (r.rest ? 'rest' : 'part')] = (reasons[r.reason ?? (r.rest ? 'rest' : 'part')] ?? 0) + 1;
  const halves = cases.filter((c) => c.q * 2n === c.lb && c.lu === c.lb && (c.ln / 100n) % 2n === 1n).length;
  t.ok(['rest', 'part', 'not_positive', 'exceeds', 'too_small', 'not_whole'].every((k) => (reasons[k] ?? 0) >= 20) && halves >= 300,
    `ضابط: كلّ فرع بحالات (${JSON.stringify(reasons)})، وتعادلات نصف دينار (${halves})`);
  t.same(fromSql(sqlRows[0]).slice(2, 4).concat(fromSql(sqlRows[1]).slice(2, 3), fromSql(sqlRows[2]).slice(2, 3)), ['34349.00', '30000.05', '34350.00', '68698.00'],
    'حالات اليد على الخادم: 34,349 و30,000.05، ثمّ 34,350، ثمّ الباقي 68,698');

  // ── عيّنات حقيقية للشاشات ─────────────────────────────────────────────────────────────────────────────────────
  if (process.env.SALES_RETURNS_SAMPLES_OUT) {
    const sample = {
      _note: `عيّنات القاعدة الحقيقية (supabase/tests/sale-returns.test.mjs بـSALES_RETURNS_SAMPLES_OUT=1، اليوم المثبَّت ${TODAY})؛ المحلّلات الحقيقية تقرؤها في فحوص الشاشات.`,
      record_sale_return: { named_partial: R1.result, named_two_boxes: R3.result, named_rest: R4.result, spread: RDd.result, surplus: RS.result, walk_in: RW.result, pieces: RV.result },
      void_sale_return: { named: voidR1.value, walk_in: voidRW.value },
      sale_return_detail: { two_boxes: await retDetail(R3.id), voided: await retDetail(R1.id), spread: detailRD, surplus: detailRS, lot_consumed: samples.lotConsumed,
        count_superseded: samples.countSuperseded, walk_in_voided: await retDetail(RW.id) },
      sale_detail: { fully_returned: await detail(A.sale), partial: await detail(B.sale), fresh: await detail(T.sale), archived_item: await detail(O.sale), archived_store: await detail(Z.sale),
        voided: await detail(X.sale), corrected_old: await detail(E.sale), corrected_new: await detail(corrE.sale), walk_in: await detail(W1.sale), pieces: await detail(V.sale),
        settled_by_return: await detail(corrF.sale) },
      correct_sale: { named: fixedE.value, quantity: fixedQ.value, party_change: fixedF.value, walk_in: fixedW.value },
      sales_overview: { owner: ov },
      sales_report: reports,
      entry_detail: { sale_return: retEntry, sale_refund: refundEntry },
      money_moves: { sale_refund: mm },
      item_ledger: { starter: led },
      refusals: samples.refusals,
    };
    writeFileSync(FIXTURE, `${JSON.stringify(sample, null, 2)}\n`);
    t.ok(true, `العيّنات كُتبت في ${FIXTURE}`);
  }
}
