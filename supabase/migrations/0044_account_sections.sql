-- 0044_account_sections — أقسام «الحسابات» كورقة المالك: حساب لكلّ شخص في كلّ قسم (الأفراخ، بيض التفقيس، بيض المائدة، مواد العلف، الأدوية)، بالدينار أو
--   بالدولار بلا تحويل، و«باقٍ» يُسعَّر لاحقاً، وبيعُ بيضٍ يملأ تسويق القاعات، وشراءٌ يدخل المخزن، ونقلٌ بين حسابين (طلب المالك 2026-12-08 بصور أوراقه
--   وأجوبته بجولتين بخيارات؛ العقد docs/plans/0044/contract-0044.md «القاعدة»؛ DECISIONS 2026-12-08).
-- المشكلة: المالك يمسك حساباته أوراقاً لكلّ قسم ولكلّ شخص (ت | لنا | له | الرصيد | العدد/السعر | التاريخ | الملاحظات)، والنظام فيه دفاتر للوحدات بقيود
--   بلا عدد ولا سعر، ولا دولار، ولا بيعٌ بلا سعر يُسعَّر بعده، ولا نقل بين حسابين؛ وتسويق البيض يُكتب باليد بعيداً عن بيعه.
-- هنا (القسم = دفتر قائم: الأفراخ دفتر chicks في المفقس، وبيض التفقيس دفتر hatching_eggs فيه، وبيض المائدة main البيّاض، ومواد العلف main المعمل،
--   والأدوية main الأدوية؛ حساب الدينار = قيود party_entries كما هي، وحساب الدولار دفتر منفصل لا يقرؤه أيّ قارئ مال قائم):
--   • public.party_accounts: عملة كلّ (جهة، دفتر)، تُملأ عند الهجرة ديناراً لكلّ زوج في party_entries، ويسجّلها دينارًا أوّلُ قيد دينار (محفّز) أو أوّلُ سطر،
--     أو open_account بالعملة المختارة؛ لا تتغيّر ولا تُحذف.
--   • public.fx_entries (دفتر الدولار: line وpayment وpayout وopening وoffset، الموجب «لنا»، بالسنت، وسعر صرف اختياريّ للسطر) وpublic.fx_boxes (صندوق
--     الدولار، واحد فعّال لكلّ منشأة يُنشأ مع أوّل قبض أو دفع) وpublic.fx_box_moves (حركاته)؛ القيد والحركة يُضافان ولا يُعدَّلان، والغلط بعكسيّ.
--   • public.account_lines (سطر القسم: عدد × سعر، أو مبلغ للأدوية، أو «باقٍ» بلا سعر، و«يدخل المخزن» لشراء العلف والأدوية باستلام حقيقيّ) و
--     public.account_line_halls (من أيّ قاعة خرج بيض السطر) وpublic.account_transfers (النقل بين حسابين برقم OF)؛ وعمود flock_day_eggs_out.account_eggs
--     (ما جاء من الحسابات في تسويق اليوم، جزءٌ من eggs).
--   • المحفّزات: party_entries_account (يسجّل الدينار، ويرفض قيد دينار على حساب دولار account_in_usd) وfx_entries_account (account_not_usd)
--     وfx_entries_check وfx_box_moves_check (العكسيّ بنوع أصله ومبلغه المعاكس) وfx_entries_seq وfx_box_moves_seq (الترتيب)، وعلى الموجود:
--     flock_day_eggs_out_accounts (تسويق الحسابات لا يُكتب باليد: eggs_out_by_accounts وeggs_out_mismatch) وflocks_void_egg_sales (لا تُلغى وجبة باع
--     من بيضها سطرٌ حيّ: hall_has_egg_sales) وreceipts_account_void (استلام سطر حيّ يُلغى من سطره: receipt_from_account) وparties_usd_archive (لا تُؤرشف
--     جهة لها رصيد بالدولار: party_has_balance).
--   • الكتّاب (security definer، ومرجع الجهاز client_ref، وترتيب الأقفال §2.3): open_account وrecord_account_line وprice_account_line وvoid_account_line
--     وrecord_account_transfer وvoid_account_transfer وrecord_fx_payment وrecord_fx_opening وvoid_fx_entry؛ والقرّاء (accounts.view وcan_see_accounts):
--     account_sections وsection_accounts وaccount_sheet وaccount_form_options وfx_box_statement؛ والثابت verify_account_sections (أحد عشر فحصاً، مفتاح الخادم).
--   • في الموجود (العقد «ج»): post_receipt_core (آخره 0017) لا يكتب قيد المورّد بالدينار لاستلام سطرٍ بالدولار (علم poultry.fx_receipt)، وverify_stock
--     (آخره 0029) يستثنيه من «قيد purchase واحد للصافي الموجب»، وعدّاد المستندات يزيد UR وUP، وdelete_hall_blocks وdelete_hall (آخرهما 0039) يقولان
--     بيع البيض قبل حذف القاعة (egg_sales ثمّ hall_has_egg_sales)، وdelete_flock (آخره 0042) يسمّي «بيع بيض في «الحسابات»» ولو أُلغي السطر (المراجعة
--     الثانية 2026-12-09، DB-W4: صفّ القاعة يبقى مع السطر الملغى فكان يُرمى المفتاح الأجنبيّ بجملته العامّة). لا شيء غيرها.
-- قرارات بلا سؤال (داخل الخطوط الحمر والعقد):
--   • الأرقام: الدينار نصّ صحيح والدولار نصّ بمرتبتين كما في العقد، والسعر وسعر الصرف والكيلو نصوص بلا أصفار زائدة (trim_scale)، والبيض والأفراخ
--     والأكياس أعداد. وqty_unit يطابق القسم حرفاً (qty_unit_invalid)، وprice_unit يكتبه الخادم.
--   • الحساب غير المسجَّل يُسجَّل ديناراً مع أوّل سطر فيه ولو «باقياً» بلا قيد، فلا يُفتح بعده بالدولار. وp_direction الفارغ أو غير ±1 direction_required.
--   • الجهة المؤرشفة لا يُفتح لها حساب ولا يُكتب لها سطر ولا رصيد سابق ولا نقل ولا يُسعَّر لها «باقٍ» (party_archived)، والقبض والدفع بالدولار يُقبلان كما
--     يُقبلان بالدينار (party_for_post لا يرفضها). وأرشفة جهة لها رصيد بالدولار party_has_balance كما سمّاه العقد (parties_check يسمّي رصيد الدينار
--     archived_in_use)، ولها «باقٍ» حيّ party_has_pending بقسمه ويومه (DB-R2: كان يبقى «باقٍ» لا يُسعَّر على جهة مؤرشفة، وcan_price يقول نعم).
--     والأرشفة يُرى أثرها تحت قفل الجهة: الكتّاب الخمسة (open_account والسطر والنقل والرصيد السابق بالدولار) يقفلونها **قبل** قراءتها (DB-W1:
--     القراءة قبل انتظار القفل كانت تكتب على جهة أُرشفت أثناءه)، والتسعير يقرأ الأرشفة بعد القفل.
--   • «يدخل المخزن»: المخزن المكتوب يجب أن يكون في نطاق القارئ ويستلم نوع المادّة ودفتره دفتر القسم (store_other_section)، وبلا مخزن يُختار المخزن
--     الوحيد في وحدة القسم الذي يستلم النوع (no_receiving_store حين لا مخزن، وstore_required حين أكثر من واحد)؛ ومادّة تتابع الانتهاء لا تُشترى من
--     السطر (store_expiry_tracked: لا خانة انتهاء فيه)؛ ومعرّفا الاستلام وسطره مستعملان id_reused؛ وسعر الكيس الذي لا يُقسم على 50 بمرتبتين
--     bag_price_split؛ وسعر الوحدة للدولار round(السعر ÷ (50 للكيس أو 1) × سعر الصرف، 2) بـ_mul_div_round؛ والقيد الذي كتبه الاستلام يُقارن بمبلغ
--     السطر (store_total_mismatch) فلا يختلف الحساب عن المخزن بفلس. والسطر بلا مخزن يتجاهل p_warehouse ومعرّفَي الاستلام.
--   • «باقٍ» بالدولار يحفظ سعر الصرف المكتوب معه، والتسعير يكتب فوقه p_rate. والتسعير والسطر بالدولار وكلّ قيد جديد يختم الوحدة (mark_division_posted)
--     كالدينار، والدينار يُوزَّع (allocate_entry).
--   • إلغاء سطر البيض يُنقص التسويق (eggs وaccount_eggs) بقدره، والخانة التي لا يبقى فيها شيء تُفرغ (eggs فارغ لا صفر: الصفر سجلّ يمنع تعديل
--     التسكين وحذف الوجبة، DB-W4)، والتسويق اليدويّ معه يبقى؛ وvoid_block في القارئ لسطر بقاعات (وجبة مغلقة أو يوم مقفل) ولليوم المقفل،
--     وcan_void لا يتنبّأ برفض void_receipt لسطر المخزن (دفعة صُرف منها أو مرتجع): يقوله الخادم بتلميحه.
--   • العكسيّ بالدولار ينسخ نوع أصله وسعر صرفه ورقمه ومستنده (والثابت يفحص تساوي سعر الصرف)؛ وvoid_fx_entry للقبض والدفع والرصيد السابق وحدها،
--     وجوابه يزيد مفتاح reversal (القيد العكسيّ) على ما في العقد، وجواب القبض والدفع entry.amount بإشارته كما في الورقة.
--   • جواب الكتابة: line = صفّ الورقة للقيد إن سُعِّر السطر، ولسطر «باقٍ» صفّه، وللملغى صفّ أصله بحالته void. والإعادة بالمرجع ترجع الجواب المحفوظ
--     نفسه ما لم يُلغَ ما كتبته (السطر أو تسعيره أو النقل أو القبض أو الصرف أو الرصيد السابق)، وبعد إلغائه id_conflict بجملة تسمّي الإلغاء (المراجعة
--     الثانية DB-W2، كـrecord_purchase في 0020 وrecord_sale_v2 في 0033: «سُجّل» لشيء أُلغي يجعل الشاشة تقول ما لم يبقَ). ومعرّفٌ يستعمله مرجعان
--     معاً: الثاني ينتظر ثمّ id_reused بجملته لا جملة المفتاح الأساسيّ (DB-W5). وجواب النقل يزيد note وstatus.
--   • price_on في سطر «باقٍ» حيّ: اليوم الذي سيُكتب به قيده إن سُعِّر الآن (private.account_price_on، مرآة التسعير)، وsection_accounts.today يوم الخادم
--     (UIF-5: الشاشة كانت تخمّنهما من ساعة الجهاز).
--   • القرّاء لا تعرض حساب النظام «زبون نقديّ» (كسجلّ العملاء 0042)، والقسم خارج نطاق القارئ أرقامه أصفار (in_scope = false)؛ وlines في
--     section_accounts عدد صفوف الورقة، وlast_on آخر تاريخ قيد أو سطر؛ وconverted وunrated بلا القيد المُلغى وعكسه؛ وaccount_form_options.section
--     رمز القسم؛ وfx_box_statement بلا صندوق box = null بأصفار. وp_halls بقيمة JSON null كأنّه بلا قاعات.
--   • p_currency في السطر والنقل عملة الحساب التي رأتها الشاشة، شرطٌ تحت قفل الجهة (currency_required وcurrency_changed): حسابٌ غير مسجَّل فُتح
--     بالدولار من جهاز آخر لا يجعل مبلغاً كُتب بالدينار دولاراً (مراجعة الدمج).
--   • فحوص التاريخ في النقل لكلّ وحدة مرّة بترتيب المعرّف؛ ولا سياسة جديدة على audit_log (الصفوف الجديدة تُقرأ من سجلّ التدقيق بسياسته القائمة).
-- تراجع: rollback_0044.sql — يرجّع post_receipt_core كما في 0017 وverify_stock كما في 0029 وdelete_hall_blocks وdelete_hall كما في 0039 وdelete_flock
--   كما في 0042 حرفاً، وقيد
--   العدّاد كما في 0029؛ ويُسقط المحفّزات الخمسة على
--   الموجود والدوالّ والجداول الجديدة وعمود account_eggs. **طريق رفض** بأربعة فروع: سطر حسابات (حيّ أو ملغى أو «باقٍ»،
--   ومعه account_eggs > 0)، أو نقل بين حسابين، أو حساب بالدولار (ومعه قيوده وصندوقه وعدّاد UR/UP)، أو حساب دينار فتحه open_account بلا قيد؛ كلّ فرع
--   يوقف التراجع بصوت بلا أن يغيّر شيئاً (بيانات لا يحملها النموذج القديم).
-- تنعاد بأمان: create table/index if not exists، وadd column if not exists، وإسقاط القيد قبل إضافته، والملء on conflict do nothing، وكتل do تفحص الكتالوج
--   قبل المحفّز والسياسة، وcreate or replace للدوالّ، وrevoke وgrant.

set lock_timeout = '5s';


-- ─── أ. الجداول ──────────────────────────────────────────────────────────────────────────────────────────────────
-- سجلّ عملة كلّ حساب (جهة، دفتر): صفّ لا يُعدَّل ولا يُحذف، فعملة الحساب لا تتغيّر بعد فتحه.
create table if not exists public.party_accounts (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null default public.auth_org() references public.orgs (id),
  party_id uuid not null,
  book_id uuid not null,
  currency text not null,
  created_at timestamptz not null default now(),
  created_by uuid default auth.uid(),
  constraint party_accounts_currency_check check (currency in ('IQD', 'USD')),
  unique (org_id, id),
  unique (org_id, party_id, book_id),
  foreign key (org_id, party_id) references public.parties (org_id, id),
  foreign key (org_id, book_id) references public.ledger_books (org_id, id)
);
create index if not exists party_accounts_book on public.party_accounts (org_id, book_id);

-- كلّ (جهة، دفتر) له قيد دينار يُسجَّل حسابَ دينار قبل أيّ محفّز (لا تدقيق لهذا الملء: المحفّز يُنشأ بعده، والإعادة لا تضيف شيئاً).
insert into public.party_accounts (org_id, party_id, book_id, currency)
select distinct e.org_id, e.party_id, e.book_id, 'IQD' from public.party_entries e
on conflict (org_id, party_id, book_id) do nothing;

-- دفتر الدولار: موجب «لنا» (عليه) وسالب «له»، بالسنت، والعكسي بنوع أصله ومبلغه المعاكس وسعره (fx_entries_check).
create table if not exists public.fx_entries (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null default public.auth_org() references public.orgs (id),
  seq bigint not null,
  party_id uuid not null,
  book_id uuid not null,
  kind text not null,
  amount numeric not null,
  rate numeric,
  doc_kind text,
  doc_id uuid,
  doc_no text,
  on_date date not null,
  reverses_entry_id uuid,
  reason text,
  created_at timestamptz not null default now(),
  created_by uuid default auth.uid(),
  constraint fx_entries_kind_check check (kind in ('line', 'payment', 'payout', 'opening', 'offset')),
  constraint fx_entries_amount_check check (abs(amount) < 'Infinity' and amount <> 0 and amount = round(amount, 2) and abs(amount) <= 100000000),
  constraint fx_entries_rate_check check (rate is null or (abs(rate) < 'Infinity' and rate > 0 and rate <= 1000000 and rate = round(rate, 2))),
  constraint fx_entries_sign_check check (case when kind = 'payment' then (amount < 0) = (reverses_entry_id is null)
    when kind = 'payout' then (amount > 0) = (reverses_entry_id is null) else true end),
  constraint fx_entries_doc_check check ((doc_kind is null) = (doc_id is null)),
  constraint fx_entries_doc_kind_check check (doc_kind is null or doc_kind ~ '^[a-z][a-z_]{1,39}$'),
  constraint fx_entries_doc_no_check check (doc_no is null or doc_no ~ '^[A-Z]{2}-[0-9]{4}-[0-9]{4,}$'),
  constraint fx_entries_reason_check check (reason is null or length(btrim(reason)) between 1 and 500),
  constraint fx_entries_on_date_check check (isfinite(on_date)),
  unique (org_id, id),
  unique (org_id, party_id, book_id, id),
  unique (org_id, party_id, book_id, seq),
  unique (org_id, party_id, book_id, reverses_entry_id),
  foreign key (org_id, party_id) references public.parties (org_id, id),
  foreign key (org_id, book_id) references public.ledger_books (org_id, id),
  foreign key (org_id, party_id, book_id, reverses_entry_id) references public.fx_entries (org_id, party_id, book_id, id)
);
create index if not exists fx_entries_book on public.fx_entries (org_id, book_id);
create index if not exists fx_entries_doc on public.fx_entries (org_id, doc_kind, doc_id);

-- «صندوق الدولار»: واحد فعّال لكلّ منشأة في هذه النسخة (private.fx_box ينشئه عند أوّل قبض أو صرف بالدولار).
create table if not exists public.fx_boxes (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null default public.auth_org() references public.orgs (id),
  name text not null,
  archived_at timestamptz,
  version int not null default 1,
  created_at timestamptz not null default now(),
  created_by uuid default auth.uid(),
  constraint fx_boxes_name_check check (length(btrim(name)) between 1 and 80),
  constraint fx_boxes_version_check check (version >= 1),
  unique (org_id, id)
);
create unique index if not exists fx_boxes_active on public.fx_boxes (org_id) where archived_at is null;

-- حركات صندوق الدولار: القبض من الجهة داخل (+) والدفع لها خارج (−)، وحركة واحدة لكلّ قيد قبض أو دفع، والعكسية لقيده العكسي.
create table if not exists public.fx_box_moves (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null default public.auth_org() references public.orgs (id),
  seq bigint not null,
  box_id uuid not null,
  amount numeric not null,
  kind text not null,
  fx_entry_id uuid not null,
  on_date date not null,
  reverses_move_id uuid,
  note text,
  created_at timestamptz not null default now(),
  created_by uuid default auth.uid(),
  constraint fx_box_moves_amount_check check (abs(amount) < 'Infinity' and amount <> 0 and amount = round(amount, 2) and abs(amount) <= 100000000),
  constraint fx_box_moves_kind_check check (kind in ('party_payment', 'party_payout')),
  constraint fx_box_moves_sign_check check (case when kind = 'party_payment' then (amount > 0) = (reverses_move_id is null)
    else (amount < 0) = (reverses_move_id is null) end),
  constraint fx_box_moves_note_check check (note is null or length(btrim(note)) between 1 and 500),
  constraint fx_box_moves_on_date_check check (isfinite(on_date)),
  unique (org_id, id),
  unique (org_id, box_id, seq),
  unique (org_id, reverses_move_id),
  unique (org_id, fx_entry_id),
  foreign key (org_id, box_id) references public.fx_boxes (org_id, id),
  foreign key (org_id, fx_entry_id) references public.fx_entries (org_id, id),
  foreign key (org_id, reverses_move_id) references public.fx_box_moves (org_id, id)
);

-- سطور الأقسام: العدد والسعر والمبلغ (أو المبلغ وحده للأدوية)، والباقي (amount فارغ) بيعٌ يُسعَّر لاحقاً بلا قيد، و«يدخل المخزن» باستلامه.
create table if not exists public.account_lines (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null default public.auth_org() references public.orgs (id),
  party_id uuid not null,
  book_id uuid not null,
  section text not null,
  currency text not null,
  direction smallint not null,
  qty numeric,
  qty_unit text,
  price numeric,
  price_unit text,
  amount numeric,
  rate numeric,
  item_id uuid,
  store boolean not null default false,
  receipt_id uuid,
  receipt_line_id uuid,
  warehouse_id uuid,
  stock_unit_price numeric,
  on_date date not null,
  note text,
  entry_id uuid,
  priced_on date,
  status text not null default 'live',
  void_reason text,
  voided_at timestamptz,
  voided_by uuid,
  version int not null default 1,
  created_at timestamptz not null default now(),
  created_by uuid default auth.uid(),
  constraint account_lines_section_check check (section in ('chicks', 'hatching_eggs', 'table_eggs', 'feed', 'medicine')),
  constraint account_lines_currency_check check (currency = 'IQD' or (currency = 'USD' and section in ('hatching_eggs', 'medicine'))),
  constraint account_lines_direction_check check (direction in (-1, 1) and (direction = 1 or section in ('feed', 'medicine'))),
  constraint account_lines_qty_check check (qty is null or (abs(qty) < 'Infinity' and qty > 0 and qty = round(qty, 3)
    and qty <= case when qty_unit in ('kg', 'base') then 100000000 when qty_unit = 'bag' then 1000000 else 10000000 end)),
  constraint account_lines_shape_check check (coalesce(case section
    when 'chicks' then qty_unit = 'chick' and price_unit = 'chick' and item_id is null and qty = trunc(qty)
    when 'hatching_eggs' then qty_unit = 'egg' and price_unit = 'egg' and item_id is null and qty = trunc(qty)
    when 'table_eggs' then qty_unit = 'egg' and price_unit = 'carton' and item_id is null and qty = trunc(qty)
    when 'feed' then qty_unit in ('kg', 'bag') and price_unit = qty_unit and item_id is not null and (qty_unit = 'kg' or qty = trunc(qty))
    when 'medicine' then (qty is null and qty_unit is null and price is null and price_unit is null and item_id is null and not store)
      or (qty is not null and qty_unit = 'base' and price_unit = 'base' and item_id is not null and store)
  end, false)),
  constraint account_lines_price_check check (price is null or (abs(price) < 'Infinity' and price > 0 and price = round(price, 4)
    and (currency = 'USD' or price = round(price, 2)))),
  constraint account_lines_amount_check check (amount is null or (abs(amount) < 'Infinity' and amount > 0 and amount = round(amount, 2)
    and (currency = 'USD' or amount = round(amount, 0)) and amount <= case when currency = 'USD' then 100000000 else 100000000000 end)),
  constraint account_lines_rate_check check (rate is null or (currency = 'USD' and abs(rate) < 'Infinity' and rate > 0 and rate <= 1000000 and rate = round(rate, 2))),
  constraint account_lines_pending_check check (case when amount is null
    then direction = 1 and qty is not null and price is null and not store and entry_id is null and priced_on is null
    else entry_id is not null and priced_on is not null and (price is not null or qty is null) end),
  constraint account_lines_store_check check (case when store
    then direction = -1 and section in ('feed', 'medicine') and item_id is not null and amount is not null and receipt_id is not null
      and receipt_line_id is not null and warehouse_id is not null and stock_unit_price is not null
    else receipt_id is null and receipt_line_id is null and warehouse_id is null and stock_unit_price is null end),
  constraint account_lines_stock_price_check check (stock_unit_price is null or (abs(stock_unit_price) < 'Infinity' and stock_unit_price > 0
    and stock_unit_price = round(stock_unit_price, 2))),
  constraint account_lines_status_check check ((status = 'live' and void_reason is null and voided_at is null)
    or (status = 'void' and void_reason is not null and length(btrim(void_reason)) between 1 and 500 and voided_at is not null)),
  constraint account_lines_version_check check (version >= 1),
  constraint account_lines_note_check check (note is null or length(btrim(note)) between 1 and 500),
  constraint account_lines_dates_check check (isfinite(on_date) and (priced_on is null or (isfinite(priced_on) and priced_on >= on_date))),
  unique (org_id, id),
  unique (org_id, receipt_id),
  unique (org_id, receipt_line_id),
  foreign key (org_id, party_id) references public.parties (org_id, id),
  foreign key (org_id, book_id) references public.ledger_books (org_id, id),
  foreign key (org_id, item_id) references public.items (org_id, id),
  foreign key (org_id, warehouse_id) references public.warehouses (org_id, id),
  foreign key (org_id, receipt_id) references public.receipts (org_id, id),
  foreign key (org_id, receipt_line_id) references public.receipt_lines (org_id, id)
);
create index if not exists account_lines_account on public.account_lines (org_id, party_id, book_id, on_date);
create index if not exists account_lines_book on public.account_lines (org_id, book_id);
create index if not exists account_lines_item on public.account_lines (org_id, item_id);
create index if not exists account_lines_warehouse on public.account_lines (org_id, warehouse_id);
create index if not exists account_lines_entry on public.account_lines (org_id, entry_id) where entry_id is not null;

-- من أيّ قاعة خرج بيض سطر البيض: صفّ لكلّ (سطر، وجبة) لا يُعدَّل، والإلغاء على السطر نفسه.
create table if not exists public.account_line_halls (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null default public.auth_org() references public.orgs (id),
  line_id uuid not null,
  flock_id uuid not null,
  hall_id uuid not null,
  site_id uuid not null,
  division_id uuid not null,
  on_date date not null,
  eggs integer not null,
  created_at timestamptz not null default now(),
  created_by uuid default auth.uid(),
  constraint account_line_halls_eggs_check check (eggs between 1 and 10000000),
  constraint account_line_halls_on_date_check check (isfinite(on_date)),
  unique (org_id, id),
  unique (org_id, line_id, flock_id),
  foreign key (org_id, line_id) references public.account_lines (org_id, id),
  foreign key (org_id, flock_id) references public.flocks (org_id, id),
  foreign key (org_id, division_id, site_id, hall_id) references public.halls (org_id, division_id, site_id, id)
);
create index if not exists account_line_halls_flock on public.account_line_halls (org_id, flock_id, on_date);
create index if not exists account_line_halls_hall on public.account_line_halls (org_id, division_id, site_id, hall_id);

-- النقل بين حسابين بالعملة نفسها: قيدا offset أصليّان بالرقم نفسه (OF)، المصدر «له» والمستلم «لنا».
create table if not exists public.account_transfers (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null default public.auth_org() references public.orgs (id),
  currency text not null,
  amount numeric not null,
  on_date date not null,
  doc_no text not null,
  from_party_id uuid not null,
  from_book_id uuid not null,
  to_party_id uuid not null,
  to_book_id uuid not null,
  from_entry_id uuid not null,
  to_entry_id uuid not null,
  note text,
  status text not null default 'live',
  void_reason text,
  voided_at timestamptz,
  voided_by uuid,
  created_at timestamptz not null default now(),
  created_by uuid default auth.uid(),
  constraint account_transfers_currency_check check (currency in ('IQD', 'USD')),
  constraint account_transfers_amount_check check (abs(amount) < 'Infinity' and amount > 0 and amount = round(amount, 2)
    and (currency = 'USD' or amount = round(amount, 0)) and amount <= case when currency = 'USD' then 100000000 else 100000000000 end),
  constraint account_transfers_doc_no_check check (doc_no ~ '^OF-[0-9]{4}-[0-9]{4,}$'),
  constraint account_transfers_sides_check check (from_party_id <> to_party_id or from_book_id <> to_book_id),
  constraint account_transfers_note_check check (note is null or length(btrim(note)) between 1 and 500),
  constraint account_transfers_status_check check ((status = 'live' and void_reason is null and voided_at is null)
    or (status = 'void' and void_reason is not null and length(btrim(void_reason)) between 1 and 500 and voided_at is not null)),
  constraint account_transfers_on_date_check check (isfinite(on_date)),
  unique (org_id, id),
  unique (org_id, doc_no),
  foreign key (org_id, from_party_id) references public.parties (org_id, id),
  foreign key (org_id, from_book_id) references public.ledger_books (org_id, id),
  foreign key (org_id, to_party_id) references public.parties (org_id, id),
  foreign key (org_id, to_book_id) references public.ledger_books (org_id, id)
);
create index if not exists account_transfers_from_party on public.account_transfers (org_id, from_party_id);
create index if not exists account_transfers_from_book on public.account_transfers (org_id, from_book_id);
create index if not exists account_transfers_to_party on public.account_transfers (org_id, to_party_id);
create index if not exists account_transfers_to_book on public.account_transfers (org_id, to_book_id);

-- التسويق: ما جاء منه من سطور الحسابات (eggs يبقى التسويق كلّه كما يقرؤه كلّ قارئ).
alter table public.flock_day_eggs_out add column if not exists account_eggs integer not null default 0;
alter table public.flock_day_eggs_out drop constraint if exists flock_day_eggs_out_account_eggs_check;
alter table public.flock_day_eggs_out add constraint flock_day_eggs_out_account_eggs_check
  check (account_eggs >= 0 and (account_eggs = 0 or (eggs is not null and eggs >= account_eggs)));

alter table public.party_accounts enable row level security;
alter table public.fx_entries enable row level security;
alter table public.fx_boxes enable row level security;
alter table public.fx_box_moves enable row level security;
alter table public.account_lines enable row level security;
alter table public.account_line_halls enable row level security;
alter table public.account_transfers enable row level security;

do $$
declare
  t text;
  p record;
begin
  -- الدفاتر الثابتة: السجلّ وقيود الدولار وحركات صندوقه وقاعات السطور تُضاف ولا تُعدَّل ولا تُحذف (FOUNDATION ٤٣٧).
  foreach t in array array['party_accounts', 'fx_entries', 'fx_box_moves', 'account_line_halls'] loop
    execute format('create or replace trigger %I before update or delete on public.%I for each row execute function private.reject_change()', t || '_append_only', t);
    execute format('create or replace trigger %I before truncate on public.%I for each statement execute function private.reject_change()', t || '_no_truncate', t);
  end loop;
  foreach t in array array['party_accounts', 'fx_entries', 'fx_boxes', 'fx_box_moves', 'account_lines', 'account_line_halls', 'account_transfers'] loop
    execute format('create or replace trigger %I after insert or update or delete on public.%I for each row execute function private.audit_row()', 'audit_' || t, t);
  end loop;
  -- القراءة (select وحده): السجلّ وقيود الدولار والسطور بنطاق دفترها، والنقل بنطاق أحد دفتريه، والصندوق وحركاته وقاعات السطور بالمنشأة؛
  -- وكلّها عدا الصندوق لمن يرى الحسابات (مقيِّدة، §2.8). لا كتابة مباشرة: الدوالّ وحدها.
  for p in
    select * from (values
      ('party_accounts', 'party_accounts_read', 'org_id = (select public.auth_org()) and (select public.in_scope_book(book_id))'),
      ('fx_entries', 'fx_entries_read', 'org_id = (select public.auth_org()) and (select public.in_scope_book(book_id))'),
      ('fx_boxes', 'fx_boxes_read', 'org_id = (select public.auth_org())'),
      ('fx_box_moves', 'fx_box_moves_read', 'org_id = (select public.auth_org())'),
      ('account_lines', 'account_lines_read', 'org_id = (select public.auth_org()) and (select public.in_scope_book(book_id))'),
      ('account_line_halls', 'account_line_halls_read', 'org_id = (select public.auth_org())'),
      ('account_transfers', 'account_transfers_read',
        'org_id = (select public.auth_org()) and ((select public.in_scope_book(from_book_id)) or (select public.in_scope_book(to_book_id)))')
    ) as x(tbl, name, cond)
  loop
    if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = p.tbl and policyname = p.name) then
      execute format('create policy %I on public.%I for select to authenticated using (%s)', p.name, p.tbl, p.cond);
    end if;
  end loop;
  foreach t in array array['party_accounts', 'fx_entries', 'fx_box_moves', 'account_lines', 'account_line_halls', 'account_transfers'] loop
    if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = t and policyname = t || '_accounts_only') then
      execute format('create policy %I on public.%I as restrictive for select to authenticated using ((select public.can_see_accounts()))', t || '_accounts_only', t);
    end if;
  end loop;
end
$$;

revoke all on table public.party_accounts, public.fx_entries, public.fx_boxes, public.fx_box_moves, public.account_lines, public.account_line_halls,
  public.account_transfers from anon, authenticated;
grant select on table public.party_accounts, public.fx_entries, public.fx_boxes, public.fx_box_moves, public.account_lines, public.account_line_halls,
  public.account_transfers to authenticated;
revoke truncate on table public.party_accounts, public.fx_entries, public.fx_boxes, public.fx_box_moves, public.account_lines, public.account_line_halls,
  public.account_transfers from service_role;


-- ─── ب. المساعدات ────────────────────────────────────────────────────────────────────────────────────────────────
-- الأقسام الخمسة بترتيبها: كلّ قسم دفتر قائم (نوع الوحدة ورمز الدفتر) وعملاته.
create or replace function private.account_section_defs()
returns table (code text, ord int, division_kind text, book_code text, currencies text[], label text)
language sql immutable set search_path = public, pg_temp as $$
  values ('chicks', 1, 'hatchery', 'chicks', array['IQD'], 'الأفراخ'),
    ('hatching_eggs', 2, 'hatchery', 'hatching_eggs', array['IQD', 'USD'], 'بيض التفقيس'),
    ('table_eggs', 3, 'layer', 'main', array['IQD'], 'بيض المائدة'),
    ('feed', 4, 'feed_mill', 'main', array['IQD'], 'مواد العلف'),
    ('medicine', 5, 'medicine', 'main', array['IQD', 'USD'], 'الأدوية')
