// ورقة القاعة من نسخة الجهاز قُرئت في يومٍ سبق يوم الجهاز (مراجعة «ع» أ، H1): «اليوم» فيها يوم الجهاز (localDay) كالجولة — الصفّ المعلَّم، والعمر في
// الرأس، وما يُكتب، وزرّ «علف»، ويوم الصرف (for_day)، ويوم كلّ خانة — وأيّام الوجبة القائمة بعد آخر صفّ في النسخة حتى يوم الجهاز صفوفٌ فارغة تُكتب
// (العمر والتاريخ يكملان، ولا رقم يُحسب). كانت تأخذ يوم النسخة: علفُ صباح اليوم في القاعة بلا إشارة يُحفظ ويُصرف لأمس، وصفّ اليوم «لم يأتِ بعد».
// وقراءة الخادم يومُها يومُه ولو سبق يومَ الجهاز (درس 2026-11-13)، ونسخةٌ يومها يوم الجهاز كما هي.
// P الدالّة (deviceDaySheet) على عيّنتَي الورقة: اللحم (صفوفها حتى نهاية الدورة: «اليوم» وحده يتحرّك) والبيّاض الحقيقية (0042، صفوفها حتى يومها: صفوف
//   فارغة وشهرها يمتدّ)، وحدّ الشهر، والمغلقة، وغير الأحدث.
// ب الصفحة الحقيقية (FarmRoutes) وقراءة الورقة الحقيقية (loadHallSheet ← call ← نسخ الجهاز kept) على postgrest-js وخادم مزيّف (kept-kit)، والطابور
//   الحقيقيّ على fake-indexeddb، وساعة الجهاز مزاحة: قراءة المساء (03/12) ثمّ صباح 04/12 بلا اتصال.
// ج ورقة البيّاض الحقيقية بلا اتصال صباح 05/12: صفّا 04/12 و05/12 فارغان، و«علف» ليوم الجهاز بعمره.
import 'fake-indexeddb/auto';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { descendants, fire, installDom, settle } from './dom.mjs';
import { allCopies, fakeServer, keptBundle, ready, ROOT, waitFor } from './kept-kit.mjs';

