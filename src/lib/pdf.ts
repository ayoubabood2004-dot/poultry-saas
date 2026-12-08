// ملفّ PDF من صورة التقرير (رسالة الزبون 2026-11-26: «الرصيد اليومي لمن يدزه بالواتس اب او يسويله مشاركة باي طريقة… لازم يروح على شكل بي دي اف»).
// لا مكتبة PDF (تشكيل العربية فيها غير مضمون، DayBalanceView): الصفحة تُرسم صورةً JPEG بخطوط المتصفّح نفسه (reportPdf في pages/halls/reportImage)، وهنا
// تُلفّ صفحاتٍ A4 بالطول: الصورة كائنٌ واحد في الملفّ تشير إليه كلّ صفحة، وكلّ صفحة تقصّ شريحتها منه (مستطيل قصّ ثمّ الصورة مزاحةً)، فلا تُقطع
// الصورة على لوحات ولا يتكرّر حجمها؛ والتقرير الطويل قطعٌ كلٌّ منها كائن تقصّ منه صفحاته (مراجعة المرحلة ٢ X1). وحدود الشرائح عند حدود الصفوف
// (paginate)، فلا ينقسم سطر بين صفحتين. ونصّ هذا الملفّ ASCII كلّه إلّا العنوان،
// وهو UTF-16BE بست عشريّ بعلامة BOM كما تطلب المواصفة (PDF 1.4، 7.9.2.2).

/** الورقة A4 بالنقاط (1/72 بوصة)، والحاشية 10 مم كالطباعة (@page في صفحات التقارير). */
export const A4 = { width: 595.28, height: 841.89, margin: 28.35 } as const;

/**
 * عرض الصفحة المصوَّرة (بنقاط CSS) الذي تصير الورقة عنده أفقيّة (A4 بالعرض، عقد المرحلة ٢ «ت»: جدولٌ أعرض من A4 قائماً): 1,050 = 720 × عرض الأفقيّة
 * ÷ عرض القائمة بين الحاشيتين، فالخطّ على الأفقيّة بحجمه على القائمة بعرض 720 (IMAGE_WIDTH). وما دونه قائمٌ كما كان حرفاً.
 */
export const LANDSCAPE_WIDTH = 1050;

/** أبعاد الورقة بالنقاط: بالعرض (الطول والعرض متبادلان) للأفقيّة. */
const sheet = (landscape: boolean) => (landscape ? { width: A4.height, height: A4.width } : A4);

/**
 * صورة JPEG وأبعادها بالنقاط الضوئية؛ وقطعةٌ من الصفحة المصوَّرة (التقرير الطويل يُرسم قطعاً، reportPdf) بأعلاها وأسفلها بنقاط CSS من أعلى الصفحة
 * كلّها، وبلاهما الصورة الصفحة كلّها.
 */
export interface PdfImage {
  bytes: Uint8Array;
  pixelWidth: number;
  pixelHeight: number;
  from?: number;
  to?: number;
}

/** شريحة صفحة بنقاط CSS من أعلى الصورة، وصفّ أسماء الأعمدة الذي يُكرَّر فوقها [أعلاه، أسفله] إن بدأت داخل جدول، أو null. */
export interface PdfPage {
  from: number;
  to: number;
  head: readonly [number, number] | null;
}

/** تخطيط الملفّ: عرض الصفحة المصوَّرة وارتفاعها بنقاط CSS، وشرائح الصفحات، والعنوان، واتّجاه الورقة (الافتراض من العرض: أفقيّة من LANDSCAPE_WIDTH). */
export interface PdfLayout {
  cssWidth: number;
  cssHeight: number;
  pages: readonly PdfPage[];
  title?: string;
  landscape?: boolean;
}

/** تذييل التقرير الأخير (التواقيع) بنقاط CSS من أعلى الصورة: أعلاه، وأعلى الحدّ الذي قبله، آخر صفٍّ أو قسمٍ أو سطر سند (يصحبه إلى صفحته). */
export interface PdfFoot {
  top: number;
  lastRow: number;
}

/** جدولٌ في الصورة بنقاط CSS من أعلاها: صفّ أسماء أعمدته (thead) من أعلاه إلى أسفله، وأسفل الجدول كلّه. */
export interface PdfTable {
  headTop: number;
  headBottom: number;
  bottom: number;
}

