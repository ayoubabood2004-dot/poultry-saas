// تصدير إكسل (كلمة المالك 2026-12-05: «ملف اكسل وملف بي دي اف لكل شيء… وايضا الرصيد اليومي جدول نفسه كلهن ممكن يتصدرن / وايضا كبر الخط مال تصدير
// بكل النظام شوية اكبر واوضح»): الوحدتان الصافيتان قبل ربطهما بالشاشات.
// W الكاتب (src/lib/export/xlsx.ts): الملفّ يُفكّ بقارئ ZIP مستقلّ (xlsx-read.mjs) (الرأس المحلّيّ = الدليل، وCRC-32 من zlib، والأجزاء متلاصقة، والأسماء UTF-8)، وكلّ
//   جزء XML يُقرأ بمحلّل صارم (التعشيش والسمات والكيانات والحروف الجائزة)، ثمّ المعنى: الأنواع والعلاقات وأسماء الأوراق، والأنماط محلولةً إلى خطّها
//   وتعبئتها وحدودها وتنسيقها (لا بأرقامها)، والورقة من اليمين مثبّتة تحت العنوان والرأس بدمجها وعرضها وارتفاعها؛ والرفض بصوت لكلّ رقم أو دمج غير صالح؛
//   والبايتات نفسها في كلّ مرّة.
// R القارئ (src/lib/export/tableRead.ts) على DataTable الحقيقيّ بـreact-dom/client: العاديّ والرسميّ، والرأس بسطرين (groupedHead)، والمجاميع والتذييل،
//   والتفصيل تحت الصفّ، وعمود الأفعال المتروك، والباركود نصّاً، والسالب، و«—»، وsr-only، والزرّ في الخلية، وما لا يُطبع، والفارغ.
// E من الجدول المرسوم إلى الملفّ: القارئ ثمّ الكاتب ثمّ الخلايا من الملفّ.
// M طفرات في الوحدتين (esbuild يحزمهما بنصّ مبدَّل يوجد مرّة واحدة بالضبط): كلّ طفرة يمسكها هذا الفحص نفسه.
import { build } from 'esbuild';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { find, kids, open, sheetCells } from './xlsx-read.mjs';
import { descendants, installDom } from './dom.mjs';
import { createHarness } from './harness.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');

async function load(contents, plugins = []) {
  const result = await build({
    stdin: { contents, resolveDir: ROOT, loader: 'tsx' },
    bundle: true,
    write: false,
    format: 'esm',
    platform: 'node',
    target: 'node20',
    jsx: 'automatic',
    logLevel: 'silent',
    loader: { '.css': 'empty' },
    define: { 'process.env.NODE_ENV': '"production"', 'import.meta.env.DEV': 'false', __APP_VERSION__: '"test"' },
    plugins,
  });
  return import(`data:text/javascript;base64,${Buffer.from(result.outputFiles[0].text).toString('base64')}`);
}

/** الوحدتان كما هما، أو بطفرة: نصٌّ يوجد في ملفّه مرّة واحدة بالضبط يُبدَّل (وإلّا فالطفرة لا تطفر شيئاً ويفشل الفحص). */
function exportModules(mutant) {
  const plugins = mutant
    ? [
        {
          name: 'mutant',
          setup(b) {
            b.onLoad({ filter: /[\\/]src[\\/]lib[\\/]export[\\/](xlsx|tableRead)\.ts$/ }, (args) => {
              const source = readFileSync(args.path, 'utf8');
              if (path.basename(args.path) !== mutant.file) return { contents: source, loader: 'ts' };
              const parts = source.split(mutant.from);
              if (parts.length !== 2) throw new Error(`${mutant.id}: the text is in ${mutant.file} ${parts.length - 1} times`);
              return { contents: parts.join(mutant.to), loader: 'ts' };
            });
          },
        },
      ]
    : [];
  return load("export { buildXlsx } from './src/lib/export/xlsx.ts'; export { readTable } from './src/lib/export/tableRead.ts';", plugins);
}

const S = (v) => ({ t: 's', v });
const N = (v, dec = 0) => ({ t: 'n', v, dec });
/** نسبةٌ قيمتها كسر («0.8514» تُرى 85.14%)، وصفرٌ يُرى شرطة. */
const P = (v, dec = 0) => ({ t: 'n', v, dec, fmt: 'pct' });
const ZERO = { t: 'n', v: '0', dec: 0, fmt: 'dash' };

function deepFreeze(value) {
  if (value && typeof value === 'object') {
    Object.freeze(value);
    for (const inner of Object.values(value)) deepFreeze(inner);
  }
  return value;
}


/** قيمة الخلية كما كُتبت: نصّ، أو رقم بنصّه، أو null للفارغة. */
const valueOf = (cell) => (cell?.type === 'inlineStr' ? S(cell.text) : cell?.v != null ? { n: cell.v } : null);
const wantOf = (cell) => (cell === null ? null : cell.t === 's' ? S(cell.v) : { n: cell.v });

/** النمط محلولاً إلى معناه (لا إلى رقمه): التنسيق، والخطّ، والتعبئة، والحدّ الأعلى والبقية، والمحاذاة، والالتفاف. */
function styleOf(styles, index) {
  const xf = kids(find(styles, 'cellXfs'), 'xf')[index];
  if (!xf) return { missing: index };
  const font = kids(find(styles, 'fonts'), 'font')[Number(xf.attrs.fontId)];
  const fill = kids(find(styles, 'fills'), 'fill')[Number(xf.attrs.fillId)];
  const border = kids(find(styles, 'borders'), 'border')[Number(xf.attrs.borderId)];
  const format = xf.attrs.numFmtId === '0' ? 'General' : kids(find(styles, 'numFmts'), 'numFmt').find((one) => one.attrs.numFmtId === xf.attrs.numFmtId)?.attrs.formatCode;
  const align = kids(xf, 'alignment')[0]?.attrs ?? {};
  const pattern = find(fill, 'patternFill');
  return {
    format,
    size: find(font, 'sz')?.attrs.val,
    bold: Boolean(find(font, 'b')),
    color: find(font, 'color')?.attrs.rgb,
    fill: pattern?.attrs.patternType === 'solid' ? find(pattern, 'fgColor')?.attrs.rgb : null,
    top: find(border, 'top')?.attrs.style ?? null,
    sides: ['left', 'right', 'bottom'].map((side) => find(border, side)?.attrs.style ?? '-').join(' '),
    halign: align.horizontal ?? null,
    wrap: align.wrapText === '1',
  };
}

const PLAIN = ['#,##0', '#,##0.0', '#,##0.00', '#,##0.000', '#,##0.0000'];
/** التنسيقات بترتيب أرقامها (164…): العاديّ ثمّ النسبة ثمّ الصفر شرطةً، لكلّ مراتب من 0 إلى 4. */
const FORMATS = [...PLAIN, ...PLAIN.map((code) => `${code}%`), ...PLAIN.map((code) => `${code};-${code};"-"`)];
const formatOf = (cell) => FORMATS[(cell.fmt === 'pct' ? 5 : cell.fmt === 'dash' ? 10 : 0) + cell.dec];
const SECTION_LOOK = {
  head: { size: '12', bold: true, color: 'FF0F254A', fill: 'FFD9E8FF', top: 'thin' },
  body: { size: '12', bold: false, color: 'FF0F1E35', fill: null, top: 'thin' },
  foot1: { size: '12', bold: true, color: 'FF0F254A', fill: 'FFEEF5FF', top: 'double' },
  foot: { size: '12', bold: true, color: 'FF0F254A', fill: 'FFEEF5FF', top: 'thin' },
};

/** ما يجب أن تبدو عليه خلية جدول: الرأس غامق على لون العلامة في الوسط ويلتفّ، والرقم بمراتبه يميناً، والنصّ يميناً ويلتفّ فوق أربعين حرفاً. */
function lookOf(section, cell) {
  const { size, bold, color, fill, top } = SECTION_LOOK[section];
  const number = cell?.t === 'n';
  return {
    format: number ? formatOf(cell) : 'General',
    size,
    bold,
    color,
    fill,
    top,
    sides: 'thin thin thin',
    halign: number || section !== 'head' ? 'right' : 'center',
    wrap: !number && (section === 'head' || (cell !== null && Array.from(cell.v).length > 40)),
  };
}

// ── عيّنات الكاتب ───────────────────────────────────────────────────────────────────────────────────────────────────

const LONG_NOTE = 'ملاحظة طويلة جدّاً تتجاوز أربعين حرفاً لتلتفّ داخل خليّتها في إكسل';
const SHORT_TRICKY = 'بيع & توصيل <عاجل> "مدفوعة"';
const LETTERS = ['A', 'B', 'C', 'D', 'E', 'F', 'G'];

