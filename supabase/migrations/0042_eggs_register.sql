-- 0042_eggs_register — قاعة البيض كورقة الإكسل (التسويق والرصيد السابق والرصيد وأشهر الورقة)، وسجلّ العملاء «لنا | له | ما تبقى» (رسالة المالك
--   2026-12-05 بصورتي ورقته «قاعة البياض (2) شهر 2026-12» وأجوبته الأربعة بخيارات؛ العقد docs/plans/0042/contract-0042.md «القاعدة»؛ DECISIONS 2026-12-05).
-- المشكلة: ورقة القاعة للبيّاض فيها البيض المنتج وحده، والمالك يكتب على ورقته كلّ يوم ما سوّقه وما بقي في القاعة، ولقاعة بدأت قبل النظام رصيداً سابقاً،
--   ومجاميع كلّ شهر وعدد الطيور أوّل كلّ يوم؛ والنظام لا يعرف التسويق ولا الرصيد. وصفحتا «الجهات» و«الذمم» بلا «لنا | له | ما تبقى» لكلّ جهة. وجوابه:
--   التسويق كمية في الورقة الآن (والفاتورة بزبون وسعر بعدها تملأ العمود نفسه)، و«لنا | له | ما تبقى» كلّ ما جرى مع الجهة.
-- هنا (التسويق مرآة الكاز 0037 كلمةً بكلمة حيث أمكن؛ القاعدة تحفظ البيض وترجعه أعداداً صحيحة، والكارتون والطبقة للشاشة وحدها):
--   • public.flock_day_eggs_out: البيض المسوَّق لكلّ (منشأة، وجبة، يوم)، صفّ لا يُحذف ما دامت الوجبة قائمة: من صفر إلى 10,000,000 أو فارغ (مُسح)، والنسخة
--     تكبر بكلّ تغيير (درس ABA 2026-11-16). القاعة والحقل والوحدة من الوجبة، ويقرؤه من نطاقه حقل القاعة، وتكتبه الدالّتان التاليتان وحدهما.
--   • private.flock_eggs_out_json: تسويق اليوم بالشكل الذي ترجعه الدالّتان: اليوم والبيض والنسخة (وبلا صفّ بيض ونسخة فارغان).
--   • public.set_flock_eggs_out (flock_day.save، بالطابور ومرجع client_ref، بشرط النسخة التي رآها الجهاز: saved | stale_eggs_out | parked): جسم
--     set_flock_kerosene (آخره 0039) بأقفاله وترتيبها وحرّاسه ومركونه (payload = {"eggs_out": n} بمعرّف من «eggs_out:» والكاتب والوجبة واليوم)؛ وزيادة:
--     وجبة اللحم ترفض eggs_on_broiler مباشرةً ومن الطابور (خطأ برمجة لا يُركن)، والحدّ 10,000,000.
--   • public.add_flock_eggs_out (الجولة تضيف إلى تسويق اليوم): جسم add_flock_gas (آخره 0039)، والإضافة من 1 إلى 10,000,000، ومجموع اليوم لا يزيد على
--     10,000,000 (eggs_out_over بتلميح يسمّي المسجَّل والمضاف)، ومركونها كمركون إضافة الغاز (payload = {"eggs_out_add": n} بمعرّف من مرجعها).
--   • public.flocks: eggs_opening (رصيد البيض السابق، من صفر إلى 10,000,000 أو فارغ) وeggs_opening_version (نسخته، ولا تمسّ version الوجبة فلا تبطل
--     نافذة «عدّل الفوج» المفتوحة). وpublic.set_flock_eggs_opening بنمط set_flock_kerosene: الحرّاس نفسها على يوم التسكين (الملغاة والمغلقة وخارج النطاق
--     وقفل الفترة) ترمي مباشرةً وتُركن من الطابور بيوم التسكين وpayload = {"eggs_opening": n}؛ saved | stale_eggs_opening | parked، والقيمة نفسها بلا نسخة.
--   • public.hall_sheet (آخره 0038)، مفاتيح جديدة فقط: لكلّ يوم live_start (الحيّ أوّل اليوم = live_end لليوم الذي قبله، والأوّل = المسكَّن)، وللبيّاض
--     eggs_out وeggs_out_version وeggs_balance (رصيد آخر اليوم)؛ وtotals.eggs_out وtotals.eggs_broken، وsummary.eggs_opening وeggs_opening_version
--     وeggs_total وeggs_broken وeggs_out وeggs_balance (للبيّاض، وفارغة لغيره)؛ وmonths لكلّ نوع: كلّ شهر تقويميّ في أيّام الورقة بترتيبه بمجاميع أيّامه،
--     وحيّ أوّل يوم فيه وآخر يوم، ورصيد البيض قبل أوّله وآخر آخره.
--   • private.flock_summary (آخره 0038؛ يقرؤه جدول الحقل والجولة): للبيّاض eggs_broken_today وeggs_out_today وeggs_out_today_version وeggs_balance (الآن،
--     بأيّام الوجبة حتى يوم الملخّص).
--   • الحرّاس حيث زاد الكاز: edit_flock (آخره 0039) لا ينقل التسكين بعد يوم تسويق مسجَّل وتلميحه يسمّي «تسويق» بعد «كاز»، وflock_activity_after (آخره
--     0037) يعدّ أيّام التسويق المسجَّلة فلا تُغلق الوجبة قبلها، وdelete_flock (آخره 0039) يسمّي «التسويق» و«رصيد البيض السابق» حين يُسجَّلان ويحذف صفوف
--     التسويق الممسوحة مع الوجبة.
--   • public.parties_register (accounts.view وcan_see_accounts، والدفاتر بنطاق القارئ كـdebts_overview): سجلّ العملاء — لكلّ جهة لها قيد حتى اليوم (عدا حساب النظام «زبون نقديّ»، مراجعة 0042 #1): «لنا»
--     مجموع القيود الموجبة و«له» مجموع السالبة بلا إشارة، بلا القيد المُلغى ولا قيد إلغائه، و«ما تبقى» مجموع القيود كلّها (= لنا − له)؛ والبحث بالاسم أو
--     بأرقام الهاتف كـdebts_overview، والترتيب natural_key للاسم ثمّ المعرّف بمؤشّر {key, id}، والمجاميع لكلّ الجهات المطابقة لا للصفحة وحدها.
--   • الثوابت (مفتاح الخادم): verify_flock_eggs (صفوف التسويق في أيّام وجبتها وبقاعتها ولوجبات البيّاض وحدها، والنسخ موجبة، والرصيد السابق للبيّاض
--     المسكَّن وحده؛ والورقة بأيّامها ومجاميعها وأشهرها، والملخّص) وverify_parties_register (لكلّ جهة ما تبقى = لنا − له، والجهات والأرصدة ومجموعها =
--     القيود حتى اليوم)؛ وverify_hall_sheet (آخره 0039) يعدّ في sheet_totals مفاتيح التسويق في المجاميع والخلاصة، وسلسلة الحيّ أوّل اليوم، والأشهر.
-- قرارات بلا سؤال (داخل الخطوط الحمر والعقد):
--   • الرصيد = رصيد سابق + (الإنتاج − المكسور) − التسويق من يوم التسكين حتى ذلك اليوم: المكسور فاقد (FOUNDATION ١٣٦)، والمشروخ بيضٌ في الإنتاج يُسوَّق؛
--     ولا حصر بصفر (السالب يرجع سالباً وتقوله الشاشة جملةً).
--   • مركون الإضافة بمفتاح eggs_out_add (كـgas_add للغاز) لا eggs_out: إضافتان من الطابور ليوم واحد سطران بمرجعيهما، والحسم يعرف أنّها إضافة لا قيمة؛
--     والتراجع يرفضه كالمفتاحين المسمّيين في العقد.
--   • eggs_on_broiler أوّل الحرّاس بعد وجود الوجبة (قبل اليوم والمركون): لا يُركن ما لا يُكتب أبداً. والرصيد السابق لوجبة لم تُسكَّن يرمي flock_not_placed
--     (أو flock_void للملغاة) مباشرةً ومن الطابور: لا يوم تسكين يُركن به.
--   • نسخة الرصيد السابق صفر ما لم يُكتب، والجهاز يرسل ما رآه في summary.eggs_opening_version؛ والفارغ (p_expected_version null) يُقرأ صفراً كصفّ غائب.
--   • months لكلّ أيّام الورقة (والأيّام القادمة فيها تحمل الرصيد كما هو)، وfeed_kg مجموع خانات العلف كما تعرضها الورقة (كلّ يوم مقرّب لثلاث مراتب)،
--     وعدد الطيور حيّ أوّل يوم في الشهر وآخر يوم فيه؛ وحقول البيض فارغة لغير البيّاض.
--   • سجلّ العملاء يعدّ الجهة المؤرشفة إن كان لها قيد، و«آخر قيد» (last_on) آخر تاريخ قيد حتى اليوم ولو مُلغى أو إلغاءً؛ والقيد وإلغاؤه خارج «لنا» و«له»
--     معاً حين يكونان كلاهما حتى اليوم، فـ«ما تبقى» = «لنا» − «له» دائماً. وتلميح forbidden بالسبب الوحيد الباقي بعد 0034. ومبالغه نصوص بوحدة القيود
--     (الدينار الصحيح، party_entries.amount) كـdebts_overview وبقيّة قرّاء الدفاتر، لا بالفلس كما كتب العقد: الشاشة تقرؤها بالفلس بـfilsOf.
--   • فحوص البيض في verify_flock_eggs لوجبات البيّاض التي لها بيضٌ (إنتاج أو تسويق أو رصيد سابق مكتوب)، كـverify_kerosene لوجبات الكاز؛ وأسماء فحوص
--     verify_hall_sheet كما هي (sheet_totals يعدّ الجديد): الحزمة تثبّت أسماءه.
--   • لا تغيير في verify_kerosene وdelete_hall ومعاينته وset_hall_sections (لا يُذكر الكاز فيها إلّا في verify_kerosene، وهو للكاز وحده وشقيقه في البيض
--     verify_flock_eggs)، ولا في decide_flock_reject وflock_reject_json (يحسمان المركون ويعرضانه بأيّ payload).
-- تراجع: rollback_0042.sql — يرجّع hall_sheet وflock_summary كما في 0038، وedit_flock وdelete_flock وverify_hall_sheet كما في 0039، وflock_activity_after كما
--   في 0037، حرفاً بحرف؛ ويُسقط الكتّاب الثلاثة وparties_register والثابتين وflock_eggs_out_json وجدول flock_day_eggs_out وعمودي الوجبة. **طريق رفض**: صفّ
--   تسويق (ولو مُسح: الصفّ يحمل نسخة رآها جهاز)، أو رصيد سابق كُتب (eggs_opening_version > 0، ولو مُسح)، أو مركون فيه eggs_out أو eggs_out_add أو
--   eggs_opening، كلّ واحد يوقف التراجع بصوت (بيانات لا يحملها النموذج القديم).
-- تنعاد بأمان: create table/index if not exists، وadd column if not exists، وإسقاط القيد قبل إضافته، وكتلة do تفحص الكتالوج قبل السياسة، وcreate or replace
--   للمحفّز والدوالّ، وrevoke وgrant.

set lock_timeout = '5s';

-- ─── أ. التسويق: البيض المسوَّق لكلّ (وجبة، يوم) ────────────────────────────────────────────────────────────────────────────
-- صفّ واحد لكلّ (منشأة، وجبة، يوم) لا يُحذف: البيض من صفر إلى 10,000,000 أو فارغ (مُسح)، والنسخة تكبر بكلّ تغيير. القاعة والحقل والوحدة من الوجبة
-- (سياسة القراءة بعمود الصفّ، والمفتاح المركّب للقاعة).
create table if not exists public.flock_day_eggs_out (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null default public.auth_org() references public.orgs (id),
  flock_id uuid not null,
  hall_id uuid not null,
  site_id uuid not null,
  division_id uuid not null,
  on_date date not null,
  eggs integer,
  version bigint not null default 1,
  created_at timestamptz not null default now(),
  created_by uuid default auth.uid(),
  updated_at timestamptz not null default now(),
  updated_by uuid default auth.uid(),
  constraint flock_day_eggs_out_eggs_check check (eggs is null or eggs between 0 and 10000000),
  constraint flock_day_eggs_out_version_check check (version >= 1),
  constraint flock_day_eggs_out_on_date_check check (isfinite(on_date)),
  unique (org_id, id),
  unique (org_id, flock_id, on_date),
  foreign key (org_id, flock_id) references public.flocks (org_id, id),
  foreign key (org_id, division_id, site_id, hall_id) references public.halls (org_id, division_id, site_id, id)
);
create index if not exists flock_day_eggs_out_hall on public.flock_day_eggs_out (org_id, division_id, site_id, hall_id);

alter table public.flock_day_eggs_out enable row level security;

do $$
begin
  -- القراءة بنطاق حقل القاعة كـflock_day_kerosene (FOUNDATION ٥٤٤)، والكتابة بـset_flock_eggs_out وadd_flock_eggs_out وحدهما.
  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'flock_day_eggs_out' and policyname = 'flock_day_eggs_out_read') then
    create policy flock_day_eggs_out_read on public.flock_day_eggs_out for select to authenticated
      using (org_id = (select public.auth_org()) and (select public.in_scope_site(site_id)));
  end if;
  execute 'create or replace trigger audit_flock_day_eggs_out after insert or update or delete on public.flock_day_eggs_out for each row execute function private.audit_row()';
end
$$;

revoke all on table public.flock_day_eggs_out from anon, authenticated;
grant select on table public.flock_day_eggs_out to authenticated;
revoke truncate on table public.flock_day_eggs_out from service_role;

-- ─── ب. رصيد البيض السابق على الوجبة ────────────────────────────────────────────────────────────────────────────────────
-- البيض في القاعة يوم بدأ النظام يعدّها (قاعة بدأت قبله)، من صفر إلى 10,000,000 أو فارغ؛ ونسخته صفر ما لم يُكتب وتكبر بكلّ تغيير، ولا تمسّ version الوجبة.
alter table public.flocks add column if not exists eggs_opening integer;
alter table public.flocks add column if not exists eggs_opening_version bigint not null default 0;
alter table public.flocks drop constraint if exists flocks_eggs_opening_check,
  add constraint flocks_eggs_opening_check check (eggs_opening is null or eggs_opening between 0 and 10000000);
alter table public.flocks drop constraint if exists flocks_eggs_opening_version_check,
  add constraint flocks_eggs_opening_version_check check (eggs_opening_version >= 0 and (eggs_opening is null or eggs_opening_version >= 1));

-- ─── ج. المساعد ────────────────────────────────────────────────────────────────────────────────────────────────────
-- تسويق اليوم بالشكل الذي ترجعه set_flock_eggs_out وadd_flock_eggs_out (saved وstale_eggs_out): اليوم والبيض والنسخة، وبلا صفّ بيض ونسخة فارغان.
create or replace function private.flock_eggs_out_json(p_on date, k public.flock_day_eggs_out) returns jsonb
language sql immutable set search_path = pg_catalog, pg_temp as $$
  select jsonb_build_object('on', p_on, 'eggs', k.eggs, 'version', k.version)
