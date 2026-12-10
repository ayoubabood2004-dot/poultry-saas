// «يُقرأ قبل الحفظ» (قرار المالك 2026-12-09، HANDOFF-ن §8 البند 1 الخيار أ): نموذج كتابة في صفحة تعرض نسخة الجهاز يقرأ مصدر يومه من الخادم
// قبل الحفظ (freshly)، فإن تغيّر اليوم الذي يحمله وقف وأظهر اليوم الجديد، والضغطة التالية ترسل؛ وتعذّر القراءة لا يكتب شيئاً؛ وبلا نسخة كما كان.
// والنموذج ينتظر قراءته لا يُحكم بحدود يوم النسخة (الأمر 2026-12-10): اليوم الحقيقيّ المكتوب بعد يوم النسخة يُرسل في الضغطة الواحدة بعد القراءة، وما
// يخالف حدود الخادم يُرفض بخطأ الخادم في خانته.
// لكلّ موضع حالات copied-forms-kit (scenarios): أ نسخة والخادم بعدها، ب التاريخ المكتوب يبقى، ج تعذّر القراءة، د بلا نسخة، هـ نسخة اليوم نفسه، و اليوم
// الحقيقيّ بعد يوم النسخة، ز يومٌ بعد يوم الخادم، ح يومٌ في حدود النسخة قبل أقدم يوم عند الخادم. وحالات التذكرة (اليوم الفارغ يوم الخادم عند الحفظ،
// وط: تعذّرت قراءته فلا يُثبَّت يوم النسخة) و«أمس» في البيع بأنفسها، و«فرق العدّ» (نافذته تقرأ من الخادم عند فتحها: تثبيتٌ أنّها لا تحتاج الحارس).
// الصفحات الحقيقية وlib/repo الحقيقي على postgrest-js وخادم مزيّف (kept-kit)، بعيّنات القاعدة والعقود.
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { ROOT } from './kept-kit.mjs';
import {
  all,
  byAction,
  choose,
  click,
  D,
  D0,
  D1,
  D2,
  descendants,
  environment,
  FAILED,
  fieldByLabel,
  fieldError,
  fire,
  first,
  fmt,
  FUTURE,
  noteText,
  openFromCopy,
  pause,
  readsBeforeWrite,
  REREAD,
  scenarios,
  settle,
  submit,
  text,
  typeIn,
  waitFor,
  weekBefore,
} from './copied-forms-kit.mjs';
import { sellDriver } from './sell-ui.mjs';

const fixture = (name) => JSON.parse(readFileSync(path.join(ROOT, 'scripts', 'tests', 'fixtures', name), 'utf8'));
const clone = (value) => JSON.parse(JSON.stringify(value));
/** نموذج النافذة المفتوحة (Dialog: <form id="…-form">) وخانة فيه بلاحقة معرّفها. */
const dialog = () => all().find((node) => node.localName === 'form' && node.id.endsWith('-form')) ?? null;
const inDialog = (suffix) => (dialog() ? (descendants(dialog()).find((node) => node.localName === 'input' && node.id.endsWith(suffix)) ?? null) : null);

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
    lower: true,
    fill: () => typeIn(amount(), '1,000'),
    typed: () => amount()?.value ?? null,
    day: () => dayInput()?.value ?? null,
    dayError: () => fieldError(dayInput()),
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
  return {
    name: 'الشراء',
    path: `/inventory/items/${FILE.item.id}`,
    pattern: '/inventory/items/:id',
    element: (m) => m.h(m.ItemFilePage),
    ready: () => byAction('record-purchase').length > 0,
    source: 'item_file',
    write: 'record_purchase',
    lower: true,
    async fill() {
      await click(first('record-purchase'));
      await waitFor(async () => byAction('pick-party').length > 0);
      await click(first('pick-party'));
      await typeIn(first('purchase-qty'), '100');
    },
    typed: () => first('purchase-qty')?.value ?? null,
    day: () => inDialog('-day')?.value ?? null,
    dayError: () => fieldError(inDialog('-day')),
    typeDay: (value) => typeIn(inDialog('-day'), value),
    press: () => submit(dialog()),
    sentDay: (body) => body?.p_received_on ?? null,
  };
}

