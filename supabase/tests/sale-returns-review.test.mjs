// مراجعة 0046 العدائية (القاعدة، DECISIONS «مراجعة 0046»): كلّ ملاحظة بشاهد يفشل على الهجرة قبل إصلاحها.
// DB-C3 التصحيح إلى «زبون نقديّ» وأوّل بيع نقديّ في المنشأة معاً بلا تقافل (الحساب النقديّ يُنشأ قبل أقفال التصحيح)؛ DB-P1 ثابت لقطة الباقي
// (return_snapshots: لقطة كلّ سطر = سطر البيع − المرتجعات المرحَّلة قبله بترتيب حركاتها)؛ DB-P2 ساقُ ردٍّ أُلغيت من كشف الزبون لا تُعدّ مردوداً في
// أيّ قارئ؛ DB-C1 can_void/void_block من فحوص void_sale نفسها (جرد معتمد بعد البيع، وتسعير شراء سُحب منه)؛ DB-C2 إعادة التصحيح بمرجعه بعد إلغاء
// الجديدة أو تصحيحها id_conflict تسمّي ما جرى؛ DB-C4 الباقي الذي رأته الشاشة (left) يُقارن تحت الأقفال فيمسك مرتجعاً آخر ولو بقي المبلغ نفسه.
import { call, makeOrg, uid } from './ledger-kit.mjs';
import { mutant } from './purchase-kit.mjs';
import { postedOpening } from './stock-kit.mjs';