$$;

-- ─── د. الكتّاب (flock_day.save، بالطابور ومرجع client_ref) ─────────────────────────────────────────────────────────────
-- التسويق: جسم set_flock_kerosene (0039) بالبيض بدل اللترات. p_expected_version نسخة صفّ اليوم التي رآها الجهاز (فارغ = رأى بلا صفّ). إن كان الحال الآن هو
-- المطلوب (البيض نفسه، أو بلا بيض والمطلوب مسحه) فحُفظ بلا كتابة ولا نسخة جديدة (إعادة بعد جواب ضاع، أو جهازان كتبا الشيء نفسه)؛ وإلّا إن تغيّر عمّا
-- رآه فـstale_eggs_out بما في الخادم. الأقفال: الفترة للمشاركة ← صفّ الوجبة للتحديث (كاتبان ليوم واحد يترتّبان، فيرى الثاني صفّ الأوّل بعد ثباته) ← صفّ
-- التسويق. ومن الطابور (p_queued) تُركن الأربعة التي تتغيّر والعملية في الجهاز كالكاز؛ ووجبة اللحم ترمي قبلها كلّها ولا تُركن.
create or replace function public.set_flock_eggs_out(p_flock uuid, p_on date, p_eggs integer, p_expected_version bigint, p_client_ref uuid,
  p_queued boolean default false)
returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_fn constant text := 'set_flock_eggs_out';
  v_cached jsonb;
  v_today date := public.app_today();
  v_queued boolean := coalesce(p_queued, false);
  v_lock date;
  v_park text;
  f public.flocks;
  k public.flock_day_eggs_out;
begin
  v_cached := private.ref_claim(v_fn, p_client_ref, jsonb_build_object('flock', p_flock, 'on', p_on, 'eggs', p_eggs,
    'expected_version', p_expected_version, 'queued', v_queued));
  if v_cached is not null then
    return v_cached;
  end if;
  perform private.require('flock_day.save');
  set local lock_timeout = '5s';
  perform private.period_guard();
  select * into f from public.flocks x where x.org_id = public.auth_org() and x.id = p_flock for update;
  if f.id is null then
    raise exception 'flock_not_found' using hint = 'هذه الوجبة غير موجودة في منشأتك. حدّث الشاشة.';
  end if;
  -- التسويق لوجبات البيّاض وحدها: وجبة اللحم خطأ في الشاشة لا يتغيّر بانتظار، فيرمي مباشرةً ومن الطابور.
  if f.kind <> 'layer' then
    raise exception 'eggs_on_broiler' using hint = 'هذه وجبة لحم، والتسويق ورصيد البيض لوجبات البيّاض وحدها.';
  end if;
  if p_on is null or not isfinite(p_on) then
    raise exception 'date_required' using hint = 'اختر يوماً من أيّام الوجبة.';
  end if;
  if p_on > v_today then
    raise exception 'date_in_future' using hint = format('يوم %s لم يأتِ بعد؛ يُكتب التسويق لليوم %s أو لما قبله من أيّام الوجبة.', to_char(p_on, 'DD/MM/YYYY'), to_char(v_today, 'DD/MM/YYYY'));
  end if;
  -- الأربعة التي تتغيّر والعملية بالطابور: بنداء مباشر ترمي، ومن الطابور تُركن وترجع parked؛ والملغاة (حُذفت قاعتها) أوّلاً كالكاز.
  select l.locked_through into v_lock from public.period_locks l where l.org_id = f.org_id;
  v_park := case when f.status = 'void' then 'flock_void' when f.status = 'closed' then 'flock_closed' when not public.in_scope_site(f.site_id) then 'out_of_scope'
    when v_lock is not null and p_on <= v_lock then 'period_locked' end;
  if v_park is not null and v_queued then
    insert into public.flock_day_rejects (org_id, flock_id, hall_id, site_id, division_id, on_date, client_ref, payload, reason, created_by, visit_id)
    values (f.org_id, f.id, f.hall_id, f.site_id, f.division_id, p_on, p_client_ref, jsonb_build_object('eggs_out', p_eggs), v_park, auth.uid(),
      md5('eggs_out:' || coalesce(auth.uid()::text, '') || ':' || f.id::text || ':' || to_char(p_on, 'YYYY-MM-DD'))::uuid)
    on conflict (org_id, visit_id) where visit_id is not null do update
      set client_ref = excluded.client_ref, payload = excluded.payload, reason = excluded.reason, created_at = now(),
          version = public.flock_day_rejects.version + 1, decision = null, decided_by = null, decided_at = null;
    return private.ref_store(v_fn, p_client_ref, jsonb_build_object('status', 'parked', 'reason', v_park));
  end if;
  if v_park = 'out_of_scope' then
    raise exception 'out_of_scope' using hint = 'قاعة هذه الوجبة خارج نطاقك. اطلب من مالك المنشأة إضافة حقلها إلى نطاقك.';
  end if;
  perform private.flock_day_check(f, p_on);
  if p_eggs < 0 or p_eggs > 10000000 then
    raise exception 'bad_value' using hint = 'التسويق عدد البيض، عددٌ صحيح من صفر إلى 10,000,000.';
  end if;
  select * into k from public.flock_day_eggs_out x where x.org_id = f.org_id and x.flock_id = f.id and x.on_date = p_on for update;
  if (k.id is null and p_eggs is null) or (k.id is not null and k.eggs is not distinct from p_eggs) then
    return private.ref_store(v_fn, p_client_ref, jsonb_build_object('status', 'saved', 'eggs_out', private.flock_eggs_out_json(p_on, k)));
  end if;
  if p_expected_version is distinct from k.version then
    return private.ref_store(v_fn, p_client_ref, jsonb_build_object('status', 'stale_eggs_out', 'server', private.flock_eggs_out_json(p_on, k)));
  end if;
  if k.id is null then
    insert into public.flock_day_eggs_out (org_id, flock_id, hall_id, site_id, division_id, on_date, eggs, version)
    values (f.org_id, f.id, f.hall_id, f.site_id, f.division_id, p_on, p_eggs, 1)
    returning * into k;
  else
    update public.flock_day_eggs_out x set eggs = p_eggs, version = x.version + 1, updated_at = now(), updated_by = auth.uid()
    where x.org_id = k.org_id and x.id = k.id
    returning * into k;
  end if;
  return private.ref_store(v_fn, p_client_ref, jsonb_build_object('status', 'saved', 'eggs_out', private.flock_eggs_out_json(p_on, k)));
end
$$;

-- إضافة التسويق (الجولة): جسم add_flock_gas (0039) بالبيض بدل القناني: يضيف إلى تسويق اليوم (ينشئ الصفّ إن غاب)، بلا شرط نسخة (الإضافة لا تكتب فوق
-- شيء)، والإضافة من 1 إلى 10,000,000 ومجموع اليوم لا يزيد على 10,000,000 (eggs_out_over يسمّي المسجَّل والمضاف وما يتّسع له اليوم). ومن الطابور تُركن
-- الأربعة كالإضافة للغاز، كلّ إضافة سطرٌ بمرجعها (payload = {"eggs_out_add": n})؛ ووجبة اللحم ترمي قبلها كلّها.
create or replace function public.add_flock_eggs_out(p_flock uuid, p_on date, p_add integer, p_client_ref uuid, p_queued boolean default false)
returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_fn constant text := 'add_flock_eggs_out';
  v_cached jsonb;
  v_today date := public.app_today();
  v_queued boolean := coalesce(p_queued, false);
  v_lock date;
  v_park text;
  v_hall text;
  f public.flocks;
  k public.flock_day_eggs_out;
begin
  v_cached := private.ref_claim(v_fn, p_client_ref, jsonb_build_object('flock', p_flock, 'on', p_on, 'add', p_add, 'queued', v_queued));
  if v_cached is not null then
    return v_cached;
  end if;
  perform private.require('flock_day.save');
  set local lock_timeout = '5s';
  perform private.period_guard();
  select * into f from public.flocks x where x.org_id = public.auth_org() and x.id = p_flock for update;
  if f.id is null then
    raise exception 'flock_not_found' using hint = 'هذه الوجبة غير موجودة في منشأتك. حدّث الشاشة.';
  end if;
  if f.kind <> 'layer' then
    raise exception 'eggs_on_broiler' using hint = 'هذه وجبة لحم، والتسويق ورصيد البيض لوجبات البيّاض وحدها.';
  end if;
  if p_on is null or not isfinite(p_on) then
    raise exception 'date_required' using hint = 'اختر يوماً من أيّام الوجبة.';
  end if;
  if p_on > v_today then
    raise exception 'date_in_future' using hint = format('يوم %s لم يأتِ بعد؛ يُضاف التسويق لليوم %s أو لما قبله من أيّام الوجبة.', to_char(p_on, 'DD/MM/YYYY'), to_char(v_today, 'DD/MM/YYYY'));
  end if;
  -- الأربعة التي تتغيّر والعملية بالطابور: بنداء مباشر ترمي، ومن الطابور تُركن وترجع parked (كلّ إضافة صفّ بمرجعها).
  select l.locked_through into v_lock from public.period_locks l where l.org_id = f.org_id;
  v_park := case when f.status = 'void' then 'flock_void' when f.status = 'closed' then 'flock_closed' when not public.in_scope_site(f.site_id) then 'out_of_scope'
    when v_lock is not null and p_on <= v_lock then 'period_locked' end;
  if v_park is not null and v_queued then
    insert into public.flock_day_rejects (org_id, flock_id, hall_id, site_id, division_id, on_date, client_ref, payload, reason, created_by, visit_id)
    values (f.org_id, f.id, f.hall_id, f.site_id, f.division_id, p_on, p_client_ref, jsonb_build_object('eggs_out_add', p_add), v_park, auth.uid(),
      md5('eggs_out_add:' || p_client_ref::text)::uuid)
    on conflict (org_id, visit_id) where visit_id is not null do update
      set client_ref = excluded.client_ref, payload = excluded.payload, reason = excluded.reason, created_at = now(),
          version = public.flock_day_rejects.version + 1, decision = null, decided_by = null, decided_at = null;
    return private.ref_store(v_fn, p_client_ref, jsonb_build_object('status', 'parked', 'reason', v_park));
  end if;
  if v_park = 'out_of_scope' then
    raise exception 'out_of_scope' using hint = 'قاعة هذه الوجبة خارج نطاقك. اطلب من مالك المنشأة إضافة حقلها إلى نطاقك.';
  end if;
  perform private.flock_day_check(f, p_on);
  if p_add is null or p_add < 1 or p_add > 10000000 then
    raise exception 'bad_value' using hint = 'اكتب البيض المسوَّق المضاف عدداً صحيحاً من 1 إلى 10,000,000.';
  end if;
  select * into k from public.flock_day_eggs_out x where x.org_id = f.org_id and x.flock_id = f.id and x.on_date = p_on for update;
  if coalesce(k.eggs, 0) + p_add > 10000000 then
    select h.name into v_hall from public.halls h where h.org_id = f.org_id and h.id = f.hall_id;
    -- مراجعة 0036 R3: العدد بين قوسين لا قبل المعدود، والحدّ بالكلمة.
    raise exception 'eggs_out_over' using hint = case
      when coalesce(k.eggs, 0) >= 10000000 then format('تسويق يوم %s في «%s» بلغ الحدّ (عشرة ملايين بيضة لليوم)، فلا يُضاف إليه. إن كان المجموع خطأً فصحّحه من صفحة القاعة.',
        to_char(p_on, 'DD/MM/YYYY'), v_hall)
      else format('المسجَّل من تسويق يوم %s في «%s» حتى الآن (%s)، وإضافة (%s) تتجاوز الحدّ (عشرة ملايين بيضة لليوم). أضف (%s) على الأكثر، أو صحّح مجموع اليوم من صفحة القاعة.',
        to_char(p_on, 'DD/MM/YYYY'), v_hall, to_char(coalesce(k.eggs, 0), 'FM99,999,990'), to_char(p_add, 'FM99,999,990'), to_char(10000000 - coalesce(k.eggs, 0), 'FM99,999,990'))
    end;
  end if;
  if k.id is null then
    insert into public.flock_day_eggs_out (org_id, flock_id, hall_id, site_id, division_id, on_date, eggs, version)
    values (f.org_id, f.id, f.hall_id, f.site_id, f.division_id, p_on, p_add, 1)
    returning * into k;
  else
    update public.flock_day_eggs_out x set eggs = coalesce(x.eggs, 0) + p_add, version = x.version + 1, updated_at = now(), updated_by = auth.uid()
    where x.org_id = k.org_id and x.id = k.id
    returning * into k;
  end if;
  return private.ref_store(v_fn, p_client_ref, jsonb_build_object('status', 'saved', 'eggs_out', private.flock_eggs_out_json(p_on, k)));
end
$$;

-- رصيد البيض السابق: بنمط set_flock_kerosene ويومه يوم التسكين. p_expected_version نسخة الرصيد التي رآها الجهاز (summary.eggs_opening_version؛ صفر وفارغ:
-- لم يُكتب). القيمة نفسها حُفظت بلا نسخة جديدة؛ وإلّا إن تغيّرت النسخة عمّا رآه فـstale_eggs_opening بما في الخادم؛ والفارغ يمسح (والنسخة تكبر). الأقفال:
-- الفترة ← صفّ الوجبة للتحديث (يحمل الرصيد ونسخته، فكاتبان يترتّبان). الحرّاس على يوم التسكين: الملغاة والمغلقة وخارج النطاق وقفل الفترة ترمي مباشرةً
-- وتُركن من الطابور بيوم التسكين (payload = {"eggs_opening": n}، ومعرّف من «eggs_opening:» والكاتب والوجبة ويوم التسكين: الأحدث يستبدل الأقدم).
create or replace function public.set_flock_eggs_opening(p_flock uuid, p_eggs integer, p_expected_version bigint, p_client_ref uuid,
  p_queued boolean default false)
returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_fn constant text := 'set_flock_eggs_opening';
  v_cached jsonb;
  v_queued boolean := coalesce(p_queued, false);
  v_lock date;
  v_park text;
  v_hall text;
  f public.flocks;
