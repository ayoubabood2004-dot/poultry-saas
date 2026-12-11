-- 0045_evening_push — «إشعار المساء»: خلاصة يوم القاعات ولقاحات الغد على هاتف كلّ من يفعّله (التسليم ٣ من docs/HALLS_REPORTS_PLAN.md؛ أجوبة
--   المالك 2026-11-12: الثامنة مساءً ببغداد، وكلّ من يعمل في القاعات ويفعّله من هاتفه بنطاقه، وبلا مال، والضغط يفتح التقرير اليوميّ؛ وكلمته
--   2026-12-10 «ارفع وكمل لو ماعندك شيء»؛ العقد docs/plans/0045/contract-0045.md؛ DECISIONS 2026-12-11).
-- المشكلة: التقرير اليوميّ (0027) يُقرأ حين يُفتح، فلا شيء يقول للمالك في المساء ما جرى اليوم وما ينتظره غداً، ولا ما نُسي تسجيله.
-- هنا (القاعدة تقرّر ما يُرسل وتبني نصّه، ووظيفة الحافّة evening-push أنبوب تشفير وإرسال لا تعرف المنشآت):
--   • public.push_subscriptions: اشتراك هاتف لعضو (مفتاح أجنبيّ (المنشأة، المستخدم) ← members)، وصفّ واحد لكلّ (منشأة، مستخدم، نقطة) يُحيا بعد
--     الإيقاف ولا يُحذف، وهاتف واحد حيّ لمستخدم واحد (فهرس جزئيّ على بصمة النقطة). والنقطة ومفتاحا التشفير في private.push_endpoints وحدها:
--     سجلّ التدقيق يحفظ الصفّ كلّه ويقرؤه كلّ عضو، فلا تدخله نقطة أحد ولا مفاتيحه (العقد: «لا يكشف نقطة أحد آخر ولا مفاتيحه»).
--   • public.push_sends: صفّ لكلّ إشعار (المساء أو التجربة) بحاله (due ← claimed ← sent | failed | gone | skipped) ونصّه، ومساء واحد لكلّ اشتراك.
--   • private.push_config: المفتاح العامّ لـVAPID (الخاصّ سرّ الوظيفة وحده، لا يدخل المستودع ولا القاعدة)، تكتبه private.set_push_key عند التشغيل.
--   • دوالّ الهاتف (read): push_status وpush_subscribe وpush_unsubscribe وpush_test؛ ودوالّ الخادم (service_role): push_claim (يبني صفوف المساء
--     في نافذته [20:00، 23:00) ببغداد، ويبني نصّ كلّ مستلم بهويّته من halls_day وvaccine_reminders، ويحجز بـskip locked) وpush_done؛ وverify_push.
--   • كلّ وقت من private.push_clock() (now() في الإنتاج، وتُستبدل في الفحص كما يُستبدل app_today()).
-- قرارات بلا سؤال (داخل الخطوط الحمر، والعقد):
--   • من فعّله بعد الثامنة يبدأ من الغد (enabled_at قبل 20:00 من يومه)، فتجربةٌ بعد الثامنة لا تجلب معها خلاصة المساء.
--   • 403 من خدمة الإشعارات لا يطوي الاشتراك (خلل في توقيعنا لا يمحو الاشتراكات)، و404/410 يطويه.
--   • العضو الذي خرج يُطوى اشتراكه عند أوّل حجز (member_gone، أو org_changed إن صار عضواً فعّالاً في منشأة أخرى)، والنصّ يُبنى بهويّته فلا يحمل
--     إلّا نطاقه؛ والهويّة تُعاد قبل أيّ كتابة فلا يُنسب سطر تدقيق إليه.
--   • تغيير المفتاح يطوي في الحال كلّ اشتراك حيّ بغيره (key_changed)، والحجز يعيد الطيّ احتياطاً.
--   • الاشتراك مربوط بجلسة الدخول التي فعّلته أو جرّبته آخر مرّة (session_id من رمز Supabase، وصفّه في auth.sessions)، والحجز يطوي ما انتهت
--     جلسته (session_ended): الخروج من الحساب على الهاتف أو من مكان آخر يُسقط صفّ الجلسة، فلا يصل الهاتفَ إشعارٌ بعده (هدف العقد ٤).
--   • الحمولة ≤ 2,800 بايت (Firefox على أندرويد يرفض فوق 2,912): النصّ يُقصّ بالبايت لأسوأ الحالين (عنوان التجربة ووسم المساء) لا بالحرف وحده.
--   • القاعة باسمها، وباسم حقلها حين يتكرّر اسمها في اليوم، وبرقمها بين أخواتها حين يتكرّر الاسمان معاً؛ والفوج المغلق لا ينتظر جولة.
--   • التجربة المحجوزة تُنهى بعد عشر دقائق من حجزها لا من إنشائها؛ والخلاصة التي تتجاوز حدّ الطلب تُنهي صفّها digest_timeout ولا تُسقط الحجز.
-- تراجع: rollback_0045.sql — يُسقط الدوالّ والجداول الأربعة (public.push_sends وpublic.push_subscriptions وprivate.push_endpoints وprivate.push_config).
--   لا طريق رفض: الجداول لا تمسّ مالاً ولا مخزوناً ولا يقرؤها شيء قبل 0045؛ والتشغيل يلغي جدولتي pg_cron قبله (العقد، «التراجع»).
-- تنعاد بأمان: create table/index if not exists، وكتلة do تفحص الكتالوج قبل السياسة، وcreate or replace، وrevoke وgrant، وإدراج صفّ الإعداد بلا تكرار.

set lock_timeout = '5s';

-- ─── أ. الساعة والمساعدات الصافية ─────────────────────────────────────────────────────────────────────────────────────
-- ساعة الإشعارات: كلّ وقت في الجدولين ونافذة المساء منها، فيُضبط الفحص على الثامنة ببغداد كما يُضبط app_today().
create or replace function private.push_clock() returns timestamptz
language sql stable set search_path = pg_catalog, pg_temp as $$
  select now()
$$;

-- نقطة الاشتراك: https من خدمات الإشعارات المعروفة وحدها وطولها ≤ 1024 (فلا تصير الوظيفة أداة طلب لأيّ عنوان)، ونمطها هو نمط الوظيفة حرفاً
-- (ENDPOINT_PATTERN في supabase/functions/evening-push/webpush.ts، وفحص evening-push-flow يقارنهما). FCM ونقاط Chrome القديمة (jmt17.google.com)،
-- وMozilla، ونطاقات Apple كلّها (*.push.apple.com كما توصي Apple)، وWNS.
create or replace function private.push_endpoint_ok(p_endpoint text) returns boolean
language sql immutable set search_path = pg_catalog, pg_temp as $$
  select coalesce(length(p_endpoint) <= 1024
    and p_endpoint ~ '^https://(fcm\.googleapis\.com|jmt17\.google\.com|updates\.push\.services\.mozilla\.com|[a-z0-9-]+\.push\.apple\.com|[a-z0-9-]+\.notify\.windows\.com)/[!-~]*$', false)
$$;

-- بصمة النقطة: المفتاح الفريد للهاتف في الجدول العامّ بدل النقطة نفسها.
create or replace function private.push_hash(p_endpoint text) returns text
language sql immutable set search_path = pg_catalog, pg_temp as $$
  select encode(sha256(convert_to(p_endpoint, 'UTF8')), 'hex')
$$;

