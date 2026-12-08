// ملفّ إكسل (.xlsx) بلا مكتبة (كلمة المالك 2026-12-05: «ملف اكسل وملف بي دي اف لكل شيء… وايضا كبر الخط مال تصدير بكل النظام شوية اكبر واوضح»).
// SpreadsheetML بأقلّ أجزائه: [Content_Types].xml و_rels/.rels وxl/workbook.xml وعلاقاته وxl/styles.xml وورقة لكلّ جدول (xl/worksheets/sheetN.xml)،
// في ZIP مكتوب هنا: STORE بلا ضغط، وCRC-32، والأسماء UTF-8 (العلم 11)، وتاريخ DOS ثابت (1980-01-01)، فالمدخل نفسه = البايتات نفسها.
// النصّ inlineStr (بلا sharedStrings) مرمّزاً، وما لا يقبله XML 1.0 يُحذف. والرقم نصّه العشريّ المضبوط في <v> كما جاء، لا يمرّ برقم JS عائم، وdec
// مراتب عرضه تختار تنسيقه (#,##0 حتى #,##0.0000): الفواصل دائماً والآحاد تصطفّ كالشاشة، ورقمٌ بكسرٍ أطول من مراتبه يُرفض (لا يُخفى كسر). وfmt
// شكلان آخران للرقم نفسه: النسبة (pct: القيمة كسرٌ، 0.8514 تُرى «85.14%»)، والصفر شرطةً (dash: قسم الصفر في التنسيق «-» كالرصيد اليوميّ، والقيمة 0 تُجمع).
// الورقة من اليمين لليسار، والعنوان والرأس مثبّتان فوق ما يُمرَّر، وخطوط الشبكة ظاهرة، وتُطبع على A4 بعرض صفحة ورأس الجدول يتكرّر في كلّ صفحة.
//
// الخطّ Arial: افتراضيّ Google Sheets، وفي كلّ ويندوز وماك، وفي ويندوز يحمل الحروف العربية كاملة؛ وحيث لا يحملها يرسمها البرنامج بخطّ النظام العربيّ
// بلا مربّعات. (Tahoma واضح أيضاً لكنّه أقلّ انتشاراً.) والحجم «أكبر وأوضح»: 12 للخلايا (افتراض إكسل 11)، والرأس والمجاميع 12 غامقاً، والعنوان 15
// غامقاً أبيض على شريط العلامة. والألوان من official.css: الشريط والرأس وحبره والمجاميع، وخطّ الرأس لحدود الخلايا، والخطّ المزدوج فوق المجاميع.

/**
 * شكل الرقم غير العاديّ: pct نسبةٌ قيمتها كسر («0.8514» تُرى 85.14% بمراتب dec بعد الضرب في مئة، فيُقبل في نصّها مرتبتان فوق dec)، وdash يُري الصفر شرطة
 * «-» (قسم الصفر في التنسيق) والرقم غيره كالعاديّ: صفرٌ يُجمع ويُرى كالشاشة.
 */
export type XFormat = 'pct' | 'dash';

/** خلية: فارغة (بحدودها داخل الجدول)، أو نصّ، أو رقم بنصّه العشريّ المضبوط («-1234.567») ومراتب عرضه 0–4 وشكله (fmt، والعاديّ بلاه). */
export type XCell = null | { t: 's'; v: string } | { t: 'n'; v: string; dec: number; fmt?: XFormat };

/** دمج داخل الجدول: الصفّ والعمود من صفر، والصفوف من أوّل صفّ في الرأس. */
export interface XMerge {
  r: number;
  c: number;
  rows: number;
  cols: number;
}

export interface XSheet {
  /** اسم الورقة: يُنقّى هنا (31 حرفاً، بلا []:*?/\، ولا يتكرّر في الملفّ). */
  name: string;
  /** سطر العنوان الكبير فوق الجدول بعرضه («كشف الجهة: جلال»). */
  title?: string;
  /** السطر الثاني (المنشأة · التاريخ أو المدّة). */
  subtitle?: string;
  head: readonly (readonly XCell[])[];
  body: readonly (readonly XCell[])[];
  foot: readonly (readonly XCell[])[];
  merges?: readonly XMerge[];
  /** عرض الأعمدة بالحروف؛ وبلاه من أطول خلية في العمود (6 حتى 60). */
  widths?: readonly number[];
}

