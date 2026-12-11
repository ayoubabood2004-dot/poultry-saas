-- rollback_0046 — تراجع «المرتجع والتصحيح وتقارير المبيعات» (0046_sales_returns؛ مشغّل التراجع بالحزمة FOUNDATION ٨٢٠، ٨٧٦): يرجّع الدوالّ السبع عشرة
--   بآخر أجسامها قبل الهجرة حرفاً بحرف (md5 نفسه بالكتالوج): void_sale وsale_void_block وsale_more وsales_overview وsales_report وentry_detail وverify_sales
--   كما في 0033، وbird_sales_groups وmoney_sales وcash_class وstock_doc_label كما في 0029، وcash_class_rank وmoney_moves كما في 0024، وstock_doc_memo
--   وitem_ledger كما في 0041، وverify_ledger كما في 0010، وverify_stock كما في 0044، وday_balance كما في 0022 وday_balance_sections كما في 0043؛
--   ثمّ يُسقط الكتّاب الثلاثة (record_sale_return وvoid_sale_return وcorrect_sale) والقارئ sale_return_detail والثابت verify_sale_returns
--   ومساعداتها السبع، وسياسة نطاق سجلّ التدقيق audit_log_sale_return_scope، والجداول
--   الأربعة (بسياساتها ومحفّزاتها وفهارسها) من الفرع إلى الأصل؛ ويرجّع قيود القوائم الثلاثة كما كانت: stock_moves_doc_kind_check وstock_lots_source_kind_check
--   كما في 0029 (بلا sale_return)، وdoc_counters_kind_check كما في 0044 (بلا SR).
-- **طريق رفض (الكتلة الأولى أدناه):** ما لا يحمله النموذج القديم يوقف التراجع بصوت بلا أن يغيّر شيئاً، بفرع لكلّ حقيقة مستقلّة تُزرع وحدها:
--   • مرتجع بيع (حيّ أو ملغى): رقمه SR وقيده وحركات مخزونه وصناديقه ودفعات رجوعه لا يقرؤها القديم مستنداً، ولا يُلغى بجسمه.
--   • تصحيح فاتورة: الفاتورتان تبقيان (القديمة ملغاة بسبب التصحيح والجديدة حيّة)، والربط بينهما يضيع ولا تملؤه الإعادة.
--   • أثر بلا مرتجعه ولا تصحيحه (صفّ حُذف يدويّاً فبقي في سجلّ التدقيق، أو عدّاد SR، أو قيد أو حركة أو دفعة sale_return): القديم لا يقرؤه، وقيود القوائم
--     القديمة لا تقبله.
-- تنعاد بأمان: الكتلة الأولى تخرج إن لم يبقَ جدول المرتجع، وcreate or replace، وdrop if exists، وكلّ قيد قائمة يُرجَع حين يحوي الجديد وحده (not valid
--   إن بقي صفّ منه بلا الكتلة الأولى، كنمط 0029).

set lock_timeout = '5s';

-- ٠) طريق الرفض. الجداول تُقفل قبل العدّ ولحدّ نهاية المعاملة (درس WP4): مرتجع أو تصحيح يُكتب بلحظة التراجع ينتظر أو يُعدّ.
do $$
declare
  v_returns bigint;
  v_corrections bigint;
  v_traces bigint;
begin
  if to_regclass('public.sales_returns') is null then
    return;
  end if;
  execute 'lock table public.sales_returns, public.sales_return_lines, public.sales_return_refunds, public.sale_corrections in access exclusive mode';
  execute 'select count(*) from public.sales_returns' into v_returns;
  execute 'select count(*) from public.sale_corrections' into v_corrections;
  execute 'select (select count(*) from public.sales_return_lines) + (select count(*) from public.sales_return_refunds)
      + (select count(*) from public.doc_counters c where c.kind = ''SR'')
      + (select count(*) from public.party_entries e where e.doc_kind = ''sale_return'')
      + (select count(*) from public.cash_moves m where m.doc_kind = ''sale_return'')
      + (select count(*) from public.stock_moves m where m.doc_kind = ''sale_return'')
      + (select count(*) from public.stock_lots l where l.source_kind = ''sale_return'')
      + (select count(*) from public.audit_log a where a.table_name in (''sales_returns'', ''sales_return_lines'', ''sales_return_refunds'', ''sale_corrections''))'
    into v_traces;
  -- الأعداد بعد نقطتين لا قبل المعدود (مراجعة 0036 R3).
  if v_returns > 0 then
    raise exception 'rollback_blocked' using hint = format('مرتجعات البيع المسجّلة بعد الهجرة، ومعها الملغاة: %s، وتشير إليها قيود الزبائن وحركات المخزون والصناديق، والتراجع يمسحها. لا تراجع لـ0046 بعد استعمالها.', v_returns);
  end if;
  if v_corrections > 0 then
    raise exception 'rollback_blocked' using hint = format('الفواتير المصحَّحة بفاتورة جديدة بعد الهجرة: %s، والتراجع يمسح الربط بين كلّ فاتورة وتصحيحها. لا تراجع لـ0046 بعد استعمالها.', v_corrections);
  end if;
  -- أثر بلا صفّ من الحقيقتين أعلاه (لا دالّة تحذف مرتجعاً أو تصحيحاً، فلا يكون إلّا بحذف يدويّ): القديم لا يقرؤه وقيود قوائمه لا تقبله.
  if v_returns + v_corrections = 0 and v_traces > 0 then
    raise exception 'rollback_blocked' using hint = format('آثار من جداول 0046 بلا مرتجعها ولا تصحيحها (سجلّ التدقيق أو عدّاد SR أو قيود وحركات ودفعات المرتجع): %s، والتراجع يُسقط ما يقرؤها. لا تراجع لـ0046 بعد استعمالها.', v_traces);
  end if;
end
$$;

-- ١) الأجسام القديمة حرفاً (create or replace لا يغيّر المنح)، قبل إسقاط ما تناديه الأجسام الجديدة.
-- public.void_sale كما في 0033_sales_invoice.sql.
create or replace function public.void_sale(p_sale_id uuid, p_reason text, p_client_ref uuid) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_fn constant text := 'void_sale';
  v_org uuid := public.auth_org();
  v_today date := public.app_today();
  v_cached jsonb;
  v_reason text;
  x public.sales_invoices;
  g public.sales_payments;
  w public.warehouses;
  mv public.stock_moves;
  v_items uuid[];
  v_rev uuid;
  v_back int := 0;
  v_kept numeric := 0;
  v_refunded numeric := 0;
  v_kept_ids uuid[] := '{}';
begin
  set local lock_timeout = '5s';
  perform private.require('void');
  v_cached := private.ref_claim(v_fn, p_client_ref, jsonb_build_object('id', p_sale_id, 'reason', p_reason));
  if v_cached is not null then
    return v_cached;
  end if;
  v_reason := private.check_reason(p_reason);
  select * into x from public.sales_invoices y where y.org_id = v_org and y.id = p_sale_id;
  if x.id is null then
    raise exception 'doc_not_found' using hint = 'هذا البيع غير موجود في منشأتك. حدّث الشاشة.';
  end if;
  w := private.stock_wh(x.warehouse_id, true);
  perform private.book_for_post(x.book_id);
  perform private.lock_sale_party(x.party_id, x.book_id, x.walk_in);
  perform private.check_void_date();
  select * into x from public.sales_invoices y where y.org_id = v_org and y.id = p_sale_id for update;
  if x.status = 'void' then
    raise exception 'already_void' using hint = format('البيع %s ملغى من قبل.', x.doc_no);
  end if;
  v_items := array(select distinct l.item_id from public.sales_lines l where l.org_id = v_org and l.sale_id = x.id order by 1);
  perform private.lock_masters(array[w.id], v_items, false);
  perform private.lock_balances(v_items, array_fill(w.id, array[cardinality(v_items)]));
  if x.walk_in then
    for g in select y.* from public.sales_payments y where y.org_id = v_org and y.sale_id = x.id order by y.cash_account_id loop
      perform private.lock_cash_account(g.cash_account_id, false);
    end loop;
  end if;
  for mv in
    select z.* from public.stock_moves z
    where z.org_id = v_org and z.doc_kind = 'sale' and z.doc_id = x.id and z.reverses_move_id is null
    order by z.seq
  loop
    perform private.apply_move(mv.lot_id, 'sale', x.id, mv.doc_line_id, -mv.qty, -mv.value, v_today, mv.id);
    v_back := v_back + 1;
  end loop;
  if x.walk_in then
    perform set_config('app.walk_in_sale', 'on', true);
  end if;
  if x.invoice_entry_id is not null then
    perform private.void_entry(x.invoice_entry_id, v_reason);
  end if;
  for g in select y.* from public.sales_payments y where y.org_id = v_org and y.sale_id = x.id order by y.leg_no loop
    continue when exists (select 1 from public.party_entries q where q.org_id = v_org and q.reverses_entry_id = g.payment_entry_id);
    if x.walk_in then
      v_rev := private.void_entry(g.payment_entry_id, v_reason);
      perform private.write_cash_move(g.cash_account_id, -g.amount, 'party_payment', 'sale', x.id, v_rev, v_today, g.cash_move_id, null);
      v_refunded := v_refunded + g.amount;
    else
      v_kept := v_kept + g.amount;
      v_kept_ids := v_kept_ids || g.payment_entry_id;
    end if;
  end loop;
  if x.walk_in then
    perform set_config('app.walk_in_sale', '', true);
  end if;
  update public.sales_invoices set status = 'void', voided_at = now(), voided_by = auth.uid(), void_reason = v_reason, version = version + 1
  where org_id = v_org and id = x.id;
  return private.ref_store(v_fn, p_client_ref, jsonb_build_object('id', x.id, 'doc_no', x.doc_no, 'status', 'void', 'voided_on', v_today,
    'reversed_moves', v_back, 'party_id', x.party_id, 'walk_in', x.walk_in, 'payment_entry_id', v_kept_ids[1], 'payment_entry_ids', to_jsonb(v_kept_ids),
    'money', jsonb_build_object('line_total', x.total::text, 'payment_kept', v_kept::text, 'payment_refunded', v_refunded::text)));
end
$$;

-- private.sale_void_block كما في 0033_sales_invoice.sql.
create or replace function private.sale_void_block(p_sale uuid) returns text
language sql stable security definer set search_path = public, pg_temp as $$
  select case
    when not public.can('void') then 'forbidden'
    when not public.in_scope_wh(s.warehouse_id) then 'out_of_scope'
    when not public.in_scope_book(s.book_id) then 'out_of_scope'
    when exists (select 1 from public.period_locks l where l.org_id = s.org_id and public.app_today() <= l.locked_through) then 'period_locked'
    when s.status = 'void' then 'already_void'
  end
  from public.sales_invoices s where s.org_id = public.auth_org() and s.id = p_sale
$$;

-- private.sale_more كما في 0033_sales_invoice.sql.
create or replace function private.sale_more(p_sale uuid) returns jsonb
language sql stable security definer set search_path = public, pg_temp as $$
  select jsonb_build_object('walk_in', s.walk_in, 'note', s.note, 'posted_at', s.posted_at, 'posted_by_name', private.member_name(s.posted_by),
    'lines_count', k.lines, 'total', s.total::text, 'discount_total', s.discount_total::text, 'invoice_discount', s.invoice_discount::text,
    'paid', g.paid::text, 'debt', case when s.status = 'void' then 0 else s.total - g.paid end::text, 'paid_at_sale', s.paid::text, 'open', v.open::text,
    'can_collect', s.status = 'posted' and not s.walk_in and v.open > 0 and public.can('payment.post') and public.in_scope_book(s.book_id),
    'invoice', jsonb_build_object('cost', jsonb_build_object('money', jsonb_build_object('cost', k.cost::text, 'profit', (s.total - k.cost)::text))),
    'lines', (select coalesce(jsonb_agg(jsonb_build_object('line_id', l.id, 'line_no', l.line_no, 'item_id', l.item_id, 'item_name', i.name, 'item_kind', i.kind,
        'base_unit', l.base_unit, 'qty_base', l.qty::text, 'unit_id', l.item_unit_id, 'unit_label', l.unit_label, 'unit_factor', l.unit_factor::text,
        'unit_qty', l.unit_qty::text, 'unit_price', l.unit_price_unit::text, 'base_unit_price', l.unit_price::text, 'gross_total', l.gross_total::text,
        'line_discount', l.line_discount::text, 'invoice_discount_share', l.invoice_discount_share::text, 'line_total', l.line_total::text,
        'cost', jsonb_build_object('money', jsonb_build_object('cost', c.cost::text, 'profit', (l.line_total - c.cost)::text)))
      order by l.line_no), '[]'::jsonb)
      from public.sales_lines l
      join public.items i on i.org_id = l.org_id and i.id = l.item_id
      left join public.sales_line_costs c on c.org_id = l.org_id and c.line_id = l.id
      where l.org_id = s.org_id and l.sale_id = s.id),
    'payments', (select coalesce(jsonb_agg(jsonb_build_object('leg_id', y.id, 'leg_no', y.leg_no, 'cash_account_id', y.cash_account_id, 'cash_account_name', a.name,
        'amount', y.amount::text, 'payment_entry_id', y.payment_entry_id,
        'refunded', exists (select 1 from public.party_entries r where r.org_id = y.org_id and r.reverses_entry_id = y.payment_entry_id))
      order by y.leg_no), '[]'::jsonb)
      from public.sales_payments y join public.cash_accounts a on a.org_id = y.org_id and a.id = y.cash_account_id
      where y.org_id = s.org_id and y.sale_id = s.id))
  from public.sales_invoices s
  cross join lateral (select count(*)::int as lines, coalesce(sum(c.cost), 0) as cost from public.sales_lines l
    left join public.sales_line_costs c on c.org_id = l.org_id and c.line_id = l.id where l.org_id = s.org_id and l.sale_id = s.id) as k
  cross join lateral private.sale_paid(s.id) as g
  cross join lateral (select case when s.status = 'void' then 0 else coalesce(private.entry_remaining(s.invoice_entry_id), 0) end as open) as v
  where s.org_id = public.auth_org() and s.id = p_sale
$$;

