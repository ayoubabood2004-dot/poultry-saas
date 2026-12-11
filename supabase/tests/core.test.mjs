// 0001_core بدور authenticated حقيقي (FOUNDATION حزمة بوستغريس ٤، وشرط «منتهية» للمرحلة 0): منشأة ما تقرأ بغيرها بأي
// جدول (القائمة من الكتالوج)، الكتابة من الدوالّ بس، المالك بس يدعو الموظفين والدعوة ما تنطي وصولاً قبل القبول، آخر
// مالك ما ينزل ولا يطلع، السجلّ على قائمة الكلف وما يتعدّل ولا ينمسح حتى بمفتاح الخادم، قفل الفترة وفتحه للمالك، حدّ
// الرجوع ٧ أيام، والثوابت. كل فحص يدّعي منع معه ضابط إيجابي يثبت إنه يكدر يفشل.
import { sessionOf } from './db.mjs';

const U = {
  aOwner: 'a0000000-0000-4000-8000-000000000001',
  aWorker: 'a0000000-0000-4000-8000-000000000002',
  aManager: 'a0000000-0000-4000-8000-000000000003',
  aViewer: 'a0000000-0000-4000-8000-000000000004',
  aAccountant: 'a0000000-0000-4000-8000-000000000005',
  emailUser: 'a0000000-0000-4000-8000-000000000006',
  aSpare: 'a0000000-0000-4000-8000-000000000007',
  twinPhone: 'a0000000-0000-4000-8000-000000000008',
  twinEmail: 'a0000000-0000-4000-8000-000000000009',
  gmailUser: 'a0000000-0000-4000-8000-00000000000a',
  bOwner: 'b0000000-0000-4000-8000-000000000001',
  bWorker: 'b0000000-0000-4000-8000-000000000002',
};
// الحساب برقم بعمود phone، أو بالبريد: «الرقم@phone.login» (الدخول بلا SMS) يُعدّ رقماً، وأي نطاق ثاني لا.
const ACCOUNT = {
  aOwner: { phone: '9647701000001' },
  aWorker: { phone: '9647701000002' },
  aManager: { phone: '9647701000003' },
  aViewer: { phone: '9647701000004' },
  aAccountant: { phone: '9647701000005' },
  emailUser: { email: '9647701000006@phone.login' },
  aSpare: { phone: '9647701000007' },
  twinPhone: { phone: '9647701000008' },
  twinEmail: { email: '9647701000008@phone.login' },
  gmailUser: { email: '9647701000010@gmail.com' },
  bOwner: { phone: '9647801000001' },
  bWorker: { phone: '9647801000002' },
};
const ZERO = { divisions_per_org: 0, books_per_org: 0, book_codes: 0, orgs_without_owner: 0, scopes_of_archived_members: 0 };

const one = async (q, sql, params) => (await q(sql, params)).rows[0];
const value = async (q, sql, params) => Object.values((await q(sql, params)).rows[0] ?? {})[0];
/** الرمز والتلميح من خطأ بوستغريس (الرمز وحده ما يكفي: التلميح هو اللي يشوفه المستخدم). */
const failure = async (promise) => {
  try {
    await promise;
    return { message: 'ما رمى', hint: '' };
  } catch (error) {
    return { message: error.message, hint: error.hint ?? '' };
  }
};

