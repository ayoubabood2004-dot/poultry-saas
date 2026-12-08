// شريط «إكسل» و«PDF» فوق كلّ جدول (عقد المرحلة ٢ «ت»، كلمة المالك 2026-12-05: «ملف اكسل وملف بي دي اف لكل شيء»): المصدر الحقيقيّ محزوماً بـesbuild
// (DataTable وحزمة التصدير lib/export وreportImage وpdf) بـreact-dom/client في DOM الفحوص، والبدائل وحدها: الجلسة (اسم المنشأة)، والتنبيه (يُسجَّل)،
// وhtml-to-image (toJpeg يعيد JPEG حقيقيّاً صغيراً ويسجّل النسخة المصوَّرة)، ونافذة المشاركة ورابط التنزيل، وتخطيطٌ مزيّف لعرض الورقة (لا تخطيط في
// DOM الفحوص: الإطار عرض الورقة ناقص حشوتها، والجدول عرض محتواه أو الإطار).
// F الوحدات: kindsOf (الأفعال actions وactions-… متروكة)، وfileName (ما لا يقبله نظام ملفّات وحروف التحكّم والاتّجاه، و80 حرفاً، وبلا نقطة في الطرفين)،
//   وtableOf (جدول الشريط المضغوط لا جدولٌ قبله)، وkeyedTables، وpageTitle وpageScope وscopeLine (الترتيب، وبلا «طُبع في»، وعنوان الصفحة مرّة)، وscopeRoot
//   (جدولٌ في قسمٍ بنطاقه، data-export-own-scope، بلا رأس الصفحة).
// B الشريط: زرّان مكتوبان بارتفاع الإصبع (h-11) لا يُطبعان، وبلا شريط لـexportable={false}؛ وأثناء التصدير «يُجهَّز…» والزرّان معطّلان فلا تصدير
//   ثانٍ؛ وتعذّر تحميل الحزمة جملةٌ تقول ذلك والشريط يعود: بلا نت «يحتاج اتصالاً أوّل مرّة»، وبالنت (اسمها القديم غاب بعد نشرٍ جديد) «أعد تحميل الصفحة»
//   (مراجعة المرحلة ٢ X6: جملة «بلا اتصال» كانت تُقال بالنت أيضاً).
// X إكسل من الصفحة: ورقة باسم الجدول وعنوانه، وسطر النطاق (عنوان الصفحة ثمّ ما تمرّره ثمّ المنشأة ووقت التصدير)، وعمود الأفعال متروك، والمجموع؛
//   واسم الملفّ العنوان واليوم، و«نُزِّل الملفّ» حين نُزّل.
// A «كلّ الصفحات»: exportAll يُنادى أوّلاً بالقارئ نفسه فالملفّ بالصفوف كلّها و«كلّ الصفحات» في نطاقه؛ وفشل التحميل تنبيه خطر بلا ملفّ؛ والجدول الذي
//   خرج من الصفحة أثناء التحميل لا يُصدَّر؛ والجدول الذي أعاد فلترُ الصفحة رسمَه أثناء التحميل يُصدَّر بعنوان آخر رسمٍ ونطاقه وصفوفه معاً.
// D الإرسال: لا شيء حين أُرسل أو أُغلقت النافذة، و«الملفّ جاهز» بزرّ «أرسل الملفّ» يرسل الملفّ نفسه حين رفض المتصفّح، وتنبيه خطر حين لم يخرج.
// P PDF: ورقة رسمية من أجزاء الجدول (المنشأة والعنوان والنطاق، بلا عمود الأفعال ولا ما لا يُرى)، قائمةً (720) للجدول الذي يسع A4، وأفقيّةً (1,050)
//   للأعرض، وأعرض منها بما يزيد؛ والملفّ PDF حقيقيّ بورقته (MediaBox)؛ والجدول الذي يُعاد رسمه بصفوف أخرى أثناء تحميل أنماط الورقة يُصدَّر بصفوف
//   ما قُرئ مع سطر النطاق. وتعذّر تحميل أنماط الورقة (بلا نت بعد «إكسل» حمّل الحزمة) يقول جملة الشريط نفسها بحالة الشبكة لا «لم يُصنع» وحدها (X6)؛
//   والورقة الأطول من حدّ نقاط اللوحة قطعٌ بالمقياس 1 تغطّيها بلا فجوة، والأطول من 100 صفحة تُرفض بلا رسم بجملة تقول «إكسل» (X1).
// K ملفّ بأوراق (exportBook): ورقة لكلّ جدول بعنوانه، والمنشأة في كلّ سطر نطاق.
// L الكسل: حزمة التصدير لا تُستورد إلّا بـimport()، وأنماط ورقتها كذلك، واسمهما خارج التثبيت المسبق.
// M طفرات في DataTable وrun وpaper وpdf (نصٌّ يوجد في ملفّه مرّة واحدة بالضبط يُبدَّل): كلّ طفرة يمسكها هذا الفحص نفسه.
import { build } from 'esbuild';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { descendants, fire, installDom, settle } from './dom.mjs';
import { createHarness } from './harness.mjs';
import { find, kids, open, sheetCells } from './xlsx-read.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
// JPEG حقيقيّ بثلاث نقاط عرضاً وأربع ارتفاعاً (من Pillow، كـpdf.test): الملفّ يُبنى منه بـsrc/lib/pdf.ts الحقيقيّ.
const JPEG = 'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAYEBQYFBAYGBQYHBwYIChAKCgkJChQODwwQFxQYGBcUFhYaHSUfGhsjHBYWICwgIyYnKSopGR8tMC0oMCUoKSj/2wBDAQcHBwoIChMKChMoGhYaKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCj/wAARCAAEAAMDASIAAhEBAxEB/8QAHwAAAQUBAQEBAQEAAAAAAAAAAAECAwQFBgcICQoL/8QAtRAAAgEDAwIEAwUFBAQAAAF9AQIDAAQRBRIhMUEGE1FhByJxFDKBkaEII0KxwRVS0fAkM2JyggkKFhcYGRolJicoKSo0NTY3ODk6Q0RFRkdISUpTVFVWV1hZWmNkZWZnaGlqc3R1dnd4eXqDhIWGh4iJipKTlJWWl5iZmqKjpKWmp6ipqrKztLW2t7i5usLDxMXGx8jJytLT1NXW19jZ2uHi4+Tl5ufo6erx8vP09fb3+Pn6/8QAHwEAAwEBAQEBAQEBAQAAAAAAAAECAwQFBgcICQoL/8QAtREAAgECBAQDBAcFBAQAAQJ3AAECAxEEBSExBhJBUQdhcRMiMoEIFEKRobHBCSMzUvAVYnLRChYkNOEl8RcYGRomJygpKjU2Nzg5OkNERUZHSElKU1RVVldYWVpjZGVmZ2hpanN0dXZ3eHl6goOEhYaHiImKkpOUlZaXmJmaoqOkpaanqKmqsrO0tba3uLm6wsPExcbHyMnK0tPU1dbX2Nna4uPk5ebn6Onq8vP09fb3+Pn6/9oADAMBAAIRAxEAPwD6pooooA//2Q==';
const ORG = 'مزرعة النور';
/** حشوة الورقة في التخطيط المزيّف: الإطار أضيق من الورقة بها. */
const PAD = 64;

const STUBS = {
  session: 'export const useSession = () => globalThis.__te.session; export const sessionStore = { get: () => globalThis.__te.session };',
  Toast: 'export const toast = (spec) => { globalThis.__te.toasts.push(spec); }; export function Toaster() { return null; }',
  image: 'export const toBlob = () => Promise.reject(new Error("toBlob_unused")); export const toJpeg = (node, options) => globalThis.__te.toJpeg(node, options);',
  // quietly في حزمة التصدير وحدها (أنماط الورقة): الحقيقيّ، وقبله خطّافٌ لمرّة واحدة (beforeLoad) يُعيد رسم الجدول ساعة تحميل الأنماط (P4)؛ وfailLoad
  // يرفض التحميل كما يرفضه المتصفّح حين لا تصل الحزمة (P5).
  recovery: `import { quietly as quietlyReal } from ${JSON.stringify(path.join(ROOT, 'src', 'lib', 'pwa', 'recovery.ts'))}; export * from ${JSON.stringify(path.join(ROOT, 'src', 'lib', 'pwa', 'recovery.ts'))}; export const quietly = (load) => { const hook = globalThis.__te?.beforeLoad; if (hook) { globalThis.__te.beforeLoad = null; hook(); } if (globalThis.__te?.failLoad) return Promise.reject(new TypeError('Failed to fetch dynamically imported module')); return quietlyReal(load); };`,
};
const ENTRY = [
  "export { createElement as h, useState } from 'react';",
  "export { createRoot } from 'react-dom/client';",
  "export { flushSync } from 'react-dom';",
  "export { DataTable, Num } from './src/components/ui/DataTable.tsx';",
  "export * as run from './src/lib/export/run.ts';",
  "export { pageCapacity } from './src/lib/pdf.ts';",
].join('\n');
// والطفرة على ملفّ خارج هذا التعبير لا تُطبَّق فتُعدّ «لا تنطبق» (applied) لا «لم تُمسك»؛ وreportImage.ts فيه منذ صار اتّجاه الورقة يُقرَّر في reportPdf
// (التكامل 2026-12-08: طفرة D2 بقيت على قيمة pdf.ts الافتراضية التي لم تعد تُستعمل فعبرت).
const applied = new Set();
const MUTABLE = /[\\/]src[\\/](?:components[\\/]ui[\\/]DataTable\.tsx|lib[\\/]export[\\/](?:run|paper)\.ts|lib[\\/]pdf\.ts|pages[\\/]halls[\\/]reportImage\.ts)$/;

