// ورقة PDF لجدولٍ واحد (عقد المرحلة ٢ «ت»، البند ٥): تُبنى من أجزاء الجدول المرسوم نفسها التي يقرؤها إكسل (tableRead: مواضع الخلايا وامتدادها، والعمود
// المتروك، وصفّ «لا شيء»، والتفصيل تحت السطر)، لا لقطةً للجدول المعروض (إطار التمرير والأزرار والرأس الثابت). رأس الورقة (المنشأة والعنوان والنطاق) ثمّ
// جدولٌ بأصناف official.css (ofc-grid) خلاياه نسخٌ من خلايا الشاشة بلا ما لا يُرى (unseen: الأزرار والرسوم والنماذج وsr-only وما لا يُطبع)، فالرقم
// والتاريخ والهاتف كما تُعرض حرفاً وباتّجاهها (bdi). ولا React هنا: خلايا الشاشة فيها روابط (Link) لا تُرسم خارج الموجِّه، فالنسخ عُقد DOM.

import { children, place, range, unseen, type ColKind } from './tableRead';

/** خلية رقمية كما في DataTable: سطر واحد على خانة الآحاد. */
const NUMBER_CELL = 'text-right tabular-nums whitespace-nowrap'; // ui-ok: الآحاد طرف الرقم الأيمن بكل اتجاه
/** رأس عمود رقميّ: يلتفّ ويبقى على خانة الآحاد. */
const NUMBER_HEAD = 'text-right tabular-nums'; // ui-ok: الآحاد طرف الرقم الأيمن بكل اتجاه
/** سمات خلية الرأس التي يقرؤها official.css (الرأس بسطرين، عقد 0042). */
const KEPT_ATTRIBUTES = ['scope', 'data-group-head', 'data-mid'];

/**
 * النسخة بلا ما لا يُرى، وبلا معرّفات (نسخةٌ في الصفحة نفسها لا تكرّر id)، وبلا إطار تمرير (جدولٌ داخل التفصيل يُطبع كلّه: overflow-auto وحدّ ارتفاعه
 * يُشالان).
 */
function prune(node: Node): void {
  for (const child of Array.from(node.childNodes)) {
    if (child.nodeType !== 1) continue;
    const element = child as Element;
    if (unseen(element)) {
      node.removeChild(element);
      continue;
    }
    element.removeAttribute('id');
    const classes = (element.getAttribute('class') ?? '').split(/\s+/u).filter(Boolean);
    const kept = classes.filter((name) => name !== 'overflow-auto' && !name.startsWith('max-h-'));
    if (kept.length !== classes.length) element.setAttribute('class', kept.join(' '));
    prune(element);
  }
}

/**
 * الجدول نفسه بأصناف الجدول الرسميّ: كلّ قسم (الرأس والجسم والتذييل) صفوفه كما هي، وكلّ خلية في موضعها بامتدادها بعد ترك الأعمدة المتروكة (kinds
 * 'skip')، وخلية تقع كلّها في أعمدة متروكة تغيب. والمحاذاة من kinds: الرقم في عموده وحده على خانة الآحاد، وما سواه من البداية.
 */
export function paperTable(source: HTMLTableElement, kinds: readonly ColKind[]): HTMLTableElement {
  const doc = source.ownerDocument;
  let kept = 0;
  const target = kinds.map((kind) => (kind === 'skip' ? -1 : (kept += 1) - 1));
  const out = doc.createElement('table');
  out.setAttribute('class', 'w-full border-separate border-spacing-0 ofc-grid');
  for (const part of children(source)) {
    const name = part.localName === 'tr' ? 'tbody' : part.localName;
    if (name !== 'thead' && name !== 'tbody' && name !== 'tfoot') continue;
    const rows = part.localName === 'tr' ? [part] : children(part).filter((row) => row.localName === 'tr');
    const section = doc.createElement(name);
    const lines = rows.map(() => doc.createElement('tr'));
    for (const slot of place(rows)) {
      const across = range(slot.col, slot.cols).filter((x) => (target[x] ?? -1) >= 0);
      const line = lines[slot.row];
      if (!across.length || !line) continue;
      const cell = doc.createElement(slot.cell.localName);
      for (const attribute of KEPT_ATTRIBUTES) {
        const value = slot.cell.getAttribute(attribute);
        if (value !== null) cell.setAttribute(attribute, value);
      }
      if (across.length > 1) cell.setAttribute('colspan', String(across.length));
      if (slot.rows > 1) cell.setAttribute('rowspan', String(slot.rows));
      const numeric = across.length === 1 && kinds[across[0] ?? -1] === 'number' && rows[slot.row]?.getAttribute('data-sub-row') === null;
      cell.setAttribute('class', !numeric || (name !== 'thead' && slot.cell.localName === 'th') ? 'text-start' : name === 'thead' ? NUMBER_HEAD : NUMBER_CELL);
      for (const node of Array.from(slot.cell.childNodes)) cell.appendChild(node.cloneNode(true));
      prune(cell);
      line.appendChild(cell);
    }
    for (const line of lines) section.appendChild(line);
    out.appendChild(section);
  }
  return out;
}

/** رأس الورقة: اسم المنشأة (إن وُجد) ثمّ العنوان ثمّ سطر النطاق (عنوان الصفحة والمدّة أو الفلتر ووقت التصدير). */
export interface PaperHead {
  org: string;
  title: string;
  scope: string;
}

/**
 * الورقة كلّها: غلافٌ بـdata-export (reportPdf يضع data-capture على نسخته فتأخذ أنماط الصورة في official.css: الورقة بلا إطار، والجدول بلا حدّ ارتفاع
 * وبحشوة الورقة) فيه الورقة الرسمية ofc-paper برأسها (ofc-head) ثمّ الجدول في إطاره (ofc-frame). العنوان رأسُ الورقة لا شريطٌ فوق الجدول، فالإطار بخطّه
 * الأعلى وزواياه قائمة. ويرجع الغلاف (page) والإطار (frame) معاً: عرض الورقة يُقاس بما يتجاوز به الجدولُ إطارَه (paperWidth في run.ts).
 */
export function paperOf(source: HTMLTableElement, kinds: readonly ColKind[], head: PaperHead): { page: HTMLElement; frame: HTMLElement } {
  const doc = source.ownerDocument;
  const element = (tag: string, className: string, text?: string): HTMLElement => {
    const node = doc.createElement(tag);
    node.setAttribute('class', className);
    if (text !== undefined) node.textContent = text;
    return node;
  };
  const root = doc.createElement('div');
  root.setAttribute('data-export', '');
  root.setAttribute('dir', 'rtl');
  const article = element('article', 'ofc-paper');
  const header = element('header', 'ofc-head');
  if (head.org) header.appendChild(element('p', 'ofc-org', head.org));
  header.appendChild(element('h1', 'ofc-title', head.title));
  if (head.scope) header.appendChild(element('p', 'ofc-sub', head.scope));
  const section = element('section', 'ofc');
  const frame = element('div', 'ofc-frame');
  frame.style.borderTopWidth = '1px';
  frame.style.borderRadius = '0';
  frame.appendChild(paperTable(source, kinds));
  section.appendChild(frame);
  article.appendChild(header);
  article.appendChild(section);
  root.appendChild(article);
  return { page: root, frame };
}