const FIX = JSON.parse(readFileSync(path.join(ROOT, 'scripts', 'tests', 'fixtures', 'hall-sheet.hand.json'), 'utf8'));
const EGGS = JSON.parse(readFileSync(path.join(ROOT, 'scripts', 'tests', 'fixtures', 'eggs-0042.hand.json'), 'utf8'));
// عيّنات القاعدة الحقيقية (0042): غيابها يُسقط الملفّ (لا تخطّي).
const REAL = JSON.parse(readFileSync(path.join(ROOT, 'scripts', 'tests', 'fixtures', 'eggs-0042.json'), 'utf8'));
const REAL_FLOCKS = JSON.stringify(path.join(ROOT, 'src', 'lib', 'repo', 'flocks.ts'));
const REAL_SHEET = JSON.stringify(path.join(ROOT, 'src', 'lib', 'repo', 'hallSheet.ts'));
// بدائل hall-sheet.test إلّا قراءة الورقة: loadHallSheet الحقيقيّ من export * (call ونسخ الجهاز)، فـ«من نسخة الجهاز» كما في التطبيق (الشريط نفسه).
const STUBS = {
  flocks: `export * from ${REAL_FLOCKS}; import { parseOverview as __parseOverview } from ${REAL_FLOCKS};
    export const loadOverviewJson = (...a) => globalThis.__dd.call('loadOverviewJson', a);
    export const loadOverview = async () => __parseOverview(await globalThis.__dd.call('loadOverviewJson', []));
    export const recordFlockWeight = (...a) => globalThis.__dd.call('record_flock_weight', a);
    export const flockDayTransport = { currentUserId: async () => globalThis.__dd.userId, send: (op) => globalThis.__dd.send(op), lookup: async () => null, reread: async () => null };`,
  hallSheet: `export * from ${REAL_SHEET}; import { parseFeedSent as __sent } from ${REAL_SHEET};
    export const sendFlockFeed = async (request) => __sent(await globalThis.__dd.call('send_flock_feed', [request]));
    export const voidSheetFeed = (...a) => globalThis.__dd.call('void_flock_issue', a);
    import * as __S from ${REAL_SHEET}; const __outcome = (answer) => (__S.rejectOutcome ? __S.rejectOutcome(answer) : answer);
    export const decideFlockReject = async (...a) => __outcome(await globalThis.__dd.call('decide_flock_reject', a));`,
  session: 'export const useSession = () => globalThis.__dd.session; export const sessionStore = { get: () => globalThis.__dd?.session ?? { status: "loading" }, subscribe: () => () => {} };',
  Toast: 'export const toast = (spec) => { globalThis.__dd.toasts.push(spec); }; export function Toaster() { return null; }',
  FlockCard: 'export default function FlockCard() { return null; }',
  hallsChunk: `import FlockPage, { HallPage } from './src/pages/farm/FlockPage.tsx';
    const nothing = () => null;
    export const loadHalls = () => Promise.resolve({ HallPage, FlockPage, FlockCard: nothing, Reminders: nothing, FlockEditDialog: nothing, RoundFeed: nothing });`,
};
const stubs = {
  name: 'device-day-stubs',
  setup(b) {
    b.onResolve({ filter: /\/lib\/session$|\/lib\/repo\/flocks$|\/lib\/repo\/hallSheet$|\/Toast$|\/lib\/hallsChunk$|\/halls\/FlockCard$/ }, (args) => ({ path: args.path.split('/').at(-1), namespace: 'dd-stub' }));
    b.onLoad({ filter: /.*/, namespace: 'dd-stub' }, (args) => ({ contents: STUBS[args.path], resolveDir: ROOT, loader: 'js' }));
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
      // بالاسم من الوحدة كلّها: على الشفرة قبل الإصلاح تغيب الدالّة فيفشل P بجملته ولا تسقط الحزمة.
      "export * as FP from './src/pages/farm/FlockPage.tsx';",
      "export { loadHallSheet, parseHallSheet } from './src/lib/repo/hallSheet.ts';",
      "export { keyOf, shownStore } from './src/lib/repo/kept.ts';",
      "export { followSession } from './src/lib/keptOwner.ts';",
      "export { onlineStore } from './src/lib/online.ts';",
      "export { openOutbox, pendingOps } from './src/lib/outbox/index.ts';",
      "export { localDay } from './src/domain/dates.ts';",
      "export { fmtDay } from './src/lib/format.ts';",
    ],
    { loader: 'tsx', plugins: [stubs] },
  );

const body = () => globalThis.document.body;
const all = () => descendants(body());
const byAction = (name, root = body()) => descendants(root).filter((n) => n.getAttribute('data-action') === name);
const textOf = (name, root = body()) => byAction(name, root)[0]?.textContent ?? null;
const clone = (value) => JSON.parse(JSON.stringify(value));
const click = async (node, rounds = 60) => {
  if (node) fire(node, 'click', { button: 0, detail: 1 });
  await settle(rounds);
};
const tap = async (node, rounds = 60) => {
  if (node) {
    fire(node, 'pointerdown', { pointerType: 'touch', button: 0, buttons: 1 });
    fire(node, 'click', { button: 0, detail: 1 });
  }
  await settle(rounds);
};
const ancestor = (node, test) => {
  for (let n = node?.parentNode ?? null; n; n = n.parentNode) if (test(n)) return n;
  return null;
};
const cells = (tr) => (tr?.children ?? []).filter((c) => c.localName === 'td' || c.localName === 'th').map((c) => c.textContent);
const dialogs = () => all().filter((n) => n.getAttribute('role') === 'dialog');
const titleOf = (dialog) => (dialog ? (descendants(dialog).find((c) => c.localName === 'h2')?.textContent ?? null) : null);
const key = (dialog, value) => (dialog ? descendants(dialog).find((n) => n.localName === 'button' && n.getAttribute('aria-label') === value) ?? null : null);
const tableBy = (test) => all().find((n) => n.localName === 'table' && n.children.some((c) => c.localName === 'caption' && test(c.textContent))) ?? null;
const bodyRows = (table) => (table?.children.find((c) => c.localName === 'tbody')?.children ?? []).filter((c) => c.localName === 'tr');
/** تاريخ الصفّ المعلَّم «اليوم» (أوّل خمسة أحرف من خانة التاريخ: «04/12»). */
const markedDay = () => cells(ancestor(byAction('sheet-today')[0] ?? null, (n) => n.localName === 'tr'))[1]?.slice(0, 5) ?? null;

