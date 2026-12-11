// بذرة مشغّل التراجع (الخطّة WP0 ٣): بيانات حقيقية من الدوالّ الحقيقية بدور authenticated، مو إدخال مباشر، حتى ملف
// التراجع ينفحص على قاعدة بيها بيانات مثل الإنتاج. كل حزمة تزيد كياناتها هنا (مخازن، جهات، مستندات) بنفس الطريقة.
// WP2 (0005): المدير يضيف تصنيفاً ومادّة برموز ووحدة من كيس، وحقلاً بمخزنه، ويحدّد يوم تشغيل؛ والأمين بنطاق وحدة (صفّ وحدة،
// فالتراجع يكمل). والطريق الثاني (BLOCKING): الأمين بنطاق مخزن، فالتراجع لازم يرفض بصوت وما يغيّر شي.
// WP3 (0006): المدير يضيف جهة وصندوقاً، والأمين يضيف مورّداً (party.create)، بلا قيد ولا حركة (بيانات أساسية، فالتراجع يكمل).
// والطريق الثاني: قيد افتتاح للجهة، أو رصيد افتتاحي للصندوق، أو وحدة تعبئة للمورّد: كل وحدة توقف التراجع بصوت.
// WP4 (0007): البذرة نفسها (المواد والمخازن، بلا مستند مخزون، فالتراجع يكمل ويشيل مشغّلَي التجميد والأرشفة). والطريق الثاني:
// مسوّدة افتتاح (المدير) أو مسوّدة تحويل (الأمين): كل مستند مخزون، ولو مسوّدة، يوقف التراجع بصوت.
// WP5 (0008): البذرة نفسها (بلا مصروف ولا صرف ولا جرد، فالتراجع يكمل). والطريق الثاني: مصروف نقدي (المدير) أو مسوّدة صرف أو
// مسوّدة جرد (الأمين): كل وحدة توقف التراجع بصوت.
// 0012: البذرة نفسها (بلا قاعة ولا فوج، فالتراجع يكمل). والطريق الثاني: قاعة بفوج مفتوح وجولة يومه (المدير) توقف التراجع بصوت.
// 0016: البذرة نفسها وفوقها بيانات معمل يمرّ عليها التراجع (مراجعة 0016 الثالثة #3، ق٣٤: ROLLBACK_EXTRAS أدناه)، فالتراجع يكمل. والطريق
// الثاني: معدّل تكاليف بخلطة، وسطر تكاليف ومادّة بديلة بدفعة مسوّدة، وسعر كلفة مكتوب، وخلطة مفعَّلة بكاز خارج الكتلة (مراجعة 0016 الثانية
// #1)، وخلطة مفعَّلة تغيّرت وحدة مادّة فيها بعد تفعيلها (مراجعة 0016 الثالثة #2): كل وحدة توقف التراجع بصوت.
// 0017: البذرة نفسها وفوقها استلام مرحَّل بـpost_receipt (الجسم المشترك)، وبين التراجع والإعادة استلام ثانٍ بجسم 0009، وبعد الإعادة شراء
// بـrecord_purchase (ROLLBACK_EXTRAS أدناه)، فالتراجع يكمل. والطريق الثاني: شراء مسجَّل بسعره (صفّ في purchase_prices) يوقف التراجع بصوت.
// 0018: البذرة نفسها وفوقها شراء بالعامّة بعد يوم تشغيلها وافتتاح بيومه، وبعد الإعادة شراء بالمعمل بلا يوم تشغيل (ROLLBACK_EXTRAS)، فالتراجع يكمل.
// والطريق الثاني بثلاثة فروع، كلّ واحد ببذرته: ترحيل بوحدة بلا يوم تشغيل، ومستند عاديّ قبل يوم تشغيل وحدته، وافتتاح بعده.
// 0019: البذرة نفسها وفوقها قاعة بفوج مفتوح و«علف البذرة» برصيد افتتاح في مخزن الحقل (ROLLBACK_EXTRAS)، وبعد الإعادة صرف منه للفوج، فالتراجع
// يكمل. والطريق الثاني: صرف لفوج (صفّ في flock_issues وflock_issue_lines وflock_costs، وحركات تشير إليه) يوقف التراجع بصوت.
// 0020: البذرة نفسها وفوقها شراء كاز بسعره ونقل منه بالورقة وتصحيح سعره (الجسمان المشتركان: post_transfer وpost_receipt_revalue على نواتيهما)
// (ROLLBACK_EXTRAS)، وبين التراجع والإعادة نقل وتصحيح ثانيان بجسمَي 0007 و0010، وبعد الإعادة نقل بخطوة وتحويل مادّة وشراء بلا سعر يُكمَّل
// وحذف مادّة، فالتراجع يكمل. والطريق الثاني بفرعين، كلّ واحد ببذرته: تحويل مادّة، وشراء بلا سعر.
// 0021: البذرة نفسها (بلا بيع، فالتراجع يكمل). والطريق الثاني: فاتورة بيع (صفّ في الجداول الثلاثة، وحركات وقيد تشير إليها) توقف التراجع بصوت.
// 0025: البذرة نفسها وفوقها خلطة بكميات أُنتجت بـrecord_production (ROLLBACK_EXTRAS)، وبين التراجع والإعادة خلطة ثانية بـcreate_recipe القديم وإنتاجها
// و«مخزن العلف» باسمه القديم، وبعد الإعادة «رصيد العلف» وproduce_batch على الخلطتين القديمة وبالموادّ، فالتراجع يكمل. والطريق الثاني بثلاثة فروع، كلّ
// واحد ببذرته: سطر خلطة بلا كمية، ونسخة بلا أساس، ودفعة حُفظت موادّها في خلطتها.
// 0028: البذرة نفسها وفوقها قاعة بفوج مفتوح وصرف منه وجولة (ROLLBACK_EXTRAS)، وبين التراجع والإعادة جولة ثانية بجسم 0012، وبعد الإعادة تذكرة وفاتورة
// وإغلاق بإرجاع على تلك البيانات، فالتراجع يكمل. والطريق الثاني بستّة فروع، كلّ واحد ببذرته: مسوّدة تذكرة وزن، وفاتورة طيور مرحّلة، وفرق عدّ،
// ودورة مغلقة بإرجاع، ونقل مطبَّق، وأثر في سجلّ التدقيق وحده.
// 0031: البذرة نفسها وفوقها قاعة بفوج مفتوح وصرف منه وجولة (ROLLBACK_EXTRAS)، وبعد الإعادة ملاحظة يوم وhalls_history على تلك البيانات، فالتراجع يكمل.
// والطريق الثاني بفرعين، كلّ واحد ببذرته: ملاحظة يوم في تقرير القاعات، وملاحظة مُسحت (الصفّ يبقى بنسخته).
// 0032: البذرة نفسها وفوقها صرف لفوجها وجولة مركونة بعملية save_flock_day (ROLLBACK_EXTRAS، بلا زيارة بعد الهجرة فالتراجع يكمل)، وبين التراجع والإعادة
// جولتا أمس واليوم بجسم 0029، وبعد الإعادة كلّ صفّ يوم زيارة legacy بقيمه ونسخته وزيارة جديدة تنضاف إليه. والطريق الثاني بثلاثة فروع، كلّ واحد ببذرته:
// زيارة جديدة حيّة، وزيارة أُلغيت، وزيارة مركونة.
// 0033: البذرة نفسها وفوقها فاتورة record_sale_v2 بسطر وبوحدة الأساس مدفوعة كلّها من صندوق، وفاتورة بالدين كلّها، وبيع قديم نقداً (ROLLBACK_EXTRAS)، فالتراجع
// يكمل وينقل الفاتورة الجديدة للشكل القديم؛ وبين التراجع والإعادة بيع نقديّ بجسم 0021، وبعد الإعادة كلّ بيع نقديّ ساق واحدة مرآة رأسه، وفاتورة بعدّة سطور
// وخصم وسيقان وأخرى لزبون نقديّ تُكتب وتُقرأ. والطريق الثاني بسبعة فروع، كلّ واحد ببذرته: أكثر من سطر، وخصم، وأكثر من ساق، ودفع جزئيّ، ووحدة بيع،
// وملاحظة، وزبون نقديّ.
// 0036: البذرة نفسها وفوقها هلاكات أمس بـset_flock_dead وغاز اليوم بإضافتين وعلف اليوم (ROLLBACK_EXTRAS)، فالتراجع يكمل؛ وبين التراجع والإعادة جولة بنافق
// بجسم 0035 وغاز اليوم بـset_flock_gas، وبعد الإعادة الملء يعلّم زيارتي اليومين ثمّ اليومين منهما، والجولة لا تضيف إليهما والإضافة تكمل المجموع (وضابطا
// الإعادة: بلا ملء الزيارات، وبلا اشتقاق الأيّام، يفشل الثابت). والطريق الثاني بثلاثة فروع، كلّ واحد ببذرته: يوم سُجّلت هلاكاته صفراً، وهلاكات مركونة،
// وغاز مضاف مركون؛ والفرع الرابع (زيارة مركونة بسبب dead_recorded) يحرسه قيد 0012 نفسه أيضاً فلا يكمل التراجع بلا الكتلة، وفحصه في round-once.test.
// 0037: البذرة نفسها وفوقها غاز أمس وعلف اليوم بلا كاز (ROLLBACK_EXTRAS)، فالتراجع يكمل ويرجّع الأجسام الأربعة كما في 0035؛ وبين التراجع والإعادة غاز اليوم
// بجسم 0035، وبعد الإعادة كاز يومين أحدهما يُمسح والورقة تعدّه بجانب الغاز. والطريق الثاني بثلاثة فروع، كلّ واحد ببذرته: خانة كاز، وخانة كاز مُسحت
// (الصفّ يبقى بنسخته)، وكاز مركون.
// 0038: البذرة نفسها وفوقها هلاكات أمس وملاحظة اليوم لفوج البذرة (غير مقسوم) وقاعة قُسمت قسمين ثمّ أُعيدت إلى قسم واحد (ROLLBACK_EXTRAS)، فالتراجع يكمل
// ويرجّع الأجسام الإحدى عشرة؛ وبين التراجع والإعادة هلاكات اليوم وتسكين بالأجسام القديمة، وبعد الإعادة قاعة مقسومة تُسكَّن بالتساوي وتُكتب هلاكاتها بأقسامها.
// والطريق الثاني بثلاثة فروع، كلّ واحد ببذرته: قاعة مقسومة، ووجبة مغلقة بأعداد أقسام في قاعة أُعيدت إلى قسم واحد، وزيارة ملغاة بهلاكات أقسام.
// 0039: البذرة نفسها وفوقها صرفان لفوج البذرة يُلغى أوّلهما بـvoid_flock_issue على النواة المشتركة (ROLLBACK_EXTRAS)، فالتراجع يكمل؛ وبين التراجع والإعادة
// يُلغى الثاني بجسم 0019، وبعد الإعادة صرف ثالث ثمّ حذف القاعة يرجعه كلّه. والطريق الثاني: قاعة حُذفت بفوجها (فوج ملغى) توقف التراجع بصوت.
// 0041: البذرة نفسها وفوقها قاعتان في «حقل الأمل» ونداء set_hall_order بترتيبهما الطبيعيّ نفسه (صفّ حقل بقائمة فارغة لا يضيع منه شيء، ROLLBACK_EXTRAS)،
// فالتراجع يكمل؛ وبعد الإعادة الترتيب الطبيعيّ («قاعة 9» قبل «قاعة 10») ثمّ ترتيب مقلوب يُحفظ ويتبعه جدول الحقل. والطريق الثاني: ترتيب قاعات محفوظ يوقف
// التراجع بصوت.
// 0042: البذرة نفسها وفوقها «حقل البيض» بفوج بيّاض وإنتاج يومين وقيد افتتاح لـ«أبو علي» (ROLLBACK_EXTRAS، بلا تسويق ولا رصيد سابق)، فالتراجع يكمل ويرجّع
// الأجسام الستّة؛ وبين التراجع والإعادة إنتاج اليوم وقبض من «أبو علي» بالأجسام القديمة، وبعد الإعادة رصيد سابق وتسويق بالكتابة والإضافة والورقة ترصدها
// يوماً يوماً وفي المجاميع والأشهر والخلاصة، وسجلّ العملاء يرى القيدين. والطريق الثاني بسبعة فروع، كلّ واحد ببذرته: تسويق مسجَّل، وتسويق مُسح (الصفّ
// يبقى بنسخته)، ورصيد سابق، ورصيد سابق مُسح (نسخته تبقى)، وتسويق مركون، وإضافة تسويق مركونة، ورصيد سابق مركون.
// 0044: البذرة نفسها وفوقها فوج البيّاض وتسويق أمس باليد وقيد افتتاح لـ«أبو علي» في دفتر البيّاض (ROLLBACK_EXTRAS، بلا سطر ولا نقل ولا دولار، فيسجّله
// المحفّز حساب دينار)، فالتراجع يكمل ويرجّع الجسمين ويُسقط السجلّ وعمود account_eggs؛ وبين التراجع والإعادة قبض منه وإضافة تسويق اليوم بالأجسام القديمة،
// وبعد الإعادة السجلّ مملوء من القيود، وورقته بالقيدين وسطر بيع بيض من القاعة، والتسويق اليدويّ يبقى جزءاً منه. والطريق الثاني بأربعة فروع، كلّ واحد ببذرته:
// سطر حسابات، ونقل بين حسابين، وحساب دولار بقيوده وصندوقه، وحساب دينار فُتح بلا قيد.
// 0046: البذرة نفسها وفوقها فاتورة الذرة بالدين وفاتورة نقديّة أُلغيت بـvoid_sale الجديد (ROLLBACK_EXTRAS، بلا مرتجع ولا تصحيح)، فالتراجع يكمل ويرجّع
// الأجسام السبعة عشر ويُسقط الجداول الأربعة؛ وبين التراجع والإعادة فاتورة ثالثة بجسم 0033، وبعد الإعادة مرتجع بردّ نقديّ يُلغى ثمّ مرتجع الباقي كلّه، وتصحيح
// الثالثة، وتقرير اليوم بالبائع والمخزن والنوع والشهر. والطريق الثاني بثلاثة فروع، كلّ واحد ببذرته: مرتجع بيع، وتصحيح فاتورة، وتصحيح حُذف يدويّاً (أثر وحده).

const U = {
  owner: '60000000-0000-4000-8000-000000000001',
  manager: '60000000-0000-4000-8000-000000000002',
  storekeeper: '60000000-0000-4000-8000-000000000003',
};
const PHONE = { owner: '9647708000001', manager: '9647708000002', storekeeper: '9647708000003' };

const value = async (q, sql, params) => Object.values((await q(sql, params)).rows[0] ?? {})[0];

const hasTable = async (db, name) => Boolean(await value(db.admin, "select count(*)::int from pg_class where relname = $1 and relnamespace = 'public'::regnamespace", [name]));

export async function seedThroughRpcs(db) {
  for (const [key, id] of Object.entries(U)) {
    await db.admin('insert into auth.users (id, phone, phone_confirmed_at) values ($1, $2, now())', [id, PHONE[key]]);
  }
  await db.asUser(U.owner, (q) => q("select public.create_my_org('مزرعة البذرة', 'المالك')"), { commit: true });
  const general = (await db.admin("select d.id from public.divisions d join public.members m on m.org_id = d.org_id where m.user_id = $1 and d.kind = 'general'", [U.owner])).rows[0].id;
  for (const [key, role, divisions] of [['manager', 'manager', []], ['storekeeper', 'storekeeper', [general]]]) {
    const member = await db.asUser(U.owner, async (q) => (await q('select public.add_member($1, $2, $3, $4::uuid[]) as id', [`0${PHONE[key].slice(3)}`, role, key, divisions])).rows[0].id, { commit: true });
    await db.acceptInvite(U.owner, U[key], member);
  }
  // 0005: البيانات الأساسية بكتابة المدير المباشرة (السياسات الحقيقية)، ويوم التشغيل بدالّته.
  if (await hasTable(db, 'items')) {
    await db.asUser(
      U.manager,
      async (q) => {
        const category = await value(q, "insert into public.item_categories (name) values ('أعلاف') returning id");
        const item = await value(q, "insert into public.items (name, category_id, kind, base_unit, barcode, alt_codes) values ('ذرة صفراء', $1, 'raw', 'kg', '6221234', array['c-1']) returning id", [category]);
        const pack = await value(q, "select id from public.pack_types where dimension = 'mass' and factor = 50");
        await q("insert into public.item_units (item_id, pack_type_id, label, factor_to_base, is_default) values ($1, $2, 'كيس 50 كغم', 50, true)", [item, pack]);
        const broiler = await value(q, "select id from public.divisions where kind = 'broiler'");
        const site = await value(q, "insert into public.sites (division_id, name, kind) values ($1, 'حقل الأمل', 'farm') returning id", [broiler]);
        await q("insert into public.warehouses (division_id, site_id, name, kind) values ($1, $2, 'مخزن حقل الأمل', 'farm')", [broiler, site]);
        await q('select public.set_division_go_live($1, public.app_today() - 3)', [general]);
      },
      { commit: true },
    );
  }
  // 0006: جهة وصندوق بكتابة المدير المباشرة، ومورّد يضيفه الأمين (party.create)؛ بلا قيد ولا حركة.
  if (await hasTable(db, 'parties')) {
    await db.asUser(
      U.manager,
      async (q) => {
        await q("insert into public.parties (name, phone, is_customer) values ('أبو علي', '0770 111 2233', true)");
        await q("insert into public.cash_accounts (name, kind) values ('الصندوق', 'cash')");
      },
      { commit: true },
    );
    await db.asUser(U.storekeeper, (q) => q("insert into public.parties (name, is_supplier) values ('مورّد الحبوب', true)"), { commit: true });
  }
  await db.asUser(U.manager, (q) => q('select public.set_period_lock(public.app_today() - 30)'), { commit: true });
  return U;
}

/** الأمين بنطاق موقع وحده أو مخزن وحده (set_member_scopes_v2 بالمالك)، بعد البذرة الحقيقية. */
const scopeKeeper = (kind) => async (db) => {
  await seedThroughRpcs(db);
  const keeper = await value(db.admin, 'select id from public.members where user_id = $1', [U.storekeeper]);
  const target = await value(db.admin, kind === 'site' ? "select site_id from public.warehouses where kind = 'general'" : "select id from public.warehouses where kind = 'general'");
  const sql = kind === 'site' ? "select public.set_member_scopes_v2($1, '{}', array[$2]::uuid[], '{}')" : "select public.set_member_scopes_v2($1, '{}', '{}', array[$2]::uuid[])";
  await db.asUser(U.owner, (q) => q(sql, [keeper, target]), { commit: true });
};

const REF = (n) => `60000000-0000-4000-8000-0000000001${String(n).padStart(2, '0')}`;

/** بعد البذرة الحقيقية: قيد افتتاح للجهة بالدفتر العامّ، أو رصيد افتتاحي للصندوق، أو وحدة تعبئة مربوطة بالمورّد (المدير). */
const ledgerSeed = (kind) => async (db) => {
  await seedThroughRpcs(db);
  await db.asUser(
    U.manager,
    async (q) => {
      const party = await value(q, "select id from public.parties where name = 'أبو علي'");
      if (kind === 'entry') {
        const book = await value(q, "select b.id from public.ledger_books b join public.divisions d on d.id = b.division_id where d.kind = 'general'");
        await q('select public.record_opening_balance($1, $2, $3, 500000, public.app_today() - 3, $4)', [REF(1), party, book, REF(2)]);
      } else if (kind === 'move') {
        const box = await value(q, "select id from public.cash_accounts where name = 'الصندوق'");
        await q('select public.record_cash_opening($1, $2, 250000, public.app_today() - 3, $3)', [REF(3), box, REF(4)]);
      } else {
        const item = await value(q, "select id from public.items where name = 'ذرة صفراء'");
        await q("insert into public.item_units (item_id, party_id, label, factor_to_base) values ($1, $2, 'كيس المورّد 48 كغم', 48)", [item, party]);
      }
    },
    { commit: true },
  );
};

const CONDITION = 'v_entries > 0 or v_moves > 0 or v_units > 0';

/** بعد البذرة الحقيقية: مسوّدة افتتاح للمخزن العامّ (المدير)، أو مسوّدة تحويل منه لمخزن المواد الأوّلية (الأمين بنطاق العامّة). */
const stockSeed = (kind) => async (db) => {
  await seedThroughRpcs(db);
  await db.asUser(
    kind === 'opening' ? U.manager : U.storekeeper,
    async (q) => {
      const general = await value(q, "select id from public.warehouses where kind = 'general'");
      if (kind === 'opening') await q('insert into public.opening_docs (warehouse_id, on_date) values ($1, public.app_today() - 3)', [general]);
      else await q('insert into public.transfers (from_warehouse_id, to_warehouse_id, moved_on) values ($1, $2, public.app_today())', [general, await value(q, "select id from public.warehouses where kind = 'raw'")]);
    },
    { commit: true },
  );
};

const STOCK_CONDITION = 'v_openings > 0 or v_transfers > 0';

/** بعد البذرة الحقيقية: مصروف نقدي من الصندوق على الوحدة العامّة (المدير)، أو مسوّدة صرف أو مسوّدة جرد بالمخزن العامّ (الأمين). */
const wp5Seed = (kind) => async (db) => {
  await seedThroughRpcs(db);
  await db.asUser(
    kind === 'expense' ? U.manager : U.storekeeper,
    async (q) => {
      const general = await value(q, "select id from public.warehouses where kind = 'general'");
      if (kind === 'expense') {
        const category = await value(q, "insert into public.expense_categories (name) values ('كهرباء') returning id");
        const division = await value(q, "select id from public.divisions where kind = 'general'");
        const box = await value(q, "select id from public.cash_accounts where name = 'الصندوق'");
        await q("select public.record_expense($1, $2, $3, 1000, public.app_today(), 'cash', $4, null, null, null, null, null, null, null, $5)", [REF(5), category, division, box, REF(6)]);
      } else if (kind === 'use') await q('insert into public.stock_uses (warehouse_id, used_on) values ($1, public.app_today())', [general]);
      else await q('insert into public.stock_counts (warehouse_id, counted_on) values ($1, public.app_today())', [general]);
    },
    { commit: true },
  );
};

/** بعد البذرة الحقيقية: مسوّدة استلام بالمخزن العامّ من «مورّد الحبوب» (الأمين بنطاق العامّة). */
const receiptSeed = async (db) => {
  await seedThroughRpcs(db);
  await db.asUser(
    U.storekeeper,
    async (q) => {
      const general = await value(q, "select id from public.warehouses where kind = 'general'");
      const party = await value(q, "select id from public.parties where name = 'مورّد الحبوب'");
      await q('insert into public.receipts (party_id, warehouse_id, received_on) values ($1, $2, public.app_today())', [party, general]);
    },
    { commit: true },
  );
};

const RECEIPT_CONDITION = 'v_receipts > 0';

/** بعد البذرة الحقيقية: استلام مرحَّل بالمخزن العامّ (كاز من «مورّد الحبوب») ومسوّدة مرتجع منه (الأمين). */
const returnSeed = async (db) => {
  await seedThroughRpcs(db);
  const { general, party } = await db.asUser(
    U.storekeeper,
    async (q) => ({
      general: await value(q, "select id from public.warehouses where kind = 'general'"),
      party: await value(q, "select id from public.parties where name = 'مورّد الحبوب'"),
    }),
    { commit: false },
  );
  const item = await db.asUser(U.manager, (q) => value(q, "insert into public.items (name, kind, base_unit) values ('كاز أبيض', 'fuel', 'L') returning id"), { commit: true });
  const receipt = await db.asUser(U.storekeeper, async (q) => {
    const id = await value(q, 'insert into public.receipts (party_id, warehouse_id, received_on) values ($1, $2, public.app_today()) returning id', [party, general]);
    await q('insert into public.receipt_lines (doc_id, item_id, qty_in_unit) values ($1, $2, 10)', [id, item]);
    return id;
  }, { commit: true });
  await db.asUser(U.manager, async (q) => {
    await q('insert into public.receipt_line_amounts (line_id, line_total) select id, 7500 from public.receipt_lines where doc_id = $1', [receipt]);
    const version = await value(q, 'select version from public.receipts where id = $1', [receipt]);
    await q('select public.post_receipt($1, $2, $3)', [receipt, version, REF(9)]);
  }, { commit: true });
  await db.asUser(U.storekeeper, async (q) => {
    await q('insert into public.supplier_returns (receipt_id, returned_on) values ($1, public.app_today())', [receipt]);
  }, { commit: true });
};

const RETURN_CONDITION = 'v_returns + v_revaluations > 0';

/** بعد البذرة الحقيقية: استلام مرحَّل بالمخزن العامّ (كاز من «مورّد الحبوب») يلغيه المدير وينسخه للتصحيح (0011): الورقة تحمل أصلها. */
const copySeed = async (db) => {
  await seedThroughRpcs(db);
  const { general, party } = await db.asUser(
    U.storekeeper,
    async (q) => ({
      general: await value(q, "select id from public.warehouses where kind = 'general'"),
      party: await value(q, "select id from public.parties where name = 'مورّد الحبوب'"),
    }),
    { commit: false },
  );
  const item = await db.asUser(U.manager, (q) => value(q, "insert into public.items (name, kind, base_unit) values ('كاز النسخة', 'fuel', 'L') returning id"), { commit: true });
  const receipt = await db.asUser(U.storekeeper, async (q) => {
    const id = await value(q, 'insert into public.receipts (party_id, warehouse_id, received_on) values ($1, $2, public.app_today()) returning id', [party, general]);
    await q('insert into public.receipt_lines (doc_id, item_id, qty_in_unit) values ($1, $2, 10)', [id, item]);
    return id;
  }, { commit: true });
  await db.asUser(U.manager, async (q) => {
    await q('insert into public.receipt_line_amounts (line_id, line_total) select id, 7500 from public.receipt_lines where doc_id = $1', [receipt]);
    const version = await value(q, 'select version from public.receipts where id = $1', [receipt]);
    await q('select public.post_receipt($1, $2, $3)', [receipt, version, REF(13)]);
    await q("select public.void_receipt($1, 'نسخة للتصحيح', $2)", [receipt, REF(14)]);
    await q("select public.copy_doc_to_draft('receipt', $1, $2, $3)", [receipt, REF(15), REF(16)]);
  }, { commit: true });
};

const COPY_CONDITION = 'v_copies > 0';

/** 0012: المدير يضيف قاعة بحقل الأمل (كتابة مباشرة) ويفتح فيها فوجاً ويسجّل جولة يومه: بيانات الحقول توقف التراجع بصوت. */
const flockSeed = async (db) => {
  await seedThroughRpcs(db);
  await db.asUser(U.manager, async (q) => {
    const site = await value(q, "select id from public.sites where name = 'حقل الأمل'");
    const hall = await value(q, "insert into public.halls (site_id, name, capacity) values ($1, 'قاعة 1', 12000) returning id", [site]);
    const flock = await value(q, "select public.open_flock($1, public.app_today() - 2, 10000, 1, 'روس 308', $2) ->> 'flock_id'", [hall, REF(20)]);
    await q('select public.save_flock_day($1, public.app_today(), 12, 3, 450, null, null, null, null, null, null, null, null, $2, false)', [flock, REF(21)]);
  }, { commit: true });
};

const FLOCK_CONDITION = 'v_halls + v_flocks + v_days + v_rejects + v_weights > 0';

/**
 * 0012: قاعة بلا فوج ولا جولة. كل بيانات الحقول تحتاج قاعة، ففرع v_halls هو اللي يوقف التراجع هنا وحده: طفرة تشيله (التراجع
 * يشيل جدول القاعات بصفّه) تعبر بذرة «قاعة بفوج وجولة» لأن الفوج يوقفها، وهاي البذرة تمسكها.
 */