const STATEMENT = {
  name: 'كشف الجهة',
  title: 'كشف الجهة: جلال للأعلاف',
  subtitle: 'مزرعة النور \u{B7} 01/11/2026 \u{2013} 30/11/2026',
  head: [[S('التاريخ'), S('المستند'), S('البيان'), S('الكمية'), S('الكلفة'), S('عليه'), S('الرصيد')]],
  body: [
    [S('01/11/2026'), S('FD-1'), S(SHORT_TRICKY), N('1250.500', 3), N('480.8333', 4), N('1250000.00', 2), N('1250000.00', 2)],
    [S('02/11/2026'), S('MS-7'), S(LONG_NOTE), N('-3'), N('12.5', 1), null, N('-0.75', 2)],
    [S('تفصيل: كيس 50 كغم \u{D7} 25، وصلت ناقصة كيسين'), null, null, null, null, null, null],
  ],
  foot: [
    [S('المجموع'), null, null, N('1247.500', 3), null, N('1250000.00', 2), N('-0.75', 2)],
    [S('لنا عند الناس'), null, null, null, null, null, N('12500.00', 2)],
  ],
  merges: [
    { r: 3, c: 0, rows: 1, cols: 7 },
    { r: 4, c: 0, rows: 1, cols: 3 },
    { r: 5, c: 0, rows: 1, cols: 6 },
  ],
};
const GROUPED = {
  name: 'Sheet',
  head: [
    [S('التاريخ'), S('الإنتاج'), null, S('الهلاكات')],
    [null, S('كارتون'), S('طبقة'), null],
  ],
  body: [[S('13/11/2026'), N('20'), N('3'), N('2')]],
  foot: [],
  merges: [
    { r: 0, c: 0, rows: 2, cols: 1 },
    { r: 0, c: 1, rows: 1, cols: 2 },
    { r: 0, c: 3, rows: 2, cols: 1 },
  ],
};
const BLANK = { name: '', head: [], body: [], foot: [] };
const BOOK = deepFreeze([STATEMENT, GROUPED, BLANK]);

const OOXML = 'http://schemas.openxmlformats.org/';
const MAIN_NS = `${OOXML}spreadsheetml/2006/main`;
const REL_NS = `${OOXML}officeDocument/2006/relationships`;
const SHEET_TYPE = 'application/vnd.openxmlformats-officedocument.spreadsheetml.';

