# عقد شاشات 0046 — المرتجع والتصحيح وتقارير المبيعات (الجزء «ب» من `contract-0046.md`)

وكيلان على هذا العقد، كلٌّ في شجرته، ثمّ الدمج بعيّنات القاعدة الحقيقية. **القاعدة و`src/lib/repo` مبنيّة ومجمّدة**: لا يغيّر وكيلٌ ملفّاً في
`src/lib/repo` ولا `src/domain` ولا `supabase/`؛ ما ينقصه يُقال في التسليم. الأجوبة الحقيقية لكلّ قارئ وكاتب جديد أو متغيّر بحالاته في
`scripts/tests/fixtures/sales-0046.json` (من `supabase/tests/sale-returns.test.mjs` بـ`SALES_RETURNS_SAMPLES_OUT=1`)، ومرّت كلّها بالمحلّلات
الحقيقية في `scripts/tests/sales-returns-parsers.test.mjs`.

## الواجهة المتاحة (مبنيّة)

- `src/lib/repo/sales.ts`:
  - `loadSaleInvoice(id)` ← `SaleInvoice` يزيد: `returns: InvoiceReturnRef[]` (`{id, docNo, returnedOn, status, total, refunded}`، والملغى بعلامته)،
    `returnedTotal`، `canReturn`، `returnBlock: ReturnBlock | null` (`RETURN_BLOCKS`: `forbidden`، `out_of_scope`، `period_locked`،
    `already_void`، `warehouse_archived`، `nothing_left`، `item_archived` — الأخير: كلّ ما بقي من موادّ مؤرشفة)، `corrects`/`correctedBy`
    (`DocRef {id, docNo}` أو null)؛ و`voidBlock` قد يكون `has_returns`. ولكلّ سطر (`InvoiceLine`): `unitId` (null لوحدة الأساس)، `factor` (ستّ مراتب)، `itemArchived`،
    `returnedUnitQty`، `returnedQtyBase`، `returnedAmount`، `left: ReturnLeft {unitQty, qtyBase, net, cost|null}`.
  - `recordSaleReturn(request: SaleReturnRequest)` ← `SaleReturn` (`detail` null)؛ الطلب: `clientRef`، `returnId`، `saleId`، `returnedOn`،
    `lines: [{id, saleLineId, qty /* بوحدة السطر */, amount /* المرآة */}]`، `refunds: [{id, cashAccountId, amount}]` (0..5، صناديق مختلفة)، `note`.
  - `loadSaleReturn(id)` ← `SaleReturn` بـ`detail: {note, postedAt, postedByName, voidedAt, voidedByName, voidReason, canVoid, voidBlock, applied[],
    leftCredit}`؛ `applied[]`: `{kind, docKind, docId, docNo, onDate, amount}` (أين ذهب ما طُرح: الفاتورة أوّلاً ثمّ الأقدم).
    `voidBlock`: `forbidden`، `out_of_scope`، `period_locked`، `already_void`، `lot_consumed`، `count_superseded`.
  - `voidSaleReturn(clientRef, returnId, reason)` ← `VoidedSaleReturn {id, docNo, status:'void', saleId, voidedOn, refundBack, refundKept}`.
  - `sendSale(request)`: `request.correct` (`SaleCorrection {oldSaleId, oldDocNo, reason|null}`) ← `correct_sale`، وإلّا `record_sale_v2`؛
    و`correctSale(...)` ← `CorrectedSale {old: DocRef, sale: RecordedInvoice}`. والطلب المعلَّق (`PendingSale`) يحمل `correct` ويُتحقَّق منه.
- `src/domain/saleReturn.ts`: `splitReturn(unitQty, factor, left, wholeBase)` ← `{ok:true, qtyBase, amount, cost, rest}` أو
  `{ok:false, reason: 'not_positive'|'exceeds'|'too_small'|'not_whole'}` (مرآة `private.sale_return_split`، والخادم يقارن `stale_return`).
  و`wholeBase` = وحدة الأساس قطعة (`baseUnit === 'pc'`).
- `src/lib/repo/purchases.ts` (و`loadSales`/`loadSalesReport` في `birdSales.ts` كما تستعملها الصفحة): `SalesOverview.totals.returns`
  (`{count, voided, amount, refunded, cost}` أو null قبل 0046) و`totals.net` (`{revenue, cost}`)، و`returns: SaleReturnRow[]` و`returnsMore`؛ ولكلّ
  فاتورة `returned` و`hasReturns`. و`SALES_GROUPS` سبعة (`party`، `item`، `day`، `seller`، `warehouse`، `kind`، `month`)، ولكلّ صفّ وللمجموع
  `parts: {sales, returns, discount} | null` (و`revenue` صافٍ = sales − returns، وقد يكون سالباً ليوم مرتجعٍ بلا بيع). وتسمية `kind` رمزه.
