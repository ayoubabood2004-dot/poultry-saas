import { useEffect } from 'react';
import { quietly } from './recovery';

// «إشعار المساء» (0045، مراجعة UI-1): صفحة الدخول تعني أنّ هذا الجهاز بلا جلسة، وقد يصلها بغير زرّ الخروج (غيّر صاحب الحساب كلمة سرّه، أو خرج
// من كلّ الأجهزة، أو انتهت الجلسة)، فيبقى الهاتف يستقبل خلاصة من خرج ويرى من يدخل بعده «لحسابٍ آخر». عند رسمها يُطلق الجهاز محلّيّاً (العلامة
// والإشعارات الظاهرة واشتراك المتصفّح؛ releasePushLocally). باستيراد كسول هادئ: صفحة الدخول خارج مسار الإقلاع، وفشل الحزمة بلا نت لا يبدأ التعافي.

export function useReleasePushSignedOut(): void {
  useEffect(() => {
    void quietly(() => import('./push')).then(
      (push) => push.releasePushLocally(),
      () => 'none',
    );
  }, []);
}