function writerSuite(m, t) {
  // W1 الملفّ: أجزاؤه بترتيبها، وكلّ مدخل STORE بالعلم 11 وتاريخ ثابت وCRC صحيح، متلاصقة.
  const bytes = m.buildXlsx(BOOK);
  const { files, problems, trees, broken } = open(bytes);
  t.same(problems, [], 'W1 بنية ZIP: الرؤوس = الدليل، وCRC-32، والتلاصق');
  t.same(
    files.map((file) => file.name),
    ['[Content_Types].xml', '_rels/.rels', 'xl/workbook.xml', 'xl/_rels/workbook.xml.rels', 'xl/styles.xml', 'xl/worksheets/sheet1.xml', 'xl/worksheets/sheet2.xml', 'xl/worksheets/sheet3.xml'],
    'W1 الأجزاء بترتيبها',
  );
  t.same(
    files.map((file) => [file.made, file.need, file.flags, file.method, file.time, file.date, file.csize === file.usize, file.extra, file.comment, file.disk, file.internal, file.external]),
    files.map(() => [20, 20, 0x800, 0, 0, 0x21, true, 0, 0, 0, 0, 0]),
    'W1 كلّ مدخل: الإصدار 2.0، والاسم UTF-8 (العلم 11)، وSTORE، و1980-01-01 00:00، بلا إضافات',
  );
  t.ok(Buffer.from(bytes).equals(Buffer.from(m.buildXlsx(BOOK))), 'W1 البايتات نفسها في كلّ مرّة');

  // W2 كلّ جزء XML صالح.
  t.same(broken, [], 'W2 كلّ جزء XML صالح');
  if (broken.length || problems.length) return;

  // W3 الأنواع والعلاقات والأسماء.
  const types = trees['[Content_Types].xml'];
  const defaults = Object.fromEntries(kids(types, 'Default').map((one) => [one.attrs.Extension, one.attrs.ContentType]));
  const overrides = Object.fromEntries(kids(types, 'Override').map((one) => [one.attrs.PartName, one.attrs.ContentType]));
  t.same(
    [types.name, types.attrs.xmlns, defaults],
    ['Types', `${OOXML}package/2006/content-types`, { rels: 'application/vnd.openxmlformats-package.relationships+xml', xml: 'application/xml' }],
    'W3 الأنواع الافتراضية',
  );
  t.same(
    overrides,
    {
      '/xl/workbook.xml': `${SHEET_TYPE}sheet.main+xml`,
      '/xl/styles.xml': `${SHEET_TYPE}styles+xml`,
      '/xl/worksheets/sheet1.xml': `${SHEET_TYPE}worksheet+xml`,
      '/xl/worksheets/sheet2.xml': `${SHEET_TYPE}worksheet+xml`,
      '/xl/worksheets/sheet3.xml': `${SHEET_TYPE}worksheet+xml`,
    },
    'W3 نوع كلّ جزء',
  );
  t.same(
    kids(trees['_rels/.rels'], 'Relationship').map((one) => one.attrs),
    [{ Id: 'rId1', Type: `${REL_NS}/officeDocument`, Target: 'xl/workbook.xml' }],
    'W3 علاقة الحزمة إلى الكتاب',
  );
  const rels = kids(trees['xl/_rels/workbook.xml.rels'], 'Relationship').map((one) => one.attrs);
  t.ok(rels.length === 4 && rels.every((one) => files.some((file) => file.name === `xl/${one.Target}`)), 'W3 كلّ علاقة في الكتاب إلى جزء موجود');
  const book = trees['xl/workbook.xml'];
  t.same([book.attrs.xmlns, book.attrs['xmlns:r']], [MAIN_NS, REL_NS], 'W3 فضاءا أسماء الكتاب');
  t.same(
    kids(find(book, 'sheets'), 'sheet').map((one) => [one.attrs.name, one.attrs.sheetId, rels.find((rel) => rel.Id === one.attrs['r:id'])?.Target]),
    [
      ['كشف الجهة', '1', 'worksheets/sheet1.xml'],
      ['Sheet', '2', 'worksheets/sheet2.xml'],
      ['Sheet3', '3', 'worksheets/sheet3.xml'],
    ],
    'W3 الأوراق بأسمائها وعلاقاتها (والاسم الفارغ SheetN)',
  );
  t.ok(rels.some((one) => one.Type === `${REL_NS}/styles` && one.Target === 'styles.xml'), 'W3 علاقة الأنماط');
  t.same(
    [book.children.map((child) => child.name), kids(find(book, 'definedNames'), 'definedName').map((one) => [one.attrs.name, one.attrs.localSheetId, one.text])],
    [
      ['bookViews', 'sheets', 'definedNames'],
      [
        ['_xlnm.Print_Titles', '0', "'كشف الجهة'!$3:$3"],
        ['_xlnm.Print_Titles', '1', "'Sheet'!$1:$2"],
      ],
    ],
    'W3 رأس كلّ جدول يتكرّر في كلّ صفحة مطبوعة (تحت العنوان والسطر الثاني)، والورقة بلا رأس بلا تكرار',
  );

  // W4 الأنماط: العدّ = العناصر، وكلّ نمط يشير إلى موجود، والتعبئتان الأوليان كما يشترط إكسل، والتنسيقات بالمراتب، وArial في كلّ خطّ.
  const styles = trees['xl/styles.xml'];
  t.same(
    styles.children.map((child) => child.name),
    ['numFmts', 'fonts', 'fills', 'borders', 'cellStyleXfs', 'cellXfs', 'cellStyles'],
    'W4 ترتيب أقسام الأنماط',
  );
  for (const [list, item] of [['numFmts', 'numFmt'], ['fonts', 'font'], ['fills', 'fill'], ['borders', 'border'], ['cellStyleXfs', 'xf'], ['cellXfs', 'xf'], ['cellStyles', 'cellStyle']]) {
    const node = kids(styles, list)[0];
    t.eq(Number(node?.attrs.count), kids(node, item).length, `W4 count في ${list}`);
  }
  const fonts = kids(find(styles, 'fonts'), 'font');
  const fills = kids(find(styles, 'fills'), 'fill');
  const borders = kids(find(styles, 'borders'), 'border');
  const formats = kids(find(styles, 'numFmts'), 'numFmt');
  const xfs = kids(find(styles, 'cellXfs'), 'xf');
  t.ok(
    xfs.every(
      (xf) =>
        Number(xf.attrs.fontId) < fonts.length &&
        Number(xf.attrs.fillId) < fills.length &&
        Number(xf.attrs.borderId) < borders.length &&
        xf.attrs.xfId === '0' &&
        (xf.attrs.numFmtId === '0' || formats.some((one) => one.attrs.numFmtId === xf.attrs.numFmtId)),
    ),
    'W4 كلّ نمط خلية يشير إلى خطّ وتعبئة وحدّ وتنسيق موجودة',
  );
  t.same(
    fills.slice(0, 2).map((one) => find(one, 'patternFill')?.attrs.patternType),
    ['none', 'gray125'],
    'W4 التعبئتان الأوليان none وgray125',
  );
  t.same(
    formats.map((one) => [one.attrs.numFmtId, one.attrs.formatCode]),
    FORMATS.map((code, at) => [String(164 + at), code]),
    'W4 تنسيق لكلّ مراتب من 0 إلى 4 بفواصل الآلاف: العاديّ، والنسبة، والصفر شرطةً (قسم الصفر «-»)',
  );
  t.ok(fonts.every((one) => find(one, 'name')?.attrs.val === 'Arial'), 'W4 الخطّ Arial');

  // W5 الورقة الأولى: من اليمين ومختارة، والتثبيت تحت العنوان والسطر الثاني والرأس، وترتيب العناصر كما في المخطّط.
  const first = trees['xl/worksheets/sheet1.xml'];
  t.same([first.attrs.xmlns, first.attrs['xmlns:r']], [MAIN_NS, REL_NS], 'W5 فضاءا أسماء الورقة');
  t.same(
    first.children.map((child) => child.name),
    ['sheetPr', 'sheetViews', 'cols', 'sheetData', 'mergeCells', 'printOptions', 'pageMargins', 'pageSetup', 'headerFooter'],
    'W5 عناصر الورقة بترتيب المخطّط',
  );
  t.same(
    [find(first, 'pageSetUpPr')?.attrs, find(first, 'pageSetup')?.attrs, find(first, 'printOptions')?.attrs, find(first, 'oddFooter')?.text],
    [{ fitToPage: '1' }, { paperSize: '9', orientation: 'landscape', fitToWidth: '1', fitToHeight: '0' }, { horizontalCentered: '1' }, '&C&P / &N'],
    'W5 الطباعة: A4 بعرض صفحة واحدة، والجدول الأعرض من 80 حرفاً بالعرض، في الوسط، ورقم الصفحة من عددها',
  );
  t.same(
    Object.keys(find(first, 'pageMargins')?.attrs ?? {}),
    ['left', 'right', 'top', 'bottom', 'header', 'footer'],
    'W5 الهوامش بسماتها الستّ اللازمة',
  );
  const view = find(first, 'sheetView');
  t.same(view.attrs, { rightToLeft: '1', tabSelected: '1', workbookViewId: '0' }, 'W5 الورقة من اليمين لليسار ومختارة، وخطوط الشبكة ظاهرة');
  t.same(
    [kids(view, 'pane')[0]?.attrs, kids(view, 'selection')[0]?.attrs],
    [
      { ySplit: '3', topLeftCell: 'A4', activePane: 'bottomLeft', state: 'frozen' },
      { pane: 'bottomLeft', activeCell: 'A4', sqref: 'A4' },
    ],
    'W5 العنوان والسطر الثاني والرأس مثبّتة فوق ما يُمرَّر',
  );
  t.same(
    kids(find(first, 'cols'), 'col').map((one) => [one.attrs.min, one.attrs.max, one.attrs.width, one.attrs.customWidth]),
    [12, 9, 60, 11, 10, 14, 14].map((width, x) => [String(x + 1), String(x + 1), String(width), '1']),
    'W5 عرض كلّ عمود من أطول خلية فيه (بلا الدمج الأفقيّ)، والرقم بفواصله ومراتبه، بين 6 و60',
  );
  t.same(
    [find(first, 'mergeCells')?.attrs.count, kids(find(first, 'mergeCells'), 'mergeCell').map((one) => one.attrs.ref)],
    ['5', ['A1:G1', 'A2:G2', 'A6:G6', 'A7:C7', 'A8:F8']],
    'W5 الدمج: العنوان والسطر الثاني بعرض الجدول، ودمج الجدول تحتهما',
  );

  // W6 الخلايا: القيمة كما هي (الرقم بنصّه المضبوط في <v>)، والصفوف متتالية، والنمط بمعناه لكلّ قسم.
  const { rows, cells } = sheetCells(first);
  t.same(
    rows.map((row) => [row.attrs.r, row.attrs.ht ?? null, row.attrs.customHeight ?? null, kids(row, 'c').map((c) => c.attrs.r).join(' ')]),
    [
      ['1', '28', '1', 'A1'],
      ['2', '23', '1', 'A2'],
      ...[3, 4, 5, 6, 7, 8].map((n) => [String(n), null, null, LETTERS.map((letter) => `${letter}${n}`).join(' ')]),
    ],
    'W6 الصفوف: العنوان والسطر الثاني بارتفاعهما، وكلّ صفّ جدول بكلّ خلاياه بالترتيب',
  );
  t.same([valueOf(cells.get('A1')), valueOf(cells.get('A2'))], [S(STATEMENT.title), S(STATEMENT.subtitle)], 'W6 العنوان والسطر الثاني');
  const tableRows = [
    ['head', STATEMENT.head[0]],
    ...STATEMENT.body.map((row) => ['body', row]),
    ['foot1', STATEMENT.foot[0]],
    ['foot', STATEMENT.foot[1]],
  ];
  tableRows.forEach(([section, row], y) => {
    const n = y + 3;
    t.same(
      LETTERS.map((letter) => valueOf(cells.get(`${letter}${n}`))),
      row.map(wantOf),
      `W6 قيم الصفّ ${n} (${section})`,
    );
    t.same(
      LETTERS.map((letter) => styleOf(styles, cells.get(`${letter}${n}`)?.s)),
      row.map((cell) => lookOf(section, cell)),
      `W6 أنماط الصفّ ${n} (${section})`,
    );
  });
  t.same(
    [styleOf(styles, cells.get('A1').s), styleOf(styles, cells.get('A2').s)],
    [
      { format: 'General', size: '15', bold: true, color: 'FFFFFFFF', fill: 'FF0F52B3', top: null, sides: '- - -', halign: 'center', wrap: true },
      { format: 'General', size: '11', bold: false, color: 'FF0F1E35', fill: null, top: null, sides: '- - -', halign: 'center', wrap: true },
    ],
    'W6 العنوان 15 غامقاً أبيض على شريط العلامة، والسطر الثاني 11 باهتاً',
  );

  // W7 الورقة الثانية: رأس بسطرين بلا عنوان، والثالثة فارغة.
  const second = trees['xl/worksheets/sheet2.xml'];
  const secondView = find(second, 'sheetView');
  t.same(
    [secondView.attrs, kids(secondView, 'pane')[0]?.attrs, kids(find(second, 'mergeCells'), 'mergeCell').map((one) => one.attrs.ref)],
    [{ rightToLeft: '1', workbookViewId: '0' }, { ySplit: '2', topLeftCell: 'A3', activePane: 'bottomLeft', state: 'frozen' }, ['A1:A2', 'B1:C1', 'D1:D2']],
    'W7 رأس بسطرين: مثبّت تحتهما، والدمج كما هو، والورقة غير مختارة',
  );
  t.same(
    kids(find(second, 'sheetData'), 'row').map((row) => row.attrs.ht ?? null),
    [null, null, null],
    'W7 الدمج العموديّ في الرأس لا يرفع ارتفاع صفّه (عموده بعرض نصّه)',
  );
  const secondCells = sheetCells(second).cells;
  t.same(
    ['A1', 'B1', 'C1', 'D1', 'A2', 'B2', 'C2', 'D2'].map((ref) => valueOf(secondCells.get(ref))),
    [S('التاريخ'), S('الإنتاج'), null, S('الهلاكات'), null, S('كارتون'), S('طبقة'), null],
    'W7 خلايا الرأس بسطرين',
  );
  const third = trees['xl/worksheets/sheet3.xml'];
  t.same(
    [third.children.map((child) => child.name), find(third, 'sheetView')?.children.length, find(third, 'sheetData')?.children.length],
    [['sheetPr', 'sheetViews', 'sheetData', 'printOptions', 'pageMargins', 'pageSetup', 'headerFooter'], 0, 0],
    'W7 الورقة الفارغة: بلا تثبيت ولا أعمدة ولا صفوف',
  );
  t.same(
    [find(second, 'pageSetup')?.attrs.orientation, find(third, 'pageSetup')?.attrs.orientation],
    ['portrait', 'portrait'],
    'W7 الجدول الضيّق بالطول',
  );

  // W8 النصّ: & < > " مرمّزة ويعود كما كان، والعربيّ والزوج البديل كما هما، وما لا يقبله XML يُحذف، والمسافات تبقى، والطويل يُقصّ عند حدّ إكسل.
  const tricky = 'A & B < C > D "E" \'F\' \u{2014} عربي \u{2713} \u{1F600}';
  const spaced = ' أوّلها مسافة\tوجدولة\nوسطر ';
  const texts = open(
    m.buildXlsx([
      {
        name: 'A & B',
        head: [],
        body: [[S(tricky)], [S('x\u{1}y\u{B}z\u{FFFE}w\u{D800}v\u{DC00}u')], [S(spaced)], [S('')], [S('a'.repeat(40000))], [S('\u{D83D}\u{DE00}x')]],
        foot: [],
      },
    ]),
  );
  t.same([texts.problems, texts.broken], [[], []], 'W8 الملفّ بنصوص صعبة صالح');
  if (!texts.broken.length) {
    const textCells = sheetCells(texts.trees['xl/worksheets/sheet1.xml']).cells;
    t.same(
      ['A1', 'A2', 'A3', 'A4', 'A5', 'A6'].map((ref) => textCells.get(ref)?.text),
      [tricky, 'xyzwvu', spaced, null, 'a'.repeat(32767), '\u{1F600}x'],
      'W8 النصّ يعود كما كان، والممنوع في XML 1.0 محذوف، والطويل عند 32,767',
    );
    t.same(
      [textCells.get('A1')?.space, textCells.get('A3')?.space, textCells.get('A4')?.type],
      [null, 'preserve', null],
      'W8 xml:space للمسافة في الطرف والجدولة والسطر وحدها، والنصّ الفارغ خلية بلا نصّ',
    );
    t.ok(
      texts.files.find((file) => file.name === 'xl/worksheets/sheet1.xml').text.includes('A &amp; B &lt; C &gt; D &quot;E&quot;'),
      'W8 & < > " مرمّزة في XML',
    );
    t.eq(kids(find(texts.trees['xl/workbook.xml'], 'sheets'), 'sheet')[0]?.attrs.name, 'A & B', 'W8 اسم الورقة مرمّز ويعود كما كان');
  }

  // W9 أسماء الأوراق كما يقبلها إكسل.
  const names = ['a[b]c:d*e?f/g\\h', 'Report', 'REPORT', 'History', "'quoted'", 'x'.repeat(40), 'x'.repeat(40), '   ', '\u{1}ctl\tx\n', 'كشف'.repeat(12), '\u{FFFE}\u{D800}'];
  const named = open(m.buildXlsx(names.map((name) => ({ name, head: [], body: [], foot: [] }))));
  t.same(
    kids(find(named.trees['xl/workbook.xml'], 'sheets'), 'sheet').map((one) => one.attrs.name),
    ['a(b)c-d-e-f-g-h', 'Report', 'REPORT (2)', 'History (2)', 'quoted', 'x'.repeat(31), `${'x'.repeat(27)} (2)`, 'Sheet8', 'ctl x', 'كشف'.repeat(12).slice(0, 31), 'Sheet11'],
    'W9 الأسماء: []:*?/\\ مستبدلة، و31 حرفاً، وبلا تكرار بلا فرق الحروف، وHistory محجوز، وبلا فاصلة عليا ولا مسافة في الطرفين، والفارغ (ولو بعد حذف ما لا يقبله XML) SheetN',
  );
  const quoted = open(m.buildXlsx([{ name: "O'Brien & <Co>", title: 'ع', head: [[S('a')], [S('b')]], body: [], foot: [] }]));
  t.same(
    [quoted.broken, kids(find(quoted.trees['xl/workbook.xml'], 'definedNames'), 'definedName').map((one) => one.text)],
    [[], ["'O''Brien & <Co>'!$2:$3"]],
    'W9 تكرار الرأس باسمٍ فيه فاصلة عليا (مضاعفة) و& و< مرمّزة، وتحت سطر العنوان',
  );

  // W10 العرض المعطى والحدّان، والارتفاع للنصّ المدموج.
  const sized = open(
    m.buildXlsx([
      { name: 'w', head: [[S('ab'), S('x'.repeat(100)), S('y'), S('z'), S('a')]], body: [[N('-1234567.5', 2), null, null, S('q'), null]], foot: [], widths: [0, 0, 30, 300] },
      {
        name: 'h',
        head: [],
        body: [[S('x'.repeat(50)), null]],
        foot: [[S('y'.repeat(50)), null]],
        merges: [
          { r: 0, c: 0, rows: 1, cols: 2 },
          { r: 1, c: 0, rows: 1, cols: 2 },
        ],
        widths: [10, 10],
      },
    ]),
  );
  t.same(
    kids(find(sized.trees['xl/worksheets/sheet1.xml'], 'cols'), 'col').map((one) => one.attrs.width),
    ['15', '60', '30', '255', '6'],
    'W10 العرض: الرقم بإشارته وفواصله ومراتبه، والأقصى 60، والمعطى (حتى 255)، والأدنى 6',
  );
  t.same(
    kids(find(sized.trees['xl/worksheets/sheet2.xml'], 'sheetData'), 'row').map((row) => [row.attrs.ht ?? null, row.attrs.customHeight ?? null]),
    [
      ['52', '1'],
      ['68', '1'],
    ],
    'W10 النصّ المدموج أفقيّاً يأخذ ارتفاع سطوره (إكسل لا يقيسه)، والغامق أعرض',
  );

  // W11 الرفض بصوت، والرقم بنصّه كما جاء.
  const one = (cell) => () => m.buildXlsx([{ name: 'x', head: [], body: [[cell]], foot: [] }]);
  for (const bad of ['1e5', '1,234', '', ' 12', '12 ', '12.', '.5', '+5', 'NaN', 'Infinity', '0x10', '\u{661}\u{662}', '1\u{2212}2']) {
    t.throws(one(N(bad)), `W11 يرفض الرقم «${bad}»`, /xlsx_bad_number/);
  }
  for (const dec of [5, -1, 1.5, '2', undefined]) t.throws(one({ t: 'n', v: '1', dec }), `W11 يرفض المراتب ${dec}`, /xlsx_bad_number/);
  t.throws(one(N('1.25', 1)), 'W11 يرفض كسراً أطول من مراتبه (لا يُخفى كسر)', /xlsx_bad_number/);
  t.throws(one({ t: 'n', v: 5, dec: 0 }), 'W11 الرقم نصّ لا number', /xlsx_bad_cell/);
  t.throws(one({ t: 's', v: 5 }), 'W11 النصّ نصّ', /xlsx_bad_cell/);
  t.throws(one({ t: 'x', v: '5' }), 'W11 نوع مجهول', /xlsx_bad_cell/);
  t.throws(() => m.buildXlsx([]), 'W11 بلا أوراق', /xlsx_no_sheets/);
  const exact = open(m.buildXlsx([{ name: 'x', head: [], body: [[N('12345678901234.5678', 4), N('1.20', 1), N('-0.5', 2)]], foot: [] }]));
  t.same(
    ['A1', 'B1', 'C1'].map((ref) => valueOf(sheetCells(exact.trees['xl/worksheets/sheet1.xml']).cells.get(ref))),
    [{ n: '12345678901234.5678' }, { n: '1.20' }, { n: '-0.5' }],
    'W11 الرقم بنصّه كما جاء (لا يمرّ برقم عائم)، والصفر الزائد بعد مراتبه مقبول',
  );
  const grid = { name: 'm', head: [[S('a'), null, S('c')]], body: [[S('x'), S('y'), S('z')]], foot: [] };
  const merge = (...merges) => () => m.buildXlsx([{ ...grid, merges }]);
  const badMerges = [
    [[{ r: 0, c: 0, rows: 1, cols: 3 }], 'يغطّي خلية فيها قيمة'],
    [[{ r: 0, c: 0, rows: 2, cols: 1 }], 'يغطّي خلية تحته فيها قيمة'],
    [[{ r: 0, c: 0, rows: 1, cols: 2 }, { r: 0, c: 1, rows: 1, cols: 1 }], 'يتداخل'],
    [[{ r: 1, c: 2, rows: 1, cols: 2 }], 'خارج الأعمدة'],
    [[{ r: 1, c: 0, rows: 2, cols: 1 }], 'خارج الصفوف'],
    [[{ r: 0, c: 0, rows: 0, cols: 2 }], 'بلا صفوف'],
    [[{ r: 0.5, c: 0, rows: 1, cols: 2 }], 'موضع بكسر'],
    [[{ r: -1, c: 0, rows: 1, cols: 1 }], 'موضع سالب'],
  ];
  for (const [merges, why] of badMerges) t.throws(merge(...merges), `W11 يرفض دمجاً ${why}`, /xlsx_bad_merge/);
  const merged = open(merge({ r: 0, c: 0, rows: 1, cols: 2 }, { r: 1, c: 1, rows: 1, cols: 1 })());
  t.same(
    kids(find(merged.trees['xl/worksheets/sheet1.xml'], 'mergeCells'), 'mergeCell').map((one) => one.attrs.ref),
    ['A1:B1'],
    'W11 الدمج الصالح بلا عنوان، والدمج بخلية واحدة لا يُكتب',
  );

  // W12 ارتفاع الصفّ بحدّ إكسل (409 نقاط، وما فوقه يرفضه إكسل أو يقصّه): العنوان والسطر الثاني والتفصيل المدموج الطويل جدّاً، والقصير كما هو.
  const tall = open(
    m.buildXlsx([
      {
        name: 'tall',
        title: '\u{639}'.repeat(4000),
        subtitle: '\u{633}'.repeat(4000),
        head: [[S('a'), S('b')]],
        body: [[S('\u{62A}'.repeat(3000)), null], [S('x'.repeat(50)), null], [S('y'), S('z')]],
        foot: [],
        merges: [
          { r: 1, c: 0, rows: 1, cols: 2 },
          { r: 2, c: 0, rows: 1, cols: 2 },
        ],
        widths: [10, 10],
      },
    ]),
  );
  t.same(
    [tall.problems, tall.broken, kids(find(tall.trees['xl/worksheets/sheet1.xml'], 'sheetData'), 'row').map((row) => row.attrs.ht ?? null)],
    [[], [], ['409', '409', null, '409', '52', null]],
    'W12 ارتفاع الصفّ لا يتجاوز 409 نقاط (حدّ إكسل): العنوان والسطر الثاني والتفصيل المدموج الطويل جدّاً، والأقصر بارتفاع سطوره',
  );

  // W13 النسبة والصفر شرطةً: القيمة كما جاءت (النسبة كسراً)، والتنسيق بالشكل والمراتب، والعرض من النصّ المرئيّ («100.00%»)، والرفض بصوت.
  const shapes = [P('0.8514', 2), ZERO, P('-12.345', 1), { t: 'n', v: '1250.500', dec: 3, fmt: 'dash' }];
  const shaped = open(m.buildXlsx([{ name: 'shapes', head: [], body: [shapes], foot: [[P('1.0000', 2), null, null, null]] }]));
  t.same([shaped.problems, shaped.broken], [[], []], 'W13 الملفّ بالنسبة والصفر شرطةً صالح');
  if (!shaped.broken.length) {
    const shapedSheet = shaped.trees['xl/worksheets/sheet1.xml'];
    const shapedCells = sheetCells(shapedSheet).cells;
    const shapedStyles = shaped.trees['xl/styles.xml'];
    t.same(
      ['A1', 'B1', 'C1', 'D1', 'A2'].map((ref) => [valueOf(shapedCells.get(ref)), styleOf(shapedStyles, shapedCells.get(ref)?.s)]),
      [...shapes.map((cell) => [wantOf(cell), lookOf('body', cell)]), [wantOf(P('1.0000', 2)), lookOf('foot1', P('1.0000', 2))]],
      'W13 القيمة بنصّها (النسبة كسراً)، والتنسيق «#,##0.00%» و«#,##0;-#,##0;"-"» بالمراتب، والنمط بقسمه',
    );
    t.same(
      kids(find(shapedSheet, 'cols'), 'col').map((one) => one.attrs.width),
      ['9', '6', '11', '11'],
      'W13 العرض من النصّ المرئيّ: «100.00%» سبعة، والصفر «-» واحد، و«-1,234.5%» تسعة',
    );
  }
  t.throws(one(P('0.85145', 2)), 'W13 يرفض نسبةً بكسرٍ أطول من مراتبها (بعد الضرب في مئة)', /xlsx_bad_number/);
  t.throws(one({ t: 'n', v: '1', dec: 0, fmt: 'x' }), 'W13 يرفض شكلاً مجهولاً', /xlsx_bad_cell/);
  t.same(
    valueOf(sheetCells(open(m.buildXlsx([{ name: 'x', head: [], body: [[P('0.851400', 2)]], foot: [] }])).trees['xl/worksheets/sheet1.xml']).cells.get('A1')),
    { n: '0.851400' },
    'W13 والصفر الزائد بعد مراتبها مقبول',
  );
}