const hallSeed = async (db) => {
  await seedThroughRpcs(db);
  await db.asUser(U.manager, async (q) => {
    const site = await value(q, "select id from public.sites where name = 'حقل الأمل'");
    await q("insert into public.halls (site_id, name) values ($1, 'قاعة بلا فوج')", [site]);
  }, { commit: true });
};

const WP5_CONDITION = 'v_expenses > 0 or v_uses > 0 or v_counts > 0';

/**
 * الطريق الثاني لملف تراجع (الخطّة WP2): بذور يلزم التراجع يرفضها بصوت برمزها، والكتالوج والبيانات تبقى كما هي. بالرقم،
 * وكل رقم قائمة حالات. 0005: نطاق بموقع وحده ونطاق بمخزن وحده، كل وحدة بحالتها، حتى شرط الرفض (site_id أو warehouse_id)
 * ينفحص فرعاً فرعاً: mutate يشيل فرع الحالة من الشرط، والمشغّل يثبت إن التراجع يكمل بلاه (الحالة تحتاج فرعها).
 * 0006: قيد جهة، وحركة صندوق، ووحدة تعبئة لمورّد، كل وحدة بحالتها وفرعها (البصمة ويّا عدد المواد، فتسرّب ضابط الرفض يبين).
 */
/**
 * 0014: سعر بيع مكتوب لمادّة. التراجع يُسقط جدول item_prices فيمسح قائمة الأسعار (بيانات كتبها المالك بيده ولا تُستخرج من
 * مكان آخر)، فطريق الرفض يوقفه إلى أن تُصدَّر. والطفرة تشيل شرط «بالجدول صفّ» فيكمل التراجع ويمسحها بصمت.
 */
const priceSeed = async (db) => {
  await seedThroughRpcs(db);
  await db.asUser(U.manager, async (q) => {
    const item = await value(q, "select id from public.items where name = 'ذرة صفراء'");
    await q('select public.set_item_sell_price($1, 1750, null)', [item]);
  }, { commit: true });
};

const PRICE_CONDITION = 'v_rows > 0 and';

/**
 * 0015: خلطة مفعَّلة (المدير): «علف بادئ 1» ناتجها مادّة علف، ونسختها الأولى سطر واحد ذرة 1,000 كغم لأساس 1,000 كغم.
 * التراجع يُسقط جدول الخلطات فيمسح التشكيلة التي كتبها المالك بيده، فطريق الرفض يوقفه. والطفرة تُبقي فرع دفعات الإنتاج
 * وحده: هذه البذرة بلا دفعة، فالتراجع يكمل ويمسح الخلطة بصمت.
 */
const recipeSeed = async (db) => {
  await seedThroughRpcs(db);
  await db.asUser(U.manager, async (q) => {
    const corn = await value(q, "select id from public.items where name = 'ذرة صفراء'");
    const feed = await value(q, "insert into public.items (name, kind, base_unit) values ('علف بادئ', 'feed', 'kg') returning id");
    const recipe = await value(q, "insert into public.recipes (name, output_item_id) values ('علف بادئ 1', $1) returning id", [feed]);
    const version = await value(q, 'insert into public.recipe_versions (recipe_id, basis_kg) values ($1, 1000) returning id', [recipe]);
    await q("insert into public.recipe_lines (version_id, item_id, qty, unit) values ($1, $2, 1000, 'kg')", [version, corn]);
    await q('select public.activate_recipe_version($1, (select version from public.recipe_versions where id = $1))', [version]);
  }, { commit: true });
};

/**
 * 0015: دفعة إنتاج مسوّدة بلقطة العليقة (بلا ترحيل): فرع الدفعات هو الذي يوقف التراجع هنا. ولا تصلح دفعة مرحَّلة بذرةً:
 * دفعة ناتجها وحركاتها تبقى في المخزون بعد إسقاط الجداول، فالقيد المستعاد (stock_lots_source_kind_check بلا 'production')
 * يرفض الملف حتّى بلا كتلة الرفض، فلا يُفحَص الحرّاس. والحقيقة أقوى: المرحَّلة توقفه بفرعها وبقيده سواء.
 */
const draftBatchSeed = async (db) => {
  await recipeSeed(db);
  await db.asUser(U.manager, async (q) => {
    const mill = await value(q, "select id from public.divisions where kind = 'feed_mill'");
    await q('select public.set_division_go_live($1, public.app_today() - 3)', [mill]);
    const raw = await value(q, "select id from public.warehouses where kind = 'raw'");
    const feedWh = await value(q, "select id from public.warehouses where kind = 'feed'");
    const version = await value(q, "select id from public.recipe_versions where status = 'active'");
    await q('select public.create_production($1, $2, 500, $3, $4, public.app_today())', [REF(22), version, raw, feedWh]);
  }, { commit: true });
};

const MILL_CONDITION = 'v_recipes + v_versions > 0 or v_batches + v_moves + v_lots > 0';

/**
 * 0016: خلطة مفعَّلة بتكاليف لكلّ طنّ (المدير، create_recipe بنداء واحد): «علف بادئ 2» بسطر ذرة 1,000 كغم لأساس 1,000 كغم،
 * و«أيدي عاملة» 5,000 لكلّ طنّ. التراجع يُسقط جدول المعدّلات فيمسح ما كتبه المالك بيده، فطريق الرفض يوقفه؛ والطفرة تشيل فرع
 * المعدّلات وحده (البذرة بلا دفعة ولا سعر كلفة)، فيكمل التراجع ويمسحها بصمت.
 */
const rateSeed = async (db) => {
  await seedThroughRpcs(db);
  await db.asUser(U.manager, async (q) => {
    const corn = await value(q, "select id from public.items where name = 'ذرة صفراء'");
    const feed = await value(q, "insert into public.items (name, kind, base_unit) values ('علف بادئ', 'feed', 'kg') returning id");
    const labor = await value(q, "insert into public.expense_categories (name) values ('أيدي عاملة') returning id");
    await q(
      "select public.create_recipe($1, $2, 'علف بادئ 2', $3, 1000, jsonb_build_array(jsonb_build_object('item_id', $4::uuid, 'qty', 1000, 'unit', 'kg')), jsonb_build_array(jsonb_build_object('category_id', $5::uuid, 'amount_per_ton', 5000)), true)",
      [REF(30), REF(31), feed, corn, labor],
    );
  }, { commit: true });
};

/**
 * 0016: دفعة مسوّدة من خلطة 0015 (بلا معدّلات): سطر تكاليف يدوي «نقل» 25,000 يكتبه المدير، ومادّة بديلة (النخالة بدل الذرة
 * بسببها). فرع الدفعات (سطور التكاليف والتحميلات والبدائل) هو الذي يوقف التراجع هنا وحده.
 */
const batchCostSeed = async (db) => {
  await draftBatchSeed(db);
  await db.asUser(U.manager, async (q) => {
    const transport = await value(q, "insert into public.expense_categories (name) values ('نقل') returning id");
    await q('insert into public.production_costs (batch_id, category_id, amount) values ($1, $2, 25000)', [REF(22), transport]);
    const bran = await value(q, "insert into public.items (name, kind, base_unit) values ('نخالة', 'raw', 'kg') returning id");
    const cornLine = await value(q, 'select id from public.production_inputs where batch_id = $1', [REF(22)]);
    await q("select public.add_production_input($1, $2, $3, 500, $4, 'نفدت الذرة في المخزن')", [REF(22), REF(32), bran, cornLine]);
  }, { commit: true });
};

/** 0016: سعر كلفة مكتوب لمادّة بلا سعر بيع (المدير): التراجع يُسقط العمود فيمسحه، والطفرة تشيل فرع الأسعار وحده. */
const costPriceSeed = async (db) => {
  await seedThroughRpcs(db);
  await db.asUser(U.manager, async (q) => {
    const item = await value(q, "select id from public.items where name = 'ذرة صفراء'");
    await q('select public.set_item_cost_price($1, 1500, null)', [item]);
  }, { commit: true });
};

const COSTS_CONDITION = 'v_rates > 0 or v_costs + v_allocs + v_replaced > 0 or v_prices > 0';

/**
 * 0016 (مراجعة 0016 الثانية #1): خلطة مفعَّلة فيها كاز خارج الكتلة (المدير، create_recipe بنداء واحد): «علف بادئ بالكاز» ذرة 1,000 كغم
 * وكاز 20 لتراً (17 كغم بكثافة 0.85) لأساس 1,000 كغم. مجموع كلّ سطورها 1,017 ≠ الأساس، فبعد التراجع يرفضها فحص 0015 الثاني
 * (recipe_basis_mismatch) والنسخة المجمَّدة لا تُعدَّل؛ فطريق الرفض يوقفه. والطفرة تشيل فرع الأساس وحده (البذرة بلا معدّل ولا دفعة ولا سعر
 * كلفة)، فيكمل التراجع ويترك الخلطة مخالفة.
 */
const fuelRecipeSeed = async (db) => {
  await seedThroughRpcs(db);
  await db.asUser(U.manager, async (q) => {
    const corn = await value(q, "select id from public.items where name = 'ذرة صفراء'");
    const kerosene = await value(q, "insert into public.items (name, kind, base_unit, density_kg_per_l) values ('كاز المولّدة', 'fuel', 'L', 0.85) returning id");
    const feed = await value(q, "insert into public.items (name, kind, base_unit) values ('علف بادئ', 'feed', 'kg') returning id");
    await q(
      "select public.create_recipe($1, $2, 'علف بادئ بالكاز', $3, 1000, jsonb_build_array(jsonb_build_object('item_id', $4::uuid, 'qty', 1000, 'unit', 'kg'), jsonb_build_object('item_id', $5::uuid, 'qty', 20, 'unit', 'L')), '[]'::jsonb, true)",
      [REF(33), REF(34), feed, corn, kerosene],
    );
  }, { commit: true });
};

/**
 * 0016 (مراجعة 0016 الثالثة #2): خلطة مفعَّلة فيها مادّة أوّلية بالكيلو بلا حركة («زيت مسجّل بالكيلو» 17 كغم مع ذرة 983 لأساس 1,000)، ثمّ تُصحَّح
 * المادّة لتراً بكثافة. قاعدة 0016 تقرأ لقطة الوحدة (كيلوغرام) فالثوابت صفر، وفحص 0015 الثالث يقرأ الوحدة الحيّة فيرفض النسخة بعد التراجع
 * (recipe_frozen_bad_lines)، والمجمَّدة لا تُعدَّل؛ فطريق الرفض يوقفه. والطفرة تشيل فرع الوحدة وحده (البذرة بلا معدّل ولا دفعة ولا سعر كلفة،
 * ومجموع كلّ سطورها = الأساس)، فيكمل التراجع ويترك الخلطة مخالفة.
 */
const unitChangedSeed = async (db) => {
  await seedThroughRpcs(db);
  await db.asUser(U.manager, async (q) => {
    const corn = await value(q, "select id from public.items where name = 'ذرة صفراء'");
    const oil = await value(q, "insert into public.items (name, kind, base_unit) values ('زيت مسجّل بالكيلو', 'raw', 'kg') returning id");
    const feed = await value(q, "insert into public.items (name, kind, base_unit) values ('علف بادئ', 'feed', 'kg') returning id");
    await q(
      "select public.create_recipe($1, $2, 'علف بادئ بالزيت', $3, 1000, jsonb_build_array(jsonb_build_object('item_id', $4::uuid, 'qty', 983, 'unit', 'kg'), jsonb_build_object('item_id', $5::uuid, 'qty', 17, 'unit', 'kg')), '[]'::jsonb, true)",
      [REF(35), REF(36), feed, corn, oil],
    );
    await q("update public.items set base_unit = 'L', density_kg_per_l = 0.85 where id = $1", [oil]);
  }, { commit: true });
};

/**
 * 0017: شراء مسجَّل بنداء واحد (المدير، record_purchase): كاز بالمخزن العامّ من «مورّد الحبوب» بالدين، 20 لتراً بـ750 وسعر بيع 900. التراجع
 * يُسقط purchase_prices فيمسح سعر الوحدة كما كُتب وسعر البيع لكلّ شراء، فطريق الرفض يوقفه؛ والطفرة تشيل شرط «في الجدول صفّ» فيكمل ويمسحها.
 */
const purchaseSeed = async (db) => {
  await seedThroughRpcs(db);
  await db.asUser(U.manager, async (q) => {
    const fuel = await value(q, "insert into public.items (name, kind, base_unit) values ('كاز الشراء', 'fuel', 'L') returning id");
    const party = await value(q, "select id from public.parties where name = 'مورّد الحبوب'");
    await q("select public.record_purchase($1, $2, $3, $4, $5, public.app_today(), 20, 750, 900, 'credit', null, null)", [REF(50), REF(51), REF(52), fuel, party]);
  }, { commit: true });
};

const PURCHASE_CONDITION = 'if v_rows > 0 then';

/**
 * 0018 (بلا يوم تشغيل): ثلاث بذور، كلّ واحدة تحتاج فرعها من شرط الرفض. المدير بدوالّ 0018:
 * (١) شراء ذرة بالمعمل ويوم تشغيله فارغ (first_posted_at بلا go_live_on)؛ (٢) يوم تشغيل المعمل بعد خمسة أيّام ثمّ شراء اليوم (مستند قبل يومه)؛
 * (٣) افتتاح كاز بالمخزن العامّ اليوم ويوم تشغيل العامّة قبل ثلاثة أيّام (افتتاح بعد يومه).
 */
const goLiveSeed = (kind) => async (db) => {
  await seedThroughRpcs(db);
  await db.asUser(U.manager, async (q) => {
    const corn = await value(q, "select id from public.items where name = 'ذرة صفراء'");
    const party = await value(q, "select id from public.parties where name = 'مورّد الحبوب'");
    if (kind === 'unset') {
      await q("select public.record_purchase($1, $2, $3, $4, $5, public.app_today(), 10, 450, null, 'credit', null, null)", [REF(60), REF(61), REF(62), corn, party]);
    } else if (kind === 'early') {
      const mill = await value(q, "select id from public.divisions where kind = 'feed_mill'");
      await q('select public.set_division_go_live($1, public.app_today() + 5)', [mill]);
      await q("select public.record_purchase($1, $2, $3, $4, $5, public.app_today(), 10, 450, null, 'credit', null, null)", [REF(63), REF(64), REF(65), corn, party]);
    } else {
      const general = await value(q, "select id from public.warehouses where kind = 'general'");
      const fuel = await value(q, "insert into public.items (name, kind, base_unit) values ('كاز الافتتاح', 'fuel', 'L') returning id");
      const doc = await value(q, 'insert into public.opening_docs (warehouse_id, on_date) values ($1, public.app_today()) returning id', [general]);
      await q('insert into public.opening_lines (doc_id, item_id, qty_base, value) values ($1, $2, 50, 40000)', [doc, fuel]);
      await q('select public.post_opening_stock($1, (select version from public.opening_docs where id = $1), $2)', [doc, REF(66)]);
    }
  }, { commit: true });
};

/**
 * 0019: قاعة «قاعة البذرة» في «حقل الأمل» بفوج مفتوح قبل ثلاثة أيّام، و«علف البذرة» برصيد افتتاح 50 كغم في مخزن الحقل (المدير). بلا صرف.
 */
const flockReady = async (db) => {
  await seedThroughRpcs(db);
  await db.asUser(U.manager, async (q) => {
    const site = await value(q, "select id from public.sites where name = 'حقل الأمل'");
    const store = await value(q, "select id from public.warehouses where name = 'مخزن حقل الأمل'");
    const hall = await value(q, "insert into public.halls (site_id, name) values ($1, 'قاعة البذرة') returning id", [site]);
    await q('select public.open_flock($1, public.app_today() - 3, 1000, 0, null, $2)', [hall, REF(80)]);
    const feed = await value(q, "insert into public.items (name, kind, base_unit) values ('علف البذرة', 'feed', 'kg') returning id");
    const doc = await value(q, 'insert into public.opening_docs (warehouse_id, on_date) values ($1, public.app_today() - 3) returning id', [store]);
    await q('insert into public.opening_lines (doc_id, item_id, qty_base, value) values ($1, $2, 50, 30000)', [doc, feed]);
    await q('select public.post_opening_stock($1, (select version from public.opening_docs where id = $1), $2)', [doc, REF(81)]);
  }, { commit: true });
};

const SEED_FLOCK = "select f.id from public.flocks f join public.halls h on h.org_id = f.org_id and h.id = f.hall_id where h.name = 'قاعة البذرة'";

/** صرف 5 كغم «علف البذرة» لفوج «قاعة البذرة» من مخزن الحقل (المدير، record_flock_issue). */
const issueToSeedFlock = (refs) => async (db) => {
  await db.asUser(U.manager, async (q) => {
    const flock = await value(q, SEED_FLOCK);
    const feed = await value(q, "select id from public.items where name = 'علف البذرة'");
    await q('select public.record_flock_issue($1, $2, $3, $4, $5, 5, public.app_today(), null)', [...refs.map(REF), flock, feed]);
  }, { commit: true });
};

/**
 * 0019 (طريق الرفض): صرف لفوج. التراجع يُسقط دفتر كلفة الفوج ورؤوس الصرف وحركاتُ المخزون تشير إليها، فطريق الرفض يوقفه؛ والطفرة تشيل شرط
 * «في الجداول صفّ» فيكمل.
 */
const flockIssueSeed = async (db) => {
  await flockReady(db);
  await issueToSeedFlock([82, 83, 84])(db);
};

const FLOCK_ISSUE_CONDITION = 'v_issues + v_lines + v_costs > 0';

/**
 * 0020 (طريق الرفض): فرعان، كلّ واحد ببذرته (المدير بدوالّ 0020): (١) شراء ذرة بالمعمل بسعرها ثمّ تحويل 5 كغم منها إلى «جريش البذرة» (التراجع
 * يُسقط جدول التحويل وحركاتُ المخزون تشير إليه)؛ (٢) شراء ذرة بلا سعر (قيد 0017 يطلب سعراً لكلّ شراء). الطفرة تشيل فرع الحالة فيكمل.
 */
const storeOpsSeed = (kind) => async (db) => {
  await seedThroughRpcs(db);
  await db.asUser(U.manager, async (q) => {
    const corn = await value(q, "select id from public.items where name = 'ذرة صفراء'");
    const party = await value(q, "select id from public.parties where name = 'مورّد الحبوب'");
    if (kind === 'conversion') {
      await q("select public.record_purchase(gen_random_uuid(), gen_random_uuid(), gen_random_uuid(), $1, $2, public.app_today(), 10, 450, null, 'credit', null, null)", [corn, party]);
      const grits = await value(q, "insert into public.items (name, kind, base_unit) values ('جريش البذرة', 'raw', 'kg') returning id");
      await q('select public.record_conversion(gen_random_uuid(), gen_random_uuid(), $1, 5, $2, 5, public.app_today(), null, null)', [corn, grits]);
    } else {
      await q("select public.record_purchase(gen_random_uuid(), gen_random_uuid(), gen_random_uuid(), $1, $2, public.app_today(), 10, null, null, 'credit', null, null)", [corn, party]);
    }
  }, { commit: true });
};

/**
 * 0021 (طريق الرفض): المدير يشتري ذرة بالمعمل بسعرها ثمّ يبيع 3 كغم منها بالدين لـ«مورّد الحبوب». التراجع يُسقط فواتير البيع وكلفتها وحركاتُ
 * المخزون وقيد الجهة تشير إليها، فطريق الرفض يوقفه؛ والطفرة تشيل شرط «في الجداول صفّ» فيكمل.
 */
const saleSeed = async (db) => {
  await seedThroughRpcs(db);
  await db.asUser(U.manager, async (q) => {
    const corn = await value(q, "select id from public.items where name = 'ذرة صفراء'");
    const party = await value(q, "select id from public.parties where name = 'مورّد الحبوب'");
    await q("select public.record_purchase(gen_random_uuid(), gen_random_uuid(), gen_random_uuid(), $1, $2, public.app_today(), 10, 450, null, 'credit', null, null)", [corn, party]);
    await q("select public.record_sale(gen_random_uuid(), gen_random_uuid(), gen_random_uuid(), $1, $2, 3, 600, public.app_today(), 'credit', null, null)", [party, corn]);
  }, { commit: true });
};

const SALE_CONDITION = 'v_sales + v_lines + v_costs > 0';

/**
 * 0022 (طريق الرفض): المدير يكتب ملاحظة اليوم على «ذرة صفراء» في «الرصيد اليومي» (أمين البذرة نطاقه مخزن لا يُخزَّن فيه الحبّ: out_of_scope).
 * التراجع يُسقط جدول الملاحظات فتضيع، فطريق الرفض يوقفه؛
 * والطفرة تشيل شرط «في الجدول صفّ» فيكمل.
 */
const dayNoteSeed = async (db) => {
  await seedThroughRpcs(db);
  await db.asUser(U.manager, async (q) => {
    const corn = await value(q, "select id from public.items where name = 'ذرة صفراء'");
    await q("select public.set_day_note($1, public.app_today(), 'وصلت شحنة ذرة', null)", [corn]);
  }, { commit: true });
};

/**
 * 0026 (طريق الرفض): قاعدة 0025 لا تعرف اللقاحات ولا تسجيل الدواء، فالتراجع يرفض ما دام لقاح في القائمة (التأشيرات وأيّام الجداول لا تقوم
 * بلا لقاح)، أو جدول لقاحات (يقوم بلا أيّام)، أو تسجيل دواء؛ كلّ فرع ببذرته وحده بدوالّ 0026 (المدير): لقاح بلا جدول ولا تأشير (vaccine)، وجدول
 * اللاحم بلا أيّام ولا لقاح (program)، ودواء بلا مخزن لفوج قاعة جديدة (log)، ودواء سُجّل ثمّ حُذف فبقي في سجلّ التدقيق وحده (audit).
 */
/** معرّفات بذور 0026 خارج REF (مستعمل حتى 99). */
const H26 = (n) => `60000000-0000-4000-8000-0000000026${String(n).padStart(2, '0')}`;
const halls26Seed = (variant) => async (db) => {
  await seedThroughRpcs(db);
  await db.asUser(U.manager, async (q) => {
    if (variant === 'vaccine') {
      await q("select public.save_vaccine($1, 'IB', null, null)", [H26(1)]);
    } else if (variant === 'program') {
      await q("select public.save_vaccine_program('broiler', 42, '[]'::jsonb, 0)");
    } else if (variant === 'audit') {
      // تسجيل دواء حُذف: الجداول الخمسة فارغة، وسجلّ التدقيق وحده يحمل صفّيه.
      const site = await value(q, "select id from public.sites where name = 'حقل الأمل'");
      const hall = await value(q, "insert into public.halls (site_id, name) values ($1, 'قاعة الحذف') returning id", [site]);
      const flock = await value(q, "select public.open_flock($1, public.app_today() - 2, 1000, 0, null, $2) ->> 'flock_id'", [hall, H26(5)]);
      await q("select public.give_to_flocks($1, public.app_today(), jsonb_build_array(jsonb_build_object('kind', 'log', 'flock_id', $2::uuid, 'id', $3::uuid, 'name', 'فيتامين', 'dose', null)))",
        [H26(6), flock, H26(7)]);
      await q('select public.remove_flock_log($1)', [H26(7)]);
    } else {
      const site = await value(q, "select id from public.sites where name = 'حقل الأمل'");
      const hall = await value(q, "insert into public.halls (site_id, name) values ($1, 'قاعة الدواء') returning id", [site]);
      const flock = await value(q, "select public.open_flock($1, public.app_today() - 2, 1000, 0, null, $2) ->> 'flock_id'", [hall, H26(2)]);
      await q("select public.give_to_flocks($1, public.app_today(), jsonb_build_array(jsonb_build_object('kind', 'log', 'flock_id', $2::uuid, 'id', $3::uuid, 'name', 'فيتامين', 'dose', null)))",
        [H26(3), flock, H26(4)]);
    }
  }, { commit: true });
};

/**
 * 0028 (طريق الرفض): جدول لقاحات خاصّ لقاعة بيانات المالك، والتراجع يُسقط جدوليه؛ حالتان كلّ واحدة ببذرتها (المدير بدوالّ 0028 على قاعة بحقل الأمل):
 * جدول قاعة باقٍ بموعد واحد (program)، وجدول حُفظ ثمّ حُذف فبقي صفّه بنسخته بلا أيّام (dropped: الدوالّ لا تمحو الصفّ، فالنسخة لا تنزل).
 */
const H28 = (n) => `60000000-0000-4000-8000-0000000028${String(n).padStart(2, '0')}`;
const halls28Seed = (variant) => async (db) => {
  await seedThroughRpcs(db);
  await db.asUser(U.manager, async (q) => {
    const site = await value(q, "select id from public.sites where name = 'حقل الأمل'");
    const hall = await value(q, "insert into public.halls (site_id, name) values ($1, 'قاعة الجدول الخاصّ') returning id", [site]);
    await q("select public.save_vaccine($1, 'ND', null, null)", [H28(1)]);
    await q("select public.save_hall_vaccine_program($1, 35, jsonb_build_array(jsonb_build_object('vaccine_id', $2::uuid, 'age_day', 7)), 0)", [hall, H28(1)]);
    if (variant === 'dropped') await q('select public.drop_hall_vaccine_program($1, 1)', [hall]);
  }, { commit: true });
};

/**
 * 0040 (طريق الرفض): ترتيب قسم ولون مادّة وإعدادات ألوان، والتراجع يُسقط جداولها؛ ثلاث حالات كلّ واحدة ببذرتها (المدير بدوالّ 0040): ترتيب
 * «موادّ العلف» مقلوباً (order)، ولون «ذرة صفراء» (mark)، و«لوّن تلقائيّاً» (colors).
 */
const store40Seed = (variant) => async (db) => {
  await seedThroughRpcs(db);
  await db.asUser(U.manager, async (q) => {
    if (variant === 'order') {
      // مادّة ثانية في القسم: بمادّة واحدة عكس الترتيب هو الترتيب نفسه فلا يُحفظ شيء ولا يُرفض التراجع.
      await q("insert into public.items (name, kind, base_unit) values ('نخالة الترتيب', 'raw', 'kg')");
      await q(`select public.set_store_order('feed_materials', (select array_agg(x.id order by x.n desc) from unnest(y.ids) with ordinality as x(id, n)), y.ids)
        from (select array_agg((j.e ->> 'id')::uuid order by j.n) as ids from jsonb_array_elements(public.store_section_items('feed_materials') -> 'items') with ordinality as j(e, n)) as y`);
    } else if (variant === 'mark') {
      const corn = await value(q, "select id from public.items where name = 'ذرة صفراء'");
      await q("select public.set_item_color($1, 'yellow', 0)", [corn]);
    } else {
      await q("select public.set_store_colors(true, 'yellow', 'red', 0)");
    }
  }, { commit: true });
};

/**
 * 0041: قاعتان في «حقل الأمل» (المدير)، ثمّ set_hall_order بترتيبهما الآن (order: مقلوباً فيُحفظ، وإلّا بترتيبهما نفسه فلا يُكتب إلّا صفّ الحقل بقائمة فارغة).
 */
const hall41Seed = (order) => async (db) => {
  await seedThroughRpcs(db);
  await db.asUser(U.manager, async (q) => {
    const site = await value(q, "select id from public.sites where name = 'حقل الأمل'");
    await q("insert into public.halls (site_id, name) values ($1, 'قاعة 10'), ($1, 'قاعة 9')", [site]);
    await q(`select public.set_hall_order($1, ${order ? '(select array_agg(x.id order by x.n desc) from unnest(y.ids) with ordinality as x(id, n))' : 'y.ids'}, y.ids)
      from (select array_agg((j.e ->> 'id')::uuid order by j.n) as ids from jsonb_array_elements(public.site_hall_order($1) -> 'halls') with ordinality as j(e, n)) as y`, [site]);
  }, { commit: true });
};

