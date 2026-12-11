// «إشعار المساء» في الشاشات (0045، عقد docs/plans/0045/contract-0045.md «الشاشات» و«الفحوص»): react-dom/client الحقيقي على DOM صغير (dom.mjs)
// يرسم بطاقة «إشعار المساء على هذا الهاتف» (EveningPushCard) وزرّ الخروج (SignOutButton) ومستمع الفتح (useNotificationOpen)، بـrepo/push
// وlib/pwa/push الحقيقيّين على core بديل يحوّل كلّ نداء إلى خادمٍ مزيّف هنا بقواعد الهجرة (المفتاح وشكل النقطة والمفاتيح، والحيّ لي أو لغيري،
// والتجربة بانتظارها) وجملها، وعلى متصفّحٍ مزيّف (عامل التطبيق وPushManager وNotification وlocalStorage) يسجّل كلّ نداء في سجلّ واحد مع الخادم.
// S الحالات: لا دعم، والآيفون خارج الشاشة الرئيسية (والمضاف إليها يُكمل)، ولا عامل، والقراءة وفشلها وإعادتها، ولم يُهيَّأ الخادم، وممنوع (بـ«أوقفه»
//   حين يكون مفعَّلاً)، ومطفأ، ولحساب آخر (بـ«فعّله» و«أوقفه»، مراجعة 0045 UI-1)، ومفعَّل بيومه وآخر إشعار وانتظار التجربة؛ وجمل آخر إشعار.
// E «فعّله»: الإذن ثمّ الاشتراك بمفتاح الخادم ثمّ push_subscribe بالنقطة والمفتاحين بـbase64url بلا حشو (شكل الهجرة)، وعلامة الجهاز، والرفض والتجاهل،
//   والاشتراك القائم بمفتاح آخر، وفشل المتصفّح مرّتين، وكلّ رفض بجملته (ومضيف النقطة لـpush_bad_endpoint، وإلغاء اشتراك المتصفّح للنقطة والمفاتيح)،
//   والضغطة الثانية أثناء العمل.
// T «أرسل تجربة»: push_test ثمّ المُرسِل {tests:true} بمهلته ثمّ push_status، وحال التجربة وانتظار التالية؛ والرفض بجمله، والمُرسِل الذي لم يعمل؛
//   والرسالة من صفّ التجربة لا من جواب المُرسِل وحده (جوابٌ ضاع والتجربة وصلت، ومُرسِلٌ عمل والتجربة تنتظر، مراجعة 0045 UI-4).
// P «أوقفه»: push_unsubscribe ثمّ إلغاء اشتراك المتصفّح ومسح العلامة؛ وفشله يُبقي الاشتراك.
// O بلا اتّصال: الأزرار معطّلة والجملة؛ وعودة الاتّصال بعد قراءة فشلت تعيدها مرّة.
// D التجديد عند الفتح مرّة في اليوم: لا نداء بعلامة اليوم، ونداء واحد بعلامة أمس أو بلا علامة ثمّ لا شيء في اليوم نفسه، ولا تجديد بلا إذن، والموقوف
//   يُحيا بنقطة جديدة لصاحب العلامة في منشأته وحده، ولا يُؤخذ هاتفٌ لحساب آخر، والعودة إلى الصفحة تقرأ ولا تجدّد؛ واشتراك المتصفّح الغائب (إعادة ضبط
//   التطبيق تُلغي تسجيل العامل) يعود لصاحب العلامة في منشأته والإذن ممنوح وحده.
// K المفتاح تغيّر: يُعاد الاشتراك بالجديد ثمّ push_subscribe بالنقطة الجديدة؛ وتعذّره صامت.
// X الخروج: سطر «ويتوقّف إشعار المساء على هذا الجهاز.» حين يكون للجهاز اشتراك وحده، والإطلاق قبل signOut: الجهاز أوّلاً (تُغلق الإشعارات الظاهرة
//   ويُلغى اشتراك المتصفّح، مراجعة 0045 UI-2) ثمّ push_unsubscribe، وبلا اشتراك لا نداء ولا انتظار، وpush_unsubscribe المعلَّق لا يؤخّر الخروج
//   أكثر من مهلته (2.5 ثانية) ولا إلغاء المتصفّح المعلَّق أكثر من ثانية، والإطلاق كلّه حين لا يجيب (حزمته) لا يؤخّره أكثر من سقف الزرّ (3.5 ثانية)؛
//   وصفحة الدخول (جلسةٌ أنهاها الخادم بلا زرّ الخروج، مراجعة 0045 UI-1) تطلق الجهاز وحده بلا نداء وتمسح العلامة.
// N مستمع الفتح: poultry-open بمسار من الأصل يوجّه الموجّه، وما سواه (نوعٌ آخر، «//…»، «/» ثمّ tab ثمّ «/…»، عنوانٌ لأصل آخر، ونقاطٌ يصير مسارها
//   المقروء «//…») لا؛ والنافذة الوسخة
//   لا تُوجَّه وتقول لماذا؛ والمستمع يُزال مع القشرة.
import { build } from 'esbuild';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { descendants, fire, installDom, settle } from './dom.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const ERRORS = JSON.stringify(path.join(ROOT, 'src', 'lib', 'errors.ts'));
const STUBS = {
  session:
    'export const useSession = () => globalThis.__ep.session; export const sessionStore = { get: () => globalThis.__ep?.session ?? { status: "loading" }, subscribe: () => () => {} }; export const session = { signOut: () => globalThis.__ep.signOut() };',
  Toast: 'export const toast = (spec) => { globalThis.__ep.toasts.push(spec); }; export function Toaster() { return null; }',
};
const CORE = `import { RejectedError, ZeroRowsError } from ${ERRORS};
export const call = (fn, args) => globalThis.__ep.rpc(fn, args);
export const authed = async () => ({ userId: globalThis.__ep.session?.workspace?.userId ?? null, db: { functions: { invoke: (name, options) => globalThis.__ep.invoke(name, options) } } });
export const send = async () => { throw new Error('evening-push: no direct table access'); };
export const classifyPostgrest = (error) => new RejectedError(error.code ?? 'x', error.hint ?? null);
export const explained = async (error) => error;
export const updatedRows = () => { throw new ZeroRowsError(); };
export const unknownConstraint = () => '';`;
const plugins = [
  {
    name: 'ep-stubs',
    setup(b) {
      b.onResolve({ filter: /\/lib\/session$|\/Toast$/ }, (args) => ({ path: args.path.split('/').at(-1), namespace: 'ep-stub' }));
      b.onLoad({ filter: /.*/, namespace: 'ep-stub' }, (args) => ({ contents: STUBS[args.path], resolveDir: ROOT, loader: 'js' }));
      b.onResolve({ filter: /^\.\/core$/ }, (args) => (args.importer.replace(/\\/g, '/').includes('src/lib/repo/') ? { path: 'core', namespace: 'ep-core' } : undefined));
      b.onLoad({ filter: /.*/, namespace: 'ep-core' }, () => ({ contents: CORE, resolveDir: ROOT, loader: 'js' }));
    },
  },
];

async function bundle() {
  const entry = [
    "export { createElement as h } from 'react';",
    "export { createRoot } from 'react-dom/client';",
    "export { flushSync } from 'react-dom';",
    "export { MemoryRouter, useLocation } from 'react-router-dom';",
    "export { EveningPushCard, lastLine, lastState, waitText } from './src/pages/halls/EveningPushCard.tsx';",
    "export { SignOutButton } from './src/components/shell/SignOutButton.tsx';",
    "export { useReleasePushSignedOut } from './src/lib/pwa/signedOut.ts';",
    "export { OPEN_MESSAGE, openPath, useNotificationOpen } from './src/components/shell/notificationOpen.ts';",
    "export * as repo from './src/lib/repo/push.ts';",
    "export * as pwa from './src/lib/pwa/push.ts';",
    "export { onlineStore } from './src/lib/online.ts';",
    "export { dirtyStore } from './src/lib/pwa/dirty.ts';",
    "export { localDay } from './src/domain/dates.ts';",
    "export { NetworkError, RejectedError, UnknownOutcomeError } from './src/lib/errors.ts';",
  ].join('\n');
  const result = await build({
    stdin: { contents: entry, resolveDir: ROOT, loader: 'tsx' },
    bundle: true,
    write: false,
    format: 'esm',
    platform: 'node',
    target: 'node20',
    jsx: 'automatic',
    logLevel: 'silent',
    loader: { '.css': 'empty' },
    define: { 'import.meta.env.DEV': 'false', __APP_VERSION__: '"test"', 'process.env.NODE_ENV': '"production"' },
    plugins,
  });
  return import(`data:text/javascript;base64,${Buffer.from(result.outputFiles[0].text).toString('base64')}`);
}

/** زرّ الخروج وحده، وحزمة الإطلاق (lib/pwa/push) التي يستوردها كسولاً بديلٌ لا يجيب releasePushHere فيه أبداً. */
async function bundleHangingRelease() {
  const entry = ["export { createElement as h } from 'react';", "export { createRoot } from 'react-dom/client';", "export { flushSync } from 'react-dom';", "export { SignOutButton } from './src/components/shell/SignOutButton.tsx';"].join('\n');
  const hanging = {
    name: 'ep-hanging-release',
    setup(b) {
      b.onResolve({ filter: /\/lib\/pwa\/push$/ }, (args) => (args.importer.replace(/\\/g, '/').endsWith('src/components/shell/SignOutButton.tsx') ? { path: 'release', namespace: 'ep-release' } : undefined));
      b.onLoad({ filter: /.*/, namespace: 'ep-release' }, () => ({
        contents: 'export const hasPushHere = async () => true; export const releasePushHere = () => { globalThis.__ep.released = true; return new Promise(() => {}); };',
        loader: 'js',
      }));
    },
  };
  const result = await build({
    stdin: { contents: entry, resolveDir: ROOT, loader: 'tsx' },
    bundle: true,
    write: false,
    format: 'esm',
    platform: 'node',
    target: 'node20',
    jsx: 'automatic',
    logLevel: 'silent',
    loader: { '.css': 'empty' },
    define: { 'import.meta.env.DEV': 'false', __APP_VERSION__: '"test"', 'process.env.NODE_ENV': '"production"' },
    plugins: [hanging, ...plugins],
  });
  return import(`data:text/javascript;base64,${Buffer.from(result.outputFiles[0].text).toString('base64')}`);
}

