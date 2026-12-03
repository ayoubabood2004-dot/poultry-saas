# عقد 0041 — ترتيب القاعات بيد المستخدم، وجدول الحقل أرتب، ودفتر المادّة كورقة الإكسل

المصدر: رسالة الزبون الصوتية وصوره الثلاث (2026-11-30) وكلمة المالك، وما قُرّر بلا سؤال في DECISIONS «2026-12-03». الهجرة
`supabase/migrations/0041_hall_order_ledger.sql` ومعها `rollback_0041.sql`. كلّ دالّة تُعاد كتابتها تُبنى على **آخر** جسم لها في المستودع
(ابحث في كلّ الهجرات بترتيبها؛ درس 2026-11-16)، ولا يُمسّ في جسمها إلّا ما يقوله هذا العقد.

## القاعدة

### أ. ترتيب القاعات لكلّ حقل

- **`public.hall_orders`** على نمط `public.store_orders` (0040) حرفاً بحرف في بنيته: `id`، و`org_id` (افتراضه `public.auth_org()`)، و`site_id uuid not null`
  بمفتاح أجنبيّ إلى `sites (org_id, id)`، و`hall_ids uuid[] not null default '{}'`، و`version int not null default 1`، و`created_at/created_by/updated_at/updated_by`؛
  `unique (org_id, site_id)` و`unique (org_id, id)`؛ قيد `private.uuids_unique(hall_ids) and cardinality(hall_ids) <= 1000`؛ RLS قراءة لأعضاء المنشأة،
  ومحفّز `private.audit_row()`، وبلا منح كتابة (تكتبه الدالّة وحدها).
- **`private.natural_key(p_name text) returns text`** (immutable): مفتاح ترتيب «طبيعيّ» للاسم: يُقصّ، وتُطوى الحروف المتشابهة (ة ← ه، أ إ آ ٱ ← ا، ى ← ي،
  ويُحذف التطويل والتشكيل)، والأرقام الهندية (٠–٩) تصير غربية، وكلّ سلسلة أرقام تُبطَّن بأصفار إلى 12 خانة («قاعه 5» قبل «قاعه 44»)، والحروف A–Z
  وحدها تُصغَّر (لا `lower()`: يتبع لغة القاعدة، درس 2026-10-27). يُرتَّب بها مع `collate "C"`.
- **`private.site_hall_ids(p_site uuid) returns uuid[]`**: قاعات الحقل الفعّالة (`archived_at is null`) بترتيب
  `array_position(o.hall_ids, h.id) nulls last, private.natural_key(h.name) collate "C", h.id` (المرتَّبة أوّلاً بترتيب المستخدم، والباقي بأرقامها).
- **`public.site_hall_order(p_site uuid) returns jsonb`** (`require('read')`): الحقل في المنشأة وإلّا `site_not_found`، وبنطاق القارئ (`in_scope_site`) وإلّا
  `out_of_scope`، وحقل لحم أو بيض وإلّا `site_not_found`. الجواب:
  ```json
  { "site_id": "uuid", "site_name": "حقل لحم", "can_arrange": true,
    "halls": [ { "id": "uuid", "name": "قاعه 1" }, { "id": "uuid", "name": "قاعه 4" } ] }
  ```
  `can_arrange` = `public.can('flock.manage')`.
- **`public.set_hall_order(p_site uuid, p_halls uuid[], p_expected uuid[]) returns jsonb`** كـ`set_store_order` بفحوصه وترتيبها: `require('flock.manage')`، ثمّ
  الحقل (`site_not_found` / `out_of_scope`)، و`halls_required` (قائمة فارغة القيمة null أو لا تشمل كلّ قاعات الحقل الفعّالة)، و`hall_not_found`
  (معرّف null أو قاعة ليست فعّالة في الحقل)، و`duplicate_hall`، ثمّ قفل صفّ الحقل في `hall_orders` (يُنشأ إن غاب) و`order_changed` حين يختلف الترتيب الحاليّ
  (`site_hall_ids`) عن المطلوب وعن الذي رآه الكاتب معاً. الترتيب نفسه مرّة ثانية يُقبل بلا كتابة (فالإعادة بعد نتيجة مجهولة آمنة). الجواب
  `{ "site_id": "uuid", "count": 6, "version": 2 }`. التلميحات بالفصحى كـ0040.
