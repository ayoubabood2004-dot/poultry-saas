-- 0043_story_counts — «التقرير المكتوب»: النافدة مادّةٌ دخلت ثمّ نفدت، وكلّ شراءٍ يُعدّ في مدّة تاريخه وحده، و«لم يُنتج المعمل» (أجوبة المالك 2026-12-08
--   بخيارات على أسئلة مراجعة «التقرير المكتوب» S1 وS10؛ العقد docs/plans/0043/contract-0043.md «القاعدة»؛ DECISIONS 2026-12-08).
-- المشكلة: التقرير المكتوب يقرأ قرّاء الخادم القائمين وحدهم، فـ«النافدة» في مدّةٍ مضت تعدّ موادّ لم تدخل المخزن إلّا بعدها (رصيدها صفر لأنّها لم تدخل
--   بعد)؛ وعدد الشراء من خلاصة الشهر يعدّ الشراء مرّةً ثانية في شهر إكمال سعره (private.money_purchases يعدّ الاستلام وتصحيحات السعر المقيَّدة في الشهر
--   معاً) ولا يقول كم منه بلا سعر، ولا قارئ لشراء يوم ولا لإنتاج يوم؛ ولا يُعرف «لم يُنتج المعمل» من خلاصة الشهر (بلا كتلة إنتاج حين لا دفعة).
-- هنا:
--   • public.day_balance_sections (آخره 0040) على جسمه، ومفتاح جديد لكلّ صفّ: entered — للمادّة في مخازن الجدول حركةٌ داخلة (كمية موجبة) بتاريخ يوم
--     الجدول أو قبله، بقاعدة الرصيد اليوميّ للملغى «يبقى حتى يوم الإلغاء» (DECISIONS 2026-11-09): الحركة الداخلة الأصلية تُعدّ حتى يوم عكسها. وstate
--     ونصّه وألوانه كما هي (الرصيد اليوميّ يلوّن كما كان، والتقرير وحده يقرأ out وentered معاً).
--   • public.story_counts(من، إلى) (قراءة، والأعضاء الفعّالون كلّهم كأخواته بعد 0034): purchases — الشراء المرحَّل بتاريخ استلامه في المدّة وبدفتر في
--     النطاق، كلّ شراءٍ مرّة في مدّة تاريخه وحده: count، وunpriced ما فيه سطرٌ بلا سعر الآن (private.purchase_unpriced)، وpriced = count − unpriced، وlater
--     تصحيحات السعر وإكمالاته المرحَّلة المقيَّدة في المدّة لشراءات تاريخها قبلها (count الشراءات المختلفة، وdiff مجموع الفرق بوحدة القيود لمن يرى الكلفة
--     وفارغ لغيره)؛ وmill — exists للمنشأة معملٌ في نطاق القارئ مستعمَلٌ (أنتج مرّة أو عنده خلطة مفعَّلة)، وbatches وoutput_kg دفعات الإنتاج المرحَّلة
--     بيومها في المدّة بتعريف private.money_production (صفر لا فارغ)، وبلا معمل مستعمَل exists = false والباقي فارغ.
--   • public.verify_story_counts (مفتاح الخادم)، بهويّة مالك كلّ منشأة لها شراء أو تصحيح سعر أو دفعة إنتاج مرحَّلة، لكلّ شهر فيه شيء منها (من أوّله حتى
--     آخره أو اليوم): story_purchase_count (العدد = الشراءات المرحَّلة بتاريخها في الشهر)، وstory_later_before («من قبل» = الشراءات المختلفة التي قُيّد
--     تصحيح سعرها في الشهر وتاريخها قبله، فلا شراء فيه تاريخه داخل الشهر)، وstory_priced_split (بسعر + بلا سعر = العدد، ولا سالب)، وstory_mill_batches
--     (المعمل المستعمَل نفسه، ودفعاته ووزنها = صفوف productions_overview المرحَّلة بيومها في الشهر)، وstory_purchases_total (مبلغ مشتريات الشهر في خلاصته =
--     شراءات الشهر + فرق «من قبل» + فرق تصحيحات شراءات الشهر نفسه).
-- قرارات بلا سؤال (داخل العقد):
--   • entered عدٌّ في تجميع الرصيد نفسه (لا قراءة زائدة): الداخلة الأصلية حتى اليوم أكثر من عكوسها حتى اليوم. العكس بتاريخ يوم الإلغاء لا قبل أصله
--     (app_today لا يرجع)، ومحفّز الحركة يرفض عكس العكس ويشرط الكمية المعاكسة، فعكس الداخلة سالبٌ معكوسٌ والعدّان «داخلة لم يُعكس منها حتى اليوم شيء».
--   • later بمرشّح تصحيحات money_purchases حرفاً (القيد المرحَّل بتاريخه في المدّة وبدفتر في النطاق) وتاريخ الشراء قبل المدّة: فمبلغ مشتريات الشهر في خلاصته
--     = شراءات الشهر + later.diff + فرق تصحيحات شراءات الشهر نفسه، وهو الفحص الخامس في الثابت. والإلغاء: الاستلام لا يُلغى وعليه تصحيح مرحَّل (has_revaluation)،
--     فلا يُشرط حاله هنا كما لا يشرطه money_purchases.
--   • «المعمل» وحدة feed_mill غير مؤرشفة يلمسها النطاق (تعريف بند «معمل العلف» في التنقّل، my_workspace.divisions)، ومستعمَلٌ: دفعة إنتاج مرحَّلة قطّ
--     بمخزن مدخلات في النطاق، أو خلطة غير مؤرشفة بنسخة مفعَّلة (جواب المالك 2026-12-09 «لمن أنتج أو عنده خلطة»: المنشأة الجديدة تُبذر بوحدة المعمل
--     (seed_org_defaults)، فبلا هذا الشرط تُقال «لم يُنتج المعمل» لكلّ منشأة لا تستعمل المعمل). والدفعة الملغاة وحدها والخلطة المسوّدة لا تكفيان.
--   • المدّة يومٌ إلى سنة بتلميحات mill_report (date_required وbad_range وrange_too_long)، ولا رفض لما بعد اليوم (العدّ صفر)؛ والثابت يقرأ كلّ شهر حتى اليوم.
-- تراجع: rollback_0043.sql — يرجّع day_balance_sections كما في 0040 حرفاً بحرف، ويُسقط story_counts وverify_story_counts (لا جدول جديد، فلا طريق رفض).
-- تنعاد بأمان: create or replace للدوالّ، وrevoke وgrant.

