// أقسام «الحسابات» كورقة المالك (عقد 0044، الشاشات) بلا رسم: الشفرة الحقيقية من src/ محزومة بـesbuild (money-b-dom: core بديل يسجّل كلّ نداء
// ويجيب من الفحص، والجلسة بديل)، والعيّنات بشكل العقد من fixtures/account-sections.mjs.
// D المرآة (domain/accountLines): المبلغ = round(العدد × السعر ÷ القاسم) نصف بعيداً عن الصفر محسوباً هنا مستقلّاً (حساب عشريّ بالنصوص)، و«بالدينار»،
//   وسعر المخزن (الكيس ÷ 50، وbag_price_split، وrate_required)، والرصيد الجاري = رصيد الخادم في كلّ صفّ من العيّنات، والبيض كارتوناً وطبقة.
// P المحلّلات: كلّ خانة في العقد بمكانها (المال نصّ عشريّ ← الوحدة الصغرى، والدولار سنتاً)، والصرامة: خانة غائبة، ومال رقماً لا نصّاً، و«لنا/له»
//   سالباً، وكمية أو سعر أو سعر صرف صفراً، وقسم أو عملة أو اتّجاه أو حالة بغير قيمها، والأقسام بغير ترتيبها.
// A بناء النداءات: وسائط كلّ كاتب بأسمائها في العقد حرفاً (p_…)، والأرقام نصوصاً بلا أصفار زائدة، والدينار صحيحاً.
// W الكتّاب: sendWrite ينادي الدالّة باسمها والوسائط كما بُنيت (المرجع فيها)، وparseWritten لكلّ جواب.
// Q الطلب المعلَّق (pending.ts): يُحفظ قبل أن يخرج ويُمحى بالجواب النهائي، والرفض الأكيد مرجع جديد، وref_reused «سُجّل»، وما لم يخرج «كما هو»،
//   والمجهول مجمَّد؛ والتالف لا يُستعاد؛ وبلا localStorage الذاكرة وحدها.
// C نافذة «سطر جديد» (checkLine): السطر المرسل لكلّ قسم، والأخطاء بجملها، والمبلغ = المرآة.
// N ملاحظة الصفّ والعدد/السعر و«الباقي»، وV خطّة «ألغِ» لكلّ صفّ بدالّتها ووسائطها وما تقوله.
import { readFileSync } from 'node:fs';
import path from 'node:path';
import * as F from './fixtures/account-sections.mjs';
import { bundle, clone, createEnv, installDom, ROOT, SESSION } from './money-b-dom.mjs';

const SRC = (file) => `./src/${file}`;
const EXPORTS = [
  `export * as lines from '${SRC('domain/accountLines.ts')}';`,
  `export * as repo from '${SRC('lib/repo/register.ts')}';`,
  `export * as pending from '${SRC('pages/accounts/sections/pending.ts')}';`,
  `export * as form from '${SRC('pages/accounts/sections/form.ts')}';`,
  `export * as dialog from '${SRC('pages/accounts/sections/LineDialog.tsx')}';`,
  `export * as dialogs from '${SRC('pages/accounts/sections/dialogs.tsx')}';`,
  `export * as text from '${SRC('pages/accounts/sections/text.tsx')}';`,
  `export * as errors from '${SRC('lib/errors.ts')}';`,
];

// ── حساب مستقلّ عن المصدر (نصوص عشرية وbigint، لا مرآة الشاشة) ──────────────────────────────────────────────────────────
/** نصّ عشريّ ← عدد صحيح بمقياس (يرمي على مراتب أكثر). */
function units(text, scale) {
  const [whole, fraction = ''] = String(text).split('.');
  if (fraction.length > scale) throw new Error(`scale ${text}`);
  return BigInt(`${whole}${fraction.padEnd(scale, '0')}`);
}
/** قسمة صحيحة مقرَّبة نصف بعيداً عن الصفر (موجبة هنا). */
const divRound = (n, d) => (2n * n + d) / (2n * d);
/** مبلغ العقد: round(qty × price ÷ divisor, dp)، بالوحدة الصغرى (فلس أو سنت). */
function contractAmount(qty, price, divisor, currency) {
  // qty وprice نصّان عشريّان: الكمية بثلاث مراتب والسعر بأربع، فالجداء بسبع.
  const product = units(qty, 3) * units(price, 4);
  return currency === 'IQD' ? divRound(product, 10n ** 7n * divisor) * 100n : divRound(product * 100n, 10n ** 7n * divisor);
}
const fils = (text) => units(text.startsWith('-') ? text.slice(1) : text, 2) * (text.startsWith('-') ? -1n : 1n);