-- الأرقام غربية بفواصل الآلاف (الفاصلة حرفيّة في to_char لا تتبع اللغة، كـprivate.batch_text في 0041)، والكيلو حتى ثلاث مراتب بلا أصفار زائدة.
create or replace function private.push_int(p bigint) returns text
language sql immutable set search_path = pg_catalog, pg_temp as $$
  select to_char(p, 'FM999,999,999,999,990')
$$;

create or replace function private.push_kg(p numeric) returns text
language sql immutable set search_path = pg_catalog, pg_temp as $$
  select rtrim(to_char(round(p, 3), 'FM999,999,999,999,990.999'), '.')
$$;

-- قائمة أسماء: أوّل p_cap منها بفاصلة عربية، وما زاد « (+n)».
create or replace function private.push_list(p_names text[], p_cap integer) returns text
language sql immutable set search_path = pg_catalog, pg_temp as $$
  select array_to_string(p_names[1:p_cap], '، ')
    || case when cardinality(p_names) > p_cap then ' (+' || to_char(cardinality(p_names) - p_cap, 'FM999,990') || ')' else '' end
$$;

-- العنوان: اسم المنشأة مقصوصاً إلى 30 حرفاً بـ«…» ثمّ « · » وما بعده.
create or replace function private.push_title(p_org_name text, p_what text) returns text
language sql immutable set search_path = pg_catalog, pg_temp as $$
  select case
    when length(btrim(coalesce(p_org_name, ''))) = 0 then p_what
    when length(btrim(p_org_name)) > 30 then left(btrim(p_org_name), 29) || '…' || ' · ' || p_what
    else btrim(p_org_name) || ' · ' || p_what
  end
$$;

-- ثوانٍ قبل أن تُقبل تجربة (دقيقة بين تجربتين).
create or replace function private.push_test_wait(p_last timestamptz, p_now timestamptz) returns integer
language sql immutable set search_path = pg_catalog, pg_temp as $$
  select case when p_last is null then 0 else least(60, greatest(0, ceil(60 - extract(epoch from (p_now - p_last)))))::int end
$$;

-- جلسة الدخول (المراجعة UI-1b): صفّ auth.sessions يُدرجه الدخول ويحذفه الخروج من الحساب (على هذا الهاتف أو «الخروج من كلّ مكان»)، ويقف بـnot_after.
-- الدوالّ المنادية definer ملك postgres (bypassrls، وله select على auth.sessions كالإنتاج المقيس 2026-12-11)؛ ولا منح لأحد.
create or replace function private.push_session_live(p_session uuid, p_user uuid, p_now timestamptz) returns boolean
language sql stable set search_path = pg_catalog, pg_temp as $$
  select exists (select 1 from auth.sessions x where x.id = p_session and x.user_id = p_user and (x.not_after is null or x.not_after > p_now))
$$;

-- جلسة المنادي من رمزه (session_id) إن كانت قائمة له، وإلّا push_no_session: رمز بلا جلسة، أو بمعرّف مشوّه، أو بجلسة انتهت أو لمستخدم آخر.
create or replace function private.push_caller_session(p_now timestamptz) returns uuid
language plpgsql stable set search_path = pg_catalog, pg_temp as $$
declare
  v_raw text := auth.jwt() ->> 'session_id';
begin
  if v_raw is null or v_raw !~ '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$'
    or not private.push_session_live(v_raw::uuid, auth.uid(), p_now) then
    raise exception 'push_no_session' using hint = 'لا جلسة دخول قائمة لهذا الطلب؛ اخرج من الحساب ثمّ ادخل من جديد وأعد المحاولة.';
  end if;
  return v_raw::uuid;
end
$$;

-- ─── ب. الجداول ──────────────────────────────────────────────────────────────────────────────────────────────────────
create table if not exists private.push_config (
  id boolean primary key default true,
  public_key text,
  updated_at timestamptz,
  constraint push_config_id_check check (id),
  constraint push_config_key_check check (public_key is null or public_key ~ '^B[A-Za-z0-9_-]{86}$')
);

alter table private.push_config enable row level security;
revoke all on table private.push_config from public, anon, authenticated;
insert into private.push_config (id) values (true) on conflict (id) do nothing;

create table if not exists public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null default public.auth_org() references public.orgs (id),
  user_id uuid not null,
  endpoint_hash text not null,
  vapid_key text not null,
  -- جلسة الدخول التي فعّلته أو جرّبته آخر مرّة (auth.sessions.id؛ بلا مفتاح أجنبيّ: الخروج يحذف صفّها والاشتراك يبقى سجلّاً حتى يطويه الحجز).
  session_id uuid not null,
  created_at timestamptz not null default now(),
  created_by uuid default auth.uid(),
  enabled_at timestamptz not null,
  seen_at timestamptz not null,
  retired_at timestamptz,
  retired_reason text,
  -- العضو بمنشأته: (المنشأة، المستخدم) فريد في members، ولا مفتاح مباشر إلى auth.users (الأعضاء والحظر وحدهما).
  constraint push_subscriptions_member_fkey foreign key (org_id, user_id) references public.members (org_id, user_id),
  constraint push_subscriptions_hash_check check (endpoint_hash ~ '^[0-9a-f]{64}$'),
  constraint push_subscriptions_key_check check (vapid_key ~ '^B[A-Za-z0-9_-]{86}$'),
  constraint push_subscriptions_retired_check check ((retired_at is null) = (retired_reason is null)
    and (retired_reason is null or retired_reason in ('unsubscribed', 'replaced', 'gone', 'member_gone', 'org_changed', 'key_changed', 'session_ended'))),
  unique (org_id, id),
  -- التفعيل بعد الإيقاف يُحيي الصفّ نفسه.
  unique (org_id, user_id, endpoint_hash)
);

-- هاتف واحد حيّ لمستخدم واحد.
create unique index if not exists push_subscriptions_live_endpoint on public.push_subscriptions (endpoint_hash) where retired_at is null;

alter table public.push_subscriptions enable row level security;

-- النقطة ومفتاحا التشفير: لا تقرؤها الواجهة ولا يحفظها سجلّ التدقيق، ويقرؤها push_claim وحده.
create table if not exists private.push_endpoints (
  org_id uuid not null,
  subscription_id uuid not null,
  endpoint text not null,
  p256dh text not null,
  auth_secret text not null,
  primary key (org_id, subscription_id),
  constraint push_endpoints_subscription_fkey foreign key (org_id, subscription_id) references public.push_subscriptions (org_id, id),
  constraint push_endpoints_endpoint_check check (private.push_endpoint_ok(endpoint)),
  constraint push_endpoints_keys_check check (p256dh ~ '^B[A-Za-z0-9_-]{86}$' and auth_secret ~ '^[A-Za-z0-9_-]{22}$')
);

alter table private.push_endpoints enable row level security;
revoke all on table private.push_endpoints from public, anon, authenticated;

