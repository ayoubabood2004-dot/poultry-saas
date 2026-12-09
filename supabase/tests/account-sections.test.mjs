// «أقسام الحسابات كورقة المالك» (0044، العقد docs/plans/0044/contract-0044.md «القاعدة» أ–ز و«الفحوص»؛ DECISIONS 2026-12-08): حساب لكلّ جهة في كلّ قسم
// (الأفراخ، بيض التفقيس، بيض المائدة، مواد العلف، الأدوية) بالدينار في party_entries أو بالدولار في fx_entries بلا تحويل؛ والكتّاب التسعة بقواعدهم
// نجاحاً ورفضاً (open_account وrecord_account_line وprice_account_line وvoid_account_line وrecord_account_transfer وvoid_account_transfer
// وrecord_fx_payment وrecord_fx_opening وvoid_fx_entry)، والإعادة بالمرجع (الجواب نفسه، ومرجع بوسائط أخرى ref_reused، ومعرّف مستعمل id_reused)،
// والمحفّزات الستّة (account_in_usd وaccount_not_usd وeggs_out_by_accounts وeggs_out_mismatch وhall_has_egg_sales وreceipt_from_account
// وparty_has_balance)، والقرّاء الخمسة بأشكالهم وأرقامهم (الرصيد الجاري في الورقة = المرحَّل + المجموع لكلّ صفّ)، والثوابت verify_account_sections
// صفر على البذرة وطفرة لكلّ فحص من الأحد عشر (الجسم مكسور أو الصفّ مكسور داخل معاملة ترجع)، وverify_stock وverify_ledger وverify_purchases
// وverify_flock_eggs صفر بعد كلّ سيناريو. والسباقات بجلستين في account-sections-race.test.mjs.
// منشأة هذا الملفّ: المعرّفات d4444000 والهواتف 96477044440؛ ومنشأة ثانية للعزل d4444100 و96477044441.
// البذرة (اليوم المثبَّت 2026-12-08، وكلّ سطر بيومه ضمن الأيّام السبعة): «حقل البيض» بثلاث قاعات بيّاض مسكَّنة قبل خمسة أيّام (فقبلها لا قاعات تُطلب)،
// و«حقل اللحم» بقاعة لحم؛ والموادّ: حنطة وذرة (أوّلية)، ومخلوط (علف)، ونخالة مؤرشفة، وزيت باللتر، وكاز (وقود)، وأموكسي (دواء بالقطعة)، ولقاح
// يتابع الانتهاء؛ والجهات بأسماء الورقة. وعيّنات القاعدة الحقيقية للشاشات: ACCOUNT_SECTIONS_SAMPLES_OUT=<مسار ملفّ> يكتبها فيه.
import { writeFileSync } from 'node:fs';
import { OTHER_VERIFIES, SIG, SQL, TODAY, VERIFY_ZERO, lineArgs, screenParsers } from './account-sections-kit.mjs';
import { call, makeOrg, uid } from './ledger-kit.mjs';
import { mutant } from './purchase-kit.mjs';

