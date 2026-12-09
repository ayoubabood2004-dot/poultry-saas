// مراجعة 0044 العدائية الثانية للشاشات (UI-F وUI-P على ea05594، 2026-12-09) مرسومةً على الصفحات الحقيقية بأداة account-sections-screens نفسها
// (react-dom/client الحقيقي على DOM صغير، وrepo/register الحقيقي على core بديل يسجّل كلّ نداء). كلّ حالة تثبت ملاحظةً وتفشل على الشاشات قبل
// إصلاحها، وكلّ منتظر مكتوب هنا كما يقوله الإصلاح أو محسوب هنا مستقلّاً. الحالات:
// Q1 (UIF-1) «حساب جديد» برصيد سابق ونتيجة فتحه مجهولة: الطلب المحفوظ يحمل الرصيد تالياً بمرجعه، وجملته تسمّيه، والإعادة بعد إعادة التحميل ترسل
//    الاثنين بالوسائط نفسها، والإعادة التي تقول «سُجّل من محاولة سابقة» (ref_reused) ترسل الرصيد أيضاً؛
// Q2 (UIF-1) نتيجة الرصيد وحده مجهولة: الرسالة تقول «غير معروفة» وأين يُعاد، والطلب في خانة «رصيد سابق» ويُعاد منها بالوسائط نفسها؛ والنافذة مقفولة
//    (لا «تراجع» ولا ✕) و«فيها ما لم يُحفظ» ما دام الرصيد في الطريق؛
// Q3 (UIF-2) النافذة المجمَّدة وإعادتها في الطريق «فيها ما لم يُحفظ»؛
// Q4 (UIF-4) الإغلاق بعد رفضٍ أو نتيجة مجهولة يقرأ الورقة («سعّر» و«سطر جديد»، و«لاحقاً» في كلتيهما)، والإغلاق بلاهما لا؛
// Q5 (UIF-5 وظنّ «يوم الجهاز») «سعّر» يكتب القيد بيوم الخادم (price_on)، و«حساب جديد» بيوم الخادم (section_accounts.today)؛
// Q6 (UIF-6) المادّة التي تتابع الانتهاء: جملتها في العلف والأدوية، ولا نداء؛
// Q7 (UIF-7) مدّة «صندوق الدولار» في الرابط، والرجوع من الورقة باسم «صندوق الدولار» وبمدّته، والمدّة المقلوبة تعود إلى الافتراض، وخانتا المدّة
//    تتبعان الرابط حين يتغيّر والصفحة مفتوحة (رابط «صندوق الدولار» بلا مدّة)؛
// Q8 (UI-P1) الملاحظة آخر خانة وسطرٌ واحد (input بحدّ 500): Enter فيها يحفظ؛
// Q9 (UI-P2) الجهة المؤرشفة: لا «سطر جديد» ولا «رصيد سابق» ولا «نقل» ولا «سعّر»، والقبض والصرف والإلغاء باقية، والجملة الصحيحة، والورقة الفارغة لا
//    تدلّ على زرّ غائب؛
// Q10 (UI-P3) ما لا يُطبع لا يُصدَّر: خلية الملاحظة في الملفّ بلا «لا يُلغى هنا…»؛
// Q11 (UI-P4) أزرار رأس الورقة لا تُطبع؛
// Q12 (UI-P5) «بالدينار» بكلمته في «الحساب الكلي»، وبلا إشارة في ملاحظة الصفّ؛
// Q13 (DB-W3) كلفة المخزن بالدينار لسطر بالدولار في المعاينة والملاحظة بمرآة record_purchase (تقريب واحد: 403 لا 404)، ولا «بكلفة» للدينار؛
// Q14 (UIF-3) «أضف مادّة من «المخزن»» يفتح «أضف مادّة» برجوعٍ إلى الورقة، ويسأل قبل ترك سطر مكتوب (والجانب الآخر في simple-purchase: A1-*).
import { build } from 'esbuild';
import path from 'node:path';
import * as F from './fixtures/account-sections.mjs';
import { byAction, choose, clone, createEnv, descendants, fire, first, installDom, ROOT, SESSION, settle, tablesIn, text, typeIn } from './money-b-dom.mjs';

const ERRORS = JSON.stringify(path.join(ROOT, 'src', 'lib', 'errors.ts'));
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
  name: 'acs-review-stubs',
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
    "export { MemoryRouter, Routes, Route, useLocation, useNavigate } from 'react-router-dom';",
    "export { default as SectionPage } from './src/pages/accounts/sections/SectionPage.tsx';",
    "export { default as SheetPage } from './src/pages/accounts/sections/SheetPage.tsx';",
    "export { default as FxBoxPage } from './src/pages/accounts/sections/FxBoxPage.tsx';",
    "export { RejectedError, UnknownOutcomeError } from './src/lib/errors.ts';",
    "export { localDay } from './src/domain/dates.ts';",
    "export { isWindowDirty } from './src/lib/pwa/dirty.ts';",
    "export { readTable, unseen } from './src/lib/export/tableRead.ts';",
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
const { IDS, TODAY } = F;
/** نصّ عشريّ ← عدد صحيح بمقياس. */
function units(value, scale) {
  const negative = String(value).startsWith('-');
  const [whole, fraction = ''] = (negative ? String(value).slice(1) : String(value)).split('.');
  if (fraction.length > scale) throw new Error(`scale ${value}`);
  const n = BigInt(`${whole}${fraction.padEnd(scale, '0')}`);
  return negative ? -n : n;
}
/** القسمة مقرّبةً نصفاً بعيداً عن الصفر. */
const halfAway = (n, d) => (n >= 0n ? (2n * n + d) / (2n * d) : -((2n * -n + d) / (2n * d)));
const group = (digits) => digits.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/u;
const sectionPath = (section) => `/accounts/sections/${section}`;
const sheetHref = (section, partyId, back) => `${sectionPath(section)}/${partyId}?${new URLSearchParams({ back }).toString()}`;
const inventoryHref = (add, back) => `/inventory?${new URLSearchParams({ add, back }).toString()}`;
/** أوّل خانة تُكتب في النطاق وآخرها بترتيب الشجرة (كما يقرؤها lib/formKeys: input نصّيّ وselect وtextarea). */
const NOT_TEXT = /^(button|submit|reset|checkbox|radio|file|image|range|color|hidden)$/u;
const fieldsIn = (scope) => inside(scope).filter((n) => n.localName === 'select' || n.localName === 'textarea' || (n.localName === 'input' && !NOT_TEXT.test(n.getAttribute('type') ?? 'text')));

