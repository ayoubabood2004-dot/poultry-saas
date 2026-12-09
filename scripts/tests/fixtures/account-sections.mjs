// عيّنات أقسام «الحسابات» (عقد 0044 «د» و«هـ») بشكل العقد بالضبط، لفحصَي account-sections.test (المحلّلات وبناء النداءات والمرايا) و
// account-sections-screens.test (الصفحات المرسومة بـreact-dom الحقيقي). الدوالّ لم تُطبَّق على قاعدة بعد حين كُتبت: العيّنات مكتوبة هنا من العقد،
// وكلّ رقم مشتقّ يُحسب في الفحص من صفوفه (الرصيد الجاري، والمبلغ = العدد × السعر ÷ القاسم)، لا يُنقل من هنا. وبعد الدمج تمرّ عيّنات القاعدة
// الحقيقية بالمحلّلات نفسها (العقد «الفحوص»). المال نصوص عشرية (الدينار صحيحاً، والدولار بمرتبتين)، والكمية والسعر وسعر الصرف أعداد jsonb.
// كلّ عيّنة تُنسخ قبل أن تُعدَّل (clone): الوحدة مشتركة بين خطوات الفحص.

/** معرّفات العيّنات: بادئة 8044 لا يستعملها ملف فحص آخر. */
export const uid = (n) => `00000000-0000-4000-8044-${n.toString(16).padStart(12, '0')}`;

/** يوم الخادم في كلّ العيّنات. */
export const TODAY = '2026-12-06';

export const IDS = {
  books: { chicks: uid(0xb01), hatching_eggs: uid(0xb02), table_eggs: uid(0xb03), feed: uid(0xb04), medicine: uid(0xb05) },
  divisions: { hatchery: uid(0xd01), layer: uid(0xd02), feed_mill: uid(0xd03), medicine: uid(0xd04) },
  ali: uid(0xa01),
  samir: uid(0xa02),
  noor: uid(0xa03),
  amana: uid(0xa04),
  pharma: uid(0xa05),
  cashBox: uid(0xc01),
  fxBox: uid(0xc02),
  flocks: [uid(0xf01), uid(0xf02), uid(0xf03)],
  halls: [uid(0xe01), uid(0xe02), uid(0xe03)],
  items: { corn: uid(0x101), premix: uid(0x102), soy: uid(0x103), vaccine: uid(0x104) },
  warehouses: { mill: uid(0x201), pharmacy: uid(0x202), field: uid(0x203) },
  entries: { opening: uid(0x301), l1: uid(0x302), payment: uid(0x303), l3: uid(0x304), l3Reversal: uid(0x305), transfer: uid(0x306) },
  fx: { opening: uid(0x311), l4: uid(0x312), payment: uid(0x313), payout: uid(0x314) },
  feedEntries: { purchase: uid(0x321), payout: uid(0x322), l7: uid(0x323) },
  lines: { l1: uid(0x401), l2: uid(0x402), l3: uid(0x403), l4: uid(0x404), l6: uid(0x406), l7: uid(0x407) },
  transfers: { t1: uid(0x501) },
  receipts: { r1: uid(0x601) },
  moves: [uid(0x701), uid(0x702)],
};

export const BOOK_NAMES = { chicks: 'المفقس: الأفراخ', hatching_eggs: 'المفقس: بيض التفقيس', table_eggs: 'حقول البيض', feed: 'معمل العلف', medicine: 'مخزن الأدوية' };

