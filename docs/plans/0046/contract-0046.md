# عقد 0046 — المرتجع والتصحيح وتقارير المبيعات (المرحلة ٢ من `docs/SALES_PLAN.md`)

المرجع: DECISIONS 2026-12-11 «المبيعات، المرحلة ٢» (الحجز)، وجواب المالك 2026-11-17 (DECISIONS:787: «المرتجع للمدير والمحاسب، على الفاتورة كلّها
أو جزء منها، والبضاعة للمخزن بكلفتها، والمال يُطرح من الدين أو يُردّ نقداً من صندوق»)، وFOUNDATION 404–406 و518 و583–585 والقاعدتان 25 و27، ومهارة
`pos-sales-system` (`references/03-after-sale.md` و`04-money-truth.md`). يُبنى فوق `0045_evening_push` (جلسة أخرى، لا تعيد تعريف دالّة قائمة)، ويُطبَّق بعدها.

## المبادئ
- **الخادم يقرّر المال والمخزون:** ما يُرجع من كلّ سطر (بالأساس) ومبلغه وكلفته ودفعة رجوعه من الخادم بمعاملة واحدة؛ الجهاز يرسل ما قرّره الإنسان (السطور
  والكميات بوحدة السطر، وما يُردّ نقداً ومن أيّ صندوق) و**ما رآه** من المبالغ، والخادم يقارنها تحت أقفاله (`stale_return`).
- **نداء واحد بمرجع `client_ref`**، يُحفظ فوراً، والإعادة بالمرجع نفسه ترجع النتيجة الأولى؛ لا يدخل الطابور بلا نت (كالبيع، المهارة 13).
- **لا حذف:** المرتجع يُلغى بحركات عكسية وقيد عكسي، والتصحيح إلغاءٌ وفاتورة جديدة في معاملة واحدة.
- **التوافق:** الواجهة المنشورة بين التطبيق والدمج تعمل على القاعدة الجديدة: لا توقيع قائم يتغيّر، والمفاتيح الجديدة في الأجوبة إضافةٌ؛ والقارئ القديم
  يبقى بشكله ومعناه (إلّا «الإيراد» يصير صافياً بعد المرتجع، ولا مرتجع قبل 0046 فلا يتغيّر رقمٌ مضى). **وهذا حتى أوّل مرتجع فقط** (مراجعة
  DB-P3): محلّلات الواجهة المنشورة ترفض النوعين الجديدين `sale_return`/`sale_refund`، فترمي ستّ قراءات حالما يوجد مرتجع (خلاصة المال في يوم الردّ،
  وحركة الأموال، وكشف الزبون صاحب المرتجع، ودفتر المادّة، ودفعات بطاقة المادّة، وتفصيل قيد المرتجع والردّ). فالتطبيق والدمج والنشر معاً، ولا مرتجع
  بينها؛ والجهاز الذي لم يحدّث تطبيقه بعد يرى «تعذّرت القراءة» في تلك الصفحات حتى يحدّثه.

## أ. القاعدة — `supabase/migrations/0046_sales_returns.sql` و`rollback_0046.sql`

### الجداول
- `sales_returns` (رأس المرتجع، SR): `id` (من الجهاز)، `org_id`، `doc_no` (`SR-YYYY-NNNN`، عدّاد واحد للمنشأة)، `sale_id` → `sales_invoices`،
  ونسخ من الفاتورة: `party_id`، `warehouse_id`، `book_id`، `walk_in`؛ `returned_on date`، `total numeric` (مجموع مبالغ السطور، دينار صحيح ≥ 0)،
  `refunded numeric` (ما رُدّ نقداً، دينار صحيح، 0 ≤ refunded ≤ total، والنقديّ = total)، `return_entry_id` (قيد `return`، null حين total = 0)،
  `note text` (≤ 500 بلا فراغ في طرفيه)، `status` (`posted`/`void`)، `version`، `client_ref` (فريد للمنشأة)، `posted_at/by`، `voided_at/by`، `void_reason`.
- `sales_return_lines`: `id` (من الجهاز)، `org_id`، `return_id`، `line_no`، `sale_line_id` → `sales_lines` (سطر من فاتورة الرأس، مرّة في المرتجع)، و`unit_qty`
  (بوحدة سطر البيع، ثلاث مراتب > 0)، `qty_base` (بالأساس > 0)، `amount` (دينار صحيح ≥ 0)، `cost` (فلسان ≥ 0)، ولقطة ما بقي قبله:
  `left_unit_qty`، `left_qty_base`، `left_net`، `left_cost`، و`lot_id` (دفعة الرجوع). **بلا `item_id`** (من سطر البيع؛ فلا يمسّ `private.item_uses`).
