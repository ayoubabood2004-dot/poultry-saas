import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { Button } from '../../components/ui/Button';
import { toast } from '../../components/ui/Toast';
import { localDay } from '../../domain/dates';
import { describeError, RejectedError } from '../../lib/errors';
import { countForm, fmtDay, fmtMoment } from '../../lib/format';
import { t } from '../../lib/i18n';
import { onlineStore } from '../../lib/online';
import {
  clearMark,
  currentSubscription,
  deviceKeys,
  findRegistration,
  notificationPermission,
  pushSupport,
  readMark,
  resubscribe,
  subscribedWith,
  subscribeWith,
  writeMark,
  type PushSupport,
} from '../../lib/pwa/push';
import { pushStatus, pushSubscribe, pushTest, pushUnsubscribe, runEveningPush, type PushLast, type PushRun, type PushStatus } from '../../lib/repo/push';
import { useSession } from '../../lib/session';
import { useStore } from '../../lib/store';

// بطاقة «إشعار المساء على هذا الهاتف» (0045، عقد docs/plans/0045/contract-0045.md «الشاشات»): في أعلى التقرير اليوميّ داخل منطقة الأفعال
// (print:hidden، فلا تدخل الصورة ولا الطباعة). حالاتها بترتيبها: لا دعم، والآيفون خارج الشاشة الرئيسية، ولا عامل تطبيق، والقراءة وفشلها، ولم يُهيَّأ
// الخادم (key null)، وممنوع (denied)، ومفعَّل، ومطفأ أو لحساب آخر (taken). «فعّله» يطلب الإذن ثمّ يشترك بمفتاح الخادم ثمّ push_subscribe، وكلّها تبدأ
// في الضغطة نفسها (سفاري لا يطلب الإذن إلّا منها)؛ و«أرسل تجربة» push_test ثمّ المُرسِل ثمّ push_status؛ و«أوقفه» push_unsubscribe ثمّ إلغاء اشتراك
// المتصفّح (ولهاتفٍ لحسابٍ آخر أيضاً: يُطوى للجميع). وعند الفتح والإذن ممنوح والاشتراك قائم يُجدَّد push_subscribe مرّة في اليوم (علامة الجهاز)، ومفتاحٌ
// تغيّر يُعاد الاشتراك به؛ ولا يُحيا تلقائيّاً (ولا يعود اشتراكٌ غاب من المتصفّح) إلّا لصاحب العلامة في منشأته، ولا يُؤخذ هاتفٌ حيّ لحساب آخر إلّا
// بالضغط. ورسالة التجربة من صفّها بعد المُرسِل. بلا اتّصال الأزرار معطّلة. والأرقام والأيّام من format.

type Read = { kind: 'reading' } | { kind: 'failed'; error: unknown } | { kind: 'read'; status: PushStatus };
type Busy = 'enable' | 'test' | 'stop' | null;

/**
 * التجديد عند فتح البطاقة (العقد: «يُجدَّد push_subscribe مرّة في اليوم، وإن لم يكن مفتاح الاشتراك مفتاح الخادم أُعيد الاشتراك بالجديد»). لا يمسّ هاتفاً
 * حيّاً لحساب آخر (taken)، ولا يُحيي اشتراكاً موقوفاً (off) إلّا لصاحب العلامة في منشأته، وبنقطة جديدة (القديمة قد تكون ميّتة عند خدمة الإشعارات).
 * واشتراك المتصفّح الغائب (current null) يعود لصاحب العلامة كذلك: غاب بغير يده (إعادة ضبط التطبيق تُلغي تسجيل العامل فيُلغى اشتراكه، أو أسقطته
 * خدمة الإشعارات)، و«أوقفه» والخروج يمسحان العلامة. يرجع الحال الجديد، أو null حين لا تجديد أو تعذّر (بصمت: البطاقة تعرض ما قرأته).
 */
