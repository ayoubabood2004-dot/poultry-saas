-- 0041_hall_order_ledger — ترتيب القاعات بيد المستخدم لكلّ حقل، ودفتر المادّة شهراً بشهر كورقة الإكسل (رسالة الزبون الصوتية وصوره الثلاث 2026-11-30،
--   وكلمة المالك؛ DECISIONS 2026-12-03؛ العقد docs/plans/0041/contract-0041.md القسم «القاعدة»).
-- المشكلة: جدول الحقل يرتّب القاعات باسمها بنقطة الشفرة، فجاءت «قاعة 7» (بالتاء المربوطة) قبل «قاعه 1… 6» (بالهاء) و«قاعه 44» قبل «قاعه 5»، ولا
--   ترتيب يختاره المستخدم («خليلي قابلية الترتيب بالقاعات سهل»)؛ وملفّ المادّة يعرض الحركات دفعةً دفعةً بلا رصيد أوّل الشهر ولا مجموعه، فإنتاج سحب من
--   دفعتين سطران، والمستند الملغى سطران يلغي أحدهما الآخر، والبيان «استهلاك في خلطة X» بلا كمية الدفعة («جرشنا 20 طن… تكتب لي في الملاحظات»).
-- هنا:
--   • public.hall_orders: ترتيب قاعات كلّ حقل (صفّ لكلّ حقل، على نمط store_orders في 0040)، يكتبه public.set_hall_order (flock.manage) بشرط القائمة التي
--     رآها الكاتب (order_changed إن تغيّرت، والإعادة بالترتيب المطلوب نفسه بلا رفض)، والترتيب كاملاً بقاعات الحقل الفعّالة كلّها. مصفوفة بلا مفتاح أجنبيّ
--     (كـstore_orders): قاعة حُذفت بعد الترتيب تبقى معرّفاً لا يُرسم، وpublic.verify_hall_order يعدّ كلّ معرّف ليس قاعةً في حقل قائمته.
--   • private.natural_key: مفتاح ترتيب «طبيعيّ» للاسم (نصّ البحث private.searchable: الأرقام غربية، وبلا تطويل ولا تشكيل، وأشكال الألف والتاء المربوطة
--     والألف المقصورة حرف واحد، واللاتيني صغير بقائمة صريحة لا بـlower()؛ والشرطة والشرطة السفلية فراغ، وفراغ قبل كلّ رقم ملتصق بحرف («قاعه8»
--     كـ«قاعه 8»)؛ ثمّ كلّ سلسلة أرقام مبطَّنة بأصفار إلى 12 خانة)، يُرتَّب به مع collate "C": «قاعة 7» مع «قاعه 1… 6» برقمها، و«قاعه 5» قبل
--     «قاعه 44». مرآته naturalKey في src/domain/naturalOrder.ts. وprivate.site_hall_ids: قاعات الحقل الفعّالة بالترتيب المحفوظ ثمّ بهذا المفتاح ثمّ المعرّف.
--   • public.site_hall_order (read): الحقل وقاعاته بترتيبه لنافذة «رتّب القاعات»، وcan_arrange.
--   • public.flocks_overview (0038) وpublic.halls_day (0039) وpublic.weigh_ticket_options (0029) وpublic.vaccine_board (0030) على أجسامها الأخيرة:
--     قاعات كلّ حقل بالترتيب نفسه بدل الاسم (وحقول لوحة اللقاحات بمفتاح أسمائها)، ولا شيء آخر.
--   • public.item_ledger (read): دفتر (مادّة، مخزن) لشهر: رصيد أوّل الشهر، وسطر لكلّ (يوم، نوع المستند، المستند، أصل أم عكس) بالوارد والصادر والرصيد
--     بعده، والمجموع ورصيد آخر الشهر، وما يملأ كلّ نوع من مستنده نفسه (المورّد أو الزبون، والخلطة وكمية دفعتها، والقاعة وحقلها، والمخزن الآخر، والمادّة
--     الأخرى، وفئة الصرف، وسبب الإلغاء، وملاحظة المستند المكتوبة). والملغى: ما أُلغي في يومه يغيب مع عكسه («كأنه لم يكن»، ولا يتغيّر به رصيد أيّ يوم)
--     ويظهر بـp_voided؛ وما أُلغي في يوم بعده سطران بلاها («ملغى» في يومه و«إلغاء» في يوم إلغائه)، فرصيد كلّ يوم = الرصيد اليوميّ (day_balance) كما
--     أجاب المالك عن الرصيد اليوميّ: «يبقى حتى يوم الإلغاء… والتقرير المطبوع يبقى كما هو». كمّيات بلا مال.
--   • private.stock_doc_memo (0029) في فرع production وحده، وprivate.batch_text: «استهلاك في خلطة X لإنتاج 5 أطنان» (كمية الدفعة بالطنّ بصيغة العدد
--     والمعدود: «طنّ واحد»، «طنّين»، «5 أطنان»، «20 طنّاً»، «100 طنّ»، «2.5 طنّ»؛ من ألف كيلو فأكثر بكيلوات صحيحة، وبالكيلو غيرها). مرآته batchText.
-- تراجع: rollback_0041.sql — يرجّع flocks_overview كما في 0038 وhalls_day كما في 0039 وweigh_ticket_options وstock_doc_memo كما في 0029
--   وvaccine_board كما في 0030 حرفاً بحرف، ويُسقط الدوالّ والجدول الجديدة. **طريق رفض**: ترتيب قاعات محفوظ لحقل يوقف التراجع بصوت بلا أن يغيّر شيئاً
--   (إسقاط الجدول يضيعه).
-- تنعاد بأمان: create table if not exists، وكتلة do تفحص الكتالوج قبل السياسة، وcreate or replace، وrevoke وgrant.