// ── عيّنات القارئ: DataTable الحقيقيّ ──────────────────────────────────────────────────────────────────────────────────

const STORE_KINDS = ['text', 'text', 'skip', 'number', 'number', 'text'];
const SHEET_KINDS = ['text', 'number', 'number', 'number', 'text'];

/** الجداول مرسومةً مرّة واحدة بـreact-dom/client في DOM الفحوص، ثمّ تُقرأ لكلّ طفرة. */
function renderTables(ui) {
  const h = ui.h;
  const n = (text) => h(ui.Num, null, text);
  const mount = (props) => {
    const box = globalThis.document.createElement('div');
    globalThis.document.body.appendChild(box);
    const root = ui.createRoot(box);
    ui.flushSync(() => root.render(h(ui.DataTable, props)));
    return descendants(box).find((node) => node.localName === 'table');
  };
  const storeColumns = [
    { key: 'name', header: 'المادّة', cell: (row) => h('a', { href: `/inventory/item/${row.id}` }, row.name) },
    { key: 'code', header: 'الباركود', cell: (row) => row.code },
    { key: 'act', header: 'إجراء', cell: () => [h('a', { key: 'open', href: '#' }, 'افتح'), h('button', { key: 'drop', type: 'button' }, 'احذف')] },
    { key: 'qty', header: 'الكمية (كغم)', kind: 'number', cell: (row) => n(row.qty), total: n('1,247.500') },
    { key: 'value', header: 'القيمة', kind: 'number', cell: (row) => n(row.value), total: n('694,579.56') },
    { key: 'note', header: 'الملاحظات', wrap: true, cell: (row) => row.note },
  ];
  const storeRows = [
    {
      id: 'i1',
      name: 'ذرة صفراء',
      code: '6281001234567',
      qty: '1,250.500',
      value: '694,579.56',
      note: [h('span', { key: 1 }, 'وصلت ناقصة'), h('span', { key: 2, className: 'sr-only' }, ' (لقارئ الشاشة)'), h('button', { key: 3, type: 'button', 'aria-label': 'عدّل' }, '\u{270E}')],
    },
    { id: 'i2', name: 'كسبة صويا', code: '007123', qty: '-3.000', value: '\u{2014}', note: '' },
    { id: 'i3', name: 'زيت', code: '', qty: '12 كارتون و5 طبقات', value: '0.00', note: LONG_NOTE },
    { id: 'i4', name: 'نخالة', code: '0', qty: '\u{2066}-5.000\u{2069}', value: '1,000,000.00', note: 'نقص \u{2066}-5\u{2069} كغم' },
  ];
  const store = {
    caption: 'رصيد المخزن',
    columns: storeColumns,
    rowKey: (row) => row.id,
    empty: 'لا موادّ.',
    totalLabel: 'المجموع',
  };
  const sheetColumns = [
    {
      key: 'day',
      header: 'التاريخ',
      cell: (row) => h('span', { className: 'flex flex-col' }, h('span', null, row.on), row.label ? h('span', { className: 'text-xs' }, row.label) : null),
    },
    { key: 'cartons', header: 'كارتون', group: 'الإنتاج', kind: 'number', cell: (row) => n(row.cartons), total: n('45') },
    { key: 'trays', header: 'طبقة', group: 'الإنتاج', kind: 'number', cell: (row) => n(row.trays), total: n('7') },
    { key: 'dead', header: 'الهلاكات', kind: 'number', cell: (row) => n(row.dead), total: n('5') },
    { key: 'note', header: 'الملاحظات', wrap: true, cell: (row) => row.note },
  ];
  const sheetRows = [
    { on: '13/11/2026', label: 'اليوم', cartons: '20', trays: '3', dead: '2', note: 'تهوية' },
    { on: '12/11/2026', label: '', cartons: '25', trays: '4', dead: '3', note: '' },
  ];
  const oneColumn = [{ key: 'x', header: 'الاسم', cell: (row) => row.x }];
  const edgeColumns = [
    { key: 'i', header: '#', cell: (row) => String(row.i) },
    { key: 'v', header: '2026', kind: 'number', cell: (row) => row.text, total: '\u{2014}' },
  ];
  const textColumns = [
    { key: 'id', header: '#', cell: (row) => row.id },
    { key: 'node', header: 'النصّ', wrap: true, cell: (row) => row.node(h) },
  ];
  // خلية رقم بملاحظة موسومة (data-export-note) كجدول «منذ أن بدأنا» (dailyHistory)، والصفر الموسوم شرطةً (data-export-zero) كالرصيد اليوميّ.
  const note = (text) => h('span', { key: 'note', className: 'block text-xs', 'data-export-note': '' }, text);
  const noted = (value, text) => [h(ui.Num, { key: 'n' }, value), text ? note(text) : null];
  const notedColumns = [
    { key: 'day', header: 'التاريخ', cell: (row) => row.day },
    { key: 'flocks', header: 'الأفواج', kind: 'number', cell: (row) => noted(row.flocks, row.rounds) },
    { key: 'feed', header: 'صافي العلف (كغم)', kind: 'number', cell: (row) => noted(row.feed, row.unweighed), total: noted('3,401.0', 'وسطران بلا وزن') },
    { key: 'dead', header: 'النافق', kind: 'number', cell: (row) => n(row.dead), total: n('5') },
  ];
  const groupedNotedColumns = [
    { key: 'day', header: 'التاريخ', cell: (row) => row.on },
    { key: 'cartons', header: 'كارتون', group: 'الإنتاج', kind: 'number', cell: () => noted('20', 'ناقص طبقتين') },
    { key: 'trays', header: 'طبقة', group: 'الإنتاج', kind: 'number', cell: () => n('3') },
    { key: 'dead', header: 'الهلاكات', kind: 'number', cell: () => noted('2', 'منها واحد فرز') },
  ];
  const zeroColumns = [
    { key: 'name', header: 'المادّة', cell: (row) => row.name },
    { key: 'qty', header: 'الرصيد', kind: 'number', cell: (row) => row.qty(h) },
    { key: 'note', header: 'ملاحظة', cell: (row) => row.note?.(h) ?? '' },
  ];

  return {
    store: mount({
      ...store,
      rows: storeRows,
      footers: [{ key: 'own', label: 'لنا عند الناس', cells: { value: n('12,500.00') } }],
      subRow: (row) => (row.id === 'i1' ? 'تفصيل: كيس 50 كغم \u{D7} 25' : null),
      rowTone: (row) => (row.id === 'i2' ? 'warn' : null),
    }),
    empty: mount({ ...store, rows: [], footers: [{ key: 'own', label: 'لنا عند الناس', cells: { value: n('0.00') } }] }),
    sheet: mount({
      caption: 'ورقة البيّاض',
      title: 'قاعة (7)',
      columns: sheetColumns,
      rows: sheetRows,
      rowKey: (row) => row.on,
      empty: 'لا أيّام.',
      totalLabel: 'المجموع',
      headRows: ui.groupedHead,
      variant: 'official',
      size: 'sm',
    }),
    one: mount({ caption: 'واحد', columns: oneColumn, rows: [{ x: 'أ' }], rowKey: (row) => row.x, empty: 'لا شيء.' }),
    none: mount({ caption: 'واحد', columns: oneColumn, rows: [], rowKey: (row) => row.x, empty: 'لا شيء.' }),
    edges: mount({ caption: 'أرقام', columns: edgeColumns, rows: EDGES.map(([text], index) => ({ i: index + 1, text })), rowKey: (row) => String(row.i), empty: '-', totalLabel: 'المجموع' }),
    texts: mount({ caption: 'نصوص', columns: textColumns, rows: TEXTS, rowKey: (row) => row.id, empty: '-' }),
    noted: mount({
      caption: 'أيّام',
      columns: notedColumns,
      rows: NOTED_ROWS,
      rowKey: (row) => row.day,
      empty: '-',
      totalLabel: 'المجموع',
      subRow: (row) => (row.day === '13/11/2026' ? 'تفصيل اليوم' : null),
    }),
    groupedNoted: mount({ caption: 'ورقة', columns: groupedNotedColumns, rows: [{ on: '13/11/2026' }], rowKey: (row) => row.on, empty: '-', headRows: ui.groupedHead, variant: 'official' }),
    zeros: mount({ caption: 'الرصيد', columns: zeroColumns, rows: ZERO_ROWS, rowKey: (row) => row.name, empty: '-' }),
  };
}

