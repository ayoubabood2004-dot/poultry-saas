# عقد 0044 — أقسام «الحسابات» كورقة المالك: حساب لكلّ شخص في كلّ قسم

المصدر: طلب المالك 2026-12-08 بصور أوراقه وأجوبته بجولتين بخيارات (DECISIONS «2026-12-08»). الهجرة `supabase/migrations/0044_account_sections.sql`
ومعها `rollback_0044.sql`. **0043 لجلسة أخرى** (`0043_story_counts` على فرع `claude/festive-sagan-*`، لا تمسّ شيئاً هنا)، فهذه الهجرة تُبنى على
`main` (آخرها 0042) وتُطبَّق بعد 0043 أو قبلها بلا فرق. كلّ دالّة تُعاد كتابتها تُبنى على **آخر** جسم لها في المستودع (ابحث في كلّ الهجرات بترتيبها،
لا ملفات `rollback_*`)، ولا يُمسّ في جسمها إلّا ما يقوله هذا العقد. وكلّ مفتاح قائم في جواب قارئ قائم يبقى باسمه ومعناه.

## ما طلبه المالك (بكلامه، مختصراً)

- «الحسابات» تفتح على أقسام مثل ورقته، يتنقّل بينها: **حسابات الأفراخ، بيض التفقيس، بيض المائدة، مواد العلف، الأدوية**، وقسم سادس فارغ.
- في كلّ قسم حساب لكلّ شخص («السيد: …»)، والورقة: **ت | لنا | له | الرصيد | العدد/السعر | التاريخ | الملاحظات**، وفوقها «الحساب الكلي»، والرصيد
  بعد كلّ سطر صحيح رياضياً. و«لنا | له | الرصيد» في كلّ جدول.
- الأفراخ: العدد × سعر الفرخ ← «لنا»، والدفعة ← «له». بيض التفقيس: العدد كراتين والسعر للبيضة، المبلغ = الكراتين × 360 × السعر، وعملة الحساب دينار
  أو دولار تُختار عند فتح حساب الزبون. بيض المائدة: العدد كراتين والسعر للكارتون، بالدينار وحده. مواد العلف: المادّة (حنطة، ذرة، طحين، مخلوط)، والعدد
  كيلو (فلّ) أو أكياس (الكيس 50 كيلو)، والسعر بالدينار، واختيار «له / لنا». الأدوية: مبالغ فقط، والعملة دينار أو دولار تُحدَّد في البداية.
- أجوبته (جولة ١): **الدولار بلا تحويل** (كلّ ما في الحساب بالدولار، لا يُجمع مع الدينار أبداً، وكلّ مجموع بالعملتين منفصلتين، ودفعات الدولار في «صندوق
  دولار»)؛ **بيض المائدة يملأ التسويق** (تختار في السطر القاعة أو القاعات وكراتين كلّ واحدة، فيُضاف إلى تسويق يومها ويقلّ رصيد بيضها، ولا يُكتب
  التسويق باليد بعدها)؛ **«باقي» بيعٌ يُسعَّر لاحقاً** (يُحفظ بالعدد وحده مظلّلاً ولا يدخل الرصيد، وحين يُكتب سعره يُحسب المبلغ ويدخل «لنا»)؛ **المخزن:
  الاحتمالان معاً**، ومع كلّ سطر دولار سعر صرف يومه اختيارياً ويرى المجاميع به.
- أجوبته (جولة ٢): **«يدخل المخزن» خيار في كلّ سطر شراء** (مؤشَّر افتراضياً: شراء حقيقي يدخل المخزن ويظهر في الحساب؛ بلا تأشير: في الحساب وحده)؛
  **سعر الصرف في السطر نفسه** (اختياري؛ السطر بلا سعر يبقى دولاراً خارج مجموع الدينار؛ وشراء بالدولار يدخل المخزن يحتاجه لأنّ كلفة المخزن بالدينار)؛
  **بيض التفقيس يملأ التسويق مثله**؛ **نقل بين حسابين** (عملية واحدة تكتب «له» في حساب و«لنا» في الآخر بالعملة نفسها، وكلّ سطر يسمّي الحساب الآخر).

## الأساس: القسم = دفتر قائم

كلّ منشأة فيها سبعة دفاتر (`ledger_books`، وحدة لكلّ نوع، `divisions` فريدة بـ`(org_id, kind)`). الأقسام الخمسة هي خمسة منها:

| القسم (`section`) | الوحدة `divisions.kind` | `ledger_books.code` | العملات | السطر |
|---|---|---|---|---|
| `chicks` الأفراخ | `hatchery` | `chicks` | IQD | عدد × سعر (بيع، «لنا») |
| `hatching_eggs` بيض التفقيس | `hatchery` | `hatching_eggs` | IQD أو USD | بيض × سعر البيضة (بيع) + القاعات |
| `table_eggs` بيض المائدة | `layer` | `main` | IQD | بيض × سعر الكارتون ÷ 360 (بيع) + القاعات |
| `feed` مواد العلف | `feed_mill` | `main` | IQD | مادّة، كيلو أو كيس × سعر، «له» أو «لنا»، و«يدخل المخزن» للـ«له» |
| `medicine` الأدوية | `medicine` | `main` | IQD أو USD | مبلغ، «له» أو «لنا»؛ و«يدخل المخزن» للـ«له» بمادّة وكمية وسعر |

- **حساب الدينار** = قيود `party_entries` للجهة في دفتر القسم، كما هي اليوم: كلّ شراء من المخزن ودفعة وفاتورة بيع ورصيد سابق مسجَّل في ذلك الدفتر
  يظهر في ورقة القسم تلقائياً (مثلاً مشتريات المعمل من مورّد = حسابه في «مواد العلف»).
