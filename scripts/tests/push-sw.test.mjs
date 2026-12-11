// عامل «إشعار المساء» (0045، عقد docs/plans/0045/contract-0045.md «الشاشات» و«الفحوص»): public/push-sw.js نفسه، نصّاً كلاسيكيّاً كما يحمّله
// sw.js المولَّد بـimportScripts، في سياق vm بـself مزيّف (مستمعون، registration.showNotification، clients.matchAll وopenWindow، location).
// P الحمولة: إشعارٌ من اليمين بالعربية بعنوانها ونصّها ووسمها ورابطها، والحدود؛ والتالفة (JSON غير صالح، أو لا بيانات، أو بلا عنوان، أو مصفوفة)
//   إشعارٌ عامّ لا لا شيء (userVisibleOnly).
// C الضغط: يُغلق الإشعار؛ ونافذة التطبيق (المركَّزة ثمّ الظاهرة ثمّ أيّها) تُركَّز وتُرسل إليها {type:'poultry-open', url} ولا تُفتح نافذة؛ وبلا نافذة
//   openWindow(url)؛ وتعذّر التركيز لا يمنع الرسالة.
// O الأصل: مسارٌ من الأصل نفسه وحده (بالاستعلام والقطعة)، وما سواه «/»: عنوانٌ لأصل آخر، و«//…» ولو للأصل نفسه، و«/\…»، و«/» ثمّ مسافة تحذفها
//   قراءة العنوان (tab) قبل «/…»، وjavascript:، وعنوانٌ مطلق للأصل نفسه، وغير النصّ؛ والنقاط («/..//…» و«/.//…» و«/%2e%2e//…» و«/halls/..//…»)
//   التي يصير مسارها بعد قراءته «//…» فيفتحه openWindow لأصلٍ آخر (مراجعة 0045 UI-3)، بالنافذة وبلا نافذة.
// G العامل لا يترك اسماً في النطاق العامّ (يصطدم بأسماء sw.js)، ويسجّل مستمعَين اثنين وحدهما.
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const SOURCE = readFileSync(path.join(ROOT, 'public', 'push-sw.js'), 'utf8');
const ORIGIN = 'https://app.example';
const GENERIC = { title: 'نظام الدواجن', body: 'وصل إشعار جديد. اضغط لفتح تقرير القاعات اليوميّ.', url: '/halls/day', tag: 'poultry' };

/** عاملٌ جديد في سياق vm، بنوافذ windows (كلّ نافذة تسجّل ما يصلها). */
function worker({ windows = [], openWindow = true } = {}) {
  const listeners = new Map();
  const log = [];
  const self = {
    location: { origin: ORIGIN, href: `${ORIGIN}/sw.js` },
    addEventListener(type, fn) {
      if (listeners.has(type)) log.push(['duplicate-listener', type]);
      listeners.set(type, fn);
    },
    registration: {
      showNotification(title, options) {
        log.push(['show', title, JSON.parse(JSON.stringify(options))]);
        return Promise.resolve();
      },
    },
    clients: {
      matchAll(query) {
        log.push(['matchAll', JSON.parse(JSON.stringify(query))]);
        return Promise.resolve(windows);
      },
      ...(openWindow
        ? {
            openWindow(url) {
              log.push(['openWindow', url]);
              return Promise.resolve(null);
            },
          }
        : {}),
    },
  };
  const context = vm.createContext({ self, URL, console });
  const before = new Set(Object.getOwnPropertyNames(context));
  vm.runInContext(SOURCE, context, { filename: 'push-sw.js' });
  const leaked = Object.getOwnPropertyNames(context).filter((name) => !before.has(name));
  const dispatch = async (type, event) => {
    const waits = [];
    listeners.get(type)?.({ ...event, waitUntil: (promise) => waits.push(promise) });
    await Promise.all(waits);
    return waits.length;
  };
  return { listeners, log, leaked, dispatch };
}

/** نافذة تطبيق مزيّفة تسجّل التركيز والرسائل. */
function appWindow(name, { focused = false, visibilityState = 'hidden', focusFails = false } = {}) {
  const seen = [];
  return {
    name,
    focused,
    visibilityState,
    seen,
    focus() {
      seen.push(['focus']);
      return focusFails ? Promise.reject(new Error('InvalidAccessError')) : Promise.resolve(this);
    },
    postMessage(message) {
      seen.push(['message', JSON.parse(JSON.stringify(message))]);
    },
  };
}

const pushEvent = (data) => ({ data });
const jsonData = (value) => ({ json: () => JSON.parse(JSON.stringify(value)) });
const brokenData = () => ({
  json: () => {
    throw new SyntaxError('Unexpected token');
  },
});

/** خيارات showNotification المتوقّعة. */
const options = ({ body, tag, url }) => ({ body, dir: 'rtl', lang: 'ar', icon: '/pwa-192x192.png', tag, renotify: true, data: { url } });

