// «يُقرأ قبل الحفظ» (قرار المالك 2026-12-09، HANDOFF-ن §8 البند 1 الخيار أ): نموذج كتابة في صفحة تعرض نسخة الجهاز يقرأ مصدر يومه من الخادم
// قبل الحفظ (freshly)، فإن تغيّر اليوم الذي يحمله وقف وأظهر اليوم الجديد، والضغطة التالية ترسل؛ وتعذّر القراءة لا يكتب شيئاً؛ وبلا نسخة كما كان.
// لكلّ موضع من الثمانية الحالات الخمس (copied-forms-kit scenarios): أ نسخة D والخادم D+1، ب التاريخ المكتوب يبقى، ج تعذّر القراءة، د بلا نسخة،
// هـ نسخة اليوم نفسه. الصفحات الحقيقية وlib/repo الحقيقي على postgrest-js وخادم مزيّف (kept-kit)، بعيّنات القاعدة والعقود.
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { ROOT } from './kept-kit.mjs';
import { all, byAction, click, descendants, environment, fieldByLabel, fire, first, fmt, pause, scenarios, settle, submit, text, typeIn, waitFor } from './copied-forms-kit.mjs';
import { sellDriver } from './sell-ui.mjs';

const fixture = (name) => JSON.parse(readFileSync(path.join(ROOT, 'scripts', 'tests', 'fixtures', name), 'utf8'));
const clone = (value) => JSON.parse(JSON.stringify(value));

// ── سند القبض: كشف الجهة (party_statement_v2.today) ──
const PARTY = fixture('money-b.json').party_statement_v2.customer;
const BOX = { account_id: '00000000-0000-4000-8042-0000000000b1', name: 'الصندوق الرئيسي', kind: 'cash', archived: false, version: 1, has_opening: true, opening: '0', inflow: '0', outflow: '0', closing: '1000000' };

function receipt(env) {
  const { server } = env;
  server.rpc.report_cash_balances = (b) => ({ to: env.today, from: b.p_from, accounts: [BOX], total: { opening: '0', inflow: '0', outflow: '0', closing: '1000000' } });
  server.rpc.party_statement_v2 = (b) => ({ ...clone(PARTY), from: b.p_from, to: env.today, today: env.today });
  server.rpc.record_party_payment = (b) => ({ id: b.p_id, kind: 'payment', doc_no: 'RC-2026-0001', on_date: b.p_on_date });
  const form = () => first('receipt-form');
  const amount = () => fieldByLabel(form(), 'المبلغ (دينار)');
  const dayInput = () => fieldByLabel(form(), 'التاريخ');
  return {
    name: 'سند القبض',
    path: `/accounts/receipt/new?party=${PARTY.party.id}`,
    pattern: '/accounts/receipt/new',
    element: (m) => m.h(m.ReceiptPage),
    ready: () => Boolean(amount()) && byAction('save-receipt').length > 0,
    source: 'party_statement_v2',
    write: 'record_party_payment',
    fill: () => typeIn(amount(), '1,000'),
    typed: () => amount()?.value ?? null,
    day: () => dayInput()?.value ?? null,
    typeDay: (value) => typeIn(dayInput(), value),
    press: () => click(first('save-receipt')),
    sentDay: (body) => body?.p_on_date ?? null,
  };
}

// ── «سجّل شراء» في ملفّ المادّة: item_file.today (عيّنة 0040)، والمورّد من بحث المورّدين ──
const FILE = fixture('store-colors-0040.json').item_file;
const BOUGHT = fixture('store-ops-0020.json').record_purchase_unpriced.storekeeper;

function purchase(env) {
  const { server } = env;
  server.rpc.item_file = () => ({ ...clone(FILE), today: env.today });
  server.rpc.archived_stores_with_stock = () => [];
  server.tables.parties = [{ id: 'p-1', name: 'مورّد الحبوب', archived_at: null }];
  server.rpc.record_purchase = (b) => ({ ...clone(BOUGHT), id: b.p_receipt_id, line_id: b.p_line_id, item_id: b.p_item, party_id: b.p_party, received_on: b.p_received_on, qty: b.p_qty });
  const dialog = () => all().find((node) => node.localName === 'form' && node.id.endsWith('-form')) ?? null;
  const inDialog = (suffix) => (dialog() ? descendants(dialog()).find((node) => node.localName === 'input' && node.id.endsWith(suffix)) ?? null : null);
  return {
    name: 'الشراء',
    path: `/inventory/items/${FILE.item.id}`,
    pattern: '/inventory/items/:id',
    element: (m) => m.h(m.ItemFilePage),
    ready: () => byAction('record-purchase').length > 0,
    source: 'item_file',
    write: 'record_purchase',
    async fill() {
      await click(first('record-purchase'));
      await waitFor(async () => byAction('pick-party').length > 0);
      await click(first('pick-party'));
      await typeIn(first('purchase-qty'), '100');
    },
    typed: () => first('purchase-qty')?.value ?? null,
    day: () => inDialog('-day')?.value ?? null,
    typeDay: (value) => typeIn(inDialog('-day'), value),
    press: () => submit(dialog()),
    sentDay: (body) => body?.p_received_on ?? null,
  };
}

