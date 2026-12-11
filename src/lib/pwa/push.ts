import { localDay, type Day } from '../../domain/dates';
import { pushUnsubscribe, type DeviceKeys } from '../repo/push';
import { detectPlatform, isStandalone } from './install';

// «إشعار المساء» (0045، عقد docs/plans/0045/contract-0045.md «الشاشات»): أدوات المتصفّح لبطاقة التقرير اليوميّ وللخروج. الدعم (عامل الخدمة
// وPushManager وNotification)، والآيفون خارج الشاشة الرئيسية (Safari لا يعرض PushManager إلّا للتطبيق المضاف إليها، iOS 16.4 فما بعده)، والاشتراك
// الحاليّ ومفتاحاه بـbase64url بلا حشو (شكل push_subscribe)، والاشتراك بمفتاح الخادم (ومفتاحٌ غيره يُلغى أوّلاً)، وعلامة «فعّله هذا المستخدم هنا
// اليوم» على الجهاز. ويستوردها زرّ الخروج كسولاً (releasePushHere)، فلا تدخل مسار الجلسة ولا تستورد repo إلّا ملفّها الكسول.

export type PushSupport = 'ok' | 'unsupported' | 'ios-home';

/** آيفون أو آيباد خارج الشاشة الرئيسية ← ios-home؛ ولا عامل خدمة أو PushManager أو Notification ← unsupported. */
export function pushSupport(): PushSupport {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') return 'unsupported';
  const platform = detectPlatform();
  if ((platform === 'ios-safari' || platform === 'ios-chrome' || platform === 'ios-other') && !isStandalone()) return 'ios-home';
  if (!('serviceWorker' in navigator) || !navigator.serviceWorker || !('PushManager' in window) || !('Notification' in window)) return 'unsupported';
  return 'ok';
}

/** إذن الإشعارات الآن، أو null بلا Notification. */
export function notificationPermission(): NotificationPermission | null {
  try {
    return typeof Notification === 'undefined' ? null : Notification.permission;
  } catch { // swallow-ok: لا Notification أو رماه المتصفّح: الإذن غير معروف، والبطاقة تقول «لا يستقبل الإشعارات»
    return null;
  }
}

const later = <T>(ms: number, value: T): Promise<T> => new Promise((resolve) => setTimeout(() => resolve(value), ms));

/** تسجيل عامل التطبيق: القائم بعامل فعّال، أو حين يجهز خلال wait؛ وnull حين لا عامل (خادم التطوير، أو منعه المتصفّح). لا يرمي. */
export async function findRegistration(wait = 10_000): Promise<ServiceWorkerRegistration | null> {
  try {
    const found = await navigator.serviceWorker.getRegistration();
    if (found?.active) return found;
    return await Promise.race([navigator.serviceWorker.ready, later<ServiceWorkerRegistration | null>(wait, null)]);
  } catch { // swallow-ok: لا عامل (منعه المتصفّح أو نافذة خاصّة): البطاقة تقول إنّ التطبيق لم يجهز
    return null;
  }
}

/** اشتراك هذا المتصفّح الآن، أو null (ولا يرمي). */
export async function currentSubscription(registration: ServiceWorkerRegistration): Promise<PushSubscription | null> {
  try {
    return await registration.pushManager.getSubscription();
  } catch { // swallow-ok: تعذّرت قراءة الاشتراك: يُعدّ بلا اشتراك، والتفعيل يشترك من جديد
    return null;
  }
}

/** بايتات ← base64url بلا حشو. */
export function base64url(buffer: ArrayBuffer | null | undefined): string {
  if (!buffer) return '';
  const bytes = new Uint8Array(buffer);
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/u, '');
}

/** مفتاح base64url (أو base64 بحشو) ← بايتات لـapplicationServerKey. يرمي على نصّ غير صالح. */
export function keyBytes(key: string): Uint8Array {
  const plain = key.replace(/-/g, '+').replace(/_/g, '/').replace(/=+$/u, '');
  const binary = atob(plain + '='.repeat((4 - (plain.length % 4)) % 4));
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

/** المفتاح بشكل واحد للمقارنة (base64url بلا حشو). */
const sameShape = (key: string): string => key.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/u, '');

/** هل اشترك المتصفّح بهذا المفتاح؟ null حين لا يقول المتصفّح بأيّ مفتاح اشترك (فلا يُعاد الاشتراك على الظنّ). */
export function subscribedWith(subscription: PushSubscription, key: string): boolean | null {
  const own = subscription.options?.applicationServerKey;
  if (!own) return null;
  return base64url(own) === sameShape(key);
}

/** النقطة والمفتاحان كما يطلبها push_subscribe، أو null حين ينقص منها شيء. */
export function deviceKeys(subscription: PushSubscription): DeviceKeys | null {
  const p256dh = base64url(subscription.getKey('p256dh'));
  const auth = base64url(subscription.getKey('auth'));
  if (!subscription.endpoint || !p256dh || !auth) return null;
  return { endpoint: subscription.endpoint, p256dh, auth };
}

/** اشتراكٌ بمفتاح الخادم: القائم إن كان به (أو لا يُعرف مفتاحه)، وإلّا يُلغى القائم ثمّ يُشترك من جديد. */
export async function subscribeWith(registration: ServiceWorkerRegistration, key: string, current: PushSubscription | null): Promise<PushSubscription> {
  if (current && subscribedWith(current, key) !== false) return current;
  if (current) await current.unsubscribe().catch(() => false);
  return registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(key) });
}

