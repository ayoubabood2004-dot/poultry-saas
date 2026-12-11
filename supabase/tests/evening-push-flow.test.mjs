// «إشعار المساء» (0045، العقد docs/plans/0045/contract-0045.md) طرفاً لطرف: القاعدة الحقيقية (push_subscribe وpush_test وpush_claim وpush_done)
// والمُرسِل الحقيقيّ (run من supabase/functions/evening-push/run.ts محزوماً بـesbuild: المصدر لا نسخة منه) بمفاتيح VAPID حقيقية، وPostgREST مزيّف
// ينادي دالّتي الخادم بمفتاح الخادم (service_role بحدوده) ويثبت كطلب الوظيفة، وخدمة إشعارات مزيّفة تفكّ كلّ إشعار بمفتاح الهاتف (RFC 8291)
// وتتحقّق من توقيع VAPID (RFC 8292) ومطالباته. ومعه: نمط النقطة في القاعدة = نمط الوظيفة حرفاً وسلوكاً؛ وجواب القاعدة الحقيقيّ (push_subscribe
// وpush_status وpush_unsubscribe) وجواب الوظيفة الحقيقيّ (handle) يمرّان بمحلّلات الشاشات الحقيقية (parsePushStatus وparsePushRun) وبسطر البطاقة
// (lastLine)، محزومةً من src بـesbuild كفحص story-0043، فاسمُ حقلٍ أو شكلُ وقتٍ أو رمزُ خطأٍ يختلف بين الطرفين يُمسك هنا.
// الخطّ الزمنيّ: ثلاثة هواتف حقيقية المفاتيح (المالك FCM، والعامل Mozilla يردّ 410، والمحاسب Apple يردّ 429 ثمّ يقبل)؛ تجربة المالك بـ{tests: true}؛
// المساء 20:05 ثمّ موعد الإعادة 20:30؛ اليوم التالي بمفتاح وظيفة لا يطابق القاعدة ثمّ بالصحيح؛ وبلا مفتاح.
// منشآت هذا الملفّ وحدها: المعرّفات d4546000 والهواتف 96477045460. ويترك المفتاح فارغاً وكلّ صفّ إرسال منتهياً.
import { build } from 'esbuild';
import { createHash } from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { applyRequestLimits, sessionOf } from './db.mjs';
import { call, makeOrg, uid } from './ledger-kit.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const TODAY = '2026-12-15';
const DAY_MS = 86400000;
const addDays = (on, n) => new Date(Date.parse(`${on}T00:00:00Z`) + n * DAY_MS).toISOString().slice(0, 10);
const day = (n) => addDays(TODAY, n);
const id = (n) => `d4546000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const phone = (n) => `96477045460${String(n).padStart(2, '0')}`;
/** ساعة بغداد (UTC+3 بلا توقيت صيفيّ) في اليوم day(n) ← لحظة ISO بالـUTC. */
const clock = (n, hms) => {
  const [h, m] = hms.split(':').map(Number);
  return new Date(Date.parse(`${day(n)}T00:00:00Z`) + ((h - 3) * 3600 + m * 60) * 1000).toISOString();
};
const SERVICE_CLAIMS = JSON.stringify({ role: 'service_role' });
const SUPABASE = 'https://flow.supabase.test';
const SERVICE_KEY = 'sb_secret_flow_test_only';
const SUBJECT = 'mailto:push@example.invalid';
const subtle = globalThis.crypto.subtle;
const utf8 = (text) => new TextEncoder().encode(text);
const b64u = (bytes) => Buffer.from(bytes).toString('base64url');
const fromB64u = (text) => new Uint8Array(Buffer.from(text, 'base64url'));
const concat = (...parts) => {
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let at = 0;
  for (const p of parts) {
    out.set(p, at);
    at += p.length;
  }
  return out;
};
const ZERO_BYTE = new Uint8Array([0]);
const hashOf = (endpoint) => createHash('sha256').update(endpoint, 'utf8').digest('hex');

/** المُرسِل ونمط نقطته من المصدر الحقيقيّ. */
async function loadSender() {
  const result = await build({
    stdin: {
      contents: [
        "export { run, handle } from './supabase/functions/evening-push/run.ts';",
        "export { ENDPOINT_PATTERN, ENDPOINT_MAX, endpointAllowed } from './supabase/functions/evening-push/webpush.ts';",
      ].join('\n'),
      resolveDir: ROOT,
      loader: 'ts',
    },
    bundle: true,
    write: false,
    format: 'esm',
    platform: 'node',
    target: 'node20',
    logLevel: 'silent',
  });
  return import(`data:text/javascript;base64,${Buffer.from(result.outputFiles[0].text).toString('base64')}`);
}

// محلّلات الشاشات وسطر البطاقة من المصدر الحقيقيّ، وcore والجلسة والإشعار المنبثق بدائل (لا نداء ولا رسم هنا).
const ERRORS = JSON.stringify(path.join(ROOT, 'src', 'lib', 'errors.ts'));
const SCREEN_CORE = `import { RejectedError } from ${ERRORS};
export const call = async () => { throw new RejectedError('flow_no_calls', null); };
export const authed = async () => { throw new RejectedError('flow_no_session', null); };`;
const SCREEN_STUBS = {
  session: 'export const useSession = () => ({ status: "loading" }); export const sessionStore = { get: () => ({ status: "loading" }) };',
  Toast: 'export const toast = () => {}; export function Toaster() { return null; }',
};

async function loadScreens() {
  const result = await build({
    stdin: {
      contents: [
        "export { parsePushStatus, parsePushRun } from './src/lib/repo/push.ts';",
        "export { lastLine } from './src/pages/halls/EveningPushCard.tsx';",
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
        name: 'flow-screens',
        setup(b) {
          b.onResolve({ filter: /\/lib\/session$|\/Toast$/ }, (args) => ({ path: args.path.split('/').at(-1), namespace: 'flow-stub' }));
          b.onLoad({ filter: /.*/, namespace: 'flow-stub' }, (args) => ({ contents: SCREEN_STUBS[args.path], resolveDir: ROOT, loader: 'js' }));
          b.onResolve({ filter: /^\.\/core$/ }, (args) => (args.importer.replace(/\\/g, '/').includes('src/lib/repo/') ? { path: 'core', namespace: 'flow-core' } : undefined));
          b.onLoad({ filter: /.*/, namespace: 'flow-core' }, () => ({ contents: SCREEN_CORE, resolveDir: ROOT, loader: 'js' }));
        },
      },
    ],
  });
  return import(`data:text/javascript;base64,${Buffer.from(result.outputFiles[0].text).toString('base64')}`);
}

/** زوج VAPID حقيقيّ: العامّ نقطة P-256 غير مضغوطة (87 حرفاً أوّلها B) والخاصّ d (43 حرفاً). */
async function vapidPair() {
  const pair = await subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
  return { public: b64u(new Uint8Array(await subtle.exportKey('raw', pair.publicKey))), private: (await subtle.exportKey('jwk', pair.privateKey)).d };
}

/** مفاتيح هاتف كما يصنعها المتصفّح: ECDH P-256 وسرّ 16 بايتاً. */
async function phoneKeys() {
  const pair = await subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits']);
  const publicRaw = new Uint8Array(await subtle.exportKey('raw', pair.publicKey));
  const authRaw = globalThis.crypto.getRandomValues(new Uint8Array(16));
  return { privateKey: pair.privateKey, publicRaw, authRaw, p256dh: b64u(publicRaw), auth: b64u(authRaw) };
}

async function hkdf(salt, ikm, info, length) {
  const key = await subtle.importKey('raw', ikm, 'HKDF', false, ['deriveBits']);
  return new Uint8Array(await subtle.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt, info }, key, length * 8));
}

/** فكّ الإشعار بجهة الهاتف (RFC 8291 §3.4 و§4): الرأس ثمّ مفاتيح الهاتف ثمّ AES-128-GCM، وآخر بايت غير صفر 0x02. */
async function openPush(body, phoneKey) {
  const salt = body.subarray(0, 16);
  const rs = new DataView(body.buffer, body.byteOffset + 16, 4).getUint32(0);
  const idlen = body[20];
  const asPublic = body.subarray(21, 21 + idlen);
  const asKey = await subtle.importKey('raw', asPublic, { name: 'ECDH', namedCurve: 'P-256' }, false, []);
  const ecdh = new Uint8Array(await subtle.deriveBits({ name: 'ECDH', public: asKey }, phoneKey.privateKey, 256));
  const ikm = await hkdf(phoneKey.authRaw, ecdh, concat(utf8('WebPush: info'), ZERO_BYTE, phoneKey.publicRaw, asPublic), 32);
  const cek = await hkdf(salt, ikm, concat(utf8('Content-Encoding: aes128gcm'), ZERO_BYTE), 16);
  const nonce = await hkdf(salt, ikm, concat(utf8('Content-Encoding: nonce'), ZERO_BYTE), 12);
  const aes = await subtle.importKey('raw', cek, 'AES-GCM', false, ['decrypt']);
  const record = new Uint8Array(await subtle.decrypt({ name: 'AES-GCM', iv: nonce, tagLength: 128 }, aes, body.subarray(21 + idlen)));
  let end = record.length - 1;
  while (end >= 0 && record[end] === 0) end -= 1;
  if (record[end] !== 2) throw new Error('padding');
  return { rs, idlen, payload: JSON.parse(new TextDecoder().decode(record.subarray(0, end))) };
}

/** رأس Authorization كما تفحصه الخدمة: التوقيع بالمفتاح العامّ، وk هو المفتاح نفسه، وaud أصل النقطة، وsub، وexp خلال 24 ساعة. */
async function vapidVerdict(header, endpoint, vapidPublic) {
  const m = /^vapid t=([A-Za-z0-9_-]+)\.([A-Za-z0-9_-]+)\.([A-Za-z0-9_-]+), k=([A-Za-z0-9_-]+)$/.exec(header ?? '');
  if (!m) return 'header';
  if (m[4] !== vapidPublic) return 'k';
  const key = await subtle.importKey('raw', fromB64u(vapidPublic), { name: 'ECDSA', namedCurve: 'P-256' }, false, ['verify']);
  if (!(await subtle.verify({ name: 'ECDSA', hash: 'SHA-256' }, key, fromB64u(m[3]), utf8(`${m[1]}.${m[2]}`)))) return 'signature';
  const head = JSON.parse(Buffer.from(m[1], 'base64url').toString());
  const claims = JSON.parse(Buffer.from(m[2], 'base64url').toString());
  const now = Math.floor(Date.now() / 1000);
  if (head.alg !== 'ES256' || head.typ !== 'JWT') return 'head';
  if (claims.aud !== new URL(endpoint).origin) return 'aud';
  if (claims.sub !== SUBJECT) return 'sub';
  if (!(claims.exp > now && claims.exp <= now + 86400)) return 'exp';
  return 'ok';
}

export default async function (t, db) {
  await db.setToday(TODAY, () => scenario(t, db));
}

async function scenario(t, db) {
  const sorted = (v) => JSON.parse(JSON.stringify(v, (k, x) => (x && typeof x === 'object' && !Array.isArray(x)
    ? Object.fromEntries(Object.keys(x).sort().map((key) => [key, x[key]])) : x === undefined ? null : x)));
  const same = (actual, expected, label) => t.same(sorted(actual), sorted(expected), label);
  const section = async (name, fn) => {
    try {
      await fn();
    } catch (error) {
      t.ok(false, `${name}: رمى ${error.stack ?? error.message}`);
    }
  };
  const sender = await loadSender();
  const screens = await loadScreens();

  // ── الأدوات ──────────────────────────────────────────────────────────────────────────────────────────────────────
  const owner = (sql, params) => db.asOwner((q) => q(sql, params), null, { commit: true });
  /** private.push_clock() = iso وapp_today() = يومه في بغداد لحدّ ما تخلص fn، ثمّ التعريف كما كان حرفاً. */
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
  /** بمفتاح الخادم (service_role بحدوده، كطلب الوظيفة عبر PostgREST) ويثبت. */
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
  const must = async (user, sql, params) => {
    const r = await call(db, user, sql, params);
    if (!r.ok) throw new Error(`${sql}: ${r.code} ${r.hint}`);
    return r.value;
  };
  const rowsOf = async (endpoint) => (await db.admin(`select e.kind, e.on_date::text as on_date, e.status, e.result_code, e.error, e.attempts, e.title, e.body, e.url, e.tag
      from public.push_sends e join public.push_subscriptions s on s.org_id = e.org_id and s.id = e.subscription_id
      where s.endpoint_hash = $1 order by e.created_at, e.id`, [hashOf(endpoint)])).rows;
  const subOf = async (endpoint) => (await db.admin(`select retired_reason from public.push_subscriptions where endpoint_hash = $1
      order by created_at desc, id desc limit 1`, [hashOf(endpoint)])).rows[0] ?? null;
  const payloadOf = (row) => ({ v: 1, title: row.title, body: row.body, url: row.url, tag: row.tag, on: row.on_date });

  /**
   * الشبكة كما يراها المُرسِل: ‎/rest/v1/rpc/push_claim وpush_done إلى القاعدة بمفتاح الخادم (رفضٌ بجسم PostgREST)، وكلّ ما سواها خدمة إشعارات
   * تفكّ الإشعار بمفاتيح هاتف النقطة وتحكم على VAPID، وتردّ بما يقوله answer.
   */
  const network = (vapidPublic, phones, answer) => {
    const pushes = [];
    const rpcs = [];
    const fetch = async (input, init) => {
      const url = String(input);
      if (url.startsWith(`${SUPABASE}/rest/v1/rpc/`)) {
        const name = url.slice(`${SUPABASE}/rest/v1/rpc/`.length);
        rpcs.push(name);
        if (init.method !== 'POST' || init.headers.apikey !== SERVICE_KEY || 'Authorization' in init.headers) {
          return new Response(JSON.stringify({ message: 'bad request shape' }), { status: 401 });
        }
        const args = JSON.parse(init.body);
        try {
          const value = await service(async (q) => {
            if (name === 'push_claim') return (await q('select public.push_claim($1, $2) as v', [args.p_limit, args.p_tests_only])).rows[0].v;
            if (name === 'push_done') return (await q('select public.push_done($1::jsonb) as v', [JSON.stringify(args.p_results)])).rows[0].v;
            throw Object.assign(new Error('function not found'), { code: 'PGRST202' });
          });
          return new Response(JSON.stringify(value), { status: 200, headers: { 'Content-Type': 'application/json' } });
        } catch (error) {
          return new Response(JSON.stringify({ code: error.code ?? 'XX000', message: error.message, details: null, hint: error.hint ?? null }), { status: 400 });
        }
      }
      const phoneKey = phones.get(url);
      const opened = phoneKey ? await openPush(new Uint8Array(init.body), phoneKey) : null;
      pushes.push({
        endpoint: url,
        verdict: await vapidVerdict(init.headers.Authorization, url, vapidPublic),
        ttl: init.headers.TTL,
        topic: init.headers.Topic ?? null,
        encoding: init.headers['Content-Encoding'],
        redirect: init.redirect,
        rs: opened?.rs ?? null,
        idlen: opened?.idlen ?? null,
        payload: opened?.payload ?? null,
      });
      const [status, text] = answer(url);
      return new Response(text, { status });
    };
    return { fetch, pushes, rpcs };
  };
  const logs = [];
  const send = async (vapid, phones, answer, testsOnly = false) => {
    const net = network(vapid.public, phones, answer);
    const summary = await sender.run(
      { supabaseUrl: SUPABASE, serviceKey: SERVICE_KEY, vapidPublic: vapid.public, vapidPrivate: vapid.private, vapidSubject: SUBJECT },
      { fetch: net.fetch, now: () => Date.now(), log: (line) => logs.push(line) },
      { testsOnly },
    );
    const { ms, ...rest } = summary;
    t.ok(Number.isInteger(ms) && ms >= 0, 'المدّة رقم');
    return { summary: rest, full: summary, pushes: net.pushes, rpcs: net.rpcs };
  };
  /** الطلب كما يصل الوظيفة من «أرسل تجربة» (Deno.serve ← handle): البيئة بأسماء أسرارها، والجواب HTTP بجسمه JSON. */
  const sendRequest = async (vapid, phones, answer, body) => {
    const net = network(vapid.public, phones, answer);
    const env = {
      SUPABASE_URL: SUPABASE,
      SUPABASE_SECRET_KEYS: JSON.stringify({ default: SERVICE_KEY }),
      VAPID_PUBLIC_KEY: vapid.public,
      VAPID_PRIVATE_KEY: vapid.private,
      VAPID_SUBJECT: SUBJECT,
    };
    const request = new Request(`${SUPABASE}/functions/v1/evening-push`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    const response = await sender.handle(request, (name) => env[name], { fetch: net.fetch, now: () => Date.now(), log: (line) => logs.push(line) });
    return { status: response.status, json: await response.json(), pushes: net.pushes, rpcs: net.rpcs };
  };
  /** حال الهاتف كما تقرؤها البطاقة: جواب push_status الحقيقيّ بمحلّل الشاشة. */
  const screenStatus = async (user, endpoint) => screens.parsePushStatus(await must(user, 'select public.push_status($1) as v', [endpoint]));

  // ── نمط النقطة: القاعدة = الوظيفة حرفاً وسلوكاً ─────────────────────────────────────────────────────────────────
  await section('نمط النقطة', async () => {
    const def = (await db.admin("select pg_get_functiondef('private.push_endpoint_ok(text)'::regprocedure) as d")).rows[0].d;
    const literal = (await db.admin('select substring($1 from $2) as p', [def, "p_endpoint ~ '([^']*)'"])).rows[0].p;
    t.eq(literal, sender.ENDPOINT_PATTERN, 'نمط push_endpoint_ok في القاعدة = ENDPOINT_PATTERN حرفاً');
    t.ok(def.includes(`length(p_endpoint) <= ${sender.ENDPOINT_MAX}`), `وحدّ الطول نفسه (${sender.ENDPOINT_MAX})`);
    const base = 'https://fcm.googleapis.com/';
    const corpus = [
      `${base}fcm/send/abc`, base, 'https://fcm.googleapis.com', 'https://FCM.googleapis.com/x', 'https://fcm.googleapis.com:443/x',
      'https://fcm.googleapis.com.evil.example/x', 'https://evil.example/fcm.googleapis.com/x', 'https://user@fcm.googleapis.com/x',
      'http://fcm.googleapis.com/x', 'https://updates.push.services.mozilla.com/wpush/v2/gAAAA', 'https://web.push.apple.com/QK8',
      'https://db5p.notify.windows.com/w/?token=AwYAAAD%2b', 'https://a.b.notify.windows.com/x', 'https://-.notify.windows.com/x',
      'https://x.notify.windows.com.evil/x', `${base}a b`, `${base}a\nb`, `${base}x\n`, `${base}\u{e9}`, `${base}${'x'.repeat(997)}`,
      `${base}${'x'.repeat(998)}`, '',
      // المراجعة FN-1: نقاط Chrome القديمة ونطاقات Apple كلّها، لا ما يشبهها.
      'https://jmt17.google.com/fcm/send/abc', 'https://jmt17.google.com.evil.example/x', 'https://jmt18.google.com/x', 'https://api.push.apple.com/3/device/x',
      'https://a.b.push.apple.com/x', 'https://push.apple.com/x', 'https://web.push.apple.com.evil/x',
    ];
    t.eq(corpus[19].length, 1024, 'ضابط: نقطة بطول الحدّ');
    const sql = Object.fromEntries((await db.admin('select e, private.push_endpoint_ok(e) as ok from unnest($1::text[]) as e', [corpus])).rows.map((r) => [r.e, r.ok]));
    const differ = corpus.filter((e) => sql[e] !== sender.endpointAllowed(e)).map((e) => JSON.stringify(e.slice(0, 60)));
    t.same(differ, [], `القاعدة والوظيفة تحكمان سواءً على ${corpus.length} نقطة`);
    t.same([corpus.filter((e) => sql[e]).length, (await db.admin('select private.push_endpoint_ok(null) as ok')).rows[0].ok, sender.endpointAllowed(null)],
      [9, false, false], 'ضابط: تسع مقبولة، والفارغ مرفوض في الطرفين');
  });

  // ── البذرة ───────────────────────────────────────────────────────────────────────────────────────────────────────
  const A = await makeOrg(db, {
    name: 'مزرعة الإرسال',
    id,
    phone,
    roles: [['owner', 'owner'], ['worker', 'hall_worker', ['broiler']], ['accountant', 'accountant']],
  });
  const U = A.users;
  // كلّ مستخدم داخل بجلسته (رمزه يحمل session_id، و«إشعار المساء» مربوط بها).
  for (const user of Object.values(U)) {
    await db.admin("insert into auth.sessions (id, user_id, created_at, updated_at, aal) values ($1, $2, now(), now(), 'aal1')", [sessionOf(user), user]);
  }
  const site = await must(U.owner, "insert into public.sites (division_id, name, kind) values ($1, 'حقل الإرسال', 'farm') returning id", [A.divisions.broiler]);
  const hall = await must(U.owner, "insert into public.halls (site_id, name) values ($1, 'قاعة 1') returning id", [site]);
  const flock = await db.setToday(day(-5), async () => (await must(U.owner, 'select public.open_flock($1, $2, 500, 0, null, $3) as v', [hall, day(-5), uid()])).flock_id);
  await must(U.worker, 'select public.set_flock_dead($1, $2, 2, $3, false) as v', [flock, TODAY, uid()]);

  const vapid = await vapidPair();
  const other = await vapidPair();
  await owner('select private.set_push_key($1)', [vapid.public]);
  const E = {
    owner: 'https://fcm.googleapis.com/fcm/send/flow-owner',
    worker: 'https://updates.push.services.mozilla.com/wpush/v2/flow-worker',
    accountant: 'https://web.push.apple.com/flow-accountant',
  };
  const P = { owner: await phoneKeys(), worker: await phoneKeys(), accountant: await phoneKeys() };
  const phones = new Map([[E.owner, P.owner], [E.worker, P.worker], [E.accountant, P.accountant]]);
  await atClock(clock(0, '09:00'), async () => {
    for (const who of ['owner', 'worker', 'accountant']) {
      const r = await must(U[who], 'select public.push_subscribe($1, $2, $3, $4) as v', [E[who], P[who].p256dh, P[who].auth, vapid.public]);
      t.eq(r.state, 'on', `${who}: مفعَّل بمفاتيح هاتف حقيقية`);
      same(screens.parsePushStatus(r), { key: vapid.public, state: 'on', sameUser: false, since: Date.parse(clock(0, '09:00')), last: null, testWait: 0 },
        `${who}: جواب التفعيل بمحلّل الشاشة (المفتاح، وon، ومنذ التاسعة، وبلا إشعار بعد)`);
    }
  });

  // ── التجربة بـ{tests: true} ──────────────────────────────────────────────────────────────────────────────────────
  await section('التجربة', () => atClock(clock(0, '10:00'), async () => {
    await must(U.owner, 'select public.push_test($1) as v', [E.owner]);
    // كما تناديها البطاقة: طلب POST بـ{tests: true} إلى handle، وجوابه HTTP.
    const { status, json, pushes, rpcs } = await sendRequest(vapid, phones, () => [201, null], { tests: true });
    const { ms, ...summary } = json;
    t.eq(status, 200, 'الوظيفة ردّت 200');
    same(summary, { ok: true, claimed: 1, sent: 1, failed: 0, gone: 0, ignored: 0, rounds: 1, more: false }, 'تجربة واحدة أُرسلت');
    same(screens.parsePushRun(json), { ok: true, claimed: 1, sent: 1, failed: 0, gone: 0, rounds: 1, ms, error: null }, 'وجواب الوظيفة بمحلّل الشاشة');
    same(rpcs, ['push_claim', 'push_done'], 'حجز ثمّ نتيجة');
    const [row] = await rowsOf(E.owner);
    same([row.kind, row.status, row.result_code, row.attempts, row.tag], ['test', 'sent', 201, 1, 'evening-test'], 'صفّ التجربة sent بـ201');
    same(pushes.map((p) => [p.endpoint, p.verdict, p.ttl, p.topic, p.encoding, p.redirect, p.rs, p.idlen]),
      [[E.owner, 'ok', '600', null, 'aes128gcm', 'manual', 4096, 65]], 'طلب واحد: VAPID صحيح وTTL عشر دقائق بلا Topic وaes128gcm بلا تحويل');
    same(pushes[0].payload, payloadOf(row), 'والهاتف فكّ الحمولة كما حفظتها القاعدة حرفاً');
    t.ok(row.title.startsWith('تجربة: مزرعة الإرسال · '), `بعنوان التجربة (${row.title})`);
    const state = await screenStatus(U.owner, E.owner);
    same(state, {
      key: vapid.public,
      state: 'on',
      sameUser: false,
      since: Date.parse(clock(0, '09:00')),
      last: { kind: 'test', on: TODAY, status: 'sent', at: Date.parse(clock(0, '10:00')), code: 201, error: null },
      testWait: 60,
    }, 'حال الهاتف بعد التجربة بمحلّل الشاشة: آخر إشعار تجربة sent بـ201، والتالية بعد دقيقة');
    const line = screens.lastLine(state.last);
    t.ok(line.startsWith('آخر إشعار: تجربة ') && line.endsWith('، وصل إلى خدمة الإشعارات.'), `وسطر البطاقة (${line})`);
  }));

  // ── المساء 20:05 ثمّ الإعادة 20:30 ──────────────────────────────────────────────────────────────────────────────
  let evening;
  await section('المساء', () => atClock(clock(0, '20:05'), async () => {
    const { summary, pushes } = await send(vapid, phones, (url) => (url === E.worker ? [410, 'push subscription has expired'] : url === E.accountant ? [429, 'slow\ndown'] : [201, null]));
    same(summary, { ok: true, claimed: 3, sent: 1, failed: 1, gone: 1, ignored: 0, rounds: 1, more: false }, 'ثلاثة: أُرسل وانتهى وفشل');
    same(pushes.map((p) => [p.endpoint, p.verdict, p.ttl, p.topic, p.encoding, p.rs]).sort(),
      [E.owner, E.worker, E.accountant].map((e) => [e, 'ok', '14400', 'evening', 'aes128gcm', 4096]).sort(),
      'كلّ طلب: VAPID صحيح بأصل خدمته، وTTL أربع ساعات وTopic evening');
    const rows = { owner: (await rowsOf(E.owner)).at(-1), worker: (await rowsOf(E.worker)).at(-1), accountant: (await rowsOf(E.accountant)).at(-1) };
    same(Object.values(rows).map((r) => [r.kind, r.on_date, r.status, r.result_code, r.error, r.attempts]),
      [['evening', TODAY, 'sent', 201, null, 1], ['evening', TODAY, 'gone', 410, 'http_410: push subscription has expired', 1],
        ['evening', TODAY, 'failed', 429, 'http_429: slow down', 1]], 'القاعدة: sent وgone وfailed بنصّ الخدمة سطراً واحداً');
    t.eq((await subOf(E.worker)).retired_reason, 'gone', 'وهاتف العامل طُوي');
    for (const who of ['owner', 'worker', 'accountant']) {
      same(pushes.find((p) => p.endpoint === E[who]).payload, payloadOf(rows[who]), `${who}: فكّ هاتفه الحمولة كما حفظتها القاعدة`);
    }
    same([rows.owner.title, rows.owner.url, rows.owner.tag], ['مزرعة الإرسال · خلاصة يوم 15/12/2026', `/halls/day?on=${TODAY}`, `evening-${TODAY}`],
      'العنوان والرابط إلى التقرير اليوميّ والوسم');
    t.ok(rows.owner.body.includes('الهلاكات: 2'), `والنصّ بهلاكات اليوم (${rows.owner.body.split('\n')[0]})`);
    evening = rows;
    // ما تعرضه البطاقة على كلّ هاتف بعد المساء: جواب push_status الحقيقيّ بمحلّل الشاشة وسطرها.
    const at = Date.parse(clock(0, '20:05'));
    const seen = {
      owner: await screenStatus(U.owner, E.owner),
      worker: await screenStatus(U.worker, E.worker),
      accountant: await screenStatus(U.accountant, E.accountant),
    };
    same(Object.values(seen).map((s) => [s.state, s.since, s.testWait]),
      [['on', Date.parse(clock(0, '09:00')), 0], ['off', null, 0], ['on', Date.parse(clock(0, '09:00')), 0]], 'الحال: العامل off بعد 410، والآخران on');
    same(Object.values(seen).map((s) => s.last), [
      { kind: 'evening', on: TODAY, status: 'sent', at, code: 201, error: null },
      { kind: 'evening', on: TODAY, status: 'gone', at, code: 410, error: 'http_410: push subscription has expired' },
      { kind: 'evening', on: TODAY, status: 'failed', at, code: 429, error: 'http_429: slow down' },
    ], 'وآخر إشعار لكلّ هاتف بمحلّل الشاشة');
    same(Object.values(seen).map((s) => screens.lastLine(s.last)), [
      'آخر إشعار: خلاصة يوم 15/12/2026، وصل إلى خدمة الإشعارات.',
      'آخر إشعار: خلاصة يوم 15/12/2026، تعذّر الإرسال: انتهى الاشتراك عند خدمة الإشعارات.',
      'آخر إشعار: خلاصة يوم 15/12/2026، تعذّر الإرسال (الرمز 429).',
    ], 'وسطر البطاقة لكلّ هاتف');
  }));
  await section('الإعادة 20:30', () => atClock(clock(0, '20:30'), async () => {
    const { summary, pushes } = await send(vapid, phones, () => [201, null]);
    same(summary, { ok: true, claimed: 1, sent: 1, failed: 0, gone: 0, ignored: 0, rounds: 1, more: false }, 'موعد الإعادة يرسل الفاشل وحده');
    same(pushes.map((p) => p.endpoint), [E.accountant], 'إلى المحاسب');
    const row = (await rowsOf(E.accountant)).at(-1);
    same([row.status, row.result_code, row.error, row.attempts], ['sent', 201, null, 2], 'sent بالمحاولة الثانية');
    same(pushes[0].payload, payloadOf(evening.accountant), 'بالنصّ نفسه الذي بُني أوّل مرّة');
  }));

  // ── مفتاح وظيفة لا يطابق القاعدة، ثمّ الصحيح ─────────────────────────────────────────────────────────────────────
  await section('مفتاح لا يطابق', async () => {
    await atClock(clock(1, '20:05'), async () => {
      const { summary, full, pushes, rpcs } = await send(other, phones, () => [201, null]);
      same(summary, { ok: false, error: 'key_mismatch', claimed: 2, sent: 0, failed: 2, gone: 0, ignored: 0, rounds: 1, more: false },
        'المحجوز كلّه key_mismatch والتشغيل يقف بخطئه');
      same([pushes.length, rpcs], [0, ['push_claim', 'push_done']], 'بلا أيّ طلب إلى خدمة إشعارات');
      same([(await rowsOf(E.owner)).at(-1), (await rowsOf(E.accountant)).at(-1)].map((r) => [r.on_date, r.status, r.error, r.attempts]),
        [[day(1), 'failed', 'key_mismatch', 1], [day(1), 'failed', 'key_mismatch', 1]], 'والصفّان failed بسببه');
      same(screens.parsePushRun(full), { ok: false, claimed: 2, sent: 0, failed: 2, gone: 0, rounds: 1, ms: full.ms, error: 'key_mismatch' },
        'جواب الوظيفة بمحلّل الشاشة: ok خطأ ورمزه');
      const state = await screenStatus(U.owner, E.owner);
      same(state.last, { kind: 'evening', on: day(1), status: 'failed', at: Date.parse(clock(1, '20:05')), code: null, error: 'key_mismatch' },
        'وآخر إشعار المالك بمحلّل الشاشة');
      t.eq(screens.lastLine(state.last), 'آخر إشعار: خلاصة يوم 16/12/2026، تعذّر الإرسال: مفتاح الإشعارات في الخادم لا يطابق مفتاح المُرسِل.',
        'وسطر البطاقة يسمّي السبب');
    });
    await atClock(clock(1, '20:30'), async () => {
      const { summary, pushes } = await send(vapid, phones, () => [201, null]);
      same(summary, { ok: true, claimed: 2, sent: 2, failed: 0, gone: 0, ignored: 0, rounds: 1, more: false }, 'بالمفتاح الصحيح في موعد الإعادة: أُرسلا');
      same(pushes.map((p) => p.verdict), ['ok', 'ok'], 'بتوقيع صحيح');
    });
  });

  // ── بلا مفتاح ────────────────────────────────────────────────────────────────────────────────────────────────────
  await section('بلا مفتاح', () => atClock(clock(2, '20:05'), async () => {
    await db.admin('update private.push_config set public_key = null, updated_at = null where id');
    const { summary, pushes, rpcs } = await send(vapid, phones, () => [201, null]);
    same(summary, { ok: true, claimed: 0, sent: 0, failed: 0, gone: 0, ignored: 0, rounds: 1, more: false }, 'لا شيء يُحجز ولا خطأ');
    same([pushes.length, rpcs], [0, ['push_claim']], 'حجز واحد فقط');
  }));

  // ── الإيقاف كما تقرؤه البطاقة ───────────────────────────────────────────────────────────────────────────────────
  await section('الإيقاف', () => atClock(clock(2, '21:00'), async () => {
    const state = screens.parsePushStatus(await must(U.accountant, 'select public.push_unsubscribe($1) as v', [E.accountant]));
    same(state, {
      key: null,
      state: 'off',
      sameUser: false,
      since: null,
      last: { kind: 'evening', on: day(1), status: 'sent', at: Date.parse(clock(1, '20:30')), code: 201, error: null },
      testWait: 0,
    }, 'جواب الإيقاف بمحلّل الشاشة: off بلا مفتاح بالخادم، وآخر إشعار باقٍ');
    t.eq(screens.lastLine(state.last), 'آخر إشعار: خلاصة يوم 16/12/2026، وصل إلى خدمة الإشعارات.', 'وسطر البطاقة');
    t.eq((await subOf(E.accountant)).retired_reason, 'unsubscribed', 'والصفّ طُوي unsubscribed');
  }));

  // ── ما يخرج من المُرسِل، وما يبقى ─────────────────────────────────────────────────────────────────────────────────
  await section('السجلّ والباقي', async () => {
    const secrets = [E.owner, E.worker, E.accountant, P.owner.p256dh, P.owner.auth, vapid.private, other.private, 'مزرعة الإرسال', 'الهلاكات', SERVICE_KEY];
    t.same(secrets.filter((s) => logs.some((line) => line.includes(s))).map((s) => s.slice(0, 12)), [], `سجلّ المُرسِل عدٌّ ورموز بلا نقطة ولا مفتاح ولا نصّ (${logs.length} سطراً)`);
    t.ok(logs.some((line) => /^evening-push ok rounds=1 claimed=3 sent=1 failed=1 gone=1 ignored=0 more=false ms=\d+$/.test(line)), 'وسطر المساء بعدّه');
    same((await db.admin(`select e.status, count(*)::int as n from public.push_sends e where e.org_id = $1 group by 1 order by 1`, [A.org])).rows,
      [{ status: 'gone', n: 1 }, { status: 'sent', n: 5 }], 'كلّ صفّ منتهٍ: لا عمل مفتوح لملفّ بعده');
    t.eq((await db.admin('select public_key from private.push_config')).rows[0].public_key, null, 'والمفتاح فارغ كما بعد الهجرة');
  });
}
