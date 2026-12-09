// «أقسام الحسابات» (0044): المراجعة العدائيّة الثانية (2026-12-09، أربع زوايا على ea05594)، ملاحظات القاعدة كلّ واحدة بفحص فشل قبل إصلاحها:
//   • DB-W1: الأرشفة تُقرأ بعد قفل الجهة. أرشفةٌ ضدّ فتح حساب وسطر «باقٍ» وسطر بالدولار ورصيد سابق بالدولار ونقل بالدينار (بجلستين: الكاتب ينتظر
//     قفل الجهة الذي يأخذه محفّز الأرشفة، ثمّ يقرؤها مؤرشفة party_archived)؛ وكان يكتب على جهةٍ مؤرشفة رصيداً أو «باقياً» أو حساباً.
//   • DB-R2: لا تُؤرشف جهة لها «باقٍ» حيّ (party_has_pending بجملتها، وبالترتيب المعاكس في السباق)، وبعد إلغائه تُؤرشف؛ وcan_price لا يعرض «سعّر»
//     لسطر جهةٍ مؤرشفة (فحص الكاتب نفسه).
//   • DB-W2: الإعادة بالمرجع بعد الإلغاء id_conflict بجملة تسمّي الإلغاء (السطر والتسعير والنقل والقبض والصرف والرصيد السابق بالدولار)، وبلا إلغاء
//     الجواب نفسه (درس 2026-11-15).
//   • DB-W5: المعرّف نفسه بمرجعين معاً id_reused لا 23505 خام (السطر على جهة واحدة وعلى جهتين، والنقل، والقبض والرصيد السابق بالدولار).
//   • DB-W4 وDB-R1: إلغاء سطر بيض ملأ خانة التسويق وحده يفرغها (لا صفر)، والجزء اليدويّ يبقى؛ فيُعدَّل تسكين الوجبة بعد يومه، والثابت الرابع لا يعدّ
//     السطر الملغى قبل التسكين؛ وdelete_flock يسمّي «بيع بيض في «الحسابات»» لا جملة المفتاح الأجنبيّ العامّة.
//   • UIF-5: price_on لصفّ «الباقي» = يوم القيد الذي يكتبه التسعير (يومه، أو اليوم إن قُفل أو مضت عليه أكثر من سبعة أيّام)؛ وsection_accounts.today.
// منشأة هذا الملفّ: المعرّفات d4444300 والهواتف 96477044443.
import { OTHER_VERIFIES, SQL, TODAY, VERIFY_ZERO, lineArgs } from './account-sections-kit.mjs';
import { call, makeOrg, uid } from './ledger-kit.mjs';
import { mutant } from './purchase-kit.mjs';
import { race } from './shared.mjs';

const DAY_MS = 86400000;
const day = (n) => new Date(Date.parse(`${TODAY}T00:00:00Z`) + n * DAY_MS).toISOString().slice(0, 10);
const dmy = (iso) => iso.split('-').reverse().join('/');
const id = (n) => `d4444300-0000-4000-8000-${String(n).padStart(12, '0')}`;
const phone = (n) => `96477044443${String(n).padStart(2, '0')}`;
const ARCHIVE = 'update public.parties set archived_at = now() where id = $1 returning id as v';

export default async function (t, db) {
  await db.setToday(TODAY, () => scenario(t, db));
}

