import { useCallback, useEffect, useRef, useState } from 'react';
import { loading, released, type Run } from './keptOwner';

// قراءة ينبني عليها قرار: الفاشل مو فارغ. data تبقى null لحد قراءة ناجحة كاملة،
// والشاشة تعرض «ماكو» بس بعدها، وعلى الفشل LoadFailed بزرّ «أعد المحاولة».
// ونسخ القراءة على الجهاز (المرحلة ٣ «ن»): أوّل قراءة للمفتاح تُعرض فيها نسخة الجهاز إن تعذّر الخادم، أمّا retry (بعد كتابة: نتيجة مجهولة أو رفضٌ
// بتغيّر أو «هل انكتب؟»، و«أعد المحاولة») وما تطلبه الصفحة fresh (القراءة من جديد بعد كتابة بمفتاح عدّاد) فمن الخادم وحده: قراءة يُبنى عليها حكم كتابة.
// وكلّ محاولة (Run في keptOwner) تحمل قراءاتها التي تبدؤها load() متزامنةً، فالنسخة التي عرضتها مربوطةٌ بهذا القارئ لا بالمسار (مراجعة «ن» N2):
// تسقط حين يصل جوابٌ بعدها (من الخادم أو نسخةٌ غيرها)، ونسخ محاولةٍ فشلت أو تُركت قبل أن تصل (مفتاح جديد أو retry أو مغادرة) تسقط معها، وكلّها
// حين يزول القارئ. ولا تسقط نسخةٌ وصلت حين يُطلب مفتاحٌ غيرها، بل حين يصل جوابه: صفحاتٌ تُبقي آخر ما قُرئ أثناء القراءة (DailyPage وuseKeptLoad
// في المعمل وغيرهما) ما زالت ترسمها، وإخفاء الشريط ونسخةٌ مرسومة أسوأ من إظهاره بلا حاجة.
// وما تبدؤه load() بعد أوّل انتظار لا يحمل المحاولة إلّا بـholdRun، فيبقى بقاعدة الزيارة (lib/repo/kept: يسقط بتغيّر المسار، أو حين يُقرأ مفتاحه من
// الخادم في الزيارة نفسها). عُدّت (2026-12-08) سبع قراءات في useLoad تبدأ بعد انتظار: كشف الزبون في سند القبض بعد الصناديق، والمدّة التي قبلها في
// كشف الجهة وكشف الصندوق والمصاريف (accounts/shared untilToday)، وكلّها بـholdRun؛ وتبقى بلا محاولة ثلاث: النسخة المفعَّلة في «تعديل الخلطة» حين
// يجيب الخادم بغيرها أوّلاً (mill/RecipeEditPage loadForEdit)، وصفحات «رصيد العلف» بعد الأولى (فوق 100 مادّة، inventory loadAllStockOnHand)،
// و«التقرير المكتوب» (reports/story/load). الأوليان في مسارٍ لكلّ خلطة ولكلّ مخزن فلا يبقى شريطهما بعد مغادرتهما؛ والتقرير يومه وشهره في
// الاستعلام، فنسخةٌ رُسمت ليومٍ قبله تبقى في الشريط حتى يتغيّر المسار أو تُقرأ من الخادم.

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
  // القارئ: واحدٌ لهذا الاستعمال من useLoad طول عمره، ومحاولاته تُعرف به.
  const [loader] = useState<object>(() => ({}));

  useEffect(() => {
    let cancelled = false;
    let arrived = false;
    // retry منذ آخر قراءة: من الخادم وحده.
    const again = seen.current !== attempt;
    seen.current = attempt;
    const run: Run = { loader, fresh: again || fresh, dead: false };
    const ended = () => {
      run.dead = true;
      released((other) => other === run);
    };
    loading(run, load).then(
      (data) => {
        if (cancelled) return;
        arrived = true;
        released((other) => other.loader === loader && other !== run);
        setResult({ token, data, error: null });
      },
      (error: unknown) => {
        if (cancelled) return;
        arrived = true;
        ended();
        setResult({ token, data: null, error });
      },
    );
    return () => {
      cancelled = true;
      if (!arrived) ended();
    };
  }, [load, token, attempt, fresh, loader]);

  // القارئ زال (غادرت الصفحة أو أُعيد تركيبها): لا يرسم شيئاً من نسخه.
  useEffect(() => () => released((other) => other.loader === loader), [loader]);

  const retry = useCallback(() => setAttempt((n) => n + 1), []);
  const current = result?.token === token ? result : null;
  return { data: current?.data ?? null, error: current?.error ?? null, loading: current === null, retry };
}
