// نسخ القراءة على الجهاز (المرحلة ٣ «ن»): lib/repo الحقيقي (core وcall وsend وreadAll وkept) على postgrest-js الحقيقي وخادم مزيّف، وIndexedDB من
// fake-indexeddb. ك١ المفتاح بخانات مرتّبة؛ ك٢ بلا اتصال تُعرض النسخة فوراً بلا طلب، وبلا نسخة NoCopyError بوصفها؛ ك٣ الانقطاع أثناء القراءة يعرضها،
// وبلا نسخة الخطأ الأصليّ؛ ك٤ الرفض والهويّة لا يعرضان نسخة أبداً؛ ك٥ قراءة ناجحة تمحو ما عُرض من مفتاحها؛ ك٦ تبدّل الصاحب أو مسحه أثناء القراءة لا
// يحفظ؛ ك٧ المسح للمستخدم في كلّ منشآته وحده؛ ك٨ الحدّ (400 نسخة و25 مليون حرف) والأقدم أوّلاً؛ ك٩ NOT_KEPT لا يُحفظ؛ ك١٠ قراءات الجداول (send بـkeep)
// والجواب الذي فيه خطأ لا يُحفظ؛ ك١١ freshly لا يعرض نسخة؛ ك١٢ التسخين؛ ك١٣ بلا صاحب وبلا IndexedDB القراءة كما كانت.
import 'fake-indexeddb/auto';
import { allCopies, fakeServer, keptBundle, keysOf, outcome, pause, ready, waitFor } from './kept-kit.mjs';

