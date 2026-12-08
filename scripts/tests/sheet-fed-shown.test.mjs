// علفٌ صُرف في هذه الجلسة يبقى ظاهراً في ورقة القاعة حتى تصل قراءةٌ تحسمه (مراجعة «ع» أ، M1؛ كالجولة: farmCopy.withSaved). علفٌ كُتب في الورقة بلا نت
// («على الجهاز: 50 كغم») ثمّ عادت الإشارة لحظةً فارتفع وصُرف بمستنده، وانقطعت قبل أن تُقرأ الورقة بعده: قراءة الورقة بعد الرفع (useUploadMark) وقراءة
// الخلفية تعذّرتا، فالمعروض نسخة الجهاز التي قبل الصرف. كانت العملية تخرج من الطابور والنسخة لا تعرف الصرف، فلا يبقى للـ50 كغم أثر (لا «على الجهاز» ولا
// «ما أُرسل لهذا اليوم» ولا رقم الخانة ولا «عندك»)، ومن يرى علفه اختفى يكتبه ثانيةً فيُصرف ثانيةً (درس 0036 R2).
// W الدالّة (withFed) على عيّنتَي الورقة: سطر الصرف بمستنده ويوم خروجه بلا «ألغِ»، ومجموع اليوم كما قاله الخادم ومجموع الورقة والشهر بفرقه، و«عندك»
//   ناقصاً منه (ولا ينزل عن صفر)، والأحدث يغلب، وما في سطور الورقة بمعرّفه لا يُضاف.
// V1–V2 بعد الرفع والقراءة من النسخة: خانة اليوم بمجموعه من جواب الخادم (350)، وسطره في «ما أُرسل» بيوم خروجه بلا «ألغِ»، و«عندك» ناقصاً منه.
// V3 قراءة الخادم فيها الصرف: يُعرض مرّةً واحدة (لا 400، ولا «عندك» ناقصاً مرّتين). V4 صرفٌ ثانٍ ثمّ قراءة خادمٍ بعده بلاه (أُلغي من جهاز آخر): يختفي،
// ولا تعيده قراءةٌ من النسخة بعدها.
// الصفحة الحقيقية (FarmRoutes) وقراءة الورقة الحقيقية (loadHallSheet ← call ← نسخ الجهاز kept) على postgrest-js وخادم مزيّف (kept-kit)، والرافع والطابور
// الحقيقيّان على fake-indexeddb؛ وناقل الرافع جوابُه جواب الخادم الحقيقيّ بمحلّله (parseFeedSent)، وقراءته في الخلفية الحقيقية (flockDayTransport.reread).
import 'fake-indexeddb/auto';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { descendants, fire, installDom, settle } from './dom.mjs';
import { allCopies, fakeServer, keptBundle, ready, ROOT, waitFor } from './kept-kit.mjs';

