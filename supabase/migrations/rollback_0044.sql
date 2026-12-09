-- rollback_0044 — تراجع «أقسام الحسابات كورقة المالك» (0044_account_sections؛ مشغّل التراجع بالحزمة FOUNDATION ٨٢٠، ٨٧٦): يرجّع private.post_receipt_core
--   كما في 0017 وpublic.verify_stock كما في 0029 وprivate.delete_hall_blocks وpublic.delete_hall كما في 0039 وpublic.delete_flock كما في 0042 حرفاً بحرف (md5 نفسه بالكتالوج)، وقيد doc_counters_kind_check كما في 0029 (بلا UR وUP)؛ ويُسقط المحفّزات
--   الخمسة على الموجود (party_entries_account وflock_day_eggs_out_accounts وflocks_void_egg_sales وreceipts_account_void وparties_usd_archive)، ثمّ
--   الكتّاب التسعة والقرّاء الخمسة وverify_account_sections ومساعداتها (ومنها ما يأخذ صفّ جدول جديد، فقبل الجداول)، ثمّ الجداول السبعة (بسياساتها
--   ومحفّزاتها وفهارسها) من الفرع إلى الأصل، ثمّ عمود flock_day_eggs_out.account_eggs بقيده.
-- **طريق رفض (الكتلة الأولى أدناه):** ما لا يحمله النموذج القديم يوقف التراجع بصوت بلا أن يغيّر شيئاً، بفرع لكلّ حقيقة مستقلّة تُزرع وحدها:
--   • سطر حسابات (حيّ أو ملغى أو «باقٍ» بلا سعر، بقاعات أو بلاها): السطر وعدده وسعره لا مكان لهما في القديم، وقيده يبقى بلا مستند يقرؤه. وaccount_eggs > 0
--     لا يكون إلّا من سطر حيّ بقاعات (الثابت eggs_out_accounts)، والسطور لا تُحذف، فهذا الفرع يحرسه.
--   • نقل بين حسابين (حيّ أو ملغى): رقمه OF وقيداه لا يقرؤهما القديم مستنداً.
--   • حساب بالدولار: ومعه كلّ ما بالدولار (قيوده وصندوقه وحركاته وعدّاد UR وUP)، فلا قيد ولا صندوق ولا عدّاد دولار بلا حساب دولار (السجلّ يُضاف ولا يُحذف).
--   • حساب دينار فُتح بلا قيد (open_account): الإعادة تملأ السجلّ من party_entries وحدها، فيضيع الحساب من قائمة قسمه.
--   والسجلّ المشتقّ من قيود الدينار (المحفّز والملء) لا يوقفه: الإعادة تملؤه كما كان.
-- تنعاد بأمان: الكتلة الأولى تخرج إن لم يبقَ السجلّ، وcreate or replace، وdrop if exists، وقيد العدّاد يُرجَع حين يحوي UR وحده (not valid إن بقي صفّ
--   UR أو UP بلا الكتلة الأولى، كنمط 0029).

set lock_timeout = '5s';

-- ٠) طريق الرفض. الجداول تُقفل قبل العدّ ولحدّ نهاية المعاملة (درس WP4): كتابة بلحظة التراجع تنتظر أو تُعدّ.
do $$
declare
  v_lines bigint;
  v_transfers bigint;
  v_usd bigint;
  v_opened bigint;