$$;

-- دفتر القسم في منشأة الكاتب (section_unknown لقسم غير معروف).
create or replace function private.section_book(p_section text) returns public.ledger_books
language plpgsql stable security definer set search_path = public, pg_temp as $$
declare
  v_kind text;
  v_code text;
  v_label text;
  b public.ledger_books;
begin
  select d.division_kind, d.book_code, d.label into v_kind, v_code, v_label from private.account_section_defs() d where d.code = p_section;
  if not found then
    raise exception 'section_unknown' using hint = 'هذا القسم غير معروف. حدّث الشاشة واختر قسماً من «الحسابات».';
  end if;
  select k.* into b from public.ledger_books k join public.divisions d on d.org_id = k.org_id and d.id = k.division_id
  where k.org_id = public.auth_org() and d.kind = v_kind and k.code = v_code;
  if b.id is null then
    raise exception 'book_not_found' using hint = format('لم يوجد دفتر «%s» في منشأتك. راجع الدعم.', v_label);
  end if;
  return b;
end
$$;

-- قسم الدفتر (أو فارغ لدفتر خارج الأقسام).
create or replace function private.book_section(p_book uuid) returns text
language sql stable security definer set search_path = public, pg_temp as $$
  select s.code from public.ledger_books k
  join public.divisions d on d.org_id = k.org_id and d.id = k.division_id
  join private.account_section_defs() s on s.division_kind = d.kind and s.book_code = k.code
  where k.id = p_book
$$;

-- أرقام المال نصوصاً: الدينار صحيحاً («1250000») والدولار بمرتبتين («1234.50»).
create or replace function private.acct_money(p_amount numeric, p_currency text) returns text
language sql immutable set search_path = public, pg_temp as $$
  select case when p_amount is null then null when p_currency = 'USD' then round(p_amount, 2)::text else round(p_amount, 0)::text end
$$;

-- رقم بلا أصفار زائدة بعد الفاصلة (السعر وسعر الصرف والكيلو).
create or replace function private.acct_num(p_value numeric) returns text
language sql immutable set search_path = public, pg_temp as $$
  select trim_scale(p_value)::text
$$;

-- الكمية: البيض والأفراخ والأكياس أعداداً صحيحة، والكيلو ووحدة الأساس نصّاً.
create or replace function private.acct_qty(p_qty numeric, p_unit text) returns jsonb
language sql immutable set search_path = public, pg_temp as $$
  select case when p_qty is null then 'null'::jsonb when p_unit in ('egg', 'chick', 'bag') then to_jsonb(p_qty::bigint)
    else to_jsonb(trim_scale(p_qty)::text) end
$$;

-- الكيس 50 كيلو.
create or replace function private.bag_kg() returns int
language sql immutable set search_path = public, pg_temp as $$
  select 50
$$;

-- صندوق الدولار الفعّال للمنشأة، يُنشأ «صندوق الدولار» عند أوّل حاجة (الفريد الجزئيّ يرتّب إنشاءين متزامنين).
create or replace function private.fx_box() returns public.fx_boxes
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_org uuid := public.auth_org();
  x public.fx_boxes;
begin
  select * into x from public.fx_boxes where org_id = v_org and archived_at is null;
  if x.id is null then
    insert into public.fx_boxes (org_id, name) values (v_org, 'صندوق الدولار')
    on conflict (org_id) where archived_at is null do nothing;
    select * into x from public.fx_boxes where org_id = v_org and archived_at is null;
  end if;
  return x;
end
$$;

-- الصندوق ورصيده بالدولار.
create or replace function private.fx_box_json(p_box uuid) returns jsonb
language sql stable security definer set search_path = public, pg_temp as $$
  select jsonb_build_object('id', x.id, 'name', x.name,
    'balance', round(coalesce((select sum(m.amount) from public.fx_box_moves m where m.org_id = x.org_id and m.box_id = x.id), 0), 2)::text)
  from public.fx_boxes x where x.id = p_box
$$;

-- عملة الحساب المسجَّلة (فارغة لحساب لم يُسجَّل: يُقرأ ديناراً).
create or replace function private.account_currency(p_party uuid, p_book uuid) returns text
language sql stable security definer set search_path = public, pg_temp as $$
  select a.currency from public.party_accounts a where a.org_id = public.auth_org() and a.party_id = p_party and a.book_id = p_book
$$;

-- رصيد الحساب حتى اليوم بعملته.
create or replace function private.account_balance(p_party uuid, p_book uuid, p_currency text) returns numeric
language sql stable security definer set search_path = public, pg_temp as $$
  select case when p_currency = 'USD'
    then coalesce((select sum(e.amount) from public.fx_entries e where e.org_id = public.auth_org() and e.party_id = p_party and e.book_id = p_book
      and e.on_date <= public.app_today()), 0)
    else coalesce((select sum(e.amount) from public.party_entries e where e.org_id = public.auth_org() and e.party_id = p_party and e.book_id = p_book
      and e.on_date <= public.app_today()), 0)
  end
$$;

-- القارئ: من يرى الحسابات (كـparties_register).
create or replace function private.accounts_reader() returns void
language plpgsql stable security definer set search_path = public, pg_temp as $$
begin
  if not (public.can('accounts.view') and public.can_see_accounts()) then
    raise exception 'forbidden' using hint = 'لست عضواً فعّالاً في منشأة.';
  end if;
end
$$;

-- سعر الصرف: دينار لكلّ دولار، أكبر من صفر حتى 1,000,000، بمرتبتين.
create or replace function private.check_rate(p_rate numeric) returns numeric
language plpgsql immutable set search_path = public, pg_temp as $$
begin
  if p_rate is null or not (abs(p_rate) < 'Infinity') or p_rate <= 0 or p_rate > 1000000 or p_rate <> round(p_rate, 2) then
    raise exception 'bad_rate' using hint = 'سعر الصرف دينار لكلّ دولار: أكبر من صفر حتى 1,000,000، بمرتبتين عشريتين كحدّ أقصى.';
  end if;
  return p_rate;
end
$$;

-- مبلغ موجب بعملة الحساب: الدينار صحيح حتى 100,000,000,000، والدولار بالسنت حتى 100,000,000.
create or replace function private.check_account_amount(p_amount numeric, p_currency text) returns numeric
language plpgsql immutable set search_path = public, pg_temp as $$
begin
  if p_currency = 'USD' then
    if p_amount is null or not (abs(p_amount) < 'Infinity') then
      raise exception 'amount_required' using hint = 'اكتب المبلغ رقماً.';
    end if;
    if p_amount <= 0 then
      raise exception 'amount_not_positive' using hint = 'المبلغ أكبر من صفر.';
    end if;
    if p_amount <> round(p_amount, 2) then
      raise exception 'amount_not_cents' using hint = 'مبالغ الدولار بالسنت: مرتبتان عشريتان كحدّ أقصى.';
    end if;
    if p_amount > 100000000 then
      raise exception 'amount_over' using hint = 'المبلغ أكبر من الحدّ (100,000,000 دولار). راجع الرقم.';
    end if;
  else
    perform private.check_amount(p_amount, true);
    if p_amount > 100000000000 then
      raise exception 'amount_over' using hint = 'المبلغ أكبر من الحدّ (100,000,000,000 دينار). راجع الرقم.';
    end if;
  end if;
  return p_amount;
end
$$;

-- ─── ج. المحفّزات ────────────────────────────────────────────────────────────────────────────────────────────────
-- ١) كلّ قيد دينار يسجّل حسابه ديناراً إن لم يُسجَّل، ولا يُكتب على حساب دولار. القفل الفريد على السجلّ يرتّب فتح حساب دولار ضدّ قيد
--    دينار متزامن: الثاني ينتظر الأوّل ثمّ يرى عملته (جملة جديدة بلقطة جديدة).
create or replace function private.party_entries_account() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_currency text;
  v_party text;
  v_book text;
begin
  insert into public.party_accounts (org_id, party_id, book_id, currency) values (new.org_id, new.party_id, new.book_id, 'IQD')
  on conflict (org_id, party_id, book_id) do nothing;
  select a.currency into v_currency from public.party_accounts a where a.org_id = new.org_id and a.party_id = new.party_id and a.book_id = new.book_id;
  if v_currency = 'USD' then
    select p.name into v_party from public.parties p where p.org_id = new.org_id and p.id = new.party_id;
    select b.name into v_book from public.ledger_books b where b.org_id = new.org_id and b.id = new.book_id;
    raise exception 'account_in_usd' using hint = format('حساب «%s» في «%s» بالدولار، فلا يُكتب عليه قيد بالدينار: القبض والصرف له من ورقته في «الحسابات»، وشراءٌ بالدولار دخل المخزن يُصحَّح بإلغاء سطره ثمّ كتابته من جديد.', v_party, v_book);
  end if;
  return new;
end
$$;

-- ٢) قيد الدولار على حساب مسجَّل بالدولار وحده.
create or replace function private.fx_entries_account() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_party text;
  v_book text;
begin
  if not exists (select 1 from public.party_accounts a where a.org_id = new.org_id and a.party_id = new.party_id and a.book_id = new.book_id
      and a.currency = 'USD') then
    select p.name into v_party from public.parties p where p.org_id = new.org_id and p.id = new.party_id;
    select b.name into v_book from public.ledger_books b where b.org_id = new.org_id and b.id = new.book_id;
    raise exception 'account_not_usd' using hint = format('حساب «%s» في «%s» ليس بالدولار، فلا يُكتب عليه قيد بالدولار.', v_party, v_book);
  end if;
  return new;
end
$$;

-- العكسي بنوع أصله ومبلغه المعاكس وسعره، ولا يُعكس عكسي (مرآة party_entries_check).
create or replace function private.fx_entries_check() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  o public.fx_entries;
begin
  if new.reverses_entry_id is not null then
    select * into o from public.fx_entries where org_id = new.org_id and id = new.reverses_entry_id;
    if o.id is null or o.kind <> new.kind or o.amount <> -new.amount or o.reverses_entry_id is not null or o.rate is distinct from new.rate then
      raise exception 'reversal_mismatch' using hint = 'القيد العكسي يأخذ نوع أصله ومبلغه بإشارة معاكسة وسعر صرفه، ولا يُعكس قيد عكسي.';
    end if;
  end if;
  return new;
end
$$;

create or replace function private.fx_entries_seq() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  new.seq := coalesce((select max(e.seq) from public.fx_entries e
    where e.org_id = new.org_id and e.party_id = new.party_id and e.book_id = new.book_id), 0) + 1;
  return new;
end
$$;

create or replace function private.fx_box_moves_seq() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  new.seq := coalesce((select max(m.seq) from public.fx_box_moves m where m.org_id = new.org_id and m.box_id = new.box_id), 0) + 1;
  return new;
end
$$;

-- الحركة العكسية بصندوق أصلها ونوعه ومبلغه المعاكس، ولا تُعكس عكسية.
create or replace function private.fx_box_moves_check() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  o public.fx_box_moves;
begin
  if new.reverses_move_id is not null then
    select * into o from public.fx_box_moves where org_id = new.org_id and id = new.reverses_move_id;
    if o.id is null or o.box_id <> new.box_id or o.kind <> new.kind or o.amount <> -new.amount or o.reverses_move_id is not null then
      raise exception 'reversal_mismatch' using hint = 'الحركة العكسية تأخذ صندوق أصلها ونوعه ومبلغه بإشارة معاكسة، ولا تُعكس حركة عكسية.';
    end if;
  end if;
  return new;
end
$$;

-- ٣) التسويق الذي جاء من «الحسابات» لا يُكتب باليد: كاتبا الورقة والجولة القديمان (set_flock_eggs_out وadd_flock_eggs_out) كما هما.
create or replace function private.flock_day_eggs_out_accounts() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_hall text;
begin
  if new.account_eggs is distinct from old.account_eggs then
    if coalesce(new.eggs, 0) - new.account_eggs <> coalesce(old.eggs, 0) - old.account_eggs then
      raise exception 'eggs_out_mismatch' using hint = 'تسويق «الحسابات» يتغيّر مع مجموع التسويق بالمقدار نفسه.';
    end if;
  elsif old.account_eggs > 0 and new.eggs is distinct from old.eggs then
    select h.name into v_hall from public.halls h where h.org_id = old.org_id and h.id = old.hall_id;
    raise exception 'eggs_out_by_accounts' using hint = format('تسويق يوم %s في «%s» يأتي من «الحسابات» (%s بيضة من سطور البيع)، فلا يُكتب باليد. صحّحه من الحساب الذي باع.',
      to_char(old.on_date, 'DD/MM/YYYY'), v_hall, to_char(old.account_eggs, 'FM99,999,990'));
  end if;
  return new;
end
$$;

-- ٤) حذف القاعة (0039 يجعل الوجبة void) لا يمرّ وبيضها مبيع في سطر حيّ.
create or replace function private.flocks_void_egg_sales() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_party text;
begin
  select p.name into v_party
  from public.account_line_halls x
  join public.account_lines l on l.org_id = x.org_id and l.id = x.line_id
  join public.parties p on p.org_id = l.org_id and p.id = l.party_id
  where x.org_id = new.org_id and x.flock_id = new.id and l.status = 'live'
  order by l.on_date, l.id limit 1;
  if found then
    raise exception 'hall_has_egg_sales' using hint = format('بيع من بيض هذه القاعة في «الحسابات» لـ«%s»؛ ألغِ السطر أوّلاً ثمّ احذف القاعة.', v_party);
  end if;
  return new;
end
$$;

-- ٥) استلام سطر حسابات حيّ لا يُلغى إلّا من سطره (void_account_line يضع العلم poultry.account_void = معرّف السطر).
create or replace function private.receipts_account_void() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  l public.account_lines;
  v_party text;
  v_label text;
begin
  select * into l from public.account_lines x where x.org_id = new.org_id and x.receipt_id = new.id and x.status = 'live';
  if l.id is not null and current_setting('poultry.account_void', true) is distinct from l.id::text then
    select p.name into v_party from public.parties p where p.org_id = l.org_id and p.id = l.party_id;
    select d.label into v_label from private.account_section_defs() d where d.code = l.section;
    raise exception 'receipt_from_account' using hint = format('هذا الشراء سُجّل من حساب «%s» في «%s»؛ ألغِه من سطره هناك.', v_party, v_label);
  end if;
  return new;
end
$$;

-- ٦) لا تُؤرشف جهة لها رصيد دولار (نمط parties_check، بعده: هو يأخذ قفل الجهة)، ولا جهة لها «باقٍ» حيّ بلا سعر (DB-R2: لا يُسعَّر على جهة
--    مؤرشفة، فكان يبقى معلّقاً)؛ والفحصان تحت قفل الجهة نفسه الذي يأخذه كلّ كاتب سطر قبل قراءتها.
create or replace function private.parties_usd_archive() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_book text;
  v_label text;
  v_on date;
begin
  set local lock_timeout = '5s';
  perform pg_advisory_xact_lock(hashtextextended('party:' || new.id::text, 0));
  select b.name into v_book
  from public.fx_entries e join public.ledger_books b on b.org_id = e.org_id and b.id = e.book_id
  where e.org_id = new.org_id and e.party_id = new.id
  group by b.id, b.name having sum(e.amount) <> 0
  order by b.name collate "C" limit 1;
  if v_book is not null then
    raise exception 'party_has_balance' using hint = format('للجهة «%s» رصيد بالدولار في «%s»، فلا تُؤرشف حتى تُسوّى أرصدتها في كل الدفاتر.', new.name, v_book);
  end if;
  select d.label, l.on_date into v_label, v_on
  from public.account_lines l join private.account_section_defs() d on d.code = l.section
  where l.org_id = new.org_id and l.party_id = new.id and l.status = 'live' and l.amount is null
  order by l.on_date, d.ord, l.id limit 1;
  if v_on is not null then
    raise exception 'party_has_pending' using hint = format('للجهة «%s» سطرٌ باقٍ بلا سعر في «%s» يوم %s، فلا تُؤرشف حتى يُسعَّر أو يُلغى من ورقة حسابها.',
      new.name, v_label, to_char(v_on, 'DD/MM/YYYY'));
  end if;
  return new;
end
$$;

create or replace trigger party_entries_account before insert on public.party_entries for each row execute function private.party_entries_account();
create or replace trigger fx_entries_account before insert on public.fx_entries for each row execute function private.fx_entries_account();
create or replace trigger fx_entries_check before insert on public.fx_entries for each row execute function private.fx_entries_check();
create or replace trigger fx_entries_seq before insert on public.fx_entries for each row execute function private.fx_entries_seq();
create or replace trigger fx_box_moves_check before insert on public.fx_box_moves for each row execute function private.fx_box_moves_check();
create or replace trigger fx_box_moves_seq before insert on public.fx_box_moves for each row execute function private.fx_box_moves_seq();
create or replace trigger flock_day_eggs_out_accounts before update on public.flock_day_eggs_out for each row
  execute function private.flock_day_eggs_out_accounts();
create or replace trigger flocks_void_egg_sales before update of status on public.flocks for each row
  when (new.status = 'void' and old.status is distinct from 'void') execute function private.flocks_void_egg_sales();
create or replace trigger receipts_account_void before update of status on public.receipts for each row
  when (new.status = 'void' and old.status is distinct from 'void') execute function private.receipts_account_void();
create or replace trigger parties_usd_archive before update of archived_at on public.parties for each row
  when (new.archived_at is not null and old.archived_at is null) execute function private.parties_usd_archive();

-- ٧) حذف القاعة يقول بيع البيض قبل الضغط (مراجعة الدمج): delete_hall_blocks وdelete_hall بجسميهما الأخيرين في 0039، والزيادة وحدها: منعٌ egg_sales
--    بعد بيع الطيور تقرؤه المعاينة (delete_hall_preview)، ويرميه الكاتب hall_has_egg_sales برمز المحفّز flocks_void_egg_sales وجملة المعاينة. المحفّز
--    يبقى لأيّ طريق آخر يلغي الوجبة. وبلا تغيير في البصمة (delete_hall_plan): سطرٌ يُكتب بعد المعاينة يُرى تحت أقفال الكاتب (السطر يقفل الوجبة
--    for update، والكاتب for no key update، فلا يمرّ أحدهما والآخر ممسك).
create or replace function private.delete_hall_blocks(h public.halls, f public.flocks) returns jsonb
language plpgsql stable security definer set search_path = public, pg_temp as $$
declare
  v_blocks jsonb := '[]'::jsonb;
  v_list text;
  v_n int;
  v_lock date;
  v_from date;
begin
  -- ١) الصلاحية أوّلاً ووحدها (E49: لا يُسمّى شيء من قاعة خارج النطاق ولا من فوجها): حقل القاعة بنطاق الكاتب، وإدارة القاعات، ولما يُلغى من
  --    صرف فعل الإلغاء ومخازنه بنطاقه، كإلغاء الصرف (void_flock_issue: الحركة العكسية تُكتب في مخزن الصرف).
  if not public.in_scope_site(h.site_id) then
    return jsonb_build_array(jsonb_build_object('code', 'permission', 'text',
      format('القاعة «%s» خارج نطاقك، فلا تحذفها. اطلب من مالك المنشأة إضافة حقلها إلى نطاقك.', h.name)));
  end if;
  if not public.can('flock.manage') then
    return jsonb_build_array(jsonb_build_object('code', 'permission', 'text', 'حذف القاعة لمن يدير القاعات، ودورك لا يديرها.'));
  end if;
  if f.id is not null and exists (select 1 from public.flock_issues x where x.org_id = f.org_id and x.flock_id = f.id and x.status = 'posted') then
    if not public.can('void') then
      return jsonb_build_array(jsonb_build_object('code', 'permission', 'text',
        'في فوج القاعة صرف من المخزن يُلغى بحذفها، وإلغاء المستندات ليس من صلاحية دورك.'));
    end if;
    select string_agg(format('«%s»', w.name), '، ' order by w.name collate "C", w.id) into v_list
    from public.warehouses w
    where w.org_id = f.org_id and not public.in_scope_wh(w.id)
      and w.id in (select x.warehouse_id from public.flock_issues x where x.org_id = f.org_id and x.flock_id = f.id and x.status = 'posted');
    if v_list is not null then
      return jsonb_build_array(jsonb_build_object('code', 'permission', 'text',
        format('صُرف لفوج القاعة من مخزن خارج نطاقك (%s)، فلا يرجع إليه شيء منك. اطلب الحذف من مالك المنشأة.', v_list)));
    end if;
  end if;
  if f.id is not null then
    -- ٢) بيع الطيور (مال): فواتير مرحَّلة من الفوج.
    select string_agg(b.doc_no, '، ' order by b.doc_no collate "C", b.id), count(*)::int into v_list, v_n
    from public.bird_sales b
    where b.org_id = f.org_id and b.status = 'posted'
      and exists (select 1 from public.bird_sale_sources s where s.org_id = b.org_id and s.sale_id = b.id and s.flock_id = f.id);
    if v_n > 0 then
      v_blocks := v_blocks || jsonb_build_object('code', 'sales', 'text', format('في الفوج بيع طيور (%s %s)؛ ألغِ %s أوّلاً ثمّ احذف القاعة.',
        case when v_n = 1 then 'فاتورة' else 'الفواتير' end, v_list, case when v_n = 1 then 'الفاتورة' else 'الفواتير' end));
    end if;
    -- ٢ب) بيع البيض في «الحسابات» (0044، مال): سطور حيّة باعت من بيض الفوج فملأت تسويقه، وإلغاء الوجبة يرفضه محفّز flocks_void_egg_sales؛ يُقال
    --    هنا قبل الضغط بأسماء الجهات وأقسامها وأيّامها، أوّل ثلاثة بالتاريخ ثمّ الاسم ثمّ عددُها كلّها.
    select count(*)::int, string_agg(z.entry, '، ' order by z.n) filter (where z.n <= 3) into v_n, v_list
    from (select row_number() over (order by l.on_date, p.name collate "C", l.id) as n,
        format('«%s» في «%s» بتاريخ %s', p.name, d.label, to_char(l.on_date, 'DD/MM/YYYY')) as entry
      from public.account_lines l
      join public.parties p on p.org_id = l.org_id and p.id = l.party_id
      join private.account_section_defs() d on d.code = l.section
      where l.org_id = f.org_id and l.status = 'live'
        and exists (select 1 from public.account_line_halls x where x.org_id = l.org_id and x.line_id = l.id and x.flock_id = f.id)) as z;
    if v_n > 0 then
      v_blocks := v_blocks || jsonb_build_object('code', 'egg_sales', 'text', format('بيع بيض من هذه القاعة في «الحسابات»: %s%s؛ ألغِ %s أوّلاً ثمّ احذف القاعة.',
        v_list, case when v_n > 3 then format('، وغيرها (عدد السطور %s)', to_char(v_n, 'FM99,999,990')) else '' end,
        case when v_n = 1 then 'السطر من حسابه' else 'السطور من حساباتها' end));
    end if;
    -- ٣) تذاكر الوزن غير الملغاة (المسوّدة والمكتملة، ولو بفاتورة).
    select string_agg(coalesce(t.ticket_no, format('مسوّدة %s', to_char(t.on_date, 'DD/MM/YYYY'))), '، ' order by t.on_date, t.ticket_no collate "C", t.id),
      count(*)::int
    into v_list, v_n
    from public.weigh_tickets t
    where t.org_id = f.org_id and t.status <> 'void'
      and exists (select 1 from public.weigh_ticket_stops s where s.org_id = t.org_id and s.ticket_id = t.id and s.flock_id = f.id);
    if v_n > 0 then
      v_blocks := v_blocks || jsonb_build_object('code', 'tickets', 'text', format('في الفوج %s (%s)؛ ألغِ %s أوّلاً ثمّ احذف القاعة.',
        case when v_n = 1 then 'تذكرة وزن' else 'تذاكر وزن' end, v_list, case when v_n = 1 then 'التذكرة' else 'التذاكر' end));
    end if;
    -- ٤) علف منقول إلى الفوج من الدورة السابقة وما زال مطبَّقاً: النقل لا يُلغى.
    select string_agg(z.name, '، ' order by z.name collate "C") into v_list
    from (select distinct format('«%s»', i.name) as name
      from public.flock_close_lines l join public.items i on i.org_id = l.org_id and i.id = l.item_id
      where l.org_id = f.org_id and l.to_flock_id = f.id and l.carry_status = 'applied') as z;
    if v_list is not null then
      v_blocks := v_blocks || jsonb_build_object('code', 'carry', 'text', format('في الفوج علف منقول من الدورة السابقة (%s)، والنقل المطبَّق لا يُلغى، فلا تُحذف القاعة وفوجها قائم. أغلق الدورة أوّلاً ثمّ احذف القاعة.', v_list));
    end if;
    -- ٥) قفل الفترة على أيّام الفوج (من تسكينه إلى اليوم، ويوم الإلغاء اليوم).
    select l.locked_through into v_lock from public.period_locks l where l.org_id = f.org_id;
    v_from := coalesce(f.placed_on, f.opened_on);
    if v_lock is not null and v_lock >= v_from then
      v_blocks := v_blocks || jsonb_build_object('code', 'period_locked', 'text', format('الحسابات مقفلة حتى %s، وأيّام الفوج من %s داخلها؛ اطلب من مالك المنشأة فتح الفترة ثمّ احذف القاعة.',
        to_char(v_lock, 'DD/MM/YYYY'), to_char(v_from, 'DD/MM/YYYY')));
    end if;
    -- ٦) و٧) ما يرفض به apply_move عكس حركات الإرسال الأصلية للصرف المرحَّل (مرآة reopen_block لإعادة فتح الدورة في 0029، بترتيبه): تصحيح سعر حيّ
    --    لعائلة الدفعة بعد السحب (شرط private.check_draw_not_revalued: lot_consumed)، ثمّ جرد معتمد لمادّة الحركة بمخزنها في يومها أو بعده ولو بلا فرق
    --    (شرط private.check_move_not_counted: count_superseded). مخزن الجرد مخزن الصرف نفسه، وهو بنطاق الكاتب (أعلاه).
    select string_agg(z.entry, '، ' order by z.item collate "C", z.doc collate "C", z.rev_no, z.id), count(distinct z.id)::int into v_list, v_n
    from (select distinct i.name as item, r.doc_no as doc, v.rev_no, v.id,
        format('«%s» (%s)', i.name, private.stock_doc_label('receipt_revalue', v.id)) as entry
      from public.flock_issues x
      join public.stock_moves m on m.org_id = x.org_id and m.doc_kind = 'flock_issue' and m.doc_id = x.id and m.reverses_move_id is null and m.qty < 0
      join public.stock_lots l on l.org_id = m.org_id and l.id = m.lot_id
      join public.stock_lots o on o.org_id = l.org_id and o.id = coalesce(l.origin_lot_id, l.id) and o.source_kind = 'receipt'
      join public.receipt_revaluations v on v.org_id = m.org_id and v.receipt_line_id = o.source_line_id and v.status = 'posted'
        and (v.marks ->> m.warehouse_id::text)::bigint >= m.seq
      join public.receipts r on r.org_id = v.org_id and r.id = v.receipt_id
      join public.items i on i.org_id = m.org_id and i.id = m.item_id
      where x.org_id = f.org_id and x.flock_id = f.id and x.status = 'posted') as z;
    if v_n > 0 then
      v_blocks := v_blocks || jsonb_build_object('code', 'revalued', 'text', format('أُرسل إلى الفوج قبل تصحيح سعره: %s؛ ألغِ %s أوّلاً ثمّ احذف القاعة.',
        v_list, case when v_n = 1 then 'التصحيح' else 'التصحيحات' end));
    end if;
    select string_agg(z.entry, '، ' order by z.item collate "C", z.counted_on, z.doc collate "C", z.id), count(distinct z.id)::int into v_list, v_n
    from (select distinct i.name as item, c.counted_on, c.doc_no as doc, c.id,
        format('«%s» (الجرد %s في «%s» بتاريخ %s)', i.name, c.doc_no, w.name, to_char(c.counted_on, 'DD/MM/YYYY')) as entry
      from public.flock_issues x
      join public.stock_moves m on m.org_id = x.org_id and m.doc_kind = 'flock_issue' and m.doc_id = x.id and m.reverses_move_id is null and m.qty <> 0
      join public.stock_counts c on c.org_id = m.org_id and c.warehouse_id = m.warehouse_id and c.status = 'approved' and c.counted_on >= m.moved_on
      join public.stock_count_lines n on n.org_id = c.org_id and n.doc_id = c.id and n.item_id = m.item_id and n.snapshot_seq >= m.seq
      join public.items i on i.org_id = m.org_id and i.id = m.item_id
      join public.warehouses w on w.org_id = c.org_id and w.id = c.warehouse_id
      where x.org_id = f.org_id and x.flock_id = f.id and x.status = 'posted') as z;
    if v_n > 0 then
      v_blocks := v_blocks || jsonb_build_object('code', 'counted', 'text', format('أُرسل إلى الفوج قبل جرد مخزنه: %s؛ ألغِ %s أوّلاً ثمّ احذف القاعة.',
        v_list, case when v_n = 1 then 'الجرد' else 'الجرود' end));
    end if;
  else
    -- القاعة بلا فوج قائم: العلف المنقول المعلَّق من دورتها المنتهية يمنع أرشفتها (halls_check)، فيُقال هنا بسببه وما يُفعل.
    select string_agg(z.name, '، ' order by z.name collate "C") into v_list
    from (select distinct format('«%s»', i.name) as name
      from public.flock_close_lines l
      join public.flock_closes c on c.org_id = l.org_id and c.id = l.close_id
      join public.items i on i.org_id = l.org_id and i.id = l.item_id
      where l.org_id = h.org_id and l.hall_id = h.id and l.carry_status = 'pending' and c.status = 'closed') as z;
    if v_list is not null then
      v_blocks := v_blocks || jsonb_build_object('code', 'carry', 'text', format('في القاعة «%s» علف منقول للدورة التالية (%s)؛ أرجِعه إلى مخزن أوّلاً ثمّ احذف القاعة.', h.name, v_list));
    end if;
  end if;
  return v_blocks;
end
$$;

create or replace function public.delete_hall(p_hall uuid, p_expected_version int, p_expected_plan text, p_client_ref uuid) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_fn constant text := 'delete_hall';
  v_org uuid := public.auth_org();
  v_cached jsonb;
  h public.halls;
  f public.flocks;
  x public.flock_issues;
  v_flock uuid;
  v_locked uuid[] := '{}';
  v_now uuid[] := '{}';
  v_items uuid[];
  v_whs uuid[];
  v_block jsonb;
  v_reason text;
  v_back jsonb;
  v_voided int := 0;
