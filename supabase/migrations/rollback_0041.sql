-- rollback_0041 — تراجع «ترتيب القاعات ودفتر المادّة» (0041_hall_order_ledger): يرجّع public.flocks_overview كما في 0038 وpublic.halls_day كما في 0039
--   وpublic.weigh_ticket_options وprivate.stock_doc_memo كما في 0029 وpublic.vaccine_board كما في 0030 حرفاً بحرف (المنح باقٍ: create or replace لا
--   يغيّره)، ويُسقط الدوالّ الجديدة وجدول الترتيب.
-- **طريق رفض**: ترتيب قاعات محفوظ لحقل (بقاعات) يوقف التراجع بصوت بلا أن يغيّر شيئاً (إسقاط الجدول يضيعه). وصفّ حقل بلا ترتيب (أنشأته إعادةٌ بالترتيب
--   نفسه، فقائمته فارغة) لا يوقفه: لا شيء فيه يضيع. وما بعد الكتلة يكمل على كلّ بيانات (يُسقطها)، فضابط المشغّل يرى التراجع يكمل بلاها.
-- تنعاد بأمان: drop if exists، وcreate or replace.

set lock_timeout = '5s';

lock table public.hall_orders in access exclusive mode;

-- ٠) طريق الرفض.
do $$
declare
  v_orders bigint;
begin
  select count(*) into v_orders from public.hall_orders where cardinality(hall_ids) > 0;
  if v_orders > 0 then
    raise exception 'rollback_blocked' using hint = format('يوجد %s ترتيب قاعات محفوظ لحقل، والتراجع يمسحه. لا تراجع لـ0041 بعد استعمالها.', v_orders);
  end if;
end
$$;

-- ١) الدوالّ الجديدة.
drop function if exists public.site_hall_order(uuid);
drop function if exists public.set_hall_order(uuid, uuid[], uuid[]);
drop function if exists public.item_ledger(uuid, uuid, date, boolean);
drop function if exists public.verify_hall_order();

-- ٢) القرّاء كما في 0038 و0039 و0029 و0030، وبيان الحركة كما في 0029.
create or replace function public.flocks_overview() returns jsonb
language plpgsql stable security definer set search_path = public, pg_temp as $$
declare
  v_org uuid := public.auth_org();
  v_manage boolean;
  v_today date := public.app_today();
begin
  perform private.require('read');
  v_manage := public.can('flock.manage');
  return jsonb_build_object(
    'today', public.app_today(),
    'sites', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', s.id, 'name', s.name, 'division_id', s.division_id, 'kind', d.kind, 'can_manage', v_manage,
        'halls', coalesce((
          select jsonb_agg(jsonb_build_object(
            'id', h.id, 'name', h.name, 'capacity', h.capacity, 'version', h.version, 'sections', h.sections,
            'flock', (select private.flock_summary(f) from public.flocks f where f.org_id = h.org_id and f.hall_id = h.id and f.status in ('preparing', 'active'))
          ) order by h.name, h.id)
          from public.halls h where h.org_id = s.org_id and h.site_id = s.id and h.archived_at is null
        ), '[]'::jsonb)
      ) order by d.kind, s.name, s.id)
      from public.sites s join public.divisions d on d.org_id = s.org_id and d.id = s.division_id
      where s.org_id = v_org and s.archived_at is null and s.kind = 'farm' and d.kind in ('broiler', 'layer') and d.archived_at is null
        and public.in_scope_site(s.id)
    ), '[]'::jsonb),
    -- 0036: الأعلاف للإرسال من الجولة كما في hall_sheet بلا last: كلّ علف فعّال في المنشأة له اليوم متاح في مخزن علف (أكبر ما في مخزن واحد: ما يأخذه
    -- إرسال واحد)، بوحدات تعبئته، بترتيب الاسم. كمية بلا مال.
    'feed_items', coalesce((select jsonb_agg(jsonb_build_object('item_id', q.id, 'name', q.name, 'base_unit', q.base_unit, 'on_hand', round(q.on_hand, 3)::text,
        'units', q.units) order by q.name_norm collate "C", q.id)
      from (
        select i.id, i.name, i.name_norm, i.base_unit,
          coalesce((select max(s.available) from public.warehouses w cross join lateral private.stock_at(i.id, w.id, v_today) as s
            where w.org_id = i.org_id and w.kind = 'feed' and w.archived_at is null and public.in_scope_wh(w.id)), 0) as on_hand,
          coalesce((select jsonb_agg(jsonb_build_object('id', u.id, 'name', u.label, 'base_qty', u.factor_to_base::text)
              order by u.is_default desc, u.factor_to_base, u.label collate "C", u.id)
            from public.item_units u where u.org_id = i.org_id and u.item_id = i.id and u.archived_at is null and u.party_id is null), '[]'::jsonb) as units
        from public.items i
        where i.org_id = v_org and i.archived_at is null and i.kind = 'feed'
      ) as q
      where q.on_hand > 0), '[]'::jsonb));