const OOXML = 'http://schemas.openxmlformats.org/';
const MAIN = `${OOXML}spreadsheetml/2006/main`;
const REL = `${OOXML}officeDocument/2006/relationships`;
const RELS = `<Relationships xmlns="${OOXML}package/2006/relationships">`;
const MIME = 'application/vnd.openxmlformats-';
const SHEET_MIME = `${MIME}officedocument.spreadsheetml.`;
const DECL = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';

// ── الأنماط ─────────────────────────────────────────────────────────────────────────────────────────────────────
// الخطوط: 0 الخلايا، 1 الرأس والمجاميع، 2 العنوان، 3 السطر الثاني. التعبئة: 0 و1 كما يشترط إكسل، 2 الرأس، 3 شريط العنوان، 4 المجاميع.
// الحدود: 0 بلا، 1 رفيع حول الخلية، 2 والأعلى مزدوج (أوّل صفّ مجاميع). والنمط 0 الافتراضيّ، و1 العنوان، و2 السطر الثاني، ثمّ لكلّ قسم (الرأس، الجسم،
// المجاميع، أوّل صفّ مجاميع) سبعة عشر: نصّ، ونصّ يلتفّ (أطول من 40 حرفاً)، ورقم بشكله (العاديّ والنسبة والصفر شرطةً، FORMS) ومراتبه 0–4 (تنسيقه 164 +
// خمسةٌ لكلّ شكل + المراتب).
const font = (size: number, rgb: string, bold = '') => `<font>${bold}<sz val="${size}"/><color rgb="FF${rgb}"/><name val="Arial"/></font>`;
const fill = (rgb: string) => `<fill><patternFill patternType="solid"><fgColor rgb="FF${rgb}"/></patternFill></fill>`;
const edge = (side: string, style = 'thin') => `<${side} style="${style}"><color rgb="FF5A9CF7"/></${side}>`;
const xf = (format: number, fontId: number, fillId: number, borderId: number, align: string) =>
  `<xf numFmtId="${format}" fontId="${fontId}" fillId="${fillId}" borderId="${borderId}" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment ${align}/></xf>`;
// يمين بنصّ المواصفة («even in Right-to-Left mode»): خانة آحاد الرقم على طرفه الأيمن كالجدول، والنصّ على بدايته في ورقة من اليمين.
const RIGHT = 'horizontal="right" vertical="center"';
const TEXT = `${RIGHT} readingOrder="2"`;
const CENTER = 'horizontal="center" vertical="center" wrapText="1" readingOrder="2"';
const FORMS: readonly (XFormat | undefined)[] = [undefined, 'pct', 'dash'];
const SECTION_STYLES = 2 + FORMS.length * 5;
const WRAP_AFTER = 40;
/** أعلى ارتفاع صفّ يقبله إكسل (409 نقاط): صفٌّ أعلى منه يُكتب بحدّه (نصٌّ مدموج طويل جدّاً يلتفّ داخل الحدّ). */
const MAX_HEIGHT = 409;

/** تنسيق الشكل form بمراتب dec: «#,##0.00» والنسبة «#,##0.00%» والصفر شرطةً «#,##0.00;-#,##0.00;"-"». */
function numberFormat(form: XFormat | undefined, dec: number): string {
  const plain = `#,##0${dec ? `.${'0'.repeat(dec)}` : ''}`;
  return form === 'pct' ? `${plain}%` : form === 'dash' ? `${plain};-${plain};"-"` : plain;
}

/** رقم نمط الرقم داخل قسمه: بعد النصّ والنصّ الملتفّ، خمسةٌ لكلّ شكل بمراتبها. */
const numberStyle = (cell: { dec: number; fmt?: XFormat }): number => 2 + FORMS.indexOf(cell.fmt) * 5 + cell.dec;

