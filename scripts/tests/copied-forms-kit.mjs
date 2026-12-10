// عدّة فحص «يُقرأ قبل الحفظ» (copied-forms.test؛ قرار المالك 2026-12-09، HANDOFF-ن §8 البند 1 الخيار أ): الصفحات الحقيقية على react-dom (dom.mjs)،
// وlib/repo الحقيقي على postgrest-js وخادم مزيّف (kept-kit)، والنسخ في fake-indexeddb، وساعة الجهاز وnavigator.onLine بيد الفحص؛ والجلسة والإشعار
// والصوت بدائل. ومشغّل حالات كلّ موضع (scenarios)، وفتح الصفحة من نسخة الجهاز (openFromCopy) لحالات موضعٍ بعينه. مو ملف فحص (ما ينتهي بـ.test.mjs).
import 'fake-indexeddb/auto';
import { descendants, fire, installDom, settle } from './dom.mjs';
import { allCopies, fakeServer, keptBundle, pause, ready, ROOT, waitFor } from './kept-kit.mjs';

const STUBS = {
  session: 'export const useSession = () => globalThis.__cf.session; export const sessionStore = { get: () => globalThis.__cf?.session ?? { status: "loading" }, subscribe: () => () => {} };',
  Toast: 'export const toast = (spec) => { globalThis.__cf.toasts.push(spec); }; export function Toaster() { return null; }',
  sound: 'const quiet = () => {}; export const sound = new Proxy({}, { get: () => quiet }); export const soundStore = { get: () => false, set: quiet, subscribe: () => quiet };',
};
const stubs = {
  name: 'copied-forms-stubs',
  setup(b) {
    b.onResolve({ filter: /\/lib\/session$|\/Toast$|\/lib\/sound$/ }, (args) => ({ path: args.path.split('/').at(-1), namespace: 'cf-stub' }));
    b.onLoad({ filter: /.*/, namespace: 'cf-stub' }, (args) => ({ contents: STUBS[args.path], resolveDir: ROOT, loader: 'js' }));
  },
};

/** الصفحات (سطور تصدير) ومعها ما يحتاجه المشغّل؛ بعد installDom (react-dom يقرأ canUseDOM حين يُحمَّل: بلاه لا تصل أحداث input إلى onChange). */
const screens = (lines) =>
  keptBundle(
    [
      "export { createElement as h } from 'react';",
      "export { createRoot } from 'react-dom/client';",
      "export { flushSync } from 'react-dom';",
      "export { MemoryRouter, Routes, Route } from 'react-router-dom';",
      "export { followSession } from './src/lib/keptOwner.ts';",
      "export { onlineStore } from './src/lib/online.ts';",
      "export { shownStore } from './src/lib/repo/kept.ts';",
      "export { pageFromCopy } from './src/lib/copiedForm.tsx';",
      ...lines,
    ],
    { loader: 'tsx', plugins: [stubs] },
  );

export const WS = {
  userId: 'u-1', orgId: 'org-1', orgName: 'مزرعة', memberId: 'mm-1', displayName: 'علي', phone: null, role: 'owner', scopes: [], divisions: ['broiler', 'layer', 'feed_mill', 'medicine', 'general'],
  canSeeCost: true, canSeeAccounts: true, canSeeSales: true, invites: [], subscription: 'active', confirmedAt: 1,
};

export const D = '2026-12-08';
export const D1 = '2026-12-09';
export const D0 = '2026-12-07';
export const D2 = '2026-12-10';
export const fmt = (day) => `${day.slice(8, 10)}/${day.slice(5, 7)}/${day.slice(0, 4)}`;
/** يومٌ بعد يومٍ بأيّام (أو قبله بالسالب). */
export const shift = (day, n) => new Date(Date.UTC(Number(day.slice(0, 4)), Number(day.slice(5, 7)) - 1, Number(day.slice(8, 10)) + n)).toISOString().slice(0, 10);
export const weekBefore = (day) => shift(day, -7);
export const REREAD = 'قُرئ النموذج من الخادم الآن';
export const FAILED = 'تعذّرت قراءة النموذج من الخادم';
export const FUTURE = 'التاريخ بعد اليوم.';