/** جداول الإعداد (ledger_books وdivisions) كما تقرؤها نافذة القبض والدفع القائمة: دفاتر الأقسام الخمسة بوحداتها. */
export const SETUP_TABLES = {
  ledger_books: [
    { id: IDS.books.chicks, division_id: IDS.divisions.hatchery, code: 'chicks', name: BOOK_NAMES.chicks },
    { id: IDS.books.hatching_eggs, division_id: IDS.divisions.hatchery, code: 'hatching_eggs', name: BOOK_NAMES.hatching_eggs },
    { id: IDS.books.table_eggs, division_id: IDS.divisions.layer, code: 'main', name: BOOK_NAMES.table_eggs },
    { id: IDS.books.feed, division_id: IDS.divisions.feed_mill, code: 'main', name: BOOK_NAMES.feed },
    { id: IDS.books.medicine, division_id: IDS.divisions.medicine, code: 'main', name: BOOK_NAMES.medicine },
  ],
  divisions: [
    { id: IDS.divisions.hatchery, kind: 'hatchery', go_live_on: null },
    { id: IDS.divisions.layer, kind: 'layer', go_live_on: null },
    { id: IDS.divisions.feed_mill, kind: 'feed_mill', go_live_on: null },
    { id: IDS.divisions.medicine, kind: 'medicine', go_live_on: null },
  ],
  parties: [
    { id: IDS.ali, name: 'علي حسين', phone: '9647701112233', is_customer: true, is_supplier: false, archived_at: null, version: 1 },
    { id: IDS.samir, name: 'سمير', phone: '9647809998877', is_customer: true, is_supplier: false, archived_at: null, version: 1 },
  ],
};

const iqd = (owedToUs, owedByUs, balance) => ({ owed_to_us: owedToUs, owed_by_us: owedByUs, balance });

/** عنصر account_sections لكلّ قسم (العقد هـ١). */
export const CARDS = {
  chicks: { code: 'chicks', book_id: IDS.books.chicks, book_name: BOOK_NAMES.chicks, in_scope: true, archived: false, currencies: ['IQD'], accounts: 3, pending: 2, totals: { IQD: iqd('1500000', '0', '1500000'), USD: null } },
  hatching_eggs: {
    code: 'hatching_eggs',
    book_id: IDS.books.hatching_eggs,
    book_name: BOOK_NAMES.hatching_eggs,
    in_scope: true,
    archived: false,
    currencies: ['IQD', 'USD'],
    accounts: 2,
    pending: 0,
    totals: { IQD: iqd('250000', '0', '250000'), USD: iqd('2300.00', '0.00', '2300.00') },
  },
  table_eggs: { code: 'table_eggs', book_id: IDS.books.table_eggs, book_name: BOOK_NAMES.table_eggs, in_scope: true, archived: false, currencies: ['IQD'], accounts: 2, pending: 1, totals: { IQD: iqd('820000', '50000', '770000'), USD: null } },
  feed: { code: 'feed', book_id: IDS.books.feed, book_name: BOOK_NAMES.feed, in_scope: true, archived: false, currencies: ['IQD'], accounts: 4, pending: 0, totals: { IQD: iqd('250000', '9000000', '-8750000'), USD: null } },
  medicine: { code: 'medicine', book_id: IDS.books.medicine, book_name: BOOK_NAMES.medicine, in_scope: true, archived: false, currencies: ['IQD', 'USD'], accounts: 0, pending: 0, totals: { IQD: iqd('0', '0', '0'), USD: null } },
};

export const FX_BOX = { id: IDS.fxBox, name: 'صندوق الدولار', balance: '123.50' };

/** account_sections(): الخمسة بترتيبها، وصندوق الدولار. */
export const SECTIONS_OVERVIEW = { today: TODAY, sections: [CARDS.chicks, CARDS.hatching_eggs, CARDS.table_eggs, CARDS.feed, CARDS.medicine], fx_box: FX_BOX };

/** section_accounts('table_eggs', null): حساب حيّ وجهة مؤرشفة بلا سطر. */
export const TABLE_EGGS_ACCOUNTS = {
  today: TODAY,
  section: CARDS.table_eggs,
  accounts: [
    { party_id: IDS.ali, name: 'علي حسين', phone: '9647701112233', archived: false, currency: 'IQD', balance: '820000', last_on: '2026-12-05', lines: 7, pending: 1, converted: null, unrated: 0 },
    { party_id: IDS.amana, name: 'محلّ الأمانة', phone: null, archived: true, currency: 'IQD', balance: '-50000', last_on: null, lines: 0, pending: 0, converted: null, unrated: 0 },
  ],
  totals: { IQD: iqd('820000', '50000', '770000'), USD: null },
};