/**
 * 0041 بعد الإعادة: صفّ الحقل ذهب مع التراجع، والقاعتان بترتيبهما الطبيعيّ («قاعة 9» قبل «قاعة 10»، لا بالاسم)، وترتيب مقلوب يُحفظ بالنسخة 2 ويتبعه
 * جدول الحقل، والثابت صفر.
 */
const hall41Redone = async (db) => {
  const problems = [];
  const site = await value(db.admin, "select id from public.sites where name = 'حقل الأمل'");
  const read = () => db.asUser(U.manager, async (q) => ({
    order: (await value(q, 'select public.site_hall_order($1)', [site])).halls.map((h) => h.name),
    overview: (await value(q, 'select public.flocks_overview()')).sites.find((s) => s.id === site).halls.map((h) => h.name),
  }));
  const before = await read();
  if (JSON.stringify(before) !== JSON.stringify({ order: ['قاعة 9', 'قاعة 10'], overview: ['قاعة 9', 'قاعة 10'] })) problems.push(`الترتيب الطبيعيّ بعد الإعادة: ${JSON.stringify(before)}`);
  const rows = await value(db.admin, 'select count(*)::int from public.hall_orders');
  if (rows !== 0) problems.push(`صفوف الترتيب بعد التراجع والإعادة ${rows} (المتوقّع صفر)`);
  try {
    const saved = await db.asUser(U.manager, async (q) => value(q, `select public.set_hall_order($1, (select array_agg(x.id order by x.n desc) from unnest(y.ids) with ordinality as x(id, n)), y.ids)
      from (select array_agg((j.e ->> 'id')::uuid order by j.n) as ids from jsonb_array_elements(public.site_hall_order($1) -> 'halls') with ordinality as j(e, n)) as y`, [site]), { commit: true });
    if (saved.version !== 2 || saved.count !== 2) problems.push(`الترتيب بعد الإعادة: ${JSON.stringify(saved)}`);
  } catch (error) {
    problems.push(`الترتيب بعد الإعادة رُفض: ${error.message}`);
  }
  const after = await read();
  if (JSON.stringify(after) !== JSON.stringify({ order: ['قاعة 10', 'قاعة 9'], overview: ['قاعة 10', 'قاعة 9'] })) problems.push(`الترتيب المحفوظ بعد الإعادة: ${JSON.stringify(after)}`);
  const bad = await db.asService(async (q) => (await q('select check_name, violations::text as v from public.verify_hall_order()')).rows.filter((r) => r.v !== '0').map((r) => `${r.check_name} = ${r.v}`));
  if (bad.length) problems.push(`الثوابت بعد الترتيب: ${bad.join('، ')}`);
  return problems;
};

const H42 = (n) => `60000000-0000-4000-8000-0000000042${String(n).padStart(2, '0')}`;
const LAYER_FLOCK = "select f.id from public.flocks f join public.halls h on h.org_id = f.org_id and h.id = f.hall_id where h.name = 'قاعة البيض'";

/** 0042: «حقل البيض» بـ«قاعة البيض» وفوج بيّاض 500 دجاجة سُكّن قبل ثلاثة أيّام (المدير، open_flock)، بعد البذرة الحقيقية. */
const layerReady = async (db) => {
  await seedThroughRpcs(db);
  await db.asUser(U.manager, async (q) => {
    const layer = await value(q, "select id from public.divisions where kind = 'layer'");
    const site = await value(q, "insert into public.sites (division_id, name, kind) values ($1, 'حقل البيض', 'farm') returning id", [layer]);
    const hall = await value(q, "insert into public.halls (site_id, name) values ($1, 'قاعة البيض') returning id", [site]);
    await q('select public.open_flock($1, public.app_today() - 3, 500, 0, null, $2)', [hall, H42(1)]);
  }, { commit: true });
};

/**
 * 0042 (طريق الرفض): ما لا يحمله النموذج القديم، كلّ حقيقة ببذرتها على فوج البيّاض (المدير): تسويق أمس 120 بيضة؛ وتسويق مُسح (الصفّ يبقى بنسخته 2 ولا
 * بيض فيه)؛ ورصيد بيض سابق 2,000؛ ورصيد سابق مُسح (لا رصيد ونسخته 2)؛ وتسويق وإضافة تسويق مركونان من الطابور بيوم في الفترة المقفلة (البذرة تقفل حتى قبل
 * 30 يوماً)؛ ورصيد سابق مركون (يومه يوم التسكين، فالقفل يتقدّم إليه أوّلاً). التراجع يُسقطها فطريق الرفض يوقفه، وطفرة كلّ فرع تعبر بذرته (وطفرتا «الممسوح»
 * تعدّان ما فيه بيض أو رصيد وحده، فلا يوقفه إلّا عدّ كلّ صفّ وكلّ نسخة).
 */
const eggsSeed = (variant) => async (db) => {
  await layerReady(db);
  await db.asUser(U.manager, async (q) => {
    const flock = await value(q, LAYER_FLOCK);
    // الجواب بلا يومه (يوم الخادم)، والمفاتيح بترتيب jsonb.
    const expect = (got, want) => {
      if (JSON.stringify(got) !== JSON.stringify(want)) throw new Error(`بذرة 0042 (${variant}): ${JSON.stringify(got)}`);
    };
    const out = (eggs, base, n) => value(q, "select (public.set_flock_eggs_out($1, public.app_today() - 1, $2, $3, $4, false) -> 'eggs_out') - 'on'", [flock, eggs, base, H42(n)]);
    const opening = (eggs, base, n) => value(q, "select public.set_flock_eggs_opening($1, $2, $3, $4, false) -> 'eggs_opening'", [flock, eggs, base, H42(n)]);
    const parked = { reason: 'period_locked', status: 'parked' };
    if (variant === 'out' || variant === 'out_cleared') expect(await out(120, null, 2), { eggs: 120, version: 1 });
    if (variant === 'out_cleared') expect(await out(null, 1, 3), { eggs: null, version: 2 });
    if (variant === 'opening' || variant === 'opening_cleared') expect(await opening(2000, 0, 4), { eggs: 2000, version: 1 });
    if (variant === 'opening_cleared') expect(await opening(null, 1, 5), { eggs: null, version: 2 });
    if (variant === 'out_parked') expect(await value(q, 'select public.set_flock_eggs_out($1, public.app_today() - 31, 40, null, $2, true)', [flock, H42(6)]), parked);
    if (variant === 'add_parked') expect(await value(q, 'select public.add_flock_eggs_out($1, public.app_today() - 31, 40, $2, true)', [flock, H42(7)]), parked);
    if (variant === 'opening_parked') {
      await q('select public.set_period_lock(public.app_today() - 3)');
      expect(await value(q, 'select public.set_flock_eggs_opening($1, 2000, 0, $2, true)', [flock, H42(8)]), parked);
    }
  }, { commit: true });
};

const GENERAL_BOOK = "select b.id from public.ledger_books b join public.divisions d on d.id = b.division_id where d.kind = 'general'";

/**
 * 0042: حالة التراجع الكاملة بلا ما يوقفه (المدير): فوج البيّاض بإنتاج يومين (أوّل أمس هلاك واحد و400 بيضة منها 4 مكسورة، وأمس 420 منها 5 مشروخة)، وقيد
 * افتتاح 500,000 لـ«أبو علي» بالدفتر العامّ، فالتراجع يكمل ويرجّع الأجسام الستّة؛ وبين التراجع والإعادة إنتاج اليوم (410 منها 2 مكسورتان) وقبض 200,000 من
 * «أبو علي» في «الصندوق» بالأجسام القديمة؛ وبعد الإعادة رصيد سابق 1,000 وتسويق أمس 300 بالكتابة واليوم 150 ثمّ 50 بالإضافة، والورقة ترصدها (الحيّ أوّل كلّ
 * يوم، والرصيد آخره 1,000 ← 1,396 ← 1,516 ← 1,724، والمشروخ لا يُطرح) وفي المجاميع والأشهر والخلاصة، وملخّص الوجبة بتسويق اليوم ونسخته، وسجلّ العملاء يرى
 * «أبو علي» بالقيدين (لنا 500,000 وله 200,000 وما تبقّى 300,000)، والثوابت صفر.
 */
const eggsFullReady = async (db) => {
  await layerReady(db);
  await db.asUser(U.manager, async (q) => {
    const flock = await value(q, LAYER_FLOCK);
    await q('select public.save_flock_day($1, public.app_today() - 2, 1, null, null, null, null, null, 400, null, 4, null, null, $2, false)', [flock, H42(10)]);
    await q('select public.save_flock_day($1, public.app_today() - 1, null, null, null, null, null, null, 420, 5, null, null, null, $2, false)', [flock, H42(11)]);
    const party = await value(q, "select id from public.parties where name = 'أبو علي'");
    await q('select public.record_opening_balance($1, $2, $3, 500000, public.app_today() - 3, $4)', [H42(12), party, await value(q, GENERAL_BOOK), H42(13)]);
  }, { commit: true });
};

const eggsOn0041 = async (db) => {
  await db.asUser(U.manager, async (q) => {
    const flock = await value(q, LAYER_FLOCK);
    await q('select public.save_flock_day($1, public.app_today(), null, null, null, null, null, null, 410, null, 2, null, null, $2, false)', [flock, H42(14)]);
    const party = await value(q, "select id from public.parties where name = 'أبو علي'");
    const box = await value(q, "select id from public.cash_accounts where name = 'الصندوق'");
    await q('select public.record_party_payment($1, $2, $3, 200000, $4, public.app_today(), $5)', [H42(15), party, await value(q, GENERAL_BOOK), box, H42(16)]);
  }, { commit: true });
};

const eggsRedone = async (db) => {
  const problems = [];
  try {
    const got = await db.asUser(U.manager, async (q) => {
      const flock = await value(q, LAYER_FLOCK);
      const opening = await value(q, "select public.set_flock_eggs_opening($1, 1000, 0, $2, false) -> 'eggs_opening'", [flock, H42(20)]);
      const out = await value(q, "select (public.set_flock_eggs_out($1, public.app_today() - 1, 300, null, $2, false) -> 'eggs_out') - 'on'", [flock, H42(21)]);
      await q('select public.add_flock_eggs_out($1, public.app_today(), 150, $2, false)', [flock, H42(22)]);
      const add = await value(q, "select (public.add_flock_eggs_out($1, public.app_today(), 50, $2, false) -> 'eggs_out') - 'on'", [flock, H42(23)]);
      const sheet = await value(q, 'select public.hall_sheet($1)', [flock]);
      const register = await value(q, 'select public.parties_register(null, null, 100)');
      const sum = (key) => sheet.months.reduce((total, m) => total + m[key], 0);
      return {
        writes: [opening, out, add],
        days: sheet.days.map((d) => [d.live_start, d.live_end, d.eggs_total, d.eggs_broken, d.eggs_out, d.eggs_out_version, d.eggs_balance]),
        totals: [sheet.totals.eggs_total, sheet.totals.eggs_broken, sheet.totals.eggs_out],
        summary: [sheet.summary.eggs_opening, sheet.summary.eggs_opening_version, sheet.summary.eggs_balance],
        months: [sum('days'), sum('eggs_out'), sheet.months[0].live_start, sheet.months.at(-1).live_end, sheet.months[0].eggs_balance_start, sheet.months.at(-1).eggs_balance_end],
        register: register.rows.map((r) => [r.name, r.debit, r.credit, r.balance]),
        registerTotals: [register.totals.parties, register.totals.debit, register.totals.credit, register.totals.receivable, register.totals.payable, register.next],
      };
    }, { commit: true });
    const summary = (await db.admin(`select private.flock_summary(f) as v from public.flocks f where f.id = (${LAYER_FLOCK})`)).rows[0].v;
    got.flockSummary = [summary.eggs_today, summary.eggs_broken_today, summary.eggs_out_today, summary.eggs_out_today_version, summary.eggs_balance];
    const want = {
      writes: [{ eggs: 1000, version: 1 }, { eggs: 300, version: 1 }, { eggs: 200, version: 2 }],
      days: [[500, 500, null, null, null, null, 1000], [500, 499, 400, 4, null, null, 1396], [499, 499, 420, null, 300, 1, 1516], [499, 499, 410, 2, 200, 2, 1724]],
      totals: [1230, 6, 500],
      summary: [1000, 1, 1724],
      months: [4, 500, 500, 499, 1000, 1724],
      register: [['أبو علي', '500000', '200000', '300000']],
      registerTotals: [1, '500000', '200000', '300000', '0', null],
      flockSummary: [410, 2, 200, 2, 1724],
    };
    if (JSON.stringify(got) !== JSON.stringify(want)) problems.push(`البيض والسجلّ بعد الإعادة: ${JSON.stringify(got)}`);
  } catch (error) {
    problems.push(`البيض والسجلّ بعد الإعادة رُفضا: ${error.message}`);
  }
  const bad = await db.asService(async (q) => (await q('select check_name, violations::text as v from public.verify_flock_eggs() union all select check_name, violations::text from public.verify_parties_register() '
    + 'union all select check_name, violations::text from public.verify_hall_sheet()')).rows.filter((r) => r.v !== '0').map((r) => `${r.check_name} = ${r.v}`));
  if (bad.length) problems.push(`الثوابت بعد البيض والسجلّ: ${bad.join('، ')}`);
  return problems;
};

/**
 * 0030 (طريق الرفض): نهاية دورة مفتوحة (null) لا تقبلها قاعدة 0029؛ حالتان كلّ واحدة ببذرتها (المدير بدوالّ 0030): جدول اللاحم بلا نهاية (type)، وجدول
 * قاعة بلا نهاية (hall).
 */
const H30 = (n) => `60000000-0000-4000-8000-0000000030${String(n).padStart(2, '0')}`;
const open30Seed = (variant) => async (db) => {
  await seedThroughRpcs(db);
  await db.asUser(U.manager, async (q) => {
    await q("select public.save_vaccine($1, 'ND', null, null)", [H30(1)]);
    if (variant === 'type') {
      await q("select public.save_vaccine_program('broiler', null, jsonb_build_array(jsonb_build_object('vaccine_id', $1::uuid, 'age_day', 60)), 0)", [H30(1)]);
    } else {
      const site = await value(q, "select id from public.sites where name = 'حقل الأمل'");
      const hall = await value(q, "insert into public.halls (site_id, name) values ($1, 'قاعة الدورة المفتوحة') returning id", [site]);
      await q("select public.save_hall_vaccine_program($1, null, jsonb_build_array(jsonb_build_object('vaccine_id', $2::uuid, 'age_day', 7)), 0)", [hall, H30(1)]);
    }
  }, { commit: true });
};

/**
 * 0025 (طريق الرفض): قاعدة 0024 لا تعرف خلطة بلا كميات، فالتراجع يرفض ما دام في القاعدة سطر خلطة بلا كمية، أو نسخة بلا أساس، أو دفعة حُفظت موادّها
 * في خلطتها؛ كلّ فرع ببذرته وحده (المدير بدوالّ 0025 على «علف الرجوع» بكميات): مسوّدة «عدّل الخلطة» كتب المدير أساسها فبقيت سطورها بلا كمية (qty)،
 * ومسوّدة كتب كمياتها بلا أساس (basis)، ودفعة من الخلطة بكميات وُسمت «حُفظت في الخلطة» بالإدارة (saved). الأخيرة حالة مصنوعة: produce_batch لا يحفظ
 * موادّ الإنتاج إلّا نسخةً بلا أساس ولا كميات، فالفرعان الآخران يوقفانها في كلّ بيانات حقيقية؛ وتُصنع هنا ليثبت أنّ فرعها يوقف التراجع وحده. وبلا
 * كتلة الرفض يكمل التراجع على كلّ بذرة (المسوّدة تُحذف سطورها بلا كمية أو تأخذ أساس 1000، والعمود يسقط).
 */
const mill25Seed = (variant) => async (db) => {
  await seedThroughRpcs(db);
  await db.asUser(U.manager, async (q) => {
    const corn = await value(q, "select id from public.items where name = 'ذرة صفراء'");
    const feed = await value(q, "insert into public.items (name, kind, base_unit) values ('علف الرجوع', 'feed', 'kg') returning id");
    await q("select public.create_recipe($1, $2, 'علف الرجوع', $3, 1000, jsonb_build_array(jsonb_build_object('item_id', $4::uuid, 'qty', 1000, 'unit', 'kg')), '[]'::jsonb, true)",
      [REF(88), REF(89), feed, corn]);
    if (variant === 'saved') {
      const raw = await value(q, "select id from public.warehouses where kind = 'raw'");
      const feedWh = await value(q, "select id from public.warehouses where kind = 'feed'");
      const opening = await value(q, 'insert into public.opening_docs (warehouse_id, on_date) values ($1, public.app_today() - 3) returning id', [raw]);
      await q('insert into public.opening_lines (doc_id, item_id, qty_base, value) values ($1, $2, 1000, 450000)', [opening, corn]);
      await q('select public.post_opening_stock($1, (select version from public.opening_docs where id = $1), $2)', [opening, REF(90)]);
      await q("select public.record_production($1, $2, 100, $3, $4, public.app_today(), '[]'::jsonb, '[]'::jsonb, null, null, null, null, $5)", [REF(91), REF(89), raw, feedWh, REF(92)]);
    } else {
      await q('select public.new_recipe_version($1, $2)', [REF(88), REF(93)]);
      if (variant === 'basis') await q('update public.recipe_lines set qty = 1000 where version_id = $1', [REF(93)]);
      else await q('update public.recipe_versions set basis_kg = 1000 where id = $1', [REF(93)]);
    }
  }, { commit: true });
  if (variant === 'saved') await db.admin('update public.production_batches set saved_to_recipe = true where id = $1', [REF(91)]);
};

/**
 * 0028 (طريق الرفض): قاعدة 0027 لا تعرف التذكرة ولا فاتورة الطيور ولا العدد ولا الإغلاق، فالتراجع يرفض ما دامت حقيقة واحدة منها؛ كلّ فرع ببذرته
 * وحده بدوالّ 0028 (المدير) على فوج «قاعة البذرة» (1,000 طير قبل ثلاثة أيّام): مسوّدة تذكرة بقاعة (ticket)، وتذكرة أُكملت وفوترت بالدين لـ«أبو علي»
 * (sale)، وفرق عدّ +5 وحده (adjust)، ودورة أُغلقت أمس ورجع فيها كيلوغرامان من «علف البذرة» إلى مخزن الحقل (close)، ودورة أُغلقت أمس ونُقل علفها ثمّ
 * سُكّن في القاعة فوج اليوم فطُبّق النقل (carry)، وتذكرة مسوّدة حُذفت يدويّاً فبقيت في سجلّ التدقيق وحده (audit؛ حالة مصنوعة: لا دالّة تحذف تذكرة،
 * وتُصنع هنا ليثبت أنّ فرع الأثر يوقف التراجع وحده).
 */
const H29 = (n) => `60000000-0000-4000-8000-0000000029${String(n).padStart(2, '0')}`;
const birds28Seed = (variant) => async (db) => {
  await flockReady(db);
  await db.asUser(U.manager, async (q) => {
    const flock = await value(q, SEED_FLOCK);
    const hall = await value(q, "select id from public.halls where name = 'قاعة البذرة'");
    const site = await value(q, "select id from public.sites where name = 'حقل الأمل'");
    if (variant === 'ticket' || variant === 'sale' || variant === 'audit') {
      const today = await value(q, 'select public.app_today()::text');
      const data = { site_id: site, on_date: today, method: 'scale', empty_kg: '7000', empty_with_crates: false, crate_kg: '6',
        stops: [{ id: H29(2), hall_id: hall, birds: 100, crates: 10, gross_kg: '7300', weighings: [] }] };
      await q('select public.save_weigh_ticket($1, null, $2::jsonb)', [H29(1), JSON.stringify(data)]);
      if (variant === 'sale') {
        await q('select public.finish_weigh_ticket($1, $2, 1)', [H29(3), H29(1)]);
        const party = await value(q, "select id from public.parties where name = 'أبو علي'");
        await q('select public.record_bird_sale($1, $2, $3, 2, $4, 2750, 0, 0, null, null)', [H29(4), H29(5), H29(1), party]);
      }
    } else if (variant === 'adjust') {
      await q("select public.record_flock_count_adjust($1, $2, $3, public.app_today(), 5, 'العدد الفعليّ أكثر', 1000)", [H29(6), H29(7), flock]);
    } else {
      const feed = await value(q, "select id from public.items where name = 'علف البذرة'");
      const store = await value(q, "select id from public.warehouses where name = 'مخزن حقل الأمل'");
      await q('select public.record_flock_issue($1, $2, $3, $4, $5, 5, public.app_today() - 2, null)', [H29(8), H29(9), H29(10), flock, feed]);
      const line = variant === 'close' ? { item_id: feed, qty: '2', action: 'return', warehouse_id: store } : { item_id: feed, qty: '2', action: 'carry' };
      await q("select public.close_flock($1, $2, $3, public.app_today() - 1, 1000, 0, $4::jsonb, 'بيعت خارج النظام', $5::jsonb, null, public.flock_close_form($3) ->> 'plan')",
        [H29(11), H29(12), flock, JSON.stringify([{ item_id: feed, qty: '5' }]), JSON.stringify([line])]);
      if (variant === 'carry') await q('select public.open_flock($1, public.app_today(), 500, 0, null, $2)', [hall, H29(13)]);
    }
  }, { commit: true });
  if (variant === 'audit') {
    await db.admin('delete from public.weigh_ticket_stops where ticket_id = $1', [H29(1)]);
    await db.admin('delete from public.weigh_tickets where id = $1', [H29(1)]);
  }
};

/**
 * 0031 (طريق الرفض): ملاحظة المالك على يوم في تقرير القاعات (المدير بـset_halls_note)، ولو مُسح نصّها (الصفّ يبقى بنصّ فارغ ونسخة رآها كاتب، فإسقاطه ثمّ
 * إعادة الهجرة يبدأ العدّاد من 1). التراجع يُسقط الجدول، فطريق الرفض يوقفه؛ والطفرة تشيل شرط «في الجدول صفّ» فيكمل.
 */
const hallsNoteSeed = (variant) => async (db) => {
  await seedThroughRpcs(db);
  await db.asUser(U.manager, async (q) => {
    const version = await value(q, "select (public.set_halls_note(public.app_today(), 'وصل العلف للقاعات', null) -> 'note' ->> 'version')::bigint");
    if (variant === 'cleared') await q("select public.set_halls_note(public.app_today(), '', $1)", [version]);
  }, { commit: true });
};

const H32 = (n) => `60000000-0000-4000-8000-0000000032${String(n).padStart(2, '0')}`;

/**
 * 0032 (طريق الرفض): ما لا يحمله النموذج القديم، كلّ حقيقة ببذرتها على فوج البذرة (المدير بـsave_flock_visit): زيارة جديدة حيّة بوقتها وكاتبها، وزيارة
 * أُضيفت ثمّ أُلغيت (لا يبقى منها إلّا العلامة، وصفّ يومها حُذف)، وزيارة مركونة من الطابور بيوم أقدم من سبعة أيّام (صفّ في flock_day_rejects بمعرّفها
 * ولا زيارة). التراجع يُسقطها فطريق الرفض يوقفه، وطفرة كلّ فرع تعبر بذرته.
 */
const visitSeed = (variant) => async (db) => {
  await flockReady(db);
  await db.asUser(U.manager, async (q) => {
    const flock = await value(q, SEED_FLOCK);
    if (variant === 'parked') {
      await q('select public.save_flock_visit($1, $2, public.app_today() - 9, now(), 3, 0, null, null, null, null, null, null, false, $3, true)', [H32(1), flock, H32(2)]);
      return;
    }
    await q("select public.save_flock_visit($1, $2, public.app_today(), now(), 3, 0, 40, null, null, null, 'زيارة الصباح', null, false, $3, false)", [H32(1), flock, H32(2)]);
    if (variant === 'voided') {
      await q("select public.save_flock_visit($1, $2, public.app_today(), now(), 3, 0, 40, null, null, null, 'زيارة الصباح', 1, true, $3, false)", [H32(1), flock, H32(3)]);
    }
  }, { commit: true });
};

const BIRD_TABLES = "('flock_counts', 'weigh_tickets', 'weigh_ticket_stops', 'weigh_ticket_weighings', 'bird_sales', 'bird_sale_sources', 'flock_closes', 'flock_close_lines', 'flock_returns', 'flock_return_lines', 'flock_close_values')";

const H33 = (n) => `60000000-0000-4000-8000-0000000033${String(n).padStart(2, '0')}`;

/** 0033: المدير يشتري 200 كغم «ذرة صفراء» بمخزن الموادّ، ويضيف صندوقاً ثانياً؛ يرجّع ما تحتاجه الفواتير. */
const salesV2Ready = async (db) => {
  await seedThroughRpcs(db);
  return db.asUser(U.manager, async (q) => {
    const corn = await value(q, "select id from public.items where name = 'ذرة صفراء'");
    const supplier = await value(q, "select id from public.parties where name = 'مورّد الحبوب'");
    await q("select public.record_purchase(gen_random_uuid(), gen_random_uuid(), gen_random_uuid(), $1, $2, public.app_today(), 200, 450, null, 'credit', null, null)", [corn, supplier]);
    const bank = await value(q, "insert into public.cash_accounts (name, kind) values ('المصرف', 'bank') returning id");
    return {
      corn,
      customer: await value(q, "select id from public.parties where name = 'أبو علي'"),
      box: await value(q, "select id from public.cash_accounts where name = 'الصندوق'"),
      bank,
      raw: await value(q, "select id from public.warehouses where kind = 'raw'"),
      bag: await value(q, "select id from public.item_units where label = 'كيس 50 كغم'"),
    };
  }, { commit: true });
};

/** 0033: فاتورة record_sale_v2 بالمدير (سطور وخصم وسيقان وملاحظة وجهة اختيارية)، تثبت. */
const saleV2 = async (db, s, o) => db.asUser(U.manager, async (q) => {
  // حجم الوحدة كما رأته الشاشة إلزاميّ لسطر بوحدة بيع (مراجعة 0033 A2).
  const lines = o.lines.map((l, i) => ({ line_id: l.id ?? H33(40 + i + (o.seq ?? 0) * 5), item_id: s.corn, unit_id: l.unit ?? null, qty: l.qty, unit_price: l.price, discount: l.discount ?? '0',
    ...(l.unit ? { factor: l.factor } : {}) }));
  const payments = (o.payments ?? []).map((g, i) => ({ leg_id: H33(70 + i + (o.seq ?? 0) * 5), cash_account_id: g.box, amount: g.amount }));
  return value(q, 'select public.record_sale_v2($1, $2, $3, $4, public.app_today(), $5::jsonb, $6, $7::jsonb, $8)', [o.ref, o.sale, s.raw, o.party === undefined ? s.customer : o.party,
    JSON.stringify(lines), o.discount ?? 0, JSON.stringify(payments), o.note ?? null]);
}, { commit: true });

/**
 * 0033 (طريق الرفض): ما لا يحمله النموذج القديم، كلّ حقيقة ببذرتها: فاتورة بسطرين، وفاتورة بخصم سطر، وفاتورة مدفوعة من صندوقين، وفاتورة دُفع بعضها،
 * وسطر بالكيس، وفاتورة بملاحظة، وفاتورة لزبون نقديّ، وفاتورة جديدة مدفوعة كلّها من صندوق (صفّ تدقيق ساقها، مراجعة 0033 V3). التراجع يُسقط ما يحملها
 * فطريق الرفض يوقفه، وطفرة كلّ فرع تعبر بذرته.
 */