- `sales_return_refunds` (سيقان الردّ النقديّ كـ`sales_payments`): `id` (من الجهاز)، `org_id`، `return_id`، `leg_no`، `cash_account_id`، `amount` (> 0،
  دينار صحيح)، `payout_entry_id`، `cash_move_id`؛ صناديق مختلفة، حتى 5.
- `sale_corrections` (سجلّ التصحيح، يُضاف ولا يُعدَّل): `id`، `org_id`، `old_sale_id` (فريد)، `new_sale_id` (فريد)، `reason`، `client_ref`، `created_at/by`.
- كلّ جدول: RLS قراءة كـ`sales_invoices` (`can_see_sales` و`in_scope_wh`)، ولا منح كتابة؛ محفّز التدقيق؛ قيود المراتب لكلّ عمود numeric؛ جملة لكلّ قيد
  (في `src/lib/repo/constraints-*.ts`)؛ و`classes.json` وكلّ تسجيل تطلبه الحزمة.
- القوائم: `stock_moves.doc_kind` و`stock_lots.source_kind` يزيدان `sale_return`، و`doc_counters.kind` يزيد `SR`.

### المبالغ (FOUNDATION 584 والقاعدة 25: من الصافي لا الإجماليّ)
لكلّ سطر بيع، «الباقي» = السطر − مجموع سطور المرتجعات **المرحَّلة** عليه: `left_unit_qty` و`left_qty_base` و`left_net` و`left_cost` (كلفة السطر
`sales_line_costs.cost`). وللكمية المكتوبة `q` بوحدة السطر:
- `q > left_unit_qty` ← `return_exceeds` (يسمّي المادّة وما بقي بوحدته).
- `q = left_unit_qty` ← **الباقي كلّه بالضبط**: `qty_base = left_qty_base`، `amount = left_net`، `cost = left_cost`.
- وإلّا `qty_base = round(q × unit_factor, 3)` (صفر ← `return_too_small`، و≥ `left_qty_base` ← `return_exceeds`، والمادّة بالقطعة بكسر ←
  `return_not_whole`)، و`amount = _mul_div_round0(qty_base, left_net, left_qty_base)`، و`cost = _mul_div_round2(qty_base, left_cost, left_qty_base)`.
  والترتيب نفسه في الكاتب والمرآة: غير موجب، ثمّ أكثر من الباقي بوحدته، ثمّ الباقي كلّه، ثمّ الصفر، ثمّ أكثر بالأساس، ثمّ القطعة.
- مساعد واحد `private.sale_return_split(q, factor, left_unit, left_base, left_net, left_cost, whole_base)` يكتب به الكاتب ويقرأ به القارئ، ومرآته
  `src/domain/saleReturn.ts` (`splitReturn`) بفحص تطابق على آلاف المدخلات العشوائية والحدود (كـ`parity.test`).

### الكاتب `public.record_sale_return`
```
record_sale_return(p_client_ref uuid, p_return_id uuid, p_sale_id uuid, p_returned_on date, p_lines jsonb, p_refunds jsonb, p_note text) returns jsonb
```
- `p_lines`: `[{ "id": uuid, "sale_line_id": uuid, "qty": "2" /* بوحدة السطر */, "amount": "20000" /* ما رأته الشاشة */ }]` — 1..100، معرّفات فريدة،
  وسطر البيع مرّة. `p_refunds`: `[{ "id": uuid, "cash_account_id": uuid, "amount": "5000" }]` — 0..5.
- **الأقفال (FOUNDATION 518):** المرجع (`ref_claim`) ← قفل استشاريّ بمعرّف المرتجع (بالمنشأة) ← قراءة الفاتورة بلا قفل لمعرفة جهتها ودفترها ←
  `stock_wh` و`book_for_post` (النطاق) ← `lock_sale_party` ← `check_post_date(returned_on, …)` ← صفّ الفاتورة `for no key update` وقراءتها من جديد
  (`posted` وإلّا `sale_void`) ← `lock_masters(مخزنها، موادّ السطور، true)` (المؤرشف يُرفض: حركة جديدة) ← `lock_balances` ← الصناديق بترتيب المعرّف
  (`lock_cash_account(…, true)`) ← الحساب والمقارنة ← `next_doc_no('SR', returned_on)` آخراً ← الكتابة. وكلّ فحص بعد قفله.
