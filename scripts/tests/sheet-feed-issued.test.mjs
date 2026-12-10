// علف الجهاز الذي صُرف لا يُعدّ «على الجهاز» في ورقة القاعة (مراجعة «ع» أ، M2). علفٌ من الطابور خرج إلى الخادم فصُرف وضاع جوابه (مهلة على إشارة ضعيفة:
// الحالة unknown)، ثمّ قُرئت الورقة من الخادم وفيها صرفه بمعرّفه (issue_id = payload.issueId). كانت الورقة تعرفه بمعرّفه وتعدّه «على الجهاز» معاً: سطرٌ
// ثانٍ له تحت «ما أُرسل لهذا اليوم»، وملاحظة الخانة «على الجهاز»، و«عندك» ناقصاً منه مرّةً ثانية (الخادم أنقصه)، فيُقفل «أرسل» بـ«أكثر ممّا عندك»
// والرصيد يكفي — حتى رفعٍ تالٍ (لا مؤقّت له). وعلفٌ على الجهاز بمعرّفٍ ليس في الورقة يبقى «على الجهاز» كما كان (الضابط: الحكم بالمعرّف لا بالجملة).
// والجولة تحكم بمعرّفات ما حُفظ في الجلسة (fedStore) كما كانت: قراءة الحقول لا تحمل معرّفات الصرف.
// الصفحة الحقيقية (FarmRoutes) والطابور الحقيقيّ (saveRound وflush) على fake-indexeddb، وبدائل hall-sheet.test للقراءة (قراءة خادم).
import 'fake-indexeddb/auto';
import { build } from 'esbuild';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { descendants, fire, installDom, settle } from './dom.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const FIX = JSON.parse(readFileSync(path.join(ROOT, 'scripts', 'tests', 'fixtures', 'hall-sheet.hand.json'), 'utf8'));
const REAL_FLOCKS = JSON.stringify(path.join(ROOT, 'src', 'lib', 'repo', 'flocks.ts'));
const REAL_SHEET = JSON.stringify(path.join(ROOT, 'src', 'lib', 'repo', 'hallSheet.ts'));
const STUBS = {
  flocks: `export * from ${REAL_FLOCKS}; import { parseOverview as __parseOverview } from ${REAL_FLOCKS};
    export const loadOverviewJson = (...a) => globalThis.__fi.call('loadOverviewJson', a);
    export const loadOverview = async () => __parseOverview(await globalThis.__fi.call('loadOverviewJson', []));
    export const recordFlockWeight = (...a) => globalThis.__fi.call('record_flock_weight', a);
    export const flockDayTransport = { currentUserId: async () => globalThis.__fi.userId, send: (op) => globalThis.__fi.send(op), lookup: async () => null, reread: async () => null };`,
  hallSheet: `export * from ${REAL_SHEET}; import { parseHallSheet as __sheet, parseFeedSent as __sent } from ${REAL_SHEET};
    export const loadHallSheet = async (id) => __sheet(await globalThis.__fi.call('hall_sheet', [id]));
    export const sendFlockFeed = async (request) => __sent(await globalThis.__fi.call('send_flock_feed', [request]));
    export const voidSheetFeed = (...a) => globalThis.__fi.call('void_flock_issue', a);
    import * as __S from ${REAL_SHEET}; const __outcome = (answer) => (__S.rejectOutcome ? __S.rejectOutcome(answer) : answer);
    export const decideFlockReject = async (...a) => __outcome(await globalThis.__fi.call('decide_flock_reject', a));`,
  session: 'export const useSession = () => globalThis.__fi.session; export const sessionStore = { get: () => globalThis.__fi?.session ?? { status: "loading" } };',
  Toast: 'export const toast = (spec) => { globalThis.__fi.toasts.push(spec); }; export function Toaster() { return null; }',
  FlockCard: 'export default function FlockCard() { return null; }',
  hallsChunk: `import FlockPage, { HallPage } from './src/pages/farm/FlockPage.tsx';
    const nothing = () => null;
    export const loadHalls = () => Promise.resolve({ HallPage, FlockPage, FlockCard: nothing, Reminders: nothing, FlockEditDialog: nothing, RoundFeed: nothing });`,
};