- `src/pages/sales/saleParts.tsx`: `returnPagePath(id)` = `/sales/returns/<id>`، و`newSalePath({correct, back})` = `/sales/new?correct=<id>&back=…`.
- مكتملة قبل الوكيلين: `KEPT_READERS` فيه `sale_return_detail`؛ و`LEDGER_KINDS` و`SOURCE_KINDS` و`MONEY_CLASSES` و`DETAIL_TYPES` ونصوص الكشف
  وحركة الأموال ودفتر المادّة وبطاقة الوجبة تقرأ `sale_return`/`sale_refund`.

## الوكيل «أ»: صفحة الفاتورة، ونافذة المرتجع، وصفحة المرتجع

يملك: `src/pages/sales/SaleDocPage.tsx`، و`SaleReturnDialog.tsx` (جديد)، و`SaleReturnPage.tsx` (جديد)، و`SaleVoidDialog.tsx`،
و`docKit.tsx`، و`doc.css`، و`src/pages/inventory/StockRoutes.tsx` (المسارات وحدها)، وفحص `scripts/tests/sales-returns-doc.test.mjs` (جديد)،
وإضافاته في فحوص الحرّاس المشتركة إن طلبتها (`copied-forms` وما يعدّ الصفحات).

1. **صفحة الفاتورة:** زرّ «مرتجع» حين `canReturn`؛ وحين لا يُرجَع منها جملةٌ لسببها (`returnBlock`) إلّا `forbidden` و`already_void` (الشريحة تقول
   الملغاة): خارج النطاق، والفترة مقفلة، والمخزن مؤرشف («أعِده من الأرشيف ليُرجَع إليه»)، ورجع كلّ ما فيها، وموادّها الباقية مؤرشفة. وفي الإيصال
   «المُرجَع» حين `returnedTotal > 0`. و«المرتجعات» قائمة بروابطها (رقم ويوم ومبلغ وما رُدّ، والملغى بعلامته). وفي «⋯»: «صحّح الفاتورة»
   (`newSalePath({correct: id, back: '/sales/'+id})`) حين تُلغى (`canVoid`)، و«ألغِ الفاتورة» كما هي؛ و`voidBlock === 'has_returns'` جملةٌ تسمّي
   المرتجعات («ألغِ المرتجع أوّلاً ثمّ الفاتورة»). و«تصحيح للفاتورة …» (`corrects`) و«صُحّحت بالفاتورة …» (`correctedBy`) بروابطهما.
2. **نافذة المرتجع:** لكلّ سطر: المباع بوحدته، وما رجع، وما بقي، وخانة الكمية بوحدة السطر، و«الكلّ» (الباقي بوحدته)، والمبلغ من `splitReturn`
   حيّاً، وخطأ المرآة بالفصحى عند الخانة؛ والسطر بلا باقٍ أو مادّته مؤرشفة معطّل بجملته. والمال: الزبون باسمه «يُطرح من دين الزبون» (الافتراضي) أو
   «يُردّ نقداً» (صندوق ومبلغ، جزءٌ ممكن حتى مبلغ المرتجع، وحتى خمسة صناديق مختلفة)؛ والزبون النقديّ يُردّ له المبلغ كلّه (صندوق أو أكثر، المجموع =
   المرتجع). والتاريخ (افتراضيّه يوم الخادم، ولا قبل يوم البيع) والملاحظة. والحفظ بـ`ConfirmDialog` يسمّي ما يرجع للمخزن (المادّة والكمية) وما يُطرح
   وما يُردّ ومن أيّ صندوق. والنموذج «يُقرأ قبل الحفظ» (`copiedForm`) كنماذج المرحلة ٣، ولوحة المفاتيح بـ`formKeys`. والطلب الذي لا تُعرف نتيجته
   يُحفظ خارج المكوّن (sessionStorage بمفتاح المستخدم والمنشأة والفاتورة، والذاكرة إن تعذّر) وتعود النافذة مجمَّدة به وتُعيده بمرجعه (كـ`SaleVoidDialog`)؛
   والرفض الأكيد يعيد الخانات كما كُتبت؛ و`stale_return` يقرأ الفاتورة من جديد ويقول ذلك. وبعد الحفظ صفحة المرتجع.
