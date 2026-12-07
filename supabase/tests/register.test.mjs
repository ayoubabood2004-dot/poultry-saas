// «سجلّ العملاء: لنا | له | ما تبقى» (0042، العقد docs/plans/0042/contract-0042.md «القاعدة» و؛ DECISIONS 2026-12-05): public.parties_register — لكلّ جهة
// لها قيدٌ حتى اليوم (ولو مؤرشفة) «لنا» مجموع القيود الموجبة و«له» مجموع السالبة بلا إشارة، بلا القيد المُلغى ولا قيد إلغائه حين يكونان كلاهما حتى اليوم،
// و«ما تبقى» مجموع القيود كلّها حتى اليوم، و«آخر قيد» آخر تاريخ قيد حتى اليوم ولو مُلغى؛ والدفاتر غير المؤرشفة بنطاق القارئ كـdebts_overview، والبحث بالاسم
// (searchable) أو بأرقام الهاتف، والترتيب natural_key للاسم ثمّ المعرّف بمؤشّر {key, id}، والمجاميع لكلّ المطابق لا للصفحة؛ والمبالغ نصوص دينار كـdebts_overview
// (تصحيح الجلسة الرئيسية للعقد: «بالفلس» فيه خطأ، والشاشة تقرؤها بـfils()). والثابت verify_parties_register. منشأة هذا الملفّ: المعرّفات d4243000 والهواتف
// 96477042430؛ ومنشأة ثانية للعزل d4243100 و96477042431.
// البذرة (اليوم المثبَّت 2026-12-03، وكلّ قيد بيومه بـsetToday وقاعدة الأيّام السبعة): «زبون أحمد» (افتتاحيّان في دفترين وقبض)، و«مورّد العلف» (افتتاحيّ
// علينا ودفع)، و«زبون 2» (قبض أُلغي اليوم: الزوج خارج لنا وله)، و«زبون 10» (قبض بعد اليوم لا يُعدّ)، و«إبراهيم» (قبض أُلغي بعد اليوم: يُعدّ اليوم)،
// و«جهة مؤرشفة» (سُوّيت ثمّ أُرشفت)، و«جهة الدفتر العامّ» (قيدها في الدفتر العامّ وحده)، و«توأم» مرّتين (الاسم نفسه: الترتيب بالمعرّف)، و«بلا قيود»
// و«جهة مستقبلية» (قيدها بعد اليوم) لا تظهران. والطفرات داخل معاملة صاحب الجداول ترجع: كلّ قاعدة مكسورة يمسكها فحصها، وكلّ فحص في الثابت يمسكه جسم
// مكسور يكتب خرقه بنفسه. وعيّنات القاعدة الحقيقية للشاشات: REGISTER_SAMPLES_OUT=<مسار ملفّ> يكتبها فيه.
import { writeFileSync } from 'node:fs';
import { call, makeOrg } from './ledger-kit.mjs';
import { mutant } from './purchase-kit.mjs';
import { postedOpening } from './stock-kit.mjs';

