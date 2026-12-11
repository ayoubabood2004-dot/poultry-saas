// «إشعار المساء» (0045، العقد docs/plans/0045/contract-0045.md؛ DECISIONS 2026-12-11): اشتراك الهاتف (push_status وpush_subscribe وpush_unsubscribe)،
// والتجربة (push_test)، والحجز والنتائج بمفتاح الخادم (push_claim وpush_done)، ونصّ الخلاصة (private.push_evening_text وpush_digest)، وverify_push.
// البذرة: «مزرعة المساء» بالأدوار الثمانية وثلاثة حقول («حقل البيض» و«حقل الجنوب» و«حقل المساء»، و«قاعة 1» في حقلين) وأربعة أفواج اليوم: هلاكات مسجّلة
// (وصفراً) وقاعة بلا تسجيل، وعلف موزون وسطر بلا وزن، وغاز، وبيض، ولقاحات الغد واليوم والمتأخّرة؛ و«منشأة ثانية» بفوج بلا تسجيل (نصّ كلّ مستلم بهويّته)،
// و«منشأة بلا طيور». الساعة private.push_clock() تُستبدل بوقت ثابت (وapp_today() بيومه في بغداد) وتعود كما كانت في finally؛ والحجز بمفتاح الخادم
// (service_role بحدوده) يثبت كطلب الوظيفة، والهويّة بعده كما كانت قبله.
// الخطّ الزمنيّ: قبل المفتاح؛ الاشتراك ورفضه بترتيبه؛ الهاتف بين مستخدمين ومنشأتين (taken وreplaced)؛ حدّ العشرة؛ الإيقاف من أيّ حامل؛ التجربة وانتظارها
// وحدّها اليوميّ؛ حجز التجارب ونتائجه (2xx و404/410 و403 و500 والغائب والمكرّر والمشوَّه)؛ نافذة المساء (19:59 و20:02 للتجارب ثمّ 20:05) ونصّه حرفاً لكلّ
// منشأة؛ الإعادة بعد عشر دقائق بالنصّ نفسه وحدّ المحاولات الثلاث (والمحجوز ثلاثاً بلا نتيجة no_result)؛ الحادية عشرة؛ اليوم التالي بعضو خرج وعضو انتقل
// وحساب محظور؛ تغيير المفتاح؛ حجزان متزامنان وتفعيلان متزامنان؛ ومهلة التجربة من حجزها، والاشتراك مربوط بجلسة الدخول (الخروج أو انتهاء الجلسة
// يطويه)، والخلاصة الأبطأ من حدّ الطلب؛ ثمّ الثابت وطفراته والدوالّ الصافية (الفوج المغلق، والأسماء المكرّرة، وحدّ الحمولة بالبايت).
// منشآت هذا الملفّ وحدها: المعرّفات d4545000 والهواتف 96477045450.
import { createHash } from 'node:crypto';
import { applyRequestLimits, sessionOf } from './db.mjs';
import { call, makeOrg, uid } from './ledger-kit.mjs';
import { postedOpening } from './stock-kit.mjs';

const TODAY = '2026-12-01';
const DAY_MS = 86400000;
const addDays = (on, n) => new Date(Date.parse(`${on}T00:00:00Z`) + n * DAY_MS).toISOString().slice(0, 10);
const day = (n) => addDays(TODAY, n);
const id = (n) => `d4545000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const phone = (n) => `96477045450${String(n).padStart(2, '0')}`;
/** ساعة بغداد (UTC+3 بلا توقيت صيفيّ) في اليوم day(n) ← لحظة ISO بالـUTC. */
const clock = (n, hms) => {
  const [h, m, s = 0] = hms.split(':').map(Number);
  return new Date(Date.parse(`${day(n)}T00:00:00Z`) + ((h - 3) * 3600 + m * 60 + s) * 1000).toISOString();
};
const ms = (v) => (v === null || v === undefined ? null : v instanceof Date ? v.getTime() : Date.parse(v));

const KEY1 = `B${'K'.repeat(86)}`;
const KEY2 = `B${'Q'.repeat(86)}`;
const p256 = (c) => `B${c.repeat(86)}`;
const secret = (c) => c.repeat(22);
const fcm = (name) => `https://fcm.googleapis.com/fcm/send/${name}`;
const moz = (name) => `https://updates.push.services.mozilla.com/wpush/v2/${name}`;
const apple = (name) => `https://web.push.apple.com/${name}`;
const wns = (name) => `https://wns2-par02p.notify.windows.com/w/?token=${name}`;
const hashOf = (endpoint) => createHash('sha256').update(endpoint, 'utf8').digest('hex');
// الحركات (الشدّة والفتحة) قد تُكتب بترتيبين؛ المقارنة بعد NFC.
const nfc = (v) => (typeof v === 'string' ? v.normalize('NFC') : v);
const sorted = (v) => (Array.isArray(v) ? v.map(sorted) : v && typeof v === 'object' && !(v instanceof Date)
  ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, sorted(v[k])])) : nfc(v ?? null));

const STATUS = 'select public.push_status($1) as v';
const SUBSCRIBE = 'select public.push_subscribe($1, $2, $3, $4) as v';
const UNSUBSCRIBE = 'select public.push_unsubscribe($1) as v';
const TEST = 'select public.push_test($1) as v';
const DEAD = 'select public.set_flock_dead($1, $2, $3, $4, false) as v';
const GAS = 'select public.add_flock_gas($1, $2, $3, $4, false) as v';
const VISIT = 'select public.save_flock_visit($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15) as v';
const SERVICE_CLAIMS = JSON.stringify({ role: 'service_role' });
const ROLE_KEYS = ['owner', 'manager', 'storekeeper', 'accountant', 'mill', 'hatchery', 'worker', 'viewer'];
const CHECKS = ['push_live_endpoint_once', 'push_retired_pairs', 'push_endpoint_rows', 'push_evening_once', 'push_built_rows', 'push_sent_codes',
  'push_no_money', 'push_key_alive', 'push_text_size', 'push_member_claimed', 'push_text_org', 'push_done_at', 'push_evening_enabled'];
/** حدّ الحمولة بالبايت (jsonb::text، وهو ≥ JSON.stringify): Firefox على أندرويد لا يقبل فوق 2,912 بايتاً من النصّ الصريح (المراجعة FN-3). */
const PAYLOAD_MAX = 2800;
const ZERO = Object.fromEntries(CHECKS.map((c) => [c, 0]));

