// حزمة التصدير (عقد المرحلة ٢ «ت»، كلمة المالك 2026-12-05: «ملف اكسل وملف بي دي اف لكل شيء»): شريط كلّ جدول (DataTable) يستوردها بـimport() ساعة
// الضغط وحدها، وحزمتها باسم stores-admin (vite.config.ts) خارج التثبيت المسبق؛ و«إكسل» الرصيد اليوميّ يستوردها كذلك لجدولي يومه معاً، و«إكسل» كشف
// الحساب لأوراقه (exportSheets).
// الجدول يُقرأ من الصفحة نفسها (tableRead) بأنواع أعمدته (columns)، فما في الملفّ هو ما في الشاشة: إكسل ورقةً بعنوانه وسطر نطاقه (xlsx.ts)،
// وPDF ورقةً رسمية تُبنى من الأجزاء نفسها (paper.ts) ثمّ reportPdf بحدود الصفوف ورأس الأعمدة مكرَّراً فوق كلّ صفحة، أفقيّةً للجدول الأعرض من القائمة.
// ثمّ الإرسال (sendFile: المشاركة في الهاتف والتنزيل في الحاسوب)، وكلّ نهاية تقول ما جرى: «نُزِّل الملفّ»، أو الملفّ جاهز بزرّ «أرسل الملفّ» حين يرفض
// المتصفّح فتح المشاركة بعد التجهيز، أو تنبيه خطر يقول ما لم يحصل. ولا ترمي أبداً: الشريط ينتظرها ليفكّ انشغاله.
// ولا تُستعمل في قراءة الصفحة إلّا childNodes وparentNode وlocalName وgetAttribute (بلا querySelector ولا closest: يعمل في DOM الفحوص الصغير أيضاً)،
// إلّا قياس الورقة قبل تصويرها (paperWidth) فهو في المتصفّح وحده.

import type { Column, ExportBar, ExportKind, ExportSource } from '../../components/ui/DataTable';
import { toast } from '../../components/ui/Toast';
import { localDay, type Day } from '../../domain/dates';
import { EXPORT_FONT_SCALE, IMAGE_WIDTH, PDF_MAX_PAGES, PDF_TOO_LONG, reportPdf, sendFile } from '../../pages/halls/reportImage';
import { fmtDay, fmtInt } from '../format';
import { t } from '../i18n';
import { LANDSCAPE_WIDTH } from '../pdf';
import { quietly } from '../pwa/recovery';
// الجلسة بالمسار الذي تكتبه الصفحات (…/lib/session)، لا `../session`: الحزمة تقرأ الجلسة نفسها التي تقرأها صفحتها، وعُدد فحوص الشاشات تستبدل وحدة
// الجلسة بهذه اللاحقة (لا تُحزم الجلسة الحقيقية ومستودعها بجانب بديلها).
import { sessionStore } from '../../lib/session';
import { paperOf } from './paper';
import { children, readTable, type ColKind } from './tableRead';
import { buildXlsx, type XSheet } from './xlsx';

const XLSX_TYPE = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
/**
 * أنواع الأعمدة بترتيبها من أعمدة الجدول نفسها (Column.kind): الرقم رقمٌ، وعمود الأفعال (الأزرار والروابط) يُترك: مفتاحه actions، أو actions-… لعمود أفعالٍ
 * ثانٍ في الجدول نفسه (المفتاح مفتاح React لا يتكرّر: رابط «اليومية» بجانب أزرار الصناديق)؛ وما سواهما نصّ. من columns لا من سمةٍ على الجدول: سمةٌ
 * تُرسم في كلّ جدول كانت بايتاتٍ في حزمة الجدول المحفوظة (نحو 85)، والأعمدة نفسها تصل مع الضغطة.
 */
export function kindsOf(columns: readonly Pick<Column<never>, 'key' | 'kind'>[]): ColKind[] {
  return columns.map((column) => (column.key === 'actions' || column.key.startsWith('actions-') ? 'skip' : column.kind === 'number' ? 'number' : 'text'));
}