/** المصدر الحقيقيّ محزوماً؛ offline: حزمة التصدير لا تُحمَّل (استيرادٌ يُرفض كطلبٍ بلا نت)؛ mutant: نصٌّ في ملفّه مرّة واحدة بالضبط يُبدَّل. */
async function bundle({ mutant = null, offline = false } = {}) {
  const result = await build({
    stdin: { contents: ENTRY, resolveDir: ROOT, loader: 'tsx' },
    bundle: true,
    write: false,
    format: 'esm',
    platform: 'node',
    target: 'node20',
    jsx: 'automatic',
    logLevel: 'silent',
    loader: { '.css': 'empty' },
    define: { 'process.env.NODE_ENV': '"production"', 'import.meta.env.DEV': 'false', __APP_VERSION__: '"test"' },
    plugins: [
      {
        name: 'table-export-stubs',
        setup(b) {
          if (offline) b.onResolve({ filter: /\/lib\/export\/run$/ }, () => ({ path: 'node:export-run-offline', external: true }));
          b.onResolve({ filter: /\/lib\/session$|\/Toast$/ }, (args) => ({ path: args.path.split('/').at(-1), namespace: 'te-stub' }));
          b.onResolve({ filter: /^html-to-image$/ }, () => ({ path: 'image', namespace: 'te-stub' }));
          b.onResolve({ filter: /\/pwa\/recovery$/ }, (args) => (/[\\/]lib[\\/]export[\\/]run\.ts$/u.test(args.importer) ? { path: 'recovery', namespace: 'te-stub' } : undefined));
          b.onLoad({ filter: /.*/, namespace: 'te-stub' }, (args) => ({ contents: STUBS[args.path], resolveDir: ROOT, loader: 'js' }));
          if (mutant) {
            b.onLoad({ filter: MUTABLE }, (args) => {
              if (path.basename(args.path) !== mutant.file) return undefined;
              const parts = readFileSync(args.path, 'utf8').split(mutant.from);
              if (parts.length !== 2) throw new Error(`${mutant.id}: the text is in ${mutant.file} ${parts.length - 1} times`);
              applied.add(mutant.id);
              return { contents: parts.join(mutant.to), loader: args.path.endsWith('.tsx') ? 'tsx' : 'ts' };
            });
          }
        },
      },
    ],
  });
  return import(`data:text/javascript;base64,${Buffer.from(result.outputFiles[0].text).toString('base64')}`);
}

// ── أدوات ─────────────────────────────────────────────────────────────────────────────────────────────────────────

const env = () => globalThis.__te;
const classOf = (node) => node?.getAttribute?.('class') ?? '';
const buttonsOf = (root) => descendants(root).filter((node) => node.localName === 'button');
/** زرّا شريط الجدول: أوّل زرّين في غلافه (الشريط أوّل ما فيه). */
const barOf = (root) => descendants(root).find((node) => classOf(node).split(' ').includes('print:hidden') && node.localName === 'div') ?? null;
const barButtons = (root) => (barOf(root) ? buttonsOf(barOf(root)) : []);
const labels = (root) => barButtons(root).map((button) => button.textContent);
const disabled = (node) => node.getAttribute('disabled') !== null;
const tablesIn = (root) => descendants(root).filter((node) => node.localName === 'table');

/** القيمة كما كُتبت في الخلية: نصّ، أو رقم بنصّه، أو null. */
const cellValue = (cell) => (cell?.type === 'inlineStr' ? cell.text : cell?.v != null ? Number(cell.v) : null);

/** الملفّ مقروءاً: أسماء الأوراق، وكلّ ورقة خلاياها بمراجعها (A1…)، ومشكلات القراءة. */
async function readBook(file) {
  const book = open(new Uint8Array(await file.arrayBuffer()));
  const names = kids(find(book.trees['xl/workbook.xml'], 'sheets'), 'sheet').map((sheet) => sheet.attrs.name);
  const sheets = names.map((_, index) => {
    const { cells } = sheetCells(book.trees[`xl/worksheets/sheet${index + 1}.xml`]);
    return Object.fromEntries([...cells].map(([ref, cell]) => [ref, cellValue(cell)]));
  });
  return { names, sheets, problems: [...book.problems, ...book.broken] };
}

/** المعروض كلّه يُرسم مرّة ويُزال بعد كلّ خطوة (عنوان الصفحة ونطاقها من document كلّه). */
function mounter(m) {
  const mounted = [];
  const mount = (element) => {
    const box = globalThis.document.createElement('div');
    globalThis.document.body.appendChild(box);
    const root = m.createRoot(box);
    m.flushSync(() => root.render(element));
    mounted.push({ box, root });
    return box;
  };
  const clear = () => {
    for (const { box, root } of mounted.splice(0)) {
      m.flushSync(() => root.unmount());
      box.parentNode?.removeChild(box);
    }
  };
  return { mount, clear };
}

/** ضغطةٌ على زرّ ثمّ انتظارٌ حتى يعود الشريط (لا «يُجهَّز…» في الصفحة) أو تنتهي الجولات. */
async function press(button, root) {
  fire(button, 'click');
  for (let round = 0; round < 40; round += 1) {
    await settle(5);
    if (!labels(root ?? globalThis.document.body).some((label) => label === 'يُجهَّز…')) break;
  }
}

/** نافذة المشاركة: shares يقبل الملفّات ويسجّلها أو يرمي بما يُعطى؛ بلاها تنزيلٌ برابط. */
function setSharing(failWith = null) {
  const value = failWith === 'none' ? { onLine: true } : { onLine: true, canShare: (data) => Array.isArray(data?.files) && data.files.length === 1, share: async (data) => {
    const error = typeof failWith === 'function' ? failWith() : null;
    if (error) throw error;
    env().shared.push(data);
  } };
  Object.defineProperty(globalThis, 'navigator', { value, configurable: true, writable: true });
}

// ── العيّنة ──────────────────────────────────────────────────────────────────────────────────────────────────────

const ITEMS = [
  { id: 'i1', name: 'ذرة صفراء', qty: '1,250.500' },
  { id: 'i2', name: 'كسبة صويا', qty: '-3.000' },
  { id: 'i3', name: 'زيت', qty: '0.000' },
  { id: 'i4', name: 'نخالة', qty: '12.250' },
  { id: 'i5', name: 'ملح', qty: '7.000' },
];

function columnsOf(m) {
  const n = (text) => m.h(m.Num, null, text);
  return [
    // الاسم رابطٌ ومعه ما لا يُرى (نصّ لقارئ الشاشة وزرّ تعديل): لا يدخل الملفّ ولا الورقة.
    {
      key: 'name',
      header: 'المادّة',
      cell: (row) => [
        m.h('a', { key: 'a', href: `/inventory/item/${row.id}` }, row.name),
        m.h('span', { key: 's', className: 'sr-only' }, ' (افتح المادّة)'),
        m.h('button', { key: 'b', type: 'button', 'aria-label': 'عدّل' }, 'عدّل'),
      ],
    },
    { key: 'qty', header: 'الكمية (كغم)', kind: 'number', cell: (row) => n(row.qty), total: n('1,266.750') },
    { key: 'actions', header: 'إجراء', cell: () => m.h('button', { type: 'button' }, 'احذف') },
    { key: 'actions-day', header: 'اليومية', cell: () => m.h('a', { href: '#' }, 'افتح') },
  ];
}

/** صفحة قائمة بصفحات («المزيد») كالصفحات الحقيقية: exportAll يحمّل الباقي بالقارئ نفسه من المؤشّر الحاليّ ثمّ يرسمه (flushSync). */
function listPage(m, { pages, load, scope, title = 'المخزن الرئيسي', onExportAll = null, tableKey = 'list' }) {
  return function ListPage() {
    const [state, setState] = m.useState({ rows: pages[0], next: pages.length > 1 ? 1 : null, key: tableKey });
    const exportAll = async () => {
      if (onExportAll) return onExportAll(setState);
      const loaded = [];
      let next = state.next;
      while (next !== null) {
        const page = await load(next);
        loaded.push(...page.rows);
        next = page.next;
      }
      m.flushSync(() => setState((current) => ({ ...current, rows: [...current.rows, ...loaded], next: null })));
    };
    return m.h(
      'main',
      null,
      m.h('h1', null, title),
      m.h(m.DataTable, {
        key: state.key,
        caption: 'رصيد المخزن',
        columns: columnsOf(m),
        rows: state.rows,
        rowKey: (row) => row.id,
        empty: 'لا موادّ.',
        totalLabel: 'المجموع',
        exportScope: scope,
        exportAll,
      }),
    );
  };
}

// ── الفحص ────────────────────────────────────────────────────────────────────────────────────────────────────────