- **الفحوص:** `sale_return.post`؛ التاريخ ≥ يوم البيع (`return_before_sale`) وبقاعدة الأيّام السبعة وقفل الفترة؛ كلّ سطر من فاتورة الرأس (`line_not_in_sale`)؛
  المبالغ المرسلة = المحسوبة (`stale_return` يسمّي المادّة: «سُجّل مرتجع آخر منذ قرأت الشاشة؛ حدّثها»)؛ السيقان: `Σ ≤ total` (`refund_exceeds`)،
  والنقديّ `Σ = total` (`walk_in_refund`: «الزبون النقديّ يُردّ له المبلغ كلّه»)، وtotal = 0 بلا سيقان.
- **الكتابة:** الرأس والسطور (بلقطة الباقي)؛ ولكلّ سطر **دفعة رجوع جديدة** في مخزن الفاتورة (`source_kind 'sale_return'`، `source_id` المرتجع،
  `source_line_id` سطره، `fifo_seq` = أصغر `fifo_seq` في دفعات سحب السطر، `expiry_on` = أقرب انتهاء فيها، `received_on` = يوم المرتجع، داخلها
  الكمية والكلفة) وحركتها `apply_move(…, 'sale_return', …, +qty, +cost, returned_on)`؛ وقيد `return` = −total بدفتر الفاتورة (`doc_kind 'sale_return'`،
  `doc_no` رقم SR، يوم المرتجع)؛ ولكلّ ساق قيد `payout` = +المبلغ وحركة `party_payout` = −المبلغ بصندوقها، **مخصَّصة لقيد المرتجع أوّلاً**؛ ثمّ ما بقي من
  قيد المرتجع **لفاتورته أوّلاً** (`allocate_entry(return, invoice_entry)`) ثمّ القاعدة 27 (الافتتاح ثمّ الأقدم)، كمرتجع المورّد (0010)؛ والفائض رصيد للزبون.
  والنقديّ بعلم `app.walk_in_sale` (رصيده صفر: −total و+total).
- **الإعادة:** بالمرجع (`ref_claim`)، ومعرّف المرتجع مستعمل بمرجع آخر ← `id_conflict`؛ وإعادةٌ بعد إلغاء المرتجع ← `id_conflict` («سُجّل ثمّ أُلغي»).
- **الجواب** (`sale_view`): `{ id, doc_no, returned_on, status, sale_id, sale_doc_no, party_id, party_name, walk_in, warehouse_id, warehouse_name, total,
  refunded, credited /* total − refunded */, lines: [{ id, line_no, sale_line_id, item_id, item_name, base_unit, unit_label, unit_factor, unit_qty,
  qty_base, amount, cost: { money: { cost, profit } } }], refunds: [{ id, leg_no, cash_account_id, cash_account_name, amount }],
  cost: { money: { cost, profit } } }` — المال نصوص بالدينار.

### `public.void_sale_return(p_return_id uuid, p_reason text, p_client_ref uuid)`
- الأقفال: المرجع ← الجهة ← `check_void_date` ← صفّ الفاتورة ← صفّ المرتجع (`already_void`) ← الموادّ والمخزن (`lock_masters(…, false)`) ← الأرصدة
  ← صناديق النقديّ.
- لكلّ سطر: `check_lot_intact(دفعة الرجوع)` (سُحب منها ← `lot_consumed` يسمّي المستند)، ثمّ حركة عكسية بيوم الإلغاء (`count_superseded` من
  `apply_move` إن أقرّها جرد). وقيد المرتجع يُعكس (`void_entry`: يتزوّج بأصله ويُعاد توزيع ما انفكّ). **وردّ الزبون باسمه يبقى `payout`** (FOUNDATION 585:
  صار عليه ما قبضه، ويُستلم بـ«استلم دفعة»)، **وردّ النقديّ يُعكس** (قيده وحركته: يرجع المبلغ للصندوق) فيبقى رصيده صفراً.
- الجواب: `{ id, doc_no, status: 'void', voided_on, sale_id, refund_kept, refund_back }`.

### `public.void_sale` و`private.sale_void_block`
- `void_sale` يرفض `has_returns` بعد `already_void` («على هذه الفاتورة المرتجع SR-…؛ ألغِ المرتجع أوّلاً ثمّ الفاتورة»)، والمرآة بالترتيب نفسه.