/** يضغط إشعاراً برابطه، ويرجع ما جرى على العامل والإشعار. */
async function clickWith(url, windows = []) {
  const w = worker({ windows });
  const closed = [];
  const waits = await w.dispatch('notificationclick', { notification: { data: { url }, close: () => closed.push(true) } });
  return { w, closed: closed.length, waits };
}

/** المسار الذي وصل نافذة واحدة بعد الضغط (رسالة poultry-open). */
async function openedAt(url) {
  const app = appWindow('app', { focused: true });
  await clickWith(url, [app]);
  const message = app.seen.find(([kind]) => kind === 'message');
  return message ? message[1].url : null;
}

export default async function (t) {
  // G
  {
    const w = worker();
    t.same(w.leaked, [], 'G1 العامل لا يترك اسماً في النطاق العامّ (داخل دالّة)');
    t.same([...w.listeners.keys()].sort(), ['notificationclick', 'push'], 'G2 مستمعان: push وnotificationclick');
    t.same(w.log, [], 'G3 لا مستمع مكرّر ولا نداء عند التحميل');
    t.ok(/['"]use strict['"]/.test(SOURCE), 'G4 النصّ صارم');
  }

  // P
  {
    const w = worker();
    const waits = await w.dispatch('push', pushEvent(jsonData({ v: 1, title: 'مشروع الدواجن · خلاصة يوم 10/12/2026', body: 'الهلاكات: 12 · الطيور الحيّة: 9,850', url: '/halls/day?on=2026-12-10', tag: 'evening-2026-12-10', on: '2026-12-10' })));
    t.eq(waits, 1, 'P1 الإشعار داخل waitUntil');
    t.same(
      w.log,
      [['show', 'مشروع الدواجن · خلاصة يوم 10/12/2026', options({ body: 'الهلاكات: 12 · الطيور الحيّة: 9,850', tag: 'evening-2026-12-10', url: '/halls/day?on=2026-12-10' })]],
      'P1 showNotification بعنوان الحمولة ونصّها ووسمها ورابطها، من اليمين بالعربية وأيقونة التطبيق',
    );
  }
  {
    const w = worker();
    await w.dispatch('push', pushEvent(brokenData()));
    t.same(w.log, [['show', GENERIC.title, options(GENERIC)]], 'P2 JSON تالف ← الإشعار العامّ لا لا شيء');
  }
  {
    const w = worker();
    await w.dispatch('push', pushEvent(null));
    t.same(w.log, [['show', GENERIC.title, options(GENERIC)]], 'P3 دفعة بلا بيانات ← الإشعار العامّ');
  }
  for (const [label, value] of [
    ['P4 مصفوفة', ['القاعات']],
    ['P5 بلا عنوان', { body: 'نصّ', url: '/halls/day' }],
    ['P6 عنوان فارغ', { title: '   ', body: 'نصّ' }],
    ['P7 عنوان غير نصّ', { title: 7, body: 'نصّ' }],
    ['P8 نصّ JSON لا كائن', 'القاعات'],
  ]) {
    const w = worker();
    await w.dispatch('push', pushEvent(jsonData(value)));
    t.same(w.log, [['show', GENERIC.title, options(GENERIC)]], `${label} ← الإشعار العامّ`);
  }
  {
    const w = worker();
    await w.dispatch('push', pushEvent(jsonData({ title: 'تجربة' })));
    t.same(w.log, [['show', 'تجربة', options({ body: '', tag: 'poultry', url: '/halls/day' })]], 'P9 بلا نصّ ولا وسم ولا رابط: نصّ فارغ والوسم العامّ والتقرير اليوميّ');
  }
  {
    const w = worker();
    await w.dispatch('push', pushEvent(jsonData({ title: 'ع'.repeat(250), body: 'ن'.repeat(2100), url: `/halls/day?x=${'1'.repeat(1100)}`, tag: 'و'.repeat(150) })));
    const [, title, shown] = w.log[0];
    t.same([title.length, shown.body.length, shown.data.url.length, shown.tag.length], [200, 2000, 1000, 100], 'P10 الحدود: العنوان 200 والنصّ 2000 والرابط 1000 والوسم 100');
  }

  // C
  {
    const hidden = appWindow('hidden');
    const visible = appWindow('visible', { visibilityState: 'visible' });
    const focused = appWindow('focused', { focused: true });
    const { w, closed, waits } = await clickWith('/halls/day?on=2026-12-10', [hidden, visible, focused]);
    t.eq(closed, 1, 'C1 الضغط يُغلق الإشعار');
    t.eq(waits, 1, 'C1 الفتح داخل waitUntil');
    t.same(w.log, [['matchAll', { type: 'window', includeUncontrolled: true }]], 'C1 نوافذ التطبيق كلّها (ولو لم يتحكّم بها العامل بعد)، ولا openWindow');
    t.same(focused.seen, [['focus'], ['message', { type: 'poultry-open', url: '/halls/day?on=2026-12-10' }]], 'C1 المركَّزة تُركَّز ثمّ تصلها poultry-open بالرابط');
    t.same([hidden.seen, visible.seen], [[], []], 'C1 النوافذ الأخرى لا يصلها شيء');
  }
  {
    const hidden = appWindow('hidden');
    const visible = appWindow('visible', { visibilityState: 'visible' });
    await clickWith('/halls/day', [hidden, visible]);
    t.same([hidden.seen.length, visible.seen.map(([kind]) => kind)], [0, ['focus', 'message']], 'C2 بلا مركَّزة: الظاهرة');
  }
  {
    const first = appWindow('first');
    const second = appWindow('second');
    await clickWith('/halls/day', [first, second]);
    t.same([first.seen.map(([kind]) => kind), second.seen.length], [['focus', 'message'], 0], 'C3 بلا مركَّزة ولا ظاهرة: الأولى');
  }
  {
    const stubborn = appWindow('stubborn', { focused: true, focusFails: true });
    await clickWith('/halls/day', [stubborn]);
    t.same(stubborn.seen, [['focus'], ['message', { type: 'poultry-open', url: '/halls/day' }]], 'C4 تعذّر التركيز لا يمنع الرسالة');
  }
  {
    const { w, closed } = await clickWith('/halls/day?on=2026-12-10', []);
    t.eq(closed, 1, 'C5 بلا نافذة: يُغلق الإشعار');
    t.same(w.log, [['matchAll', { type: 'window', includeUncontrolled: true }], ['openWindow', '/halls/day?on=2026-12-10']], 'C5 بلا نافذة: openWindow بالرابط');
  }
  {
    const w = worker();
    const closed = [];
    await w.dispatch('notificationclick', { notification: { data: null, close: () => closed.push(true) } });
    t.same([closed.length, w.log.at(-1)], [1, ['openWindow', '/']], 'C6 إشعارٌ بلا بيانات: «/»');
  }
  {
    const w = worker({ openWindow: false });
    const closed = [];
    await w.dispatch('notificationclick', { notification: { data: { url: '/halls/day' }, close: () => closed.push(true) } });
    t.same([closed.length, w.log.length], [1, 1], 'C7 متصفّح بلا openWindow: يُغلق الإشعار ولا يرمي');
  }

  // O
  const cases = [
    ['O1 مسار التقرير بيومه', '/halls/day?on=2026-12-10', '/halls/day?on=2026-12-10'],
    ['O2 القطعة تبقى', '/halls/day#top', '/halls/day#top'],
    ['O3 عنوانٌ لأصل آخر', 'https://evil.example/halls/day', '/'],
    ['O4 «//» لأصل آخر', '//evil.example/x', '/'],
    ['O5 «//» للأصل نفسه', '//app.example/halls/day', '/'],
    ['O6 «/\\»', '/\\evil.example/x', '/'],
    ['O7 «/» ثمّ tab ثمّ «/» (قراءة العنوان تحذف tab فيصير «//»)', '/\t/evil.example/x', '/'],
    ['O8 javascript:', 'javascript:alert(1)', '/'],
    ['O9 عنوانٌ مطلق للأصل نفسه', `${ORIGIN}/halls/day`, '/'],
    ['O10 مسار نسبيّ بلا «/»', 'halls/day', '/'],
    ['O11 فارغ', '', '/'],
  ];
  for (const [label, url, expected] of cases) t.eq(await openedAt(url), expected, label);
  for (const [label, url] of [
    ['O12 رقم', 7],
    ['O13 كائن', { pathname: '/halls/day' }],
  ]) {
    t.eq(await openedAt(url), '/', label);
  }
  {
    const { w } = await clickWith('https://evil.example/', []);
    t.same(w.log.at(-1), ['openWindow', '/'], 'O14 بلا نافذة: الأصل الغريب يفتح «/» لا عنوانه');
  }
  // UI-3: مسارٌ يبدأ بـ«/» ثمّ حرف، وقراءته عنواناً تحلّ النقاط فيصير «//مضيف/…»: يُفحص المسار المقروء نفسه لا النصّ قبل قراءته.
  const dots = [
    ['O15 «/..//»', '/..//evil.example/x'],
    ['O16 «/.//»', '/.//evil.example/x'],
    ['O17 «/%2e%2e//»', '/%2e%2e//evil.example/x'],
    ['O18 «/halls/..//»', '/halls/..//evil.example/x'],
  ];
  for (const [label, url] of dots) {
    t.eq(await openedAt(url), '/', `${label} بنافذة: «/» لا «//evil.example/x»`);
    const { w } = await clickWith(url, []);
    const opened = w.log.at(-1);
    t.same(opened, ['openWindow', '/'], `${label} بلا نافذة: openWindow(«/»)`);
    t.eq(new URL(opened[1], `${ORIGIN}/sw.js`).origin, ORIGIN, `${label} بلا نافذة: ما يفتحه المتصفّح من الأصل نفسه`);
  }
  t.eq(await openedAt('/halls/../halls/day?on=2026-12-10'), '/halls/day?on=2026-12-10', 'O19 نقاطٌ تبقى في الأصل: المسار المقروء');
}
