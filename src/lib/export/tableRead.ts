// جدول DataTable المرسوم ← أجزاء ورقة إكسل (xlsx.ts): الرأس (سطر أو سطران بمجموعات groupedHead) والجسم والمجاميع والتذييل، والدمج، بقراءة ما في
// الصفحة نفسها لا بإعادة حساب: الخلية كما يراها القارئ (نصّها بلا ما لقارئ الشاشة وحده sr-only، وبلا نصّ الأزرار وما لا يُطبع؛ والروابط تبقى)، و«—» أو الفراغ خلية
// فارغة. وkinds نوع كلّ عمود بترتيب الأعمدة (Column.kind، و'skip' لعمود الأفعال): المتروك يغيب من الرأس والجسم والمجاميع ويضيق كلّ دمج يعبره.
// الرقم يُقرأ في عمود الأرقام وحده (الباركود والرمز بصفر بادئ في عمود نصّ يبقيان نصّاً)، وبشكل منسّقات format.ts وحده: أرقام غربية وإشارة (ASCII،
// أو «+» وعلامة الطرح U+2212 كفرق العدّ والجرد) وفاصلة كلّ ثلاث مراتب ونقطة عشرية، و«%» بعده نسبةٌ (قيمتها كسر)؛ وما سواه («12 كارتون و5 طبقات»،
// «0,5»، «007») نصٌّ كما هو. وما وسمته الصفحة في خلية الرقم: ملاحظةٌ بجانبه (NOTE_MARK) عمودُ نصٍّ بعد عمودها، وصفرٌ يُرى شرطة (ZERO_MARK) رقم 0.
// ولا تُستعمل إلّا childNodes وnodeType وlocalName وgetAttribute وnodeValue (بلا closest ولا rows ولا cells: يعمل في المتصفّح وفي DOM الفحوص الصغير).

import { t } from '../i18n';
import type { XCell, XMerge, XSheet } from './xlsx';

export type ColKind = 'text' | 'number' | 'skip';

/** علامات الاتّجاه الخفيّة (LRM وRLM وALM والتضمين والعزل): لا تُرى، فلا تمنع قراءة الرقم ولا تجعل الخلية غير فارغة. */
const BIDI = /[\u{200E}\u{200F}\u{61C}\u{202A}-\u{202E}\u{2066}-\u{2069}]/gu;
/**
 * رقم المنسّقات: إشارة (ASCII، أو «+» وعلامة الطرح U+2212: فرق العدّ «+12» وفرق الجرد «−100.000» أرقامٌ يجمعها إكسل)، وفواصل كلّ ثلاث مراتب أو بلا
 * فواصل، بلا صفر بادئ، ونقطة عشرية، ثمّ «%» للنسبة («85.14%» نسبة الإنتاج). المجموعات: الإشارة، والرقم، وكسره، والنسبة.
 */
const NUMBER = /^([-+\u{2212}])?((?:[1-9]\d{0,2}(?:,\d{3})+|[1-9]\d*|0)(?:\.(\d+))?)(%)?$/u;
/**
 * سمتان تضعهما الصفحة (الكسولة، لا DataTable المحفوظ مسبقاً) في خلية رقم: data-export-note على ملاحظةٍ بجانب الرقم («الجولات 3 من 4»، «وسطر واحد بلا
 * وزن»: المجموع ناقص) فلا تُقرأ من الرقم وتُكتب نصّاً في عمودٍ بعد عمودها (withNotes)؛ وdata-export-zero على صفرٍ تُريه الصفحة شرطة (الرصيد اليوميّ «-»)
 * فيُكتب 0 بتنسيقٍ يُري الصفر شرطة (dash في xlsx.ts) ويجمعه إكسل صفراً. «—» (لا شيء) يبقى خلية فارغة: الغائب ليس صفراً.
 */
const NOTE_MARK = 'data-export-note';
const ZERO_MARK = 'data-export-zero';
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
 * ما لا يُرى في الملفّ (إكسل وورقة PDF معاً، paper.ts): الأزرار والرسوم والنماذج، والمخفيّ، وما لا يُطبع (print:hidden، وdata-print="hide" الذي يخفيه
 * print.css في شاشات الحسابات، UI-P3: الملفّ ورقةٌ كالمطبوع)، ونصّ
 * قارئ الشاشة sr-only إلّا ما يظهر بعد حدّ شاشة (sm:not-sr-only).
 */