function styles(): string {
  const xfs = ['<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>', xf(0, 2, 3, 0, CENTER), xf(0, 3, 0, 0, CENTER)];
  for (const [fontId = 0, fillId = 0, borderId = 0] of [[1, 2, 1], [0, 0, 1], [1, 4, 1], [1, 4, 2]]) {
    const align = fillId === 2 ? CENTER : TEXT;
    xfs.push(xf(0, fontId, fillId, borderId, align), xf(0, fontId, fillId, borderId, fillId === 2 ? CENTER : `${TEXT} wrapText="1"`));
    for (let id = 164; id < 164 + FORMS.length * 5; id += 1) xfs.push(xf(id, fontId, fillId, borderId, RIGHT));
  }
  const border = (top: string) => `<border>${edge('left')}${edge('right')}${edge('top', top)}${edge('bottom')}<diagonal/></border>`;
  return (
    `${DECL}<styleSheet xmlns="${MAIN}"><numFmts count="${FORMS.length * 5}">${FORMS.flatMap((form, at) => [0, 1, 2, 3, 4].map((dec) => `<numFmt numFmtId="${164 + at * 5 + dec}" formatCode="${esc(numberFormat(form, dec))}"/>`)).join('')}</numFmts>` +
    `<fonts count="4">${font(12, '0F1E35')}${font(12, '0F254A', '<b/>')}${font(15, 'FFFFFF', '<b/>')}${font(11, '0F1E35')}</fonts>` +
    `<fills count="5"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill>${fill('D9E8FF')}${fill('0F52B3')}${fill('EEF5FF')}</fills>` +
    `<borders count="3"><border><left/><right/><top/><bottom/><diagonal/></border>${border('thin')}${border('double')}</borders>` +
    `<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="${xfs.length}">${xfs.join('')}</cellXfs>` +
    '<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>'
  );
}

// ── النصّ ───────────────────────────────────────────────────────────────────────────────────────────────────────

/**
 * ما لا يقبله XML 1.0: التحكّم إلّا الجدولة والسطر، ونصف الزوج البديل، وFFFE وFFFF. بعلم u يُقرأ الزوج البديل السليم حرفاً واحداً (فيبقى) ونصفه
 * الوحيد حرفاً وحده (فيُحذف).
 */
const INVALID = /[^\t\n\x20-\u{D7FF}\u{E000}-\u{FFFD}\u{10000}-\u{10FFFF}]/gu;

