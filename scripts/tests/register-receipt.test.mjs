// سجلّ العملاء وسند القبض وصفحة السند (عقد 0042 §و والشاشتان د وهـ، كلمة المالك 2026-12-05): react-dom الحقيقي على DOM صغير (dom.mjs) يرسم
// RegisterPage وReceiptPage وVoucherPage الحقيقية، وrepo الحقيقي (register وparties وstatement وcash: المحلّلات وبناء النداءات) على core بديل يجيب
// بجواب parties_register بشكله في العقد (الدالّة لم تُطبَّق على أيّ قاعدة بعد: العيّنة مكتوبة هنا من العقد، ومجاميعها تُحسب هنا من صفوفها)، وبعيّنات
// القاعدة الحقيقية للكشف والسند (fixtures/money-b.json)؛ وhtml-to-image بديل يسجّل ما يُصوَّر.
// P المحلّل: الشكل بالضبط، والصرامة (خانة غائبة، ومبلغ رقماً لا نصّاً، و«لنا» أو «له» أو مجموع سالباً، ومؤشّر بغير شكله)، وبناء النداء (البحث مطبَّعاً،
//   والفارغ null، والمؤشّر كما هو، والحدّ 100)، و«الدالّة غير موجودة» بالمصنّف الحقيقيّ (PGRST202 و42883) لا بغيرهما.
// G السجلّ: الأعمدة (الجهة والهاتف تحت الاسم | لنا | له | ما تبقى | سند قبض آخراً)، وسطر «لنا عند الناس · علينا للناس» فوق الجدول، وجلال «3,000,000
//   علينا» والزبون «لنا»، والمجموع من totals لا من الصفحة المحمّلة، والبحث في الرابط، و«حمّل المزيد» بالمؤشّر، والصفّ يفتح الكشف، و«سند قبض» لكلّ صفّ
//   وفي الرأس.
// M الدالّة غير موجودة: جملة بطريقين قائمين لا «تعذّر» يُعاد (السجلّ وبحث السند)، وغيرها من الأخطاء «تعذّر» كما هو.
// R سند القبض: البحث ← الاختيار ← ما تبقى لكلّ حساب ← المبلغ ← «احفظ» ← record_party_payment بالمطلوب ← صفحة السند ?done=1؛ والطلب محفوظ قبل أن
//   يخرج ويُمحى بعد الجواب؛ ولمستان سريعتان قبض واحد.
// O بلا اتّصال: «احفظ» (و«أعد المحاولة») معطّل بجملة ولا نداء، ويعود بعودة الاتّصال.
// U نتيجة مجهولة: الشاشة مجمَّدة بما أُرسل، والإعادة بالمرجع نفسه، وبعد الرجوع والعودة، وبعد إعادة التحميل (حزمة ثانية: ذاكرة فارغة)؛ والرفض الأكيد
//   يمحوه ويعيد الخانات بمرجع جديد؛ و«سُجّلت من محاولة سابقة» تفتح الكشف.
// W صفحة السند ?done=1: «حُفظ سند القبض» برقمه، و«أرسل على واتساب» أوّلاً؛ الصورة تُجهَّز فور التحميل، والضغطة تنادي navigator.share داخلها
//   بالملفّ الجاهز؛ والرفض «أرسله» بضغطة جديدة، وبلا مشاركة بالملفّات تنزيل؛ و«ملفّ PDF» ملفّ حقيقيّ؛ و«اطبع» بعنوانه؛ وخطّ السند أكبر (papers.css).
// ومن المراجعة العدائية (2026-12-05، كلّ فحص فشل على الشفرة قبل إصلاحه): U7 وU8 جوابٌ لا يُقرأ بعد الإرسال (ربّما ثبت) كالمجهولة: مجمَّدة بالمرجع نفسه
//   والطلب باقٍ، وبعد المغادرة «لم تُعرف» لا «لم يُسجَّل»؛ R8 الفائض قبل الحفظ؛ R9 يوم الخادم لا ساعة الجهاز (التاريخ الافتراضيّ، وحدّ الأيام السبعة، وأوّل
//   مدّة الكشف)؛ G1 وG8 الهاتف تحت الاسم وسطر الخلاصة فوق الجدول؛ W9 الرجوع من مستند سدّده السند بلا ?done=1؛ R10 الخانات مقفولة أثناء الحفظ؛ U9 الطلب
//   المعلَّق في localStorage فتبويب ثانٍ يفتح مجمَّداً، وU10 بلا localStorage الذاكرة وحدها.
import { build } from 'esbuild';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { Comment, Text } from './dom.mjs';
import { byAction, click, clone, createEnv, descendants, Element, FIXTURE, fils, fire, first, fmtDay, installDom, money, ROOT, SESSION, settle, tableOf, tablesIn, text, typeIn } from './money-b-dom.mjs';

// عيّنات القاعدة الحقيقية (supabase/tests/register.test.mjs بـREGISTER_SAMPLES_OUT=scripts/tests/fixtures/register-0042.json، اليوم المثبَّت
// 2026-12-03): تمرّ بالمحلّل الحقيقيّ وتُرسم بها الصفحة (تكامل 0042، القسم I). ملفّ غائب يُفشل الفحص لا يتخطّاه.
const REAL = JSON.parse(readFileSync(path.join(ROOT, 'scripts', 'tests', 'fixtures', 'register-0042.json'), 'utf8'));
const ERRORS = JSON.stringify(path.join(ROOT, 'src', 'lib', 'errors.ts'));
const STUBS = {
  session: 'export const useSession = () => globalThis.__mb.session; export const sessionStore = { get: () => globalThis.__mb?.session ?? { status: "loading" } };',
  // core بديل لملفّات repo وحدها: call من globalThis.__mb، والملفّ الحقيقي يبني الطلب ويقرأ الجواب.
  core: `import { RejectedError, ZeroRowsError } from ${ERRORS};
export const call = (fn, args) => globalThis.__mb.rpc(fn, args);
export const send = async (make) => ({ result: await make(globalThis.__mb.db()), wasOnline: true });
export const classifyPostgrest = (error) => new RejectedError(error.code ?? 'x', error.hint ?? null);
export const explained = async (error) => error;
export const updatedRows = () => { throw new ZeroRowsError(); };
export const authed = async () => ({ db: null });
export const unknownConstraint = () => '';`,
  Toast: 'export const toast = (spec) => { globalThis.__mb.toasts.push(spec); }; export function Toaster() { return null; }',
  image: 'export const toBlob = (node, options) => globalThis.__mb.toBlob(node, options); export const toJpeg = (node, options) => globalThis.__mb.toJpeg(node, options);',
};
const plugins = [
  {
    name: 'register-receipt-stubs',
    setup(b) {
      b.onResolve({ filter: /\/lib\/session$/ }, () => ({ path: 'session', namespace: 'rr-stub' }));
      b.onResolve({ filter: /\/Toast$/ }, () => ({ path: 'Toast', namespace: 'rr-stub' }));
      b.onResolve({ filter: /^html-to-image$/ }, () => ({ path: 'image', namespace: 'rr-stub' }));
      b.onResolve({ filter: /^\.\/core$/ }, (args) => (args.importer.replace(/\\/g, '/').includes('src/lib/repo/') ? { path: 'core', namespace: 'rr-stub' } : undefined));
      b.onLoad({ filter: /.*/, namespace: 'rr-stub' }, (args) => ({ contents: STUBS[args.path], resolveDir: ROOT, loader: 'js' }));
      b.onResolve({ filter: /\.css(\?raw)?$/ }, () => ({ path: 'css', namespace: 'rr-css' }));
      b.onLoad({ filter: /.*/, namespace: 'rr-css' }, () => ({ contents: '', loader: 'js' }));
    },
  },
];
const DEFINE = { 'import.meta.env.DEV': 'false', __APP_VERSION__: '"test"', 'process.env.NODE_ENV': '"production"' };