async function screens() {
  const entry = [
    "export { createElement as h } from 'react';",
    "export { createRoot } from 'react-dom/client';",
    "export { flushSync } from 'react-dom';",
    "export { MemoryRouter, Routes, Route } from 'react-router-dom';",
    "export { default as FarmRoutes } from './src/pages/farm/FarmRoutes.tsx';",
    "export { onlineStore } from './src/lib/online.ts';",
    "export { openOutbox, pendingOps, saveRound, flush } from './src/lib/outbox/index.ts';",
    "export { UnknownOutcomeError } from './src/lib/errors.ts';",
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
    plugins: [
      {
        name: 'sheet-stubs',
        setup(b) {
          b.onResolve({ filter: /\/lib\/session$|\/lib\/repo\/flocks$|\/lib\/repo\/hallSheet$|\/Toast$|\/lib\/hallsChunk$|\/halls\/FlockCard$/ }, (args) => ({ path: args.path.split('/').at(-1), namespace: 'sheet-stub' }));
          b.onLoad({ filter: /.*/, namespace: 'sheet-stub' }, (args) => ({ contents: STUBS[args.path], resolveDir: ROOT, loader: 'js' }));
        },
      },
    ],
  });
  return import(`data:text/javascript;base64,${Buffer.from(result.outputFiles[0].text).toString('base64')}`);
}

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
const lines = (node) => (node ? descendants(node).filter((n) => n.localName === 'span' && !n.children.some((c) => c.localName === 'span')).map((n) => n.textContent) : null);
const cells = (tr) => (tr?.children ?? []).filter((c) => c.localName === 'td' || c.localName === 'th').map((c) => c.textContent);
const tableBy = (caption) => all().find((n) => n.localName === 'table' && n.children.some((c) => c.localName === 'caption' && c.textContent === caption)) ?? null;
const bodyRows = (table) => (table?.children.find((c) => c.localName === 'tbody')?.children ?? []).filter((c) => c.localName === 'tr');