- **حساب الدولار** دفتر منفصل `fx_entries` لا يقرؤه أيّ قارئ مال قائم (فلا يُجمع مع الدينار أبداً)، وصندوقه `fx_boxes`.
- السجلّ `party_accounts` يحفظ عملة كلّ (جهة، دفتر): يُسجَّل دينار تلقائياً مع أوّل قيد دينار، أو بـ`open_account`؛ وحساب الدولار لا يُكتب عليه قيد دينار
  (محفّز على `party_entries`).
- القسم السادس للشاشة وحدها (بطاقة «قسم سادس — يُحدَّد لاحقاً» معطّلة)، ودفترا حقول اللحم والمخازن العامة خارج الأقسام كما هما.

## الوحدات والأرقام

- الدينار: مبالغ الحسابات بالدينار الصحيح (`party_entries.amount`، `private.check_amount`)، والقارئ يرجعها نصوصاً بالدينار (`"1250000"`)، والشاشة
  تقرؤها بالفلس بـ`filsOf` كبقية قرّاء الدفاتر.
- الدولار: بالسنت، مرتبتان عشريتان (`amount = round(amount, 2)`)، والقارئ يرجعها نصوصاً بمرتبتين (`"1234.50"`)، والشاشة تقرؤها سنتاً (bigint).
  سعر الصرف دينار لكلّ دولار، أكبر من صفر حتى 1,000,000، بمرتبتين عشريتين كحدّ أقصى؛ و«بالدينار» = `round(amount × rate, 0)` نصف بعيداً عن الصفر.
- البيض بيضاً (عدد صحيح)، والكارتون 360 بيضة والطبقة 30 (`src/domain/eggs.ts`)، والشاشة تكتب وتعرض كارتوناً وطبقة.
- الكميات: الأفراخ عدد صحيح؛ الكيلو بثلاث مراتب عشرية كحدّ أقصى؛ الأكياس عدد صحيح (الكيس 50 كيلو، ثابت في الخادم `private.bag_kg() = 50`)؛
  كمية مادّة الدواء بوحدة أساسها (`items.base_unit`) بثلاث مراتب.
- الأسعار: دينار بمرتبتين عشريتين كحدّ أقصى، ودولار بأربع مراتب كحدّ أقصى. المبلغ يحسبه الخادم:
  `amount = private._mul_div_round(qty, price, divisor, dp)` حيث `divisor` = 360 لبيض المائدة (السعر للكارتون) و1 لغيره، و`dp` = 0 للدينار و2 للدولار.
  مبلغ صفر بعد التقريب يُرفض (`total_zero`). الحدود: البيض والأفراخ حتى 10,000,000 في السطر، والكيلو حتى 100,000,000، والأكياس حتى 1,000,000،
  والمبلغ حتى 100,000,000,000 دينار أو 100,000,000 دولار.

## القاعدة

### أ. الجداول

```
public.party_accounts      -- سجلّ عملة كلّ حساب
  id uuid pk, org_id (auth_org), party_id, book_id, currency text check in ('IQD','USD'),
  created_at, created_by; unique (org_id, id), unique (org_id, party_id, book_id);
  fk (org_id, party_id) parties, fk (org_id, book_id) ledger_books.
  -- يُملأ عند الهجرة بـIQD لكلّ (org, party, book) في party_entries.

public.fx_entries          -- دفتر الدولار: موجب «لنا» (عليه)، سالب «له»
  id uuid pk, org_id, seq bigint not null (لكلّ جهة ودفتر، بمحفّز كـparty_entries_seq), party_id, book_id,
  kind text check in ('line','payment','payout','opening','offset'),
  amount numeric (منتهٍ، ≠ 0، = round(amount,2)، |amount| ≤ 100,000,000),
  rate numeric null (> 0، ≤ 1,000,000، = round(rate,2)),
  doc_kind text null (^[a-z][a-z_]{1,39}$), doc_id uuid null ((doc_kind is null) = (doc_id is null)),
  doc_no text null (^[A-Z]{2}-[0-9]{4}-[0-9]{4,}$), on_date date not null, reverses_entry_id uuid null, reason text null (1..500),
  created_at, created_by;
  إشارة: payment (amount<0) = (reverses is null)، payout (amount>0) = (reverses is null)؛ والعكسي بنوع أصله ومبلغه المعاكس (محفّز كـparty_entries_check)؛
  unique (org_id,id), (org_id,party_id,book_id,id), (org_id,party_id,book_id,seq), (org_id,party_id,book_id,reverses_entry_id);
  fk (org_id,party_id) parties، (org_id,book_id) ledger_books، والعكسي إلى أصله بالمفتاح المركّب.
  -- محفّز: (party, book) مسجَّل USD في party_accounts وإلّا account_not_usd.

public.fx_boxes            -- صندوق الدولار (واحد فعّال لكلّ منشأة في هذه النسخة)
  id, org_id, name (1..80), archived_at, version int default 1, created_at, created_by; unique (org_id,id);
  unique index (org_id) where archived_at is null.
  -- private.fx_box() يرجع صندوق المنشأة الفعّال وينشئ «صندوق الدولار» إن لم يوجد.

public.fx_box_moves
  id, org_id, seq bigint (لكلّ صندوق، بمحفّز)، box_id, amount numeric (≠0، مرتبتان)، kind text check in ('party_payment','party_payout'),
  fx_entry_id uuid not null, on_date, reverses_move_id, note, created_at, created_by;
  إشارة: party_payment (amount>0) = (reverses is null)، party_payout (amount<0) = (reverses is null)؛
  unique (org_id,id), (org_id,box_id,seq), (org_id,reverses_move_id); fk إلى الصندوق والقيد والأصل.

public.account_lines       -- تفصيل كلّ سطر يكتبه قسم (ما عدا الدفعة والرصيد السابق والنقل)
  id uuid pk (يولد في الجهاز), org_id, party_id, book_id, section text, currency text,
  direction smallint check in (-1, 1)          -- 1 «لنا»، -1 «له»
  qty numeric null, qty_unit text null check in ('chick','egg','kg','bag','base'),
  price numeric null, price_unit text null check in ('chick','egg','carton','kg','bag','base'),
  amount numeric null                           -- الدينار صحيح، الدولار مرتبتان؛ null = «باقي» بلا سعر
  rate numeric null                             -- للدولار وحده
  item_id uuid null, store boolean not null default false,
  receipt_id uuid null, receipt_line_id uuid null, warehouse_id uuid null,
  stock_unit_price numeric null                 -- سعر الوحدة بالدينار المكتوب على الاستلام (لسطر المخزن)
  on_date date not null, note text null (1..500),
  entry_id uuid null                            -- القيد الحيّ (party_entries للدينار، fx_entries للدولار)؛ null للباقي
  priced_on date null                           -- تاريخ القيد (= on_date، أو اليوم إن سُعِّر بعد أيّامه السبعة)
  status text not null default 'live' check in ('live','void'), void_reason, voided_at, voided_by,
  version int not null default 1, created_at, created_by;
  unique (org_id,id); fk الجهة والدفتر والمادّة والمخزن والاستلام.
  قيود: (amount is null) = (entry_id is null and status='live' ...)؛ الباقي (amount null) لـdirection = 1 وqty not null وstore = false وحده.

public.account_line_halls  -- من أيّ قاعة خرج بيض سطر البيض
  id, org_id, line_id, flock_id, hall_id, site_id, division_id, on_date date, eggs int check (1..10,000,000),
  unique (org_id, line_id, flock_id); fk السطر والوجبة والقاعة (المفتاح المركّب كـflock_day_eggs_out).

public.account_transfers   -- النقل بين حسابين
  id uuid pk, org_id, currency, amount numeric (> 0)، on_date, doc_no (OF-…), from_party_id, from_book_id, to_party_id, to_book_id,
  from_entry_id, to_entry_id, note, status ('live','void'), void_reason, voided_at, voided_by, created_at, created_by;
  check ((from_party_id, from_book_id) <> (to_party_id, to_book_id)).

public.flock_day_eggs_out  -- عمود جديد
  account_eggs integer not null default 0, check (account_eggs >= 0 and (account_eggs = 0 or (eggs is not null and eggs >= account_eggs))).
  -- eggs = التسويق كلّه (القرّاء كما هم)، وaccount_eggs منه ما جاء من سطور الحسابات.
```