-- public.sales_overview كما في 0033_sales_invoice.sql.
create or replace function public.sales_overview(p_from date, p_to date) returns jsonb
language plpgsql stable security definer set search_path = public, pg_temp as $$
declare
  v_org uuid := public.auth_org();
  v_result jsonb;
begin
  perform private.require('read');
  if not public.can_see_sales() then
    raise exception 'forbidden' using hint = 'المبيعات لأدوار المبيعات فقط.';
  end if;
  if p_from is null or p_to is null or p_from > p_to then
    raise exception 'period_required' using hint = 'حدّد المدّة: من تاريخ إلى تاريخ لا يسبقه.';
  end if;
  with listed as (
    select s.id, s.doc_no, s.sold_on, s.status, s.party_id, p.name as party_name, s.warehouse_id, w.name as warehouse_name, s.posted_at,
      s.total, s.discount_total, s.walk_in, f.item_id, f.item_name, f.qty, f.base_unit, f.unit_price, k.lines, k.items, k.cost, g.paid, g.refunded,
      case when s.status = 'void' then 0 else coalesce(private.entry_remaining(s.invoice_entry_id), 0) end as open
    from public.sales_invoices s
    join public.parties p on p.org_id = s.org_id and p.id = s.party_id
    join public.warehouses w on w.org_id = s.org_id and w.id = s.warehouse_id
    cross join lateral (
      select l.item_id, i.name as item_name, l.qty, l.base_unit, l.unit_price from public.sales_lines l
      join public.items i on i.org_id = l.org_id and i.id = l.item_id
      where l.org_id = s.org_id and l.sale_id = s.id order by l.line_no limit 1
    ) as f
    cross join lateral (
      select count(*)::int as lines, count(distinct l.item_id)::int as items, coalesce(sum(c.cost), 0) as cost from public.sales_lines l
      left join public.sales_line_costs c on c.org_id = l.org_id and c.line_id = l.id
      where l.org_id = s.org_id and l.sale_id = s.id
    ) as k
    cross join lateral private.sale_paid(s.id) as g
    where s.org_id = v_org and s.sold_on between p_from and p_to and public.in_scope_wh(s.warehouse_id)
  ), ordered as (
    select r.*, row_number() over (order by r.sold_on desc, r.posted_at desc, r.id desc) as n from listed r
  )
  select jsonb_build_object('from', p_from, 'to', p_to, 'today', public.app_today(), 'can_record', public.can('sale.record'), 'can_void', public.can('void'),
    'rows', coalesce(jsonb_agg(jsonb_build_object('id', o.id, 'doc_no', o.doc_no, 'sold_on', o.sold_on, 'status', o.status,
        'payment', case when o.paid = o.total and o.total > 0 then 'cash' else 'credit' end, 'payment_refunded', o.refunded,
        'party_id', o.party_id, 'party_name', o.party_name, 'warehouse_id', o.warehouse_id, 'warehouse_name', o.warehouse_name,
        'item_id', o.item_id, 'item_name', o.item_name, 'qty', o.qty::text, 'base_unit', o.base_unit, 'free', o.total = 0,
        'money', jsonb_build_object('unit_price', o.unit_price::text, 'line_total', o.total::text),
        'cost', jsonb_build_object('money', jsonb_build_object('cost', o.cost::text, 'profit', (o.total - o.cost)::text)),
        'lines_count', o.lines, 'items_count', o.items, 'first_item_name', o.item_name, 'walk_in', o.walk_in, 'total', o.total::text, 'paid', o.paid::text,
        'debt', case when o.status = 'void' then 0 else o.total - o.paid end::text, 'discount_total', o.discount_total::text, 'open', o.open::text,
        'can_void', private.sale_void_block(o.id) is null)
      order by o.n) filter (where o.n <= 1000), '[]'::jsonb),
    'more', count(*) > 1000,
    'totals', jsonb_build_object('count', (count(*) filter (where o.status = 'posted'))::int, 'voided', (count(*) filter (where o.status = 'void'))::int,
      'money', jsonb_build_object('revenue', coalesce(sum(o.total) filter (where o.status = 'posted'), 0)::text,
        'cash', coalesce(sum(o.paid) filter (where o.status = 'posted'), 0)::text,
        'credit', coalesce(sum(o.total - o.paid) filter (where o.status = 'posted'), 0)::text),
      'cost', jsonb_build_object('money', jsonb_build_object('cost', coalesce(sum(o.cost) filter (where o.status = 'posted'), 0)::text,
        'profit', coalesce(sum(o.total - o.cost) filter (where o.status = 'posted'), 0)::text)),
      'total', coalesce(sum(o.total) filter (where o.status = 'posted'), 0)::text,
      'paid', coalesce(sum(o.paid) filter (where o.status = 'posted'), 0)::text,
      'debt', coalesce(sum(o.total - o.paid) filter (where o.status = 'posted'), 0)::text,
      'discount_total', coalesce(sum(o.discount_total) filter (where o.status = 'posted'), 0)::text,
      'open', coalesce(sum(o.open) filter (where o.status = 'posted'), 0)::text))
  into v_result
  from ordered o;
  -- 0028: فواتير الطيور مفتاحاً جديداً (القديمة بشكلها ومعناها، D11).
  v_result := v_result || jsonb_build_object('birds', private.bird_sales_overview(p_from, p_to));
  return private.sale_view(v_result);
end
$$;

-- public.sales_report كما في 0033_sales_invoice.sql.
create or replace function public.sales_report(p_from date, p_to date, p_group text) returns jsonb
language plpgsql stable security definer set search_path = public, pg_temp as $$
declare
  v_org uuid := public.auth_org();
  v_result jsonb;
begin
  perform private.require('read');
  if not public.can_see_sales() then
    raise exception 'forbidden' using hint = 'المبيعات لأدوار المبيعات فقط.';
  end if;
  if p_from is null or p_to is null or p_from > p_to then
    raise exception 'period_required' using hint = 'حدّد المدّة: من تاريخ إلى تاريخ لا يسبقه.';
  end if;
  if p_group is null or p_group not in ('party', 'item', 'day') then
    raise exception 'bad_group' using hint = 'اختر التجميع: بالجهة أو بالمادّة أو باليوم.';
  end if;
  with listed as (
    select s.id as sale_id, case p_group when 'party' then s.party_id::text when 'item' then l.item_id::text else s.sold_on::text end as key,
      case p_group when 'party' then p.name when 'item' then i.name else to_char(s.sold_on, 'DD/MM/YYYY') end as label,
      l.item_id, l.base_unit, l.qty, l.line_total, c.cost, s.sold_on
    from public.sales_invoices s
    join public.sales_lines l on l.org_id = s.org_id and l.sale_id = s.id
    join public.sales_line_costs c on c.org_id = l.org_id and c.line_id = l.id
    join public.items i on i.org_id = l.org_id and i.id = l.item_id
    join public.parties p on p.org_id = s.org_id and p.id = s.party_id
    where s.org_id = v_org and s.status = 'posted' and s.sold_on between p_from and p_to and public.in_scope_wh(s.warehouse_id)
  ), grouped as (
    select r.key, min(r.label) as label, count(distinct r.sale_id)::int as count, sum(r.line_total) as revenue, sum(r.cost) as cost,
      case when p_group = 'item' then sum(r.qty) end as qty, case when p_group = 'item' then min(r.base_unit) end as base_unit, max(r.sold_on) as last_on
    from listed r group by r.key
  )
  select jsonb_build_object('from', p_from, 'to', p_to, 'today', public.app_today(), 'group', p_group,
    'rows', coalesce(jsonb_agg(jsonb_build_object('key', g.key, 'label', g.label, 'count', g.count, 'qty', g.qty::text, 'base_unit', g.base_unit,
        'money', jsonb_build_object('revenue', g.revenue::text),
        'cost', jsonb_build_object('money', jsonb_build_object('cost', g.cost::text, 'profit', (g.revenue - g.cost)::text)))
      order by case when p_group = 'day' then g.key end desc, g.revenue desc, g.label collate "C", g.key), '[]'::jsonb),
    'totals', jsonb_build_object('count', (select count(distinct x.sale_id) from listed x)::int, 'money', jsonb_build_object('revenue', coalesce(sum(g.revenue), 0)::text),
      'cost', jsonb_build_object('money', jsonb_build_object('cost', coalesce(sum(g.cost), 0)::text, 'profit', coalesce(sum(g.revenue - g.cost), 0)::text))))
  into v_result
  from grouped g;
  -- 0028: فواتير الطيور مجمَّعة بالتجميع نفسه مفتاحاً جديداً (بالمادّة: مفتاح واحد «دجاج لحم حيّ»).
  v_result := v_result || jsonb_build_object('birds', private.bird_sales_groups(p_from, p_to, p_group));
  return private.sale_view(v_result);
end
$$;

-- private.bird_sales_groups كما في 0029_bird_sales_close.sql.
create or replace function private.bird_sales_groups(p_from date, p_to date, p_group text) returns jsonb
language sql stable security definer set search_path = public, pg_temp as $$
  with listed as (
    select case p_group when 'party' then b.party_id::text when 'item' then 'birds' else b.sold_on::text end as key,
      case p_group when 'party' then p.name when 'item' then 'دجاج لحم حيّ' else to_char(b.sold_on, 'DD/MM/YYYY') end as label,
      b.birds, b.net_kg, b.total
    from public.bird_sales b join public.parties p on p.org_id = b.org_id and p.id = b.party_id
    where b.org_id = public.auth_org() and b.status = 'posted' and b.sold_on between p_from and p_to and public.in_scope_site(b.site_id)
  ), grouped as (
    select l.key, min(l.label) as label, count(*)::int as count, sum(l.birds) as birds, sum(l.net_kg) as net_kg, sum(l.total) as revenue
    from listed l group by l.key
  )
  select jsonb_build_object(
    'rows', coalesce(jsonb_agg(jsonb_build_object('key', g.key, 'label', g.label, 'count', g.count, 'birds', g.birds, 'net_kg', g.net_kg::text,
        'money', jsonb_build_object('revenue', g.revenue::text)) order by case when p_group = 'day' then g.key end desc, g.revenue desc, g.label collate "C", g.key),
      '[]'::jsonb),
    'totals', jsonb_build_object('count', coalesce(sum(g.count), 0)::int, 'birds', coalesce(sum(g.birds), 0), 'net_kg', coalesce(sum(g.net_kg), 0)::text,
      'money', jsonb_build_object('revenue', coalesce(sum(g.revenue), 0)::text)))
  from grouped g
$$;

-- private.money_sales كما في 0029_bird_sales_close.sql.
create or replace function private.money_sales(p_from date, p_to date, p_division uuid) returns jsonb
language sql stable security definer set search_path = public, pg_temp as $$
  with x as (
    select s.id, l.line_total, c.cost
    from public.sales_invoices s
    join public.ledger_books b on b.org_id = s.org_id and b.id = s.book_id
    join public.sales_lines l on l.org_id = s.org_id and l.sale_id = s.id
    left join public.sales_line_costs c on c.org_id = l.org_id and c.line_id = l.id
    where s.org_id = public.auth_org() and s.status = 'posted' and s.sold_on between p_from and p_to and public.in_scope_book(s.book_id)
      and (p_division is null or b.division_id = p_division)
  )
  select jsonb_build_object('count', count(distinct x.id)::int, 'revenue', coalesce(sum(x.line_total), 0)::text,
    'cost', case when public.can_see_cost() then coalesce(sum(x.cost), 0)::text end,
    'gross', case when public.can_see_cost() then (coalesce(sum(x.line_total), 0) - coalesce(sum(x.cost), 0))::text end,
    -- 0028: فواتير الطيور المرحَّلة بإيرادها (بلا كلفة بند: الربح للفوج)، بنطاق الدفتر ووحدته.
    'birds', (select jsonb_build_object('count', count(*)::int, 'revenue', coalesce(sum(b.total), 0)::text)
      from public.bird_sales b join public.ledger_books k on k.org_id = b.org_id and k.id = b.book_id
      where b.org_id = public.auth_org() and b.status = 'posted' and b.sold_on between p_from and p_to and public.in_scope_book(b.book_id)
        and (p_division is null or k.division_id = p_division)))
  from x
$$;

-- private.entry_detail كما في 0033_sales_invoice.sql.
create or replace function private.entry_detail(p_entry uuid) returns jsonb
language plpgsql stable security definer set search_path = public, pg_temp as $$
declare
  v_org uuid := public.auth_org();
  e public.party_entries;
  v_box jsonb;
  v_out jsonb;