async function renew(registration: ServiceWorkerRegistration, current: PushSubscription | null, status: PushStatus, userId: string, orgId: string): Promise<PushStatus | null> {
  const key = status.key;
  if (status.state === 'taken' || key === null) return null;
  const mark = readMark();
  const mine = mark !== null && mark.user === userId && mark.org === orgId;
  if ((status.state === 'off' || current === null) && !mine) return null;
  const keyChanged = current !== null && subscribedWith(current, key) === false;
  if (current !== null && status.state === 'on' && !keyChanged && mine && mark.day === localDay()) return null;
  try {
    const device = current === null ? await subscribeWith(registration, key, null) : status.state === 'off' || keyChanged ? await resubscribe(registration, key, current) : current;
    const keys = deviceKeys(device);
    if (!keys) return null;
    const next = await pushSubscribe(keys, key);
    writeMark(userId, orgId);
    return next;
  } catch { // swallow-ok: التجديد صامت؛ البطاقة تعرض حال الاشتراك كما يقرؤه المتصفّح والخادم بعده
    return null;
  }
}

/** سبب المتصفّح لاشتراكٍ تعذّر (NotAllowedError، AbortError…). */
function browserReason(error: unknown): string {
  const name = error instanceof Error && error.name ? error.name : 'Error';
  return t('push.browser_why', 'سبب المتصفّح: {why}', { why: name });
}

/** مضيف نقطة الاشتراك (fcm.googleapis.com…) لرفض push_bad_endpoint. */
function hostOf(endpoint: string): string {
  try {
    return new URL(endpoint).host;
  } catch { // swallow-ok: نقطة لا تُقرأ عنواناً: تُعرض كما هي مقصوصة
    return endpoint.slice(0, 60);
  }
}

/** رفض الخادم بجملته (ومضيف النقطة لـpush_bad_endpoint)، وغيره بوصفه. */
function refused(error: unknown, endpoint: string | null): void {
  if (error instanceof RejectedError && error.hint) {
    const detail = error.code === 'push_bad_endpoint' && endpoint ? t('push.bad_endpoint_host', 'الخدمة: {host}', { host: hostOf(endpoint) }) : undefined;
    toast({ tone: 'warning', title: error.hint, detail });
    return;
  }
  const described = describeError(error, 'write');
  toast({ tone: 'danger', title: described.title, detail: described.detail });
}

/** سبب الفشل أو التخطّي بجملة، أو null لسببٍ لا نعرفه. */
function reasonText(error: string | null): string | null {
  switch (error) {
    case 'no_flocks':
      return t('push.why.no_flocks', 'لا طيور في القاعات ذلك اليوم');
    case 'retired':
      return t('push.why.retired', 'كان الاشتراك موقوفاً');
    case 'member_gone':
      return t('push.why.member_gone', 'الحساب لم يعد عضواً فعّالاً في المنشأة');
    case 'org_changed':
      return t('push.why.org_changed', 'الاشتراك لمنشأة غير منشأتك الحالية');
    case 'expired':
      return t('push.why.expired', 'انتهت مهلته قبل أن يعمل المُرسِل');
    case 'key_mismatch':
      return t('push.why.key_mismatch', 'مفتاح الإشعارات في الخادم لا يطابق مفتاح المُرسِل');
    case 'bad_endpoint':
      return t('push.why.bad_endpoint', 'عنوان الاشتراك ليس من خدمات الإشعارات المعروفة');
    case 'timeout':
      return t('push.why.timeout', 'لم تردّ خدمة الإشعارات في الوقت');
    case 'network':
      return t('push.why.network', 'لم يصل الطلب إلى خدمة الإشعارات');
    case 'bad_keys':
      return t('push.why.bad_keys', 'مفاتيح الاشتراك ليست بالشكل المتوقَّع');
    case 'no_result':
      return t('push.why.no_result', 'حُجز ثلاث مرّات ولم تُعرف نتيجته');
    case 'digest_failed':
      return t('push.why.digest_failed', 'تعذّر بناء الخلاصة');
    case 'digest_timeout':
      return t('push.why.digest_timeout', 'استغرق بناء الخلاصة أطول من المسموح');
    case 'session_ended':
      return t('push.why.session_ended', 'انتهت جلسة الدخول التي فُعّل بها على هذا الهاتف');
    default:
      return null;
  }
}