export default async function (t) {
  const restoreDom = installDom();
  const savedLocal = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  const local = new Map();
  const storage = { getItem: (k) => (local.has(k) ? local.get(k) : null), setItem: (k, v) => local.set(k, String(v)), removeItem: (k) => local.delete(k), clear: () => local.clear() };
  Object.defineProperty(globalThis, 'localStorage', { value: storage, configurable: true, writable: true });
  try {
    const m = await bundle(EXPORTS);
    const { lines: L, repo: R, pending: Q, form: FORMS, dialog: D, dialogs: DS, text: TX, errors: E } = m;
    const env = createEnv(m);
    const step = async (label, fn) => {
      local.clear();
      try {
        await fn();
      } catch (error) {
        t.ok(false, `${label}: رمى ${error?.stack ?? error}`);
      }
    };

    // ── D: المرآة ─────────────────────────────────────────────────────────────────────────────────────────────────────
    await step('D mirror', async () => {
      const cases = [
        // [القسم، العدد بوحدته بالآلاف كنصّ، السعر، العملة] — الكمية بيضاً أو أفراخاً أو كيلو أو أكياساً كما يرسلها الجهاز.
        ['table_eggs', '3600', '72000', 'IQD'],
        ['table_eggs', '30', '1000', 'IQD'], // طبقة بـ1,000 للكارتون: 83.33 ← 83
        ['table_eggs', '180', '1', 'IQD'], // نصف دينار ← دينار (نصف بعيداً عن الصفر)
        ['table_eggs', '30', '0.01', 'IQD'], // 0.0008 ← صفر (يُرفض في النافذة)
        ['hatching_eggs', '7200', '0.25', 'USD'],
        ['hatching_eggs', '1', '0.005', 'USD'], // نصف سنت ← سنت
        ['hatching_eggs', '3', '0.0033', 'USD'], // 0.0099 ← سنت
        ['chicks', '1000', '750', 'IQD'],
        ['feed', '1234.567', '300.25', 'IQD'], // 370,678.74… ← 370,679
        ['feed', '20', '125000', 'IQD'],
        ['medicine', '500', '0.12', 'USD'],
      ];
      for (const [section, qty, price, currency] of cases) {
        const divisor = section === 'table_eggs' ? 360n : 1n;
        t.eq(L.lineAmount(units(qty, 3), units(price, 4), L.divisorOf(section), currency), contractAmount(qty, price, divisor, currency), `D1 lineAmount ${section} ${qty} × ${price} ${currency} = مبلغ العقد محسوباً هنا`);
      }
      t.same(
        [L.lineAmount(3_600_000n, 720_000_000n, 360n, 'IQD'), L.lineAmount(30_000n, 10_000_000n, 360n, 'IQD'), L.lineAmount(180_000n, 10_000n, 360n, 'IQD'), L.lineAmount(30_000n, 100n, 360n, 'IQD'), L.lineAmount(1_000n, 50n, 1n, 'USD')],
        [72_000_000n, 8_300n, 100n, 0n, 1n],
        'D1 أرقام بعينها: 720,000 دينار، و83 لا 83.33، ونصف الدينار دينار، والصغير صفر، ونصف السنت سنت',
      );
      t.same(
        [L.convertedFils(180_000n, 146_000n), L.convertedFils(1n, 146_050n), L.convertedFils(1n, 1_000n), L.convertedFils(-100n, 146_050n)],
        [262_800_000n, 1_500n, 0n, -146_100n],
        'D2 «بالدينار» = round(المبلغ × سعر الصرف): 1,800$ × 1,460 = 2,628,000، وسنت × 1,460.5 = 14.6 ← 15، و0.1 ← صفر، والسالب نصف بعيداً عن الصفر',
      );
      t.same(
        [L.stockUnitPrice(1_250_000_000n, 'bag', 'IQD', null), L.stockUnitPrice(1_250_010_000n, 'bag', 'IQD', null), L.stockUnitPrice(12_500n, 'bag', 'IQD', null), L.stockUnitPrice(3_000_000n, 'kg', 'IQD', null), L.stockUnitPrice(1_255n, 'base', 'IQD', null)],
        [{ ok: true, fils: 250_000n }, { ok: true, fils: 250_002n }, { ok: false, reason: 'bag_price_split' }, { ok: true, fils: 30_000n }, { ok: false, reason: 'bag_price_split' }],
        'D3 سعر المخزن بالدينار: الكيس ÷ 50 (125,000 ← 2,500 للكيلو، و125,001 ← 2,500.02)، وما لا يُقسم بمرتبتين يُرفض (1.25 للكيس، و0.1255 للوحدة)',
      );
      t.same(
        [L.stockUnitPrice(5_000n, 'kg', 'USD', 146_000n), L.stockUnitPrice(250_000n, 'bag', 'USD', 146_000n), L.stockUnitPrice(1_234n, 'base', 'USD', 146_050n), L.stockUnitPrice(5_000n, 'kg', 'USD', null)],
        [{ ok: true, fils: 73_000n }, { ok: true, fils: 73_000n }, { ok: true, fils: 18_023n }, { ok: false, reason: 'rate_required' }],
        'D3 بالدولار: round(سعر الوحدة × سعر الصرف, 2) بتقريب واحد (0.5$ × 1,460 = 730، والكيس 25$ ÷ 50 كذلك، و0.1234 × 1,460.5 = 180.22657 ← 180.23)، وبلا سعر صرف rate_required',
      );
      t.same([L.stockQty(20_000n, 'bag'), L.stockQty(1_234_567n, 'kg'), L.stockQty(500_000n, 'base')], [1_000_000n, 1_234_567n, 500_000n], 'D3 كمية المخزن: الأكياس × 50 كيلو، والكيلو والوحدة كما هما');
      for (const sheet of [F.SHEET_IQD, F.SHEET_USD, F.SHEET_FEED]) {
        const rows = sheet.rows.map((row) => ({ debit: row.debit === null ? null : fils(row.debit), credit: row.credit === null ? null : fils(row.credit) }));
        t.same(L.runningBalances(sheet.brought_forward === null ? 0n : fils(sheet.brought_forward), rows), sheet.rows.map((row) => fils(row.balance)), `D4 العيّنة على ثابت العقد (${sheet.section.code}): رصيد كلّ صفّ = المدوَّر + «لنا» − «له» حتى الصفّ، والباقي رصيده ما قبله`);
      }
      t.same(L.runningBalances(100n, [{ debit: null, credit: null }, { debit: 50n, credit: null }, { debit: null, credit: 25n }]), [100n, 150n, 125n], 'D4 runningBalances من مدوَّر');
      t.same(
        [L.eggParts(3600), L.eggParts(5430), L.eggParts(29), L.eggParts(-30), L.eggParts(0)],
        [
          { negative: false, cartons: 10, trays: 0, rest: 0 },
          { negative: false, cartons: 15, trays: 1, rest: 0 },
          { negative: false, cartons: 0, trays: 0, rest: 29 },
          { negative: true, cartons: 0, trays: 1, rest: 0 },
          { negative: false, cartons: 0, trays: 0, rest: 0 },
        ],
        'D5 البيض كارتوناً (360) وطبقة (30) وما لا يكمل طبقة، والسالب إشارة على الكلّ',
      );
      t.throws(() => L.eggParts(1.5), 'D5 بيض بكسر يرمي', /eggs_not_integer/u);
      t.same([L.eggsFrom(6n, 0n), L.eggsFrom(0n, 13n), L.countQty(7n), L.qtyCount(7_000n), L.qtyCount(7_500n)], [2160n, 390n, 7_000n, 7n, null], 'D5 الكراتين والطبقات ← بيض (والطبقات فوق 11 تُحمل)، والعدّ بالآلاف وعكسه');
      t.same(
        L.SECTIONS.map((section) => [section, L.sectionCurrencies(section).join('|'), L.sectionDirections(section).join('|'), L.sectionQtyUnits(section).join('|'), L.priceUnitOf(section, L.sectionQtyUnits(section)[0]), String(L.divisorOf(section)), L.hasHalls(section), L.storeAllowed(section, -1), L.storeAllowed(section, 1)]),
        [
          ['chicks', 'IQD', '1', 'chick', 'chick', '1', false, false, false],
          ['hatching_eggs', 'IQD|USD', '1', 'egg', 'egg', '1', true, false, false],
          ['table_eggs', 'IQD', '1', 'egg', 'carton', '360', true, false, false],
          ['feed', 'IQD', '1|-1', 'kg|bag', 'kg', '1', false, true, false],
          ['medicine', 'IQD|USD', '1|-1', 'base', 'base', '1', false, true, false],
        ],
        'D6 جدول العقد «الأساس»: العملات والاتّجاهات والوحدات ووحدة السعر والقاسم والقاعات و«يدخل المخزن» لـ«له» في العلف والأدوية وحدهما',
      );
      t.same([FORMS.readAmount('1,250,000', 'IQD'), FORMS.readAmount('12.5', 'IQD'), FORMS.readAmount('12.5', 'USD'), FORMS.readAmount('١٢٫٥٠', 'USD'), FORMS.readAmount('0', 'IQD'), FORMS.readAmount('1.005', 'USD')], [125_000_000n, null, 1_250n, 1_250n, null, null], 'D7 المبلغ: الدينار صحيحاً، والدولار حتى مرتبتين، والشرقيّ يُقرأ، والصفر والكسر الزائد مرفوضان');
      t.same([FORMS.readPrice('72000', 'IQD'), FORMS.readPrice('0.125', 'IQD'), FORMS.readPrice('0.1255', 'USD'), FORMS.readRate('1460'), FORMS.readRate('1460.505'), FORMS.readRate('1000001'), FORMS.readQty('1.5', 0), FORMS.readQty('1.5', 3), FORMS.readWhole(''), FORMS.readWhole('-1')], [720_000_000n, null, 1_255n, 146_000n, null, null, null, 1_500n, 0n, null], 'D7 السعر (الدينار حتى مرتبتين والدولار حتى أربع)، وسعر الصرف (حتى مرتبتين ومليون)، والعدد الصحيح، والفارغ صفر في الكراتين');
    });

    // ── P: المحلّلات ─────────────────────────────────────────────────────────────────────────────────────────────────
    await step('P parsers', async () => {
      const overview = R.parseSectionsOverview(clone(F.SECTIONS_OVERVIEW));
      t.same(
        overview.sections.map((card) => [card.code, card.bookId, card.bookName, card.inScope, card.archived, card.currencies.join('|'), card.accounts, card.pending, card.totals.IQD, card.totals.USD]),
        [
          ['chicks', F.IDS.books.chicks, F.BOOK_NAMES.chicks, true, false, 'IQD', 3, 2, { owedToUs: 150_000_000n, owedByUs: 0n, balance: 150_000_000n }, null],
          ['hatching_eggs', F.IDS.books.hatching_eggs, F.BOOK_NAMES.hatching_eggs, true, false, 'IQD|USD', 2, 0, { owedToUs: 25_000_000n, owedByUs: 0n, balance: 25_000_000n }, { owedToUs: 230_000n, owedByUs: 0n, balance: 230_000n }],
          ['table_eggs', F.IDS.books.table_eggs, F.BOOK_NAMES.table_eggs, true, false, 'IQD', 2, 1, { owedToUs: 82_000_000n, owedByUs: 5_000_000n, balance: 77_000_000n }, null],
          ['feed', F.IDS.books.feed, F.BOOK_NAMES.feed, true, false, 'IQD', 4, 0, { owedToUs: 25_000_000n, owedByUs: 900_000_000n, balance: -875_000_000n }, null],
          ['medicine', F.IDS.books.medicine, F.BOOK_NAMES.medicine, true, false, 'IQD|USD', 0, 0, { owedToUs: 0n, owedByUs: 0n, balance: 0n }, null],
        ],
        'P1 account_sections: الخمسة بخاناتها، والدينار فلساً والدولار سنتاً، وUSD فارغ بلا حساب دولار',
      );
      t.same([overview.today, overview.fxBox], [F.TODAY, { id: F.IDS.fxBox, name: 'صندوق الدولار', balance: 12_350n }], 'P1 يوم الخادم وصندوق الدولار');
      t.eq(R.parseSectionsOverview({ ...clone(F.SECTIONS_OVERVIEW), fx_box: null }).fxBox, null, 'P1 بلا صندوق دولار: null');
      const spoiledOverview = [
        ['الأقسام بغير ترتيبها', (s) => s.sections.reverse(), /statement_shape:sections/u],
        ['قسم ناقص', (s) => s.sections.pop(), /statement_shape:sections/u],
        ['قسم بغير اسمه', (s) => (s.sections[0].code = 'birds'), /statement_shape:code/u],
        ['عملة بغير قيمها', (s) => (s.sections[1].currencies = ['IQD', 'EUR']), /statement_shape:currencies/u],
        ['بلا عملة', (s) => (s.sections[1].currencies = []), /statement_shape:currencies/u],
        ['مجموع رقماً لا نصّاً', (s) => (s.sections[0].totals.IQD.balance = 1500000), /statement_shape:balance/u],
        ['«لنا عندهم» سالباً', (s) => (s.sections[3].totals.IQD.owed_to_us = '-1'), /statement_shape:owed_to_us/u],
        ['«لهم علينا» سالباً', (s) => (s.sections[3].totals.IQD.owed_by_us = '-9000000'), /statement_shape:owed_by_us/u],
        ['عدد الحسابات نصّاً', (s) => (s.sections[0].accounts = '3'), /statement_shape:accounts/u],
        ['in_scope غائب', (s) => delete s.sections[2].in_scope, /statement_shape:in_scope/u],
        ['اليوم بغير شكله', (s) => (s.today = '06/12/2026'), /statement_shape:today/u],
        ['رصيد الصندوق رقماً', (s) => (s.fx_box.balance = 123.5), /statement_shape:balance/u],
      ];
      for (const [label, spoil, pattern] of spoiledOverview) {
        const answer = clone(F.SECTIONS_OVERVIEW);
        spoil(answer);
        t.throws(() => R.parseSectionsOverview(answer), `P2 account_sections ${label}: يرمي`, pattern);
      }

      const accounts = R.parseSectionAccounts(clone(F.HATCHING_ACCOUNTS));
      t.same(
        accounts.accounts.map((row) => [row.partyId, row.name, row.phone, row.archived, row.currency, row.balance, row.lastOn, row.lines, row.pending, row.converted, row.unrated]),
        [
          [F.IDS.samir, 'سمير', '9647809998877', false, 'USD', 230_000n, '2026-12-03', 3, 0, 262_800_000n, 2],
          [F.IDS.ali, 'علي حسين', '9647701112233', false, 'IQD', 25_000_000n, '2026-11-30', 1, 0, null, 0],
        ],
        'P3 section_accounts: كلّ حساب بعملته (الدولار سنتاً و«بالدينار» فلساً)',
      );
      t.same([accounts.today, accounts.section.code, accounts.totals.USD, R.parseSectionAccounts(clone(F.TABLE_EGGS_ACCOUNTS)).accounts[1]], [F.TODAY, 'hatching_eggs', { owedToUs: 230_000n, owedByUs: 0n, balance: 230_000n }, { partyId: F.IDS.amana, name: 'محلّ الأمانة', phone: null, archived: true, currency: 'IQD', balance: -5_000_000n, lastOn: null, lines: 0, pending: 0, converted: null, unrated: 0 }], 'P3 يوم الخادم (لرصيد «حساب جديد»، UIF-5) والقسم ومجموع كلّ عملة، والمؤرشفة بلا سطر ولا هاتف');
      const spoiledAccounts = [
        ['الرصيد رقماً', (s) => (s.accounts[0].balance = 2300), /statement_shape:balance/u],
        ['العملة بغير قيمها', (s) => (s.accounts[0].currency = 'usd'), /statement_shape:currency/u],
        ['آخر سطر بغير شكله', (s) => (s.accounts[0].last_on = '2026-12-3'), /statement_shape:last_on/u],
        ['الباقي سالباً', (s) => (s.accounts[1].pending = -1), /statement_shape:pending/u],
        ['الحسابات كائناً', (s) => (s.accounts = {}), /statement_shape:accounts/u],
        ['يوم الخادم غائب', (s) => delete s.today, /statement_shape:today/u],
        ['يوم الخادم بغير شكله', (s) => (s.today = '6/12/2026'), /statement_shape:today/u],
      ];
      for (const [label, spoil, pattern] of spoiledAccounts) {
        const answer = clone(F.HATCHING_ACCOUNTS);
        spoil(answer);
        t.throws(() => R.parseSectionAccounts(answer), `P4 section_accounts ${label}: يرمي`, pattern);
      }

      const sheet = R.parseAccountSheet(clone(F.SHEET_IQD));
      t.same(
        [sheet.party, sheet.section, sheet.currency, sheet.registered, sheet.today, sheet.from, sheet.broughtForward],
        [{ id: F.IDS.ali, name: 'علي حسين', phone: '9647701112233', archived: false }, { code: 'table_eggs', bookId: F.IDS.books.table_eggs, bookName: F.BOOK_NAMES.table_eggs, currencies: ['IQD'] }, 'IQD', true, F.TODAY, null, null],
        'P5 account_sheet: الجهة والقسم ودفتره والعملة واليوم',
      );
      t.same(sheet.summary, { debit: 122_000_000n, credit: 40_000_000n, balance: 82_000_000n, pending: 1, pendingQty: { egg: 1800, chick: 0, kg: 0n, bag: 0 }, converted: null, unrated: 0, openingExists: true }, 'P5 «الحساب الكلي» كما أرسله الخادم');
      t.same(
        sheet.rows.map((row) => [row.n, row.key, row.onDate, row.source, row.entryId, row.kind, row.docKind, row.docNo, row.debit, row.credit, row.balance, row.pending, row.status, row.reverses, row.reversed, row.reason]),
        [
          [1, `e:${F.IDS.entries.opening}`, '2026-11-20', 'entry', F.IDS.entries.opening, 'opening', null, null, 50_000_000n, null, 50_000_000n, false, 'live', null, false, null],
          [2, `e:${F.IDS.entries.l1}`, '2026-11-29', 'entry', F.IDS.entries.l1, 'invoice', 'account_line', null, 72_000_000n, null, 122_000_000n, false, 'live', null, false, null],
          [3, `e:${F.IDS.entries.payment}`, '2026-12-02', 'entry', F.IDS.entries.payment, 'payment', null, 'RC-2026-0012', null, 30_000_000n, 92_000_000n, false, 'live', null, false, null],
          [4, `e:${F.IDS.entries.l3}`, '2026-12-03', 'entry', F.IDS.entries.l3, 'invoice', 'account_line', null, 14_400_000n, null, 106_400_000n, false, 'void', null, true, 'خطأ في العدد'],
          [5, `l:${F.IDS.lines.l2}`, '2026-12-04', 'line', null, 'line', null, null, null, null, 106_400_000n, true, 'live', null, false, null],
          [6, `e:${F.IDS.entries.l3Reversal}`, '2026-12-05', 'entry', F.IDS.entries.l3Reversal, 'invoice', 'account_line', null, null, 14_400_000n, 92_000_000n, false, 'reversal', F.IDS.entries.l3, false, 'خطأ في العدد'],
          [7, `e:${F.IDS.entries.transfer}`, '2026-12-05', 'entry', F.IDS.entries.transfer, 'offset', 'account_transfer', 'OF-2026-0003', null, 10_000_000n, 82_000_000n, false, 'live', null, false, null],
        ],
        'P5 كلّ صفّ بخاناته: الرقم والمفتاح واليوم والمصدر ونوع القيد والمستند و«لنا/له» والرصيد الجاري والباقي والحالة والإلغاء',
      );
      const l1 = sheet.rows[1].line;
      t.same(
        l1,
        {
          id: F.IDS.lines.l1,
          direction: 1,
          qty: 3_600_000n,
          qtyUnit: 'egg',
          price: 720_000_000n,
          priceUnit: 'carton',
          amount: 72_000_000n,
          rate: null,
          converted: null,
          item: null,
          store: false,
          receipt: null,
          halls: [
            { flockId: F.IDS.flocks[0], hallId: F.IDS.halls[0], hallName: 'قاعة 1', eggs: 2160 },
            { flockId: F.IDS.flocks[1], hallId: F.IDS.halls[1], hallName: 'قاعة 2', eggs: 1440 },
          ],
          note: 'تسليم السيارة الأولى',
          onDate: '2026-11-29',
          pricedOn: '2026-12-01',
          priceOn: null,
          version: 2,
          canVoid: true,
          canPrice: false,
          voidBlock: null,
        },
        'P5 السطر: الكمية بالآلاف والسعر بأربع مراتب والمبلغ فلساً، والقاعات ببيض كلّ واحدة، ويوم التسعير والنسخة',
      );
      t.same([sheet.rows[4].line.priceOn, sheet.rows[4].line.price, sheet.rows[4].line.amount, sheet.rows[4].line.canPrice, sheet.rows[6].transfer, sheet.rows[2].voucher], ['2026-12-04', null, null, true, { id: F.IDS.transfers.t1, docNo: 'OF-2026-0003', side: 'from', other: { partyId: F.IDS.samir, name: 'سمير', section: 'chicks' }, note: 'تسوية بين الحسابين', status: 'live' }, { entryId: F.IDS.entries.payment, docNo: 'RC-2026-0012', box: { id: F.IDS.cashBox, name: 'الصندوق الرئيسي' } }], 'P5 الباقي بلا سعر ولا مبلغ وبيوم قيده إن سُعِّر (price_on، UIF-5)، والنقل بطرفه الآخر، والسند بصندوقه');
      const usd = R.parseAccountSheet(clone(F.SHEET_USD));
      t.same([usd.currency, usd.summary.converted, usd.summary.unrated, usd.rows[1].rate, usd.rows[1].converted, usd.rows[1].line.price, usd.rows[1].line.amount, usd.rows[1].line.rate, usd.rows[0].debit], ['USD', 262_800_000n, 2, 146_000n, 262_800_000n, 2_500n, 180_000n, 146_000n, 100_000n], 'P5 ورقة الدولار: المال سنتاً و«بالدينار» فلساً وسعر الصرف بمرتبتين والسعر 0.25 بأربع');
      const feed = R.parseAccountSheet(clone(F.SHEET_FEED));
      t.same([feed.rows[0].line.store, feed.rows[0].line.receipt, feed.rows[0].line.item, feed.rows[0].line.qty, feed.rows[2].line.voidBlock, feed.rows[2].line.canVoid], [true, { id: F.IDS.receipts.r1, docNo: 'GR-2026-0007', status: 'posted', warehouseName: 'مخزن المواد', stockValue: 250_000_000n }, { id: F.IDS.items.corn, name: 'ذرة صفراء', baseUnit: 'kg' }, 20_000n, 'period_locked', false], 'P5 سطر المخزن باستلامه ومادّته، وسبب منع الإلغاء');
      const qtyAsText = clone(F.SHEET_IQD);
      qtyAsText.rows[1].line.qty = '3600.000';
      qtyAsText.rows[1].line.price = '72000.0000';
      t.same([R.parseAccountSheet(qtyAsText).rows[1].line.qty, R.parseAccountSheet(qtyAsText).rows[1].line.price], [3_600_000n, 720_000_000n], 'P5 الكمية والسعر نصّاً عشرياً كذلك (jsonb من numeric أو نصّ)');
      const spoiledSheet = [
        ['رصيد صفّ غائب', (s) => delete s.rows[0].balance, /statement_shape:balance/u],
        ['«لنا» رقماً لا نصّاً', (s) => (s.rows[0].debit = 500000), /statement_shape:debit/u],
        ['«لنا» سالباً', (s) => (s.rows[0].debit = '-500000'), /statement_shape:debit/u],
        ['«له» سالباً', (s) => (s.rows[2].credit = '-300000'), /statement_shape:credit/u],
        ['مجموع «له» سالباً', (s) => (s.summary.credit = '-400000'), /statement_shape:credit/u],
        ['الكيلو الباقي سالباً', (s) => (s.summary.pending_qty.kg = '-1'), /statement_shape:kg/u],
        ['اتّجاه السطر صفراً', (s) => (s.rows[1].line.direction = 0), /statement_shape:direction/u],
        ['وحدة الكمية بغير قيمها', (s) => (s.rows[1].line.qty_unit = 'dozen'), /statement_shape:qty_unit/u],
        ['الكمية صفراً', (s) => (s.rows[1].line.qty = 0), /statement_shape:qty/u],
        ['السعر سالباً', (s) => (s.rows[1].line.price = -72000), /statement_shape:price/u],
        ['السعر بخمس مراتب', (s) => (s.rows[1].line.price = '0.00001'), /statement_shape:price/u],
        ['سعر الصرف صفراً', (s) => (s.rows[1].rate = 0), /statement_shape:rate/u],
        ['حالة الصفّ بغير قيمها', (s) => (s.rows[0].status = 'gone'), /statement_shape:status/u],
        ['نوع القيد بغير قيمه', (s) => (s.rows[0].kind = 'sale'), /statement_shape:kind/u],
        ['المصدر بغير قيمه', (s) => (s.rows[0].source = 'fx'), /statement_shape:source/u],
        ['سبب المنع بغير قيمه', (s) => (s.rows[1].line.void_block = 'other'), /statement_shape:void_block/u],
        ['النسخة غائبة', (s) => delete s.rows[1].line.version, /statement_shape:version/u],
        ['القاعة بلا بيض', (s) => delete s.rows[1].line.halls[0].eggs, /statement_shape:eggs/u],
        ['طرف النقل بقسم مجهول', (s) => (s.rows[6].transfer.other.section = 'birds'), /statement_shape:section/u],
        ['جهة النقل بغير قيمها', (s) => (s.rows[6].transfer.side = 'both'), /statement_shape:side/u],
        ['الصفوف كائناً', (s) => (s.rows = {}), /statement_shape:rows/u],
        ['الرقم صفّاً نصّاً', (s) => (s.rows[0].n = '1'), /statement_shape:n/u],
        ['opening_exists غائب', (s) => delete s.summary.opening_exists, /statement_shape:opening_exists/u],
        ['باقٍ يُسعَّر بلا يوم قيده', (s) => (s.rows[4].line.price_on = null), /statement_shape:price_on/u],
        ['يوم القيد بغير شكله', (s) => (s.rows[4].line.price_on = '4/12/2026'), /statement_shape:price_on/u],
      ];
      for (const [label, spoil, pattern] of spoiledSheet) {
        const answer = clone(F.SHEET_IQD);
        spoil(answer);
        t.throws(() => R.parseAccountSheet(answer), `P6 account_sheet ${label}: يرمي`, pattern);
      }

      const options = R.parseFormOptions(clone(F.FORM.table_eggs));
      t.same(
        [options.section, options.on, options.currencies, options.flocks, options.items, options.warehouses, options.hallsRequired, options.fxBox?.balance],
        [
          'table_eggs',
          F.TODAY,
          ['IQD'],
          [
            { flockId: F.IDS.flocks[0], hallId: F.IDS.halls[0], hallName: 'قاعة 1', siteName: 'حقل البيض', placedOn: '2026-06-01', eggsBalance: 5400 },
            { flockId: F.IDS.flocks[1], hallId: F.IDS.halls[1], hallName: 'قاعة 2', siteName: 'حقل البيض', placedOn: '2026-07-15', eggsBalance: -30 },
          ],
          [],
          [],
          true,
          12_350n,
        ],
        'P7 account_form_options: الوجبات برصيد بيض كلّ واحدة (والسالب يُقبل)، والقاعات مطلوبة',
      );
      t.same(R.parseFormOptions(clone(F.FORM.feed)).items, [
        { id: F.IDS.items.corn, name: 'ذرة صفراء', kind: 'raw', baseUnit: 'kg', storeOk: true },
        { id: F.IDS.items.premix, name: 'بريمكس', kind: 'additive', baseUnit: 'pc', storeOk: false },
      ], 'P7 الموادّ بوحدتها و«تدخل المخزن»');
      for (const [label, spoil, pattern] of [
        ['رصيد بيض بكسر', (s) => (s.flocks[0].eggs_balance = 1.5), /statement_shape:eggs_balance/u],
        ['رصيد بيض نصّاً', (s) => (s.flocks[0].eggs_balance = '5400'), /statement_shape:eggs_balance/u],
        ['halls_required غائب', (s) => delete s.halls_required, /statement_shape:halls_required/u],
        ['المخازن غائبة', (s) => delete s.warehouses, /statement_shape:warehouses/u],
      ]) {
        const answer = clone(F.FORM.table_eggs);
        spoil(answer);
        t.throws(() => R.parseFormOptions(answer), `P8 account_form_options ${label}: يرمي`, pattern);
      }

      const fx = R.parseFxStatement(clone(F.FX_STATEMENT));
      t.same(
        [fx.box, fx.from, fx.to, fx.opening, fx.closing, fx.rows.map((row) => [row.moveId, row.onDate, row.kind, row.amount, row.balance, row.entry.docNo, row.entry.partyName, row.entry.section, row.reverses])],
        [
          { id: F.IDS.fxBox, name: 'صندوق الدولار' },
          '2026-11-01',
          F.TODAY,
          0n,
          12_350n,
          [
            [F.IDS.moves[0], '2026-12-03', 'party_payment', 50_000n, 50_000n, 'UR-2026-0001', 'سمير', 'hatching_eggs', null],
            [F.IDS.moves[1], '2026-12-04', 'party_payout', -37_650n, 12_350n, 'UP-2026-0001', 'شركة الدواء', 'medicine', null],
          ],
        ],
        'P9 fx_box_statement: الحركة بإشارتها (داخل موجب وخارج سالب) ورصيدها، ومستند كلّ حركة بجهته وقسمه',
      );
      for (const [label, spoil, pattern] of [
        ['نوع الحركة بغير قيمه', (s) => (s.rows[0].kind = 'transfer'), /statement_shape:kind/u],
        ['المبلغ رقماً', (s) => (s.rows[0].amount = 500), /statement_shape:amount/u],
        ['قسم المستند مجهول', (s) => (s.rows[1].entry.section = 'birds'), /statement_shape:section/u],
        ['الختام غائب', (s) => delete s.closing, /statement_shape:closing/u],
      ]) {
        const answer = clone(F.FX_STATEMENT);
        spoil(answer);
        t.throws(() => R.parseFxStatement(answer), `P10 fx_box_statement ${label}: يرمي`, pattern);
      }
      t.same(
        [R.isMissingFunction(new E.RejectedError('PGRST202', null)), R.isMissingFunction(new E.RejectedError('42883', null)), R.isMissingFunction(new E.RejectedError('halls_sum', 'x')), R.isMissingFunction(new E.NetworkError())],
        [true, true, false, false],
        'P11 الدالّة الغائبة (خادم قبل 0044) وحدها «غير مفعَّلة»',
      );
    });

    // ── A: بناء النداءات ────────────────────────────────────────────────────────────────────────────────────────────
    await step('A args', async () => {
      t.same([R.plainDecimal(12_500n, 3), R.plainDecimal(3_600_000n, 3), R.plainDecimal(8_500n, 4), R.plainDecimal(146_050n, 2), R.plainDecimal(100n, 2), R.plainDecimal(-150_050n, 2), R.plainDecimal(1_000n, 0)], ['12.5', '3600', '0.85', '1460.5', '1', '-1500.5', '1000'], 'A1 الرقم للشبكة بلا أصفار زائدة ولا فواصل');
      t.same([R.amountText(72_000_000n, 'IQD'), R.amountText(25_050n, 'USD')], ['720000', '250.5'], 'A1 المبلغ: الدينار صحيحاً والدولار بمرتبتين');
      t.throws(() => R.amountText(72_000_050n, 'IQD'), 'A1 دينار بكسر يرمي (لا يُرسل مبلغ يقرّبه الخادم)');
      const ids = { id: 'line-id', receiptId: 'receipt-id', receiptLineId: 'receipt-line-id' };
      const base = { party: F.IDS.ali, section: 'table_eggs', direction: 1, onDate: F.TODAY, qty: 3_600_000n, qtyUnit: 'egg', price: 720_000_000n, amount: null, currency: 'IQD', rate: null, item: null, store: false, warehouse: 'ignored', halls: [{ flock: F.IDS.flocks[0], eggs: 2160 }, { flock: F.IDS.flocks[1], eggs: 1440 }], note: 'ملاحظة' };
      t.same(
        R.lineArgs('ref-1', ids, base),
        { p_client_ref: 'ref-1', p_id: 'line-id', p_party: F.IDS.ali, p_section: 'table_eggs', p_direction: 1, p_on_date: F.TODAY, p_qty: '3600', p_qty_unit: 'egg', p_price: '72000', p_amount: null, p_rate: null, p_item: null, p_store: false, p_warehouse: null, p_halls: [{ flock: F.IDS.flocks[0], eggs: 2160 }, { flock: F.IDS.flocks[1], eggs: 1440 }], p_note: 'ملاحظة', p_receipt_id: null, p_receipt_line_id: null, p_currency: 'IQD' },
        'A2 record_account_line لبيض بقاعتين: كلّ وسيط باسمه في العقد، والمخزن ومعرّفا الاستلام فارغة بلا «يدخل المخزن»',
      );
      t.same(
        R.lineArgs('ref-2', ids, { ...base, section: 'feed', direction: -1, qty: 20_000n, qtyUnit: 'bag', price: 1_250_000_000n, item: F.IDS.items.corn, store: true, warehouse: F.IDS.warehouses.mill, halls: null, note: null }),
        { p_client_ref: 'ref-2', p_id: 'line-id', p_party: F.IDS.ali, p_section: 'feed', p_direction: -1, p_on_date: F.TODAY, p_qty: '20', p_qty_unit: 'bag', p_price: '125000', p_amount: null, p_rate: null, p_item: F.IDS.items.corn, p_store: true, p_warehouse: F.IDS.warehouses.mill, p_halls: null, p_note: null, p_receipt_id: 'receipt-id', p_receipt_line_id: 'receipt-line-id', p_currency: 'IQD' },
        'A2 علف يدخل المخزن: المادّة والمخزن ومعرّفا الاستلام وسطره من الجهاز',
      );
      t.same(
        R.lineArgs('ref-3', ids, { ...base, section: 'medicine', direction: -1, qty: null, qtyUnit: null, price: null, amount: 25_050n, currency: 'USD', rate: 146_050n, halls: [], note: null }),
        { p_client_ref: 'ref-3', p_id: 'line-id', p_party: F.IDS.ali, p_section: 'medicine', p_direction: -1, p_on_date: F.TODAY, p_qty: null, p_qty_unit: null, p_price: null, p_amount: '250.5', p_rate: '1460.5', p_item: null, p_store: false, p_warehouse: null, p_halls: null, p_note: null, p_receipt_id: null, p_receipt_line_id: null, p_currency: 'USD' },
        'A2 دواء بمبلغ بالدولار: المبلغ وسعر الصرف نصّين، والقاعات الفارغة null',
      );
      t.same(R.priceArgs('ref-4', F.IDS.lines.l2, 3, 720_000_000n, null), { p_client_ref: 'ref-4', p_line: F.IDS.lines.l2, p_expected_version: 3, p_price: '72000', p_rate: null }, 'A3 price_account_line بنسخة السطر');
      t.same(R.voidLineArgs('ref-5', F.IDS.lines.l1, 'سبب'), { p_client_ref: 'ref-5', p_line: F.IDS.lines.l1, p_reason: 'سبب' }, 'A4 void_account_line');
      t.same(
        R.transferArgs('ref-6', { id: 't-id', fromParty: F.IDS.ali, fromSection: 'table_eggs', toParty: F.IDS.samir, toSection: 'chicks', amount: 10_000_000n, currency: 'IQD', onDate: F.TODAY, note: null }),
        { p_client_ref: 'ref-6', p_id: 't-id', p_from_party: F.IDS.ali, p_from_section: 'table_eggs', p_to_party: F.IDS.samir, p_to_section: 'chicks', p_amount: '100000', p_on_date: F.TODAY, p_note: null, p_currency: 'IQD' },
        'A5 record_account_transfer',
      );
      t.same(R.voidTransferArgs('ref-7', 't-id', 'سبب'), { p_client_ref: 'ref-7', p_id: 't-id', p_reason: 'سبب' }, 'A5 void_account_transfer');
      t.same(
        R.fxPaymentArgs('ref-8', { id: 'e-id', party: F.IDS.samir, section: 'hatching_eggs', direction: -1, amount: 25_000n, onDate: F.TODAY, rate: null }),
        { p_client_ref: 'ref-8', p_id: 'e-id', p_party: F.IDS.samir, p_section: 'hatching_eggs', p_direction: -1, p_amount: '250', p_on_date: F.TODAY, p_rate: null },
        'A6 record_fx_payment (قبض: -1)',
      );
      t.same(R.fxOpeningArgs('ref-9', { id: 'o-id', party: F.IDS.samir, section: 'hatching_eggs', amount: -150_050n, onDate: '2026-01-01' }), { p_client_ref: 'ref-9', p_id: 'o-id', p_party: F.IDS.samir, p_section: 'hatching_eggs', p_amount: '-1500.5', p_on_date: '2026-01-01' }, 'A7 record_fx_opening موقَّعاً («له» سالب)');
      t.same(R.voidFxArgs('ref-10', F.IDS.fx.payment, 'سبب'), { p_client_ref: 'ref-10', p_entry: F.IDS.fx.payment, p_reason: 'سبب' }, 'A8 void_fx_entry');
      t.same(R.cashOpeningArgs('ref-11', { id: 'c-id', party: F.IDS.ali, bookId: F.IDS.books.table_eggs, amount: -5_000_000n, onDate: '2026-01-01' }), { p_id: 'c-id', p_party: F.IDS.ali, p_book: F.IDS.books.table_eggs, p_amount: '-50000', p_on_date: '2026-01-01', p_client_ref: 'ref-11' }, 'A9 record_opening_balance بدفتر القسم');
      t.same(R.openAccountArgs('ref-12', F.IDS.samir, 'hatching_eggs', 'USD'), { p_client_ref: 'ref-12', p_party: F.IDS.samir, p_section: 'hatching_eggs', p_currency: 'USD' }, 'A10 open_account');
      const sheet = R.parseAccountSheet(clone(F.SHEET_USD));
      t.same(
        [DS.openingPending({ clientRef: 'r', id: 'i' }, { party: F.IDS.samir, partyName: 'سمير', section: 'hatching_eggs', bookId: sheet.section.bookId, currency: 'USD' }, -10_000n, '2026-01-02'), DS.openingPending({ clientRef: 'r', id: 'i' }, { party: F.IDS.ali, partyName: 'علي حسين', section: 'table_eggs', bookId: F.IDS.books.table_eggs, currency: 'IQD' }, 5_000_000n, '2026-01-02')].map((p) => [p.fn, p.args, p.summary]),
        [
          ['record_fx_opening', { p_client_ref: 'r', p_id: 'i', p_party: F.IDS.samir, p_section: 'hatching_eggs', p_amount: '-100', p_on_date: '2026-01-02' }, 'رصيد سابق له 100.00 دولار لـ«سمير» في «بيض التفقيس» بتاريخ 02/01/2026.'],
          ['record_opening_balance', { p_id: 'i', p_party: F.IDS.ali, p_book: F.IDS.books.table_eggs, p_amount: '50000', p_on_date: '2026-01-02', p_client_ref: 'r' }, 'رصيد سابق لنا 50,000 دينار لـ«علي حسين» في «بيض المائدة» بتاريخ 02/01/2026.'],
        ],
        'A11 «رصيد سابق»: الدولار record_fx_opening بالقسم، والدينار record_opening_balance بدفتر القسم، وجملته',
      );
      t.same([DS.openingDay('01/01/2020', F.TODAY), DS.openingDay('07/12/2026', F.TODAY).error, DS.openingDay('x', F.TODAY).day], [{ day: '2020-01-01', error: null }, 'التاريخ بعد اليوم.', null], 'A11 تاريخ الرصيد السابق بلا حدّ الأيّام السبعة، ولا بعد اليوم');
    });

    // ── W: الكتّاب ─────────────────────────────────────────────────────────────────────────────────────────────────
    await step('W writers', async () => {
      const answers = {
        open_account: (args) => F.accountOpened(args),
        record_account_line: (args) => F.lineSaved(args),
        price_account_line: () => clone(F.PRICED),
        void_account_line: () => clone(F.LINE_VOIDED),
        record_account_transfer: (args) => F.transferSaved(args),
        void_account_transfer: () => clone(F.TRANSFER_VOIDED),
        record_fx_payment: (args) => F.fxPaid(args),
        record_fx_opening: (args) => F.fxOpened(args),
        void_fx_entry: () => clone(F.FX_VOIDED),
        record_opening_balance: (args) => F.cashOpened(args),
      };
      env.fresh({ session: SESSION('owner'), rpc: answers });
      const sent = {
        open_account: R.openAccountArgs('c1', F.IDS.samir, 'hatching_eggs', 'USD'),
        record_account_line: R.lineArgs('c2', { id: 'l', receiptId: null, receiptLineId: null }, { party: F.IDS.ali, section: 'chicks', direction: 1, onDate: F.TODAY, qty: 1_000_000n, qtyUnit: 'chick', price: null, amount: null, currency: 'IQD', rate: null, item: null, store: false, warehouse: null, halls: null, note: null }),
        price_account_line: R.priceArgs('c3', F.IDS.lines.l2, 1, 720_000_000n, null),
        void_account_line: R.voidLineArgs('c4', F.IDS.lines.l1, 'سبب'),
        record_account_transfer: R.transferArgs('c5', { id: 't', fromParty: F.IDS.ali, fromSection: 'table_eggs', toParty: F.IDS.samir, toSection: 'chicks', amount: 10_000_000n, currency: 'IQD', onDate: F.TODAY, note: null }),
        void_account_transfer: R.voidTransferArgs('c6', F.IDS.transfers.t1, 'سبب'),
        record_fx_payment: R.fxPaymentArgs('c7', { id: 'x', party: F.IDS.samir, section: 'hatching_eggs', direction: -1, amount: 25_000n, onDate: F.TODAY, rate: 146_000n }),
        record_fx_opening: R.fxOpeningArgs('c8', { id: 'o', party: F.IDS.samir, section: 'hatching_eggs', amount: 100_000n, onDate: F.TODAY }),
        void_fx_entry: R.voidFxArgs('c9', F.IDS.fx.payment, 'سبب'),
        record_opening_balance: R.cashOpeningArgs('c10', { id: 'b', party: F.IDS.ali, bookId: F.IDS.books.table_eggs, amount: 5_000_000n, onDate: F.TODAY }),
      };
      t.same([...R.WRITERS].sort(), Object.keys(sent).sort(), 'W0 الكتّاب العشرة: التسعة الجديدة والرصيد السابق بالدينار');
      const results = [];
      for (const fn of R.WRITERS) results.push([fn, await R.sendWrite(fn, sent[fn])]);
      t.same(
        R.WRITERS.map((fn) => [fn, env.calls(fn)]),
        R.WRITERS.map((fn) => [fn, [sent[fn]]]),
        'W1 sendWrite ينادي كلّ دالّة باسمها مرّة بالوسائط كما بُنيت حرفاً (المرجع فيها)',
      );
      t.same(
        results.map(([fn, written]) => [fn, written.status, written.docNo, written.balance]),
        [
          ['open_account', 'opened', null, null],
          ['record_account_line', 'saved', null, 154_000_000n],
          ['price_account_line', 'saved', null, 142_400_000n],
          ['void_account_line', 'void', null, 10_000_000n],
          ['record_account_transfer', 'saved', 'OF-2026-0004', null],
          ['void_account_transfer', 'void', 'OF-2026-0003', null],
          ['record_fx_payment', 'saved', 'UR-2026-0002', 205_000n],
          ['record_fx_opening', 'saved', null, 100_000n],
          ['void_fx_entry', 'void', 'UR-2026-0001', 280_000n],
          ['record_opening_balance', 'posted', null, null],
        ],
        'W2 parseWritten: الحالة ورقم المستند (النقل والقيد) والرصيد بعدها بعملة الحساب',
      );
      t.throws(() => R.parseWritten('record_fx_payment', { status: 'saved', balance: 205 }), 'W2 رصيد رقماً لا نصّاً يرمي', /statement_shape:balance/u);
      t.throws(() => R.parseWritten('record_account_line', []), 'W2 جواب مصفوفة يرمي', /statement_shape:record_account_line/u);
      env.fresh({ session: SESSION('owner'), rpc: { record_account_line: () => Promise.reject(new E.RejectedError('halls_sum', 'مجموع القاعات لا يساوي العدد.')) } });
      let caught = null;
      try {
        await R.sendWrite('record_account_line', sent.record_account_line);
      } catch (error) {
        caught = error;
      }
      t.same([caught instanceof E.RejectedError, caught?.code, caught?.hint], [true, 'halls_sum', 'مجموع القاعات لا يساوي العدد.'], 'W3 الرفض يصل كما هو بتلميح الخادم');
    });

    // ── Q: الطلب المعلَّق ─────────────────────────────────────────────────────────────────────────────────────────
    await step('Q pending', async () => {
      const key = Q.pendingKey('u-1', 'org-1', 'line:x');
      t.eq(key, 'accounts.sections.pending:u-1:org-1:line:x', 'Q0 المفتاح بالمستخدم والمنشأة والخانة');
      const pendingWrite = { v: 1, fn: 'record_account_line', args: { p_client_ref: 'ref-q', p_id: 'id-q' }, summary: 'سطر' };
      Q.storePending(key, pendingWrite);
      t.same([Q.readPending(key), JSON.parse(local.get(key))], [pendingWrite, pendingWrite], 'Q1 يُحفظ في localStorage ويُقرأ كما كُتب');
      for (const [label, value] of [
        ['نصّ تالف', '{'],
        ['دالّة ليست من الكتّاب', JSON.stringify({ ...pendingWrite, fn: 'delete_everything' })],
        ['بلا مرجع', JSON.stringify({ ...pendingWrite, args: { p_id: 'x' } })],
        ['بلا جملة', JSON.stringify({ ...pendingWrite, summary: '' })],
        ['نسخة أخرى', JSON.stringify({ ...pendingWrite, v: 2 })],
      ]) {
        local.set(key, value);
        t.eq(Q.readPending(key), null, `Q2 ${label}: لا يُستعاد`);
      }
      t.eq(Q.readPending(''), null, 'Q2 بلا جلسة: لا طلب');
      const run = async (handler, wasFrozen) => {
        env.fresh({ session: SESSION('owner'), rpc: { record_account_line: handler } });
        local.clear();
        const outcome = await Q.runWrite(key, pendingWrite, wasFrozen);
        const seen = local.has(key);
        return [outcome.kind, outcome.kind === 'failed' ? outcome.keep : null, seen, env.calls('record_account_line').length];
      };
      let storedWhileSending = null;
      env.fresh({
        session: SESSION('owner'),
        rpc: {
          record_account_line: () => {
            storedWhileSending = Q.readPending(key);
            return F.lineSaved({ p_id: 'id-q', p_on_date: F.TODAY, p_direction: 1, p_qty: '1', p_qty_unit: 'chick', p_price: null });
          },
        },
      });
      const done = await Q.runWrite(key, pendingWrite, false);
      t.same([storedWhileSending, done.kind, done.result.status, local.has(key)], [pendingWrite, 'done', 'saved', false], 'Q3 الطلب محفوظ قبل أن يخرج (يقرؤه النداء نفسه)، ويُمحى بعد «حُفظ»');
      t.same(await run(() => Promise.reject(new E.RejectedError('halls_sum', 'x')), false), ['failed', 'fresh', false, 1], 'Q4 الرفض الأكيد: يُمحى ومرجع جديد');
      t.same(await run(() => Promise.reject(new E.RejectedError('ref_reused', null)), true), ['recorded', null, false, 1], 'Q4 ref_reused: «سُجّل من محاولة سابقة» ويُمحى');
      t.same(await run(() => Promise.reject(new E.NetworkError()), false), ['failed', 'same', false, 1], 'Q5 لم يخرج (بلا شبكة): يُمحى والمحاولة كما هي بمرجعها');
      t.same(await run(() => Promise.reject(new E.NetworkError()), true), ['failed', 'frozen', true, 1], 'Q5 ومجمَّد قبلها: يبقى مجمَّداً (نتيجة الأولى ما زالت مجهولة)');
      t.same(await run(() => Promise.reject(new E.UnknownOutcomeError()), false), ['failed', 'frozen', true, 1], 'Q6 نتيجة مجهولة: يبقى محفوظاً ومجمَّداً');
      t.same(await run(() => Promise.reject(new Error('boom')), false), ['failed', 'frozen', true, 1], 'Q6 خطأ غير متوقّع: مجمَّد كذلك (ربّما ثبت)');
      // بلا localStorage: الذاكرة وحدها.
      Object.defineProperty(globalThis, 'localStorage', {
        configurable: true,
        get() {
          throw new Error('SecurityError');
        },
      });
      Q.storePending(key, pendingWrite);
      t.same(Q.readPending(key), pendingWrite, 'Q7 بلا localStorage: الذاكرة تحفظه في هذا التبويب');
      Q.storePending(key, null);
      t.eq(Q.readPending(key), null, 'Q7 ويُمحى منها');
      Object.defineProperty(globalThis, 'localStorage', { value: storage, configurable: true, writable: true });
    });

    // ── C: نافذة «سطر جديد» (checkLine) ─────────────────────────────────────────────────────────────────────────────
    await step('C checkLine', async () => {
      const options = Object.fromEntries(Object.entries(F.FORM).map(([section, answer]) => [section, R.parseFormOptions(clone(answer))]));
      const blank = (section) => D.blankLine(section);
      t.same([blank('chicks').direction, blank('table_eggs').direction, blank('feed').direction, blank('medicine').direction, blank('feed').store, blank('medicine').mode, blank('chicks').day], [1, 1, -1, -1, true, 'store', null], 'C0 الافتراض: «لنا» لما لا يكون إلّا بيعاً، و«له» للعلف والأدوية مع «يدخل المخزن»، واليوم يتبع يوم الخادم (null: الورقة كما قُرئت قبل الحفظ، copiedForm)');
      const check = (section, currency, form, opts = options[section]) => D.checkLine(section, currency, F.IDS.ali, { ...blank(section), ...form }, opts, F.TODAY);
      t.eq(check('chicks', 'IQD', { qty: '1', price: '1' }).line?.onDate, F.TODAY, 'C0 والتاريخ الفارغ يُرسل يوم الخادم');
      const eggs = check('table_eggs', 'IQD', { halls: { [F.IDS.flocks[0]]: { cartons: '6', trays: '' }, [F.IDS.flocks[1]]: { cartons: '4', trays: '0' } }, price: '72,000' });
      t.same(
        [eggs.errors, eggs.pending, eggs.amount, eggs.line],
        [
          {},
          false,
          72_000_000n,
          { party: F.IDS.ali, section: 'table_eggs', direction: 1, onDate: F.TODAY, qty: 3_600_000n, qtyUnit: 'egg', price: 720_000_000n, amount: null, currency: 'IQD', rate: null, item: null, store: false, warehouse: null, halls: [{ flock: F.IDS.flocks[0], eggs: 2160 }, { flock: F.IDS.flocks[1], eggs: 1440 }], note: null },
        ],
        'C1 بيض المائدة بقاعتين: البيض من كراتين كلّ قاعة، والعدد مجموعها، والمبلغ = المرآة (720,000)',
      );
      t.eq(eggs.amount, contractAmount('3600', '72000', 360n, 'IQD'), 'C1 والمبلغ = مبلغ العقد محسوباً هنا');
      t.same(check('table_eggs', 'IQD', { price: '72000' }).errors, { halls: 'اختر القاعة التي خرج منها البيض، وكراتين كلّ قاعة.' }, 'C2 وجبة بيّاض قائمة: القاعات مطلوبة بجملة العقد');
      t.same(check('table_eggs', 'IQD', { halls: { [F.IDS.flocks[0]]: { cartons: '1.5', trays: '' } }, price: '72000' }).errors, { halls: 'اكتب كراتين كلّ قاعة وطبقاتها أعداداً صحيحة.' }, 'C2 كراتين بكسر');
      const noFlocks = { ...options.table_eggs, flocks: [], hallsRequired: false };
      const bare = check('table_eggs', 'IQD', { cartons: '2', trays: '3', price: '1000' }, noFlocks);
      t.same([bare.line?.qty, bare.line?.halls, bare.amount], [810_000n, null, contractAmount('810', '1000', 360n, 'IQD')], 'C3 بلا وجبة: كراتين وطبقات بلا قاعات (2 × 360 + 3 × 30 = 810 بيضة)');
      const chicks = check('chicks', 'IQD', { qty: '1,000' });
      t.same([chicks.errors, chicks.pending, chicks.amount, chicks.line?.price, chicks.line?.qty, chicks.line?.qtyUnit], [{}, true, null, null, 1_000_000n, 'chick'], 'C4 أفراخ بلا سعر في «لنا»: باقٍ يُسعَّر لاحقاً، بلا مبلغ');
      t.same(check('feed', 'IQD', { item: F.IDS.items.corn, qty: '100', store: false }).errors, { price: 'اكتب السعر: ما يُشترى لا يبقى بلا سعر.' }, 'C5 «له» بلا سعر يُرفض');
      const bags = check('feed', 'IQD', { item: F.IDS.items.corn, unit: 'bag', qty: '20', price: '125000' });
      t.same(
        [bags.errors, bags.amount, bags.line],
        [{}, 250_000_000n, { party: F.IDS.ali, section: 'feed', direction: -1, onDate: F.TODAY, qty: 20_000n, qtyUnit: 'bag', price: 1_250_000_000n, amount: null, currency: 'IQD', rate: null, item: F.IDS.items.corn, store: true, warehouse: F.IDS.warehouses.mill, halls: null, note: null }],
        'C6 علف بالأكياس يدخل المخزن: المخزن الوحيد تلقائيّاً، والمبلغ 2,500,000',
      );
      t.same(check('feed', 'IQD', { item: F.IDS.items.premix, qty: '20', price: '1000' }).errors, { item: '«بريمكس» تُستلم بوحدة غير الكيلو؛ سجّل شراءها من ملفّ المادّة، أو أطفئ «يدخل المخزن».' }, 'C7 مادّة بوحدة غير الكيلو لا تدخل المخزن من هنا');
      t.same(check('feed', 'IQD', { item: F.IDS.items.premix, qty: '20', price: '1000', store: false }).errors, {}, 'C7 وبلا «يدخل المخزن» تُقبل');
      t.same(check('feed', 'IQD', { item: F.IDS.items.corn, unit: 'bag', qty: '2', price: '1.25' }).errors, { price: 'سعر الكيس يُقسم على 50 كيلو للمخزن بمرتبتين؛ اكتبه بحيث يُقسم، أو بالكيلو.' }, 'C8 سعر كيس لا يُقسم بمرتبتين (bag_price_split)');
      t.same(check('feed', 'IQD', { item: F.IDS.items.corn, qty: '10' }).errors, { price: 'اكتب السعر: ما يُشترى لا يبقى بلا سعر.' }, 'C8 بلا سعر في «له»');
      t.same(check('feed', 'IQD', { qty: '10', price: '100' }).errors, { item: 'اختر المادّة.' }, 'C8 العلف بمادّته');
      const medUsd = (form) => check('medicine', 'USD', { item: F.IDS.items.vaccine, qty: '500', price: '0.12', ...form });
      t.same(medUsd({}).errors, { rate: 'سعر الصرف مطلوب لما يدخل المخزن بالدولار.', warehouse: 'اختر المخزن.' }, 'C9 دواء بالدولار يدخل المخزن: سعر الصرف مطلوب، ومخزنان بلا اختيار');
      const med = medUsd({ rate: '1460', warehouse: F.IDS.warehouses.field });
      t.same([med.errors, med.amount, med.line?.qty, med.line?.qtyUnit, med.line?.price, med.line?.rate, med.line?.warehouse, med.line?.store], [{}, 6_000n, 500_000n, 'base', 1_200n, 146_000n, F.IDS.warehouses.field, true], 'C9 وبهما: 500 × 0.12 = 60.00 دولار');
      const amountLine = check('medicine', 'IQD', { mode: 'amount', amount: '250,000' });
      t.same([amountLine.errors, amountLine.line?.amount, amountLine.line?.qty, amountLine.line?.qtyUnit, amountLine.line?.price, amountLine.line?.store], [{}, 25_000_000n, null, null, null, false], 'C10 دواء بمبلغ: المبلغ وحده بلا كمية ولا سعر');
      t.same(check('medicine', 'USD', { mode: 'amount', amount: '1.005' }).errors, { amount: 'اكتب مبلغاً أكبر من صفر بالدولار، حتى مرتبتين.' }, 'C10 مبلغ دولار بثلاث مراتب');
      t.same(check('chicks', 'IQD', { qty: '10', price: '750', day: '01/11/2026' }).errors, { day: 'لا يُقبل تاريخ أقدم من 7 أيام؛ أقدم تاريخ 29/11/2026.' }, 'C11 التاريخ أقدم من 7 أيام من يوم الخادم');
      t.same(check('chicks', 'IQD', { qty: '10', price: '750.125' }).errors, { price: 'اكتب السعر أكبر من صفر بالدينار، حتى مرتبتين.' }, 'C11 سعر الدينار بثلاث مراتب');
      t.same(check('table_eggs', 'IQD', { cartons: '0', trays: '1', price: '0.01' }, noFlocks).errors, { price: 'المبلغ صفر بعد التقريب؛ راجع العدد والسعر.' }, 'C12 مبلغ صفر بعد التقريب يُرفض قبل الإرسال (total_zero)');
      t.same(check('chicks', 'IQD', { qty: '1.5', price: '1' }).errors, { qty: 'اكتب عدد الأفراخ عدداً صحيحاً أكبر من صفر.' }, 'C12 الأفراخ عدداً صحيحاً');
      const waiting = D.checkLine('feed', 'IQD', F.IDS.ali, { ...blank('feed'), item: F.IDS.items.corn, qty: '1', price: '1' }, null, F.TODAY);
      t.same([waiting.line, 'warehouse' in waiting.errors], [null, false], 'C13 قبل قراءة الخيارات: لا سطر يُرسل، ولا «اختر المخزن» قبل أن تُعرف المخازن');
      const sheet = R.parseAccountSheet(clone(F.SHEET_IQD));
      t.same(
        [D.lineSummary(sheet, eggs.line, eggs, null), D.lineSummary({ ...sheet, section: { code: 'chicks' } }, chicks.line, chicks, null)],
        ['لنا «علي حسين» في «بيض المائدة» يوم 06/12/2026: 10 كراتين × 72,000 دينار للكارتون = 720,000 دينار.', 'لنا «علي حسين» في «حسابات الأفراخ» يوم 06/12/2026: 1,000 فرخ — باقٍ يُسعَّر لاحقاً.'],
        'C14 جملة السطر (المعاينة والطلب المحفوظ)',
      );
    });

    // ── N: ملاحظة الصفّ والعدد/السعر و«الباقي» ─────────────────────────────────────────────────────────────────────────
    await step('N notes', async () => {
      const iqd = R.parseAccountSheet(clone(F.SHEET_IQD));
      const usd = R.parseAccountSheet(clone(F.SHEET_USD));
      const feed = R.parseAccountSheet(clone(F.SHEET_FEED));
      t.same(
        iqd.rows.map((row) => TX.rowNote(row, 'IQD')),
        [
          'الرصيد عند بداية التعامل',
          'من «قاعة 1» 6 كراتين، «قاعة 2» 4 كراتين، سُعِّر يوم 01/12/2026، تسليم السيارة الأولى',
          'RC-2026-0012 — قبض في «الصندوق الرئيسي»',
          'من «قاعة 2» كارتونان (أُلغي: خطأ في العدد)',
          'من «قاعة 1» 5 كراتين، باقٍ — يُسعَّر لاحقاً',
          'إلغاء: من «قاعة 2» كارتونان — السبب: خطأ في العدد',
          'نقل إلى «سمير» في «حسابات الأفراخ» (OF-2026-0003)، تسوية بين الحسابين',
        ],
        'N1 الملاحظة تُبنى من بيانات الصفّ: القاعات بكراتين كلّ واحدة، و«سُعِّر يوم …»، والسند وصندوقه، والملغى وإلغاؤه بسببه، والباقي، والنقل، ثمّ ملاحظة المستخدم',
      );
      t.same(usd.rows.map((row) => TX.rowNote(row, 'USD')), ['الرصيد عند بداية التعامل، بلا سعر صرف', 'من «قاعة 3» 20 كارتوناً، سعر الصرف 1,460، بالدينار 2,628,000', 'UR-2026-0001 — قبض في «صندوق الدولار»، بلا سعر صرف'], 'N1 الدولار: سعر الصرف و«بالدينار»، أو «بلا سعر صرف»');
      t.same(feed.rows.map((row) => TX.rowNote(row, 'IQD')), ['ذرة صفراء، دخل مخزن «مخزن المواد» بالاستلام GR-2026-0007، وصل رقم 55', 'PY-2026-0004 — دفع من «الصندوق الرئيسي»', 'كسبة صويا'], 'N1 المادّة و«دخل مخزن …» برقم الاستلام');
      t.same(
        [...iqd.rows.filter((row) => row.line).map((row) => TX.qtyPriceText(row.line, 'IQD')), TX.qtyPriceText(usd.rows[1].line, 'USD'), ...feed.rows.filter((row) => row.line).map((row) => TX.qtyPriceText(row.line, 'IQD'))],
        ['10 كراتين × 72,000 دينار للكارتون', 'كارتونان × 72,000 دينار للكارتون', '5 كراتين — بلا سعر', 'كارتونان × 72,000 دينار للكارتون', '20 كارتوناً × 0.25 دولار للبيضة', '20 كيساً × 125,000 دينار للكيس', '1,000 كغم × 300 دينار للكيلو'],
        'N2 العدد/السعر: البيض كارتوناً، والأكياس والكيلو بوحداتها، والسعر بوحدته وعملته، والباقي «بلا سعر»',
      );
      t.same([TX.pendingText(iqd.summary), TX.pendingText(usd.summary), TX.pendingText({ pending: 3, pendingQty: { egg: 30, chick: 2000, kg: 1_500n, bag: 2 } })], ['سطر واحد: 5 كراتين', 'لا شيء', '3 أسطر: طبقة واحدة، 2,000 فرخ، 1.5 كغم، كيسان'], 'N3 «الباقي بلا سعر» بعدد سطوره وكمياته');
      t.same([TX.sideText(82_000_000n, 'IQD'), TX.sideText(-180_000_000n, 'IQD'), TX.sideText(230_000n, 'USD'), TX.sideText(0n, 'USD'), TX.eggsPhrase(-30), TX.eggsPhrase(5430), TX.eggsPhrase(29)], ['لنا 820,000 دينار', 'له 1,800,000 دينار', 'لنا 2,300.00 دولار', 'صفر', 'سالب طبقة واحدة', '15 كارتوناً وطبقة واحدة', '29 بيضة'], 'N4 الرصيد بكلمته والبيض جملةً');
    });

    // ── V: خطّة «ألغِ» ─────────────────────────────────────────────────────────────────────────────────────────────
    await step('V void plans', async () => {
      const iqd = R.parseAccountSheet(clone(F.SHEET_IQD));
      const usd = R.parseAccountSheet(clone(F.SHEET_USD));
      const feed = R.parseAccountSheet(clone(F.SHEET_FEED));
      const plans = (sheet) => sheet.rows.map((row) => DS.voidPlan(sheet, row));
      const shape = (plan) => (plan ? [plan.slot, plan.title, plan.consequence] : null);
      t.same(
        plans(iqd).map(shape),
        [
          [F.IDS.entries.opening, 'إلغاء الرصيد عند البداية 20/11/2026', 'تُكتب حركة تلغي السابقة بمبلغ 500,000 بتاريخ اليوم في «حقول البيض» ويُعاد تسديد ما انفكّ من الأقدم، ويبقى الأصل بيومه.'],
          [`acs-line:${F.IDS.lines.l1}`, 'إلغاء سطر 29/11/2026', 'يُكتب قيد عكسيّ بـ720,000 دينار بتاريخ اليوم في «بيض المائدة»، ويبقى السطر مشطوباً بيومه. وينقص تسويق «قاعة 1» 6 كراتين، «قاعة 2» 4 كراتين يوم 29/11/2026.'],
          [F.IDS.entries.payment, 'إلغاء قبض RC-2026-0012', 'تُكتب حركة تلغي السابقة بمبلغ 300,000 بتاريخ اليوم في «حقول البيض» ويُعاد تسديد ما انفكّ من الأقدم، ويبقى الأصل بيومه. ويخرج 300,000 من «الصندوق الرئيسي» بتاريخ اليوم (قد يصير رصيده سالباً).'],
          null,
          [`acs-line:${F.IDS.lines.l2}`, 'إلغاء سطر 04/12/2026', 'يُلغى السطر الباقي ويبقى مشطوباً بيومه (لا قيد له بعد). وينقص تسويق «قاعة 1» 5 كراتين يوم 04/12/2026.'],
          null,
          [`acs-transfer:${F.IDS.transfers.t1}`, 'إلغاء النقل OF-2026-0003', 'يُلغى النقل OF-2026-0003 من الحسابين معاً («سمير» في «حسابات الأفراخ» أيضاً) بقيدين عكسيّين بتاريخ اليوم.'],
        ],
        'V1 لكلّ صفّ حيّ خطّته تسمّي ما سيحدث (القيد العكسي، والتسويق الذي ينقص، والصندوق)، والملغى وإلغاؤه بلا «ألغِ»',
      );
      t.same(
        plans(feed).map(shape),
        [
          [`acs-line:${F.IDS.lines.l6}`, 'إلغاء سطر 02/12/2026', 'يُكتب قيد عكسيّ بـ2,500,000 دينار بتاريخ اليوم في «مواد العلف»، ويبقى السطر مشطوباً بيومه. ويُلغى الاستلام GR-2026-0007 فيخرج ما دخل منه مخزن «مخزن المواد».'],
          [F.IDS.feedEntries.payout, 'إلغاء دفع PY-2026-0004', 'تُكتب حركة تلغي السابقة بمبلغ 1,000,000 بتاريخ اليوم في «معمل العلف» ويُعاد تسديد ما انفكّ من الأقدم، ويبقى الأصل بيومه. ويعود 1,000,000 إلى «الصندوق الرئيسي» بتاريخ اليوم.'],
          null,
        ],
        'V1 سطر المخزن يسمّي الاستلام ومخزنه، والسطر الممنوع (فترة مقفلة) بلا خطّة',
      );
      t.same(
        plans(usd).map(shape),
        [
          [`acs-fx:${F.IDS.fx.opening}`, 'إلغاء الرصيد عند البداية 25/11/2026', 'يُكتب قيد عكسيّ بـ1,000.00 دولار بتاريخ اليوم في «بيض التفقيس»، ويبقى الأصل بيومه.'],
          [`acs-line:${F.IDS.lines.l4}`, 'إلغاء سطر 01/12/2026', 'يُكتب قيد عكسيّ بـ1,800.00 دولار بتاريخ اليوم في «بيض التفقيس»، ويبقى السطر مشطوباً بيومه. وينقص تسويق «قاعة 3» 20 كارتوناً يوم 01/12/2026.'],
          [`acs-fx:${F.IDS.fx.payment}`, 'إلغاء قبض UR-2026-0001', 'يُكتب قيد عكسيّ بـ500.00 دولار بتاريخ اليوم في «بيض التفقيس»، ويبقى الأصل بيومه. ويخرج 500.00 دولار من «صندوق الدولار» بتاريخ اليوم.'],
        ],
        'V1 الدولار: الرصيد السابق والقبض بـvoid_fx_entry ويخرج من «صندوق الدولار»',
      );
      env.fresh({
        session: SESSION('owner'),
        rpc: {
          void_account_line: () => clone(F.LINE_VOIDED),
          void_account_transfer: () => clone(F.TRANSFER_VOIDED),
          void_fx_entry: () => clone(F.FX_VOIDED),
          void_party_payment: () => ({ id: F.uid(0x801), kind: 'payment', doc_no: null, on_date: F.TODAY }),
          void_party_entry: () => ({ id: F.uid(0x802), kind: 'opening', doc_no: null, on_date: F.TODAY }),
        },
      });
      await plans(iqd)[1].run('v-1', 'سبب أ');
      await plans(iqd)[6].run('v-2', 'سبب ب');
      await plans(usd)[2].run('v-3', 'سبب ج');
      await plans(iqd)[2].run('v-4', 'سبب د');
      await plans(iqd)[0].run('v-5', 'سبب هـ');
      t.same(
        [env.calls('void_account_line'), env.calls('void_account_transfer'), env.calls('void_fx_entry'), env.calls('void_party_payment'), env.calls('void_party_entry')],
        [
          [{ p_client_ref: 'v-1', p_line: F.IDS.lines.l1, p_reason: 'سبب أ' }],
          [{ p_client_ref: 'v-2', p_id: F.IDS.transfers.t1, p_reason: 'سبب ب' }],
          [{ p_client_ref: 'v-3', p_entry: F.IDS.fx.payment, p_reason: 'سبب ج' }],
          [{ p_id: F.IDS.entries.payment, p_reason: 'سبب د', p_client_ref: 'v-4' }],
          [{ p_id: F.IDS.entries.opening, p_reason: 'سبب هـ', p_client_ref: 'v-5' }],
        ],
        'V2 كلّ خطّة بدالّتها ووسائطها: السطر void_account_line، والنقل void_account_transfer من الحسابين، والدولار void_fx_entry، والدينار بدوالّ كشف الجهة',
      );
    });

    // ── B: حدود الحزمة ─────────────────────────────────────────────────────────────────────────────────────────────
    await step('B module boundary', async () => {
      const index = readFileSync(path.join(ROOT, 'src', 'lib', 'repo', 'index.ts'), 'utf8');
      t.ok(!/register/u.test(index), 'B1 index repo لا يصدّر register (حزمة الحسابات خارج التثبيت المسبق: تستورده صفحاته مباشرةً)');
      const farm = ['RoundPage.tsx', 'FlockPage.tsx'].map((file) => readFileSync(path.join(ROOT, 'src', 'pages', 'farm', file), 'utf8'));
      t.ok(farm.every((source) => !/accounts\/sections|repo\/register|domain\/accountLines/u.test(source)), 'B2 صفحتا الجولة والقاعة لا تستوردان شيئاً من الأقسام (الجولة في حزمة محفوظة)');
    });
  } finally {
    if (savedLocal) Object.defineProperty(globalThis, 'localStorage', savedLocal);
    else delete globalThis.localStorage;
    restoreDom();
  }
}