// ── «أضف للقاعة»: flock_issue_options.today وearliest_on (عيّنة 0019)، والتأكيد قبل الإرسال ──
const OPTIONS = fixture('flock-issue-0019.json').flock_issue_options.owner;
const HALLS = fixture('halls-contract.json');
const STARTER = OPTIONS.items.find((item) => item.name === 'علف بادئ');
const weekBefore = (day) => new Date(Date.UTC(Number(day.slice(0, 4)), Number(day.slice(5, 7)) - 1, Number(day.slice(8, 10)) - 7)).toISOString().slice(0, 10);
const flockJson = (id) => ({
  id, kind: 'broiler', breed: null, status: 'active', version: 1, placed_on: '2026-11-28', placed_count: 5000, age_days: 11, days_since_placement: 11, dead_total: 0,
  culled_total: 0, live: 5000, live_start_today: 5000, mortality_pct: '0.00', feed_kg_total: '0.000', feed_days: 0, feed_span_days: 11, last_weight: null, fcr: null,
  today: null, eggs_today: null, hdep_today: null, rejects_pending: 0,
});

function give(env) {
  const { server } = env;
  server.rpc.flock_issue_options = () => ({ ...clone(OPTIONS), today: env.today, earliest_on: weekBefore(env.today) });
  server.rpc.flocks_overview = () => ({ today: env.today, sites: [{ id: 's-1', name: 'حقل الأمل', division_id: 'd-b', kind: 'broiler', can_manage: true, halls: [{ id: 'h-1', name: 'قاعة 1', capacity: 6000, version: 1, flock: flockJson(OPTIONS.flock_id) }] }] });
  server.rpc.give_to_flocks = () => clone(HALLS.give_to_flocks);
  const qty = () => descendants(first('give-pick') ?? globalThis.document.body).find((node) => node.getAttribute('data-action') === 'give-qty') ?? null;
  return {
    name: 'الإضافة للقاعة',
    path: `/halls/give/${OPTIONS.flock_id}`,
    pattern: '/halls/give/:flockId',
    element: (m) => m.h(m.GivePage),
    ready: () => byAction('give-card').length > 0,
    source: 'flock_issue_options',
    write: 'give_to_flocks',
    async fill() {
      await click(all().find((node) => node.getAttribute('data-action') === 'give-card' && node.getAttribute('data-item') === STARTER.item_id));
      await typeIn(qty(), '100');
    },
    typed: () => qty()?.value ?? null,
    day: () => first('give-day')?.value ?? null,
    typeDay: (value) => typeIn(first('give-day'), value),
    async press() {
      await click(first('give-go'));
      await settle();
      if (first('give-confirm')) await click(first('give-confirm'));
      await settle();
    },
    sentDay: (body) => body?.p_on ?? null,
  };
}

// ── «أغلق الدورة»: flock_close_form.today وdefault_on وearliest_on (عقد 0028)، بلا باقٍ ولا فرق عدّ، والتأكيد قبل الإرسال ──
const CLOSE = fixture('halls-close-contract.json');

function close(env) {
  const { server } = env;
  const flock = { ...clone(CLOSE.flock_close_form.flock), live: 0 };
  server.rpc.flock_close_form = () => ({ ...clone(CLOSE.flock_close_form), flock, items: [], carry_in: [], today: env.today, default_on: env.today, earliest_on: weekBefore(env.today) });
  server.rpc.close_flock = () => clone(CLOSE.close_result);
  return {
    name: 'إغلاق الدورة',
    path: `/halls/close/${flock.id}`,
    pattern: '/halls/close/:flockId',
    element: (m) => m.h(m.ClosePage),
    ready: () => byAction('close-go').length > 0,
    source: 'flock_close_form',
    write: 'close_flock',
    fill: () => typeIn(first('close-note'), 'نهاية الدورة'),
    typed: () => first('close-note')?.value ?? null,
    day: () => first('close-day-input')?.value ?? null,
    typeDay: (value) => typeIn(first('close-day-input'), value),
    async press() {
      await click(first('close-go'));
      if (first('close-confirm')) await click(first('close-confirm'));
      await settle();
    },
    sentDay: (body) => body?.p_on ?? null,
  };
}