القراءة المباشرة (RLS، select وحده): السجلّ والسطور والقاعات والنقل وقيود الدولار وحركات صندوقه للعضو بـ`can_see_accounts()` و`in_scope_book(book_id)`
(وصفّ القاعات بالمنشأة و`can_see_accounts`)، والصندوق للعضو. لا كتابة مباشرة: الدوالّ وحدها.

### ب. المحفّزات

1. `party_entries_account` (قبل الإدراج في `party_entries`): `insert into party_accounts (…, 'IQD') on conflict do nothing`، ثمّ إن كان الحساب USD:
   `raise 'account_in_usd'` بتلميح «حساب «الاسم» في «اسم الدفتر» بالدولار، فلا يُكتب عليه قيد بالدينار: القبض والصرف له من ورقته في «الحسابات»، وشراءٌ بالدولار دخل المخزن يُصحَّح بإلغاء سطره ثمّ كتابته من جديد.»
   (القفل الفريد على السجلّ يرتّب فتح حساب دولار ضدّ قيد دينار متزامن: الثاني يرى الأوّل.)
2. `fx_entries_account` (قبل الإدراج في `fx_entries`): الحساب مسجَّل USD وإلّا `account_not_usd`.
3. `flock_day_eggs_out_accounts` (قبل التحديث): إن تغيّر `account_eggs` فالجزء اليدويّ (`coalesce(eggs,0) − account_eggs`) لا يتغيّر وإلّا
   `eggs_out_mismatch`؛ وإن لم يتغيّر و`old.account_eggs > 0` وتغيّر `eggs` ← `raise 'eggs_out_by_accounts'` بتلميح «تسويق يوم … في «القاعة» يأتي من
   «الحسابات» (… بيضة من سطور البيع)، فلا يُكتب باليد. صحّحه من الحساب الذي باع.» — فكاتبا الورقة والجولة القديمان (`set_flock_eggs_out`
   و`add_flock_eggs_out`) يبقيان كما هما ولا يدوسان ما كتبته الحسابات (تطبيق قديم أو عملية في الطابور).
4. `flocks_void_egg_sales` (قبل تحديث `status` إلى `void`): سطر حيّ له قاعات على الوجبة ← `raise 'hall_has_egg_sales'` («بيع من بيض هذه القاعة في
   «الحسابات» لـ«…»؛ ألغِ السطر أوّلاً ثمّ احذف القاعة.») — حذف القاعة (0039) يمرّ بتحديث الوجبة إلى void.
5. `receipts_account_void` (قبل تحديث `status` إلى `void`): استلام سطر حسابات حيّ لا يُلغى إلّا من `void_account_line` (علم
   `poultry.account_void` = معرّف السطر) وإلّا `raise 'receipt_from_account'` («هذا الشراء سُجّل من حساب «…» في «…»؛ ألغِه من سطره هناك.»).