begin
  v_cached := private.ref_claim(v_fn, p_client_ref, jsonb_build_object('flock', p_flock, 'eggs', p_eggs, 'expected_version', p_expected_version,
    'queued', v_queued));
  if v_cached is not null then
    return v_cached;
  end if;
  perform private.require('flock_day.save');
  set local lock_timeout = '5s';
  perform private.period_guard();
  select * into f from public.flocks x where x.org_id = public.auth_org() and x.id = p_flock for update;
  if f.id is null then
    raise exception 'flock_not_found' using hint = 'هذه الوجبة غير موجودة في منشأتك. حدّث الشاشة.';
  end if;
  if f.kind <> 'layer' then
    raise exception 'eggs_on_broiler' using hint = 'هذه وجبة لحم، والتسويق ورصيد البيض لوجبات البيّاض وحدها.';
  end if;
  -- بلا تسكين لا يوم للرصيد السابق يُركن عليه أو يُفحص: ترمي مباشرةً ومن الطابور.
  if f.placed_on is null then
    if f.status = 'void' then
      raise exception 'flock_void' using hint = 'حُذفت قاعة هذا الفوج، فلا يُعرض ولا يُسجَّل له شيء.';
    end if;
    select h.name into v_hall from public.halls h where h.org_id = f.org_id and h.id = f.hall_id;
    raise exception 'flock_not_placed' using hint = format('وجبة «%s» لم تُسكَّن بعد، فلا رصيد بيض سابق لها.', v_hall);
  end if;
  select l.locked_through into v_lock from public.period_locks l where l.org_id = f.org_id;
  v_park := case when f.status = 'void' then 'flock_void' when f.status = 'closed' then 'flock_closed' when not public.in_scope_site(f.site_id) then 'out_of_scope'
    when v_lock is not null and f.placed_on <= v_lock then 'period_locked' end;
  if v_park is not null and v_queued then
    insert into public.flock_day_rejects (org_id, flock_id, hall_id, site_id, division_id, on_date, client_ref, payload, reason, created_by, visit_id)
    values (f.org_id, f.id, f.hall_id, f.site_id, f.division_id, f.placed_on, p_client_ref, jsonb_build_object('eggs_opening', p_eggs), v_park, auth.uid(),
      md5('eggs_opening:' || coalesce(auth.uid()::text, '') || ':' || f.id::text || ':' || to_char(f.placed_on, 'YYYY-MM-DD'))::uuid)
    on conflict (org_id, visit_id) where visit_id is not null do update
      set client_ref = excluded.client_ref, payload = excluded.payload, reason = excluded.reason, created_at = now(),
          version = public.flock_day_rejects.version + 1, decision = null, decided_by = null, decided_at = null;
    return private.ref_store(v_fn, p_client_ref, jsonb_build_object('status', 'parked', 'reason', v_park));
  end if;
  if v_park = 'out_of_scope' then
    raise exception 'out_of_scope' using hint = 'قاعة هذه الوجبة خارج نطاقك. اطلب من مالك المنشأة إضافة حقلها إلى نطاقك.';
  end if;
  perform private.flock_day_check(f, f.placed_on);
  if p_eggs < 0 or p_eggs > 10000000 then
    raise exception 'bad_value' using hint = 'رصيد البيض السابق عدد البيض، عددٌ صحيح من صفر إلى 10,000,000.';
  end if;
  if f.eggs_opening is not distinct from p_eggs then
    return private.ref_store(v_fn, p_client_ref, jsonb_build_object('status', 'saved',
      'eggs_opening', jsonb_build_object('eggs', f.eggs_opening, 'version', f.eggs_opening_version)));
  end if;
  if coalesce(p_expected_version, 0) is distinct from f.eggs_opening_version then
    return private.ref_store(v_fn, p_client_ref, jsonb_build_object('status', 'stale_eggs_opening',
      'server', jsonb_build_object('eggs', f.eggs_opening, 'version', f.eggs_opening_version)));
  end if;
  update public.flocks x set eggs_opening = p_eggs, eggs_opening_version = x.eggs_opening_version + 1
  where x.org_id = f.org_id and x.id = f.id
  returning * into f;
  return private.ref_store(v_fn, p_client_ref, jsonb_build_object('status', 'saved',
    'eggs_opening', jsonb_build_object('eggs', f.eggs_opening, 'version', f.eggs_opening_version)));
end
$$;

-- ─── هـ. الورقة والملخّص (مفاتيح جديدة فقط: الواجهة المنشورة تقرأ القائمة بين التطبيق والدمج) ─────────────────────────────────────
-- hall_sheet: آخر جسم 0038_hall_sections (الكاز من 0037، والأقسام والخطّة العامّة). زاد: صفّ التسويق لكلّ يوم، والحيّ أوّل اليوم ورصيد البيض آخره
-- وأوّله في z، ومفاتيح الأيّام والمجاميع والخلاصة، وmonths من أيّام z نفسها (مجاميع شهر = مجموع ما تعرضه الورقة في أيّامه).
create or replace function public.hall_sheet(p_flock uuid) returns jsonb
language plpgsql stable security definer set search_path = public, pg_temp set plan_cache_mode = force_generic_plan as $$
declare
  v_today date := public.app_today();
  f public.flocks;
  v_head jsonb;
  v_end date;
  v_through date;
  v_void boolean;
  v_days jsonb;
  v_totals jsonb;
  v_summary jsonb;
  v_live bigint;
  v_net numeric;
  v_sold_kg numeric;
  v_unweighed bigint;
  v_last uuid;
  v_eggs_balance bigint;
  v_months jsonb;
begin
  perform private.require('read');
  f := private.flock_for(p_flock, false);
  if f.placed_on is null then
    raise exception 'flock_not_placed' using hint = 'هذه الوجبة لم تُسكَّن بعد، فلا ورقة لها.';
  end if;
  v_head := private.hall_flock_json(f);
  v_end := (v_head ->> 'end_on')::date;
  v_through := greatest(f.placed_on, case
    when f.status = 'closed' then f.closed_on
    when v_end is not null then greatest(v_today, v_end)
    when f.kind = 'broiler' then greatest(v_today, f.placed_on + (45 - f.age_days_at_placement))
    else v_today end);
  v_void := public.can('void') and f.status <> 'closed';
  with g as (
    select f.placed_on + s.n as d from generate_series(0, v_through - f.placed_on) as s(n)
  ), lines as (
    select private.issue_day(x) as d, x.id, x.doc_no, x.issued_on, x.posted_at, l.line_no, l.item_id, i.name, l.qty_base, l.base_unit,
      private.issue_mass_kg(l.qty_base, l.base_unit, l.density_kg_per_l, l.piece_mass_kg) as kg,
      v_void and public.in_scope_site(x.site_id) and public.in_scope_wh(x.warehouse_id) as voidable
    from public.flock_issues x
    join public.flock_issue_lines l on l.org_id = x.org_id and l.issue_id = x.id
    join public.items i on i.org_id = l.org_id and i.id = l.item_id
    where x.org_id = f.org_id and x.flock_id = f.id and x.status = 'posted' and l.cost_kind = 'feed'
  ), fd as (
    select o.d, sum(o.kg) as kg, count(*) filter (where o.kg is null) as unweighed,
      jsonb_agg(jsonb_build_object('issue_id', o.id, 'doc_no', o.doc_no, 'item_id', o.item_id, 'item_name', o.name, 'qty', round(o.qty_base, 3)::text,
        'unit', o.base_unit, 'issued_on', o.issued_on, 'can_void', o.voidable) order by o.posted_at, o.doc_no collate "C", o.line_no) as feed
    from lines o group by o.d
  ), carry as (
    -- مراجعة 0035: العلف المنقول من دورة سابقة يدخل القاعة يوم تطبيقه (يوم التسكين)، فهو من المرسل كما يعدّه report_days (given_kg).
    select l.applied_on as d, sum(m.kg) as kg, count(*) as n, count(*) filter (where m.kg is null) as unweighed
    from public.flock_close_lines l
    cross join lateral (select private.issue_mass_kg(l.qty_base, l.base_unit, l.density_kg_per_l, l.piece_mass_kg) as kg) as m
    where l.org_id = f.org_id and l.to_flock_id = f.id and l.carry_status = 'applied' and l.cost_kind = 'feed'
    group by l.applied_on
  ), back as (
    -- ومن الإغلاق: الراجع إلى المخزن والمنقول للدورة التالية يوم الإغلاق، خارج الصافي كما يعدّه report_days_extra (out_kg).
    select c.closed_on as d, sum(m.kg) as kg, count(*) as n, count(*) filter (where m.kg is null) as unweighed
    from public.flock_closes c
    join public.flock_close_lines l on l.org_id = c.org_id and l.close_id = c.id
    cross join lateral (select private.issue_mass_kg(l.qty_base, l.base_unit, l.density_kg_per_l, l.piece_mass_kg) as kg) as m
    where c.org_id = f.org_id and c.flock_id = f.id and c.status = 'closed' and l.cost_kind = 'feed' and l.action in ('return', 'carry')
    group by c.closed_on
  ), y as (
    select g.d, r.dead, r.culled, r.version, r.note, r.eggs_total, r.eggs_cracked, r.eggs_broken, gs.cylinders, gs.version as gas_version,
      ks.liters, ks.version as kerosene_version,
      eo.eggs as eggs_out, eo.version as eggs_out_version,
      r.dead_parts,
      case when fd.kg is not null or ci.kg is not null then coalesce(fd.kg, 0) + coalesce(ci.kg, 0) end as kg,
      coalesce(fd.unweighed, 0) + coalesce(ci.unweighed, 0) + coalesce(bk.unweighed, 0) as unweighed,
      coalesce(ci.n, 0) as carry_n, ci.kg as carry_kg, coalesce(bk.n, 0) as back_n, bk.kg as back_kg,
      fd.feed, coalesce(k.sold, 0) as sold, k.sold_kg, coalesce(k.adjust, 0) as adjust
    from g
    left join public.flock_daily r on r.org_id = f.org_id and r.flock_id = f.id and r.on_date = g.d
    left join public.flock_day_gas gs on gs.org_id = f.org_id and gs.flock_id = f.id and gs.on_date = g.d
    left join public.flock_day_kerosene ks on ks.org_id = f.org_id and ks.flock_id = f.id and ks.on_date = g.d
    left join public.flock_day_eggs_out eo on eo.org_id = f.org_id and eo.flock_id = f.id and eo.on_date = g.d
    left join fd on fd.d = g.d
    left join carry ci on ci.d = g.d
    left join back bk on bk.d = g.d
    left join private.flock_count_days(f.id) as k on k.on_date = g.d
  ), z as (
    select y.*, f.placed_count - sum(coalesce(y.dead, 0) + coalesce(y.culled, 0) + y.sold - y.adjust) over (order by y.d rows unbounded preceding) as live_end,
      -- 0042: الحيّ أوّل اليوم (حيّ آخر اليوم الذي قبله، والأوّل المسكَّن)، ورصيد البيض آخر اليوم وأوّله: رصيد سابق + الإنتاج − المكسور − التسويق من يوم
      -- التسكين (لا حصر بصفر).
      f.placed_count - coalesce(sum(coalesce(y.dead, 0) + coalesce(y.culled, 0) + y.sold - y.adjust)
        over (order by y.d rows between unbounded preceding and 1 preceding), 0) as live_start,
      coalesce(f.eggs_opening, 0) + sum(coalesce(y.eggs_total, 0) - coalesce(y.eggs_broken, 0) - coalesce(y.eggs_out, 0))
        over (order by y.d rows unbounded preceding) as eggs_balance,
      coalesce(f.eggs_opening, 0) + coalesce(sum(coalesce(y.eggs_total, 0) - coalesce(y.eggs_broken, 0) - coalesce(y.eggs_out, 0))
        over (order by y.d rows between unbounded preceding and 1 preceding), 0) as eggs_start
    from y
  )
  select
    jsonb_agg(jsonb_build_object('on', z.d, 'age', z.d - f.placed_on + f.age_days_at_placement, 'day_no', z.d - f.placed_on + 1,
      'dead', case when z.version is not null then z.dead + z.culled end, 'culled', z.culled, 'day_version', z.version, 'note', z.note,
      'gas', z.cylinders, 'gas_version', z.gas_version, 'kerosene', z.liters, 'kerosene_version', z.kerosene_version,
      'feed_kg', round(z.kg, 3)::text, 'feed', coalesce(z.feed, '[]'::jsonb),
      'carry_in_kg', case when z.carry_n > 0 then round(z.carry_kg, 3)::text end, 'feed_back_kg', case when z.back_n > 0 then round(z.back_kg, 3)::text end,
      'eggs_total', case when f.kind = 'layer' then z.eggs_total end, 'eggs_cracked', case when f.kind = 'layer' then z.eggs_cracked end,
      'eggs_broken', case when f.kind = 'layer' then z.eggs_broken end,
      'sold_birds', z.sold, 'sold_net_kg', case when z.sold_kg is not null then round(z.sold_kg, 3)::text end, 'live_end', z.live_end,
      'live_start', z.live_start, 'eggs_out', case when f.kind = 'layer' then z.eggs_out end,
      'eggs_out_version', case when f.kind = 'layer' then z.eggs_out_version end, 'eggs_balance', case when f.kind = 'layer' then z.eggs_balance end,
      'dead_parts', z.dead_parts) order by z.d),
    jsonb_build_object('dead', coalesce(sum(z.dead + z.culled), 0)::bigint, 'gas', coalesce(sum(z.cylinders), 0)::bigint,
      'kerosene', coalesce(sum(z.liters), 0)::bigint,
      'feed_kg', round(coalesce(sum(z.kg), 0), 3)::text, 'feed_back_kg', round(coalesce(sum(z.back_kg), 0), 3)::text,
      'sold_birds', sum(z.sold)::bigint, 'sold_net_kg', round(coalesce(sum(z.sold_kg), 0), 3)::text,
      'eggs_total', case when f.kind = 'layer' then coalesce(sum(z.eggs_total), 0)::bigint end,
      'eggs_out', case when f.kind = 'layer' then coalesce(sum(z.eggs_out), 0)::bigint end,
      'eggs_broken', case when f.kind = 'layer' then coalesce(sum(z.eggs_broken), 0)::bigint end,
      'dead_parts', case when f.section_counts is not null then coalesce(private.parts_add(array_agg(z.dead_parts) filter (where z.dead_parts is not null)),
        array_fill(0, array[cardinality(f.section_counts)])) end),
    (array_agg(z.live_end order by z.d desc))[1],
    coalesce(sum(z.kg), 0) - coalesce(sum(z.back_kg), 0), coalesce(sum(z.sold_kg), 0), coalesce(sum(z.unweighed), 0),
    -- 0042: رصيد البيض آخر آخر يوم؛ والأشهر التقويميّة في أيّام الورقة بترتيبها: مجاميع أيّام كلّ شهر كما تعرضها الورقة (العلف مجموع خانات أيّامه)، والحيّ
    -- أوّل أوّل يوم فيه وآخر آخر يوم، ورصيد البيض قبل أوّله وآخر آخره (والبيض فارغ لغير البيّاض).
    (array_agg(z.eggs_balance order by z.d desc))[1],
    (select jsonb_agg(jsonb_build_object('month', m.month, 'from', m.first_d, 'to', m.last_d, 'days', m.days, 'dead', m.dead, 'gas', m.gas,
        'kerosene', m.kerosene, 'feed_kg', m.feed_kg::text, 'live_start', m.live_start, 'live_end', m.live_end,
        'eggs_total', case when f.kind = 'layer' then m.eggs_total end, 'eggs_broken', case when f.kind = 'layer' then m.eggs_broken end,
        'eggs_out', case when f.kind = 'layer' then m.eggs_out end, 'eggs_balance_start', case when f.kind = 'layer' then m.eggs_start end,
        'eggs_balance_end', case when f.kind = 'layer' then m.eggs_end end) order by m.month)
      from (
        select to_char(w.d, 'YYYY-MM') as month, min(w.d) as first_d, max(w.d) as last_d, count(*)::int as days,
          coalesce(sum(w.dead + w.culled), 0)::bigint as dead, coalesce(sum(w.cylinders), 0)::bigint as gas, coalesce(sum(w.liters), 0)::bigint as kerosene,
          round(coalesce(sum(round(w.kg, 3)), 0), 3) as feed_kg,
          (array_agg(w.live_start order by w.d))[1] as live_start, (array_agg(w.live_end order by w.d desc))[1] as live_end,
          coalesce(sum(w.eggs_total), 0)::bigint as eggs_total, coalesce(sum(w.eggs_broken), 0)::bigint as eggs_broken,
          coalesce(sum(w.eggs_out), 0)::bigint as eggs_out,
          (array_agg(w.eggs_start order by w.d))[1] as eggs_start, (array_agg(w.eggs_balance order by w.d desc))[1] as eggs_end
        from z as w group by to_char(w.d, 'YYYY-MM')
      ) as m)
  into v_days, v_totals, v_live, v_net, v_sold_kg, v_unweighed, v_eggs_balance, v_months
  from z;
  -- الخلاصة: النفوق من المسكَّن، والحيّ آخر آخر يوم، ومعدّل وزن المباع، والمرسل (ومعه المنقول إليها) والراجع منها عند الإغلاق (إلى المخزن أو للدورة التالية)
  -- وصافيهما، ومعامل التحويل = الصافي ÷ صافي المباع (= flock_cycle_report.kpis.fcr_final للوجبة المغلقة، بلا سطر بلا كتلة)، والأكياس بحجم كيس واحد مشترك
  -- لكلّ سطر مرسل أو منقول إليها.
  select jsonb_build_object('placed', f.placed_count, 'dead', (v_totals ->> 'dead')::bigint,
      'mortality_pct', private.flock_pct((v_totals ->> 'dead')::numeric, f.placed_count), 'live', v_live,
      'feed_kg', v_totals ->> 'feed_kg', 'feed_back_kg', v_totals ->> 'feed_back_kg', 'feed_net_kg', round(v_net, 3)::text,
      'feed_bags', case when b.lines > 0 and b.sized = b.lines and b.sizes = 1 and (v_totals ->> 'feed_kg')::numeric > 0
        then private._mul_div_round((v_totals ->> 'feed_kg')::numeric, 1, b.size, 3)::text end,
      'gas', (v_totals ->> 'gas')::bigint, 'kerosene', (v_totals ->> 'kerosene')::bigint,
      'sold_birds', (v_totals ->> 'sold_birds')::bigint, 'sold_net_kg', v_totals ->> 'sold_net_kg',
      'avg_weight_kg', case when (v_totals ->> 'sold_birds')::numeric > 0 and (v_totals ->> 'sold_net_kg')::numeric > 0
        then private._mul_div_round((v_totals ->> 'sold_net_kg')::numeric, 1, (v_totals ->> 'sold_birds')::numeric, 3)::text end,
      -- 0042: للبيّاض رصيد البيض السابق ونسخته (شرط كتابته)، والإنتاج والمكسور والتسويق في الورقة كلّها، ورصيد آخر يوم فيها.
      'eggs_opening', case when f.kind = 'layer' then f.eggs_opening end, 'eggs_opening_version', case when f.kind = 'layer' then f.eggs_opening_version end,
      'eggs_total', (v_totals ->> 'eggs_total')::bigint, 'eggs_broken', (v_totals ->> 'eggs_broken')::bigint, 'eggs_out', (v_totals ->> 'eggs_out')::bigint,
      'eggs_balance', case when f.kind = 'layer' then v_eggs_balance end,
      'fcr', case when v_unweighed = 0 and v_net > 0 and v_sold_kg > 0 then private._mul_div_round(v_net, 1, v_sold_kg, 3)::text end)
  into v_summary
  from (
    select count(*) as lines, count(q.size) as sized, count(distinct q.size) as sizes, max(q.size) as size
    from (
      select case
          when l.base_unit = 'pc' then l.piece_mass_kg
          when l.base_unit = 'kg' then (select case when count(*) filter (where u.is_default) = 1 then max(u.factor_to_base) filter (where u.is_default)
              when count(*) = 1 then max(u.factor_to_base) end
            from public.item_units u where u.org_id = l.org_id and u.item_id = l.item_id and u.archived_at is null and u.party_id is null and u.factor_to_base > 1)
        end as size
      from (
        select l.org_id, l.item_id, l.base_unit, l.piece_mass_kg
        from public.flock_issues x join public.flock_issue_lines l on l.org_id = x.org_id and l.issue_id = x.id
        where x.org_id = f.org_id and x.flock_id = f.id and x.status = 'posted' and l.cost_kind = 'feed'
        union all
        select l.org_id, l.item_id, l.base_unit, l.piece_mass_kg
        from public.flock_close_lines l
        where l.org_id = f.org_id and l.to_flock_id = f.id and l.carry_status = 'applied' and l.cost_kind = 'feed'
      ) as l
    ) as q
  ) as b;
  select (select y.item_id from public.flock_issues x join public.flock_issue_lines y on y.org_id = x.org_id and y.issue_id = x.id
      join public.items i on i.org_id = y.org_id and i.id = y.item_id
      where x.org_id = f.org_id and x.flock_id = f.id and x.status = 'posted' and i.kind = 'feed'
      order by x.posted_at desc, x.doc_no desc, y.line_no limit 1)
  into v_last;
  return jsonb_build_object(
    'today', v_today,
    'flock', v_head,
    'can_write', f.status = 'active',
    'through', v_through,
    'days', coalesce(v_days, '[]'::jsonb),
    'totals', v_totals,
    'summary', v_summary,
    -- 0042: أشهر الورقة بترتيبها (لكلّ نوع).
    'months', coalesce(v_months, '[]'::jsonb),
    -- 0038: أقسام الوجبة المقسومة بترتيبها: عدد كلّ قسم وهلاكاته في الأيّام كلّها ونسبتها إلى عدده (كنسبة الخلاصة، والقسم بلا طيور صفر) والباقي بعد
    -- الهلاكات (المبيع لا يُقسم)؛ وفارغة لغير المقسومة.
    'sections', case when f.section_counts is not null then (select jsonb_agg(jsonb_build_object('no', s.i, 'placed', f.section_counts[s.i],
        'dead', (v_totals -> 'dead_parts' ->> (s.i - 1))::bigint,
        'mortality_pct', coalesce(private.flock_pct((v_totals -> 'dead_parts' ->> (s.i - 1))::numeric, f.section_counts[s.i]), '0.00'),
        'remaining', f.section_counts[s.i] - (v_totals -> 'dead_parts' ->> (s.i - 1))::bigint) order by s.i)
      from generate_subscripts(f.section_counts, 1) as s(i)) end,
    -- الأعلاف للإرسال: كلّ علف فعّال له اليوم متاح في مخازن العلف بنطاق القارئ، أو آخر علف أُرسل لهذه الوجبة؛ والأخير أوّلاً ثمّ الاسم. والمتاح (on_hand)
    -- أكبر ما في مخزن علف واحد اليوم، لا مجموع المخازن: ما يأخذه إرسال واحد (send_flock_feed يصرف من مخزن واحد فيه ما يكفي؛ مراجعة 0035).
    'feed_items', coalesce((select jsonb_agg(jsonb_build_object('item_id', q.id, 'name', q.name, 'base_unit', q.base_unit, 'on_hand', round(q.on_hand, 3)::text,
        'units', q.units, 'last', coalesce(q.id = v_last, false)) order by coalesce(q.id = v_last, false) desc, q.name_norm collate "C", q.id)
      from (
        select i.id, i.name, i.name_norm, i.base_unit,
          coalesce((select max(s.available) from public.warehouses w cross join lateral private.stock_at(i.id, w.id, v_today) as s
            where w.org_id = i.org_id and w.kind = 'feed' and w.archived_at is null and public.in_scope_wh(w.id)), 0) as on_hand,
          coalesce((select jsonb_agg(jsonb_build_object('id', u.id, 'name', u.label, 'base_qty', u.factor_to_base::text)
              order by u.is_default desc, u.factor_to_base, u.label collate "C", u.id)
            from public.item_units u where u.org_id = i.org_id and u.item_id = i.id and u.archived_at is null and u.party_id is null), '[]'::jsonb) as units
        from public.items i
        where i.org_id = f.org_id and i.archived_at is null and i.kind = 'feed'
      ) as q
      where q.on_hand > 0 or q.id = v_last), '[]'::jsonb),
    'rejects', coalesce((select jsonb_agg(private.flock_reject_json(r) order by r.on_date, r.created_at, r.id)
      from public.flock_day_rejects r where r.org_id = f.org_id and r.flock_id = f.id and r.decision is null), '[]'::jsonb));