// ── «تمّ» في تذكير اللقاحات: vaccine_reminders.today (عقد 0026)، لقاح غير مربوط لقاعتين وتُرفع إحداهما ──
const ND = HALLS.vaccine_reminders.items[0];

function reminders(env) {
  const { server } = env;
  const item = (flock, hall, name) => ({ ...clone(ND), flock_id: flock, hall_id: hall, hall_name: name, due_on: env.today, when: 'today' });
  server.rpc.vaccine_reminders = () => ({ today: env.today, can_mark: true, items: [item('00000000-0000-4000-8000-000000000001', 'h-1', 'قاعة 1'), item('00000000-0000-4000-8000-000000000002', 'h-2', 'قاعة 2')] });
  server.rpc.give_to_flocks = () => clone(HALLS.give_to_flocks);
  const checks = () => byAction('mark-check');
  return {
    name: 'تأشير اللقاح',
    path: '/broiler/round',
    pattern: '/broiler/round',
    element: (m) => m.h(m.Reminders, { kind: 'broiler' }),
    ready: () => byAction('reminder-done').length > 0,
    source: 'vaccine_reminders',
    write: 'give_to_flocks',
    async fill() {
      await click(first('reminder-done'));
      const second = checks()[1];
      second.checked = !second.checked;
      await click(second);
    },
    typed: () => checks().map((node) => node.checked).join(),
    press: async () => {
      await click(first('mark-go'));
      await settle();
    },
    sentDay: (body) => body?.p_on ?? null,
  };
}

// ── «أصدر الفاتورة» لتذكرة وزن: bird_sale_form.today وinvoice_on وpaid_on (عقد 0028، تذكرة أقدم من سبعة أيّام فالفاتورة بتاريخ اليوم) ──
// الإصدار لا يحمل تاريخاً (الخادم يكتب يومه)، فاليوم المحمول هو ما يقوله التأكيد قبل الإرسال («بتاريخ اليوم …»)، والخانة سطر «يوم الفاتورة» في الرأس.
const BIRDS = fixture('bird-sales-contract.json');
const dayIn = (pattern, source) => {
  const hit = new RegExp(`${pattern} (\\d{2})/(\\d{2})/(\\d{4})`, 'u').exec(source ?? '');
  return hit ? `${hit[3]}-${hit[2]}-${hit[1]}` : null;
};

function birdSale(env) {
  const { server } = env;
  const form = BIRDS.bird_sale_form;
  server.rpc.bird_sale_form = () => ({ ...clone(form), today: env.today, late: true, invoice_on: env.today, paid_on: env.today });
  server.tables.parties = [{ id: 'p-9', name: 'أبو حيدر للدواجن', archived_at: null }];
  server.rpc.record_bird_sale = (b) => ({ ...clone(BIRDS.record_bird_sale), id: b.p_sale_id, party_id: b.p_party, party_name: 'أبو حيدر للدواجن', sold_on: env.today, money: { ...clone(BIRDS.record_bird_sale.money), paid_now: '0' }, cash_account_id: null, account_name: null });
  let confirmed = null;
  const partyInput = () => descendants(first('bird-party') ?? globalThis.document.body).find((node) => node.localName === 'input') ?? null;
  return {
    name: 'فاتورة الطيور',
    path: `/sales/birds/new?ticket=${form.ticket.id}`,
    pattern: '/sales/birds/new',
    element: (m) => m.h(m.BirdSaleNew),
    ready: () => byAction('bird-sale-submit').length > 0,
    source: 'bird_sale_form',
    write: 'record_bird_sale',
    async fill() {
      confirmed = null;
      await typeIn(partyInput(), 'أبو');
      await waitFor(async () => byAction('pick-party').length > 0);
      await click(first('pick-party'));
      await typeIn(first('bird-note'), 'دفعة الصباح');
    },
    typed: () => `${first('bird-note')?.value ?? ''}|${first('change-party') ? 'party' : ''}`,
    day: () => (dayIn('يوم الفاتورة:', text()) ? fmt(dayIn('يوم الفاتورة:', text())) : null),
    async press() {
      await submit(first('bird-sale-form'));
      await settle();
      await pause(20);
      await settle();
      if (first('bird-sale-confirm')) {
        confirmed = first('bird-confirm-text')?.textContent ?? null;
        await click(first('bird-sale-confirm'));
        await settle();
        await pause(20);
        await settle();
      }
    },
    sentDay: () => dayIn('بتاريخ اليوم', confirmed),
  };
}

// ── البيع (/sales/new): stores_overview.today (عقد 0033)، ويوم البيع شرائح في «المزيد» من السلّة، والموادّ من sale_catalog (عيّنة 0033) ──
const SALES = fixture('sales-0033-contract.json');
const CATALOG = fixture('sales-0033.json').sale_catalog.storekeeper_feed;
const STARTER_SOLD = CATALOG.items.find((item) => item.name === 'علف بادئ').item_id;

