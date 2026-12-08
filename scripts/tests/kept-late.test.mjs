// جوابٌ متأخّر لا يكتب فوق نسخةٍ أحدث (مراجعة «ن» N5): lib/repo الحقيقي على postgrest-js وخادم مزيّف (kept-kit)، والنسخ في fake-indexeddb.
// ل١ قراءتان للمفتاح نفسه متداخلتان: التسخين البطيء (بعد قراءة الحقول) أجابه الخادم أوّلاً ووصل آخراً، وقراءة الصفحة بعد حفظ الهلاكات بينهما؛ نسخة
//    الجهاز تبقى الأحدث (هلاكات 7) بوقت طلبها، فتُفتح الورقة بلا نت بها وبوقتها. ل٢ وقت النسخة وقت بدء طلبها لا وصول جوابه. ل٣ نسخةٌ وقتها لم
//    يأتِ بعد (ساعة الجهاز رجعت) لا تمنع الحفظ بعدها. ل٤ الحدّ يُطبَّق في المعاملة نفسها ولا يحذف النسخة الجديدة ولو كانت أقدم النسخ، ونسخةٌ تحلّ
//    محلّ أخرى لا تُعدّ مرّتين.
import 'fake-indexeddb/auto';
import { allCopies, fakeServer, keptBundle, keysOf, outcome, pause, ready, waitFor } from './kept-kit.mjs';

const bundle = () =>
  keptBundle([
    "export { keyOf, shownStore, warmHallSheets, enter, LIMITS } from './src/lib/repo/kept.ts';",
    "export { followSession } from './src/lib/keptOwner.ts';",
    "export { call } from './src/lib/repo/core.ts';",
  ]);

