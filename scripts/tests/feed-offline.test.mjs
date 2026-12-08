// العلف على الجهاز من الطابور إلى الخادم (المرحلة ٣ «ع»، كلمة المالك 2026-12-08: «يُكتب ويُصرف لاحقاً»): الرافع الحقيقي (uploadRounds) بالناقل الحقيقي
// (repo/flocks.flockDayTransport على postgrest-js حقيقي وخادم PostgREST مزيّف) والطابور الحقيقي على fake-indexeddb، وfarmCopy وroundWindows الحقيقيان.
// A حُفظ: الطلب بمعاملات الإرسال المباشر حرفاً (feedArgs) ومرجعه معرّف العملية، والمستند في fedStore كالإرسال المباشر، والعملية خرجت، والنتيجة منشورة،
//   وورقة قاعته تُقرأ من جديد في الخلفية.
// B انقطاع: العملية باقية بمعرّفها مجهولة النتيجة بلا fedStore، والإعادة بالطلب نفسه حرفاً فتُحفظ مرّة.
// C لم يكفِ «رصيد العلف» وقت الوصول: إلى رفّ المراجعة برمزه وتلميح الخادم، بلا fedStore ولا قراءة ورقة، ولا يُعاد وحده.
// D withSaved: «عندك» ناقصاً ما صُرف بعد القراءة أيّاً كان يوم ورقته، وعلف اليوم في سطر يومه وحده، وما قبل القراءة ولحساب آخر لا يُنقص.
// E نافذة أخرى: مستند علف صُرف من طابورها يُحفظ في fedStore هنا (لا يبقى «على الجهاز» ولا «عندك» قبله)، والمستند بشكل غريب لا يُحفظ.
// F طريق الرفع (الرافع والناقل ونسخة الحقول والنوافذ الأخرى) لا يصل ملفّ الورقة (repo/hallSheet) ثابتاً ولا كسولاً: استيراده منه فصله حزمةً لحاله
//   تُذكر في جدول ما يُحمَّل مع صفحات القاعات في حزمة الإقلاع (ميزانية «ع» فيها صفر). سلك العلف وقراءة الورقة من repo/sheetFeed.
// كلّ حالة وحدها (رميٌ في واحدة فشلٌ لها ولا يُخفي ما بعدها)، وكلّها تفشل على الشفرة قبل «ع» (send_flock_feed لا يدخل الطابور أصلاً).
import 'fake-indexeddb/auto';
import { build } from 'esbuild';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');

const CLIENT = `
import { PostgrestClient } from '@supabase/postgrest-js';
export async function getClient() {
  const rest = new PostgrestClient('http://fake.local/rest/v1', { fetch: (...a) => globalThis.__feedServer.fetch(...a) });
  return {
    auth: { getSession: async () => ({ data: { session: { user: { id: 'user-ali' }, access_token: 'a' } }, error: null }), refreshSession: async () => ({ data: { session: {} }, error: null }) },
    from: (table) => rest.from(table),
    rpc: (fn, args) => rest.rpc(fn, args),
  };
}
export const STORED_SESSION = /^sb-.+-auth-token$/;
export function addAuthListener() { return () => {}; }
export async function dropClient() {}
`;