// ── «حوّل» و«انقل» في ملفّ المادّة: item_file.today كالشراء (عيّنات 0020: «علف بادئ أكياس» بالقطعة إلى «علف بادئ سائب»، و«صويا» إلى مخزن ثانٍ) ──
const S20 = fixture('store-ops-0020.json');
const CONV = S20.record_conversion.owner;
const BAGS = {
  ...clone(S20.item_file.owner_bulk),
  item: { ...clone(S20.item_file.owner_bulk.item), id: CONV.from.item_id, name: CONV.from.item_name, base_unit: 'pc' },
  stores: [{ ...clone(S20.item_file.owner_bulk.stores[0]), qty: '100.000', available: '100.000' }],
};

function convert(env) {
  const { server } = env;
  server.rpc.item_file = () => ({ ...clone(BAGS), today: env.today });
  server.rpc.archived_stores_with_stock = () => [];
  server.rpc.items_overview = () => clone(S20.items_overview.storekeeper);
  server.rpc.record_conversion = (b) => ({ ...clone(CONV), id: b.p_doc_id, converted_on: b.p_on });
  return {
    name: 'التحويل',
    path: `/inventory/items/${CONV.from.item_id}`,
    pattern: '/inventory/items/:id',
    element: (m) => m.h(m.ItemFilePage),
    ready: () => byAction('convert-item').length > 0,
    source: 'item_file',
    write: 'record_conversion',
    lower: true,
    async fill() {
      await click(first('convert-item'));
      await waitFor(async () => byAction('op-item-search').length > 0);
      await typeIn(first('op-item-search'), 'سائب');
      await waitFor(async () => byAction('op-item-card').some((node) => node.getAttribute('data-item') === CONV.to.item_id));
      await click(byAction('op-item-card').find((node) => node.getAttribute('data-item') === CONV.to.item_id));
      await typeIn(first('convert-from-qty'), '20');
      await typeIn(first('convert-to-qty'), '1000');
    },
    typed: () => `${first('convert-from-qty')?.value ?? ''}|${first('convert-to-qty')?.value ?? ''}`,
    day: () => inDialog('-day')?.value ?? null,
    dayError: () => fieldError(inDialog('-day')),
    typeDay: (value) => typeIn(inDialog('-day'), value),
    press: () => submit(dialog()),
    sentDay: (body) => body?.p_on ?? null,
  };
}

const SOY = S20.item_file.storekeeper_unpriced;

function transfer(env) {
  const { server } = env;
  server.rpc.item_file = () => ({ ...clone(SOY), today: env.today });
  server.rpc.archived_stores_with_stock = () => [];
  server.rpc.record_transfer = () => clone(S20.record_transfer.storekeeper);
  return {
    name: 'النقل',
    path: `/inventory/items/${SOY.item.id}`,
    pattern: '/inventory/items/:id',
    element: (m) => m.h(m.ItemFilePage),
    ready: () => byAction('move-item').length > 0,
    source: 'item_file',
    write: 'record_transfer',
    lower: true,
    async fill() {
      await click(first('move-item'));
      await waitFor(async () => byAction('move-to-store').length > 0);
      await choose(first('move-to-store'), SOY.transfer_targets[1].warehouse_id);
      await typeIn(first('move-qty'), '100');
    },
    typed: () => `${first('move-qty')?.value ?? ''}|${first('move-to-store')?.value ?? ''}`,
    day: () => inDialog('-day')?.value ?? null,
    dayError: () => fieldError(inDialog('-day')),
    typeDay: (value) => typeIn(inDialog('-day'), value),
    press: () => submit(dialog()),
    sentDay: (body) => body?.p_on ?? null,
  };
}