6. `parties_usd_archive` (قبل تحديث `archived_at` من فارغ، تحت قفل الجهة): رصيد حساب دولار ≠ 0 ← `party_has_balance` بالتلميح نفسه نمط `parties_check`؛
   و«باقٍ» حيّ بلا سعر ← `party_has_pending` («للجهة «…» سطرٌ باقٍ بلا سعر في «القسم» يوم …، فلا تُؤرشف حتى يُسعَّر أو يُلغى من ورقة حسابها.»؛
   المراجعة الثانية 2026-12-09 DB-R2). والكتّاب الذين يرفضون المؤرشفة (`open_account` والسطر والنقل والرصيد السابق بالدولار) يقفلون الجهة **قبل**
   قراءتها (DB-W1)، فأرشفةٌ متزامنة تُرى أو تنتظر.

### ج. تغييرات على دوالّ قائمة

- `private.post_receipt_core` (آخره 0017): لا يكتب قيد `purchase` للمورّد حين `current_setting('poultry.fx_receipt', true) = d.id::text`
  (شراء بالدولار يدخل المخزن: الدين في دفتر الدولار، والمخزن بكلفته بالدينار). لا شيء غيره.
- `public.verify_stock` (آخره 0029): في `receipt_entries` الاستلام المربوط بسطر حسابات بالدولار (`account_lines.currency = 'USD' and receipt_id = r.id`)
  مستثنى من «قيد purchase واحد للصافي الموجب» (يُتوقَّع صفر قيود). لا شيء غيره.
- `private.delete_hall_blocks` و`public.delete_hall` (آخرهما 0039؛ مراجعة الدمج 2026-12-09): منعٌ `egg_sales` بعد بيع الطيور (سطور البيع
  الحيّة على الوجبة بأسماء جهاتها وأقسامها وأيّامها، أوّل ثلاثة ثمّ «وغيرها (عدد السطور …)»)، فتقوله المعاينة قبل الضغط ويرميه الكاتب
  `hall_has_egg_sales` بجملتها؛ والمحفّز (ب ٤) يبقى لأيّ طريق آخر. وثابت حادي عشر `void_flock_egg_sale`. لا شيء غيره.
- `public.delete_flock` (آخره 0042؛ المراجعة الثانية 2026-12-09 DB-W4): بعد «رصيد البيض السابق» يسمّي «بيع بيض في «الحسابات»» حين للوجبة صفّ
  في `account_line_halls` (حيّاً أو ملغى)، لا جملة المفتاح الأجنبيّ العامّة. لا شيء غيره.
- `doc_counters_kind_check`: يزيد `'UR'` (سند قبض دولار) و`'UP'` (سند صرف دولار) بنمط 0029 (إسقاط حين لا يحويها ثمّ إضافة القائمة كلّها). `OF` قائم.

### د. الكتّاب (كلّها `security definer`، `set search_path = public, pg_temp`، `ref_claim`/`ref_store` بمرجع الجهاز، `lock_timeout 5s`)

ترتيب الأقفال (§2.3): الجهات (`lock_parties` بترتيب المعرّف) ← التاريخ (`check_post_date` وفيه `period_guard`) ← الوجبات `for update` بترتيب
المعرّف ← صفوف التسويق ← (المخزن: داخل `record_purchase`) ← صندوق الدولار `for update` ← العدّاد. كلّ قيد دينار جديد يتبعه
`private.allocate_entry(e.id, null)` (ثابت اكتمال التوزيع) و`private.mark_division_posted(b.division_id)`.

1. `public.open_account(p_client_ref uuid, p_party uuid, p_section text, p_currency text) returns jsonb` — `require('party.create')`؛ القسم
   (`section_unknown`) والدفتر (`book_for_post`) والجهة (`party_for_post`، والمؤرشفة `party_archived`) والعملة من عملات القسم
   (`currency_not_allowed`: «حسابات «الأفراخ» بالدينار وحده.»). يسجّل؛ إن وُجد بالعملة نفسها `{"status":"exists"}`، وبغيرها `account_currency_fixed`
   («حساب «…» في «…» مفتوح بالدينار، ولا تتغيّر عملته.»). الجواب `{"status":"opened"|"exists","account":{party_id, book_id, section, currency}}`.