set lock_timeout = '5s';

-- ─── أ. ترتيب القاعات لكلّ حقل ──────────────────────────────────────────────────────────────────────────────────────
create table if not exists public.hall_orders (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null default public.auth_org() references public.orgs (id),
  site_id uuid not null,
  hall_ids uuid[] not null default '{}',
  version int not null default 1,
  created_at timestamptz not null default now(),
  created_by uuid default auth.uid(),
  updated_at timestamptz not null default now(),
  updated_by uuid default auth.uid(),
  constraint hall_orders_halls_check check (private.uuids_unique(hall_ids) and cardinality(hall_ids) <= 1000),
  constraint hall_orders_version_check check (version >= 1),
  unique (org_id, site_id),
  unique (org_id, id),
  foreign key (org_id, site_id) references public.sites (org_id, id)
);

alter table public.hall_orders enable row level security;

do $$
begin
  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'hall_orders' and policyname = 'hall_orders_read') then
    create policy hall_orders_read on public.hall_orders for select to authenticated using (org_id = (select public.auth_org()));
  end if;
end
$$;
create or replace trigger audit_hall_orders after insert or update or delete on public.hall_orders for each row execute function private.audit_row();
revoke all on table public.hall_orders from anon, authenticated;
grant select on table public.hall_orders to authenticated;
revoke truncate on table public.hall_orders from service_role;

-- مفتاح الترتيب «الطبيعيّ» للاسم: نصّ البحث (private.searchable، مرآة normalize.ts: الأرقام الهندية والفارسية غربية، وبلا تطويل ولا تشكيل، وأ إ آ ٱ ← ا،
-- وة ← ه، وى ← ي، وؤ ← و، وئ ← ي، واللاتيني الكبير A–Z صغير بقائمة صريحة لا بـlower() الذي يتبع لغة القاعدة؛ والشرطة والشرطة السفلية فراغ قبله
-- فتُطوى الفراغات معها)، ثمّ فراغ بين كلّ حرف غير الفراغ ورقم بعده («قاعه8» و«قاعه-8» كـ«قاعه 8»: الفراغ 0x20 قبل الصفر 0x30 بـcollate "C"، فبلاه
-- يأتي الملتصق بعد كلّ اسم بفراغ)، ثمّ كلّ سلسلة أرقام مبطَّنة بأصفار إلى 12 خانة («قاعه 5» قبل «قاعه 44»)، والأطول منها كما هي. يُرتَّب به مع
-- collate "C". مرآته naturalKey في src/domain/naturalOrder.ts (فحص تطابق في hall-order-ledger.test).
create or replace function private.natural_key(p_name text) returns text
language sql immutable strict set search_path = pg_catalog, pg_temp as $$
  select coalesce(string_agg(case when x.part[1] ~ '^[0-9]' then lpad(x.part[1], greatest(12, length(x.part[1])), '0') else x.part[1] end, '' order by x.n), '')
  from regexp_matches(regexp_replace(private.searchable(translate(p_name, '-_', '  ')), '([^ 0-9])([0-9])', '\1 \2', 'g'), '[0-9]+|[^0-9]+', 'g')
    with ordinality as x(part, n)