// ── «أضف للقاعة»: flock_issue_options.today وearliest_on (عيّنة 0019)، والتأكيد قبل الإرسال ──
const OPTIONS = fixture('flock-issue-0019.json').flock_issue_options.owner;
const HALLS = fixture('halls-contract.json');
const STARTER = OPTIONS.items.find((item) => item.name === 'علف بادئ');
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
    lower: true,
    async fill() {
      await click(all().find((node) => node.getAttribute('data-action') === 'give-card' && node.getAttribute('data-item') === STARTER.item_id));
      await typeIn(qty(), '100');
    },
    typed: () => qty()?.value ?? null,
    day: () => first('give-day')?.value ?? null,
    dayError: () => fieldError(first('give-day')),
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
    lower: true,
    fill: () => typeIn(first('close-note'), 'نهاية الدورة'),
    typed: () => first('close-note')?.value ?? null,
    day: () => first('close-day-input')?.value ?? null,
    dayError: () => fieldError(first('close-day-input')),
    typeDay: (value) => typeIn(first('close-day-input'), value),
    async press() {
      await click(first('close-go'));
      if (first('close-confirm')) await click(first('close-confirm'));
      await settle();
    },
    sentDay: (body) => body?.p_on ?? null,
  };
}

// ── صفحة الفوج (/broiler/flock/:id): الورقة (hall_sheet، عيّنة اليد) وبطاقة البيع والإغلاق (flock_sales، عقد 0028) ──
const SHEET = fixture('hall-sheet.hand.json').hall_sheet.broiler;
const SALES = CLOSE.flock_sales_active;

function flockPage(env) {
  env.server.rpc.hall_sheet = () => ({ ...clone(SHEET), today: env.today });
  env.server.rpc.flock_sales = () => ({ ...clone(SALES), flock_id: SHEET.flock.id, today: env.today, earliest_on: weekBefore(env.today) });
  return { path: `/broiler/flock/${SHEET.flock.id}`, pattern: '/broiler/flock/:id', element: (m) => m.h(m.FlockPage, { kind: 'broiler' }) };
}

// «سجّل فرق العدّ» لا تحتاج الحارس: فتح النافذة يقرأ البطاقة من جديد من الخادم وحده (retry في useLoad: fresh)، و«سجّل» مقفول حتى تصل (reading)
// أو ما دامت فشلت (readFailed و«أعد القراءة»)؛ فيومها وحدّاه وحيّها من الخادم ولو كانت الصفحة من نسخة الجهاز. تثبيتٌ لذلك (يمرّ على 1f60862 أيضاً).
function count(env) {
  const page = flockPage(env);
  env.server.rpc.record_flock_count_adjust = (b) => ({ ...clone(CLOSE.count_adjust_result), flock_id: b.p_flock, on_date: b.p_on, birds: b.p_birds, live_after: SALES.live + b.p_birds });
  return {
    name: 'فرق العدّ',
    ...page,
    ready: () => byAction('card-count').length > 0,
    source: 'flock_sales',
    write: 'record_flock_count_adjust',
    async open() {
      await click(first('card-count'));
      await waitFor(async () => byAction('count-n').length > 0 && !first('count-reading'));
    },
    async fill() {
      await typeIn(first('count-n'), '5');
      await typeIn(first('count-reason'), 'عُدّت القاعة');
    },
    day: () => first('count-day')?.value ?? null,
    dayError: () => fieldError(first('count-day')),
    typeDay: (value) => typeIn(first('count-day'), value),
    disabled: () => first('count-go')?.getAttribute('disabled') !== null,
    press: () => click(first('count-go')),
  };
}