2. `public.record_account_line(p_client_ref uuid, p_id uuid, p_party uuid, p_section text, p_direction int, p_on_date date, p_qty numeric,
   p_qty_unit text, p_price numeric, p_amount numeric, p_rate numeric, p_item uuid, p_store boolean, p_warehouse uuid, p_halls jsonb,
   p_note text, p_receipt_id uuid, p_receipt_line_id uuid) returns jsonb` — الفعل `sale.record` للـ«لنا» و`purchase.record` للـ«له».
   - العملة من السجلّ (الحساب غير المسجَّل دينار)؛ و`p_rate` للدولار وحده (`rate_not_usd`).
   - **عدد × سعر** (`chicks` و`hatching_eggs` و`table_eggs` و`feed`): `p_qty` و`p_qty_unit` بحسب القسم (`chick`؛ `egg`؛ `egg`؛ `kg` أو `bag`) و`price_unit`
     يكتبه الخادم (`chick`؛ `egg`؛ `carton`؛ مثل `qty_unit`)، و`p_amount` فارغ (الخادم يحسب). البيض والأفراخ والأكياس أعداد صحيحة.
     الأفراخ والبيض «لنا» وحده (`direction_not_allowed`). **الباقي**: `p_price` فارغ في سطر «لنا» ← بلا قيد ولا مبلغ.
   - **مواد العلف**: `p_item` مطلوبة (`item_required`) من أنواع `raw` و`additive` و`feed` (`wrong_item_kind`)، و«له» يحتاج السعر.
   - **الأدوية**: «مبلغ» (`p_amount` > 0، و`qty`/`price`/`item` فارغة)، أو «يدخل المخزن» (`p_store`: مادّة من `medicine`/`vaccine` و`p_qty` بوحدة
     أساسها `qty_unit = 'base'` و`p_price` للوحدة).
   - **يدخل المخزن** (`p_store = true`): لـ«له» في `feed` و`medicine` وحدهما (`store_not_allowed`)، بسعر (`price_required`) و`p_receipt_id`
     و`p_receipt_line_id` من الجهاز (`id_required`)؛ والعلف بمادّة وحدتها `kg` (`store_unit_kg`: «… تُستلم بوحدة غير الكيلو؛ سجّل شراءها من
     ملفّ المادّة.»)، والكمية للمخزن = الكيلو أو الأكياس × 50؛ و`stock_unit_price` = سعر الكيلو (السعر ÷ 50 للكيس، ويُرفض `bag_price_split` إن
     لم يكن بمرتبتين) أو سعر الوحدة. والدولار: `p_rate` مطلوب (`rate_required`)، و`stock_unit_price = round(سعر الوحدة بالدولار × rate, 2)`.
     ينادي `public.record_purchase` بالدين (`'credit'`) بمرجع مشتقّ `md5('account_line:' || p_client_ref)::uuid` وبالمخزن المختار أو المختار تلقائياً،
     والمخزن يجب أن يكون دفتره دفتر القسم (`private.receipt_book(w) = book` وإلّا `store_other_section`). للدولار يُضبط `poultry.fx_receipt` قبل
     النداء ويُفرَّغ بعده. القيد: الدينار قيد `purchase` الذي كتبه الاستلام (`doc_kind 'receipt'`)، والدولار قيد `fx_entries` (`line`).
   - **القاعات** (`hatching_eggs` و`table_eggs`): `p_halls = [{"flock": uuid, "eggs": int}]`، وجبات بيّاض (`eggs_on_broiler`) قائمة في النطاق،
     كلّ وجبة مرّة (`hall_twice`)، والمجموع = `p_qty` (`halls_sum`)، و`private.flock_day_check(f, p_on_date)` لكلّ وجبة. **مطلوبة** حين في المنشأة
     وجبة بيّاض قائمة في النطاق مسكَّنة يوم السطر أو قبله (`halls_required`: «اختر القاعة التي خرج منها البيض، وكراتين كلّ قاعة.»)، وممنوعة في
     غيرهما (`halls_not_allowed`). لكلّ قاعة: صفّ تسويق اليوم يزيد `eggs` و`account_eggs` بالبيض والنسخة + 1 (أو يُنشأ). والباقي يملأ التسويق كذلك.
   - التاريخ `private.check_post_date(p_on_date, division)` (المستقبل وأقدم من 7 أيام والفترة المقفلة) — للباقي أيضاً.
   - القيد: الدينار «لنا» `invoice` (+) و«له» بلا مخزن `bill` (−)، `doc_kind 'account_line'`، `doc_id` = السطر، بلا رقم؛ والدولار `fx_entries`
     `kind 'line'` بالإشارة نفسها وبـ`rate`.
   - إعادة بالمرجع: الجواب نفسه ما لم يُلغَ السطر، وبعد إلغائه `id_conflict` («سُجّل هذا السطر من قبل ثمّ أُلغي. سجّل سطراً جديداً إن لزم.»؛
     وكذلك التسعير والنقل والقبض والصرف والرصيد السابق بالدولار بجملها، المراجعة الثانية DB-W2)؛ ومعرّف سطر مستعمل بمرجع آخر `id_reused`،
     ولو معاً (الثاني ينتظر الفهرس ثمّ `id_reused` بجملته، DB-W5).
   - الجواب: `{"status":"saved","line": <صفّ الورقة لهذا السطر كما في account_sheet>, "balance": "<رصيد الحساب الآن>", "currency": "IQD"|"USD"}`.
3. `public.price_account_line(p_client_ref uuid, p_line uuid, p_expected_version int, p_price numeric, p_rate numeric) returns jsonb` — سطر باقٍ حيّ
   (`not_pending`، `line_void`) بنسخته (`line_changed`)؛ المبلغ كما في الكتابة؛ **تاريخ القيد** = `private.account_price_on(يوم السطر)`: يومه
   إن قبله `check_post_date` (لا أقدم من 7 أيام ولا مقفل)، وإلّا اليوم (`priced_on`)؛ ثمّ `check_post_date(priced_on)`. والقارئ يعطي المرآة نفسها
   `price_on` لكلّ «باقٍ» حيّ (UIF-5). القاعات لا تتغيّر (البيض خرج يوم السطر).
   الجواب كجواب الكتابة.
4. `public.void_account_line(p_client_ref uuid, p_line uuid, p_reason text) returns jsonb` — `require('void')`، السبب (`check_reason`)،
   `check_void_date()`؛ سطر حيّ (`already_void`). سطر بقاعات: كلّ وجبة غير مغلقة (`flock_closed`: «… أعِد فتح الوجبة أوّلاً.») وغير ملغاة، ويوم
   السطر غير مقفل (`period_locked`). يعكس: الدينار بلا مخزن `void_entry`؛ المخزن `void_receipt` (بعلم `poultry.account_void`، ومرجع مشتقّ)
   ويعكس قيد الاستلام نفسه؛ الدولار قيد عكسي في `fx_entries` بتاريخ اليوم بنوع أصله ومبلغه المعاكس؛ ثمّ يُنقص التسويق (`eggs` و`account_eggs`،
   النسخة + 1)، والخانة التي لا يبقى فيها شيء `eggs` فارغ لا صفر (DB-W4). السطر `void` بالسبب. الجواب `{"status":"void","line":…,"balance":…}`.