const invoiceSeed = (variant) => async (db) => {
  const s = await salesV2Ready(db);
  const one = { qty: '10', price: '600' };
  const base = { ref: H33(1), sale: H33(2) };
  const o = {
    multi: { lines: [one, { qty: '5', price: '600' }] },
    discount: { lines: [{ ...one, discount: '100' }] },
    legs: { lines: [one], payments: [{ box: s.box, amount: '4000' }, { box: s.bank, amount: '2000' }] },
    partial: { lines: [one], payments: [{ box: s.box, amount: '1000' }] },
    unit: { lines: [{ qty: '1', price: '20000', unit: s.bag, factor: '50' }] },
    note: { lines: [one], note: 'تسليم في المخزن' },
    walk_in: { party: null, lines: [one], payments: [{ box: s.box, amount: '6000' }] },
    cash: { lines: [one], payments: [{ box: s.box, amount: '6000' }] },
  }[variant];
  await saleV2(db, s, { ...base, ...o });
};

const INVOICE_DATA = "select (select count(*) from public.sales_invoices)::text || '/' || (select count(*) from public.sales_lines)::text || '/' || (select count(*) from public.party_entries where doc_kind = 'sale')::text || '/' || (select count(*) from public.items)::text as v";

const H35 = (n) => `60000000-0000-4000-8000-0000000035${String(n).padStart(2, '0')}`;

/** 0035: فوج البذرة، و«علف الورقة» برصيد افتتاح 100 كغم في «رصيد العلف» (المدير). */
const sheetReady = async (db) => {
  await flockReady(db);
  await db.asUser(U.manager, async (q) => {
    const feed = await value(q, "insert into public.items (name, kind, base_unit) values ('علف الورقة', 'feed', 'kg') returning id");
    const store = await value(q, "select id from public.warehouses where kind = 'feed'");
    const doc = await value(q, 'insert into public.opening_docs (warehouse_id, on_date) values ($1, public.app_today() - 3) returning id', [store]);
    await q('insert into public.opening_lines (doc_id, item_id, qty_base, value) values ($1, $2, 100, 60000)', [doc, feed]);
    await q('select public.post_opening_stock($1, (select version from public.opening_docs where id = $1), $2)', [doc, H35(1)]);
  }, { commit: true });
};

/**
 * 0035 (طريق الرفض): ما لا يحمله النموذج القديم، كلّ حقيقة ببذرتها على فوج البذرة (المدير): خانة غاز، وعلف أُرسل اليوم ليوم أمس (يومه في القاعة قبل خروجه)،
 * وغاز مركون من الطابور بيوم في الفترة المقفلة (البذرة تقفل حتى قبل 30 يوماً). التراجع يُسقطها فطريق الرفض يوقفه، وطفرة كلّ فرع تعبر بذرته.
 */
const sheetSeed = (variant) => async (db) => {
  await sheetReady(db);
  await db.asUser(U.manager, async (q) => {
    const flock = await value(q, SEED_FLOCK);
    const feed = await value(q, "select id from public.items where name = 'علف الورقة'");
    if (variant === 'gas') await q('select public.set_flock_gas($1, public.app_today() - 1, 2, null, $2, false)', [flock, H35(2)]);
    if (variant === 'late') await q('select public.send_flock_feed($1, $2, $3, $4, $5, 5, public.app_today() - 1)', [H35(3), H35(4), H35(5), flock, feed]);
    if (variant === 'parked') {
      const parked = await value(q, 'select public.set_flock_gas($1, public.app_today() - 31, 1, null, $2, true)', [flock, H35(6)]);
      if (parked?.status !== 'parked') throw new Error(`غاز البذرة في الفترة المقفلة لم يُركن: ${JSON.stringify(parked)}`);
    }
  }, { commit: true });
};

const H36 = (n) => `60000000-0000-4000-8000-0000000036${String(n).padStart(2, '0')}`;

/**
 * 0036 (طريق الرفض): ما لا يحمله النموذج القديم، كلّ حقيقة ببذرتها على فوج البذرة (المدير): يوم سُجّلت هلاكاته صفراً (علامته لا يعيدها الملء)، وهلاكات
 * مركونة من الطابور، وغاز مضاف مركون، كلاهما بيوم في الفترة المقفلة (البذرة تقفل حتى قبل 30 يوماً). التراجع يُسقطها فطريق الرفض يوقفه، وطفرة كلّ فرع تعبر بذرته.
 */
const roundSeed = (variant) => async (db) => {
  await flockReady(db);
  await db.asUser(U.manager, async (q) => {
    const flock = await value(q, SEED_FLOCK);
    if (variant === 'zero') await q('select public.set_flock_dead($1, public.app_today() - 1, 0, $2, false)', [flock, H36(1)]);
    const park = async (sql, ref) => {
      const parked = await value(q, sql, [flock, ref]);
      if (parked?.status !== 'parked') throw new Error(`عملية البذرة في الفترة المقفلة لم تُركن: ${JSON.stringify(parked)}`);
    };
    if (variant === 'dead') await park('select public.set_flock_dead($1, public.app_today() - 31, 2, $2, true)', H36(2));
    if (variant === 'gas') await park('select public.add_flock_gas($1, public.app_today() - 31, 2, $2, true)', H36(3));
  }, { commit: true });
};

const H37 = (n) => `60000000-0000-4000-8000-0000000037${String(n).padStart(2, '0')}`;

/**
 * 0037 (طريق الرفض): ما لا يحمله النموذج القديم، كلّ حقيقة ببذرتها على فوج البذرة (المدير): خانة كاز بلترات أمس، وخانة كاز مُسحت (الصفّ يبقى بنسخته 2 ولا
 * لترات فيه)، وكاز مركون من الطابور بيوم في الفترة المقفلة (البذرة تقفل حتى قبل 30 يوماً). التراجع يُسقطها فطريق الرفض يوقفه، وطفرة كلّ فرع تعبر بذرته
 * (وطفرة «الممسوحة» تعدّ الصفوف بلترات وحدها، فلا يوقفه إلّا عدّ كلّ صفّ).
 */
const keroseneSeed = (variant) => async (db) => {
  await flockReady(db);
  await db.asUser(U.manager, async (q) => {
    const flock = await value(q, SEED_FLOCK);
    if (variant !== 'parked') await q('select public.set_flock_kerosene($1, public.app_today() - 1, 120, null, $2, false)', [flock, H37(1)]);
    if (variant === 'cleared') {
      const cleared = await value(q, "select public.set_flock_kerosene($1, public.app_today() - 1, null, 1, $2, false) -> 'kerosene'", [flock, H37(2)]);
      if (cleared?.liters !== null || cleared?.version !== 2) throw new Error(`كاز البذرة لم يُمسح: ${JSON.stringify(cleared)}`);
    }
    if (variant === 'parked') {
      const parked = await value(q, 'select public.set_flock_kerosene($1, public.app_today() - 31, 40, null, $2, true)', [flock, H37(3)]);
      if (parked?.status !== 'parked') throw new Error(`كاز البذرة في الفترة المقفلة لم يُركن: ${JSON.stringify(parked)}`);
    }
  }, { commit: true });
};

const H38 = (n) => `60000000-0000-4000-8000-0000000038${String(n).padStart(2, '0')}`;

/**
 * 0038 (طريق الرفض): ما لا يحمله النموذج القديم، كلّ حقيقة ببذرتها (المدير، في «حقل الأمل» بجانب فوج البذرة): قاعة مقسومة قسمين بلا وجبة؛ ووجبة مغلقة
 * بأعداد قسمين في قاعة أُعيدت بعدها إلى قسم واحد (تتغيّر أقسام القاعة بحرّية بلا وجبة قائمة)؛ وزيارة ملغاة بهلاكات أقسام أصفار («لا هلاكات اليوم» ثمّ ملاحظة
 * اليوم من الورقة تلغيها) في وجبة أُعيدت قاعتها إلى قسم واحد (أقسام زياراتها الحيّة وأيّامها فارغة بعدها، والملغاة تبقى كما كتبها الجهاز). التراجع يُسقطها
 * فطريق الرفض يوقفه، وطفرة كلّ فرع تعبر بذرته (كلّ بذرة لا يمسكها إلّا فرعها).
 */
const sectionsSeed = (variant) => async (db) => {
  await flockReady(db);
  await db.asUser(U.manager, async (q) => {
    const site = await value(q, "select id from public.sites where name = 'حقل الأمل'");
    const hall = await value(q, "insert into public.halls (site_id, name, sections) values ($1, 'قاعة الأقسام', 2) returning id", [site]);
    if (variant === 'hall') return;
    const flock = await value(q, "select public.open_flock($1, public.app_today() - 2, 100, 0, null, $2) ->> 'flock_id'", [hall, H38(1)]);
    if (variant === 'closed') {
      const plan = await value(q, "select public.flock_close_form($1) ->> 'plan'", [flock]);
      await q("select public.close_flock($1, $2, $3, public.app_today(), 100, 0, '[]'::jsonb, 'بيعت', '[]'::jsonb, null, $4)", [H38(2), H38(3), flock, plan]);
    }
    if (variant === 'parts') {
      await q('select public.set_flock_dead($1, public.app_today() - 1, 0, $2, false, $3)', [flock, H38(4), [0, 0]]);
      await q("select public.save_flock_day($1, public.app_today() - 1, null, null, null, null, null, null, null, null, null, 'ملاحظة اليوم', "
        + '(select version from public.flock_daily where flock_id = $1 and on_date = public.app_today() - 1), $2, false, null)', [flock, H38(5)]);
    }
    const back = await value(q, "select public.set_hall_sections($1, 1, 1, $2) ->> 'status'", [hall, H38(6)]);
    if (back !== 'saved') throw new Error(`قاعة البذرة لم تعد إلى قسم واحد: ${back}`);
  }, { commit: true });
};

const H39 = (n) => `60000000-0000-4000-8000-0000000039${String(n).padStart(2, '0')}`;

/** 0039: صرف 5 كغم «علف البذرة» لفوج «قاعة البذرة» من مخزن الحقل (المدير، record_flock_issue): الصرف H39(n) وسطره n + 1 ومرجعه n + 2. */
const issue39 = async (q, n) => {
  const flock = await value(q, SEED_FLOCK);
  const feed = await value(q, "select id from public.items where name = 'علف البذرة'");
  return value(q, "select public.record_flock_issue($1, $2, $3, $4, $5, 5, public.app_today(), null) ->> 'id'", [H39(n + 2), H39(n), H39(n + 1), flock, feed]);
};

/** 0039: حذف «قاعة البذرة» بفوجها (المدير، delete_hall بنسخة المعاينة وبصمتها)، فيصير الفوج ملغى والقاعة مؤرشفة؛ يرجّع الجواب. */
const deleteSeedHall = async (q, ref) => {
  const hall = await value(q, "select id from public.halls where name = 'قاعة البذرة'");
  const preview = await value(q, 'select public.delete_hall_preview($1)', [hall]);
  return value(q, 'select public.delete_hall($1, $2, $3, $4)', [hall, preview.hall.version, preview.plan, ref]);
};

/**
 * 0039 (طريق الرفض): قاعة حُذفت بفوجها القائم وصرفه (المدير): فوج ملغى لا يعرفه النموذج القديم (قيد حالته يرفضه، وأيّ حال قديمة له تُظهر أيّامه)،
 * فطريق الرفض يوقف التراجع؛ وطفرة الفرع تعبره، وبلا الكتلة يكمل التراجع فيصير الفوج مغلقاً.
 */
const deleteHallSeed = async (db) => {
  await flockReady(db);
  await db.asUser(U.manager, async (q) => {
    await issue39(q, 1);
    const done = await deleteSeedHall(q, H39(10));
    if (done?.deleted !== true || done?.voided_issues !== 1) throw new Error(`حذف قاعة البذرة لم يكتمل: ${JSON.stringify(done)}`);
  }, { commit: true });
};

/**
 * 0039: حالة التراجع الكاملة على بيانات تمرّ عليها النواة المشتركة (المدير): صرفان لفوج البذرة يُلغى أوّلهما بـvoid_flock_issue (على النواة)، بلا حذف قاعة،
 * فالتراجع يكمل؛ وبين التراجع والإعادة يُلغى الثاني بجسم 0019 (الأثر في جسمه)؛ وبعد الإعادة صرف ثالث ثمّ حذف القاعة: الفوج ملغى بصرفه وحده (الملغيان
 * قبله لا يُعادان)، والعلف كلّه في المخزن بالكمية والقيمة كما كان قبل الصرف الأوّل.
 */
const deleteHallReady = async (db) => {
  await flockReady(db);
  await db.asUser(U.manager, async (q) => {
    const first = await issue39(q, 20);
    await issue39(q, 30);
    await q("select public.void_flock_issue($1, 'صرف خاطئ', $2)", [first, H39(40)]);
  }, { commit: true });
};

const deleteHallOn0038 = async (db) => {
  await db.asUser(U.manager, (q) => q("select public.void_flock_issue($1, 'صرف خاطئ', $2)", [H39(30), H39(41)]), { commit: true });
};

const deleteHallRedone = async (db) => {
  const problems = [];
  try {
    const got = await db.asUser(U.manager, async (q) => {
      const store = "select trim_scale(b.qty)::text || '/' || trim_scale(b.value)::text from public.stock_balances b join public.items i on i.org_id = b.org_id and i.id = b.item_id where i.name = 'علف البذرة'";
      await issue39(q, 50);
      const sent = await value(q, store);
      const done = await deleteSeedHall(q, H39(60));
      return { sent, after: await value(q, store), deleted: done?.deleted, voided: done?.voided_issues, back: (done?.back ?? []).map((r) => `${r.item}:${r.qty}`),
        status: await value(q, `select f.status from public.flocks f where f.id = (${SEED_FLOCK})`) };
    }, { commit: true });
    const want = { sent: '45/27000', after: '50/30000', deleted: true, voided: 1, back: ['علف البذرة:5.000'], status: 'void' };
    if (JSON.stringify(got) !== JSON.stringify(want)) problems.push(`حذف القاعة بعد الإعادة: ${JSON.stringify(got)}`);
  } catch (error) {
    problems.push(`حذف القاعة بعد الإعادة رُفض: ${error.message}`);
  }
  const bad = await db.asService(async (q) => (await q('select check_name, violations::text as v from public.verify_delete_hall() union all select check_name, violations::text from public.verify_flock_issues()')).rows
    .filter((r) => r.v !== '0').map((r) => `${r.check_name} = ${r.v}`));
  if (bad.length) problems.push(`الثوابت بعد الحذف: ${bad.join('، ')}`);
  return problems;
};

/** 0044: مراجع حالات «أقسام الحسابات» (بادئتها 0000000044)، ودفتر البيّاض («بيض المائدة»)، والجهتان من البذرة الحقيقية. */
const H44 = (n) => `60000000-0000-4000-8000-0000000044${String(n).padStart(2, '0')}`;
const LAYER_BOOK = "select b.id from public.ledger_books b join public.divisions d on d.org_id = b.org_id and d.id = b.division_id where d.kind = 'layer' and b.code = 'main'";
const ABU_ALI = "select id from public.parties where name = 'أبو علي'";
const GRAIN_SUPPLIER = "select id from public.parties where name = 'مورّد الحبوب'";

/**
 * 0044 (طريق الرفض): ما لا يحمله النموذج القديم، كلّ حقيقة ببذرتها وحدها (المدير بدوالّ 0044): سطر أفراخ لـ«أبو علي» 100 فرخ × 750 (line)؛ ونقل 25,000
 * من «أبو علي» في الأفراخ إلى «مورّد الحبوب» في مواد العلف بلا سطر (transfer)؛ وحساب دولار لـ«مورّد الحبوب» في الأدوية برصيد سابق 150.50 وقبض 100 منه
 * (صندوق الدولار وحركته وعدّاد UR) (usd)؛ وحساب دينار لـ«أبو علي» في الأدوية فُتح بلا قيد (opened). كلّ فرع يرفضها وحده، وطفرة فرعها تعبر بذرتها.
 */
const accountsSeed = (variant) => async (db) => {
  await seedThroughRpcs(db);
  await db.asUser(U.manager, async (q) => {
    const abuAli = await value(q, ABU_ALI);
    const grain = await value(q, GRAIN_SUPPLIER);
    if (variant === 'line') {
      await q("select public.record_account_line($1, $2, $3, 'chicks', 1, public.app_today(), 100, 'chick', 750, null, null, null, false, null, null, null, null, null, 'IQD')",
        [H44(1), H44(2), abuAli]);
    }
    if (variant === 'transfer') await q("select public.record_account_transfer($1, $2, $3, 'chicks', $4, 'feed', 25000, public.app_today(), null, 'IQD')", [H44(3), H44(4), abuAli, grain]);
    if (variant === 'usd') {
      await q("select public.open_account($1, $2, 'medicine', 'USD')", [H44(5), grain]);
      await q("select public.record_fx_opening($1, $2, $3, 'medicine', 150.5, public.app_today() - 10)", [H44(6), H44(7), grain]);
      await q("select public.record_fx_payment($1, $2, $3, 'medicine', -1, 100, public.app_today(), 1310)", [H44(8), H44(9), grain]);
    }
    if (variant === 'opened') await q("select public.open_account($1, $2, 'medicine', 'IQD')", [H44(10), abuAli]);
  }, { commit: true });
};

/**
 * 0044: حالة التراجع الكاملة بلا ما يوقفه (المدير): فوج البيّاض (layerReady) وتسويق أمس 120 بيضة باليد، وقيد افتتاح 300,000 لـ«أبو علي» في دفتر البيّاض
 * (يسجّله المحفّز حساب دينار في «بيض المائدة»)، فالتراجع يكمل؛ وبين التراجع والإعادة إضافة تسويق اليوم 60 وقبض 100,000 من «أبو علي» في دفتر البيّاض
 * بالأجسام القديمة (بلا محفّز يسجّله)؛ وبعد الإعادة السجلّ مملوء ديناراً من القيود، وسطر بيع 360 بيضة أمس من القاعة بسعر الكارتون 3,000 يزيد تسويقها على
 * اليدويّ (120 + 360، والحسابات 360، والنسخة 2) ويبقى اليوم 60 بلا حسابات، والكتابة باليد فوقه eggs_out_by_accounts، والورقة بالقيود الثلاثة (لنا 303,000
 * وله 100,000 والرصيد 203,000)، والثوابت صفر.
 */
const accountsFullReady = async (db) => {
  await layerReady(db);
  await db.asUser(U.manager, async (q) => {
    const flock = await value(q, LAYER_FLOCK);
    await q('select public.set_flock_eggs_out($1, public.app_today() - 1, 120, null, $2, false)', [flock, H44(20)]);
    await q('select public.record_opening_balance($1, $2, $3, 300000, public.app_today() - 3, $4)', [H44(21), await value(q, ABU_ALI), await value(q, LAYER_BOOK), H44(22)]);
  }, { commit: true });
};

const accountsOn0042 = async (db) => {
  await db.asUser(U.manager, async (q) => {
    const flock = await value(q, LAYER_FLOCK);
    await q('select public.add_flock_eggs_out($1, public.app_today(), 60, $2, false)', [flock, H44(23)]);
    const box = await value(q, "select id from public.cash_accounts where name = 'الصندوق'");
    await q('select public.record_party_payment($1, $2, $3, 100000, $4, public.app_today(), $5)', [H44(24), await value(q, ABU_ALI), await value(q, LAYER_BOOK), box, H44(25)]);
  }, { commit: true });
};

const accountsRedone = async (db) => {
  const problems = [];
  try {
    const got = await db.asUser(U.manager, async (q) => {
      const flock = await value(q, LAYER_FLOCK);
      const abuAli = await value(q, ABU_ALI);
      const book = await value(q, LAYER_BOOK);
      const registry = await value(q, "select string_agg(a.currency, ',') from public.party_accounts a where a.party_id = $1 and a.book_id = $2", [abuAli, book]);
      const line = await value(q, "select public.record_account_line($1, $2, $3, 'table_eggs', 1, public.app_today() - 1, 360, 'egg', 3000, null, null, null, false, null, $4::jsonb, null, null, null, 'IQD')",
        [H44(26), H44(27), abuAli, JSON.stringify([{ flock, eggs: 360 }])]);
      const out = (await q('select on_date = public.app_today() as today, eggs, account_eggs, version::int as version from public.flock_day_eggs_out where flock_id = $1 order by on_date', [flock])).rows;
      let manual = 'saved';
      await q('savepoint by_hand');
      try {
        await q('select public.set_flock_eggs_out($1, public.app_today() - 1, 100, $2, $3, false)', [flock, out[0]?.version, H44(28)]);
      } catch (error) {
        manual = error.message;
      }
      await q('rollback to savepoint by_hand');
      const sheet = await value(q, "select public.account_sheet($1, 'table_eggs', null)", [abuAli]);
      return {
        registry,
        line: [line.status, line.balance, line.currency, line.line?.line?.halls?.map((h) => h.eggs)],
        out: out.map((r) => [r.today, r.eggs, r.account_eggs, r.version]),
        manual,
        sheet: [sheet.summary.debit, sheet.summary.credit, sheet.summary.balance, sheet.rows.length],
      };
    }, { commit: true });
    const want = {
      registry: 'IQD',
      line: ['saved', '203000', 'IQD', [360]],
      out: [[false, 480, 360, 2], [true, 60, 0, 1]],
      manual: 'eggs_out_by_accounts',
      sheet: ['303000', '100000', '203000', 3],
    };
    if (JSON.stringify(got) !== JSON.stringify(want)) problems.push(`الحسابات بعد الإعادة: ${JSON.stringify(got)}`);
  } catch (error) {
    problems.push(`الحسابات بعد الإعادة رُفضت: ${error.message}`);
  }
  const bad = await db.asService(async (q) => (await q('select check_name, violations::text as v from public.verify_account_sections() union all select check_name, violations::text from public.verify_flock_eggs()')).rows
    .filter((r) => r.v !== '0').map((r) => `${r.check_name} = ${r.v}`));
  if (bad.length) problems.push(`الثوابت بعد الحسابات: ${bad.join('، ')}`);
  return problems;
};

const H46 = (n) => `60000000-0000-4000-8000-0000000046${String(n).padStart(2, '0')}`;

/** 0046: فاتورة الذرة بالدين لـ«أبو علي» (10 كغم بـ600، سطر واحد بمعرّفه، 6,000)، وما يلزم لمرتجعها وتصحيحها. */
const returnsReady = async (db) => {
  const s = await salesV2Ready(db);
  await saleV2(db, s, { ref: H46(1), sale: H46(2), lines: [{ id: H46(3), qty: '10', price: '600' }] });
  return s;
};

/** 0046: مرتجع بالمدير بـrecord_sale_return (السطر وكميته والمبلغ الذي رأته الشاشة، وردّ نقديّ اختياريّ)، يثبت. */
const saleReturn = async (db, o) => db.asUser(U.manager, async (q) => value(q, 'select public.record_sale_return($1, $2, $3, public.app_today(), $4::jsonb, $5::jsonb, $6)', [
  o.ref, o.id, o.sale, JSON.stringify(o.lines.map((l) => ({ id: l.id, sale_line_id: l.line, qty: l.qty, amount: l.amount }))),
  JSON.stringify((o.refunds ?? []).map((g) => ({ id: g.id, cash_account_id: g.box, amount: g.amount }))), o.note ?? null]), { commit: true });

/** 0046: تصحيح بالمدير بـcorrect_sale: تُلغى القديمة وتُسجَّل الجديدة (سطور الذرة بالأساس، بالدين لـ«أبو علي») في معاملة واحدة، يثبت. */
const correctSale = async (db, s, o) => db.asUser(U.manager, async (q) => {
  const lines = o.lines.map((l) => ({ line_id: l.id, item_id: s.corn, unit_id: null, qty: l.qty, unit_price: l.price, discount: '0' }));
  return value(q, 'select public.correct_sale($1, $2, $3, $4, $5, $6, public.app_today(), $7::jsonb, 0, $8::jsonb, null)', [o.ref, o.old, o.reason, o.sale, s.raw,
    s.customer, JSON.stringify(lines), '[]']);
}, { commit: true });

/**
 * 0046 (طريق الرفض): ما لا يحمله النموذج القديم، كلّ حقيقة ببذرتها وحدها على فاتورة الذرة (المدير بدوالّ 0046): مرتجع 4 كغم منها (2,400) ردّ منه
 * 1,000 من الصندوق (return)؛ وتصحيحها بفاتورة 9 كغم بـ600 (correction)؛ وتصحيح حُذف صفّه يدويّاً فبقي في سجلّ التدقيق وحده (trace؛ حالة مصنوعة: لا دالّة
 * تحذف تصحيحاً، والحذف بلا محفّزاته كما يفعله مدير القاعدة، وتُصنع هنا ليثبت أنّ فرع الأثر يوقف التراجع وحده). كلّ فرع يرفضها وحده، وطفرة فرعها تعبر بذرتها.
 */
const returnsSeed = (variant) => async (db) => {
  const s = await returnsReady(db);
  if (variant === 'return') {
    await saleReturn(db, { ref: H46(10), id: H46(11), sale: H46(2), lines: [{ id: H46(12), line: H46(3), qty: '4', amount: '2400' }],
      refunds: [{ id: H46(13), box: s.box, amount: '1000' }] });
    return;
  }
  await correctSale(db, s, { ref: H46(20), old: H46(2), reason: 'الكمية 9 كغم', sale: H46(21), lines: [{ id: H46(22), qty: '9', price: '600' }] });
  if (variant === 'trace') {
    await db.admin('set session_replication_role = replica');
    try {
      await db.admin('delete from public.sale_corrections where new_sale_id = $1', [H46(21)]);
    } finally {
      await db.admin('set session_replication_role = origin');
    }
  }
};

const RETURNS_DATA = "select (select count(*) from public.sales_returns)::text || '/' || (select count(*) from public.sales_return_lines)::text || '/' || (select count(*) from public.sales_return_refunds)::text || '/' || (select count(*) from public.stock_moves where doc_kind = 'sale_return')::text || '/' || (select count(*) from public.party_entries where doc_kind = 'sale_return')::text || '/' || (select count(*) from public.items)::text as v";
const CORRECTIONS_DATA = "select (select count(*) from public.sale_corrections)::text || '/' || (select count(*) from public.sales_invoices where status = 'void')::text || '/' || (select count(*) from public.sales_invoices)::text || '/' || (select count(*) from public.items)::text as v";
const TRACE_DATA = "select (select count(*) from public.audit_log where table_name = 'sale_corrections')::text || '/' || (select count(*) from public.sales_invoices where status = 'void')::text || '/' || (select count(*) from public.items)::text as v";

/**
 * 0046: حالة التراجع الكاملة بلا مرتجع ولا تصحيح: فاتورة الذرة بالدين، وفاتورة نقديّة (4 كغم بـ650 من الصندوق) أُلغيت بـvoid_sale بجسمه الجديد، فالتراجع
 * يكمل ويرجّع الأجسام السبعة عشر؛ وبين التراجع والإعادة فاتورة ثالثة بالدين (2 كغم بـ700) بجسم 0033.
 */
const returnsFullReady = async (db) => {
  const s = await returnsReady(db);
  await saleV2(db, s, { ref: H46(30), sale: H46(31), seq: 1, lines: [{ id: H46(32), qty: '4', price: '650' }], payments: [{ box: s.box, amount: '2600' }] });
  await db.asUser(U.manager, (q) => q("select public.void_sale($1, 'خطأ في الكمية', $2)", [H46(31), H46(33)]), { commit: true });
};

const returnsOn0044 = async (db) => {
  const s = await db.asUser(U.manager, async (q) => ({
    corn: await value(q, "select id from public.items where name = 'ذرة صفراء'"),
    customer: await value(q, ABU_ALI),
    raw: await value(q, "select id from public.warehouses where kind = 'raw'"),
  }));
  await saleV2(db, s, { ref: H46(40), sale: H46(41), seq: 2, lines: [{ id: H46(42), qty: '2', price: '700' }] });
};