async function suite(m, offlineBundle, t) {
  const { mount, clear } = mounter(m);
  const run = m.run;
  const day = '2026-12-07';
  try {
    // ── F: الوحدات ─────────────────────────────────────────────────────────────────────────────────────────────
    t.same(
      run.kindsOf([{ key: 'name' }, { key: 'qty', kind: 'number' }, { key: 'actions' }, { key: 'actions-day' }, { key: 'actionsx' }, { key: 'note', kind: 'text' }]),
      ['text', 'number', 'skip', 'skip', 'text', 'text'],
      'F1 kindsOf: الرقم رقم، وعمودا الأفعال (actions وactions-…) متروكان، وما سواهما نصّ',
    );
    t.same(
      [
        run.fileName('رصيد المخزن', day),
        run.fileName('كشف: جلال/علف <1>?*"|\\', day),
        run.fileName('أ\tب\u{0}ج\u{7F}د\u{1F}', day),
        run.fileName('\u{202B}نصّ\u{202C} \u{2066}مقلوب\u{2069}\u{200F}', day),
        run.fileName('...تقرير الشهر. ', day),
        run.fileName('<>', day),
        Array.from(run.fileName('ب'.repeat(100), day)).length,
        run.fileName('الرصيد اليومي بتاريخ 19/11/2026', day),
        run.fileName('من 1/11 إلى 2/ب و/3', day),
      ],
      [
        'رصيد المخزن 2026-12-07',
        'كشف جلال علف 1 2026-12-07',
        'أ ب ج د 2026-12-07',
        'نصّ مقلوب 2026-12-07',
        'تقرير الشهر 2026-12-07',
        'جدول 2026-12-07',
        91,
        'الرصيد اليومي بتاريخ 19-11-2026 2026-12-07',
        'من 1-11 إلى 2 ب و 3 2026-12-07',
      ],
      'F2 fileName: ما لا يقبله نظام ملفّات وحروف التحكّم وعلامات الاتّجاه مسافات مطويّة، وبلا نقطة أو مسافة في الطرفين، و80 حرفاً، و«جدول» للفارغ، ثمّ اليوم؛ والشرطة المائلة بين رقمين شرطة (التاريخ يبقى تاريخاً)',
    );
    t.eq(run.exportedAt(new Date(2026, 11, 7, 9, 5)), 'صُدِّر في 07/12/2026 الساعة 09:05', 'F3 وقت التصدير بيوم الجهاز وساعته بخانتين');
    {
      const columns = columnsOf(m);
      const table = (caption, extra = {}) => m.h(m.DataTable, { caption, columns, rows: ITEMS.slice(0, 2), rowKey: (row) => row.id, empty: '-', ...extra });
      const box = mount(
        m.h(
          'main',
          null,
          m.h('h1', null, ' تقرير  الشهر '),
          m.h(
            'dl',
            { 'data-export-scope': '' },
            m.h('div', { 'data-info': 'site' }, m.h('dt', null, 'الحقل'), m.h('dd', null, 'حقل  1')),
            m.h('div', { 'data-info': 'printed' }, m.h('dt', null, 'طُبع في'), m.h('dd', null, '07/12/2026')),
            m.h('div', { 'data-info': 'month' }, m.h('dt', null, 'الشهر'), m.h('dd', null, '11/2026')),
            m.h('div', { 'data-info': 'empty' }, m.h('dt', null, 'فارغ'), m.h('dd', null, '')),
          ),
          m.h('p', { 'data-export-scope': '' }, 'فوج 1 ', m.h('span', null, '· قاعة 7')),
          m.h('section', { 'data-key': 'a' }, table('الأوّل')),
          m.h('section', { 'data-key': 'b' }, m.h('div', null, table('الثاني', { variant: 'official', title: 'الثاني الرسميّ' }))),
        ),
      );
      const [first, second] = tablesIn(box);
      const secondBar = barButtons(descendants(box).find((node) => node.getAttribute('data-key') === 'b'))[0];
      const firstBar = barButtons(descendants(box).find((node) => node.getAttribute('data-key') === 'a'))[1];
      t.same(
        [run.tableOf(secondBar) === second, run.tableOf(firstBar) === first, run.tableOf(secondBar.firstChild ?? secondBar) === second, run.tableOf(first)],
        [true, true, true, null],
        'F4 tableOf: جدول الشريط المضغوط (العاديّ والرسميّ، ومن داخل الزرّ)، لا جدولٌ قبله؛ ومن غير الشريط لا شيء',
      );
      const keyed = run.keyedTables(box);
      t.same([[...keyed.keys()], keyed.get('a') === first, keyed.get('b') === second], [['a', 'b'], true, true], 'F5 keyedTables: جدول كلّ قسم بمفتاحه (data-key)');
      t.same(
        [run.pageTitle(globalThis.document), run.pageScope(globalThis.document)],
        ['تقرير الشهر', ['الحقل: حقل 1', 'الشهر: 11/2026', 'فوج 1 · قاعة 7']],
        'F6 عنوان الصفحة (h1) ونطاقها (data-export-scope بترتيبه): البيانات «البند: قيمته» بلا «طُبع في» ولا الفارغ، والنصّ بمسافات مطويّة',
      );
      const at = new Date(2026, 11, 7, 21, 30);
      t.same(
        [
          run.scopeLine('أيام الشهر', 'من 01/11/2026 إلى 30/11/2026', ORG, at, true),
          run.scopeLine('تقرير الشهر لحقل 1', '  ', '', at),
        ],
        [
          'تقرير الشهر · الحقل: حقل 1 · الشهر: 11/2026 · فوج 1 · قاعة 7 · من 01/11/2026 إلى 30/11/2026 · كلّ الصفحات · مزرعة النور · صُدِّر في 07/12/2026 الساعة 21:30',
          'الحقل: حقل 1 · الشهر: 11/2026 · فوج 1 · قاعة 7 · صُدِّر في 07/12/2026 الساعة 21:30',
        ],
        'F7 سطر النطاق: عنوان الصفحة (إلّا في عنوان الجدول) ثمّ نطاقها ثمّ ما يمرّره الجدول ثمّ «كلّ الصفحات» ثمّ المنشأة ثمّ وقت التصدير، بلا فارغ',
      );
      // F8 قسمٌ بنطاقه (data-export-own-scope، أقسام «منذ أن بدأنا» تحت التقرير اليوميّ، مراجعة المرحلة ٢ X3): جدولٌ فيه سطره ما يمرّره وحده (ونطاقٌ
      // موسومٌ داخل القسم)، بلا عنوان الصفحة ونطاقها؛ والجدول خارجه كما كان.
      const own = mount(
        m.h(
          'section',
          { 'data-export-own-scope': '' },
          m.h('p', { 'data-export-scope': '' }, 'حقول اللحم'),
          m.h('div', null, table('الثالث', { variant: 'official', title: 'أيّام تشرين الثاني' })),
        ),
      );
      const [third] = tablesIn(own);
      t.same(
        [
          run.scopeRoot(third) === own.firstChild,
          run.scopeRoot(first) === globalThis.document,
          run.scopeLine('أيّام تشرين الثاني', 'من 01/11/2026 إلى 17/11/2026', ORG, at, false, third),
          run.scopeLine('أيام الشهر', 'من 01/11/2026 إلى 30/11/2026', ORG, at, false, first),
        ],
        [
          true,
          true,
          'حقول اللحم · من 01/11/2026 إلى 17/11/2026 · مزرعة النور · صُدِّر في 07/12/2026 الساعة 21:30',
          'تقرير الشهر · الحقل: حقل 1 · الشهر: 11/2026 · فوج 1 · قاعة 7 · من 01/11/2026 إلى 30/11/2026 · مزرعة النور · صُدِّر في 07/12/2026 الساعة 21:30',
        ],
        'F8 جدولٌ في قسمٍ بنطاقه (data-export-own-scope): سطره نطاق القسم وما يمرّره بلا عنوان الصفحة ولا نطاقها؛ والجدول خارجه بنطاق الصفحة كما كان',
      );
      clear();
    }

    // ── B: الشريط ──────────────────────────────────────────────────────────────────────────────────────────────
    {
      const columns = columnsOf(m);
      const box = mount(
        m.h(
          'div',
          null,
          m.h('section', { 'data-key': 'on' }, m.h(m.DataTable, { caption: 'أ', columns, rows: ITEMS, rowKey: (row) => row.id, empty: '-' })),
          m.h('section', { 'data-key': 'off' }, m.h(m.DataTable, { caption: 'ب', columns, rows: ITEMS, rowKey: (row) => row.id, empty: '-', exportable: false })),
        ),
      );
      const on = descendants(box).find((node) => node.getAttribute('data-key') === 'on');
      const off = descendants(box).find((node) => node.getAttribute('data-key') === 'off');
      const bar = barOf(on);
      t.same(
        [labels(on), barButtons(on).map((button) => [button.getAttribute('type'), classOf(button).split(' ').includes('h-11')]), classOf(bar).split(' ').includes('print:hidden'), barOf(off), buttonsOf(off).map((b) => b.textContent).filter((text) => text === 'PDF' || text === 'إكسل')],
        [['إكسل', 'PDF'], [['button', true], ['button', true]], true, null, []],
        'B1 الشريط زرّان مكتوبان «إكسل» و«PDF» بارتفاع الإصبع (h-11 = 44 نقطة) لا يُطبعان (print:hidden)؛ وexportable={false} بلا شريط',
      );
      clear();
    }
    {
      let release = null;
      let calls = 0;
      setSharing('none');
      env().files.length = 0;
      const Page = listPage(m, {
        pages: [ITEMS.slice(0, 2)],
        onExportAll: async () => {
          calls += 1;
          await new Promise((resolve) => {
            release = resolve;
          });
        },
      });
      const box = mount(m.h(Page));
      fire(barButtons(box)[0], 'click');
      await settle(10);
      const during = [labels(box), barButtons(box).map(disabled), barButtons(box)[0]?.getAttribute('aria-busy') ?? null];
      fire(barButtons(box)[1], 'click');
      await settle(10);
      release?.();
      for (let round = 0; round < 40 && labels(box)[0] !== 'إكسل'; round += 1) await settle(5);
      t.same(
        [during, calls, labels(box), barButtons(box).map(disabled), env().files.map((file) => file.name.endsWith('.xlsx'))],
        [[['يُجهَّز…', 'PDF'], [true, true], 'true'], 1, ['إكسل', 'PDF'], [false, false], [true]],
        'B2 أثناء التصدير: الزرّ الجاري «يُجهَّز…» مشغول والزرّان معطّلان فضغطة «PDF» لا تبدأ تصديراً ثانياً؛ ثمّ يعود الشريط وملفٌّ واحد',
      );
      clear();
    }
    if (offlineBundle) {
      // الحزمة لا تُحمَّل: بلا نت، وبالنت (اسمها القديم غاب بعد نشرٍ جديد فيُرفض استيرادها والشبكة قائمة).
      const { mount: mountOffline, clear: clearOffline } = mounter(offlineBundle);
      const seen = [];
      for (const onLine of [false, true]) {
        Object.defineProperty(globalThis, 'navigator', { value: { onLine }, configurable: true, writable: true });
        env().toasts.length = 0;
        const box = mountOffline(offlineBundle.h(offlineBundle.DataTable, { caption: 'أ', columns: columnsOf(offlineBundle), rows: ITEMS, rowKey: (row) => row.id, empty: '-' }));
        await press(barButtons(box)[1], box);
        seen.push([env().toasts.map((toast) => [toast.tone, toast.title]), labels(box), barButtons(box).map(disabled)]);
        clearOffline();
      }
      setSharing('none');
      t.same(
        seen[0],
        [[['warning', 'التصدير يحتاج اتصالاً أوّل مرّة']], ['إكسل', 'PDF'], [false, false]],
        'B3 بلا نت والحزمة غير محمّلة: جملةٌ تقول إنّ التصدير يحتاج اتصالاً أوّل مرّة، والشريط يعود',
      );
      t.same(
        seen[1],
        [[['warning', 'تعذّر تحميل التصدير: أعد تحميل الصفحة ثمّ حاول مرّة أخرى']], ['إكسل', 'PDF'], [false, false]],
        'B4 بالنت والحزمة لا تُحمَّل (نشرٌ جديد): «أعد تحميل الصفحة» لا «يحتاج اتصالاً»، والشريط يعود (مراجعة المرحلة ٢ X6)',
      );
    }

    // ── X: إكسل من الصفحة ────────────────────────────────────────────────────────────────────────────────────────
    {
      setSharing('none');
      env().files.length = 0;
      env().toasts.length = 0;
      env().downloads.length = 0;
      const Page = listPage(m, { pages: [ITEMS.slice(0, 2)], scope: 'البحث: «ذرة»' });
      const box = mount(m.h(Page));
      await press(barButtons(box)[0], box);
      const [file] = env().files;
      const book = file ? await readBook(file) : null;
      const sheet = book?.sheets[0] ?? {};
      const name = file?.name ?? '';
      t.same(
        [env().files.length, /^رصيد المخزن \d{4}-\d{2}-\d{2}\.xlsx$/u.test(name), file?.type, env().downloads.map((link) => [link.tag, link.download]), env().toasts.map((toast) => [toast.tone, toast.title])],
        [1, true, 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', [['a', name]], [['success', `نُزِّل الملفّ: ${name}`]]],
        'X1 «إكسل»: ملفّ واحد باسم الجدول واليوم بنوعه، يُنزَّل برابط حين لا مشاركة بالملفّات، و«نُزِّل الملفّ» باسمه',
      );
      t.same(
        [book?.problems, book?.names, sheet.A1, /^المخزن الرئيسي · البحث: «ذرة» · كلّ الصفحات · مزرعة النور · صُدِّر في \d{2}\/\d{2}\/\d{4} الساعة \d{2}:\d{2}$/u.test(sheet.A2 ?? '')],
        [[], ['رصيد المخزن'], 'رصيد المخزن', true],
        `X2 الورقة باسم الجدول وعنوانه، وسطر النطاق: عنوان الصفحة ثمّ ما تمرّره الصفحة ثمّ «كلّ الصفحات» ثمّ المنشأة ثمّ وقت التصدير (${sheet.A2})`,
      );
      t.same(
        [sheet.A3, sheet.B3, sheet.C3 ?? null, sheet.D3 ?? null, sheet.A4, sheet.B4, sheet.A5, sheet.B5, sheet.C4 ?? null, sheet.A6, sheet.B6],
        ['المادّة', 'الكمية (كغم)', null, null, 'ذرة صفراء', 1250.5, 'كسبة صويا', -3, null, 'المجموع', 1266.75],
        'X3 الرأس والصفوف والمجموع كما في الشاشة، والرقم رقماً، وعمودا الأفعال متروكان',
      );
      clear();
    }

    // ── A: كلّ الصفحات ─────────────────────────────────────────────────────────────────────────────────────────────
    {
      setSharing('none');
      env().files.length = 0;
      const asked = [];
      const Page = listPage(m, {
        pages: [ITEMS.slice(0, 2), ITEMS.slice(2, 4), ITEMS.slice(4)],
        load: async (next) => {
          asked.push(next);
          await settle(2);
          return next === 1 ? { rows: ITEMS.slice(2, 4), next: 2 } : { rows: ITEMS.slice(4), next: null };
        },
      });
      const box = mount(m.h(Page));
      const before = descendants(box).filter((node) => node.localName === 'tr').length;
      await press(barButtons(box)[0], box);
      const book = env().files[0] ? await readBook(env().files[0]) : null;
      const sheet = book?.sheets[0] ?? {};
      t.same(
        [asked, [sheet.A4, sheet.A5, sheet.A6, sheet.A7, sheet.A8, sheet.A9], (sheet.A2 ?? '').includes('· كلّ الصفحات ·'), descendants(box).filter((node) => node.localName === 'tr').length - before],
        [[1, 2], ['ذرة صفراء', 'كسبة صويا', 'زيت', 'نخالة', 'ملح', 'المجموع'], true, 3],
        'A1 قائمة بصفحات: exportAll يحمّل الباقي بالقارئ نفسه من المؤشّر الحاليّ (1 ثمّ 2) قبل القراءة، فالملفّ بالصفوف الخمسة و«كلّ الصفحات»، والشاشة بها كذلك',
      );
      clear();
    }
    {
      setSharing('none');
      env().files.length = 0;
      env().toasts.length = 0;
      const Page = listPage(m, {
        pages: [ITEMS.slice(0, 2)],
        onExportAll: async () => {
          throw new Error('net');
        },
      });
      const box = mount(m.h(Page));
      await press(barButtons(box)[0], box);
      t.same(
        [env().files.length, env().toasts.map((toast) => [toast.tone, toast.title, toast.detail]), labels(box)],
        [0, [['danger', 'لم يُصنع ملفّ إكسل', 'لم يُرسَل شيء ولم يُنزَّل من «رصيد المخزن». أعد المحاولة.']], ['إكسل', 'PDF']],
        'A2 فشل تحميل الباقي: تنبيه خطر يقول ما لم يُصنع ولأيّ جدول، ولا ملفّ، والشريط يعود',
      );
      clear();
    }
    {
      setSharing('none');
      env().files.length = 0;
      env().toasts.length = 0;
      const Page = listPage(m, {
        pages: [ITEMS.slice(0, 2)],
        onExportAll: async (setState) => {
          // تغيّر الفلتر أثناء التحميل: الصفحة ترسم قائمةً أخرى (جدولاً جديداً)، فالجدول الذي ضُغط شريطه خرج من الصفحة.
          m.flushSync(() => setState({ rows: ITEMS.slice(3), next: null, key: 'other' }));
        },
      });
      const box = mount(m.h(Page));
      await press(barButtons(box)[1], box);
      t.same(
        [env().files.length, env().toasts.map((toast) => [toast.tone, toast.title])],
        [0, [['danger', 'لم يُصنع ملفّ PDF']]],
        'A3 الجدول خرج من الصفحة أثناء التحميل (رُسمت قائمة أخرى): لا يُصدَّر، وتنبيه الخطر يقول ذلك',
      );
      clear();
    }
    {
      // فلترٌ في الصفحة (لا قائمةٌ جديدة) يتغيّر أثناء التحميل: الجدول نفسه يُعاد رسمه بعنوانٍ ونطاقٍ وصفوفٍ أخرى.
      setSharing('none');
      env().files.length = 0;
      env().toasts.length = 0;
      const columns = columnsOf(m);
      const FilterPage = () => {
        const [only, setOnly] = m.useState(false);
        const exportAll = async () => {
          await settle(2);
          m.flushSync(() => setOnly(true));
        };
        return m.h(
          'main',
          null,
          m.h('h1', null, 'المخزن الرئيسي'),
          m.h(m.DataTable, {
            caption: only ? 'رصيد المخزن الناقص' : 'رصيد المخزن',
            columns,
            rows: only ? ITEMS.slice(1, 2) : ITEMS.slice(0, 4),
            rowKey: (row) => row.id,
            empty: '-',
            exportScope: only ? 'الناقص وحده' : undefined,
            exportAll,
          }),
        );
      };
      const box = mount(m.h(FilterPage));
      const shown = tablesIn(box)[0];
      await press(barButtons(box)[0], box);
      const book = env().files[0] ? await readBook(env().files[0]) : null;
      const sheet = book?.sheets[0] ?? {};
      t.same(
        [
          tablesIn(box)[0] === shown,
          /^رصيد المخزن الناقص \d{4}-\d{2}-\d{2}\.xlsx$/u.test(env().files[0]?.name ?? ''),
          book?.names,
          sheet.A1,
          /^المخزن الرئيسي · الناقص وحده · كلّ الصفحات · مزرعة النور · صُدِّر في /u.test(sheet.A2 ?? ''),
          [sheet.A4, sheet.A5 ?? null],
          env().toasts.map((toast) => toast.tone),
        ],
        [true, true, ['رصيد المخزن الناقص'], 'رصيد المخزن الناقص', true, ['كسبة صويا', null], ['success']],
        'A4 فلترٌ في الصفحة أعاد رسم الجدول نفسه أثناء التحميل: الملفّ بعنوان آخر رسمٍ ونطاقه وصفوفه معاً (لا نطاق ساعة الضغط فوق صفوفٍ بعده)، و«كلّ الصفحات»',
      );
      clear();
    }

    // ── D: الإرسال ──────────────────────────────────────────────────────────────────────────────────────────────
    {
      const file = new File([new Uint8Array([1, 2, 3])], 'رصيد المخزن 2026-12-07.xlsx', { type: 'application/octet-stream' });
      env().shared.length = 0;
      env().toasts.length = 0;
      setSharing();
      await run.deliver(file, 'رصيد المخزن');
      const sharedOk = [env().shared.map((data) => [data.files?.[0]?.name, data.title]), env().toasts.length];
      env().shared.length = 0;
      setSharing(() => Object.assign(new Error('closed'), { name: 'AbortError' }));
      await run.deliver(file, 'رصيد المخزن');
      const cancelled = [env().shared.length, env().toasts.length];
      let refuse = true;
      setSharing(() => (refuse ? Object.assign(new Error('late'), { name: 'NotAllowedError' }) : null));
      await run.deliver(file, 'رصيد المخزن');
      const ready = env().toasts.at(-1);
      refuse = false;
      ready?.action?.run();
      await settle(5);
      const resent = env().shared.map((data) => data.files?.[0]);
      env().toasts.length = 0;
      setSharing('none');
      env().failUrl = true;
      await run.deliver(file, 'رصيد المخزن');
      env().failUrl = false;
      t.same(
        [sharedOk, cancelled, [ready?.tone, ready?.title, ready?.action?.label], resent.length === 1 && resent[0] === file, env().toasts.map((toast) => [toast.tone, toast.title])],
        [
          [[['رصيد المخزن 2026-12-07.xlsx', 'رصيد المخزن']], 0],
          [0, 0],
          ['warning', 'الملفّ جاهز: رصيد المخزن 2026-12-07.xlsx', 'أرسل الملفّ'],
          true,
          [['danger', 'لم يُرسَل الملفّ ولم يُنزَّل']],
        ],
        'D1 الإرسال: أُرسل بلا رسالة، وأُغلقت النافذة بلا رسالة، ورفض المتصفّح «الملفّ جاهز» بزرّ «أرسل الملفّ» يرسل الملفّ نفسه، ولم يخرج تنبيه خطر',
      );
    }

    // ── P: PDF ───────────────────────────────────────────────────────────────────────────────────────────────────
    const pdfOf = async (tableWidth) => {
      setSharing('none');
      env().files.length = 0;
      env().shots.length = 0;
      env().toasts.length = 0;
      env().tableWidth = tableWidth;
      const Page = listPage(m, { pages: [ITEMS.slice(0, 2)], scope: 'البحث: «ذرة»' });
      const box = mount(m.h(Page));
      await press(barButtons(box)[1], box);
      const file = env().files[0] ?? null;
      const text = file ? Buffer.from(await file.arrayBuffer()).toString('latin1') : '';
      const shot = env().shots[0] ?? null;
      clear();
      return { file, text, shot, toasts: env().toasts.map((toast) => [toast.tone, toast.title]) };
    };
    {
      const narrow = await pdfOf(300);
      const node = narrow.shot?.node ?? null;
      const textOf = (cls) => descendants(node).find((n) => classOf(n).split(' ').includes(cls))?.textContent ?? null;
      const paperTable = descendants(node).find((n) => n.localName === 'table');
      t.same(
        [
          /^رصيد المخزن \d{4}-\d{2}-\d{2}\.pdf$/u.test(narrow.file?.name ?? ''),
          narrow.file?.type,
          narrow.text.startsWith('%PDF-1.4'),
          narrow.text.includes('/MediaBox [0 0 595.28 841.89]'),
          narrow.shot?.options.width,
          narrow.shot?.options.backgroundColor,
          narrow.toasts,
        ],
        [true, 'application/pdf', true, true, 632, 'rgb(255, 255, 255)', [['success', `نُزِّل الملفّ: ${narrow.file?.name}`]]],
        'P1 «PDF» لجدولٍ يسع عرض الورقة: ملفّ PDF حقيقيّ باسم الجدول واليوم، ورقته A4 قائمة، مصوَّرةٌ بعرض تخطيط 632 (عرض التصدير 720 ÷ 1.14 تكبير خطّ كلّ تصدير، «خ») فاتحةً على أبيض، ويُقال إنّه نُزّل',
      );
      t.same(
        [
          node?.getAttribute('data-export'),
          textOf('ofc-org'),
          textOf('ofc-title'),
          /^المخزن الرئيسي · البحث: «ذرة» · كلّ الصفحات · صُدِّر في /u.test(textOf('ofc-sub') ?? ''),
          classOf(paperTable),
          descendants(paperTable).filter((n) => n.localName === 'th' && n.parentNode?.parentNode?.localName === 'thead').map((n) => n.textContent),
          descendants(paperTable).filter((n) => n.localName === 'td').map((n) => n.textContent),
          descendants(node).some((n) => n.localName === 'button'),
        ],
        ['', ORG, 'رصيد المخزن', true, 'w-full border-separate border-spacing-0 ofc-grid', ['المادّة', 'الكمية (كغم)'], ['ذرة صفراء', '1,250.500', 'كسبة صويا', '-3.000', '1,266.750'], false],
        'P2 الورقة الرسمية: المنشأة ثمّ العنوان ثمّ سطر النطاق (بلا المنشأة فيه)، والجدول ofc-grid بلا عمودي الأفعال ولا زرّ، وخلاياه كما في الشاشة حرفاً',
      );
      const wide = await pdfOf(900);
      const wider = await pdfOf(1200);
      t.same(
        [wide.shot?.options.width, wide.text.includes('/MediaBox [0 0 841.89 595.28]'), wider.shot?.options.width, wider.text.includes('/MediaBox [0 0 841.89 595.28]'), wider.text.includes('/MediaBox [0 0 595.28 841.89]')],
        [Math.round(1050 / 1.14), true, Math.round((1050 + 1200 - (1050 - PAD)) / 1.14), true, false],
        'P3 الجدول الأعرض من الورقة القائمة: أفقيّة (A4 بالعرض) بعرض تصدير 1,050 (تخطيطه 921 بتكبير الخطّ: الاتّجاه من عرض التصدير لا التخطيط، التكامل 2026-12-08)، والأعرض منها أعرض بما يزيد فلا يُقصّ عمود',
      );
      // يسع عرض التصدير القائم (720، إطاره 656) ولا يسع تخطيطه (632، إطاره 568): أفقيّاً بتخطيط 921 لا قائماً يوسّع reportPdf تخطيطه فيضيع تكبير خطّه.
      const medium = await pdfOf(600);
      t.same(
        [medium.shot?.options.width, medium.text.includes('/MediaBox [0 0 841.89 595.28]'), medium.text.includes('/MediaBox [0 0 595.28 841.89]')],
        [Math.round(1050 / 1.14), true, false],
        'P5 الجدول الذي يسع ورقة القائمة بعرض تصديرها (720) لا بعرض تخطيطها (632): أفقيّ بتخطيط 921 وخطّه الأكبر (السعة بعرض التخطيط، مراجعة المرحلة ٢ X7)',
      );
      env().tableWidth = 300;
    }
    {
      // الجدول نفسه يُعاد رسمه بصفوف أخرى ساعة تحميل أنماط الورقة (فلترٌ أو بحثٌ في الصفحة): ما زال في الصفحة فلا يمسكه فحص الخروج منها.
      setSharing('none');
      env().files.length = 0;
      env().shots.length = 0;
      env().toasts.length = 0;
      const Page = listPage(m, {
        pages: [ITEMS.slice(0, 2)],
        scope: 'البحث: «ذرة»',
        onExportAll: (setState) => {
          env().beforeLoad = () => m.flushSync(() => setState((current) => ({ ...current, rows: ITEMS.slice(2, 4) })));
        },
      });
      const box = mount(m.h(Page));
      const shown = tablesIn(box)[0];
      await press(barButtons(box)[1], box);
      const node = env().shots[0]?.node ?? null;
      const paperTable = descendants(node).find((n) => n.localName === 'table');
      t.same(
        [
          env().beforeLoad ?? null,
          tablesIn(box)[0] === shown,
          descendants(shown).filter((n) => n.localName === 'a' && n.getAttribute('href')?.startsWith('/inventory/item/')).map((n) => n.textContent),
          descendants(paperTable).filter((n) => n.localName === 'td').map((n) => n.textContent),
          env().files.length,
        ],
        [null, true, ['زيت', 'نخالة'], ['ذرة صفراء', '1,250.500', 'كسبة صويا', '-3.000', '1,266.750'], 1],
        'P4 الجدول نفسه أُعيد رسمه بصفوف أخرى أثناء تحميل أنماط الورقة: الورقة بصفوف ما قُرئ مع سطر النطاق، لا بما رُسم بعده',
      );
      env().beforeLoad = null;
      clear();
    }
    /** «PDF» على قائمة الموادّ وتنبيهاته بتفصيلها وصوره؛ بخصائص env() كما تُضبط قبله (failLoad وpaperHeight وnavigator). */
    const pdfRun = async () => {
      env().files.length = 0;
      env().shots.length = 0;
      env().toasts.length = 0;
      const Page = listPage(m, { pages: [ITEMS.slice(0, 2)], scope: 'البحث: «ذرة»' });
      const box = mount(m.h(Page));
      await press(barButtons(box)[1], box);
      // القطع يُفسَح بينها بمهلة (setTimeout) لا بدورة settle: يُنتظر الشريط حتى يعود.
      for (let round = 0; round < 500 && labels(box).includes('يُجهَّز…'); round += 1) await new Promise((resolve) => setTimeout(resolve, 2));
      const out = {
        files: env().files.map((file) => file.name),
        shots: env().shots.map(({ options }) => options),
        toasts: env().toasts.map((toast) => [toast.tone, toast.title, toast.detail ?? null]),
        file: env().files[0] ?? null,
        bar: [labels(box), barButtons(box).map(disabled)],
      };
      clear();
      return out;
    };
    {
      // أنماط الورقة لا تُحمَّل («إكسل» حمّل الحزمة ثمّ انقطع النت، أو غاب اسمها بعد نشرٍ جديد): جملة الشريط نفسها بحالة الشبكة.
      env().failLoad = true;
      const seen = [];
      for (const onLine of [false, true]) {
        setSharing('none');
        globalThis.navigator.onLine = onLine;
        seen.push(await pdfRun());
      }
      env().failLoad = false;
      setSharing('none');
      t.same(
        seen.map(({ files, shots, toasts, bar }) => [files, shots.length, toasts, bar]),
        [
          [[], 0, [['danger', 'لم يُصنع ملفّ PDF', 'التصدير يحتاج اتصالاً أوّل مرّة']], [['إكسل', 'PDF'], [false, false]]],
          [[], 0, [['danger', 'لم يُصنع ملفّ PDF', 'تعذّر تحميل التصدير: أعد تحميل الصفحة ثمّ حاول مرّة أخرى']], [['إكسل', 'PDF'], [false, false]]],
        ],
        'P5 أنماط الورقة لا تُحمَّل: «لم يُصنع ملفّ PDF» وسببه بجملة الشريط بحالة الشبكة («يحتاج اتصالاً» بلا نت، و«أعد تحميل الصفحة» بالنت)، بلا رسم ولا ملفّ (مراجعة المرحلة ٢ X6)',
      );
    }
    {
      // الورقة أطول من حدّ نقاط اللوحة (16 مليوناً ÷ 632): قطعٌ بالمقياس 1؛ والأطول من 100 صفحة تُرفض قبل أيّ رسم.
      const capacity = m.pageCapacity(632);
      setSharing('none');
      env().paperHeight = Math.ceil(101 * capacity) + 10;
      const long = await pdfRun();
      env().paperHeight = 30000;
      const tall = await pdfRun();
      env().paperHeight = 0;
      t.same(
        [long.files, long.shots.length, long.toasts, long.bar],
        [[], 0, [['danger', 'لم يُصنع ملفّ PDF', '«رصيد المخزن» أطول من 100 صفحة في ملفّ PDF: صدِّره بزرّ «إكسل».']], [['إكسل', 'PDF'], [false, false]]],
        'P6 ورقةٌ أطول من 100 صفحة: تُرفض بلا رسم بجملة تقول «صدِّره بزرّ «إكسل»» (مراجعة المرحلة ٢ X1: كانت صورةً واحدة بمقياس 0.15 لا تُقرأ بعد دقيقة)',
      );
      const ranges = tall.shots.map((options) => [0 - Number.parseFloat(options.style?.marginTop ?? 'NaN'), options.height]);
      const text = tall.file ? Buffer.from(await tall.file.arrayBuffer()).toString('latin1') : '';
      t.same(
        [
          tall.shots.length > 1,
          tall.shots.every((options) => options.pixelRatio === 1 && options.skipAutoScale === true && options.width === 632),
          ranges[0]?.[0],
          // حدود القطع نقاطٌ صحيحة (أسفل الأعلى وأعلى الأسفل): المتتاليتان تتلاقيان أو تشتركان في نقطة، بلا فجوة.
          ranges.every(([from], index) => index === 0 || (from <= ranges[index - 1][0] + ranges[index - 1][1] && from >= ranges[index - 1][0] + ranges[index - 1][1] - 1)),
          ranges.at(-1) ? ranges.at(-1)[0] + ranges.at(-1)[1] : null,
          ranges.every(([, height]) => height > 0 && height <= Math.ceil(2 * capacity) + 1),
          (text.match(/\/Subtype \/Image/gu) ?? []).length,
          Number(/\/Count (\d+)/u.exec(text)?.[1]),
          tall.toasts,
        ],
        [true, true, 0, true, 30000, true, tall.shots.length, Math.ceil(30000 / capacity), [['success', `نُزِّل الملفّ: ${tall.files[0]}`, null]]],
        'P7 ورقةٌ بطول 30,000 نقطة (فوق حدّ اللوحة): قطعٌ بالمقياس 1 بلا تصغير (skipAutoScale) بعرض التخطيط، متتاليةٌ تغطّي الورقة من أعلاها إلى أسفلها بلا فجوة، كلٌّ صفحتان على الأكثر، وصورةٌ لكلّ قطعة في ملفٍّ واحد بصفحاته، ويُنزَّل (مراجعة المرحلة ٢ X1)',
      );
    }

    // ── K: ملفّ بأوراق ───────────────────────────────────────────────────────────────────────────────────────────
    {
      setSharing('none');
      env().files.length = 0;
      const columns = columnsOf(m);
      const box = mount(
        m.h(
          'div',
          null,
          m.h('section', { 'data-key': 'feed' }, m.h(m.DataTable, { caption: 'العلف', columns, rows: ITEMS.slice(0, 2), rowKey: (row) => row.id, empty: '-', exportable: false })),
          m.h('section', { 'data-key': 'stock' }, m.h(m.DataTable, { caption: 'المواد', columns, rows: ITEMS.slice(2), rowKey: (row) => row.id, empty: '-', exportable: false })),
        ),
      );
      const keyed = run.keyedTables(box);
      await run.exportBook(
        ['feed', 'stock'].map((key) => ({ table: keyed.get(key), kinds: run.kindsOf(columns), title: key === 'feed' ? 'مواد العلف' : 'العلف' })),
        'الرصيد اليومي بتاريخ 07/12/2026',
        'اليوم 07/12/2026',
      );
      const book = env().files[0] ? await readBook(env().files[0]) : null;
      t.same(
        [
          /^الرصيد اليومي بتاريخ 07-12-2026 \d{4}-\d{2}-\d{2}\.xlsx$/u.test(env().files[0]?.name ?? ''),
          book?.names,
          book?.sheets.map((sheet) => [sheet.A1, (sheet.A2 ?? '').startsWith('اليوم 07/12/2026 · مزرعة النور · صُدِّر في '), sheet.A4, sheet.C3 ?? null]),
        ],
        [true, ['مواد العلف', 'العلف'], [['مواد العلف', true, 'ذرة صفراء', null], ['العلف', true, 'زيت', null]]],
        'K1 ملفّ بأوراق: ورقة لكلّ جدول بعنوانه، وسطر النطاق ثمّ المنشأة في كلّ ورقة، واسم الملفّ عنوانه بتاريخه «07-12-2026» ثمّ اليوم',
      );
      clear();
    }

    // ── H: من خارج الشريط (exportIn: شريط الهاتف فوق البطاقات والجدول بشريطه مخفيّ، مراجعة المرحلة ٢ X4) ─────────────────────────
    {
      // الملفّ نفسه من الطريقين، كلٌّ على صفحةٍ جديدة بصفحتين: الشريط يُضغط، أو exportIn بالغلاف كلّه (العنوان h1 قبل الجدول لا يُحسب شريطاً).
      // ووقت التصدير وحده يُطوى (ضغطتان في دقيقتين).
      const at = (line) => (line ?? '').replace(/صُدِّر في \d{2}\/\d{2}\/\d{4} الساعة \d{2}:\d{2}$/u, 'صُدِّر في …');
      const xlsxBy = async (how) => {
        setSharing('none');
        env().files.length = 0;
        env().toasts.length = 0;
        const asked = [];
        const Page = listPage(m, {
          pages: [ITEMS.slice(0, 2), ITEMS.slice(2)],
          scope: 'البحث: «ذرة»',
          load: async (next) => {
            asked.push(next);
            await settle(2);
            return { rows: ITEMS.slice(2), next: null };
          },
        });
        const box = mount(m.h(Page));
        if (how === 'bar') await press(barButtons(box)[0], box);
        else await run.exportIn('xlsx', box);
        const file = env().files[0] ?? null;
        const book = file ? await readBook(file) : null;
        clear();
        return { asked, name: file?.name ?? null, names: book?.names ?? null, sheets: (book?.sheets ?? []).map((sheet) => ({ ...sheet, A2: at(sheet.A2) })), toasts: env().toasts.map((toast) => toast.tone) };
      };
      const byBar = await xlsxBy('bar');
      const byRoot = await xlsxBy('root');
      t.same(
        [byRoot, [byRoot.asked, byRoot.sheets[0]?.A8 ?? null, byRoot.sheets[0]?.A9 ?? null, byRoot.sheets[0]?.A2]],
        [byBar, [[1], 'ملح', 'المجموع', 'المخزن الرئيسي · البحث: «ذرة» · كلّ الصفحات · مزرعة النور · صُدِّر في …']],
        'H1 exportIn بغلاف الجدول = شريطه حين يُضغط: الاسم والورقة والخلايا كلّها، وبعد تحميل الباقي بالقارئ نفسه (الصفوف الخمسة و«كلّ الصفحات») والنطاق كاملاً',
      );
      const pdfBy = async (how) => {
        setSharing('none');
        env().files.length = 0;
        env().shots.length = 0;
        env().toasts.length = 0;
        env().tableWidth = 300;
        const Page = listPage(m, { pages: [ITEMS.slice(0, 2)], scope: 'البحث: «ذرة»' });
        const box = mount(m.h(Page));
        if (how === 'bar') await press(barButtons(box)[1], box);
        else await run.exportIn('pdf', box);
        const node = env().shots[0]?.node ?? null;
        const textOf = (cls) => descendants(node).find((n) => classOf(n).split(' ').includes(cls))?.textContent ?? null;
        const paperTable = descendants(node).find((n) => n.localName === 'table');
        clear();
        return {
          name: env().files[0]?.name ?? null,
          width: env().shots[0]?.options.width ?? null,
          head: [textOf('ofc-org'), textOf('ofc-title'), at(textOf('ofc-sub'))],
          cells: descendants(paperTable).filter((n) => n.localName === 'td' || n.localName === 'th').map((n) => n.textContent),
        };
      };
      const pdfBar = await pdfBy('bar');
      const pdfRoot = await pdfBy('root');
      t.same(
        [pdfRoot, /^رصيد المخزن \d{4}-\d{2}-\d{2}\.pdf$/u.test(pdfRoot.name ?? ''), pdfRoot.cells.includes('1,266.750')],
        [pdfBar, true, true],
        'H2 «PDF» بـexportIn = شريطه: الاسم وعرض الورقة ورأسها (المنشأة والعنوان والنطاق) وخلاياها حرفاً',
      );
      setSharing('none');
      env().files.length = 0;
      env().toasts.length = 0;
      const columns = columnsOf(m);
      const bare = mount(m.h('section', null, m.h('h2', null, 'العلف'), m.h(m.DataTable, { caption: 'العلف', columns, rows: ITEMS.slice(0, 2), rowKey: (row) => row.id, empty: '-', exportable: false })));
      await run.exportIn('xlsx', bare);
      await run.exportIn('pdf', mount(m.h('div', null)));
      await run.exportIn('xlsx', null);
      const detail = 'لم يُرسَل شيء ولم يُنزَّل من «جدول». أعد المحاولة.';
      t.same(
        [env().files.length, env().toasts.map((toast) => [toast.tone, toast.title, toast.detail])],
        [0, [['danger', 'لم يُصنع ملفّ إكسل', detail], ['danger', 'لم يُصنع ملفّ PDF', detail], ['danger', 'لم يُصنع ملفّ إكسل', detail]]],
        'H3 غلافٌ بلا جدولٍ مُصدَّر (exportable={false} بعنوانٍ قبله، أو فارغ، أو بلا غلاف): تنبيه الفشل بلا ملفّ، لا تصديرٌ بلا خصائص ولا صمت',
      );
      clear();
    }
  } finally {
    clear();
  }
}

// ── L: الكسل ─────────────────────────────────────────────────────────────────────────────────────────────────────

function lazinessSuite(t) {
  const read = (file) => readFileSync(path.join(ROOT, file), 'utf8');
  const code = (text) => text.replace(/\/\*[\s\S]*?\*\//gu, '').replace(/^\s*\/\/.*$/gmu, '');
  const table = code(read('src/components/ui/DataTable.tsx'));
  const run = code(read('src/lib/export/run.ts'));
  const day = code(read('src/pages/inventory/DayBalanceView.tsx'));
  t.same(
    [
      (table.match(/import\('\.\.\/\.\.\/lib\/export\/run'\)/gu) ?? []).length,
      /from '[^']*lib\/export\//u.test(table),
      (day.match(/import\('\.\.\/\.\.\/lib\/export\/run'\)/gu) ?? []).length,
      /from '[^']*lib\/export\//u.test(day),
      /import\('\.\/paper\.css'\)/u.test(run),
      /^import '\.\/paper\.css';$/mu.test(run),
    ],
    [1, false, 1, false, true, false],
    'L1 حزمة التصدير تُستورد بـimport() وحده (شريط الجدول و«إكسل» الرصيد اليوميّ)، وأنماط ورقتها بـimport() من الحزمة نفسها',
  );
  const vite = read('vite.config.ts');
  const guard = read('scripts/guards/pwa-guard.mjs');
  const exportRule = vite.indexOf("if (ids.some((id) => /\\/src\\/lib\\/export\\//.test(id))) return 'assets/stores-admin-[hash].js';");
  t.same(
    [exportRule > 0 && exportRule < vite.indexOf("if (chunk.isDynamicEntry) return 'assets/[name]-[hash].js';"), vite.includes("'**/stores-admin-*.{js,css}'"), guard.includes("{ name: 'stores-admin', pattern: /^assets\\/stores-admin-[\\w-]+\\.(js|css)$/ }")],
    [true, false, false],
    'L2 حزمة التصدير (وأنماط ورقتها) باسم stores-admin قبل قاعدة المداخل الديناميكية، وفي التثبيت المسبق (المرحلة ٣، كلمة المالك 2026-12-05: كلّ الصفحات تنفتح بلا نت): لا globIgnores لها ولا استثناء بالاسم في pwa-guard',
  );
}

