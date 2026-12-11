// المرتجع والتصحيح وتقارير المبيعات (عقد 0046 «ب»): أجوبة القاعدة الحقيقية (fixtures/sales-0046.json من supabase/tests/sale-returns.test بـ
// SALES_RETURNS_SAMPLES_OUT=1) بالمحلّلات الحقيقية من src/ محزومة بـesbuild (money-b-dom: core بديل يسجّل كلّ نداء ويجيب من الفحص).
// P الفاتورة (sale_detail): الباقي والمُرجَع لكلّ سطر بخاناتهما (المُرجَع + الباقي = السطر، كمية وأساساً ومبلغاً)، والمرتجعات وعلمها وسببها والتصحيح.
// R المرتجع: جواب الكاتب (بلا تفصيل) وتفصيله (أين ذهب ما طُرح + ما بقي رصيداً = ما طُرح من الدين)، والإلغاء، والتصحيح.
// O القائمة والتقرير: مجاميع المرتجع والصافي (الصافي = المبيعات − المرتجع)، والتجميعات السبعة بأجزائها، ومجموعها واحد في كلّها.
// K الأنواع: قيد stock_lots وstock_moves وprivate.cash_class في الهجرة = قوائم الشاشات (فنوع جديد في القاعدة لا يكسر صفحة بصمت).
// A بناء النداءات: وسائط record_sale_return وvoid_sale_return وcorrect_sale بأسمائها، وsendSale يختار النداء بالطلب، والطلب المعلَّق يحمل التصحيح.
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { bundle, clone, ROOT } from './money-b-dom.mjs';

const J = JSON.parse(readFileSync(path.join(ROOT, 'scripts', 'tests', 'fixtures', 'sales-0046.json'), 'utf8'));
const SQL = readFileSync(path.join(ROOT, 'supabase', 'migrations', '0046_sales_returns.sql'), 'utf8');

/** نصّ عشريّ بإشارته ← عدد صحيح بمقياس (مستقلّ عن مرآة الشاشة). */
function units(text, scale) {
  const negative = String(text).startsWith('-');
  const [whole, fraction = ''] = (negative ? String(text).slice(1) : String(text)).split('.');
  if (fraction.length > scale) throw new Error(`scale ${text}`);
  const value = BigInt(`${whole}${fraction.padEnd(scale, '0')}`);
  return negative ? -value : value;
}
const F = (text) => units(text, 2);

/** قائمة نصوص من قيد check (… in ('a', 'b')) باسمه في الهجرة. */
function checkList(name) {
  const at = SQL.indexOf(`add constraint ${name}`);
  if (at < 0) throw new Error(`no ${name}`);
  const body = SQL.slice(at, SQL.indexOf('));', at));
  return [...body.matchAll(/'([a-z_]+)'/gu)].map((match) => match[1]);
}