function sale(env) {
  const { server } = env;
  server.rpc.stores_overview = () => ({ ...clone(SALES.stores_overview), today: env.today });
  server.rpc.sale_catalog = () => clone(CATALOG);
  server.rpc.record_sale_v2 = (b) => ({ ...clone(SALES.record_sale_v2), sale_id: b.p_sale_id, sold_on: b.p_sold_on });
  const d = sellDriver({ body: () => globalThis.document.body, descendants, fire, settle });
  return {
    name: 'البيع',
    path: '/sales/new?store=w-gen',
    pattern: '/sales/new',
    element: (m) => m.h(m.SaleCheckout),
    ready: () => Boolean(d.card(STARTER_SOLD)),
    source: 'stores_overview',
    write: 'record_sale_v2',
    fill: () => d.tap(STARTER_SOLD),
    typed: () => d.cardQty(STARTER_SOLD),
    /** الشريحة المختارة في «المزيد» من السلّة (تُفتح السلّة فوق الدفع إن لزم؛ «التالي» يعيد إليه). */
    async day() {
      if (!d.cartSheet()) {
        if (!first('open-cart')) return null;
        await d.openCart();
      }
      const chip = byAction('sale-day').find((node) => node.getAttribute('aria-checked') === 'true');
      return chip ? fmt(chip.getAttribute('data-day')) : null;
    },
    async typeDay(value) {
      if (!d.cartSheet()) await d.openCart();
      const iso = `${value.slice(6, 10)}-${value.slice(3, 5)}-${value.slice(0, 2)}`;
      await click(byAction('sale-day').find((node) => node.getAttribute('data-day') === iso));
    },
    async press() {
      if (!d.paySheet() || d.cartSheet()) await d.next();
      await d.save();
      await settle();
      await pause(30);
      await settle();
    },
    sentDay: (body) => body?.p_sold_on ?? null,
  };
}

// ── «أنتج» (/mill/produce/:recipeId): production_form.today (عيّنة 0025 بعد دفعة)، ويوم الإنتاج خانة نصّ ──
const MILL = fixture('mill4-0025.json');

function produce(env) {
  const { server } = env;
  const form = MILL.production_form.after_saved_batch;
  server.rpc.production_form = () => ({ ...clone(form), today: env.today });
  server.rpc.produce_batch = (b) => ({ ...clone(MILL.produce_batch.posted), id: b.p_id, produced_on: b.p_produced_on });
  return {
    name: 'الإنتاج',
    path: `/mill/produce/${form.recipe.id}`,
    pattern: '/mill/produce/:recipeId',
    element: (m) => m.h(m.ProducePage),
    ready: () => byAction('produce-go').length > 0 && Boolean(first('produced-on')),
    source: 'production_form',
    write: 'produce_batch',
    fill: () => typeIn(first('produce-note'), 'وجبة الصباح'),
    typed: () => first('produce-note')?.value ?? null,
    day: () => first('produced-on')?.value ?? null,
    typeDay: (value) => typeIn(first('produced-on'), value),
    async press() {
      await click(first('produce-go'));
      await settle();
      await pause(20);
      await settle();
    },
    sentDay: (body) => body?.p_produced_on ?? null,
  };
}

const SITES = { receipt, purchase, give, close, reminders, birdSale, sale, produce };
// CF_ONLY=sale,produce: مواضع بعينها (لإثبات فشل موضع على شفرة أقدم بلا أثر ما قبله).
const ONLY = (process.env.CF_ONLY ?? '').split(',').filter(Boolean);

export default async function (t) {
  const env = await environment([
    "export { default as ReceiptPage } from './src/pages/accounts/register/ReceiptPage.tsx';",
    "export { default as ItemFilePage } from './src/pages/inventory/ItemFilePage.tsx';",
    "export { default as GivePage } from './src/pages/halls/GivePage.tsx';",
    "export { default as ClosePage } from './src/pages/halls/ClosePage.tsx';",
    "export { default as Reminders } from './src/pages/halls/Reminders.tsx';",
    "export { default as BirdSaleNew } from './src/pages/sales/BirdSaleNew.tsx';",
    "export { default as SaleCheckout } from './src/pages/sales/SaleCheckout.tsx';",
    "export { default as ProducePage } from './src/pages/mill/ProducePage.tsx';",
  ]);
  try {
    for (const [key, site] of Object.entries(SITES)) if (ONLY.length === 0 || ONLY.includes(key)) await scenarios(t, env, site(env));
  } finally {
    await env.unmount();
    env.restore();
  }
}