export default async function (t) {
  const BROILER = FIX.hall_sheet.broiler;
  const F7 = BROILER.flock.id;
  const H7 = BROILER.flock.hall_id;
  const RL = REAL.hall_sheet_layer;
  const m = await screens();

  // ── P: الدالّة ─────────────────────────────────────────────────────────────────────────────────────────────────────────
  {
    const dds = m.FP.deviceDaySheet;
    if (typeof dds !== 'function') {
      t.ok(false, 'P deviceDaySheet (FlockPage) غائبة: الورقة لا تعرف يوم الجهاز');
    } else {
      const broiler = m.parseHallSheet(clone(BROILER));
      const layer = m.parseHallSheet(clone(RL));
      t.ok(dds(broiler, '2026-12-03') === broiler && dds(broiler, '2026-11-20') === broiler && dds(layer, '2026-12-03') === layer, 'P1 يوم الجهاز ليس بعد يوم النسخة: الورقة نفسها بلا تغيير');
      const b4 = dds(broiler, '2026-12-04');
      t.same(
        [b4.today, b4.through, b4.days === broiler.days, b4.months === broiler.months, b4.totals === broiler.totals],
        ['2026-12-04', '2026-12-28', true, true, true],
        'P2 ورقة اللحم صفوفها حتى نهاية الدورة (28/12): «اليوم» وحده يصير يوم الجهاز 04/12، والصفوف والأشهر والمجاميع كما هي',
      );
      const l5 = dds(layer, '2026-12-05');
      const row = (d) => [d.on, d.age, d.dayNo, d.dayVersion, d.dead, d.culled, d.liveStart, d.liveEnd, d.eggsTotal, d.eggsBroken, d.eggsOut, d.eggsBalance, d.feedKg, d.feed.length, d.gas, d.kerosene, d.note];
      t.same(
        [l5.today, l5.through, l5.days.length, l5.days.slice(-3).map(row)],
        [
          '2026-12-05',
          '2026-12-05',
          23,
          [
            ['2026-12-03', 20, 21, 1, 0, 0, 995, 995, 805, 3, 500, 4193, null, 0, null, null, null],
            ['2026-12-04', 21, 22, null, 0, 0, null, 995, null, null, null, null, null, 0, null, null, null],
            ['2026-12-05', 22, 23, null, 0, 0, null, 995, null, null, null, null, null, 0, null, null, null],
          ],
        ],
        'P3 ورقة البيّاض الحقيقية (يومها 03/12 وصفوفها حتى يومها) بيوم الجهاز 05/12: صفّا 04/12 و05/12 بعمرهما (21 و22) ورقمَي يومهما، ولا شيء مسجَّل، والعدد والرصيد فارغان (لا رقم يُحسب)',
      );
      const month = (x) => [x.month, x.from, x.to, x.days, x.dead, x.gas, x.kerosene, x.feedKg, x.liveStart, x.liveEnd, x.eggsTotal, x.eggsBroken, x.eggsOut, x.eggsBalanceStart, x.eggsBalanceEnd];
      t.same(
        [l5.months.map(month), l5.months[0] === layer.months[0], l5.totals === layer.totals],
        [
          [
            ['2026-11', '2026-11-13', '2026-11-30', 18, 4, 2, 40, 200_500n, 1000, 996, 2250, 33, 1350, 2400, 3267],
            ['2026-12', '2026-12-01', '2026-12-05', 5, 1, 0, 0, 0n, 996, 995, 2435, 9, 1500, 3267, 4193],
          ],
          true,
          true,
        ],
        'P3 شهر ديسمبر يمتدّ إلى 05/12 (خمسة أيّام) ومجاميعه كما هي، ونوفمبر والمجاميع كما هي',
      );
      // حدّ الشهر: نسخةٌ آخر يومها 30/11 ويوم الجهاز 02/12 — شهرٌ جديد كما يرسل الخادم شهراً لا شيء فيه.
      const nov = { ...layer, today: '2026-11-30', through: '2026-11-30', days: layer.days.filter((d) => d.on <= '2026-11-30'), months: [layer.months[0]] };
      const d2 = dds(nov, '2026-12-02');
      t.same(
        [d2.days.slice(-2).map((d) => [d.on, d.age, d.dayNo, d.liveEnd, d.eggsBalance]), d2.months.map(month), d2.months[0] === nov.months[0]],
        [
          [
            ['2026-12-01', 18, 19, 996, null],
            ['2026-12-02', 19, 20, 996, null],
          ],
          [
            ['2026-11', '2026-11-13', '2026-11-30', 18, 4, 2, 40, 200_500n, 1000, 996, 2250, 33, 1350, 2400, 3267],
            ['2026-12', '2026-12-01', '2026-12-02', 2, 0, 0, 0, 0n, 996, 996, 0, 0, 0, 3267, 3267],
          ],
          true,
        ],
        'P4 حدّ الشهر: نسخة آخرها 30/11 بيوم الجهاز 02/12 — صفّا 01/12 و02/12، وشهر ديسمبر جديد مجاميعه صفر والحيّ والرصيد كآخر نوفمبر',
      );
      const closed = { ...layer, flock: { ...layer.flock, status: 'closed' } };
      const c5 = dds(closed, '2026-12-05');
      t.same([c5.today, c5.through, c5.days === closed.days], ['2026-12-05', '2026-12-03', true], 'P5 الوجبة المغلقة: لا صفوف بعد آخر أيّامها');
      const open = { ...broiler, through: '2026-12-03', days: broiler.days.filter((d) => d.on <= '2026-12-03') };
      const o4 = dds(open, '2026-12-04');
      t.same(
        [o4.days.length - open.days.length, o4.days.at(-1).on, o4.days.at(-1).age, o4.days.at(-1).eggsTotal, o4.months],
        [1, '2026-12-04', 21, null, null],
        'P6 دورة لحم مفتوحة (صفوفها حتى يومها، بلا أشهر): صفّ 04/12 فارغ، والأشهر null كما هي',
      );
    }
  }

  // ── ب وج: الصفحة الحقيقية بقراءة الورقة الحقيقية وساعة جهاز مزاحة ─────────────────────────────────────────────────────
  const RealDate = Date;
  let offset = 0;
  class ShiftedDate extends RealDate {
    constructor(...args) {
      if (args.length === 0) super(RealDate.now() + offset);
      else super(...args);
    }
    static now() {
      return RealDate.now() + offset;
    }
  }
  /** ساعة الجهاز (بتوقيته المحلّي). */
  const clock = (y, mo, d, h, mi) => {
    offset = new RealDate(y, mo - 1, d, h, mi, 0).getTime() - RealDate.now();
  };
  const saved = {};
  for (const name of ['navigator', 'location', 'requestIdleCallback']) saved[name] = Object.getOwnPropertyDescriptor(globalThis, name);
  const nav = { onLine: true, userAgent: 'node' };
  const loc = { pathname: '/' };
  Object.defineProperty(globalThis, 'navigator', { value: nav, configurable: true, writable: true });
  Object.defineProperty(globalThis, 'location', { value: loc, configurable: true, writable: true });
  Object.defineProperty(globalThis, 'requestIdleCallback', { value: (fn) => setImmediate(fn), configurable: true, writable: true });
  globalThis.Date = ShiftedDate;
  const restoreDom = installDom();
  const server = (globalThis.__keptServer = fakeServer());
  const sheets = { [F7]: BROILER, [RL.flock.id]: RL };
  server.rpc.hall_sheet = (args) => clone(sheets[args.p_flock]);
  const OWNER = 'u-dd:org-1';
  const stamp = { userId: 'u-dd', orgId: 'org-1', displayName: 'علي' };
  const ws = { userId: 'u-dd', orgId: 'org-1', orgName: 'مزرعة', memberId: 'mm-1', displayName: 'علي', phone: null, role: 'hall_worker', scopes: [], divisions: ['broiler', 'layer'], canSeeCost: true, canSeeAccounts: true, canSeeSales: true, invites: [], subscription: 'active', confirmedAt: 1 };
  const summary = {
    id: F7, kind: 'broiler', breed: null, status: 'active', version: 3, placed_on: BROILER.flock.placed_on, placed_count: BROILER.flock.placed_count, age_days_at_placement: 0, age_days: 20, days_since_placement: 21,
    dead_total: 30, culled_total: 2, live: 3968, live_start_today: 3972, mortality_pct: '0.64', feed_kg_total: '0.000', feed_days: 0, feed_span_days: 20, last_weight: null, fcr: null, today: null, eggs_today: null, hdep_today: null, rejects_pending: 2,
  };
  const broilerOverview = { today: BROILER.today, sites: [{ id: 's-1', name: BROILER.flock.site_name, division_id: 'd-1', kind: 'broiler', can_manage: true, halls: [{ id: H7, name: BROILER.flock.hall_name, capacity: 6000, version: 1, flock: summary }] }] };
  const layerOverview = () => {
    const overview = clone(EGGS.overview);
    overview.today = RL.today;
    overview.sites[0].halls = [{ id: RL.flock.hall_id, name: RL.flock.hall_name, capacity: 1000, version: 1, flock: clone(REAL.flock_summary_layer) }];
    return overview;
  };
  const calls = [];
  let overview = broilerOverview;
  globalThis.__dd = {
    session: { status: 'ready', workspace: ws, offline: false },
    userId: 'u-dd',
    toasts: [],
    call(name, args) {
      calls.push([name, args]);
      if (name === 'loadOverviewJson') return Promise.resolve(clone(typeof overview === 'function' ? overview() : overview));
      return new Promise(() => {});
    },
    async send() {
      return { kind: 'saved', version: 99 };
    },
  };
  let root = null;
  const mount = async (url, kind) => {
    loc.pathname = url;
    const container = globalThis.document.createElement('div');
    body().appendChild(container);
    root = m.createRoot(container);
    const prefix = kind === 'layer' ? '/layers/*' : '/broiler/*';
    m.flushSync(() => root.render(m.h(m.MemoryRouter, { initialEntries: [url] }, m.h(m.Routes, null, m.h(m.Route, { path: prefix, element: m.h(m.FarmRoutes, { kind }) })))));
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
  const shownKeys = () => m.shownStore.get().shown.map((entry) => entry.key);
  const copied = (flockId) => waitFor(async () => (await allCopies()).some((copy) => copy.key === m.keyOf(OWNER, 'hall_sheet', { p_flock: flockId })));
  const sheetRequests = () => server.requests.filter((request) => request.name === 'hall_sheet').length;
  const feedOpen = async () => {
    await click(byAction('sheet-feed')[0] ?? null);
    return dialogs()[0] ?? null;
  };
  try {
    m.followSession(ready('u-dd', 'org-1'));
    const URL7 = `/broiler/hall/${H7}`;
    const KEY7 = m.keyOf(OWNER, 'hall_sheet', { p_flock: F7 });

    // ب٠ مساء 03/12 والاتصال قائم: الورقة من الخادم ونسختها على الجهاز.
    clock(2026, 12, 3, 19, 0);
    connected(true);
    loc.pathname = URL7;
    const evening = await m.loadHallSheet(F7);
    t.same([evening.today, await copied(F7)], ['2026-12-03', true], 'ب ضابط: قراءة المساء من الخادم (يومها 03/12) ونسختها على الجهاز');

    // ب ضابط: صباح 04/12 والاتصال قائم — قراءة الخادم يومُها يومُه (03/12) ولو سبق يوم الجهاز: لا شيء يتغيّر.
    clock(2026, 12, 4, 7, 30);
    t.eq(m.localDay(), '2026-12-04', 'ب ضابط: يوم الجهاز 04/12/2026');
    await mount(URL7, 'broiler');
    const fromServer = [markedDay(), textOf('sheet-batch')?.split(' · ').at(-1) ?? null, shownKeys()];
    const serverDialog = await feedOpen();
    t.same(
      [...fromServer, titleOf(serverDialog)?.startsWith(`علف يوم ${m.fmtDay('2026-12-03')}`) ?? false],
      ['03/12', 'العمر اليوم 20', [], true],
      'ب ضابط: قراءة الخادم والجهاز يسبقه بيوم: المعلَّم 03/12 والعمر 20 و«علف» ليوم الخادم، ولا شيء من نسخة',
    );
    await unmount();

    // ب١ صباح 04/12 في القاعة بلا إشارة: الورقة نسخة المساء.
    connected(false);
    const before = sheetRequests();
    await mount(URL7, 'broiler');
    t.same([sheetRequests() - before, shownKeys()], [0, [KEY7]], 'ب ضابط: بلا اتصال الورقة نسخة الجهاز بلا طلب (المعروض من نسخة: الشريط)');
    t.same(
      [markedDay(), textOf('sheet-batch')?.split(' · ').at(-1) ?? null],
      ['04/12', 'العمر اليوم 21'],
      `ب١ نسخة المساء صباح 04/12: الصفّ المعلَّم «اليوم» يوم الجهاز (04/12) والعمر في الرأس عمره (21)؛ الآن ${JSON.stringify([markedDay(), textOf('sheet-batch')])}`,
    );

    // ب٢ زرّ الورقة الكبير «علف» ← كيس ← «احفظ … على الجهاز»: يُحفظ ليوم الجهاز ويُصرف له.
    const dialog = await feedOpen();
    const title = titleOf(dialog);
    t.ok(title?.startsWith(`علف يوم ${m.fmtDay('2026-12-04')} (العمر 21)`) ?? false, `ب٢ زرّ «علف» يفتح علف يوم الجهاز (04/12/2026، العمر 21)؛ فتح «${title}»`);
    await click(key(dialog, '1'));
    const button = byAction('feed-send', dialog ?? body())[0] ?? null;
    const label = button?.textContent ?? null;
    await click(button, 120);
    const pending = await m.pendingOps(await m.openOutbox(), stamp);
    const ops = pending.filter((op) => op.fn === 'send_flock_feed').map((op) => [op.day, op.payload.forDay, op.payload.qty]);
    t.same(ops, [['2026-12-04', '2026-12-04', '50.000']], `ب٢ علف هذا الصباح (زرّ «${label}») يُحفظ ليوم الجهاز ويُصرف له (for_day)؛ على الجهاز ${JSON.stringify(ops)}`);
    t.same([calls.filter(([name]) => name === 'send_flock_feed').length, server.calls('send_flock_feed')], [0, 0], 'ب٢ ضابط: بلا اتصال لا إرسال (الطابور وحده)');

    // ب٣ صفّ يوم الجهاز في وضع التعديل يُكتب له.
    await click(byAction('sheet-pencil')[0] ?? null, 30);
    const table = tableBy((caption) => caption === 'هلاكات قاعة (7)');
    const deviceRow = bodyRows(table).find((tr) => cells(tr)[1]?.startsWith('04/12')) ?? null;
    const feedCell = deviceRow ? (byAction('cell-feed', deviceRow)[0] ?? null) : null;
    await tap(feedCell);
    const second = dialogs()[0] ?? null;
    const closed = textOf('feed-closed', second ?? body());
    t.same(
      [titleOf(second)?.startsWith(`علف يوم ${m.fmtDay('2026-12-04')}`) ?? false, closed, byAction('feed-send', second ?? body()).length],
      [true, null, 1],
      `ب٣ صفّ يوم الجهاز (04/12) يُكتب له علف؛ الصفّ ${deviceRow ? 'موجود' : 'غائب'} وخانة العلف ${feedCell ? 'موجودة' : 'غائبة'}، و«${closed}»`,
    );
    await unmount();

    // ── ج: ورقة البيّاض الحقيقية ────────────────────────────────────────────────────────────────────────────────────────
    const URLL = `/layers/hall/${RL.flock.hall_id}`;
    const KEYL = m.keyOf(OWNER, 'hall_sheet', { p_flock: RL.flock.id });
    overview = layerOverview;
    clock(2026, 12, 3, 20, 0);
    connected(true);
    loc.pathname = URLL;
    const layerEvening = await m.loadHallSheet(RL.flock.id);
    t.same([layerEvening.today, layerEvening.through, await copied(RL.flock.id)], ['2026-12-03', '2026-12-03', true], 'ج ضابط: ورقة البيّاض الحقيقية من الخادم (يومها وآخر صفوفها 03/12) ونسختها على الجهاز');
    const december = () => tableBy((caption) => caption.startsWith('قاعة البيّاض') && caption.includes('2026-12'));
    const tail = (n) => bodyRows(december()).slice(-n).map(cells);

    // ج ضابط: بلا اتصال ويوم الجهاز يوم النسخة (03/12 مساءً): الورقة كما هي.
    connected(false);
    clock(2026, 12, 3, 21, 0);
    await mount(URLL, 'layer');
    t.same([shownKeys(), bodyRows(december()).length, markedDay()], [[KEYL], 4, '03/12'], 'ج ضابط: نسخةٌ يومها يوم الجهاز كما هي (رصيد سابق وثلاثة أيّام، والمعلَّم 03/12)');
    await unmount();

    // ج١ صباح 05/12 بلا اتصال: صفّا 04/12 و05/12 فارغان يكملان العمر، والمعلَّم 05/12.
    clock(2026, 12, 5, 8, 0);
    await mount(URLL, 'layer');
    const rows = tail(3);
    t.same(
      [rows.map((row) => row.slice(0, 2)), rows.slice(1).map((row) => row.slice(2).every((cell) => cell === '')), markedDay(), textOf('sheet-batch')?.split(' · ').at(-1) ?? null],
      [[['20', '03/12'], ['21', '04/12'], ['22', '05/12اليوم']], [true, true], '05/12', 'العمر اليوم 22'],
      `ج١ نسخة 03/12 صباح 05/12: صفّا 04/12 (21) و05/12 (22) فارغان بعد آخر صفّ، والمعلَّم 05/12 والعمر 22؛ آخر الصفوف الآن ${JSON.stringify(rows)}`,
    );
    const layerDialog = await feedOpen();
    t.same(
      [titleOf(layerDialog), textOf('feed-closed', layerDialog ?? body()), byAction('feed-send', layerDialog ?? body()).length],
      [`علف يوم ${m.fmtDay('2026-12-05')} (العمر 22)`, null, 1],
      `ج١ «علف» ليوم الجهاز بعمره ويُرسل؛ فتح «${titleOf(layerDialog)}»`,
    );
    await unmount();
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
    delete globalThis.__dd;
  }
}