// ── أدوات DOM ──────────────────────────────────────────────────────────────────────────────────────────────────
const all = () => descendants(globalThis.document.body);
const dialogNode = () => all().find((n) => n.getAttribute('role') === 'dialog') ?? null;
const isOpen = () => dialogNode() !== null;
const dialogTitle = () => {
  const node = dialogNode();
  return node ? (descendants(node).find((n) => n.localName === 'h2')?.textContent ?? null) : null;
};
/** أبناء النطاق، ولا شيء بلا نطاق (نافذة أُغلقت): الفشل يُقرأ قيمةً لا استثناءً. */
const inside = (scope) => (scope ? descendants(scope) : []);
const labelled = (label, scope = dialogNode()) => {
  const nodes = inside(scope);
  const tag = nodes.find((n) => n.localName === 'label' && n.textContent === label);
  const id = tag?.getAttribute('for');
  return id ? (nodes.find((n) => n.localName !== 'label' && n.getAttribute('id') === id) ?? null) : null;
};
const radio = (label, scope = dialogNode()) => inside(scope).find((n) => n.getAttribute('role') === 'radio' && n.textContent === label) ?? null;
const buttonNamed = (label, scope = dialogNode()) => inside(scope).find((n) => n.localName === 'button' && n.textContent === label) ?? null;
const alerts = (scope = dialogNode()) => inside(scope).filter((n) => n.getAttribute('role') === 'alert').map((n) => n.textContent);
const disabled = (node) => Boolean(node) && node.getAttribute('disabled') !== null;
const press = async (node, init = {}) => {
  if (node) fire(node, 'click', { button: 0, ...init });
  await settle();
};
const submitDialog = async () => {
  const form = inside(dialogNode()).find((n) => n.localName === 'form');
  if (form) fire(form, 'submit');
  await settle();
};
/** نصّ الملاحظة بلا أزرار الصفّ (سعّر وألغِ وسبب المنع في آخر الخلية). */
const noteOf = (cell) => {
  const actions = descendants(cell).find((n) => n.getAttribute('data-print') === 'hide');
  return actions ? cell.textContent.slice(0, cell.textContent.length - actions.textContent.length) : cell.textContent;
};
const Blank = () => null;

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
      ['/accounts/fx-box', m.FxBoxPage],
      ['/accounts/sections/:section', m.SectionPage],
      ['/accounts/sections/:section/:partyId', m.SheetPage],
      ['/inventory', Blank],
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
    const accountsRpc = (args) => clone(args.p_section === 'hatching_eggs' ? F.HATCHING_ACCOUNTS : F.TABLE_EGGS_ACCOUNTS);
    const openSheet = async (partyId, section, rpc = {}, back = sectionPath(section)) => {
      env.fresh({ session: owner, rpc: { account_sheet: sheetRpc(), account_form_options: formRpc, ...rpc }, tables: F.SETUP_TABLES });
      await env.mount(sheetHref(section, partyId, back), ROUTES);
    };
    const openSection = async (section, rpc) => {
      env.fresh({ session: owner, rpc: { section_accounts: accountsRpc, account_sheet: sheetRpc(), ...rpc }, tables: F.SETUP_TABLES });
      await env.mount(sectionPath(section), ROUTES);
    };
    const sheetTable = () => tablesIn(globalThis.document.body)[0] ?? null;
    const rowsOf = () => {
      const body = descendants(sheetTable()).find((n) => n.localName === 'tbody');
      return body ? body.children.filter((n) => n.localName === 'tr') : [];
    };
    const pickParty = async (name) => press(inside(dialogNode()).find((n) => n.getAttribute('data-action') === 'pick-party' && n.textContent === name));
    /** «حساب جديد» لعلي في بيض المائدة برصيد سابق «له» 25,000. */
    const newAccountWithOpening = async () => {
      await press(first('acs-new-account'));
      await pickParty('علي حسين');
      await typeIn(labelled('المبلغ (دينار)'), '25,000');
      await press(radio('له'));
      await submitDialog();
    };
    const fillEggs = async () => {
      const [hall1, hall2] = byAction('acs-line-hall');
      await typeIn(labelled('كراتين', hall1), '6');
      await typeIn(labelled('كراتين', hall2), '3');
      await typeIn(labelled('طبقات', hall2), '12');
    };
    const aliSheet = sheetHref('table_eggs', IDS.ali, sectionPath('table_eggs'));
    const OPENING_SENTENCE = 'رصيد سابق له 25,000 دينار لـ«علي حسين» في «بيض المائدة» بتاريخ 06/12/2026.';

    // ── Q1: «حساب جديد» ونتيجة فتحه مجهولة ───────────────────────────────────────────────────────────────────────────
    await step('Q1 new account unknown keeps the opening', async () => {
      let mode = 'unknown';
      const rpc = {
        open_account: (args) => {
          if (mode === 'unknown') throw new m.UnknownOutcomeError();
          return F.accountOpened(args);
        },
        record_opening_balance: (args) => F.cashOpened(args),
      };
      await openSection('table_eggs', rpc);
      await newAccountWithOpening();
      const [opened] = env.calls('open_account');
      const key = PENDING('open-account:table_eggs');
      const stored = JSON.parse(local.get(key) ?? 'null');
      const opening = stored?.next?.args ?? {};
      t.same(
        [stored?.fn, stored?.args, stored?.next?.fn, opening, stored?.next?.next, env.calls('record_opening_balance').length],
        ['open_account', opened, 'record_opening_balance', { p_id: opening.p_id, p_party: IDS.ali, p_book: IDS.books.table_eggs, p_amount: '-25000', p_on_date: TODAY, p_client_ref: opening.p_client_ref }, undefined, 0],
        'Q1 نتيجة فتح الحساب مجهولة: الطلب المحفوظ يحمل الرصيد السابق تالياً بوسائطه (دفتر القسم، «له» سالباً، بيوم الخادم)، ولم يُرسل الرصيد',
      );
      t.ok([opening.p_id, opening.p_client_ref].every((id) => UUID.test(id ?? '')) && opening.p_client_ref !== opened?.p_client_ref, 'Q1 للرصيد معرّفه ومرجعه غير مرجع فتح الحساب');
      const summary = `فتح حساب «علي حسين» في «بيض المائدة» بالدينار. ثمّ ${OPENING_SENTENCE}`;
      t.same([byAction('acs-retry').length, text().includes(summary)], [1, true], 'Q1 النافذة المجمَّدة تسمّي الحساب والرصيد السابق معاً');
      await press(buttonNamed('لاحقاً'));
      t.same([isOpen(), local.has(key)], [false, true], 'Q1 «لاحقاً» تغلقها ويبقى الطلب');
      // إعادة تحميل الصفحة: الذاكرة تضيع والطلب في التخزين.
      await env.unmount();
      mode = 'saved';
      await openSection('table_eggs', rpc);
      await press(first('acs-new-account'));
      t.same([byAction('acs-retry').length, text().includes(summary)], [1, true], 'Q1 بعد إعادة التحميل تعود النافذة مجمَّدة بالجملة نفسها');
      await press(first('acs-retry'));
      t.same([env.calls('open_account'), env.calls('record_opening_balance')], [[opened], [opening]], 'Q1 الإعادة تفتح الحساب ثمّ ترسل الرصيد السابق، كلاهما بالوسائط المحفوظة حرفاً');
      t.same([toasts().map((toast) => [toast.tone, toast.title]), where(), isOpen(), local.size], [[['success', 'فُتح الحساب']], aliSheet, false, 0], 'Q1 ثمّ «فُتح الحساب» وورقته، ولا طلب معلَّق');
    });

    await step('Q1 recorded open still sends the opening', async () => {
      // المحاولة الأولى وصلت وجوابها ضاع: الإعادة تقول ref_reused («سُجّل من قبل»)، والرصيد لم يُرسل قطّ فيُرسل الآن.
      let mode = 'unknown';
      await openSection('table_eggs', {
        open_account: () => {
          throw mode === 'unknown' ? new m.UnknownOutcomeError() : new m.RejectedError('ref_reused', 'سُجّلت هذه العملية من قبل.');
        },
        record_opening_balance: (args) => F.cashOpened(args),
      });
      await newAccountWithOpening();
      const [opened] = env.calls('open_account');
      const opening = JSON.parse(local.get(PENDING('open-account:table_eggs')) ?? 'null')?.next?.args ?? null;
      mode = 'recorded';
      await press(first('acs-retry'));
      t.same(
        [env.calls('open_account'), env.calls('record_opening_balance'), toasts().map((toast) => [toast.tone, toast.title]), where(), isOpen(), local.size],
        [[opened, opened], [opening], [['warning', 'سُجّلت العملية من محاولة سابقة']], aliSheet, false, 0],
        'Q1 الإعادة «سُجّلت من محاولة سابقة»: الرصيد السابق يُرسل بوسائطه المحفوظة، ثمّ الورقة، ولا طلب معلَّق',
      );
    });

    // ── Q2: نتيجة الرصيد السابق وحده مجهولة ───────────────────────────────────────────────────────────────────────────
    await step('Q2 opening unknown after the account opened', async () => {
      let mode = 'unknown';
      const noOpening = clone(F.SHEET_IQD);
      noOpening.summary.opening_exists = false;
      await openSection('table_eggs', {
        open_account: (args) => F.accountOpened(args),
        record_opening_balance: (args) => {
          if (mode === 'unknown') throw new m.UnknownOutcomeError();
          return F.cashOpened(args);
        },
        account_sheet: sheetRpc({ [`${IDS.ali}|table_eggs`]: noOpening }),
      });
      await newAccountWithOpening();
      const [sent] = env.calls('record_opening_balance');
      t.same(
        toasts().map((toast) => [toast.tone, toast.title, toast.detail ?? null]),
        [
          ['warning', 'فُتح الحساب، ونتيجة الرصيد السابق غير معروفة', 'افتح «رصيد سابق» في ورقة الحساب لإعادة المحاولة بالطلب نفسه؛ لا يُسجَّل مرّتين.'],
          ['success', 'فُتح حساب «علي حسين»', null],
        ],
        'Q2 الرسالة تقول إنّ نتيجة الرصيد غير معروفة وأين يُعاد (لا «لم يُحفظ»)',
      );
      const key = PENDING(`opening:${IDS.ali}:table_eggs`);
      const stored = JSON.parse(local.get(key) ?? 'null');
      t.same(
        [stored?.fn, stored?.args, stored?.summary, local.has(PENDING('open-account:table_eggs')), where()],
        ['record_opening_balance', sent, OPENING_SENTENCE, false, aliSheet],
        'Q2 طلب الرصيد في خانة «رصيد سابق» من الورقة بجملته، وطلب فتح الحساب انتهى، والورقة مفتوحة',
      );
      await press(first('acs-opening'));
      t.same([dialogTitle(), byAction('acs-retry').length, text().includes(OPENING_SENTENCE)], ['رصيد سابق — علي حسين', 1, true], 'Q2 «رصيد سابق» تفتح مجمَّدة بذلك الطلب');
      mode = 'saved';
      await press(first('acs-retry'));
      t.same(env.calls('record_opening_balance'), [sent, sent], 'Q2 والإعادة بالوسائط نفسها حرفاً (لا يُسجَّل مرّتين)');
      t.same([isOpen(), lastToast()?.title, local.has(key)], [false, 'حُفظ الرصيد السابق', false], 'Q2 حُفظ ويُمحى الطلب');
    });

    await step('Q2 locked while the opening is in flight', async () => {
      let release = null;
      await openSection('table_eggs', {
        open_account: (args) => F.accountOpened(args),
        record_opening_balance: (args) =>
          new Promise((resolve) => {
            release = () => resolve(F.cashOpened(args));
          }),
      });
      await newAccountWithOpening();
      t.same(
        [env.calls('open_account').length, env.calls('record_opening_balance').length, isOpen(), disabled(buttonNamed('لا، تراجع')), m.isWindowDirty()],
        [1, 1, true, true, true],
        'Q2 الحساب فُتح والرصيد في الطريق: النافذة باقية، «تراجع» معطّل، والنافذة «فيها ما لم يُحفظ»',
      );
      // مقفولة كالكتابة نفسها: ✕ معطّل وEsc لا يسأل ولا يغلق.
      const closeButton = first('dialog-close');
      fire(globalThis.window, 'keydown', { key: 'Escape' });
      await settle();
      t.same([disabled(closeButton), dialogNode()?.getAttribute('aria-busy'), isOpen(), dialogTitle()], [true, 'true', true, 'حساب جديد في «بيض المائدة»'],
        'Q2 والنافذة مقفولة أثناء الرصيد: ✕ معطّل وEsc لا يفعل شيئاً');
      release?.();
      await settle();
      await settle();
      t.same([isOpen(), where(), m.isWindowDirty(), lastToast()?.title], [false, aliSheet, false, 'فُتح حساب «علي حسين»'], 'Q2 ثمّ الورقة، والنافذة نظيفة');
    });

    // ── Q3: المجمَّد وإعادته في الطريق «فيهما ما لم يُحفظ» ──────────────────────────────────────────────────────────────
    await step('Q3 frozen and retry in flight stay dirty', async () => {
      let mode = 'unknown';
      let release = null;
      await openSheet(IDS.ali, 'table_eggs', {
        record_account_line: (args) => {
          if (mode === 'unknown') throw new m.UnknownOutcomeError();
          return new Promise((resolve) => {
            release = () => resolve(F.lineSaved(args));
          });
        },
      });
      await press(first('acs-new-line'));
      const blank = m.isWindowDirty();
      await fillEggs();
      const typed = m.isWindowDirty();
      await submitDialog();
      const frozen = [byAction('acs-retry').length, m.isWindowDirty()];
      mode = 'deferred';
      await press(first('acs-retry'));
      const inFlight = [env.calls('record_account_line').length, byAction('acs-retry').length, m.isWindowDirty()];
      release?.();
      await settle();
      await settle();
      t.same(
        [blank, typed, frozen, inFlight, [isOpen(), lastToast()?.title, m.isWindowDirty()]],
        [false, true, [1, true], [2, 1, true], [false, 'حُفظ السطر', false]],
        'Q3 نافذة فارغة نظيفة، والمكتوب والمجمَّد وإعادته في الطريق «فيها ما لم يُحفظ»، وبعد الحفظ نظيفة',
      );
    });

    // ── Q4: الإغلاق بعد رفضٍ أو نتيجة مجهولة يقرأ الورقة ──────────────────────────────────────────────────────────────
    await step('Q4 closing after a failure re-reads the sheet', async () => {
      await openSheet(IDS.ali, 'table_eggs', {
        price_account_line: () => {
          throw new m.RejectedError('line_changed', 'تغيّر السطر منذ قرأته؛ حدّث الورقة.');
        },
        record_account_line: () => {
          throw new m.UnknownOutcomeError();
        },
      });
      await press(first('acs-new-line'));
      await press(buttonNamed('لا، تراجع'));
      const plain = [isOpen(), env.calls('account_sheet').length];
      await press(first('acs-price', rowsOf()[4]));
      await typeIn(labelled('السعر (دينار للكارتون)'), '72000');
      await submitDialog();
      const hinted = text().includes('تغيّر السطر منذ قرأته؛ حدّث الورقة.');
      await press(buttonNamed('لا، تراجع'));
      const rejected = [isOpen(), env.calls('account_sheet').length];
      await press(first('acs-new-line'));
      await fillEggs();
      await submitDialog();
      await press(buttonNamed('لاحقاً'));
      const unknown = [isOpen(), env.calls('account_sheet').length];
      t.same([plain, hinted, rejected, unknown], [[false, 1], true, [false, 2], [false, 3]], 'Q4 الإغلاق بلا فشل لا يقرأ، وبعد الرفض («حدّث الورقة») وبعد المجهول («لاحقاً») تُقرأ الورقة');
    });

    await step('Q4 the other way round: line rejected, price unknown', async () => {
      await openSheet(IDS.ali, 'table_eggs', {
        record_account_line: () => {
          throw new m.RejectedError('line_changed', 'تغيّر الحساب منذ قرأته؛ حدّث الورقة.');
        },
        price_account_line: () => {
          throw new m.UnknownOutcomeError();
        },
      });
      await press(first('acs-new-line'));
      await fillEggs();
      await submitDialog();
      const hinted = text().includes('تغيّر الحساب منذ قرأته؛ حدّث الورقة.');
      await press(buttonNamed('لا، تراجع'));
      const rejected = [isOpen(), env.calls('account_sheet').length];
      await press(first('acs-price', rowsOf()[4]));
      await typeIn(labelled('السعر (دينار للكارتون)'), '72000');
      await submitDialog();
      const frozen = byAction('acs-retry').length;
      await press(buttonNamed('لاحقاً'));
      const unknown = [isOpen(), env.calls('account_sheet').length];
      t.same([hinted, rejected, frozen, unknown], [true, [false, 2], 1, [false, 3]], 'Q4 «تراجع» بعد رفض «سطر جديد» يقرأ الورقة، و«لاحقاً» في «سعّر» المجمَّدة كذلك');
    });

    // ── Q5: يوم الخادم ────────────────────────────────────────────────────────────────────────────────────────────
    await step('Q5 price entry day from the server', async () => {
      const late = clone(F.SHEET_IQD);
      late.rows[4].line.price_on = TODAY;
      await openSheet(IDS.ali, 'table_eggs', { account_sheet: sheetRpc({ [`${IDS.ali}|table_eggs`]: late }) });
      await press(first('acs-price', rowsOf()[4]));
      await typeIn(labelled('السعر (دينار للكارتون)'), '72000');
      const amount = halfAway(units('1800', 3) * units('72000', 4), 10n ** 7n * 360n);
      t.eq(first('acs-price-preview')?.textContent, `5 كراتين × 72,000 دينار للكارتون = ${group(amount.toString())} دينار، ويُكتب القيد بتاريخ 06/12/2026.`, 'Q5 «سعّر»: يوم القيد كما يكتبه الخادم (price_on)، لا يوم السطر 04/12/2026');
    });

    await step('Q5 new account day from the server', async () => {
      await openSection('table_eggs', { open_account: (args) => F.accountOpened(args), record_opening_balance: (args) => F.cashOpened(args) });
      await press(first('acs-new-account'));
      const shownDay = labelled('بتاريخ')?.value;
      await pickParty('علي حسين');
      await typeIn(labelled('المبلغ (دينار)'), '25,000');
      await typeIn(labelled('بتاريخ'), '07/12/2026');
      await submitDialog();
      t.same([shownDay, alerts(), env.calls('open_account').length], ['06/12/2026', ['التاريخ بعد اليوم.'], 0], 'Q5 «حساب جديد»: اليوم الافتراضي يوم الخادم (section_accounts.today)، وما بعده يُرفض قبل الإرسال');
    });

    // ── Q6: المادّة التي تتابع الانتهاء ───────────────────────────────────────────────────────────────────────────────
    await step('Q6 expiry-tracked items', async () => {
      const oil = F.uid(0x105);
      const feed = clone(F.FORM.feed);
      feed.items.push({ id: oil, name: 'زيت الصويا', kind: 'raw', base_unit: 'kg', store_ok: false });
      const medicine = clone(F.FORM.medicine);
      medicine.items[0].store_ok = false;
      const forms = { feed, medicine };
      const rpc = { account_form_options: (args) => clone(forms[args.p_section]), record_account_line: (args) => F.lineSaved(args) };
      await openSheet(IDS.noor, 'feed', rpc);
      await press(first('acs-new-line'));
      await choose(first('acs-line-item'), oil);
      await typeIn(labelled('الكمية (كيلو)'), '100');
      await typeIn(labelled('السعر (دينار للكيلو)'), '1500');
      await submitDialog();
      const feedSide = [alerts(), env.calls('record_account_line').length];
      await env.unmount();
      await openSheet(IDS.pharma, 'medicine', rpc);
      await press(first('acs-new-line'));
      await choose(first('acs-line-item'), IDS.items.vaccine);
      await choose(first('acs-line-warehouse'), IDS.warehouses.pharmacy);
      await typeIn(labelled('الكمية'), '10');
      await typeIn(labelled('السعر (دولار للوحدة)'), '12.5');
      await typeIn(labelled('سعر الصرف (دينار للدولار)'), '1310');
      await submitDialog();
      t.same(
        [feedSide, [alerts(), env.calls('record_account_line').length]],
        [
          [['«زيت الصويا» تتابع تاريخ الانتهاء؛ سجّل شراءها من ملفّ المادّة لتكتب تاريخ انتهائها، أو أطفئ «يدخل المخزن».'], 0],
          [['«لقاح نيوكاسل» تتابع تاريخ الانتهاء؛ سجّل شراءها من ملفّ المادّة لتكتب تاريخ انتهائها، أو اكتب السطر «مبلغ».'], 0],
        ],
        'Q6 مادّة بالكيلو تتابع الانتهاء في العلف (لا «وحدة غير الكيلو»)، ودواء يتابعه: جملة السبب وبديله، ولا نداء',
      );
    });

    // ── Q7: «صندوق الدولار» بمدّته في الرابط ─────────────────────────────────────────────────────────────────────────
    await step('Q7 fx box period in the link', async () => {
      const statementFor = (args) => ({ ...clone(F.FX_STATEMENT), from: args.p_from, to: args.p_to });
      env.fresh({ session: owner, rpc: { fx_box_statement: statementFor } });
      await env.mount('/accounts/fx-box?from=2026-10-01&to=2026-10-31', ROUTES);
      const firstRead = env.calls('fx_box_statement');
      const body = globalThis.document.body;
      await typeIn(labelled('من', body), '01/11/2026');
      await typeIn(labelled('إلى', body), '30/11/2026');
      fire(first('apply-period')?.parentNode, 'submit');
      await settle();
      await settle();
      const back = '/accounts/fx-box?from=2026-11-01&to=2026-11-30';
      t.same(
        [firstRead, env.calls('fx_box_statement').slice(1), env.location()?.search],
        [[{ p_from: '2026-10-01', p_to: '2026-10-31' }], [{ p_from: '2026-11-01', p_to: '2026-11-30' }], '?from=2026-11-01&to=2026-11-30'],
        'Q7 المدّة من الرابط، واختيار مدّة يكتبها في الرابط ويقرأ بها',
      );
      t.same(
        descendants(tablesIn(body)[0]).filter((n) => n.localName === 'a').map((n) => n.getAttribute('href')),
        [sheetHref('hatching_eggs', IDS.samir, back), sheetHref('medicine', IDS.pharma, back)],
        'Q7 المستند يفتح الورقة برجوعٍ إلى الكشف بمدّته',
      );
      await env.unmount();
      await openSheet(IDS.samir, 'hatching_eggs', {}, back);
      t.same([first('back')?.getAttribute('href'), first('back')?.textContent], [back, 'رجوع إلى «صندوق الدولار»'], 'Q7 الرجوع من الورقة باسم «صندوق الدولار» وإلى مدّته');
      await env.unmount();
      env.fresh({ session: owner, rpc: { fx_box_statement: statementFor } });
      await env.mount('/accounts/fx-box?from=2026-12-01&to=2026-11-01', ROUTES);
      const today = m.localDay();
      t.same(env.calls('fx_box_statement'), [{ p_from: `${today.slice(0, 4)}-01-01`, p_to: today }], 'Q7 مدّة مقلوبة في الرابط: الافتراض (أوّل السنة حتى اليوم)');
    });

    await step('Q7 the period fields follow the link', async () => {
      // الصفحة مفتوحة بمدّة نوفمبر ثمّ رابط «صندوق الدولار» بلا مدّة (القائمة): القراءة والخانتان بالافتراض، لا بنوفمبر.
      let go = null;
      const FxWithLink = () => {
        go = m.useNavigate();
        return m.h(m.FxBoxPage);
      };
      env.fresh({ session: owner, rpc: { fx_box_statement: (args) => ({ ...clone(F.FX_STATEMENT), from: args.p_from, to: args.p_to }) } });
      await env.mount('/accounts/fx-box?from=2026-11-01&to=2026-11-30', [['/accounts/fx-box', FxWithLink]]);
      const body = globalThis.document.body;
      const before = [labelled('من', body)?.value, labelled('إلى', body)?.value];
      m.flushSync(() => go('/accounts/fx-box'));
      await settle();
      await settle();
      const today = m.localDay();
      const day = (iso) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}`;
      t.same(
        [before, env.calls('fx_box_statement').at(-1), [labelled('من', body)?.value, labelled('إلى', body)?.value]],
        [['01/11/2026', '30/11/2026'], { p_from: `${today.slice(0, 4)}-01-01`, p_to: today }, [day(`${today.slice(0, 4)}-01-01`), day(today)]],
        'Q7 خانتا المدّة تتبعان الرابط حين يتغيّر والصفحة مفتوحة',
      );
    });

    // ── Q8: الملاحظة سطرٌ واحد وآخر خانة ─────────────────────────────────────────────────────────────────────────────
    await step('Q8 the note is a one-line last field', async () => {
      for (const [partyId, section] of [
        [IDS.ali, 'table_eggs'],
        [IDS.noor, 'feed'],
        [IDS.pharma, 'medicine'],
      ]) {
        await openSheet(partyId, section);
        await press(first('acs-new-line'));
        const note = labelled('الملاحظة (اختيارية)');
        const form = inside(dialogNode()).find((n) => n.localName === 'form');
        t.same(
          [note?.localName, note?.getAttribute('maxLength') ?? note?.getAttribute('maxlength'), fieldsIn(form).at(-1) === note, fieldsIn(form).some((n) => n.localName === 'textarea')],
          ['input', '500', true, false],
          `Q8 ${section}: الملاحظة input بحدّ 500 وهي آخر خانة (Enter فيها يحفظ، lib/formKeys)، ولا textarea في النافذة`,
        );
        await env.unmount();
      }
    });

    // ── Q9: الجهة المؤرشفة ────────────────────────────────────────────────────────────────────────────────────────
    await step('Q9 archived party', async () => {
      const archived = clone(F.SHEET_IQD);
      archived.party.archived = true;
      archived.summary.opening_exists = false;
      await openSheet(IDS.ali, 'table_eggs', { account_sheet: sheetRpc({ [`${IDS.ali}|table_eggs`]: archived }) });
      t.same(
        ['acs-new-line', 'acs-receive', 'acs-pay', 'acs-opening', 'acs-transfer'].map((name) => byAction(name).length),
        [0, 1, 1, 0, 0],
        'Q9 المؤرشفة: «قبض» و«صرف» وحدهما (الخادم يرفض السطر والرصيد السابق والنقل)',
      );
      const pendingRow = rowsOf()[4];
      t.same(
        [text().includes('الجهة مؤرشفة: تقبل القبض والصرف والإلغاء، ولا يُكتب لها سطر ولا رصيد سابق ولا نقل حتى تُعاد.'), text().includes('لا يُكتب على حسابها'), byAction('acs-price', pendingRow).length, byAction('acs-void', pendingRow).length],
        [true, false, 0, 1],
        'Q9 الجملة تقول ما تقبله، ولا «سعّر» للباقي، و«ألغِ» باقٍ',
      );
      await env.unmount();
      const empty = clone(F.SHEET_CHICKS);
      empty.party.archived = true;
      await openSheet(IDS.ali, 'chicks', { account_sheet: () => clone(empty) });
      t.same([text().includes('لا سطر في هذا الحساب.'), text().includes('«سطر جديد»')], [true, false], 'Q9 الورقة الفارغة للمؤرشفة لا تدلّ على «سطر جديد» الغائب');
    });

    // ── Q10 وQ11: ما لا يُطبع لا يُصدَّر ────────────────────────────────────────────────────────────────────────────
    await step('Q10 Q11 print and export', async () => {
      await openSheet(IDS.noor, 'feed');
      const rows = rowsOf();
      const actions = descendants(rows[2].children[6]).find((n) => n.getAttribute('data-print') === 'hide');
      t.same([actions?.textContent, m.unseen(actions)], ['لا يُلغى هنا: يومه في فترة مقفلة.', true], 'Q10 أزرار الصفّ وسبب المنع (data-print="hide") لا تُرى في الملفّ');
      const read = m.readTable(sheetTable(), ['number', 'number', 'number', 'number', 'text', 'text', 'text']);
      const notes = read.body.map((row) => row[6]?.v ?? null);
      t.same(
        [notes, notes.some((note) => (note ?? '').includes('لا يُلغى هنا'))],
        [rows.map((tr) => noteOf(tr.children[6]).replace(/\s+/gu, ' ').trim()), false],
        'Q10 خلية الملاحظة في إكسل وPDF = الملاحظة كما تُطبع، بلا «لا يُلغى هنا…»',
      );
      t.same(
        ['acs-new-line', 'acs-receive', 'acs-pay', 'acs-opening', 'acs-transfer'].map((name) => [byAction(name).length, first(name)?.getAttribute('data-print')]),
        [
          [1, 'hide'],
          [1, 'hide'],
          [1, 'hide'],
          [1, 'hide'],
          [1, 'hide'],
        ],
        'Q11 أزرار رأس الورقة الخمسة لا تُطبع',
      );
    });

    // ── Q12: «بالدينار» بكلمته ───────────────────────────────────────────────────────────────────────────────────────
    await step('Q12 converted dinars by side', async () => {
      const usd = clone(F.SHEET_USD);
      usd.summary.converted = '-326903';
      usd.rows[2].rate = 1310;
      usd.rows[2].converted = '-655000';
      await openSheet(IDS.samir, 'hatching_eggs', { account_sheet: sheetRpc({ [`${IDS.samir}|hatching_eggs`]: usd }) });
      const stat = descendants(first('acs-total-stats')).find((n) => n.getAttribute('data-stat') === 'converted');
      const note = noteOf(rowsOf()[2].children[6]);
      t.same(
        [stat?.children[1]?.textContent, note.includes('سعر الصرف 1,310، بالدينار 655,000'), note.includes('-655')],
        ['له 326,903 دينار', true, false],
        'Q12 «بالدينار» في «الحساب الكلي» بكلمته (له)، وفي الملاحظة بلا إشارة (العمود يقول الجهة)',
      );
    });

    // ── Q13: كلفة المخزن بالدينار لسطر بالدولار ──────────────────────────────────────────────────────────────────────
    // سعر الوحدة بالدينار = round(السعر × سعر الصرف) إلى فلس، والكلفة = round(الكمية × سعر الوحدة) إلى دينار: تقريبٌ واحد كما يكتبها
    // record_purchase (0.1455 × 1,305 = 189.8775 ← 189.88، و2.125 × 189.88 = 403.495 ← 403؛ والتقريبان كانا 404).
    const unitFils = halfAway(units('0.1455', 4) * units('1305', 2), 10n ** 4n);
    const stockDinars = halfAway(units('2.125', 3) * unitFils, 10n ** 5n);
    const filsText = (fils) => `${group((fils / 100n).toString())}.${(fils % 100n).toString().padStart(2, '0')}`;
    await step('Q13 store cost of a dollar line', async () => {
      await openSheet(IDS.pharma, 'medicine', { record_account_line: (args) => F.lineSaved(args) });
      await press(first('acs-new-line'));
      await choose(first('acs-line-item'), IDS.items.vaccine);
      await choose(first('acs-line-warehouse'), IDS.warehouses.pharmacy);
      await typeIn(labelled('الكمية'), '2.125');
      await typeIn(labelled('السعر (دولار للوحدة)'), '0.1455');
      await typeIn(labelled('سعر الصرف (دينار للدولار)'), '1,305');
      t.same([unitFils, stockDinars], [18988n, 403n], 'Q13 شرط: الحساب المستقلّ 189.88 للوحدة و403 دينار');
      t.eq(first('acs-line-store-cost')?.textContent, `يدخل المخزن بكلفة ${group(stockDinars.toString())} دينار (${filsText(unitFils)} دينار للوحدة).`, 'Q13 المعاينة تقول كلفة المخزن بالدينار بتقريب record_purchase الواحد');
      await env.unmount();
      // صفّ سطر بالدولار دخل المخزن: الملاحظة تقول كلفته بالدينار كما سُجّلت (receipt.stock_value).
      const sheet = clone(F.SHEET_MEDICINE_USD);
      const line = {
        ...clone(F.LINE_L4),
        id: F.uid(0x408),
        direction: -1,
        qty: '2.125',
        qty_unit: 'base',
        price: '0.1455',
        price_unit: 'base',
        amount: '0.31',
        rate: '1305',
        converted: '-405',
        halls: [],
        item: { id: IDS.items.vaccine, name: 'لقاح نيوكاسل', base_unit: 'pc' },
        store: true,
        receipt: { id: F.uid(0x602), doc_no: 'GR-2026-0009', status: 'posted', warehouse_name: 'مخزن الأدوية', stock_value: stockDinars.toString() },
        on_date: TODAY,
        priced_on: TODAY,
      };
      sheet.summary = { ...sheet.summary, credit: '0.31', balance: '-0.31', converted: '-405' };
      sheet.rows = [{ ...clone(F.SHEET_USD.rows[1]), n: 1, key: `x:${F.uid(0x315)}`, on_date: TODAY, entry_id: F.uid(0x315), doc_id: line.id, debit: null, credit: '0.31', balance: '-0.31', rate: '1305', converted: '-405', line }];
      await openSheet(IDS.pharma, 'medicine', { account_sheet: () => clone(sheet) });
      t.eq(
        noteOf(rowsOf()[0].children[6]),
        'لقاح نيوكاسل، دخل مخزن «مخزن الأدوية» بالاستلام GR-2026-0009، بكلفة 403 دينار في المخزن، سعر الصرف 1,305، بالدينار 405',
        'Q13 الملاحظة: كلفة المخزن بالدينار (403) بجانب «بالدينار» (405)، فالفرق مقروء',
      );
      await env.unmount();
      await openSheet(IDS.noor, 'feed');
      t.ok(!noteOf(rowsOf()[0].children[6]).includes('بكلفة'), 'Q13 سطر بالدينار دخل المخزن: كلفته المبلغ نفسه، بلا «بكلفة»');
    });

    // ── Q14: «أضف مادّة» ثمّ الرجوع إلى الورقة ──────────────────────────────────────────────────────────────────────
    await step('Q14 add an item and come back', async () => {
      await openSheet(IDS.noor, 'feed');
      await press(first('acs-new-line'));
      const feedSheet = where();
      t.eq(
        all().find((n) => n.textContent === 'مادّة غير موجودة؟ أضفها من «المخزن»، وبعد حفظها تعود إلى هذه الورقة.')?.localName ?? null,
        'p',
        'Q14 التلميح يقول إنّ الرجوع إلى هذه الورقة',
      );
      await press(first('acs-line-add-item'));
      t.same([where(), isOpen(), m.isWindowDirty()], [inventoryHref('raw', feedSheet), false, false], 'Q14 سطرٌ فارغ: إلى «أضف مادّة» للعلف (raw) برجوعٍ إلى الورقة، بلا سؤال');
      await env.unmount();
      await openSheet(IDS.noor, 'feed');
      await press(first('acs-new-line'));
      await typeIn(labelled('الكمية (كيلو)'), '100');
      await press(first('acs-line-add-item'));
      const asked = [
        dialogTitle(),
        text().includes('ما كتبته في «سطر جديد» لا يُحفظ. تُفتح «أضف مادّة» في المخزن، وبعد حفظ المادّة تعود إلى ورقة «معمل النور» لتكتب السطر من جديد.'),
        byAction('acs-line-leave').length,
        m.isWindowDirty(),
        where(),
      ];
      await press(buttonNamed('ابقَ في السطر'));
      const kept = [dialogTitle(), labelled('الكمية (كيلو)')?.value];
      await press(first('acs-line-add-item'));
      await press(first('acs-line-leave'));
      t.same(
        [asked, kept, [where(), isOpen(), m.isWindowDirty()]],
        [
          ['تترك السطر الذي كتبته؟', true, 1, true, feedSheet],
          ['سطر جديد — مواد العلف', '100'],
          [inventoryHref('raw', feedSheet), false, false],
        ],
        'Q14 سطرٌ مكتوب: سؤالٌ يسمّي ما يضيع والرجوع، والنافذة «فيها ما لم يُحفظ»؛ «ابقَ» يعيد السطر كما كُتب، و«اترك» يفتح «أضف مادّة»',
      );
      await env.unmount();
      await openSheet(IDS.pharma, 'medicine');
      await press(first('acs-new-line'));
      const medicineSheet = where();
      await press(first('acs-line-add-item'));
      t.eq(where(), inventoryHref('medicine', medicineSheet), 'Q14 الأدوية: «أضف مادّة» بنوع الدواء');
    });
  } finally {
    await settle();
    restoreDom();
    if (saved.session) Object.defineProperty(globalThis, 'sessionStorage', saved.session);
    else delete globalThis.sessionStorage;
    if (saved.local) Object.defineProperty(globalThis, 'localStorage', saved.local);
    else delete globalThis.localStorage;
    delete globalThis.__mb;
  }
}