3. **صفحة المرتجع `/sales/returns/:id`:** بطاقة إيصال بأسلوب الفاتورة (الرقم والحالة واليوم والزبون والفاتورة برابطها والمخزن، والسطور بـ`DataTable`:
   المادّة | الكمية بوحدتها | المبلغ، والكلفة لمن يراها)، والمجاميع (المرتجع، وما رُدّ نقداً ومن أيّ صندوق، وما طُرح من الدين)، و«أين ذهب ما طُرح»
   (`applied` بروابط مستنداتها، و`leftCredit` «بقي رصيداً للزبون»)؛ و«أرسل على واتساب» صورةً وPDF A5 كالفاتورة (الورقة بـ`data-capture`)؛ و«⋯ ألغِ
   المرتجع» بسببٍ إلزاميّ حين `canVoid`، وإلّا جملة `voidBlock` (سُحب من بضاعته تسمّي المستند، أو جردٌ بعده، أو الفترة، أو النطاق)؛ والنتيجة تقول
   ما رجع للصندوق (`refundBack`) وما بقي على الزبون (`refundKept`). والطلب المجهول كما في النافذة.
4. **المسارات:** `returns/:id` ← صفحة المرتجع، و`returns` ← `/sales?view=returns`، كلاهما قبل `:id`.

## الوكيل «ب»: التصحيح، وقائمة المبيعات وتقاريرها، والتقرير المكتوب

يملك: `src/pages/sales/SaleCheckout.tsx`، و`SellSheets.tsx`، و`sellKit.tsx`، و`sellModel.ts`، و`sellMemory.ts`، و`saleDraft.ts`، و`sell.css`،
و`SalesPage.tsx`، و`src/pages/reports/story/*`، وفحوص `scripts/tests/sales-correct.test.mjs` و`sales-returns-list.test.mjs` (جديدان)، وإضافاته في
فحوص الحرّاس المشتركة إن طلبتها.

1. **التصحيح `/sales/new?correct=<id>`:** يقرأ الفاتورة القديمة (`loadSaleInvoice`) وينسخ السلّة: المخزن والزبون والوحدات والكميات **والأسعار كما
   بيعت** وخصم السطر وخصم الفاتورة والملاحظة، والتاريخ إن سمحت به الأيّام السبعة وإلّا اليوم. وفاتورة لا تُصحَّح (ملغاة، أو `voidBlock` غير null،
   أو `correctedBy`) جملةٌ بسببها ورابطها بلا سلّة. وشريط «تصحيح الفاتورة …: تُلغى حين تُحفظ هذه» وسبب اختياريّ. والدفع: النقديّ «نقداً كلّه»، وللزبون
   باسمه كما في البيع (الافتراضي دين) وجملة «ما دُفع للقديمة يبقى له ويُسدِّد أقدم ديونه أوّلاً». والحفظ بـ`sendSale` بـ`correct`، والطلب المعلَّق
   يحمله ويعود مجمَّداً به. وسلّة التصحيح لا تكتب فوق «الفاتورة المفتوحة» على الجهاز (مسوّدة البيع العاديّ). وبعد الحفظ `?done=1` للجديدة بجملة
   «صُحّحت الفاتورة … بهذه».
2. **قائمة المبيعات:** `view=returns` عرضٌ بجانب الفواتير (`overview.returns` بـ`DataTable`: اليوم | الرقم | الزبون | الفاتورة | المبلغ | ما رُدّ |
   الحالة، والصفّ كلّه يفتح `returnPagePath`، و`returnsMore` جملته)، والعرض ورابطه حين `totals.returns !== null` وحده. والمجاميع: «المرتجع» (العدد
   والمبلغ وما رُدّ) و«الصافي بعد المرتجع» (والكلفة والربح الصافيان لمن يراها). والتقارير بأزرار السبعة (الأربعة الجديدة حين `totals.returns !== null`)،
   والأعمدة: الاسم | الفواتير | الكمية (للمادّة) | المبيعات | الخصم | المرتجع | الصافي | الكلفة | الربح (من `parts` و`cost`؛ وبلا `parts` كما كانت)،
   وتسمية `kind` بالعربية من تسميات أنواع الموادّ القائمة، والشهر `YYYY-MM` باسمه، والبائع باسمه.
3. **التقرير المكتوب:** حين في المدّة مرتجع جملةٌ به (العدد والمبلغ وما رُدّ نقداً)، والإيراد صافٍ بعده؛ وبلا مرتجع كما كان.

## بعد مراجعة القاعدة (2026-12-11)

ما تغيّر في الواجهة المتاحة بإصلاح ملاحظات القاعدة (DECISIONS «مراجعة القاعدة»)، ويصل بالتزامٍ يُدمج في شجرة الوكيل:

- **«أ»، صفحة الفاتورة:** `voidBlock` للفاتورة قد يكون أيضاً `lot_consumed` (صُحّح سعر شراءٍ سُحب منه: «صُحّح سعر شراءٍ سُحبت منه هذه الفاتورة بعد
  البيع، فلا تُلغى ولا تُصحَّح…») و`count_superseded` (جردٌ معتمد بعدها). جملة لكلّ منهما كجملة `has_returns`، وزرّا «صحّح» و«ألغِ» لا يظهران.
- **«أ»، نافذة المرتجع:** `SaleReturnLineInput.left?: Milli` — النافذة ترسل `left: line.left.unitQty` (الباقي الذي رأته)، فيُرفض `stale_return`
  إن تغيّر الباقي بالكمية أيضاً؛ ومعالجة `stale_return` كما هي (تقرأ الفاتورة من جديد وتقول ذلك).
- **«أ»، صفحة المرتجع:** لكلّ ساق ردّ `reversed: boolean` (أُلغيت دفعتها من كشف الزبون): تبقى في الجدول بعلامة «أُلغيت من كشف الزبون» ولا تُعدّ؛
  و`refunded`/`credited` من الخادم حيّةٌ أصلاً (السيقان الحيّة وحدها).
- **«ب»، التصحيح:** رفضان جديدان من `correct_sale`: `paid_party_change` (الفاتورة القديمة مدفوع منها والزبون يتغيّر) — شاشة التصحيح تقفل اختيار
  الزبون حين `paid > 0` في الفاتورة القديمة بجملة («دُفع … من هذه الفاتورة عند البيع، فتُصحَّح للزبون نفسه؛ لتغيير الزبون ألغِ الدفعة من كشفه أوّلاً»)،
  والرفض نفسه يُعرض بتلميح الخادم إن وصل؛ و`id_conflict` عند إعادة طلبٍ مجمَّد بعد أن أُلغيت الفاتورة الجديدة أو صُحّحت: التلميح يسمّي الفاتورتين،
  والشاشة تُفرغ الطلب المجمَّد وتعرض التلميح برابط الفاتورة القديمة.
- **بعد مراجعة الشاشات (2026-12-11):** `SaleInvoice.returnCredit` و`SaleRowMoney.returnCredit` (ما طرحته المرتجعات من دين الفاتورة): «المدفوع» في
  صفحة الفاتورة = `total − open − returnCredit`، وشريط الدفع جزءٌ ثالث «طُرح بالمرتجع» (`data-action="sale-credited"`)، وحالةٌ جديدة «سُوّيت بمرتجع»
  (`returned`) لفاتورة لا باقي عليها ولم يُدفع منها شيء، و«لا باقي عليها» بدل «مدفوعة كلّها» حين طُرح منها شيء. و`SaleReturnExtra.voidDoc`
  (`{kind, id, label}` أو null): جملة `lot_consumed` في صفحة المرتجع تسمّي المستند برابط صفحته (`docPage`) أو بلا رابط لنوعٍ لا صفحة له، وتصحيح
  السعر بجملته («على بضاعته الراجعة …»)، والجملة العامّة حين لا يصل.

## للوكيلين

- الخطوط الحمر في `CLAUDE.md` كلّها: `t(key, "النص")` بالفصحى، والأرقام من `format.ts`، والجداول `DataTable`، و`ConfirmDialog` لا `window.confirm`،
  ولا صنف Tailwind جديد (ui-guard)، والمفاتيح ببادئة الوكيل (`sales.return.*` و`sales.doc.*` لـ«أ»، و`sales.correct.*` و`saleslist.*` و`story.*` لـ«ب»)،
  والرقم والرمز بـ`<bdi dir="ltr">`.
- **الفحوص:** react-dom الحقيقي على `scripts/tests/dom.mjs`، والمسارات الحقيقية (`SalesRoutes`)، و`src/lib/repo` الحقيقي على core بديل يجيب
  بعيّنات `sales-0046.json` (نموذجه `scripts/tests/sales-ux-doc.test.mjs`)؛ وكلّ خطوة تفشل على الالتزام الذي بدأ منه الوكيل (يُثبت بتشغيلها عليه).
- قبل التسليم: `npm run lint` و`npm run build` (التثبيت المسبق بلا رفع سقف؛ و`lint` يفشل وحده بفجوة رقم 0045 في migration-guard: هجرة جلسة
  أخرى لم تُدمج، ولا يُصلح هنا)، وحزمة الشاشات (`node scripts/tests/run.mjs`) كاملة.
- شجرة الوكيل: `node_modules` يُربط مدخلاً مدخلاً من الشجرة الأصلية بلا `.tmp`، والتزامٌ في الشجرة بلا دفع، والتسليم يسمّي الملفّات والفحوص
  وما لم يُبنَ ولماذا.
