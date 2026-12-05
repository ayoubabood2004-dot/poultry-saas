// «قاعة البيض كورقة الإكسل» (0042، العقد docs/plans/0042/contract-0042.md «القاعدة» أ–هـ وح؛ DECISIONS 2026-12-05): التسويق لكلّ (وجبة، يوم) —
// الجدول flock_day_eggs_out وكاتباه set_flock_eggs_out (مرآة set_flock_kerosene: saved | stale_eggs_out | parked) وadd_flock_eggs_out (مرآة add_flock_gas)،
// ورصيد البيض السابق على الوجبة (eggs_opening ونسخته، set_flock_eggs_opening: saved | stale_eggs_opening | parked)، ومفاتيح hall_sheet الجديدة
// (live_start وeggs_out وeggs_out_version وeggs_balance لكلّ يوم، وtotals.eggs_out وeggs_broken، وsummary.eggs_*، وmonths) وflock_summary (eggs_broken_today
// وeggs_out_today ونسخته وeggs_balance)، والحرّاس (edit_flock وflock_activity_after وdelete_flock تسمّي «تسويق» و«التسويق» و«رصيد البيض السابق»)، والثابت
// verify_flock_eggs وشقّ sheet_totals الجديد في verify_hall_sheet، وملفّ التراجع. منشأة هذا الملفّ: المعرّفات d4242000 والهواتف 96477042420.
// البذرة (اليوم المثبَّت 2026-12-03): «حقل البيض» بخمس قاعات — «قاعة البيض 1» (1,000 دجاجة قبل 20 يوماً: عيّنة الورقة بإنتاج ستّة أيّام بمكسور ومشروخ
// ونافق ومستبعد، وتسويق بالكتابة والإضافة ويوم مُسح، ورصيد سابق، وغاز وكاز وعلف، عبر شهرين)، و«قاعة البيض 2» (500 قبل عشرة أيّام: أوّل سجلّ لها تسويق قبل
// ثلاثة أيّام، ورصيدها سالب)، و«قاعة البيض 3» (300 قبل 40 يوماً، بإنتاج قبل ثلاثة أيّام وتسويق قبل يومين؛ والفترة مقفلة حتى 30 يوماً مضت فأيّامها الأولى
// وحدها داخلها: الركن المحفوظ من الطابور)، و«قاعة البيض 4» (200 قبل 12 يوماً، لا شيء عليها إلّا تسويق قبل ثلاثة أيّام)، و«قاعة البيض 5» (400 قبل عشرة
// أيّام، للسباق)؛ و«حقل اللحم» بـ«قاعة اللحم» (500 قبل عشرة أيّام). ودورة البيّاض لا تُغلق اليوم (close_flock يرفضها close_layer_later: «يأتي مع بيع الدجاج
// المستبعد»)، فالوجبة المغلقة وحارس الإغلاق داخل معاملة ترجع بجسم close_flock الحقيقيّ بلا هذا الحاجز وحده (UNGATED_CLOSE): الحال التي يصنعها إغلاق البيّاض
// حين يأتي؛ وما يراه المستخدم اليوم من الحارس هو أقدم يوم إغلاق في flock_close_form. والطفرات داخل معاملة صاحب الجداول ترجع: كلّ قاعدة مكسورة يمسكها
// فحصها، وكلّ فحص في الثابت يمسكه جسم مكسور يكتب خرقه بنفسه (لا صفّ مكتوب باليد).
// وعيّنات القاعدة الحقيقية للشاشات: EGGS_SAMPLES_OUT=<مسار ملفّ> يكتبها فيه، وEGGS_MUTANTS_OUT=<مسار ملفّ> نتيجة كلّ طفرة.
import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { call, makeOrg, uid } from './ledger-kit.mjs';
import { mutant } from './purchase-kit.mjs';
import { race } from './shared.mjs';
import { postedOpening } from './stock-kit.mjs';

const DIR = path.dirname(fileURLToPath(import.meta.url));
const MIGRATIONS = path.join(DIR, '..', 'migrations');
const TODAY = '2026-12-03';
const DAY_MS = 86400000;
const day = (n) => new Date(Date.parse(`${TODAY}T00:00:00Z`) + n * DAY_MS).toISOString().slice(0, 10);
const dmy = (iso) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}`;
const id = (n) => `d4242000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const phone = (n) => `96477042420${String(n).padStart(2, '0')}`;

const OUT = 'select public.set_flock_eggs_out($1, $2, $3, $4, $5, $6) as v';
const ADD = 'select public.add_flock_eggs_out($1, $2, $3, $4, $5) as v';
const OPENING = 'select public.set_flock_eggs_opening($1, $2, $3, $4, $5) as v';
const GAS = 'select public.set_flock_gas($1, $2, $3, $4, $5, $6) as v';
const KEROSENE = 'select public.set_flock_kerosene($1, $2, $3, $4, $5, $6) as v';
const DAY = 'select public.save_flock_day($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15) as v';
const SEND = 'select public.send_flock_feed($1, $2, $3, $4, $5, $6, $7) as v';
const SHEET = 'select public.hall_sheet($1) as v';
const SUMMARY = 'select private.flock_summary(f) as v from public.flocks f where f.id = $1';
const DECIDE = 'select public.decide_flock_reject($1, $2, $3) as v';
const EDIT = 'select public.edit_flock($1, (select version from public.flocks where id = $1), $2, $3, 0, null, $4) as v';
const DELETE = 'select public.delete_flock($1, (select version from public.flocks where id = $1), $2) as v';
const PLAN = "select public.flock_close_form($1) ->> 'plan' as v";
const EARLIEST = "select public.flock_close_form($1) ->> 'earliest_on' as v";
const CLOSE = "select public.close_flock($1, $2, $3, $4, $5, 0, '[]'::jsonb, 'بيعت', '[]'::jsonb, null, $6) as v";
const ACTIVITY = 'select a.what, a.on_date::text as on from public.flocks f cross join lateral private.flock_activity_after(f, $2) as a where f.id = $1';
const LOCK = 'select public.set_period_lock($1) as v';
const SIG = {
  out: 'public.set_flock_eggs_out(uuid, date, integer, bigint, uuid, boolean)',
  add: 'public.add_flock_eggs_out(uuid, date, integer, uuid, boolean)',
  opening: 'public.set_flock_eggs_opening(uuid, integer, bigint, uuid, boolean)',
  sheet: 'public.hall_sheet(uuid)',
  summary: 'private.flock_summary(public.flocks)',
  edit: 'public.edit_flock(uuid, integer, date, integer, integer, text, uuid, integer[])',
  activity: 'private.flock_activity_after(public.flocks, date)',
  deleteFlock: 'public.delete_flock(uuid, integer, uuid)',
  inScopeSite: 'public.in_scope_site(uuid)',
  check: 'private.flock_day_check(public.flocks, date)',
  verify: 'public.verify_flock_eggs()',
  close: 'public.close_flock(uuid, uuid, uuid, date, integer, integer, jsonb, text, jsonb, text, text)',
};
// close_flock (0039) بلا حاجز البيّاض وحده: إغلاق دورة البيّاض كما سيكون حين يأتي، داخل معاملة ترجع.
const UNGATED_CLOSE = [SIG.close, [[
  "  if f.kind <> 'broiler' then\n    raise exception 'close_layer_later' using hint = 'إغلاق دورة البيّاض يأتي مع بيع الدجاج المستبعد.';\n  end if;\n", '']]];
const VERIFY_ZERO = {
  eggs_out_days: 0, eggs_out_versions: 0, eggs_out_hall: 0, eggs_out_layer: 0, eggs_opening_layer: 0,
  sheet_eggs_days: 0, sheet_eggs_totals: 0, sheet_eggs_months: 0, summary_eggs_balance: 0,
};
const SHEET_ZERO = { for_day_range: 0, gas_days: 0, gas_versions: 0, gas_hall: 0, sheet_totals: 0, sheet_feed_by_day: 0, sheet_fcr_final: 0 };

const outParams = (k) => [k.flock, k.on === undefined ? TODAY : k.on, k.eggs ?? null, k.base ?? null, k.ref ?? uid(), k.queued ?? false];
const addParams = (a) => [a.flock, a.on === undefined ? TODAY : a.on, a.add ?? null, a.ref ?? uid(), a.queued ?? false];
const openingParams = (o) => [o.flock, o.eggs ?? null, o.base ?? null, o.ref ?? uid(), o.queued ?? false];
const gasParams = (g) => [g.flock, g.on === undefined ? TODAY : g.on, g.n ?? null, g.base ?? null, g.ref ?? uid(), g.queued ?? false];
const keroseneParams = (k) => [k.flock, k.on === undefined ? TODAY : k.on, k.liters ?? null, k.base ?? null, k.ref ?? uid(), k.queued ?? false];
const dayParams = (d) => [d.flock, d.on === undefined ? TODAY : d.on, d.dead ?? null, d.culled ?? null, null, null, null, null, d.eggs ?? null, d.cracked ?? null,
  d.broken ?? null, d.note ?? null, d.base ?? null, d.ref ?? uid(), d.queued ?? false];

const sorted = (v) => (Array.isArray(v) ? v.map(sorted) : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, sorted(v[k])])) : v ?? null);
const omit = (o, ...keys) => Object.fromEntries(Object.entries(o ?? {}).filter(([k]) => !keys.includes(k)));
const pick = (o, keys) => Object.fromEntries(keys.map((k) => [k, o?.[k] ?? null]));
const canonRows = (rows) => rows.map((r) => JSON.stringify(sorted(r))).sort();

// عيّنة «قاعة البيض 1» كما تُكتب في الملفّ (القيم الأخيرة): الإنتاج والتسويق [البيض، النسخة] والرصيد السابق. منها يُحسب ما تعرضه الورقة لكلّ يوم مستقلّاً.
const PLACED = { on: day(-20), count: 1000 };
const PROD = {
  [day(-19)]: { dead: 2, eggs: 700, cracked: 10, broken: 5 },
  [day(-12)]: { dead: 0, culled: 1, eggs: 750, broken: 20 },
  [day(-4)]: { dead: 1, eggs: 800, broken: 8 },
  [day(-2)]: { dead: 1, eggs: 820, cracked: 4, broken: 6 },
  [day(-1)]: { eggs: 810 },
  [TODAY]: { eggs: 805, broken: 3 },
};
const FINAL_OUT = { [day(-18)]: [650, 2], [day(-6)]: [null, 2], [day(-3)]: [700, 2], [day(-1)]: [1000, 1], [TODAY]: [500, 1] };
const FINAL_OPENING = [2400, 4];
const MONTHS = [
  { month: '2026-11', from: day(-20), to: day(-3), days: 18, dead: 4, gas: 2, kerosene: 40, feed_kg: '200.500', live_start: 1000, live_end: 996,
    eggs_total: 2250, eggs_broken: 33, eggs_out: 1350, eggs_balance_start: 2400, eggs_balance_end: 3267 },
  { month: '2026-12', from: day(-2), to: TODAY, days: 3, dead: 1, gas: 0, kerosene: 0, feed_kg: '0.000', live_start: 996, live_end: 995,
    eggs_total: 2435, eggs_broken: 9, eggs_out: 1500, eggs_balance_start: 3267, eggs_balance_end: 4193 },
];
const DAY_KEYS = ['on', 'dead', 'live_start', 'live_end', 'eggs_total', 'eggs_cracked', 'eggs_broken', 'eggs_out', 'eggs_out_version', 'eggs_balance'];
const expectedDays = () => {
  const rows = [];
  let live = PLACED.count;
  let balance = FINAL_OPENING[0];
  for (let n = -20; n <= 0; n += 1) {
    const on = day(n);
    const p = PROD[on];
    const o = FINAL_OUT[on];
    const loss = p ? (p.dead ?? 0) + (p.culled ?? 0) : 0;
    const start = live;
    live -= loss;
    balance += (p?.eggs ?? 0) - (p?.broken ?? 0) - (o?.[0] ?? 0);
    rows.push({ on, dead: p ? loss : null, live_start: start, live_end: live, eggs_total: p?.eggs ?? null, eggs_cracked: p?.cracked ?? null,
      eggs_broken: p?.broken ?? null, eggs_out: o ? o[0] : null, eggs_out_version: o ? o[1] : null, eggs_balance: balance });
  }
  return rows;
};

