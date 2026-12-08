// الخطّ الأكبر في كلّ تصدير (كلمة المالك 2026-12-07: «وايضا كبر الخط مال تصدير بكل النظام شوية اكبر واوضح»، عقد المرحلة ٢ خ): مفتاحان، واحدٌ للصور
// وملفّات PDF وواحدٌ للطباعة، بالنسبة نفسها، وما يُبقي كلّ ورقة في صفحتها بعدهما. المقاسات نفسها في Chromium الحقيقي في
// docs/plans/phase2/HANDOFF-font.md (الحرف أكبر 13.5–14.6٪ في كلّ ملفّ).
// K المفتاح في src/pages/halls/reportImage.ts محزوماً بـesbuild (html-to-image بديلٌ يسجّل ما يُعطى، وpdf.ts الحقيقي) على DOM نموذجيّ يُخطَّط
//   بعرض النسخة: النسخة تُخطَّط بعرض التصدير ÷ EXPORT_FONT_SCALE وتُرسم بعرضها (لا بعرض التصدير)، وجدولٌ أضيقُ ما يكون أعرض من إطاره يزيدها بقدر ما
//   يفيض ولا تتجاوز عرض التصدير، والارتفاع يُقاس بعد التخطيط، والمقياس 3 (2 و1 لتقرير أطول؛ صحيحٌ لملفّ PDF وبلا تصغير html-to-image بعده)، والخافت
//   والأخفت بلون الحبر في النسخة، والملفّ يُرسم بعرض التخطيط وتُقسم صفحاته بسعته، والتواقيع (footer) لا تبقى وحدها في آخر صفحة (التكامل 2026-12-08).
//   والملفّ الطويل (مراجعة المرحلة ٢ X1): فوق حدّ نقاط اللوحة قطعٌ بالمقياس 1 بلا تصغير، كلٌّ منها صفوفه وحدها بين صفّي فراغ في جدولٍ ثُبّتت أعمدته
//   وبلا رأسٍ مثبَّت، وبين قطعتين تستجيب الصفحة؛ وأطول من PDF_MAX_PAGES صفحة يُرفض قبل أيّ رسم؛ والخطوط تُنتظر قبل القياس (جدولٌ «متدفّق» في النموذج:
//   أعلى كلّ صفٍّ من الصفوف قبله في جسمه الآن).
// P الطباعة: zoom على main في index.css بالنسبة نفسها، وبلا حاشية main، والخافت والأخفت بلون الحبر؛ ولا zoom غيره في المصدر.
// E المداخل: html-to-image لا يُستورد إلّا في reportImage.ts (فكلّ صورة وملفّ PDF يمرّ بالمفتاح)، وكلّ صفحة تطبع داخل main القشرة.
// L ما يُبقي كلّ ورقة في صفحتها بالخطّ الأكبر (كلّ واحد مقيس في Chromium 2026-12-07 وسببه في سطره).
// M طفرات في reportImage.ts وفي نصوص الطباعة: كلّ طفرة يمسكها هذا الفحص نفسه.
import { build } from 'esbuild';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHarness } from './harness.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const read = (rel) => readFileSync(path.join(ROOT, rel), 'utf8');
const IMAGE = 'src/pages/halls/reportImage.ts';

/** بديل html-to-image: يسجّل النسخة كما هي لحظة الرسم وخياراتها، ويعيد PNG أو JPEG بحجم اللوحة التي كانت سترسم. */
const STUB = `
export async function toBlob(node, options) { return globalThis.__shot('png', node, options); }
export async function toJpeg(node, options) { return globalThis.__shot('jpeg', node, options); }
`;

/** الوحدة كما هي أو بطفرة: نصٌّ يوجد في reportImage.ts مرّة واحدة بالضبط يُبدَّل (وإلّا فالطفرة لا تطفر شيئاً ويفشل الفحص). */
async function load(mutant) {
  const result = await build({
    stdin: {
      contents: `export * from './${IMAGE}'; export { pageCapacity, paginate, pdfScale } from './src/lib/pdf.ts';`,
      resolveDir: ROOT,
      loader: 'ts',
    },
    bundle: true,
    write: false,
    format: 'esm',
    platform: 'node',
    target: 'node20',
    logLevel: 'silent',
    plugins: [
      {
        name: 'export-font',
        setup(b) {
          b.onResolve({ filter: /^html-to-image$/ }, () => ({ path: 'html-to-image', namespace: 'stub' }));
          b.onLoad({ filter: /.*/, namespace: 'stub' }, () => ({ contents: STUB, loader: 'js' }));
          if (mutant?.file === 'reportImage.ts') {
            b.onLoad({ filter: /[\\/]src[\\/]pages[\\/]halls[\\/]reportImage\.ts$/ }, (args) => {
              const parts = readFileSync(args.path, 'utf8').split(mutant.from);
              if (parts.length !== 2) throw new Error(`${mutant.id}: the text is in reportImage.ts ${parts.length - 1} times`);
              return { contents: parts.join(mutant.to), loader: 'ts' };
            });
          }
        },
      },
    ],
  });
  return import(`data:text/javascript;base64,${Buffer.from(result.outputFiles[0].text).toString('base64')}`);
}

// ─── DOM نموذجيّ يُخطَّط بعرض النسخة ─────────────────────────────────────────────────────────────────────────────────────
/** حاشية النسخة من كلّ جانب في النموذج (الإطار = عرض النسخة − حاشيتيها). */
const PAD = 16;

class El {
  constructor(tag, model = {}) {
    this.tagName = tag.toUpperCase();
    this.namespaceURI = 'http://www.w3.org/1999/xhtml';
    this.model = model;
    this.attrs = new Map();
    this.children = [];
    this.parentNode = null;
    const props = new Map();
    this.style = {
      setProperty: (name, value) => props.set(name, String(value)),
      getPropertyValue: (name) => props.get(name) ?? '',
    };
  }
  /** امتداد الخلية بسمتها (كالمتصفّح: تُنسخ مع النسخة). */
  get colSpan() {
    return Number(this.getAttribute('colspan') ?? 1);
  }
  set colSpan(value) {
    this.setAttribute('colspan', value);
  }
  get rowSpan() {
    return Number(this.getAttribute('rowspan') ?? 1);
  }
  set rowSpan(value) {
    this.setAttribute('rowspan', value);
  }
  get parentElement() {
    return this.parentNode;
  }
  get firstChild() {
    return this.children[0] ?? null;
  }
  insertBefore(child, ref) {
    child.parentNode?.removeChild(child);
    child.parentNode = this;
    const at = ref ? this.children.indexOf(ref) : -1;
    if (at < 0) this.children.push(child);
    else this.children.splice(at, 0, child);
    return child;
  }
  replaceChildren(...nodes) {
    for (const child of this.children) child.parentNode = null;
    this.children = [];
    for (const node of nodes) {
      node.parentNode?.removeChild(node);
      this.appendChild(node);
    }
  }
  insertCell() {
    return this.appendChild(new El('td'));
  }
  /** صفوف الجدول (أو القسم) بترتيبها: صفوف أقسامه وصفوفه هو. */
  get rows() {
    return this.children.flatMap((node) => (node.tagName === 'TR' ? [node] : ['THEAD', 'TBODY', 'TFOOT'].includes(node.tagName) ? node.children.filter((row) => row.tagName === 'TR') : []));
  }
  get cells() {
    return this.children.filter((node) => node.tagName === 'TD' || node.tagName === 'TH');
  }
  get tBodies() {
    return this.children.filter((node) => node.tagName === 'TBODY');
  }
  get isConnected() {
    let up = this;
    while (up && up !== globalThis.document.body) up = up.parentNode;
    return Boolean(up);
  }
  querySelector(selector) {
    if (selector === ':scope > colgroup') return this.children.find((node) => node.tagName === 'COLGROUP') ?? null;
    throw new Error(`selector ${selector}`);
  }
  get localName() {
    return this.tagName.toLowerCase();
  }
  setAttribute(name, value) {
    this.attrs.set(name, String(value));
  }
  getAttribute(name) {
    return this.attrs.has(name) ? this.attrs.get(name) : null;
  }
  hasAttribute(name) {
    return this.attrs.has(name);
  }
  appendChild(child) {
    child.parentNode = this;
    this.children.push(child);
    return child;
  }
  removeChild(child) {
    this.children = this.children.filter((node) => node !== child);
    child.parentNode = null;
    return child;
  }
  cloneNode(deep) {
    const copy = new El(this.tagName, { ...this.model });
    for (const [name, value] of this.attrs) copy.attrs.set(name, value);
    if (deep) for (const child of this.children) copy.appendChild(child.cloneNode(true));
    return copy;
  }
  *walk() {
    for (const child of this.children) {
      yield child;
      yield* child.walk();
    }
  }
  querySelectorAll(selector) {
    const all = [...this.walk()];
    if (selector === 'table') return all.filter((node) => node.tagName === 'TABLE');
    if (selector === 'tbody') return all.filter((node) => node.tagName === 'TBODY');
    if (selector === '*') return all;
    // حدود الصفحات (PDF_BREAKS): كلّ جزء منها بما يطابقه المتصفّح في هذا النموذج، وجزءٌ لا يعرفه النموذج يرمي (فيظهر هنا أيّ محدِّد جديد).
    const parts = selector.split(',').map((part) => part.trim());
    if (parts.length > 1 && parts.every((part) => part in BREAK_PARTS)) return all.filter((node) => parts.some((part) => BREAK_PARTS[part](node)));
    throw new Error(`selector ${selector}`);
  }
  get tHead() {
    return this.children.find((node) => node.model.kind === 'thead') ?? null;
  }
  /** النسخة (أقرب سلفٍ بـdata-capture) إن كانت في المستند: بلا ذلك لا تخطيط. */
  get capture() {
    let node = this;
    while (node && !node.hasAttribute('data-capture')) node = node.parentNode;
    let up = node;
    while (up && up !== globalThis.document.body) up = up.parentNode;
    return up ? node : null;
  }
  /** عرض تخطيط النسخة: عرضها المكتوب وهي في المستند، وإلّا لا تخطيط (0). */
  get laidWidth() {
    const capture = this.capture;
    const width = capture ? parseFloat(capture.style.width) : NaN;
    return width > 0 ? width : 0;
  }
  get clientWidth() {
    const width = this.laidWidth;
    if (!width || this.model.inline) return 0;
    if (this.model.kind === 'frame') return width - 2 * PAD;
    if (this.model.kind === 'page') return width;
    return 0;
  }
  /** ارتفاع الورقة: وما تزيده خطوطها حين تُحمَّل (fontGrow: document.fonts في K10). */
  get pageHeight() {
    return this.model.height + (globalThis.__fontsLoaded ? (this.model.fontGrow ?? 0) : 0);
  }
  get clientHeight() {
    return this.model.kind === 'page' && this.laidWidth ? this.pageHeight : 0;
  }
  get scrollHeight() {
    return this.clientHeight;
  }
  /**
   * صفّ في جسم الجدول المتدفّق (flowPage): ارتفاعه (المخفيّ 0، وصفّ الفراغ من reportPdf ارتفاع خليته المكتوب وما يزيده النموذج __spacerExtra: قاعدةٌ
   * تغلب ارتفاعه)، وأعلاه من أعلى جسمه بارتفاع ما قبله فيه الآن (صفٌّ يُرفع أو يُزاد يحرّك ما بعده).
   */
  get flowHeight() {
    if (this.model.kind === 'frow') return this.model.hidden ? 0 : this.model.height;
    const css = this.children[0]?.style.cssText ?? '';
    return Number(/height:([\d.]+)px/u.exec(css)?.[1] ?? 0) + (globalThis.__spacerExtra ?? 0);
  }
  get flowTop() {
    const body = this.parentNode;
    let top = body.parentNode.model.top + 30;
    for (const sibling of body.children) {
      if (sibling === this) break;
      top += sibling.flowHeight;
    }
    return top;
  }
  getBoundingClientRect() {
    const box = (top, height, width) => ({ top, bottom: top + height, height, left: 0, right: width, width });
    const width = this.laidWidth;
    if (!width) return box(0, 0, 0);
    const { kind } = this.model;
    if (kind === 'page') return box(0, this.pageHeight, width);
    if (kind === 'ftable') return box(this.model.top, 30 + this.tBodies.flatMap((body) => body.children).reduce((sum, row) => sum + row.flowHeight, 0), this.model.width);
    if (this.tagName === 'TR' && this.parentNode?.model.kind === 'fbody') return this.model.hidden ? box(0, 0, 0) : box(this.flowTop, this.flowHeight, this.parentNode.parentNode.model.width);
    if (kind === 'cell') return box(0, 0, this.model.width);
    if (kind === 'table') {
      const frame = this.parentNode;
      const room = frame.model.inline ? 0 : width - 2 * PAD - 2 * (frame.model.pad ?? 0);
      return box(this.model.top, this.model.height, Math.max(this.model.min, room));
    }
    if (kind === 'thead') return box(this.model.top, 30, 0);
    if (kind === 'row') return box(this.model.bottom - 40, 40, 0);
    if (kind === 'foot' || kind === 'block') return box(this.model.top, this.model.height, width);
    return box(0, 0, 0);
  }
}