/** حال آخر إرسال بجملة. */
export function lastState(last: PushLast): string {
  if (last.status === 'sent') return t('push.state.sent', 'وصل إلى خدمة الإشعارات');
  if (last.status === 'due' || last.status === 'claimed') return t('push.state.way', 'في الطريق');
  const why = reasonText(last.error);
  if (last.status === 'skipped') {
    if (why) return t('push.state.skipped_why', 'لم يُرسل: {why}', { why });
    return last.error ? t('push.state.skipped_raw', 'لم يُرسل ({why})', { why: last.error }) : t('push.state.skipped', 'لم يُرسل');
  }
  if (last.status === 'gone') return t('push.state.gone', 'تعذّر الإرسال: انتهى الاشتراك عند خدمة الإشعارات');
  if (why) return t('push.state.failed_why', 'تعذّر الإرسال: {why}', { why });
  if (last.code !== null) return t('push.state.failed_code', 'تعذّر الإرسال (الرمز {code})', { code: last.code });
  return last.error ? t('push.state.failed_raw', 'تعذّر الإرسال ({why})', { why: last.error }) : t('push.state.failed', 'تعذّر الإرسال');
}

/** سطر آخر إشعار: خلاصة يومه أو تجربة لحظتها، ثمّ حاله. */
export function lastLine(last: PushLast): string {
  const what =
    last.kind === 'test'
      ? last.at !== null
        ? t('push.last.test_at', 'تجربة {moment}', { moment: fmtMoment(last.at) })
        : t('push.last.test', 'تجربة')
      : last.on !== null
        ? t('push.last.evening_on', 'خلاصة يوم {day}', { day: fmtDay(last.on) })
        : t('push.last.evening', 'خلاصة المساء');
  return t('push.last', 'آخر إشعار: {what}، {state}.', { what, state: lastState(last) });
}

/** «يمكن إرسال تجربة أخرى بعد …» بصيغة المعدود. */
export function waitText(seconds: number): string {
  if (seconds === 1) return t('push.wait.one', 'يمكن إرسال تجربة أخرى بعد ثانية واحدة.');
  if (seconds === 2) return t('push.wait.two', 'يمكن إرسال تجربة أخرى بعد ثانيتين.');
  const form = countForm(seconds);
  if (form === 'few') return t('push.wait.few', 'يمكن إرسال تجربة أخرى بعد {n} ثوانٍ.', { n: seconds });
  if (form === 'many') return t('push.wait.many', 'يمكن إرسال تجربة أخرى بعد {n} ثانيةً.', { n: seconds });
  return t('push.wait.hundreds', 'يمكن إرسال تجربة أخرى بعد {n} ثانية.', { n: seconds });
}

function Frame({ children }: { children: ReactNode }) {
  return (
    <section className="card flex flex-col gap-3 p-4" data-action="evening-push">
      <h2 className="font-semibold">{t('push.title', 'إشعار المساء على هذا الهاتف')}</h2>
      {children}
    </section>
  );
}

function Line({ action, children, muted = false }: { action: string; children: ReactNode; muted?: boolean }) {
  return (
    <p className={muted ? 'text-sm text-ink-muted' : undefined} data-action={action}>
      {children}
    </p>
  );
}

