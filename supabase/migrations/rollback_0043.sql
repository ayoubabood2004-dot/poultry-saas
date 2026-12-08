-- rollback_0043 — تراجع «أرقام التقرير المكتوب» (0043_story_counts): يرجّع public.day_balance_sections كما في 0040 حرفاً بحرف (المنح باقٍ: create or
--   replace لا يغيّره)، ويُسقط public.story_counts وpublic.verify_story_counts. لا جدول جديد ولا بيانات يحملها 0043 وحده، فلا طريق رفض.
-- تنعاد بأمان: drop if exists، وcreate or replace.

set lock_timeout = '5s';

-- ١) الدوالّ الجديدة.
drop function if exists public.verify_story_counts();
drop function if exists public.story_counts(date, date);

-- ٢) الرصيد اليوميّ كما في 0040 (بلا entered).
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
    select m.item_id, sum(m.qty) as qty from public.stock_moves m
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
        'mark', private.item_mark_json(mk), 'state', private.stock_state(coalesce(b.qty, 0), mk.low_qty)) as j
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
