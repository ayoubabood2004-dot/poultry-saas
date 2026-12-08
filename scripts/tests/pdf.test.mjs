// ملفّ PDF من صورة التقرير (src/lib/pdf.ts، رسالة الزبون 2026-11-26: «الرصيد اليومي… لازم يروح على شكل بي دي اف»): المصدر الحقيقي محزوماً.
// P شرائح الصفحات: كلّ صفحة تنتهي عند أبعد حدّ صفّ في سعتها، وعنصرٌ أطول من صفحة يُقطع عند سعتها، وصفحةٌ تبدأ داخل جسم جدول يُكرَّر فوقها صفّ أسماء
// أعمدته فتسعتها أقلّ بارتفاعه، ولا تكرار بعد آخر الجدول؛ J أبعاد JPEG من مقطع SOF (الأساسيّ والتدريجيّ) وnull لما سواه؛ F بنية الملفّ: الرأس والتذييل،
// وجدول الإحالات يشير إلى كلّ كائن بالبايت، والصفحات بعددها، والعنوان UTF-16BE، والصورة كما هي، ومحتوى الصفحة بالأرقام المحسوبة (قصٌّ ثمّ الصورة مزاحةً)
// وصفّ الأسماء المكرَّر فوق الشريحة. (فُتح الملفّ الناتج من البناء الحقيقي بـpoppler — pdfinfo وpdftoppm — صفحاتٍ A4 صحيحة؛ هنا البنية بلا قارئ خارجيّ.)
import { createHash } from 'node:crypto';
import { loadSrc } from './load-src.mjs';

// JPEG حقيقيّ بثلاث نقاط عرضاً وأربع ارتفاعاً: أساسيّ (SOF0) وتدريجيّ (SOF2)، من Pillow.
const BASELINE =
  '/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAYEBQYFBAYGBQYHBwYIChAKCgkJChQODwwQFxQYGBcUFhYaHSUfGhsjHBYWICwgIyYnKSopGR8tMC0oMCUoKSj/2wBDAQcHBwoIChMKChMoGhYaKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCj/wAARCAAEAAMDASIAAhEBAxEB/8QAHwAAAQUBAQEBAQEAAAAAAAAAAAECAwQFBgcICQoL/8QAtRAAAgEDAwIEAwUFBAQAAAF9AQIDAAQRBRIhMUEGE1FhByJxFDKBkaEII0KxwRVS0fAkM2JyggkKFhcYGRolJicoKSo0NTY3ODk6Q0RFRkdISUpTVFVWV1hZWmNkZWZnaGlqc3R1dnd4eXqDhIWGh4iJipKTlJWWl5iZmqKjpKWmp6ipqrKztLW2t7i5usLDxMXGx8jJytLT1NXW19jZ2uHi4+Tl5ufo6erx8vP09fb3+Pn6/8QAHwEAAwEBAQEBAQEBAQAAAAAAAAECAwQFBgcICQoL/8QAtREAAgECBAQDBAcFBAQAAQJ3AAECAxEEBSExBhJBUQdhcRMiMoEIFEKRobHBCSMzUvAVYnLRChYkNOEl8RcYGRomJygpKjU2Nzg5OkNERUZHSElKU1RVVldYWVpjZGVmZ2hpanN0dXZ3eHl6goOEhYaHiImKkpOUlZaXmJmaoqOkpaanqKmqsrO0tba3uLm6wsPExcbHyMnK0tPU1dbX2Nna4uPk5ebn6Onq8vP09fb3+Pn6/9oADAMBAAIRAxEAPwD6pooooA//2Q==';