create table if not exists public.push_sends (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null default public.auth_org() references public.orgs (id),
  subscription_id uuid not null,
  kind text not null,
  on_date date not null,
  status text not null,
  title text,
  body text,
  url text,
  tag text,
  -- المنشأة التي بُني النصّ بهويّتها (auth_org() داخل الخلاصة)، فيمسك verify_push نصّاً بُني لمنشأة غير منشأة الاشتراك.
  text_org uuid,
  attempts integer not null default 0,
  created_at timestamptz not null default now(),
  created_by uuid default auth.uid(),
  claimed_at timestamptz,
  done_at timestamptz,
  result_code integer,
  error text,
  constraint push_sends_subscription_fkey foreign key (org_id, subscription_id) references public.push_subscriptions (org_id, id),
  constraint push_sends_kind_check check (kind in ('evening', 'test')),
  constraint push_sends_status_check check (status in ('due', 'claimed', 'sent', 'failed', 'gone', 'skipped')),
  constraint push_sends_on_date_check check (isfinite(on_date)),
  -- المحجوز والمرسل لا يكونان بلا نصّ، والنصّ بحدوده (الحمولة كلّها ≤ 2,800 بايت يحرسها verify_push)، والعنوان صفحة التقرير اليوميّ بيومٍ وحدها
  -- (عامل الخدمة يفتحه داخل التطبيق، فلا يُكتب فيه غيرها)، والنصّ ومنشأته معاً.
  constraint push_sends_text_check check ((status not in ('claimed', 'sent') or (title is not null and body is not null and url is not null and tag is not null))
    and (title is null or length(title) between 1 and 200) and (body is null or length(body) between 1 and 1000)
    and (url is null or url ~ '^/halls/day\?on=[0-9]{4}-[0-9]{2}-[0-9]{2}$') and (tag is null or tag ~ '^[a-z0-9-]{1,40}$')
    and ((title is null) = (text_org is null))),
  -- لحظة الانتهاء للمنتهي وحده: المفتوح (due وclaimed) بلا done_at، وغيره به.
  constraint push_sends_done_check check ((status in ('due', 'claimed')) = (done_at is null)),
  constraint push_sends_attempts_check check (attempts between 0 and 9),
  constraint push_sends_result_check check ((result_code is null or result_code between 0 and 999) and (error is null or length(error) between 1 and 300)),
  unique (org_id, id)
);

create index if not exists push_sends_subscription on public.push_sends (org_id, subscription_id, created_at);
-- مساء واحد لكلّ اشتراك.
create unique index if not exists push_sends_one_evening on public.push_sends (subscription_id, on_date) where kind = 'evening';
-- ما قد يُحجز أو يُنهى: المفتوح، والمساء الفاشل الذي تبقى له محاولة (الفاشل المنتهي يتراكم ولا يُقرأ).
create index if not exists push_sends_open on public.push_sends (kind, on_date)
  where status in ('due', 'claimed') or (status = 'failed' and kind = 'evening' and attempts < 3);

alter table public.push_sends enable row level security;

do $$
begin
  -- القراءة: صفوف المستخدم نفسه في منشأته (الشاشات تقرأ بالدوالّ؛ والسياسة لقاعدة الكتالوج)، والكتابة بالدوالّ وحدها.
  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'push_subscriptions' and policyname = 'push_subscriptions_read') then
    create policy push_subscriptions_read on public.push_subscriptions for select to authenticated
      using (org_id = (select public.auth_org()) and user_id = (select auth.uid()));
  end if;
  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'push_sends' and policyname = 'push_sends_read') then
    create policy push_sends_read on public.push_sends for select to authenticated
      using (org_id = (select public.auth_org()) and exists (select 1 from public.push_subscriptions s
        where s.org_id = push_sends.org_id and s.id = push_sends.subscription_id and s.user_id = (select auth.uid())));
  end if;
  execute 'create or replace trigger audit_push_subscriptions after insert or update or delete on public.push_subscriptions for each row execute function private.audit_row()';
  execute 'create or replace trigger audit_push_sends after insert or update or delete on public.push_sends for each row execute function private.audit_row()';
end
$$;

revoke all on table public.push_subscriptions, public.push_sends from anon, authenticated;
grant select on table public.push_subscriptions, public.push_sends to authenticated;
revoke truncate on table public.push_subscriptions, public.push_sends from service_role;

-- ─── ج. المفتاح العامّ ───────────────────────────────────────────────────────────────────────────────────────────────
-- يناديه postgres وحده عند التشغيل (لا منح لأحد). وتغيير المفتاح يطوي في الحال كلّ اشتراك حيّ بغيره: اشتراك بمفتاح قديم لا تقبله خدمة الإشعارات.
create or replace function private.set_push_key(p_key text) returns void
language plpgsql set search_path = public, pg_temp as $$
begin
  set local lock_timeout = '5s';
  if p_key is null or p_key !~ '^B[A-Za-z0-9_-]{86}$' then
    raise exception 'push_bad_key' using hint = 'المفتاح العامّ لإشعار المساء نقطة P-256 بترميز base64url: 87 حرفاً أوّلها B.';
  end if;
  update private.push_config set public_key = p_key, updated_at = private.push_clock() where id;
  update public.push_subscriptions set retired_at = private.push_clock(), retired_reason = 'key_changed'
  where retired_at is null and vapid_key <> p_key;
end
$$;

-- ─── د. النصّ ────────────────────────────────────────────────────────────────────────────────────────────────────────
-- الخلاصة من جواب halls_day وvaccine_reminders كما هما، وp_recorded معرّفات الأفواج التي سُجّلت هلاكات يومها (flock_daily.dead_entered، 0036).
-- صافية (immutable) فتُفحص وحدها بأيّ جواب. السطور بترتيبها ويُسقط الفارغ (الوسم || null = null)، و«الوسم: الرقم» فلا تمييز عدد. القاعة باسمها حين
-- لا يتكرّر في اليوم، وباسم حقلها بين قوسين حين يتكرّر، وبرقمها بين أخواتها بترتيب التقرير حين يتكرّر الاسمان معاً (حقلان بالاسم نفسه أو قاعتان
-- بالاسم نفسه في حقل). والفوج المغلق (status closed) لا ينتظر جولة: set_flock_dead يرفضه. قوائم القاعات ستّ ثمّ « (+n)»، وثلاث إن زاد الجسم على
-- 900 حرف، والقصّ الأخير بأطول بداية تبقي الجسم ≤ 1,000 حرف والحمولة ≤ 2,800 بايت لأسوأ الحالين (عنوان التجربة «تجربة: …» ووسم المساء)، بـ«…».
create or replace function private.push_evening_text(p_on date, p_org_name text, p_day jsonb, p_rem jsonb, p_recorded jsonb) returns jsonb
language plpgsql immutable set search_path = pg_catalog, pg_temp as $$
declare
  v_t jsonb := coalesce(p_day -> 'totals', '{}'::jsonb);
  v_halls jsonb;
  v_missing text[];
  v_expect integer;
  v_eggs bigint;
  v_eggs_any boolean;
  v_feed numeric := coalesce((v_t ->> 'feed_given_kg')::numeric, 0);
  v_unweighed integer := coalesce((v_t ->> 'feed_given_unweighed')::int, 0);
  v_overdue integer;
  v_cap integer;
  v_tomorrow text;
  v_today text;
  v_body text;
  v_title text := private.push_title(p_org_name, 'خلاصة يوم ' || to_char(p_on, 'DD/MM/YYYY'));
  v_url text := '/halls/day?on=' || to_char(p_on, 'YYYY-MM-DD');
  v_tag text := 'evening-' || to_char(p_on, 'YYYY-MM-DD');
  v_base integer;
  v_keep bigint;