$$;

-- قاعات الحقل الفعّالة بالترتيب الذي اختاره المستخدم، وما ليس فيه (قاعة أُضيفت بعده، أو حقل بلا ترتيب) بعده بأرقام أسمائها، ثمّ المعرّف.
create or replace function private.site_hall_ids(p_site uuid) returns uuid[]
language sql stable security definer set search_path = public, pg_temp as $$
  select coalesce(array_agg(h.id order by array_position(o.hall_ids, h.id) nulls last, private.natural_key(h.name) collate "C", h.id), '{}')
  from public.halls h
  left join public.hall_orders o on o.org_id = h.org_id and o.site_id = h.site_id
  where h.org_id = public.auth_org() and h.site_id = p_site and h.archived_at is null
$$;

-- الحقل وقاعاته الفعّالة بترتيبه لنافذة «رتّب القاعات» (read): الحقل في المنشأة وبنطاق القارئ، حقل لحم أو بيض قائم.
create or replace function public.site_hall_order(p_site uuid) returns jsonb
language plpgsql stable security definer set search_path = public, pg_temp as $$
declare
  v_org uuid := public.auth_org();
  s public.sites;
begin
  perform private.require('read');
  select * into s from public.sites x where x.org_id = v_org and x.id = p_site;
  if s.id is null then
    raise exception 'site_not_found' using hint = 'هذا الحقل غير موجود في منشأتك. حدّث الشاشة.';
  end if;
  if not public.in_scope_site(s.id) then
    raise exception 'out_of_scope' using hint = format('الحقل «%s» خارج نطاقك.', s.name);
  end if;
  if s.kind <> 'farm' or s.archived_at is not null or not exists (select 1 from public.divisions d
      where d.org_id = s.org_id and d.id = s.division_id and d.kind in ('broiler', 'layer') and d.archived_at is null) then
    raise exception 'site_not_found' using hint = format('«%s» ليس حقل لحم أو بيض قائماً، فلا قاعات تُرتَّب فيه.', s.name);
  end if;
  return jsonb_build_object('site_id', s.id, 'site_name', s.name, 'can_arrange', public.can('flock.manage'),
    'halls', coalesce((select jsonb_agg(jsonb_build_object('id', h.id, 'name', h.name) order by x.n)
      from unnest(private.site_hall_ids(s.id)) with ordinality as x(id, n)
      join public.halls h on h.org_id = v_org and h.id = x.id), '[]'::jsonb));
end
$$;

-- ترتيب قاعات الحقل كاملاً بشرط القائمة التي رآها الكاتب (p_expected)، كـset_store_order (0040) بفحوصه وترتيبها: كلّ قاعات الحقل الفعّالة الآن مرّة
-- واحدة؛ وقائمة تغيّرت بعد القراءة (قاعة أُضيفت أو حُذفت أو رتّبها جهاز آخر) order_changed، إلّا أن يكون الترتيب الآن هو المطلوب نفسه (إعادة بعد
-- جواب ضاع). صفّ الحقل يُقفل (ويُنشأ إن غاب) قبل قراءة القائمة (ما قُرئ قبل انتظار قفل قديم بعده، درس 0025).
create or replace function public.set_hall_order(p_site uuid, p_halls uuid[], p_expected uuid[]) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_org uuid := public.auth_org();
  v_now uuid[];
  s public.sites;
  o public.hall_orders;