begin
  select * into e from public.party_entries where org_id = v_org and id = p_entry;
  if e.id is null or e.reverses_entry_id is not null or e.doc_kind is null then
    return null;
  end if;
  if e.doc_kind = 'receipt' then
    -- أجرة شراء دَين لجهة (القيد قيدها هي، لا قيد المورّد).
    if exists (select 1 from public.receipt_charges c where c.org_id = v_org and c.party_entry_id = e.id) then
      select jsonb_build_object('type', 'purchase_charge', 'doc_id', d.id, 'doc_no', d.doc_no, 'label', c.label, 'amount', c.amount::text,
          'warehouse', jsonb_build_object('id', w.id, 'name', w.name))
      into v_out
      from public.receipt_charges c
      join public.receipts d on d.org_id = c.org_id and d.id = c.doc_id
      join public.warehouses w on w.org_id = d.org_id and w.id = d.warehouse_id
      where c.org_id = v_org and c.party_entry_id = e.id;
      return v_out;
    end if;
    if e.kind = 'payout' then
      select jsonb_build_object('id', a.id, 'name', a.name) into v_box
      from public.cash_moves m join public.cash_accounts a on a.org_id = m.org_id and a.id = m.account_id
      where m.org_id = v_org and m.party_entry_id = e.id
      limit 1;
      select jsonb_build_object('type', 'purchase_payment', 'doc_id', d.id, 'doc_no', d.doc_no, 'account', v_box)
      into v_out
      from public.receipts d where d.org_id = v_org and d.id = e.doc_id;
      return v_out;
    end if;
    select jsonb_build_object('type', 'purchase', 'doc_id', d.id, 'doc_no', d.doc_no, 'status', d.status, 'received_on', d.received_on,
        'warehouse', jsonb_build_object('id', w.id, 'name', w.name),
        'lines', coalesce((
          select jsonb_agg(jsonb_build_object('line_no', l.line_no, 'item_id', l.item_id, 'item_name', i.name, 'qty', l.qty_in_unit::text,
              'unit_label', l.unit_label,
              'unit_price', case when la.line_total is not null and l.qty_in_unit > 0 then private._mul_div_round2(la.line_total, 1, l.qty_in_unit)::text end,
              'amount', la.line_total::text)
            order by l.line_no)
          from public.receipt_lines l
          join public.items i on i.org_id = l.org_id and i.id = l.item_id
          left join public.receipt_line_amounts la on la.org_id = l.org_id and la.line_id = l.id
          where l.org_id = v_org and l.doc_id = d.id), '[]'::jsonb),
        'lines_total', t.lines_total::text,
        'discount', coalesce(ra.discount, 0)::text,
        'charges', coalesce((
          select jsonb_agg(jsonb_build_object('label', c.label, 'amount', c.amount::text,
              'paid', case when c.cash_account_id is not null then 'cash' when c.payee_party_id is not null then 'party' end)
            order by c.charge_no)
          from public.receipt_charges c where c.org_id = v_org and c.doc_id = d.id), '[]'::jsonb),
        'net', (t.lines_total - coalesce(ra.discount, 0))::text,
        'paid_now', coalesce(ra.paid_now, 0)::text,
        'account', (select jsonb_build_object('id', a.id, 'name', a.name) from public.cash_accounts a where a.org_id = v_org and a.id = ra.cash_account_id))
    into v_out
    from public.receipts d
    join public.warehouses w on w.org_id = d.org_id and w.id = d.warehouse_id
    left join public.receipt_amounts ra on ra.org_id = d.org_id and ra.doc_id = d.id
    cross join lateral (
      select coalesce(sum(la.line_total), 0) as lines_total from public.receipt_line_amounts la where la.org_id = d.org_id and la.doc_id = d.id
    ) as t
    where d.org_id = v_org and d.id = e.doc_id;
    return v_out;
  elsif e.doc_kind = 'sale' then
    -- 0033: قبض الفاتورة بصندوق ساقه (والفاتورة القديمة ساقها مرآة رأسها)، والزبون النقديّ.
    if e.kind = 'payment' then
      select jsonb_build_object('type', 'sale_payment', 'doc_id', s.id, 'doc_no', s.doc_no,
          'account', (select jsonb_build_object('id', a.id, 'name', a.name) from public.cash_accounts a where a.org_id = v_org
            and a.id = coalesce((select g.cash_account_id from public.sales_payments g where g.org_id = v_org and g.payment_entry_id = e.id), s.cash_account_id)),
          'leg_no', (select g.leg_no from public.sales_payments g where g.org_id = v_org and g.payment_entry_id = e.id), 'walk_in', s.walk_in)
      into v_out
      from public.sales_invoices s where s.org_id = v_org and s.id = e.doc_id;
      return v_out;
    end if;
    -- 0033: السطور بوحداتها وخصوماتها (amount = صافي السطر)، والصافي والخصم والسيقان، والنقديّ والملاحظة؛ والمدفوع وطريقة الدفع الآن كتفصيل الفاتورة
    -- (private.sale_paid: بلا الساق المردودة، مراجعة 0033 A4)، والساق بعلامة ردّها.
    select jsonb_build_object('type', 'sale', 'doc_id', s.id, 'doc_no', s.doc_no, 'status', s.status, 'sold_on', s.sold_on,
        'warehouse', jsonb_build_object('id', w.id, 'name', w.name), 'payment', case when pd.paid = s.total and s.total > 0 then 'cash' else 'credit' end,
        'account', (select jsonb_build_object('id', a.id, 'name', a.name) from public.cash_accounts a where a.org_id = v_org
          and a.id = coalesce(s.cash_account_id, (select g.cash_account_id from public.sales_payments g where g.org_id = v_org and g.sale_id = s.id order by g.leg_no limit 1))),
        'lines', coalesce((
          select jsonb_agg(jsonb_build_object('line_no', l.line_no, 'item_id', l.item_id, 'item_name', i.name, 'qty', l.qty::text,
              'base_unit', l.base_unit, 'unit_price', l.unit_price::text, 'amount', l.line_total::text, 'unit_label', l.unit_label, 'unit_qty', l.unit_qty::text,
              'unit_price_unit', l.unit_price_unit::text, 'gross_total', l.gross_total::text, 'line_discount', l.line_discount::text,
              'invoice_discount_share', l.invoice_discount_share::text)
            order by l.line_no)
          from public.sales_lines l join public.items i on i.org_id = l.org_id and i.id = l.item_id
          where l.org_id = v_org and l.sale_id = s.id), '[]'::jsonb),
        'total', coalesce((select sum(l.line_total) from public.sales_lines l where l.org_id = v_org and l.sale_id = s.id), 0)::text,
        'discount_total', s.discount_total::text, 'invoice_discount', s.invoice_discount::text, 'paid', pd.paid::text, 'walk_in', s.walk_in, 'note', s.note,
        'payments', coalesce((
          select jsonb_agg(jsonb_build_object('leg_no', g.leg_no, 'account', jsonb_build_object('id', a.id, 'name', a.name), 'amount', g.amount::text,
              'refunded', exists (select 1 from public.party_entries r where r.org_id = g.org_id and r.reverses_entry_id = g.payment_entry_id))
            order by g.leg_no)
          from public.sales_payments g join public.cash_accounts a on a.org_id = g.org_id and a.id = g.cash_account_id
          where g.org_id = v_org and g.sale_id = s.id), '[]'::jsonb))
    into v_out
    from public.sales_invoices s join public.warehouses w on w.org_id = s.org_id and w.id = s.warehouse_id
    cross join lateral private.sale_paid(s.id) as pd
    where s.org_id = v_org and s.id = e.doc_id;
    return v_out;
  elsif e.doc_kind = 'bird_sale' then
    -- 0028: فاتورة الطيور BR: الحقل والتذكرة والطيور والصافي والتنزيل والمحسوب وسعر الكيلو والمبلغ والمقبوض وصندوقه؛ وقيد المقبوض بصندوقه. والمقبوض
    -- الذي رُدّ («ألغِ القبض») صفر وpayment_refunded يقول ذلك (مراجعة 0028 M3، قاعدة 0021).
    if e.kind = 'payment' then
      select jsonb_build_object('type', 'bird_sale_payment', 'doc_id', b.id, 'doc_no', b.doc_no,
          'payment_refunded', private.bird_sale_refunded(b.payment_entry_id),
          'account', (select jsonb_build_object('id', a.id, 'name', a.name) from public.cash_accounts a where a.org_id = v_org and a.id = b.cash_account_id))
      into v_out
      from public.bird_sales b where b.org_id = v_org and b.id = e.doc_id;
      return v_out;
    end if;
    select jsonb_build_object('type', 'bird_sale', 'doc_id', b.id, 'doc_no', b.doc_no, 'status', b.status, 'sold_on', b.sold_on,
        'site', jsonb_build_object('id', s.id, 'name', s.name), 'ticket_no', t.ticket_no, 'birds', b.birds, 'net_kg', b.net_kg::text,
        'deduction_pct', b.deduction_pct::text, 'billed_kg', b.billed_kg::text, 'unit_price', b.unit_price::text, 'total', b.total::text,
        'paid_now', case when private.bird_sale_refunded(b.payment_entry_id) then 0 else b.paid_now end::text,
        'payment_refunded', private.bird_sale_refunded(b.payment_entry_id),
        'account', (select jsonb_build_object('id', a.id, 'name', a.name) from public.cash_accounts a where a.org_id = v_org and a.id = b.cash_account_id))
    into v_out
    from public.bird_sales b
    join public.sites s on s.org_id = b.org_id and s.id = b.site_id
    join public.weigh_tickets t on t.org_id = b.org_id and t.id = b.ticket_id
    where b.org_id = v_org and b.id = e.doc_id;
    return v_out;
  elsif e.doc_kind = 'supplier_return' then
    select jsonb_build_object('type', 'supplier_return', 'doc_id', r.id, 'doc_no', r.doc_no, 'status', r.status, 'returned_on', r.returned_on,
        'receipt_id', r.receipt_id, 'receipt_doc_no', (select d.doc_no from public.receipts d where d.org_id = v_org and d.id = r.receipt_id),
        'warehouse', jsonb_build_object('id', w.id, 'name', w.name),
        'lines', coalesce((
          select jsonb_agg(jsonb_build_object('line_no', l.line_no, 'item_id', l.item_id, 'item_name', i.name, 'qty', l.qty_base::text,
              'base_unit', rl.base_unit, 'amount', la.credit_amount::text)
            order by l.line_no)
          from public.supplier_return_lines l
          join public.items i on i.org_id = l.org_id and i.id = l.item_id
          join public.receipt_lines rl on rl.org_id = l.org_id and rl.id = l.receipt_line_id
          left join public.supplier_return_line_amounts la on la.org_id = l.org_id and la.line_id = l.id
          where l.org_id = v_org and l.doc_id = r.id), '[]'::jsonb),
        'total', coalesce((select sum(la.credit_amount) from public.supplier_return_line_amounts la where la.org_id = v_org and la.doc_id = r.id), 0)::text)
    into v_out
    from public.supplier_returns r join public.warehouses w on w.org_id = r.org_id and w.id = r.warehouse_id
    where r.org_id = v_org and r.id = e.doc_id;
    return v_out;
  elsif e.doc_kind = 'expense' then
    select jsonb_build_object('type', 'expense', 'expense_id', x.id, 'category', c.name, 'division_kind', d.kind, 'note', x.note, 'for_month', x.for_month)
    into v_out
    from public.expenses x
    join public.expense_categories c on c.org_id = x.org_id and c.id = x.category_id
    join public.divisions d on d.org_id = x.org_id and d.id = x.division_id
    where x.org_id = v_org and x.id = e.doc_id;
    return v_out;
  elsif e.doc_kind = 'receipt_revalue' then
    -- تسعير شراء سُجّل بلا سعر (kind purchase) أو تصحيح سعر (adjustment): سطر واحد لكلّ قيد.
    select jsonb_build_object('type', 'revaluation', 'pricing', e.kind = 'purchase', 'receipt_id', v.receipt_id, 'receipt_doc_no', d.doc_no,
        'item_name', i.name, 'qty', l.qty_in_unit::text, 'unit_label', l.unit_label, 'unit_price', v.unit_price::text,
        'old_total', v.old_total::text, 'new_total', v.new_total::text, 'diff', v.diff::text)
    into v_out
    from public.receipt_revaluations v
    join public.receipts d on d.org_id = v.org_id and d.id = v.receipt_id
    join public.receipt_lines l on l.org_id = v.org_id and l.id = v.receipt_line_id
    join public.items i on i.org_id = l.org_id and i.id = l.item_id
    where v.org_id = v_org and v.party_entry_id = e.id;
    return v_out;
  end if;
  return null;
end
$$;

-- private.cash_class كما في 0029_bird_sales_close.sql.
create or replace function private.cash_class(p_kind text, p_doc_kind text) returns text
language sql immutable set search_path = pg_catalog, pg_temp as $$
  select case
    when p_kind = 'party_payment' and p_doc_kind is null then 'customer_receipt'
    when p_kind = 'party_payment' and p_doc_kind in ('sale', 'bird_sale') then 'cash_sale'
    when p_kind = 'party_payout' and p_doc_kind is null then 'supplier_payment'
    when p_kind = 'receipt_paid' then 'cash_purchase'
    when p_kind = 'receipt_charge' then 'purchase_charge'
    when p_kind = 'expense' then 'expense'
    when p_kind = 'transfer' then 'transfer'
    when p_kind = 'opening' then 'opening'
    else 'other'
  end
$$;

-- private.cash_class_rank كما في 0024_money_overview.sql.
create or replace function private.cash_class_rank(p_class text) returns int
language sql immutable set search_path = pg_catalog, pg_temp as $$
  select coalesce(array_position(array['customer_receipt', 'cash_sale', 'supplier_payment', 'cash_purchase', 'purchase_charge', 'expense',
    'transfer', 'opening', 'other']::text[], p_class), 99)
$$;

-- public.money_moves كما في 0024_money_overview.sql.
create or replace function public.money_moves(p_from date, p_to date, p_account uuid, p_class text, p_party uuid, p_after jsonb, p_limit int)
returns jsonb
language plpgsql stable security definer set search_path = public, pg_temp as $$
declare
  v_org uuid := public.auth_org();
  v_to date := coalesce(p_to, public.app_today());
  v_limit int := least(greatest(coalesce(p_limit, 100), 1), 500);
  v_running boolean := p_class is null and p_party is null;
  v_box boolean := p_account is not null;
  v_account jsonb;
  v_opening numeric;
  v_after_date date := nullif(p_after ->> 'on_date', '')::date;
  v_after_at timestamptz := nullif(p_after ->> 'created_at', '')::timestamptz;
  v_after_box uuid := nullif(p_after ->> 'account_id', '')::uuid;
  v_after_seq bigint := nullif(p_after ->> 'seq', '')::bigint;
  v_rows jsonb;
  v_next jsonb;
  v_days jsonb;
  v_totals jsonb;