set lock_timeout = '5s';

-- ─── أ. الرصيد اليوميّ: entered لكلّ صفّ ──────────────────────────────────────────────────────────────────────────────────
-- الرصيد اليوميّ (0040) على جسمه، ومفتاح entered لكلّ صفّ (0043): دخلت المادّة مخازن الجدول حتى يومه، بقاعدة الملغى «يبقى حتى يوم الإلغاء».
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

-- ─── ب. أرقام «التقرير المكتوب» للمدّة ────────────────────────────────────────────────────────────────────────────────────
-- الشراء بتاريخ استلامه وحده (count وpriced وunpriced)، وتصحيحات السعر المقيَّدة في المدّة لشراءات قبلها (later)، والمعمل (exists وbatches وoutput_kg).
create or replace function public.story_counts(p_from date, p_to date) returns jsonb
language plpgsql stable security definer set search_path = public, pg_temp as $$
declare
  v_org uuid := public.auth_org();
  v_purchases jsonb;
  v_mill jsonb;
begin
  perform private.require('read');
  if p_from is null or p_to is null or not isfinite(p_from) or not isfinite(p_to) then
    raise exception 'date_required' using hint = 'اختر أوّل المدّة وآخرها من التقويم.';
  end if;
  if p_from > p_to then
    raise exception 'bad_range' using hint = 'أوّل المدّة بعد آخرها. اختر المدّة من جديد.';
  end if;
  if p_to - p_from > 365 then
    raise exception 'range_too_long' using hint = 'المدّة أطول من سنة. اختر سنة أو شهراً أو يوماً.';
  end if;
  -- الشراء بمرشّح شراءات money_purchases (المرحَّل بتاريخه في المدّة وبدفتر في النطاق)، و«بلا سعر» شراءٌ فيه سطرٌ بلا سعر الآن.
  with r as (
    select exists (select 1 from public.receipt_lines x where x.org_id = d.org_id and x.doc_id = d.id and private.purchase_unpriced(x.id)) as unpriced
    from public.receipts d
    where d.org_id = v_org and d.status = 'posted' and d.received_on between p_from and p_to and public.in_scope_book(d.book_id)
  ), lt as (
    -- تصحيحات السعر بمرشّح money_purchases (القيد المرحَّل بتاريخه في المدّة وبدفتر في النطاق)، لشراءٍ تاريخه قبل المدّة.
    select v.receipt_id, v.diff
    from public.receipt_revaluations v
    join public.party_entries e on e.org_id = v.org_id and e.id = v.party_entry_id
    join public.receipts d on d.org_id = v.org_id and d.id = v.receipt_id
    where v.org_id = v_org and v.status = 'posted' and e.on_date between p_from and p_to and public.in_scope_book(e.book_id)
      and d.received_on < p_from
  )
  select jsonb_build_object('count', (select count(*) from r)::int,
    'priced', (select count(*) filter (where not r.unpriced) from r)::int,
    'unpriced', (select count(*) filter (where r.unpriced) from r)::int,
    'later', jsonb_build_object('count', (select count(distinct lt.receipt_id) from lt)::int,
      'diff', case when public.can_see_cost() then (select coalesce(sum(lt.diff), 0) from lt)::text end))
  into v_purchases;
  -- المعمل: وحدة feed_mill غير مؤرشفة يلمسها النطاق (my_workspace.divisions) ومستعمَلٌ (جواب المالك 2026-12-09): دفعة مرحَّلة قطّ بمخزن مدخلات في النطاق، أو
  -- خلطة غير مؤرشفة بنسخة مفعَّلة؛ ودفعاته المرحَّلة بيومها في المدّة بتعريف money_production (مخزن المدخلات في النطاق)، وصفرٌ لا فارغ.
  if exists (select 1 from public.divisions d where d.org_id = v_org and d.kind = 'feed_mill' and d.archived_at is null and private.scope_touches_division(d.id))
    and (exists (select 1 from public.production_batches b where b.org_id = v_org and b.status = 'posted' and public.in_scope_wh(b.input_warehouse_id))
      or exists (select 1 from public.recipes r join public.recipe_versions rv on rv.org_id = r.org_id and rv.recipe_id = r.id
        where r.org_id = v_org and r.archived_at is null and rv.status = 'active')) then
    select jsonb_build_object('exists', true, 'batches', count(*)::int, 'output_kg', coalesce(sum(b.output_qty_kg), 0)::text)
    into v_mill
    from public.production_batches b
    where b.org_id = v_org and b.status = 'posted' and b.produced_on between p_from and p_to and public.in_scope_wh(b.input_warehouse_id);
  else
    v_mill := jsonb_build_object('exists', false, 'batches', null, 'output_kg', null);
  end if;
  return jsonb_build_object('from', p_from, 'to', p_to, 'purchases', v_purchases, 'mill', v_mill);