async function bundle() {
  const entry = [
    "export { uploadRounds, roundQueueStore, stampKey } from './src/lib/roundUploads.ts';",
    "export { openOutbox, saveRound, pendingOps, reviewEntries } from './src/lib/outbox/index.ts';",
    "export { fedStore, withSaved } from './src/lib/farmCopy.ts';",
    "export { flockDayTransport } from './src/lib/repo/flocks.ts';",
    "export { feedArgs, loadHallSheet } from './src/lib/repo/hallSheet.ts';",
    "export { listenOtherWindows } from './src/lib/roundWindows.ts';",
  ].join('\n');
  const result = await build({
    stdin: { contents: entry, resolveDir: ROOT, loader: 'ts' },
    bundle: true,
    write: false,
    format: 'esm',
    platform: 'node',
    target: 'node20',
    logLevel: 'silent',
    define: { 'import.meta.env.DEV': 'false', __APP_VERSION__: '"test"' },
    plugins: [
      {
        name: 'feed-client',
        setup(b) {
          b.onResolve({ filter: /^\.\/client$/ }, (args) => (args.importer.includes(`${path.sep}lib${path.sep}repo${path.sep}`) ? { path: 'client', namespace: 'feed-client' } : undefined));
          b.onLoad({ filter: /.*/, namespace: 'feed-client' }, () => ({ contents: CLIENT, resolveDir: ROOT, loader: 'js' }));
        },
      },
    ],
  });
  return import(`data:text/javascript;base64,${Buffer.from(result.outputFiles[0].text).toString('base64')}`);
}

const settle = async (rounds = 40) => {
  for (let i = 0; i < rounds; i += 1) await new Promise((resolve) => setTimeout(resolve, 0));
};