begin
  set local lock_timeout = '5s';
  perform private.require('flock.manage');
  v_cached := private.ref_claim(v_fn, p_client_ref, jsonb_build_object('hall', p_hall, 'version', p_expected_version, 'plan', p_expected_plan));
  if v_cached is not null then
    return v_cached;
  end if;

  -- ١) الأقفال بترتيبها الواحد (رأس الهجرة): قفل الفترة للمشاركة، ثمّ القاعة، ثمّ صرف الفوج القائم المرحَّل بترتيب معرّفاته (قبل صفّ الفوج، كإلغاء
  --    الصرف وإلغاء التأشير المربوط)، ثمّ صفّ الفوج، ثمّ المخازن والموادّ، ثمّ الأرصدة، ثمّ تأشيرات «تمّ». القاعة والفوج for no key update: لا يمسّ
  --    الحذف مفتاحاً، والأقوى (for update) يحبس فحص المفتاح الأجنبيّ (key share) لكاتب يمسك الفوج ويضيف صفّاً للقاعة، فيتقافلان.
  perform private.period_guard();
  select * into h from public.halls y where y.org_id = v_org and y.id = p_hall for no key update;
  if h.id is null then
    raise exception 'hall_not_found' using hint = 'هذه القاعة غير موجودة في منشأتك. حدّث الشاشة.';
  end if;
  -- محذوفة من قبل (أو مؤرشفة): الجواب نفسه بلا كتابة، فإعادة بعد جواب ضاع، ولو بمرجع جديد، لا تغيّر شيئاً.
  if h.archived_at is not null then
    return private.ref_store(v_fn, p_client_ref, jsonb_build_object('hall_id', h.id, 'name', h.name, 'deleted', true, 'already', true, 'back', '[]'::jsonb));
  end if;
  -- الفوج القائم في القاعة لا يتبدّل تحت قفلها (التسكين وإعادة الفتح والإغلاق تأخذه)؛ قد يُحذف بلا سجلّ (delete_flock) فيُرى أدناه.
  select y.id into v_flock from public.flocks y where y.org_id = v_org and y.hall_id = h.id and y.status in ('preparing', 'active');
  if v_flock is not null then
    -- المقفول من جملة القفل نفسها (READ COMMITTED: قراءة ثانية لقطة أخرى، درس 2026-11-05).
    select coalesce(array_agg(z.id order by z.id), '{}') into v_locked from (
      select y.id from public.flock_issues y where y.org_id = v_org and y.flock_id = v_flock and y.status = 'posted' order by y.id for update) as z;
    select * into f from public.flocks y where y.org_id = v_org and y.id = v_flock and y.status in ('preparing', 'active') for no key update;
  end if;
  if cardinality(v_locked) > 0 then
    select array_agg(l.item_id order by l.issue_id, l.line_no), array_agg(l.warehouse_id order by l.issue_id, l.line_no) into v_items, v_whs
    from public.flock_issue_lines l where l.org_id = v_org and l.issue_id = any (v_locked);
    perform private.lock_masters(v_whs, v_items, false);
    perform private.lock_balances(v_items, v_whs);
  end if;
  if f.id is not null then
    perform 1 from public.flock_vaccinations m where m.org_id = v_org and m.flock_id = f.id and m.status = 'done' order by m.id for update;
    select coalesce(array_agg(y.id order by y.id), '{}') into v_now from public.flock_issues y where y.org_id = v_org and y.flock_id = f.id and y.status = 'posted';
  end if;

  -- ٢) تحت الأقفال: النسخة، ثمّ البصمة (وصرف جديد بعد قفل الصرف يغيّرها)، ثمّ أوّل منع بسببه وما يُفعل (المنع نفسه الذي يعرضه delete_hall_preview).
  if p_expected_version is null or h.version <> p_expected_version then
    raise exception 'stale_hall' using hint = format('تغيّرت القاعة «%s» من جهاز آخر بعد فتح النافذة. حدّث الشاشة ثمّ احذفها.', h.name);
  end if;
  if p_expected_plan is null or p_expected_plan is distinct from private.delete_hall_plan(h, f) or v_now is distinct from v_locked then
    raise exception 'stale_plan' using hint = 'تغيّر ما في القاعة بعد فتح النافذة. راجع ما سيُحذف ثمّ احذف.';
  end if;
  v_block := private.delete_hall_blocks(h, f) -> 0;
  if v_block ->> 'code' = 'permission' then
    raise exception 'forbidden' using hint = coalesce(v_block ->> 'text', 'لا تملك حذف هذه القاعة.');
  elsif v_block ->> 'code' = 'sales' then
    raise exception 'hall_has_sales' using hint = coalesce(v_block ->> 'text', 'في الفوج بيع طيور؛ ألغِ الفاتورة أوّلاً ثمّ احذف القاعة.');
  elsif v_block ->> 'code' = 'egg_sales' then
    raise exception 'hall_has_egg_sales' using hint = coalesce(v_block ->> 'text', 'بيع بيض من هذه القاعة في «الحسابات»؛ ألغِ السطر من حسابه أوّلاً ثمّ احذف القاعة.');
  elsif v_block ->> 'code' = 'tickets' then
    raise exception 'hall_has_tickets' using hint = coalesce(v_block ->> 'text', 'في الفوج تذكرة وزن؛ ألغِ التذكرة أوّلاً ثمّ احذف القاعة.');
  elsif v_block ->> 'code' = 'carry' then
    raise exception 'hall_has_carry' using hint = coalesce(v_block ->> 'text', 'في القاعة علف منقول بين دورتين؛ عالجه أوّلاً ثمّ احذف القاعة.');
  elsif v_block ->> 'code' = 'period_locked' then
    raise exception 'period_locked' using hint = coalesce(v_block ->> 'text', 'الحسابات مقفلة على أيّام الفوج؛ اطلب من مالك المنشأة فتح الفترة ثمّ احذف القاعة.');
  elsif v_block ->> 'code' = 'revalued' then
    raise exception 'lot_consumed' using hint = coalesce(v_block ->> 'text', 'أُرسل إلى الفوج قبل تصحيح سعره؛ ألغِ التصحيح أوّلاً ثمّ احذف القاعة.');
  elsif v_block ->> 'code' = 'counted' then
    raise exception 'count_superseded' using hint = coalesce(v_block ->> 'text', 'أُرسل إلى الفوج قبل جرد مخزنه؛ ألغِ الجرد أوّلاً ثمّ احذف القاعة.');
  elsif v_block is not null then
    raise exception 'forbidden' using hint = 'تعذّر حذف القاعة. حدّث الشاشة وراجع ما يمنع الحذف.';
  end if;
  if cardinality(v_locked) > 0 then
    perform private.require('void');
  end if;

  -- ٣) الكتابة بيوم اليوم، وما يرجع إلى المخازن قبلها: التأشيرات أوّلاً (حارس الصرف يمنع إلغاء صرف تحت تأشير «تمّ»)، ثمّ الصرف بالنواة المشتركة مع
  --    void_flock_issue، ثمّ الفوج ملغى، ثمّ القاعة مؤرشفة. الجولات والزيارات والغاز والأوزان والأدوية والعدّ تبقى صفوفاً يخفيها إلغاء الفوج.
  v_back := private.delete_hall_back(f);
  v_reason := format('حُذفت القاعة «%s»', btrim(h.name));
  if f.id is not null then
    update public.flock_vaccinations m set status = 'void', voided_at = now(), voided_by = auth.uid(), void_reason = v_reason
    where m.org_id = v_org and m.flock_id = f.id and m.status = 'done';
    for x in select y.* from public.flock_issues y where y.org_id = v_org and y.id = any (v_locked) order by y.issued_on, y.doc_no collate "C", y.id loop
      perform private.flock_issue_reverse(x, v_reason);
      v_voided := v_voided + 1;
    end loop;
    update public.flocks y set status = 'void', voided_at = now(), voided_by = auth.uid(), void_reason = v_reason, version = y.version + 1
    where y.org_id = v_org and y.id = f.id;
  end if;
  update public.halls y set archived_at = now(), version = y.version + 1 where y.org_id = v_org and y.id = h.id;
  return private.ref_store(v_fn, p_client_ref, jsonb_build_object('hall_id', h.id, 'name', h.name, 'deleted', true, 'already', false,
    'flock_id', f.id, 'voided_issues', v_voided, 'back', v_back));
end
$$;


-- ─── د. تغييرات على الموجود (العقد «ج») ────────────────────────────────────────────────────────────────────────────
-- ١) عدّاد المستندات: UR (سند قبض بالدولار) وUP (سند صرف بالدولار) بنمط 0029: يُسقط القيد حين لا يحوي UR ثمّ تُضاف القائمة كلّها. OF محجوز من 0006
--    ولم يستعمله كاتب قبل نقل الحسابات.
do $$
begin
  if exists (select 1 from pg_constraint where conname = 'doc_counters_kind_check' and conrelid = 'public.doc_counters'::regclass
    and pg_get_constraintdef(oid) not like '%''UR''%') then
    alter table public.doc_counters drop constraint doc_counters_kind_check;
  end if;
  if not exists (select 1 from pg_constraint where conname = 'doc_counters_kind_check' and conrelid = 'public.doc_counters'::regclass) then
    alter table public.doc_counters add constraint doc_counters_kind_check
      check (kind in ('PU', 'RT', 'TR', 'CT', 'SU', 'RC', 'PY', 'OF', 'PD', 'FI', 'CV', 'FD', 'MD', 'MS', 'WT', 'BR', 'FR', 'UR', 'UP'));
  end if;
end
$$;

-- ٢) post_receipt_core: جسم 0017 حرفاً، والتغيير الوحيد شرط قيد المورّد: لا يُكتب حين `poultry.fx_receipt` = معرّف الاستلام (شراء بالدولار يدخل
--    المخزن من سطر حسابات: الدين في دفتر الدولار والمخزن بكلفته بالدينار).
create or replace function private.post_receipt_core(p_id uuid, p_expected_version int, p_client_ref uuid) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  d public.receipts;
  w public.warehouses;
  b public.ledger_books;
  p public.parties;
  ln public.receipt_lines;
  c public.receipt_charges;
  l public.stock_lots;
  e public.party_entries;
  m public.cash_moves;
  v_parties uuid[];
  v_items uuid[];
  v_boxes uuid[];
  v_box uuid;
  v_date date;
  v_val jsonb;
  v_row jsonb;
  v_value numeric;
  v_net numeric;
  v_paid numeric;
  v_no text;
  v_purchase uuid;
  v_lots jsonb := '[]'::jsonb;
begin
  set local lock_timeout = '5s';
  select * into d from public.receipts where org_id = public.auth_org() and id = p_id;
  if d.id is null then
    raise exception 'doc_not_found' using hint = 'هذا المستند غير موجود في منشأتك. حدّث الشاشة.';
  end if;
  w := private.stock_wh(d.warehouse_id, true);
  -- الجهات من المستند بلا قفل (E9)، وتنفحص بعد قفله.
  v_parties := private.receipt_parties(d.id);
  perform private.lock_parties(v_parties);
  v_date := d.received_on;
  perform private.check_post_date(v_date, w.division_id);
  perform private.lock_receipt_rows(d.id);
  select * into d from public.receipts where org_id = w.org_id and id = p_id for update;
  if d.status <> 'draft' then
    raise exception 'not_draft' using hint = 'هذا المستند ليس مسوّدة: رُحّل أو أُلغي من قبل.';
  end if;
  if p_expected_version is null or d.version <> p_expected_version then
    raise exception 'stale_draft' using hint = 'تغيّرت المسوّدة بعد المعاينة. راجعها وعاينها من جديد قبل الترحيل.';
  end if;
  if d.received_on is distinct from v_date or not (private.receipt_parties(d.id) <@ v_parties) then
    raise exception 'stale_draft' using hint = 'تغيّر تاريخ المسوّدة أو مورّدها أو ناقل أحد تحميلاتها أثناء الترحيل. راجعها وعاينها من جديد.';
  end if;
  select array_agg(distinct x.item_id) into v_items from public.receipt_lines x where x.org_id = d.org_id and x.doc_id = d.id;
  if v_items is null then
    raise exception 'receipt_empty' using hint = 'الاستلام بلا سطور. أضف سطراً واحداً على الأقلّ.';
  end if;
  b := private.book_for_post(private.receipt_book(w.id));
  p := private.party_for_post(d.party_id);
  if p.archived_at is not null then
    raise exception 'party_archived' using hint = format('المورّد «%s» مؤرشف، فلا يُسجَّل منه استلام جديد. أعِده من الأرشيف أوّلاً.', p.name);
  end if;
  perform private.lock_masters(array[w.id], v_items, true);
  for ln in select * from public.receipt_lines x where x.org_id = d.org_id and x.doc_id = d.id order by x.line_no loop
    perform private.raise_receipt_problem(private.receipt_line_problem(w, d, ln));
  end loop;
  v_val := private.receipt_valuation(d.id);
  perform private.raise_receipt_problem(v_val -> 'problem');
  v_net := (v_val ->> 'net')::numeric;
  v_paid := (v_val ->> 'paid_now')::numeric;
  perform private.lock_balances(v_items, array_fill(w.id, array[cardinality(v_items)]));
  v_boxes := array(
    select distinct x.id from (
      select (v_val ->> 'cash_account_id')::uuid as id where v_paid > 0
      union all
      select y.cash_account_id from public.receipt_charges y where y.org_id = d.org_id and y.doc_id = d.id and y.cash_account_id is not null
    ) as x where x.id is not null order by x.id);
  foreach v_box in array v_boxes loop
    perform private.lock_cash_account(v_box, true);
  end loop;
  for v_row in select x.value from jsonb_array_elements(v_val -> 'lines') with ordinality as x(value, n) order by x.n loop
    select * into ln from public.receipt_lines where org_id = d.org_id and id = (v_row ->> 'line_id')::uuid;
    v_value := (v_row ->> 'value')::numeric;
    l := private.new_lot(ln.item_id, w.id, d.received_on, ln.expiry_on, ln.born_at, ln.qty_base, v_value, 'receipt', d.id, ln.id);
    if ln.supplier_lot_no is not null then
      update public.stock_lots set supplier_lot_no = ln.supplier_lot_no where org_id = l.org_id and id = l.id;
    end if;
    perform private.apply_move(l.id, 'receipt', d.id, ln.id, ln.qty_base, v_value, d.received_on, null);
    update public.receipt_line_amounts set discount_share = (v_row ->> 'discount_share')::numeric, charge_share = (v_row ->> 'charge_share')::numeric
    where org_id = d.org_id and line_id = ln.id;
    v_lots := v_lots || jsonb_build_array(jsonb_build_object('line_id', ln.id, 'lot_id', l.id, 'item_id', ln.item_id, 'qty', ln.qty_base::text,
      'money', jsonb_build_object('value', v_value::text)));
  end loop;
  insert into public.receipt_charge_shares (org_id, doc_id, warehouse_id, charge_id, line_id, share)
  select d.org_id, d.id, d.warehouse_id, (x.value ->> 'charge_id')::uuid, (s.value ->> 'line_id')::uuid, (s.value ->> 'share')::numeric
  from jsonb_array_elements(v_val -> 'charges') as x cross join lateral jsonb_array_elements(x.value -> 'shares') as s;
  v_no := private.next_doc_no('PU', d.received_on);
  if v_net > 0 and coalesce(current_setting('poultry.fx_receipt', true), '') <> d.id::text then
    e := private.write_entry(gen_random_uuid(), d.party_id, b.id, 'purchase', -v_net, 'receipt', d.id, v_no, d.received_on, null);
    v_purchase := e.id;
  end if;
  for c in select * from public.receipt_charges x where x.org_id = d.org_id and x.doc_id = d.id order by x.charge_no loop
    if c.payee_party_id is not null then
      e := private.write_entry(gen_random_uuid(), c.payee_party_id, b.id, 'purchase', -c.amount, 'receipt', d.id, v_no, d.received_on, null);
      perform private.allocate_entry(e.id, null);
      update public.receipt_charges set party_entry_id = e.id where org_id = c.org_id and id = c.id;
    else
      m := private.write_cash_move(c.cash_account_id, -c.amount, 'receipt_charge', 'receipt', d.id, null, d.received_on, null, c.label);
      update public.receipt_charges set cash_move_id = m.id where org_id = c.org_id and id = c.id;
    end if;
  end loop;
  -- المدفوع عند الفاتورة يروح لفاتورته هي (FOUNDATION ٤٩٥)، وبعده متبقّي قيد المورّد يتوزّع من الأقدم.
  if v_paid > 0 then
    e := private.write_entry(gen_random_uuid(), d.party_id, b.id, 'payout', v_paid, 'receipt', d.id, v_no, d.received_on, null);
    perform private.allocate_entry(e.id, v_purchase);
    perform private.write_cash_move((v_val ->> 'cash_account_id')::uuid, -v_paid, 'receipt_paid', 'receipt', d.id, e.id, d.received_on, null, null);
  end if;
  if v_purchase is not null then
    perform private.allocate_entry(v_purchase, null);
  end if;
  update public.receipts set status = 'posted', doc_no = v_no, book_id = b.id, client_ref = p_client_ref, posted_at = now(), posted_by = auth.uid()
  where org_id = d.org_id and id = d.id;
  perform private.mark_division_posted(w.division_id);
  return jsonb_build_object('id', d.id, 'kind', 'receipt', 'status', 'posted', 'doc_no', v_no,
    'party_id', d.party_id, 'warehouse_id', w.id, 'book_id', b.id, 'received_on', d.received_on, 'lots', v_lots,
    'money', jsonb_build_object('lines_total', v_val ->> 'lines_total', 'discount', v_val ->> 'discount', 'net', v_val ->> 'net',
      'paid_now', v_val ->> 'paid_now', 'charges_total', v_val ->> 'charges_total'));
end
$$;