end
$$;

-- flock_summary: آخر جسم 0038_hall_sections. زاد: للبيّاض المسكَّن تسويق يوم الملخّص ونسخته ورصيد البيض حينه، ومكسور اليوم.
create or replace function private.flock_summary(f public.flocks) returns jsonb
language plpgsql stable security definer set search_path = public, pg_temp as $$
declare
  v_today date := least(public.app_today(), coalesce(f.closed_on, public.app_today()));
  v_dead bigint;
  v_culled bigint;
  v_before bigint;
  v_feed numeric;
  v_unweighed bigint;
  v_feed_days int;
  v_last_feed date;
  v_live bigint;
  v_live_start bigint;
  v_span int;
  w public.flock_weights;
  d public.flock_daily;
  v_fcr text;
  v_rejects int;
  v_sold bigint;
  v_sold_kg numeric;
  v_adjust bigint;
  v_counts_before bigint;
  v_den numeric;
  g public.flock_day_gas;
  v_feed_today numeric;
  v_feed_list jsonb;
  v_last uuid;
  v_section_dead integer[];
  eo public.flock_day_eggs_out;
  v_eggs_balance bigint;
begin
  select coalesce(sum(x.dead), 0), coalesce(sum(x.culled), 0), coalesce(sum(x.dead + x.culled) filter (where x.on_date < v_today), 0),
         count(x.feed_kg)::int, max(x.on_date) filter (where x.feed_kg is not null)
    into v_dead, v_culled, v_before, v_feed_days, v_last_feed
  from public.flock_daily x where x.org_id = f.org_id and x.flock_id = f.id;
  -- 0036 (جواب المالك «عوف سالفة العلف الماكول»): العلف التراكميّ = صافي العلف المرسل بتعريف الورقة الواحد (hall_sheet، 0035) حتى يوم الملخّص: النازل
  -- للقاعة بيومه فيها + المنقول إليها يوم تطبيقه − الراجع والمنقول منها يوم الإغلاق؛ وسطوره بلا كتلة تُعدّ (لا معامل معها، كالورقة).
  select coalesce(sum(m.kg) filter (where m.side = 'in'), 0) - coalesce(sum(m.kg) filter (where m.side = 'back'), 0), count(*) filter (where m.kg is null)
  into v_feed, v_unweighed
  from (
    select 'in' as side, private.issue_mass_kg(l.qty_base, l.base_unit, l.density_kg_per_l, l.piece_mass_kg) as kg
    from public.flock_issues x
    join public.flock_issue_lines l on l.org_id = x.org_id and l.issue_id = x.id
    where x.org_id = f.org_id and x.flock_id = f.id and x.status = 'posted' and l.cost_kind = 'feed' and private.issue_day(x) between f.placed_on and v_today
    union all
    select 'in', private.issue_mass_kg(l.qty_base, l.base_unit, l.density_kg_per_l, l.piece_mass_kg)
    from public.flock_close_lines l
    where l.org_id = f.org_id and l.to_flock_id = f.id and l.carry_status = 'applied' and l.cost_kind = 'feed' and l.applied_on between f.placed_on and v_today
    union all
    select 'back', private.issue_mass_kg(l.qty_base, l.base_unit, l.density_kg_per_l, l.piece_mass_kg)
    from public.flock_closes c
    join public.flock_close_lines l on l.org_id = c.org_id and l.close_id = c.id
    where c.org_id = f.org_id and c.flock_id = f.id and c.status = 'closed' and l.cost_kind = 'feed' and l.action in ('return', 'carry')
      and c.closed_on between f.placed_on and v_today
  ) as m;
  -- 0028: المباع وفرق العدّ (الأصول الحيّة بتاريخها): الحيّ الآن وأوّل اليوم بهما.
  select coalesce(sum(k.sold), 0), coalesce(sum(k.sold_kg), 0), coalesce(sum(k.adjust), 0), coalesce(sum(k.adjust - k.sold) filter (where k.on_date < v_today), 0)
  into v_sold, v_sold_kg, v_adjust, v_counts_before
  from private.flock_count_days(f.id) as k;
  v_live := coalesce(f.placed_count, 0) - v_dead - v_culled - v_sold + v_adjust;
  v_live_start := coalesce(f.placed_count, 0) - v_before + v_counts_before;
  -- أيّام العلف المأكول المسجّل (القاعدة ٢٨) للمفتاحين feed_days وfeed_span_days بمعناهما القديم وحده (الواجهة المنشورة تقرؤهما)؛ ومعامل التحويل
  -- لا يشترطها بعد 0036 (العلف صافي المرسل لا المأكول). 0028 (مراجعة O7): بلا الأيّام التي بدأت بلا طير حيّ، بقاعدة report_days نفسها.
  v_span := case when f.placed_on is not null then (select z.alive from private.flock_alive_days(f, greatest(coalesce(v_last_feed, f.placed_on - 1), v_today - 1)) as z) end;
  -- إعادة مراجعة 0028 DN2: أيّام العلف المسجّلة من أيّام الحيّ نفسها (جولة بعلف على يوم بدأ بلا طير حيّ لا تُعدّ)، بقاعدة report_days.
  v_feed_days := case when f.placed_on is not null then (select z.fed from private.flock_alive_days(f, v_today) as z) else 0 end;
  select * into w from public.flock_weights x where x.org_id = f.org_id and x.flock_id = f.id order by x.on_date desc limit 1;
  select * into d from public.flock_daily x where x.org_id = f.org_id and x.flock_id = f.id and x.on_date = v_today;
  -- 0028: المقام = الحيّ × آخر وزن (إن بقي حيّ ووُزن) + صافي المباع بالغرام؛ ومن بقي حيّاً بلا وزن لا معامل له. 0036: البسط صافي المرسل، ولا معامل
  -- بسطر بلا كتلة فيه (كالورقة)؛ فحين لا يبقى حيّ (بيع الكلّ أو الإغلاق) المعامل = معامل الورقة (الصافي ÷ صافي المباع).
  v_den := case when v_live > 0 and w.id is not null then v_live * w.avg_g else 0 end + v_sold_kg * 1000;
  if v_unweighed = 0 and v_feed > 0 and v_den > 0 and (v_live <= 0 or w.id is not null) then
    v_fcr := private._mul_div_round(v_feed, 1000, v_den, 3)::text;
  end if;
  select count(*)::int into v_rejects from public.flock_day_rejects r where r.org_id = f.org_id and r.flock_id = f.id and r.decision is null;
  -- 0036: غاز اليوم ونسخته؛ وعلف اليوم: سطور الصرف الحيّة بنوع كلفة «علف» بيوم القاعة، والمنقول إليها من الدورة السابقة يوم تطبيقه (مراجعة 0036 R2:
  -- «أُرسل اليوم» = سطر اليوم في الورقة والتقرير اليوميّ)؛ كيلوه بالكتلة (فارغ بلا سطر) وسطوره بالمادّة بوحدة أساسها: المنقول أوّلاً بعلامة carry، ثمّ
  -- المرسل بترتيب أوّل إرسال؛ وآخر علف أُرسل للوجبة (بنوع المادّة «علف»، كما تحسبه hall_sheet).
  select * into g from public.flock_day_gas x where x.org_id = f.org_id and x.flock_id = f.id and x.on_date = v_today;
  select round(sum(o.kg), 3), coalesce(jsonb_agg(jsonb_build_object('item_id', o.item_id, 'item_name', o.name, 'qty', round(o.qty, 3)::text, 'unit', o.base_unit,
      'carry', o.carry) order by o.first_seq, o.item_id), '[]'::jsonb)
  into v_feed_today, v_feed_list
  from (
    select q.carry, q.item_id, q.base_unit, i.name, sum(q.qty_base) as qty, sum(q.kg) as kg, min(q.seq) as first_seq
    from (
      select t.*, row_number() over (order by t.carry desc, t.at, t.doc collate "C", t.line_no) as seq
      from (
        select false as carry, l.item_id, l.base_unit, l.qty_base, private.issue_mass_kg(l.qty_base, l.base_unit, l.density_kg_per_l, l.piece_mass_kg) as kg,
          x.posted_at as at, x.doc_no as doc, l.line_no
        from public.flock_issues x
        join public.flock_issue_lines l on l.org_id = x.org_id and l.issue_id = x.id
        where x.org_id = f.org_id and x.flock_id = f.id and x.status = 'posted' and l.cost_kind = 'feed' and private.issue_day(x) = v_today
        union all
        select true, l.item_id, l.base_unit, l.qty_base, private.issue_mass_kg(l.qty_base, l.base_unit, l.density_kg_per_l, l.piece_mass_kg),
          l.created_at, l.close_id::text, l.line_no
        from public.flock_close_lines l
        where l.org_id = f.org_id and l.to_flock_id = f.id and l.carry_status = 'applied' and l.cost_kind = 'feed' and l.applied_on = v_today
      ) as t
    ) as q
    join public.items i on i.org_id = f.org_id and i.id = q.item_id
    group by q.carry, q.item_id, q.base_unit, i.name
  ) as o;
  select y.item_id into v_last
  from public.flock_issues x
  join public.flock_issue_lines y on y.org_id = x.org_id and y.issue_id = x.id
  join public.items i on i.org_id = y.org_id and i.id = y.item_id
  where x.org_id = f.org_id and x.flock_id = f.id and x.status = 'posted' and i.kind = 'feed'
  order by x.posted_at desc, x.doc_no desc, y.line_no limit 1;
  -- 0042: للبيّاض المسكَّن تسويق يوم الملخّص ونسخته، ورصيد البيض حينه: رصيد سابق + الإنتاج − المكسور − التسويق من يوم التسكين حتى يوم الملخّص
  -- (تعريف الورقة نفسه، بلا حصر بصفر).
  if f.kind = 'layer' and f.placed_on is not null then
    select * into eo from public.flock_day_eggs_out x where x.org_id = f.org_id and x.flock_id = f.id and x.on_date = v_today;
    v_eggs_balance := coalesce(f.eggs_opening, 0)
      + coalesce((select sum(coalesce(x.eggs_total, 0) - coalesce(x.eggs_broken, 0)) from public.flock_daily x
          where x.org_id = f.org_id and x.flock_id = f.id and x.on_date between f.placed_on and v_today), 0)
      - coalesce((select sum(x.eggs) from public.flock_day_eggs_out x
          where x.org_id = f.org_id and x.flock_id = f.id and x.on_date between f.placed_on and v_today), 0);
  end if;
  -- 0038: هلاكات كلّ قسم في الوجبة كلّها (أيّامها كلّها، كـdead_total) للوجبة المقسومة: الجولة تعرض الباقي في كلّ قسم وتفحصه.
  if f.section_counts is not null then
    select coalesce(private.parts_add(array_agg(x.dead_parts) filter (where x.dead_parts is not null)), array_fill(0, array[cardinality(f.section_counts)]))
    into v_section_dead
    from public.flock_daily x where x.org_id = f.org_id and x.flock_id = f.id;
  end if;
  return jsonb_build_object(
    'id', f.id, 'kind', f.kind, 'breed', f.breed, 'status', f.status, 'version', f.version,
    'placed_on', f.placed_on, 'placed_count', f.placed_count, 'age_days_at_placement', f.age_days_at_placement,
    'age_days', case when f.placed_on is null then null else v_today - f.placed_on + f.age_days_at_placement end,
    'days_since_placement', case when f.placed_on is null then null else v_today - f.placed_on + 1 end,
    'dead_total', v_dead, 'culled_total', v_culled, 'live', v_live, 'live_start_today', v_live_start,
    'mortality_pct', private.flock_pct(v_dead + v_culled, f.placed_count),
    'feed_kg_total', round(v_feed, 3)::text, 'feed_days', v_feed_days, 'feed_span_days', v_span,
    'last_weight', case when w.id is null then null else jsonb_build_object('on_date', w.on_date, 'sample_count', w.sample_count, 'avg_g', round(w.avg_g, 1)::text) end,
    'fcr', v_fcr,
    'today', private.flock_day_json(d),
    'eggs_today', case when f.kind = 'layer' then d.eggs_total end,
    'hdep_today', case when f.kind = 'layer' then private.flock_pct(d.eggs_total, v_live_start) end,
    'rejects_pending', v_rejects,
    'sold_birds', v_sold, 'sold_net_kg', round(v_sold_kg, 3)::text, 'count_diff', v_adjust, 'ticketed_birds', private.flock_ticketed(f.id, null),
    'closed_on', f.closed_on,
    'gas_today', g.cylinders, 'gas_today_version', g.version, 'feed_today_kg', v_feed_today::text, 'feed_today', v_feed_list,
    'last_feed_item_id', v_last,
    -- 0042: للبيّاض مكسور اليوم وتسويقه ونسخته (شرط كتابته)، والرصيد الآن.
    'eggs_broken_today', case when f.kind = 'layer' then d.eggs_broken end, 'eggs_out_today', eo.eggs, 'eggs_out_today_version', eo.version,
    'eggs_balance', v_eggs_balance,
    'section_counts', f.section_counts, 'section_dead', v_section_dead);