/** section_accounts('hatching_eggs', null): حساب بالدولار وآخر بالدينار، ومجموع كلّ عملة منفصل. */
export const HATCHING_ACCOUNTS = {
  today: TODAY,
  section: CARDS.hatching_eggs,
  accounts: [
    { party_id: IDS.samir, name: 'سمير', phone: '9647809998877', archived: false, currency: 'USD', balance: '2300.00', last_on: '2026-12-03', lines: 3, pending: 0, converted: '2628000', unrated: 2 },
    { party_id: IDS.ali, name: 'علي حسين', phone: '9647701112233', archived: false, currency: 'IQD', balance: '250000', last_on: '2026-11-30', lines: 1, pending: 0, converted: null, unrated: 0 },
  ],
  totals: { IQD: iqd('250000', '0', '250000'), USD: iqd('2300.00', '0.00', '2300.00') },
};

// ── ورقة بيض المائدة بالدينار: رصيد سابق، وسطر بقاعتين سُعِّر بعد يومه، وقبض، وسطر أُلغي ثمّ صفّ إلغائه، وباقٍ، ونقل إلى حساب آخر ─────────────

const HALL_1 = { flock_id: IDS.flocks[0], hall_id: IDS.halls[0], hall_name: 'قاعة 1' };
const HALL_2 = { flock_id: IDS.flocks[1], hall_id: IDS.halls[1], hall_name: 'قاعة 2' };
const HALL_3 = { flock_id: IDS.flocks[2], hall_id: IDS.halls[2], hall_name: 'قاعة 3' };

const baseLine = { rate: null, converted: null, item: null, store: false, receipt: null, halls: [], note: null, priced_on: null, price_on: null, version: 1, can_void: true, can_price: false, void_block: null };

/** L1: عشرة كراتين (6 من «قاعة 1» و4 من «قاعة 2») بـ72,000 للكارتون، كُتب باقياً يوم 29/11 وسُعِّر يوم 01/12. */
export const LINE_L1 = {
  ...baseLine,
  id: IDS.lines.l1,
  direction: 1,
  qty: 3600,
  qty_unit: 'egg',
  price: 72000,
  price_unit: 'carton',
  amount: '720000',
  halls: [
    { ...HALL_1, eggs: 2160 },
    { ...HALL_2, eggs: 1440 },
  ],
  note: 'تسليم السيارة الأولى',
  on_date: '2026-11-29',
  priced_on: '2026-12-01',
  version: 2,
};
/** L3: كارتونان من «قاعة 2» أُلغيا. */
export const LINE_L3 = { ...baseLine, id: IDS.lines.l3, direction: 1, qty: 720, qty_unit: 'egg', price: 72000, price_unit: 'carton', amount: '144000', halls: [{ ...HALL_2, eggs: 720 }], on_date: '2026-12-03', priced_on: '2026-12-03', can_void: false };
/** L2: خمسة كراتين من «قاعة 1» باقية بلا سعر. */
export const LINE_L2 = { ...baseLine, id: IDS.lines.l2, direction: 1, qty: 1800, qty_unit: 'egg', price: null, price_unit: 'carton', amount: null, halls: [{ ...HALL_1, eggs: 1800 }], on_date: '2026-12-04', price_on: '2026-12-04', can_price: true };

const baseRow = { entry_id: null, doc_kind: null, doc_id: null, doc_no: null, debit: null, credit: null, pending: false, status: 'live', reverses: null, reversed: false, reason: null, rate: null, converted: null, line: null, transfer: null, voucher: null, detail: null };
const CASH_BOX = { id: IDS.cashBox, name: 'الصندوق الرئيسي' };