const DAY_MS = 86400000;
const day = (n) => new Date(Date.parse(`${TODAY}T00:00:00Z`) + n * DAY_MS).toISOString().slice(0, 10);
const id = (n) => `d4444000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const phone = (n) => `96477044440${String(n).padStart(2, '0')}`;
const id2 = (n) => `d4444100-0000-4000-8000-${String(n).padStart(12, '0')}`;
const phone2 = (n) => `96477044441${String(n).padStart(2, '0')}`;

const SECTION_KEYS = ['accounts', 'archived', 'book_id', 'book_name', 'code', 'currencies', 'in_scope', 'pending', 'totals'];
const ROW_KEYS = ['balance', 'converted', 'credit', 'debit', 'detail', 'doc_id', 'doc_kind', 'doc_no', 'entry_id', 'key', 'kind', 'line', 'n', 'on_date',
  'pending', 'rate', 'reason', 'reversed', 'reverses', 'source', 'status', 'transfer', 'voucher'];
const LINE_KEYS = ['amount', 'can_price', 'can_void', 'converted', 'direction', 'halls', 'id', 'item', 'note', 'on_date', 'price', 'price_on', 'price_unit',
  'priced_on', 'qty', 'qty_unit', 'rate', 'receipt', 'store', 'version', 'void_block'];

const sorted = (v) => (Array.isArray(v) ? v.map(sorted) : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, sorted(v[k])])) : v ?? null);
const pick = (o, keys) => Object.fromEntries(keys.map((k) => [k, o?.[k] ?? null]));
const keys = (o) => Object.keys(o ?? {}).sort();
const fils = (text) => (text === null || text === undefined ? null : Math.round(Number(text) * 100));
/** ما ترجعه محلّلات الشاشات (bigint) نصّاً للمقارنة: 12n ← «12n». */
const plain = (v) => JSON.stringify(sorted(JSON.parse(JSON.stringify(v, (_k, x) => (typeof x === 'bigint' ? `${x}n` : x)))));
const sum = (values) => values.reduce((a, x) => a + x, 0n);

/**
 * الورقة كما تقرأها الشاشة (parseAccountSheet) مقابل نفسها: الرصيد الجاري لكلّ صفّ بمرآة الشاشة (runningBalances)، وكلّ صفّ متّسق (رقمه، والباقي
 * بلا مبلغ، والملغى وعكسه، و«بالدينار» = convertedFils)، ومبلغ كلّ سطر = lineAmount التي تعرضها النافذة قبل الإرسال، وقيمة المخزن = سعر الوحدة
 * (stockUnitPrice) × الكمية، وقيد السطر = اتّجاهه × مبلغه؛ والخلاصة (لورقة من البداية) مرآةٌ من الصفوف نفسها حتى يوم الخادم: «لنا» و«له» بلا
 * الملغى وعكسه معاً، والرصيد مجموع القيود كلّها، والباقي وكمياته، وللدولار «بالدينار» وما لا سعر له، والرصيد السابق الحيّ.
 */
function sheetProblems(UI, s) {
  const out = [];
  const signed = (r) => (r.debit ?? 0n) - (r.credit ?? 0n);
  const running = UI.runningBalances(s.broughtForward ?? 0n, s.rows);
  const reversedIds = new Set(s.rows.filter((r) => r.reverses !== null).map((r) => r.reverses));
  s.rows.forEach((r, i) => {
    const at = `الصفّ ${i + 1} (${r.key})`;
    if (r.n !== i + 1) out.push(`${at}: رقمه ${r.n}`);
    if (r.balance !== running[i]) out.push(`${at}: الرصيد ${r.balance} ≠ المرآة ${running[i]}`);
    if (r.pending !== (r.source === 'line')) out.push(`${at}: الباقي ${r.pending} ومصدره ${r.source}`);
    if (r.source === 'line' && (r.debit !== null || r.credit !== null || r.entryId !== null || r.line === null)) out.push(`${at}: صفّ الباقي بمبلغ أو قيد أو بلا سطر`);
    if (r.source === 'entry' && (r.debit === null) === (r.credit === null)) out.push(`${at}: القيد بلا «لنا» ولا «له» أو بهما معاً`);
    if (r.source === 'entry' && r.status !== (r.reverses !== null ? 'reversal' : reversedIds.has(r.entryId) ? 'void' : 'live')) out.push(`${at}: الحال ${r.status}`);
    if (r.source === 'entry' && r.reversed !== (r.status === 'void')) out.push(`${at}: reversed ${r.reversed} والحال ${r.status}`);
    if (r.rate !== null ? r.converted !== UI.convertedFils(signed(r), r.rate) : r.converted !== null) out.push(`${at}: «بالدينار» ${r.converted} وسعر الصرف ${r.rate}`);
    if (r.rate !== null && s.currency !== 'USD') out.push(`${at}: سعر صرف على حساب دينار`);
    const l = r.line;
    if (!l) return;
    if (l.qty !== null && l.price !== null && l.amount !== UI.lineAmount(l.qty, l.price, UI.divisorOf(s.section.code), s.currency)) {
      out.push(`${at}: مبلغ السطر ${l.amount} ≠ lineAmount ${UI.lineAmount(l.qty, l.price, UI.divisorOf(s.section.code), s.currency)}`);
    }
    if (l.rate !== null && l.amount !== null ? l.converted !== UI.convertedFils(l.amount, l.rate) : l.converted !== null) out.push(`${at}: «بالدينار» للسطر ${l.converted}`);
    if (l.halls.length && l.qty !== sum(l.halls.map((h) => BigInt(h.eggs) * 1000n))) out.push(`${at}: مجموع بيض القاعات ≠ العدد ${l.qty}`);
    if (l.store !== (l.receipt !== null)) out.push(`${at}: «يدخل المخزن» ${l.store} والاستلام ${l.receipt?.id ?? null}`);
    if (l.receipt && l.receipt.stockValue !== null && l.price !== null && l.qty !== null && l.qtyUnit !== null) {
      const unit = UI.stockUnitPrice(l.price, l.qtyUnit, s.currency, l.rate);
      const value = unit.ok ? UI.stockValue(l.qty, l.qtyUnit, unit.fils) : null;
      if (value !== l.receipt.stockValue) out.push(`${at}: قيمة المخزن ${l.receipt.stockValue} ≠ سعر الوحدة × الكمية ${value}`);
    }
    if (r.source === 'entry' && l.amount !== null && signed(r) !== BigInt(r.status === 'reversal' ? -l.direction : l.direction) * l.amount) {
      out.push(`${at}: القيد ${signed(r)} ≠ اتّجاه السطر × مبلغه ${l.direction} × ${l.amount}`);
    }
  });
  if (s.from !== null) return out;
  const ent = s.rows.filter((r) => r.source === 'entry' && r.onDate <= s.today);
  const groups = new Map();
  for (const r of ent) groups.set(r.reverses ?? r.entryId, (groups.get(r.reverses ?? r.entryId) ?? 0) + 1);
  const live = ent.filter((r) => groups.get(r.reverses ?? r.entryId) === 1);
  const pend = s.rows.filter((r) => r.source === 'line' && r.status === 'live');
  const qtyOf = (unit) => sum(pend.filter((r) => r.line.qtyUnit === unit).map((r) => r.line.qty ?? 0n));
  const mirror = {
    debit: sum(live.map((r) => r.debit ?? 0n)),
    credit: sum(live.map((r) => r.credit ?? 0n)),
    balance: sum(ent.map(signed)),
    pending: pend.length,
    pendingQty: { egg: Number(qtyOf('egg') / 1000n), chick: Number(qtyOf('chick') / 1000n), kg: qtyOf('kg'), bag: Number(qtyOf('bag') / 1000n) },
    converted: s.currency === 'USD' ? sum(live.filter((r) => r.rate !== null).map((r) => r.converted)) : null,
    unrated: s.currency === 'USD' ? live.filter((r) => r.rate === null).length : 0,
    openingExists: live.some((r) => r.kind === 'opening' && r.reverses === null),
  };
  if (plain(mirror) !== plain(s.summary)) out.push(`الخلاصة ${plain(s.summary)} ≠ مرآة الصفوف ${plain(mirror)}`);
  return out;
}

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
    name: 'منشأة الأقسام',
    id,
    phone,
    roles: [
      ['owner', 'owner'],
      ['accountant', 'accountant'],
      ['keeper', 'storekeeper'],
      ['viewer', 'viewer'],
      ['worker', 'hall_worker', ['layer']],
    ],
  });
  const { users: U, books: BK, divisions: D, org } = G;
  // محلّلات الشاشات الحقيقية (درس 2026-11-02): كلّ جواب ناجح من الكتّاب يمرّ بـparseWritten، ورصيده = رصيد الورقة كما تقرؤها الشاشة بعده مباشرةً
  // (والورقة بمرآتها sheetProblems، وصفّ الجواب = صفّ الورقة بمفتاحه)؛ والقرّاء كلّها في القسم «screens» آخر السيناريو.
  const UI = await screenParsers();
  const BOOK_SECTION = { [BK.chicks]: 'chicks', [BK.hatching_eggs]: 'hatching_eggs', [BK.layer]: 'table_eggs', [BK.feed_mill]: 'feed', [BK.medicine]: 'medicine' };
  const writeProblems = [];
  const written = new Map();
  const guest = id(9);
  await db.admin('insert into auth.users (id, phone, phone_confirmed_at) values ($1, $2, now())', [guest, phone(9)]);
  const G2 = await makeOrg(db, { name: 'منشأة أخرى للأقسام', id: id2, phone: phone2, roles: [['owner', 'owner']] });
  const one = async (user, sql, params) => {
    const result = await call(db, user, sql, params);
    if (!result.ok) throw new Error(`${sql}: ${result.code} ${result.hint}`);
    return result.value;
  };
  const code = (result) => (result.ok ? 'ok' : result.code);
  const at = (n, fn) => db.setToday(day(n), fn);
  const read = async (sql, params, user = U.owner) => {
    const result = await call(db, user, sql, params, { commit: false });
    return result.ok ? result.value : { code: result.code, hint: result.hint };
  };
  // الحساب الذي كتبه الكاتب: من وسائطه، أو من سطره أو قيده الدولاريّ.
  const accountOf = async (fn, params) => {
    if (fn === 'record_account_line' || fn === 'record_fx_payment' || fn === 'record_fx_opening') return { party: params[2], section: params[3] };
    const table = fn === 'void_fx_entry' ? 'fx_entries' : 'account_lines';
    const row = (await db.admin(`select party_id, book_id from public.${table} where id = $1`, [params[1]])).rows[0];
    return { party: row.party_id, section: BOOK_SECTION[row.book_id] };
  };
  const afterWrite = async (sql, params, value, user) => {
    const fn = /public\.(\w+)\(/u.exec(sql)?.[1];
    if (!UI.WRITERS.includes(fn)) return;
    try {
      const got = UI.parseWritten(fn, value);
      written.set(fn, (written.get(fn) ?? 0) + 1);
      // الكتّاب الستّة على حساب واحد يقولون رصيده بعدهم (الفتح والنقل وإلغاؤه بلا رصيد: حسابان أو لا قيد).
      const balanced = !['open_account', 'record_account_transfer', 'void_account_transfer'].includes(fn);
      if ((got.balance !== null) !== balanced) writeProblems.push(`${fn}: الرصيد في الجواب كما قرأته الشاشة ${got.balance}`);
      if (got.balance === null) return;
      const account = await accountOf(fn, params);
      const raw = await read(SQL.sheet, [account.party, account.section, null], user);
      const s = UI.parseAccountSheet(raw);
      const label = `${fn} (${account.section})`;
      if (s.summary.balance !== got.balance) writeProblems.push(`${label}: رصيد الجواب ${got.balance} ≠ رصيد الورقة ${s.summary.balance}`);
      for (const p of sheetProblems(UI, s)) writeProblems.push(`${label}: ${p}`);
      if (value.line) {
        const row = raw.rows.find((r) => r.key === value.line.key);
        if (!row || JSON.stringify(sorted(row)) !== JSON.stringify(sorted(value.line))) writeProblems.push(`${label}: صفّ الجواب ${value.line.key} ≠ صفّ الورقة`);
      }
    } catch (error) {
      writeProblems.push(`${fn}: رمى ${error.name} ${error.message}`);
    }
  };
  // الكتّاب بمستخدم (المالك افتراضياً): الجواب أو { code, hint }؛ والناجح يمرّ بمحلّل الشاشة ويُقارن بالورقة (afterWrite).
  const run = async (sql, params, user = U.owner) => {
    const result = await call(db, user, sql, params);
    if (result.ok) await afterWrite(sql, params, result.value, user);
    return result.ok ? result.value : { code: result.code, hint: result.hint };
  };
  const must = async (sql, params, user = U.owner) => {
    const result = await call(db, user, sql, params);
    if (!result.ok) throw new Error(`${sql.slice(0, 60)}: ${result.code} ${result.hint}`);
    await afterWrite(sql, params, result.value, user);
    return result.value;
  };
  const line = (a, user = U.owner) => run(SQL.line, lineArgs(a), user);
  const sheet = (party, sectionCode, from = null, user = U.owner) => read(SQL.sheet, [party, sectionCode, from], user);
  const verifyOf = async (fn, q = (text) => db.admin(text)) => Object.fromEntries((await q(`select check_name, violations::int as v from public.${fn}()`)).rows.map((r) => [r.check_name, r.v]));
  const zeros = async (label) => {
    const got = { verify_account_sections: await verifyOf('verify_account_sections') };
    for (const fn of OTHER_VERIFIES) got[fn] = Object.entries(await verifyOf(fn)).filter(([, v]) => v !== 0).map(([k, v]) => `${k}=${v}`);
    t.same(got, { verify_account_sections: VERIFY_ZERO, ...Object.fromEntries(OTHER_VERIFIES.map((fn) => [fn, []])) }, `${label}: الثوابت صفر (الأقسام والمخزون والدفاتر والشراء والبيض)`);
  };
  // الرصيد الجاري في الورقة: لكلّ صفّ المرحَّل + مجموع (المدين − الدائن) حتى الصفّ، وصفّ الباقي بلا مدين ولا دائن، والأرقام n متتالية.
  const running = (s) => {
    let balance = fils(s.brought_forward ?? '0');
    const bad = [];
    s.rows.forEach((r, i) => {
      balance += (fils(r.debit) ?? 0) - (fils(r.credit) ?? 0);
      if (fils(r.balance) !== balance || r.n !== i + 1 || (r.pending && (r.debit !== null || r.credit !== null))) bad.push(`${r.n}:${r.balance}≠${balance / 100}`);
    });
    return bad;
  };

  // ── البذرة ─────────────────────────────────────────────────────────────────────────────────────────────────────
  const party = (name, tel = null) => one(U.owner, 'insert into public.parties (name, phone, is_customer, is_supplier) values ($1, $2, true, true) returning id', [name, tel]);
  const P = {
    ahmad: await party('أحمد الفرّاخ', '07701112233'),
    usdHatch: await party('شركة التفقيس', '07802223344'),
    iqdHatch: await party('زبون التفقيس'),
    tableEgg: await party('تاجر البيض'),
    feedSup: await party('مورّد الحنطة'),
    medUsd: await party('شركة الأدوية'),
    medIqd: await party('صيدلية النور'),
    spare: await party('جهة للأرشفة'),
    twin: await party('سيد 10'),
    twin2: await party('سيد 2'),
  };
  const otherParty = await one(G2.users.owner, "insert into public.parties (name, is_customer) values ('جهة المنشأة الأخرى', true) returning id");
  const item = (name, kind, unit, extra = {}) =>
    one(U.owner, 'insert into public.items (name, kind, base_unit, tracks_expiry) values ($1, $2, $3, $4) returning id', [name, kind, unit, extra.tracksExpiry ?? false]);
  const I = {
    wheat: await item('حنطة', 'raw', 'kg'),
    corn: await item('ذرة', 'raw', 'kg'),
    mix: await item('مخلوط', 'feed', 'kg'),
    bran: await item('نخالة', 'additive', 'kg'),
    oil: await item('زيت', 'raw', 'L'),
    fuel: await item('كاز', 'fuel', 'L'),
    amoxi: await item('أموكسي', 'medicine', 'pc'),
    vaccine: await item('لقاح نيوكاسل', 'vaccine', 'pc', { tracksExpiry: true }),
  };
  await one(U.owner, 'update public.items set archived_at = now() where id = $1 returning id', [I.bran]);
  const W = Object.fromEntries((await db.admin('select kind, id from public.warehouses where org_id = $1', [org])).rows.map((r) => [r.kind, r.id]));
  const layerSite = await one(U.owner, "insert into public.sites (division_id, name, kind) values ($1, 'حقل البيض', 'farm') returning id", [D.layer]);
  const broilerSite = await one(U.owner, "insert into public.sites (division_id, name, kind) values ($1, 'حقل اللحم', 'farm') returning id", [D.broiler]);
  const hall = (site, name) => one(U.owner, 'insert into public.halls (site_id, name) values ($1, $2) returning id', [site, name]);
  const H = { h1: await hall(layerSite, 'قاعة 1'), h2: await hall(layerSite, 'قاعة 2'), h3: await hall(layerSite, 'قاعة 3'), meat: await hall(broilerSite, 'قاعة اللحم') };
  const place = async (hallId, on, count) => (await one(U.owner, 'select public.open_flock($1, $2, $3, 0, null, $4) as v', [hallId, on, count, uid()])).flock_id;
  const F = { f1: await place(H.h1, day(-5), 1000), f2: await place(H.h2, day(-5), 800), f3: await place(H.h3, day(-5), 600), meat: await place(H.meat, day(-5), 500) };
  const box = await one(U.owner, "insert into public.cash_accounts (name, kind) values ('الصندوق', 'cash') returning id");
  const eggsOut = async (flock, on) => (await db.admin('select eggs, account_eggs, version::int as version from public.flock_day_eggs_out where flock_id = $1 and on_date = $2', [flock, on])).rows[0] ?? null;
  await zeros('البذرة');

  // ── فتح الحساب ─────────────────────────────────────────────────────────────────────────────────────────────────
  await section('open_account', async () => {
    const ref = uid();
    const opened = await run(SQL.open, [ref, P.usdHatch, 'hatching_eggs', 'USD']);
    same(opened, { status: 'opened', account: { party_id: P.usdHatch, book_id: BK.hatching_eggs, section: 'hatching_eggs', currency: 'USD' } }, 'open_account: حساب دولار في بيض التفقيس');
    samples.open_account = opened;
    same(await run(SQL.open, [ref, P.usdHatch, 'hatching_eggs', 'USD']), opened, 'open_account: الإعادة بالمرجع نفسه = الجواب نفسه');
    t.eq(code(await call(db, U.owner, SQL.open, [ref, P.usdHatch, 'medicine', 'USD'])), 'ref_reused', 'open_account: المرجع نفسه بوسائط أخرى ref_reused');
    same(await run(SQL.open, [uid(), P.usdHatch, 'hatching_eggs', 'USD'], U.accountant), { ...opened, status: 'exists' }, 'open_account: مرّة ثانية بالعملة نفسها «exists» (والمحاسب كالمالك)');
    const fixed = await run(SQL.open, [uid(), P.usdHatch, 'hatching_eggs', 'IQD']);
    same(fixed, { code: 'account_currency_fixed', hint: 'حساب «شركة التفقيس» في «بيض التفقيس» مفتوح بالدولار، ولا تتغيّر عملته.' }, 'open_account: عملة الحساب لا تتغيّر');
    same(await run(SQL.open, [uid(), P.ahmad, 'chicks', 'USD']), { code: 'currency_not_allowed', hint: 'حسابات «الأفراخ» بالدينار وحده.' }, 'open_account: الأفراخ بالدينار وحده');
    t.eq((await run(SQL.open, [uid(), P.ahmad, 'table_eggs', null])).code, 'currency_not_allowed', 'open_account: بلا عملة currency_not_allowed');
    t.eq((await run(SQL.open, [uid(), P.ahmad, 'sixth', 'IQD'])).code, 'section_unknown', 'open_account: قسم غير معروف');
    t.eq((await run(SQL.open, [uid(), otherParty, 'chicks', 'IQD'])).code, 'party_not_found', 'open_account: جهة منشأة أخرى party_not_found');
    t.eq((await run(SQL.open, [uid(), null, 'chicks', 'IQD'])).code, 'party_required', 'open_account: بلا جهة party_required');
    t.eq((await run(SQL.open, [uid(), P.ahmad, 'chicks', 'IQD'], guest)).code, 'forbidden', 'open_account: من ليس عضواً forbidden');
    same(await run(SQL.open, [uid(), P.medUsd, 'medicine', 'USD'], U.viewer), { status: 'opened', account: { party_id: P.medUsd, book_id: BK.medicine, section: 'medicine', currency: 'USD' } },
      'open_account: حساب دولار في الأدوية (والمشاهد كالمالك، 0034)');
    t.eq((await run(SQL.open, [uid(), P.iqdHatch, 'hatching_eggs', 'IQD'])).status, 'opened', 'open_account: حساب دينار في بيض التفقيس');
    const rows = (await db.admin('select party_id, book_id, currency from public.party_accounts where org_id = $1 order by currency, party_id', [org])).rows;
    same(rows, [{ party_id: P.iqdHatch, book_id: BK.hatching_eggs, currency: 'IQD' }, ...[[P.usdHatch, BK.hatching_eggs], [P.medUsd, BK.medicine]].sort((a, b) => (a[0] < b[0] ? -1 : 1)).map(([p, b]) => ({ party_id: p, book_id: b, currency: 'USD' }))],
      'open_account: السجلّ ثلاثة حسابات بعملاتها، ولا صفّ من الرفض');
  });

  // ── الأفراخ: عدد × سعر، والباقي، والتسعير ──────────────────────────────────────────────────────────────────────
  const L = {};
  await section('chicks', async () => {
    const ref = uid();
    L.c1 = uid();
    const args = { ref, id: L.c1, party: P.ahmad, section: 'chicks', on: day(-3), qty: 1000, unit: 'chick', price: 750, note: '  دفعة أولى  ' };
    const saved = await line(args);
    t.same([saved.status, saved.currency, saved.balance, saved.line?.debit, saved.line?.credit, saved.line?.kind, saved.line?.doc_kind, saved.line?.doc_id, saved.line?.n],
      ['saved', 'IQD', '750000', '750000', null, 'invoice', 'account_line', L.c1, 1], 'الأفراخ: 1,000 فرخ × 750 = 750,000 «لنا» بقيد invoice برقم السطر');
    same(pick(saved.line?.line, ['qty', 'qty_unit', 'price', 'price_unit', 'amount', 'rate', 'converted', 'note', 'on_date', 'priced_on', 'version', 'can_void', 'can_price', 'void_block', 'store', 'item', 'receipt', 'halls']),
      { qty: 1000, qty_unit: 'chick', price: '750', price_unit: 'chick', amount: '750000', rate: null, converted: null, note: 'دفعة أولى', on_date: day(-3), priced_on: day(-3),
        version: 1, can_void: true, can_price: false, void_block: null, store: false, item: null, receipt: null, halls: [] }, 'الأفراخ: تفصيل السطر في جوابه (والملاحظة مشذَّبة)');
    t.same([keys(saved.line), keys(saved.line?.line)], [ROW_KEYS, LINE_KEYS], 'الأفراخ: مفاتيح صفّ الورقة وتفصيل السطر كما في العقد');
    samples.record_line = saved;
    same(await line(args), saved, 'الأفراخ: الإعادة بالمرجع نفسه = الجواب نفسه');
    t.eq(code(await call(db, U.owner, SQL.line, lineArgs({ ...args, qty: 1001 }))), 'ref_reused', 'الأفراخ: المرجع نفسه بوسائط أخرى ref_reused');
    t.eq((await line({ ...args, ref: uid() })).code, 'id_reused', 'الأفراخ: معرّف السطر نفسه بمرجع آخر id_reused');
    t.same((await db.admin("select count(*)::int as n, sum(amount)::text as s from public.party_entries where doc_kind = 'account_line' and doc_id = $1", [L.c1])).rows[0], { n: 1, s: '750000' },
      'الأفراخ: قيد واحد للسطر ولو أُعيد');
    const base = { party: P.ahmad, section: 'chicks', on: day(-3), qty: 10, unit: 'chick', price: 750 };
    const rejects = {
      direction: [{ ...base, direction: -1 }, 'direction_not_allowed'],
      directionNull: [{ ...base, direction: null }, 'direction_required'],
      directionTwo: [{ ...base, direction: 2 }, 'direction_required'],
      unit: [{ ...base, unit: 'egg' }, 'qty_unit_invalid'],
      qtyNull: [{ ...base, qty: null }, 'qty_required'],
      whole: [{ ...base, qty: 10.5 }, 'qty_not_whole'],
      zero: [{ ...base, qty: 0 }, 'bad_qty'],
      places: [{ ...base, qty: 1.0001 }, 'bad_qty'],
      over: [{ ...base, qty: 10000001 }, 'qty_over'],
      price: [{ ...base, price: 0.001 }, 'bad_price'],
      priceZero: [{ ...base, price: 0 }, 'bad_price'],
      totalZero: [{ ...base, qty: 1, price: 0.4 }, 'total_zero'],
      amount: [{ ...base, amount: 7500 }, 'amount_computed'],
      item: [{ ...base, item: I.wheat }, 'item_not_allowed'],
      halls: [{ ...base, halls: [{ flock: F.f1, eggs: 10 }] }, 'halls_not_allowed'],
      store: [{ ...base, store: true }, 'store_not_allowed'],
      rate: [{ ...base, rate: 1310 }, 'rate_not_usd'],
      note: [{ ...base, note: 'م'.repeat(501) }, 'note_too_long'],
      future: [{ ...base, on: day(1) }, 'date_in_future'],
      old: [{ ...base, on: day(-8) }, 'date_too_old'],
      dateNull: [{ ...base, on: null }, 'date_required'],
      section: [{ ...base, section: 'sixth' }, 'section_unknown'],
      partyNull: [{ ...base, party: null }, 'party_required'],
      partyOther: [{ ...base, party: otherParty }, 'party_not_found'],
      idNull: [{ ...base, id: null }, 'id_required'],
    };
    const got = {};
    for (const [name, [a]] of Object.entries(rejects)) {
      const r = await line(a.id === null ? { ...a, id: null } : a);
      got[name] = r.code ?? 'ok';
    }
    t.same(got, Object.fromEntries(Object.entries(rejects).map(([name, [, c]]) => [name, c])), 'الأفراخ: كلّ رفض برمزه');
    t.eq((await line({ ...base, qty: 1, price: 0.5 })).line?.debit, '1', 'الأفراخ: 0.5 يُقرَّب نصفاً بعيداً عن الصفر إلى دينار');
    t.eq((await line({ ...base, on: day(-7), qty: 10, price: 1.5 })).status, 'saved', 'الأفراخ: يوم قبل سبعة أيّام مقبول');
    t.eq((await line(base, guest)).code, 'forbidden', 'الأفراخ: من ليس عضواً forbidden');
    const lineCount = (await db.admin('select count(*)::int as n from public.account_lines where org_id = $1', [org])).rows[0].n;
    t.eq(lineCount, 3, 'الأفراخ: لا سطر من الرفض (السطر الأوّل وسطر النصف وسطر اليوم السابع)');

    // الباقي: بلا سعر، بلا قيد ولا مبلغ، ويدخل الورقة بيومه بلا مدين ولا دائن.
    L.c2 = uid();
    const pending = await line({ id: L.c2, party: P.ahmad, section: 'chicks', on: day(-2), qty: 500, unit: 'chick' }, U.viewer);
    t.same([pending.status, pending.balance, pending.line?.source, pending.line?.kind, pending.line?.pending, pending.line?.debit, pending.line?.credit, pending.line?.balance, pending.line?.entry_id,
      pending.line?.line?.amount, pending.line?.line?.can_price, pending.line?.line?.priced_on, pending.line?.status],
      ['saved', '750016', 'line', 'line', true, null, null, '750016', null, null, true, null, 'live'], 'الأفراخ: الباقي 500 فرخ بلا سعر ولا قيد (والمشاهد كالمالك)');
    t.eq((await db.admin('select count(*)::int as n from public.party_entries where doc_id = $1', [L.c2])).rows[0].n, 0, 'الأفراخ: الباقي بلا قيد');
    samples.record_line_pending = pending;
  });

  await section('price_account_line', async () => {
    const before = await sheet(P.ahmad, 'chicks');
    same(pick(before.summary, ['pending', 'pending_qty', 'balance']), { pending: 1, pending_qty: { egg: 0, chick: 500, kg: '0', bag: 0 }, balance: '750016' }, 'التسعير: قبله باقٍ واحد بـ500 فرخ');
    t.eq((await run(SQL.price, [uid(), L.c2, 2, 800, null])).code, 'line_changed', 'التسعير: بنسخة غير المقروءة line_changed');
    t.eq((await run(SQL.price, [uid(), L.c2, 1, null, null])).code, 'price_required', 'التسعير: بلا سعر price_required');
    t.eq((await run(SQL.price, [uid(), L.c2, 1, 0.001, null])).code, 'bad_price', 'التسعير: سعر بثلاث مراتب bad_price');
    t.eq((await run(SQL.price, [uid(), L.c2, 1, 800, 1310])).code, 'rate_not_usd', 'التسعير: سعر صرف لحساب دينار rate_not_usd');
    t.eq((await run(SQL.price, [uid(), L.c1, 1, 800, null])).code, 'not_pending', 'التسعير: سطر مسعَّر not_pending');
    t.eq((await run(SQL.price, [uid(), uid(), 1, 800, null])).code, 'line_not_found', 'التسعير: سطر غير موجود');
    const ref = uid();
    const priced = await run(SQL.price, [ref, L.c2, 1, 800, null]);
    t.same([priced.status, priced.balance, priced.line?.debit, priced.line?.kind, priced.line?.on_date, priced.line?.line?.priced_on, priced.line?.line?.version, priced.line?.line?.amount, priced.line?.line?.can_price],
      ['saved', '1150016', '400000', 'invoice', day(-2), day(-2), 2, '400000', false], 'التسعير: 500 × 800 = 400,000 بقيد بيوم السطر، والنسخة 2');
    samples.price_line = priced;
    same(await run(SQL.price, [ref, L.c2, 1, 800, null]), priced, 'التسعير: الإعادة بالمرجع = الجواب نفسه');
    t.eq(code(await call(db, U.owner, SQL.price, [ref, L.c2, 1, 900, null])), 'ref_reused', 'التسعير: المرجع بوسائط أخرى ref_reused');
    t.eq((await run(SQL.price, [uid(), L.c2, 2, 800, null])).code, 'not_pending', 'التسعير: مرّة ثانية not_pending');
    // باقٍ أقدم من سبعة أيّام حين يُسعَّر: القيد بيوم التسعير.
    const old = uid();
    await at(-6, () => must(SQL.line, lineArgs({ id: old, party: P.ahmad, section: 'chicks', on: day(-6), qty: 100, unit: 'chick' })));
    const late = await at(3, () => run(SQL.price, [uid(), old, 1, 700, null]));
    t.same([late.line?.on_date, late.line?.line?.on_date, late.line?.line?.priced_on], [day(3), day(-6), day(3)], 'التسعير: باقٍ عمره تسعة أيّام يُقيَّد بيوم التسعير وسطره بيومه');
    // التسعير يُرجع بقيده إلى اليوم الحاضر: يُلغى في الفحص الأخير (قيد بعد اليوم لا يدخل الرصيد).
    await at(3, () => must(SQL.voidLine, [uid(), old, 'سعر خاطئ']));
    const pend2 = uid();
    await must(SQL.line, lineArgs({ id: pend2, party: P.ahmad, section: 'chicks', on: day(-1), qty: 50, unit: 'chick' }));
    await must(SQL.voidLine, [uid(), pend2, 'لم يُبع']);
    t.eq((await run(SQL.price, [uid(), pend2, 2, 800, null])).code, 'line_void', 'التسعير: باقٍ ملغى line_void');
  });

  // ── بيض التفقيس بالدولار وبيض المائدة: القاعات تملأ التسويق ────────────────────────────────────────────────────
  await section('hatching_eggs_usd', async () => {
    const before = await line({ party: P.usdHatch, section: 'hatching_eggs', on: day(-6), qty: 1800, unit: 'egg', price: 0.1, currency: 'USD' });
    t.same([before.status, before.currency, before.line?.debit, before.line?.kind, before.line?.rate, before.line?.line?.halls, before.balance],
      ['saved', 'USD', '180.00', 'line', null, [], '180.00'], 'التفقيس: قبل تسكين البيّاض بلا قاعات: 1,800 × 0.1 = 180.00 دولار بلا سعر صرف');
    const base = { party: P.usdHatch, section: 'hatching_eggs', on: day(-2), qty: 3600, unit: 'egg', price: 0.12, rate: 1310, currency: 'USD' };
    const req = await line(base);
    same(req, { code: 'halls_required', hint: 'اختر القاعة التي خرج منها البيض، وكراتين كلّ قاعة.' }, 'التفقيس: بعد التسكين القاعات مطلوبة');
    const rejects = {
      sum: [{ ...base, halls: [{ flock: F.f1, eggs: 3000 }] }, 'halls_sum'],
      twice: [{ ...base, halls: [{ flock: F.f1, eggs: 1800 }, { flock: F.f1, eggs: 1800 }] }, 'hall_twice'],
      invalid: [{ ...base, halls: { flock: F.f1 } }, 'halls_invalid'],
      flockText: [{ ...base, halls: [{ flock: 'قاعة', eggs: 3600 }] }, 'halls_invalid'],
      eggsZero: [{ ...base, halls: [{ flock: F.f1, eggs: 0 }] }, 'hall_eggs_invalid'],
      eggsHalf: [{ ...base, halls: [{ flock: F.f1, eggs: 1.5 }] }, 'hall_eggs_invalid'],
      broiler: [{ ...base, halls: [{ flock: F.meat, eggs: 3600 }] }, 'eggs_on_broiler'],
      missing: [{ ...base, halls: [{ flock: uid(), eggs: 3600 }] }, 'flock_not_found'],
      beforePlacement: [{ ...base, on: day(-6), halls: [{ flock: F.f1, eggs: 3600 }] }, 'before_placement'],
      rateZero: [{ ...base, rate: 0, halls: [{ flock: F.f1, eggs: 3600 }] }, 'bad_rate'],
      ratePlaces: [{ ...base, rate: 1310.123, halls: [{ flock: F.f1, eggs: 3600 }] }, 'bad_rate'],
      price: [{ ...base, price: 0.00001, halls: [{ flock: F.f1, eggs: 3600 }] }, 'bad_price'],
      direction: [{ ...base, direction: -1, halls: [{ flock: F.f1, eggs: 3600 }] }, 'direction_not_allowed'],
    };
    const got = {};
    for (const [name, [a]] of Object.entries(rejects)) got[name] = (await line(a)).code ?? 'ok';
    t.same(got, Object.fromEntries(Object.entries(rejects).map(([name, [, c]]) => [name, c])), 'التفقيس: كلّ رفض للقاعات وسعر الصرف برمزه');
    t.eq(await eggsOut(F.f1, day(-2)), null, 'التفقيس: لا تسويق من الرفض');
    L.h1 = uid();
    const ref = uid();
    const saved = await line({ ...base, id: L.h1, ref, halls: [{ flock: F.f1, eggs: 3600 }] });
    same([saved.status, saved.line?.debit, saved.line?.rate, saved.line?.converted, saved.line?.line?.converted, saved.line?.line?.halls, saved.balance],
      ['saved', '432.00', '1310', '565920', '565920', [{ flock_id: F.f1, hall_id: H.h1, hall_name: 'قاعة 1', eggs: 3600 }], '612.00'],
      'التفقيس: 3,600 × 0.12 = 432.00 دولار بسعر 1,310 (= 565,920 دينار) من «قاعة 1»');
    same(await eggsOut(F.f1, day(-2)), { eggs: 3600, account_eggs: 3600, version: 1 }, 'التفقيس: تسويق «قاعة 1» يومها 3,600 كلّه من الحسابات');
    same(await line({ ...base, id: L.h1, ref, halls: [{ flock: F.f1, eggs: 3600 }] }), saved, 'التفقيس: الإعادة بالمرجع = الجواب نفسه، والتسويق لا يتضاعف');
    same(await eggsOut(F.f1, day(-2)), { eggs: 3600, account_eggs: 3600, version: 1 }, 'التفقيس: التسويق بعد الإعادة كما هو');
    samples.record_line_usd = saved;
    // الباقي بالدولار من «قاعة 2» يحفظ سعر صرفه، ثمّ يُسعَّر.
    L.h2 = uid();
    const pend = await line({ id: L.h2, party: P.usdHatch, section: 'hatching_eggs', on: day(-1), qty: 720, unit: 'egg', rate: 1305, halls: [{ flock: F.f2, eggs: 720 }], currency: 'USD' });
    t.same([pend.line?.source, pend.line?.line?.rate, pend.line?.line?.amount, pend.balance], ['line', '1305', null, '612.00'], 'التفقيس: باقٍ بالدولار بسعر صرفه بلا مبلغ');
    same(await eggsOut(F.f2, day(-1)), { eggs: 720, account_eggs: 720, version: 1 }, 'التفقيس: الباقي يملأ التسويق كذلك');
    t.eq((await run(SQL.price, [uid(), L.h2, 1, 0.12345, null])).code, 'bad_price', 'التفقيس: سعر الدولار بخمس مراتب bad_price');
    t.eq((await run(SQL.price, [uid(), L.h2, 1, 0.1, 0])).code, 'bad_rate', 'التفقيس: التسعير بسعر صرف صفر bad_rate');
    const priced = await run(SQL.price, [uid(), L.h2, 1, 0.125, 1300]);
    t.same([priced.line?.debit, priced.line?.rate, priced.line?.line?.rate, priced.balance], ['90.00', '1300', '1300', '702.00'], 'التفقيس: 720 × 0.125 = 90.00 بسعر الصرف المكتوب عند التسعير');
    same(await eggsOut(F.f2, day(-1)), { eggs: 720, account_eggs: 720, version: 1 }, 'التفقيس: التسعير لا يمسّ التسويق');
    // حساب الدينار في بيض التفقيس.
    const iqd = await line({ party: P.iqdHatch, section: 'hatching_eggs', on: day(-6), qty: 360, unit: 'egg', price: 250 });
    t.same([iqd.currency, iqd.line?.debit, iqd.line?.kind], ['IQD', '90000', 'invoice'], 'التفقيس: حساب الدينار 360 × 250 = 90,000');
    t.eq((await line({ party: P.iqdHatch, section: 'hatching_eggs', on: day(-6), qty: 360, unit: 'egg', price: 250, rate: 1300 })).code, 'rate_not_usd', 'التفقيس: سعر صرف لحساب الدينار rate_not_usd');
  });

  await section('table_eggs', async () => {
    // تسويق يدويّ على «قاعة 3» يوماً قبل، ثمّ سطر حسابات عليها: eggs = اليدويّ + الحسابات.
    await must('select public.set_flock_eggs_out($1, $2, 600, null, $3, false) as v', [F.f3, day(-1), uid()]);
    L.t1 = uid();
    const saved = await line({ id: L.t1, party: P.tableEgg, section: 'table_eggs', on: day(-2), qty: 7200, unit: 'egg', price: 36000,
      halls: [{ flock: F.f2, eggs: 3600 }, { flock: F.f1, eggs: 3600 }] });
    t.same([saved.currency, saved.line?.debit, saved.line?.line?.price_unit, saved.line?.line?.price, saved.line?.line?.halls?.map((h) => h.hall_name)],
      ['IQD', '720000', 'carton', '36000', ['قاعة 1', 'قاعة 2']], 'المائدة: 7,200 بيضة × 36,000 للكارتون ÷ 360 = 720,000 من قاعتين بترتيبهما');
    same([await eggsOut(F.f1, day(-2)), await eggsOut(F.f2, day(-2))], [{ eggs: 7200, account_eggs: 7200, version: 2 }, { eggs: 3600, account_eggs: 3600, version: 1 }],
      'المائدة: «قاعة 1» تزيد على تسويق التفقيس (النسخة 2)، و«قاعة 2» يُنشأ تسويقها');
    L.t3 = uid();
    await must(SQL.line, lineArgs({ id: L.t3, party: P.tableEgg, section: 'table_eggs', on: day(-1), qty: 1440, unit: 'egg', price: 36000, halls: [{ flock: F.f3, eggs: 1440 }] }));
    same(await eggsOut(F.f3, day(-1)), { eggs: 2040, account_eggs: 1440, version: 2 }, 'المائدة: «قاعة 3» = 600 يدويّاً + 1,440 من الحسابات');
    t.eq((await line({ party: P.tableEgg, section: 'table_eggs', on: day(-1), qty: 360, unit: 'egg', price: 36000, rate: 1300, halls: [{ flock: F.f3, eggs: 360 }] })).code, 'rate_not_usd',
      'المائدة: بالدينار وحده (سعر الصرف rate_not_usd)');
    t.eq((await run(SQL.open, [uid(), P.tableEgg, 'table_eggs', 'USD'])).code, 'currency_not_allowed', 'المائدة: لا حساب دولار');
    const over = await line({ party: P.tableEgg, section: 'table_eggs', on: day(-1), qty: 10000000, unit: 'egg', price: 1, halls: [{ flock: F.f3, eggs: 10000000 }] });
    t.same([over.code, /2,040/u.test(over.hint ?? '')], ['eggs_out_over', true], 'المائدة: تسويق اليوم يتجاوز عشرة ملايين eggs_out_over');
    t.eq((await line({ party: P.tableEgg, section: 'table_eggs', on: day(-1), qty: 360, unit: 'egg', price: 36000, halls: [{ flock: F.f3, eggs: 360 }] }, guest)).code, 'forbidden',
      'المائدة: من ليس عضواً forbidden');

    // المحفّز: تسويق الحسابات لا يُكتب باليد، والجزء اليدويّ لا يتغيّر مع account_eggs.
    const byHand = await run('select public.set_flock_eggs_out($1, $2, 5000, 2, $3, false) as v', [F.f3, day(-1), uid()]);
    same(byHand, { code: 'eggs_out_by_accounts', hint: 'تسويق يوم 07/12/2026 في «قاعة 3» يأتي من «الحسابات» (1,440 بيضة من سطور البيع)، فلا يُكتب باليد. صحّحه من الحساب الذي باع.' },
      'المحفّز: set_flock_eggs_out على يوم فيه تسويق من الحسابات eggs_out_by_accounts');
    t.eq((await run('select public.add_flock_eggs_out($1, $2, 100, $3, false) as v', [F.f1, day(-2), uid()])).code, 'eggs_out_by_accounts', 'المحفّز: add_flock_eggs_out كذلك');
    t.eq((await run('select public.add_flock_eggs_out($1, $2, 100, $3, false) as v', [F.f1, day(-1), uid()])).status, 'saved', 'المحفّز: يوم بلا تسويق من الحسابات يُكتب باليد كما كان');
    const mismatch = await db.asOwner(async (q) => {
      try {
        await q('update public.flock_day_eggs_out set account_eggs = account_eggs + 1 where flock_id = $1 and on_date = $2', [F.f3, day(-1)]);
        return 'ok';
      } catch (error) {
        return error.message;
      }
    });
    t.eq(mismatch, 'eggs_out_mismatch', 'المحفّز: account_eggs يتغيّر وحده eggs_out_mismatch');
  });

  // ── مواد العلف: «له» و«لنا»، و«يدخل المخزن» بالكيلو والأكياس ────────────────────────────────────────────────────────
  await section('feed', async () => {
    const bill = await line({ party: P.feedSup, section: 'feed', direction: -1, on: day(-4), qty: 1000, unit: 'kg', price: 450, item: I.wheat });
    t.same([bill.line?.credit, bill.line?.kind, bill.balance, bill.line?.line?.item?.name, bill.line?.line?.direction], ['450000', 'bill', '-450000', 'حنطة', -1],
      'العلف: «له» 1,000 كغم حنطة × 450 = 450,000 بقيد bill');
    L.f1 = bill.line?.line?.id;
    const base = { party: P.feedSup, section: 'feed', direction: -1, on: day(-3), qty: 2000, unit: 'kg', price: 500, item: I.wheat, store: true, receipt: uid(), receiptLine: uid() };
    // لا مخزن يستلم (المخزنان مؤرشفان داخل معاملة ترجع)، ثمّ أكثر من مخزن، ثمّ مخزن مؤرشف.
    const noStore = await mutant(db, U.owner, [], async ({ oq, attempt }) => {
      await oq('update public.warehouses set archived_at = now() where id = $1', [W.raw]);
      return attempt(U.owner, async (q) => (await q(SQL.line, lineArgs(base))).rows[0].v);
    });
    t.eq(noStore.code, 'no_receiving_store', 'العلف: لا مخزن مواد أوّلية فعّال no_receiving_store');
    const raw2 = await one(U.owner, "insert into public.warehouses (division_id, site_id, name, kind) values ($1, (select site_id from public.warehouses where id = $2), 'مخزن المواد 2', 'raw') returning id", [D.feed_mill, W.raw]);
    const two = await line(base);
    t.same([two.code, /مخزن المواد 2/u.test(two.hint ?? '')], ['store_required', true], 'العلف: مخزنان يستلمان الحنطة store_required يسمّيهما');
    await one(U.owner, 'update public.warehouses set archived_at = now() where id = $1 returning id', [raw2]);
    t.eq((await line({ ...base, wh: raw2 })).code, 'warehouse_archived', 'العلف: مخزن مؤرشف warehouse_archived');
    const rejects = {
      priceNull: [{ ...base, price: null }, 'price_required'],
      billNoPrice: [{ party: P.feedSup, section: 'feed', direction: -1, on: day(-3), qty: 10, unit: 'kg', item: I.wheat }, 'price_required'],
      itemNull: [{ ...base, item: null }, 'item_required'],
      itemMissing: [{ ...base, item: uid() }, 'item_not_found'],
      itemArchived: [{ ...base, item: I.bran }, 'item_archived'],
      itemKind: [{ ...base, item: I.fuel }, 'wrong_item_kind'],
      unitL: [{ ...base, item: I.oil }, 'store_unit_kg'],
      unit: [{ ...base, unit: 'egg' }, 'qty_unit_invalid'],
      bagsWhole: [{ ...base, unit: 'bag', qty: 1.5 }, 'qty_not_whole'],
      bagsOver: [{ ...base, unit: 'bag', qty: 1000001 }, 'qty_over'],
      kgOver: [{ ...base, qty: 100000001 }, 'qty_over'],
      bagSplit: [{ ...base, unit: 'bag', qty: 40, price: 25000.01 }, 'bag_price_split'],
      saleStore: [{ ...base, direction: 1 }, 'store_not_allowed'],
      idReceipt: [{ ...base, receipt: null }, 'id_required'],
      idLine: [{ ...base, receiptLine: null }, 'id_required'],
      whMissing: [{ ...base, wh: uid() }, 'warehouse_not_found'],
      whOther: [{ ...base, wh: W.medicine }, 'store_other_section'],
      halls: [{ ...base, halls: [{ flock: F.f1, eggs: 1 }] }, 'halls_not_allowed'],
      amount: [{ ...base, amount: 1000 }, 'amount_computed'],
    };
    const got = {};
    for (const [name, [a]] of Object.entries(rejects)) got[name] = (await line(a)).code ?? 'ok';
    t.same(got, Object.fromEntries(Object.entries(rejects).map(([name, [, c]]) => [name, c])), 'العلف: كلّ رفض برمزه');
    const unitHint = await line(rejects.unitL[0]);
    t.eq(unitHint.hint, '«زيت» تُستلم بوحدة غير الكيلو؛ سجّل شراءها من ملفّ المادّة.', 'العلف: تلميح store_unit_kg');
    t.eq((await db.admin('select count(*)::int as n from public.receipts where org_id = $1', [org])).rows[0].n, 0, 'العلف: لا استلام من الرفض');

    // «يدخل المخزن» بالكيلو: استلام حقيقيّ في «مخزن المواد الأوّلية» وقيد purchase بمبلغ السطر.
    L.s1 = uid();
    const ref = uid();
    const stored = await line({ ...base, id: L.s1, ref });
    t.same([stored.status, stored.line?.credit, stored.line?.kind, stored.line?.doc_kind, stored.line?.doc_id, stored.line?.line?.store, stored.line?.line?.receipt?.warehouse_name,
      stored.line?.line?.receipt?.stock_value, stored.line?.line?.receipt?.status, stored.balance],
      ['saved', '1000000', 'purchase', 'receipt', base.receipt, true, 'مخزن المواد الأوّلية', '1000000', 'posted', '-1450000'],
      'العلف: 2,000 كغم × 500 يدخل المخزن: قيد purchase من الاستلام بقيمة 1,000,000');
    samples.record_line_store = stored;
    same(await line({ ...base, id: L.s1, ref }), stored, 'العلف: الإعادة بالمرجع = الجواب نفسه (لا استلام ثانٍ)');
    t.eq((await line({ ...base, ref: uid() })).code, 'id_reused', 'العلف: معرّف الاستلام نفسه بسطر آخر id_reused');
    const lot = (await db.admin("select trim_scale(qty_in)::text as qty, trim_scale(value_in)::text as value from public.stock_lots where source_kind = 'receipt' and source_id = $1", [base.receipt])).rows;
    same(lot, [{ qty: '2000', value: '1000000' }], 'العلف: دفعة 2,000 كغم بقيمة 1,000,000 في المخزن');
    // بالأكياس: 40 كيساً × 25,000 = 2,000 كغم بـ500 للكيلو في «رصيد العلف» (المخلوط علف).
    const bags = { party: P.feedSup, section: 'feed', direction: -1, on: day(-2), qty: 40, unit: 'bag', price: 25000, item: I.mix, store: true, receipt: uid(), receiptLine: uid() };
    L.s2 = uid();
    const bagged = await line({ ...bags, id: L.s2 });
    t.same([bagged.line?.credit, bagged.line?.line?.qty, bagged.line?.line?.qty_unit, bagged.line?.line?.price_unit, bagged.line?.line?.receipt?.warehouse_name],
      ['1000000', 40, 'bag', 'bag', 'رصيد العلف'], 'العلف: 40 كيساً × 25,000 = 1,000,000 في «رصيد العلف»');
    const bagLot = (await db.admin("select trim_scale(qty_in)::text as qty, trim_scale(value_in)::text as value from public.stock_lots where source_kind = 'receipt' and source_id = $1", [bags.receipt])).rows;
    same(bagLot, [{ qty: '2000', value: '1000000' }], 'العلف: الأكياس دفعة 2,000 كغم (40 × 50)');
    // «لنا» في العلف بلا سعر: باقٍ بالكيلو.
    L.f2 = uid();
    const sale = await line({ id: L.f2, party: P.feedSup, section: 'feed', direction: 1, on: day(-1), qty: 100.5, unit: 'kg', item: I.corn });
    t.same([sale.line?.source, sale.line?.line?.qty, sale.line?.line?.item?.name], ['line', '100.5', 'ذرة'], 'العلف: «لنا» بلا سعر باقٍ بـ100.5 كغم');
    // المحفّز: استلام سطر حيّ لا يُلغى إلّا من سطره.
    same(await run('select public.void_receipt($1, $2, $3) as v', [base.receipt, 'خطأ', uid()]),
      { code: 'receipt_from_account', hint: 'هذا الشراء سُجّل من حساب «مورّد الحنطة» في «مواد العلف»؛ ألغِه من سطره هناك.' }, 'المحفّز: void_receipt مباشرة receipt_from_account');
    await zeros('بعد شراء العلف');
  });

  // ── الأدوية: مبلغ، و«يدخل المخزن» بالدينار والدولار ─────────────────────────────────────────────────────────────
  await section('medicine', async () => {
    const sale = await line({ party: P.medIqd, section: 'medicine', on: day(-1), amount: 150000 });
    const bill = await line({ party: P.medIqd, section: 'medicine', direction: -1, on: day(-1), amount: 50000, note: 'فاتورة 17' });
    t.same([sale.line?.debit, sale.line?.kind, bill.line?.credit, bill.line?.kind, bill.balance], ['150000', 'invoice', '50000', 'bill', '100000'], 'الأدوية: مبلغ «لنا» 150,000 و«له» 50,000');
    const base = { party: P.medIqd, section: 'medicine', direction: -1, on: day(-1), amount: 1000 };
    const rejects = {
      qty: [{ ...base, qty: 1, unit: 'base' }, 'medicine_amount_only'],
      price: [{ ...base, price: 10 }, 'medicine_amount_only'],
      item: [{ ...base, item: I.amoxi }, 'medicine_amount_only'],
      amountNull: [{ ...base, amount: null }, 'amount_required'],
      amountZero: [{ ...base, amount: 0 }, 'amount_not_positive'],
      amountNeg: [{ ...base, amount: -5 }, 'amount_not_positive'],
      amountFrac: [{ ...base, amount: 10.5 }, 'amount_not_whole_dinar'],
      amountOver: [{ ...base, amount: 100000000001 }, 'amount_over'],
      storeKind: [{ ...base, amount: null, store: true, qty: 1, unit: 'base', price: 10, item: I.wheat, receipt: uid(), receiptLine: uid() }, 'wrong_item_kind'],
      storeExpiry: [{ ...base, amount: null, store: true, qty: 1, unit: 'base', price: 10, item: I.vaccine, receipt: uid(), receiptLine: uid() }, 'store_expiry_tracked'],
      storePieces: [{ ...base, amount: null, store: true, qty: 2.5, unit: 'base', price: 10, item: I.amoxi, receipt: uid(), receiptLine: uid() }, 'pieces_not_whole'],
      storeUnit: [{ ...base, amount: null, store: true, qty: 2, unit: 'kg', price: 10, item: I.amoxi, receipt: uid(), receiptLine: uid() }, 'qty_unit_invalid'],
      storeWh: [{ ...base, amount: null, store: true, qty: 2, unit: 'base', price: 10, item: I.amoxi, receipt: uid(), receiptLine: uid(), wh: W.raw }, 'store_other_section'],
    };
    const got = {};
    for (const [name, [a]] of Object.entries(rejects)) got[name] = (await line(a)).code ?? 'ok';
    t.same(got, Object.fromEntries(Object.entries(rejects).map(([name, [, c]]) => [name, c])), 'الأدوية: كلّ رفض برمزه');
    // الدولار: مبلغ بسعر صرف، ثمّ «يدخل المخزن» بكلفته بالدينار بلا قيد مورّد بالدينار.
    const usd = await line({ party: P.medUsd, section: 'medicine', direction: -1, on: day(-3), amount: 250.5, rate: 1305, currency: 'USD' });
    t.same([usd.currency, usd.line?.credit, usd.line?.kind, usd.line?.converted, usd.balance], ['USD', '250.50', 'line', '-326903', '-250.50'],
      'الأدوية: 250.50 دولار «له» بسعر 1,305 (= −326,903 دينار نصفاً بعيداً عن الصفر)');
    const usdBase = { party: P.medUsd, section: 'medicine', on: day(-2), currency: 'USD' };
    const usdRejects = {
      cents: [{ ...usdBase, amount: 10.005 }, 'amount_not_cents'],
      over: [{ ...usdBase, amount: 100000000.01 }, 'amount_over'],
      zero: [{ ...usdBase, amount: 0 }, 'amount_not_positive'],
      rateRequired: [{ ...usdBase, direction: -1, store: true, qty: 10, unit: 'base', price: 12.5, item: I.amoxi, receipt: uid(), receiptLine: uid() }, 'rate_required'],
    };
    const gotUsd = {};
    for (const [name, [a]] of Object.entries(usdRejects)) gotUsd[name] = (await line(a)).code ?? 'ok';
    t.same(gotUsd, Object.fromEntries(Object.entries(usdRejects).map(([name, [, c]]) => [name, c])), 'الأدوية بالدولار: كلّ رفض برمزه');
    L.m1 = uid();
    const store = { ...usdBase, id: L.m1, direction: -1, store: true, qty: 10, unit: 'base', price: 12.5, rate: 1310, item: I.amoxi, receipt: uid(), receiptLine: uid() };
    const stored = await line(store);
    t.same([stored.line?.credit, stored.line?.kind, stored.line?.converted, stored.line?.line?.receipt?.warehouse_name, stored.line?.line?.receipt?.stock_value, stored.balance],
      ['125.00', 'line', '-163750', 'مخزن الأدوية', '163750', '-375.50'], 'الأدوية: 10 قطع × 12.5 دولار بسعر 1,310 تدخل المخزن بـ16,375 للقطعة (163,750 دينار)');
    t.eq((await db.admin("select count(*)::int as n from public.party_entries where doc_kind = 'receipt' and doc_id = $1", [store.receipt])).rows[0].n, 0,
      'الأدوية: استلام الدولار بلا قيد مورّد بالدينار');
    const price = (await db.admin('select trim_scale(unit_price)::text as v from public.purchase_prices where line_id = $1', [store.receiptLine])).rows[0]?.v;
    t.eq(price, '16375', 'الأدوية: سعر الوحدة على الاستلام بالدينار');
    // كلفة المخزن بالدولار بتقريب واحد (UI-P: مرآة الشاشة stockValue = record_purchase): 2.125 لتراً × 0.1455 دولار بسعر 1,305 = 189.88 دينار
    // للتر، والكلفة 2.125 × 189.88 = 403.495 ← 403 دينار؛ والتقريبان (إلى الفلس ثمّ الدينار) يعطيان 404. والكمية الصحيحة لا تفرّق بين الطريقين،
    // فالعيّنة بمادّة سائلة داخل معاملة ترجع (أموكسي بالقطعة يرفض 2.125).
    const parity = await mutant(db, U.owner, [], async ({ oq, attempt }) => {
      const got = await attempt(U.owner, async (q) => {
        const syrup = (await q("insert into public.items (name, kind, base_unit) values ('شراب فيتامين', 'medicine', 'L') returning id")).rows[0].id;
        const a = { ...usdBase, direction: -1, store: true, qty: 2.125, unit: 'base', price: 0.1455, rate: 1305, item: syrup, receipt: uid(), receiptLine: uid() };
        const v = (await q(SQL.line, lineArgs(a))).rows[0].v;
        const raw = (await q(SQL.sheet, [P.medUsd, 'medicine', null])).rows[0].v;
        return { v, raw, receipt: a.receipt, receiptLine: a.receiptLine };
      });
      if (!got.ok) return got;
      const lot = (await oq("select trim_scale(value_in)::text as value from public.stock_lots where source_kind = 'receipt' and source_id = $1", [got.value.receipt])).rows;
      const unitPrice = (await oq('select trim_scale(unit_price)::text as v from public.purchase_prices where line_id = $1', [got.value.receiptLine])).rows[0]?.v;
      const bad = (await oq('select check_name, violations::int as v from public.verify_account_sections() where violations > 0')).rows;
      return { ...got, lot, unitPrice, bad };
    });
    const pv = parity.value?.v;
    t.same([parity.ok, pv?.line?.credit, pv?.line?.converted, pv?.line?.line?.receipt?.stock_value, parity.unitPrice, parity.lot, parity.bad],
      [true, '0.31', '-405', '403', '189.88', [{ value: '403' }], []],
      'الأدوية بالدولار: 2.125 لتراً × 0.1455 بسعر 1,305 تدخل المخزن بـ403 دينار (189.88 للتر، تقريب واحد) و«له» 0.31 دولار (= 405 دينار)');
    const paritySheet = parity.ok ? UI.parseAccountSheet(parity.value.raw) : null;
    const parityRow = paritySheet?.rows.find((r) => r.line?.receipt?.id === parity.value.receipt) ?? null;
    const unitFils = UI.stockUnitPrice(1455n, 'base', 'USD', 130500n);
    t.same([unitFils.ok && unitFils.fils, parityRow?.line?.receipt?.stockValue, UI.stockValue(2125n, 'base', 18988n),
      UI.roundHalfAway(UI.roundHalfAway(UI.stockQty(2125n, 'base') * 18988n, 1000n), 100n) * 100n, paritySheet ? sheetProblems(UI, paritySheet) : null],
      [18988n, 40300n, 40300n, 40400n, []],
      'الأدوية بالدولار: مرآة الشاشة stockValue = قيمة الخادم 403 دينار فلساً بفلس، والتقريبان كانا يقولان 404');
    // IQD «يدخل المخزن» للأدوية.
    const iqdStore = await line({ party: P.medIqd, section: 'medicine', direction: -1, on: day(-1), store: true, qty: 4, unit: 'base', price: 2500, item: I.amoxi, receipt: uid(), receiptLine: uid() });
    t.same([iqdStore.line?.credit, iqdStore.line?.kind, iqdStore.balance], ['10000', 'purchase', '90000'], 'الأدوية: 4 قطع × 2,500 تدخل المخزن بقيد purchase');
    await zeros('بعد الأدوية');
  });

  // ── قبض ودفع ورصيد سابق بالدولار ────────────────────────────────────────────────────────────────────────────────
  const FX = {};
  await section('fx', async () => {
    const id1 = uid();
    const ref = uid();
    const paid = await run(SQL.pay, [ref, id1, P.usdHatch, 'hatching_eggs', -1, 200, day(-1), 1310]);
    same(paid, { status: 'saved', entry: { id: id1, doc_no: 'UR-2026-0001', kind: 'payment', amount: '-200.00', on_date: day(-1), rate: '1310' },
      box: { id: paid.box?.id, name: 'صندوق الدولار', balance: '200.00' }, balance: '502.00' }, 'الدولار: قبض 200 من «شركة التفقيس» برقم UR-2026-0001 في «صندوق الدولار»');
    samples.fx_payment = paid;
    FX.box = paid.box?.id;
    FX.receipt = id1;
    same(await run(SQL.pay, [ref, id1, P.usdHatch, 'hatching_eggs', -1, 200, day(-1), 1310]), paid, 'الدولار: الإعادة بالمرجع = الجواب نفسه');
    t.eq(code(await call(db, U.owner, SQL.pay, [ref, id1, P.usdHatch, 'hatching_eggs', -1, 201, day(-1), 1310])), 'ref_reused', 'الدولار: المرجع بوسائط أخرى ref_reused');
    t.eq((await run(SQL.pay, [uid(), id1, P.usdHatch, 'hatching_eggs', -1, 200, day(-1), 1310])).code, 'id_reused', 'الدولار: معرّف القيد نفسه بمرجع آخر id_reused');
    FX.payout = uid();
    const out = await run(SQL.pay, [uid(), FX.payout, P.medUsd, 'medicine', 1, 100, TODAY, null]);
    t.same([out.entry?.doc_no, out.entry?.kind, out.entry?.amount, out.box?.balance, out.balance], ['UP-2026-0001', 'payout', '100.00', '100.00', '-275.50'], 'الدولار: دفع 100 لـ«شركة الأدوية» UP-2026-0001');
    const base = [P.usdHatch, 'hatching_eggs', -1, 10, day(-1), null];
    const rejects = {
      notUsd: [[P.iqdHatch, 'hatching_eggs', -1, 10, day(-1), null], 'account_not_usd'],
      unregistered: [[P.ahmad, 'chicks', -1, 10, day(-1), null], 'account_not_usd'],
      direction: [[P.usdHatch, 'hatching_eggs', 0, 10, day(-1), null], 'direction_required'],
      cents: [[P.usdHatch, 'hatching_eggs', -1, 1.234, day(-1), null], 'amount_not_cents'],
      negative: [[P.usdHatch, 'hatching_eggs', -1, -5, day(-1), null], 'amount_not_positive'],
      over: [[P.usdHatch, 'hatching_eggs', -1, 100000001, day(-1), null], 'amount_over'],
      rate: [[P.usdHatch, 'hatching_eggs', -1, 10, day(-1), -1], 'bad_rate'],
      old: [[P.usdHatch, 'hatching_eggs', -1, 10, day(-9), null], 'date_too_old'],
      walkIn: [[null, 'hatching_eggs', -1, 10, day(-1), null], 'party_required'],
    };
    const got = {};
    for (const [name, [a]] of Object.entries(rejects)) got[name] = (await run(SQL.pay, [uid(), uid(), ...a])).code ?? 'ok';
    t.same(got, Object.fromEntries(Object.entries(rejects).map(([name, [, c]]) => [name, c])), 'الدولار: كلّ رفض للقبض والدفع برمزه');
    t.eq((await run(SQL.pay, [uid(), uid(), ...base], guest)).code, 'forbidden', 'الدولار: من ليس عضواً forbidden');
    // الرصيد السابق: بلا حدّ الأيّام السبعة، وواحد حيّ.
    FX.opening = uid();
    const oref = uid();
    const opened = await run(SQL.opening, [oref, FX.opening, P.usdHatch, 'hatching_eggs', 1000, day(-30)]);
    t.same([opened.status, opened.entry?.kind, opened.entry?.amount, opened.entry?.doc_no, opened.balance], ['saved', 'opening', '1000.00', null, '1502.00'], 'الدولار: رصيد سابق 1,000 قبل شهر');
    samples.fx_opening = opened;
    same(await run(SQL.opening, [oref, FX.opening, P.usdHatch, 'hatching_eggs', 1000, day(-30)]), opened, 'الدولار: إعادة الرصيد السابق بالمرجع = الجواب نفسه');
    t.eq((await run(SQL.opening, [oref, FX.opening, P.usdHatch, 'hatching_eggs', 1001, day(-30)])).code, 'ref_reused', 'الدولار: مرجع الرصيد السابق بوسائط أخرى ref_reused');
    const openRejects = {
      again: [[P.usdHatch, 'hatching_eggs', 5, day(-20)], 'opening_exists'],
      zero: [[P.medUsd, 'medicine', 0, day(-20)], 'amount_zero'],
      cents: [[P.medUsd, 'medicine', 1.001, day(-20)], 'amount_not_cents'],
      over: [[P.medUsd, 'medicine', -100000000.5, day(-20)], 'amount_over'],
      notUsd: [[P.iqdHatch, 'hatching_eggs', 5, day(-20)], 'account_not_usd'],
      future: [[P.medUsd, 'medicine', 5, day(2)], 'date_in_future'],
      dateNull: [[P.medUsd, 'medicine', 5, null], 'date_required'],
    };
    const gotOpen = {};
    for (const [name, [a]] of Object.entries(openRejects)) gotOpen[name] = (await run(SQL.opening, [uid(), uid(), ...a])).code ?? 'ok';
    t.same(gotOpen, Object.fromEntries(Object.entries(openRejects).map(([name, [, c]]) => [name, c])), 'الدولار: كلّ رفض للرصيد السابق برمزه');
    // الإلغاء: القبض بعكسه وحركة صندوقه؛ والرصيد السابق بعكسه ثمّ يُكتب من جديد.
    const tmp = uid();
    await must(SQL.pay, [uid(), tmp, P.usdHatch, 'hatching_eggs', -1, 30, TODAY, null]);
    const vref = uid();
    const voided = await run(SQL.voidFx, [vref, tmp, 'قبض مكرّر']);
    t.same([voided.status, voided.entry?.id, voided.reversal?.amount, voided.reversal?.doc_no, voided.box?.balance, voided.balance], ['void', tmp, '30.00', 'UR-2026-0002', '100.00', '1502.00'],
      'الدولار: إلغاء قبض 30 بعكسه برقمه، والصندوق يعود 100.00');
    samples.void_fx = voided;
    same(await run(SQL.voidFx, [vref, tmp, 'قبض مكرّر']), voided, 'الدولار: الإعادة بالمرجع = الجواب نفسه');
    t.eq((await run(SQL.voidFx, [vref, tmp, 'سبب آخر'])).code, 'ref_reused', 'الدولار: مرجع الإلغاء بوسائط أخرى ref_reused');
    const voidRejects = {
      again: [[tmp, 'مكرّر'], 'already_reversed'],
      reversal: [[voided.reversal?.id, 'مكرّر'], 'not_voidable_here'],
      line: [[(await db.admin("select id from public.fx_entries where doc_kind = 'account_line' and doc_id = $1", [L.h1])).rows[0].id, 'خطأ'], 'not_voidable_here'],
      missing: [[uid(), 'خطأ'], 'entry_not_found'],
      reason: [[FX.payout, '  '], 'reason_required'],
    };
    const gotVoid = {};
    for (const [name, [a]] of Object.entries(voidRejects)) gotVoid[name] = (await run(SQL.voidFx, [uid(), ...a])).code ?? 'ok';
    t.same(gotVoid, Object.fromEntries(Object.entries(voidRejects).map(([name, [, c]]) => [name, c])), 'الدولار: كلّ رفض للإلغاء برمزه');
    const voidOpening = await run(SQL.voidFx, [uid(), FX.opening, 'رصيد خاطئ']);
    t.same([voidOpening.box, voidOpening.reversal?.amount, voidOpening.balance], [null, '-1000.00', '502.00'], 'الدولار: إلغاء الرصيد السابق بلا صندوق');
    FX.opening2 = uid();
    t.eq((await run(SQL.opening, [uid(), FX.opening2, P.usdHatch, 'hatching_eggs', 900, day(-30)])).balance, '1402.00', 'الدولار: رصيد سابق جديد بعد إلغاء الأوّل');
    // المحفّزات: لا قيد دينار على حساب دولار، ولا قيد دولار على حساب دينار.
    same(await run('select public.record_party_payment($1, $2, $3, 1000, $4, $5, $6) as v', [uid(), P.usdHatch, BK.hatching_eggs, box, day(-1), uid()]),
      { code: 'account_in_usd', hint: 'حساب «شركة التفقيس» في «دفتر بيض التفقيس» بالدولار، فلا يُكتب عليه قيد بالدينار: القبض والصرف له من ورقته في «الحسابات»، وشراءٌ بالدولار دخل المخزن يُصحَّح بإلغاء سطره ثمّ كتابته من جديد.' },
      'المحفّز: قبض بالدينار على حساب دولار account_in_usd');
    t.eq((await run('select public.record_opening_balance($1, $2, $3, 1000, $4, $5) as v', [uid(), P.medUsd, BK.medicine, day(-20), uid()])).code, 'account_in_usd',
      'المحفّز: رصيد سابق بالدينار على حساب دولار account_in_usd');
    const direct = await db.asOwner(async (q) => {
      try {
        await q("insert into public.fx_entries (org_id, party_id, book_id, kind, amount, on_date) values ($1, $2, $3, 'opening', 5, $4)", [org, P.iqdHatch, BK.hatching_eggs, day(-1)]);
        return 'ok';
      } catch (error) {
        return error.message;
      }
    });
    t.eq(direct, 'account_not_usd', 'المحفّز: قيد دولار على حساب دينار account_not_usd');
    await zeros('بعد الدولار');
  });

  // ── النقل بين حسابين ────────────────────────────────────────────────────────────────────────────────────────────
  await section('transfers', async () => {
    const tid = uid();
    const ref = uid();
    const saved = await run(SQL.transfer, [ref, tid, P.ahmad, 'chicks', P.tableEgg, 'table_eggs', 100000, day(-1), 'تسوية بين الحسابين', 'IQD']);
    same(saved, { status: 'saved', transfer: { id: tid, doc_no: 'OF-2026-0001', currency: 'IQD', amount: '100000', on_date: day(-1), note: 'تسوية بين الحسابين', status: 'live',
      from: { party_id: P.ahmad, name: 'أحمد الفرّاخ', section: 'chicks' }, to: { party_id: P.tableEgg, name: 'تاجر البيض', section: 'table_eggs' } } }, 'النقل: 100,000 من «الأفراخ» إلى «بيض المائدة» برقم OF-2026-0001');
    samples.transfer = saved;
    same(await run(SQL.transfer, [ref, tid, P.ahmad, 'chicks', P.tableEgg, 'table_eggs', 100000, day(-1), 'تسوية بين الحسابين', 'IQD']), saved, 'النقل: الإعادة بالمرجع = الجواب نفسه');
    t.eq(code(await call(db, U.owner, SQL.transfer, [ref, tid, P.ahmad, 'chicks', P.tableEgg, 'table_eggs', 100001, day(-1), null, 'IQD'])), 'ref_reused', 'النقل: المرجع بوسائط أخرى ref_reused');
    t.eq((await run(SQL.transfer, [uid(), tid, P.ahmad, 'chicks', P.tableEgg, 'table_eggs', 100000, day(-1), null, 'IQD'])).code, 'id_reused', 'النقل: معرّف النقل نفسه id_reused');
    const legs = (await db.admin("select party_id, book_id, kind, amount::text as amount, doc_no from public.party_entries where doc_kind = 'account_transfer' and doc_id = $1 order by amount", [tid])).rows;
    same(legs, [{ party_id: P.ahmad, book_id: BK.chicks, kind: 'offset', amount: '-100000', doc_no: 'OF-2026-0001' }, { party_id: P.tableEgg, book_id: BK.layer, kind: 'offset', amount: '100000', doc_no: 'OF-2026-0001' }],
      'النقل: قيدان offset بالرقم نفسه: «له» في المصدر و«لنا» في المستلم');
    const usd = await run(SQL.transfer, [uid(), uid(), P.usdHatch, 'hatching_eggs', P.medUsd, 'medicine', 50, TODAY, null, 'USD']);
    t.same([usd.transfer?.doc_no, usd.transfer?.currency, usd.transfer?.amount], ['OF-2026-0002', 'USD', '50.00'], 'النقل: بالدولار بين حسابين دولار، والرقم OF يتبع');
    FX.usdTransfer = usd.transfer?.id;
    const rejects = {
      mismatch: [[P.usdHatch, 'hatching_eggs', P.ahmad, 'chicks', 10, day(-1)], 'currency_mismatch', 'USD'],
      same: [[P.ahmad, 'chicks', P.ahmad, 'chicks', 10, day(-1)], 'same_account'],
      zero: [[P.ahmad, 'chicks', P.tableEgg, 'table_eggs', 0, day(-1)], 'amount_not_positive'],
      frac: [[P.ahmad, 'chicks', P.tableEgg, 'table_eggs', 10.5, day(-1)], 'amount_not_whole_dinar'],
      cents: [[P.usdHatch, 'hatching_eggs', P.medUsd, 'medicine', 10.001, day(-1)], 'amount_not_cents', 'USD'],
      section: [[P.ahmad, 'sixth', P.tableEgg, 'table_eggs', 10, day(-1)], 'section_unknown'],
      other: [[P.ahmad, 'chicks', otherParty, 'table_eggs', 10, day(-1)], 'party_not_found'],
      old: [[P.ahmad, 'chicks', P.tableEgg, 'table_eggs', 10, day(-8)], 'date_too_old'],
      note: [[P.ahmad, 'chicks', P.tableEgg, 'table_eggs', 10, day(-1), 'م'.repeat(501)], 'note_too_long'],
    };
    const got = {};
    for (const [name, [a, , cur = 'IQD']] of Object.entries(rejects)) got[name] = (await run(SQL.transfer, [uid(), uid(), ...a, ...(a.length === 6 ? [null] : []), cur])).code ?? 'ok';
    t.same(got, Object.fromEntries(Object.entries(rejects).map(([name, [, c]]) => [name, c])), 'النقل: كلّ رفض برمزه');
    // مراجعة الدمج: العملة التي رأتها الشاشة شرطٌ على السطر والنقل (p_currency)، فلا يصير مبلغٌ كُتب بالدينار دولاراً ولا العكس.
    const expected = {
      lineNull: code(await call(db, U.owner, SQL.line, lineArgs({ party: P.ahmad, section: 'chicks', unit: 'chick', qty: 1, price: 750, currency: null }), { commit: false })),
      lineUsdOnIqd: code(await call(db, U.owner, SQL.line, lineArgs({ party: P.ahmad, section: 'chicks', unit: 'chick', qty: 1, price: 750, currency: 'USD' }), { commit: false })),
      lineIqdOnUsd: code(await call(db, U.owner, SQL.line, lineArgs({ party: P.usdHatch, section: 'hatching_eggs', on: day(-6), unit: 'egg', qty: 360, price: 150 }), { commit: false })),
      lineOdd: code(await call(db, U.owner, SQL.line, lineArgs({ party: P.ahmad, section: 'chicks', unit: 'chick', qty: 1, price: 750, currency: 'EUR' }), { commit: false })),
      transferNull: code(await call(db, U.owner, SQL.transfer, [uid(), uid(), P.ahmad, 'chicks', P.tableEgg, 'table_eggs', 10, TODAY, null, null], { commit: false })),
      transferUsdOnIqd: code(await call(db, U.owner, SQL.transfer, [uid(), uid(), P.ahmad, 'chicks', P.tableEgg, 'table_eggs', 10, TODAY, null, 'USD'], { commit: false })),
      transferIqdOnUsd: code(await call(db, U.owner, SQL.transfer, [uid(), uid(), P.usdHatch, 'hatching_eggs', P.medUsd, 'medicine', 10, TODAY, null, 'IQD'], { commit: false })),
    };
    same(expected, { lineNull: 'currency_required', lineUsdOnIqd: 'currency_changed', lineIqdOnUsd: 'currency_changed', lineOdd: 'currency_required',
      transferNull: 'currency_required', transferUsdOnIqd: 'currency_changed', transferIqdOnUsd: 'currency_changed' },
    'العملة المتوقَّعة: بلا عملة currency_required، وعملة غير عملة الحساب currency_changed، في السطر والنقل');
    t.eq((await run(SQL.line, lineArgs({ party: P.usdHatch, section: 'hatching_eggs', on: day(-6), unit: 'egg', qty: 360, price: 150 }))).hint,
      'حساب «شركة التفقيس» في «بيض التفقيس» بالدولار، والمبلغ مكتوب بالدينار؛ لم يُسجَّل السطر. حدّث الورقة واكتبه بعملة الحساب.', 'العملة المتوقَّعة: الرفض يسمّي الحساب وعملتيه');
    // نقل بين قسمين للجهة نفسها جائز (حسابان مختلفان)، ثمّ يُلغى.
    const self = await run(SQL.transfer, [uid(), uid(), P.ahmad, 'chicks', P.ahmad, 'table_eggs', 5000, TODAY, null, 'IQD']);
    t.eq(self.transfer?.doc_no, 'OF-2026-0003', 'النقل: الجهة نفسها بين قسمين');
    const vref = uid();
    const voided = await run(SQL.voidTransfer, [vref, self.transfer?.id, 'نقل خاطئ']);
    t.same([voided.status, voided.transfer?.status], ['void', 'void'], 'النقل: يُلغى بقيدين عكسيّين');
    samples.void_transfer = voided;
    same(await run(SQL.voidTransfer, [vref, self.transfer?.id, 'نقل خاطئ']), voided, 'النقل: الإعادة بالمرجع = الجواب نفسه');
    t.eq((await run(SQL.voidTransfer, [vref, self.transfer?.id, 'سبب آخر'])).code, 'ref_reused', 'النقل: مرجع الإلغاء بوسائط أخرى ref_reused');
    t.eq((await run(SQL.voidTransfer, [uid(), self.transfer?.id, 'نقل خاطئ'])).code, 'already_void', 'النقل: مرّة ثانية already_void');
    t.eq((await run(SQL.voidTransfer, [uid(), uid(), 'نقل خاطئ'])).code, 'transfer_not_found', 'النقل: غير موجود transfer_not_found');
    t.eq((await run(SQL.voidTransfer, [uid(), tid, ''])).code, 'reason_required', 'النقل: بلا سبب reason_required');
    const reversed = (await db.admin("select count(*)::int as n, sum(amount)::text as s from public.party_entries where doc_kind = 'account_transfer' and doc_id = $1", [self.transfer?.id])).rows[0];
    t.same(reversed, { n: 4, s: '0' }, 'النقل: القيدان وعكساهما مجموعها صفر');
    const usdVoid = await run(SQL.voidTransfer, [uid(), FX.usdTransfer, 'نقل خاطئ']);
    t.eq(usdVoid.transfer?.status, 'void', 'النقل بالدولار: يُلغى بعكسيّين في دفتر الدولار');
    const fxSum = (await db.admin("select count(*)::int as n, sum(amount)::text as s from public.fx_entries where doc_kind = 'account_transfer' and doc_id = $1", [FX.usdTransfer])).rows[0];
    t.same(fxSum, { n: 4, s: '0' }, 'النقل بالدولار: أربعة قيود مجموعها صفر');
    await zeros('بعد النقل');
  });

  // ── الإلغاء: السطر بعكسه، والمخزن، والتسويق ─────────────────────────────────────────────────────────────────────
  await section('void_account_line', async () => {
    const t3Before = await eggsOut(F.f3, day(-1));
    const vref = uid();
    const voided = await run(SQL.voidLine, [vref, L.t3, 'بيع مكرّر']);
    t.same([voided.status, voided.line?.status, voided.line?.reversed, voided.line?.line?.can_void, voided.balance], ['void', 'void', true, false, '820000'],
      'الإلغاء: سطر المائدة يُلغى بعكس قيده، والرصيد يعود');
    same(await eggsOut(F.f3, day(-1)), { eggs: t3Before.eggs - 1440, account_eggs: 0, version: t3Before.version + 1 }, 'الإلغاء: تسويق «قاعة 3» ينقص 1,440 ويبقى اليدويّ 600');
    samples.void_line = voided;
    same(await run(SQL.voidLine, [vref, L.t3, 'بيع مكرّر']), voided, 'الإلغاء: الإعادة بالمرجع = الجواب نفسه، والتسويق لا ينقص مرّتين');
    t.eq((await run(SQL.voidLine, [vref, L.t3, 'سبب آخر'])).code, 'ref_reused', 'الإلغاء: المرجع بوسائط أخرى ref_reused');
    same(await eggsOut(F.f3, day(-1)), { eggs: 600, account_eggs: 0, version: t3Before.version + 1 }, 'الإلغاء: التسويق بعد الإعادة كما هو');
    t.eq((await run('select public.set_flock_eggs_out($1, $2, 650, $3, $4, false) as v', [F.f3, day(-1), t3Before.version + 1, uid()])).status, 'saved',
      'الإلغاء: بعد إلغاء سطر الحسابات يُكتب التسويق باليد من جديد');
    t.eq((await run(SQL.voidLine, [uid(), L.t3, 'بيع مكرّر'])).code, 'already_void', 'الإلغاء: مرّة ثانية already_void');
    t.eq((await run(SQL.voidLine, [uid(), uid(), 'خطأ'])).code, 'line_not_found', 'الإلغاء: سطر غير موجود');
    t.eq((await run(SQL.voidLine, [uid(), L.c1, ' '])).code, 'reason_required', 'الإلغاء: بلا سبب reason_required');
    t.eq((await run(SQL.voidLine, [uid(), L.c1, 'خطأ'], guest)).code, 'forbidden', 'الإلغاء: من ليس عضواً forbidden');
    // المخزن: void_receipt بعلم السطر، والاستلام ملغى، والقيد معكوس.
    const s1 = (await db.admin('select receipt_id from public.account_lines where id = $1', [L.s1])).rows[0].receipt_id;
    const storeVoid = await run(SQL.voidLine, [uid(), L.s1, 'شحنة مرفوضة']);
    t.same([storeVoid.status, storeVoid.line?.status, storeVoid.line?.line?.receipt?.status, storeVoid.balance], ['void', 'void', 'void', '-1450000'],
      'الإلغاء: شراء المخزن يُلغى باستلامه وعكس قيد المورّد');
    t.eq((await db.admin('select status from public.receipts where id = $1', [s1])).rows[0].status, 'void', 'الإلغاء: الاستلام ملغى');
    const usdStore = await run(SQL.voidLine, [uid(), L.m1, 'شحنة مرفوضة']);
    t.same([usdStore.line?.status, usdStore.line?.line?.receipt?.status, usdStore.balance], ['void', 'void', '-150.50'], 'الإلغاء: شراء الدولار يُلغى باستلامه وقيد دولار عكسي');
    // الدولار بلا مخزن وبالباقي.
    const usdLine = await run(SQL.voidLine, [uid(), L.h2, 'خطأ في العدد']);
    t.same([usdLine.line?.status, usdLine.balance], ['void', '1312.00'], 'الإلغاء: سطر الدولار بقيد عكسي');
    same(await eggsOut(F.f2, day(-1)), { eggs: null, account_eggs: 0, version: 2 }, 'الإلغاء: تسويق «قاعة 2» يفرغ (الصفّ يبقى بنسخته، والصفر سجلّ يمنع تعديل التسكين: DB-W4)');
    const pend = await run(SQL.voidLine, [uid(), L.f2, 'لم يُبع']);
    t.same([pend.line?.source, pend.line?.status, pend.line?.line?.can_price], ['line', 'void', false], 'الإلغاء: الباقي بلا قيد يُلغى وصفّه ملغى');
    await zeros('بعد الإلغاء');
  });

  // ── وجبة مغلقة ويوم مقفل وحذف القاعة ────────────────────────────────────────────────────────────────────────────
  await section('blocks', async () => {
    // وجبة مغلقة (حالها كما يصنعها إغلاق البيّاض حين يأتي) داخل معاملة ترجع.
    const closed = await mutant(db, U.owner, [], async ({ oq, attempt }) => {
      await oq("update public.flocks set status = 'closed', closed_on = $2 where id = $1", [F.f1, TODAY]);
      const reader = await attempt(U.owner, async (q) => (await q(SQL.sheet, [P.tableEgg, 'table_eggs', null])).rows[0].v);
      const voidTry = await attempt(U.owner, async (q) => (await q(SQL.voidLine, [uid(), L.t1, 'خطأ'])).rows[0].v);
      const row = reader.value?.rows?.find((r) => r.line?.id === L.t1);
      return [row?.line?.void_block, row?.line?.can_void, voidTry.code];
    });
    t.same(closed, ['flock_closed', false, 'flock_closed'], 'الإغلاق: سطر بقاعة وجبتها مغلقة لا يُلغى، والقارئ يقول void_block');
    const locked = await mutant(db, U.owner, [], async ({ attempt }) => {
      const lock = await attempt(U.owner, async (q) => (await q('select public.set_period_lock($1) as v', [day(-2)])).rows[0].v);
      if (!lock.ok) return ['lock', lock.code];
      const reader = await attempt(U.owner, async (q) => (await q(SQL.sheet, [P.tableEgg, 'table_eggs', null])).rows[0].v);
      const voidTry = await attempt(U.owner, async (q) => (await q(SQL.voidLine, [uid(), L.t1, 'خطأ'])).rows[0].v);
      const chickVoid = await attempt(U.owner, async (q) => (await q(SQL.voidLine, [uid(), L.c1, 'خطأ'])).rows[0].v);
      const row = reader.value?.rows?.find((r) => r.line?.id === L.t1);
      return [row?.line?.void_block, voidTry.code, chickVoid.ok];
    });
    t.same(locked, ['period_locked', 'period_locked', true], 'القفل: سطر بقاعات يومه مقفل لا يُلغى (التسويق في الفترة)، وسطر بلا قاعات يُلغى بتاريخ اليوم');
    // اليوم داخل فترة مقفلة (حالٌ لا يصنعها set_period_lock، فيُكتب القفل مباشرةً داخل معاملة ترجع كفحص الفاتورة V1): لا يُلغى سطر دينار ولا سطر
    // دولار ولا نقل ولا قبض بالدولار (check_void_date في كلّ إلغاء).
    const lockedToday = await mutant(db, U.owner, [], async ({ oq, attempt }) => {
      const step = (sql, params) => attempt(U.owner, async (q) => (await q(sql, params)).rows[0].v);
      const ids = { chick: uid(), usd: uid(), transfer: uid(), pay: uid() };
      const made = [
        await step(SQL.line, lineArgs({ id: ids.chick, party: P.ahmad, section: 'chicks', unit: 'chick', on: TODAY, qty: 1, price: 1000 })),
        await step(SQL.line, lineArgs({ id: ids.usd, party: P.medUsd, section: 'medicine', on: TODAY, amount: 5, currency: 'USD' })),
        await step(SQL.transfer, [uid(), ids.transfer, P.medUsd, 'medicine', P.usdHatch, 'hatching_eggs', 1, TODAY, null, 'USD']),
        await step(SQL.pay, [uid(), ids.pay, P.usdHatch, 'hatching_eggs', -1, 1, TODAY, null]),
      ].map((r) => r.ok || r.code);
      await oq('insert into public.period_locks (org_id, locked_through, locked_by) values ($1, $2, $3) on conflict (org_id) do update set locked_through = excluded.locked_through',
        [org, TODAY, U.owner]);
      const voids = [
        await step(SQL.voidLine, [uid(), ids.chick, 'خطأ']),
        await step(SQL.voidLine, [uid(), ids.usd, 'خطأ']),
        await step(SQL.voidTransfer, [uid(), ids.transfer, 'خطأ']),
        await step(SQL.voidFx, [uid(), ids.pay, 'خطأ']),
      ].map((r) => (r.ok ? 'ok' : r.code));
      return [made, voids];
    });
    t.same(lockedToday, [[true, true, true, true], ['period_locked', 'period_locked', 'period_locked', 'period_locked']],
      'القفل: اليوم داخل فترة مقفلة فلا يُلغى سطر دينار ولا سطر دولار ولا نقل ولا قبض بالدولار');
    // حذف القاعة لا يمرّ وبيضها مبيع: المعاينة تسمّي السطر قبل الضغط (فلا زرّ حذف)، والكاتب يرفض بجملتها نفسها (delete_hall_blocks)، والمحفّز يبقى
    // لأيّ طريق آخر يلغي الوجبة (داخل معاملة ترجع).
    const dmy = (iso) => iso.split('-').reverse().join('/');
    const eggBlock = `بيع بيض من هذه القاعة في «الحسابات»: «تاجر البيض» في «بيض المائدة» بتاريخ ${dmy(day(-2))}؛ ألغِ السطر من حسابه أوّلاً ثمّ احذف القاعة.`;
    const preview = await read('select public.delete_hall_preview($1) as v', [H.h2]);
    same(preview.blocks, [{ code: 'egg_sales', text: eggBlock }], 'حذف القاعة: المعاينة تسمّي سطر بيع البيض الحيّ (egg_sales) فلا يُعرض زرّ الحذف');
    samples.delete_hall_preview_egg_sales = { hall_id: H.h2, preview };
    same(JSON.parse(plain(UI.parseDeleteHallPreview(preview, H.h2).blocks)), [{ code: 'egg_sales', text: eggBlock }], 'حذف القاعة: محلّل الشاشة يقرأ المنع egg_sales بجملته');
    const del = await run('select public.delete_hall($1, $2, $3, $4) as v', [H.h2, preview.hall?.version, preview.plan, uid()]);
    same(del, { code: 'hall_has_egg_sales', hint: eggBlock }, 'حذف القاعة: الكاتب يرفض بجملة المعاينة hall_has_egg_sales');
    const trigger = await mutant(db, U.owner, [], async ({ attempt }) => attempt(U.owner, async (q) =>
      (await q("update public.flocks set status = 'void', voided_at = now(), void_reason = 'تجربة' where id = $1 returning id", [F.f2])).rows[0]?.id, 'postgres'));
    same(trigger, { ok: false, code: 'hall_has_egg_sales', hint: 'بيع من بيض هذه القاعة في «الحسابات» لـ«تاجر البيض»؛ ألغِ السطر أوّلاً ثمّ احذف القاعة.' },
      'المحفّز: وجبة باع من بيضها سطرٌ حيّ لا تُلغى بأيّ طريق hall_has_egg_sales');
    // أكثر من ثلاثة سطور: أوّل ثلاثة بالتاريخ ثمّ الاسم، ثمّ «وغيرها» بعددها كلّها (داخل معاملة ترجع؛ سطر «قاعة 3» L.t3 أُلغي قبلها).
    const many = await mutant(db, U.owner, [], async ({ attempt }) => {
      const sell = (who, on) => attempt(U.owner, async (q) => (await q(SQL.line, lineArgs({ party: who, section: 'table_eggs', unit: 'egg', on, qty: 30, price: 36000,
        halls: [{ flock: F.f3, eggs: 30 }] }))).rows[0].v);
      const made = [await sell(P.medIqd, day(-3)), await sell(P.ahmad, day(-1)), await sell(P.tableEgg, day(-4)), await sell(P.medIqd, day(-1))].map((r) => r.ok || r.code);
      const view = await attempt(U.owner, async (q) => (await q('select public.delete_hall_preview($1) as v', [H.h3])).rows[0].v);
      return [made, view.value?.blocks];
    });
    same(many, [[true, true, true, true], [{ code: 'egg_sales', text: `بيع بيض من هذه القاعة في «الحسابات»: «تاجر البيض» في «بيض المائدة» بتاريخ ${dmy(day(-4))}، `
      + `«صيدلية النور» في «بيض المائدة» بتاريخ ${dmy(day(-3))}، «أحمد الفرّاخ» في «بيض المائدة» بتاريخ ${dmy(day(-1))}، وغيرها (عدد السطور 4)؛ ألغِ السطور من حساباتها أوّلاً ثمّ احذف القاعة.` }]],
      'حذف القاعة: أربعة سطور على الوجبة: أوّل ثلاثة بالتاريخ ثمّ الاسم، ثمّ «وغيرها (عدد السطور 4)»');
    // جهة لها رصيد بالدولار لا تُؤرشف؛ وجهة دولار رصيدها صفر تُؤرشف، ثمّ لا يُكتب لها شيء.
    same(await run('update public.parties set archived_at = now() where id = $1 returning id', [P.medUsd]),
      { code: 'party_has_balance', hint: 'للجهة «شركة الأدوية» رصيد بالدولار في «دفتر مخزن الأدوية»، فلا تُؤرشف حتى تُسوّى أرصدتها في كل الدفاتر.' }, 'المحفّز: أرشفة جهة لها رصيد دولار party_has_balance');
    await must(SQL.open, [uid(), P.spare, 'medicine', 'USD']);
    await must(SQL.pay, [uid(), uid(), P.spare, 'medicine', -1, 40, TODAY, null]);
    await must(SQL.pay, [uid(), uid(), P.spare, 'medicine', 1, 40, TODAY, null]);
    t.eq(await one(U.owner, 'update public.parties set archived_at = now() where id = $1 returning id', [P.spare]), P.spare, 'الأرشفة: جهة دولار رصيدها صفر تُؤرشف');
    const archived = {
      open: code(await call(db, U.owner, SQL.open, [uid(), P.spare, 'chicks', 'IQD'], { commit: false })),
      line: code(await call(db, U.owner, SQL.line, lineArgs({ party: P.spare, section: 'medicine', on: TODAY, amount: 10, currency: 'USD' }), { commit: false })),
      opening: code(await call(db, U.owner, SQL.opening, [uid(), uid(), P.spare, 'medicine', 10, day(-3)], { commit: false })),
      transfer: code(await call(db, U.owner, SQL.transfer, [uid(), uid(), P.spare, 'medicine', P.medUsd, 'medicine', 10, TODAY, null, 'USD'], { commit: false })),
      pay: code(await call(db, U.owner, SQL.pay, [uid(), uid(), P.spare, 'medicine', -1, 10, TODAY, null], { commit: false })),
    };
    same(archived, { open: 'party_archived', line: 'party_archived', opening: 'party_archived', transfer: 'party_archived', pay: 'ok' },
      'الأرشفة: المؤرشفة لا يُفتح لها حساب ولا سطر ولا رصيد سابق ولا نقل، والقبض والدفع كالدينار');
    // جهةٌ لها «باقٍ» حيّ لا تُؤرشف (المراجعة الثانية DB-R2: party_has_pending)؛ ولو أُرشفت بطريق يتجاوز المحفّز (معطَّلاً داخل معاملة ترجع)
    // فـ«الباقي» لا يُسعَّر بالدينار ولا بالدولار: الرفض في التسعير نفسه (قيد الدولار لا يمرّ بـwrite_entry التي ترفض دين المؤرشفة).
    const pendingArchived = await mutant(db, U.owner, [], async ({ oq, attempt }) => {
      const step = (sql, params) => attempt(U.owner, async (q) => (await q(sql, params)).rows[0]?.v ?? null);
      const who = await step("insert into public.parties (name, is_customer, is_supplier) values ('جهة الباقي المؤرشفة', true, true) returning id as v", []);
      const ids = { iqd: uid(), usd: uid() };
      const opened = await step(SQL.open, [uid(), who.value, 'hatching_eggs', 'USD']);
      const made = [
        await step(SQL.line, lineArgs({ id: ids.iqd, party: who.value, section: 'chicks', unit: 'chick', on: TODAY, qty: 10 })),
        await step(SQL.line, lineArgs({ id: ids.usd, party: who.value, section: 'hatching_eggs', unit: 'egg', on: TODAY, qty: 10, halls: [{ flock: F.f2, eggs: 10 }], currency: 'USD' })),
      ].map((r) => (r.ok ? r.value?.status : r.code));
      const refused = await step('update public.parties set archived_at = now() where id = $1 returning id as v', [who.value]);
      await oq('alter table public.parties disable trigger parties_usd_archive');
      const gone = await step('update public.parties set archived_at = now() where id = $1 returning id as v', [who.value]);
      const priced = [await step(SQL.price, [uid(), ids.iqd, 1, 500, null]), await step(SQL.price, [uid(), ids.usd, 1, 0.1, null])].map((r) => (r.ok ? 'ok' : r.code));
      return [opened.ok, made, refused.ok ? 'ok' : refused.code, gone.ok, priced];
    });
    t.same(pendingArchived, [true, ['saved', 'saved'], 'party_has_pending', true, ['party_archived', 'party_archived']],
      'الأرشفة: جهة لها «باقٍ» لا تُؤرشف party_has_pending، و«باقٍ» لجهة مؤرشفة لا يُسعَّر بالدينار ولا بالدولار party_archived');
    await zeros('بعد الحواجز');
  });

  // ── القرّاء ─────────────────────────────────────────────────────────────────────────────────────────────────────
  await section('readers', async () => {
    // «زبون نقديّ» مسجَّل في دفتر الأدوية (كما يسجّله أوّل بيع نقديّ منه) لا يظهر في الأقسام ولا ورقة له.
    const walkIn = (await db.asOwner(async (q) => (await q('select private.walk_in_party() as v')).rows[0].v, U.owner, { commit: true }));
    await db.admin("insert into public.party_accounts (org_id, party_id, book_id, currency) values ($1, $2, $3, 'IQD')", [org, walkIn, BK.medicine]);
    const all = await read(SQL.sections, []);
    samples.account_sections = all;
    t.same([keys(all), all.today, all.sections?.map((s) => s.code), keys(all.sections?.[0]), all.fx_box?.name], [['fx_box', 'sections', 'today'], TODAY,
      ['chicks', 'hatching_eggs', 'table_eggs', 'feed', 'medicine'], SECTION_KEYS, 'صندوق الدولار'], 'account_sections: خمسة أقسام بترتيبها ومفاتيحها وصندوق الدولار');
    const S = Object.fromEntries(all.sections.map((s) => [s.code, s]));
    same(pick(S.chicks, ['book_id', 'book_name', 'currencies', 'accounts', 'pending', 'totals', 'in_scope', 'archived']),
      { book_id: BK.chicks, book_name: 'دفتر الأفراخ', currencies: ['IQD'], accounts: 1, pending: 0, in_scope: true, archived: false,
        totals: { IQD: { owed_to_us: '1050016', owed_by_us: '0', balance: '1050016' }, USD: null } }, 'account_sections: الأفراخ حساب واحد ورصيده');
    same(pick(S.hatching_eggs, ['currencies', 'accounts', 'totals']), { currencies: ['IQD', 'USD'], accounts: 2,
      totals: { IQD: { owed_to_us: '90000', owed_by_us: '0', balance: '90000' }, USD: { owed_to_us: '1312.00', owed_by_us: '0.00', balance: '1312.00' } } },
    'account_sections: التفقيس بالعملتين منفصلتين');
    same(pick(S.medicine, ['accounts', 'totals']), { accounts: 3,
      totals: { IQD: { owed_to_us: '90000', owed_by_us: '0', balance: '90000' }, USD: { owed_to_us: '0.00', owed_by_us: '150.50', balance: '-150.50' } } },
    'account_sections: الأدوية ثلاثة حسابات بلا «زبون نقديّ» (الدولار: −250.50 + 100 = −150.50 بعد إلغاء شراء المخزن، والمؤرشفة بصفر)');
    t.eq((await read(SQL.sections, [], guest)).code, 'forbidden', 'account_sections: من ليس عضواً forbidden');
    const other = await read(SQL.sections, [], G2.users.owner);
    t.same([other.sections?.map((s) => s.accounts), other.fx_box], [[0, 0, 0, 0, 0], null], 'account_sections: المنشأة الأخرى لا ترى شيئاً من هذه');

    const med = await read(SQL.accounts, ['medicine', null]);
    samples.section_accounts = med;
    same(med.accounts?.map((a) => pick(a, ['name', 'currency', 'balance', 'archived', 'converted', 'unrated'])), [
      { name: 'جهة للأرشفة', currency: 'USD', balance: '0.00', archived: true, converted: '0', unrated: 2 },
      { name: 'شركة الأدوية', currency: 'USD', balance: '-150.50', archived: false, converted: '-326903', unrated: 1 },
      { name: 'صيدلية النور', currency: 'IQD', balance: '90000', archived: false, converted: null, unrated: 0 },
    ], 'section_accounts: حسابات الأدوية بالترتيب، ولكلّ دولار ما له سعر بالدينار وعدد ما لا سعر له (بلا الملغى وعكسه)');
    t.same(keys(med.accounts?.[0]), ['archived', 'balance', 'converted', 'currency', 'last_on', 'lines', 'name', 'party_id', 'pending', 'phone', 'unrated'], 'section_accounts: مفاتيح الحساب');
    same(med.totals, { IQD: { owed_to_us: '90000', owed_by_us: '0', balance: '90000' }, USD: { owed_to_us: '0.00', owed_by_us: '150.50', balance: '-150.50' } }, 'section_accounts: المجاميع بالعملتين');
    const chicks = await read(SQL.accounts, ['chicks', null]);
    same(chicks.accounts?.map((a) => pick(a, ['name', 'phone', 'balance', 'last_on', 'lines', 'pending'])), [
      { name: 'أحمد الفرّاخ', phone: '07701112233', balance: '1050016', last_on: day(3), lines: 10, pending: 0 },
    ], 'section_accounts: الأفراخ (القيد بعد اليوم في عدد الصفوف وآخر يوم، لا في الرصيد)');
    t.same((await read(SQL.accounts, ['chicks', '2233'])).accounts?.map((a) => a.name), ['أحمد الفرّاخ'], 'section_accounts: البحث بأرقام الهاتف');
    t.same((await read(SQL.accounts, ['hatching_eggs', 'شركه'])).accounts?.map((a) => a.name), ['شركة التفقيس'], 'section_accounts: البحث بالاسم المطبَّع (ة = ه)');
    t.same((await read(SQL.accounts, ['hatching_eggs', 'لا أحد'])).accounts, [], 'section_accounts: بحث بلا نتيجة');
    t.eq((await read(SQL.accounts, ['sixth', null])).code, 'section_unknown', 'section_accounts: قسم غير معروف');

    // الورقة: الرصيد الجاري لكلّ صفّ، والخلاصة، والمرحَّل.
    const a = await sheet(P.ahmad, 'chicks');
    samples.account_sheet_chicks = a;
    t.same([keys(a), keys(a.summary), a.currency, a.registered, a.from, a.brought_forward], [['brought_forward', 'currency', 'from', 'party', 'registered', 'rows', 'section', 'summary', 'today'],
      ['balance', 'converted', 'credit', 'debit', 'opening_exists', 'pending', 'pending_qty', 'unrated'], 'IQD', true, null, null], 'account_sheet: المفاتيح كما في العقد');
    t.same(running(a), [], 'account_sheet: الرصيد الجاري لكلّ صفّ = المرحَّل + المجموع حتى الصفّ');
    same(pick(a.summary, ['debit', 'credit', 'balance', 'pending', 'converted', 'unrated', 'opening_exists']),
      { debit: '1150016', credit: '100000', balance: '1050016', pending: 0, converted: null, unrated: 0, opening_exists: false }, 'account_sheet: الخلاصة حتى اليوم بلا الملغى وعكسه');
    const transferRow = a.rows.find((r) => r.doc_kind === 'account_transfer' && r.status === 'live');
    same(pick(transferRow?.transfer, ['doc_no', 'side', 'other', 'note', 'status']), { doc_no: 'OF-2026-0001', side: 'from', other: { party_id: P.tableEgg, name: 'تاجر البيض', section: 'table_eggs' },
      note: 'تسوية بين الحسابين', status: 'live' }, 'account_sheet: صفّ النقل يسمّي الحساب الآخر');
    const voidedPending = a.rows.find((r) => r.source === 'line' && r.status === 'void');
    t.same([voidedPending?.line?.qty, voidedPending?.reason, voidedPending?.debit], [50, 'لم يُبع', null], 'account_sheet: الباقي الملغى صفّ ملغى بسببه');
    const from = await sheet(P.ahmad, 'chicks', day(-2));
    t.same([from.brought_forward, from.rows[0]?.on_date >= day(-2), running(from)], ['750016', true, []], 'account_sheet: من يوم: المرحَّل قبله والرصيد الجاري منه');
    const u = await sheet(P.usdHatch, 'hatching_eggs');
    samples.account_sheet_usd = u;
    t.same(running(u), [], 'account_sheet بالدولار: الرصيد الجاري لكلّ صفّ');
    same(pick(u.summary, ['balance', 'converted', 'unrated', 'opening_exists', 'pending']), { balance: '1312.00', converted: '303920', unrated: 2, opening_exists: true, pending: 0 },
      'account_sheet بالدولار: الرصيد وما له سعر بالدينار (432 × 1,310 − 200 × 1,310) وعدد ما لا سعر له');
    const voucher = u.rows.find((r) => r.entry_id === FX.receipt);
    same(voucher?.voucher, { entry_id: FX.receipt, doc_no: 'UR-2026-0001', box: { id: FX.box, name: 'صندوق الدولار' } }, 'account_sheet بالدولار: صفّ القبض بسنده وصندوقه');
    const unregistered = await sheet(P.twin, 'feed');
    t.same([unregistered.registered, unregistered.currency, unregistered.rows], [false, 'IQD', []], 'account_sheet: حساب غير مسجَّل يُقرأ ديناراً بلا صفوف');
    t.eq((await sheet(walkIn, 'medicine')).code, 'party_not_found', 'account_sheet: «زبون نقديّ» لا ورقة له');
    t.eq((await sheet(otherParty, 'chicks')).code, 'party_not_found', 'account_sheet: جهة منشأة أخرى party_not_found');
    t.eq((await sheet(P.ahmad, 'chicks', 'infinity')).code, 'period_invalid', 'account_sheet: يوم بداية لا نهائيّ period_invalid');
    t.eq((await sheet(P.ahmad, 'chicks', null, guest)).code, 'forbidden', 'account_sheet: من ليس عضواً forbidden');
    const feedSheet = await sheet(P.feedSup, 'feed');
    t.same(running(feedSheet), [], 'account_sheet العلف: الرصيد الجاري مع قيود الاستلام وعكسها');
    const storeRow = feedSheet.rows.find((r) => r.kind === 'purchase' && r.status === 'live');
    same(pick(storeRow?.line, ['store', 'qty', 'qty_unit', 'price']), { store: true, qty: 40, qty_unit: 'bag', price: '25000' }, 'account_sheet العلف: قيد الاستلام يحمل سطره');
    t.eq(storeRow?.detail === null, false, 'account_sheet العلف: تفصيل قيد الدينار (entry_detail)');

    // نافذة «سطر جديد».
    const form = await read(SQL.form, ['table_eggs', TODAY]);
    samples.account_form_options = form;
    t.same([keys(form), form.flocks?.map((f) => f.hall_name), form.halls_required, form.items, form.warehouses], [['currencies', 'flocks', 'fx_box', 'halls_required', 'items', 'on', 'section', 'warehouses'],
      ['قاعة 1', 'قاعة 2', 'قاعة 3'], true, [], []], 'account_form_options: قاعات البيّاض بترتيبها وأرصدة بيضها، والقاعات مطلوبة');
    t.same(keys(form.flocks?.[0]), ['eggs_balance', 'flock_id', 'hall_id', 'hall_name', 'placed_on', 'site_name'], 'account_form_options: مفاتيح الوجبة');
    t.same((await read(SQL.form, ['hatching_eggs', day(-6)])).halls_required, false, 'account_form_options: قبل التسكين لا قاعات');
    const feedForm = await read(SQL.form, ['feed', null]);
    t.same([feedForm.on, feedForm.items?.map((i) => [i.name, i.store_ok]), feedForm.warehouses?.map((w) => w.name).sort()],
      [TODAY, [['حنطة', true], ['ذرة', true], ['زيت', false], ['مخلوط', true]], ['رصيد العلف', 'مخزن المواد الأوّلية']], 'account_form_options العلف: الموادّ والمخازن (الزيت لا يدخل المخزن من السطر)');
    t.same((await read(SQL.form, ['medicine', null])).items?.map((i) => [i.name, i.store_ok]), [['أموكسي', true], ['لقاح نيوكاسل', false]], 'account_form_options الأدوية: اللقاح المتابع للانتهاء لا يدخل المخزن من السطر');
    t.eq((await read(SQL.form, ['feed', 'infinity'])).code, 'date_required', 'account_form_options: يوم لا نهائيّ date_required');

    // كشف صندوق الدولار.
    const st = await read(SQL.box, [day(-30), TODAY]);
    samples.fx_box_statement = st;
    t.same([st.box?.name, st.opening, st.closing, st.rows?.map((r) => [r.kind, r.amount, r.balance, r.entry?.doc_no])],
      ['صندوق الدولار', '0.00', '100.00', [['party_payment', '200.00', '200.00', 'UR-2026-0001'], ['party_payout', '-100.00', '100.00', 'UP-2026-0001'],
        ['party_payment', '30.00', '130.00', 'UR-2026-0002'], ['party_payment', '-30.00', '100.00', 'UR-2026-0002'], ['party_payment', '40.00', '140.00', 'UR-2026-0003'],
        ['party_payout', '-40.00', '100.00', 'UP-2026-0002']]], 'fx_box_statement: الحركات بأرصدتها الجارية وسنداتها');
    t.same((await read(SQL.box, [TODAY, TODAY])).opening, '200.00', 'fx_box_statement: الرصيد قبل المدّة');
    t.same([(await read(SQL.box, [null, TODAY])).code, (await read(SQL.box, [TODAY, day(-1)])).code], ['period_required', 'period_invalid'], 'fx_box_statement: المدّة مطلوبة وصحيحة');
    same(await read(SQL.box, [day(-1), TODAY], G2.users.owner), { box: null, from: day(-1), to: TODAY, opening: '0.00', rows: [], closing: '0.00' }, 'fx_box_statement: منشأة بلا صندوق دولار');
  });

  // ── الشاشات: كلّ قارئ بمحلّلها الحقيقي، وأرقامه مقابل القرّاء الأخرى ─────────────────────────────────────────────────
  // الأقسام والحسابات (كلّ قسم، ثمّ كلّ حساب فيه) والورقة (من البداية ومن يوم وسطها) ونافذة «سطر جديد» وكشف صندوق الدولار (بصندوق وبلاه): الصفّ في
  // قائمة القسم = خلاصة ورقته، وبطاقة القسم = مجاميع حساباته، وحركة الصندوق = صفّ القبض أو الدفع في ورقة جهته، ونهاية الكشف = رصيد الصندوق في
  // الأقسام؛ وبوّابة تغطية: كلّ حال تعرضها الورقة جاءت من القاعدة الحقيقية مرّةً على الأقلّ.
  await section('screens', async () => {
    t.same(writeProblems, [], 'الكتّاب: كلّ جواب ناجح يقرؤه محلّل الشاشة، ورصيده = رصيد الورقة بعده، والورقة بمرآتها، وصفّ الجواب = صفّ الورقة');
    t.same([...UI.WRITERS].filter((fn) => fn !== 'record_opening_balance' && !written.has(fn)), [], 'الكتّاب: التسعة كلّها مرّت بمحلّل الشاشة');
    // باقيان حيّان يبقيان في الورقة (الحال المظلّلة وكمياتها في الخلاصة): «لنا» بالكيلو في العلف، وبيض تفقيس بالدولار بسعر صرفه من «قاعة 3».
    await must(SQL.line, lineArgs({ party: P.feedSup, section: 'feed', direction: 1, on: TODAY, qty: 250.25, unit: 'kg', item: I.corn }));
    await must(SQL.line, lineArgs({ party: P.usdHatch, section: 'hatching_eggs', on: TODAY, qty: 360, unit: 'egg', rate: 1300, halls: [{ flock: F.f3, eggs: 360 }], currency: 'USD' }));
    t.same(writeProblems, [], 'الكتّاب: الباقيان الحيّان كذلك');
    const problems = [];
    const seen = new Set();
    const usdRows = new Map();
    const overview = UI.parseSectionsOverview(await read(SQL.sections, []));
    samples.sheets = {};
    samples.section_accounts_all = {};
    samples.account_form_options_all = {};
    const totalsOf = (accounts) => ({ owedToUs: sum(accounts.map((a) => (a.balance > 0n ? a.balance : 0n))), owedByUs: sum(accounts.map((a) => (a.balance < 0n ? -a.balance : 0n))),
      balance: sum(accounts.map((a) => a.balance)) });
    for (const card of overview.sections) {
      const rawList = await read(SQL.accounts, [card.code, null]);
      samples.section_accounts_all[card.code] = rawList;
      const list = UI.parseSectionAccounts(rawList);
      if (plain(list.section) !== plain(card)) problems.push(`${card.code}: بطاقة القسم في section_accounts ≠ account_sections`);
      const expected = { IQD: totalsOf(list.accounts.filter((a) => a.currency === 'IQD')),
        USD: list.accounts.some((a) => a.currency === 'USD') ? totalsOf(list.accounts.filter((a) => a.currency === 'USD')) : null };
      if (plain(list.totals) !== plain(expected) || plain(card.totals) !== plain(expected)) problems.push(`${card.code}: المجاميع ≠ مجموع أرصدة الحسابات`);
      if (card.accounts !== list.accounts.length) problems.push(`${card.code}: عدد الحسابات ${card.accounts} ≠ ${list.accounts.length}`);
      if (card.pending !== list.accounts.reduce((a, x) => a + x.pending, 0)) problems.push(`${card.code}: الباقي في البطاقة ≠ مجموع باقي الحسابات`);
      for (const account of list.accounts) {
        const at = `${card.code}/${account.name}`;
        const raw = await read(SQL.sheet, [account.partyId, card.code, null]);
        samples.sheets[`${card.code}:${account.name}`] = raw;
        const s = UI.parseAccountSheet(raw);
        for (const p of sheetProblems(UI, s)) problems.push(`${at}: ${p}`);
        const lastOn = s.rows.reduce((m, r) => (m === null || r.onDate > m ? r.onDate : m), null);
        const fromSheet = { name: s.party.name, phone: s.party.phone, archived: s.party.archived, currency: s.currency, balance: s.summary.balance, lastOn, lines: s.rows.length,
          pending: s.summary.pending, converted: s.currency === 'USD' ? s.summary.converted : null, unrated: s.summary.unrated };
        if (plain(pick(account, Object.keys(fromSheet))) !== plain(fromSheet)) problems.push(`${at}: صفّ القائمة ${plain(account)} ≠ ورقته ${plain(fromSheet)}`);
        if (s.section.code !== card.code || s.section.bookId !== card.bookId || !s.registered) problems.push(`${at}: الورقة بقسم ${s.section.code} أو غير مسجَّلة`);
        for (const r of s.rows) {
          const l = r.line;
          const tags = [r.source === 'line' && `pending_${r.status}`, r.source === 'entry' && `entry_${r.status}`, r.transfer && `transfer_${r.transfer.side}`, r.voucher?.box && `voucher_${s.currency}`,
            r.kind === 'opening' && `opening_${s.currency}`, r.onDate > s.today && 'future', l?.store && `store_${l.qtyUnit}`, l?.halls.length && `halls_${card.code}`,
            s.currency === 'USD' && r.source === 'entry' && (r.rate === null ? 'usd_unrated' : 'usd_rated'), l && l.qty === null && 'amount_only', l?.direction === -1 && `bill_${s.currency}`,
            s.party.archived && 'archived_party', l?.pricedOn && l.pricedOn !== l.onDate && 'priced_late'];
          for (const tag of tags) if (tag) seen.add(tag);
          if (r.source === 'entry' && s.currency === 'USD') usdRows.set(r.entryId, { s, r });
        }
        if (s.rows.length > 1) {
          const mid = s.rows[Math.floor(s.rows.length / 2)].onDate;
          const f = UI.parseAccountSheet(await read(SQL.sheet, [account.partyId, card.code, mid]));
          const tail = s.rows.filter((r) => r.onDate >= mid);
          const before = s.rows.filter((r) => r.onDate < mid);
          for (const p of sheetProblems(UI, f)) problems.push(`${at} من ${mid}: ${p}`);
          if (f.from !== mid || plain(f.summary) !== plain(s.summary)) problems.push(`${at} من ${mid}: اليوم أو الخلاصة غير ورقة البداية`);
          if (f.broughtForward !== (before.length ? before.at(-1).balance : 0n)) problems.push(`${at} من ${mid}: المرحَّل ${f.broughtForward} ≠ رصيد آخر صفّ قبله`);
          if (plain(f.rows.map((r) => [r.key, r.balance])) !== plain(tail.map((r) => [r.key, r.balance]))) problems.push(`${at} من ${mid}: الصفوف وأرصدتها غير ذيل ورقة البداية`);
          seen.add('from');
        }
      }
      const rawForm = await read(SQL.form, [card.code, null]);
      samples.account_form_options_all[card.code] = rawForm;
      const form = UI.parseFormOptions(rawForm);
      if (form.section !== card.code || form.on !== overview.today || plain(form.currencies) !== plain(card.currencies) || plain(form.fxBox) !== plain(overview.fxBox)) {
        problems.push(`${card.code}: نافذة «سطر جديد» بقسم أو يوم أو عملات أو صندوق غير الأقسام`);
      }
      if (form.hallsRequired !== form.flocks.length > 0) problems.push(`${card.code}: «القاعات مطلوبة» ${form.hallsRequired} وعدد الوجبات ${form.flocks.length}`);
    }
    // كشف صندوق الدولار: الرصيد الجاري، والنهاية = رصيد الصندوق في الأقسام، وكلّ حركة = صفّ القيد في ورقة جهته بسنده وصندوقه (القبض «له» يُدخل الصندوق).
    const st = UI.parseFxStatement(await read(SQL.box, [day(-30), TODAY]));
    let balance = st.opening;
    for (const m of st.rows) {
      balance += m.amount;
      if (m.balance !== balance) problems.push(`الصندوق ${m.entry.docNo}: الرصيد ${m.balance} ≠ ${balance}`);
      const hit = usdRows.get(m.entry.id);
      const signed = hit ? (hit.r.debit ?? 0n) - (hit.r.credit ?? 0n) : null;
      if (!hit || signed !== -m.amount || hit.r.voucher?.box?.id !== st.box.id || hit.r.docNo !== m.entry.docNo || hit.s.party.id !== m.entry.partyId || hit.s.section.code !== m.entry.section) {
        problems.push(`الصندوق ${m.entry.docNo}: الحركة ${m.amount} لا تطابق صفّها في ورقة «${m.entry.partyName}»`);
      }
      seen.add(`box_${m.kind}`);
    }
    if (st.closing !== balance || st.closing !== overview.fxBox?.balance) problems.push(`الصندوق: النهاية ${st.closing} والجاري ${balance} ورصيد الأقسام ${overview.fxBox?.balance}`);
    const vouchers = [...usdRows.values()].filter(({ r }) => r.voucher?.box);
    if (vouchers.length !== st.rows.length) problems.push(`الصندوق: ${st.rows.length} حركة و${vouchers.length} صفّاً بسند في أوراق الدولار`);
    // الكشف من يوم في الوسط: الرصيد قبل المدّة = جاري آخر حركة قبله (لا صفر)، والحركات بأرصدتها = ذيل الكشف كلّه، والنهاية نفسها.
    const cut = st.rows.find((m) => m.onDate > st.rows[0].onDate)?.onDate ?? null;
    if (cut === null) problems.push('الصندوق: كلّ الحركات في يوم واحد، فالكشف من يوم في الوسط لا يُفحص');
    else {
      const fromCut = UI.parseFxStatement(await read(SQL.box, [cut, TODAY]));
      const before = st.rows.filter((m) => m.onDate < cut);
      const tail = st.rows.filter((m) => m.onDate >= cut);
      if (fromCut.opening !== before.at(-1).balance || fromCut.opening === 0n) problems.push(`الصندوق من ${cut}: الرصيد قبل المدّة ${fromCut.opening} ≠ ${before.at(-1).balance}`);
      if (plain(fromCut.rows.map((m) => [m.moveId, m.balance])) !== plain(tail.map((m) => [m.moveId, m.balance]))) problems.push(`الصندوق من ${cut}: الحركات وأرصدتها غير ذيل الكشف كلّه`);
      if (fromCut.closing !== st.closing) problems.push(`الصندوق من ${cut}: النهاية ${fromCut.closing} ≠ ${st.closing}`);
      samples.fx_box_statement_from = await read(SQL.box, [cut, TODAY]);
      seen.add('box_from');
    }
    // منشأة بلا صندوق دولار: الكشف يُقرأ بلا صندوق (الصفحة تقول ذلك ولا «تعذّر»).
    const none = await read(SQL.box, [day(-1), TODAY], G2.users.owner);
    samples.fx_box_statement_none = none;
    try {
      const parsed = UI.parseFxStatement(none);
      if (parsed.box !== null || parsed.rows.length || parsed.opening !== 0n || parsed.closing !== 0n) problems.push(`بلا صندوق: ${plain(parsed)}`);
    } catch (error) {
      problems.push(`بلا صندوق: المحلّل رمى ${error.name} ${error.message}`);
    }
    t.same(problems, [], 'الشاشات: كلّ قارئ بمحلّل الشاشة، والقائمة = الأوراق، والبطاقات = الحسابات، والصندوق = الأوراق، ومن يوم = ذيل البداية');
    const REQUIRED = ['pending_live', 'pending_void', 'entry_live', 'entry_void', 'entry_reversal', 'transfer_from', 'transfer_to', 'voucher_USD', 'opening_USD', 'future',
      'store_kg', 'store_bag', 'store_base', 'halls_table_eggs', 'halls_hatching_eggs', 'usd_rated', 'usd_unrated', 'amount_only', 'bill_IQD', 'bill_USD', 'archived_party',
      'priced_late', 'from', 'box_party_payment', 'box_party_payout', 'box_from'];
    t.same(REQUIRED.filter((tag) => !seen.has(tag)), [], `الشاشات: بوّابة التغطية (${seen.size} حالاً من القاعدة الحقيقية)`);
  });

  // ── الثوابت: صفر، وطفرة لكلّ فحص ─────────────────────────────────────────────────────────────────────────────────
  await section('verify', async () => {
    await zeros('نهاية السيناريو');
    const probe = async (label, fns, write, check) => {
      const result = await mutant(db, U.owner, fns, async ({ oq, attempt }) => {
        const r = await write({ oq, attempt });
        const v = Object.fromEntries((await oq('select check_name, violations::int as v from public.verify_account_sections()')).rows.map((x) => [x.check_name, x.v]));
        return { r, v };
      });
      t.ok(result.r?.ok !== false && result.v[check] > 0, `طفرة ${label}: ${check} يمسكها (${result.v[check]}${result.r?.ok === false ? `، ${result.r.code}` : ''})`);
    };
    const asOwner = (sql, params) => ({ attempt }) => attempt(U.owner, async (q) => (await q(sql, params)).rows[0].v);
    await probe('السجلّ', [[SIG.entryAccount, [["  insert into public.party_accounts (org_id, party_id, book_id, currency) values (new.org_id, new.party_id, new.book_id, 'IQD')\n  on conflict (org_id, party_id, book_id) do nothing;\n", '']]]],
      asOwner('select public.record_opening_balance($1, $2, $3, 1000, $4, $5) as v', [uid(), P.twin2, BK.feed_mill, day(-3), uid()]), 'account_registry');
    await probe('قيد السطر', [[SIG.line, [["'invoice' else 'bill' end, p_direction * v_amount,", "'invoice' else 'bill' end, p_direction * (v_amount + 1),"]]]],
      asOwner(SQL.line, lineArgs({ party: P.ahmad, section: 'chicks', qty: 1, unit: 'chick', price: 750 })), 'account_line_entries');
    await probe('حساب السطر', [[SIG.line, [['      v_amount := private._mul_div_round(p_qty, p_price, v_divisor, v_dp);', '      v_amount := private._mul_div_round(p_qty, p_price, v_divisor, v_dp) + 1;']]]],
      asOwner(SQL.line, lineArgs({ party: P.ahmad, section: 'chicks', qty: 1, unit: 'chick', price: 750 })), 'account_line_math');
    await probe('مجموع القاعات', [[SIG.line, [["      raise exception 'halls_sum' using hint", "      raise notice 'halls_sum' using hint"]]]],
      asOwner(SQL.line, lineArgs({ party: P.tableEgg, section: 'table_eggs', qty: 720, unit: 'egg', price: 36000, halls: [{ flock: F.f3, eggs: 360 }] })), 'account_line_halls');
    await probe('تسويق الحسابات', [[SIG.line, [['      values (v_org, f.id, f.hall_id, f.site_id, f.division_id, p_on_date, v_eggs[n], v_eggs[n], 1);', '      values (v_org, f.id, f.hall_id, f.site_id, f.division_id, p_on_date, v_eggs[n], 0, 1);']]]],
      asOwner(SQL.line, lineArgs({ party: P.tableEgg, section: 'table_eggs', qty: 360, unit: 'egg', price: 36000, halls: [{ flock: F.f2, eggs: 360 }] })), 'eggs_out_accounts');
    await probe('حركة الصندوق', [[SIG.pay, [['  values (v_org, x.id, -p_direction * v_amount,', '  values (v_org, x.id, -p_direction * v_amount + 1,']]]],
      asOwner(SQL.pay, [uid(), uid(), P.usdHatch, 'hatching_eggs', -1, 5, TODAY, null]), 'fx_payments');
    await probe('ترقيم السند', [[SIG.pay, [["  v_no := private.next_doc_no(case when p_direction = -1 then 'UR' else 'UP' end, p_on_date);", "  v_no := 'UR-2026-0099';"]]]],
      asOwner(SQL.pay, [uid(), uid(), P.usdHatch, 'hatching_eggs', -1, 5, TODAY, null]), 'fx_numbers');
    await probe('طرفا النقل', [[SIG.transfer, [["    e := private.write_entry(gen_random_uuid(), tp.id, tb.id, 'offset', v_amount,", "    e := private.write_entry(gen_random_uuid(), tp.id, tb.id, 'offset', v_amount + 1,"]]]],
      asOwner(SQL.transfer, [uid(), uid(), P.ahmad, 'chicks', P.tableEgg, 'table_eggs', 10, TODAY, null, 'IQD']), 'transfer_legs');
    await probe('رصيد سابق مرّة', [[SIG.opening, [["    raise exception 'opening_exists' using hint", "    raise notice 'opening_exists' using hint"]]]],
      asOwner(SQL.opening, [uid(), uid(), P.usdHatch, 'hatching_eggs', 5, day(-20)]), 'fx_opening_once');
    // استلام سطر بالدولار بقيد مورّد بالدينار: post_receipt_core يتجاهل العلم، ومحفّز العملة مطفأ (الحارسان معاً) داخل المعاملة.
    await probe('استلام الدولار', [[SIG.receiptCore, [["coalesce(current_setting('poultry.fx_receipt', true), '') <> d.id::text", 'true']]]],
      async ({ oq, attempt }) => {
        await oq('alter table public.party_entries disable trigger party_entries_account');
        return attempt(U.owner, async (q) => (await q(SQL.line, lineArgs({ party: P.medUsd, section: 'medicine', direction: -1, on: TODAY, store: true, qty: 2, unit: 'base', price: 3,
          rate: 1300, item: I.amoxi, receipt: uid(), receiptLine: uid(), currency: 'USD' }))).rows[0].v);
      }, 'usd_receipts');
    // سطر بيع حيّ على وجبة ملغاة: المحفّز مطفأ داخل المعاملة، والوجبة تُلغى مباشرةً.
    await probe('بيع على وجبة ملغاة', [], async ({ oq }) => {
      await oq('alter table public.flocks disable trigger flocks_void_egg_sales');
      await oq("update public.flocks set status = 'void', voided_at = now(), void_reason = 'تجربة' where id = $1", [F.f2]);
      return { ok: true };
    }, 'void_flock_egg_sale');
    await zeros('بعد الطفرات (رجعت كلّها)');
  });

  if (process.env.ACCOUNT_SECTIONS_SAMPLES_OUT) writeFileSync(process.env.ACCOUNT_SECTIONS_SAMPLES_OUT, `${JSON.stringify(samples, null, 2)}\n`);
}