begin
  if not (public.can('accounts.view') and public.can_see_accounts()) then
    raise exception 'forbidden' using hint = 'الحسابات للمالك والمدير والمحاسب فقط.';
  end if;
  if p_from is null or p_from > v_to then
    raise exception 'period_required' using hint = 'حدّد المدّة: من تاريخ إلى تاريخ لا يسبقه.';
  end if;
  if p_class is not null and p_class not in ('customer_receipt', 'cash_sale', 'supplier_payment', 'cash_purchase', 'purchase_charge', 'expense',
    'transfer', 'opening', 'other') then
    raise exception 'class_unknown' using hint = 'نوع الحركة غير معروف. حدّث الشاشة.';
  end if;
  if p_after is not null and (v_after_date is null or v_after_seq is null or (not v_box and (v_after_at is null or v_after_box is null))) then
    raise exception 'cursor_invalid' using hint = 'تعذّر إكمال القائمة. حدّث الشاشة.';
  end if;
  if v_box then
    select jsonb_build_object('id', a.id, 'name', a.name, 'kind', a.kind, 'archived', a.archived_at is not null)
    into v_account from public.cash_accounts a where a.org_id = v_org and a.id = p_account;
    if v_account is null then
      raise exception 'cash_account_not_found' using hint = 'هذا الصندوق غير موجود في منشأتك. حدّث الشاشة.';
    end if;
  end if;
  if p_party is not null and not exists (select 1 from public.parties p where p.org_id = v_org and p.id = p_party) then
    raise exception 'party_not_found' using hint = 'هذه الجهة غير موجودة في منشأتك. حدّث الشاشة.';
  end if;
  if v_running then
    select coalesce(sum(m.amount), 0) into v_opening
    from public.cash_moves m where m.org_id = v_org and (not v_box or m.account_id = p_account) and m.on_date < p_from;
  end if;

  with base as (
    select m.id, m.seq, m.on_date, m.created_at, m.account_id, a.name as account_name, m.amount, m.kind, m.doc_kind, m.doc_id,
      m.party_entry_id, m.reverses_move_id, m.note, private.cash_class(m.kind, m.doc_kind) as class,
      e.party_id, e.doc_no as entry_no, e.reverses_entry_id as entry_reverses,
      case when v_box then null else m.created_at end as k2,
      case when v_box then null else m.account_id end as k3
    from public.cash_moves m
    join public.cash_accounts a on a.org_id = m.org_id and a.id = m.account_id
    left join public.party_entries e on e.org_id = m.org_id and e.id = m.party_entry_id
    where m.org_id = v_org and m.on_date between p_from and v_to and (not v_box or m.account_id = p_account)
  ), f as (
    select b.*,
      case when v_running then v_opening + sum(b.amount) over (order by b.on_date, b.k2, b.k3, b.seq rows between unbounded preceding and current row) end
        as balance
    from base b
    where (p_class is null or b.class = p_class) and (p_party is null or b.party_id = p_party)
  ), page as (
    select f.*, row_number() over (order by f.on_date, f.k2, f.k3, f.seq) as rn
    from f
    where p_after is null or case when v_box then (f.on_date, f.seq) > (v_after_date, v_after_seq)
      else (f.on_date, f.k2, f.k3, f.seq) > (v_after_date, v_after_at, v_after_box, v_after_seq) end
  ), shown as (
    select * from page where rn <= v_limit
  )
  select
    coalesce((
      select jsonb_agg(jsonb_build_object(
          'move_id', s.id, 'seq', s.seq::text, 'on_date', s.on_date, 'account_id', s.account_id, 'account_name', s.account_name,
          'class', s.class, 'kind', s.kind, 'doc_kind', s.doc_kind, 'doc_id', s.doc_id,
          'doc_no', coalesce(s.entry_no, case when s.kind = 'receipt_charge' then (
            select r.doc_no from public.receipts r where r.org_id = v_org and r.id = s.doc_id) end),
          'entry_id', s.party_entry_id,
          'voucher', case when s.class in ('customer_receipt', 'supplier_payment') then 'entry' when s.class = 'transfer' then 'transfer' end,
          'voucher_id', case when s.class in ('customer_receipt', 'supplier_payment') then coalesce(s.entry_reverses, s.party_entry_id)
            when s.class = 'transfer' then s.doc_id end,
          'party_id', s.party_id,
          'party_name', (select p.name from public.parties p where p.org_id = v_org and p.id = s.party_id),
          'category', case when s.kind = 'expense' then (
            select c.name from public.expenses x join public.expense_categories c on c.org_id = x.org_id and c.id = x.category_id
            where x.org_id = v_org and x.id = s.doc_id) end,
          'counter_account', case when s.kind = 'transfer' then (
            select a2.name from public.cash_moves m2 join public.cash_accounts a2 on a2.org_id = m2.org_id and a2.id = m2.account_id
            where m2.org_id = v_org and m2.doc_kind = 'cash_transfer' and m2.doc_id = s.doc_id and m2.account_id <> s.account_id
            order by m2.seq limit 1) end,
          'note', s.note,
          'reverses', s.reverses_move_id,
          'reversed', exists (select 1 from public.cash_moves r where r.org_id = v_org and r.reverses_move_id = s.id),
          'inflow', greatest(s.amount, 0)::text, 'outflow', greatest(-s.amount, 0)::text, 'balance', s.balance::text)
        order by s.rn)
      from shown s), '[]'::jsonb),
    (select jsonb_build_object('on_date', l.on_date, 'created_at', l.created_at, 'account_id', l.account_id, 'seq', l.seq::text)
      from page l where l.rn = v_limit and exists (select 1 from page z where z.rn = v_limit + 1)),
    coalesce((
      select jsonb_agg(jsonb_build_object('on_date', d.on_date,
          'inflow', coalesce((select sum(f2.amount) from f f2 where f2.on_date = d.on_date and f2.amount > 0), 0)::text,
          'outflow', coalesce((select -sum(f2.amount) from f f2 where f2.on_date = d.on_date and f2.amount < 0), 0)::text,
          'count', (select count(*) from f f2 where f2.on_date = d.on_date)::int,
          'closing', case when v_running then (v_opening + coalesce((select sum(f2.amount) from f f2 where f2.on_date <= d.on_date), 0))::text end)
        order by d.on_date)
      from (select distinct s.on_date from shown s) as d), '[]'::jsonb),
    (select jsonb_build_object('inflow', coalesce(sum(f.amount) filter (where f.amount > 0), 0)::text,
        'outflow', coalesce(-sum(f.amount) filter (where f.amount < 0), 0)::text, 'count', count(*)::int)
      from f)
  into v_rows, v_next, v_days, v_totals;

  return jsonb_build_object('from', p_from, 'to', v_to, 'account', v_account, 'running', v_running,
    'opening', case when v_running then v_opening::text end,
    'totals', v_totals,
    'closing', case when v_running then (v_opening + (v_totals ->> 'inflow')::numeric - (v_totals ->> 'outflow')::numeric)::text end,
    'days', v_days, 'rows', v_rows, 'next', v_next);
end
$$;

-- private.stock_doc_label كما في 0029_bird_sales_close.sql.
create or replace function private.stock_doc_label(p_kind text, p_doc uuid) returns text
language sql stable security definer set search_path = public, pg_temp as $$
  select case p_kind
    when 'transfer' then coalesce((select t.doc_no from public.transfers t where t.org_id = public.auth_org() and t.id = p_doc), 'تحويل')
    when 'opening' then coalesce((select format('رصيد افتتاح بتاريخ %s', to_char(o.on_date, 'DD/MM/YYYY')) from public.opening_docs o
      where o.org_id = public.auth_org() and o.id = p_doc), 'رصيد افتتاح')
    when 'stock_use' then coalesce((select u.doc_no from public.stock_uses u where u.org_id = public.auth_org() and u.id = p_doc), 'صرف')
    when 'count' then coalesce((select c.doc_no from public.stock_counts c where c.org_id = public.auth_org() and c.id = p_doc), 'جرد')
    when 'count_gain' then coalesce((select c.doc_no from public.stock_counts c where c.org_id = public.auth_org() and c.id = p_doc), 'جرد')
    when 'receipt' then coalesce((select r.doc_no from public.receipts r where r.org_id = public.auth_org() and r.id = p_doc), 'استلام')
    when 'supplier_return' then coalesce((select s.doc_no from public.supplier_returns s where s.org_id = public.auth_org() and s.id = p_doc), 'مرتجع')
    when 'receipt_revalue' then coalesce((select format(case when v.unit_price is not null then 'سعر %s' else 'تصحيح سعر %s' end, r.doc_no)
      from public.receipt_revaluations v
      join public.receipts r on r.org_id = v.org_id and r.id = v.receipt_id where v.org_id = public.auth_org() and v.id = p_doc), 'تصحيح سعر')
    when 'production' then coalesce((select coalesce(b.doc_no, format('دفعة إنتاج %s', r.name)) from public.production_batches b
      join public.recipe_versions v on v.org_id = b.org_id and v.id = b.recipe_version_id
      join public.recipes r on r.org_id = v.org_id and r.id = v.recipe_id
      where b.org_id = public.auth_org() and b.id = p_doc), 'دفعة إنتاج')
    when 'flock_issue' then coalesce((select x.doc_no from public.flock_issues x where x.org_id = public.auth_org() and x.id = p_doc), 'صرف لفوج')
    when 'conversion' then coalesce((select c.doc_no from public.stock_conversions c where c.org_id = public.auth_org() and c.id = p_doc), 'تحويل مادّة')
    when 'sale' then coalesce((select s.doc_no from public.sales_invoices s where s.org_id = public.auth_org() and s.id = p_doc), 'بيع')
    when 'flock_return' then coalesce((select x.doc_no from public.flock_returns x where x.org_id = public.auth_org() and x.id = p_doc), 'إرجاع من قاعة')
    else p_kind
  end
$$;

-- private.stock_doc_memo كما في 0041_hall_order_ledger.sql.
create or replace function private.stock_doc_memo(p_kind text, p_doc uuid, p_warehouse uuid) returns text
language sql stable security definer set search_path = public, pg_temp as $$
  select case p_kind
    when 'receipt' then coalesce((select format('شراء من %s', t.name) from public.receipts r
      join public.parties t on t.org_id = r.org_id and t.id = r.party_id
      where r.org_id = public.auth_org() and r.id = p_doc), 'شراء')
    when 'supplier_return' then coalesce((select format('مرتجع إلى %s', t.name) from public.supplier_returns s
      join public.parties t on t.org_id = s.org_id and t.id = s.party_id
      where s.org_id = public.auth_org() and s.id = p_doc), 'مرتجع إلى المورّد')
    when 'receipt_revalue' then coalesce((select case when v.unit_price is not null then 'إكمال سعر الشراء' else 'تصحيح سعر الشراء' end
      from public.receipt_revaluations v where v.org_id = public.auth_org() and v.id = p_doc), 'تصحيح سعر الشراء')
    when 'transfer' then coalesce((select case when x.to_warehouse_id = p_warehouse then format('تحويل من %s', f.name) else format('تحويل إلى %s', y.name) end
      from public.transfers x
      join public.warehouses f on f.org_id = x.org_id and f.id = x.from_warehouse_id
      join public.warehouses y on y.org_id = x.org_id and y.id = x.to_warehouse_id
      where x.org_id = public.auth_org() and x.id = p_doc), 'تحويل بين المخازن')
    when 'opening' then 'رصيد بداية'
    when 'count' then 'جرد'
    when 'stock_use' then coalesce((select case when c.name is null then 'صرف' else format('صرف: %s', c.name) end
      from public.stock_uses u left join public.expense_categories c on c.org_id = u.org_id and c.id = u.category_id
      where u.org_id = public.auth_org() and u.id = p_doc), 'صرف')
    when 'production' then coalesce((select case when b.output_warehouse_id = p_warehouse then format('إنتاج خلطة %s', r.name)
        else format('استهلاك في خلطة %s لإنتاج %s', r.name, private.batch_text(coalesce(b.output_qty_kg, b.planned_kg))) end
      from public.production_batches b
      join public.recipe_versions v on v.org_id = b.org_id and v.id = b.recipe_version_id
      join public.recipes r on r.org_id = v.org_id and r.id = v.recipe_id
      where b.org_id = public.auth_org() and b.id = p_doc), 'إنتاج علف')
    when 'flock_issue' then coalesce((select format('صرف إلى %s (%s)', h.name, s.name) from public.flock_issues x
      join public.halls h on h.org_id = x.org_id and h.id = x.hall_id
      join public.sites s on s.org_id = x.org_id and s.id = x.site_id
      where x.org_id = public.auth_org() and x.id = p_doc), 'صرف لفوج')
    when 'conversion' then coalesce((select format('تحويل «%s» إلى «%s»', a.name, b.name) from public.stock_conversions c
      join public.items a on a.org_id = c.org_id and a.id = c.from_item_id
      join public.items b on b.org_id = c.org_id and b.id = c.to_item_id
      where c.org_id = public.auth_org() and c.id = p_doc), 'تحويل مادّة')
    when 'sale' then coalesce((select format('بيع إلى %s', t.name) from public.sales_invoices s
      join public.parties t on t.org_id = s.org_id and t.id = s.party_id
      where s.org_id = public.auth_org() and s.id = p_doc), 'بيع')
    when 'flock_return' then coalesce((select case when x.source = 'close' then format('إرجاع من %s (%s) عند إغلاق الدورة', h.name, s.name)
        else format('إرجاع علف منقول من %s (%s)', h.name, s.name) end
      from public.flock_returns x
      join public.halls h on h.org_id = x.org_id and h.id = x.hall_id
      join public.sites s on s.org_id = x.org_id and s.id = x.site_id
      where x.org_id = public.auth_org() and x.id = p_doc), 'إرجاع من قاعة')
    else p_kind
  end
$$;

-- public.day_balance كما في 0022_day_balance.sql.
create or replace function public.day_balance(p_category uuid, p_on date, p_warehouse uuid) returns jsonb
language plpgsql stable security definer set search_path = public, pg_temp as $$
declare
  v_org uuid := public.auth_org();
  v_today date := public.app_today();
  v_on date := coalesce(p_on, public.app_today());
  c public.item_categories;
  w public.warehouses;
  v_members uuid[];
  v_rows jsonb;