/**
 * 0046: بعد الإعادة على تلك البيانات: مرتجع 4 كغم من فاتورة الذرة (2,400) ردّ منه 1,000 نقداً ثمّ إلغاؤه، فمرتجع العشرة كلّها (6,000) بلا ردّ، والفاتورة
 * لا يبقى فيها ما يُرجَع؛ وتصحيح الثالثة (2 كغم بـ700) بفاتورة 3 كغم بـ650؛ وتقرير اليوم بالبائع والمخزن والنوع والشهر = المبيعات الحيّة − المرتجع الحيّ
 * (6,000 + 1,950 − 6,000)؛ والثوابت صفر.
 */
const returnsRedone = async (db) => {
  const problems = [];
  try {
    const got = await db.asUser(U.manager, async (q) => {
      const box = await value(q, "select id from public.cash_accounts where name = 'الصندوق'");
      const s = { corn: await value(q, "select id from public.items where name = 'ذرة صفراء'"), customer: await value(q, ABU_ALI),
        raw: await value(q, "select id from public.warehouses where kind = 'raw'") };
      return { box, s };
    });
    const first = await saleReturn(db, { ref: H46(50), id: H46(51), sale: H46(2), lines: [{ id: H46(52), line: H46(3), qty: '4', amount: '2400' }],
      refunds: [{ id: H46(53), box: got.box, amount: '1000' }] });
    const voided = await db.asUser(U.manager, (q) => value(q, "select public.void_sale_return($1, 'عدّ خاطئ', $2)", [H46(51), H46(54)]), { commit: true });
    const all = await saleReturn(db, { ref: H46(55), id: H46(56), sale: H46(2), lines: [{ id: H46(57), line: H46(3), qty: '10', amount: '6000' }] });
    const fixed = await correctSale(db, got.s, { ref: H46(58), old: H46(41), reason: 'السعر 650', sale: H46(59), lines: [{ id: H46(60), qty: '3', price: '650' }] });
    const read = await db.asUser(U.manager, async (q) => {
      const detail = await value(q, 'select public.sale_detail($1)', [H46(2)]);
      const groups = {};
      for (const group of ['seller', 'warehouse', 'kind', 'month']) {
        const report = await value(q, 'select public.sales_report(public.app_today(), public.app_today(), $1)', [group]);
        groups[group] = [report.rows.length, report.totals.money.revenue, report.totals.money.sales, report.totals.money.returns];
      }
      return { detail: [detail.returned_total, detail.can_return, detail.return_block, detail.returns?.map((r) => r.status)], groups };
    });
    const answer = {
      first: [first.total, first.refunded, first.credited],
      voided: voided.status,
      all: [all.total, all.refunded],
      fixed: [fixed.old?.id, fixed.sale?.total],
      ...read,
    };
    const want = {
      first: ['2400', '1000', '1400'],
      voided: 'void',
      all: ['6000', '0'],
      fixed: [H46(41), '1950'],
      detail: ['6000', false, 'nothing_left', ['void', 'posted']],
      groups: { seller: [1, '1950', '7950', '6000'], warehouse: [1, '1950', '7950', '6000'], kind: [1, '1950', '7950', '6000'], month: [1, '1950', '7950', '6000'] },
    };
    if (JSON.stringify(answer) !== JSON.stringify(want)) problems.push(`المرتجع والتصحيح بعد الإعادة: ${JSON.stringify(answer)}`);
  } catch (error) {
    problems.push(`المرتجع والتصحيح بعد الإعادة رُفضا: ${error.message}`);
  }
  const bad = await db.asService(async (q) => (await q('select check_name, violations::text as v from public.verify_sale_returns() union all select check_name, violations::text from public.verify_sales()')).rows
    .filter((r) => r.v !== '0').map((r) => `${r.check_name} = ${r.v}`));
  if (bad.length) problems.push(`الثوابت بعد المرتجع: ${bad.join('، ')}`);
  return problems;
};

export const BLOCKING_SEEDS = {
  46: [
    { name: 'مرتجع بيع بردّ نقديّ', code: 'rollback_blocked', seed: returnsSeed('return'), data: RETURNS_DATA, mutate: (sql) => sql.replace('if v_returns > 0 then', 'if false then') },
    { name: 'تصحيح فاتورة', code: 'rollback_blocked', seed: returnsSeed('correction'), data: CORRECTIONS_DATA, mutate: (sql) => sql.replace('if v_corrections > 0 then', 'if false then') },
    { name: 'تصحيح حُذف يدويّاً (سجلّ تدقيق وحده)', code: 'rollback_blocked', seed: returnsSeed('trace'), data: TRACE_DATA, mutate: (sql) => sql.replace('= 0 and v_traces > 0 then', '= 0 and false then') },
  ],
  44: [
    {
      name: 'سطر حسابات',
      code: 'rollback_blocked',
      seed: accountsSeed('line'),
      data: "select (select count(*) from public.account_lines)::text || '/' || (select count(*) from public.party_entries where doc_kind = 'account_line')::text || '/' || (select count(*) from public.items)::text as v",
      mutate: (sql) => sql.replace('if v_lines > 0 then', 'if false then'),
    },
    {
      name: 'نقل بين حسابين',
      code: 'rollback_blocked',
      seed: accountsSeed('transfer'),
      data: "select (select count(*) from public.account_transfers)::text || '/' || (select count(*) from public.party_entries where doc_kind = 'account_transfer')::text || '/' || (select count(*) from public.items)::text as v",
      mutate: (sql) => sql.replace('if v_transfers > 0 then', 'if false then'),
    },
    {
      name: 'حساب دولار بقيوده وصندوقه',
      code: 'rollback_blocked',
      seed: accountsSeed('usd'),
      data: "select (select count(*) from public.party_accounts where currency = 'USD')::text || '/' || (select count(*) from public.fx_entries)::text || '/' || (select count(*) from public.fx_box_moves)::text || '/' || (select count(*) from public.doc_counters where kind = 'UR')::text as v",
      mutate: (sql) => sql.replace('if v_usd > 0 then', 'if false then'),
    },
    {
      name: 'حساب دينار فُتح بلا قيد',
      code: 'rollback_blocked',
      seed: accountsSeed('opened'),
      data: "select (select count(*) from public.party_accounts a where a.currency = 'IQD' and not exists (select 1 from public.party_entries e where e.org_id = a.org_id and e.party_id = a.party_id and e.book_id = a.book_id))::text || '/' || (select count(*) from public.items)::text as v",
      mutate: (sql) => sql.replace('if v_opened > 0 then', 'if false then'),
    },
  ],
  42: [
    {
      name: 'تسويق مسجَّل',
      code: 'rollback_blocked',
      seed: eggsSeed('out'),
      data: "select (select count(*) from public.flock_day_eggs_out where eggs is not null)::text || '/' || (select count(*) from public.items)::text as v",
      mutate: (sql) => sql.replace('if v_eggs_out > 0 then', 'if false then'),
    },
    {
      name: 'تسويق مُسح (الصفّ يبقى بنسخته)',
      code: 'rollback_blocked',
      seed: eggsSeed('out_cleared'),
      data: "select (select count(*) from public.flock_day_eggs_out where eggs is null and version > 1)::text || '/' || (select count(*) from public.items)::text as v",
      mutate: (sql) => sql.replace("'select count(*) from public.flock_day_eggs_out'", "'select count(*) from public.flock_day_eggs_out where eggs is not null'"),
    },
    {
      name: 'رصيد بيض سابق',
      code: 'rollback_blocked',
      seed: eggsSeed('opening'),
      data: "select (select count(*) from public.flocks where eggs_opening is not null)::text || '/' || (select count(*) from public.items)::text as v",
      mutate: (sql) => sql.replace('if v_opening > 0 then', 'if false then'),
    },
    {
      name: 'رصيد بيض سابق مُسح (نسخته تبقى)',
      code: 'rollback_blocked',
      seed: eggsSeed('opening_cleared'),
      data: "select (select count(*) from public.flocks where eggs_opening is null and eggs_opening_version > 1)::text || '/' || (select count(*) from public.items)::text as v",
      mutate: (sql) => sql.replace('where f.eggs_opening_version > 0', 'where f.eggs_opening is not null'),
    },
    {
      name: 'تسويق مركون من الطابور',
      code: 'rollback_blocked',
      seed: eggsSeed('out_parked'),
      data: "select (select count(*) from public.flock_day_rejects where payload ? 'eggs_out')::text || '/' || (select count(*) from public.items)::text as v",
      mutate: (sql) => sql.replace("array[''eggs_out'', ''eggs_out_add'', ''eggs_opening'']", "array[''eggs_out_add'', ''eggs_opening'']"),
    },
    {
      name: 'إضافة تسويق مركونة من الطابور',
      code: 'rollback_blocked',
      seed: eggsSeed('add_parked'),
      data: "select (select count(*) from public.flock_day_rejects where payload ? 'eggs_out_add')::text || '/' || (select count(*) from public.items)::text as v",
      mutate: (sql) => sql.replace("array[''eggs_out'', ''eggs_out_add'', ''eggs_opening'']", "array[''eggs_out'', ''eggs_opening'']"),
    },
    {
      name: 'رصيد بيض سابق مركون من الطابور',
      code: 'rollback_blocked',
      seed: eggsSeed('opening_parked'),
      data: "select (select count(*) from public.flock_day_rejects where payload ? 'eggs_opening')::text || '/' || (select count(*) from public.items)::text as v",
      mutate: (sql) => sql.replace("array[''eggs_out'', ''eggs_out_add'', ''eggs_opening'']", "array[''eggs_out'', ''eggs_out_add'']"),
    },
  ],
  41: [
    {
      name: 'ترتيب قاعات محفوظ',
      code: 'rollback_blocked',
      seed: hall41Seed(true),
      data: "select (select count(*) from public.hall_orders where cardinality(hall_ids) > 0)::text || '/' || (select count(*) from public.halls)::text || '/' || (select count(*) from public.items)::text as v",
      mutate: (sql) => sql.replace('if v_orders > 0 then', 'if false then'),
    },
  ],
  40: [
    {
      name: 'ترتيب قسم محفوظ',
      code: 'rollback_blocked',
      seed: store40Seed('order'),
      data: "select (select count(*) from public.store_orders where cardinality(item_ids) > 0)::text || '/' || (select count(*) from public.items)::text as v",
      mutate: (sql) => sql.replace('if v_orders + v_marks + v_settings > 0 then', 'if v_marks + v_settings > 0 then'),
    },
    {
      name: 'لون مادّة',
      code: 'rollback_blocked',
      seed: store40Seed('mark'),
      data: "select (select count(*) from public.item_marks where color is not null)::text || '/' || (select count(*) from public.items)::text as v",
      mutate: (sql) => sql.replace('if v_orders + v_marks + v_settings > 0 then', 'if v_orders + v_settings > 0 then'),
    },
    {
      name: 'إعدادات ألوان',
      code: 'rollback_blocked',
      seed: store40Seed('colors'),
      data: "select (select count(*) from public.store_color_settings where auto)::text || '/' || (select count(*) from public.items)::text as v",
      mutate: (sql) => sql.replace('if v_orders + v_marks + v_settings > 0 then', 'if v_orders + v_marks > 0 then'),
    },
  ],
  39: [
    {
      name: 'فوج ملغى بحذف قاعته',
      code: 'rollback_blocked',
      seed: deleteHallSeed,
      data: "select (select count(*) from public.flocks where status = 'void')::text || '/' || (select count(*) from public.halls where archived_at is not null)::text || '/' || (select count(*) from public.stock_moves where reverses_move_id is not null)::text || '/' || (select count(*) from public.items)::text as v",
      mutate: (sql) => sql.replace('if v_void > 0 then', 'if false then'),
    },
  ],
  38: [
    {
      name: 'قاعة مقسومة',
      code: 'rollback_blocked',
      seed: sectionsSeed('hall'),
      data: "select (select count(*) from public.halls where sections > 1)::text || '/' || (select count(*) from public.items)::text as v",
      mutate: (sql) => sql.replace('if v_halls > 0 then', 'if false then'),
    },
    {
      name: 'وجبة مغلقة بأعداد أقسام في قاعة أُعيدت إلى قسم واحد',
      code: 'rollback_blocked',
      seed: sectionsSeed('closed'),
      data: "select (select count(*) from public.flocks where section_counts is not null)::text || '/' || (select count(*) from public.items)::text as v",
      mutate: (sql) => sql.replace('if v_flocks > 0 then', 'if false then'),
    },
    {
      name: 'زيارة ملغاة بهلاكات أقسام',
      code: 'rollback_blocked',
      seed: sectionsSeed('parts'),
      data: "select (select count(*) from public.flock_visits where dead_parts is not null)::text || '/' || (select count(*) from public.items)::text as v",
      mutate: (sql) => sql.replace('if v_parts > 0 then', 'if false then'),
    },
  ],
  37: [
    {
      name: 'خانة كاز',
      code: 'rollback_blocked',
      seed: keroseneSeed('recorded'),
      data: "select (select count(*) from public.flock_day_kerosene where liters is not null)::text || '/' || (select count(*) from public.items)::text as v",
      mutate: (sql) => sql.replace('if v_kerosene > 0 then', 'if false then'),
    },
    {
      name: 'خانة كاز مُسحت (الصفّ يبقى بنسخته)',
      code: 'rollback_blocked',
      seed: keroseneSeed('cleared'),
      data: "select (select count(*) from public.flock_day_kerosene where liters is null and version > 1)::text || '/' || (select count(*) from public.items)::text as v",
      mutate: (sql) => sql.replace("'select count(*) from public.flock_day_kerosene'", "'select count(*) from public.flock_day_kerosene where liters is not null'"),
    },
    {
      name: 'كاز مركون من الطابور',
      code: 'rollback_blocked',
      seed: keroseneSeed('parked'),
      data: "select (select count(*) from public.flock_day_rejects where payload ? 'kerosene')::text || '/' || (select count(*) from public.items)::text as v",
      mutate: (sql) => sql.replace('if v_parked > 0 then', 'if false then'),
    },
  ],
  36: [
    {
      name: 'يوم سُجّلت هلاكاته صفراً',
      code: 'rollback_blocked',
      seed: roundSeed('zero'),
      data: "select (select count(*) from public.flock_daily where dead_entered and dead + culled = 0)::text || '/' || (select count(*) from public.flock_visits)::text || '/' || (select count(*) from public.items)::text as v",
      mutate: (sql) => sql.replace('if v_zero > 0 then', 'if false then'),
    },
    {
      name: 'هلاكات مركونة من الطابور',
      code: 'rollback_blocked',
      seed: roundSeed('dead'),
      data: "select (select count(*) from public.flock_day_rejects where payload ? 'dead' and visit_id is not null)::text || '/' || (select count(*) from public.items)::text as v",
      mutate: (sql) => sql.replace('if v_dead > 0 then', 'if false then'),
    },
    {
      name: 'غاز مضاف مركون من الطابور',
      code: 'rollback_blocked',
      seed: roundSeed('gas'),
      data: "select (select count(*) from public.flock_day_rejects where payload ? 'gas_add')::text || '/' || (select count(*) from public.items)::text as v",
      mutate: (sql) => sql.replace('if v_gas > 0 then', 'if false then'),
    },
  ],
  35: [
    {
      name: 'خانة غاز',
      code: 'rollback_blocked',
      seed: sheetSeed('gas'),
      data: "select (select count(*) from public.flock_day_gas)::text || '/' || (select count(*) from public.items)::text as v",
      mutate: (sql) => sql.replace('if v_gas > 0 then', 'if false then'),
    },
    {
      name: 'علف أُرسل اليوم ليوم فات',
      code: 'rollback_blocked',
      seed: sheetSeed('late'),
      data: "select (select count(*) from public.flock_issues where for_day < issued_on)::text || '/' || (select count(*) from public.stock_moves)::text || '/' || (select count(*) from public.items)::text as v",
      mutate: (sql) => sql.replace('if v_late > 0 then', 'if false then'),
    },
    {
      name: 'غاز مركون من الطابور',
      code: 'rollback_blocked',
      seed: sheetSeed('parked'),
      data: "select (select count(*) from public.flock_day_rejects where payload ? 'gas')::text || '/' || (select count(*) from public.items)::text as v",
      mutate: (sql) => sql.replace('if v_parked > 0 then', 'if false then'),
    },
  ],
  33: [
    { name: 'فاتورة بأكثر من سطر', code: 'rollback_blocked', seed: invoiceSeed('multi'), data: INVOICE_DATA, mutate: (sql) => sql.replace('if v_multi > 0 then', 'if false then') },
    { name: 'فاتورة بخصم', code: 'rollback_blocked', seed: invoiceSeed('discount'), data: INVOICE_DATA, mutate: (sql) => sql.replace('if v_discount > 0 then', 'if false then') },
    { name: 'فاتورة من صندوقين', code: 'rollback_blocked', seed: invoiceSeed('legs'), data: INVOICE_DATA, mutate: (sql) => sql.replace('if v_legs > 0 then', 'if false then') },
    { name: 'فاتورة بدفع جزئيّ', code: 'rollback_blocked', seed: invoiceSeed('partial'), data: INVOICE_DATA, mutate: (sql) => sql.replace('if v_partial > 0 then', 'if false then') },
    { name: 'سطر بوحدة بيع', code: 'rollback_blocked', seed: invoiceSeed('unit'), data: INVOICE_DATA, mutate: (sql) => sql.replace('if v_units > 0 then', 'if false then') },
    { name: 'فاتورة بملاحظة', code: 'rollback_blocked', seed: invoiceSeed('note'), data: INVOICE_DATA, mutate: (sql) => sql.replace('if v_notes > 0 then', 'if false then') },
    { name: 'فاتورة لزبون نقديّ', code: 'rollback_blocked', seed: invoiceSeed('walk_in'), data: INVOICE_DATA, mutate: (sql) => sql.replace('if v_walk_in > 0 then', 'if false then') },
    // مراجعة 0033 V3: فاتورة جديدة مدفوعة كلّها من صندوق واحد (لا شيء غيرها يوقف التراجع): صفّ تدقيق ساقها يظهر بعده خارج النطاق.
    { name: 'ساق مدقَّقة لفاتورة جديدة', code: 'rollback_blocked', seed: invoiceSeed('cash'), data: INVOICE_DATA, mutate: (sql) => sql.replace('if v_audit > 0 and', 'if false and') },
  ],
  32: [
    {
      name: 'زيارة جديدة حيّة',
      code: 'rollback_blocked',
      seed: visitSeed('live'),
      data: "select (select count(*) from public.flock_visits where voided_at is null and source <> 'legacy')::text || '/' || (select count(*) from public.flock_daily)::text || '/' || (select count(*) from public.items)::text as v",
      mutate: (sql) => sql.replace('if v_new > 0 then', 'if false then'),
    },
    {
      name: 'زيارة أُلغيت (لا يبقى منها إلّا العلامة)',
      code: 'rollback_blocked',
      seed: visitSeed('voided'),
      data: "select (select count(*) from public.flock_visits where voided_at is not null)::text || '/' || (select count(*) from public.items)::text as v",
      mutate: (sql) => sql.replace('if v_voided > 0 then', 'if false then'),
    },
    {
      name: 'زيارة مركونة من الطابور',
      code: 'rollback_blocked',
      seed: visitSeed('parked'),
      data: "select (select count(*) from public.flock_day_rejects where visit_id is not null)::text || '/' || (select count(*) from public.items)::text as v",
      mutate: (sql) => sql.replace('if v_parked > 0 then', 'if false then'),
    },
  ],
  31: [
    {
      name: 'ملاحظة يوم في تقرير القاعات',
      code: 'rollback_blocked',
      seed: hallsNoteSeed('note'),
      data: "select (select count(*) from public.halls_day_notes where note <> '')::text || '/' || (select count(*) from public.items)::text as v",
      mutate: (sql) => sql.replace('if v_notes > 0 then', 'if false then'),
    },
    {
      name: 'ملاحظة مُسحت (يبقى صفّها بنسخته)',
      code: 'rollback_blocked',
      seed: hallsNoteSeed('cleared'),
      data: "select (select count(*) from public.halls_day_notes where note = '')::text || '/' || (select count(*) from public.items)::text as v",
      mutate: (sql) => sql.replace('if v_notes > 0 then', 'if false then'),
    },
  ],
  30: [
    {
      name: 'جدول نوع بنهاية مفتوحة',
      code: 'rollback_blocked',
      seed: open30Seed('type'),
      data: "select (select count(*) from public.vaccine_programs where end_age is null)::text || '/' || (select count(*) from public.vaccine_program_days)::text || '/' || (select count(*) from public.vaccines)::text || '/' || (select count(*) from public.items)::text as v",
      mutate: (sql) => sql.replace('if v_types + v_halls > 0 then', 'if false then'),
    },
    {
      name: 'جدول قاعة بنهاية مفتوحة',
      code: 'rollback_blocked',
      seed: open30Seed('hall'),
      data: "select (select count(*) from public.hall_vaccine_programs where end_age is null)::text || '/' || (select count(*) from public.hall_vaccine_program_days)::text || '/' || (select count(*) from public.halls)::text || '/' || (select count(*) from public.items)::text as v",
      mutate: (sql) => sql.replace('if v_types + v_halls > 0 then', 'if false then'),
    },
  ],
  28: [
    {
      name: 'جدول لقاحات خاصّ لقاعة',
      code: 'rollback_blocked',
      seed: halls28Seed('program'),
      data: "select (select count(*) from public.hall_vaccine_programs)::text || '/' || (select count(*) from public.hall_vaccine_program_days)::text || '/' || (select count(*) from public.halls)::text || '/' || (select count(*) from public.items)::text as v",
      mutate: (sql) => sql.replace('if v_programs > 0 then', 'if false then'),
    },
    {
      name: 'جدول قاعة حُذف (يبقى صفّه بنسخته)',
      code: 'rollback_blocked',
      seed: halls28Seed('dropped'),
      // الجدول المحذوف بلا أيّام أبداً، فعدّها لا يدخل (جزء صفر = «ما زرعت شي» في مشغّل التراجع).
      data: "select (select count(*) from public.hall_vaccine_programs where dropped_at is not null)::text || '/' || (select count(*) from public.halls)::text || '/' || (select count(*) from public.items)::text as v",
      mutate: (sql) => sql.replace('if v_programs > 0 then', 'if false then'),
    },
  ],
  29: [
    {
      name: 'مسوّدة تذكرة وزن',
      code: 'rollback_blocked',
      seed: birds28Seed('ticket'),
      data: "select (select count(*) from public.weigh_tickets where status = 'draft')::text || '/' || (select count(*) from public.weigh_ticket_stops)::text || '/' || (select count(*) from public.items)::text as v",
      mutate: (sql) => sql.replace('if v_tickets > 0 then', 'if false then'),
    },
    {
      name: 'فاتورة طيور مرحّلة',
      code: 'rollback_blocked',
      seed: birds28Seed('sale'),
      data: "select (select count(*) from public.bird_sales where status = 'posted')::text || '/' || (select count(*) from public.party_entries where doc_kind = 'bird_sale')::text || '/' || (select count(*) from public.flock_counts where kind = 'sold')::text || '/' || (select count(*) from public.doc_counters where kind in ('WT', 'BR'))::text as v",
      mutate: (sql) => sql.replace('if v_sales > 0 then', 'if false then'),
    },
    {
      name: 'فرق عدّ',
      code: 'rollback_blocked',
      seed: birds28Seed('adjust'),
      data: "select (select count(*) from public.flock_counts where doc_kind = 'count_adjust')::text || '/' || (select count(*) from public.flocks)::text as v",
      mutate: (sql) => sql.replace('if v_adjusts > 0 then', 'if false then'),
    },
    {
      name: 'دورة مغلقة بإرجاع',
      code: 'rollback_blocked',
      seed: birds28Seed('close'),
      data: "select (select count(*) from public.flock_closes where status = 'closed')::text || '/' || (select count(*) from public.flock_returns)::text || '/' || (select count(*) from public.stock_moves where doc_kind = 'flock_return')::text || '/' || (select count(*) from public.flocks where status = 'closed')::text as v",
      mutate: (sql) => sql.replace('if v_closes > 0 then', 'if false then'),
    },
    {
      name: 'نقل مطبَّق',
      code: 'rollback_blocked',
      seed: birds28Seed('carry'),
      data: "select (select count(*) from public.flock_close_lines where carry_status = 'applied')::text || '/' || (select count(*) from public.flock_costs where doc_kind = 'flock_carry')::text || '/' || (select count(*) from public.flocks)::text as v",
      mutate: (sql) => sql.replace('if v_applied > 0 then', 'if false then'),
    },
    {
      name: 'تذكرة حُذفت يدويّاً (سجلّ تدقيق وحده)',
      code: 'rollback_blocked',
      seed: birds28Seed('audit'),
      data: `select (select count(*) from public.audit_log where table_name in ${BIRD_TABLES})::text || '/' || (select count(*) from public.flocks)::text as v`,
      mutate: (sql) => sql.replace('= 0 and v_traces > 0 then', '= 0 and false then'),
    },
  ],
  26: [
    {
      name: 'لقاح في القائمة',
      code: 'rollback_blocked',
      seed: halls26Seed('vaccine'),
      data: "select (select count(*) from public.vaccines)::text || '/' || (select count(*) from public.items)::text as v",
      mutate: (sql) => sql.replace('if v_vaccines > 0 then', 'if false then'),
    },
    {
      name: 'جدول لقاحات',
      code: 'rollback_blocked',
      seed: halls26Seed('program'),
      data: "select (select count(*) from public.vaccine_programs)::text || '/' || (select count(*) from public.items)::text as v",
      mutate: (sql) => sql.replace('if v_programs > 0 then', 'if false then'),
    },
    {
      name: 'تسجيل دواء',
      code: 'rollback_blocked',
      seed: halls26Seed('log'),
      data: "select (select count(*) from public.flock_logs)::text || '/' || (select count(*) from public.flocks)::text as v",
      mutate: (sql) => sql.replace('if v_logs > 0 then', 'if false then'),
    },
    {
      name: 'تسجيل دواء حُذف (سجلّ تدقيق وحده)',
      code: 'rollback_blocked',
      seed: halls26Seed('audit'),
      data: "select (select count(*) from public.audit_log where table_name = 'flock_logs')::text || '/' || (select count(*) from public.flocks)::text as v",
      mutate: (sql) => sql.replace('if v_audit > 0 and v_vaccines + v_programs + v_logs = 0 then', 'if false then'),
    },
  ],
  25: [
    {
      name: 'دفعة حُفظت موادّها في خلطتها',
      code: 'rollback_blocked',
      seed: mill25Seed('saved'),
      data: "select (select count(*) from public.production_batches where saved_to_recipe)::text || '/' || (select count(*) from public.production_batches)::text || '/' || (select count(*) from public.items)::text as v",
      mutate: (sql) => sql.replace('if v_saved > 0 then', 'if false then'),
    },
    {
      name: 'نسخة خلطة بلا أساس',
      code: 'rollback_blocked',
      seed: mill25Seed('basis'),
      data: "select (select count(*) from public.recipe_versions where basis_kg is null)::text || '/' || (select count(*) from public.recipe_lines)::text || '/' || (select count(*) from public.items)::text as v",
      mutate: (sql) => sql.replace('if v_bases > 0 then', 'if false then'),
    },
    {
      name: 'سطر خلطة بلا كمية',
      code: 'rollback_blocked',
      seed: mill25Seed('qty'),
      data: "select (select count(*) from public.recipe_lines where qty is null)::text || '/' || (select count(*) from public.recipe_versions)::text || '/' || (select count(*) from public.items)::text as v",
      mutate: (sql) => sql.replace('if v_lines > 0 then', 'if false then'),
    },
  ],
  22: [
    {
      name: 'ملاحظة يومية',
      code: 'rollback_blocked',
      seed: dayNoteSeed,
      data: "select (select count(*) from public.stock_day_notes)::text || '/' || (select count(*) from public.items)::text as v",
      mutate: (sql) => sql.replace('if v_notes > 0 then', 'if false then'),
    },
  ],
  21: [
    {
      name: 'فاتورة بيع',
      code: 'rollback_blocked',
      seed: saleSeed,
      data: "select (select count(*) from public.sales_invoices)::text || '/' || (select count(*) from public.stock_moves where doc_kind = 'sale')::text || '/' || (select count(*) from public.party_entries where doc_kind = 'sale')::text || '/' || (select count(*) from public.items)::text as v",
      mutate: (sql) => sql.replace(SALE_CONDITION, 'false'),
    },
  ],
  20: [
    {
      name: 'تحويل مادّة',
      code: 'rollback_blocked',
      seed: storeOpsSeed('conversion'),
      data: "select (select count(*) from public.stock_conversions)::text || '/' || (select count(*) from public.stock_moves where doc_kind = 'conversion')::text || '/' || (select count(*) from public.items)::text as v",
      mutate: (sql) => sql.replace('if v_conversions > 0 then', 'if false then'),
    },
    {
      name: 'شراء بلا سعر',
      code: 'rollback_blocked',
      seed: storeOpsSeed('unpriced'),
      data: "select (select count(*) from public.purchase_prices where unit_price is null)::text || '/' || (select count(*) from public.receipts where status = 'posted')::text || '/' || (select count(*) from public.items)::text as v",
      mutate: (sql) => sql.replace('if v_unpriced > 0 then', 'if false then'),
    },
  ],
  19: [
    {
      name: 'صرف لفوج',
      code: 'rollback_blocked',
      seed: flockIssueSeed,
      data: "select (select count(*) from public.flock_issues)::text || '/' || (select count(*) from public.flock_costs)::text || '/' || (select count(*) from public.stock_moves where doc_kind = 'flock_issue')::text || '/' || (select count(*) from public.items)::text as v",
      mutate: (sql) => sql.replace(FLOCK_ISSUE_CONDITION, 'false'),
    },
  ],
  18: [
    {
      name: 'ترحيل بوحدة بلا يوم تشغيل',
      code: 'rollback_blocked',
      seed: goLiveSeed('unset'),
      data: "select (select count(*) from public.divisions where first_posted_at is not null and go_live_on is null)::text || '/' || (select count(*) from public.receipts where status = 'posted')::text || '/' || (select count(*) from public.items)::text as v",
      mutate: (sql) => sql.replace('if v_unset > 0 then', 'if false then'),
    },
    {
      name: 'مستند عاديّ قبل يوم تشغيل وحدته',
      code: 'rollback_blocked',
      seed: goLiveSeed('early'),
      data: "select (select count(*) from public.stock_moves where doc_kind = 'receipt')::text || '/' || (select count(*) from public.divisions where go_live_on > public.app_today())::text || '/' || (select count(*) from public.items)::text as v",
      mutate: (sql) => sql.replace('if v_early > 0 then', 'if false then'),
    },
    {
      name: 'افتتاح بعد يوم تشغيل وحدته',
      code: 'rollback_blocked',
      seed: goLiveSeed('late'),
      data: "select (select count(*) from public.stock_moves where doc_kind = 'opening')::text || '/' || (select count(*) from public.opening_docs)::text || '/' || (select count(*) from public.items)::text as v",
      mutate: (sql) => sql.replace('if v_late > 0 then', 'if false then'),
    },
  ],
  17: [
    {
      name: 'شراء مسجَّل بسعره',
      code: 'rollback_blocked',
      seed: purchaseSeed,
      data: "select (select count(*) from public.purchase_prices)::text || '/' || (select count(*) from public.receipts where status = 'posted')::text || '/' || (select count(*) from public.items)::text as v",
      mutate: (sql) => sql.replace(PURCHASE_CONDITION, 'if false then'),
    },
  ],
  16: [
    {
      name: 'معدّل تكاليف بخلطة',
      code: 'rollback_blocked',
      seed: rateSeed,
      data: "select (select count(*) from public.recipe_cost_rates)::text || '/' || (select count(*) from public.recipes)::text || '/' || (select count(*) from public.items)::text as v",
      mutate: (sql) => sql.replace(COSTS_CONDITION, 'v_costs + v_allocs + v_replaced > 0 or v_prices > 0'),
    },
    {
      name: 'سطر تكاليف ومادّة بديلة بدفعة مسوّدة',
      code: 'rollback_blocked',
      seed: batchCostSeed,
      data: "select (select count(*) from public.production_costs)::text || '/' || (select count(*) from public.production_inputs where replaced_item_id is not null)::text || '/' || (select count(*) from public.items)::text as v",
      mutate: (sql) => sql.replace(COSTS_CONDITION, 'v_rates > 0 or v_prices > 0'),
    },
    {
      name: 'سعر كلفة مكتوب',
      code: 'rollback_blocked',
      seed: costPriceSeed,
      data: "select (select count(*) from public.item_prices where cost_price is not null)::text || '/' || (select count(*) from public.items)::text as v",
      mutate: (sql) => sql.replace(COSTS_CONDITION, 'v_rates > 0 or v_costs + v_allocs + v_replaced > 0'),
    },
    {
      name: 'خلطة مفعَّلة بكاز خارج الكتلة',
      code: 'rollback_blocked',
      seed: fuelRecipeSeed,
      data: "select (select count(*) from public.recipe_lines)::text || '/' || (select count(*) from public.recipe_versions where status = 'active')::text || '/' || (select count(*) from public.items)::text as v",
      mutate: (sql) => sql.replace('if v_basis > 0 then', 'if false then'),
    },
    {
      name: 'خلطة مفعَّلة تغيّرت وحدة مادّة فيها بعد تفعيلها',
      code: 'rollback_blocked',
      seed: unitChangedSeed,
      data: "select (select count(*) from public.recipe_lines where base_unit = 'kg')::text || '/' || (select count(*) from public.items where base_unit = 'L')::text || '/' || (select count(*) from public.items)::text as v",
      mutate: (sql) => sql.replace('if v_units > 0 then', 'if false then'),
    },
  ],
  15: [
    {
      name: 'خلطة مفعَّلة',
      code: 'rollback_blocked',
      seed: recipeSeed,
      data: "select (select count(*) from public.recipes)::text || '/' || (select count(*) from public.recipe_versions)::text || '/' || (select count(*) from public.recipe_lines)::text || '/' || (select count(*) from public.items)::text as v",
      mutate: (sql) => sql.replace(MILL_CONDITION, 'v_batches + v_moves + v_lots > 0'),
    },
    {
      name: 'دفعة إنتاج مسوّدة',
      code: 'rollback_blocked',
      seed: draftBatchSeed,
      data: "select (select count(*) from public.production_batches)::text || '/' || (select count(*) from public.production_inputs)::text || '/' || (select count(*) from public.recipes)::text || '/' || (select count(*) from public.items)::text as v",
      mutate: (sql) => sql.replace(MILL_CONDITION, 'false'),
    },
  ],
  5: [
    {
      name: 'نطاق بموقع',
      code: 'rollback_blocked',
      seed: scopeKeeper('site'),
      /** بصمة البيانات اللي التراجع لازم ما يمسّها: صفوف النطاق بالموقع، والمواد. */
      data: "select (select count(*) from public.member_scopes where site_id is not null and archived_at is null)::text || '/' || (select count(*) from public.items)::text as v",
      mutate: (sql) => sql.replace('where site_id is not null or warehouse_id is not null', 'where warehouse_id is not null'),
    },
    {
      name: 'نطاق بمخزن',
      code: 'rollback_blocked',
      seed: scopeKeeper('warehouse'),
      data: "select (select count(*) from public.member_scopes where warehouse_id is not null and archived_at is null)::text || '/' || (select count(*) from public.items)::text as v",
      mutate: (sql) => sql.replace('where site_id is not null or warehouse_id is not null', 'where site_id is not null'),
    },
  ],
  6: [
    {
      name: 'قيد جهة',
      code: 'rollback_blocked',
      seed: ledgerSeed('entry'),
      data: "select (select count(*) from public.party_entries)::text || '/' || (select count(*) from public.items)::text as v",
      mutate: (sql) => sql.replace(CONDITION, 'v_moves > 0 or v_units > 0'),
    },
    {
      name: 'حركة صندوق',
      code: 'rollback_blocked',
      seed: ledgerSeed('move'),
      data: "select (select count(*) from public.cash_moves)::text || '/' || (select count(*) from public.items)::text as v",
      mutate: (sql) => sql.replace(CONDITION, 'v_entries > 0 or v_units > 0'),
    },
    {
      name: 'وحدة تعبئة لمورّد',
      code: 'rollback_blocked',
      seed: ledgerSeed('unit'),
      data: "select (select count(*) from public.item_units where party_id is not null)::text || '/' || (select count(*) from public.items)::text as v",
      mutate: (sql) => sql.replace(CONDITION, 'v_entries > 0 or v_moves > 0'),
    },
  ],
  7: [
    {
      name: 'مسوّدة افتتاح',
      code: 'rollback_blocked',
      seed: stockSeed('opening'),
      data: "select (select count(*) from public.opening_docs)::text || '/' || (select count(*) from public.items)::text as v",
      mutate: (sql) => sql.replace(STOCK_CONDITION, 'v_transfers > 0'),
    },
    {
      name: 'مسوّدة تحويل',
      code: 'rollback_blocked',
      seed: stockSeed('transfer'),
      data: "select (select count(*) from public.transfers)::text || '/' || (select count(*) from public.items)::text as v",
      mutate: (sql) => sql.replace(STOCK_CONDITION, 'v_openings > 0'),
    },
  ],
  8: [
    {
      name: 'مصروف نقدي',
      code: 'rollback_blocked',
      seed: wp5Seed('expense'),
      data: "select (select count(*) from public.expenses)::text || '/' || (select count(*) from public.cash_moves)::text || '/' || (select count(*) from public.items)::text as v",
      mutate: (sql) => sql.replace(WP5_CONDITION, 'v_uses > 0 or v_counts > 0'),
    },
    {
      name: 'مسوّدة صرف',
      code: 'rollback_blocked',
      seed: wp5Seed('use'),
      data: "select (select count(*) from public.stock_uses)::text || '/' || (select count(*) from public.items)::text as v",
      mutate: (sql) => sql.replace(WP5_CONDITION, 'v_expenses > 0 or v_counts > 0'),
    },
    {
      name: 'مسوّدة جرد',
      code: 'rollback_blocked',
      seed: wp5Seed('count'),
      data: "select (select count(*) from public.stock_counts)::text || '/' || (select count(*) from public.items)::text as v",
      mutate: (sql) => sql.replace(WP5_CONDITION, 'v_expenses > 0 or v_uses > 0'),
    },
  ],
  9: [
    {
      name: 'مسوّدة استلام',
      code: 'rollback_blocked',
      seed: receiptSeed,
      data: "select (select count(*) from public.receipts)::text || '/' || (select count(*) from public.items)::text as v",
      mutate: (sql) => sql.replace(RECEIPT_CONDITION, 'false'),
    },
  ],
  10: [
    {
      name: 'مسوّدة مرتجع',
      code: 'rollback_blocked',
      seed: returnSeed,
      data: "select (select count(*) from public.supplier_returns)::text || '/' || (select count(*) from public.items)::text as v",
      mutate: (sql) => sql.replace(RETURN_CONDITION, 'false'),
    },
  ],
  11: [
    {
      name: 'استلام منسوخ بأصله',
      code: 'rollback_blocked',
      seed: copySeed,
      data: "select (select count(*) from public.receipts where copied_from is not null)::text || '/' || (select count(*) from public.receipts)::text || '/' || (select count(*) from public.items)::text as v",
      mutate: (sql) => sql.replace(COPY_CONDITION, 'false'),
    },
  ],
  14: [
    {
      name: 'سعر بيع مكتوب',
      code: 'prices_not_exported',
      seed: priceSeed,
      data: "select (select count(*) from public.item_prices)::text || '/' || (select count(*) from public.items)::text as v",
      mutate: (sql) => sql.replace(PRICE_CONDITION, 'false and'),
    },
  ],
  12: [
    {
      name: 'قاعة بفوج وجولة',
      code: 'rollback_blocked',
      seed: flockSeed,
      data: "select (select count(*) from public.halls)::text || '/' || (select count(*) from public.flocks)::text || '/' || (select count(*) from public.flock_daily)::text || '/' || (select count(*) from public.items)::text as v",
      mutate: (sql) => sql.replace(FLOCK_CONDITION, 'false'),
    },
    {
      name: 'قاعة بلا فوج',
      code: 'rollback_blocked',
      seed: hallSeed,
      data: "select (select count(*) from public.halls)::text || '/' || (select count(*) from public.items)::text as v",
      mutate: (sql) => sql.replace(FLOCK_CONDITION, 'v_flocks + v_days + v_rejects + v_weights > 0'),
    },
  ],
};