### التصحيح `public.correct_sale`
```
correct_sale(p_client_ref uuid, p_old_sale uuid, p_reason text, p_sale_id uuid, p_warehouse uuid, p_party uuid, p_sold_on date,
  p_lines jsonb, p_invoice_discount numeric, p_payments jsonb, p_note text) returns jsonb
```
- **معاملة واحدة:** تُلغى القديمة وتُسجَّل الجديدة، أو لا شيء: فلا يختفي دين الزبون إن انقطع النت بين خطوتين (أصلح من «ألغِ ثمّ افتح نسخة» حرفاً، ونتيجته
  نفسها). وما يُكتب: `void_sale(p_old_sale, السبب، derived_ref(ref, 1))` ثمّ `record_sale_v2(derived_ref(ref, 2), p_sale_id, …)` بأجسامهما، ثمّ صفّ
  `sale_corrections`. السبب اختياريّ: «تصحيح» أو «تصحيح: …».
- الأقفال قبل الإلغاء: المرجع ← قفل معرّف الجديدة ← الجهتان (القديمة والجديدة بدفتريهما) **بترتيب المعرّف** ← الفترة ← صفّ القديمة ← موادّ الاثنتين
  ومخزناهما ← أرصدتهما؛ ثمّ النداءان (أقفالهما مأخوذة). فلا تقافل مع بيع أو إلغاء أو مرتجع.
- الرفض: كلّ ما يرفضه `void_sale` (منها `has_returns` و`already_void`) وكلّ ما يرفضه `record_sale_v2`، بجملتهما؛ والقديمة = الجديدة ← `id_conflict`.
- الجواب: `{ old: { id, doc_no }, sale: <جواب record_sale_v2> }`.

### القرّاء
- `sale_detail` يزيد: لكلّ سطر `returned_unit_qty`، `returned_qty_base`، `returned_amount`، و`left: { unit_qty, qty_base, net, cost: { money: { cost } } }`؛
  و`returns: [{ id, doc_no, returned_on, status, total, refunded }]` (كلّها، الملغى بعلامته)، و`returned_total` (المرحَّل)، و`can_return` و`return_block`
  (`forbidden` | `out_of_scope` | `period_locked` | `already_void` | `nothing_left`، بترتيب فحوص الكاتب)، و`corrects`/`corrected_by` (`{ id, doc_no }` أو null)؛
  و`void_block` يزيد `has_returns`؛ و`return_credit` (ما طرحته المرتجعات الحيّة من دين هذه الفاتورة بتوزيعاتها، `private.sale_return_credit`:
  صفرٌ للملغاة)، فـ«المدفوع» = `total − open − return_credit` لا `total − open` (مراجعة الشاشات: مرتجعٌ على فاتورة بالدين كان يُعرض دفعاً).
- `sale_return_detail(p_return uuid)`: جواب الكاتب + `note`، `posted_at`، `posted_by_name`، `voided_at`، `void_reason`، `can_void`، `void_block`
  (`forbidden` | `out_of_scope` | `period_locked` | `already_void` | `lot_consumed`)، و`applied: [{ doc_kind, doc_id, doc_no, amount }]` (أين ذهب ما
  طُرح: الفاتورة وغيرها)، و`left_credit` (ما بقي رصيداً للزبون منه)، و`void_doc: { id, kind, label }` حين `void_block = 'lot_consumed'` (المستند
  الذي يمنع الإلغاء، بقاعدة `check_lot_intact` نفسها: تصحيح سعرٍ حيّ أوّلاً ثمّ آخر سحبٍ حيّ من دفعة أوّل سطرٍ مانع)، وإلّا null.
- `sales_overview`: لكلّ فاتورة `returned` و`has_returns` و`return_credit`؛ و`returns: [{ id, doc_no, returned_on, status, sale_id, sale_doc_no, party_id, party_name,
  walk_in, warehouse_id, warehouse_name, total, refunded, lines_count, first_item_name, cost: { money: { cost } } }]` بيوم المرتجع في المدّة (حتى 1000،
  و`returns_more`)؛ و`totals.returns: { count, voided, money: { amount, refunded }, cost: { money: { cost } } }` و`totals.net: { money: { revenue },
  cost: { money: { cost, profit } } }` (المبيعات − المرتجع).