const STORE_HEAD = [[S('المادّة'), S('الباركود'), S('الكمية (كغم)'), S('القيمة'), S('الملاحظات')]];
const STORE_BODY = [
  [S('ذرة صفراء'), S('6281001234567'), N('1250.500', 3), N('694579.56', 2), S('وصلت ناقصة')],
  [S('تفصيل: كيس 50 كغم \u{D7} 25'), null, null, null, null],
  [S('كسبة صويا'), S('007123'), N('-3.000', 3), null, null],
  [S('زيت'), null, S('12 كارتون و5 طبقات'), N('0.00', 2), S(LONG_NOTE)],
  [S('نخالة'), S('0'), N('-5.000', 3), N('1000000.00', 2), S('نقص \u{2066}-5\u{2069} كغم')],
];
const STORE_FOOT = [
  [S('المجموع'), null, N('1247.500', 3), N('694579.56', 2), null],
  [S('لنا عند الناس'), null, null, N('12500.00', 2), null],
];
const SHEET_BODY = [
  [S('13/11/2026 اليوم'), N('20'), N('3'), N('2'), S('تهوية')],
  [S('12/11/2026'), N('25'), N('4'), N('3'), null],
];

/** جدول بملاحظات موسومة بجانب أرقامه (كأيّام «منذ أن بدأنا»): صفٌّ بملاحظتين وتفصيل، وصفٌّ بلا ملاحظة و«—»، ومجموعٌ بملاحظة. */
const NOTED_ROWS = [
  { day: '13/11/2026', flocks: '3', rounds: 'الجولات 2 من 3', feed: '1,700.5', unweighed: 'وسطر واحد بلا وزن', dead: '2' },
  { day: '12/11/2026', flocks: '4', rounds: '', feed: '\u{2014}', unweighed: '', dead: '3' },
];
const NOTED = {
  head: [[S('التاريخ'), S('الأفواج'), S('ملاحظة الأفواج'), S('صافي العلف (كغم)'), S('ملاحظة صافي العلف (كغم)'), S('النافق')]],
  body: [
    [S('13/11/2026'), N('3'), S('الجولات 2 من 3'), N('1700.5', 1), S('وسطر واحد بلا وزن'), N('2')],
    [S('تفصيل اليوم'), null, null, null, null, null],
    [S('12/11/2026'), N('4'), null, null, null, N('3')],
  ],
  foot: [[S('المجموع'), null, null, N('3401.0', 1), S('وسطران بلا وزن'), N('5')]],
  merges: [
    { r: 2, c: 0, rows: 1, cols: 6 },
    { r: 4, c: 0, rows: 1, cols: 3 },
  ],
};
/** الصفر الموسوم شرطةً في عمود الأرقام وفي عمود نصّ، والشرطة بلا وسم، و«—»، والرقم. */
const ZERO_ROWS = [
  { name: 'ذرة', qty: (h) => h('span', { 'data-export-zero': '' }, '-'), note: (h) => h('span', { 'data-export-zero': '' }, '-') },
  { name: 'صويا', qty: () => '-' },
  { name: 'زيت', qty: () => '\u{2014}' },
  { name: 'نخالة', qty: (h) => h('bdi', { dir: 'ltr' }, '1,250.500') },
];