// أجزاء الأجسام الحقيقية التي تكسرها الطفرات (كلّ مرساة مرّة واحدة بالضبط في تعريفها، purchase-kit).
const KIND_BLOCK = "  if f.kind <> 'layer' then\n    raise exception 'eggs_on_broiler' using hint = 'هذه وجبة لحم، والتسويق ورصيد البيض لوجبات البيّاض وحدها.';\n  end if;\n";
const ANCHOR = {
  dayCheck: '  perform private.flock_day_check(f, p_on);\n',
  insertValues: '    values (f.org_id, f.id, f.hall_id, f.site_id, f.division_id, p_on, p_eggs, 1)\n',
  sameValue: '  if (k.id is null and p_eggs is null) or (k.id is not null and k.eggs is not distinct from p_eggs) then',
  versionCheck: '  if p_expected_version is distinct from k.version then',
  bounds: '  if p_eggs < 0 or p_eggs > 10000000 then',
  futureBlock: "  if p_on > v_today then\n    raise exception 'date_in_future' using hint = format('يوم %s لم يأتِ بعد؛ يُكتب التسويق لليوم %s أو لما قبله من أيّام الوجبة.', to_char(p_on, 'DD/MM/YYYY'), to_char(v_today, 'DD/MM/YYYY'));\n  end if;\n",
  parkKey: "      md5('eggs_out:' || coalesce(auth.uid()::text, '') || ':' || f.id::text || ':' || to_char(p_on, 'YYYY-MM-DD'))::uuid)\n    on conflict (org_id, visit_id) where visit_id is not null do update",
  parkVersion: '          version = public.flock_day_rejects.version + 1, decision = null',
  parkDecision: 'version = public.flock_day_rejects.version + 1, decision = null, decided_by = null, decided_at = null;',
  addBounds: '  if p_add is null or p_add < 1 or p_add > 10000000 then',
  addOver: '  if coalesce(k.eggs, 0) + p_add > 10000000 then',
  addUpdate: 'set eggs = coalesce(x.eggs, 0) + p_add, version = x.version + 1',
  addParkKey: "md5('eggs_out_add:' || p_client_ref::text)::uuid)",
  addPayload: "jsonb_build_object('eggs_out_add', p_add)",
  openingPlaced: '  if f.placed_on is null then\n',
  openingLock: "    when v_lock is not null and f.placed_on <= v_lock then 'period_locked' end;",
  openingParkDay: "f.placed_on, p_client_ref, jsonb_build_object('eggs_opening', p_eggs)",
  openingDayCheck: '  perform private.flock_day_check(f, f.placed_on);\n',
  openingSame: '  if f.eggs_opening is not distinct from p_eggs then',
  openingVersion: '  if coalesce(p_expected_version, 0) is distinct from f.eggs_opening_version then',
  openingUpdate: '  update public.flocks x set eggs_opening = p_eggs, eggs_opening_version = x.eggs_opening_version + 1\n',
  sheetOutCols: '      eo.eggs as eggs_out, eo.version as eggs_out_version,\n',
  sheetOutJoin: 'left join public.flock_day_eggs_out eo on eo.org_id = f.org_id and eo.flock_id = f.id and eo.on_date = g.d',
  sheetLiveWindow: '        over (order by y.d rows between unbounded preceding and 1 preceding), 0) as live_start,',
  sheetBalance: "      coalesce(f.eggs_opening, 0) + sum(coalesce(y.eggs_total, 0) - coalesce(y.eggs_broken, 0) - coalesce(y.eggs_out, 0))\n        over (order by y.d rows unbounded preceding) as eggs_balance,",
  sheetTotalsOut: "'eggs_out', case when f.kind = 'layer' then coalesce(sum(z.eggs_out), 0)::bigint end,",
  sheetTotalsBroken: "'eggs_broken', case when f.kind = 'layer' then coalesce(sum(z.eggs_broken), 0)::bigint end,",
  monthsLiveStart: '(array_agg(w.live_start order by w.d))[1] as live_start',
  monthsEggsStart: '(array_agg(w.eggs_start order by w.d))[1] as eggs_start',
  monthsDead: 'coalesce(sum(w.dead + w.culled), 0)::bigint as dead',
  summaryEo: 'select * into eo from public.flock_day_eggs_out x where x.org_id = f.org_id and x.flock_id = f.id and x.on_date = v_today;',
  summaryOpening: 'v_eggs_balance := coalesce(f.eggs_opening, 0)',
  summaryBroken: 'sum(coalesce(x.eggs_total, 0) - coalesce(x.eggs_broken, 0))',
  editLine: '      (select min(x.on_date) from public.flock_day_eggs_out x where x.org_id = f.org_id and x.flock_id = f.id and x.eggs is not null),\n',
  editFilter: 'x.flock_id = f.id and x.eggs is not null),\n',
  activityUnion: "    union all\n    -- 0042: التسويق المسجَّل.\n    select 'تسويق', e.on_date, 9 from public.flock_day_eggs_out e where e.org_id = f.org_id and e.flock_id = f.id and e.eggs is not null\n",
  activityFilter: 'e.flock_id = f.id and e.eggs is not null\n',
  deleteNaming: "  if exists (select 1 from public.flock_day_eggs_out x where x.org_id = f.org_id and x.flock_id = f.id and x.eggs is not null) then\n    v_has := v_has || 'التسويق'::text;\n  end if;\n",
  deleteNamingFilter: "x.flock_id = f.id and x.eggs is not null) then\n    v_has := v_has || 'التسويق'::text;",
  deleteOpening: "  if f.eggs_opening is not null then\n    v_has := v_has || 'رصيد البيض السابق'::text;\n  end if;\n",
  deleteOpeningCond: '  if f.eggs_opening is not null then\n',
  deleteCleared: '  delete from public.flock_day_eggs_out x where x.org_id = f.org_id and x.flock_id = f.id and x.eggs is null;\n',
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
    name: 'مزرعة البيض',
    id,
    phone,
    roles: [
      ['owner', 'owner'],
      ['manager', 'manager'],
      ['worker', 'hall_worker', ['layer']],
      ['viewer', 'viewer'],
    ],
  });
  const { users: U, divisions: D, org } = G;
  const one = async (user, sql, params) => {
    const result = await call(db, user, sql, params);
    if (!result.ok) throw new Error(`${sql}: ${result.code} ${result.hint}`);
    return result.value;
  };
  const code = (result) => (result.ok ? 'ok' : result.code);
  const out = (user, k, options) => call(db, user, OUT, outParams(k), options);
  const add = (user, a, options) => call(db, user, ADD, addParams(a), options);
  const opening = (user, o, options) => call(db, user, OPENING, openingParams(o), options);
  const sheet = async (flock, user = U.owner) => one(user, SHEET, [flock]);
  const summaryOf = async (flock) => (await db.admin(SUMMARY, [flock])).rows[0].v;
  const verifyOf = async (q) => Object.fromEntries((await q('select check_name, violations::int as v from public.verify_flock_eggs()')).rows.map((r) => [r.check_name, r.v]));
  const verifySheetOf = async (q) => Object.fromEntries((await q('select check_name, violations::int as v from public.verify_hall_sheet()')).rows.map((r) => [r.check_name, r.v]));
  const inside = async (attempt, user, sql, params) => {
    const result = await attempt(user, async (q) => (await q(sql, params)).rows[0].v);
    return result.ok ? result.value : { code: result.code, hint: result.hint };
  };
  const rowOf = (s, on) => s.days.find((d) => d.on === on);
  const outRow = async (flock, on) => (await db.admin('select eggs, version::int as version from public.flock_day_eggs_out where flock_id = $1 and on_date = $2', [flock, on])).rows[0] ?? null;
  const openingRow = async (flock) => (await db.admin('select eggs_opening as eggs, eggs_opening_version::int as version, version as flock_version from public.flocks where id = $1', [flock])).rows[0];
  const rejectRow = async (rejectId) => (await db.admin('select version, decision, payload from public.flock_day_rejects where id = $1', [rejectId])).rows[0];
  const rejectsOf = async (q, flock) => (await q("select payload, reason, version, on_date::text as on, visit_id is not null as keyed from public.flock_day_rejects where flock_id = $1", [flock])).rows;
  const bodyOf = (file, head) => {
    const text = readFileSync(path.join(MIGRATIONS, file), 'utf8');
    const start = text.indexOf(`create or replace function ${head}(`);
    return text.slice(start, text.indexOf('\n$$;', start) + 4);
  };

  // ── البذرة ─────────────────────────────────────────────────────────────────────────────────────────────────────
  const site = (division, name) => one(U.owner, "insert into public.sites (division_id, name, kind) values ($1, $2, 'farm') returning id", [D[division], name]);
  const S = { l: await site('layer', 'حقل البيض'), b: await site('broiler', 'حقل اللحم') };
  const hall = (siteId, name) => one(U.owner, 'insert into public.halls (site_id, name) values ($1, $2) returning id', [siteId, name]);
  const H = {
    a: await hall(S.l, 'قاعة البيض 1'), b: await hall(S.l, 'قاعة البيض 2'), c: await hall(S.l, 'قاعة البيض 3'), d: await hall(S.l, 'قاعة البيض 4'),
    e: await hall(S.l, 'قاعة البيض 5'), l: await hall(S.b, 'قاعة اللحم'),
  };
  const place = async (hallId, on, count) => (await one(U.owner, 'select public.open_flock($1, $2, $3, 0, null, $4) as v', [hallId, on, count, uid()])).flock_id;
  const F = {
    a: await place(H.a, PLACED.on, PLACED.count), b: await place(H.b, day(-10), 500), c: await place(H.c, day(-40), 300), d: await place(H.d, day(-12), 200),
    e: await place(H.e, day(-10), 400), l: await place(H.l, day(-10), 500),
  };
  // «قاعة البيض 1»: الإنتاج، والغاز والكاز والعلف (للأشهر)، وتسويق أمس. الحزمة قاعدة واحدة، وملفّات بعد هذا بيوم أقدم تقرأ ورقة البيّاض حتى يومها
  // هي (ويوم التسكين فيها دائماً): فالعلف كلّه يوم التسكين، إذ علفٌ بعد يومها خارج أيّامها يعدّه sheet_feed_by_day خرقاً (owner-day بـ2026-11-07، قبل
  // التسكين نفسه)؛ والكاز حتى day(-12) (2026-11-21) لا بعده، إذ كازٌ بعده يجعل verify_kerosene يقرأ ورقة بلا كاز في أيّامها (طفرة «مجموع كاز فارغ» في
  // hall-sections بـ2026-11-27).
  for (const [on, p] of Object.entries(PROD)) await one(U.owner, DAY, dayParams({ flock: F.a, on, ...p }));
  await one(U.owner, GAS, gasParams({ flock: F.a, on: day(-12), n: 2 }));
  await one(U.owner, KEROSENE, keroseneParams({ flock: F.a, on: day(-12), liters: 40 }));
  const W = Object.fromEntries((await db.admin("select kind, id from public.warehouses where org_id = $1 and kind = 'feed'", [org])).rows.map((r) => [r.kind, r.id]));
  const feedItem = await one(U.owner, "insert into public.items (name, kind, base_unit) values ('علف بيّاض', 'feed', 'kg') returning id");
  await postedOpening(db, U.owner, W.feed, day(-20), [{ item: feedItem, qty: 1000, value: '500000.00' }]);
  for (const qty of ['80.5', '120']) await one(U.owner, SEND, [uid(), uid(), uid(), F.a, feedItem, qty, PLACED.on]);
  await one(U.owner, OUT, outParams({ flock: F.a, on: day(-1), eggs: 1000 }));
  // «قاعة البيض 2»: أوّل سجلّ تسويق قبل ثلاثة أيّام (300)، ثمّ إنتاج 100 أوّل أمس: رصيد سالب.
  await one(U.owner, OUT, outParams({ flock: F.b, on: day(-3), eggs: 300 }));
  await one(U.owner, DAY, dayParams({ flock: F.b, on: day(-2), eggs: 100 }));
  // «قاعة البيض 3»: إنتاج قبل ثلاثة أيّام وتسويق قبل يومين (تُغلق قبل يومين داخل معاملة ترجع: الورقة حتى يوم إغلاقها برصيد 48).
  await one(U.owner, DAY, dayParams({ flock: F.c, on: day(-3), eggs: 250, broken: 2 }));
  await one(U.owner, OUT, outParams({ flock: F.c, on: day(-2), eggs: 200 }));
  // «قاعة البيض 4»: لا شيء إلّا تسويق قبل ثلاثة أيّام.
  await one(U.owner, OUT, outParams({ flock: F.d, on: day(-3), eggs: 30 }));
  // الفترة مقفلة حتى 30 يوماً مضت: أيّام «قاعة البيض 3» الأولى وحدها داخلها، وكلّ وجبة غيرها سُكّنت بعدها.
  await one(U.owner, LOCK, [day(-30)]);
  // إغلاق دورة بيّاض داخل معاملة طفرة فيها UNGATED_CLOSE: بالحيّ وبصمة ما نزل كما يقرؤهما نموذج الإغلاق.
  const closeIn = async (attempt, flock, on, live) => inside(attempt, U.owner, CLOSE, [uid(), uid(), flock, on, live, await inside(attempt, U.owner, PLAN, [flock])]);
  const parkedAs = (reason) => ({ status: 'parked', reason });
  // وجبة جديدة في «قاعة البيض 6» قبل ثلاثة أيّام داخل معاملة طفرة (للحذف).
  const freshFlock = async (attempt) => {
    const hallId = await inside(attempt, U.owner, "insert into public.halls (site_id, name) values ($1, 'قاعة البيض 6') returning id as v", [S.l]);
    return (await inside(attempt, U.owner, 'select public.open_flock($1, $2, 100, 0, null, $3) as v', [hallId, day(-3), uid()])).flock_id;
  };
  // وجبة بيّاض قيد التحضير (لا دالّة تكتبها) في «قاعة التحضير» داخل معاملة طفرة.
  const preparingFlock = async (oq, attempt) => {
    const hallId = await inside(attempt, U.owner, "insert into public.halls (site_id, name) values ($1, 'قاعة التحضير') returning id as v", [S.l]);
    return (await oq("insert into public.flocks (org_id, hall_id, site_id, division_id, kind, opened_on, status) values ($1, $2, $3, $4, 'layer', $5, 'preparing') returning id",
      [org, hallId, S.l, D.layer, day(-1)])).rows[0].id;
  };

  // ── ١) التسويق بالكتابة: الحفظ والنسخة ─────────────────────────────────────────────────────────────────────────────────
  await section('التسويق: الحفظ والنسخة', async () => {
    const ref1 = uid();
    const first = await out(U.owner, { flock: F.a, on: day(-18), eggs: 600, ref: ref1 });
    same(first.value, { status: 'saved', eggs_out: { on: day(-18), eggs: 600, version: 1 } }, 'أوّل تسويق ليوم: saved بالنسخة 1');
    samples.set_flock_eggs_out_saved = first.value;
    same((await out(U.owner, { flock: F.a, on: day(-18), eggs: 600, ref: ref1 })).value, first.value, 'الإعادة بالمرجع نفسه = الجواب الأوّل');
    same(code(await out(U.owner, { flock: F.a, on: day(-18), eggs: 999, ref: ref1 })), 'ref_reused', 'المرجع نفسه بقيمة أخرى ref_reused');
    same((await out(U.owner, { flock: F.a, on: day(-18), eggs: 600 })).value, { status: 'saved', eggs_out: { on: day(-18), eggs: 600, version: 1 } },
      'البيض نفسه بمرجع جديد ولو بلا نسخة: حُفظ بلا نسخة جديدة');
    same((await out(U.owner, { flock: F.a, on: day(-18), eggs: 650, base: 1 })).value, { status: 'saved', eggs_out: { on: day(-18), eggs: 650, version: 2 } },
      'التعديل بنسخته: النسخة 2');
    const stale = await out(U.worker, { flock: F.a, on: day(-18), eggs: 700, base: 1 });
    same(stale.value, { status: 'stale_eggs_out', server: { on: day(-18), eggs: 650, version: 2 } }, 'التعديل بنسخة قديمة: stale_eggs_out بما في الخادم');
    samples.set_flock_eggs_out_stale = stale.value;
    same((await out(U.owner, { flock: F.a, on: day(-18), eggs: 700 })).value?.status, 'stale_eggs_out', 'بلا نسخة وفي الخادم صفّ: stale_eggs_out');
    same(await outRow(F.a, day(-18)), { eggs: 650, version: 2 }, 'الرفضان لا يكتبان');
    await one(U.owner, OUT, outParams({ flock: F.a, on: day(-6), eggs: 90 }));
    same((await out(U.owner, { flock: F.a, on: day(-6), eggs: null, base: 1 })).value, { status: 'saved', eggs_out: { on: day(-6), eggs: null, version: 2 } },
      'المسح: بيض فارغ بنسخة أكبر');
    same((await out(U.owner, { flock: F.a, on: day(-6), eggs: null })).value, { status: 'saved', eggs_out: { on: day(-6), eggs: null, version: 2 } },
      'المسح مرّة ثانية: حُفظ بلا نسخة جديدة');
    same(await outRow(F.a, day(-6)), { eggs: null, version: 2 }, 'صفّ التسويق الممسوح باقٍ بنسخته (درس ABA)');
    same((await out(U.owner, { flock: F.a, on: day(-6), eggs: 95, base: 1 })).value, { status: 'stale_eggs_out', server: { on: day(-6), eggs: null, version: 2 } },
      'بعد المسح: نسخة ما قبله stale_eggs_out (لا ترجع النسخة)');
    same((await out(U.owner, { flock: F.a, on: day(-7), eggs: null })).value, { status: 'saved', eggs_out: { on: day(-7), eggs: null, version: null } },
      'مسح يوم بلا صفّ: حُفظ بلا كتابة');
    t.eq(await outRow(F.a, day(-7)), null, 'ولا صفّ له');
  });

  // ── ٢) التسويق بالإضافة (الجولة) ──────────────────────────────────────────────────────────────────────────────────────
  await section('التسويق: الإضافة', async () => {
    const refA = uid();
    const first = await add(U.owner, { flock: F.a, on: day(-3), add: 300, ref: refA });
    same(first.value, { status: 'saved', eggs_out: { on: day(-3), eggs: 300, version: 1 } }, 'أوّل إضافة ليوم بلا صفّ: تنشئه بالنسخة 1');
    same((await add(U.owner, { flock: F.a, on: day(-3), add: 300, ref: refA })).value, first.value, 'الإعادة بالمرجع نفسه = الجواب الأوّل (لا تُضاف مرّتين)');
    same(code(await add(U.owner, { flock: F.a, on: day(-3), add: 999, ref: refA })), 'ref_reused', 'المرجع نفسه بقيمة أخرى ref_reused');
    const second = await add(U.worker, { flock: F.a, on: day(-3), add: 400 });
    same(second.value, { status: 'saved', eggs_out: { on: day(-3), eggs: 700, version: 2 } }, 'إضافة ثانية بلا نسخة: تُضاف إلى المسجَّل (700) والنسخة 2');
    samples.add_flock_eggs_out_saved = second.value;
    same((await out(U.owner, { flock: F.a, on: day(-3), eggs: 700 })).value, { status: 'saved', eggs_out: { on: day(-3), eggs: 700, version: 2 } },
      'الكتابة بالمجموع نفسه بلا نسخة: حُفظت بلا نسخة جديدة');
    same((await out(U.owner, { flock: F.a, on: day(-3), eggs: 650, base: 1 })).value, { status: 'stale_eggs_out', server: { on: day(-3), eggs: 700, version: 2 } },
      'الكتابة بنسخة ما قبل الإضافة: stale_eggs_out (الإضافة تكبّر النسخة)');
    same((await add(U.owner, { flock: F.a, on: TODAY, add: 500 })).value, { status: 'saved', eggs_out: { on: TODAY, eggs: 500, version: 1 } }, 'تسويق اليوم من الجولة');
    same({
      zero: code(await add(U.owner, { flock: F.a, on: day(-8), add: 0 })),
      negative: code(await add(U.owner, { flock: F.a, on: day(-8), add: -1 })),
      empty: code(await add(U.owner, { flock: F.a, on: day(-8), add: null })),
      over: code(await add(U.owner, { flock: F.a, on: day(-8), add: 10000001 })),
      max: (await add(U.owner, { flock: F.a, on: day(-8), add: 10000000 }, { commit: false })).value,
      future: code(await add(U.owner, { flock: F.a, on: day(1), add: 1 })),
      before: code(await add(U.owner, { flock: F.a, on: day(-21), add: 1 })),
      locked: code(await add(U.owner, { flock: F.c, on: day(-35), add: 1 })),
      missing: code(await add(U.owner, { flock: id(999), on: day(-4), add: 1 })),
    }, {
      zero: 'bad_value', negative: 'bad_value', empty: 'bad_value', over: 'bad_value', max: { status: 'saved', eggs_out: { on: day(-8), eggs: 10000000, version: 1 } },
      future: 'date_in_future', before: 'before_placement', locked: 'period_locked', missing: 'flock_not_found',
    }, 'add_flock_eggs_out: الإضافة من 1 إلى 10,000,000، والرفوض بنداء مباشر');
    t.eq(await outRow(F.a, day(-8)), null, 'ولا صفّ من رفض أو من نداء رجعت معاملته');
    const bad = await add(U.owner, { flock: F.a, on: day(-8), add: 0 });
    t.ok(bad.hint.includes('المضاف') && bad.hint.includes('10,000,000'), `تلميح bad_value للإضافة يسمّيها وحدّها (${bad.hint})`);
    const future = await add(U.owner, { flock: F.a, on: day(1), add: 1 });
    t.ok(future.hint.includes('التسويق') && future.hint.includes(dmy(day(1))), `تلميح date_in_future للإضافة يسمّي التسويق واليوم (${future.hint})`);
    // مجموع اليوم لا يزيد على 10,000,000 (داخل معاملة ترجع)، والإضافة إلى صفّ ممسوح تبدأ من صفر.
    const limit = await mutant(db, U.owner, [], async ({ attempt }) => {
      await inside(attempt, U.owner, OUT, outParams({ flock: F.a, on: day(-9), eggs: 9999000 }));
      const over = await inside(attempt, U.owner, ADD, addParams({ flock: F.a, on: day(-9), add: 2000 }));
      const fits = await inside(attempt, U.owner, ADD, addParams({ flock: F.a, on: day(-9), add: 1000 }));
      const full = await inside(attempt, U.owner, ADD, addParams({ flock: F.a, on: day(-9), add: 1 }));
      await inside(attempt, U.owner, OUT, outParams({ flock: F.a, on: day(-10), eggs: 40 }));
      await inside(attempt, U.owner, OUT, outParams({ flock: F.a, on: day(-10), eggs: null, base: 1 }));
      const cleared = await inside(attempt, U.owner, ADD, addParams({ flock: F.a, on: day(-10), add: 15 }));
      return { over, fits, full, cleared };
    });
    samples.add_flock_eggs_out_over = limit.over;
    t.ok(limit.over?.code === 'eggs_out_over' && ['9,999,000', '2,000', '1,000', 'قاعة البيض 1', dmy(day(-9))].every((s) => limit.over.hint.includes(s)),
      `إضافة تتجاوز حدّ اليوم: eggs_out_over يسمّي المسجَّل والمضاف وما يتّسع له اليوم والقاعة واليوم (${limit.over?.code} ${limit.over?.hint})`);
    same(limit.fits, { status: 'saved', eggs_out: { on: day(-9), eggs: 10000000, version: 2 } }, 'وما يتّسع له اليوم يُضاف حتى الحدّ');
    t.ok(limit.full?.code === 'eggs_out_over' && limit.full.hint.includes('بلغ الحدّ'), `ويوم بلغ الحدّ لا يُضاف إليه (${limit.full?.code} ${limit.full?.hint})`);
    same(limit.cleared, { status: 'saved', eggs_out: { on: day(-10), eggs: 15, version: 3 } }, 'الإضافة إلى صفّ ممسوح تبدأ من صفر وتكبّر نسخته');
  });

  // ── ٣) رصيد البيض السابق ───────────────────────────────────────────────────────────────────────────────────────────
  await section('رصيد البيض السابق', async () => {
    const flockVersion = (await openingRow(F.a)).flock_version;
    const ref1 = uid();
    const first = await opening(U.owner, { flock: F.a, eggs: 2000, ref: ref1 });
    same(first.value, { status: 'saved', eggs_opening: { eggs: 2000, version: 1 } }, 'أوّل رصيد سابق بلا نسخة (الفارغ = صفر): saved بالنسخة 1');
    samples.set_flock_eggs_opening_saved = first.value;
    same((await opening(U.owner, { flock: F.a, eggs: 2000, ref: ref1 })).value, first.value, 'الإعادة بالمرجع نفسه = الجواب الأوّل');
    same(code(await opening(U.owner, { flock: F.a, eggs: 1, ref: ref1 })), 'ref_reused', 'المرجع نفسه بقيمة أخرى ref_reused');
    same((await opening(U.owner, { flock: F.a, eggs: 2000, base: 0 })).value, first.value, 'القيمة نفسها بنسخة قديمة: حُفظت بلا نسخة جديدة');
    const stale = await opening(U.worker, { flock: F.a, eggs: 2500, base: 0 });
    same(stale.value, { status: 'stale_eggs_opening', server: { eggs: 2000, version: 1 } }, 'قيمة أخرى بنسخة قديمة: stale_eggs_opening بما في الخادم');
    samples.set_flock_eggs_opening_stale = stale.value;
    same((await opening(U.owner, { flock: F.a, eggs: 2500 })).value?.status, 'stale_eggs_opening', 'وبلا نسخة بعد أن كُتب: stale_eggs_opening');
    same((await opening(U.owner, { flock: F.a, eggs: 2500, base: 1 })).value, { status: 'saved', eggs_opening: { eggs: 2500, version: 2 } }, 'التعديل بنسخته: النسخة 2');
    same((await opening(U.owner, { flock: F.a, eggs: null, base: 2 })).value, { status: 'saved', eggs_opening: { eggs: null, version: 3 } }, 'المسح: فارغ بنسخة أكبر');
    same((await opening(U.owner, { flock: F.a, eggs: 2400, base: 2 })).value, { status: 'stale_eggs_opening', server: { eggs: null, version: 3 } },
      'بعد المسح: نسخة ما قبله stale (لا ترجع النسخة)');
    same((await opening(U.owner, { flock: F.a, eggs: 2400, base: 3 })).value, { status: 'saved', eggs_opening: { eggs: 2400, version: 4 } }, 'ثمّ يُكتب بنسخته');
    same(await openingRow(F.a), { eggs: 2400, version: 4, flock_version: flockVersion }, 'الرصيد ونسخته على الوجبة، ونسخة الوجبة كما هي (نافذة «عدّل الفوج» لا تبطل)');
    same({
      negative: code(await opening(U.owner, { flock: F.a, eggs: -1, base: 4 })),
      over: code(await opening(U.owner, { flock: F.a, eggs: 10000001, base: 4 })),
      zero: (await opening(U.owner, { flock: F.a, eggs: 0, base: 4 }, { commit: false })).value,
      max: (await opening(U.owner, { flock: F.a, eggs: 10000000, base: 4 }, { commit: false })).value,
    }, {
      negative: 'bad_value', over: 'bad_value', zero: { status: 'saved', eggs_opening: { eggs: 0, version: 5 } }, max: { status: 'saved', eggs_opening: { eggs: 10000000, version: 5 } },
    }, 'حدّا الرصيد السابق: صفر و10,000,000 يُقبلان، و−1 و10,000,001 يُرفضان');
    const bad = await opening(U.owner, { flock: F.a, eggs: -1, base: 4 });
    t.ok(bad.hint.includes('رصيد البيض السابق') && bad.hint.includes('10,000,000'), `تلميح bad_value يسمّي الرصيد السابق وحدّه (${bad.hint})`);
    same(await openingRow(F.a), { eggs: 2400, version: 4, flock_version: flockVersion }, 'والرفوض لا تكتب');
  });

  // ── ٤) الرفوض بنداء مباشر: وجبة اللحم أوّلاً، ثمّ قاعدة اليوم ───────────────────────────────────────────────────────────────
  await section('الرفوض', async () => {
    const accepted = async (eggs) => (await out(U.owner, { flock: F.a, on: day(-8), eggs }, { commit: false })).value;
    same({
      over: code(await out(U.owner, { flock: F.a, on: day(-8), eggs: 10000001 })),
      negative: code(await out(U.owner, { flock: F.a, on: day(-8), eggs: -1 })),
      zero: await accepted(0),
      max: await accepted(10000000),
      future: code(await out(U.owner, { flock: F.a, on: day(1), eggs: 1 })),
      futureQueued: code(await out(U.owner, { flock: F.a, on: day(1), eggs: 1, queued: true })),
      before: code(await out(U.owner, { flock: F.a, on: day(-21), eggs: 1 })),
      beforeQueued: code(await out(U.owner, { flock: F.a, on: day(-21), eggs: 1, queued: true })),
      required: code(await out(U.owner, { flock: F.a, on: null, eggs: 1 })),
      infinite: code(await out(U.owner, { flock: F.a, on: 'infinity', eggs: 1 })),
      missing: code(await out(U.owner, { flock: id(999), on: day(-8), eggs: 1 })),
      missingQueued: code(await out(U.owner, { flock: id(999), on: day(-8), eggs: 1, queued: true })),
      locked: code(await out(U.owner, { flock: F.c, on: day(-35), eggs: 1 })),
      viewer: (await out(U.viewer, { flock: F.a, on: day(-8), eggs: 1 }, { commit: false })).value?.status,
      worker: (await out(U.worker, { flock: F.a, on: day(-8), eggs: 1 }, { commit: false })).value?.status,
      manager: (await out(U.manager, { flock: F.a, on: day(-8), eggs: 1 }, { commit: false })).value?.status,
    }, {
      over: 'bad_value', negative: 'bad_value', zero: { status: 'saved', eggs_out: { on: day(-8), eggs: 0, version: 1 } },
      max: { status: 'saved', eggs_out: { on: day(-8), eggs: 10000000, version: 1 } }, future: 'date_in_future', futureQueued: 'date_in_future',
      before: 'before_placement', beforeQueued: 'before_placement', required: 'date_required', infinite: 'date_required', missing: 'flock_not_found',
      missingQueued: 'flock_not_found', locked: 'period_locked', viewer: 'saved', worker: 'saved', manager: 'saved',
    }, 'set_flock_eggs_out: كلّ رمز رفض بنداء مباشر، وحدّا البيض، وكلّ عضو يكتب التسويق (0034)');
    t.eq(await outRow(F.a, day(-8)), null, 'ولا صفّ تسويق من رفض (ولا من نداء رجعت معاملته)');
    const bad = await out(U.owner, { flock: F.a, on: day(-8), eggs: 10000001 });
    t.ok(bad.hint.includes('التسويق') && bad.hint.includes('10,000,000'), `تلميح bad_value يسمّي التسويق وحدّه (${bad.hint})`);
    const future = await out(U.owner, { flock: F.a, on: day(1), eggs: 1 });
    t.ok(future.hint.includes('التسويق') && future.hint.includes(dmy(day(1))) && future.hint.includes(dmy(TODAY)), `تلميح date_in_future يسمّي التسويق واليومين (${future.hint})`);
    // وجبة اللحم: الكتّاب الثلاثة يرفضونها مباشرةً ومن الطابور، ولا يُركن شيء.
    same({
      out: code(await out(U.owner, { flock: F.l, on: day(-4), eggs: 1 })),
      outQueued: code(await out(U.owner, { flock: F.l, on: day(-4), eggs: 1, queued: true })),
      add: code(await add(U.owner, { flock: F.l, on: day(-4), add: 1 })),
      addQueued: code(await add(U.owner, { flock: F.l, on: day(-4), add: 1, queued: true })),
      opening: code(await opening(U.owner, { flock: F.l, eggs: 1 })),
      openingQueued: code(await opening(U.owner, { flock: F.l, eggs: 1, queued: true })),
      openingMissing: code(await opening(U.owner, { flock: id(999), eggs: 1 })),
      openingLocked: code(await opening(U.owner, { flock: F.c, eggs: 1 })),
    }, {
      out: 'eggs_on_broiler', outQueued: 'eggs_on_broiler', add: 'eggs_on_broiler', addQueued: 'eggs_on_broiler', opening: 'eggs_on_broiler', openingQueued: 'eggs_on_broiler',
      openingMissing: 'flock_not_found', openingLocked: 'period_locked',
    }, 'وجبة اللحم: التسويق والإضافة والرصيد السابق eggs_on_broiler مباشرةً ومن الطابور؛ والرصيد لوجبة ليست في المنشأة flock_not_found، ولوجبة يوم تسكينها مقفل period_locked');
    const broiler = await out(U.owner, { flock: F.l, on: day(-4), eggs: 1 });
    t.ok(broiler.hint.includes('لحم'), `تلميح eggs_on_broiler يقول إنّها وجبة لحم (${broiler.hint})`);
    // ولو كان يُركن (يوم في فترة مقفلة): وجبة اللحم ترمي قبل الركن.
    const lockedBroiler = await mutant(db, U.owner, [], async ({ oq, attempt }) => {
      await inside(attempt, U.owner, LOCK, [day(-5)]);
      return {
        out: (await inside(attempt, U.owner, OUT, outParams({ flock: F.l, on: day(-6), eggs: 1, queued: true })))?.code,
        add: (await inside(attempt, U.owner, ADD, addParams({ flock: F.l, on: day(-6), add: 1, queued: true })))?.code,
        opening: (await inside(attempt, U.owner, OPENING, openingParams({ flock: F.l, eggs: 1, queued: true })))?.code,
        parked: (await oq('select count(*)::int as n from public.flock_day_rejects where flock_id = $1', [F.l])).rows[0].n,
      };
    });
    same(lockedBroiler, { out: 'eggs_on_broiler', add: 'eggs_on_broiler', opening: 'eggs_on_broiler', parked: 0 }, 'ويوم مقفل من الطابور لوجبة لحم: eggs_on_broiler لا parked، ولا صفّ مركون');
    same(await db.admin('select count(*)::int as n from public.flock_day_rejects where flock_id = $1', [F.l]).then((r) => r.rows[0].n), 0, 'ولا مركون لوجبة اللحم');
    // وجبة لم تُسكَّن (قيد التحضير): التسويق بقاعدة اليوم، والرصيد السابق بلا يوم تسكين يرمي مباشرةً ومن الطابور.
    const notPlaced = await mutant(db, U.owner, [], async ({ oq, attempt }) => {
      const flockId = await preparingFlock(oq, attempt);
      return {
        out: await inside(attempt, U.owner, OUT, outParams({ flock: flockId, on: day(-1), eggs: 5 })),
        opening: await inside(attempt, U.owner, OPENING, openingParams({ flock: flockId, eggs: 5 })),
        openingQueued: (await inside(attempt, U.owner, OPENING, openingParams({ flock: flockId, eggs: 5, queued: true })))?.code,
        parked: (await oq('select count(*)::int as n from public.flock_day_rejects where flock_id = $1', [flockId])).rows[0].n,
      };
    });
    t.ok(notPlaced.out?.code === 'flock_not_placed' && notPlaced.out.hint.includes('قاعة التحضير'), `تسويق لوجبة لم تُسكَّن: flock_not_placed (${notPlaced.out?.code} ${notPlaced.out?.hint})`);
    t.ok(notPlaced.opening?.code === 'flock_not_placed' && notPlaced.opening.hint.includes('قاعة التحضير') && notPlaced.opening.hint.includes('رصيد بيض'),
      `رصيد سابق لوجبة لم تُسكَّن: flock_not_placed يسمّي قاعتها (${notPlaced.opening?.code} ${notPlaced.opening?.hint})`);
    same([notPlaced.openingQueued, notPlaced.parked], ['flock_not_placed', 0], 'ومن الطابور كذلك، ولا يُركن');
  });

  // ── ٥) خارج النطاق والفترة المقفلة: بنداء مباشر ترمي، ومن الطابور تُركن ────────────────────────────────────────────────────────
  await section('خارج النطاق والفترة المقفلة', async () => {
    // لا «خارج النطاق» لعضو في منشأته بعد 0034، فالنطاق يُضيَّق داخل معاملة ترجع: in_scope_site لا يرى «حقل البيض».
    const narrow = [SIG.inScopeSite, [[
      '    where m.user_id = auth.uid() and m.archived_at is null and m.accepted_at is not null and private.account_live(m.user_id)\n',
      `    where p_site <> '${S.l}'::uuid and m.user_id = auth.uid() and m.archived_at is null and m.accepted_at is not null and private.account_live(m.user_id)\n`,
    ]]];
    const scope = await mutant(db, U.owner, [narrow], async ({ oq, attempt }) => ({
      out: (await inside(attempt, U.owner, OUT, outParams({ flock: F.a, on: day(-8), eggs: 5 })))?.code,
      add: (await inside(attempt, U.owner, ADD, addParams({ flock: F.a, on: day(-8), add: 6 })))?.code,
      opening: (await inside(attempt, U.owner, OPENING, openingParams({ flock: F.a, eggs: 7, base: 4 })))?.code,
      queued: [
        await inside(attempt, U.owner, OUT, outParams({ flock: F.a, on: day(-8), eggs: 5, queued: true })),
        await inside(attempt, U.owner, ADD, addParams({ flock: F.a, on: day(-8), add: 6, queued: true })),
        await inside(attempt, U.owner, OPENING, openingParams({ flock: F.a, eggs: 7, base: 4, queued: true })),
      ],
      parked: canonRows(await rejectsOf(oq, F.a)),
      row: (await oq('select count(*)::int as n from public.flock_day_eggs_out where flock_id = $1 and on_date = $2', [F.a, day(-8)])).rows[0].n,
      opening2: (await oq('select eggs_opening as v from public.flocks where id = $1', [F.a])).rows[0].v,
    }));
    same(scope, {
      out: 'out_of_scope', add: 'out_of_scope', opening: 'out_of_scope', queued: [parkedAs('out_of_scope'), parkedAs('out_of_scope'), parkedAs('out_of_scope')],
      parked: canonRows([
        { payload: { eggs_out: 5 }, reason: 'out_of_scope', version: 1, on: day(-8), keyed: true },
        { payload: { eggs_out_add: 6 }, reason: 'out_of_scope', version: 1, on: day(-8), keyed: true },
        { payload: { eggs_opening: 7 }, reason: 'out_of_scope', version: 1, on: day(-20), keyed: true },
      ]),
      row: 0, opening2: 2400,
    }, 'قاعة خارج نطاق الكاتب: بنداء مباشر out_of_scope للثلاثة، ومن الطابور parked بـ{"eggs_out"} و{"eggs_out_add"} و{"eggs_opening"} (بيوم التسكين)، ولا كتابة');
    const locked = await mutant(db, U.owner, [], async ({ oq, attempt }) => {
      await inside(attempt, U.owner, LOCK, [day(-15)]);
      return {
        out: (await inside(attempt, U.owner, OUT, outParams({ flock: F.a, on: day(-16), eggs: 9 })))?.code,
        add: (await inside(attempt, U.owner, ADD, addParams({ flock: F.a, on: day(-16), add: 9 })))?.code,
        opening: (await inside(attempt, U.owner, OPENING, openingParams({ flock: F.a, eggs: 9, base: 4 })))?.code,
        queued: [
          await inside(attempt, U.owner, OUT, outParams({ flock: F.a, on: day(-16), eggs: 9, queued: true })),
          await inside(attempt, U.owner, ADD, addParams({ flock: F.a, on: day(-16), add: 9, queued: true })),
          await inside(attempt, U.owner, OPENING, openingParams({ flock: F.a, eggs: 9, base: 4, queued: true })),
        ],
        parked: canonRows(await rejectsOf(oq, F.a)),
        open: (await inside(attempt, U.owner, OUT, outParams({ flock: F.a, on: day(-14), eggs: 9 })))?.status,
        opening2: (await oq('select eggs_opening as v from public.flocks where id = $1', [F.a])).rows[0].v,
      };
    });
    same(locked, {
      out: 'period_locked', add: 'period_locked', opening: 'period_locked', queued: [parkedAs('period_locked'), parkedAs('period_locked'), parkedAs('period_locked')],
      parked: canonRows([
        { payload: { eggs_out: 9 }, reason: 'period_locked', version: 1, on: day(-16), keyed: true },
        { payload: { eggs_out_add: 9 }, reason: 'period_locked', version: 1, on: day(-16), keyed: true },
        { payload: { eggs_opening: 9 }, reason: 'period_locked', version: 1, on: day(-20), keyed: true },
      ]),
      open: 'saved', opening2: 2400,
    }, 'الفترة المقفلة: بنداء مباشر period_locked (والرصيد السابق بيوم التسكين داخلها)، ومن الطابور parked؛ ويوم بعد القفل يُكتب');
  });

  // ── ٦) الوجبة المغلقة (داخل معاملة ترجع: دورة البيّاض لا تُغلق اليوم): بنداء مباشر flock_closed، ومن الطابور تُركن، والورقة والملخّص بيوم إغلاقها ──────
  await section('الوجبة المغلقة', async () => {
    t.eq(code(await call(db, U.owner, CLOSE, [uid(), uid(), F.c, day(-2), 300, await one(U.owner, PLAN, [F.c])], { commit: false })), 'close_layer_later',
      'ضابط: close_flock الحقيقيّ يرفض إغلاق دورة البيّاض اليوم');
    const closed = await mutant(db, U.owner, [UNGATED_CLOSE], async ({ oq, attempt }) => {
      const done = await closeIn(attempt, F.c, day(-2), 300);
      const s = await inside(attempt, U.owner, SHEET, [F.c]);
      return {
        done: done?.code ?? done?.status,
        out: await inside(attempt, U.owner, OUT, outParams({ flock: F.c, on: day(-4), eggs: 1 })),
        add: (await inside(attempt, U.owner, ADD, addParams({ flock: F.c, on: day(-4), add: 1 })))?.code,
        opening: (await inside(attempt, U.owner, OPENING, openingParams({ flock: F.c, eggs: 1 })))?.code,
        queued: [
          await inside(attempt, U.owner, OUT, outParams({ flock: F.c, on: day(-4), eggs: 1, queued: true })),
          await inside(attempt, U.owner, ADD, addParams({ flock: F.c, on: day(-4), add: 1, queued: true })),
          await inside(attempt, U.owner, OPENING, openingParams({ flock: F.c, eggs: 1, queued: true })),
        ],
        parked: canonRows((await rejectsOf(oq, F.c)).filter((r) => r.reason === 'flock_closed')),
        sheet: [s?.through, s?.summary?.eggs_balance, rowOf(s, day(-2))?.eggs_out],
        summary: pick((await oq(SUMMARY, [F.c])).rows[0].v, ['eggs_out_today', 'eggs_out_today_version', 'eggs_balance']),
      };
    });
    t.ok(closed.out?.code === 'flock_closed' && closed.out.hint.includes('قاعة البيض 3'), `تسويق لوجبة مغلقة بنداء مباشر: flock_closed يسمّي القاعة (${closed.out?.code} ${closed.out?.hint})`);
    same(omit(closed, 'out'), {
      done: 'closed', add: 'flock_closed', opening: 'flock_closed', queued: [parkedAs('flock_closed'), parkedAs('flock_closed'), parkedAs('flock_closed')],
      parked: canonRows([
        { payload: { eggs_out: 1 }, reason: 'flock_closed', version: 1, on: day(-4), keyed: true },
        { payload: { eggs_out_add: 1 }, reason: 'flock_closed', version: 1, on: day(-4), keyed: true },
        { payload: { eggs_opening: 1 }, reason: 'flock_closed', version: 1, on: day(-40), keyed: true },
      ]),
      sheet: [day(-2), 48, 200],
      summary: { eggs_out_today: 200, eggs_out_today_version: 1, eggs_balance: 48 },
    }, 'المغلقة: الإضافة والرصيد السابق flock_closed بنداء مباشر، ومن الطابور تُركن الثلاثة (والرصيد بيوم التسكين)؛ والورقة حتى يوم إغلاقها برصيده، والملخّص بتسويق يوم الإغلاق ورصيده');
  });

  // ── ٧) الركن من الطابور: يوم في الفترة المقفلة، والأحدث يستبدل بنسخة أكبر وبلا قرار، والإضافة سطر بمرجعها، ولا يكتب فوق جولة أو غاز أو كاز ──────
  const rejectIds = {};
  const PARK_DAY = day(-35);
  await section('الركن من الطابور', async () => {
    same((await call(db, U.owner, DAY, dayParams({ flock: F.c, on: PARK_DAY, dead: 1, queued: true }))).value, parkedAs('period_locked'), 'جولة ليوم مقفل من الطابور: parked');
    same((await call(db, U.owner, GAS, gasParams({ flock: F.c, on: PARK_DAY, n: 2, queued: true }))).value, parkedAs('period_locked'), 'وغاز لليوم نفسه');
    same((await call(db, U.owner, KEROSENE, keroseneParams({ flock: F.c, on: PARK_DAY, liters: 30, queued: true }))).value, parkedAs('period_locked'), 'وكاز');
    const parked = await out(U.owner, { flock: F.c, on: PARK_DAY, eggs: 30, queued: true });
    same(parked.value, parkedAs('period_locked'), 'تسويق ليوم مقفل من الطابور: parked');
    samples.set_flock_eggs_out_parked = parked.value;
    same((await out(U.owner, { flock: F.c, on: PARK_DAY, eggs: 45, queued: true })).value, parkedAs('period_locked'), 'وتسويق أحدث لليوم نفسه');
    const refX = uid();
    same((await add(U.owner, { flock: F.c, on: PARK_DAY, add: 10, ref: refX, queued: true })).value, parkedAs('period_locked'), 'وإضافة');
    same((await add(U.owner, { flock: F.c, on: PARK_DAY, add: 20, queued: true })).value, parkedAs('period_locked'), 'وإضافة ثانية');
    same((await add(U.owner, { flock: F.c, on: PARK_DAY, add: 10, ref: refX, queued: true })).value, parkedAs('period_locked'), 'وإعادة الأولى بمرجعها');
    const openingParked = await opening(U.owner, { flock: F.c, eggs: 50, queued: true });
    same(openingParked.value, parkedAs('period_locked'), 'ورصيد سابق (يوم التسكين مقفل)');
    samples.set_flock_eggs_opening_parked = openingParked.value;
    same((await opening(U.owner, { flock: F.c, eggs: 60, queued: true })).value, parkedAs('period_locked'), 'ورصيد سابق أحدث');
    same(canonRows(await rejectsOf(db.admin, F.c)), canonRows([
      { payload: { dead: 1, culled: null, feed_kg: null, water_l: null, temp_min: null, temp_max: null, eggs_total: null, eggs_cracked: null, eggs_broken: null, note: null,
        base_version: null }, reason: 'period_locked', version: 1, on: PARK_DAY, keyed: false },
      { payload: { gas: 2 }, reason: 'period_locked', version: 1, on: PARK_DAY, keyed: true },
      { payload: { kerosene: 30 }, reason: 'period_locked', version: 1, on: PARK_DAY, keyed: true },
      { payload: { eggs_out: 45 }, reason: 'period_locked', version: 2, on: PARK_DAY, keyed: true },
      { payload: { eggs_out_add: 10 }, reason: 'period_locked', version: 1, on: PARK_DAY, keyed: true },
      { payload: { eggs_out_add: 20 }, reason: 'period_locked', version: 1, on: PARK_DAY, keyed: true },
      { payload: { eggs_opening: 60 }, reason: 'period_locked', version: 2, on: day(-40), keyed: true },
    ]), 'المركون: الجولة والغاز والكاز كما هي؛ والتسويق صفّ واحد بأحدث قيمته ونسخته 2؛ وكلّ إضافة صفّ بمرجعها (والإعادة لا تزيد)؛ والرصيد السابق صفّ بيوم التسكين بأحدث قيمته');
    same([await outRow(F.c, PARK_DAY), (await openingRow(F.c)).eggs], [null, null], 'المركون بلا أثر على التسويق والرصيد');
    rejectIds.eggsOut = (await db.admin("select id from public.flock_day_rejects where flock_id = $1 and payload ? 'eggs_out'", [F.c])).rows[0].id;
    const shown = (await sheet(F.c)).rejects.find((r) => r.id === rejectIds.eggsOut);
    same([shown?.version, shown?.payload, shown?.on, shown?.reason], [2, { eggs_out: 45 }, PARK_DAY, 'period_locked'], 'الورقة تعرض التسويق المركون بنسخته وأحدث قيمته');
    same((await call(db, U.owner, DECIDE, [rejectIds.eggsOut, 'handled', 2])).value?.decision, 'handled', 'حسم التسويق المركون بنسخته');
    same((await out(U.owner, { flock: F.c, on: PARK_DAY, eggs: 50, queued: true })).value?.status, 'parked', 'تسويق مركون جديد لليوم نفسه بعد الحسم');
    same(await rejectRow(rejectIds.eggsOut), { version: 3, decision: null, payload: { eggs_out: 50 } }, 'يكتب فوق صفّه: بلا قرار، بالنسخة 3 وبقيمته الجديدة');
    same((await call(db, U.owner, DECIDE, [rejectIds.eggsOut, 'refused', 2])).value?.status, 'stale_reject', 'والحسم بما عُرض قبله stale_reject');
  });

  // ── ٨) جلستان لليوم نفسه ───────────────────────────────────────────────────────────────────────────────────────────
  await section('جلستان', async () => {
    const raced = await race(db, { user: U.owner, sql: OUT, params: outParams({ flock: F.e, on: day(-7), eggs: 50 }) },
      { user: U.worker, sql: OUT, params: outParams({ flock: F.e, on: day(-7), eggs: 60 }) });
    same([raced.first, raced.state, raced.second, raced.rows[1]?.[0]?.v], ['ok', 'blocked', 'ok', { status: 'stale_eggs_out', server: { on: day(-7), eggs: 50, version: 1 } }],
      'كاتبان بلا نسخة ليوم واحد: الثاني ينتظر صفّ الوجبة ثمّ يرى تسويق الأوّل (stale_eggs_out) ولا يكتب فوقه');
    same(await outRow(F.e, day(-7)), { eggs: 50, version: 1 }, 'والصفّ بقيمة الأوّل');
    const control = await race(db, { user: U.owner, sql: OUT, params: outParams({ flock: F.e, on: day(-8), eggs: 50 }), rollback: true },
      { user: U.worker, sql: OUT, params: outParams({ flock: F.e, on: day(-8), eggs: 60 }) });
    same([control.state, control.rows[1]?.[0]?.v], ['blocked', { status: 'saved', eggs_out: { on: day(-8), eggs: 60, version: 1 } }], 'ضابط: الأوّل يرجع فيُحفظ الثاني');
    const added = await race(db, { user: U.owner, sql: ADD, params: addParams({ flock: F.e, on: day(-6), add: 30 }) },
      { user: U.worker, sql: ADD, params: addParams({ flock: F.e, on: day(-6), add: 40 }) });
    same([added.first, added.state, added.second, added.rows[1]?.[0]?.v], ['ok', 'blocked', 'ok', { status: 'saved', eggs_out: { on: day(-6), eggs: 70, version: 2 } }],
      'إضافتان معاً: الثانية تنتظر ثمّ تُضاف إلى الأولى (70) بلا ضياع');
    const opened = await race(db, { user: U.owner, sql: OPENING, params: openingParams({ flock: F.e, eggs: 100 }) },
      { user: U.worker, sql: OPENING, params: openingParams({ flock: F.e, eggs: 120 }) });
    same([opened.first, opened.state, opened.second, opened.rows[1]?.[0]?.v], ['ok', 'blocked', 'ok', { status: 'stale_eggs_opening', server: { eggs: 100, version: 1 } }],
      'رصيدان سابقان بلا نسخة: الثاني ينتظر صفّ الوجبة ثمّ يرى الأوّل (stale_eggs_opening)');
  });

  // ── ٩) الورقة والملخّص ──────────────────────────────────────────────────────────────────────────────────────────────
  await section('الورقة والملخّص', async () => {
    // واحداً بعد واحد: عميل pg واحد لا يقبل طلبين معاً (التزامن هنا مهمل في pg@9).
    const outRows = {};
    for (const on of Object.keys(FINAL_OUT)) outRows[on] = await outRow(F.a, on);
    same(outRows,
      Object.fromEntries(Object.entries(FINAL_OUT).map(([on, [eggs, version]]) => [on, { eggs, version }])), 'ضابط: صفوف التسويق كما في نموذج العيّنة');
    same(await openingRow(F.a).then((r) => [r.eggs, r.version]), FINAL_OPENING, 'ضابط: والرصيد السابق كما في النموذج');
    const a = await sheet(F.a);
    samples.hall_sheet_layer = a;
    same(a.days.map((d) => pick(d, DAY_KEYS)), expectedDays(),
      'كلّ يوم: الحيّ أوّله وآخره، والإنتاج والمشروخ والمكسور، والتسويق ونسخته (الممسوح فارغ بنسخته)، والرصيد = سابق + الإنتاج − المكسور − التسويق حتى اليوم');
    same(a.months, MONTHS, 'الأشهر: مجاميع أيّام كلّ شهر (والعلف مجموع خانات أيّامه)، والحيّ أوّله وآخره، ورصيد أوّله = آخر الذي قبله (والأوّل = الرصيد السابق)');
    same(pick(a.totals, ['eggs_total', 'eggs_out', 'eggs_broken']), { eggs_total: 4685, eggs_out: 2850, eggs_broken: 42 }, 'المجاميع: الإنتاج والتسويق والمكسور');
    same(pick(a.summary, ['eggs_opening', 'eggs_opening_version', 'eggs_total', 'eggs_broken', 'eggs_out', 'eggs_balance']),
      { eggs_opening: 2400, eggs_opening_version: 4, eggs_total: 4685, eggs_broken: 42, eggs_out: 2850, eggs_balance: 4193 }, 'الخلاصة: الرصيد السابق ونسخته (شرط كتابته) والمجاميع ورصيد آخر يوم');
    const sa = await summaryOf(F.a);
    samples.flock_summary_layer = sa;
    same(pick(sa, ['eggs_today', 'eggs_broken_today', 'eggs_out_today', 'eggs_out_today_version', 'eggs_balance']),
      { eggs_today: 805, eggs_broken_today: 3, eggs_out_today: 500, eggs_out_today_version: 1, eggs_balance: 4193 }, 'flock_summary: إنتاج اليوم ومكسوره وتسويقه ونسخته، والرصيد الآن = رصيد الورقة اليوم');
    const overview = await one(U.owner, 'select public.flocks_overview() as v', []);
    const listed = overview.sites.flatMap((s) => s.halls).find((h) => h.id === H.a)?.flock;
    same(pick(listed, ['eggs_out_today', 'eggs_out_today_version', 'eggs_balance', 'eggs_broken_today']), pick(sa, ['eggs_out_today', 'eggs_out_today_version', 'eggs_balance', 'eggs_broken_today']),
      'وجدول الحقل (flocks_overview) يقرأ الملخّص نفسه');
    // الرصيد السالب يرجع سالباً (لا حصر بصفر).
    const b = await sheet(F.b);
    samples.hall_sheet_negative = b;
    same([rowOf(b, day(-4)).eggs_balance, rowOf(b, day(-3)).eggs_balance, rowOf(b, day(-2)).eggs_balance, rowOf(b, TODAY).eggs_balance, b.summary.eggs_balance, (await summaryOf(F.b)).eggs_balance],
      [0, -300, -200, -200, -200, -200], 'تسويق أكثر من المنتج: الرصيد سالب في الورقة والخلاصة والملخّص');
    // القائمة «قاعة البيض 3»: الورقة حتى اليوم والرصيد بعد تسويق أوّل أمس كما هو.
    const c = await sheet(F.c);
    same([c.through, c.summary.eggs_balance, (await summaryOf(F.c)).eggs_balance, rowOf(c, day(-3)).eggs_balance], [TODAY, 48, 48, 248],
      'القائمة: الورقة حتى اليوم، والرصيد بعد إنتاج قبل ثلاثة أيّام وتسويق قبل يومين في الورقة والملخّص');
    // وجبة اللحم: مفاتيح البيض فارغة، والحيّ أوّل اليوم والأشهر لكلّ نوع.
    const l = await sheet(F.l);
    samples.hall_sheet_broiler = l;
    same({
      days: l.days.every((d) => d.eggs_out === null && d.eggs_out_version === null && d.eggs_balance === null && Number.isInteger(d.live_start)),
      totals: pick(l.totals, ['eggs_out', 'eggs_broken', 'eggs_total']),
      summary: pick(l.summary, ['eggs_opening', 'eggs_opening_version', 'eggs_total', 'eggs_broken', 'eggs_out', 'eggs_balance']),
      months: l.months.map((m) => [m.month, m.live_start, m.eggs_total, m.eggs_broken, m.eggs_out, m.eggs_balance_start, m.eggs_balance_end]),
      flock: pick(await summaryOf(F.l), ['eggs_broken_today', 'eggs_out_today', 'eggs_out_today_version', 'eggs_balance']),
    }, {
      days: true,
      totals: { eggs_out: null, eggs_broken: null, eggs_total: null },
      summary: { eggs_opening: null, eggs_opening_version: null, eggs_total: null, eggs_broken: null, eggs_out: null, eggs_balance: null },
      months: [...new Set(l.days.map((d) => d.on.slice(0, 7)))].map((m) => [m, 500, null, null, null, null, null]),
      flock: { eggs_broken_today: null, eggs_out_today: null, eggs_out_today_version: null, eggs_balance: null },
    }, 'وجبة اللحم: مفاتيح البيض فارغة في الأيّام والمجاميع والخلاصة والأشهر والملخّص، والحيّ أوّل اليوم عدد');
    // مفاتيح جديدة فقط: الورقة والملخّص بجسمَي 0038 داخل معاملة ترجع = الجديدان بلا مفاتيح 0042.
    const strip = (s) => ({ ...omit(s, 'months'),
      days: s.days.map((d) => omit(d, 'live_start', 'eggs_out', 'eggs_out_version', 'eggs_balance')),
      totals: omit(s.totals, 'eggs_out', 'eggs_broken'),
      summary: omit(s.summary, 'eggs_opening', 'eggs_opening_version', 'eggs_total', 'eggs_broken', 'eggs_out', 'eggs_balance') });
    const stripSummary = (s) => omit(s, 'eggs_broken_today', 'eggs_out_today', 'eggs_out_today_version', 'eggs_balance');
    const flocks = [F.a, F.b, F.c, F.l];
    const old = await mutant(db, U.owner, [], async ({ oq, attempt }) => {
      await oq(bodyOf('0038_hall_sections.sql', 'public.hall_sheet'));
      await oq(bodyOf('0038_hall_sections.sql', 'private.flock_summary'));
      const sheets = [];
      for (const f of flocks) sheets.push(await inside(attempt, U.owner, SHEET, [f]));
      const summaries = [];
      for (const f of flocks) summaries.push((await oq(SUMMARY, [f])).rows[0].v);
      return { sheets, summaries };
    });
    const now = { sheets: [], summaries: [] };
    for (const f of flocks) now.sheets.push(await sheet(f));
    for (const f of flocks) now.summaries.push(await summaryOf(f));
    t.ok(Boolean(old.sheets[0]?.totals) && !('months' in old.sheets[0]) && !('eggs_balance' in old.sheets[0].days[0]) && !('eggs_balance' in old.summaries[0]),
      'ضابط: الورقة والملخّص بجسمَي 0038 بلا مفاتيح 0042');
    same(now.sheets.map(strip), old.sheets, 'الورقة: كلّ مفتاح قائم باسمه وقيمته وترتيب أيّامه كما في جسم 0038 (الواجهة المنشورة تقرؤه بين التطبيق والدمج)، والجديد مفاتيح 0042 وحدها');
    same(now.summaries.map(stripSummary), old.summaries, 'والملخّص كذلك');
  });

  // ── ١٠) الحرّاس: تعديل الوجبة وإغلاقها وحذفها ────────────────────────────────────────────────────────────────────────────
  await section('الحرّاس', async () => {
    // «قاعة البيض 2» سُكّنت قبل عشرة أيّام، وأوّل سجلّ لها تسويق قبل ثلاثة أيّام.
    const moved = await mutant(db, U.owner, [], async ({ attempt }) => ({
      after: await inside(attempt, U.owner, EDIT, [F.b, day(-2), 500, uid()]),
      before: (await inside(attempt, U.owner, EDIT, [F.b, day(-4), 500, uid()]))?.changed,
    }));
    t.ok(moved.after?.code === 'records_before_placement' && moved.after.hint.includes('تسويق') && moved.after.hint.includes(dmy(day(-3))),
      `التسكين لا ينتقل بعد يوم تسويق مسجَّل، والتلميح يسمّي التسويق ويومه (${moved.after?.code} ${moved.after?.hint})`);
    t.eq(moved.before, true, 'وقبل يوم التسويق يُقبل');
    const cleared = await mutant(db, U.owner, [], async ({ attempt }) => {
      await inside(attempt, U.owner, OUT, outParams({ flock: F.b, on: day(-3), eggs: null, base: 1 }));
      return (await inside(attempt, U.owner, EDIT, [F.b, day(-2), 500, uid()]))?.changed;
    });
    t.eq(cleared, true, 'بعد مسح التسويق ينتقل التسكين بعد يومه (الصفّ الممسوح يبقى ولا يحرس)');
    // «قاعة البيض 4» لا شيء عليها إلّا تسويق قبل ثلاثة أيّام: آخر نشاطها التسويق، فأقدم يوم إغلاق يعرضه النموذج يومه (لا قبل أسبوع).
    same({
      after: (await db.admin(ACTIVITY, [F.d, day(-4)])).rows[0],
      onDay: (await db.admin(ACTIVITY, [F.d, day(-3)])).rows[0],
      last: (await db.admin(ACTIVITY, [F.d, null])).rows[0],
      earliest: await one(U.owner, EARLIEST, [F.d]),
    }, {
      after: { what: 'تسويق', on: day(-3) }, onDay: { what: null, on: null }, last: { what: 'تسويق', on: day(-3) }, earliest: day(-3),
    }, 'flock_activity_after يعدّ التسويق المسجَّل باسمه ويومه، فأقدم يوم إغلاق في flock_close_form يوم التسويق');
    const clearedForm = await mutant(db, U.owner, [], async ({ oq, attempt }) => {
      await inside(attempt, U.owner, OUT, outParams({ flock: F.d, on: day(-3), eggs: null, base: 1 }));
      return { last: (await oq(ACTIVITY, [F.d, null])).rows[0], earliest: await inside(attempt, U.owner, EARLIEST, [F.d]) };
    });
    same(clearedForm, { last: { what: null, on: null }, earliest: day(-7) }, 'والتسويق الممسوح ليس نشاطاً: أقدم يوم إغلاق قبل أسبوع');
    // والإغلاق نفسه (بجسم close_flock بلا حاجز البيّاض داخل معاملة ترجع): قبل يوم التسويق يُرفض باسمه ويومه، وفي يومه يُقبل، وبعد مسحه يُقبل قبله.
    const early = await mutant(db, U.owner, [UNGATED_CLOSE], async ({ attempt }) => closeIn(attempt, F.d, day(-4), 200));
    t.ok(early?.code === 'activity_after_close' && early.hint.includes('تسويق') && early.hint.includes(dmy(day(-3))), `الإغلاق قبل يوم تسويق يُرفض ويسمّيه ويومه (${early?.code} ${early?.hint})`);
    const onDay = await mutant(db, U.owner, [UNGATED_CLOSE], async ({ attempt }) => (await closeIn(attempt, F.d, day(-3), 200))?.status);
    t.eq(onDay, 'closed', 'والإغلاق في يوم التسويق نفسه يُقبل');
    const clearedClose = await mutant(db, U.owner, [UNGATED_CLOSE], async ({ attempt }) => {
      await inside(attempt, U.owner, OUT, outParams({ flock: F.d, on: day(-3), eggs: null, base: 1 }));
      return (await closeIn(attempt, F.d, day(-4), 200))?.status;
    });
    t.eq(clearedClose, 'closed', 'وبعد مسح التسويق يُغلق قبل يومه');
    // الحذف: التسويق المسجَّل والرصيد السابق المكتوب يمنعانه باسميهما بعد الغاز، والممسوحان يذهبان مع الوجبة.
    const del = await mutant(db, U.owner, [], async ({ oq, attempt }) => {
      const flockId = await freshFlock(attempt);
      const hintOf = async () => (await inside(attempt, U.owner, DELETE, [flockId, uid()]))?.hint ?? '';
      await inside(attempt, U.owner, OUT, outParams({ flock: flockId, on: day(-2), eggs: 30 }));
      await inside(attempt, U.owner, GAS, gasParams({ flock: flockId, on: day(-1), n: 1 }));
      const both = await hintOf();
      await inside(attempt, U.owner, GAS, gasParams({ flock: flockId, on: day(-1), n: null, base: 1 }));
      await inside(attempt, U.owner, OPENING, openingParams({ flock: flockId, eggs: 40 }));
      const withOpening = await hintOf();
      await inside(attempt, U.owner, OUT, outParams({ flock: flockId, on: day(-2), eggs: null, base: 1 }));
      const openingOnly = await hintOf();
      await inside(attempt, U.owner, OPENING, openingParams({ flock: flockId, eggs: null, base: 1 }));
      const kept = (await oq('select count(*)::int as n from public.flock_day_eggs_out where flock_id = $1', [flockId])).rows[0].n;
      const deleted = await inside(attempt, U.owner, DELETE, [flockId, uid()]);
      return {
        both: both.includes('الغاز، التسويق'),
        withOpening: [withOpening.includes('التسويق، رصيد البيض السابق'), withOpening.includes('الغاز')],
        openingOnly: [openingOnly.includes('رصيد البيض السابق'), openingOnly.includes('التسويق')],
        kept,
        deleted: deleted?.deleted ?? deleted?.code,
        left: (await oq('select count(*)::int as n from public.flock_day_eggs_out where flock_id = $1', [flockId])).rows[0].n,
        gone: (await oq('select count(*)::int as n from public.flocks where id = $1', [flockId])).rows[0].n,
      };
    });
    same(del, { both: true, withOpening: [true, false], openingOnly: [true, false], kept: 1, deleted: true, left: 0, gone: 0 },
      'التسويق المسجَّل يمنع الحذف باسمه بعد «الغاز»، والرصيد السابق المكتوب بعده؛ وبعد مسحهما (وصفّ التسويق باقٍ ونسخة الرصيد) تُحذف الوجبة وصفّها الممسوح');
  });

  // ── ١١) الثابتان: صفر، وكلّ فحص يمسكه جسم مكسور يكتب خرقه ─────────────────────────────────────────────────────────────────
  await section('الثابت', async () => {
    same(await db.asService(verifyOf), VERIFY_ZERO, 'verify_flock_eggs صفر');
    same(await db.asService(verifySheetOf), SHEET_ZERO, 'verify_hall_sheet صفر');
    const write = (flock, on) => async ({ attempt }) => inside(attempt, U.owner, OUT, outParams({ flock, on, eggs: 10 }));
    const BREAKS = {
      // الضابط: الأجسام الحقيقية تكتب ولا خرق.
      control: ['eggs_out_days', [], write(F.a, day(-5))],
      // الكاتب بلا قاعدة اليوم يكتب تسويقاً قبل التسكين، ولوجبة لم تُسكَّن.
      noDayCheck: ['eggs_out_days', [[SIG.out, [[ANCHOR.dayCheck, '']]]], write(F.a, day(-21))],
      notPlaced: ['eggs_out_days', [[SIG.out, [[ANCHOR.dayCheck, '']]]],
        async ({ oq, attempt }) => inside(attempt, U.owner, OUT, outParams({ flock: await preparingFlock(oq, attempt), on: day(-1), eggs: 10 }))],
      // الكاتب بلا فحصَي المستقبل (فرعه وقاعدة اليوم) يكتب تسويقاً ليوم بعد اليوم الحقيقيّ بتوقيت بغداد.
      future: ['eggs_out_days', [[SIG.out, [['  if p_on > v_today then', '  if false then']]], [SIG.check, [['  if p_on > v_today then', '  if false then']]]],
        async ({ oq, attempt }) => {
          const later = (await oq("select ((now() at time zone 'Asia/Baghdad')::date + 1)::text as d")).rows[0].d;
          return inside(attempt, U.owner, OUT, outParams({ flock: F.a, on: later, eggs: 10 }));
        }],
      // تعديل الوجبة بلا التسويق ينقل تسكين «قاعة البيض 2» بعد يوم تسويقها.
      editBlind: ['eggs_out_days', [[SIG.edit, [[ANCHOR.editLine, '']]]], ({ attempt }) => inside(attempt, U.owner, EDIT, [F.b, day(-2), 500, uid()])],
      // الإغلاق (بلا حاجز البيّاض) يُرفض قبل يوم التسويق، وبلا التسويق في النشاط يغلق «قاعة البيض 4» قبل يوم تسويقها.
      closeControl: ['eggs_out_days', [UNGATED_CLOSE], ({ attempt }) => closeIn(attempt, F.d, day(-4), 200)],
      closeBlind: ['eggs_out_days', [UNGATED_CLOSE, [SIG.activity, [[ANCHOR.activityUnion, '']]]], ({ attempt }) => closeIn(attempt, F.d, day(-4), 200)],
      // الكاتب بالنسخة صفراً (وقيد النسخة مُسقط داخل المعاملة).
      versionZero: ['eggs_out_versions', [[SIG.out, [[ANCHOR.insertValues, ANCHOR.insertValues.replace('p_eggs, 1)', 'p_eggs, 0)')]]]], write(F.e, day(-2)), true],
      // الكاتب بقاعة أخرى من الحقل نفسه.
      otherHall: ['eggs_out_hall', [[SIG.out, [[ANCHOR.insertValues,
        '    values (f.org_id, f.id, (select h.id from public.halls h where h.org_id = f.org_id and h.site_id = f.site_id and h.id <> f.hall_id order by h.id limit 1), f.site_id, f.division_id, p_on, p_eggs, 1)\n']]]],
      write(F.e, day(-2))],
      // الكاتب بلا فحص النوع يكتب تسويقاً لوجبة اللحم، والرصيد السابق كذلك.
      broiler: ['eggs_out_layer', [[SIG.out, [[KIND_BLOCK, '']]]], write(F.l, day(-2))],
      openingBroiler: ['eggs_opening_layer', [[SIG.opening, [[KIND_BLOCK, '']]]], ({ attempt }) => inside(attempt, U.owner, OPENING, openingParams({ flock: F.l, eggs: 10 }))],
      // والرصيد السابق بلا فحص التسكين ولا قاعدة اليوم يُكتب لوجبة لم تُسكَّن.
      openingNotPlaced: ['eggs_opening_layer', [[SIG.opening, [[ANCHOR.openingPlaced, '  if false then\n'], [ANCHOR.openingDayCheck, '']]]],
        async ({ oq, attempt }) => inside(attempt, U.owner, OPENING, openingParams({ flock: await preparingFlock(oq, attempt), eggs: 10 }))],
    };
    const caught = {};
    for (const [label, [name, fns, run, dropVersionCheck]] of Object.entries(BREAKS)) {
      caught[label] = await mutant(db, U.owner, fns, async (kit) => {
        if (dropVersionCheck) await kit.oq('alter table public.flock_day_eggs_out drop constraint flock_day_eggs_out_version_check');
        const done = await run(kit);
        return { done: done?.code ?? 'ok', [name]: (await verifyOf(kit.oq))[name] };
      });
    }
    same(caught, {
      control: { done: 'ok', eggs_out_days: 0 },
      noDayCheck: { done: 'ok', eggs_out_days: 1 },
      notPlaced: { done: 'ok', eggs_out_days: 1 },
      future: { done: 'ok', eggs_out_days: 1 },
      editBlind: { done: 'ok', eggs_out_days: 1 },
      closeControl: { done: 'activity_after_close', eggs_out_days: 0 },
      closeBlind: { done: 'ok', eggs_out_days: 1 },
      versionZero: { done: 'ok', eggs_out_versions: 1 },
      otherHall: { done: 'ok', eggs_out_hall: 1 },
      broiler: { done: 'ok', eggs_out_layer: 1 },
      openingBroiler: { done: 'ok', eggs_opening_layer: 1 },
      openingNotPlaced: { done: 'ok', eggs_opening_layer: 1 },
    }, 'كلّ فحص في الجدول يمسك خرقاً يكتبه جسم مكسور باسمه، والضابط صفر');
    // ساعة الحزمة (درس 2026-11-10): صفّ كُتب بالساعة الحقيقية ثمّ ثُبّت يومٌ أقدم منه. الحدّ الأعلى لا يقلّ عن يوم كتابة الصفّ فلا خرق، والحدّ باليوم وحده يعدّه.
    const clockOf = (body) => `create or replace function public.app_today() returns date language sql stable set search_path = pg_catalog, pg_temp as $$ ${body} $$`;
    const clockCase = (fns) => mutant(db, U.owner, fns, async ({ oq, attempt }) => {
      await oq(clockOf("select (now() at time zone 'Asia/Baghdad')::date"));
      const real = (await oq('select public.app_today()::text as d')).rows[0].d;
      const done = await inside(attempt, U.owner, OUT, outParams({ flock: F.a, on: real, eggs: 10 }));
      await oq(clockOf(`select date '${TODAY}'`));
      return { done: done?.code ?? 'ok', later: real > TODAY, eggs_out_days: (await verifyOf(oq)).eggs_out_days };
    });
    const todayOnly = [SIG.verify, [["greatest(public.app_today(), (e.created_at at time zone 'Asia/Baghdad')::date)", 'public.app_today()']]];
    const refined = await clockCase([]);
    const literal = await clockCase([todayOnly]);
    same({ refined, literal: { ...literal, eggs_out_days: literal.eggs_out_days >= 1 } },
      { refined: { done: 'ok', later: true, eggs_out_days: 0 }, literal: { done: 'ok', later: true, eggs_out_days: true } },
      'تسويق كُتب بيومه الحقيقيّ ثمّ ثُبّت يوم أقدم: لا خرق، والحدّ باليوم المثبَّت وحده يعدّه خرقاً');
    // الورقة والملخّص: كلّ فحص مقروء منهما يمسكه جسم مكسور.
    const readBreaks = {
      sheet_eggs_days: [[SIG.sheet, [[ANCHOR.sheetOutCols, '      eo.eggs as eggs_out, ks.version as eggs_out_version,\n']]]],
      sheet_eggs_totals: [[SIG.sheet, [[ANCHOR.sheetTotalsOut, "'eggs_out', case when f.kind = 'layer' then coalesce(sum(z.eggs_out), 0)::bigint + 1 end,"]]]],
      sheet_eggs_months: [[SIG.sheet, [[ANCHOR.monthsEggsStart, '(array_agg(w.eggs_balance order by w.d))[1] as eggs_start']]]],
      summary_eggs_balance: [[SIG.summary, [[ANCHOR.summaryOpening, 'v_eggs_balance := 0']]]],
    };
    const readCaught = {};
    for (const [name, fns] of Object.entries(readBreaks)) readCaught[name] = await mutant(db, U.owner, fns, async ({ oq }) => (await verifyOf(oq))[name]);
    t.ok(Object.values(readCaught).every((n) => n > 0), `كلّ فحص من الورقة والملخّص يمسك جسماً مكسوراً (${JSON.stringify(readCaught)})`);
    // وverify_hall_sheet (sheet_totals) يعدّ مفاتيح 0042 من الورقة نفسها: الحيّ أوّل اليوم، والأشهر، ومجموع المكسور والتسويق.
    const sheetBreaks = {
      liveStart: [[SIG.sheet, [[ANCHOR.sheetLiveWindow, '        over (order by y.d rows unbounded preceding), 0) as live_start,']]]],
      monthsDead: [[SIG.sheet, [[ANCHOR.monthsDead, 'coalesce(sum(w.dead + w.culled), 0)::bigint + 1 as dead']]]],
      totalsBroken: [[SIG.sheet, [[ANCHOR.sheetTotalsBroken, "'eggs_broken', case when f.kind = 'layer' then coalesce(sum(z.eggs_cracked), 0)::bigint end,"]]]],
      totalsOut: [[SIG.sheet, [[ANCHOR.sheetTotalsOut, "'eggs_out', case when f.kind = 'layer' then coalesce(sum(z.eggs_out), 0)::bigint + 1 end,"]]]],
    };
    const sheetCaught = {};
    for (const [label, fns] of Object.entries(sheetBreaks)) sheetCaught[label] = await mutant(db, U.owner, fns, async ({ oq }) => (await verifySheetOf(oq)).sheet_totals);
    t.ok(Object.values(sheetCaught).every((n) => n > 0), `verify_hall_sheet يمسك كلّ طفرة في مفاتيح 0042 بالورقة (${JSON.stringify(sheetCaught)})`);
  });

  // ── ١٢) الطفرات: كلّ قاعدة مكسورة يمسكها فحصها ─────────────────────────────────────────────────────────────────────────
  await section('الطفرات', async () => {
    const editB = ({ attempt }) => inside(attempt, U.owner, EDIT, [F.b, day(-2), 500, uid()]);
    const sheetDay = async (attempt, flock, on) => rowOf(await inside(attempt, U.owner, SHEET, [flock]), on);
    const summaryIn = async (oq, flock) => (await oq(SUMMARY, [flock])).rows[0].v;
    const countRejects = async (oq, flock, on, key) => (await oq('select count(*)::int as n from public.flock_day_rejects where flock_id = $1 and on_date = $2 and payload ? $3', [flock, on, key])).rows[0].n;
    const deleteFresh = async ({ attempt }, setup) => {
      const flockId = await freshFlock(attempt);
      return setup(flockId, async () => inside(attempt, U.owner, DELETE, [flockId, uid()]));
    };
    const CASES = [
      {
        name: 'التسويق: القيمة نفسها بلا اختصار',
        fns: [[SIG.out, [[ANCHOR.sameValue, '  if false then']]]],
        run: async ({ attempt }) => (await inside(attempt, U.owner, OUT, outParams({ flock: F.a, on: day(-18), eggs: 650, base: 2 })))?.eggs_out?.version,
        correct: (v) => v === 2,
      },
      {
        name: 'التسويق بلا شرط النسخة',
        fns: [[SIG.out, [[ANCHOR.versionCheck, '  if false then']]]],
        run: async ({ attempt }) => (await inside(attempt, U.owner, OUT, outParams({ flock: F.a, on: day(-18), eggs: 999, base: 1 })))?.status,
        correct: (v) => v === 'stale_eggs_out',
      },
      {
        name: 'التسويق بلا حدّه الأعلى',
        fns: [[SIG.out, [[ANCHOR.bounds, '  if p_eggs < 0 then']]]],
        run: async ({ attempt }) => (await inside(attempt, U.owner, OUT, outParams({ flock: F.a, on: day(-9), eggs: 10000001 })))?.code,
        correct: (v) => v === 'bad_value',
      },
      {
        name: 'التسويق بلا حدّه الأدنى',
        fns: [[SIG.out, [[ANCHOR.bounds, '  if p_eggs > 10000000 then']]]],
        run: async ({ attempt }) => (await inside(attempt, U.owner, OUT, outParams({ flock: F.a, on: day(-9), eggs: -1 })))?.code,
        correct: (v) => v === 'bad_value',
      },
      {
        name: 'التسويق بلا فرع المستقبل (تلميح قاعدة اليوم العامّ)',
        fns: [[SIG.out, [[ANCHOR.futureBlock, '']]]],
        run: async ({ attempt }) => {
          const answer = await inside(attempt, U.owner, OUT, outParams({ flock: F.a, on: day(1), eggs: 1 }));
          return [answer?.code, (answer?.hint ?? '').includes('التسويق')];
        },
        correct: (v) => JSON.stringify(v) === JSON.stringify(['date_in_future', true]),
      },
      {
        name: 'التسويق لوجبة اللحم',
        fns: [[SIG.out, [[KIND_BLOCK, '']]]],
        run: async ({ attempt }) => (await inside(attempt, U.owner, OUT, outParams({ flock: F.l, on: day(-2), eggs: 10 })))?.code,
        correct: (v) => v === 'eggs_on_broiler',
      },
      {
        name: 'التسويق: فحص النوع بعد الركن (وجبة اللحم تُركن من الطابور)',
        fns: [[SIG.out, [[KIND_BLOCK, ''], [ANCHOR.dayCheck, KIND_BLOCK + ANCHOR.dayCheck]]]],
        run: async ({ oq, attempt }) => {
          await inside(attempt, U.owner, LOCK, [day(-5)]);
          const answer = await inside(attempt, U.owner, OUT, outParams({ flock: F.l, on: day(-6), eggs: 1, queued: true }));
          return [answer?.code ?? answer?.status, (await oq('select count(*)::int as n from public.flock_day_rejects where flock_id = $1', [F.l])).rows[0].n];
        },
        correct: (v) => JSON.stringify(v) === JSON.stringify(['eggs_on_broiler', 0]),
      },
      {
        name: 'التسويق المركون بلا معرّف (يكتب فوق الجولة المركونة)',
        fns: [[SIG.out, [[ANCHOR.parkKey, "      null)\n    on conflict (org_id, created_by, flock_id, on_date) where visit_id is null do update"]]]],
        run: async ({ oq, attempt }) => {
          await inside(attempt, U.owner, OUT, outParams({ flock: F.c, on: PARK_DAY, eggs: 8, queued: true }));
          return countRejects(oq, F.c, PARK_DAY, 'dead');
        },
        correct: (v) => v === 1,
      },
      {
        name: 'التسويق المركون بمعرّف الكاز (يكتب فوق الكاز المركون)',
        fns: [[SIG.out, [["md5('eggs_out:' ||", "md5('kerosene:' ||"]]]],
        run: async ({ oq, attempt }) => {
          await inside(attempt, U.owner, OUT, outParams({ flock: F.c, on: PARK_DAY, eggs: 8, queued: true }));
          return countRejects(oq, F.c, PARK_DAY, 'kerosene');
        },
        correct: (v) => v === 1,
      },
      {
        name: 'التسويق المركون من جديد بلا نسخة أكبر',
        fns: [[SIG.out, [[ANCHOR.parkVersion, ANCHOR.parkVersion.replace('version + 1', 'version')]]]],
        run: async ({ oq, attempt }) => {
          const versionOf = async () => (await oq('select version from public.flock_day_rejects where id = $1', [rejectIds.eggsOut])).rows[0].version;
          const before = await versionOf();
          const parked = await inside(attempt, U.owner, OUT, outParams({ flock: F.c, on: PARK_DAY, eggs: 9, queued: true }));
          return [parked?.status, (await versionOf()) - before];
        },
        correct: (v) => JSON.stringify(v) === JSON.stringify(['parked', 1]),
      },
      {
        name: 'التسويق المركون من جديد يُبقي القرار',
        fns: [[SIG.out, [[ANCHOR.parkDecision, 'version = public.flock_day_rejects.version + 1;']]]],
        run: async ({ oq, attempt }) => {
          await inside(attempt, U.owner, DECIDE, [rejectIds.eggsOut, 'handled', 3]);
          await inside(attempt, U.owner, OUT, outParams({ flock: F.c, on: PARK_DAY, eggs: 9, queued: true }));
          return (await oq('select decision from public.flock_day_rejects where id = $1', [rejectIds.eggsOut])).rows[0].decision;
        },
        correct: (v) => v === null,
      },
      {
        name: 'الإضافة تكتب المضاف بدل أن تضيفه',
        fns: [[SIG.add, [[ANCHOR.addUpdate, 'set eggs = p_add, version = x.version + 1']]]],
        run: async ({ attempt }) => (await inside(attempt, U.owner, ADD, addParams({ flock: F.a, on: day(-18), add: 5 })))?.eggs_out?.eggs,
        correct: (v) => v === 655,
      },
      {
        name: 'الإضافة بلا نسخة أكبر',
        fns: [[SIG.add, [[ANCHOR.addUpdate, 'set eggs = coalesce(x.eggs, 0) + p_add, version = x.version']]]],
        run: async ({ attempt }) => (await inside(attempt, U.owner, ADD, addParams({ flock: F.a, on: day(-18), add: 5 })))?.eggs_out?.version,
        correct: (v) => v === 3,
      },
      {
        name: 'الإضافة بحدّها وحده لا بمجموع اليوم',
        fns: [[SIG.add, [[ANCHOR.addOver, '  if p_add > 10000000 then']]]],
        run: async ({ attempt }) => {
          await inside(attempt, U.owner, OUT, outParams({ flock: F.a, on: day(-9), eggs: 9999000 }));
          return (await inside(attempt, U.owner, ADD, addParams({ flock: F.a, on: day(-9), add: 2000 })))?.code;
        },
        correct: (v) => v === 'eggs_out_over',
      },
      {
        name: 'الإضافة تقبل الصفر',
        fns: [[SIG.add, [[ANCHOR.addBounds, '  if p_add is null or p_add < 0 or p_add > 10000000 then']]]],
        run: async ({ attempt }) => (await inside(attempt, U.owner, ADD, addParams({ flock: F.a, on: day(-18), add: 0 })))?.code,
        correct: (v) => v === 'bad_value',
      },
      {
        name: 'الإضافة لوجبة اللحم',
        fns: [[SIG.add, [[KIND_BLOCK, '']]]],
        run: async ({ attempt }) => (await inside(attempt, U.owner, ADD, addParams({ flock: F.l, on: day(-2), add: 5 })))?.code,
        correct: (v) => v === 'eggs_on_broiler',
      },
      {
        name: 'الإضافة المركونة بمعرّف اليوم (تكتب فوق إضافة قبلها)',
        fns: [[SIG.add, [[ANCHOR.addParkKey, "md5('eggs_out_add:' || coalesce(auth.uid()::text, '') || ':' || f.id::text || ':' || to_char(p_on, 'YYYY-MM-DD'))::uuid)"]]]],
        run: async ({ oq, attempt }) => {
          await inside(attempt, U.owner, ADD, addParams({ flock: F.c, on: day(-36), add: 3, queued: true }));
          await inside(attempt, U.owner, ADD, addParams({ flock: F.c, on: day(-36), add: 4, queued: true }));
          return countRejects(oq, F.c, day(-36), 'eggs_out_add');
        },
        correct: (v) => v === 2,
      },
      {
        name: 'الإضافة المركونة بمفتاح القيمة',
        fns: [[SIG.add, [[ANCHOR.addPayload, "jsonb_build_object('eggs_out', p_add)"]]]],
        run: async ({ oq, attempt }) => {
          const ref = uid();
          await inside(attempt, U.owner, ADD, addParams({ flock: F.c, on: day(-36), add: 3, ref, queued: true }));
          return (await oq('select payload from public.flock_day_rejects where client_ref = $1', [ref])).rows[0]?.payload;
        },
        correct: (v) => JSON.stringify(v) === JSON.stringify({ eggs_out_add: 3 }),
      },
      {
        name: 'الرصيد السابق: القيمة نفسها بلا اختصار',
        fns: [[SIG.opening, [[ANCHOR.openingSame, '  if false then']]]],
        run: async ({ attempt }) => (await inside(attempt, U.owner, OPENING, openingParams({ flock: F.a, eggs: 2400, base: 4 })))?.eggs_opening?.version,
        correct: (v) => v === 4,
      },
      {
        name: 'الرصيد السابق بلا شرط النسخة',
        fns: [[SIG.opening, [[ANCHOR.openingVersion, '  if false then']]]],
        run: async ({ attempt }) => (await inside(attempt, U.owner, OPENING, openingParams({ flock: F.a, eggs: 2500, base: 1 })))?.status,
        correct: (v) => v === 'stale_eggs_opening',
      },
      {
        name: 'الرصيد السابق: النسخة الفارغة ليست صفراً',
        fns: [[SIG.opening, [[ANCHOR.openingVersion, '  if p_expected_version is distinct from f.eggs_opening_version then']]]],
        run: async ({ attempt }) => (await inside(attempt, U.owner, OPENING, openingParams({ flock: F.d, eggs: 70 })))?.status,
        correct: (v) => v === 'saved',
      },
      {
        name: 'الرصيد السابق يكبّر نسخة الوجبة',
        fns: [[SIG.opening, [[ANCHOR.openingUpdate, '  update public.flocks x set eggs_opening = p_eggs, eggs_opening_version = x.eggs_opening_version + 1, version = x.version + 1\n']]]],
        run: async ({ oq, attempt }) => {
          const versionOf = async () => (await oq('select version from public.flocks where id = $1', [F.d])).rows[0].version;
          const before = await versionOf();
          await inside(attempt, U.owner, OPENING, openingParams({ flock: F.d, eggs: 70 }));
          return (await versionOf()) - before;
        },
        correct: (v) => v === 0,
      },
      {
        name: 'الرصيد السابق المركون بيوم الكتابة لا بيوم التسكين',
        fns: [[SIG.opening, [[ANCHOR.openingParkDay, "public.app_today(), p_client_ref, jsonb_build_object('eggs_opening', p_eggs)"]]]],
        run: async ({ oq, attempt }) => {
          await inside(attempt, U.owner, LOCK, [day(-15)]);
          await inside(attempt, U.owner, OPENING, openingParams({ flock: F.a, eggs: 9, base: 4, queued: true }));
          return (await oq("select on_date::text as d from public.flock_day_rejects where flock_id = $1 and payload ? 'eggs_opening'", [F.a])).rows.map((r) => r.d);
        },
        correct: (v) => JSON.stringify(v) === JSON.stringify([day(-20)]),
      },
      {
        name: 'الرصيد السابق: القفل بيوم الكتابة لا بيوم التسكين',
        fns: [[SIG.opening, [[ANCHOR.openingLock, "    when v_lock is not null and public.app_today() <= v_lock then 'period_locked' end;"]]]],
        run: async ({ attempt }) => {
          await inside(attempt, U.owner, LOCK, [day(-15)]);
          const answer = await inside(attempt, U.owner, OPENING, openingParams({ flock: F.a, eggs: 9, base: 4, queued: true }));
          return answer?.status ?? answer?.code;
        },
        correct: (v) => v === 'parked',
      },
      {
        name: 'الرصيد السابق بلا حدّه الأعلى',
        fns: [[SIG.opening, [[ANCHOR.bounds, '  if p_eggs < 0 then']]]],
        run: async ({ attempt }) => (await inside(attempt, U.owner, OPENING, openingParams({ flock: F.d, eggs: 10000001 })))?.code,
        correct: (v) => v === 'bad_value',
      },
      {
        name: 'الرصيد السابق بلا فحص التسكين (قاعدة اليوم وحدها)',
        fns: [[SIG.opening, [[ANCHOR.openingPlaced, '  if false then\n']]]],
        run: async ({ oq, attempt }) => {
          const answer = await inside(attempt, U.owner, OPENING, openingParams({ flock: await preparingFlock(oq, attempt), eggs: 5 }));
          return [answer?.code, (answer?.hint ?? '').includes('قاعة التحضير')];
        },
        correct: (v) => JSON.stringify(v) === JSON.stringify(['flock_not_placed', true]),
      },
      {
        name: 'الرصيد السابق لوجبة اللحم',
        fns: [[SIG.opening, [[KIND_BLOCK, '']]]],
        run: async ({ attempt }) => (await inside(attempt, U.owner, OPENING, openingParams({ flock: F.l, eggs: 10 })))?.code,
        correct: (v) => v === 'eggs_on_broiler',
      },
      {
        name: 'الورقة: الحيّ أوّل اليوم = آخره',
        fns: [[SIG.sheet, [[ANCHOR.sheetLiveWindow, '        over (order by y.d rows unbounded preceding), 0) as live_start,']]]],
        run: async ({ attempt }) => (await sheetDay(attempt, F.a, day(-19)))?.live_start,
        correct: (v) => v === 1000,
      },
      {
        name: 'الورقة: الرصيد بلا المكسور',
        fns: [[SIG.sheet, [[ANCHOR.sheetBalance, ANCHOR.sheetBalance.replace(' - coalesce(y.eggs_broken, 0)', '')]]]],
        run: async ({ attempt }) => (await sheetDay(attempt, F.a, day(-19)))?.eggs_balance,
        correct: (v) => v === 3095,
      },
      {
        name: 'الورقة: الرصيد ينقص المشروخ',
        fns: [[SIG.sheet, [[ANCHOR.sheetBalance, ANCHOR.sheetBalance.replace(' - coalesce(y.eggs_broken, 0)', ' - coalesce(y.eggs_broken, 0) - coalesce(y.eggs_cracked, 0)')]]]],
        run: async ({ attempt }) => (await sheetDay(attempt, F.a, day(-19)))?.eggs_balance,
        correct: (v) => v === 3095,
      },
      {
        name: 'الورقة: الرصيد بلا الرصيد السابق',
        fns: [[SIG.sheet, [[ANCHOR.sheetBalance, ANCHOR.sheetBalance.replace('coalesce(f.eggs_opening, 0) + sum(', 'sum(')]]]],
        run: async ({ attempt }) => (await sheetDay(attempt, F.a, day(-20)))?.eggs_balance,
        correct: (v) => v === 2400,
      },
      {
        name: 'الورقة: الرصيد محصور بصفر',
        fns: [[SIG.sheet, [[ANCHOR.sheetBalance, ANCHOR.sheetBalance.replace('      coalesce(f.eggs_opening, 0) + sum(', '      greatest(0, coalesce(f.eggs_opening, 0) + sum(')
          .replace('rows unbounded preceding) as eggs_balance,', 'rows unbounded preceding)) as eggs_balance,')]]]],
        run: async ({ attempt }) => (await sheetDay(attempt, F.b, day(-3)))?.eggs_balance,
        correct: (v) => v === -300,
      },
      {
        name: 'الورقة: التسويق على غير يومه',
        fns: [[SIG.sheet, [[ANCHOR.sheetOutJoin, `${ANCHOR.sheetOutJoin} + 1`]]]],
        run: async ({ attempt }) => (await sheetDay(attempt, F.a, day(-18)))?.eggs_out,
        correct: (v) => v === 650,
      },
      {
        name: 'الورقة: نسخة التسويق من صفّ الكاز',
        fns: [[SIG.sheet, [[ANCHOR.sheetOutCols, '      eo.eggs as eggs_out, ks.version as eggs_out_version,\n']]]],
        run: async ({ attempt }) => (await sheetDay(attempt, F.a, day(-6)))?.eggs_out_version,
        correct: (v) => v === 2,
      },
      {
        name: 'الأشهر: رصيد أوّل الشهر = رصيد آخر يومه الأوّل',
        fns: [[SIG.sheet, [[ANCHOR.monthsEggsStart, '(array_agg(w.eggs_balance order by w.d))[1] as eggs_start']]]],
        run: async ({ attempt }) => (await inside(attempt, U.owner, SHEET, [F.a]))?.months?.[1]?.eggs_balance_start,
        correct: (v) => v === 3267,
      },
      {
        name: 'الأشهر: الحيّ أوّل الشهر = حيّ آخر يومه الأوّل',
        fns: [[SIG.sheet, [[ANCHOR.monthsLiveStart, '(array_agg(w.live_end order by w.d))[1] as live_start']]]],
        run: async ({ attempt }) => (await inside(attempt, U.owner, SHEET, [F.a]))?.months?.[1]?.live_start,
        correct: (v) => v === 996,
      },
      {
        name: 'الأشهر: الهلاكات بلا المستبعد',
        fns: [[SIG.sheet, [[ANCHOR.monthsDead, 'coalesce(sum(w.dead), 0)::bigint as dead']]]],
        run: async ({ attempt }) => (await inside(attempt, U.owner, SHEET, [F.a]))?.months?.[0]?.dead,
        correct: (v) => v === 4,
      },
      {
        name: 'الخلاصة: الرصيد بلا الرصيد السابق',
        fns: [[SIG.summary, [[ANCHOR.summaryOpening, 'v_eggs_balance := 0']]]],
        run: async ({ oq }) => (await summaryIn(oq, F.a))?.eggs_balance,
        correct: (v) => v === 4193,
      },
      {
        name: 'الخلاصة: الرصيد بلا المكسور',
        fns: [[SIG.summary, [[ANCHOR.summaryBroken, 'sum(coalesce(x.eggs_total, 0))']]]],
        run: async ({ oq }) => (await summaryIn(oq, F.a))?.eggs_balance,
        correct: (v) => v === 4193,
      },
      {
        name: 'الخلاصة: تسويق اليوم بيوم الخادم للمغلقة (لا بيوم إغلاقها)',
        base: [UNGATED_CLOSE],
        fns: [[SIG.summary, [[ANCHOR.summaryEo, ANCHOR.summaryEo.replace('x.on_date = v_today;', 'x.on_date = public.app_today();')]]]],
        run: async ({ oq, attempt }) => {
          await closeIn(attempt, F.c, day(-2), 300);
          return (await summaryIn(oq, F.c))?.eggs_out_today;
        },
        correct: (v) => v === 200,
      },
      {
        name: 'تعديل الوجبة بلا التسويق',
        fns: [[SIG.edit, [[ANCHOR.editLine, '']]]],
        run: async (kit) => (await editB(kit))?.code,
        correct: (v) => v === 'records_before_placement',
      },
      {
        name: 'تعديل الوجبة يعدّ التسويق الممسوح',
        fns: [[SIG.edit, [[ANCHOR.editFilter, 'x.flock_id = f.id),\n']]]],
        run: async (kit) => {
          await inside(kit.attempt, U.owner, OUT, outParams({ flock: F.b, on: day(-3), eggs: null, base: 1 }));
          const answer = await editB(kit);
          return answer?.changed ?? answer?.code;
        },
        correct: (v) => v === true,
      },
      {
        name: 'الإغلاق بلا التسويق',
        base: [UNGATED_CLOSE],
        fns: [[SIG.activity, [[ANCHOR.activityUnion, '']]]],
        run: async ({ attempt }) => {
          const earliest = await inside(attempt, U.owner, EARLIEST, [F.d]);
          const answer = await closeIn(attempt, F.d, day(-4), 200);
          return [earliest, answer?.code ?? answer?.status];
        },
        correct: (v) => JSON.stringify(v) === JSON.stringify([day(-3), 'activity_after_close']),
      },
      {
        name: 'الإغلاق يعدّ التسويق الممسوح',
        base: [UNGATED_CLOSE],
        fns: [[SIG.activity, [[ANCHOR.activityFilter, 'e.flock_id = f.id\n']]]],
        run: async ({ attempt }) => {
          await inside(attempt, U.owner, OUT, outParams({ flock: F.d, on: day(-3), eggs: null, base: 1 }));
          const earliest = await inside(attempt, U.owner, EARLIEST, [F.d]);
          const answer = await closeIn(attempt, F.d, day(-4), 200);
          return [earliest, answer?.code ?? answer?.status];
        },
        correct: (v) => JSON.stringify(v) === JSON.stringify([day(-7), 'closed']),
      },
      {
        name: 'حذف الوجبة بلا التسويق',
        fns: [[SIG.deleteFlock, [[ANCHOR.deleteNaming, ''], [ANCHOR.deleteCleared, '']]]],
        run: (kit) => deleteFresh(kit, async (flockId, del) => {
          await inside(kit.attempt, U.owner, OUT, outParams({ flock: flockId, on: day(-2), eggs: 30 }));
          const blocked = await del();
          await inside(kit.attempt, U.owner, OUT, outParams({ flock: flockId, on: day(-2), eggs: null, base: 1 }));
          const deleted = await del();
          return [(blocked?.hint ?? '').includes('التسويق'), deleted?.deleted ?? deleted?.code];
        }),
        correct: (v) => JSON.stringify(v) === JSON.stringify([true, true]),
      },
      {
        name: 'حذف الوجبة لا يحذف التسويق الممسوح',
        fns: [[SIG.deleteFlock, [[ANCHOR.deleteCleared, '']]]],
        run: (kit) => deleteFresh(kit, async (flockId, del) => {
          await inside(kit.attempt, U.owner, OUT, outParams({ flock: flockId, on: day(-2), eggs: 30 }));
          await inside(kit.attempt, U.owner, OUT, outParams({ flock: flockId, on: day(-2), eggs: null, base: 1 }));
          const deleted = await del();
          return deleted?.deleted ?? deleted?.code;
        }),
        correct: (v) => v === true,
      },
      {
        name: 'حذف الوجبة يعدّ التسويق الممسوح سجلّاً',
        fns: [[SIG.deleteFlock, [[ANCHOR.deleteNamingFilter, "x.flock_id = f.id) then\n    v_has := v_has || 'التسويق'::text;"]]]],
        run: (kit) => deleteFresh(kit, async (flockId, del) => {
          await inside(kit.attempt, U.owner, OUT, outParams({ flock: flockId, on: day(-2), eggs: 30 }));
          await inside(kit.attempt, U.owner, OUT, outParams({ flock: flockId, on: day(-2), eggs: null, base: 1 }));
          const deleted = await del();
          return deleted?.deleted ?? deleted?.code;
        }),
        correct: (v) => v === true,
      },
      {
        name: 'حذف الوجبة بلا الرصيد السابق',
        fns: [[SIG.deleteFlock, [[ANCHOR.deleteOpening, '']]]],
        run: (kit) => deleteFresh(kit, async (flockId, del) => {
          await inside(kit.attempt, U.owner, OPENING, openingParams({ flock: flockId, eggs: 40 }));
          const answer = await del();
          return [answer?.code, (answer?.hint ?? '').includes('رصيد البيض السابق')];
        }),
        correct: (v) => JSON.stringify(v) === JSON.stringify(['flock_has_records', true]),
      },
      {
        name: 'حذف الوجبة يعدّ الرصيد السابق الممسوح سجلّاً',
        fns: [[SIG.deleteFlock, [[ANCHOR.deleteOpeningCond, '  if f.eggs_opening_version > 0 then\n']]]],
        run: (kit) => deleteFresh(kit, async (flockId, del) => {
          await inside(kit.attempt, U.owner, OPENING, openingParams({ flock: flockId, eggs: 40 }));
          await inside(kit.attempt, U.owner, OPENING, openingParams({ flock: flockId, eggs: null, base: 1 }));
          const deleted = await del();
          return deleted?.deleted ?? deleted?.code;
        }),
        correct: (v) => v === true,
      },
    ];
    const outcomes = [];
    for (const c of CASES) {
      const real = await mutant(db, U.owner, c.base ?? [], (kit) => c.run(kit));
      const broken = await mutant(db, U.owner, [...(c.base ?? []), ...c.fns], (kit) => c.run(kit));
      outcomes.push({ name: c.name, real: c.correct(real), caught: !c.correct(broken), shown: JSON.stringify(real), broken: JSON.stringify(broken) });
    }
    t.same(outcomes.filter((o) => !o.real).map((o) => `${o.name}: ${o.shown}`), [], `الطفرات (${CASES.length}): الشفرة الحقيقية بالصحيح في كلّ حالة`);
    t.same(outcomes.filter((o) => !o.caught).map((o) => `${o.name}: ${o.broken}`), [], `الطفرات: ${outcomes.filter((o) => o.caught).length} من ${CASES.length} مُسكت`);
    if (process.env.EGGS_MUTANTS_OUT) writeFileSync(process.env.EGGS_MUTANTS_OUT, JSON.stringify(outcomes, null, 1));
  });

  // ── ١٣) ملفّ التراجع يرجّع الأجسام القديمة حرفاً، والهجرة تغيّرها ──────────────────────────────────────────────────────────────
  await section('التراجع', async () => {
    const HEADS = [
      ['0038_hall_sections.sql', 'public.hall_sheet'], ['0038_hall_sections.sql', 'private.flock_summary'], ['0039_delete_hall.sql', 'public.edit_flock'],
      ['0039_delete_hall.sql', 'public.delete_flock'], ['0039_delete_hall.sql', 'public.verify_hall_sheet'], ['0037_kerosene.sql', 'private.flock_activity_after'],
    ];
    const rollback = readFileSync(path.join(MIGRATIONS, 'rollback_0042.sql'), 'utf8');
    const migration = readFileSync(path.join(MIGRATIONS, '0042_eggs_register.sql'), 'utf8');
    same(HEADS.filter(([file, head]) => !rollback.includes(bodyOf(file, head))).map(([, head]) => head), [],
      'ملفّ التراجع يرجّع الأجسام الستّة كما في آخر هجرة عرّفتها (0038 و0039 و0037) حرفاً');
    same(HEADS.filter(([file, head]) => migration.includes(bodyOf(file, head)) || !migration.includes(`create or replace function ${head}(`)).map(([, head]) => head), [],
      'والهجرة تعيد تعريف الستّة كلّها بجسم غير جسمها القديم');
  });

  same(await db.asService(verifyOf), VERIFY_ZERO, 'الثابت صفر في نهاية الملفّ');
  if (process.env.EGGS_SAMPLES_OUT) {
    writeFileSync(process.env.EGGS_SAMPLES_OUT, JSON.stringify({
      _note: `عيّنات القاعدة الحقيقية (supabase/tests/eggs.test.mjs بـEGGS_SAMPLES_OUT، اليوم المثبَّت ${TODAY}). hall_sheet_layer «قاعة البيض 1»: 1,000 دجاجة من ${PLACED.on}، رصيد سابق 2,400 بالنسخة 4، وإنتاج ستّة أيّام، وتسويق بالكتابة والإضافة ويوم مُسح (${day(-6)}: بيض فارغ بالنسخة 2)، عبر شهرين. hall_sheet_negative رصيد سالب. hall_sheet_broiler مفاتيح البيض فارغة.`,
      ...samples,
    }, null, 1) + '\n');
  }
}