/** مقياس الصورة على الورقة: نقطة PDF لكلّ نقطة CSS، فعرض الصورة كلّه في عرض الورقة بين الحاشيتين. */
export const pdfScale = (cssWidth: number, landscape = cssWidth >= LANDSCAPE_WIDTH): number => (sheet(landscape).width - 2 * A4.margin) / cssWidth;

/** ما تسعه الصفحة الواحدة من ارتفاع الصفحة المصوَّرة بنقاط CSS. */
export const pageCapacity = (cssWidth: number, landscape = cssWidth >= LANDSCAPE_WIDTH): number =>
  (sheet(landscape).height - 2 * A4.margin) / pdfScale(cssWidth, landscape);

/**
 * شرائح الصفحات: من أعلى الصورة إلى أسفلها، كلّ صفحة تنتهي عند أبعد حدٍّ مسموح (breaks: أسفل كلّ صفّ وكلّ قسم بنقاط CSS من أعلى الصورة) لا يتجاوز
 * سعتها؛ وإن لم يقع حدٌّ فيها (عنصرٌ أطول من صفحة) تُقطع عند سعتها. وصفحةٌ تبدأ داخل جسم جدول يُكرَّر فوقها صفّ أسماء أعمدته (كرأس الجدول المطبوع، رسالة
 * الزبون 2026-11-26: «بالاعلى الاسماء الدالة»)، فتسعتها أقلّ بارتفاعه. والأخيرة حتى آخر الصورة.
 * وتذييل التقرير (foot) لا يكون وحده في صفحة: إن كانت الصفحة التالية لا شيء فيها قبل أعلاه، تنتهي هذه عند أعلى آخر صفٍّ قبله (أبعد حدٍّ لا يتجاوزه)
 * فيصحبه ذاك الصفّ، ما دام ما بعده يسع صفحةً (بصفّ الأسماء المكرَّر إن بدأت داخل جدول) وما يُنقل لا يزيد على نصف صفحة (لا تُفرَغ الصفحة لأجله).
 * وما بعد end (حاشية الصورة السفلى وإطارها: لا حبر فيها) لا يفتح صفحة: إن وسعت الصفحةُ ما قبله انتهت عند سعتها (مراجعة المرحلة ٢ F3: سندٌ بثمانية بنود
 * خرجت صفحته الثانية حاشيةً بيضاء وحدها).
 */
export function paginate(
  breaks: readonly number[],
  total: number,
  capacity: number,
  tables: readonly PdfTable[] = [],
  foot: PdfFoot | null = null,
  end: number = total,
): PdfPage[] {
  if (!(total > 0) || !(capacity > 0)) return [{ from: 0, to: Math.max(total, 0), head: null }];
  const ink = Math.min(total, end);
  const sorted = [...new Set(breaks.filter((at) => at > 0 && at < total))].sort((a, b) => a - b);
  const pages: PdfPage[] = [];
  let start = 0;
  let head: readonly [number, number] | null = null;
  // صفّ الأسماء المكرَّر فوق صفحةٍ تبدأ عند at: صفّ جدولٍ يقع at داخل جسمه، ما لم يزد على نصف الصفحة (رأسٌ غير معقول لا يمنع التقدّم: يُرسم بارتفاعه
  // كلّه فوق الشريحة، فلو كُرّر لضاق ما تحته أو خرج عن الورقة، مراجعة 2026-11-27).
  const repeatAt = (at: number): readonly [number, number] | null => {
    const inside = tables.find((table) => at > table.headBottom + 0.5 && at < table.bottom - 0.5);
    return inside && inside.headBottom - inside.headTop <= capacity / 2 ? [inside.headTop, inside.headBottom] : null;
  };
  for (;;) {
    const room = capacity - (head ? head[1] - head[0] : 0);
    // نصف نقطة سماحٌ للتقريب: صفحة ارتفاعها سعة الورقة بالضبط لا تُقسم.
    if (ink - start <= room + 0.5) {
      pages.push({ from: start, to: Math.min(total, Math.max(ink, start + room)), head });
      return pages;
    }
    const limit = start + room;
    let cut = -1;
    for (const at of sorted) if (at > start + 1 && at <= limit) cut = at;
    if (cut < 0) cut = limit;
    // التالية لا شيء فيها قبل التذييل (لا حدّ بعد القطع حتى أعلاه): تنتهي هذه عند أعلى آخر صفٍّ قبله إن وسع ما بعده صفحةً ولم يزد المنقول على نصفها.
    if (foot && cut <= foot.top + 0.5 && !sorted.some((at) => at > cut + 0.5 && at <= foot.top + 0.5)) {
      let back = -1;
      for (const at of sorted) if (at > start + 1 && at <= foot.lastRow + 0.5) back = at;
      const over = back > 0 ? repeatAt(back) : null;
      if (back > 0 && cut - back <= capacity / 2 && ink - back <= capacity - (over ? over[1] - over[0] : 0) + 0.5) cut = back;
    }
    pages.push({ from: start, to: cut, head });
    head = repeatAt(cut);
    start = cut;
  }
}