-- ٣) verify_stock: جسم 0029 حرفاً، والتغيير الوحيد في receipt_entries: استلام سطر حسابات بالدولار مستثنى من «قيد purchase واحد للصافي الموجب»
--    (يُتوقَّع صفر قيود).
create or replace function public.verify_stock() returns table (check_name text, violations bigint)
language sql stable security definer set search_path = public, pg_temp as $$
  -- 1. لكل (مادّة، مخزن): الرصيد = Σ الحركات = Σ متبقّي الدفعات، كميةً وقيمةً؛ وحركة بلا صفّ رصيد مخالفة.
  with mv as (select org_id, item_id, warehouse_id, sum(qty) as q, sum(value) as v from public.stock_moves group by org_id, item_id, warehouse_id),
  lt as (select org_id, item_id, warehouse_id, sum(qty_left) as q, sum(value_left) as v from public.stock_lots group by org_id, item_id, warehouse_id),
  keys as (
    select org_id, item_id, warehouse_id from public.stock_balances
    union select org_id, item_id, warehouse_id from mv
    union select org_id, item_id, warehouse_id from lt
  )
  select 'balance_identity'::text, count(*) from keys k
  left join public.stock_balances b on b.org_id = k.org_id and b.item_id = k.item_id and b.warehouse_id = k.warehouse_id
  left join mv on mv.org_id = k.org_id and mv.item_id = k.item_id and mv.warehouse_id = k.warehouse_id
  left join lt on lt.org_id = k.org_id and lt.item_id = k.item_id and lt.warehouse_id = k.warehouse_id
  where b.id is null or b.qty <> coalesce(mv.q, 0) or b.value <> coalesce(mv.v, 0)
    or coalesce(lt.q, 0) <> coalesce(mv.q, 0) or coalesce(lt.v, 0) <> coalesce(mv.v, 0)
  union all
  -- 2. لكل دفعة: المتبقّي = Σ حركاتها الموقّعة، والداخل = حركتها الأصلية (وحدة بالضبط) + حركات التقييم (WP7).
  select 'lot_moves', count(*) from public.stock_lots l
  left join lateral (
    select coalesce(sum(m.qty), 0) as q, coalesce(sum(m.value), 0) as v,
      count(*) filter (where m.qty > 0 and m.reverses_move_id is null) as originals,
      sum(m.qty) filter (where m.qty > 0 and m.reverses_move_id is null) as q_in,
      sum(m.value) filter (where m.qty > 0 and m.reverses_move_id is null) as v_in,
      coalesce(sum(m.value) filter (where m.doc_kind = 'receipt_revalue'), 0) as revalued
    from public.stock_moves m where m.org_id = l.org_id and m.lot_id = l.id
  ) as s on true
  where l.qty_left <> s.q or l.value_left <> s.v or s.originals <> 1 or l.qty_in <> s.q_in or l.value_in <> s.v_in + s.revalued
  union all
  -- 3. شكل الدفعة: المتبقّي بين صفر والداخل وبلا فلس معلّق، والمعدود أعداد صحيحة، والأفراخ بوقت فقس وغيرها بلاه، والمرآة جذرها جذر بنفس
  --    الترتيب، والتحويل وحده بمصدر.
  select 'lot_shape', count(*) from public.stock_lots l
  join public.items i on i.org_id = l.org_id and i.id = l.item_id
  left join public.stock_lots o on o.org_id = l.org_id and o.id = l.origin_lot_id
  where l.qty_left < 0 or l.qty_left > l.qty_in or l.value_left < 0 or (l.qty_left = 0 and l.value_left <> 0)
    or (i.base_unit = 'pc' and (l.qty_in <> trunc(l.qty_in) or l.qty_left <> trunc(l.qty_left)))
    or (i.kind = 'chick' and l.born_at is null) or (i.kind <> 'chick' and l.born_at is not null)
    or (l.origin_lot_id is not null and (o.id is null or o.origin_lot_id is not null or o.fifo_seq <> l.fifo_seq))
    or ((l.source_kind = 'transfer') <> (l.source_lot_id is not null))
  union all
  -- 4. كل عكسية بنفس الدفعة ومستند أصلها وبكميته وقيمته المعاكستين، وأصلها مو عكسية.
  select 'reversal_pairs', count(*) from public.stock_moves r
  join public.stock_moves o on o.org_id = r.org_id and o.id = r.reverses_move_id
  where o.lot_id <> r.lot_id or o.qty <> -r.qty or o.value <> -r.value or o.reverses_move_id is not null
    or o.doc_kind <> r.doc_kind or o.doc_id <> r.doc_id or o.doc_line_id is distinct from r.doc_line_id
  union all
  -- 5. كل مرآة = قطعة مصدرها (نفس المستند والسطر، والكمية والقيمة المعاكستين)، وبنفس fifo_seq والانتهاء ووقت الفقس، وجذرها جذر مصدرها.
  select 'mirror_pairs', count(*) from public.stock_lots m
  join public.stock_lots s on s.org_id = m.org_id and s.id = m.source_lot_id
  left join lateral (
    select x.qty, x.value, x.doc_line_id from public.stock_moves x
    where x.org_id = m.org_id and x.lot_id = m.id and x.doc_kind = 'transfer' and x.doc_id = m.source_id and x.qty > 0 and x.reverses_move_id is null
  ) as mi on true
  left join lateral (
    select x.qty, x.value from public.stock_moves x
    where x.org_id = m.org_id and x.lot_id = s.id and x.doc_kind = 'transfer' and x.doc_id = m.source_id and x.doc_line_id = mi.doc_line_id
      and x.qty < 0 and x.reverses_move_id is null
  ) as mo on true
  where mi.qty is null or mo.qty is null or mo.qty <> -mi.qty or mo.value <> -mi.value or m.qty_in <> mi.qty or m.value_in <> mi.value + coalesce((select sum(z.value) from public.stock_moves z where z.org_id = m.org_id and z.lot_id = m.id and z.doc_kind = 'receipt_revalue'), 0)
    or m.fifo_seq <> s.fifo_seq or m.expiry_on is distinct from s.expiry_on or m.born_at is distinct from s.born_at
    or m.origin_lot_id is distinct from coalesce(s.origin_lot_id, s.id) or m.item_id <> s.item_id
  union all
  -- 6. ماكو سحب من دفعة قبل استلامها، ولا من دفعة منتهية بيوم السحب (الاستثناءات الأربعة بحزمها: الدفعة المسمّاة بإذن المدير
  --    والإتلاف ونقص الجرد المنتهي من WP5، والمرتجع من WP7، وكلها تكتب expiry_checked = false).
  --    قاعدة الانتهاء بعلامة السحب نفسه (expiry_checked، يوم السحب)، والسحب الأصلي بلا علامة مخالفة (كل حزمة تكتبها).
  select 'draw_dates', count(*) from public.stock_moves m
  join public.stock_lots l on l.org_id = m.org_id and l.id = m.lot_id
  where m.qty < 0 and m.reverses_move_id is null
    and (m.expiry_checked is null or l.received_on > m.moved_on or private.lot_expired(m.expiry_checked, l.expiry_on, m.moved_on))
  union all
  -- 7. أهلية نوع المادّة بنوع المخزن لكل دفعة (FOUNDATION ٢٨٠–٢٨٣).
  select 'admissible', count(*) from public.stock_lots l
  join public.items i on i.org_id = l.org_id and i.id = l.item_id
  join public.warehouses w on w.org_id = l.org_id and w.id = l.warehouse_id
  where not private.item_admissible(w.kind, i.kind)
  union all
  -- 8. حفظ القيمة (FOUNDATION ٤٣٠) لكل منشأة، وكل طرف من مصدره بالمستند (مو مجموع حركات): الداخل = قيم الافتتاح المرحّلة
  --    + قيم زيادات الجرد المرحّل (لقطة stock_count_line_costs، E55) (+ الاستلامات WP6، وحصص التقييم WP7)؛ والخارج = Σ متبقّي
  --    الدفعات + صافي مصاريف المخزون (الصرف والإتلاف ونقص الجرد، المصدر stock) (+ المرتجع WP7). التحويل بلا طرف (الفحص 5). الملغى
  --    صفر بالطرفين (حركاته معكوسة ومصروفه بصفّ عكسي). والصرف لفوج (0019) خارج بقيمته: سطر كلفته على الفوج (flock_costs بنوع مستند
  --    flock_issue)، والملغى صفر (حركاته معكوسة وكلفته بصفّ عكسي). والبيع (0021) خارج بكلفته: لقطة sales_line_costs للفاتورة المرحَّلة، والملغاة
  --    صفر (حركاتها معكوسة). والإرجاع من القاعة (0028) داخل بدفعته وخارج بصفّ كلفته السالب على الفوج (flock_return)، فلا يغيّر الحفظ؛ والنقل
  --    للدورة التالية بلا حركة مخزون خارج الحفظ (flock_carry).
  select 'value_conservation', count(*) from (
    select o.id,
      coalesce((select sum(x.value) from public.opening_lines x join public.opening_docs d on d.org_id = x.org_id and d.id = x.doc_id
        where x.org_id = o.id and d.status = 'posted'), 0)
      + coalesce((select sum(c.gain_value) from public.stock_count_line_costs c join public.stock_counts k on k.org_id = c.org_id and k.id = c.doc_id
        where c.org_id = o.id and k.status = 'approved'), 0)
      + coalesce((select sum(a.line_total - a.discount_share + a.charge_share) from public.receipt_line_amounts a
        join public.receipts r on r.org_id = a.org_id and r.id = a.doc_id where a.org_id = o.id and r.status = 'posted'), 0)
      + coalesce((select sum(v.lot_share) from public.receipt_revaluations v where v.org_id = o.id and v.status = 'posted'), 0)
      + coalesce((select sum(pv.extra_value) from public.production_values pv join public.production_batches b on b.org_id = pv.org_id and b.id = pv.batch_id
          where pv.org_id = o.id and b.status = 'posted'), 0) as inputs,
      coalesce((select sum(l.value_left) from public.stock_lots l where l.org_id = o.id), 0)
      + coalesce((select sum(e.amount) from public.expenses e where e.org_id = o.id and e.source = 'stock'), 0)
      + coalesce((select sum(p.amount) from public.party_entries p where p.org_id = o.id and p.kind = 'supplier_return'), 0)
      + coalesce((select sum(x.amount) from public.expenses x join public.expense_categories k on k.org_id = x.org_id and k.id = x.category_id
          where x.org_id = o.id and x.doc_kind = 'supplier_return' and k.system_code = 'supplier_return_diff'), 0)
      + coalesce((select sum(c.amount) from public.flock_costs c where c.org_id = o.id and c.doc_kind in ('flock_issue', 'flock_return')), 0)
      + coalesce((select sum(c.cost) from public.sales_line_costs c join public.sales_invoices s on s.org_id = c.org_id and s.id = c.sale_id
          where c.org_id = o.id and s.status = 'posted'), 0) as outputs
    from public.orgs o
  ) as x where x.inputs <> x.outputs
  union all
  -- E14: وحدة بيها حركة مخزون مختومة بأوّل ترحيل (first_posted_at)، فيوم تشغيلها متجمّد.
  select 'posted_division_stamped', count(*) from public.divisions d
  where d.first_posted_at is null
    and exists (select 1 from public.stock_moves m join public.warehouses w on w.org_id = m.org_id and w.id = m.warehouse_id
      where w.org_id = d.org_id and w.division_id = d.id)
  union all
  -- 9. قيمة كل سحب أصلي بالقاعدة 13 من حال دفعته قبله (حركاتها السابقة بترتيبها): كل المتبقّي = قيمته المتبقّية بالضبط، وإلا
  --    _mul_div_round2؛ وسحب أكثر من المتبقّي مخالفة. تقريب غلط بالمصدر ومرآته سوا (الطرفان متساويان) ما يشوفه الفحصان 1 و5.
  select 'draw_values', count(*) from (
    select m.qty, m.value, m.reverses_move_id,
      coalesce(sum(m.qty) over w, 0) as ql, coalesce(sum(m.value) over w, 0) as vl
    from public.stock_moves m
    window w as (partition by m.org_id, m.lot_id order by m.seq rows between unbounded preceding and 1 preceding)
  ) as x
  where x.qty < 0 and x.reverses_move_id is null
    and case when x.ql <= 0 or -x.qty > x.ql then true
      when -x.qty = x.ql then -x.value <> x.vl
      else -x.value <> private._mul_div_round2(-x.qty, x.vl, x.ql) end
  union all
  -- 10. ترتيب السحب (القاعدة 12): وقت كل قطعة سحب أصلية بالتحويل والصرف والجرد والصرف لفوج (0019) وتحويل المادّة (0020) والبيع (0021) ماكو دفعة قبلها بالترتيب (الانتهاء والفارغ أخيراً،
  --     ثم fifo_seq، ثم المعرّف) مؤهّلة بتاريخ السحب (مستلمة بيه أو قبله، وغير منتهية للسحب اللي طبّق قاعدة الانتهاء) وبيها متبقٍّ
  --     قبل القطعة. نقص الجرد المنتهي (expiry_checked = false) يشوف كل الدفعات مؤهّلة، والصالحة كلها بعد المنتهية بالترتيب، فيبقى
  --     الأقدم انتهاءً أوّلاً. السحب من دفعة مسمّاة (إذن المنتهي والإتلاف، والمرتجع WP7) برّا الفحص.
  select 'draw_order', count(*) from public.stock_moves m
  join public.stock_lots l on l.org_id = m.org_id and l.id = m.lot_id
  where m.qty < 0 and m.reverses_move_id is null and m.doc_kind in ('transfer', 'stock_use', 'count', 'flock_issue', 'conversion', 'sale')
    and not exists (select 1 from public.stock_use_lines u where m.doc_kind = 'stock_use' and u.org_id = m.org_id and u.id = m.doc_line_id and u.lot_id is not null)
    and exists (
      select 1 from public.stock_lots e
      where e.org_id = m.org_id and e.item_id = m.item_id and e.warehouse_id = m.warehouse_id and e.id <> l.id
        and e.received_on <= m.moved_on and not private.lot_expired(coalesce(m.expiry_checked, true), e.expiry_on, m.moved_on)
        and ((e.expiry_on is not null and (l.expiry_on is null or e.expiry_on < l.expiry_on))
          or (e.expiry_on is not distinct from l.expiry_on and (e.fifo_seq < l.fifo_seq or (e.fifo_seq = l.fifo_seq and e.id < l.id))))
        and (select coalesce(sum(x.qty), 0) from public.stock_moves x where x.org_id = e.org_id and x.lot_id = e.id and x.seq < m.seq) > 0)
  union all
  -- 11. المستند = حركاته. التحويل: سطر المرحَّل (والملغى بعد ترحيل) سحب كميته بالضبط من مخزنه المرسِل، والمرحَّل بلا عكسية، والملغى
  --     كل أصلية منه معكوسة، والمسوّدة والمطويّة بلا حركات؛ وكل حركة تحويل بسطر من مستند مرحَّل بنفس المادّة وبأحد مخزنيه، أصليتها
  --     سالبة بالمرسِل وموجبة بالمستلم. الافتتاح: سطر المرحَّل (والملغى بعد ترحيل) دفعة وحدة بالضبط بمادّته وكميته وقيمته (حتى
  --     الصفر) وتاريخه ومخزنه وانتهائه وفقسه، والمسوّدة والمطويّة بلا دفعة؛ وكل حركة افتتاح على دفعة سطرها، والمرحَّل بلا عكسية،
  --     والملغى كل أصلية منه معكوسة. يمسك سحباً ناقصاً، وإلغاءً ناقصاً، ودفعة افتتاح بغير كمية سطرها. الصرف (WP5): سطر المرحَّل
  --     سحب كميته بالضبط من مخزن رأسه (ومن دفعته المسمّاة بس إذا سمّاها)، وكل حركة صرف بسطر مرحَّل سالبة أصلاً. الجرد (WP5):
  --     سطر المرحَّل سحب نقصه بالضبط (المتاح والمنتهي) ودفعات زيادته بكميتها، والمسوّدة بلاهن؛ وكل حركة جرد بسطر مرحَّل، والموجبة
  --     الأصلية على دفعة زيادة سطرها. ومراجعة WP5: فرقا المرحَّل = المعدود − اللقطة؛ والنقص منقسم بانتهاء الدفعة بيوم الجرد (المادّة
  --     اللي تتابعه، لقطتها المنتهية مو فارغة): المتاح بعلامة الانتهاء والمنتهي بلاها، فسحب منتهٍ بلا علامة بغير «منتهي» السطر
  --     ينمسك؛ ودفعة الزيادة بمادّة السطر ومخزنه ويومه، وانتهاؤها انتهاء جزئها (الصالح أو المنتهي) ووقت فقسها للأفراخ بس.
  select 'doc_moves', count(*) from (
    select tl.id from public.transfer_lines tl
    join public.transfers t on t.org_id = tl.org_id and t.id = tl.doc_id
    cross join lateral (
      select coalesce(sum(x.qty), 0) as received
      from public.stock_moves x
      where x.org_id = tl.org_id and x.doc_kind = 'transfer' and x.doc_id = tl.doc_id and x.doc_line_id = tl.id
        and x.warehouse_id = tl.to_warehouse_id and x.qty > 0 and x.reverses_move_id is null
    ) as r
    cross join lateral (
      select coalesce(sum(-x.qty), 0) as drawn, count(*) as pieces,
        count(*) filter (where exists (select 1 from public.stock_moves r where r.org_id = x.org_id and r.reverses_move_id = x.id)) as reversed
      from public.stock_moves x
      where x.org_id = tl.org_id and x.doc_kind = 'transfer' and x.doc_id = tl.doc_id and x.doc_line_id = tl.id
        and x.warehouse_id = tl.from_warehouse_id and x.qty < 0 and x.reverses_move_id is null
    ) as s
    -- والمستلم بنفس الكمية (مراية ضاعت أو تكرّرت بقيمة صفر ما يشوفها الحفظ ولا mirror_pairs).
    where (t.doc_no is not null and (s.drawn <> tl.qty_base or r.received <> tl.qty_base)) or (t.doc_no is null and (s.pieces > 0 or r.received > 0))
      or (t.status = 'posted' and s.reversed > 0) or (t.status = 'void' and s.reversed <> s.pieces)
    union all
    select x.id from public.stock_moves x
    left join public.transfers t on t.org_id = x.org_id and t.id = x.doc_id
    left join public.transfer_lines tl on tl.org_id = x.org_id and tl.id = x.doc_line_id and tl.doc_id = x.doc_id
    where x.doc_kind = 'transfer'
      and (t.id is null or t.doc_no is null or tl.id is null or tl.item_id <> x.item_id
        or x.warehouse_id not in (t.from_warehouse_id, t.to_warehouse_id)
        or (x.reverses_move_id is null and (x.warehouse_id = t.from_warehouse_id) <> (x.qty < 0))
        or (x.reverses_move_id is not null and t.status <> 'void')
        or (t.status = 'void' and x.reverses_move_id is null
          and not exists (select 1 from public.stock_moves r where r.org_id = x.org_id and r.reverses_move_id = x.id)))
    union all
    select ol.id from public.opening_lines ol
    join public.opening_docs o on o.org_id = ol.org_id and o.id = ol.doc_id
    cross join lateral (
      select count(*) as n,
        count(*) filter (where l.item_id = ol.item_id and l.warehouse_id = o.warehouse_id and l.qty_in = ol.qty_base and l.value_in = ol.value
          and l.received_on = o.on_date and l.expiry_on is not distinct from ol.expiry_on and l.born_at is not distinct from ol.born_at) as exact
      from public.stock_lots l
      where l.org_id = ol.org_id and l.source_kind = 'opening' and l.source_id = ol.doc_id and l.source_line_id = ol.id
    ) as s
    where (o.posted_at is not null and (s.n <> 1 or s.exact <> 1)) or (o.posted_at is null and s.n > 0)
    union all
    select x.id from public.stock_moves x
    join public.stock_lots l on l.org_id = x.org_id and l.id = x.lot_id
    left join public.opening_docs o on o.org_id = x.org_id and o.id = x.doc_id
    where x.doc_kind = 'opening'
      and (o.id is null or o.posted_at is null or l.source_kind <> 'opening' or l.source_id <> x.doc_id
        or l.source_line_id is distinct from x.doc_line_id
        or (x.reverses_move_id is not null and o.status <> 'void')
        or (o.status = 'void' and x.reverses_move_id is null
          and not exists (select 1 from public.stock_moves r where r.org_id = x.org_id and r.reverses_move_id = x.id)))
    union all
    select ul.id from public.stock_use_lines ul
    join public.stock_uses u on u.org_id = ul.org_id and u.id = ul.doc_id
    cross join lateral (
      select coalesce(sum(-x.qty), 0) as drawn, count(*) as pieces,
        count(*) filter (where ul.lot_id is not null and x.lot_id <> ul.lot_id) as foreign_lots,
        count(*) filter (where exists (select 1 from public.stock_moves r where r.org_id = x.org_id and r.reverses_move_id = x.id)) as reversed
      from public.stock_moves x
      where x.org_id = ul.org_id and x.doc_kind = 'stock_use' and x.doc_id = ul.doc_id and x.doc_line_id = ul.id and x.qty < 0 and x.reverses_move_id is null
    ) as s
    where (u.doc_no is not null and s.drawn <> ul.qty_base) or (u.doc_no is null and s.pieces > 0) or s.foreign_lots > 0
      or (u.status = 'posted' and s.reversed > 0) or (u.status = 'void' and s.reversed <> s.pieces)
    union all
    select x.id from public.stock_moves x
    left join public.stock_uses u on u.org_id = x.org_id and u.id = x.doc_id
    left join public.stock_use_lines ul on ul.org_id = x.org_id and ul.id = x.doc_line_id and ul.doc_id = x.doc_id
    where x.doc_kind = 'stock_use'
      and (u.id is null or u.doc_no is null or ul.id is null or ul.item_id <> x.item_id or x.warehouse_id <> u.warehouse_id
        or (x.reverses_move_id is null and x.qty > 0)
        or (x.reverses_move_id is not null and u.status <> 'void')
        or (u.status = 'void' and x.reverses_move_id is null
          and not exists (select 1 from public.stock_moves r where r.org_id = x.org_id and r.reverses_move_id = x.id)))
    union all
    select cl.id from public.stock_count_lines cl
    join public.stock_counts k on k.org_id = cl.org_id and k.id = cl.doc_id
    join public.items i on i.org_id = cl.org_id and i.id = cl.item_id
    cross join lateral (
      select
        coalesce(sum(-x.qty) filter (where x.qty < 0 and not private.lot_expired(cl.system_expired_qty is not null, l.expiry_on, k.counted_on)), 0) as drawn,
        coalesce(sum(-x.qty) filter (where x.qty < 0 and private.lot_expired(cl.system_expired_qty is not null, l.expiry_on, k.counted_on)), 0) as drawn_expired,
        count(*) filter (where x.qty < 0
          and x.expiry_checked is distinct from (cl.system_expired_qty is not null and not private.lot_expired(true, l.expiry_on, k.counted_on))) as flags,
        count(*) as pieces,
        count(*) filter (where exists (select 1 from public.stock_moves r where r.org_id = x.org_id and r.reverses_move_id = x.id)) as reversed
      from public.stock_moves x
      join public.stock_lots l on l.org_id = x.org_id and l.id = x.lot_id
      where x.org_id = cl.org_id and x.doc_kind = 'count' and x.doc_id = cl.doc_id and x.doc_line_id = cl.id and x.reverses_move_id is null
    ) as s
    cross join lateral (
      select count(*) as n, coalesce(sum(l.qty_in), 0) as qty,
        count(*) filter (where l.item_id <> cl.item_id or l.warehouse_id <> k.warehouse_id or l.received_on <> k.counted_on
          or l.born_at is distinct from (case when i.kind = 'chick' then cl.gain_born_at end)
          or not ((cl.diff > 0 and l.qty_in = cl.diff and l.expiry_on is not distinct from cl.gain_expiry_on)
            or (cl.expired_diff > 0 and l.qty_in = cl.expired_diff and l.expiry_on is not distinct from cl.gain_expired_expiry_on))) as foreign_lots
      from public.stock_lots l
      where l.org_id = cl.org_id and l.source_kind = 'count_gain' and l.source_id = cl.doc_id and l.source_line_id = cl.id
    ) as g
    where (k.posted_at is not null and (cl.diff is null
        or cl.diff <> cl.counted_qty - cl.system_qty
        or cl.expired_diff is distinct from (case when cl.system_expired_qty is not null then coalesce(cl.counted_expired_qty, 0) - cl.system_expired_qty end)
        or s.drawn <> greatest(-cl.diff, 0) or s.drawn_expired <> greatest(-coalesce(cl.expired_diff, 0), 0) or s.flags > 0
        or g.qty <> greatest(cl.diff, 0) + greatest(coalesce(cl.expired_diff, 0), 0)
        or g.n <> (cl.diff > 0)::int + (coalesce(cl.expired_diff, 0) > 0)::int or g.foreign_lots > 0))
      or (k.posted_at is null and (s.pieces > 0 or g.n > 0))
      or (k.status = 'approved' and s.reversed > 0) or (k.status = 'void' and s.reversed <> s.pieces)
    union all
    select x.id from public.stock_moves x
    left join public.stock_counts k on k.org_id = x.org_id and k.id = x.doc_id
    left join public.stock_count_lines cl on cl.org_id = x.org_id and cl.id = x.doc_line_id and cl.doc_id = x.doc_id
    left join public.stock_lots l on l.org_id = x.org_id and l.id = x.lot_id
    where x.doc_kind = 'count'
      and (k.id is null or k.doc_no is null or cl.id is null or cl.item_id <> x.item_id or x.warehouse_id <> k.warehouse_id
        or (x.reverses_move_id is null and x.qty > 0
          and (l.source_kind <> 'count_gain' or l.source_id <> x.doc_id or l.source_line_id is distinct from x.doc_line_id))
        or (x.reverses_move_id is not null and k.status <> 'void')
        or (k.status = 'void' and x.reverses_move_id is null
          and not exists (select 1 from public.stock_moves r where r.org_id = x.org_id and r.reverses_move_id = x.id)))
    union all
    -- الاستلام (WP6): سطر المرحَّل (والملغى بعد ترحيله) دفعة وحدة بالضبط من سطره، جذر بمادّته وكميته ويومه ومخزنه وانتهائه وفقسه
    --     ورقم دفعة المورّد، والمسوّدة والمطويّة بلا دفعة؛ وكل حركة استلام على دفعة سطرها من مستند مرحَّل، أصليتها بكمية الدفعة
    --     ويوم المستند، والمرحَّل بلا عكسية والملغى كل أصلية منه معكوسة؛ وكل دفعة استلام من سطر مستند مرحَّل.
    select x.id from public.receipt_lines x
    join public.receipts r on r.org_id = x.org_id and r.id = x.doc_id
    cross join lateral (
      select count(*) as lots,
        count(*) filter (where l.item_id = x.item_id and l.warehouse_id = r.warehouse_id and l.qty_in = x.qty_base and l.received_on = r.received_on
          and l.expiry_on is not distinct from x.expiry_on and l.born_at is not distinct from x.born_at
          and l.supplier_lot_no is not distinct from x.supplier_lot_no and l.origin_lot_id is null) as good
      from public.stock_lots l where l.org_id = x.org_id and l.source_kind = 'receipt' and l.source_id = r.id and l.source_line_id = x.id
    ) as k
    where (r.posted_at is not null and (k.lots <> 1 or k.good <> 1)) or (r.posted_at is null and k.lots > 0)
    union all
    select x.id from public.stock_moves x
    left join public.receipts r on r.org_id = x.org_id and r.id = x.doc_id
    left join public.stock_lots l on l.org_id = x.org_id and l.id = x.lot_id
    where x.doc_kind = 'receipt'
      and (r.id is null or r.posted_at is null or l.source_kind <> 'receipt' or l.source_id <> r.id or l.source_line_id is distinct from x.doc_line_id
        or (x.reverses_move_id is null and (x.qty <> l.qty_in or x.moved_on <> r.received_on))
        or (x.reverses_move_id is not null and r.status <> 'void')
        or (r.status = 'void' and x.reverses_move_id is null
          and not exists (select 1 from public.stock_moves z where z.org_id = x.org_id and z.reverses_move_id = x.id)))
    union all
    select l.id from public.stock_lots l
    left join public.receipts r on r.org_id = l.org_id and r.id = l.source_id
    where l.source_kind = 'receipt' and (r.id is null or r.posted_at is null
      or not exists (select 1 from public.receipt_lines y where y.org_id = l.org_id and y.doc_id = r.id and y.id = l.source_line_id))
    union all
    -- المرتجع (WP7، E15): سطر المرحَّل (والملغى بعد ترحيله) سحب واحد بكميته بالضبط من دفعته (دفعة سطر الاستلام الجذر بمخزنه) بيوم
    --     المرتجع وبلا قاعدة الانتهاء (المنتهي يُرجَع، FOUNDATION ٤٧٦)، والمسوّدة والمطويّة بلا حركات؛ والمرحَّل بلا عكسية والملغى كل
    --     أصلية معكوسة؛ وكل حركة مرتجع بسطر من مستند مرحَّل، أصليتها سالبة.
    select sl.id from public.supplier_return_lines sl
    join public.supplier_returns s on s.org_id = sl.org_id and s.id = sl.doc_id
    cross join lateral (
      select coalesce(sum(-x.qty), 0) as drawn, count(*) as pieces,
        count(*) filter (where x.lot_id <> sl.lot_id or x.moved_on <> s.returned_on or x.expiry_checked is distinct from false) as foreign_pieces,
        count(*) filter (where exists (select 1 from public.stock_moves z where z.org_id = x.org_id and z.reverses_move_id = x.id)) as reversed
      from public.stock_moves x
      where x.org_id = sl.org_id and x.doc_kind = 'supplier_return' and x.doc_id = sl.doc_id and x.doc_line_id = sl.id and x.reverses_move_id is null
    ) as m
    where (s.posted_at is not null and (m.drawn <> sl.qty_base or m.pieces <> 1)) or (s.posted_at is null and m.pieces > 0) or m.foreign_pieces > 0
      or (s.status = 'posted' and m.reversed > 0) or (s.status = 'void' and m.reversed <> m.pieces)
      or not exists (select 1 from public.stock_lots l join public.receipt_lines rl on rl.org_id = l.org_id and rl.id = l.source_line_id
        where l.org_id = sl.org_id and l.id = sl.lot_id and l.source_kind = 'receipt' and l.source_id = s.receipt_id and l.origin_lot_id is null
          and l.warehouse_id = s.warehouse_id and rl.id = sl.receipt_line_id and rl.item_id = sl.item_id)
    union all
    select x.id from public.stock_moves x
    left join public.supplier_returns s on s.org_id = x.org_id and s.id = x.doc_id
    left join public.supplier_return_lines sl on sl.org_id = x.org_id and sl.id = x.doc_line_id and sl.doc_id = x.doc_id
    where x.doc_kind = 'supplier_return'
      and (s.id is null or s.posted_at is null or sl.id is null or sl.item_id <> x.item_id or x.warehouse_id <> s.warehouse_id
        or (x.reverses_move_id is null and x.qty > 0)
        or (x.reverses_move_id is not null and s.status <> 'void')
        or (s.status = 'void' and x.reverses_move_id is null
          and not exists (select 1 from public.stock_moves z where z.org_id = x.org_id and z.reverses_move_id = x.id)))
    union all
    -- تصحيح السعر (WP7، E5): كل حركة تقييم بكمية صفر من تصحيح موجود، على دفعة من عائلة سطره (الجذر أو مرآته)؛ والمرحَّل بلا عكسية
    --     والملغى كل أصلية معكوسة.
    select x.id from public.stock_moves x
    left join public.receipt_revaluations v on v.org_id = x.org_id and v.id = x.doc_id
    left join public.stock_lots l on l.org_id = x.org_id and l.id = x.lot_id
    left join public.stock_lots root on root.org_id = x.org_id and root.id = coalesce(l.origin_lot_id, l.id)
    where x.doc_kind = 'receipt_revalue'
      and (v.id is null or x.qty <> 0 or x.doc_line_id is distinct from v.receipt_line_id or root.source_kind <> 'receipt'
        or root.source_line_id is distinct from v.receipt_line_id
        or (x.reverses_move_id is not null and v.status <> 'void')
        or (v.status = 'void' and x.reverses_move_id is null
          and not exists (select 1 from public.stock_moves z where z.org_id = x.org_id and z.reverses_move_id = x.id)))
  ) as v
  union all
  -- 12. الصرف = مصروفه (WP5): مصروف المستند الأصلي = Σ قيم سحبه الأصلي، والصافي = صافي الحركات (الملغى صفر بالاثنين)، ومصروف أصلي
  --     واحد بالأكثر بتصنيف المستند ووحدة مخزنه؛ وماكو مصروف صرف بلا مستند.
  select 'use_expense', count(*) from (
    select u.id from public.stock_uses u
    join public.warehouses w on w.org_id = u.org_id and w.id = u.warehouse_id
    cross join lateral (
      select coalesce(-sum(m.value) filter (where m.reverses_move_id is null), 0) as drawn, coalesce(-sum(m.value), 0) as net
      from public.stock_moves m where m.org_id = u.org_id and m.doc_kind = 'stock_use' and m.doc_id = u.id
    ) as s
    cross join lateral (
      select coalesce(sum(e.amount) filter (where e.reverses_id is null), 0) as original, coalesce(sum(e.amount), 0) as net,
        count(*) filter (where e.reverses_id is null) as originals,
        count(*) filter (where e.category_id is distinct from u.category_id or e.division_id <> w.division_id or e.source <> 'stock') as foreign_rows
      from public.expenses e where e.org_id = u.org_id and e.doc_kind = 'stock_use' and e.doc_id = u.id
    ) as x
    where x.original <> s.drawn or x.net <> s.net or x.originals > 1 or x.foreign_rows > 0
    union all
    select e.id from public.expenses e
    left join public.stock_uses u on u.org_id = e.org_id and u.id = e.doc_id
    where e.doc_kind = 'stock_use' and (u.id is null or u.posted_at is null)
  ) as v
  union all
  -- 13. الجرد = لقطته (WP5، E55): قيمة نقص كل سطر = Σ قيم سحبه الأصلي، وقيمة زيادته = Σ قيم دفعات زيادته الداخلة؛ و«فرق جرد» الأصلي
  --     للمستند = Σ قيم نقص سطوره (صفر بلا مصروف)، بتصنيف count_diff ووحدة مخزنه، والصافي صفر للملغى؛ والمسوّدة بلا لقطة ولا مصروف.
  select 'count_values', count(*) from (
    select cl.id from public.stock_count_lines cl
    join public.stock_counts k on k.org_id = cl.org_id and k.id = cl.doc_id
    left join public.stock_count_line_costs c on c.org_id = cl.org_id and c.line_id = cl.id
    cross join lateral (
      select coalesce(-sum(m.value) filter (where m.qty < 0 and m.reverses_move_id is null), 0) as short_value
      from public.stock_moves m where m.org_id = cl.org_id and m.doc_kind = 'count' and m.doc_id = cl.doc_id and m.doc_line_id = cl.id
    ) as s
    cross join lateral (
      select coalesce(sum(l.value_in), 0) as gain_value from public.stock_lots l
      where l.org_id = cl.org_id and l.source_kind = 'count_gain' and l.source_id = cl.doc_id and l.source_line_id = cl.id
    ) as g
    where (k.posted_at is not null and (c.id is null or c.shortage_value is distinct from s.short_value or c.gain_value is distinct from g.gain_value))
      or (k.posted_at is null and (c.gain_value is not null or c.shortage_value is not null))
    union all
    select k.id from public.stock_counts k
    join public.warehouses w on w.org_id = k.org_id and w.id = k.warehouse_id
    cross join lateral (
      select coalesce(sum(c.shortage_value), 0) as short_total from public.stock_count_line_costs c where c.org_id = k.org_id and c.doc_id = k.id
    ) as t
    cross join lateral (
      select coalesce(sum(e.amount) filter (where e.reverses_id is null), 0) as original, coalesce(sum(e.amount), 0) as net,
        count(*) filter (where e.reverses_id is null) as originals,
        count(*) filter (where e.division_id <> w.division_id or e.source <> 'stock' or not exists (
          select 1 from public.expense_categories x where x.org_id = e.org_id and x.id = e.category_id and x.system_code = 'count_diff')) as foreign_rows
      from public.expenses e where e.org_id = k.org_id and e.doc_kind = 'count' and e.doc_id = k.id
    ) as x
    where x.originals > 1 or x.foreign_rows > 0 or (k.posted_at is null and x.originals > 0)
      or (k.posted_at is not null and x.original <> t.short_total)
      or (k.status = 'approved' and x.net <> x.original) or (k.status = 'void' and x.net <> 0)
    union all
    select e.id from public.expenses e
    left join public.stock_counts k on k.org_id = e.org_id and k.id = e.doc_id
    where e.doc_kind = 'count' and (k.id is null or k.posted_at is null)
  ) as v
  union all
  -- 14. الخصم (الخطّة 10، E55): لكل استلام مرحَّل (أو ملغى بعد ترحيله) كل سطر مسعَّر بحصّتيه، وΣ حصص الخصم = خصم الفاتورة؛ والمسوّدة
  --     والمطويّة بلا حصص.
  select 'receipt_discount', count(*) from public.receipts r
  cross join lateral (
    select coalesce(sum(a.discount_share), 0) as total, count(*) as priced,
      count(*) filter (where a.discount_share is null or a.charge_share is null) as unstamped,
      count(*) filter (where a.discount_share is not null or a.charge_share is not null) as stamped
    from public.receipt_line_amounts a where a.org_id = r.org_id and a.doc_id = r.id
  ) as a
  where (r.posted_at is not null and (a.unstamped > 0
      or a.priced <> (select count(*) from public.receipt_lines x where x.org_id = r.org_id and x.doc_id = r.id)
      or a.total <> coalesce((select m.discount from public.receipt_amounts m where m.org_id = r.org_id and m.doc_id = r.id), 0)))
    or (r.posted_at is null and a.stamped > 0)
  union all
  -- 15. التحميلات (الخطّة 11، E55): لكل تحميل بمستند مرحَّل Σ حصصه = مبلغه، وحصصه على سطوره المختارة بس؛ ولكل سطر Σ حصصه من كل
  --     التحميلات = charge_share؛ والمسوّدة بلا حصص.
  select 'receipt_charge_shares', (
    select count(*) from public.receipt_charges c
    join public.receipts r on r.org_id = c.org_id and r.id = c.doc_id
    where (r.posted_at is not null
        and c.amount <> coalesce((select sum(s.share) from public.receipt_charge_shares s where s.org_id = c.org_id and s.charge_id = c.id), 0))
      or (r.posted_at is null and exists (select 1 from public.receipt_charge_shares s where s.org_id = c.org_id and s.charge_id = c.id))
      or (not c.all_lines and exists (select 1 from public.receipt_charge_shares s where s.org_id = c.org_id and s.charge_id = c.id
        and not exists (select 1 from public.receipt_charge_lines y where y.org_id = s.org_id and y.charge_id = s.charge_id and y.line_id = s.line_id)))
  ) + (
    select count(*) from public.receipt_line_amounts a
    join public.receipts r on r.org_id = a.org_id and r.id = a.doc_id
    where r.posted_at is not null
      and a.charge_share is distinct from coalesce((select sum(s.share) from public.receipt_charge_shares s where s.org_id = a.org_id and s.line_id = a.line_id), 0)
  )
  union all
  -- 16. قيمة الدفعة (الخطّة 12): لكل سطر مرحَّل قيمة دفعته الداخلة = مبلغه − حصّة الخصم + حصّة التحميلات + حركات تقييمها (WP7).
  select 'receipt_lot_values', count(*) from public.receipt_line_amounts a
  join public.receipts r on r.org_id = a.org_id and r.id = a.doc_id
  join public.stock_lots l on l.org_id = a.org_id and l.source_kind = 'receipt' and l.source_id = r.id and l.source_line_id = a.line_id
  where r.posted_at is not null and l.value_in is distinct from a.line_total - a.discount_share + a.charge_share + coalesce((select sum(z.value) from public.stock_moves z where z.org_id = l.org_id and z.lot_id = l.id and z.doc_kind = 'receipt_revalue'), 0)
  union all
  -- 17. القيود والصناديق (الخطّة 13، E18، E19، E44، E10): لكل استلام مرحَّل أو ملغى بعد ترحيله قيد purchase أصلي واحد للمورّد بدفتر
  --     المستند ويومه ورقمه = −(Σ السطور − الخصم)، أو ولا واحد للصافي صفر؛ وكل تحميل بجهة قيده purchase = −مبلغه على جهته بنفس
  --     الدفتر، وبصندوق حركة receipt_charge = −مبلغه من صندوقه ما انعكست؛ والمدفوع قيد payout أصلي واحد = المدفوع بحركة receipt_paid
  --     أصلية من صندوقه (إلغاؤه بـvoid_party_payment يبقي الأصل ويّا عكسه، E44)، أو ولا واحد. المرحَّل قيود purchase بلا عكس، والملغى
  --     كلها معكوسة وكل تحميل صندوق بمصروف «استلام ملغى» واحد بمبلغه يشير لحركته. وماكو قيد ولا حركة ولا مصروف استلام بلا مستند مرحَّل.
  select 'receipt_entries', (
    select count(*) from public.receipts r
    cross join lateral (
      select coalesce((select sum(a.line_total) from public.receipt_line_amounts a where a.org_id = r.org_id and a.doc_id = r.id), 0)
          - coalesce(m.discount, 0) as net,
        coalesce(m.paid_now, 0) as paid, m.cash_account_id as box
      from (select 1) as one
      left join public.receipt_amounts m on m.org_id = r.org_id and m.doc_id = r.id
    ) as t
    cross join lateral (
      select count(*) as n,
        count(*) filter (where e.party_id = r.party_id and e.book_id = r.book_id and e.amount = -t.net and e.on_date = r.received_on
          and e.doc_no is not distinct from r.doc_no) as good,
        count(*) filter (where exists (select 1 from public.party_entries z where z.org_id = e.org_id and z.reverses_entry_id = e.id)) as reversed
      from public.party_entries e
      where e.org_id = r.org_id and e.doc_kind = 'receipt' and e.doc_id = r.id and e.kind = 'purchase' and e.reverses_entry_id is null
        and not exists (select 1 from public.receipt_charges c where c.org_id = e.org_id and c.party_entry_id = e.id)
    ) as s
    cross join lateral (
      select count(*) as n,
        count(*) filter (where e.party_id = r.party_id and e.book_id = r.book_id and e.amount = t.paid and e.on_date = r.received_on
          and e.doc_no is not distinct from r.doc_no
          and (select count(*) from public.cash_moves x where x.org_id = e.org_id and x.party_entry_id = e.id and x.reverses_move_id is null
            and x.kind = 'receipt_paid' and x.account_id is not distinct from t.box and x.amount = -t.paid and x.doc_kind = 'receipt'
            and x.doc_id = r.id and x.on_date = r.received_on) = 1) as good
      from public.party_entries e
      where e.org_id = r.org_id and e.doc_kind = 'receipt' and e.doc_id = r.id and e.kind = 'payout' and e.reverses_entry_id is null
    ) as p
    cross join lateral (
      select count(*) filter (where
        (c.payee_party_id is not null and not exists (
          select 1 from public.party_entries e where e.org_id = c.org_id and e.id = c.party_entry_id and e.kind = 'purchase'
            and e.party_id = c.payee_party_id and e.book_id = r.book_id and e.amount = -c.amount and e.doc_kind = 'receipt' and e.doc_id = r.id
            and e.on_date = r.received_on and e.reverses_entry_id is null
            and exists (select 1 from public.party_entries z where z.org_id = e.org_id and z.reverses_entry_id = e.id) = (r.status = 'void')))
        or (c.cash_account_id is not null and not exists (
          select 1 from public.cash_moves x where x.org_id = c.org_id and x.id = c.cash_move_id and x.kind = 'receipt_charge'
            and x.account_id = c.cash_account_id and x.amount = -c.amount and x.doc_kind = 'receipt' and x.doc_id = r.id
            and x.on_date = r.received_on and x.reverses_move_id is null
            and not exists (select 1 from public.cash_moves z where z.org_id = x.org_id and z.reverses_move_id = x.id)))
        or (c.cash_account_id is not null and (
          select count(*) from public.expenses x where x.org_id = c.org_id and x.cash_move_id = c.cash_move_id and x.source = 'adjustment'
            and x.doc_kind = 'receipt' and x.doc_id = r.id and x.amount = c.amount and x.reverses_id is null)
          <> case when r.status = 'void' then 1 else 0 end)) as bad
      from public.receipt_charges c where c.org_id = r.org_id and c.doc_id = r.id
    ) as ch
    where r.posted_at is not null and (s.n <> (t.net > 0 and not exists (select 1 from public.account_lines al where al.org_id = r.org_id and al.receipt_id = r.id and al.currency = 'USD'))::int or s.good <> s.n
      or (r.status = 'posted' and s.reversed > 0) or (r.status = 'void' and s.reversed <> s.n)
      or p.n <> (t.paid > 0)::int or p.good <> p.n or ch.bad > 0)
  ) + (
    select count(*) from (
      select e.id from public.party_entries e
      left join public.receipts r on r.org_id = e.org_id and r.id = e.doc_id
      where e.doc_kind = 'receipt' and (r.id is null or r.posted_at is null
        or (e.reverses_entry_id is null and e.kind not in ('purchase', 'payout'))
        or (e.reverses_entry_id is null and e.kind = 'purchase' and e.party_id <> r.party_id
          and not exists (select 1 from public.receipt_charges c where c.org_id = e.org_id and c.party_entry_id = e.id)))
      union all
      select x.id from public.cash_moves x
      left join public.receipts r on r.org_id = x.org_id and r.id = x.doc_id
      where x.doc_kind = 'receipt' and (r.id is null or r.posted_at is null or x.kind not in ('receipt_paid', 'receipt_charge')
        or (x.kind = 'receipt_charge' and x.reverses_move_id is null
          and not exists (select 1 from public.receipt_charges c where c.org_id = x.org_id and c.cash_move_id = x.id)))
      union all
      select x.id from public.expenses x
      left join public.receipts r on r.org_id = x.org_id and r.id = x.doc_id
      where x.doc_kind = 'receipt' and (r.id is null or r.status <> 'void' or x.source <> 'adjustment'
        or not exists (select 1 from public.expense_categories k where k.org_id = x.org_id and k.id = x.category_id and k.system_code = 'voided_receipt')
        or x.division_id <> (select w.division_id from public.warehouses w where w.org_id = r.org_id and w.id = r.warehouse_id)
        or (x.reverses_id is null and not exists (select 1 from public.receipt_charges c where c.org_id = x.org_id and c.doc_id = r.id and c.cash_move_id = x.cash_move_id))
        or (x.reverses_id is not null and not exists (select 1 from public.expenses y where y.org_id = x.org_id and y.id = x.reverses_id and y.doc_kind = 'receipt' and y.doc_id = x.doc_id)))
    ) as v
  )
  union all
  -- 18. المرتجع (الخطّة 14، E55): لكل مرتجع مرحَّل أو ملغى بعد ترحيله قيد supplier_return أصلي واحد للمورّد بدفتره ويومه ورقمه = Σ
  --     المقبول (أو ولا واحد للمقبول صفر)، ومصروف «فرق مرتجع» أصلي واحد بوحدته = قيمة السحب − المقبول (أو ولا واحد للفرق صفر)، فالقيد
  --     + المصروف = Σ قيم سحبه؛ والمرحَّل بلا عكس والملغى كلها معكوسة؛ والمسوّدة بلاهن؛ وماكو قيد ولا مصروف مرتجع بلا مستند مرحَّل.
  select 'return_ties', (
    select count(*) from public.supplier_returns s
    join public.warehouses w on w.org_id = s.org_id and w.id = s.warehouse_id
    cross join lateral (
      select coalesce((select sum(a.credit_amount) from public.supplier_return_line_amounts a where a.org_id = s.org_id and a.doc_id = s.id), 0) as credit,
        coalesce((select -sum(m.value) from public.stock_moves m where m.org_id = s.org_id and m.doc_kind = 'supplier_return' and m.doc_id = s.id
          and m.reverses_move_id is null), 0) as drawn
    ) as t
    cross join lateral (
      select count(*) filter (where e.reverses_entry_id is null) as n,
        coalesce(sum(e.amount) filter (where e.reverses_entry_id is null), 0) as original,
        count(*) filter (where e.reverses_entry_id is null and (e.party_id <> s.party_id or e.book_id <> s.book_id or e.kind <> 'supplier_return'
          or e.on_date <> s.returned_on or e.doc_no is distinct from s.doc_no)) as foreign_rows,
        count(*) filter (where e.reverses_entry_id is not null) as reversed
      from public.party_entries e where e.org_id = s.org_id and e.doc_kind = 'supplier_return' and e.doc_id = s.id
    ) as p
    cross join lateral (
      select count(*) filter (where x.reverses_id is null) as n,
        coalesce(sum(x.amount) filter (where x.reverses_id is null), 0) as original,
        count(*) filter (where x.source <> 'adjustment' or x.division_id <> w.division_id or not exists (select 1 from public.expense_categories k
          where k.org_id = x.org_id and k.id = x.category_id and k.system_code = 'supplier_return_diff')) as foreign_rows,
        count(*) filter (where x.reverses_id is not null) as reversed
      from public.expenses x where x.org_id = s.org_id and x.doc_kind = 'supplier_return' and x.doc_id = s.id
    ) as x
    where (s.posted_at is null and (p.n > 0 or x.n > 0))
      or (s.posted_at is not null and (p.n <> (t.credit > 0)::int or p.original <> t.credit or p.foreign_rows > 0
        or x.n <> (t.drawn <> t.credit)::int or x.original <> t.drawn - t.credit or x.foreign_rows > 0
        or (s.status = 'posted' and (p.reversed > 0 or x.reversed > 0))
        or (s.status = 'void' and (p.reversed <> p.n or x.reversed <> x.n))))
  ) + (
    select count(*) from (
      select e.id from public.party_entries e
      left join public.supplier_returns s on s.org_id = e.org_id and s.id = e.doc_id
      where (e.doc_kind = 'supplier_return' and (s.id is null or s.posted_at is null or e.kind <> 'supplier_return'))
        or (e.kind = 'supplier_return' and e.doc_kind is distinct from 'supplier_return')
      union all
      select x.id from public.expenses x
      left join public.supplier_returns s on s.org_id = x.org_id and s.id = x.doc_id
      where x.doc_kind = 'supplier_return' and (s.id is null or s.posted_at is null)
    ) as v
  )
  union all
  -- 19. التصحيح (الخطّة 15، E55): لكل تصحيح Σ قيم حركات تقييمه الأصلية = lot_share، وlot_share + المصروف = الفرق = الجديد − القديم،
  --     وقيده adjustment للمورّد (purchase لإكمال سعر شراء بلا سعر، 0020) بدفتر الاستلام = −الفرق، ومصروفه «فرق سعر شراء» بوحدة الاستلام = expense_amount (أو بلاه للصفر)؛
  --     والمرحَّل بلا عكس والملغى كلها معكوسة؛ وماكو قيد ولا مصروف تصحيح بلا تصحيح يشير إله.
  select 'revaluation_ties', (
    select count(*) from public.receipt_revaluations v
    join public.receipts r on r.org_id = v.org_id and r.id = v.receipt_id
    join public.warehouses w on w.org_id = r.org_id and w.id = r.warehouse_id
    cross join lateral (
      select coalesce(sum(m.value) filter (where m.reverses_move_id is null), 0) as moved,
        count(*) filter (where m.reverses_move_id is null) as n,
        count(*) filter (where m.reverses_move_id is not null) as reversed
      from public.stock_moves m where m.org_id = v.org_id and m.doc_kind = 'receipt_revalue' and m.doc_id = v.id
    ) as m
    left join public.party_entries e on e.org_id = v.org_id and e.id = v.party_entry_id
    left join public.expenses x on x.org_id = v.org_id and x.id = v.expense_id
    where m.moved <> v.lot_share or v.lot_share + v.expense_amount <> v.diff or v.diff <> v.new_total - v.old_total
      or e.id is null or e.kind <> case when v.unit_price is not null then 'purchase' else 'adjustment' end or e.amount <> -v.diff or e.party_id <> r.party_id or e.book_id <> r.book_id
      or e.doc_kind is distinct from 'receipt_revalue' or e.doc_id is distinct from v.id
      or (v.expense_amount = 0) <> (v.expense_id is null) or (v.expense_id is not null and x.id is null)
      or (x.id is not null and (x.amount <> v.expense_amount or x.source <> 'adjustment' or x.division_id <> w.division_id
        or x.doc_kind is distinct from 'receipt_revalue' or x.doc_id is distinct from v.id
        or not exists (select 1 from public.expense_categories k where k.org_id = x.org_id and k.id = x.category_id and k.system_code = 'purchase_price_diff')))
      or (v.status = 'posted' and (m.reversed > 0
        or exists (select 1 from public.party_entries z where z.org_id = v.org_id and z.reverses_entry_id = v.party_entry_id)
        or exists (select 1 from public.expenses z where z.org_id = v.org_id and z.reverses_id = v.expense_id)))
      or (v.status = 'void' and (m.reversed <> m.n
        or not exists (select 1 from public.party_entries z where z.org_id = v.org_id and z.reverses_entry_id = v.party_entry_id)
        or (v.expense_id is not null and not exists (select 1 from public.expenses z where z.org_id = v.org_id and z.reverses_id = v.expense_id))))
  ) + (
    select count(*) from (
      select e.id from public.party_entries e
      where e.doc_kind = 'receipt_revalue' and e.reverses_entry_id is null
        and not exists (select 1 from public.receipt_revaluations v where v.org_id = e.org_id and v.party_entry_id = e.id)
      union all
      select x.id from public.expenses x
      where x.doc_kind = 'receipt_revalue' and x.reverses_id is null
        and not exists (select 1 from public.receipt_revaluations v where v.org_id = x.org_id and v.expense_id = x.id)
    ) as v
  )