begin
  perform private.require('read');
  if not isfinite(v_on) then
    raise exception 'date_required' using hint = 'اختر يوماً من التقويم.';
  end if;
  if v_on > v_today then
    raise exception 'day_in_future' using hint = format('يوم %s لم يأتِ بعد؛ الرصيد يُعرض حتى اليوم %s.',
      to_char(v_on, 'DD/MM/YYYY'), to_char(v_today, 'DD/MM/YYYY'));
  end if;
  if p_warehouse is not null then
    select * into w from public.warehouses x where x.org_id = v_org and x.id = p_warehouse;
    if w.id is null or not public.in_scope_wh(w.id) then
      raise exception 'out_of_scope' using hint = 'هذا المخزن خارج نطاقك أو غير موجود في منشأتك.';
    end if;
  end if;
  if p_category is not null then
    select * into c from public.item_categories x where x.org_id = v_org and x.id = p_category;
    if c.id is null then
      raise exception 'category_not_found' using hint = 'هذا التصنيف غير موجود في منشأتك. حدّث الشاشة واختر من جديد.';
    end if;
    if c.archived_at is not null then
      raise exception 'category_archived' using hint = format('التصنيف «%s» مؤرشف. أعِده من «إعداد المخزن» أو اختر تصنيفاً آخر.', c.name);
    end if;
    v_members := private.category_members(c.id);
  end if;
  with stores as (
    select y.id, y.kind from public.warehouses y
    where y.org_id = v_org and (case when p_warehouse is null then public.in_scope_wh(y.id) else y.id = p_warehouse end)
  ), picked as (
    select i.id, i.name, i.name_norm, i.kind, i.base_unit, array_position(v_members, i.id) as pos
    from public.items i
    where i.org_id = v_org and i.archived_at is null and (p_category is null or i.id = any (v_members))
      and exists (select 1 from stores s where private.item_admissible(s.kind, i.kind))
  ), bal as (
    select m.item_id, sum(m.qty) as qty from public.stock_moves m
    where m.org_id = v_org and m.moved_on <= v_on and m.item_id in (select p.id from picked p) and m.warehouse_id in (select s.id from stores s)
    group by m.item_id
  )
  select coalesce(jsonb_agg(jsonb_build_object('item_id', p.id, 'name', p.name, 'kind', p.kind, 'base_unit', p.base_unit,
      'qty', round(coalesce(b.qty, 0), 3)::text,
      'note', case when n.id is null then null else jsonb_build_object('text', n.note, 'version', n.version) end)
    order by p.pos nulls last, p.name_norm collate "C", p.id), '[]'::jsonb)
  into v_rows
  from picked p
  left join bal b on b.item_id = p.id
  left join public.stock_day_notes n on n.org_id = v_org and n.item_id = p.id and n.on_date = v_on;
  return jsonb_build_object(
    'today', v_today,
    'on', v_on,
    'category', case when c.id is null then null else jsonb_build_object('id', c.id, 'name', c.name, 'members', to_jsonb(v_members)) end,
    'warehouse', case when w.id is null then null else jsonb_build_object('id', w.id, 'name', w.name) end,
    'stores', coalesce((select jsonb_agg(jsonb_build_object('id', y.id, 'name', y.name, 'kind', y.kind) order by y.name collate "C", y.id)
      from public.warehouses y where y.org_id = v_org and y.archived_at is null and public.in_scope_wh(y.id)), '[]'::jsonb),
    'categories', coalesce((select jsonb_agg(jsonb_build_object('id', k.id, 'name', k.name,
        'items', (select count(*) from public.items i where i.org_id = k.org_id and i.category_id = k.id and i.archived_at is null))
        order by k.name collate "C", k.id)
      from public.item_categories k where k.org_id = v_org and k.archived_at is null), '[]'::jsonb),
    'can_note', public.can('stock_note.write'),
    'can_manage', public.can('stores.manage'),
    'rows', v_rows);
end
$$;


-- public.day_balance_sections كما في 0043_story_counts.sql.
create or replace function public.day_balance_sections(p_on date) returns jsonb
language plpgsql stable security definer set search_path = public, pg_temp as $$
declare
  v_org uuid := public.auth_org();
  v_today date := public.app_today();
  v_on date := coalesce(p_on, public.app_today());
  v_sections jsonb;
begin
  perform private.require('read');
  if not isfinite(v_on) then
    raise exception 'date_required' using hint = 'اختر يوماً من التقويم.';
  end if;
  if v_on > v_today then
    raise exception 'day_in_future' using hint = format('يوم %s لم يأتِ بعد؛ الرصيد يُعرض حتى اليوم %s.', to_char(v_on, 'DD/MM/YYYY'), to_char(v_today, 'DD/MM/YYYY'));
  end if;
  with stores as (
    select y.id, y.kind from public.warehouses y where y.org_id = v_org and public.in_scope_wh(y.id)
  ), picked as (
    select i.id, i.name, i.name_norm, i.kind, i.base_unit, i.category_id,
      case when i.kind in ('raw', 'additive') then 'feed_materials' when i.kind = 'feed' then 'feed' else 'other' end as section
    from public.items i
    where i.org_id = v_org and i.archived_at is null and exists (select 1 from stores s where private.item_admissible(s.kind, i.kind))
  ), bal as (
    -- entered (0043): حركة داخلة أصلية حتى اليوم لم يُعكس منها حتى اليوم شيء. العكس بتاريخ يوم الإلغاء لا قبل أصله، وعكس الداخلة سالبٌ معكوس ولا يُعكس
    -- العكس (محفّز الحركة)، فالداخلة الأصلية حتى اليوم أكثر من عكوسها السالبة حتى اليوم بالضبط حين بقيت منها واحدة: عدٌّ في التجميع نفسه بلا قراءة.
    select m.item_id, sum(m.qty) as qty,
      count(*) filter (where m.qty > 0 and m.reverses_move_id is null) > count(*) filter (where m.qty < 0 and m.reverses_move_id is not null) as entered
    from public.stock_moves m
    where m.org_id = v_org and m.moved_on <= v_on and m.item_id in (select p.id from picked p) and m.warehouse_id in (select s.id from stores s)
    group by m.item_id
  ), ranks as (
    select s.key, x.id, x.n from (values ('feed_materials'), ('feed'), ('other')) as s(key)
    cross join lateral unnest(private.section_items(s.key)) with ordinality as x(id, n)
  ), listed as (
    select p.section, p.id, p.name_norm, c.id as category_id, c.name as category_name, array_position(c.item_order, p.id) as pos, rk.n as rank,
      jsonb_build_object('item_id', p.id, 'name', p.name, 'kind', p.kind, 'base_unit', p.base_unit, 'qty', round(coalesce(b.qty, 0), 3)::text,
        'note', case when n.id is null then null else jsonb_build_object('text', n.note, 'version', n.version) end,
        'category', case when c.id is null then null else jsonb_build_object('id', c.id, 'name', c.name) end,
        'mark', private.item_mark_json(mk), 'state', private.stock_state(coalesce(b.qty, 0), mk.low_qty),
        'entered', coalesce(b.entered, false)) as j
    from picked p
    left join bal b on b.item_id = p.id
    left join ranks rk on rk.key = p.section and rk.id = p.id
    left join public.item_marks mk on mk.org_id = v_org and mk.item_id = p.id
    left join public.item_categories c on c.org_id = v_org and c.id = p.category_id and c.archived_at is null
    left join public.stock_day_notes n on n.org_id = v_org and n.item_id = p.id and n.on_date = v_on
  )
  select jsonb_agg(jsonb_build_object('key', k.key, 'rows', coalesce((select jsonb_agg(r.j order by r.rank nulls last, r.category_id is null,
        r.category_name collate "C", r.category_id, r.pos nulls last, r.name_norm collate "C", r.id) from listed r where r.section = k.key), '[]'::jsonb)) order by k.n)
  into v_sections
  from (values (1, 'feed_materials'), (2, 'feed'), (3, 'other')) as k(n, key);
  return jsonb_build_object('today', v_today, 'on', v_on, 'can_note', public.can('stock_note.write'), 'sections', v_sections,
    'colors', private.store_colors_json(), 'can_arrange', public.can('stores.manage'));
end
$$;


-- public.item_ledger كما في 0041_hall_order_ledger.sql.
create or replace function public.item_ledger(p_item uuid, p_warehouse uuid, p_month date, p_voided boolean default false) returns jsonb
language plpgsql stable security definer set search_path = public, pg_temp as $$
declare
  v_org uuid := public.auth_org();
  v_today date := public.app_today();
  v_this date := v_today - extract(day from v_today)::int + 1;
  v_voided boolean := coalesce(p_voided, false);
  v_month date;
  v_end date;
  i public.items;
  w public.warehouses;
  v_opening numeric;
  v_prev boolean;
  v_in numeric;
  v_out numeric;
  v_count bigint;
  v_rows jsonb;
begin
  perform private.require('read');
  select * into i from public.items x where x.org_id = v_org and x.id = p_item;
  if i.id is null then
    raise exception 'item_not_found' using hint = 'هذه المادّة غير موجودة في منشأتك. حدّث الشاشة.';
  end if;
  select * into w from public.warehouses x where x.org_id = v_org and x.id = p_warehouse;
  if w.id is null or not public.in_scope_wh(w.id) then
    raise exception 'out_of_scope' using hint = 'هذا المخزن خارج نطاقك أو غير موجود في منشأتك.';
  end if;
  if p_month is not null and not isfinite(p_month) then
    raise exception 'bad_month' using hint = 'اختر شهراً من التقويم.';
  end if;
  v_month := coalesce(p_month, v_today) - extract(day from coalesce(p_month, v_today))::int + 1;
  if v_month > v_this then
    raise exception 'future_month' using hint = format('شهر %s لم يأتِ بعد؛ الدفتر حتى شهر اليوم %s.', to_char(v_month, 'MM/YYYY'), to_char(v_today, 'MM/YYYY'));
  end if;
  v_end := (v_month + interval '1 month')::date - 1;
  with mv as materialized (
    select m.seq, m.doc_kind, m.doc_id, m.qty, m.moved_on, m.reverses_move_id is not null as reversal,
      exists (select 1 from public.stock_moves r where r.org_id = m.org_id and r.reverses_move_id = m.id) as reversed,
      exists (select 1 from public.stock_moves r where r.org_id = m.org_id and r.reverses_move_id = m.id and r.moved_on = m.moved_on)
        or exists (select 1 from public.stock_moves o where o.org_id = m.org_id and o.id = m.reverses_move_id and o.moved_on = m.moved_on) as same_day
    from public.stock_moves m
    where m.org_id = v_org and m.item_id = i.id and m.warehouse_id = w.id and m.qty <> 0 and m.moved_on <= v_end
  ), counted as materialized (
    select mv.* from mv where v_voided or not mv.same_day
  ), grp as materialized (
    select c.moved_on as on_date, c.doc_kind, c.doc_id, c.reversal, min(c.seq) as first_seq, bool_and(c.reversed) as voided,
      sum(c.qty) filter (where c.qty > 0) as q_in, -sum(c.qty) filter (where c.qty < 0) as q_out, sum(c.qty) as net
    from counted c where c.moved_on >= v_month
    group by c.moved_on, c.doc_kind, c.doc_id, c.reversal
  ), bs as (
    select coalesce(sum(c.qty), 0) as qty, count(*) > 0 as seen from counted c where c.moved_on < v_month
  ), page as materialized (
    select q.* from (
      select g.*, row_number() over (order by g.on_date, g.first_seq) as n,
        bs.qty + sum(g.net) over (order by g.on_date, g.first_seq rows between unbounded preceding and current row) as balance
      from grp g cross join bs
    ) as q
    where q.n <= 2000
  ), heads as materialized (
    -- رأس كلّ مستند في الصفحة بما يملأ نوعه: الجهة، والقاعة، والمخزن الآخر (طرف النقل غير هذا المخزن)، والمادّة الأخرى (طرف التحويل غير هذه المادّة)،
    -- وفئة الصرف، والدفعة، وملاحظته المكتوبة (لا عمود ملاحظة للصرف لفوج ولا للإرجاع منه ولا للتحويل)، وسبب إلغائه.
    select 'receipt'::text as kind, x.id, x.party_id, null::uuid as hall_id, null::uuid as store_id, null::uuid as other_item_id, null::uuid as category_id,
      null::uuid as batch_id, x.note, x.void_reason
    from public.receipts x where x.org_id = v_org and x.id in (select p.doc_id from page p where p.doc_kind = 'receipt')
    union all
    select 'supplier_return', x.id, x.party_id, null, null, null, null, null, x.note, x.void_reason
    from public.supplier_returns x where x.org_id = v_org and x.id in (select p.doc_id from page p where p.doc_kind = 'supplier_return')
    union all
    select 'sale', x.id, x.party_id, null, null, null, null, null, x.note, x.void_reason
    from public.sales_invoices x where x.org_id = v_org and x.id in (select p.doc_id from page p where p.doc_kind = 'sale')
    union all
    select 'production', x.id, null, null, null, null, null, x.id, x.note, x.void_reason
    from public.production_batches x where x.org_id = v_org and x.id in (select p.doc_id from page p where p.doc_kind = 'production')
    union all
    select 'flock_issue', x.id, null, x.hall_id, null, null, null, null, null, x.void_reason
    from public.flock_issues x where x.org_id = v_org and x.id in (select p.doc_id from page p where p.doc_kind = 'flock_issue')
    union all
    select 'flock_return', x.id, null, x.hall_id, null, null, null, null, null, x.void_reason
    from public.flock_returns x where x.org_id = v_org and x.id in (select p.doc_id from page p where p.doc_kind = 'flock_return')
    union all
    select 'transfer', x.id, null, null, case when x.from_warehouse_id = w.id then x.to_warehouse_id else x.from_warehouse_id end, null, null, null,
      x.note, x.void_reason
    from public.transfers x where x.org_id = v_org and x.id in (select p.doc_id from page p where p.doc_kind = 'transfer')
    union all
    select 'conversion', x.id, null, null, null, case when x.from_item_id = i.id then x.to_item_id else x.from_item_id end, null, null, null, x.void_reason
    from public.stock_conversions x where x.org_id = v_org and x.id in (select p.doc_id from page p where p.doc_kind = 'conversion')
    union all
    select 'stock_use', x.id, null, null, null, null, x.category_id, null, x.note, x.void_reason
    from public.stock_uses x where x.org_id = v_org and x.id in (select p.doc_id from page p where p.doc_kind = 'stock_use')
    union all
    select 'opening', x.id, null, null, null, null, null, null, x.note, x.void_reason
    from public.opening_docs x where x.org_id = v_org and x.id in (select p.doc_id from page p where p.doc_kind = 'opening')
    union all
    select 'count', x.id, null, null, null, null, null, null, x.note, x.void_reason
    from public.stock_counts x where x.org_id = v_org and x.id in (select p.doc_id from page p where p.doc_kind = 'count')
  )
  select bs.qty, bs.seen, coalesce(t.q_in, 0), coalesce(t.q_out, 0), t.n,
    coalesce((select jsonb_agg(jsonb_build_object(
        'on', p.on_date, 'kind', p.doc_kind, 'doc_id', p.doc_id, 'doc', private.stock_doc_label(p.doc_kind, p.doc_id),
        'in', round(p.q_in, 3)::text, 'out', round(p.q_out, 3)::text, 'balance', round(p.balance, 3)::text,
        'reversal', p.reversal, 'voided', p.voided,
        'party', case when pt.id is not null then jsonb_build_object('id', pt.id, 'name', pt.name) end,
        'recipe', case when pb.id is not null then jsonb_build_object('name', rc.name, 'batch_kg', round(coalesce(pb.output_qty_kg, pb.planned_kg), 3)::text,
          'output', pb.output_warehouse_id = w.id) end,
        'hall', case when hl.id is not null then jsonb_build_object('id', hl.id, 'name', hl.name, 'site', st.name, 'kind', dv.kind) end,
        'store', case when ow.id is not null then jsonb_build_object('id', ow.id, 'name', ow.name) end,
        'other_item', case when oi.id is not null then jsonb_build_object('id', oi.id, 'name', oi.name) end,
        'category', ec.name,
        'reason', case when p.reversal or p.voided then hd.void_reason end,
        'note', hd.note) order by p.n)
      from page p
      left join heads hd on hd.kind = p.doc_kind and hd.id = p.doc_id
      left join public.parties pt on pt.org_id = v_org and pt.id = hd.party_id
      left join public.production_batches pb on pb.org_id = v_org and pb.id = hd.batch_id
      left join public.recipe_versions rv on rv.org_id = pb.org_id and rv.id = pb.recipe_version_id
      left join public.recipes rc on rc.org_id = rv.org_id and rc.id = rv.recipe_id
      left join public.halls hl on hl.org_id = v_org and hl.id = hd.hall_id
      left join public.sites st on st.org_id = hl.org_id and st.id = hl.site_id
      left join public.divisions dv on dv.org_id = hl.org_id and dv.id = hl.division_id
      left join public.warehouses ow on ow.org_id = v_org and ow.id = hd.store_id
      left join public.items oi on oi.org_id = v_org and oi.id = hd.other_item_id
      left join public.expense_categories ec on ec.org_id = v_org and ec.id = hd.category_id), '[]'::jsonb)
  into v_opening, v_prev, v_in, v_out, v_count, v_rows
  from bs cross join (select sum(g.q_in) as q_in, sum(g.q_out) as q_out, count(*) as n from grp g) as t;
  return jsonb_build_object(
    'item', jsonb_build_object('id', i.id, 'name', i.name, 'base_unit', i.base_unit),
    'warehouse', jsonb_build_object('id', w.id, 'name', w.name),
    'month', v_month, 'today', v_today, 'prev', v_prev, 'next', v_month < v_this, 'voided', v_voided,
    'opening', round(v_opening, 3)::text, 'in_total', round(v_in, 3)::text, 'out_total', round(v_out, 3)::text,
    'closing', round(v_opening + v_in - v_out, 3)::text,
    'rows', v_rows, 'more', v_count > 2000);
