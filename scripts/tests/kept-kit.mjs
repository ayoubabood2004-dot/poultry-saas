// عدّة فحوص نسخ القراءة على الجهاز (المرحلة ٣ «ن»): lib/repo الحقيقي على postgrest-js الحقيقي وخادم PostgREST مزيّف، والنسخ في fake-indexeddb.
// يستعملها kept-reads.test (المكتبة) وkept-screens.test (القشرة والصفحات). مو ملف فحص (ما ينتهي بـ.test.mjs).
import { build } from 'esbuild';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');

const CLIENT = `
import { PostgrestClient } from '@supabase/postgrest-js';
export async function getClient() {
  const rest = new PostgrestClient('http://fake.local/rest/v1', { fetch: (...a) => globalThis.__keptServer.fetch(...a) });
  return {
    auth: { getSession: async () => ({ data: { session: { user: { id: 'u-1' }, access_token: 'a' } }, error: null }), refreshSession: async () => ({ data: { session: {} }, error: null }) },
    from: (table) => rest.from(table),
    rpc: (fn, args) => rest.rpc(fn, args),
  };
}
export const STORED_SESSION = /^sb-.+-auth-token$/;
export function addAuthListener() { return () => {}; }
export async function dropClient() {}
`;

/** عميل supabase بديل لكلّ وحدة في lib/repo: postgrest-js الحقيقي على globalThis.__keptServer. */
export const clientPlugin = {
  name: 'kept-client',
  setup(b) {
    b.onResolve({ filter: /^\.\/client$/ }, (args) => (args.importer.includes(`${path.sep}lib${path.sep}repo${path.sep}`) ? { path: 'client', namespace: 'kept-client' } : undefined));
    b.onLoad({ filter: /.*/, namespace: 'kept-client' }, () => ({ contents: CLIENT, resolveDir: ROOT, loader: 'js' }));
  },
};

