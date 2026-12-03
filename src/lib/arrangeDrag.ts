import { useEffect, useLayoutEffect, useRef, useState, type PointerEvent as ReactPointerEvent, type RefObject } from 'react';
import { indexAt } from '../domain/arrange';

// السحب والسهمان في نافذتَي «رتّب» (موادّ المخزن 0040 وقاعات الحقل 0041)، من مراجعة 0041:
// - السحب يتبع الإصبع على النافذة كلّها (window) بمعرّفه، لا على المقبض: السحب إلى أسفل يجعل React يعيد إدراج الصفّ المسحوب، فيُسقط المتصفّح إمساك
//   المقبض (lostpointercapture)، فكانت الحركة خارج المقبض لا تُتبع (انحراف 30 بكسل يوقف القاعة قبل مكانها)، والإفلات على الصفّ لا يُنهي السحب فيبقى
//   الصفّ ممسوكاً، والفأرة بلا زرّ مضغوط تحرّك القاعة كلّما مرّت على مقبض. والحركة بلا زرّ مضغوط (buttons = 0: أُفلت خارج النافذة) تُنهيه.
// - السهم يُبقي التركيز في صفّه: «أخّر» يعيد React إدراج الصفّ فيسقط التركيز إلى الصفحة، و«قدّم» إلى أوّل القائمة يعطّل سهمه فيسقط كذلك؛ فيعود إلى
//   السهم نفسه، أو إلى الآخر إن عُطّل.
// هنا لا في domain/arrange (منطق صافٍ بلا React)، وفي الحزمة المشتركة بين حزمتي المخزن والقاعات باسم stores-admin (vite.config.ts) فلا يدخل التثبيت المسبق.

/** data-action لسهمَي الصفّ («قدّم» و«أخّر») في النافذة. */
export interface ArrangeArrows {
  up: string;
  down: string;
}

/** أوّل عنصر تحت node بـdata-action هذا. */
function byAction(node: Element, action: string): HTMLElement | null {
  for (const child of Array.from(node.children)) {
    if (child.getAttribute('data-action') === action) return child as HTMLElement;
    const inner = byAction(child, action);
    if (inner) return inner;
  }
  return null;
}

/**
 * السحب والسهمان لقائمة «رتّب»: listRef القائمة (صفّ لكلّ عنصر بـdata-id)، وmoveTo ينقل العنصر بمعرّفه إلى مكان من الترتيب الحاليّ (ويرفض حين القائمة
 * ثابتة). startDrag لـpointerdown على المقبض، وstep لنقرة السهم.
 */
export function useArrangeDrag(listRef: RefObject<HTMLElement | null>, moveTo: (id: string, to: number) => void, arrows: ArrangeArrows) {
  const [dragging, setDragging] = useState<string | null>(null);
  // أحدث moveTo (ترتيب الرسم الأخير وقفله) لحركة الإصبع، وفكّ مستمعي السحب الجاري، والتركيز المنتظر بعد نقرة سهم.
  const latest = useRef(moveTo);
  const detach = useRef<(() => void) | null>(null);
  const pending = useRef<{ id: string; same: string; other: string } | null>(null);

  useLayoutEffect(() => {
    latest.current = moveTo;
  });
  // إغلاق النافذة أثناء السحب: المستمعون يُفكّون (بلا تغيير حالة بعد الفكّ).
  useEffect(() => () => detach.current?.(), []);

  // بعد نقرة سهم: التركيز إلى سهم الصفّ نفسه، أو إلى الآخر إن عُطّل؛ وحده حين سقط التركيز إلى الصفحة أو بقي في هذا الصفّ (لا يُنتزع من غيره).
  useLayoutEffect(() => {
    const want = pending.current;
    if (!want) return;
    pending.current = null;
    const row = Array.from(listRef.current?.children ?? []).find((node) => node.getAttribute('data-id') === want.id);
    if (!row) return;
    const active = document.activeElement;
    if (active && active !== document.body && !row.contains(active)) return;
    const same = byAction(row, want.same);
    const target = same && !same.hasAttribute('disabled') ? same : byAction(row, want.other);
    if (target && target !== active && !target.hasAttribute('disabled')) target.focus({ preventScroll: true });
  });

  const startDrag = (event: ReactPointerEvent<HTMLElement>, id: string) => {
    // الزرّ الأيمن والأوسط لا يسحبان.
    if (event.button > 0) return;
    event.preventDefault();
    detach.current?.();
    const pointer = event.pointerId;
    event.currentTarget.setPointerCapture?.(pointer);
    const off = () => {
      window.removeEventListener('pointermove', follow);
      window.removeEventListener('pointerup', end);
      window.removeEventListener('pointercancel', end);
      detach.current = null;
    };
    const finish = () => {
      off();
      setDragging(null);
    };
    // كلّ حركة تضع العنصر حيث يقع الإصبع بين صفوف القائمة كما هي على الشاشة الآن.
    const follow = (move: PointerEvent) => {
      if (move.pointerId !== pointer) return;
      if (move.buttons === 0) return finish();
      const list = listRef.current;
      if (list) latest.current(id, indexAt(Array.from(list.children, (row) => row.getBoundingClientRect()), move.clientY));
    };
    const end = (up: PointerEvent) => {
      if (up.pointerId === pointer) finish();
    };
    window.addEventListener('pointermove', follow);
    window.addEventListener('pointerup', end);
    window.addEventListener('pointercancel', end);
    detach.current = off;
    setDragging(id);
  };

  /** نقرة سهم: العنصر مكاناً، والتركيز يبقى في صفّه. */
  const step = (id: string, to: number, arrow: keyof ArrangeArrows) => {
    pending.current = { id, same: arrows[arrow], other: arrows[arrow === 'up' ? 'down' : 'up'] };
    moveTo(id, to);
  };

  return { dragging, startDrag, step };
}