end
$$;

-- ─── و. الحرّاس (حيث زاد الكاز في 0037 يزيد التسويق بالمعنى نفسه) ──────────────────────────────────────────────────────────
-- edit_flock: آخر جسم 0039_delete_hall. زاد: لا يُنقل التسكين بعد يوم تسويق مسجَّل، والتلميح يسمّي التسويق بعد الكاز.
create or replace function public.edit_flock(p_flock uuid, p_expected_version int, p_placed_on date, p_placed_count integer, p_age_days integer,
  p_breed text, p_client_ref uuid, p_section_counts integer[] default null) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_fn constant text := 'edit_flock';
  v_cached jsonb;
  v_org uuid := public.auth_org();
  v_today date := public.app_today();
  v_lock date;
  v_breed text := nullif(btrim(p_breed), '');
  f public.flocks;
  v_hall text;
  v_first date;
  v_closed date;
  v_losses bigint;
  v_core boolean;
  v_changed boolean;
  v_result jsonb;
  v_counts integer[];
begin
  v_cached := private.ref_claim(v_fn, p_client_ref, jsonb_build_object('flock', p_flock, 'version', p_expected_version, 'placed_on', p_placed_on,
    'count', p_placed_count, 'age', p_age_days, 'breed', p_breed)
    -- 0038: أعداد الأقسام في بصمة المرجع حين تُرسل وحدها (عملية قبل 0038 ببصمتها).
    || case when p_section_counts is not null then jsonb_build_object('section_counts', p_section_counts) else '{}'::jsonb end);
  if v_cached is not null then
    return v_cached;
  end if;
  perform private.require('flock.manage');
  set local lock_timeout = '5s';
  perform private.period_guard();
  select * into f from public.flocks x where x.org_id = v_org and x.id = p_flock for update;
  if f.id is null then
    raise exception 'flock_not_found' using hint = 'هذا الفوج غير موجود في منشأتك (ربّما حُذف من جهاز آخر). حدّث الشاشة.';
  end if;
  if not public.in_scope_site(f.site_id) then
    raise exception 'out_of_scope' using hint = 'قاعة هذا الفوج خارج نطاقك. اطلب من مالك المنشأة إضافة حقلها إلى نطاقك.';
  end if;
  select h.name into v_hall from public.halls h where h.org_id = f.org_id and h.id = f.hall_id;
  if f.status = 'void' then
    raise exception 'flock_void' using hint = 'حُذفت قاعة هذا الفوج، فلا يُعرض ولا يُسجَّل له شيء.';
  end if;
  if f.status = 'closed' then
    raise exception 'flock_closed' using hint = format('فوج «%s» مغلق، فلا يُعدَّل تسكينه.', v_hall);
  end if;
  if f.status <> 'active' then
    raise exception 'flock_not_placed' using hint = format('فوج «%s» لم يُسكَّن بعد، فلا يُعدَّل تسكينه.', v_hall);
  end if;
  if p_expected_version is null or f.version <> p_expected_version then
    raise exception 'stale_flock' using hint = format('تغيّر فوج «%s» من جهاز آخر بعد فتح الشاشة. حدّث الشاشة ثمّ عدّله.', v_hall);
  end if;
  if p_placed_count is null or p_placed_count < 1 or p_placed_count > 10000000 then
    raise exception 'bad_count' using hint = 'اكتب عدد الطيور المسكَّنة: عدد صحيح أكبر من صفر، لا يزيد على 10,000,000.';
  end if;
  if coalesce(p_age_days, 0) not between 0 and 1000 then
    raise exception 'bad_age' using hint = 'عمر الطيور عند التسكين بالأيام، من 0 إلى 1,000.';
  end if;
  if v_breed is not null and length(v_breed) > 80 then
    raise exception 'bad_breed' using hint = 'اسم السلالة لا يزيد على 80 حرفاً.';
  end if;
  if p_placed_on is null then
    raise exception 'date_required' using hint = 'اكتب تاريخ التسكين.';
  end if;
  if p_placed_on > v_today then
    raise exception 'date_in_future' using hint = format('تاريخ التسكين %s بعد تاريخ اليوم %s.', to_char(p_placed_on, 'DD/MM/YYYY'), to_char(v_today, 'DD/MM/YYYY'));
  end if;
  -- 0038: أعداد الأقسام. الوجبة غير المقسومة بلا أعداد؛ والمقسومة: تغيير العدد الداخل يطلب عدد كلّ قسم، والأعداد المرسلة خانة لكلّ قسم ومجموعها
  -- العدد الداخل (وكلّ قسم لا يقلّ عن هلاكاته: يُفحص بعد الكتابة بـflock_parts_check)؛ وبلا أعداد ولا تغيير للعدد تبقى أعداده.
  if f.section_counts is null then
    if p_section_counts is not null then
      raise exception 'bad_value' using hint = format('قاعة فوج «%s» غير مقسومة أقساماً، فيُكتب عدد طيوره عدداً واحداً.', v_hall);
    end if;
  elsif p_section_counts is null then
    if p_placed_count is distinct from f.placed_count then
      raise exception 'section_counts_required' using hint = 'اكتب عدد كلّ قسم بعد تغيير العدد الداخل.';
    end if;
    v_counts := f.section_counts;
  else
    if not private.parts_valid(p_section_counts) or cardinality(p_section_counts) <> cardinality(f.section_counts) then
      raise exception 'bad_value' using hint = format('أعداد أقسام فوج «%s» أعداد صحيحة من صفر فأكثر، خانة لكلّ قسم من أقسامه (%s).', v_hall,
        cardinality(f.section_counts));
    end if;
    if private.parts_sum(p_section_counts) is distinct from p_placed_count::bigint then
      raise exception 'bad_value' using hint = format('مجموع أعداد الأقسام (%s) لا يساوي العدد الداخل (%s).',
        to_char(private.parts_sum(p_section_counts), 'FM999,999,999,990'), to_char(p_placed_count, 'FM999,999,999,990'));
    end if;
    v_counts := p_section_counts;
  end if;
  -- التاريخ والعدد والعمر تغيّر أيّام الفوج ومؤشّراته؛ والسلالة اسم وحدها.
  v_core := p_placed_on is distinct from f.placed_on or p_placed_count is distinct from f.placed_count or coalesce(p_age_days, 0) is distinct from f.age_days_at_placement;
  v_changed := v_core or v_breed is distinct from f.breed or v_counts is distinct from f.section_counts;
  -- 0038 (مراجعة 2026-11-27): وأعداد الأقسام وحدها تُقفل بالفترة كالعدد (كانت تُحفظ داخل الفترة المقفلة).
  if v_core or v_counts is distinct from f.section_counts then
    select l.locked_through into v_lock from public.period_locks l where l.org_id = f.org_id;
    if v_lock is not null and least(p_placed_on, f.placed_on) <= v_lock then
      raise exception 'period_locked' using hint = format('الحسابات مقفلة حتى %s، وتسكين الفوج %s داخلها، فلا يُعدَّل. إن كان التعديل صحيحاً فاطلب من مالك المنشأة فتح الفترة.',
        to_char(v_lock, 'DD/MM/YYYY'), to_char(least(p_placed_on, f.placed_on), 'DD/MM/YYYY'));
    end if;
  end if;
  select max(x.closed_on) into v_closed from public.flocks x
  where x.org_id = f.org_id and x.hall_id = f.hall_id and x.id <> f.id and x.closed_on is not null;
  if v_closed is not null and p_placed_on <= v_closed then
    raise exception 'overlaps_previous' using hint = format('في «%s» دورة سابقة أُغلقت في %s، فالتسكين بعدها.', v_hall, to_char(v_closed, 'DD/MM/YYYY'));
  end if;
  select least(
      (select min(x.on_date) from public.flock_daily x where x.org_id = f.org_id and x.flock_id = f.id),
      (select min(x.on_date) from public.flock_weights x where x.org_id = f.org_id and x.flock_id = f.id),
      -- 0035: الصرف على يومه في القاعة (لا بعد تاريخ خروجه)، والغاز المسجَّل.
      (select min(private.issue_day(x)) from public.flock_issues x where x.org_id = f.org_id and x.flock_id = f.id),
      (select min(x.on_date) from public.flock_day_gas x where x.org_id = f.org_id and x.flock_id = f.id and x.cylinders is not null),
      -- 0037: الكاز المسجَّل.
      (select min(x.on_date) from public.flock_day_kerosene x where x.org_id = f.org_id and x.flock_id = f.id and x.liters is not null),
      -- 0042: التسويق المسجَّل.
      (select min(x.on_date) from public.flock_day_eggs_out x where x.org_id = f.org_id and x.flock_id = f.id and x.eggs is not null),
      (select min(x.on_date) from public.flock_costs x where x.org_id = f.org_id and x.flock_id = f.id),
      (select min(x.on_date) from public.flock_logs x where x.org_id = f.org_id and x.flock_id = f.id),
      (select min(x.done_on) from public.flock_vaccinations x where x.org_id = f.org_id and x.flock_id = f.id and x.status = 'done'),
      -- 0029: صفوف العدد (المباع بيوم تذكرته وفرق العدّ بيومه، وعكوسها بيوم الإلغاء بعدها) وتذاكر الوزن غير الملغاة (ولو مسوّدة).
      (select min(x.on_date) from public.flock_counts x where x.org_id = f.org_id and x.flock_id = f.id),
      (select min(t.on_date) from public.weigh_ticket_stops s join public.weigh_tickets t on t.org_id = s.org_id and t.id = s.ticket_id
        where s.org_id = f.org_id and s.flock_id = f.id and t.status <> 'void'))
    into v_first;
  if v_first is not null and p_placed_on > v_first then
    raise exception 'records_before_placement' using hint = format('للفوج سجلّ يوم %s (جولة أو صرف أو غاز أو كاز أو تسويق أو وزن أو دواء أو لقاح أو تذكرة وزن أو بيع أو فرق عدّ)، فلا يصير التسكين بعده. اختر تاريخاً في %s أو قبله.',
      to_char(v_first, 'DD/MM/YYYY'), to_char(v_first, 'DD/MM/YYYY'));
  end if;
  select coalesce(sum(x.dead + x.culled), 0) into v_losses from public.flock_daily x where x.org_id = f.org_id and x.flock_id = f.id;
  if p_placed_count < v_losses then
    raise exception 'count_below_losses' using hint = format('سُجّل في الفوج %s من النافق والمستبعد، فلا يقلّ عدد الطيور المسكَّنة عنه.',
      to_char(v_losses, 'FM999,999,999,990'));
  end if;
  if v_changed then
    update public.flocks x set placed_on = p_placed_on, opened_on = p_placed_on, placed_count = p_placed_count,
      age_days_at_placement = coalesce(p_age_days, 0), breed = v_breed, version = x.version + 1, section_counts = v_counts
    where x.org_id = f.org_id and x.id = f.id
    returning * into f;
    -- 0029: الحيّ بالمباع وفرق العدّ لا يصير سالباً في أيّ يوم بالعدد والتاريخ الجديدين (والرفض لا يُبقي شيئاً).
    perform private.flock_live_check(f);
    -- 0038: وكلّ قسم لا تزيد هلاكاته على عدده الجديد (live_negative يسمّي القسم).
    perform private.flock_parts_check(f);
  end if;
  v_result := jsonb_build_object('flock_id', f.id, 'version', f.version, 'placed_on', f.placed_on, 'placed_count', f.placed_count,
    'age_days_at_placement', f.age_days_at_placement, 'breed', f.breed, 'changed', v_changed, 'section_counts', f.section_counts);
  return private.ref_store(v_fn, p_client_ref, v_result);