end
$$;

-- public.verify_sales كما في 0033_sales_invoice.sql.
create or replace function public.verify_sales() returns table (check_name text, violations bigint)
language sql stable security definer set search_path = public, pg_temp as $$
  -- ١) الشكل لكلّ سطر: مخزن رأسه ووحدة أساس مادّته، والإجماليّ = الكمية × السعر بوحدة السطر مقرَّباً لأقرب دينار، والأساس = الكمية × المعامل، والصافي
  --    = الإجماليّ − الخصمان، وسعر الأساس من سعر الوحدة، ولقطة الوحدة (الأساس بمعامل 1 واسمه، أو وحدة من وحدات المادّة)، وكلفة واحدة. وللفاتورة:
  --    سطر على الأقلّ، والصافي = مجموع السطور، والخصم = خصوم السطور + خصم الفاتورة، وأنصبة خصم الفاتورة = خصمها موزَّعاً بأكبر الباقي بالضبط.
  select 'sale_shape'::text, count(*) from public.sales_invoices s
  cross join lateral (
    select count(*) as n,
      count(*) filter (where l.warehouse_id <> s.warehouse_id or i.id is null or l.base_unit <> i.base_unit
        or l.gross_total <> private._mul_div_round(l.unit_qty, l.unit_price_unit, 1, 0)
        or l.qty <> round(l.unit_qty * l.unit_factor, 3)
        or l.line_total <> l.gross_total - l.line_discount - l.invoice_discount_share
        or l.unit_price <> private._mul_div_round(1, l.unit_price_unit, l.unit_factor, 2)
        or (l.item_unit_id is null and (l.unit_factor <> 1 or l.unit_label <> l.base_unit))
        or (l.item_unit_id is not null and not exists (select 1 from public.item_units u where u.org_id = l.org_id and u.id = l.item_unit_id and u.item_id = l.item_id))
        or (select count(*) from public.sales_line_costs c where c.org_id = l.org_id and c.line_id = l.id and c.sale_id = s.id) <> 1) as bad,
      coalesce(sum(l.line_total), 0) as total, coalesce(sum(l.line_discount), 0) as line_disc, coalesce(sum(l.invoice_discount_share), 0) as shares,
      array_agg(l.invoice_discount_share order by l.line_no) as share_list, array_agg(l.gross_total - l.line_discount order by l.line_no) as weights,
      coalesce(sum(l.gross_total - l.line_discount), 0) as weight_sum, bool_and(l.gross_total - l.line_discount >= 0) as weights_ok
    from public.sales_lines l left join public.items i on i.org_id = l.org_id and i.id = l.item_id
    where l.org_id = s.org_id and l.sale_id = s.id
  ) as k
  where k.n = 0 or k.bad > 0 or k.total <> s.total or k.line_disc + s.invoice_discount <> s.discount_total or k.shares <> s.invoice_discount
    or case when s.invoice_discount = 0 then false
      when not coalesce(k.weights_ok, false) or k.weight_sum < s.invoice_discount then true
      else k.share_list <> private.alloc_lr(s.invoice_discount, k.weights, 0) end
  union all
  -- ٢) الحركات والكلفة: سحب أصليّ من مادّة السطر بكميته بالضبط من مخزنه ويومه (قطعة واحدة على الأقلّ)، وΣ قيمه = كلفة السطر؛ والمرحَّل بلا
  --    عكسية، والملغى كلّ أصلية منه معكوسة.
  select 'sale_moves', count(*) from public.sales_invoices s
  join public.sales_lines l on l.org_id = s.org_id and l.sale_id = s.id
  join public.sales_line_costs c on c.org_id = l.org_id and c.line_id = l.id
  cross join lateral (
    select coalesce(sum(-m.qty), 0) as drawn, coalesce(sum(-m.value), 0) as drawn_value, count(*) as pieces,
      count(*) filter (where m.item_id <> l.item_id or m.warehouse_id <> s.warehouse_id or m.moved_on <> s.sold_on or m.qty >= 0) as foreign_pieces,
      count(*) filter (where exists (select 1 from public.stock_moves r where r.org_id = m.org_id and r.reverses_move_id = m.id)) as reversed
    from public.stock_moves m
    where m.org_id = s.org_id and m.doc_kind = 'sale' and m.doc_id = s.id and m.doc_line_id = l.id and m.reverses_move_id is null
  ) as a
  where a.drawn <> l.qty or a.pieces = 0 or a.foreign_pieces > 0 or a.drawn_value <> c.cost
    or (s.status = 'posted' and a.reversed > 0) or (s.status = 'void' and a.reversed <> a.pieces)
  union all
  -- ٣) القيود والسيقان والصندوق: الفاتورة بصافٍ موجب قيد invoice للجهة بدفترها (الرئيسيّ لوحدة المخزن) بمستند البيع ويومه = الصافي (والصفر بلا قيد)،
  --    والمرحَّل بلا عكس والملغى معكوس؛ وكلّ ساق قيد payment = −مبلغها وحركة party_payment بصندوقها = +مبلغها على قيدها بيوم البيع، ومجموعها =
  --    المدفوع، ومرحَّلة غير مردودة مخصَّصة لفاتورتها بمبلغها، والمردودة بقيدها وحركتها؛ والرأس القديم (صندوق وقيد وحركة) = ساقه الأولى الوحيدة. والنقديّ
  --    على حساب «زبون نقديّ» وحده، وسيقانه مردودة مع إلغائه لا قبله. ورصيد ذلك الحساب صفر بكلّ دفتر، ولا قيد عليه إلّا من فاتورة نقديّة.
  --    مراجعة 0033: قيد الفاتورة وقيد كلّ ساق برقم الفاتورة (A6)؛ والملغاة كلّ ما عكسه إلغاؤها — حركات المخزون، وقيد الفاتورة، وللنقديّة قيود سيقانها
  --    وحركات ردّها — بيوم واحد هو يوم الإلغاء، لا قبل يوم البيع (A5). وسيقان الزبون باسمه تُردّ بيومها من «ألغِ القبض» فخارج ذلك.
  select 'sale_entries', (
    select count(*) from public.sales_invoices s
    left join public.party_entries e on e.org_id = s.org_id and e.id = s.invoice_entry_id
    left join public.parties pt on pt.org_id = s.org_id and pt.id = s.party_id
    cross join lateral (
      select coalesce(sum(g.amount), 0) as legs_sum, count(*) as legs,
        count(*) filter (where pe.id is null or pe.kind <> 'payment' or pe.amount <> -g.amount or pe.party_id <> s.party_id or pe.book_id <> s.book_id
          or pe.doc_kind is distinct from 'sale' or pe.doc_id is distinct from s.id or pe.doc_no is distinct from s.doc_no or pe.on_date <> s.sold_on
          or pe.reverses_entry_id is not null
          or m.id is null or m.kind <> 'party_payment' or m.amount <> g.amount or m.account_id <> g.cash_account_id or m.party_entry_id is distinct from pe.id
          or m.doc_kind is distinct from 'sale' or m.doc_id is distinct from s.id or m.on_date <> s.sold_on or m.reverses_move_id is not null
          or g.warehouse_id <> s.warehouse_id) as bad_legs,
        count(*) filter (where rv.id is not null) as refunded,
        count(*) filter (where rv.id is not null and not exists (select 1 from public.cash_moves mr where mr.org_id = g.org_id and mr.reverses_move_id = g.cash_move_id
          and mr.party_entry_id = rv.id)) as half_refunded,
        count(*) filter (where s.status = 'posted' and rv.id is null and coalesce((select sum(a.amount) from public.party_allocations a
          where a.org_id = s.org_id and a.debit_entry_id = s.invoice_entry_id and a.credit_entry_id = g.payment_entry_id), 0) <> g.amount) as unallocated,
        coalesce(bool_or(g.leg_no = 1 and g.cash_account_id = s.cash_account_id and g.payment_entry_id = s.payment_entry_id and g.cash_move_id = s.cash_move_id), false)
          as mirror
      from public.sales_payments g
      left join public.party_entries pe on pe.org_id = g.org_id and pe.id = g.payment_entry_id
      left join public.cash_moves m on m.org_id = g.org_id and m.id = g.cash_move_id
      left join public.party_entries rv on rv.org_id = g.org_id and rv.reverses_entry_id = g.payment_entry_id
      where g.org_id = s.org_id and g.sale_id = s.id
    ) as k
    cross join lateral (
      select count(distinct z.d) as days, min(z.d) as first_day from (
        select r.moved_on as d from public.stock_moves m join public.stock_moves r on r.org_id = m.org_id and r.reverses_move_id = m.id
        where m.org_id = s.org_id and m.doc_kind = 'sale' and m.doc_id = s.id and m.reverses_move_id is null
        union all
        select r.on_date from public.party_entries r where r.org_id = s.org_id and r.reverses_entry_id = s.invoice_entry_id
        union all
        select r.on_date from public.sales_payments g join public.party_entries r on r.org_id = g.org_id and r.reverses_entry_id = g.payment_entry_id
        where s.walk_in and g.org_id = s.org_id and g.sale_id = s.id
        union all
        select r.on_date from public.sales_payments g join public.cash_moves r on r.org_id = g.org_id and r.reverses_move_id = g.cash_move_id
        where s.walk_in and g.org_id = s.org_id and g.sale_id = s.id
      ) as z
    ) as vd
    where (s.total > 0) <> (e.id is not null)
      or (e.id is not null and (e.kind <> 'invoice' or e.amount <> s.total or e.party_id <> s.party_id or e.book_id <> s.book_id
        or e.doc_kind is distinct from 'sale' or e.doc_id is distinct from s.id or e.doc_no is distinct from s.doc_no or e.on_date <> s.sold_on
        or e.reverses_entry_id is not null))
      or (s.status = 'void' and (vd.days <> 1 or vd.first_day < s.sold_on))
      or (e.id is not null and s.status = 'posted' and exists (select 1 from public.party_entries r where r.org_id = s.org_id and r.reverses_entry_id = e.id))
      or (e.id is not null and s.status = 'void' and not exists (select 1 from public.party_entries r where r.org_id = s.org_id and r.reverses_entry_id = e.id))
      or not exists (select 1 from public.ledger_books b join public.warehouses w on w.org_id = s.org_id and w.id = s.warehouse_id
        where b.org_id = s.org_id and b.id = s.book_id and b.division_id = w.division_id and b.code = 'main')
      or k.legs_sum <> s.paid or k.bad_legs > 0 or k.half_refunded > 0 or k.unallocated > 0
      or (s.payment_entry_id is not null and (k.legs <> 1 or not k.mirror))
      or s.walk_in <> coalesce(pt.system_kind = 'walk_in', false)
      or (s.walk_in and s.status = 'posted' and k.refunded > 0)
      or (s.walk_in and s.status = 'void' and k.refunded <> k.legs)
  ) + (
    select count(*) from (
      select e.org_id, e.party_id, e.book_id from public.party_entries e
      join public.parties pt on pt.org_id = e.org_id and pt.id = e.party_id
      where pt.system_kind = 'walk_in'
      group by e.org_id, e.party_id, e.book_id having sum(e.amount) <> 0
    ) as z
  ) + (
    select count(*) from public.party_entries e
    join public.parties pt on pt.org_id = e.org_id and pt.id = e.party_id
    where pt.system_kind = 'walk_in'
      and not exists (select 1 from public.sales_invoices s where s.org_id = e.org_id and e.doc_kind = 'sale' and s.id = e.doc_id and s.walk_in)
  )
  union all
  -- ٤) لا قيد ولا حركة صندوق ولا حركة مخزون بمستند sale إلا من فاتورة تشير إليها (قيدها أو ساق منها أصلاً، والعكسيات لأصول منها).
  select 'sale_orphans', count(*) from (
    select e.id from public.party_entries e
    where e.doc_kind = 'sale'
      and not exists (select 1 from public.sales_invoices s where s.org_id = e.org_id and s.id = e.doc_id
        and (coalesce(e.reverses_entry_id, e.id) = s.invoice_entry_id
          or exists (select 1 from public.sales_payments g where g.org_id = s.org_id and g.sale_id = s.id and g.payment_entry_id = coalesce(e.reverses_entry_id, e.id))))
    union all
    select m.id from public.cash_moves m
    where m.doc_kind = 'sale'
      and not exists (select 1 from public.sales_payments g where g.org_id = m.org_id and g.sale_id = m.doc_id and g.cash_move_id = coalesce(m.reverses_move_id, m.id))
    union all
    select m.id from public.stock_moves m
    left join public.sales_lines l on l.org_id = m.org_id and l.id = m.doc_line_id and l.sale_id = m.doc_id
    where m.doc_kind = 'sale' and (l.id is null or m.item_id <> l.item_id or m.warehouse_id <> l.warehouse_id)
  ) as v
  union all
  -- ٥) الرقم: بنوع المخزن (العلف FD، والأدوية MD، والباقي MS) وسنة تاريخ البيع، ولكلّ (منشأة، نوع، سنة) الأرقام 1…last_no بلا فجوة ولا تكرار.
  select 'sale_numbers', (
    select count(*) from public.sales_invoices s join public.warehouses w on w.org_id = s.org_id and w.id = s.warehouse_id
    where split_part(s.doc_no, '-', 1) <> private.sale_doc_kind(w.kind) or split_part(s.doc_no, '-', 2) <> to_char(s.sold_on, 'YYYY')
  ) + (
    select count(*) from (
      select s.org_id, split_part(s.doc_no, '-', 1) as kind, split_part(s.doc_no, '-', 2)::int as year, count(*) as items,
        count(distinct split_part(s.doc_no, '-', 3)::int) as distinct_no, min(split_part(s.doc_no, '-', 3)::int) as min_no, max(split_part(s.doc_no, '-', 3)::int) as max_no
      from public.sales_invoices s group by 1, 2, 3
    ) as g
    full join (select * from public.doc_counters where kind in ('FD', 'MD', 'MS')) as c on c.org_id = g.org_id and c.kind = g.kind and c.year = g.year
    where g.org_id is null or c.org_id is null or g.items <> g.distinct_no or g.min_no <> 1 or g.max_no <> c.last_no
  )