- `sales_report(p_from, p_to, p_group)`: التجميع `party` | `item` | `day` | `seller` (البائع `posted_by`) | `warehouse` | `kind` (نوع المادّة، والتسمية
  رمزه تترجمه الشاشة) | `month` (`YYYY-MM`). لكلّ صفّ: `count` (فواتير المدّة)، `qty` (للمادّة: المباع − المرتجع بالأساس)، `money: { revenue /* صافٍ بعد
  المرتجع */, sales /* قبله */, returns, discount /* خصم السطر + نصيب خصم الفاتورة */ }`، `cost: { money: { cost /* صافٍ */, profit } }`؛ والمرتجع
  بيومه (الأيّام والأشهر بيومه، والباقي بمفتاح فاتورته). والطيور: البائع والشهر كالفواتير، والمخزن بالموقع، والنوع مفتاح واحد «دجاج لحم حيّ».
- `private.money_sales`: الإيراد والكلفة صافيان بعد مرتجع المدّة، ومفتاح `returns: { count, amount, cost }` (فيتبعه `month_summary` و`money_overview`).
- `private.entry_detail`: قيد المرتجع `{ type: 'sale_return', doc_id, doc_no, status, returned_on, sale: { id, doc_no }, warehouse, lines, total, refunded }`،
  وقيد الردّ `{ type: 'sale_refund', doc_id, doc_no, account, leg_no }`.
- `private.cash_class`: `party_payout` بمستند `sale_return` ← `sale_refund` (بعد `cash_sale` في الترتيب).
- `private.stock_doc_label` (`sale_return` ← رقم SR) و`private.stock_doc_memo` («مرتجع من س (الفاتورة MS-…)»)، و`item_ledger` رأس `sale_return`
  (الجهة والملاحظة والسبب) ومفتاح `of_sale: { id, doc_no }`.

### الثوابت
- `verify_sale_returns` (جديد): الشكل (السطر من فاتورة الرأس، والمبالغ بالمساعد من لقطته، والمجموع = total)، والحدود (مجموع المرحَّل ≤ السطر، ويساويه
  بالضبط بالكمية والصافي والكلفة حين يُرجَع كلّه، ولا مرتجع مرحَّل على فاتورة ملغاة)، والحركات والدفعات (دفعة واحدة لكلّ سطر بمصدره وترتيبه وانتهائه،
  وحركة أصلية بكميته وكلفته، والملغى معكوس مرّة)، والقيود والسيقان والصناديق (كـ`sale_entries`)، واليتامى (`sale_return` في القيود والصناديق والحركات
  والدفعات)، والأرقام (SR بلا فجوة)، والتصحيح (القديمة ملغاة، والاثنتان موجودتان، ومرّة لكلّ منهما).
- `verify_sales`: قيود النقديّ من مرتجع فاتورته مقبولة؛ `verify_ledger`: `party_payout` بقيد `sale_return` من مستنده (يُعاد تعريفها من 0010)؛
  `verify_stock`: الداخل يزيد كلفة المرتجعات المرحَّلة (حفظ القيمة).

### الفحوص (`supabase/tests/sale-returns.test.mjs`، بادئة معرّفات وهواتف جديدة تُفحص على الملفّات كلّها)
- كلّ قاعدة بشاهد يفشل قبلها: جزئيّ ثمّ الباقي بالضبط (مبالغ وكلف بكسور)، ومرتجعان على سطر وإلغاء الأوّل ثمّ ثالث، والردّ بساقين، والنقديّ، والتوزيع
  (فاتورته أوّلاً ثمّ الأقدم، والفائض رصيد)، و`stale_return`، والمؤرشف، والأيّام السبعة وقبل البيع، والإلغاء بعد سحبٍ من دفعة الرجوع (`lot_consumed`)
  وبعد جرد، و`void_sale` بمرتجع، والتصحيح (نجاحه، ورفضه بنقص يُبقي القديمة، والنقديّ، وتغيير الجهة)، والإعادة بالمرجع، والتزامن بجلستين (مرتجعان على
  السطر نفسه، ومرتجع وإلغاء الفاتورة، وتصحيح وبيع)، والتقارير والقرّاء والثوابت، والطفرات (كلّ طفرة تكسر قاعدة فعلاً)، ومشغّل التراجع.
- العيّنات الحقيقية `SALES_RETURNS_SAMPLES_OUT=1` ← `scripts/tests/fixtures/sales-0046.json` (كلّ قارئ وكاتب جديد أو متغيّر بحالاته).