- **القرّاء بترتيب الحقل:** `public.flocks_overview()` (آخر جسم: 0038) و`public.halls_day(p_on)` (آخر جسم: 0039): قاعات كلّ حقل بالترتيب نفسه
  (`array_position(o.hall_ids, h.id) nulls last, private.natural_key(h.name) collate "C", h.id`) بدل `h.name` — ولا شيء آخر يتغيّر فيهما (ولا مفتاح جديد).
- **`public.verify_hall_order()`** (لمفتاح الخادم وحده، كبقيّة الثوابت): `hall_order_foreign` = عدد المعرّفات في قوائم `hall_orders` التي ليست قاعةً في حقل
  القائمة نفسه (القاعة المحذوفة بعد الترتيب تبقى في القائمة ويتجاهلها القرّاء، وهذا ليس خرقاً).

### ب. دفتر المادّة (شهراً بشهر)

- **`public.item_ledger(p_item uuid, p_warehouse uuid, p_month date, p_voided boolean default false) returns jsonb`** (`require('read')`): المادّة في المنشأة وإلّا
  `item_not_found`؛ والمخزن في المنشأة وبنطاق القارئ (`in_scope_wh`) وإلّا `out_of_scope`؛ والشهر `date_trunc('month', coalesce(p_month, app_today()))`،
  وشهر بعد شهر اليوم `future_month`، وتاريخ غير منته (`isfinite`) `bad_month`.
- **الحركات المحسوبة:** `stock_moves` للمادّة في المخزن بكمية غير صفرية (فتصحيح السعر خارجه، وهو بلا كمية). وحين `p_voided = false` تغيب كلّ حركة لها عكس وكلّ
  حركة عكس (الملغى «كأنه لم يكن»، ومجموعهما صفر فلا يتغيّر رصيد بعدهما)؛ وحين `true` تُعرض كلّها.
- **رصيد أوّل الشهر** = مجموع كمّيات الحركات المحسوبة قبل أوّل الشهر. **السطور**: الحركات المحسوبة داخل الشهر مجموعةً بـ(اليوم، نوع المستند، المستند،
  هل هي عكس) بترتيب (اليوم، أصغر `seq`)؛ لكلّ سطر الوارد (مجموع الموجب) والصادر (مجموع السالب موجباً) والرصيد بعده. حدّ 2000 سطر و`more`.
- **الجواب** (الكمّيات نصوص بثلاث مراتب كبقيّة القرّاء؛ والوارد أو الصادر null حين لا شيء فيه):
  ```json
  {
    "item": { "id": "uuid", "name": "ذره", "base_unit": "kg" },
    "warehouse": { "id": "uuid", "name": "مخزن المواد الأوّلية" },
    "month": "2026-11-01", "today": "2026-12-03", "prev": true, "next": true, "voided": false,
    "opening": "0.000", "in_total": "73263.000", "out_total": "66348.000", "closing": "6915.000",
    "rows": [
      { "on": "2026-11-15", "kind": "receipt", "doc_id": "uuid", "doc": "PU-2026-0016", "in": "61298.000", "out": null, "balance": "61298.000",
        "reversal": false, "voided": false, "party": { "id": "uuid", "name": "ادخال البيانات" },
        "recipe": null, "hall": null, "store": null, "other_item": null, "category": null, "reason": null, "note": null },
      { "on": "2026-11-21", "kind": "production", "doc_id": "uuid", "doc": "PR-2026-0020", "in": null, "out": "1550.000", "balance": "…",
        "reversal": false, "voided": false, "party": null,
        "recipe": { "name": "جرش بياض احمر", "batch_kg": "5000.000", "output": false },
        "hall": null, "store": null, "other_item": null, "category": null, "reason": null, "note": null }
    ],
    "more": false
  }
  ```
  - `doc` = `private.stock_doc_label(kind, doc_id)` (رقم المستند).
  - **ما يملأ كلّ نوع** (والباقي null): `receipt` و`supplier_return` و`sale` ← `party` (المورّد أو الزبون: `{id, name}`)؛ `production` ← `recipe`
    (`name` اسم الخلطة من نسخة الدفعة، و`batch_kg` كمية الدفعة `output_qty_kg` أو `planned_kg` لما لم يُرحَّل، و`output` = هذا المخزن مخزن الناتج: الحركة
    إنتاجٌ لا استهلاك)؛ `flock_issue` و`flock_return` ← `hall` (`{id, name, site, kind}` و`kind` نوع قسم الحقل `broiler` أو `layer`)؛ `transfer` ←
    `store` (المخزن الآخر `{id, name}`)؛ `conversion` ← `other_item` (المادّة الأخرى `{id, name}`)؛ `stock_use` ← `category` (اسم فئة المصروف أو null)؛
    `opening` و`count` بلا شيء.
  - `voided` = سطر أصل حركاته معكوسة (يظهر مع `p_voided` وحده)؛ `reversal` = سطر العكس، و`reason` سبب إلغاء المستند إن كان له سبب.
  - `note` = ملاحظة المستند نفسه المكتوبة بيد المستخدم إن كان للمستند عمود ملاحظة (الدفعة والاستلام والبيع والنقل…، بلا اختراع)، وإلّا null.
  - `prev` = توجد حركة محسوبة قبل أوّل الشهر؛ `next` = الشهر قبل شهر اليوم.