// ── الطفرات ──────────────────────────────────────────────────────────────────────────────────────────────────────

const MUTANTS = [
  { id: 'T1', file: 'DataTable.tsx', from: 'exportable = true,', to: 'exportable = false,', why: 'بلا شريط افتراضاً' },
  { id: 'T2', file: 'DataTable.tsx', from: '"mb-1.5 flex justify-end gap-2 print:hidden"', to: '"mb-1.5 flex justify-end gap-2"', why: 'الشريط يُطبع' },
  { id: 'T3', file: 'DataTable.tsx', from: 'disabled={!!busy}', to: 'disabled={false}', why: 'ضغطة ثانية تبدأ تصديراً ثانياً' },
  { id: 'T4', file: 'DataTable.tsx', from: ".finally(() => setBusy(null));", to: ';', why: 'الشريط يبقى مشغولاً' },
  { id: 'T5', file: 'DataTable.tsx', from: '() =>\n                  toast({', to: '() =>\n                  void ({', why: 'بلا نت بلا جملة' },
  { id: 'T6', file: 'DataTable.tsx', from: "busy === kind ? t('export.busy', 'يُجهَّز…') :", to: '', why: 'بلا «يُجهَّز…»' },
  { id: 'T7', file: 'DataTable.tsx', from: '        if (node) node.props = props;\n', to: '', why: 'الشريط بلا خصائص آخر رسم: النطاق ساعة الضغط' },
  { id: 'T8', file: 'DataTable.tsx', from: 'title: navigator.onLine ?', to: 'title: false ?', why: '«يحتاج اتصالاً» بالنت أيضاً (X6 كما كان)' },
  { id: 'T9', file: 'DataTable.tsx', from: 'title: navigator.onLine ?', to: 'title: true ?', why: '«أعد تحميل الصفحة» بلا نت' },
  { id: 'R1', file: 'run.ts', from: " || column.key.startsWith('actions-')", to: '', why: 'عمود الأفعال الثاني يُصدَّر' },
  { id: 'R2', file: 'run.ts', from: 'if (clicked.exportAll) await clicked.exportAll();', to: '', why: 'الصفحة الأولى وحدها' },
  { id: 'R3', file: 'run.ts', from: "if (!document.contains(table)) throw new Error('export_stale');", to: '', why: 'جدولٌ خرج من الصفحة يُصدَّر' },
  { id: 'R4', file: 'run.ts', from: "all ? t('export.scope.all', 'كلّ الصفحات') : ''", to: "''", why: 'بلا «كلّ الصفحات»' },
  { id: 'R5', file: 'run.ts', from: "page && !title.includes(page) ? page : ''", to: 'page', why: 'عنوان الصفحة مكرَّر' },
  { id: 'R6', file: 'run.ts', from: "item.getAttribute('data-info') !== 'printed' && ", to: '', why: '«طُبع في» في النطاق' },
  { id: 'R7', file: 'run.ts', from: '.slice(0, 80)', to: '.slice(0, 800)', why: 'اسم بلا حدّ' },
  { id: 'R8', file: 'run.ts', from: "(char < ' ' || char === '\\u{7F}' ? ' ' : char)", to: 'char', why: 'حروف التحكّم في الاسم' },
  { id: 'R9', file: 'run.ts', from: "if (outcome === 'blocked') {", to: "if (outcome === 'never') {", why: 'رفض المتصفّح بلا «أرسل الملفّ»' },
  { id: 'R10', file: 'run.ts', from: "if (outcome === 'downloaded') toast(", to: "if (outcome === 'never') toast(", why: 'التنزيل بلا رسالة' },
  { id: 'R11', file: 'run.ts', from: 'if (over(Math.round(IMAGE_WIDTH / EXPORT_FONT_SCALE)) <= 1) return IMAGE_WIDTH;', to: 'if (over(Math.round(IMAGE_WIDTH / EXPORT_FONT_SCALE)) <= 1000) return IMAGE_WIDTH;', why: 'الجدول العريض قائماً' },
  { id: 'R12', file: 'run.ts', from: 'return more > 1 ? Math.max(LANDSCAPE_WIDTH, Math.ceil(landscape + more)) : LANDSCAPE_WIDTH;', to: 'return LANDSCAPE_WIDTH;', why: 'الأعرض من الأفقيّة يُقصّ' },
  { id: 'R20', file: 'run.ts', from: 'if (over(Math.round(IMAGE_WIDTH / EXPORT_FONT_SCALE)) <= 1) return IMAGE_WIDTH;', to: 'if (over(IMAGE_WIDTH) <= 1) return IMAGE_WIDTH;', why: 'السعة بعرض التصدير لا التخطيط: الجدول المتوسّط قائماً بخطّ أصغر (X7)' },
  { id: 'R21', file: 'run.ts', from: 'Math.max(LANDSCAPE_WIDTH, Math.ceil(landscape + more))', to: 'Math.ceil(landscape + more)', why: 'الأعرض من تخطيط الأفقيّة دون عرضها يخرج قائماً' },
  { id: 'R13', file: 'run.ts', from: "xlsxFile([sheetOf(table, kinds, title, scopeLine(title, props.exportScope, orgName(), at, all, table))], name)", to: "xlsxFile([sheetOf(table, kinds, title, scopeLine(title, props.exportScope, '', at, all, table))], name)", why: 'إكسل بلا المنشأة' },
  { id: 'R14', file: 'run.ts', from: "tables.map((one) => sheetOf(one.table, one.kinds, one.title, subtitle))", to: "tables.slice(0, 1).map((one) => sheetOf(one.table, one.kinds, one.title, subtitle))", why: 'الملفّ بورقة واحدة' },
  { id: 'R22', file: 'run.ts', from: "if (node.nodeType === 1 && (node as Element).getAttribute('data-export-own-scope') !== null) return node;", to: '', why: 'قسمٌ بنطاقه يأخذ رأس الصفحة (X3)' },
  { id: 'R23', file: 'run.ts', from: "    if (node.getAttribute('data-export-own-scope') !== null) continue;\n", to: '', why: 'نطاق قسمٍ بنطاقه يدخل سطر جداول الصفحة (X3)' },
  { id: 'R24', file: 'run.ts', from: 'if (!found?.bar.props) {', to: 'if (!found) {', why: 'غلافٌ بلا شريط (exportable={false}) يُصدَّر بلا خصائص (X4)' },
  { id: 'R25', file: 'run.ts', from: 'const deep = barIn(node);', to: 'const deep = null;', why: 'الشريط في غلافٍ داخليّ لا يُوجد: الهاتف بلا ملفّ (X4)' },
  { id: 'R26', file: 'run.ts', from: 'await exportTable(kind, found.bar, found.bar.props);', to: 'await exportTable(kind, found.bar, { ...found.bar.props, exportAll: undefined });', why: 'الهاتف بالصفحة الأولى وحدها، بلا تحميل الكلّ (X4)' },
  { id: 'R27', file: 'run.ts', from: 'const found = root ? barIn(root) : null;', to: 'const found = barIn(root);', why: 'بلا غلاف: خطأٌ لا تنبيه (X4)' },
  { id: 'R15', file: 'run.ts', from: "if (node.getAttribute('data-export-scope') === null) out.push(...pageScope(node));", to: 'if (node) out.push(...pageScope(node));', why: 'بلا نطاق الصفحة' },
  { id: 'R16', file: 'run.ts', from: '{ light: true }', to: '{}', why: 'الورقة بسمة الشاشة' },
  {
    id: 'R17',
    file: 'run.ts',
    from: "  const { page, frame } = paperOf(table, kinds, { org: orgName(), title, scope });\n  await quietly(() => import('./paper.css')).catch(() => Promise.reject(new Error(UNLOADED)));\n",
    to: "  await quietly(() => import('./paper.css')).catch(() => Promise.reject(new Error(UNLOADED)));\n  const { page, frame } = paperOf(table, kinds, { org: orgName(), title, scope });\n",
    why: 'الورقة تُقرأ بعد تحميل أنماطها: صفوفٌ رُسمت بعد النطاق',
  },
  { id: 'R18', file: 'run.ts', from: 'const props = found.bar.props ?? clicked;', to: 'const props = clicked;', why: 'العنوان والنطاق ساعة الضغط فوق صفوف آخر رسم' },
  { id: 'R19', file: 'run.ts', from: "title.replace(/(\\d)\\/(?=\\d)/gu, (_, digit: string) => `${digit}-`)", to: 'title', why: 'تاريخ العنوان في الاسم «19 11 2026»' },
  { id: 'R20', file: 'run.ts', from: '.catch(() => Promise.reject(new Error(UNLOADED)))', to: '', why: 'أنماط الورقة لم تُحمَّل: «أعد المحاولة» وحدها (X6 كما كان)' },
  { id: 'R21', file: 'run.ts', from: '? navigator.onLine\n', to: '? false\n', why: 'أنماط الورقة بالنت: «يحتاج اتصالاً»' },
  { id: 'R22', file: 'run.ts', from: 'reason === PDF_TOO_LONG', to: "reason === 'none'", why: 'الأطول من 100 صفحة بلا «إكسل»' },
  { id: 'R23', file: 'run.ts', from: 'failed(kind, title, error);', to: 'failed(kind, title);', why: 'الفشل بلا سببه' },
  { id: 'P1', file: 'paper.ts', from: "(kind === 'skip' ? -1 : (kept += 1) - 1)", to: '(kept += 1) - 1', why: 'عمود الأفعال في الورقة' },
  { id: 'P2', file: 'paper.ts', from: 'if (head.org) header.appendChild', to: 'if (!head.org) header.appendChild', why: 'الورقة بلا المنشأة' },
  { id: 'P3', file: 'paper.ts', from: '    if (unseen(element)) {', to: '    if (false) {', why: 'الأزرار في الورقة' },
  { id: 'P4', file: 'paper.ts', from: "if (head.scope) header.appendChild(element('p', 'ofc-sub', head.scope));", to: '', why: 'الورقة بلا نطاق' },
  { id: 'D1', file: 'pdf.ts', from: 'landscape ? { width: A4.height, height: A4.width } : A4', to: 'A4', why: 'الأفقيّة بورقة قائمة' },
  { id: 'D2', file: 'reportImage.ts', from: 'const landscape = width >= LANDSCAPE_WIDTH;', to: 'const landscape = false;', why: 'العريض قائماً في الملفّ (الاتّجاه يُقرَّر في reportPdf من عرض التصدير، التكامل 2026-12-08)' },
  { id: 'D3', file: 'reportImage.ts', from: 'if (pages.length > PDF_MAX_PAGES) throw new Error(PDF_TOO_LONG);', to: '', why: 'الأطول من 100 صفحة يُرسم دقائق (X1)' },
  { id: 'D4', file: 'reportImage.ts', from: 'if (!exact) {', to: 'if (false) {', why: 'الورقة الطويلة صورةٌ واحدة مصغَّرة لا تُقرأ (X1 كما كان)' },
];