begin
  -- قاعات اليوم بترتيب halls_day (الحقول ثمّ القاعات)، بأسمائها المعروضة.
  select coalesce(jsonb_agg(jsonb_build_object('hall_id', z.hall_id,
      'name', z.name || case when z.same_name = 1 then '' when z.same_pair = 1 then ' (' || z.site || ')'
        else ' (' || z.site || '، ' || private.push_int(z.pair_n) || ')' end,
      'flock_id', z.flock_id, 'expects', z.expects, 'layer', z.layer, 'eggs', z.eggs) order by z.sn, z.hn), '[]'::jsonb)
  into v_halls
  from (
    select y.*, count(*) over (partition by y.name) as same_name, count(*) over (partition by y.name, y.site) as same_pair,
      row_number() over (partition by y.name, y.site order by y.sn, y.hn) as pair_n
    from (
      select s.sn, x.hn, x.j ->> 'hall_id' as hall_id, coalesce(x.j ->> 'hall_name', '') as name, coalesce(s.j ->> 'name', '') as site,
        x.j -> 'flock' ->> 'id' as flock_id,
        coalesce((x.j -> 'flock' ->> 'expects_round')::boolean, false) and coalesce(x.j -> 'flock' ->> 'status', '') not in ('closed', 'void') as expects,
        coalesce(x.j -> 'flock' ->> 'kind' = 'layer', false) as layer,
        (x.j -> 'flock' ->> 'eggs_total')::bigint as eggs
      from jsonb_array_elements(coalesce(p_day -> 'sites', '[]'::jsonb)) with ordinality as s(j, sn)
      cross join lateral jsonb_array_elements(coalesce(s.j -> 'halls', '[]'::jsonb)) with ordinality as x(j, hn)
    ) as y
  ) as z;

  select coalesce(array_agg(e.h ->> 'name' order by e.n) filter (where not coalesce(p_recorded, '[]'::jsonb) ? (e.h ->> 'flock_id')), '{}'),
    count(*)::int
  into v_missing, v_expect
  from jsonb_array_elements(v_halls) with ordinality as e(h, n)
  where (e.h ->> 'expects')::boolean;

  select coalesce(sum((e.h ->> 'eggs')::bigint), 0), coalesce(bool_or(e.h ->> 'eggs' is not null), false)
  into v_eggs, v_eggs_any
  from jsonb_array_elements(v_halls) as e(h)
  where (e.h ->> 'layer')::boolean;

  select count(*)::int into v_overdue from jsonb_array_elements(coalesce(p_rem -> 'items', '[]'::jsonb)) as r(j) where r.j ->> 'when' = 'overdue';

  foreach v_cap in array array[6, 3] loop
    -- اللقاحات لكلّ «متى»: كلّ لقاح «في» قاعاته بترتيب اليوم، واللقاحات بأوّل قاعاتها ثمّ أسمائها.
    select string_agg(g.vname || ' في ' || private.push_list(g.halls, v_cap), '؛ ' order by g.first_n, g.vname) filter (where g.w = 'tomorrow'),
      string_agg(g.vname || ' في ' || private.push_list(g.halls, v_cap), '؛ ' order by g.first_n, g.vname) filter (where g.w = 'today')
    into v_tomorrow, v_today
    from (
      select r.j ->> 'when' as w, r.j ->> 'name' as vname, min(coalesce(hm.n, 1000000 + r.n)) as first_n,
        array_agg(coalesce(hm.h ->> 'name', r.j ->> 'hall_name') order by coalesce(hm.n, 1000000 + r.n)) as halls
      from jsonb_array_elements(coalesce(p_rem -> 'items', '[]'::jsonb)) with ordinality as r(j, n)
      left join lateral (select e.h, e.n from jsonb_array_elements(v_halls) with ordinality as e(h, n) where e.h ->> 'hall_id' = r.j ->> 'hall_id' limit 1) as hm on true
      group by r.j ->> 'when', r.j ->> 'vaccine_id', r.j ->> 'name'
    ) as g;

    v_body := array_to_string(array_remove(array[
      concat_ws(' · ', 'الهلاكات: ' || private.push_int((v_t ->> 'dead')::bigint),
        'الطيور الحيّة: ' || private.push_int(coalesce((v_t ->> 'live_end')::bigint, 0))),
      case when v_expect > 0 then
        case when cardinality(v_missing) > 0 then 'لم تُسجَّل هلاكات اليوم في: ' || private.push_list(v_missing, v_cap)
          else 'سُجّلت هلاكات اليوم في كلّ القاعات.' end end,
      case when v_feed > 0 or v_unweighed > 0 then 'العلف المرسل: ' || private.push_kg(v_feed) || ' كغم'
        || case when v_unweighed > 0 then ' · سطور بلا وزن: ' || private.push_int(v_unweighed) else '' end end,
      'عدد قناني الغاز: ' || private.push_int((v_t ->> 'gas')::bigint),
      case when v_eggs_any then 'عدد البيض المنتج: ' || private.push_int(v_eggs) end,
      'لقاحات الغد: ' || v_tomorrow,
      'لقاحات اليوم لم تُؤشَّر: ' || v_today,
      case when v_overdue > 0 then 'لقاحات متأخّرة لم تُؤشَّر: ' || private.push_int(v_overdue) end
    ], null), chr(10));
    exit when length(v_body) <= 900;
  end loop;

  -- الحمولة كما يرسلها الحجز (jsonb نصّاً، وهو ≥ ما يشفّره المُرسِل) لأسوأ الحالين: كلّ ما عدا الجسم ثابت (v_base)، والجسم يزيد بحجم كلّ حرف
  -- مهروباً في JSON (حرف بأربعة بايتات أربعة، وسطر جديد اثنان)، و«…» ثلاثة.
  v_base := octet_length(jsonb_build_object('v', 1, 'title', 'تجربة: ' || v_title, 'body', '', 'url', v_url, 'tag', v_tag,
    'on', to_char(p_on, 'YYYY-MM-DD'))::text);
  if length(v_body) > 1000 or v_base + octet_length(to_jsonb(v_body)::text) - 2 > 2800 then
    select coalesce(max(c.n), 0) into v_keep
    from (select x.n, sum(octet_length(to_jsonb(x.c)::text) - 2) over (order by x.n) as bytes
      from string_to_table(v_body, null) with ordinality as x(c, n)) as c
    where c.n <= 999 and v_base + c.bytes + 3 <= 2800;
    v_body := left(v_body, v_keep::int) || '…';
  end if;

  return jsonb_build_object('title', v_title, 'body', v_body, 'url', v_url, 'tag', v_tag);
end
$$;

-- خلاصة يوم p_on بهويّة النداء الحاليّة (المستلم نفسه): null حين لا فوج في نطاقه ذلك اليوم. وتُبنى من القرّاء أنفسهم، فأرقامها أرقام التقرير اليوميّ،
-- ومعها org: المنشأة التي بُنيت بهويّتها (يقارنها الحجز بمنشأة الاشتراك، ويحفظها text_org).
create or replace function private.push_digest(p_on date) returns jsonb
language plpgsql stable security definer set search_path = public, pg_temp as $$
declare
  v_org uuid := public.auth_org();
  v_day jsonb;
  v_recorded jsonb;
begin
  v_day := public.halls_day(p_on);
  if coalesce((v_day -> 'totals' ->> 'flocks')::int, 0) = 0 then
    return null;
  end if;
  select coalesce(jsonb_agg(d.flock_id), '[]'::jsonb) into v_recorded
  from public.flock_daily d
  where d.org_id = v_org and d.on_date = p_on and d.dead_entered
    and d.flock_id in (select (h.j -> 'flock' ->> 'id')::uuid
      from jsonb_array_elements(v_day -> 'sites') as s(j) cross join lateral jsonb_array_elements(s.j -> 'halls') as h(j)
      where jsonb_typeof(h.j -> 'flock') = 'object');
  return private.push_evening_text(p_on, (select o.name from public.orgs o where o.id = v_org), v_day, public.vaccine_reminders(), v_recorded)
    || jsonb_build_object('org', v_org);
end
$$;

