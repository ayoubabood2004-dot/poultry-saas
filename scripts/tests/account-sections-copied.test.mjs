// «يُقرأ قبل الحفظ» في نوافذ «الحسابات» بأقسامها (0044 فوق المرحلة ٣؛ قرار المالك 2026-12-09، الخيار أ): ورقة الحساب (account_sheet) وقائمة القسم
// (section_accounts) قارئان محفوظان على الجهاز، ويوم كلّ نافذة كتابة منهما (sheet.today وsection_accounts.today). فصفحةٌ من نسخة الجهاز تُقرأ من
// الخادم قبل أوّل حفظ: «سطر جديد» و«رصيد سابق» و«قبض بالدولار» و«نقل» بتاريخها المكتوب أو الافتراضيّ، و«سعّر» بيوم القيد الذي يكتبه الخادم
// (price_on: يوم السطر ضمن الأيّام السبعة، وإلّا اليوم)، و«حساب جديد» برصيده السابق. حالات copied-forms-kit (scenarios) لكلّ نافذة: أ نسخة والخادم بعدها،
// ب التاريخ المكتوب يبقى، ج تعذّر القراءة، د بلا نسخة، هـ نسخة اليوم نفسه، و اليوم الحقيقيّ بعد يوم النسخة، ز يومٌ بعد يوم الخادم، ح يومٌ قبل أقدم يوم
// عند الخادم (حيث للنافذة حدّ أدنى). ومعها: «حساب جديد» لا يفتح الحساب في الضغطة التي وقفت. الصفحات الحقيقية وlib/repo الحقيقي على خادم مزيّف
// بعيّنات القاعدة الحقيقية (account-sections-0044.json).
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { ROOT } from './kept-kit.mjs';
import { all, byAction, click, D, descendants, environment, fieldError, first, fmt, noteText, openFromCopy, D1, REREAD, scenarios, shift, submit, typeIn, waitFor, weekBefore } from './copied-forms-kit.mjs';

const FIX = JSON.parse(readFileSync(path.join(ROOT, 'scripts', 'tests', 'fixtures', 'account-sections-0044.json'), 'utf8'));
const clone = (value) => JSON.parse(JSON.stringify(value));

/** نموذج نافذة الكتابة بزرّ حفظها (WriteDialog: الزرّ form=معرّف النموذج)، أو نموذج «سطر جديد» (…-form). */
const formOf = (action) => {
  const id = first(action)?.getAttribute('form') ?? null;
  return id ? (all().find((node) => node.localName === 'form' && node.getAttribute('id') === id) ?? null) : null;
};
const inForm = (form, suffix) => (form ? (descendants(form).find((node) => node.localName === 'input' && (node.getAttribute('id') ?? '').endsWith(suffix)) ?? null) : null);

/** يوم قيد التسعير كما يكتبه الخادم (private.account_price_on بلا فترة مقفلة). */
const priceOn = (onDate, today) => (onDate >= shift(today, -7) && onDate <= today ? onDate : today);

/** الورقة بيوم الخادم، وسطور «الباقي» الحيّة بيوم قيدها منه. */
const sheetAt = (sheet, today) => {
  const next = { ...clone(sheet), today };
  for (const row of next.rows) if (row.line && row.line.can_price) row.line.price_on = priceOn(row.line.on_date, today);
  return next;
};

/** الخادم: الورقة والخيارات وقائمة القسم والكتّاب من عيّنات 0044 (اليوم من env.today). */
function serve(env, sheet) {
  const { server } = env;
  server.rpc.account_sheet = () => sheetAt(sheet, env.today);
  server.rpc.account_form_options = (b) => ({ ...clone(FIX.account_form_options_all[b.p_section]), on: b.p_on });
  server.rpc.section_accounts = (b) => ({ ...clone(FIX.section_accounts_all[b.p_section]), today: env.today });
  server.rpc.record_account_line = () => clone(FIX.record_line);
  server.rpc.record_opening_balance = (b) => ({ id: b.p_id, kind: 'opening', doc_no: null, on_date: b.p_on_date });
  server.rpc.record_fx_payment = () => clone(FIX.fx_payment);
  server.rpc.record_account_transfer = () => clone(FIX.transfer);
  server.rpc.price_account_line = () => clone(FIX.price_line);
  server.rpc.open_account = (b) => ({ status: 'opened', account: { party_id: b.p_party, book_id: FIX.section_accounts_all[b.p_section].section.book_id, section: b.p_section, currency: b.p_currency } });
  server.tables.parties = [{ id: '00000000-0000-4000-8044-0000000c0001', name: 'مزرعة الوادي', phone: null, is_customer: true, is_supplier: true, archived_at: null, version: 1 }];
}