/** خلايا عمود الأرقام: شكل منسّقات format.ts وحده رقم، وكلّ ما سواه نصّ كما هو. */
const EDGES = [
  ['0', N('0')],
  ['1234', N('1234')],
  ['1,234', N('1234')],
  ['-1,234,567.0001', N('-1234567.0001', 4)],
  ['0.50', N('0.50', 2)],
  ['123456789012345', N('123456789012345')],
  ['\u{2066}-1,000\u{2069}', N('-1000')],
  ['\u{200F}12\u{200E}', N('12')],
  ['12.', S('12.')],
  ['.5', S('.5')],
  ['1,23', S('1,23')],
  ['12,3456', S('12,3456')],
  ['0,5', S('0,5')],
  ['007', S('007')],
  ['+5', N('5')],
  ['\u{2066}+12\u{2069}', N('12')],
  ['+1,234.50', N('1234.50', 2)],
  ['\u{2212}100.000', N('-100.000', 3)],
  ['\u{2212}0', N('-0')],
  ['85.14%', P('0.8514', 2)],
  ['100.00%', P('1.0000', 2)],
  ['0%', P('0.00')],
  ['5%', P('0.05')],
  ['1,234.5%', P('12.345', 1)],
  ['\u{2212}3.5%', P('-0.035', 1)],
  ['\u{2066}12.5%\u{2069}', P('0.125', 1)],
  ['12.34567%', S('12.34567%')],
  ['5 %', S('5 %')],
  ['%5', S('%5')],
  ['5%%', S('5%%')],
  ['++5', S('++5')],
  ['+-5', S('+-5')],
  ['+', S('+')],
  ['\u{2212}', S('\u{2212}')],
  ['%', S('%')],
  ['1.23456', S('1.23456')],
  ['1234567890123456', S('1234567890123456')],
  ['1 234', S('1 234')],
  ['5 كغم', S('5 كغم')],
  ['\u{661}\u{662}\u{663}', S('\u{661}\u{662}\u{663}')],
  ['\u{2212}5', N('-5')],
  ['-', S('-')],
  ['\u{2014}', null],
  ['', null],
  ['   ', null],
  ['\u{2066}\u{2069}', null],
];

/** نصّ الخلية كما يُرى: الكتل وأبناء flex مفصولة، وبلا sr-only والمخفيّ وما لا يُطبع والأزرار والرسوم وعناصر النماذج، والروابط تبقى. */
const TEXTS = [
  { id: 't1', node: (h) => [h('div', { key: 1 }, 'سطر 1'), h('div', { key: 2 }, 'سطر 2')], want: S('سطر 1 سطر 2') },
  { id: 't2', node: (h) => h('span', { className: 'sr-only sm:not-sr-only' }, 'ظاهر في الحاسوب'), want: S('ظاهر في الحاسوب') },
  { id: 't3', node: (h) => [h('span', { key: 1, hidden: true }, 'مخفي'), 'نصّ'], want: S('نصّ') },
  { id: 't4', node: (h) => [h('svg', { key: 1 }, h('title', null, 'أيقونة')), 'تمّ'], want: S('تمّ') },
  { id: 't5', node: (h) => [h('a', { key: 1, href: '#' }, 'رابط'), ' و', h('b', { key: 2 }, 'غامق')], want: S('رابط وغامق') },
  { id: 't6', node: (h) => ['أ', h('br', { key: 1 }), 'ب'], want: S('أ ب') },
  { id: 't7', node: () => 'أ\n\t  ب  ', want: S('أ ب') },
  { id: 't8', node: (h) => [h('span', { key: 1, className: 'block' }, 'كتلة'), 'بعدها'], want: S('كتلة بعدها') },
  { id: 't9', node: (h) => h('span', { className: 'inline-flex gap-1' }, h('span', null, '13/11/2026'), h('span', null, 'اليوم')), want: S('13/11/2026 اليوم') },
  { id: 't10', node: (h) => [h('button', { key: 1, type: 'button' }, 'احذف'), h('input', { key: 2, defaultValue: 'x', readOnly: true })], want: null },
  { id: 't11', node: (h) => h('span', null, h('span', { className: 'sr-only' }, 'لقارئ الشاشة'), '\u{2014}'), want: null },
  { id: 't12', node: (h) => [h('span', { key: 1 }, 'سُلّم'), h('span', { key: 2, className: 'text-xs print:hidden' }, 'افتح المستند')], want: S('سُلّم') },
];