$$;


-- ٤) delete_flock: جسم 0042 حرفاً، والزيادة الوحيدة «بيع بيض في «الحسابات»» بعد رصيد البيض السابق: وجبة باع من بيضها سطرٌ (حيّ أو ملغى)
--    لا تُحذف، وكانت ترمي المفتاح الأجنبيّ بجملته العامّة بعد أن صار إلغاء السطر يفرغ الخانة (المراجعة الثانية DB-W4). وتعديل التسكين
--    (edit_flock) يعدّ التسويق المسجَّل وحده، فيمرّ بعد إلغاء البيع.
create or replace function public.delete_flock(p_flock uuid, p_expected_version int, p_client_ref uuid) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_fn constant text := 'delete_flock';
  v_cached jsonb;
  v_org uuid := public.auth_org();
  v_lock date;
  f public.flocks;
  v_hall text;
  v_has text[] := '{}';
  v_result jsonb;
begin
  v_cached := private.ref_claim(v_fn, p_client_ref, jsonb_build_object('flock', p_flock, 'version', p_expected_version));
  if v_cached is not null then
    return v_cached;
  end if;
  perform private.require('flock.manage');
  set local lock_timeout = '5s';
  perform private.period_guard();
  select * into f from public.flocks x where x.org_id = v_org and x.id = p_flock for update;
  if f.id is null then
    return private.ref_store(v_fn, p_client_ref, jsonb_build_object('flock_id', p_flock, 'deleted', false));
  end if;
  if not public.in_scope_site(f.site_id) then
    raise exception 'out_of_scope' using hint = 'قاعة هذا الفوج خارج نطاقك. اطلب من مالك المنشأة إضافة حقلها إلى نطاقك.';
  end if;
  select h.name into v_hall from public.halls h where h.org_id = f.org_id and h.id = f.hall_id;
  if f.status = 'void' then
    raise exception 'flock_void' using hint = 'حُذفت قاعة هذا الفوج، فلا يُعرض ولا يُسجَّل له شيء.';
  end if;
  if f.status = 'closed' then
    raise exception 'flock_closed' using hint = format('فوج «%s» مغلق، فلا يُحذف.', v_hall);
  end if;
  if p_expected_version is null or f.version <> p_expected_version then
    raise exception 'stale_flock' using hint = format('تغيّر فوج «%s» من جهاز آخر بعد فتح الشاشة. حدّث الشاشة ثمّ احذفه.', v_hall);
  end if;
  select l.locked_through into v_lock from public.period_locks l where l.org_id = f.org_id;
  if v_lock is not null and f.placed_on <= v_lock then
    raise exception 'period_locked' using hint = format('الحسابات مقفلة حتى %s، وتسكين الفوج %s داخلها، فلا يُحذف.', to_char(v_lock, 'DD/MM/YYYY'), to_char(f.placed_on, 'DD/MM/YYYY'));
  end if;
  if exists (select 1 from public.flock_daily x where x.org_id = f.org_id and x.flock_id = f.id)
      or exists (select 1 from public.flock_visits x where x.org_id = f.org_id and x.flock_id = f.id and x.voided_at is null)
      or exists (select 1 from public.flock_day_rejects x where x.org_id = f.org_id and x.flock_id = f.id) then
    v_has := v_has || 'جولات يومية'::text;
  end if;
  if exists (select 1 from public.flock_weights x where x.org_id = f.org_id and x.flock_id = f.id) then
    v_has := v_has || 'أوزان'::text;
  end if;
  -- 0035: الغاز المسجَّل (بعدد) باسمه؛ والصفّ الممسوح (عدد فارغ بنسخة) لا يمنع الحذف.
  if exists (select 1 from public.flock_day_gas x where x.org_id = f.org_id and x.flock_id = f.id and x.cylinders is not null) then
    v_has := v_has || 'الغاز'::text;
  end if;
  -- 0037: والكاز المسجَّل (بلترات) باسمه بعد الغاز؛ والصفّ الممسوح (لترات فارغة بنسخة) لا يمنع الحذف.
  if exists (select 1 from public.flock_day_kerosene x where x.org_id = f.org_id and x.flock_id = f.id and x.liters is not null) then
    v_has := v_has || 'الكاز'::text;
  end if;
  -- 0042: والتسويق المسجَّل (ببيض) باسمه بعد الكاز، والصفّ الممسوح لا يمنع الحذف؛ ورصيد البيض السابق المكتوب (والممسوح يذهب مع الوجبة).
  if exists (select 1 from public.flock_day_eggs_out x where x.org_id = f.org_id and x.flock_id = f.id and x.eggs is not null) then
    v_has := v_has || 'التسويق'::text;
  end if;
  if f.eggs_opening is not null then
    v_has := v_has || 'رصيد البيض السابق'::text;
  end if;
  -- 0044: وبيع بيضها في «الحسابات» (ولو أُلغي السطر: صفّ القاعة يبقى معه والسطور لا تُحذف) باسمه، لا بجملة المفتاح الأجنبيّ العامّة (DB-W4).
  if exists (select 1 from public.account_line_halls x where x.org_id = f.org_id and x.flock_id = f.id) then
    v_has := v_has || 'بيع بيض في «الحسابات»'::text;
  end if;
  if exists (select 1 from public.flock_issues x where x.org_id = f.org_id and x.flock_id = f.id)
      or exists (select 1 from public.flock_costs x where x.org_id = f.org_id and x.flock_id = f.id) then
    v_has := v_has || 'صرف من المخزن'::text;
  end if;
  if exists (select 1 from public.flock_logs x where x.org_id = f.org_id and x.flock_id = f.id) then
    v_has := v_has || 'أدوية'::text;
  end if;
  if exists (select 1 from public.flock_vaccinations x where x.org_id = f.org_id and x.flock_id = f.id) then
    v_has := v_has || 'تأشيرات لقاح'::text;
  end if;
  -- 0029: تذاكر الوزن (ولو ملغاة: وقفاتها تشير إلى الفوج) والبيع وفرق العدّ والإغلاق السابق بأسمائها، لا بجملة المفتاح الأجنبيّ العامّة.
  if exists (select 1 from public.weigh_ticket_stops x where x.org_id = f.org_id and x.flock_id = f.id) then
    v_has := v_has || 'تذاكر وزن'::text;
  end if;
  if exists (select 1 from public.flock_counts x where x.org_id = f.org_id and x.flock_id = f.id and x.kind = 'sold') then
    v_has := v_has || 'بيع'::text;
  end if;
  if exists (select 1 from public.flock_counts x where x.org_id = f.org_id and x.flock_id = f.id and x.kind = 'count_adjust') then
    v_has := v_has || 'فرق عدّ'::text;
  end if;
  if exists (select 1 from public.flock_closes x where x.org_id = f.org_id and x.flock_id = f.id) then
    v_has := v_has || 'إغلاق سابق'::text;
  end if;
  if cardinality(v_has) > 0 then
    raise exception 'flock_has_records' using hint = format('لفوج «%s» سجلّ (%s)، فلا يُحذف. إن كان التاريخ أو العدد غلطاً فاضغط «عدّل الفوج» وصحّحه.',
      v_hall, array_to_string(v_has, '، '));
  end if;
  -- 0032: الزيارات الملغاة وحدها لا تمنع الحذف (الحيّة تمنعه أعلاه مع صفّ يومها)، فتُحذف مع الفوج، وسجلّ التدقيق يحفظها.
  delete from public.flock_visits x where x.org_id = f.org_id and x.flock_id = f.id and x.voided_at is not null;
  -- 0035: وصفوف الغاز الممسوحة كذلك (لا كتابة بعدها: الوجبة نفسها تُحذف، فلا ABA).
  delete from public.flock_day_gas x where x.org_id = f.org_id and x.flock_id = f.id and x.cylinders is null;
  -- 0037: وصفوف الكاز الممسوحة كذلك.
  delete from public.flock_day_kerosene x where x.org_id = f.org_id and x.flock_id = f.id and x.liters is null;
  -- 0042: وصفوف التسويق الممسوحة كذلك.
  delete from public.flock_day_eggs_out x where x.org_id = f.org_id and x.flock_id = f.id and x.eggs is null;
  begin
    delete from public.flocks x where x.org_id = f.org_id and x.id = f.id;
  exception when foreign_key_violation then
    raise exception 'flock_has_records' using hint = format('لفوج «%s» سجلّ مرتبط به، فلا يُحذف. إن كان التاريخ أو العدد غلطاً فاضغط «عدّل الفوج» وصحّحه.', v_hall);
  end;
  v_result := jsonb_build_object('flock_id', f.id, 'deleted', true);
  return private.ref_store(v_fn, p_client_ref, v_result);
end
$$;

-- ─── هـ. صفوف الورقة ─────────────────────────────────────────────────────────────────────────────────────────────
-- يوم قيد «باقٍ» يُسعَّر الآن: يومه إن قبله check_post_date (لا أقدم من 7 أيام ولا بعد اليوم ولا في فترة مقفلة) وإلّا اليوم. مرآة واحدة
-- للكاتب (price_account_line) والقارئ (price_on في account_line_json)، فلا تخمّنه الشاشة من ساعة الجهاز (المراجعة الثانية UIF-5).
create or replace function private.account_price_on(p_on date) returns date
language sql stable security definer set search_path = public, pg_temp as $$
  select case when p_on >= public.app_today() - 7 and p_on <= public.app_today()
      and not exists (select 1 from public.period_locks k where k.org_id = public.auth_org() and p_on <= k.locked_through)
    then p_on else public.app_today() end
$$;

-- تفصيل السطر كما تعرضه الورقة: العدد والسعر والمبلغ وسعر الصرف وما يساويه بالدينار، والمادّة، والاستلام وقيمته بالدينار، والقاعات وبيض كلّ
-- واحدة، و«يُلغى/يُسعَّر» بفحوص الكاتبين نفسها وبترتيبها (void_block: اليوم مقفل، ثمّ وجبة مغلقة، ثمّ يوم سطر القاعات مقفل)، وprice_on يوم
-- قيد «الباقي» الحيّ إن سُعِّر الآن، وcan_price لا يقول نعم لجهة مؤرشفة (التسعير يرفضها، DB-R2).
create or replace function private.account_line_json(l public.account_lines) returns jsonb
language sql stable security definer set search_path = public, pg_temp as $$
  with lk as (
    select (select k.locked_through from public.period_locks k where k.org_id = l.org_id) as locked_through
  ), hl as (
    select coalesce(jsonb_agg(jsonb_build_object('flock_id', x.flock_id, 'hall_id', x.hall_id, 'hall_name', h.name, 'eggs', x.eggs)
        order by private.natural_key(h.name) collate "C", x.hall_id), '[]'::jsonb) as halls,
      count(*) as n, coalesce(bool_or(f.status = 'closed'), false) as closed
    from public.account_line_halls x
    join public.halls h on h.org_id = x.org_id and h.id = x.hall_id
    join public.flocks f on f.org_id = x.org_id and f.id = x.flock_id
    where x.org_id = l.org_id and x.line_id = l.id
  ), blk as (
    select case
      when l.status <> 'live' then null
      when k.locked_through is not null and public.app_today() <= k.locked_through then 'period_locked'
      when h.n > 0 and h.closed then 'flock_closed'
      when h.n > 0 and k.locked_through is not null and l.on_date <= k.locked_through then 'period_locked'
    end as v
    from lk k cross join hl h
  )
  select jsonb_build_object(
    'id', l.id, 'direction', l.direction, 'qty', private.acct_qty(l.qty, l.qty_unit), 'qty_unit', l.qty_unit,
    'price', private.acct_num(l.price), 'price_unit', l.price_unit, 'amount', private.acct_money(l.amount, l.currency),
    'rate', private.acct_num(l.rate),
    'converted', case when l.rate is not null and l.amount is not null then private._mul_div_round(l.rate, l.amount, 1, 0)::text end,
    'item', (select jsonb_build_object('id', i.id, 'name', i.name, 'base_unit', i.base_unit) from public.items i where i.org_id = l.org_id and i.id = l.item_id),
    'store', l.store,
    'receipt', (select jsonb_build_object('id', r.id, 'doc_no', r.doc_no, 'status', r.status, 'warehouse_name', w.name,
        'stock_value', round(coalesce(a.line_total, 0), 0)::text)
      from public.receipts r
      join public.warehouses w on w.org_id = r.org_id and w.id = r.warehouse_id
      left join public.receipt_line_amounts a on a.org_id = r.org_id and a.line_id = l.receipt_line_id
      where r.org_id = l.org_id and r.id = l.receipt_id),
    'halls', h.halls, 'note', l.note, 'on_date', l.on_date, 'priced_on', l.priced_on, 'version', l.version,
    'can_void', l.status = 'live' and public.can('void') and b.v is null,
    'can_price', l.status = 'live' and l.amount is null and public.can('sale.record')
      and not exists (select 1 from public.parties p where p.org_id = l.org_id and p.id = l.party_id and p.archived_at is not null),
    'price_on', case when l.status = 'live' and l.amount is null then private.account_price_on(l.on_date) end,
    'void_block', b.v)
  from hl h cross join blk b
$$;

-- صفوف ورقة الحساب (جهة، دفتر، عملة): كلّ القيود من p_from وسطور الباقي (حيّة وملغاة) بيومها، بترتيب (اليوم، وقت الكتابة، المعرّف)، والرصيد
-- الجاري بعد كلّ صفّ (المرحَّل قبل p_from + المجموع؛ صفّ الباقي بلا مدين ولا دائن). p_key يرجع صفّاً واحداً بمفتاحه ('e:' للقيد و'l:' للباقي)
-- برقمه ورصيده من الورقة كلّها (جواب الكتّاب).
create or replace function private.sheet_rows(p_party uuid, p_book uuid, p_currency text, p_from date, p_key text) returns jsonb
language sql stable security definer set search_path = public, pg_temp as $$
  with src as (
    select 'e:' || e.id::text as key, 'entry'::text as source, e.id as entry_id, e.kind, e.doc_kind, e.doc_id, e.doc_no, e.amount, e.on_date,
      e.created_at, e.id as sort_id, e.reverses_entry_id, e.reason, null::numeric as rate,
      case when e.doc_kind = 'account_line' then e.doc_id
        when e.doc_kind = 'receipt' and e.kind = 'purchase' then (select l.id from public.account_lines l where l.org_id = e.org_id and l.receipt_id = e.doc_id)
      end as line_id,
      exists (select 1 from public.party_entries r where r.org_id = e.org_id and r.party_id = e.party_id and r.book_id = e.book_id
        and r.reverses_entry_id = e.id) as reversed
    from public.party_entries e
    where p_currency = 'IQD' and e.org_id = public.auth_org() and e.party_id = p_party and e.book_id = p_book
      and (p_from is null or e.on_date >= p_from)
    union all
    select 'e:' || e.id::text, 'entry', e.id, e.kind, e.doc_kind, e.doc_id, e.doc_no, e.amount, e.on_date, e.created_at, e.id, e.reverses_entry_id,
      e.reason, e.rate, case when e.doc_kind = 'account_line' then e.doc_id end,
      exists (select 1 from public.fx_entries r where r.org_id = e.org_id and r.party_id = e.party_id and r.book_id = e.book_id
        and r.reverses_entry_id = e.id)
    from public.fx_entries e
    where p_currency = 'USD' and e.org_id = public.auth_org() and e.party_id = p_party and e.book_id = p_book
      and (p_from is null or e.on_date >= p_from)
    union all
    select 'l:' || l.id::text, 'line', null, 'line', null, null, null, null, l.on_date, l.created_at, l.id, null, l.void_reason, null, l.id, false
    from public.account_lines l
    where l.org_id = public.auth_org() and l.party_id = p_party and l.book_id = p_book and l.currency = p_currency and l.amount is null
      and (p_from is null or l.on_date >= p_from)
  ), bf as (
    select case when p_from is null then 0::numeric
      when p_currency = 'USD' then coalesce((select sum(e.amount) from public.fx_entries e where e.org_id = public.auth_org()
        and e.party_id = p_party and e.book_id = p_book and e.on_date < p_from), 0)
      else coalesce((select sum(e.amount) from public.party_entries e where e.org_id = public.auth_org()
        and e.party_id = p_party and e.book_id = p_book and e.on_date < p_from), 0)
    end as v
  ), ord as (
    select s.*, row_number() over w as n, (select v from bf) + coalesce(sum(s.amount) over w, 0) as balance
    from src s
    window w as (order by s.on_date, s.created_at, s.sort_id rows between unbounded preceding and current row)
  )
  select coalesce(jsonb_agg(jsonb_build_object(
      'n', o.n, 'key', o.key, 'on_date', o.on_date, 'source', o.source, 'entry_id', o.entry_id, 'kind', o.kind,
      'doc_kind', o.doc_kind, 'doc_id', o.doc_id, 'doc_no', o.doc_no,
      'debit', case when o.amount > 0 then private.acct_money(o.amount, p_currency) end,
      'credit', case when o.amount < 0 then private.acct_money(-o.amount, p_currency) end,
      'balance', private.acct_money(o.balance, p_currency),
      'pending', o.source = 'line',
      'status', case when o.source = 'line' then l.status when o.reverses_entry_id is not null then 'reversal' when o.reversed then 'void' else 'live' end,
      'reverses', o.reverses_entry_id, 'reversed', o.reversed, 'reason', o.reason,
      'rate', private.acct_num(o.rate),
      'converted', case when o.rate is not null then private._mul_div_round(o.rate, o.amount, 1, 0)::text end,
      'line', case when l.id is not null then private.account_line_json(l) end,
      'transfer', case when o.doc_kind = 'account_transfer' then (
        select jsonb_build_object('id', t.id, 'doc_no', t.doc_no,
          'side', case when t.from_party_id = p_party and t.from_book_id = p_book then 'from' else 'to' end,
          'other', case when t.from_party_id = p_party and t.from_book_id = p_book
            then jsonb_build_object('party_id', t.to_party_id, 'name', tp.name, 'section', private.book_section(t.to_book_id))
            else jsonb_build_object('party_id', t.from_party_id, 'name', fp.name, 'section', private.book_section(t.from_book_id)) end,
          'note', t.note, 'status', t.status)
        from public.account_transfers t
        join public.parties fp on fp.org_id = t.org_id and fp.id = t.from_party_id
        join public.parties tp on tp.org_id = t.org_id and tp.id = t.to_party_id
        where t.org_id = public.auth_org() and t.id = o.doc_id) end,
      'voucher', case when o.source = 'entry' and p_currency = 'IQD' then (
          select jsonb_build_object('entry_id', o.entry_id, 'doc_no', o.doc_no, 'box', jsonb_build_object('id', c.id, 'name', c.name))
          from public.cash_moves m join public.cash_accounts c on c.org_id = m.org_id and c.id = m.account_id
          where m.org_id = public.auth_org() and m.party_entry_id = o.entry_id order by m.seq limit 1)
        when o.source = 'entry' then (
          select jsonb_build_object('entry_id', o.entry_id, 'doc_no', o.doc_no, 'box', jsonb_build_object('id', x.id, 'name', x.name))
          from public.fx_box_moves m join public.fx_boxes x on x.org_id = m.org_id and x.id = m.box_id
          where m.org_id = public.auth_org() and m.fx_entry_id = o.entry_id) end,
      'detail', case when o.source = 'entry' and p_currency = 'IQD' then private.entry_detail(o.entry_id) end)
    order by o.n), '[]'::jsonb)
  from ord o
  left join public.account_lines l on l.org_id = public.auth_org() and l.id = o.line_id
  where p_key is null or o.key = p_key
$$;

-- خلاصة الحساب حتى اليوم: «لنا» مجموع الموجب و«له» مجموع السالب بلا إشارة بلا القيد الملغى وعكسه معاً (كـparties_register)، والرصيد مجموع
-- القيود كلّها، والباقي وكمياته، وللدولار ما يساويه بالدينار لما له سعر وعدد ما لا سعر له (بلا الملغى وعكسه)، ورصيد سابق حيّ.
create or replace function private.sheet_summary(p_party uuid, p_book uuid, p_currency text) returns jsonb
language sql stable security definer set search_path = public, pg_temp as $$
  with ent as (
    select e.amount, null::numeric as rate, e.kind, e.reverses_entry_id,
      count(*) over (partition by coalesce(e.reverses_entry_id, e.id)) > 1 as voided
    from public.party_entries e
    where p_currency = 'IQD' and e.org_id = public.auth_org() and e.party_id = p_party and e.book_id = p_book and e.on_date <= public.app_today()
    union all
    select e.amount, e.rate, e.kind, e.reverses_entry_id, count(*) over (partition by coalesce(e.reverses_entry_id, e.id)) > 1
    from public.fx_entries e
    where p_currency = 'USD' and e.org_id = public.auth_org() and e.party_id = p_party and e.book_id = p_book and e.on_date <= public.app_today()
  ), pend as (
    select l.qty, l.qty_unit from public.account_lines l
    where l.org_id = public.auth_org() and l.party_id = p_party and l.book_id = p_book and l.currency = p_currency and l.amount is null
      and l.status = 'live'
  )
  select jsonb_build_object(
    'debit', private.acct_money(coalesce((select sum(x.amount) from ent x where not x.voided and x.amount > 0), 0), p_currency),
    'credit', private.acct_money(coalesce((select sum(-x.amount) from ent x where not x.voided and x.amount < 0), 0), p_currency),
    'balance', private.acct_money(coalesce((select sum(x.amount) from ent x), 0), p_currency),
    'pending', (select count(*) from pend)::int,
    'pending_qty', jsonb_build_object(
      'egg', coalesce((select sum(q.qty) from pend q where q.qty_unit = 'egg'), 0)::bigint,
      'chick', coalesce((select sum(q.qty) from pend q where q.qty_unit = 'chick'), 0)::bigint,
      'kg', private.acct_num(coalesce((select sum(q.qty) from pend q where q.qty_unit = 'kg'), 0)),
      'bag', coalesce((select sum(q.qty) from pend q where q.qty_unit = 'bag'), 0)::bigint),
    'converted', case when p_currency = 'USD' then coalesce((select sum(private._mul_div_round(x.rate, x.amount, 1, 0)) from ent x
      where not x.voided and x.rate is not null), 0)::text end,
    'unrated', case when p_currency = 'USD' then (select count(*) from ent x where not x.voided and x.rate is null)::int else 0 end,
    'opening_exists', exists (select 1 from ent x where x.kind = 'opening' and x.reverses_entry_id is null and not x.voided))
$$;

-- مجاميع حسابات دفتر بعملة (كلّها، أو جهات p_parties): «لنا عندهم» مجموع الأرصدة الموجبة، و«لهم علينا» مجموع السالبة بلا إشارة، والصافي.
create or replace function private.account_totals(p_book uuid, p_currency text, p_parties uuid[]) returns jsonb
language sql stable security definer set search_path = public, pg_temp as $$
  with acc as (
    select a.party_id from public.party_accounts a
    join public.parties p on p.org_id = a.org_id and p.id = a.party_id and p.system_kind is null
    where a.org_id = public.auth_org() and a.book_id = p_book and a.currency = p_currency and (p_parties is null or a.party_id = any (p_parties))
  ), bal as (
    select e.party_id, sum(e.amount) as b from public.party_entries e
    where p_currency = 'IQD' and e.org_id = public.auth_org() and e.book_id = p_book and e.on_date <= public.app_today() group by e.party_id
    union all
    select e.party_id, sum(e.amount) from public.fx_entries e
    where p_currency = 'USD' and e.org_id = public.auth_org() and e.book_id = p_book and e.on_date <= public.app_today() group by e.party_id
  ), t as (
    select coalesce(x.b, 0) as b from acc c left join bal x on x.party_id = c.party_id
  )
  select jsonb_build_object('owed_to_us', private.acct_money(coalesce(sum(t.b) filter (where t.b > 0), 0), p_currency),
    'owed_by_us', private.acct_money(coalesce(sum(-t.b) filter (where t.b < 0), 0), p_currency),
    'balance', private.acct_money(coalesce(sum(t.b), 0), p_currency))
  from t
$$;

-- عنصر القسم في account_sections وsection_accounts: الدفتر ونطاقه وعملاته وعدد حساباته وسطوره الباقية ومجاميعه بكلّ عملة (الدولار فارغ بلا حساب
-- دولار)؛ والقسم خارج النطاق أصفار بلا أرقام.
create or replace function private.section_summary(p_section text) returns jsonb
language plpgsql stable security definer set search_path = public, pg_temp as $$
declare
  b public.ledger_books := private.section_book(p_section);
  v_in boolean := public.in_scope_book(b.id);
  v_cur text[];
begin
  select d.currencies into v_cur from private.account_section_defs() d where d.code = p_section;
  return jsonb_build_object('code', p_section, 'book_id', b.id, 'book_name', b.name, 'in_scope', v_in, 'archived', b.archived_at is not null,
    'currencies', to_jsonb(v_cur),
    'accounts', case when v_in then (select count(*) from public.party_accounts a
      join public.parties p on p.org_id = a.org_id and p.id = a.party_id and p.system_kind is null
      where a.org_id = b.org_id and a.book_id = b.id)::int else 0 end,
    'pending', case when v_in then (select count(*) from public.account_lines l
      where l.org_id = b.org_id and l.book_id = b.id and l.amount is null and l.status = 'live')::int else 0 end,
    'totals', jsonb_build_object(
      'IQD', case when v_in then private.account_totals(b.id, 'IQD', null)
        else jsonb_build_object('owed_to_us', '0', 'owed_by_us', '0', 'balance', '0') end,
      'USD', case when v_in and exists (select 1 from public.party_accounts a where a.org_id = b.org_id and a.book_id = b.id and a.currency = 'USD')
        then private.account_totals(b.id, 'USD', null) end));
end
$$;


-- ─── و. الكتّاب ──────────────────────────────────────────────────────────────────────────────────────────────────
-- ترتيب الأقفال (§2.3): الجهات (lock_parties بترتيب المعرّف) ← التاريخ (check_post_date وفيه period_guard وصفّ الوحدة) ← السطر أو النقل
-- ← الوجبات for update بترتيب المعرّف ← صفوف التسويق ← (المخزن: داخل record_purchase) ← صندوق الدولار for update ← العدّاد. كلّ قيد دينار
-- جديد يتبعه private.allocate_entry (اكتمال التوزيع) وكلّ ترحيل private.mark_division_posted.

-- النقل كما ترجعه الكتّاب.
create or replace function private.account_transfer_json(t public.account_transfers) returns jsonb
language sql stable security definer set search_path = public, pg_temp as $$
  select jsonb_build_object('id', t.id, 'doc_no', t.doc_no, 'currency', t.currency, 'amount', private.acct_money(t.amount, t.currency),
    'on_date', t.on_date, 'note', t.note, 'status', t.status,
    'from', jsonb_build_object('party_id', t.from_party_id,
      'name', (select p.name from public.parties p where p.org_id = t.org_id and p.id = t.from_party_id), 'section', private.book_section(t.from_book_id)),
    'to', jsonb_build_object('party_id', t.to_party_id,
      'name', (select p.name from public.parties p where p.org_id = t.org_id and p.id = t.to_party_id), 'section', private.book_section(t.to_book_id)))
$$;

-- قيد الدولار كما ترجعه الكتّاب (المبلغ بإشارته: موجب «لنا» وسالب «له»).
create or replace function private.fx_entry_json(e public.fx_entries) returns jsonb
language sql immutable set search_path = public, pg_temp as $$
  select jsonb_build_object('id', e.id, 'doc_no', e.doc_no, 'kind', e.kind, 'amount', private.acct_money(e.amount, 'USD'), 'on_date', e.on_date,
    'rate', private.acct_num(e.rate))
$$;