-- ─── هـ. دوالّ الهاتف ────────────────────────────────────────────────────────────────────────────────────────────────
-- حال هذا الهاتف: المفتاح العامّ (null = لم يُهيَّأ الخادم)، و«on» حين الصفّ الحيّ للنقطة للمنادي في منشأته، و«taken» حين هو لغيره (بلا اسمه)،
-- وsame_user حين ذلك الغير حسابُ المنادي نفسه في منشأة أخرى (فتقول البطاقة ذلك لا «حساب آخر»)، و«off» غير ذلك؛ وآخر إشعار لصفّ المنادي على هذه
-- النقطة، وثوانٍ قبل أن تُقبل تجربة. p_endpoint null = لا اشتراك في المتصفّح. بلا فحص جلسة: قراءة، والحجز يطوي ما انتهت جلسته.
create or replace function public.push_status(p_endpoint text) returns jsonb
language plpgsql stable security definer set search_path = public, pg_temp as $$
declare
  v_org uuid := public.auth_org();
  v_user uuid := auth.uid();
  v_hash text := private.push_hash(p_endpoint);
  v_live public.push_subscriptions;
  v_mine public.push_subscriptions;
  v_last public.push_sends;
  v_test timestamptz;
begin
  perform private.require('read');
  if v_hash is not null then
    select * into v_live from public.push_subscriptions s where s.endpoint_hash = v_hash and s.retired_at is null;
    select * into v_mine from public.push_subscriptions s where s.org_id = v_org and s.user_id = v_user and s.endpoint_hash = v_hash;
    if v_mine.id is not null then
      select * into v_last from public.push_sends e where e.org_id = v_org and e.subscription_id = v_mine.id order by e.created_at desc, e.id desc limit 1;
    end if;
  end if;
  select max(e.created_at) into v_test
  from public.push_sends e join public.push_subscriptions s on s.org_id = e.org_id and s.id = e.subscription_id
  where s.org_id = v_org and s.user_id = v_user and e.kind = 'test';
  return jsonb_build_object(
    'key', (select c.public_key from private.push_config c where c.id),
    'state', case when v_live.id is null then 'off' when v_live.org_id = v_org and v_live.user_id = v_user then 'on' else 'taken' end,
    'same_user', coalesce(v_live.id is not null and v_live.user_id = v_user and v_live.org_id <> v_org, false),
    'since', case when v_live.id is not null and v_live.org_id = v_org and v_live.user_id = v_user then v_live.enabled_at end,
    'last', case when v_last.id is not null then jsonb_build_object('kind', v_last.kind, 'on', v_last.on_date, 'status', v_last.status,
      'at', coalesce(v_last.done_at, v_last.claimed_at, v_last.created_at), 'code', v_last.result_code, 'error', v_last.error) end,
    'test_wait', private.push_test_wait(v_test, private.push_clock()));
end
$$;

-- تفعيل هذا الهاتف للمنادي. الصفّ الحيّ للنقطة إن كان لغيره يُطوى (replaced)، وصفّ (المنشأة، المستخدم، النقطة) يُحيا إن وُجد وإلّا يُدرج؛ والحدّ عشرة
-- اشتراكات حيّة للمستخدم، وما زاد يُطوى أقدمها رؤيةً. التزامن: for update ثمّ insert … on conflict do nothing في حلقة محدودة (بلا قفل استشاريّ).
-- والجلسة أوّلاً (push_no_session)، والصفّ يُربط بها (المُحيا والمرئيّ من جديد بها أيضاً).
create or replace function public.push_subscribe(p_endpoint text, p_p256dh text, p_auth text, p_key text) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_org uuid := public.auth_org();
  v_user uuid := auth.uid();
  v_now timestamptz := private.push_clock();
  v_key text;
  v_hash text;
  v_live public.push_subscriptions;
  v_mine public.push_subscriptions;
  v_id uuid;
  v_try integer := 0;
  v_session uuid;
begin
  set local lock_timeout = '5s';
  perform private.require('read');
  v_session := private.push_caller_session(v_now);
  select c.public_key into v_key from private.push_config c where c.id;
  if v_key is null then
    raise exception 'push_not_ready' using hint = 'لم يُهيَّأ إشعار المساء على الخادم بعد.';
  end if;
  if p_key is distinct from v_key then
    raise exception 'push_key_changed' using hint = 'تغيّر مفتاح الإشعارات على الخادم؛ أعد فتح الصفحة ليُعاد الاشتراك بالمفتاح الجديد.';
  end if;
  if not private.push_endpoint_ok(p_endpoint) then
    raise exception 'push_bad_endpoint' using hint = 'عنوان الاشتراك ليس من خدمات الإشعارات المعروفة؛ جرّب متصفّحاً آخر.';
  end if;
  if coalesce(p_p256dh !~ '^B[A-Za-z0-9_-]{86}$' or p_auth !~ '^[A-Za-z0-9_-]{22}$', true) then
    raise exception 'push_bad_keys' using hint = 'مفاتيح الاشتراك ليست بالشكل المتوقَّع؛ أوقف الإشعار ثمّ فعّله من جديد.';
  end if;
  v_hash := private.push_hash(p_endpoint);
  loop
    v_try := v_try + 1;
    select * into v_live from public.push_subscriptions s where s.endpoint_hash = v_hash and s.retired_at is null for update;
    if v_live.id is not null and (v_live.org_id <> v_org or v_live.user_id <> v_user) then
      update public.push_subscriptions set retired_at = v_now, retired_reason = 'replaced' where org_id = v_live.org_id and id = v_live.id;
    end if;
    select * into v_mine from public.push_subscriptions s where s.org_id = v_org and s.user_id = v_user and s.endpoint_hash = v_hash for update;
    if v_mine.id is not null then
      update public.push_subscriptions
      set vapid_key = v_key, session_id = v_session, seen_at = v_now, enabled_at = case when retired_at is null then enabled_at else v_now end,
        retired_at = null, retired_reason = null
      where org_id = v_org and id = v_mine.id;
      update private.push_endpoints set endpoint = p_endpoint, p256dh = p_p256dh, auth_secret = p_auth
      where org_id = v_org and subscription_id = v_mine.id;
      v_id := v_mine.id;
      exit;
    end if;
    insert into public.push_subscriptions (org_id, user_id, endpoint_hash, vapid_key, session_id, created_at, enabled_at, seen_at)
    values (v_org, v_user, v_hash, v_key, v_session, v_now, v_now, v_now)
    on conflict do nothing
    returning id into v_id;
    if v_id is not null then
      insert into private.push_endpoints (org_id, subscription_id, endpoint, p256dh, auth_secret) values (v_org, v_id, p_endpoint, p_p256dh, p_auth);
      exit;
    end if;
    if v_try >= 3 then
      raise exception 'push_busy' using hint = 'يُفعَّل هذا الهاتف الآن من نافذة أخرى؛ أعد المحاولة بعد لحظة.';
    end if;
  end loop;
  update public.push_subscriptions set retired_at = v_now, retired_reason = 'replaced'
  where org_id = v_org and id in (select s.id from public.push_subscriptions s
    where s.org_id = v_org and s.user_id = v_user and s.retired_at is null and s.id <> v_id
    order by s.seen_at desc, s.id desc offset 9);
  return public.push_status(p_endpoint);
end
$$;

-- إيقاف هذا الهاتف: يطوي الصفّ الحيّ لهذه النقطة أيّاً كان صاحبه (حامل النقطة هو الهاتف نفسه، والنقطة لا يكشفها قارئ)، ويُعاد بلا أثر.
create or replace function public.push_unsubscribe(p_endpoint text) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  set local lock_timeout = '5s';
  perform private.require('read');
  update public.push_subscriptions set retired_at = private.push_clock(), retired_reason = 'unsubscribed'
  where endpoint_hash = private.push_hash(p_endpoint) and retired_at is null;
  return public.push_status(p_endpoint);