begin
  if to_regclass('public.party_accounts') is null then
    return;
  end if;
  execute 'lock table public.party_accounts, public.fx_entries, public.fx_boxes, public.fx_box_moves, public.account_lines, public.account_line_halls, '
    || 'public.account_transfers, public.party_entries, public.flock_day_eggs_out in access exclusive mode';
  execute 'select count(*) from public.account_lines' into v_lines;
  execute 'select count(*) from public.account_transfers' into v_transfers;
  execute 'select count(*) from public.party_accounts a where a.currency = ''USD''' into v_usd;
  execute 'select count(*) from public.party_accounts a where a.currency = ''IQD'' and not exists (select 1 from public.party_entries e '
    || 'where e.org_id = a.org_id and e.party_id = a.party_id and e.book_id = a.book_id)' into v_opened;
  -- الأعداد بعد نقطتين لا قبل المعدود (مراجعة 0036 R3).
  if v_lines > 0 then
    raise exception 'rollback_blocked' using hint = format('سطور الحسابات المسجّلة بعد الهجرة، ومعها الملغاة والباقية بلا سعر: %s، والتراجع يمسحها. لا تراجع لـ0044 بعد استعمالها.', v_lines);
  end if;
  if v_transfers > 0 then
    raise exception 'rollback_blocked' using hint = format('النقل بين الحسابات المسجّل بعد الهجرة، ومعه الملغى: %s، والتراجع يمسحه. لا تراجع لـ0044 بعد استعماله.', v_transfers);
  end if;
  if v_usd > 0 then
    raise exception 'rollback_blocked' using hint = format('حسابات الدولار المفتوحة بعد الهجرة، ومعها قيودها وصندوقها: %s، والتراجع يمسحها. لا تراجع لـ0044 بعد استعمالها.', v_usd);
  end if;
  if v_opened > 0 then
    raise exception 'rollback_blocked' using hint = format('حسابات الدينار المفتوحة بلا قيد: %s، والتراجع يمسحها. لا تراجع لـ0044 بعد استعمالها.', v_opened);
  end if;
end
$$;

-- ١) الأجسام القديمة حرفاً.
-- private.post_receipt_core كما في 0017_simple_purchase.sql.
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
  if v_net > 0 then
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

-- public.verify_stock كما في 0029_bird_sales_close.sql.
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
    where r.posted_at is not null and (s.n <> (t.net > 0)::int or s.good <> s.n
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

-- private.delete_hall_blocks كما في 0039_delete_hall.sql.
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

-- public.delete_hall كما في 0039_delete_hall.sql.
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

-- public.delete_flock كما في 0042_eggs_register.sql.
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

-- ٢) المحفّزات على الجداول القائمة (ودوالّها مع المساعدات بعدها).
drop trigger if exists party_entries_account on public.party_entries;
drop trigger if exists flock_day_eggs_out_accounts on public.flock_day_eggs_out;
drop trigger if exists flocks_void_egg_sales on public.flocks;
drop trigger if exists receipts_account_void on public.receipts;
drop trigger if exists parties_usd_archive on public.parties;

