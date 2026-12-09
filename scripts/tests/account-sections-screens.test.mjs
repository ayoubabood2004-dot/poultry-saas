// أقسام «الحسابات» كورقة المالك (عقد 0044، الشاشات) مرسومةً: react-dom/client الحقيقي على DOM صغير (dom.mjs) يرسم الصفحات الحقيقية من src/
// محزومة بـesbuild — شريط «الأقسام» في «خلاصة المال»، وصفحة القسم، وورقة الحساب ونوافذها، وكشف «صندوق الدولار» — وrepo/register وrepo/parties
// الحقيقيين (المحلّلات وبناء النداءات) على core بديل يسجّل كلّ نداء ويجيب بعيّنات العقد من fixtures/account-sections.mjs، والجلسة والتنبيه بديلان.
// كلّ مبلغ منتظر يُحسب هنا من العيّنة (حساب عشريّ مستقلّ)، وكلّ جملة منتظرة مكتوبة كما يقولها العقد، لا من دوالّ الشاشة. الحالات:
// H الشريط: ستّ بطاقات بالترتيب والسادسة معطّلة، والعدد والصافي لكلّ عملة منفصلاً والباقي، و«صندوق الدولار»، وخارج النطاق والمؤرشف، ولا شريط
//   لخادم قبل 0044 أو بلا قاعدة، والفشل يُقال؛
// S صفحة القسم: الأقراص، ومجاميع كلّ عملة، والجدول وروابطه، والبحث في الرابط وفي النداء، والصفّ يفتح الورقة برجوعه، و«حساب جديد» برصيده السابق؛
// W الورقة: الرأس والأزرار والرجوع، و«الحساب الكلي»، والأعمدة بترتيبها، والرصيد الجاري من الخادم في كلّ صفّ (لا جمع في الشاشة)، والباقي مظلّل بلا
//   مبلغ، والملغى مشطوب، والملاحظات، وسبب المنع؛
// L «سطر جديد»: القاعات بأرصدتها ومجموعها، والمعاينة = المبلغ محسوباً هنا، والنداء بوسائطه حرفاً، وتلميح الخادم عند الرفض ومرجع جديد بعده، وما لم
//   يخرج بالمعرّفات نفسها، والمجهول مجمَّد يعود بعد الإغلاق وإعادة التحميل ويُعاد بالوسائط نفسها، و«سُجّلت من قبل»؛ والعلف بالأكياس إلى المخزن،
//   والدولار بسعر الصرف؛
// D النوافذ: «سعّر»، و«رصيد سابق» بالدينار والدولار، و«قبض/صرف» بالدولار وبالدينار (نافذة القبض القائمة بدفتر القسم)، و«نقل»؛
// V «ألغِ» لكلّ نوع صفّ بدالّته ووسائطها؛ X كشف «صندوق الدولار» برصيده الجاري.
import { build } from 'esbuild';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import * as F from './fixtures/account-sections.mjs';
import { byAction, choose, clone, createEnv, descendants, fire, first, installDom, ROOT, SESSION, settle, tableOf, tablesIn, text, typeIn } from './money-b-dom.mjs';

const ERRORS = JSON.stringify(path.join(ROOT, 'src', 'lib', 'errors.ts'));
// core بديل لملفّات repo وحدها: call وsend من globalThis.__mb (كأداة money-b-dom)، والملفّ الحقيقي يبني الطلب ويقرأ الجواب.
const CORE = `import { RejectedError, ZeroRowsError } from ${ERRORS};
export const call = (fn, args) => globalThis.__mb.rpc(fn, args);
export const send = async (make) => ({ result: await make(globalThis.__mb.db()), wasOnline: true });
export const classifyPostgrest = (error) => new RejectedError(error.code ?? 'x', error.hint ?? null);
export const explained = async (error) => error;
export const updatedRows = () => { throw new ZeroRowsError(); };
export const authed = async () => ({ db: null });
export const unknownConstraint = () => '';`;
const STUBS = {
  core: CORE,
  session: 'export const useSession = () => globalThis.__mb.session; export const sessionStore = { get: () => globalThis.__mb?.session ?? { status: "loading" } };',
  Toast: 'export const toast = (spec) => { (globalThis.__mb.toasts ??= []).push(spec); }; export function Toaster() { return null; }',
};
const stubs = {
  name: 'acs-stubs',
  setup(b) {
    b.onResolve({ filter: /\/lib\/session$/ }, () => ({ path: 'session', namespace: 'acs-stub' }));
    b.onResolve({ filter: /\/Toast$/ }, () => ({ path: 'Toast', namespace: 'acs-stub' }));
    b.onResolve({ filter: /^\.\/core$/ }, (args) => (args.importer.replace(/\\/g, '/').includes('src/lib/repo/') ? { path: 'core', namespace: 'acs-stub' } : undefined));
    b.onLoad({ filter: /.*/, namespace: 'acs-stub' }, (args) => ({ contents: STUBS[args.path], resolveDir: ROOT, loader: 'js' }));
    b.onResolve({ filter: /\.css$/ }, () => ({ path: 'css', namespace: 'acs-css' }));
    b.onLoad({ filter: /.*/, namespace: 'acs-css' }, () => ({ contents: '', loader: 'js' }));
  },
};

async function bundle() {
  const entry = [
    "export { createElement as h } from 'react';",
    "export { createRoot } from 'react-dom/client';",
    "export { flushSync } from 'react-dom';",
    "export { MemoryRouter, Routes, Route, useLocation } from 'react-router-dom';",
    "export { default as MoneyHubPage } from './src/pages/accounts/money/MoneyHubPage.tsx';",
    "export { default as SectionPage } from './src/pages/accounts/sections/SectionPage.tsx';",
    "export { default as SheetPage } from './src/pages/accounts/sections/SheetPage.tsx';",
    "export { default as FxBoxPage } from './src/pages/accounts/sections/FxBoxPage.tsx';",
    "export { NetworkError, NotConnectedError, RejectedError, UnknownOutcomeError } from './src/lib/errors.ts';",
    "export { searchable } from './src/domain/normalize.ts';",
    "export { localDay } from './src/domain/dates.ts';",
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
    define: { 'import.meta.env.DEV': 'false', __APP_VERSION__: '"test"', 'process.env.NODE_ENV': '"production"' },
    plugins: [stubs],
  });
  return import(`data:text/javascript;base64,${Buffer.from(result.outputFiles[0].text).toString('base64')}`);
}