end
$$;

-- تجربة على هذا الهاتف: صفّ test بنصّه الآن بهويّة المنادي («تجربة: » ثمّ عنوان الخلاصة)، دقيقة بين تجربتين وعشر في يوم بغداد للمستخدم.
-- تجارب المستخدم متسلسلة: تُقفل اشتراكاته الحيّة كلّها بترتيب المعرّف قبل العدّ. والجلسة أوّلاً (push_no_session)، والتجربة المقبولة تنقل ربط
-- الاشتراك إلى جلسة المنادي (دخل من جديد على الهاتف نفسه).
create or replace function public.push_test(p_endpoint text) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_org uuid := public.auth_org();
  v_user uuid := auth.uid();
  v_now timestamptz := private.push_clock();
  v_on date := (private.push_clock() at time zone 'Asia/Baghdad')::date;
  v_sub uuid;
  v_last timestamptz;
  v_count integer;
  v_text jsonb;
  v_id uuid;
  v_session uuid;
begin
  set local lock_timeout = '5s';
  perform private.require('read');
  v_session := private.push_caller_session(v_now);
  perform 1 from public.push_subscriptions s where s.org_id = v_org and s.user_id = v_user and s.retired_at is null order by s.id for no key update;
  select s.id into v_sub from public.push_subscriptions s
  where s.org_id = v_org and s.user_id = v_user and s.endpoint_hash = private.push_hash(p_endpoint) and s.retired_at is null;
  if v_sub is null then
    raise exception 'push_not_on' using hint = 'إشعار المساء غير مفعَّل على هذا الهاتف؛ فعّله أوّلاً.';
  end if;
  select max(e.created_at), count(*) filter (where (e.created_at at time zone 'Asia/Baghdad')::date = v_on)
  into v_last, v_count
  from public.push_sends e join public.push_subscriptions s on s.org_id = e.org_id and s.id = e.subscription_id
  where s.org_id = v_org and s.user_id = v_user and e.kind = 'test';
  if private.push_test_wait(v_last, v_now) > 0 then
    raise exception 'push_test_wait' using hint = 'أُرسلت تجربة قبل أقلّ من دقيقة؛ انتظر قليلاً ثمّ أعد المحاولة.';
  end if;
  if v_count >= 10 then
    raise exception 'push_test_limit' using hint = 'بلغت عشر تجارب اليوم على حسابك؛ أعد المحاولة غداً.';
  end if;
  update public.push_subscriptions set session_id = v_session where org_id = v_org and id = v_sub and session_id is distinct from v_session;
  v_text := private.push_digest(v_on);
  if v_text is null then
    v_text := jsonb_build_object(
      'title', private.push_title((select o.name from public.orgs o where o.id = v_org), 'إشعار المساء'),
      'body', 'إشعار المساء يعمل على هذا الهاتف، ولا يصل في مساءٍ لا طيور فيه.',
      'url', '/halls/day?on=' || to_char(v_on, 'YYYY-MM-DD'),
      'org', v_org);
  end if;
  insert into public.push_sends (org_id, subscription_id, kind, on_date, status, title, body, url, tag, text_org, created_at)
  values (v_org, v_sub, 'test', v_on, 'due', 'تجربة: ' || (v_text ->> 'title'), v_text ->> 'body', v_text ->> 'url', 'evening-test',
    (v_text ->> 'org')::uuid, v_now)
  returning id into v_id;
  return jsonb_build_object('id', v_id);
end
$$;

-- ─── و. دوالّ الخادم ─────────────────────────────────────────────────────────────────────────────────────────────────
-- الحجز (وظيفة evening-push بمفتاح الخادم، كلّ مساء وعند «أرسل تجربة»): بلا مفتاح لا شيء. يطوي ما بغير المفتاح، ويُنهي التجارب التي مضت عشر دقائق
-- على إنشائها (due) أو حجزها (claimed، فلا تسقط نتيجة إرسالٍ ما زال جارياً) والأمسيات الماضية (failed/expired)، ثمّ في نافذة المساء [20:00، 23:00) ببغداد (وp_tests_only خطأ) يُدرج مساء اليوم لكلّ اشتراك حيّ فُعّل قبل
-- الثامنة، ثمّ يحجز بـskip locked حتى least(p_limit، 50): التجارب أوّلاً ثمّ الأقدم؛ التجربة due وحدها (لا تُعاد، وما مضت عليه عشر دقائق أُنهي
-- قبله)، والمساء due والمحجوز الأقدم من عشر دقائق (وظيفة انقطعت؛ والمحجوز ثلاثاً بلا نتيجة أُنهي failed/no_result قبله) والفاشل بأقلّ من ثلاث
-- محاولات وبعد عشر دقائق. ولكلّ محجوز: المطويّ والعضو الذي خرج ومن انتهت جلسته skipped، والنصّ يُبنى مرّة بهويّة المستلم (مرّة لكلّ مستخدم في
-- النداء) والهويّة تُعاد قبل أيّ كتابة، ونصٌّ بُني لمنشأة غير منشأة الاشتراك (سباق انتقال) لا يُرسل؛ وبناء النصوص يقف بعد ثلاث ثوانٍ (حدّ الطلب
-- ثماني ثوانٍ) فيرجع more، بعد صفّ واحد على الأقلّ فيتقدّم كلّ حجز؛ وخلاصة تجاوزت حدّ الطلب نفسه (57014) تُنهي صفّها failed/digest_timeout
-- ويرجع الحجز بما حجز وmore، ولا يسقط كلّه فيُعاد على الخلاصة نفسها كلّ دورة.
create or replace function public.push_claim(p_limit integer, p_tests_only boolean) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_claims text := current_setting('request.jwt.claims', true);
  v_sub text := current_setting('request.jwt.claim.sub', true);
  v_started timestamptz := clock_timestamp();
  v_now timestamptz := private.push_clock();
  v_local timestamp := private.push_clock() at time zone 'Asia/Baghdad';
  v_limit integer := least(greatest(coalesce(p_limit, 20), 1), 50);
  v_key text;
  v_on date;
  v_window boolean;
  v_cut timestamptz;
  v_ids uuid[];
  v_id uuid;
  v_more boolean;
  v_seen integer := 0;
  v_sends jsonb := '[]'::jsonb;
  v_cache jsonb := '{}'::jsonb;
  v_text jsonb;
  v_reason text;
  e public.push_sends;
  s public.push_subscriptions;
  p private.push_endpoints;