export function unseen(element: Element): boolean {
  const classes = (element.getAttribute('class') ?? '').split(/\s+/u);
  return (
    UNSEEN.has(element.localName) ||
    element.getAttribute('hidden') !== null ||
    classes.includes('print:hidden') ||
    element.getAttribute('data-print') === 'hide' ||
    // يظهر بعد حدّ شاشة: متغيّرٌ و«:not-» ثمّ «sr-only». النصّان مجزّآن عمداً: كاملاً يقرؤه Tailwind صنفاً بلا متغيّر فيولّد قاعدته في CSS الإقلاع
    // (التكامل 2026-12-08)، وجزءٌ ليس صنفاً يولَّد (كالشرطة قبل sr-only) يرفضه حارس الأصناف.
    (classes.includes('sr-only') && !classes.some((name) => name.includes(':not-') && name.endsWith('sr-only')))
  );
}

/**
 * نصّ الخلية كما يُرى: textContent بلا ما لا يُرى (unseen)، وبين الصناديق مسافة (الكتلة وأبناء flex وgrid): «13/11/2026» فوق «اليوم» تُقرأ
 * «13/11/2026 اليوم» لا «13/11/2026اليوم». وبـnotes (خلية رقم): نصّ كلّ ملاحظة موسومة (NOTE_MARK) فيها لا في النصّ.
 */
function textOf(node: Node, container = false, notes?: string[]): string {
  let out = '';
  for (const child of Array.from(node.childNodes)) {
    if (child.nodeType === 3) out += child.nodeValue ?? '';
    if (child.nodeType !== 1) continue;
    const element = child as Element;
    if (unseen(element)) continue;
    if (notes && element.getAttribute(NOTE_MARK) !== null) {
      notes.push(squash(textOf(element)));
      continue;
    }
    const classes = (element.getAttribute('class') ?? '').split(/\s+/u);
    const lays = classes.some((name) => CONTAINER.test(name));
    const inner = textOf(element, lays, notes);
    out += container || lays || BLOCK.has(element.localName) || classes.includes('block') ? ` ${inner} ` : inner;
  }
  return out;
}

const squash = (text: string): string => text.replace(/\s+/gu, ' ').trim();

/** في العقدة (تحتها) عنصرٌ بالسمة name. */
const marked = (node: Node, name: string): boolean => children(node).some((element) => element.getAttribute(name) !== null || marked(element, name));

/** النسبة كسراً بنصّها لا برقم عائم: النقطة مرتبتين إلى اليسار، «85.14» ← «0.8514»، و«1234.5» ← «12.345»، و«0» ← «0.00». */
function hundredth(digits: string): string {
  const [whole = '0', fraction = ''] = digits.split('.');
  const padded = whole.padStart(3, '0');
  return `${padded.slice(0, -2).replace(/^0+(?=\d)/u, '')}.${padded.slice(-2)}${fraction}`;
}

/**
 * قيمة الخلية وملاحظتها: «—» أو الفراغ null؛ والرقم (numeric: عمود أرقام) نصّه بلا فواصل بإشارة ASCII ومراتبه (والنسبة كسراً بشكل pct، والصفر
 * الموسوم شرطةً 0 بشكل dash)، ما لم تزد مراتبه على أربع أو أرقامه المعنوية على 15 (دقّة إكسل): يبقى نصّاً كما هو، فلا يُخفى كسر ولا يُقرَّب رقم.
 * والملاحظة (خلية رقم وحدها) نصّ ما وُسم فيها بـNOTE_MARK، أو فارغ.
 */
function cellValue(cell: Element, numeric: boolean): { value: XCell; note: string } {
  const notes: string[] = [];
  const text = squash(textOf(cell, false, numeric ? notes : undefined));
  const note = notes.filter(Boolean).join(' ');
  if (numeric && marked(cell, ZERO_MARK)) return { value: { t: 'n', v: '0', dec: 0, fmt: 'dash' }, note };
  const bare = text.replace(BIDI, '');
  if (bare === '' || bare === '\u{2014}') return { value: null, note };
  const match = numeric ? NUMBER.exec(bare) : null;
  const dec = match?.[3]?.length ?? 0;
  if (match && dec <= 4 && (match[2] ?? '').replace(/\D/gu, '').replace(/^0+/u, '').length <= 15) {
    const digits = (match[2] ?? '').replace(/,/gu, '');
    const sign = match[1] === '-' || match[1] === '\u{2212}' ? '-' : '';
    return { value: match[4] ? { t: 'n', v: `${sign}${hundredth(digits)}`, dec, fmt: 'pct' } : { t: 'n', v: `${sign}${digits}`, dec }, note };
  }
  return { value: { t: 's', v: text }, note };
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
  // ملاحظات كلّ صفّ (بترتيب الرأس ثمّ الجسم ثمّ المجاميع، كـr في الدمج) لكلّ عمود: '' بلا ملاحظة.
  const notes: string[][] = [];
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
    const noted = range(0, count).map(() => new Array<string>(kept).fill(''));
    for (const slot of slots) {
      const ys = range(slot.row, slot.rows).filter((y) => (at[y] ?? -1) >= 0);
      const xs = range(slot.col, slot.cols).filter((x) => (target[x] ?? -1) >= 0);
      const r = at[ys[0] ?? -1] ?? -1;
      const c = target[xs[0] ?? -1] ?? -1;
      if (r < 0 || c < 0) continue;
      const numeric = section !== 'thead' && slot.cell.localName === 'td' && xs.length === 1 && kinds[xs[0] ?? -1] === 'number' && !sub(rows[slot.row]);
      const { value, note } = cellValue(slot.cell, numeric);
      const row = grid[r];
      if (row) row[c] = value;
      const notesRow = noted[r];
      if (notesRow && note) notesRow[c] = note;
      if (ys.length > 1 || xs.length > 1) merges.push({ r: base + r, c, rows: ys.length, cols: xs.length });
    }
    base += count;
    notes.push(...noted);
    return grid;
  };
  const head = read('thead');
  const body = read('tbody');
  const foot = read('tfoot');
  return withNotes({ head, body, foot, merges }, notes, kept);
}