-- ١) فتح حساب بعملته (أو «موجود» بالعملة نفسها). عملة الحساب لا تتغيّر بعد فتحه.
create or replace function public.open_account(p_client_ref uuid, p_party uuid, p_section text, p_currency text) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_fn constant text := 'open_account';
  v_cached jsonb;
  v_cur text[];
  v_label text;
  v_currency text;
  v_status text;
  b public.ledger_books;
  p public.parties;
begin
  set local lock_timeout = '5s';
  perform private.require('party.create');
  v_cached := private.ref_claim(v_fn, p_client_ref, jsonb_build_object('party', p_party, 'section', p_section, 'currency', p_currency));
  if v_cached is not null then
    return v_cached;
  end if;
  b := private.section_book(p_section);
  perform private.book_for_post(b.id);
  -- قفل الجهة قبل قراءتها (DB-W1): أرشفةٌ تنتظر هذا القفل أو ينتظرها، فما يُقرأ بعده حاليّ.
  perform private.lock_parties(array[p_party]);
  p := private.party_for_post(p_party);
  if p.archived_at is not null then
    raise exception 'party_archived' using hint = format('الجهة «%s» مؤرشفة، فلا يُفتح لها حساب. أعِدها من الأرشيف أوّلاً.', p.name);
  end if;
  select d.currencies, d.label into v_cur, v_label from private.account_section_defs() d where d.code = p_section;
  if p_currency is null or not (p_currency = any (v_cur)) then
    raise exception 'currency_not_allowed' using hint = case when cardinality(v_cur) = 1 then format('حسابات «%s» بالدينار وحده.', v_label)
      else format('اختر عملة الحساب في «%s»: الدينار أو الدولار.', v_label) end;
  end if;
  insert into public.party_accounts (org_id, party_id, book_id, currency) values (b.org_id, p.id, b.id, p_currency)
  on conflict (org_id, party_id, book_id) do nothing;
  v_status := case when found then 'opened' else 'exists' end;
  v_currency := private.account_currency(p.id, b.id);
  if v_currency <> p_currency then
    raise exception 'account_currency_fixed' using hint = format('حساب «%s» في «%s» مفتوح %s، ولا تتغيّر عملته.', p.name, v_label,
      case when v_currency = 'USD' then 'بالدولار' else 'بالدينار' end);
  end if;
  return private.ref_store(v_fn, p_client_ref, jsonb_build_object('status', v_status,
    'account', jsonb_build_object('party_id', p.id, 'book_id', b.id, 'section', p_section, 'currency', v_currency)));
end
$$;

-- ٢) سطر في حساب: عدد × سعر (الأفراخ وبيض التفقيس وبيض المائدة ومواد العلف) أو مبلغ (الأدوية)، و«الباقي» بلا سعر يُسعَّر لاحقاً، و«يدخل المخزن»
--    شراءً حقيقيّاً بـrecord_purchase، وقاعات البيض تملأ تسويق يومها.
create or replace function public.record_account_line(p_client_ref uuid, p_id uuid, p_party uuid, p_section text, p_direction int, p_on_date date,
  p_qty numeric, p_qty_unit text, p_price numeric, p_amount numeric, p_rate numeric, p_item uuid, p_store boolean, p_warehouse uuid, p_halls jsonb,
  p_note text, p_receipt_id uuid, p_receipt_line_id uuid, p_currency text) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_fn constant text := 'record_account_line';
  v_cached jsonb;
  v_org uuid;
  v_label text;
  v_currency text;
  v_store boolean := coalesce(p_store, false);
  v_note text := nullif(btrim(coalesce(p_note, '')), '');
  v_halls jsonb := case when p_halls is null or p_halls = 'null'::jsonb then '[]'::jsonb else p_halls end;
  v_unit text;
  v_price_unit text;
  v_divisor int := 1;
  v_dp int;
  v_limit numeric;
  v_amount numeric;
  v_entry uuid;
  v_stock_qty numeric;
  v_stock_price numeric;
  v_kinds text[];
  v_count int;
  v_names text;
  v_ids uuid[] := '{}';
  v_eggs int[] := '{}';
  v_sum numeric := 0;
  v_hall text;
  v_el jsonb;
  v_rows jsonb;
  v_conflict text;
  n int;
  b public.ledger_books;
  p public.parties;
  i public.items;
  w public.warehouses;
  f public.flocks;
  k public.flock_day_eggs_out;
  e public.party_entries;
begin
  set local lock_timeout = '5s';
  perform private.require(case when p_direction = -1 then 'purchase.record' else 'sale.record' end);
  v_cached := private.ref_claim(v_fn, p_client_ref, jsonb_build_object('id', p_id, 'party', p_party, 'section', p_section, 'direction', p_direction,
    'on', p_on_date, 'qty', p_qty, 'qty_unit', p_qty_unit, 'price', p_price, 'amount', p_amount, 'rate', p_rate, 'item', p_item, 'store', p_store,
    'warehouse', p_warehouse, 'halls', p_halls, 'note', p_note, 'receipt', p_receipt_id, 'receipt_line', p_receipt_line_id, 'currency', p_currency));
  if v_cached is not null then
    -- ما أُلغي بعد أوّل جواب لا يُقال «سُجّل» (DB-W2، درس 2026-11-15).
    if exists (select 1 from public.account_lines x where x.org_id = public.auth_org() and x.id = p_id and x.status = 'void') then
      raise exception 'id_conflict' using hint = 'سُجّل هذا السطر من قبل ثمّ أُلغي. سجّل سطراً جديداً إن لزم.';
    end if;
    return v_cached;
  end if;
  v_org := public.auth_org();
  if p_id is null then
    raise exception 'id_required' using hint = 'تعذّر الإرسال دون معرّف السطر. حدّث الشاشة وأعد المحاولة.';
  end if;
  if exists (select 1 from public.account_lines x where x.id = p_id) then
    raise exception 'id_reused' using hint = 'معرّف هذا السطر مستعمل لسطر آخر. حدّث الشاشة وأعد السطر من جديد.';
  end if;
  b := private.section_book(p_section);
  perform private.book_for_post(b.id);
  select d.label into v_label from private.account_section_defs() d where d.code = p_section;
  -- قفل الجهة قبل قراءتها (DB-W1).
  perform private.lock_parties(array[p_party]);
  p := private.party_for_post(p_party);
  if p.archived_at is not null then
    raise exception 'party_archived' using hint = format('الجهة «%s» مؤرشفة، فلا يُسجَّل لها سطر جديد. أعِدها من الأرشيف أوّلاً.', p.name);
  end if;
  if p_direction is null or p_direction not in (-1, 1) then
    raise exception 'direction_required' using hint = 'اختر «لنا» أو «له».';
  end if;
  if p_direction = -1 and p_section not in ('feed', 'medicine') then
    raise exception 'direction_not_allowed' using hint = format('سطور «%s» «لنا» وحده: بيعٌ على الجهة، والدفعة «له» من «قبض».', v_label);
  end if;
  if length(v_note) > 500 then
    raise exception 'note_too_long' using hint = 'الملاحظة 500 حرف على الأكثر.';
  end if;

  -- عملة الحساب تحت قفل الجهة (أُخذ أعلاه): الحساب غير المسجَّل يُسجَّل ديناراً مع أوّل سطر (ولو باقياً بلا قيد).
  insert into public.party_accounts (org_id, party_id, book_id, currency) values (v_org, p.id, b.id, 'IQD')
  on conflict (org_id, party_id, book_id) do nothing;
  v_currency := private.account_currency(p.id, b.id);
  -- العملة التي رأتها الشاشة شرط (مراجعة الدمج): حسابٌ غير مسجَّل يُفتح بالدولار من جهاز آخر بين القراءة والكتابة كان يجعل مبلغاً كُتب بالدينار
  -- دولاراً بلا كلمة؛ والآن يُرفض السطر كلّه، والإعادة بالمرجع نفسه بعد الرفض ترفض مثله.
  if p_currency is null or p_currency not in ('IQD', 'USD') then
    raise exception 'currency_required' using hint = 'تعذّر الإرسال دون عملة الحساب التي تعرضها الشاشة. حدّث الصفحة وأعد المحاولة.';
  end if;
  if v_currency <> p_currency then
    raise exception 'currency_changed' using hint = format('حساب «%s» في «%s» %s، والمبلغ مكتوب %s؛ لم يُسجَّل السطر. حدّث الورقة واكتبه بعملة الحساب.',
      p.name, v_label, case when v_currency = 'USD' then 'بالدولار' else 'بالدينار' end, case when p_currency = 'USD' then 'بالدولار' else 'بالدينار' end);
  end if;
  v_dp := case when v_currency = 'USD' then 2 else 0 end;
  if p_rate is not null then
    if v_currency <> 'USD' then
      raise exception 'rate_not_usd' using hint = 'سعر الصرف لحسابات الدولار وحدها.';
    end if;
    perform private.check_rate(p_rate);
  end if;

  -- الشكل بحسب القسم: الأدوية مبلغ وحده إلّا ما «يدخل المخزن»، والباقي عدد × سعر يحسب الخادم مبلغه.
  if p_section = 'medicine' and not v_store then
    if p_qty is not null or p_qty_unit is not null or p_price is not null or p_item is not null then
      raise exception 'medicine_amount_only' using hint = 'سطر الأدوية مبلغ وحده؛ المادّة والكمية والسعر لما «يدخل المخزن».';
    end if;
    v_amount := private.check_account_amount(p_amount, v_currency);
  else
    if p_amount is not null then
      raise exception 'amount_computed' using hint = 'المبلغ يحسبه الخادم من العدد والسعر؛ اترك المبلغ فارغاً.';
    end if;
    v_unit := case p_section when 'chicks' then 'chick' when 'hatching_eggs' then 'egg' when 'table_eggs' then 'egg' when 'medicine' then 'base'
      else case when p_qty_unit in ('kg', 'bag') then p_qty_unit end end;
    if p_qty is null then
      raise exception 'qty_required' using hint = 'اكتب العدد.';
    end if;
    if v_unit is null or p_qty_unit is distinct from v_unit then
      raise exception 'qty_unit_invalid' using hint = case p_section when 'chicks' then 'الأفراخ تُعدّ فرخاً.' when 'feed' then 'مواد العلف بالكيلو أو بالأكياس.'
        when 'medicine' then 'كمية الدواء بوحدة أساس المادّة.' else 'البيض يُعدّ بيضاً (الكارتون 360 بيضة).' end;
    end if;
    if not (abs(p_qty) < 'Infinity') or p_qty <= 0 or p_qty <> round(p_qty, 3) then
      raise exception 'bad_qty' using hint = 'اكتب العدد أكبر من صفر، بثلاث مراتب عشرية كحدّ أقصى.';
    end if;
    if v_unit in ('chick', 'egg', 'bag') and p_qty <> trunc(p_qty) then
      raise exception 'qty_not_whole' using hint = case v_unit when 'chick' then 'الأفراخ أعداد صحيحة.' when 'bag' then 'الأكياس أعداد صحيحة.'
        else 'البيض أعداد صحيحة.' end;
    end if;
    v_limit := case v_unit when 'bag' then 1000000 when 'kg' then 100000000 when 'base' then 100000000 else 10000000 end;
    if p_qty > v_limit then
      raise exception 'qty_over' using hint = format('العدد أكبر من الحدّ (%s) في السطر الواحد.', to_char(v_limit, 'FM999,999,990'));
    end if;
    v_price_unit := case when p_section = 'table_eggs' then 'carton' else v_unit end;
    v_divisor := case when p_section = 'table_eggs' then 360 else 1 end;
    if p_price is not null and (not (abs(p_price) < 'Infinity') or p_price <= 0
        or p_price <> round(p_price, case when v_currency = 'USD' then 4 else 2 end)) then
      raise exception 'bad_price' using hint = case when v_currency = 'USD' then 'السعر بالدولار أكبر من صفر، بأربع مراتب عشرية كحدّ أقصى.'
        else 'السعر بالدينار أكبر من صفر، بمرتبتين عشريتين كحدّ أقصى.' end;
    end if;
    if p_price is null and (p_direction = -1 or v_store) then
      raise exception 'price_required' using hint = case when v_store then 'اكتب السعر: ما يدخل المخزن يدخل بكلفته.'
        else 'سطر «له» يحتاج السعر.' end;
    end if;
    if p_price is not null then
      v_amount := private._mul_div_round(p_qty, p_price, v_divisor, v_dp);
      if v_amount = 0 then
        raise exception 'total_zero' using hint = 'المبلغ يُقرَّب إلى صفر. راجع العدد والسعر.';
      end if;
      if v_amount > (case when v_currency = 'USD' then 100000000 else 100000000000 end) then
        raise exception 'amount_over' using hint = case when v_currency = 'USD' then 'المبلغ أكبر من الحدّ (100,000,000 دولار). راجع العدد والسعر.'
          else 'المبلغ أكبر من الحدّ (100,000,000,000 دينار). راجع العدد والسعر.' end;
      end if;
    end if;
  end if;

  -- المادّة: لمواد العلف، وللأدوية حين «يدخل المخزن».
  if p_section = 'feed' or (p_section = 'medicine' and v_store) then
    if p_item is null then
      raise exception 'item_required' using hint = 'اختر المادّة.';
    end if;
    select * into i from public.items x where x.org_id = v_org and x.id = p_item;
    if i.id is null then
      raise exception 'item_not_found' using hint = 'هذه المادّة غير موجودة في منشأتك. حدّث الشاشة واختر من جديد.';
    end if;
    if i.archived_at is not null then
      raise exception 'item_archived' using hint = format('المادّة «%s» مؤرشفة. أعِدها من الأرشيف أوّلاً أو اختر غيرها.', i.name);
    end if;
    if (p_section = 'feed' and i.kind not in ('raw', 'additive', 'feed')) or (p_section = 'medicine' and i.kind not in ('medicine', 'vaccine')) then
      raise exception 'wrong_item_kind' using hint = case when p_section = 'feed' then format('«%s» ليست من مواد العلف (مادّة أوّلية أو إضافة أو علف).', i.name)
        else format('«%s» ليست دواءً ولا لقاحاً.', i.name) end;
    end if;
  elsif p_item is not null then
    raise exception 'item_not_allowed' using hint = format('سطور «%s» بلا مادّة.', v_label);
  end if;

  -- «يدخل المخزن»: لـ«له» في مواد العلف والأدوية، بمعرّفي الاستلام من الجهاز، وبمخزن من دفتر القسم، وسعر الوحدة بالدينار.
  if v_store then
    if p_direction <> -1 or p_section not in ('feed', 'medicine') then
      raise exception 'store_not_allowed' using hint = '«يدخل المخزن» لسطر «له» في مواد العلف والأدوية وحدهما.';
    end if;
    if p_receipt_id is null or p_receipt_line_id is null then
      raise exception 'id_required' using hint = 'تعذّر الإرسال دون معرّف الاستلام. حدّث الشاشة وأعد المحاولة.';
    end if;
    if exists (select 1 from public.receipts x where x.id = p_receipt_id) or exists (select 1 from public.receipt_lines x where x.id = p_receipt_line_id) then
      raise exception 'id_reused' using hint = 'معرّف الاستلام مستعمل لاستلام آخر. حدّث الشاشة وأعد السطر من جديد.';
    end if;
    if p_section = 'feed' and i.base_unit <> 'kg' then
      raise exception 'store_unit_kg' using hint = format('«%s» تُستلم بوحدة غير الكيلو؛ سجّل شراءها من ملفّ المادّة.', i.name);
    end if;
    if i.tracks_expiry then
      raise exception 'store_expiry_tracked' using hint = format('«%s» تتابع تاريخ الانتهاء؛ سجّل شراءها من ملفّ المادّة لتكتب تاريخ الانتهاء.', i.name);
    end if;
    if i.base_unit = 'pc' and p_qty <> trunc(p_qty) then
      raise exception 'pieces_not_whole' using hint = format('«%s» تُعدّ بالقطعة؛ اكتب عدداً صحيحاً من القطع.', i.name);
    end if;
    v_kinds := private.receiving_kinds(i.kind);
    if p_warehouse is not null then
      select * into w from public.warehouses x where x.org_id = v_org and x.id = p_warehouse;
      if w.id is null then
        raise exception 'warehouse_not_found' using hint = 'هذا المخزن غير موجود في منشأتك. حدّث الشاشة واختر من جديد.';
      end if;
      if w.archived_at is not null then
        raise exception 'warehouse_archived' using hint = format('المخزن «%s» مؤرشف، فلا يُسجَّل فيه شراء جديد. اختر مخزناً آخر.', w.name);
      end if;
      if private.receipt_book(w.id) is distinct from b.id then
        raise exception 'store_other_section' using hint = format('المخزن «%s» ليس من مخازن «%s»؛ اختر مخزناً منها.', w.name, v_label);
      end if;
    else
      select count(*), string_agg(x.name, '، ' order by x.name) into v_count, v_names from public.warehouses x
      where x.org_id = v_org and x.archived_at is null and x.division_id = b.division_id and x.kind = any (v_kinds) and public.in_scope_wh(x.id);
      if v_count = 0 then
        raise exception 'no_receiving_store' using hint = format('لا مخزن في «%s» يستلم «%s» في نطاقك. أضف مخزناً أو سجّل السطر بلا «يدخل المخزن».', v_label, i.name);
      end if;
      if v_count > 1 then
        raise exception 'store_required' using hint = format('«%s» تُستلم في أكثر من مخزن: %s. اختر المخزن.', i.name, v_names);
      end if;
      select * into w from public.warehouses x
      where x.org_id = v_org and x.archived_at is null and x.division_id = b.division_id and x.kind = any (v_kinds) and public.in_scope_wh(x.id);
    end if;
    v_stock_qty := p_qty * case when v_unit = 'bag' then private.bag_kg() else 1 end;
    if v_currency = 'USD' then
      if p_rate is null then
        raise exception 'rate_required' using hint = 'ما يدخل المخزن يدخل بكلفته بالدينار: اكتب سعر الصرف.';
      end if;
      v_stock_price := private._mul_div_round(p_price, p_rate, case when v_unit = 'bag' then private.bag_kg() else 1 end, 2);
      if v_stock_price = 0 then
        raise exception 'total_zero' using hint = 'سعر الوحدة بالدينار يُقرَّب إلى صفر. راجع السعر وسعر الصرف.';
      end if;
    elsif v_unit = 'bag' then
      v_stock_price := private._mul_div_round(1, p_price, private.bag_kg(), 2);
      if v_stock_price * private.bag_kg() <> p_price then
        raise exception 'bag_price_split' using hint = format('سعر الكيس %s لا يُقسم على 50 كيلو بمرتبتين عشريتين؛ اكتب سعراً يُقسم أو سجّل بالكيلو.',
          private.acct_num(p_price));
      end if;
    else
      v_stock_price := p_price;
    end if;
  end if;

  -- القاعات لقسمي البيض: [{"flock": معرّف الوجبة, "eggs": بيضها}]، كلّ وجبة مرّة، والمجموع = العدد.
  if p_section in ('hatching_eggs', 'table_eggs') then
    if jsonb_typeof(v_halls) is distinct from 'array' then
      raise exception 'halls_invalid' using hint = 'القاعات قائمة: لكلّ قاعة وجبتها وبيضها.';
    end if;
    for v_el in select x.value from jsonb_array_elements(v_halls) as x loop
      if jsonb_typeof(v_el) is distinct from 'object' or jsonb_typeof(v_el -> 'flock') is distinct from 'string'
          or (v_el ->> 'flock') !~ '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$' then
        raise exception 'halls_invalid' using hint = 'القاعات قائمة: لكلّ قاعة وجبتها وبيضها.';
      end if;
      if jsonb_typeof(v_el -> 'eggs') is distinct from 'number' or (v_el ->> 'eggs')::numeric <> trunc((v_el ->> 'eggs')::numeric)
          or (v_el ->> 'eggs')::numeric < 1 or (v_el ->> 'eggs')::numeric > 10000000 then
        raise exception 'hall_eggs_invalid' using hint = 'بيض كلّ قاعة عدد صحيح من 1 إلى 10,000,000.';
      end if;
      if (v_el ->> 'flock')::uuid = any (v_ids) then
        raise exception 'hall_twice' using hint = 'كلّ قاعة مرّة واحدة في السطر.';
      end if;
      v_ids := v_ids || (v_el ->> 'flock')::uuid;
      v_eggs := v_eggs || (v_el ->> 'eggs')::int;
      v_sum := v_sum + (v_el ->> 'eggs')::int;
    end loop;
    if cardinality(v_ids) = 0 then
      if exists (select 1 from public.flocks x where x.org_id = v_org and x.kind = 'layer' and x.status = 'active' and x.placed_on is not null
          and x.placed_on <= p_on_date and public.in_scope_site(x.site_id)) then
        raise exception 'halls_required' using hint = 'اختر القاعة التي خرج منها البيض، وكراتين كلّ قاعة.';
      end if;
    elsif v_sum <> p_qty then
      raise exception 'halls_sum' using hint = format('مجموع بيض القاعات (%s) لا يساوي عدد السطر (%s).',
        to_char(v_sum, 'FM999,999,999,990'), to_char(p_qty, 'FM999,999,999,990'));
    end if;
  elsif v_halls <> '[]'::jsonb then
    raise exception 'halls_not_allowed' using hint = 'القاعات لسطور البيض وحدها.';
  end if;

  -- التاريخ (المستقبل وأقدم من 7 أيام والفترة المقفلة) — للباقي أيضاً.
  perform private.check_post_date(p_on_date, b.division_id);

  -- الوجبات بترتيب المعرّف ثمّ صفوف تسويق اليوم.
  if cardinality(v_ids) > 0 then
    v_count := 0;
    for f in select * from public.flocks x where x.org_id = v_org and x.id = any (v_ids) order by x.id for update loop
      v_count := v_count + 1;
      if f.kind <> 'layer' then
        raise exception 'eggs_on_broiler' using hint = 'هذه وجبة لحم، والبيض من وجبات البيّاض وحدها.';
      end if;
      if not public.in_scope_site(f.site_id) then
        raise exception 'out_of_scope' using hint = 'قاعة هذه الوجبة خارج نطاقك. اطلب من مالك المنشأة إضافة حقلها إلى نطاقك.';
      end if;
      perform private.flock_day_check(f, p_on_date);
    end loop;
    if v_count <> cardinality(v_ids) then
      raise exception 'flock_not_found' using hint = 'إحدى الوجبات غير موجودة في منشأتك. حدّث الشاشة واختر القاعات من جديد.';
    end if;
    perform x.id from public.flock_day_eggs_out x where x.org_id = v_org and x.flock_id = any (v_ids) and x.on_date = p_on_date
    order by x.flock_id for update;
    for n in 1 .. cardinality(v_ids) loop
      k := null;
      select * into k from public.flock_day_eggs_out x where x.org_id = v_org and x.flock_id = v_ids[n] and x.on_date = p_on_date;
      if coalesce(k.eggs, 0) + v_eggs[n] > 10000000 then
        select h.name into v_hall from public.flocks y join public.halls h on h.org_id = y.org_id and h.id = y.hall_id
        where y.org_id = v_org and y.id = v_ids[n];
        raise exception 'eggs_out_over' using hint = format('المسجَّل من تسويق يوم %s في «%s» (%s)، وإضافة (%s) تتجاوز الحدّ (عشرة ملايين بيضة لليوم).',
          to_char(p_on_date, 'DD/MM/YYYY'), v_hall, to_char(coalesce(k.eggs, 0), 'FM99,999,990'), to_char(v_eggs[n], 'FM99,999,990'));
      end if;
    end loop;
  end if;

  -- «يدخل المخزن»: شراء حقيقيّ بالدين بمرجع مشتقّ؛ والدولار بلا قيد مورّد بالدينار (العلم poultry.fx_receipt يقرؤه post_receipt_core).
  if v_store then
    if v_currency = 'USD' then
      perform set_config('poultry.fx_receipt', p_receipt_id::text, true);
    end if;
    perform public.record_purchase(md5('account_line:' || p_client_ref::text)::uuid, p_receipt_id, p_receipt_line_id, i.id, p.id, p_on_date,
      v_stock_qty, v_stock_price, null, 'credit', null, w.id, null, null);
    perform set_config('poultry.fx_receipt', '', true);
    if v_currency = 'IQD' then
      select x.* into e from public.party_entries x
      where x.org_id = v_org and x.doc_kind = 'receipt' and x.doc_id = p_receipt_id and x.kind = 'purchase' and x.reverses_entry_id is null;
      if e.id is null or e.amount <> -v_amount then
        raise exception 'store_total_mismatch' using hint = 'تعذّر تسجيل الشراء في المخزن بمبلغ السطر نفسه. راجع الدعم.';
      end if;
      v_entry := e.id;
    end if;
  end if;

  -- القيد: الدينار «لنا» invoice و«له» bill، والدولار line؛ والباقي بلا قيد.
  if v_amount is not null and not (v_store and v_currency = 'IQD') then
    if v_currency = 'IQD' then
      e := private.write_entry(gen_random_uuid(), p.id, b.id, case when p_direction = 1 then 'invoice' else 'bill' end, p_direction * v_amount,
        'account_line', p_id, null, p_on_date, null);
      perform private.allocate_entry(e.id, null);
      v_entry := e.id;
    else
      insert into public.fx_entries (org_id, party_id, book_id, kind, amount, rate, doc_kind, doc_id, on_date)
      values (v_org, p.id, b.id, 'line', p_direction * v_amount, p_rate, 'account_line', p_id, p_on_date)
      returning id into v_entry;
    end if;
    perform private.mark_division_posted(b.division_id);
  end if;

  -- المعرّف نفسه بمرجعين معاً: الثاني ينتظر الفهرس ثمّ id_reused بجملته (DB-W5)، لا جملة المفتاح الأساسيّ.
  begin
    insert into public.account_lines (id, org_id, party_id, book_id, section, currency, direction, qty, qty_unit, price, price_unit, amount, rate, item_id,
      store, receipt_id, receipt_line_id, warehouse_id, stock_unit_price, on_date, note, entry_id, priced_on)
    values (p_id, v_org, p.id, b.id, p_section, v_currency, p_direction, case when v_unit is not null then p_qty end, v_unit, p_price, v_price_unit,
      v_amount, p_rate, i.id, v_store, case when v_store then p_receipt_id end, case when v_store then p_receipt_line_id end,
      case when v_store then w.id end, v_stock_price, p_on_date, v_note, v_entry, case when v_amount is not null then p_on_date end);
  exception when unique_violation then
    get stacked diagnostics v_conflict = constraint_name;
    if v_conflict = 'account_lines_pkey' then
      raise exception 'id_reused' using hint = 'معرّف هذا السطر مستعمل لسطر آخر. حدّث الشاشة وأعد السطر من جديد.';
    end if;
    raise;
  end;

  -- القاعات: صفّ لكلّ وجبة، وتسويق يومها يزيد (eggs وaccount_eggs) والنسخة + 1، أو يُنشأ.
  for n in 1 .. cardinality(v_ids) loop
    select * into f from public.flocks x where x.org_id = v_org and x.id = v_ids[n];
    insert into public.account_line_halls (org_id, line_id, flock_id, hall_id, site_id, division_id, on_date, eggs)
    values (v_org, p_id, f.id, f.hall_id, f.site_id, f.division_id, p_on_date, v_eggs[n]);
    update public.flock_day_eggs_out x set eggs = coalesce(x.eggs, 0) + v_eggs[n], account_eggs = x.account_eggs + v_eggs[n],
      version = x.version + 1, updated_at = now(), updated_by = auth.uid()
    where x.org_id = v_org and x.flock_id = f.id and x.on_date = p_on_date;
    if not found then
      insert into public.flock_day_eggs_out (org_id, flock_id, hall_id, site_id, division_id, on_date, eggs, account_eggs, version)
      values (v_org, f.id, f.hall_id, f.site_id, f.division_id, p_on_date, v_eggs[n], v_eggs[n], 1);
    end if;
  end loop;

  v_rows := private.sheet_rows(p.id, b.id, v_currency, null, case when v_entry is null then 'l:' || p_id::text else 'e:' || v_entry::text end);
  return private.ref_store(v_fn, p_client_ref, jsonb_build_object('status', 'saved', 'line', v_rows -> 0,
    'balance', private.acct_money(private.account_balance(p.id, b.id, v_currency), v_currency), 'currency', v_currency));
end
$$;

-- ٣) تسعير «الباقي»: المبلغ كما في الكتابة، وتاريخ القيد private.account_price_on (يوم السطر إن قبله check_post_date: لا أقدم من 7 أيام ولا مقفل،
--    وإلّا اليوم)؛ والقاعات كما هي.
create or replace function public.price_account_line(p_client_ref uuid, p_line uuid, p_expected_version int, p_price numeric, p_rate numeric) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_fn constant text := 'price_account_line';
  v_cached jsonb;
  v_org uuid;
  v_on date;
  v_amount numeric;
  v_entry uuid;
  v_name text;
  v_rows jsonb;
  l public.account_lines;
  b public.ledger_books;
  e public.party_entries;
begin
  set local lock_timeout = '5s';
  perform private.require('sale.record');
  v_cached := private.ref_claim(v_fn, p_client_ref, jsonb_build_object('line', p_line, 'version', p_expected_version, 'price', p_price, 'rate', p_rate));
  if v_cached is not null then
    if exists (select 1 from public.account_lines x where x.org_id = public.auth_org() and x.id = p_line and x.status = 'void') then
      raise exception 'id_conflict' using hint = 'سُعّر هذا السطر من قبل ثمّ أُلغي. حدّث الورقة لترى ما سُجّل.';
    end if;
    return v_cached;
  end if;
  v_org := public.auth_org();
  select * into l from public.account_lines x where x.org_id = v_org and x.id = p_line;
  if l.id is null then
    raise exception 'line_not_found' using hint = 'هذا السطر غير موجود في منشأتك. حدّث الشاشة.';
  end if;
  b := private.book_for_post(l.book_id);
  perform private.lock_parties(array[l.party_id]);
  -- يوم القيد من مرآة واحدة يقرؤها القارئ (price_on) فتقول الشاشة اليوم قبل الضغط (UIF-5).
  v_on := private.account_price_on(l.on_date);
  perform private.check_post_date(v_on, b.division_id);
  select * into l from public.account_lines x where x.org_id = v_org and x.id = p_line for update;
  if l.status = 'void' then
    raise exception 'line_void' using hint = 'هذا السطر أُلغي، فلا يُسعَّر.';
  end if;
  if l.amount is not null then
    raise exception 'not_pending' using hint = 'هذا السطر مسعَّر من قبل.';
  end if;
  if p_expected_version is distinct from l.version then
    raise exception 'line_changed' using hint = 'تغيّر هذا السطر بعد أن قرأته. حدّث الصفحة وأعد التسعير.';
  end if;
  select p.name into v_name from public.parties p where p.org_id = v_org and p.id = l.party_id and p.archived_at is not null;
  if v_name is not null then
    raise exception 'party_archived' using hint = format('الجهة «%s» مؤرشفة، فلا يُسجَّل عليها دين جديد. أعِدها من الأرشيف أوّلاً.', v_name);
  end if;
  if p_rate is not null then
    if l.currency <> 'USD' then
      raise exception 'rate_not_usd' using hint = 'سعر الصرف لحسابات الدولار وحدها.';
    end if;
    perform private.check_rate(p_rate);
  end if;
  if p_price is null then
    raise exception 'price_required' using hint = 'اكتب السعر.';
  end if;
  if not (abs(p_price) < 'Infinity') or p_price <= 0 or p_price <> round(p_price, case when l.currency = 'USD' then 4 else 2 end) then
    raise exception 'bad_price' using hint = case when l.currency = 'USD' then 'السعر بالدولار أكبر من صفر، بأربع مراتب عشرية كحدّ أقصى.'
      else 'السعر بالدينار أكبر من صفر، بمرتبتين عشريتين كحدّ أقصى.' end;
  end if;
  v_amount := private._mul_div_round(l.qty, p_price, case when l.section = 'table_eggs' then 360 else 1 end, case when l.currency = 'USD' then 2 else 0 end);
  if v_amount = 0 then
    raise exception 'total_zero' using hint = 'المبلغ يُقرَّب إلى صفر. راجع العدد والسعر.';
  end if;
  if v_amount > (case when l.currency = 'USD' then 100000000 else 100000000000 end) then
    raise exception 'amount_over' using hint = case when l.currency = 'USD' then 'المبلغ أكبر من الحدّ (100,000,000 دولار). راجع السعر.'
      else 'المبلغ أكبر من الحدّ (100,000,000,000 دينار). راجع السعر.' end;
  end if;
  if l.currency = 'IQD' then
    e := private.write_entry(gen_random_uuid(), l.party_id, l.book_id, 'invoice', v_amount, 'account_line', l.id, null, v_on, null);
    perform private.allocate_entry(e.id, null);
    v_entry := e.id;
  else
    insert into public.fx_entries (org_id, party_id, book_id, kind, amount, rate, doc_kind, doc_id, on_date)
    values (v_org, l.party_id, l.book_id, 'line', v_amount, p_rate, 'account_line', l.id, v_on)
    returning id into v_entry;
  end if;
  perform private.mark_division_posted(b.division_id);
  update public.account_lines x set amount = v_amount, price = p_price, rate = p_rate, entry_id = v_entry, priced_on = v_on, version = x.version + 1
  where x.org_id = v_org and x.id = l.id;
  v_rows := private.sheet_rows(l.party_id, l.book_id, l.currency, null, 'e:' || v_entry::text);
  return private.ref_store(v_fn, p_client_ref, jsonb_build_object('status', 'saved', 'line', v_rows -> 0,
    'balance', private.acct_money(private.account_balance(l.party_id, l.book_id, l.currency), l.currency), 'currency', l.currency));