// ─── المتصفّح والخادم المزيّفان ───────────────────────────────────────────────────────────────────────────────────────

const b64u = (bytes) => Buffer.from(bytes).toString('base64url');
/** مفتاح VAPID عامّ بشكل الهجرة: نقطة P-256 غير مضغوطة (65 بايتاً أوّلها 0x04) ← 87 حرفاً أوّلها B. */
const keyOf = (fill) => {
  const bytes = new Uint8Array(65).fill(fill);
  bytes[0] = 4;
  return b64u(bytes);
};
const KEY = keyOf(7);
const KEY2 = keyOf(9);
const P256DH = /^B[A-Za-z0-9_-]{86}$/;
const AUTH = /^[A-Za-z0-9_-]{22}$/;
const ENDPOINTS = /^https:\/\/(fcm\.googleapis\.com|updates\.push\.services\.mozilla\.com|web\.push\.apple\.com|[a-z0-9-]+\.notify\.windows\.com)\/[!-~]*$/;
const ANDROID = 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Mobile Safari/537.36';
const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1';
const SINCE = '2026-12-01T09:00:00Z';
const USER = 'u-1';
const ORG = 'org-1';
const ws = (userId = USER, orgId = ORG) => ({ status: 'ready', workspace: { userId, orgId, orgName: 'مشروع الدواجن', role: 'owner', displayName: 'علي' }, offline: false });

// جمل الخادم كما في الهجرة (supabase/migrations/0045_evening_push.sql)، والبطاقة تعرض التلميح كما هو.
const HINTS = {
  push_not_ready: 'لم يُهيَّأ إشعار المساء على الخادم بعد.',
  push_key_changed: 'تغيّر مفتاح الإشعارات على الخادم؛ أعد فتح الصفحة ليُعاد الاشتراك بالمفتاح الجديد.',
  push_bad_endpoint: 'عنوان الاشتراك ليس من خدمات الإشعارات المعروفة؛ جرّب متصفّحاً آخر.',
  push_bad_keys: 'مفاتيح الاشتراك ليست بالشكل المتوقَّع؛ أوقف الإشعار ثمّ فعّله من جديد.',
  push_busy: 'يُفعَّل هذا الهاتف الآن من نافذة أخرى؛ أعد المحاولة بعد لحظة.',
  push_not_on: 'إشعار المساء غير مفعَّل على هذا الهاتف؛ فعّله أوّلاً.',
  push_test_wait: 'أُرسلت تجربة قبل أقلّ من دقيقة؛ انتظر قليلاً ثمّ أعد المحاولة.',
  push_test_limit: 'بلغت عشر تجارب اليوم على حسابك؛ أعد المحاولة غداً.',
};

/** ذاكرة بدل localStorage. */
function memoryStorage() {
  const map = new Map();
  return {
    getItem: (key) => (map.has(key) ? map.get(key) : null),
    setItem: (key, value) => void map.set(key, String(value)),
    removeItem: (key) => void map.delete(key),
    clear: () => map.clear(),
    map,
  };
}

/**
 * متصفّح مزيّف: كلّ نداء يُسجَّل في trail (مشتركاً مع الخادم والخروج). subscribe كما في كروم: الاشتراك القائم بالمفتاح نفسه يُرجع، وبمفتاح آخر
 * InvalidStateError، وإلّا نقطة جديدة من fcm.
 */
function browser(trail, { permission = 'granted', answer = 'granted', subscribed = null, ua = ANDROID, standalone = false, worker = 'ready', push = true, lacks = null } = {}) {
  const env = { permission, answer, sub: null, n: 0, subscribeErrors: [], unsubscribeHang: false, listeners: new Set(), storage: memoryStorage(), shown: [] };
  class Sub {
    constructor(key) {
      env.n += 1;
      this.endpoint = `https://fcm.googleapis.com/fcm/send/device-${env.n}`;
      this.key = key;
      this.options = { userVisibleOnly: true, applicationServerKey: new Uint8Array(Buffer.from(key, 'base64url')).buffer };
      this.p = new Uint8Array(65).fill(env.n + 20);
      this.p[0] = 4;
      this.a = new Uint8Array(16).fill(env.n + 40);
    }
    getKey(name) {
      return name === 'p256dh' ? this.p.buffer : name === 'auth' ? this.a.buffer : null;
    }
    unsubscribe() {
      trail.push(['browser.unsubscribe', this.endpoint]);
      if (env.sub === this) env.sub = null;
      return env.unsubscribeHang ? new Promise(() => {}) : Promise.resolve(true);
    }
  }
  env.Sub = Sub;
  const registration = {
    active: { state: 'activated' },
    // الإشعارات الظاهرة في الشريط (tag لكلّ واحد)، وclose() يُسجَّل.
    getNotifications() {
      return Promise.resolve(env.shown.map((tag) => ({ tag, close: () => trail.push(['browser.close', tag]) })));
    },
    pushManager: {
      getSubscription() {
        return Promise.resolve(env.sub);
      },
      subscribe(options) {
        const key = b64u(new Uint8Array(options.applicationServerKey));
        trail.push(['browser.subscribe', key, options.userVisibleOnly]);
        const error = env.subscribeErrors.shift();
        if (error) return Promise.reject(error);
        if (env.sub) {
          if (env.sub.key === key) return Promise.resolve(env.sub);
          return Promise.reject(Object.assign(new Error('A subscription with a different applicationServerKey already exists'), { name: 'InvalidStateError' }));
        }
        env.sub = new Sub(key);
        return Promise.resolve(env.sub);
      },
    },
  };
  if (subscribed) env.sub = new Sub(subscribed);
  const notification = {
    get permission() {
      return env.permission;
    },
    requestPermission() {
      trail.push(['browser.requestPermission']);
      env.permission = env.answer;
      return Promise.resolve(env.answer);
    },
  };
  const serviceWorker = {
    getRegistration: () => Promise.resolve(worker === 'none' ? undefined : registration),
    get ready() {
      return worker === 'none' ? Promise.reject(new Error('no worker')) : Promise.resolve(registration);
    },
    addEventListener(type, fn) {
      if (type === 'message') env.listeners.add(fn);
    },
    removeEventListener(type, fn) {
      if (type === 'message') env.listeners.delete(fn);
    },
  };
  Object.defineProperty(globalThis, 'navigator', {
    value: { onLine: true, userAgent: ua, maxTouchPoints: ua === IPHONE ? 5 : 0, standalone, ...(lacks === 'serviceWorker' ? {} : { serviceWorker }) },
    configurable: true,
    writable: true,
  });
  const win = globalThis.window;
  win.localStorage = env.storage;
  // push: false بلا PushManager ولا Notification؛ وlacks يُسقط واحداً منهما (أو serviceWorker) وحده.
  if (push && lacks !== 'PushManager') win.PushManager = function PushManager() {};
  else delete win.PushManager;
  if (push && lacks !== 'Notification') {
    win.Notification = notification;
    globalThis.Notification = notification;
  } else {
    delete win.Notification;
    delete globalThis.Notification;
  }
  return env;
}

/** خادمٌ مزيّف بقواعد الهجرة: صفّ حيّ لكلّ نقطة (لي أو لغيري)، وآخر إرسال لكلّ نقطة، وانتظار التجربة. */
function server(m, trail, { key = KEY, me = USER, org = ORG } = {}) {
  // gates[fn]: الجواب يُحسب ساعة النداء (حال الخادم حينها) ويُسلَّم حين يُفتح الباب، كجوابٍ بطيء في الطريق.
  const s = { key, me, org, rows: new Map(), last: new Map(), wait: 0, refuse: {}, fail: {}, hang: new Set(), gates: {}, run: null, today: '2026-12-10' };
  const shape = (endpoint) => {
    const row = endpoint ? s.rows.get(endpoint) : undefined;
    const state = !row ? 'off' : row.user === s.me && row.org === s.org ? 'on' : 'taken';
    const sameUser = state === 'taken' && row.user === s.me;
    return { key: s.key, state, same_user: sameUser, since: state === 'on' ? row.since : null, last: (endpoint ? s.last.get(endpoint) : null) ?? null, test_wait: s.wait };
  };
  const refuse = (code) => new m.RejectedError(code, HINTS[code] ?? null);
  s.live = (endpoint, user = s.me, rowOrg = s.org) => s.rows.set(endpoint, { user, org: rowOrg, since: SINCE });
  s.rpc = (fn, args) => {
    trail.push([fn, { ...args }]);
    if (s.hang.has(fn)) return new Promise(() => {});
    const gate = s.gates[fn];
    delete s.gates[fn];
    const answer = Promise.resolve().then(() => {
      if (s.fail[fn]) throw s.fail[fn]();
      if (s.refuse[fn]) throw refuse(s.refuse[fn]);
      switch (fn) {
        case 'push_status':
          return shape(args.p_endpoint);
        case 'push_subscribe': {
          if (!s.key) throw refuse('push_not_ready');
          if (args.p_key !== s.key) throw refuse('push_key_changed');
          if (!ENDPOINTS.test(args.p_endpoint)) throw refuse('push_bad_endpoint');
          if (!P256DH.test(args.p_p256dh) || !AUTH.test(args.p_auth)) throw refuse('push_bad_keys');
          const before = s.rows.get(args.p_endpoint);
          s.rows.set(args.p_endpoint, { user: s.me, org: s.org, since: before && before.user === s.me ? before.since : SINCE });
          return shape(args.p_endpoint);
        }
        case 'push_unsubscribe':
          s.rows.delete(args.p_endpoint);
          return shape(args.p_endpoint);
        case 'push_test':
          if (shape(args.p_endpoint).state !== 'on') throw refuse('push_not_on');
          if (s.wait > 0) throw refuse('push_test_wait');
          s.wait = 60;
          s.last.set(args.p_endpoint, { kind: 'test', on: s.today, status: 'due', at: new Date().toISOString(), code: null, error: null });
          return { id: `test-${s.last.size}` };
        default:
          throw new Error(`unexpected rpc ${fn}`);
      }
    });
    if (!gate) return answer;
    // رفضٌ قبل أن يُفتح الباب لا يُعدّ رفضاً بلا معالج: يُسلَّم مع الباب.
    answer.catch(() => {});
    return gate.then(() => answer);
  };
  // المُرسِل: كلّ تجربة مستحقّة تُرسل (201)، أو ما تقرّره s.run.
  s.invoke = (name, options) => {
    trail.push(['invoke', name, JSON.parse(JSON.stringify(options.body)), options.timeout]);
    if (s.run) return s.run();
    for (const [endpoint, last] of s.last) if (last.kind === 'test' && last.status === 'due') s.last.set(endpoint, { ...last, status: 'sent', code: 201 });
    return Promise.resolve({ data: { ok: true, claimed: 1, sent: 1, failed: 0, gone: 0, rounds: 1, ms: 80 }, error: null });
  };
  return s;
}