let bundles = 0;
/** حزمة واحدة من سطور التصدير (وحدات مشتركة بين ما تصدّره)، وكلّ نداء نسخة مستقلّة (عنوان data: آخر): قاعدة ونسخ وصاحب من جديد. */
export async function keptBundle(lines, { loader = 'ts', plugins = [] } = {}) {
  const result = await build({
    stdin: { contents: lines.join('\n'), resolveDir: ROOT, loader },
    bundle: true,
    write: false,
    format: 'esm',
    platform: 'node',
    target: 'node20',
    jsx: 'automatic',
    logLevel: 'silent',
    loader: { '.css': 'empty' },
    define: { 'import.meta.env.DEV': 'false', __APP_VERSION__: '"test"', 'process.env.NODE_ENV': '"production"' },
    plugins: [clientPlugin, ...plugins],
  });
  bundles += 1;
  return import(`data:text/javascript;base64,${Buffer.from(`${result.outputFiles[0].text}\n// ${bundles}`).toString('base64')}`);
}

export const json = (value, status = 200) => new Response(JSON.stringify(value), { status, headers: { 'content-type': 'application/json' } });

/**
 * خادم PostgREST مزيّف: دوالّ rpc بأجوبة، وجداول بصفوف وشروط eq؛ والوضع لكلّ طلب (modes بالدور ثمّ mode): ok، وfail (fetch يرمي)، وreject (P0001)،
 * وidentity (401)، وtable-reject (42501)، وgateway (502)، وhold (ينتظر حتى يُفلت من holds) وhold-fail (ينتظر ثمّ fetch يرمي). postgrest-js يعيد GET على fetch فاشل و503 ثلاث مرّات
 * (بانتظار 1+2+4 ثوانٍ)، فانقطاعٌ في قراءة جدول بوضع واحد يُكتب gateway.
 */
export function fakeServer() {
  const server = {
    requests: [],
    modes: [],
    mode: 'ok',
    holds: [],
    rpc: {
      site_hall_order: (body) => ({ site_id: body.p_site, site_name: 'حقل', can_arrange: true, halls: [{ id: 'h-1', name: 'قاعة 1' }] }),
      flocks_overview: () => ({ today: '2026-12-08', sites: [], feed_items: [] }),
      hall_sheet: (body) => ({ flock: { id: body.p_flock }, days: [], today: '2026-12-08' }),
    },
    tables: {
      cash_accounts: [{ id: 'b-1', name: 'الصندوق' }],
      transfers: [{ id: 'T', doc_no: 'TR-1', from_warehouse_id: 'w-1', to_warehouse_id: 'w-2', moved_on: '2026-12-08', status: 'posted', version: 3, note: null, posted_at: '2026-12-08T10:00:00Z', void_reason: null, created_at: '2026-12-08T09:00:00Z' }],
      transfer_lines: [{ doc_id: 'T', id: 'L1', line_no: 1, item_id: 'i-1', item_unit_id: null, unit_code: null, unit_label: 'كغم', qty_in_unit: '5.000', qty_base: '5.000', item: { name: 'ذرة', base_unit: 'kg' } }],
      items: [],
    },
    calls: (name) => server.requests.filter((request) => request.name === name).length,
    async fetch(url, init) {
      const u = new URL(String(url));
      const body = init.body ? JSON.parse(init.body) : null;
      const rpc = /\/rpc\/([a-z0-9_]+)$/.exec(u.pathname)?.[1] ?? null;
      const table = rpc ? null : /\/rest\/v1\/([a-z_]+)$/.exec(u.pathname)?.[1];
      server.requests.push({ name: rpc ?? table, body, query: decodeURIComponent(u.search) });
      const mode = server.modes.length > 0 ? server.modes.shift() : server.mode;
      if (mode === 'hold' || mode === 'hold-fail') await new Promise((resolve) => server.holds.push(resolve));
      if (mode === 'fail' || mode === 'hold-fail') throw new TypeError('Failed to fetch');
      if (mode === 'reject') return json({ code: 'P0001', message: 'site_not_found', hint: 'لا حقل بهذا المعرّف.', details: null }, 400);
      if (mode === 'identity') return json({ code: 'PGRST301', message: 'JWT expired', hint: null, details: null }, 401);
      if (mode === 'table-reject') return json({ code: '42501', message: 'permission denied for table', hint: null, details: null }, 403);
      if (mode === 'gateway') return json({ message: 'Bad gateway' }, 502);
      if (rpc) {
        const answer = server.rpc[rpc];
        if (!answer) return json({ code: 'PGRST202', message: `no function ${rpc}`, hint: null, details: null }, 404);
        return json(answer(body ?? {}));
      }
      let rows = server.tables[table] ?? [];
      for (const [key, value] of u.searchParams) {
        if (['select', 'order', 'limit', 'offset'].includes(key)) continue;
        if (value.startsWith('eq.')) rows = rows.filter((row) => String(row[key]) === value.slice(3));
        else if (value === 'is.null') rows = rows.filter((row) => row[key] === null || row[key] === undefined);
      }
      return json(rows);
    },
  };
  return server;
}

/** كلّ النسخ في القاعدة (بعد أن أنشأتها kept.ts؛ قبلها []). */
export const allCopies = () =>
  new Promise((resolve) => {
    const open = globalThis.indexedDB.open('poultry-reads');
    open.onupgradeneeded = () => open.transaction.abort();
    open.onerror = () => resolve([]);
    open.onsuccess = () => {
      const db = open.result;
      if (!db.objectStoreNames.contains('copies')) {
        db.close();
        resolve([]);
        return;
      }
      const request = db.transaction('copies', 'readonly').objectStore('copies').getAll();
      request.onsuccess = () => {
        db.close();
        resolve(request.result);
      };
      request.onerror = () => {
        db.close();
        resolve([]);
      };
    };
  });

export const keysOf = async () => (await allCopies()).map((copy) => copy.key).sort();
export const pause = (ms = 5) => new Promise((resolve) => setTimeout(resolve, ms));

export async function waitFor(check) {
  for (let i = 0; i < 400; i += 1) {
    if (await check()) return true;
    await pause();
  }
  return false;
}

export const outcome = (promise) =>
  promise.then(
    (value) => ({ ok: value }),
    (error) => ({ error: error?.name ?? String(error), code: error?.code ?? null, message: error?.message ?? null }),
  );

/** الحالة الجاهزة كما يكتبها متحكّم الجلسة (ما يقرؤه keptOwner منها: المستخدم والمنشأة). */
export const ready = (userId, orgId) => ({ status: 'ready', workspace: { userId, orgId }, offline: false });
