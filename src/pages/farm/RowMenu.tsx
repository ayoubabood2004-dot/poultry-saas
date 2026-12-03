import { Ellipsis } from 'lucide-react';
import { useEffect, useId, useRef, useState, type CSSProperties } from 'react';
import { sound } from '../../lib/sound';

// «المزيد» (⋯) لصفّ في جدول الحقل (0041، كلمة المالك 2026-12-03: «حسنلي شكل الواجهة حتى يصير احلى وارتب»): الأفعال النادرة في قائمة واحدة بدل أزرار
// تعرّض الجدول فيتمرّر أفقيّاً على شاشة الحاسوب المحمول. على نمط «⋯» في صفحة الفاتورة (sales/SaleDocPage: تُغلق بالنقر خارجها وEsc، وEsc يعيد التركيز
// إلى «⋯»)، والقائمة fixed تحت الزرّ (أو فوقه قرب أسفل الشاشة) فلا يقصّها إطار الجدول المتمرّر، وتُغلق بالتمرير (فلا تبقى في مكان قديم)؛ والسهمان وHome وEnd
// تتنقّل بين بنودها، وTab يغلقها. بأصناف موجودة وحدها (CSS الإقلاع محفوظ بالتثبيت المسبق).

export interface RowMenuItem {
  key: string;
  label: string;
  onSelect: () => void;
  /** فعل خطِر (الحذف) بلون الخطر. */
  danger?: boolean;
}

/** عرض القائمة التقريبيّ قبل رسمها (min-w-48 وحشوتها) لإبقائها داخل الشاشة. */
const MENU_WIDTH = 208;
/** ارتفاع البند التقريبيّ (h-11 وما بين البنود) لاختيار فتحها فوق الزرّ قرب أسفل الشاشة. */
const ITEM_HEIGHT = 48;

export function RowMenu({ label, items }: { label: string; items: readonly RowMenuItem[] }) {
  const id = useId();
  const [place, setPlace] = useState<CSSProperties | null>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const open = place !== null;

  useEffect(() => {
    if (!open) return;
    const buttons = (): HTMLButtonElement[] => Array.from(box.current?.children ?? []) as HTMLButtonElement[];
    // التركيز على أوّل بند حين تُفتح (لوحة المفاتيح وقارئ الشاشة)، بلا تمرير يغلقها.
    buttons()[0]?.focus?.({ preventScroll: true });
    const close = () => setPlace(null);
    const away = (event: Event) => {
      const target = event.target as Node;
      if (!box.current?.contains(target) && !trigger.current?.contains(target)) close();
    };
    const keys = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        close();
        trigger.current?.focus?.();
        return;
      }
      if (event.key === 'Tab') return close();
      const list = buttons();
      const at = list.indexOf(document.activeElement as HTMLButtonElement);
      const to = event.key === 'Home' ? 0 : event.key === 'End' ? list.length - 1 : event.key === 'ArrowDown' ? at + 1 : event.key === 'ArrowUp' ? at - 1 : null;
      if (to === null || list.length === 0) return;
      event.preventDefault();
      list[(to + list.length) % list.length]?.focus?.({ preventScroll: true });
    };
    document.addEventListener('pointerdown', away);
    document.addEventListener('keydown', keys);
    window.addEventListener('scroll', close, true);
    return () => {
      document.removeEventListener('pointerdown', away);
      document.removeEventListener('keydown', keys);
      window.removeEventListener('scroll', close, true);
    };
  }, [open]);

  const toggle = () => {
    // صوت النقرة كأزرار التطبيق (components/ui/Button).
    sound.click();
    if (open) return setPlace(null);
    const rect = trigger.current?.getBoundingClientRect?.();
    const height = window.innerHeight || 0;
    const width = window.innerWidth || 0;
    if (!rect || height === 0) return setPlace({});
    // يسار القائمة عند يسار الزرّ (آخر عمود في الجدول العربيّ)، فتمتدّ فوق الصفّ نفسه؛ وتحت الزرّ إلّا حين لا يتّسع ما تحته.
    const below = height - rect.bottom;
    const up = below < items.length * ITEM_HEIGHT + 24 && rect.top > below;
    const left = Math.max(8, Math.min(rect.left, width - MENU_WIDTH - 8));
    setPlace(up ? { left, bottom: height - rect.top + 4 } : { left, top: rect.bottom + 4 });
  };

  return (
    <>
      <button
        ref={trigger}
        type="button"
        aria-label={label}
        title={label}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? `${id}-menu` : undefined}
        onClick={toggle}
        className="inline-flex size-11 shrink-0 items-center justify-center rounded-full text-ink-muted hover:bg-surface-2 hover:text-ink"
        data-action="row-more"
      >
        <Ellipsis aria-hidden="true" className="size-5" />
      </button>
      {open ? (
        <div ref={box} id={`${id}-menu`} role="menu" aria-label={label} className="fixed z-bar flex min-w-48 flex-col gap-1 rounded-2xl border border-line bg-surface-1 p-1 shadow-card" style={place} data-action="row-menu">
          {items.map((item) => (
            <button
              key={item.key}
              type="button"
              role="menuitem"
              className={`flex h-11 w-full items-center rounded-xl px-3 text-start font-semibold hover:bg-surface-2 ${item.danger ? 'text-danger-700 dark:text-danger-300' : ''}`}
              onClick={() => {
                sound.click();
                setPlace(null);
                item.onSelect();
              }}
              data-action={item.key}
            >
              {item.label}
            </button>
          ))}
        </div>
      ) : null}
    </>
  );
}