/**
 * الشريط وجدوله ممّا ضُغط فيه (DataTable): يصعد من الزرّ (أو ما داخله) حتى عنصرٍ بعده أخٌ جدولُه ابنه الأوّل: الشريط، وبعده في غلاف الجدول إطاره
 * (العاديّ) أو شريط العنوان ثمّ الإطار (الرسميّ). يُبحث بعد ما صُعد إليه وحده، فجدولٌ آخر قبله في الصفحة لا يُقرأ.
 */
export function barOf(from: EventTarget | null): { bar: ExportBar; table: HTMLTableElement } | null {
  for (let node = from as Node | null; node?.parentNode; node = node.parentNode) {
    const siblings = children(node.parentNode);
    for (const next of siblings.slice(siblings.indexOf(node as Element) + 1)) {
      const first = children(next)[0];
      if (first?.localName === 'table') return { bar: node as ExportBar, table: first as HTMLTableElement };
    }
  }
  return null;
}

/**
 * شريطٌ وجدوله تحت root نزولاً (barOf يصعد من الزرّ): أوّل عنصرٍ بعده أخٌ جدولُه ابنه الأوّل، بترتيب الصفحة. لجدولٍ يُصدَّر من خارج شريطه (exportIn).
 */
export function barIn(root: Node): { bar: ExportBar; table: HTMLTableElement } | null {
  const kids = children(root);
  for (const [index, node] of kids.entries()) {
    const next = kids.slice(index + 1).find((one) => children(one)[0]?.localName === 'table');
    if (next) return { bar: node as ExportBar, table: children(next)[0] as HTMLTableElement };
    const deep = barIn(node);
    if (deep) return deep;
  }
  return null;
}

/** جدول الشريط الذي ضُغط فيه (barOf)، أو null. */
export function tableOf(from: EventTarget | null): HTMLTableElement | null {
  return barOf(from)?.table ?? null;
}

/**
 * جداول الأقسام تحت root بمفتاح كلّ قسم: أوّل جدولٍ تحت كلّ عنصرٍ بـdata-key (الرصيد اليوميّ: قسماه في ورقة واحدة، فيُصدَّران ورقتين بـexportBook).
 * بلا querySelector كقراءة الجدول.
 */
export function keyedTables(root: Node, key: string | null = null, out = new Map<string, HTMLTableElement>()): Map<string, HTMLTableElement> {
  for (const node of children(root)) {
    const own = node.getAttribute('data-key') ?? key;
    if (node.localName !== 'table') keyedTables(node, own, out);
    else if (own !== null && !out.has(own)) out.set(own, node as HTMLTableElement);
  }
  return out;
}

/**
 * ما لا يقبله نظام ملفّات في اسم (ويندوز أشدّها) وعلامات الاتّجاه الخفيّة؛ وحروف التحكّم (ما دون المسافة، وDEL) تُفحص حرفاً حرفاً في fileName لا هنا
 * (no-control-regex).
 */