end
$$;

-- ─── ج. الثابت ────────────────────────────────────────────────────────────────────────────────────────────────────────────
-- بهويّة مالك كلّ منشأة لها شراء أو تصحيح سعر أو دفعة إنتاج مرحَّلة، لكلّ شهر فيه شيء منها حتى اليوم (من أوّله حتى آخره أو اليوم، كخلاصة الشهر):
-- story_purchase_count العدد = الشراءات المرحَّلة بتاريخها في الشهر؛ وstory_later_before «من قبل» = الشراءات المختلفة التي قُيّد تصحيح سعرها المرحَّل
-- في الشهر وتاريخها قبله؛ وstory_priced_split بسعر + بلا سعر = العدد ولا سالب؛ وstory_mill_batches المعمل المستعمَل كما هو (وحدة غير مؤرشفة، ودفعة
-- مرحَّلة قطّ أو خلطة غير مؤرشفة بنسخة مفعَّلة)، ودفعاته ووزنها = صفوف
-- productions_overview المرحَّلة بيومها في الشهر (صفحاتها كلّها)، وبلا معمل فارغان؛ وstory_purchases_total مبلغ مشتريات الشهر في خلاصته
-- (private.money_purchases بمدّة month_summary نفسها) = شراءات الشهر كما يجمعها + later.diff + فرق تصحيحات شراءات الشهر نفسه، أي تصحيحات الشهر لشراءات
-- تاريخها من أوّله فصاعداً (القيد لا يسبق شراءه، فهي شراءات الشهر نفسه؛ والحدّ المفتوح يقسم تصحيحات الشهر قسمين تامّين ولو عادت البيانات بالزمن). وجوابٌ
-- رمى خرقٌ في story_purchase_count.
create or replace function public.verify_story_counts() returns table (check_name text, violations bigint)
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_claims text := current_setting('request.jwt.claims', true);
  v_sub text := current_setting('request.jwt.claim.sub', true);
  v_count bigint := 0;
  v_later bigint := 0;
  v_split bigint := 0;
  v_mill bigint := 0;
  v_total bigint := 0;
  v_org record;
  v_month record;
  v_user uuid;
  v_today date;
  v_to date;
  v_story jsonb;
  v_p jsonb;
  v_m jsonb;
  v_rows jsonb;
  v_page jsonb;
  v_pages int;
