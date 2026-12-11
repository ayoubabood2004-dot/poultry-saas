-- rollback_0045 — تراجع «إشعار المساء» (0045_evening_push): يُسقط دوالّه وجداوله الأربعة (public.push_sends وprivate.push_endpoints
--   وpublic.push_subscriptions وprivate.push_config) بسياساتها ومشغّلات تدقيقها وفهارسها. لا طريق رفض: الجداول لا تمسّ مالاً ولا مخزوناً، ولا يقرؤها
--   شيء قبل 0045. وقبله في الإنتاج يُلغى جدولا pg_cron (cron.unschedule('evening-push') وcron.unschedule('evening-push-retry'))، فلا يُنادى push_claim
--   بعد سقوطه (العقد docs/plans/0045/contract-0045.md، «التراجع»).
-- تنعاد بأمان: drop if exists.

set lock_timeout = '5s';

-- ١) الدوالّ العامّة.
drop function if exists public.verify_push();
drop function if exists public.push_done(jsonb);
drop function if exists public.push_claim(integer, boolean);
drop function if exists public.push_test(text);
drop function if exists public.push_unsubscribe(text);
drop function if exists public.push_subscribe(text, text, text, text);
drop function if exists public.push_status(text);

-- ٢) الجداول (الأبناء قبل الآباء؛ والقيد في private.push_endpoints ينادي private.push_endpoint_ok، فالجداول قبل المساعدات).
drop table if exists public.push_sends;
drop table if exists private.push_endpoints;
drop table if exists public.push_subscriptions;
drop table if exists private.push_config;

-- ٣) المساعدات الخاصّة.
drop function if exists private.push_digest(date);
drop function if exists private.push_evening_text(date, text, jsonb, jsonb, jsonb);
drop function if exists private.set_push_key(text);
drop function if exists private.push_caller_session(timestamptz);
drop function if exists private.push_session_live(uuid, uuid, timestamptz);
drop function if exists private.push_test_wait(timestamptz, timestamptz);
drop function if exists private.push_title(text, text);
drop function if exists private.push_list(text[], integer);
drop function if exists private.push_kg(numeric);
drop function if exists private.push_int(bigint);
drop function if exists private.push_hash(text);
drop function if exists private.push_endpoint_ok(text);
drop function if exists private.push_clock();