begin
  set local lock_timeout = '5s';
  perform private.require('flock.manage');
  select * into s from public.sites x where x.org_id = v_org and x.id = p_site;
  if s.id is null then
    raise exception 'site_not_found' using hint = 'هذا الحقل غير موجود في منشأتك. حدّث الشاشة.';
  end if;
  if not public.in_scope_site(s.id) then
    raise exception 'out_of_scope' using hint = format('الحقل «%s» خارج نطاقك، فلا ترتّب قاعاته.', s.name);
  end if;
  if s.kind <> 'farm' or s.archived_at is not null or not exists (select 1 from public.divisions d
      where d.org_id = s.org_id and d.id = s.division_id and d.kind in ('broiler', 'layer') and d.archived_at is null) then
    raise exception 'site_not_found' using hint = format('«%s» ليس حقل لحم أو بيض قائماً، فلا قاعات تُرتَّب فيه.', s.name);
  end if;
  if p_halls is null or p_expected is null then
    raise exception 'halls_required' using hint = 'تعذّر الحفظ دون الترتيب وما رأيته منه. حدّث الشاشة وأعد المحاولة.';
  end if;
  if array_position(p_halls, null) is not null then
    raise exception 'hall_not_found' using hint = 'في الترتيب قاعة بلا معرّف. حدّث الشاشة وأعد المحاولة.';
  end if;
  if not private.uuids_unique(p_halls) then
    raise exception 'duplicate_hall' using hint = 'قاعة مكرّرة في الترتيب. حدّث الشاشة وأعد المحاولة.';
  end if;
  insert into public.hall_orders (org_id, site_id) values (v_org, s.id) on conflict (org_id, site_id) do nothing;
  select * into o from public.hall_orders x where x.org_id = v_org and x.site_id = s.id for update;
  v_now := private.site_hall_ids(s.id);
  if exists (select 1 from unnest(p_halls) as x(id) where not (x.id = any (v_now))) then
    raise exception 'hall_not_found' using hint = format('قاعة في الترتيب لم تعد في «%s» (حُذفت أو ليست منه). حدّث الشاشة ورتّب من جديد.', s.name);
  end if;
  if v_now <> p_halls and v_now <> p_expected then
    raise exception 'order_changed' using hint = format('تغيّرت قاعات «%s» أو ترتيبها من نافذة أو جهاز آخر بعد أن فتحت «رتّب القاعات». حدّث الشاشة ورتّب من جديد.', s.name);
  end if;
  if cardinality(p_halls) <> cardinality(v_now) then
    raise exception 'halls_required' using hint = format('الترتيب لا يشمل كلّ قاعات «%s». حدّث الشاشة وأعد المحاولة.', s.name);
  end if;
  if v_now <> p_halls then
    update public.hall_orders x set hall_ids = p_halls, version = x.version + 1, updated_at = now(), updated_by = auth.uid()
    where x.org_id = v_org and x.id = o.id returning * into o;
  end if;
  return jsonb_build_object('site_id', s.id, 'count', cardinality(p_halls), 'version', o.version);
end
$$;

-- الحقول بقاعاتها ووجباتها (الجسم الأخير من 0038): قاعات كلّ حقل بترتيبه (المحفوظ ثمّ أرقام الأسماء) بدل الاسم.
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
          ) order by array_position(o.hall_ids, h.id) nulls last, private.natural_key(h.name) collate "C", h.id)
          from public.halls h
          left join public.hall_orders o on o.org_id = h.org_id and o.site_id = h.site_id
          where h.org_id = s.org_id and h.site_id = s.id and h.archived_at is null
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