export default async function (t) {
  const savedNav = Object.getOwnPropertyDescriptor(globalThis, 'navigator');
  Object.defineProperty(globalThis, 'navigator', { value: { onLine: true }, configurable: true, writable: true });
  const other = typeof BroadcastChannel === 'undefined' ? null : new BroadcastChannel('poultry-round-uploads');
  try {
    const m = await bundle();
    const ALI = { userId: 'user-ali', orgId: 'org-1', displayName: 'علي' };
    const KEY = m.stampKey(ALI);
    const ITEM = '0d000000-0000-4000-8000-000000000001';
    const SHORT = 'لا يكفي «علف بادئ» في «رصيد العلف» اليوم: طلبت 50 كغم، وفيه 20 كغم.';
    const server = (globalThis.__feedServer = {
      mode: 'saved',
      bodies: [],
      async fetch(url, init) {
        const where = String(url);
        const body = init?.body ? JSON.parse(init.body) : null;
        server.bodies.push({ url: where, body });
        const reply = (json, status = 200) => new Response(JSON.stringify(json), { status, headers: { 'content-type': 'application/json' } });
        if (where.endsWith('/rpc/hall_sheet')) return reply({ status: 'not_a_sheet' });
        if (!where.endsWith('/rpc/send_flock_feed')) return reply({ code: 'PGRST202', message: 'unknown', hint: null, details: null }, 404);
        if (server.mode === 'network') throw new TypeError('Failed to fetch');
        if (server.mode === 'short') return reply({ code: 'P0001', message: 'insufficient_stock', hint: SHORT, details: null }, 400);
        return reply({
          status: 'saved',
          issue: { id: body.p_issue_id, qty: body.p_qty, unit: 'kg', doc_no: 'FI-2026-0501', for_day: body.p_for_day, item_id: body.p_item, issued_on: '2026-12-08', item_name: 'علف بادئ' },
          day: { on: body.p_for_day, feed_kg: '150.000' },
        });
      },
    });
    const loadTransport = async () => m.flockDayTransport;
    const id = (n, kind) => `${kind}000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
    const feedOp = (n, flockId, onDate) => ({
      fn: 'send_flock_feed',
      flockId,
      day: onDate,
      payload: { issueId: id(n, '0b'), lineId: id(n, '0c'), itemId: ITEM, qty: '50.000', forDay: onDate, itemName: 'علف بادئ', baseUnit: 'kg' },
      baseVersion: null,
      clientRef: id(n, '0a'),
    });
    const db = await m.openOutbox();
    const feedBodies = () => server.bodies.filter((entry) => entry.url.endsWith('/rpc/send_flock_feed'));
    const sheetReads = () => server.bodies.filter((entry) => entry.url.endsWith('/rpc/hall_sheet')).map((entry) => entry.body);
    const fedOf = (issueId) => m.fedStore.get().find((save) => save.id === issueId) ?? null;
    const section = async (name, body) => {
      try {
        await body();
      } catch (error) {
        t.ok(false, `${name} رمى: ${error?.message ?? error}`);
      }
    };

    // ── A: حُفظ ─────────────────────────────────────────────────────────────────────────────────────────────────────────
    await section('A', async () => {
      const op = await m.saveRound(db, ALI, feedOp(1, 'fl-a', '2026-12-06'));
      const seq = m.roundQueueStore.get().seq;
      const results = await m.uploadRounds(ALI, loadTransport);
      await settle();
      const [sent] = feedBodies();
      t.same(
        sent?.body,
        { ...m.feedArgs({ clientRef: op.id, issueId: op.payload.issueId, lineId: op.payload.lineId, flockId: 'fl-a', itemId: ITEM, qty: 50000n, forDay: '2026-12-06' }) },
        'A الطلب من الطابور بمعاملات الإرسال المباشر حرفاً (feedArgs)، ومرجعه معرّف العملية',
      );
      t.same(
        [sent?.body.p_client_ref, sent?.body.p_issue_id, sent?.body.p_line_id, sent?.body.p_qty, sent?.body.p_for_day],
        [op.id, id(1, '0b'), id(1, '0c'), '50.000', '2026-12-06'],
        'A المرجع والمعرّفات والكمية (ثلاث مراتب) ويوم الورقة كما حُفظت على الجهاز',
      );
      const result = results.find((entry) => entry.opId === op.id)?.result;
      t.same(
        [result?.kind, result?.version, result?.feed?.issue.docNo, result?.feed?.issue.id, result?.feed?.day.feedKg, (await m.pendingOps(db, ALI)).length],
        ['saved', null, 'FI-2026-0501', op.payload.issueId, 150000n, 0],
        'A حُفظ: المستند بمحلّله الحقيقي بلا نسخة، والعملية خرجت من الطابور',
      );
      const fed = fedOf(op.payload.issueId);
      t.same(
        fed && [fed.key, fed.flockId, fed.day, fed.itemId, fed.itemName, fed.qty, fed.unit, fed.dayKg],
        [KEY, 'fl-a', '2026-12-06', ITEM, 'علف بادئ', 50000n, 'kg', 150000n],
        'A المستند في fedStore كالإرسال المباشر (معرّفه معرّف الصرف، ويوم ورقته، ومجموع يومه)، فالجولة ونسخة الجهاز تعرضانه حتى تصل قراءة بعده',
      );
      const run = m.roundQueueStore.get().runs.at(-1);
      t.same(
        [m.roundQueueStore.get().seq > seq, run?.key, run?.results.map((entry) => [entry.fn, entry.opId, entry.result.kind])],
        [true, KEY, [['send_flock_feed', op.id, 'saved']]],
        'A النتيجة منشورة (الشاشات تقرأ الطابور والورقة من جديد)',
      );
      t.same(sheetReads(), [{ p_flock: 'fl-a' }], 'A ورقة القاعة تُقرأ من جديد في الخلفية مرّة');
      await m.loadHallSheet('fl-a').catch(() => null);
      t.same(sheetReads().at(-1), sheetReads()[0], 'A القراءة في الخلفية هي قراءة صفحة الورقة نفسها بمعاملاتها (فتقع على نسخة الجهاز نفسها)');
    });

    // ── B: انقطاع ثمّ الطلب نفسه ──────────────────────────────────────────────────────────────────────────────────────
    await section('B', async () => {
      server.bodies.length = 0;
      server.mode = 'network';
      const op = await m.saveRound(db, ALI, feedOp(2, 'fl-b', '2026-12-08'));
      await m.uploadRounds(ALI, loadTransport);
      await settle();
      const [kept] = await m.pendingOps(db, ALI);
      t.same(
        [kept?.id, kept?.state, kept?.attempts, fedOf(op.payload.issueId), sheetReads().length],
        [op.id, 'unknown', 1, null, 0],
        'B انقطاع: العملية باقية بمعرّفها مجهولة النتيجة، ولا مستند في fedStore ولا قراءة ورقة',
      );
      server.mode = 'saved';
      await m.uploadRounds(ALI, loadTransport);
      await settle();
      const [first, second] = feedBodies();
      t.same(
        [feedBodies().length, JSON.stringify(second?.body) === JSON.stringify(first?.body), second?.body.p_client_ref, (await m.pendingOps(db, ALI)).length, fedOf(op.payload.issueId)?.flockId],
        [2, true, op.id, 0, 'fl-b'],
        'B بعد الاتصال: الطلب نفسه حرفاً (المرجع والمعرّفات والكمية) فحُفظ مرّة وخرج، ومستنده في fedStore',
      );
    });

    // ── C: لم يكفِ الرصيد وقت الوصول ──────────────────────────────────────────────────────────────────────────────────
    await section('C', async () => {
      server.bodies.length = 0;
      server.mode = 'short';
      const op = await m.saveRound(db, ALI, feedOp(3, 'fl-c', '2026-12-08'));
      await m.uploadRounds(ALI, loadTransport);
      await settle();
      const shelf = await m.reviewEntries(db, ALI);
      t.same(
        [shelf.map((entry) => [entry.id, entry.reason, entry.hint, entry.op.fn, entry.op.payload.qty]), (await m.pendingOps(db, ALI)).length, fedOf(op.payload.issueId), sheetReads().length],
        [[[op.id, 'insufficient_stock', SHORT, 'send_flock_feed', '50.000']], 0, null, 0],
        'C لم يكفِ: إلى رفّ المراجعة برمزه وتلميح الخادم، بلا fedStore ولا قراءة ورقة',
      );
      server.mode = 'saved';
      await m.uploadRounds(ALI, loadTransport);
      await settle();
      t.same([feedBodies().length, (await m.reviewEntries(db, ALI)).length], [1, 1], 'C رفعٌ بعده لا يرسل ما في الرفّ');
    });

    // ── D: withSaved بما صُرف من الطابور ─────────────────────────────────────────────────────────────────────────────
    await section('D', async () => {
      const overview = {
        today: '2026-12-08',
        sites: [{ id: 's-1', halls: [{ id: 'h-a', flock: { id: 'fl-a', feed_today: [], feed_today_kg: null, last_feed_item_id: null } }, { id: 'h-b', flock: { id: 'fl-b', feed_today: [], feed_today_kg: null, last_feed_item_id: null } }] }],
        feed_items: [{ item_id: ITEM, name: 'علف بادئ', on_hand: '1000.000' }],
      };
      // مستندا علف من الطابور لحساب آخر بأرقام عدّاد صريحة (لا يعتمد على A وB): ورقة 06/12 وورقة اليوم.
      const KEY_D = 'user-d:org-1';
      const saved = (n, flockId, day, mark) => ({ id: id(n, '0b'), key: KEY_D, flockId, day, itemId: ITEM, itemName: 'علف بادئ', qty: 50000n, unit: 'kg', dayKg: 150000n, mark });
      const fed = [saved(21, 'fl-a', '2026-12-06', 1000), saved(22, 'fl-b', '2026-12-08', 1001)];
      const shown = m.withSaved(overview, KEY_D, 1000, [], fed);
      const flockOf = (flockId) => shown.sites[0].halls.find((hall) => hall.flock.id === flockId).flock;
      t.same(
        [shown.feed_items[0].on_hand, flockOf('fl-a').feed_today, flockOf('fl-b').feed_today.map((line) => [line.item_id, line.qty]), flockOf('fl-b').feed_today_kg],
        ['900.000', [], [[ITEM, '50.000']], '150.000'],
        'D «عندك» ناقصاً ما صُرف من الطابور لليومين (900 من 1,000)، وعلف اليوم في سطر يومه وحده (علف 06/12 لا يُعرض علفاً لليوم)',
      );
      t.same(m.withSaved(overview, KEY_D, 1002, [], fed).feed_items[0].on_hand, '1000.000', 'D قراءة بعد الصرف تحمله: لا يُنقص مرّتين');
      t.same(m.withSaved(overview, KEY, 1000, [], fed).feed_items[0].on_hand, '1000.000', 'D حساب آخر لا يُنقص بما صُرف لغيره');
    });

    // ── E: نافذة أخرى ─────────────────────────────────────────────────────────────────────────────────────────────────
    await section('E', async () => {
      if (!other) {
        t.ok(false, 'E BroadcastChannel غير موجود في node');
        return;
      }
      m.listenOtherWindows();
      const message = (n, qty) => ({
        stamp: ALI,
        results: [
          {
            flockId: `fl-e${n}`,
            day: '2026-12-08',
            opId: id(n, '0a'),
            fn: 'send_flock_feed',
            payload: { issueId: id(n, '0b'), lineId: id(n, '0c'), itemId: ITEM, qty: '25.000', forDay: '2026-12-08', itemName: 'علف بادئ', baseUnit: 'kg' },
            result: { kind: 'saved', version: null, feed: { issue: { id: id(n, '0b'), docNo: `FI-2026-05${n}`, itemId: ITEM, itemName: 'علف بادئ', qty, unit: 'kg', forDay: '2026-12-08', issuedOn: '2026-12-08' }, day: { on: '2026-12-08', feedKg: 25000n } } },
          },
        ],
      });
      other.postMessage(message(9, 25000n));
      await settle(60);
      const fed = fedOf(id(9, '0b'));
      t.same(fed && [fed.key, fed.flockId, fed.qty, fed.dayKg], [KEY, 'fl-e9', 25000n, 25000n], 'E علف صُرف من طابور نافذة أخرى في fedStore هنا');
      // المستند نفسه وكميته نصٌّ لا عدد (نافذة بحزمة أخرى أو رسالة غريبة): لا يُحفظ، فلا يُطرح نصٌّ من «عندك».
      other.postMessage(message(10, '25.000'));
      await settle(60);
      t.eq(fedOf(id(10, '0b')), null, 'E مستند كميته نصّاً لا يُحفظ');
    });

    // ── F: طريق الرفع لا يحمّل ملفّ الورقة ───────────────────────────────────────────────────────────────────────────────
    await section('F', async () => {
      const graph = await build({
        stdin: {
          contents: [
            "export { uploadRounds } from './src/lib/roundUploads.ts';",
            "export * from './src/lib/outbox/index.ts';",
            "export { fedStore, withSaved, rememberFed } from './src/lib/farmCopy.ts';",
            "export { listenOtherWindows } from './src/lib/roundWindows.ts';",
            "export { flockDayTransport } from './src/lib/repo/flocks.ts';",
          ].join('\n'),
          resolveDir: ROOT,
          loader: 'ts',
        },
        absWorkingDir: ROOT,
        bundle: true,
        write: false,
        metafile: true,
        format: 'esm',
        platform: 'node',
        packages: 'external',
        logLevel: 'silent',
        define: { 'import.meta.env.DEV': 'false', __APP_VERSION__: '"test"' },
      });
      const inputs = Object.keys(graph.metafile.inputs).map((file) => file.replaceAll('\\', '/'));
      t.same(
        [inputs.includes('src/lib/repo/flocks.ts'), inputs.includes('src/lib/repo/sheetFeed.ts'), inputs.filter((file) => /(^|\/)src\/lib\/repo\/hallSheet\.ts$/u.test(file))],
        [true, true, []],
        'F الرافع والناقل يصلان سلك العلف (sheetFeed) ولا يصلان ملفّ الورقة (hallSheet) ثابتاً ولا كسولاً',
      );
    });
  } finally {
    other?.close();
    delete globalThis.__feedServer;
    if (savedNav) Object.defineProperty(globalThis, 'navigator', savedNav);
    else delete globalThis.navigator;
  }
}
