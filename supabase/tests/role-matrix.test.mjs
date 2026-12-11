// مصفوفة الأدوار (FOUNDATION ٨٦٥ role-matrix-check، الخطّة §2.12): كل دالّة بقائمة السماح تننادى بكل دور من الثمانية بدور
// authenticated حقيقي، ونتيجة كل خانة مكتوبة. «الكلّ مثل المالك بكلّ شيء» (كلمة المالك 2026-11-21، 0034): كلّ دور ينجح بكلّ دالّة
// بنتيجة المالك نفسها (ضابط إيجابي بكل خانة)، وأعضاء محصورون بنطاق (الأمين بالمخزن العامّ، وعامل القاعة بحقول اللحم، ومشغّل المعمل
// بوحدته) يرون المنشأة كلّها؛ وإدارة الأعضاء (members.manage) وحدها للمالك وغيره forbidden. ومن ليس عضواً (بلا منشأة، أو مؤرشَف) لا
// يرى ولا يفعل شيئاً، وشيء منشأة أخرى خارج النطاق لكلّ دور. دالّة جديدة بقائمة السماح بلا صفّ هنا تفشّل الفحص.
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadSrc } from '../../scripts/tests/load-src.mjs';
import { ROLES, sessionOf } from './db.mjs';

const DIR = path.dirname(fileURLToPath(import.meta.url));
const ALLOWLIST = JSON.parse(readFileSync(path.join(DIR, 'allowlist.json'), 'utf8'));
const CLASSES = JSON.parse(readFileSync(path.join(DIR, 'classes.json'), 'utf8'));