/** سلفٌ بالسمة name (فوق العقدة). */
const underAttr = (node, name) => {
  for (let up = node.parentNode; up; up = up.parentNode) if (up.hasAttribute(name)) return true;
  return false;
};

/** أجزاء PDF_BREAKS كما يطابقها المتصفّح في النموذج (صفوفه tr تحت الجدول مباشرة أو تحت جسمه: هي صفوف الجسم والمجموع؛ لا صفّ رأسه). */
const BREAK_PARTS = {
  'tbody > tr': (node) => node.localName === 'tr' && node.parentNode?.localName !== 'thead',
  'tfoot > tr': (node) => node.localName === 'tr' && node.parentNode?.localName !== 'thead',
  header: (node) => node.localName === 'header',
  section: (node) => node.localName === 'section',
  footer: (node) => node.localName === 'footer',
  '[data-voucher] > *': (node) => Boolean(node.parentNode?.hasAttribute('data-voucher')),
  '[data-voucher] li': (node) => node.localName === 'li' && underAttr(node, 'data-voucher'),
};

/**
 * ورقة بلا جداول: كتلٌ ({ tag, top, height, children }) بأعلاها وارتفاعها بنقاط CSS من أعلى الورقة، وما بلا top بلا مكان (غلاف)، تحت جذرٍ بارتفاع height؛
 * والسند (voucher) بـdata-voucher على الجذر كـVoucherPaper.
 */
function blocksPage({ height, voucher = false, blocks, padBottom = 0 }) {
  const root = new El('article', { kind: 'page', height, padBottom });
  if (voucher) root.setAttribute('data-voucher', '');
  const add = (parent, spec) => {
    const node = parent.appendChild(new El(spec.tag, spec.top === undefined ? {} : { kind: 'block', top: spec.top, height: spec.height }));
    for (const child of spec.children ?? []) add(node, child);
  };
  for (const spec of blocks) add(root, spec);
  return root;
}

/**
 * ورقة سند بعرض 560 (تخطيط 491، سعة الصفحة نحو 715.8) ببنود «وذلك عن» عددها allocations، كـVoucherPaper: الرأس، والجهة، والمبلغ، وكتابته، وسطر
 * «وذلك عن» ببنوده (li بـ40 نقطة)، وطريقة الدفع، والحساب، وسطر «سجّله»، والتواقيع في footer؛ بينها 12 نقطة، وحاشية 28.
 */
function voucherPage(allocations) {
  const blocks = [];
  let at = 28;
  const block = (tag, height, children) => {
    blocks.push({ tag, top: at, height, children });
    at += height + 12;
  };
  block('header', 120);
  block('div', 70);
  block('div', 80);
  block('p', 70);
  const items = Array.from({ length: allocations }, (_, index) => ({ tag: 'li', top: at + 8 + 40 * index, height: 40 }));
  block('div', 16 + 40 * allocations, [{ tag: 'span' }, { tag: 'span', children: [{ tag: 'ul', children: items }] }]);
  block('div', 60);
  block('div', 60);
  block('p', 30);
  block('footer', 100, [{ tag: 'div' }]);
  return blocksPage({ height: at - 12 + 28, voucher: true, blocks });
}

/**
 * صفحة تقرير: جداول بأضيق عرضٍ لكلٍّ منها (min) في إطار بحاشية (pad) أو إطار سطريّ بلا عرض (inline)، وصفوف بـ40 نقطة تحت رأسٍ بـ30، وتذييلٌ آخرها
 * (foot: أعلاه وارتفاعه) إن أُعطي.
 */
function reportPage({ height = 800, tables = [], foot = null } = {}) {
  const root = new El('div', { kind: 'page', height });
  root.setAttribute('data-action', 'report');
  root.setAttribute('class', 'p-4 dark:bg-slate-900');
  let top = 100;
  for (const spec of tables) {
    const rows = spec.rows ?? 0;
    const frame = root.appendChild(new El('div', { kind: 'frame', pad: spec.pad ?? 0, inline: spec.inline ?? false }));
    const table = frame.appendChild(new El('table', { kind: 'table', min: spec.min ?? 100, top, height: 30 + rows * 40 }));
    table.appendChild(new El('thead', { kind: 'thead', top }));
    for (let index = 0; index < rows; index += 1) table.appendChild(new El('tr', { kind: 'row', bottom: top + 30 + (index + 1) * 40 }));
    top += 30 + rows * 40 + 20;
  }
  if (foot) root.appendChild(new El(foot.tag ?? 'footer', { kind: 'foot', top: foot.top, height: foot.height }));
  return root;
}

/**
 * صفحة بجدولٍ «متدفّق» (X1): الجدول في إطار من أعلى 100 بعرض أعمدته (cols) ورأسٍ بـ30 خلاياه مثبَّتة عند التمرير (sticky كرأس الجدول العاديّ)، وفي
 * جسمه صفٌّ لكلّ ارتفاع في heights (rowSpan: خليةٌ في أوّلها تمتدّ صفّين، hidden: رقم صفٍّ لا يُرى)، وأعلى كلّ صفٍّ من الصفوف قبله في جسمه الآن؛
 * والورقة بعد الجدول بـ100.
 */
function flowPage({ heights, hidden = -1, rowSpan = false, cols = [220, 160, 160] }) {
  const tableWidth = cols.reduce((sum, width) => sum + width, 0);
  const shown = heights.reduce((sum, height, index) => sum + (index === hidden ? 0 : height), 0);
  const root = new El('div', { kind: 'page', height: 100 + 30 + shown + 100 });
  const frame = root.appendChild(new El('div', { kind: 'frame' }));
  const table = frame.appendChild(new El('table', { kind: 'ftable', top: 100, width: tableWidth }));
  const head = table.appendChild(new El('thead', { kind: 'thead', top: 100 }));
  const headRow = head.appendChild(new El('tr'));
  for (const width of cols) headRow.appendChild(new El('th', { kind: 'cell', width, sticky: true }));
  const body = table.appendChild(new El('tbody', { kind: 'fbody' }));
  heights.forEach((height, index) => {
    const row = body.appendChild(new El('tr', { kind: 'frow', index, height, hidden: index === hidden }));
    for (const width of cols) row.appendChild(new El('td', { kind: 'cell', width }));
    if (rowSpan && index === 0) row.children[0].rowSpan = 2;
  });
  return root;
}

/** JPEG بمقطع SOF0 وحده بالأبعاد المطلوبة (ما يقرؤه jpegSize ويضعه imagePdf). */
function jpegUrl(width, height) {
  const bytes = [0xff, 0xd8, 0xff, 0xc0, 0x00, 0x11, 0x08, height >> 8, height & 255, width >> 8, width & 255, 0x03, 1, 0x22, 0, 2, 0x11, 1, 3, 0x11, 1, 0xff, 0xd9];
  return `data:image/jpeg;base64,${Buffer.from(bytes).toString('base64')}`;
}

/** حال الجدول المتدفّق في النسخة ساعة رسمها، أو null بلا جدولٍ متدفّق. */
function flowState(node) {
  const table = [...node.walk()].find((one) => one.model.kind === 'ftable');
  if (!table) return null;
  const body = table.tBodies[0];
  const group = table.children.find((one) => one.tagName === 'COLGROUP');
  return {
    rows: body.children.map((row) => (row.model.kind === 'frow' ? `r${row.model.index}` : `s${row.flowHeight}`)),
    sticky: table.tHead.children[0].children.map((cell) => cell.style.position ?? ''),
    fixed: [table.style.tableLayout ?? '', table.style.width ?? '', group ? group.children.map((col) => col.style.width) : null],
  };
}

/** يركّب المستند النموذجيّ وبديل html-to-image، ويعيد ما سُجّل وأداة الإرجاع. */
function installFakes() {
  const saved = { window: globalThis.window, document: globalThis.document, shot: globalThis.__shot };
  const shots = [];
  const html = new El('html');
  const body = html.appendChild(new El('body'));
  globalThis.document = { createElement: (tag) => new El(tag), body, documentElement: html };
  globalThis.window = {
    getComputedStyle: (node) => ({
      paddingLeft: `${node.model?.pad ?? 0}px`,
      paddingRight: `${node.model?.pad ?? 0}px`,
      paddingBottom: `${node.model?.padBottom ?? 0}px`,
      position: node.style?.position || (node.model?.sticky ? 'sticky' : 'static'),
      getPropertyValue: () => '',
    }),
  };
  globalThis.__ticks = 0;
  globalThis.__shot = async (kind, node, options) => {
    shots.push({
      kind,
      options,
      width: node.style.width,
      capture: node.hasAttribute('data-capture'),
      connected: Boolean(node.capture),
      ink: [node.style.getPropertyValue('--ink-muted'), node.style.getPropertyValue('--ink-subtle')],
      dark: (node.getAttribute('class') ?? '').includes('dark:'),
      // المهامّ التي جرت قبل هذا الرسم (عدّادٌ تزيده مهمّةٌ تُجدوَل مع كلّ رسم): رسمان في مهمّة واحدة بلا استجابة للصفحة بينهما.
      tick: globalThis.__ticks,
      // جسم الجدول المتدفّق ساعة الرسم: صفوفه (r رقمه) وصفوف الفراغ (s ارتفاعها)، وموضع خلايا رأسه، وتثبيت أعمدته.
      flow: flowState(node),
    });
    setTimeout(() => {
      globalThis.__ticks += 1;
    }, 0);
    if (kind === 'png') return new Blob([new Uint8Array([0x89, 0x50, 0x4e, 0x47])], { type: 'image/png' });
    return jpegUrl(Math.round(options.width * options.pixelRatio), Math.round((options.height ?? 100) * options.pixelRatio));
  };
  return {
    shots,
    body,
    restore() {
      globalThis.window = saved.window;
      globalThis.document = saved.document;
      globalThis.__shot = saved.shot;
      delete globalThis.__fontsLoaded;
      delete globalThis.__spacerExtra;
    },
  };
}