const TODAY = '2026-12-11';
const id = (n) => `d4647000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const phone = (n) => `96477046470${String(n).padStart(2, '0')}`;
const day = (offset) => new Date(Date.parse(`${TODAY}T00:00:00Z`) + offset * 86400000).toISOString().slice(0, 10);

const V2 = 'select public.record_sale_v2($1, $2, $3, $4, $5, $6::jsonb, $7, $8::jsonb, $9) as v';
const SR = 'select public.record_sale_return($1, $2, $3, $4, $5::jsonb, $6::jsonb, $7) as v';
const VR = 'select public.void_sale_return($1, $2, $3) as v';
const CS = 'select public.correct_sale($1, $2, $3, $4, $5, $6, $7, $8::jsonb, $9, $10::jsonb, $11) as v';
const VS = 'select public.void_sale($1, $2, $3) as v';
const DT = 'select public.sale_detail($1) as v';
const RD = 'select public.sale_return_detail($1) as v';
const OV = 'select public.sales_overview($1, $2) as v';
const VP = 'select public.void_party_payment($1, $2, $3) as v';

/** نصّ عشري بلا أصفار زائدة («1500.000» ← «1500»). */
const norm = (value) => {
  if (value === null || value === undefined) return value;
  const text = String(value);
  return text.includes('.') ? text.replace(/0+$/u, '').replace(/\.$/u, '') : text;
};

export default async function (t, db) {
  await db.setToday(TODAY, () => scenario(t, db));
}

async function scenario(t, db) {
  const G = await makeOrg(db, {
    name: 'مراجعة المرتجع',
    id,
    phone,
    roles: [
      ['owner', 'owner'],
      ['manager', 'manager'],
      ['accountant', 'accountant'],
    ],
  });
  const { users: U, org } = G;
  const one = async (user, sql, params) => {
    const result = await call(db, user, sql, params);
    if (!result.ok) throw new Error(`${sql}: ${result.code} ${result.hint}`);
    return result.value;
  };
  const scalar = async (sql, params) => (await db.admin(sql, params)).rows[0]?.v ?? null;
  const W = Object.fromEntries((await db.admin('select kind, id from public.warehouses where org_id = $1', [org])).rows.map((r) => [r.kind, r.id]));
  const item = (name) => one(U.owner, "insert into public.items (name, kind, base_unit) values ($1, 'feed', 'kg') returning id", [name]);
  const I = {
    race: await item('علف السباق م'),
    snap: await item('علف اللقطة م'),
    refund: await item('علف الردّ م'),
    counted: await item('علف الجرد م'),
    fix: await item('علف التصحيح م'),
    left: await item('علف الباقي م'),
    paid: await item('علف المدفوع م'),
    day: await item('علف اليوم م'),
    credit: await item('علف الطرح م'),
    keep: await item('علف الباقي في الدفعة م'),
    consume: await item('علف السحب م'),
  };
  await postedOpening(db, U.owner, W.feed, day(-5), [
    { item: I.race, qty: 100, value: '60000.00' },
    { item: I.snap, qty: 100, value: '60000.00' },
    { item: I.refund, qty: 100, value: '60000.00' },
    { item: I.counted, qty: 100, value: '30000.00' },
    { item: I.fix, qty: 100, value: '50000.00' },
    { item: I.left, qty: 100, value: '50000.00' },
    { item: I.paid, qty: 100, value: '50000.00' },
    { item: I.day, qty: 100, value: '50000.00' },
    { item: I.credit, qty: 100, value: '60000.00' },
    { item: I.keep, qty: 100, value: '50000.00' },
    { item: I.consume, qty: 5, value: '3000.00' },
  ]);
  const party = (name) => one(U.owner, 'insert into public.parties (name, is_customer) values ($1, true) returning id', [name]);
  const P = { a: await party('زبون المراجعة أ'), b: await party('زبون المراجعة ب'), c: await party('زبون المراجعة ج'), d: await party('زبون المراجعة د') };
  const box = (name, kind) => one(U.owner, 'insert into public.cash_accounts (name, kind) values ($1, $2) returning id', [name, kind]);
  const BX = { cash: await box('صندوق المراجعة', 'cash'), bank: await box('مصرف المراجعة', 'bank'), held: await box('صندوق محجوز', 'cash') };

  const line = (itemId, qty, price) => ({ line_id: uid(), item_id: itemId, unit_id: null, qty: String(qty), unit_price: String(price), discount: '0' });
  const leg = (boxId, amount) => ({ leg_id: uid(), cash_account_id: boxId, amount: String(amount) });
  const saleArgs = (o) => [o.ref ?? uid(), o.sale ?? uid(), o.wh === undefined ? W.feed : o.wh, o.party === undefined ? P.a : o.party, o.on ?? TODAY,
    JSON.stringify(o.lines), o.discount ?? 0, JSON.stringify(o.payments ?? []), o.note ?? null];
  const invoice = async (o) => {
    o.sale = o.sale ?? uid();
    o.ref = o.ref ?? uid();
    const result = await call(db, U.owner, V2, saleArgs(o));
    if (!result.ok) throw new Error(`فاتورة: ${result.code} ${result.hint}`);
    o.result = result.value;
    o.doc = result.value.doc_no;
    o.l = o.lines.map((x) => x.line_id);
    return o;
  };
  const rl = (saleLine, qty, amount, left) => ({ id: uid(), sale_line_id: saleLine, qty: String(qty), amount: String(amount), ...(left === undefined ? {} : { left: String(left) }) });
  const rf = (boxId, amount) => ({ id: uid(), cash_account_id: boxId, amount: String(amount) });
  const retArgs = (o) => [o.ref ?? uid(), o.id ?? uid(), o.sale, o.on ?? TODAY, JSON.stringify(o.lines ?? []), JSON.stringify(o.refunds ?? []), o.note ?? null];
  const corrArgs = (o) => [o.ref ?? uid(), o.old, o.reason ?? null, o.sale === undefined ? uid() : o.sale, o.wh === undefined ? W.feed : o.wh,
    o.party === undefined ? P.a : o.party, o.on ?? TODAY, JSON.stringify(o.lines ?? []), o.discount ?? 0, JSON.stringify(o.payments ?? []), o.note ?? null];
  const read = async (user, sql, params) => {
    const result = await call(db, user, sql, params, { commit: false });
    if (!result.ok) throw new Error(`${sql}: ${result.code} ${result.hint}`);
    return result.value;
  };
  const detail = (sale) => read(U.owner, DT, [sale]);
  const verifyMap = async (q, fn) => Object.fromEntries((await q(`select check_name, violations::int as v from public.${fn}()`)).rows.map((r) => [r.check_name, r.v]));
  const shown = (r) => (r.ok ? 'ok' : r.code ?? r.error);

  // ── DB-C3) التصحيح إلى «زبون نقديّ» وأوّل بيع نقديّ في المنشأة معاً: صندوق محجوز في جلسة ثالثة يثبّت الترتيب (التصحيح يمسك رصيد المادّة وينتظر
  //    الصندوق، والبيع ينشئ الحساب النقديّ وينتظر الرصيد)؛ قبل الإصلاح كان record_sale_v2 داخل التصحيح ينتظر إدراج البيع للحساب النقديّ: تقافل.
  {
    const walkBefore = await scalar("select count(*)::int as v from public.parties where org_id = $1 and system_kind = 'walk_in'", [org]);
    const O = await invoice({ party: P.d, lines: [line(I.race, 1, '600')] });
    const hold = await db.session(U.owner, { role: 'postgres' });
    const a = await db.session(U.owner);
    const b = await db.session(U.manager);
    let out;
    try {
      await hold.run('select id from public.cash_accounts where id = $1 for update', [BX.held]);
      const pa = a.run(CS, corrArgs({ old: O.sale, party: null, lines: [line(I.race, 1, '600')], payments: [leg(BX.held, 600)] }));
      const sa = await db.settle(pa, a.pid);
      const pb = b.run(V2, saleArgs({ party: null, lines: [line(I.race, 1, '600')], payments: [leg(BX.bank, 600)] }));
      const sb = await db.settle(pb, b.pid);
      await hold.rollback();
      // التصحيح يُثبَّت أوّلاً: البيع النقديّ ينتظر إدراجه لحساب «زبون نقديّ» حتى يُثبَّت (لا قفلاً يمسكه التصحيح).
      const ra = await pa;
      await a.commit();
      const rb = await pb;
      await b.commit();
      out = { walkBefore, sa, sb, correction: shown(ra), walkInSale: shown(rb) };
    } finally {
      await hold.rollback();
      await a.rollback();
      await b.rollback();
    }
    t.same(out, { walkBefore: 0, sa: 'blocked', sb: 'blocked', correction: 'ok', walkInSale: 'ok' },
      'DB-C3: التصحيح إلى «زبون نقديّ» وأوّل بيع نقديّ معاً: كلاهما يُحفظ بلا تقافل (الحساب النقديّ يُنشأ قبل أقفال التصحيح)');
  }

  // ── DB-P1) لقطة الباقي: مرتجع، ثانٍ، إلغاء الأوّل، ثالث — كلّ لقطة = سطر البيع − ما رجع قبله ولم يُلغَ قبله؛ وضابطها مساعد يتجاهل ما رجع من قبل ───────
  {
    const S = await invoice({ party: P.a, on: day(-2), lines: [line(I.snap, 10, '10000')] });
    const r1 = { id: uid(), sale: S.sale, lines: [rl(S.l[0], 3, 30000)] };
    await one(U.owner, SR, retArgs(r1));
    await one(U.owner, SR, retArgs({ sale: S.sale, lines: [rl(S.l[0], 3, 30000)] }));
    await one(U.owner, VR, [r1.id, 'مرتجع خاطئ', uid()]);
    await one(U.owner, SR, retArgs({ sale: S.sale, lines: [rl(S.l[0], 2, 20000)] }));
    const snaps = (await db.admin(`select trim_scale(y.left_unit_qty)::text as u, y.left_net::text as n, y.left_cost::text as c
      from public.sales_return_lines y join public.sales_returns h on h.id = y.return_id where h.sale_id = $1 order by h.doc_no`, [S.sale])).rows.map((r) => [r.u, r.n, r.c]);
    t.same(snaps, [['10', '100000', '6000.00'], ['7', '70000', '4200.00'], ['7', '70000', '4200.00']],
      'DB-P1: اللقطات 10 ثمّ 7 ثمّ 7 (الثالث بعد إلغاء الأوّل: يُطرح الثاني وحده)');
    const real = await db.asService((q) => verifyMap(q, 'verify_sale_returns'));
    t.same(real.return_snapshots, 0, 'DB-P1: return_snapshots صفر على لقطات صحيحة (ومنها لقطة بعد إلغاء مرتجع سابق)');
    // الضابط: مساعد «الباقي» ينسى ما رجع من قبل (تطبيق بديل معقول)، فالمرتجع الثاني يُقيَّم من السطر كلّه: 42,857 بدل 30,000.
    const S2 = await invoice({ party: P.a, on: day(-2), lines: [line(I.snap, 10, '10000')] });
    const caught = await mutant(db, U.owner, [['private.sale_line_left(uuid)', [['l.line_total - r.am', 'l.line_total'], ['c.cost - r.co', 'c.cost']]]], async ({ oq, attempt }) => {
      const first = await attempt(U.owner, async (q) => (await q(SR, retArgs({ sale: S2.sale, lines: [rl(S2.l[0], 3, 30000)] }))).rows[0].v.total);
      const second = await attempt(U.owner, async (q) => (await q(SR, retArgs({ sale: S2.sale, lines: [rl(S2.l[0], 3, 42857)] }))).rows[0].v.total);
      return { first: first.ok ? first.value : first.code, second: second.ok ? second.value : second.code, map: await verifyMap(oq, 'verify_sale_returns') };
    });
    t.same([caught.first, caught.second, caught.map.return_snapshots], ['30000', '42857', 1],
      `DB-P1: ضابط return_snapshots يمسك مرتجعاً ثانياً قيّمه مساعدٌ نسي ما رجع (${JSON.stringify(caught.map)})`);
  }

  // ── DB-P2) ساقُ ردٍّ لزبون باسمه أُلغيت من كشفه (void_party_payment، E44): المال رجع للصندوق، فكلّ قارئ يعدّ الساق الحيّة وحدها ──────────────────
  {
    const S = await invoice({ party: P.b, lines: [line(I.refund, 10, '10000')] });
    const R = { id: uid(), sale: S.sale, lines: [rl(S.l[0], 2, 20000)], refunds: [rf(BX.cash, 5000)] };
    await one(U.owner, SR, retArgs(R));
    const payout = await scalar('select payout_entry_id as v from public.sales_return_refunds where return_id = $1', [R.id]);
    await one(U.owner, VP, [payout, 'ردّ خاطئ', uid()]);
    const d = await read(U.owner, RD, [R.id]);
    const s = await detail(S.sale);
    const ov = await read(U.owner, OV, [TODAY, TODAY]);
    const row = ov.returns.find((r) => r.id === R.id);
    const liveSum = ov.returns.filter((r) => r.status === 'posted').reduce((sum, r) => sum + Number(r.refunded), 0);
    t.same([norm(d.refunded), norm(d.credited), d.refunds.map((g) => [norm(g.amount), g.reversed]), norm(s.returns.find((r) => r.id === R.id).refunded), norm(row.refunded)],
      ['0', '20000', [['5000', true]], '0', '0'],
      'DB-P2: الردّ الملغى من الكشف: المردود 0 والمطروح 20,000 في صفحة المرتجع، والساق «أُعيدت»، وصفر في الفاتورة وقائمة المبيعات');
    t.same(norm(ov.totals.returns.money.refunded), String(liveSum), 'DB-P2: مجموع المردود في قائمة المبيعات = مجموع الساقات الحيّة في صفوفها');
  }

  // ── DB-C1) can_void/void_block من فحوص void_sale نفسها وبترتيبها: (أ) جرد معتمد اليوم بعد بيع أمس، (ب) تسعير شراء سحب منه البيع ──────────────────
  {
    const C = await invoice({ party: P.c, on: day(-1), lines: [line(I.counted, 5, '400')] });
    const stock = await scalar('select trim_scale(qty)::text as v from public.stock_balances where item_id = $1 and warehouse_id = $2', [I.counted, W.feed]);
    const countId = await db.asUser(U.manager, async (q) => {
      const created = (await q('insert into public.stock_counts (warehouse_id, counted_on) values ($1, $2) returning id', [W.feed, TODAY])).rows[0].id;
      await q('insert into public.stock_count_lines (doc_id, item_id, counted_qty) values ($1, $2, $3)', [created, I.counted, stock]);
      return created;
    }, { commit: true });
    const countVersion = () => scalar('select version as v from public.stock_counts where id = $1', [countId]);
    await one(U.manager, 'select public.submit_count($1, $2, $3)', [countId, await countVersion(), uid()]);
    await one(U.manager, "select public.post_count($1, $2, public.preview_count($1) ->> 'plan', $3)", [countId, await countVersion(), uid()]);
    const d = await detail(C.sale);
    const v = await call(db, U.owner, VS, [C.sale, 'خطأ', uid()], { commit: false });
    const c = await call(db, U.owner, CS, corrArgs({ old: C.sale, party: P.c, lines: [line(I.counted, 5, '350')] }), { commit: false });
    const listed = (await read(U.owner, OV, [day(-1), day(-1)])).rows.find((x) => x.id === C.sale);
    t.same([d.can_void, d.void_block, shown(v), shown(c), listed.can_void], [false, 'count_superseded', 'count_superseded', 'count_superseded', false],
      'DB-C1 (أ): جرد معتمد بعد البيع: void_block = count_superseded كما يرفض void_sale وcorrect_sale، وقائمة المبيعات لا تعرض الإلغاء');

    const supplier = await one(U.owner, "insert into public.parties (name, is_supplier) values ('مورّد المراجعة', true) returning id");
    const priced = await item('نخالة المراجعة');
    const buyLine = uid();
    await one(U.owner, "select public.record_purchase($1, $2, $3, $4, $5, $6, $7, null, null, 'credit', null, $8) as v", [uid(), uid(), buyLine, priced, supplier, day(-2), 100, W.feed]);
    const Y = await invoice({ party: P.c, on: day(-1), lines: [line(priced, 10, '400')] });
    const before = await detail(Y.sale);
    await one(U.owner, 'select public.price_purchase($1, $2, 300, null) as v', [uid(), buyLine]);
    const after = await detail(Y.sale);
    const v2 = await call(db, U.owner, VS, [Y.sale, 'خطأ', uid()], { commit: false });
    t.same([before.can_void, after.can_void, after.void_block, shown(v2)], [true, false, 'lot_consumed', 'lot_consumed'],
      'DB-C1 (ب): شراء بلا سعر سحب منه البيع ثمّ «أكمل السعر»: void_block = lot_consumed كما يرفض void_sale');
  }

  // ── DB-C2) إعادة التصحيح بمرجعه بعد أن أُلغيت الجديدة، أو صُحّحت هي: id_conflict يسمّي ما جرى، لا «حُفظ» لفاتورة ملغاة ─────────────────────
  {
    const O = await invoice({ party: P.a, lines: [line(I.fix, 2, '600')] });
    const corr = { ref: uid(), old: O.sale, sale: uid(), party: P.a, lines: [line(I.fix, 2, '550')] };
    const N = await one(U.owner, CS, corrArgs(corr));
    await one(U.owner, VS, [corr.sale, 'فاتورة خاطئة', uid()]);
    const again = await call(db, U.owner, CS, corrArgs(corr));
    t.same([shown(again), again.hint?.includes(N.sale.doc_no) ?? false, again.hint?.includes(O.doc) ?? false], ['id_conflict', true, true],
      `DB-C2: إعادة التصحيح بعد إلغاء الجديدة id_conflict يسمّي القديمة والجديدة (${again.hint ?? ''})`);

    const O3 = await invoice({ party: P.a, lines: [line(I.fix, 3, '600')] });
    const c1 = { ref: uid(), old: O3.sale, sale: uid(), party: P.a, lines: [line(I.fix, 3, '550')] };
    const N1 = await one(U.owner, CS, corrArgs(c1));
    const N2 = await one(U.owner, CS, corrArgs({ old: c1.sale, party: P.a, lines: [line(I.fix, 3, '500')] }));
    const again1 = await call(db, U.owner, CS, corrArgs(c1));
    t.same([shown(again1), again1.hint?.includes(N1.sale.doc_no) ?? false, again1.hint?.includes(N2.sale.doc_no) ?? false], ['id_conflict', true, true],
      `DB-C2: إعادة التصحيح بعد تصحيح الجديدة id_conflict يسمّي الجديدة ومن صحّحها (${again1.hint ?? ''})`);
    const stillSame = await call(db, U.owner, CS, corrArgs(c1));
    t.same(shown(stillSame), 'id_conflict', 'DB-C2: والإعادة الثانية بالجواب نفسه');
  }

  // ── DB-C4) الباقي الذي رأته الشاشة: قرأت 10 كغم وسعر الكيلو ثابت، ثمّ سُجّل مرتجع آخر؛ المبلغ نفسه لكنّ الباقي تغيّر ─────────────────────────
  {
    const S = await invoice({ party: P.d, lines: [line(I.left, 10, '600')] });
    const seen = norm((await detail(S.sale)).lines[0].left.unit_qty);
    await one(U.manager, SR, retArgs({ sale: S.sale, lines: [rl(S.l[0], 3, 1800, seen)] }));
    const stale = await call(db, U.accountant, SR, retArgs({ sale: S.sale, lines: [rl(S.l[0], 3, 1800, seen)] }));
    t.same([seen, shown(stale), stale.hint?.includes('7') ?? false], ['10', 'stale_return', true],
      `DB-C4: الشاشة رأت الباقي 10 ثمّ رجع 3 من جهاز آخر: stale_return يقول الباقي الآن (${stale.hint ?? ''})`);
    const legacy = await call(db, U.accountant, SR, retArgs({ sale: S.sale, lines: [rl(S.l[0], 1, 600)] }));
    const current = await call(db, U.accountant, SR, retArgs({ sale: S.sale, lines: [rl(S.l[0], 1, 600, 6)] }));
    t.same([shown(legacy), shown(current)], ['ok', 'ok'], 'DB-C4: بلا left (الواجهة المنشورة) يُقبل كما كان، وبالباقي الحاليّ يُقبل');
    const bad = await call(db, U.accountant, SR, retArgs({ sale: S.sale, lines: [{ ...rl(S.l[0], 1, 600), left: 'عشرة' }] }));
    t.same(shown(bad), 'bad_lines', 'DB-C4: left غير رقم bad_lines');

    // وتحت الأقفال: شاشتان قرأتا الباقي نفسه، والثانية تنتظر الأولى ثمّ ترى مرتجعها.
    const S2 = await invoice({ party: P.d, lines: [line(I.left, 10, '600')] });
    const a = await db.session(U.manager);
    const b = await db.session(U.accountant);
    let out;
    try {
      const ra = await a.run(SR, retArgs({ sale: S2.sale, lines: [rl(S2.l[0], 1, 600, '10')] }));
      const pb = b.run(SR, retArgs({ sale: S2.sale, lines: [rl(S2.l[0], 1, 600, '10')] }));
      const sb = await db.settle(pb, b.pid);
      await a.commit();
      const rb = await pb;
      await b.rollback();
      out = { a: shown(ra), sb, b: shown(rb) };
    } finally {
      await a.rollback();
      await b.rollback();
    }
    t.same(out, { a: 'ok', sb: 'blocked', b: 'stale_return' }, 'DB-C4: شاشتان رأتا الباقي 10: الثانية تنتظر الأولى ثمّ stale_return (لا مرتجعان للكيس نفسه)');
  }

  // ── DB-M1) تصحيح فاتورة دُفع منها عند البيع إلى زبون غير من دفع: paid_party_change. قبله: ج باسمه مدفوعة ← نقديّ «نقداً كلّه» يزيد الصندوق مرّتين
  //    ويُبقي لج رصيداً؛ ونقديّ ← أ بلا ساق ينقص الصندوق بما قُبض فعلاً ويجعل أ مديناً به. يبقى مقبولاً: الزبون نفسه، والنقديّ للنقديّ، وغير المدفوعة،
  //    والمدفوعة بعد إلغاء دفعتها من كشف من دفعها.
  {
    const corr = (o) => call(db, U.owner, CS, corrArgs(o), { commit: false });
    const O1 = await invoice({ party: P.c, lines: [line(I.paid, 1, '600')], payments: [leg(BX.cash, 600)] });
    const O3 = await invoice({ party: null, lines: [line(I.paid, 1, '300')], payments: [leg(BX.cash, 300)] });
    const O4 = await invoice({ party: P.c, lines: [line(I.paid, 1, '600')] });
    const O5 = await invoice({ party: P.c, lines: [line(I.paid, 1, '600')], payments: [leg(BX.cash, 600)] });
    await one(U.owner, VP, [(await detail(O5.sale)).payments[0].payment_entry_id, 'دفعة سُجّلت لغير صاحبها', uid()]);
    const cases = {
      toWalkIn: await corr({ old: O1.sale, party: null, lines: [line(I.paid, 1, '600')], payments: [leg(BX.cash, 600)] }),
      toOther: await corr({ old: O1.sale, party: P.a, lines: [line(I.paid, 1, '600')] }),
      fromWalkIn: await corr({ old: O3.sale, party: P.a, lines: [line(I.paid, 1, '300')] }),
      same: await corr({ old: O1.sale, party: P.c, lines: [line(I.paid, 1, '550')] }),
      walkToWalk: await corr({ old: O3.sale, party: null, lines: [line(I.paid, 1, '250')], payments: [leg(BX.cash, 250)] }),
      unpaid: await corr({ old: O4.sale, party: P.a, lines: [line(I.paid, 1, '600')] }),
      legVoided: await corr({ old: O5.sale, party: P.a, lines: [line(I.paid, 1, '600')], payments: [leg(BX.cash, 600)] }),
    };
    t.same(Object.fromEntries(Object.entries(cases).map(([key, r]) => [key, shown(r)])),
      { toWalkIn: 'paid_party_change', toOther: 'paid_party_change', fromWalkIn: 'paid_party_change', same: 'ok', walkToWalk: 'ok', unpaid: 'ok', legVoided: 'ok' },
      'DB-M1: تغيير الزبون على فاتورة دُفع منها عند البيع يُرفض، والزبون نفسه والنقديّ للنقديّ وغير المدفوعة والمدفوعة بعد إلغاء دفعتها تُقبل');
    t.ok([cases.toOther.hint, cases.toWalkIn.hint].every((h) => h?.includes(O1.doc) && h.includes('زبون المراجعة ج') && h.includes('600')) && cases.fromWalkIn.hint?.includes(O3.doc),
      `DB-M1: الجملة تسمّي الفاتورة ومن دفع والمبلغ (${cases.toOther.hint ?? ''} | ${cases.fromWalkIn.hint ?? ''})`);
  }

  // ── DB-M2) تصحيحٌ بيوم الفاتورة القديمة (السعر وحده): لا يتغيّر رصيد أيّ يوم مضى. قبله: القديمة على يومها وعكسها اليوم، فأيّام ما بينهما تعدّ البيع
  //    مرّتين (95 ← 90). القديمة المصحَّحة وعكسها يغيبان من الرصيد اليوميّ ودفتر المادّة كإلغاء في يومه، وفي «الملغى» يظهران بلا أثر على الرصيد.
  {
    const DS = 'select public.day_balance_sections($1) as v';
    const DBAL = 'select public.day_balance(null, $1, $2) as v';
    const IL = 'select public.item_ledger($1, $2, $3, $4) as v';
    const O = await invoice({ party: P.a, on: day(-2), lines: [line(I.day, 5, '600')] });
    const qtyOn = async (on) => {
      const sections = await read(U.owner, DS, [on]);
      const row = sections.sections.flatMap((x) => x.rows).find((r) => r.item_id === I.day);
      const single = await read(U.owner, DBAL, [on, W.feed]);
      return [norm(row.qty), norm(single.rows.find((r) => r.item_id === I.day).qty)];
    };
    const days = [day(-2), day(-1), TODAY];
    const before = [];
    for (const d of days) before.push(await qtyOn(d));
    await one(U.owner, CS, corrArgs({ old: O.sale, party: P.a, on: day(-2), lines: [line(I.day, 5, '550')] }));
    const after = [];
    for (const d of days) after.push(await qtyOn(d));
    t.same({ before, after }, { before: [['95', '95'], ['95', '95'], ['95', '95']], after: [['95', '95'], ['95', '95'], ['95', '95']] },
      'DB-M2: تصحيح السعر بيوم القديمة لا يغيّر رصيد أيّ يوم في «الرصيد اليوميّ» (القسمان والتصنيف)');
    const ledger = async (voided) => {
      const l = await read(U.owner, IL, [I.day, W.feed, `${TODAY.slice(0, 8)}01`, voided]);
      return { rows: l.rows.filter((r) => r.kind === 'sale').map((r) => [r.on, norm(r.out), norm(r.in), norm(r.balance), r.voided, r.reversal]),
        totals: [norm(l.in_total), norm(l.out_total), norm(l.closing)] };
    };
    t.same(await ledger(false), { rows: [[day(-2), '5', null, '95', false, false]], totals: ['100', '5', '95'] },
      'DB-M2: دفتر المادّة: الجديدة وحدها في يومها، والمجاميع بلا القديمة وعكسها');
    t.same(await ledger(true), { rows: [[day(-2), '5', null, '100', true, false], [day(-2), '5', null, '95', false, false], [TODAY, null, '5', '95', false, true]],
      totals: ['100', '5', '95'] }, 'DB-M2: دفتر المادّة بالملغى: القديمة وعكسها سطران بلا أثر على الرصيد ولا المجاميع (والرصيد بالملغى وبدونه سواء)');
  }

  // ── SA-1) ما طرحته المرتجعات من دين الفاتورة (return_credit، لصفحة الفاتورة): «دُفع» = المجموع − الباقي − هذا، فلا يُعدّ الطرح دفعاً ─────────
  //    (أ) دين 100,000 ومرتجعه 20,000؛ (ب) دُفع 50,000 ومرتجع 60,000 (50,000 عليها و10,000 رصيد)؛ (ج) مدفوعة ومرتجعها يُردّ نقداً؛ (د) مرتجع فاتورة
  //    مدفوعة بلا ردّ يُطرح من أقدم فاتورة مفتوحة للزبون (القاعدة 27)، فهي «طرحه مرتجع» لا «دُفع»؛ (هـ) إلغاء المرتجع يعيده صفراً.
  {
    const pe = await party('زبون الطرح هـ');
    const pf = await party('زبون الطرح و');
    const pg = await party('زبون الطرح ز');
    const ph = await party('زبون الطرح ح');
    // صفحة الفاتورة (sale_detail) وصفّها في قائمة المبيعات (sales_overview) بالرقم نفسه.
    const view = async (sale) => {
      const d = await detail(sale);
      const row = (await read(U.owner, OV, [day(-1), TODAY])).rows.find((r) => r.id === sale);
      return [norm(d.total), norm(d.open), norm(d.return_credit), norm(row.return_credit)];
    };
    const A1 = await invoice({ party: pe, lines: [line(I.keep, 10, '10000')] });
    const RA = { id: uid(), sale: A1.sale, lines: [rl(A1.l[0], 2, 20000)] };
    await one(U.owner, SR, retArgs(RA));
    const B1 = await invoice({ party: pf, lines: [line(I.credit, 10, '10000')], payments: [leg(BX.cash, 50000)] });
    await one(U.owner, SR, retArgs({ sale: B1.sale, lines: [rl(B1.l[0], 6, 60000)] }));
    const C1 = await invoice({ party: pg, lines: [line(I.credit, 10, '10000')], payments: [leg(BX.cash, 100000)] });
    await one(U.owner, SR, retArgs({ sale: C1.sale, lines: [rl(C1.l[0], 2, 20000)], refunds: [rf(BX.cash, 20000)] }));
    const D1 = await invoice({ party: ph, on: day(-1), lines: [line(I.credit, 10, '10000')] });
    const D2 = await invoice({ party: ph, lines: [line(I.credit, 1, '10000')], payments: [leg(BX.cash, 10000)] });
    await one(U.owner, SR, retArgs({ sale: D2.sale, lines: [rl(D2.l[0], 1, 10000)] }));
    t.same({ a: await view(A1.sale), b: await view(B1.sale), c: await view(C1.sale), d1: await view(D1.sale), d2: await view(D2.sale) },
      { a: ['100000', '80000', '20000', '20000'], b: ['100000', '0', '50000', '50000'], c: ['100000', '0', '0', '0'], d1: ['100000', '90000', '10000', '10000'],
        d2: ['10000', '0', '0', '0'] },
      'SA-1: return_credit = ما طرحته المرتجعات من الفاتورة (مرتجعها أو مرتجع غيرها بالقاعدة 27)، والردّ النقديّ لا يُطرح منها');
    await one(U.owner, VR, [RA.id, 'مرتجع خاطئ', uid()]);
    t.same(await view(A1.sale), ['100000', '100000', '0', '0'], 'SA-1: إلغاء المرتجع يعيد ما طرحه صفراً والباقي كما كان');
  }

  // ── SA-2) void_doc (لصفحة المرتجع): المستند الذي يمنع إلغاء المرتجع كما يسمّيه void_sale_return — أوّل سطر بترتيبه سُحب من دفعته، وآخر سحب حيّ منها.
  //    دفعة الأصل نفدت بالبيع، فدفعة الرجوع وحدها تُسحب منها الفاتورتان بعده (بلا تعادل FIFO). السطر الأوّل لم يُسحب منه، فالجواب من الثاني.
  {
    const pz = await party('زبون السحب ط');
    const S = await invoice({ party: pz, on: day(-1), lines: [line(I.keep, 5, '600'), line(I.consume, 5, '600')] });
    const R = { id: uid(), sale: S.sale, lines: [rl(S.l[0], 2, 1200), rl(S.l[1], 2, 1200)] };
    await one(U.owner, SR, retArgs(R));
    const doc = async () => {
      const d = await read(U.owner, RD, [R.id]);
      return [d.can_void, d.void_block, d.void_doc];
    };
    const fresh = await doc();
    const G1 = await invoice({ party: pz, lines: [line(I.consume, 1, '600')] });
    const G2 = await invoice({ party: pz, lines: [line(I.consume, 1, '600')] });
    const both = await doc();
    const refused = await call(db, U.owner, VR, [R.id, 'مرتجع خاطئ', uid()], { commit: false });
    await one(U.owner, VS, [G2.sale, 'فاتورة خاطئة', uid()]);
    const one1 = await doc();
    await one(U.owner, VS, [G1.sale, 'فاتورة خاطئة', uid()]);
    const none = await doc();
    t.same({ fresh, both, one1, none, refused: [shown(refused), refused.hint?.includes(G2.doc) ?? false] }, {
      fresh: [true, null, null],
      both: [false, 'lot_consumed', { id: G2.sale, kind: 'sale', label: G2.doc }],
      one1: [false, 'lot_consumed', { id: G1.sale, kind: 'sale', label: G1.doc }],
      none: [true, null, null],
      refused: ['lot_consumed', true],
    }, 'SA-2: void_doc يسمّي آخر فاتورة حيّة سحبت من دفعة الرجوع (كما يرفض void_sale_return)، وبعد إلغائها التي قبلها، ثمّ لا شيء');
  }

  // ── الثوابت كلّها صفر بعد كلّ ما سبق ─────────────────────────────────────────────────────────────────────────────────────
  const fns = (await db.admin("select p.proname as name from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname like 'verify\\_%'"))
    .rows.map((r) => r.name).sort();
  const bad = {};
  for (const fn of fns) {
    for (const [check, v] of Object.entries(await db.asService((q) => verifyMap(q, fn)))) if (v !== 0) bad[`${fn}.${check}`] = v;
  }
  t.same(bad, {}, 'الثوابت كلّها صفر بعد شواهد المراجعة');
}