/** الحزمة (kept-kit): كلّ نداء نسخة مستقلّة من الوحدات (قاعدة ونسخ وصاحب من جديد). */
const bundle = () =>
  keptBundle([
    "export { LIMITS, NoCopyError, purgeKept, shownStore, keyOf, stableStringify, warmHallSheets, WARM_AGE_MS, enter, isKept } from './src/lib/repo/kept.ts';",
    "export { followSession, keptStamp, freshly } from './src/lib/keptOwner.ts';",
    "export { loadSiteHallOrder } from './src/lib/repo/hallAdmin.ts';",
    "export { loadStockDoc, loadItem } from './src/lib/repo/inventory.ts';",
    "export { listBoxes } from './src/lib/repo/purchasing.ts';",
    "export { loadOverviewJson } from './src/lib/repo/flocks.ts';",
    "export { describeError, NetworkError, RejectedError, IdentityError, UnknownOutcomeError } from './src/lib/errors.ts';",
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
  Object.defineProperty(globalThis, 'location', { value: { pathname: '/halls/site/s-1' }, configurable: true, writable: true });
  Object.defineProperty(globalThis, 'requestIdleCallback', { value: (fn) => setImmediate(fn), configurable: true, writable: true });
  const server = (globalThis.__keptServer = fakeServer());
  try {
    const m = await bundle();
    const SHO = (owner, site = 's-1') => m.keyOf(owner, 'site_hall_order', { p_site: site });

    // ── ك١: المفتاح بخانات مرتّبة، وundefined يسقط كما في JSON.stringify ──
    t.eq(m.stableStringify({ b: 1, a: { d: [1, undefined], c: 'x' }, z: undefined }), '{"a":{"c":"x","d":[1,null]},"b":1}', 'ك١: الخانات مرتّبة في كلّ مستوى، وundefined يسقط من الكائن وnull في المصفوفة');
    t.eq(m.keyOf('u-1:org-1', 'site_hall_order', { p_site: 's-1', p_x: null }), m.keyOf('u-1:org-1', 'site_hall_order', { p_x: null, p_site: 's-1' }), 'ك١: المعاملات نفسها بترتيب آخر مفتاحٌ واحد');
    t.eq(m.keyOf('u-1:org-1', 'flock_cycles', null), 'u-1:org-1|flock_cycles|null', 'ك١: بلا معاملات null');
    t.ok(m.isKept('site_hall_order') && !m.isKept('flocks_overview') && !m.isKept('record_sale_v2'), 'ك١: isKept من KEPT_READERS وحدها');

    // ── ك١٣ (أ): بلا صاحب (لا جلسة جاهزة) القراءة من الخادم كما كانت، ولا تُحفظ ──
    {
      const before = server.calls('site_hall_order');
      const first = await outcome(m.loadSiteHallOrder('s-1'));
      t.ok(first.ok && server.calls('site_hall_order') === before + 1, 'ك١٣: بلا صاحب القراءة من الخادم');
      nav.onLine = false;
      server.mode = 'fail';
      const off = await outcome(m.loadSiteHallOrder('s-1'));
      nav.onLine = true;
      server.mode = 'ok';
      t.same([off.error, server.calls('site_hall_order')], ['NetworkError', before + 2], 'ك١٣: وبلا اتصال تخرج إلى الخادم وتفشل NetworkError كما كانت (لا NoCopyError)');
      t.same(await keysOf(), [], 'ك١٣: ولا نسخة بلا صاحب');
    }

    m.followSession(ready('u-1', 'org-1'));
    const owner = 'u-1:org-1';

    // ── ك٢: قراءة ناجحة تُحفظ، وبلا اتصال تُعرض فوراً بلا طلب، وتُسجَّل لصفحتها ──
    {
      const first = await outcome(m.loadSiteHallOrder('s-1'));
      t.ok(first.ok?.halls?.length === 1, 'ك٢: القراءة الأولى من الخادم');
      t.ok(await waitFor(async () => (await keysOf()).includes(SHO(owner))), 'ك٢: وحُفظت نسختها باسم الصاحب والاسم والمعاملات');
      const copy = (await allCopies()).find((entry) => entry.key === SHO(owner));
      t.same([copy?.owner, copy?.name, copy?.at, copy?.size, copy?.json?.site_id], [owner, 'site_hall_order', clock, (JSON.stringify(copy?.json) ?? '').length, 's-1'], 'ك٢: النسخة: الصاحب والاسم ووقت القراءة وطول النصّ والجواب الخام');
      t.same(m.shownStore.get().shown, [], 'ك٢: قراءة من الخادم لا تُسجَّل «معروضة من نسخة»');
      const atRead = clock;
      clock += 60_000;
      nav.onLine = false;
      server.mode = 'fail';
      const before = server.requests.length;
      const off = await outcome(m.loadSiteHallOrder('s-1'));
      t.same([off.ok?.siteId, off.ok?.halls?.[0]?.name, server.requests.length - before], ['s-1', 'قاعة 1', 0], 'ك٢: بلا اتصال النسخة فوراً وبلا أيّ طلب (لا انتظار الجلسة)');
      t.same(m.shownStore.get().shown.map((entry) => [entry.key, entry.at, entry.path, entry.cut]), [[SHO(owner), atRead, '/halls/site/s-1', false]], 'ك٢: وسُجّلت معروضةً بوقت قراءتها وصفحتها، والجهاز بلا اتصال (لا cut)');

      // بلا نسخة: NoCopyError (صنفٌ من NetworkError) بوصفه.
      const none = m.loadSiteHallOrder('s-9');
      const caught = await none.then(
        () => null,
        (error) => error,
      );
      t.ok(caught instanceof m.NoCopyError && caught instanceof m.NetworkError && server.requests.length === before, 'ك٢: بلا نسخة NoCopyError (من NetworkError) بلا طلب');
      t.eq(m.describeError(caught, 'read').detail, 'لم تُقرأ هذه الصفحة على هذا الجهاز قبل انقطاع الاتصال؛ افتحها مرّةً والاتصال قائم لتبقى نسختها عليه.', 'ك٢: ووصف القراءة جملة العقد');
      t.eq(m.describeError(new m.NetworkError(), 'read').detail, 'حاول مرّة أخرى عند عودة الاتصال.', 'ك٢: والانقطاع العاديّ بوصفه القديم');
      t.eq(m.describeError(caught, 'write').detail, 'لم يُحفظ شيء. حاول مرّة أخرى عند عودة الاتصال.', 'ك٢: والكتابة بوصفها كما كانت');
      nav.onLine = true;
      server.mode = 'ok';
    }

    // ── ك٥: قراءة ناجحة للمفتاح نفسه تمحو ما عُرض منه ──
    {
      t.eq(m.shownStore.get().shown.length, 1, 'ك٥: قبلها: نسخة معروضة');
      clock += 1_000;
      await m.loadSiteHallOrder('s-1');
      t.same(m.shownStore.get().shown, [], 'ك٥: بعد قراءة ناجحة من الخادم لا شيء معروض من نسخة');
      t.ok(await waitFor(async () => (await allCopies()).find((entry) => entry.key === SHO(owner))?.at === clock), 'ك٥: والنسخة صارت بوقت القراءة الجديدة');
    }

    // ── ك٣: الانقطاع أثناء القراءة (الاتصال قائم) يعرض النسخة، وبلا نسخة الخطأ الأصليّ ──
    {
      server.modes.push('fail');
      const failed = await outcome(m.loadSiteHallOrder('s-1'));
      t.same([failed.ok?.siteId, m.shownStore.get().shown.map((entry) => [entry.key, entry.cut])], ['s-1', [[SHO(owner), true]]], 'ك٣: fetch فشل والاتصال قائم (نتيجة مجهولة): النسخة تُعرض وتُسجَّل بـcut (الاتصال لم ينقطع)');
      server.modes.push('fail');
      const bare = await outcome(m.loadSiteHallOrder('s-2'));
      t.same(bare.error, 'UnknownOutcomeError', 'ك٣: وبلا نسخة الخطأ الأصليّ (لا NoCopyError: الاتصال قائم)');
      await m.loadSiteHallOrder('s-1');
    }

    // ── ك٤: الرفض والهويّة لا يعرضان نسخة أبداً ──
    {
      server.modes.push('reject');
      const rejected = await outcome(m.loadSiteHallOrder('s-1'));
      t.same([rejected.error, rejected.code], ['RejectedError', 'site_not_found'], 'ك٤: رفضٌ من الخادم يرجع رفضاً ولو كانت النسخة');
      server.modes.push('identity', 'identity');
      const identity = await outcome(m.loadSiteHallOrder('s-1'));
      t.eq(identity.error, 'IdentityError', 'ك٤: والهويّة (401 بعد التجديد) ترجع هويّة ولو كانت النسخة');
      t.same(m.shownStore.get().shown, [], 'ك٤: ولا شيء سُجّل معروضاً');
    }

    // ── ك٦: تبدّل الصاحب أو مسحه أثناء القراءة لا يحفظ النسخة ──
    {
      server.modes.push('hold');
      const pending = m.loadSiteHallOrder('s-3');
      await waitFor(() => server.holds.length === 1);
      m.followSession(ready('u-2', 'org-1'));
      server.holds.shift()?.();
      const read = await outcome(pending);
      await pause(30);
      t.ok(read.ok && !(await keysOf()).some((key) => key.endsWith('|site_hall_order|{"p_site":"s-3"}')), 'ك٦: بدأت لـu-1 وانتهت بعد دخول u-2: لا تُحفظ باسم أحد');
      m.followSession(ready('u-1', 'org-1'));

      server.modes.push('hold');
      const purged = m.loadSiteHallOrder('s-4');
      await waitFor(() => server.holds.length === 1);
      await m.purgeKept('u-1');
      server.holds.shift()?.();
      await outcome(purged);
      await pause(30);
      t.ok(!(await keysOf()).some((key) => key.startsWith('u-1:')), 'ك٦: مسحٌ أثناء القراءة: ما بدأ قبله لا يُكتب بعده، ولا نسخة لـu-1');
      t.eq(m.keptStamp(), null, 'ك٦: وبعد المسح لا ختم لصاحبه حتى يتبدّل');
      m.followSession({ status: 'signed_out', expired: false });
      m.followSession(ready('u-1', 'org-1'));
      t.ok(m.keptStamp()?.owner === owner, 'ك٦: ودخولٌ جديد يعيد الختم');

      // قراءةٌ بدأت لـu-1 وانقطعت بعد دخول u-2: نسخة u-1 لا تُعرض في صفحة u-2.
      await m.loadSiteHallOrder('s-1');
      t.ok(await waitFor(async () => (await keysOf()).includes(SHO(owner))), 'ك٦: ضابط: نسخة u-1 على الجهاز');
      server.modes.push('hold-fail');
      const switching = m.loadSiteHallOrder('s-1');
      await waitFor(() => server.holds.length === 1);
      m.followSession(ready('u-2', 'org-1'));
      server.holds.shift()?.();
      const leaked = await outcome(switching);
      t.same([leaked.error, m.shownStore.get().shown], ['UnknownOutcomeError', []], 'ك٦: انقطاعٌ بعد تبدّل الصاحب: الخطأ الأصليّ، لا نسخة الصاحب الأوّل');
      m.followSession(ready('u-1', 'org-1'));
    }

    // ── ك٧: المسح لمستخدم في كلّ منشآته، ونسخ غيره تبقى ──
    {
      await m.loadSiteHallOrder('s-1');
      m.followSession(ready('u-1', 'org-2'));
      await m.loadSiteHallOrder('s-1');
      m.followSession(ready('u-2', 'org-1'));
      await m.loadSiteHallOrder('s-1');
      m.followSession(ready('u-10', 'org-1'));
      await m.loadSiteHallOrder('s-1');
      t.ok(await waitFor(async () => (await keysOf()).length === 4), 'ك٧: أربع نسخ لأربعة أصحاب');
      await m.purgeKept('u-1');
      t.same(await keysOf(), [SHO('u-10:org-1'), SHO('u-2:org-1')], 'ك٧: مسح u-1 يمسح منشأتيه وحده (لا u-10 ولا u-2)');
      m.followSession({ status: 'signed_out', expired: false });
      m.followSession(ready('u-1', 'org-1'));
    }

    // ── ك٨: الحدّ لكلّ صاحب، والأقدم أوّلاً ──
    {
      t.same([m.LIMITS.copies, m.LIMITS.chars], [400, 25_000_000], 'ك٨: الحدّ 400 نسخة و25 مليون حرف لكلّ صاحب');
      const limits = { ...m.LIMITS };
      m.LIMITS.copies = 3;
      for (const site of ['a', 'b', 'c', 'd', 'e']) {
        clock += 1_000;
        await m.loadSiteHallOrder(site);
        await waitFor(async () => (await keysOf()).includes(SHO(owner, site)));
      }
      await pause(30);
      t.same((await keysOf()).filter((key) => key.startsWith(`${owner}|`)), [SHO(owner, 'c'), SHO(owner, 'd'), SHO(owner, 'e')], 'ك٨: فوق 3 نسخ يُحذف الأقدم (a ثمّ b)');
      t.ok((await keysOf()).includes(SHO('u-2:org-1')), 'ك٨: والحدّ لكلّ صاحب: نسخ غيره لا تُحذف');
      m.LIMITS.copies = limits.copies;
      const one = (await allCopies()).find((entry) => entry.key === SHO(owner, 'e'));
      m.LIMITS.chars = (one?.size ?? 0) * 2 + 1;
      clock += 1_000;
      await m.loadSiteHallOrder('f');
      await waitFor(async () => (await keysOf()).includes(SHO(owner, 'f')));
      await pause(30);
      t.same((await keysOf()).filter((key) => key.startsWith(`${owner}|`)), [SHO(owner, 'e'), SHO(owner, 'f')], 'ك٨: وفوق حدّ الحروف يُحذف الأقدم حتى يتّسع');
      m.LIMITS.chars = limits.chars;
    }

    // ── ك٩: NOT_KEPT لا يُحفظ ولا يُعرض ──
    {
      const read = await outcome(m.loadOverviewJson());
      await pause(30);
      t.ok(read.ok && !(await keysOf()).some((key) => key.includes('|flocks_overview|')), 'ك٩: flocks_overview (نسخته عند الحقول) لا تُحفظ هنا');
      nav.onLine = false;
      server.mode = 'fail';
      const off = await outcome(m.loadOverviewJson());
      nav.onLine = true;
      server.mode = 'ok';
      t.eq(off.error, 'NetworkError', 'ك٩: وبلا اتصال يخرج إلى الخادم كما كان (لا NoCopyError)');
    }

    // ── ك١٠: قراءات الجداول (send بـ{ name, args }) ──
    {
      const boxes = await outcome(m.listBoxes());
      t.same(boxes.ok, [{ id: 'b-1', name: 'الصندوق' }], 'ك١٠: الصناديق من الخادم');
      const boxKey = m.keyOf(owner, 'listBoxes', null);
      t.ok(await waitFor(async () => (await keysOf()).includes(boxKey)), 'ك١٠: وحُفظت باسم القراءة');
      const raw = (await allCopies()).find((entry) => entry.key === boxKey)?.json;
      t.ok(Array.isArray(raw) && raw.length === 1 && raw[0].status === 200 && raw[0].error === null, 'ك١٠: النسخة الأجوبة الخام كما وصلت');
      nav.onLine = false;
      server.mode = 'fail';
      const before = server.requests.length;
      const off = await outcome(m.listBoxes());
      t.same([off.ok, server.requests.length - before], [[{ id: 'b-1', name: 'الصندوق' }], 0], 'ك١٠: بلا اتصال من النسخة بلا طلب');
      nav.onLine = true;
      server.mode = 'ok';
      server.tables.cash_accounts = [{ id: 'b-2', name: 'صندوق آخر' }];
      server.modes.push('table-reject');
      const refused = await outcome(m.listBoxes());
      await pause(30);
      const kept = (await allCopies()).find((entry) => entry.key === boxKey)?.json;
      t.same([refused.error, kept?.[0]?.data], ['RejectedError', [{ id: 'b-1', name: 'الصندوق' }]], 'ك١٠: جوابٌ فيه رفض يرجع رفضاً ولا يُحفظ ولا تُعرض النسخة');
      server.modes.push('gateway');
      const cut = await outcome(m.listBoxes());
      t.same(cut.ok, [{ id: 'b-1', name: 'الصندوق' }], 'ك١٠: انقطاعٌ داخل الجواب (البوّابة، نتيجة مجهولة) يعرض النسخة');
      await m.listBoxes();
      server.tables.cash_accounts = [{ id: 'b-1', name: 'الصندوق' }];
      // قراءة لا تُنسخ (keep: null) لا تُحفظ: loadItem.
      server.tables.items = [];
      await m.loadItem('nothing');
      await pause(30);
      t.ok(!(await keysOf()).some((key) => key.includes('|loadItem|')), 'ك١٠: قراءة بـnull (نسخة المادّة شرطٌ لكتابة) لا تُحفظ');
    }

    // ── ك١١: freshly: من الخادم وحده، فلا نسخة تُعرض ولو وُجدت ──
    {
      await m.loadSiteHallOrder('s-1');
      nav.onLine = false;
      server.mode = 'fail';
      const fresh = await outcome(m.freshly(() => m.loadSiteHallOrder('s-1')));
      t.eq(fresh.error, 'NetworkError', 'ك١١: بلا اتصال: الخطأ لا النسخة (ولا NoCopyError)');
      nav.onLine = true;
      server.mode = 'ok';
      server.modes.push('fail');
      const cut = await outcome(m.freshly(() => m.loadSiteHallOrder('s-1')));
      t.eq(cut.error, 'UnknownOutcomeError', 'ك١١: وانقطاعٌ أثناءها: الخطأ لا النسخة');
      t.same(m.shownStore.get().shown, [], 'ك١١: ولا شيء سُجّل معروضاً');
      clock += 1_000;
      await m.freshly(() => m.loadSiteHallOrder('s-1'));
      t.ok(await waitFor(async () => (await allCopies()).find((entry) => entry.key === SHO(owner))?.at === clock), 'ك١١: والناجحة تُحفظ (أحدث ما قُرئ)');
      // الجداول: send بـkeep داخل freshly كذلك.
      nav.onLine = false;
      server.modes.push('gateway');
      const table = await outcome(m.freshly(() => m.listBoxes()));
      nav.onLine = true;
      t.eq(table.error, 'NetworkError', 'ك١١: وقراءة الجداول داخلها بلا نسخة كذلك');
    }

    // ── ك١٢: التسخين: ورقة كلّ وجبة قائمة غابت نسختها أو قدمت ساعةً، واحدة بالمرّة، ويقف بلا اتصال أو بتبدّل الصاحب ──
    {
      const sheetKey = (flock) => m.keyOf(owner, 'hall_sheet', { p_flock: flock });
      const run = m.warmHallSheets(['f-1', 'f-2']);
      const second = m.warmHallSheets(['f-1', 'f-2']);
      await Promise.all([run, second]);
      t.same([server.requests.filter((request) => request.name === 'hall_sheet').map((request) => request.body.p_flock)], [['f-1', 'f-2']], 'ك١٢: تسخينٌ واحد بالمرّة: الثاني لا يقرأ شيئاً');
      t.ok(await waitFor(async () => (await keysOf()).includes(sheetKey('f-1')) && (await keysOf()).includes(sheetKey('f-2'))), 'ك١٢: والورقتان على الجهاز');
      t.same(m.shownStore.get().shown, [], 'ك١٢: والتسخين لا يُسجَّل معروضاً');
      // f-1 حديثة (أقلّ من ساعة) فلا تُقرأ؛ f-2 قدمت فتُقرأ.
      const f2 = (await allCopies()).find((entry) => entry.key === sheetKey('f-2'));
      clock += m.WARM_AGE_MS - 1;
      const db = await new Promise((resolve) => {
        const open = globalThis.indexedDB.open('poultry-reads');
        open.onsuccess = () => resolve(open.result);
      });
      await new Promise((resolve) => {
        const tx = db.transaction('copies', 'readwrite');
        tx.objectStore('copies').put({ ...f2, at: clock - m.WARM_AGE_MS - 1 });
        tx.oncomplete = resolve;
      });
      db.close();
      const before = server.requests.filter((request) => request.name === 'hall_sheet').length;
      await m.warmHallSheets(['f-1', 'f-2']);
      t.same(server.requests.filter((request) => request.name === 'hall_sheet').slice(before).map((request) => request.body.p_flock), ['f-2'], 'ك١٢: الحديثة تُتخطّى، والتي قدمت أكثر من ساعة تُقرأ');
      // يقف بلا اتصال.
      const offAt = server.requests.length;
      nav.onLine = false;
      await m.warmHallSheets(['f-3', 'f-4']);
      nav.onLine = true;
      t.eq(server.requests.length, offAt, 'ك١٢: بلا اتصال لا يبدأ');
      // يقف إن انقطع أثناءه (القراءة الأولى تفشل).
      server.modes.push('fail');
      await m.warmHallSheets(['f-5', 'f-6']);
      t.same(server.requests.slice(offAt).map((request) => request.body?.p_flock), ['f-5'], 'ك١٢: انقطاعٌ أثناءه يوقفه (f-6 لا تُقرأ)');
      // يقف بتبدّل الصاحب.
      const ownerAt = server.requests.length;
      const changing = m.warmHallSheets(['f-7', 'f-8']);
      m.followSession(ready('u-3', 'org-1'));
      await changing;
      t.eq(server.requests.length, ownerAt, 'ك١٢: تبدّل الصاحب قبل أوّل ورقة يوقفه');
      m.followSession(ready('u-1', 'org-1'));
      // رفضٌ لوجبة لا يوقف الباقي.
      const rejectAt = server.requests.length;
      server.modes.push('reject');
      await m.warmHallSheets(['f-9', 'f-10']);
      t.same(server.requests.slice(rejectAt).map((request) => request.body?.p_flock), ['f-9', 'f-10'], 'ك١٢: رفضٌ لوجبة (حُذفت) لا يوقف الباقي');

      // الصفحة تعرض نسخة الورقة (انقطاعٌ في قراءتها)، ثمّ تسخينٌ ناجح لها: ما عُرض يبقى معروضاً (الصفحة ما زالت تعرض النسخة القديمة).
      const ageCopy = async (key, at) => {
        const copy = (await allCopies()).find((entry) => entry.key === key);
        const opened = await new Promise((resolve) => {
          const open = globalThis.indexedDB.open('poultry-reads');
          open.onsuccess = () => resolve(open.result);
        });
        await new Promise((resolve) => {
          const tx = opened.transaction('copies', 'readwrite');
          tx.objectStore('copies').put({ ...copy, at });
          tx.oncomplete = resolve;
        });
        opened.close();
      };
      server.modes.push('fail');
      const page = await outcome(m.call('hall_sheet', { p_flock: 'f-2' }));
      t.same([page.ok?.flock?.id, m.shownStore.get().shown.map((entry) => entry.key)], ['f-2', [sheetKey('f-2')]], 'ك١٢: ضابط: الصفحة تعرض نسخة الورقة');
      await ageCopy(sheetKey('f-2'), clock - m.WARM_AGE_MS - 1);
      const warmAt = server.calls('hall_sheet');
      await m.warmHallSheets(['f-2']);
      t.same([server.calls('hall_sheet') - warmAt, m.shownStore.get().shown.map((entry) => entry.key)], [1, [sheetKey('f-2')]], 'ك١٢: تسخينٌ ناجح لا يمحو ما عرضته الصفحة');
      await m.call('hall_sheet', { p_flock: 'f-2' });
      t.same(m.shownStore.get().shown, [], 'ك١٢: وقراءة الصفحة نفسها تمحوه');
      // تسخينٌ ينقطع والنسخة قديمة: لا يعرضها (ليس قراءة صفحة).
      await ageCopy(sheetKey('f-2'), clock - m.WARM_AGE_MS - 1);
      server.modes.push('fail');
      await m.warmHallSheets(['f-2']);
      t.same(m.shownStore.get().shown, [], 'ك١٢: تسخينٌ انقطع لا يعرض النسخة ولا يُنسب إلى الصفحة');
    }

    // ── ك١٣ (ب): متصفّح بلا IndexedDB: القراءة كما كانت ──
    {
      const fresh = await bundle();
      const savedIdb = Object.getOwnPropertyDescriptor(globalThis, 'indexedDB');
      Object.defineProperty(globalThis, 'indexedDB', { value: undefined, configurable: true, writable: true });
      try {
        fresh.followSession(ready('u-1', 'org-1'));
        const online = await outcome(fresh.loadSiteHallOrder('s-1'));
        nav.onLine = false;
        server.mode = 'fail';
        const before = server.requests.length;
        const off = await outcome(fresh.loadSiteHallOrder('s-1'));
        nav.onLine = true;
        server.mode = 'ok';
        t.same([Boolean(online.ok), off.error, server.requests.length - before], [true, 'NetworkError', 1], 'ك١٣: بلا IndexedDB: من الخادم، وبلا اتصال يخرج ويفشل كما كان');
      } finally {
        Object.defineProperty(globalThis, 'indexedDB', savedIdb);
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