$$;

-- public.verify_ledger كما في 0010_supplier_returns_revaluations.sql.
create or replace function public.verify_ledger() returns table (check_name text, violations bigint)
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_claims text := current_setting('request.jwt.claims', true);
  v_sub text := current_setting('request.jwt.claim.sub', true);
  v_bad bigint := 0;
  v_org record;
  v_user uuid;
  v_report jsonb;
  v_cash jsonb;
begin
  return query
  with rem as (
    select e.org_id, e.id, e.party_id, e.book_id, e.kind, e.amount, e.reverses_entry_id, e.doc_kind, e.doc_no, e.on_date,
      abs(e.amount) - coalesce((
        select sum(a.amount) from public.party_allocations a
        where a.org_id = e.org_id and a.party_id = e.party_id and a.book_id = e.book_id
          and ((e.amount > 0 and a.debit_entry_id = e.id) or (e.amount < 0 and a.credit_entry_id = e.id))
      ), 0) as remaining
    from public.party_entries e
  )
  -- 1. المتبقّي المقداري بين صفر و|المبلغ|.
  select 'entry_remaining_range'::text, count(*) from rem where remaining < 0 or remaining > abs(amount)
  union all
  -- 2. لكل (جهة، دفتر): Σ المبالغ = Σ متبقّي الموجبة − Σ متبقّي السالبة (يلزم من 3، وينفحص بمصدره).
  select 'book_balance_identity', count(*) from (
    select org_id, party_id, book_id from rem group by org_id, party_id, book_id
    having sum(amount) <> coalesce(sum(remaining) filter (where amount > 0), 0) - coalesce(sum(remaining) filter (where amount < 0), 0)
  ) as x
  union all
  -- 3. كل توزيع بين قيد موجب وقيد سالب لنفس (الجهة، الدفتر) المكتوبين عليه، والعكس بنفس قيديه ومبلغه المعاكس.
  select 'allocation_pairs', count(*) from public.party_allocations a
  left join public.party_entries d on d.org_id = a.org_id and d.id = a.debit_entry_id
  left join public.party_entries c on c.org_id = a.org_id and c.id = a.credit_entry_id
  left join public.party_allocations o on o.org_id = a.org_id and o.id = a.reverses_allocation_id
  where d.id is null or c.id is null or d.amount <= 0 or c.amount >= 0
    or d.party_id <> a.party_id or d.book_id <> a.book_id or c.party_id <> a.party_id or c.book_id <> a.book_id
    or (a.reverses_allocation_id is not null and (o.id is null or o.debit_entry_id <> a.debit_entry_id or o.credit_entry_id <> a.credit_entry_id
      or o.amount <> -a.amount or o.reverses_allocation_id is not null))
  union all
  -- 4. كل قيد عكسي بنوع أصله وبمبلغه المعاكس، ومتوزّع بالكامل على أصله (زوج مغلق).
  select 'reversal_pairs', count(*) from public.party_entries r
  join public.party_entries o on o.org_id = r.org_id and o.id = r.reverses_entry_id
  where o.kind <> r.kind or r.amount <> -o.amount or o.reverses_entry_id is not null or o.party_id <> r.party_id or o.book_id <> r.book_id
    or coalesce((select sum(a.amount) from public.party_allocations a where a.org_id = r.org_id
      and ((a.debit_entry_id = r.id and a.credit_entry_id = o.id) or (a.debit_entry_id = o.id and a.credit_entry_id = r.id))), 0) <> abs(o.amount)
  union all
  -- 5. مبالغ الدفاتر والتوزيع والصناديق بدينار صحيح.
  select 'whole_dinar', (select count(*) from public.party_entries where amount <> round(amount, 0))
    + (select count(*) from public.party_allocations where amount <> round(amount, 0))
    + (select count(*) from public.cash_moves where amount <> round(amount, 0))
  union all
  -- 6. النوع وإشارته (FOUNDATION ٣١٣)، والعكسي بالإشارة المعاكسة.
  select 'kind_sign', count(*) from public.party_entries
  where (kind in ('invoice', 'payout', 'supplier_return') and (amount > 0) <> (reverses_entry_id is null))
    or (kind in ('purchase', 'bill', 'payment', 'return') and (amount < 0) <> (reverses_entry_id is null))
    or kind not in ('invoice', 'purchase', 'bill', 'payment', 'payout', 'return', 'supplier_return', 'forgiveness', 'opening', 'adjustment', 'offset')
  union all
  -- 7. كل قيد قبض أو دفع (أصلاً وعكساً) بحركة صندوق وحدة بالاتّجاه المعاكس.
  select 'payment_cash_moves', count(*) from public.party_entries e
  where e.kind in ('payment', 'payout')
    and (select count(*) from public.cash_moves m where m.org_id = e.org_id and m.party_entry_id = e.id and m.amount = -e.amount) <> 1
  union all
  -- 8. كل حركة صندوق مربوطة بمصدرها: القبض بقيد payment والدفع بقيد payout وبالمبلغ المعاكس، والمصروف (WP5) بمصروف واحد يشير إلها
  --    وبمستند expense؛ ودفعة الاستلام (WP6) بقيد payout مستنده الاستلام وبمبلغه المعاكس، وتحميله بتحميل واحد يشير إلها وبمبلغه؛ والافتتاح بلا مستند.
  select 'cash_move_sources', count(*) from public.cash_moves m
  left join public.party_entries e on e.org_id = m.org_id and e.id = m.party_entry_id
  where (m.kind = 'party_payment' and (e.id is null or e.kind <> 'payment' or m.amount <> -e.amount))
    or (m.kind = 'party_payout' and (e.id is null or e.kind <> 'payout' or e.doc_kind is not null or m.amount <> -e.amount))
    or (m.kind = 'receipt_paid' and (e.id is null or e.kind <> 'payout' or e.doc_kind is distinct from 'receipt' or m.doc_kind is distinct from 'receipt'
      or m.doc_id is distinct from e.doc_id or m.amount <> -e.amount))
    or (m.kind = 'receipt_charge' and (m.doc_kind is distinct from 'receipt' or m.party_entry_id is not null
      or (m.reverses_move_id is null and (select count(*) from public.receipt_charges c where c.org_id = m.org_id and c.cash_move_id = m.id
        and c.amount = -m.amount and c.doc_id = m.doc_id) <> 1)))
    or (m.kind = 'expense' and (m.doc_kind is distinct from 'expense' or m.party_entry_id is not null
      or (select count(*) from public.expenses x where x.org_id = m.org_id and x.cash_move_id = m.id) <> 1))
    or (m.kind = 'opening' and (m.doc_kind is not null or m.party_entry_id is not null))
    or (m.kind = 'transfer' and (m.doc_kind is distinct from 'cash_transfer' or m.party_entry_id is not null))
  union all
  -- 8. والعكس: كل حركة عكسية بنفس صندوق أصلها ونوعه ومستنده وبمبلغه المعاكس، مرّة وحدة؛ وحركة القيد العكسي لقيده العكسي.
  select 'cash_move_reversals', count(*) from public.cash_moves r
  join public.cash_moves o on o.org_id = r.org_id and o.id = r.reverses_move_id
  where o.account_id <> r.account_id or o.kind <> r.kind or r.amount <> -o.amount or o.reverses_move_id is not null
    or o.doc_kind is distinct from r.doc_kind or o.doc_id is distinct from r.doc_id
    or (o.party_entry_id is not null and not exists (select 1 from public.party_entries x where x.org_id = r.org_id and x.id = r.party_entry_id
      and x.reverses_entry_id = o.party_entry_id))
  union all
  -- 8. النقل: وجهان أصليان بصندوقين مختلفين ومجموعهما صفر لكل مستند.
  select 'cash_transfer_legs', count(*) from (
    select org_id, doc_id from public.cash_moves where kind = 'transfer' and reverses_move_id is null group by org_id, doc_id
    having count(*) <> 2 or sum(amount) <> 0 or count(distinct account_id) <> 2
  ) as x
  union all
  -- 8. رصيد افتتاحي فعّال واحد لكل صندوق.
  select 'cash_opening_once', count(*) from (
    select o.org_id, o.account_id from public.cash_moves o
    where o.kind = 'opening' and o.reverses_move_id is null and not exists (select 1 from public.cash_moves r where r.org_id = o.org_id and r.reverses_move_id = o.id)
    group by o.org_id, o.account_id having count(*) > 1
  ) as x
  union all
  -- رصيد افتتاحي فعّال واحد لكل (جهة، دفتر) (E20: المعكوس ما ينحسب).
  select 'party_opening_once', count(*) from (
    select o.org_id, o.party_id, o.book_id from public.party_entries o
    where o.kind = 'opening' and o.reverses_entry_id is null and not exists (select 1 from public.party_entries r where r.org_id = o.org_id and r.reverses_entry_id = o.id)
    group by o.org_id, o.party_id, o.book_id having count(*) > 1
  ) as x
  union all
  -- 10. اكتمال التوزيع (القاعدة 27): ما يجتمع بنفس (الجهة، الدفتر) متبقٍّ موجب ومتبقٍّ سالب.
  select 'allocation_completeness', count(*) from (
    select org_id, party_id, book_id from rem where remaining > 0 group by org_id, party_id, book_id
    having bool_or(amount > 0) and bool_or(amount < 0)
  ) as x
  union all
  -- 11. الترقيم: لكل (منشأة، نوع، سنة) بالعدّاد، الأصول المرقّمة (القبض RC والدفع PY المستقلّان، والتحويل TR من 0007) بأرقام
  --     1…last_no بلا فجوة ولا تكرار، وكل رقم بنوعه وسنة تاريخه، وماكو رقم بلا عدّاد. كل حزمة جاية تزيد مصدرها (SU وCT وPU وRT).
  select 'doc_numbers', (
    select count(*) from (
      select n.org_id, n.kind, n.year, count(*) as items, count(distinct n.no) as distinct_no, min(n.no) as min_no, max(n.no) as max_no
      from (
        select e.org_id, split_part(e.doc_no, '-', 1) as kind, split_part(e.doc_no, '-', 2)::int as year, split_part(e.doc_no, '-', 3)::int as no
        from public.party_entries e
        where e.reverses_entry_id is null and e.doc_kind is null and e.doc_no is not null
        union all
        -- TR (0007): التحويل المرحَّل أو الملغى بعد ترحيله برقمه.
        select t.org_id, split_part(t.doc_no, '-', 1), split_part(t.doc_no, '-', 2)::int, split_part(t.doc_no, '-', 3)::int
        from public.transfers t where t.doc_no is not null
        union all
        -- SU وCT (0008): الصرف المرحَّل والجرد الموافَق عليه (والملغى بعد ترحيله) برقمه.
        select u.org_id, split_part(u.doc_no, '-', 1), split_part(u.doc_no, '-', 2)::int, split_part(u.doc_no, '-', 3)::int
        from public.stock_uses u where u.doc_no is not null
        union all
        select k.org_id, split_part(k.doc_no, '-', 1), split_part(k.doc_no, '-', 2)::int, split_part(k.doc_no, '-', 3)::int
        from public.stock_counts k where k.doc_no is not null
        union all
        -- PU (0009): الاستلام المرحَّل (والملغى بعد ترحيله) برقمه.
        select r.org_id, split_part(r.doc_no, '-', 1), split_part(r.doc_no, '-', 2)::int, split_part(r.doc_no, '-', 3)::int
        from public.receipts r where r.doc_no is not null
        union all
        -- RT (0010): المرتجع المرحَّل (والملغى بعد ترحيله) برقمه.
        select s.org_id, split_part(s.doc_no, '-', 1), split_part(s.doc_no, '-', 2)::int, split_part(s.doc_no, '-', 3)::int
        from public.supplier_returns s where s.doc_no is not null
      ) as n
      group by n.org_id, n.kind, n.year
    ) as g
    full join (select * from public.doc_counters where kind in ('RC', 'PY', 'TR', 'SU', 'CT', 'PU', 'RT')) as c on c.org_id = g.org_id and c.kind = g.kind and c.year = g.year
    where g.org_id is null or c.org_id is null or g.items <> g.distinct_no or g.min_no <> 1 or g.max_no <> c.last_no or g.distinct_no <> c.last_no
  ) + (
    select count(*) from public.party_entries e
    where e.reverses_entry_id is null and e.doc_kind is null
      and ((e.kind = 'payment' and (e.doc_no is null or e.doc_no !~ '^RC-')) or (e.kind = 'payout' and (e.doc_no is null or e.doc_no !~ '^PY-'))
        or (e.kind not in ('payment', 'payout') and e.doc_no is not null)
        or (e.doc_no is not null and split_part(e.doc_no, '-', 2) <> to_char(e.on_date, 'YYYY')))
  ) + (
    -- التحويل: المرحَّل (والملغى بعد ترحيله) برقم TR بسنة تاريخه، والمسوّدة والمطويّة بلا رقم.
    select count(*) from public.transfers t
    where (t.posted_at is null and t.doc_no is not null)
      or (t.posted_at is not null and (t.doc_no is null or t.doc_no !~ '^TR-' or split_part(t.doc_no, '-', 2) <> to_char(t.moved_on, 'YYYY')))
  ) + (
    -- الصرف برقم SU بسنة تاريخه، والجرد الموافَق عليه برقم CT بسنة تاريخه، وغير المرحَّل بلا رقم.
    select count(*) from public.stock_uses u
    where (u.posted_at is null and u.doc_no is not null)
      or (u.posted_at is not null and (u.doc_no is null or u.doc_no !~ '^SU-' or split_part(u.doc_no, '-', 2) <> to_char(u.used_on, 'YYYY')))
  ) + (
    select count(*) from public.stock_counts k
    where (k.posted_at is null and k.doc_no is not null)
      or (k.posted_at is not null and (k.doc_no is null or k.doc_no !~ '^CT-' or split_part(k.doc_no, '-', 2) <> to_char(k.counted_on, 'YYYY')))
  ) + (
    -- الاستلام برقم PU بسنة تاريخه، والمسوّدة والمطويّة بلا رقم (والملغى بعد ترحيله يبقى برقمه).
    select count(*) from public.receipts r
    where (r.posted_at is null and r.doc_no is not null)
      or (r.posted_at is not null and (r.doc_no is null or r.doc_no !~ '^PU-' or split_part(r.doc_no, '-', 2) <> to_char(r.received_on, 'YYYY')))
  ) + (
    -- المرتجع برقم RT بسنة تاريخه (0010)، والمسوّدة والمطويّة بلا رقم (والملغى بعد ترحيله يبقى برقمه).
    select count(*) from public.supplier_returns s
    where (s.posted_at is null and s.doc_no is not null)
      or (s.posted_at is not null and (s.doc_no is null or s.doc_no !~ '^RT-' or split_part(s.doc_no, '-', 2) <> to_char(s.returned_on, 'YYYY')))
  )
  union all
  -- 14. المصاريف (WP5، E10): كل مصروف نقدي بحركة صندوق expense بمستنده وصندوقه وتاريخه وبمبلغه المعاكس، وبالدين بقيد bill بجهته
  --     ودفتر وحدته وتاريخه وبمبلغه المعاكس؛ والعكسي بعكس حركة أصله أو قيده؛ والنقدي وبالدين بدينار صحيح؛ وكل قيد bill بمستند
  --     expense بمصروفه، والمصروف بمصدره الصحيح (stock للصرف والجرد بس).
  select 'expense_sources', (
    select count(*) from public.expenses e
    left join public.cash_moves m on m.org_id = e.org_id and m.id = e.cash_move_id
    left join public.party_entries p on p.org_id = e.org_id and p.id = e.party_entry_id
    left join public.expenses o on o.org_id = e.org_id and o.id = e.reverses_id
    where (e.source = 'cash' and (m.id is null or m.kind <> 'expense' or m.amount <> -e.amount or m.account_id is distinct from e.account_id
        or m.doc_kind is distinct from 'expense' or m.doc_id is distinct from coalesce(e.reverses_id, e.id) or m.on_date <> e.on_date
        or (m.reverses_move_id is null) <> (e.reverses_id is null) or (e.reverses_id is not null and m.reverses_move_id is distinct from o.cash_move_id)))
      or (e.source = 'credit' and (p.id is null or p.kind <> 'bill' or p.amount <> -e.amount or p.party_id is distinct from e.party_id
        or p.book_id is distinct from e.book_id or p.doc_kind is distinct from 'expense' or p.doc_id is distinct from coalesce(e.reverses_id, e.id)
        or p.on_date <> e.on_date or (p.reverses_entry_id is null) <> (e.reverses_id is null)
        or (e.reverses_id is not null and p.reverses_entry_id is distinct from o.party_entry_id)
        or not exists (select 1 from public.ledger_books b where b.org_id = e.org_id and b.id = e.book_id and b.division_id = e.division_id)))
      or (e.source in ('cash', 'credit') and e.amount <> round(e.amount, 0))
      or (e.source = 'stock' and e.doc_kind not in ('stock_use', 'count'))
  ) + (
    select count(*) from public.party_entries p
    where p.doc_kind = 'expense' and (p.kind <> 'bill'
      or (select count(*) from public.expenses x where x.org_id = p.org_id and x.party_entry_id = p.id) <> 1)
  )
  union all
  -- E14: وحدة بيها قيد جهة أو مصروف مختومة بأوّل ترحيل (first_posted_at)، فيوم تشغيلها متجمّد (mark_division_posted بكل دالّة ترحيل).
  select 'posted_division_stamped', count(*) from public.divisions d
  where d.first_posted_at is null
    and (exists (select 1 from public.party_entries e join public.ledger_books b on b.org_id = e.org_id and b.id = e.book_id where b.org_id = d.org_id and b.division_id = d.id)
      or exists (select 1 from public.expenses x where x.org_id = d.org_id and x.division_id = d.id));

  -- 9. التقارير = المعادلة من الصفوف الخام، لكل منشأة بيها قيود أو حركات، بهويّة مالك حيّ منها (التقرير invoker، والدالّة صاحبة
  --    الجداول فتشوف كل صفوف المنشأة). الهويّة ترجع كما كانت بالآخر. المقارنة is distinct from: مفتاح غايب (NULL) فرق، مو صفر.
  for v_org in select x.org_id from (select org_id from public.party_entries union select org_id from public.cash_moves) as x order by 1 loop
    select m.user_id into v_user from public.members m
    where m.org_id = v_org.org_id and m.role = 'owner' and m.archived_at is null and m.accepted_at is not null and private.account_live(m.user_id)
    order by m.created_at, m.id limit 1;
    continue when v_user is null;
    perform set_config('request.jwt.claims', jsonb_build_object('sub', v_user, 'role', 'authenticated')::text, true);
    perform set_config('request.jwt.claim.sub', v_user::text, true);
    begin
      v_report := public.report_accounts_summary(date '2000-01-01', date '9999-12-31');
      v_cash := public.report_cash_balances(date '2000-01-01', date '9999-12-31');
      v_bad := v_bad + (
        select count(*) from public.divisions d
        left join lateral (
          select coalesce(sum(greatest(s.balance, 0)), 0) as receivable, coalesce(sum(greatest(-s.balance, 0)), 0) as payable
          from (
            select sum(e.amount) as balance from public.party_entries e join public.ledger_books b on b.org_id = e.org_id and b.id = e.book_id
            where e.org_id = d.org_id and b.division_id = d.id group by e.party_id, e.book_id
          ) as s
        ) as raw on true
        left join lateral (
          select x from jsonb_array_elements(v_report -> 'divisions') as x where x ->> 'division_id' = d.id::text
        ) as rep on true
        where d.org_id = v_org.org_id and d.archived_at is null
          and (rep.x is null or (rep.x ->> 'receivable')::numeric is distinct from raw.receivable or (rep.x ->> 'payable')::numeric is distinct from raw.payable)
      ) + (
        select count(*) from public.cash_accounts a
        left join lateral (select x from jsonb_array_elements(v_cash -> 'accounts') as x where x ->> 'account_id' = a.id::text) as rep on true
        where a.org_id = v_org.org_id
          and (rep.x is null or (rep.x ->> 'closing')::numeric is distinct from coalesce((select sum(m.amount) from public.cash_moves m where m.org_id = a.org_id and m.account_id = a.id), 0))
      ) + (
        case when (v_report -> 'project' ->> 'receivable')::numeric is distinct from coalesce((select sum((x ->> 'receivable')::numeric) from jsonb_array_elements(v_report -> 'divisions') as x), 0)
          or (v_report -> 'project' ->> 'payable')::numeric is distinct from coalesce((select sum((x ->> 'payable')::numeric) from jsonb_array_elements(v_report -> 'divisions') as x), 0)
        then 1 else 0 end
      );
    exception when others then
      v_bad := v_bad + 1;
    end;
  end loop;
  perform set_config('request.jwt.claims', coalesce(v_claims, ''), true);
  perform set_config('request.jwt.claim.sub', coalesce(v_sub, ''), true);
  return query select 'report_formulas'::text, v_bad;
