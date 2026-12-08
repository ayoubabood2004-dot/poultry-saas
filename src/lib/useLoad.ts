import { useCallback, useEffect, useRef, useState } from 'react';
import { freshly } from './keptOwner';

// قراءة ينبني عليها قرار: الفاشل مو فارغ. data تبقى null لحد قراءة ناجحة كاملة،
// والشاشة تعرض «ماكو» بس بعدها، وعلى الفشل LoadFailed بزرّ «أعد المحاولة».
// ونسخ القراءة على الجهاز (المرحلة ٣ «ن»): أوّل قراءة للمفتاح تُعرض فيها نسخة الجهاز إن تعذّر الخادم، أمّا retry (بعد كتابة: نتيجة مجهولة أو رفضٌ
// بتغيّر أو «هل انكتب؟»، و«أعد المحاولة») وما تطلبه الصفحة fresh (القراءة من جديد بعد كتابة بمفتاح عدّاد) فمن الخادم وحده: قراءة يُبنى عليها حكم كتابة.

export interface LoadState<T> {
  data: T | null;
  error: unknown;
  loading: boolean;
  retry: () => void;
}

/**
 * load لازم تكون ثابتة (دالّة من lib/repo مو سهم جديد بكل رسم)، وkey يبدّل القراءة لما يتغيّر. fresh: هذه القراءة بعد كتابة (عدّادٌ في المفتاح)، فلا
 * تُعرض فيها نسخة الجهاز.
 */
export function useLoad<T>(load: () => Promise<T>, key = '', fresh = false): LoadState<T> {
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState<{ token: string; data: T | null; error: unknown } | null>(null);
  const token = `${key}#${attempt}`;
  const seen = useRef(attempt);

  useEffect(() => {
    let cancelled = false;
    // retry منذ آخر قراءة: من الخادم وحده.
    const again = seen.current !== attempt;
    seen.current = attempt;
    (again || fresh ? freshly(load) : load()).then(
      (data) => {
        if (!cancelled) setResult({ token, data, error: null });
      },
      (error: unknown) => {
        if (!cancelled) setResult({ token, data: null, error });
      },
    );
    return () => {
      cancelled = true;
    };
  }, [load, token, attempt, fresh]);

  const retry = useCallback(() => setAttempt((n) => n + 1), []);
  const current = result?.token === token ? result : null;
  return { data: current?.data ?? null, error: current?.error ?? null, loading: current === null, retry };
}