/** نصّ XML: ما لا يقبله محذوف، و& < > " مرمّزة. */
const esc = (text: string): string =>
  text.replace(INVALID, '').replace(/[&<>"]/gu, (ch) => (ch === '&' ? '&amp;' : ch === '<' ? '&lt;' : ch === '>' ? '&gt;' : '&quot;'));

/** عدد الحروف كما تُرى (بلا علامات الاتّجاه الخفيّة): عرض العمود والالتفاف وسطور النصّ المدموج. */
const seen = (text: string): number => Array.from(text.replace(/[\u{200B}-\u{200F}\u{61C}\u{202A}-\u{202E}\u{2066}-\u{2069}]/gu, '')).length;

/** طول الخلية كما تُرسم: النصّ بحروفه، والرقم بإشارته وأرقامه وفواصلها ومراتبه (والنسبة مضروبةً في مئة وعلامتها). */
function shown(cell: Exclude<XCell, null>): number {
  if (cell.t === 's') return seen(cell.v);
  const [whole = '', fraction = ''] = cell.v.replace('-', '').split('.');
  const pct = cell.fmt === 'pct';
  const digits = (pct ? `${whole}${fraction.slice(0, 2).padEnd(2, '0')}`.replace(/^0+(?=\d)/u, '') : whole).length;
  return (cell.v.startsWith('-') ? 1 : 0) + digits + Math.floor((digits - 1) / 3) + (cell.dec ? cell.dec + 1 : 0) + (pct ? 1 : 0);
}

/** أوّل ما يسعه حدٌّ بوحدات UTF-16 بلا شطر زوج بديل، وبلا مسافة أو فاصلة عليا في طرفيه. */
function cut(text: string, limit: number): string {
  let out = '';
  for (const ch of text.replace(/^[\s']+/u, '')) {
    if (out.length + ch.length > limit) break;
    out += ch;
  }
  return out.replace(/[\s']+$/u, '');
}

/** اسم العمود: 0 ← A، و25 ← Z، و26 ← AA. */
function column(index: number): string {
  let name = '';
  for (let n = index + 1; n > 0; n = Math.floor((n - 1) / 26)) name = String.fromCharCode(65 + ((n - 1) % 26)) + name;
  return name;
}

/**
 * اسم الورقة كما يقبله إكسل: [ و] قوسان والباقي من []:*?/\ شرطة، بلا ما لا يقبله XML (فلا يصير الاسم فارغاً بعد ترميزه) ولا فاصلة عليا في طرفيه،
 * والمسافات مسافةً واحدة، 31 حرفاً على الأكثر، ولا يتكرّر بلا فرق الحروف الكبيرة والصغيرة («History» محجوز في إكسل)؛ والمكرّر يأخذ « (2)» وما
 * بعده، والفارغ «SheetN».
 */
function sheetName(raw: string, index: number, taken: Set<string>): string {
  const clean = raw
    .replace(INVALID, '')
    .replace(/[[\]:*?/\\]/gu, (ch) => (ch === '[' ? '(' : ch === ']' ? ')' : '-'))
    .replace(/\s+/gu, ' ');
  const base = cut(clean, 31) || `Sheet${index + 1}`;
  let name = base;
  for (let n = 2; taken.has(name.toLowerCase()); n += 1) name = `${cut(base, 28 - String(n).length)} (${n})`;
  taken.add(name.toLowerCase());
  return name;
}

// ── الورقة ──────────────────────────────────────────────────────────────────────────────────────────────────────

/** الخلية بعد فحصها: نصٌّ نصّاً، ورقمٌ نصّه عشريّ (^-?\d+(\.\d+)?$) ومراتبه 0–4 وشكله معروف، ولا يخفي كسراً غير صفريّ (النسبة بمرتبتين فوق مراتبها). */
function checked(cell: XCell | undefined): XCell {
  if (cell === undefined || cell === null) return null;
  if (cell.t === 's' && typeof cell.v === 'string') return cell;
  if (cell.t !== 'n' || typeof cell.v !== 'string' || !FORMS.includes(cell.fmt)) throw new TypeError('xlsx_bad_cell');
  const places = cell.dec + (cell.fmt === 'pct' ? 2 : 0);
  if (!/^-?\d+(\.\d+)?$/u.test(cell.v) || !Number.isInteger(cell.dec) || cell.dec < 0 || cell.dec > 4 || /[1-9]/u.test(cell.v.split('.')[1]?.slice(places) ?? '')) {
    throw new RangeError('xlsx_bad_number');
  }
  return cell;
}

function cellXml(ref: string, style: number, cell: XCell): string {
  if (cell?.t === 'n') return `<c r="${ref}" s="${style}"><v>${cell.v}</v></c>`;
  // أطول نصّ تقبله خلية إكسل 32,767 حرفاً.
  const text = cell ? esc(cell.v.slice(0, 32767)) : '';
  return text ? `<c r="${ref}" s="${style}" t="inlineStr"><is><t${/^\s|\s$|[\t\n]/u.test(text) ? ' xml:space="preserve"' : ''}>${text}</t></is></c>` : `<c r="${ref}" s="${style}"/>`;
}

/** سطور نصّ بطوله المرئيّ في عرضٍ بالحروف. */
const lines = (length: number, room: number): number => Math.max(1, Math.ceil(length / Math.max(room - 1, 1)));

function sheetXml(sheet: XSheet, first: boolean): string {
  // [القسم، الخلايا]: 0 الرأس، 1 الجسم، 2 المجاميع، 3 أوّل صفّ مجاميع.
  const rows = [sheet.head, sheet.body, sheet.foot].flatMap((part, section) => part.map((cells, index): [number, readonly XCell[]] => [section === 2 && !index ? 3 : section, cells]));
  let width = 0;
  for (const [, cells] of rows) {
    width = Math.max(width, cells.length);
    cells.forEach(checked);
  }
  const top = (sheet.title ? 1 : 0) + (sheet.subtitle ? 1 : 0);
  if (width > 16384 || top + rows.length > 1048576) throw new RangeError('xlsx_too_large');
  const letters = Array.from({ length: width }, (_, x) => column(x));
  const cellAt = (y: number, x: number): XCell => rows[y]?.[1][x] ?? null;

  // الدمج: داخل الجدول، بلا تداخل، وما يغطّيه فارغ إلّا خليته الأولى؛ والدمج الأفقيّ لا يقيس عرض عمود.
  const covered = new Set<number>();
  const wide = new Set<number>();
  const merges = (sheet.merges ?? []).filter(({ r, c, rows: down, cols: across }) => {
    if (![r, c, down, across].every(Number.isInteger) || r < 0 || c < 0 || down < 1 || across < 1 || r + down > rows.length || c + across > width) throw new RangeError('xlsx_bad_merge');
    for (let y = r; y < r + down; y += 1) {
      for (let x = c; x < c + across; x += 1) {
        if (covered.has(y * width + x) || ((y > r || x > c) && cellAt(y, x) !== null)) throw new RangeError('xlsx_bad_merge');
        covered.add(y * width + x);
      }
    }
    if (across > 1) wide.add(r * width + c);
    return down * across > 1;
  });

  // عرض العمود: أطول خلية + حرفان، بين 6 و60؛ أو المعطى.
  const longest = new Array<number>(width).fill(0);
  rows.forEach(([, cells], y) => cells.forEach((cell, x) => cell && !wide.has(y * width + x) && (longest[x] = Math.max(longest[x] ?? 0, shown(cell)))));
  const widths = longest.map((length, x) => {
    const given = sheet.widths?.[x] ?? 0;
    return given > 0 ? Math.min(given, 255) : Math.min(60, Math.max(6, length + 2));
  });
  const room = (from: number, count: number) => widths.slice(from, from + count).reduce((sum, one) => sum + one, 0);

  // إكسل لا يقيس ارتفاع صفّ لخلية مدموجة: النصّ المدموج أفقيّاً (التفصيل تحت السطر) يأخذ ارتفاع سطوره هنا، والعنوان وسطره الثاني دائماً.
  const heights = new Map<number, number>();
  for (const { r, c, cols } of merges) {
    const cell = cellAt(r, c);
    // الدمج العموديّ وحده عرضُ عموده من نصّه نفسه (وله ارتفاع صفوفه كلّها)، فلا يُقاس.
    const need = cell?.t === 's' && cols > 1 ? lines(seen(cell.v) * (rows[r]?.[0] === 1 ? 1 : 1.15), room(c, cols)) : 1;
    if (need > 1) heights.set(r, Math.min(MAX_HEIGHT, Math.max(heights.get(r) ?? 0, need * 16 + 4)));
  }

  let data = '';
  const refs: string[] = [];
  const band = (text: string, style: number, row: number, line: number, factor: number) => {
    data += `<row r="${row}" ht="${Math.min(MAX_HEIGHT, lines(seen(text) * factor, room(0, width) || 10) * line + 8)}" customHeight="1">${cellXml(`A${row}`, style, { t: 's', v: text })}</row>`;
    if (width > 1) refs.push(`A${row}:${letters[width - 1]}${row}`);
  };
  if (sheet.title) band(sheet.title, 1, 1, 20, 1.4);
  if (sheet.subtitle) band(sheet.subtitle, 2, top, 15, 1);
  rows.forEach(([section, cells], y) => {
    const n = top + y + 1;
    let row = '';
    for (let x = 0; x < width; x += 1) {
      const cell = cells[x] ?? null;
      row += cellXml(`${letters[x]}${n}`, 3 + section * SECTION_STYLES + (cell?.t === 'n' ? numberStyle(cell) : cell && seen(cell.v) > WRAP_AFTER ? 1 : 0), cell);
    }
    const height = heights.get(y);
    data += `<row r="${n}"${height ? ` ht="${height}" customHeight="1"` : ''}>${row}</row>`;
  });
  for (const { r, c, rows: down, cols: across } of merges) refs.push(`${letters[c]}${top + r + 1}:${letters[c + across - 1]}${top + r + down}`);

  const split = top + sheet.head.length;
  const below = `A${split + 1}`;
  // الطباعة: A4 بعرض صفحة واحدة (الطول ما يلزم)، بالعرض حين يزيد الجدول على 80 حرفاً، في وسط الورقة، ورقم الصفحة من عددها أسفلها؛ ورأس الجدول يتكرّر
  // في كلّ صفحة (Print_Titles في الكتاب). بلاها يطبع إكسل الجدول العريض على صفحتين ويقطع العنوان المدموج بينهما.
  return (
    `${DECL}<worksheet xmlns="${MAIN}" xmlns:r="${REL}"><sheetPr><pageSetUpPr fitToPage="1"/></sheetPr><sheetViews><sheetView rightToLeft="1"${first ? ' tabSelected="1"' : ''} workbookViewId="0">` +
    `${split ? `<pane ySplit="${split}" topLeftCell="${below}" activePane="bottomLeft" state="frozen"/><selection pane="bottomLeft" activeCell="${below}" sqref="${below}"/>` : ''}</sheetView></sheetViews>` +
    `${width ? `<cols>${widths.map((one, x) => `<col min="${x + 1}" max="${x + 1}" width="${one}" customWidth="1"/>`).join('')}</cols>` : ''}<sheetData>${data}</sheetData>` +
    `${refs.length ? `<mergeCells count="${refs.length}">${refs.map((ref) => `<mergeCell ref="${ref}"/>`).join('')}</mergeCells>` : ''}` +
    '<printOptions horizontalCentered="1"/><pageMargins left="0.4" right="0.4" top="0.6" bottom="0.6" header="0.3" footer="0.3"/>' +
    `<pageSetup paperSize="9" orientation="${room(0, width) > 80 ? 'landscape' : 'portrait'}" fitToWidth="1" fitToHeight="0"/><headerFooter><oddFooter>&amp;C&amp;P / &amp;N</oddFooter></headerFooter></worksheet>`
  );
}

/** الملفّ كلّه: ورقة لكلّ جدول بترتيبه، والأولى مختارة. */
export function buildXlsx(sheets: readonly XSheet[]): Uint8Array {
  if (sheets.length === 0) throw new RangeError('xlsx_no_sheets');
  const taken = new Set(['history']);
  const names = sheets.map((sheet, index) => sheetName(sheet.name, index, taken));
  const each = (make: (id: number) => string) => names.map((_, index) => make(index + 1)).join('');
  // رأس الجدول يتكرّر في كلّ صفحة مطبوعة: صفوفه تحت العنوان وسطره الثاني، والاسم بين فاصلتين عليين وفاصلته العليا مضاعفة.
  const titles = sheets
    .map((sheet, index) => {
      const top = (sheet.title ? 1 : 0) + (sheet.subtitle ? 1 : 0);
      const ref = `'${(names[index] ?? '').replace(/'/gu, "''")}'!$${top + 1}:$${top + sheet.head.length}`;
      return sheet.head.length ? `<definedName name="_xlnm.Print_Titles" localSheetId="${index}">${esc(ref)}</definedName>` : '';
    })
    .join('');
  return zip([
    [
      '[Content_Types].xml',
      `${DECL}<Types xmlns="${OOXML}package/2006/content-types"><Default Extension="rels" ContentType="${MIME}package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>` +
        `<Override PartName="/xl/workbook.xml" ContentType="${SHEET_MIME}sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="${SHEET_MIME}styles+xml"/>` +
        `${each((id) => `<Override PartName="/xl/worksheets/sheet${id}.xml" ContentType="${SHEET_MIME}worksheet+xml"/>`)}</Types>`,
    ],
    ['_rels/.rels', `${DECL}${RELS}<Relationship Id="rId1" Type="${REL}/officeDocument" Target="xl/workbook.xml"/></Relationships>`],
    [
      'xl/workbook.xml',
      `${DECL}<workbook xmlns="${MAIN}" xmlns:r="${REL}"><bookViews><workbookView/></bookViews><sheets>` +
        `${each((id) => `<sheet name="${esc(names[id - 1] ?? '')}" sheetId="${id}" r:id="rId${id}"/>`)}</sheets>${titles ? `<definedNames>${titles}</definedNames>` : ''}</workbook>`,
    ],
    [
      'xl/_rels/workbook.xml.rels',
      `${DECL}${RELS}${each((id) => `<Relationship Id="rId${id}" Type="${REL}/worksheet" Target="worksheets/sheet${id}.xml"/>`)}` +
        `<Relationship Id="rId${sheets.length + 1}" Type="${REL}/styles" Target="styles.xml"/></Relationships>`,
    ],
    ['xl/styles.xml', styles()],
    ...sheets.map((sheet, index): [string, string] => [`xl/worksheets/sheet${index + 1}.xml`, sheetXml(sheet, !index)]),
  ]);
}

// ── ZIP ─────────────────────────────────────────────────────────────────────────────────────────────────────────

let crcTable: Int32Array | undefined;

/** CRC-32 (IEEE 802.3، كثيرة الحدود المعكوسة EDB88320)، وجدوله مرّة واحدة. */
function crc32(data: Uint8Array): number {
  const table = (crcTable ??= Int32Array.from({ length: 256 }, (_, n) => {
    for (let k = 0; k < 8; k += 1) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1;
    return n;
  }));
  let crc = -1;
  for (const byte of data) crc = (table[(crc ^ byte) & 255] ?? 0) ^ (crc >>> 8);
  return (crc ^ -1) >>> 0;
}

/** أعداد بترتيب البايت الصغير أوّلاً: [القيمة، الطول 2 أو 4]. */
const le = (...fields: number[][]): number[] => fields.flatMap(([value = 0, size = 2]) => Array.from({ length: size }, (_, i) => (value >>> (8 * i)) & 255));

function zip(files: readonly (readonly [string, string])[]): Uint8Array {
  const encoder = new TextEncoder();
  const local: (number[] | Uint8Array)[] = [];
  const central: (number[] | Uint8Array)[] = [];
  let offset = 0;
  let size = 0;
  for (const [path, text] of files) {
    const name = encoder.encode(path);
    const data = encoder.encode(text);
    // من «الإصدار اللازم» إلى «طول الإضافات»، مشتركٌ بين الرأس المحلّي ودليل الأرشيف: 2.0، والعلم 11 (الاسم UTF-8)، وSTORE، والوقت 00:00 والتاريخ
    // 1980-01-01، وCRC، والحجمان (بلا ضغط سواء)، وطول الاسم، وبلا إضافات.
    const shared = le([20], [0x800], [0], [0], [0x21], [crc32(data), 4], [data.length, 4], [data.length, 4], [name.length], [0]);
    const head = [...le([0x04034b50, 4]), ...shared];
    const entry = [...le([0x02014b50, 4], [20]), ...shared, ...le([0], [0], [0], [0, 4], [offset, 4])];
    local.push(head, name, data);
    central.push(entry, name);
    offset += head.length + name.length + data.length;
    size += entry.length + name.length;
  }
  const out = new Uint8Array(offset + size + 22);
  let at = 0;
  for (const part of [...local, ...central, le([0x06054b50, 4], [0], [0], [files.length], [files.length], [size, 4], [offset, 4], [0])]) {
    out.set(part, at);
    at += part.length;
  }
  return out;
}