const URL_TODAY = '/halls/day?on=2026-12-01';
const TITLE_A = 'مزرعة المساء · خلاصة يوم 01/12/2026';
const BODY_A = [
  'الهلاكات: 5 · الطيور الحيّة: 4,395',
  'لم تُسجَّل هلاكات اليوم في: قاعة 2',
  'العلف المرسل: 350.5 كغم · سطور بلا وزن: 1',
  'عدد قناني الغاز: 3',
  'عدد البيض المنتج: 1,500',
  'لقاحات الغد: غمبورو في قاعة 1 (حقل الجنوب)؛ نيوكاسل في قاعة 1 (حقل المساء)',
  'لقاحات اليوم لم تُؤشَّر: نيوكاسل في قاعة 2',
  'لقاحات متأخّرة لم تُؤشَّر: 3',
].join('\n');
const TITLE_B = 'منشأة ثانية · خلاصة يوم 01/12/2026';
const BODY_B = ['الطيور الحيّة: 300', 'لم تُسجَّل هلاكات اليوم في: قاعة ب1'].join('\n');
const MONEY_WORDS = /(دينار|دنانير|فلس|فلوس|IQD)/u;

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

  // ── الأدوات ──────────────────────────────────────────────────────────────────────────────────────────────────────
  const owner = (sql, params) => db.asOwner((q) => q(sql, params), null, { commit: true });
  /** private.push_clock() = iso وapp_today() = يومه في بغداد لحدّ ما تخلص fn، ثمّ تعريفاهما كما كانا حرفاً. */
  const atClock = async (iso, fn) => {
    const original = (await db.admin("select pg_get_functiondef('private.push_clock()'::regprocedure) as d")).rows[0].d;
    const local = new Date(Date.parse(iso) + 3 * 3600000).toISOString().slice(0, 10);
    await owner(`create or replace function private.push_clock() returns timestamptz language sql stable set search_path = pg_catalog, pg_temp as $$ select timestamptz '${iso}' $$`);
    try {
      return await db.setToday(local, fn);
    } finally {
      await owner(original);
    }
  };
  /** بمفتاح الخادم (service_role بحدوده، كطلب وظيفة الحافّة) ويثبت. */
  const service = async (fn) => {
    await db.admin('begin');
    let ok = false;
    try {
      await db.admin("select set_config('request.jwt.claims', $1, true)", [SERVICE_CLAIMS]);
      await applyRequestLimits((text, params) => db.admin(text, params), 'service_role');
      await db.admin('set local role service_role');
      const value = await fn((text, params) => db.admin(text, params));
      ok = true;
      return value;
    } finally {
      await db.admin(ok ? 'commit' : 'rollback');
    }
  };
  const claim = (limit = 50, testsOnly = false) => service(async (q) => {
    const v = (await q('select public.push_claim($1, $2) as v', [limit, testsOnly])).rows[0].v;
    const after = (await q("select current_setting('request.jwt.claims', true) as c, coalesce(current_setting('request.jwt.claim.sub', true), '') as s")).rows[0];
    if (after.c !== SERVICE_CLAIMS || after.s !== '') throw new Error(`الهويّة لم تعد بعد الحجز: ${JSON.stringify(after)}`);
    return v;
  });
  const done = (results) => service(async (q) => (await q('select public.push_done($1::jsonb) as v', [JSON.stringify(results)])).rows[0].v);
  const doneError = async (results) => {
    try {
      await done(results);
      return 'ok';
    } catch (error) {
      return error.message;
    }
  };
  const verify = () => service(async (q) => Object.fromEntries((await q('select check_name, violations::int as v from public.verify_push()')).rows.map((r) => [r.check_name, r.v])));
  const run = (user, sql, params) => call(db, user, sql, params);
  /** النداء برمز جلسة بعينها (session: null رمز بلا session_id). */
  const runIn = (user, session, sql, params) => call(db, user, sql, params, { session });
  /** الدخول يُدرج صفّ auth.sessions والخروج يحذفه (كخدمة الدخول)؛ notAfter انتهاء الجلسة إن وُجد. */
  const signIn = (user, session = sessionOf(user), notAfter = null) => db.admin(`insert into auth.sessions (id, user_id, created_at, updated_at, aal, not_after)
      values ($1, $2, now(), now(), 'aal1', $3) on conflict (id) do update set not_after = excluded.not_after`, [session, user, notAfter]);
  const signOut = (session) => db.admin('delete from auth.sessions where id = $1', [session]);
  const must = async (user, sql, params) => {
    const r = await run(user, sql, params);
    if (!r.ok) throw new Error(`${sql}: ${r.code} ${r.hint}`);
    return r.value;
  };
  const refused = (r, code, label) => t.eq(r.ok ? 'ok' : r.code, code, label);
  const denied = (r, label) => t.ok(!r.ok && String(r.code).startsWith('42501'), `${label}: ${r.ok ? 'نجح' : r.code}`);
  const status = (user, endpoint) => must(user, STATUS, [endpoint]);
  const subscribe = (user, endpoint, key = KEY1, keys = ['C', 'd']) => run(user, SUBSCRIBE, [endpoint, p256(keys[0]), secret(keys[1]), key]);
  const unsubscribe = (user, endpoint) => run(user, UNSUBSCRIBE, [endpoint]);
  const test = (user, endpoint) => run(user, TEST, [endpoint]);
  /** الحال بأوقات أرقاماً (اللحظة لا تتبع منطقة الجلسة). */
  const view = (s) => ({ ...s, since: ms(s.since), last: s.last ? { ...s.last, at: ms(s.last.at) } : null });
  const subRow = async (user, endpoint) => (await db.admin(`select id, org_id, retired_reason, enabled_at, seen_at, retired_at, vapid_key, session_id
      from public.push_subscriptions where user_id = $1 and endpoint_hash = $2 order by created_at desc, id desc limit 1`, [user, hashOf(endpoint)])).rows[0] ?? null;
  const sendRow = async (sendId) => (await db.admin(`select id, org_id, subscription_id, kind, on_date::text as on_date, status, title, body, url, tag, attempts, result_code, error,
      claimed_at, done_at, created_at, created_by, text_org from public.push_sends where id = $1`, [sendId])).rows[0] ?? null;
  const liveCount = async (user) => (await db.admin('select count(*)::int as v from public.push_subscriptions where user_id = $1 and retired_at is null', [user])).rows[0].v;

  // ── البذرة ───────────────────────────────────────────────────────────────────────────────────────────────────────
  const A = await makeOrg(db, {
    name: 'مزرعة المساء',
    id,
    phone,
    roles: [
      ['owner', 'owner'],
      ['manager', 'manager'],
      ['storekeeper', 'storekeeper', ['feed_mill', 'general']],
      ['accountant', 'accountant'],
      ['mill', 'mill_operator', ['feed_mill']],
      ['hatchery', 'hatchery_operator', ['hatchery']],
      ['worker', 'hall_worker', ['broiler']],
      ['viewer', 'viewer'],
    ],
  });
  const B = await makeOrg(db, { name: 'منشأة ثانية', id: (n) => id(20 + n), phone: (n) => phone(20 + n), roles: [['owner', 'owner']] });
  const C = await makeOrg(db, { name: 'منشأة بلا طيور', id: (n) => id(30 + n), phone: (n) => phone(30 + n), roles: [['owner', 'owner']] });
  const U = A.users;
  const one = must;
  const WH = Object.fromEntries((await db.admin('select kind, id from public.warehouses where org_id = $1', [A.org])).rows.map((r) => [r.kind, r.id]));
  const site = (user, division, name) => one(user, "insert into public.sites (division_id, name, kind) values ($1, $2, 'farm') returning id", [division, name]);
  const hall = (user, siteId, name) => one(user, 'insert into public.halls (site_id, name) values ($1, $2) returning id', [siteId, name]);
  const place = async (user, hallId, on, count, age0 = 0) => (await one(user, 'select public.open_flock($1, $2, $3, $4, null, $5) as v', [hallId, on, count, age0, uid()])).flock_id;
  const S = { egg: await site(U.owner, A.divisions.layer, 'حقل البيض'), south: await site(U.owner, A.divisions.broiler, 'حقل الجنوب'),
    eve: await site(U.owner, A.divisions.broiler, 'حقل المساء') };
  const H = { egg: await hall(U.owner, S.egg, 'قاعة البيّاض'), south1: await hall(U.owner, S.south, 'قاعة 1'), eve1: await hall(U.owner, S.eve, 'قاعة 1'),
    eve2: await hall(U.owner, S.eve, 'قاعة 2'), eve3: await hall(U.owner, S.eve, 'قاعة 3') };
  const item = (name, kind, unit) => one(U.owner, 'insert into public.items (name, kind, base_unit) values ($1, $2, $3) returning id', [name, kind, unit]);
  const I = { feed: await item('علف المساء', 'feed', 'kg'), loose: await item('علف المساء بلا وزن', 'feed', 'pc') };
  await postedOpening(db, U.owner, WH.feed, day(-30), [{ item: I.feed, qty: 5000, value: '2500000.00' }, { item: I.loose, qty: 20, value: '100000.00' }]);
  const V = { nd: id(101), gum: id(102) };
  await one(U.manager, 'select public.save_vaccine($1, $2, null, null) as v', [V.nd, 'نيوكاسل']);
  await one(U.manager, 'select public.save_vaccine($1, $2, null, null) as v', [V.gum, 'غمبورو']);
  await one(U.manager, 'select public.save_vaccine_program($1, $2, $3::jsonb, 0) as v',
    ['broiler', 42, JSON.stringify([{ vaccine_id: V.gum, age_day: 4 }, { vaccine_id: V.nd, age_day: 5 }, { vaccine_id: V.nd, age_day: 11 }])]);
  const F = {};
  await db.setToday(day(-10), async () => {
    F.eve1 = await place(U.manager, H.eve1, day(-10), 1000);
  });
  await db.setToday(day(-5), async () => {
    F.eve2 = await place(U.manager, H.eve2, day(-5), 800);
  });
  await db.setToday(day(-3), async () => {
    F.south1 = await place(U.manager, H.south1, day(-3), 600);
  });
  await db.setToday(day(-2), async () => {
    F.egg = await place(U.manager, H.egg, day(-2), 2000, 150);
  });
  // اليوم: هلاكات «قاعة 1» في الحقلين (3 وصفر) والبيّاض (2 ببيضه)، و«قاعة 2» بلا تسجيل؛ وعلف 250.5 و100 كيلو وسطر بلا وزن؛ وغاز 2 و1.
  await one(U.worker, DEAD, [F.eve1, TODAY, 3, uid()]);
  await one(U.worker, DEAD, [F.south1, TODAY, 0, uid()]);
  const visit = await one(U.worker, VISIT, [uid(), F.egg, TODAY, new Date(Date.now() - 3600000).toISOString(), 2, null, null, 1500, null, null, null, null, false, uid(), false]);
  if (visit.status !== 'saved') throw new Error(`زيارة البيّاض: ${JSON.stringify(visit)}`);
  const issue = (flock, itemId, qty) => one(U.manager, 'select public.record_flock_issue($1, $2, $3, $4, $5, $6, $7, $8) as v', [uid(), uid(), uid(), flock, itemId, qty, TODAY, WH.feed]);
  await issue(F.eve1, I.feed, '250.5');
  await issue(F.eve2, I.feed, '100');
  await issue(F.south1, I.loose, '2');
  await one(U.worker, GAS, [F.eve1, TODAY, 2, uid()]);
  await one(U.worker, GAS, [F.eve2, TODAY, 1, uid()]);
  const flags = Object.fromEntries((await db.admin('select flock_id, dead_entered from public.flock_daily where org_id = $1 and on_date = $2', [A.org, TODAY])).rows
    .map((r) => [r.flock_id, r.dead_entered]));
  same([flags[F.eve1], flags[F.south1], flags[F.egg], flags[F.eve2] ?? false], [true, true, true, false], 'البذرة: علامة «سُجّلت هلاكات اليوم» كما يُراد');
  // «منشأة ثانية»: فوج بلا تسجيل.
  const bSite = await site(B.users.owner, B.divisions.broiler, 'حقل باء');
  const bHall = await hall(B.users.owner, bSite, 'قاعة ب1');
  await db.setToday(day(-2), async () => {
    F.b = await place(B.users.owner, bHall, day(-2), 300);
  });
  // كلّ مستخدم داخل بجلسته (sessionOf): رمزه يحمل session_id وصفّه في auth.sessions، كما يصنع الدخول.
  for (const user of [...Object.values(A.users), ...Object.values(B.users), ...Object.values(C.users)]) await signIn(user);
  // القارئ الحقيقيّ يعطي حال كلّ فوج، والنصّ يقرؤها (المراجعة DB-1: الفوج المغلق لا ينتظر جولة، وset_flock_dead يرفضه).
  same(await db.asOwner(async (q) => (await q("select jsonb_path_query_array(public.halls_day($1), '$.sites[*].halls[*].flock.status') as v", [TODAY])).rows[0].v, U.owner),
    ['active', 'active', 'active', 'active'], 'البذرة: halls_day يعطي حال كلّ فوج');

  const E = {
    owner: fcm('owner-a'), manager: moz('manager-a'), storekeeper: apple('storekeeper-a'), accountant: wns('accountant-a'), mill: fcm('mill-a'),
    hatchery: fcm('hatchery-a'), worker: fcm('worker-1'), viewer: fcm('viewer-a'), b: fcm('owner-b'), c: fcm('owner-c'), shared: fcm('shared'),
    late: fcm('late'), race: fcm('race'),
  };
  const WK = (n) => (n === 1 ? E.worker : fcm(`worker-${n}`));
  const O = (n) => fcm(`owner-o${n}`);

  // ── قبل المفتاح، والصلاحيات ─────────────────────────────────────────────────────────────────────────────────────
  await section('قبل المفتاح', () => atClock(clock(0, '09:00'), async () => {
    same(view(await status(U.owner, null)), { key: null, state: 'off', same_user: false, since: null, last: null, test_wait: 0 }, 'قبل المفتاح: الحال بلا مفتاح');
    refused(await subscribe(U.owner, E.owner), 'push_not_ready', 'قبل المفتاح: التفعيل يُرفض');
    same(await claim(), { key: null, on: null, more: false, sends: [] }, 'قبل المفتاح: الحجز فارغ');
    const bad = await db.asOwner(async (q) => {
      try {
        await q('select private.set_push_key($1)', ['BAD']);
        return 'ok';
      } catch (error) {
        return error.message;
      }
    });
    t.eq(bad, 'push_bad_key', 'مفتاح بشكل خاطئ يُرفض');
    await owner('select private.set_push_key($1)', [KEY1]);
    t.eq((await db.admin('select public_key from private.push_config')).rows[0].public_key, KEY1, 'المفتاح العامّ حُفظ');
  }));

  await section('الصلاحيات', async () => {
    denied(await run(U.owner, 'select public.push_claim(1, false) as v'), 'المستخدم لا يحجز');
    denied(await run(U.owner, "select public.push_done('[]'::jsonb) as v"), 'المستخدم لا يكتب النتائج');
    denied(await run(U.owner, 'select count(*) as v from public.verify_push()'), 'المستخدم لا يقرأ الثابت');
    denied(await run(U.owner, 'select private.set_push_key($1) as v', [KEY2]), 'المستخدم لا يغيّر المفتاح');
    denied(await run(U.owner, 'select count(*) as v from private.push_endpoints'), 'المستخدم لا يقرأ النقاط');
    denied(await run(U.owner, "insert into public.push_sends (subscription_id, kind, on_date, status) values ($1, 'test', $2, 'due') returning id", [uid(), TODAY]),
      'المستخدم لا يكتب الإشعارات مباشرة');
    denied(await run(U.owner, 'update public.push_subscriptions set retired_at = now() where true returning id'), 'المستخدم لا يعدّل الاشتراكات مباشرة');
    const anon = await db.asAnon(async (q) => {
      try {
        await q(STATUS, [null]);
        return 'ok';
      } catch (error) {
        return error.code;
      }
    });
    t.eq(anon, '42501', 'بلا دخول: لا حال');
    await db.admin('insert into auth.users (id, phone, phone_confirmed_at) values ($1, $2, now())', [id(40), phone(40)]);
    refused(await run(id(40), STATUS, [null]), 'forbidden', 'من لا منشأة له: لا حال');
    refused(await run(id(40), SUBSCRIBE, [E.owner, p256('C'), secret('d'), KEY1]), 'forbidden', 'من لا منشأة له: لا تفعيل');
  });

  // ── الاشتراك ─────────────────────────────────────────────────────────────────────────────────────────────────────
  const T1 = clock(0, '09:10');
  await section('رفض التفعيل بترتيبه', () => atClock(T1, async () => {
    // الجلسة أوّلاً (المراجعة UI-1b): رمز بلا session_id، أو بجلسة لا صفّ لها، أو بجلسة غيره، أو بمعرّف مشوّه — قبل المفتاح والنقطة.
    for (const [session, label] of [[null, 'رمز بلا جلسة'], [uid(), 'جلسة لا صفّ لها'], [sessionOf(U.manager), 'جلسة مستخدم آخر'], ['not-a-uuid', 'معرّف جلسة مشوّه']]) {
      refused(await runIn(U.owner, session, SUBSCRIBE, ['http://evil.example/x', p256('C'), secret('d'), KEY2]), 'push_no_session', `${label}: لا تفعيل`);
    }
    refused(await subscribe(U.owner, 'http://evil.example/x', KEY2), 'push_key_changed', 'المفتاح قبل النقطة');
    refused(await subscribe(U.owner, 'http://evil.example/x', null), 'push_key_changed', 'بلا مفتاح: تغيّر المفتاح');
    for (const bad of ['http://evil.example/x', 'https://fcm.googleapis.com.evil.example/x', 'https://fcm.googleapis.com', 'https://FCM.googleapis.com/x',
      fcm('a b'), fcm('x'.repeat(1000)), 'https://a.b.notify.windows.com/x', 'https://x.notify.windows.com.evil/x', 'https://web.push.apple.com.evil/x', null]) {
      refused(await subscribe(U.owner, bad), 'push_bad_endpoint', `نقطة مرفوضة «${String(bad).slice(0, 60)}»`);
    }
    refused(await run(U.owner, SUBSCRIBE, [E.owner, 'short', secret('d'), KEY1]), 'push_bad_keys', 'p256dh قصير');
    refused(await run(U.owner, SUBSCRIBE, [E.owner, null, secret('d'), KEY1]), 'push_bad_keys', 'p256dh فارغ');
    refused(await run(U.owner, SUBSCRIBE, [E.owner, p256('C'), 'abcdefghijklmnopqrstu=', KEY1]), 'push_bad_keys', 'auth بحشو');
    refused(await run(U.owner, SUBSCRIBE, [E.owner, p256('C'), null, KEY1]), 'push_bad_keys', 'auth فارغ');
    t.eq((await db.admin('select count(*)::int as v from public.push_subscriptions where org_id = any($1::uuid[])', [[A.org, B.org, C.org]])).rows[0].v, 0, 'الرفض لا يكتب شيئاً');
  }));

  await section('التفعيل لكلّ دور', () => atClock(T1, async () => {
    for (const key of ROLE_KEYS) {
      same(view(await status(U[key], null)), { key: KEY1, state: 'off', same_user: false, since: null, last: null, test_wait: 0 }, `${key}: الحال قبل التفعيل`);
      const r = await subscribe(U[key], E[key]);
      t.ok(r.ok && r.value.state === 'on', `${key}: فُعّل (${r.ok ? r.value.state : r.code})`);
      const off = await unsubscribe(U[key], fcm(`nobody-${key}`));
      t.ok(off.ok && off.value.state === 'off', `${key}: إيقاف نقطة لا اشتراك لها بلا أثر`);
    }
    same(view((await subscribe(B.users.owner, E.b)).value), { key: KEY1, state: 'on', same_user: false, since: ms(T1), last: null, test_wait: 0 }, 'المنشأة الثانية: فُعّل');
    t.ok((await subscribe(C.users.owner, E.c)).ok, 'المنشأة الثالثة: فُعّل');
    same(view(await status(U.owner, E.owner)), { key: KEY1, state: 'on', same_user: false, since: ms(T1), last: null, test_wait: 0 }, 'المالك: الحال بعد التفعيل');
    const row = await subRow(U.owner, E.owner);
    same({ org: row.org_id, reason: row.retired_reason, key: row.vapid_key, enabled: ms(row.enabled_at), seen: ms(row.seen_at), session: row.session_id },
      { org: A.org, reason: null, key: KEY1, enabled: ms(T1), seen: ms(T1), session: sessionOf(U.owner) }, 'صفّ الاشتراك بجلسة الدخول التي فعّلته');
    same((await db.admin('select endpoint, p256dh, auth_secret from private.push_endpoints where subscription_id = $1', [row.id])).rows,
      [{ endpoint: E.owner, p256dh: p256('C'), auth_secret: secret('d') }], 'النقطة ومفتاحاها في الجدول الخاصّ');
    t.eq(await must(U.owner, 'select count(*)::int as v from public.push_subscriptions'), 1, 'المالك يرى اشتراكه وحده');
    t.eq(await must(U.manager, 'select count(*)::int as v from public.push_subscriptions where user_id <> auth.uid()'), 0, 'المدير لا يرى اشتراك غيره');
    t.eq(await must(B.users.owner, 'select count(*)::int as v from public.push_subscriptions'), 1, 'المنشأة الثانية ترى اشتراكها وحده');
  }));

  const T2 = clock(0, '09:15');
  await section('إعادة التفعيل بلا أثر', () => atClock(T2, async () => {
    const before = await subRow(U.owner, E.owner);
    const r = await subscribe(U.owner, E.owner, KEY1, ['E', 'f']);
    same(view(r.value), { key: KEY1, state: 'on', same_user: false, since: ms(T1), last: null, test_wait: 0 }, 'التفعيل مرّة ثانية: on منذ الأولى');
    const after = await subRow(U.owner, E.owner);
    same([after.id, ms(after.enabled_at), ms(after.seen_at)], [before.id, ms(T1), ms(T2)], 'الصفّ نفسه، والتفعيل كما كان، والرؤية الآن');
    same((await db.admin('select p256dh, auth_secret from private.push_endpoints where subscription_id = $1', [after.id])).rows,
      [{ p256dh: p256('E'), auth_secret: secret('f') }], 'مفتاحا الهاتف الجديدان');
    t.eq((await db.admin('select count(*)::int as v from public.push_subscriptions where user_id = $1', [U.owner])).rows[0].v, 1, 'لا صفّ ثانٍ');
  }));

  await section('الهاتف بين مستخدمين ومنشأتين', async () => {
    await atClock(T2, async () => {
      same(view(await status(U.manager, E.owner)), { key: KEY1, state: 'taken', same_user: false, since: null, last: null, test_wait: 0 }, 'هاتف غيره: taken بلا تفاصيل');
      t.ok((await subscribe(U.accountant, E.shared)).ok, 'المحاسب فعّل الهاتف المشترك');
      t.ok((await subscribe(U.viewer, E.shared)).ok, 'ثمّ المشاهد على الهاتف نفسه');
      t.eq((await subRow(U.accountant, E.shared)).retired_reason, 'replaced', 'صفّ المحاسب طُوي replaced');
      t.eq((await status(U.accountant, E.shared)).state, 'taken', 'والمحاسب يراه taken');
    });
    const T2b = clock(0, '09:16');
    await atClock(T2b, async () => {
      t.ok((await subscribe(U.accountant, E.shared)).ok, 'المحاسب يعيده');
      const back = await subRow(U.accountant, E.shared);
      same([back.retired_reason, ms(back.enabled_at)], [null, ms(T2b)], 'صفّه نفسه حيّ، وتفعيله الآن');
      t.eq((await subRow(U.viewer, E.shared)).retired_reason, 'replaced', 'وصفّ المشاهد replaced');
      t.ok((await subscribe(B.users.owner, E.shared)).ok, 'منشأة أخرى على الهاتف نفسه');
      t.eq((await subRow(U.accountant, E.shared)).retired_reason, 'replaced', 'صفّ المحاسب replaced');
      t.eq((await status(U.accountant, E.shared)).state, 'taken', 'والمحاسب يراه taken بلا اسم المنشأة');
      t.eq((await status(B.users.owner, E.shared)).state, 'on', 'والمنشأة الثانية on');
      same((await db.admin(`select count(*)::int as rows, count(*) filter (where retired_at is null)::int as live from public.push_subscriptions
        where endpoint_hash = $1`, [hashOf(E.shared)])).rows[0], { rows: 3, live: 1 }, 'ثلاثة صفوف للهاتف وحيّ واحد');
    });
  });

  await section('حدّ العشرة', async () => {
    await atClock(clock(0, '09:20'), async () => {
      for (let n = 2; n <= 10; n += 1) t.ok((await subscribe(U.worker, WK(n))).ok, `العامل: هاتف ${n}`);
      t.eq(await liveCount(U.worker), 10, 'عشرة حيّة');
    });
    await atClock(clock(0, '09:21'), async () => {
      for (const n of [1, 3, 4, 5, 6, 7, 8, 9, 10]) await subscribe(U.worker, WK(n));
      t.eq(await liveCount(U.worker), 10, 'إعادة الرؤية لا تطوي شيئاً');
      t.ok((await subscribe(U.worker, WK(11))).ok, 'الهاتف الحادي عشر');
      t.eq(await liveCount(U.worker), 10, 'ما زالت عشرة');
      same([(await subRow(U.worker, WK(2))).retired_reason, (await subRow(U.worker, WK(1))).retired_reason], ['replaced', null],
        'طُوي أقدمها رؤيةً (الثاني)، لا أقدمها إنشاءً (الأوّل رُئي بعده)');
      t.eq((await status(U.worker, WK(2))).state, 'off', 'وحاله off');
    });
  });

  await section('الإيقاف', async () => {
    await atClock(clock(0, '09:30'), async () => {
      const r = await unsubscribe(U.manager, E.viewer);
      same(r.ok && view(r.value), { key: KEY1, state: 'off', same_user: false, since: null, last: null, test_wait: 0 }, 'حامل الهاتف يوقفه أيّاً كان صاحبه');
      t.eq((await subRow(U.viewer, E.viewer)).retired_reason, 'unsubscribed', 'صفّ المشاهد unsubscribed');
      const again = await unsubscribe(U.manager, E.viewer);
      t.ok(again.ok && again.value.state === 'off', 'الإيقاف مرّة ثانية بلا أثر');
      const odd = await unsubscribe(U.manager, 'not a url');
      t.ok(odd.ok && odd.value.state === 'off', 'نقطة مشوّهة بلا أثر');
    });
    const T5b = clock(0, '09:31');
    await atClock(T5b, async () => {
      t.ok((await subscribe(U.viewer, E.viewer)).ok, 'المشاهد يعيده');
      same([(await subRow(U.viewer, E.viewer)).retired_reason, ms((await subRow(U.viewer, E.viewer)).enabled_at)], [null, ms(T5b)], 'حيّ وتفعيله الآن');
      t.ok((await unsubscribe(U.viewer, E.viewer)).ok, 'ثمّ يوقفه بنفسه');
      t.eq((await subRow(U.viewer, E.viewer)).retired_reason, 'unsubscribed', 'وصفّه unsubscribed');
    });
  });

  await section('لا نقطة ولا مفتاح في سجلّ التدقيق', async () => {
    const leaks = (await db.admin(`select count(*)::int as v from public.audit_log where org_id = any($1::uuid[])
        and (coalesce(old::text, '') || coalesce(new::text, '')) ~ $2`,
    [[A.org, B.org, C.org], 'googleapis|mozilla|apple[.]com|windows[.]com|CCCCCCCCCC|EEEEEEEEEE|dddddddddd|ffffffffff'])).rows[0].v;
    t.eq(leaks, 0, 'سجلّ التدقيق بلا نقطة ولا مفتاح');
    t.ok((await db.admin("select count(*)::int as v from public.audit_log where org_id = $1 and table_name = 'push_subscriptions' and actor = $2", [A.org, U.owner])).rows[0].v > 0,
      'والاشتراك نفسه في السجلّ باسم صاحبه');
  });

  // ── التجربة ──────────────────────────────────────────────────────────────────────────────────────────────────────
  const T6 = clock(0, '10:00');
  const tests = {};
  let pastEvening;
  await section('التجربة', () => atClock(T6, async () => {
    // مساء أمس عالق في due: يُنهى بأوّل حجز اليوم.
    pastEvening = (await db.admin(`insert into public.push_sends (org_id, subscription_id, kind, on_date, status, created_at)
      values ($1, $2, 'evening', $3, 'due', $4) returning id`, [A.org, (await subRow(U.owner, E.owner)).id, day(-1), clock(-1, '20:00')])).rows[0].id;
    refused(await test(U.storekeeper, fcm('nope')), 'push_not_on', 'تجربة بلا تفعيل');
    const first = await test(U.owner, E.owner);
    t.ok(first.ok && first.value.id, 'المالك: تجربة');
    tests.owner = first.value?.id;
    refused(await test(U.owner, E.owner), 'push_test_wait', 'تجربة ثانية قبل دقيقة');
    for (const key of ROLE_KEYS.filter((k) => k !== 'owner')) {
      const endpoint = key === 'worker' ? WK(11) : E[key];
      const r = await test(U[key], endpoint);
      if (key === 'viewer') refused(r, 'push_not_on', 'المشاهد أوقفه: لا تجربة');
      else {
        t.ok(r.ok, `${key}: تجربة (${r.ok ? 'ok' : r.code})`);
        tests[key] = r.value?.id;
      }
    }
    const c = await test(C.users.owner, E.c);
    t.ok(c.ok, 'منشأة بلا طيور: تجربة');
    tests.c = c.value?.id;
    const row = await sendRow(tests.owner);
    same({ kind: row.kind, on: row.on_date, status: row.status, title: row.title, body: row.body, url: row.url, tag: row.tag, made: ms(row.created_at), attempts: row.attempts },
      { kind: 'test', on: TODAY, status: 'due', title: `تجربة: ${TITLE_A}`, body: BODY_A, url: URL_TODAY, tag: 'evening-test', made: ms(T6), attempts: 0 },
      'صفّ التجربة بنصّ الخلاصة الآن');
    const cRow = await sendRow(tests.c);
    same({ title: cRow.title, body: cRow.body, url: cRow.url, tag: cRow.tag },
      { title: 'تجربة: منشأة بلا طيور · إشعار المساء', body: 'إشعار المساء يعمل على هذا الهاتف، ولا يصل في مساءٍ لا طيور فيه.', url: URL_TODAY, tag: 'evening-test' },
      'منشأة بلا طيور: نصّ التجربة البديل');

    const got = await claim(50, true);
    same({ key: got.key, on: got.on, more: got.more }, { key: KEY1, on: TODAY, more: false }, 'حجز التجارب: الرأس');
    same(got.sends.map((s) => s.id).sort(), Object.values(tests).sort(), 'حجز التجارب: كلّ تجربة مرّة');
    same(got.sends.find((s) => s.id === tests.owner), {
      id: tests.owner, endpoint: E.owner, p256dh: p256('E'), auth: secret('f'), ttl: 600, topic: null,
      payload: { v: 1, title: `تجربة: ${TITLE_A}`, body: BODY_A, url: URL_TODAY, tag: 'evening-test', on: TODAY },
    }, 'إرسال تجربة المالك حرفاً');
    const stale = await sendRow(pastEvening);
    same([stale.status, stale.error, ms(stale.done_at)], ['failed', 'expired', ms(T6)], 'مساء أمس العالق: failed/expired');
    const claimed = await sendRow(tests.owner);
    same([claimed.status, claimed.attempts, ms(claimed.claimed_at)], ['claimed', 1, ms(T6)], 'المحجوز: claimed بمحاولة');

    const results = [
      { id: tests.owner, ok: true, code: 201 },
      { id: tests.c, ok: false, code: 403 },
      { id: tests.manager, ok: false, code: 410, error: 'expired subscription' },
      { id: tests.storekeeper, ok: false, code: 404 },
      { id: tests.accountant, ok: false, code: 500 },
      { id: tests.hatchery, ok: false, code: 200 },
      { id: tests.worker, ok: true, code: 500 },
      { id: uid(), ok: true, code: 201 },
      { id: 'x', ok: true, code: 201 },
      {},
    ];
    same(await done(results), { sent: 1, failed: 4, gone: 2, ignored: 3 }, 'النتائج: عدّ كلّ حال');
    same(await done(results), { sent: 0, failed: 0, gone: 0, ignored: 10 }, 'النتائج مكرّرة: لا أثر');
    t.eq(await doneError({ a: 1 }), 'push_bad_results', 'نتائج ليست مصفوفة');
    t.eq(await doneError(Array.from({ length: 501 }, () => ({ id: uid(), ok: true, code: 201 }))), 'push_bad_results', 'أكثر من 500 نتيجة');
    const state = async (sendId) => {
      const r = await sendRow(sendId);
      return [r.status, r.result_code, r.error];
    };
    same(await state(tests.owner), ['sent', 201, null], 'المالك: sent');
    same(await state(tests.c), ['failed', 403, 'http_403'], '403: failed');
    same(await state(tests.manager), ['gone', 410, 'expired subscription'], '410: gone بخطئه');
    same(await state(tests.storekeeper), ['gone', 404, 'http_404'], '404: gone');
    same(await state(tests.accountant), ['failed', 500, 'http_500'], '500: failed');
    same(await state(tests.hatchery), ['failed', 200, 'http_200'], 'ok خطأ برمز 2xx: failed');
    same(await state(tests.worker), ['failed', 500, 'http_500'], 'ok بلا 2xx: failed');
    same(await state(tests.mill), ['claimed', null, null], 'بلا نتيجة: يبقى claimed');
    same([(await subRow(U.manager, E.manager)).retired_reason, (await subRow(U.storekeeper, E.storekeeper)).retired_reason,
      (await subRow(C.users.owner, E.c)).retired_reason, (await subRow(U.accountant, E.accountant)).retired_reason],
    ['gone', 'gone', null, null], '404/410 يطويان الاشتراك، و403 و500 لا');
    same(view(await status(U.owner, E.owner)), { key: KEY1, state: 'on', same_user: false, since: ms(T1), last: { kind: 'test', on: TODAY, status: 'sent', at: ms(T6), code: 201, error: null },
      test_wait: 60 }, 'الحال بعد التجربة: آخر إشعار والانتظار');
    same(view(await status(U.manager, E.owner)), { key: KEY1, state: 'taken', same_user: false, since: null, last: null, test_wait: 60 }, 'هاتف غيره بعد الإرسال: لا آخر إشعار له');
    t.eq(await must(U.owner, 'select count(*)::int as v from public.push_sends'), 2, 'المالك يقرأ إشعارات اشتراكه وحده');
    t.eq(await must(U.manager, 'select count(*)::int as v from public.push_sends'), 1, 'والمدير إشعاره وحده');
  }));

  await section('انتظار التجربة وحدّها', async () => {
    await atClock(clock(0, '10:01:01'), async () => {
      const r = await test(U.owner, E.owner);
      t.ok(r.ok, 'بعد دقيقة: تجربة');
      tests.owner2 = r.value?.id;
    });
    await atClock(clock(0, '10:01:30'), async () => {
      refused(await test(U.owner, E.owner), 'push_test_wait', 'قبل دقيقة من الأخيرة');
      t.eq((await status(U.owner, E.owner)).test_wait, 31, 'الانتظار بالثواني');
    });
    const sub = (await subRow(U.owner, E.owner)).id;
    for (let h = 1; h <= 8; h += 1) {
      await db.admin(`insert into public.push_sends (org_id, subscription_id, kind, on_date, status, created_at, done_at, error)
        values ($1, $2, 'test', $3, 'failed', $4, $4, 'expired')`, [A.org, sub, TODAY, clock(0, `0${h}:00`)]);
    }
    await db.admin(`insert into public.push_sends (org_id, subscription_id, kind, on_date, status, created_at, done_at, error)
      values ($1, $2, 'test', $3, 'failed', $4, $4, 'expired')`, [A.org, sub, day(-1), clock(-1, '23:59:59')]);
    await atClock(clock(0, '10:03'), async () => {
      refused(await test(U.owner, E.owner), 'push_test_limit', 'العاشرة في يوم بغداد هي الأخيرة');
    });
  });

  await section('التجارب لا تُعاد', () => atClock(clock(0, '10:12'), async () => {
    same((await claim(50, true)).sends, [], 'بعد عشر دقائق: لا تجربة تُحجز');
    same([(await sendRow(tests.mill)).status, (await sendRow(tests.mill)).error], ['failed', 'expired'], 'المحجوزة بلا نتيجة: expired');
    same([(await sendRow(tests.owner2)).status, (await sendRow(tests.owner2)).error], ['failed', 'expired'], 'غير المحجوزة: expired');
    same([(await sendRow(tests.c)).status, (await sendRow(tests.c)).attempts], ['failed', 1], 'الفاشلة لا تُعاد');
  }));

  await section('تجربة لهاتف أُوقف', async () => {
    await atClock(clock(0, '10:20'), async () => {
      const r = await test(U.worker, WK(10));
      t.ok(r.ok, 'العامل: تجربة على هاتف 10');
      t.ok((await unsubscribe(U.worker, WK(10))).ok, 'ثمّ أوقفه قبل حجزها');
      same((await claim(50, true)).sends, [], 'لا تُرسل لهاتف أُوقف');
      const row = await sendRow(r.value?.id);
      same([row?.status, row?.error], ['skipped', 'retired'], 'التجربة skipped/retired');
    });
    await atClock(clock(0, '10:21'), async () => {
      t.ok((await subscribe(U.worker, WK(10))).ok, 'ويُعاد الهاتف');
      t.eq(await liveCount(U.worker), 10, 'عشرة حيّة كما كانت');
    });
  });

  // ── المساء ───────────────────────────────────────────────────────────────────────────────────────────────────────
  const eveningRows = async (on) => (await db.admin(`select e.id, s.user_id, s.endpoint_hash, e.status, e.error from public.push_sends e
      join public.push_subscriptions s on s.org_id = e.org_id and s.id = e.subscription_id where e.kind = 'evening' and e.on_date = $1 order by e.id`, [on])).rows;
  const key = (user, endpoint) => `${user}|${hashOf(endpoint)}`;
  const T12 = clock(0, '20:05');
  let evening = [];
  await section('قبل الثامنة', async () => {
    await atClock(clock(0, '19:59'), async () => {
      same((await claim()).sends, [], '19:59: لا شيء');
      t.eq((await eveningRows(TODAY)).length, 0, '19:59: لا صفّ مساء');
    });
    await atClock(clock(0, '20:01'), async () => {
      t.ok((await subscribe(U.accountant, E.late)).ok, '20:01: المحاسب يفعّل هاتفاً آخر');
    });
    await atClock(clock(0, '20:02'), async () => {
      same((await claim(50, true)).sends, [], '20:02 للتجارب وحدها: لا مساء');
      t.eq((await eveningRows(TODAY)).length, 0, 'ولا صفّ مساء');
    });
  });

  await section('المساء', () => atClock(T12, async () => {
    const got = await claim();
    const expected = [[U.owner, E.owner], [U.accountant, E.accountant], [U.mill, E.mill], [U.hatchery, E.hatchery],
      ...[1, 3, 4, 5, 6, 7, 8, 9, 10, 11].map((n) => [U.worker, WK(n)]), [B.users.owner, E.b], [B.users.owner, E.shared], [C.users.owner, E.c]];
    const rows = await eveningRows(TODAY);
    same(rows.map((r) => `${r.user_id}|${r.endpoint_hash}`).sort(), expected.map(([u, e]) => key(u, e)).sort(),
      'صفّ مساء لكلّ اشتراك حيّ فُعّل قبل الثامنة (لا المطويّ ولا 20:01)');
    same(rows.filter((r) => r.status !== 'claimed').map((r) => [r.user_id, r.status, r.error]), [[C.users.owner, 'skipped', 'no_flocks']], 'بلا طيور: skipped/no_flocks');
    same({ key: got.key, on: got.on, more: got.more, n: got.sends.length }, { key: KEY1, on: TODAY, more: false, n: 16 }, 'الحجز: ستّة عشر');
    const byOrg = { [A.org]: { title: TITLE_A, body: BODY_A }, [B.org]: { title: TITLE_B, body: BODY_B } };
    const orgOf = Object.fromEntries((await db.admin('select e.id, e.org_id from public.push_sends e where e.id = any($1::uuid[])', [got.sends.map((s) => s.id)])).rows
      .map((r) => [r.id, r.org_id]));
    for (const s of got.sends) {
      const want = byOrg[orgOf[s.id]];
      same({ ttl: s.ttl, topic: s.topic, payload: s.payload }, { ttl: 14400, topic: 'evening',
        payload: { v: 1, title: want.title, body: want.body, url: URL_TODAY, tag: 'evening-2026-12-01', on: TODAY } }, `المساء: النصّ بهويّة المستلم (${s.endpoint.slice(-12)})`);
    }
    evening = got.sends;
    const ids = rows.map((r) => r.id);
    same((await db.admin(`select count(*) filter (where actor is not null)::int as acted, count(*)::int as total
      from public.audit_log where table_name = 'push_sends' and row_id = any($1::uuid[])`, [ids])).rows[0].acted, 0, 'لا سطر تدقيق باسم مستلم (الهويّة أُعيدت)');
    t.eq((await db.admin('select count(*)::int as v from public.push_sends where id = any($1::uuid[]) and created_by is not null', [ids])).rows[0].v, 0, 'صفوف المساء بلا منشئ');
    for (const s of got.sends) t.ok(!MONEY_WORDS.test(`${s.payload.title} ${s.payload.body}`), 'لا مال في النصّ');
    const again = await claim();
    same([again.sends, again.more, (await eveningRows(TODAY)).length], [[], false, 17], 'حجز ثانٍ في الدقيقة نفسها: لا شيء ولا صفّ جديد');
  }));

  const sendOf = (user, endpoint) => evening.find((s) => s.endpoint === endpoint)?.id;
  await section('النتائج والإعادة', async () => {
    await atClock(clock(0, '20:10'), async () => {
      await one(U.worker, DEAD, [F.eve2, TODAY, 1, uid()]);
      const results = [
        { id: sendOf(U.owner, E.owner), ok: true, code: 201 },
        { id: sendOf(U.accountant, E.accountant), ok: false, code: 410 },
        { id: sendOf(U.mill, E.mill), ok: false, code: 500 },
        { id: sendOf(U.worker, WK(1)), ok: false, code: 403 },
        { id: sendOf(U.worker, WK(3)), ok: false, code: 404 },
        ...Array.from({ length: 8 }, (_, i) => ({ id: sendOf(U.worker, WK(i + 4)), ok: true, code: 201 })),
        { id: sendOf(B.users.owner, E.b), ok: true, code: 201 },
        { id: sendOf(B.users.owner, E.shared), ok: true, code: 201 },
      ];
      same(await done(results), { sent: 11, failed: 2, gone: 2, ignored: 0 }, 'نتائج المساء');
    });
    await atClock(clock(0, '20:15'), async () => {
      same((await claim()).sends, [], '20:15: المحجوز منذ عشر دقائق والفاشل منذ خمس لا يُعادان بعد');
    });
    const fresh = await db.asOwner(async (q) => (await q('select private.push_digest($1) as v', [TODAY])).rows[0].v, U.owner);
    t.ok(fresh && fresh.body !== BODY_A && nfc(fresh.body).startsWith(nfc('الهلاكات: 6 · الطيور الحيّة: 4,394')), 'الخلاصة الآن غير نصّ الحجز الأوّل (هلاكات «قاعة 2»)');
    const retried = async (at, n) => atClock(at, async () => {
      const got = await claim();
      same(got.sends.map((s) => s.id).sort(), [sendOf(U.mill, E.mill), sendOf(U.worker, WK(1)), sendOf(U.hatchery, E.hatchery)].sort(), `الإعادة ${n}: الفاشل والمحجوز بلا نتيجة`);
      for (const s of got.sends) same([s.payload.title, s.payload.body], [TITLE_A, BODY_A], `الإعادة ${n}: النصّ نفسه`);
      same((await sendRow(sendOf(U.mill, E.mill))).attempts, n + 1, `الإعادة ${n}: المحاولة ${n + 1}`);
      return got;
    });
    await retried(clock(0, '20:21'), 1);
    await atClock(clock(0, '20:21'), async () => {
      same(await done([{ id: sendOf(U.mill, E.mill), ok: false, code: 500 }, { id: sendOf(U.worker, WK(1)), ok: false, code: 403 }]),
        { sent: 0, failed: 2, gone: 0, ignored: 0 }, 'الإعادة 1: فشلت');
    });
    await retried(clock(0, '20:32'), 2);
    await atClock(clock(0, '20:32'), async () => {
      same(await done([{ id: sendOf(U.mill, E.mill), ok: false, code: 500 }, { id: sendOf(U.worker, WK(1)), ok: true, code: 201 }]),
        { sent: 1, failed: 1, gone: 0, ignored: 0 }, 'الإعادة 2: نجح واحد');
    });
    await atClock(clock(0, '20:43'), async () => {
      same((await claim()).sends, [], 'بعد ثلاث محاولات: لا إعادة');
      const final = async (sendId) => {
        const r = await sendRow(sendId);
        return [r.status, r.attempts, r.error];
      };
      same(await final(sendOf(U.mill, E.mill)), ['failed', 3, 'http_500'], 'الفاشل ثلاثاً يبقى failed');
      same(await final(sendOf(U.worker, WK(1))), ['sent', 3, null], 'الناجح في الثالثة sent');
      same(await final(sendOf(U.hatchery, E.hatchery)), ['failed', 3, 'no_result'], 'المحجوز ثلاثاً بلا نتيجة: no_result');
      same([(await subRow(U.accountant, E.accountant)).retired_reason, (await subRow(U.worker, WK(3))).retired_reason], ['gone', 'gone'], '410 و404 طويا الاشتراك');
    });
  });

  // ── اليوم التالي ────────────────────────────────────────────────────────────────────────────────────────────────
  await section('اليوم التالي', async () => {
    await atClock(clock(1, '00:00:30'), async () => {
      const r = await test(U.owner, E.owner);
      t.ok(r.ok, 'بعد منتصف الليل: حدّ التجارب ليوم جديد');
      const row = await sendRow(r.value?.id);
      same([row?.title, nfc(row?.body ?? '').split('\n')[0]], [`تجربة: مزرعة المساء · خلاصة يوم 02/12/2026`, nfc('الطيور الحيّة: 4,394')],
        'تجربة اليوم الجديد بخلاصته');
    });
    await atClock(clock(1, '12:00'), async () => {
      await must(U.owner, 'select public.archive_member($1) as v', [A.members.mill]);
      await must(U.owner, 'select public.archive_member($1) as v', [A.members.hatchery]);
      const moved = await must(B.users.owner, 'select public.add_member($1, $2, $3, $4::uuid[]) as v', [`0${phone(6).slice(3)}`, 'viewer', 'منقول', []]);
      await db.acceptInvite(B.users.owner, U.hatchery, moved);
      await db.admin("update auth.users set banned_until = 'infinity' where id = $1", [U.worker]);
      // المراجعة UI-5: الهاتف حيّ لحسابه هو في منشأته القديمة: taken بعلم same_user (فتقول البطاقة ذلك ولا تقول «لحسابٍ آخر»).
      same(view(await status(U.hatchery, E.hatchery)), { key: KEY1, state: 'taken', same_user: true, since: null, last: null, test_wait: 0 },
        'المنقول: هاتفه حيّ لحسابه في منشأة أخرى (same_user)');
      t.eq((await status(U.owner, E.hatchery)).same_user, false, 'ولغيره taken بلا same_user');
    });
    const T19 = clock(1, '20:05');
    let sends = [];
    await atClock(T19, async () => {
      const got = await claim();
      sends = got.sends;
      const rows = await eveningRows(day(1));
      const expected = [[U.owner, E.owner, 'claimed', null], [U.accountant, E.late, 'claimed', null], [U.mill, E.mill, 'skipped', 'member_gone'],
        [U.hatchery, E.hatchery, 'skipped', 'org_changed'], [U.worker, WK(1), 'skipped', 'member_gone'],
        ...Array.from({ length: 8 }, (_, i) => [U.worker, WK(i + 4), 'skipped', 'member_gone']),
        [B.users.owner, E.b, 'claimed', null], [B.users.owner, E.shared, 'claimed', null], [C.users.owner, E.c, 'skipped', 'no_flocks']];
      same(rows.map((r) => `${r.user_id}|${r.endpoint_hash}|${r.status}|${r.error}`).sort(), expected.map(([u, e, s, x]) => `${key(u, e)}|${s}|${x}`).sort(),
        'اليوم التالي: العضو الذي خرج والمنتقل والمحظور skipped بسببه');
      same(got.sends.length, 4, 'أربعة إرسالات');
      same([(await subRow(U.mill, E.mill)).retired_reason, (await subRow(U.hatchery, E.hatchery)).retired_reason, (await subRow(U.worker, WK(5))).retired_reason],
        ['member_gone', 'org_changed', 'member_gone'], 'والاشتراكات طُويت بسببها');
      t.eq((await db.admin(`select count(*)::int as v from public.audit_log where table_name = 'push_subscriptions' and actor is not null
        and new ->> 'retired_reason' in ('member_gone', 'org_changed')`)).rows[0].v, 0, 'الطيّ في الحجز بلا هويّة مستلم');
      const accountant = got.sends.find((s) => s.endpoint === E.late);
      same([accountant?.payload.tag, accountant?.payload.url], ['evening-2026-12-02', '/halls/day?on=2026-12-02'], 'المساء الثاني بيومه');
      same(await done(got.sends.filter((s) => s.endpoint !== E.shared).map((s) => ({ id: s.id, ok: true, code: 201 }))), { sent: 3, failed: 0, gone: 0, ignored: 0 },
        'نتائج المساء الثاني، وواحد بلا نتيجة');
    });
    await atClock(clock(1, '20:20'), async () => {
      same((await claim(50, true)).sends, [], '20:20 للتجارب وحدها: المحجوز بلا نتيجة لا يُعاد');
    });
    await atClock(clock(1, '23:00'), async () => {
      same((await claim()).sends, [], 'الحادية عشرة: لا حجز');
      const left = await sendRow(sends.find((s) => s.endpoint === E.shared).id);
      same([left.status, left.error], ['failed', 'expired'], 'الحادية عشرة: المحجوز بلا نتيجة expired');
    });
    await atClock(clock(1, '23:20'), async () => {
      same((await claim()).sends, [], 'بعد الحادية عشرة: الفاشل لا يُعاد');
      const left = await sendRow(sends.find((s) => s.endpoint === E.shared).id);
      same([left.status, left.error, left.attempts, ms(left.done_at)], ['failed', 'expired', 1, ms(clock(1, '23:00'))], 'وبقي كما أُنهي');
    });
  });

  // ── المفتاح الجديد ──────────────────────────────────────────────────────────────────────────────────────────────
  const T20 = clock(1, '23:30');
  await section('تغيير المفتاح', async () => {
    await atClock(T20, async () => {
      await owner('select private.set_push_key($1)', [KEY2]);
      t.eq((await db.admin('select count(*)::int as v from public.push_subscriptions where retired_at is null')).rows[0].v, 0, 'كلّ اشتراك بالمفتاح القديم طُوي');
      t.eq((await subRow(U.owner, E.owner)).retired_reason, 'key_changed', 'بسبب key_changed');
      const s = view(await status(U.owner, E.owner));
      same([s.key, s.state, s.since, s.last?.kind, s.last?.status], [KEY2, 'off', null, 'evening', 'sent'], 'الحال: المفتاح الجديد وoff، وآخر إشعار باقٍ');
      refused(await subscribe(U.owner, E.owner, KEY1), 'push_key_changed', 'التفعيل بالمفتاح القديم');
      const r = await subscribe(U.owner, E.owner, KEY2);
      same(r.ok && [r.value.state, view(r.value).since], ['on', ms(T20)], 'وبالجديد يُحيا الصفّ وتفعيله الآن');
    });
    await atClock(clock(1, '23:35'), async () => {
      for (let n = 1; n <= 6; n += 1) t.ok((await subscribe(U.owner, O(n), KEY2)).ok, `المالك: هاتف ${n}`);
      same(await verify(), ZERO, 'الثابت صفر');
    });
    await atClock(clock(1, '23:40'), async () => {
      await db.admin('update public.push_subscriptions set vapid_key = $1 where id = $2', [KEY1, (await subRow(U.owner, O(1))).id]);
      t.eq((await verify()).push_key_alive, 1, 'اشتراك حيّ بالمفتاح القديم: الثابت يمسكه');
      await claim(50, true);
      t.eq((await subRow(U.owner, O(1))).retired_reason, 'key_changed', 'والحجز يطويه');
      t.eq((await verify()).push_key_alive, 0, 'ثمّ صفر');
      t.ok((await subscribe(U.owner, O(1), KEY2)).ok, 'ويُعاد بالجديد');
    });
  });

  // ── التزامن ──────────────────────────────────────────────────────────────────────────────────────────────────────
  await section('حجزان متزامنان', async () => {
    let first;
    await atClock(clock(2, '20:05'), async () => {
      first = await claim(0, false);
      same([first.sends.length, first.more], [1, true], 'الحدّ صفر يصير واحداً، وmore');
      t.eq((await eveningRows(day(2))).length, 7, 'سبعة صفوف للمالك');
    });
    await atClock(clock(2, '20:06'), async () => {
      const priority = await test(U.owner, E.owner);
      t.ok(priority.ok, 'تجربة بعد صفوف المساء');
      const s1 = await db.session(null, { role: 'postgres' });
      const s2 = await db.session(null, { role: 'postgres' });
      try {
        const r1 = await s1.run('select public.push_claim(3, false) as v');
        const p2 = s2.run('select public.push_claim(3, false) as v');
        t.eq(await db.settle(p2, s2.pid), 'finished', 'الحجز الثاني لا ينتظر الأوّل');
        const r2 = await p2;
        const a = r1.rows?.[0]?.v;
        const b = r2.rows?.[0]?.v;
        same([a?.sends.length, a?.more, b?.sends.length, b?.more], [3, true, 3, false], 'ثلاثة وثلاثة (الرابع محجوز للأوّل)');
        same([a?.sends[0]?.id, a?.sends[0]?.payload.tag, a?.sends[0]?.ttl], [priority.value?.id, 'evening-test', 600], 'التجربة أوّلاً وإن كانت أحدث');
        const ids = [...first.sends, ...(a?.sends ?? []), ...(b?.sends ?? [])].map((x) => x.id);
        t.eq(new Set(ids).size, ids.length, 'لا إرسال في حجزين');
        await s1.commit();
        await s2.commit();
        const last = await claim();
        const all = [...ids, ...last.sends.map((x) => x.id)];
        same([last.sends.length, new Set(all).size], [1, 8], 'والباقي في حجز ثالث، ثمانية بلا تكرار');
        same(await done(all.map((sendId) => ({ id: sendId, ok: true, code: 201 }))), { sent: 8, failed: 0, gone: 0, ignored: 0 }, 'كلّها أُرسلت');
      } finally {
        await s1.rollback();
        await s2.rollback();
      }
    });
  });

  await section('تفعيلان متزامنان', () => atClock(clock(2, '20:30'), async () => {
    const sa = await db.session(U.viewer);
    const sb = await db.session(B.users.owner);
    try {
      const ra = await sa.run(SUBSCRIBE, [E.race, p256('G'), secret('h'), KEY2]);
      t.ok(ra.ok, 'الأوّل فعّل');
      const pb = sb.run(SUBSCRIBE, [E.race, p256('J'), secret('k'), KEY2]);
      t.eq(await db.settle(pb, sb.pid), 'blocked', 'الثاني ينتظر الأوّل على النقطة');
      await sa.commit();
      const rb = await pb;
      t.ok(rb.ok && rb.rows[0].v.state === 'on', `الثاني يكمل بعده (${rb.ok ? rb.rows[0].v.state : rb.error})`);
      await sb.commit();
      same([(await subRow(U.viewer, E.race)).retired_reason, (await subRow(B.users.owner, E.race)).retired_reason], ['replaced', null], 'الأوّل replaced والثاني حيّ');
      same((await db.admin('select p256dh from private.push_endpoints where subscription_id = $1', [(await subRow(B.users.owner, E.race)).id])).rows,
        [{ p256dh: p256('J') }], 'بمفتاحي الثاني');
    } finally {
      await sa.rollback();
      await sb.rollback();
    }
  }));

  await section('تجربتان متزامنتان', () => atClock(clock(2, '20:40'), async () => {
    const s1 = await db.session(U.owner);
    const s2 = await db.session(U.owner);
    try {
      const r1 = await s1.run(TEST, [E.owner]);
      t.ok(r1.ok, 'الأولى');
      const p2 = s2.run(TEST, [O(1)]);
      t.eq(await db.settle(p2, s2.pid), 'blocked', 'الثانية (هاتف آخر للمستخدم نفسه) تنتظر الأولى');
      await s1.commit();
      const r2 = await p2;
      same([r2.ok, r2.error], [false, 'push_test_wait'], 'ثمّ ترى الأولى فتُرفض بالانتظار');
    } finally {
      await s1.rollback();
      await s2.rollback();
    }
    t.eq((await db.admin("select count(*)::int as v from public.push_sends e join public.push_subscriptions s on s.org_id = e.org_id and s.id = e.subscription_id where s.user_id = $1 and e.kind = 'test' and e.created_at = $2",
      [U.owner, clock(2, '20:40')])).rows[0].v, 1, 'تجربة واحدة');
  }));

  await section('الخلاصة تتعذّر', async () => {
    // app_today() قبل يوم الحجز: halls_day يرفض future_day فتتعذّر الخلاصة لكلّ مستلم، ولا يقف الحجز.
    await atClock(clock(3, '20:05'), () => db.setToday(day(2), async () => {
      const got = await claim();
      same([got.sends, got.more], [[], false], 'لا إرسال');
    }));
    const rows = async () => (await db.admin(`select e.status, e.error, e.attempts, e.title is null as bare from public.push_sends e
      where e.kind = 'evening' and e.on_date = $1 order by e.id`, [day(3)])).rows;
    same((await rows()).map((r) => [r.status, r.error, r.attempts, r.bare]), Array.from({ length: 8 }, () => ['failed', 'digest_failed', 1, true]),
      'صفوف المساء الثمانية failed/digest_failed بلا نصّ');
    await atClock(clock(3, '20:16'), async () => {
      const got = await claim();
      same(got.sends.length, 8, 'بعد عشر دقائق: تُبنى وتُحجز');
      same([...new Set(got.sends.map((x) => x.payload.title))].sort(), ['مزرعة المساء · خلاصة يوم 04/12/2026', 'منشأة ثانية · خلاصة يوم 04/12/2026'].sort(),
        'بعنوان كلّ منشأة');
      same((await rows()).map((r) => [r.status, r.attempts]), Array.from({ length: 8 }, () => ['claimed', 2]), 'claimed بالمحاولة الثانية');
      same(await done(got.sends.map((x) => ({ id: x.id, ok: true, code: 201 }))), { sent: 8, failed: 0, gone: 0, ignored: 0 }, 'وأُرسلت');
    });
  });

  await section('الحجز يتقدّم ولو أبطأ', async () => {
    // ما قبل الحلقة استهلك الثواني الثلاث (الساعة تنام 3.2 ثانية مرّة في المعاملة): يُبنى صفّ واحد على الأقلّ ويرجع more، وإلّا رجع كلّ
    // حجز فارغاً بـmore فدار المُرسِل على الصفوف نفسها حتى مهلته.
    const T = clock(3, '21:00');
    await atClock(T, async () => {
      for (const [user, endpoint] of [[U.owner, E.owner], [B.users.owner, E.race]]) t.ok((await test(user, endpoint)).ok, 'تجربة');
      await owner(`create or replace function private.push_clock() returns timestamptz language plpgsql stable set search_path = pg_catalog, pg_temp as $$
        begin
          if current_setting('test.push_slow', true) is distinct from 'slept' then
            perform pg_sleep(3.2);
            perform set_config('test.push_slow', 'slept', true);
          end if;
          return timestamptz '${T}';
        end $$`);
      const slow = await claim(50, true);
      same([slow.sends.length, slow.more], [1, true], 'الحجز البطيء يبني صفّاً واحداً ويقول more');
      await owner(`create or replace function private.push_clock() returns timestamptz language sql stable set search_path = pg_catalog, pg_temp as $$ select timestamptz '${T}' $$`);
      const rest = await claim(50, true);
      same([rest.sends.length, rest.more], [1, false], 'والتالي يكمل الباقي');
      same(await done([...slow.sends, ...rest.sends].map((x) => ({ id: x.id, ok: true, code: 201 }))), { sent: 2, failed: 0, gone: 0, ignored: 0 }, 'والاثنان أُرسلا');
    });
  });

  // ── مهلة التجربة، والجلسة، والخلاصة الأبطأ من حدّ الطلب (اليوم الخامس) ───────────────────────────────────────────────
  await section('مهلة التجربة من حجزها', async () => {
    // المراجعة DB-3: تجربة حُجزت في دقيقتها العاشرة ما زالت عند المُرسِل؛ تُنهى بعد عشر دقائق من حجزها لا من إنشائها، وإلّا سقطت نتيجتها.
    let first;
    await atClock(clock(4, '10:00'), async () => {
      const r = await test(B.users.owner, E.race);
      t.ok(r.ok, 'تجربة');
      first = r.value?.id;
    });
    await atClock(clock(4, '10:09:30'), async () => {
      same((await claim(50, true)).sends.map((s) => s.id), [first], 'تُحجز في دقيقتها العاشرة');
    });
    await atClock(clock(4, '10:10:01'), async () => {
      same((await claim(50, true)).sends, [], 'بعد عشر دقائق من إنشائها: لا شيء يُحجز');
      const row = await sendRow(first);
      same([row?.status, row?.error], ['claimed', null], 'وهي ما زالت محجوزة (لم تمضِ عشر دقائق على حجزها)');
      same(await done([{ id: first, ok: true, code: 201 }]), { sent: 1, failed: 0, gone: 0, ignored: 0 }, 'فتُكتب نتيجتها');
    });
    let second;
    await atClock(clock(4, '10:11'), async () => {
      const r = await test(B.users.owner, E.race);
      t.ok(r.ok, 'تجربة ثانية');
      second = r.value?.id;
      same((await claim(50, true)).sends.map((s) => s.id), [second], 'تُحجز');
    });
    await atClock(clock(4, '10:21:01'), async () => {
      same((await claim(50, true)).sends, [], 'بعد عشر دقائق من حجزها: لا تُعاد');
      const row = await sendRow(second);
      same([row?.status, row?.error, ms(row?.done_at)], ['failed', 'expired', ms(clock(4, '10:21:01'))], 'وتُنهى failed/expired');
    });
  });

  await section('الجلسة', async () => {
    // المراجعة UI-1b: الاشتراك مربوط بجلسة الدخول التي فعّلته (أو جرّبته آخر مرّة)؛ الخروج من الحساب من أيّ مكان أو انتهاء الجلسة يطويه عند أوّل
    // حجز (session_ended)، فلا يصل الهاتفَ إشعارٌ بعد الخروج ولو لم يُشغَّل الإيقاف على الهاتف نفسه.
    const user = C.users.owner;
    const [C1, C2, C3] = [sessionOf(user), uid(), uid()];
    const subNow = () => subRow(user, E.c);
    await atClock(clock(4, '11:00'), async () => {
      t.ok((await subscribe(user, E.c, KEY2)).ok, 'فُعّل بجلسته');
      const row = await subNow();
      same([row.retired_reason, row.session_id], [null, C1], 'حيّ ومربوط بجلسته');
      refused(await runIn(user, null, TEST, [E.c]), 'push_no_session', 'تجربة برمز بلا جلسة');
      await signIn(user, C2);
      const r = await runIn(user, C2, TEST, [E.c]);
      t.ok(r.ok, 'تجربة من جلسة ثانية');
      t.eq((await subNow()).session_id, C2, 'والربط انتقل إلى الجلسة التي جرّبت');
      await signOut(C1);
      same((await claim(50, true)).sends.map((s) => s.id), [r.value?.id], 'خروج الجلسة الأولى لا يمسّه');
      same(await done([{ id: r.value?.id, ok: true, code: 201 }]), { sent: 1, failed: 0, gone: 0, ignored: 0 }, 'وأُرسلت');
    });
    await atClock(clock(4, '11:10'), async () => {
      const r = await runIn(user, C2, TEST, [E.c]);
      t.ok(r.ok, 'تجربة أخرى');
      await signOut(C2);
      same((await claim(50, true)).sends, [], 'خرج من جلسته: لا إرسال');
      const row = await sendRow(r.value?.id);
      same([row?.status, row?.error], ['skipped', 'session_ended'], 'التجربة skipped/session_ended');
      t.eq((await subNow()).retired_reason, 'session_ended', 'والاشتراك طُوي session_ended');
      same(view(await status(user, E.c)), { key: KEY2, state: 'off', same_user: false, since: null,
        last: { kind: 'test', on: day(4), status: 'skipped', at: ms(clock(4, '11:10')), code: null, error: 'session_ended' }, test_wait: 60 }, 'الحال off بسببه');
      await signIn(user, C3);
      const back = await runIn(user, C3, SUBSCRIBE, [E.c, p256('C'), secret('d'), KEY2]);
      t.ok(back.ok && back.value.state === 'on', 'دخل من جديد وفعّله');
      const again = await subNow();
      same([again.retired_reason, again.session_id, ms(again.enabled_at)], [null, C3, ms(clock(4, '11:10'))], 'الصفّ نفسه حيّ بالجلسة الجديدة وتفعيله الآن');
    });
    await atClock(clock(4, '11:20'), async () => {
      t.ok((await runIn(user, C3, TEST, [E.c])).ok, 'تجربة');
      await signIn(user, C3, clock(4, '11:20:30'));
    });
    await atClock(clock(4, '11:21'), async () => {
      refused(await runIn(user, C3, TEST, [E.c]), 'push_no_session', 'انتهت الجلسة (not_after): لا تجربة');
      same((await claim(50, true)).sends, [], 'ولا إرسال لما قبلها');
      t.eq((await subNow()).retired_reason, 'session_ended', 'والاشتراك طُوي');
    });
  });

  await section('المساء بلا جلسة وخلاصة تتأخّر', async () => {
    // المالك خرج من حسابه: هواتفه السبعة لا يصلها المساء. وخلاصة «منشأة ثانية» أبطأ من حدّ الطلب (المراجعة FN-2): الحجز لا يسقط كلّه بـ57014
    // فيُعاد على الخلاصة نفسها كلّ دورة، بل يُنهي صفّها failed/digest_timeout ويرجع more، ويُعاد بعد عشر دقائق كأيّ فاشل.
    await signOut(sessionOf(U.owner));
    const original = (await db.admin("select pg_get_functiondef('private.push_digest(date)'::regprocedure) as d")).rows[0].d;
    const slow = original.replace('\nbegin\n', () => `\nbegin\n  if auth.uid() = '${B.users.owner}'::uuid then perform pg_sleep(3); end if;\n`);
    if (slow === original) throw new Error('push_digest: لا begin في التعريف');
    let bRow;
    try {
      await owner(slow);
      await atClock(clock(4, '20:05'), async () => {
        const got = await service(async (q) => {
          await q("set local statement_timeout = '2s'");
          return (await q('select public.push_claim(50, false) as v')).rows[0].v;
        });
        same([got.sends, got.more], [[], true], 'الخلاصة البطيئة: لا إرسال، وmore');
        bRow = (await eveningRows(day(4))).find((r) => r.user_id === B.users.owner);
        const row = await sendRow(bRow?.id);
        same([row?.status, row?.error, row?.attempts, row?.title], ['failed', 'digest_timeout', 1, null], 'صفّ «منشأة ثانية» failed/digest_timeout بلا نصّ');
        const next = await claim();
        same([next.sends, next.more], [[], false], 'الحجز التالي يُكمل الباقي');
        same((await eveningRows(day(4))).filter((r) => r.user_id === U.owner).map((r) => [r.status, r.error]),
          Array.from({ length: 7 }, () => ['skipped', 'session_ended']), 'هواتف المالك السبعة skipped/session_ended');
        t.eq(await liveCount(U.owner), 0, 'واشتراكاته طُويت كلّها');
      });
    } finally {
      await owner(original);
    }
    await atClock(clock(4, '20:16'), async () => {
      const got = await claim();
      same(got.sends.map((s) => [s.id, s.payload.title]), [[bRow?.id, 'منشأة ثانية · خلاصة يوم 05/12/2026']], 'بعد عشر دقائق: تُبنى وتُحجز');
      const row = await sendRow(bRow?.id);
      same([row?.status, row?.attempts, row?.text_org], ['claimed', 2, B.org], 'بالمحاولة الثانية وبنصّ منشأتها');
      same(await done([{ id: bRow?.id, ok: true, code: 201 }]), { sent: 1, failed: 0, gone: 0, ignored: 0 }, 'وأُرسلت');
    });
  });

  await section('خلاصة لمنشأة أخرى', () => atClock(clock(5, '20:00'), async () => {
    // سباق انتقال: مرّ فحص العضوية ثمّ بُنيت الخلاصة بمنشأة غير منشأة الاشتراك (انتقل المستلم بينهما): لا تُرسل، ويُطوى الاشتراك org_changed.
    // بمعاملة ترجع، فلا يتغيّر ما بعدها.
    const original = (await db.admin("select pg_get_functiondef('private.push_digest(date)'::regprocedure) as d")).rows[0].d;
    const swapped = original.replace("jsonb_build_object('org', v_org)",
      () => `jsonb_build_object('org', case when auth.uid() = '${B.users.owner}'::uuid then '${A.org}'::uuid else v_org end)`);
    if (swapped === original) throw new Error('push_digest: لا org في التعريف');
    const sub = (await subRow(B.users.owner, E.race)).id;
    await db.admin('begin');
    try {
      await db.admin('set local role postgres');
      await db.admin(swapped);
      await db.admin("select set_config('request.jwt.claims', $1, true)", [SERVICE_CLAIMS]);
      await applyRequestLimits((text, params) => db.admin(text, params), 'service_role');
      await db.admin('set local role service_role');
      const got = (await db.admin('select public.push_claim(50, false) as v')).rows[0].v;
      await db.admin('reset role');
      const row = (await db.admin(`select e.id, e.status, e.error, e.title, e.text_org, s.retired_reason from public.push_sends e
        join public.push_subscriptions s on s.org_id = e.org_id and s.id = e.subscription_id
        where e.subscription_id = $1 and e.kind = 'evening' and e.on_date = $2`, [sub, day(5)])).rows[0];
      same([row?.status, row?.error, row?.title, row?.text_org, row?.retired_reason], ['skipped', 'org_changed', null, null, 'org_changed'],
        'خلاصة بُنيت لمنشأة أخرى: skipped/org_changed بلا نصّ، والاشتراك طُوي');
      t.eq(got.sends.some((x) => x.id === row?.id), false, 'ولا تُرسل');
      same((await db.admin('select check_name, violations::int as v from public.verify_push() where violations > 0')).rows, [], 'والثوابت صفر');
    } finally {
      await db.admin('rollback');
    }
    t.eq((await subRow(B.users.owner, E.race)).retired_reason, null, 'المعاملة رجعت: الاشتراك حيّ كما كان');
  }));

  await db.admin('update auth.users set banned_until = null where id = $1', [U.worker]);

  // ── الثابت وطفراته ─────────────────────────────────────────────────────────────────────────────────────────────
  await section('الثابت', async () => {
    same(await verify(), ZERO, 'الثوابت الثلاثة عشر صفر بعد كلّ ما سبق');
    const sent = (await db.admin("select id from public.push_sends where status = 'sent' and kind = 'evening' order by id limit 1")).rows[0].id;
    const evening1 = (await db.admin("select subscription_id, on_date::text as on_date, org_id from public.push_sends where id = $1", [sent])).rows[0];
    const raceRetired = (await subRow(U.viewer, E.race)).id;
    const raceLive = (await subRow(B.users.owner, E.race)).id;
    /** كلّ طفرة بمعاملة ترجع: الأوامر بلا معاملات ثمّ الأمر الأخير بمعاملاته، والثابت يمسكها. */
    const mutate = async (name, setup, sql, params) => {
      const value = await db.asOwner(async (q) => {
        for (const statement of setup) await q(statement);
        await q(sql, params);
        return (await q('select violations::int as v from public.verify_push() where check_name = $1', [name])).rows[0].v;
      });
      t.ok(value > 0, `طفرة ${name}: الثابت يمسكها (${value})`);
    };
    await mutate('push_live_endpoint_once', ['drop index public.push_subscriptions_live_endpoint'],
      'update public.push_subscriptions set retired_at = null, retired_reason = null where id = $1', [raceRetired]);
    await mutate('push_retired_pairs', ['alter table public.push_subscriptions drop constraint push_subscriptions_retired_check'],
      "update public.push_subscriptions set retired_reason = 'other' where id = $1", [raceRetired]);
    await mutate('push_endpoint_rows', [], 'delete from private.push_endpoints where subscription_id = $1', [raceLive]);
    await mutate('push_evening_once', ['drop index public.push_sends_one_evening'], `insert into public.push_sends (org_id, subscription_id, kind, on_date, status)
      values ($1, $2, 'evening', $3, 'due')`, [evening1.org_id, evening1.subscription_id, evening1.on_date]);
    await mutate('push_built_rows', ['alter table public.push_sends drop constraint push_sends_text_check'], 'update public.push_sends set title = null where id = $1', [sent]);
    await mutate('push_sent_codes', [], 'update public.push_sends set result_code = 500 where id = $1', [sent]);
    await mutate('push_key_alive', [], 'update public.push_subscriptions set vapid_key = $1 where id = $2', [KEY1, raceLive]);
    await mutate('push_text_size', ['alter table public.push_sends drop constraint push_sends_text_check'], "update public.push_sends set body = repeat('ب', 1600) where id = $1", [sent]);
    // يوم التقرير في العنوان غير يوم الإشعار (العنوان بشكله الصحيح، فيمرّ القيد ويمسكه الثابت).
    await mutate('push_built_rows', [], 'update public.push_sends set url = $1 where id = $2', ['/halls/day?on=2026-11-30', sent]);
    // عضو أُرشف قبل الحجز بساعة وأُرسل إليه (الهامش خمس دقائق لسباق معاملتين).
    const workerSent = (await db.admin(`select e.claimed_at from public.push_sends e join public.push_subscriptions s on s.org_id = e.org_id and s.id = e.subscription_id
      where s.user_id = $1 and e.status = 'sent' order by e.id limit 1`, [U.worker])).rows[0];
    await mutate('push_member_claimed', [], 'update public.members set archived_at = $1 where org_id = $2 and user_id = $3',
      [new Date(ms(workerSent.claimed_at) - 3600000).toISOString(), A.org, U.worker]);
    // منشأةٌ غير منشأة الصفّ أيّاً كانت (الصفّ المختار بترتيب معرّفٍ عشوائيّ قد يكون من أيّ منشأة).
    await mutate('push_text_org', [], 'update public.push_sends set text_org = case when org_id = $1 then $2 else $1 end where id = $3', [A.org, B.org, sent]);
    await mutate('push_done_at', ['alter table public.push_sends drop constraint push_sends_done_check'], 'update public.push_sends set done_at = null where id = $1', [sent]);
    // اشتراك فُعّل بعد الثامنة من يوم مسائه (ولم يُحيَ بعد صفّه).
    // لحظة إنشاء الصفّ نفسها (الحجز يُنشئ المساء بين الثامنة والحادية عشرة)، فلا يتعلّق بأيّ صفّ اختير.
    await mutate('push_evening_enabled', [], `update public.push_subscriptions s set enabled_at = e.created_at from public.push_sends e
      where e.id = $1 and s.org_id = e.org_id and s.id = e.subscription_id`, [sent]);
    const urlCode = (url) => db.asOwner(async (q) => {
      try {
        await q('update public.push_sends set url = $1 where id = $2', [url, sent]);
        return 'ok';
      } catch (error) {
        return error.code;
      }
    });
    same([await urlCode('/..//evil.example/x'), await urlCode('//evil.example/x'), await urlCode(`/halls/day?on=${evening1.on_date}&x=1`),
      await urlCode(`/halls/day?on=${evening1.on_date}`)], ['23514', '23514', '23514', 'ok'], 'عنوان الإشعار صفحة التقرير اليوميّ بيومه وحدها');
    const money = async (text) => db.asOwner(async (q) => {
      await q('update public.push_sends set body = $1 where id = $2', [text, sent]);
      return (await q("select violations::int as v from public.verify_push() where check_name = 'push_no_money'")).rows[0].v;
    });
    // اتّصال واحد: واحداً بعد واحد.
    const moneyAll = async (texts) => {
      const out = [];
      for (const text of texts) out.push(await money(text));
      return out;
    };
    const caught = ['المبلغ 5,000 دينار', 'اثنا عشر: 12 ديناراً', '٣ فلوس', 'بقي 7 د.ع', 'رصيد 40 IQD', '500 ألف دينار', '3 مليون دينار', '٢ مليار دينار',
      '1,200 دولار', '$1,200', '250 iqd', '40 USD', '10 دولارات'];
    same(await moneyAll(caught), caught.map(() => 1), 'push_no_money يمسك المبلغ بعملته (والألف والمليون، والدولار)');
    const passed = ['قاعة الدينار', '3 فلسطين', 'الطيور الحيّة: 4,395', '5 فلسفات', 'قاعة الدولار', '2 دولة'];
    same(await moneyAll(passed), passed.map(() => 0), 'ولا يمسك الكلمة بلا مبلغ ولا كلمة تبدأ بها');
    same(await verify(), ZERO, 'الطفرات رجعت كلّها');
  });

  // ── الدوالّ الصافية ─────────────────────────────────────────────────────────────────────────────────────────────
  await section('الدوالّ الصافية', async () => {
    const pure = (sql, params) => db.asOwner(async (q) => (await q(sql, params)).rows[0].v);
    // اتّصال واحد: النداءات واحداً بعد واحد (معاملتان على الاتّصال نفسه في آنٍ تتداخلان).
    const each = async (values, fn) => {
      const out = [];
      for (const value of values) out.push(await fn(value));
      return out;
    };
    same([await pure('select private.push_int($1) as v', [1234567]), await pure('select private.push_int(0) as v'), await pure('select private.push_int($1) as v', [-1500])],
      ['1,234,567', '0', '-1,500'], 'push_int بفواصل الآلاف');
    same(await each(['350.5', '350', '1234.5678', '0.0004', '0.001', '1000000'], (v) => pure('select private.push_kg($1) as v', [v])), ['350.5', '350', '1,234.568', '0', '0.001', '1,000,000'], 'push_kg بلا أصفار زائدة');
    const names = ['أ', 'ب', 'ج', 'د', 'هـ', 'و', 'ز', 'ح'];
    same([await pure('select private.push_list($1::text[], 6) as v', [names]), await pure('select private.push_list($1::text[], 3) as v', [names]),
      await pure('select private.push_list($1::text[], 6) as v', [names.slice(0, 2)])], ['أ، ب، ج، د، هـ، و (+2)', 'أ، ب، ج (+5)', 'أ، ب'], 'push_list بحدّها');
    const long = 'مزرعة الأمل الكبرى للدواجن والأعلاف في الجنوب';
    same([await pure("select private.push_title($1, 'خلاصة') as v", ['مزرعة المساء']), await pure("select private.push_title('', 'خلاصة') as v"),
      await pure("select private.push_title(null, 'خلاصة') as v"), await pure("select private.push_title($1, 'خلاصة') as v", ['  منشأة  ']),
      await pure("select private.push_title($1, 'خلاصة') as v", [long])],
    ['مزرعة المساء · خلاصة', 'خلاصة', 'خلاصة', 'منشأة · خلاصة', `${long.slice(0, 29)}… · خلاصة`], 'push_title بقصّ الاسم');
    const now = '2026-12-01T07:00:00Z';
    const wait = (last) => pure('select private.push_test_wait($1::timestamptz, $2::timestamptz) as v', [last, now]);
    same([await wait(null), await wait('2026-12-01T06:59:30Z'), await wait('2026-12-01T06:59:00.500Z'), await wait('2026-12-01T06:59:00Z'), await wait('2026-12-01T07:00:10Z')],
      [0, 30, 1, 0, 60], 'push_test_wait بالثواني');
    // المراجعة FN-1: نقاط Chrome القديمة (jmt17.google.com) ونطاقات Apple كلّها (*.push.apple.com، كما توصي Apple) — لا غيرها.
    const good = [E.owner, E.manager, E.storekeeper, E.accountant, fcm('x'.repeat(988)), 'https://jmt17.google.com/fcm/send/x', 'https://api.push.apple.com/3/device/x'];
    const bad = ['http://fcm.googleapis.com/x', 'https://fcm.googleapis.com', 'https://evil.example/fcm.googleapis.com/x', fcm('x'.repeat(989)), fcm('ب'), fcm('a b'), null,
      'https://jmt17.google.com.evil.example/x', 'https://a.b.push.apple.com/x', 'https://push.apple.com/x', 'https://jmt18.google.com/x'];
    same(await each([...good, ...bad], (e) => pure('select private.push_endpoint_ok($1) as v', [e])), [...good.map(() => true), ...bad.map(() => false)],
      'push_endpoint_ok: الخدمات المعروفة وحدها وطولها ≤ 1024');
    t.eq(await pure('select private.push_hash($1) as v', [E.owner]), hashOf(E.owner), 'push_hash = sha256 بالنصّ');

    const text = (dayJson, rem, recorded, org = 'مزرعة') => pure('select private.push_evening_text($1::date, $2, $3::jsonb, $4::jsonb, $5::jsonb) as v',
      [TODAY, org, JSON.stringify(dayJson), JSON.stringify(rem), JSON.stringify(recorded)]);
    const hallsOf = (n, extra = {}) => Array.from({ length: n }, (_, i) => ({ hall_id: `h${i + 1}`, hall_name: `قاعة ${i + 1}`, flock: { id: `f${i + 1}`, kind: 'broiler', expects_round: true, ...extra } }));
    const allIn = await text({ sites: [{ id: 's', name: 'حقل', halls: hallsOf(2) }], totals: { live_end: 100 } }, { items: [] }, ['f1', 'f2']);
    same(allIn, { title: 'مزرعة · خلاصة يوم 01/12/2026', body: 'الطيور الحيّة: 100\nسُجّلت هلاكات اليوم في كلّ القاعات.', url: URL_TODAY, tag: 'evening-2026-12-01' },
      'كلّ القاعات سُجّلت');
    same((await text({ sites: [{ id: 's', name: 'حقل', halls: hallsOf(2, { expects_round: false }) }], totals: { live_end: 0, dead: 0 } }, { items: [] }, [])).body,
      'الهلاكات: 0 · الطيور الحيّة: 0', 'لا جولة تنتظر: لا سطر قاعات، والهلاكات صفراً تُكتب');
    // المراجعة DB-1: فوج أُغلق اليوم يبقى في التقرير اليوميّ بطيوره، لكنّ set_flock_dead يرفضه (flock_closed)، فلا يُطلب تسجيل هلاكاته.
    same((await text({ sites: [{ id: 's', name: 'حقل', halls: [...hallsOf(1),
      { hall_id: 'h2', hall_name: 'قاعة 2', flock: { id: 'f2', kind: 'broiler', expects_round: true, status: 'closed', closed_on: TODAY } }] }], totals: { live_end: 10 } },
    { items: [] }, ['f1'])).body, 'الطيور الحيّة: 10\nسُجّلت هلاكات اليوم في كلّ القاعات.', 'الفوج المغلق اليوم لا ينتظر جولة');
    // المراجعة DB-2: اسم القاعة وحده إن لم يتكرّر، وباسم حقلها إن تكرّر، وبرقمها بين أخواتها بترتيب التقرير إن تكرّر الاسمان معاً.
    const hallIn = (n, name) => ({ hall_id: `h${n}`, hall_name: name, flock: { id: `f${n}`, kind: 'broiler', expects_round: true } });
    const twins = await text({ sites: [{ id: 's1', name: 'حقل', halls: [hallIn(1, 'قاعة 1'), hallIn(2, 'قاعة 2'), hallIn(3, 'قاعة 2')] },
      { id: 's2', name: 'حقل', halls: [hallIn(4, 'قاعة 1')] }, { id: 's3', name: 'حقل آخر', halls: [hallIn(5, 'قاعة 3')] }], totals: { live_end: 5 } },
    { items: [{ hall_id: 'h4', hall_name: 'قاعة 1', vaccine_id: 'v', name: 'لقاح', when: 'tomorrow' }] }, []);
    same(twins.body, ['الطيور الحيّة: 5', 'لم تُسجَّل هلاكات اليوم في: قاعة 1 (حقل، 1)، قاعة 2 (حقل، 1)، قاعة 2 (حقل، 2)، قاعة 1 (حقل، 2)، قاعة 3',
      'لقاحات الغد: لقاح في قاعة 1 (حقل، 2)'].join('\n'), 'قاعتان بالاسم نفسه في حقل واحد أو في حقلين بالاسم نفسه: لكلٍّ اسمٌ لا يلتبس');
    same((await text({ sites: [], totals: { live_end: 5, feed_given_kg: '0', feed_given_unweighed: 2 } }, { items: [] }, [])).body,
      'الطيور الحيّة: 5\nالعلف المرسل: 0 كغم · سطور بلا وزن: 2', 'علف بلا وزن وحده');
    same((await text({ sites: [{ id: 's', name: 'حقل', halls: [{ hall_id: 'h', hall_name: 'بيّاض', flock: { id: 'f', kind: 'layer', expects_round: false, eggs_total: 0 } },
      { hall_id: 'h2', hall_name: 'بيّاض 2', flock: { id: 'f2', kind: 'layer', expects_round: false, eggs_total: null } }] }], totals: { live_end: 9 } }, { items: [] }, [])).body,
    'الطيور الحيّة: 9\nعدد البيض المنتج: 0', 'بيض صفر مسجَّل يُكتب، والفارغ لا يُعدّ');
    same((await text({ sites: [{ id: 's', name: 'حقل', halls: hallsOf(1, { expects_round: false }) }], totals: { live_end: 1 } },
      { items: [{ hall_id: 'h1', hall_name: 'قاعة 1', vaccine_id: 'v', name: 'لقاح', when: 'tomorrow' }, { hall_id: 'hx', hall_name: 'قاعة خارج اليوم', vaccine_id: 'v', name: 'لقاح', when: 'tomorrow' },
        { hall_id: 'h1', hall_name: 'قاعة 1', vaccine_id: 'w', name: 'آخر', when: 'soon' }] }, [])).body,
    'الطيور الحيّة: 1\nلقاحات الغد: لقاح في قاعة 1، قاعة خارج اليوم', 'قاعة اللقاح خارج اليوم تُكتب باسمها بعد قاعات اليوم، و«قريباً» لا يُكتب');
    const vaccines = (count, name) => ({ items: Array.from({ length: count }, (_, k) => hallsOf(60).map((h) => ({ hall_id: h.hall_id, hall_name: h.hall_name,
      vaccine_id: `v${k}`, name: `${name} ${k + 1}`, when: 'tomorrow' }))).flat() });
    const big = await text({ sites: [{ id: 's', name: 'حقل', halls: hallsOf(60) }], totals: { live_end: 60000 } }, vaccines(12, 'لقاح طويل الاسم للتجربة رقم'), []);
    const bigLines = nfc(big.body).split('\n');
    t.ok(big.body.length <= 900 && !big.body.endsWith('…'), `ستّون قاعة واثنا عشر لقاحاً: الجسم ≤ 900 بلا قصّ (${big.body.length})`);
    t.eq(bigLines[1], nfc('لم تُسجَّل هلاكات اليوم في: قاعة 1، قاعة 2، قاعة 3 (+57)'), 'القوائم بثلاث حين تزيد الستّ على 900');
    const cut = await text({ sites: [{ id: 's', name: 'حقل', halls: hallsOf(60) }], totals: { live_end: 60000 } }, vaccines(30, 'لقاح طويل الاسم للتجربة رقم'), []);
    same([cut.body.length, cut.body.endsWith('…')], [1000, true], 'ثلاثون لقاحاً: القصّ عند 1,000 حرف بـ«…»');
    // المراجعة DB-5/FN-3: الحدّ بالبايت لا بالحرف. حروف بأربعة بايتات (أسماء قاعات ولقاحات ومنشأة من رموز تعبيرية) تجعل 1,000 حرف قرابة
    // 4,000 بايت؛ والحمولة كما يرسلها الحجز (jsonb نصّاً، وهي ≥ JSON.stringify) ≤ 2,800 بايت للمساء وللتجربة («تجربة: » ووسمها)، والقصّ أطول ما يسعه.
    const emojiHalls = Array.from({ length: 60 }, (_, i) => ({ hall_id: `e${i + 1}`, hall_name: String.fromCodePoint(0x1F400 + i).repeat(8),
      flock: { id: `ef${i + 1}`, kind: 'broiler', expects_round: true } }));
    const emojiVaccines = { items: Array.from({ length: 30 }, (_, k) => emojiHalls.map((h) => ({ hall_id: h.hall_id, hall_name: h.hall_name, vaccine_id: `ev${k}`,
      name: String.fromCodePoint(0x1F300 + k).repeat(8), when: 'tomorrow' }))).flat() };
    const emoji = await text({ sites: [{ id: 's', name: 'حقل', halls: emojiHalls }], totals: { live_end: 60000 } }, emojiVaccines, [], String.fromCodePoint(0x1F414).repeat(40));
    const payloadBytes = (sample, variant) => pure(`select octet_length(jsonb_build_object('v', 1, 'title', $1::text, 'body', $2::text, 'url', $3::text,
      'tag', $4::text, 'on', $5::text)::text) as v`, [variant === 'test' ? `تجربة: ${sample.title}` : sample.title, sample.body, sample.url,
      variant === 'test' ? 'evening-test' : sample.tag, TODAY]);
    const emojiBytes = [await payloadBytes(emoji, 'evening'), await payloadBytes(emoji, 'test')];
    t.ok(emojiBytes.every((b) => b <= PAYLOAD_MAX) && Math.max(...emojiBytes) > PAYLOAD_MAX - 20,
      `رموز تعبيرية: الحمولة ≤ ${PAYLOAD_MAX} بايت وقريبة منه (${emojiBytes.join('، ')})`);
    t.ok([...emoji.body].length <= 1000 && emoji.body.endsWith('…'), `والجسم ≤ 1,000 حرف مقصوص بـ«…» (${[...emoji.body].length})`);
    for (const sample of [big, cut, emoji]) {
      for (const variant of ['evening', 'test']) {
        const bytes = await payloadBytes(sample, variant);
        t.ok(bytes <= PAYLOAD_MAX, `الحمولة (${variant}) ≤ ${PAYLOAD_MAX} بايت (${bytes})`);
      }
    }
    const longOrg = await text({ sites: [], totals: { live_end: 1 } }, { items: [] }, [], 'مزرعة الأمل الكبرى للدواجن والأعلاف في الجنوب');
    t.eq(longOrg.title, `${'مزرعة الأمل الكبرى للدواجن والأعلاف في الجنوب'.slice(0, 29)}… · خلاصة يوم 01/12/2026`, 'عنوان باسم طويل مقصوص');
  });
}