/** اشتراكٌ جديد بمفتاح الخادم (اشتراكٌ أُوقف في الخادم: نقطة جديدة بدل إحياء ما قد يكون ميّتاً عند خدمة الإشعارات). */
export async function resubscribe(registration: ServiceWorkerRegistration, key: string, current: PushSubscription | null): Promise<PushSubscription> {
  if (current) await current.unsubscribe().catch(() => false);
  return registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(key) });
}

// علامة الجهاز: من فعّله هنا (المستخدم والمنشأة) وآخر يوم جُدّد فيه، فالتجديد عند فتح البطاقة مرّة في اليوم، ولا يُحيا تلقائيّاً إلّا لصاحبه في
// منشأته. التخزين قد يُمنع أو يُمسح (نافذة خاصّة): بلا علامة يُقرأ الحال من الخادم كما هو.
const MARK_KEY = 'poultry.push.mark';

export interface PushMark {
  user: string;
  org: string;
  day: Day;
}

export function readMark(): PushMark | null {
  try {
    const raw = window.localStorage.getItem(MARK_KEY);
    const value: unknown = raw ? JSON.parse(raw) : null;
    if (!value || typeof value !== 'object') return null;
    const { user, org, day } = value as Record<string, unknown>;
    return typeof user === 'string' && typeof org === 'string' && typeof day === 'string' ? { user, org, day } : null;
  } catch { // swallow-ok: تخزين ممنوع أو علامة تالفة: بلا علامة يُقرأ الحال من الخادم كما هو
    return null;
  }
}

export function writeMark(user: string, org: string): void {
  try {
    window.localStorage.setItem(MARK_KEY, JSON.stringify({ user, org, day: localDay() }));
  } catch {
    // لا تخزين: التجديد يُعاد عند كلّ فتح، ولا ضرر.
  }
}

export function clearMark(): void {
  try {
    window.localStorage.removeItem(MARK_KEY);
  } catch {
    // لا تخزين: لا علامة أصلاً.
  }
}

/** مهلة push_unsubscribe عند الخروج: محاولةٌ لا توقف الخروج. */
export const RELEASE_MS = 2_500;
/** مهلة نداءات المتصفّح المحلّية عند الخروج (التسجيل والاشتراك وإلغاؤه). */
const LOCAL_MS = 1_000;

/** لهذا الجهاز اشتراك إشعارات الآن؟ (سطر نافذة الخروج.) لا يرمي ولا ينتظر عاملاً لم يجهز. */
export async function hasPushHere(): Promise<boolean> {
  try {
    if (pushSupport() !== 'ok') return false;
    const registration = await navigator.serviceWorker.getRegistration();
    return Boolean(registration && (await currentSubscription(registration)));
  } catch {
    return false;
  }
}

/** إشعارات التطبيق الظاهرة في الشريط تُغلق: خلاصة من خرج لا تبقى فيه بعده (مراجعة 0045 UI-2). لا يرمي. */
async function closeShown(registration: ServiceWorkerRegistration): Promise<void> {
  try {
    const shown = await Promise.race([registration.getNotifications(), later<Notification[]>(LOCAL_MS, [])]);
    for (const note of shown) note.close();
  } catch { // swallow-ok: متصفّح بلا getNotifications أو رماه: الإشعار الظاهر يبقى حتى يُزاح، والاشتراك يُلغى بعده بكلّ حال
    // لا شيء
  }
}

/**
 * إطلاق هذا الجهاز: تُمسح العلامة (فلا يعود الاشتراك تلقائيّاً)، وتُغلق إشعاراته الظاهرة، ويُلغى اشتراك المتصفّح (نقطته ميّتة بعده، فيطويها الخادم
 * gone عند أوّل إرسال)، ثمّ push_unsubscribe بمهلة RELEASE_MS حين server. الجهاز أوّلاً: لا يحتاج الشبكة، فيتمّ ولو انقطعت أو قطع سقفُ الزرّ انتظارَ
 * الخادم، ولا يصل الهاتفَ إرسالٌ حجزه المُرسِل قبل أن يطوي الخادم الصفّ. لا يرمي، وبلا اشتراك يرجع none بلا نداء.
 */
async function release(server: boolean): Promise<'released' | 'none'> {
  clearMark();
  try {
    if (pushSupport() !== 'ok') return 'none';
    const registration = await Promise.race([navigator.serviceWorker.getRegistration(), later(LOCAL_MS, undefined)]);
    if (!registration) return 'none';
    const [subscription] = await Promise.all([Promise.race([currentSubscription(registration), later(LOCAL_MS, null)]), closeShown(registration)]);
    if (!subscription) return 'none';
    const endpoint = subscription.endpoint;
    await Promise.race([subscription.unsubscribe().catch(() => false), later(LOCAL_MS, false)]);
    if (server) await Promise.race([pushUnsubscribe(endpoint).catch(() => null), later(RELEASE_MS, null)]); // swallow-ok: الخروج لا ينتظر الخادم، ونقطة المتصفّح أُلغيت قبله فيطويها الخادم gone
    return 'released';
  } catch {
    return 'none';
  }
}

/** قبل الخروج بالزرّ (والجلسة قائمة): الجهاز ثمّ push_unsubscribe، فهاتفٌ مشترك لا يحمل خلاصة من خرج. */
export function releasePushHere(): Promise<'released' | 'none'> {
  return release(true);
}

/**
 * الجهاز بلا جلسة وصل إليها بغير زرّ الخروج (أنهى الخادم الجلسة، أو انتهت، مراجعة 0045 UI-1): الجهاز وحده، فلا جلسة لنداء الخادم، ونقطته
 * الميّتة يطويها الخادم gone (أو session_ended) عند أوّل إرسال.
 */
export function releasePushLocally(): Promise<'released' | 'none'> {
  return release(false);
}
