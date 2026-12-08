// جدول DataTable المرسوم ← أجزاء ورقة إكسل (xlsx.ts): الرأس (سطر أو سطران بمجموعات groupedHead) والجسم والمجاميع والتذييل، والدمج، بقراءة ما في
// الصفحة نفسها لا بإعادة حساب: الخلية كما يراها القارئ (نصّها بلا ما لقارئ الشاشة وحده sr-only، وبلا نصّ الأزرار وما لا يُطبع؛ والروابط تبقى)، و«—» أو الفراغ خلية
// فارغة. وkinds نوع كلّ عمود بترتيب الأعمدة (Column.kind، و'skip' لعمود الأفعال): المتروك يغيب من الرأس والجسم والمجاميع ويضيق كلّ دمج يعبره.
// الرقم يُقرأ في عمود الأرقام وحده (الباركود والرمز بصفر بادئ في عمود نصّ يبقيان نصّاً)، وبشكل منسّقات format.ts وحده: أرقام غربية وإشارة ASCII
// وفاصلة كلّ ثلاث مراتب ونقطة عشرية؛ وما سواه («12 كارتون و5 طبقات»، «0,5»، «007») نصٌّ كما هو. ولا تُستعمل إلّا childNodes وnodeType وlocalName
// وgetAttribute وnodeValue (بلا closest ولا rows ولا cells: يعمل في المتصفّح وفي DOM الفحوص الصغير).

import type { XCell, XMerge, XSheet } from './xlsx';

export type ColKind = 'text' | 'number' | 'skip';