async function scenario(t, db) {
  const G = await makeOrg(db, { name: 'منشأة مراجعة الأقسام', id, phone, roles: [['owner', 'owner'], ['accountant', 'accountant']] });
  const { users: U, divisions: D, org } = G;
  const run = async (sql, params, user = U.owner) => {
    const result = await call(db, user, sql, params);
    return result.ok ? result.value : { code: result.code, hint: result.hint };
  };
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
  const section = async (name, fn) => {
    try {
      await fn();
    } catch (error) {
      t.ok(false, `${name}: رمى ${error.stack ?? error.message}`);
    }
  };
  const verifyOf = async (fn) => Object.fromEntries((await db.admin(`select check_name, violations::int as v from public.${fn}()`)).rows.map((r) => [r.check_name, r.v]));
  const zeros = async (label) => {
    const got = { verify_account_sections: await verifyOf('verify_account_sections') };
    for (const fn of OTHER_VERIFIES) got[fn] = Object.entries(await verifyOf(fn)).filter(([, n]) => n !== 0).map(([k, n]) => `${k}=${n}`);
    t.same(got, { verify_account_sections: VERIFY_ZERO, ...Object.fromEntries(OTHER_VERIFIES.map((fn) => [fn, []])) }, `${label}: الثوابت صفر`);
  };
  const party = (name) => must('insert into public.parties (name, is_customer, is_supplier) values ($1, true, true) returning id', [name]);
  const outcome = (r) => [r.first, r.state, r.second];

  // ── ١) DB-W1: أرشفةٌ ثمّ كاتب: ينتظر الكاتب قفل الجهة (يأخذه محفّز الأرشفة) ثمّ يقرؤها مؤرشفة ─────────────────────────────
  await section('archive-race', async () => {
    const A = {
      open: await party('جهة تُؤرشف قبل فتح حسابها'),
      pending: await party('جهة تُؤرشف قبل «باقٍ»'),
      usdLine: await party('شركة دولار تُؤرشف قبل سطر'),
      usdOpening: await party('شركة دولار تُؤرشف قبل رصيد سابق'),
      from: await party('جهة تُؤرشف قبل نقل منها'),
      to: await party('جهة يُنقل إليها'),
    };
    await must(SQL.open, [uid(), A.usdLine, 'medicine', 'USD']);
    await must(SQL.open, [uid(), A.usdOpening, 'medicine', 'USD']);
    await must(SQL.open, [uid(), A.from, 'chicks', 'IQD']);
    await must(SQL.open, [uid(), A.to, 'chicks', 'IQD']);
    const archivedFirst = async (who, writer) => outcome(await race(db, { user: U.owner, sql: ARCHIVE, params: [who] }, { user: U.accountant, ...writer }));
    const got = {
      open: await archivedFirst(A.open, { sql: SQL.open, params: [uid(), A.open, 'chicks', 'IQD'] }),
      pending: await archivedFirst(A.pending, { sql: SQL.line, params: lineArgs({ party: A.pending, section: 'chicks', unit: 'chick', qty: 10 }) }),
      usdLine: await archivedFirst(A.usdLine, { sql: SQL.line, params: lineArgs({ party: A.usdLine, section: 'medicine', amount: 100, currency: 'USD' }) }),
      usdOpening: await archivedFirst(A.usdOpening, { sql: SQL.opening, params: [uid(), uid(), A.usdOpening, 'medicine', 777, day(-3)] }),
      transfer: await archivedFirst(A.from, { sql: SQL.transfer, params: [uid(), uid(), A.from, 'chicks', A.to, 'chicks', 5000, TODAY, null, 'IQD'] }),
    };
    const refused = ['ok', 'blocked', 'party_archived'];
    t.same(got, { open: refused, pending: refused, usdLine: refused, usdOpening: refused, transfer: refused },
      'DB-W1: الأرشفة ثمّ فتح حساب أو «باقٍ» أو سطر دولار أو رصيد سابق بالدولار أو نقل: الكاتب ينتظر قفل الجهة ثمّ party_archived');
    const left = (await db.admin(`select
        (select count(*)::int from public.account_lines where org_id = $1 and party_id = any ($2)) as lines,
        (select count(*)::int from public.fx_entries where org_id = $1 and party_id = any ($2)) as fx,
        (select count(*)::int from public.party_entries where org_id = $1 and party_id = any ($2)) as iqd,
        (select count(*)::int from public.party_accounts where org_id = $1 and party_id = $3) as opened`,
    [org, [A.pending, A.usdLine, A.usdOpening, A.from, A.to], A.open])).rows[0];
    t.same(left, { lines: 0, fx: 0, iqd: 0, opened: 0 }, 'DB-W1: لا سطر ولا قيد ولا حساب كُتب على جهةٍ أُرشفت قبله');

    // DB-R2: «باقٍ» ثمّ أرشفة: الأرشفة تنتظر قفل الجهة ثمّ ترى «الباقي» فترفض؛ وبالتتابع جملتها، وبعد إلغائه تُؤرشف.
    const Q = await party('جهة بباقٍ ثمّ تُؤرشف');
    const pendingId = uid();
    const r = await race(db, { user: U.accountant, sql: SQL.line, params: lineArgs({ id: pendingId, party: Q, section: 'chicks', unit: 'chick', on: day(-2), qty: 20 }) },
      { user: U.owner, sql: ARCHIVE, params: [Q] });
    t.same(outcome(r), ['ok', 'blocked', 'party_has_pending'], 'DB-R2: «باقٍ» ثمّ أرشفة: الأرشفة تنتظر قفل الجهة ثمّ party_has_pending');
    t.same(await run(ARCHIVE, [Q]), {
      code: 'party_has_pending',
      hint: `للجهة «جهة بباقٍ ثمّ تُؤرشف» سطرٌ باقٍ بلا سعر في «الأفراخ» يوم ${dmy(day(-2))}، فلا تُؤرشف حتى يُسعَّر أو يُلغى من ورقة حسابها.`,
    }, 'DB-R2: أرشفة جهة لها «باقٍ» حيّ ترفض بجملة تسمّي القسم واليوم');
    await must(SQL.voidLine, [uid(), pendingId, 'لم يُبع']);
    t.eq(await run(ARCHIVE, [Q]), Q, 'DB-R2: بعد إلغاء «الباقي» تُؤرشف الجهة (رصيدها صفر)');

    // can_price من فحوص الكاتب: سطر «باقٍ» لجهةٍ مؤرشفة (حالٌ لا يصنعها المحفّز الآن، فيُكتب بلا المحفّز داخل معاملة ترجع) بلا «سعّر».
    const archivedPending = await mutant(db, U.owner, [], async ({ oq, attempt }) => {
      const Z = (await oq("insert into public.parties (org_id, name, is_customer, is_supplier) values ($1, 'جهة مؤرشفة ببقاء', true, true) returning id", [org])).rows[0].id;
      const made = await attempt(U.owner, async (q) => (await q(SQL.line, lineArgs({ party: Z, section: 'chicks', unit: 'chick', qty: 3 }))).rows[0].v);
      await oq('alter table public.parties disable trigger parties_usd_archive');
      await oq('update public.parties set archived_at = now() where id = $1', [Z]);
      const sheet = await attempt(U.owner, async (q) => (await q(SQL.sheet, [Z, 'chicks', null])).rows[0].v);
      const row = sheet.value?.rows?.find((x) => x.line);
      return [made.ok, sheet.value?.party?.archived, row?.line?.can_price, row?.line?.can_void];
    });
    t.same(archivedPending, [true, true, false, true], 'DB-R2: سطر «باقٍ» لجهةٍ مؤرشفة: can_price = false (التسعير يرفضها)، والإلغاء يبقى');
    await zeros('الأرشفة ضدّ الكتّاب');
  });

  // ── ٢) DB-W2: الإعادة بالمرجع بعد الإلغاء تعارضٌ يسمّيه، وبلا إلغاء الجواب نفسه ─────────────────────────────────────
  await section('retry-after-void', async () => {
    const P = { line: await party('جهة الإعادة بعد الإلغاء'), to: await party('جهة النقل المعاد'), usd: await party('شركة الإعادة بالدولار') };
    await must(SQL.open, [uid(), P.to, 'chicks', 'IQD']);
    await must(SQL.open, [uid(), P.usd, 'medicine', 'USD']);
    const retried = async (sql, params, voidIt) => {
      const first = await must(sql, params);
      const again = await must(sql, params);
      await voidIt();
      return [JSON.stringify(again) === JSON.stringify(first), await run(sql, params)];
    };
    const line = lineArgs({ party: P.line, section: 'chicks', unit: 'chick', qty: 10, price: 1000 });
    const pendingId = uid();
    await must(SQL.line, lineArgs({ id: pendingId, party: P.line, section: 'chicks', unit: 'chick', qty: 4 }));
    const price = [uid(), pendingId, 1, 500, null];
    const transfer = [uid(), uid(), P.line, 'chicks', P.to, 'chicks', 1000, TODAY, null, 'IQD'];
    const receive = [uid(), uid(), P.usd, 'medicine', -1, 50, TODAY, null];
    const pay = [uid(), uid(), P.usd, 'medicine', 1, 20, TODAY, null];
    const opening = [uid(), uid(), P.usd, 'medicine', 30, day(-3)];
    const got = {
      line: await retried(SQL.line, line, () => must(SQL.voidLine, [uid(), line[1], 'خطأ'])),
      price: await retried(SQL.price, price, () => must(SQL.voidLine, [uid(), pendingId, 'خطأ'])),
      transfer: await retried(SQL.transfer, transfer, () => must(SQL.voidTransfer, [uid(), transfer[1], 'خطأ'])),
      receive: await retried(SQL.pay, receive, () => must(SQL.voidFx, [uid(), receive[1], 'خطأ'])),
      pay: await retried(SQL.pay, pay, () => must(SQL.voidFx, [uid(), pay[1], 'خطأ'])),
      opening: await retried(SQL.opening, opening, () => must(SQL.voidFx, [uid(), opening[1], 'خطأ'])),
    };
    const conflict = (hint) => [true, { code: 'id_conflict', hint }];
    t.same(got, {
      line: conflict('سُجّل هذا السطر من قبل ثمّ أُلغي. سجّل سطراً جديداً إن لزم.'),
      price: conflict('سُعّر هذا السطر من قبل ثمّ أُلغي. حدّث الورقة لترى ما سُجّل.'),
      transfer: conflict('سُجّل هذا النقل من قبل ثمّ أُلغي. سجّل نقلاً جديداً إن لزم.'),
      receive: conflict('سُجّل هذا القبض من قبل ثمّ أُلغي. سجّل قبضاً جديداً إن لزم.'),
      pay: conflict('سُجّل هذا الصرف من قبل ثمّ أُلغي. سجّل صرفاً جديداً إن لزم.'),
      opening: conflict('سُجّل هذا الرصيد السابق من قبل ثمّ أُلغي. سجّل الصحيح من «رصيد سابق» إن لزم.'),
    }, 'DB-W2: الإعادة بالمرجع قبل الإلغاء الجواب نفسه، وبعده id_conflict بجملة تسمّي الإلغاء (السطر والتسعير والنقل والقبض والصرف والرصيد السابق)');
    await zeros('الإعادة بعد الإلغاء');
  });

  // ── ٣) DB-W5: المعرّف نفسه بمرجعين معاً: الثاني ينتظر ثمّ id_reused (لا 23505 خام) ───────────────────────────────────
  await section('same-id-race', async () => {
    const P = { a: await party('جهة المعرّف أ'), b: await party('جهة المعرّف ب'), c: await party('جهة المعرّف ج'), d: await party('جهة المعرّف د'),
      usdA: await party('شركة المعرّف أ'), usdB: await party('شركة المعرّف ب') };
    for (const who of [P.a, P.b, P.c, P.d]) await must(SQL.open, [uid(), who, 'chicks', 'IQD']);
    for (const who of [P.usdA, P.usdB]) await must(SQL.open, [uid(), who, 'medicine', 'USD']);
    const twice = async (first, second) => outcome(await race(db, { user: U.owner, ...first }, { user: U.accountant, ...second }));
    const chick = (lineId, who) => ({ sql: SQL.line, params: lineArgs({ id: lineId, party: who, section: 'chicks', unit: 'chick', qty: 1, price: 1000 }) });
    const [x1, x2, x3, x4, x5] = [uid(), uid(), uid(), uid(), uid()];
    const got = {
      sameParty: await twice(chick(x1, P.a), chick(x1, P.a)),
      twoParties: await twice(chick(x2, P.a), chick(x2, P.b)),
      transfer: await twice({ sql: SQL.transfer, params: [uid(), x3, P.a, 'chicks', P.b, 'chicks', 100, TODAY, null, 'IQD'] },
        { sql: SQL.transfer, params: [uid(), x3, P.c, 'chicks', P.d, 'chicks', 100, TODAY, null, 'IQD'] }),
      pay: await twice({ sql: SQL.pay, params: [uid(), x4, P.usdA, 'medicine', -1, 5, TODAY, null] }, { sql: SQL.pay, params: [uid(), x4, P.usdB, 'medicine', -1, 5, TODAY, null] }),
      opening: await twice({ sql: SQL.opening, params: [uid(), x5, P.usdA, 'medicine', 7, day(-3)] }, { sql: SQL.opening, params: [uid(), x5, P.usdB, 'medicine', 7, day(-3)] }),
    };
    const reused = ['ok', 'blocked', 'id_reused'];
    t.same(got, { sameParty: reused, twoParties: reused, transfer: reused, pay: reused, opening: reused },
      'DB-W5: المعرّف نفسه بمرجعين معاً (سطر على جهة وجهتين، ونقل، وقبض ورصيد سابق بالدولار): الثاني ينتظر ثمّ id_reused');
    await zeros('المعرّف المكرّر');
  });

  // ── ٤) DB-W4 وDB-R1: إلغاء سطر البيض يفرغ ما ملأه وحده، ثمّ يُعدَّل التسكين، والثابت صفر، وحذف الوجبة يسمّي البيع ──────────────
  await section('egg-void', async () => {
    const site = await must("insert into public.sites (division_id, name, kind) values ($1, 'حقل المراجعة', 'farm') returning id", [D.layer]);
    const hallA = await must("insert into public.halls (site_id, name) values ($1, 'قاعة البيع الملغى') returning id", [site]);
    const hallB = await must("insert into public.halls (site_id, name) values ($1, 'قاعة التسويق المختلط') returning id", [site]);
    const fA = (await must('select public.open_flock($1, $2, $3, 0, null, $4) as v', [hallA, day(-5), 1000, uid()])).flock_id;
    const fB = (await must('select public.open_flock($1, $2, $3, 0, null, $4) as v', [hallB, day(-5), 1000, uid()])).flock_id;
    const trader = await party('تاجر بيض المراجعة');
    const cell = async (flock, on) => (await db.admin('select eggs, account_eggs from public.flock_day_eggs_out where flock_id = $1 and on_date = $2', [flock, on])).rows[0] ?? null;
    const lineA = uid();
    await must(SQL.line, lineArgs({ id: lineA, party: trader, section: 'table_eggs', unit: 'egg', on: day(-3), qty: 360, price: 36000, halls: [{ flock: fA, eggs: 360 }] }));
    await must(SQL.voidLine, [uid(), lineA, 'بيع مكرّر']);
    await must('select public.set_flock_eggs_out($1, $2, $3, $4, $5) as v', [fB, day(-2), 100, null, uid()]);
    const lineB = uid();
    await must(SQL.line, lineArgs({ id: lineB, party: trader, section: 'table_eggs', unit: 'egg', on: day(-2), qty: 360, price: 36000, halls: [{ flock: fB, eggs: 360 }] }));
    const mixed = await cell(fB, day(-2));
    await must(SQL.voidLine, [uid(), lineB, 'بيع مكرّر']);
    t.same([await cell(fA, day(-3)), mixed, await cell(fB, day(-2))], [{ eggs: null, account_eggs: 0 }, { eggs: 460, account_eggs: 360 }, { eggs: 100, account_eggs: 0 }],
      'DB-W4: إلغاء سطر ملأ التسويق وحده يفرغ الخانة (لا صفر)، وفي خانة فيها تسويق يدويّ يبقى اليدويّ');
    const fv = (await db.admin('select version, placed_count from public.flocks where id = $1', [fA])).rows[0];
    const edited = await run('select public.edit_flock($1, $2, $3, $4, $5, $6, $7) as v', [fA, fv.version, day(-1), fv.placed_count, 0, null, uid()]);
    t.same([edited.changed ?? edited.code, edited.placed_on ?? edited.hint], [true, day(-1)], 'DB-W4: بعد إلغاء البيع يُعدَّل تسكين الوجبة إلى ما بعد يومه');
    await zeros('إلغاء سطر البيض ثمّ تعديل التسكين (DB-R1: الثابت الرابع لا يعدّ الملغى)');
    const after = (await db.admin('select version from public.flocks where id = $1', [fA])).rows[0];
    t.same(await run('select public.delete_flock($1, $2, $3) as v', [fA, after.version, uid()]), {
      code: 'flock_has_records',
      hint: 'لفوج «قاعة البيع الملغى» سجلّ (بيع بيض في «الحسابات»)، فلا يُحذف. إن كان التاريخ أو العدد غلطاً فاضغط «عدّل الفوج» وصحّحه.',
    }, 'DB-W4: حذف وجبة بيع من بيضها (ولو أُلغي البيع) يسمّي «بيع بيض في «الحسابات»» لا جملة المفتاح الأجنبيّ');
  });

  // ── ٥) UIF-5: price_on لكلّ «باقٍ» = يوم القيد الذي يكتبه التسعير؛ وsection_accounts.today يوم الخادم ─────────────────────────
  await section('price-on', async () => {
    const PP = await party('جهة يوم التسعير');
    const [near, far] = [uid(), uid()];
    await must(SQL.line, lineArgs({ id: near, party: PP, section: 'chicks', unit: 'chick', on: day(-1), qty: 5 }));
    await must(SQL.line, lineArgs({ id: far, party: PP, section: 'chicks', unit: 'chick', on: day(-6), qty: 7 }));
    const priceOn = (sheet) => Object.fromEntries((sheet?.rows ?? []).filter((r) => r.line).map((r) => [r.line.id, r.line.price_on ?? null]));
    const now = priceOn(await read(SQL.sheet, [PP, 'chicks', null]));
    const later = await db.setToday(day(2), async () => [priceOn(await read(SQL.sheet, [PP, 'chicks', null])), (await read(SQL.accounts, ['chicks', null])).today]);
    const locked = await mutant(db, U.owner, [], async ({ attempt }) => {
      const lock = await attempt(U.owner, async (q) => (await q('select public.set_period_lock($1) as v', [day(-1)])).rows[0].v);
      const sheet = await attempt(U.owner, async (q) => (await q(SQL.sheet, [PP, 'chicks', null])).rows[0].v);
      const priced = await attempt(U.owner, async (q) => (await q(SQL.price, [uid(), near, 1, 500, null])).rows[0].v);
      const after = await attempt(U.owner, async (q) => (await q(SQL.sheet, [PP, 'chicks', null])).rows[0].v);
      return [lock.ok, priceOn(sheet.value), priced.value?.line?.line?.priced_on ?? priced.code, priceOn(after.value)[near]];
    });
    // بترتيب الورقة (اليوم): الأبعد أوّلاً.
    t.same([now, later, locked, (await read(SQL.accounts, ['chicks', null])).today], [
      { [far]: day(-6), [near]: day(-1) },
      [{ [far]: day(2), [near]: day(-1) }, day(2)],
      [true, { [far]: TODAY, [near]: TODAY }, TODAY, null],
      TODAY,
    ], 'UIF-5: price_on يومُ «الباقي» ما لم يُقفل ولم تمضِ عليه سبعة أيّام، وإلّا اليوم؛ والتسعير يكتب القيد به؛ والمسعَّر بلا price_on؛ وsection_accounts.today يوم الخادم');
    await zeros('يوم التسعير');
  });
}