- **`private.stock_doc_memo`** (آخر جسم: 0029) في فرع `production` وحده: الاستهلاك «استهلاك في خلطة X لإنتاج 5 طن» (كمية الدفعة: من ألف كيلو فأكثر بالطنّ
  بلا أصفار زائدة، وأقلّ بالكيلو)، والإنتاج كما هو. (دفتر «تفاصيل المادّة» القديم يقرؤه.) والتراجع يعيد جسم 0029 حرفاً.

### ج. الصلاحيات والفحوص

- `site_hall_order` و`item_ledger` و`set_hall_order` للمستخدم المسجّل؛ والمساعدات الخاصّة مسدودة؛ و`verify_hall_order` لمفتاح الخادم.
- **فحوص القاعدة** (`supabase/tests/hall-order-ledger.test.mjs`): الترتيب وأخطاؤه وسباقه بجلستين (`order_changed`)، والقاعة المحذوفة والمضافة بعد الترتيب،
  و`natural_key` (ة/ه، والأرقام الهندية، و5 قبل 44)، وترتيب `flocks_overview` و`halls_day`؛ والدفتر: رصيد أوّل الشهر وآخره = `stock_at`، ومجموع الشهر،
  وسطر واحد لمستند سحب من دفعتين، والملغى يغيب ويظهر، وكلّ نوع بحقوله، والنطاق، و`future_month`. وكلّ ملفّ فحص ببادئات معرّف وهاتف لا يستعملها غيره
  (تُفحص بـgrep على الملفات كلّها). وتسجيل الهجرة في مشغّل التراجع (`ROLLBACK_EXTRAS`/`BLOCKING_SEEDS` إن لزم) وجداول الصلاحيات والتصنيفات.
- **العيّنات الحقيقية** للشاشات من القاعدة المحلّية بعد البذرة: `scripts/tests/fixtures/hall-order-0041.json` (`site_hall_order` و`flocks_overview` بعد
  `set_hall_order`) و`scripts/tests/fixtures/item-ledger-0041.json` (`item_ledger` لشهر فيه شراء وإنتاج (استهلاك وناتج) وبيع وصرف لقاعة ونقل، وبـ`p_voided` بإلغاء).

## الشاشات

### 1. ترتيب القاعات
- في `src/lib/repo/hallAdmin.ts` (تستوردها حزمة القاعات وحدها): `loadSiteHallOrder(siteId)` ← `{ siteId, siteName, canArrange, halls: { id, name }[] }`،
  و`setHallOrder(siteId, ids, expected)` ← `{ count, version }` (رفضٌ بـ`RejectedError` ورمزه كما في `setStoreOrder`).
- **`HallArrangeDialog`** في حزمة القاعات (كسولة من `flockEditLazy.tsx` كـ`DeleteHallDialogLazy`، خارج التثبيت المسبق): على نمط `ArrangeDialog` (المقبض
  بالسحب، والسهمان، و«احفظ الترتيب» بشرط القائمة التي عُرضت، و`order_changed` يعيد القراءة ويبقي ترتيبك، والنتيجة المجهولة تُعاد بالطلب نفسه).
  ولا يُستورد `ArrangeDialog` من حزمة المخزن (حزمة مشتركة جديدة تدخل التثبيت المسبق، درس 2026-11-10): الدوالّ الصافية الصغيرة تُكرَّر أو تُنقل إلى `src/domain`.
- **`FarmPage`**: القاعات بترتيب الخادم كما تصل (يُشال الترتيب في الشاشة)، و«رتّب القاعات» بجانب «أضف قاعة» لمن يدير الحقل وفي الحقل قاعتان فأكثر،
  وبعد الحفظ تُقرأ الصفحة من جديد. **`FlockPage`** (السابقة والتالية) بترتيب الخادم كذلك. الجولة والتقرير اليوميّ يأخذانه من الخادم كما هما.