export function EveningPushCard() {
  const session = useSession();
  const userId = session.status === 'ready' ? session.workspace.userId : null;
  const orgId = session.status === 'ready' ? session.workspace.orgId : null;
  const online = useStore(onlineStore);
  const [support] = useState<PushSupport>(pushSupport);
  // undefined: يُبحث عن عامل التطبيق؛ null: لا عامل.
  const [registration, setRegistration] = useState<ServiceWorkerRegistration | null | undefined>(undefined);
  const [subscription, setSubscription] = useState<PushSubscription | null>(null);
  const [read, setRead] = useState<Read>({ kind: 'reading' });
  const [permission, setPermission] = useState(notificationPermission);
  const [busy, setBusy] = useState<Busy>(null);
  const [wait, setWait] = useState(0);
  // عدّاد القراءات: جوابٌ أقدم من آخر قراءة بدأت لا يكتب فوقها.
  const reads = useRef(0);
  const latest = useRef({ registration, read, busy });
  useEffect(() => {
    latest.current = { registration, read, busy };
  });

  /** يقرأ اشتراك المتصفّح وحال الخادم، ويجدّد حين renewing؛ ويرجع الحال المعروض أو null حين فشل أو سبقته قراءة أحدث. */
  const load = useCallback(
    async (found: ServiceWorkerRegistration, renewing: boolean): Promise<PushStatus | null> => {
      reads.current += 1;
      const mine = reads.current;
      let device = await currentSubscription(found);
      let status: PushStatus;
      try {
        status = await pushStatus(device?.endpoint ?? null);
        if (renewing && userId && orgId && notificationPermission() === 'granted') {
          const renewed = await renew(found, device, status, userId, orgId);
          const now = await currentSubscription(found);
          if (renewed) status = renewed;
          else if (now?.endpoint !== device?.endpoint) status = await pushStatus(now?.endpoint ?? null);
          device = now;
        }
      } catch (error) { // swallow-ok: الفشل يُعرض في البطاقة («تعذّرت قراءة حال الإشعار» و«أعد المحاولة»)، وnull للمنادي يعني «لا حال جديد»
        if (mine === reads.current) {
          setSubscription(device);
          setPermission(notificationPermission());
          setRead({ kind: 'failed', error });
        }
        return null;
      }
      if (mine !== reads.current) return null;
      setSubscription(device);
      setPermission(notificationPermission());
      setRead({ kind: 'read', status });
      setWait(status.testWait);
      return status;
    },
    [userId, orgId],
  );

  useEffect(() => {
    if (support !== 'ok') return;
    let live = true;
    void findRegistration().then((found) => {
      if (!live) return;
      setRegistration(found);
      if (found) void load(found, true);
    });
    return () => {
      live = false;
    };
  }, [support, load]);

  // عاد الاتّصال بعد قراءة فشلت: تُعاد مرّة.
  useEffect(() => {
    if (!online) return;
    const { registration: found, read: now } = latest.current;
    if (found && now.kind === 'failed') void load(found, false);
  }, [online, load]);

  // العودة إلى الصفحة (من إعدادات الموقع بعد السماح، أو بعد رؤية التجربة): الإذن والحال من جديد.
  useEffect(() => {
    if (support !== 'ok') return;
    const onVisible = () => {
      if (document.visibilityState !== 'visible') return;
      setPermission(notificationPermission());
      const { registration: found, busy: working } = latest.current;
      if (found && working === null) void load(found, false);
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => document.removeEventListener('visibilitychange', onVisible);
  }, [support, load]);

  // انتظار التجربة التالية يُعدّ تنازليّاً.
  const waiting = wait > 0;
  useEffect(() => {
    if (!waiting) return;
    const timer = setInterval(() => setWait((left) => Math.max(0, left - 1)), 1_000);
    return () => clearInterval(timer);
  }, [waiting]);

  const status = read.kind === 'read' ? read.status : null;

  const enable = async () => {
    const key = status?.key ?? null;
    if (!registration || key === null || busy !== null || !userId || !orgId) return;
    setBusy('enable');
    try {
      // الإذن أوّلاً وفي الضغطة نفسها: سفاري لا يطلبه إلّا من فعل المستخدم.
      if (notificationPermission() !== 'granted') {
        const answer = await Notification.requestPermission();
        setPermission(answer);
        if (answer !== 'granted') {
          if (answer === 'default') toast({ tone: 'warning', title: t('push.enable.dismissed', 'لم يُسمح بالإشعارات، فلم يُفعَّل شيء.') });
          return;
        }
      }
      let device: PushSubscription;
      try {
        device = await subscribeWith(registration, key, subscription);
      } catch {
        // اشتراكٌ قائم لم تعرفه البطاقة (بمفتاح آخر): يُقرأ ثمّ يُعاد مرّة.
        try {
          device = await subscribeWith(registration, key, await currentSubscription(registration));
        } catch (again) {
          setSubscription(await currentSubscription(registration));
          toast({ tone: 'danger', title: t('push.enable.browser', 'تعذّر الاشتراك في خدمة الإشعارات على هذا المتصفّح.'), detail: browserReason(again) });
          return;
        }
      }
      setSubscription(device);
      const keys = deviceKeys(device);
      if (!keys) {
        toast({ tone: 'danger', title: t('push.enable.browser', 'تعذّر الاشتراك في خدمة الإشعارات على هذا المتصفّح.'), detail: t('push.enable.no_keys', 'لم يُعطِ المتصفّح مفاتيح الاشتراك.') });
        return;
      }
      try {
        const next = await pushSubscribe(keys, key);
        writeMark(userId, orgId);
        reads.current += 1;
        setRead({ kind: 'read', status: next });
        setWait(next.testWait);
        toast({ tone: 'success', title: t('push.enable.done', 'فُعِّل إشعار المساء على هذا الهاتف.'), detail: t('push.enable.done_detail', 'جرّبه الآن بـ«أرسل تجربة».') });
      } catch (error) {
        refused(error, keys.endpoint);
        // نقطةٌ أو مفاتيح لا يقبلها الخادم: اشتراك المتصفّح لا ينفع، فيُلغى (والضغطة التالية تشترك من جديد).
        if (error instanceof RejectedError && (error.code === 'push_bad_endpoint' || error.code === 'push_bad_keys')) {
          await device.unsubscribe().catch(() => false);
        }
        await load(registration, false);
      }
    } finally {
      setBusy(null);
    }
  };

  const sendTest = async () => {
    if (!registration || !subscription || busy !== null) return;
    const endpoint = subscription.endpoint;
    setBusy('test');
    try {
      try {
        await pushTest(endpoint);
      } catch (error) {
        refused(error, endpoint);
        await load(registration, false);
        return;
      }
      let run: PushRun | null = null;
      try {
        run = await runEveningPush();
      } catch {
        run = null;
      }
      const after = await load(registration, false);
      // الرسالة من صفّ التجربة كما قرأه الخادم بعد المُرسِل، لا من جوابه وحده: جوابٌ ضاع (مهلة 30 ثانية أو انقطاع) والتجربة وصلت، أو مُرسِلٌ عمل والتجربة
      // ما زالت تنتظر (مراجعة 0045 UI-4). «لم يعمل» حين تبقى التجربة مستحقّةً ولم يجب المُرسِل بنجاح وحده.
      const last = after?.last ?? null;
      const test = last?.kind === 'test' ? last : null;
      if (test?.status === 'sent') {
        toast({ tone: 'success', title: t('push.test.sent', 'وصلت التجربة إلى خدمة الإشعارات، ويظهر الإشعار على هذا الهاتف عادةً خلال ثوانٍ.') });
      } else if (test !== null && test.status !== 'due' && test.status !== 'claimed') {
        toast({ tone: 'warning', title: lastState(test) });
      } else if (test?.status === 'due' && (run === null || !run.ok)) {
        toast({
          tone: 'warning',
          title: t('push.test.no_run', 'لم يعمل مُرسِل الإشعارات الآن، فقد لا تصل التجربة. أعد المحاولة بعد دقيقة.'),
          detail: run?.error ? t('push.test.run_error', 'الرمز: {code}', { code: run.error }) : undefined,
        });
      } else {
        toast({ tone: 'info', title: t('push.test.unknown', 'لم تُعرف نتيجة التجربة بعد. إن لم يظهر الإشعار خلال دقيقة فأعد المحاولة.') });
      }
    } finally {
      setBusy(null);
    }
  };

  const stop = async () => {
    if (!registration || !subscription || busy !== null) return;
    const device = subscription;
    setBusy('stop');
    try {
      const next = await pushUnsubscribe(device.endpoint);
      await device.unsubscribe().catch(() => false);
      clearMark();
      reads.current += 1;
      setSubscription(null);
      setRead({ kind: 'read', status: next });
      toast({ tone: 'success', title: t('push.stop.done', 'أُوقف إشعار المساء على هذا الهاتف.') });
    } catch (error) {
      refused(error, device.endpoint);
    } finally {
      setBusy(null);
    }
  };

  if (support === 'unsupported') {
    return (
      <Frame>
        <Line action="push-text">{t('push.unsupported', 'هذا المتصفّح لا يستقبل الإشعارات.')}</Line>
      </Frame>
    );
  }
  if (support === 'ios-home') {
    return (
      <Frame>
        <Line action="push-text">
          {t('push.ios_home', 'على الآيفون: أضف التطبيق إلى الشاشة الرئيسية (زرّ المشاركة ثمّ «إضافة إلى الشاشة الرئيسية»)، وافتحه من هناك، ثمّ فعّل الإشعار. يحتاج ذلك iOS 16.4 أو أحدث.')}
        </Line>
      </Frame>
    );
  }
  if (registration === null) {
    return (
      <Frame>
        <Line action="push-text">{t('push.no_worker', 'لم يجهز التطبيق على هذا الجهاز لاستقبال الإشعارات بعد. أعد فتح الصفحة بعد قليل.')}</Line>
      </Frame>
    );
  }

  const offline = !online ? (
    <Line action="push-offline" muted>
      {t('push.offline', 'يحتاج الاتّصال بالخادم.')}
    </Line>
  ) : null;

  if (registration === undefined || read.kind === 'reading') {
    return (
      <Frame>
        <Line action="push-text" muted>
          {t('push.reading', 'جارٍ قراءة حال الإشعار على هذا الهاتف…')}
        </Line>
      </Frame>
    );
  }
  if (read.kind === 'failed') {
    const described = describeError(read.error, 'read');
    return (
      <Frame>
        <Line action="push-text">{t('push.read_failed', 'تعذّرت قراءة حال الإشعار: {why}.', { why: described.title })}</Line>
        {offline}
        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" disabled={!online} onClick={() => void load(registration, false)} data-action="push-retry">
            {t('push.retry', 'أعد المحاولة')}
          </Button>
        </div>
      </Frame>
    );
  }

  const current = read.status;
  if (current.key === null) {
    return (
      <Frame>
        <Line action="push-text">{t('push.not_ready', 'لم يُهيَّأ إشعار المساء على الخادم بعد.')}</Line>
      </Frame>
    );
  }

  const on = current.state === 'on' && subscription !== null;
  const stopButton = (
    <Button variant="ghost" busy={busy === 'stop'} disabled={!online || busy !== null} onClick={() => void stop()} data-action="push-stop">
      {busy === 'stop' ? t('push.stopping', 'جارٍ الإيقاف…') : t('push.stop', 'أوقفه')}
    </Button>
  );

  if (permission === 'denied') {
    return (
      <Frame>
        <Line action="push-text">{t('push.denied', 'الإشعارات ممنوعة لهذا الموقع في هذا المتصفّح. اسمح بها من إعدادات الموقع ثمّ عد إلى هنا.')}</Line>
        {offline}
        {on ? <div className="flex flex-wrap gap-2">{stopButton}</div> : null}
      </Frame>
    );
  }

  if (on && permission === 'granted') {
    return (
      <Frame>
        <Line action="push-text">
          {current.since !== null
            ? t('push.on_since', 'مفعَّل على هذا الهاتف منذ {day}.', { day: fmtDay(localDay(new Date(current.since))) })
            : t('push.on', 'مفعَّل على هذا الهاتف.')}
        </Line>
        {current.last ? (
          <Line action="push-last" muted>
            {lastLine(current.last)}
          </Line>
        ) : null}
        {waiting ? (
          <Line action="push-wait" muted>
            {waitText(wait)}
          </Line>
        ) : null}
        {offline}
        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" busy={busy === 'test'} disabled={!online || busy !== null || waiting} onClick={() => void sendTest()} data-action="push-test">
            {busy === 'test' ? t('push.testing', 'جارٍ الإرسال…') : t('push.test', 'أرسل تجربة')}
          </Button>
          {stopButton}
        </div>
      </Frame>
    );
  }

  return (
    <Frame>
      <Line action="push-text">
        {t('push.about', 'يصلك كلّ مساء نحو الثامنة: خلاصة يوم القاعات (الهلاكات والعلف والغاز والبيض، والقاعات التي لم تُسجَّل هلاكاتها) ولقاحات الغد، بلا مبالغ. والضغط عليه يفتح تقرير يومه.')}
      </Line>
      {current.state === 'taken' ? (
        <Line action="push-taken" muted>
          {current.sameUser
            ? t('push.taken_mine', 'هذا الهاتف يستقبل الآن إشعار المساء لحسابك في منشأةٍ أخرى. فعّله هنا ليصير لهذه المنشأة، أو أوقفه فلا يستقبله هذا الهاتف.')
            : t('push.taken', 'هذا الهاتف يستقبل الآن إشعار المساء لحسابٍ آخر. فعّله هنا ليصير لحسابك، أو أوقفه فلا يستقبله هذا الهاتف.')}
        </Line>
      ) : null}
      {offline}
      <div className="flex flex-wrap gap-2">
        <Button busy={busy === 'enable'} disabled={!online || busy !== null || !userId} onClick={() => void enable()} data-action="push-enable">
          {busy === 'enable' ? t('push.enabling', 'جارٍ التفعيل…') : t('push.enable', 'فعّله على هذا الهاتف')}
        </Button>
        {/* هاتفٌ يستقبل خلاصة حسابٍ آخر (انتهت جلسته ولم يمرّ بزرّ الخروج): «أوقفه» يطويه في الخادم ويُلغي اشتراك المتصفّح، مراجعة 0045 UI-1. */}
        {current.state === 'taken' && subscription !== null ? stopButton : null}
      </div>
    </Frame>
  );
}