export default async function (t, db) {
  for (const [key, id] of Object.entries(U)) {
    // مؤكَّد مثل حساب حقيقي يقدر يدخل (0002: الحساب غير المؤكَّد ما ينلكى بالرقم).
    await db.admin(
      'insert into auth.users (id, phone, email, phone_confirmed_at, email_confirmed_at) values ($1, $2::text, $3::text, case when $2::text is not null then now() end, case when $3::text is not null then now() end)',
      [id, ACCOUNT[key].phone ?? null, ACCOUNT[key].email ?? null],
    );
  }

  // سيناريو بعدّة هويّات بمعاملة وحدة ترجع: as(user) يدخل كمستخدم، claims(user) يبدّل المطالبات بس (لدوالّ private بدور
  // صاحب الجداول)، tables() يرجع لدور صاحب الجداول (يتجاوز RLS)، وattempt(sql) يرجّع 'ok' أو رمز الخطأ ويكمل (الناجح يبقى أثره لآخر السيناريو).
  const scenario = (fn) =>
    db.asOwner(async (q) => {
      const claims = (userId) => q("select set_config('request.jwt.claims', $1, true)", [JSON.stringify({ sub: userId, role: 'authenticated' })]);
      const as = async (userId) => {
        await claims(userId);
        await q('set local role authenticated');
      };
      const attempt = async (sql, params) => {
        await q('savepoint s');
        try {
          await q(sql, params);
          await q('release savepoint s');
          return 'ok';
        } catch (error) {
          await q('rollback to savepoint s');
          return error.message;
        }
      };
      const tables = () => q('set local role postgres');
      return fn({ q, as, claims, tables, attempt });
    });
  // يوم ثابت للحزمة (بدور صاحب الجداول، قبل as()).
  const FIXED = '2026-03-15';
  const atDay = (q) => q(`create or replace function public.app_today() returns date language sql stable as $$ select date '${FIXED}' $$`);

  // ── بلا منشأة، وبلا دخول ──────────────────────────────────────────────────────────────────────────────
  const fresh = await db.asUser(U.aOwner, (q) => value(q, 'select public.my_workspace()'));
  t.same([fresh.org_id, fresh.phone, fresh.invites], [null, ACCOUNT.aOwner.phone, []], 'بلا منشأة: org_id فارغ ويرجع رقمه حتى ينطيه للمالك');
  await t.rejects(db.asAnon((q) => q('select public.my_workspace()')), 'anon ما ينفّذ my_workspace', /permission denied/);
  await t.rejects(db.asAnon((q) => q('select * from public.members')), 'anon ما يقرأ الأعضاء', /permission denied/);
  await t.rejects(db.asAnon((q) => q('select * from public.orgs')), 'anon ما يقرأ المنشآت', /permission denied/);

  // ── المشترك ينشئ منشأته ───────────────────────────────────────────────────────────────────────────────
  const created = await db.asUser(U.aOwner, (q) => value(q, "select public.create_my_org('مزرعة الأمل', 'أبو علي')"), { commit: true });
  t.same([created.role, created.org_name, created.divisions], ['owner', 'مزرعة الأمل', ['broiler', 'feed_mill', 'general', 'hatchery', 'layer', 'medicine']], 'المنشئ مالك ويشوف الوحدات الست');
  t.same([created.can_see_cost, created.can_see_accounts, created.can_see_sales], [true, true, true], 'المالك يشوف الكلف والحسابات والمبيعات');
  const again = await db.asUser(U.aOwner, (q) => value(q, "select public.create_my_org('مزرعة الأمل', 'أبو علي')"));
  t.eq(again.org_id, created.org_id, 'إعادة نفس الطلب (جواب ضاع) ترجّع نفس المنشأة');
  const second = await failure(db.asUser(U.aOwner, (q) => q("select public.create_my_org('ثانية', 'أبو علي')")));
  t.same([second.message, second.hint.includes('مزرعة الأمل')], ['already_member', true], 'منشأة ثانية لنفس المستخدم ترفض، وتلميحها يسمّي منشأته');
  await t.rejects(db.asUser(U.aWorker, (q) => q("select public.create_my_org('  ', 'س')")), 'اسم فارغ يرفض', /^invalid_name$/);
  await db.asUser(U.bOwner, (q) => q("select public.create_my_org('مزرعة النور', 'أبو حسن')"), { commit: true });

  const orgA = (await db.admin("select id from public.orgs where name = 'مزرعة الأمل'")).rows[0].id;
  const orgB = (await db.admin("select id from public.orgs where name = 'مزرعة النور'")).rows[0].id;
  t.eq(Number((await db.admin("select count(*) from public.orgs where name = 'مزرعة الأمل'")).rows[0].count), 1, 'ضابط: الإعادة ما أنشأت منشأة ثانية');
  const division = async (org, kind) => (await db.admin('select id from public.divisions where org_id = $1 and kind = $2', [org, kind])).rows[0].id;
  const aBroiler = await division(orgA, 'broiler');
  const aLayer = await division(orgA, 'layer');
  const aGeneral = await division(orgA, 'general');
  const bBroiler = await division(orgB, 'broiler');
  const memberId = async (userId, org) => (await db.admin('select id from public.members where user_id = $1 and org_id = $2', [userId, org])).rows[0].id;

  // ── الكتابة من الدوالّ بس ─────────────────────────────────────────────────────────────────────────────
  await t.rejects(db.asUser(U.aOwner, (q) => q("insert into public.divisions (kind, name) values ('broiler', 'ثانية')")), 'إدخال مباشر بالوحدات يرفض', /permission denied/);
  await t.rejects(db.asUser(U.aOwner, (q) => q("update public.members set role = 'viewer'")), 'تعديل مباشر بالأعضاء يرفض', /permission denied/);
  await t.rejects(db.asUser(U.aOwner, (q) => q('delete from public.ledger_books')), 'حذف مباشر بالدفاتر يرفض', /permission denied/);
  await t.rejects(db.asUser(U.aOwner, (q) => q('select * from public.rpc_refs')), 'rpc_refs ما تنقرا من الواجهة', /permission denied/);

  // ── الدعوة: المالك يدعو برقم الهاتف، والموظف يقبل ────────────────────────────────────────────────────────
  const invited = await db.asUser(
    U.aOwner,
    async (q) => ({
      aWorker: await value(q, "select public.add_member('0770 100 0002', 'hall_worker', 'أبو حسين', array[$1]::uuid[])", [aBroiler]),
      aManager: await value(q, "select public.add_member('+9647701000003', 'manager', 'المدير')"),
      aViewer: await value(q, "select public.add_member('07701000004', 'viewer', 'المشاهد')"),
      aAccountant: await value(q, "select public.add_member('٠٧٧٠١٠٠٠٠٠٥', 'accountant', 'المحاسب')"),
      emailUser: await value(q, "select public.add_member('07701000006', 'storekeeper', 'أمين المخزن', array[$1]::uuid[])", [aGeneral]),
    }),
    { commit: true },
  );
  t.eq(await db.asUser(U.aOwner, (q) => value(q, 'select count(*)::int from public.members where accepted_at is null')), 5, 'المالك دعا خمسة بأشكال أرقام مختلفة (ويّا صاحب البريد)');
  const pending = await db.asUser(U.aWorker, (q) => value(q, 'select public.my_workspace()'));
  t.same(
    [pending.org_id, pending.invites.map((i) => [i.member_id, i.org_name, i.role])],
    [null, [[invited.aWorker, 'مزرعة الأمل', 'hall_worker']]],
    'المدعوّ يشوف دعوته باسم المنشأة ودوره، بلا منشأة بعد',
  );
  const beforeAccept = await db.asUser(U.aWorker, (q) =>
    one(q, "select public.auth_org() as org, (select count(*)::int from public.members) as members, public.in_scope_division($1) as scope, public.can('flock_day.save') as can", [aBroiler]),
  );
  t.same(beforeAccept, { org: null, members: 0, scope: false, can: false }, 'الدعوة ما تنطي أي وصول قبل القبول');
  await t.rejects(db.asUser(U.aManager, (q) => q("select public.accept_invite_code($1, '000000')", [invited.aWorker])), 'دعوة غيره ما يقبلها', /^invite_not_found$/);
  for (const key of Object.keys(invited)) {
    await db.acceptInvite(U.aOwner, U[key], invited[key]);
  }
  await t.rejects(db.asUser(U.aWorker, (q) => q("select public.accept_invite_code($1, '000000')", [invited.aWorker])), 'الدعوة المقبولة ما تنقبل مرّة ثانية', /^invite_not_found$/);
  const acceptActor = await db.admin(
    "select actor from public.audit_log where table_name = 'members' and op = 'update' and row_id = $1 and old ->> 'accepted_at' is null and new ->> 'accepted_at' is not null",
    [invited.aWorker],
  );
  t.same(acceptActor.rows, [{ actor: U.aWorker }], 'السجلّ يكول الموظف نفسه قبل الدعوة');

  // ── أخطاء الدعوة ──────────────────────────────────────────────────────────────────────────────────────
  const invite = (userId, sql, params) => db.asUser(userId, (q) => q(sql, params));
  await t.rejects(invite(U.aOwner, "select public.add_member('07709999999', 'viewer', 'س')"), 'رقم بلا حساب يرفض', /^user_not_found$/);
  await t.rejects(invite(U.aOwner, "select public.add_member('12345', 'viewer', 'س')"), 'رقم غلط يرفض', /^invalid_phone$/);
  await t.rejects(invite(U.aOwner, "select public.add_member('07701000002', 'viewer', 'س')"), 'عضو موجود يرفض', /^already_in_org$/);
  await t.rejects(
    db.asUser(U.aOwner, async (q) => {
      await q("select public.add_member('07701000007', 'viewer', 'س')");
      await q("select public.add_member('07701000007', 'viewer', 'س')");
    }),
    'مدعوّ ما قبل بعد يرفض مرّة ثانية',
    /^already_in_org$/,
  );
  await t.rejects(invite(U.aOwner, "select public.add_member('07709999999', 'boss', 'س')"), 'دور مو من الثمانية يرفض', /^invalid_role$/);
  await t.rejects(invite(U.aOwner, "select public.add_member('07701000007', 'viewer', 'س', array[$1]::uuid[])", [bBroiler]), 'نطاق بوحدة منشأة ثانية يرفض', /^division_not_found$/);
  await t.rejects(invite(U.aOwner, "select public.add_member('07709999999', 'viewer', 'س', array[$1]::uuid[])", [bBroiler]), 'الوحدات تنفحص قبل الرقم (رقم مجهول ما يتميّز)', /^division_not_found$/);
  await t.rejects(invite(U.aOwner, "select public.add_member('07701000008', 'viewer', 'س')"), 'رقم بحسابين حيّين (عمود الهاتف وبريد الدخول) يرفض ما يختار واحد بصمت', /^phone_ambiguous$/);
  await t.rejects(invite(U.aOwner, "select public.add_member('07701000010', 'viewer', 'س')"), 'بريد بغير نطاق phone.login ما يُعدّ رقماً', /^user_not_found$/);
  const managerInvites = await failure(invite(U.aManager, "select public.add_member('07709999999', 'viewer', 'س')"));
  t.same([managerInvites.message, managerInvites.hint.includes('لمالك المنشأة')], ['forbidden', true], 'المدير ما يدعو موظفين (المالك بس)، والتلميح يكول منو');
  await t.rejects(invite(U.aWorker, "select public.add_member('07709999999', 'viewer', 'س')"), 'العامل ما يدعو موظفين', /^forbidden$/);

  // عضو منشأة ثانية يندعى (ماكو تسريب «هذا الرقم عضو بمنشأة»)، بس ما يقبل إلا يطلع من منشأته؛ ويرفض الدعوة.
  const crossInvite = await db.asUser(U.aOwner, (q) => value(q, "select public.add_member('07801000001', 'viewer', 'ضيف')"), { commit: true });
  const bPending = await db.asUser(U.bOwner, (q) => value(q, 'select public.my_workspace()'));
  t.same([bPending.org_name, bPending.invites.map((i) => i.org_name)], ['مزرعة النور', ['مزرعة الأمل']], 'عضو منشأة ب يشوف دعوة أ ويبقى بمنشأته');
  const crossCode = await db.asUser(U.aOwner, (q) => value(q, 'select public.invite_code($1)', [crossInvite]), { commit: true });
  const crossAccept = await failure(db.asUser(U.bOwner, (q) => q('select public.accept_invite_code($1, $2)', [crossInvite, crossCode])));
  t.same([crossAccept.message, crossAccept.hint.includes('مزرعة النور')], ['already_member', true], 'ما يقبل وهو عضو بمنشأة ثانية، والتلميح يسمّيها');
  await db.asUser(U.bOwner, (q) => q('select public.decline_invite($1)', [crossInvite]), { commit: true });
  t.same((await db.asUser(U.bOwner, (q) => value(q, 'select public.my_workspace()'))).invites, [], 'الدعوة المرفوضة تختفي');
  await t.rejects(db.asUser(U.bOwner, (q) => q('select public.accept_invite_code($1, $2)', [crossInvite, crossCode])), 'المرفوضة ما تنقبل حتى برمزها', /^invite_not_found$/);
  t.eq(await db.asUser(U.aOwner, (q) => value(q, "select public.add_member('07801000001', 'viewer', 'ضيف')")), crossInvite, 'إعادة الدعوة بعد الرفض بنفس المعرّف');

  // ── تجهيز منشأة ب حتى يصير بكل جدول صفوف للطرفين ──────────────────────────────────────────────────────────
  const bInvite = await db.asUser(U.bOwner, (q) => value(q, "select public.add_member('07801000002', 'hall_worker', 'عامل ب', array[$1]::uuid[])", [bBroiler]), { commit: true });
  await db.acceptInvite(U.bOwner, U.bWorker, bInvite);
  for (const owner of [U.aOwner, U.bOwner]) await db.asUser(owner, (q) => q("select public.set_period_lock(date '2026-01-31')"), { commit: true });
  // المرحلة 1 (0005): المواقع والمخازن وأحجام التعبئة وفئات المصاريف من البذور، والمواد ووحدتها وتصنيفها كتابة مباشرة بسياساتها.
  for (const owner of [U.aOwner, U.bOwner]) {
    await db.asUser(
      owner,
      async (q) => {
        const category = await value(q, "insert into public.item_categories (name) values ('أعلاف') returning id");
        const item = await value(q, "insert into public.items (name, category_id, kind, base_unit) values ('ذرة صفراء', $1, 'raw', 'kg') returning id", [category]);
        const pack = await value(q, "select id from public.pack_types where factor = 50 and dimension = 'mass'");
        await q("insert into public.item_units (item_id, pack_type_id, label, factor_to_base, is_default) values ($1, $2, 'كيس 50 كغم', 50, true)", [item, pack]);
      },
      { commit: true },
    );
  }
  // المرحلة 1 (0006): جهة وصندوق كتابة مباشرة، وافتتاح وقبض بدوالّهما، فبكل جدول دفتر (القيود والتوزيع والحركات والعدّاد) صفوف للطرفين.
  const ledgerOf = {};
  for (const [key, owner] of [['a', U.aOwner], ['b', U.bOwner]]) {
    ledgerOf[key] = await db.asUser(
      owner,
      async (q) => {
        const general = await value(q, "select id from public.divisions where kind = 'general'");
        const book = await value(q, 'select id from public.ledger_books where division_id = $1', [general]);
        await q('select public.set_division_go_live($1, public.app_today() - 3)', [general]);
        const party = await value(q, "insert into public.parties (name, is_customer) values ('أبو علي', true) returning id");
        const box = await value(q, "insert into public.cash_accounts (name, kind) values ('الصندوق', 'cash') returning id");
        await q('select public.record_opening_balance(gen_random_uuid(), $1, $2, 500000, public.app_today() - 3, gen_random_uuid())', [party, book]);
        const payment = await value(q, "select (public.record_party_payment(gen_random_uuid(), $1, $2, 100000, $3, public.app_today(), gen_random_uuid())) ->> 'id'", [party, book, box]);
        // 0024: سند تحويل بين صندوقين لـtransfer_detail (معرّف التحويل = معرّف ساقه الخارجة).
        const bank = await value(q, "insert into public.cash_accounts (name, kind) values ('المصرف', 'bank') returning id");
        const transfer = await value(q, 'select gen_random_uuid()');
        await q('select public.transfer_cash($1, $2, $3, 1000, public.app_today(), null, gen_random_uuid())', [transfer, box, bank]);
        return { book, party, box, payment, transfer };
      },
      { commit: true },
    );
  }

  // المرحلة 1 (0007): افتتاح وتحويل مرحّلان بدوالّهما (فبكل جدول مخزون صفوف للطرفين)، ومسوّدتا افتتاح وتحويل بسطر لمعاينتيهما.
  const stockOf = {};
  for (const [key, owner] of [['a', U.aOwner], ['b', U.bOwner]]) {
    stockOf[key] = await db.asUser(
      owner,
      async (q) => {
        const general = await value(q, "select id from public.warehouses where kind = 'general'");
        const raw = await value(q, "select id from public.warehouses where kind = 'raw'");
        await q("select public.set_division_go_live(d.id, public.app_today() - 3) from public.divisions d where d.kind = 'feed_mill'");
        const fuel = await value(q, "insert into public.items (name, kind, base_unit) values ('كاز أويل', 'fuel', 'L') returning id");
        const spare = await value(q, "insert into public.items (name, kind, base_unit) values ('كاز أبيض', 'fuel', 'L') returning id");
        const opening = async (item) => {
          const doc = await value(q, 'insert into public.opening_docs (warehouse_id, on_date) values ($1, public.app_today() - 3) returning id', [general]);
          await q('insert into public.opening_lines (doc_id, item_id, qty_base, value) values ($1, $2, 100, 80000)', [doc, item]);
          return doc;
        };
        const transfer = async () => {
          const doc = await value(q, 'insert into public.transfers (from_warehouse_id, to_warehouse_id, moved_on) values ($1, $2, public.app_today()) returning id', [general, raw]);
          await q('insert into public.transfer_lines (doc_id, item_id, qty_in_unit) values ($1, $2, 40)', [doc, fuel]);
          return doc;
        };
        const posted = await opening(fuel);
        await q('select public.post_opening_stock($1, (select version from public.opening_docs where id = $1), gen_random_uuid())', [posted]);
        const moved = await transfer();
        await q('select public.post_transfer($1, (select version from public.transfers where id = $1), public.preview_transfer($1) ->> \'plan\', gen_random_uuid())', [moved]);
        return { general, fuel, openingDraft: await opening(spare), transferDraft: await transfer() };
      },
      { commit: true },
    );
  }

  // المرحلة 1 (0008): مصروف نقدي، وصرف مرحَّل (ويّاه مصروف مخزون)، وجرد مرحَّل بنقص (ويّاه كلفة سطره و«فرق جرد»)، فبكل جدول جديد
  // صفوف للطرفين؛ ومسوّدة صرف وجرد مسلَّم لمعاينتيهما.
  const wp5Of = {};
  for (const [key, owner] of [['a', U.aOwner], ['b', U.bOwner]]) {
    const { general, fuel } = stockOf[key];
    const { box } = ledgerOf[key];
    wp5Of[key] = await db.asUser(
      owner,
      async (q) => {
        const division = await value(q, "select id from public.divisions where kind = 'general'");
        const category = await value(q, "insert into public.expense_categories (name) values ('كهرباء') returning id");
        await q("select public.record_expense(gen_random_uuid(), $1, $2, 25000, public.app_today(), 'cash', $3, null, null, null, null, null, 'فاتورة', null, gen_random_uuid())", [category, division, box]);
        const use = async (qty) => {
          const doc = await value(q, 'insert into public.stock_uses (warehouse_id, category_id, used_on) values ($1, $2, public.app_today()) returning id', [general, category]);
          await q('insert into public.stock_use_lines (doc_id, item_id, qty_in_unit) values ($1, $2, $3)', [doc, fuel, qty]);
          return doc;
        };
        const posted = await use(5);
        await q("select public.post_stock_use($1, (select version from public.stock_uses where id = $1), public.preview_stock_use($1) ->> 'plan', gen_random_uuid())", [posted]);
        const count = async (counted) => {
          const doc = await value(q, 'insert into public.stock_counts (warehouse_id, counted_on) values ($1, public.app_today()) returning id', [general]);
          await q('insert into public.stock_count_lines (doc_id, item_id, counted_qty) values ($1, $2, $3)', [doc, fuel, counted]);
          await q('select public.submit_count($1, (select version from public.stock_counts where id = $1), gen_random_uuid())', [doc]);
          return doc;
        };
        const counted = await count(50);
        await q("update public.stock_count_lines set reason = 'تبخّر', reason_diff = diff, reason_expired_diff = expired_diff where doc_id = $1", [counted]);
        await q("select public.post_count($1, (select version from public.stock_counts where id = $1), public.preview_count($1) ->> 'plan', gen_random_uuid())", [counted]);
        return { division, category, useDraft: await use(1), countSubmitted: await count(50) };
      },
      { commit: true },
    );
  }

  // المرحلة 1 (0009): استلام مرحَّل بالمخزن العامّ (سطر مسعَّر، ودفع عند الاستلام من الصندوق، وتحميل بالقيمة لناقل على سطوره
  // المختارة، فحصصه)، فبكل جدول استلام صفوف للطرفين؛ ومسوّدة استلام لمعاينتها.
  const receiptOf = {};
  for (const [key, owner] of [['a', U.aOwner], ['b', U.bOwner]]) {
    const { general, fuel } = stockOf[key];
    const { box } = ledgerOf[key];
    receiptOf[key] = await db.asUser(
      owner,
      async (q) => {
        await q("select public.set_division_go_live(d.id, public.app_today() - 3) from public.divisions d where d.kind = 'general' and d.go_live_on is null");
        const supplier = await value(q, "insert into public.parties (name, is_supplier) values ('مورّد الكاز', true) returning id");
        const carrier = await value(q, "insert into public.parties (name, is_supplier) values ('ناقل الكاز', true) returning id");
        const draft = async () => {
          const doc = await value(q, 'insert into public.receipts (party_id, warehouse_id, received_on) values ($1, $2, public.app_today()) returning id', [supplier, general]);
          const line = await value(q, 'insert into public.receipt_lines (doc_id, item_id, qty_in_unit) values ($1, $2, 10) returning id', [doc, fuel]);
          return { doc, line };
        };
        const posted = await draft();
        await q('insert into public.receipt_line_amounts (line_id, line_total) values ($1, 8000)', [posted.line]);
        await q('insert into public.receipt_amounts (doc_id, paid_now, cash_account_id) values ($1, 3000, $2)', [posted.doc, box]);
        const charge = await value(q, "insert into public.receipt_charges (doc_id, label, amount, allocate_by, payee_party_id) values ($1, 'نقل', 500, 'value', $2) returning id", [posted.doc, carrier]);
        await q('select public.set_charge_lines($1, array[$2]::uuid[], (select version from public.receipts where id = $3))', [charge, posted.line, posted.doc]);
        await q('select public.post_receipt($1, (select version from public.receipts where id = $1), gen_random_uuid())', [posted.doc]);
        return { receiptDraft: (await draft()).doc, posted };
      },
      { commit: true },
    );
  }

  // المرحلة 1 (0010): مرتجع مرحَّل (لتران بمقبول 1,500، فرقه مصروف) وتصحيح سعر بعده (8,000 ← 9,000)، فبكل جدول مرتجع وتصحيح صفوف
  // للطرفين؛ ومسوّدة مرتجع لمعاينتها.
  const wp7Of = {};
  for (const [key, owner] of [['a', U.aOwner], ['b', U.bOwner]]) {
    const { posted } = receiptOf[key];
    wp7Of[key] = await db.asUser(
      owner,
      async (q) => {
        const draft = async (qty) => {
          const doc = await value(q, 'insert into public.supplier_returns (receipt_id, returned_on) values ($1, public.app_today()) returning id', [posted.doc]);
          const line = await value(q, 'insert into public.supplier_return_lines (doc_id, receipt_line_id, qty_base) values ($1, $2, $3) returning id', [doc, posted.line, qty]);
          return { doc, line };
        };
        const returned = await draft(2);
        await q('insert into public.supplier_return_line_amounts (line_id, credit_amount) values ($1, 1500)', [returned.line]);
        await q("select public.post_supplier_return($1, (select version from public.supplier_returns where id = $1), public.preview_supplier_return($1) ->> 'plan', gen_random_uuid())", [returned.doc]);
        await q("select public.post_receipt_revalue($1, 9000, public.preview_receipt_revalue($1, 9000) ->> 'plan', 'فاتورة معدّلة', gen_random_uuid())", [posted.line]);
        return { returnDraft: (await draft(1)).doc, receipt: posted.doc, line: posted.line };
      },
      { commit: true },
    );
  }

  // 0012: حقل لحم بقاعة وفوج مفتوح (1,000 طير)، وجولة يومه ووزن عيّنة، وجولة من الطابور مركونة (0035: بيوم في الفترة المقفلة حتى 31/1، فلا حدّ للأيّام
  // السبعة)، وغاز اليوم (0035)، فبكل جدول من جداول الحقول صفوف للطرفين؛ والفوج لقارئه flock_detail.
  // 0015: خلطة مفعَّلة (100 كغم ذرة لأساس 100 كغم) ودفعة إنتاج مرحَّلة (50 كغم) بمعمل كلّ منشأة، فبكلّ جدول من جداول المعمل
  // صفوف للطرفين؛ والخلطة والدفعة لقارئيهما (recipe_detail وproduction_detail وpreview_production).
  // 0016: معدّل «أجور المعمل» 2,000 لكلّ طنّ على النسخة قبل تفعيلها، ومصروف نقدي بفئته على وحدة المعمل، فالدفعة (50 كغم) تحمل
  // سطر تكاليف 100.00 (2,000 × 50 ÷ 1000) ويحمّله الترحيل من المصروف: صفوف للطرفين في جداول المعدّلات والتكاليف والتحميلات.
  const millOf = {};
  for (const [key, owner] of [['a', U.aOwner], ['b', U.bOwner]]) {
    const { box } = ledgerOf[key];
    millOf[key] = await db.asUser(
      owner,
      async (q) => {
        const raw = await value(q, "select id from public.warehouses where kind = 'raw'");
        const feedWh = await value(q, "select id from public.warehouses where kind = 'feed'");
        const corn = await value(q, "insert into public.items (name, kind, base_unit) values ('ذرة الخلطة', 'raw', 'kg') returning id");
        const output = await value(q, "insert into public.items (name, kind, base_unit) values ('علف الخلطة', 'feed', 'kg') returning id");
        const doc = await value(q, 'insert into public.opening_docs (warehouse_id, on_date) values ($1, public.app_today() - 3) returning id', [raw]);
        await q('insert into public.opening_lines (doc_id, item_id, qty_base, value) values ($1, $2, 100, 90000)', [doc, corn]);
        await q('select public.post_opening_stock($1, (select version from public.opening_docs where id = $1), gen_random_uuid())', [doc]);
        const recipe = await value(q, "insert into public.recipes (name, output_item_id) values ('خلطة الذرة', $1) returning id", [output]);
        const version = await value(q, 'insert into public.recipe_versions (recipe_id, basis_kg) values ($1, 100) returning id', [recipe]);
        await q("insert into public.recipe_lines (version_id, item_id, qty, unit) values ($1, $2, 100, 'kg')", [version, corn]);
        const wages = await value(q, "insert into public.expense_categories (name) values ('أجور المعمل') returning id");
        await q('insert into public.recipe_cost_rates (version_id, category_id, amount_per_ton) values ($1, $2, 2000)', [version, wages]);
        await q('select public.activate_recipe_version($1, (select version from public.recipe_versions where id = $1))', [version]);
        const millDivision = await value(q, "select id from public.divisions where kind = 'feed_mill'");
        await q("select public.record_expense(gen_random_uuid(), $1, $2, 5000, public.app_today(), 'cash', $3, null, null, null, null, null, 'أجور الأسبوع', null, gen_random_uuid())", [wages, millDivision, box]);
        const batch = await value(q, 'select gen_random_uuid()');
        await q('select public.create_production($1, $2, 50, $3, $4, public.app_today())', [batch, version, raw, feedWh]);
        await q("select public.post_production($1, (select version from public.production_batches where id = $1), public.preview_production($1) ->> 'plan_token', gen_random_uuid())", [batch]);
        return { recipe, version, batch };
      },
      { commit: true },
    );
  }

  const flocksOf = {};
  for (const [key, owner, broiler] of [['a', U.aOwner, aBroiler], ['b', U.bOwner, bBroiler]]) {
    flocksOf[key] = await db.asUser(
      owner,
      async (q) => {
        const site = await value(q, "insert into public.sites (division_id, name, kind) values ($1, 'حقل العزل', 'farm') returning id", [broiler]);
        const hall = await value(q, "insert into public.halls (site_id, name) values ($1, 'قاعة 1') returning id", [site]);
        const flock = await value(q, "select public.open_flock($1, public.app_today() - 3, 1000, 0, null, gen_random_uuid()) ->> 'flock_id'", [hall]);
        await q('select public.save_flock_day($1, public.app_today(), 2, 0, 40, null, null, null, null, null, null, null, null, gen_random_uuid(), false)', [flock]);
        await q("select public.save_flock_day($1, date '2026-01-31', 1, null, null, null, null, null, null, null, null, null, null, gen_random_uuid(), true)", [flock]);
        await q('select public.set_flock_gas($1, public.app_today(), 2, null, gen_random_uuid(), false)', [flock]);
        // 0037: وكاز اليوم، فلجدول الكاز صفوف للطرفين.
        await q('select public.set_flock_kerosene($1, public.app_today(), 120, null, gen_random_uuid(), false)', [flock]);
        await q('select public.record_flock_weight($1, public.app_today(), 30, 120.5, gen_random_uuid())', [flock]);
        return { flock, hall };
      },
      { commit: true },
    );
  }

  // 0019: صرف 10 كغم من علف المعمل (ناتج الدفعة المرحَّلة) لفوج كلّ منشأة، وصرف ثانٍ 5 كغم يُلغى، فبجداول الصرف وكلفة الفوج صفوف للطرفين.
  for (const [key, owner] of [['a', U.aOwner], ['b', U.bOwner]]) {
    await db.asUser(
      owner,
      async (q) => {
        const output = await value(q, "select id from public.items where name = 'علف الخلطة'");
        const flock = flocksOf[key].flock;
        await q('select public.record_flock_issue(gen_random_uuid(), gen_random_uuid(), gen_random_uuid(), $1, $2, 10, public.app_today(), null)', [flock, output]);
        const second = await value(q, "select public.record_flock_issue(gen_random_uuid(), gen_random_uuid(), gen_random_uuid(), $1, $2, 5, public.app_today(), null) ->> 'id'", [flock, output]);
        await q("select public.void_flock_issue($1, 'صرف مكرّر', gen_random_uuid())", [second]);
      },
      { commit: true },
    );
  }

  // 0020: تحويل 5 كغم من «ذرة الخلطة» إلى «جريش الخلطة» في مخزن المواد لكلّ منشأة، فبجدول التحويل صفوف للطرفين.
  // 0021: بيع كيلوين من «جريش الخلطة» بالدين لـ«زبون العزل»، فبجداول البيع صفوف للطرفين؛ والفاتورة لقارئها sale_detail.
  const salesOf = {};
  for (const [key, owner] of [['a', U.aOwner], ['b', U.bOwner]]) {
    salesOf[key] = await db.asUser(
      owner,
      async (q) => {
        const corn = await value(q, "select id from public.items where name = 'ذرة الخلطة'");
        const grits = await value(q, "insert into public.items (name, kind, base_unit) values ('جريش الخلطة', 'raw', 'kg') returning id");
        await q('select public.record_conversion(gen_random_uuid(), gen_random_uuid(), $1, 5, $2, 5, public.app_today(), null, null)', [corn, grits]);
        const buyer = await value(q, "insert into public.parties (name, is_customer) values ('زبون العزل', true) returning id");
        return value(q, "select public.record_sale(gen_random_uuid(), gen_random_uuid(), gen_random_uuid(), $1, $2, 2, 1000, public.app_today(), 'credit', null, null) ->> 'id'", [buyer, grits]);
      },
      { commit: true },
    );
  }

  // 0033: فاتورة بسطر من «جريش الخلطة» لـ«زبون العزل» مدفوعة كلّها من صندوق كلّ منشأة، فبجدول السيقان صفوف للطرفين؛ ومخزنها لقارئ موادّ البيع.
  const saleStoreOf = {};
  for (const [key, owner] of [['a', U.aOwner], ['b', U.bOwner]]) {
    saleStoreOf[key] = await db.asUser(
      owner,
      async (q) => {
        const grits = await value(q, "select id from public.items where name = 'جريش الخلطة'");
        const buyer = await value(q, "select id from public.parties where name = 'زبون العزل'");
        const box = await value(q, 'select id from public.cash_accounts order by created_at, id limit 1');
        const store = await value(q, "select id from public.warehouses where kind = 'raw'");
        await q(`select public.record_sale_v2(gen_random_uuid(), gen_random_uuid(), $1, $2, public.app_today(),
          jsonb_build_array(jsonb_build_object('line_id', gen_random_uuid(), 'item_id', $3::uuid, 'qty', '1', 'unit_price', '1000')), 0,
          jsonb_build_array(jsonb_build_object('leg_id', gen_random_uuid(), 'cash_account_id', $4::uuid, 'amount', '1000')), 'سيقان العزل')`, [store, buyer, grits, box]);
        return store;
      },
      { commit: true },
    );
  }

  // 0022: ملاحظة اليوم على «ذرة الخلطة» لكلّ منشأة، فبجدول الملاحظات صفوف للطرفين.
  for (const owner of [U.aOwner, U.bOwner]) {
    await db.asUser(
      owner,
      async (q) => {
        const corn = await value(q, "select id from public.items where name = 'ذرة الخلطة'");
        await q("select public.set_day_note($1, public.app_today(), 'ملاحظة العزل', null)", [corn]);
      },
      { commit: true },
    );
  }

  // 0014: سعر بيع لمادّة الطرفين، فجدول الأسعار بصفوف لكلّ منشأة (والمالك يرى الكلفة، فيقرأها).
  for (const owner of [U.aOwner, U.bOwner]) {
    await db.asUser(
      owner,
      async (q) => {
        const corn = await value(q, "select id from public.items where name = 'ذرة صفراء'");
        await q('select public.set_item_sell_price($1, 1750, null)', [corn]);
      },
      { commit: true },
    );
  }

  // 0017: شراء بنداء واحد لكلّ منشأة (5 لترات كاز بالمخزن العامّ بالدين من «مورّد الكاز»)، فجدول أسعار الشراء بصفوف للطرفين.
  for (const [key, owner] of [['a', U.aOwner], ['b', U.bOwner]]) {
    const { fuel } = stockOf[key];
    await db.asUser(
      owner,
      async (q) => {
        const supplier = await value(q, "select id from public.parties where name = 'مورّد الكاز'");
        await q("select public.record_purchase(gen_random_uuid(), gen_random_uuid(), gen_random_uuid(), $1, $2, public.app_today(), 5, 800, null, 'credit', null, null)", [fuel, supplier]);
      },
      { commit: true },
    );
  }

  // 0026: لكلّ منشأة لقاح في جدول اللاحم بيوم العمر 1 (فوج «قاعة 1» سُكّن قبل ثلاثة أيّام بعمر صفر، فموعده قبل يومين)، وتسجيل دواء
  // وتأشير ذلك الموعد بنداء واحد، فالجداول الخمسة بصفوف للطرفين.
  for (const [key, owner] of [['a', U.aOwner], ['b', U.bOwner]]) {
    await db.asUser(
      owner,
      async (q) => {
        const vaccine = await value(q, "select public.save_vaccine(gen_random_uuid(), 'ND', null, null) ->> 'id'");
        await q("select public.save_vaccine_program('broiler', 42, jsonb_build_array(jsonb_build_object('vaccine_id', $1::uuid, 'age_day', 1)), 0)", [vaccine]);
        await q(`select public.give_to_flocks(gen_random_uuid(), public.app_today(), jsonb_build_array(
          jsonb_build_object('kind', 'log', 'flock_id', $1::uuid, 'id', gen_random_uuid(), 'name', 'فيتامين', 'dose', null),
          jsonb_build_object('kind', 'vaccination', 'flock_id', $1::uuid, 'id', gen_random_uuid(), 'vaccine_id', $2::uuid, 'age_day', 1)))`, [flocksOf[key].flock, vaccine]);
        // 0028: جدول لقاحات خاصّ لـ«قاعة 1» بعد التأشير (اللقاح نفسه بيوم العمر 7)، فجدولا القاعة بصفوف للطرفين.
        const hall = await value(q, 'select hall_id from public.flocks where id = $1', [flocksOf[key].flock]);
        await q("select public.save_hall_vaccine_program($1, 42, jsonb_build_array(jsonb_build_object('vaccine_id', $2::uuid, 'age_day', 7)), 0)", [hall, vaccine]);
      },
      { commit: true },
    );
  }

  // 0028: لكلّ منشأة تذكرة بميزان الأقفاص بوزنة واحدة (100 طير في 10 أقفاص بخابط 300 كغم) على فوج «قاعة 1» أُكملت وفوترت بالدين لـ«زبون العزل»؛
  // و«قاعة 2» بفوج صُرف له 4 كغم «علف الخلطة» ثمّ أُغلقت دورته اليوم بفرق العدّ وإرجاع كيلوغرامين إلى المخزن الذي جاء منه؛ فالجداول الأحد عشر بصفوف
  // للطرفين، والقرّاء الجديدة بتذكرة كلّ منشأة وفاتورتها وفوجها المغلق.
  const birdsOf = {};
  for (const [key, owner] of [['a', U.aOwner], ['b', U.bOwner]]) {
    birdsOf[key] = await db.asUser(
      owner,
      async (q) => {
        const flock = flocksOf[key].flock;
        const { hall_id: hall, site_id: site } = await one(q, 'select hall_id, site_id from public.flocks where id = $1', [flock]);
        const today = await value(q, 'select public.app_today()::text');
        const ticket = await value(q, 'select gen_random_uuid()');
        const data = { site_id: site, on_date: today, method: 'crates', crate_kg: '6',
          stops: [{ id: await value(q, 'select gen_random_uuid()'), hall_id: hall, birds: 100, weighings: [{ id: await value(q, 'select gen_random_uuid()'), crates: 10, gross_kg: '300' }] }] };
        await q('select public.save_weigh_ticket($1, null, $2::jsonb)', [ticket, JSON.stringify(data)]);
        await q('select public.finish_weigh_ticket(gen_random_uuid(), $1, 1)', [ticket]);
        const buyer = await value(q, "select id from public.parties where name = 'زبون العزل'");
        const sale = await value(q, "select public.record_bird_sale(gen_random_uuid(), gen_random_uuid(), $1, 2, $2, 2750, 0, 0, null, null) ->> 'id'", [ticket, buyer]);
        const hall2 = await value(q, "insert into public.halls (site_id, name) values ($1, 'قاعة 2') returning id", [site]);
        const closing = await value(q, "select public.open_flock($1, public.app_today() - 3, 500, 0, null, gen_random_uuid()) ->> 'flock_id'", [hall2]);
        const feed = await value(q, "select id from public.items where name = 'علف الخلطة'");
        await q('select public.record_flock_issue(gen_random_uuid(), gen_random_uuid(), gen_random_uuid(), $1, $2, 4, public.app_today(), null)', [closing, feed]);
        const store = await value(q, 'select warehouse_id from public.flock_issues where flock_id = $1', [closing]);
        await q(`select public.close_flock(gen_random_uuid(), gen_random_uuid(), $1, public.app_today(), 500, 0, jsonb_build_array(jsonb_build_object('item_id', $2::uuid, 'qty', '4')),
          'بيعت خارج النظام', jsonb_build_array(jsonb_build_object('item_id', $2::uuid, 'qty', '2', 'action', 'return', 'warehouse_id', $3::uuid)), null,
          public.flock_close_form($1) ->> 'plan')`, [closing, feed, store]);
        return { ticket, sale, site, closing };
      },
      { commit: true },
    );
  }

  // 0031: ملاحظة يوم في تقرير القاعات لكلّ منشأة (المالك، halls_note.write)، فجدول الملاحظات بصفوف للطرفين.
  for (const owner of [U.aOwner, U.bOwner]) {
    await db.asUser(owner, (q) => q("select public.set_halls_note(public.app_today(), 'ملاحظة العزل', null)"), { commit: true });
  }

  // 0040: ترتيب قسم ولون مادّة وإعدادات ألوان لكلّ منشأة (المالك)، فجداولها الثلاثة بصفوف للطرفين.
  for (const owner of [U.aOwner, U.bOwner]) {
    await db.asUser(owner, async (q) => {
      const listed = [];
      for (const section of ['feed_materials', 'feed', 'other']) listed.push([section, (await value(q, 'select public.store_section_items($1)', [section])).items.map((x) => x.id)]);
      const [section, ids] = listed.find(([, list]) => list.length > 0);
      await q('select public.set_store_order($1, $2::uuid[], $2::uuid[])', [section, ids]);
      await q("select public.set_item_color($1, 'yellow', 0)", [ids[0]]);
      await q("select public.set_store_colors(true, 'yellow', 'red', 0)");
    }, { commit: true });
  }

  // 0041: ترتيب قاعات «حقل العزل» لكلّ منشأة (المالك) مقلوباً، فجدول ترتيب القاعات بصفوف للطرفين.
  for (const [key, owner] of [['a', U.aOwner], ['b', U.bOwner]]) {
    await db.asUser(owner, async (q) => {
      const ids = (await value(q, 'select public.site_hall_order($1)', [birdsOf[key].site])).halls.map((x) => x.id);
      await q('select public.set_hall_order($1, $2::uuid[], $3::uuid[])', [birdsOf[key].site, [...ids].reverse(), ids]);
    }, { commit: true });
  }

  // 0042: «حقل البيض» بـ«قاعة البيض» وفوج بيّاض لكلّ منشأة (المالك) بإنتاج أمس وتسويقه، وإضافة تسويق اليوم، ورصيد بيض سابق، وتسويق مركون في الفترة المقفلة
  // (تُقفل حتى 2026-01-31)؛ فجدول التسويق بصفوف للطرفين.
  for (const [owner, org] of [[U.aOwner, orgA], [U.bOwner, orgB]]) {
    const layer = await division(org, 'layer');
    await db.asUser(owner, async (q) => {
      const site = await value(q, "insert into public.sites (division_id, name, kind) values ($1, 'حقل البيض', 'farm') returning id", [layer]);
      const hall = await value(q, "insert into public.halls (site_id, name) values ($1, 'قاعة البيض') returning id", [site]);
      const flock = await value(q, "select public.open_flock($1, public.app_today() - 3, 1000, 0, null, gen_random_uuid()) ->> 'flock_id'", [hall]);
      await q('select public.save_flock_day($1, public.app_today() - 1, 1, null, null, null, null, null, 800, 4, 6, null, null, gen_random_uuid(), false)', [flock]);
      await q('select public.set_flock_eggs_out($1, public.app_today() - 1, 500, null, gen_random_uuid(), false)', [flock]);
      await q('select public.add_flock_eggs_out($1, public.app_today(), 200, gen_random_uuid(), false)', [flock]);
      await q('select public.set_flock_eggs_opening($1, 2400, 0, gen_random_uuid(), false)', [flock]);
      await q("select public.set_flock_eggs_out($1, date '2026-01-31', 90, null, gen_random_uuid(), true)", [flock]);
    }, { commit: true });
  }

  // 0044: «أقسام الحسابات» لجهة «أبو علي» في كلّ منشأة (المالك): سطر «بيض المائدة» من «قاعة البيض» (فبجدولي السطور وقاعاتها صفوف)، ونقل منه
  // إلى «الأفراخ» للجهة نفسها، وحساب «الأدوية» بالدولار بقبض 100 دولار (فبجداول القيود بالدولار والصندوق وحركاته صفوف للطرفين).
  for (const [key, owner] of [['a', U.aOwner], ['b', U.bOwner]]) {
    const { party } = ledgerOf[key];
    await db.asUser(owner, async (q) => {
      const layer = await value(q, "select f.id from public.flocks f join public.halls h on h.org_id = f.org_id and h.id = f.hall_id where h.name = 'قاعة البيض' and f.status = 'active'");
      await q(`select public.record_account_line(gen_random_uuid(), gen_random_uuid(), $1, 'table_eggs', 1, public.app_today(), 360, 'egg', 36000, null, null,
        null, false, null, $2::jsonb, null, null, null, 'IQD')`, [party, JSON.stringify([{ flock: layer, eggs: 360 }])]);
      await q("select public.record_account_transfer(gen_random_uuid(), gen_random_uuid(), $1, 'table_eggs', $1, 'chicks', 1000, public.app_today(), null, 'IQD')", [party]);
      await q("select public.open_account(gen_random_uuid(), $1, 'medicine', 'USD')", [party]);
      await q("select public.record_fx_payment(gen_random_uuid(), gen_random_uuid(), $1, 'medicine', -1, 100, public.app_today(), 1300)", [party]);
    }, { commit: true });
  }

  // 0045: «إشعار المساء» لكلّ منشأة (المالك): هاتف يُفعَّل بالمفتاح ويُجرَّب ثمّ يُوقف، وحجزٌ بمفتاح الخادم يطوي التجربتين «retired»؛ فجدولا
  // الاشتراكات والإرسال بصفوف للطرفين وكلّها منتهية، والمفتاح يرجع فارغاً كما بعد الهجرة، فلا يرث ملفّ بعده مفتاحاً ولا عملاً مفتوحاً.
  const pushKey = `B${'C'.repeat(86)}`;
  await db.admin('select private.set_push_key($1)', [pushKey]);
  for (const [n, owner] of [[1, U.aOwner], [2, U.bOwner]]) {
    const endpoint = `https://fcm.googleapis.com/fcm/send/core-isolation-${n}`;
    // المالك دخل فله جلسة قائمة (0045 يربط الاشتراك بجلسة الرمز، وبلاها push_no_session).
    await db.admin("insert into auth.sessions (id, user_id, created_at, updated_at, aal) values ($1, $2, now(), now(), 'aal1') on conflict (id) do nothing",
      [sessionOf(owner), owner]);
    await db.asUser(owner, async (q) => {
      await q('select public.push_subscribe($1, $2, $3, $4)', [endpoint, `B${'D'.repeat(86)}`, 'E'.repeat(22), pushKey]);
      await q('select public.push_test($1)', [endpoint]);
      await q('select public.push_unsubscribe($1)', [endpoint]);
    }, { commit: true });
  }
  await db.admin('begin');
  let pushClaimed;
  try {
    await db.admin('set local role service_role');
    pushClaimed = (await db.admin('select public.push_claim(50, true) as v')).rows[0].v;
  } finally {
    await db.admin(pushClaimed ? 'commit' : 'rollback');
  }
  await db.admin('update private.push_config set public_key = null, updated_at = null where id');
  t.same(
    [pushClaimed.sends, (await db.admin("select status, error, count(*)::int as n from public.push_sends where org_id in ($1, $2) group by 1, 2", [orgA, orgB])).rows,
      (await db.admin('select count(*)::int as n from public.push_subscriptions where org_id in ($1, $2) and retired_at is null', [orgA, orgB])).rows[0].n,
      (await db.admin('select public_key from private.push_config')).rows],
    [[], [{ status: 'skipped', error: 'retired', n: 2 }], 0, [{ public_key: null }]],
    'إشعار المساء للعزل: تجربتان طُويتا «retired» بلا إرسال، ولا هاتف حيّ، والمفتاح فارغ كما بعد الهجرة',
  );

  // 0046: مرتجع سطر فاتورة 0033 كلّه يُردّ نقداً من صندوقها (فبجداول المرتجع وسطوره وردّه صفوف للطرفين)، وفاتورة بالدين لـ«زبون العزل»
  // تُصحَّح بفاتورة بسعر آخر (فبجدول التصحيح صفوف للطرفين)؛ والمرتجع لقارئه sale_return_detail.
  const returnsOf = {};
  for (const [key, owner] of [['a', U.aOwner], ['b', U.bOwner]]) {
    returnsOf[key] = await db.asUser(owner, async (q) => {
      const store = saleStoreOf[key];
      const grits = await value(q, "select id from public.items where name = 'جريش الخلطة'");
      const buyer = await value(q, "select id from public.parties where name = 'زبون العزل'");
      const box = await value(q, 'select id from public.cash_accounts order by created_at, id limit 1');
      const sale = await value(q, "select id from public.sales_invoices where note = 'سيقان العزل'");
      const line = await value(q, 'select id from public.sales_lines where sale_id = $1', [sale]);
      const returned = await value(q, `select public.record_sale_return(gen_random_uuid(), gen_random_uuid(), $1, public.app_today(),
        jsonb_build_array(jsonb_build_object('id', gen_random_uuid(), 'sale_line_id', $2::uuid, 'qty', '1', 'amount', '1000')),
        jsonb_build_array(jsonb_build_object('id', gen_random_uuid(), 'cash_account_id', $3::uuid, 'amount', '1000')), 'مرتجع العزل') ->> 'id'`, [sale, line, box]);
      const wrong = await value(q, `select public.record_sale_v2(gen_random_uuid(), gen_random_uuid(), $1, $2, public.app_today(),
        jsonb_build_array(jsonb_build_object('line_id', gen_random_uuid(), 'item_id', $3::uuid, 'qty', '1', 'unit_price', '900')), 0, '[]'::jsonb, null) ->> 'sale_id'`, [store, buyer, grits]);
      await q(`select public.correct_sale(gen_random_uuid(), $1, 'سعر خطأ', gen_random_uuid(), $2, $3, public.app_today(),
        jsonb_build_array(jsonb_build_object('line_id', gen_random_uuid(), 'item_id', $4::uuid, 'qty', '1', 'unit_price', '950')), 0, '[]'::jsonb, null)`, [wrong, store, buyer, grits]);
      return returned;
    }, { commit: true });
  }

  // ── العزل بكل جدول مستأجر (القائمة من الكتالوج، فجدول جديد يدخل وحده) ──────────────────────────────────────────
  const tenantTables = (await db.admin(`
    select c.relname as name from pg_class c join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public' and c.relkind = 'r'
      and exists (select 1 from pg_attribute a where a.attrelid = c.oid and a.attname = 'org_id' and not a.attisdropped)
    order by 1`)).rows.map((row) => row.name).filter((name) => name !== 'rpc_refs'); // rpc_refs: ما تنقرا أصلاً (فوك)
  t.ok(tenantTables.length >= 6, `جداول مستأجرة من الكتالوج (${tenantTables.join('، ')})`);
  const rowsSeen = (userId, org) =>
    db.asUser(userId, async (q) => {
      const out = { orgs: await one(q, 'select count(*) filter (where id = $1)::int as own, count(*)::int as total from public.orgs', [org]) };
      for (const tbl of tenantTables) {
        out[tbl] = await one(q, `select count(*) filter (where org_id = $1)::int as own, count(*)::int as total from public.${tbl}`, [org]);
      }
      return out;
    });
  for (const [label, userId, org] of [['أ', U.aOwner, orgA], ['ب', U.bOwner, orgB]]) {
    const seen = await rowsSeen(userId, org);
    t.same(Object.entries(seen).filter(([, r]) => r.total !== r.own).map(([tbl]) => tbl), [], `منشأة ${label}: ولا صفّ من غيرها بأي جدول`);
    t.same(Object.entries(seen).filter(([, r]) => r.own === 0).map(([tbl]) => tbl), [], `ضابط: منشأة ${label} تشوف صفوفها بكل جدول`);
  }
  const outsider = await rowsSeen(U.aSpare, null);
  t.same(Object.entries(outsider).filter(([, r]) => r.total !== 0).map(([tbl]) => tbl), [], 'بلا منشأة: ولا صفّ بأي جدول');

  // ── مساحة العامل ونطاقه ───────────────────────────────────────────────────────────────────────────────
  const worker = await db.asUser(U.aWorker, (q) => value(q, 'select public.my_workspace()'));
  t.same([worker.role, worker.divisions, worker.can_see_cost, worker.can_see_sales, worker.invites], ['hall_worker', ['broiler', 'feed_mill', 'general', 'hatchery', 'layer', 'medicine'], true, true, []], 'العامل بعد القبول (0034، «الكلّ مثل المالك»): دوره، ووحدات المنشأة كلّها ولو بصفّ نطاق، والكلف والمبيعات');
  const scope = (userId) =>
    db.asUser(userId, (q) =>
      one(q, 'select public.in_scope_division($1) as broiler, public.in_scope_division($2) as layer, public.in_scope_division($3) as foreign', [aBroiler, aLayer, bBroiler]),
    );
  t.same(await scope(U.aWorker), { broiler: true, layer: true, foreign: false }, 'العامل بصفّ نطاق اللحم: كلّ وحدات منشأته (0034)، وما يعبر لمنشأة ثانية');
  t.same(await scope(U.aManager), { broiler: true, layer: true, foreign: false }, 'المدير بلا صفوف: كل وحداته، وما يعبر لمنشأة ثانية');
  t.same(await scope(U.aViewer), { broiler: true, layer: true, foreign: false }, 'المشاهد بلا صفوف: كلّ وحدات منشأته (0034)، وما يعبر لمنشأة ثانية');
  t.same(await scope(U.aOwner), { broiler: true, layer: true, foreign: false }, 'المالك: كل وحداته');

  // ── السجلّ: على قائمة الكلف، يكول منو وشنو، وما يتعدّل ولا ينحذف ولا ينمسح ─────────────────────────────────────
  const auditCount = (userId) => db.asUser(userId, (q) => value(q, 'select count(*)::int from public.audit_log'));
  t.ok((await auditCount(U.aOwner)) > 0, 'ضابط: المالك يشوف السجلّ');
  t.ok((await auditCount(U.aAccountant)) > 0, 'ضابط: المحاسب يشوف السجلّ');
  // 0034 («الكلّ مثل المالك»): السجلّ تحت سياسة الكلفة، والكلفة لكلّ عضو، فكلّهم يرونه كالمالك.
  const ownerAudit = await auditCount(U.aOwner);
  t.same([await auditCount(U.aWorker), await auditCount(U.aViewer), await auditCount(U.emailUser)], [ownerAudit, ownerAudit, ownerAudit], 'عامل القاعة والمشاهد وأمين المخزن يرون السجلّ كلّه كالمالك');
  t.eq(await auditCount(U.aSpare), 0, 'بلا منشأة: لا سجلّ');
  const addActor = await db.admin("select actor from public.audit_log where table_name = 'members' and op = 'insert' and row_id = $1", [invited.aWorker]);
  t.same(addActor.rows, [{ actor: U.aOwner }], 'السجلّ يكول منو دعا العامل');
  const roleChange = await db.asUser(U.aOwner, async (q) => {
    await q("select public.set_member_role($1, 'storekeeper')", [invited.aViewer]);
    return one(q, "select old ->> 'role' as before, new ->> 'role' as after, actor from public.audit_log where table_name = 'members' and op = 'update' and row_id = $1 and old ->> 'role' <> new ->> 'role'", [invited.aViewer]);
  });
  t.same(roleChange, { before: 'viewer', after: 'storekeeper', actor: U.aOwner }, 'تغيير الدور بالسجلّ: القديم والجديد ومنو');
  await t.rejects(db.asOwner((q) => q("update public.audit_log set op = 'delete'")), 'السجلّ ما يتعدّل حتى من صاحب الجداول', /^append_only$/);
  await t.rejects(db.asOwner((q) => q('delete from public.audit_log')), 'السجلّ ما ينحذف حتى من صاحب الجداول', /^append_only$/);
  await t.rejects(db.asOwner((q) => q('truncate public.audit_log')), 'السجلّ ما ينمسح بـTRUNCATE حتى من صاحب الجداول', /^append_only$/);
  await t.rejects(db.asService((q) => q("update public.audit_log set op = 'delete'")), 'مفتاح الخادم ما يعدّل السجلّ', /permission denied/);
  await t.rejects(db.asService((q) => q('delete from public.audit_log')), 'مفتاح الخادم ما يحذف من السجلّ', /permission denied/);
  t.ok((await db.asService((q) => value(q, 'select count(*)::int from public.audit_log'))) > 0, 'ضابط: مفتاح الخادم يقرأ السجلّ');
  const allTables = [...tenantTables, 'orgs', 'rpc_refs'];
  const truncated = [];
  for (const tbl of allTables) {
    const result = await failure(db.asService((q) => q(`truncate public.${tbl}`)));
    if (!/permission denied/.test(result.message)) truncated.push(`${tbl}: ${result.message}`);
  }
  t.same(truncated, [], `مفتاح الخادم ما يمسح أي جدول بـTRUNCATE (${allTables.length})`);

  // ── المالك بس يدير الموظفين ───────────────────────────────────────────────────────────────────────────
  await t.rejects(invite(U.aManager, "select public.set_member_role($1, 'viewer')", [invited.aWorker]), 'المدير ما يغيّر الأدوار', /^forbidden$/);
  await t.rejects(invite(U.aManager, 'select public.set_member_scopes($1, array[$2]::uuid[])', [invited.aWorker, aLayer]), 'المدير ما يغيّر النطاق', /^forbidden$/);
  await t.rejects(invite(U.aManager, 'select public.archive_member($1)', [invited.aWorker]), 'المدير ما يؤرشف موظفاً', /^forbidden$/);
  t.eq(
    await db.asUser(U.aOwner, async (q) => {
      await q("select public.set_member_role($1, 'viewer')", [invited.aWorker]);
      return value(q, 'select role from public.members where id = $1', [invited.aWorker]);
    }),
    'viewer',
    'ضابط: المالك يغيّر الدور',
  );

  // ── آخر مالك ──────────────────────────────────────────────────────────────────────────────────────────
  const ownerMember = await memberId(U.aOwner, orgA);
  await t.rejects(invite(U.aOwner, "select public.set_member_role($1, 'manager')", [ownerMember]), 'آخر مالك ما ينزل', /^last_owner$/);
  await t.rejects(invite(U.aOwner, 'select public.archive_member($1)', [ownerMember]), 'آخر مالك ما ينشال', /^last_owner$/);
  await t.rejects(invite(U.aOwner, 'select public.leave_my_org()'), 'آخر مالك ما يطلع', /^last_owner$/);
  await t.rejects(
    db.asUser(U.aOwner, async (q) => {
      await q("select public.add_member('07701000007', 'owner', 'مالك مدعوّ')");
      await q("select public.set_member_role($1, 'manager')", [ownerMember]);
    }),
    'مالك مدعوّ ما قبل بعد ما يُحسب',
    /^last_owner$/,
  );
  const promoted = await db.asUser(U.aOwner, async (q) => {
    await q("select public.set_member_role($1, 'owner')", [invited.aManager]);
    await q("select public.set_member_role($1, 'manager')", [ownerMember]);
    return value(q, "select count(*)::int from public.members where role = 'owner' and archived_at is null");
  });
  t.eq(promoted, 1, 'ضابط: ويّا مالك ثاني مقبول ينزل الأوّل');
  await t.rejects(invite(U.aOwner, "select public.set_member_role($1, 'viewer')", [await memberId(U.bOwner, orgB)]), 'عضو منشأة ثانية ما ينلمس', /^member_not_found$/);

  // ── الخروج والأرشفة والرجوع: أرشفة مو حذف، والرجوع دعوة جديدة بنفس المعرّف ───────────────────────────────────
  const leaving = await scenario(async ({ q, as, attempt }) => {
    await as(U.aViewer);
    const left = await attempt('select public.leave_my_org()');
    const after = await value(q, 'select public.my_workspace()');
    await as(U.aOwner);
    const reinvited = await value(q, "select public.add_member('07701000004', 'viewer', 'المشاهد')");
    const code = await value(q, 'select public.invite_code($1)', [reinvited]);
    await as(U.aViewer);
    const back = await value(q, 'select public.accept_invite_code($1, $2)', [reinvited, code]);
    return [left, after.org_id, reinvited, back.role];
  });
  t.same(leaving, ['ok', null, invited.aViewer, 'viewer'], 'المشاهد يطلع بنفسه، ويرجع بدعوة جديدة بنفس المعرّف');
  const archived = await scenario(async ({ q, as, tables }) => {
    await as(U.aOwner);
    await q('select public.archive_member($1)', [invited.aWorker]);
    const scopes = await value(q, 'select count(*)::int from public.member_scopes where member_id = $1 and archived_at is null', [invited.aWorker]);
    const actor = await value(q, "select actor from public.audit_log where table_name = 'members' and op = 'update' and row_id = $1 and old ->> 'archived_at' is null and new ->> 'archived_at' is not null", [invited.aWorker]);
    await tables();
    const orphans = await value(q, "select violations::int from public.verify_core() where check_name = 'scopes_of_archived_members'");
    await as(U.aWorker);
    const outside = (await value(q, 'select public.my_workspace()')).org_id;
    await as(U.aOwner);
    const reinvited = await value(q, "select public.add_member('07701000002', 'hall_worker', 'أبو حسين', array[$1]::uuid[])", [aLayer]);
    const code = await value(q, 'select public.invite_code($1)', [reinvited]);
    await as(U.aWorker);
    await q('select public.accept_invite_code($1, $2)', [reinvited, code]);
    const back = await one(q, 'select public.in_scope_division($1) as broiler, public.in_scope_division($2) as layer', [aBroiler, aLayer]);
    return [scopes, actor, orphans, outside, reinvited, back];
  });
  t.same(archived, [0, U.aOwner, 0, null, invited.aWorker, { broiler: true, layer: true }], 'الأرشفة تؤرشف النطاق (بالسجلّ ومنو، وverify_core صفر) وتطلّعه، والرجوع يرى المنشأة كلّها (0034: النطاق لا يحدّ)');

  // ── النطاق: تغييره يؤرشف القديم، وصفّ (عضو، وحدة) واحد ─────────────────────────────────────────────────────
  const rescoped = await db.asUser(U.aOwner, async (q) => {
    await q('select public.set_member_scopes($1, array[$2]::uuid[])', [invited.aWorker, aLayer]);
    return one(q, 'select count(*) filter (where archived_at is null)::int as active, count(*)::int as total from public.member_scopes where member_id = $1', [invited.aWorker]);
  });
  t.same(rescoped, { active: 1, total: 2 }, 'تغيير النطاق يؤرشف القديم ما يحذفه');
  await t.rejects(
    db.asOwner((q) => q('insert into public.member_scopes (org_id, member_id, division_id) values ($1, $2, $3)', [orgA, invited.aWorker, aBroiler])),
    'صفّ نطاق مكرّر لنفس الوحدة يرفض',
    /duplicate key/,
  );
  // 0005: صفوف الموقع والمخزن بلا وحدة ما تتصادم ويّا فهرس الوحدة (كل هدف بفهرسه الجزئي)، وصفّ بلا هدف ما ينكتب أبداً.
  t.eq(
    await db.asOwner(async (q) => {
      const sites = (await q('select id from public.sites where org_id = $1 order by id limit 2', [orgA])).rows.map((row) => row.id);
      await q('insert into public.member_scopes (org_id, member_id, site_id) values ($1, $2, $3), ($1, $2, $4)', [orgA, invited.aWorker, sites[0], sites[1]]);
      return value(q, 'select count(*)::int from public.member_scopes where member_id = $1 and division_id is null', [invited.aWorker]);
    }),
    2,
    'ضابط: صفوف بلا وحدة (الموقع، والقاعة لاحقاً) ما تتصادم',
  );
  await t.rejects(
    db.asOwner((q) => q('insert into public.member_scopes (org_id, member_id) values ($1, $2)', [orgA, invited.aWorker])),
    'صفّ نطاق بلا هدف يرفض (هدف واحد بكل صفّ)',
    /member_scopes_one_target/,
  );

  // ── قفل الفترة: المدير يقفل ويقدّم، والفتح للمالك بس ────────────────────────────────────────────────────────
  // 0034 («الكلّ مثل المالك»): العامل يقفل، والمدير يفتح فترة مقفلة (period.unlock للكلّ). بمعاملة ترجع.
  t.eq((await invite(U.aWorker, "select public.set_period_lock(date '2026-01-01')")).rowCount, 1, 'العامل يقفل الفترة');
  t.eq((await invite(U.aManager, "select public.set_period_lock(date '2026-01-01')")).rowCount, 1, 'المدير يفتح فترة مقفلة');
  const lockFlow = await scenario(async ({ q, as, tables, attempt }) => {
    await atDay(q);
    await as(U.aManager);
    const out = {};
    out.manager_locks = await attempt("select public.set_period_lock(date '2026-03-10')");
    out.no_date = await attempt('select public.set_period_lock(null)');
    out.today = await attempt("select public.set_period_lock(date '2026-03-15')");
    out.manager_unlocks = await attempt("select public.set_period_lock(date '2026-03-01')");
    out.manager_moves_forward = await attempt("select public.set_period_lock(date '2026-03-12')");
    await as(U.aOwner);
    out.owner_unlocks = await attempt("select public.set_period_lock(date '2026-03-01')");
    await tables();
    out.b_untouched = await value(q, 'select locked_through::text from public.period_locks where org_id = $1', [orgB]);
    return out;
  });
  t.same(
    lockFlow,
    { manager_locks: 'ok', no_date: 'date_required', today: 'lock_in_future', manager_unlocks: 'ok', manager_moves_forward: 'ok', owner_unlocks: 'ok', b_untouched: '2026-01-31' },
    'القفل: المدير يقفل ويقدّم ويفتح (0034)، اليوم ما ينقفل، ومنشأة ب ما تتأثّر',
  );

  // ── حدّ الرجوع ٧ أيام والقفل (يوم ثابت) ───────────────────────────────────────────────────────────────────
  const checkDates = (lockThrough, days, userId = U.aOwner) =>
    scenario(async ({ q, claims, attempt }) => {
      await atDay(q);
      await q('update public.period_locks set locked_through = $2::date where org_id = $1', [orgA, lockThrough ?? '2026-01-31']);
      await claims(userId);
      const out = {};
      for (const day of days) out[day] = await attempt('select private.check_doc_date($1::date)', [day]);
      return out;
    });
  t.same(
    await checkDates(null, ['2026-03-15', '2026-03-08', '2026-03-07', '2026-03-16', null]),
    { '2026-03-15': 'ok', '2026-03-08': 'ok', '2026-03-07': 'date_too_old', '2026-03-16': 'date_in_future', null: 'date_required' },
    'حدّ الرجوع: اليوم و٧ أيام قبله مقبولة (08/03)، والثامن مرفوض (07/03)، والمستقبل مرفوض، والفارغ مرفوض',
  );
  t.same(
    await checkDates('2026-03-11', ['2026-03-11', '2026-03-09', '2026-03-12']),
    { '2026-03-11': 'period_locked', '2026-03-09': 'period_locked', '2026-03-12': 'ok' },
    'القفل حتى 11/03: يومه وما قبله مرفوضة، و12/03 مقبول',
  );
  t.same(await checkDates('2026-03-11', ['2026-03-09'], U.bOwner), { '2026-03-09': 'ok' }, 'قفل منشأة أ ما يقفل منشأة ب');

  // ── المفاتيح المركّبة، وحذف حساب عضو ─────────────────────────────────────────────────────────────────────
  await t.rejects(
    db.asOwner((q) => q('insert into public.member_scopes (org_id, member_id, division_id) values ($1, $2, $3)', [orgA, invited.aWorker, bBroiler])),
    'نطاق عضو أ بوحدة ب يرفض بالمفتاح المركّب',
    /foreign key/,
  );
  const deleteUser = async (userId) => {
    await db.admin('begin');
    try {
      return (await db.admin('delete from auth.users where id = $1', [userId])).rowCount;
    } finally {
      await db.admin('rollback');
    }
  };
  await t.rejects(deleteUser(U.aWorker), 'حساب عضو ما ينحذف من Auth (الخروج أرشفة)', /foreign key/);
  t.eq(await deleteUser(U.gmailUser), 1, 'ضابط: حساب بلا عضوية ينحذف');

  // ── الثوابت: صفر، وكل فحص يمسك كسره ─────────────────────────────────────────────────────────────────────
  const verify = async (q) => Object.fromEntries((await q('select check_name, violations::int from public.verify_core()')).rows.map((r) => [r.check_name, r.violations]));
  t.same(await db.asService(verify), ZERO, 'verify_core صفر (بمفتاح الخادم)');
  await t.rejects(db.asUser(U.aOwner, verify), 'verify_core مو للواجهة', /permission denied/);
  const BREAKS = {
    divisions_per_org: ["update public.divisions set archived_at = now() where org_id = $1 and kind = 'medicine'"],
    books_per_org: ["update public.ledger_books set archived_at = now() where org_id = $1 and code = 'chicks'"],
    book_codes: ['alter table public.ledger_books disable trigger ledger_books_code', "update public.ledger_books set code = 'main' where org_id = $1 and code = 'chicks'"],
    orgs_without_owner: ["update public.members set accepted_at = null where org_id = $1 and role = 'owner'"],
    scopes_of_archived_members: ["update public.members set archived_at = now() where org_id = $1 and role = 'hall_worker'"],
  };
  for (const [check, statements] of Object.entries(BREAKS)) {
    const broken = await db.asOwner(async (q) => {
      for (const sql of statements) await q(sql, sql.includes('$1') ? [orgA] : []);
      return verify(q);
    });
    t.same(broken, { ...ZERO, [check]: 1 }, `ضابط: verify_core يمسك ${check} وحده`);
  }
  await t.rejects(
    db.asOwner((q) => q("update public.ledger_books set code = 'main' where org_id = $1 and code = 'chicks'", [orgA])),
    'دفتر المفقس ما يصير main',
    /^book_code_mismatch$/,
  );

  // ── طريق PostgREST: الدالّة STABLE أو IMMUTABLE تنفّذ بمعاملة للقراءة بس (GET وrpc للقراءة) ───────────────────────
  // القائمة من الكتالوج (كل دالّة بقائمة السماح مو VOLATILE)، والمعاملات بقيم من نوعها. دالّة للقراءة تكتب شي تفشل هنا.
  const readOnly = (await db.admin(`
    select p.proname as name, oidvectortypes(p.proargtypes) as args
    from pg_proc p where p.pronamespace = 'public'::regnamespace and p.provolatile <> 'v'
      and has_function_privilege('authenticated', p.oid, 'execute') order by 1`)).rows;
  t.ok(readOnly.length >= 8, `دوالّ للقراءة بقائمة السماح (${readOnly.map((f) => f.name).join('، ')})`);
  // قيمة غير فارغة لكل نوع (STRICT ويّا NULL يرجع بلا ما يشتغل الجسم)، ونوع جديد بلا قيمة يفشل هنا مو يعبر بصمت.
  const SAMPLE = { uuid: aBroiler, text: 'read', boolean: false, date: '2026-01-01', 'text[]': ['READ'], numeric: '1000', integer: 50, jsonb: {}, bigint: '0' };
  const unmapped = [...new Set(readOnly.flatMap((fn) => (fn.args ? fn.args.split(', ') : []).filter((type) => SAMPLE[type] == null)))];
  t.same(unmapped, [], 'كل نوع معامل بدوالّ القراءة إله قيمة تجربة');
  // بأكثر من هويّة حتى كل فرع ينفّذ: مالك، عامل بنطاق، بلا منشأة، ومالك منشأة ثانية.
  const PERSONAS = [U.aOwner, U.aWorker, U.aSpare, U.bOwner];
  // المرحلة 1 (WP3): دوالّ الحسابات تاخذ معرّفات حقيقية حتى جسمها كلّه ينفّذ للمالكين (بمنشأة كل مالك)، والرفض المقصود لهويّة
  // بلا صلاحية مسمّى هنا بالضبط (forbidden): أي رفض ثاني، أو رفض لهويّة مو مسمّاة، يفشل الفحص مثل الكتابة.
  const own = (persona) => ledgerOf[persona === U.bOwner ? 'b' : 'a'];
  const coreToday = (await db.admin('select public.app_today()::text as d')).rows[0].d;
  const ARGS = {
    preview_party_allocation: (persona) => [own(persona).party, own(persona).book, 'payment', '1000'],
    report_party_balances: () => ['2026-01-01', '2026-12-31', null, true, 'balance', null, null, 50],
    report_party_statement: (persona) => [own(persona).party, null, '2026-01-01', '2026-12-31'],
    report_cash_statement: (persona) => [own(persona).box, '2026-01-01', '2026-12-31'],
    // المرحلة 1 (WP4): قراءات المخزون بمخزن كل مالك ومادّته، والمعاينتان بمسوّدتيه.
    stock_on_hand: (persona) => [stockOf[persona === U.bOwner ? 'b' : 'a'].general, null, 50],
    item_lots_qty: (persona) => [stockOf[persona === U.bOwner ? 'b' : 'a'].fuel, stockOf[persona === U.bOwner ? 'b' : 'a'].general, null, 50],
    item_moves_qty: (persona) => [stockOf[persona === U.bOwner ? 'b' : 'a'].fuel, stockOf[persona === U.bOwner ? 'b' : 'a'].general, null, 50],
    stock_values: (persona) => [stockOf[persona === U.bOwner ? 'b' : 'a'].general, null, 50],
    stock_value_totals: (persona) => [stockOf[persona === U.bOwner ? 'b' : 'a'].general],
    item_lots_value: (persona) => [stockOf[persona === U.bOwner ? 'b' : 'a'].fuel, stockOf[persona === U.bOwner ? 'b' : 'a'].general, null, 50],
    preview_opening_stock: (persona) => [stockOf[persona === U.bOwner ? 'b' : 'a'].openingDraft],
    preview_transfer: (persona) => [stockOf[persona === U.bOwner ? 'b' : 'a'].transferDraft],
    // المرحلة 1 (WP5): معاينة الصرف بمسوّدته والجرد بالمسلَّم، وتقرير المصاريف بسنة.
    preview_stock_use: (persona) => [wp5Of[persona === U.bOwner ? 'b' : 'a'].useDraft],
    preview_count: (persona) => [wp5Of[persona === U.bOwner ? 'b' : 'a'].countSubmitted],
    report_expenses: () => ['2026-01-01', '2026-12-31', null, null, 50],
    // المرحلة 1 (WP6): معاينة الاستلام بمسوّدته.
    preview_receipt: (persona) => [receiptOf[persona === U.bOwner ? 'b' : 'a'].receiptDraft],
    // المرحلة 1 (WP7): معاينة المرتجع بمسوّدته، وخياراته باستلامه، ومعاينة التصحيح بسطره.
    preview_supplier_return: (persona) => [wp7Of[persona === U.bOwner ? 'b' : 'a'].returnDraft],
    supplier_return_options: (persona) => [wp7Of[persona === U.bOwner ? 'b' : 'a'].receipt],
    preview_receipt_revalue: (persona) => [wp7Of[persona === U.bOwner ? 'b' : 'a'].line, '9500'],
    // 0013: سجلّ الشراء بمادّة كل مالك ومخزنه (مثل item_lots_qty).
    item_purchases: (persona) => [stockOf[persona === U.bOwner ? 'b' : 'a'].fuel, stockOf[persona === U.bOwner ? 'b' : 'a'].general, null, 50],
    // 0012: الفوج بفوج كل مالك (العامل بنطاق اللحم يقرأ فوج حقل لحم منشأته).
    flock_detail: (persona) => [flocksOf[persona === U.bOwner ? 'b' : 'a'].flock],
    // 0015: الخلطة والدفعة لكلّ منشأة، وقائمة الدفعات بلا مؤشّر.
    recipe_detail: (persona) => [millOf[persona === U.bOwner ? 'b' : 'a'].recipe, null],
    production_detail: (persona) => [millOf[persona === U.bOwner ? 'b' : 'a'].batch],
    preview_production: (persona) => [millOf[persona === U.bOwner ? 'b' : 'a'].batch],
    productions_overview: () => [null, 30],
    // 0017: ملفّ مادّة كاز كلّ مالك (العامل يقرأ ملفّ مادّة منشأته بلا مال، والمادّة للمنشأة كلّها).
    item_file: (persona) => [stockOf[persona === U.bOwner ? 'b' : 'a'].fuel],
    // 0019: «ما يُصرف» و«علف القاعة» بفوج كلّ مالك (العامل بنطاق اللحم يقرأ فوج حقل لحم منشأته).
    flock_issue_options: (persona) => [flocksOf[persona === U.bOwner ? 'b' : 'a'].flock],
    flock_feed: (persona) => [flocksOf[persona === U.bOwner ? 'b' : 'a'].flock],
    // 0026: تقويم فوج كلّ مالك لشهر يوم اختبار ثابت، وتقرير دورته.
    flock_month: (persona) => [flocksOf[persona === U.bOwner ? 'b' : 'a'].flock, '2026-01-15'],
    flock_cycle_report: (persona) => [flocksOf[persona === U.bOwner ? 'b' : 'a'].flock],
    // 0027: التقرير اليوميّ باليوم الحاليّ، ففوج كلّ منشأة (سُكّن قبل ثلاثة أيّام) يدخل جسمه كلّه (أرقام يومه وصرفه وأدويته ولقاحاته).
    halls_day: () => [coreToday],
    // 0031: «من أوّل ما بدينا» بشهر اليوم الحاليّ، ففوج كلّ منشأة وملاحظتها يدخلان جسمه كلّه.
    halls_history: () => [coreToday],
    // 0032: زيارات اليوم الحاليّ لأفواج اللحم (فوج «قاعة 1» لكلّ منشأة له جولة اليوم = زيارة day_total)، فجسمه كلّه ينفّذ.
    round_visits: () => [coreToday, 'broiler', null],
    // 0028: تذكرة كلّ منشأة وحقلها وفاتورتها، وقائمة التذاكر بسنة، وشاشة الإغلاق بفوجها المغلق، وبطاقة البيع بفوج «قاعة 1».
    weigh_ticket: (persona) => [birdsOf[persona === U.bOwner ? 'b' : 'a'].ticket],
    weigh_ticket_options: (persona) => [birdsOf[persona === U.bOwner ? 'b' : 'a'].site],
    weigh_tickets: () => ['2026-01-01', '2026-12-31', 'all'],
    bird_sale_form: (persona) => [birdsOf[persona === U.bOwner ? 'b' : 'a'].ticket],
    bird_sale_detail: (persona) => [birdsOf[persona === U.bOwner ? 'b' : 'a'].sale],
    flock_close_form: (persona) => [birdsOf[persona === U.bOwner ? 'b' : 'a'].closing],
    flock_sales: (persona) => [flocksOf[persona === U.bOwner ? 'b' : 'a'].flock],
    // 0021: المبيعات بسنة، وفاتورة كلّ منشأة، والتقرير بالجهة.
    sales_overview: () => ['2026-01-01', '2026-12-31'],
    sale_detail: (persona) => [salesOf[persona === U.bOwner ? 'b' : 'a']],
    sales_report: () => ['2026-01-01', '2026-12-31', 'party'],
    // 0046: مرتجع كلّ منشأة (سطر فاتورة 0033 بردّ نقديّ).
    sale_return_detail: (persona) => [returnsOf[persona === U.bOwner ? 'b' : 'a']],
    // 0033: موادّ البيع من مخزن الموادّ لكلّ منشأة (فيه «جريش الخلطة»).
    sale_catalog: (persona) => [saleStoreOf[persona === U.bOwner ? 'b' : 'a']],
    // 0022: الرصيد اليومي لكلّ الموادّ (بلا تصنيف) بيوم مضى وبكلّ مخازن النطاق.
    day_balance: () => [null, '2026-01-01', null],
    // 0023: تقرير المعمل كلّه بسنة.
    mill_report: () => [null, '2026-01-01', '2026-12-31'],
    // 0025: شاشة الإنتاج وسجلّ الخلطة بخلطة كلّ منشأة، والسجلّ بسنة.
    production_form: (persona) => [millOf[persona === U.bOwner ? 'b' : 'a'].recipe],
    recipe_history: (persona) => [millOf[persona === U.bOwner ? 'b' : 'a'].recipe, '2026-01-01', '2026-12-31'],
    // 0035: ورقة فوج كلّ مالك (بجولته وغازه ومركونه)، والرصيد اليوميّ بقسمين باليوم الحاليّ.
    hall_sheet: (persona) => [flocksOf[persona === U.bOwner ? 'b' : 'a'].flock],
    day_balance_sections: () => [coreToday],
    // 0039: معاينة حذف «قاعة 1» بفوجها القائم لكلّ مالك (بجولته وصرفه وغازه)، فجسمها كلّه ينفّذ.
    delete_hall_preview: (persona) => [flocksOf[persona === U.bOwner ? 'b' : 'a'].hall],
    // 0040: لون مادّة كاز كلّ مالك وحدّها، وقسم العلف بترتيبه.
    item_mark: (persona) => [stockOf[persona === U.bOwner ? 'b' : 'a'].fuel],
    store_section_items: () => ['feed'],
    // 0041: ترتيب قاعات «حقل العزل» لكلّ منشأة، ودفتر كاز المخزن العامّ لشهر اليوم الحاليّ بالملغى (فجسمه كلّه ينفّذ).
    site_hall_order: (persona) => [birdsOf[persona === U.bOwner ? 'b' : 'a'].site],
    item_ledger: (persona) => [stockOf[persona === U.bOwner ? 'b' : 'a'].fuel, stockOf[persona === U.bOwner ? 'b' : 'a'].general, coreToday, true],
    // 0024: «المال بين يديك»: الحركة والذمم بسنة، والكشف بجهة كلّ مالك، والسند بقبضه، والتحويل بتحويله، وخلاصة الشهر بشهر مضى.
    money_moves: () => ['2026-01-01', '2026-12-31', null, null, null, null, 50],
    debts_overview: () => ['receivable', null, null, null, 'amount', null, false, null, 50],
    // 0042: سجلّ العملاء بلا بحث من أوّله بصفحة 50.
    parties_register: () => [null, null, 50],
    // 0044: «بيض المائدة» بجهة كلّ مالك (سطره من «قاعة البيض» ونقله)، وخيارات القسم باليوم الحاليّ، وصندوق الدولار باليوم الحاليّ (بقبضه).
    section_accounts: () => ['table_eggs', null],
    account_sheet: (persona) => [own(persona).party, 'table_eggs', null],
    account_form_options: () => ['table_eggs', coreToday],
    fx_box_statement: () => [coreToday, coreToday],
    party_statement_v2: (persona) => [own(persona).party, null, '2026-01-01', '2026-12-31'],
    voucher_detail: (persona) => [own(persona).payment],
    transfer_detail: (persona) => [own(persona).transfer],
    month_summary: () => ['2026-01-01'],
    // 0043: عدّ التقرير المكتوب بسنة (أطول مدّة يقبلها)، فشراء كلّ منشأة ومعملها يدخلان جسمه كلّه.
    story_counts: () => ['2026-01-01', '2026-12-31'],
  };
  // 0034 («الكلّ مثل المالك»): عامل القاعة (بنطاق اللحم) يقرأ كلّ شيء كالمالك، فالرفض الباقي لمن بلا منشأة وحده.
  const NO_ACCOUNTS = { [U.aSpare]: 'forbidden' };
  const REJECTS = {
    preview_party_allocation: NO_ACCOUNTS,
    report_accounts_summary: NO_ACCOUNTS,
    report_party_balances: NO_ACCOUNTS,
    report_party_statement: NO_ACCOUNTS,
    report_cash_balances: NO_ACCOUNTS,
    report_cash_statement: NO_ACCOUNTS,
    // المخزون: الكميات لمن المخزن بنطاقه (العامل بحقول اللحم وبلا منشأة out_of_scope)، والقيم والمعاينتان بفعلها (forbidden).
    stock_on_hand: { [U.aSpare]: 'out_of_scope' },
    item_lots_qty: { [U.aSpare]: 'out_of_scope' },
    item_moves_qty: { [U.aSpare]: 'out_of_scope' },
    stock_values: NO_ACCOUNTS,
    stock_value_totals: NO_ACCOUNTS,
    item_lots_value: NO_ACCOUNTS,
    preview_opening_stock: NO_ACCOUNTS,
    preview_transfer: NO_ACCOUNTS,
    preview_stock_use: NO_ACCOUNTS,
    preview_count: NO_ACCOUNTS,
    report_expenses: NO_ACCOUNTS,
    preview_receipt: NO_ACCOUNTS,
    preview_supplier_return: NO_ACCOUNTS,
    supplier_return_options: NO_ACCOUNTS,
    preview_receipt_revalue: NO_ACCOUNTS,
    // 0012: القارئان لكل دور بمنشأة (read)، وبلا منشأة forbidden.
    flocks_overview: { [U.aSpare]: 'forbidden' },
    flock_detail: { [U.aSpare]: 'forbidden' },
    // 0013: سجلّ الشراء لمن المخزن بنطاقه (العامل بحقول اللحم out_of_scope)، وبلا منشأة forbidden؛
    // وstores_overview بلا وسائط وبلا رفض: من لا نطاق له بطاقاته فارغة، وبلا منشأة جواب فارغ (مثل home_summary).
    item_purchases: { [U.aSpare]: 'forbidden' },
    // 0015: قرّاء المعمل لكلّ دور بمنشأة (read)، وبلا منشأة forbidden؛ وبطاقة الدفعة ومعاينتها بنطاق مخزن مدخلاتها.
    recipes_overview: { [U.aSpare]: 'forbidden' },
    recipe_detail: { [U.aSpare]: 'forbidden' },
    productions_overview: { [U.aSpare]: 'forbidden' },
    production_detail: { [U.aSpare]: 'forbidden' },
    preview_production: { [U.aSpare]: 'forbidden' },
    // 0017: ملفّ المادّة وبطاقات المواد لكلّ دور بمنشأة (read)، وبلا منشأة forbidden.
    item_file: { [U.aSpare]: 'forbidden' },
    items_overview: { [U.aSpare]: 'forbidden' },
    // 0019: قارئا الصرف لكلّ دور بمنشأة بنطاقه حقل الفوج (read)، وبلا منشأة forbidden.
    flock_issue_options: { [U.aSpare]: 'forbidden' },
    flock_feed: { [U.aSpare]: 'forbidden' },
    // 0026: قرّاء القاعات لكلّ دور بمنشأة (read) بنطاقه حقل الفوج، وبلا منشأة forbidden.
    flock_month: { [U.aSpare]: 'forbidden' },
    flock_cycle_report: { [U.aSpare]: 'forbidden' },
    vaccine_board: { [U.aSpare]: 'forbidden' },
    vaccine_reminders: { [U.aSpare]: 'forbidden' },
    // 0027: التقرير اليوميّ وقائمة الدورات لكلّ دور بمنشأة (read) بنطاق حقل القاعة، وبلا منشأة forbidden.
    halls_day: { [U.aSpare]: 'forbidden' },
    flock_cycles: { [U.aSpare]: 'forbidden' },
    // 0031: «من أوّل ما بدينا» لكلّ دور بمنشأة (read) بنطاق حقل القاعة، وبلا منشأة forbidden.
    halls_history: { [U.aSpare]: 'forbidden' },
    // 0032: زيارات اليوم لكلّ دور بمنشأة (read) بنطاق حقل القاعة، وبلا منشأة forbidden.
    round_visits: { [U.aSpare]: 'forbidden' },
    // 0028: التذاكر والإغلاق وبطاقة البيع لكلّ دور بمنشأة (read) بنطاق حقل القاعة، وبلا منشأة forbidden؛ وشاشة الفاتورة وتفصيلها لأدوار المبيعات
    // (عامل القاعة forbidden).
    weigh_ticket: { [U.aSpare]: 'forbidden' },
    weigh_ticket_options: { [U.aSpare]: 'forbidden' },
    weigh_tickets: { [U.aSpare]: 'forbidden' },
    bird_sale_form: { [U.aSpare]: 'forbidden' },
    bird_sale_detail: { [U.aSpare]: 'forbidden' },
    flock_close_form: { [U.aSpare]: 'forbidden' },
    flock_sales: { [U.aSpare]: 'forbidden' },
    // 0021: قرّاء المبيعات لأدوار المبيعات (عامل القاعة forbidden)، وبلا منشأة forbidden.
    sales_overview: { [U.aSpare]: 'forbidden' },
    sale_detail: { [U.aSpare]: 'forbidden' },
    sales_report: { [U.aSpare]: 'forbidden' },
    // 0046: قارئ المرتجع كقارئ الفاتورة: بلا منشأة forbidden.
    sale_return_detail: { [U.aSpare]: 'forbidden' },
    // 0033: موادّ البيع لمن يبيع (sale.record): العامل وبلا منشأة forbidden.
    sale_catalog: { [U.aSpare]: 'forbidden' },
    // 0022: الرصيد اليومي لكلّ دور بمنشأة (read)، وبلا منشأة forbidden.
    day_balance: { [U.aSpare]: 'forbidden' },
    // 0023: تقرير المعمل لكلّ دور بمنشأة (read) بنطاق الدفعة، وبلا منشأة forbidden.
    mill_report: { [U.aSpare]: 'forbidden' },
    // 0025: شاشة الإنتاج لمن يُنتج (production.draft: العامل وبلا منشأة forbidden)، والسجلّ لكلّ دور بمنشأة (read).
    production_form: { [U.aSpare]: 'forbidden' },
    recipe_history: { [U.aSpare]: 'forbidden' },
    // 0035: الورقة والرصيد بقسمين لكلّ دور بمنشأة (read) بنطاقه، وبلا منشأة forbidden.
    hall_sheet: { [U.aSpare]: 'forbidden' },
    day_balance_sections: { [U.aSpare]: 'forbidden' },
    // 0039: معاينة حذف القاعة لكلّ دور بمنشأة (read)، وبلا منشأة forbidden.
    delete_hall_preview: { [U.aSpare]: 'forbidden' },
    // 0040: لون المادّة وترتيب القسم لكلّ دور بمنشأة (read)، وبلا منشأة forbidden.
    item_mark: { [U.aSpare]: 'forbidden' },
    store_section_items: { [U.aSpare]: 'forbidden' },
    // 0041: ترتيب قاعات الحقل ودفتر المادّة لكلّ دور بمنشأة (read)، وبلا منشأة forbidden.
    site_hall_order: { [U.aSpare]: 'forbidden' },
    item_ledger: { [U.aSpare]: 'forbidden' },
    // 0024: قرّاء المال لأدوار الحسابات (accounts.view ويّا can_see_accounts)، كالتقارير القائمة.
    money_overview: NO_ACCOUNTS,
    money_moves: NO_ACCOUNTS,
    debts_overview: NO_ACCOUNTS,
    party_statement_v2: NO_ACCOUNTS,
    voucher_detail: NO_ACCOUNTS,
    transfer_detail: NO_ACCOUNTS,
    month_summary: NO_ACCOUNTS,
    // 0042: سجلّ العملاء لأدوار الحسابات كـdebts_overview.
    parties_register: NO_ACCOUNTS,
    // 0044: قرّاء أقسام الحسابات لأدوار الحسابات (accounts.view ويّا can_see_accounts) كـdebts_overview.
    account_sections: NO_ACCOUNTS,
    section_accounts: NO_ACCOUNTS,
    account_sheet: NO_ACCOUNTS,
    account_form_options: NO_ACCOUNTS,
    fx_box_statement: NO_ACCOUNTS,
    // 0043: عدّ التقرير المكتوب لكلّ دور بمنشأة (read)، وبلا منشأة forbidden.
    story_counts: { [U.aSpare]: 'forbidden' },
    // 0045: حالة إشعار المساء لهذا الهاتف لكلّ دور بمنشأة (read)، وبلا منشأة forbidden.
    push_status: { [U.aSpare]: 'forbidden' },
  };
  const readOnlyFailures = [];
  let rejected = 0;
  for (const fn of readOnly) {
    const types = fn.args ? fn.args.split(', ') : [];
    const call = `select public.${fn.name}(${types.map((type, i) => `$${i + 1}::${type}`).join(', ')})`;
    for (const persona of PERSONAS) {
      const result = await failure(
        db.asUser(persona, async (q) => {
          await q('set local transaction_read_only = on');
          await q(call, ARGS[fn.name] ? ARGS[fn.name](persona) : types.map((type) => SAMPLE[type]));
        }),
      );
      const expected = REJECTS[fn.name]?.[persona] ?? 'ما رمى';
      if (result.message !== expected) readOnlyFailures.push(`${fn.name} (${persona}): ${result.message} والمتوقّع ${expected}`);
      else if (expected !== 'ما رمى') rejected += 1;
    }
  }
  t.eq(rejected, Object.values(REJECTS).reduce((sum, row) => sum + Object.keys(row).length, 0), 'كل رفض مقصود مسمّى صار بالضبط (الجسم ينفّذ للباقين)');
  t.same(readOnlyFailures, [], `كل دالّة للقراءة تشتغل بمعاملة للقراءة بس (${readOnly.length} دالّة × ${PERSONAS.length} هويّات)`);
  await t.rejects(
    db.asUser(U.aOwner, async (q) => {
      await q('set local transaction_read_only = on');
      await q("select public.set_period_lock(date '2026-02-01')");
    }),
    'ضابط: دالّة تكتب ترفض بمعاملة للقراءة بس',
    /read-only transaction/,
  );

  // ── «اليوم» ما يتغيّر بمنطقة الجلسة: PostgREST يقبل Prefer: timezone من أي عميل ────────────────────────────────
  const zoned = async (zone) =>
    db.asUser(U.aOwner, async (q) => {
      await q(`set local timezone = '${zone}'`);
      const today = await value(q, 'select public.app_today()::text');
      return { today };
    });
  const zones = ['UTC', 'Etc/GMT+12', 'Pacific/Kiritimati', 'Asia/Baghdad'];
  const days = [];
  for (const zone of zones) days.push((await zoned(zone)).today); // اتصال واحد: المعاملات وحدة وحدة
  t.same(new Set(days).size, 1, `app_today() نفسه بكل منطقة جلسة (${zones.map((z, i) => `${z}=${days[i]}`).join('، ')})`);
  const datesByZone = [];
  for (const zone of zones) {
    datesByZone.push(
      await scenario(async ({ q, claims, attempt }) => {
        await q(`set local timezone = '${zone}'`);
        await claims(U.aOwner);
        const out = [];
        for (const offset of [0, 7, 8, -1]) out.push(await attempt('select private.check_doc_date(public.app_today() - $1::int)', [offset]));
        return out.join('،');
      }),
    );
  }
  t.same([...new Set(datesByZone)], ['ok،ok،date_too_old،date_in_future'], `حدّ الرجوع نفسه بكل منطقة جلسة (${zones.length})`);
}
