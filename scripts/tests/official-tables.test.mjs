// الجداول والتقارير الرسمية (عقد 0036 الجزء S1، كلمة المالك 2026-11-24: «مرتّبة بشكل رسمي وتاخذ حجم اكبر من الشاشة لدون ما تنحذف او تختفي منها كلمات
// ويكون الكلام الي بيها واضح ايضا واسماء الجداول يكون بيها لون بالخلفية مالتها مثل ترتيب المستشفيات»، و«تطلع بشكل رسمي مثل تقارير المستشفيات»).
// P الجدول العاديّ (بلا variant أو 'plain') بالعلامات نفسها حرفاً حرفاً كما قبل 0036: لقطاتها في fixtures/datatable-plain.json أُخذت من المصدر قبل التغيير
//   (DATATABLE_PLAIN_OUT=1 يعيد كتابتها، ولا يُستعمل إلّا على مصدر لم يتغيّر فيه الجدول العاديّ).
// O الجدول الرسميّ: شريط العنوان (caption أو title) خارج إطار التمرير عنواناً لقارئ الشاشة بمستواه (titleLevel، مراجعة 0036 R3)، والإطار overflow-auto
//   بحدّه، والجدول ofc-grid بحجمه، والرأس يلتفّ بلا أصناف العاديّ،
//   والنصّ ofc-text يلتفّ والبيان ofc-wrap والرقم سطر واحد، والمجاميع بلا أصناف العاديّ، ولا truncate، والثابت والنبرة كما هما.
// C official.css: الرموز بالسمتين وكلّ نصّ على خلفية ملوّنة ≥ 4.5:1، والطباعة بالألوان، والجدول كلّه على الورق برأس يتكرّر، وكلّ اسم ofc-
//   مستعمل له قاعدة ولا يولّد له Tailwind شيئاً، ولا @tailwind ولا @apply (CSS الإقلاع لا يكبر)؛ وdatatable.css: الجدول جزءٌ من الصفحة (data-page).
// W كلّ صفحة بعرض الشاشة (كلمة المالك 2026-12-03: «خلي عرض الشاشات يكون على كل حجم الشاشة بحيث ما يخلي فراغات او مساطرة نضطر نحركها»): <main>
//   والشريط العلويّ في القشرة الحقيقية بلا حدّ عرض، والجدول الذي تسعه الصفحة جزءٌ منها (data-page) بلا مسطرة، والذي لا تسعه في إطاره كما كان.
// G من يستعمل variant="official" يحمل official.css: OfficialReport في حزمة القاعات، أو dayReport.css (@import) في حزمة المخزون، أو sheet.css (@import) في
//   حزمة الحسابات (ورقة الحساب، عقد 0044)، والقطع المشتركة بلا أنماط.
import 'fake-indexeddb/auto';
import { build } from 'esbuild';
import { readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { generatedClasses } from '../guards/ui-guard.mjs';
import { descendants, Element, installDom, settle } from './dom.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const PLAIN_FIXTURE = path.join(ROOT, 'scripts', 'tests', 'fixtures', 'datatable-plain.json');
const CSS_FILE = path.join(ROOT, 'src', 'components', 'ui', 'official.css');

async function bundle(contents, plugins = []) {
  const result = await build({
    stdin: { contents: `${contents} export { renderToStaticMarkup } from 'react-dom/server.browser'; export { createElement as h } from 'react';`, resolveDir: ROOT, loader: 'tsx' },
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

/** جداول تغطّي كلّ فرع في DataTable العاديّ: الأحجام الثلاثة، والعمود الثابت والملتفّ، والمجموع والتذييل، والتفصيل تحت الصفّ، وصفّ التحذير والمختار، والفارغ. */
function plainCases(m) {
  const n = (value) => m.h(m.Num, null, value);
  const sheetColumns = [
    { key: 'age', header: 'العمر', kind: 'number', cell: (row) => n(String(row.age)) },
    { key: 'date', header: 'التاريخ', sticky: true, cell: (row) => n(row.on) },
    { key: 'dead', header: 'الهلاكات', kind: 'number', cell: (row) => (row.dead === null ? '' : n(String(row.dead))), total: n('32') },
    { key: 'feed', header: 'العلف (كغم)', kind: 'number', cell: (row) => n(row.feed), total: n('1,000') },
    { key: 'note', header: 'الملاحظات', wrap: true, cell: (row) => row.note },
  ];
  const sheetRows = [
    { on: '01/12', age: 18, dead: 3, feed: '250', note: 'تهوية جيّدة' },
    { on: '02/12', age: 19, dead: null, feed: '450', note: '' },
    { on: '03/12', age: 20, dead: 4, feed: '300', note: 'ملاحظة أطول من غيرها تلتفّ داخل خليّتها' },
  ];
  const partyColumns = [
    { key: 'name', header: 'الجهة', sticky: true, cell: (row) => row.name },
    { key: 'mill', header: 'المعمل', kind: 'number', cell: (row) => n(row.mill) },
    { key: 'farm', header: 'الحقل', kind: 'number', cell: (row) => n(row.farm) },
  ];
  const partyRows = [
    { id: 'p1', name: 'مورّد العلف', mill: '1,250,000', farm: '0' },
    { id: 'p2', name: 'زبون الطيور', mill: '0', farm: '410,500' },
  ];
  return {
    sheet_sm: { caption: 'هلاكات قاعة (7)', columns: sheetColumns, rows: sheetRows, rowKey: (row) => row.on, empty: 'لا أيام بعد.', totalLabel: 'المجموع', size: 'sm', rowTone: (row) => (row.on === '03/12' ? 'mark' : null) },
    sheet_md: { caption: 'أيام الوجبة', columns: sheetColumns, rows: sheetRows, rowKey: (row) => row.on, empty: 'لا أيام بعد.', totalLabel: 'المجموع' },
    halls_lg: {
      caption: 'القاعات',
      columns: [
        { key: 'hall', header: 'القاعة', sticky: true, cell: (row) => row.hall },
        { key: 'live', header: 'الحيّ', kind: 'number', cell: (row) => n(row.live) },
        { key: 'state', header: 'الجولة', cell: (row) => row.state },
      ],
      rows: [
        { hall: 'قاعة 1', live: '4,900', state: 'لم تُسجَّل الجولة' },
        { hall: 'قاعة 2', live: '5,010', state: 'سُجّلت' },
      ],
      rowKey: (row) => row.hall,
      empty: 'لا قاعات.',
      size: 'lg',
      onRowClick: () => {},
      rowTone: (row) => (row.state === 'سُجّلت' ? null : 'warn'),
    },
    parties_footers: {
      caption: 'الجهات',
      columns: partyColumns,
      rows: partyRows,
      rowKey: (row) => row.id,
      empty: '—',
      totalLabel: 'المجموع',
      footers: [
        { key: 'receivable', label: 'لنا عند الناس', cells: { farm: n('410,500') } },
        { key: 'payable', label: 'علينا للناس', cells: { mill: n('1,250,000') } },
      ],
    },
    footers_only: { caption: 'الجهات', columns: partyColumns, rows: [], rowKey: (row) => row.id, empty: 'لا جهات بعد.', footers: [{ key: 'receivable', label: 'لنا عند الناس', cells: { farm: n('0') } }] },
    empty_totals: { caption: 'أيام الوجبة', columns: sheetColumns, rows: [], rowKey: (row) => row.on, empty: 'لا أيام بعد.', totalLabel: 'المجموع' },
    sub_rows: {
      caption: 'الكشف التفصيلي',
      columns: partyColumns,
      rows: partyRows,
      rowKey: (row) => row.id,
      empty: '—',
      subRow: (row) => (row.id === 'p1' ? m.h('ul', null, m.h('li', null, 'علف بادئ 2 طنّ')) : null),
    },
  };
}

// ── أدوات العلامات ──────────────────────────────────────────────────────────────────────────────────────────────────
const classesOf = (html, tag) => [...html.matchAll(new RegExp(`<${tag}(?=[\\s>])[^>]*?class="([^"]*)"`, 'gu'))].map((match) => match[1]);
const between = (html, open, close) => html.split(open)[1]?.split(close)[0] ?? '';
const words = (cls) => cls.split(/\s+/u).filter(Boolean);

// ── التباين (WCAG 2.1) ────────────────────────────────────────────────────────────────────────────────────────────
const channel = (value) => {
  const c = value / 255;
  return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
};
const luminance = ([r, g, b]) => 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
const contrast = (a, b) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};
/** رموز كتلة CSS بمحدّدها الحرفيّ (‎:root أو .dark أو .clarity…): الاسم ← [r, g, b]. */
function tokenBlock(css, selector) {
  const out = {};
  const pattern = new RegExp(`(?:^|\\n)${selector.replace(/[.]/gu, '\\.')}\\s*\\{([^}]*)\\}`, 'gu');
  for (const match of css.matchAll(pattern)) {
    for (const decl of match[1].matchAll(/--([\w-]+):\s*(\d+)\s+(\d+)\s+(\d+)\s*;/gu)) out[decl[1]] = [Number(decl[2]), Number(decl[3]), Number(decl[4])];
  }
  return out;
}

function sourceFiles(dir) {
  const out = [];
  for (const name of readdirSync(dir)) {
    const full = path.join(dir, name);
    if (statSync(full).isDirectory()) out.push(...sourceFiles(full));
    else if (/\.(tsx?|css)$/u.test(name)) out.push(full);
  }
  return out;
}

export default async function (t) {
  const m = await bundle(
    "export { DataTable, Num } from './src/components/ui/DataTable.tsx'; export { LedgerTable } from './src/components/ui/LedgerTable.tsx';",
  );
  const cases = plainCases(m);
  const entries = [
    { date: '2026-10-01', doc: 'FD-2026-0001', memo: 'علف بادئ', debit: 250_000_000n, credit: 0n },
    { date: '2026-10-05', doc: 'RC-2026-0003', memo: 'قبضنا نقداً', debit: 0n, credit: 100_000_000n },
  ];
  const render = (props) => m.renderToStaticMarkup(m.h(m.DataTable, props));
  const now = Object.fromEntries(Object.entries(cases).map(([name, props]) => [name, render(props)]));
  now.ledger = m.renderToStaticMarkup(m.h(m.LedgerTable, { caption: 'كشف', entries, opening: 15_000_000n }));

  // ── P: الجدول العاديّ لم يتغيّر حرفاً ─────────────────────────────────────────────────────────────────────────────
  if (process.env.DATATABLE_PLAIN_OUT === '1') {
    writeFileSync(PLAIN_FIXTURE, `${JSON.stringify(now, null, 2)}\n`);
    t.ok(true, `P كُتبت لقطات الجدول العاديّ (${Object.keys(now).length})`);
    return;
  }
  const before = JSON.parse(readFileSync(PLAIN_FIXTURE, 'utf8'));
  t.same(Object.keys(now), Object.keys(before), 'P اللقطات نفسها');
  // وشريط التصدير (المرحلة ٢ «ت»): فوق الجدول بغلافٍ يضيق، والجدول تحته بالعلامات نفسها حرفاً؛ وبلا شريط (exportable={false}) الجدول كما قبل 0036 بلا غلاف.
  const underBar = (html) =>
    html.match(/^<div class="min-w-0"><div class="mb-1\.5 flex justify-end gap-2 print:hidden"><button [^>]*>إكسل<\/button><button [^>]*>PDF<\/button><\/div>(.*)<\/div>$/su)?.[1] ?? null;
  for (const [name, html] of Object.entries(before)) t.eq(underBar(now[name]), html, `P الجدول العاديّ «${name}» بالعلامات نفسها حرفاً حرفاً كما قبل 0036 (تحت شريط التصدير)`);
  for (const [name, props] of Object.entries(cases)) {
    t.eq(render({ ...props, exportable: false }), before[name], `P وبلا شريط التصدير (exportable={false}) «${name}» كما قبل 0036 حرفاً بلا غلاف`);
    t.eq(render({ ...props, variant: 'plain' }), now[name], `P variant="plain" صراحةً = بلا variant («${name}»)`);
  }

  // ── O: الجدول الرسميّ ────────────────────────────────────────────────────────────────────────────────────────────
  const official = (name, extra = {}) => render({ ...cases[name], variant: 'official', ...extra });
  {
    // البنية بلا شريط التصدير كما كانت؛ والشريط (الافتراض، المرحلة ٢ «ت») أوّل ما في .ofc فوق شريط العنوان، وما بعده حرفاً كما بلاه.
    const html = official('sheet_md', { exportable: false });
    t.eq(
      official('sheet_md').replace(/^<div class="ofc"><div class="mb-1\.5 flex justify-end gap-2 print:hidden"><button [^>]*>إكسل<\/button><button [^>]*>PDF<\/button><\/div>/u, '<div class="ofc">'),
      html,
      'O1 شريط التصدير (الافتراض) أوّل ما في .ofc فوق شريط العنوان، وما بعده كما بلا شريط حرفاً',
    );
    const outer = html.match(/^<div class="([^"]*)">/u)?.[1];
    const band = html.match(/^<div class="ofc"><div class="ofc-band" role="heading" aria-level="2">([^<]*)<\/div>/u)?.[1];
    const frame = html.match(/<\/div><div class="([^"]*)"><table/u)?.[1];
    t.same([outer, band, frame], ['ofc', 'أيام الوجبة', 'ofc-frame max-h-[70dvh] overflow-auto'], 'O1 شريط العنوان باسم الجدول (caption) فوق إطار التمرير عنواناً من المستوى الثاني افتراضاً، والإطار overflow-auto بحدّه كالعاديّ');
    t.ok(html.includes('<caption class="sr-only">أيام الوجبة</caption>') && !html.includes('aria-hidden'), 'O1 وcaption الجدول اسمه لقارئ الشاشة باقٍ، والشريط لا يُخفى عنه (يُتنقَّل إليه بالعناوين)');
    t.same(words(classesOf(html, 'table')[0]), ['w-full', 'border-separate', 'border-spacing-0', 'ofc-grid'], 'O1 الجدول ofc-grid (الحجم المتوسّط أساسه)، بلا text-sm ولا حوافّ العاديّ');
    const heads = classesOf(between(html, '<thead>', '</thead>'), 'th');
    t.same(
      heads.map((cls) => [words(cls).includes('bg-surface-2'), words(cls).includes('whitespace-nowrap'), words(cls).includes('text-xs'), words(cls).includes('sticky'), words(cls).includes('text-right')]),
      [
        [false, false, false, true, true],
        [false, false, false, true, false],
        [false, false, false, true, true],
        [false, false, false, true, true],
        [false, false, false, true, false],
      ],
      'O2 الرأس بلا خلفية العاديّ ولا سطر واحد ولا خطّ صغير (ألوانه وخطّه في official.css)، ثابت بالتمرير، والرقميّ على اليمين',
    );
    t.ok(/<th scope="col" class="sticky top-0 start-0 z-\[2\] text-start">التاريخ<\/th>/u.test(html), 'O2 العمود الثابت ثابتٌ في الرأس الرسميّ');
    const cells = classesOf(between(html, '<tbody>', '</tbody>'), 'td').slice(0, 5).map(words);
    t.same(
      cells.map((cls) => [cls.includes('ofc-text'), cls.includes('ofc-wrap'), cls.includes('whitespace-nowrap'), cls.includes('tabular-nums'), cls.includes('px-3')]),
      [
        [false, false, true, true, false],
        [true, false, false, false, false],
        [false, false, true, true, false],
        [false, false, true, true, false],
        [false, true, false, false, false],
      ],
      'O3 الرقم سطر واحد على خانة الآحاد، والنصّ ofc-text يلتفّ، والبيان ofc-wrap، والحشوة من official.css',
    );
    t.ok(cells[1].includes('sticky') && cells[1].includes('bg-surface-1'), 'O3 الخلية الثابتة معتمة كالعاديّ');
    const foot = between(html, '<tfoot>', '</tfoot>');
    t.ok(/^<tr><th scope="row" colSpan="2" class="text-start">المجموع<\/th>/u.test(foot), `O4 صفّ المجاميع بلا أصناف العاديّ (غامق على خلفية العلامة في official.css): ${foot.slice(0, 80)}`);
    t.ok(!/truncate|line-clamp|text-ellipsis/u.test(html), 'O5 لا قصّ في أيّ خلية (لا truncate ولا line-clamp)');
  }
  {
    const html = official('sheet_sm', { title: 'عنوان آخر', titleLevel: 3 });
    t.same(
      [html.match(/<div class="ofc-band" role="heading" aria-level="3">([^<]*)<\/div>/u)?.[1], words(classesOf(html, 'table')[0]).slice(-2), /<caption class="sr-only">هلاكات قاعة \(7\)<\/caption>/u.test(html)],
      ['عنوان آخر', ['ofc-grid', 'ofc-sm'], true],
      'O6 title يغلب caption في الشريط وحده، وtitleLevel مستواه عنواناً، والحجم الصغير ofc-sm',
    );
    const marked = html.match(/<tr class="([^"]*)" data-tone="mark">/u)?.[1];
    t.ok(marked !== undefined && words(marked).includes('bg-surface-3'), 'O6 صفّ اليوم المختار بخلفيته ونبرته كالعاديّ');
    const note = classesOf(between(html, '<tbody>', '</tbody>'), 'td').map(words).find((cls) => cls.includes('ofc-wrap'));
    t.ok(note && !note.includes('min-w-48') && !note.includes('whitespace-nowrap') && !note.includes('px-3'), 'O6 بيان الورقة بلا عرض أدنى ولا سطر واحد ولا px-3 (L1 0035: ستّة أعمدة بعرض 360؛ العرض الأدنى من 640 في official.css)');
  }
  {
    const html = official('halls_lg');
    t.same([words(classesOf(html, 'table')[0]).at(-1), (html.match(/data-tone="warn"/gu) ?? []).length], ['ofc-lg', 1], 'O7 الحجم الكبير ofc-lg، وصفّ التحذير بنبرته');
    const empty = official('empty_totals');
    t.ok(/<td colSpan="5" class="ofc-empty text-center text-ink-muted">لا أيام بعد.<\/td>/u.test(empty) && !empty.includes('<tfoot>'), 'O7 الجدول الفارغ بسطره وبلا مجاميع');
    const footers = official('parties_footers');
    t.same((between(footers, '<tfoot>', '</tfoot>').match(/<tr>/gu) ?? []).length, 3, 'O7 المجموع والتذييلان صفوف tfoot بلا أصناف العاديّ');
    const sub = official('sub_rows');
    t.ok(sub.includes('<tr data-sub-row="true"><td colSpan="3"><ul><li>علف بادئ 2 طنّ</li></ul></td></tr>'), 'O7 التفصيل تحت الصفّ بعرض الجدول بلا أصناف العاديّ');
  }

  // ── C: official.css ──────────────────────────────────────────────────────────────────────────────────────────────
  const css = readFileSync(CSS_FILE, 'utf8');
  const tokensCss = readFileSync(path.join(ROOT, 'src', 'styles', 'tokens.css'), 'utf8');
  {
    const light = { ...tokenBlock(tokensCss, ':root'), ...tokenBlock(css, ':root') };
    const dark = { ...light, ...tokenBlock(tokensCss, '.dark'), ...tokenBlock(css, '.dark') };
    const clarity = { ...light, ...tokenBlock(tokensCss, '.clarity') };
    const darkClarity = { ...dark, ...tokenBlock(tokensCss, '.dark.clarity') };
    const pairs = [
      ['on-band', 'ofc-band', 'شريط الجدول'],
      ['on-band', 'ofc-bar', 'شريط القسم'],
      ['ofc-head-ink', 'ofc-head', 'رأس الجدول'],
      ['ink', 'ofc-total', 'صفّ المجاميع'],
      ['ofc-head-ink', 'ofc-label', 'عنوان مربّع البيانات'],
      ['ofc-head-ink', 'ofc-label', 'العنوان الفرعيّ'],
      ['ofc-brand-ink', 'surface', 'اسم المنشأة على سطح الصفحة (الهاتف)'],
      ['ofc-brand-ink', 'surface-1', 'اسم المنشأة على الورقة'],
      ['ink-muted', 'surface-1', 'سطر الحال تحت العنوان'],
      ['ink-muted', 'surface', 'سطر الحال (الهاتف)'],
      ['ink', 'surface-1', 'خلايا الجدول ومربّعات البيانات'],
    ];
    const name = (token) => (token === 'on-band' ? 'ofc-on-band' : token);
    const rows = [];
    for (const [themeName, theme] of [['الفاتح', light], ['الداكن', dark], ['وضوح', clarity], ['وضوح الداكن', darkClarity]]) {
      for (const [ink, ground, what] of pairs) {
        const a = theme[name(ink)];
        const b = theme[name(ground)];
        const ratio = a && b ? contrast(a, b) : 0;
        rows.push([themeName, what, Math.round(ratio * 100) / 100, ratio >= 4.5]);
      }
    }
    const failing = rows.filter((row) => !row[3]);
    t.same(failing, [], `C1 كلّ نصّ رسميّ ≥ 4.5:1 في السمات الأربع (${rows.length} زوجاً؛ أدناها ${Math.min(...rows.map((row) => row[2]))}:1)`);
    t.same(
      Object.keys(tokenBlock(css, ':root')).filter((token) => token.startsWith('ofc-')).sort(),
      ['ofc-band', 'ofc-bar', 'ofc-brand-ink', 'ofc-head', 'ofc-head-ink', 'ofc-label', 'ofc-on-band', 'ofc-rule', 'ofc-total'],
      'C1 الرموز كلّها على :root بقيم RGB (rgb(var(--x)) كـtokens.css)',
    );
    t.ok(!/#[0-9a-f]{3,8}\b|rgba?\(\s*\d/iu.test(css.replace(/\/\*[\s\S]*?\*\//gu, '')), 'C1 لا لون مكتوب خارج كتل الرموز (كلّها rgb(var(--…)))');
  }
  {
    const printBlock = css.split('@media print {')[1] ?? '';
    const exact = (selector) => new RegExp(`${selector.replace(/[.*+?^${}()|[\]\\]/gu, (c) => `\\${c}`)}[^{]*\\{[^}]*print-color-adjust: exact`, 'u').test(css);
    t.same(
      [
        ['.ofc-band', '.ofc-grid > thead > tr > th', '.ofc-grid > tfoot > tr > *', '.ofc-info dt', '.ofc-bar', '.ofc-subbar'].map(exact),
        /\.ofc-frame\s*\{\s*max-height: none;\s*overflow: visible;/u.test(printBlock),
        /\.ofc-grid > thead\s*\{\s*display: table-header-group;/u.test(printBlock),
        /\.ofc-grid > tfoot\s*\{\s*display: table-row-group;/u.test(printBlock),
        /\.ofc-grid > tbody > tr,[^{]*\{\s*break-inside: avoid;/u.test(printBlock),
        /\.ofc-band,[^{]*\{\s*break-after: avoid;/u.test(printBlock),
        /\[data-capture\] \.ofc-frame\s*\{\s*max-height: none;\s*overflow: visible;/u.test(css),
        !/@page/u.test(css.replace(/\/\*[\s\S]*?\*\//gu, '')),
      ],
      [[true, true, true, true, true, true], true, true, true, true, true, true, true],
      'C2 تُطبع بألوانها، والجدول كلّه على الورق (بلا حدّ ارتفاع ولا تمرير) برأسٍ يتكرّر في كلّ صفحة ومجاميع مرّة، والصفّ والشريط لا ينفصلان، والصورة كذلك؛ و@page في أسلوب الصفحة لا هنا',
    );
    // C3 الصفحة بعرض الشاشة (2026-12-03): لا «صفحة عريضة» بعد (كلّ صفحة كذلك)، والجدول الذي تسعه الصفحة جزءٌ منها بقواعد datatable.css الكسولة مع
    // حزمة الجدول: على الشاشة وحدها يُشال حدّ إطاره ولا يُمرَّر هو (clip لا يصنع إطار تمرير)، ورأسه ثابتٌ تحت الشريط العلويّ (h-14 = 3.5rem وحدّه 1px
    // وحاشية أعلى الشاشة)، والخانة المنتقلة إليها لا تختبئ تحتهما، وفي الصورة (data-capture) بلا شريط علويّ؛ والورق بقواعده كما كان إلّا قاعدةً واحدة
    // لإطار الجدول نفسه: بلا حدّ ارتفاع ولا تمرير (مراجعة المرحلة ٢ F1: غلاف شريط التصدير أبطل قاعدة الصفحة فقُصّ الجدول المطبوع).
    const pageCss = readFileSync(path.join(ROOT, 'src', 'components', 'ui', 'datatable.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//gu, '');
    const screenBlock = pageCss.split('@media screen {')[1] ?? '';
    const groupedCss = readFileSync(path.join(ROOT, 'src', 'components', 'ui', 'groupedHead.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//gu, '');
    const groupedScreen = groupedCss.split('@media screen {')[1] ?? '';
    t.same(
      [
        /data-wide|100rem/u.test(css),
        sourceFiles(path.join(ROOT, 'src')).filter((file) => /wideStore|useWidePage|data-wide/u.test(readFileSync(file, 'utf8'))).map((file) => path.relative(ROOT, file)),
        /:root\s*\{\s*--dt-top: calc\(3\.5rem \+ 1px \+ env\(safe-area-inset-top, 0px\)\);\s*\}/u.test(pageCss),
        /^\s*div\[data-page\]\s*\{\s*max-height: none;\s*overflow: clip;\s*\}/mu.test(screenBlock),
        /\[data-page\] > table > thead > tr > th\s*\{\s*top: var\(--dt-top\);\s*\}/u.test(screenBlock),
        /\[data-page\] > table > tbody > tr > td\s*\{\s*scroll-margin-top: calc\(var\(--dt-top\) \+ 3\.5rem\);\s*\}/u.test(screenBlock),
        /\[data-capture\] \[data-page\] > table > thead > tr > th\s*\{\s*top: 0;\s*\}/u.test(screenBlock),
        // والنسخة بعرض الصورة لا تُقصّ (أخصّ من div[data-page]): ورقة الفاتورة 560 قد تضيق عن جدولٍ وسعته الشاشة.
        /\[data-capture\] div\[data-page\]\s*\{\s*overflow: visible;\s*\}/u.test(screenBlock),
        // والرأس بسطرين (0042: أعمدة بمجموعة، groupedHead.css الكسول مع حزمة القاعات) ثابتٌ كلّه تحت الشريط، وفي الصورة أعلاها، والخانة تحته تترك له
        // سطرين؛ على الشاشة وحدها.
        /\[data-page\] > table > thead\[data-grouped\]\s*\{\s*top: var\(--dt-top\);\s*\}/u.test(groupedScreen) &&
          /\[data-capture\] \[data-page\] > table > thead\[data-grouped\]\s*\{\s*top: 0;\s*\}/u.test(groupedScreen) &&
          /\[data-page\] > table > thead\[data-grouped\] ~ tbody > tr > td\s*\{\s*scroll-margin-top: calc\(var\(--dt-top\) \+ 7rem\);\s*\}/u.test(groupedScreen) &&
          !groupedCss.split('@media screen {')[0].includes('data-'),
        // كلّ قاعدة data-page داخل @media screen (لا شيء منها على الورق).
        pageCss.split('@media screen {')[0].includes('data-page'),
        /@tailwind|@apply/u.test(pageCss),
        (pageCss.split('@media print {')[1] ?? '').match(/[^{}]+(?=\{)/gu)?.map((selector) => selector.trim()) ?? [],
      ],
      [false, [], true, true, true, true, true, true, true, false, false, ['.overflow-auto:has(> table)']],
      'C3 لا «صفحة عريضة» (لا data-wide ولا 100rem ولا wideStore في الشفرة)، والجدول جزءٌ من الصفحة على الشاشة وحدها: data-page بلا حدّ ولا تمرير، ورأسه تحت الشريط العلويّ، والخانة لا تختبئ، وفي الصورة أعلاها ولا تُقصّ',
    );
    // C3s شريطٌ ثابت أعلى الصفحة غير الشريط العلويّ يغطّي رأس جدولٍ هو جزءٌ من الصفحة (مقيس في Chromium 2026-12-03: رأس جدول الفواتير اختبأ تحت
    // «المبيعات» و«بيع جديد»). كلّ شريط كذلك معدودٌ هنا بحكمه: صفحة قائمة المبيعات تزيد ارتفاعه الثابت على --dt-top، وأدوات شاشة البيع لا جدول تحتها
    // إلّا في ورقة تُمرَّر هي (sellKit Sheet: overflow-y: auto، فالجدول في إطاره). شريطٌ جديد يُعدّ هنا بعد أن يُقاس.
    const stickyTops = [
      ...new Set(
        sourceFiles(path.join(ROOT, 'src'))
          .filter((file) => file.endsWith('.css'))
          .flatMap((file) =>
            [...readFileSync(file, 'utf8').replace(/\/\*[\s\S]*?\*\//gu, '').matchAll(/([^{}]+)\{([^{}]*)\}/gu)]
              .filter(([, , body]) => /position: sticky/u.test(body) && /(^|[\s;])top:/u.test(body))
              .map(([, selector]) => `${path.relative(ROOT, file)} ${selector.trim()}`),
          ),
      ),
    ].sort();
    // وبأصناف Tailwind في الشفرة (sticky مع top-): الشريط العلويّ، ورأس الجدول بسطرين (0042) وهو رأس الجدول نفسه لا شريطٌ فوقه: ثابتٌ كلّه
    // (thead[data-grouped]) بقمّة --dt-top على الصفحة (C3) كرؤوس الخانات في الرأس بسطر واحد (أصنافها بقالب فلا يعدّها هذا الفحص).
    const stickyClasses = sourceFiles(path.join(ROOT, 'src'))
      .filter((file) => file.endsWith('.tsx'))
      .filter((file) => [...readFileSync(file, 'utf8').matchAll(/className="([^"]*)"/gu)].some(([, value]) => value.split(/\s+/u).includes('sticky') && value.split(/\s+/u).some((cls) => /(^|:)top-/u.test(cls))))
      .map((file) => path.relative(ROOT, file));
    const salesCss = readFileSync(path.join(ROOT, 'src', 'pages', 'sales', 'doc.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//gu, '');
    const salesHead = /\.sale-list-head\s*\{([^}]*)\}/u.exec(salesCss)?.[1] ?? '';
    t.same(
      [
        stickyTops,
        stickyClasses,
        /\.sale-list-page\s*\{\s*--sale-head: 4rem;\s*--dt-top: calc\(3\.5rem \+ 1px \+ env\(safe-area-inset-top, 0px\) \+ var\(--sale-head\)\);\s*\}/u.test(salesCss),
        /top: calc\(3\.5rem \+ 1px \+ env\(safe-area-inset-top\)\);/u.test(salesHead) && /height: var\(--sale-head\);/u.test(salesHead),
        /\.sale-list-title\s*\{[^}]*white-space: nowrap;/u.test(salesCss),
        /className="sale-ui sale-list-page /u.test(readFileSync(path.join(ROOT, 'src', 'pages', 'sales', 'SalesPage.tsx'), 'utf8')),
      ],
      [[path.join('src', 'pages', 'sales', 'doc.css') + ' .sale-list-head', path.join('src', 'pages', 'sales', 'sell.css') + ' .sl-tools'], [path.join('src', 'components', 'shell', 'TopBar.tsx'), path.join('src', 'components', 'ui', 'groupedHead.tsx')], true, true, true, true],
      'C3s كلّ شريط ثابت أعلى الصفحة معدود، ورأس جدول قائمة المبيعات يثبت تحت عنوانها الثابت (ارتفاعه ثابت والعنوان سطرٌ واحد) لا وراءه',
    );
    t.ok(!/@tailwind|@apply|theme\(/u.test(css), 'C4 لا @tailwind ولا @apply ولا theme(): الملفّ لا يولّد أصناف Tailwind');
    // ما أمسكته صور Chromium (عرض 1280 و390): التاريخ انكسر «13/11/202» ثمّ «6» بـoverflow-wrap: anywhere؛ وورقة القاعة بعرض 360 خرجت 22 نقطة عن
    // إطارها بخطّ الرأس 15. ومراجعة 0036 بدّلت حقيقتين كانتا هنا: جداول التقرير على الشاشة في إطارها المحدود برأسٍ ثابت (R2)، وشبكة البيانات بعرضها هي (R1)؛
    // فحوصهما بقواعد مقروءة بسياقها في official-review.
    const plainCss = css.replace(/\/\*[\s\S]*?\*\//gu, '');
    t.same(
      [
        /\.ofc-grid bdi\s*\{\s*white-space: nowrap;/u.test(plainCss),
        /overflow-wrap: anywhere/u.test(plainCss),
        /\.ofc-sm > thead > tr > th\s*\{\s*min-width: 0;\s*font-size: 0\.8125rem;/u.test(plainCss),
        /\.ofc-grid td \.flex-col > bdi\s*\{\s*align-self: flex-start;/u.test(plainCss),
        /\[data-capture\] \.ofc-info\s*\{\s*grid-template-columns: repeat\(var\(--ofc-cols, 4\), minmax\(0, 1fr\)\);/u.test(plainCss),
      ],
      [true, false, true, true, true],
      'C6 الرقم والتاريخ لا ينكسران، ورؤوس الورقة 13 نقطة بالهاتف، والرقم فوق كلمته على جانب البداية، وشبكة البيانات في الصورة بأعمدة --ofc-cols',
    );
    // كلّ اسم ofc- في الشاشات له قاعدة هنا، وكلّ قاعدة لاسمٍ مستعمل، ولا يولّد Tailwind لأيّ منها شيئاً (CSS الإقلاع كما هو).
    const used = new Set();
    for (const file of sourceFiles(path.join(ROOT, 'src')).filter((file) => /\.tsx?$/u.test(file))) {
      // أسماء الأصناف وحدها: --ofc-cols رمزٌ لا صنف.
      for (const match of readFileSync(file, 'utf8').matchAll(/(?<![\w-])ofc(?:-[a-z]+)*\b/gu)) used.add(match[0]);
    }
    const defined = new Set([...css.matchAll(/\.(ofc(?:-[a-z]+)*)\b/gu)].map((match) => match[1]));
    t.same([...used].filter((cls) => !defined.has(cls)).sort(), [], `C5 كلّ اسم ofc- مستعمل له قاعدة (${used.size})`);
    t.same([...defined].filter((cls) => !used.has(cls)).sort(), [], `C5 ولا قاعدة لاسم غير مستعمل (${defined.size})`);
    // ‎flex ضابطٌ يولّده Tailwind (فلا يشكو «لا أصناف»، ويثبت أنّ المولِّد يعمل).
    const generated = await generatedClasses(['flex', ...used]);
    t.same([generated.has('flex'), [...used].filter((cls) => generated.has(cls))], [true, []], 'C5 ولا يولّد Tailwind لأسماء ofc- شيئاً (والضابط flex يتولّد)');
  }

  // ── G: حامل الأنماط ──────────────────────────────────────────────────────────────────────────────────────────────
  {
    const files = sourceFiles(path.join(ROOT, 'src')).map((file) => [path.relative(ROOT, file).split(path.sep).join('/'), readFileSync(file, 'utf8')]);
    // الشفرة بلا تعليقاتها: التعليق يذكر variant="official" ولا يستعمله.
    const code = (text) => text.replace(/\/\*[\s\S]*?\*\//gu, '').replace(/^\s*\/\/.*$/gmu, '');
    const users = files.filter(([file, text]) => /\.tsx$/u.test(file) && /variant="official"/u.test(code(text))).map(([file]) => file);
    // والاستيراد للأثر وحده (import '…/OfficialReport';) حاملٌ أيضاً: ورقة القاعة لا تستعمل قطعة منه، وأنماطه تلزمها (كانت تأتي مع useWidePage حتى 2026-12-03).
    const carriers = files.filter(([, text]) => /from '(?:\.\.\/)+components\/ui\/OfficialReport'|from '\.\/OfficialReport'|^import '(?:\.\.\/)+components\/ui\/OfficialReport';$/mu.test(text)).map(([file]) => file);
    // حامل حزمة المخزون («الرصيد اليوميّ»، رسالة الزبون 2026-11-26): القطع بلا أنماط (officialParts) وملفّ CSS يدمج official.css (@import) فيخرج في
    // StockRoutes-*.css؛ لو استوردت حزمتا القاعات والمخزون official.css نفسه لخرج في حزمة مشتركة باسمٍ يحفظه التثبيت المسبق (قيس: weighTickets-*.css).
    const cssCarriers = files.filter(([file, text]) => /\.css$/u.test(file) && /@import '(?:\.\.\/)+components\/ui\/official\.css';/u.test(text)).map(([file]) => file);
    const stockCarriers = files
      .filter(([, text]) => /from '(?:\.\.\/)+components\/ui\/officialParts'/u.test(text) && cssCarriers.some((css) => text.includes(`import './${css.split('/').at(-1)}';`)))
      .map(([file]) => file);
    // وحامل حزمة الحسابات (ورقة الحساب، عقد 0044): ملفّ CSS بجانبه يدمج official.css (@import) فيخرج في AccountsRoutes-*.css، بلا القطع المشتركة (الورقة
    // لا تستعمل منها شيئاً، واستيرادها من حزمة الحسابات يغيّر حزمتها المشتركة مع القاعات والمخزون).
    const cssUsers = files.filter(([, text]) => cssCarriers.some((css) => text.includes(`import './${css.split('/').at(-1)}';`))).map(([file]) => file);
    t.same(
      users.filter((file) => !carriers.includes(file) && !stockCarriers.includes(file) && !cssUsers.includes(file)),
      [],
      `G1 كلّ من يستعمل variant="official" يحمل official.css: OfficialReport في القاعات، أو dayReport.css في المخزون، أو sheet.css في الحسابات (${users.join('، ')})`,
    );
    t.same(
      [files.filter(([, text]) => /official\.css'/u.test(text) && !/@import/u.test(text)).map(([file]) => file), [...cssCarriers].sort()],
      [['src/components/ui/OfficialReport.tsx'], ['src/lib/export/paper.css', 'src/pages/accounts/sections/sheet.css', 'src/pages/inventory/dayReport.css', 'src/pages/reports/story/story.css']],
      'G2 official.css يستورده OfficialReport وحده (لا DataTable: حزمته محفوظة مسبقاً)، ويدمجه dayReport.css وأنماط ورقة التصدير (paper.css) و«التقرير المكتوب» (story.css في StoryPage-*.css المستثناة) وورقة الحساب (sheet.css في AccountsRoutes-*.css المستثناة) وحدها',
    );
    // وأنماط ورقة التصدير (المرحلة ٢ «ت») يستوردها run.ts وحده بـimport() ساعة صنع الورقة، فتخرج مع حزمة التصدير (stores-admin، خارج التثبيت المسبق)
    // لا مع حزمة الجدول المحفوظة.
    t.same(
      files.filter(([, text]) => /paper\.css'/u.test(code(text))).map(([file, text]) => [file, /import\('\.\/paper\.css'\)/u.test(code(text)), /^import '[^']*paper\.css';$/mu.test(text)]),
      [['src/lib/export/run.ts', true, false]],
      'G2 أنماط ورقة التصدير (paper.css) يستوردها run.ts وحده بـimport()، لا استيراداً ثابتاً',
    );
    t.same(
      carriers.filter((file) => !/^src\/pages\/halls\/|^src\/pages\/farm\/FlockPage\.tsx$/u.test(file)),
      [],
      'G3 مستوردو OfficialReport في حزمة القاعات وحدها (HallsRoutes-*.css خارج الإقلاع والتثبيت المسبق بالاسم)',
    );
    const partsUsers = files.filter(([, text]) => /from '(?:\.\.\/)+components\/ui\/officialParts'|from '\.\/officialParts'/u.test(text)).map(([file]) => file);
    const partsSource = files.find(([file]) => file === 'src/components/ui/officialParts.tsx')?.[1] ?? '';
    t.same(
      [partsUsers.sort(), stockCarriers, /\.css'/u.test(code(partsSource))],
      [
        ['src/components/ui/OfficialReport.tsx', 'src/pages/inventory/DayBalanceView.tsx', 'src/pages/reports/story/StoryPage.tsx'],
        ['src/pages/inventory/DayBalanceView.tsx', 'src/pages/reports/story/StoryPage.tsx'],
        false,
      ],
      'G5 القطع المشتركة (officialParts) بلا أنماط، ويستوردها حامل القاعات و«الرصيد اليوميّ» و«التقرير المكتوب» (بحامله story.css) وحدها',
    );
    t.same(
      users.sort(),
      [
        'src/pages/accounts/sections/SheetPage.tsx',
        'src/pages/farm/FlockPage.tsx',
        'src/pages/halls/DailyPage.tsx',
        'src/pages/halls/MonthReportPage.tsx',
        'src/pages/halls/ReportPage.tsx',
        'src/pages/halls/dailyHistory.tsx',
        'src/pages/inventory/DayBalanceView.tsx',
      ],
      'G4 الجداول الرسمية: ورقة الحساب (0044) وورقة القاعة وتقرير الوجبة وتقرير الشهر (0042) والتقرير اليوميّ و«منذ أن بدأنا» و«الرصيد اليوميّ»',
    );
  }

  // ── W: كلّ صفحة بعرض الشاشة، والجدول جزءٌ من الصفحة ────────────────────────────────────────────────────────────────
  const restore = installDom();
  try {
    const STUBS = {
      session: 'export const useSession = () => globalThis.__of.session; export const sessionStore = { get: () => globalThis.__of?.session ?? { status: "loading" } };',
      Toast: 'export const toast = () => {}; export function Toaster() { return null; }',
    };
    const w = await bundle(
      [
        "export { createRoot } from 'react-dom/client';",
        "export { flushSync } from 'react-dom';",
        "export { MemoryRouter } from 'react-router-dom';",
        "export { Shell } from './src/components/shell/Shell.tsx';",
        "export { PageHeader } from './src/components/PageHeader.tsx';",
        "export { infoColumns } from './src/components/ui/OfficialReport.tsx';",
        "export { DataTable } from './src/components/ui/DataTable.tsx';",
      ].join('\n'),
      [
        {
          name: 'official-stubs',
          setup(b) {
            b.onResolve({ filter: /\/lib\/session$|\/Toast$/ }, (args) => ({ path: args.path.split('/').at(-1), namespace: 'of-stub' }));
            b.onLoad({ filter: /.*/, namespace: 'of-stub' }, (args) => ({ contents: STUBS[args.path], resolveDir: ROOT, loader: 'js' }));
          },
        },
      ],
    );
    t.same([1, 2, 5, 6, 7, 8, 9, 10].map(w.infoColumns), [1, 2, 5, 3, 4, 4, 5, 5], 'W0 أعمدة شبكة البيانات: خمسة مربّعات فأقلّ صفٌّ واحد، وأكثر صفّان ممتلئان');
    globalThis.__of = {
      session: {
        status: 'ready',
        offline: false,
        workspace: { userId: 'u-of', orgId: 'org-of', orgName: 'مزرعة', memberId: 'm-of', displayName: 'علي', phone: null, role: 'owner', scopes: [], divisions: ['broiler', 'layer'], canSeeCost: true, canSeeAccounts: true, canSeeSales: true, invites: [], subscription: 'active', confirmedAt: 1 },
      },
    };
    const words = (node) => (node?.getAttribute('class') ?? '').split(' ').filter(Boolean);
    const narrows = (node) => words(node).filter((cls) => /^max-w-|^mx-auto$/u.test(cls));
    {
      const container = globalThis.document.createElement('div');
      globalThis.document.body.appendChild(container);
      const root = w.createRoot(container);
      w.flushSync(() => root.render(w.h(w.MemoryRouter, null, w.h(w.Shell, null, w.h('p', null, 'صفحة')))));
      await settle(20);
      const nodes = descendants(globalThis.document.body);
      const main = nodes.find((node) => node.localName === 'main') ?? null;
      const bar = nodes.find((node) => node.localName === 'header')?.children[0] ?? null;
      t.same(
        [main !== null, narrows(main), words(main).includes('w-full'), bar !== null, narrows(bar), nodes.filter((node) => node.getAttribute?.('data-wide') !== null && node.getAttribute?.('data-wide') !== undefined).length],
        [true, [], true, true, [], 0],
        'W1 القشرة الحقيقية: <main> بعرض الشاشة كلّه (w-full بلا max-w ولا mx-auto؛ كان max-w-6xl = 1152 فبقيت 512 نقطة فارغة بعرض 1920) والشريط العلويّ معه، ولا data-wide',
      );
      w.flushSync(() => root.unmount());
      container.parentNode?.removeChild(container);
    }
    // W3 رأس الصفحة المشترك (PageHeader): أزرار كشف الجهة لم تنكمش (shrink-0) فخرجت بعرض 768 عن الشاشة 32 نقطة وصارت للصفحة كلّها مسطرة (مقيس في
    // Chromium 2026-12-03، والعنوان كلمةٌ في كلّ سطر). الآن: السطر يلتفّ، والعنوان أساسه صفر ويملأ ما بقي وأقلّه 12rem، والأزرار تنكمش وتلتفّ. والقياس في
    // المتصفّح: 66 صورة من 68 كما كانت نقطةً بنقطة (والاثنتان كشف الجهة والحقل بعرض 768: الأزرار تحت العنوان)، ولا مسطرة للصفحة من 640 إلى 1024.
    {
      const container = globalThis.document.createElement('div');
      globalThis.document.body.appendChild(container);
      const root = w.createRoot(container);
      w.flushSync(() => root.render(w.h(w.PageHeader, { title: 'مورّد الذرة', subtitle: 'كشف', actions: w.h('button', null, 'قبضنا') })));
      await settle(5);
      const header = descendants(container).find((node) => node.localName === 'header') ?? null;
      const [title, actions] = header ? header.children : [];
      t.same(
        [
          ['flex', 'flex-col', 'flex-wrap', 'sm:flex-row'].filter((cls) => !words(header).includes(cls)),
          ['flex-1', 'min-w-48'].filter((cls) => !words(title).includes(cls)),
          words(title).filter((cls) => /^(min-w-0|shrink-0|basis-)/u.test(cls)),
          ['flex', 'flex-wrap', 'min-w-0'].filter((cls) => !words(actions).includes(cls)),
          words(actions).filter((cls) => /^shrink-0$/u.test(cls)),
        ],
        [[], [], [], [], []],
        'W3 رأس الصفحة يلتفّ ولا يخرج عن الشاشة: العنوان أساسه صفر ويملأ ما بقي وأقلّه 12rem، والأزرار تنكمش وتلتفّ (لا shrink-0)',
      );
      w.flushSync(() => root.unmount());
      container.parentNode?.removeChild(container);
    }

    // W2 الجدول جزءٌ من الصفحة (DataTable: pageFrame). المتصفّح يقيس، فهنا مقاساتٌ مزيّفة: الإطار بعرض sizes.box وحدّاه 1 و1 (فالمتاح box − 2)،
    // والجدول بعرض sizes.table، وسلفٌ data-scroller «يُمرَّر» (overflow: auto كالنافذة)؛ وResizeObserver مزيّف يُستدعى باليد كما يستدعيه المتصفّح.
    const sizes = { box: 1000, table: 900 };
    const observers = [];
    class FakeObserver {
      constructor(callback) {
        this.callback = callback;
        this.targets = [];
        this.live = true;
        observers.push(this);
      }
      observe(target) {
        this.targets.push(target);
      }
      disconnect() {
        this.live = false;
      }
    }
    const saved = {
      observer: Object.getOwnPropertyDescriptor(globalThis, 'ResizeObserver'),
      style: globalThis.window.getComputedStyle,
      rect: Object.getOwnPropertyDescriptor(Element.prototype, 'getBoundingClientRect'),
    };
    const known = (node) => ({
      borderLeftWidth: '1px',
      borderRightWidth: '1px',
      overflowX: node.getAttribute?.('data-scroller') === null ? 'visible' : 'auto',
      overflowY: node.getAttribute?.('data-scroller') === null ? 'visible' : 'auto',
    });
    try {
      Element.prototype.getBoundingClientRect = function rect() {
        return { width: this.localName === 'table' ? sizes.table : sizes.box, height: 0, top: 0, bottom: 0 };
      };
      globalThis.window.getComputedStyle = known;
      const table = (variant) =>
        w.h(w.DataTable, { caption: 'جدول', variant, columns: [{ key: 'a', header: 'أ', cell: (row) => row.a }], rows: [{ a: 'س' }], rowKey: (row) => row.a, empty: 'لا شيء' });
      const mountTable = (element) => {
        const container = globalThis.document.createElement('div');
        globalThis.document.body.appendChild(container);
        const root = w.createRoot(container);
        w.flushSync(() => root.render(element));
        const box = descendants(container).find((node) => node.localName === 'table')?.parentNode ?? null;
        return {
          box,
          page: () => box?.getAttribute('data-page') ?? null,
          unmount: () => {
            w.flushSync(() => root.unmount());
            container.parentNode?.removeChild(container);
          },
        };
      };
      Object.defineProperty(globalThis, 'ResizeObserver', { value: FakeObserver, configurable: true, writable: true });

      const plain = mountTable(table());
      const watcher = observers.at(-1);
      const seen = [plain.page(), watcher?.targets.map((node) => node.localName), words(plain.box)];
      const resize = () => watcher.callback([], watcher);
      sizes.table = 1200;
      resize();
      seen.push(plain.page());
      sizes.table = 999;
      resize();
      seen.push(plain.page());
      sizes.table = 1000;
      resize();
      seen.push(plain.page());
      // الجدول بأقلّ عرضه (999) والنافذة تضيق: حجمه لا يتغيّر، فالإطار المرصود هو الذي يخبر.
      sizes.table = 999;
      resize();
      sizes.box = 800;
      resize();
      seen.push(plain.page());
      plain.unmount();
      seen.push(watcher.live);
      t.same(
        seen,
        ['', ['table', 'div'], ['max-h-[70dvh]', 'overflow-auto', 'rounded-lg', 'border', 'border-line', 'bg-surface-1'], null, '', null, null, false],
        'W2 الجدول الذي يسعه مكانه جزءٌ من الصفحة (data-page)، والأعرض منه في إطاره كما كان (حتى المتاح + 1 بالضبط)، والجدول والإطار كلاهما مرصودان (الجدول بأقلّ عرضه والنافذة تضيق: يعود لإطاره فلا يُقصّ)، وأصناف الإطار كما هي، والرصد يُفصل بإزالته',
      );

      sizes.box = 1000;
      sizes.table = 900;
      const official = mountTable(table('official'));
      const inDialog = mountTable(w.h('div', { 'data-scroller': '' }, table()));
      t.same(
        [official.page(), words(official.box), inDialog.page()],
        ['', ['ofc-frame', 'max-h-[70dvh]', 'overflow-auto'], null],
        'W2 الجدول الرسميّ مثله، والجدول داخل ما يُمرَّر (نافذة بإطارها) يبقى في إطاره: رأسه يثبت فيه لا تحت شريط الصفحة',
      );
      official.unmount();
      inDialog.unmount();

      globalThis.window.getComputedStyle = () => ({});
      const unknown = mountTable(table());
      const unknownPage = unknown.page();
      unknown.unmount();
      globalThis.window.getComputedStyle = known;
      delete globalThis.ResizeObserver;
      const before = observers.length;
      const bare = mountTable(table());
      t.same(
        [unknownPage, bare.page(), observers.length - before],
        [null, null, 0],
        'W2 بلا مقاسٍ معروف للحدّين أو بلا ResizeObserver يبقى الإطار كما كان (لا قصّ بلا مسطرة)',
      );
      bare.unmount();
    } finally {
      if (saved.observer) Object.defineProperty(globalThis, 'ResizeObserver', saved.observer);
      else delete globalThis.ResizeObserver;
      globalThis.window.getComputedStyle = saved.style;
      if (saved.rect) Object.defineProperty(Element.prototype, 'getBoundingClientRect', saved.rect);
      else delete Element.prototype.getBoundingClientRect;
    }
  } finally {
    delete globalThis.__of;
    restore();
  }
}