end
$$;

-- flock_activity_after: آخر جسم 0037_kerosene. زاد: أيّام التسويق المسجَّلة (فلا تُغلق الوجبة قبلها ولا يُقلب الإغلاق).
create or replace function private.flock_activity_after(f public.flocks, p_on date, out what text, out on_date date)
language sql stable security definer set search_path = public, pg_temp as $$
  select a.what, a.d from (
    select 'جولة' as what, d.on_date as d, 1 as rank from public.flock_daily d where d.org_id = f.org_id and d.flock_id = f.id
    union all
    select 'وزن عيّنة', w.on_date, 2 from public.flock_weights w where w.org_id = f.org_id and w.flock_id = f.id
    union all
    select format('الصرف %s', x.doc_no), x.issued_on, 3 from public.flock_issues x where x.org_id = f.org_id and x.flock_id = f.id and x.status = 'posted'
    union all
    select 'تسجيل دواء', o.on_date, 4 from public.flock_logs o where o.org_id = f.org_id and o.flock_id = f.id
    union all
    select 'تأشير لقاح', m.done_on, 5 from public.flock_vaccinations m where m.org_id = f.org_id and m.flock_id = f.id and m.status = 'done'
    union all
    select case when c.kind = 'sold' then format('الفاتورة %s', (select b.doc_no from public.bird_sales b where b.org_id = c.org_id and b.id = c.doc_id))
        else 'فرق عدّ' end, c.on_date, 6
    from public.flock_counts c
    where c.org_id = f.org_id and c.flock_id = f.id and c.reverses_id is null
      and not exists (select 1 from public.flock_counts r where r.org_id = c.org_id and r.reverses_id = c.id)
    union all
    -- 0035: الغاز المسجَّل.
    select 'غاز', g.on_date, 7 from public.flock_day_gas g where g.org_id = f.org_id and g.flock_id = f.id and g.cylinders is not null
    union all
    -- 0037: الكاز المسجَّل.
    select 'كاز', k.on_date, 8 from public.flock_day_kerosene k where k.org_id = f.org_id and k.flock_id = f.id and k.liters is not null
    union all
    -- 0042: التسويق المسجَّل.
    select 'تسويق', e.on_date, 9 from public.flock_day_eggs_out e where e.org_id = f.org_id and e.flock_id = f.id and e.eggs is not null
  ) as a
  where p_on is null or a.d > p_on
  order by case when p_on is null then a.d end desc nulls last, case when p_on is not null then a.d end, a.rank
  limit 1
$$;

-- delete_flock: آخر جسم 0039_delete_hall. زاد: «التسويق» و«رصيد البيض السابق» باسميهما حين يُسجَّلان، وصفوف التسويق الممسوحة تُحذف مع الوجبة.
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

-- ─── ز. سجلّ العملاء «لنا | له | ما تبقى» ───────────────────────────────────────────────────────────────────────────────
-- الإذن والنطاق كـdebts_overview (accounts.view وcan_see_accounts، والدفاتر غير المؤرشفة بنطاق القارئ)، والبحث بالاسم (searchable) أو بأرقام الهاتف كذلك.
-- لكلّ جهة لها قيدٌ حتى اليوم (ولو مؤرشفة): «لنا» (debit) مجموع القيود الموجبة و«له» (credit) مجموع السالبة بلا إشارة، بلا القيد المُلغى ولا قيد إلغائه حين
-- يكونان كلاهما حتى اليوم (الإلغاء بيوم كتابته، والأصل قبله)؛ و«ما تبقى» (balance) مجموع القيود كلّها حتى اليوم = لنا − له؛ و«آخر قيد» (last_on) آخر تاريخ
-- قيد حتى اليوم ولو مُلغى أو إلغاءً. المبالغ نصوص بوحدة القيود (الدينار الصحيح) كـdebts_overview، والشاشة تقرؤها بالفلس (filsOf). الترتيب natural_key
-- للاسم ثمّ المعرّف، والصفحة بمؤشّر {key, id} (فارغ في آخرها)، وp_limit من 1
-- إلى 200 (افتراض 100)؛ والمجاميع لكلّ الجهات المطابقة للبحث لا للصفحة وحدها: receivable مجموع الأرصدة الموجبة وpayable مجموع السالبة بلا إشارة.
create or replace function public.parties_register(p_search text, p_after jsonb, p_limit int) returns jsonb
language plpgsql stable security definer set search_path = public, pg_temp as $$
declare
  v_org uuid := public.auth_org();
  v_today date := public.app_today();
  v_limit int := least(greatest(coalesce(p_limit, 100), 1), 200);
  v_text text := nullif(btrim(coalesce(p_search, '')), '');
  v_name text;
  v_digits text;
  v_after_key text;
  v_after_id uuid;
  v_result jsonb;