type Parts = Pick<XSheet, 'head' | 'body' | 'foot'> & { merges: XMerge[] };

/**
 * عمود ملاحظةٍ بعد كلّ عمود رقمٍ في صفّ منه ملاحظة (NOTE_MARK): الرقم يبقى رقماً يُجمع، والملاحظة نصٌّ بجانبه لا تضيع (مراجعة المرحلة ٢، X2: «الجولات 3
 * من 4» تقول إنّ مجموع اليوم ناقص). عنوانه «ملاحظة …» باسم عموده في صفّ خليّة عموده من الرأس وبامتدادها العموديّ؛ وكلّ دمجٍ أعرض من عمود ينتهي عند
 * عمود ملاحظةٍ أو يعبره يتّسع له (المجموعة فوق عمودها، والتفصيل تحت السطر، وعنوان صفّ المجموع)، والدمج العموديّ لعمودها يتكرّر له.
 */
function withNotes(parts: Parts, notes: readonly (readonly string[])[], width: number): Parts {
  const noted = range(0, width).filter((x) => notes.some((row) => row[x]));
  if (!noted.length) return parts;
  const shift = (x: number): number => x + noted.filter((k) => k < x).length;
  const cover = (y: number, x: number): XMerge | undefined => parts.merges.find((m) => m.r <= y && y < m.r + m.rows && m.c <= x && x < m.c + m.cols);
  const merges = parts.merges.map((m): XMerge => {
    const last = m.c + m.cols - 1;
    return { ...m, c: shift(m.c), cols: shift(last) + (m.cols > 1 && noted.includes(last) ? 1 : 0) - shift(m.c) + 1 };
  });
  for (const m of parts.merges) if (m.cols === 1 && noted.includes(m.c)) merges.push({ ...m, c: shift(m.c) + 1 });
  // عنوان كلّ عمود ملاحظة في آخر صفّ رأسٍ فيه خليّة عموده نفسها (لا مجموعةٌ أعرض فوقه ولا امتدادٌ من صفّ فوقه)، بنصّ أقرب خليّةٍ في عموده من هناك صعوداً.
  const labels = new Map<number, { y: number; text: string }>();
  for (const x of noted) {
    let own = -1;
    parts.head.forEach((_, y) => {
      const m = cover(y, x);
      if (!m || (m.cols === 1 && m.r === y)) own = y;
    });
    let text = '';
    for (let y = own; y >= 0 && !text; y -= 1) {
      const cell = parts.head[y]?.[x];
      if (cell?.t === 's') text = cell.v;
    }
    if (own >= 0) labels.set(x, { y: own, text });
  }
  const heads = parts.head.length;
  const grown = [...parts.head, ...parts.body, ...parts.foot].map((cells, y) =>
    cells.flatMap((cell, x): XCell[] => {
      if (!noted.includes(x)) return [cell];
      const note = notes[y]?.[x] ?? '';
      if (y >= heads) return [cell, note ? { t: 's', v: note } : null];
      const label = labels.get(x);
      if (label?.y !== y) return [cell, null];
      return [cell, { t: 's', v: label.text ? t('export.note_of', 'ملاحظة {column}', { column: label.text }) : t('export.note', 'ملاحظة') }];
    }),
  );
  return { head: grown.slice(0, heads), body: grown.slice(heads, heads + parts.body.length), foot: grown.slice(heads + parts.body.length), merges };
}