## ب. الشاشات
- **صفحة الفاتورة:** زرّ «مرتجع» (بعلم `can_return`) يفتح نافذة: لكلّ سطر المباع والمُرجَع وما بقي وخانة الكمية بوحدته و«الكلّ»، والمبلغ بالمرآة؛ والمال:
  «يُطرح من دين الزبون» أو «يُردّ نقداً» (صندوق ومبلغ، وجزءٌ ممكن)، والنقديّ يُردّ كلّه؛ والتاريخ والملاحظة؛ و`ConfirmDialog` يسمّي ما يرجع للمخزن وما
  يُطرح وما يُردّ. ومرتجعات الفاتورة بروابطها، و«⋯» فيها «صحّح الفاتورة» و«ألغِ الفاتورة»، وجملة `has_returns`، و«تصحيح للفاتورة …»/«صُحّحت بالفاتورة …».
- **صفحة المرتجع `/sales/returns/:id`:** بطاقة إيصال (الرقم والتاريخ والزبون والفاتورة والسطور والمبالغ وأين ذهب ما طُرح)، وواتساب وPDF كالفاتورة، و«⋯ ألغِ
  المرتجع» بسبب.
- **التصحيح:** «صحّح الفاتورة» يفتح `/sales/new?correct=<id>` بالسلّة منسوخة (المخزن والزبون والوحدات والكميات **والأسعار كما بيعت** والخصمان والملاحظة
  والتاريخ إن سمحت به الأيّام السبعة)، وشريط «تصحيح الفاتورة …: تُلغى حين تُحفظ هذه»، والدفع: النقديّ «نقداً كلّه»، وللزبون باسمه بلا ساق («ما دُفع للقديمة
  يبقى له ويُسدِّد أقدم ديونه أوّلاً»)؛ والحفظ بـ`correct_sale`، والطلب المعلّق يحمل التصحيح.
- **قائمة المبيعات:** «المرتجعات» عرضٌ بجانب الفواتير، والمجاميع بالمرتجع والصافي؛ والتقارير بأزرار: الزبون، المادّة، اليوم، البائع، المخزن، النوع، الشهر،
  وأعمدة: المبيعات، الخصم، المرتجع، الصافي، الكلفة، الربح.
- **ما يقرأ الأنواع:** `LEDGER_KINDS` و`ItemLedger` (`sale_return`)، و`SOURCE_KINDS` في `inventory.ts` (يزيد `conversion` و`flock_return` — **خلل قائم
  بالإنتاج**: وجبة «تحويل» فيها رصيد تكسر «تفاصيل المادّة» وصفحة الصرف — و`sale_return`)، و`DETAIL_TYPES` (`sale_return`/`sale_refund`) ونصوص الكشف،
  و`MONEY_CLASSES` (`sale_refund`)، والتقرير المكتوب يذكر المرتجع إن وُجد.
- القرّاء الجديدة في `KEPT_READERS` (`sale_return_detail`)، والنوافذ «تُقرأ قبل الحفظ» (`copiedForm`)، ولا صنف Tailwind جديد، والسقوف بلا رفع.
- **الفحوص:** DOM حقيقي لكلّ نافذة وصفحة، ودمجٌ يمرّر `sales-0046.json` الحقيقية بالمحلّلات الحقيقية (وكلّ نوع في قيود القاعدة يُقرأ: فحص يشتقّ القوائم
  من قيود `stock_lots`/`stock_moves`/`cash_class`).

## ج. قرارات بلا سؤال (داخل الخطوط الحمر) وأسئلة للمالك في التقرير
- ما طُرح بالمرتجع يذهب لفاتورته أوّلاً ثمّ الأقدم (سابقة مرتجع المورّد 0010)؛ FOUNDATION 27 حرفاً: الرصيد السابق ثمّ الأقدم. **سؤال للمالك.**
- الردّ النقديّ للزبون باسمه اختياريّ وبأيّ مبلغ حتى قيمة المرتجع، ولو كان عليه دين. **سؤال للمالك** (البديل: لا ردّ إلّا بعد طرح دين الفاتورة).
- مادّة أو مخزن مؤرشف يرفضان المرتجع (حركة جديدة) حتى يُعادا من الأرشيف.
- التصحيح بمعاملة واحدة (لا «ألغِ ثمّ افتح نسخة» بخطوتين)، والأسعار المنسوخة كما بيعت.