async function bundleCode() {
  const entry = [
    "export { createElement as h } from 'react';",
    "export { createRoot } from 'react-dom/client';",
    "export { flushSync } from 'react-dom';",
    "export { MemoryRouter, Routes, Route, useLocation } from 'react-router-dom';",
    "export { default as RegisterPage, receiptPath, registerPath } from './src/pages/accounts/register/RegisterPage.tsx';",
    "export { default as ReceiptPage, voucherDonePath } from './src/pages/accounts/register/ReceiptPage.tsx';",
    "export { default as VoucherPage, VOUCHER_IMAGE_WIDTH, voucherFileName } from './src/pages/accounts/vouchers/VoucherPage.tsx';",
    "export { statementPath } from './src/pages/accounts/debts/DebtsPage.tsx';",
    "export { isMissingFunction, loadRegister, parseRegister, REGISTER_PAGE } from './src/lib/repo/register.ts';",
    "export { readReceiptPending, receiptPendingKey, storeReceiptPending } from './src/pages/accounts/register/receiptPending.ts';",
    "export { onlineStore } from './src/lib/online.ts';",
    "export { fmtPhone } from './src/lib/format.ts';",
    "export { NetworkError, RejectedError, UnknownOutcomeError } from './src/lib/errors.ts';",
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
    define: DEFINE,
    plugins,
  });
  return result.outputFiles[0].text;
}
/** نسخة مستقلّة من الحزمة نفسها (ذاكرة وحدات فارغة) بعنوان مختلف: «إعادة تحميل» التبويب، وsessionStorage هو هو. */
const instance = (code, tag) => import(`data:text/javascript;base64,${Buffer.from(`${code}\n// register-receipt ${tag}\n`).toString('base64')}`);

/** المصنّف الحقيقيّ (core.ts بلا بديل) مع isMissingFunction: الدالّة الغائبة كما يرجعها PostgREST فعلاً. */
async function classifierBundle() {
  const result = await build({
    stdin: { contents: "export { classifyPostgrest } from './src/lib/repo/core.ts'; export { isMissingFunction } from './src/lib/repo/register.ts'; export { RejectedError } from './src/lib/errors.ts';", resolveDir: ROOT, loader: 'ts' },
    bundle: true,
    write: false,
    format: 'esm',
    platform: 'node',
    target: 'node20',
    logLevel: 'silent',
    define: { 'import.meta.env.DEV': 'false', __APP_VERSION__: '"test"' },
  });
  return import(`data:text/javascript;base64,${Buffer.from(result.outputFiles[0].text).toString('base64')}`);
}

// ── العيّنات ─────────────────────────────────────────────────────────────────────────────────────────────────────
const ST = FIXTURE.party_statement_v2;
const CUSTOMER = ST.customer.party;
const [BOOK] = ST.customer.books;
const VOUCHER = FIXTURE.voucher_detail.receipt;
const uid = (n) => `00000000-0000-4000-8042-${String(n).padStart(12, '0')}`;
// صفوف parties_register بشكل العقد (§و): المال نصوص عشرية بالدينار كبقيّة القرّاء. جلال مورّد: دفعنا له 5,000,000 («لنا»)، واشترينا منه 8,000,000
// («له»)، فما تبقى 3,000,000 علينا (كلمة المالك). والزبون بعيّنة الكشف: ما تبقى عليه لنا = ختام حسابه الوحيد.
const JALAL = { party_id: uid(1), name: 'جلال', phone: '9647701234567', is_customer: false, is_supplier: true, debit: '5000000', credit: '8000000', balance: '-3000000', last_on: '2026-12-04' };
const HAJI = { party_id: CUSTOMER.id, name: CUSTOMER.name, phone: CUSTOMER.phone, is_customer: true, is_supplier: false, debit: BOOK.total_debit, credit: BOOK.total_credit, balance: BOOK.closing, last_on: '2026-11-09' };
const EVEN = { party_id: uid(3), name: 'مورّد مسدَّد', phone: null, is_customer: false, is_supplier: true, debit: '100000', credit: '100000', balance: '0', last_on: '2026-11-01' };
const ROWS = [JALAL, HAJI, EVEN];
const dinar = (amount) => (amount / 100n).toString();
/** مجموع العقد لكلّ الصفوف المطابقة: «لنا» و«له»، والأرصدة الموجبة والسالبة (بلا إشارة) كلٌّ وحده. */
function totalsOf(rows) {
  let debit = 0n;
  let credit = 0n;
  let receivable = 0n;
  let payable = 0n;
  for (const row of rows) {
    debit += fils(row.debit);
    credit += fils(row.credit);
    const balance = fils(row.balance);
    if (balance > 0n) receivable += balance;
    else payable -= balance;
  }
  return { parties: rows.length, debit: dinar(debit), credit: dinar(credit), receivable: dinar(receivable), payable: dinar(payable) };
}
/** parties_register بديل كالعقد: البحث بالاسم أو الهاتف، والصفحة بحدّها ومؤشّرها { key, id }، والمجموع لكلّ المطابق لا للصفحة. */
const registerRpc = (rows, { pageSize = null } = {}) => (args) => {
  const query = args.p_search;
  const hit = query === null ? rows : rows.filter((row) => row.name.includes(query) || (row.phone ?? '').includes(query));
  const size = Math.min(args.p_limit, pageSize ?? args.p_limit);
  const start = args.p_after ? hit.findIndex((row) => row.party_id === args.p_after.id) + 1 : 0;
  const page = hit.slice(start, start + size);
  const last = page.at(-1);
  return { rows: clone(page), next: start + size < hit.length && last ? { key: last.name, id: last.party_id } : null, totals: totalsOf(hit) };
};
const BOX = { account_id: uid(0xb1), name: 'الصندوق الرئيسي', kind: 'cash', archived: false, version: 1, has_opening: true, opening: '0', inflow: '0', outflow: '0', closing: '1000000' };
const pad = (n, size = 2) => String(n).padStart(size, '0');
const dayOf = (at) => `${pad(at.getFullYear(), 4)}-${pad(at.getMonth() + 1)}-${pad(at.getDate())}`;
const TODAY = dayOf(new Date());
const daysAgo = (n) => {
  const at = new Date();
  at.setDate(at.getDate() - n);
  return dayOf(at);
};
/** report_cash_balances بيوم الخادم (to حين p_to = null). */
const cashRpc = (accounts = [BOX], to = TODAY) => () => ({ to, accounts: clone(accounts), total: { opening: '0', inflow: '0', outflow: '0', closing: '1000000' } });
/** أوّل مدّة الصناديق في سند القبض: ثابت لا من ساعة الجهاز (رصيدها الختاميّ لا يتغيّر بأوّل المدّة). */
const BOXES_FROM = '2000-01-01';
/**
 * party_statement_v2 بيوم الخادم: يوم العيّنة الحقيقيّة مضى (2026-11-10)، فيوم الخادم في الفحوص اليوم إلّا فحص يوم الخادم (R9)؛ وpatch يغيّر الجواب
 * (ختام الحساب، أو حساب ثانٍ).
 */
const statementRpc = (today = TODAY, patch = null) => () => {
  const answer = { ...clone(ST.customer), today };
  patch?.(answer);
  return answer;
};
/** خانة مقفولة: معطّلة بنفسها أو داخل fieldset معطّل (المتصفّح يقفل كلّ ما فيه). */
const lockedField = (node) => {
  if (!node) return null;
  if (node.hasAttribute('disabled')) return true;
  for (let up = node.parentNode; up; up = up.parentNode) if (up.localName === 'fieldset' && up.hasAttribute?.('disabled')) return true;
  return false;
};
const posted = (args) => ({ id: args.p_id, kind: 'payment', doc_no: 'RC-2026-0099', on_date: args.p_on_date });
/** السند الذي حفظه record_party_payment كما يقرؤه voucher_detail: سدّد من فاتورة الزبون المفتوحة. */
const savedVoucher = (entryId, amount = '10000') => ({ ...clone(VOUCHER), entry_id: entryId, doc_no: 'RC-2026-0099', amount, on_date: TODAY, allocations: [{ ...clone(VOUCHER.allocations[0]), amount }], unallocated: '0' });
const KEY = `accounts.receipt.pending:u-1:org-1:${HAJI.party_id}`;
const RECEIPT_URL = `/accounts/receipt/new?party=${HAJI.party_id}&back=%2Faccounts%2Fregister`;
const doneUrl = (entryId) => `/accounts/voucher/${entryId}?done=1&back=%2Faccounts%2Fregister`;
// JPEG حقيقيّ صغير (3×4 نقاط، من Pillow، عيّنة day-balance.test): ملفّ PDF يُبنى منه بـsrc/lib/pdf.ts الحقيقيّ.
const JPEG =
  'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAYEBQYFBAYGBQYHBwYIChAKCgkJChQODwwQFxQYGBcUFhYaHSUfGhsjHBYWICwgIyYnKSopGR8tMC0oMCUoKSj/2wBDAQcHBwoIChMKChMoGhYaKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCj/wAARCAAEAAMDASIAAhEBAxEB/8QAHwAAAQUBAQEBAQEAAAAAAAAAAAECAwQFBgcICQoL/8QAtRAAAgEDAwIEAwUFBAQAAAF9AQIDAAQRBRIhMUEGE1FhByJxFDKBkaEII0KxwRVS0fAkM2JyggkKFhcYGRolJicoKSo0NTY3ODk6Q0RFRkdISUpTVFVWV1hZWmNkZWZnaGlqc3R1dnd4eXqDhIWGh4iJipKTlJWWl5iZmqKjpKWmp6ipqrKztLW2t7i5usLDxMXGx8jJytLT1NXW19jZ2uHi4+Tl5ufo6erx8vP09fb3+Pn6/8QAHwEAAwEBAQEBAQEBAQAAAAAAAAECAwQFBgcICQoL/8QAtREAAgECBAQDBAcFBAQAAQJ3AAECAxEEBSExBhJBUQdhcRMiMoEIFEKRobHBCSMzUvAVYnLRChYkNOEl8RcYGRomJygpKjU2Nzg5OkNERUZHSElKU1RVVldYWVpjZGVmZ2hpanN0dXZ3eHl6goOEhYaHiImKkpOUlZaXmJmaoqOkpaanqKmqsrO0tba3uLm6wsPExcbHyMnK0tPU1dbX2Nna4uPk5ebn6Onq8vP09fb3+Pn6/9oADAMBAAIRAxEAPwD6pooooA//2Q==';
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const body = () => globalThis.document.body;
/** خانة بعنوانها (Field: label for ← id). */
const fieldByLabel = (scope, label) => {
  const tag = descendants(scope).find((n) => n.localName === 'label' && n.textContent.startsWith(label));
  const target = tag?.getAttribute('for');
  return descendants(scope).find((n) => (n.localName === 'input' || n.localName === 'select') && n.getAttribute('id') === target) ?? null;
};
const amountInput = () => fieldByLabel(first('receipt-form') ?? body(), 'المبلغ (دينار)');
const disabled = (node) => Boolean(node?.hasAttribute('disabled'));
/** قاعدة CSS بمحدِّدها بالضبط داخل نصّ ← خصائصها. */
function rule(css, selector) {
  const at = css.indexOf(`${selector} {`);
  if (at < 0) return null;
  const block = css.slice(css.indexOf('{', at) + 1, css.indexOf('}', at));
  return Object.fromEntries([...block.matchAll(/([\w-]+):\s*([^;]+);/gu)].map((m) => [m[1], m[2].trim()]));
}

export default async function (t) {
  // ── P: المحلّل بالمصنّف الحقيقيّ (قبل DOM: core الحقيقي يقرأ window إن وُجد) ───────────────────────────────────────
  try {
    const real = await classifierBundle();
    const missing = real.classifyPostgrest({ code: 'PGRST202', message: 'Could not find the function public.parties_register(p_after, p_limit, p_search) in the schema cache', hint: null }, 404, 'rpc', true);
    const undefinedFn = real.classifyPostgrest({ code: '42883', message: 'function public.parties_register(text, jsonb, integer) does not exist' }, 404, 'rpc', true);
    const forbidden = real.classifyPostgrest({ code: 'P0001', message: 'forbidden' }, 400, 'rpc', true);
    const offline = real.classifyPostgrest({}, 0, 'rpc', false);
    t.same(
      [missing, undefinedFn, forbidden, offline].map((error) => real.isMissingFunction(error)),
      [true, true, false, false],
      'P5 الدالّة الغائبة كما يصنّفها core الحقيقي (PGRST202 بـ404، و42883): «غير موجودة»؛ والرفض وانقطاع الشبكة لا',
    );
    t.same([real.isMissingFunction({ code: 'PGRST202' }), real.isMissingFunction(new Error('PGRST202')), real.isMissingFunction(null)], [false, false, false], 'P5 ما لم يصنّفه core رفضاً لا يُعدّ غياباً');
  } catch (error) {
    t.ok(false, `P5: رمى ${error?.stack ?? error}`);
  }

  const restoreDom = installDom();
  const saved = {
    session: Object.getOwnPropertyDescriptor(globalThis, 'sessionStorage'),
    local: Object.getOwnPropertyDescriptor(globalThis, 'localStorage'),
    navigator: Object.getOwnPropertyDescriptor(globalThis, 'navigator'),
    clone: Object.getOwnPropertyDescriptor(Element.prototype, 'cloneNode'),
    textClone: Object.getOwnPropertyDescriptor(Text.prototype, 'cloneNode'),
    commentClone: Object.getOwnPropertyDescriptor(Comment.prototype, 'cloneNode'),
    rect: Object.getOwnPropertyDescriptor(Element.prototype, 'getBoundingClientRect'),
    elementClick: Object.getOwnPropertyDescriptor(Element.prototype, 'click'),
    createUrl: URL.createObjectURL,
    revokeUrl: URL.revokeObjectURL,
  };
  /** تخزين نصّيّ بخريطة (sessionStorage لكلّ تبويب، وlocalStorage مشترك بين تبويبات المتصفّح). */
  const storageOf = (map) => ({ getItem: (k) => map.get(k) ?? null, setItem: (k, v) => map.set(k, String(v)), removeItem: (k) => map.delete(k), clear: () => map.clear() });
  const setStorage = (name, value) => Object.defineProperty(globalThis, name, { value, configurable: true, writable: true });
  const store = new Map();
  const local = new Map();
  setStorage('sessionStorage', storageOf(store));
  setStorage('localStorage', storageOf(local));
  const setNavigator = (value) => Object.defineProperty(globalThis, 'navigator', { value, configurable: true, writable: true });
  // ما لا يحمله dom.mjs ويحتاجه تصوير الورقة: نسخ العقد، وقياسها (بلا تخطيط: صفر)، والنقر على رابط التنزيل (يُسجَّل).
  const cloneOf = function cloneNode(deep) {
    if (this.nodeType === 3) return this.ownerDocument.createTextNode(this.nodeValue);
    if (this.nodeType === 8) return this.ownerDocument.createComment(this.nodeValue);
    const copy = this.ownerDocument.createElement(this.localName);
    for (const [key, value] of this._attrs) copy._attrs.set(key, value);
    if (deep) for (const child of this.childNodes) copy.appendChild(child.cloneNode(true));
    return copy;
  };
  Element.prototype.cloneNode = cloneOf;
  Text.prototype.cloneNode = cloneOf;
  Comment.prototype.cloneNode = cloneOf;
  Element.prototype.getBoundingClientRect = () => ({ top: 0, bottom: 0, left: 0, right: 0, width: 0, height: 0 });
  const downloads = [];
  Element.prototype.click = function recordClick() {
    downloads.push({ tag: this.localName, download: this.download });
  };
  URL.createObjectURL = () => 'blob:voucher';
  URL.revokeObjectURL = () => {};
  const printed = [];
  globalThis.window.print = () => printed.push(globalThis.document.title);

  let m = null;
  let mB = null;
  let env = null;
  let envB = null;
  try {
    const code = await bundleCode();
    m = await instance(code, 'a');
    env = createEnv(m);
    m.onlineStore.set(true);
    let captures = [];
    let jpegs = [];
    const fresh = (spec) => {
      env.fresh(spec);
      captures = [];
      jpegs = [];
      Object.assign(globalThis.__mb, {
        toasts: [],
        async toBlob(node, options) {
          captures.push({ node, options });
          return new Blob(['png'], { type: 'image/png' });
        },
        async toJpeg(node, options) {
          jpegs.push({ node, options });
          return JPEG;
        },
      });
    };
    const StatementStub = () => m.h('p', { 'data-action': 'statement-stub' }, 'كشف الجهة');
    const routesOf = (mod) => [
      ['/accounts/register', mod.RegisterPage],
      ['/accounts/receipt/new', mod.ReceiptPage],
      ['/accounts/voucher/:id', mod.VoucherPage],
      ['/accounts/parties/:id', StatementStub],
    ];
    const ROUTES = routesOf(m);
    const where = (e = env) => `${e.location()?.pathname ?? ''}${e.location()?.search ?? ''}`;
    const step = async (label, fn) => {
      setStorage('sessionStorage', storageOf(store));
      setStorage('localStorage', storageOf(local));
      store.clear();
      local.clear();
      for (const mod of [m, mB]) for (const row of ROWS) mod?.storeReceiptPending(mod.receiptPendingKey('u-1', 'org-1', row.party_id), null);
      m.onlineStore.set(true);
      mB?.onlineStore.set(true);
      setNavigator({ onLine: true });
      downloads.length = 0;
      printed.length = 0;
      try {
        await fn();
      } catch (error) {
        t.ok(false, `${label}: رمى ${error?.stack ?? error}`);
      }
      await env.unmount();
      if (envB) await envB.unmount();
    };

    // ── P: المحلّل وبناء النداء ─────────────────────────────────────────────────────────────────────────────────────
    await step('P parser', async () => {
      t.ok(ROWS.every((row) => fils(row.balance) === fils(row.debit) - fils(row.credit)), 'P0 ضابط: العيّنة على ثابت العقد (ما تبقى = لنا − له)');
      const sample = { rows: clone(ROWS), next: { key: HAJI.name, id: HAJI.party_id }, totals: totalsOf(ROWS) };
      const parsed = m.parseRegister(clone(sample));
      t.same(
        parsed.rows.map((row) => [row.partyId, row.name, row.phone, row.isCustomer, row.isSupplier, row.debit, row.credit, row.balance, row.lastOn]),
        [
          [JALAL.party_id, 'جلال', '9647701234567', false, true, 500_000_000n, 800_000_000n, -300_000_000n, '2026-12-04'],
          [HAJI.party_id, HAJI.name, HAJI.phone, true, false, fils(HAJI.debit), fils(HAJI.credit), fils(HAJI.balance), '2026-11-09'],
          [EVEN.party_id, 'مورّد مسدَّد', null, false, true, 10_000_000n, 10_000_000n, 0n, '2026-11-01'],
        ],
        'P1 كلّ صفّ بخاناته في العقد، والمال نصّ عشريّ بالدينار ← فلس (جلال: لنا 5,000,000 وله 8,000,000 وما تبقى −3,000,000)',
      );
      t.same([parsed.next, m.parseRegister({ ...clone(sample), next: null }).next], [sample.next, null], 'P1 المؤشّر كما أرسله الخادم، وnull في آخر صفحة');
      t.same(parsed.totals, { parties: 3, debit: fils(totalsOf(ROWS).debit), credit: fils(totalsOf(ROWS).credit), receivable: fils(HAJI.balance), payable: 300_000_000n }, 'P1 المجموع كما أرسله الخادم');
      const noPhone = clone(EVEN);
      delete noPhone.phone;
      t.eq(m.parseRegister({ ...clone(sample), rows: [noPhone] }).rows[0].phone, null, 'P1 الهاتف وحده اختياريّ');
      const spoiled = [
        ['ما تبقى غائب', (s) => delete s.rows[0].balance, /statement_shape:balance/u],
        ['«لنا» رقماً لا نصّاً', (s) => (s.rows[0].debit = 5000000), /statement_shape:debit/u],
        ['«لنا» سالباً', (s) => (s.rows[0].debit = '-5000000'), /statement_shape:debit/u],
        ['«له» سالباً', (s) => (s.rows[1].credit = '-270000'), /statement_shape:credit/u],
        ['الاسم فارغاً', (s) => (s.rows[0].name = ''), /statement_shape:name/u],
        ['is_supplier نصّاً', (s) => (s.rows[0].is_supplier = 'true'), /statement_shape:is_supplier/u],
        ['آخر يوم غائب', (s) => delete s.rows[2].last_on, /statement_shape:last_on/u],
        ['الصفوف كائناً', (s) => (s.rows = {}), /statement_shape:rows/u],
        ['المجموع غائب', (s) => delete s.totals, /statement_shape:totals/u],
        ['عدد الجهات نصّاً', (s) => (s.totals.parties = '3'), /statement_shape:parties/u],
        ['«علينا» في المجموع سالباً', (s) => (s.totals.payable = '-3000000'), /statement_shape:payable/u],
        ['المؤشّر نصّاً', (s) => (s.next = 'abc'), /statement_shape:next/u],
      ];
      for (const [label, spoil, pattern] of spoiled) {
        const answer = clone(sample);
        spoil(answer);
        t.throws(() => m.parseRegister(answer), `P2 ${label}: يرمي (جواب بغير شكل العقد لا يُقبل بصمت)`, pattern);
      }
      t.throws(() => m.parseRegister([]), 'P2 الجواب مصفوفة: يرمي', /statement_shape:parties_register/u);

      fresh({ session: SESSION('accountant'), rpc: { parties_register: () => clone(sample) } });
      await m.loadRegister({ search: '  أحمد  ' });
      await m.loadRegister({ search: '٠٧٧٠' });
      await m.loadRegister();
      await m.loadRegister({ search: 'جلال', after: { key: 'جلال', id: JALAL.party_id }, limit: 20 });
      t.same(
        env.calls('parties_register'),
        [
          { p_search: 'احمد', p_after: null, p_limit: 100 },
          { p_search: '0770', p_after: null, p_limit: 100 },
          { p_search: null, p_after: null, p_limit: 100 },
          { p_search: 'جلال', p_after: { key: 'جلال', id: JALAL.party_id }, p_limit: 20 },
        ],
        'P3 النداء: البحث مطبَّعاً (أ ← ا، والأرقام الشرقية غربية)، والفارغ null، والمؤشّر كما أرجعه الخادم، والحدّ 100 افتراضاً',
      );
      t.eq(m.REGISTER_PAGE, 100, 'P3 الصفحة 100 كافتراض العقد');
      t.same(
        [m.isMissingFunction(new m.RejectedError('PGRST202', null)), m.isMissingFunction(new m.RejectedError('42883', null)), m.isMissingFunction(new m.RejectedError('forbidden', null)), m.isMissingFunction(new m.NetworkError())],
        [true, true, false, false],
        'P4 isMissingFunction: الرمزان وحدهما',
      );
    });

    // ── G: السجلّ ─────────────────────────────────────────────────────────────────────────────────────────────────
    await step('G register table', async () => {
      fresh({ session: SESSION('accountant'), rpc: { parties_register: registerRpc(ROWS) } });
      await env.mount('/accounts/register', ROUTES);
      t.same(env.calls('parties_register'), [{ p_search: null, p_after: null, p_limit: 100 }], 'G1 قراءة واحدة بلا بحث، بحدّ 100');
      const table = tableOf(tablesIn(body())[0]);
      t.same(table.headers, ['الجهة', 'لنا', 'له', 'ما تبقى', 'إجراءات'], 'G1 الأعمدة: الجهة | لنا | له | ما تبقى، و«سند قبض» آخراً لمن يقبض (لا عمود للهاتف قبل المال: على الهاتف كان «ما تبقى» خارج الإطار كلّه)');
      t.same(
        table.body,
        [
          [`جلال${m.fmtPhone(JALAL.phone)}`, '5,000,000', '8,000,000', '3,000,000علينا', 'سند قبض'],
          [`${HAJI.name}${m.fmtPhone(HAJI.phone)}`, money(fils(HAJI.debit)), money(fils(HAJI.credit)), `${money(fils(HAJI.balance))}لنا`, 'سند قبض'],
          ['مورّد مسدَّد', '100,000', '100,000', '—', 'سند قبض'],
        ],
        'G1 الصفوف بأرقام الخادم: جلال «3,000,000 علينا» (الرقم بلا إشارة وكلمته)، والزبون «لنا»، والمسدَّد «—»؛ والهاتف تحت الاسم في خليته، وبلا هاتف الاسم وحده',
      );
      const nameCell = tableOf(tablesIn(body())[0]).rows[0]?.children[0];
      const phone = descendants(nameCell ?? body()).find((n) => n.localName === 'bdi');
      t.same(
        [phone?.getAttribute('dir'), phone ? text(phone) : null, first('party-link', nameCell) ? text(first('party-link', nameCell)) : null, descendants(phone ?? body()).some((n) => n.getAttribute?.('data-action') === 'party-link')],
        ['ltr', m.fmtPhone(JALAL.phone), 'جلال', false],
        'G1 الهاتف في خلية «الجهة» تحت الاسم (bdi باتّجاه ltr، خارج رابط الكشف)',
      );
      t.same(byAction('remaining', tablesIn(body())[0]).slice(0, 2).map((n) => n.getAttribute('data-side')), ['theirs', 'ours'], 'G1 جهة «ما تبقى» في الصفّ مكتوبة لا بلون وحده');
      const totals = totalsOf(ROWS);
      // خلية العنوان تمتدّ حتى أوّل عمود له رقم (DataTable)، فكلّ رقم تحت عموده.
      const spans = descendants(tablesIn(body())[0])
        .filter((n) => n.localName === 'tfoot')
        // React يكتب colSpan باسمه (المتصفّح يصغّره، وdom.mjs لا).
        .flatMap((foot) => foot.children.map((tr) => tr.children.map((cell) => Number(cell.getAttribute('colSpan') ?? cell.getAttribute('colspan') ?? '1'))));
      t.same(
        [table.foot, spans],
        [
          [
            ['المجموع (3 جهات)', money(fils(totals.debit)), money(fils(totals.credit)), '', ''],
            ['لنا عند الناس', `${money(fils(totals.receivable))}لنا`, ''],
            ['علينا للناس', '3,000,000علينا', ''],
          ],
          [
            [1, 1, 1, 1, 1],
            [3, 1, 1],
            [3, 1, 1],
          ],
        ],
        'G2 المجموع من totals: «لنا» و«له» لكلّ الجهات تحت عموديهما، و«ما تبقى» سطران كما أرسلهما الخادم (لنا عند الناس، وعلينا للناس)',
      );
      const summary = first('register-summary');
      const order = descendants(body());
      t.same(
        [summary ? text(first('summary-ours', summary) ?? summary) : null, summary ? text(first('summary-theirs', summary) ?? summary) : null, Boolean(summary) && order.indexOf(summary) < order.indexOf(tablesIn(body())[0])],
        [`لنا عند الناس ${money(fils(totals.receivable))}`, 'علينا للناس 3,000,000', true],
        'G8 سطر الخلاصة فوق الجدول (يُرى بلا سحب على أيّ عرض): «لنا عند الناس» و«علينا للناس» من totals كما أرسلهما الخادم',
      );
      t.same(
        [first('party-link')?.getAttribute('href'), first('row-receipt')?.getAttribute('href'), first('new-receipt')?.getAttribute('href')],
        [m.statementPath(JALAL.party_id, '/accounts/register'), `/accounts/receipt/new?party=${JALAL.party_id}&back=%2Faccounts%2Fregister`, '/accounts/receipt/new?back=%2Faccounts%2Fregister'],
        'G3 الاسم يفتح الكشف، و«سند قبض» في الصفّ باسم الجهة وفي الرأس بالبحث، والرجوع إلى السجلّ',
      );
      t.eq(text(first('register-count')), '3 من المجموع 3', 'G3 العدد من المجموع');
      const jalalRow = table.rows[0];
      await click(jalalRow.children[3]);
      t.same([where(), byAction('statement-stub').length], [m.statementPath(JALAL.party_id, '/accounts/register'), 1], 'G4 الضغط على الصفّ (لا على رابط) يفتح كشف الجهة');
    });

    await step('G search and paging', async () => {
      // الاسم من رابط الكشف في خليته (الهاتف تحته في الخلية نفسها).
      const names = () => byAction('party-link', tablesIn(body())[0]).map((n) => text(n));
      fresh({ session: SESSION('accountant'), rpc: { parties_register: registerRpc(ROWS, { pageSize: 2 }) } });
      await env.mount('/accounts/register', ROUTES);
      let table = tableOf(tablesIn(body())[0]);
      const totals = totalsOf(ROWS);
      t.same(
        [names(), table.foot[0], text(first('register-count')), byAction('more-register').length],
        [['جلال', HAJI.name], ['المجموع (3 جهات)', money(fils(totals.debit)), money(fils(totals.credit)), '', ''], '2 من المجموع 3', 1],
        'G5 صفحة أولى من جهتين: المجموع للجهات الثلاث كما أرسله الخادم (لا مجموع الصفحة)، و«حمّل المزيد»',
      );
      await click(first('more-register'));
      table = tableOf(tablesIn(body())[0]);
      t.same(
        [env.calls('parties_register')[1], names(), table.foot[0], text(first('register-count')), byAction('more-register').length],
        [{ p_search: null, p_after: { key: HAJI.name, id: HAJI.party_id }, p_limit: 100 }, ['جلال', HAJI.name, 'مورّد مسدَّد'], ['المجموع (3 جهات)', money(fils(totals.debit)), money(fils(totals.credit)), '', ''], '3 من المجموع 3', 0],
        'G5 «حمّل المزيد» بالمؤشّر كما أرجعه الخادم، والصفوف تُلحق والمجموع كما هو (من totals)، ولا زرّ في آخرها',
      );
      await typeIn(first('register-search'), 'جلال');
      table = tableOf(tablesIn(body())[0]);
      t.same(
        [where(), env.calls('parties_register').at(-1), names(), table.foot[0][1]],
        [`/accounts/register?q=${encodeURIComponent('جلال')}`, { p_search: 'جلال', p_after: null, p_limit: 100 }, ['جلال'], '5,000,000'],
        'G6 البحث في الرابط، والقراءة من أوّلها بالبحث، والمجموع للمطابق وحده',
      );
      t.same([first('summary-ours') ? text(first('summary-ours')) : null, first('summary-theirs') ? text(first('summary-theirs')) : null], ['لنا عند الناس 0', 'علينا للناس 3,000,000'], 'G8 وسطر الخلاصة للمطابق وحده');
      t.eq(first('row-receipt')?.getAttribute('href'), `/accounts/receipt/new?party=${JALAL.party_id}&back=${encodeURIComponent(`/accounts/register?q=${encodeURIComponent('جلال')}`)}`, 'G6 الرجوع من السند إلى السجلّ ببحثه');
      await typeIn(first('register-search'), 'لا أحد');
      t.ok(text().includes('لا جهة بهذا الاسم أو الهاتف.'), 'G6 بحث بلا نتيجة: «لا جهة بهذا الاسم أو الهاتف.»');
      await env.unmount();
      fresh({ session: SESSION('accountant'), rpc: { parties_register: registerRpc(ROWS) } });
      await env.mount(`/accounts/register?q=${encodeURIComponent('زبون')}`, ROUTES);
      t.same([first('register-search')?.value, env.calls('parties_register')[0]?.p_search, names()], ['زبون', 'زبون', [HAJI.name]], 'G7 العودة إلى السجلّ ببحثه من الرابط');
      await env.unmount();
      // صفحة أولى بجهة واحدة (جلال، «علينا»): الخلاصة لكلّ الجهات كما أرسلها الخادم، لا لما حُمّل («لنا عند الناس» من زبون لم يُحمَّل بعد).
      fresh({ session: SESSION('accountant'), rpc: { parties_register: registerRpc(ROWS, { pageSize: 1 }) } });
      await env.mount('/accounts/register', ROUTES);
      const all = totalsOf(ROWS);
      t.same(
        [names(), first('summary-ours') ? text(first('summary-ours')) : null, first('summary-theirs') ? text(first('summary-theirs')) : null],
        [['جلال'], `لنا عند الناس ${money(fils(all.receivable))}`, 'علينا للناس 3,000,000'],
        'G8 الخلاصة من totals الخادم لا من الصفوف المحمّلة (صفحة أولى بجهة واحدة)',
      );
    });

    // ── I: عيّنات القاعدة الحقيقية بالمحلّل الحقيقيّ وعلى الصفحة (تكامل 0042) ─────────────────────────────────────────
    await step('I real samples', async () => {
      const sum = (rows, key) => rows.reduce((total, row) => total + row[key], 0n);
      const page = m.parseRegister(clone(REAL.parties_register_page));
      const paged = m.parseRegister(clone(REAL.parties_register_paged));
      const search = m.parseRegister(clone(REAL.parties_register_search));
      const empty = m.parseRegister(clone(REAL.parties_register_empty));
      t.same(
        [page.rows.length > 3, page.next, page.rows.every((row) => row.balance === row.debit - row.credit), page.rows.some((row) => row.balance < 0n), page.rows.some((row) => row.phone === null)],
        [true, null, true, true, true],
        'I1 السجلّ كلّه بالمحلّل الحقيقيّ: صفوف كثيرة في صفحة واحدة بلا مؤشّر، وما تبقى = لنا − له لكلّ جهة، ومورّد «علينا» وجهة بلا هاتف',
      );
      t.same(
        page.totals,
        {
          parties: page.rows.length,
          debit: sum(page.rows, 'debit'),
          credit: sum(page.rows, 'credit'),
          receivable: sum(page.rows.filter((row) => row.balance > 0n), 'balance'),
          payable: -sum(page.rows.filter((row) => row.balance < 0n), 'balance'),
        },
        'I1 المجموع كما أرسله الخادم = مجموع صفوف السجلّ كلّه',
      );
      t.same(
        [paged.rows.length, paged.next && Object.keys(paged.next).sort(), paged.rows.map((row) => row.partyId), paged.totals],
        [3, ['id', 'key'], page.rows.slice(0, 3).map((row) => row.partyId), page.totals],
        'I2 الصفحة الأولى بحدّ 3: مؤشّر { key, id } كما هو، وأوّل ثلاث جهات بترتيب السجلّ، والمجموع لكلّ المطابق لا للصفحة',
      );
      t.same(
        [search.rows.length, search.totals.parties, empty.rows.length, empty.next, empty.totals],
        [1, 1, 0, null, { parties: 0, debit: 0n, credit: 0n, receivable: 0n, payable: 0n }],
        'I3 البحث، وبحثٌ بلا مطابق، بالمحلّل الحقيقيّ',
      );

      fresh({ session: SESSION('accountant'), rpc: { parties_register: () => clone(REAL.parties_register_page) } });
      await env.mount('/accounts/register', ROUTES);
      const table = tableOf(tablesIn(body())[0]);
      t.same(
        [table.rows.map((tr) => (first('party-link', tr.children[0]) ? text(first('party-link', tr.children[0])) : null)), table.foot[0].slice(0, 3), text(first('register-count'))],
        [page.rows.map((row) => row.name), [`المجموع (${page.rows.length} جهات)`, money(page.totals.debit), money(page.totals.credit)], `${page.rows.length} من المجموع ${page.rows.length}`],
        'I4 الصفحة بجواب القاعدة الحقيقيّ: كلّ جهة بترتيب الخادم، والمجموع من totals',
      );
      t.same(
        [table.body.map((row) => row[0]), first('summary-ours') ? text(first('summary-ours')) : null, first('summary-theirs') ? text(first('summary-theirs')) : null],
        [page.rows.map((row) => (row.phone ? `${row.name}${m.fmtPhone(row.phone)}` : row.name)), `لنا عند الناس ${money(page.totals.receivable)}`, `علينا للناس ${money(page.totals.payable)}`],
        'I4 وهاتف الجهة تحت اسمها حين يكون (زبون 10 وزبون أحمد)، وسطر الخلاصة من totals الحقيقيّة',
      );
    });

    // ── M: الدالّة غير موجودة ─────────────────────────────────────────────────────────────────────────────────────
    await step('M missing function', async () => {
      for (const missingCode of ['PGRST202', '42883']) {
        fresh({
          session: SESSION('accountant'),
          rpc: {
            parties_register: () => {
              throw new m.RejectedError(missingCode, null);
            },
          },
        });
        await env.mount('/accounts/register', ROUTES);
        await settle();
        t.same(
          [byAction('register-missing').length, tablesIn(body()).length, text().includes('تعذّر'), text().includes('أعد المحاولة'), first('missing-parties')?.getAttribute('href'), first('missing-debts')?.getAttribute('href'), env.calls('parties_register').length],
          [1, 0, false, false, '/accounts/parties', '/accounts/debts', 1],
          `M1 ${missingCode}: «سجلّ العملاء لم يُفعَّل على الخادم بعد» بطريقين قائمين (كلّ الجهات والذمم)، لا «تعذّر» ولا إعادة`,
        );
        await env.unmount();
      }
      fresh({
        session: SESSION('accountant'),
        rpc: {
          parties_register: () => {
            throw new m.RejectedError('forbidden', 'الحسابات للمالك والمدير والمحاسب فقط.');
          },
        },
      });
      await env.mount('/accounts/register', ROUTES);
      t.same([byAction('register-missing').length, text().includes('تعذّر تحميل سجلّ العملاء')], [0, true], 'M2 غير الغياب «تعذّر» كما هو');
      await env.unmount();
      fresh({
        session: SESSION('accountant'),
        rpc: {
          parties_register: () => {
            throw new m.RejectedError('PGRST202', null);
          },
        },
      });
      await env.mount('/accounts/receipt/new?back=%2Faccounts%2Fregister', ROUTES);
      const missing = first('register-missing');
      t.same(
        [Boolean(missing), Boolean(missing && text(missing).includes('البحث بسجلّ العملاء لم يُفعَّل على الخادم بعد')), missing ? first('old-receipt', missing)?.getAttribute('href') : null, text().includes('تعذّر')],
        [true, true, '/accounts/parties?new=payment', false],
        'M3 بحث سند القبض والدالّة غائبة: جملة و«قبضت من جهة» القائم، لا «تعذّر»',
      );
    });

    // ── R: سند القبض من البحث حتى السند ────────────────────────────────────────────────────────────────────────────
    await step('R receipt flow', async () => {
      let pendingAtCall = null;
      fresh({
        session: SESSION('accountant'),
        rpc: {
          parties_register: registerRpc(ROWS),
          party_statement_v2: statementRpc(),
          report_cash_balances: cashRpc(),
          record_party_payment: (args) => {
            pendingAtCall = globalThis.localStorage.getItem(KEY);
            return posted(args);
          },
          voucher_detail: (args) => savedVoucher(args.p_entry),
        },
      });
      await env.mount('/accounts/receipt/new?back=%2Faccounts%2Fregister', ROUTES);
      t.same(
        [env.calls('parties_register'), byAction('pick-party').length, byAction('receipt-form').length],
        [[{ p_search: null, p_after: null, p_limit: 20 }], 3, 0],
        'R1 البحث أوّلاً: أوّل 20 من السجلّ، والنموذج بعد الاختيار',
      );
      await typeIn(first('receipt-search-input'), 'زبون');
      const picks = byAction('pick-party');
      t.same(
        [env.calls('parties_register').at(-1), picks.length, text(picks[0]).startsWith(HAJI.name), text(byAction('remaining', picks[0])[0])],
        [{ p_search: 'زبون', p_after: null, p_limit: 20 }, 1, true, `${money(fils(HAJI.balance))}لنا`],
        'R1 البحث باسم الزبون: نتيجته بما تبقى عليه',
      );
      await click(picks[0]);
      t.same(env.search(), { back: '/accounts/register', party: HAJI.party_id }, 'R2 الجهة المختارة في الرابط (الرجوع والتحميل يعيدانها)');
      t.same(
        [env.calls('party_statement_v2'), env.calls('report_cash_balances')],
        [[{ p_party: HAJI.party_id, p_book: null, p_from: TODAY, p_to: null }], [{ p_from: BOXES_FROM, p_to: null }]],
        'R2 الصناديق بأرصدتها حتى يوم الخادم من أوّل ثابت (لا من ساعة الجهاز)، ثمّ ما تبقى من كشف الجهة حتى يومه بمدّة تبدأ بيوم الخادم الذي أرسلته الصناديق',
      );
      const remaining = tableOf(tablesIn(first('receipt-party'))[0]);
      t.same(
        [text(first('receipt-party-name')), remaining.headers, remaining.body, text(first('receipt-book'))],
        [HAJI.name, ['الحساب', 'ما تبقى'], [['معمل العلف', `${money(fils(BOOK.closing))}لنا`]], 'الحساب: معمل العلف'],
        'R2 ما تبقى لكلّ حساب، والحساب الواحد يُختار وحده',
      );
      t.ok(!disabled(first('save-receipt')) && byAction('receipt-sentence').length === 0, 'R3 ضابط: «احفظ» يعمل، ولا جملة قبل المبلغ');
      await typeIn(amountInput(), '10,000');
      t.eq(text(first('receipt-sentence')), `قبض 10,000 دينار من «${HAJI.name}» في حساب «معمل العلف».`, 'R3 الجملة تسمّي المبلغ والجهة والحساب قبل الحفظ');
      await click(first('save-receipt'));
      const calls = env.calls('record_party_payment');
      const [sent] = calls;
      t.same(
        [calls.length, sent && { ...sent, p_id: typeof sent.p_id, p_client_ref: typeof sent.p_client_ref }],
        [1, { p_id: 'string', p_party: HAJI.party_id, p_book: BOOK.book_id, p_amount: '10000', p_account: BOX.account_id, p_on_date: TODAY, p_client_ref: 'string' }],
        'R4 «احفظ» ← record_party_payment: الجهة والحساب والمبلغ والصندوق الوحيد واليوم، بمعرّف قيد ومرجع',
      );
      const pending = JSON.parse(pendingAtCall ?? 'null');
      t.same([pending?.ref?.id, pending?.ref?.clientRef, pending?.input?.amount, pending?.input?.partyId], [sent?.p_id, sent?.p_client_ref, '1000000', HAJI.party_id], 'R4 الطلب محفوظ خارج المكوّن قبل أن يخرج، بمرجعه');
      t.eq(globalThis.localStorage.getItem(KEY), null, 'R4 ويُمحى بعد الجواب');
      t.eq(where(), doneUrl(sent?.p_id), 'R5 حُفظ: صفحة السند ?done=1 والرجوع إلى السجلّ');
      t.same(
        [env.calls('voucher_detail'), byAction('voucher-done').length, text(first('voucher-done-title'))],
        [[{ p_entry: sent?.p_id }], 1, 'حُفظ سند القبض RC-2026-0099'],
        'R5 السند المحفوظ نفسه بحالة النجاح',
      );
    });

    await step('R double tap', async () => {
      let release = () => {};
      fresh({
        session: SESSION('accountant'),
        rpc: {
          party_statement_v2: statementRpc(),
          report_cash_balances: cashRpc(),
          record_party_payment: (args) =>
            new Promise((resolve) => {
              release = () => resolve(posted(args));
            }),
          voucher_detail: (args) => savedVoucher(args.p_entry),
        },
      });
      await env.mount(RECEIPT_URL, ROUTES);
      await typeIn(amountInput(), '10,000');
      fire(first('save-receipt'), 'click', { button: 0 });
      fire(first('save-receipt'), 'click', { button: 0 });
      await settle();
      t.same([env.calls('record_party_payment').length, first('save-receipt')?.getAttribute('aria-busy')], [1, 'true'], 'R6 لمستان قبل الجواب: قبض واحد والزرّ مشغول');
      release();
      await settle();
      t.eq(where(), doneUrl(env.calls('record_party_payment')[0]?.p_id), 'R6 ثمّ السند');
    });

    await step('R choose box', async () => {
      const second = { ...BOX, account_id: uid(0xb2), name: 'صندوق المعمل' };
      fresh({ session: SESSION('accountant'), rpc: { party_statement_v2: statementRpc(), report_cash_balances: cashRpc([BOX, second]), record_party_payment: posted } });
      await env.mount(RECEIPT_URL, ROUTES);
      await typeIn(amountInput(), '10,000');
      await click(first('save-receipt'));
      t.same([env.calls('record_party_payment').length, text(first('receipt-form')).includes('اختر الصندوق.')], [0, true], 'R7 صندوقان: لا يُختار أحدهما وحده، و«احفظ» يقول «اختر الصندوق.»');
      const box = fieldByLabel(first('receipt-form'), 'الصندوق');
      box.value = second.account_id;
      fire(box, 'change');
      await settle();
      await click(first('save-receipt'));
      t.eq(env.calls('record_party_payment')[0]?.p_account, second.account_id, 'R7 والمختار يُرسل');
    });

    await step('R surplus before saving', async () => {
      const closing = fils(BOOK.closing);
      fresh({ session: SESSION('accountant'), rpc: { party_statement_v2: statementRpc(), report_cash_balances: cashRpc(), record_party_payment: posted } });
      await env.mount(RECEIPT_URL, ROUTES);
      await typeIn(amountInput(), money(closing));
      t.same([byAction('receipt-sentence').length, byAction('receipt-surplus').length], [1, 0], 'R8 ضابط: المبلغ = ما تبقى على الجهة في الحساب: لا فائض');
      await typeIn(amountInput(), money(closing + 200_000n));
      t.same(
        [first('receipt-surplus') ? text(first('receipt-surplus')) : null, env.calls('record_party_payment').length],
        ['الفائض 2,000 يبقى رصيداً للجهة في الحساب نفسه.', 0],
        'R8 المبلغ أكبر ممّا تبقى: الفائض بجملة «قبضنا» نفسها قبل الحفظ (لا يُحفظ بلا كلمة)',
      );
      await env.unmount();
      // الجهة لها رصيد عندنا قبله (ما تبقى «علينا»): المبلغ كلّه فائض.
      fresh({ session: SESSION('accountant'), rpc: { party_statement_v2: statementRpc(TODAY, (answer) => (answer.books[0].closing = '-50000')), report_cash_balances: cashRpc(), record_party_payment: posted } });
      await env.mount(RECEIPT_URL, ROUTES);
      await typeIn(amountInput(), '10,000');
      t.eq(first('receipt-surplus') ? text(first('receipt-surplus')) : null, 'الفائض 10,000 يبقى رصيداً للجهة في الحساب نفسه.', 'R8 وما تبقى «علينا» قبله: المبلغ كلّه فائض');
      await env.unmount();
      // ما تبقى بفلوس (1,234.50) والمبلغ بالدينار الصحيح: الفائض بكسره (fmtMoney بلا كسور يرمي فتسقط الشاشة).
      fresh({ session: SESSION('accountant'), rpc: { party_statement_v2: statementRpc(TODAY, (answer) => (answer.books[0].closing = '1234.50')), report_cash_balances: cashRpc(), record_party_payment: posted } });
      await env.mount(RECEIPT_URL, ROUTES);
      await typeIn(amountInput(), '2,000');
      t.same(
        [first('receipt-surplus') ? text(first('receipt-surplus')) : null, Boolean(first('save-receipt'))],
        ['الفائض 765.50 يبقى رصيداً للجهة في الحساب نفسه.', true],
        'R8 وما تبقى بفلوس: الفائض بكسره والشاشة قائمة',
      );
    });

    await step('R server today', async () => {
      // ساعة الجهاز متقدّمة 10 أيام على يوم الخادم (بغداد): كلّ يوم في الشاشة يوم الخادم.
      const server = daysAgo(10);
      fresh({ session: SESSION('accountant'), rpc: { party_statement_v2: statementRpc(server), report_cash_balances: cashRpc([BOX], server), record_party_payment: posted, voucher_detail: (args) => savedVoucher(args.p_entry) } });
      await env.mount(RECEIPT_URL, ROUTES);
      const dayInput = () => fieldByLabel(first('receipt-form') ?? body(), 'التاريخ');
      t.same(
        [env.calls('report_cash_balances'), env.calls('party_statement_v2'), dayInput()?.value],
        [[{ p_from: BOXES_FROM, p_to: null }], [{ p_party: HAJI.party_id, p_book: null, p_from: server, p_to: null }], fmtDay(server)],
        'R9 الكشف يبدأ بيوم الخادم الذي أرسلته الصناديق (لا بساعة الجهاز)، والتاريخ الافتراضيّ يوم الخادم (today في الكشف) لا يوم الجهاز',
      );
      await typeIn(amountInput(), '10,000');
      await typeIn(dayInput(), fmtDay(TODAY));
      await click(first('save-receipt'));
      t.same([env.calls('record_party_payment').length, text(first('receipt-form')).includes('التاريخ بعد اليوم.')], [0, true], 'R9 يوم الجهاز بعد يوم الخادم: «التاريخ بعد اليوم.» قبل الإرسال');
      await typeIn(dayInput(), fmtDay(daysAgo(18)));
      await click(first('save-receipt'));
      t.same(
        [env.calls('record_party_payment').length, text(first('receipt-form')).includes(`لا يُقبل تاريخ أقدم من 7 أيام؛ أقدم تاريخ ${fmtDay(daysAgo(17))}.`)],
        [0, true],
        'R9 حدّ الأيام السبعة من يوم الخادم: أقدم تاريخ يوم الخادم − 7',
      );
      await typeIn(dayInput(), fmtDay(daysAgo(17)));
      await click(first('save-receipt'));
      t.same([env.calls('record_party_payment').length, env.calls('record_party_payment')[0]?.p_on_date], [1, daysAgo(17)], 'R9 ويوم الخادم − 7 يُقبل ويُرسل (وكان يُرفض بساعة الجهاز)');
      await env.unmount();
      fresh({ session: SESSION('accountant'), rpc: { party_statement_v2: statementRpc(server), report_cash_balances: cashRpc([BOX], server), record_party_payment: posted, voucher_detail: (args) => savedVoucher(args.p_entry) } });
      await env.mount(RECEIPT_URL, ROUTES);
      await typeIn(amountInput(), '10,000');
      await click(first('save-receipt'));
      t.eq(env.calls('record_party_payment')[0]?.p_on_date, server, 'R9 وبلا كتابة تاريخ: يوم الخادم يُرسل');
    });

    await step('R fields locked while saving', async () => {
      let release = () => {};
      const twoBooks = (answer) => answer.books.push({ ...clone(answer.books[0]), book_id: uid(0xbc), division_id: uid(0xdc), division_kind: 'general', name: 'دفتر المخازن العامة' });
      fresh({
        session: SESSION('accountant'),
        rpc: {
          party_statement_v2: statementRpc(TODAY, twoBooks),
          report_cash_balances: cashRpc(),
          record_party_payment: () =>
            new Promise((resolve, reject) => {
              release = () => reject(new m.RejectedError('period_locked', 'الفترة مقفلة.'));
            }),
        },
      });
      await env.mount(RECEIPT_URL, ROUTES);
      const fields = () => ['الحساب', 'المبلغ (دينار)', 'الصندوق', 'التاريخ'].map((label) => fieldByLabel(first('receipt-form') ?? body(), label));
      const book = fields()[0];
      book.value = BOOK.book_id;
      fire(book, 'change');
      await settle();
      await typeIn(amountInput(), '10,000');
      t.same(fields().map(lockedField), [false, false, false, false], 'R10 ضابط: الحساب والمبلغ والصندوق والتاريخ تُكتب قبل الحفظ');
      fire(first('save-receipt'), 'click', { button: 0 });
      await settle();
      t.same(
        [env.calls('record_party_payment').length, fields().map(lockedField)],
        [1, [true, true, true, true]],
        'R10 أثناء الحفظ: الحساب والمبلغ والصندوق والتاريخ مقفولة (ما يُكتب بعد الإرسال لا يُرسل، ولا يُمحى بصمت بما أُرسل عند الرفض)',
      );
      release();
      await settle();
      t.same(
        [fields().map(lockedField), amountInput()?.value, fields()[0]?.value, text(first('receipt-form')).includes('الفترة مقفلة.')],
        [[false, false, false, false], '10,000', BOOK.book_id, true],
        'R10 رُفض: الخانات تُفتح بما أُرسل والسبب ظاهر',
      );
    });

    // ── O: بلا اتّصال ─────────────────────────────────────────────────────────────────────────────────────────────
    await step('O offline', async () => {
      fresh({ session: SESSION('accountant'), rpc: { party_statement_v2: statementRpc(), report_cash_balances: cashRpc(), record_party_payment: posted } });
      m.onlineStore.set(false);
      await env.mount(RECEIPT_URL, ROUTES);
      await typeIn(amountInput(), '10,000');
      t.same(
        [disabled(first('save-receipt')), text(first('receipt-offline'))],
        [true, 'بلا اتصال: سند القبض يُحفظ على الخادم، فاحفظه حين يعود الاتصال.'],
        'O1 بلا اتّصال: «احفظ» معطّل بجملة تقول لماذا',
      );
      await click(first('save-receipt'));
      t.eq(env.calls('record_party_payment').length, 0, 'O1 ولا نداء');
      m.onlineStore.set(true);
      await settle();
      t.same([disabled(first('save-receipt')), byAction('receipt-offline').length], [false, 0], 'O2 عاد الاتّصال: «احفظ» يعمل بلا الجملة');
    });

    // ── U: نتيجة مجهولة ───────────────────────────────────────────────────────────────────────────────────────────
    await step('U unknown outcome', async () => {
      fresh({
        session: SESSION('accountant'),
        rpc: {
          party_statement_v2: statementRpc(),
          report_cash_balances: cashRpc(),
          record_party_payment: (args, count) => {
            if (count === 1) throw new m.UnknownOutcomeError('timeout');
            if (count === 2) throw new m.UnknownOutcomeError('gateway');
            return posted(args);
          },
          voucher_detail: (args) => savedVoucher(args.p_entry),
        },
      });
      await env.mount(RECEIPT_URL, ROUTES);
      await typeIn(amountInput(), '10,000');
      await click(first('save-receipt'));
      const [firstCall] = env.calls('record_party_payment');
      t.same(
        [byAction('receipt-frozen').length, byAction('receipt-form').length, byAction('retry-receipt').length, text(first('receipt-frozen')).includes(`قبض 10,000 دينار من «${HAJI.name}» في حساب «معمل العلف».`)],
        [1, 0, 1, true],
        'U1 لا نعرف إن حُفظ: الشاشة مجمَّدة بما أُرسل و«أعد المحاولة»، بلا نموذج يُكتب فيه قبض آخر',
      );
      const stored = JSON.parse(globalThis.localStorage.getItem(KEY) ?? 'null');
      t.same([stored?.ref?.id, stored?.ref?.clientRef, stored?.summary], [firstCall?.p_id, firstCall?.p_client_ref, `قبض 10,000 دينار من «${HAJI.name}» في حساب «معمل العلف».`], 'U1 والطلب باقٍ خارج المكوّن بمرجعه');
      await click(first('retry-receipt'));
      t.same([env.calls('record_party_payment').length, env.calls('record_party_payment')[1]], [2, firstCall], 'U2 الإعادة بالطلب نفسه حرفاً: المرجع ومعرّف القيد والمبلغ والصندوق واليوم');
      t.eq(byAction('receipt-frozen').length, 1, 'U2 مجهولة ثانيةً: باقية مجمَّدة');
      m.onlineStore.set(false);
      await settle();
      t.same([disabled(first('retry-receipt')), text(first('receipt-offline'))], [true, 'بلا اتصال الآن: أعد المحاولة حين يعود الاتصال.'], 'U2 وبلا اتّصال «أعد المحاولة» معطّل بجملة');
      m.onlineStore.set(true);
      // الرجوع ثمّ العودة (التبويب نفسه): مجمَّدة بالطلب نفسه.
      await env.unmount();
      await env.mount(RECEIPT_URL, ROUTES);
      t.same([byAction('receipt-frozen').length, byAction('receipt-form').length], [1, 0], 'U3 العودة بعد الرجوع: مجمَّدة بلا كتابة');
      await click(first('retry-receipt'));
      t.same([env.calls('record_party_payment').length, env.calls('record_party_payment')[2]], [3, firstCall], 'U3 والإعادة بعدها بالمرجع نفسه');
      t.same([where(), globalThis.localStorage.getItem(KEY)], [doneUrl(firstCall?.p_id), null], 'U3 حُفظ: السند ?done=1، والطلب المحفوظ مُحي');
    });

    await step('U reload', async () => {
      mB = await instance(await bundleCode(), 'b');
      envB = createEnv(mB);
      mB.onlineStore.set(true);
      const handlers = {
        party_statement_v2: statementRpc(),
        report_cash_balances: cashRpc(),
        record_party_payment: (args, count) => {
          if (count === 1) throw new m.UnknownOutcomeError('timeout');
          return posted(args);
        },
        voucher_detail: (args) => savedVoucher(args.p_entry),
      };
      fresh({ session: SESSION('accountant'), rpc: handlers });
      await env.mount(RECEIPT_URL, ROUTES);
      await typeIn(amountInput(), '10,000');
      await click(first('save-receipt'));
      const [firstCall] = env.calls('record_party_payment');
      await env.unmount();
      const kept = globalThis.localStorage.getItem(KEY);
      // ضابط: نسخة الحزمة الثانية بذاكرة فارغة؛ بلا التخزين لا تعرف الطلب.
      globalThis.localStorage.removeItem(KEY);
      envB.fresh({ session: SESSION('accountant'), rpc: handlers });
      globalThis.__mb.toasts = [];
      await envB.mount(RECEIPT_URL, routesOf(mB));
      t.same([byAction('receipt-frozen').length, byAction('receipt-form').length], [0, 1], 'U4 ضابط: الحزمة الثانية بلا ذاكرة الأولى (بلا التخزين نموذج فارغ)');
      await envB.unmount();
      globalThis.localStorage.setItem(KEY, kept);
      envB.fresh({ session: SESSION('accountant'), rpc: { ...handlers, record_party_payment: posted } });
      globalThis.__mb.toasts = [];
      await envB.mount(RECEIPT_URL, routesOf(mB));
      t.eq(byAction('receipt-frozen').length, 1, 'U4 بعد إعادة التحميل (ذاكرة فارغة): مجمَّدة من localStorage');
      await click(first('retry-receipt'));
      t.same([envB.calls('record_party_payment').length, envB.calls('record_party_payment')[0]], [1, firstCall], 'U4 والإعادة بالمرجع نفسه، لا قبض ثانٍ بمرجع جديد');
      t.eq(where(envB), doneUrl(firstCall?.p_id), 'U4 ثمّ السند');
    });

    await step('U second tab', async () => {
      const handlers = {
        party_statement_v2: statementRpc(),
        report_cash_balances: cashRpc(),
        record_party_payment: (args, count) => {
          if (count === 1) throw new m.UnknownOutcomeError('timeout');
          return posted(args);
        },
        voucher_detail: (args) => savedVoucher(args.p_entry),
      };
      fresh({ session: SESSION('accountant'), rpc: handlers });
      await env.mount(RECEIPT_URL, ROUTES);
      await typeIn(amountInput(), '10,000');
      await click(first('save-receipt'));
      const [firstCall] = env.calls('record_party_payment');
      t.eq(byAction('receipt-frozen').length, 1, 'U9 ضابط: التبويب الأوّل مجمَّد بنتيجة مجهولة');
      // تبويب ثانٍ (التطبيق المثبَّت وتبويب في المتصفّح): ذاكرة وحدات فارغة وsessionStorage له وحده، وlocalStorage مشترك.
      setStorage('sessionStorage', storageOf(new Map()));
      envB.fresh({ session: SESSION('accountant'), rpc: { ...handlers, record_party_payment: posted } });
      globalThis.__mb.toasts = [];
      await envB.mount(RECEIPT_URL, routesOf(mB));
      // التبويب الأوّل باقٍ مفتوحاً (مجمَّداً) في المستند نفسه: العدّ واللمس في حاوية الثاني وحدها (آخر ما رُكِّب).
      const tabB = body().children[body().children.length - 1];
      t.same([byAction('receipt-frozen', tabB).length, byAction('receipt-form', tabB).length], [1, 0], 'U9 التبويب الثاني للجهة نفسها يفتح مجمَّداً بالطلب نفسه، لا نموذجاً لقبض ثانٍ بمرجع جديد');
      await click(first('retry-receipt', tabB));
      t.same([envB.calls('record_party_payment').length, envB.calls('record_party_payment')[0]], [1, firstCall], 'U9 والإعادة منه بالمرجع نفسه حرفاً');
    });

    await step('U no localStorage', async () => {
      // localStorage ممنوع (إعداد المتصفّح): الذاكرة وحدها، فالرجوع ثمّ العودة في التبويب نفسه مجمَّدة.
      const refuse = () => {
        throw new Error('SecurityError');
      };
      setStorage('localStorage', { getItem: refuse, setItem: refuse, removeItem: refuse, clear: refuse });
      fresh({
        session: SESSION('accountant'),
        rpc: {
          party_statement_v2: statementRpc(),
          report_cash_balances: cashRpc(),
          record_party_payment: (args, count) => {
            if (count === 1) throw new m.UnknownOutcomeError('timeout');
            return posted(args);
          },
          voucher_detail: (args) => savedVoucher(args.p_entry),
        },
      });
      await env.mount(RECEIPT_URL, ROUTES);
      await typeIn(amountInput(), '10,000');
      await click(first('save-receipt'));
      const [firstCall] = env.calls('record_party_payment');
      await env.unmount();
      await env.mount(RECEIPT_URL, ROUTES);
      t.same([byAction('receipt-frozen').length, byAction('receipt-form').length], [1, 0], 'U10 بلا localStorage: الذاكرة وحدها تعيدها مجمَّدة');
      await click(first('retry-receipt'));
      t.same([env.calls('record_party_payment')[1], where()], [firstCall, doneUrl(firstCall?.p_id)], 'U10 والإعادة بالمرجع نفسه');
    });

    await step('U definite refusal', async () => {
      fresh({
        session: SESSION('accountant'),
        rpc: {
          party_statement_v2: statementRpc(),
          report_cash_balances: cashRpc(),
          record_party_payment: (args, count) => {
            if (count === 1) throw new m.UnknownOutcomeError('timeout');
            if (count === 2) throw new m.RejectedError('period_locked', null);
            return posted(args);
          },
          voucher_detail: (args) => savedVoucher(args.p_entry),
        },
      });
      await env.mount(RECEIPT_URL, ROUTES);
      await typeIn(amountInput(), '10,000');
      await click(first('save-receipt'));
      await click(first('retry-receipt'));
      const [firstCall] = env.calls('record_party_payment');
      t.same(
        [byAction('receipt-frozen').length, amountInput()?.value, globalThis.localStorage.getItem(KEY), byAction('receipt-sentence').length],
        [0, '10,000', null, 1],
        'U5 رفض أكيد بعد المجهولة (لم يُحفظ): ما أُرسل يعود إلى الخانات، والطلب المحفوظ يُمحى',
      );
      await click(first('save-receipt'));
      const third = env.calls('record_party_payment')[2];
      t.same([third?.p_amount, third?.p_client_ref !== firstCall?.p_client_ref, third?.p_id !== firstCall?.p_id], ['10000', true, true], 'U5 والحفظ بعده محاولة جديدة بمرجع جديد');
    });

    await step('U recorded earlier', async () => {
      fresh({
        session: SESSION('accountant'),
        rpc: {
          party_statement_v2: statementRpc(),
          report_cash_balances: cashRpc(),
          record_party_payment: () => {
            throw new m.RejectedError('ref_reused', null);
          },
        },
      });
      await env.mount(RECEIPT_URL, ROUTES);
      await typeIn(amountInput(), '10,000');
      await click(first('save-receipt'));
      t.same(
        [where(), globalThis.__mb.toasts.map((toast) => toast.title), globalThis.localStorage.getItem(KEY)],
        [m.statementPath(HAJI.party_id, '/accounts/register'), ['سُجّلت العملية من محاولة سابقة'], null],
        'U6 المرجع ثبت من محاولة سابقة: لا قبض ثانٍ، والكشف يُظهره، والطلب يُمحى',
      );
    });

    await step('U unreadable answer', async () => {
      fresh({
        session: SESSION('accountant'),
        rpc: {
          party_statement_v2: statementRpc(),
          report_cash_balances: cashRpc(),
          // ثبت القبض على الخادم وجوابه لا يُقرأ (parsePosted يرمي: kind غائب): لا نعرف إن حُفظ.
          record_party_payment: (args, count) => (count === 1 ? { id: args.p_id } : posted(args)),
          voucher_detail: (args) => savedVoucher(args.p_entry),
        },
      });
      await env.mount(RECEIPT_URL, ROUTES);
      await typeIn(amountInput(), '10,000');
      await click(first('save-receipt'));
      const [firstCall] = env.calls('record_party_payment');
      const stored = JSON.parse(globalThis.localStorage.getItem(KEY) ?? 'null');
      t.same(
        [byAction('receipt-frozen').length, byAction('receipt-form').length, byAction('retry-receipt').length, [stored?.ref?.id, stored?.ref?.clientRef], globalThis.__mb.toasts.length],
        [1, 0, 1, [firstCall?.p_id, firstCall?.p_client_ref], 0],
        'U7 جواب لا يُقرأ بعد الإرسال (ربّما ثبت): مجمَّدة بما أُرسل كالمجهولة، والطلب باقٍ بمرجعه (لا نموذج حرّ ولا محو)',
      );
      await env.unmount();
      await env.mount(RECEIPT_URL, ROUTES);
      t.same([byAction('receipt-frozen').length, byAction('receipt-form').length], [1, 0], 'U7 الرجوع ثمّ العودة: مجمَّدة به، فلا قبض ثانٍ بمرجع جديد');
      await click(first('retry-receipt'));
      t.same(
        [env.calls('record_party_payment').length, env.calls('record_party_payment')[1], where(), globalThis.localStorage.getItem(KEY)],
        [2, firstCall, doneUrl(firstCall?.p_id), null],
        'U7 والإعادة بالطلب نفسه حرفاً ثمّ السند، والطلب يُمحى',
      );
    });

    await step('U unreadable answer away', async () => {
      let release = () => {};
      fresh({
        session: SESSION('accountant'),
        rpc: {
          party_statement_v2: statementRpc(),
          report_cash_balances: cashRpc(),
          record_party_payment: (args) =>
            new Promise((resolve) => {
              release = () => resolve({ id: args.p_id });
            }),
        },
      });
      await env.mount(RECEIPT_URL, ROUTES);
      await typeIn(amountInput(), '10,000');
      fire(first('save-receipt'), 'click', { button: 0 });
      await settle();
      const [sent] = env.calls('record_party_payment');
      // غادر الصفحة قبل الجواب، ثمّ وصل جوابٌ لا يُقرأ.
      await env.unmount();
      release();
      await settle();
      const stored = JSON.parse(globalThis.localStorage.getItem(KEY) ?? 'null');
      t.same(
        [globalThis.__mb.toasts.map((toast) => [toast.tone, toast.title]), stored?.ref?.clientRef === sent?.p_client_ref],
        [[['warning', 'لم تُعرف نتيجة سند القبض: افتح «سند قبض» للجهة نفسها وأعد المحاولة؛ لن يُسجَّل مرّتين.']], true],
        'U8 والصفحة مغادَرة: «لم تُعرف نتيجة سند القبض» لا «لم يُسجَّل»، والطلب باقٍ لفتحها التالي',
      );
    });

    // ── W: صفحة السند ?done=1 ─────────────────────────────────────────────────────────────────────────────────────
    const voucherUrl = (voucher, done = true) => `/accounts/voucher/${voucher.entry_id}?${done ? 'done=1&' : ''}back=%2Faccounts%2Fregister`;
    const fileTitle = `سند قبض ${VOUCHER.doc_no} — ${VOUCHER.party.name}`;
    await step('W done and prepared share', async () => {
      let inClick = false;
      const shared = [];
      setNavigator({ onLine: true, canShare: (data) => Array.isArray(data?.files) && data.files.length === 1, share: async (data) => shared.push({ data, inClick }) });
      fresh({ session: SESSION('accountant'), rpc: { voucher_detail: () => clone(VOUCHER) } });
      await env.mount(voucherUrl(VOUCHER), ROUTES);
      const done = first('voucher-done');
      t.same(
        [Boolean(done), text(first('voucher-done-title')), text(first('voucher-done-sum'))],
        [true, `حُفظ سند القبض ${VOUCHER.doc_no}`, `قبضنا 150,000 دينار من «${VOUCHER.party.name}» بتاريخ 09/11/2026.`],
        'W1 حالة النجاح: «حُفظ سند القبض» برقمه، والجملة بالمبلغ والجهة والتاريخ',
      );
      const docNo = descendants(first('voucher-done-title')).find((n) => n.localName === 'bdi');
      t.same(
        [docNo ? text(docNo) : null, (docNo?.getAttribute('class') ?? '').split(' ').includes('whitespace-nowrap')],
        [VOUCHER.doc_no, true],
        'W1 رقم السند في «حُفظ» كتلة واحدة لا تنكسر عند الشرطة (صورة الهاتف 390: «RC-» في سطر والباقي في الذي بعده)',
      );
      const actions = descendants(done).filter((n) => ['send-voucher', 'pdf-voucher', 'print-voucher'].includes(n.getAttribute('data-action')));
      t.same(
        [actions.map((n) => n.getAttribute('data-action')), actions.map((n) => text(n)), (actions[0]?.getAttribute('class') ?? '').includes('bg-brand-600'), (actions[1]?.getAttribute('class') ?? '').includes('bg-brand-600')],
        [['send-voucher', 'pdf-voucher', 'print-voucher'], ['أرسل على واتساب', 'ملفّ PDF', 'اطبع'], true, false],
        'W1 «أرسل على واتساب» أوّلاً وأساسيّاً، ثمّ «ملفّ PDF» و«اطبع»',
      );
      t.same(
        [first('next-receipt')?.getAttribute('href'), globalThis.document.activeElement?.getAttribute('data-action'), byAction('voucher-paper').length],
        ['/accounts/receipt/new?back=%2Faccounts%2Fregister', 'voucher-done-title', 1],
        'W1 «سند قبض جديد» يعود إلى حيث بدأ، والتركيز على «حُفظ»، والورقة تحتها',
      );
      t.eq(captures.length, 0, 'W2 ضابط: لا تجهيز في أوّل رسم (وقت الفراغ بعده)');
      await wait(320);
      await settle(20);
      const [capture] = captures;
      t.same(
        [captures.length, capture?.node.getAttribute('data-action'), capture?.node.hasAttribute('data-capture'), capture?.node.hasAttribute('data-voucher'), capture?.options?.width, capture?.options?.backgroundColor, shared.length],
        [1, 'voucher-paper', true, true, 491, 'rgb(255, 255, 255)', 0],
        'W2 الصورة جُهّزت فور التحميل بلا لمس: نسخة الورقة بعرض 560 مخطَّطةً أضيق بتكبير التصدير (491، عقد المرحلة ٢ خ: كلّ ما فيها أكبر 14٪) على ورق أبيض',
      );
      inClick = true;
      fire(first('send-voucher'), 'click', { button: 0 });
      inClick = false;
      await settle(20);
      t.same(
        [shared.length, shared[0]?.inClick, shared[0]?.data.files[0]?.name, shared[0]?.data.files[0]?.type, shared[0]?.data.title, captures.length, globalThis.__mb.toasts.length],
        [1, true, `voucher-${VOUCHER.doc_no}.png`, 'image/png', fileTitle, 1, 0],
        'W2 الضغطة تنادي navigator.share داخلها بالملفّ الجاهز (لا تُرسم ثانيةً)، باسم السند وعنوانه',
      );
    });

    await step('W blocked then send again', async () => {
      let inClick = false;
      let calls = 0;
      const shared = [];
      setNavigator({
        onLine: true,
        canShare: () => true,
        share: async (data) => {
          calls += 1;
          if (calls === 1) throw Object.assign(new Error('x'), { name: 'NotAllowedError' });
          shared.push({ data, inClick });
        },
      });
      fresh({ session: SESSION('accountant'), rpc: { voucher_detail: () => clone(VOUCHER) } });
      await env.mount(voucherUrl(VOUCHER, false), ROUTES);
      t.same([byAction('voucher-done').length, byAction('send-voucher').length, text(first('print-voucher'))], [0, 1, 'اطبع السند'], 'W3 بلا ?done=1: الصفحة كما كانت بالأزرار في رأسها');
      await click(first('send-voucher'));
      t.same([calls, byAction('file-ready').length], [1, 1], 'W3 المتصفّح رفض المشاركة (الضغطة قديمة): «الملفّ جاهز» بضغطة جديدة');
      inClick = true;
      fire(first('send-ready'), 'click', { button: 0 });
      inClick = false;
      await settle(20);
      t.same([shared.length, shared[0]?.inClick, byAction('file-ready').length], [1, true, 0], 'W3 «أرسله» يشارك داخل ضغطته');
    });

    await step('W download fallback', async () => {
      setNavigator({ onLine: true });
      fresh({ session: SESSION('accountant'), rpc: { voucher_detail: () => clone(VOUCHER) } });
      await env.mount(voucherUrl(VOUCHER), ROUTES);
      await click(first('send-voucher'));
      t.same(
        [downloads.map((d) => d.download), globalThis.__mb.toasts.map((toast) => toast.title)],
        [[`voucher-${VOUCHER.doc_no}.png`], [`حُفظ الملفّ «voucher-${VOUCHER.doc_no}.png» في التنزيلات على هذا الجهاز: أرسله من هناك إلى من تريد.`]],
        'W4 بلا مشاركة بالملفّات: تُنزَّل الصورة ويُقال أين',
      );
    });

    await step('W pdf and print', async () => {
      const shared = [];
      setNavigator({ onLine: true, canShare: (data) => Array.isArray(data?.files) && data.files.length === 1, share: async (data) => shared.push(data) });
      fresh({ session: SESSION('accountant'), rpc: { voucher_detail: () => clone(VOUCHER) } });
      await env.mount(voucherUrl(VOUCHER), ROUTES);
      await click(first('pdf-voucher'));
      const file = shared[0]?.files?.[0];
      const content = file ? Buffer.from(await file.arrayBuffer()).toString('latin1') : '';
      t.same(
        [shared.length, file?.name, file?.type, content.startsWith('%PDF-1.4'), content.includes('/Filter /DCTDecode'), jpegs[0]?.node.getAttribute('data-action'), jpegs[0]?.options?.width, jpegs[0]?.options?.backgroundColor],
        [1, `voucher-${VOUCHER.doc_no}.pdf`, 'application/pdf', true, true, 'voucher-paper', 491, 'rgb(255, 255, 255)'],
        'W5 «ملفّ PDF» ملفّ حقيقيّ من الورقة نفسها (بعرض 560 مخطَّطةً أضيق بتكبير التصدير (491، عقد المرحلة ٢ خ: كلّ ما فيها أكبر 14٪)، وورق أبيض) يُرسل',
      );
      await click(first('print-voucher'));
      t.same(printed, [fileTitle], 'W5 «اطبع» يطبع بعنوان السند ورقمه والجهة (اسم الملفّ عند «حفظ بصيغة PDF»)');
    });

    await step('W other vouchers', async () => {
      fresh({ session: SESSION('accountant'), rpc: { voucher_detail: () => clone(FIXTURE.voucher_detail.payment) } });
      await env.mount(voucherUrl(FIXTURE.voucher_detail.payment), ROUTES);
      t.same(
        [text(first('voucher-done-title')), byAction('next-receipt').length],
        [`حُفظ سند الصرف ${FIXTURE.voucher_detail.payment.doc_no}`, 0],
        'W6 سند صرف بـ?done=1: «حُفظ سند الصرف» بلا «سند قبض جديد»',
      );
      await env.unmount();
      fresh({ session: SESSION('accountant'), rpc: { voucher_detail: () => clone(FIXTURE.voucher_detail.void) } });
      await env.mount(voucherUrl(FIXTURE.voucher_detail.void), ROUTES);
      t.same([byAction('voucher-done').length, byAction('send-voucher').length], [0, 1], 'W6 سند ملغى: لا حالة نجاح');
      await env.unmount();
      // ?done=1 يُمحى من سجلّ المتصفّح بعد أوّل رسم (البطاقة تبقى لهذه الزيارة)، فلا تعود بإعادة التحميل ولا بالرجوع.
      const replaced = [];
      const before = { history: globalThis.window.history, location: globalThis.window.location };
      globalThis.window.history = { state: { idx: 2, key: 'k' }, replaceState: (...args) => replaced.push(args) };
      globalThis.window.location = { pathname: `/accounts/voucher/${VOUCHER.entry_id}`, search: '?done=1&back=%2Faccounts%2Fregister', hash: '' };
      try {
        fresh({ session: SESSION('accountant'), rpc: { voucher_detail: () => clone(VOUCHER) } });
        await env.mount(voucherUrl(VOUCHER), ROUTES);
        t.same(
          [byAction('voucher-done').length, replaced.map(([state, , url]) => [state?.idx, url])],
          [1, [[2, `/accounts/voucher/${VOUCHER.entry_id}?back=%2Faccounts%2Fregister`]]],
          'W7 حالة النجاح لهذه الزيارة، و?done=1 يُمحى من السجلّ بحالته',
        );
      } finally {
        globalThis.window.history = before.history;
        globalThis.window.location = before.location;
      }
    });

    await step('W back from a settled document', async () => {
      // بعد الحفظ: فتح الفاتورة التي سدّدها السند ثمّ «رجوع» يعود إلى السند بلا حالة «حُفظ» (هي لزيارة الحفظ وحدها).
      fresh({ session: SESSION('accountant'), rpc: { voucher_detail: () => clone(VOUCHER) } });
      await env.mount(voucherUrl(VOUCHER), ROUTES);
      const link = descendants(first('voucher-allocation') ?? body()).find((n) => n.localName === 'a');
      const href = link?.getAttribute('href') ?? '';
      const back = new URLSearchParams(href.includes('?') ? href.slice(href.indexOf('?') + 1) : '').get('back');
      t.same(
        [byAction('voucher-done').length, Boolean(link), back],
        [1, true, `/accounts/voucher/${VOUCHER.entry_id}?back=%2Faccounts%2Fregister`],
        'W9 رابط المستند الذي سدّده السند يرجع إلى السند بلا ?done=1 (ورجوعه إلى حيث بدأ كما هو)',
      );
    });

    await step('W larger voucher font', async () => {
      fresh({ session: SESSION('accountant'), rpc: { voucher_detail: () => clone(VOUCHER) } });
      await env.mount(voucherUrl(VOUCHER, false), ROUTES);
      const paper = first('voucher-paper');
      const lines = ['voucher-party', 'voucher-for', 'voucher-method', 'voucher-book'].map((name) => first(name, paper));
      t.same(
        [paper?.hasAttribute('data-voucher'), lines.map((line) => [line?.children[0]?.hasAttribute('data-voucher-label'), line?.children[1]?.hasAttribute('data-voucher-value')])],
        [true, lines.map(() => [true, true])],
        'W8 الورقة وسطورها معلَّمة لقواعد الخطّ الأكبر (العنوان والقيمة)',
      );
      const css = readFileSync(path.join(ROOT, 'src', 'pages', 'accounts', 'papers.css'), 'utf8');
      const print = css.slice(css.indexOf('@media print'));
      t.same(
        [
          rule(css, '[data-voucher]')?.['font-size'],
          rule(css, '[data-voucher] [data-voucher-label]')?.color,
          rule(css, '[data-voucher] [data-voucher-value]')?.['font-size'],
          rule(css, "[data-voucher] [data-action='voucher-amount'] [data-voucher-value]")?.['font-size'],
          rule(print, '[data-paper][data-voucher]')?.['font-size'],
          rule(print, "[data-voucher] [data-action='voucher-amount'] [data-voucher-value]")?.['font-size'],
        ],
        ['1.0625rem', 'rgb(var(--ink))', '1.125rem', '1.5rem', '12.5pt', '16pt'],
        'W8 خطّ السند أكبر وأوضح: 17 نقطة للورقة و18 للقيم و24 للمبلغ، والعناوين بلون النصّ لا الخافت؛ وفي الطباعة 12.5pt والمبلغ 16pt (الورق 10pt)',
      );
    });
  } catch (error) {
    t.ok(false, `register-receipt: رمى ${error?.stack ?? error}`);
  } finally {
    await env?.unmount();
    await envB?.unmount();
    restoreDom();
    delete globalThis.__mb;
    for (const [key, descriptor] of [
      ['sessionStorage', saved.session],
      ['localStorage', saved.local],
      ['navigator', saved.navigator],
    ]) {
      if (descriptor) Object.defineProperty(globalThis, key, descriptor);
      else delete globalThis[key];
    }
    for (const [proto, name, descriptor] of [
      [Element.prototype, 'cloneNode', saved.clone],
      [Text.prototype, 'cloneNode', saved.textClone],
      [Comment.prototype, 'cloneNode', saved.commentClone],
      [Element.prototype, 'getBoundingClientRect', saved.rect],
      [Element.prototype, 'click', saved.elementClick],
    ]) {
      if (descriptor) Object.defineProperty(proto, name, descriptor);
      else delete proto[name];
    }
    URL.createObjectURL = saved.createUrl;
    URL.revokeObjectURL = saved.revokeUrl;
  }
}