/** عدد حالات الرفض اللازم لكل ملف تراجع: [الرقم، العدد، شنو]. */
export const BLOCKING_REQUIRED = [
  [5, 2, 'نطاق بموقع ونطاق بمخزن، كل وحدة توقف التراجع'],
  [6, 3, 'قيد جهة وحركة صندوق ووحدة تعبئة لمورّد، كل وحدة توقف التراجع'],
  [7, 2, 'مسوّدة افتتاح ومسوّدة تحويل، كل وحدة توقف التراجع'],
  [8, 3, 'مصروف نقدي ومسوّدة صرف ومسوّدة جرد، كل وحدة توقف التراجع'],
  [9, 1, 'مسوّدة استلام توقف التراجع'],
  [10, 1, 'مسوّدة مرتجع توقف التراجع'],
  [11, 1, 'استلام منسوخ بأصله يوقف التراجع'],
  [12, 2, 'قاعة بفوج وجولة يومية، وقاعة بلا فوج، كل وحدة توقف التراجع'],
  [14, 1, 'سعر بيع مكتوب يوقف التراجع (لا تُمسح قائمة الأسعار بلا تصدير)'],
  [15, 2, 'خلطة مفعَّلة، ودفعة إنتاج مسوّدة، كل وحدة توقف التراجع'],
  [16, 5, 'معدّل تكاليف بخلطة، وسطر تكاليف ومادّة بديلة بدفعة مسوّدة، وسعر كلفة مكتوب، وخلطة مفعَّلة بكاز خارج الكتلة، وخلطة مفعَّلة تغيّرت وحدة مادّة فيها بعد تفعيلها، كل وحدة توقف التراجع'],
  [17, 1, 'شراء مسجَّل بسعره (صفّ في purchase_prices) يوقف التراجع'],
  [18, 3, 'ترحيل بوحدة بلا يوم تشغيل، ومستند عاديّ قبل يوم تشغيل وحدته، وافتتاح بعده، كلّ واحد يوقف التراجع'],
  [19, 1, 'صرف لفوج (صفّ في flock_issues وflock_issue_lines وflock_costs) يوقف التراجع'],
  [20, 2, 'تحويل مادّة، وشراء بلا سعر، كلّ واحد يوقف التراجع'],
  [21, 1, 'فاتورة بيع (صفّ في sales_invoices وsales_lines وsales_line_costs) توقف التراجع'],
  [22, 1, 'ملاحظة يومية (صفّ في stock_day_notes) توقف التراجع'],
  [25, 3, 'دفعة حُفظت موادّها في خلطتها، ونسخة خلطة بلا أساس، وسطر خلطة بلا كمية، كلّ واحد يوقف التراجع'],
  [26, 4, 'لقاح في القائمة، وجدول لقاحات، وتسجيل دواء، وسجلّ تدقيق لتسجيل حُذف، كلّ واحد يوقف التراجع'],
  [28, 2, 'جدول لقاحات خاصّ لقاعة، وجدول قاعة حُذف فبقي صفّه بنسخته، كلّ واحد يوقف التراجع'],
  [29, 6, 'مسوّدة تذكرة وزن، وفاتورة طيور مرحّلة، وفرق عدّ، ودورة مغلقة بإرجاع، ونقل مطبَّق، وأثر في سجلّ التدقيق وحده، كلّ واحد يوقف التراجع'],
  [30, 2, 'جدول نوع بنهاية مفتوحة، وجدول قاعة بنهاية مفتوحة، كلّ واحد يوقف التراجع'],
  [31, 2, 'ملاحظة يوم في تقرير القاعات، وملاحظة مُسحت فبقي صفّها بنسخته، كلّ واحدة توقف التراجع'],
  [32, 3, 'زيارة جديدة حيّة، وزيارة أُلغيت، وزيارة مركونة، كلّ واحدة توقف التراجع'],
  [33, 8, 'فاتورة بأكثر من سطر، وبخصم، ومن صندوقين، وبدفع جزئيّ، وبوحدة بيع، وبملاحظة، ولزبون نقديّ، وساق مدقَّقة لفاتورة جديدة مدفوعة كلّها، كلّ واحدة توقف التراجع'],
  [35, 3, 'خانة غاز، وعلف أُرسل ليوم فات، وغاز مركون، كلّ واحد يوقف التراجع'],
  [36, 3, 'يوم سُجّلت هلاكاته صفراً، وهلاكات مركونة، وغاز مضاف مركون، كلّ واحد يوقف التراجع'],
  [37, 3, 'خانة كاز، وخانة كاز مُسحت فبقي صفّها بنسخته، وكاز مركون، كلّ واحد يوقف التراجع'],
  [38, 3, 'قاعة مقسومة، ووجبة مغلقة بأعداد أقسام، وزيارة ملغاة بهلاكات أقسام، كلّ واحدة توقف التراجع'],
  [39, 1, 'فوج ملغى بحذف قاعته يوقف التراجع'],
  [40, 3, 'ترتيب قسم محفوظ، ولون مادّة، وإعدادات ألوان، كلّ واحد يوقف التراجع'],
  [41, 1, 'ترتيب قاعات محفوظ لحقل يوقف التراجع'],
  [42, 7, 'تسويق مسجَّل، وتسويق مُسح فبقي صفّه بنسخته، ورصيد بيض سابق، ورصيد سابق مُسح فبقيت نسخته، وتسويق مركون، وإضافة تسويق مركونة، ورصيد سابق مركون، كلّ واحد يوقف التراجع'],
  [44, 4, 'سطر حسابات، ونقل بين حسابين، وحساب دولار بقيوده وصندوقه، وحساب دينار فُتح بلا قيد، كلّ واحد يوقف التراجع'],
  [46, 3, 'مرتجع بيع بردّ نقديّ، وتصحيح فاتورة، وتصحيح حُذف يدويّاً فبقي في سجلّ التدقيق وحده، كلّ واحد يوقف التراجع'],
];

/**
 * 0016 (مراجعة 0016 الثالثة #3، ق٣٤): حالة التراجع الكاملة على بيانات معمل يمرّ عليها التراجع، لا على صفر نسخ (كانت البذرة بفرعَي المواد والجهات
 * وحدهما، فخطوتا «الثوابت بعد التراجع» و«الإعادة» تجريان بلا نسخة خلطة ولا دفعة، وملء اللقطات في الإعادة على لا شيء). المدير بدوالّ 0016:
 * يوم تشغيل المعمل ورصيد افتتاحي للذرة والكاز في مخزن المواد، وخلطة مفعَّلة بلا وقود (ذرة 1,000 لأساس 1,000)، ودفعة 100 كغم منها أُضيف لها
 * لتران من الكاز (وقود خارج الكتلة، بلا تبديل) ورُحّلت. بلا معدّل ولا سطر تكاليف ولا بديل ولا سعر كلفة، فالتراجع يكمل.
 */
const millRollbackSeed = async (db) => {
  await seedThroughRpcs(db);
  await db.asUser(U.manager, async (q) => {
    const mill = await value(q, "select id from public.divisions where kind = 'feed_mill'");
    await q('select public.set_division_go_live($1, public.app_today() - 3)', [mill]);
    const raw = await value(q, "select id from public.warehouses where kind = 'raw'");
    const feedWh = await value(q, "select id from public.warehouses where kind = 'feed'");
    const corn = await value(q, "select id from public.items where name = 'ذرة صفراء'");
    const kerosene = await value(q, "insert into public.items (name, kind, base_unit, density_kg_per_l) values ('كاز المعمل', 'fuel', 'L', 0.85) returning id");
    const feed = await value(q, "insert into public.items (name, kind, base_unit) values ('علف نامي', 'feed', 'kg') returning id");
    const opening = await value(q, 'insert into public.opening_docs (warehouse_id, on_date) values ($1, public.app_today() - 3) returning id', [raw]);
    await q('insert into public.opening_lines (doc_id, item_id, qty_base, value) values ($1, $2, 1000, 900000)', [opening, corn]);
    await q('insert into public.opening_lines (doc_id, item_id, qty_base, value) values ($1, $2, 100, 100000)', [opening, kerosene]);
    await q('select public.post_opening_stock($1, (select version from public.opening_docs where id = $1), $2)', [opening, REF(40)]);
    await q(
      "select public.create_recipe($1, $2, 'علف نامي 1', $3, 1000, jsonb_build_array(jsonb_build_object('item_id', $4::uuid, 'qty', 1000, 'unit', 'kg')), '[]'::jsonb, true)",
      [REF(41), REF(42), feed, corn],
    );
    await q('select public.create_production($1, $2, 100, $3, $4, public.app_today())', [REF(43), REF(42), raw, feedWh]);
    await q('select public.add_production_input($1, $2, $3, 2, null, null)', [REF(43), REF(44), kerosene]);
    await q("select public.post_production($1, (select version from public.production_batches where id = $1), public.preview_production($1) ->> 'plan_token', $2)", [REF(43), REF(45)]);
  }, { commit: true });
};

/**
 * بين التراجع والإعادة (كتالوج 0015، بدوالّه وحارسه كما كانا قبل 0016: لا لقطة «داخل الكتلة» ولا لقطة وحدة): المدير ينشئ خلطة ويفعّلها كما في
 * recipeSeed — ذرة 900 كغم وزيت 100 لتر (92 كغم، لقطة كثافته 0.92 من تفعيل 0015) وملح 8 كغم لأساس 1,000 — ثمّ يُصحَّح الملح لتراً بعد التفعيل
 * (بلا حركة، فقاعدة 0015 تسمح). فإعادة 0016 تملأ لقطاتها على صفوف حقيقية: «داخل الكتلة» صحيح، ووحدة يوم التفعيل من لقطة الكثافة (الملح
 * كيلوغرام لا لتر الآن).
 */
const millOn0015 = async (db) => {
  await db.asUser(U.manager, async (q) => {
    const corn = await value(q, "select id from public.items where name = 'ذرة صفراء'");
    const feed = await value(q, "select id from public.items where name = 'علف نامي'");
    const oil = await value(q, "insert into public.items (name, kind, base_unit, density_kg_per_l) values ('زيت الصويا', 'raw', 'L', 0.92) returning id");
    const salt = await value(q, "insert into public.items (name, kind, base_unit) values ('ملح الطعام', 'raw', 'kg') returning id");
    const recipe = await value(q, "insert into public.recipes (name, output_item_id) values ('علف نامي بقاعدة 0015', $1) returning id", [feed]);
    const version = await value(q, 'insert into public.recipe_versions (recipe_id, basis_kg) values ($1, 1000) returning id', [recipe]);
    await q("insert into public.recipe_lines (version_id, item_id, qty, unit) values ($1, $2, 900, 'kg')", [version, corn]);
    await q("insert into public.recipe_lines (version_id, item_id, qty, unit) values ($1, $2, 100, 'L')", [version, oil]);
    await q("insert into public.recipe_lines (version_id, item_id, qty, unit) values ($1, $2, 8, 'kg')", [version, salt]);
    await q('select public.activate_recipe_version($1, (select version from public.recipe_versions where id = $1))', [version]);
    await q("update public.items set base_unit = 'L', density_kg_per_l = 1.2 where id = $1", [salt]);
  }, { commit: true });
};

/** بعد إعادة 0016: لقطتا كلّ سطر نسخة غير مسوّدة (خلطة البذرة وخلطة كتالوج 0015) كما يجب أن يملأهما الملء. */
const millRedone = async (db) => {
  const got = (await db.admin(`select r.name as recipe, i.name as item, l.in_basis, l.base_unit from public.recipe_lines l
    join public.recipe_versions v on v.org_id = l.org_id and v.id = l.version_id join public.recipes r on r.org_id = v.org_id and r.id = v.recipe_id
    join public.items i on i.org_id = l.org_id and i.id = l.item_id where v.status <> 'draft' order by r.name collate "C", l.line_no`)).rows
    .map((row) => `${row.recipe}: ${row.item} ${row.in_basis} ${row.base_unit}`);
  const want = ['علف نامي 1: ذرة صفراء true kg', 'علف نامي بقاعدة 0015: ذرة صفراء true kg', 'علف نامي بقاعدة 0015: زيت الصويا true L', 'علف نامي بقاعدة 0015: ملح الطعام true kg'];
  return JSON.stringify(got) === JSON.stringify(want) ? [] : [`لقطات سطور النسخ غير المسوّدة بعد الملء ${JSON.stringify(got)} والمتوقّع ${JSON.stringify(want)}`];
};

const BACKFILL = /\nupdate public\.recipe_lines l set in_basis = true\n[\s\S]*?\nupdate public\.recipe_lines l set base_unit = [\s\S]*?;\n/u;
const UNIT_BACKFILL = /\nupdate public\.recipe_lines l set base_unit = [\s\S]*?;\n/u;
const UNIT_COLUMN_END = "    alter table public.recipe_lines add constraint recipe_lines_base_unit_check check (base_unit is null or base_unit in ('kg', 'L'));\n  end if;\nend\n$$;\n";
const DERIVED_UNIT = "set base_unit = case when l.density_kg_per_l is not null then 'L' else 'kg' end";

/**
 * إضافات حالة التراجع الكاملة بالرقم (rollbackCase في rollback.mjs): seed بدل seedThroughRpcs، وafterRollback يكتب بدوالّ الإصدار القديم بين التراجع
 * والإعادة، وafterRedo يرجّع مشاكل بعد الإعادة؛ وcontrols طفرات في نصّ الهجرة كلّ واحدة لازم تُفشل الحالة بنصّ expect (وإلّا فالبذرة لا تمرّ على ما
 * تحرسه). 0016 (ق٣٤): جملتا الملء قبل استبدال حارس السطر ← not_draft (الحارس القديم يرفض تغيير سطر نسخة غير مسوّدة)؛ وملء الوحدة من وحدة
 * المادّة الآن أو بلا ملء ← recipe_frozen_bad_lines بعد الإعادة.
 */
/**
 * 0017: حالة التراجع الكاملة على استلام رحّله الجسم المشترك (post_receipt_core): المدير يكتب مسوّدة كاز بالمخزن العامّ ومبلغها ويرحّلها
 * بـpost_receipt. بلا شراء مسجَّل بسعره، فالتراجع يكمل.
 */
const receiptPostedSeed = async (db) => {
  await seedThroughRpcs(db);
  await db.asUser(U.manager, async (q) => {
    const fuel = await value(q, "insert into public.items (name, kind, base_unit) values ('كاز الاستلام', 'fuel', 'L') returning id");
    const general = await value(q, "select id from public.warehouses where kind = 'general'");
    const party = await value(q, "select id from public.parties where name = 'مورّد الحبوب'");
    const doc = await value(q, 'insert into public.receipts (party_id, warehouse_id, received_on) values ($1, $2, public.app_today()) returning id', [party, general]);
    const line = await value(q, 'insert into public.receipt_lines (doc_id, item_id, qty_in_unit) values ($1, $2, 10) returning id', [doc, fuel]);
    await q('insert into public.receipt_line_amounts (line_id, line_total) values ($1, 7500)', [line]);
    await q('select public.post_receipt($1, (select version from public.receipts where id = $1), $2)', [doc, REF(53)]);
  }, { commit: true });
};