const body = () => globalThis.document.body;
export const all = () => descendants(body());
export const byAction = (name) => all().filter((node) => node.getAttribute('data-action') === name);
export const first = (name) => byAction(name)[0] ?? null;
export const text = () => body().textContent;
/** خانة بعنوانها (Field: label for ← id) داخل عقدة. */
export const fieldByLabel = (scope, label) => {
  const nodes = descendants(scope ?? body());
  const tag = nodes.find((node) => node.localName === 'label' && node.textContent.startsWith(label));
  const target = tag?.getAttribute('for');
  return target ? (nodes.find((node) => (node.localName === 'input' || node.localName === 'select') && node.getAttribute('id') === target) ?? null) : null;
};
/** خطأ خانة (Field: عنوانها label for ← id، وخطؤها role=alert في الصندوق نفسه): نصّه، أو '' بلا خطأ، أو null بلا خانة. */
export const fieldError = (input) => {
  if (!input) return null;
  const id = input.getAttribute('id');
  const tag = all().find((node) => node.localName === 'label' && node.getAttribute('for') === id);
  const box = tag?.parentNode ?? null;
  if (!box) return null;
  const alert = box.childNodes.find((node) => node.localName === 'p' && node.getAttribute('role') === 'alert');
  return alert ? alert.textContent : '';
};
/** اختيار في قائمة (select). */
export const choose = async (select, value) => {
  if (!select) throw new Error('لا قائمة للاختيار');
  select.value = value;
  fire(select, 'change');
  await settle();
};
export const click = async (node) => {
  if (!node) throw new Error('لا عقدة للنقر');
  fire(node, 'click', { button: 0 });
  await settle();
};
export const typeIn = async (node, value) => {
  if (!node) throw new Error('لا خانة للكتابة');
  node.value = value;
  fire(node, 'input');
  await settle();
};
/** إرسال نموذج (زرّ submit بخاصيّة form لا يرسله DOM الفحص). */
export const submit = async (form) => {
  if (!form) throw new Error('لا نموذج للإرسال');
  fire(form, 'submit');
  await settle();
  await pause(20);
  await settle();
};
export { descendants, fire, settle, pause, waitFor };
/** الإشعار الذي يقوله copiedForm (أو سطر المنع في البيع)، أو ''. */
export const noteText = () => (first('copy-note')?.textContent ?? '') + (first('sale-blocked')?.textContent ?? '');