5. `public.record_account_transfer(p_client_ref uuid, p_id uuid, p_from_party uuid, p_from_section text, p_to_party uuid, p_to_section text,
   p_amount numeric, p_on_date date, p_note text) returns jsonb` — `require('party.offset')`؛ الحسابان مختلفان (`same_account`) وبالعملة نفسها
   (`currency_mismatch`؛ غير المسجَّل دينار)؛ المبلغ > 0؛ التاريخ لدفتري الطرفين؛ الرقم `next_doc_no('OF', p_on_date)`. الدينار قيدا `offset`
   (`doc_kind 'account_transfer'`، `doc_id` = النقل، الرقم نفسه): المصدر −المبلغ («له»)، والمستلم +المبلغ («لنا»)، وكلّ واحد يُوزَّع. الدولار
   قيدا `fx_entries` `offset` كذلك. الجواب `{"status":"saved","transfer":{id, doc_no, currency, amount, on_date, from:{party_id,name,section}, to:{…}}}`.
6. `public.void_account_transfer(p_client_ref uuid, p_id uuid, p_reason text) returns jsonb` — `require('void')`، يعكس القيدين (الدينار `void_entry`،
   الدولار عكسي)، النقل `void`.
7. `public.record_fx_payment(p_client_ref uuid, p_id uuid, p_party uuid, p_section text, p_direction int, p_amount numeric, p_on_date date,
   p_rate numeric) returns jsonb` — `require('payment.post')`؛ حساب دولار (`account_not_usd`)؛ `p_direction = -1` قبض من الجهة («له»، `payment`،
   `UR-…`، حركة صندوق `party_payment` +)، و`1` دفع للجهة («لنا»، `payout`، `UP-…`، حركة `party_payout` −). `p_id` معرّف القيد. الجواب
   `{"status":"saved","entry":{id, doc_no, kind, amount, on_date, rate},"box":{id,name,balance},"balance":…}`.
8. `public.record_fx_opening(p_client_ref uuid, p_id uuid, p_party uuid, p_section text, p_amount numeric, p_on_date date) returns jsonb` —
   `require('opening.post')`؛ حساب دولار؛ موجب «لنا» أو سالب «له» (≠ 0)؛ `private.check_opening_date` (بلا حدّ الأيّام السبعة)؛ رصيد سابق حيّ واحد
   (`opening_exists`).
9. `public.void_fx_entry(p_client_ref uuid, p_entry uuid, p_reason text) returns jsonb` — `require('void')`؛ قبض أو دفع أو رصيد سابق بالدولار
   (`not_voidable_here` للسطر والنقل: يُلغيان من دالّتيهما)؛ يعكس القيد وحركة صندوقه بتاريخ اليوم.

الدفعة والرصيد السابق **بالدينار** بالدوالّ القائمة بدفتر القسم: `record_party_payment` و`pay_party` (`RC`/`PY` بصندوق) و`void_party_payment`،
و`record_opening_balance` و`void_party_entry`.

### هـ. القرّاء (`accounts.view` و`can_see_accounts`، stable، أرقام المال نصوص)

1. `public.account_sections() returns jsonb`:
   ```json
   {"today":"YYYY-MM-DD",
    "sections":[{"code":"chicks","book_id":"…","book_name":"دفتر الأفراخ","in_scope":true,"archived":false,"currencies":["IQD"],
                 "accounts":3,"pending":2,
                 "totals":{"IQD":{"owed_to_us":"…","owed_by_us":"…","balance":"…"},"USD":null}} /* خمسة بالترتيب أعلاه */],
    "fx_box":{"id":"…","name":"صندوق الدولار","balance":"123.50"} | null}
   ```
   `owed_to_us` مجموع أرصدة الحسابات الموجبة، و`owed_by_us` مجموع السالبة بلا إشارة، و`balance` مجموعها، لكلّ عملة (`USD` فارغ إن لا حساب دولار).
   `accounts` عدد الحسابات المسجَّلة في القسم، و`pending` عدد السطور الباقية الحيّة.
2. `public.section_accounts(p_section text, p_search text) returns jsonb`:
   ```json
   {"section":{…كعنصر account_sections…},
    "accounts":[{"party_id":"…","name":"…","phone":"…"|null,"archived":false,"currency":"IQD","balance":"…","last_on":"YYYY-MM-DD"|null,
                 "lines":12,"pending":1,"converted":"…"|null,"unrated":0}],
    "totals":{"IQD":{…},"USD":{…}|null}}
   ```
   الترتيب `private.natural_key(name)` ثمّ المعرّف؛ البحث بالاسم المطبَّع وأرقام الهاتف كـ`parties_register`. `converted` (للدولار) مجموع
   `round(amount × rate)` لقيوده التي لها سعر، و`unrated` عدد قيوده بلا سعر.