begin
  for v_org in
    select x.org_id from public.receipts x where x.status = 'posted'
    union select x.org_id from public.receipt_revaluations x where x.status = 'posted'
    union select x.org_id from public.production_batches x where x.status = 'posted'
    order by 1
  loop
    select m.user_id into v_user from public.members m
    where m.org_id = v_org.org_id and m.role = 'owner' and m.archived_at is null and m.accepted_at is not null and private.account_live(m.user_id)
    order by m.created_at, m.id limit 1;
    continue when v_user is null;
    perform set_config('request.jwt.claims', jsonb_build_object('sub', v_user, 'role', 'authenticated')::text, true);
    perform set_config('request.jwt.claim.sub', v_user::text, true);
    begin
      v_today := public.app_today();
      -- صفحات productions_overview كلّها (الأحدث أوّلاً بمؤشّر اليوم والمعرّف)، لمنشأة لها دفعة مرحَّلة.
      v_rows := '[]'::jsonb;
      if exists (select 1 from public.production_batches b where b.org_id = v_org.org_id and b.status = 'posted') then
        v_page := null;
        v_pages := 0;
        loop
          v_page := public.productions_overview(case when v_page is null then null
            else jsonb_build_object('produced_on', v_page -> 'rows' -> -1 -> 'produced_on', 'id', v_page -> 'rows' -> -1 -> 'id') end, 100);
          v_rows := v_rows || (v_page -> 'rows');
          v_pages := v_pages + 1;
          exit when jsonb_array_length(v_page -> 'rows') < 100 or v_pages >= 1000;
        end loop;
      end if;
      for v_month in
        select distinct date_trunc('month', x.on_date)::date as m from (
          select d.received_on as on_date from public.receipts d where d.org_id = v_org.org_id and d.status = 'posted'
          union all
          select e.on_date from public.receipt_revaluations v join public.party_entries e on e.org_id = v.org_id and e.id = v.party_entry_id
          where v.org_id = v_org.org_id and v.status = 'posted'
          union all
          select b.produced_on from public.production_batches b where b.org_id = v_org.org_id and b.status = 'posted'
        ) as x
        where x.on_date <= v_today
        order by 1
      loop
        v_to := least((v_month.m + interval '1 month' - interval '1 day')::date, v_today);
        v_story := public.story_counts(v_month.m, v_to);
        v_p := v_story -> 'purchases';
        v_m := v_story -> 'mill';
        if (v_p ->> 'count')::bigint is distinct from (select count(*) from public.receipts d
            where d.org_id = v_org.org_id and d.status = 'posted' and d.received_on between v_month.m and v_to) then
          v_count := v_count + 1;
        end if;
        if (v_p -> 'later' ->> 'count')::bigint is distinct from (select count(distinct v.receipt_id) from public.receipt_revaluations v
            join public.party_entries e on e.org_id = v.org_id and e.id = v.party_entry_id
            join public.receipts d on d.org_id = v.org_id and d.id = v.receipt_id
            where v.org_id = v_org.org_id and v.status = 'posted' and e.on_date between v_month.m and v_to and d.received_on < v_month.m) then
          v_later := v_later + 1;
        end if;
        if (v_p ->> 'priced')::bigint + (v_p ->> 'unpriced')::bigint is distinct from (v_p ->> 'count')::bigint
            or (v_p ->> 'priced')::bigint < 0 or (v_p ->> 'unpriced')::bigint < 0 then
          v_split := v_split + 1;
        end if;
        if (v_m ->> 'exists')::boolean is distinct from (exists (select 1 from public.divisions d
              where d.org_id = v_org.org_id and d.kind = 'feed_mill' and d.archived_at is null)
            and (exists (select 1 from public.production_batches b where b.org_id = v_org.org_id and b.status = 'posted')
              or exists (select 1 from public.recipe_versions rv join public.recipes r on r.org_id = rv.org_id and r.id = rv.recipe_id
                where rv.org_id = v_org.org_id and rv.status = 'active' and r.archived_at is null)))
            or (case when (v_m ->> 'exists')::boolean
              then (v_m ->> 'batches')::bigint is distinct from (select count(*) from jsonb_array_elements(v_rows) as r(j)
                  where r.j ->> 'status' = 'posted' and (r.j ->> 'produced_on')::date between v_month.m and v_to)
                or (v_m ->> 'output_kg')::numeric is distinct from (select coalesce(sum((r.j ->> 'output_qty_kg')::numeric), 0) from jsonb_array_elements(v_rows) as r(j)
                  where r.j ->> 'status' = 'posted' and (r.j ->> 'produced_on')::date between v_month.m and v_to)
              else v_m -> 'batches' is distinct from 'null'::jsonb or v_m -> 'output_kg' is distinct from 'null'::jsonb end) then
          v_mill := v_mill + 1;
        end if;
        if (private.money_purchases(v_month.m, v_to, null) ->> 'total')::numeric is distinct from
            (select coalesce(sum(coalesce((select sum(la.line_total) from public.receipt_line_amounts la where la.org_id = d.org_id and la.doc_id = d.id), 0)
                - coalesce(ra.discount, 0)
                + coalesce((select sum(c.amount) from public.receipt_charges c where c.org_id = d.org_id and c.doc_id = d.id), 0)), 0)
              from public.receipts d left join public.receipt_amounts ra on ra.org_id = d.org_id and ra.doc_id = d.id
              where d.org_id = v_org.org_id and d.status = 'posted' and d.received_on between v_month.m and v_to)
            + (v_p -> 'later' ->> 'diff')::numeric
            + (select coalesce(sum(v.diff), 0) from public.receipt_revaluations v
                join public.party_entries e on e.org_id = v.org_id and e.id = v.party_entry_id
                join public.receipts d on d.org_id = v.org_id and d.id = v.receipt_id
                where v.org_id = v_org.org_id and v.status = 'posted' and e.on_date between v_month.m and v_to and d.received_on >= v_month.m) then
          v_total := v_total + 1;
        end if;
      end loop;
    exception when others then
      v_count := v_count + 1;
    end;
  end loop;
  perform set_config('request.jwt.claims', coalesce(v_claims, ''), true);
  perform set_config('request.jwt.claim.sub', coalesce(v_sub, ''), true);
  return query select 'story_purchase_count'::text, v_count
    union all select 'story_later_before'::text, v_later
    union all select 'story_priced_split'::text, v_split
    union all select 'story_mill_batches'::text, v_mill
    union all select 'story_purchases_total'::text, v_total;
end
$$;

-- ─── د. الصلاحيات ─────────────────────────────────────────────────────────────────────────────────────────────────────────
revoke all on function public.story_counts(date, date) from public, anon;
grant execute on function public.story_counts(date, date) to authenticated;
revoke all on function public.verify_story_counts() from public, anon, authenticated;
grant execute on function public.verify_story_counts() to service_role;