end
$$;

create or replace function public.halls_day(p_on date) returns jsonb
language plpgsql stable security definer set search_path = public, pg_temp as $$
declare
  v_org uuid := public.auth_org();
  v_today date := public.app_today();
  v_on date := coalesce(p_on, v_today);
  v_sites jsonb;
begin
  perform private.require('read');
  if v_on > v_today then
    raise exception 'future_day' using hint = 'لا تقرير ليوم لم يأتِ بعد.';
  end if;
  select coalesce(jsonb_agg(jsonb_build_object('id', s.id, 'name', s.name, 'halls', s.halls, 'totals', private.halls_day_totals(s.halls))
      order by s.name collate "C", s.id), '[]'::jsonb)
  into v_sites
  from (
    select t.id, t.name, jsonb_agg(jsonb_build_object('hall_id', h.id, 'hall_name', h.name, 'kind', d.kind,
        'flock', case when q.id is not null then private.report_day(q.f, v_on, v_today) end,
        'carry', case when q.id is null then private.hall_carry(h.id, v_on) else '[]'::jsonb end) order by h.name collate "C", h.id) as halls
    from public.halls h
    join public.sites t on t.org_id = h.org_id and t.id = h.site_id
    join public.divisions d on d.org_id = h.org_id and d.id = h.division_id
    left join lateral (
      select x.id, x as f from public.flocks x
      where x.org_id = h.org_id and x.hall_id = h.id and x.placed_on is not null and x.placed_on <= v_on
        and (x.closed_on is null or v_on <= x.closed_on) and x.status <> 'void'
      order by x.placed_on desc, x.id
      limit 1) as q on true
    where h.org_id = v_org and public.in_scope_site(h.site_id) and (h.archived_at is null or q.id is not null)
    group by t.id, t.name
  ) as s;
  return jsonb_build_object(
    'on', v_on,
    'today', v_today,
    'prev', exists (select 1 from public.flocks x where x.org_id = v_org and x.placed_on < v_on and x.status <> 'void' and public.in_scope_site(x.site_id)),
    'next', v_on < v_today,
    'sites', v_sites,
    'totals', private.halls_day_totals(coalesce((select jsonb_agg(e.h order by s.n, e.n)
      from jsonb_array_elements(v_sites) with ordinality as s(site, n)
      cross join lateral jsonb_array_elements(s.site -> 'halls') with ordinality as e(h, n)), '[]'::jsonb)));
end
$$;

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
        else format('استهلاك في خلطة %s', r.name) end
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

create or replace function public.weigh_ticket_options(p_site uuid) returns jsonb
language plpgsql stable security definer set search_path = public, pg_temp as $$
declare
  v_org uuid := public.auth_org();
  v_today date := public.app_today();
  v_lock date;
  s public.sites;
  v_kind text;
begin
  perform private.require('read');
  if p_site is null then
    return jsonb_build_object('today', v_today, 'can_create', public.can('weigh_ticket.draft'),
      'sites', coalesce((select jsonb_agg(jsonb_build_object('site_id', x.id, 'name', x.name,
          'halls_with_flock', (select count(*)::int from public.halls h join public.flocks f on f.org_id = h.org_id and f.hall_id = h.id and f.status = 'active'
            where h.org_id = x.org_id and h.site_id = x.id and h.archived_at is null)) order by x.name collate "C", x.id)
        from public.sites x join public.divisions d on d.org_id = x.org_id and d.id = x.division_id
        where x.org_id = v_org and x.kind = 'farm' and d.kind = 'broiler' and x.archived_at is null and public.in_scope_site(x.id)), '[]'::jsonb));
  end if;
  select * into s from public.sites x where x.org_id = v_org and x.id = p_site;
  if s.id is null then
    raise exception 'site_not_found' using hint = 'هذا الحقل غير موجود في منشأتك. حدّث الشاشة.';
  end if;
  if not public.in_scope_site(s.id) then
    raise exception 'out_of_scope' using hint = 'هذا الحقل خارج نطاقك.';
  end if;
  select d.kind into v_kind from public.divisions d where d.org_id = s.org_id and d.id = s.division_id;
  if s.kind <> 'farm' or v_kind is distinct from 'broiler' then
    raise exception 'site_not_broiler' using hint = 'تذكرة الوزن لحقول اللحم في هذه النسخة؛ بيع الدجاج المستبعد يأتي لاحقاً.';
  end if;
  select l.locked_through into v_lock from public.period_locks l where l.org_id = v_org;
  return jsonb_build_object(
    'site', jsonb_build_object('site_id', s.id, 'name', s.name, 'division_id', s.division_id, 'archived', s.archived_at is not null),
    'today', v_today,
    'earliest_on', greatest(v_today - 7, v_lock + 1),
    'last_crate_kg', (select t.crate_kg::text from public.weigh_tickets t where t.org_id = v_org and t.status = 'done' and t.crate_kg is not null
      order by t.finished_at desc, t.id limit 1),
    'halls', coalesce((select jsonb_agg(jsonb_build_object('hall_id', h.id, 'name', h.name,
        'flock', case when f.id is not null then jsonb_build_object('id', f.id, 'placed_on', f.placed_on,
          'age', v_today - f.placed_on + f.age_days_at_placement, 'live', private.flock_live(f), 'ticketed', private.flock_ticketed(f.id, null)) end)
        order by h.name collate "C", h.id)
      from public.halls h
      left join public.flocks f on f.org_id = h.org_id and f.hall_id = h.id and f.status = 'active' and f.kind = 'broiler'
      where h.org_id = v_org and h.site_id = s.id and h.archived_at is null), '[]'::jsonb),
    'can_create', public.can('weigh_ticket.draft') and s.archived_at is null);