function readerSuite(m, t, dom) {
  t.same(
    m.readTable(dom.store, STORE_KINDS),
    {
      head: STORE_HEAD,
      body: STORE_BODY,
      foot: STORE_FOOT,
      merges: [
        { r: 2, c: 0, rows: 1, cols: 5 },
        { r: 6, c: 0, rows: 1, cols: 2 },
        { r: 7, c: 0, rows: 1, cols: 3 },
      ],
    },
    'R1 الجدول العاديّ: عمود الأفعال يغيب ويضيق كلّ دمج يعبره، والتفصيل نصّ بعرض الجدول، والمجاميع والتذييل، والباركود نصّ، والسالب و«—» وsr-only والزرّ',
  );
  t.same(
    m.readTable(dom.store, STORE_KINDS, { subRows: 'skip' }),
    {
      head: STORE_HEAD,
      body: STORE_BODY.filter((_, index) => index !== 1),
      foot: STORE_FOOT,
      merges: [
        { r: 5, c: 0, rows: 1, cols: 2 },
        { r: 6, c: 0, rows: 1, cols: 3 },
      ],
    },
    'R2 التفصيل متروكاً: يغيب ويعلو ما بعده',
  );
  t.same(
    m.readTable(dom.sheet, SHEET_KINDS),
    {
      head: [
        [S('التاريخ'), S('الإنتاج'), null, S('الهلاكات'), S('الملاحظات')],
        [null, S('كارتون'), S('طبقة'), null, null],
      ],
      body: SHEET_BODY,
      foot: [[S('المجموع'), N('45'), N('7'), N('5'), null]],
      merges: [
        { r: 0, c: 0, rows: 2, cols: 1 },
        { r: 0, c: 1, rows: 1, cols: 2 },
        { r: 0, c: 3, rows: 2, cols: 1 },
        { r: 0, c: 4, rows: 2, cols: 1 },
      ],
    },
    'R3 الجدول الرسميّ برأس بسطرين (groupedHead): المجموعة فوق أعمدتها، والعمود بلا مجموعة بارتفاع السطرين، وأبناء flex مفصولة',
  );
  t.same(
    m.readTable(dom.sheet, ['text', 'number', 'skip', 'number', 'text']),
    {
      head: [
        [S('التاريخ'), S('الإنتاج'), S('الهلاكات'), S('الملاحظات')],
        [null, S('كارتون'), null, null],
      ],
      body: SHEET_BODY.map((row) => row.filter((_, x) => x !== 2)),
      foot: [[S('المجموع'), N('45'), N('5'), null]],
      merges: [
        { r: 0, c: 0, rows: 2, cols: 1 },
        { r: 0, c: 2, rows: 2, cols: 1 },
        { r: 0, c: 3, rows: 2, cols: 1 },
      ],
    },
    'R4 عمودٌ متروك داخل مجموعة: المجموعة بعمود واحد بلا دمج',
  );
  t.same(
    m.readTable(dom.empty, STORE_KINDS),
    { head: STORE_HEAD, body: [], foot: [[S('لنا عند الناس'), null, null, N('0.00', 2), null]], merges: [{ r: 1, c: 0, rows: 1, cols: 3 }] },
    'R5 الجدول الفارغ: صفّ «لا موادّ» لا يُقرأ، والتذييل يبقى',
  );
  t.same(
    [m.readTable(dom.one, ['text']), m.readTable(dom.none, ['text'])],
    [
      { head: [[S('الاسم')]], body: [[S('أ')]], foot: [], merges: [] },
      { head: [[S('الاسم')]], body: [], foot: [], merges: [] },
    ],
    'R5 جدول بعمود واحد: صفّه خلية بلا امتداد مكتوب، والفارغ خلية بامتداد مكتوب',
  );
  const edges = m.readTable(dom.edges, ['text', 'number']);
  t.same([edges.head, edges.foot, edges.merges], [[[S('#'), S('2026')]], [[S('المجموع'), null]], []], 'R6 الرأس نصّ ولو كان رقماً، و«—» في المجاميع فارغة');
  EDGES.forEach(([text, want], index) => {
    t.same(edges.body[index], [S(String(index + 1)), want], `R6 عمود الأرقام «${text}»`);
  });
  const texts = m.readTable(dom.texts, ['text', 'text']);
  TEXTS.forEach((row, index) => t.same(texts.body[index], [S(row.id), row.want], `R7 النصّ كما يُرى (${row.id})`));
  t.throws(() => m.readTable(dom.store, ['text', 'text']), 'R8 أنواع لا تطابق أعمدة الجدول ترمي', /table_kinds_mismatch/);
  t.throws(() => m.readTable(dom.sheet, [...SHEET_KINDS, 'text']), 'R8 ولو زادت', /table_kinds_mismatch/);
  t.same(
    m.readTable(dom.noted, ['text', 'number', 'number', 'number']),
    NOTED,
    'R9 خلية رقم بملاحظة موسومة: الرقم رقمٌ يُجمع، والملاحظة نصٌّ في عمودٍ بعد عمودها «ملاحظة …» باسمه، والتفصيل وعنوان المجموع يتّسعان لعمود الملاحظة',
  );
  t.same(
    m.readTable(dom.groupedNoted, ['text', 'number', 'number', 'number']),
    {
      head: [
        [S('التاريخ'), S('الإنتاج'), null, null, S('الهلاكات'), S('ملاحظة الهلاكات')],
        [null, S('كارتون'), S('ملاحظة كارتون'), S('طبقة'), null, null],
      ],
      body: [[S('13/11/2026'), N('20'), S('ناقص طبقتين'), N('3'), N('2'), S('منها واحد فرز')]],
      foot: [],
      merges: [
        { r: 0, c: 0, rows: 2, cols: 1 },
        { r: 0, c: 1, rows: 1, cols: 3 },
        { r: 0, c: 4, rows: 2, cols: 1 },
        { r: 0, c: 5, rows: 2, cols: 1 },
      ],
    },
    'R9 والرأس بسطرين: عمود الملاحظة داخل مجموعة عموده (يتّسع دمجها) وعنوانه تحتها، وبارتفاع السطرين لعمودٍ بلا مجموعة',
  );
  t.same(
    m.readTable(dom.noted, ['text', 'number', 'number', 'number'], { subRows: 'skip' }).merges,
    [{ r: 3, c: 0, rows: 1, cols: 3 }],
    'R9 والتفصيل متروكاً: عنوان المجموع وحده يتّسع',
  );
  t.same(
    m.readTable(dom.zeros, ['text', 'number', 'text']),
    {
      head: [[S('المادّة'), S('الرصيد'), S('ملاحظة')]],
      body: [
        [S('ذرة'), ZERO, S('-')],
        [S('صويا'), S('-'), null],
        [S('زيت'), null, null],
        [S('نخالة'), N('1250.500', 3), null],
      ],
      foot: [],
      merges: [],
    },
    'R10 الصفر الموسوم شرطةً رقم 0 بشكل dash في عمود الأرقام وحده، والشرطة بلا وسم نصّ، و«—» فارغة (الغائب ليس صفراً)',
  );
}

function endToEndSuite(m, t, dom) {
  const parts = m.readTable(dom.store, STORE_KINDS);
  const { problems, trees, broken } = open(m.buildXlsx([{ name: 'المخزن', title: 'رصيد المخزن العامّ', subtitle: 'مزرعة النور \u{B7} 05/12/2026', ...parts }]));
  t.same([problems, broken], [[], []], 'E1 الملفّ من الجدول المرسوم صالح');
  if (broken.length) return;
  const sheet = trees['xl/worksheets/sheet1.xml'];
  const styles = trees['xl/styles.xml'];
  const { cells } = sheetCells(sheet);
  t.same(
    ['A3', 'B3', 'C3', 'D3', 'E3'].map((ref) => valueOf(cells.get(ref))),
    STORE_HEAD[0].map(wantOf),
    'E1 الرأس بلا عمود الأفعال',
  );
  t.same(
    [valueOf(cells.get('B4')), valueOf(cells.get('B6')), valueOf(cells.get('C4')), styleOf(styles, cells.get('C4').s).format, valueOf(cells.get('C6')), valueOf(cells.get('D7'))],
    [S('6281001234567'), S('007123'), { n: '1250.500' }, '#,##0.000', { n: '-3.000' }, { n: '0.00' }],
    'E1 الباركود والرمز بصفر بادئ نصّان، والكمية رقم بمراتبها وتنسيقها',
  );
  t.same(
    [kids(find(sheet, 'mergeCells'), 'mergeCell').map((one) => one.attrs.ref), kids(find(sheet, 'sheetView'), 'pane')[0]?.attrs.ySplit],
    [['A1:E1', 'A2:E2', 'A5:E5', 'A9:B9', 'A10:C10'], '3'],
    'E1 الدمج تحت العنوان والسطر الثاني، والتثبيت تحت الرأس',
  );
  t.same(
    ['A9', 'C9', 'A10', 'D10'].map((ref) => styleOf(styles, cells.get(ref)?.s).top),
    ['double', 'double', 'thin', 'thin'],
    'E1 الخطّ المزدوج فوق صفّ المجاميع وحده',
  );
  // E2 الملاحظة والصفر شرطةً والنسبة من الجدول المرسوم إلى الملفّ: الأرقام أرقامٌ بتنسيقها، والملاحظة نصٌّ بجانبها.
  const notedFile = open(m.buildXlsx([{ name: 'أيّام', title: 'أيّام', ...m.readTable(dom.noted, ['text', 'number', 'number', 'number']) }, { name: 'الرصيد', ...m.readTable(dom.zeros, ['text', 'number', 'text']) }]));
  t.same([notedFile.problems, notedFile.broken], [[], []], 'E2 الملفّ بالملاحظات والصفر شرطةً صالح');
  if (notedFile.broken.length) return;
  const days = sheetCells(notedFile.trees['xl/worksheets/sheet1.xml']).cells;
  const zeros = sheetCells(notedFile.trees['xl/worksheets/sheet2.xml']).cells;
  const notedStyles = notedFile.trees['xl/styles.xml'];
  t.same(
    [
      ['B2', 'C2', 'D2', 'E2'].map((ref) => valueOf(days.get(ref))),
      ['B3', 'C3', 'D3', 'E3'].map((ref) => valueOf(days.get(ref))),
      ['D6', 'E6', 'F6'].map((ref) => valueOf(days.get(ref))),
      kids(find(notedFile.trees['xl/worksheets/sheet1.xml'], 'mergeCells'), 'mergeCell').map((one) => one.attrs.ref),
    ],
    [
      [S('الأفواج'), S('ملاحظة الأفواج'), S('صافي العلف (كغم)'), S('ملاحظة صافي العلف (كغم)')],
      [{ n: '3' }, S('الجولات 2 من 3'), { n: '1700.5' }, S('وسطر واحد بلا وزن')],
      [{ n: '3401.0' }, S('وسطران بلا وزن'), { n: '5' }],
      ['A1:F1', 'A4:F4', 'A6:C6'],
    ],
    'E2 الأعداد أرقامٌ (يجمعها إكسل) وملاحظاتها نصٌّ بجانبها، والدمج يتّسع لأعمدة الملاحظات',
  );
  t.same(
    [valueOf(zeros.get('B2')), styleOf(notedStyles, zeros.get('B2')?.s).format, valueOf(zeros.get('B3')), styleOf(notedStyles, zeros.get('B5')?.s).format],
    [{ n: '0' }, '#,##0;-#,##0;"-"', S('-'), '#,##0.000'],
    'E2 الصفر الموسوم 0 بتنسيقٍ يُري الصفر «-»، والشرطة بلا وسم نصّ، والرقم بتنسيقه',
  );
}

async function suite(m, t, dom) {
  writerSuite(m, t);
  readerSuite(m, t, dom);
  endToEndSuite(m, t, dom);
}

// ── الطفرات ─────────────────────────────────────────────────────────────────────────────────────────────────────────