export const SHEET_IQD = {
  party: { id: IDS.ali, name: 'علي حسين', phone: '9647701112233', archived: false },
  section: { code: 'table_eggs', book_id: IDS.books.table_eggs, book_name: BOOK_NAMES.table_eggs, currencies: ['IQD'] },
  currency: 'IQD',
  registered: true,
  today: TODAY,
  from: null,
  summary: { debit: '1220000', credit: '400000', balance: '820000', pending: 1, pending_qty: { egg: 1800, chick: 0, kg: '0', bag: 0 }, converted: null, unrated: 0, opening_exists: true },
  brought_forward: null,
  rows: [
    { ...baseRow, n: 1, key: `e:${IDS.entries.opening}`, on_date: '2026-11-20', source: 'entry', entry_id: IDS.entries.opening, kind: 'opening', debit: '500000', balance: '500000' },
    { ...baseRow, n: 2, key: `e:${IDS.entries.l1}`, on_date: '2026-11-29', source: 'entry', entry_id: IDS.entries.l1, kind: 'invoice', doc_kind: 'account_line', doc_id: IDS.lines.l1, debit: '720000', balance: '1220000', line: LINE_L1 },
    {
      ...baseRow,
      n: 3,
      key: `e:${IDS.entries.payment}`,
      on_date: '2026-12-02',
      source: 'entry',
      entry_id: IDS.entries.payment,
      kind: 'payment',
      doc_no: 'RC-2026-0012',
      credit: '300000',
      balance: '920000',
      voucher: { entry_id: IDS.entries.payment, doc_no: 'RC-2026-0012', box: CASH_BOX },
    },
    {
      ...baseRow,
      n: 4,
      key: `e:${IDS.entries.l3}`,
      on_date: '2026-12-03',
      source: 'entry',
      entry_id: IDS.entries.l3,
      kind: 'invoice',
      doc_kind: 'account_line',
      doc_id: IDS.lines.l3,
      debit: '144000',
      balance: '1064000',
      status: 'void',
      reversed: true,
      reason: 'خطأ في العدد',
      line: LINE_L3,
    },
    { ...baseRow, n: 5, key: `l:${IDS.lines.l2}`, on_date: '2026-12-04', source: 'line', kind: 'line', balance: '1064000', pending: true, line: LINE_L2 },
    {
      ...baseRow,
      n: 6,
      key: `e:${IDS.entries.l3Reversal}`,
      on_date: '2026-12-05',
      source: 'entry',
      entry_id: IDS.entries.l3Reversal,
      kind: 'invoice',
      doc_kind: 'account_line',
      doc_id: IDS.lines.l3,
      credit: '144000',
      balance: '920000',
      status: 'reversal',
      reverses: IDS.entries.l3,
      reason: 'خطأ في العدد',
      line: LINE_L3,
    },
    {
      ...baseRow,
      n: 7,
      key: `e:${IDS.entries.transfer}`,
      on_date: '2026-12-05',
      source: 'entry',
      entry_id: IDS.entries.transfer,
      kind: 'offset',
      doc_kind: 'account_transfer',
      doc_id: IDS.transfers.t1,
      doc_no: 'OF-2026-0003',
      credit: '100000',
      balance: '820000',
      transfer: { id: IDS.transfers.t1, doc_no: 'OF-2026-0003', side: 'from', other: { party_id: IDS.samir, name: 'سمير', section: 'chicks' }, note: 'تسوية بين الحسابين', status: 'live' },
    },
  ],
};

// ── ورقة بيض التفقيس بالدولار: رصيد سابق بلا سعر صرف، وسطر بسعر صرف، وقبض إلى «صندوق الدولار» ────────────────────────────────────────────────

export const LINE_L4 = { ...baseLine, id: IDS.lines.l4, direction: 1, qty: 7200, qty_unit: 'egg', price: 0.25, price_unit: 'egg', amount: '1800.00', rate: 1460, converted: '2628000', halls: [{ ...HALL_3, eggs: 7200 }], on_date: '2026-12-01', priced_on: '2026-12-01' };

