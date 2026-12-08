// قراءة ورقة القاعة من جديد في الخلفية بعد رفع علف (الرافع ← flockDayTransport.reread) تسخينٌ (warmly) لا قراءة صفحة (مراجعة «ع» أ، M3). كانت تمرّ
// بـcall في وضع «shown» فتُنسب إلى الصفحة المفتوحة: إن تعذّر الخادم في تلك اللحظة تُسجَّل نسخة الورقة «معروضة» على صفحة لا تعرضها (شريط «تعذّر الوصول
// إلى الخادم: المعروض آخر ما قُرئ…» أو «بلا اتصال…» بوقت نسخة الورقة)، وإن نجحت تمحو شريط الورقة التي ما زالت تعرض نسختها.
// R1 الجولة والخادم متعذّر، R2 الحقول وبلا اتصال: لا شيء يُسجَّل. R3 الورقة تعرض نسختها ونجحت قراءة الخلفية: الشريط يبقى. R4 الضابط: قراءة الخلفية
// الناجحة تحفظ النسخة (عملها كلّه).
// lib/repo الحقيقي (core وkept وflocks) على postgrest-js الحقيقي وخادم مزيّف (kept-kit)، والنسخ في fake-indexeddb.
import 'fake-indexeddb/auto';
import { allCopies, fakeServer, keptBundle, ready, waitFor } from './kept-kit.mjs';

export default async function (t) {
  const saved = {};
  for (const name of ['navigator', 'location', 'requestIdleCallback']) saved[name] = Object.getOwnPropertyDescriptor(globalThis, name);
  const nav = { onLine: true };
  const loc = { pathname: '/broiler/hall/h-7' };
  Object.defineProperty(globalThis, 'navigator', { value: nav, configurable: true, writable: true });
  Object.defineProperty(globalThis, 'location', { value: loc, configurable: true, writable: true });
  Object.defineProperty(globalThis, 'requestIdleCallback', { value: (fn) => setImmediate(fn), configurable: true, writable: true });
  const server = (globalThis.__keptServer = fakeServer());
  try {
    const m = await keptBundle([
      "export { shownStore, keyOf, enter } from './src/lib/repo/kept.ts';",
      "export { followSession } from './src/lib/keptOwner.ts';",
      "export { flockDayTransport } from './src/lib/repo/flocks.ts';",
      "export { call } from './src/lib/repo/core.ts';",
    ]);
    m.followSession(ready('u-1', 'org-1'));
    const sheetKey = m.keyOf('u-1:org-1', 'hall_sheet', { p_flock: 'f-7' });
    const shown = () => m.shownStore.get().shown.map((entry) => [entry.path, entry.key === sheetKey ? 'hall_sheet f-7' : entry.key]);
    const copyOf = async () => (await allCopies()).find((copy) => copy.key === sheetKey) ?? null;

    // الورقة فُتحت قبلها والاتصال قائم: نسختها على الجهاز.
    m.enter('/broiler/hall/h-7');
    await m.call('hall_sheet', { p_flock: 'f-7' });
    t.ok(await waitFor(async () => (await copyOf()) !== null), 'ضابط: نسخة ورقة f-7 على الجهاز');

    // R1: الشخص في الجولة (قُرئت من الخادم: لا شيء من نسخة)، والرافع حفظ علفاً لـf-7 فيقرأ ورقتها في الخلفية، والإشارة تنقطع في تلك اللحظة (fetch يرمي
    // والمتصفّح يقول متّصل).
    loc.pathname = '/broiler/round';
    m.enter('/broiler/round');
    t.same(shown(), [], 'R1 ضابط: الجولة بلا شيء من نسخة قبل الرفع');
    server.modes.push('fail');
    await m.flockDayTransport.reread('f-7').catch(() => null);
    t.same(shown(), [], `R1 قراءة الورقة في الخلفية لا تُسجَّل على صفحة الجولة «معروضة من نسخة» (وإلّا شريطٌ كاذب بوقت نسخة الورقة)؛ المسجَّل الآن ${JSON.stringify(shown())}`);

    // R2: والمتصفّح بلا اتصال لحظة القراءة (انقطع بعد الرفع مباشرة): الشيء نفسه بشريط «بلا اتصال».
    loc.pathname = '/broiler';
    m.enter('/broiler');
    nav.onLine = false;
    await m.flockDayTransport.reread('f-7').catch(() => null);
    nav.onLine = true;
    t.same(shown(), [], `R2 وبلا اتصال كذلك؛ المسجَّل الآن ${JSON.stringify(shown())}`);

    // R3: الورقة نفسها مفتوحة وقراءتها بعد الرفع تعذّرت فعرضت نسختها (الشريط)، ثمّ نجحت قراءة الخلفية: الورقة ما زالت تعرض النسخة، فالشريط يبقى.
    loc.pathname = '/broiler/hall/h-7';
    m.enter('/broiler/hall/h-7');
    server.modes.push('fail');
    await m.call('hall_sheet', { p_flock: 'f-7' });
    t.same(shown(), [['/broiler/hall/h-7', 'hall_sheet f-7']], 'R3 ضابط: قراءة الصفحة تعذّرت فعرضت النسخة (الشريط)');
    // R4 (الضابط): الخادم صار يرسل الورقة بعد الصرف، وقراءة الخلفية تحفظها نسخةً.
    server.rpc.hall_sheet = (body) => ({ flock: { id: body.p_flock }, days: [], today: '2026-12-08', marker: 'بعد الصرف' });
    const answer = await m.flockDayTransport.reread('f-7');
    t.same(shown(), [['/broiler/hall/h-7', 'hall_sheet f-7']], `R3 قراءة الخلفية (جوابها لا يُعرض) لا تمحو شريط ورقة ما زالت تعرض نسختها؛ المسجَّل الآن ${JSON.stringify(shown())}`);
    t.same(
      [answer?.marker ?? null, await waitFor(async () => (await copyOf())?.json?.marker === 'بعد الصرف')],
      ['بعد الصرف', true],
      'R4 ضابط: قراءة الخلفية الناجحة ترجع جواب الخادم وتحفظه نسخةً على الجهاز (التسخين يحفظ)',
    );
  } finally {
    for (const [name, desc] of Object.entries(saved)) {
      if (desc) Object.defineProperty(globalThis, name, desc);
      else delete globalThis[name];
    }
    delete globalThis.__keptServer;
  }
}