3. `public.account_sheet(p_party uuid, p_section text, p_from date) returns jsonb` (`p_from` فارغ = من البداية):
   ```json
   {"party":{"id","name","phone","archived"},"section":{"code","book_id","book_name","currencies"},"currency":"IQD"|"USD","registered":true,
    "today":"…","from":null,
    "summary":{"debit":"…","credit":"…","balance":"…","pending":1,"pending_qty":{"egg":3600,"chick":0,"kg":"0","bag":0},
               "converted":"…"|null,"unrated":0,"opening_exists":false},
    "brought_forward":"…"|null,
    "rows":[{"n":1,"key":"…","on_date":"…","source":"entry"|"line",
             "entry_id":"…"|null,"kind":"invoice|bill|purchase|payment|payout|opening|offset|adjustment|forgiveness|return|supplier_return|line",
             "doc_kind":"…"|null,"doc_id":"…"|null,"doc_no":"…"|null,
             "debit":"…"|null,"credit":"…"|null,"balance":"…",
             "pending":false,"status":"live"|"void"|"reversal","reverses":"…"|null,"reversed":false,"reason":"…"|null,
             "rate":"…"|null,"converted":"…"|null,
             "line":{"id","direction","qty","qty_unit","price","price_unit","amount","rate","converted",
                     "item":{"id","name","base_unit"}|null,"store":false,
                     "receipt":{"id","doc_no","status","warehouse_name","stock_value"}|null,
                     "halls":[{"flock_id","hall_id","hall_name","eggs"}],"note","on_date","priced_on","version",
                     "can_void":true,"can_price":false,"void_block":null|"flock_closed"|"period_locked"}|null,
             "transfer":{"id","doc_no","side":"from"|"to","other":{"party_id","name","section"},"note","status"}|null,
             "voucher":{"entry_id","doc_no","box":{"id","name"}}|null,
             "detail":<private.entry_detail(e.id) للدينار>|null}]}
   ```
   الصفوف كلّ قيود (الجهة، الدفتر) من `p_from` (للدينار `party_entries`، وللدولار `fx_entries`) وسطور الباقي (حيّة وملغاة) بيومها، بترتيب
   `(on_date, created_at, id)`؛ `n` رقمها بالترتيب؛ `balance` الرصيد الجاري بعد الصفّ (`brought_forward` + المجموع)، وصفّ الباقي بلا مدين ولا
   دائن ورصيده الرصيد قبله. `summary` كلّ ما حتى اليوم (`debit` مجموع الموجب و`credit` مجموع السالب بلا إشارة، بلا القيد الملغى وعكسه معاً كـ`parties_register`).
4. `public.account_form_options(p_section text, p_on date) returns jsonb`:
   `{"section","on","currencies","flocks":[{"flock_id","hall_id","hall_name","site_name","placed_on","eggs_balance"}] (لقسمي البيض: وجبات بيّاض قائمة
   في النطاق مسكَّنة يوم p_on أو قبله، بترتيب الحقل ثمّ ترتيب القاعات 0041، و eggs_balance من private.flock_summary),
   "items":[{"id","name","kind","base_unit","store_ok"}] (العلف: raw/additive/feed؛ الأدوية: medicine/vaccine؛ غير المؤرشفة),
   "warehouses":[{"id","name","kind"}] (مخازن دفتر القسم التي تستلم، في النطاق),"fx_box":{…}|null,"halls_required":true|false}`.
5. `public.fx_box_statement(p_from date, p_to date) returns jsonb` (المدّة مطلوبة `period_required`): `{"box":{id,name},"from","to","opening":"…",
   "rows":[{"move_id","on_date","seq","kind","amount","balance","entry":{"id","doc_no","kind","party_id","party_name","section"},"reverses"}],"closing":"…"}`.

### و. الثوابت `public.verify_account_sections()` (مفتاح الخادم، returns table(check_name, violations))

`account_registry` (كلّ (جهة، دفتر) في `party_entries` مسجَّل IQD وفي `fx_entries` مسجَّل USD) · `account_line_entries` (السطر الحيّ المسعَّر بقيد
حيّ واحد بإشارته ومبلغه ونوعه ودفتره، والباقي بلا قيد ولا مبلغ ولا سعر، والملغى قيده معكوس، ولا قيد `account_line` بلا سطر) ·
`account_line_math` (المبلغ = العدد × السعر ÷ القاسم مقرَّباً، وسطر المخزن: كمية الاستلام وسعره ومستودعه ومورّده = السطر) · `account_line_halls`
(مجموع القاعات = البيض، والوجبات بيّاض بقاعتها) · `eggs_out_accounts` (`account_eggs` لكلّ (وجبة، يوم) = مجموع قاعات السطور الحيّة ذلك اليوم) ·
`fx_payments` (كلّ قبض أو دفع بالدولار، أصلاً وعكساً، بحركة صندوق واحدة معاكسة، ولا حركة بلا قيد) · `fx_numbers` (`UR`/`UP`/`OF` بأرقام 1…last_no
بلا فجوة لكلّ (منشأة، نوع، سنة)، و`OF` يجمع نقل الدينار والدولار) · `transfer_legs` (قيدان أصليّان معاكسان بالرقم نفسه، معكوسان معاً حين يُلغى) ·
`fx_opening_once` · `usd_receipts` (استلام سطر دولار بلا قيد مورّد، وكلّ استلام صافيه موجب بلا قيد مورّد هو استلام سطر دولار).

### ز. التراجع `rollback_0044.sql`

يرفض بصوت إن وُجد أيّ سطر أو نقل أو قيد دولار أو صندوق دولار أو حساب USD أو `account_eggs > 0`؛ وإلّا يرجّع `post_receipt_core` (0017) و`verify_stock`
(0029) و`delete_hall_blocks` و`delete_hall` (0039) و`delete_flock` (0042) وقيد العدّاد (0029) حرفاً، ويُسقط المحفّزات والدوالّ والجداول الجديدة وعمود `account_eggs`.

## الشاشات (حزمة `AccountsRoutes` خارج التثبيت المسبق؛ لا شيء جديد في حزمة محفوظة)

1. **`/accounts`** (`MoneyHubPage`): شريط «الأقسام» أوّل الصفحة: ستّ بطاقات (الخمس بأسمائها وعدد الحسابات ورصيد كلّ عملة، والسادسة «قسم سادس —
   يُحدَّد لاحقاً» معطّلة)، كلّ بطاقة تفتح قسمها. وتحتها ما كان.