export const SHEET_USD = {
  party: { id: IDS.samir, name: 'سمير', phone: '9647809998877', archived: false },
  section: { code: 'hatching_eggs', book_id: IDS.books.hatching_eggs, book_name: BOOK_NAMES.hatching_eggs, currencies: ['IQD', 'USD'] },
  currency: 'USD',
  registered: true,
  today: TODAY,
  from: null,
  summary: { debit: '2800.00', credit: '500.00', balance: '2300.00', pending: 0, pending_qty: { egg: 0, chick: 0, kg: '0', bag: 0 }, converted: '2628000', unrated: 2, opening_exists: true },
  brought_forward: null,
  rows: [
    { ...baseRow, n: 1, key: `x:${IDS.fx.opening}`, on_date: '2026-11-25', source: 'entry', entry_id: IDS.fx.opening, kind: 'opening', debit: '1000.00', balance: '1000.00' },
    { ...baseRow, n: 2, key: `x:${IDS.fx.l4}`, on_date: '2026-12-01', source: 'entry', entry_id: IDS.fx.l4, kind: 'line', doc_kind: 'account_line', doc_id: IDS.lines.l4, debit: '1800.00', balance: '2800.00', rate: 1460, converted: '2628000', line: LINE_L4 },
    {
      ...baseRow,
      n: 3,
      key: `x:${IDS.fx.payment}`,
      on_date: '2026-12-03',
      source: 'entry',
      entry_id: IDS.fx.payment,
      kind: 'payment',
      doc_no: 'UR-2026-0001',
      credit: '500.00',
      balance: '2300.00',
      voucher: { entry_id: IDS.fx.payment, doc_no: 'UR-2026-0001', box: { id: IDS.fxBox, name: 'صندوق الدولار' } },
    },
  ],
};

// ── ورقة مواد العلف بالدينار: شراء بالأكياس دخل المخزن، ودفع، وسطر بالكيلو بلا مخزن يومه في فترة مقفلة؛ بلا رصيد سابق ──────────────────────────

export const LINE_L6 = {
  ...baseLine,
  id: IDS.lines.l6,
  direction: -1,
  qty: 20,
  qty_unit: 'bag',
  price: 125000,
  price_unit: 'bag',
  amount: '2500000',
  item: { id: IDS.items.corn, name: 'ذرة صفراء', base_unit: 'kg' },
  store: true,
  receipt: { id: IDS.receipts.r1, doc_no: 'GR-2026-0007', status: 'posted', warehouse_name: 'مخزن المواد', stock_value: '2500000' },
  note: 'وصل رقم 55',
  on_date: '2026-12-02',
  priced_on: '2026-12-02',
};
export const LINE_L7 = {
  ...baseLine,
  id: IDS.lines.l7,
  direction: -1,
  qty: 1000,
  qty_unit: 'kg',
  price: 300,
  price_unit: 'kg',
  amount: '300000',
  item: { id: IDS.items.soy, name: 'كسبة صويا', base_unit: 'kg' },
  on_date: '2026-12-04',
  priced_on: '2026-12-04',
  can_void: false,
  void_block: 'period_locked',
};

export const SHEET_FEED = {
  party: { id: IDS.noor, name: 'معمل النور', phone: null, archived: false },
  section: { code: 'feed', book_id: IDS.books.feed, book_name: BOOK_NAMES.feed, currencies: ['IQD'] },
  currency: 'IQD',
  registered: true,
  today: TODAY,
  from: null,
  summary: { debit: '1000000', credit: '2800000', balance: '-1800000', pending: 0, pending_qty: { egg: 0, chick: 0, kg: '0', bag: 0 }, converted: null, unrated: 0, opening_exists: false },
  brought_forward: null,
  rows: [
    { ...baseRow, n: 1, key: `e:${IDS.feedEntries.purchase}`, on_date: '2026-12-02', source: 'entry', entry_id: IDS.feedEntries.purchase, kind: 'purchase', doc_kind: 'receipt', doc_id: IDS.receipts.r1, doc_no: 'GR-2026-0007', credit: '2500000', balance: '-2500000', line: LINE_L6 },
    {
      ...baseRow,
      n: 2,
      key: `e:${IDS.feedEntries.payout}`,
      on_date: '2026-12-03',
      source: 'entry',
      entry_id: IDS.feedEntries.payout,
      kind: 'payout',
      doc_no: 'PY-2026-0004',
      debit: '1000000',
      balance: '-1500000',
      voucher: { entry_id: IDS.feedEntries.payout, doc_no: 'PY-2026-0004', box: CASH_BOX },
    },
    { ...baseRow, n: 3, key: `e:${IDS.feedEntries.l7}`, on_date: '2026-12-04', source: 'entry', entry_id: IDS.feedEntries.l7, kind: 'bill', doc_kind: 'account_line', doc_id: IDS.lines.l7, credit: '300000', balance: '-1800000', line: LINE_L7 },
  ],
};