const UNSAFE = /[<>:"/\\|?*\u{200E}\u{200F}\u{61C}\u{202A}-\u{202E}\u{2066}-\u{2069}]/gu;

/**
 * اسم الملفّ بلا امتداده: العنوان (80 حرفاً على الأكثر، بلا ما لا يُقبل، وبلا نقطة أو مسافة في طرفيه) ثمّ اليوم «2026-12-07». والشرطة المائلة بين
 * رقمين شرطةٌ، فتاريخ العنوان «19/11/2026» يبقى تاريخاً «19-11-2026» لا «19 11 2026».
 */
export function fileName(title: string, day: Day): string {
  const dated = title.replace(/(\d)\/(?=\d)/gu, (_, digit: string) => `${digit}-`);
  const safe = Array.from(dated.replace(UNSAFE, ' '), (char) => (char < ' ' || char === '\u{7F}' ? ' ' : char)).join('');
  const clean = Array.from(safe.replace(/\s+/gu, ' ').trim())
    .slice(0, 80)
    .join('')
    .replace(/^[\s.]+|[\s.]+$/gu, '');
  return `${clean || t('export.untitled', 'جدول')} ${day}`;
}

const pad = (n: number): string => `${n < 10 ? '0' : ''}${fmtInt(n)}`;

/** «صُدِّر في 07/12/2026 الساعة 21:30» بيوم الجهاز وساعته. */
export function exportedAt(at: Date): string {
  return t('export.at', 'صُدِّر في {day} الساعة {time}', { day: fmtDay(localDay(at)), time: `${pad(at.getHours())}:${pad(at.getMinutes())}` });
}

/** اسم المنشأة من الجلسة (فارغ بلا جلسة جاهزة). */
function orgName(): string {
  const state = sessionStore.get();
  return state.status === 'ready' ? state.workspace.orgName : '';
}

const squash = (text: string): string => text.replace(/\s+/gu, ' ').trim();

/** نصّ أوّل عنوان h1 في الصفحة (عنوانها، PageHeader) بمسافات مطويّة، أو فارغ. */
export function pageTitle(root: Node): string {
  for (const node of children(root)) {
    const text = node.localName === 'h1' ? squash(node.textContent ?? '') : pageTitle(node);
    if (text) return text;
  }
  return '';
}

/**
 * نطاق الصفحة كما يُرى: ما وسمته الصفحة بـdata-export-scope بترتيبه فيها (شبكة بيانات التقرير الرسميّ: القاعة والحقل والشهر والمدّة…؛ وسطرا الفوج في
 * تقرير الدورة)، فلا يُمرَّر نطاقٌ إلى كلّ جدول في تقرير بعشرة جداول. الشبكة (dl) أزواجاً «البند: قيمته» بلا «طُبع في» (وقت التصدير آخر السطر)،
 * وما سواها نصّه بمسافات مطويّة.
 */
export function pageScope(root: Node): string[] {
  const out: string[] = [];
  for (const node of children(root)) {
    // قسمٌ بنطاقه (scopeRoot) لا يدخل نطاق ما حوله.
    if (node.getAttribute('data-export-own-scope') !== null) continue;
    if (node.getAttribute('data-export-scope') === null) out.push(...pageScope(node));
    else if (node.localName !== 'dl') out.push(squash(node.textContent ?? ''));
    else {
      for (const item of children(node)) {
        const [label, value] = children(item).map((part) => squash(part.textContent ?? ''));
        if (item.getAttribute('data-info') !== 'printed' && value) out.push(label ? `${label}: ${value}` : value);
      }
    }
  }
  return out.filter(Boolean);
}

/**
 * أصل عنوان الصفحة ونطاقها لجدولٍ (from): أقرب عنصرٍ فوقه موسومٍ بـdata-export-own-scope، قسمٌ نطاقُ كلّ جدولٍ فيه ما يمرّره (exportScope) لا رأسُ
 * الصفحة (أقسام «منذ أن بدأنا» تحت التقرير اليوميّ: نطاق اليوم لا يصف جدول الأشهر من البداية؛ مراجعة المرحلة ٢، X3)؛ وإلّا الصفحة كلّها.
 */
export function scopeRoot(from: Node): Node {
  for (let node: Node | null = from; node; node = node.parentNode) {
    if (node.nodeType === 1 && (node as Element).getAttribute('data-export-own-scope') !== null) return node;
  }
  return document;
}

/**
 * سطر النطاق كما في الشاشة: عنوان الصفحة (h1) إن لم يكن في عنوان الجدول، ثمّ نطاق الصفحة (pageScope)، ثمّ ما تمرّره الصفحة للجدول (exportScope: المدّة
 * أو اليوم أو الفلتر أو البحث أو «آخر 200»)، ثمّ «كلّ الصفحات» لقائمةٍ حُمّل باقيها (all)، ثمّ المنشأة (في إكسل؛ والورقة تكتبها فوق عنوانها)، ثمّ وقت
 * التصدير. وعنوان الصفحة ونطاقها من أصل الجدول (scopeRoot): جدولٌ في قسمٍ بنطاقه بلا رأس الصفحة.
 */
export function scopeLine(title: string, scope: string | undefined, org: string, at: Date, all = false, from: Node = document): string {
  const root = scopeRoot(from);
  const page = pageTitle(root);
  return [page && !title.includes(page) ? page : '', ...pageScope(root), (scope ?? '').trim(), all ? t('export.scope.all', 'كلّ الصفحات') : '', org, exportedAt(at)]
    .filter(Boolean)
    .join(' · ');
}

/** ورقة إكسل لجدول مرسوم: اسمها وعنوانها عنوان الجدول، وسطرها الثاني النطاق، والتفصيل تحت السطر نصّاً بعرض الجدول. */
export function sheetOf(table: HTMLTableElement, kinds: readonly ColKind[], title: string, subtitle: string): XSheet {
  return { name: title, title, subtitle, ...readTable(table, kinds, { subRows: 'text' }) };
}

/** ملفّ إكسل من أوراق. */
export function xlsxFile(sheets: readonly XSheet[], name: string): File {
  return new File([buildXlsx(sheets)], `${name}.xlsx`, { type: XLSX_TYPE });
}

/**
 * عرض التصدير للورقة المصوَّرة (width في reportPdf، وهو يخطّطها أضيق منه بـEXPORT_FONT_SCALE فخطّها أكبر بنسبته): IMAGE_WIDTH (القائمة) ما دام الجدول
 * يسع الورقة بعرض تخطيطها (632) بأقلّ عرضه (النصّ يلتفّ والرقم سطر واحد)، وإلّا LANDSCAPE_WIDTH (أفقيّة، pdf.ts) ما دام يسعها بعرض تخطيطها (921)، وإلّا
 * عرضُ التخطيط الذي يسعه (والأفقيّة أقلّه)، فلا يُقصّ عمود. القياس بعرض التخطيط لا بعرض التصدير: جدولٌ يسع 720 ولا يسع 632 كان يخرج قائماً فيوسّع
 * reportPdf تخطيطه حتى يسعه، فيضيع تكبير خطّه (مراجعة المرحلة ٢، X7)؛ والآن أفقيّاً بخطّه الأكبر. الورقة في الصفحة بـdata-capture (أنماط الصورة:
 * الإطار بلا تمرير، فالجدول الأعرض يتجاوزه).
 */
export function paperWidth(page: HTMLElement, frame: HTMLElement): number {
  const table = frame.firstElementChild;
  if (!table) return IMAGE_WIDTH;
  // ما يزيد به الجدول على إطاره والورقة بعرض التخطيط layout.
  const over = (layout: number) => {
    page.style.width = `${layout}px`;
    return table.getBoundingClientRect().width - frame.clientWidth;
  };
  if (over(Math.round(IMAGE_WIDTH / EXPORT_FONT_SCALE)) <= 1) return IMAGE_WIDTH;
  const landscape = Math.round(LANDSCAPE_WIDTH / EXPORT_FONT_SCALE);
  const more = over(landscape);
  return more > 1 ? Math.max(LANDSCAPE_WIDTH, Math.ceil(landscape + more)) : LANDSCAPE_WIDTH;
}

/** أنماط ورقة PDF لم تُحمَّل (paper.css): بلا نت بعد «إكسل» حمّل الحزمة، أو غاب اسمها القديم بعد نشرٍ جديد (مراجعة المرحلة ٢ X6). */
const UNLOADED = 'export_unloaded';

/**
 * ملفّ PDF لجدولٍ مرسوم: الورقة تُبنى من الجدول أوّلاً، ساعة قراءة النطاق نفسها (فلترٌ أو بحثٌ يُعاد رسمه في الجدول نفسه أثناء تحميل الأنماط لا يضع
 * صفوفاً جديدة تحت نطاقٍ قديم)، ثمّ أنماطها (paper.css: official.css) تُحمَّل بهدوء (فشلها بلا نت ليس قشرة قديمة، وتنبيهه يقول سببه: UNLOADED)، ثمّ
 * تُقاس خارج الشاشة، ثمّ reportPdf فاتحةً كالورقة المطبوعة.
 */
async function pdfFile(table: HTMLTableElement, kinds: readonly ColKind[], title: string, scope: string, name: string): Promise<File> {
  const { page, frame } = paperOf(table, kinds, { org: orgName(), title, scope });
  await quietly(() => import('./paper.css')).catch(() => Promise.reject(new Error(UNLOADED)));
  const host = document.createElement('div');
  host.setAttribute('aria-hidden', 'true');
  host.style.cssText = 'position:fixed;top:0;left:-10000px;pointer-events:none';
  page.setAttribute('data-capture', '');
  host.appendChild(page);
  document.body.appendChild(host);
  try {
    const width = paperWidth(page, frame);
    page.removeAttribute('data-capture');
    page.style.width = '';
    return await reportPdf(page, `${name}.pdf`, title, width, { light: true });
  } finally {
    host.parentNode?.removeChild(host);
  }
}

/**
 * الإرسال وما يُقال بعده: «نُزِّل الملفّ» حين نُزّل، والملفّ جاهز بزرّ «أرسل الملفّ» (ضغطةٌ جديدة تفتح المشاركة) حين رفض المتصفّح فتحها بعد التجهيز، ولا شيء
 * حين أُرسل أو أغلق المستخدم نافذة المشاركة. وفشلٌ هنا تنبيه خطر بما لم يحصل.
 */
export async function deliver(file: File, title: string): Promise<void> {
  try {
    const outcome = await sendFile(file, title);
    if (outcome === 'downloaded') toast({ tone: 'success', title: t('export.downloaded', 'نُزِّل الملفّ: {name}', { name: file.name }) });
    if (outcome === 'blocked') {
      toast({
        tone: 'warning',
        title: t('export.ready', 'الملفّ جاهز: {name}', { name: file.name }),
        detail: t('export.ready.detail', 'لم يفتح المتصفّح نافذة الإرسال بعد التجهيز. اضغط «أرسل الملفّ».'),
        action: { label: t('export.send', 'أرسل الملفّ'), run: () => void deliver(file, title) },
      });
    }
  } catch {
    toast({
      tone: 'danger',
      title: t('export.unsent', 'لم يُرسَل الملفّ ولم يُنزَّل'),
      detail: t('export.unsent.detail', '«{name}» صُنع لكنّه لم يخرج من الجهاز. أعد المحاولة.', { name: file.name }),
    });
  }
}

/**
 * تنبيه الفشل: ما لم يُصنع ولأيّ جدول؛ وسببه حين يُعرف (مراجعة المرحلة ٢): أنماط ورقة PDF لم تُحمَّل فجملة شريط الجدول نفسها بحالة الشبكة (X6)، أو
 * الجدول أطول من PDF_MAX_PAGES صفحة فـ«إكسل» (X1).
 */
function failed(kind: ExportKind, title: string, error?: unknown): void {
  const reason = error instanceof Error ? error.message : '';
  toast({
    tone: 'danger',
    title: kind === 'xlsx' ? t('export.failed.xlsx', 'لم يُصنع ملفّ إكسل') : t('export.failed.pdf', 'لم يُصنع ملفّ PDF'),
    detail:
      reason === UNLOADED
        ? navigator.onLine
          ? t('export.reload', 'تعذّر تحميل التصدير: أعد تحميل الصفحة ثمّ حاول مرّة أخرى')
          : t('export.offline', 'التصدير يحتاج اتصالاً أوّل مرّة')
        : reason === PDF_TOO_LONG
          ? t('export.failed.long', '«{title}» أطول من {pages} صفحة في ملفّ PDF: صدِّره بزرّ «إكسل».', { title, pages: PDF_MAX_PAGES })
          : t('export.failed.detail', 'لم يُرسَل شيء ولم يُنزَّل من «{title}». أعد المحاولة.', { title }),
  });
}

/**
 * تصدير جدول الشريط: الجدول بجوار ما ضُغط (barOf). قائمةٌ بصفحات تُحمَّل كلّها أوّلاً (exportAll ساعة الضغط) فيقرأ الملفّ الصفوف كلّها و«كلّ الصفحات» في
 * نطاقه؛ وجدولٌ خرج من الصفحة قبل قراءته (تغيّر الفلتر أو المدّة أثناء التحميل فرُسمت قائمة أخرى، أو غادر المستخدم الصفحة) لا يُصدَّر: الفشل يقول ذلك.
 * والعنوان (title أو caption) والنطاق وأنواع الأعمدة من آخر رسمٍ للجدول (على شريطه، ExportBar) ساعة قراءة صفوفه: فلترٌ أو بحثٌ في الصفحة يُعاد رسمه في
 * الجدول نفسه أثناء تحميل الحزمة أو الصفحات لا يضع صفوفه تحت نطاقٍ قديم.
 */
export default async function exportTable(kind: ExportKind, from: EventTarget | null, clicked: ExportSource): Promise<void> {
  let title = clicked.title ?? clicked.caption;
  const all = clicked.exportAll !== undefined;
  let file: File;
  try {
    if (clicked.exportAll) await clicked.exportAll();
    const found = barOf(from);
    if (!found) throw new Error('export_no_table');
    const { table } = found;
    if (!document.contains(table)) throw new Error('export_stale');
    const props = found.bar.props ?? clicked;
    title = props.title ?? props.caption;
    const kinds = kindsOf(props.columns);
    const at = new Date();
    const name = fileName(title, localDay(at));
    file =
      kind === 'xlsx'
        ? xlsxFile([sheetOf(table, kinds, title, scopeLine(title, props.exportScope, orgName(), at, all, table))], name)
        : await pdfFile(table, kinds, title, scopeLine(title, props.exportScope, '', at, all, table), name);
  } catch (error) {
    failed(kind, title, error);
    return;
  }
  await deliver(file, title);
}

/**
 * تصدير الجدول تحت root من خارج شريطه (مراجعة المرحلة ٢، X4: دون 640 تُعرض البطاقات ويُخفى الجدول بشريطه، فشريط الهاتف فوق البطاقات يعطي غلاف الجدول):
 * شريطه (barIn) وخصائصه في آخر رسمٍ (ExportBar.props) هما ما يعطيه شريطه نفسه حين يُضغط، فالعنوان والنطاق وأنواع الأعمدة وتحميل الكلّ واحدة والملفّ ملفّ
 * الحاسوب. وبلا جدولٍ مُصدَّر تحته (exportable={false}، أو لم يُرسم، أو بلا غلاف: root فارغ) تنبيه الفشل، لا صمت.
 */
export async function exportIn(kind: ExportKind, root: Node | null): Promise<void> {
  const found = root ? barIn(root) : null;
  if (!found?.bar.props) {
    failed(kind, t('export.untitled', 'جدول'));
    return;
  }
  await exportTable(kind, found.bar, found.bar.props);
}

/** جداول تُصدَّر معاً في ملفّ إكسل واحد (الرصيد اليوميّ: قسماه ورقتان): كلّ جدول بأنواع أعمدته (kindsOf) وعنوان ورقته. */
export interface BookTable {
  table: HTMLTableElement;
  kinds: readonly ColKind[];
  title: string;
}

/** ملفّ إكسل بورقة لكلّ جدول، باسم title واليوم، والسطر الثاني في كلّ ورقة: النطاق (scope) ثمّ المنشأة ووقت التصدير. */
export async function exportBook(tables: readonly BookTable[], title: string, scope: string): Promise<void> {
  let file: File;
  try {
    const at = new Date();
    const subtitle = scopeLine(title, scope, orgName(), at);
    file = xlsxFile(
      tables.map((one) => sheetOf(one.table, one.kinds, one.title, subtitle)),
      fileName(title, localDay(at)),
    );
  } catch {
    failed('xlsx', title);
    return;
  }
  await deliver(file, title);
}

/**
 * ملفّ إكسل من أوراقٍ تبنيها صفحتها من بياناتها لا من جدولٍ مرسوم (كشف الحساب: ورقة لكلّ حساب، statementSheets؛ مراجعة المرحلة ٢، البند ١ من التسليم)،
 * باسم title واليوم، ووقت التصدير آخر السطر الثاني في كلّ ورقة كسائر الملفّات. make تبنيها ساعة وصول الحزمة ممّا حملته الصفحة ساعة الضغط، وما يرميه
 * (هو أو الكاتب) تنبيه الفشل لا صمت.
 */
export async function exportSheets(make: () => readonly XSheet[], title: string): Promise<void> {
  let file: File;
  try {
    const at = new Date();
    const stamp = exportedAt(at);
    file = xlsxFile(
      make().map((sheet) => ({ ...sheet, subtitle: sheet.subtitle ? `${sheet.subtitle} · ${stamp}` : stamp })),
      fileName(title, localDay(at)),
    );
  } catch {
    failed('xlsx', title);
    return;
  }
  await deliver(file, title);
}
