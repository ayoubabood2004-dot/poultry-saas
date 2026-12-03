// الترتيب بالسحب (0040 لموادّ المخزن، و0041 لقاعات الحقل): منطق صافٍ تشترك فيه نافذتا «رتّب» في حزمتي المخزن والقاعات. هنا لا في إحدى النافذتين:
// استيراد نافذة من حزمة أخرى يجرّ حزمتها كلّها، والوحدة المشتركة بين الحزمتين المستثناتين تُسمّى stores-admin في vite.config.ts فتبقى خارج التثبيت
// المسبق (درس 2026-11-10: حزمة مشتركة جديدة باسمها تدخله).

/** العنصر من مكان إلى مكان، وما بينهما يتزحزح. */
export function moveItem<T>(list: readonly T[], from: number, to: number): T[] {
  if (from === to || from < 0 || to < 0 || from >= list.length || to >= list.length) return [...list];
  const next = [...list];
  const [moved] = next.splice(from, 1);
  next.splice(to, 0, moved as T);
  return next;
}

/** مكان الإصبع بين الصفوف: أوّل صفّ يقع منتصفه تحت الإصبع، وإلّا آخرها. */
export function indexAt(rows: readonly { top: number; bottom: number }[], y: number): number {
  for (let index = 0; index < rows.length; index += 1) {
    const row = rows[index];
    if (row && y < (row.top + row.bottom) * 0.5) return index;
  }
  return Math.max(0, rows.length - 1);
}

/** ترتيبك على قائمة قُرئت من جديد: ما بقي منها بترتيبك، وما أُضيف في آخره بترتيب القراءة. */
export function reconcile(mine: readonly string[], fresh: readonly string[]): string[] {
  const live = new Set(fresh);
  const kept = mine.filter((id) => live.has(id));
  const seen = new Set(kept);
  return [...kept, ...fresh.filter((id) => !seen.has(id))];
}

/** القائمتان بالترتيب نفسه. */
export const sameOrder = (a: readonly string[], b: readonly string[]): boolean => a.length === b.length && a.every((id, index) => id === b[index]);