// ─── DOM ────────────────────────────────────────────────────────────────────────────────────────────────────────────

const body = () => globalThis.document.body;
const all = () => descendants(body());
const byAction = (name) => all().filter((n) => n.getAttribute?.('data-action') === name);
const one = (name) => byAction(name)[0] ?? null;
const textOf = (name) => one(name)?.textContent ?? null;
const cardText = () => one('evening-push')?.textContent ?? null;
const disabled = (node) => (node ? node.hasAttribute('disabled') : null);
const click = async (node) => {
  if (!node) throw new Error('no node');
  fire(node, 'click', { button: 0 });
  await settle();
  await settle();
};
const names = (trail) => trail.map((entry) => entry[0]);
const calls = (trail, fn) => trail.filter(([name]) => name === fn).map(([, args]) => args);

export default async function (t) {
  const restoreDom = installDom();
  const saved = { navigator: Object.getOwnPropertyDescriptor(globalThis, 'navigator'), Notification: Object.getOwnPropertyDescriptor(globalThis, 'Notification') };
  // onlineStore يقرأ navigator.onLine عند تحميل الحزمة.
  Object.defineProperty(globalThis, 'navigator', { value: { onLine: true, userAgent: ANDROID }, configurable: true, writable: true });
  globalThis.document.visibilityState = 'visible';
  let root = null;
  let m = null;
  const unmount = async () => {
    if (!root) return;
    const mounted = root;
    root = null;
    m.flushSync(() => mounted.unmount());
    body().textContent = '';
    await settle();
  };
  try {
    m = await bundle();

    /** بيئة فحص: سجلّ واحد، ومتصفّح، وخادم، وجلسة. */
    const fresh = (options = {}, serverOptions = {}) => {
      const trail = [];
      const env = browser(trail, options);
      const s = server(m, trail, serverOptions);
      globalThis.__ep = {
        session: options.session ?? ws(),
        toasts: [],
        rpc: (fn, args) => s.rpc(fn, args),
        invoke: (name, opts) => s.invoke(name, opts),
        signOut: () => {
          trail.push(['signOut']);
          return Promise.resolve();
        },
      };
      m.onlineStore.set(true);
      m.dirtyStore.set(false);
      return { trail, env, s };
    };
    const toasts = () => globalThis.__ep.toasts.map((spec) => ({ tone: spec.tone, title: spec.title, detail: spec.detail ?? null }));
    const mark = (env) => {
      const raw = env.storage.getItem('poultry.push.mark');
      return raw ? JSON.parse(raw) : null;
    };
    const setMark = (env, day, user = USER, org = ORG) => env.storage.setItem('poultry.push.mark', JSON.stringify({ user, org, day }));
    const render = async (element) => {
      const container = globalThis.document.createElement('div');
      body().appendChild(container);
      root = m.createRoot(container);
      m.flushSync(() => root.render(element));
      await settle();
      await settle();
    };
    const mountCard = () => render(m.h(m.EveningPushCard));
    const step = async (label, fn) => {
      try {
        await fn();
      } catch (error) {
        t.ok(false, `${label}: رمى ${error?.stack ?? error}`);
      }
      await unmount();
    };
    const TODAY = m.localDay();

    // ─── S ───────────────────────────────────────────────────────────────────────────────────────────────────────────
    await step('S1', async () => {
      const { trail } = fresh({ push: false });
      await mountCard();
      t.eq(cardText(), 'إشعار المساء على هذا الهاتفهذا المتصفّح لا يستقبل الإشعارات.', 'S1 لا PushManager ولا Notification ← «لا يستقبل الإشعارات»');
      t.same([trail, byAction('push-enable').length], [[], 0], 'S1 بلا نداء ولا زرّ');
    });
    for (const lacks of ['PushManager', 'Notification', 'serviceWorker']) {
      await step(`S1 ${lacks}`, async () => {
        const { trail } = fresh({ lacks });
        await mountCard();
        t.same([textOf('push-text'), trail], ['هذا المتصفّح لا يستقبل الإشعارات.', []], `S1 بلا ${lacks} وحده ← «لا يستقبل الإشعارات» بلا نداء`);
      });
    }
    await step('S2', async () => {
      const { trail } = fresh({ ua: IPHONE, permission: 'default' });
      await mountCard();
      t.ok(/أضف التطبيق إلى الشاشة الرئيسية/u.test(textOf('push-text') ?? '') && /iOS 16\.4/u.test(textOf('push-text') ?? ''), 'S2 الآيفون خارج الشاشة الرئيسية ← خطوات الإضافة وiOS 16.4');
      t.same([trail, byAction('push-enable').length], [[], 0], 'S2 بلا نداء ولا زرّ');
    });
    await step('S2b', async () => {
      const { trail } = fresh({ ua: IPHONE, standalone: true, permission: 'default' });
      await mountCard();
      t.same([names(trail), byAction('push-enable').length], [['push_status'], 1], 'S2b الآيفون من الشاشة الرئيسية: يُقرأ الحال ويظهر «فعّله»');
    });
    await step('S3', async () => {
      const { trail } = fresh({ worker: 'none' });
      await mountCard();
      t.eq(textOf('push-text'), 'لم يجهز التطبيق على هذا الجهاز لاستقبال الإشعارات بعد. أعد فتح الصفحة بعد قليل.', 'S3 لا عامل ← «لم يجهز التطبيق»');
      t.same(trail, [], 'S3 بلا نداء');
    });
    await step('S4', async () => {
      const { s } = fresh();
      s.hang.add('push_status');
      await mountCard();
      t.eq(textOf('push-text'), 'جارٍ قراءة حال الإشعار على هذا الهاتف…', 'S4 القراءة جارية');
      t.eq(byAction('push-enable').length + byAction('push-test').length + byAction('push-stop').length, 0, 'S4 بلا أزرار أثناء القراءة');
    });
    await step('S5', async () => {
      const { trail, s } = fresh({ permission: 'default' });
      s.fail.push_status = () => new m.NetworkError();
      await mountCard();
      t.eq(textOf('push-text'), 'تعذّرت قراءة حال الإشعار: تعذّر الوصول إلى الخادم.', 'S5 فشل القراءة يُقال بوصفه');
      t.same([one('push-retry') !== null, disabled(one('push-retry'))], [true, false], 'S5 «أعد المحاولة» مفعَّل');
      delete s.fail.push_status;
      await click(one('push-retry'));
      t.same([names(trail), one('push-enable') !== null], [['push_status', 'push_status'], true], 'S5 «أعد المحاولة» يقرأ مرّة أخرى ثمّ «فعّله»');
    });
    await step('S6', async () => {
      const { s } = fresh();
      s.key = null;
      await mountCard();
      t.eq(textOf('push-text'), 'لم يُهيَّأ إشعار المساء على الخادم بعد.', 'S6 key null ← «لم يُهيَّأ»');
      t.eq(byAction('push-enable').length, 0, 'S6 بلا «فعّله»');
    });
    await step('S7', async () => {
      fresh({ permission: 'denied' });
      await mountCard();
      t.eq(textOf('push-text'), 'الإشعارات ممنوعة لهذا الموقع في هذا المتصفّح. اسمح بها من إعدادات الموقع ثمّ عد إلى هنا.', 'S7 ممنوع ← طريق السماح');
      t.same([byAction('push-enable').length, byAction('push-stop').length], [0, 0], 'S7 ممنوع بلا اشتراك: لا «فعّله» ولا «أوقفه»');
    });
    await step('S7b', async () => {
      const { env, s } = fresh({ permission: 'denied', subscribed: KEY });
      s.live(env.sub.endpoint);
      setMark(env, TODAY);
      await mountCard();
      t.same([byAction('push-stop').length, byAction('push-test').length], [1, 0], 'S7b ممنوع ومفعَّل: «أوقفه» وحده');
    });
    await step('S8', async () => {
      const { trail } = fresh({ permission: 'default' });
      await mountCard();
      t.same(calls(trail, 'push_status'), [{ p_endpoint: null }], 'S8 بلا اشتراك في المتصفّح: push_status بـnull');
      t.ok((textOf('push-text') ?? '').startsWith('يصلك كلّ مساء نحو الثامنة: خلاصة يوم القاعات'), 'S8 مطفأ: ما يصل ومتى');
      t.same([textOf('push-enable'), disabled(one('push-enable')), byAction('push-taken').length], ['فعّله على هذا الهاتف', false, 0], 'S8 «فعّله على هذا الهاتف» مفعَّل');
    });
    await step('S9', async () => {
      const { trail, env, s } = fresh({ subscribed: KEY });
      const endpoint = env.sub.endpoint;
      s.live(endpoint, 'u-other');
      await mountCard();
      t.eq(textOf('push-taken'), 'هذا الهاتف يستقبل الآن إشعار المساء لحسابٍ آخر. فعّله هنا ليصير لحسابك، أو أوقفه فلا يستقبله هذا الهاتف.', 'S9 لحساب آخر ← السطر');
      t.same([byAction('push-enable').length, byAction('push-stop').length, byAction('push-test').length], [1, 1, 0], 'S9 «فعّله» و«أوقفه» بلا «أرسل تجربة»');
      trail.length = 0;
      await click(one('push-enable'));
      t.same([names(trail), calls(trail, 'push_subscribe')[0]?.p_endpoint, s.rows.get(endpoint)?.user], [['push_subscribe'], endpoint, USER], 'S9 «فعّله» يأخذه بالاشتراك القائم نفسه (بلا اشتراك جديد)');
      t.same([byAction('push-taken').length, byAction('push-test').length], [0, 1], 'S9 ثمّ مفعَّل لي');
    });
    await step('S9a', async () => {
      // مراجعة 0045 UI-5: الهاتف حيّ لحسابي نفسه في منشأتي السابقة، فلا يُقال «لحسابٍ آخر».
      const { trail, env, s } = fresh({ subscribed: KEY });
      const endpoint = env.sub.endpoint;
      s.live(endpoint, USER, 'org-before');
      await mountCard();
      t.eq(textOf('push-taken'), 'هذا الهاتف يستقبل الآن إشعار المساء لحسابك في منشأةٍ أخرى. فعّله هنا ليصير لهذه المنشأة، أو أوقفه فلا يستقبله هذا الهاتف.', 'S9a لحسابي في منشأة أخرى ← السطر');
      t.same([byAction('push-enable').length, byAction('push-stop').length, byAction('push-test').length], [1, 1, 0], 'S9a «فعّله» و«أوقفه» بلا «أرسل تجربة»');
      trail.length = 0;
      await click(one('push-enable'));
      t.same([names(trail), s.rows.get(endpoint)?.org], [['push_subscribe'], ORG], 'S9a «فعّله» ينقله إلى هذه المنشأة');
      t.same([byAction('push-taken').length, byAction('push-test').length], [0, 1], 'S9a ثمّ مفعَّل هنا');
    });
    await step('S9b', async () => {
      // مراجعة 0045 UI-1c: حسابٌ انتهت جلسته والهاتف ما زال يستقبل خلاصته، فمن دخل بعده لا يملك إلّا «فعّله» (يأخذه لنفسه): «أوقفه» يوقفه للجميع.
      const { trail, env, s } = fresh({ subscribed: KEY });
      const endpoint = env.sub.endpoint;
      s.live(endpoint, 'u-other');
      setMark(env, '2026-12-09', 'u-other');
      await mountCard();
      trail.length = 0;
      await click(one('push-stop'));
      t.same(trail, [['push_unsubscribe', { p_endpoint: endpoint }], ['browser.unsubscribe', endpoint]], 'S9b «أوقفه» على هاتفٍ لحساب آخر: push_unsubscribe ثمّ إلغاء اشتراك المتصفّح');
      t.same([s.rows.has(endpoint), env.sub, mark(env)], [false, null, null], 'S9b لا صفّ حيّ ولا اشتراك ولا علامة');
      t.same([byAction('push-taken').length, byAction('push-stop').length, byAction('push-enable').length], [0, 0, 1], 'S9b والبطاقة مطفأة بـ«فعّله»');
      t.same(toasts(), [{ tone: 'success', title: 'أُوقف إشعار المساء على هذا الهاتف.', detail: null }], 'S9b ورسالة الإيقاف');
    });
    await step('S10', async () => {
      const { env, s } = fresh({ subscribed: KEY });
      s.live(env.sub.endpoint);
      s.last.set(env.sub.endpoint, { kind: 'evening', on: '2026-12-09', status: 'sent', at: '2026-12-09T17:00:03Z', code: 201, error: null });
      s.wait = 45;
      setMark(env, TODAY);
      await mountCard();
      t.eq(textOf('push-text'), 'مفعَّل على هذا الهاتف منذ 01/12/2026.', 'S10 مفعَّل منذ يومه');
      t.eq(textOf('push-last'), 'آخر إشعار: خلاصة يوم 09/12/2026، وصل إلى خدمة الإشعارات.', 'S10 آخر إشعار بحاله');
      t.eq(textOf('push-wait'), 'يمكن إرسال تجربة أخرى بعد 45 ثانيةً.', 'S10 انتظار التجربة التالية');
      t.same([textOf('push-test'), disabled(one('push-test')), textOf('push-stop'), disabled(one('push-stop'))], ['أرسل تجربة', true, 'أوقفه', false], 'S10 «أرسل تجربة» معطّل أثناء الانتظار و«أوقفه» مفعَّل');
    });
    await step('S11', async () => {
      const last = (over) => ({ kind: 'evening', on: '2026-12-09', status: 'sent', at: null, code: null, error: null, ...over });
      t.same(
        [
          m.lastState(last({ status: 'sent' })),
          m.lastState(last({ status: 'due' })),
          m.lastState(last({ status: 'claimed' })),
          m.lastState(last({ status: 'skipped', error: 'no_flocks' })),
          m.lastState(last({ status: 'skipped', error: 'weird' })),
          m.lastState(last({ status: 'failed', code: 403 })),
          m.lastState(last({ status: 'failed', error: 'timeout' })),
          m.lastState(last({ status: 'gone', code: 410 })),
          m.lastState(last({ status: 'failed' })),
          m.lastState(last({ status: 'failed', error: 'network' })),
          m.lastState(last({ status: 'failed', error: 'no_result' })),
          m.lastState(last({ status: 'failed', error: 'bad_keys' })),
          m.lastState(last({ status: 'failed', error: 'vapid_failed' })),
          m.lastState(last({ status: 'failed', code: 403, error: 'http_403: forbidden' })),
          m.lastState(last({ status: 'skipped', error: 'session_ended' })),
          m.lastState(last({ status: 'failed', error: 'digest_timeout' })),
          m.lastLine(last({ kind: 'test', on: null, at: null })),
          m.lastLine(last({ kind: 'evening', on: null })),
        ],
        [
          'وصل إلى خدمة الإشعارات',
          'في الطريق',
          'في الطريق',
          'لم يُرسل: لا طيور في القاعات ذلك اليوم',
          'لم يُرسل (weird)',
          'تعذّر الإرسال (الرمز 403)',
          'تعذّر الإرسال: لم تردّ خدمة الإشعارات في الوقت',
          'تعذّر الإرسال: انتهى الاشتراك عند خدمة الإشعارات',
          'تعذّر الإرسال',
          'تعذّر الإرسال: لم يصل الطلب إلى خدمة الإشعارات',
          'تعذّر الإرسال: حُجز ثلاث مرّات ولم تُعرف نتيجته',
          'تعذّر الإرسال: مفاتيح الاشتراك ليست بالشكل المتوقَّع',
          'تعذّر الإرسال (vapid_failed)',
          'تعذّر الإرسال (الرمز 403)',
          'لم يُرسل: انتهت جلسة الدخول التي فُعّل بها على هذا الهاتف',
          'تعذّر الإرسال: استغرق بناء الخلاصة أطول من المسموح',
          'آخر إشعار: تجربة، وصل إلى خدمة الإشعارات.',
          'آخر إشعار: خلاصة المساء، وصل إلى خدمة الإشعارات.',
        ],
        'S11 جمل آخر إشعار: وصل، وفي الطريق، ولم يُرسل بسببه، وتعذّر برمزه أو سببه، وانتهى الاشتراك',
      );
      t.same([m.waitText(1), m.waitText(2), m.waitText(5), m.waitText(60), m.waitText(100)], ['يمكن إرسال تجربة أخرى بعد ثانية واحدة.', 'يمكن إرسال تجربة أخرى بعد ثانيتين.', 'يمكن إرسال تجربة أخرى بعد 5 ثوانٍ.', 'يمكن إرسال تجربة أخرى بعد 60 ثانيةً.', 'يمكن إرسال تجربة أخرى بعد 100 ثانية.'], 'S11 الانتظار بصيغة المعدود');
    });
    await step('S12', async () => {
      t.same(
        [
          m.repo.parsePushStatus({ key: KEY, state: 'weird', since: 'x', last: { status: 'nope' }, test_wait: -3 }),
          m.repo.parsePushStatus({ key: '', state: 'taken', since: SINCE, last: null, test_wait: 12.2 }).testWait,
          m.repo.parsePushStatus({ key: KEY, state: 'taken', same_user: true }).sameUser,
          m.repo.parsePushStatus({ key: KEY, state: 'on', same_user: true }).sameUser,
          m.repo.parsePushStatus({ key: KEY, state: 'taken', same_user: 'yes' }).sameUser,
        ],
        [{ key: KEY, state: 'off', sameUser: false, since: null, last: null, testWait: 0 }, 13, true, false, false],
        'S12 الحال بلا افتراض: حالٌ غريب off، ولحظة وآخر غير صالحين null، والانتظار السالب 0 والكسر يُرفع، وsameUser لـtaken بـtrue وحده',
      );
      t.throws(() => m.repo.parsePushStatus([]), 'S12 مصفوفة بدل كائن ← خطأ شكل', /push_shape/);
    });

    // ─── E ───────────────────────────────────────────────────────────────────────────────────────────────────────────
    await step('E1', async () => {
      const { trail, env } = fresh({ permission: 'default' });
      await mountCard();
      trail.length = 0;
      await click(one('push-enable'));
      t.same(names(trail), ['browser.requestPermission', 'browser.subscribe', 'push_subscribe'], 'E1 الإذن ثمّ الاشتراك ثمّ push_subscribe، بلا قراءة بينها');
      t.same(trail[1].slice(1), [KEY, true], 'E1 الاشتراك بمفتاح الخادم وuserVisibleOnly');
      const [args] = calls(trail, 'push_subscribe');
      t.same([args.p_endpoint, args.p_key], [env.sub.endpoint, KEY], 'E1 push_subscribe بنقطة المتصفّح ومفتاح الخادم');
      t.ok(P256DH.test(args.p_p256dh) && AUTH.test(args.p_auth), 'E1 المفتاحان بـbase64url بلا حشو بشكل الهجرة');
      t.same([args.p_p256dh, args.p_auth], [b64u(env.sub.p), b64u(env.sub.a)], 'E1 المفتاحان هما مفتاحا الاشتراك');
      t.same(mark(env), { user: USER, org: ORG, day: TODAY }, 'E1 علامة الجهاز: هذا المستخدم في منشأته اليوم');
      t.eq(textOf('push-text'), 'مفعَّل على هذا الهاتف منذ 01/12/2026.', 'E1 البطاقة مفعَّلة');
      t.same(toasts(), [{ tone: 'success', title: 'فُعِّل إشعار المساء على هذا الهاتف.', detail: 'جرّبه الآن بـ«أرسل تجربة».' }], 'E1 رسالة النجاح');
    });
    await step('E2', async () => {
      const { trail } = fresh({ permission: 'default', answer: 'denied' });
      await mountCard();
      trail.length = 0;
      await click(one('push-enable'));
      t.same(names(trail), ['browser.requestPermission'], 'E2 الإذن رُفض: لا اشتراك ولا push_subscribe');
      t.ok((textOf('push-text') ?? '').startsWith('الإشعارات ممنوعة لهذا الموقع'), 'E2 والبطاقة «ممنوعة»');
    });
    await step('E3', async () => {
      const { trail } = fresh({ permission: 'default', answer: 'default' });
      await mountCard();
      trail.length = 0;
      await click(one('push-enable'));
      t.same(names(trail), ['browser.requestPermission'], 'E3 الإذن تُجوهل: لا اشتراك');
      t.same(toasts(), [{ tone: 'warning', title: 'لم يُسمح بالإشعارات، فلم يُفعَّل شيء.', detail: null }], 'E3 ويُقال');
      t.same([one('push-enable') !== null, disabled(one('push-enable'))], [true, false], 'E3 و«فعّله» يبقى');
    });
    await step('E4', async () => {
      const { trail, env } = fresh({ permission: 'granted', subscribed: KEY2 });
      const old = env.sub.endpoint;
      await mountCard();
      trail.length = 0;
      await click(one('push-enable'));
      t.same(names(trail), ['browser.unsubscribe', 'browser.subscribe', 'push_subscribe'], 'E4 اشتراك قائم بمفتاح آخر: يُلغى ثمّ يُشترك بمفتاح الخادم ثمّ push_subscribe');
      t.same([trail[0][1], trail[1][1], calls(trail, 'push_subscribe')[0].p_endpoint !== old], [old, KEY, true], 'E4 النقطة الجديدة بمفتاح الخادم');
      t.eq(byAction('push-test').length, 1, 'E4 مفعَّل');
    });
    await step('E5', async () => {
      const { trail, env } = fresh({ permission: 'granted' });
      env.subscribeErrors.push(Object.assign(new Error('push service error'), { name: 'AbortError' }), Object.assign(new Error('push service error'), { name: 'AbortError' }));
      await mountCard();
      trail.length = 0;
      await click(one('push-enable'));
      t.same(names(trail), ['browser.subscribe', 'browser.subscribe'], 'E5 فشل الاشتراك: محاولة ثانية ثمّ لا push_subscribe');
      t.same(toasts(), [{ tone: 'danger', title: 'تعذّر الاشتراك في خدمة الإشعارات على هذا المتصفّح.', detail: 'سبب المتصفّح: AbortError' }], 'E5 ويُقال بسبب المتصفّح');
      t.same([one('push-enable') !== null, disabled(one('push-enable'))], [true, false], 'E5 و«فعّله» يعود');
    });
    await step('E5b', async () => {
      const { trail, env } = fresh({ permission: 'granted' });
      env.subscribeErrors.push(Object.assign(new Error('push service error'), { name: 'AbortError' }));
      await mountCard();
      trail.length = 0;
      await click(one('push-enable'));
      t.same(names(trail), ['browser.subscribe', 'browser.subscribe', 'push_subscribe'], 'E5b فشلٌ عابر: المحاولة الثانية تنجح');
      t.eq(byAction('push-test').length, 1, 'E5b مفعَّل');
    });
    for (const code of ['push_key_changed', 'push_bad_endpoint', 'push_bad_keys', 'push_busy', 'push_not_ready']) {
      await step(`E6 ${code}`, async () => {
        const { trail, env, s } = fresh({ permission: 'granted' });
        s.refuse.push_subscribe = code;
        await mountCard();
        trail.length = 0;
        await click(one('push-enable'));
        const endpoint = calls(trail, 'push_subscribe')[0]?.p_endpoint;
        const dropped = code === 'push_bad_endpoint' || code === 'push_bad_keys';
        t.same(toasts(), [{ tone: 'warning', title: HINTS[code], detail: code === 'push_bad_endpoint' ? 'الخدمة: fcm.googleapis.com' : null }], `E6 ${code} ← جملة الخادم${code === 'push_bad_endpoint' ? ' ومضيف النقطة' : ''}`);
        t.same(
          names(trail),
          ['browser.subscribe', 'push_subscribe', ...(dropped ? ['browser.unsubscribe'] : []), 'push_status'],
          `E6 ${code} ← ${dropped ? 'اشتراك المتصفّح يُلغى ثمّ ' : ''}يُقرأ الحال`,
        );
        t.same([env.sub === null, mark(env), one('push-enable') !== null], [dropped, null, true], `E6 ${code} ← لا علامة، و«فعّله» يعود${dropped ? '، ولا اشتراك في المتصفّح' : ''}`);
        t.ok(!dropped || trail.find(([name]) => name === 'browser.unsubscribe')[1] === endpoint, `E6 ${code} ← الملغى هو النقطة المرفوضة`);
      });
    }
    await step('E7', async () => {
      const { s } = fresh({ permission: 'granted' });
      s.fail.push_subscribe = () => new m.NetworkError();
      await mountCard();
      await click(one('push-enable'));
      const [only] = toasts();
      t.same([toasts().length, only?.tone], [1, 'danger'], 'E7 فشل الاتّصال ← رسالة خطر بوصف الخطأ');
      t.ok(typeof only?.title === 'string' && only.title !== '', 'E7 بعنوان');
    });
    await step('E8', async () => {
      const { trail, s } = fresh({ permission: 'default' });
      s.hang.add('push_subscribe');
      await mountCard();
      trail.length = 0;
      await click(one('push-enable'));
      t.same([textOf('push-enable'), disabled(one('push-enable'))], ['جارٍ التفعيل…', true], 'E8 أثناء التفعيل: «جارٍ التفعيل…» معطّل');
      fire(one('push-enable'), 'click', { button: 0 });
      await settle();
      t.same(names(trail), ['browser.requestPermission', 'browser.subscribe', 'push_subscribe'], 'E8 الضغطة الثانية لا تبدأ شيئاً');
    });

    // ─── T ───────────────────────────────────────────────────────────────────────────────────────────────────────────
    const onCard = async (over = {}) => {
      const made = fresh({ subscribed: KEY, ...over });
      made.s.live(made.env.sub.endpoint);
      setMark(made.env, TODAY);
      await mountCard();
      made.trail.length = 0;
      return made;
    };
    await step('T1', async () => {
      const { trail, env } = await onCard();
      await click(one('push-test'));
      await settle();
      t.same(names(trail), ['push_test', 'invoke', 'push_status'], 'T1 push_test ثمّ المُرسِل ثمّ push_status');
      t.same([calls(trail, 'push_test')[0], trail[1].slice(1)], [{ p_endpoint: env.sub.endpoint }, ['evening-push', { tests: true }, 30_000]], 'T1 التجربة لهذه النقطة، والمُرسِل evening-push بـ{tests:true} ومهلة 30 ثانية');
      t.same(toasts(), [{ tone: 'success', title: 'وصلت التجربة إلى خدمة الإشعارات، ويظهر الإشعار على هذا الهاتف عادةً خلال ثوانٍ.', detail: null }], 'T1 رسالة الوصول');
      t.ok(/^آخر إشعار: تجربة .+، وصل إلى خدمة الإشعارات\.$/u.test(textOf('push-last') ?? ''), 'T1 آخر إشعار: التجربة وصلت');
      t.same([textOf('push-wait'), disabled(one('push-test'))], ['يمكن إرسال تجربة أخرى بعد 60 ثانيةً.', true], 'T1 والتالية بعد دقيقة');
    });
    for (const code of ['push_test_wait', 'push_test_limit']) {
      await step(`T2 ${code}`, async () => {
        const { trail, s } = await onCard();
        s.refuse.push_test = code;
        await click(one('push-test'));
        t.same(names(trail), ['push_test', 'push_status'], `T2 ${code} ← لا مُرسِل، ويُقرأ الحال`);
        t.same(toasts(), [{ tone: 'warning', title: HINTS[code], detail: null }], `T2 ${code} ← جملة الخادم`);
        t.eq(byAction('push-test').length, 1, `T2 ${code} ← يبقى مفعَّلاً`);
      });
    }
    await step('T3', async () => {
      const { trail, env, s } = await onCard();
      s.rows.delete(env.sub.endpoint);
      await click(one('push-test'));
      t.same([names(trail), toasts()[0]?.title], [['push_test', 'push_status'], HINTS.push_not_on], 'T3 موقوف في الخادم ← جملته ويُقرأ الحال');
      t.same([byAction('push-test').length, byAction('push-enable').length], [0, 1], 'T3 والبطاقة «فعّله»');
    });
    await step('T4', async () => {
      const { trail, s } = await onCard();
      s.run = () => Promise.resolve({ data: null, error: new Error('FunctionsFetchError') });
      await click(one('push-test'));
      t.same(names(trail), ['push_test', 'invoke', 'push_status'], 'T4 المُرسِل لم يصل: الحال يُقرأ بكلّ حال');
      t.same(toasts(), [{ tone: 'warning', title: 'لم يعمل مُرسِل الإشعارات الآن، فقد لا تصل التجربة. أعد المحاولة بعد دقيقة.', detail: null }], 'T4 ويُقال');
      t.ok(/في الطريق/u.test(textOf('push-last') ?? ''), 'T4 والتجربة «في الطريق»');
    });
    await step('T5', async () => {
      const { s } = await onCard();
      s.run = () =>
        Promise.resolve({ data: null, error: new Error('FunctionsHttpError'), response: { status: 500, json: () => Promise.resolve({ ok: false, error: 'not_configured' }) } });
      await click(one('push-test'));
      t.same(toasts(), [{ tone: 'warning', title: 'لم يعمل مُرسِل الإشعارات الآن، فقد لا تصل التجربة. أعد المحاولة بعد دقيقة.', detail: 'الرمز: not_configured' }], 'T5 المُرسِل أجاب بخطأ ← رمزه');
    });
    await step('T6', async () => {
      const { env, s } = await onCard();
      s.run = () => {
        s.last.set(env.sub.endpoint, { ...s.last.get(env.sub.endpoint), status: 'failed', code: 403, error: null });
        return Promise.resolve({ data: { ok: true, claimed: 1, sent: 0, failed: 1, gone: 0, rounds: 1, ms: 90 }, error: null });
      };
      await click(one('push-test'));
      t.same(toasts(), [{ tone: 'warning', title: 'تعذّر الإرسال (الرمز 403)', detail: null }], 'T6 التجربة فشلت ← حالها برمزه');
      t.ok(/تعذّر الإرسال \(الرمز 403\)\.$/u.test(textOf('push-last') ?? ''), 'T6 وآخر إشعار بحاله');
    });
    // مراجعة 0045 UI-4: جواب المُرسِل ضاع (مهلة 30 ثانية، أو انقطع) والتجربة وصلت: الرسالة من صفّ التجربة لا من الجواب.
    await step('T8', async () => {
      const { env, s } = await onCard();
      s.run = () => {
        s.last.set(env.sub.endpoint, { ...s.last.get(env.sub.endpoint), status: 'sent', code: 201 });
        return Promise.resolve({ data: null, error: new Error('FunctionsFetchError') });
      };
      await click(one('push-test'));
      t.same(toasts(), [{ tone: 'success', title: 'وصلت التجربة إلى خدمة الإشعارات، ويظهر الإشعار على هذا الهاتف عادةً خلال ثوانٍ.', detail: null }], 'T8 الجواب ضاع والتجربة وصلت ← رسالة الوصول لا «لم يعمل»');
    });
    await step('T9', async () => {
      const { s } = await onCard();
      s.run = () => Promise.resolve({ data: { ok: true, claimed: 0, sent: 0, failed: 0, gone: 0, rounds: 1, ms: 40 }, error: null });
      await click(one('push-test'));
      t.same(toasts(), [{ tone: 'info', title: 'لم تُعرف نتيجة التجربة بعد. إن لم يظهر الإشعار خلال دقيقة فأعد المحاولة.', detail: null }], 'T9 عمل المُرسِل والتجربة ما زالت تنتظر ← «لم تُعرف بعد» لا «لم يعمل»');
    });
    await step('T10', async () => {
      const { env, s } = await onCard();
      s.run = () => {
        s.last.set(env.sub.endpoint, { ...s.last.get(env.sub.endpoint), status: 'claimed' });
        return Promise.resolve({ data: null, error: new Error('FunctionsFetchError') });
      };
      await click(one('push-test'));
      t.same(toasts(), [{ tone: 'info', title: 'لم تُعرف نتيجة التجربة بعد. إن لم يظهر الإشعار خلال دقيقة فأعد المحاولة.', detail: null }], 'T10 الجواب ضاع والتجربة عند المُرسِل ← «لم تُعرف بعد»');
    });
    await step('T7', async () => {
      const { s } = await onCard();
      s.hang.add('push_test');
      await click(one('push-test'));
      t.same([textOf('push-test'), disabled(one('push-test')), disabled(one('push-stop'))], ['جارٍ الإرسال…', true, true], 'T7 أثناء التجربة: «جارٍ الإرسال…» والزرّان معطّلان');
    });

    // ─── P ───────────────────────────────────────────────────────────────────────────────────────────────────────────
    await step('P1', async () => {
      const { trail, env } = await onCard();
      const endpoint = env.sub.endpoint;
      await click(one('push-stop'));
      t.same(trail, [['push_unsubscribe', { p_endpoint: endpoint }], ['browser.unsubscribe', endpoint]], 'P1 push_unsubscribe ثمّ إلغاء اشتراك المتصفّح');
      t.same([env.sub, mark(env)], [null, null], 'P1 لا اشتراك ولا علامة');
      t.same([byAction('push-enable').length, toasts()], [1, [{ tone: 'success', title: 'أُوقف إشعار المساء على هذا الهاتف.', detail: null }]], 'P1 «فعّله» ورسالة الإيقاف');
    });
    await step('P2', async () => {
      const { trail, env, s } = await onCard();
      s.fail.push_unsubscribe = () => new m.NetworkError();
      await click(one('push-stop'));
      t.same(names(trail), ['push_unsubscribe'], 'P2 فشل الخادم: اشتراك المتصفّح باقٍ');
      t.same([env.sub !== null, mark(env)?.day, byAction('push-test').length, toasts()[0]?.tone], [true, TODAY, 1, 'danger'], 'P2 والعلامة والبطاقة كما هي ورسالة خطر');
    });

    // ─── O ───────────────────────────────────────────────────────────────────────────────────────────────────────────
    await step('O1', async () => {
      await onCard();
      m.flushSync(() => m.onlineStore.set(false));
      await settle();
      t.eq(textOf('push-offline'), 'يحتاج الاتّصال بالخادم.', 'O1 بلا اتّصال ← الجملة');
      t.same([disabled(one('push-test')), disabled(one('push-stop'))], [true, true], 'O1 «أرسل تجربة» و«أوقفه» معطّلان');
      m.flushSync(() => m.onlineStore.set(true));
      await settle();
      t.same([one('push-offline'), disabled(one('push-test')), disabled(one('push-stop'))], [null, false, false], 'O1 عاد الاتّصال: مفعَّلان');
    });
    await step('O2', async () => {
      fresh({ permission: 'default' });
      await mountCard();
      m.flushSync(() => m.onlineStore.set(false));
      await settle();
      t.same([disabled(one('push-enable')), textOf('push-offline')], [true, 'يحتاج الاتّصال بالخادم.'], 'O2 مطفأ بلا اتّصال: «فعّله» معطّل');
    });
    await step('O3', async () => {
      const { trail, s } = fresh({ permission: 'default' });
      m.onlineStore.set(false);
      s.fail.push_status = () => new m.NetworkError();
      await mountCard();
      t.same([disabled(one('push-retry')), textOf('push-offline')], [true, 'يحتاج الاتّصال بالخادم.'], 'O3 فشل القراءة بلا اتّصال: «أعد المحاولة» معطّل');
      delete s.fail.push_status;
      m.flushSync(() => m.onlineStore.set(true));
      await settle();
      await settle();
      t.same([names(trail), one('push-enable') !== null], [['push_status', 'push_status'], true], 'O3 عاد الاتّصال: قراءة واحدة أخرى');
      m.flushSync(() => m.onlineStore.set(false));
      m.flushSync(() => m.onlineStore.set(true));
      await settle();
      t.eq(calls(trail, 'push_status').length, 2, 'O3 وبعد قراءة ناجحة لا يُعاد بعودة الاتّصال');
    });

    // ─── D ───────────────────────────────────────────────────────────────────────────────────────────────────────────
    const renewCase = async (label, { markDay, markUser = USER, markOrg = ORG, state = 'on', permission = 'granted', sub = KEY, rowUser = USER }, expect) => {
      await step(label, async () => {
        const { trail, env, s } = fresh({ permission, subscribed: sub });
        const first = env.sub.endpoint;
        if (state !== 'off') s.live(first, rowUser);
        if (markDay !== undefined) setMark(env, markDay, markUser, markOrg);
        await mountCard();
        expect({ trail, env, s, first });
      });
    };
    await renewCase('D1', { markDay: TODAY }, ({ trail }) => t.same(names(trail), ['push_status'], 'D1 علامة اليوم: لا تجديد'));
    await step('D2', async () => {
      const { trail, env, s } = fresh({ subscribed: KEY });
      const endpoint = env.sub.endpoint;
      s.live(endpoint);
      setMark(env, '2026-12-09');
      await mountCard();
      t.same(names(trail), ['push_status', 'push_subscribe'], 'D2 علامة أمس: push_subscribe واحد');
      t.same(
        [calls(trail, 'push_subscribe')[0].p_endpoint, trail.some(([name]) => name.startsWith('browser.')), mark(env)],
        [endpoint, false, { user: USER, org: ORG, day: TODAY }],
        'D2 بالنقطة نفسها بلا اشتراك جديد، والعلامة صارت اليوم',
      );
      await unmount();
      trail.length = 0;
      await mountCard();
      t.same(names(trail), ['push_status'], 'D2 فتحٌ ثانٍ في اليوم نفسه: لا تجديد');
    });
    await renewCase('D3', {}, ({ trail, env }) => {
      t.same(names(trail), ['push_status', 'push_subscribe'], 'D3 مفعَّل بلا علامة: يُجدَّد مرّة');
      t.eq(mark(env)?.day, TODAY, 'D3 وتُكتب العلامة');
    });
    await renewCase('D4', { markDay: '2026-12-09', permission: 'default' }, ({ trail }) => t.same(names(trail), ['push_status'], 'D4 بلا إذن: لا تجديد'));
    await renewCase('D5', { markDay: '2026-12-09', state: 'off' }, ({ trail, env, first }) => {
      t.same(names(trail), ['push_status', 'browser.unsubscribe', 'browser.subscribe', 'push_subscribe'], 'D5 موقوف ولي العلامة: يُحيا بنقطة جديدة');
      t.same([trail[1][1], calls(trail, 'push_subscribe')[0].p_endpoint === env.sub.endpoint, env.sub.endpoint !== first], [first, true, true], 'D5 النقطة الجديدة');
      t.eq(byAction('push-test').length, 1, 'D5 والبطاقة مفعَّلة');
    });
    await renewCase('D6', { state: 'off' }, ({ trail }) => t.same(names(trail), ['push_status'], 'D6 موقوف بلا علامة (اشتراك غيري): لا إحياء'));
    await renewCase('D7', { markDay: '2026-12-09', markOrg: 'org-2', state: 'off' }, ({ trail }) => t.same(names(trail), ['push_status'], 'D7 موقوف وعلامتي لمنشأة أخرى: لا إحياء'));
    await renewCase('D8', { markDay: '2026-12-09', state: 'taken', rowUser: 'u-other' }, ({ trail }) => {
      t.same(names(trail), ['push_status'], 'D8 لحساب آخر ولي علامة: لا يُؤخذ إلّا بالضغط');
      t.eq(byAction('push-taken').length, 1, 'D8 والسطر');
    });
    // اشتراك المتصفّح غاب بغير يد صاحب العلامة (إعادة ضبط التطبيق تُلغي تسجيل العامل فيُلغى اشتراكه، أو أسقطته خدمة الإشعارات): يعود عند الفتح
    // لصاحب العلامة في منشأته والإذن ممنوح؛ و«أوقفه» والخروج يمسحان العلامة فلا يعود.
    const lostCase = async (label, { markDay = '2026-12-09', markUser = USER, markOrg = ORG, permission = 'granted' }, expect) => {
      await step(label, async () => {
        const { trail, env, s } = fresh({ permission });
        if (markDay !== null) setMark(env, markDay, markUser, markOrg);
        await mountCard();
        expect({ trail, env, s });
      });
    };
    await lostCase('D11', {}, ({ trail, env, s }) => {
      t.same(names(trail), ['push_status', 'browser.subscribe', 'push_subscribe'], 'D11 بلا اشتراك وعلامتي من أمس: اشتراكٌ جديد ثمّ push_subscribe');
      t.same([calls(trail, 'push_subscribe')[0]?.p_endpoint, s.rows.get(env.sub?.endpoint)?.user, mark(env)?.day], [env.sub?.endpoint, USER, TODAY], 'D11 بالنقطة الجديدة، والعلامة صارت اليوم');
      t.eq(byAction('push-test').length, 1, 'D11 والبطاقة مفعَّلة');
    });
    await lostCase('D12', { markDay: TODAY }, ({ trail }) => t.same(names(trail), ['push_status', 'browser.subscribe', 'push_subscribe'], 'D12 بلا اشتراك وعلامتي من اليوم: يعود كذلك'));
    await lostCase('D13', { markUser: 'u-other' }, ({ trail }) => t.same(names(trail), ['push_status'], 'D13 بلا اشتراك والعلامة لغيري: لا شيء'));
    await lostCase('D14', { markOrg: 'org-2' }, ({ trail }) => t.same(names(trail), ['push_status'], 'D14 بلا اشتراك وعلامتي لمنشأة أخرى: لا شيء'));
    await lostCase('D15', { permission: 'default' }, ({ trail }) => t.same(names(trail), ['push_status'], 'D15 بلا اشتراك وبلا إذن: لا شيء (الإذن من الضغطة وحدها)'));
    await lostCase('D16', { markDay: null }, ({ trail }) => t.same(names(trail), ['push_status'], 'D16 بلا اشتراك وبلا علامة: لا شيء'));
    await step('D9', async () => {
      const { trail, env, s } = fresh({ subscribed: KEY });
      s.live(env.sub.endpoint);
      setMark(env, TODAY);
      await mountCard();
      setMark(env, '2026-12-09');
      trail.length = 0;
      fire(globalThis.document, 'visibilitychange', { bubbles: false });
      await settle();
      t.same(names(trail), ['push_status'], 'D9 العودة إلى الصفحة: قراءة بلا تجديد');
    });
    await step('D10', async () => {
      // قراءة العودة إلى الصفحة بطيئة (جوابها «مطفأ» ساعة النداء)، و«فعّله» يكتمل قبلها: جوابها المتأخّر لا يكتب فوق الأحدث.
      const { trail, s } = fresh({ permission: 'granted' });
      await mountCard();
      let open = () => {};
      s.gates.push_status = new Promise((resolve) => {
        open = resolve;
      });
      fire(globalThis.document, 'visibilitychange', { bubbles: false });
      await settle();
      await click(one('push-enable'));
      t.same([names(trail).slice(1), byAction('push-test').length], [['push_status', 'browser.subscribe', 'push_subscribe'], 1], 'D10 فُعِّل والقراءة القديمة في الطريق');
      open();
      await settle();
      await settle();
      t.same([byAction('push-test').length, byAction('push-enable').length], [1, 0], 'D10 جواب القراءة القديمة («مطفأ») لا يكتب فوق التفعيل');
    });

    // ─── K ───────────────────────────────────────────────────────────────────────────────────────────────────────────
    await renewCase('K1', { markDay: TODAY, sub: KEY2 }, ({ trail, env, first }) => {
      t.same(names(trail), ['push_status', 'browser.unsubscribe', 'browser.subscribe', 'push_subscribe'], 'K1 مفتاح الاشتراك غير مفتاح الخادم: يُعاد الاشتراك ثمّ push_subscribe');
      t.same([trail[1][1], trail[2][1], calls(trail, 'push_subscribe')[0]], [first, KEY, { p_endpoint: env.sub.endpoint, p_p256dh: b64u(env.sub.p), p_auth: b64u(env.sub.a), p_key: KEY }], 'K1 بالمفتاح الجديد ونقطته');
      t.eq(byAction('push-test').length, 1, 'K1 مفعَّل');
    });
    await step('K2', async () => {
      const { trail, env, s } = fresh({ subscribed: KEY2 });
      s.live(env.sub.endpoint);
      setMark(env, TODAY);
      s.refuse.push_subscribe = 'push_busy';
      await mountCard();
      t.same(names(trail), ['push_status', 'browser.unsubscribe', 'browser.subscribe', 'push_subscribe', 'push_status'], 'K2 تعذّر التجديد: يُقرأ حال النقطة الجديدة');
      t.same([toasts(), byAction('push-enable').length], [[], 1], 'K2 بصمت، والبطاقة «فعّله»');
    });

    // ─── X ───────────────────────────────────────────────────────────────────────────────────────────────────────────
    const signOutDialog = async () => {
      await render(m.h(m.SignOutButton, { stamp: null }));
      await click(one('sign-out'));
      await settle();
    };
    await step('X1', async () => {
      const { trail, env, s } = fresh({ subscribed: KEY });
      const endpoint = env.sub.endpoint;
      s.live(endpoint);
      setMark(env, TODAY);
      env.shown = ['evening-2026-12-09', 'test'];
      await signOutDialog();
      t.eq(textOf('sign-out-push'), 'ويتوقّف إشعار المساء على هذا الجهاز.', 'X1 للجهاز اشتراك: سطر الإشعار في نافذة الخروج');
      await click(one('confirm-sign-out'));
      await settle();
      t.same(
        trail,
        [['browser.close', 'evening-2026-12-09'], ['browser.close', 'test'], ['browser.unsubscribe', endpoint], ['push_unsubscribe', { p_endpoint: endpoint }], ['signOut']],
        'X1 الجهاز أوّلاً (تُغلق الإشعارات الظاهرة ويُلغى اشتراك المتصفّح) ثمّ push_unsubscribe ثمّ الخروج',
      );
      t.same([mark(env), s.rows.has(endpoint)], [null, false], 'X1 لا علامة ولا صفّ حيّ');
    });
    await step('X2', async () => {
      const { trail } = fresh();
      await signOutDialog();
      t.eq(one('sign-out-push'), null, 'X2 بلا اشتراك: لا سطر');
      const started = performance.now();
      await click(one('confirm-sign-out'));
      await settle();
      t.same(trail, [['signOut']], 'X2 بلا اشتراك: الخروج بلا نداء');
      t.ok(performance.now() - started < 1_000, 'X2 وبلا انتظار');
    });
    await step('X3', async () => {
      const { trail, env, s } = fresh({ subscribed: KEY });
      const endpoint = env.sub.endpoint;
      s.live(endpoint);
      s.hang.add('push_unsubscribe');
      await signOutDialog();
      const started = performance.now();
      fire(one('confirm-sign-out'), 'click', { button: 0 });
      while (!trail.some(([name]) => name === 'signOut') && performance.now() - started < 6_000) await new Promise((resolve) => setTimeout(resolve, 20));
      const waited = performance.now() - started;
      t.ok(waited >= 2_400 && waited < 3_600, `X3 push_unsubscribe معلَّق: الخروج بعد مهلته (2.5 ثانية) لا أكثر من سقفه (طلع ${Math.round(waited)} م.ث)`);
      t.same(names(trail), ['browser.unsubscribe', 'push_unsubscribe', 'signOut'], 'X3 واشتراك المتصفّح أُلغي قبل انتظار الخادم');
      await settle();
    });
    await step('X4', async () => {
      const { trail } = fresh({ push: false });
      await signOutDialog();
      await click(one('confirm-sign-out'));
      await settle();
      t.same([trail, one('sign-out-push')], [[['signOut']], null], 'X4 متصفّح بلا إشعارات: الخروج وحده');
    });
    await step('X5', async () => {
      const { trail, env } = fresh({ subscribed: KEY });
      env.unsubscribeHang = true;
      await signOutDialog();
      const started = performance.now();
      fire(one('confirm-sign-out'), 'click', { button: 0 });
      while (!trail.some(([name]) => name === 'signOut') && performance.now() - started < 6_000) await new Promise((resolve) => setTimeout(resolve, 20));
      const waited = performance.now() - started;
      t.ok(waited < 1_600, `X5 إلغاء المتصفّح معلَّق: الخروج بعد ثانية لا أكثر (طلع ${Math.round(waited)} م.ث)`);
      await settle();
    });
    await step('X6', async () => {
      // حزمة الإطلاق نفسها لا تجيب (تحميلٌ معلَّق، أو مهلةٌ داخلها أُفسدت): الخروج بعد سقف الزرّ (3.5 ثانية) لا أكثر.
      const { trail } = fresh({ subscribed: KEY });
      const so = await bundleHangingRelease();
      const container = globalThis.document.createElement('div');
      body().appendChild(container);
      const own = so.createRoot(container);
      try {
        so.flushSync(() => own.render(so.h(so.SignOutButton, { stamp: null })));
        await settle();
        await click(one('sign-out'));
        t.eq(textOf('sign-out-push'), 'ويتوقّف إشعار المساء على هذا الجهاز.', 'X6 السطر من hasPushHere');
        const started = performance.now();
        fire(one('confirm-sign-out'), 'click', { button: 0 });
        while (!trail.some(([name]) => name === 'signOut') && performance.now() - started < 8_000) await new Promise((resolve) => setTimeout(resolve, 20));
        const waited = performance.now() - started;
        t.ok(globalThis.__ep.released === true && waited >= 3_400 && waited < 4_500, `X6 الإطلاق لا يجيب: الخروج بعد سقفه 3.5 ثانية لا أكثر (طلع ${Math.round(waited)} م.ث)`);
      } finally {
        so.flushSync(() => own.unmount());
        body().textContent = '';
        await settle();
      }
    });

    // مراجعة 0045 UI-1a: جلسةٌ أنهاها الخادم (تغيير كلمة السرّ، أو «الخروج من كلّ الأجهزة»، أو انتهت) تصل بالجهاز إلى صفحة الدخول بلا زرّ الخروج:
    // صفحة الدخول تطلق الجهاز محلّيّاً (لا جلسة لنداء الخادم، ونقطته الميّتة يطويها الخادم gone)، فلا يستقبل خلاصة من خرج.
    await step('X7', async () => {
      const { trail, env, s } = fresh({ subscribed: KEY, session: { status: 'signed_out', expired: true } });
      const endpoint = env.sub.endpoint;
      s.live(endpoint);
      setMark(env, TODAY);
      env.shown = ['evening-2026-12-09'];
      await render(m.h(() => {
        m.useReleasePushSignedOut();
        return null;
      }));
      await settle();
      t.same(trail, [['browser.close', 'evening-2026-12-09'], ['browser.unsubscribe', endpoint]], 'X7 صفحة الدخول: تُغلق الإشعارات الظاهرة ويُلغى اشتراك المتصفّح، بلا نداء للخادم');
      t.same([env.sub, mark(env)], [null, null], 'X7 لا اشتراك ولا علامة');
    });
    await step('X8', async () => {
      const { trail, env } = fresh({ session: { status: 'signed_out', expired: false } });
      setMark(env, TODAY, 'u-other');
      await render(m.h(() => {
        m.useReleasePushSignedOut();
        return null;
      }));
      await settle();
      t.same([trail, mark(env)], [[], null], 'X8 بلا اشتراك: لا نداء، والعلامة تُمسح (لا يعود الاشتراك لمن خرج)');
    });

    // ─── N ───────────────────────────────────────────────────────────────────────────────────────────────────────────
    t.same(
      [
        m.openPath({ type: 'poultry-open', url: '/halls/day?on=2026-12-10#top' }, 'https://app.example'),
        m.openPath({ type: 'other', url: '/halls/day' }, 'https://app.example'),
        m.openPath({ type: 'poultry-open', url: '//evil.example/x' }, 'https://app.example'),
        m.openPath({ type: 'poultry-open', url: '//app.example/halls/day' }, 'https://app.example'),
        m.openPath({ type: 'poultry-open', url: '/\\evil.example/x' }, 'https://app.example'),
        m.openPath({ type: 'poultry-open', url: '/\t/evil.example/x' }, 'https://app.example'),
        m.openPath({ type: 'poultry-open', url: 'https://evil.example/x' }, 'https://app.example'),
        m.openPath({ type: 'poultry-open', url: 7 }, 'https://app.example'),
        m.openPath(null, 'https://app.example'),
      ],
      ['/halls/day?on=2026-12-10#top', null, null, null, null, null, null, null, null],
      'N0 openPath: مسارٌ من الأصل وحده، و«//» و«/\\» و«/» ثمّ tab ثمّ «/» وعنوان آخر ونوعٌ آخر null',
    );
    // مراجعة 0045 UI-3: النقاط تُحلّ عند قراءة العنوان، فـ«/..//مضيف/…» مساره المقروء «//مضيف/…»؛ والموجّه يُعطى ما قُرئ، فيُفحص هو.
    t.same(
      ['/..//evil.example/x', '/.//evil.example/x', '/%2e%2e//evil.example/x', '/halls/..//evil.example/x', '/halls/../halls/day?on=2026-12-10'].map((url) =>
        m.openPath({ type: 'poultry-open', url }, 'https://app.example'),
      ),
      [null, null, null, null, '/halls/day?on=2026-12-10'],
      'N0 openPath: نقاطٌ يصير مسارها المقروء «//…» null، والتي تبقى في الأصل مسارها المقروء',
    );
    const Probe = () => {
      m.useNotificationOpen();
      const location = m.useLocation();
      return m.h('p', { 'data-action': 'where' }, `${location.pathname}${location.search}`);
    };
    const shell = () => render(m.h(m.MemoryRouter, { initialEntries: ['/'] }, m.h(Probe)));
    const deliver = async (env, data) => {
      m.flushSync(() => {
        for (const listener of env.listeners) listener({ data });
      });
      await settle();
    };
    await step('N1', async () => {
      const { env } = fresh();
      await shell();
      t.eq(env.listeners.size, 1, 'N1 مستمعٌ واحد على عامل الخدمة');
      await deliver(env, { type: 'other', url: '/halls/day' });
      await deliver(env, { type: 'poultry-open', url: '//evil.example/x' });
      await deliver(env, { type: 'poultry-open', url: '/\t/evil.example/x' });
      t.eq(textOf('where'), '/', 'N1 نوعٌ آخر و«//» و«/» ثمّ tab ثمّ «/»: لا توجيه');
      await deliver(env, { type: 'poultry-open', url: '/halls/day?on=2026-12-10' });
      t.eq(textOf('where'), '/halls/day?on=2026-12-10', 'N1 poultry-open ← الموجّه إلى المسار');
      await unmount();
      t.eq(env.listeners.size, 0, 'N1 والمستمع يُزال مع القشرة');
    });
    await step('N2', async () => {
      const { env } = fresh();
      await shell();
      m.dirtyStore.set(true);
      await deliver(env, { type: 'poultry-open', url: '/halls/day' });
      t.eq(textOf('where'), '/', 'N2 نافذة فيها ما لم يُحفظ: لا توجيه');
      t.same(toasts(), [{ tone: 'warning', title: 'في هذه النافذة ما لم يُحفظ، فلم يُفتح تقرير الإشعار. احفظ أو ألغِ، ثمّ افتح «تقرير القاعات اليومي» من «التقارير».', detail: null }], 'N2 ويُقال لماذا');
      m.dirtyStore.set(false);
    });
  } finally {
    await unmount();
    restoreDom();
    for (const [key, desc] of Object.entries(saved)) {
      if (desc) Object.defineProperty(globalThis, key, desc);
      else delete globalThis[key];
    }
    delete globalThis.__ep;
  }
}