const pdfText = async (file) => Buffer.from(await file.arrayBuffer()).toString('latin1');
const count = (content) => Number(/\/Count (\d+) >>/u.exec(content)?.[1] ?? 0);
const round2 = (value) => Math.round(value * 100) / 100;

/** K: المفتاح في reportImage.ts. */
async function knobSuite(m, t) {
  const fakes = installFakes();
  try {
    const { shots } = fakes;
    t.ok(m.EXPORT_FONT_SCALE >= 1.12 && m.EXPORT_FONT_SCALE <= 1.15, `K0 التكبير بين 1.12 و1.15 («شوية اكبر»، العقد: 12–15٪): ${m.EXPORT_FONT_SCALE}`);
    t.eq(m.IMAGE_WIDTH, 720, 'K0 عرض التقرير قبل التكبير 720 كما كان');

    // K1 صورة تقرير قصيرة بعرض 720: النسخة تُخطَّط بـ632 وتُرسم بـ632 بالمقياس 3، بلا تصغير ممنوع (PNG)، فاتحةً بالحبر، وتُزال بعدها.
    await m.reportImage(reportPage({ height: 900, tables: [{ min: 300, rows: 5 }] }), 'a.png', 720, { light: true });
    const [one] = shots;
    t.same(
      [shots.length, one?.kind, one?.capture, one?.connected, one?.width, one?.options.width, one?.options.pixelRatio, 'skipAutoScale' in (one?.options ?? {}), one?.ink, one?.dark],
      [1, 'png', true, true, '632px', 632, 3, false, ['var(--ink)', 'var(--ink)'], false],
      'K1 صورة 720: النسخة في المستند تُخطَّط بعرض 632 (720 ÷ 1.14) وتُرسم بعرضها، بالمقياس 3، والخافت والأخفت بلون الحبر، وبلا المتغيّر الداكن',
    );
    t.eq(fakes.body.children.length, 0, 'K1 والنسخة تُزال بعد الرسم');

    // K2 ورقة الفاتورة والسند بعرض 560: 491.
    shots.length = 0;
    await m.reportImage(reportPage({ height: 700 }), 'b.png', 560, { light: true, background: 'rgb(255, 255, 255)' });
    t.same([shots[0]?.width, shots[0]?.options.width, shots[0]?.options.backgroundColor], ['491px', 491, 'rgb(255, 255, 255)'], 'K2 ورقة 560 (الفاتورة والسند): تُخطَّط وتُرسم بـ491');

    // K3 جدولٌ أضيقُ ما يكون أعرض من إطاره: النسخة تزيد بقدر ما يفيض، ولا تتجاوز عرض التصدير، والإطار بحاشيته، والإطار بلا عرض لا يُقاس.
    const widths = [];
    for (const tables of [
      [{ min: 500 }],
      [{ min: 300 }, { min: 602.5 }],
      [{ min: 590, pad: 6 }],
      [{ min: 700 }],
      [{ min: 300, inline: true }],
    ]) {
      shots.length = 0;
      await m.reportImage(reportPage({ height: 600, tables }), 'c.png');
      widths.push([shots[0]?.width, shots[0]?.options.width]);
    }
    t.same(
      widths,
      [
        ['632px', 632],
        ['635px', 635],
        ['634px', 634],
        ['720px', 720],
        ['632px', 632],
      ],
      'K3 جدولٌ يسعه الإطار: 632؛ وأضيقه 602.5 في إطار 600: 635 (يفيض 2.5)؛ وفي إطار بحاشيتين 6: 634؛ و700: عرض التصدير 720 لا أكثر؛ وإطار سطريّ بلا عرض لا يُقاس',
    );

    // K4 المقياس: PNG حتى 3 بنسبة حدّ النقاط (كسريّ)، وPDF صحيحٌ 3 أو 2 أو 1 بلا تصغير html-to-image بعده ما دام داخل الحدّ، وفوقه قطعٌ بالمقياس 1 بلا
    // تصغير (مراجعة المرحلة ٢ X1: كان يُترك تصغيره فنزل المقياس دون 1)، أولاها صفحتان (0 إلى ضعف السعة مقرَّباً إلى أعلى).
    const ratios = [];
    for (const height of [1000, 4000, 8000, 30000]) {
      shots.length = 0;
      await m.reportImage(reportPage({ height }), 'd.png');
      await m.reportPdf(reportPage({ height }), 'd.pdf', 'T');
      const [png, jpg] = shots;
      ratios.push([height, round2(png?.options.pixelRatio ?? 0), jpg?.options.pixelRatio, jpg?.options.skipAutoScale ?? null, jpg?.options.height]);
    }
    const fit = (height) => round2(Math.min(3, Math.sqrt(16_000_000 / (632 * height))));
    const capacity = m.pageCapacity(632);
    t.same(
      ratios,
      [
        [1000, 3, 3, true, 1000],
        [4000, fit(4000), 2, true, 4000],
        [8000, fit(8000), 1, true, 8000],
        [30000, fit(30000), 1, true, Math.ceil(2 * capacity)],
      ],
      'K4 المقياس من ارتفاع النسخة بعد تخطيطها بعرض 632: الصورة 3 أو كسرُ حدّ النقاط (16 مليوناً)، والملفّ 3 أو 2 أو 1 بلا تصغير بعده (skipAutoScale)، وفوق الحدّ قطعٌ بالمقياس 1 بلا تصغير',
    );

    // K5 ملفّ PDF: يُرسم بعرض التخطيط (الصورة بعرض الورقة، والارتفاع بنسبتها)، وتُقسم صفحاته بسعة الورقة بعرض التخطيط.
    shots.length = 0;
    const tall = reportPage({ height: 2000, tables: [{ min: 300, rows: 45 }] });
    const file = await m.reportPdf(tall, 'e.pdf', 'T', 720, { light: true, background: 'rgb(255, 255, 255)' });
    const content = await pdfText(file);
    const breaks = Array.from({ length: 45 }, (_, index) => 100 + 30 + (index + 1) * 40);
    const tables = [{ headTop: 100, headBottom: 130, bottom: 130 + 45 * 40 }];
    const pages = m.paginate(breaks, 2000, m.pageCapacity(632), tables).length;
    const old = m.paginate(breaks, 2000, m.pageCapacity(720), tables).length;
    const drawn = round2((2000 * (595.28 - 2 * 28.35)) / 632);
    t.same(
      [shots[0]?.width, shots[0]?.options.width, shots[0]?.options.height, count(content), content.includes(` 0 0 ${drawn} `), pages !== old],
      ['632px', 632, 2000, pages, true, true],
      `K5 ملفّ PDF من نسخة 632: الصورة بارتفاع ${drawn} نقطة (2000 × 538.58 ÷ 632) والصفحات ${pages} بسعة 632 (لا ${old} بسعة 720)`,
    );

    // K7 التذييل (التواقيع) لا يبقى وحده في آخر صفحة: 19 صفّاً آخرها ينتهي عند 890 والتذييل من 900 إلى 1000، والسعة بعرض 632 نحو 921؛ فالقطع
    // عند 890 يترك التذييل وحده في الثانية، وreportPdf يمرّر التذييل وأعلى آخر صفٍّ (850) فتنتهي الأولى عنده ويصحبه آخر صفّ تحت أسماء الأعمدة.
    const clip = (css) => `${round2((css * (595.28 - 2 * 28.35)) / 632)} re W n`;
    const signed = await pdfText(await m.reportPdf(reportPage({ height: 1010, tables: [{ min: 300, rows: 19 }], foot: { top: 900, height: 100 } }), 'f.pdf', 'T', 720, { light: true }));
    t.same(
      [count(signed), signed.includes(clip(850)), signed.includes(clip(160)), signed.includes(clip(30)), signed.includes(clip(890)), signed.includes(clip(120))],
      [2, true, true, true, false, false],
      'K7 التذييل لا يبقى وحده: الأولى حتى أعلى آخر صفّ (850) والثانية آخر صفٍّ تحت أسماء الأعمدة ثمّ التواقيع (160)، لا الأولى حتى 890 والثانية التواقيع وحدها (120)',
    );
    // وقسمٌ (section) في آخر التقرير ليس تذييلاً: محتوى يقوم وحده في صفحته، فالقطع عند آخر صفٍّ كما كان.
    const section = await pdfText(await m.reportPdf(reportPage({ height: 1010, tables: [{ min: 300, rows: 19 }], foot: { top: 900, height: 100, tag: 'section' } }), 'g.pdf', 'T', 720, { light: true }));
    t.same(
      [count(section), section.includes(clip(890)), section.includes(clip(120)), section.includes(clip(850))],
      [2, true, true, false],
      'K7 وقسمٌ في آخر التقرير (لا footer) لا يُعامَل تذييلاً: الأولى حتى 890 والثانية القسم وحده',
    );

    // K8 تقريرٌ بلا صفوف (التقرير المكتوب، مراجعة المرحلة ٢ F5): رأسٌ وأربعة أقسام آخرها ينتهي عند 898 والتذييل من 910 إلى 1010، والسعة نحو 921؛
    // فالقطع عند 898 يترك التذييل وحده في الثانية (132)، وآخر قسمٍ (من 768) يصحبه: الأولى حتى 756 والثانية القسم والتذييل (274).
    const story = blocksPage({
      height: 1030,
      blocks: [
        { tag: 'header', top: 20, height: 100 },
        { tag: 'section', top: 132, height: 200 },
        { tag: 'section', top: 344, height: 200 },
        { tag: 'section', top: 556, height: 200 },
        { tag: 'section', top: 768, height: 130 },
        { tag: 'footer', top: 910, height: 100 },
      ],
    });
    const written = await pdfText(await m.reportPdf(story, 'h.pdf', 'T', 720, { light: true }));
    t.same(
      [count(written), written.includes(clip(756)), written.includes(clip(274)), written.includes(clip(898)), written.includes(clip(132))],
      [2, true, true, false, false],
      'K8 تقريرٌ بأقسام بلا صفوف: التذييل يصحبه آخر قسم (الأولى حتى 756 والثانية 274)، لا الأولى حتى 898 والثانية التذييل وحده (132)',
    );

    // K9 السند بعرض 560 (مراجعة المرحلة ٢ F3): حدّه بعد كلّ سطر فيه وكلّ بند، والتواقيع (footer) يصحبها سطر «سجّله». ببندين يبلغ 838 والسعة نحو 715.8:
    // الأولى حتى أسفل الحساب (656) والثانية «سجّله» والتواقيع (182)، لا الأولى الرأس وحده (148) ولا الثانية التواقيع وحدها (140 بعد «سجّله» عند 698).
    const clip491 = (css) => `${round2((css * (595.28 - 2 * 28.35)) / 491)} re W n`;
    const two = await pdfText(await m.reportPdf(voucherPage(2), 'v2.pdf', 'T', 560, { light: true, background: 'rgb(255, 255, 255)' }));
    t.same(
      [count(two), two.includes(clip491(656)), two.includes(clip491(182)), two.includes(clip491(148)), two.includes(clip491(698)), two.includes(clip491(140))],
      [2, true, true, false, false, false],
      'K9 سندٌ ببندين: الأولى حتى أسفل الحساب (656) والثانية «سجّله» والتواقيع (182)؛ لا رأس وحده ولا تواقيع وحدها',
    );
    // وبعشرين بنداً («وذلك عن» أطول من صفحة): القطع بين بندين (704 أسفل السابع)، ثمّ حتى أسفل الحساب (1376)، ثمّ «سجّله» والتواقيع؛ لا قطع عند سعة
    // الصفحة داخل بند (715.8) ولا رأس وحده.
    const twenty = await pdfText(await m.reportPdf(voucherPage(20), 'v20.pdf', 'T', 560, { light: true, background: 'rgb(255, 255, 255)' }));
    t.same(
      [count(twenty), twenty.includes(clip491(704)), twenty.includes(clip491(1376 - 704)), twenty.includes(clip491(1558 - 1376)), twenty.includes(clip491(148))],
      [3, true, true, true, false],
      'K9 سندٌ بعشرين بنداً: الصفحات 704 (بين بندين) ثمّ 672 ثمّ «سجّله» والتواقيع 182، لا قطعٌ داخل بند ولا رأس وحده',
    );
    // وحاشية النسخة السفلى (28) بلا حبر: آخره عند 700 في سعة 715.8 والنسخة 728، فصفحةٌ واحدة لا ثانيةٌ بالحاشية وحدها (سندٌ بثمانية بنود في Chromium).
    const padded = blocksPage({
      height: 728,
      padBottom: 28,
      voucher: true,
      blocks: [
        { tag: 'header', top: 28, height: 120 },
        { tag: 'p', top: 160, height: 440 },
        { tag: 'footer', top: 612, height: 88 },
      ],
    });
    const short = await pdfText(await m.reportPdf(padded, 'v8.pdf', 'T', 560, { light: true, background: 'rgb(255, 255, 255)' }));
    t.same([count(short), short.includes(clip491(700)), short.includes(clip491(28))], [1, false, false], 'K9 حاشية السند السفلى لا تفتح صفحة: صفحةٌ واحدة، لا [0–700] ثمّ الحاشية وحدها (28)');

    await longSuite(m, t, fakes);
  } finally {
    fakes.restore();
  }
}

