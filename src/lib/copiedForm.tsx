import { useEffect, useRef, useState } from 'react';
import { Notice } from '../components/ui/Notice';
import type { Day } from '../domain/dates';
import { RejectedError } from './errors';
import { fmtDay } from './format';
import { t } from './i18n';
import { freshly } from './keptOwner';
import { shownStore } from './repo/kept';
import { useStore } from './store';

// النموذج المقروء من نسخة الجهاز يُقرأ من الخادم قبل الحفظ (قرار المالك 2026-12-09 «يُقرأ قبل الحفظ»، HANDOFF-ن §8 البند 1، الخيار أ). صفحةٌ عُرض
// فيها شيءٌ من نسخة الجهاز تحمل «اليوم» من يوم نسختها، فكان الحفظ والاتصال قائم يُرسل يوم النسخة تاريخاً افتراضيّاً (أمسِ صباحَ الغد). فقبل أوّل إرسال
// لطلب جديد في هذا التركيب يُقرأ مصدر اليوم من الخادم وحده (freshly) ويحلّ محلّ أيّام النسخة: اليوم الافتراضيّ يتبعه، والمكتوب يبقى ويُحكم بيوم الخادم.
// والنموذج ينتظر قراءته (due) لا تُطبَّق فيه حدودٌ مأخوذة من «اليوم» في النسخة (بعد اليوم، والأيّام السبعة، وأقدم يوم يُقبل): لا خطأ منها في الخانة
// ولا زرّ معطّل بسببها، فاليوم الحقيقيّ المكتوب بعد يوم النسخة لا يُرفض قبل أن يُسأل الخادم؛ والصيغة وحدها تُفحص كما كانت. فإن تغيّر ما سيُرسل (اليوم
// الافتراضيّ، أو المكتوب صار خارج حدود الخادم) يقف الحفظ ويُقال ذلك والخانة بخطئها من يوم الخادم، والضغطة التالية ترسل؛ وإلّا يُرسل في الضغطة نفسها.
// وتعذّر القراءة لا يرسل شيئاً، وما كُتب باقٍ. وبلا نسخة لا قراءة ولا انتظار (كما كان)، والطلب المعلَّق أو المجمَّد يُعاد بمرجعه بلا قراءة (لا يمرّ من
// هنا). تستوردها الصفحات وحدها.

const here = (): string => (typeof location === 'undefined' ? '' : location.pathname);
const fromCopy = (state: ReturnType<typeof shownStore.get>): boolean => state.shown.length > 0 && state.path === here();

/** في هذه الصفحة الآن شيءٌ معروض من نسخة الجهاز: شرط شريط النسخ نفسه (KeptBanner). */
export function pageFromCopy(): boolean {
  return fromCopy(shownStore.get());
}

/** pageFromCopy في الرسم: يُرسم من جديد حين يتغيّر الشريط (لنموذجٍ يقرأ يومه بنفسه، كتذكرة الوزن). */
export function usePageFromCopy(): boolean {
  return fromCopy(useStore(shownStore));
}

export interface CopyNote {
  tone: 'info' | 'warning';
  text: string;
  /** سبب الخادم حين رفض القراءة. */
  detail: string | null;
}

/** تعذّرت القراءة قبل الحفظ فلم يُرسل شيء (وسبب الخادم إن رفضها). */
export function failedNote(error: unknown): CopyNote {
  return { tone: 'warning', text: t('copied.failed', 'تعذّرت قراءة النموذج من الخادم، فلم يُحفظ شيء. حاول بعد قليل.'), detail: error instanceof RejectedError ? error.hint : null };
}

/**
 * ما سيُرسل بمصدر يومٍ نصّاً (اليوم أو خطؤه). due: المصدر هو النسخة والنموذج ينتظر قراءته، فالصيغة وحدها بلا حدود يوم النسخة (كما يُعرض)؛ وإلّا
 * الحكم كلّه كما كان.
 */
export type Carried<S> = (source: S, due: boolean) => string;