async function countScenarios(t, env) {
  const site = count(env);
  const label = (code, what) => `${site.name} ${code}: ${what}`;
  const bounds = (day) => `من ${fmt(weekBefore(day))} إلى ${fmt(day)}.`;
  const reads = (from) => readsBeforeWrite(env, site, from);
  const sentDays = (from) => env.sent(site.write, from).map((body) => body?.p_on ?? null);
  const run = async (code, body) => {
    try {
      await body();
    } catch (error) {
      t.ok(false, label(code, `رمى ${error?.stack ?? error}`));
    }
    await env.unmount();
  };
  /** الصفحة من نسخة يوم 08/12 والخادم في 09/12، ثمّ تُفتح النافذة متّصلةً: قراءتها من الخادم ويومها وحدّاه منه. */
  const opened = async (code) => {
    t.ok(await openFromCopy(t, env, site, D1, label), label(code, 'الصفحة من نسخة الجهاز'));
    const from = env.mark();
    await site.open();
    t.same(
      [reads(from), env.m.pageFromCopy(), site.day(), text().includes(bounds(D1))],
      [1, true, fmt(D1), true],
      label(code, `فتح النافذة يقرأ البطاقة من الخادم: يومها ${fmt(D1)} وحدّاها ${bounds(D1)} منه، والصفحة ما زالت من النسخة`),
    );
    await site.fill();
  };

  await run('أ', async () => {
    await opened('أ');
    const from = env.mark();
    await site.press(env);
    t.same([reads(from), sentDays(from)], [0, [D1]], label('أ', `«سجّل» يرسل يوم الخادم بلا قراءة أخرى (${env.names(from).join(' ')})`));
  });
  await run('ز', async () => {
    await opened('ز');
    await site.typeDay(fmt(D2));
    const from = env.mark();
    await site.press(env);
    t.same([site.dayError(), site.disabled(), sentDays(from)], [FUTURE, true, []], label('ز', `${fmt(D2)} بعد يوم الخادم: خطؤه من حدّ الخادم و«سجّل» مقفول`));
  });
  await run('ح', async () => {
    await opened('ح');
    await site.typeDay(fmt(weekBefore(D)));
    const from = env.mark();
    await site.press(env);
    t.same(
      [site.dayError().includes(fmt(weekBefore(D1))), site.disabled(), sentDays(from)],
      [true, true, []],
      label('ح', `${fmt(weekBefore(D))} في حدود النسخة قبل أقدم يوم عند الخادم: خطؤه من الخادم (${site.dayError()})`),
    );
  });
  await run('ج', async () => {
    t.ok(await openFromCopy(t, env, site, D1, label), label('ج', 'الصفحة من نسخة الجهاز'));
    env.online(false);
    await site.open();
    await site.fill();
    let from = env.mark();
    await site.press(env);
    t.same(
      [Boolean(first('count-reread')), site.disabled(), sentDays(from)],
      [true, true, []],
      label('ج', 'فُتحت النافذة بلا اتصال: لا تُعرض النسخة فيها، و«سجّل» مقفول حتى تُقرأ («أعد القراءة»)'),
    );
    env.online(true);
    from = env.mark();
    await click(first('count-reread'));
    await waitFor(async () => !first('count-reading') && !first('count-reread'));
    t.same([reads(from), site.day(), text().includes(bounds(D1))], [1, fmt(D1), true], label('ج', `«أعد القراءة» من الخادم: يومها ${fmt(D1)} وحدّاها منه`));
    from = env.mark();
    await site.press(env);
    t.same([reads(from), sentDays(from)], [0, [D1]], label('ج', 'ثمّ «سجّل» يرسل يوم الخادم'));
  });
}