export default async function (t) {
  const BROILER = FIX.hall_sheet.broiler;
  const TODAY = BROILER.today;
  const F7 = BROILER.flock.id;
  const H7 = BROILER.flock.hall_id;
  const line = BROILER.days.find((day) => day.on === TODAY).feed[0]; // الصرف الذي وصل الخادم: 300 كغم «علف نامي» بمعرّفه
  const restore = installDom();
  let root = null;
  try {
    const m = await screens();
    const ws = { userId: 'u-fi', orgId: 'org-1', orgName: 'مزرعة', memberId: 'mm-1', displayName: 'علي', phone: null, role: 'hall_worker', scopes: [], divisions: ['broiler', 'layer'], canSeeCost: true, canSeeAccounts: true, canSeeSales: true, invites: [], subscription: 'active', confirmedAt: 1 };
    const summary = {
      id: F7, kind: 'broiler', breed: null, status: 'active', version: 3, placed_on: BROILER.flock.placed_on, placed_count: BROILER.flock.placed_count, age_days_at_placement: 0, age_days: 20, days_since_placement: 21,
      dead_total: 30, culled_total: 2, live: 3968, live_start_today: 3972, mortality_pct: '0.64', feed_kg_total: '0.000', feed_days: 0, feed_span_days: 20, last_weight: null, fcr: null, today: null, eggs_today: null, hdep_today: null, rejects_pending: 2,
    };
    const overview = { today: TODAY, sites: [{ id: 's-1', name: BROILER.flock.site_name, division_id: 'd-1', kind: 'broiler', can_manage: true, halls: [{ id: H7, name: BROILER.flock.hall_name, capacity: 6000, version: 1, flock: summary }] }] };
    globalThis.__fi = {
      session: { status: 'ready', workspace: ws, offline: false },
      userId: 'u-fi',
      toasts: [],
      call(name) {
        if (name === 'loadOverviewJson') return Promise.resolve(clone(overview));
        if (name === 'hall_sheet') return Promise.resolve(clone(BROILER)); // الخادم: الصرف في يومه بمعرّفه، و«علف نامي» 850.5 بعده
        return new Promise(() => {});
      },
      async send() {
        return { kind: 'saved', version: 99 };
      },
    };

    // على الجهاز علفان لليوم: الأوّل (300 كغم) بمعرّف الصرف الذي في الورقة ارتفع وضاع جوابه (مهلة): unknown؛ والثاني (50 كغم) بمعرّفٍ ليس فيها لم يرتفع
    // بعد (الرفع يقف عند المجهول): pending.
    const stamp = { userId: 'u-fi', orgId: 'org-1', displayName: 'علي' };
    const db = await m.openOutbox();
    const OTHER = crypto.randomUUID();
    for (const [issueId, qty] of [
      [line.issue_id, line.qty],
      [OTHER, '50.000'],
    ]) {
      await m.saveRound(db, stamp, {
        fn: 'send_flock_feed',
        flockId: F7,
        day: TODAY,
        payload: { issueId, lineId: crypto.randomUUID(), itemId: line.item_id, qty, forDay: TODAY, itemName: line.item_name, baseUnit: 'kg' },
        baseVersion: null,
        clientRef: crypto.randomUUID(),
      });
    }
    await m.flush(db, stamp, {
      currentUserId: async () => 'u-fi',
      send: async () => {
        throw new m.UnknownOutcomeError('timeout');
      },
      lookup: async () => null,
    });
    const states = (await m.pendingOps(db, stamp)).map((op) => [op.fn, op.state, op.payload.issueId === line.issue_id ? 'في الورقة' : 'ليس فيها', op.payload.qty]);
    t.same(
      states,
      [
        ['send_flock_feed', 'unknown', 'في الورقة', '300.000'],
        ['send_flock_feed', 'pending', 'ليس فيها', '50.000'],
      ],
      'ضابط: على الجهاز علفان، المجهول بمعرّف الصرف الذي في الورقة والمنتظر بمعرّفٍ ليس فيها',
    );

    const container = globalThis.document.createElement('div');
    body().appendChild(container);
    root = m.createRoot(container);
    m.flushSync(() =>
      root.render(m.h(m.MemoryRouter, { initialEntries: [`/broiler/hall/${H7}`] }, m.h(m.Routes, null, m.h(m.Route, { path: '/broiler/*', element: m.h(m.FarmRoutes, { kind: 'broiler' }) })))),
    );
    await settle(90);
    m.onlineStore.set(true);
    await settle();

    // U4: خانة اليوم: «على الجهاز» للثاني وحده.
    const row = bodyRows(tableBy('هلاكات قاعة (7)')).find((tr) => cells(tr)[1]?.startsWith('03/12')) ?? null;
    const cell = row ? (byAction('cell-feed', row)[0]?.textContent ?? null) : null;
    t.eq(cell, '300على الجهاز: 50 كغم', `U4 خانة اليوم: الصرف الذي في الورقة رقمها (300)، و«على الجهاز» ما ليس فيها وحده (50)؛ الآن «${cell}»`);

    await click(byAction('sheet-feed')[0] ?? null);
    const dialog = dialogs()[0] ?? null;
    const sent = descendants(dialog ?? body()).filter((n) => n.localName === 'td' && n.textContent === line.item_name).length;
    // سطور «على الجهاز» (كلّ عملية سطر li بمعرّفها).
    const device = byAction('feed-device', dialog ?? body()).flatMap((list) => descendants(list).filter((n) => n.localName === 'li').map((n) => n.textContent));
    t.same(
      [sent, device.length, device[0]?.startsWith('على الجهاز: 50 كغم من «علف نامي»') ?? false],
      [1, 1, true],
      `U1 صرفٌ في «ما أُرسل لهذا اليوم» بمعرّفه لا يُعرض ثانيةً «على الجهاز»، وما ليس فيها يبقى؛ على الجهاز الآن ${JSON.stringify(device)}`,
    );
    const chip = byAction('feed-item', dialog ?? body()).find((n) => n.textContent.startsWith('علف نامي'))?.textContent ?? null;
    t.ok(chip?.startsWith('علف ناميعندك 800.5 كغم') ?? false, `U2 «عندك» كما قاله الخادم بعد الصرف (850.5) ناقصاً ما على الجهاز وليس فيها (50): 800.5، لا ناقصاً الصرف مرّةً ثانية؛ الآن «${chip}»`);
    // 600 كغم بالكيلو: يكفيها 800.5.
    const kg = descendants(dialog ?? body()).find((n) => n.getAttribute('role') === 'radio' && n.textContent === 'كغم') ?? null;
    await click(kg);
    for (const digit of ['6', '0', '0']) await click(key(dialog, digit), 5);
    const button = byAction('feed-send', dialog ?? body())[0] ?? null;
    t.same([button?.getAttribute('disabled') ?? null, lines(button)], [null, ['أرسل 600 كغم', 'من «علف نامي»']], `U3 «أرسل 600 كغم» مفتوح والرصيد يكفي؛ الآن ${JSON.stringify([button?.getAttribute('disabled') ?? null, lines(button)])}`);
  } finally {
    try {
      root?.unmount();
    } catch {
      /* بعد الفحص */
    }
    restore();
    delete globalThis.__fi;
  }
}