/** بين التراجع والإعادة (كتالوج 0016، post_receipt بجسم 0009 وحرّاسه): المدير يرحّل استلاماً ثانياً، فالمستعاد يعمل على البيانات. */
const receiptOn0016 = async (db) => {
  await db.asUser(U.manager, async (q) => {
    const fuel = await value(q, "select id from public.items where name = 'كاز الاستلام'");
    const general = await value(q, "select id from public.warehouses where kind = 'general'");
    const party = await value(q, "select id from public.parties where name = 'مورّد الحبوب'");
    const doc = await value(q, 'insert into public.receipts (party_id, warehouse_id, received_on) values ($1, $2, public.app_today()) returning id', [party, general]);
    const line = await value(q, 'insert into public.receipt_lines (doc_id, item_id, qty_in_unit) values ($1, $2, 4) returning id', [doc, fuel]);
    await q('insert into public.receipt_line_amounts (line_id, line_total) values ($1, 3000)', [line]);
    await q('select public.post_receipt($1, (select version from public.receipts where id = $1), $2)', [doc, REF(54)]);
  }, { commit: true });
};

/** بعد إعادة 0017: الأمين (بنطاق الوحدة العامّة) يسجّل شراءً بنداء واحد على البيانات القائمة، ومجموع ما اشتُري من الكاز = الاستلامات الثلاثة. */
const purchaseRedone = async (db) => {
  const problems = [];
  try {
    await db.asUser(U.storekeeper, async (q) => {
      const fuel = await value(q, "select id from public.items where name = 'كاز الاستلام'");
      const party = await value(q, "select id from public.parties where name = 'مورّد الحبوب'");
      await q("select public.record_purchase($1, $2, $3, $4, $5, public.app_today(), 6, 800, null, 'credit', null, null)", [REF(55), REF(56), REF(57), fuel, party]);
    }, { commit: true });
  } catch (error) {
    problems.push(`record_purchase بعد الإعادة رفض: ${error.message}`);
  }
  const file = await db.asUser(U.manager, (q) => value(q, "select public.item_file((select id from public.items where name = 'كاز الاستلام'))"));
  const got = [Number(file?.purchased_qty), file?.purchases_count, Number(file?.money?.purchased_value)].join('/');
  if (got !== '20/3/15300') problems.push(`ملفّ الكاز بعد الإعادة ${got} والمتوقّع 20/3/15300`);
  return problems;
};

/**
 * 0018: حالة التراجع الكاملة على مستندات تقبلها القواعد القديمة: شراء كاز بالعامّة اليوم (يوم تشغيلها قبل ثلاثة أيّام) وافتتاح كاز ثانٍ بيوم
 * تشغيلها نفسه. فالتراجع يكمل، وبين التراجع والإعادة شراء ثانٍ بالعامّة بقاعدة 0006 المستعادة، وبعد الإعادة شراء ذرة بالمعمل بلا يوم تشغيل.
 */
const goLiveRollbackSeed = async (db) => {
  await seedThroughRpcs(db);
  await db.asUser(U.manager, async (q) => {
    const general = await value(q, "select id from public.warehouses where kind = 'general'");
    const party = await value(q, "select id from public.parties where name = 'مورّد الحبوب'");
    const fuel = await value(q, "insert into public.items (name, kind, base_unit) values ('كاز العامّة', 'fuel', 'L') returning id");
    const stocked = await value(q, "insert into public.items (name, kind, base_unit) values ('كاز الرصيد', 'fuel', 'L') returning id");
    await q("select public.record_purchase($1, $2, $3, $4, $5, public.app_today(), 20, 750, null, 'credit', null, null)", [REF(67), REF(68), REF(69), fuel, party]);
    const doc = await value(q, 'insert into public.opening_docs (warehouse_id, on_date) values ($1, public.app_today() - 3) returning id', [general]);
    await q('insert into public.opening_lines (doc_id, item_id, qty_base, value) values ($1, $2, 30, 21000)', [doc, stocked]);
    await q('select public.post_opening_stock($1, (select version from public.opening_docs where id = $1), $2)', [doc, REF(70)]);
  }, { commit: true });
};

/** بين التراجع والإعادة (قواعد 0006 المستعادة): شراء ثانٍ بالعامّة بعد يوم تشغيلها يمرّ. */
const goLiveOn0017 = async (db) => {
  await db.asUser(U.manager, async (q) => {
    const fuel = await value(q, "select id from public.items where name = 'كاز العامّة'");
    const party = await value(q, "select id from public.parties where name = 'مورّد الحبوب'");
    await q("select public.record_purchase($1, $2, $3, $4, $5, public.app_today(), 5, 760, null, 'credit', null, null)", [REF(71), REF(72), REF(73), fuel, party]);
  }, { commit: true });
};

/** بعد إعادة 0018: شراء ذرة بالمعمل ويومه فارغ يمرّ، والوحدة رُحّل فيها بلا يوم تشغيل. */
const goLiveRedone = async (db) => {
  const problems = [];
  try {
    await db.asUser(U.manager, async (q) => {
      const corn = await value(q, "select id from public.items where name = 'ذرة صفراء'");
      const party = await value(q, "select id from public.parties where name = 'مورّد الحبوب'");
      await q("select public.record_purchase($1, $2, $3, $4, $5, public.app_today(), 10, 450, null, 'credit', null, null)", [REF(74), REF(75), REF(76), corn, party]);
    }, { commit: true });
  } catch (error) {
    problems.push(`شراء بالمعمل بلا يوم تشغيل بعد الإعادة رُفض: ${error.message}`);
  }
  const mill = (await db.admin("select first_posted_at is not null as posted, go_live_on from public.divisions where kind = 'feed_mill'")).rows;
  if (!mill.every((row) => row.posted && row.go_live_on === null)) problems.push(`وحدة المعمل بعد الإعادة ${JSON.stringify(mill)} والمتوقّع مرحَّلة بلا يوم تشغيل`);
  return problems;
};

/** بعد إعادة 0019: المدير يصرف من «علف البذرة» للفوج على البيانات القائمة، و«علف القاعة» 5 كغم، وثوابت الصرف والمخزون صفر. */
const flockIssueRedone = async (db) => {
  const problems = [];
  try {
    await issueToSeedFlock([85, 86, 87])(db);
  } catch (error) {
    problems.push(`record_flock_issue بعد الإعادة رفض: ${error.message}`);
  }
  const fed = await db.asUser(U.manager, (q) => value(q, `select public.flock_feed((${SEED_FLOCK})) ->> 'issued_feed_kg'`));
  if (fed !== '5.000') problems.push(`علف القاعة بعد الإعادة ${fed} والمتوقّع 5.000`);
  const bad = await db.asService(async (q) => (await q('select check_name, violations::text as v from public.verify_flock_issues() union all select check_name, violations::text from public.verify_stock()')).rows
    .filter((r) => r.v !== '0').map((r) => `${r.check_name} = ${r.v}`));
  if (bad.length) problems.push(`الثوابت بعد الصرف: ${bad.join('، ')}`);
  return problems;
};

/**
 * 0020: حالة التراجع الكاملة على بيانات يمرّ عليها الجسمان المشتركان (المدير): شراء «كاز الرجوع» 20 لتراً بـ750 في المخزن العامّ، ونقل 5 لترات منه
 * إلى مخزن الحقل بالورقة (post_transfer على post_transfer_core)، وصرف لترين، وتصحيح سعره إلى 16,000 (post_receipt_revalue على revaluation_post).
 * بلا تحويل ولا شراء بلا سعر، فالتراجع يكمل.
 */
const storeOpsReady = async (db) => {
  await seedThroughRpcs(db);
  await db.asUser(U.manager, async (q) => {
    const fuel = await value(q, "insert into public.items (name, kind, base_unit) values ('كاز الرجوع', 'fuel', 'L') returning id");
    const party = await value(q, "select id from public.parties where name = 'مورّد الحبوب'");
    const line = await value(q, 'select gen_random_uuid()');
    await q("select public.record_purchase(gen_random_uuid(), gen_random_uuid(), $1, $2, $3, public.app_today(), 20, 750, null, 'credit', null, null)", [line, fuel, party]);
    await storeOpsTransfer(q, fuel, 5);
    // صرف لترين (stock_use) قبل التصحيح: التصحيح يرفض دفعة لم يُسحب منها شيء (not_drawn)، والنقل لا يُعدّ سحباً.
    const general = await value(q, "select id from public.warehouses where kind = 'general'");
    const category = await value(q, "insert into public.expense_categories (name) values ('تشغيل الرجوع') returning id");
    const use = await value(q, 'insert into public.stock_uses (warehouse_id, category_id, used_on) values ($1, $2, public.app_today()) returning id', [general, category]);
    await q('insert into public.stock_use_lines (doc_id, item_id, qty_in_unit) values ($1, $2, 2)', [use, fuel]);
    await q("select public.post_stock_use($1, (select version from public.stock_uses where id = $1), public.preview_stock_use($1) ->> 'plan', gen_random_uuid())", [use]);
    await q("select public.post_receipt_revalue($1, 16000, public.preview_receipt_revalue($1, 16000) ->> 'plan', 'فاتورة معدّلة', gen_random_uuid())", [line]);
  }, { commit: true });
};

/** نقل بالورقة من المخزن العامّ إلى مخزن الحقل (مسوّدة ومعاينة وترحيل). */
const storeOpsTransfer = async (q, fuel, qty) => {
  const general = await value(q, "select id from public.warehouses where kind = 'general'");
  const farm = await value(q, "select id from public.warehouses where name = 'مخزن حقل الأمل'");
  const doc = await value(q, 'insert into public.transfers (from_warehouse_id, to_warehouse_id, moved_on) values ($1, $2, public.app_today()) returning id', [general, farm]);
  await q('insert into public.transfer_lines (doc_id, item_id, qty_in_unit) values ($1, $2, $3)', [doc, fuel, qty]);
  await q("select public.post_transfer($1, (select version from public.transfers where id = $1), public.preview_transfer($1) ->> 'plan', gen_random_uuid())", [doc]);
};

/** بين التراجع والإعادة (كتالوج 0019، post_transfer بجسم 0007 وpost_receipt_revalue بجسم 0010): نقل ثانٍ وتصحيح ثانٍ إلى 16,500. */
const storeOpsOn0019 = async (db) => {
  await db.asUser(U.manager, async (q) => {
    const fuel = await value(q, "select id from public.items where name = 'كاز الرجوع'");
    await storeOpsTransfer(q, fuel, 3);
    const line = await value(q, 'select id from public.receipt_lines where item_id = $1', [fuel]);
    await q("select public.post_receipt_revalue($1, 16500, public.preview_receipt_revalue($1, 16500) ->> 'plan', 'فاتورة معدّلة ثانية', gen_random_uuid())", [line]);
  }, { commit: true });
};

/** بعد الإعادة: نقل بخطوة، وتحويل مادّة، وشراء بلا سعر يُكمَّل بعد نقل منه، وحذف مادّة؛ ثمّ الثوابت. */
const storeOpsRedone = async (db) => {
  const problems = [];
  try {
    await db.asUser(U.manager, async (q) => {
      const fuel = await value(q, "select id from public.items where name = 'كاز الرجوع'");
      const farm = await value(q, "select id from public.warehouses where name = 'مخزن حقل الأمل'");
      await q('select public.record_transfer(gen_random_uuid(), gen_random_uuid(), gen_random_uuid(), $1, 2, null, $2, public.app_today())', [fuel, farm]);
      const oil = await value(q, "insert into public.items (name, kind, base_unit) values ('زيت الرجوع', 'fuel', 'L') returning id");
      const general = await value(q, "select id from public.warehouses where kind = 'general'");
      await q('select public.record_conversion(gen_random_uuid(), gen_random_uuid(), $1, 1, $2, 1, public.app_today(), $3, null)', [fuel, oil, general]);
      const party = await value(q, "select id from public.parties where name = 'مورّد الحبوب'");
      const line = await value(q, 'select gen_random_uuid()');
      await q("select public.record_purchase(gen_random_uuid(), gen_random_uuid(), $1, $2, $3, public.app_today(), 10, null, null, 'credit', null, null)", [line, oil, party]);
      await q('select public.record_transfer(gen_random_uuid(), gen_random_uuid(), gen_random_uuid(), $1, 4, null, $2, public.app_today())', [oil, farm]);
      await q('select public.price_purchase(gen_random_uuid(), $1, 900, null)', [line]);
      const spare = await value(q, "insert into public.items (name, kind, base_unit) values ('مادّة الرجوع', 'raw', 'kg') returning id");
      await q('select public.delete_item($1, 1)', [spare]);
    }, { commit: true });
  } catch (error) {
    problems.push(`عمليات 0020 بعد الإعادة رفضت: ${error.message}`);
  }
  const bad = await db.asService(async (q) => (await q('select check_name, violations::text as v from public.verify_store_ops() union all select check_name, violations::text from public.verify_purchases() union all select check_name, violations::text from public.verify_stock()')).rows
    .filter((r) => r.v !== '0').map((r) => `${r.check_name} = ${r.v}`));
  if (bad.length) problems.push(`الثوابت بعد عمليات 0020: ${bad.join('، ')}`);
  return problems;
};

/** اسم مخزن العلف في وحدة المعمل (مخزن واحد في البذرة). */
const feedStoreName = (db) => value(db.admin, "select w.name from public.warehouses w join public.divisions d on d.id = w.division_id where w.kind = 'feed' and d.kind = 'feed_mill'");

/**
 * 0025: حالة التراجع الكاملة على بيانات معمل بكميات تقبلها قاعدة 0024 (المدير بدوالّ 0025): رصيد افتتاحي للذرة في مخزن المواد، وخلطة «علف الرجوع»
 * بكميات (ذرة 1,000 لأساس 1,000) وإنتاج 100 كغم منها بـrecord_production إلى «رصيد العلف». بلا خلطة بالموادّ ولا دفعة حُفظت موادّها، فالتراجع يكمل.
 */
const mill25Ready = async (db) => {
  await seedThroughRpcs(db);
  await db.asUser(U.manager, async (q) => {
    const raw = await value(q, "select id from public.warehouses where kind = 'raw'");
    const feedWh = await value(q, "select id from public.warehouses where kind = 'feed'");
    const corn = await value(q, "select id from public.items where name = 'ذرة صفراء'");
    const feed = await value(q, "insert into public.items (name, kind, base_unit) values ('علف الرجوع', 'feed', 'kg') returning id");
    const opening = await value(q, 'insert into public.opening_docs (warehouse_id, on_date) values ($1, public.app_today() - 3) returning id', [raw]);
    await q('insert into public.opening_lines (doc_id, item_id, qty_base, value) values ($1, $2, 1000, 450000)', [opening, corn]);
    await q('select public.post_opening_stock($1, (select version from public.opening_docs where id = $1), $2)', [opening, REF(90)]);
    await q("select public.create_recipe($1, $2, 'علف الرجوع', $3, 1000, jsonb_build_array(jsonb_build_object('item_id', $4::uuid, 'qty', 1000, 'unit', 'kg')), '[]'::jsonb, true)",
      [REF(88), REF(89), feed, corn]);
    await q("select public.record_production($1, $2, 100, $3, $4, public.app_today(), '[]'::jsonb, '[]'::jsonb, null, null, null, null, $5)", [REF(91), REF(89), raw, feedWh, REF(92)]);
  }, { commit: true });
};

/**
 * بين التراجع والإعادة (كتالوج 0024): «مخزن العلف» باسمه القديم، والمدير ينشئ خلطة ثانية بـcreate_recipe القديم (الأساس الفارغ يصير 1000) ويُنتج منها
 * 50 كغم بـrecord_production؛ فالمستعاد يعمل على البيانات، والإعادة تجري فوقها.
 */
const mill25On0024 = async (db) => {
  const name = await feedStoreName(db);
  if (name !== 'مخزن العلف') throw new Error(`اسم مخزن العلف بعد التراجع «${name}» والمتوقّع «مخزن العلف»`);
  await db.asUser(U.manager, async (q) => {
    const raw = await value(q, "select id from public.warehouses where kind = 'raw'");
    const feedWh = await value(q, "select id from public.warehouses where kind = 'feed'");
    const corn = await value(q, "select id from public.items where name = 'ذرة صفراء'");
    const feed = await value(q, "insert into public.items (name, kind, base_unit) values ('علف الرجوع الثاني', 'feed', 'kg') returning id");
    await q("select public.create_recipe($1, $2, 'علف الرجوع الثاني', $3, null, jsonb_build_array(jsonb_build_object('item_id', $4::uuid, 'qty', 1000, 'unit', 'kg')), '[]'::jsonb, true)",
      [REF(94), REF(95), feed, corn]);
    await q("select public.record_production($1, $2, 50, $3, $4, public.app_today(), '[]'::jsonb, '[]'::jsonb, null, null, null, null, $5)", [REF(96), REF(95), raw, feedWh, REF(97)]);
  }, { commit: true });
};

/**
 * بعد إعادة 0025: «رصيد العلف» باسمه، وproduce_batch على الخلطة بكميات (30 كغم بموادّها نفسها) وعلى خلطة بالموادّ جديدة (20 كغم)، والناتج كلّه في «رصيد
 * العلف» (أربع دفعات إنتاج فيه)، وverify_mill وverify_stock صفر.
 */
const mill25Redone = async (db) => {
  const problems = [];
  const name = await feedStoreName(db);
  if (name !== 'رصيد العلف') problems.push(`اسم مخزن العلف بعد الإعادة «${name}» والمتوقّع «رصيد العلف»`);
  try {
    await db.asUser(U.manager, async (q) => {
      const raw = await value(q, "select id from public.warehouses where kind = 'raw'");
      const corn = await value(q, "select id from public.items where name = 'ذرة صفراء'");
      const feed = await value(q, "insert into public.items (name, kind, base_unit) values ('علف بالموادّ', 'feed', 'kg') returning id");
      await q("select public.produce_batch(gen_random_uuid(), $1, $2, $3, jsonb_build_array(jsonb_build_object('item_id', $4::uuid, 'qty', '30')), null, false, public.app_today(), null, null, null, null, gen_random_uuid())",
        [REF(88), REF(89), raw, corn]);
      await q("select public.create_recipe($1, $2, 'علف بالموادّ', $3, null, jsonb_build_array(jsonb_build_object('item_id', $4::uuid)), '[]'::jsonb, true)", [REF(98), REF(99), feed, corn]);
      await q("select public.produce_batch(gen_random_uuid(), $1, $2, $3, jsonb_build_array(jsonb_build_object('item_id', $4::uuid, 'qty', '20')), null, false, public.app_today(), null, null, null, null, gen_random_uuid())",
        [REF(98), REF(99), raw, corn]);
    }, { commit: true });
  } catch (error) {
    problems.push(`produce_batch بعد الإعادة رفض: ${error.message}`);
  }
  const lots = await value(db.admin, `select count(*)::int from public.stock_lots l join public.warehouses w on w.id = l.warehouse_id join public.divisions d on d.id = w.division_id
    where l.source_kind = 'production' and w.kind = 'feed' and d.kind = 'feed_mill'`);
  if (lots !== 4) problems.push(`دفعات الإنتاج في «رصيد العلف» بعد الإعادة ${lots} والمتوقّع 4`);
  const bad = await db.asService(async (q) => (await q('select check_name, violations::text as v from public.verify_mill() union all select check_name, violations::text from public.verify_stock()')).rows
    .filter((r) => r.v !== '0').map((r) => `${r.check_name} = ${r.v}`));
  if (bad.length) problems.push(`الثوابت بعد الإنتاج: ${bad.join('، ')}`);
  return problems;
};

const FEED_RENAME = /\nupdate public\.warehouses w set name = 'رصيد العلف'\n[\s\S]*?;\n/u;

/**
 * 0028: حالة التراجع الكاملة على بيانات قاعات يمرّ عليها التراجع (المدير): فوج «قاعة البذرة» (1,000 طير قبل ثلاثة أيّام)، وصرف 5 كغم «علف البذرة» له قبل
 * يومين، وجولة أمس بنافق 10؛ بلا تذكرة ولا فاتورة ولا عدد ولا إغلاق، فالتراجع يكمل. وبين التراجع والإعادة جولة اليوم بجسم 0012 المسترجَع (نافق 5)؛
 * وبعد الإعادة تذكرة بمئة طير تُكمل وتُفوتر بالدين لـ«أبو علي» على تلك البيانات، ثمّ إغلاق الدورة اليوم بفرق العدّ وإرجاع كيلوغرامين إلى مخزن الحقل.
 */
const birds28Ready = async (db) => {
  await flockReady(db);
  await db.asUser(U.manager, async (q) => {
    const flock = await value(q, SEED_FLOCK);
    const feed = await value(q, "select id from public.items where name = 'علف البذرة'");
    await q('select public.record_flock_issue($1, $2, $3, $4, $5, 5, public.app_today() - 2, null)', [H29(20), H29(21), H29(22), flock, feed]);
    await q('select public.save_flock_day($1, public.app_today() - 1, 10, 0, 100, null, null, null, null, null, null, null, null, $2, false)', [flock, H29(23)]);
  }, { commit: true });
};

const birds28On0027 = async (db) => {
  await db.asUser(U.manager, async (q) => {
    const flock = await value(q, SEED_FLOCK);
    await q('select public.save_flock_day($1, public.app_today(), 5, 0, 120, null, null, null, null, null, null, null, null, $2, false)', [flock, H29(24)]);
  }, { commit: true });
};

const birds28Redone = async (db) => {
  const problems = [];
  try {
    await db.asUser(U.manager, async (q) => {
      const flock = await value(q, SEED_FLOCK);
      const hall = await value(q, "select id from public.halls where name = 'قاعة البذرة'");
      const site = await value(q, "select id from public.sites where name = 'حقل الأمل'");
      const feed = await value(q, "select id from public.items where name = 'علف البذرة'");
      const store = await value(q, "select id from public.warehouses where name = 'مخزن حقل الأمل'");
      const party = await value(q, "select id from public.parties where name = 'أبو علي'");
      const today = await value(q, 'select public.app_today()::text');
      const data = { site_id: site, on_date: today, method: 'scale', empty_kg: '7000', empty_with_crates: false, crate_kg: '6',
        stops: [{ id: H29(26), hall_id: hall, birds: 100, crates: 10, gross_kg: '7300', weighings: [] }] };
      await q('select public.save_weigh_ticket($1, null, $2::jsonb)', [H29(25), JSON.stringify(data)]);
      await q('select public.finish_weigh_ticket($1, $2, 1)', [H29(27), H29(25)]);
      await q('select public.record_bird_sale($1, $2, $3, 2, $4, 2750, 0, 0, null, null)', [H29(28), H29(29), H29(25), party]);
      await q("select public.close_flock($1, $2, $3, public.app_today(), 885, 100, $4::jsonb, 'بيعت خارج النظام', $5::jsonb, null, public.flock_close_form($3) ->> 'plan')",
        [H29(30), H29(31), flock, JSON.stringify([{ item_id: feed, qty: '5' }]), JSON.stringify([{ item_id: feed, qty: '2', action: 'return', warehouse_id: store }])]);
    }, { commit: true });
  } catch (error) {
    problems.push(`التذكرة والفاتورة والإغلاق بعد الإعادة رُفضت: ${error.message}`);
  }
  const closed = (await db.admin(`select f.status, (select sum(c.birds)::int from public.flock_counts c where c.flock_id = f.id) as counts,
      (select count(*)::int from public.flock_returns r where r.flock_id = f.id and r.status = 'posted') as returns
    from public.flocks f where f.id = (${SEED_FLOCK})`)).rows[0];
  if (JSON.stringify(closed) !== JSON.stringify({ status: 'closed', counts: -985, returns: 1 })) {
    problems.push(`الفوج بعد الإغلاق ${JSON.stringify(closed)} والمتوقّع مغلق بعدد −985 (مباع 100 وفرق عدّ −885) وإرجاع واحد`);
  }
  return problems;
};

/**
 * 0031: بعد الإعادة على فوج البذرة (صرف وجولة، birds28Ready): المدير يكتب ملاحظة اليوم، وhalls_history يرى الفوج (1,000 طير منذ البداية) والملاحظة،
 * وverify_halls_history صفر.
 */
const hallsHistoryRedone = async (db) => {
  const problems = [];
  try {
    const answer = await db.asUser(U.manager, (q) => value(q, "select public.set_halls_note(public.app_today(), 'بعد الإعادة', null)"), { commit: true });
    if (answer?.note?.text !== 'بعد الإعادة') problems.push(`set_halls_note بعد الإعادة: ${JSON.stringify(answer)}`);
    const history = await db.asUser(U.manager, (q) => value(q, 'select public.halls_history(null)'));
    const broiler = history.kinds.find((k) => k.kind === 'broiler');
    if (broiler?.total?.placed !== 1000 || history.notes.map((n) => n.text).join() !== 'بعد الإعادة') {
      problems.push(`halls_history بعد الإعادة: ${JSON.stringify({ placed: broiler?.total?.placed, notes: history.notes })}`);
    }
  } catch (error) {
    problems.push(`ملاحظة اليوم أو التقرير بعد الإعادة رُفض: ${error.message}`);
  }
  const bad = await db.asService(async (q) => (await q('select check_name, violations::text as v from public.verify_halls_history()')).rows
    .filter((r) => r.v !== '0').map((r) => `${r.check_name} = ${r.v}`));
  if (bad.length) problems.push(`الثوابت بعد الملاحظة: ${bad.join('، ')}`);
  return problems;
};

/**
 * 0032: حالة التراجع الكاملة على فوج البذرة: صرف 5 كغم «علف البذرة» قبل يومين، وجولة من الطابور بعملية save_flock_day بيوم أقدم من سبعة أيّام (تُركن بلا
 * زيارة، فيرجع القيد الفريد القديم وهي في الجدول)؛ بلا زيارة بعد الهجرة، فالتراجع يكمل.
 */
const visitsReady = async (db) => {
  await flockReady(db);
  await db.asUser(U.manager, async (q) => {
    const flock = await value(q, SEED_FLOCK);
    const feed = await value(q, "select id from public.items where name = 'علف البذرة'");
    await q('select public.record_flock_issue($1, $2, $3, $4, $5, 5, public.app_today() - 2, null)', [H32(20), H32(21), H32(22), flock, feed]);
    const parked = await value(q, 'select public.save_flock_day($1, public.app_today() - 9, 1, 0, null, null, null, null, null, null, null, null, null, $2, true)', [flock, H32(23)]);
    if (parked?.status !== 'parked') throw new Error(`جولة البذرة القديمة لم تُركن: ${JSON.stringify(parked)}`);
  }, { commit: true });
};

/** 0032: بين التراجع والإعادة (جسم 0029): جولة أمس، وجولة اليوم بملاحظة ثمّ تعديلها بالمستبعد (النسخة 2). */
const visitsOn0031 = async (db) => {
  await db.asUser(U.manager, async (q) => {
    const flock = await value(q, SEED_FLOCK);
    await q('select public.save_flock_day($1, public.app_today() - 1, 10, 0, 100, null, null, null, null, null, null, null, null, $2, false)', [flock, H32(24)]);
    await q("select public.save_flock_day($1, public.app_today(), 5, 0, 120, null, null, null, null, null, null, 'جولة الصباح', null, $2, false)", [flock, H32(25)]);
    await q('select public.save_flock_day($1, public.app_today(), null, 2, null, null, null, null, null, null, null, null, 1, $2, false)', [flock, H32(26)]);
  }, { commit: true });
};