-- ٣) الكتّاب والقرّاء والثابت، ثمّ المساعدات ودوالّ المحفّزات (ما يأخذ صفّ جدول جديد قبل جدوله).
drop function if exists public.open_account(uuid, uuid, text, text);
drop function if exists public.record_account_line(uuid, uuid, uuid, text, integer, date, numeric, text, numeric, numeric, numeric, uuid, boolean, uuid, jsonb, text, uuid, uuid, text);
drop function if exists public.price_account_line(uuid, uuid, integer, numeric, numeric);
drop function if exists public.void_account_line(uuid, uuid, text);
drop function if exists public.record_account_transfer(uuid, uuid, uuid, text, uuid, text, numeric, date, text, text);
drop function if exists public.void_account_transfer(uuid, uuid, text);
drop function if exists public.record_fx_payment(uuid, uuid, uuid, text, integer, numeric, date, numeric);
drop function if exists public.record_fx_opening(uuid, uuid, uuid, text, numeric, date);
drop function if exists public.void_fx_entry(uuid, uuid, text);
drop function if exists public.account_sections();
drop function if exists public.section_accounts(text, text);
drop function if exists public.account_sheet(uuid, text, date);
drop function if exists public.account_form_options(text, date);
drop function if exists public.fx_box_statement(date, date);
drop function if exists public.verify_account_sections();
drop function if exists private.sheet_rows(uuid, uuid, text, date, text);
drop function if exists private.sheet_summary(uuid, uuid, text);
drop function if exists private.account_totals(uuid, text, uuid[]);
drop function if exists private.section_summary(text);
drop function if exists private.account_balance(uuid, uuid, text);
drop function if exists private.account_currency(uuid, uuid);
drop function if exists private.account_price_on(date);
drop function if exists private.accounts_reader();
drop function if exists private.check_rate(numeric);
drop function if exists private.check_account_amount(numeric, text);
drop function if exists private.section_book(text);
drop function if exists private.book_section(uuid);
drop function if exists private.account_section_defs();
drop function if exists private.acct_money(numeric, text);
drop function if exists private.acct_num(numeric);
drop function if exists private.acct_qty(numeric, text);
drop function if exists private.bag_kg();
drop function if exists private.fx_box_json(uuid);
drop function if exists private.fx_box();
drop function if exists private.party_entries_account();
drop function if exists private.flock_day_eggs_out_accounts();
drop function if exists private.flocks_void_egg_sales();
drop function if exists private.receipts_account_void();
drop function if exists private.parties_usd_archive();
do $$
begin
  -- الدوالّ التي تأخذ صفّ جدول جديد تُسقط ما دام جدولها باقياً (بلاه لا نوع يُسمّى به التوقيع، والإعادة تجد الجدول ساقطاً).
  if to_regclass('public.account_lines') is not null then
    execute 'drop function if exists private.account_line_json(public.account_lines)';
  end if;
  if to_regclass('public.account_transfers') is not null then
    execute 'drop function if exists private.account_transfer_json(public.account_transfers)';
  end if;
  if to_regclass('public.fx_entries') is not null then
    execute 'drop function if exists private.fx_entry_json(public.fx_entries)';
  end if;
end
$$;

-- ٤) الجداول السبعة من الفرع إلى الأصل (سياساتها ومحفّزاتها وفهارسها معها)، ثمّ دوالّ محفّزاتها.
drop table if exists public.account_line_halls;
drop table if exists public.account_lines;
drop table if exists public.account_transfers;
drop table if exists public.fx_box_moves;
drop table if exists public.fx_entries;
drop table if exists public.fx_boxes;
drop table if exists public.party_accounts;
drop function if exists private.fx_entries_account();
drop function if exists private.fx_entries_check();
drop function if exists private.fx_entries_seq();
drop function if exists private.fx_box_moves_seq();
drop function if exists private.fx_box_moves_check();

-- ٥) عمود ما جاء من الحسابات في تسويق اليوم، بقيده.
alter table public.flock_day_eggs_out drop constraint if exists flock_day_eggs_out_account_eggs_check;
alter table public.flock_day_eggs_out drop column if exists account_eggs;

-- ٦) قيد العدّاد كما في 0029 (بلا UR وUP)، بنمط 0029: not valid إن بقي صفّ منهما (الكتلة الأولى تمنعه، فلا يبقى إلّا بلاها).
do $$
begin
  if exists (select 1 from pg_constraint where conname = 'doc_counters_kind_check' and conrelid = 'public.doc_counters'::regclass
    and pg_get_constraintdef(oid) like '%''UR''%') then
    alter table public.doc_counters drop constraint doc_counters_kind_check;
    if exists (select 1 from public.doc_counters c where c.kind in ('UR', 'UP')) then
      alter table public.doc_counters add constraint doc_counters_kind_check
        check (kind in ('PU', 'RT', 'TR', 'CT', 'SU', 'RC', 'PY', 'OF', 'PD', 'FI', 'CV', 'FD', 'MD', 'MS', 'WT', 'BR', 'FR')) not valid;
    else
      alter table public.doc_counters add constraint doc_counters_kind_check
        check (kind in ('PU', 'RT', 'TR', 'CT', 'SU', 'RC', 'PY', 'OF', 'PD', 'FI', 'CV', 'FD', 'MD', 'MS', 'WT', 'BR', 'FR'));
    end if;
  end if;
end
$$;