begin
  set local lock_timeout = '5s';
  select c.public_key into v_key from private.push_config c where c.id;
  if v_key is null then
    return jsonb_build_object('key', null, 'on', null, 'more', false, 'sends', '[]'::jsonb);
  end if;
  v_on := v_local::date;
  v_window := not coalesce(p_tests_only, false) and v_local::time >= time '20:00' and v_local::time < time '23:00';
  v_cut := (v_on + time '20:00') at time zone 'Asia/Baghdad';

  update public.push_subscriptions set retired_at = v_now, retired_reason = 'key_changed'
  where id in (select x.id from public.push_subscriptions x where x.retired_at is null and x.vapid_key <> v_key for no key update skip locked);
  update public.push_sends set status = 'failed', error = 'expired', done_at = v_now
  where id in (select x.id from public.push_sends x
    where x.status in ('due', 'claimed')
      and ((x.kind = 'test' and ((x.status = 'due' and x.created_at < v_now - interval '10 minutes')
          or (x.status = 'claimed' and x.claimed_at < v_now - interval '10 minutes')))
        or (x.kind = 'evening' and (x.on_date < v_on or (x.on_date = v_on and v_local::time >= time '23:00'))))
    for update skip locked);
  -- محجوز ثلاث مرّات بلا نتيجة (وظيفة تنقطع على هذا الإشعار نفسه): لا يُحجز رابعة، وإلّا دار كلّ عشر دقائق حتى الحادية عشرة.
  update public.push_sends set status = 'failed', error = 'no_result', done_at = v_now
  where id in (select x.id from public.push_sends x
    where x.status = 'claimed' and x.attempts >= 3 and x.claimed_at < v_now - interval '10 minutes'
    for update skip locked);

  if v_window then
    insert into public.push_sends (org_id, subscription_id, kind, on_date, status, created_at)
    select x.org_id, x.id, 'evening', v_on, 'due', v_now
    from (select y.org_id, y.id from public.push_subscriptions y
      where y.retired_at is null and y.enabled_at < v_cut
        and not exists (select 1 from public.push_sends z where z.subscription_id = y.id and z.kind = 'evening' and z.on_date = v_on)
      order by y.id
      for no key update skip locked) as x
    on conflict do nothing;
  end if;

  select coalesce(array_agg(c.id order by c.test desc, c.made, c.id), '{}') into v_ids
  from (select x.id, x.kind = 'test' as test, x.created_at as made from public.push_sends x
    where (x.kind = 'test' and x.status = 'due')
      or (x.kind = 'evening' and v_window and x.on_date = v_on
        and (x.status = 'due' or (x.status = 'claimed' and x.claimed_at < v_now - interval '10 minutes')
          or (x.status = 'failed' and x.attempts < 3 and x.done_at < v_now - interval '10 minutes')))
    order by (x.kind = 'test') desc, x.created_at, x.id
    limit v_limit + 1
    for update skip locked) as c;
  v_more := cardinality(v_ids) > v_limit;

  foreach v_id in array v_ids[1:v_limit] loop
    -- صفّ واحد على الأقلّ في كلّ حجز: لو استهلك ما قبل الحلقة الثواني الثلاث لرجع كلّ حجز فارغاً بـmore على الصفوف نفسها.
    if v_seen > 0 and clock_timestamp() - v_started > interval '3 seconds' then
      v_more := true;
      exit;
    end if;
    v_seen := v_seen + 1;
    select * into e from public.push_sends x where x.id = v_id;
    select * into s from public.push_subscriptions x where x.org_id = e.org_id and x.id = e.subscription_id;
    v_reason := null;
    if s.retired_at is not null then
      v_reason := 'retired';
    elsif not (private.account_live(s.user_id) and exists (select 1 from public.members m
        where m.org_id = s.org_id and m.user_id = s.user_id and m.archived_at is null and m.accepted_at is not null)) then
      v_reason := case when private.account_live(s.user_id) and exists (select 1 from public.members m
          where m.user_id = s.user_id and m.archived_at is null and m.accepted_at is not null) then 'org_changed' else 'member_gone' end;
    elsif not private.push_session_live(s.session_id, s.user_id, v_now) then
      v_reason := 'session_ended';
    end if;
    if v_reason is not null then
      if v_reason <> 'retired' then
        update public.push_subscriptions set retired_at = v_now, retired_reason = v_reason where org_id = s.org_id and id = s.id and retired_at is null;
      end if;
      update public.push_sends set status = 'skipped', error = v_reason, done_at = v_now where id = v_id;
      continue;
    end if;

    if e.title is null then
      if v_cache ? s.user_id::text then
        v_text := v_cache -> s.user_id::text;
      else
        perform set_config('request.jwt.claims', jsonb_build_object('sub', s.user_id, 'role', 'authenticated')::text, true);
        perform set_config('request.jwt.claim.sub', s.user_id::text, true);
        begin
          v_text := coalesce(private.push_digest(v_on), '{"none": true}'::jsonb);
        exception
          -- حدّ الطلب (statement_timeout) لا يلتقطه when others؛ يُلتقط هنا فلا يسقط الحجز كلّه، والمؤقّت لا يُطلق مرّة ثانية في الطلب نفسه.
          when query_canceled then
            v_text := '{"timeout": true}'::jsonb;
          when others then
            v_text := '{"failed": true}'::jsonb;
        end;
        perform set_config('request.jwt.claims', coalesce(v_claims, ''), true);
        perform set_config('request.jwt.claim.sub', coalesce(v_sub, ''), true);
        if v_text ? 'timeout' then
          update public.push_sends set status = 'failed', error = 'digest_timeout', attempts = attempts + 1, done_at = v_now where id = v_id;
          v_more := true;
          exit;
        end if;
        v_cache := v_cache || jsonb_build_object(s.user_id::text, v_text);
      end if;
      if v_text ? 'failed' then
        update public.push_sends set status = 'failed', error = 'digest_failed', attempts = attempts + 1, done_at = v_now where id = v_id;
        continue;
      elsif v_text ? 'none' then
        update public.push_sends set status = 'skipped', error = 'no_flocks', done_at = v_now where id = v_id;
        continue;
      elsif (v_text ->> 'org') is distinct from s.org_id::text then
        -- بُنيت الخلاصة بمنشأة غير منشأة الاشتراك (انتقل المستلم بين فحص العضوية وبنائها): لا تُرسل، والاشتراك لمنشأة لم تعد منشأته.
        update public.push_subscriptions set retired_at = v_now, retired_reason = 'org_changed' where org_id = s.org_id and id = s.id and retired_at is null;
        update public.push_sends set status = 'skipped', error = 'org_changed', done_at = v_now where id = v_id;
        continue;
      end if;
      update public.push_sends set title = v_text ->> 'title', body = v_text ->> 'body', url = v_text ->> 'url', tag = v_text ->> 'tag',
        text_org = (v_text ->> 'org')::uuid
      where id = v_id;
    end if;

    update public.push_sends set status = 'claimed', attempts = attempts + 1, claimed_at = v_now, done_at = null, result_code = null, error = null
    where id = v_id
    returning * into e;
    select * into p from private.push_endpoints x where x.org_id = s.org_id and x.subscription_id = s.id;
    v_sends := v_sends || jsonb_build_array(jsonb_build_object('id', e.id, 'endpoint', p.endpoint, 'p256dh', p.p256dh, 'auth', p.auth_secret,
      'ttl', case when e.kind = 'evening' then 14400 else 600 end, 'topic', case when e.kind = 'evening' then 'evening' end,
      'payload', jsonb_build_object('v', 1, 'title', e.title, 'body', e.body, 'url', e.url, 'tag', e.tag, 'on', e.on_date)));
  end loop;
  return jsonb_build_object('key', v_key, 'on', v_on, 'more', v_more, 'sends', v_sends);
end
$$;

-- نتائج الإرسال [{id, ok, code, error}] (≤ 500): لا يتغيّر إلّا صفّ ما زال محجوزاً، فيُعاد بلا أثر. ok برمز 2xx: sent؛ و404/410: gone ويُطوى
-- الاشتراك؛ وغير ذلك failed (403 منه لا يطوي شيئاً). يرجع العدّ لكلّ حال، وignored لما لم يكن محجوزاً أو لم يُفهم.
create or replace function public.push_done(p_results jsonb) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_now timestamptz := private.push_clock();
  v_sent integer := 0;
  v_failed integer := 0;
  v_gone integer := 0;
  v_ignored integer := 0;
  v_id uuid;
  v_ok boolean;
  v_code integer;
  v_error text;
  v_status text;
  r record;
  e public.push_sends;