end
$$;

-- public.verify_stock كما في 0044_account_sections.sql.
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

-- ٢) الكتّاب والقارئ والثابت، ثمّ المساعدات (لا شيء منها يأخذ صفّ جدول جديد في توقيعه).
drop function if exists public.correct_sale(uuid, uuid, text, uuid, uuid, uuid, date, jsonb, numeric, jsonb, text);
drop function if exists public.void_sale_return(uuid, text, uuid);
drop function if exists public.record_sale_return(uuid, uuid, uuid, date, jsonb, jsonb, text);
drop function if exists public.sale_return_detail(uuid);
drop function if exists public.verify_sale_returns();
drop function if exists private.sale_return_void_block(uuid);
drop function if exists private.sale_return_block(uuid);
drop function if exists private.sale_return_result(uuid);
drop function if exists private.sale_return_refunded(uuid);
drop function if exists private.sale_return_credit(uuid);
drop function if exists private.sale_unit_qty_text(numeric, text, text, numeric);
drop function if exists private.sale_return_split(numeric, numeric, numeric, numeric, numeric, numeric, boolean);
drop function if exists private.sale_line_left(uuid);

-- ٣) سياسة نطاق سجلّ التدقيق، ثمّ الجداول الأربعة من الفرع إلى الأصل (سياساتها ومحفّزاتها وفهارسها معها).
drop policy if exists audit_log_sale_return_scope on public.audit_log;
drop table if exists public.sales_return_refunds;
drop table if exists public.sales_return_lines;
drop table if exists public.sale_corrections;
drop table if exists public.sales_returns;

-- ٤) قيود القوائم كما كانت: نوع الحركة ومصدر الدفعة كما في 0029 (بلا sale_return)، والعدّاد كما في 0044 (بلا SR)؛ بنمط 0029: not valid إن بقي صفّ
--    من الجديد (الكتلة الأولى تمنعه، فلا يبقى إلّا بلاها).
do $$
begin
  if exists (select 1 from pg_constraint where conname = 'stock_moves_doc_kind_check' and conrelid = 'public.stock_moves'::regclass
    and pg_get_constraintdef(oid) like '%sale_return%') then
    alter table public.stock_moves drop constraint stock_moves_doc_kind_check;
    if exists (select 1 from public.stock_moves m where m.doc_kind = 'sale_return') then
      alter table public.stock_moves add constraint stock_moves_doc_kind_check
        check (doc_kind in ('opening', 'receipt', 'supplier_return', 'receipt_revalue', 'transfer', 'count', 'stock_use', 'production', 'flock_issue',
          'conversion', 'sale', 'flock_return')) not valid;
    else
      alter table public.stock_moves add constraint stock_moves_doc_kind_check
        check (doc_kind in ('opening', 'receipt', 'supplier_return', 'receipt_revalue', 'transfer', 'count', 'stock_use', 'production', 'flock_issue',
          'conversion', 'sale', 'flock_return'));
    end if;
  end if;
  if exists (select 1 from pg_constraint where conname = 'stock_lots_source_kind_check' and conrelid = 'public.stock_lots'::regclass
    and pg_get_constraintdef(oid) like '%sale_return%') then
    alter table public.stock_lots drop constraint stock_lots_source_kind_check;
    if exists (select 1 from public.stock_lots l where l.source_kind = 'sale_return') then
      alter table public.stock_lots add constraint stock_lots_source_kind_check
        check (source_kind in ('opening', 'receipt', 'transfer', 'count_gain', 'production', 'conversion', 'flock_return')) not valid;
    else
      alter table public.stock_lots add constraint stock_lots_source_kind_check
        check (source_kind in ('opening', 'receipt', 'transfer', 'count_gain', 'production', 'conversion', 'flock_return'));
    end if;
  end if;
  if exists (select 1 from pg_constraint where conname = 'doc_counters_kind_check' and conrelid = 'public.doc_counters'::regclass
    and pg_get_constraintdef(oid) like '%''SR''%') then
    alter table public.doc_counters drop constraint doc_counters_kind_check;
    if exists (select 1 from public.doc_counters c where c.kind = 'SR') then
      alter table public.doc_counters add constraint doc_counters_kind_check
        check (kind in ('PU', 'RT', 'TR', 'CT', 'SU', 'RC', 'PY', 'OF', 'PD', 'FI', 'CV', 'FD', 'MD', 'MS', 'WT', 'BR', 'FR', 'UR', 'UP')) not valid;
    else
      alter table public.doc_counters add constraint doc_counters_kind_check
        check (kind in ('PU', 'RT', 'TR', 'CT', 'SU', 'RC', 'PY', 'OF', 'PD', 'FI', 'CV', 'FD', 'MD', 'MS', 'WT', 'BR', 'FR', 'UR', 'UP'));
    end if;
  end if;
end
$$;