/** ورقة فارغة: حساب الأفراخ لعلي بلا سطر بعد. */
export const SHEET_CHICKS = {
  party: { id: IDS.ali, name: 'علي حسين', phone: '9647701112233', archived: false },
  section: { code: 'chicks', book_id: IDS.books.chicks, book_name: BOOK_NAMES.chicks, currencies: ['IQD'] },
  currency: 'IQD',
  registered: true,
  today: TODAY,
  from: null,
  summary: { debit: '0', credit: '0', balance: '0', pending: 0, pending_qty: { egg: 0, chick: 0, kg: '0', bag: 0 }, converted: null, unrated: 0, opening_exists: false },
  brought_forward: null,
  rows: [],
};

/** ورقة الأدوية بالدولار لشركة الدواء: بلا سطر. */
export const SHEET_MEDICINE_USD = {
  party: { id: IDS.pharma, name: 'شركة الدواء', phone: null, archived: false },
  section: { code: 'medicine', book_id: IDS.books.medicine, book_name: BOOK_NAMES.medicine, currencies: ['IQD', 'USD'] },
  currency: 'USD',
  registered: true,
  today: TODAY,
  from: null,
  summary: { debit: '0.00', credit: '0.00', balance: '0.00', pending: 0, pending_qty: { egg: 0, chick: 0, kg: '0', bag: 0 }, converted: null, unrated: 0, opening_exists: false },
  brought_forward: null,
  rows: [],
};

// ── خيارات نافذة «سطر جديد» (العقد هـ٤) ─────────────────────────────────────────────────────────────────────────────────

const formOf = (section, currencies, over) => ({ section, on: TODAY, currencies, flocks: [], items: [], warehouses: [], fx_box: FX_BOX, halls_required: false, ...over });

export const FORM = {
  table_eggs: formOf('table_eggs', ['IQD'], {
    flocks: [
      { ...HALL_1, site_name: 'حقل البيض', placed_on: '2026-06-01', eggs_balance: 5400 },
      { ...HALL_2, site_name: 'حقل البيض', placed_on: '2026-07-15', eggs_balance: -30 },
    ],
    halls_required: true,
  }),
  hatching_eggs: formOf('hatching_eggs', ['IQD', 'USD'], { flocks: [{ ...HALL_3, site_name: 'حقل الأمّهات', placed_on: '2026-05-10', eggs_balance: 10000 }], halls_required: true }),
  chicks: formOf('chicks', ['IQD'], {}),
  feed: formOf('feed', ['IQD'], {
    items: [
      { id: IDS.items.corn, name: 'ذرة صفراء', kind: 'raw', base_unit: 'kg', store_ok: true },
      { id: IDS.items.premix, name: 'بريمكس', kind: 'additive', base_unit: 'pc', store_ok: false },
    ],
    warehouses: [{ id: IDS.warehouses.mill, name: 'مخزن المواد', kind: 'feed_mill' }],
  }),
  medicine: formOf('medicine', ['IQD', 'USD'], {
    items: [{ id: IDS.items.vaccine, name: 'لقاح نيوكاسل', kind: 'vaccine', base_unit: 'pc', store_ok: true }],
    warehouses: [
      { id: IDS.warehouses.pharmacy, name: 'مخزن الأدوية', kind: 'medicine' },
      { id: IDS.warehouses.field, name: 'صيدلية الحقل', kind: 'medicine' },
    ],
  }),
};

