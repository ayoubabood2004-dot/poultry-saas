import { useEffect, useRef, useState } from 'react';
import { Notice } from '../components/ui/Notice';
import type { Day } from '../domain/dates';
import { RejectedError } from './errors';
import { fmtDay } from './format';
import { t } from './i18n';
import { freshly } from './keptOwner';
import { shownStore } from './repo/kept';

// النموذج المقروء من نسخة الجهاز يُقرأ من الخادم قبل الحفظ (قرار المالك 2026-12-09 «يُقرأ قبل الحفظ»، HANDOFF-ن §8 البند 1، الخيار أ). صفحةٌ عُرض
// فيها شيءٌ من نسخة الجهاز تحمل «اليوم» من يوم نسختها، فكان الحفظ والاتصال قائم يُرسل يوم النسخة تاريخاً افتراضيّاً (أمسِ صباحَ الغد). فقبل أوّل إرسال
// لطلب جديد في هذا التركيب يُقرأ مصدر اليوم من الخادم وحده (freshly) ويحلّ محلّ أيّام النسخة: اليوم الافتراضيّ يتبعه، والمكتوب يبقى ويُحكم بيوم الخادم.
// وإن تغيّر ما سيُرسل (اليوم أو صحّته) يقف الحفظ ويُقال ذلك، والضغطة التالية ترسل؛ وإلّا يُرسل في الضغطة نفسها. وتعذّر القراءة لا يرسل شيئاً، وما كُتب
// باقٍ. وبلا نسخة لا قراءة ولا انتظار (كما كان)، والطلب المعلَّق أو المجمَّد يُعاد بمرجعه بلا قراءة (لا يمرّ من هنا). تستوردها الصفحات وحدها.

/** في هذه الصفحة الآن شيءٌ معروض من نسخة الجهاز: شرط شريط النسخ نفسه (KeptBanner). */
export function pageFromCopy(): boolean {
  const state = shownStore.get();
  return state.shown.length > 0 && state.path === (typeof location === 'undefined' ? '' : location.pathname);
}

export interface CopyNote {
  tone: 'info' | 'warning';
  text: string;
  /** سبب الخادم حين رفض القراءة. */
  detail: string | null;
}

export interface CopiedForm<S> {
  /** القراءة في الطريق: النموذج مقفول كما يُقفل أثناء الإرسال. */
  checking: boolean;
  note: CopyNote | null;
  /** مصدر اليوم كما يُستعمل: ما قُرئ من الخادم قبل الحفظ ما دام مصدر الصفحة هو الذي قُرئ عليه (قراءةٌ أحدث للصفحة تحلّ محلّه). */
  pick: (current: S | null) => S | null;
  /** go: أرسل (بلا نسخة، أو قُرئ ولم يتغيّر ما سيُرسل)؛ وإلّا لا يُرسل شيء، والجملة في note. carried: ما سيُرسل بمصدرٍ (اليوم أو خطؤه) نصّاً. */
  check: (load: () => Promise<S>, current: S, carried: (source: S) => string) => Promise<{ go: boolean; note: CopyNote | null }>;
  /** check ثمّ proceed، وبلا نسخة proceed فوراً (متزامناً، كما كان). */
  gate: (load: () => Promise<S>, current: S, carried: (source: S) => string, proceed: () => void) => void;
}

export function useCopiedForm<S extends { today: Day }>(): CopiedForm<S> {
  const [read, setRead] = useState<{ basis: S; fresh: S } | null>(null);
  const [note, setNote] = useState<CopyNote | null>(null);
  const [checking, setChecking] = useState(false);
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
    if (running.current) return { go: false, note: null };
    if (!due()) {
      setNote(null);
      return { go: true, note: null };
    }
    running.current = true;
    setChecking(true);
    setNote(null);
    let next: CopyNote | null = null;
    try {
      const fresh = await freshly(load);
      done.current = true;
      setRead({ basis: current, fresh });
      if (carried(fresh) !== carried(current)) {
        next = { tone: 'info', text: t('copied.reread', 'قُرئ النموذج من الخادم الآن، واليوم {day}. راجع التاريخ ثمّ احفظ مرّة أخرى.', { day: fmtDay(fresh.today) }), detail: null };
      }
    } catch (error) {
      next = { tone: 'warning', text: t('copied.failed', 'تعذّرت قراءة النموذج من الخادم، فلم يُحفظ شيء. حاول بعد قليل.'), detail: error instanceof RejectedError ? error.hint : null };
    } finally {
      running.current = false;
      setChecking(false);
    }
    setNote(next);
    return { go: next === null && live.current, note: next };
  };

  return {
    checking,
    note,
    pick: (current) => (read !== null && current !== null && read.basis === current ? read.fresh : current),
    check,
    gate: (load, current, carried, proceed) => {
      if (!running.current && !due()) {
        setNote(null);
        proceed();
        return;
      }
      void check(load, current, carried).then((result) => {
        if (result.go) proceed();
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