/** البيئة: DOM ثمّ الصفحات (lines)، والخادم ويومه، وساعة الجهاز، والاتصال، وتركيب الصفحة بمسارها. */
export async function environment(lines) {
  const restoreDom = installDom();
  const saved = {};
  for (const key of ['navigator', 'location', 'requestIdleCallback', 'sessionStorage', 'localStorage']) saved[key] = Object.getOwnPropertyDescriptor(globalThis, key);
  const RealDate = globalThis.Date;
  let clock = RealDate.UTC(2026, 11, 8, 5, 0, 0);
  class DeviceDate extends RealDate {
    constructor(...args) {
      if (args.length === 0) super(clock);
      else super(...args);
    }
    static now() {
      return clock;
    }
  }
  globalThis.Date = DeviceDate;
  const nav = { onLine: true };
  const storage = () => {
    const map = new Map();
    return { getItem: (k) => map.get(k) ?? null, setItem: (k, v) => map.set(k, String(v)), removeItem: (k) => map.delete(k), clear: () => map.clear(), key: (i) => [...map.keys()][i] ?? null, get length() { return map.size; } };
  };
  const define = (key, value) => Object.defineProperty(globalThis, key, { value, configurable: true, writable: true });
  define('navigator', nav);
  define('location', { pathname: '/' });
  define('requestIdleCallback', (fn) => setImmediate(fn));
  define('sessionStorage', storage());
  define('localStorage', storage());
  globalThis.__cf = { session: { status: 'ready', workspace: WS, offline: false }, toasts: [] };
  const server = (globalThis.__keptServer = fakeServer());
  // قراءات الجداول بعدد (count: 'exact'، كبحث المورّدين): PostgREST يقوله في content-range.
  const base = server.fetch.bind(server);
  server.fetch = async (url, init) => {
    const answer = await base(url, init);
    if (/\/rpc\//u.test(String(url)) || answer.status !== 200) return answer;
    const rows = await answer.json();
    const n = Array.isArray(rows) ? rows.length : 1;
    return new Response(JSON.stringify(rows), { status: 200, headers: { 'content-type': 'application/json', 'content-range': n > 0 ? `0-${n - 1}/${n}` : '*/0' } });
  };
  const m = await screens(lines);
  const env = {
    server,
    m,
    /** يوم الخادم (app_today) كما تقوله أجوبته. */
    today: D,
    /**
     * الجهاز صباح يومٍ (08:00 ببغداد) أو بعد آخر وقت بدقيقة (الساعة لا ترجع: نسخةٌ تُختم بوقت بدء طلبها لا يكتب فوقها جوابٌ أقدم، درس 2026-12-08)،
     * والخادم في يومه.
     */
    at(deviceDay, serverDay = deviceDay) {
      clock = Math.max(clock + 60_000, RealDate.UTC(Number(deviceDay.slice(0, 4)), Number(deviceDay.slice(5, 7)) - 1, Number(deviceDay.slice(8, 10)), 5, 0, 0));
      env.today = serverDay;
    },
    online(on) {
      nav.onLine = on;
      server.mode = on ? 'ok' : 'fail';
      server.modes = [];
      m.onlineStore.set(on);
    },
    mark: () => server.requests.length,
    /** أسماء الطلبات منذ العلامة. */
    names: (from) => server.requests.slice(from).map((request) => request.name),
    /** أجسام نداءات دالّة منذ العلامة. */
    sent: (name, from) => server.requests.slice(from).filter((request) => request.name === name).map((request) => request.body),
    root: null,
    async unmount() {
      if (env.root) m.flushSync(() => env.root.unmount());
      env.root = null;
      body().textContent = '';
      m.shownStore.set({ ...m.shownStore.get(), shown: [] });
      globalThis.sessionStorage.clear();
      globalThis.localStorage.clear();
      await settle();
    },
    /** يركّب العنصر بمساره وينتظر حتى يجهز (done). */
    async open(start, pattern, element, done) {
      await env.unmount();
      globalThis.location.pathname = start.split('?')[0];
      const container = globalThis.document.createElement('div');
      body().appendChild(container);
      env.root = m.createRoot(container);
      m.flushSync(() => env.root.render(m.h(m.MemoryRouter, { initialEntries: [start] }, m.h(m.Routes, null, m.h(m.Route, { path: pattern, element })))));
      await settle(60);
      const ok = await waitFor(async () => {
        await settle(5);
        return done();
      });
      await settle(30);
      await pause(10);
      await settle(20);
      return ok;
    },
    copies: async (name) => (await allCopies()).filter((copy) => copy.name === name),
    restore() {
      globalThis.Date = RealDate;
      delete globalThis.__keptServer;
      delete globalThis.__cf;
      for (const [key, desc] of Object.entries(saved)) {
        if (desc) Object.defineProperty(globalThis, key, desc);
        else delete globalThis[key];
      }
      restoreDom();
    },
  };
  m.followSession(ready('u-1', 'org-1'));
  return env;
}

/** CF_STEPS=أ,د: حالات بعينها (شفرة أقدم تتجمّد بطلب نتيجته مجهولة فتجرّ ما بعده). */
const STEPS = (process.env.CF_STEPS ?? '').split(',').filter(Boolean);

/**
 * أيّام موضع: النسخة (copy، قُرئت والخادم في يومها)، ثمّ الخادم في fresh وساعة الجهاز في device (افتراضاً يوم الخادم)، وتاريخ قبلها يُكتب (before).
 * وما يُشتقّ: after بعد يوم الخادم بيوم، وlow أقدم يوم تقبله النسخة (قبلها بسبعة أيّام)، وهو قبل أقدم يوم يقبله الخادم.
 */
export function daysOf(site) {
  const copy = site.days?.copy ?? D;
  const fresh = site.days?.fresh ?? D1;
  return { copy, fresh, device: site.days?.device ?? fresh, before: site.days?.before ?? D0, after: shift(fresh, 1), low: weekBefore(copy) };
}

/**
 * يفتح الموضع من نسخة الجهاز: يقرأ المصدر ونسخته على الجهاز بيوم النسخة، ثمّ يفتح الصفحة منها بلا اتصال والجهاز في يومه والخادم في server، ثمّ يعود
 * الاتصال والصفحة على النسخة. true حين عُرضت من النسخة (pageFromCopy).
 */
export async function openFromCopy(t, env, site, server, label) {
  const { copy, device } = daysOf(site);
  const open = () => env.open(site.path, site.pattern, site.element(env.m), site.ready);
  env.at(copy);
  env.online(true);
  t.ok(await open(), label('نسخة', `فُتحت من الخادم يوم ${copy} (${text().slice(0, 160)})`));
  t.ok(await waitFor(async () => (await env.copies(site.source)).some((one) => (one.json?.today ?? null) === copy)), label('نسخة', `نسخة المصدر بيوم ${copy} على الجهاز`));
  await pause(30);
  await env.unmount();
  env.at(device, server);
  env.online(false);
  const opened = await open();
  env.online(true);
  await settle(20);
  return opened && env.m.pageFromCopy();
}

/** طلبات المصدر قبل أوّل كتابة منذ العلامة. */
export const readsBeforeWrite = (env, site, from) => {
  const names = env.names(from);
  const at = names.indexOf(site.write);
  return (at < 0 ? names : names.slice(0, at)).filter((name) => name === site.source).length;
};

/**
 * حالات موضع (site): أ نسخة يوم النسخة والخادم بعدها، ب تاريخ مكتوب يبقى، ج تعذّر القراءة، د بلا نسخة، هـ نسخة اليوم نفسه؛ والتاريخ المكتوب والنموذج ينتظر
 * قراءته (الأمر 2026-12-10): و اليوم الحقيقيّ (يوم الخادم، بعد يوم النسخة) يُرسل في الضغطة الواحدة، ز يومٌ بعد يوم الخادم يُرفض بخطأ الخادم، ح يومٌ في
 * حدود النسخة قبل أقدم يوم يقبله الخادم يُرفض بخطئه؛ وفي ز وح الضغطة التالية لا ترسل أيضاً (الحدود بعد القراءة من الخادم).
 * site: { name, path, pattern, element(m), ready(), source, write, fill(env), typed(), press(env), day?() (الخانة المعروضة، وقد تكون async)، typeDay?(text)،
 * dayError?() (خطأ خانة اليوم المعروض)، sentDay?(body) (اليوم الذي تحمله الكتابة)، days? (daysOf)، future?(fresh) (جملة «بعد اليوم» إن اختلفت)،
 * lower (للموضع حدٌّ أدنى من اليوم: ح)، after (false: لا يُكتب يومٌ بعد يوم النسخة، كشرائح البيع: لا و ولا ز) }.
 */
export async function scenarios(t, env, site) {
  const label = (code, what) => `${site.name} ${code}: ${what}`;
  const { copy, fresh, before, after, low } = daysOf(site);
  const fromCopy = (server) => openFromCopy(t, env, site, server, label);
  const step = async (code, run) => {
    if (STEPS.length > 0 && !STEPS.includes(code)) return;
    try {
      await run();
    } catch (error) {
      t.ok(false, label(code, `رمى ${error?.stack ?? error}`));
    }
    await env.unmount();
  };
  const reads = (from) => readsBeforeWrite(env, site, from);
  /** الخانة المعروضة (قد تفتح ورقة لتقرأها، كتاريخ البيع في السلّة). */
  const day = async () => (site.day ? await site.day() : null);
  /** خطأ خانة اليوم كما يُعرض ('' بلا خطأ). */
  const dayError = async () => (site.dayError ? ((await site.dayError()) ?? '') : '');

  await step('أ', async () => {
    t.ok(await fromCopy(fresh), label('أ', 'الصفحة من نسخة الجهاز (pageFromCopy) والاتصال قائم'));
    await site.fill(env);
    let from = env.mark();
    await site.press(env);
    const said = noteText();
    t.same(
      [reads(from), env.sent(site.write, from).length, await day(), said.includes(REREAD), said.includes(fmt(fresh))],
      [1, 0, site.day ? fmt(fresh) : null, true, true],
      label('أ', `الضغطة الأولى: قراءة واحدة للمصدر من الخادم ولا كتابة، واليوم الجديد ${fmt(fresh)} في الخانة وفي الإشعار (${said})`),
    );
    from = env.mark();
    await site.press(env);
    const sent = env.sent(site.write, from);
    t.same(
      [reads(from), sent.length, site.sentDay ? site.sentDay(sent[0]) : null],
      [0, 1, site.sentDay ? fresh : null],
      label('أ', `الضغطة الثانية ترسل بلا قراءة أخرى، بيوم ${fresh} (${env.names(from).join(' ')})`),
    );
  });

  if (site.typeDay) {
    await step('ب', async () => {
      t.ok(await fromCopy(fresh), label('ب', 'الصفحة من نسخة الجهاز'));
      await site.fill(env);
      await site.typeDay(fmt(before));
      const from = env.mark();
      await site.press(env);
      const sent = env.sent(site.write, from);
      t.same(
        [reads(from), sent.length, site.sentDay ? site.sentDay(sent[0]) : null, noteText().includes(REREAD)],
        [1, 1, site.sentDay ? before : null, false],
        label('ب', `التاريخ المكتوب ${fmt(before)} يبقى بعد القراءة ويُرسل في الضغطة نفسها (${env.names(from).join(' ')})`),
      );
    });
  }

  await step('ج', async () => {
    t.ok(await fromCopy(fresh), label('ج', 'الصفحة من نسخة الجهاز'));
    await site.fill(env);
    const typed = site.typed();
    const shownDay = await day();
    const from = env.mark();
    env.server.modes = ['fail'];
    await site.press(env);
    const said = noteText();
    t.same(
      [reads(from), env.sent(site.write, from).length, said.includes(FAILED), site.typed(), await day()],
      [1, 0, true, typed, shownDay],
      label('ج', `تعذّرت القراءة: لا كتابة، والإشعار، وما كُتب باقٍ (${said})`),
    );
  });

  await step('د', async () => {
    env.at(D);
    env.online(true);
    t.ok(await env.open(site.path, site.pattern, site.element(env.m), site.ready), label('د', 'فُتحت من الخادم'));
    t.eq(env.m.pageFromCopy(), false, label('د', 'لا نسخة معروضة'));
    await site.fill(env);
    const from = env.mark();
    await site.press(env);
    const sent = env.sent(site.write, from);
    t.same(
      [reads(from), sent.length, site.sentDay ? site.sentDay(sent[0]) : null, noteText()],
      [0, 1, site.sentDay ? D : null, ''],
      label('د', `بلا نسخة: لا قراءة زائدة والكتابة كما كانت (${env.names(from).join(' ')})`),
    );
  });

  await step('هـ', async () => {
    t.ok(await fromCopy(copy), label('هـ', 'نسخة اليوم نفسه'));
    await site.fill(env);
    const from = env.mark();
    await site.press(env);
    const sent = env.sent(site.write, from);
    t.same(
      [reads(from), sent.length, site.sentDay ? site.sentDay(sent[0]) : null, noteText()],
      [1, 1, site.sentDay ? copy : null, ''],
      label('هـ', `اليوم لم يتغيّر: قراءة واحدة ثمّ الكتابة في الضغطة نفسها (${env.names(from).join(' ')})`),
    );
  });

  if (site.typeDay && site.after !== false) {
    await step('و', async () => {
      t.ok(await fromCopy(fresh), label('و', 'الصفحة من نسخة الجهاز'));
      await site.fill(env);
      await site.typeDay(fmt(fresh));
      const shown = await dayError();
      const from = env.mark();
      await site.press(env);
      const sent = env.sent(site.write, from);
      t.same(
        [shown, reads(from), sent.length, site.sentDay ? site.sentDay(sent[0]) : null, noteText().includes(REREAD)],
        ['', 1, 1, site.sentDay ? fresh : null, false],
        label('و', `اليوم الحقيقيّ ${fmt(fresh)} بعد يوم النسخة ${fmt(copy)}: لا خطأ قبل الضغط (${shown})، وضغطة واحدة تقرأ ثمّ ترسله (${env.names(from).join(' ')})`),
      );
    });

    await step('ز', async () => {
      t.ok(await fromCopy(fresh), label('ز', 'الصفحة من نسخة الجهاز'));
      await site.fill(env);
      await site.typeDay(fmt(after));
      const shown = await dayError();
      const from = env.mark();
      await site.press(env);
      const refused = await dayError();
      const expected = site.future ? site.future(fresh) : FUTURE;
      t.same(
        [shown, reads(from), env.sent(site.write, from).length, refused.includes(expected)],
        ['', 1, 0, true],
        label('ز', `${fmt(after)} بعد يوم الخادم ${fmt(fresh)}: لا خطأ قبل الضغط (${shown})، والضغطة تقرأ ولا ترسل، والخانة بخطئها من يوم الخادم (${refused})`),
      );
      const again = env.mark();
      await site.press(env);
      t.same([env.sent(site.write, again).length, (await dayError()).includes(expected)], [0, true], label('ز', 'والضغطة التالية لا ترسل أيضاً والخطأ باقٍ: الحدود بعد القراءة من الخادم'));
    });
  }

  if (site.typeDay && site.lower) {
    await step('ح', async () => {
      t.ok(await fromCopy(fresh), label('ح', 'الصفحة من نسخة الجهاز'));
      await site.fill(env);
      await site.typeDay(fmt(low));
      const shown = await dayError();
      const from = env.mark();
      await site.press(env);
      const refused = await dayError();
      t.same(
        [shown, reads(from), env.sent(site.write, from).length, refused.includes(fmt(weekBefore(fresh)))],
        ['', 1, 0, true],
        label('ح', `${fmt(low)} في حدود النسخة وقبل أقدم يوم عند الخادم ${fmt(weekBefore(fresh))}: الضغطة تقرأ ولا ترسل، والخانة بخطئها من يوم الخادم (${refused})`),
      );
      const again = env.mark();
      await site.press(env);
      t.same([env.sent(site.write, again).length, (await dayError()).includes(fmt(weekBefore(fresh)))], [0, true], label('ح', 'والضغطة التالية لا ترسل أيضاً والخطأ باقٍ: الحدود بعد القراءة من الخادم'));
    });
  }
}