end
$$;

create or replace function public.vaccine_board() returns jsonb
language plpgsql stable security definer set search_path = public, pg_temp as $$
declare
  v_org uuid := public.auth_org();
begin
  perform private.require('read');
  return jsonb_build_object(
    'today', public.app_today(),
    'can_edit', public.can('flock.manage'),
    'has_halls', jsonb_build_object(
      'broiler', exists (select 1 from public.halls h join public.divisions d on d.org_id = h.org_id and d.id = h.division_id
        where h.org_id = v_org and h.archived_at is null and d.kind = 'broiler'),
      'layer', exists (select 1 from public.halls h join public.divisions d on d.org_id = h.org_id and d.id = h.division_id
        where h.org_id = v_org and h.archived_at is null and d.kind = 'layer')),
    'vaccines', coalesce((select jsonb_agg(jsonb_build_object('id', x.id, 'name', x.name, 'color', x.color, 'version', x.version,
        'in_use', exists (select 1 from public.flock_vaccinations m where m.org_id = x.org_id and m.vaccine_id = x.id),
        'item', (select jsonb_build_object('id', i.id, 'name', i.name, 'base_unit', i.base_unit) from public.items i where i.org_id = x.org_id and i.id = x.item_id))
        order by x.name_key collate "C", x.id)
      from public.vaccines x where x.org_id = v_org and x.archived_at is null), '[]'::jsonb),
    'programs', (select jsonb_object_agg(k.kind, jsonb_build_object('version', coalesce(p.version, 0), 'end_age', p.end_age,
        'days', coalesce((select jsonb_agg(jsonb_build_object('vaccine_id', d.vaccine_id, 'age_day', d.age_day) order by d.age_day, x.name_key collate "C", x.id)
          from public.vaccine_program_days d join public.vaccines x on x.org_id = d.org_id and x.id = d.vaccine_id
          where d.org_id = v_org and d.kind = k.kind), '[]'::jsonb)))
      from (values ('broiler'), ('layer')) as k(kind)
      left join public.vaccine_programs p on p.org_id = v_org and p.kind = k.kind),
    'halls', coalesce((select jsonb_agg(jsonb_build_object('id', h.id, 'name', h.name, 'site_name', s.name, 'kind', dv.kind,
        'flock', (select jsonb_build_object('id', f.id, 'placed_on', f.placed_on, 'age0', f.age_days_at_placement) from public.flocks f
          where f.org_id = h.org_id and f.hall_id = h.id and f.status = 'active' and f.placed_on is not null),
        'program', case when hp.id is null then null else jsonb_build_object('version', hp.version, 'end_age', hp.end_age,
          'days', coalesce((select jsonb_agg(jsonb_build_object('vaccine_id', d.vaccine_id, 'age_day', d.age_day) order by d.age_day, x.name_key collate "C", x.id)
            from public.hall_vaccine_program_days d join public.vaccines x on x.org_id = d.org_id and x.id = d.vaccine_id
            where d.org_id = v_org and d.hall_id = h.id), '[]'::jsonb)) end)
        order by s.name collate "C", h.name collate "C", h.id)
      from public.halls h
      join public.sites s on s.org_id = h.org_id and s.id = h.site_id
      join public.divisions dv on dv.org_id = h.org_id and dv.id = h.division_id
      left join public.hall_vaccine_programs hp on hp.org_id = h.org_id and hp.hall_id = h.id and hp.dropped_at is null
      where h.org_id = v_org and h.archived_at is null and dv.kind in ('broiler', 'layer') and public.in_scope_site(h.site_id)), '[]'::jsonb),
    'items', coalesce((select jsonb_agg(jsonb_build_object('id', i.id, 'name', i.name, 'kind', i.kind, 'base_unit', i.base_unit) order by i.name_norm collate "C", i.id)
      from public.items i where i.org_id = v_org and i.archived_at is null and i.kind in ('vaccine', 'medicine')), '[]'::jsonb));
end
$$;

-- ٣) المساعدات والجدول.
drop function if exists private.site_hall_ids(uuid);
drop function if exists private.natural_key(text);
drop function if exists private.batch_text(numeric);
drop table if exists public.hall_orders;
