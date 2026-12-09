// «أقسام الحسابات» (0044): السباقات بجلسات حقيقيّة (race وsettle)، كما في العقد «الفحوص»: سطران على جهة واحدة، وسطرا بيض على يوم وجبة
// واحد، وفتح حساب دولار ضدّ قيد دينار (بالترتيبين، وبسطر من الحسابات كذلك)، وتسعير ضدّ إلغاء (بالترتيبين)، ونقلان متعاكسان (بجلستين، ثمّ
// بثلاث: الجهة الكبرى محجوزة بسطر، فيأخذ كلّ نقل أوّل قفله قبل أن يطلب الثاني، وترتيب الجهات بالمعرّف وحده يمنع التقفّل 40P01)، وحذف القاعة
// ضدّ سطر بيض على وجبتها (بالترتيبين: قفل الوجبة في السطر هو ما يجعل أحدهما يرى الآخر)، وصندوق الدولار (قبض ودفع من جهتين، وإلغاء ضدّ قبض:
// قفل الصندوق يرتّب حركاته). وبعد كلّ
// سباق ثوابت verify_account_sections صفر، وverify_stock وverify_ledger وverify_purchases وverify_flock_eggs صفر.
// منشأة هذا الملفّ: المعرّفات d4444200 والهواتف 96477044442.
import { OTHER_VERIFIES, SQL, TODAY, VERIFY_ZERO, lineArgs } from './account-sections-kit.mjs';
import { call, makeOrg, uid } from './ledger-kit.mjs';
import { race } from './shared.mjs';

const DAY_MS = 86400000;
const day = (n) => new Date(Date.parse(`${TODAY}T00:00:00Z`) + n * DAY_MS).toISOString().slice(0, 10);
const id = (n) => `d4444200-0000-4000-8000-${String(n).padStart(12, '0')}`;
const phone = (n) => `96477044442${String(n).padStart(2, '0')}`;
const PAY = 'select public.record_party_payment($1, $2, $3, $4, $5, $6, $7) as v';
const fils = (text) => (text === null || text === undefined ? null : Math.round(Number(text) * 100));

export default async function (t, db) {
  await db.setToday(TODAY, () => scenario(t, db));
}