/** علامات الاتّجاه الخفيّة (LRM وRLM وALM والتضمين والعزل): لا تُرى، فلا تمنع قراءة الرقم ولا تجعل الخلية غير فارغة. */
const BIDI = /[\u{200E}\u{200F}\u{61C}\u{202A}-\u{202E}\u{2066}-\u{2069}]/gu;
/** رقم المنسّقات: إشارة ASCII، وفواصل كلّ ثلاث مراتب أو بلا فواصل، بلا صفر بادئ، ونقطة عشرية. */
const NUMBER = /^-?(?:[1-9]\d{0,2}(?:,\d{3})+|[1-9]\d*|0)(?:\.(\d+))?$/u;
/** ما لا يُصدَّر من الخلية: الأزرار ونصّها، والرسوم، وعناصر النماذج. */
const UNSEEN = new Set(['button', 'svg', 'select', 'textarea', 'input', 'script', 'style', 'template']);
/** عناصر الكتلة: نصّها سطرٌ وحده، فبينه وبين جاره مسافة. */
const BLOCK = new Set(['br', 'div', 'p', 'ul', 'ol', 'li', 'dl', 'dt', 'dd', 'table', 'tr', 'td', 'th', 'section', 'header', 'footer', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6']);
/**
 * أصناف Tailwind تصفّ أبناء العنصر صناديق كلٌّ وحده (وهو نفسه صندوق): flex وgrid وسطريّاهما؛ وblock صندوقٌ وحده. تعبيرٌ لا قائمة أسماء: Tailwind يقرأ كلّ
 * نصٍّ في src صنفاً، فاسمٌ لا تستعمله صفحة (سطريّ grid) كان يولّد قاعدته في CSS الإقلاع المحفوظ مسبقاً (التكامل 2026-12-08).
 */
const CONTAINER = /^(?:inline-)?(?:flex|grid)$/u;

export const children = (node: Node): Element[] => Array.from(node.childNodes).filter((child): child is Element => child.nodeType === 1);
export const range = (from: number, count: number): number[] => Array.from({ length: count }, (_, index) => from + index);

/**
 * ما لا يُرى في الملفّ (إكسل وورقة PDF معاً، paper.ts): الأزرار والرسوم والنماذج، والمخفيّ، وما لا يُطبع (print:hidden: الملفّ ورقةٌ كالمطبوع)، ونصّ
 * قارئ الشاشة sr-only إلّا ما يظهر بعد حدّ شاشة (sm:not-sr-only).
 */
export function unseen(element: Element): boolean {
  const classes = (element.getAttribute('class') ?? '').split(/\s+/u);
  return (
    UNSEEN.has(element.localName) ||
    element.getAttribute('hidden') !== null ||
    classes.includes('print:hidden') ||
    // يظهر بعد حدّ شاشة: متغيّرٌ و«:not-» ثمّ «sr-only». النصّان مجزّآن عمداً: كاملاً يقرؤه Tailwind صنفاً بلا متغيّر فيولّد قاعدته في CSS الإقلاع
    // (التكامل 2026-12-08)، وجزءٌ ليس صنفاً يولَّد (كالشرطة قبل sr-only) يرفضه حارس الأصناف.
    (classes.includes('sr-only') && !classes.some((name) => name.includes(':not-') && name.endsWith('sr-only')))
  );
}

/**
 * نصّ الخلية كما يُرى: textContent بلا ما لا يُرى (unseen)، وبين الصناديق مسافة (الكتلة وأبناء flex وgrid): «13/11/2026» فوق «اليوم» تُقرأ
 * «13/11/2026 اليوم» لا «13/11/2026اليوم».
 */
function textOf(node: Node, container = false): string {
  let out = '';
  for (const child of Array.from(node.childNodes)) {
    if (child.nodeType === 3) out += child.nodeValue ?? '';
    if (child.nodeType !== 1) continue;
    const element = child as Element;
    if (unseen(element)) continue;
    const classes = (element.getAttribute('class') ?? '').split(/\s+/u);
    const lays = classes.some((name) => CONTAINER.test(name));
    const inner = textOf(element, lays);
    out += container || lays || BLOCK.has(element.localName) || classes.includes('block') ? ` ${inner} ` : inner;
  }
  return out;
}

/**
 * قيمة الخلية: «—» أو الفراغ null؛ والرقم (numeric: عمود أرقام) نصّه بلا فواصل ومراتبه، ما لم تزد مراتبه على أربع أو أرقامه المعنوية على 15 (دقّة
 * إكسل): يبقى نصّاً كما هو، فلا يُخفى كسر ولا يُقرَّب رقم.
 */
function cellValue(cell: Element, numeric: boolean): XCell {
  const text = textOf(cell).replace(/\s+/gu, ' ').trim();
  const bare = text.replace(BIDI, '');
  if (bare === '' || bare === '\u{2014}') return null;
  const match = numeric ? NUMBER.exec(bare) : null;
  const dec = match?.[1]?.length ?? 0;
  if (match && dec <= 4 && bare.replace(/\D/gu, '').replace(/^0+/u, '').length <= 15) return { t: 'n', v: bare.replace(/,/gu, ''), dec };
  return { t: 's', v: text };
}

/** امتداد الخلية: React يكتب colSpan باسمه والمتصفّح يصغّره (rowspan صغيرٌ أصلاً)، فالاسمان؛ والغائب أو غير الصالح 1. */
function span(cell: Element, name: 'colSpan' | 'rowSpan'): number {
  const raw = cell.getAttribute(name.toLowerCase()) ?? cell.getAttribute(name);
  const value = raw === null ? 1 : parseInt(raw, 10);
  return value >= 1 ? Math.min(value, 1000) : 1;
}

export interface Slot {
  cell: Element;
  row: number;
  col: number;
  rows: number;
  cols: number;
}

/** خلايا قسم بمواضعها (نموذج جداول HTML): كلّ خلية في أوّل عمود فارغ من صفّها، وامتدادها يحجز ما بعدها وما تحتها داخل القسم. */
export function place(rows: readonly Element[]): Slot[] {
  const taken = rows.map(() => [] as boolean[]);
  const slots: Slot[] = [];
  rows.forEach((tr, row) => {
    let col = 0;
    for (const cell of children(tr)) {
      if (cell.localName !== 'td' && cell.localName !== 'th') continue;
      while (taken[row]?.[col]) col += 1;
      const cols = span(cell, 'colSpan');
      const down = Math.min(span(cell, 'rowSpan'), rows.length - row);
      for (const y of range(row, down)) for (const x of range(col, cols)) (taken[y] ?? [])[x] = true;
      slots.push({ cell, row, col, rows: down, cols });
      col += cols;
    }
  });
  return slots;
}

/**
 * الجدول المرسوم ← head وbody وfoot وmerges لـXSheet. subRows: تفصيل السطر (tr[data-sub-row]) نصّاً بعرض الجدول (الافتراض) أو يُترك. صفّ «لا شيء»
 * في الجدول الفارغ لا يُقرأ (body فارغ). عددٌ في kinds لا يطابق أعمدة الجدول خطأٌ في الاستدعاء يُرمى.
 */
export function readTable(
  table: HTMLTableElement,
  kinds: readonly ColKind[],
  options: { subRows?: 'skip' | 'text' } = {},
): Pick<XSheet, 'head' | 'body' | 'foot' | 'merges'> {
  let kept = 0;
  const target = kinds.map((kind) => (kind === 'skip' ? -1 : (kept += 1) - 1));
  const sections: Record<string, Element[]> = { thead: [], tbody: [], tfoot: [] };
  for (const part of children(table)) {
    if (part.localName === 'tr') sections.tbody?.push(part);
    else sections[part.localName]?.push(...children(part).filter((row) => row.localName === 'tr'));
  }
  const merges: XMerge[] = [];
  let base = 0;
  const read = (section: 'thead' | 'tbody' | 'tfoot'): XCell[][] => {
    const rows = sections[section] ?? [];
    const slots = place(rows);
    if (rows.length && slots.reduce((most, slot) => Math.max(most, slot.col + slot.cols), 0) !== kinds.length) throw new RangeError('table_kinds_mismatch');
    const sub = (row: Element | undefined) => row !== undefined && row.getAttribute('data-sub-row') !== null;
    // الجدول الفارغ: صفّه الوحيد خلية واحدة بامتداد مكتوب على كلّ الأعمدة؛ وخلية الصفّ العاديّ بلا امتداد مكتوب (ولو بعمود واحد).
    const only = slots.length === 1 ? slots[0] : undefined;
    const empty = section === 'tbody' && rows.length === 1 && !sub(rows[0]) && only?.cols === kinds.length && (only.cell.getAttribute('colspan') ?? only.cell.getAttribute('colSpan')) !== null;
    let count = 0;
    const at = rows.map((row) => (empty || (sub(row) && options.subRows === 'skip') ? -1 : (count += 1) - 1));
    const grid = range(0, count).map(() => new Array<XCell>(kept).fill(null));
    for (const slot of slots) {
      const ys = range(slot.row, slot.rows).filter((y) => (at[y] ?? -1) >= 0);
      const xs = range(slot.col, slot.cols).filter((x) => (target[x] ?? -1) >= 0);
      const r = at[ys[0] ?? -1] ?? -1;
      const c = target[xs[0] ?? -1] ?? -1;
      if (r < 0 || c < 0) continue;
      const numeric = section !== 'thead' && slot.cell.localName === 'td' && xs.length === 1 && kinds[xs[0] ?? -1] === 'number' && !sub(rows[slot.row]);
      const row = grid[r];
      if (row) row[c] = cellValue(slot.cell, numeric);
      if (ys.length > 1 || xs.length > 1) merges.push({ r: base + r, c, rows: ys.length, cols: xs.length });
    }
    base += count;
    return grid;
  };
  const head = read('thead');
  const body = read('tbody');
  const foot = read('tfoot');
  return { head, body, foot, merges };
}