begin
  set local lock_timeout = '5s';
  if jsonb_typeof(p_results) is distinct from 'array' or jsonb_array_length(p_results) > 500 then
    raise exception 'push_bad_results' using hint = 'نتائج الإرسال مصفوفة لا تزيد على 500 عنصر.';
  end if;
  for r in select x.j from jsonb_array_elements(p_results) as x(j) loop
    if jsonb_typeof(r.j) is distinct from 'object' or coalesce(r.j ->> 'id', '') !~ '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$' then
      v_ignored := v_ignored + 1;
      continue;
    end if;
    v_id := (r.j ->> 'id')::uuid;
    v_ok := jsonb_typeof(r.j -> 'ok') = 'boolean' and (r.j ->> 'ok')::boolean;
    v_code := case when jsonb_typeof(r.j -> 'code') = 'number' and (r.j ->> 'code') ~ '^[0-9]{1,3}$' then (r.j ->> 'code')::int end;
    v_error := left(nullif(btrim(case when jsonb_typeof(r.j -> 'error') = 'string' then r.j ->> 'error' end), ''), 300);
    v_status := case when v_ok and v_code between 200 and 299 then 'sent' when v_code in (404, 410) then 'gone' else 'failed' end;
    update public.push_sends
    set status = v_status, result_code = v_code, done_at = v_now,
      error = case when v_status = 'sent' then null
        else coalesce(v_error, case when v_code is not null then 'http_' || v_code else 'unknown' end) end
    where id = v_id and status = 'claimed'
    returning * into e;
    if not found then
      v_ignored := v_ignored + 1;
      continue;
    end if;
    if v_status = 'gone' then
      update public.push_subscriptions set retired_at = v_now, retired_reason = 'gone'
      where org_id = e.org_id and id = e.subscription_id and retired_at is null;
      v_gone := v_gone + 1;
    elsif v_status = 'sent' then
      v_sent := v_sent + 1;
    else
      v_failed := v_failed + 1;
    end if;
  end loop;
  return jsonb_build_object('sent', v_sent, 'failed', v_failed, 'gone', v_gone, 'ignored', v_ignored);
end
$$;

-- الثوابت، رخيصة (تجري بعد كلّ ملفّ فحص): نقطة حيّة مرّة، والطيّ بسببه، ونقطة لكلّ اشتراك ببصمته، ومساء واحد، ولا محجوز أو مرسل بلا نصّ ولا عنوان
-- لغير يومه، وكلّ مرسل برمز 2xx ووقت، ولا مال في نصّ، ولا اشتراك حيّ بغير مفتاح الخادم، والحمولة ≤ 2,800 بايت، ولا حجز لعضو أُرشف قبله (بهامش
-- خمس دقائق لسباق معاملتين)، ولا نصّ لغير منشأة صفّه، ولحظة الانتهاء للمنتهي وحده، ولا مساء لاشتراك فُعّل بعد ثامنة يومه.
create or replace function public.verify_push() returns table (check_name text, violations bigint)
language sql stable security definer set search_path = public, pg_temp as $$
  select 'push_live_endpoint_once'::text, count(*)
  from (select s.endpoint_hash from public.push_subscriptions s where s.retired_at is null group by s.endpoint_hash having count(*) > 1) as x
  union all
  select 'push_retired_pairs', count(*) from public.push_subscriptions s
  where (s.retired_at is null) <> (s.retired_reason is null)
    or s.retired_reason not in ('unsubscribed', 'replaced', 'gone', 'member_gone', 'org_changed', 'key_changed', 'session_ended')
  union all
  select 'push_endpoint_rows', count(*) from public.push_subscriptions s
  where not exists (select 1 from private.push_endpoints p where p.org_id = s.org_id and p.subscription_id = s.id and private.push_hash(p.endpoint) = s.endpoint_hash)
  union all
  select 'push_evening_once', count(*)
  from (select 1 from public.push_sends e where e.kind = 'evening' group by e.subscription_id, e.on_date having count(*) > 1) as x
  union all
  select 'push_built_rows', count(*) from public.push_sends e
  where (e.status in ('claimed', 'sent') and (e.title is null or e.body is null or e.url is null or e.tag is null))
    or e.url <> '/halls/day?on=' || to_char(e.on_date, 'YYYY-MM-DD')
  union all
  select 'push_sent_codes', count(*) from public.push_sends e
  where e.status = 'sent' and (e.result_code is null or e.result_code not between 200 and 299 or e.done_at is null)
  union all
  -- مبلغ بعملته (رقم، وألف أو مليون أو مليار إن وُجد، ثمّ دينار أو فلس أو دولار أو «د.ع» أو IQD أو USD أو $، أو $ ثمّ رقم)، لا الكلمة وحدها:
  -- اسم قاعة أو منشأة فيه «دينار» أو «الدولار» لا يكسر الثابت.
  select 'push_no_money', count(*) from public.push_sends e
  where concat_ws(' ', e.title, e.body)
    ~* '[0-9٠-٩]\s*((ألف|آلاف|مليون|ملايين|مليار)\s*)?((دينار|دنانير|فلس|فلوس|دولار)(ا|ين|ان|ات)?([^ء-ي]|$)|د\.\s?ع|iqd|usd|\$)|\$\s*[0-9٠-٩]'
  union all
  select 'push_key_alive', count(*) from public.push_subscriptions s join private.push_config c on c.id
  where c.public_key is not null and s.retired_at is null and s.vapid_key <> c.public_key
  union all
  select 'push_text_size', count(*) from public.push_sends e
  where e.title is not null
    and octet_length(jsonb_build_object('v', 1, 'title', e.title, 'body', e.body, 'url', e.url, 'tag', e.tag, 'on', e.on_date)::text) > 2800
  union all
  select 'push_member_claimed', count(*) from public.push_sends e
  join public.push_subscriptions s on s.org_id = e.org_id and s.id = e.subscription_id
  join public.members m on m.org_id = s.org_id and m.user_id = s.user_id
  where e.status in ('claimed', 'sent') and m.archived_at < e.claimed_at - interval '5 minutes'
  union all
  select 'push_text_org', count(*) from public.push_sends e
  where e.title is not null and e.text_org is distinct from e.org_id
  union all
  select 'push_done_at', count(*) from public.push_sends e
  where (e.status in ('due', 'claimed')) = (e.done_at is not null)
  union all
  -- enabled_at يتقدّم وحده (الإحياء الآن)، فاشتراك تفعيله ≤ إنشاء الصفّ كان كذلك يوم أُنشئ.
  select 'push_evening_enabled', count(*) from public.push_sends e
  join public.push_subscriptions s on s.org_id = e.org_id and s.id = e.subscription_id
  where e.kind = 'evening' and s.enabled_at >= ((e.on_date + time '20:00') at time zone 'Asia/Baghdad') and s.enabled_at <= e.created_at
$$;

-- ─── ز. الصلاحيات ──────────────────────────────────────────────────────────────────────────────────────────────────
revoke all on function public.push_status(text), public.push_subscribe(text, text, text, text), public.push_unsubscribe(text), public.push_test(text)
  from public, anon;
grant execute on function public.push_status(text), public.push_subscribe(text, text, text, text), public.push_unsubscribe(text), public.push_test(text)
  to authenticated;
revoke all on function public.push_claim(integer, boolean), public.push_done(jsonb), public.verify_push() from public, anon, authenticated;
grant execute on function public.push_claim(integer, boolean), public.push_done(jsonb), public.verify_push() to service_role;