async function scenario(t, db) {
  const G = await makeOrg(db, { name: 'منشأة سباقات الأقسام', id, phone, roles: [['owner', 'owner'], ['accountant', 'accountant']] });
  const { users: U, books: BK, divisions: D, org } = G;
  const must = async (sql, params, user = U.owner) => {
    const result = await call(db, user, sql, params);
    if (!result.ok) throw new Error(`${sql.slice(0, 60)}: ${result.code} ${result.hint}`);
    return result.value;
  };
  const read = async (sql, params) => {
    const result = await call(db, U.owner, sql, params, { commit: false });
    if (!result.ok) throw new Error(`${sql.slice(0, 60)}: ${result.code} ${result.hint}`);
    return result.value;
  };
  // جواب كاتب من صفوف race: [صفوف الأوّل، صفوف الثاني].
  const v = (rows) => rows?.[0]?.v ?? null;
  const verifyOf = async (fn) => Object.fromEntries((await db.admin(`select check_name, violations::int as v from public.${fn}()`)).rows.map((r) => [r.check_name, r.v]));
  const zeros = async (label) => {
    const got = { verify_account_sections: await verifyOf('verify_account_sections') };
    for (const fn of OTHER_VERIFIES) got[fn] = Object.entries(await verifyOf(fn)).filter(([, n]) => n !== 0).map(([k, n]) => `${k}=${n}`);
    t.same(got, { verify_account_sections: VERIFY_ZERO, ...Object.fromEntries(OTHER_VERIFIES.map((fn) => [fn, []])) }, `${label}: الثوابت صفر`);
  };
  // الرصيد الجاري في الورقة صفّاً صفّاً = المرحَّل + (المدين − الدائن) حتى الصفّ.
  const running = (s) => {
    let balance = fils(s.brought_forward ?? '0');
    const bad = [];
    s.rows.forEach((r) => {
      balance += (fils(r.debit) ?? 0) - (fils(r.credit) ?? 0);
      if (fils(r.balance) !== balance) bad.push(`${r.n}:${r.balance}≠${balance / 100}`);
    });
    return bad;
  };
  const sheetOf = async (party, section) => {
    const s = await read(SQL.sheet, [party, section, null]);
    return { balance: s.summary?.balance ?? null, rows: s.rows.length, running: running(s) };
  };

  // ── البذرة ─────────────────────────────────────────────────────────────────────────────────────────────────────
  const party = (name) => must('insert into public.parties (name, is_customer, is_supplier) values ($1, true, true) returning id', [name]);
  const P = {
    r1: await party('جهة السطرين'),
    e1: await party('تاجر البيض الأوّل'),
    e2: await party('تاجر البيض الثاني'),
    usdA: await party('شركة الدولار أ'),
    usdB: await party('شركة الدولار ب'),
    usdC: await party('شركة الدولار ج'),
    usdD: await party('شركة الدولار د'),
    r4: await party('جهة التسعير'),
    x: await party('الجهة س'),
    y: await party('الجهة ص'),
    x2: await party('الجهة ع'),
    y2: await party('الجهة ف'),
  };
  const site = await must("insert into public.sites (division_id, name, kind) values ($1, 'حقل السباق', 'farm') returning id", [D.layer]);
  const hall = await must("insert into public.halls (site_id, name) values ($1, 'قاعة السباق') returning id", [site]);
  const flock = (await must('select public.open_flock($1, $2, $3, 0, null, $4) as v', [hall, day(-5), 1000, uid()])).flock_id;
  const box = await must("insert into public.cash_accounts (name, kind) values ('صندوق السباق', 'cash') returning id");
  await zeros('البذرة');

  // ── ١) سطران على جهة واحدة: الثاني ينتظر قفل الجهة، ثمّ يرى الأوّل في رصيده ─────────────────────────────────────
  await must(SQL.line, lineArgs({ party: P.r1, section: 'chicks', unit: 'chick', on: day(-1), qty: 10, price: 1000 }));
  const r1 = await race(db,
    { user: U.owner, sql: SQL.line, params: lineArgs({ party: P.r1, section: 'chicks', unit: 'chick', qty: 100, price: 750 }) },
    { user: U.accountant, sql: SQL.line, params: lineArgs({ party: P.r1, section: 'chicks', unit: 'chick', qty: 200, price: 750 }) });
  t.same([r1.first, r1.state, r1.second, v(r1.rows[0])?.balance, v(r1.rows[1])?.balance], ['ok', 'blocked', 'ok', '85000', '235000'],
    'سطران على جهة واحدة: الثاني ينتظر قفل الجهة ثمّ يرى الأوّل في رصيده (10,000 + 75,000 + 150,000)');
  t.same(await sheetOf(P.r1, 'chicks'), { balance: '235000', rows: 3, running: [] }, 'سطران على جهة واحدة: الورقة ثلاثة صفوف ورصيدها الجاري سليم');
  await zeros('سطران على جهة واحدة');

  // ── ٢) سطرا بيض على يوم وجبة واحد (جهتان): الثاني ينتظر قفل الوجبة، ثمّ يزيد صفّ التسويق الذي أنشأه الأوّل ─────────
  const r2 = await race(db,
    { user: U.owner, sql: SQL.line, params: lineArgs({ party: P.e1, section: 'table_eggs', unit: 'egg', on: day(-1), qty: 360, price: 3000, halls: [{ flock, eggs: 360 }] }) },
    { user: U.accountant, sql: SQL.line, params: lineArgs({ party: P.e2, section: 'table_eggs', unit: 'egg', on: day(-1), qty: 720, price: 3000, halls: [{ flock, eggs: 720 }] }) });
  const eggsOut = (await db.admin('select eggs, account_eggs, version::int as version from public.flock_day_eggs_out where flock_id = $1 and on_date = $2', [flock, day(-1)])).rows;
  t.same([r2.first, r2.state, r2.second, eggsOut], ['ok', 'blocked', 'ok', [{ eggs: 1080, account_eggs: 1080, version: 2 }]],
    'سطرا بيض على يوم وجبة واحد: الثاني ينتظر الوجبة ثمّ يزيد التسويق (360 + 720، النسخة 2)');
  await zeros('سطرا بيض على يوم وجبة واحد');

  // ── ٣) فتح حساب دولار ضدّ قيد دينار: الثاني يرى الأوّل بالترتيبين ─────────────────────────────────────────────────
  const r3a = await race(db,
    { user: U.owner, sql: SQL.open, params: [uid(), P.usdA, 'medicine', 'USD'] },
    { user: U.accountant, sql: PAY, params: [uid(), P.usdA, BK.medicine, 5000, box, TODAY, uid()] });
  t.same([r3a.first, r3a.state, r3a.second], ['ok', 'blocked', 'account_in_usd'], 'فتح دولار ثمّ قبض بالدينار: القبض ينتظر ثمّ account_in_usd');
  const r3b = await race(db,
    { user: U.accountant, sql: PAY, params: [uid(), P.usdB, BK.medicine, 5000, box, TODAY, uid()] },
    { user: U.owner, sql: SQL.open, params: [uid(), P.usdB, 'medicine', 'USD'] });
  t.same([r3b.first, r3b.state, r3b.second], ['ok', 'blocked', 'account_currency_fixed'], 'قبض بالدينار ثمّ فتح دولار: الفتح ينتظر ثمّ account_currency_fixed');
  const r3c = await race(db,
    { user: U.accountant, sql: SQL.line, params: lineArgs({ party: P.usdC, section: 'medicine', amount: 25000 }) },
    { user: U.owner, sql: SQL.open, params: [uid(), P.usdC, 'medicine', 'USD'] });
  t.same([r3c.first, r3c.state, r3c.second, v(r3c.rows[0])?.currency], ['ok', 'blocked', 'account_currency_fixed', 'IQD'],
    'سطر على حساب غير مسجَّل ثمّ فتح دولار: السطر يسجّله ديناراً والفتح ينتظر ثمّ account_currency_fixed');
  const r3d = await race(db,
    { user: U.owner, sql: SQL.open, params: [uid(), P.usdD, 'medicine', 'USD'] },
    { user: U.accountant, sql: SQL.line, params: lineArgs({ party: P.usdD, section: 'medicine', amount: 25 }) });
  // مراجعة الدمج: كان السطر الذي كتبته شاشةٌ رأت الحساب غير مسجَّل (بالدينار) يأخذ عملة السجلّ بعد الانتظار، فيصير «25» ديناراً 25 دولاراً بلا كلمة؛
  // والآن العملة التي رأتها الشاشة شرط: يرفض currency_changed، والشاشة التي رأت الدولار تكتب بالدولار.
  t.same([r3d.first, r3d.state, r3d.second], ['ok', 'blocked', 'currency_changed'],
    'فتح دولار ثمّ سطر كُتب بالدينار: السطر ينتظر ثمّ يُرفض currency_changed (لا يصير المبلغ دولاراً بلا كلمة)');
  const usdLine = await call(db, U.accountant, SQL.line, lineArgs({ party: P.usdD, section: 'medicine', amount: 25, currency: 'USD' }));
  t.same([usdLine.ok, usdLine.value?.currency, usdLine.value?.balance], [true, 'USD', '25.00'], 'وبعد قراءة الحساب دولاراً: السطر بالدولار يُكتب ويقول عملته');
  const registry = (await db.admin(`select p.name, a.currency from public.party_accounts a join public.parties p on p.org_id = a.org_id and p.id = a.party_id
    where a.org_id = $1 and a.book_id = $2 order by p.name`, [org, BK.medicine])).rows;
  t.same(registry, [{ name: 'شركة الدولار أ', currency: 'USD' }, { name: 'شركة الدولار ب', currency: 'IQD' }, { name: 'شركة الدولار ج', currency: 'IQD' },
    { name: 'شركة الدولار د', currency: 'USD' }], 'فتح دولار ضدّ قيد دينار: السجلّ بعملة من سبق');
  await zeros('فتح حساب دولار ضدّ قيد دينار');

  // ── ٤) تسعير ضدّ إلغاء بالترتيبين ───────────────────────────────────────────────────────────────────────────
  const L4a = uid();
  const L4b = uid();
  await must(SQL.line, lineArgs({ id: L4a, party: P.r4, section: 'chicks', unit: 'chick', on: day(-1), qty: 100 }));
  await must(SQL.line, lineArgs({ id: L4b, party: P.r4, section: 'chicks', unit: 'chick', on: day(-1), qty: 50 }));
  const r4a = await race(db,
    { user: U.owner, sql: SQL.price, params: [uid(), L4a, 1, 800, null] },
    { user: U.accountant, sql: SQL.voidLine, params: [uid(), L4a, 'لم يُبع'] });
  const voided = v(r4a.rows[1]);
  t.same([r4a.first, r4a.state, r4a.second, voided?.line?.status, voided?.line?.reversed, voided?.balance], ['ok', 'blocked', 'ok', 'void', true, '0'],
    'تسعير ثمّ إلغاء: الإلغاء ينتظر ثمّ يعكس القيد الذي كتبه التسعير');
  const r4b = await race(db,
    { user: U.owner, sql: SQL.voidLine, params: [uid(), L4b, 'لم يُبع'] },
    { user: U.accountant, sql: SQL.price, params: [uid(), L4b, 1, 800, null] });
  t.same([r4b.first, r4b.state, r4b.second], ['ok', 'blocked', 'line_void'], 'إلغاء ثمّ تسعير: التسعير ينتظر ثمّ line_void');
  const r4lines = (await db.admin('select id, status, entry_id is not null as entry from public.account_lines where id = any ($1) order by qty desc', [[L4a, L4b]])).rows;
  t.same(r4lines.map((r) => [r.status, r.entry]), [['void', true], ['void', false]], 'تسعير ضدّ إلغاء: الأوّل ملغى بقيده المعكوس، والثاني ملغى بلا قيد');
  await zeros('تسعير ضدّ إلغاء');

  // ── ٥) نقلان متعاكسان: بجلستين ينتظر الثاني ثمّ يمضي برقم تالٍ ─────────────────────────────────────────────────
  const r5 = await race(db,
    { user: U.owner, sql: SQL.transfer, params: [uid(), uid(), P.x, 'chicks', P.y, 'chicks', 1000, TODAY, null, 'IQD'] },
    { user: U.accountant, sql: SQL.transfer, params: [uid(), uid(), P.y, 'chicks', P.x, 'chicks', 2000, TODAY, null, 'IQD'] });
  t.same([r5.first, r5.state, r5.second, v(r5.rows[0])?.transfer?.doc_no, v(r5.rows[1])?.transfer?.doc_no], ['ok', 'blocked', 'ok', 'OF-2026-0001', 'OF-2026-0002'],
    'نقلان متعاكسان: الثاني ينتظر ثمّ يمضي برقم تالٍ');
  t.same([await sheetOf(P.x, 'chicks'), await sheetOf(P.y, 'chicks')],
    [{ balance: '1000', rows: 2, running: [] }, { balance: '-1000', rows: 2, running: [] }], 'نقلان متعاكسان: س = −1,000 + 2,000، وص = +1,000 − 2,000');

  // وبثلاث جلسات: سطرٌ يحجز الجهة الكبرى، فالنقل منها يأخذ الصغرى وينتظر الكبرى، والنقل المعاكس ينتظر الصغرى؛ ولو قفل كلّ نقل «من» ثمّ «إلى»
  // لأخذ المعاكس الصغرى وانتظر الكبرى، فيتقفّلان (40P01) حين تُفلت.
  const [lo, hi] = [P.x2, P.y2].sort();
  const s0 = await db.session(U.owner);
  const s1 = await db.session(U.accountant);
  const s2 = await db.session(U.owner);
  try {
    const held = await s0.run(SQL.line, lineArgs({ party: hi, section: 'chicks', unit: 'chick', qty: 1, price: 1000 }));
    const p1 = s1.run(SQL.transfer, [uid(), uid(), hi, 'chicks', lo, 'chicks', 1000, TODAY, null, 'IQD']);
    const st1 = await db.settle(p1, s1.pid);
    const p2 = s2.run(SQL.transfer, [uid(), uid(), lo, 'chicks', hi, 'chicks', 2000, TODAY, null, 'IQD']);
    const st2 = await db.settle(p2, s2.pid);
    await s0.commit();
    const finish = async (pending, s) => {
      const r = await pending;
      if (r.ok) await s.commit();
      else await s.rollback();
      return r.ok ? r.rows[0].v.transfer.doc_no : r.error;
    };
    const [o1, o2] = await Promise.all([finish(p1, s1), finish(p2, s2)]);
    t.same([held.ok, st1, st2, o1, o2], [true, 'blocked', 'blocked', 'OF-2026-0003', 'OF-2026-0004'],
      'نقلان متعاكسان والجهة الكبرى محجوزة: كلاهما ينتظر ثمّ يمضي بلا تقفّل، بالجهات بترتيب معرّفها');
  } finally {
    await s0.rollback();
    await s1.rollback();
    await s2.rollback();
  }
  t.same([await sheetOf(hi, 'chicks'), await sheetOf(lo, 'chicks')],
    [{ balance: '2000', rows: 3, running: [] }, { balance: '-1000', rows: 2, running: [] }], 'نقلان متعاكسان بثلاث جلسات: الكبرى 1,000 − 1,000 + 2,000، والصغرى +1,000 − 2,000');
  await zeros('نقلان متعاكسان');

  // ── ٦) حذف القاعة ضدّ سطر بيض على وجبتها، بالترتيبين: السطر يقفل الوجبة (for update) فيراها ملغاة بعد الحذف، أو ينتظره الحذف فيراه محفّزه ─────
  // (delete_hall يقفل الوجبة for no key update، والمفتاح الأجنبيّ من صفوف السطر key share لا يحبسه: بلا قفل السطر لا ينتظر أحدهما الآخر.)
  const DELETE = 'select public.delete_hall($1, $2, $3, $4) as v';
  const layerHall = async (name) => {
    const h = await must('insert into public.halls (site_id, name) values ($1, $2) returning id', [site, name]);
    const f = (await must('select public.open_flock($1, $2, $3, 0, null, $4) as v', [h, day(-5), 1000, uid()])).flock_id;
    const pv = await read('select public.delete_hall_preview($1) as v', [h]);
    return { f, del: [h, pv.hall.version, pv.plan, uid()] };
  };
  const eggLine = (who, f) => lineArgs({ party: who, section: 'table_eggs', unit: 'egg', on: day(-1), qty: 360, price: 3000, halls: [{ flock: f, eggs: 360 }] });
  const flockStatus = async (f) => (await db.admin('select status from public.flocks where id = $1', [f])).rows[0].status;
  const a6 = await layerHall('قاعة الحذف أ');
  const r6a = await race(db, { user: U.owner, sql: DELETE, params: a6.del }, { user: U.accountant, sql: SQL.line, params: eggLine(P.e1, a6.f) });
  const b6 = await layerHall('قاعة الحذف ب');
  const r6b = await race(db, { user: U.accountant, sql: SQL.line, params: eggLine(P.e2, b6.f) }, { user: U.owner, sql: DELETE, params: b6.del });
  t.same([r6a.first, r6a.state, r6a.second, await flockStatus(a6.f), r6b.first, r6b.state, r6b.second, await flockStatus(b6.f)],
    ['ok', 'blocked', 'flock_void', 'void', 'ok', 'blocked', 'hall_has_egg_sales', 'active'],
    'حذف القاعة ضدّ سطر بيض على وجبتها: السطر ينتظر الحذف ثمّ flock_void، والحذف ينتظر السطر ثمّ hall_has_egg_sales');
  await zeros('حذف القاعة ضدّ سطر بيض');

  // ── ٧) صندوق الدولار: قبضٌ ودفعٌ من جهتين معاً، ثمّ إلغاء قبض ضدّ قبض جديد: الثاني ينتظر قفل الصندوق ثمّ يأخذ الترتيب التالي ويرى الأوّل ──────
  // (ترتيب حركات الصندوق أكبرُ ما سبق + 1 بقيد فريد، والجهتان مختلفتان، والعدّادان UR وUP مختلفان، والإلغاء بلا رقم جديد: قفل الصندوق وحده يرتّبهما.)
  const fxA = await party('صرّاف الدولار أ');
  const fxB = await party('صرّاف الدولار ب');
  await must(SQL.open, [uid(), fxA, 'medicine', 'USD']);
  await must(SQL.open, [uid(), fxB, 'medicine', 'USD']);
  const fx0 = await must(SQL.pay, [uid(), uid(), fxA, 'medicine', -1, 100, TODAY, null]);
  const boxOf = (rows) => fils(v(rows)?.box?.balance);
  const r7a = await race(db,
    { user: U.owner, sql: SQL.pay, params: [uid(), uid(), fxA, 'medicine', -1, 50, TODAY, null] },
    { user: U.accountant, sql: SQL.pay, params: [uid(), uid(), fxB, 'medicine', 1, 20, TODAY, null] });
  const r7b = await race(db,
    { user: U.owner, sql: SQL.voidFx, params: [uid(), v(r7a.rows[0])?.entry?.id ?? null, 'قبض مكرّر'] },
    { user: U.accountant, sql: SQL.pay, params: [uid(), uid(), fxB, 'medicine', -1, 10, TODAY, null] });
  // وإلغاءان من جهتين معاً: المفتاح الأجنبيّ من حركة الإلغاء الأوّل (key share) لا يحبس إلغاءً آخر، فقفل الصندوق في الإلغاء نفسه هو ما يرتّبهما.
  const r7c = await race(db,
    { user: U.owner, sql: SQL.voidFx, params: [uid(), v(r7a.rows[1])?.entry?.id ?? null, 'دفع مكرّر'] },
    { user: U.accountant, sql: SQL.voidFx, params: [uid(), fx0?.entry?.id ?? null, 'قبض مكرّر'] });
  const moves = (await db.admin(`select m.seq::int as seq, m.amount::text as amount from public.fx_box_moves m where m.org_id = $1 order by m.seq`, [org])).rows;
  t.same([r7a.first, r7a.state, r7a.second, boxOf(r7a.rows[0]), boxOf(r7a.rows[1]), r7b.first, r7b.state, r7b.second, boxOf(r7b.rows[0]), boxOf(r7b.rows[1]),
    r7c.first, r7c.state, r7c.second, boxOf(r7c.rows[0]), boxOf(r7c.rows[1])],
  ['ok', 'blocked', 'ok', 15000, 13000, 'ok', 'blocked', 'ok', 8000, 9000, 'ok', 'blocked', 'ok', 11000, 1000],
  'صندوق الدولار: الدفع ينتظر القبض ثمّ يرى 150 − 20، والقبض الجديد ينتظر الإلغاء ثمّ يرى 80 + 10، والإلغاء الثاني ينتظر الأوّل ثمّ يرى 110 − 100');
  t.same(moves.map((m) => `${m.seq}:${m.amount}`), ['1:100', '2:50', '3:-20', '4:-50', '5:10', '6:20', '7:-100'], 'صندوق الدولار: الحركات بترتيب واحد بلا فجوة ولا تكرار');
  await zeros('صندوق الدولار');
}