const CHICKS = FIX.account_sheet_chicks;
const USD = FIX.account_sheet_usd;
const sheetPath = (sheet) => `/accounts/sections/${sheet.section.code}/${sheet.party.id}`;
const SHEET_ROUTE = '/accounts/sections/:section/:partyId';

/** حقول اليوم المشتركة لنوافذ الورقة: الخانة بلاحقة -day في نموذج الزرّ. */
const dayOf = (action) => ({
  day: () => inForm(formOf(action), '-day')?.value ?? null,
  dayError: () => fieldError(inForm(formOf(action), '-day')),
  typeDay: (value) => typeIn(inForm(formOf(action), '-day'), value),
  sentDay: (body) => body?.p_on_date ?? null,
});

// ── «سطر جديد» في ورقة «أحمد الفرّاخ» (الأفراخ): العدد والسعر، وتاريخ السطر (الأيّام السبعة) ──
function line(env) {
  serve(env, CHICKS);
  const save = 'acs-line-save';
  return {
    name: 'سطر جديد',
    path: sheetPath(CHICKS),
    pattern: SHEET_ROUTE,
    element: (m) => m.h(m.SheetPage),
    ready: () => byAction('acs-new-line').length > 0,
    source: 'account_sheet',
    write: 'record_account_line',
    lower: true,
    async fill() {
      await click(first('acs-new-line'));
      await waitFor(async () => Boolean(inForm(formOf(save), '-qty')));
      await typeIn(inForm(formOf(save), '-qty'), '1,000');
      await typeIn(inForm(formOf(save), '-price'), '750');
    },
    typed: () => inForm(formOf(save), '-qty')?.value ?? null,
    ...dayOf(save),
    press: () => submit(formOf(save)),
  };
}

// ── «رصيد سابق» في الورقة نفسها (لا رصيد سابق لها): بلا حدّ الأيّام السبعة، ولا بعد اليوم ──
function opening(env) {
  serve(env, CHICKS);
  const save = 'acs-opening-save';
  return {
    name: 'رصيد سابق',
    path: sheetPath(CHICKS),
    pattern: SHEET_ROUTE,
    element: (m) => m.h(m.SheetPage),
    ready: () => byAction('acs-opening').length > 0,
    source: 'account_sheet',
    write: 'record_opening_balance',
    lower: false,
    async fill() {
      await click(first('acs-opening'));
      await waitFor(async () => Boolean(inForm(formOf(save), '-amount')));
      await typeIn(inForm(formOf(save), '-amount'), '250,000');
    },
    typed: () => inForm(formOf(save), '-amount')?.value ?? null,
    ...dayOf(save),
    press: () => submit(formOf(save)),
  };
}

// ── «قبض بالدولار» في ورقة «شركة التفقيس» (بيض التفقيس، دولار) ──
function fxReceive(env) {
  serve(env, USD);
  const save = 'acs-fx-receive';
  return {
    name: 'قبض بالدولار',
    path: sheetPath(USD),
    pattern: SHEET_ROUTE,
    element: (m) => m.h(m.SheetPage),
    ready: () => byAction('acs-receive').length > 0,
    source: 'account_sheet',
    write: 'record_fx_payment',
    lower: true,
    async fill() {
      await click(first('acs-receive'));
      await waitFor(async () => Boolean(inForm(formOf(save), '-amount')));
      await typeIn(inForm(formOf(save), '-amount'), '200');
    },
    typed: () => inForm(formOf(save), '-amount')?.value ?? null,
    ...dayOf(save),
    press: () => submit(formOf(save)),
  };
}

// ── «نقل» من ورقة «أحمد الفرّاخ» إلى حسابه في قسم آخر ──
function transfer(env) {
  serve(env, CHICKS);
  const save = 'acs-transfer-save';
  return {
    name: 'نقل',
    path: sheetPath(CHICKS),
    pattern: SHEET_ROUTE,
    element: (m) => m.h(m.SheetPage),
    ready: () => byAction('acs-transfer').length > 0,
    source: 'account_sheet',
    write: 'record_account_transfer',
    lower: true,
    async fill() {
      await click(first('acs-transfer'));
      await waitFor(async () => Boolean(inForm(formOf(save), '-amount')));
      await typeIn(inForm(formOf(save), '-amount'), '100,000');
    },
    typed: () => inForm(formOf(save), '-amount')?.value ?? null,
    ...dayOf(save),
    press: () => submit(formOf(save)),
  };
}