/**
 * X1 (مراجعة المرحلة ٢): الملفّ الطويل. صفوف الجدول المتدفّق ونهاياتها كما يقيسها reportPdf (أعلى الجسم 130)، وحدود قطع الصفحات كما يُنتظر منها:
 * الصفحات المتتالية ما دامت القطعة لا تزيد على صفحتين سعةً، بحدودٍ صحيحة (أسفل الأعلى وأعلى الأسفل).
 */
function expectedPieces(pages, capacity) {
  const ranges = [];
  for (const page of pages) {
    const last = ranges.at(-1);
    if (last && page.to - last[0] <= 2 * capacity + 0.5) last[1] = page.to;
    else ranges.push([page.from, page.to]);
  }
  return ranges.map(([from, to]) => [Math.floor(from), Math.ceil(to)]);
}

/** صفوف الجسم في قطعة [from، to] كما تُرسم: ما فوقها كلّه صفّ فراغٍ بارتفاعه، ثمّ صفوفها (والمخفيّ بينها)، ثمّ صفّ فراغٍ بلا ارتفاع إن بقي تحتها صفّ. */
function expectedRows(boxes, from, to) {
  const above = boxes.map((box, index) => (box && box[1] <= from + 0.5 ? index : -1)).filter((index) => index >= 0);
  const first = above.length ? above.at(-1) + 1 : 0;
  const below = boxes.findIndex((box, index) => index >= first && box && box[0] >= to - 0.5);
  const end = below < 0 ? boxes.length : below;
  const kept = Array.from({ length: end - first }, (_, offset) => `r${first + offset}`);
  return [...(first > 0 ? [`s${boxes[above.at(-1)][1] - boxes[above[0]][0]}`] : []), ...kept, ...(end < boxes.length ? ['s0'] : [])];
}

/** K10–K16: الملفّ الطويل قطعاً، ورفض ما فوق الحدّ، وانتظار الخطوط. */
async function longSuite(m, t, fakes) {
  const { shots } = fakes;
  const capacity = m.pageCapacity(632);

  // K10 الخطوط تُنتظر قبل القياس: document.fonts.ready (في Chromium يُتمّ التخطيط فيطلب خطوط النسخة) يُحمّلها في مهمّةٍ تالية فتطول الورقة 60 نقطة؛
  // والملفّ يُقاس بعدها (1,060) لا قبلها (1,000).
  {
    shots.length = 0;
    globalThis.__fontsLoaded = false;
    globalThis.document.fonts = {
      get ready() {
        const pending = fakes.body.children.length > 0 && !globalThis.__fontsLoaded;
        return pending
          ? new Promise((resolve) => {
              setTimeout(() => {
                globalThis.__fontsLoaded = true;
                resolve();
              }, 0);
            })
          : Promise.resolve();
      },
    };
    const page = reportPage({ height: 1000 });
    page.model.fontGrow = 60;
    const text = await pdfText(await m.reportPdf(page, 'k10.pdf', 'T'));
    t.same([shots[0]?.options.height, count(text)], [1060, 2], 'K10 الملفّ يُقاس بعد تحميل خطوط النسخة: الارتفاع 1,060 (لا 1,000 بالخطّ البديل) وصفحتان');
    delete globalThis.document.fonts;
    globalThis.__fontsLoaded = false;
  }

  // K11 جدولٌ بتسعمئة صفّ (40 نقطة، وكلّ سابعٍ 64، والصفّ 450 مخفيّ) أطول من حدّ نقاط اللوحة: قطعٌ بحدود الصفحات بالمقياس 1 بلا تصغير، كلّ قطعة
  // مزاحة إلى أعلاها وبارتفاعها، وفي جسم الجدول ساعة رسمها صفوفها وحدها: ما فوقها صفّ فراغٍ بارتفاعه وما تحتها صفّ فراغٍ بلا ارتفاع؛ والأعمدة مثبَّتة
  // بعروضها، والرأس غير مثبَّتٍ عند التمرير؛ وبين كلّ قطعتين مهمّة؛ والملفّ صفحاته كلّها وصورةٌ لكلّ قطعة.
  const heights = Array.from({ length: 900 }, (_, index) => (index % 7 === 3 ? 64 : 40));
  const boxesOf = (hidden) => {
    let at = 130;
    return heights.map((height, index) => {
      if (index === hidden) return null;
      const box = [at, at + height];
      at += height;
      return box;
    });
  };
  {
    shots.length = 0;
    const page = flowPage({ heights, hidden: 450 });
    const total = page.model.height;
    const boxes = boxesOf(450);
    const bottom = boxes.filter(Boolean).at(-1)[1];
    const pages = m.paginate(
      boxes.filter(Boolean).map((box) => box[1]),
      total,
      capacity,
      [{ headTop: 100, headBottom: 130, bottom }],
      null,
      total,
    );
    const pieces = expectedPieces(pages, capacity);
    let text = '';
    let failure = null;
    try {
      text = await pdfText(await m.reportPdf(page, 'k11.pdf', 'T'));
    } catch (error) {
      failure = error.message;
    }
    t.eq(failure, null, 'K11 الملفّ يُصنع (لا صفّ تحرّك عن قياسه في قطعة)');
    t.ok(Math.sqrt(16_000_000 / (632 * total)) < 1 && pages.length > 40 && pieces.length > 20, `K11 العيّنة فوق حدّ النقاط: ${total} نقطة، ${pages.length} صفحة، ${pieces.length} قطعة`);
    t.same(
      shots.map((shot) => [shot.kind, shot.options.pixelRatio, shot.options.skipAutoScale, shot.options.width, shot.options.height, shot.options.style?.marginTop, shot.options.style?.height]),
      pieces.map(([from, to]) => ['jpeg', 1, true, 632, to - from, `${-from}px`, 'auto']),
      'K11 قطعةٌ لكلّ صفحتين بالمقياس 1 بلا تصغير (skipAutoScale)، بعرض 632، مزاحةً إلى أعلاها (margin-top سالب) بارتفاعها',
    );
    t.same(
      shots.map((shot) => shot.flow?.rows.join(' ')),
      pieces.map(([from, to]) => expectedRows(boxes, from, to).join(' ')),
      'K11 جسم الجدول ساعة رسم كلّ قطعة: صفّ فراغٍ بارتفاع ما فوقها، ثمّ صفوفها (والمخفيّ بينها)، ثمّ صفّ فراغٍ بلا ارتفاع إن بقي تحتها صفّ (فآخر صفوفها ليس الأخير بلا خطّه)',
    );
    t.same(
      [...new Set(shots.map((shot) => JSON.stringify([shot.flow?.sticky, shot.flow?.fixed])))],
      [JSON.stringify([['static', 'static', 'static'], ['fixed', '540px', ['220px', '160px', '160px']]])],
      'K11 في كلّ قطعة: الرأس غير مثبَّت عند التمرير (كان يثبت فوق صفوف القطعة المزاحة)، والأعمدة مثبَّتة بعروضها المقيسة (colgroup وتخطيطٌ ثابت بعرض الجدول)',
    );
    t.ok(
      shots.every((shot, index) => index === 0 || shot.tick > shots[index - 1].tick),
      'K11 بين كلّ قطعتين تجري مهمّةٌ أخرى: الصفحة تستجيب أثناء ملفٍّ طويل (كان رسماً واحداً علّقها حتى 50 ثانية)',
    );
    t.same(
      [count(text), (text.match(/\/Subtype \/Image/gu) ?? []).length, text.includes('/Im0 Do'), text.includes(`/Im${pieces.length - 1} Do`), fakes.body.children.length],
      [pages.length, pieces.length, true, true, 0],
      'K11 الملفّ بصفحاته كلّها وصورةٌ لكلّ قطعة تقصّ منها صفحاتها، والنسخة تُزال بعده',
    );
  }

  // K12 حدّ الصفحات: ورقةٌ تُقسم 100 صفحة تُرسم قطعاً (50 بلا تصغير)؛ و101 صفحة تُرفض (PDF_TOO_LONG) قبل أيّ رسم والنسخة تُزال.
  {
    shots.length = 0;
    const hundred = await pdfText(await m.reportPdf(reportPage({ height: Math.floor(100 * capacity) - 10 }), 'k12.pdf', 'T'));
    const drawn = [count(hundred), shots.length, shots.every((shot) => shot.options.pixelRatio === 1 && shot.options.skipAutoScale === true)];
    shots.length = 0;
    let refused = null;
    try {
      await m.reportPdf(reportPage({ height: Math.ceil(100 * capacity) + 10 }), 'k12b.pdf', 'T');
    } catch (error) {
      refused = error.message;
    }
    t.same(
      [m.PDF_MAX_PAGES, drawn, refused, m.PDF_TOO_LONG, shots.length, fakes.body.children.length],
      [100, [100, 50, true], 'report_pdf_long', 'report_pdf_long', 0, 0],
      'K12 مئة صفحة تُرسم خمسين قطعة، وما فوقها يُرفض بـreport_pdf_long قبل أيّ رسم (run.ts يقول «صدِّره بإكسل»)، والنسخة تُزال',
    );
  }

  // K13 صفّ فراغٍ لا يأخذ ارتفاعه المكتوب (قاعدةٌ تغلبه فتزيده نقطتين): صفوف القطعة تحرّكت عن قياسها فيُرفض الملفّ، لا صورةٌ منزاحة صامتة.
  {
    shots.length = 0;
    globalThis.__spacerExtra = 2;
    let refused = null;
    try {
      await m.reportPdf(flowPage({ heights }), 'k13.pdf', 'T');
    } catch (error) {
      refused = error.message;
    }
    globalThis.__spacerExtra = 0;
    t.same([refused, shots.length, fakes.body.children.length], ['report_pdf_piece', 1, 0], 'K13 صفوف القطعة الثانية منزاحة نقطتين: يُرفض الملفّ (report_pdf_piece) بعد القطعة الأولى، والنسخة تُزال');
  }

  // K14 جدولٌ في جسمه خليةٌ تمتدّ صفّين: لا يُثبَّت ولا تُرفع صفوفه (رفع صفٍّ يقطعها)، فيُرسم كلّه في كلّ قطعة.
  {
    shots.length = 0;
    await m.reportPdf(flowPage({ heights: heights.slice(0, 700), rowSpan: true }), 'k14.pdf', 'T');
    const all = heights.slice(0, 700).map((_, index) => `r${index}`).join(' ');
    t.same(
      [shots.length > 10, [...new Set(shots.map((shot) => shot.flow?.rows.join(' ')))], [...new Set(shots.map((shot) => JSON.stringify(shot.flow?.fixed)))]],
      [true, [all], [JSON.stringify(['', '', null])]],
      'K14 جدولٌ بخليةٍ تمتدّ صفّين: صفوفه كلّها في كلّ قطعة وأعمدته بلا تثبيت',
    );
  }

  // K15 حدود القطع: صفحتان لكلّ قطعة ما لم تزد على ضعف السعة، والحدود صحيحة (أسفل الأعلى وأعلى الأسفل)، وصفّ أسماء أعمدةٍ مكرَّر تقطعه حدود قطعتين
  // قطعةٌ وحده.
  const page = (from, to, head = null) => ({ from, to, head });
  t.same(
    [
      m.pieceRanges([page(0, 900.4), page(900.4, 1800.7), page(1800.7, 2700.2), page(2700.2, 3000)], 921),
      m.pieceRanges([page(0, 500), page(500, 1400), page(1400, 1900)], 1000),
      m.pieceRanges([page(0, 1000), page(1000, 2000), page(2000, 2001)], 1000),
      m.pieceRanges([page(0, 921), page(921, 1842), page(1842, 2763, [1830, 1860])], 921),
    ],
    [
      [
        [0, 1801],
        [1800, 3000],
      ],
      [[0, 1900]],
      [
        [0, 2000],
        [2000, 2001],
      ],
      [
        [0, 1842],
        [1842, 2763],
        [1830, 1860],
      ],
    ],
    'K15 pieceRanges: الصفحات المتتالية في قطعةٍ لا تزيد على ضعف السعة (وثلاث صفحات قصيرة في قطعة)، بحدودٍ صحيحة تحوي شرائحها، وصفّ أسماءٍ تقطعه حدود قطعتين قطعةٌ وحده',
  );

  // K16 الصفوف المُبقاة في قطعة: الظاهر فوقها أسفله لا يتجاوز أعلاها (نصف نقطة سماح)، وتحتها أعلاه من أسفلها، والمخفيّ يتبع جيرانه.
  const rows = [[100, 140], [140, 180], null, [180, 220], [220, 260], [260, 300]];
  t.same(
    [m.keptRows(rows, 180, 260), m.keptRows(rows, 179, 261), m.keptRows(rows, 0, 1000), m.keptRows(rows, 140.4, 219.6), m.keptRows([], 0, 10)],
    [
      { first: 2, end: 5, above: 80 },
      { first: 1, end: 6, above: 40 },
      { first: 0, end: 6, above: 0 },
      { first: 1, end: 4, above: 40 },
      { first: 0, end: 0, above: 0 },
    ],
    'K16 keptRows: ما فوق القطعة وما تحتها بحدودها (ونصف نقطة سماح)، والمخفيّ بينها يُبقى، وارتفاع ما فوقها من أعلى أوّله إلى أسفل آخره',
  );
}