// ── حساب مستقلّ عن المصدر ────────────────────────────────────────────────────────────────────────────────────────
const { IDS } = F;
/** نصّ عشريّ ← عدد صحيح بمقياس. */
function units(value, scale) {
  const negative = String(value).startsWith('-');
  const [whole, fraction = ''] = (negative ? String(value).slice(1) : String(value)).split('.');
  if (fraction.length > scale) throw new Error(`scale ${value}`);
  const n = BigInt(`${whole}${fraction.padEnd(scale, '0')}`);
  return negative ? -n : n;
}
/** مبلغ العقد: round(العدد × السعر ÷ القاسم) نصف بعيداً عن الصفر، بالوحدة الصغرى (فلس للدينار الصحيح، وسنت). */
function contractAmount(qty, price, divisor, currency) {
  const product = units(qty, 3) * units(price, 4);
  const d = 10n ** 7n * BigInt(divisor);
  const round = (n) => (2n * n + d) / (2n * d);
  return currency === 'IQD' ? round(product) * 100n : round(product * 100n);
}
const group = (digits) => digits.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
/** المبلغ كما تعرضه الشاشة بعملته: الدينار صحيحاً بفواصل، والدولار بمرتبتين (بلا إشارة). */
const shown = (minor, currency) => {
  const abs = minor < 0n ? -minor : minor;
  if (currency === 'USD') return `${group((abs / 100n).toString())}.${(abs % 100n).toString().padStart(2, '0')}`;
  if (abs % 100n !== 0n) throw new Error(`dinar with fils ${minor}`);
  return group((abs / 100n).toString());
};
/** الرصيد في خلية: كلمة الجهة ثمّ الرقم (SideMoney)، والصفر «—». */
const sideCell = (balanceText, currency) => {
  const value = units(balanceText, 2);
  return value === 0n ? '—' : `${value > 0n ? 'لنا' : 'له'}${shown(value, currency)}`;
};
const day = (iso) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}`;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/u;
const NAMES = { chicks: 'حسابات الأفراخ', hatching_eggs: 'بيض التفقيس', table_eggs: 'بيض المائدة', feed: 'مواد العلف', medicine: 'الأدوية' };
const SECTIONS = ['chicks', 'hatching_eggs', 'table_eggs', 'feed', 'medicine'];
const sectionPath = (section) => `/accounts/sections/${section}`;
const sheetHref = (section, partyId, back) => `${sectionPath(section)}/${partyId}?${new URLSearchParams({ back }).toString()}`;
const TODAY = F.TODAY;

// ── أدوات DOM ──────────────────────────────────────────────────────────────────────────────────────────────────
const all = () => descendants(globalThis.document.body);
const dialogNode = () => all().find((n) => n.getAttribute('role') === 'dialog') ?? null;
const isOpen = () => dialogNode() !== null;
const dialogTitle = () => {
  const node = dialogNode();
  return node ? (descendants(node).find((n) => n.localName === 'h2')?.textContent ?? null) : null;
};
/** الخانة بعنوانها (label for) داخل النطاق. */
const labelled = (label, scope = dialogNode()) => {
  const nodes = descendants(scope);
  const tag = nodes.find((n) => n.localName === 'label' && n.textContent === label);
  const id = tag?.getAttribute('for');
  return id ? (nodes.find((n) => n.localName !== 'label' && n.getAttribute('id') === id) ?? null) : null;
};
const radio = (label, scope = dialogNode()) => descendants(scope).find((n) => n.getAttribute('role') === 'radio' && n.textContent === label) ?? null;
const buttonNamed = (label, scope = dialogNode()) => descendants(scope).find((n) => n.localName === 'button' && n.textContent === label) ?? null;
const alerts = (scope = dialogNode()) => descendants(scope).filter((n) => n.getAttribute('role') === 'alert').map((n) => n.textContent);
const press = async (node, init = {}) => {
  if (node) fire(node, 'click', { button: 0, ...init });
  await settle();
};
const submitDialog = async () => {
  const form = descendants(dialogNode()).find((n) => n.localName === 'form');
  if (form) fire(form, 'submit');
  await settle();
};
const headersOf = (table) => descendants(table).filter((n) => n.localName === 'th' && n.getAttribute('scope') === 'col').map((n) => n.textContent);
/** نصّ الملاحظة بلا أزرار الصفّ (سعّر وألغِ وسبب المنع في آخر الخلية). */
const noteOf = (cell) => {
  const actions = descendants(cell).find((n) => n.getAttribute('data-print') === 'hide');
  return actions ? cell.textContent.slice(0, cell.textContent.length - actions.textContent.length) : cell.textContent;
};
const struckIn = (cell) => descendants(cell).some((n) => n.localName === 's');
/** الخيار المختار كما يضعه React (selected على الخيار؛ الشجرة المصغّرة لا تعكسه على value القائمة). */
const picked = (select) => select?.options.find((option) => option.selected === true)?.getAttribute('value') ?? null;

export default async function (t) {
  const restoreDom = installDom();
  const saved = { session: Object.getOwnPropertyDescriptor(globalThis, 'sessionStorage'), local: Object.getOwnPropertyDescriptor(globalThis, 'localStorage') };
  const local = new Map();
  const tab = new Map();
  const storageOf = (map) => ({ getItem: (k) => (map.has(k) ? map.get(k) : null), setItem: (k, v) => map.set(k, String(v)), removeItem: (k) => map.delete(k), clear: () => map.clear() });
  Object.defineProperty(globalThis, 'localStorage', { value: storageOf(local), configurable: true, writable: true });
  Object.defineProperty(globalThis, 'sessionStorage', { value: storageOf(tab), configurable: true, writable: true });
  try {
    const m = await bundle();
    const env = createEnv(m);
    const step = async (name, fn) => {
      local.clear();
      tab.clear();
      try {
        await fn();
      } catch (error) {
        t.ok(false, `${name}: رمى ${error?.stack ?? error}`);
      }
      await env.unmount();
    };
    const toasts = () => globalThis.__mb?.toasts ?? [];
    const lastToast = () => toasts().at(-1) ?? null;
    const owner = SESSION('owner');
    const PENDING = (slot) => `accounts.sections.pending:${owner.workspace.userId}:${owner.workspace.orgId}:${slot}`;
    const ROUTES = [
      ['/accounts', m.MoneyHubPage],
      ['/accounts/fx-box', m.FxBoxPage],
      ['/accounts/sections/:section', m.SectionPage],
      ['/accounts/sections/:section/:partyId', m.SheetPage],
    ];
    const where = () => `${env.location()?.pathname ?? ''}${env.location()?.search ?? ''}`;
    const SHEETS = {
      [`${IDS.ali}|table_eggs`]: F.SHEET_IQD,
      [`${IDS.samir}|hatching_eggs`]: F.SHEET_USD,
      [`${IDS.noor}|feed`]: F.SHEET_FEED,
      [`${IDS.ali}|chicks`]: F.SHEET_CHICKS,
      [`${IDS.pharma}|medicine`]: F.SHEET_MEDICINE_USD,
    };
    const sheetRpc =
      (over = {}) =>
      (args) => {
        const sheet = over[`${args.p_party}|${args.p_section}`] ?? SHEETS[`${args.p_party}|${args.p_section}`];
        if (!sheet) throw new Error(`no sheet ${args.p_party} ${args.p_section}`);
        return clone(sheet);
      };
    const formRpc = (args) => clone(F.FORM[args.p_section]);
    const openSheet = async (partyId, section, rpc = {}, back = sectionPath(section)) => {
      env.fresh({ session: owner, rpc: { account_sheet: sheetRpc(), account_form_options: formRpc, ...rpc }, tables: F.SETUP_TABLES });
      await env.mount(sheetHref(section, partyId, back), ROUTES);
    };
    const sheetTable = () => tablesIn(globalThis.document.body)[0] ?? null;
    const rowsOf = () => tableOf(sheetTable()).rows;

    // ── H: شريط «الأقسام» في «خلاصة المال» ─────────────────────────────────────────────────────────────────────────
    await step('H strip', async () => {
      env.fresh({ session: owner, rpc: { account_sections: () => clone(F.SECTIONS_OVERVIEW) } });
      await env.mount('/accounts', ROUTES);
      t.same([env.calls('account_sections').length, env.calls('account_sections')[0]], [1, undefined], 'H1 قراءة واحدة: account_sections بلا وسائط');
      const cards = byAction('acs-card');
      t.same(
        cards.map((n) => [n.getAttribute('data-section'), n.localName]),
        [...SECTIONS.map((section) => [section, 'a']), ['sixth', 'div']],
        'H2 ستّ بطاقات بترتيب ورقة المالك: الخمس روابط والسادسة ليست رابطاً',
      );
      t.same(
        cards.slice(0, 5).map((n) => n.getAttribute('href')),
        SECTIONS.map(sectionPath),
        'H2 كلّ بطاقة تفتح قسمها',
      );
      const sixth = cards[5];
      t.same([sixth?.getAttribute('aria-disabled'), sixth?.hasAttribute('data-disabled'), sixth?.textContent], ['true', true, 'قسم سادس — يُحدَّد لاحقاً'], 'H3 السادسة «قسم سادس — يُحدَّد لاحقاً» معطّلة');
      t.same(cards.slice(0, 5).map((n) => n.children[0]?.textContent), SECTIONS.map((section) => NAMES[section]), 'H4 أسماء الأقسام كورقة المالك');
      t.same(byAction('acs-card-count').map((n) => n.textContent), ['3 حسابات', 'حسابان', 'حسابان', '4 حسابات', 'لا حساب بعد'], 'H5 عدد الحسابات بصيغته، والقسم الفارغ «لا حساب بعد»');
      const balances = cards.slice(0, 5).map((card) => byAction('acs-card-balance', card).map((n) => [n.getAttribute('data-currency'), n.textContent]));
      t.same(
        balances,
        [
          [['IQD', 'الصافي (دينار): لنا 1,500,000 دينار']],
          [
            ['IQD', 'الصافي (دينار): لنا 250,000 دينار'],
            ['USD', 'الصافي (دولار): لنا 2,300.00 دولار'],
          ],
          [['IQD', 'الصافي (دينار): لنا 770,000 دينار']],
          [['IQD', 'الصافي (دينار): له 8,750,000 دينار']],
          [['IQD', 'الصافي (دينار): صفر']],
        ],
        'H6 صافي كلّ عملة منفصلاً من الخادم (الدولار لا يُجمع مع الدينار)، و«له» للسالب',
      );
      t.same(
        cards.slice(0, 5).map((card) => byAction('acs-card-pending', card).map((n) => n.textContent)),
        [['باقٍ بلا سعر: سطران'], [], ['باقٍ بلا سعر: سطر واحد'], [], []],
        'H7 الباقي بلا سعر بعدد سطوره حيث يوجد',
      );
      const box = first('acs-fx-box');
      t.same([box?.getAttribute('href'), box?.textContent], ['/accounts/fx-box', '«صندوق الدولار»: 123.50 دولار'], 'H8 «صندوق الدولار» برصيده يفتح كشفه');
    });

    await step('H scope', async () => {
      const overview = clone(F.SECTIONS_OVERVIEW);
      overview.sections[2].in_scope = false;
      overview.sections[3].archived = true;
      env.fresh({ session: owner, rpc: { account_sections: () => overview } });
      await env.mount('/accounts', ROUTES);
      const cards = byAction('acs-card');
      t.same(
        [cards[2]?.localName, cards[2]?.getAttribute('aria-disabled'), cards[2]?.textContent.endsWith('دفتره لا يصل إليه حسابك'), cards[3]?.localName, cards[3]?.textContent.endsWith('الدفتر مؤرشف'), cards[0]?.localName],
        ['div', 'true', true, 'div', true, 'a'],
        'H9 قسمٌ دفتره لا يصل إليه الحساب (in_scope false) والدفتر المؤرشف بطاقتان معطّلتان بسببهما (بلا «نطاقك»: role-copy 0034)، والباقي روابط',
      );
    });

    for (const [label, error, expectStrip] of [
      ['PGRST202', () => new m.RejectedError('PGRST202', null), 'none'],
      ['42883', () => new m.RejectedError('42883', null), 'none'],
      ['not connected', () => new m.NotConnectedError(), 'none'],
      ['boom', () => new Error('boom'), 'failed'],
    ]) {
      await step(`H missing ${label}`, async () => {
        env.fresh({
          session: owner,
          rpc: {
            account_sections: () => {
              throw error();
            },
          },
        });
        await env.mount('/accounts', ROUTES);
        const heading = all().find((n) => n.localName === 'h1')?.textContent;
        if (expectStrip === 'none') t.same([byAction('acs-strip').length, byAction('acs-card').length, text().includes('تعذّر تحميل أقسام الحسابات'), heading], [0, 0, false, 'خلاصة المال'], `H10 ${label}: لا شريط ولا خطأ، و«خلاصة المال» كما كانت`);
        else t.same([byAction('acs-card').length, text().includes('تعذّر تحميل أقسام الحسابات'), heading], [0, true, 'خلاصة المال'], 'H10 فشل غير الغياب يُقال بـ«أعد المحاولة»');
      });
    }

    // ── S: صفحة القسم ──────────────────────────────────────────────────────────────────────────────────────────────
    const accountsRpc = (args) => clone(args.p_section === 'hatching_eggs' ? F.HATCHING_ACCOUNTS : F.TABLE_EGGS_ACCOUNTS);
    await step('S table_eggs', async () => {
      env.fresh({ session: owner, rpc: { section_accounts: accountsRpc }, tables: F.SETUP_TABLES });
      await env.mount('/accounts/sections/table_eggs', ROUTES);
      t.same(env.calls('section_accounts'), [{ p_section: 'table_eggs', p_search: null }], 'S1 section_accounts بالقسم وبلا بحث');
      t.eq(all().find((n) => n.localName === 'h1')?.textContent, 'بيض المائدة', 'S1 العنوان اسم القسم');
      const pills = byAction('acs-pill');
      t.same(
        pills.map((n) => [n.getAttribute('data-section'), n.localName, n.getAttribute('aria-current'), n.getAttribute('aria-disabled'), n.getAttribute('href')]),
        [
          ['chicks', 'a', null, null, sectionPath('chicks')],
          ['hatching_eggs', 'a', null, null, sectionPath('hatching_eggs')],
          ['table_eggs', 'span', 'page', null, null],
          ['feed', 'a', null, null, sectionPath('feed')],
          ['medicine', 'a', null, null, sectionPath('medicine')],
          ['sixth', 'span', null, 'true', null],
        ],
        'S2 الأقراص: الحاليّ مضاء بلا رابط، والسادس معطّل',
      );
      const totals = first('acs-totals');
      t.same(
        descendants(totals).filter((n) => n.getAttribute('data-currency')).map((n) => n.getAttribute('data-currency')),
        ['IQD'],
        'S3 عملة واحدة فيها حسابات: مجموع واحد',
      );
      t.same(
        descendants(totals).filter((n) => n.getAttribute('data-stat')).map((n) => [n.getAttribute('data-stat'), n.children[0]?.textContent, n.children[1]?.textContent]),
        [
          ['ours', 'لنا عندهم', shown(units(F.TABLE_EGGS_ACCOUNTS.totals.IQD.owed_to_us, 2), 'IQD')],
          ['theirs', 'لهم علينا', shown(units(F.TABLE_EGGS_ACCOUNTS.totals.IQD.owed_by_us, 2), 'IQD')],
          ['net', 'الصافي', sideCell(F.TABLE_EGGS_ACCOUNTS.totals.IQD.balance, 'IQD')],
        ],
        'S3 «لنا عندهم | لهم علينا | الصافي» من الخادم كما هي',
      );
      const table = tableOf(tablesIn(globalThis.document.body)[0]);
      t.same(table.headers, ['الاسم', 'العملة', 'الرصيد', 'آخر سطر', 'باقٍ'], 'S4 أعمدة الحسابات');
      t.same(
        table.body,
        [
          ['علي حسين0770 111 2233', 'دينار', sideCell('820000', 'IQD'), '05/12/2026', '1'],
          ['محلّ الأمانة (مؤرشفة)', 'دينار', sideCell('-50000', 'IQD'), '—', ''],
        ],
        'S4 الصفوف: الاسم والهاتف، والعملة، والرصيد بكلمته، وآخر سطر، والباقي؛ والمؤرشفة باسمها',
      );
      const back = sectionPath('table_eggs');
      t.same(byAction('acs-account').map((n) => n.getAttribute('href')), [sheetHref('table_eggs', IDS.ali, back), sheetHref('table_eggs', IDS.amana, back)], 'S5 الاسم يفتح الورقة برجوع القسم');
      // الصفّ كلّه يفتح الورقة (خلية العملة، لا الرابط).
      await press(table.rows[0]?.children[1]);
      t.eq(where(), sheetHref('table_eggs', IDS.ali, back), 'S6 الصفّ كلّه يفتح ورقة الحساب');
    });

    await step('S hatching two currencies', async () => {
      env.fresh({ session: owner, rpc: { section_accounts: accountsRpc }, tables: F.SETUP_TABLES });
      await env.mount('/accounts/sections/hatching_eggs', ROUTES);
      const totals = first('acs-totals');
      t.same(
        descendants(totals)
          .filter((n) => n.getAttribute('data-currency'))
          .map((group) => [group.getAttribute('data-currency'), descendants(group).filter((n) => n.getAttribute('data-stat')).map((n) => [n.children[0]?.textContent, n.children[1]?.textContent])]),
        [
          [
            'IQD',
            [
              ['لنا عندهم (دينار)', '250,000'],
              ['لهم علينا (دينار)', '0'],
              ['الصافي (دينار)', sideCell('250000', 'IQD')],
            ],
          ],
          [
            'USD',
            [
              ['لنا عندهم (دولار)', '2,300.00'],
              ['لهم علينا (دولار)', '0.00'],
              ['الصافي (دولار)', sideCell('2300.00', 'USD')],
            ],
          ],
        ],
        'S7 عملتان: مجموع لكلّ عملة منفصلاً بعنوانها، والدولار بمرتبتين',
      );
      t.same(
        tableOf(tablesIn(globalThis.document.body)[0]).body.map((row) => row.slice(1, 3)),
        [
          ['دولار', sideCell('2300.00', 'USD')],
          ['دينار', sideCell('250000', 'IQD')],
        ],
        'S7 كلّ حساب بعملته ورصيده بها',
      );
    });

    await step('S search', async () => {
      env.fresh({ session: owner, rpc: { section_accounts: accountsRpc }, tables: F.SETUP_TABLES });
      const q = 'علي';
      await env.mount(`/accounts/sections/table_eggs?${new URLSearchParams({ q: '0770' })}`, ROUTES);
      t.same([env.calls('section_accounts')[0], first('acs-search')?.value], [{ p_section: 'table_eggs', p_search: m.searchable('0770') }, '0770'], 'S8 البحث من الرابط: في الخانة وفي النداء');
      await typeIn(first('acs-search'), `  ${q} `);
      t.same([env.calls('section_accounts').at(-1), env.location()?.search], [{ p_section: 'table_eggs', p_search: m.searchable(q) }, `?${new URLSearchParams({ q: `  ${q} ` })}`], 'S8 الكتابة: الرابط (?q=) والنداء بالاسم المطبَّع');
      const back = `${sectionPath('table_eggs')}?${new URLSearchParams({ q })}`;
      t.eq(first('acs-account')?.getAttribute('href'), sheetHref('table_eggs', IDS.ali, back), 'S8 الرجوع من الورقة يعيد البحث');
    });

    await step('S new account', async () => {
      env.fresh({
        session: owner,
        rpc: { section_accounts: accountsRpc, open_account: (args) => F.accountOpened(args), record_opening_balance: (args) => F.cashOpened(args) },
        tables: F.SETUP_TABLES,
      });
      await env.mount('/accounts/sections/table_eggs', ROUTES);
      await press(first('acs-new-account'));
      t.eq(dialogTitle(), 'حساب جديد في «بيض المائدة»', 'S9 «حساب جديد» بالقسم');
      t.eq(radio('دولار'), null, 'S9 قسم بعملة واحدة: لا اختيار عملة');
      await submitDialog();
      t.same([alerts(), env.calls('open_account').length], [['اختر الجهة.'], 0], 'S9 بلا جهة: «اختر الجهة.» ولا نداء');
      await press(descendants(dialogNode()).find((n) => n.getAttribute('data-action') === 'pick-party' && n.textContent === 'علي حسين'));
      await typeIn(labelled('المبلغ (دينار)'), '25,000');
      await press(radio('له'));
      await submitDialog();
      const [opened] = env.calls('open_account');
      const [opening] = env.calls('record_opening_balance');
      t.same(opened, { p_client_ref: opened?.p_client_ref, p_party: IDS.ali, p_section: 'table_eggs', p_currency: 'IQD' }, 'S9 open_account بالجهة والقسم والعملة');
      t.same(
        opening,
        { p_id: opening?.p_id, p_party: IDS.ali, p_book: IDS.books.table_eggs, p_amount: '-25000', p_on_date: TODAY, p_client_ref: opening?.p_client_ref },
        'S9 ثمّ الرصيد السابق «له» بدفتر القسم موقَّعاً سالباً، بيوم الخادم (section_accounts.today، لا ساعة الجهاز)',
      );
      t.ok([opened?.p_client_ref, opening?.p_id, opening?.p_client_ref].every((id) => UUID.test(id ?? '')) && opening?.p_client_ref !== opened?.p_client_ref, 'S9 مراجع الجهاز ومعرّف القيد UUID، ولكلّ كتابة مرجعها');
      t.same([lastToast()?.title, where(), isOpen()], ['فُتح حساب «علي حسين»', sheetHref('table_eggs', IDS.ali, sectionPath('table_eggs')), false], 'S9 «فُتح» ثمّ ورقة الحساب برجوع القسم');
      t.eq(local.size, 0, 'S9 لا طلب معلَّق بعد جواب نهائي');
    });

    await step('S new account USD', async () => {
      env.fresh({ session: owner, rpc: { section_accounts: accountsRpc, open_account: (args) => F.accountOpened(args), record_fx_opening: (args) => F.fxOpened(args) }, tables: F.SETUP_TABLES });
      await env.mount('/accounts/sections/hatching_eggs', ROUTES);
      await press(first('acs-new-account'));
      await press(descendants(dialogNode()).find((n) => n.getAttribute('data-action') === 'pick-party' && n.textContent === 'سمير'));
      await press(radio('دولار'));
      await typeIn(labelled('المبلغ (دولار)'), '250.5');
      await submitDialog();
      const [opened] = env.calls('open_account');
      const [opening] = env.calls('record_fx_opening');
      t.same(
        [opened?.p_currency, opening],
        ['USD', { p_client_ref: opening?.p_client_ref, p_id: opening?.p_id, p_party: IDS.samir, p_section: 'hatching_eggs', p_amount: '250.5', p_on_date: TODAY }],
        'S10 حساب بالدولار ورصيده السابق «لنا» بـrecord_fx_opening بالقسم',
      );
      t.eq(env.calls('record_opening_balance').length, 0, 'S10 لا قيد دينار لحساب بالدولار');
    });

    // ── W: ورقة الحساب ─────────────────────────────────────────────────────────────────────────────────────────────
    await step('W sheet IQD', async () => {
      const back = `${sectionPath('table_eggs')}?${new URLSearchParams({ q: 'علي' })}`;
      await openSheet(IDS.ali, 'table_eggs', {}, back);
      t.same(env.calls('account_sheet'), [{ p_party: IDS.ali, p_section: 'table_eggs', p_from: null }], 'W1 account_sheet بالجهة والقسم من البداية');
      t.same(
        [all().find((n) => n.localName === 'h1')?.textContent, first('back')?.getAttribute('href'), first('back')?.textContent],
        ['حساب «علي حسين»', back, 'رجوع إلى «بيض المائدة»'],
        'W1 العنوان باسم الجهة، والرجوع إلى القسم ببحثه',
      );
      t.ok(text().includes('في «بيض المائدة»، بالدينار'), 'W1 القسم والعملة تحت العنوان');
      t.same(
        ['acs-new-line', 'acs-receive', 'acs-pay', 'acs-opening', 'acs-transfer'].map((name) => byAction(name).length),
        [1, 1, 1, 0, 1],
        'W2 «سطر جديد» و«قبض» و«صرف» و«نقل»، و«رصيد سابق» غائب ما دام موجوداً',
      );
      const total = first('acs-total');
      t.eq(first('acs-total-balance', total)?.textContent, 'لنا 820,000 دينار', 'W3 «الحساب الكلي»: الرصيد بكلمته من الخادم');
      t.same(
        descendants(first('acs-total-stats')).filter((n) => n.getAttribute('data-stat')).map((n) => [n.getAttribute('data-stat'), n.children[0]?.textContent, n.children[1]?.textContent]),
        [
          ['debit', 'مجموع «لنا»', `${shown(units(F.SHEET_IQD.summary.debit, 2), 'IQD')} دينار`],
          ['credit', 'مجموع «له»', `${shown(units(F.SHEET_IQD.summary.credit, 2), 'IQD')} دينار`],
          ['pending', 'الباقي بلا سعر', 'سطر واحد: 5 كراتين'],
        ],
        'W3 مجموع «لنا» و«له» والباقي بعدد سطوره وكميته',
      );
      t.eq(all().find((n) => (n.getAttribute('class') ?? '').split(/\s+/u).includes('ofc-band'))?.textContent, 'السيد: علي حسين', 'W4 الجدول «السيد: …»');
      t.same(headersOf(sheetTable()), ['ت', 'لنا (دينار)', 'له (دينار)', 'الرصيد (دينار)', 'العدد/السعر', 'التاريخ', 'الملاحظات'], 'W4 الأعمدة بترتيب ورقة المالك');
      const rows = rowsOf();
      const sheet = F.SHEET_IQD;
      t.same(
        rows.map((tr) => tr.children.slice(0, 6).map((td) => td.textContent)),
        [
          ['1', '500,000', '', sideCell(sheet.rows[0].balance, 'IQD'), '', '20/11/2026'],
          ['2', '720,000', '', sideCell(sheet.rows[1].balance, 'IQD'), '10 كراتين × 72,000 دينار للكارتون', '29/11/2026'],
          ['3', '', '300,000', sideCell(sheet.rows[2].balance, 'IQD'), '', '02/12/2026'],
          ['4', '144,000', '', sideCell(sheet.rows[3].balance, 'IQD'), 'كارتونان × 72,000 دينار للكارتون', '03/12/2026'],
          ['5', '', '', sideCell(sheet.rows[4].balance, 'IQD'), '5 كراتين — بلا سعر', '04/12/2026'],
          ['6', '', '144,000', sideCell(sheet.rows[5].balance, 'IQD'), 'كارتونان × 72,000 دينار للكارتون', '05/12/2026'],
          ['7', '', '100,000', sideCell(sheet.rows[6].balance, 'IQD'), '', '05/12/2026'],
        ],
        'W5 كلّ صفّ: «لنا» أو «له» بمبلغه، والرصيد الجاري من الخادم بكلمته، والعدد × السعر، والتاريخ؛ والباقي بلا مبلغ',
      );
      t.same(rows.map((tr) => tr.getAttribute('data-tone')), [null, null, null, null, 'warn', null, null], 'W6 صفّ الباقي وحده مظلّل');
      t.same(
        rows.map((tr) => [1, 4].map((index) => struckIn(tr.children[index]))),
        [
          [false, false],
          [false, false],
          [false, false],
          [true, true],
          [false, false],
          [false, false],
          [false, false],
        ],
        'W7 الملغى وحده مشطوب (المبلغ والعدد)، وصفّ إلغائه لا',
      );
      t.same(
        rows.map((tr) => noteOf(tr.children[6])),
        [
          'الرصيد عند بداية التعامل',
          'من «قاعة 1» 6 كراتين، «قاعة 2» 4 كراتين، سُعِّر يوم 01/12/2026، تسليم السيارة الأولى',
          'RC-2026-0012 — قبض في «الصندوق الرئيسي»',
          'من «قاعة 2» كارتونان (أُلغي: خطأ في العدد)',
          'من «قاعة 1» 5 كراتين، باقٍ — يُسعَّر لاحقاً',
          'إلغاء: من «قاعة 2» كارتونان — السبب: خطأ في العدد',
          'نقل إلى «سمير» في «حسابات الأفراخ» (OF-2026-0003)، تسوية بين الحسابين',
        ],
        'W8 الملاحظات تُبنى من بيانات الصفّ: القاعات بكراتينها، والسند وصندوقه، والملغى وإلغاؤه بسببه، والباقي، والنقل، ثمّ ملاحظة المستخدم',
      );
      t.same(
        rows.map((tr) => [byAction('acs-price', tr).length, byAction('acs-void', tr).length]),
        [
          [0, 1],
          [0, 1],
          [0, 1],
          [0, 0],
          [1, 1],
          [0, 0],
          [0, 1],
        ],
        'W9 «سعّر» للباقي وحده، و«ألغِ» لكلّ حيّ (لا للملغى ولا لإلغائه)',
      );
    });

    await step('W balance from server', async () => {
      // رصيدٌ لا يساوي ما قبله + «لنا» − «له»: الشاشة تعرض رصيد الخادم كما هو (لا جمع في الشاشة).
      const tampered = clone(F.SHEET_IQD);
      tampered.rows[2].balance = '999000';
      await openSheet(IDS.ali, 'table_eggs', { account_sheet: () => clone(tampered) });
      t.same(rowsOf().map((tr) => tr.children[3]?.textContent), tampered.rows.map((row) => sideCell(row.balance, 'IQD')), 'W10 رصيد كلّ صفّ من الخادم حرفاً، ولو خالف الجمع');
    });

    await step('W sheet USD', async () => {
      await openSheet(IDS.samir, 'hatching_eggs');
      t.same(headersOf(sheetTable()).slice(1, 4), ['لنا (دولار)', 'له (دولار)', 'الرصيد (دولار)'], 'W11 أعمدة المال بالدولار');
      t.eq(first('acs-total-balance')?.textContent, 'لنا 2,300.00 دولار', 'W11 الرصيد بالدولار بمرتبتين');
      t.same(
        descendants(first('acs-total-stats')).filter((n) => n.getAttribute('data-stat')).map((n) => [n.getAttribute('data-stat'), n.children[1]?.textContent]),
        [
          ['debit', '2,800.00 دولار'],
          ['credit', '500.00 دولار'],
          ['pending', 'لا شيء'],
          ['converted', 'لنا 2,628,000 دينار'],
        ],
        'W11 «بالدينار» لما له سعر صرف، بكلمته كالرصيد (UI-P5)',
      );
      t.eq(first('acs-total-unrated')?.textContent, 'سطران بلا سعر صرف', 'W11 وعدد ما بلا سعر صرف');
      t.same(
        rowsOf().map((tr) => [tr.children[1]?.textContent, tr.children[2]?.textContent, tr.children[3]?.textContent, noteOf(tr.children[6])]),
        [
          ['1,000.00', '', sideCell('1000.00', 'USD'), 'الرصيد عند بداية التعامل، بلا سعر صرف'],
          ['1,800.00', '', sideCell('2800.00', 'USD'), 'من «قاعة 3» 20 كارتوناً، سعر الصرف 1,460، بالدينار 2,628,000'],
          ['', '500.00', sideCell('2300.00', 'USD'), 'UR-2026-0001 — قبض في «صندوق الدولار»، بلا سعر صرف'],
        ],
        'W11 صفوف الدولار بسعر الصرف و«بالدينار» في ملاحظتها',
      );
    });

    await step('W sheet feed', async () => {
      await openSheet(IDS.noor, 'feed');
      t.same([byAction('acs-opening').length, first('acs-total-balance')?.textContent], [1, 'له 1,800,000 دينار'], 'W12 بلا رصيد سابق: «رصيد سابق» ظاهر، والرصيد «له»');
      const rows = rowsOf();
      t.same(
        [noteOf(rows[0].children[6]), rows[0].children[4]?.textContent, rows[2].children[4]?.textContent],
        ['ذرة صفراء، دخل مخزن «مخزن المواد» بالاستلام GR-2026-0007، وصل رقم 55', '20 كيساً × 125,000 دينار للكيس', '1,000 كغم × 300 دينار للكيلو'],
        'W12 المادّة و«دخل مخزن …» برقم الاستلام، والأكياس والكيلو بأسعارهما',
      );
      t.same(
        [byAction('acs-void', rows[2]).length, first('acs-void-block', rows[2])?.textContent],
        [0, 'لا يُلغى هنا: يومه في فترة مقفلة.'],
        'W13 سطر يومه في فترة مقفلة: سبب المنع بدل «ألغِ»',
      );
    });

    await step('W fallback back and archived', async () => {
      const archived = clone(F.SHEET_CHICKS);
      archived.party.archived = true;
      env.fresh({ session: owner, rpc: { account_sheet: () => archived } });
      await env.mount(`/accounts/sections/chicks/${IDS.ali}?back=${encodeURIComponent('https://evil.example/x')}`, ROUTES);
      t.same(
        [
          first('back')?.getAttribute('href'),
          text().includes('الجهة مؤرشفة: تقبل القبض والصرف والإلغاء، ولا يُكتب لها سطر ولا رصيد سابق ولا نقل حتى تُعاد.'),
          text().includes('لا سطر في هذا الحساب.'),
          text().includes('أضف أوّل سطر بـ«سطر جديد».'),
        ],
        [sectionPath('chicks'), true, true, false],
        'W14 رجوع غريب يصير القسم، والجهة المؤرشفة تُقال بما تقبله، وورقتها الفارغة لا تدلّ على «سطر جديد» الغائب (UI-P2)',
      );
      await env.unmount();
      await openSheet(IDS.ali, 'chicks');
      t.same([text().includes('لا سطر في هذا الحساب بعد. أضف أوّل سطر بـ«سطر جديد».'), byAction('acs-new-line').length], [true, 1], 'W14 والورقة الفارغة لجهة قائمة تقول كيف تبدأ');
    });

    await step('W missing', async () => {
      env.fresh({
        session: owner,
        rpc: {
          account_sheet: () => {
            throw new m.RejectedError('PGRST202', null);
          },
        },
      });
      await env.mount(sheetHref('table_eggs', IDS.ali, sectionPath('table_eggs')), ROUTES);
      t.same([text().includes('أقسام الحسابات لم تُفعَّل على الخادم بعد'), tablesIn(globalThis.document.body).length], [true, 0], 'W15 خادم قبل 0044: جملة بدل «تعذّر»');
    });

    // ── L: «سطر جديد» ─────────────────────────────────────────────────────────────────────────────────────────────
    const fillEggs = async () => {
      const [hall1, hall2] = byAction('acs-line-hall');
      await typeIn(labelled('كراتين', hall1), '\u{0666}');
      await typeIn(labelled('كراتين', hall2), '3');
      await typeIn(labelled('طبقات', hall2), '12');
    };
    const tableEggsLine = (args, price) => ({
      p_client_ref: args?.p_client_ref,
      p_id: args?.p_id,
      p_party: IDS.ali,
      p_section: 'table_eggs',
      p_direction: 1,
      p_on_date: TODAY,
      p_qty: '3600',
      p_qty_unit: 'egg',
      p_price: price,
      p_amount: null,
      p_rate: null,
      p_item: null,
      p_store: false,
      p_warehouse: null,
      p_halls: [
        { flock: IDS.flocks[0], eggs: 2160 },
        { flock: IDS.flocks[1], eggs: 1440 },
      ],
      p_note: null,
      p_receipt_id: null,
      p_receipt_line_id: null,
      p_currency: 'IQD',
    });

    await step('L table eggs', async () => {
      await openSheet(IDS.ali, 'table_eggs', { record_account_line: (args) => F.lineSaved(args) });
      await press(first('acs-new-line'));
      t.same([dialogTitle(), env.calls('account_form_options')], ['سطر جديد — بيض المائدة', [{ p_section: 'table_eggs', p_on: TODAY }]], 'L1 النافذة بقسمها، وخياراتها ليوم السطر (يوم الخادم افتراضاً)');
      t.eq(radio('له'), null, 'L1 بيض المائدة «لنا» وحده: لا اختيار جهة');
      const halls = byAction('acs-line-hall');
      t.same(
        halls.map((card) => [card.getAttribute('data-flock'), card.children[0]?.textContent, card.children[1]?.textContent]),
        [
          [IDS.flocks[0], 'قاعة 1 — حقل البيض', 'الرصيد الآن: 15 كارتوناً'],
          [IDS.flocks[1], 'قاعة 2 — حقل البيض', 'الرصيد الآن: سالب طبقة واحدة'],
        ],
        'L2 القاعات بوجباتها القائمة يوم السطر ورصيد بيض كلّ واحدة (والسالب يُقال)',
      );
      await submitDialog();
      t.same([alerts(), env.calls('record_account_line').length], [['اختر القاعة التي خرج منها البيض، وكراتين كلّ قاعة.'], 0], 'L3 بلا قاعة: الجملة ولا نداء');
      await fillEggs();
      t.eq(labelled('كراتين', halls[0])?.value, '6', 'L3 الأرقام الشرقية تنقلب لحظة الكتابة');
      t.eq(first('acs-line-halls-total')?.textContent, 'المجموع: 10 كراتين', 'L3 مجموع القاعات (12 طبقة تُحمل كارتوناً)');
      t.eq(first('acs-line-preview')?.textContent, 'لنا «علي حسين» في «بيض المائدة» يوم 06/12/2026: 10 كراتين — باقٍ يُسعَّر لاحقاً.', 'L4 بلا سعر: «باقٍ يُسعَّر لاحقاً»');
      await typeIn(labelled('السعر (دينار للكارتون)'), '72,000');
      const amount = contractAmount('3600', '72000', 360, 'IQD');
      t.eq(first('acs-line-preview')?.textContent, `لنا «علي حسين» في «بيض المائدة» يوم 06/12/2026: 10 كراتين × 72,000 دينار للكارتون = ${shown(amount, 'IQD')} دينار.`, 'L4 المعاينة: المبلغ = العدد × السعر ÷ 360 محسوباً هنا');
      await submitDialog();
      const [args] = env.calls('record_account_line');
      t.same(args, tableEggsLine(args, '72000'), 'L5 record_account_line بوسائط العقد حرفاً: البيض بالقاعات، والسعر للكارتون، بلا مبلغ ولا مخزن');
      t.ok(UUID.test(args?.p_client_ref ?? '') && UUID.test(args?.p_id ?? '') && args.p_client_ref !== args.p_id, 'L5 المرجع ومعرّف السطر مولودان في الجهاز');
      t.same([isOpen(), lastToast()?.title, env.calls('account_sheet').length, local.size], [false, 'حُفظ السطر', 2, 0], 'L5 حُفظ: النافذة تُغلق وتُقرأ الورقة من جديد، ولا طلب معلَّق');
    });

    await step('L rejected with hint', async () => {
      const hint = 'الوجبة «قاعة 2» لم تكن قائمة يوم السطر.';
      let calls = 0;
      await openSheet(IDS.ali, 'table_eggs', {
        record_account_line: (args) => {
          calls += 1;
          if (calls === 1) throw new m.RejectedError('flock_not_open', hint);
          return F.lineSaved(args);
        },
      });
      await press(first('acs-new-line'));
      await fillEggs();
      await submitDialog();
      t.same([dialogTitle(), text().includes('الخادم رفض العملية'), text().includes(hint), local.size], ['سطر جديد — بيض المائدة', true, true, 0], 'L6 الرفض بتلميح الخادم في النافذة، والطلب لا يبقى معلَّقاً');
      await submitDialog();
      const [first_, second] = env.calls('record_account_line');
      t.ok(Boolean(second) && second.p_client_ref !== first_.p_client_ref && second.p_id !== first_.p_id, 'L6 بعد الرفض الأكيد: مرجع ومعرّف جديدان');
      t.same(second, tableEggsLine(second, null), 'L6 والإعادة بالسطر نفسه');
    });

    await step('L network keeps ids', async () => {
      let calls = 0;
      await openSheet(IDS.ali, 'table_eggs', {
        record_account_line: (args) => {
          calls += 1;
          if (calls === 1) throw new m.NetworkError();
          return F.lineSaved(args);
        },
      });
      await press(first('acs-new-line'));
      await fillEggs();
      await submitDialog();
      t.same([text().includes('تعذّر الوصول إلى الخادم'), local.size], [true, 0], 'L7 لم يخرج الطلب: يُقال، ولا يبقى معلَّقاً');
      await submitDialog();
      const [a, b] = env.calls('record_account_line');
      t.same([b?.p_client_ref, b?.p_id], [a?.p_client_ref, a?.p_id], 'L7 الإعادة بالمرجع والمعرّف نفسيهما');
      t.eq(lastToast()?.title, 'حُفظ السطر', 'L7 ثمّ حُفظ');
    });

    await step('L unknown outcome', async () => {
      let mode = 'unknown';
      await openSheet(IDS.ali, 'table_eggs', {
        record_account_line: (args) => {
          if (mode === 'unknown') throw new m.UnknownOutcomeError();
          if (mode === 'recorded') throw new m.RejectedError('ref_reused', null);
          return F.lineSaved(args);
        },
      });
      await press(first('acs-new-line'));
      await fillEggs();
      await typeIn(labelled('السعر (دينار للكارتون)'), '72000');
      await submitDialog();
      const [sent] = env.calls('record_account_line');
      const key = PENDING(`line:${IDS.ali}:table_eggs`);
      const stored = JSON.parse(local.get(key) ?? 'null');
      t.same([stored?.fn, stored?.args], ['record_account_line', sent], 'L8 نتيجة مجهولة: الطلب محفوظ بدالّته ووسائطه كما أُرسلت (المرجع والمعرّف فيها)');
      t.same(
        [byAction('acs-retry').length, text().includes('لم تُعرف نتيجة المحاولة السابقة'), text().includes('10 كراتين × 72,000 دينار للكارتون'), text().includes('نتيجة العملية غير معروفة')],
        [1, true, true, true],
        'L8 النافذة مجمَّدة: جملة الطلب كما أُرسل و«أعد المحاولة» وحدها',
      );
      await press(buttonNamed('لاحقاً'));
      t.same([isOpen(), local.has(key)], [false, true], 'L9 «لاحقاً» تغلقها ويبقى الطلب محفوظاً');
      // إعادة تحميل الصفحة: ذاكرة الشاشة تضيع والطلب في التخزين.
      await env.unmount();
      await openSheet(IDS.ali, 'table_eggs', {
        record_account_line: (args) => {
          if (mode === 'recorded') throw new m.RejectedError('ref_reused', null);
          return F.lineSaved(args);
        },
      });
      local.set(key, JSON.stringify(stored));
      await press(first('acs-new-line'));
      t.same([dialogTitle(), byAction('acs-retry').length, byAction('acs-line-save').length], ['سطر جديد — بيض المائدة', 1, 0], 'L9 بعد إعادة التحميل تعود النافذة مجمَّدة بلا نموذج');
      mode = 'saved';
      await press(first('acs-retry'));
      t.same(env.calls('record_account_line'), [sent], 'L10 الإعادة بالوسائط نفسها حرفاً (المرجع والمعرّف)');
      t.same([isOpen(), lastToast()?.title, local.has(key)], [false, 'حُفظ السطر', false], 'L10 حُفظ: يُمحى الطلب وتُغلق النافذة');
    });

    await step('L recorded before', async () => {
      await openSheet(IDS.ali, 'table_eggs', {
        record_account_line: () => {
          throw new m.RejectedError('ref_reused', null);
        },
      });
      const key = PENDING(`line:${IDS.ali}:table_eggs`);
      local.set(key, JSON.stringify({ v: 1, fn: 'record_account_line', args: tableEggsLine({ p_client_ref: F.uid(0x999), p_id: F.uid(0x998) }, '72000'), summary: 'سطر سابق.' }));
      await press(first('acs-new-line'));
      await press(first('acs-retry'));
      t.same([isOpen(), lastToast()?.tone, lastToast()?.title, local.has(key), env.calls('account_sheet').length], [false, 'warning', 'سُجّلت العملية من محاولة سابقة', false, 2], 'L11 ref_reused: «سُجّلت من محاولة سابقة» وتُقرأ الورقة');
    });

    await step('L feed bags to store', async () => {
      await openSheet(IDS.noor, 'feed', { record_account_line: (args) => F.lineSaved(args, '-4300000') });
      await press(first('acs-new-line'));
      t.same(
        [radio('له')?.getAttribute('aria-checked'), radio('لنا')?.getAttribute('aria-checked'), all().find((n) => n.getAttribute('role') === 'switch')?.getAttribute('aria-checked'), first('acs-line-warehouse-auto')?.textContent],
        ['true', 'false', 'true', 'إلى مخزن «مخزن المواد».'],
        'L12 العلف «له» افتراضاً، و«يدخل المخزن» مؤشَّر، والمخزن الوحيد تلقائيّ',
      );
      await choose(first('acs-line-item'), IDS.items.premix);
      await typeIn(labelled('الكمية (كيلو)'), '100');
      await typeIn(labelled('السعر (دينار للكيلو)'), '300');
      await submitDialog();
      t.same([alerts(), env.calls('record_account_line').length], [['«بريمكس» تُستلم بوحدة غير الكيلو؛ سجّل شراءها من ملفّ المادّة، أو أطفئ «يدخل المخزن».'], 0], 'L12 مادّة لا تُستلم بالكيلو: جملتها ولا نداء');
      await choose(first('acs-line-item'), IDS.items.corn);
      await press(radio('أكياس'));
      await typeIn(labelled('عدد الأكياس'), '20');
      await typeIn(labelled('السعر (دينار للكيس)'), '125000');
      const amount = contractAmount('20', '125000', 1, 'IQD');
      t.eq(first('acs-line-preview')?.textContent, `له «معمل النور» في «مواد العلف» يوم 06/12/2026: 20 كيساً × 125,000 دينار للكيس = ${shown(amount, 'IQD')} دينار.`, 'L13 المعاينة بالأكياس');
      await submitDialog();
      const [args] = env.calls('record_account_line');
      t.same(
        args,
        {
          p_client_ref: args?.p_client_ref,
          p_id: args?.p_id,
          p_party: IDS.noor,
          p_section: 'feed',
          p_direction: -1,
          p_on_date: TODAY,
          p_qty: '20',
          p_qty_unit: 'bag',
          p_price: '125000',
          p_amount: null,
          p_rate: null,
          p_item: IDS.items.corn,
          p_store: true,
          p_warehouse: IDS.warehouses.mill,
          p_halls: null,
          p_note: null,
          p_receipt_id: args?.p_receipt_id,
          p_receipt_line_id: args?.p_receipt_line_id,
          p_currency: 'IQD',
        },
        'L13 record_account_line: «له» بالأكياس إلى المخزن الوحيد بالمادّة',
      );
      const ids = [args?.p_client_ref, args?.p_id, args?.p_receipt_id, args?.p_receipt_line_id];
      t.ok(ids.every((id) => UUID.test(id ?? '')) && new Set(ids).size === 4, 'L13 معرّفا الاستلام وسطره مولودان في الجهاز ومختلفان');
    });

    await step('L hatching USD', async () => {
      await openSheet(IDS.samir, 'hatching_eggs', { record_account_line: (args) => F.lineSaved(args) });
      await press(first('acs-new-line'));
      const [hall] = byAction('acs-line-hall');
      await typeIn(labelled('كراتين', hall), '20');
      await typeIn(labelled('السعر (دولار للبيضة)'), '0.25');
      await typeIn(labelled('سعر الصرف (دينار للدولار، اختياري)'), '1,460');
      await typeIn(labelled('الملاحظة (اختيارية)'), '  وجبة الأحد  ');
      const amount = contractAmount('7200', '0.25', 1, 'USD');
      t.eq(first('acs-line-preview')?.textContent, `لنا «سمير» في «بيض التفقيس» يوم 06/12/2026: 20 كارتوناً × 0.25 دولار للبيضة = ${shown(amount, 'USD')} دولار.`, 'L14 الدولار: السعر للبيضة والمبلغ بمرتبتين');
      await submitDialog();
      const [args] = env.calls('record_account_line');
      t.same(
        [args?.p_qty, args?.p_qty_unit, args?.p_price, args?.p_amount, args?.p_rate, args?.p_halls, args?.p_note, args?.p_store],
        ['7200', 'egg', '0.25', null, '1460', [{ flock: IDS.flocks[2], eggs: 7200 }], 'وجبة الأحد', false],
        'L14 سعر الصرف بمرتبتين بلا أصفار، والملاحظة مقصوصة',
      );
    });

    // ── D: النوافذ ─────────────────────────────────────────────────────────────────────────────────────────────────
    await step('D price', async () => {
      let calls = 0;
      await openSheet(IDS.ali, 'table_eggs', {
        price_account_line: () => {
          calls += 1;
          if (calls === 1) throw new m.RejectedError('stale_version', 'تغيّر السطر منذ قرأته؛ حدّث الورقة.');
          return clone(F.PRICED);
        },
      });
      await press(first('acs-price', rowsOf()[4]));
      t.same([dialogTitle(), text().includes('5 كراتين يوم 04/12/2026.'), text().includes('من «قاعة 1» 5 كراتين')], ['سعّر الباقي — 04/12/2026', true, true], 'D1 «سعّر» يسمّي الباقي ويومه وقاعته');
      await typeIn(labelled('السعر (دينار للكارتون)'), '72000');
      const amount = contractAmount('1800', '72000', 360, 'IQD');
      t.eq(first('acs-price-preview')?.textContent, `5 كراتين × 72,000 دينار للكارتون = ${shown(amount, 'IQD')} دينار، ويُكتب القيد بتاريخ 04/12/2026.`, 'D1 المعاينة: المبلغ محسوباً هنا ويوم القيد يوم السطر (ضمن سبعة أيام)');
      await submitDialog();
      t.ok(text().includes('تغيّر السطر منذ قرأته؛ حدّث الورقة.'), 'D1 تلميح الخادم عند الرفض');
      await submitDialog();
      const [a, b] = env.calls('price_account_line');
      t.same(a, { p_client_ref: a?.p_client_ref, p_line: IDS.lines.l2, p_expected_version: 1, p_price: '72000', p_rate: null }, 'D1 price_account_line بنسخة السطر التي رآها');
      t.ok(b && b.p_client_ref !== a.p_client_ref, 'D1 والإعادة بعد الرفض بمرجع جديد');
      t.same([isOpen(), lastToast()?.title], [false, 'سُعِّر السطر'], 'D1 سُعِّر');
    });

    await step('D opening IQD', async () => {
      await openSheet(IDS.noor, 'feed', { record_opening_balance: (args) => F.cashOpened(args) });
      await press(first('acs-opening'));
      t.eq(dialogTitle(), 'رصيد سابق — معمل النور', 'D2 «رصيد سابق» باسم الجهة');
      await press(radio('له'));
      await typeIn(labelled('المبلغ (دينار)'), '1,500,000');
      await typeIn(labelled('بتاريخ'), '01/01/2026');
      await submitDialog();
      const [args] = env.calls('record_opening_balance');
      t.same(args, { p_id: args?.p_id, p_party: IDS.noor, p_book: IDS.books.feed, p_amount: '-1500000', p_on_date: '2026-01-01', p_client_ref: args?.p_client_ref }, 'D2 الدينار: record_opening_balance بدفتر القسم موقَّعاً، وبتاريخ أقدم من سبعة أيام');
      t.same([isOpen(), lastToast()?.title], [false, 'حُفظ الرصيد السابق'], 'D2 حُفظ');
    });

    await step('D opening USD', async () => {
      await openSheet(IDS.pharma, 'medicine', { record_fx_opening: (args) => F.fxOpened(args) });
      await press(first('acs-opening'));
      await typeIn(labelled('المبلغ (دولار)'), '250.5');
      await typeIn(labelled('بتاريخ'), '07/12/2026');
      await submitDialog();
      t.same([alerts(), env.calls('record_fx_opening').length], [['التاريخ بعد اليوم.'], 0], 'D3 تاريخ بعد يوم الخادم يُرفض قبل الإرسال');
      await typeIn(labelled('بتاريخ'), '06/12/2026');
      await submitDialog();
      const [args] = env.calls('record_fx_opening');
      t.same(args, { p_client_ref: args?.p_client_ref, p_id: args?.p_id, p_party: IDS.pharma, p_section: 'medicine', p_amount: '250.5', p_on_date: TODAY }, 'D3 الدولار: record_fx_opening بالقسم، «لنا» موجباً');
    });

    await step('D fx payments', async () => {
      await openSheet(IDS.samir, 'hatching_eggs', { record_fx_payment: (args) => F.fxPaid(args) });
      await press(first('acs-receive'));
      t.eq(dialogTitle(), 'قبض بالدولار من «سمير»', 'D4 «قبض» في حساب بالدولار: إلى «صندوق الدولار»');
      await typeIn(labelled('المبلغ (دولار)'), '250');
      await typeIn(labelled('سعر الصرف (دينار للدولار، اختياري)'), '1,465.5');
      await submitDialog();
      await press(first('acs-pay'));
      t.eq(dialogTitle(), 'صرف بالدولار لـ«سمير»', 'D4 «صرف» بالدولار');
      await typeIn(labelled('المبلغ (دولار)'), '100.25');
      await submitDialog();
      const [receive, pay] = env.calls('record_fx_payment');
      t.same(
        [receive, pay],
        [
          { p_client_ref: receive?.p_client_ref, p_id: receive?.p_id, p_party: IDS.samir, p_section: 'hatching_eggs', p_direction: -1, p_amount: '250', p_on_date: TODAY, p_rate: '1465.5' },
          { p_client_ref: pay?.p_client_ref, p_id: pay?.p_id, p_party: IDS.samir, p_section: 'hatching_eggs', p_direction: 1, p_amount: '100.25', p_on_date: TODAY, p_rate: null },
        ],
        'D4 record_fx_payment: القبض -1 والصرف 1، وسعر الصرف اختياري',
      );
      t.same([toasts().map((toast) => toast.title), env.calls('record_party_payment').length], [['سُجّل القبض بالدولار', 'سُجّل الصرف بالدولار'], 0], 'D4 لا شيء من قبض الدينار');
    });

    const BOX = { account_id: IDS.cashBox, name: 'الصندوق الرئيسي', kind: 'cash', archived: false, version: 1, has_opening: true, opening: '0', inflow: '0', outflow: '0', closing: '5000000' };
    const cashRpc = {
      report_cash_balances: () => ({ to: m.localDay(), accounts: [BOX], total: { opening: '0', inflow: '0', outflow: '0', closing: '5000000' } }),
      preview_party_allocation: (args) => ({ money: { amount: args.p_amount, balance_before: '0', balance_after: '0', allocations: [], surplus: args.p_amount } }),
      record_party_payment: (args) => ({ id: args.p_id, kind: 'payment', doc_no: 'RC-2026-0013', on_date: args.p_on_date }),
      pay_party: (args) => ({ id: args.p_id, kind: 'payout', doc_no: 'PY-2026-0005', on_date: args.p_on_date }),
    };
    const payThrough = async (amount) => {
      await typeIn(labelled('المبلغ (دينار)'), amount);
      await choose(labelled('الصندوق'), IDS.cashBox);
      await submitDialog();
      await press(first('confirm-payment') ?? first('confirm-payout'));
    };

    await step('D cash receive', async () => {
      await openSheet(IDS.ali, 'table_eggs', cashRpc);
      await press(first('acs-receive'));
      t.same([dialogTitle(), descendants(dialogNode()).some((n) => n.getAttribute('data-action') === 'change-party')], ['قبضنا', true], 'D5 «قبض» بالدينار: نافذة القبض القائمة بالجهة مختارة');
      await payThrough('300,000');
      const [preview] = env.calls('preview_party_allocation');
      const [args] = env.calls('record_party_payment');
      t.same(preview, { p_party: IDS.ali, p_book: IDS.books.table_eggs, p_kind: 'payment', p_amount: '300000' }, 'D5 المعاينة بدفتر القسم');
      t.same(args, { p_id: args?.p_id, p_party: IDS.ali, p_book: IDS.books.table_eggs, p_amount: '300000', p_account: IDS.cashBox, p_on_date: m.localDay(), p_client_ref: args?.p_client_ref }, 'D5 record_party_payment بدفتر القسم والصندوق');
      t.same([env.calls('account_sheet').length, env.calls('record_fx_payment').length], [2, 0], 'D5 ثمّ تُقرأ الورقة من جديد');
    });

    await step('D cash pay', async () => {
      await openSheet(IDS.noor, 'feed', cashRpc);
      await press(first('acs-pay'));
      t.eq(dialogTitle(), 'دفعنا', 'D6 «صرف» بالدينار: نافذة الدفع القائمة');
      await payThrough('1,000,000');
      const [args] = env.calls('pay_party');
      t.same([args?.p_party, args?.p_book, args?.p_amount, args?.p_account], [IDS.noor, IDS.books.feed, '1000000', IDS.cashBox], 'D6 pay_party بدفتر القسم');
    });

    await step('D transfer out', async () => {
      await openSheet(IDS.ali, 'table_eggs', { record_account_transfer: (args) => F.transferSaved(args) });
      await press(first('acs-transfer'));
      t.same([dialogTitle(), picked(first('acs-transfer-section')), radio('من هذا الحساب')?.getAttribute('aria-checked')], ['نقل من حساب إلى حساب', 'chicks', 'true'], 'D7 «نقل»: من هذا الحساب إلى قسم آخر افتراضاً');
      await choose(first('acs-transfer-section'), 'table_eggs');
      await typeIn(labelled('المبلغ (دينار)'), '100,000');
      await submitDialog();
      t.same([alerts(), env.calls('record_account_transfer').length], [['اختر حساباً آخر: قسماً آخر أو شخصاً آخر.'], 0], 'D7 الحساب نفسه: الجملة ولا نداء');
      await choose(first('acs-transfer-section'), 'chicks');
      await typeIn(labelled('الملاحظة (اختيارية)'), 'تسوية');
      await submitDialog();
      const [args] = env.calls('record_account_transfer');
      t.same(
        args,
        { p_client_ref: args?.p_client_ref, p_id: args?.p_id, p_from_party: IDS.ali, p_from_section: 'table_eggs', p_to_party: IDS.ali, p_to_section: 'chicks', p_amount: '100000', p_on_date: TODAY, p_note: 'تسوية', p_currency: 'IQD' },
        'D7 record_account_transfer من هذا الحساب إلى حساب الأفراخ',
      );
      t.same([isOpen(), lastToast()?.title], [false, 'سُجّل النقل'], 'D7 سُجّل');
    });

    await step('D transfer in', async () => {
      await openSheet(IDS.ali, 'table_eggs', { record_account_transfer: (args) => F.transferSaved(args) });
      await press(first('acs-transfer'));
      await press(radio('إلى هذا الحساب'));
      await press(first('change-party'));
      await press(descendants(dialogNode()).find((n) => n.getAttribute('data-action') === 'pick-party' && n.textContent === 'سمير'));
      await typeIn(labelled('المبلغ (دينار)'), '50000');
      await submitDialog();
      const [args] = env.calls('record_account_transfer');
      t.same(
        [args?.p_from_party, args?.p_from_section, args?.p_to_party, args?.p_to_section, args?.p_amount, args?.p_note],
        [IDS.samir, 'chicks', IDS.ali, 'table_eggs', '50000', null],
        'D8 «إلى هذا الحساب» من حساب شخص آخر',
      );
    });

    // ── V: «ألغِ» ──────────────────────────────────────────────────────────────────────────────────────────────────
    const voidRow = async (index, reason) => {
      await press(first('acs-void', rowsOf()[index]));
      const title = dialogTitle();
      const body = dialogNode()?.textContent ?? '';
      await typeIn(labelled('السبب'), reason);
      await press(first('confirm-void'));
      return { title, body };
    };
    await step('V iqd sheet', async () => {
      await openSheet(IDS.ali, 'table_eggs', {
        void_account_line: () => clone(F.LINE_VOIDED),
        void_account_transfer: () => clone(F.TRANSFER_VOIDED),
        void_party_payment: (args) => ({ id: args.p_id, kind: 'payment', doc_no: 'RC-2026-0012', on_date: TODAY }),
        void_party_entry: (args) => ({ id: args.p_id, kind: 'opening', doc_no: null, on_date: TODAY }),
      });
      const line = await voidRow(1, 'خطأ في السعر');
      t.same(
        [line.title, line.body.includes('يُكتب قيد عكسيّ بـ720,000 دينار بتاريخ اليوم في «بيض المائدة»، ويبقى السطر مشطوباً بيومه. وينقص تسويق «قاعة 1» 6 كراتين، «قاعة 2» 4 كراتين يوم 29/11/2026.')],
        ['إلغاء سطر 29/11/2026', true],
        'V1 إلغاء السطر يسمّي القيد العكسي والتسويق الذي ينقص',
      );
      const [lineArgs] = env.calls('void_account_line');
      t.same(lineArgs, { p_client_ref: lineArgs?.p_client_ref, p_line: IDS.lines.l1, p_reason: 'خطأ في السعر' }, 'V1 void_account_line بالسطر والسبب');
      t.same([isOpen(), lastToast()?.title, env.calls('account_sheet').length], [false, 'أُلغيت الحركة', 2], 'V1 أُلغي وتُقرأ الورقة');
      const transfer = await voidRow(6, 'نقل خطأ');
      t.same([transfer.title, transfer.body.includes('يُلغى النقل OF-2026-0003 من الحسابين معاً («سمير» في «حسابات الأفراخ» أيضاً) بقيدين عكسيّين بتاريخ اليوم.')], ['إلغاء النقل OF-2026-0003', true], 'V2 إلغاء النقل من الحسابين معاً');
      const [transferArgs] = env.calls('void_account_transfer');
      t.same(transferArgs, { p_client_ref: transferArgs?.p_client_ref, p_id: IDS.transfers.t1, p_reason: 'نقل خطأ' }, 'V2 void_account_transfer بالنقل');
      await voidRow(2, 'سند مكرّر');
      t.same(env.calls('void_party_payment'), [{ p_id: IDS.entries.payment, p_reason: 'سند مكرّر', p_client_ref: env.calls('void_party_payment')[0]?.p_client_ref }], 'V3 قبض الدينار بدالّة كشف الجهة void_party_payment');
      await voidRow(0, 'رصيد خطأ');
      t.same(env.calls('void_party_entry'), [{ p_id: IDS.entries.opening, p_reason: 'رصيد خطأ', p_client_ref: env.calls('void_party_entry')[0]?.p_client_ref }], 'V4 الرصيد السابق بالدينار بـvoid_party_entry');
      t.same([env.calls('void_fx_entry').length, env.calls('void_account_line').length, env.calls('void_account_transfer').length], [0, 1, 1], 'V كلّ صفّ بدالّته وحدها');
    });

    await step('V reason required', async () => {
      await openSheet(IDS.ali, 'table_eggs', { void_account_line: () => clone(F.LINE_VOIDED) });
      await press(first('acs-void', rowsOf()[4]));
      t.ok((dialogNode()?.textContent ?? '').includes('يُلغى السطر الباقي ويبقى مشطوباً بيومه (لا قيد له بعد).'), 'V5 الباقي يُلغى بلا قيد');
      await press(first('confirm-void'));
      t.same([text().includes('اكتب السبب.'), env.calls('void_account_line').length], [true, 0], 'V5 بلا سبب: «اكتب السبب.» ولا نداء');
    });

    await step('V usd and store', async () => {
      await openSheet(IDS.samir, 'hatching_eggs', { void_fx_entry: () => clone(F.FX_VOIDED) });
      const fx = await voidRow(2, 'قبض مكرّر');
      t.ok(fx.body.includes('يُكتب قيد عكسيّ بـ500.00 دولار بتاريخ اليوم في «بيض التفقيس»، ويبقى الأصل بيومه. ويخرج 500.00 دولار من «صندوق الدولار» بتاريخ اليوم.'), 'V6 قبض الدولار: يخرج من «صندوق الدولار»');
      t.same(env.calls('void_fx_entry'), [{ p_client_ref: env.calls('void_fx_entry')[0]?.p_client_ref, p_entry: IDS.fx.payment, p_reason: 'قبض مكرّر' }], 'V6 void_fx_entry بالقيد');
      await env.unmount();
      await openSheet(IDS.noor, 'feed', {});
      await press(first('acs-void', rowsOf()[0]));
      t.ok((dialogNode()?.textContent ?? '').includes('ويُلغى الاستلام GR-2026-0007 فيخرج ما دخل منه مخزن «مخزن المواد».'), 'V7 سطر دخل المخزن: يُلغى استلامه ويخرج ما دخل');
    });

    // ── X: «صندوق الدولار» ─────────────────────────────────────────────────────────────────────────────────────────
    await step('X fx box', async () => {
      const statement = clone(F.FX_STATEMENT);
      statement.opening = '100.00';
      statement.rows[0].balance = '600.00';
      statement.rows[1].balance = '223.50';
      statement.closing = '223.50';
      env.fresh({ session: owner, rpc: { fx_box_statement: () => statement } });
      await env.mount('/accounts/fx-box', ROUTES);
      const today = m.localDay();
      t.same(env.calls('fx_box_statement'), [{ p_from: `${today.slice(0, 4)}-01-01`, p_to: today }], 'X1 الكشف من أوّل السنة حتى اليوم');
      t.eq(all().find((n) => n.localName === 'h1')?.textContent, 'صندوق الدولار', 'X1 العنوان اسم الصندوق');
      const table = tableOf(tablesIn(globalThis.document.body)[0]);
      t.same(table.headers, ['التاريخ', 'المستند', 'البيان', 'داخل', 'خارج', 'الرصيد'], 'X2 أعمدة الكشف');
      t.same(
        table.body,
        [
          ['', '', 'رصيد سابق', '', '', '100.00'],
          ['03/12/2026', 'UR-2026-0001', 'قبض من «سمير» في «بيض التفقيس»', '500.00', '', shown(units(statement.rows[0].balance, 2), 'USD')],
          ['04/12/2026', 'UP-2026-0001', 'صرف لـ«شركة الدواء» في «الأدوية»', '', '376.50', shown(units(statement.rows[1].balance, 2), 'USD')],
        ],
        'X2 الرصيد الجاري من رصيد أوّل المدّة = رصيد الخادم لكلّ صفّ، والبيان باسم الجهة وقسمها',
      );
      t.same(
        descendants(tablesIn(globalThis.document.body)[0]).filter((n) => n.localName === 'a').map((n) => n.getAttribute('href')),
        [sheetHref('hatching_eggs', IDS.samir, '/accounts/fx-box'), sheetHref('medicine', IDS.pharma, '/accounts/fx-box')],
        'X3 المستند يفتح ورقة الحساب في قسمه برجوع الكشف',
      );
      t.eq(day(statement.rows[0].on_date), '03/12/2026', 'X شرط: التاريخ يوم/شهر/سنة');
      // X4: منشأة بلا صندوق دولار بعد (جواب القاعدة الحقيقي box: null، والمالك بمنشآت عدّة يبدّل بينها والصفحة مفتوحة): جملة تقول ذلك وكيف يُنشأ،
      // لا «تعذّر» ولا جدول ولا مدّة.
      await env.unmount();
      env.fresh({ session: owner, rpc: { fx_box_statement: (args) => ({ box: null, from: args.p_from, to: args.p_to, opening: '0.00', rows: [], closing: '0.00' }) } });
      await env.mount('/accounts/fx-box', ROUTES);
      const none = globalThis.document.body.textContent ?? '';
      t.same(
        [none.includes('لا صندوق دولار في هذه المنشأة بعد'), none.includes('يُنشأ «صندوق الدولار» مع أوّل قبض أو دفع بالدولار'), none.includes('تعذّر'), tablesIn(globalThis.document.body).length],
        [true, true, false, 0],
        'X4 بلا صندوق دولار: جملة تقول ذلك وكيف يُنشأ، بلا «تعذّر» ولا جدول',
      );
      t.eq(all().find((n) => n.localName === 'h1')?.textContent, 'صندوق الدولار', 'X4 العنوان «صندوق الدولار»');
    });

    // ── R: أجوبة القاعدة الحقيقية مرسومةً (درس 2026-11-02) ─────────────────────────────────────────────────────────────
    // supabase/tests/account-sections.test يكتبها (ACCOUNT_SECTIONS_SAMPLES_OUT=scripts/tests/fixtures/account-sections-0044.json): الشريط بالأقسام
    // الخمسة، وكلّ قسم بحساباته، وكلّ ورقة حساب صفّاً بصفّ (المبلغ والرصيد الجاري من الخادم بكلمته، والباقي الحيّ وحده مظلّل) و«الحساب الكلي»،
    // وكشف الصندوق بصندوق وبلاه؛ بلا «تعذّر» في أيّها. والمنتظر يُحسب هنا من الجواب الخام (units وshown)، لا من دوالّ الشاشة.
    const REAL = JSON.parse(readFileSync(path.join(ROOT, 'scripts', 'tests', 'fixtures', 'account-sections-0044.json'), 'utf8'));
    const CUR = { IQD: 'دينار', USD: 'دولار' };
    const sideText = (text, currency) => {
      const value = units(text, 2);
      return value === 0n ? 'صفر' : `${value > 0n ? 'لنا' : 'له'} ${shown(value, currency)} ${CUR[currency]}`;
    };
    const failed = () => text().includes('تعذّر');

    await step('R real strip', async () => {
      env.fresh({ session: owner, rpc: { account_sections: () => clone(REAL.account_sections) } });
      await env.mount('/accounts', ROUTES);
      const cards = byAction('acs-card').slice(0, 5);
      t.same(
        [failed(), cards.map((n) => n.getAttribute('data-section'))],
        [false, SECTIONS],
        'R1 الشريط من الجواب الحقيقي: الأقسام الخمسة بترتيبها بلا «تعذّر»',
      );
      t.same(
        cards.map((card) => byAction('acs-card-balance', card).map((n) => [n.getAttribute('data-currency'), n.textContent])),
        REAL.account_sections.sections.map((s) =>
          ['IQD', 'USD'].filter((c) => s.totals[c] !== null && (c === 'IQD' || s.accounts > 0)).map((c) => [c, `الصافي (${CUR[c]}): ${sideText(s.totals[c].balance, c)}`]),
        ),
        'R1 صافي كلّ عملة من الجواب الحقيقي (الدولار منفصلاً حيث فيه حساب دولار)',
      );
      t.eq(first('acs-fx-box')?.textContent, `«${REAL.account_sections.fx_box.name}»: ${shown(units(REAL.account_sections.fx_box.balance, 2), 'USD')} دولار`, 'R1 «صندوق الدولار» برصيده الحقيقي');
    });

    await step('R real sections', async () => {
      for (const section of SECTIONS) {
        const answer = REAL.section_accounts_all[section];
        env.fresh({ session: owner, rpc: { section_accounts: () => clone(answer) }, tables: F.SETUP_TABLES });
        await env.mount(sectionPath(section), ROUTES);
        const table = tableOf(tablesIn(globalThis.document.body)[0]);
        t.same(
          [failed(), table.body.map((cells, index) => [cells[0].startsWith(answer.accounts[index]?.name) && cells[0].includes('(مؤرشفة)') === answer.accounts[index]?.archived, ...cells.slice(1)])],
          [false, answer.accounts.map((a) => [true, CUR[a.currency], sideCell(a.balance, a.currency), a.last_on ? day(a.last_on) : '—', a.pending > 0 ? String(a.pending) : ''])],
          `R2 «${NAMES[section]}» من الجواب الحقيقي: كلّ حساب باسمه (والمؤرشفة بكلمتها) وعملته ورصيده بكلمته وآخر سطر وباقيه`,
        );
        await env.unmount();
      }
    });

    await step('R real sheets', async () => {
      const keys = Object.keys(REAL.sheets);
      t.ok(keys.length >= 8, `R3 أوراق حقيقية: ${keys.length}`);
      for (const key of keys) {
        const sheet = REAL.sheets[key];
        const section = key.split(':')[0];
        await openSheet(sheet.party.id, section, { account_sheet: () => clone(sheet), account_form_options: (args) => clone(REAL.account_form_options_all[args.p_section]) });
        const rows = rowsOf();
        const money = (value) => (value === null ? '' : shown(units(value, 2), sheet.currency));
        t.same(
          [failed(), rows.length, first('acs-total-balance')?.textContent],
          [false, sheet.rows.length, sideText(sheet.summary.balance, sheet.currency)],
          `R3 ورقة «${key}»: صفّ لكلّ صفّ في الجواب، و«الحساب الكلي» رصيد الخلاصة بكلمته`,
        );
        t.same(
          rows.map((tr) => [0, 1, 2, 3, 5].map((index) => tr.children[index]?.textContent)),
          sheet.rows.map((row, index) => [String(index + 1), money(row.debit), money(row.credit), sideCell(row.balance, sheet.currency), day(row.on_date)]),
          `R3 ورقة «${key}»: «لنا» و«له» والرصيد الجاري من الخادم بكلمته والتاريخ لكلّ صفّ`,
        );
        t.same(
          rows.map((tr) => tr.getAttribute('data-tone')),
          sheet.rows.map((row) => (row.pending && row.status === 'live' ? 'warn' : null)),
          `R3 ورقة «${key}»: الباقي الحيّ وحده مظلّل`,
        );
        await env.unmount();
      }
    });

    await step('R real fx box', async () => {
      const statement = REAL.fx_box_statement;
      env.fresh({ session: owner, rpc: { fx_box_statement: () => clone(statement) } });
      await env.mount('/accounts/fx-box', ROUTES);
      const table = tableOf(tablesIn(globalThis.document.body)[0]);
      t.same(
        [failed(), table.body.slice(-statement.rows.length).map((cells) => [cells[1], cells[3], cells[4], cells[5]])],
        [false, statement.rows.map((row) => [row.entry.doc_no ?? '', units(row.amount, 2) > 0n ? shown(units(row.amount, 2), 'USD') : '', units(row.amount, 2) < 0n ? shown(units(row.amount, 2), 'USD') : '',
          shown(units(row.balance, 2), 'USD')])],
        'R4 كشف الصندوق الحقيقي: السند و«داخل» و«خارج» والرصيد الجاري لكلّ حركة',
      );
      await env.unmount();
      // من يوم في الوسط (الجواب الحقيقي برصيد قبل المدّة غير صفر): الجدول يبدأ الجاري منه فيطابق رصيد كلّ حركة من الخادم.
      const fromCut = REAL.fx_box_statement_from;
      env.fresh({ session: owner, rpc: { fx_box_statement: () => clone(fromCut) } });
      await env.mount('/accounts/fx-box', ROUTES);
      const cut = tableOf(tablesIn(globalThis.document.body)[0]);
      t.same(
        [failed(), units(fromCut.opening, 2) !== 0n, cut.body.length > fromCut.rows.length, cut.body.at(-fromCut.rows.length - 1)?.[5],
          cut.body.slice(-fromCut.rows.length).map((cells) => [cells[1], cells[5]])],
        [false, true, true, shown(units(fromCut.opening, 2), 'USD'), fromCut.rows.map((row) => [row.entry.doc_no ?? '', shown(units(row.balance, 2), 'USD')])],
        'R4 كشف الصندوق الحقيقي من يوم في الوسط: الرصيد قبل المدّة، والجاري من الجدول = رصيد الخادم لكلّ حركة',
      );
      await env.unmount();
      env.fresh({ session: owner, rpc: { fx_box_statement: () => clone(REAL.fx_box_statement_none) } });
      await env.mount('/accounts/fx-box', ROUTES);
      t.same([failed(), text().includes('لا صندوق دولار في هذه المنشأة بعد'), tablesIn(globalThis.document.body).length], [false, true, 0], 'R4 منشأة بلا صندوق دولار (الجواب الحقيقي): جملتها بلا «تعذّر»');
    });
  } finally {
    restoreDom();
    for (const [name, descriptor] of [
      ['sessionStorage', saved.session],
      ['localStorage', saved.local],
    ]) {
      if (descriptor) Object.defineProperty(globalThis, name, descriptor);
      else delete globalThis[name];
    }
    delete globalThis.__mb;
  }
}