// ── كشف «صندوق الدولار» (العقد هـ٥) ────────────────────────────────────────────────────────────────────────────────────

export const FX_STATEMENT = {
  box: { id: IDS.fxBox, name: 'صندوق الدولار' },
  from: '2026-11-01',
  to: TODAY,
  opening: '0.00',
  rows: [
    { move_id: IDS.moves[0], on_date: '2026-12-03', seq: 1, kind: 'party_payment', amount: '500.00', balance: '500.00', entry: { id: IDS.fx.payment, doc_no: 'UR-2026-0001', kind: 'payment', party_id: IDS.samir, party_name: 'سمير', section: 'hatching_eggs' }, reverses: null },
    { move_id: IDS.moves[1], on_date: '2026-12-04', seq: 2, kind: 'party_payout', amount: '-376.50', balance: '123.50', entry: { id: IDS.fx.payout, doc_no: 'UP-2026-0001', kind: 'payout', party_id: IDS.pharma, party_name: 'شركة الدواء', section: 'medicine' }, reverses: null },
  ],
  closing: '123.50',
};

// ── أجوبة الكتّاب (العقد د) ────────────────────────────────────────────────────────────────────────────────────────────

/** جواب record_account_line: صفّ الورقة لهذا السطر، ورصيد الحساب بعده. */
export const lineSaved = (args, balance = '1540000') => ({
  status: 'saved',
  line: { ...baseRow, n: 8, key: `l:${args.p_id}`, on_date: args.p_on_date, source: 'line', kind: 'line', balance, pending: args.p_price === null, line: { ...baseLine, id: args.p_id, direction: args.p_direction, qty: Number(args.p_qty), qty_unit: args.p_qty_unit, on_date: args.p_on_date, price_unit: 'carton' } },
  balance,
  currency: 'IQD',
});
export const PRICED = { status: 'saved', line: SHEET_IQD.rows[4], balance: '1424000', currency: 'IQD' };
export const LINE_VOIDED = { status: 'void', line: SHEET_IQD.rows[1], balance: '100000' };
export const transferSaved = (args) => ({
  status: 'saved',
  transfer: {
    id: args.p_id,
    doc_no: 'OF-2026-0004',
    currency: 'IQD',
    amount: args.p_amount,
    on_date: args.p_on_date,
    from: { party_id: args.p_from_party, name: 'علي حسين', section: args.p_from_section },
    to: { party_id: args.p_to_party, name: 'سمير', section: args.p_to_section },
  },
});
export const TRANSFER_VOIDED = { status: 'void', transfer: { id: IDS.transfers.t1, doc_no: 'OF-2026-0003' } };
export const fxPaid = (args) => ({
  status: 'saved',
  entry: { id: args.p_id, doc_no: args.p_direction === -1 ? 'UR-2026-0002' : 'UP-2026-0002', kind: args.p_direction === -1 ? 'payment' : 'payout', amount: args.p_amount, on_date: args.p_on_date, rate: args.p_rate },
  box: { id: IDS.fxBox, name: 'صندوق الدولار', balance: '373.50' },
  balance: '2050.00',
});
export const fxOpened = (args) => ({ status: 'saved', entry: { id: args.p_id, doc_no: null, kind: 'opening', amount: args.p_amount, on_date: args.p_on_date }, balance: args.p_amount });
export const FX_VOIDED = { status: 'void', entry: { id: IDS.fx.payment, doc_no: 'UR-2026-0001' }, box: { id: IDS.fxBox, name: 'صندوق الدولار', balance: '-376.50' }, balance: '2800.00' };
export const accountOpened = (args, status = 'opened') => ({ status, account: { party_id: args.p_party, book_id: IDS.books[args.p_section], currency: args.p_currency } });
/** جواب record_opening_balance القائم (parsePosted). */
export const cashOpened = (args) => ({ id: args.p_id, kind: 'opening', doc_no: null, on_date: args.p_on_date });