const PROGRESSIVE =
  '/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAYEBQYFBAYGBQYHBwYIChAKCgkJChQODwwQFxQYGBcUFhYaHSUfGhsjHBYWICwgIyYnKSopGR8tMC0oMCUoKSj/2wBDAQcHBwoIChMKChMoGhYaKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCj/wgARCAAEAAMDASIAAhEBAxEB/8QAFQABAQAAAAAAAAAAAAAAAAAAAAf/xAAUAQEAAAAAAAAAAAAAAAAAAAAA/9oADAMBAAIQAxAAAAGqA//EABQQAQAAAAAAAAAAAAAAAAAAAAD/2gAIAQEAAQUCf//EABQRAQAAAAAAAAAAAAAAAAAAAAD/2gAIAQMBAT8Bf//EABQRAQAAAAAAAAAAAAAAAAAAAAD/2gAIAQIBAT8Bf//EABQQAQAAAAAAAAAAAAAAAAAAAAD/2gAIAQEABj8Cf//EABQQAQAAAAAAAAAAAAAAAAAAAAD/2gAIAQEAAT8hf//aAAwDAQACAAMAAAAQ8//EABQRAQAAAAAAAAAAAAAAAAAAAAD/2gAIAQMBAT8Qf//EABQRAQAAAAAAAAAAAAAAAAAAAAD/2gAIAQIBAT8Qf//EABQQAQAAAAAAAAAAAAAAAAAAAAD/2gAIAQEAAT8Qf//Z';
const bytesOf = (base64) => new Uint8Array(Buffer.from(base64, 'base64'));
/** الملفّ نصّاً بايتاً بايتاً (latin1): مواضع النصّ = مواضع البايتات. */
const latin = (bytes) => Buffer.from(bytes).toString('latin1');
const round2 = (value) => String(Math.round(value * 100) / 100);