export default async function (t) {
  const saved = {};
  for (const key of ['navigator', 'location', 'requestIdleCallback']) saved[key] = Object.getOwnPropertyDescriptor(globalThis, key);
  const realNow = Date.now;
  let clock = 1_800_000_000_000;
  Date.now = () => clock;
  const nav = { onLine: true };
  Object.defineProperty(globalThis, 'navigator', { value: nav, configurable: true, writable: true });
  Object.defineProperty(globalThis, 'location', { value: { pathname: '/broiler' }, configurable: true, writable: true });
  Object.defineProperty(globalThis, 'requestIdleCallback', { value: (fn) => setImmediate(fn), configurable: true, writable: true });
  const server = (globalThis.__keptServer = fakeServer());
  // الورقة كما هي على الخادم الآن: هلاكات اليوم null حتى تُحفظ.
  let dead = null;
  server.rpc.hall_sheet = (b) => ({ flock: { id: b.p_flock }, days: [{ on: '2026-12-08', dead }], today: '2026-12-08' });
  // رابطٌ بطيء: جواب طلب hall_sheet التالي يحسبه الخادم الآن، ولا يصل الجهاز إلّا حين يُفلت.
  const late = [];
  let slowNext = false;
  const baseFetch = server.fetch.bind(server);
  server.fetch = async (url, init) => {
    if (slowNext && String(url).endsWith('/rpc/hall_sheet')) {
      slowNext = false;
      const answered = await baseFetch(url, init);
      await new Promise((resolve) => late.push(resolve));
      return answered;
    }
    return baseFetch(url, init);
  };
  try {
    const m = await bundle();
    m.followSession(ready('u-1', 'org-1'));
    const owner = 'u-1:org-1';
    const key = m.keyOf(owner, 'hall_sheet', { p_flock: 'fl-x' });
    const copyOf = async (k) => (await allCopies()).find((entry) => entry.key === k) ?? null;

    // ── ل١: التسخين المتأخّر لا يكتب فوق قراءة الصفحة الأحدث ──
    {
      // قُرئت الحقول: التسخين يقرأ ورقة fl-x (بلا نسخة بعد)؛ الخادم يجيب في الحال (dead: null) والتنزيل بطيء.
      slowNext = true;
      const warmAt = clock;
      const warming = m.warmHallSheets(['fl-x']);
      t.ok(await waitFor(() => late.length === 1), 'ل١ ضابط: أجاب الخادم التسخينَ وجوابه ما زال يُنزَّل');
      // في أثنائها يفتح الورقة وتُحفظ هلاكات اليوم (7)؛ صفحة الورقة تقرؤها من جديد بعد الرفع.
      clock += 30_000;
      dead = 7;
      globalThis.location.pathname = '/broiler/hall/h-x';
      const page = await outcome(m.call('hall_sheet', { p_flock: 'fl-x' }));
      t.eq(page.ok?.days?.[0]?.dead, 7, 'ل١ ضابط: قراءة الصفحة فيها الهلاكات المحفوظة');
      const pageAt = clock;
      t.ok(await waitFor(async () => (await copyOf(key))?.json?.days?.[0]?.dead === 7), 'ل١ ضابط: نسخة الجهاز فيها 7');
      // جواب التسخين يصل آخراً.
      clock += 30_000;
      late.shift()?.();
      await warming;
      await pause(30);
      const copy = await copyOf(key);
      t.same([copy?.json?.days?.[0]?.dead, copy?.at], [7, pageAt], `ل١: نسخة الجهاز تبقى الأحدث (هلاكات 7 بوقت قراءة الصفحة)؛ جواب التسخين (بدأ ${warmAt}) لا يكتب فوقها`);
      // لاحقاً في القاعة بلا اتصال: الورقة من الجهاز.
      nav.onLine = false;
      server.mode = 'fail';
      const offline = await outcome(m.call('hall_sheet', { p_flock: 'fl-x' }));
      const shown = m.shownStore.get().shown.find((entry) => entry.key === key);
      t.same(
        [offline.ok?.days?.[0]?.dead, shown?.at],
        [7, pageAt],
        `ل١: بلا اتصال تعرض الورقة آخر ما قرأه الجهاز من الخادم (هلاكات 7، قُرئت ${pageAt})؛ وطلع ${offline.ok?.days?.[0]?.dead} بوقت ${shown?.at}`,
      );
      nav.onLine = true;
      server.mode = 'ok';
      m.shownStore.set({ ...m.shownStore.get(), shown: [] });
    }

    // ── ل٢: وقت النسخة وقت بدء طلبها، لا وقت وصول جوابه ──
    {
      const key2 = m.keyOf(owner, 'hall_sheet', { p_flock: 'fl-y' });
      slowNext = true;
      const startedAt = clock;
      const reading = m.call('hall_sheet', { p_flock: 'fl-y' });
      t.ok(await waitFor(() => late.length === 1), 'ل٢ ضابط: الجواب يُنزَّل');
      clock += 90_000;
      late.shift()?.();
      await reading;
      t.ok(await waitFor(async () => (await copyOf(key2)) !== null), 'ل٢ ضابط: النسخة على الجهاز');
      t.eq((await copyOf(key2))?.at, startedAt, 'ل٢: وقت النسخة لحظة بدء الطلب (ما على الخادم حينها)، لا لحظة وصول الجواب بعد 90 ثانية');
    }

    // ── ل٣: نسخةٌ وقتها في المستقبل (رجعت ساعة الجهاز) لا تمنع الحفظ بعدها ──
    {
      const key3 = m.keyOf(owner, 'hall_sheet', { p_flock: 'fl-z' });
      dead = 1;
      clock += 2 * 60 * 60_000;
      const aheadAt = clock;
      await m.call('hall_sheet', { p_flock: 'fl-z' });
      t.ok(await waitFor(async () => (await copyOf(key3))?.at === aheadAt), 'ل٣ ضابط: نسخة بوقت ساعةٍ متقدّمة');
      clock -= 2 * 60 * 60_000;
      dead = 2;
      const backAt = clock;
      await m.call('hall_sheet', { p_flock: 'fl-z' });
      t.ok(
        await waitFor(async () => (await copyOf(key3))?.json?.days?.[0]?.dead === 2),
        `ل٣: ساعة الجهاز رجعت ساعتين: القراءة الجديدة تحلّ محلّ نسخةٍ وقتها لم يأتِ بعد (النسخة الآن ${JSON.stringify((await copyOf(key3))?.json?.days?.[0])} بوقت ${(await copyOf(key3))?.at})`,
      );
      t.eq((await copyOf(key3))?.at, backAt, 'ل٣: بوقت طلبها');
    }

    // ── ل٤: الحدّ في المعاملة نفسها لا يحذف النسخة الجديدة ولو كانت أقدم النسخ، والحالّة محلّ أخرى لا تُعدّ مرّتين ──
    {
      const other = 'u-2:org-1';
      m.followSession(ready('u-2', 'org-1'));
      const K = (flock) => m.keyOf(other, 'hall_sheet', { p_flock: flock });
      const limits = { ...m.LIMITS };
      m.LIMITS.copies = 2;
      try {
        // جوابٌ متأخّر لـc بدأ قبل a وb (أقدم نسخة حين يصل).
        slowNext = true;
        const reading = m.call('hall_sheet', { p_flock: 'c' });
        t.ok(await waitFor(() => late.length === 1), 'ل٤ ضابط: قراءة c في الطريق');
        clock += 1_000;
        await m.call('hall_sheet', { p_flock: 'a' });
        clock += 1_000;
        await m.call('hall_sheet', { p_flock: 'b' });
        t.ok(await waitFor(async () => (await keysOf()).filter((k) => k.startsWith(`${other}|`)).length === 2), 'ل٤ ضابط: نسختا a وb');
        clock += 1_000;
        late.shift()?.();
        await reading;
        await pause(30);
        t.same((await keysOf()).filter((k) => k.startsWith(`${other}|`)), [K('b'), K('c')].sort(), 'ل٤: فوق الحدّ يُحذف أقدم ما كان (a)، لا النسخة الجديدة c ولو بدأ طلبها قبله');
        // قراءة b من جديد تحلّ محلّ نسختها: نسختان فلا حذف.
        clock += 1_000;
        await m.call('hall_sheet', { p_flock: 'b' });
        await pause(30);
        t.same((await keysOf()).filter((k) => k.startsWith(`${other}|`)), [K('b'), K('c')].sort(), 'ل٤: نسخةٌ تحلّ محلّ نسختها لا تُعدّ مرّتين فلا يُحذف غيرها');
      } finally {
        m.LIMITS.copies = limits.copies;
      }
    }
  } finally {
    Date.now = realNow;
    delete globalThis.__keptServer;
    for (const [key, desc] of Object.entries(saved)) {
      if (desc) Object.defineProperty(globalThis, key, desc);
      else delete globalThis[key];
    }
  }
}