begin
  if not (public.can('accounts.view') and public.can_see_accounts()) then
    raise exception 'forbidden' using hint = 'لست عضواً فعّالاً في منشأة.';
  end if;
  if p_after is not null then
    if jsonb_typeof(p_after) is distinct from 'object' or jsonb_typeof(p_after -> 'key') is distinct from 'string'
        or coalesce(p_after ->> 'id', '') !~ '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$' then
      raise exception 'cursor_invalid' using hint = 'تعذّر إكمال القائمة. حدّث الشاشة.';
    end if;
    v_after_key := p_after ->> 'key';
    v_after_id := (p_after ->> 'id')::uuid;
  end if;
  if v_text is not null then
    v_name := nullif(private.searchable(v_text), '');
    if v_text ~ '^[0-9 +()-]+$' then
      v_digits := nullif(ltrim(regexp_replace(v_text, '[^0-9]', '', 'g'), '0'), '');
    end if;
  end if;

  with books as (
    select b.id from public.ledger_books b
    where b.org_id = v_org and b.archived_at is null and public.in_scope_book(b.id)
  ), ent as (
    -- القيد المُلغى وقيد إلغائه خارج «لنا» و«له» حين يكونان كلاهما حتى اليوم. الزوج مفتاحه معرّف الأصل (coalesce(reverses_entry_id, id)): القيد العكسيّ
    -- من الجهة والدفتر نفسيهما (المفتاح الأجنبيّ المركّب)، ولكلّ أصل عكسٌ واحد على الأكثر (فريد)، ولا يُعكس العكسيّ (party_entries_check)؛ فبين قيود
    -- اليوم وما قبله في الدفاتر المقروءة الزوج كامل حين يعدّ مفتاحه قيدين. عدٌّ بفرز واحد لا مسبار لكلّ قيد (مراجعة 0042 #2: exists مترابطان، وربطان
    -- يساريّان أيضاً، كانا يمرّان بلا إحصاءات للجدول لكلّ قيد على قيود دفتره كلّها: 5.6 ثانية للصفحة بأربعة آلاف قيد، و25 بـ12,300).
    select e.party_id, e.amount, e.on_date, count(*) over (partition by coalesce(e.reverses_entry_id, e.id)) > 1 as voided
    from public.party_entries e join books k on k.id = e.book_id
    where e.org_id = v_org and e.on_date <= v_today
  ), sums as (
    select x.party_id, coalesce(sum(x.amount) filter (where not x.voided and x.amount > 0), 0) as debit,
      coalesce(sum(-x.amount) filter (where not x.voided and x.amount < 0), 0) as credit, sum(x.amount) as balance, max(x.on_date) as last_on
    from ent x group by x.party_id
  ), listed as (
    select p.id, p.name, p.phone, p.is_customer, p.is_supplier, s.debit, s.credit, s.balance, s.last_on, private.natural_key(p.name) as key
    -- حساب النظام «زبون نقديّ» (system_kind) خارج السجلّ كما هو خارج قوائم الجهات وتقرير الأرصدة (0033؛ الدالّة definer فلا تحجبه parties_not_system،
    -- مراجعة 0042 #1: كان كلّ بيع نقديّ ينفخ «لنا» و«له»، وبحث سند القبض يعرضه ثمّ يرفضه القبض بـwalk_in_party).
    from sums s join public.parties p on p.org_id = v_org and p.id = s.party_id and p.system_kind is null
    where v_text is null or (v_name is not null and position(v_name in p.name_norm) > 0)
      or (v_digits is not null and position(v_digits in coalesce(p.phone_key, '')) > 0)
  ), paged as (
    select l.* from listed l
    where p_after is null or l.key collate "C" > v_after_key collate "C" or (l.key = v_after_key and l.id > v_after_id)
    order by l.key collate "C", l.id
    limit v_limit + 1
  ), numbered as (
    select g.*, row_number() over (order by g.key collate "C", g.id) as rn from paged g
  )
  select jsonb_build_object(
    'today', v_today,
    'rows', coalesce((select jsonb_agg(jsonb_build_object('party_id', g.id, 'name', g.name, 'phone', g.phone, 'is_customer', g.is_customer,
        'is_supplier', g.is_supplier, 'debit', g.debit::text, 'credit', g.credit::text, 'balance', g.balance::text, 'last_on', g.last_on) order by g.rn)
      from numbered g where g.rn <= v_limit), '[]'::jsonb),
    'next', (select jsonb_build_object('key', g.key, 'id', g.id) from numbered g
      where g.rn = v_limit and exists (select 1 from numbered z where z.rn = v_limit + 1)),
    'totals', (select jsonb_build_object('parties', count(*)::int, 'debit', coalesce(sum(l.debit), 0)::text, 'credit', coalesce(sum(l.credit), 0)::text,
        'receivable', coalesce(sum(l.balance) filter (where l.balance > 0), 0)::text, 'payable', coalesce(sum(-l.balance) filter (where l.balance < 0), 0)::text)
      from listed l))
  into v_result;
  return v_result;
end
$$;

-- ─── ح. الثوابت (مفتاح الخادم) ────────────────────────────────────────────────────────────────────────────────────────
-- verify_hall_sheet: آخر جسم 0039_delete_hall. زاد في sheet_totals (أسماء الفحوص كما هي): مفاتيح التسويق والمكسور في المجاميع والخلاصة، وسلسلة الحيّ
-- أوّل اليوم، والأشهر = مجاميع أيّامها بترتيبها؛ من الورقة نفسها المقروءة.
create or replace function public.verify_hall_sheet() returns table (check_name text, violations bigint)
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_claims text := current_setting('request.jwt.claims', true);
  v_sub text := current_setting('request.jwt.claim.sub', true);
  v_totals bigint := 0;
  v_days bigint := 0;
  v_fcr bigint := 0;
  v_org record;
  v_user uuid;
  v_flock record;
  v_s jsonb;
begin
  return query
  select 'for_day_range'::text, count(*) from public.flock_issues x
  join public.flocks f on f.org_id = x.org_id and f.id = x.flock_id
  where x.for_day is not null and (f.placed_on is null or x.for_day < f.placed_on or x.for_day > x.issued_on)
  union all
  select 'gas_days', count(*) from public.flock_day_gas g
  join public.flocks f on f.org_id = g.org_id and f.id = g.flock_id
  where g.cylinders is not null and (f.placed_on is null or g.on_date < f.placed_on or (f.closed_on is not null and g.on_date > f.closed_on))
  union all
  select 'gas_versions', count(*) from public.flock_day_gas g where g.version < 1
  union all
  select 'gas_hall', count(*) from public.flock_day_gas g
  join public.flocks f on f.org_id = g.org_id and f.id = g.flock_id
  where (g.hall_id, g.site_id, g.division_id) is distinct from (f.hall_id, f.site_id, f.division_id);

  for v_org in select distinct x.org_id from public.flocks x where x.placed_on is not null order by 1 loop
    select m.user_id into v_user from public.members m
    where m.org_id = v_org.org_id and m.role = 'owner' and m.archived_at is null and m.accepted_at is not null and private.account_live(m.user_id)
    order by m.created_at, m.id limit 1;
    continue when v_user is null;
    perform set_config('request.jwt.claims', jsonb_build_object('sub', v_user, 'role', 'authenticated')::text, true);
    perform set_config('request.jwt.claim.sub', v_user::text, true);
    -- 0039: الوجبة الملغاة (حُذفت قاعتها) لا ورقة لها (hall_sheet يرفضها flock_void)، فلا تُقارن.
    for v_flock in select x.id, x.kind, x.status from public.flocks x where x.org_id = v_org.org_id and x.placed_on is not null and x.status <> 'void' order by x.id loop
      v_s := null;
      begin
        v_s := public.hall_sheet(v_flock.id);
        v_totals := v_totals + (
          select count(*) from (
            select coalesce(sum((d.j ->> 'dead')::bigint), 0) as dead, coalesce(sum((d.j ->> 'gas')::bigint), 0) as gas,
              coalesce(sum((d.j ->> 'feed_kg')::numeric), 0) as feed_kg, coalesce(sum((d.j ->> 'feed_back_kg')::numeric), 0) as back_kg,
              coalesce(sum((d.j ->> 'sold_birds')::bigint), 0) as sold, coalesce(sum((d.j ->> 'sold_net_kg')::numeric), 0) as sold_kg,
              coalesce(sum((d.j ->> 'eggs_total')::bigint), 0) as eggs,
              -- 0038: مفاتيح الكاز في الورقة نفسها المقروءة هنا (لا قراءة ثانية لها في verify_kerosene إلّا لوجبة بكازها).
              coalesce(sum((d.j ->> 'kerosene')::bigint), 0) as kerosene
            from jsonb_array_elements(v_s -> 'days') as d(j)
          ) as s
          where (v_s -> 'totals' ->> 'dead')::bigint <> s.dead or (v_s -> 'totals' ->> 'gas')::bigint <> s.gas
            or (v_s -> 'totals' ->> 'feed_kg')::numeric <> s.feed_kg or (v_s -> 'totals' ->> 'feed_back_kg')::numeric <> s.back_kg
            or (v_s -> 'summary' ->> 'feed_net_kg')::numeric <> s.feed_kg - s.back_kg
            or (v_s -> 'totals' ->> 'sold_birds')::bigint <> s.sold
            or (v_s -> 'totals' ->> 'sold_net_kg')::numeric <> s.sold_kg
            or (v_s -> 'totals' ->> 'eggs_total')::bigint is distinct from (case when v_flock.kind = 'layer' then s.eggs end)
            or (v_s -> 'totals' ->> 'kerosene')::bigint is distinct from s.kerosene
            or (v_s -> 'summary' ->> 'kerosene')::bigint is distinct from (v_s -> 'totals' ->> 'kerosene')::bigint);
        -- 0042: مفاتيح التسويق والمكسور في المجاميع والخلاصة (والإنتاج في الخلاصة)، والحيّ أوّل كلّ يوم = حيّ آخر اليوم الذي قبله (والأوّل المسكَّن)، وكلّ
        -- شهر في months = مجاميع أيّامه بترتيبه (الورقة نفسها المقروءة هنا؛ وأرصدة البيض في verify_flock_eggs لوجبة لها بيض).
        v_totals := v_totals + (
          select count(*) from (
            select coalesce(sum((d.j ->> 'eggs_out')::bigint), 0) as eggs_out, coalesce(sum((d.j ->> 'eggs_broken')::bigint), 0) as broken
            from jsonb_array_elements(v_s -> 'days') as d(j)
          ) as s
          where (v_s -> 'totals' ->> 'eggs_out')::bigint is distinct from (case when v_flock.kind = 'layer' then s.eggs_out end)
            or (v_s -> 'totals' ->> 'eggs_broken')::bigint is distinct from (case when v_flock.kind = 'layer' then s.broken end)
            or (v_s -> 'summary' ->> 'eggs_total')::bigint is distinct from (v_s -> 'totals' ->> 'eggs_total')::bigint
            or (v_s -> 'summary' ->> 'eggs_broken')::bigint is distinct from (v_s -> 'totals' ->> 'eggs_broken')::bigint
            or (v_s -> 'summary' ->> 'eggs_out')::bigint is distinct from (v_s -> 'totals' ->> 'eggs_out')::bigint)
          + (select count(*) from (
              select d.n, (d.j ->> 'live_start')::bigint as live_start, lag((d.j ->> 'live_end')::bigint) over (order by d.n) as prev_end
              from jsonb_array_elements(v_s -> 'days') with ordinality as d(j, n)
            ) as s
            where s.live_start is distinct from (case when s.n = 1 then (v_s -> 'summary' ->> 'placed')::bigint else s.prev_end end))
          + (select count(*) from (
              select m.n, m.j, m.j ->> 'month' as month, lag(m.j ->> 'month') over (order by m.n) as prev
              from jsonb_array_elements(v_s -> 'months') with ordinality as m(j, n)
            ) as m
            full join (
              select to_char((d.j ->> 'on')::date, 'YYYY-MM') as month, min((d.j ->> 'on')::date) as first_d, max((d.j ->> 'on')::date) as last_d,
                count(*) as days, coalesce(sum((d.j ->> 'dead')::bigint), 0) as dead, coalesce(sum((d.j ->> 'gas')::bigint), 0) as gas,
                coalesce(sum((d.j ->> 'kerosene')::bigint), 0) as kerosene, coalesce(sum((d.j ->> 'feed_kg')::numeric), 0) as feed_kg,
                (array_agg((d.j ->> 'live_start')::bigint order by (d.j ->> 'on')::date))[1] as live_start,
                (array_agg((d.j ->> 'live_end')::bigint order by (d.j ->> 'on')::date desc))[1] as live_end,
                coalesce(sum((d.j ->> 'eggs_total')::bigint), 0) as eggs_total, coalesce(sum((d.j ->> 'eggs_broken')::bigint), 0) as eggs_broken,
                coalesce(sum((d.j ->> 'eggs_out')::bigint), 0) as eggs_out
              from jsonb_array_elements(v_s -> 'days') as d(j)
              group by 1
            ) as a on a.month = m.month
            where m.month is null or a.month is null or (m.prev is not null and m.prev collate "C" >= m.month collate "C")
              or (m.j ->> 'from')::date is distinct from a.first_d or (m.j ->> 'to')::date is distinct from a.last_d
              or (m.j ->> 'days')::bigint is distinct from a.days or (m.j ->> 'dead')::bigint is distinct from a.dead
              or (m.j ->> 'gas')::bigint is distinct from a.gas or (m.j ->> 'kerosene')::bigint is distinct from a.kerosene
              or (m.j ->> 'feed_kg')::numeric is distinct from a.feed_kg
              or (m.j ->> 'live_start')::bigint is distinct from a.live_start or (m.j ->> 'live_end')::bigint is distinct from a.live_end
              or (m.j ->> 'eggs_total')::bigint is distinct from (case when v_flock.kind = 'layer' then a.eggs_total end)
              or (m.j ->> 'eggs_broken')::bigint is distinct from (case when v_flock.kind = 'layer' then a.eggs_broken end)
              or (m.j ->> 'eggs_out')::bigint is distinct from (case when v_flock.kind = 'layer' then a.eggs_out end)
              or (v_flock.kind <> 'layer' and ((m.j ->> 'eggs_balance_start') is not null or (m.j ->> 'eggs_balance_end') is not null)));
        v_days := v_days + (
          select count(*) from (
            select (d.j ->> 'on')::date as on_date, (d.j ->> 'feed_kg')::numeric as kg, (d.j ->> 'feed_back_kg')::numeric as back
            from jsonb_array_elements(v_s -> 'days') as d(j)
          ) as s
          full join (
            select u.on_date, sum(u.kg) filter (where u.side = 'in') as kg, sum(u.kg) filter (where u.side = 'back') as back
            from (
              select o.side, o.on_date, case
                  when o.base_unit = 'kg' then round(o.qty_base, 3)
                  when o.base_unit = 'L' and o.density_kg_per_l > 0 then round(o.qty_base * o.density_kg_per_l, 3)
                  when o.base_unit = 'pc' and o.piece_mass_kg > 0 then round(o.qty_base * o.piece_mass_kg, 3) end as kg
              from (
                select 'in' as side, coalesce(x.for_day, x.issued_on) as on_date, l.qty_base, l.base_unit, l.density_kg_per_l, l.piece_mass_kg
                from public.flock_issues x join public.flock_issue_lines l on l.org_id = x.org_id and l.issue_id = x.id
                where x.org_id = v_org.org_id and x.flock_id = v_flock.id and x.status = 'posted' and l.cost_kind = 'feed'
                union all
                select 'in', l.applied_on, l.qty_base, l.base_unit, l.density_kg_per_l, l.piece_mass_kg
                from public.flock_close_lines l
                where l.org_id = v_org.org_id and l.to_flock_id = v_flock.id and l.carry_status = 'applied' and l.cost_kind = 'feed'
                union all
                select 'back', c.closed_on, l.qty_base, l.base_unit, l.density_kg_per_l, l.piece_mass_kg
                from public.flock_closes c join public.flock_close_lines l on l.org_id = c.org_id and l.close_id = c.id
                where c.org_id = v_org.org_id and c.flock_id = v_flock.id and c.status = 'closed' and l.cost_kind = 'feed' and l.action in ('return', 'carry')
              ) as o
            ) as u
            group by u.on_date
          ) as t on t.on_date = s.on_date
          where s.on_date is null or (t.on_date is null and (s.kg is not null or s.back is not null))
            or (t.on_date is not null and (s.kg is distinct from t.kg or s.back is distinct from t.back)));
      exception when others then
        v_totals := v_totals + 1;
      end;
      -- الوجبة المغلقة: معامل التحويل في الورقة = fcr_final في تقرير الدورة (الصافي نفسه وصافي المباع نفسه). الورقة نفسها المقروءة أعلاه (v_s)
      -- لا قراءة ثانية لها، وورقة رمت = خرق كما كانت. ووجبة مغلقة بلا مبيع (لا يوم في flock_count_days بصافٍ موجب، وهو مصدر v_sold_kg في
      -- التقرير وشرط fcr_final فيه) معاملها في التقرير null بتعريفه، فتُقارن الورقة بـnull بلا قراءة التقرير: مئات الدورات المغلقة بلا بيع
      -- كانت تتجاوز مهلة الطلب (8 ثوانٍ).
      if v_flock.status = 'closed' then
        begin
          if v_s is null then
            v_fcr := v_fcr + 1;
          elsif not exists (select 1 from private.flock_count_days(v_flock.id) as k where k.sold_kg > 0) then
            v_fcr := v_fcr + (case when (v_s -> 'summary' ->> 'fcr') is not null then 1 else 0 end);
          else
            v_fcr := v_fcr + (case when (v_s -> 'summary' ->> 'fcr')::numeric
              is distinct from (public.flock_cycle_report(v_flock.id) -> 'kpis' ->> 'fcr_final')::numeric then 1 else 0 end);
          end if;
        exception when others then
          v_fcr := v_fcr + 1;
        end;
      end if;
    end loop;
  end loop;
  perform set_config('request.jwt.claims', coalesce(v_claims, ''), true);
  perform set_config('request.jwt.claim.sub', coalesce(v_sub, ''), true);
  return query select 'sheet_totals'::text, v_totals
    union all select 'sheet_feed_by_day'::text, v_days
    union all select 'sheet_fcr_final'::text, v_fcr;
end
$$;

-- التسويق ورصيد البيض (مفتاح الخادم): صفوف التسويق في أيّام وجبتها (للقائمة الحدّ الأعلى اليوم ولا يقلّ عن يوم كتابة الصفّ بتوقيت بغداد، كـverify_kerosene)
-- وبقاعتها ولوجبات البيّاض وحدها، والنسخ موجبة، والرصيد السابق للبيّاض المسكَّن وحده. ثمّ بهويّة مالك كلّ منشأة، لكلّ وجبة بيّاض مسكَّنة غير ملغاة لها
-- بيض (إنتاج أو تسويق أو رصيد سابق كُتب): أيّام الورقة = حساب مستقلّ من الجداول (التسويق ونسخته، والرصيد = رصيد سابق + الإنتاج − المكسور − التسويق
-- حتى اليوم)؛ والمجاميع والخلاصة = مجموع الأيّام، ورصيد الخلاصة = رصيد آخر يوم؛ وكلّ شهر = مجموع أيّامه، ورصيد أوّله = آخر الذي قبله (والأوّل =
-- الرصيد السابق)، وآخره = أوّله + إنتاجه − مكسوره − تسويقه = رصيد آخر يوم فيه، وآخر شهر = الخلاصة؛ ورصيد flock_summary = رصيد يوم الملخّص في الورقة.
create or replace function public.verify_flock_eggs() returns table (check_name text, violations bigint)
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_claims text := current_setting('request.jwt.claims', true);
  v_sub text := current_setting('request.jwt.claim.sub', true);
  v_days bigint := 0;
  v_totals bigint := 0;
  v_months bigint := 0;
  v_summary bigint := 0;
  v_org record;
  v_user uuid;
  v_flock record;
  v_s jsonb;
  v_on date;
begin
  return query
  select 'eggs_out_days'::text, count(*) from public.flock_day_eggs_out e
  join public.flocks f on f.org_id = e.org_id and f.id = e.flock_id
  where e.eggs is not null and (f.placed_on is null or e.on_date < f.placed_on
    or e.on_date > coalesce(f.closed_on, greatest(public.app_today(), (e.created_at at time zone 'Asia/Baghdad')::date)))
  union all
  select 'eggs_out_versions', count(*) from public.flock_day_eggs_out e where e.version < 1
  union all
  select 'eggs_out_hall', count(*) from public.flock_day_eggs_out e
  join public.flocks f on f.org_id = e.org_id and f.id = e.flock_id
  where (e.hall_id, e.site_id, e.division_id) is distinct from (f.hall_id, f.site_id, f.division_id)
  union all
  select 'eggs_out_layer', count(*) from public.flock_day_eggs_out e
  join public.flocks f on f.org_id = e.org_id and f.id = e.flock_id
  where f.kind <> 'layer'
  union all
  select 'eggs_opening_layer', count(*) from public.flocks f
  where (f.kind <> 'layer' or f.placed_on is null) and (f.eggs_opening is not null or f.eggs_opening_version <> 0);

  for v_org in select distinct x.org_id from public.flocks x where x.kind = 'layer' and x.placed_on is not null order by 1 loop
    select m.user_id into v_user from public.members m
    where m.org_id = v_org.org_id and m.role = 'owner' and m.archived_at is null and m.accepted_at is not null and private.account_live(m.user_id)
    order by m.created_at, m.id limit 1;
    continue when v_user is null;
    perform set_config('request.jwt.claims', jsonb_build_object('sub', v_user, 'role', 'authenticated')::text, true);
    perform set_config('request.jwt.claim.sub', v_user::text, true);
    -- الوجبة الملغاة (حُذفت قاعتها) لا ورقة لها؛ ووجبة بلا بيض أرصدتها أصفار (ومجاميع أشهرها في verify_hall_sheet).
    for v_flock in select x.id, x.placed_on, x.closed_on, x.eggs_opening, x.eggs_opening_version from public.flocks x
        where x.org_id = v_org.org_id and x.kind = 'layer' and x.placed_on is not null and x.status <> 'void'
          and (x.eggs_opening_version > 0
            or exists (select 1 from public.flock_day_eggs_out e where e.org_id = x.org_id and e.flock_id = x.id)
            or exists (select 1 from public.flock_daily d where d.org_id = x.org_id and d.flock_id = x.id and d.eggs_total is not null))
        order by x.id loop
      begin
        v_s := public.hall_sheet(v_flock.id);
        v_days := v_days + (
          select count(*) from (
            select (d.j ->> 'on')::date as on_date, (d.j ->> 'eggs_out')::bigint as eggs_out, (d.j ->> 'eggs_out_version')::bigint as version,
              (d.j ->> 'eggs_balance')::bigint as balance
            from jsonb_array_elements(v_s -> 'days') as d(j)
          ) as s
          full join (
            select v_flock.placed_on + n.i as on_date, e.eggs::bigint as eggs_out, e.version,
              coalesce(v_flock.eggs_opening, 0) + sum(coalesce(r.eggs_total, 0) - coalesce(r.eggs_broken, 0) - coalesce(e.eggs, 0)) over (order by n.i) as balance
            from generate_series(0, (v_s ->> 'through')::date - v_flock.placed_on) as n(i)
            left join public.flock_daily r on r.org_id = v_org.org_id and r.flock_id = v_flock.id and r.on_date = v_flock.placed_on + n.i
            left join public.flock_day_eggs_out e on e.org_id = v_org.org_id and e.flock_id = v_flock.id and e.on_date = v_flock.placed_on + n.i
          ) as t on t.on_date = s.on_date
          where s.on_date is null or t.on_date is null or s.eggs_out is distinct from t.eggs_out or s.version is distinct from t.version
            or s.balance is distinct from t.balance);
        v_totals := v_totals + (
          select count(*) from (
            select coalesce(sum((d.j ->> 'eggs_total')::bigint), 0) as eggs_total, coalesce(sum((d.j ->> 'eggs_broken')::bigint), 0) as broken,
              coalesce(sum((d.j ->> 'eggs_out')::bigint), 0) as eggs_out,
              (array_agg((d.j ->> 'eggs_balance')::bigint order by (d.j ->> 'on')::date desc))[1] as last_balance
            from jsonb_array_elements(v_s -> 'days') as d(j)
          ) as s
          where (v_s -> 'totals' ->> 'eggs_out')::bigint is distinct from s.eggs_out
            or (v_s -> 'totals' ->> 'eggs_broken')::bigint is distinct from s.broken
            or (v_s -> 'summary' ->> 'eggs_total')::bigint is distinct from s.eggs_total
            or (v_s -> 'summary' ->> 'eggs_broken')::bigint is distinct from s.broken
            or (v_s -> 'summary' ->> 'eggs_out')::bigint is distinct from s.eggs_out
            or (v_s -> 'summary' ->> 'eggs_balance')::bigint is distinct from coalesce(v_flock.eggs_opening, 0) + s.eggs_total - s.broken - s.eggs_out
            or (v_s -> 'summary' ->> 'eggs_balance')::bigint is distinct from s.last_balance
            or (v_s -> 'summary' ->> 'eggs_opening')::bigint is distinct from v_flock.eggs_opening
            or (v_s -> 'summary' ->> 'eggs_opening_version')::bigint is distinct from v_flock.eggs_opening_version);
        v_months := v_months + (
          select count(*) from (
            select m.n, m.j ->> 'month' as month, (m.j ->> 'eggs_total')::bigint as eggs_total, (m.j ->> 'eggs_broken')::bigint as broken,
              (m.j ->> 'eggs_out')::bigint as eggs_out, (m.j ->> 'eggs_balance_start')::bigint as bal_start, (m.j ->> 'eggs_balance_end')::bigint as bal_end,
              lag((m.j ->> 'eggs_balance_end')::bigint) over (order by m.n) as prev_end, count(*) over () as months_n
            from jsonb_array_elements(v_s -> 'months') with ordinality as m(j, n)
          ) as m
          full join (
            select to_char((d.j ->> 'on')::date, 'YYYY-MM') as month, coalesce(sum((d.j ->> 'eggs_total')::bigint), 0) as eggs_total,
              coalesce(sum((d.j ->> 'eggs_broken')::bigint), 0) as broken, coalesce(sum((d.j ->> 'eggs_out')::bigint), 0) as eggs_out,
              (array_agg((d.j ->> 'eggs_balance')::bigint order by (d.j ->> 'on')::date desc))[1] as last_balance
            from jsonb_array_elements(v_s -> 'days') as d(j)
            group by 1
          ) as a on a.month = m.month
          where m.month is null or a.month is null
            or m.eggs_total is distinct from a.eggs_total or m.broken is distinct from a.broken or m.eggs_out is distinct from a.eggs_out
            or m.bal_start is distinct from (case when m.n = 1 then coalesce(v_flock.eggs_opening, 0) else m.prev_end end)
            or m.bal_end is distinct from m.bal_start + m.eggs_total - m.broken - m.eggs_out
            or m.bal_end is distinct from a.last_balance
            or (m.n = m.months_n and m.bal_end is distinct from (v_s -> 'summary' ->> 'eggs_balance')::bigint));
        -- يوم الملخّص كـflock_summary (اليوم، أو يوم الإغلاق قبله)؛ وقبل التسكين (الحزمة تثبّت أيّاماً أقدم) الرصيد السابق وحده بلا تسويق.
        v_on := least(public.app_today(), coalesce(v_flock.closed_on, public.app_today()));
        v_summary := v_summary + (
          select count(*) from (
            select private.flock_summary(f) as j from public.flocks f where f.org_id = v_org.org_id and f.id = v_flock.id
          ) as q
          left join lateral (
            select (d.j ->> 'eggs_balance')::bigint as balance, (d.j ->> 'eggs_out')::bigint as eggs_out, (d.j ->> 'eggs_out_version')::bigint as version,
              (d.j ->> 'eggs_broken')::bigint as broken
            from jsonb_array_elements(v_s -> 'days') as d(j) where (d.j ->> 'on')::date = v_on
          ) as d on true
          where (q.j ->> 'eggs_balance')::bigint is distinct from (case when v_on < v_flock.placed_on then coalesce(v_flock.eggs_opening, 0) else d.balance end)
            or (q.j ->> 'eggs_out_today')::bigint is distinct from d.eggs_out
            or (q.j ->> 'eggs_out_today_version')::bigint is distinct from d.version
            or (q.j ->> 'eggs_broken_today')::bigint is distinct from d.broken);
      exception when others then
        v_totals := v_totals + 1;
      end;
    end loop;
  end loop;
  perform set_config('request.jwt.claims', coalesce(v_claims, ''), true);
  perform set_config('request.jwt.claim.sub', coalesce(v_sub, ''), true);
  return query select 'sheet_eggs_days'::text, v_days
    union all select 'sheet_eggs_totals'::text, v_totals
    union all select 'sheet_eggs_months'::text, v_months
    union all select 'summary_eggs_balance'::text, v_summary;
end
$$;

-- سجلّ العملاء (مفتاح الخادم): بهويّة مالك كلّ منشأة لها قيد، صفحات السجلّ كلّها بلا بحث: لكلّ جهة ما تبقى = لنا − له ولا سالب فيهما (register_balance)؛
-- والجهات وأرصدتها وآخر قيد = القيود حتى اليوم في الدفاتر غير المؤرشفة، كلّ جهة مرّة (register_entries)؛ و«لنا» و«له» = مجموع الموجب والسالب حتى اليوم
-- منقوصاً منهما كلّ قيد أُلغي بإلغاء حتى اليوم (register_voided)؛ والمجاميع = مجموع الصفوف، والترتيب بمفتاح الاسم ثمّ المعرّف (register_totals؛ وجوابٌ رمى
-- خرقٌ فيه).
create or replace function public.verify_parties_register() returns table (check_name text, violations bigint)
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_claims text := current_setting('request.jwt.claims', true);
  v_sub text := current_setting('request.jwt.claim.sub', true);
  v_balance bigint := 0;
  v_entries bigint := 0;
  v_voided bigint := 0;
  v_totals bigint := 0;
  v_org record;
  v_user uuid;
  v_page jsonb;
  v_after jsonb;
  v_rows jsonb;
  v_pages int;
  v_today date;
begin
  for v_org in select distinct e.org_id from public.party_entries e order by 1 loop
    select m.user_id into v_user from public.members m
    where m.org_id = v_org.org_id and m.role = 'owner' and m.archived_at is null and m.accepted_at is not null and private.account_live(m.user_id)
    order by m.created_at, m.id limit 1;
    continue when v_user is null;
    perform set_config('request.jwt.claims', jsonb_build_object('sub', v_user, 'role', 'authenticated')::text, true);
    perform set_config('request.jwt.claim.sub', v_user::text, true);
    begin
      v_today := public.app_today();
      v_rows := '[]'::jsonb;
      v_after := null;
      v_pages := 0;
      loop
        v_page := public.parties_register(null, v_after, 200);
        v_rows := v_rows || (v_page -> 'rows');
        v_after := nullif(v_page -> 'next', 'null'::jsonb);
        v_pages := v_pages + 1;
        exit when v_after is null or v_pages >= 1000;
      end loop;
      v_balance := v_balance + (
        select count(*) from jsonb_array_elements(v_rows) as r(j)
        where (r.j ->> 'balance')::numeric is distinct from (r.j ->> 'debit')::numeric - (r.j ->> 'credit')::numeric
          or (r.j ->> 'debit')::numeric < 0 or (r.j ->> 'credit')::numeric < 0);
      v_entries := v_entries + (
        select count(*) from (
          select (r.j ->> 'party_id')::uuid as party_id, (r.j ->> 'balance')::numeric as balance, (r.j ->> 'last_on')::date as last_on, count(*) over (partition by r.j ->> 'party_id') as times
          from jsonb_array_elements(v_rows) as r(j)
        ) as s
        full join (
          select e.party_id, sum(e.amount) as balance, max(e.on_date) as last_on
          from public.party_entries e join public.ledger_books b on b.org_id = e.org_id and b.id = e.book_id and b.archived_at is null
          join public.parties p on p.org_id = e.org_id and p.id = e.party_id and p.system_kind is null
          where e.org_id = v_org.org_id and e.on_date <= v_today
          group by e.party_id
        ) as t on t.party_id = s.party_id
        where s.party_id is null or t.party_id is null or s.times > 1 or s.balance is distinct from t.balance or s.last_on is distinct from t.last_on);
      v_voided := v_voided + (
        select count(*) from jsonb_array_elements(v_rows) as r(j)
        left join lateral (
          select coalesce(sum(e.amount) filter (where e.amount > 0), 0) as pos, coalesce(sum(-e.amount) filter (where e.amount < 0), 0) as neg
          from public.party_entries e join public.ledger_books b on b.org_id = e.org_id and b.id = e.book_id and b.archived_at is null
          where e.org_id = v_org.org_id and e.party_id = (r.j ->> 'party_id')::uuid and e.on_date <= v_today
        ) as a on true
        left join lateral (
          select coalesce(sum(abs(o.amount)), 0) as pairs
          from public.party_entries x
          join public.party_entries o on o.org_id = x.org_id and o.party_id = x.party_id and o.book_id = x.book_id and o.id = x.reverses_entry_id
          join public.ledger_books b on b.org_id = x.org_id and b.id = x.book_id and b.archived_at is null
          where x.org_id = v_org.org_id and x.party_id = (r.j ->> 'party_id')::uuid and x.on_date <= v_today and o.on_date <= v_today
        ) as p on true
        where (r.j ->> 'debit')::numeric is distinct from a.pos - p.pairs or (r.j ->> 'credit')::numeric is distinct from a.neg - p.pairs);
      v_totals := v_totals + (
        select count(*) from (
          select count(*) as parties, coalesce(sum((r.j ->> 'debit')::numeric), 0) as debit, coalesce(sum((r.j ->> 'credit')::numeric), 0) as credit,
            coalesce(sum((r.j ->> 'balance')::numeric) filter (where (r.j ->> 'balance')::numeric > 0), 0) as receivable,
            coalesce(sum(-(r.j ->> 'balance')::numeric) filter (where (r.j ->> 'balance')::numeric < 0), 0) as payable
          from jsonb_array_elements(v_rows) as r(j)
        ) as s
        where (v_page -> 'totals' ->> 'parties')::bigint is distinct from s.parties
          or (v_page -> 'totals' ->> 'debit')::numeric is distinct from s.debit or (v_page -> 'totals' ->> 'credit')::numeric is distinct from s.credit
          or (v_page -> 'totals' ->> 'receivable')::numeric is distinct from s.receivable
          or (v_page -> 'totals' ->> 'payable')::numeric is distinct from s.payable)
        + (select count(*) from (
            select r.n, private.natural_key(r.j ->> 'name') as key, (r.j ->> 'party_id')::uuid as id,
              lag(private.natural_key(r.j ->> 'name')) over (order by r.n) as prev_key, lag((r.j ->> 'party_id')::uuid) over (order by r.n) as prev_id
            from jsonb_array_elements(v_rows) with ordinality as r(j, n)
          ) as o
          where o.n > 1 and (o.prev_key collate "C" > o.key collate "C" or (o.prev_key = o.key and o.prev_id >= o.id)));
    exception when others then
      v_totals := v_totals + 1;
    end;
  end loop;
  perform set_config('request.jwt.claims', coalesce(v_claims, ''), true);
  perform set_config('request.jwt.claim.sub', coalesce(v_sub, ''), true);
  return query select 'register_balance'::text, v_balance
    union all select 'register_entries'::text, v_entries
    union all select 'register_voided'::text, v_voided
    union all select 'register_totals'::text, v_totals;
end
$$;

-- ─── ط. الصلاحيات ──────────────────────────────────────────────────────────────────────────────────────────────────
revoke all on function public.set_flock_eggs_out(uuid, date, integer, bigint, uuid, boolean), public.add_flock_eggs_out(uuid, date, integer, uuid, boolean),
  public.set_flock_eggs_opening(uuid, integer, bigint, uuid, boolean), public.parties_register(text, jsonb, integer) from public, anon;
grant execute on function public.set_flock_eggs_out(uuid, date, integer, bigint, uuid, boolean), public.add_flock_eggs_out(uuid, date, integer, uuid, boolean),
  public.set_flock_eggs_opening(uuid, integer, bigint, uuid, boolean), public.parties_register(text, jsonb, integer) to authenticated;
revoke all on function public.verify_flock_eggs(), public.verify_parties_register() from public, anon, authenticated;
grant execute on function public.verify_flock_eggs(), public.verify_parties_register() to service_role;