-- التقرير اليوميّ (الجسم الأخير من 0039): قاعات كلّ حقل بترتيبه (المحفوظ ثمّ أرقام الأسماء) بدل الاسم.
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
        'carry', case when q.id is null then private.hall_carry(h.id, v_on) else '[]'::jsonb end)
        order by array_position(o.hall_ids, h.id) nulls last, private.natural_key(h.name) collate "C", h.id) as halls
    from public.halls h
    join public.sites t on t.org_id = h.org_id and t.id = h.site_id
    join public.divisions d on d.org_id = h.org_id and d.id = h.division_id
    left join public.hall_orders o on o.org_id = h.org_id and o.site_id = h.site_id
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

-- خيارات تذكرة الوزن (الجسم الأخير من 0029): قاعات الحقل بترتيبه (المحفوظ ثمّ أرقام الأسماء) بدل الاسم، ولا شيء آخر.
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
        order by array_position(o.hall_ids, h.id) nulls last, private.natural_key(h.name) collate "C", h.id)
      from public.halls h
      left join public.hall_orders o on o.org_id = h.org_id and o.site_id = h.site_id
      left join public.flocks f on f.org_id = h.org_id and f.hall_id = h.id and f.status = 'active' and f.kind = 'broiler'
      where h.org_id = v_org and h.site_id = s.id and h.archived_at is null), '[]'::jsonb),
    'can_create', public.can('weigh_ticket.draft') and s.archived_at is null);
end
$$;

-- لوحة اللقاحات (الجسم الأخير من 0030): القاعات بحقولها بمفتاح أسمائها، وقاعات كلّ حقل بترتيبه (المحفوظ ثمّ أرقام الأسماء) بدل الاسم، ولا شيء آخر.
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
        order by private.natural_key(s.name) collate "C", s.id, array_position(o.hall_ids, h.id) nulls last, private.natural_key(h.name) collate "C", h.id)
      from public.halls h
      join public.sites s on s.org_id = h.org_id and s.id = h.site_id
      join public.divisions dv on dv.org_id = h.org_id and dv.id = h.division_id
      left join public.hall_vaccine_programs hp on hp.org_id = h.org_id and hp.hall_id = h.id and hp.dropped_at is null
      left join public.hall_orders o on o.org_id = h.org_id and o.site_id = h.site_id
      where h.org_id = v_org and h.archived_at is null and dv.kind in ('broiler', 'layer') and public.in_scope_site(h.site_id)), '[]'::jsonb),
    'items', coalesce((select jsonb_agg(jsonb_build_object('id', i.id, 'name', i.name, 'kind', i.kind, 'base_unit', i.base_unit) order by i.name_norm collate "C", i.id)
      from public.items i where i.org_id = v_org and i.archived_at is null and i.kind in ('vaccine', 'medicine')), '[]'::jsonb));
end
$$;

-- ─── ب. دفتر المادّة شهراً بشهر ─────────────────────────────────────────────────────────────────────────────────────
-- دفتر (مادّة، مخزن) لشهر كورقة الزبون (read): رصيد أوّل الشهر، ثمّ سطر لكلّ (يوم، نوع المستند، المستند، عكس أم أصل) بترتيب (اليوم، أصغر seq)
-- بالوارد (مجموع الموجب) والصادر (مجموع السالب موجباً) والرصيد بعده، ثمّ المجموع ورصيد آخر الشهر. الحركات المحسوبة: حركات المادّة في المخزن بكمية
-- غير صفرية (فتصحيح السعر خارجه، وهو بلا كمية). والملغى (الأصل المعكوس voided والعكس reversal، وكلاهما بسبب الإلغاء): بلا p_voided تغيب الحركة
-- وعكسها حين يقعان في اليوم نفسه («كأنه لم يكن»، ومجموعهما صفر فلا يتغيّر رصيد أيّ يوم)، وما أُلغي في يوم بعده يبقى في يومه وعكسه في يوم الإلغاء
-- (جواب المالك عن الرصيد اليوميّ: «يبقى حتى يوم الإلغاء… والتقرير المطبوع يبقى كما هو»)؛ فرصيد آخر كلّ يوم = day_balance لذلك اليوم، وشهر طُبع
-- لا يتغيّر رصيده بإلغاء بعده. ومع p_voided تُعرض كلّها. وما يملأ كلّ نوع من مستنده نفسه، والباقي null؛ وملاحظة المستند المكتوبة بيد المستخدم حيث له
-- عمود ملاحظة. حدّ 2000 سطر (more)، والمجموع والرصيد على الشهر كلّه. كمّيات بلا مال. ورؤوس المستندات (heads) تُحسب مرّة (materialized): بلاها
-- يعيد المخطِّط اتحاد الأنواع الأحد عشر لكلّ سطر حين تقدَّم إحصاءات الجدول (7.7 ثانية لشهر بألفي مستند، والحدّ 8 ثوانٍ).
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