const FIX = JSON.parse(readFileSync(path.join(ROOT, 'scripts', 'tests', 'fixtures', 'hall-sheet.hand.json'), 'utf8'));
// عيّنات القاعدة الحقيقية (0042): غيابها يُسقط الملفّ (لا تخطّي).
const REAL = JSON.parse(readFileSync(path.join(ROOT, 'scripts', 'tests', 'fixtures', 'eggs-0042.json'), 'utf8'));
const REAL_FLOCKS = JSON.stringify(path.join(ROOT, 'src', 'lib', 'repo', 'flocks.ts'));
const REAL_SHEET = JSON.stringify(path.join(ROOT, 'src', 'lib', 'repo', 'hallSheet.ts'));
const STUBS = {
  flocks: `export * from ${REAL_FLOCKS}; import { parseOverview as __parseOverview } from ${REAL_FLOCKS};
    export const loadOverviewJson = (...a) => globalThis.__fs.call('loadOverviewJson', a);
    export const loadOverview = async () => __parseOverview(await globalThis.__fs.call('loadOverviewJson', []));
    export const recordFlockWeight = (...a) => globalThis.__fs.call('record_flock_weight', a);
    export const flockDayTransport = { currentUserId: async () => globalThis.__fs.userId, send: (op) => globalThis.__fs.send(op), lookup: async () => null, reread: async () => null };`,
  hallSheet: `export * from ${REAL_SHEET}; import { parseFeedSent as __sent } from ${REAL_SHEET};
    export const sendFlockFeed = async (request) => __sent(await globalThis.__fs.call('send_flock_feed', [request]));
    export const voidSheetFeed = (...a) => globalThis.__fs.call('void_flock_issue', a);
    import * as __S from ${REAL_SHEET}; const __outcome = (answer) => (__S.rejectOutcome ? __S.rejectOutcome(answer) : answer);
    export const decideFlockReject = async (...a) => __outcome(await globalThis.__fs.call('decide_flock_reject', a));`,
  session: 'export const useSession = () => globalThis.__fs.session; export const sessionStore = { get: () => globalThis.__fs?.session ?? { status: "loading" }, subscribe: () => () => {} };',
  Toast: 'export const toast = (spec) => { globalThis.__fs.toasts.push(spec); }; export function Toaster() { return null; }',
  FlockCard: 'export default function FlockCard() { return null; }',
  hallsChunk: `import FlockPage, { HallPage } from './src/pages/farm/FlockPage.tsx';
    const nothing = () => null;
    export const loadHalls = () => Promise.resolve({ HallPage, FlockPage, FlockCard: nothing, Reminders: nothing, FlockEditDialog: nothing, RoundFeed: nothing });`,
};
const stubs = {
  name: 'fed-shown-stubs',
  setup(b) {
    b.onResolve({ filter: /\/lib\/session$|\/lib\/repo\/flocks$|\/lib\/repo\/hallSheet$|\/Toast$|\/lib\/hallsChunk$|\/halls\/FlockCard$/ }, (args) => ({ path: args.path.split('/').at(-1), namespace: 'fs-stub' }));
    b.onLoad({ filter: /.*/, namespace: 'fs-stub' }, (args) => ({ contents: STUBS[args.path], resolveDir: ROOT, loader: 'js' }));
  },
};

const screens = () =>
  keptBundle(
    [
      "export { createElement as h } from 'react';",
      "export { createRoot } from 'react-dom/client';",
      "export { flushSync } from 'react-dom';",
      "export { MemoryRouter, Routes, Route } from 'react-router-dom';",
      "export { default as FarmRoutes } from './src/pages/farm/FarmRoutes.tsx';",
      "export { onlineStore } from './src/lib/online.ts';",
      "export { openOutbox, pendingOps } from './src/lib/outbox/index.ts';",
      "export { uploadRounds } from './src/lib/roundUploads.ts';",
      "export { parseFeedSent, parseHallSheet } from './src/lib/repo/hallSheet.ts';",
      // بالاسم من الوحدة كلّها: على الشفرة قبل الإصلاح تغيب الدالّة فيفشل W بجملته ولا تسقط الحزمة.
      "export * as FP from './src/pages/farm/FlockPage.tsx';",
      "export { flockDayTransport as realTransport } from './src/lib/repo/flocks.ts';",
      "export { keyOf, shownStore } from './src/lib/repo/kept.ts';",
      "export { followSession } from './src/lib/keptOwner.ts';",
      "export { fmtDay } from './src/lib/format.ts';",
    ],
    { loader: 'tsx', plugins: [stubs] },
  );

const body = () => globalThis.document.body;
const all = () => descendants(body());
const byAction = (name, root = body()) => descendants(root).filter((n) => n.getAttribute('data-action') === name);
const clone = (value) => JSON.parse(JSON.stringify(value));
const click = async (node, rounds = 60) => {
  if (node) fire(node, 'click', { button: 0, detail: 1 });
  await settle(rounds);
};
const dialogs = () => all().filter((n) => n.getAttribute('role') === 'dialog');
const key = (dialog, value) => (dialog ? descendants(dialog).find((n) => n.localName === 'button' && n.getAttribute('aria-label') === value) ?? null : null);
const cells = (tr) => (tr?.children ?? []).filter((c) => c.localName === 'td' || c.localName === 'th').map((c) => c.textContent);
const tableBy = (caption) => all().find((n) => n.localName === 'table' && n.children.some((c) => c.localName === 'caption' && c.textContent === caption)) ?? null;
const bodyRows = (table) => (table?.children.find((c) => c.localName === 'tbody')?.children ?? []).filter((c) => c.localName === 'tr');

