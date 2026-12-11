// «إشعار المساء» (0045، عقد docs/plans/0045/contract-0045.md «الشاشات»): عاملٌ إضافيّ يحمّله sw.js المولَّد بـworkbox.importScripts
// (vite.config.ts)، نصّاً كلاسيكيّاً داخل دالّة فلا يصطدم اسمٌ فيه بأسماء sw.js.
// push: حمولة الخادم {v, title, body, url, tag, on} إشعارٌ من اليمين بالعربية. والحمولة التالفة أو الفارغة إشعارٌ عامّ لا لا شيء: الاشتراك
// userVisibleOnly، فكلّ دفعة تُظهر إشعاراً، وإلّا أظهر المتصفّح إشعاره هو.
// notificationclick: يُغلق الإشعار، والرابط مسارٌ من الأصل نفسه وحده («/…» لا «//…»)، وإلّا «/». نافذة التطبيق القائمة تُركَّز ويُرسل إليها
// {type: 'poultry-open', url} فيوجّهها موجّه التطبيق (src/components/shell/notificationOpen.ts) بلا إعادة تحميل تمسح ما لم يُحفظ؛ وبلا نافذة تُفتح واحدة على الرابط.
(function () {
  'use strict';

  const OPEN = 'poultry-open';
  const HOME = '/halls/day';
  const ICON = '/pwa-192x192.png';
  const GENERIC = { title: 'نظام الدواجن', body: 'وصل إشعار جديد. اضغط لفتح تقرير القاعات اليوميّ.', url: HOME, tag: 'poultry' };

  /** نصّ غير فارغ مقصوص إلى حدّه، وإلّا null. */
  function text(value, max) {
    return typeof value === 'string' && value.trim() !== '' ? value.slice(0, max) : null;
  }

  /** الحمولة كما يبنيها الخادم، أو العامّ حين تتلف (لا بيانات، أو JSON غير صالح، أو بلا عنوان). */
  function payload(event) {
    let data;
    try {
      data = event.data ? event.data.json() : null;
    } catch {
      data = null;
    }
    if (!data || typeof data !== 'object' || Array.isArray(data)) return GENERIC;
    const title = text(data.title, 200);
    if (title === null) return GENERIC;
    return { title, body: text(data.body, 2000) || '', url: text(data.url, 1000) || HOME, tag: text(data.tag, 100) || GENERIC.tag };
  }

  const LOCAL = /^\/(?![/\\])/;

  /**
   * مسارٌ من الأصل نفسه وحده: يبدأ بـ«/» لا «//» ولا «/\»، وأصله بعد الحلّ أصل العامل، ومساره المقروء كذلك (النقاط تُحلّ: «/..//مضيف/…» يُقرأ
   * «//مضيف/…» فيفتحه openWindow لأصلٍ آخر، مراجعة 0045 UI-3)؛ وكلّ ما سواه «/».
   */
  function samePath(url) {
    if (typeof url !== 'string' || !LOCAL.test(url)) return '/';
    try {
      const target = new URL(url, self.location.origin);
      const path = target.pathname + target.search + target.hash;
      return target.origin === self.location.origin && LOCAL.test(path) ? path : '/';
    } catch {
      return '/';
    }
  }

  self.addEventListener('push', (event) => {
    const note = payload(event);
    event.waitUntil(
      self.registration.showNotification(note.title, {
        body: note.body,
        dir: 'rtl',
        lang: 'ar',
        icon: ICON,
        tag: note.tag,
        // الوسم نفسه (تجربة ثانية) يستبدل السابق، وrenotify يُسمعه من جديد بدل أن يُستبدل بصمت.
        renotify: true,
        data: { url: note.url },
      }),
    );
  });

  /** نافذة التطبيق المركَّزة أو الظاهرة أو أيّ نافذة له: تُركَّز وتُوجَّه برسالة؛ وبلا نافذة تُفتح واحدة. */
  async function open(url) {
    const windows = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    const app = windows.find((client) => client.focused) || windows.find((client) => client.visibilityState === 'visible') || windows[0];
    if (app) {
      try {
        await app.focus();
      } catch {
        // تعذّر التركيز: النافذة في مكانها، والرسالة تفتح الصفحة فيها.
      }
      app.postMessage({ type: OPEN, url });
      return;
    }
    if (self.clients.openWindow) await self.clients.openWindow(url);
  }

  self.addEventListener('notificationclick', (event) => {
    event.notification.close();
    const data = event.notification.data;
    event.waitUntil(open(samePath(data && typeof data === 'object' ? data.url : null)));
  });
})();