// ─── الطباعة والمداخل وما يُبقي كلّ ورقة في صفحتها ─────────────────────────────────────────────────────────────────────────
function walk(dir) {
  return readdirSync(path.join(ROOT, dir)).flatMap((name) => {
    const rel = `${dir}/${name}`;
    return statSync(path.join(ROOT, rel)).isDirectory() ? walk(rel) : [rel];
  });
}

const PRINT_BLOCK =
  /@media print\s*\{\s*main\s*\{\s*zoom:\s*([\d.]+);\s*padding:\s*0 !important;\s*\}\s*:root\s*\{\s*--ink-muted:\s*var\(--ink\);\s*--ink-subtle:\s*var\(--ink\);\s*\}/u;
/** الجدولان اللذان لا يسعهما عرض ورقتهما مكبَّرين (مراجعة المرحلة ٢ F2) في كتلة الطباعة نفسها: بلا تكبير (zoom عكسه). */
const UNZOOM = /\[data-action='ticket-paper'\] table,\s*\[data-action='rep-weeks'\] table\s*\{\s*zoom:\s*([\d.]+);\s*\}/u;

/**
 * مواضع قواعد صورةٍ في ملفّ tsx على كلّ نسخة ([data-capture] بلا :where([data-action="…"]) بعده) في سطرٍ ليس تعليقاً: «ملفّ:سطر» لكلّ موضع. ورقة «PDF»
 * لجدولٍ في أيّ صفحة (export/run.ts) نسخةٌ بـdata-capture أيضاً، فقاعدة صفحةٍ على كلّ نسخة تصيبها (مراجعة المرحلة ٢ F4).
 */
function unscopedCapture(rel, text) {
  return text.split('\n').flatMap((line, index) =>
    /^\s*(\/\/|\*|\/\*)/u.test(line) ? [] : [...line.matchAll(/\[data-capture\](?!:where\(\[data-action=")/gu)].map(() => `${rel}:${index + 1}`),
  );
}

/** نصوص الطباعة كما هي في المصدر (والطفرات تبدّل فيها). */
function printSources() {
  const files = walk('src').filter((rel) => /\.(css|ts|tsx)$/u.test(rel));
  return {
    index: read('src/index.css'),
    main: read('src/main.tsx'),
    app: read('src/App.tsx'),
    shell: read('src/components/shell/Shell.tsx'),
    papersCss: read('src/pages/accounts/papers.css'),
    papersTsx: read('src/pages/accounts/papers.tsx'),
    docCss: read('src/pages/sales/doc.css'),
    saleParts: read('src/pages/sales/saleParts.tsx'),
    calendar: read('src/pages/halls/CalendarPage.tsx'),
    ticket: read('src/pages/halls/TicketPage.tsx'),
    official: read('src/components/ui/official.css'),
    officialParts: read('src/components/ui/officialParts.tsx'),
    datatableCss: read('src/components/ui/datatable.css'),
    datatable: read('src/components/ui/DataTable.tsx'),
    daily: read('src/pages/halls/DailyPage.tsx'),
    report: read('src/pages/halls/ReportPage.tsx'),
    month: read('src/pages/halls/MonthReportPage.tsx'),
    dayBalance: read('src/pages/inventory/DayBalanceView.tsx'),
    story: read('src/pages/reports/story/StoryPage.tsx'),
    accountsPrint: read('src/pages/accounts/print.css'),
    cashStatement: read('src/pages/accounts/CashStatementPage.tsx'),
    cycle: read('src/pages/halls/CycleReportPage.tsx'),
    captureAll: files.filter((rel) => rel.endsWith('.tsx')).flatMap((rel) => unscopedCapture(rel, read(rel))),
    zooms: files.filter((rel) => rel !== 'src/index.css' && /\bzoom\s*:/u.test(read(rel))),
    imports: files.filter((rel) => /from 'html-to-image'/u.test(read(rel))),
    printers: files.filter((rel) => /\.print\(\)/u.test(read(rel))),
  };
}

/** نصّ css بلا تعليقات مقسوماً: ما داخل كتل @media print (بموازنة الأقواس) وما خارجها. */
function splitPrint(css) {
  const bare = css.replace(/\/\*[\s\S]*?\*\//gu, '');
  const inside = [];
  let outside = '';
  let at = 0;
  for (;;) {
    const start = bare.indexOf('@media print', at);
    if (start < 0) {
      outside += bare.slice(at);
      break;
    }
    outside += bare.slice(at, start);
    const open = bare.indexOf('{', start);
    let depth = 0;
    let index = open;
    for (; index < bare.length; index += 1) {
      if (bare[index] === '{') depth += 1;
      else if (bare[index] === '}') {
        depth -= 1;
        if (depth === 0) break;
      }
    }
    inside.push(bare.slice(open + 1, index));
    at = index + 1;
  }
  return { inside: inside.join('\n'), outside };
}

/** أجسام القواعد بمحدِّدها بالضبط (لا ذيلاً لمحدِّد أطول) داخل كتل @media print في css (print) أو خارجها، معاً كما تتراكب؛ وبلا قاعدة null. */
function ruleBody(css, selector, { print = false } = {}) {
  const { inside, outside } = splitPrint(css);
  const escaped = selector.replace(/[.*+?^${}()|[\]\\]/gu, (ch) => `\\${ch}`);
  const bodies = [...(print ? inside : outside).matchAll(new RegExp(`(?:^|[}\\s])${escaped}\\s*\\{([^}]*)\\}`, 'gu'))].map((match) => match[1]);
  return bodies.length ? bodies.join('\n') : null;
}

/** ثابت الأنماط name (مصفوفة نصوص تُضمّ) كما في المصدر source، بلا أسطر التعليق؛ وبلاه نصٌّ فارغ. */
function styleConst(source, name) {
  const at = source.indexOf(`const ${name} = [`);
  const end = at < 0 ? -1 : source.indexOf("].join(' ');", at);
  return end < 0 ? '' : source.slice(at, end).replace(/^\s*\/\/.*$/gmu, '');
}

/** P وE وL. */
function printSuite(src, m, t) {
  const block = PRINT_BLOCK.exec(src.index);
  t.ok(block, 'P1 index.css: @media print { main { zoom؛ padding: 0 !important } :root { الخافت والأخفت بلون الحبر } }');
  t.eq(Number(block?.[1]), m.EXPORT_FONT_SCALE, 'P1 تكبير الطباعة = تكبير الصور وملفّات PDF (EXPORT_FONT_SCALE)');
  t.ok(/^import '\.\/index\.css';$/mu.test(src.main), 'P2 index.css في CSS الإقلاع (main.tsx): كلّ صفحة تطبع به');
  t.same(src.zooms, [], 'P3 لا zoom غيره في المصدر (لا يتضاعف التكبير في صفحة)');
  const unzoom = UNZOOM.exec(splitPrint(src.index).inside);
  t.ok(
    Boolean(unzoom) && Math.abs(Number(unzoom?.[1]) * m.EXPORT_FONT_SCALE - 1) < 0.001,
    `P4 جدول تذكرة الوزن (A5) وجدول أسابيع تقرير الدورة يُطبعان بلا تكبير: zoom عكس ${m.EXPORT_FONT_SCALE} (مكبَّرين قُصّ «2.250» إلى «.250» وضاع «معامل التحويل»)`,
  );
  t.ok(/<main\b[^>]*>[\s\S]*?\{children\}[\s\S]*?<\/main>/u.test(src.shell) && /<Shell>[\s\S]*<\/Shell>/u.test(src.app), 'E1 كلّ صفحة داخل main القشرة (App ثمّ Shell)، فالتكبير على كلّ ما يُطبع');
  t.same(src.imports, ['src/pages/halls/reportImage.ts'], 'E2 html-to-image لا يُستورد إلّا في reportImage.ts: كلّ صورة وملفّ PDF يمرّ بالمفتاح');
  t.ok(
    src.printers.length >= 9 && src.printers.every((rel) => /^src\/(pages|components\/ui)\//u.test(rel) && !/\/(auth|welcome)\//u.test(rel)),
    `E3 كلّ من يطبع صفحةٌ أو جزءٌ منها في القشرة، لا صفحات الدخول (${src.printers.join('، ')})`,
  );

  const sign = ruleBody(src.papersCss, "[data-capture][data-voucher] [data-action='signatures']");
  const signItem = ruleBody(src.papersCss, '[data-capture][data-voucher] .paper-sign');
  const signPrint = ruleBody(src.papersCss, "[data-voucher] [data-action='signatures']", { print: true });
  const signItemPrint = ruleBody(src.papersCss, '[data-voucher] .paper-sign', { print: true });
  t.ok(
    [sign, signPrint].every((rule) => /flex-wrap: nowrap;/u.test(rule ?? '')) && [signItem, signItemPrint].every((rule) => /flex: 1 1 0;[\s\S]*min-width: 0;/u.test(rule ?? '')),
    'L1 تواقيع السند الثلاثة في سطر واحد في الصورة والطباعة (بلاه صار ملفّ PDF صفحتين والطباعة A5 صفحتين)',
  );
  t.ok(/'\[data-action="cal-day"\] \{ min-height: 13mm !important;/u.test(src.calendar), 'L2 مربّع التقويم 13 مم (17 مم بالتكبير طال شهرٌ بستّة أسابيع عن صفحته)');
  t.ok(
    /'\[data-action="sale-paper"\] \{ box-shadow: none; border: 0; max-width: none; padding: 0; gap: 0\.5rem; \}'/u.test(src.saleParts) &&
      /'\[data-action="sale-paper"\] \.inv-line \{ padding-block: 0\.25rem; \}'/u.test(src.saleParts) &&
      /'\[data-action="sale-paper"\] \.inv-sign \{ padding-top: 1\.5rem; \}'/u.test(src.saleParts),
    'L3 ورقة الفاتورة في الطباعة بلا حاشية وبفراغات أضيق (بلاها خرجت التواقيع إلى صفحة A5 ثانية)',
  );
  const slot = ruleBody(src.docCss, '.sale-paper-slot', { print: true });
  t.ok(/--ink-muted: var\(--ink\);/u.test(slot ?? '') && /--ink-subtle: var\(--ink\);/u.test(slot ?? ''), 'L4 ورقة الفاتورة المطبوعة بلا نصّ أفتح من الحبر (حاويتها تعيد رموز السمة الفاتحة)');
  t.ok(/\.sale-ui \[class~='print:hidden'\] \{\s*display: none !important;/u.test(src.docCss), 'L5 ما عليه print:hidden في صفحات المبيعات لا يُطبع (طُبعت بطاقات الشاشة قبل الورقة)');
  t.ok(/@bottom-center \{ content: \$\{numbers\}; direction: rtl; font-size: 10\.25pt; color: #0f1e35; \}/u.test(src.papersTsx), 'L6 ترقيم صفحات الكشف خارج main: 9pt × 1.14 مكتوباً وبلون الحبر');
  const notePrint = ruleBody(src.official, '.ofc-grid .text-xs', { print: true });
  const noteCapture = ruleBody(src.official, '[data-capture] .ofc-grid .text-xs');
  t.ok([notePrint, noteCapture].every((rule) => /text-wrap: balance;/u.test(rule ?? '')), 'L7 الكلمة الصغيرة تحت رقم الخلية تلتفّ متوازنة في الطباعة والصورة («الجولات 0 من 1» لا «1» وحده)');
  const valueCapture = ruleBody(src.papersCss, '[data-capture][data-voucher] [data-voucher-value]');
  const valuePrint = ruleBody(src.papersCss, '[data-voucher] [data-voucher-value]', { print: true });
  t.ok([valueCapture, valuePrint].every((rule) => /text-wrap: balance;/u.test(rule ?? '')), 'L8 قيمة سطر السند تلتفّ متوازنة في الصورة والطباعة (مبلغ «وذلك عن» لا يبقى وحده في سطر)');
  t.ok(
    /'\[data-action="ticket-paper"\] th, \[data-action="ticket-paper"\] td \{ white-space: normal; \}'/u.test(src.ticket),
    'L9 أسماء أعمدة التذكرة وأسماء قاعاتها تلتفّ في الطباعة (اسم قاعة طويل دفع «معدّل الطير» خارج ورقة A5، مراجعة المرحلة ٢ F2)',
  );
  // F1: إطار الجدول العاديّ (max-h-[70dvh] overflow-auto وجدوله ابنه) لا يحدّ ارتفاعاً ولا يُمرِّر في الطباعة، أيّاً كان غلافه.
  const frame = ruleBody(src.datatableCss, '.overflow-auto:has(> table)', { print: true });
  t.ok(
    /max-height: none;/u.test(frame ?? '') &&
      /overflow: visible;/u.test(frame ?? '') &&
      /<div ref=\{frame\} className="max-h-\[70dvh\] overflow-auto [^"]*">\s*\{table\}\s*<\/div>/u.test(src.datatable),
    'L10 إطار الجدول العاديّ بلا حدّ ارتفاع ولا تمرير في الطباعة (غلاف شريط التصدير أبطل إعادة الصفحة فطُبع تقرير دورة بـ18 يوماً من 45، مراجعة المرحلة ٢ F1)',
  );
  // F4: قواعد صورة الصفحة (reportImage على جذرها pageRef) على نسخة ذلك الجذر وحده: ورقة «PDF» لجدولٍ في الصفحة (export/run.ts) نسخةٌ بـdata-capture
  // أيضاً، فقاعدةٌ على كلّ [data-capture] صغّرت خطّها إلى 11–12 بحاشية 16.
  const scoped = [
    [src.daily, 'PAGE_STYLE', 'daily-page', 11],
    [src.report, 'PRINT_STYLE', 'batch-report', 12],
    [src.month, 'PRINT_STYLE', 'month-report', 12],
  ].map(([source, name, root, font]) => {
    const style = styleConst(source, name);
    const prefix = `[data-capture]:where([data-action="${root}"])`;
    const all = style.split('[data-capture]').length - 1;
    return (
      all > 0 &&
      style.split(prefix).length - 1 === all &&
      style.includes(`'${prefix} table { font-size: ${font}px; }'`) &&
      new RegExp(`<div ref=\\{pageRef\\} [^>]*data-action="${root}">`, 'u').test(source)
    );
  });
  t.same(
    scoped,
    [true, true, true],
    'L11 قواعد صورة التقرير اليوميّ وتقرير الوجبة وتقرير الشهر على نسخة جذر الصفحة وحده: ملفّ «PDF» لجدولٍ فيها بخطّ التصدير لا بخطّ الصورة (مراجعة المرحلة ٢ F4)',
  );
  // وكذلك الرصيد اليوميّ وورقة الفاتورة والتقرير المكتوب (بقايا مراجعة المرحلة ٢ بعد الدمج): القواعد على العنصر الذي تصوّره الصفحة نفسه (جذرها أو
  // ورقتها)، ولا قاعدة صورةٍ في أيّ صفحة على كلّ نسخة (L14)، فجدولٌ قابل للتصدير يُضاف إليها غداً يخرج ملفّه بخطّ التصدير.
  const rooted = [
    [src.dayBalance, 'PRINT_STYLE', 'day-view', /<section ref=\{rootRef\} [^>]*data-action="day-view">/u],
    [src.saleParts, 'PAPER_STYLE', 'sale-paper', /<article ref=\{paperRef\} [^>]*data-action="sale-paper">/u],
    [src.story, 'PAGE_STYLE', 'story-page', /<div ref=\{pageRef\} [^>]*data-action="story-page">/u],
  ].map(([source, name, root, tag]) => {
    const style = styleConst(source, name);
    const prefix = `[data-capture]:where([data-action="${root}"])`;
    const all = style.split('[data-capture]').length - 1;
    return all > 0 && style.split(prefix).length - 1 === all && tag.test(source);
  });
  t.same(
    rooted,
    [true, true, true],
    'L13 قواعد صورة الرصيد اليوميّ وورقة الفاتورة والتقرير المكتوب على العنصر الذي تصوّره كلّ صفحة وحده: ملفّ «PDF» لجدولٍ في الصفحة بخطّ التصدير لا بخطّ صورتها (مراجعة المرحلة ٢ F4)',
  );
  t.same(src.captureAll, [], 'L14 لا قاعدة صورةٍ في أيّ صفحة على كلّ نسخة: [data-capture] في ملفّات tsx متبوعٌ دائماً بـ:where([data-action=…]) جذرها');
  const printed = ruleBody(src.official, ".ofc-foot-line > [data-action='report-printed']");
  t.ok(
    /white-space: nowrap;/u.test(printed ?? '') && /<div className="ofc-foot-line">(?:(?!<\/div>)[\s\S])*<p data-action="report-printed">/u.test(src.officialParts),
    'L12 «طُبع في 08/12/2026 الساعة 09:00» في تذييل التقرير سطرٌ واحد (في الصورة وملفّ PDF التفّ الوقت وحده إلى سطرٍ ثانٍ، مراجعة المرحلة ٢ F6)',
  );
  // فحص Chromium الحقيقيّ بعد مراجعات المرحلة ٢ (طباعة A4 كنافذة الطباعة، وكلمات الورق مقارنةً بـmain): جدول الصندوق بالخطّ الأكبر أعرض من ورقته.
  const accountsInside = splitPrint(src.accountsPrint).inside;
  const cellPad = ruleBody(src.accountsPrint, '[data-print-area] td', { print: true });
  const wrapMin = ruleBody(src.accountsPrint, '[data-print-area] td.min-w-48', { print: true });
  const padAt = accountsInside.indexOf('[data-print-area] td');
  t.ok(
    /padding-left: 8px;[\s\S]*padding-right: 8px;/u.test(cellPad ?? '') &&
      /min-width: 8rem;/u.test(wrapMin ?? '') &&
      padAt >= 0 &&
      accountsInside.indexOf('[data-paper] td') > padAt &&
      src.datatable.includes("'min-w-48 text-start'"),
    'L15 جدول الصندوق (كشفه ويوميّته) يسع ورقة A4 بالخطّ الأكبر: حشوة الخلية 8px والعمود الملتفّ أدناه 8rem في منطقة الطباعة، والورقة بحشوتها بعدها (عمود الرصيد خرج من الورق)',
  );
  t.ok(
    /<div className="flex flex-col gap-4" data-print-area>\s*<style>\{A4_PORTRAIT\}<\/style>/u.test(src.cashStatement) &&
      /import \{[^}]*\bA4_PORTRAIT\b[^}]*\} from '\.\/money\/shared';/u.test(src.cashStatement),
    'L16 كشف الصندوق يعلن ورقته A4 طوليّة بحاشية 12 مم كأخواته (بلا @page طُبع بحاشية المتصفّح)',
  );
  t.ok(
    styleConst(src.cycle, 'PRINT_STYLE').includes(`'[data-action="cycle-report"] section > p { break-after: avoid; }'`) &&
      /<section className="flex flex-col gap-2" data-action=\{action\}>\s*<h2 [^>]*>\{title\}<\/h2>\s*\{note\}/u.test(src.cycle),
    'L17 ملاحظة القسم في تقرير الدورة تبقى مع جدولها في صفحة واحدة (بالخطّ الأكبر بقي عنوان «الأسابيع» وملاحظته وحدهما آخر الصفحة)',
  );
}

/** طفرات reportImage.ts: نصٌّ يوجد فيه مرّة واحدة بالضبط. */
const IMAGE_MUTANTS = [
  { id: 'K-scale', from: 'export const EXPORT_FONT_SCALE = 1.14;', to: 'export const EXPORT_FONT_SCALE = 1;', why: 'لا تكبير' },
  { id: 'K-narrow', from: 'const layout = Math.round(width / EXPORT_FONT_SCALE);', to: 'const layout = width;', why: 'النسخة بعرض التصدير' },
  { id: 'K-png-width', from: 'toBlob(copy, captureOptions(layout, ratio, options))', to: 'toBlob(copy, captureOptions(width, ratio, options))', why: 'الصورة تُرسم بعرض التصدير' },
  { id: 'K-pdf-width', from: '...captureOptions(layout, ratio, {', to: '...captureOptions(width, ratio, {', why: 'صورة الملفّ بعرض التصدير' },
  { id: 'K-pdf-css', from: '{ cssWidth: layout, cssHeight: height,', to: '{ cssWidth: width, cssHeight: height,', why: 'الملفّ يُرسم بعرض التصدير' },
  { id: 'K-pdf-capacity', from: 'pageCapacity(layout, landscape)', to: 'pageCapacity(width, landscape)', why: 'الصفحات بسعة عرض التصدير' },
  { id: 'K-foot', from: 'const foot = trailingFoot(nodes, top);', to: 'const foot = null;', why: 'التواقيع وحدها في آخر صفحة' },
  { id: 'K-foot-last', from: "if (!last || last.localName !== 'footer') return null;", to: 'if (!last) return null;', why: 'آخر صفٍّ يُعدّ تذييلاً' },
  { id: 'K-foot-row', from: 'const before = nodes.at(-2);', to: "const before = nodes.filter((node) => node.localName === 'tr').at(-1);", why: 'التذييل يصحبه صفٌّ وحده (بلا صفوف وحده)' },
  { id: 'K-breaks-voucher', from: "footer, [data-voucher] > *, [data-voucher] li'", to: "footer'", why: 'السند بلا حدود إلّا رأسه' },
  { id: 'K-breaks-li', from: ", [data-voucher] li'", to: "'", why: 'بنود «وذلك عن» بلا حدود' },
  { id: 'K-breaks-lines', from: ', [data-voucher] > *', to: '', why: 'سطور السند بلا حدود' },
  { id: 'K-end', from: 'tables, foot, total - bare)', to: 'tables, foot)', why: 'حاشية النسخة السفلى صفحةٌ وحدها' },
  { id: 'K-ratio', from: 'const PIXEL_RATIO = 3;', to: 'const PIXEL_RATIO = 2;', why: 'المقياس 2 كما كان' },
  { id: 'K-whole', from: 'Math.max(1, Math.min(PIXEL_RATIO, Math.floor(fit)))', to: 'Math.max(1, Math.min(PIXEL_RATIO, fit))', why: 'مقياس الملفّ كسريّ' },
  { id: 'K-skip', from: '{ ...capture, skipAutoScale: true, ...(measured', to: '{ ...capture, ...(measured', why: 'html-to-image يصغّر لوحة الملفّ' },
  { id: 'K-skip-always', from: 'return await draw(copy, layout, ratio, whole && fit >= 1);', to: 'return await draw(copy, layout, ratio, whole);', why: 'الملفّ الطويل صورةٌ واحدة فوق حدّ النقاط لا قطع' },
  { id: 'K-fonts', from: '    await document.fonts?.ready;\n', to: '', why: 'يُقاس قبل تحميل الخطوط' },
  { id: 'K-max', from: 'export const PDF_MAX_PAGES = 100;', to: 'export const PDF_MAX_PAGES = 1000;', why: 'الحدّ ألف صفحة' },
  { id: 'K-refuse', from: 'if (pages.length > PDF_MAX_PAGES) throw new Error(PDF_TOO_LONG);', to: '', why: 'بلا رفض: دقائق انتظار' },
  { id: 'K-piece-skip', from: '{ ...capture, skipAutoScale: true, height: to - from,', to: '{ ...capture, height: to - from,', why: 'html-to-image يصغّر القطعة' },
  { id: 'K-piece-shift', from: "marginTop: `${-from}px`, ", to: '', why: 'كلّ قطعةٍ أعلى الورقة' },
  { id: 'K-piece-pages', from: 'const PIECE_PAGES = 2;', to: 'const PIECE_PAGES = 200;', why: 'قطعةٌ واحدة فوق حدّ النقاط' },
  { id: 'K-piece-floor', from: 'return ranges.map(([from, to]) => [Math.floor(from), Math.ceil(to)]);', to: 'return ranges;', why: 'قطعٌ بحدود كسرية (إزاحة كسرية)' },
  { id: 'K-piece-head', from: 'for (const { head } of pages) if (head && !ranges.some', to: 'for (const { head } of []) if (head && !ranges.some', why: 'صفّ أسماءٍ تقطعه قطعتان بلا صورة' },
  { id: 'K-spacer-top', from: '...(first > 0 ? [spacer(cols, above)] : []), ', to: '', why: 'بلا صفّ فراغ فوق: الصفوف ترتفع إلى أعلى الجدول' },
  { id: 'K-spacer-bottom', from: ', ...(end < rows.length ? [spacer(cols, 0)] : [])', to: '', why: 'آخر صفوف القطعة «الأخير» بلا خطّه' },
  { id: 'K-kept-all', from: 'body.replaceChildren(...(first > 0', to: '[].push(...(first > 0', why: 'الجدول كلّه في كلّ قطعة' },
  { id: 'K-sticky', from: "if (window.getComputedStyle(node).position === 'sticky') node.style.position = 'static';", to: 'void node;', why: 'الرأس يثبت فوق صفوف القطعة المزاحة' },
  { id: 'K-fixed', from: "  table.style.tableLayout = 'fixed';\n", to: '', why: 'أعمدةٌ تتغيّر بصفوف القطعة' },
  { id: 'K-spans', from: 'if (!full || spans || table', to: 'if (!full || table', why: 'خليةٌ تمتدّ صفوفاً تُقطع' },
  { id: 'K-check', from: "throw new Error('report_pdf_piece');", to: 'void row;', why: 'صورةٌ منزاحة صامتة' },
  { id: 'K-yield', from: '    await new Promise((resolve) => setTimeout(resolve, 0));\n', to: '', why: 'القطع في مهمّة واحدة تعلّق الصفحة' },
  { id: 'K-spill', from: 'if (!(over > 0.5)) return layout;', to: 'return layout;', why: 'الجدول الأعرض يفيض' },
  { id: 'K-cap', from: 'const wider = Math.min(width, layout + Math.ceil(over));', to: 'const wider = layout + Math.ceil(over);', why: 'أعرض من التصدير' },
  { id: 'K-pad', from: ' - (parseFloat(style.paddingLeft) || 0) - (parseFloat(style.paddingRight) || 0)', to: '', why: 'حاشية الإطار' },
  { id: 'K-inline', from: 'if (!frame || !(frame.clientWidth > 0)) continue;', to: 'if (!frame) continue;', why: 'إطار بلا عرض يُقاس' },
  { id: 'K-muted', from: "copy.style.setProperty('--ink-muted', 'var(--ink)');", to: '', why: 'الخافت رماديّ' },
  { id: 'K-subtle', from: "copy.style.setProperty('--ink-subtle', 'var(--ink)');", to: '', why: 'الأخفت رماديّ' },
  {
    id: 'K-measure-first',
    from: '    layOut(copy, width);\n    await document.fonts?.ready;\n    const layout = layOut(copy, width);\n    const height = copy.clientHeight || copy.scrollHeight || 0;',
    to: '    const height = copy.clientHeight || copy.scrollHeight || 0;\n    layOut(copy, width);\n    await document.fonts?.ready;\n    const layout = layOut(copy, width);',
    why: 'الارتفاع قبل التخطيط',
  },
];

/** طفرات نصوص الطباعة: { مفتاح النصّ، من، إلى }. */
const PRINT_MUTANTS = [
  { id: 'P-zoom', key: 'index', from: 'zoom: 1.14;', to: 'zoom: 1;', why: 'الطباعة بلا تكبير' },
  { id: 'P-zoom-off', key: 'index', from: 'zoom: 1.14;', to: 'zoom: 1.2;', why: 'تكبير الطباعة غير الصور' },
  { id: 'P-pad', key: 'index', from: 'padding: 0 !important;', to: 'padding: 0;', why: 'حاشية main تغلبها أصناف Tailwind' },
  { id: 'P-subtle', key: 'index', from: '    --ink-subtle: var(--ink);\n', to: '', why: 'الأخفت رماديّ في الطباعة' },
  { id: 'P-import', key: 'main', from: "import './index.css';", to: "import './other.css';", why: 'CSS الإقلاع بلا القاعدة' },
  { id: 'P-zoom-page', key: 'zooms', from: null, to: ['src/pages/x.css'], why: 'zoom ثانٍ في صفحة' },
  { id: 'P-unzoom', key: 'index', from: 'zoom: 0.877;', to: 'zoom: 1;', why: 'التذكرة والأسابيع مكبَّرتان' },
  { id: 'P-unzoom-ticket', key: 'index', from: "[data-action='ticket-paper'] table,\n  ", to: '', why: 'جدول التذكرة مكبَّر' },
  { id: 'P-unzoom-weeks', key: 'index', from: ",\n  [data-action='rep-weeks'] table {", to: ' {', why: 'جدول الأسابيع مكبَّر' },
  { id: 'L-ticket-wrap', key: 'ticket', from: `  '[data-action="ticket-paper"] th, [data-action="ticket-paper"] td { white-space: normal; }',\n`, to: '', why: 'اسم قاعة طويل يدفع العمود خارج الورقة' },
  { id: 'L-frame', key: 'datatableCss', from: '  .overflow-auto:has(> table) {', to: '  .overflow-auto > table {', why: 'الإطار يُمرِّر في الطباعة' },
  { id: 'L-frame-overflow', key: 'datatableCss', from: '    max-height: none;\n    overflow: visible;\n', to: '    max-height: none;\n', why: 'الإطار يقصّ في الطباعة' },
  { id: 'L-scope-daily', key: 'daily', from: `'[data-capture]:where([data-action="daily-page"]) table {`, to: `'[data-capture] table {`, why: 'ملفّ جدول التقرير اليوميّ بخطّ 11' },
  { id: 'L-scope-daily-pad', key: 'daily', from: `'[data-capture]:where([data-action="daily-page"]) { padding`, to: `'[data-capture] { padding`, why: 'ملفّ جدول التقرير اليوميّ بحاشية 16' },
  { id: 'L-scope-report', key: 'report', from: `[data-capture]:where([data-action="batch-report"]) td bdi`, to: `[data-capture] td bdi`, why: 'ملفّ جدول تقرير الوجبة يلتفّ بلا الرقم' },
  { id: 'L-scope-month', key: 'month', from: `'[data-capture]:where([data-action="month-report"]) table {`, to: `'[data-capture] table {`, why: 'ملفّ جدول تقرير الشهر بخطّ 12' },
  { id: 'L-scope-dayb', key: 'dayBalance', from: `'[data-capture]:where([data-action="day-view"]) table {`, to: `'[data-capture] table {`, why: 'ملفّ جدولٍ في الرصيد اليوميّ بخطّ 12' },
  { id: 'L-scope-dayb-root', key: 'dayBalance', from: 'data-action="day-view">', to: 'data-action="day-box">', why: 'القواعد على جذرٍ لا يصوّره الرصيد اليوميّ' },
  { id: 'L-scope-sale', key: 'saleParts', from: `'[data-capture]:where([data-action="sale-paper"]) td bdi`, to: `'[data-capture] td bdi`, why: 'ملفّ جدولٍ في صفحة الفاتورة يلتفّ بلا الرقم' },
  { id: 'L-scope-story', key: 'story', from: `'[data-capture]:where([data-action="story-page"]) { padding`, to: `'[data-capture] { padding`, why: 'ملفّ جدولٍ في التقرير المكتوب بحاشية 16' },
  { id: 'L-capture-any', key: 'captureAll', from: null, to: ['src/pages/x.tsx:1'], why: 'قاعدة صورةٍ على كلّ نسخة في صفحة' },
  { id: 'L-acc-pad', key: 'accountsPrint', from: '    padding-left: 8px;\n    padding-right: 8px;\n', to: '', why: 'حشوة الخلية 12px فيخرج عمود الرصيد' },
  { id: 'L-acc-min', key: 'accountsPrint', from: '    min-width: 8rem;\n', to: '    min-width: 12rem;\n', why: 'البيان 12rem فيخرج عمود الرصيد' },
  {
    id: 'L-acc-order',
    key: 'accountsPrint',
    from: null,
    to: (src) => {
      const start = src.accountsPrint.indexOf('@media print {\n  [data-print-area] th,');
      const end = src.accountsPrint.indexOf('}\n}\n', start) + 4;
      return src.accountsPrint.slice(0, start) + src.accountsPrint.slice(end) + src.accountsPrint.slice(start, end);
    },
    why: 'القاعدة بعد الورقة فتغلب حشوتها',
  },
  { id: 'L-dt-wrap', key: 'datatable', from: "'min-w-48 text-start'", to: "'min-w-52 text-start'", why: 'صنف العمود الملتفّ تغيّر فلا تصيبه القاعدة' },
  { id: 'L-cash-page', key: 'cashStatement', from: '      <style>{A4_PORTRAIT}</style>\n', to: '', why: 'كشف الصندوق بلا @page' },
  { id: 'L-cyc-keep', key: 'cycle', from: `  '[data-action="cycle-report"] section > p { break-after: avoid; }',\n`, to: '', why: 'عنوان القسم وملاحظته وحدهما آخر الصفحة' },
  { id: 'L-cyc-note', key: 'cycle', from: '      {note}\n', to: '      <div>{note}</div>\n', why: 'الملاحظة ليست ابن القسم فلا تصيبها القاعدة' },
  { id: 'L-scope-root', key: 'month', from: 'data-action="month-report">', to: 'data-action="month-sheet">', why: 'القواعد على جذرٍ لا تصوّره الصفحة' },
  { id: 'L-printed', key: 'official', from: ".ofc-foot-line > [data-action='report-printed'] {\n  white-space: nowrap;\n}", to: '', why: 'الوقت يلتفّ وحده' },
  { id: 'L-printed-p', key: 'officialParts', from: '<p data-action="report-printed">', to: '<p data-action="report-when">', why: 'القاعدة على سطرٍ لا يرسمه التذييل' },
  {
    id: 'L-printed-out',
    key: 'officialParts',
    from: ": null}\n        <p data-action=\"report-printed\">{t('report.printed', 'طُبع في {when}', { when: printedText(at) })}</p>\n      </div>",
    to: ": null}\n      </div>\n        <p data-action=\"report-printed\">{t('report.printed', 'طُبع في {when}', { when: printedText(at) })}</p>",
    why: 'السطر خارج سطر التذييل',
  },
  { id: 'E-children', key: 'shell', from: '{children}', to: '{null}', why: 'الصفحة خارج main' },
  { id: 'E-import', key: 'imports', from: null, to: ['src/pages/halls/reportImage.ts', 'src/pages/x.tsx'], why: 'صورة لا تمرّ بالمفتاح' },
  { id: 'E-printer', key: 'printers', from: null, to: (src) => [...src.printers, 'src/pages/auth/AuthPage.tsx'], why: 'طباعة من صفحة خارج القشرة' },
  { id: 'L-sign-item', key: 'papersCss', from: '[data-capture][data-voucher] .paper-sign {\n  flex: 1 1 0;', to: '[data-capture][data-voucher] .paper-sign {\n  flex: none;', why: 'التوقيع بعرضه الأدنى' },
  { id: 'L-sign', key: 'papersCss', from: "[data-capture][data-voucher] [data-action='signatures'] {\n  flex-wrap: nowrap;", to: "[data-capture][data-voucher] [data-action='signatures'] {\n  flex-wrap: wrap;", why: 'تواقيع الصورة تلتفّ' },
  { id: 'L-sign-print', key: 'papersCss', from: "  [data-voucher] [data-action='signatures'] {\n    flex-wrap: nowrap;", to: "  [data-voucher] [data-action='signatures'] {\n    flex-wrap: wrap;", why: 'تواقيع الطباعة تلتفّ' },
  { id: 'L-cal', key: 'calendar', from: 'min-height: 13mm !important;', to: 'min-height: 17mm !important;', why: 'مربّع التقويم القديم' },
  { id: 'L-paper', key: 'saleParts', from: 'max-width: none; padding: 0; gap: 0.5rem; }', to: 'max-width: none; }', why: 'حاشية الورقة' },
  { id: 'L-slot', key: 'docCss', from: '    --ink-muted: var(--ink);\n    --ink-subtle: var(--ink);\n  }', to: '  }', why: 'ورقة الفاتورة رماديّة' },
  { id: 'L-hidden', key: 'docCss', from: ".sale-ui [class~='print:hidden'] {", to: ".sale-ui [class~='print:none'] {", why: 'بطاقات الشاشة تُطبع' },
  { id: 'L-counter', key: 'papersTsx', from: 'font-size: 10.25pt; color: #0f1e35;', to: 'font-size: 9pt; color: #56667e;', why: 'الترقيم القديم' },
  { id: 'L-balance', key: 'official', from: '  line-height: 1.3;\n  text-wrap: balance;\n}', to: '  line-height: 1.3;\n}', why: 'الملاحظة تلتفّ بلا توازن في الصورة' },
  { id: 'L-value', key: 'papersCss', from: '[data-capture][data-voucher] [data-voucher-value] {\n  text-wrap: balance;\n}', to: '[data-capture][data-voucher] [data-voucher-value] {\n}', why: 'مبلغ السند وحده في سطر في الصورة' },
  { id: 'L-value-print', key: 'papersCss', from: '  [data-voucher] [data-voucher-value] {\n    text-wrap: balance;\n  }\n', to: '', why: 'مبلغ السند وحده في سطر في الطباعة' },
];

export default async function (t) {
  const m = await load(null);
  await knobSuite(m, t);
  const src = printSources();
  printSuite(src, m, t);

  let caught = 0;
  const total = IMAGE_MUTANTS.length + PRINT_MUTANTS.length;
  for (const mutant of IMAGE_MUTANTS) {
    let mm;
    try {
      mm = await load({ ...mutant, file: 'reportImage.ts' });
    } catch (error) {
      t.ok(false, `${mutant.id} لا تنطبق: ${error.message}`);
      continue;
    }
    const probe = createHarness();
    try {
      await knobSuite(mm, probe.t);
      printSuite(src, mm, probe.t);
    } catch {
      probe.t.ok(false, 'crashed');
    }
    const hit = probe.result().failures.length > 0;
    if (hit) caught += 1;
    t.ok(hit, `${mutant.id} (${mutant.why}) يمسكها الفحص`);
  }
  for (const mutant of PRINT_MUTANTS) {
    const changed = { ...src };
    if (mutant.from === null) changed[mutant.key] = typeof mutant.to === 'function' ? mutant.to(src) : mutant.to;
    else {
      const parts = src[mutant.key].split(mutant.from);
      if (parts.length !== 2) {
        t.ok(false, `${mutant.id} لا تنطبق: النصّ ${parts.length - 1} مرّة في ${mutant.key}`);
        continue;
      }
      changed[mutant.key] = parts.join(mutant.to);
    }
    const probe = createHarness();
    try {
      printSuite(changed, m, probe.t);
    } catch {
      probe.t.ok(false, 'crashed');
    }
    const hit = probe.result().failures.length > 0;
    if (hit) caught += 1;
    t.ok(hit, `${mutant.id} (${mutant.why}) يمسكها الفحص`);
  }
  console.log(`  export-font: ${caught} of ${total} mutants caught`);
}
