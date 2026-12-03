import { Ellipsis } from 'lucide-react';
import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { sound } from '../../lib/sound';

// «المزيد» (⋯) لصفّ في جدول الحقل (0041، كلمة المالك 2026-12-03: «حسنلي شكل الواجهة حتى يصير احلى وارتب»): الأفعال النادرة في قائمة واحدة بدل أزرار
// تعرّض الجدول فيتمرّر أفقيّاً على شاشة الحاسوب المحمول. على نمط «⋯» في صفحة الفاتورة (sales/SaleDocPage: تُغلق بالنقر خارجها وEsc، وEsc يعيد التركيز
// إلى «⋯»)، والقائمة fixed فلا يقصّها إطار الجدول المتمرّر، وتُغلق بالتمرير (فلا تبقى في مكان قديم)؛ والسهمان وHome وEnd تتنقّل بين بنودها، وTab يغلقها.
// بأصناف موجودة وحدها (CSS الإقلاع محفوظ بالتثبيت المسبق).
// ومن مراجعة 0041: مكانها بقياسها بعد الرسم (placeMenu) لا بتقدير ثابت (حجم العرض 125% يكبّرها)، وفوق الشريط السفليّ في الهاتف لا تحته (z-dialog، وما
// تحت الزرّ يُعدّ حتى الشريط)؛ والبند يعيد التركيز إلى ⋯ قبل أن يفتح نافذته، فتعيده النافذة إليه حين تُغلق؛ والنقر على حشوة القائمة لا يفتح القاعة.

export interface RowMenuItem {
  key: string;
  label: string;
  onSelect: () => void;
  /** فعل خطِر (الحذف) بلون الخطر. */
  danger?: boolean;
}

/** ما بين الزرّ والقائمة. */
const GAP = 4;
/** ما بين القائمة وحافّة الشاشة (أو الشريط السفليّ). */
const EDGE = 8;

interface Box {
  top: number;
  bottom: number;
  left: number;
}

/**
 * مكان القائمة (يسارها وأعلاها) من مكان الزرّ وحجم القائمة كما رُسمت: تحت الزرّ إن اتّسع ما تحته حتى floor (أعلى الشريط السفليّ في الهاتف، وإلّا أسفل
 * الشاشة)، وإلّا فوقه إن اتّسع ما فوقه، وإلّا ملاصقةً لـfloor (أو لأعلى الشاشة إن طالت عنها)؛ ويسارها عند يسار الزرّ (آخر عمود في الجدول العربيّ،
 * فتمتدّ فوق الصفّ نفسه) داخل عرض الشاشة.
 */
export function placeMenu(button: Box, menu: { width: number; height: number }, view: { width: number; floor: number }): { top: number; left: number } {
  const below = button.bottom + GAP;
  const above = button.top - GAP - menu.height;
  const top = below + menu.height <= view.floor - EDGE ? below : above >= EDGE ? above : Math.max(EDGE, view.floor - EDGE - menu.height);
  const left = Math.max(EDGE, Math.min(button.left, view.width - EDGE - menu.width));
  return { top, left };
}

/** أعلى الشريط السفليّ الثابت حين يظهر (الهاتف، BottomBar بـdata-bottom-bar)، وإلّا أسفل الشاشة. */
function floorOf(height: number): number {
  const bar = document.querySelector('[data-bottom-bar]')?.getBoundingClientRect?.();
  return bar && bar.height > 0 && bar.top > 0 && bar.top < height ? bar.top : height;
}

export function RowMenu({ label, items }: { label: string; items: readonly RowMenuItem[] }) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  const box = useRef<HTMLDivElement>(null);

  // المكان بقياس القائمة بعد رسمها وقبل ظهورها: بلا قياس (DOM بلا تخطيط) تبقى حيث رُسمت.
  useLayoutEffect(() => {
    if (!open) return;
    const menu = box.current;
    const at = trigger.current?.getBoundingClientRect?.();
    const size = menu?.getBoundingClientRect?.();
    const height = window.innerHeight || 0;
    const width = document.documentElement.clientWidth || window.innerWidth || 0;
    if (!menu || !at || !size || height === 0 || width === 0) return;
    const { top, left } = placeMenu(at, size, { width, floor: floorOf(height) });
    menu.style.top = `${top}px`;
    menu.style.left = `${left}px`;
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const buttons = (): HTMLButtonElement[] => Array.from(box.current?.children ?? []) as HTMLButtonElement[];
    // التركيز على أوّل بند حين تُفتح (لوحة المفاتيح وقارئ الشاشة)، بلا تمرير يغلقها.
    buttons()[0]?.focus?.({ preventScroll: true });
    const close = () => setOpen(false);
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
    setOpen((now) => !now);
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
        // النقر على حشوة القائمة أو ما بين بنودها لا يصل إلى صفّ الجدول فيفتح القاعة (DataTable يتخطّى النقرة الممنوعة).
        <div
          ref={box}
          id={`${id}-menu`}
          role="menu"
          aria-label={label}
          className="fixed z-dialog flex min-w-48 flex-col gap-1 rounded-2xl border border-line bg-surface-1 p-1 shadow-card"
          style={{ top: 0, left: 0 }}
          onClick={(event) => event.preventDefault()}
          data-action="row-menu"
        >
          {items.map((item) => (
            <button
              key={item.key}
              type="button"
              role="menuitem"
              className={`flex h-11 w-full items-center rounded-xl px-3 text-start font-semibold hover:bg-surface-2 ${item.danger ? 'text-danger-700 dark:text-danger-300' : ''}`}
              onClick={() => {
                sound.click();
                // التركيز إلى ⋯ قبل فتح النافذة: النافذة تحفظ ما كان مركَّزاً وتعيده حين تُغلق، والبند يختفي بإغلاق القائمة.
                trigger.current?.focus?.({ preventScroll: true });
                setOpen(false);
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