export default async function (t) {
  const p = await loadSrc('src/lib/pdf.ts');

  // ── P: شرائح الصفحات ──────────────────────────────────────────────────────────────────────────────────────────
  const page = (from, to, head = null) => ({ from, to, head });
  t.same(p.paginate([100, 200], 500, 1000), [page(0, 500)], 'P1 ما يسعه ورق واحد صفحةٌ واحدة');
  t.same(p.paginate([], 1000.4, 1000), [page(0, 1000.4)], 'P1 ونصف نقطة فوق السعة للتقريب لا تفتح صفحة');
  const rows = Array.from({ length: 80 }, (_, index) => 25 + index * 30);
  t.same(
    p.paginate(rows, 2420, 1000),
    [page(0, 985), page(985, 1975), page(1975, 2420)],
    'P2 كلّ صفحة تنتهي عند أبعد حدّ صفّ لا يتجاوز سعتها (985 لا 1000، ثمّ 1975)، والأخيرة حتى آخر الصورة',
  );
  t.same(p.paginate([500, 1000], 1800, 1000), [page(0, 1000), page(1000, 1800)], 'P2 حدٌّ على السعة بالضبط مسموح (لا يُرجَع إلى الحدّ قبله)');
  t.same(p.paginate([500], 2500, 1000), [page(0, 500), page(500, 1500), page(1500, 2500)], 'P3 بلا حدّ في الصفحة (عنصرٌ أطول منها): تُقطع عند سعتها');
  const table = { headTop: 100, headBottom: 130, bottom: 2410 };
  t.same(
    p.paginate(rows, 2420, 1000, [table]),
    [page(0, 985), page(985, 1945, [100, 130]), page(1945, 2420, [100, 130])],
    'P4 صفحةٌ تبدأ داخل جسم الجدول يُكرَّر فوقها صفّ أسماء أعمدته (100–130)، فتسعتها 970 (1945 لا 1975)',
  );
  t.same(
    p.paginate([400, 960, 1300], 1500, 1000, [{ headTop: 100, headBottom: 130, bottom: 960 }]),
    [page(0, 960), page(960, 1500)],
    'P5 قطعٌ على آخر الجدول بالضبط: الصفحة التالية بلا صفّ مكرَّر',
  );
  t.same(
    p.paginate([], 3000, 1000, [{ headTop: 0, headBottom: 900, bottom: 3000 }]),
    [page(0, 1000), page(1000, 2000), page(2000, 3000)],
    'P6 صفّ أسماء أعمدة أطول من نصف الصفحة لا يُكرَّر: يُرسم بارتفاعه كلّه، فلو كُرّر لخرج ما تحته عن الورقة (مراجعة 2026-11-27)',
  );
  t.same(
    p.paginate([], 2000, 1000, [{ headTop: 0, headBottom: 500, bottom: 2000 }]),
    [page(0, 1000), page(1000, 1500, [0, 500]), page(1500, 2000, [0, 500])],
    'P6 ونصف الصفحة بالضبط يُكرَّر، وما تحته نصفها الآخر',
  );
  {
    const capacity = p.pageCapacity(720);
    const pages = p.paginate([], 4000, capacity, [{ headTop: 0, headBottom: 600, bottom: 4000 }]);
    t.ok(
      pages.length > 1 && pages.every((one) => (one.head ? one.head[1] - one.head[0] : 0) + (one.to - one.from) <= capacity + 0.5),
      'P6 كلّ صفحة: الصفّ المكرَّر وشريحتها معاً داخل سعة الورقة (رأس 600 نقطة في سعة 1,049.7)',
    );
  }
  t.same([p.paginate([], 0, 1000), p.paginate([5], 10, 0)], [[page(0, 0)], [page(0, 10)]], 'P7 ارتفاع أو سعة غير صالحين: صفحة واحدة بلا حلقة');
  t.ok(Math.abs(p.pageCapacity(720) - (841.89 - 2 * 28.35) / ((595.28 - 2 * 28.35) / 720)) < 1e-9, 'P8 سعة الصفحة بنقاط CSS: ارتفاع ما بين الحاشيتين ÷ المقياس');

  // P9 تذييل التقرير (التواقيع) لا يكون وحده في آخر صفحة (التكامل 2026-12-08: بالخطّ الأكبر صار ملفّ الرصيد اليوميّ بأربعين مادّة ثلاث صفحات ثالثتها
  // التواقيع وحدها): صفوف بمئة نقطة إلى 1,000، والتذييل من 1,010 إلى 1,100، والسعة 1,005.
  const rows100 = [100, 200, 300, 400, 500, 600, 700, 800, 900, 1000];
  const foot = { top: 1010, lastRow: 900 };
  t.same(
    [p.paginate([...rows100, 1100], 1100, 1005), p.paginate([...rows100, 1100], 1100, 1005, [], null)],
    [[page(0, 1000), page(1000, 1100)], [page(0, 1000), page(1000, 1100)]],
    'P9 بلا تذييل يُعطى: كما كان (أبعد حدٍّ في السعة)',
  );
  t.same(p.paginate([...rows100, 1100], 1100, 1005, [], foot), [page(0, 900), page(900, 1100)], 'P9 التذييل وحده في التالية: تنتهي هذه عند أعلى آخر صفٍّ فيصحبه');
  t.same(
    p.paginate([...rows100, 1100], 1100, 1005, [{ headTop: 0, headBottom: 50, bottom: 1000 }], foot),
    [page(0, 900), page(900, 1100, [0, 50])],
    'P9 والقطع الجديد داخل جدول: التالية بصفّ الأسماء المكرَّر وتسعه مع الصفّ والتذييل',
  );
  t.same(
    p.paginate([...rows100, 2000], 2000, 1005, [], foot),
    [page(0, 1000), page(1000, 2000)],
    'P9 لا يُنقل الصفّ إن لم يسع ما بعده صفحةً (تذييلٌ بطول 990): يبقى كما كان',
  );
  t.same(
    p.paginate([100, 1000, 1100], 1100, 1005, [], { top: 1010, lastRow: 100 }),
    [page(0, 1000), page(1000, 1100)],
    'P9 ولا يُنقل ما يزيد على نصف صفحة (صفٌّ بطول 900): لا تُفرَغ الصفحة لأجل التذييل',
  );
  t.same(
    p.paginate([...rows100, 1050, 1150], 1150, 1005, [], { top: 1060, lastRow: 1000 }),
    [page(0, 1000), page(1000, 1150)],
    'P9 وصفٌّ بين القطع والتذييل: ليس وحده فلا تغيير',
  );

  // P10 حاشية الصورة السفلى (بعد end: لا حبر فيها) لا تفتح صفحة وحدها (مراجعة المرحلة ٢ F3: سندٌ بثمانية بنود صفحته الثانية حاشيةٌ بيضاء): ما قبلها
  // يسعه الورق فصفحةٌ واحدة حتى سعتها؛ وما لا يسعه يُقسم كما كان والأخيرة حتى آخر الصورة.
  t.same(
    [p.paginate([100, 700], 728, 715.8, [], null, 700), p.paginate([100, 700], 728, 800, [], null, 700), p.paginate([400, 900], 1028, 715.8, [], null, 1000)],
    [[page(0, 715.8)], [page(0, 728)], [page(0, 400), page(400, 1028)]],
    'P10 الحاشية بعد آخر حبر (700 من 728) لا تفتح صفحة في سعة 715.8 (لا [0–700، 700–728])، وفي سعة 800 الصورة كلّها، وما لا يسعه الورق كما كان',
  );
  t.same(
    p.paginate([...rows100.slice(0, 9), 1800], 1830, 1005, [], { top: 950, lastRow: 800 }, 1800),
    [page(0, 800), page(800, 1805)],
    'P10 والتذييل (950–1800) يصحبه آخر صفّ ما دام ما قبل الحاشية يسع صفحةً (1000 من 800)، ولو زادت الصورة بحاشيتها (1030)',
  );

  // ── J: أبعاد JPEG ─────────────────────────────────────────────────────────────────────────────────────────────
  t.same([p.jpegSize(bytesOf(BASELINE)), p.jpegSize(bytesOf(PROGRESSIVE))], [{ width: 3, height: 4 }, { width: 3, height: 4 }], 'J1 الأساسيّ والتدريجيّ: العرض 3 والارتفاع 4 من مقطع SOF');
  const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  const cut = bytesOf(BASELINE).slice(0, 150);
  t.same([p.jpegSize(png), p.jpegSize(cut), p.jpegSize(new Uint8Array([0xff, 0xd8]))], [null, null, null], 'J2 ليس JPEG، أو مقطوع قبل SOF: null');

  // ── F: بنية الملفّ ────────────────────────────────────────────────────────────────────────────────────────────
  const jpeg = bytesOf(BASELINE);
  const pages = [page(0, 970), page(970, 1930, [100, 130])];
  const pdf = p.imagePdf({ bytes: jpeg, pixelWidth: 1440, pixelHeight: 3860 }, { cssWidth: 720, cssHeight: 1930, pages, title: 'الرصيد اليومي' });
  const text = latin(pdf);
  t.same([text.startsWith('%PDF-1.4\n'), text.endsWith('%%EOF\n'), pdf[9], pdf[10]], [true, true, 0x25, 0xe2], 'F1 الرأس %PDF-1.4 وسطر التعليق الثنائيّ، والتذييل %%EOF');
  const startxref = Number(/startxref\n(\d+)\n%%EOF\n$/u.exec(text)?.[1]);
  const xref = text.slice(startxref);
  const count = Number(/^xref\n0 (\d+)\n/u.exec(xref)?.[1]);
  const offsets = [...xref.matchAll(/^(\d{10}) 00000 n \n/gmu)].map((match) => Number(match[1]));
  t.same([xref.startsWith('xref\n0 9\n0000000000 65535 f \n'), count, offsets.length], [true, 9, 8], 'F2 جدول الإحالات بتسعة كائنات (الفهرس والصفحات والمعلومات والصورة وصفحتان بمحتواهما)، كلّ سطر عشرون بايتاً');
  t.same(
    offsets.map((offset, index) => text.startsWith(`${index + 1} 0 obj\n`, offset)),
    Array(8).fill(true),
    'F2 كلّ موضع في جدول الإحالات يقع على «N 0 obj» بالبايت',
  );
  t.ok(/\/Trailer|trailer\n<< \/Size 9 \/Root 1 0 R \/Info 3 0 R >>/u.test(text), 'F2 الخاتمة بالعدد والفهرس والمعلومات');
  t.ok(text.includes('<< /Type /Pages /Kids [5 0 R 7 0 R] /Count 2 >>'), 'F3 الصفحات بعددها');
  const hex = `FEFF${[...'الرصيد اليومي'].map((ch) => ch.charCodeAt(0).toString(16).padStart(4, '0').toUpperCase()).join('')}`;
  t.ok(text.includes(`/Title <${hex}>`), 'F4 العنوان UTF-16BE ست عشريّاً بعلامة BOM');
  const imageAt = text.indexOf('4 0 obj\n');
  const imageHead = `4 0 obj\n<< /Type /XObject /Subtype /Image /Width 1440 /Height 3860 /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpeg.length} >>\nstream\n`;
  t.same(
    [text.startsWith(imageHead, imageAt), Buffer.from(pdf.slice(imageAt + imageHead.length, imageAt + imageHead.length + jpeg.length)).equals(Buffer.from(jpeg)), text.startsWith('\nendstream\nendobj\n', imageAt + imageHead.length + jpeg.length)],
    [true, true, true],
    'F5 الصورة كائنٌ واحد بأبعادها بالنقاط الضوئية وDCTDecode، وبياناتها كما هي حرفاً بطولها',
  );
  const scale = (595.28 - 2 * 28.35) / 720;
  const width = 720 * scale;
  const height = 1930 * scale;
  const top = 841.89 - 28.35;
  const block = (from, to, at) => ['q', `${round2(28.35)} ${round2(at - (to - from) * scale)} ${round2(width)} ${round2((to - from) * scale)} re W n`, `${round2(width)} 0 0 ${round2(height)} ${round2(28.35)} ${round2(at + from * scale - height)} cm`, '/Im0 Do', 'Q'];
  const contentOf = (id) => /stream\n([\s\S]*?)\nendstream/u.exec(text.slice(offsets[id - 1]))?.[1];
  t.same(contentOf(6), block(0, 970, top).join('\n'), 'F6 الصفحة الأولى: قصٌّ بمستطيل شريحتها تحت الحاشية العليا، ثمّ الصورة كلّها بعرض الورقة مزاحةً حتى أعلى الشريحة');
  t.same(
    contentOf(8),
    [...block(100, 130, top), ...block(970, 1930, top - 30 * scale)].join('\n'),
    'F7 الصفحة الثانية: صفّ أسماء الأعمدة (100–130) أعلاها، ثمّ شريحتها تحته مباشرةً',
  );
  t.ok(text.includes('/MediaBox [0 0 595.28 841.89]') && text.includes('/Resources << /XObject << /Im0 4 0 R >> >> /Contents 6 0 R'), 'F8 كلّ صفحة A4 تشير إلى الصورة الواحدة وإلى محتواها');
  const untitled = latin(p.imagePdf({ bytes: jpeg, pixelWidth: 3, pixelHeight: 4 }, { cssWidth: 720, cssHeight: 960, pages: [] }));
  t.same([untitled.includes('/Title'), untitled.includes('/Count 1 >>')], [false, true], 'F9 بلا عنوان ولا شرائح: بلا /Title وصفحة واحدة للصورة كلّها');
  // ── L: الورقة الأفقيّة (عقد المرحلة ٢ «ت»: جدولٌ أعرض من A4 قائماً يُصدَّر على A4 بالعرض) ──────────────────────────────────────────────
  // L1 القائمة كما كانت حرفاً: بصمة أربعة ملفّات (720 بشرائح وبلاها، و560 عرض السند، و1,049 أعرض عرضٍ قائم) كما صنعها pdf.ts قبل الأفقيّة (813f8b9).
  const portrait = [
    [{ bytes: jpeg, pixelWidth: 1440, pixelHeight: 3860 }, { cssWidth: 720, cssHeight: 1930, pages, title: 'الرصيد اليومي' }],
    [{ bytes: jpeg, pixelWidth: 3, pixelHeight: 4 }, { cssWidth: 720, cssHeight: 960, pages: [] }],
    [{ bytes: jpeg, pixelWidth: 1120, pixelHeight: 1500 }, { cssWidth: 560, cssHeight: 750, pages: [page(0, 750)], title: 'سند قبض' }],
    [{ bytes: jpeg, pixelWidth: 2098, pixelHeight: 3000 }, { cssWidth: 1049, cssHeight: 1500, pages: [page(0, 1200), page(1200, 1500, [40, 70])], title: 'أعرض قائمة' }],
  ];
  const digest = createHash('sha256');
  for (const [image, layout] of portrait) digest.update(p.imagePdf(image, layout));
  t.eq(digest.digest('hex'), '052cd42ff5f5d6a07eb6b6e4dee7becab5512a3099386ec72522dd5f57745421', 'L1 الورقة القائمة (دون 1,050) بايتاتها كما قبل الأفقيّة حرفاً');
  const across = (841.89 - 2 * 28.35) / 1050;
  t.same(
    [p.LANDSCAPE_WIDTH, Math.abs(p.pdfScale(1050) - across) < 1e-12, Math.abs(p.pageCapacity(1050) - (595.28 - 2 * 28.35) / across) < 1e-9, p.pdfScale(1049) === (595.28 - 2 * 28.35) / 1049],
    [1050, true, true, true],
    'L2 من عرض 1,050: المقياس عرض A4 بالعرض بين الحاشيتين ÷ العرض، والسعة ارتفاعها ÷ المقياس؛ وما دونه قائمٌ',
  );
  const wide = latin(p.imagePdf({ bytes: jpeg, pixelWidth: 2100, pixelHeight: 1400 }, { cssWidth: 1050, cssHeight: 700, pages: [page(0, 700)], title: 'جدول عريض' }));
  const wideOffsets = [...wide.slice(Number(/startxref\n(\d+)\n%%EOF\n$/u.exec(wide)?.[1])).matchAll(/^(\d{10}) 00000 n \n/gmu)].map((match) => Number(match[1]));
  const wideContent = /stream\n([\s\S]*?)\nendstream/u.exec(wide.slice(wideOffsets[5]))?.[1];
  const wideWidth = 1050 * across;
  const wideHeight = 700 * across;
  const wideTop = 595.28 - 28.35;
  t.same(
    [
      wide.includes('/MediaBox [0 0 841.89 595.28]'),
      wide.includes('/MediaBox [0 0 595.28 841.89]'),
      wideContent,
    ],
    [
      true,
      false,
      ['q', `${round2(28.35)} ${round2(wideTop - wideHeight)} ${round2(wideWidth)} ${round2(wideHeight)} re W n`, `${round2(wideWidth)} 0 0 ${round2(wideHeight)} ${round2(28.35)} ${round2(wideTop - wideHeight)} cm`, '/Im0 Do', 'Q'].join('\n'),
    ],
    'L3 عرض 1,050: الصفحة A4 بالعرض (841.89 × 595.28)، والصورة بعرضها بين الحاشيتين تحت الحاشية العليا للورقة الأفقيّة',
  );
  const forced = [
    latin(p.imagePdf({ bytes: jpeg, pixelWidth: 3, pixelHeight: 4 }, { cssWidth: 1050, cssHeight: 1400, pages: [], landscape: false })),
    latin(p.imagePdf({ bytes: jpeg, pixelWidth: 3, pixelHeight: 4 }, { cssWidth: 720, cssHeight: 960, pages: [], landscape: true })),
  ];
  t.same(
    forced.map((one) => [one.includes('/MediaBox [0 0 595.28 841.89]'), one.includes('/MediaBox [0 0 841.89 595.28]')]),
    [
      [true, false],
      [false, true],
    ],
    'L4 landscape صريحاً يغلب العرض: قائمةٌ بعرض 1,050، وأفقيّةٌ بعرض 720',
  );
  t.ok(!/[eE][+-]?\d/u.test(text.slice(text.indexOf('5 0 obj'), startxref).replace(/\/Type|\/Page|\/Parent|\/Resources|\/XObject|\/Contents|endobj|endstream|stream/gu, '')), 'F10 لا صيغة أُسّية في أرقام الصفحات (PDF لا يقرؤها)');

  // ── M: الملفّ قطعاً (مراجعة المرحلة ٢ X1: التقرير الأطول من حدّ نقاط اللوحة يُرسم قطعاً بالمقياس 1، reportPdf) ────────────────────────────────
  {
    const pieces = [
      { bytes: jpeg, pixelWidth: 720, pixelHeight: 970, from: 0, to: 970 },
      { bytes: jpeg, pixelWidth: 720, pixelHeight: 960, from: 970, to: 1930 },
    ];
    const out = latin(p.imagesPdf(pieces, { cssWidth: 720, cssHeight: 1930, pages, title: 'الرصيد اليومي' }));
    const table = out.slice(Number(/startxref\n(\d+)\n%%EOF\n$/u.exec(out)?.[1]));
    const where = [...table.matchAll(/^(\d{10}) 00000 n \n/gmu)].map((match) => Number(match[1]));
    const contentAt = (id) => /stream\n([\s\S]*?)\nendstream/u.exec(out.slice(where[id - 1]))?.[1];
    /** شريحة [from، to] من القطعة index (image) أعلاها على at: القصّ ثمّ القطعة بارتفاعها مزاحةً بأعلاها. */
    const piece = (from, to, at, index, image) => [
      'q',
      `${round2(28.35)} ${round2(at - (to - from) * scale)} ${round2(width)} ${round2((to - from) * scale)} re W n`,
      `${round2(width)} 0 0 ${round2((image.to - image.from) * scale)} ${round2(28.35)} ${round2(at + (from - image.from) * scale - (image.to - image.from) * scale)} cm`,
      `/Im${index} Do`,
      'Q',
    ];
    t.same(
      [
        table.startsWith('xref\n0 10\n'),
        where.length === 9 && where.every((offset, index) => out.startsWith(`${index + 1} 0 obj\n`, offset)),
        out.includes('<< /Type /Pages /Kids [6 0 R 8 0 R] /Count 2 >>'),
        out.includes('4 0 obj\n<< /Type /XObject /Subtype /Image /Width 720 /Height 970 '),
        out.includes('5 0 obj\n<< /Type /XObject /Subtype /Image /Width 720 /Height 960 '),
        out.includes('/Resources << /XObject << /Im0 4 0 R >> >> /Contents 7 0 R'),
        out.includes('/Resources << /XObject << /Im0 4 0 R /Im1 5 0 R >> >> /Contents 9 0 R'),
      ],
      [true, true, true, true, true, true, true],
      'M1 بقطعتين: كائن صورة لكلّ قطعة (4 و5) ثمّ الصفحات (6 و8)، وجدول إحالات بعشرة كائنات صحيح المواضع، وكلّ صفحة بالصور التي ترسمها وحدها',
    );
    t.same(
      [contentAt(7), contentAt(9)],
      [piece(0, 970, top, 0, pieces[0]).join('\n'), [...piece(100, 130, top, 0, pieces[0]), ...piece(970, 1930, top - 30 * scale, 1, pieces[1])].join('\n')],
      'M2 كلّ شريحة من القطعة التي تحويها مزاحةً بأعلاها: الأولى من الأولى، والثانية صفّ الأسماء من الأولى وشريحتها من الثانية',
    );
    let uncovered = null;
    try {
      p.imagesPdf([pieces[0]], { cssWidth: 720, cssHeight: 1930, pages });
    } catch (error) {
      uncovered = error.message;
    }
    t.eq(uncovered, 'pdf_slice_uncovered', 'M3 شريحةٌ لا تحويها قطعة خطأٌ لا صفحةٌ ناقصة');
    t.eq(
      latin(p.imagesPdf([{ bytes: jpeg, pixelWidth: 1440, pixelHeight: 3860 }], { cssWidth: 720, cssHeight: 1930, pages, title: 'الرصيد اليومي' })),
      text,
      'M4 صورةٌ واحدة بلا حدود: الملفّ كما كان حرفاً (imagePdf)',
    );
  }
}