/** أبعاد صورة JPEG من مقطع SOF فيها (الأساسيّ والتدريجيّ وما سواهما من SOFn)، أو null لما ليس JPEG. */
export function jpegSize(bytes: Uint8Array): { width: number; height: number } | null {
  const byte = (index: number): number => bytes[index] ?? 0;
  if (bytes.length < 4 || byte(0) !== 0xff || byte(1) !== 0xd8) return null;
  let at = 2;
  while (at + 3 < bytes.length) {
    if (byte(at) !== 0xff) return null;
    const marker = byte(at + 1);
    // حشوٌ بين المقاطع (0xFF مكرّراً).
    if (marker === 0xff) {
      at += 1;
      continue;
    }
    // مقاطع بلا طول (RSTn وTEM).
    if ((marker >= 0xd0 && marker <= 0xd7) || marker === 0x01) {
      at += 2;
      continue;
    }
    const length = (byte(at + 2) << 8) | byte(at + 3);
    if (length < 2) return null;
    const sof = marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc;
    if (sof) {
      if (at + 8 >= bytes.length) return null;
      const height = (byte(at + 5) << 8) | byte(at + 6);
      const width = (byte(at + 7) << 8) | byte(at + 8);
      return width > 0 && height > 0 ? { width, height } : null;
    }
    // بداية بيانات الصورة قبل أيّ SOF: ليس JPEG صالحاً.
    if (marker === 0xda) return null;
    at += 2 + length;
  }
  return null;
}

/** رقم في محتوى الصفحة: بمرتبتين على الأكثر وبلا صيغة أُسّية (القيم هنا إحداثيات ورقة، بين −100,000 و100,000). */
function num(value: number): string {
  const rounded = Math.round(value * 100) / 100;
  return String(Object.is(rounded, -0) ? 0 : rounded);
}

/** العنوان نصّاً ست عشريّاً UTF-16BE بعلامة BOM. */
function utf16Hex(text: string): string {
  let hex = 'FEFF';
  for (let index = 0; index < text.length; index += 1) hex += text.charCodeAt(index).toString(16).padStart(4, '0').toUpperCase();
  return `<${hex}>`;
}

const ascii = (text: string): Uint8Array => {
  const out = new Uint8Array(text.length);
  for (let index = 0; index < text.length; index += 1) out[index] = text.charCodeAt(index) & 0x7f;
  return out;
};

/** الملفّ من صورة الصفحة كلّها (imagesPdf بصورة واحدة). */
export const imagePdf = (image: PdfImage, layout: PdfLayout): Uint8Array => imagesPdf([image], layout);

/**
 * الملفّ نفسه: الفهرس والصفحات والمعلومات والصور (DCTDecode، فبيانات JPEG كما هي)، ثمّ لكلّ صفحة كائنها ومحتواها، ثمّ جدول الإحالات بمواضع
 * الكائنات بالبايت. كلّ صفحة: صفّ أسماء الأعمدة المكرَّر إن وُجد ثمّ شريحتها تحته، وكلٌّ منهما قصٌّ بمستطيله بين الحاشيتين ثمّ الصورة التي تحويه
 * (الصفحة كلّها، أو قطعتها في التقرير الطويل) بعرض الورقة مزاحةً حتى يقع أعلى ما يُقصّ منها على أعلى مستطيله. وبصورة واحدة كما كان حرفاً.
 */