const id = (n) => `90000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const phone = (n) => `96477050000${String(n).padStart(2, '0')}`;
const local = (canonical) => `0${canonical.slice(3)}`;
const USERS = Object.fromEntries(ROLES.map((role, i) => [role, id(i + 1)]));
const SPARE = { guest: id(20), pending: id(21) };

const all = (outcome) => Object.fromEntries(ROLES.map((role) => [role, outcome]));
const only = (allowed, yes = 'ok', no = 'forbidden') => Object.fromEntries(ROLES.map((role) => [role, allowed.includes(role) ? yes : no]));

export default async function (t, db) {
  const { can } = await loadSrc('src/domain/permissions.ts');
  for (const [i, role] of ROLES.entries()) {
    await db.admin('insert into auth.users (id, phone, phone_confirmed_at) values ($1, $2, now())', [USERS[role], phone(i + 1)]);
  }
  await db.admin('insert into auth.users (id, phone, phone_confirmed_at) values ($1, $2, now()), ($3, $4, now())', [SPARE.guest, phone(20), SPARE.pending, phone(21)]);
  await db.asUser(USERS.owner, (q) => q("select public.create_my_org('مزرعة المصفوفة', 'المالك')"), { commit: true });
  const org = (await db.admin('select org_id from public.members where user_id = $1', [USERS.owner])).rows[0].org_id;
  const division = async (kind) => (await db.admin('select id from public.divisions where org_id = $1 and kind = $2', [org, kind])).rows[0].id;
  const broiler = await division('broiler');
  const layer = await division('layer');
  const member = {};
  for (const [i, role] of ROLES.entries()) {
    if (role === 'owner') continue;
    const scope = role === 'hall_worker' ? [broiler] : role === 'mill_operator' ? [await division('feed_mill')] : [];
    member[role] = await db.asUser(USERS.owner, async (q) => (await q('select public.add_member($1, $2, $3, $4::uuid[]) as id', [local(phone(i + 1)), role, role, scope])).rows[0].id, { commit: true });
    await db.acceptInvite(USERS.owner, USERS[role], member[role]);
  }
  member.owner = (await db.admin('select id from public.members where user_id = $1', [USERS.owner])).rows[0].id;
  const pending = await db.asUser(USERS.owner, async (q) => (await q("select public.add_member($1, 'viewer', 'مدعوّ') as id", [local(phone(21))])).rows[0].id, { commit: true });

  // المرحلة 1 (WP2): البذور (موقع المعمل، والمخزن العام) وحقل لحم بمخزنه ومادّة، والأمين بنطاق المخزن العام بس.
  const general = await division('general');
  const millSite = (await db.admin("select s.id from public.sites s join public.divisions d on d.id = s.division_id where s.org_id = $1 and d.kind = 'feed_mill'", [org])).rows[0].id;
  const generalStore = (await db.admin("select id from public.warehouses where org_id = $1 and kind = 'general'", [org])).rows[0].id;
  const farm = await db.asUser(
    USERS.owner,
    async (q) => {
      const site = (await q("insert into public.sites (division_id, name, kind) values ($1, 'حقل الرحمة', 'farm') returning id", [broiler])).rows[0].id;
      const store = (await q("insert into public.warehouses (division_id, site_id, name, kind) values ($1, $2, 'مخزن حقل الرحمة', 'farm') returning id", [broiler, site])).rows[0].id;
      const item = (await q("insert into public.items (name, kind, base_unit) values ('ذرة صفراء', 'raw', 'kg') returning id")).rows[0].id;
      await q("select public.set_member_scopes_v2($1, '{}', '{}', array[$2]::uuid[])", [member.storekeeper, generalStore]);
      return { site, store, item };
    },
    { commit: true },
  );

  // المرحلة 1 (WP3): يوم تشغيل المعمل، وجهتان وصندوقان، وقبض وافتتاح جهة وافتتاح صندوق مثبّتة، حتى الإلغاء والإعفاء ينجحون للمسموح
  // (كل نداء بالمصفوفة بمعاملة ترجع، فنفس القيد يلغيه المالك والمدير كلّ بمعاملته).
  const feedMill = await division('feed_mill');
  const millBook = (await db.admin("select id from public.ledger_books where org_id = $1 and division_id = $2", [org, feedMill])).rows[0].id;
  const ledger = await db.asUser(
    USERS.owner,
    async (q) => {
      const one = async (sql, params) => Object.values((await q(sql, params)).rows[0])[0];
      await q('select public.set_division_go_live($1, public.app_today() - 3)', [feedMill]);
      const debtor = await one("insert into public.parties (name, phone, is_customer) values ('أبو علي', '07701112233', true) returning id");
      const fresh = await one("insert into public.parties (name, is_supplier) values ('مورّد الحبوب', true) returning id");
      const box = await one("insert into public.cash_accounts (name, kind) values ('الصندوق', 'cash') returning id");
      const bank = await one("insert into public.cash_accounts (name, kind) values ('المصرف', 'bank') returning id");
      const opening = await one("select (public.record_opening_balance(gen_random_uuid(), $1, $2, 500000, public.app_today() - 3, gen_random_uuid())) ->> 'id'", [debtor, millBook]);
      const payment = await one("select (public.record_party_payment(gen_random_uuid(), $1, $2, 100000, $3, public.app_today(), gen_random_uuid())) ->> 'id'", [debtor, millBook, box]);
      const cashOpening = await one("select (public.record_cash_opening(gen_random_uuid(), $1, 250000, public.app_today() - 3, gen_random_uuid())) ->> 'id'", [box]);
      return { debtor, fresh, box, bank, opening, payment, cashOpening };
    },
    { commit: true },
  );

  // المرحلة 1 (WP4): يوم تشغيل المخازن العامة، وافتتاحان مرحّلان بالمخزن العامّ (كاز أويل للإلغاء، وكاز أبيض للتحويل)، وتحويل مرحّل
  // للمواد الأوّلية بالمعمل، ومسوّدة تحويل بسطر ومسوّدة افتتاح بسطر (بنزين). العامّة صار بيها ترحيل، فيوم تشغيلها ثابت، وصفّ
  // set_division_go_live يجرّب حقول البيض (بلا ترحيل).
  const millRaw = (await db.admin("select id from public.warehouses where org_id = $1 and kind = 'raw'", [org])).rows[0].id;
  const stock = await db.asUser(
    USERS.owner,
    async (q) => {
      const one = async (sql, params) => Object.values((await q(sql, params)).rows[0])[0];
      await q('select public.set_division_go_live($1, public.app_today() - 3)', [general]);
      const fuel = async (name) => one("insert into public.items (name, kind, base_unit) values ($1, 'fuel', 'L') returning id", [name]);
      const diesel = await fuel('كاز أويل');
      const kerosene = await fuel('كاز أبيض');
      const petrol = await fuel('بنزين');
      const version = async (table, docId) => one(`select version from public.${table} where id = $1`, [docId]);
      const opening = async (item, qty, amount) => {
        const doc = await one('insert into public.opening_docs (warehouse_id, on_date) values ($1, public.app_today() - 3) returning id', [generalStore]);
        await q('insert into public.opening_lines (doc_id, item_id, qty_base, value) values ($1, $2, $3, $4)', [doc, item, qty, amount]);
        return doc;
      };
      const posted = await opening(diesel, 100, 80000);
      await q('select public.post_opening_stock($1, $2, gen_random_uuid())', [posted, await version('opening_docs', posted)]);
      const stocked = await opening(kerosene, 500, 375000);
      await q('select public.post_opening_stock($1, $2, gen_random_uuid())', [stocked, await version('opening_docs', stocked)]);
      const transfer = async (qty) => {
        const doc = await one('insert into public.transfers (from_warehouse_id, to_warehouse_id, moved_on) values ($1, $2, public.app_today()) returning id', [generalStore, millRaw]);
        const line = await one('insert into public.transfer_lines (doc_id, item_id, qty_in_unit) values ($1, $2, $3) returning id', [doc, kerosene, qty]);
        return { doc, line };
      };
      const moved = await transfer(100);
      await q('select public.post_transfer($1, $2, public.preview_transfer($1) ->> \'plan\', gen_random_uuid())', [moved.doc, await version('transfers', moved.doc)]);
      const draft = await transfer(50);
      const draftOpening = await opening(petrol, 10, 7500);
      return {
        diesel,
        kerosene,
        posted,
        moved: moved.doc,
        draft: draft.doc,
        draftLine: draft.line,
        draftVersion: await version('transfers', draft.doc),
        draftOpening,
        openingLine: await one('select id from public.opening_lines where doc_id = $1', [draftOpening]),
        openingVersion: await version('opening_docs', draftOpening),
      };
    },
    { commit: true },
  );

  // المرحلة 1 (WP5): تصنيف مصروف، ومصروف نقدي مرحَّل من المصرف (لإلغائه)، وزيت محرّكات بافتتاح 200 لتر بـ100,000 بالمخزن العامّ:
  // صرف مرحَّل 10 لترات (لإلغائه) ومسوّدة صرف 5 لترات، وجرد مرحَّل بنقص لتر (لإلغائه)، وجرد مسلَّم (زيت بنقص لترين وسببه، وكاز أبيض
  // بلا فرق)، ومسوّدة جرد (لتسليمها)، وكلفة زيادة على سطر الزيت المسلَّم (لتعديلها).
  const wp5 = await db.asUser(
    USERS.owner,
    async (q) => {
      const one = async (sql, params) => Object.values((await q(sql, params)).rows[0])[0];
      const version = async (table, docId) => one(`select version from public.${table} where id = $1`, [docId]);
      const category = await one("insert into public.expense_categories (name) values ('نقل') returning id");
      const expense = await one("select (public.record_expense(gen_random_uuid(), $1, $2, 1000, public.app_today(), 'cash', $3, null, null, null, null, null, null, null, gen_random_uuid())) ->> 'id'", [category, general, ledger.bank]);
      const oil = await one("insert into public.items (name, kind, base_unit) values ('زيت محرّكات', 'fuel', 'L') returning id");
      const opening = await one('insert into public.opening_docs (warehouse_id, on_date) values ($1, public.app_today() - 3) returning id', [generalStore]);
      await q('insert into public.opening_lines (doc_id, item_id, qty_base, value) values ($1, $2, 200, 100000)', [opening, oil]);
      await q('select public.post_opening_stock($1, $2, gen_random_uuid())', [opening, await version('opening_docs', opening)]);
      const use = async (qty) => {
        const doc = await one('insert into public.stock_uses (warehouse_id, category_id, used_on) values ($1, $2, public.app_today()) returning id', [generalStore, category]);
        const line = await one('insert into public.stock_use_lines (doc_id, item_id, qty_in_unit) values ($1, $2, $3) returning id', [doc, oil, qty]);
        return { doc, line };
      };
      const usePosted = await use(10);
      await q("select public.post_stock_use($1, $2, public.preview_stock_use($1) ->> 'plan', gen_random_uuid())", [usePosted.doc, await version('stock_uses', usePosted.doc)]);
      const useDraft = await use(5);
      const count = async (lines) => {
        const doc = await one('insert into public.stock_counts (warehouse_id, counted_on) values ($1, public.app_today()) returning id', [generalStore]);
        const ids = [];
        for (const [item, qty] of lines) ids.push(await one('insert into public.stock_count_lines (doc_id, item_id, counted_qty) values ($1, $2, $3) returning id', [doc, item, qty]));
        return { doc, lines: ids };
      };
      const approved = await count([[oil, 189]]);
      await q('select public.submit_count($1, $2, gen_random_uuid())', [approved.doc, await version('stock_counts', approved.doc)]);
      await q("update public.stock_count_lines set reason = 'تسرّب', reason_diff = diff, reason_expired_diff = expired_diff where doc_id = $1", [approved.doc]);
      await q("select public.post_count($1, $2, public.preview_count($1) ->> 'plan', gen_random_uuid())", [approved.doc, await version('stock_counts', approved.doc)]);
      const submitted = await count([[oil, 187], [stock.kerosene, 400]]);
      await q('select public.submit_count($1, $2, gen_random_uuid())', [submitted.doc, await version('stock_counts', submitted.doc)]);
      await q("update public.stock_count_lines set reason = 'تسرّب', reason_diff = diff, reason_expired_diff = expired_diff where id = $1", [submitted.lines[0]]);
      const cost = await one('insert into public.stock_count_line_costs (line_id, gain_unit_cost) values ($1, 500) returning id', [submitted.lines[0]]);
      const draft = await count([[oil, 189]]);
      return {
        category,
        expense,
        oil,
        usePosted: usePosted.doc,
        useDraft: useDraft.doc,
        useDraftLine: useDraft.line,
        useVersion: await version('stock_uses', useDraft.doc),
        countApproved: approved.doc,
        countSubmitted: submitted.doc,
        countSubmittedLine: submitted.lines[1],
        countSubmittedVersion: await version('stock_counts', submitted.doc),
        cost,
        countDraft: draft.doc,
        countDraftLine: draft.lines[0],
        countDraftVersion: await version('stock_counts', draft.doc),
      };
    },
    { commit: true },
  );

  // المرحلة 1 (WP6): استلام مرحَّل (لإلغائه) لذرة بمخزن المعمل بمبلغ صفر وسببه (بلا قيد ولا حركة صندوق، فما يغيّر صفوف المخزون
  // والدفاتر فوك)؛ وكاز أبيض بالمخزن العامّ من «مورّد الحبوب»: مسوّدة مسعَّرة بسطر ورأس مبالغ وتحميل من الصندوق (للترحيل والمعاينة وحذف التحميل واختيار سطوره وتعديل المبالغ)، ومسوّدة ثانية بسطر بلا مبلغ (لإدخاله وطيّ المسوّدة).
  const wp6 = await db.asUser(
    USERS.owner,
    async (q) => {
      const one = async (sql, params) => Object.values((await q(sql, params)).rows[0])[0];
      const version = async (docId) => one('select version from public.receipts where id = $1', [docId]);
      const draft = async (wh = generalStore, item = stock.kerosene) => {
        const doc = await one('insert into public.receipts (party_id, warehouse_id, received_on) values ($1, $2, public.app_today()) returning id', [ledger.fresh, wh]);
        const line = await one('insert into public.receipt_lines (doc_id, item_id, qty_in_unit) values ($1, $2, 10) returning id', [doc, item]);
        return { doc, line };
      };
      const posted = await draft(millRaw, farm.item);
      await q("insert into public.receipt_line_amounts (line_id, line_total, zero_reason) values ($1, 0, 'عيّنة مجانية')", [posted.line]);
      await q('select public.post_receipt($1, $2, gen_random_uuid())', [posted.doc, await version(posted.doc)]);
      const priced = await draft();
      const lineAmount = await one('insert into public.receipt_line_amounts (line_id, line_total) values ($1, 7500) returning id', [priced.line]);
      const amounts = await one('insert into public.receipt_amounts (doc_id, discount) values ($1, 0) returning id', [priced.doc]);
      const charge = await one("insert into public.receipt_charges (doc_id, label, amount, allocate_by, cash_account_id) values ($1, 'نقل', 500, 'value', $2) returning id", [priced.doc, ledger.box]);
      const bare = await draft();
      return {
        posted: posted.doc,
        draft: priced.doc,
        line: priced.line,
        lineAmount,
        amounts,
        charge,
        version: await version(priced.doc),
        bare: bare.doc,
        bareLine: bare.line,
        bareVersion: await version(bare.doc),
      };
    },
    { commit: true },
  );

  // المرحلة 1 (WP7): استلام مرحَّل بالمخزن العامّ بسطرين لمادّتين جديدتين (10 لترات بـ7,500 لكل وحدة): الأوّل للمرتجع (مرتجع مرحَّل
  // منه لتر بمقبول 700 لإلغائه، ومسوّدة مقبولها مكتوب للترحيل والمعاينة وتعديل المقبول وحذف السطر، ومسوّدة بسطر بلا مقبول لإدخاله
  // وطيّها، ومسوّدة فارغة لإدخال سطر)، والثاني للتصحيح (انصرف منه لتران فيصحّ، وتصحيح مرحَّل لـ7,600 لإلغائه). سطران منفصلان حتى
  // حركة التصحيح ما تقع على دفعة المرتجع بعده (فيمتنع إلغاؤه، lot_consumed).
  const wp7 = await db.asUser(
    USERS.owner,
    async (q) => {
      const one = async (sql, params) => Object.values((await q(sql, params)).rows[0])[0];
      const version = async (docId) => one('select version from public.supplier_returns where id = $1', [docId]);
      const fuelA = await one("insert into public.items (name, kind, base_unit) values ('كاز المرتجع', 'fuel', 'L') returning id");
      const fuelB = await one("insert into public.items (name, kind, base_unit) values ('كاز التصحيح', 'fuel', 'L') returning id");
      const receipt = await one('insert into public.receipts (party_id, warehouse_id, received_on) values ($1, $2, public.app_today()) returning id', [ledger.fresh, generalStore]);
      const lineA = await one('insert into public.receipt_lines (doc_id, item_id, qty_in_unit) values ($1, $2, 10) returning id', [receipt, fuelA]);
      const lineB = await one('insert into public.receipt_lines (doc_id, item_id, qty_in_unit) values ($1, $2, 10) returning id', [receipt, fuelB]);
      await q('insert into public.receipt_line_amounts (line_id, line_total) values ($1, 7500), ($2, 7500)', [lineA, lineB]);
      await q('select public.post_receipt($1, (select version from public.receipts where id = $1), gen_random_uuid())', [receipt]);
      const use = await one('insert into public.stock_uses (warehouse_id, category_id, used_on) values ($1, $2, public.app_today()) returning id', [generalStore, wp5.category]);
      await q('insert into public.stock_use_lines (doc_id, item_id, qty_in_unit) values ($1, $2, 2)', [use, fuelB]);
      await q("select public.post_stock_use($1, (select version from public.stock_uses where id = $1), public.preview_stock_use($1) ->> 'plan', gen_random_uuid())", [use]);
      const draft = async (qty) => {
        const doc = await one('insert into public.supplier_returns (receipt_id, returned_on) values ($1, public.app_today()) returning id', [receipt]);
        const line = qty === null ? null : await one('insert into public.supplier_return_lines (doc_id, receipt_line_id, qty_base) values ($1, $2, $3) returning id', [doc, lineA, qty]);
        return { doc, line };
      };
      const posted = await draft(1);
      await q('insert into public.supplier_return_line_amounts (line_id, credit_amount) values ($1, 700)', [posted.line]);
      await q("select public.post_supplier_return($1, $2, public.preview_supplier_return($1) ->> 'plan', gen_random_uuid())", [posted.doc, await version(posted.doc)]);
      const revaluation = await one("select public.post_receipt_revalue($1, 7600, public.preview_receipt_revalue($1, 7600) ->> 'plan', 'فاتورة معدّلة', gen_random_uuid()) ->> 'id'", [lineB]);
      const priced = await draft(2);
      const credit = await one('insert into public.supplier_return_line_amounts (line_id, credit_amount) values ($1, 1500) returning id', [priced.line]);
      const bare = await draft(1);
      const empty = await draft(null);
      return {
        receipt,
        fuelA,
        fuelB,
        receiptLine: lineA,
        revalueLine: lineB,
        plan7700: await one("select public.preview_receipt_revalue($1, 7700) ->> 'plan'", [lineB]),
        posted: posted.doc,
        revaluation,
        draft: priced.doc,
        line: priced.line,
        credit,
        version: await version(priced.doc),
        bare: bare.doc,
        bareLine: bare.line,
        bareVersion: await version(bare.doc),
        empty: empty.doc,
      };
    },
    { commit: true },
  );

  // 0011 (قرارات المالك 2026-10-31): تحويل مرحَّل ثم ملغى (10 لترات كاز أويل من العامّ للمواد الأوّلية، فدفعة الافتتاح ترجع كما
  // كانت بالفلس) وافتتاح مرحَّل ثم ملغى (مادّة جديدة بالعامّ، متبقّيها صفر فما تبين باللوحة ولا بالقيم)، والإلغاء مثبَّت؛ والنسخ
  // للتصحيح بكل خانة بمعاملة ترجع.
  const v11 = await db.asUser(
    USERS.owner,
    async (q) => {
      const one = async (sql, params) => Object.values((await q(sql, params)).rows[0])[0];
      const transfer = await one('insert into public.transfers (from_warehouse_id, to_warehouse_id, moved_on) values ($1, $2, public.app_today()) returning id', [generalStore, millRaw]);
      await q('insert into public.transfer_lines (doc_id, item_id, qty_in_unit) values ($1, $2, 10)', [transfer, stock.diesel]);
      await q("select public.post_transfer($1, (select version from public.transfers where id = $1), public.preview_transfer($1) ->> 'plan', gen_random_uuid())", [transfer]);
      await q("select public.void_transfer($1, 'تحويل للنسخ', gen_random_uuid())", [transfer]);
      const solar = await one("insert into public.items (name, kind, base_unit) values ('سولار النسخ', 'fuel', 'L') returning id");
      const opening = await one('insert into public.opening_docs (warehouse_id, on_date) values ($1, public.app_today() - 3) returning id', [generalStore]);
      await q('insert into public.opening_lines (doc_id, item_id, qty_base, value) values ($1, $2, 5, 4000)', [opening, solar]);
      await q('select public.post_opening_stock($1, (select version from public.opening_docs where id = $1), gen_random_uuid())', [opening]);
      await q("select public.void_opening_stock($1, 'افتتاح للنسخ', gen_random_uuid())", [opening]);
      // صرف الزيت (WP5) صار قبل جرد معتمد لنفس المادّة والمخزن بيومه، فإلغاؤه count_superseded: صفّ void_stock_use على صرف مادّة
      // بلا جرد (افتتاح بالمواد الأوّلية بقيمة صفر وسببها، فالصرف بلا مصروف وما يغيّر التقارير فوك).
      const sample = await one("insert into public.items (name, kind, base_unit) values ('زيت عيّنة', 'fuel', 'L') returning id");
      const sampleOpening = await one('insert into public.opening_docs (warehouse_id, on_date) values ($1, public.app_today() - 3) returning id', [millRaw]);
      await q("insert into public.opening_lines (doc_id, item_id, qty_base, value, zero_reason) values ($1, $2, 10, 0, 'عيّنة مجانية')", [sampleOpening, sample]);
      await q('select public.post_opening_stock($1, (select version from public.opening_docs where id = $1), gen_random_uuid())', [sampleOpening]);
      const use = await one('insert into public.stock_uses (warehouse_id, category_id, used_on) values ($1, $2, public.app_today()) returning id', [millRaw, wp5.category]);
      await q('insert into public.stock_use_lines (doc_id, item_id, qty_in_unit) values ($1, $2, 2)', [use, sample]);
      await q("select public.post_stock_use($1, (select version from public.stock_uses where id = $1), public.preview_stock_use($1) ->> 'plan', gen_random_uuid())", [use]);
      return { transfer, opening, use };
    },
    { commit: true },
  );

  // 0012 (حقول اللحم والبيض، النسخة الأولى): قاعة بفوج مفتوح (1,000 طير) وقاعة فارغة بحقل الرحمة (لحم)، بكتابة المالك ودالّته.
  const p2 = await db.asUser(
    USERS.owner,
    async (q) => {
      const one = async (sql, params) => Object.values((await q(sql, params)).rows[0])[0];
      const hall = await one("insert into public.halls (site_id, name, capacity) values ($1, 'قاعة 1', 5000) returning id", [farm.site]);
      const empty = await one("insert into public.halls (site_id, name) values ($1, 'قاعة 2') returning id", [farm.site]);
      const flock = await one("select public.open_flock($1, public.app_today() - 3, 1000, 0, null, gen_random_uuid()) ->> 'flock_id'", [hall]);
      return { hall, empty, flock };
    },
    { commit: true },
  );

  // كل صفّ: النداء ونتيجة كل دور. value: ترجع القيمة بالنتيجة (ok:<قيمة>) لدوالّ الهويّة.
  // 0015 (معمل العلف): خلطة مفعَّلة بسطر ذرة واحد لأساس 100 كغم، ونسخة مسوّدة ثانية وسطرها (للتفعيل والتعديل والحذف)،
  // وخلطة بلا نسخ (لإدراج نسخة)، ومخزون ذرة بمخزن المواد الأوّلية، ودفعة مسوّدة (للمعاينة والختم والترحيل) ودفعة مرحَّلة
  // (للبطاقة والإلغاء). كل خانة تنفَّذ بمعاملة تُرجَع، فالبذرة واحدة لكل الأدوار.
  const p3 = await db.asUser(
    USERS.owner,
    async (q) => {
      const one = async (sql, params) => Object.values((await q(sql, params)).rows[0])[0];
      const raw = await one("select id from public.warehouses where kind = 'raw'");
      const feedStore = await one("select id from public.warehouses where kind = 'feed'");
      const output = await one("insert into public.items (name, kind, base_unit) values ('علف المصفوفة', 'feed', 'kg') returning id");
      const bran = await one("insert into public.items (name, kind, base_unit) values ('نخالة المصفوفة', 'raw', 'kg') returning id");
      // مادّة المعمل لحالها: «ذرة صفراء» مال البذور لها حركات، ورصيد البداية يُرفض لمادّة متحرّكة (item_has_moves).
      const corn = await one("insert into public.items (name, kind, base_unit) values ('ذرة المعمل', 'raw', 'kg') returning id");
      const recipe = await one("insert into public.recipes (name, output_item_id) values ('خلطة المصفوفة', $1) returning id", [output]);
      const spare = await one("insert into public.recipes (name, output_item_id) values ('خلطة بلا نسخ', $1) returning id", [output]);
      const version = await one('insert into public.recipe_versions (recipe_id, basis_kg) values ($1, 100) returning id', [recipe]);
      await q("insert into public.recipe_lines (version_id, item_id, qty, unit) values ($1, $2, 100, 'kg')", [version, corn]);
      await q('select public.activate_recipe_version($1, (select version from public.recipe_versions where id = $1))', [version]);
      const draftVersion = await one('insert into public.recipe_versions (recipe_id, basis_kg) values ($1, 100) returning id', [recipe]);
      const draftLine = await one("insert into public.recipe_lines (version_id, item_id, qty, unit) values ($1, $2, 100, 'kg') returning id", [draftVersion, corn]);
      // 0016: فئتا مصروف للمعمل، ومعدّل «أجور المعمل» على النسخة المسوّدة (لتعديله وحذفه)، وسطر كلفة يدوي بالمبلغ صفر على الدفعة
      // المسوّدة (لتعديله وحذفه؛ الصفر لا يحتاج تحميلاً، فترحيل المسوّدة في خانته ينجح كما كان).
      const labor = await one("insert into public.expense_categories (name) values ('أجور المعمل') returning id");
      const transport = await one("insert into public.expense_categories (name) values ('نقل المعمل') returning id");
      const draftRate = await one('insert into public.recipe_cost_rates (version_id, category_id, amount_per_ton) values ($1, $2, 1000) returning id', [draftVersion, labor]);
      const opening = await one('insert into public.opening_docs (warehouse_id, on_date) values ($1, public.app_today() - 3) returning id', [raw]);
      await q('insert into public.opening_lines (doc_id, item_id, qty_base, value) values ($1, $2, 500, 450000)', [opening, corn]);
      await q('select public.post_opening_stock($1, (select version from public.opening_docs where id = $1), gen_random_uuid())', [opening]);
      const draftBatch = await one('select gen_random_uuid()');
      await q('select public.create_production($1, $2, 50, $3, $4, public.app_today())', [draftBatch, version, raw, feedStore]);
      const draftInput = await one('select id from public.production_inputs where batch_id = $1', [draftBatch]);
      const draftCost = await one('insert into public.production_costs (batch_id, category_id, amount) values ($1, $2, 0) returning id', [draftBatch, labor]);
      const postedBatch = await one('select gen_random_uuid()');
      await q('select public.create_production($1, $2, 50, $3, $4, public.app_today())', [postedBatch, version, raw, feedStore]);
      await q("select public.post_production($1, (select version from public.production_batches where id = $1), public.preview_production($1) ->> 'plan_token', gen_random_uuid())", [postedBatch]);
      return {
        raw,
        feedStore,
        output,
        bran,
        corn,
        recipe,
        spare,
        version,
        draftVersion,
        draftVersionNo: await one('select version from public.recipe_versions where id = $1', [draftVersion]),
        draftLine,
        draftBatch,
        draftInput,
        labor,
        transport,
        draftRate,
        draftCost,
        draftBatchVersion: await one('select version from public.production_batches where id = $1', [draftBatch]),
        postedBatch,
      };
    },
    { commit: true },
  );
  // 0019 (الصرف لفوج القاعة): مادّة علف لحالها برصيد افتتاح 100 كغم في مخزن العلف (لا تمسّ دفعة ناتج الإنتاج المرحَّل، فإلغاؤه يبقى ممكناً)،
  // وصرف 10 كغم منها لفوج قاعة 1 مثبَّت لخانة الإلغاء؛ وكلّ خانة صرف تُرجَع.
  const p19 = await db.asUser(
    USERS.owner,
    async (q) => {
      const one = async (sql, params) => Object.values((await q(sql, params)).rows[0])[0];
      const feedItem = await one("insert into public.items (name, kind, base_unit) values ('علف الصرف', 'feed', 'kg') returning id");
      const opening = await one('insert into public.opening_docs (warehouse_id, on_date) values ($1, public.app_today() - 3) returning id', [p3.feedStore]);
      await q('insert into public.opening_lines (doc_id, item_id, qty_base, value) values ($1, $2, 100, 60000)', [opening, feedItem]);
      await q('select public.post_opening_stock($1, (select version from public.opening_docs where id = $1), gen_random_uuid())', [opening]);
      const issue = await one("select public.record_flock_issue(gen_random_uuid(), gen_random_uuid(), gen_random_uuid(), $1, $2, 10, public.app_today(), null) ->> 'id'", [p2.flock, feedItem]);
      return { feedItem, issue };
    },
    { commit: true },
  );

  // 0026 (القاعات بين يديك): لقاح ND غير مربوط في جدول اللاحم بيومَي العمر 1 و2 (فوج «قاعة 1» سُكّن قبل ثلاثة أيّام بعمر صفر، فموعدا
  // اليوم 1 واليوم 2 فاتا)، وتأشير اليوم 1 (للتراجع)، وتسجيل دواء (للحذف)، ولقاح احتياط بلا استعمال (للحذف)؛ فيبقى في التذكير موعد اليوم 2.
  const p26 = await db.asUser(
    USERS.owner,
    async (q) => {
      const one = async (sql, params) => Object.values((await q(sql, params)).rows[0])[0];
      const nd = await one("select public.save_vaccine(gen_random_uuid(), 'ND', null, null) ->> 'id'");
      const spare = await one("select public.save_vaccine(gen_random_uuid(), 'احتياط', null, null) ->> 'id'");
      await q("select public.save_vaccine_program('broiler', 42, jsonb_build_array(jsonb_build_object('vaccine_id', $1::uuid, 'age_day', 1), jsonb_build_object('vaccine_id', $1::uuid, 'age_day', 2)), 0)", [nd]);
      const log = await one("select public.give_to_flocks(gen_random_uuid(), public.app_today(), jsonb_build_array(jsonb_build_object('kind', 'log', 'flock_id', $1::uuid, 'id', gen_random_uuid(), 'name', 'فيتامين', 'dose', null))) -> 'logs' -> 0 ->> 'id'", [p2.flock]);
      const mark = await one("select public.give_to_flocks(gen_random_uuid(), public.app_today(), jsonb_build_array(jsonb_build_object('kind', 'vaccination', 'flock_id', $1::uuid, 'id', gen_random_uuid(), 'vaccine_id', $2::uuid, 'age_day', 1))) -> 'vaccinations' -> 0 ->> 'id'", [p2.flock, nd]);
      return { nd, spare, log, mark };
    },
    { commit: true },
  );
  // 0028: جدول لقاحات خاصّ لـ«قاعة 2» الفارغة (ND يوم 3) لخانة حذفه؛ والقاعة بلا فوج، فلا تذكير يتغيّر.
  await db.asUser(
    USERS.owner,
    (q) => q("select public.save_hall_vaccine_program($1, 30, jsonb_build_array(jsonb_build_object('vaccine_id', $2::uuid, 'age_day', 3)), 0)", [p2.empty, p26.nd]),
    { commit: true },
  );

  // 0020 (عمليات المخزن البسيطة): مادّة بلا استعمال للحذف، وشراء كاز بلا سعر بالمخزن العامّ (10 لترات) يُسعَّر في خانته، وتحويل لترين منه إلى
  // «زيت المصفوفة» مثبَّت لخانة الإلغاء؛ وكلّ خانة تُرجَع.
  const p20 = await db.asUser(
    USERS.owner,
    async (q) => {
      const one = async (sql, params) => Object.values((await q(sql, params)).rows[0])[0];
      const fresh = await one("insert into public.items (name, kind, base_unit) values ('مادّة الحذف', 'raw', 'kg') returning id");
      const fuel = await one("insert into public.items (name, kind, base_unit) values ('كاز التسعير', 'fuel', 'L') returning id");
      const oil = await one("insert into public.items (name, kind, base_unit) values ('زيت المصفوفة', 'fuel', 'L') returning id");
      const line = await one('select gen_random_uuid()');
      await q("select public.record_purchase(gen_random_uuid(), gen_random_uuid(), $1, $2, $3, public.app_today(), 10, null, null, 'credit', null, null)", [line, fuel, ledger.fresh]);
      const conversion = await one("select public.record_conversion(gen_random_uuid(), gen_random_uuid(), $1, 2, $2, 2, public.app_today(), null, null) ->> 'id'", [fuel, oil]);
      return { fresh, fuel, oil, line, conversion };
    },
    { commit: true },
  );

  // 0021 (البيع): بيع لتر من «كاز التسعير» بـ1,000 لـ«الجهة الجديدة» بالدين من المخزن العامّ مثبَّت لخانتي الإلغاء والتفصيل؛ وكلّ خانة تُرجَع.
  const p21 = await db.asUser(
    USERS.owner,
    async (q) => {
      const one = async (sql, params) => Object.values((await q(sql, params)).rows[0])[0];
      const sale = await one("select public.record_sale(gen_random_uuid(), gen_random_uuid(), gen_random_uuid(), $1, $2, 1, 1000, public.app_today(), 'credit', null, null) ->> 'id'", [ledger.fresh, p20.fuel]);
      return { sale };
    },
    { commit: true },
  );

  // 0022 (الرصيد اليومي): تصنيف «تصنيف المصفوفة» يُملأ بـ«كاز التسعير» في خانته؛ وكلّ خانة تُرجَع.
  const p22 = await db.asUser(
    USERS.owner,
    async (q) => ({ category: Object.values((await q("insert into public.item_categories (name) values ('تصنيف المصفوفة') returning id")).rows[0])[0] }),
    { commit: true },
  );

  // 0028 (بيع الطيور وإغلاق الدورة): ثلاث قاعات جديدة في حقل الرحمة بأفواج عمرها 30 يوماً عند التسكين (فلا موعد لقاح في التذكير، و«قاعة 1» كما هي):
  // «قاعة البيع» عليها ثلاث تذاكر بمئة طير لكلّ واحدة: مكتملة فوترت لـ«تاجر المصفوفة» مقبوضةً كلّها في «صندوق الطيور» (فلا يتغيّر ما لنا عند الناس؛
  // لخانتي الإلغاء والتفصيل)، ومكتملة بلا فاتورة (لخانتي الفاتورة وشاشتها)، ومسوّدة كاملة (للإكمال والإلغاء)؛ و«قاعة الإغلاق» قائمة بلا صرف (للإغلاق
  // وفرق العدّ وشاشة الإغلاق)؛ و«قاعة النقل» أُغلقت اليوم بعد صرف 5 كغم «علف الصرف» نُقلت كلّها للدورة التالية (لإعادة الفتح ولإرجاع المنقول)؛ وكلّ خانة تُرجَع.
  const p28 = await db.asUser(
    USERS.owner,
    async (q) => {
      const one = async (sql, params) => Object.values((await q(sql, params)).rows[0])[0];
      const today = await one('select public.app_today()::text');
      const saleHall = await one("insert into public.halls (site_id, name) values ($1, 'قاعة البيع') returning id", [farm.site]);
      const saleFlock = await one("select public.open_flock($1, public.app_today() - 3, 1000, 30, null, gen_random_uuid()) ->> 'flock_id'", [saleHall]);
      const ticket = async (finish) => {
        const id = await one('select gen_random_uuid()');
        const data = { site_id: farm.site, on_date: today, method: 'scale', empty_kg: '7000', empty_with_crates: false, crate_kg: '6',
          stops: [{ id: await one('select gen_random_uuid()'), hall_id: saleHall, birds: 100, crates: 10, gross_kg: '7300', weighings: [] }] };
        await q('select public.save_weigh_ticket($1, null, $2::jsonb)', [id, JSON.stringify(data)]);
        if (finish) await q('select public.finish_weigh_ticket(gen_random_uuid(), $1, 1)', [id]);
        return id;
      };
      const trader = await one("insert into public.parties (name, is_customer) values ('تاجر المصفوفة', true) returning id");
      const birdsBox = await one("insert into public.cash_accounts (name, kind) values ('صندوق الطيور', 'cash') returning id");
      const invoiced = await ticket(true);
      const sale = await one("select public.record_bird_sale(gen_random_uuid(), gen_random_uuid(), $1, 2, $2, 2750, 0, 660000, $3, null) ->> 'id'", [invoiced, trader, birdsBox]);
      const done = await ticket(true);
      const draft = await ticket(false);
      const closeHall = await one("insert into public.halls (site_id, name) values ($1, 'قاعة الإغلاق') returning id", [farm.site]);
      const closeFlock = await one("select public.open_flock($1, public.app_today() - 3, 1000, 30, null, gen_random_uuid()) ->> 'flock_id'", [closeHall]);
      const carryHall = await one("insert into public.halls (site_id, name) values ($1, 'قاعة النقل') returning id", [farm.site]);
      const carryFlock = await one("select public.open_flock($1, public.app_today() - 3, 1000, 30, null, gen_random_uuid()) ->> 'flock_id'", [carryHall]);
      await q('select public.record_flock_issue(gen_random_uuid(), gen_random_uuid(), gen_random_uuid(), $1, $2, 5, public.app_today(), null)', [carryFlock, p19.feedItem]);
      // مراجعة 0028 C1/M1: والإغلاق يرجع «علف الإرجاع» (5 كغم) إلى «رصيد العلف» الذي جاء منه بمستند FR، فخانة إعادة الفتح تعكس إرجاعاً في مخزن
      // يُفحص نطاقه (stock_wh) لكلّ دور يملك الفعلين.
      const backItem = await one("insert into public.items (name, kind, base_unit) values ('علف الإرجاع', 'feed', 'kg') returning id");
      const backOpening = await one('insert into public.opening_docs (warehouse_id, on_date) values ($1, public.app_today() - 3) returning id', [p3.feedStore]);
      await q('insert into public.opening_lines (doc_id, item_id, qty_base, value) values ($1, $2, 20, 12000)', [backOpening, backItem]);
      await q('select public.post_opening_stock($1, (select version from public.opening_docs where id = $1), gen_random_uuid())', [backOpening]);
      await q('select public.record_flock_issue(gen_random_uuid(), gen_random_uuid(), gen_random_uuid(), $1, $2, 5, public.app_today(), $3)', [carryFlock, backItem, p3.feedStore]);
      const closed = (await q(
        "select public.close_flock(gen_random_uuid(), gen_random_uuid(), $1, public.app_today(), 1000, 0, (select jsonb_agg(jsonb_build_object('item_id', i ->> 'item_id', 'qty', i ->> 'pool_qty')) from jsonb_array_elements(public.flock_close_form($1) -> 'items') as i), 'بيعت خارج النظام', jsonb_build_array(jsonb_build_object('item_id', $2::uuid, 'qty', '5', 'action', 'carry'), jsonb_build_object('item_id', $3::uuid, 'qty', '5', 'action', 'return', 'warehouse_id', $4::uuid)), null, public.flock_close_form($1) ->> 'plan') as v",
        [carryFlock, p19.feedItem, backItem, p3.feedStore],
      )).rows[0].v;
      const closePlan = await one("select public.flock_close_form($1) ->> 'plan'", [closeFlock]);
      return { trader, saleHall, saleFlock, invoiced, sale, done, draft, closeFlock, closePlan, closeId: closed.id, carryLine: closed.lines.find((l) => l.action === 'carry').line_id };
    },
    { commit: true },
  );
  // 0035 (القاعة كالورقة): غاز مركون لـ«قاعة النقل» المغلقة اليوم (المالك من الطابور) لخانة حسمه؛ وكلّ خانة تُرجَع.
  const p35 = await db.asUser(
    USERS.owner,
    async (q) => {
      const closed = Object.values((await q('select flock_id from public.flock_closes where id = $1', [p28.closeId])).rows[0])[0];
      await q('select public.set_flock_gas($1, public.app_today(), 2, null, gen_random_uuid(), true)', [closed]);
      return { reject: Object.values((await q("select id from public.flock_day_rejects where payload ? 'gas'")).rows[0])[0] };
    },
    { commit: true },
  );
  // 0042 (قاعة البيض كورقة الإكسل): «حقل البيض» بـ«قاعة البيض» وفوج بيّاض (500 دجاجة قبل ثلاثة أيّام) بلا تسويق ولا رصيد سابق، بكتابة المالك ودالّته؛ فكلّ
  // خانة تكتب على يوم فارغ ووجبة بلا رصيد، بمعاملة تُرجَع.
  const p42 = await db.asUser(
    USERS.owner,
    async (q) => {
      const one = async (sql, params) => Object.values((await q(sql, params)).rows[0])[0];
      const site = await one("insert into public.sites (division_id, name, kind) values ($1, 'حقل البيض', 'farm') returning id", [layer]);
      const hall = await one("insert into public.halls (site_id, name) values ($1, 'قاعة البيض') returning id", [site]);
      return { flock: await one("select public.open_flock($1, public.app_today() - 3, 500, 0, null, gen_random_uuid()) ->> 'flock_id'", [hall]) };
    },
    { commit: true },
  );
  // 0044 (أقسام الحسابات كورقة المالك): «مكتب الرافدين» بحسابَي دولار (الأدوية وبيض التفقيس)، ورصيد سابق 150.50 دولاراً في الأدوية (يُلغى)،
  // وقبض 40 دولاراً منه بسعر 1,310 (صندوق الدولار +40)، ونقل 10 دولارات من الأدوية إلى بيض التفقيس (يُلغى)، وسطر أفراخ «باقٍ» بلا سعر
  // (100 فرخ، يُسعَّر ويُلغى)؛ بكتابة المالك ودوالّه ولا قيد دينار، فقرّاء الجهات والمال بالدينار كما كانت.
  const p44 = await db.asUser(
    USERS.owner,
    async (q) => {
      const one = async (sql, params) => Object.values((await q(sql, params)).rows[0])[0];
      const party = await one("insert into public.parties (name, is_customer, is_supplier) values ('مكتب الرافدين', true, true) returning id");
      await q("select public.open_account(gen_random_uuid(), $1, 'medicine', 'USD')", [party]);
      await q("select public.open_account(gen_random_uuid(), $1, 'hatching_eggs', 'USD')", [party]);
      const opening = await one("select public.record_fx_opening(gen_random_uuid(), gen_random_uuid(), $1, 'medicine', 150.5, public.app_today() - 10) -> 'entry' ->> 'id'", [party]);
      await q("select public.record_fx_payment(gen_random_uuid(), gen_random_uuid(), $1, 'medicine', -1, 40, public.app_today(), 1310)", [party]);
      const transfer = await one("select public.record_account_transfer(gen_random_uuid(), gen_random_uuid(), $1, 'medicine', $1, 'hatching_eggs', 10, public.app_today(), null, 'USD') -> 'transfer' ->> 'id'", [party]);
      const line = await one('select gen_random_uuid()');
      await q("select public.record_account_line(gen_random_uuid(), $1, $2, 'chicks', 1, public.app_today(), 100, 'chick', null, null, null, null, false, null, null, null, null, null, 'IQD')", [line, party]);
      return { party, opening, transfer, line, version: await one('select version from public.account_lines where id = $1', [line]) };
    },
    { commit: true },
  );
  // 0046 (المرتجع والتصحيح): «سولار المرتجع» بافتتاح خمسة لترات بلا قيمة في المخزن العامّ قبل ثلاثة أيّام (فصار المخزن العامّ 11 مادّة، وقيمته
  // كما هي)، وفاتورة «الجهة الجديدة» بلترين منه بلا مقابل بيومها (خارج مدّة قائمة المبيعات وتقريرها، وبلا قيد فلا يتغيّر رصيد ولا صندوق)، ومرتجع لتر منها بيومها مثبَّت لخانتي الإلغاء والتفصيل؛ وكلّ خانة تُرجَع: كلّ دور يُرجِع اللتر
  // الباقي، ويلغي المرتجع، ويصحّح فاتورة 0021 بلتر بـ1,000 بالدين.
  const p46 = await db.asUser(
    USERS.owner,
    async (q) => {
      const one = async (sql, params) => Object.values((await q(sql, params)).rows[0])[0];
      const item = await one("insert into public.items (name, kind, base_unit) values ('سولار المرتجع', 'fuel', 'L') returning id");
      const opening = await one('insert into public.opening_docs (warehouse_id, on_date) values ($1, public.app_today() - 3) returning id', [generalStore]);
      await q("insert into public.opening_lines (doc_id, item_id, qty_base, value, zero_reason) values ($1, $2, 5, 0, 'عيّنة مجانية')", [opening, item]);
      await q('select public.post_opening_stock($1, (select version from public.opening_docs where id = $1), gen_random_uuid())', [opening]);
      const sale = await one(
        "select public.record_sale_v2(gen_random_uuid(), gen_random_uuid(), $1, $2, public.app_today() - 3, jsonb_build_array(jsonb_build_object('line_id', gen_random_uuid(), 'item_id', $3::uuid, 'unit_id', null, 'qty', '2', 'unit_price', '0', 'discount', '0')), 0, '[]'::jsonb, null) ->> 'sale_id'",
        [generalStore, ledger.fresh, item],
      );
      const line = await one('select id from public.sales_lines where sale_id = $1', [sale]);
      const ret = await one(
        "select public.record_sale_return(gen_random_uuid(), gen_random_uuid(), $1, public.app_today() - 3, jsonb_build_array(jsonb_build_object('id', gen_random_uuid(), 'sale_line_id', $2::uuid, 'qty', '1', 'amount', '0')), '[]'::jsonb, null) ->> 'id'",
        [sale, line],
      );
      return { sale, line, ret };
    },
    { commit: true },
  );

  // 0045 («إشعار المساء»): مفتاح الخادم وهاتف مفعَّل لكلّ دور (ثابت)، فكلّ خانة تقرأ حال هاتفها وتعيد تفعيله وتجرّبه وتوقفه بمعاملتها؛ والمفتاح يُفرَّغ
  // بعد المصفوفة كما بعد الهجرة.
  const PUSH_KEY = `B${'M'.repeat(86)}`;
  const pushEndpoint = (role) => `https://fcm.googleapis.com/fcm/send/matrix-${role}`;
  const pushArgs = (role) => [pushEndpoint(role), `B${'N'.repeat(86)}`, 'P'.repeat(22), PUSH_KEY];
  await db.admin('select private.set_push_key($1)', [PUSH_KEY]);
  for (const role of ROLES) {
    // كلّ دور دخل فله جلسة قائمة (0045 يربط الاشتراك بجلسة الرمز، وبلاها push_no_session)، كما في الإنتاج.
    await db.admin("insert into auth.sessions (id, user_id, created_at, updated_at, aal) values ($1, $2, now(), now(), 'aal1') on conflict (id) do nothing",
      [sessionOf(USERS[role]), USERS[role]]);
    await db.asUser(USERS[role], (q) => q('select public.push_subscribe($1, $2, $3, $4)', pushArgs(role)), { commit: true });
  }

  const ROWS = {
    accept_invite_code: { sql: (role) => ["select public.accept_invite_code($1, '000000')", [member[role]]], expect: all('invite_not_found') },
    add_member: { sql: () => ["select public.add_member($1, 'viewer', 'ضيف')", [local(phone(20))]], expect: only(['owner']) },
    // الدعوة بنطاق موقع أو مخزن بنداء واحد (0005): المالك بس، مثل add_member.
    add_member_v2: { sql: () => ["select public.add_member_v2($1, 'storekeeper', 'ضيف', '{}', '{}', array[$2]::uuid[])", [local(phone(20)), generalStore]], expect: only(['owner']) },
    app_today: { sql: () => ["select public.app_today() = (now() at time zone 'Asia/Baghdad')::date as v", []], value: true, expect: all('ok:true') },
    archive_member: { sql: () => ['select public.archive_member($1)', [member.viewer]], expect: only(['owner']) },
    auth_org: { sql: () => ['select public.auth_org() = $1::uuid as v', [org]], value: true, expect: all('ok:true') },
    can: { sql: () => ["select public.can('members.manage', false) as v", []], value: true, expect: only(['owner'], 'ok:true', 'ok:false') },
    can_see_accounts: { sql: () => ['select public.can_see_accounts() as v', []], value: true, expect: all('ok:true') },
    can_see_cost: { sql: () => ['select public.can_see_cost() as v', []], value: true, expect: all('ok:true') },
    can_see_sales: { sql: () => ['select public.can_see_sales() as v', []], value: true, expect: all('ok:true') },
    create_my_org: { sql: () => ["select public.create_my_org('منشأة ثانية', 'س')", []], expect: all('already_member') },
    decline_and_block: { sql: (role) => ['select public.decline_and_block($1)', [member[role]]], expect: all('invite_not_found') },
    decline_invite: { sql: (role) => ['select public.decline_invite($1)', [member[role]]], expect: all('invite_not_found') },
    in_scope_division: { sql: () => ['select public.in_scope_division($1) as v', [broiler]], value: true, expect: all('ok:true') },
    invite_code: { sql: () => ['select length(public.invite_code($1)) as v', [pending]], value: true, expect: only(['owner'], 'ok:6') },
    leave_my_org: { sql: () => ['select public.leave_my_org()', []], expect: { ...all('ok'), owner: 'last_owner' } },
    my_workspace: { sql: () => ["select public.my_workspace() ->> 'role' as v", []], value: true, expect: Object.fromEntries(ROLES.map((role) => [role, `ok:${role}`])) },
    set_member_role: { sql: () => ["select public.set_member_role($1, 'viewer')", [member.hall_worker]], expect: only(['owner']) },
    set_member_scopes: { sql: () => ['select public.set_member_scopes($1, array[$2]::uuid[])', [member.hall_worker, layer]], expect: only(['owner']) },
    set_period_lock: { sql: () => ['select public.set_period_lock(public.app_today() - 3)', []], expect: all('ok') },
    // المرحلة 1 (WP2، §2.12): التوائم لكل عضو (read)، والنطاق بالموقع والمخزن (الأمين مخزنه بس، وعامل القاعة وحدته بس)، ويوم
    // التشغيل للمدير (opening.post، Q1)، والنطاق الجديد للمالك بس (members.manage).
    find_item_twins: { sql: () => ["select jsonb_array_length(public.find_item_twins('ذره صفراء', '{}')) as v", []], value: true, expect: all('ok:1') },
    in_scope_site: { sql: () => ['select public.in_scope_site($1) as v', [millSite]], value: true, expect: all('ok:true') },
    in_scope_wh: { sql: () => ['select public.in_scope_wh($1) as v', [generalStore]], value: true, expect: all('ok:true') },
    set_division_go_live: { sql: () => ['select public.set_division_go_live($1, public.app_today() - 1)', [layer]], expect: all('ok') },
    set_member_scopes_v2: { sql: () => ["select public.set_member_scopes_v2($1, array[$2]::uuid[], '{}', '{}')", [member.hall_worker, layer]], expect: only(['owner']) },
    // المرحلة 1 (WP3، §2.12): الافتتاح للمدير (opening.post)، والقبض والدفع والنقل والمعاينة للمحاسب والمدير (payment.post)، والتسوية
    // والإعفاء للمدير (party.adjust)، وكل إلغاء للمدير (void)، والتقارير لأدوار الحسابات (accounts.view ويّا can_see_accounts)،
    // والرئيسية لكل عضو وبطاقة الحسابات لأدوارها، والتوائم لمن يضيف جهة (party.create)، والدفتر بالنطاق (E49).
    in_scope_book: { sql: () => ['select public.in_scope_book($1) as v', [millBook]], value: true, expect: all('ok:true') },
    record_opening_balance: { sql: () => ['select public.record_opening_balance(gen_random_uuid(), $1, $2, 100000, public.app_today() - 3, gen_random_uuid())', [ledger.fresh, millBook]], expect: all('ok') },
    record_party_payment: { sql: () => ['select public.record_party_payment(gen_random_uuid(), $1, $2, 1000, $3, public.app_today(), gen_random_uuid())', [ledger.debtor, millBook, ledger.box]], expect: all('ok') },
    pay_party: { sql: () => ['select public.pay_party(gen_random_uuid(), $1, $2, 1000, $3, public.app_today(), gen_random_uuid())', [ledger.fresh, millBook, ledger.box]], expect: all('ok') },
    void_party_payment: { sql: () => ["select public.void_party_payment($1, 'قبض مكرّر', gen_random_uuid())", [ledger.payment]], expect: all('ok') },
    record_party_adjustment: { sql: () => ["select public.record_party_adjustment(gen_random_uuid(), $1, $2, 'debit', 1000, public.app_today(), 'فرق حساب', gen_random_uuid())", [ledger.debtor, millBook]], expect: all('ok') },
    forgive_debt: { sql: () => ["select public.forgive_debt(gen_random_uuid(), $1, $2, 1000, public.app_today(), 'خصم تسوية', gen_random_uuid())", [ledger.debtor, millBook]], expect: all('ok') },
    void_party_entry: { sql: () => ["select public.void_party_entry($1, 'افتتاح خاطئ', gen_random_uuid())", [ledger.opening]], expect: all('ok') },
    record_cash_opening: { sql: () => ['select public.record_cash_opening(gen_random_uuid(), $1, 100000, public.app_today() - 3, gen_random_uuid())', [ledger.bank]], expect: all('ok') },
    transfer_cash: { sql: () => ['select public.transfer_cash(gen_random_uuid(), $1, $2, 1000, public.app_today(), null, gen_random_uuid())', [ledger.box, ledger.bank]], expect: all('ok') },
    void_cash_move: { sql: () => ["select public.void_cash_move($1, 'رصيد خاطئ', gen_random_uuid())", [ledger.cashOpening]], expect: all('ok') },
    preview_party_allocation: { sql: () => ["select public.preview_party_allocation($1, $2, 'payment', 1000) -> 'money' ->> 'amount' as v", [ledger.debtor, millBook]], value: true, expect: all('ok:-1000') },
    report_accounts_summary: { sql: () => ["select public.report_accounts_summary(public.app_today() - 30, public.app_today()) -> 'project' ->> 'receivable' as v", []], value: true, expect: all('ok:400000') },
    report_party_balances: { sql: () => ["select jsonb_array_length(public.report_party_balances(public.app_today() - 30, public.app_today(), null, true, 'balance', null, null, 50) -> 'rows') as v", []], value: true, expect: all('ok:2') },
    report_party_statement: { sql: () => ["select jsonb_array_length(public.report_party_statement($1, null, public.app_today() - 30, public.app_today()) -> 'books') as v", [ledger.debtor]], value: true, expect: all('ok:1') },
    // النقد: 349,000 في «الصندوق» و660,000 مقبوضة عند بيع الطيور في «صندوق الطيور» (0028).
    report_cash_balances: { sql: () => ["select public.report_cash_balances(public.app_today() - 30, public.app_today()) -> 'total' ->> 'closing' as v", []], value: true, expect: all('ok:1009000') },
    report_cash_statement: { sql: () => ["select jsonb_array_length(public.report_cash_statement($1, public.app_today() - 30, public.app_today()) -> 'lines') as v", [ledger.box]], value: true, expect: all('ok:2') },
    home_summary: { sql: () => ["select public.home_summary() -> 'accounts' ->> 'receivable' as v", []], value: true, expect: all('ok:400000') },
    find_party_twins: { sql: () => ["select jsonb_array_length(public.find_party_twins('ابو علي', null)) as v", []], value: true, expect: all('ok:1') },
    // 0024 («المال بين يديك»): القرّاء لأدوار الحسابات (accounts.view ويّا can_see_accounts)، والباقي forbidden؛ والأرقام نفسها لكلّ دور منها.
    money_overview: { sql: () => ["select public.money_overview() -> 'debts' ->> 'receivable' as v", []], value: true, expect: all('ok:400000') },
    money_moves: { sql: () => ["select public.money_moves(public.app_today() - 30, public.app_today(), $1, null, null, null, 100) ->> 'closing' as v", [ledger.box]], value: true, expect: all('ok:350000') },
    debts_overview: { sql: () => ["select public.debts_overview('receivable', null, null, null, 'amount', null, false, null, 50) -> 'totals' ->> 'amount' as v", []], value: true, expect: all('ok:400000') },
    party_statement_v2: { sql: () => ["select jsonb_array_length(public.party_statement_v2($1, null, public.app_today() - 30, public.app_today()) -> 'books') as v", [ledger.debtor]], value: true, expect: all('ok:1') },
    voucher_detail: { sql: () => ["select public.voucher_detail($1) ->> 'type' as v", [ledger.payment]], value: true, expect: all('ok:receipt') },
    transfer_detail: { sql: () => ['select public.transfer_detail(gen_random_uuid())', []], expect: all('transfer_not_found') },
    month_summary: { sql: () => ["select public.month_summary(public.app_today()) ->> 'month' = date_trunc('month', public.app_today())::date::text as v", []], value: true, expect: all('ok:true') },
    // المرحلة 1 (WP4، §2.12): الافتتاح ومعاينته للمدير (opening.post)، والتحويل ومعاينته والطيّ وحذف السطر للأمين والمدير (transfer.post،
    // والمحاسب ممنوع)، والإلغاء للمدير (void)، وقراءات الكميات لمن المخزن بنطاقه (والباقي out_of_scope)، والقيم لأدوار الحسابات.
    post_opening_stock: { sql: () => ['select public.post_opening_stock($1, $2, gen_random_uuid())', [stock.draftOpening, stock.openingVersion]], expect: all('ok') },
    void_opening_stock: { sql: () => ["select public.void_opening_stock($1, 'افتتاح خاطئ', gen_random_uuid())", [stock.posted]], expect: all('ok') },
    preview_opening_stock: { sql: () => ["select (public.preview_opening_stock($1) -> 'money' ->> 'total')::numeric = 7500 as v", [stock.draftOpening]], value: true, expect: all('ok:true') },
    post_transfer: { sql: () => ['select public.post_transfer($1, $2, public.preview_transfer($1) ->> \'plan\', gen_random_uuid())', [stock.draft, stock.draftVersion]], expect: all('ok') },
    void_transfer: { sql: () => ["select public.void_transfer($1, 'تحويل خاطئ', gen_random_uuid())", [stock.moved]], expect: all('ok') },
    preview_transfer: { sql: () => ["select public.preview_transfer($1) ->> 'ready' as v", [stock.draft]], value: true, expect: all('ok:true') },
    discard_draft: { sql: () => ["select public.discard_draft('transfer', $1, $2) ->> 'status' as v", [stock.draft, stock.draftVersion]], value: true, expect: all('ok:void') },
    delete_draft_line: { sql: () => ["select public.delete_draft_line('transfer', $1, $2) ->> 'deleted' as v", [stock.draftLine, stock.draftVersion]], value: true, expect: all('ok:true') },
    // WP7 زاد مادّتين بالمخزن العامّ (6,750 بعد مرتجع لتر، و6,080 بعد صرف لترين وتصحيح بحصّة 80)، وجهة برصيد، وثلاث مصاريف.
    // 0014: القائمة تشمل كلّ مادّة فعّالة يستلم المخزن نوعها ولو برصيد صفر (كانت 5: من لها رصيد أو حدّ أدنى)،
    // فالمادّة التي تُضاف اليوم تظهر بقسمها اليوم. و0020 زاد مادّتي وقود («كاز التسعير» المشترى بلا سعر و«زيت المصفوفة» المحوَّل إليه) بقيمة صفر.
    stock_on_hand: { sql: () => ["select jsonb_array_length(public.stock_on_hand($1, null, 50) -> 'rows') as v", [generalStore]], value: true, expect: all('ok:11') },
    item_lots_qty: { sql: () => ["select jsonb_array_length(public.item_lots_qty($1, $2, null, 50) -> 'rows') as v", [stock.kerosene, generalStore]], value: true, expect: all('ok:1') },
    item_moves_qty: { sql: () => ["select jsonb_array_length(public.item_moves_qty($1, $2, null, 50) -> 'rows') as v", [stock.kerosene, generalStore]], value: true, expect: all('ok:2') },
    stock_values: { sql: () => ["select (select sum((r ->> 'available')::numeric) from jsonb_array_elements(public.stock_values($1, null, 50) -> 'rows') as r) = 487330 as v", [generalStore]], value: true, expect: all('ok:true') },
    stock_value_totals: { sql: () => ["select (public.stock_value_totals($1) -> 'money' ->> 'total')::numeric = 487330 as v", [generalStore]], value: true, expect: all('ok:true') },
    item_lots_value: { sql: () => ["select (public.item_lots_value($1, $2, null, 50) -> 'rows' -> 0 ->> 'value_left')::numeric = 300000 as v", [stock.kerosene, generalStore]], value: true, expect: all('ok:true') },
    // علامة «مؤرشف وعليه رصيد» لقائمة المخازن (§2.6): بلا قيم، لكل دور بنطاقه (ماكو مخزن مؤرشف هنا؛ الضابط الإيجابي بـstock.test).
    archived_stores_with_stock: { sql: () => ['select jsonb_array_length(public.archived_stores_with_stock()) as v', []], value: true, expect: all('ok:0') },
    // المرحلة 1 (WP5، §2.12): المصروف للمحاسب والمدير (expense.post)، والصرف ومعاينته وتسليم الجرد للأمين والمدير (stock_use.post
    // وcount.enter، والمحاسب ممنوع)، ومراجعة الجرد وترحيله للمدير (count.approve)، وكل إلغاء للمدير (void)، والتقرير لأدوار الكلفة.
    record_expense: { sql: () => ["select public.record_expense(gen_random_uuid(), $1, $2, 1000, public.app_today(), 'cash', $3, null, null, null, null, null, null, null, gen_random_uuid())", [wp5.category, general, ledger.bank]], expect: all('ok') },
    void_expense: { sql: () => ["select public.void_expense($1, 'مصروف مكرّر', gen_random_uuid())", [wp5.expense]], expect: all('ok') },
    post_stock_use: { sql: () => ["select public.post_stock_use($1, $2, public.preview_stock_use($1) ->> 'plan', gen_random_uuid())", [wp5.useDraft, wp5.useVersion]], expect: all('ok') },
    // صرف الزيت (wp5.usePosted) قبل جرد معتمد، فإلغاؤه count_superseded (0011)؛ الصفّ على صرف «زيت عيّنة» بلا جرد.
    void_stock_use: { sql: () => ["select public.void_stock_use($1, 'صرف خاطئ', gen_random_uuid())", [v11.use]], expect: all('ok') },
    preview_stock_use: { sql: () => ["select public.preview_stock_use($1) ->> 'ready' as v", [wp5.useDraft]], value: true, expect: all('ok:true') },
    submit_count: { sql: () => ['select public.submit_count($1, $2, gen_random_uuid())', [wp5.countDraft, wp5.countDraftVersion]], expect: all('ok') },
    refresh_count: { sql: () => ['select public.refresh_count($1, $2, gen_random_uuid())', [wp5.countSubmitted, wp5.countSubmittedVersion]], expect: all('ok') },
    return_count: { sql: () => ["select public.return_count($1, $2, 'أعد العدّ', gen_random_uuid())", [wp5.countSubmitted, wp5.countSubmittedVersion]], expect: all('ok') },
    post_count: { sql: () => ["select public.post_count($1, $2, public.preview_count($1) ->> 'plan', gen_random_uuid())", [wp5.countSubmitted, wp5.countSubmittedVersion]], expect: all('ok') },
    void_count: { sql: () => ["select public.void_count($1, 'جرد خاطئ', gen_random_uuid())", [wp5.countApproved]], expect: all('ok') },
    preview_count: { sql: () => ["select public.preview_count($1) ->> 'ready' as v", [wp5.countSubmitted]], value: true, expect: all('ok:true') },
    report_expenses: { sql: () => ["select public.report_expenses(public.app_today() - 30, public.app_today(), null, null, 50) -> 'totals' ->> 'count' as v", []], value: true, expect: all('ok:6') },
    // المرحلة 1 (WP6، §2.12): مسوّدة الاستلام للأمين والمدير (receipt.draft)، ومبالغه وترحيله وتحميلاته لأدوار الكلفة (receipt.amounts)،
    // والمعاينة للاثنين (الكميات للأمين)، والإلغاء للمدير (void).
    post_receipt: { sql: () => ['select public.post_receipt($1, $2, gen_random_uuid())', [wp6.draft, wp6.version]], expect: all('ok') },
    void_receipt: { sql: () => ["select public.void_receipt($1, 'استلام خاطئ', gen_random_uuid())", [wp6.posted]], expect: all('ok') },
    preview_receipt: { sql: () => ["select jsonb_array_length(public.preview_receipt($1) -> 'lines') as v", [wp6.draft]], value: true, expect: all('ok:1') },
    delete_receipt_charge: { sql: () => ["select public.delete_receipt_charge($1, $2) ->> 'deleted' as v", [wp6.charge, wp6.version]], value: true, expect: all('ok:true') },
    set_charge_lines: { sql: () => ["select public.set_charge_lines($1, array[$2]::uuid[], $3) ->> 'all_lines' as v", [wp6.charge, wp6.line, wp6.version]], value: true, expect: all('ok:false') },
    // المرحلة 1 (WP7، §2.12): مسوّدة المرتجع للأمين والمدير (receipt.draft)، ومقبوله وترحيله لأدوار الكلفة (receipt.amounts)، وإلغاؤه للمدير
    // (void)؛ وتصحيح السعر ومعاينته للمدير والمالك (receipt.revalue)، وإلغاؤه للمدير (void).
    post_supplier_return: { sql: () => ["select public.post_supplier_return($1, $2, public.preview_supplier_return($1) ->> 'plan', gen_random_uuid())", [wp7.draft, wp7.version]], expect: all('ok') },
    void_supplier_return: { sql: () => ["select public.void_supplier_return($1, 'مرتجع خاطئ', gen_random_uuid())", [wp7.posted]], expect: all('ok') },
    preview_supplier_return: { sql: () => ["select jsonb_array_length(public.preview_supplier_return($1) -> 'lines') as v", [wp7.draft]], value: true, expect: all('ok:1') },
    supplier_return_options: { sql: () => ["select jsonb_array_length(public.supplier_return_options($1) -> 'lines') as v", [wp7.receipt]], value: true, expect: all('ok:2') },
    post_receipt_revalue: { sql: () => ["select public.post_receipt_revalue($1, 7700, $2, 'فاتورة', gen_random_uuid())", [wp7.revalueLine, wp7.plan7700]], expect: all('ok') },
    void_receipt_revalue: { sql: () => ["select public.void_receipt_revalue($1, 'تصحيح خاطئ', gen_random_uuid())", [wp7.revaluation]], expect: all('ok') },
    preview_receipt_revalue: { sql: () => ["select public.preview_receipt_revalue($1, 7700) ->> 'ready' as v", [wp7.revalueLine]], value: true, expect: all('ok:true') },
    // 0011: النسخة للتصحيح بفعل إنشاء ورقة النوع ونطاق مخزنها: التحويل لمن يكتب ورقة التحويل (transfer.post، والأمين بنطاق العامّ
    // المرسِل)، والمحاسب والمشاهد ممنوعان؛ والافتتاح بصفّه تحت (opening.post).
    copy_doc_to_draft: { sql: () => ["select public.copy_doc_to_draft('transfer', $1, gen_random_uuid(), gen_random_uuid()) ->> 'status' as v", [v11.transfer]], value: true, expect: all('ok:draft') },
    // 0012: فتح الفوج للمدير والمالك (flock.manage)، والجولة والوزن لعامل القاعة بنطاقه (flock_day.save، نطاقه وحدة اللحم)، والقارئان
    // لكل دور بنطاقه: من بلا نطاق (غير المالك والمدير والمحاسب) ما يشوف الحقل، والفوج خارج نطاقه out_of_scope.
    open_flock: { sql: () => ["select public.open_flock($1, public.app_today(), 500, 0, null, gen_random_uuid()) ->> 'version' as v", [p2.empty]], value: true, expect: all('ok:1') },
    save_flock_day: { sql: () => ["select public.save_flock_day($1, public.app_today(), 2, 1, 40.5, null, null, null, null, null, null, null, null, gen_random_uuid(), false) ->> 'status' as v", [p2.flock]], value: true, expect: all('ok:saved') },
    // 0032 (الجولة بزيارات): الزيارة بفعل الجولة نفسه (flock_day.save: المالك والمدير وعامل القاعة بنطاقه)، وزيارات اليوم لكلّ دور بنطاقه حقل
    // الفوج (الفوج المطلوب وحده ولو بلا زيارة)، وخارج النطاق out_of_scope.
    save_flock_visit: {
      sql: () => ["select public.save_flock_visit(gen_random_uuid(), $1, public.app_today(), now(), 2, 1, 40.5, null, null, null, 'زيارة المصفوفة', null, false, gen_random_uuid(), false) ->> 'status' as v", [p2.flock]],
      value: true,
      expect: all('ok:saved'),
    },
    round_visits: { sql: () => ["select jsonb_array_length(public.round_visits(public.app_today(), 'broiler', $1) -> 'flocks') as v", [p2.flock]], value: true, expect: all('ok:1') },
    record_flock_weight: { sql: () => ["select public.record_flock_weight($1, public.app_today(), 50, 650.5, gen_random_uuid()) ->> 'status' as v", [p2.flock]], value: true, expect: all('ok:saved') },
    flocks_overview: { sql: () => ["select public.flocks_overview() -> 'sites' @> jsonb_build_array(jsonb_build_object('id', $1::uuid)) as v", [farm.site]], value: true, expect: all('ok:true') },
    flock_detail: { sql: () => ["select public.flock_detail($1) -> 'flock' ->> 'live' as v", [p2.flock]], value: true, expect: all('ok:1000') },
    // 0013 (تجربة الاستخدام، الجزء الثاني): القارئان لكل دور بنطاقه (مثل قراءات الكميات): سجلّ شراء كاز المرتجع بالمخزن العامّ
    // (دفعة جذر واحدة من استلام WP7 المرحّل)، والمخزن خارج النطاق out_of_scope؛ وبطاقات المخازن تنجح للكل،
    // ومن بلا نطاق (غير المالك والمدير والمحاسب) لا يرى بطاقة المخزن العامّ.
    item_purchases: { sql: () => ["select jsonb_array_length(public.item_purchases($1, $2, null, 50) -> 'rows') as v", [wp7.fuelA, generalStore]], value: true, expect: all('ok:1') },
    // 0015 (معمل العلف): التفعيل للمالك والمدير (recipe.activate)، والتسويد لمشغّل المعمل بنطاقه (production.draft)، وختم
    // الكلف للمحاسب والمدير (costs.load)، والترحيل لهم ولمشغّل المعمل بعد الختم (هنا بلا ختم: forbidden له)، والإلغاء للمالك
    // والمدير (void)؛ والقرّاء: الخلطة للمنشأة كلّها، والدفعة بنطاق مخزن مدخلاتها.
    activate_recipe_version: { sql: () => ["select public.activate_recipe_version($1, $2) ->> 'status' as v", [p3.draftVersion, p3.draftVersionNo]], value: true, expect: all('ok:active') },
    create_production: { sql: () => ["select public.create_production(gen_random_uuid(), $1, 50, $2, $3, public.app_today()) ->> 'status' as v", [p3.version, p3.raw, p3.feedStore]], value: true, expect: all('ok:draft') },
    confirm_production_costs: { sql: () => ["select public.confirm_production_costs($1, $2) ->> 'costs_confirmed' as v", [p3.draftBatch, p3.draftBatchVersion]], value: true, expect: all('ok:true') },
    post_production: {
      sql: () => ["select public.post_production($1, (select version from public.production_batches where id = $1), public.preview_production($1) ->> 'plan_token', gen_random_uuid()) ->> 'status' as v", [p3.draftBatch]],
      value: true,
      expect: all('ok:posted'),
    },
    void_production: { sql: () => ["select public.void_production($1, 'خطأ في الوزن', gen_random_uuid()) ->> 'status' as v", [p3.postedBatch]], value: true, expect: all('ok:void') },
    preview_production: { sql: () => ["select public.preview_production($1) ->> 'status' as v", [p3.postedBatch]], value: true, expect: all('ok:posted') },
    production_detail: { sql: () => ["select public.production_detail($1) ->> 'status' as v", [p3.postedBatch]], value: true, expect: all('ok:posted') },
    productions_overview: { sql: () => ["select public.productions_overview(null, 30) -> 'rows' @> jsonb_build_array(jsonb_build_object('id', $1::uuid)) as v", [p3.postedBatch]], value: true, expect: all('ok:true') },
    recipes_overview: { sql: () => ["select public.recipes_overview() -> 'recipes' @> jsonb_build_array(jsonb_build_object('id', $1::uuid)) as v", [p3.recipe]], value: true, expect: all('ok:true') },
    recipe_detail: { sql: () => ['select public.recipe_detail($1, null) ->> $2 as v', [p3.recipe, 'name']], value: true, expect: all('ok:خلطة المصفوفة') },
    stores_overview: { sql: () => ["select public.stores_overview() -> 'rows' @> jsonb_build_array(jsonb_build_object('id', $1::uuid)) as v", [generalStore]], value: true, expect: all('ok:true') },
    // 0014 (سعر البيع): الكتابة لمن يدير المخازن ويرى الكلفة (المالك والمدير)؛ والنداء الثاني بنفس السعر يرجّعه نفسه
    // (المحفوظ = المطلوب ← انكتب، فلا price_changed لأنّ المصفوفة لا تراجع بين الأدوار).
    set_item_sell_price: { sql: () => ["select public.set_item_sell_price($1, 1500, null) ->> 'sell_price' as v", [wp7.fuelA]], value: true, expect: all('ok:1500') },
    // 0016: سعر الكلفة بصلاحية سعر البيع نفسها (stores.manage ويرى الكلفة)؛ وبانية الخلطة بفعل التفعيل (recipe.activate)؛ وإضافة مادّة
    // لدفعة مسوّدة بفعل التسويد ونطاق مخزن مدخلاتها (production.draft)، فالسطر الثاني بعد سطر الذرة.
    set_item_cost_price: { sql: () => ["select public.set_item_cost_price($1, 1200, null) ->> 'cost_price' as v", [wp7.fuelA]], value: true, expect: all('ok:1200') },
    create_recipe: {
      sql: () => [
        "select public.create_recipe(gen_random_uuid(), gen_random_uuid(), 'خلطة البانية', $1, 100, jsonb_build_array(jsonb_build_object('item_id', $2::uuid, 'qty', 100, 'unit', 'kg')), jsonb_build_array(jsonb_build_object('category_id', $3::uuid, 'amount_per_ton', 1000)), true) ->> 'status' as v",
        [p3.output, p3.bran, p3.labor],
      ],
      value: true,
      expect: all('ok:active'),
    },
    add_production_input: { sql: () => ["select public.add_production_input($1, gen_random_uuid(), $2, 5, null, null) ->> 'line_no' as v", [p3.draftBatch, p3.bran]], value: true, expect: all('ok:2') },
    // مراجعة 0016 (#19): «نسخة جديدة» بفعل التفعيل (recipe.activate) للمالك والمدير؛ للخلطة مسوّدة قائمة (النسخة الثانية)، فترجع هي
    // بمعرّفها بلا نسخ (existing) والمعرّف الجديد لا يُستعمل.
    new_recipe_version: { sql: () => ["select public.new_recipe_version($1, gen_random_uuid()) ->> 'version_id' = $2::text as v", [p3.recipe, p3.draftVersion]], value: true, expect: all('ok:true') },
    // 0017 (المخزن ببساطة، قرار المالك 2026-11-06): الشراء بنداء واحد لكلّ من يعمل في المخزن (purchase.record: المالك والمدير والمحاسب
    // والأمين)، والمخزن يُختار من نوع المادّة (الكاز للمخزن العامّ). الأمين هنا محصور بالمخزن العامّ دون وحدته، فدين المورّد في دفتر
    // الوحدة العامّة خارج نطاقه: out_of_scope (قاعدة book_for_post، E49؛ قرار مفتوح للمالك). والقارئان لكلّ دور: ملفّ كاز المرتجع بعدد
    // شراءاته بنطاق القارئ (استلام WP7 المرحَّل بالمخزن العامّ)، وبطاقات المواد بعلم «يسجّل الشراء».
    record_purchase: {
      sql: () => ["select public.record_purchase(gen_random_uuid(), gen_random_uuid(), gen_random_uuid(), $1, $2, public.app_today(), 10, 750, null, 'credit', null, null) ->> 'payment' as v", [wp7.fuelA, ledger.fresh]],
      value: true,
      expect: all('ok:credit'),
    },
    item_file: { sql: () => ["select public.item_file($1) ->> 'purchases_count' as v", [wp7.fuelA]], value: true, expect: all('ok:1') },
    items_overview: { sql: () => ["select public.items_overview() ->> 'can_record' as v", []], value: true, expect: all('ok:true') },
    // 0019 (صرف العلف للقاعات، قرار المالك 2026-11-07): الصرف بفعل issue.post (المالك والمدير والأمين) ونطاق حقل الفوج، والأمين هنا محصور
    // بالمخزن العامّ فقاعة اللحم خارج نطاقه (out_of_scope)؛ والإلغاء بفعل void (المالك والمدير)؛ والقارئان لمن بنطاقه حقل الفوج (read)، و«يصرف»
    // علم الفعل، والمصروف من العلف بالكيلو للجميع.
    record_flock_issue: {
      sql: () => ["select public.record_flock_issue(gen_random_uuid(), gen_random_uuid(), gen_random_uuid(), $1, $2, 1, public.app_today(), null) ->> 'status' as v", [p2.flock, p19.feedItem]],
      value: true,
      expect: all('ok:posted'),
    },
    void_flock_issue: { sql: () => ["select public.void_flock_issue($1, 'كمية خاطئة', gen_random_uuid()) ->> 'status' as v", [p19.issue]], value: true, expect: all('ok:void') },
    flock_issue_options: {
      sql: () => ["select public.flock_issue_options($1) ->> 'can_issue' as v", [p2.flock]],
      value: true,
      expect: all('ok:true'),
    },
    flock_feed: { sql: () => ["select public.flock_feed($1) ->> 'issued_feed_kg' as v", [p2.flock]], value: true, expect: all('ok:10.000') },
    // 0026 (القاعات بين يديك، قرار المالك 2026-11-11): تسجيل الدواء والتأشير والتراجع عن غير المربوط بفعل الجولة (المالك والمدير وعامل القاعة)،
    // وقائمة اللقاحات وجدولها لمن يدير الحقول (المالك والمدير)؛ واللوحة لكلّ دور، والتذكير والتقويم والتقرير لمن بنطاقه حقل الفوج.
    give_to_flocks: {
      sql: () => ["select jsonb_array_length(public.give_to_flocks(gen_random_uuid(), public.app_today(), jsonb_build_array(jsonb_build_object('kind', 'log', 'flock_id', $1::uuid, 'id', gen_random_uuid(), 'name', 'دواء', 'dose', null))) -> 'logs') as v", [p2.flock]],
      value: true,
      expect: all('ok:1'),
    },
    remove_flock_log: { sql: () => ["select public.remove_flock_log($1) ->> 'removed' as v", [p26.log]], value: true, expect: all('ok:true') },
    undo_vaccination: { sql: () => ["select public.undo_vaccination($1, null, gen_random_uuid()) ->> 'status' as v", [p26.mark]], value: true, expect: all('ok:void') },
    save_vaccine: { sql: () => ["select public.save_vaccine(gen_random_uuid(), 'IB', null, null) ->> 'version' as v", []], value: true, expect: all('ok:1') },
    delete_vaccine: { sql: () => ["select public.delete_vaccine($1, (select version from public.vaccines where id = $1)) ->> 'result' as v", [p26.spare]], value: true, expect: all('ok:deleted') },
    save_vaccine_program: { sql: () => ["select public.save_vaccine_program('layer', 300, '[]'::jsonb, 0) ->> 'version' as v", []], value: true, expect: all('ok:1') },
    vaccine_board: { sql: () => ["select public.vaccine_board() ->> 'can_edit' as v", []], value: true, expect: all('ok:true') },
    vaccine_reminders: { sql: () => ["select jsonb_array_length(public.vaccine_reminders() -> 'items') as v", []], value: true, expect: all('ok:1') },
    flock_month: { sql: () => ["select public.flock_month($1, public.app_today()) -> 'flock' ->> 'hall_name' as v", [p2.flock]], value: true, expect: all('ok:قاعة 1') },
    flock_cycle_report: { sql: () => ["select public.flock_cycle_report($1) -> 'birds' ->> 'placed' as v", [p2.flock]], value: true, expect: all('ok:1000') },
    // 0028 (ملاحظات الزبون 2026-11-15): تعديل الفوج وحذفه وجدول القاعة الخاصّ لمن يدير الحقول (flock.manage: المالك والمدير)، و«احفظ التعديل» للخلطة
    // لمن يفعّلها (recipe.activate). تعديل السلالة وحدها على فوج «قاعة 1» (له صرف وتأشير، والسلالة لا تغيّر التاريخ)؛ والحذف لفوج يُفتح في الخانة
    // نفسها في «قاعة 2» الفارغة فيُحذف (لا سجلّ له)، وفحص كلّ دور بالحذف وحده في customer-edits.test؛ وجدول خاصّ جديد لـ«قاعة 1»، وحذف جدول «قاعة 2»
    // المحفوظ في البذرة؛ وتعديل خلطة المصفوفة بمسوّدتها القائمة (تُستعمل وتُفعَّل).
    edit_flock: {
      sql: () => ["select public.edit_flock($1, (select version from public.flocks where id = $1), (select placed_on from public.flocks where id = $1), 1000, 0, 'روس', gen_random_uuid()) ->> 'changed' as v", [p2.flock]],
      value: true,
      expect: all('ok:true'),
    },
    delete_flock: {
      sql: () => ["select public.delete_flock(o.id, 1, gen_random_uuid()) ->> 'deleted' as v from (select (public.open_flock($1, public.app_today(), 10, 0, null, gen_random_uuid()) ->> 'flock_id')::uuid as id) as o", [p2.empty]],
      value: true,
      expect: all('ok:true'),
    },
    save_hall_vaccine_program: {
      sql: () => ["select public.save_hall_vaccine_program($1, 42, jsonb_build_array(jsonb_build_object('vaccine_id', $2::uuid, 'age_day', 7)), 0) ->> 'version' as v", [p2.hall, p26.nd]],
      value: true,
      expect: all('ok:1'),
    },
    drop_hall_vaccine_program: { sql: () => ["select public.drop_hall_vaccine_program($1, 1) ->> 'dropped' as v", [p2.empty]], value: true, expect: all('ok:true') },
    edit_recipe: {
      sql: () => ["select public.edit_recipe($1, $2, 'خلطة المصفوفة', jsonb_build_array(jsonb_build_object('item_id', $3::uuid)), gen_random_uuid()) ->> 'changed' as v", [p3.recipe, p3.version, p3.corn]],
      value: true,
      expect: all('ok:true'),
    },
    // 0027 (تقارير القاعات): التقرير اليوميّ وقائمة الدورات لكلّ دور بمنشأة (read) بنطاق حقل القاعة، فمن لا يرى حقل اللحم يرى صفراً بلا رفض.
    // 0042: وفوج «قاعة البيض» خامساً.
    halls_day: { sql: () => ["select public.halls_day(public.app_today()) -> 'totals' ->> 'flocks' as v", []], value: true, expect: all('ok:5') },
    // 0028: أربعة أفواج («قاعة 1» وقاعات البيع والإغلاق والنقل، والأخيرة أُغلقت اليوم فتظهر يومها)؛ و0042: وفوج «قاعة البيض» خامساً.
    flock_cycles: { sql: () => ["select jsonb_array_length(public.flock_cycles() -> 'cycles') as v", []], value: true, expect: all('ok:5') },
    // 0031 («من أوّل ما بدينا»): التقرير لكلّ دور بمنشأة (read) بنطاق حقل القاعة كـhalls_day، فمن لا يرى حقل اللحم يرى بلا نوع بلا رفض؛ وملاحظة اليوم بفعل
    // halls_note.write (المالك والمدير وحدهما).
    // 0042: ونوع البيّاض بفوج «قاعة البيض»، فنوعان.
    halls_history: { sql: () => ["select jsonb_array_length(public.halls_history(null) -> 'kinds') as v", []], value: true, expect: all('ok:2') },
    set_halls_note: {
      sql: () => ["select public.set_halls_note(public.app_today(), 'ملاحظة المصفوفة', null) -> 'note' ->> 'text' as v", []],
      value: true,
      expect: all('ok:ملاحظة المصفوفة'),
    },
    // 0028 (بيع الطيور وإغلاق الدورة): التذكرة بفعل weigh_ticket.draft (المالك والمدير وعامل القاعة في حقله)، وإلغاء المسوّدة بالفعل نفسه (ولا يصل
    // إليها من لا يملك التسويد ولا الإلغاء)؛ والفاتورة بفعل sale.post (المالك والمدير والمحاسب) وإلغاؤها بفعل void؛ وفرق العدّ والإغلاق وإرجاع
    // المنقول بفعل flock.manage، وإعادة الفتح بـflock.manage وvoid معاً (المالك والمدير). والقرّاء: التذكرة وخياراتها وقائمتها والإغلاق وبطاقة البيع لمن
    // بنطاقه حقل الفوج، وشاشة الفاتورة وتفصيلها لأدوار المبيعات (عامل القاعة ومشغّلا المفقس والمعمل forbidden، والأمين والمشاهد بلا الحقل out_of_scope).
    save_weigh_ticket: {
      sql: () => [
        "select public.save_weigh_ticket(gen_random_uuid(), null, jsonb_build_object('site_id', $1::uuid, 'on_date', public.app_today(), 'method', 'scale', 'empty_kg', '7000', 'empty_with_crates', false, 'crate_kg', '6', 'stops', jsonb_build_array(jsonb_build_object('id', gen_random_uuid(), 'hall_id', $2::uuid, 'birds', 50, 'crates', 5, 'gross_kg', '7150', 'weighings', '[]'::jsonb)))) ->> 'status' as v",
        [farm.site, p28.saleHall],
      ],
      value: true,
      expect: all('ok:saved'),
    },
    finish_weigh_ticket: { sql: () => ["select public.finish_weigh_ticket(gen_random_uuid(), $1, 1) ->> 'status' as v", [p28.draft]], value: true, expect: all('ok:done') },
    void_weigh_ticket: { sql: () => ["select public.void_weigh_ticket($1, null, gen_random_uuid()) ->> 'status' as v", [p28.draft]], value: true, expect: all('ok:void') },
    record_bird_sale: {
      sql: () => ["select public.record_bird_sale(gen_random_uuid(), gen_random_uuid(), $1, 2, $2, 2750, 0, 0, null, null) ->> 'status' as v", [p28.done, p28.trader]],
      value: true,
      expect: all('ok:posted'),
    },
    void_bird_sale: { sql: () => ["select public.void_bird_sale($1, 'وزن خاطئ', gen_random_uuid()) ->> 'status' as v", [p28.sale]], value: true, expect: all('ok:void') },
    record_flock_count_adjust: {
      sql: () => ["select public.record_flock_count_adjust(gen_random_uuid(), gen_random_uuid(), $1, public.app_today(), 5, 'العدد الفعليّ أكثر', 1000) ->> 'live_after' as v", [p28.closeFlock]],
      value: true,
      expect: all('ok:1005'),
    },
    close_flock: {
      sql: () => ["select public.close_flock(gen_random_uuid(), gen_random_uuid(), $1, public.app_today(), 1000, 0, '[]'::jsonb, 'بيعت خارج النظام', '[]'::jsonb, null, $2) ->> 'status' as v", [p28.closeFlock, p28.closePlan]],
      value: true,
      expect: all('ok:closed'),
    },
    reopen_flock: { sql: () => ["select public.reopen_flock($1, 'أُغلقت خطأً', gen_random_uuid()) ->> 'status' as v", [p28.closeId]], value: true, expect: all('ok:reopened') },
    return_hall_carry: {
      sql: () => ["select public.return_hall_carry(gen_random_uuid(), gen_random_uuid(), $1, $2) ->> 'line_id' = $1::text as v", [p28.carryLine, p3.feedStore]],
      value: true,
      expect: all('ok:true'),
    },
    weigh_ticket: { sql: () => ["select public.weigh_ticket($1) ->> 'status' as v", [p28.done]], value: true, expect: all('ok:done') },
    weigh_ticket_options: {
      sql: () => ["select public.weigh_ticket_options($1) ->> 'can_create' as v", [farm.site]],
      value: true,
      expect: all('ok:true'),
    },
    weigh_tickets: {
      sql: () => ["select public.weigh_tickets(public.app_today() - 1, public.app_today(), 'all') -> 'totals' ->> 'count' as v", []],
      value: true,
      expect: all('ok:3'),
    },
    bird_sale_form: {
      sql: () => ["select public.bird_sale_form($1) ->> 'invoiceable' as v", [p28.done]],
      value: true,
      expect: all('ok:true'),
    },
    bird_sale_detail: {
      sql: () => ["select public.bird_sale_detail($1) ->> 'status' as v", [p28.sale]],
      value: true,
      expect: all('ok:posted'),
    },
    flock_close_form: {
      sql: () => ["select public.flock_close_form($1) ->> 'can_close' as v", [p28.closeFlock]],
      value: true,
      expect: all('ok:true'),
    },
    flock_sales: { sql: () => ["select public.flock_sales($1) ->> 'sold_birds' as v", [p28.saleFlock]], value: true, expect: all('ok:100') },
    // 0020 (قرار المالك 2026-11-08): الحذف لمن يدير المخازن (المالك والمدير)؛ و«أكمل السعر» بفعل الشراء (purchase.record)، والأمين هنا محصور
    // بالمخزن العامّ دون وحدته فقيد المورّد في دفتر الوحدة خارج نطاقه (out_of_scope، مثل record_purchase)؛ وتحويل المادّة بفعل الصرف
    // (stock_use.post: المالك والمدير والأمين بنطاق المخزن)؛ وإلغاؤه بفعل void؛ والنقل بخطوة واحدة بفعل النقل (transfer.post) إلى مخزن الحقل.
    delete_item: { sql: () => ["select public.delete_item($1, (select version from public.items where id = $1)) ->> 'deleted' as v", [p20.fresh]], value: true, expect: all('ok:true') },
    price_purchase: {
      sql: () => ["select public.price_purchase(gen_random_uuid(), $1, 800, null) ->> 'priced' as v", [p20.line]],
      value: true,
      expect: all('ok:true'),
    },
    record_conversion: {
      sql: () => ["select public.record_conversion(gen_random_uuid(), gen_random_uuid(), $1, 1, $2, 1, public.app_today(), null, null) ->> 'status' as v", [p20.fuel, p20.oil]],
      value: true,
      expect: all('ok:posted'),
    },
    void_conversion: { sql: () => ["select public.void_conversion($1, 'كمية خاطئة', gen_random_uuid()) ->> 'status' as v", [p20.conversion]], value: true, expect: all('ok:void') },
    record_transfer: {
      sql: () => ["select public.record_transfer(gen_random_uuid(), gen_random_uuid(), gen_random_uuid(), $1, 1, null, $2, public.app_today()) ->> 'status' as v", [p20.fuel, farm.store]],
      value: true,
      expect: all('ok:posted'),
    },
    // 0021 (قرار المالك 2026-11-08): البيع بفعل sale.record (أدوار الشراء نفسها)، والأمين هنا محصور بالمخزن العامّ دون وحدته فقيد الجهة في دفتر
    // الوحدة خارج نطاقه (out_of_scope، مثل record_purchase)؛ والإلغاء بفعل void؛ والقرّاء لأدوار المبيعات بنطاق المخزن (المشاهد بلا نطاق يرى صفراً،
    // وتفصيل فاتورة خارج نطاقه out_of_scope)، وعامل القاعة ومشغّلا المفقس والمعمل forbidden.
    record_sale: {
      sql: () => ["select public.record_sale(gen_random_uuid(), gen_random_uuid(), gen_random_uuid(), $1, $2, 1, 1000, public.app_today(), 'credit', null, null) ->> 'status' as v", [ledger.fresh, p20.fuel]],
      value: true,
      expect: all('ok:posted'),
    },
    void_sale: { sql: () => ["select public.void_sale($1, 'بيع خاطئ', gen_random_uuid()) ->> 'status' as v", [p21.sale]], value: true, expect: all('ok:void') },
    // 0033 (الفاتورة الاحترافيّة): الفاتورة بالفعل نفسه sale.record (المالك والمدير والمحاسب؛ والأمين بالمخزن العامّ دون دفتر وحدته out_of_scope)، لتر
    // كاز بسطر ودفعة 400 من الصندوق والباقي دين؛ وموادّ المخزن للبيع ببوّابات الكاتب نفسها.
    record_sale_v2: {
      sql: () => [
        "select public.record_sale_v2(gen_random_uuid(), gen_random_uuid(), $1, $2, public.app_today(), jsonb_build_array(jsonb_build_object('line_id', gen_random_uuid(), 'item_id', $3::uuid, 'unit_id', null, 'qty', '1', 'unit_price', '1000', 'discount', '0')), 0, jsonb_build_array(jsonb_build_object('leg_id', gen_random_uuid(), 'cash_account_id', $4::uuid, 'amount', '400')), null) ->> 'debt' as v",
        [generalStore, ledger.fresh, p20.fuel, ledger.box],
      ],
      value: true,
      expect: all('ok:600'),
    },
    sale_catalog: {
      sql: () => ["select public.sale_catalog($1) -> 'items' @> jsonb_build_array(jsonb_build_object('item_id', $2::uuid)) and public.sale_catalog($1) -> 'cash_accounts' @> jsonb_build_array(jsonb_build_object('id', $3::uuid)) as v", [generalStore, p20.fuel, ledger.box]],
      value: true,
      expect: all('ok:true'),
    },
    sales_overview: {
      sql: () => ["select public.sales_overview(public.app_today() - 1, public.app_today()) -> 'totals' ->> 'count' as v", []],
      value: true,
      expect: all('ok:1'),
    },
    sale_detail: {
      sql: () => ["select public.sale_detail($1) ->> 'status' as v", [p21.sale]],
      value: true,
      expect: all('ok:posted'),
    },
    sales_report: {
      sql: () => ["select public.sales_report(public.app_today() - 1, public.app_today(), 'party') -> 'totals' ->> 'count' as v", []],
      value: true,
      expect: all('ok:1'),
    },
    // 0046: المرتجع بفعل sale_return.post، وإلغاؤه بـvoid، والتصحيح بـvoid وsale.record، والتفصيل لمن يرى المبيعات؛ وكلّ دور كالمالك (0034).
    record_sale_return: {
      sql: () => [
        "select public.record_sale_return(gen_random_uuid(), gen_random_uuid(), $1, public.app_today(), jsonb_build_array(jsonb_build_object('id', gen_random_uuid(), 'sale_line_id', $2::uuid, 'qty', '1', 'amount', '0')), '[]'::jsonb, null) ->> 'doc_no' like 'SR-%' as v",
        [p46.sale, p46.line],
      ],
      value: true,
      expect: all('ok:true'),
    },
    void_sale_return: { sql: () => ["select public.void_sale_return($1, 'مرتجع خاطئ', gen_random_uuid()) ->> 'status' as v", [p46.ret]], value: true, expect: all('ok:void') },
    sale_return_detail: { sql: () => ["select public.sale_return_detail($1) ->> 'status' as v", [p46.ret]], value: true, expect: all('ok:posted') },
    correct_sale: {
      sql: () => [
        "select public.correct_sale(gen_random_uuid(), $1, null, gen_random_uuid(), $2, $3, public.app_today(), jsonb_build_array(jsonb_build_object('line_id', gen_random_uuid(), 'item_id', $4::uuid, 'unit_id', null, 'qty', '1', 'unit_price', '1000', 'discount', '0')), 0, '[]'::jsonb, null) -> 'sale' ->> 'debt' as v",
        [p21.sale, generalStore, ledger.fresh, p20.fuel],
      ],
      value: true,
      expect: all('ok:1000'),
    },
    // 0022 (قرار المالك 2026-11-09): الجدول لكلّ دور (read)، و«يكتب ملاحظة اليوم» علم الفعل stock_note.write (الأمين ومشغّلا المعمل والمفقس والمدير
    // والمالك)؛ والملاحظة بالفعل نفسه؛ وملء التصنيف لمن يدير المخازن (المالك والمدير).
    day_balance: {
      sql: () => ["select public.day_balance(null, public.app_today(), null) ->> 'can_note' as v", []],
      value: true,
      expect: all('ok:true'),
    },
    set_day_note: {
      sql: () => ["select public.set_day_note($1, public.app_today(), 'ملاحظة المصفوفة', null) -> 'note' ->> 'text' as v", [p20.fuel]],
      value: true,
      // مشغّل المفقس يملك الفعل، لكنّ الكاز لا يُخزَّن في مخازن المفقس التي بنطاقه (out_of_scope).
      expect: all('ok:ملاحظة المصفوفة'),
    },
    set_category_items: {
      sql: () => ["select public.set_category_items($1, array[$2]::uuid[], '{}'::uuid[]) ->> 'count' as v", [p22.category, p20.fuel]],
      value: true,
      expect: all('ok:1'),
    },
    // 0040 (رسالتا الزبون 2026-11-26): قائمة القسم وترتيبه، ولون المادّة وحدّ قلّتها، وإعدادات الألوان لكلّ دور (0034)؛ وكلّ كاتب يُعاد بالقيمة نفسها
    // بلا رفض، والنسخة المتوقّعة تُقرأ في النداء نفسه (نتيجة كلّ دور مثل المالك، أيّاً كان ترتيب الأدوار).
    store_section_items: {
      sql: () => ["select jsonb_array_length(public.store_section_items('other') -> 'items') > 0 as v", []],
      value: true,
      expect: all('ok:true'),
    },
    set_store_order: {
      sql: () => [
        "select public.set_store_order('other', x.ids, x.ids) ->> 'section' as v from (select array_agg((j.e ->> 'id')::uuid order by j.n) as ids from jsonb_array_elements(public.store_section_items('other') -> 'items') with ordinality as j(e, n)) as x",
        [],
      ],
      value: true,
      expect: all('ok:other'),
    },
    set_item_color: {
      sql: () => ["select public.set_item_color($1, 'yellow', coalesce((select m.version from public.item_marks m where m.item_id = $1), 0)) -> 'mark' ->> 'color' as v", [p20.fuel]],
      value: true,
      expect: all('ok:yellow'),
    },
    set_item_low: {
      sql: () => ["select public.set_item_low($1, 5, coalesce((select m.version from public.item_marks m where m.item_id = $1), 0)) -> 'mark' ->> 'low_qty' as v", [p20.fuel]],
      value: true,
      expect: all('ok:5.000'),
    },
    set_store_colors: {
      sql: () => ["select public.set_store_colors(true, 'orange', 'red', coalesce((select s.version from public.store_color_settings s), 0)) ->> 'low' as v", []],
      value: true,
      expect: all('ok:orange'),
    },
    item_mark: {
      sql: () => ["select public.item_mark($1) ->> 'can_mark' as v", [p20.fuel]],
      value: true,
      expect: all('ok:true'),
    },
    // 0041 (رسالة الزبون 2026-11-30): ترتيب قاعات الحقل لكلّ دور (flock.manage منذ 0034) بكلّ قاعاته الفعّالة، والإعادة بالترتيب نفسه بلا رفض؛ ودفتر المادّة
    // لكلّ دور بمنشأة (read) ورصيد آخر شهر اليوم فيه = رصيد المخزن الآن.
    site_hall_order: {
      sql: () => ["select (r ->> 'can_arrange') || ':' || (jsonb_array_length(r -> 'halls') = (select count(*) from public.halls h where h.site_id = $1 and h.archived_at is null))::text as v from public.site_hall_order($1) as r", [farm.site]],
      value: true,
      expect: all('ok:true:true'),
    },
    set_hall_order: {
      sql: () => [
        "select (public.set_hall_order($1, x.ids, x.ids) ->> 'count')::int = cardinality(x.ids) as v from (select array_agg((j.e ->> 'id')::uuid order by j.n) as ids from jsonb_array_elements(public.site_hall_order($1) -> 'halls') with ordinality as j(e, n)) as x",
        [farm.site],
      ],
      value: true,
      expect: all('ok:true'),
    },
    item_ledger: {
      sql: () => ["select (public.item_ledger($1, $2, null, false) ->> 'closing')::numeric = (select b.qty from public.stock_balances b where b.item_id = $1 and b.warehouse_id = $2) as v", [stock.kerosene, generalStore]],
      value: true,
      expect: all('ok:true'),
    },
    // 0023 (ترتيب معمل العلف، كلمة المالك 2026-11-10): ترتيب العلائق وموادّ المسوّدة لمن يفعّل الخلطة (المالك والمدير)، كلّ واحد بما يراه الآن؛
    // والإنتاج بنداء واحد بفعل التسويد: المالك والمدير يرحّلان، ومشغّل المعمل مسوّدة تنتظر ختم الكلف؛ والتقرير لكلّ دور بمنشأة بنطاق الدفعة.
    set_recipe_order: {
      sql: () => [
        "select (public.set_recipe_order(x.ids, x.ids) ->> 'count')::int = cardinality(x.ids) as v from (select array(select (e ->> 'id')::uuid from jsonb_array_elements(public.recipes_overview() -> 'recipes') as e where not (e ->> 'archived')::boolean) as ids) as x",
        [],
      ],
      value: true,
      expect: all('ok:true'),
    },
    set_recipe_line_order: {
      sql: () => ["select public.set_recipe_line_order($1, array[$2]::uuid[], array[$2]::uuid[]) ->> 'count' as v", [p3.draftVersion, p3.draftLine]],
      value: true,
      expect: all('ok:1'),
    },
    record_production: {
      sql: () => [
        "select public.record_production(gen_random_uuid(), $1, 50, $2, $3, public.app_today(), '[]'::jsonb, '[]'::jsonb, null, null, null, null, gen_random_uuid()) ->> 'status' as v",
        [p3.version, p3.raw, p3.feedStore],
      ],
      value: true,
      expect: all('ok:posted'),
    },
    mill_report: {
      sql: () => ["select public.mill_report($1, public.app_today(), public.app_today()) -> 'totals' ->> 'batches' as v", [p3.recipe]],
      value: true,
      expect: all('ok:1'),
    },
    // 0025 (الخلطة موادّ والكميات عند الإنتاج، كلمة المالك 2026-11-10): الإنتاج بنداء واحد بفعل التسويد ونطاق مخزن الموادّ، بموادّ النسخة المفعَّلة
    // نفسها (فلا اختيار): المالك والمدير يرحّلان، ومشغّل المعمل مسوّدة تنتظر ختم الكلف؛ وقارئ شاشة الإنتاج لمن يُنتج؛ والسجلّ لكلّ دور بنطاق الدفعة.
    produce_batch: {
      sql: () => [
        "select public.produce_batch(gen_random_uuid(), $1, $2, $3, jsonb_build_array(jsonb_build_object('item_id', $4::uuid, 'qty', '50')), null, false, public.app_today(), null, null, null, null, gen_random_uuid()) ->> 'status' as v",
        [p3.recipe, p3.version, p3.raw, p3.corn],
      ],
      value: true,
      expect: all('ok:posted'),
    },
    production_form: {
      sql: () => ["select public.production_form($1) -> 'active' ->> 'id' = $2::text as v", [p3.recipe, p3.version]],
      value: true,
      expect: all('ok:true'),
    },
    recipe_history: {
      sql: () => ["select public.recipe_history($1, public.app_today() - 30, public.app_today()) -> 'totals' ->> 'batches' as v", [p3.recipe]],
      value: true,
      expect: all('ok:1'),
    },
    // 0035 (القاعة كالورقة، كلمة المالك 2026-11-21) تحت 0034 («الكلّ مثل المالك»): الغاز وحسم المركون (بنسخته) و«أرسل علفاً» والورقة
    // والرصيد اليوميّ بقسمين لكلّ دور بنتيجة المالك؛ الأمين بصفّ نطاق المخزن العامّ وعامل القاعة بصفّ نطاق اللحم يرون القاعة ويرسلون إليها.
    set_flock_gas: {
      sql: () => ["select public.set_flock_gas($1, public.app_today(), 3, null, gen_random_uuid(), false) ->> 'status' as v", [p2.flock]],
      value: true,
      expect: all('ok:saved'),
    },
    send_flock_feed: {
      sql: () => ["select public.send_flock_feed(gen_random_uuid(), gen_random_uuid(), gen_random_uuid(), $1, $2, 1, public.app_today()) ->> 'status' as v", [p2.flock, p19.feedItem]],
      value: true,
      expect: all('ok:saved'),
    },
    hall_sheet: { sql: () => ["select public.hall_sheet($1) -> 'flock' ->> 'hall_name' as v", [p2.flock]], value: true, expect: all('ok:قاعة 1') },
    decide_flock_reject: { sql: () => ["select public.decide_flock_reject($1, 'handled', 1) ->> 'decision' as v", [p35.reject]], value: true, expect: all('ok:handled') },
    day_balance_sections: { sql: () => ["select jsonb_array_length(public.day_balance_sections(public.app_today()) -> 'sections') as v", []], value: true, expect: all('ok:3') },
    // 0036 (الجولة: الهلاكات مرّة واحدة في اليوم، والغاز يُضاف) تحت 0034: كلّ عضو فعّال كالمالك؛ والخانة بمعاملة تُرجَع، فكلّ دور يكتب هلاكات يوم بلا
    // هلاكات (saved بالعلامة) ويضيف قنينتين إلى يوم بلا غاز.
    set_flock_dead: {
      sql: () => ["select (r ->> 'status') || ':' || (r -> 'day' ->> 'dead') || ':' || (r -> 'day' ->> 'dead_entered') as v from public.set_flock_dead($1, public.app_today(), 4, gen_random_uuid(), false) as r", [p2.flock]],
      value: true,
      expect: all('ok:saved:4:true'),
    },
    add_flock_gas: {
      sql: () => ["select (r ->> 'status') || ':' || (r -> 'gas' ->> 'cylinders') as v from public.add_flock_gas($1, public.app_today(), 2, gen_random_uuid(), false) as r", [p2.flock]],
      value: true,
      expect: all('ok:saved:2'),
    },
    // 0037 («الكاز» بجانب الغاز في ورقة القاعة، كلمة المالك 2026-11-26) تحت 0034: كلّ عضو فعّال يكتب لترات الكاز كالمالك؛ والخانة بمعاملة تُرجَع، فكلّ دور
    // يكتب 120 لتراً ليوم بلا كاز (saved بالنسخة 1).
    set_flock_kerosene: {
      sql: () => ["select (r ->> 'status') || ':' || (r -> 'kerosene' ->> 'liters') || ':' || (r -> 'kerosene' ->> 'version') as v from public.set_flock_kerosene($1, public.app_today(), 120, null, gen_random_uuid(), false) as r", [p2.flock]],
      value: true,
      expect: all('ok:saved:120:1'),
    },
    // 0038 (القاعة بأقسام، كلمة المالك 2026-11-26) تحت 0034: كلّ عضو فعّال يقسم القاعة كالمالك؛ والخانة بمعاملة تُرجَع، فكلّ دور يقسم «قاعة 2» (بلا وجبة)
    // قسمين بنسختها (saved بقسمين). والكتّاب الأربعة التي زاد توقيعها معاملاً اختياريّاً (open_flock وedit_flock وsave_flock_day وset_flock_dead) تُنادى
    // أعلاه بمعاملاتها القديمة بالترتيب كما هي.
    set_hall_sections: {
      sql: () => ["select (r ->> 'status') || ':' || (r -> 'hall' ->> 'sections') as v from public.set_hall_sections($1, 2, (select version from public.halls where id = $1), gen_random_uuid()) as r", [p2.empty]],
      value: true,
      expect: all('ok:saved:2'),
    },
    // 0039 («احذف القاعة» كأنها لم تكن) تحت 0034: المعاينة لكلّ دور بنتيجة المالك، والحذف (flock.manage، وvoid لصرف الفوج) لكلّ عضو؛ والخانة بمعاملة
    // تُرجَع، فكلّ دور يحذف «قاعة 1» بفوجها القائم بنسخة المعاينة وبصمتها.
    delete_hall_preview: {
      sql: () => ["select jsonb_array_length(p -> 'blocks') || ':' || (p -> 'flock' ->> 'status') || ':' || (p -> 'hall' ->> 'name') as v from public.delete_hall_preview($1) as p", [p2.hall]],
      value: true,
      expect: all('ok:0:active:قاعة 1'),
    },
    delete_hall: {
      sql: () => ["select (r ->> 'deleted') || ':' || (r ->> 'already') || ':' || ((r ->> 'flock_id') = $2::text)::text as v from public.delete_hall($1, (select version from public.halls where id = $1), public.delete_hall_preview($1) ->> 'plan', gen_random_uuid()) as r",
        [p2.hall, p2.flock]],
      value: true,
      expect: all('ok:true:false:true'),
    },
    // 0042 (قاعة البيض كورقة الإكسل) تحت 0034: كلّ عضو فعّال يكتب التسويق ويضيفه ويكتب الرصيد السابق كالمالك (flock_day.save)؛ والخانة بمعاملة تُرجَع،
    // فكلّ دور يكتب 600 بيضة ليوم بلا تسويق (saved بالنسخة 1)، ويضيف 200 إلى يوم بلا تسويق (النسخة 1)، ويكتب رصيداً سابقاً 2,400 لوجبة بلا رصيد (النسخة 1).
    set_flock_eggs_out: {
      sql: () => ["select (r ->> 'status') || ':' || (r -> 'eggs_out' ->> 'eggs') || ':' || (r -> 'eggs_out' ->> 'version') as v from public.set_flock_eggs_out($1, public.app_today(), 600, null, gen_random_uuid(), false) as r", [p42.flock]],
      value: true,
      expect: all('ok:saved:600:1'),
    },
    add_flock_eggs_out: {
      sql: () => ["select (r ->> 'status') || ':' || (r -> 'eggs_out' ->> 'eggs') || ':' || (r -> 'eggs_out' ->> 'version') as v from public.add_flock_eggs_out($1, public.app_today(), 200, gen_random_uuid(), false) as r", [p42.flock]],
      value: true,
      expect: all('ok:saved:200:1'),
    },
    set_flock_eggs_opening: {
      sql: () => ["select (r ->> 'status') || ':' || (r -> 'eggs_opening' ->> 'eggs') || ':' || (r -> 'eggs_opening' ->> 'version') as v from public.set_flock_eggs_opening($1, 2400, 0, gen_random_uuid(), false) as r", [p42.flock]],
      value: true,
      expect: all('ok:saved:2400:1'),
    },
    // 0042 (سجلّ العملاء «لنا | له | ما تبقى»): لأدوار الحسابات (accounts.view ويّا can_see_accounts) كـdebts_overview، والأرقام نفسها لكلّ دور: «لنا» للجهات
    // كلّها كما تقوله debts_overview، والمجاميع متّسقة (لنا − له = ما لنا − ما علينا).
    parties_register: {
      sql: () => ["select (r -> 'totals' ->> 'receivable') || ':' || ((r -> 'totals' ->> 'debit')::numeric - (r -> 'totals' ->> 'credit')::numeric = (r -> 'totals' ->> 'receivable')::numeric - (r -> 'totals' ->> 'payable')::numeric)::text as v from public.parties_register(null, null, 100) as r", []],
      value: true,
      expect: all('ok:400000:true'),
    },
    // 0044 (أقسام الحسابات كورقة المالك) تحت 0034: كلّ عضو فعّال يفتح الحساب ويكتب السطر ويسعّره ويلغيه، وينقل بين حسابين ويلغي النقل، ويقبض
    // ويصرف بالدولار ويكتب رصيده السابق ويلغيه كالمالك (party.create وsale.record وvoid وparty.offset وpayment.post وopening.post)، ويقرأ
    // الأقسام والحسابات والورقة ونافذة السطر وكشف صندوق الدولار (accounts.view ويّا can_see_accounts)؛ والخانة بمعاملة تُرجَع، فكلّ دور على
    // «مكتب الرافدين» نفسه بنتيجة واحدة.
    open_account: {
      sql: () => ["select (r ->> 'status') || ':' || (r -> 'account' ->> 'currency') as v from public.open_account(gen_random_uuid(), $1, 'feed', 'IQD') as r", [p44.party]],
      value: true,
      expect: all('ok:opened:IQD'),
    },
    record_account_line: {
      sql: () => ["select (r ->> 'status') || ':' || (r ->> 'currency') || ':' || (r ->> 'balance') as v from public.record_account_line(gen_random_uuid(), gen_random_uuid(), $1, 'chicks', 1, public.app_today(), 100, 'chick', 750, null, null, null, false, null, null, null, null, null, 'IQD') as r", [p44.party]],
      value: true,
      expect: all('ok:saved:IQD:75000'),
    },
    price_account_line: {
      sql: () => ["select (r ->> 'status') || ':' || (r ->> 'balance') as v from public.price_account_line(gen_random_uuid(), $1, $2, 800, null) as r", [p44.line, p44.version]],
      value: true,
      expect: all('ok:saved:80000'),
    },
    void_account_line: {
      sql: () => ["select (r ->> 'status') || ':' || (r ->> 'balance') as v from public.void_account_line(gen_random_uuid(), $1, 'سطر مكرّر') as r", [p44.line]],
      value: true,
      expect: all('ok:void:0'),
    },
    record_account_transfer: {
      sql: () => ["select (r ->> 'status') || ':' || (r -> 'transfer' ->> 'currency') || ':' || (r -> 'transfer' ->> 'amount') as v from public.record_account_transfer(gen_random_uuid(), gen_random_uuid(), $1, 'hatching_eggs', $1, 'medicine', 5, public.app_today(), null, 'USD') as r", [p44.party]],
      value: true,
      expect: all('ok:saved:USD:5.00'),
    },
    void_account_transfer: {
      sql: () => ["select (r ->> 'status') || ':' || (r -> 'transfer' ->> 'amount') as v from public.void_account_transfer(gen_random_uuid(), $1, 'نقل خاطئ') as r", [p44.transfer]],
      value: true,
      expect: all('ok:void:10.00'),
    },
    record_fx_payment: {
      sql: () => ["select (r ->> 'status') || ':' || (r -> 'entry' ->> 'amount') || ':' || (r -> 'box' ->> 'balance') as v from public.record_fx_payment(gen_random_uuid(), gen_random_uuid(), $1, 'medicine', 1, 25, public.app_today(), 1310) as r", [p44.party]],
      value: true,
      expect: all('ok:saved:25.00:15.00'),
    },
    record_fx_opening: {
      sql: () => ["select (r ->> 'status') || ':' || (r ->> 'balance') as v from public.record_fx_opening(gen_random_uuid(), gen_random_uuid(), $1, 'hatching_eggs', 20, public.app_today() - 5) as r", [p44.party]],
      value: true,
      expect: all('ok:saved:30.00'),
    },
    void_fx_entry: {
      sql: () => ["select (r ->> 'status') || ':' || (r -> 'reversal' ->> 'amount') || ':' || (r ->> 'balance') as v from public.void_fx_entry(gen_random_uuid(), $1, 'رصيد خاطئ') as r", [p44.opening]],
      value: true,
      expect: all('ok:void:-150.50:-50.00'),
    },
    account_sections: {
      sql: () => ["select jsonb_array_length(r -> 'sections') || ':' || (r -> 'fx_box' ->> 'balance') as v from public.account_sections() as r", []],
      value: true,
      expect: all('ok:5:40.00'),
    },
    section_accounts: {
      sql: () => ["select jsonb_array_length(r -> 'accounts') || ':' || (r -> 'totals' -> 'USD' ->> 'balance') as v from public.section_accounts('medicine', 'الرافدين') as r", []],
      value: true,
      expect: all('ok:1:100.50'),
    },
    account_sheet: {
      sql: () => ["select (r ->> 'currency') || ':' || (r -> 'summary' ->> 'balance') || ':' || jsonb_array_length(r -> 'rows') as v from public.account_sheet($1, 'medicine', null) as r", [p44.party]],
      value: true,
      expect: all('ok:USD:100.50:3'),
    },
    account_form_options: {
      sql: () => ["select jsonb_array_length(r -> 'flocks') || ':' || (r ->> 'halls_required') || ':' || (r -> 'fx_box' ->> 'balance') as v from public.account_form_options('table_eggs', public.app_today()) as r", []],
      value: true,
      expect: all('ok:1:true:40.00'),
    },
    fx_box_statement: {
      sql: () => ["select jsonb_array_length(r -> 'rows') || ':' || (r ->> 'closing') as v from public.fx_box_statement(public.app_today() - 30, public.app_today()) as r", []],
      value: true,
      expect: all('ok:1:40.00'),
    },
    // 0043 («التقرير المكتوب»: كلّ شراءٍ في مدّة تاريخه، و«لم يُنتج المعمل») تحت 0034: كلّ عضو فعّال كالمالك، والأرقام نفسها لكلّ دور: معمل المنشأة (وحدة
    // feed_mill) بدفعة البذرة اليوم (كـmill_report)، وبسعر + بلا سعر = العدد.
    // 0045 («إشعار المساء») تحت 0034: كلّ عضو فعّال (read) يقرأ حال هاتفه ويفعّله ويجرّبه ويوقفه؛ والهاتف لصاحبه وحده.
    push_status: { sql: (role) => ["select public.push_status($1) ->> 'state' as v", [pushEndpoint(role)]], value: true, expect: all('ok:on') },
    push_subscribe: { sql: (role) => ["select public.push_subscribe($1, $2, $3, $4) ->> 'state' as v", pushArgs(role)], value: true, expect: all('ok:on') },
    push_test: { sql: (role) => ["select public.push_test($1) ? 'id' as v", [pushEndpoint(role)]], value: true, expect: all('ok:true') },
    push_unsubscribe: { sql: (role) => ["select public.push_unsubscribe($1) ->> 'state' as v", [pushEndpoint(role)]], value: true, expect: all('ok:off') },
    story_counts: {
      sql: () => [
        "select (r -> 'mill' ->> 'exists') || ':' || (r -> 'mill' ->> 'batches') || ':' || ((r -> 'purchases' ->> 'priced')::int + (r -> 'purchases' ->> 'unpriced')::int = (r -> 'purchases' ->> 'count')::int)::text as v from public.story_counts(public.app_today(), public.app_today()) as r",
        [],
      ],
      value: true,
      expect: all('ok:true:1:true'),
    },
  };

  const allowlisted = ALLOWLIST.authenticated.map((signature) => signature.slice('public.'.length, signature.indexOf('('))).sort();
  t.same(Object.keys(ROWS).sort(), allowlisted, `المصفوفة تغطّي قائمة السماح بالضبط (${allowlisted.length} دالّة)`);

  let cells = 0;
  for (const [fn, row] of Object.entries(ROWS)) {
    const got = {};
    for (const role of ROLES) {
      const [sql, params] = row.sql(role);
      cells += 1;
      try {
        const result = await db.asUser(USERS[role], (q) => q(sql, params));
        got[role] = row.value ? `ok:${result.rows[0].v}` : 'ok';
      } catch (error) {
        got[role] = error.message;
      }
    }
    t.same(got, row.expect, `${fn}: كل دور بنتيجته`);
  }
  t.eq(cells, allowlisted.length * ROLES.length, `خانات المصفوفة: ${allowlisted.length} دالّة × ${ROLES.length} أدوار`);
  await db.admin('update private.push_config set public_key = null, updated_at = null where id');
  // §2.12: delete_draft_line وdiscard_draft بفعل مسوّدة كل نوع، فالنوع الثاني (الافتتاح: opening.post للمالك والمدير) صفوفه لحالها،
  // ومسوّدته بالمخزن العامّ اللي الأمين بنطاقه (فلو فرع الافتتاح صار transfer.post ينجح الأمين وينمسك)، والنسخة القديمة stale_draft.
  const KIND_ROWS = {
    "discard_draft('opening')": { sql: ["select public.discard_draft('opening', $1, $2) ->> 'status' as v", [stock.draftOpening, stock.openingVersion]], value: true, expect: all('ok:void') },
    "delete_draft_line('opening')": { sql: ["select public.delete_draft_line('opening', $1, $2) ->> 'deleted' as v", [stock.openingLine, stock.openingVersion]], value: true, expect: all('ok:true') },
    "discard_draft('opening') بنسخة قديمة": { sql: ["select public.discard_draft('opening', $1, $2) ->> 'status' as v", [stock.draftOpening, stock.openingVersion - 1]], value: true, expect: all('stale_draft') },
    "delete_draft_line('opening') بنسخة قديمة": { sql: ["select public.delete_draft_line('opening', $1, $2) ->> 'deleted' as v", [stock.openingLine, stock.openingVersion - 1]], value: true, expect: all('stale_draft') },
    // WP5: الصرف بـstock_use.post، ومسوّدة الجرد بـcount.enter، والجرد المسلَّم يطويه count.approve بس («أغلِق دون ترحيل»، E53).
    "discard_draft('stock_use')": { sql: ["select public.discard_draft('stock_use', $1, $2) ->> 'status' as v", [wp5.useDraft, wp5.useVersion]], value: true, expect: all('ok:void') },
    "delete_draft_line('stock_use')": { sql: ["select public.delete_draft_line('stock_use', $1, $2) ->> 'deleted' as v", [wp5.useDraftLine, wp5.useVersion]], value: true, expect: all('ok:true') },
    "discard_draft('count') مسوّدة": { sql: ["select public.discard_draft('count', $1, $2) ->> 'status' as v", [wp5.countDraft, wp5.countDraftVersion]], value: true, expect: all('ok:void') },
    "discard_draft('count') مسلَّم": { sql: ["select public.discard_draft('count', $1, $2) ->> 'status' as v", [wp5.countSubmitted, wp5.countSubmittedVersion]], value: true, expect: all('ok:void') },
    "delete_draft_line('count')": { sql: ["select public.delete_draft_line('count', $1, $2) ->> 'deleted' as v", [wp5.countDraftLine, wp5.countDraftVersion]], value: true, expect: all('ok:true') },
    // WP6: مسوّدة الاستلام بـreceipt.draft (المحاسب ممنوع)، وحذف السطر المسعَّر يحذف مبلغه ويّاه.
    "discard_draft('receipt')": { sql: ["select public.discard_draft('receipt', $1, $2) ->> 'status' as v", [wp6.bare, wp6.bareVersion]], value: true, expect: all('ok:void') },
    "delete_draft_line('receipt')": { sql: ["select public.delete_draft_line('receipt', $1, $2) ->> 'deleted' as v", [wp6.line, wp6.version]], value: true, expect: all('ok:true') },
    // WP7: مسوّدة المرتجع بـreceipt.draft (المحاسب ممنوع)، وحذف السطر يحذف مقبوله ويّاه.
    "discard_draft('supplier_return')": { sql: ["select public.discard_draft('supplier_return', $1, $2) ->> 'status' as v", [wp7.bare, wp7.bareVersion]], value: true, expect: all('ok:void') },
    "delete_draft_line('supplier_return')": { sql: ["select public.delete_draft_line('supplier_return', $1, $2) ->> 'deleted' as v", [wp7.line, wp7.version]], value: true, expect: all('ok:true') },
    // 0011: نسخة الافتتاح الملغى بـopening.post (المالك والمدير)، والمخزن العامّ بنطاق الأمين (فلو فرع الافتتاح صار transfer.post
    // ينجح الأمين وينمسك).
    "copy_doc_to_draft('opening')": { sql: ["select public.copy_doc_to_draft('opening', $1, gen_random_uuid(), gen_random_uuid()) ->> 'status' as v", [v11.opening]], value: true, expect: all('ok:draft') },
    // 0016: معدّل الخلطة بفعل التفعيل، وسطر الكلفة بفعل costs.load لأدوار الكلفة (مشغّل المعمل ممنوع)، وسطر المدخلات بفعل التسويد
    // (المحاسب ممنوع)؛ والنسخة بعد إضافة المعدّل وسطر الكلفة.
    "delete_draft_line('recipe_cost_rate')": { sql: ["select public.delete_draft_line('recipe_cost_rate', $1, $2) ->> 'deleted' as v", [p3.draftRate, p3.draftVersionNo]], value: true, expect: all('ok:true') },
    "delete_draft_line('production_cost')": { sql: ["select public.delete_draft_line('production_cost', $1, $2) ->> 'deleted' as v", [p3.draftCost, p3.draftBatchVersion]], value: true, expect: all('ok:true') },
    "delete_draft_line('production_input')": { sql: ["select public.delete_draft_line('production_input', $1, $2) ->> 'deleted' as v", [p3.draftInput, p3.draftBatchVersion]], value: true, expect: all('ok:true') },
  };
  for (const [label, row] of Object.entries(KIND_ROWS)) {
    const got = {};
    for (const role of ROLES) {
      try {
        const result = await db.asUser(USERS[role], (q) => q(row.sql[0], row.sql[1]));
        got[role] = row.value ? `ok:${result.rows[0].v}` : 'ok';
      } catch (error) {
        got[role] = error.message;
      }
    }
    t.same(got, row.expect, `${label}: كل دور بنتيجته`);
  }
  // «الكلّ مثل المالك بكلّ شيء» (0034): كلّ خانة لكلّ دور = خانة المالك، إلّا إدارة الأعضاء: المالك وحده وغيره forbidden.
  const MEMBERS = ['add_member', 'add_member_v2', 'archive_member', 'invite_code', 'set_member_role', 'set_member_scopes', 'set_member_scopes_v2'];
  const notLikeOwner = [...Object.entries(ROWS), ...Object.entries(KIND_ROWS)]
    .filter(([fn]) => !MEMBERS.includes(fn) && !['can', 'leave_my_org', 'my_workspace'].includes(fn))
    .flatMap(([fn, row]) => ROLES.filter((role) => row.expect[role] !== row.expect.owner).map((role) => `${fn} × ${role}`));
  t.same(notLikeOwner, [], 'كلّ دور بنتيجة المالك في كلّ دالّة عدا إدارة الأعضاء');
  t.same(
    MEMBERS.map((fn) => ROLES.filter((role) => role !== 'owner').map((role) => ROWS[fn].expect[role])),
    MEMBERS.map(() => ROLES.filter((role) => role !== 'owner').map(() => 'forbidden')),
    'إدارة الأعضاء: كلّ عضو غير المالك forbidden في دوالّها السبع',
  );
  t.same(
    MEMBERS.map((fn) => ROWS[fn].expect.owner.split(':')[0]),
    MEMBERS.map(() => 'ok'),
    'ضابط إيجابي: المالك ينجح في دوالّ إدارة الأعضاء السبع',
  );
  t.same(
    ['set_period_lock', 'record_opening_balance', 'void_party_entry', 'post_receipt', 'void_receipt', 'post_count', 'close_flock', 'reopen_flock', 'record_bird_sale', 'set_halls_note', 'record_production'].map((fn) => [ROWS[fn].expect.hall_worker, ROWS[fn].expect.viewer]),
    ['set_period_lock', 'record_opening_balance', 'void_party_entry', 'post_receipt', 'void_receipt', 'post_count', 'close_flock', 'reopen_flock', 'record_bird_sale', 'set_halls_note', 'record_production'].map((fn) => [ROWS[fn].expect.owner, ROWS[fn].expect.owner]),
    'عامل القاعة والمشاهد يقفلان الفترة ويفتتحان ويلغيان ويرحّلان الاستلام والجرد ويغلقان الدورة ويعيدان فتحها ويبيعان ويكتبان ملاحظة اليوم وينتجون (كالمالك)',
  );
  t.same(
    ['can_see_cost', 'can_see_accounts', 'can_see_sales', 'in_scope_division', 'in_scope_site', 'in_scope_wh', 'in_scope_book'].map((fn) => ROLES.map((role) => ROWS[fn].expect[role])),
    ['can_see_cost', 'can_see_accounts', 'can_see_sales', 'in_scope_division', 'in_scope_site', 'in_scope_wh', 'in_scope_book'].map(() => ROLES.map(() => 'ok:true')),
    'الكلفة والحسابات والمبيعات مرئية لكلّ دور، والنطاق المنشأة كلّها (ولو بصفوف نطاق قديمة)',
  );

  // ── الكتابة المباشرة بالبيانات الأساسية (Q1، §2.12): كل جدول × دور، إدخال وتعديل، والمسموح بضابط إيجابي بكل خانة ─────────
  // منذ 0034 كلّ دور يدخل ويعدّل كلّ جدول منها (كالمالك)، والمسموح لكلّ أمر = can(فعله) بـpermissions.ts نفسها (السياسة تنادي can()
  // والشاشة تخفي بها). الممنوع لو رجع: الإدخال يرفضه RLS (42501) أو حارس السطر (forbidden)، والتعديل صفر صفوف.
  const EVERYONE = [...ROLES];
  const someId = async (table) => (await db.admin(`select id from public.${table} where org_id = $1 order by created_at, id limit 1`, [org])).rows[0].id;
  const pack = await someId('pack_types');
  const category = await db.asUser(USERS.owner, async (q) => (await q("insert into public.item_categories (name) values ('أعلاف') returning id")).rows[0].id, { commit: true });
  const unit = await db.asUser(USERS.owner, async (q) => (await q("insert into public.item_units (item_id, label, factor_to_base) values ($1, 'شوال', 70) returning id", [farm.item])).rows[0].id, { commit: true });
  const expense = await someId('expense_categories');
  const WRITES = {
    sites: {
      allowed: EVERYONE,
      insert: ["insert into public.sites (division_id, name, kind) values ($1, 'حقل النور', 'farm')", [broiler]],
      update: ['update public.sites set name = name where id = $1', [farm.site]],
    },
    warehouses: {
      allowed: EVERYONE,
      insert: ["insert into public.warehouses (division_id, site_id, name, kind) values ($1, $2, 'مخزن ثانٍ', 'farm')", [broiler, farm.site]],
      update: ['update public.warehouses set name = name where id = $1', [farm.store]],
    },
    pack_types: {
      allowed: EVERYONE,
      insert: ["insert into public.pack_types (label, dimension, factor) values ('كارتون 12 طبقة', 'count', 360)", []],
      update: ['update public.pack_types set label = label where id = $1', [pack]],
    },
    item_categories: {
      allowed: EVERYONE,
      insert: ["insert into public.item_categories (name) values ('إضافات')", []],
      update: ['update public.item_categories set name = name where id = $1', [category]],
    },
    // 0013 (قرار المالك 2026-11-02): الأمين يضيف مادة ووحدتها (item.create)، ولا يعدّل عليهما ولا يضيف مخزناً (stores.manage).
    items: {
      allowed: EVERYONE,
      insert: ["insert into public.items (name, kind, base_unit) values ('صويا 46%', 'raw', 'kg')", []],
      update: ['update public.items set name = name where id = $1', [farm.item]],
    },
    item_units: {
      allowed: EVERYONE,
      insert: ["insert into public.item_units (item_id, label, factor_to_base) values ($1, 'طن', 1000)", [farm.item]],
      update: ['update public.item_units set label = label where id = $1', [unit]],
    },
    expense_categories: {
      allowed: EVERYONE,
      insert: ["insert into public.expense_categories (name) values ('كهرباء')", []],
      update: ['update public.expense_categories set name = name where id = $1', [expense]],
    },
    // WP3 (Q1): الجهة يضيفها الأمين هم (مورّداً، party.create)، ويعدّلها المحاسب والمدير (parties.manage)؛ والصندوق للمحاسب والمدير.
    parties: {
      allowed: EVERYONE,
      insert: ["insert into public.parties (name, is_supplier) values ('مورّد جديد', true)", []],
      update: ['update public.parties set name = name where id = $1', [ledger.debtor]],
    },
    cash_accounts: {
      allowed: EVERYONE,
      insert: ["insert into public.cash_accounts (name, kind) values ('صندوق ثالث', 'wallet')", []],
      update: ['update public.cash_accounts set name = name where id = $1', [ledger.box]],
    },
    // WP4 (§2.5): مسوّدات الافتتاح (opening.post) والتحويل (transfer.post، المرسِل بنطاق الأمين). إدخال السطر الممنوع يرفضه حارس
    // السطر نفسه (forbidden، قبل RLS)، وتعديله الممنوع صفر صفوف (USING يحجب الصفّ قبل الحارس).
    opening_docs: {
      allowed: EVERYONE,
      insert: ['insert into public.opening_docs (warehouse_id, on_date) values ($1, public.app_today() - 3)', [generalStore]],
      update: ['update public.opening_docs set note = note where id = $1', [stock.draftOpening]],
    },
    opening_lines: {
      allowed: EVERYONE,
      insertDenied: 'forbidden',
      insert: ['insert into public.opening_lines (doc_id, item_id, qty_base, value) values ($1, $2, 1, 750)', [stock.draftOpening, stock.diesel]],
      update: ['update public.opening_lines set qty_base = qty_base where id = $1', [stock.openingLine]],
    },
    transfers: {
      allowed: EVERYONE,
      insert: ['insert into public.transfers (from_warehouse_id, to_warehouse_id, moved_on) values ($1, $2, public.app_today())', [generalStore, millRaw]],
      update: ['update public.transfers set note = note where id = $1', [stock.draft]],
    },
    transfer_lines: {
      allowed: EVERYONE,
      insertDenied: 'forbidden',
      insert: ['insert into public.transfer_lines (doc_id, item_id, qty_in_unit) values ($1, $2, 1)', [stock.draft, stock.kerosene]],
      update: ['update public.transfer_lines set qty_in_unit = qty_in_unit where id = $1', [stock.draftLine]],
    },
    // WP5 (§2.5): مسوّدة الصرف (stock_use.post) والجرد (count.enter، والسطر الممنوع يرفضه حارسه بـforbidden)، وكلفة سطر الجرد المسلَّم
    // (count.approve، وحارسها يرفض الممنوع قبل RLS).
    stock_uses: {
      allowed: EVERYONE,
      insert: ['insert into public.stock_uses (warehouse_id, category_id, used_on) values ($1, $2, public.app_today())', [generalStore, wp5.category]],
      update: ['update public.stock_uses set note = note where id = $1', [wp5.useDraft]],
    },
    stock_use_lines: {
      allowed: EVERYONE,
      insertDenied: 'forbidden',
      insert: ['insert into public.stock_use_lines (doc_id, item_id, qty_in_unit) values ($1, $2, 1)', [wp5.useDraft, wp5.oil]],
      update: ['update public.stock_use_lines set qty_in_unit = qty_in_unit where id = $1', [wp5.useDraftLine]],
    },
    stock_counts: {
      allowed: EVERYONE,
      insert: ['insert into public.stock_counts (warehouse_id, counted_on) values ($1, public.app_today())', [generalStore]],
      update: ['update public.stock_counts set note = note where id = $1', [wp5.countDraft]],
    },
    stock_count_lines: {
      allowed: EVERYONE,
      insertDenied: 'forbidden',
      insert: ['insert into public.stock_count_lines (doc_id, item_id, counted_qty) values ($1, $2, 1)', [wp5.countDraft, stock.kerosene]],
      update: ['update public.stock_count_lines set counted_qty = counted_qty where id = $1', [wp5.countDraftLine]],
    },
    stock_count_line_costs: {
      allowed: EVERYONE,
      insertDenied: 'forbidden',
      insert: ['insert into public.stock_count_line_costs (line_id, gain_unit_cost) values ($1, 100)', [wp5.countSubmittedLine]],
      update: ['update public.stock_count_line_costs set gain_unit_cost = gain_unit_cost where id = $1', [wp5.cost]],
    },
  };
  // WP6 (§2.5): الرأس والسطر بـreceipt.draft (السطر الممنوع يرفضه حارسه بـforbidden)، والمبالغ والتحميلات بـreceipt.amounts (حارسها
  // يرفض الممنوع قبل RLS).
  Object.assign(WRITES, {
    receipts: {
      allowed: EVERYONE,
      insert: ['insert into public.receipts (party_id, warehouse_id, received_on) values ($1, $2, public.app_today())', [ledger.fresh, generalStore]],
      update: ['update public.receipts set note = note where id = $1', [wp6.draft]],
    },
    receipt_lines: {
      allowed: EVERYONE,
      insertDenied: 'forbidden',
      insert: ['insert into public.receipt_lines (doc_id, item_id, qty_in_unit) values ($1, $2, 1)', [wp6.draft, stock.kerosene]],
      update: ['update public.receipt_lines set qty_in_unit = qty_in_unit where id = $1', [wp6.line]],
    },
    receipt_amounts: {
      allowed: EVERYONE,
      insertDenied: 'forbidden',
      insert: ['insert into public.receipt_amounts (doc_id, discount) values ($1, 0)', [wp6.bare]],
      update: ['update public.receipt_amounts set discount = discount where id = $1', [wp6.amounts]],
    },
    receipt_line_amounts: {
      allowed: EVERYONE,
      insertDenied: 'forbidden',
      insert: ['insert into public.receipt_line_amounts (line_id, line_total) values ($1, 100)', [wp6.bareLine]],
      update: ['update public.receipt_line_amounts set line_total = line_total where id = $1', [wp6.lineAmount]],
    },
    receipt_charges: {
      allowed: EVERYONE,
      insertDenied: 'forbidden',
      insert: ["insert into public.receipt_charges (doc_id, label, amount, allocate_by, cash_account_id) values ($1, 'نقل', 100, 'value', $2)", [wp6.draft, ledger.box]],
      update: ['update public.receipt_charges set amount = amount where id = $1', [wp6.charge]],
    },
    // WP7 (§2.5): رأس المرتجع وسطره بـreceipt.draft، والمقبول بـreceipt.amounts (حارسه يرفض الممنوع قبل RLS).
    supplier_returns: {
      allowed: EVERYONE,
      insert: ['insert into public.supplier_returns (receipt_id, returned_on) values ($1, public.app_today())', [wp7.receipt]],
      update: ['update public.supplier_returns set note = note where id = $1', [wp7.draft]],
    },
    supplier_return_lines: {
      allowed: EVERYONE,
      insertDenied: 'forbidden',
      insert: ['insert into public.supplier_return_lines (doc_id, receipt_line_id, qty_base) values ($1, $2, 1)', [wp7.empty, wp7.receiptLine]],
      update: ['update public.supplier_return_lines set qty_base = qty_base where id = $1', [wp7.line]],
    },
    // 0015: الخلطة ونسخها وسطورها بفعل recipe.activate (المنشأة كلّها)، ورأس الدفعة وسطرها بالتعديل وحده (الإدراج من
    // create_production باللقطة) بفعل production.draft ونطاق مخزن مدخلاتها.
    recipes: {
      allowed: EVERYONE,
      insert: ["insert into public.recipes (name, output_item_id) values ('خلطة ثالثة', $1)", [p3.output]],
      update: ['update public.recipes set note = note where id = $1', [p3.recipe]],
    },
    recipe_versions: {
      allowed: EVERYONE,
      insert: ['insert into public.recipe_versions (recipe_id, basis_kg) values ($1, 100)', [p3.spare]],
      update: ['update public.recipe_versions set note = note where id = $1', [p3.draftVersion]],
    },
    recipe_lines: {
      allowed: EVERYONE,
      // حارس السطر (definer) يفحص recipe.activate قبل أن تُقيَّم سياسة الإدراج، فالرفض بالفعل لا بالسياسة.
      insertDenied: 'forbidden',
      insert: ["insert into public.recipe_lines (version_id, item_id, qty, unit) values ($1, $2, 10, 'kg')", [p3.draftVersion, p3.bran]],
      update: ['update public.recipe_lines set qty = qty where id = $1', [p3.draftLine]],
    },
    production_batches: {
      allowed: EVERYONE,
      update: ['update public.production_batches set note = note where id = $1', [p3.draftBatch]],
    },
    production_inputs: {
      allowed: EVERYONE,
      update: ['update public.production_inputs set actual_qty_base = actual_qty_base where id = $1', [p3.draftInput]],
    },
    // 0016: معدّل تكاليف الخلطة بفعل التفعيل، وسطر تكاليف الدفعة بفعل costs.load؛ وحارس كلّ منهما (definer) يرفض الممنوع بالفعل قبل
    // سياسة الإدراج، والتعديل الممنوع صفر صفوف (USING وسياسة الكلفة المقيِّدة تحجبان الصفّ).
    recipe_cost_rates: {
      allowed: EVERYONE,
      insertDenied: 'forbidden',
      insert: ['insert into public.recipe_cost_rates (version_id, category_id, amount_per_ton) values ($1, $2, 500)', [p3.draftVersion, p3.transport]],
      update: ['update public.recipe_cost_rates set amount_per_ton = amount_per_ton where id = $1', [p3.draftRate]],
    },
    production_costs: {
      allowed: EVERYONE,
      insertDenied: 'forbidden',
      insert: ['insert into public.production_costs (batch_id, category_id, amount) values ($1, $2, 10)', [p3.draftBatch, p3.transport]],
      update: ['update public.production_costs set amount = amount where id = $1', [p3.draftCost]],
    },
    // 0012: القاعة بفعل flock.manage ونطاق حقلها (in_scope_site)، مثل المخزن بنطاق موقعه.
    halls: {
      allowed: EVERYONE,
      insert: ["insert into public.halls (site_id, name) values ($1, 'قاعة 3')", [farm.site]],
      update: ['update public.halls set name = name where id = $1', [p2.hall]],
    },
    supplier_return_line_amounts: {
      allowed: EVERYONE,
      insertDenied: 'forbidden',
      insert: ['insert into public.supplier_return_line_amounts (line_id, credit_amount) values ($1, 100)', [wp7.bareLine]],
      update: ['update public.supplier_return_line_amounts set credit_amount = credit_amount where id = $1', [wp7.credit]],
    },
  });
  t.same(Object.keys(WRITES).sort(), Object.keys(CLASSES.directWrite).sort(), `الكتابة المباشرة تغطّي directWrite بـclasses.json بالضبط (${Object.keys(WRITES).length} جدول)`);
  let writeCells = 0;
  // الفعل لكل أمر ({ insert, update }، الجهات من 0006) أو واحد للأمرين؛ والمسموح لكل أمر = can(فعله) بـpermissions.ts.
  const actionOf = (table, verb) => (typeof CLASSES.directWrite[table].action === 'string' ? CLASSES.directWrite[table].action : CLASSES.directWrite[table].action[verb]);
  for (const [table, row] of Object.entries(WRITES)) {
    for (const verb of CLASSES.directWrite[table].privileges) {
      const allowed = row[`${verb}Allowed`] ?? row.allowed;
      t.same([...allowed].sort(), ROLES.filter((role) => role === 'owner' || can(role, actionOf(table, verb))).sort(), `${table}.${verb}: المسموح = can(${actionOf(table, verb)}) بـpermissions.ts`);
      const got = {};
      for (const role of ROLES) {
        writeCells += 1;
        const [sql, params] = row[verb];
        try {
          const result = await db.asUser(USERS[role], (q) => q(sql, params));
          got[role] = result.rowCount === 1 ? 'ok' : `rows:${result.rowCount}`;
        } catch (error) {
          got[role] = /row-level security/u.test(error.message) ? 'rls' : error.message;
        }
      }
      const expected = Object.fromEntries(ROLES.map((role) => [role, allowed.includes(role) ? 'ok' : verb === 'insert' ? (row.insertDenied ?? 'rls') : 'rows:0']));
      t.same(got, expected, `${table}.${verb}: كل دور بنتيجته`);
    }
  }
  const writeVerbs = Object.keys(WRITES).reduce((sum, table) => sum + CLASSES.directWrite[table].privileges.length, 0);
  t.eq(writeCells, writeVerbs * ROLES.length, `خانات الكتابة المباشرة: ${writeVerbs} (جدول × أمر) × ${ROLES.length} أدوار`);

  // ── من ليس عضواً فعّالاً لا يرى ولا يفعل شيئاً (0034 رفعت الأدوار لا العضوية) ───────────────────────────────────────
  // بلا منشأة (الضيف)، ومدعوّ لم يقبل، وعضو أُرشف بعد أن عمل مديراً: الهويّة false، والجداول صفر صفوف، والقرّاء والكتّاب يرفضون.
  const archivedUser = id(22);
  await db.admin('insert into auth.users (id, phone, phone_confirmed_at) values ($1, $2, now())', [archivedUser, phone(22)]);
  const archivedMember = await db.asUser(USERS.owner, async (q) => (await q("select public.add_member($1, 'manager', 'مدير سابق') as id", [local(phone(22))])).rows[0].id, { commit: true });
  await db.acceptInvite(USERS.owner, archivedUser, archivedMember);
  const before = await db.asUser(archivedUser, async (q) => (await q('select public.can_see_cost() as v')).rows[0].v);
  t.eq(before, true, 'ضابط: المدير قبل أرشفته يرى الكلفة');
  await db.asUser(USERS.owner, (q) => q('select public.archive_member($1)', [archivedMember]), { commit: true });
  const OUTSIDE = {
    identity: ["select public.can('read') or public.can_see_cost() or public.can_see_accounts() or public.can_see_sales() or public.in_scope_wh($1) or public.in_scope_site($2) or public.in_scope_division($3) or public.in_scope_book($4) as v", [generalStore, farm.site, broiler, millBook]],
    tables: ['select (select count(*) from public.items) + (select count(*) from public.warehouses) + (select count(*) from public.stock_lots) + (select count(*) from public.party_entries) + (select count(*) from public.cash_moves) + (select count(*) from public.flocks) + (select count(*) from public.sales_invoices) as v', []],
    stock_on_hand: ["select jsonb_array_length(public.stock_on_hand($1, null, 50) -> 'rows') as v", [generalStore]],
    money_overview: ["select public.money_overview() -> 'debts' ->> 'receivable' as v", []],
    flocks_overview: ["select jsonb_array_length(public.flocks_overview() -> 'sites') as v", []],
    set_period_lock: ['select public.set_period_lock(public.app_today() - 3) as v', []],
    record_party_payment: ['select public.record_party_payment(gen_random_uuid(), $1, $2, 1000, $3, public.app_today(), gen_random_uuid()) as v', [ledger.debtor, millBook, ledger.box]],
    // 0044: أقسام الحسابات وسطر الحساب.
    account_sections: ['select public.account_sections() is not null as v', []],
    record_account_line: ["select public.record_account_line(gen_random_uuid(), gen_random_uuid(), $1, 'chicks', 1, public.app_today(), 10, 'chick', 750, null, null, null, false, null, null, null, null, null, 'IQD') as v", [p44.party]],
    // 0045: حال الهاتف وتفعيله.
    push_status: ["select public.push_status(null) ->> 'state' as v", []],
    push_subscribe: ["select public.push_subscribe($1, $2, $3, $4) ->> 'state' as v", pushArgs('owner')],
  };
  const outsiders = { guest: SPARE.guest, pending: SPARE.pending, archived: archivedUser };
  const seen = {};
  for (const [who, user] of Object.entries(outsiders)) {
    seen[who] = {};
    for (const [label, [sql, params]] of Object.entries(OUTSIDE)) {
      try {
        seen[who][label] = `ok:${(await db.asUser(user, (q) => q(sql, params))).rows[0].v}`;
      } catch (error) {
        seen[who][label] = error.message;
      }
    }
  }
  const NOTHING = {
    identity: 'ok:false', tables: 'ok:0', stock_on_hand: 'out_of_scope', money_overview: 'forbidden', flocks_overview: 'forbidden', set_period_lock: 'forbidden', record_party_payment: 'forbidden',
    account_sections: 'forbidden', record_account_line: 'forbidden', push_status: 'forbidden', push_subscribe: 'forbidden',
  };
  t.same(seen, { guest: NOTHING, pending: NOTHING, archived: NOTHING }, 'بلا منشأة ومدعوّ لم يقبل وعضو مؤرشَف: لا هويّة ولا صفوف ولا قارئ ولا كاتب');
  const hintOf = async (user, sql, params) => db.asUser(user, (q) => q(sql, params)).then(() => 'ما رمى', (error) => `${error.message}: ${error.hint}`);
  t.same(
    [await hintOf(archivedUser, 'select public.set_period_lock(public.app_today() - 3)', []), await hintOf(USERS.manager, "select public.set_member_role($1, 'viewer')", [member.viewer])],
    ['forbidden: لست عضواً فعّالاً في منشأة.', 'forbidden: إضافة الموظفين وحذفهم وتغيير أدوارهم لمالك المنشأة فقط.'],
    'تلميح forbidden بسببيه الباقيين: من ليس عضواً فعّالاً، وإدارة الأعضاء لغير المالك',
  );

  // ── ما بين المنشآت كما كان: شيء منشأة أخرى خارج النطاق لكلّ دور ─────────────────────────────────────────────────────
  const otherOwner = id(23);
  await db.admin('insert into auth.users (id, phone, phone_confirmed_at) values ($1, $2, now())', [otherOwner, phone(23)]);
  await db.asUser(otherOwner, (q) => q("select public.create_my_org('منشأة أخرى للمصفوفة', 'مالكها')"), { commit: true });
  const otherOrg = (await db.admin('select org_id from public.members where user_id = $1', [otherOwner])).rows[0].org_id;
  const other = (await db.admin("select (select id from public.warehouses where org_id = $1 and kind = 'general') as wh, (select id from public.divisions where org_id = $1 and kind = 'broiler') as division, (select id from public.ledger_books where org_id = $1 limit 1) as book", [otherOrg])).rows[0];
  // 0035 في منشأة أخرى: فوج قائم فيها، فالورقة والغاز وإرسال العلف عليه «غير موجود في منشأتك» لكلّ دور، والمركون منه لا يُحسم.
  const otherFlock = await db.asUser(
    otherOwner,
    async (q) => {
      const one = async (sql, params) => Object.values((await q(sql, params)).rows[0])[0];
      const site = await one("insert into public.sites (division_id, name, kind) values ($1, 'حقل المنشأة الأخرى', 'farm') returning id", [other.division]);
      const hall = await one("insert into public.halls (site_id, name) values ($1, 'قاعة أخرى') returning id", [site]);
      return one("select public.open_flock($1, public.app_today() - 3, 100, 0, null, gen_random_uuid()) ->> 'flock_id'", [hall]);
    },
    { commit: true },
  );
  // 0044 في منشأة أخرى: جهة بسطر أفراخ «باقٍ» وحسابَي دولار برصيد سابق ونقل بينهما؛ فكلّ كاتب وقارئ عليها «غير موجود في منشأتك» لكلّ دور.
  const otherAccounts = await db.asUser(
    otherOwner,
    async (q) => {
      const one = async (sql, params) => Object.values((await q(sql, params)).rows[0])[0];
      const party = await one("insert into public.parties (name, is_customer) values ('زبون المنشأة الأخرى', true) returning id");
      const line = await one('select gen_random_uuid()');
      await q("select public.record_account_line(gen_random_uuid(), $1, $2, 'chicks', 1, public.app_today(), 50, 'chick', null, null, null, null, false, null, null, null, null, null, 'IQD')", [line, party]);
      await q("select public.open_account(gen_random_uuid(), $1, 'medicine', 'USD')", [party]);
      await q("select public.open_account(gen_random_uuid(), $1, 'hatching_eggs', 'USD')", [party]);
      const entry = await one("select public.record_fx_opening(gen_random_uuid(), gen_random_uuid(), $1, 'medicine', 30, public.app_today() - 3) -> 'entry' ->> 'id'", [party]);
      const transfer = await one("select public.record_account_transfer(gen_random_uuid(), gen_random_uuid(), $1, 'medicine', $1, 'hatching_eggs', 5, public.app_today(), null, 'USD') -> 'transfer' ->> 'id'", [party]);
      return { party, line, entry, transfer };
    },
    { commit: true },
  );
  const ACROSS = {
    identity: ['select public.in_scope_wh($1) or public.in_scope_division($2) or public.in_scope_book($3) as v', [other.wh, other.division, other.book]],
    stock_on_hand: ["select jsonb_array_length(public.stock_on_hand($1, null, 50) -> 'rows') as v", [other.wh]],
    rows: ['select count(*)::int as v from public.warehouses where org_id = $1', [otherOrg]],
    hall_sheet: ["select public.hall_sheet($1) -> 'flock' ->> 'id' as v", [otherFlock]],
    set_flock_gas: ["select public.set_flock_gas($1, public.app_today(), 3, null, gen_random_uuid(), false) ->> 'status' as v", [otherFlock]],
    send_flock_feed: ["select public.send_flock_feed(gen_random_uuid(), gen_random_uuid(), gen_random_uuid(), $1, $2, 1, public.app_today()) ->> 'status' as v", [otherFlock, p19.feedItem]],
    // 0036: الهلاكات مرّة والغاز المضاف على وجبة منشأة أخرى، بنداء مباشر ومن الطابور (لا ركن لما ليس في المنشأة).
    set_flock_dead: ["select public.set_flock_dead($1, public.app_today(), 4, gen_random_uuid(), false) ->> 'status' as v", [otherFlock]],
    set_flock_dead_queued: ["select public.set_flock_dead($1, public.app_today(), 4, gen_random_uuid(), true) ->> 'status' as v", [otherFlock]],
    add_flock_gas: ["select public.add_flock_gas($1, public.app_today(), 2, gen_random_uuid(), false) ->> 'status' as v", [otherFlock]],
    add_flock_gas_queued: ["select public.add_flock_gas($1, public.app_today(), 2, gen_random_uuid(), true) ->> 'status' as v", [otherFlock]],
    // 0037: الكاز على وجبة منشأة أخرى، بنداء مباشر ومن الطابور (لا ركن لما ليس في المنشأة).
    set_flock_kerosene: ["select public.set_flock_kerosene($1, public.app_today(), 120, null, gen_random_uuid(), false) ->> 'status' as v", [otherFlock]],
    set_flock_kerosene_queued: ["select public.set_flock_kerosene($1, public.app_today(), 120, null, gen_random_uuid(), true) ->> 'status' as v", [otherFlock]],
    // 0042: التسويق وإضافته والرصيد السابق على وجبة منشأة أخرى، بنداء مباشر ومن الطابور (لا ركن لما ليس في المنشأة).
    set_flock_eggs_out: ["select public.set_flock_eggs_out($1, public.app_today(), 600, null, gen_random_uuid(), false) ->> 'status' as v", [otherFlock]],
    set_flock_eggs_out_queued: ["select public.set_flock_eggs_out($1, public.app_today(), 600, null, gen_random_uuid(), true) ->> 'status' as v", [otherFlock]],
    add_flock_eggs_out: ["select public.add_flock_eggs_out($1, public.app_today(), 200, gen_random_uuid(), false) ->> 'status' as v", [otherFlock]],
    add_flock_eggs_out_queued: ["select public.add_flock_eggs_out($1, public.app_today(), 200, gen_random_uuid(), true) ->> 'status' as v", [otherFlock]],
    set_flock_eggs_opening: ["select public.set_flock_eggs_opening($1, 2400, 0, gen_random_uuid(), false) ->> 'status' as v", [otherFlock]],
    set_flock_eggs_opening_queued: ["select public.set_flock_eggs_opening($1, 2400, 0, gen_random_uuid(), true) ->> 'status' as v", [otherFlock]],
    // 0044: جهة منشأة أخرى وسطرها وقيدها ونقلها لكلّ كاتب وقارئ، والنقل من حساب في المنشأة إلى جهتها.
    open_account: ["select public.open_account(gen_random_uuid(), $1, 'feed', 'IQD') ->> 'status' as v", [otherAccounts.party]],
    record_account_line: ["select public.record_account_line(gen_random_uuid(), gen_random_uuid(), $1, 'chicks', 1, public.app_today(), 10, 'chick', 750, null, null, null, false, null, null, null, null, null, 'IQD') ->> 'status' as v", [otherAccounts.party]],
    price_account_line: ["select public.price_account_line(gen_random_uuid(), $1, 1, 750, null) ->> 'status' as v", [otherAccounts.line]],
    void_account_line: ["select public.void_account_line(gen_random_uuid(), $1, 'سطر مكرّر') ->> 'status' as v", [otherAccounts.line]],
    record_account_transfer: ["select public.record_account_transfer(gen_random_uuid(), gen_random_uuid(), $1, 'medicine', $2, 'medicine', 5, public.app_today(), null, 'USD') ->> 'status' as v", [p44.party, otherAccounts.party]],
    void_account_transfer: ["select public.void_account_transfer(gen_random_uuid(), $1, 'نقل خاطئ') ->> 'status' as v", [otherAccounts.transfer]],
    record_fx_payment: ["select public.record_fx_payment(gen_random_uuid(), gen_random_uuid(), $1, 'medicine', -1, 5, public.app_today(), null) ->> 'status' as v", [otherAccounts.party]],
    record_fx_opening: ["select public.record_fx_opening(gen_random_uuid(), gen_random_uuid(), $1, 'hatching_eggs', 5, public.app_today()) ->> 'status' as v", [otherAccounts.party]],
    void_fx_entry: ["select public.void_fx_entry(gen_random_uuid(), $1, 'رصيد خاطئ') ->> 'status' as v", [otherAccounts.entry]],
    account_sheet: ["select public.account_sheet($1, 'chicks', null) ->> 'currency' as v", [otherAccounts.party]],
    section_accounts: ["select jsonb_array_length(public.section_accounts('chicks', 'المنشأة الأخرى') -> 'accounts') as v", []],
  };
  const across = {};
  for (const role of ROLES) {
    across[role] = {};
    for (const [label, [sql, params]] of Object.entries(ACROSS)) {
      try {
        across[role][label] = `ok:${(await db.asUser(USERS[role], (q) => q(sql, params))).rows[0].v}`;
      } catch (error) {
        across[role][label] = error.message;
      }
    }
  }
  t.same(
    across,
    all({
      identity: 'ok:false', stock_on_hand: 'out_of_scope', rows: 'ok:0', hall_sheet: 'flock_not_found', set_flock_gas: 'flock_not_found', send_flock_feed: 'flock_not_found',
      set_flock_dead: 'flock_not_found', set_flock_dead_queued: 'flock_not_found', add_flock_gas: 'flock_not_found', add_flock_gas_queued: 'flock_not_found',
      set_flock_kerosene: 'flock_not_found', set_flock_kerosene_queued: 'flock_not_found',
      set_flock_eggs_out: 'flock_not_found', set_flock_eggs_out_queued: 'flock_not_found', add_flock_eggs_out: 'flock_not_found', add_flock_eggs_out_queued: 'flock_not_found',
      set_flock_eggs_opening: 'flock_not_found', set_flock_eggs_opening_queued: 'flock_not_found',
      open_account: 'party_not_found', record_account_line: 'party_not_found', price_account_line: 'line_not_found', void_account_line: 'line_not_found',
      record_account_transfer: 'party_not_found', void_account_transfer: 'transfer_not_found', record_fx_payment: 'party_not_found',
      record_fx_opening: 'party_not_found', void_fx_entry: 'entry_not_found', account_sheet: 'party_not_found', section_accounts: 'ok:0',
    }),
    'شيء منشأة أخرى: خارج النطاق لكلّ دور، ولا صفّ منها؛ ووجبة منشأة أخرى (0035) لا ورقة لها ولا غاز ولا علف، ولا هلاكات ولا غاز مضاف (0036) ولا كاز (0037) ولا تسويق ولا رصيد بيض سابق (0042) ولو من الطابور، وجهة منشأة أخرى لا حساب لها ولا سطر ولا نقل ولا قيد دولار ولا ورقة (0044)، لكلّ دور',
  );
  // دوالّ التحقّق لـservice_role وحدها (catalog.test)، ومنها verify_hall_sheet (0035): لا يناديها دور ولو صار كالمالك (0034).
  const verifyAs = {};
  for (const role of ROLES) {
    verifyAs[role] = await db.asUser(USERS[role], (q) => q('select count(*) from public.verify_hall_sheet()')).then(() => 'ok', (error) => error.code ?? error.message);
  }
  t.same(verifyAs, all('42501'), 'verify_hall_sheet: لكلّ دور permission denied (42501)، فهي لـservice_role وحدها');
}