// «وزن عيّنة»: «اليوم» في ورقةٍ من نسخة أقدم من يوم الجهاز هو يوم الجهاز (deviceDaySheet، H1)، فالخلل حين يتأخّر يوم الجهاز عن يوم الخادم: النسخة
// والجهاز في 09/12 والخادم في 10/12 (ساعة الجهاز أو منطقته خلف بغداد). ولا حدّ أدنى من اليوم (قبل التسكين وحده).
function weight(env) {
  const page = flockPage(env);
  env.server.rpc.record_flock_weight = () => ({});
  const samples = () => fieldByLabel(null, 'عدد طيور العيّنة');
  const avg = () => fieldByLabel(null, 'معدّل وزن الطير (غرام)');
  return {
    name: 'وزن العيّنة',
    days: { copy: D1, fresh: D2, device: D1 },
    ...page,
    ready: () => byAction('weight-open').length > 0,
    source: 'hall_sheet',
    write: 'record_flock_weight',
    async fill() {
      await click(first('weight-open'));
      await waitFor(async () => Boolean(samples()));
      await typeIn(samples(), '50');
      await typeIn(avg(), '1800');
    },
    typed: () => `${samples()?.value ?? ''}|${avg()?.value ?? ''}`,
    day: () => first('weight-day')?.value ?? null,
    dayError: () => fieldError(first('weight-day')),
    typeDay: (value) => typeIn(first('weight-day'), value),
    press: () => click(first('weight-save')),
    sentDay: (body) => body?.p_date ?? null,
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

// ── البيع (/sales/new): stores_overview.today (عقد 0033)، ويوم البيع شرائح في «المزيد» من السلّة (اليوم وسبعة قبله من «اليوم» المعروض)، والموادّ من
// sale_catalog (عيّنة 0033). «اليوم» و«أمس» يومان نسبيّان (يتبعان يوم الخادم بعد القراءة: حالة «أمس» بنفسها)، وما قبلهما تواريخ؛ فالتاريخ المكتوب
// 06/12، ولا شريحة بعد يوم النسخة (لا و ولا ز)، وح شريحة 01/12 (أقدم شرائح النسخة) ──
const SALES0033 = fixture('sales-0033-contract.json');
const CATALOG = fixture('sales-0033.json').sale_catalog.storekeeper_feed;
const STARTER_SOLD = CATALOG.items.find((item) => item.name === 'علف بادئ').item_id;

function sale(env) {
  const { server } = env;
  server.rpc.stores_overview = () => ({ ...clone(SALES0033.stores_overview), today: env.today });
  server.rpc.sale_catalog = () => clone(CATALOG);
  server.rpc.record_sale_v2 = (b) => ({ ...clone(SALES0033.record_sale_v2), sale_id: b.p_sale_id, sold_on: b.p_sold_on });
  const d = sellDriver({ body: () => globalThis.document.body, descendants, fire, settle });
  const chip = () => byAction('sale-day').find((node) => node.getAttribute('aria-checked') === 'true') ?? null;
  return {
    name: 'البيع',
    days: { before: '2026-12-06' },
    after: false,
    lower: true,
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
      return chip() ? fmt(chip().getAttribute('data-day')) : null;
    },
    /** خطأ اليوم في سطر المنع («لم تُحفظ الفاتورة: …»)، فلا خانة. */
    dayError: () => first('sale-blocked')?.textContent ?? '',
    chipDay: () => chip()?.getAttribute('data-day') ?? null,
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

// ── «أنتج» (/mill/produce/:recipeId): production_form.today (عيّنة 0025 بعد دفعة)، ويوم الإنتاج خانة نصّ بلا حدّ أدنى ──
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
    future: (fresh) => `يوم الإنتاج بعد اليوم (${fmt(fresh)}).`,
    fill: () => typeIn(first('produce-note'), 'وجبة الصباح'),
    typed: () => first('produce-note')?.value ?? null,
    day: () => first('produced-on')?.value ?? null,
    dayError: () => fieldError(first('produced-on')),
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

// ── تذكرة وزن جديدة (/halls/ticket/new?site=): weigh_ticket_options.today (عقد 0028). اليوم الفارغ يوم الخادم عند الحفظ (serverDay، كما كان قبل القرار)،
// والمكتوب في صفحةٍ من نسخة الجهاز يُحكم بيوم الخادم بعد قراءته (لا بيوم النسخة)، وإن تعذّرت القراءة يحكمه الخادم (date_in_future) ──
const OPT = CLOSE.weigh_ticket_options;

function ticket(env) {
  const { server } = env;
  server.rpc.weigh_ticket_options = () => ({ ...clone(OPT), today: env.today, earliest_on: weekBefore(env.today) });
  server.rpc.save_weigh_ticket = (b) => ({ ...clone(CLOSE.save_saved), ticket: { ...clone(CLOSE.save_saved.ticket), id: b.p_ticket, on_date: b.p_data?.on_date ?? env.today } });
  return {
    name: 'تذكرة الوزن',
    path: `/halls/ticket/new?site=${OPT.site.site_id}`,
    pattern: '/halls/ticket/new',
    element: (m) => m.h(m.TicketPage),
    ready: () => byAction('ticket-save').length > 0 && Boolean(first('ticket-day')),
    source: 'weigh_ticket_options',
    write: 'save_weigh_ticket',
    fill: () => typeIn(first('ticket-vehicle'), 'بغداد 1234'),
    dayError: () => fieldError(first('ticket-day')) ?? '',
    typeDay: (value) => typeIn(first('ticket-day'), value),
    async press() {
      await click(first('ticket-save'));
      await settle();
      await pause(20);
      await settle();
    },
    sentDay: (body) => body?.p_data?.on_date ?? null,
  };
}

async function ticketScenarios(t, env) {
  const site = ticket(env);
  const label = (code, what) => `${site.name} ${code}: ${what}`;
  const reads = (from) => readsBeforeWrite(env, site, from);
  const run = async (code, body) => {
    try {
      await body();
    } catch (error) {
      t.ok(false, label(code, `رمى ${error?.stack ?? error}`));
    }
    await env.unmount();
  };
  const sentDays = (from) => env.sent(site.write, from).map((body) => site.sentDay(body));

  await run('أ', async () => {
    t.ok(await openFromCopy(t, env, site, D1, label), label('أ', 'الصفحة من نسخة الجهاز'));
    await site.fill(env);
    const from = env.mark();
    await site.press(env);
    t.same([reads(from), sentDays(from), noteText()], [1, [D1], ''], label('أ', `اليوم فارغ: يوم الخادم ${fmt(D1)} يُقرأ عند الحفظ ويُرسل في الضغطة نفسها (${env.names(from).join(' ')})`));
  });
  await run('و', async () => {
    t.ok(await openFromCopy(t, env, site, D1, label), label('و', 'الصفحة من نسخة الجهاز'));
    await site.fill(env);
    await site.typeDay(fmt(D1));
    const shown = await site.dayError();
    const disabled = first('ticket-save')?.getAttribute('disabled') !== null;
    const from = env.mark();
    await site.press(env);
    t.same([shown, disabled, reads(from), sentDays(from)], ['', false, 1, [D1]], label('و', `${fmt(D1)} بعد يوم النسخة ${fmt(D)}: لا خطأ ولا زرّ معطّل قبل الضغط (${shown})، وضغطة واحدة تقرأ ثمّ ترسله (${env.names(from).join(' ')})`));
  });
  await run('ز', async () => {
    t.ok(await openFromCopy(t, env, site, D1, label), label('ز', 'الصفحة من نسخة الجهاز'));
    await site.fill(env);
    await site.typeDay(fmt(D2));
    const shown = await site.dayError();
    const from = env.mark();
    await site.press(env);
    const refused = await site.dayError();
    t.same([shown, reads(from), sentDays(from), refused], ['', 1, [], FUTURE], label('ز', `${fmt(D2)} بعد يوم الخادم: لا خطأ قبل الضغط، والضغطة تقرأ ولا ترسل، والخانة بخطئها من يوم الخادم (${refused})`));
    const again = env.mark();
    await site.press(env);
    t.same([sentDays(again), await site.dayError()], [[], FUTURE], label('ز', 'والضغطة التالية لا ترسل أيضاً والخطأ باقٍ'));
  });
  await run('ج', async () => {
    t.ok(await openFromCopy(t, env, site, D1, label), label('ج', 'الصفحة من نسخة الجهاز'));
    await site.fill(env);
    await site.typeDay(fmt(D1));
    const from = env.mark();
    env.server.modes = ['fail'];
    await site.press(env);
    t.same(
      [reads(from), sentDays(from), noteText().includes(FAILED), first('ticket-day')?.value ?? null],
      [1, [], true, fmt(D1)],
      label('ج', `تعذّرت قراءة اليوم: لا يُرسل شيء والمكتوب ${fmt(D1)} باقٍ (${env.names(from).join(' ')})`),
    );
  });
  // ط: اليوم فارغ وتعذّرت قراءته: لا يُثبَّت يوم النسخة ولا يُرسل شيء (كان يُثبَّت «آخر يوم عرفه الخادم»، وهو في صفحةٍ من النسخة يوم النسخة).
  await run('ط', async () => {
    t.ok(await openFromCopy(t, env, site, D1, label), label('ط', 'الصفحة من نسخة الجهاز'));
    await site.fill(env);
    const from = env.mark();
    env.server.modes = ['fail'];
    await site.press(env);
    t.same(
      [reads(from), sentDays(from), noteText().includes(FAILED), first('ticket-day')?.value ?? null],
      [1, [], true, ''],
      label('ط', `اليوم فارغ وتعذّرت قراءته: لا يُثبَّت يوم النسخة ${fmt(D)} ولا يُرسل شيء (${env.names(from).join(' ')})`),
    );
    const again = env.mark();
    await site.press(env);
    t.same([reads(again), sentDays(again)], [1, [D1]], label('ط', `الضغطة التالية تقرأ يوم الخادم ${fmt(D1)} وترسله`));
  });
  await run('د', async () => {
    env.at(D);
    env.online(true);
    t.ok(await env.open(site.path, site.pattern, site.element(env.m), site.ready), label('د', 'فُتحت من الخادم'));
    t.eq(env.m.pageFromCopy(), false, label('د', 'لا نسخة معروضة'));
    await site.fill(env);
    await site.typeDay(fmt(D0));
    const from = env.mark();
    await site.press(env);
    t.same([reads(from), sentDays(from)], [0, [D0]], label('د', `بلا نسخة: المكتوب يُرسل بلا قراءة كما كان (${env.names(from).join(' ')})`));
  });
}

// ── «أمس» في البيع يومٌ نسبيّ: اختير والسلّة من نسخة الجهاز (08/12)، فبعد القراءة (الخادم في 09/12) يصير أمسُ الخادم 08/12، والحفظ يقف ويقوله، والضغطة
// التالية ترسله ──
async function saleYesterday(t, env) {
  const site = sale(env);
  const label = (code, what) => `${site.name} ${code}: ${what}`;
  try {
    t.ok(await openFromCopy(t, env, site, D1, label), label('أمس', 'الصفحة من نسخة الجهاز'));
    await site.fill(env);
    await site.typeDay(fmt(D0));
    const picked = site.chipDay();
    let from = env.mark();
    await site.press(env);
    const said = noteText();
    t.same(
      [picked, readsBeforeWrite(env, site, from), env.sent(site.write, from).length, said.includes(REREAD), await site.day()],
      [D0, 1, 0, true, fmt(D)],
      label('أمس', `«أمس» (${fmt(D0)} من يوم النسخة) يقف بعد القراءة ويصير أمسَ الخادم ${fmt(D)} (${said})`),
    );
    from = env.mark();
    await site.press(env);
    t.same([readsBeforeWrite(env, site, from), env.sent(site.write, from).map((body) => site.sentDay(body))], [0, [D]], label('أمس', `الضغطة التالية ترسل أمسَ الخادم ${fmt(D)}`));
  } catch (error) {
    t.ok(false, label('أمس', `رمى ${error?.stack ?? error}`));
  }
  await env.unmount();
}

const SITES = { receipt, purchase, convert, transfer, give, close, weight, reminders, birdSale, sale, produce };
const OWN = { count: countScenarios, ticket: ticketScenarios, saleYesterday };
// CF_ONLY=sale,produce: مواضع بعينها (لإثبات فشل موضع على شفرة أقدم بلا أثر ما قبله)؛ وticket وsaleYesterday حالاتهما.
const ONLY = (process.env.CF_ONLY ?? '').split(',').filter(Boolean);

export default async function (t) {
  const env = await environment([
    "export { default as ReceiptPage } from './src/pages/accounts/register/ReceiptPage.tsx';",
    "export { default as ItemFilePage } from './src/pages/inventory/ItemFilePage.tsx';",
    "export { default as GivePage } from './src/pages/halls/GivePage.tsx';",
    "export { default as ClosePage } from './src/pages/halls/ClosePage.tsx';",
    "export { default as Reminders } from './src/pages/halls/Reminders.tsx';",
    "export { default as TicketPage } from './src/pages/halls/TicketPage.tsx';",
    "export { default as FlockPage } from './src/pages/farm/FlockPage.tsx';",
    "export { default as BirdSaleNew } from './src/pages/sales/BirdSaleNew.tsx';",
    "export { default as SaleCheckout } from './src/pages/sales/SaleCheckout.tsx';",
    "export { default as ProducePage } from './src/pages/mill/ProducePage.tsx';",
  ]);
  try {
    for (const [key, site] of Object.entries(SITES)) if (ONLY.length === 0 || ONLY.includes(key)) await scenarios(t, env, site(env));
    for (const [key, own] of Object.entries(OWN)) if (ONLY.length === 0 || ONLY.includes(key)) await own(t, env);
  } finally {
    await env.unmount();
    env.restore();
  }
}