export function imagesPdf(images: readonly PdfImage[], layout: PdfLayout): Uint8Array {
  const landscape = layout.landscape ?? layout.cssWidth >= LANDSCAPE_WIDTH;
  const paper = sheet(landscape);
  const scale = pdfScale(layout.cssWidth, landscape);
  const drawnWidth = layout.cssWidth * scale;
  const top = paper.height - A4.margin;
  const pages: readonly PdfPage[] = layout.pages.length ? layout.pages : [{ from: 0, to: layout.cssHeight, head: null }];
  // أوّل كائن صفحة بعد كائنات الصور (4، 5، …).
  const first = 4 + images.length;
  /** رقم الصورة التي تحوي الشريحة [from، to] (نصف نقطة سماحٌ للتقريب)؛ ولا صورة تحويها خطأٌ لا صفحةٌ ناقصة. */
  const holder = (from: number, to: number): number => {
    const index = images.findIndex((image) => (image.from ?? 0) <= from + 0.5 && to <= (image.to ?? layout.cssHeight) + 0.5);
    if (index < 0) throw new Error('pdf_slice_uncovered');
    return index;
  };
  const chunks: Uint8Array[] = [];
  const offsets: number[] = [];
  let size = 0;
  const push = (part: Uint8Array) => {
    chunks.push(part);
    size += part.length;
  };
  const text = (value: string) => push(ascii(value));
  const object = (id: number, body: string) => {
    offsets[id] = size;
    text(`${id} 0 obj\n${body}\nendobj\n`);
  };
  const stream = (id: number, dictionary: string, data: Uint8Array) => {
    offsets[id] = size;
    text(`${id} 0 obj\n<< ${dictionary} /Length ${data.length} >>\nstream\n`);
    push(data);
    text('\nendstream\nendobj\n');
  };
  /** يرسم من الصورة index الشريحة [from، to] بنقاط CSS ويضع أعلاها على الارتفاع at من أسفل الورقة (بالنقاط). */
  const slice = (from: number, to: number, at: number, index: number): string[] => {
    const image = images[index];
    const imageTop = image?.from ?? 0;
    const drawnHeight = ((image?.to ?? layout.cssHeight) - imageTop) * scale;
    const height = (to - from) * scale;
    return [
      'q',
      `${num(A4.margin)} ${num(at - height)} ${num(drawnWidth)} ${num(height)} re W n`,
      `${num(drawnWidth)} 0 0 ${num(drawnHeight)} ${num(A4.margin)} ${num(at + (from - imageTop) * scale - drawnHeight)} cm`,
      `/Im${index} Do`,
      'Q',
    ];
  };

  // الرأس، وسطر تعليق ببايتات فوق 127 يقول للبرامج إنّ الملفّ ثنائيّ.
  text('%PDF-1.4\n');
  push(new Uint8Array([0x25, 0xe2, 0xe3, 0xcf, 0xd3, 0x0a]));
  const pageIds = pages.map((_, index) => first + index * 2);
  object(1, '<< /Type /Catalog /Pages 2 0 R >>');
  object(2, `<< /Type /Pages /Kids [${pageIds.map((id) => `${id} 0 R`).join(' ')}] /Count ${pages.length} >>`);
  object(3, `<< /Producer (poultry-saas)${layout.title ? ` /Title ${utf16Hex(layout.title)}` : ''} >>`);
  images.forEach((image, index) =>
    stream(4 + index, `/Type /XObject /Subtype /Image /Width ${image.pixelWidth} /Height ${image.pixelHeight} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode`, image.bytes),
  );
  pages.forEach((page, index) => {
    const pageId = first + index * 2;
    const headHeight = page.head ? (page.head[1] - page.head[0]) * scale : 0;
    const head = page.head ? holder(page.head[0], page.head[1]) : -1;
    const body = holder(page.from, page.to);
    const content = [...(page.head ? slice(page.head[0], page.head[1], top, head) : []), ...slice(page.from, page.to, top - headHeight, body)].join('\n');
    // الصور التي ترسمها الصفحة وحدها في مواردها.
    const used = [...new Set([head, body].filter((at) => at >= 0))].sort((a, b) => a - b);
    const resources = used.map((at) => `/Im${at} ${4 + at} 0 R`).join(' ');
    object(pageId, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${num(paper.width)} ${num(paper.height)}] /Resources << /XObject << ${resources} >> >> /Contents ${pageId + 1} 0 R >>`);
    stream(pageId + 1, '', ascii(content));
  });
  const count = first + pages.length * 2;
  const xref = size;
  const entries = ['0000000000 65535 f \n'];
  for (let id = 1; id < count; id += 1) entries.push(`${String(offsets[id]).padStart(10, '0')} 00000 n \n`);
  text(`xref\n0 ${count}\n${entries.join('')}trailer\n<< /Size ${count} /Root 1 0 R /Info 3 0 R >>\nstartxref\n${xref}\n%%EOF\n`);

  const out = new Uint8Array(size);
  let at = 0;
  for (const part of chunks) {
    out.set(part, at);
    at += part.length;
  }
  return out;
}