/**
 * 0032: بعد الإعادة: صفّا أمس واليوم (بجسم 0029) صار كلّ واحد زيارة legacy واحدة بقيمه ونسخته وكاتبه، وround_visits يرى زيارة اليوم، وزيارة جديدة اليوم
 * (نافق 1 وعلف 30) تنضاف إلى المجموع (6 نافق، و2 مستبعد، و150 كغم، والنسخة 3)، والثابت صفر.
 */
const visitsRedone = async (db) => {
  const problems = [];
  const legacy = (await db.admin(`select count(*)::int as n, count(*) filter (where v.source = 'legacy' and v.voided_at is null and v.version = d.version
      and (v.dead, v.culled, v.feed_kg, v.note, v.recorded_at) is not distinct from (d.dead, d.culled, d.feed_kg, d.note, d.updated_at))::int as same
    from public.flock_daily d join public.flock_visits v on v.org_id = d.org_id and v.flock_id = d.flock_id and v.on_date = d.on_date
    where d.flock_id = (${SEED_FLOCK})`)).rows[0];
  if (legacy.n !== 2 || legacy.same !== 2) problems.push(`زيارات legacy بعد الإعادة ${JSON.stringify(legacy)} والمتوقّع زيارتان بقيم صفّيهما`);
  try {
    const seen = await db.asUser(U.manager, async (q) => value(q, "select public.round_visits(null, 'broiler', null)"));
    const visits = seen.flocks.flatMap((f) => f.visits).map((v) => [v.source, v.dead, v.culled, v.feed_kg, v.note, v.version, v.by]);
    if (JSON.stringify(visits) !== JSON.stringify([['legacy', 5, 2, '120.000', 'جولة الصباح', 2, 'manager']])) problems.push(`round_visits بعد الإعادة: ${JSON.stringify(visits)}`);
    const saved = await db.asUser(U.manager, async (q) => {
      const flock = await value(q, SEED_FLOCK);
      return value(q, 'select public.save_flock_visit($1, $2, public.app_today(), now(), 1, null, 30, null, null, null, null, null, false, $3, false)', [H32(27), flock, H32(28)]);
    }, { commit: true });
    const day = [saved?.status, saved?.day?.dead, saved?.day?.culled, saved?.day?.feed_kg, saved?.day?.version, saved?.day?.note];
    if (JSON.stringify(day) !== JSON.stringify(['saved', 6, 2, '150', 3, 'جولة الصباح'])) problems.push(`زيارة بعد الإعادة: ${JSON.stringify(day)}`);
  } catch (error) {
    problems.push(`الزيارات بعد الإعادة رُفضت: ${error.message}`);
  }
  const bad = await db.asService(async (q) => (await q('select check_name, violations::text as v from public.verify_round_visits()')).rows
    .filter((r) => r.v !== '0').map((r) => `${r.check_name} = ${r.v}`));
  if (bad.length) problems.push(`الثوابت بعد الزيارة: ${bad.join('، ')}`);
  return problems;
};

/**
 * 0033: حالة التراجع الكاملة: فاتورتا record_sale_v2 بسطر وبوحدة الأساس بالدين كلّها، وبيع قديم نقداً بـrecord_sale (بساق مرآة بلا صفّ تدقيق).
 * بلا ما لا يحمله النموذج القديم، فالتراجع يكمل. (فاتورة جديدة مدفوعة من صندوق يوقفها صفّ تدقيق ساقها، مراجعة 0033 V3: بذرة «ساق مدقَّقة».)
 */
const salesFullReady = async (db) => {
  const s = await salesV2Ready(db);
  await saleV2(db, s, { ref: H33(10), sale: H33(11), lines: [{ qty: '10', price: '600' }] });
  await saleV2(db, s, { ref: H33(12), sale: H33(13), seq: 1, lines: [{ qty: '5', price: '700' }] });
  await db.asUser(U.manager, (q) => q("select public.record_sale($1, $2, $3, $4, $5, 2, 650, public.app_today(), 'cash', $6, null)", [H33(14), H33(15), H33(16), s.customer, s.corn, s.box]), { commit: true });
};

/** 0033: بين التراجع والإعادة (جسم 0021): بيع نقديّ ثانٍ 3 كغم بـ600. */
const salesOn0032 = async (db) => {
  await db.asUser(U.manager, async (q) => {
    const corn = await value(q, "select id from public.items where name = 'ذرة صفراء'");
    const customer = await value(q, "select id from public.parties where name = 'أبو علي'");
    const box = await value(q, "select id from public.cash_accounts where name = 'الصندوق'");
    await q("select public.record_sale($1, $2, $3, $4, $5, 3, 600, public.app_today(), 'cash', $6, null)", [H33(17), H33(18), H33(19), customer, corn, box]);
  }, { commit: true });
};

/**
 * 0033: بعد الإعادة: كلّ بيع نقديّ (القديمان) ساق واحدة بمعرّف مشتقّ مرآة رأسه، والصافي والمدفوع كما كانا، وبلا صفّ تدقيق لساق المرآة (الملء وrecord_sale،
 * مراجعة 0033 V3)؛ وفاتورة بسطرين وخصم وسيقان، وأخرى لزبون نقديّ، تُكتبان وتُقرآن؛ والثوابت صفر.
 */
const salesRedone = async (db) => {
  const problems = [];
  const legs = (await db.admin(`select s.id::text as sale, s.total::text as total, s.paid::text as paid, g.id = md5(s.id::text || ':1')::uuid as derived,
      g.cash_account_id = s.cash_account_id and g.payment_entry_id = s.payment_entry_id and g.cash_move_id = s.cash_move_id as mirror
    from public.sales_invoices s left join public.sales_payments g on g.sale_id = s.id where s.payment = 'cash' order by s.doc_no`)).rows;
  const expected = [[H33(15), '1300', '1300'], [H33(18), '1800', '1800']].sort((a, b) => a[0].localeCompare(b[0]));
  const seen = legs.map((r) => [r.sale, r.total, r.paid]).sort((a, b) => a[0].localeCompare(b[0]));
  if (JSON.stringify(seen) !== JSON.stringify(expected) || legs.some((r) => !r.derived || !r.mirror)) problems.push(`سيقان البيع النقديّ بعد الإعادة: ${JSON.stringify(legs)}`);
  const mirrorAudit = (await db.admin("select count(*)::int as n from public.audit_log where table_name = 'sales_payments'")).rows[0].n;
  if (mirrorAudit !== 0) problems.push(`ساق المرآة بعد الإعادة بصفّ تدقيق (${mirrorAudit})، فيظهر بعد تراجع ثانٍ خارج النطاق`);
  try {
    const s = await db.asUser(U.manager, async (q) => ({
      corn: await value(q, "select id from public.items where name = 'ذرة صفراء'"),
      customer: await value(q, "select id from public.parties where name = 'أبو علي'"),
      box: await value(q, "select id from public.cash_accounts where name = 'الصندوق'"),
      bank: await value(q, "select id from public.cash_accounts where name = 'المصرف'"),
      raw: await value(q, "select id from public.warehouses where kind = 'raw'"),
    }));
    const multi = await saleV2(db, s, { ref: H33(20), sale: H33(21), seq: 2, lines: [{ qty: '4', price: '600', discount: '100' }, { qty: '2', price: '650' }], discount: 50,
      payments: [{ box: s.box, amount: '1000' }, { box: s.bank, amount: '500' }], note: 'بعد الإعادة' });
    const walk = await saleV2(db, s, { ref: H33(22), sale: H33(23), seq: 3, party: null, lines: [{ qty: '1', price: '600' }], payments: [{ box: s.box, amount: '600' }] });
    const detail = await db.asUser(U.manager, async (q) => value(q, 'select public.sale_detail($1)', [H33(21)]));
    const got = [multi?.total, multi?.paid, multi?.debt, walk?.walk_in, detail?.lines?.length, detail?.payments?.length, detail?.note];
    if (JSON.stringify(got) !== JSON.stringify(['3550', '1500', '2050', true, 2, 2, 'بعد الإعادة'])) problems.push(`الفاتورة بعد الإعادة: ${JSON.stringify(got)}`);
  } catch (error) {
    problems.push(`الفاتورة بعد الإعادة رُفضت: ${error.message}`);
  }
  const bad = await db.asService(async (q) => (await q('select check_name, violations::text as v from public.verify_sales()')).rows
    .filter((r) => r.v !== '0').map((r) => `${r.check_name} = ${r.v}`));
  if (bad.length) problems.push(`الثوابت بعد الفاتورة: ${bad.join('، ')}`);
  return problems;
};

/**
 * 0035: حالة التراجع الكاملة على فوج البذرة: 10 كغم «علف الورقة» أُرسلت اليوم ليومها (لا يوم قاعة قبل خروجه)، فالتراجع يكمل؛ وبين التراجع والإعادة صرف 5 كغم
 * منه اليوم بجسم 0019؛ وبعد الإعادة غاز أمس (2) و5 كغم أُرسلت اليوم لقبل يومين، والورقة تعدّها كلّها على أيّامها (20 كغم، منها 15 اليوم)، والثابت صفر.
 */
const sheetFullReady = async (db) => {
  await sheetReady(db);
  await db.asUser(U.manager, async (q) => {
    const flock = await value(q, SEED_FLOCK);
    const feed = await value(q, "select id from public.items where name = 'علف الورقة'");
    await q('select public.send_flock_feed($1, $2, $3, $4, $5, 10, public.app_today())', [H35(10), H35(11), H35(12), flock, feed]);
  }, { commit: true });
};

const sheetOn0034 = async (db) => {
  await db.asUser(U.manager, async (q) => {
    const flock = await value(q, SEED_FLOCK);
    const feed = await value(q, "select id from public.items where name = 'علف الورقة'");
    await q('select public.record_flock_issue($1, $2, $3, $4, $5, 5, public.app_today(), null)', [H35(13), H35(14), H35(15), flock, feed]);
  }, { commit: true });
};

const sheetRedone = async (db) => {
  const problems = [];
  try {
    const sheet = await db.asUser(U.manager, async (q) => {
      const flock = await value(q, SEED_FLOCK);
      const feed = await value(q, "select id from public.items where name = 'علف الورقة'");
      await q('select public.set_flock_gas($1, public.app_today() - 1, 2, null, $2, false)', [flock, H35(16)]);
      await q('select public.send_flock_feed($1, $2, $3, $4, $5, 5, public.app_today() - 2)', [H35(17), H35(18), H35(19), flock, feed]);
      return value(q, 'select public.hall_sheet($1)', [flock]);
    }, { commit: true });
    const today = sheet.today;
    const byDay = Object.fromEntries(sheet.days.filter((d) => d.feed_kg !== null || d.gas !== null).map((d) => [d.on, [d.feed_kg, d.gas]]));
    const want = { [sheet.days[1].on]: ['5.000', null], [sheet.days[2].on]: [null, 2], [today]: ['15.000', null] };
    if (JSON.stringify([byDay, sheet.totals.feed_kg, sheet.totals.gas]) !== JSON.stringify([want, '20.000', 2])) {
      problems.push(`الورقة بعد الإعادة: ${JSON.stringify([byDay, sheet.totals.feed_kg, sheet.totals.gas])}`);
    }
  } catch (error) {
    problems.push(`الغاز والعلف بعد الإعادة رُفضا: ${error.message}`);
  }
  const bad = await db.asService(async (q) => (await q('select check_name, violations::text as v from public.verify_hall_sheet()')).rows
    .filter((r) => r.v !== '0').map((r) => `${r.check_name} = ${r.v}`));
  if (bad.length) problems.push(`الثوابت بعد الورقة: ${bad.join('، ')}`);
  return problems;
};

/**
 * 0036: حالة التراجع الكاملة على فوج البذرة بلا ما يوقفه: هلاكات أمس 4 بـset_flock_dead (موجبة: زيارة وصفّ يحملهما القديم، والملء يعيد علامتها)، وغاز اليوم
 * 2 + 1 بـadd_flock_gas (مجموع في flock_day_gas)، و10 كغم «علف الورقة» أُرسلت اليوم، فالتراجع يكمل؛ وبين التراجع والإعادة جولة قبل يومين بنافق 3 بجسم 0035
 * (بلا علامة) وغاز اليوم 5 بـset_flock_gas بنسخته؛ وبعد الإعادة الملء يعلّم اليومين، فالجولة بالقيمة نفسها saved وبغيرها dead_recorded، والإضافة تكمل غاز
 * اليوم إلى 6 بالنسخة 4، والملخّص بغاز اليوم وعلفه، والثابت صفر. وضابطا الإعادة (controls): الهجرة بلا ملء الزيارات تُفشل الحالة بالثابت
 * dead_entry_visits (والأيّام بلا علامة)، وبلا اشتقاق الأيّام بالثابت dead_entered_derived.
 */
const ROUND_VISITS_BACKFILL = 'update public.flock_visits x set dead_entry = true where x.voided_at is null and x.dead + x.culled > 0 and not x.dead_entry;\n';
const ROUND_DAYS_BACKFILL = 'update public.flock_daily x set dead_entered = exists (select 1 from public.flock_visits v\n'
  + '    where v.org_id = x.org_id and v.flock_id = x.flock_id and v.on_date = x.on_date and v.voided_at is null and v.dead_entry)\n'
  + 'where x.dead_entered is distinct from exists (select 1 from public.flock_visits v\n'
  + '    where v.org_id = x.org_id and v.flock_id = x.flock_id and v.on_date = x.on_date and v.voided_at is null and v.dead_entry);\n';

const roundFullReady = async (db) => {
  await sheetReady(db);
  await db.asUser(U.manager, async (q) => {
    const flock = await value(q, SEED_FLOCK);
    const feed = await value(q, "select id from public.items where name = 'علف الورقة'");
    await q('select public.set_flock_dead($1, public.app_today() - 1, 4, $2, false)', [flock, H36(10)]);
    await q('select public.add_flock_gas($1, public.app_today(), 2, $2, false)', [flock, H36(11)]);
    await q('select public.add_flock_gas($1, public.app_today(), 1, $2, false)', [flock, H36(12)]);
    await q('select public.send_flock_feed($1, $2, $3, $4, $5, 10, public.app_today())', [H36(13), H36(14), H36(15), flock, feed]);
  }, { commit: true });
};

const roundOn0035 = async (db) => {
  await db.asUser(U.manager, async (q) => {
    const flock = await value(q, SEED_FLOCK);
    await q('select public.save_flock_day($1, public.app_today() - 2, 3, null, null, null, null, null, null, null, null, null, null, $2, false)', [flock, H36(16)]);
    await q('select public.set_flock_gas($1, public.app_today(), 5, 2, $2, false)', [flock, H36(17)]);
  }, { commit: true });
};

const roundRedone = async (db) => {
  const problems = [];
  try {
    const got = await db.asUser(U.manager, async (q) => {
      const flock = await value(q, SEED_FLOCK);
      const flags = (await q('select on_date - public.app_today() as d, dead, dead_entered from public.flock_daily where flock_id = $1 order by on_date', [flock])).rows;
      const same = await value(q, "select public.set_flock_dead($1, public.app_today() - 2, 3, $2, false) ->> 'status'", [flock, H36(18)]);
      const other = await value(q, "select public.set_flock_dead($1, public.app_today() - 1, 9, $2, false) ->> 'status'", [flock, H36(19)]);
      const gas = await value(q, "select public.add_flock_gas($1, public.app_today(), 1, $2, false) -> 'gas'", [flock, H36(20)]);
      const summary = await value(q, "select public.flock_detail($1) -> 'flock'", [flock]);
      return { flags, same, other, gas: [gas?.cylinders, gas?.version], summary: [summary.gas_today, summary.gas_today_version, summary.feed_today_kg, summary.last_feed_item_id !== null] };
    }, { commit: true });
    const want = { flags: [{ d: -2, dead: 3, dead_entered: true }, { d: -1, dead: 4, dead_entered: true }], same: 'saved', other: 'dead_recorded', gas: [6, 4], summary: [6, 4, '10.000', true] };
    if (JSON.stringify(got) !== JSON.stringify(want)) problems.push(`الجولة بعد الإعادة: ${JSON.stringify(got)}`);
  } catch (error) {
    problems.push(`الهلاكات والغاز بعد الإعادة رُفضا: ${error.message}`);
  }
  const bad = await db.asService(async (q) => (await q('select check_name, violations::text as v from public.verify_round_once()')).rows
    .filter((r) => r.v !== '0').map((r) => `${r.check_name} = ${r.v}`));
  if (bad.length) problems.push(`الثوابت بعد الجولة: ${bad.join('، ')}`);
  return problems;
};

/**
 * 0037: حالة التراجع الكاملة على فوج البذرة بلا كاز (أيّ صفّ كاز يوقفه): غاز أمس (2) و10 كغم «علف الورقة» أُرسلت اليوم، فالتراجع يكمل ويرجّع الأجسام الأربعة
 * كما في 0035؛ وبين التراجع والإعادة غاز اليوم (1) بجسم 0035؛ وبعد الإعادة كاز أمس 150 لتراً، واليوم 40 ثمّ يُمسح، والورقة تعدّها على أيّامها بجانب الغاز
 * (المجموع 150 والخلاصة مثله، واليوم لترات فارغة بالنسخة 2)، والثابت صفر.
 */
const keroseneFullReady = async (db) => {
  await sheetReady(db);
  await db.asUser(U.manager, async (q) => {
    const flock = await value(q, SEED_FLOCK);
    const feed = await value(q, "select id from public.items where name = 'علف الورقة'");
    await q('select public.set_flock_gas($1, public.app_today() - 1, 2, null, $2, false)', [flock, H37(10)]);
    await q('select public.send_flock_feed($1, $2, $3, $4, $5, 10, public.app_today())', [H37(11), H37(12), H37(13), flock, feed]);
  }, { commit: true });
};

const keroseneOn0036 = async (db) => {
  await db.asUser(U.manager, async (q) => {
    const flock = await value(q, SEED_FLOCK);
    await q('select public.set_flock_gas($1, public.app_today(), 1, null, $2, false)', [flock, H37(14)]);
  }, { commit: true });
};

const keroseneRedone = async (db) => {
  const problems = [];
  try {
    const sheet = await db.asUser(U.manager, async (q) => {
      const flock = await value(q, SEED_FLOCK);
      await q('select public.set_flock_kerosene($1, public.app_today() - 1, 150, null, $2, false)', [flock, H37(15)]);
      await q('select public.set_flock_kerosene($1, public.app_today(), 40, null, $2, false)', [flock, H37(16)]);
      await q('select public.set_flock_kerosene($1, public.app_today(), null, 1, $2, false)', [flock, H37(17)]);
      return value(q, 'select public.hall_sheet($1)', [flock]);
    }, { commit: true });
    const byDay = Object.fromEntries(sheet.days.filter((d) => d.gas !== null || d.kerosene_version !== null).map((d) => [d.on, [d.gas, d.kerosene, d.kerosene_version]]));
    const want = { [sheet.days[2].on]: [2, 150, 1], [sheet.today]: [1, null, 2] };
    const got = [byDay, sheet.totals.kerosene, sheet.summary.kerosene, sheet.totals.gas, sheet.totals.feed_kg];
    if (JSON.stringify(got) !== JSON.stringify([want, 150, 150, 3, '10.000'])) problems.push(`الورقة بعد الإعادة: ${JSON.stringify(got)}`);
  } catch (error) {
    problems.push(`الكاز بعد الإعادة رُفض: ${error.message}`);
  }
  const bad = await db.asService(async (q) => (await q('select check_name, violations::text as v from public.verify_kerosene()')).rows
    .filter((r) => r.v !== '0').map((r) => `${r.check_name} = ${r.v}`));
  if (bad.length) problems.push(`الثوابت بعد الكاز: ${bad.join('، ')}`);
  return problems;
};

/**
 * 0038: حالة التراجع الكاملة بلا ما يوقفه: هلاكات أمس 3 بـset_flock_dead وملاحظة اليوم بـsave_flock_day لفوج البذرة (غير مقسوم: بلا أقسام)، وقاعة قُسمت
 * قسمين ثمّ أُعيدت إلى قسم واحد (لا يبقى منها إلّا نسختها)، فالتراجع يكمل ويرجّع الأجسام الإحدى عشرة؛ وبين التراجع والإعادة هلاكات اليوم 2 بجسم 0036
 * (set_flock_dead بخمسة معاملات) وتسكين بجسم 0029؛ وبعد الإعادة قاعة مقسومة قسمين تُسكَّن بالتساوي (101 = 51 + 50) وتُكتب هلاكاتها بأقسامها، والورقة
 * بأقسامها، وورقة فوج البذرة بلا أقسام وهلاكاتها كلّها، والثابت صفر.
 */
const sectionsFullReady = async (db) => {
  await flockReady(db);
  await db.asUser(U.manager, async (q) => {
    const flock = await value(q, SEED_FLOCK);
    const site = await value(q, "select id from public.sites where name = 'حقل الأمل'");
    await q('select public.set_flock_dead($1, public.app_today() - 1, 3, $2, false)', [flock, H38(10)]);
    await q("select public.save_flock_day($1, public.app_today(), null, null, null, null, null, null, null, null, null, 'جولة الصباح', null, $2, false)", [flock, H38(11)]);
    const hall = await value(q, "insert into public.halls (site_id, name, sections) values ($1, 'قاعة الأقسام', 2) returning id", [site]);
    await q('select public.set_hall_sections($1, 1, 1, $2)', [hall, H38(12)]);
  }, { commit: true });
};

const sectionsOn0037 = async (db) => {
  await db.asUser(U.manager, async (q) => {
    const flock = await value(q, SEED_FLOCK);
    const site = await value(q, "select id from public.sites where name = 'حقل الأمل'");
    await q('select public.set_flock_dead($1, public.app_today(), 2, $2, false)', [flock, H38(13)]);
    const hall = await value(q, "insert into public.halls (site_id, name) values ($1, 'قاعة قديمة') returning id", [site]);
    await q('select public.open_flock($1, public.app_today() - 1, 50, 0, null, $2)', [hall, H38(14)]);
  }, { commit: true });
};

const sectionsRedone = async (db) => {
  const problems = [];
  try {
    const got = await db.asUser(U.manager, async (q) => {
      const site = await value(q, "select id from public.sites where name = 'حقل الأمل'");
      const hall = await value(q, "insert into public.halls (site_id, name, sections) values ($1, 'قاعة مقسومة', 2) returning id", [site]);
      const flock = await value(q, "select public.open_flock($1, public.app_today() - 2, 101, 0, null, $2) ->> 'flock_id'", [hall, H38(15)]);
      await q('select public.set_flock_dead($1, public.app_today() - 1, 3, $2, false, $3)', [flock, H38(16), [2, 1]]);
      const sheet = await value(q, 'select public.hall_sheet($1)', [flock]);
      const seed = await value(q, 'select public.hall_sheet($1)', [await value(q, SEED_FLOCK)]);
      return {
        counts: await value(q, 'select section_counts from public.flocks where id = $1', [flock]),
        parts: sheet.totals.dead_parts,
        sections: sheet.sections.map((x) => [x.placed, x.dead, x.remaining]),
        seed: [seed.totals.dead, seed.sections, seed.totals.dead_parts],
      };
    }, { commit: true });
    const want = { counts: [51, 50], parts: [2, 1], sections: [[51, 2, 49], [50, 1, 49]], seed: [5, null, null] };
    if (JSON.stringify(got) !== JSON.stringify(want)) problems.push(`الأقسام بعد الإعادة: ${JSON.stringify(got)}`);
  } catch (error) {
    problems.push(`الأقسام بعد الإعادة رُفضت: ${error.message}`);
  }
  const bad = await db.asService(async (q) => (await q('select check_name, violations::text as v from public.verify_hall_sections()')).rows
    .filter((r) => r.v !== '0').map((r) => `${r.check_name} = ${r.v}`));
  if (bad.length) problems.push(`الثوابت بعد الأقسام: ${bad.join('، ')}`);
  return problems;
};

export const ROLLBACK_EXTRAS = {
  46: {
    seed: returnsFullReady,
    afterRollback: returnsOn0044,
    afterRedo: returnsRedone,
  },
  44: {
    seed: accountsFullReady,
    afterRollback: accountsOn0042,
    afterRedo: accountsRedone,
  },
  42: {
    seed: eggsFullReady,
    afterRollback: eggsOn0041,
    afterRedo: eggsRedone,
  },
  41: {
    seed: hall41Seed(false),
    afterRedo: hall41Redone,
  },
  39: {
    seed: deleteHallReady,
    afterRollback: deleteHallOn0038,
    afterRedo: deleteHallRedone,
  },
  38: {
    seed: sectionsFullReady,
    afterRollback: sectionsOn0037,
    afterRedo: sectionsRedone,
  },
  37: {
    seed: keroseneFullReady,
    afterRollback: keroseneOn0036,
    afterRedo: keroseneRedone,
  },
  36: {
    seed: roundFullReady,
    afterRollback: roundOn0035,
    afterRedo: roundRedone,
    controls: [
      {
        name: 'بلا ملء الزيارات',
        expect: 'dead_entry_visits',
        mutate: (sql) => sql.split(ROUND_VISITS_BACKFILL).join(''),
      },
      {
        name: 'بلا اشتقاق الأيّام',
        expect: 'dead_entered_derived',
        mutate: (sql) => sql.split(ROUND_DAYS_BACKFILL).join(''),
      },
    ],
  },
  35: {
    seed: sheetFullReady,
    afterRollback: sheetOn0034,
    afterRedo: sheetRedone,
  },
  33: {
    seed: salesFullReady,
    afterRollback: salesOn0032,
    afterRedo: salesRedone,
  },
  32: {
    seed: visitsReady,
    afterRollback: visitsOn0031,
    afterRedo: visitsRedone,
  },
  31: {
    seed: birds28Ready,
    afterRedo: hallsHistoryRedone,
  },
  29: {
    seed: birds28Ready,
    afterRollback: birds28On0027,
    afterRedo: birds28Redone,
  },
  25: {
    seed: mill25Ready,
    afterRollback: mill25On0024,
    afterRedo: mill25Redone,
    controls: [
      {
        name: 'بلا تسمية «رصيد العلف» في الهجرة',
        expect: 'اسم مخزن العلف بعد الإعادة',
        mutate: (sql) => sql.replace(FEED_RENAME, '\n'),
      },
    ],
  },
  20: {
    seed: storeOpsReady,
    afterRollback: storeOpsOn0019,
    afterRedo: storeOpsRedone,
  },
  19: {
    seed: flockReady,
    afterRedo: flockIssueRedone,
  },
  18: {
    seed: goLiveRollbackSeed,
    afterRollback: goLiveOn0017,
    afterRedo: goLiveRedone,
  },
  17: {
    seed: receiptPostedSeed,
    afterRollback: receiptOn0016,
    afterRedo: purchaseRedone,
  },
  16: {
    seed: millRollbackSeed,
    afterRollback: millOn0015,
    afterRedo: millRedone,
    controls: [
      {
        name: 'جملتا الملء قبل استبدال حارس السطر',
        expect: 'not_draft',
        mutate: (sql) => {
          const block = BACKFILL.exec(sql)?.[0];
          if (!block || sql.split(UNIT_COLUMN_END).length !== 2) return sql;
          return sql.split(block).join('\n').split(UNIT_COLUMN_END).join(UNIT_COLUMN_END + block.slice(1));
        },
      },
      {
        name: 'ملء الوحدة من وحدة المادّة الآن',
        expect: 'recipe_frozen_bad_lines',
        mutate: (sql) => sql.split(DERIVED_UNIT).join('set base_unit = (select i.base_unit from public.items i where i.org_id = l.org_id and i.id = l.item_id)'),
      },
      {
        name: 'بلا ملء الوحدة',
        expect: 'recipe_frozen_bad_lines',
        mutate: (sql) => {
          const statement = UNIT_BACKFILL.exec(sql)?.[0];
          return statement ? sql.split(statement).join('\n') : sql;
        },
      },
    ],
  },
};