const MUTANTS = [
  { id: 'M1', file: 'xlsx.ts', from: 'rightToLeft="1"', to: 'rightToLeft="0"', why: 'الورقة من اليسار' },
  { id: 'M2', file: 'xlsx.ts', from: 'const split = top + sheet.head.length;', to: 'const split = sheet.head.length;', why: 'التثبيت ينسى العنوان' },
  { id: 'M3', file: 'xlsx.ts', from: 'return (crc ^ -1) >>> 0;', to: 'return crc >>> 0;', why: 'CRC-32 بلا عكسه الأخير' },
  { id: 'M4', file: 'xlsx.ts', from: '2 + FORMS.indexOf(cell.fmt) * 5 + cell.dec;', to: '2 + FORMS.indexOf(cell.fmt) * 5;', why: 'التنسيق لا يتبع المراتب' },
  { id: 'M5', file: 'xlsx.ts', from: "ch === '<' ? '&lt;'", to: "ch === '<' ? '<'", why: '< بلا ترميز' },
  { id: 'M6', file: 'xlsx.ts', from: "(ch === '[' ? '(' : ch === ']' ? ')' : '-')", to: 'ch', why: 'اسم الورقة بحروفه الممنوعة' },
  { id: 'M7', file: 'xlsx.ts', from: 'taken.has(name.toLowerCase())', to: 'taken.has(name)', why: 'التكرار بفرق الحروف الكبيرة' },
  { id: 'M8', file: 'xlsx.ts', from: " || /[1-9]/u.test(cell.v.split('.')[1]?.slice(places) ?? '')", to: '', why: 'كسر مخفيّ يمرّ' },
  { id: 'M9', file: 'xlsx.ts', from: '[0x800]', to: '[0]', why: 'الاسم بلا علم UTF-8' },
  { id: 'M10', file: 'xlsx.ts', from: '${letters[c]}${top + r + 1}:', to: '${letters[c]}${r + 1}:', why: 'الدمج ينسى العنوان' },
  { id: 'M11', file: 'xlsx.ts', from: 'seen(cell.v) > WRAP_AFTER', to: 'seen(cell.v) >= 0', why: 'كلّ نصّ يلتفّ' },
  { id: 'M12', file: 'xlsx.ts', from: 'section === 2 && !index ? 3 : section', to: 'section', why: 'بلا خطّ مزدوج فوق المجاميع' },
  { id: 'M13', file: 'xlsx.ts', from: "'!$${top + 1}:$${top + sheet.head.length}", to: "'!$1:$${sheet.head.length}", why: 'الرأس المكرَّر في الطباعة ينسى العنوان' },
  { id: 'M14', file: 'xlsx.ts', from: ".replace(/'/gu, \"''\")", to: '', why: 'الفاصلة العليا في اسم الورقة بلا مضاعفة' },
  { id: 'M15', file: 'xlsx.ts', from: "room(0, width) > 80 ? 'landscape' : 'portrait'", to: "'portrait'", why: 'الجدول العريض بالطول' },
  { id: 'M16', file: 'xlsx.ts', from: "cell?.t === 's' && cols > 1 ?", to: "cell?.t === 's' ?", why: 'الدمج العموديّ يرفع الصفّ' },
  { id: 'M17', file: 'xlsx.ts', from: 'heights.set(r, Math.min(MAX_HEIGHT, Math.max(heights.get(r) ?? 0, need * 16 + 4)));', to: 'heights.set(r, Math.max(heights.get(r) ?? 0, need * 16 + 4));', why: 'صفّ التفصيل أعلى من حدّ إكسل' },
  { id: 'M18', file: 'xlsx.ts', from: 'ht="${Math.min(MAX_HEIGHT, lines(seen(text) * factor, room(0, width) || 10) * line + 8)}"', to: 'ht="${lines(seen(text) * factor, room(0, width) || 10) * line + 8}"', why: 'العنوان أعلى من حدّ إكسل' },
  { id: 'M19', file: 'xlsx.ts', from: "form === 'pct' ? `${plain}%` :", to: "form === 'pct' ? plain :", why: 'النسبة بلا علامتها: 0.85 لا 85%' },
  { id: 'M20', file: 'xlsx.ts', from: '`${plain};-${plain};"-"`', to: 'plain', why: 'الصفر «0» لا «-» كالشاشة' },
  { id: 'M21', file: 'xlsx.ts', from: "const places = cell.dec + (cell.fmt === 'pct' ? 2 : 0);", to: 'const places = cell.dec;', why: 'النسبة الصالحة تُرفض' },
  { id: 'M22', file: 'xlsx.ts', from: " || !FORMS.includes(cell.fmt)", to: '', why: 'شكلٌ مجهول يمرّ' },
  { id: 'M23', file: 'xlsx.ts', from: ' + (pct ? 1 : 0);', to: ';', why: 'عرض النسبة بلا علامتها' },
  { id: 'R1', file: 'tableRead.ts', from: "kinds[xs[0] ?? -1] === 'number'", to: "kinds[xs[0] ?? -1] !== 'skip'", why: 'الباركود رقم' },
  { id: 'R2', file: 'tableRead.ts', from: 'cols: xs.length', to: 'cols: slot.cols', why: 'الدمج لا يضيق بالعمود المتروك' },
  { id: 'R3', file: 'tableRead.ts', from: "classes.includes('sr-only') &&", to: "classes.includes('sr-only-x') &&", why: 'نصّ قارئ الشاشة يتسرّب' },
  { id: 'R4', file: 'tableRead.ts', from: "'button', ", to: '', why: 'نصّ الزرّ يتسرّب' },
  { id: 'R5', file: 'tableRead.ts', from: " || bare === '\\u{2014}'", to: '', why: '«—» نصّ' },
  { id: 'R6', file: 'tableRead.ts', from: "const empty = section === 'tbody'", to: "const empty = section === 'none'", why: 'صفّ «لا شيء» يُقرأ' },
  { id: 'R7', file: 'tableRead.ts', from: "const digits = (match[2] ?? '').replace(/,/gu, '');", to: "const digits = match[2] ?? '';", why: 'الفواصل في الرقم' },
  { id: 'R8', file: 'tableRead.ts', from: '[1-9]\\d*|0)', to: '\\d+)', why: 'الصفر البادئ رقم' },
  { id: 'R9', file: 'tableRead.ts', from: "options.subRows === 'skip'", to: "options.subRows === 'none'", why: 'التفصيل لا يُترك' },
  { id: 'R10', file: 'tableRead.ts', from: "const bare = text.replace(BIDI, '');", to: 'const bare = text;', why: 'علامات الاتّجاه تمنع الرقم' },
  { id: 'R11', file: 'tableRead.ts', from: "? ` ${inner} ` : inner", to: '? inner : inner', why: 'الكتل بلا فاصل' },
  { id: 'R12', file: 'tableRead.ts', from: '.length <= 15', to: '.length <= 16', why: 'رقم أطول من دقّة إكسل' },
  { id: 'R13', file: 'tableRead.ts', from: "classes.includes('print:hidden') ||", to: '', why: 'ما لا يُطبع يتسرّب' },
  { id: 'R14', file: 'tableRead.ts', from: "match[1] === '-' || match[1] === '\\u{2212}' ? '-' : ''", to: "match[1] === '-' ? '-' : ''", why: 'علامة الطرح U+2212 موجبة' },
  { id: 'R15', file: 'tableRead.ts', from: '^([-+\\u{2212}])?', to: '^(-)?', why: '«+» و«−» نصّ لا يجمعه إكسل (X2)' },
  { id: 'R16', file: 'tableRead.ts', from: 'value: match[4] ?', to: 'value: false ?', why: 'النسبة رقمٌ مئة ضعف' },
  { id: 'R17', file: 'tableRead.ts', from: 'if (notes && element.getAttribute(NOTE_MARK) !== null) {', to: 'if (false) {', why: 'الملاحظة تجعل الرقم نصّاً' },
  { id: 'R18', file: 'tableRead.ts', from: 'if (numeric && marked(cell, ZERO_MARK))', to: 'if (false)', why: 'الصفر شرطةً نصّ' },
  { id: 'R19', file: 'tableRead.ts', from: 'if (numeric && marked(cell, ZERO_MARK))', to: 'if (marked(cell, ZERO_MARK))', why: 'الشرطة في عمود نصّ صفر' },
  { id: 'R20', file: 'tableRead.ts', from: '(m.cols > 1 && noted.includes(last) ? 1 : 0)', to: '0', why: 'الدمج لا يتّسع لعمود الملاحظة' },
  { id: 'R21', file: 'tableRead.ts', from: '  for (const m of parts.merges) if (m.cols === 1 && noted.includes(m.c)) merges.push({ ...m, c: shift(m.c) + 1 });\n', to: '', why: 'عنوان الملاحظة بلا امتداد عموده' },
  { id: 'R22', file: 'tableRead.ts', from: 'if (!m || (m.cols === 1 && m.r === y)) own = y;', to: 'own = y;', why: 'عنوان الملاحظة في الصفّ الأخير' },
  { id: 'R23', file: 'tableRead.ts', from: 'if (y >= heads) return [cell, note ? { t: \'s\', v: note } : null];', to: 'if (y >= heads) return [cell, null];', why: 'الملاحظة تضيع' },
];

export default async function (t) {
  const ui = await load(
    "export { createElement as h } from 'react'; export { createRoot } from 'react-dom/client'; export { flushSync } from 'react-dom'; export { DataTable, Num } from './src/components/ui/DataTable.tsx'; export { groupedHead } from './src/components/ui/groupedHead.tsx';",
  );
  const restore = installDom();
  try {
    const dom = renderTables(ui);
    await suite(await exportModules(null), t, dom);
    let caught = 0;
    for (const mutant of MUTANTS) {
      let m;
      try {
        m = await exportModules(mutant);
      } catch (error) {
        t.ok(false, `${mutant.id} لا تنطبق: ${error.message}`);
        continue;
      }
      const probe = createHarness();
      try {
        await suite(m, probe.t, dom);
      } catch {
        probe.t.ok(false, 'crashed');
      }
      const hit = probe.result().failures.length > 0;
      if (hit) caught += 1;
      t.ok(hit, `${mutant.id} (${mutant.why}) يمسكها الفحص`);
    }
    console.log(`  xlsx-export: ${caught} of ${MUTANTS.length} mutants caught`);
  } finally {
    restore();
  }
}