export interface CopiedForm<S> {
  /** القراءة في الطريق: النموذج مقفول كما يُقفل أثناء الإرسال. */
  checking: boolean;
  /** النموذج ينتظر قراءته: الصفحة من نسخة الجهاز ولم يُقرأ مصدر يومه من الخادم في هذا التركيب. فلا تُطبَّق حدود يوم النسخة، والصيغة وحدها تُفحص. */
  due: boolean;
  note: CopyNote | null;
  /** مصدر اليوم كما يُستعمل: ما قُرئ من الخادم قبل الحفظ ما دام مصدر الصفحة هو الذي قُرئ عليه (قراءةٌ أحدث للصفحة تحلّ محلّه). */
  pick: (current: S | null) => S | null;
  /**
   * go: أرسل (بلا نسخة، أو قُرئ ولم يتغيّر ما سيُرسل)؛ وإلّا لا يُرسل شيء، والجملة في note. fresh: ما قُرئ (والحكم بعده بيوم الخادم). وما سيُرسل يُقارن
   * بالنسخة كما عُرضت والنموذج ينتظر (carried(current, true)) وبيوم الخادم بحدوده (carried(fresh, false)).
   */
  check: (load: () => Promise<S>, current: S, carried: Carried<S>) => Promise<{ go: boolean; note: CopyNote | null; fresh: S | null }>;
  /** check ثمّ proceed، وبلا نسخة proceed فوراً (متزامناً، كما كان). stopped: قُرئ ووقف الحفظ (لنموذج يحفظ أخطاءه عند الضغط فيعيدها بيوم الخادم). */
  gate: (load: () => Promise<S>, current: S, carried: Carried<S>, proceed: () => void, stopped?: (fresh: S) => void) => void;
}

export function useCopiedForm<S extends { today: Day }>(): CopiedForm<S> {
  const [read, setRead] = useState<{ basis: S; fresh: S } | null>(null);
  const [note, setNote] = useState<CopyNote | null>(null);
  const [checking, setChecking] = useState(false);
  // الشريط يتغيّر (نسخةٌ تُعرض أو تُسقط): النموذج يُرسم من جديد بحكمه.
  const shown = useStore(shownStore);
  /** قُرئ النموذج من الخادم في هذا التركيب: لا قراءة ثانية (الشريط يبقى، فالنسخة التي رسمها useLoad ما زالت مرسومة). */
  const done = useRef(false);
  const running = useRef(false);
  const live = useRef(true);
  useEffect(() => {
    live.current = true;
    return () => {
      live.current = false;
    };
  }, []);
  const due = () => !done.current && pageFromCopy();

  const check: CopiedForm<S>['check'] = async (load, current, carried) => {
    if (running.current) return { go: false, note: null, fresh: null };
    if (!due()) {
      setNote(null);
      return { go: true, note: null, fresh: null };
    }
    running.current = true;
    setChecking(true);
    setNote(null);
    let next: CopyNote | null = null;
    let got: S | null = null;
    try {
      const fresh = await freshly(load);
      got = fresh;
      done.current = true;
      setRead({ basis: current, fresh });
      if (carried(fresh, false) !== carried(current, true)) {
        next = { tone: 'info', text: t('copied.reread', 'قُرئ النموذج من الخادم الآن، واليوم {day}. راجع التاريخ ثمّ احفظ مرّة أخرى.', { day: fmtDay(fresh.today) }), detail: null };
      }
    } catch (error) {
      next = failedNote(error);
    } finally {
      running.current = false;
      setChecking(false);
    }
    setNote(next);
    return { go: next === null && live.current, note: next, fresh: got };
  };

  return {
    checking,
    due: read === null && fromCopy(shown),
    note,
    pick: (current) => (read !== null && current !== null && read.basis === current ? read.fresh : current),
    check,
    gate: (load, current, carried, proceed, stopped) => {
      if (!running.current && !due()) {
        setNote(null);
        proceed();
        return;
      }
      void check(load, current, carried).then((result) => {
        if (result.go) proceed();
        else if (result.fresh !== null && live.current) stopped?.(result.fresh);
      });
    },
  };
}

/** جملة القراءة قبل الحفظ في مكانها من النموذج. */
export function CopyNoteView({ note }: { note: CopyNote | null }) {
  if (!note) return null;
  return (
    <div data-action="copy-note" data-tone={note.tone}>
      <Notice tone={note.tone} title={note.text}>
        {note.detail}
      </Notice>
    </div>
  );
}