### 2. جدول الحقل أرتب وأحلى
- رأس كلّ حقل: الاسم وسطر خلاصة بالأرقام (القاعات بفوج، والحيّ، ونافق اليوم، والجولة «سُجّلت n من m»)، و«رتّب القاعات» و«أضف قاعة».
- الأفعال في الصفّ: «اصرف» وحده زرّاً ظاهراً، و«عدّل الفوج» و«عدّل القاعة» و«احذف» في قائمة «المزيد» (⋯) واحدة — فلا تمرير أفقي على شاشة الحاسوب
  المحمول (1366 بكسل) بأعمدة اللحم كلّها؛ وعلى الهاتف عمود القاعة ثابت والجدول يتمرّر كما هو.
- صفّ مجموع أسفل كلّ حقل (الحيّ، ونافق اليوم، والهلاكات، والعلف) إن كان في الحقل قاعتان بفوج فأكثر.
- **القيود:** `FarmRoutes` في التثبيت المسبق (هامشه نحو 18 كيلوبايت تحت سقف 941,382)، وCSS الإقلاع على بعد نحو 600 بايت من سقفه: لا أصناف Tailwind جديدة
  (من الموجود في المستودع فقط، ويفحصها البناء)، والجديد الثقيل كسول.

### 3. دفتر المادّة في ملفّها
- في `src/lib/repo/purchases.ts` (أو وحدة جديدة تستوردها صفحة الملفّ وحدها): `loadItemLedger(itemId, warehouseId, month, voided)` بمحلّل كامل للجواب أعلاه
  (`bigint` بالآلاف للكمّيات كبقيّة المحلّلات، وكلّ حقل ممكن null يُقرأ null).
- **`src/pages/inventory/ItemLedger.tsx`** يحلّ محلّ `MovesSection` في `ItemFilePage` ويأتي **قبل** المشتريات، بعنوان «دفتر {المادّة}»:
  - أزرار المخازن كالآن (`moveStores` ثمّ `stores`)، وشريط الشهر: «الشهر السابق» | «تشرين الثاني 2026» | «الشهر التالي»، والشهر في الرابط (`?month=2026-11`)
    فيرجع إليه زرّ الرجوع، و«أظهر الملغى» مربّع اختيار.
  - `DataTable`: **ت | التاريخ | الوارد (كغم) | الصادر (كغم) | الرصيد (كغم) | الملاحظات**؛ أوّله صفّ «رصيد أوّل الشهر» (الرصيد وحده)، وآخره المجموع
    (الوارد والصادر ورصيد آخر الشهر). الكمّيات بـ`fmtQtyCell` بمراتب العمود والوحدة برأسه.
  - **الملاحظة** جملة بـ`t()` لكلّ نوع، وكلّ جزء فيها رابط: «شراء من «X»» (الاسم إلى `/accounts/parties/:id`)، «بيع إلى «X»»، «مرتجع إلى «X»»،
    «استهلاك في خلطة «جرش بياض احمر» لإنتاج 5 طن» و«إنتاج «X»» (إلى `/mill/batch/:docId`)، «صرف إلى «قاعه 4» (حقل لحم)» و«إرجاع من …» (إلى صفحة القاعة
    `hallPath(kind, hallId)`)، «نقل إلى/من «مخزن …»» (إلى `/inventory/store/:id`)، «تحويل إلى/من «مادّة»»، «صرف: فئة»، «رصيد بداية»، «جرد»؛ وبعدها
    رقم المستند صغيراً رابطاً إلى صفحته (الاستلام `/inventory/receipts/:id`، والبيع `/sales/:id`، والدفعة `/mill/batch/:id`، والنقل والافتتاح والجرد
    والصرف ومرتجع المورّد بصفحاتها في `StockRoutes`)، وملاحظة المستند المكتوبة إن وُجدت. والطنّ للكمية من ألف كيلو فأكثر.
  - الملغى (حين يظهر): السطر أخفت وبجانبه «ملغى»، وسطر العكس «إلغاء {المستند}» بسببه.
- `PurchasesList` يبقى تحت الدفتر بعنوان «المشتريات بأسعارها». و`StockRoutes` خارج التثبيت المسبق، فيُسمح فيه بملفّ CSS كسول إن احتيج.
- **الفحوص:** DOM حقيقيّ (`scripts/tests/dom.mjs`) للنافذة والجدول والدفتر، بعيّنات القاعدة الحقيقية من `fixtures/*-0041.json` عند التكامل.