export default async function (t) {
  const restore = installDom();
  const saved = {
    navigator: Object.getOwnPropertyDescriptor(globalThis, 'navigator'),
    url: { create: URL.createObjectURL, revoke: URL.revokeObjectURL },
  };
  const proto = Object.getPrototypeOf(globalThis.document.body);
  const textProto = Object.getPrototypeOf(globalThis.document.createTextNode(''));
  const commentProto = Object.getPrototypeOf(globalThis.document.createComment(''));
  const cloneOf = function cloneNode(deep) {
    if (this.nodeType === 3) return this.ownerDocument.createTextNode(this.nodeValue);
    if (this.nodeType === 8) return this.ownerDocument.createComment(this.nodeValue);
    const copy = this.ownerDocument.createElement(this.localName);
    for (const [key, value] of this._attrs) copy._attrs.set(key, value);
    if (deep) for (const child of this.childNodes) copy.appendChild(child.cloneNode(true));
    return copy;
  };
  /** الورقة (data-export) التي فيها العقدة، وعرضها المضبوط عليها. */
  const paperWidthOf = (node) => {
    for (let at = node; at; at = at.parentNode) if (at.getAttribute?.('data-export') !== null && at.getAttribute?.('data-export') !== undefined) return Number.parseFloat(at.style.width) || 0;
    return 0;
  };
  const rect = (width) => ({ top: 0, bottom: 0, left: 0, right: width, width, height: 0 });
  proto.cloneNode = cloneOf;
  textProto.cloneNode = cloneOf;
  commentProto.cloneNode = cloneOf;
  // التخطيط المزيّف: الإطار عرض الورقة ناقص حشوتها، والجدول عرض محتواه أو الإطار؛ والنسخة المصوَّرة (data-capture) بطول paperHeight إن ضُبط (P6 وP7)؛
  // وما سواها بلا أبعاد.
  const tallCopy = (node) => env()?.paperHeight > 0 && node.getAttribute?.('data-capture') != null;
  proto.getBoundingClientRect = function boundingRect() {
    if (tallCopy(this)) return { ...rect(0), bottom: env().paperHeight, height: env().paperHeight };
    return this.localName === 'table' ? rect(Math.max(env().tableWidth, paperWidthOf(this) - PAD)) : rect(0);
  };
  Object.defineProperty(proto, 'clientWidth', {
    configurable: true,
    get() {
      return classOf(this).split(' ').includes('ofc-frame') ? Math.max(0, paperWidthOf(this) - PAD) : 0;
    },
  });
  Object.defineProperty(proto, 'clientHeight', {
    configurable: true,
    get() {
      return tallCopy(this) ? env().paperHeight : 0;
    },
  });
  proto.click = function recordClick() {
    env().downloads.push({ tag: this.localName, download: this.download, href: this.href });
  };
  URL.createObjectURL = (file) => {
    if (env().failUrl) throw new Error('no_blob_url');
    env().files.push(file);
    return 'blob:export';
  };
  URL.revokeObjectURL = () => {};
  globalThis.__te = {
    session: { status: 'ready', workspace: { orgName: ORG } },
    toasts: [],
    files: [],
    shared: [],
    shots: [],
    downloads: [],
    tableWidth: 300,
    paperHeight: 0,
    failUrl: false,
    failLoad: false,
    toJpeg: async (node, options) => {
      globalThis.__te.shots.push({ node, options });
      return JPEG;
    },
  };
  try {
    lazinessSuite(t);
    const offline = await bundle({ offline: true });
    await suite(await bundle(), offline, t);
    let caught = 0;
    for (const mutant of MUTANTS) {
      let m;
      try {
        m = await bundle({ mutant });
      } catch (error) {
        t.ok(false, `${mutant.id} لا تنطبق: ${error.message}`);
        continue;
      }
      if (!applied.has(mutant.id)) {
        t.ok(false, `${mutant.id} لا تنطبق: ${mutant.file} ليس في الحزمة أو خارج MUTABLE`);
        continue;
      }
      const probe = createHarness();
      try {
        await suite(m, mutant.file === 'DataTable.tsx' ? await bundle({ mutant, offline: true }) : offline, probe.t);
      } catch {
        probe.t.ok(false, 'crashed');
      }
      const hit = probe.result().failures.length > 0;
      if (hit) caught += 1;
      t.ok(hit, `${mutant.id} (${mutant.why}) يمسكها الفحص`);
    }
    console.log(`  table-export: ${caught} of ${MUTANTS.length} mutants caught`);
  } finally {
    delete proto.cloneNode;
    delete textProto.cloneNode;
    delete commentProto.cloneNode;
    delete proto.getBoundingClientRect;
    delete proto.clientWidth;
    delete proto.clientHeight;
    delete proto.click;
    URL.createObjectURL = saved.url.create;
    URL.revokeObjectURL = saved.url.revoke;
    if (saved.navigator) Object.defineProperty(globalThis, 'navigator', saved.navigator);
    else delete globalThis.navigator;
    delete globalThis.__te;
    restore();
  }
}