-- كمية الدفعة بعد «لإنتاج» (مرآة batchText في src/pages/inventory/ItemLedger.tsx): من ألف كيلو فأكثر بكيلوات صحيحة بالطنّ بفواصل الآلاف وبلا أصفار
-- زائدة، والمعدود بصيغة العدد مجروراً كـcountForm في format.ts (الواحد والاثنان كلمة بلا رقم: «طنّ واحد» و«طنّين»؛ وآخر رقمين 3–10 «أطنان»، و11–99
-- «طنّاً»، والمئات وما بعدها وكسر الطنّ «طنّ»)؛ وغيرها بالكيلو كـqty_text («750 كغم»، «1,000.5 كغم»).
create or replace function private.batch_text(p_kg numeric) returns text
language plpgsql immutable set search_path = pg_catalog, pg_temp as $$
declare
  v_tons numeric := p_kg * 0.001;
  v_num text;
  v_tail int;
begin
  if p_kg is null or p_kg < 1000 or p_kg <> trunc(p_kg) then
    return private.qty_text(p_kg, 'kg');
  end if;
  v_num := rtrim(to_char(v_tons, 'FM999,999,999,999,990.999'), '.');
  if v_tons <> trunc(v_tons) then
    return v_num || ' طنّ';
  elsif v_tons = 1 then
    return 'طنّ واحد';
  elsif v_tons = 2 then
    return 'طنّين';
  end if;
  v_tail := mod(trunc(v_tons), 100)::int;
  if v_tail between 3 and 10 then
    return v_num || ' أطنان';
  elsif v_tail between 11 and 99 then
    return v_num || ' طنّاً';
  end if;
  return v_num || ' طنّ';
end
$$;

-- بيان الحركة (الجسم الأخير من 0029)، وفرع الإنتاج وحده: الاستهلاك بكمية الدفعة («استهلاك في خلطة X لإنتاج 5 أطنان»، private.batch_text)، والإنتاج
-- كما هو. يقرؤه دفتر «تفاصيل المادّة» القديم (item_moves_qty).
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

-- ─── ج. الثابت ──────────────────────────────────────────────────────────────────────────────────────────────────────
-- كلّ معرّف في قوائم hall_orders قاعةٌ في حقل القائمة نفسه (القاعة المحذوفة بعد الترتيب تبقى قاعةً في حقلها، فليست خرقاً).
create or replace function public.verify_hall_order() returns table (check_name text, violations bigint)
language sql stable security definer set search_path = public, pg_temp as $$
  select 'hall_order_foreign'::text, count(*)
  from public.hall_orders o
  cross join lateral unnest(o.hall_ids) as x(id)
  where not exists (select 1 from public.halls h where h.org_id = o.org_id and h.id = x.id and h.site_id = o.site_id)
$$;

-- ─── د. الصلاحيات ─────────────────────────────────────────────────────────────────────────────────────────────────────
revoke all on function public.site_hall_order(uuid), public.set_hall_order(uuid, uuid[], uuid[]), public.item_ledger(uuid, uuid, date, boolean) from public, anon;
grant execute on function public.site_hall_order(uuid), public.set_hall_order(uuid, uuid[], uuid[]), public.item_ledger(uuid, uuid, date, boolean) to authenticated;
revoke all on function public.verify_hall_order() from public, anon, authenticated;
grant execute on function public.verify_hall_order() to service_role;