end
$$;

-- ٤) إلغاء سطر: قيده بعكسه (أو استلامه من void_receipt بالعلم)، والتسويق الذي ملأه ينقص؛ والسطر void بسببه.
create or replace function public.void_account_line(p_client_ref uuid, p_line uuid, p_reason text) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_fn constant text := 'void_account_line';
  v_cached jsonb;
  v_org uuid;
  v_reason text;
  v_lock date;
  v_ids uuid[];
  v_hall text;
  v_rows jsonb;
  l public.account_lines;
  b public.ledger_books;
  f public.flocks;
  o public.fx_entries;
begin
  set local lock_timeout = '5s';
  perform private.require('void');
  v_cached := private.ref_claim(v_fn, p_client_ref, jsonb_build_object('line', p_line, 'reason', p_reason));
  if v_cached is not null then
    return v_cached;
  end if;
  v_org := public.auth_org();
  v_reason := private.check_reason(p_reason);
  select * into l from public.account_lines x where x.org_id = v_org and x.id = p_line;
  if l.id is null then
    raise exception 'line_not_found' using hint = 'هذا السطر غير موجود في منشأتك. حدّث الشاشة.';
  end if;
  b := private.book_for_post(l.book_id);
  perform private.lock_parties(array[l.party_id]);
  perform private.check_void_date();
  select * into l from public.account_lines x where x.org_id = v_org and x.id = p_line for update;
  if l.status = 'void' then
    raise exception 'already_void' using hint = 'هذا السطر أُلغي من قبل.';
  end if;
  v_ids := array(select x.flock_id from public.account_line_halls x where x.org_id = v_org and x.line_id = l.id order by x.flock_id);
  if cardinality(v_ids) > 0 then
    for f in select * from public.flocks x where x.org_id = v_org and x.id = any (v_ids) order by x.id for update loop
      select h.name into v_hall from public.halls h where h.org_id = f.org_id and h.id = f.hall_id;
      if f.status = 'void' then
        raise exception 'flock_void' using hint = format('حُذفت قاعة «%s»، فلا يُنقص تسويقها.', v_hall);
      end if;
      if f.status = 'closed' then
        raise exception 'flock_closed' using hint = format('وجبة «%s» مغلقة، فلا يُنقص تسويقها. إن كان الإلغاء صحيحاً فأعِد فتح الوجبة أوّلاً.', v_hall);
      end if;
    end loop;
    select k.locked_through into v_lock from public.period_locks k where k.org_id = v_org;
    if v_lock is not null and l.on_date <= v_lock then
      raise exception 'period_locked' using hint = format('الحسابات مقفلة حتى %s، وتسويق يوم %s ضمنها، فلا يُلغى هذا السطر. اطلب من مالك المنشأة فتح الفترة.',
        to_char(v_lock, 'DD/MM/YYYY'), to_char(l.on_date, 'DD/MM/YYYY'));
    end if;
    perform x.id from public.flock_day_eggs_out x where x.org_id = v_org and x.flock_id = any (v_ids) and x.on_date = l.on_date
    order by x.flock_id for update;
  end if;

  if l.amount is not null and l.store then
    perform set_config('poultry.account_void', l.id::text, true);
    perform public.void_receipt(l.receipt_id, v_reason, md5('account_line_void:' || p_client_ref::text)::uuid);
    perform set_config('poultry.account_void', '', true);
  elsif l.amount is not null and l.currency = 'IQD' then
    perform private.void_entry(l.entry_id, v_reason);
  end if;
  if l.amount is not null and l.currency = 'USD' then
    select * into o from public.fx_entries x where x.org_id = v_org and x.id = l.entry_id;
    if exists (select 1 from public.fx_entries r where r.org_id = o.org_id and r.party_id = o.party_id and r.book_id = o.book_id and r.reverses_entry_id = o.id) then
      raise exception 'already_reversed' using hint = 'هذا القيد أُلغي من قبل.';
    end if;
    insert into public.fx_entries (org_id, party_id, book_id, kind, amount, rate, doc_kind, doc_id, doc_no, on_date, reverses_entry_id, reason)
    values (o.org_id, o.party_id, o.book_id, o.kind, -o.amount, o.rate, o.doc_kind, o.doc_id, o.doc_no, public.app_today(), o.id, v_reason);
  end if;

  -- الخانة التي لا يبقى فيها شيء تُفرغ (DB-W4): صفرٌ يُعدّ سجلّاً يمنع تعديل التسكين وحذف الوجبة، والتسويق اليدويّ معه يبقى.
  update public.flock_day_eggs_out k set eggs = case when k.eggs - x.eggs = 0 and k.account_eggs - x.eggs = 0 then null else k.eggs - x.eggs end,
    account_eggs = k.account_eggs - x.eggs, version = k.version + 1, updated_at = now(), updated_by = auth.uid()
  from public.account_line_halls x
  where x.org_id = v_org and x.line_id = l.id and k.org_id = x.org_id and k.flock_id = x.flock_id and k.on_date = x.on_date;
  update public.account_lines x set status = 'void', void_reason = v_reason, voided_at = now(), voided_by = auth.uid(), version = x.version + 1
  where x.org_id = v_org and x.id = l.id;

  v_rows := private.sheet_rows(l.party_id, l.book_id, l.currency, null,
    case when l.entry_id is null then 'l:' || l.id::text else 'e:' || l.entry_id::text end);
  return private.ref_store(v_fn, p_client_ref, jsonb_build_object('status', 'void', 'line', v_rows -> 0,
    'balance', private.acct_money(private.account_balance(l.party_id, l.book_id, l.currency), l.currency)));
end
$$;

-- ٥) النقل بين حسابين بالعملة نفسها: «له» في المصدر و«لنا» في المستلم برقم OF واحد.
create or replace function public.record_account_transfer(p_client_ref uuid, p_id uuid, p_from_party uuid, p_from_section text, p_to_party uuid,
  p_to_section text, p_amount numeric, p_on_date date, p_note text, p_currency text) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_fn constant text := 'record_account_transfer';
  v_cached jsonb;
  v_org uuid;
  v_note text := nullif(btrim(coalesce(p_note, '')), '');
  v_fc text;
  v_tc text;
  v_amount numeric;
  v_no text;
  v_div uuid;
  v_from uuid;
  v_to uuid;
  v_conflict text;
  fb public.ledger_books;
  tb public.ledger_books;
  fp public.parties;
  tp public.parties;
  e public.party_entries;
  t public.account_transfers;
begin
  set local lock_timeout = '5s';
  perform private.require('party.offset');
  v_cached := private.ref_claim(v_fn, p_client_ref, jsonb_build_object('id', p_id, 'from_party', p_from_party, 'from_section', p_from_section,
    'to_party', p_to_party, 'to_section', p_to_section, 'amount', p_amount, 'on', p_on_date, 'note', p_note, 'currency', p_currency));
  if v_cached is not null then
    if exists (select 1 from public.account_transfers x where x.org_id = public.auth_org() and x.id = p_id and x.status = 'void') then
      raise exception 'id_conflict' using hint = 'سُجّل هذا النقل من قبل ثمّ أُلغي. سجّل نقلاً جديداً إن لزم.';
    end if;
    return v_cached;
  end if;
  v_org := public.auth_org();
  if p_id is null then
    raise exception 'id_required' using hint = 'تعذّر الإرسال دون معرّف النقل. حدّث الشاشة وأعد المحاولة.';
  end if;
  if exists (select 1 from public.account_transfers x where x.id = p_id) then
    raise exception 'id_reused' using hint = 'معرّف هذا النقل مستعمل لنقل آخر. حدّث الشاشة وأعد النقل من جديد.';
  end if;
  fb := private.section_book(p_from_section);
  perform private.book_for_post(fb.id);
  tb := private.section_book(p_to_section);
  perform private.book_for_post(tb.id);
  -- الجهتان مقفولتان قبل قراءتهما (DB-W1)، بترتيب المعرّف داخل lock_parties.
  perform private.lock_parties(array[p_from_party, p_to_party]);
  fp := private.party_for_post(p_from_party);
  tp := private.party_for_post(p_to_party);
  if fp.archived_at is not null or tp.archived_at is not null then
    raise exception 'party_archived' using hint = format('الجهة «%s» مؤرشفة، فلا يُنقل إليها ولا منها. أعِدها من الأرشيف أوّلاً.',
      case when fp.archived_at is not null then fp.name else tp.name end);
  end if;
  if fp.id = tp.id and fb.id = tb.id then
    raise exception 'same_account' using hint = 'اختر حساباً آخر: النقل بين حسابين مختلفين.';
  end if;
  if length(v_note) > 500 then
    raise exception 'note_too_long' using hint = 'الملاحظة 500 حرف على الأكثر.';
  end if;
  v_fc := coalesce(private.account_currency(fp.id, fb.id), 'IQD');
  v_tc := coalesce(private.account_currency(tp.id, tb.id), 'IQD');
  if v_fc <> v_tc then
    raise exception 'currency_mismatch' using hint = format('حساب «%s» %s وحساب «%s» %s؛ النقل بين حسابين بالعملة نفسها.',
      fp.name, case when v_fc = 'USD' then 'بالدولار' else 'بالدينار' end, tp.name, case when v_tc = 'USD' then 'بالدولار' else 'بالدينار' end);
  end if;
  if p_currency is null or p_currency not in ('IQD', 'USD') then
    raise exception 'currency_required' using hint = 'تعذّر الإرسال دون عملة الحسابين التي تعرضها الشاشة. حدّث الصفحة وأعد المحاولة.';
  end if;
  if v_fc <> p_currency then
    raise exception 'currency_changed' using hint = format('الحسابان %s، والمبلغ مكتوب %s؛ لم يُسجَّل النقل. حدّث الورقة وأعد النقل بعملة الحسابين.',
      case when v_fc = 'USD' then 'بالدولار' else 'بالدينار' end, case when p_currency = 'USD' then 'بالدولار' else 'بالدينار' end);
  end if;
  v_amount := private.check_account_amount(p_amount, v_fc);
  for v_div in select distinct x from unnest(array[fb.division_id, tb.division_id]) as x order by 1 loop
    perform private.check_post_date(p_on_date, v_div);
  end loop;
  v_no := private.next_doc_no('OF', p_on_date);
  if v_fc = 'IQD' then
    e := private.write_entry(gen_random_uuid(), fp.id, fb.id, 'offset', -v_amount, 'account_transfer', p_id, v_no, p_on_date, null);
    perform private.allocate_entry(e.id, null);
    v_from := e.id;
    e := private.write_entry(gen_random_uuid(), tp.id, tb.id, 'offset', v_amount, 'account_transfer', p_id, v_no, p_on_date, null);
    perform private.allocate_entry(e.id, null);
    v_to := e.id;
  else
    insert into public.fx_entries (org_id, party_id, book_id, kind, amount, doc_kind, doc_id, doc_no, on_date)
    values (v_org, fp.id, fb.id, 'offset', -v_amount, 'account_transfer', p_id, v_no, p_on_date) returning id into v_from;
    insert into public.fx_entries (org_id, party_id, book_id, kind, amount, doc_kind, doc_id, doc_no, on_date)
    values (v_org, tp.id, tb.id, 'offset', v_amount, 'account_transfer', p_id, v_no, p_on_date) returning id into v_to;
  end if;
  perform private.mark_division_posted(fb.division_id);
  perform private.mark_division_posted(tb.division_id);
  begin
    insert into public.account_transfers (id, org_id, currency, amount, on_date, doc_no, from_party_id, from_book_id, to_party_id, to_book_id,
      from_entry_id, to_entry_id, note)
    values (p_id, v_org, v_fc, v_amount, p_on_date, v_no, fp.id, fb.id, tp.id, tb.id, v_from, v_to, v_note)
    returning * into t;
  exception when unique_violation then
    get stacked diagnostics v_conflict = constraint_name;
    if v_conflict = 'account_transfers_pkey' then
      raise exception 'id_reused' using hint = 'معرّف هذا النقل مستعمل لنقل آخر. حدّث الشاشة وأعد النقل من جديد.';
    end if;
    raise;
  end;
  return private.ref_store(v_fn, p_client_ref, jsonb_build_object('status', 'saved', 'transfer', private.account_transfer_json(t)));
end
$$;

-- ٦) إلغاء النقل: القيدان بعكسيهما بتاريخ اليوم، والنقل void بسببه.
create or replace function public.void_account_transfer(p_client_ref uuid, p_id uuid, p_reason text) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_fn constant text := 'void_account_transfer';
  v_cached jsonb;
  v_org uuid;
  v_reason text;
  t public.account_transfers;
  o public.fx_entries;
begin
  set local lock_timeout = '5s';
  perform private.require('void');
  v_cached := private.ref_claim(v_fn, p_client_ref, jsonb_build_object('id', p_id, 'reason', p_reason));
  if v_cached is not null then
    return v_cached;
  end if;
  v_org := public.auth_org();
  v_reason := private.check_reason(p_reason);
  select * into t from public.account_transfers x where x.org_id = v_org and x.id = p_id;
  if t.id is null then
    raise exception 'transfer_not_found' using hint = 'هذا النقل غير موجود في منشأتك. حدّث الشاشة.';
  end if;
  perform private.book_for_post(t.from_book_id);
  perform private.book_for_post(t.to_book_id);
  perform private.lock_parties(array[t.from_party_id, t.to_party_id]);
  perform private.check_void_date();
  select * into t from public.account_transfers x where x.org_id = v_org and x.id = p_id for update;
  if t.status = 'void' then
    raise exception 'already_void' using hint = 'هذا النقل أُلغي من قبل.';
  end if;
  if t.currency = 'IQD' then
    perform private.void_entry(t.from_entry_id, v_reason);
    perform private.void_entry(t.to_entry_id, v_reason);
  else
    for o in select * from public.fx_entries x where x.org_id = v_org and x.id in (t.from_entry_id, t.to_entry_id) order by x.id loop
      if exists (select 1 from public.fx_entries r where r.org_id = o.org_id and r.party_id = o.party_id and r.book_id = o.book_id and r.reverses_entry_id = o.id) then
        raise exception 'already_reversed' using hint = 'هذا القيد أُلغي من قبل.';
      end if;
      insert into public.fx_entries (org_id, party_id, book_id, kind, amount, rate, doc_kind, doc_id, doc_no, on_date, reverses_entry_id, reason)
      values (o.org_id, o.party_id, o.book_id, o.kind, -o.amount, o.rate, o.doc_kind, o.doc_id, o.doc_no, public.app_today(), o.id, v_reason);
    end loop;
  end if;
  update public.account_transfers x set status = 'void', void_reason = v_reason, voided_at = now(), voided_by = auth.uid()
  where x.org_id = v_org and x.id = t.id
  returning * into t;
  return private.ref_store(v_fn, p_client_ref, jsonb_build_object('status', 'void', 'transfer', private.account_transfer_json(t)));
end
$$;

-- ٧) قبض أو صرف بالدولار من «صندوق الدولار»: -1 قبض من الجهة («له»، payment، UR)، و1 دفع لها («لنا»، payout، UP).
create or replace function public.record_fx_payment(p_client_ref uuid, p_id uuid, p_party uuid, p_section text, p_direction int, p_amount numeric,
  p_on_date date, p_rate numeric) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_fn constant text := 'record_fx_payment';
  v_cached jsonb;
  v_org uuid;
  v_amount numeric;
  v_no text;
  v_conflict text;
  b public.ledger_books;
  p public.parties;
  x public.fx_boxes;
  e public.fx_entries;
begin
  set local lock_timeout = '5s';
  perform private.require('payment.post');
  v_cached := private.ref_claim(v_fn, p_client_ref, jsonb_build_object('id', p_id, 'party', p_party, 'section', p_section, 'direction', p_direction,
    'amount', p_amount, 'on', p_on_date, 'rate', p_rate));
  if v_cached is not null then
    if exists (select 1 from public.fx_entries o join public.fx_entries r on r.org_id = o.org_id and r.party_id = o.party_id and r.book_id = o.book_id
        and r.reverses_entry_id = o.id
      where o.org_id = public.auth_org() and o.id = p_id) then
      raise exception 'id_conflict' using hint = case when p_direction = -1 then 'سُجّل هذا القبض من قبل ثمّ أُلغي. سجّل قبضاً جديداً إن لزم.'
        else 'سُجّل هذا الصرف من قبل ثمّ أُلغي. سجّل صرفاً جديداً إن لزم.' end;
    end if;
    return v_cached;
  end if;
  v_org := public.auth_org();
  if p_id is null then
    raise exception 'id_required' using hint = 'تعذّر الإرسال دون معرّف العملية. حدّث الشاشة وأعد المحاولة.';
  end if;
  if exists (select 1 from public.fx_entries z where z.id = p_id) then
    raise exception 'id_reused' using hint = 'معرّف هذه العملية مستعمل لعملية أخرى. حدّث الشاشة وأعد العملية من جديد.';
  end if;
  b := private.section_book(p_section);
  perform private.book_for_post(b.id);
  p := private.party_for_post(p_party);
  if p_direction is null or p_direction not in (-1, 1) then
    raise exception 'direction_required' using hint = 'اختر «قبض» من الجهة أو «صرف» لها.';
  end if;
  v_amount := private.check_account_amount(p_amount, 'USD');
  if p_rate is not null then
    perform private.check_rate(p_rate);
  end if;
  perform private.lock_parties(array[p.id]);
  if coalesce(private.account_currency(p.id, b.id), 'IQD') <> 'USD' then
    raise exception 'account_not_usd' using hint = format('حساب «%s» في «%s» بالدينار؛ القبض والصرف بالدينار من سندات القبض والصرف.', p.name, b.name);
  end if;
  perform private.check_post_date(p_on_date, b.division_id);
  x := private.fx_box();
  select * into x from public.fx_boxes z where z.org_id = v_org and z.id = x.id for update;
  v_no := private.next_doc_no(case when p_direction = -1 then 'UR' else 'UP' end, p_on_date);
  begin
    insert into public.fx_entries (id, org_id, party_id, book_id, kind, amount, rate, doc_no, on_date)
    values (p_id, v_org, p.id, b.id, case when p_direction = -1 then 'payment' else 'payout' end, p_direction * v_amount, p_rate, v_no, p_on_date)
    returning * into e;
  exception when unique_violation then
    get stacked diagnostics v_conflict = constraint_name;
    if v_conflict = 'fx_entries_pkey' then
      raise exception 'id_reused' using hint = 'معرّف هذه العملية مستعمل لعملية أخرى. حدّث الشاشة وأعد العملية من جديد.';
    end if;
    raise;
  end;
  insert into public.fx_box_moves (org_id, box_id, amount, kind, fx_entry_id, on_date)
  values (v_org, x.id, -p_direction * v_amount, case when p_direction = -1 then 'party_payment' else 'party_payout' end, e.id, p_on_date);
  perform private.mark_division_posted(b.division_id);
  return private.ref_store(v_fn, p_client_ref, jsonb_build_object('status', 'saved', 'entry', private.fx_entry_json(e), 'box', private.fx_box_json(x.id),
    'balance', private.acct_money(private.account_balance(p.id, b.id, 'USD'), 'USD')));
end
$$;

-- ٨) الرصيد السابق بالدولار: موجب «لنا» أو سالب «له»، بلا حدّ الأيّام السبعة، وواحد حيّ لكلّ حساب.
create or replace function public.record_fx_opening(p_client_ref uuid, p_id uuid, p_party uuid, p_section text, p_amount numeric, p_on_date date)
returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_fn constant text := 'record_fx_opening';
  v_cached jsonb;
  v_org uuid;
  v_conflict text;
  b public.ledger_books;
  p public.parties;
  e public.fx_entries;
begin
  set local lock_timeout = '5s';
  perform private.require('opening.post');
  v_cached := private.ref_claim(v_fn, p_client_ref, jsonb_build_object('id', p_id, 'party', p_party, 'section', p_section, 'amount', p_amount,
    'on', p_on_date));
  if v_cached is not null then
    if exists (select 1 from public.fx_entries o join public.fx_entries r on r.org_id = o.org_id and r.party_id = o.party_id and r.book_id = o.book_id
        and r.reverses_entry_id = o.id
      where o.org_id = public.auth_org() and o.id = p_id) then
      raise exception 'id_conflict' using hint = 'سُجّل هذا الرصيد السابق من قبل ثمّ أُلغي. سجّل الصحيح من «رصيد سابق» إن لزم.';
    end if;
    return v_cached;
  end if;
  v_org := public.auth_org();
  if p_id is null then
    raise exception 'id_required' using hint = 'تعذّر الإرسال دون معرّف العملية. حدّث الشاشة وأعد المحاولة.';
  end if;
  if exists (select 1 from public.fx_entries z where z.id = p_id) then
    raise exception 'id_reused' using hint = 'معرّف هذه العملية مستعمل لعملية أخرى. حدّث الشاشة وأعد العملية من جديد.';
  end if;
  b := private.section_book(p_section);
  perform private.book_for_post(b.id);
  -- قفل الجهة قبل قراءتها (DB-W1).
  perform private.lock_parties(array[p_party]);
  p := private.party_for_post(p_party);
  if p.archived_at is not null then
    raise exception 'party_archived' using hint = format('الجهة «%s» مؤرشفة، فلا يُسجَّل عليها دين جديد. أعِدها من الأرشيف أوّلاً.', p.name);
  end if;
  if p_amount is null or not (abs(p_amount) < 'Infinity') then
    raise exception 'amount_required' using hint = 'اكتب المبلغ رقماً.';
  end if;
  if p_amount = 0 then
    raise exception 'amount_zero' using hint = 'المبلغ لا يكون صفراً.';
  end if;
  if p_amount <> round(p_amount, 2) then
    raise exception 'amount_not_cents' using hint = 'مبالغ الدولار بالسنت: مرتبتان عشريتان كحدّ أقصى.';
  end if;
  if abs(p_amount) > 100000000 then
    raise exception 'amount_over' using hint = 'المبلغ أكبر من الحدّ (100,000,000 دولار). راجع الرقم.';
  end if;
  if coalesce(private.account_currency(p.id, b.id), 'IQD') <> 'USD' then
    raise exception 'account_not_usd' using hint = format('حساب «%s» في «%s» بالدينار؛ الرصيد السابق بالدينار من «رصيد سابق» في حسابه.', p.name, b.name);
  end if;
  if p_on_date is not null and not isfinite(p_on_date) then
    raise exception 'date_required' using hint = 'اكتب التاريخ.';
  end if;
  perform private.check_opening_date(p_on_date, b.division_id);
  if exists (
    select 1 from public.fx_entries o
    where o.org_id = v_org and o.party_id = p.id and o.book_id = b.id and o.kind = 'opening' and o.reverses_entry_id is null
      and not exists (select 1 from public.fx_entries r where r.org_id = o.org_id and r.reverses_entry_id = o.id)
  ) then
    raise exception 'opening_exists' using hint = format('للجهة رصيد سابق فعّال بالدولار في «%s». ألغِه أوّلاً إن كان خاطئاً، ثم سجّل الصحيح.', b.name);
  end if;
  begin
    insert into public.fx_entries (id, org_id, party_id, book_id, kind, amount, on_date)
    values (p_id, v_org, p.id, b.id, 'opening', p_amount, p_on_date)
    returning * into e;
  exception when unique_violation then
    get stacked diagnostics v_conflict = constraint_name;
    if v_conflict = 'fx_entries_pkey' then
      raise exception 'id_reused' using hint = 'معرّف هذه العملية مستعمل لعملية أخرى. حدّث الشاشة وأعد العملية من جديد.';
    end if;
    raise;
  end;
  perform private.mark_division_posted(b.division_id);
  return private.ref_store(v_fn, p_client_ref, jsonb_build_object('status', 'saved', 'entry', private.fx_entry_json(e),
    'balance', private.acct_money(private.account_balance(p.id, b.id, 'USD'), 'USD')));
end
$$;

-- ٩) إلغاء قبض أو صرف أو رصيد سابق بالدولار: القيد وحركة صندوقه بعكسيهما بتاريخ اليوم. السطر والنقل يُلغيان من دالّتيهما.
create or replace function public.void_fx_entry(p_client_ref uuid, p_entry uuid, p_reason text) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_fn constant text := 'void_fx_entry';
  v_cached jsonb;
  v_org uuid;
  v_reason text;
  v_box uuid;
  e public.fx_entries;
  r public.fx_entries;
  m public.fx_box_moves;
begin
  set local lock_timeout = '5s';
  perform private.require('void');
  v_cached := private.ref_claim(v_fn, p_client_ref, jsonb_build_object('entry', p_entry, 'reason', p_reason));
  if v_cached is not null then
    return v_cached;
  end if;
  v_org := public.auth_org();
  v_reason := private.check_reason(p_reason);
  select * into e from public.fx_entries x where x.org_id = v_org and x.id = p_entry;
  if e.id is null then
    raise exception 'entry_not_found' using hint = 'هذا القيد غير موجود في منشأتك. حدّث الشاشة.';
  end if;
  perform private.book_for_post(e.book_id);
  if e.reverses_entry_id is not null or e.kind not in ('payment', 'payout', 'opening') or e.doc_kind is not null then
    raise exception 'not_voidable_here' using hint = case when e.reverses_entry_id is not null then 'هذا قيد إلغاء، فلا يُلغى.'
      when e.kind = 'offset' then 'النقل يُلغى من سطر النقل نفسه.' else 'سطر الحساب يُلغى من سطره في الورقة.' end;
  end if;
  perform private.lock_parties(array[e.party_id]);
  perform private.check_void_date();
  if exists (select 1 from public.fx_entries z where z.org_id = e.org_id and z.party_id = e.party_id and z.book_id = e.book_id and z.reverses_entry_id = e.id) then
    raise exception 'already_reversed' using hint = 'هذا القيد أُلغي من قبل.';
  end if;
  select * into m from public.fx_box_moves x where x.org_id = v_org and x.fx_entry_id = e.id;
  if m.id is not null then
    perform 1 from public.fx_boxes x where x.org_id = v_org and x.id = m.box_id for update;
    v_box := m.box_id;
  end if;
  insert into public.fx_entries (org_id, party_id, book_id, kind, amount, rate, doc_kind, doc_id, doc_no, on_date, reverses_entry_id, reason)
  values (e.org_id, e.party_id, e.book_id, e.kind, -e.amount, e.rate, e.doc_kind, e.doc_id, e.doc_no, public.app_today(), e.id, v_reason)
  returning * into r;
  if m.id is not null then
    insert into public.fx_box_moves (org_id, box_id, amount, kind, fx_entry_id, on_date, reverses_move_id, note)
    values (v_org, m.box_id, -m.amount, m.kind, r.id, public.app_today(), m.id, v_reason);
  end if;
  return private.ref_store(v_fn, p_client_ref, jsonb_build_object('status', 'void', 'entry', private.fx_entry_json(e), 'reversal', private.fx_entry_json(r),
    'box', case when v_box is not null then private.fx_box_json(v_box) end,
    'balance', private.acct_money(private.account_balance(e.party_id, e.book_id, 'USD'), 'USD')));
end
$$;


-- ─── ز. القرّاء (accounts.view وcan_see_accounts، stable، أرقام المال نصوص) ─────────────────────────────────────────────────
-- ١) الأقسام الخمسة بترتيبها وصندوق الدولار (بلا إنشاء).
create or replace function public.account_sections() returns jsonb
language plpgsql stable security definer set search_path = public, pg_temp as $$
begin
  perform private.accounts_reader();
  return jsonb_build_object('today', public.app_today(),
    'sections', (select jsonb_agg(private.section_summary(d.code) order by d.ord) from private.account_section_defs() d),
    'fx_box', (select private.fx_box_json(x.id) from public.fx_boxes x where x.org_id = public.auth_org() and x.archived_at is null));
end
$$;

-- ٢) حسابات القسم: لكلّ جهة مسجَّلة (عدا «زبون نقديّ») عملتها ورصيدها وآخر سطر وعدد صفوف ورقتها وباقيها، وللدولار ما يساويه بالدينار لما له سعر
--    وعدد ما لا سعر له؛ البحث بالاسم المطبَّع وأرقام الهاتف كـparties_register، والترتيب natural_key للاسم ثمّ المعرّف؛ والمجاميع للمعروضة.
create or replace function public.section_accounts(p_section text, p_search text) returns jsonb
language plpgsql stable security definer set search_path = public, pg_temp as $$
declare
  v_org uuid := public.auth_org();
  v_today date := public.app_today();
  v_text text := nullif(btrim(coalesce(p_search, '')), '');
  v_name text;
  v_digits text;
  v_result jsonb;
  b public.ledger_books;
begin
  perform private.accounts_reader();
  b := private.section_book(p_section);
  if not public.in_scope_book(b.id) then
    raise exception 'out_of_scope' using hint = format('«%s» خارج نطاقك.', b.name);
  end if;
  if v_text is not null then
    v_name := nullif(private.searchable(v_text), '');
    if v_text ~ '^[0-9 +()-]+$' then
      v_digits := nullif(ltrim(regexp_replace(v_text, '[^0-9]', '', 'g'), '0'), '');
    end if;
  end if;

  with acc as (
    select a.party_id, a.currency, p.name, p.phone, p.archived_at, private.natural_key(p.name) as key
    from public.party_accounts a
    join public.parties p on p.org_id = a.org_id and p.id = a.party_id and p.system_kind is null
    where a.org_id = v_org and a.book_id = b.id
      and (v_text is null or (v_name is not null and position(v_name in p.name_norm) > 0)
        or (v_digits is not null and position(v_digits in coalesce(p.phone_key, '')) > 0))
  ), ent as (
    select e.party_id, e.amount, null::numeric as rate, e.on_date, count(*) over (partition by coalesce(e.reverses_entry_id, e.id)) > 1 as voided
    from public.party_entries e
    where e.org_id = v_org and e.book_id = b.id and e.party_id in (select c.party_id from acc c where c.currency = 'IQD')
    union all
    select e.party_id, e.amount, e.rate, e.on_date, count(*) over (partition by coalesce(e.reverses_entry_id, e.id)) > 1
    from public.fx_entries e
    where e.org_id = v_org and e.book_id = b.id and e.party_id in (select c.party_id from acc c where c.currency = 'USD')
  ), sums as (
    select x.party_id, coalesce(sum(x.amount) filter (where x.on_date <= v_today), 0) as balance, max(x.on_date) as last_on, count(*) as n,
      sum(case when x.rate is not null then private._mul_div_round(x.rate, x.amount, 1, 0) end) filter (where x.rate is not null and not x.voided and x.on_date <= v_today) as converted,
      count(*) filter (where x.rate is null and not x.voided and x.on_date <= v_today) as unrated
    from ent x group by x.party_id
  ), lns as (
    select l.party_id, max(l.on_date) as last_on, count(*) filter (where l.amount is null) as n,
      count(*) filter (where l.amount is null and l.status = 'live') as pending
    from public.account_lines l
    where l.org_id = v_org and l.book_id = b.id and l.party_id in (select c.party_id from acc c)
    group by l.party_id
  ), listed as (
    select c.*, coalesce(s.balance, 0) as balance, greatest(s.last_on, g.last_on) as last_on, coalesce(s.n, 0) + coalesce(g.n, 0) as lines,
      coalesce(g.pending, 0) as pending, coalesce(s.converted, 0) as converted, coalesce(s.unrated, 0) as unrated
    from acc c left join sums s on s.party_id = c.party_id left join lns g on g.party_id = c.party_id
  )
  select jsonb_build_object(
    'section', private.section_summary(p_section),
    -- يوم الخادم: تاريخ «رصيد سابق» الافتراضيّ في الشاشة منه لا من ساعة الجهاز (UIF-5).
    'today', v_today,
    'accounts', coalesce((select jsonb_agg(jsonb_build_object('party_id', r.party_id, 'name', r.name, 'phone', r.phone, 'archived', r.archived_at is not null,
        'currency', r.currency, 'balance', private.acct_money(r.balance, r.currency), 'last_on', r.last_on, 'lines', r.lines::int,
        'pending', r.pending::int, 'converted', case when r.currency = 'USD' then r.converted::text end,
        'unrated', case when r.currency = 'USD' then r.unrated::int else 0 end)
      order by r.key collate "C", r.party_id) from listed r), '[]'::jsonb),
    'totals', jsonb_build_object(
      'IQD', (select jsonb_build_object('owed_to_us', private.acct_money(coalesce(sum(r.balance) filter (where r.balance > 0), 0), 'IQD'),
          'owed_by_us', private.acct_money(coalesce(sum(-r.balance) filter (where r.balance < 0), 0), 'IQD'),
          'balance', private.acct_money(coalesce(sum(r.balance), 0), 'IQD'))
        from listed r where r.currency = 'IQD'),
      'USD', (select case when count(*) > 0 then jsonb_build_object('owed_to_us', private.acct_money(coalesce(sum(r.balance) filter (where r.balance > 0), 0), 'USD'),
          'owed_by_us', private.acct_money(coalesce(sum(-r.balance) filter (where r.balance < 0), 0), 'USD'),
          'balance', private.acct_money(coalesce(sum(r.balance), 0), 'USD')) end
        from listed r where r.currency = 'USD')))
  into v_result;
  return v_result;
