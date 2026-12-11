import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { t } from '../../lib/i18n';
import { isWindowDirty } from '../../lib/pwa/dirty';
import { toast } from '../ui/Toast';

// الضغط على «إشعار المساء» (0045، عقد docs/plans/0045/contract-0045.md «الشاشات»): عامل الخدمة (public/push-sw.js) يركّز نافذة التطبيق القائمة
// ويرسل إليها {type: 'poultry-open', url}، فتوجّهها هنا بموجّه التطبيق بلا إعادة تحميل. المسار من الأصل نفسه وحده («/…» لا «//…» ولا «/\…»، وأصله
// بعد قراءته عنواناً أصل النافذة: «/» ثمّ tab ثمّ «/…» تقرؤه العناوين «//…»)، وما سواه يُترك. ونافذةٌ فيها ما لم يُحفظ لا تُوجَّه (التوجيه يمسح
// النموذج): تبقى كما هي وتقول لماذا. يناديه الشريط السفليّ (حزمته الكسولة تُرسم دائماً في القشرة وخطافاته قبل أيّ رجوع)، فلا يكبر الإقلاع؛ وبلا
// قشرة (قبل الدخول) يكفي أنّ النافذة رُكّزت.

export const OPEN_MESSAGE = 'poultry-open';

const LOCAL = /^\/(?![/\\])/u;

/**
 * المسار الذي تطلبه رسالة الفتح (بعد قراءته عنواناً)، أو null لغير رسالتنا أو لمسارٍ من خارج الأصل. والمسار المقروء يُفحص كالنصّ: النقاط تُحلّ،
 * فـ«/..//مضيف/…» مساره المقروء «//مضيف/…» (مراجعة 0045 UI-3).
 */
export function openPath(data: unknown, origin: string = window.location.origin): string | null {
  if (!data || typeof data !== 'object') return null;
  const { type, url } = data as { type?: unknown; url?: unknown };
  if (type !== OPEN_MESSAGE || typeof url !== 'string' || !LOCAL.test(url)) return null;
  try {
    const target = new URL(url, origin);
    const path = target.pathname + target.search + target.hash;
    return target.origin === origin && LOCAL.test(path) ? path : null;
  } catch { // swallow-ok: رابطٌ لا يُقرأ عنواناً لا يُفتح، والنافذة كما هي
    return null;
  }
}

export function useNotificationOpen(): void {
  const navigate = useNavigate();
  useEffect(() => {
    const worker = typeof navigator === 'undefined' ? undefined : navigator.serviceWorker;
    if (!worker) return;
    const onMessage = (event: MessageEvent) => {
      const path = openPath(event.data);
      if (path === null) return;
      if (isWindowDirty()) {
        toast({ tone: 'warning', title: t('push.open.dirty', 'في هذه النافذة ما لم يُحفظ، فلم يُفتح تقرير الإشعار. احفظ أو ألغِ، ثمّ افتح «تقرير القاعات اليومي» من «التقارير».') });
        return;
      }
      navigate(path);
    };
    worker.addEventListener('message', onMessage);
    return () => worker.removeEventListener('message', onMessage);
  }, [navigate]);
}