// ── «سعّر» الباقي في ورقة «مورّد الحنطة» (العلف): سطر يوم 01/12 يُكتب قيده بيومه في 08/12 (ضمن السبعة)، وباليوم في 09/12 ──
const FEED = (() => {
  const sheet = clone(FIX.sheets['feed:مورّد الحنطة']);
  const row = sheet.rows.find((one) => one.line?.can_price);
  row.on_date = weekBefore(D);
  row.line.on_date = weekBefore(D);
  return sheet;
})();
const PREVIEW_DAY = /(\d{2}\/\d{2}\/\d{4})/u;

function price(env) {
  serve(env, FEED);
  const save = 'acs-price-save';
  return {
    name: 'سعّر الباقي',
    path: sheetPath(FEED),
    pattern: SHEET_ROUTE,
    element: (m) => m.h(m.SheetPage),
    ready: () => byAction('acs-price').length > 0,
    source: 'account_sheet',
    write: 'price_account_line',
    async fill() {
      await click(first('acs-price'));
      await waitFor(async () => Boolean(inForm(formOf(save), '-price')));
      await typeIn(inForm(formOf(save), '-price'), '400');
    },
    typed: () => inForm(formOf(save), '-price')?.value ?? null,
    /** يوم القيد كما تقوله المعاينة («ويُكتب القيد بتاريخ …»). */
    day: () => PREVIEW_DAY.exec(first('acs-price-preview')?.textContent ?? '')?.[1] ?? null,
    press: () => submit(formOf(save)),
  };
}

// ── «حساب جديد» في قسم الأدوية برصيد سابق بالدينار (section_accounts.today): يُرسل open_account ثمّ الرصيد السابق بتاريخه ──
function newAccount(env) {
  serve(env, CHICKS);
  const save = 'acs-open-account';
  return {
    name: 'حساب جديد',
    path: '/accounts/sections/medicine',
    pattern: '/accounts/sections/:section',
    element: (m) => m.h(m.SectionPage),
    ready: () => byAction('acs-account').length > 0 && first('acs-new-account')?.getAttribute('disabled') === null,
    source: 'section_accounts',
    write: 'record_opening_balance',
    lower: false,
    async fill() {
      await click(first('acs-new-account'));
      await waitFor(async () => byAction('pick-party').length > 0);
      await click(first('pick-party'));
      await waitFor(async () => Boolean(inForm(formOf(save), '-opening')));
      await typeIn(inForm(formOf(save), '-opening'), '90,000');
    },
    typed: () => inForm(formOf(save), '-opening')?.value ?? null,
    ...dayOf(save),
    press: () => submit(formOf(save)),
  };
}

/** «حساب جديد»: الضغطة التي وقفت لا تفتح الحساب ولا ترسل رصيده، والتالية تفتحه ثمّ ترسل الرصيد بيوم الخادم. */
async function newAccountOpens(t, env) {
  const site = newAccount(env);
  const label = (what) => `${site.name} فتح: ${what}`;
  try {
    t.ok(await openFromCopy(t, env, site, D1, (code, what) => `${site.name} ${code}: ${what}`), label('الصفحة من نسخة الجهاز'));
    await site.fill(env);
    let from = env.mark();
    await site.press(env);
    t.same([env.sent('open_account', from).length, env.sent('record_opening_balance', from).length, noteText().includes(REREAD)], [0, 0, true], label(`الضغطة الأولى تقرأ وتقف: لا حساب يُفتح ولا رصيد (${env.names(from).join(' ')})`));
    from = env.mark();
    await site.press(env);
    t.same(
      [env.names(from).filter((name) => name === 'open_account' || name === 'record_opening_balance'), env.sent('record_opening_balance', from).map((body) => body.p_on_date)],
      [['open_account', 'record_opening_balance'], [D1]],
      label(`الضغطة التالية تفتح الحساب ثمّ ترسل الرصيد السابق بيوم الخادم ${fmt(D1)}`),
    );
  } catch (error) {
    t.ok(false, label(`رمى ${error?.stack ?? error}`));
  }
  await env.unmount();
}

const SITES = { line, opening, fxReceive, transfer, price, newAccount };
const OWN = { newAccountOpens };
// ACS_ONLY=line,price: نوافذ بعينها.
const ONLY = (process.env.ACS_ONLY ?? '').split(',').filter(Boolean);

export default async function (t) {
  const env = await environment(["export { default as SheetPage } from './src/pages/accounts/sections/SheetPage.tsx';", "export { default as SectionPage } from './src/pages/accounts/sections/SectionPage.tsx';"]);
  try {
    for (const [key, site] of Object.entries(SITES)) if (ONLY.length === 0 || ONLY.includes(key)) await scenarios(t, env, site(env));
    for (const [key, own] of Object.entries(OWN)) if (ONLY.length === 0 || ONLY.includes(key)) await own(t, env);
  } finally {
    await env.unmount();
    env.restore();
  }
}