2. **`/accounts/sections/:section`**: شريط تنقّل بين الأقسام (أقراص، القسم الحاليّ مضاء)، ومجاميع القسم بكلّ عملة منفصلة («لنا عندهم | لهم علينا |
   الصافي»)، وجدول الحسابات (`DataTable`: الاسم | العملة | الرصيد | آخر سطر | باقٍ)، وبحث، و«حساب جديد» (جهة قائمة أو اسم جديد بهاتف اختياري،
   والعملة لقسمي التفقيس والأدوية، ورصيد سابق اختياري «لنا/له» بتاريخه).
3. **`/accounts/sections/:section/:partyId`** — **الورقة**: «السيد: الاسم» وفوقها «الحساب الكلي» (الرصيد بخطّ كبير مع «لنا/له» والعملة، ومجموع «لنا»
   و«له»، والباقي، وللدولار «بالدينار» لما له سعر و«N سطر بلا سعر صرف»). الجدول `DataTable variant="official"` بالأعمدة **ت | لنا | له | الرصيد |
   العدد/السعر | التاريخ | الملاحظات** (عملة الحساب في رأس أعمدة المال، والكميات بـ`fmtQtyCell`/البيض كارتوناً وطبقة)، وصفّ الباقي مظلّل بلا مبلغ،
   والملغى مشطوب مع صفّ إلغائه. الملاحظات تُبنى في الشاشة من بيانات الصفّ (المادّة، القاعات وكراتين كلّ واحدة، «دخل مخزن …» برقم الاستلام،
   «نقل من/إلى «فلان» في «القسم»»، رقم السند وصندوقه، سعر الصرف و«بالدينار»، «سُعِّر يوم …»، ثمّ ملاحظة المستخدم). الأزرار: «سطر جديد»، «قبض»،
   «صرف»، «رصيد سابق» (إن لم يوجد)، «نقل»، والتصدير من شريط الجدول. ولكلّ سطر: «سعّر» للباقي، و«ألغِ» بـ`ConfirmDialog` يسمّي ما سيحدث (القيد
   العكسي، والمخزن، والتسويق الذي ينقص).
4. **نافذة «سطر جديد»** بحسب القسم: التاريخ (اليوم افتراضياً)، و«لنا/له» حيث يُسمح، والعدد (الأفراخ عدداً؛ البيض كراتين وطبقات؛ العلف «كيلو | أكياس»)،
   والسعر (فارغ = «باقي — يُسعَّر لاحقاً» للبيع)، والمادّة (العلف، والدواء مع المخزن؛ و«أضفها الآن» بـ`ItemCreate`)، و«يدخل المخزن» مؤشَّر افتراضياً
   لـ«له» في العلف والأدوية مع المخزن (تلقائيّ إن كان واحداً)، وسعر الصرف للدولار (مطلوب مع المخزن)، والقاعات لقسمي البيض (بطاقات القاعات برصيد
   كلّ واحدة، وكراتين كلّ قاعة، والمجموع = العدد)، والملاحظة؛ والمبلغ معاينةً بمرآة حساب الخادم. Enter/Ctrl+Enter كـ`lib/formKeys`. والطلب الذي
   لم تُعرف نتيجته يُحفظ خارج المكوّن بمرجعه (درس 2026-11-10).
5. **«قبض/صرف»**: الدينار بالسندات القائمة (`RC`/`PY`) وصندوق من الصناديق بدفتر القسم، والدولار بـ`record_fx_payment` إلى «صندوق الدولار». **«رصيد سابق»**:
   الدينار `record_opening_balance`، والدولار `record_fx_opening`. **«نقل»**: الحساب الآخر (قسم وجهة)، والمبلغ بعملة الحساب، والتاريخ، والملاحظة.
6. **`/accounts/fx-box`**: كشف صندوق الدولار (التاريخ | المستند | البيان | داخل | خارج | الرصيد) بمدّة.
7. **ورقة القاعة والجولة (البيّاض)**: التسويق **يُعرض ولا يُكتب** (كلمة المالك): خانة التسويق في الورقة للعرض بتلميح «من «الحسابات»»، وبطاقة
   التسويق في الجولة تُشال (أو تُعرض قيمةً). الرصيد السابق يبقى يُكتب.

## الفحوص

- القاعدة (`supabase/tests/account-sections*.test.mjs`، بادئات معرّفات وهواتف جديدة تُفحص على كلّ الملفات): كلّ قاعدة أعلاه بنجاحها ورفضها؛
  الإعادة بالمرجع (الجواب نفسه، ومرجع بوسائط أخرى `ref_reused`)؛ السباقات بجلستين (`settle`/`pg_blocking_pids`): سطران على جهة واحدة، سطرا بيض
  على يوم وجبة واحد، فتح حساب دولار ضدّ قيد دينار، تسعير ضدّ إلغاء، نقلان متعاكسان؛ ثوابت `verify_account_sections` صفر على البذرة وطفرة لكلّ فحص
  (الدالّة أو الصفّ مكسور داخل معاملة ترجع)؛ `verify_stock` و`verify_ledger` و`verify_purchases` و`verify_flock_eggs` صفر بعد كلّ سيناريو؛ مشغّل التراجع.
- الشاشات (`scripts/tests/account-sections*.test.mjs`): بـreact-dom حقيقي وعيّنات القاعدة الحقيقية بعد الدمج (جواب القاعدة الحقيقي يمرّ بمحلّلات الشاشات)؛
  الرصيد الجاري في الورقة = رصيد الخادم لكلّ صفّ، ومرآة المبلغ = مبلغ الخادم (فحص تطابق)، وحالات الرفض تعرض التلميح.
- اللنت والبناءان (بمفاتيح وبلا مفاتيح) وحرّاس dist بلا رفع سقف.