end
$$;

-- ٣) ورقة الحساب: الجهة والقسم والعملة، والخلاصة حتى اليوم، والمرحَّل قبل p_from، والصفوف (private.sheet_rows).
create or replace function public.account_sheet(p_party uuid, p_section text, p_from date) returns jsonb
language plpgsql stable security definer set search_path = public, pg_temp as $$
declare
  v_org uuid := public.auth_org();
  v_currency text;
  v_cur text[];
  b public.ledger_books;
  p public.parties;
begin
  perform private.accounts_reader();
  b := private.section_book(p_section);
  if not public.in_scope_book(b.id) then
    raise exception 'out_of_scope' using hint = format('«%s» خارج نطاقك.', b.name);
  end if;
  select * into p from public.parties x where x.org_id = v_org and x.id = p_party;
  if p.id is null or p.system_kind is not null then
    raise exception 'party_not_found' using hint = 'هذه الجهة غير موجودة في منشأتك. حدّث الشاشة واختر من جديد.';
  end if;
  if p_from is not null and not isfinite(p_from) then
    raise exception 'period_invalid' using hint = 'اختر يوم البداية تاريخاً صحيحاً.';
  end if;
  v_currency := private.account_currency(p.id, b.id);
  select d.currencies into v_cur from private.account_section_defs() d where d.code = p_section;
  return jsonb_build_object(
    'party', jsonb_build_object('id', p.id, 'name', p.name, 'phone', p.phone, 'archived', p.archived_at is not null),
    'section', jsonb_build_object('code', p_section, 'book_id', b.id, 'book_name', b.name, 'currencies', to_jsonb(v_cur)),
    'currency', coalesce(v_currency, 'IQD'), 'registered', v_currency is not null, 'today', public.app_today(), 'from', p_from,
    'summary', private.sheet_summary(p.id, b.id, coalesce(v_currency, 'IQD')),
    'brought_forward', case when p_from is not null then private.acct_money(case when v_currency = 'USD'
        then coalesce((select sum(e.amount) from public.fx_entries e where e.org_id = v_org and e.party_id = p.id and e.book_id = b.id and e.on_date < p_from), 0)
        else coalesce((select sum(e.amount) from public.party_entries e where e.org_id = v_org and e.party_id = p.id and e.book_id = b.id and e.on_date < p_from), 0)
      end, coalesce(v_currency, 'IQD')) end,
    'rows', private.sheet_rows(p.id, b.id, coalesce(v_currency, 'IQD'), p_from, null));
end
$$;

-- ٤) ما تحتاجه نافذة «سطر جديد»: وجبات البيّاض القائمة في النطاق المسكَّنة يوم p_on أو قبله (لقسمي البيض، بترتيب الحقل ثمّ ترتيب القاعات 0041،
--    ورصيد بيض كلّ واحدة الآن)، والموادّ (العلف: أوّلية وإضافة وعلف؛ الأدوية: دواء ولقاح)، ومخازن دفتر القسم التي تستلم في النطاق، وصندوق الدولار.
create or replace function public.account_form_options(p_section text, p_on date) returns jsonb
language plpgsql stable security definer set search_path = public, pg_temp as $$
declare
  v_org uuid := public.auth_org();
  v_on date := coalesce(p_on, public.app_today());
  v_cur text[];
  v_flocks jsonb := '[]'::jsonb;
  b public.ledger_books;
begin
  perform private.accounts_reader();
  b := private.section_book(p_section);
  if not public.in_scope_book(b.id) then
    raise exception 'out_of_scope' using hint = format('«%s» خارج نطاقك.', b.name);
  end if;
  if not isfinite(v_on) then
    raise exception 'date_required' using hint = 'اختر يوماً صحيحاً.';
  end if;
  select d.currencies into v_cur from private.account_section_defs() d where d.code = p_section;
  if p_section in ('hatching_eggs', 'table_eggs') then
    select coalesce(jsonb_agg(jsonb_build_object('flock_id', f.id, 'hall_id', h.id, 'hall_name', h.name, 'site_name', s.name, 'placed_on', f.placed_on,
        'eggs_balance', (private.flock_summary(f) ->> 'eggs_balance')::bigint)
        order by private.natural_key(s.name) collate "C", s.id, array_position(o.hall_ids, h.id) nulls last, private.natural_key(h.name) collate "C", h.id),
      '[]'::jsonb)
    into v_flocks
    from public.flocks f
    join public.halls h on h.org_id = f.org_id and h.id = f.hall_id
    join public.sites s on s.org_id = f.org_id and s.id = f.site_id
    left join public.hall_orders o on o.org_id = h.org_id and o.site_id = h.site_id
    where f.org_id = v_org and f.kind = 'layer' and f.status = 'active' and f.placed_on is not null and f.placed_on <= v_on
      and public.in_scope_site(f.site_id);
  end if;
  return jsonb_build_object('section', p_section, 'on', v_on, 'currencies', to_jsonb(v_cur), 'flocks', v_flocks,
    'items', coalesce((select jsonb_agg(jsonb_build_object('id', i.id, 'name', i.name, 'kind', i.kind, 'base_unit', i.base_unit,
        'store_ok', not i.tracks_expiry and (p_section = 'medicine' or i.base_unit = 'kg')) order by i.name_norm collate "C", i.id)
      from public.items i
      where i.org_id = v_org and i.archived_at is null
        and ((p_section = 'feed' and i.kind in ('raw', 'additive', 'feed')) or (p_section = 'medicine' and i.kind in ('medicine', 'vaccine')))), '[]'::jsonb),
    'warehouses', coalesce((select jsonb_agg(jsonb_build_object('id', w.id, 'name', w.name, 'kind', w.kind) order by w.name collate "C", w.id)
      from public.warehouses w
      where w.org_id = v_org and w.archived_at is null and w.division_id = b.division_id and public.in_scope_wh(w.id)
        and ((p_section = 'feed' and w.kind in ('raw', 'feed')) or (p_section = 'medicine' and w.kind = 'medicine'))), '[]'::jsonb),
    'fx_box', (select private.fx_box_json(x.id) from public.fx_boxes x where x.org_id = v_org and x.archived_at is null),
    'halls_required', jsonb_array_length(v_flocks) > 0);
end
$$;

-- ٥) كشف صندوق الدولار لمدّة: الرصيد قبلها، والحركات بترتيب (اليوم، التسلسل) برصيدها الجاري وقيدها، والرصيد آخرها.
create or replace function public.fx_box_statement(p_from date, p_to date) returns jsonb
language plpgsql stable security definer set search_path = public, pg_temp as $$
declare
  v_org uuid := public.auth_org();
  v_opening numeric;
  v_rows jsonb;
  x public.fx_boxes;
begin
  perform private.accounts_reader();
  if p_from is null or p_to is null then
    raise exception 'period_required' using hint = 'اختر المدّة: من يوم إلى يوم.';
  end if;
  if not isfinite(p_from) or not isfinite(p_to) or p_from > p_to then
    raise exception 'period_invalid' using hint = 'المدّة غير صحيحة: «من» قبل «إلى» أو مثله.';
  end if;
  select * into x from public.fx_boxes z where z.org_id = v_org and z.archived_at is null;
  if x.id is null then
    return jsonb_build_object('box', null, 'from', p_from, 'to', p_to, 'opening', '0.00', 'rows', '[]'::jsonb, 'closing', '0.00');
  end if;
  v_opening := coalesce((select sum(m.amount) from public.fx_box_moves m where m.org_id = v_org and m.box_id = x.id and m.on_date < p_from), 0);
  select coalesce(jsonb_agg(jsonb_build_object('move_id', q.id, 'on_date', q.on_date, 'seq', q.seq, 'kind', q.kind,
      'amount', private.acct_money(q.amount, 'USD'), 'balance', private.acct_money(q.balance, 'USD'),
      'entry', jsonb_build_object('id', e.id, 'doc_no', e.doc_no, 'kind', e.kind, 'party_id', e.party_id, 'party_name', p.name,
        'section', private.book_section(e.book_id)),
      'reverses', q.reverses_move_id) order by q.on_date, q.seq), '[]'::jsonb)
  into v_rows
  from (
    select m.*, v_opening + sum(m.amount) over (order by m.on_date, m.seq rows between unbounded preceding and current row) as balance
    from public.fx_box_moves m where m.org_id = v_org and m.box_id = x.id and m.on_date between p_from and p_to
  ) as q
  join public.fx_entries e on e.org_id = q.org_id and e.id = q.fx_entry_id
  join public.parties p on p.org_id = e.org_id and p.id = e.party_id;
  return jsonb_build_object('box', jsonb_build_object('id', x.id, 'name', x.name), 'from', p_from, 'to', p_to,
    'opening', private.acct_money(v_opening, 'USD'), 'rows', v_rows,
    'closing', private.acct_money(v_opening + coalesce((select sum(m.amount) from public.fx_box_moves m where m.org_id = v_org and m.box_id = x.id
      and m.on_date between p_from and p_to), 0), 'USD'));
end
$$;


-- ─── ح. الثوابت (مفتاح الخادم) ────────────────────────────────────────────────────────────────────────────────────
create or replace function public.verify_account_sections() returns table (check_name text, violations bigint)
language sql stable security definer set search_path = public, pg_temp as $$
  -- ١) السجلّ: كلّ (جهة، دفتر) في قيود الدينار مسجَّل IQD وفي قيود الدولار مسجَّل USD، وحساب الدولار في قسم يقبله؛ والسطر بعملة حسابه وقسم
  --    دفتره؛ وطرفا النقل بعملته وفي قسمين.
  select 'account_registry'::text, (
    select count(*) from (select distinct e.org_id, e.party_id, e.book_id from public.party_entries e) as x
    where not exists (select 1 from public.party_accounts a where a.org_id = x.org_id and a.party_id = x.party_id and a.book_id = x.book_id
      and a.currency = 'IQD')
  ) + (
    select count(*) from (select distinct e.org_id, e.party_id, e.book_id from public.fx_entries e) as x
    where not exists (select 1 from public.party_accounts a where a.org_id = x.org_id and a.party_id = x.party_id and a.book_id = x.book_id
      and a.currency = 'USD')
  ) + (
    select count(*) from public.party_accounts a
    where a.currency = 'USD' and coalesce(private.book_section(a.book_id), '') not in ('hatching_eggs', 'medicine')
  ) + (
    select count(*) from public.account_lines l
    where not exists (select 1 from public.party_accounts a where a.org_id = l.org_id and a.party_id = l.party_id and a.book_id = l.book_id
        and a.currency = l.currency)
      or private.book_section(l.book_id) is distinct from l.section
  ) + (
    select count(*) from public.account_transfers t
    where not exists (select 1 from public.party_accounts a where a.org_id = t.org_id and a.party_id = t.from_party_id and a.book_id = t.from_book_id
        and a.currency = t.currency)
      or not exists (select 1 from public.party_accounts a where a.org_id = t.org_id and a.party_id = t.to_party_id and a.book_id = t.to_book_id
        and a.currency = t.currency)
      or private.book_section(t.from_book_id) is null or private.book_section(t.to_book_id) is null
  )
  union all
  -- ٢) قيود السطور: المسعَّر بقيد أصليّ واحد (الدينار: invoice/bill بـaccount_line، أو قيد purchase لاستلام المخزن؛ الدولار: line بسعره) بجهته ودفتره
  --    ويوم تسعيره وإشارته ومبلغه، معكوس حين يُلغى السطر وحده؛ والباقي بلا قيد؛ ولا قيد سطر بلا سطره.
  select 'account_line_entries', (
    select count(*) from public.account_lines l
    where case
      when l.amount is null then l.entry_id is not null
        or exists (select 1 from public.party_entries e where e.org_id = l.org_id and e.doc_kind = 'account_line' and e.doc_id = l.id)
        or exists (select 1 from public.fx_entries e where e.org_id = l.org_id and e.doc_kind = 'account_line' and e.doc_id = l.id)
      when l.currency = 'IQD' then
        (select count(*) from public.party_entries e where e.org_id = l.org_id and e.reverses_entry_id is null
          and ((not l.store and e.doc_kind = 'account_line' and e.doc_id = l.id)
            or (l.store and e.doc_kind = 'receipt' and e.doc_id = l.receipt_id and e.kind = 'purchase'))) <> 1
        or not exists (select 1 from public.party_entries e
          where e.org_id = l.org_id and e.id = l.entry_id and e.reverses_entry_id is null and e.party_id = l.party_id and e.book_id = l.book_id
            and e.on_date = l.priced_on and e.amount = l.direction * l.amount
            and e.kind = case when l.store then 'purchase' when l.direction = 1 then 'invoice' else 'bill' end
            and e.doc_kind = case when l.store then 'receipt' else 'account_line' end
            and e.doc_id = case when l.store then l.receipt_id else l.id end
            and exists (select 1 from public.party_entries r where r.org_id = e.org_id and r.party_id = e.party_id and r.book_id = e.book_id
              and r.reverses_entry_id = e.id) = (l.status = 'void'))
        or (l.store and exists (select 1 from public.party_entries e where e.org_id = l.org_id and e.doc_kind = 'account_line' and e.doc_id = l.id))
        or exists (select 1 from public.fx_entries e where e.org_id = l.org_id and e.doc_kind = 'account_line' and e.doc_id = l.id)
      else
        (select count(*) from public.fx_entries e where e.org_id = l.org_id and e.reverses_entry_id is null and e.doc_kind = 'account_line'
          and e.doc_id = l.id) <> 1
        or not exists (select 1 from public.fx_entries e
          where e.org_id = l.org_id and e.id = l.entry_id and e.reverses_entry_id is null and e.party_id = l.party_id and e.book_id = l.book_id
            and e.on_date = l.priced_on and e.kind = 'line' and e.amount = l.direction * l.amount and e.rate is not distinct from l.rate
            and e.doc_kind = 'account_line' and e.doc_id = l.id
            and exists (select 1 from public.fx_entries r where r.org_id = e.org_id and r.party_id = e.party_id and r.book_id = e.book_id
              and r.reverses_entry_id = e.id) = (l.status = 'void'))
        or exists (select 1 from public.party_entries e where e.org_id = l.org_id and e.doc_kind = 'account_line' and e.doc_id = l.id)
    end
  ) + (
    select count(*) from public.party_entries e
    where e.doc_kind = 'account_line' and e.reverses_entry_id is null
      and not exists (select 1 from public.account_lines l where l.org_id = e.org_id and l.id = e.doc_id and l.entry_id = e.id)
  ) + (
    select count(*) from public.fx_entries e
    where (e.kind = 'line') <> (e.doc_kind is not distinct from 'account_line')
      or (e.kind = 'line' and e.reverses_entry_id is null
        and not exists (select 1 from public.account_lines l where l.org_id = e.org_id and l.id = e.doc_id and l.entry_id = e.id))
  )
  union all
  -- ٣) الحساب: المبلغ = العدد × السعر ÷ القاسم (360 لبيض المائدة) مقرَّباً بمراتب العملة؛ وسطر المخزن: استلامه بسطر واحد بمورّده ودفتره ومخزنه
  --    ويومه ومادّته، وكميته = الكيلو أو الأكياس × 50 أو الكمية، وسعره = سعر وحدة السطر بالدينار (والدولار × سعر الصرف)، وحالته = حالة السطر.
  select 'account_line_math', count(*) from public.account_lines l
  where (l.amount is not null and l.qty is not null and l.price is not null and l.qty > 0 and l.price > 0
      and l.amount <> private._mul_div_round(l.qty, l.price, case when l.section = 'table_eggs' then 360 else 1 end,
        case when l.currency = 'USD' then 2 else 0 end))
    or (l.store and not exists (
      select 1 from public.receipts r
      join public.receipt_lines x on x.org_id = r.org_id and x.doc_id = r.id and x.id = l.receipt_line_id
      join public.purchase_prices pp on pp.org_id = x.org_id and pp.line_id = x.id
      where r.org_id = l.org_id and r.id = l.receipt_id and r.party_id = l.party_id and r.book_id = l.book_id and r.warehouse_id = l.warehouse_id
        and r.received_on = l.on_date and x.item_id = l.item_id
        and x.qty_in_unit = l.qty * case when l.qty_unit = 'bag' then private.bag_kg() else 1 end
        and pp.unit_price = l.stock_unit_price
        and l.stock_unit_price = case
          when l.currency = 'IQD' and l.qty_unit = 'bag' then private._mul_div_round(1, l.price, private.bag_kg(), 2)
          when l.currency = 'IQD' then l.price
          when l.rate > 0 then private._mul_div_round(l.price, l.rate, case when l.qty_unit = 'bag' then private.bag_kg() else 1 end, 2) end
        and r.status = case when l.status = 'void' then 'void' else 'posted' end
        and (select count(*) from public.receipt_lines z where z.org_id = r.org_id and z.doc_id = r.id) = 1))
  union all
  -- ٤) القاعات: لسطور البيض وحدها، ومجموعها = بيض السطر، والوجبة بيّاض بقاعتها وحقلها ووحدتها، ويومها يوم السطر بعد التسكين.
  select 'account_line_halls', (
    select count(*) from public.account_lines l
    where exists (select 1 from public.account_line_halls x where x.org_id = l.org_id and x.line_id = l.id)
      and (l.section not in ('hatching_eggs', 'table_eggs')
        or (select sum(x.eggs) from public.account_line_halls x where x.org_id = l.org_id and x.line_id = l.id) <> l.qty)
  ) + (
    select count(*) from public.account_line_halls x
    join public.account_lines l on l.org_id = x.org_id and l.id = x.line_id
    left join public.flocks f on f.org_id = x.org_id and f.id = x.flock_id
    where f.id is null or f.kind <> 'layer' or f.hall_id <> x.hall_id or f.site_id <> x.site_id or f.division_id <> x.division_id
      or x.on_date <> l.on_date or f.placed_on is null or (l.status = 'live' and x.on_date < f.placed_on)
  )
  union all
  -- ٥) تسويق «الحسابات» لكلّ (وجبة، يوم) = مجموع قاعات السطور الحيّة ذلك اليوم.
  select 'eggs_out_accounts', count(*) from (
    select k.org_id, k.flock_id, k.on_date, k.account_eggs from public.flock_day_eggs_out k where k.account_eggs > 0
  ) as a
  full join (
    select x.org_id, x.flock_id, x.on_date, sum(x.eggs) as eggs
    from public.account_line_halls x join public.account_lines l on l.org_id = x.org_id and l.id = x.line_id
    where l.status = 'live'
    group by x.org_id, x.flock_id, x.on_date
  ) as s on s.org_id = a.org_id and s.flock_id = a.flock_id and s.on_date = a.on_date
  where a.org_id is null or s.org_id is null or a.account_eggs <> s.eggs
  union all
  -- ٦) كلّ قبض أو دفع بالدولار (أصلاً وعكساً) بحركة صندوق واحدة معاكسة بيومه، والعكسية تعكس حركة أصله؛ ولا حركة بلا قيد قبض أو دفع؛ والقبض والدفع
  --    والرصيد السابق بلا مستند.
  select 'fx_payments', (
    select count(*) from public.fx_entries e
    where e.kind in ('payment', 'payout')
      and (select count(*) from public.fx_box_moves m where m.org_id = e.org_id and m.fx_entry_id = e.id and m.amount = -e.amount
        and m.kind = case e.kind when 'payment' then 'party_payment' else 'party_payout' end and m.on_date = e.on_date
        and (m.reverses_move_id is null) = (e.reverses_entry_id is null)) <> 1
  ) + (
    select count(*) from public.fx_box_moves m
    left join public.fx_entries e on e.org_id = m.org_id and e.id = m.fx_entry_id
    where e.id is null or e.kind not in ('payment', 'payout')
      or (m.reverses_move_id is not null and not exists (select 1 from public.fx_box_moves o where o.org_id = m.org_id and o.id = m.reverses_move_id
        and o.fx_entry_id = e.reverses_entry_id))
  ) + (
    select count(*) from public.fx_entries e where e.kind in ('payment', 'payout', 'opening') and e.doc_kind is not null
  )
  union all
  -- ٧) الترقيم: UR وUP (القبض والدفع الأصليّان) وOF (النقل بالدينار والدولار) بأرقام 1…last_no بلا فجوة ولا تكرار لكلّ (منشأة، نوع، سنة)، وكلّ
  --    رقم بنوعه وسنة تاريخه، والعكسيّ برقم أصله ومستنده.
  select 'fx_numbers', (
    select count(*) from (
      select n.org_id, n.kind, n.year, count(*) as items, count(distinct n.no) as distinct_no, min(n.no) as min_no, max(n.no) as max_no
      from (
        select e.org_id, split_part(e.doc_no, '-', 1) as kind, split_part(e.doc_no, '-', 2)::int as year, split_part(e.doc_no, '-', 3)::int as no
        from public.fx_entries e where e.reverses_entry_id is null and e.kind in ('payment', 'payout') and e.doc_no is not null
        union all
        select t.org_id, split_part(t.doc_no, '-', 1), split_part(t.doc_no, '-', 2)::int, split_part(t.doc_no, '-', 3)::int
        from public.account_transfers t
      ) as n
      group by n.org_id, n.kind, n.year
    ) as g
    full join (select * from public.doc_counters where kind in ('UR', 'UP', 'OF')) as c on c.org_id = g.org_id and c.kind = g.kind and c.year = g.year
    where g.org_id is null or c.org_id is null or g.items <> g.distinct_no or g.min_no <> 1 or g.max_no <> c.last_no or g.distinct_no <> c.last_no
  ) + (
    select count(*) from public.fx_entries e
    where e.reverses_entry_id is null
      and ((e.kind = 'payment' and (e.doc_no is null or e.doc_no !~ '^UR-')) or (e.kind = 'payout' and (e.doc_no is null or e.doc_no !~ '^UP-'))
        or (e.kind = 'offset' and (e.doc_no is null or e.doc_no !~ '^OF-')) or (e.kind not in ('payment', 'payout', 'offset') and e.doc_no is not null)
        or (e.doc_no is not null and split_part(e.doc_no, '-', 2) <> to_char(e.on_date, 'YYYY')))
  ) + (
    select count(*) from public.account_transfers t where split_part(t.doc_no, '-', 2) <> to_char(t.on_date, 'YYYY')
  ) + (
    select count(*) from public.fx_entries r join public.fx_entries o on o.org_id = r.org_id and o.id = r.reverses_entry_id
    where r.doc_no is distinct from o.doc_no or r.doc_kind is distinct from o.doc_kind or r.doc_id is distinct from o.doc_id
  )
  union all
  -- ٨) النقل: قيدان أصليّان offset بالرقم نفسه في دفتر عملته (المصدر −المبلغ والمستلم +المبلغ بيومه)، معكوسان معاً حين يُلغى وحده؛ ولا قيد نقل خارج نقله.
  select 'transfer_legs', (
    select count(*) from public.account_transfers t
    where case when t.currency = 'IQD' then
        (select count(*) from public.party_entries e where e.org_id = t.org_id and e.doc_kind = 'account_transfer' and e.doc_id = t.id
          and e.reverses_entry_id is null) <> 2
        or exists (select 1 from public.fx_entries e where e.org_id = t.org_id and e.doc_kind = 'account_transfer' and e.doc_id = t.id)
        or not exists (select 1 from public.party_entries e where e.org_id = t.org_id and e.id = t.from_entry_id and e.party_id = t.from_party_id
          and e.book_id = t.from_book_id and e.kind = 'offset' and e.amount = -t.amount and e.doc_kind = 'account_transfer' and e.doc_id = t.id
          and e.doc_no = t.doc_no and e.on_date = t.on_date and e.reverses_entry_id is null
          and exists (select 1 from public.party_entries r where r.org_id = e.org_id and r.party_id = e.party_id and r.book_id = e.book_id
            and r.reverses_entry_id = e.id) = (t.status = 'void'))
        or not exists (select 1 from public.party_entries e where e.org_id = t.org_id and e.id = t.to_entry_id and e.party_id = t.to_party_id
          and e.book_id = t.to_book_id and e.kind = 'offset' and e.amount = t.amount and e.doc_kind = 'account_transfer' and e.doc_id = t.id
          and e.doc_no = t.doc_no and e.on_date = t.on_date and e.reverses_entry_id is null
          and exists (select 1 from public.party_entries r where r.org_id = e.org_id and r.party_id = e.party_id and r.book_id = e.book_id
            and r.reverses_entry_id = e.id) = (t.status = 'void'))
      else
        (select count(*) from public.fx_entries e where e.org_id = t.org_id and e.doc_kind = 'account_transfer' and e.doc_id = t.id
          and e.reverses_entry_id is null) <> 2
        or exists (select 1 from public.party_entries e where e.org_id = t.org_id and e.doc_kind = 'account_transfer' and e.doc_id = t.id)
        or not exists (select 1 from public.fx_entries e where e.org_id = t.org_id and e.id = t.from_entry_id and e.party_id = t.from_party_id
          and e.book_id = t.from_book_id and e.kind = 'offset' and e.amount = -t.amount and e.doc_kind = 'account_transfer' and e.doc_id = t.id
          and e.doc_no = t.doc_no and e.on_date = t.on_date and e.reverses_entry_id is null and e.rate is null
          and exists (select 1 from public.fx_entries r where r.org_id = e.org_id and r.party_id = e.party_id and r.book_id = e.book_id
            and r.reverses_entry_id = e.id) = (t.status = 'void'))
        or not exists (select 1 from public.fx_entries e where e.org_id = t.org_id and e.id = t.to_entry_id and e.party_id = t.to_party_id
          and e.book_id = t.to_book_id and e.kind = 'offset' and e.amount = t.amount and e.doc_kind = 'account_transfer' and e.doc_id = t.id
          and e.doc_no = t.doc_no and e.on_date = t.on_date and e.reverses_entry_id is null and e.rate is null
          and exists (select 1 from public.fx_entries r where r.org_id = e.org_id and r.party_id = e.party_id and r.book_id = e.book_id
            and r.reverses_entry_id = e.id) = (t.status = 'void'))
      end
  ) + (
    select count(*) from public.party_entries e
    where e.doc_kind = 'account_transfer' and e.reverses_entry_id is null
      and not exists (select 1 from public.account_transfers t where t.org_id = e.org_id and t.id = e.doc_id and t.currency = 'IQD'
        and e.id in (t.from_entry_id, t.to_entry_id))
  ) + (
    select count(*) from public.fx_entries e
    where e.reverses_entry_id is null and (e.kind = 'offset' or e.doc_kind = 'account_transfer')
      and not exists (select 1 from public.account_transfers t where t.org_id = e.org_id and t.id = e.doc_id and t.currency = 'USD'
        and e.id in (t.from_entry_id, t.to_entry_id) and e.kind = 'offset' and e.doc_kind = 'account_transfer')
  )
  union all
  -- ٩) رصيد سابق حيّ واحد بالدولار لكلّ حساب.
  select 'fx_opening_once', count(*) from (
    select o.org_id, o.party_id, o.book_id from public.fx_entries o
    where o.kind = 'opening' and o.reverses_entry_id is null
      and not exists (select 1 from public.fx_entries r where r.org_id = o.org_id and r.reverses_entry_id = o.id)
    group by o.org_id, o.party_id, o.book_id having count(*) > 1
  ) as x
  union all
  -- ١٠) استلام سطر الدولار بلا قيد مورّد بالدينار، وكلّ استلام مرحَّل صافيه موجب بلا قيد مورّد هو استلام سطر دولار.
  select 'usd_receipts', (
    select count(*) from public.account_lines l
    where l.store and l.currency = 'USD'
      and exists (select 1 from public.party_entries e where e.org_id = l.org_id and e.doc_kind = 'receipt' and e.doc_id = l.receipt_id
        and e.kind = 'purchase')
  ) + (
    select count(*) from public.receipts r
    where r.posted_at is not null
      and coalesce((select sum(a.line_total) from public.receipt_line_amounts a where a.org_id = r.org_id and a.doc_id = r.id), 0)
        - coalesce((select m.discount from public.receipt_amounts m where m.org_id = r.org_id and m.doc_id = r.id), 0) > 0
      and not exists (select 1 from public.party_entries e where e.org_id = r.org_id and e.doc_kind = 'receipt' and e.doc_id = r.id
        and e.kind = 'purchase' and e.reverses_entry_id is null and e.party_id = r.party_id
        and not exists (select 1 from public.receipt_charges c where c.org_id = e.org_id and c.party_entry_id = e.id))
      and not exists (select 1 from public.account_lines l where l.org_id = r.org_id and l.receipt_id = r.id and l.currency = 'USD')
  )
  union all
  -- ١١) لا سطر بيع حيّ على وجبة ملغاة (حُذفت قاعتها): المحفّز flocks_void_egg_sales ومنع egg_sales في حذف القاعة.
  select 'void_flock_egg_sale', count(*) from public.account_lines l
  where l.status = 'live' and exists (select 1 from public.account_line_halls x join public.flocks f on f.org_id = x.org_id and f.id = x.flock_id
    where x.org_id = l.org_id and x.line_id = l.id and f.status = 'void')
$$;

revoke all on function public.open_account(uuid, uuid, text, text),
  public.record_account_line(uuid, uuid, uuid, text, integer, date, numeric, text, numeric, numeric, numeric, uuid, boolean, uuid, jsonb, text, uuid, uuid, text),
  public.price_account_line(uuid, uuid, integer, numeric, numeric), public.void_account_line(uuid, uuid, text),
  public.record_account_transfer(uuid, uuid, uuid, text, uuid, text, numeric, date, text, text), public.void_account_transfer(uuid, uuid, text),
  public.record_fx_payment(uuid, uuid, uuid, text, integer, numeric, date, numeric), public.record_fx_opening(uuid, uuid, uuid, text, numeric, date),
  public.void_fx_entry(uuid, uuid, text), public.account_sections(), public.section_accounts(text, text), public.account_sheet(uuid, text, date),
  public.account_form_options(text, date), public.fx_box_statement(date, date) from public, anon;
grant execute on function public.open_account(uuid, uuid, text, text),
  public.record_account_line(uuid, uuid, uuid, text, integer, date, numeric, text, numeric, numeric, numeric, uuid, boolean, uuid, jsonb, text, uuid, uuid, text),
  public.price_account_line(uuid, uuid, integer, numeric, numeric), public.void_account_line(uuid, uuid, text),
  public.record_account_transfer(uuid, uuid, uuid, text, uuid, text, numeric, date, text, text), public.void_account_transfer(uuid, uuid, text),
  public.record_fx_payment(uuid, uuid, uuid, text, integer, numeric, date, numeric), public.record_fx_opening(uuid, uuid, uuid, text, numeric, date),
  public.void_fx_entry(uuid, uuid, text), public.account_sections(), public.section_accounts(text, text), public.account_sheet(uuid, text, date),
  public.account_form_options(text, date), public.fx_box_statement(date, date) to authenticated;
revoke all on function public.verify_account_sections() from public, anon, authenticated;
grant execute on function public.verify_account_sections() to service_role;