const TODAY = '2026-12-03';
const DAY_MS = 86400000;
const day = (n) => new Date(Date.parse(`${TODAY}T00:00:00Z`) + n * DAY_MS).toISOString().slice(0, 10);
const id = (n) => `d4243000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const phone = (n) => `96477042430${String(n).padStart(2, '0')}`;
const id2 = (n) => `d4243100-0000-4000-8000-${String(n).padStart(12, '0')}`;
const phone2 = (n) => `96477042431${String(n).padStart(2, '0')}`;
const id3 = (n) => `d4243200-0000-4000-8000-${String(n).padStart(12, '0')}`;
const phone3 = (n) => `96477042432${String(n).padStart(2, '0')}`;

const REG = 'select public.parties_register($1, $2::jsonb, $3) as v';
const SIG = 'public.parties_register(text, jsonb, integer)';
const ROW_KEYS = ['balance', 'credit', 'debit', 'is_customer', 'is_supplier', 'last_on', 'name', 'party_id', 'phone'];
const TOTAL_KEYS = ['credit', 'debit', 'parties', 'payable', 'receivable'];
const VERIFY_ZERO = { register_balance: 0, register_entries: 0, register_voided: 0, register_totals: 0 };

const sorted = (v) => (Array.isArray(v) ? v.map(sorted) : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, sorted(v[k])])) : v ?? null);
const pick = (o, keys) => Object.fromEntries(keys.map((k) => [k, o?.[k] ?? null]));

// أجزاء الجسم الحقيقيّ التي تكسرها الطفرات (كلّ مرساة مرّة واحدة بالضبط في تعريفه، purchase-kit).
const ANCHOR = {
  forbidden: "  if not (public.can('accounts.view') and public.can_see_accounts()) then\n    raise exception 'forbidden' using hint = 'لست عضواً فعّالاً في منشأة.';\n  end if;\n",
  limit: 'v_limit int := least(greatest(coalesce(p_limit, 100), 1), 200);',
  cursorId: "        or coalesce(p_after ->> 'id', '') !~ '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$' then",
  fold: "    v_name := nullif(private.searchable(v_text), '');",
  books: '    where b.org_id = v_org and b.archived_at is null and public.in_scope_book(b.id)\n',
  reversalDay: 'count(*) over (partition by coalesce(e.reverses_entry_id, e.id)) > 1 as voided',
  notSystem: 'and p.id = s.party_id and p.system_kind is null',
  entryDay: '    where e.org_id = v_org and e.on_date <= v_today\n',
  debit: 'coalesce(sum(x.amount) filter (where not x.voided and x.amount > 0), 0) as debit',
  credit: 'coalesce(sum(-x.amount) filter (where not x.voided and x.amount < 0), 0) as credit',
  lastOn: 'max(x.on_date) as last_on',
  key: 'private.natural_key(p.name) as key',
  phoneSearch: "      or (v_digits is not null and position(v_digits in coalesce(p.phone_key, '')) > 0)\n",
  after: '    where p_after is null or l.key collate "C" > v_after_key collate "C" or (l.key = v_after_key and l.id > v_after_id)\n',
  next: '      where g.rn = v_limit and exists (select 1 from numbered z where z.rn = v_limit + 1)),',
  totalsFrom: '      from listed l))',
  payable: "'payable', coalesce(sum(-l.balance) filter (where l.balance < 0), 0)::text)",
  parties: "'parties', count(*)::int,",
};

export default async function (t, db) {
  await db.setToday(TODAY, () => scenario(t, db));
}

async function scenario(t, db) {
  const samples = {};
  const same = (actual, expected, label) => t.same(sorted(actual), sorted(expected), label);
  const section = async (name, fn) => {
    try {
      await fn();
    } catch (error) {
      t.ok(false, `${name}: رمى ${error.stack ?? error.message}`);
    }
  };
  const G = await makeOrg(db, {
    name: 'منشأة السجلّ',
    id,
    phone,
    roles: [
      ['owner', 'owner'],
      ['accountant', 'accountant'],
      ['worker', 'hall_worker', ['layer']],
      ['viewer', 'viewer'],
    ],
  });
  const { users: U, books: BK, org } = G;
  const spare = id(9);
  await db.admin('insert into auth.users (id, phone, phone_confirmed_at) values ($1, $2, now())', [spare, phone(9)]);
  const G2 = await makeOrg(db, { name: 'منشأة أخرى', id: id2, phone: phone2, roles: [['owner', 'owner']] });
  const one = async (user, sql, params) => {
    const result = await call(db, user, sql, params);
    if (!result.ok) throw new Error(`${sql}: ${result.code} ${result.hint}`);
    return result.value;
  };
  const at = (n, fn) => db.setToday(day(n), fn);
  const reg = (user, search = null, after = null, limit = 100) => call(db, user, REG, [search, after === null ? null : JSON.stringify(after), limit], { commit: false });
  const page = async (search = null, after = null, limit = 100, user = U.owner) => {
    const result = await reg(user, search, after, limit);
    if (!result.ok) throw new Error(`parties_register: ${result.code} ${result.hint}`);
    return result.value;
  };
  const code = (result) => (result.ok ? 'ok' : result.code);
  const inside = async (attempt, user, sql, params) => {
    const result = await attempt(user, async (q) => (await q(sql, params)).rows[0].v);
    return result.ok ? result.value : { code: result.code, hint: result.hint };
  };
  const regIn = (attempt, search = null, after = null, limit = 100, user = U.owner) => inside(attempt, user, REG, [search, after === null ? null : JSON.stringify(after), limit]);
  const verifyOf = async (q) => Object.fromEntries((await q('select check_name, violations::int as v from public.verify_parties_register()')).rows.map((r) => [r.check_name, r.v]));
  const folded = async (text) => (await db.admin('select private.searchable($1) as v', [text])).rows[0].v;

  // ── البذرة ─────────────────────────────────────────────────────────────────────────────────────────────────────
  const party = (name, tel, customer, supplier, user = U.owner) =>
    one(user, 'insert into public.parties (name, phone, is_customer, is_supplier) values ($1, $2, $3, $4) returning id', [name, tel, customer, supplier]);
  const P = {
    A: await party('زبون أحمد', '07701234567', true, false),
    B: await party('مورّد العلف', null, false, true),
    C2: await party('زبون 2', null, true, false),
    C10: await party('زبون 10', '07809876543', true, false),
    E: await party('إبراهيم', null, true, false),
    F: await party('جهة مؤرشفة', null, true, true),
    H: await party('جهة الدفتر العامّ', null, true, false),
    T1: await party('توأم', null, true, false),
    T2: await party('توأم', null, true, false),
    G: await party('بلا قيود', null, true, false),
    Z: await party('جهة مستقبلية', null, true, false),
  };
  const box = await one(U.owner, "insert into public.cash_accounts (name, kind) values ('الصندوق', 'cash') returning id");
  const opening = (partyId, book, amount, on) => at(on, () => one(U.owner, 'select public.record_opening_balance(gen_random_uuid(), $1, $2, $3, $4, gen_random_uuid())', [partyId, book, amount, day(on)]));
  const receive = (partyId, amount, on) =>
    at(on, () => one(U.owner, "select (public.record_party_payment(gen_random_uuid(), $1, $2, $3, $4, $5, gen_random_uuid())) ->> 'id'", [partyId, BK.feed_mill, amount, box, day(on)]));
  const pay = (partyId, amount, on) =>
    at(on, () => one(U.owner, "select (public.pay_party(gen_random_uuid(), $1, $2, $3, $4, $5, gen_random_uuid())) ->> 'id'", [partyId, BK.feed_mill, amount, box, day(on)]));
  const voidPayment = (entryId, on) => at(on, () => one(U.owner, "select public.void_party_payment($1, 'قبض مكرّر', gen_random_uuid())", [entryId]));
  await at(-40, () => one(U.owner, 'select public.record_cash_opening(gen_random_uuid(), $1, 10000000, $2, gen_random_uuid())', [box, day(-40)]));
  await opening(P.A, BK.feed_mill, 500000, -30);
  await opening(P.A, BK.layer, 100000, -30);
  await receive(P.A, 200000, -10);
  await opening(P.B, BK.feed_mill, -800000, -20);
  await pay(P.B, 300000, -5);
  await opening(P.C2, BK.feed_mill, 100000, -15);
  const c2Receipt = await receive(P.C2, 40000, -3);
  await voidPayment(c2Receipt, 0);
  await opening(P.C10, BK.feed_mill, 30000, -2);
  await opening(P.E, BK.feed_mill, 60000, -6);
  const eReceipt = await receive(P.E, 25000, -4);
  await opening(P.F, BK.feed_mill, 10000, -8);
  await receive(P.F, 10000, -7);
  await one(U.owner, 'update public.parties set archived_at = now() where id = $1 returning id', [P.F]);
  await opening(P.H, BK.general, 70000, -9);
  await opening(P.T1, BK.feed_mill, 1000, -1);
  await opening(P.T2, BK.feed_mill, 1000, -1);
  // بعد اليوم: قبض «زبون 10»، وإلغاء قبض «إبراهيم»، وافتتاحيّ «جهة مستقبلية».
  await receive(P.C10, 10000, 1);
  await voidPayment(eReceipt, 1);
  await opening(P.Z, BK.feed_mill, 5000, 2);
  // المنشأة الثانية: جهة بقيد.
  const other = await one(G2.users.owner, "insert into public.parties (name, is_customer, is_supplier) values ('زبون منشأة أخرى', true, false) returning id");
  await at(-1, () => one(G2.users.owner, 'select public.record_opening_balance(gen_random_uuid(), $1, $2, 1000, $3, gen_random_uuid())', [other, G2.books.feed_mill, day(-1)]));

  // النموذج: لكلّ جهة ما يُعرض اليوم (نصوص دينار)، مستقلّاً عن الدالّة.
  const EXPECTED = {
    A: { name: 'زبون أحمد', phone: '07701234567', is_customer: true, is_supplier: false, debit: '600000', credit: '200000', balance: '400000', last_on: day(-10) },
    B: { name: 'مورّد العلف', phone: null, is_customer: false, is_supplier: true, debit: '300000', credit: '800000', balance: '-500000', last_on: day(-5) },
    C2: { name: 'زبون 2', phone: null, is_customer: true, is_supplier: false, debit: '100000', credit: '0', balance: '100000', last_on: TODAY },
    C10: { name: 'زبون 10', phone: '07809876543', is_customer: true, is_supplier: false, debit: '30000', credit: '0', balance: '30000', last_on: day(-2) },
    E: { name: 'إبراهيم', phone: null, is_customer: true, is_supplier: false, debit: '60000', credit: '25000', balance: '35000', last_on: day(-4) },
    F: { name: 'جهة مؤرشفة', phone: null, is_customer: true, is_supplier: true, debit: '10000', credit: '10000', balance: '0', last_on: day(-7) },
    H: { name: 'جهة الدفتر العامّ', phone: null, is_customer: true, is_supplier: false, debit: '70000', credit: '0', balance: '70000', last_on: day(-9) },
    T1: { name: 'توأم', phone: null, is_customer: true, is_supplier: false, debit: '1000', credit: '0', balance: '1000', last_on: day(-1) },
    T2: { name: 'توأم', phone: null, is_customer: true, is_supplier: false, debit: '1000', credit: '0', balance: '1000', last_on: day(-1) },
  };
  const TOTALS = { parties: 9, debit: '1172000', credit: '1035000', receivable: '637000', payable: '500000' };
  const keyOf = {};
  for (const partyId of Object.values(P)) keyOf[partyId] = (await db.admin('select private.natural_key(name) as v from public.parties where id = $1', [partyId])).rows[0].v;
  // الترتيب المتوقَّع: مفتاح الاسم بترتيب البايتات ("C") ثمّ المعرّف.
  const ORDER = Object.keys(EXPECTED).sort((x, y) => {
    const [kx, ky] = [keyOf[P[x]], keyOf[P[y]]];
    if (kx !== ky) return kx < ky ? -1 : 1;
    return P[x] < P[y] ? -1 : 1;
  });
  const expectedRows = (keys) => keys.map((k) => ({ party_id: P[k], ...EXPECTED[k] }));
  const nameOf = Object.fromEntries(Object.entries(P).map(([k, v]) => [v, k]));
  const labels = (rows) => rows.map((r) => nameOf[r.party_id] ?? r.name);

  // ── ١) السجلّ كلّه: الصفوف والمفاتيح والمجاميع والترتيب ──────────────────────────────────────────────────────────────
  await section('السجلّ', async () => {
    const all = await page();
    samples.parties_register_page = all;
    same(Object.keys(all).sort(), ['next', 'rows', 'today', 'totals'], 'المفاتيح العليا: rows وnext وtotals (وtoday)');
    t.ok(all.rows.every((r) => JSON.stringify(Object.keys(r).sort()) === JSON.stringify(ROW_KEYS)), 'كلّ صفّ بمفاتيح العقد التسعة وحدها');
    same(Object.keys(all.totals).sort(), TOTAL_KEYS, 'والمجاميع بمفاتيحها الخمسة');
    same(all.rows, expectedRows(ORDER), 'كلّ جهة لها قيد حتى اليوم: لنا وله بلا الزوج المُلغى حتى اليوم، وما تبقى مجموع قيودها حتى اليوم، وآخر قيد ولو مُلغى؛ بترتيب مفتاح الاسم ثمّ المعرّف');
    same([all.today, all.next], [TODAY, null], 'اليوم، ولا صفحة بعد الأخيرة');
    same(all.totals, TOTALS, 'المجاميع لكلّ الجهات: عددها ولنا وله، وما لنا (الأرصدة الموجبة) وما علينا (السالبة بلا إشارة)');
    t.ok(ORDER.indexOf('C2') < ORDER.indexOf('C10') && labels(all.rows).indexOf('C2') < labels(all.rows).indexOf('C10'), '«زبون 2» قبل «زبون 10» (ترتيب الأرقام الطبيعيّ)');
    t.ok(!all.rows.some((r) => [P.G, P.Z, other].includes(r.party_id)), 'لا جهة بلا قيد حتى اليوم («بلا قيود» و«جهة مستقبلية») ولا جهة منشأة أخرى');
    const asTyped = all.rows.map((r) => [typeof r.debit, typeof r.credit, typeof r.balance]);
    t.ok(asTyped.every((x) => x.every((y) => y === 'string')) && Object.values(all.totals).filter((v) => typeof v === 'string').length === 4, 'المبالغ نصوص دينار (كـdebts_overview)، والعدد رقم');
    // كلّ عضو يقرأ السجلّ نفسه (0034)، ومن بلا منشأة forbidden، والمنشأة الثانية ترى جهتها وحدها.
    const others = {};
    for (const key of ['accountant', 'worker', 'viewer']) others[key] = JSON.stringify(sorted(await page(null, null, 100, U[key])));
    t.ok(Object.values(others).every((v) => v === JSON.stringify(sorted(all))), 'كلّ عضو (المحاسب وعامل القاعة والمشاهد) يرى سجلّ المالك نفسه');
    const outsider = await reg(spare);
    t.ok(outsider.code === 'forbidden' && outsider.hint.includes('منشأة'), `من بلا منشأة: forbidden (${outsider.code} ${outsider.hint})`);
    const theirs = await page(null, null, 100, G2.users.owner);
    same([theirs.rows.map((r) => [r.party_id, r.debit, r.balance]), theirs.totals.parties], [[[other, '1000', '1000']], 1], 'المنشأة الثانية: جهتها وحدها');
  });

  // ── ٢) القيود الملغاة والمستقبلية والمؤرشفة ───────────────────────────────────────────────────────────────────────────
  await section('الإلغاء والتاريخ', async () => {
    // «زبون 2»: قبض قبل ثلاثة أيّام أُلغي اليوم: الزوج خارج لنا وله، والرصيد كما هو، وآخر قيد يوم الإلغاء.
    const raw = async (partyId) => (await db.admin('select amount::text as a, on_date::text as d, reverses_entry_id is not null as rev from public.party_entries where party_id = $1 order by seq', [partyId])).rows;
    same(await raw(P.C2), [{ a: '100000', d: day(-15), rev: false }, { a: '-40000', d: day(-3), rev: false }, { a: '40000', d: TODAY, rev: true }], 'ضابط: قيود «زبون 2» افتتاحيّ وقبض وإلغاؤه اليوم');
    same(await raw(P.E), [{ a: '60000', d: day(-6), rev: false }, { a: '-25000', d: day(-4), rev: false }, { a: '25000', d: day(1), rev: true }], 'وقيود «إبراهيم» بإلغاء بعد اليوم');
    // بعد يومين: إلغاء «إبراهيم» صار حتى اليوم فخرج زوجه، وقبض «زبون 10» دخل، و«جهة مستقبلية» ظهرت.
    const later = await at(2, () => page());
    const of = (p, k) => pick(p.rows.find((r) => r.party_id === P[k]), ['debit', 'credit', 'balance', 'last_on']);
    same({ E: of(later, 'E'), C10: of(later, 'C10'), Z: of(later, 'Z') }, {
      E: { debit: '60000', credit: '0', balance: '60000', last_on: day(1) },
      C10: { debit: '30000', credit: '10000', balance: '20000', last_on: day(1) },
      Z: { debit: '5000', credit: '0', balance: '5000', last_on: day(2) },
    }, 'بعد يومين: الإلغاء حتى اليوم يُخرج زوجه، والقبض والافتتاحيّ بيومهما يدخلان');
    // الدفتر المؤرشف والدفتر خارج النطاق لا يُقرآن: «جهة الدفتر العامّ» تغيب والمجاميع تنقص قيدها.
    const archivedBook = await mutant(db, U.owner, [], async ({ oq, attempt }) => {
      await oq('update public.ledger_books set archived_at = now() where id = $1', [BK.general]);
      return regIn(attempt);
    });
    const narrow = [['public.in_scope_division(uuid)', [[
      '    where m.user_id = auth.uid() and m.archived_at is null and m.accepted_at is not null and private.account_live(m.user_id)\n',
      `    where p_division <> (select b.division_id from public.ledger_books b where b.id = '${BK.general}'::uuid) and m.user_id = auth.uid() and m.archived_at is null and m.accepted_at is not null and private.account_live(m.user_id)\n`,
    ]]]];
    const scoped = await mutant(db, U.owner, narrow, async ({ attempt }) => regIn(attempt));
    const withoutH = { ...TOTALS, parties: 8, debit: '1102000', receivable: '567000' };
    same([labels(archivedBook.rows), archivedBook.totals], [ORDER.filter((k) => k !== 'H'), withoutH], 'الدفتر العامّ مؤرشفاً: جهته تغيب والمجاميع بلا قيدها');
    same([labels(scoped.rows), scoped.totals], [ORDER.filter((k) => k !== 'H'), withoutH], 'والدفتر العامّ خارج نطاق القارئ كذلك');
  });

  // ── ٣) البحث ──────────────────────────────────────────────────────────────────────────────────────────────────────
  await section('البحث', async () => {
    const searched = async (text, limit = 100) => page(text, null, limit);
    const ahmad = await searched(await folded('أحمد'), 20);
    samples.parties_register_search = ahmad;
    same([labels(ahmad.rows), ahmad.totals, ahmad.next], [['A'], { parties: 1, debit: '600000', credit: '200000', receivable: '400000', payable: '0' }, null],
      'بالاسم كما ترسله الشاشة (searchable، بحد 20 لبحث القبض): الجهة ومجاميعها وحدها');
    same(labels((await searched('أحمد')).rows), ['A'], 'والنصّ قبل الطيّ يطابق كذلك (الدالّة تطوي ما يصلها)');
    same(labels((await searched('  زبون  ')).rows), ORDER.filter((k) => ['A', 'C2', 'C10'].includes(k)), 'وجزء الاسم بفراغات حوله');
    same(labels((await searched('0770 123')).rows), ['A'], 'وبأرقام الهاتف بفراغات (بلا الصفر الأوّل)');
    same(labels((await searched(await folded('٠٧٨٠٩٨')).then((x) => x)).rows), ['C10'], 'وأرقام الهاتف الشرقية بعد طيّ الشاشة');
    const none = await searched('لا أحد بهذا الاسم');
    samples.parties_register_empty = none;
    same(none, { today: TODAY, rows: [], next: null, totals: { parties: 0, debit: '0', credit: '0', receivable: '0', payable: '0' } }, 'بحث بلا مطابق: صفوف فارغة ومجاميع أصفار');
    same((await searched('بلا قيود')).rows, [], 'وجهة بلا قيد لا تظهر ولو طابق اسمها');
    same((await searched('')).totals, TOTALS, 'والبحث الفارغ = بلا بحث');
  });

  // ── ٤) الصفحات بالمؤشّر ─────────────────────────────────────────────────────────────────────────────────────────────
  await section('الصفحات', async () => {
    const walk = async (limit) => {
      const pages = [];
      let after = null;
      do {
        const p = await page(null, after, limit);
        pages.push(p);
        after = p.next;
      } while (after && pages.length < 20);
      return pages;
    };
    const threes = await walk(3);
    same(threes.map((p) => p.rows.length), [3, 3, 3], 'بحدّ 3: ثلاث صفحات');
    same(threes.flatMap((p) => labels(p.rows)), ORDER, 'وصفحاتها متتالية = السجلّ كلّه بترتيبه، بلا تكرار ولا ضياع');
    t.ok(threes.every((p) => JSON.stringify(p.totals) === JSON.stringify(threes[0].totals)) && JSON.stringify(sorted(threes[0].totals)) === JSON.stringify(sorted(TOTALS)),
      'والمجاميع في كلّ صفحة لكلّ الجهات لا للصفحة');
    same(threes[0].next, { key: keyOf[threes[0].rows[2].party_id], id: threes[0].rows[2].party_id }, 'المؤشّر {key, id} لآخر صفّ في الصفحة');
    samples.parties_register_paged = threes[0];
    // التوأمان: الحدّ يقع بينهما فالصفحة الثانية تبدأ بالثاني (الترتيب بالمعرّف بعد الاسم).
    const twin = ORDER.indexOf('T1') < ORDER.indexOf('T2') ? ['T1', 'T2'] : ['T2', 'T1'];
    const cut = ORDER.indexOf(twin[0]) + 1;
    const first = await page(null, null, cut);
    const second = await page(null, first.next, 2);
    same([labels(first.rows).at(-1), labels(second.rows)[0]], twin, 'حدّ الصفحة بين اسمين متطابقين: الثاني أوّل الصفحة التالية');
    same((await page(null, null, ORDER.length)).next, null, 'حدّ بعدد الجهات بالضبط: لا صفحة بعدها');
    const last = await page(null, null, ORDER.length);
    same((await page(null, { key: keyOf[last.rows.at(-1).party_id], id: last.rows.at(-1).party_id }, 5)).rows, [], 'بعد آخر صفّ: لا صفوف');
    same([(await page(null, null, 0)).rows.length, (await page(null, null, -5)).rows.length, (await page(null, null, null)).rows.length], [1, 1, 9],
      'الحدّ صفر أو سالب = 1، والفارغ = 100');
    const bad = {};
    for (const [label, after] of Object.entries({ array: [], number: { key: 1, id: P.A }, noId: { key: 'x' }, badId: { key: 'x', id: 'zz' }, text: 'x' })) bad[label] = code(await reg(U.owner, null, after, 5));
    same(bad, { array: 'cursor_invalid', number: 'cursor_invalid', noId: 'cursor_invalid', badId: 'cursor_invalid', text: 'cursor_invalid' }, 'مؤشّر بغير شكله: cursor_invalid');
    // الحدّ الأعلى 200 والافتراض 100 (داخل معاملة ترجع: 201 جهة بقيد دينار اليوم).
    const big = await mutant(db, U.owner, [], async ({ oq, attempt }) => {
      await oq("insert into public.parties (org_id, name, is_customer, is_supplier) select $1, 'جهة رقم ' || g, true, false from generate_series(1, 201) as g", [org]);
      await inside(attempt, U.owner, "select count(public.record_opening_balance(gen_random_uuid(), p.id, $1, 1, $2, gen_random_uuid())) as v from public.parties p where p.org_id = $3 and p.name like 'جهة رقم %'",
        [BK.feed_mill, TODAY, org]);
      const huge = await regIn(attempt, null, null, 1000);
      const plain = await regIn(attempt, null, null, null);
      return { huge: [huge.rows?.length, Boolean(huge.next), huge.totals?.parties], plain: [plain.rows?.length, Boolean(plain.next)] };
    });
    same(big, { huge: [200, true, 210], plain: [100, true] }, 'بـ210 جهة: الحدّ 1,000 يُقصّ إلى 200 بصفحة بعدها، والفارغ 100');
  });

  // ── ٥) الثابت: صفر، وكلّ فحص يمسكه جسم مكسور ───────────────────────────────────────────────────────────────────────────
  await section('الثابت', async () => {
    same(await db.asService(verifyOf), VERIFY_ZERO, 'verify_parties_register صفر');
    const BREAKS = {
      // «له» بإشارته: سالب، وما تبقى ≠ لنا − له.
      register_balance: [[ANCHOR.credit, 'coalesce(sum(x.amount) filter (where not x.voided and x.amount < 0), 0) as credit']],
      // القيود بعد اليوم تُعدّ: الرصيد وآخر قيد غير القيود حتى اليوم.
      register_entries: [[ANCHOR.entryDay, '    where e.org_id = v_org\n']],
      // الزوج المُلغى يبقى في لنا وله.
      register_voided: [[ANCHOR.debit, 'coalesce(sum(x.amount) filter (where x.amount > 0), 0) as debit'], [ANCHOR.credit, 'coalesce(sum(-x.amount) filter (where x.amount < 0), 0) as credit']],
      // الترتيب بالاسم لا بمفتاحه.
      register_totals: [[ANCHOR.key, 'p.name as key']],
    };
    const caught = {};
    for (const [name, anchors] of Object.entries(BREAKS)) caught[name] = await mutant(db, U.owner, [[SIG, anchors]], async ({ oq }) => (await verifyOf(oq))[name]);
    t.ok(Object.values(caught).every((n) => n > 0), `كلّ فحص يمسك جسماً مكسوراً باسمه (${JSON.stringify(caught)})`);
    const totalsOnly = await mutant(db, U.owner, [[SIG, [[ANCHOR.parties, "'parties', count(*)::int + 1,"]]]], async ({ oq }) => (await verifyOf(oq)).register_totals);
    t.ok(totalsOnly > 0, `وregister_totals يمسك مجموعاً غير مجموع الصفوف (${totalsOnly})`);
  });

  // ── ٦) الطفرات: كلّ قاعدة مكسورة يمسكها فحصها ─────────────────────────────────────────────────────────────────────────
  await section('الطفرات', async () => {
    const rowOf = (p, k) => pick(p?.rows?.find((r) => r.party_id === P[k]), ['debit', 'credit', 'balance', 'last_on']);
    const CASES = [
      {
        name: 'بلا فحص العضوية',
        fns: [[ANCHOR.forbidden, '']],
        run: async ({ attempt }) => (await regIn(attempt, null, null, 100, spare))?.code ?? 'read',
        correct: (v) => v === 'forbidden',
      },
      {
        name: 'الزوج المُلغى يبقى في لنا وله',
        fns: [[ANCHOR.debit, 'coalesce(sum(x.amount) filter (where x.amount > 0), 0) as debit'], [ANCHOR.credit, 'coalesce(sum(-x.amount) filter (where x.amount < 0), 0) as credit']],
        run: async ({ attempt }) => rowOf(await regIn(attempt), 'C2'),
        correct: (v) => JSON.stringify(sorted(v)) === JSON.stringify(sorted(pick(EXPECTED.C2, ['debit', 'credit', 'balance', 'last_on']))),
      },
      {
        name: 'الإلغاء بعد اليوم يُخرج زوجه',
        // التطبيق البديل المعقول: «له عكسٌ» بلا يومه (كما كانت exists الثانية بلا شرط اليوم).
        fns: [[ANCHOR.reversalDay, '(count(*) over (partition by coalesce(e.reverses_entry_id, e.id)) > 1 or exists (select 1 from public.party_entries r where r.org_id = e.org_id and r.reverses_entry_id = e.id)) as voided']],
        run: async ({ attempt }) => rowOf(await regIn(attempt), 'E')?.credit,
        correct: (v) => v === '25000',
      },
      {
        name: 'القيود بعد اليوم تُعدّ',
        fns: [[ANCHOR.entryDay, '    where e.org_id = v_org\n']],
        run: async ({ attempt }) => {
          const p = await regIn(attempt);
          return [rowOf(p, 'C10')?.credit, p.rows.some((r) => r.party_id === P.Z)];
        },
        correct: (v) => JSON.stringify(v) === JSON.stringify(['0', false]),
      },
      {
        name: 'آخر قيد بلا الملغى',
        fns: [[ANCHOR.lastOn, 'max(x.on_date) filter (where not x.voided) as last_on']],
        run: async ({ attempt }) => rowOf(await regIn(attempt), 'C2')?.last_on,
        correct: (v) => v === TODAY,
      },
      {
        name: 'الدفاتر المؤرشفة تُقرأ',
        fns: [[ANCHOR.books, '    where b.org_id = v_org and public.in_scope_book(b.id)\n']],
        run: async ({ oq, attempt }) => {
          await oq('update public.ledger_books set archived_at = now() where id = $1', [BK.general]);
          return (await regIn(attempt)).rows.some((r) => r.party_id === P.H);
        },
        correct: (v) => v === false,
      },
      {
        name: 'الدفاتر خارج النطاق تُقرأ',
        fns: [[ANCHOR.books, '    where b.org_id = v_org and b.archived_at is null\n']],
        run: async ({ oq, attempt }) => {
          await oq(`create or replace function public.in_scope_book(p_book uuid) returns boolean language sql stable security definer set search_path = public, pg_temp as $$ select p_book <> '${BK.general}'::uuid $$`);
          return (await regIn(attempt)).rows.some((r) => r.party_id === P.H);
        },
        correct: (v) => v === false,
      },
      {
        name: '«له» بإشارته',
        fns: [[ANCHOR.credit, 'coalesce(sum(x.amount) filter (where not x.voided and x.amount < 0), 0) as credit']],
        run: async ({ attempt }) => rowOf(await regIn(attempt), 'B')?.credit,
        correct: (v) => v === '800000',
      },
      {
        name: '«ما علينا» بإشارته',
        fns: [[ANCHOR.payable, "'payable', coalesce(sum(l.balance) filter (where l.balance < 0), 0)::text)"]],
        run: async ({ attempt }) => (await regIn(attempt)).totals?.payable,
        correct: (v) => v === '500000',
      },
      {
        name: 'البحث بالاسم وحده',
        fns: [[ANCHOR.phoneSearch, '']],
        run: async ({ attempt }) => labels((await regIn(attempt, '0770 123')).rows),
        correct: (v) => JSON.stringify(v) === JSON.stringify(['A']),
      },
      {
        name: 'البحث بلا طيّ',
        fns: [[ANCHOR.fold, '    v_name := v_text;']],
        run: async ({ attempt }) => labels((await regIn(attempt, 'أحمد')).rows),
        correct: (v) => JSON.stringify(v) === JSON.stringify(['A']),
      },
      {
        name: 'المجاميع للصفحة وحدها',
        fns: [[ANCHOR.totalsFrom, '      from paged l))']],
        run: async ({ attempt }) => (await regIn(attempt, null, null, 3)).totals?.parties,
        correct: (v) => v === 9,
      },
      {
        name: 'المؤشّر يكرّر آخر صفّ',
        fns: [[ANCHOR.after, ANCHOR.after.replace('l.id > v_after_id', 'l.id >= v_after_id')]],
        run: async ({ attempt }) => {
          const first = await regIn(attempt, null, null, 3);
          const second = await regIn(attempt, null, first.next, 3);
          return [...labels(first.rows), ...labels(second.rows)];
        },
        correct: (v) => JSON.stringify(v) === JSON.stringify(ORDER.slice(0, 6)),
      },
      {
        name: 'المؤشّر بلا المعرّف بعد الاسم',
        fns: [[ANCHOR.after, '    where p_after is null or l.key collate "C" > v_after_key collate "C"\n']],
        run: async ({ attempt }) => {
          const twin = ORDER.indexOf('T1') < ORDER.indexOf('T2') ? 'T1' : 'T2';
          const first = await regIn(attempt, null, null, ORDER.indexOf(twin) + 1);
          return labels((await regIn(attempt, null, first.next, 1)).rows)[0];
        },
        correct: (v) => v === (ORDER.indexOf('T1') < ORDER.indexOf('T2') ? 'T2' : 'T1'),
      },
      {
        name: 'الترتيب بالاسم لا بمفتاحه',
        fns: [[ANCHOR.key, 'p.name as key']],
        run: async ({ attempt }) => {
          const got = labels((await regIn(attempt)).rows);
          return got.indexOf('C2') < got.indexOf('C10');
        },
        correct: (v) => v === true,
      },
      {
        name: 'مؤشّر في الصفحة الأخيرة بعددها بالضبط',
        fns: [[ANCHOR.next, '      where g.rn = v_limit),']],
        run: async ({ attempt }) => (await regIn(attempt, null, null, ORDER.length)).next,
        correct: (v) => v === null,
      },
      {
        name: 'الحدّ الأدنى',
        fns: [[ANCHOR.limit, 'v_limit int := least(coalesce(p_limit, 100), 200);']],
        run: async ({ attempt }) => (await regIn(attempt, null, null, 0)).rows?.length,
        correct: (v) => v === 1,
      },
      {
        name: 'الحدّ الأعلى والافتراض',
        fns: [[ANCHOR.limit, 'v_limit int := greatest(coalesce(p_limit, 20), 1);']],
        run: async ({ oq, attempt }) => {
          await oq("insert into public.parties (org_id, name, is_customer, is_supplier) select $1, 'جهة رقم ' || g, true, false from generate_series(1, 201) as g", [org]);
          await inside(attempt, U.owner, "select count(public.record_opening_balance(gen_random_uuid(), p.id, $1, 1, $2, gen_random_uuid())) as v from public.parties p where p.org_id = $3 and p.name like 'جهة رقم %'",
            [BK.feed_mill, TODAY, org]);
          return [(await regIn(attempt, null, null, 1000)).rows?.length, (await regIn(attempt, null, null, null)).rows?.length];
        },
        correct: (v) => JSON.stringify(v) === JSON.stringify([200, 100]),
      },
      {
        name: 'المؤشّر بلا فحص المعرّف',
        fns: [[ANCHOR.cursorId, '        then']],
        run: async ({ attempt }) => (await regIn(attempt, null, { key: 'x', id: 'zz' }, 5))?.code,
        correct: (v) => v === 'cursor_invalid',
      },
    ];
    const outcomes = [];
    for (const c of CASES) {
      const real = await mutant(db, U.owner, [], (kit) => c.run(kit));
      const broken = await mutant(db, U.owner, [[SIG, c.fns]], (kit) => c.run(kit));
      outcomes.push({ name: c.name, real: c.correct(real), caught: !c.correct(broken), shown: JSON.stringify(real), broken: JSON.stringify(broken) });
    }
    if (process.env.REGISTER_MUTANTS_OUT) writeFileSync(process.env.REGISTER_MUTANTS_OUT, JSON.stringify(outcomes, null, 1));
    t.same(outcomes.filter((o) => !o.real).map((o) => `${o.name}: ${o.shown}`), [], `الطفرات (${CASES.length}): الشفرة الحقيقية بالصحيح في كلّ حالة`);
    t.same(outcomes.filter((o) => !o.caught).map((o) => `${o.name}: ${o.broken}`), [], `الطفرات: ${outcomes.filter((o) => o.caught).length} من ${CASES.length} مُسكت`);
  });

  // ── ٧) الزبون النقديّ (مراجعة 0042 #1): حساب النظام «زبون نقديّ» (system_kind = 'walk_in') خارج السجلّ ومجاميعه وبحثه، كما هو خارج قوائم الجهات
  // وتقرير الأرصدة (0033). الدالّة definer فلا تحجبه سياسة parties_not_system، وفاتورة نقديّة كاملة عليه قيدا بيع ودفع (لنا وله 10,000 ورصيد صفر)
  // كانت تنفخ «لنا» و«له» بكلّ بيع نقديّ، ويعرضه بحث سند القبض فيرفضه record_party_payment بـwalk_in_party. والقيدان يُكتبان كما يكتبهما
  // record_sale_v2 نفسها، والثابت يمسك ظهوره (register_entries).
  await section('الزبون النقديّ', async () => {
    const before = await page();
    const searchBefore = await page('زبون');
    const W = Object.fromEntries((await db.admin('select kind, id from public.warehouses where org_id = $1', [org])).rows.map((r) => [r.kind, r.id]));
    const diesel = await one(U.owner, "insert into public.items (name, kind, base_unit) values ('كاز', 'fuel', 'L') returning id");
    await postedOpening(db, U.owner, W.general, day(-5), [{ item: diesel, qty: 300, value: '240000.00' }]);
    const sold = await call(db, U.owner, 'select public.record_sale_v2($1, $2, $3, $4, $5, $6::jsonb, $7, $8::jsonb, $9) as v', [id(71), id(72), W.general, null, TODAY,
      JSON.stringify([{ line_id: id(73), item_id: diesel, unit_id: null, qty: '10', unit_price: '1000', discount: '0' }]), 0,
      JSON.stringify([{ leg_id: id(74), cash_account_id: box, amount: '10000' }]), null]);
    if (!sold.ok) throw new Error(`record_sale_v2: ${sold.code} ${sold.hint}`);
    const walkIn = sold.value.party_id;
    const written = (await db.admin('select count(*)::int as n from public.party_entries where party_id = $1', [walkIn])).rows[0].n;
    const after = await page();
    const searchAfter = await page('زبون');
    const ids = (p) => p.rows.map((r) => r.party_id);
    same([written, ids(after).includes(walkIn), after.totals, ids(searchAfter).includes(walkIn), ids(searchAfter)],
      [2, false, before.totals, false, ids(searchBefore)], 'قيدا البيع النقديّ كُتبا، والسجلّ وبحثه بلا «زبون نقديّ»، والمجاميع كما كانت قبل البيع');
    same(await db.asService(verifyOf), VERIFY_ZERO, 'والثابت صفر بقيود الزبون النقديّ');
    const leak = await mutant(db, U.owner, [[SIG, [[ANCHOR.notSystem, 'and p.id = s.party_id']]]], async ({ oq }) => (await verifyOf(oq)).register_entries);
    t.ok(leak > 0, `register_entries يمسك سجلّاً يُظهر «زبون نقديّ» (${leak})`);
  });

  // ── ٨) الحجم بلا إحصاءات (مراجعة 0042 #2): «الملغى» عدٌّ بفرز واحد على مفتاح الزوج (coalesce(reverses_entry_id, id)) لا مسبار لكلّ قيد (exists مترابطان،
  // وربطان يساريّان أيضاً كما قيس): جدول القيود بلا إحصاءات (reltuples = -1، قاعدة جديدة) كان يمرّ لكلّ قيد على قيود دفتره كلّها (3,000 جهة و12,300 قيد:
  // 25–29 ثانية للصفحة و417 للثابت). منشأة ثالثة بأربعة آلاف جهة لكلّ منها افتتاحيّ في دفتر واحد (record_opening_balance)، والإحصاءات تُعاد بـanalyze في finally.
  // الحدّ على العمل لا على الزمن (2026-12-06): قراءات جدول القيود في معاملة النداء (المسح المتتابع وكلّ فهرس من عدّادات المعاملة pg_stat_get_xact_*)
  // على قدر القيود؛ فالزمن يتقلّب بحمل الجهاز (3,065 م.ث في الحزمة الكاملة والبناءان يعملان على الأنوية الأربع، و292 للملفّ وحده، والخطّة نفسها حتى
  // بحلقات متداخلة مفروضة). والصيغة القديمة (مسباران لكلّ قيد) طفرةٌ يمسكها الحدّ نفسه، فهو ليس أعمى.
  const READS = "select (pg_stat_get_xact_tuples_returned('public.party_entries'::regclass) + coalesce((select sum(pg_stat_get_xact_tuples_returned(i.indexrelid)) from pg_index i where i.indrelid = 'public.party_entries'::regclass), 0))::bigint as n";
  const OLD_VOIDED = '(e.reverses_entry_id is not null and exists (select 1 from public.party_entries o where o.org_id = e.org_id and o.party_id = e.party_id and o.book_id = e.book_id'
    + ' and o.id = e.reverses_entry_id and o.on_date <= v_today)) or exists (select 1 from public.party_entries r where r.org_id = e.org_id and r.party_id = e.party_id'
    + ' and r.book_id = e.book_id and r.reverses_entry_id = e.id and r.on_date <= v_today) as voided';
  const measured = async (q) => {
    const before = Number((await q(READS)).rows[0].n);
    const started = performance.now();
    const v = (await q(REG, [null, null, 100])).rows[0].v;
    const ms = Math.round(performance.now() - started);
    return { totals: v.totals, reads: Number((await q(READS)).rows[0].n) - before, ms };
  };
  // والبيانات كلّها في معاملة واحدة ترجع (db.asOwner بلا commit)، فلا تبقى أربعة آلاف جهة للملفّات بعده: كانت تبقى (commit)، وثابت السجلّ يقرأ
  // كلّ منشأة صفحةً صفحة بمئتين ومجاميعُ الكلّ في كلّ صفحة، فصار 5.0–6.5 ثانية بعد هذا الملفّ (و`verify_money` 4.6)، وفي CI تجاوز مهلة الطلب
  // (8 ثوانٍ) من role-matrix إلى آخر الحزمة على `main` = 34ddd72 (2026-12-07) بعد أن مرّ على 6edb806 بالشفرة نفسها.
  await section('الحجم بلا إحصاءات', async () => {
    const G3 = await makeOrg(db, { name: 'منشأة الحجم', id: id3, phone: phone3, roles: [['owner', 'owner']] });
    const TOTALS4000 = { parties: 4000, debit: '20000000', credit: '0', receivable: '20000000', payable: '0' };
    try {
      await db.admin("update pg_class set reltuples = -1 where oid = 'public.party_entries'::regclass");
      await at(-10, () => db.asOwner(async (oq) => {
        // بدور المستخدم داخل المعاملة نفسها كـattempt في purchase-kit: مطالبات المالك من asOwner، ثمّ set local role والرجوع بعده.
        const asOwnerUser = async (fn) => {
          await oq('set local role authenticated');
          try {
            return await fn(oq);
          } finally {
            await oq('set local role postgres');
          }
        };
        await asOwnerUser((q) => q("insert into public.parties (name, is_customer) select 'زبون ' || g, true from generate_series(1, 4000) as g"));
        // أربعة آلاف نداء في جملة واحدة تتجاوز مهلة طلب المستخدم (statement_timeout): بصاحب الهجرات ومطالبات المالك، والدالّة كما هي.
        await oq('select count(public.record_opening_balance(gen_random_uuid(), p.id, $1, 5000, $2, gen_random_uuid())) from public.parties p where p.org_id = $3',
          [G3.books.feed_mill, day(-10), G3.org]);
        const real = await asOwnerUser(measured);
        same(real.totals, TOTALS4000, 'السجلّ بأربعة آلاف جهة: المجاميع لكلّ الجهات');
        t.ok(real.reads >= 4000 && real.reads <= 8000, `صفحة السجلّ بأربعة آلاف قيد بلا إحصاءات تقرأ كلّ قيد مرّة: ${real.reads} قراءة لجدول القيود (4,000–8,000)، ${real.ms} م.ث`);
        // الطفرة على البيانات نفسها بنقطة حفظ (المرساة مرّة واحدة بالضبط كـmutant في purchase-kit).
        await oq('savepoint old_voided');
        const def = (await oq('select pg_get_functiondef($1::regprocedure) as d', [SIG])).rows[0].d;
        if (def.split(ANCHOR.reversalDay).length !== 2) throw new Error(`طفرة ${SIG}: المرساة ليست مرّة واحدة: ${ANCHOR.reversalDay}`);
        await oq(def.split(ANCHOR.reversalDay).join(OLD_VOIDED));
        const old = await asOwnerUser(measured);
        await oq('rollback to savepoint old_voided');
        t.ok(JSON.stringify(sorted(old.totals)) === JSON.stringify(sorted(TOTALS4000)) && old.reads > 8000,
          `والصيغة القديمة (مسباران لكلّ قيد) يمسكها الحدّ نفسه: ${old.reads} قراءة، ${old.ms} م.ث`);
        // والثابت على البيانات نفسها صفر، كما كان يقرؤها في نهاية الملفّ حين بقيت: عشرون صفحة بمئتين ومجاميع الكلّ في كلّ صفحة، وهو وحده يمرّ
        // على طريق الصفحات في الثابت (البذرة الصغيرة صفحة واحدة). بإحصاءات كما كان (بلاها 18.5 ثانية): analyze في المعاملة يعدّ صفوفها، وما يكتبه
        // في pg_class بلا معاملة تعيده analyze في finally بعد الرجوع.
        await oq('analyze public.party_entries, public.parties');
        const started = performance.now();
        const verify = await verifyOf(oq);
        const verifyMs = Math.round(performance.now() - started);
        same(verify, VERIFY_ZERO, `والثابت صفر بأربعة آلاف جهة في عشرين صفحة (${verifyMs} م.ث)`);
        console.log(`    · الحجم بأربعة آلاف جهة بلا إحصاءات: الصفحة ${real.reads} قراءة في ${real.ms} م.ث، والصيغة القديمة ${old.reads} في ${old.ms} م.ث، والثابت ${verifyMs} م.ث`);
      }, G3.users.owner));
    } finally {
      await db.admin('analyze public.party_entries, public.parties');
    }
  });
  const left = (await db.admin('select (select count(*) from public.parties p where p.org_id = m.org_id and p.system_kind is null)::int as parties, (select count(*) from public.party_entries e where e.org_id = m.org_id)::int as entries from public.members m where m.user_id = $1', [id3(1)])).rows[0] ?? null;
  same(left, { parties: 0, entries: 0 }, 'ولا يبقى من منشأة الحجم جهة ولا قيد للملفّات بعده: ثوابتها تقرأ كلّ جهة بكلّ منشأة');

  same(await db.asService(verifyOf), VERIFY_ZERO, 'الثابت صفر في نهاية الملفّ');
  if (process.env.REGISTER_SAMPLES_OUT) {
    writeFileSync(process.env.REGISTER_SAMPLES_OUT, JSON.stringify({
      _note: `عيّنات القاعدة الحقيقية (supabase/tests/register.test.mjs بـREGISTER_SAMPLES_OUT، اليوم المثبَّت ${TODAY}). المبالغ نصوص دينار كـdebts_overview. parties_register_page السجلّ كلّه (9 جهات، بلا بحث، بحدّ 100)؛ parties_register_paged أوّل صفحة بحدّ 3 بمؤشّرها؛ parties_register_search بحث «احمد» بحدّ 20؛ parties_register_empty بحث بلا مطابق.`,
      ...samples,
    }, null, 1) + '\n');
  }
}