export default async function (t) {
  const BROILER = FIX.hall_sheet.broiler;
  const TODAY = BROILER.today; // 03/12/2026
  const F7 = BROILER.flock.id;
  const H7 = BROILER.flock.hall_id;
  const URL7 = `/broiler/hall/${H7}`;
  const NAMI = BROILER.feed_items.find((item) => item.name === 'علف نامي').item_id;
  const m = await screens();

  // ── W: الدالّة ─────────────────────────────────────────────────────────────────────────────────────────────────────────
  {
    const withFed = m.FP.withFed;
    if (typeof withFed !== 'function') {
      t.ok(false, 'W withFed (FlockPage) غائبة: الورقة لا تعرض ما صُرف في هذه الجلسة');
    } else {
      const base = m.parseHallSheet(clone(BROILER));
      const save = (id, qty, dayKg, mark, over = {}) => ({ id, docNo: `FI-2026-${id}`, itemId: NAMI, itemName: 'علف نامي', qty, unit: 'kg', issuedOn: TODAY, key: 'u-fs:org-1', flockId: F7, day: TODAY, dayKg, mark, ...over });
      const lines = (sheet, on = TODAY) => sheet.days.find((d) => d.on === on).feed.map((l) => [l.issueId, l.docNo, l.qty, l.issuedOn, l.canVoid]);
      const have = (sheet, id = NAMI) => sheet.feedItems.find((item) => item.itemId === id)?.onHand ?? null;
      const old = lines(base);
      const one = withFed(base, [save('0901', 50_000n, 350_000n, 1)]);
      t.same(
        [one.days.find((d) => d.on === TODAY).feedKg, lines(one), one.totals.feedKg, have(one), base.days.find((d) => d.on === TODAY).feed.length],
        [350_000n, [...old, ['0901', 'FI-2026-0901', 50_000n, TODAY, false]], 1_050_000n, 800_500n, 1],
        'W1 سطر الصرف بمستنده ويوم خروجه بلا «ألغِ»، ومجموع اليوم من جواب الخادم (350) ومجموع الورقة بفرقه (1,050)، و«عندك» 800.5؛ والقراءة نفسها لا تتغيّر',
      );
      const inLines = base.days.find((d) => d.on === TODAY).feed[0].issueId;
      t.ok(withFed(base, [save(inLines, 300_000n, 300_000n, 1)]) === base && withFed(base, []) === base, 'W2 صرفٌ في سطور الورقة بمعرّفه لا يُضاف (الورقة نفسها)');
      const two = withFed(base, [save('0902', 50_000n, 400_000n, 3), save('0901', 50_000n, 350_000n, 2)]);
      t.same(
        [two.days.find((d) => d.on === TODAY).feedKg, lines(two).slice(1).map(([id]) => id), two.totals.feedKg, have(two)],
        [400_000n, ['0901', '0902'], 1_100_000n, 750_500n],
        'W3 صرفان: بترتيب حفظهما، ومجموع اليوم من أحدثهما (400) والمجموع بالفرقين (1,100)، و«عندك» ناقصاً منهما (750.5)',
      );
      const over = withFed(base, [save('0903', 900_000n, 1_200_000n, 1)]);
      t.same([have(over), over.feedItems.length], [0n, base.feedItems.length], 'W4 «عندك» لا ينزل عن صفر والمادّة باقية في القائمة');
      const layer = m.parseHallSheet(clone(REAL.hall_sheet_layer));
      const LAYER_ITEM = layer.feedItems[0].itemId;
      const egg = withFed(layer, [save('0904', 50_000n, 50_000n, 1, { itemId: LAYER_ITEM, itemName: 'علف بيّاض', flockId: layer.flock.id, day: '2026-12-02' })]);
      const month = (sheet, id) => sheet.months.find((x) => x.month === id).feedKg;
      t.same(
        [egg.days.find((d) => d.on === '2026-12-02').feedKg, month(egg, '2026-12'), month(egg, '2026-11'), egg.totals.feedKg, have(egg, LAYER_ITEM)],
        [50_000n, 50_000n, 200_500n, 250_500n, 749_500n],
        'W5 ورقة البيّاض الحقيقية: علف 02/12 من جواب الخادم (50)، وشهر ديسمبر والمجموع بفرقه، ونوفمبر كما هو، و«عندك» 749.5',
      );
    }
  }

  // ساعة الجهاز يوم الورقة (03/12): يوم الجهاز ليس بعد يوم النسخة، فلا يدخل H1 هنا.
  const RealDate = Date;
  const offset = new RealDate(2026, 11, 3, 10, 0, 0).getTime() - RealDate.now();
  class ShiftedDate extends RealDate {
    constructor(...args) {
      if (args.length === 0) super(RealDate.now() + offset);
      else super(...args);
    }
    static now() {
      return RealDate.now() + offset;
    }
  }
  const saved = {};
  for (const name of ['navigator', 'location', 'requestIdleCallback']) saved[name] = Object.getOwnPropertyDescriptor(globalThis, name);
  const nav = { onLine: true, userAgent: 'node' };
  Object.defineProperty(globalThis, 'navigator', { value: nav, configurable: true, writable: true });
  Object.defineProperty(globalThis, 'location', { value: { pathname: URL7 }, configurable: true, writable: true });
  Object.defineProperty(globalThis, 'requestIdleCallback', { value: (fn) => setImmediate(fn), configurable: true, writable: true });
  globalThis.Date = ShiftedDate;
  const restoreDom = installDom();
  const server = (globalThis.__keptServer = fakeServer());
  let sheet = clone(BROILER);
  server.rpc.hall_sheet = () => clone(sheet);
  /** ورقة الخادم وفيها صرف «علف نامي» 50 كغم لكلّ معرّف ليوم الورقة، ومجموع اليوم و«عندك» بعدها. */
  const withIssues = (issues) => {
    const out = clone(BROILER);
    const day = out.days.find((d) => d.on === TODAY);
    for (const [id, docNo] of issues) day.feed.push({ issue_id: id, doc_no: docNo, item_id: NAMI, item_name: 'علف نامي', qty: '50.000', unit: 'kg', issued_on: TODAY, can_void: true });
    day.feed_kg = `${300 + 50 * issues.length}.000`;
    out.totals.feed_kg = `${1000 + 50 * issues.length}.000`;
    out.feed_items = out.feed_items.map((item) => (item.item_id === NAMI ? { ...item, on_hand: `${850 - 50 * issues.length}.500` } : item));
    return out;
  };
  const ws = { userId: 'u-fs', orgId: 'org-1', orgName: 'مزرعة', memberId: 'mm-1', displayName: 'علي', phone: null, role: 'hall_worker', scopes: [], divisions: ['broiler', 'layer'], canSeeCost: true, canSeeAccounts: true, canSeeSales: true, invites: [], subscription: 'active', confirmedAt: 1 };
  const summary = {
    id: F7, kind: 'broiler', breed: null, status: 'active', version: 3, placed_on: BROILER.flock.placed_on, placed_count: BROILER.flock.placed_count, age_days_at_placement: 0, age_days: 20, days_since_placement: 21,
    dead_total: 30, culled_total: 2, live: 3968, live_start_today: 3972, mortality_pct: '0.64', feed_kg_total: '0.000', feed_days: 0, feed_span_days: 20, last_weight: null, fcr: null, today: null, eggs_today: null, hdep_today: null, rejects_pending: 2,
  };
  const overview = { today: TODAY, sites: [{ id: 's-1', name: BROILER.flock.site_name, division_id: 'd-1', kind: 'broiler', can_manage: true, halls: [{ id: H7, name: BROILER.flock.hall_name, capacity: 6000, version: 1, flock: summary }] }] };
  globalThis.__fs = {
    session: { status: 'ready', workspace: ws, offline: false },
    userId: 'u-fs',
    toasts: [],
    call(name) {
      if (name === 'loadOverviewJson') return Promise.resolve(clone(overview));
      return new Promise(() => {});
    },
    async send() {
      return { kind: 'saved', version: 99 };
    },
  };
  const stamp = { userId: 'u-fs', orgId: 'org-1', displayName: 'علي' };
  const KEY7 = m.keyOf('u-fs:org-1', 'hall_sheet', { p_flock: F7 });
  let root = null;
  const mount = async () => {
    const container = globalThis.document.createElement('div');
    body().appendChild(container);
    root = m.createRoot(container);
    m.flushSync(() => root.render(m.h(m.MemoryRouter, { initialEntries: [URL7] }, m.h(m.Routes, null, m.h(m.Route, { path: '/broiler/*', element: m.h(m.FarmRoutes, { kind: 'broiler' }) })))));
    await settle(90);
  };
  const unmount = async () => {
    if (!root) return;
    m.flushSync(() => root.unmount());
    body().textContent = '';
    await settle();
    root = null;
  };
  const connected = (on) => {
    nav.onLine = on;
    m.onlineStore.set(on);
  };
  const feedCell = () => {
    const row = bodyRows(tableBy('هلاكات قاعة (7)')).find((tr) => cells(tr)[1]?.startsWith('03/12')) ?? null;
    return row ? (byAction('cell-feed', row)[0]?.textContent ?? null) : null;
  };
  /** «ما أُرسل لهذا اليوم» (سطور «علف نامي») وما على الجهاز و«عندك» لـ«علف نامي» في نافذة علف اليوم، ثمّ تُغلق النافذة بإعادة التركيب. */
  const feedDialog = async () => {
    await click(byAction('sheet-feed')[0] ?? null);
    const dialog = dialogs()[0] ?? body();
    const sent = descendants(dialog)
      .filter((n) => n.localName === 'tr' && descendants(n).some((c) => c.localName === 'td' && c.textContent === 'علف نامي'))
      .map((tr) => [cells(tr), byAction('feed-void', tr).length]);
    const device = byAction('feed-device', dialog).map((n) => n.textContent);
    const chip = byAction('feed-item', dialog).find((n) => n.textContent.startsWith('علف نامي'))?.textContent ?? null;
    await unmount();
    await mount();
    return { sent, device, chip };
  };
  /** كيسٌ (50 كغم) من «علف نامي» بلا اتصال: على الجهاز. */
  const bagOffline = async () => {
    await click(byAction('sheet-feed')[0] ?? null);
    const dialog = dialogs()[0] ?? null;
    await click(key(dialog, '1'));
    await click(byAction('feed-send', dialog ?? body())[0] ?? null, 120);
  };
  /** الإشارة تعود لحظةً: الرافع يرفع ما على الجهاز فيُصرف بمستنده (ومجموع اليوم بعده كما يقوله الخادم)، وقراءات الورقة بعده تتعذّر، ثمّ تنقطع. */
  const uploadThenCut = async (docNo, dayKg) => {
    connected(true);
    const reads = server.calls('hall_sheet');
    const ids = [];
    const transport = {
      currentUserId: async () => 'u-fs',
      send: async (op) => {
        ids.push(op.payload.issueId);
        const raw = { status: 'saved', issue: { ...FIX.send_flock_feed.issue, id: op.payload.issueId, doc_no: docNo, item_id: op.payload.itemId, item_name: op.payload.itemName, qty: op.payload.qty, issued_on: TODAY, for_day: op.payload.forDay }, day: { on: op.payload.forDay, feed_kg: dayKg } };
        return { kind: 'saved', version: null, feed: m.parseFeedSent(raw) };
      },
      lookup: async () => null,
      reread: (flockId) => m.realTransport.reread(flockId),
    };
    const results = await m.uploadRounds(stamp, async () => transport);
    await settle(150);
    connected(false);
    await settle(30);
    return { ids, results: results.map((entry) => [entry.fn, entry.result.kind, entry.result.feed?.issue?.qty ?? null]), reads: server.calls('hall_sheet') - reads };
  };
  try {
    m.followSession(ready('u-fs', 'org-1'));
    connected(true);
    await mount();
    t.same([feedCell(), await waitFor(async () => (await allCopies()).some((copy) => copy.key === KEY7))], ['300', true], 'ضابط: الورقة من الخادم (علف اليوم 300) ونسختها على الجهاز');

    // الخادم لا يُبلغ بعدها (الإشارة ضعيفة)، والكيس الأوّل بلا اتصال.
    server.mode = 'fail';
    connected(false);
    await bagOffline();
    t.same([(await m.pendingOps(await m.openOutbox(), stamp)).length, feedCell()], [1, '300على الجهاز: 50 كغم'], 'ضابط: على الجهاز 50 كغم تحت رقم اليوم 300');
    const first = await uploadThenCut('FI-2026-0901', '350.000');
    t.same(
      [first.results, (await m.pendingOps(await m.openOutbox(), stamp)).length, first.reads >= 1, m.shownStore.get().shown.map((entry) => entry.key)],
      [[['send_flock_feed', 'saved', 50000n]], 0, true, [KEY7]],
      'ضابط: صُرف 50 كغم من الطابور وخرجت العملية منه، وقراءة الورقة بعده تعذّرت فعُرضت نسختها التي قبله',
    );
    t.eq(feedCell(), '350', `V1 الـ50 كغم التي صُرفت للتوّ في خانة اليوم بمجموعه من جواب الخادم (350) حتى تصل قراءة تحسمها؛ الخانة الآن «${feedCell()}»`);
    const v2 = await feedDialog();
    t.same(
      [v2.sent.map(([row, voids]) => [row[1], voids]), v2.device, v2.chip],
      [[['300', 1], ['50', 0]], [], 'علف ناميعندك 800.5 كغم'],
      `V2 ورقة اليوم: سطر الـ50 في «ما أُرسل» بلا «ألغِ» (يُلغى من قراءة فيها)، ولا شيء على الجهاز، و«عندك» ناقصاً منه (800.5)؛ الآن ${JSON.stringify(v2)}`,
    );
    t.same(v2.sent.at(-1)?.[0] ?? null, ['علف نامي', '50', 'كغم', m.fmtDay(TODAY), ''], `V2 وسطره كسطور الخادم: المادّة والكمية والوحدة ويوم خروجه من المخزن (من جوابه)؛ الآن ${JSON.stringify(v2.sent)}`);

    // V3 قراءة الخادم فيها الصرف: يُعرض مرّةً واحدة.
    server.mode = 'ok';
    sheet = withIssues([[first.ids[0], 'FI-2026-0901']]);
    connected(true);
    await unmount();
    await mount();
    const v3 = await feedDialog();
    t.same(
      [feedCell(), v3.sent.map(([row]) => row[1]), v3.chip, m.shownStore.get().shown.length],
      ['350', ['300', '50'], 'علف ناميعندك 800.5 كغم', 0],
      `V3 قراءة الخادم فيها الصرف بمعرّفه: يُعرض مرّةً واحدة (350 لا 400، وسطرٌ واحد، و«عندك» 800.5 لا 750.5)؛ الآن ${JSON.stringify([feedCell(), v3])}`,
    );

    // V4 كيسٌ ثانٍ بلا اتصال ثمّ رفعٌ وقراءةٌ من النسخة (التي فيها الأوّل وحده): الثاني ظاهر.
    server.mode = 'fail';
    connected(false);
    await bagOffline();
    const second = await uploadThenCut('FI-2026-0902', '400.000');
    const v4before = await feedDialog();
    t.same(
      [second.results, feedCell(), v4before.sent.map(([row]) => row[1]), v4before.chip],
      [[['send_flock_feed', 'saved', 50000n]], '400', ['300', '50', '50'], 'علف ناميعندك 750.5 كغم'],
      `V4 ضابط: الكيس الثاني صُرف وقراءة الورقة بعده من النسخة: ظاهرٌ (400، وسطران للـ50، و«عندك» 750.5)؛ الآن ${JSON.stringify([feedCell(), v4before])}`,
    );
    // قراءة الخادم بعده بلاه (أُلغي من جهاز آخر): يختفي، ولا تعيده القراءة من النسخة بعدها.
    server.mode = 'ok';
    connected(true);
    await unmount();
    await mount();
    const v4 = await feedDialog();
    t.same(
      [feedCell(), v4.sent.map(([row]) => row[1]), v4.chip],
      ['350', ['300', '50'], 'علف ناميعندك 800.5 كغم'],
      `V4 قراءة خادمٍ بدأت بعد الصرف وليس فيها: لا يُعرض (350، وسطر الأوّل وحده، و«عندك» 800.5)؛ الآن ${JSON.stringify([feedCell(), v4])}`,
    );
    connected(false);
    await unmount();
    await mount();
    const v4copy = await feedDialog();
    t.same(
      [m.shownStore.get().shown.map((entry) => entry.key), feedCell(), v4copy.sent.map(([row]) => row[1]), v4copy.chip],
      [[KEY7], '350', ['300', '50'], 'علف ناميعندك 800.5 كغم'],
      `V4 والقراءة من النسخة بعدها لا تعيده؛ الآن ${JSON.stringify([feedCell(), v4copy])}`,
    );
  } catch (error) {
    t.ok(false, `رمى ${error?.stack ?? error}`);
  } finally {
    try {
      await unmount();
    } catch {
      /* بعد الفحص */
    }
    restoreDom();
    globalThis.Date = RealDate;
    for (const [name, desc] of Object.entries(saved)) {
      if (desc) Object.defineProperty(globalThis, name, desc);
      else delete globalThis[name];
    }
    delete globalThis.__keptServer;
    delete globalThis.__fs;
  }
}