export default async function (t) {
  const m = await bundle([
    "export * as sales from './src/lib/repo/sales.ts';",
    "export * as purchases from './src/lib/repo/purchases.ts';",
    "export * as statement from './src/lib/repo/statement.ts';",
    "export * as money from './src/lib/repo/money.ts';",
    "export * as inventory from './src/lib/repo/inventory.ts';",
    "export { KEPT_READERS } from './src/lib/repo/keptLists.ts';",
    "export { splitReturn } from './src/domain/saleReturn.ts';",
  ]);
  const { sales: S, purchases: P, statement: ST, money: MO, inventory: INV } = m;

  // ── P الفاتورة ──────────────────────────────────────────────────────────────────────────────────────────────
  for (const [name, raw] of Object.entries(J.sale_detail)) {
    const invoice = S.parseSaleInvoice(raw);
    for (const [index, line] of invoice.lines.entries()) {
      const at = `sale_detail.${name} السطر ${index + 1}`;
      const real = raw.lines[index];
      t.eq(line.returnedUnitQty + line.left.unitQty, line.unitQty, `${at}: المُرجَع + الباقي = الكمية بوحدة السطر`);
      t.eq(line.returnedQtyBase + line.left.qtyBase, line.qty, `${at}: المُرجَع + الباقي = الكمية بالأساس`);
      t.eq(line.returnedAmount + line.left.net, line.net, `${at}: المُرجَع + الباقي = صافي السطر`);
      t.eq(line.left.cost, F(real.left.cost.money.cost), `${at}: كلفة الباقي من left.cost.money.cost`);
      t.eq(line.factor, units(real.unit_factor, 6), `${at}: المعامل بستّ مراتب`);
      t.eq(line.itemArchived, real.item_archived, `${at}: المادّة مؤرشفة`);
      t.eq(line.unitId, real.unit_id, `${at}: معرّف وحدة السطر (null لوحدة الأساس) للتصحيح`);
      // الباقي كلّه بالمرآة = الباقي بالضبط (المبلغ والأساس والكلفة)، كما يكتبه الخادم حين يُرجَع كلّه.
      if (line.left.unitQty > 0n) {
        const all = m.splitReturn(line.left.unitQty, line.factor, line.left, line.baseUnit === 'pc');
        t.same(all, { ok: true, qtyBase: line.left.qtyBase, amount: line.left.net, cost: line.left.cost, rest: true }, `${at}: «الكلّ» بالمرآة = الباقي`);
      }
    }
    t.eq(invoice.returnedTotal, F(raw.returned_total), `sale_detail.${name}: مجموع المرتجع`);
    t.eq(
      invoice.returnedTotal,
      invoice.returns.filter((entry) => entry.status === 'posted').reduce((sum, entry) => sum + entry.total, 0n),
      `sale_detail.${name}: مجموع المرتجع = المرحَّل من مرتجعاتها`,
    );
    t.eq(invoice.canReturn, raw.can_return, `sale_detail.${name}: can_return`);
    t.eq(invoice.returnBlock, raw.return_block, `sale_detail.${name}: return_block`);
    t.eq(invoice.canReturn, invoice.returnBlock === null, `sale_detail.${name}: يُرجَع منها ⟺ بلا سبب`);
  }
  const partial = S.parseSaleInvoice(J.sale_detail.partial);
  t.same(
    partial.returns.map((entry) => [entry.docNo, entry.status, entry.total, entry.refunded, entry.returnedOn]),
    [['SR-2026-0005', 'posted', 6000_00n, 3500_00n, '2026-12-09']],
    'partial: مرتجعها برقمه وحالته ومبلغه وما رُدّ منه ويومه',
  );
  t.eq(partial.voidBlock, 'has_returns', 'partial: لا تُلغى وعليها مرتجع');
  t.same(partial.lines[0].left, { unitQty: 10_000n, qtyBase: 10_000n, net: 6000_00n, cost: 5500_03n }, 'partial: الباقي بخاناته');
  const full = S.parseSaleInvoice(J.sale_detail.fully_returned);
  t.ok(full.lines.every((line) => line.left.unitQty === 0n && line.left.net === 0n), 'fully_returned: لا باقي في أيّ سطر');
  t.eq(full.returnBlock, 'nothing_left', 'fully_returned: nothing_left');
  t.same(S.parseSaleInvoice(J.sale_detail.corrected_old).correctedBy, { id: J.sale_detail.corrected_old.corrected_by.id, docNo: 'FD-2026-0013' }, 'corrected_old: صُحّحت بالفاتورة');
  t.same(S.parseSaleInvoice(J.sale_detail.corrected_new).corrects, { id: J.sale_detail.corrected_new.corrects.id, docNo: 'FD-2026-0011' }, 'corrected_new: تصحيح للفاتورة');
  t.eq(S.parseSaleInvoice(J.sale_detail.archived_item).returnBlock, 'item_archived', 'archived_item: item_archived');
  t.eq(S.parseSaleInvoice(J.sale_detail.archived_store).returnBlock, 'warehouse_archived', 'archived_store: warehouse_archived');
  // قاعدة قبل 0046: لا خانة جديدة، فلا مرتجع ممكن والباقي السطر كلّه.
  const before = clone(J.sale_detail.fresh);
  for (const key of ['returns', 'returned_total', 'can_return', 'return_block', 'corrects', 'corrected_by']) delete before[key];
  for (const line of before.lines) for (const key of ['returned_unit_qty', 'returned_qty_base', 'returned_amount', 'left', 'item_archived']) delete line[key];
  const old = S.parseSaleInvoice(before);
  t.same([old.canReturn, old.returnBlock, old.returns.length, old.returnedTotal, old.corrects, old.correctedBy], [false, null, 0, 0n, null, null], 'قبل 0046: لا مرتجع ولا تصحيح');
  t.ok(old.lines.every((line) => line.left.unitQty === line.unitQty && line.left.net === line.net && line.returnedAmount === 0n), 'قبل 0046: الباقي السطر كلّه');
  const strange = clone(J.sale_detail.partial);
  strange.return_block = 'something_else';
  t.throws(() => S.parseSaleInvoice(strange), 'سبب مرتجع غريب خطأ شكل', /return_block/u);

  // ── R المرتجع ───────────────────────────────────────────────────────────────────────────────────────────────
  for (const [name, raw] of Object.entries(J.record_sale_return)) {
    const doc = S.parseSaleReturn(raw);
    t.eq(doc.detail, null, `record_sale_return.${name}: جواب الكاتب بلا تفصيل`);
    t.eq(doc.credited, doc.total - doc.refunded, `record_sale_return.${name}: المطروح = المبلغ − المردود`);
    t.eq(doc.lines.reduce((sum, line) => sum + line.amount, 0n), doc.total, `record_sale_return.${name}: مجموع السطور = المبلغ`);
    t.eq(doc.refunds.filter((leg) => !leg.reversed).reduce((sum, leg) => sum + leg.amount, 0n), doc.refunded, `record_sale_return.${name}: مجموع السيقان الحيّة = المردود`);
    t.ok(/^SR-\d{4}-\d{4}$/u.test(doc.docNo), `record_sale_return.${name}: رقم SR`);
  }
  t.eq(S.parseSaleReturn(J.record_sale_return.walk_in).walkIn, true, 'walk_in: زبون نقديّ');
  t.eq(S.parseSaleReturn(J.record_sale_return.walk_in).refunded, S.parseSaleReturn(J.record_sale_return.walk_in).total, 'walk_in: يُردّ كلّه');
  for (const [name, raw] of Object.entries(J.sale_return_detail)) {
    const doc = S.parseSaleReturn(raw);
    t.ok(doc.detail !== null, `sale_return_detail.${name}: بتفصيله`);
    if (!doc.detail) continue;
    t.eq(doc.detail.canVoid, raw.can_void, `sale_return_detail.${name}: can_void`);
    t.eq(doc.detail.voidBlock, raw.void_block, `sale_return_detail.${name}: void_block`);
    if (doc.status === 'posted') {
      t.eq(doc.detail.applied.reduce((sum, row) => sum + row.amount, 0n) + doc.detail.leftCredit, doc.credited, `sale_return_detail.${name}: ما وُزّع + الباقي رصيداً = المطروح`);
    } else {
      t.same([doc.detail.applied.length, doc.detail.leftCredit], [0, 0n], `sale_return_detail.${name}: الملغى بلا توزيع ولا رصيد`);
    }
  }
  const two = S.parseSaleReturn(J.sale_return_detail.two_boxes);
  t.same(
    two.detail?.applied.map((row) => [row.kind, row.docKind, row.docNo, row.onDate, row.amount]),
    [['invoice', 'sale', 'FD-2026-0001', '2026-12-08', 55877_00n]],
    'two_boxes: ما طُرح ذهب لفاتورته',
  );
  t.same(two.refunds.map((leg) => [leg.legNo, leg.cashAccountName, leg.amount, leg.reversed]), [[1, 'الصندوق', 10000_00n, false], [2, 'المصرف', 5000_00n, false]], 'two_boxes: ساقان حيّتان بصندوقيهما');
  const walkVoided = S.parseSaleReturn(J.sale_return_detail.walk_in_voided);
  t.same([walkVoided.status, walkVoided.refunds.length > 0 && walkVoided.refunds.every((leg) => leg.reversed), walkVoided.refunded], ['void', true, walkVoided.total],
    'walk_in_voided: سيقان النقديّ أُعيدت بإلغائه، والمردود ما رُدّ يوم رُحّل (مراجعة 0046 DB-P2)');
  const noFlag = clone(J.sale_return_detail.two_boxes);
  delete noFlag.refunds[0].reversed;
  t.throws(() => S.parseSaleReturn(noFlag), 'ساق بلا reversed خطأ شكل', /reversed/u);
  t.same(two.lines.map((line) => [line.itemName, line.unitLabel, line.unitQty, line.qtyBase, line.factor]), [['علف بادئ', 'كيس 50 كغم', 2_000n, 100_000n, 50_000_000n], ['علف نامي', null, 3_000n, 3_000n, 1_000_000n]], 'two_boxes: السطور بوحداتها (الأساس بلا اسم)');
  t.eq(S.parseSaleReturn(J.sale_return_detail.surplus).detail?.leftCredit, 3000_00n, 'surplus: الفائض رصيد للزبون');
  t.eq(S.parseSaleReturn(J.sale_return_detail.spread).detail?.applied.length, 2, 'spread: على فاتورتين');
  t.same(
    Object.fromEntries(Object.entries(J.void_sale_return).map(([name, raw]) => {
      const voided = S.parseVoidedSaleReturn(raw);
      return [name, [voided.docNo, voided.refundKept, voided.refundBack]];
    })),
    { named: ['SR-2026-0001', 0n, 0n], walk_in: ['SR-2026-0008', 0n, 4500_00n] },
    'void_sale_return: الرقم وما يبقى على الزبون وما رجع للصندوق',
  );
  t.throws(() => S.parseVoidedSaleReturn({ ...J.void_sale_return.named, status: 'posted' }), 'إلغاء بحالة غير void خطأ شكل', /status/u);
  for (const [name, raw] of Object.entries(J.correct_sale)) {
    const corrected = S.parseCorrectedSale(raw);
    t.ok(corrected.old.docNo !== corrected.sale.docNo && corrected.old.id === raw.old.id, `correct_sale.${name}: القديمة والجديدة`);
    t.eq(corrected.sale.total, F(raw.sale.total), `correct_sale.${name}: مبلغ الجديدة`);
  }

  // ── O القائمة والتقرير ─────────────────────────────────────────────────────────────────────────────────────────
  const overview = P.parseSalesOverview(J.sales_overview.owner);
  const raw = J.sales_overview.owner.totals;
  t.same(
    overview.totals.returns,
    { count: raw.returns.count, voided: raw.returns.voided, amount: F(raw.returns.money.amount), refunded: F(raw.returns.money.refunded), cost: F(raw.returns.cost.money.cost) },
    'sales_overview: مجاميع المرتجع',
  );
  t.eq(overview.totals.net?.revenue, overview.totals.money.revenue - overview.totals.returns.amount, 'sales_overview: الصافي = المبيعات − المرتجع');
  t.eq(overview.totals.net?.cost?.cost, F(raw.net.cost.money.cost), 'sales_overview: كلفة الصافي');
  t.eq(overview.returns.length, J.sales_overview.owner.returns.length, 'sales_overview: كلّ مرتجعات المدّة');
  t.ok(overview.returns.length > 0 && overview.returnsMore === false, 'sales_overview: مرتجعات بلا «المزيد»');
  t.eq(overview.returns.filter((row) => row.status === 'posted').length, overview.totals.returns.count, 'sales_overview: المرحَّل منها = العدد');
  t.eq(
    overview.returns.filter((row) => row.status === 'posted').reduce((sum, row) => sum + row.total, 0n),
    overview.totals.returns.amount,
    'sales_overview: مجموع المرحَّل = مبلغ المرتجع',
  );
  t.ok(overview.rows.every((row) => row.returned !== null) && overview.rows.some((row) => row.hasReturns), 'sales_overview: كلّ فاتورة بما رجع منها');
  const before46 = clone(J.sales_overview.owner);
  delete before46.returns;
  delete before46.returns_more;
  delete before46.totals.returns;
  delete before46.totals.net;
  for (const row of before46.rows) {
    delete row.returned;
    delete row.has_returns;
  }
  const oldList = P.parseSalesOverview(before46);
  t.same([oldList.totals.returns, oldList.totals.net, oldList.returns.length, oldList.rows[0].returned, oldList.rows[0].hasReturns], [null, null, 0, null, false], 'قائمة قبل 0046: بلا مرتجع');
  const totals = new Set();
  for (const group of P.SALES_GROUPS) {
    const report = P.parseSalesReport(J.sales_report[group]);
    t.eq(report.group, group, `sales_report.${group}: التجميع`);
    t.ok(report.rows.length > 0, `sales_report.${group}: صفوف`);
    for (const row of [...report.rows, report.totals]) {
      t.eq(row.revenue, row.parts.sales - row.parts.returns, `sales_report.${group} «${row.label ?? 'المجموع'}»: الصافي = المبيعات − المرتجع`);
    }
    t.eq(report.rows.reduce((sum, row) => sum + row.revenue, 0n), report.totals.revenue, `sales_report.${group}: مجموع الصفوف = المجموع`);
    totals.add(`${report.totals.count}:${report.totals.revenue}:${report.totals.parts.discount}:${report.totals.cost?.cost}`);
  }
  t.eq(totals.size, 1, 'sales_report: المجموع واحد في التجميعات السبعة');
  t.ok(P.parseSalesReport(J.sales_report.day).rows.some((row) => row.revenue < 0n), 'sales_report.day: يوم مرتجعه أكبر من بيعه صافيه سالب');
  const oldReport = clone(J.sales_report.party);
  for (const row of [...oldReport.rows, oldReport.totals]) {
    delete row.money.sales;
    delete row.money.returns;
    delete row.money.discount;
  }
  t.ok(P.parseSalesReport(oldReport).totals.parts === null, 'تقرير قبل 0046: بلا أجزاء');

  // ── الكشف والصندوق ودفتر المادّة ───────────────────────────────────────────────────────────────────────────────
  const entry = ST.parseDetail(J.entry_detail.sale_return);
  t.same(
    [entry.type, entry.docNo, entry.sale.docNo, entry.total, entry.refunded, entry.lines.map((line) => [line.itemName, line.unitQty, line.unitLabel, line.amount])],
    ['sale_return', 'SR-2026-0003', 'FD-2026-0001', 70877_00n, 15000_00n, [['علف بادئ', 2_000n, 'كيس 50 كغم', 68698_00n], ['علف نامي', 3_000n, 'kg', 2179_00n]]],
    'entry_detail: قيد المرتجع بسطوره',
  );
  const refund = ST.parseDetail(J.entry_detail.sale_refund);
  t.same([refund.type, refund.docNo, refund.sale.docNo, refund.legNo, refund.account?.name], ['sale_refund', 'SR-2026-0003', 'FD-2026-0001', 2, 'المصرف'], 'entry_detail: ساق الردّ بصندوقها');
  const moves = MO.parseMoneyMoves(J.money_moves.sale_refund);
  // الردّ خارج من الصندوق، وإلغاء مرتجع النقديّ يعيده (وارد بعكسه).
  t.same(
    moves.rows.map((row) => [row.cls, row.inflow, row.outflow, row.reverses !== null]),
    J.money_moves.sale_refund.rows.map((row) => ['sale_refund', F(row.inflow), F(row.outflow), row.reverses !== null]),
    'money_moves: حركات «ردّ مرتجع» بوجهيها',
  );
  const ledger = P.parseItemLedger(J.item_ledger.starter);
  const returnsInLedger = ledger.rows.filter((row) => row.kind === 'sale_return');
  t.same(
    returnsInLedger.map((row) => [row.doc, row.in, row.out, row.reversal, row.voided, row.ofSale?.docNo]),
    [['SR-2026-0001', 50_000n, null, false, true, 'FD-2026-0001'], ['SR-2026-0002', 50_000n, null, false, false, 'FD-2026-0001'], ['SR-2026-0001', null, 50_000n, true, false, 'FD-2026-0001'], ['SR-2026-0003', 100_000n, null, false, false, 'FD-2026-0001']],
    'item_ledger: المرتجع وارد بفاتورته، والملغى سطران',
  );
  t.ok(ledger.rows.filter((row) => row.kind !== 'sale_return').every((row) => row.ofSale === null), 'item_ledger: of_sale للمرتجع وحده');

  // ── K الأنواع من قيود الهجرة ─────────────────────────────────────────────────────────────────────────────────────
  t.same([...INV.SOURCE_KINDS].sort(), checkList('stock_lots_source_kind_check').sort(), 'مصادر الدفعة = قيد stock_lots');
  const docKinds = checkList('stock_moves_doc_kind_check').filter((kind) => kind !== 'receipt_revalue');
  t.same([...P.LEDGER_KINDS].sort(), docKinds.sort(), 'أنواع دفتر المادّة = قيد stock_moves (بلا تصحيح السعر: كميته صفر)');
  const cashBody = SQL.slice(SQL.indexOf('create or replace function private.cash_class('), SQL.indexOf('$$;', SQL.indexOf('create or replace function private.cash_class(')));
  const classes = [...new Set([...cashBody.matchAll(/then '([a-z_]+)'|else '([a-z_]+)'/gu)].map((match) => match[1] ?? match[2]))];
  t.same([...MO.MONEY_CLASSES].sort(), classes.sort(), 'أصناف الحركة النقدية = private.cash_class');
  const rank = SQL.match(/array_position\(array\[([^\]]+)\]::text\[\], p_class\)/u);
  t.same([...MO.MONEY_CLASSES], [...rank[1].matchAll(/'([a-z_]+)'/gu)].map((match) => match[1]), 'ترتيب الأصناف = private.cash_class_rank');
  t.ok(m.KEPT_READERS.includes('sale_return_detail'), 'sale_return_detail في نسخ الجهاز');

  // ── A بناء النداءات ────────────────────────────────────────────────────────────────────────────────────────────
  const calls = [];
  globalThis.__mb = { rpc: async (fn, args) => {
    calls.push([fn, args]);
    if (fn === 'record_sale_return') return J.record_sale_return.named_partial;
    if (fn === 'void_sale_return') return J.void_sale_return.named;
    if (fn === 'correct_sale') return J.correct_sale.named;
    if (fn === 'record_sale_v2') return J.correct_sale.named.sale;
    if (fn === 'sale_return_detail') return J.sale_return_detail.two_boxes;
    throw new Error(`unexpected ${fn}`);
  } };
  try {
    await S.recordSaleReturn({
      clientRef: 'ref-1', returnId: 'ret-1', saleId: 'sale-1', returnedOn: '2026-12-11', note: 'كيس ممزّق',
      lines: [{ id: 'l-1', saleLineId: 'sl-1', qty: 2_500n, amount: 20000_00n, left: 10_000n }, { id: 'l-2', saleLineId: 'sl-2', qty: 1_000n, amount: 600_00n }],
      refunds: [{ id: 'g-1', cashAccountId: 'box-1', amount: 5000_00n }],
    });
    t.same(calls.at(-1), ['record_sale_return', {
      p_client_ref: 'ref-1', p_return_id: 'ret-1', p_sale_id: 'sale-1', p_returned_on: '2026-12-11',
      p_lines: [{ id: 'l-1', sale_line_id: 'sl-1', qty: '2.500', amount: '20000', left: '10.000' }, { id: 'l-2', sale_line_id: 'sl-2', qty: '1.000', amount: '600' }],
      p_refunds: [{ id: 'g-1', cash_account_id: 'box-1', amount: '5000' }],
      p_note: 'كيس ممزّق',
    }], 'record_sale_return: الوسائط بأسماء العقد، والباقي المرئيّ left حين تعرفه الشاشة (مراجعة 0046 DB-C4)');
    await S.voidSaleReturn('ref-2', 'ret-1', 'خطأ');
    t.same(calls.at(-1), ['void_sale_return', { p_return_id: 'ret-1', p_reason: 'خطأ', p_client_ref: 'ref-2' }], 'void_sale_return: الوسائط');
    await S.loadSaleReturn('ret-9');
    t.same(calls.at(-1), ['sale_return_detail', { p_return: 'ret-9' }], 'sale_return_detail: الوسيط');
    const request = {
      clientRef: 'ref-3', saleId: 'sale-new', warehouseId: 'wh-1', partyId: 'party-1', soldOn: '2026-12-10', invoiceDiscount: 0n, note: null,
      lines: [{ lineId: 'ln-1', itemId: 'it-1', unitId: null, qty: 100_000n, unitPrice: 680_00n, discount: 0n }],
      payments: [],
    };
    await S.sendSale(request);
    t.eq(calls.at(-1)[0], 'record_sale_v2', 'sendSale بلا تصحيح: record_sale_v2');
    const plain = calls.at(-1)[1];
    await S.sendSale({ ...request, correct: { oldSaleId: 'sale-old', oldDocNo: 'FD-2026-0011', reason: 'السعر' } });
    const [fn, args] = calls.at(-1);
    t.eq(fn, 'correct_sale', 'sendSale بتصحيح: correct_sale');
    t.same(args, { p_client_ref: 'ref-3', p_old_sale: 'sale-old', p_reason: 'السعر', ...Object.fromEntries(Object.entries(plain).filter(([key]) => key !== 'p_client_ref')) }, 'correct_sale: القديمة والسبب ثمّ وسائط الفاتورة نفسها');
    t.ok(!('oldDocNo' in args) && !JSON.stringify(args).includes('FD-2026-0011'), 'correct_sale: رقم القديمة للعرض وحده');
  } finally {
    delete globalThis.__mb;
  }
  const pending = { request: { clientRef: 'r', saleId: 's', warehouseId: 'w', partyId: 'p', soldOn: '2026-12-10', invoiceDiscount: 0n, note: null, payments: [], lines: [{ lineId: 'l', itemId: 'i', unitId: null, qty: 1_000n, unitPrice: 100_00n, discount: 0n }], correct: { oldSaleId: 'o', oldDocNo: 'FD-1', reason: null } }, summary: { warehouseName: 'م', partyName: 'ج', lines: [{ name: 'ع', qty: '1' }], total: 100_00n, paid: 0n } };
  t.same(S.decodePending(S.encodePending(pending))?.request.correct, { oldSaleId: 'o', oldDocNo: 'FD-1', reason: null }, 'الطلب المعلَّق يحمل التصحيح');
  const broken = clone(JSON.parse(S.encodePending(pending)));
  delete broken.request.correct.oldDocNo;
  t.eq(S.decodePending(JSON.stringify(broken)), null, 'تصحيح ناقص في التخزين: لا طلب يُستعاد');
}
