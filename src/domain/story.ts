import { countForm, fmtCounted, fmtDay, fmtInt, fmtMoney, fmtQty, fmtScaledCell, type CountedForms } from '../lib/format';
import { t } from '../lib/i18n';
import type { Day } from './dates';
import type { FlockKind } from './flocks';
import { FILS_PER_DINAR, MILLI_PER_UNIT, type Fils, type Milli } from './money';
import type { BaseUnit } from './units';

// «التقرير المكتوب» (ق في المرحلة ٢؛ كلمة المالك «ملف تقرير يسولف كل شيء» وجوابه «تقرير واحد لليوم أو الشهر»): ما جرى في يوم أو شهر جملاً كاملة
// بالفصحى، من أرقام قرّاء الخادم القائمين وحدها (StoryFacts تبنيها pages/reports/story/facts.ts من أجوبتهم). منطق صافٍ: بلا شبكة ولا حالة، والصفحة تعرض
// ما يرجع. والقواعد:
// • القسم يظهر حيث جرى شيء: قسم نوع القاعات (اللحم أو البيض) لنوعٍ كان له فوج قائم في يومٍ من المدّة وحده، وإن لم يكن لأيّ نوع فوجٌ فيها فجملةٌ واحدة
//   تقول ذلك، والمنشأة بلا أيّ فوج قطّ بلا قسم قاعات؛ والمخزن والمبيعات والمال حاضرة دائماً، وما لم يجرِ فيها يُقال بجملة.
// • الغائب ليس صفراً: قراءةٌ تعذّرت جملتها «تعذّرت قراءة …» ولا رقم؛ ويومٌ بلا جولة «لم تُسجَّل جولة» لا «لم ينفق شيء»؛ والغاز والكاز والتسويق غير
//   المسجَّلة لا تُذكر (لا «صفر»)، والغاز والكاز المكتوبان صفراً في كلّ يومٍ سُجّلا فيه «صفراً» (0043: يومٌ كُتب فيه صفر غيرُ يومٍ لم يُكتب فيه شيء).
// • المخزن (0043): النافدة مادّةٌ دخلت ثمّ نفدت، والشراء عدداً يوماً وشهراً (كلّ شراءٍ في مدّة تاريخه، بسعر وبلا سعر، وما أُكمل سعره من قبل)، ومبلغه في
//   الشهر من خلاصته، و«لم يُنتج المعمل» لمن له معمل؛ والمال بالتحويل بين الصناديق، والمبيعات بأكثرها بالكمية بين موادّ الوحدة الواحدة.
// • العدد بصيغته الفصيحة (طير واحد، طائران، 5 طيور، 35 طيراً، 100 طير)، والمعدود بعد حرف جرّ مجرور («في قاعتين»)، والضمير بعد المثنّى للمثنّى
//   («أكثرهما»، «منهما»)، والقائمة بأرقامها بين قوسين («قاعة 1 (5 كراتين)»)، والجمل اسمية حيث يتغيّر الإعراب
//   («وإنتاج البيض كارتون واحد» لا «وكان إنتاج البيض كارتون واحد»). والأرقام من منسّقات format.ts وحدها، والبيض بمنسّق الجولة والورقة نفسه (كارتون
//   وطبقة) يُمرَّر إلى buildStory فلا يجرّ المنطقُ حزمة شاشة.
// • المدّة الجارية تُقال بزمنها: «الآن» في تقرير اليوم الحاليّ و«اليوم» في الشهر الجاري، و«في آخر اليوم» و«في آخر الشهر» لما مضى.

export type StoryMode = 'day' | 'month';

/** قراءةٌ نجحت بقيمتها، أو تعذّرت (رفضٌ أو شبكة أو شكل): الغائب لا يُعرض صفراً أبداً. */
export type Read<T> = { ok: true; value: T } | { ok: false };

export const okRead = <T>(value: T): Read<T> => ({ ok: true, value });
export const NOT_READ: Read<never> = { ok: false };

/** قاعة باسمها وحقلها ورقمٍ لها (هلاكات، أو طيور سُكّنت، أو رصيد بيض بإشارته). */
export interface HallFigure {
  hall: string;
  site: string;
  value: number;
}

export interface HallRef {
  hall: string;
  site: string;
}

/** ما يُقرأ من أوراق القاعات (hall_sheet) لأفواج النوع في المدّة. */
export interface SheetFacts {
  /** هلاكات كلّ قاعة في المدّة (النافق والمستبعد القديم، كعمود الورقة)، لما فوق الصفر وحده. */
  deadByHall: readonly HallFigure[];
  /** مجموع قناني الغاز المسجّلة، أو null: لم يُسجَّل شيء. */
  gas: number | null;
  /** مجموع لترات الكاز المسجّلة، أو null. */
  kerosene: number | null;
  /** البيّاض: مجموع التسويق المسجَّل بالبيض، أو null. */
  eggsOut: number | null;
  /** البيّاض: رصيد البيض في آخر المدّة لكلّ فوج قائم فيه. */
  balances: readonly HallFigure[];
  /**
   * القاعات التي بقي فيها طير حيّ في آخر يوم المدّة (live_end > 0 في ورقتها): عدد أفواج اليوم (halls_history) يعدّ قاعة أُغلقت دورتها فيه وقاعة بيع كلّ
   * طيرها ولم تُغلق (مراجعة ق).
   */
  liveHalls: number;
}

/** أحداث المدّة من «منذ أن بدأنا» (halls_history.events). */
export interface EventFacts {
  placed: readonly HallFigure[];
  closed: readonly HallRef[];
  vaccines: readonly (HallRef & { name: string })[];
  /** وزن عيّنة: متوسّط الطير بأعشار الغرام. */
  weights: readonly (HallRef & { avgG: bigint })[];
  /** الوزن الصافي للمباع في المدّة (مجموع أحداث البيع). */
  soldKg: Milli;
}

/** نوعٌ من القاعات في المدّة (من halls_history، يوماً أو شهراً)، وما يُقرأ من أوراق قاعاته. */
export interface KindFacts {
  kind: FlockKind;
  /** أفواج قائمة في اليوم (في الشهر: أكبرها في يوم). */
  flocks: number;
  placed: number;
  /** دورات بدأت في المدّة، وأُغلقت فيها. */
  opened: number;
  closed: number;
  /** الحيّ في آخر المدّة. */
  liveEnd: number;
  /** النافق والمستبعد في الجولات المسجّلة. */
  dead: number;
  culled: number;
  /** الجولات المسجّلة والمنتظرة (في الشهر مجموع أيّامه). */
  rounds: number;
  roundsExpected: number;
  /** صافي العلف المرسل (تعريف 0036)، أو null: لا سطر علف في المدّة؛ وسطوره بلا وزن. */
  feedKg: Milli | null;
  feedUnweighed: number;
  sold: number;
  countDiff: number;
  /** البيّاض: null حين لا بيض مسجَّل؛ ونسبة الإنتاج بالمئات بمرتبتين. */
  eggsTotal: number | null;
  eggsBroken: number | null;
  hdep: bigint | null;
  events: EventFacts;
  sheets: Read<SheetFacts>;
}

export interface HallsFacts {
  /** للمنشأة فوجٌ قطّ (halls_history.kinds غير فارغة). */
  any: boolean;
  /** الأنواع التي كان لها فوج قائم في يوم من المدّة، اللاحم أوّلاً. */
  kinds: readonly KindFacts[];
  /**
   * كلّ قاعات جدول الحقل (flocks_overview) بحقولها، لتسمية القاعة بحقلها حين يتكرّر اسمها في حقل آخر ولو لم يُذكر ذاك في القسم (مراجعة ق)؛ فارغة إن
   * تعذّرت قراءته.
   */
  places: readonly HallRef[];
}

export interface StockLine {
  name: string;
  qty: Milli;
  unit: BaseUnit;
}

/** عدد الشراء والإنتاج للمدّة (story_counts، 0043). */
export interface StoreCounts {
  /**
   * الشراء المرحَّل بتاريخه في المدّة، كلّ شراءٍ مرّة في مدّة تاريخه وحده: بسعر مكتوب الآن وبلا سعر في سطرٍ منه (ومجموعهما count)؛ وما قُيّد إكمال سعره
   * أو تصحيحه في المدّة من شراءات قبلها عدداً وفرقاً (null لمن لا يرى الكلفة)، فلا يُعدّ شراءً مرّة ثانية.
   */
  purchases: { count: number; priced: number; unpriced: number; later: { count: number; diff: Fils | null } };
  /** null: لا معمل مستعمَل في النطاق (فلا جملة)؛ والدفعات صفرٌ: «لم يُنتج المعمل». */
  mill: { batches: number; outputKg: Milli } | null;
}

export interface MonthStore {
  /**
   * مبلغ المشتريات في حسابات الشهر (بتاريخ القيد، ومنه فرق ما صُحّح سعره من قبل): المدفوع نقداً والباقي بالدين. وعددها في الخلاصة (count) يُقال من
   * خادمٍ قبل 0043 وحده (بعدها العدد يوماً وشهراً من story_counts).
   */
  purchases: { count: number; total: Fils; cash: Fils; credit: Fils };
  /** دفعات الإنتاج المرحَّلة في الشهر (null: لا دفعة)، تُقال من خادمٍ قبل 0043 وحده (بعدها المعمل من story_counts). */
  production: { batches: number; outputKg: Milli } | null;
  /** عمليات الصرف من المخزن إلى القاعات، أو null. */
  feedIssues: number | null;
}

/** تحويلٌ بين صندوقين: من الذي خرج منه إلى الذي دخله، بمبلغه. */
export interface TransferLine {
  from: string;
  to: string;
  amount: Fils;
  /** تحويلٌ أُلغي بعدُ (له حركة عكس). */
  voided: boolean;
  /** حركة إلغاء تحويل (المال راجعٌ إلى الصندوق الذي خرج منه). */
  reversal: boolean;
}

export interface TransfersFacts {
  /** ما قُرئ بحدّ القراءة بترتيب الحركات. */
  lines: readonly TransferLine[];
  /** ما بعد حدّ القراءة: عدده ومجموعه، أو null. */
  rest: { count: number; total: Fils } | null;
}

export interface SalesFacts {
  /** فواتير الموادّ المرحَّلة في المدّة، والملغاة منها؛ والمال null لمن لا يُعرض له. */
  items: { count: number; voided: number; money: { revenue: Fils; cash: Fils; credit: Fils; open: Fils | null } | null };
  /** فواتير الطيور، أو null من خادم قبل 0028. */
  birds: { count: number; voided: number; birds: number; netKg: Milli; money: { revenue: Fils; paidNow: Fils; credit: Fils } | null } | null;
}

export interface TopItem {
  label: string;
  qty: Milli | null;
  unit: BaseUnit | null;
  revenue: Fils | null;
}

export interface StoryFacts {
  mode: StoryMode;
  /** المدّة [from, to]: اليوم نفسه، أو الشهر حتى آخره أو حتى يوم الخادم. */
  from: Day;
  to: Day;
  /** يوم الخادم. */
  today: Day;
  /** اسم الشهر وسنته («كانون الأول 2026») من أسماء أشهر الصفحة. */
  monthLabel: string;
  halls: Read<HallsFacts>;
  store: {
    stock: Read<{ out: readonly StockLine[]; low: readonly StockLine[] }>;
    /**
     * عدد الشراء والإنتاج للمدّة، يوماً وشهراً؛ وnull: خادمٌ قبل 0043 بلا story_counts، فالمخزن يقول ما كان يقوله قبلها (العدد والإنتاج من خلاصة
     * الشهر، واليوم بلا قارئ مشتريات).
     */
    counts: Read<StoreCounts> | null;
    /** تقرير الشهر وحده (خلاصة الشهر): مبلغ المشتريات والصرف إلى القاعات؛ null في تقرير اليوم (لا قارئ لمبالغ يوم). */
    month: Read<MonthStore> | null;
  };
  sales: Read<SalesFacts>;
  top: Read<readonly TopItem[]>;
  /** أوّل ثلاث بالكمية بين موادّ وحدة أوّلها بالمبلغ، أو فارغة حين يطابق ترتيبُها بالكمية ترتيبَها بالمبلغ. */
  topQty: Read<readonly TopItem[]>;
  money: {
    /**
     * حركة الصناديق في المدّة عدا التحويل بينها وأرصدة البداية (تعريف خلاصة الشهر)، وexcluded: كان في المدّة تحويل أو رصيد بداية (فجملة «لم يدخل ولم
     * يخرج» تحتاج استثناءهما، مراجعة ق).
     */
    flow: Read<{ inflow: Fils; outflow: Fils; excluded: boolean }>;
    /** التحويل بين الصناديق في المدّة. */
    transfers: Read<TransfersFacts>;
    boxes: Read<{ total: Fils; boxes: readonly { name: string; closing: Fils }[] }>;
    owed: Read<{ receivable: Fils; payable: Fils }>;
  };
}

export type StorySectionKey = 'broiler' | 'layer' | 'halls' | 'store' | 'sales' | 'money';

export interface StorySection {
  key: StorySectionKey;
  title: string;
  sentences: readonly string[];
}

export interface Story {
  title: string;
  sections: readonly StorySection[];
}

/** البيض جملةً بالكارتون والطبقة (eggsPhrase من pages/farm/eggsText، منسّق الجولة والورقة نفسه). */
export type EggsText = (eggs: number) => string;

// ─── العدد بصيغته ─────────────────────────────────────────────────────────────────────────────────────────────────

interface Forms {
  one: string;
  two: string;
  /** المثنّى بعد حرف جرّ أو مضاف («في قاعتين»، «بزيادة طيرين»)؛ وبلاه المرفوع نفسه. */
  twoGen?: string;
  /** 3–10 بعد المئات. */
  few: string;
  /** 11–99 بعد المئات. */
  many: string;
  /** المئات وما بعدها بباقٍ 0–2. */
  base: string;
}

/**
 * «طير واحد»، «طائران» (وبعد الجرّ «طائرين»)، «5 طيور»، «35 طيراً»، «100 طير»: العدد موجبٌ دائماً (الإشارة بالكلمات)، والمعدود مرفوعٌ إلّا بعد حرف
 * جرّ أو مضاف (gen).
 */
function counted(n: number, forms: Forms, gen = false): string {
  if (n === 1) return forms.one;
  if (n === 2) return gen ? (forms.twoGen ?? forms.two) : forms.two;
  const form = countForm(n);
  return `${fmtInt(n)} ${form === 'few' ? forms.few : form === 'many' ? forms.many : forms.base}`;
}

const birds = (n: number, gen = false): string =>
  counted(
    n,
    {
      one: t('story.n.bird.one', 'طير واحد'),
      // المثنّى من «طائر»: «طيران» تُقرأ «الطيران» (مراجعة ق).
      two: t('story.n.bird.two', 'طائران'),
      twoGen: t('story.n.bird.two_gen', 'طائرين'),
      few: t('story.n.bird.few', 'طيور'),
      many: t('story.n.bird.many', 'طيراً'),
      base: t('story.n.bird', 'طير'),
    },
    gen,
  );
const halls = (n: number, gen = false): string =>
  counted(
    n,
    {
      one: t('story.n.hall.one', 'قاعة واحدة'),
      two: t('story.n.hall.two', 'قاعتان'),
      twoGen: t('story.n.hall.two_gen', 'قاعتين'),
      few: t('story.n.hall.few', 'قاعات'),
      many: t('story.n.hall.many', 'قاعة'),
      base: t('story.n.hall', 'قاعة'),
    },
    gen,
  );
const cylinders = (n: number): string =>
  counted(n, { one: t('story.n.gas.one', 'قنينة واحدة'), two: t('story.n.gas.two', 'قنينتان'), few: t('story.n.gas.few', 'قناني'), many: t('story.n.gas.many', 'قنينة'), base: t('story.n.gas', 'قنينة') });
const liters = (n: number): string =>
  counted(n, { one: t('story.n.liter.one', 'لتر واحد'), two: t('story.n.liter.two', 'لتران'), few: t('story.n.liter.few', 'لترات'), many: t('story.n.liter.many', 'لتراً'), base: t('story.n.liter', 'لتر') });
const rounds = (n: number): string =>
  counted(n, { one: t('story.n.round.one', 'جولة واحدة'), two: t('story.n.round.two', 'جولتان'), few: t('story.n.round.few', 'جولات'), many: t('story.n.round.many', 'جولة'), base: t('story.n.round', 'جولة') });
/** الجولات المنتظرة بعد «من» (مجرورة، والصفة تتبعها: «من جولتين منتظرتين»، «من 30 جولة منتظرة»). */
const expectedRounds = (n: number): string =>
  counted(
    n,
    {
      one: t('story.n.expected.one', 'جولة واحدة منتظرة'),
      two: t('story.n.expected.two', 'جولتين منتظرتين'),
      few: t('story.n.expected.few', 'جولات منتظرة'),
      many: t('story.n.expected.many', 'جولة منتظرة'),
      base: t('story.n.expected', 'جولة منتظرة'),
    },
    true,
  );
const cycles = (n: number): string =>
  counted(n, { one: t('story.n.cycle.one', 'دورة واحدة'), two: t('story.n.cycle.two', 'دورتان'), few: t('story.n.cycle.few', 'دورات'), many: t('story.n.cycle.many', 'دورة'), base: t('story.n.cycle', 'دورة') });
const feedLines = (n: number, gen = false): string =>
  counted(
    n,
    {
      one: t('story.n.line.one', 'سطر علف واحد'),
      two: t('story.n.line.two', 'سطرا علف'),
      twoGen: t('story.n.line.two_gen', 'سطرَي علف'),
      few: t('story.n.line.few', 'سطور علف'),
      many: t('story.n.line.many', 'سطرَ علف'),
      base: t('story.n.line', 'سطر علف'),
    },
    gen,
  );
const saleInvoices = (n: number): string =>
  counted(n, {
    one: t('story.n.sale.one', 'فاتورة بيع واحدة'),
    two: t('story.n.sale.two', 'فاتورتا بيع'),
    few: t('story.n.sale.few', 'فواتير بيع'),
    many: t('story.n.sale.many', 'فاتورةَ بيع'),
    base: t('story.n.sale', 'فاتورة بيع'),
  });
const birdInvoices = (n: number): string =>
  counted(n, {
    one: t('story.n.bird_sale.one', 'فاتورة طيور واحدة'),
    two: t('story.n.bird_sale.two', 'فاتورتا طيور'),
    few: t('story.n.bird_sale.few', 'فواتير طيور'),
    many: t('story.n.bird_sale.many', 'فاتورةَ طيور'),
    base: t('story.n.bird_sale', 'فاتورة طيور'),
  });
/** عمليات الشراء في خلاصة الشهر: جمل خادمٍ قبل 0043 وحدها، كما كانت قبلها. */
const purchaseOps = (n: number): string =>
  counted(n, {
    one: t('story.n.purchase.one', 'عملية شراء واحدة'),
    two: t('story.n.purchase.two', 'عمليتا شراء'),
    few: t('story.n.purchase.few', 'عمليات شراء'),
    many: t('story.n.purchase.many', 'عمليةَ شراء'),
    base: t('story.n.purchase', 'عملية شراء'),
  });
const issues = (n: number): string =>
  counted(n, {
    one: t('story.n.issue.one', 'عملية صرف واحدة'),
    two: t('story.n.issue.two', 'عمليتا صرف'),
    few: t('story.n.issue.few', 'عمليات صرف'),
    many: t('story.n.issue.many', 'عمليةَ صرف'),
    base: t('story.n.issue', 'عملية صرف'),
  });
/** بعد «في» دائماً («في وجبتين»). */
const batches = (n: number): string =>
  counted(
    n,
    {
      one: t('story.n.batch.one', 'وجبة واحدة'),
      two: t('story.n.batch.two', 'وجبتان'),
      twoGen: t('story.n.batch.two_gen', 'وجبتين'),
      few: t('story.n.batch.few', 'وجبات'),
      many: t('story.n.batch.many', 'وجبة'),
      base: t('story.n.batch', 'وجبة'),
    },
    true,
  );
const vaccinations = (n: number): string =>
  counted(n, {
    one: t('story.n.vaccine.one', 'تأشير لقاح واحد'),
    two: t('story.n.vaccine.two', 'تأشيرا لقاح'),
    few: t('story.n.vaccine.few', 'تأشيرات لقاح'),
    many: t('story.n.vaccine.many', 'تأشيرَ لقاح'),
    base: t('story.n.vaccine', 'تأشير لقاح'),
  });
/** العدد بصيغ fmtCounted (عقد 0043): الواحد والاثنان كلمة، وما فوقهما رقمٌ بمعدوده. */
const countedAs = (n: number, label: string, forms: CountedForms): string => fmtCounted(BigInt(n) * MILLI_PER_UNIT, label, forms);
/** بعد «اشترينا» منصوبة: «مرّة واحدة»، «مرّتين»، «5 مرّات»، «11 مرّة»، «100 مرّة». */
const times = (n: number): string =>
  countedAs(n, t('story.n.time', 'مرّة'), { one: t('story.n.time.one', 'مرّة واحدة'), two: t('story.n.time.two', 'مرّتين'), few: t('story.n.time.few', 'مرّات'), many: t('story.n.time.many', 'مرّة') });
/** الشراء بعد «سعر» مجروراً: «شراء واحد»، «شراءين»، «3 شراءات»، «11 شراءً»، «100 شراء». */
const earlierPurchases = (n: number): string =>
  countedAs(n, t('story.n.earlier', 'شراء'), { one: t('story.n.earlier.one', 'شراء واحد'), two: t('story.n.earlier.two', 'شراءين'), few: t('story.n.earlier.few', 'شراءات'), many: t('story.n.earlier.many', 'شراءً') });
/** «وتحويل آخر»، «وتحويلان آخران»، «و3 تحويلات أخرى»، «و11 تحويلاً آخر»، «و100 تحويل آخر». */
const otherTransfers = (n: number): string =>
  countedAs(n, t('story.n.transfer', 'تحويل آخر'), {
    one: t('story.n.transfer.one', 'تحويل آخر'),
    two: t('story.n.transfer.two', 'تحويلان آخران'),
    few: t('story.n.transfer.few', 'تحويلات أخرى'),
    many: t('story.n.transfer.many', 'تحويلاً آخر'),
  });
const otherItems = (n: number): string =>
  counted(n, { one: t('story.n.item.one', 'مادّة أخرى'), two: t('story.n.item.two', 'مادّتان أخريان'), few: t('story.n.item.few', 'موادّ أخرى'), many: t('story.n.item.many', 'مادّةً أخرى'), base: t('story.n.item', 'مادّة أخرى') });

/** «1,250,000 دينار»، والكسر بمرتبتين، والسالب «سالب 300 دينار». */
function dinar(amount: Fils): string {
  const abs = amount < 0n ? -amount : amount;
  const text = fmtMoney(abs, abs % FILS_PER_DINAR === 0n ? 0 : 2);
  return amount < 0n ? t('story.dinar.negative', 'سالب {amount} دينار', { amount: text }) : t('story.dinar', '{amount} دينار', { amount: text });
}

/** كيلو بالآلاف: «750 كغم» أو «4.200 طن»، والسالب بالقيمة المطلقة (الإشارة بالكلمات). */
const kg = (qty: Milli): string => fmtQty(qty < 0n ? -qty : qty, 'kg').main;

/** «أ»، «أ وب»، «أ، ب، وج». */
function list(items: readonly string[]): string {
  if (items.length <= 1) return items[0] ?? '';
  const head = items.slice(0, -1).reduce((done, next) => t('story.list.sep', '{a}، {b}', { a: done, b: next }));
  const last = items[items.length - 1] as string;
  return items.length === 2 ? t('story.list.two', '{a} و{b}', { a: head, b: last }) : t('story.list.last', '{a}، و{b}', { a: head, b: last });
}

/** أسماء القاعات: الاسم وحده، والحقل معه حين يتكرّر الاسم في حقلين («قاعة 1 في حقل ألف»). */
function hallNamer(all: readonly HallRef[]): (ref: HallRef) => string {
  const sites = new Map<string, Set<string>>();
  for (const ref of all) sites.set(ref.hall, (sites.get(ref.hall) ?? new Set()).add(ref.site));
  return (ref) => ((sites.get(ref.hall)?.size ?? 0) > 1 ? t('story.hall.at', '{hall} في {site}', { hall: ref.hall, site: ref.site }) : ref.hall);
}

const sentence = (text: string): string => t('story.end', '{text}.', { text });

/** المدّة الجارية تنتهي بيوم الخادم. */
const current = (facts: StoryFacts): boolean => facts.to === facts.today;

/** آخر المدّة ظرفاً: «في آخر اليوم» أو «الآن» (اليوم الحاليّ)، و«في آخر الشهر» أو «اليوم» (الشهر الجاري). */
function atEnd(facts: StoryFacts): string {
  if (facts.mode === 'day') return current(facts) ? t('story.at.now', 'الآن') : t('story.at.day_end', 'في آخر اليوم');
  return current(facts) ? t('story.at.today', 'اليوم') : t('story.at.month_end', 'في آخر الشهر');
}

// ─── القاعات ──────────────────────────────────────────────────────────────────────────────────────────────────────

/**
 * القاعات الأكثر هلاكاً بعد «في قاعتين» أو «في 5 قاعات»: كلّ قاعة بأكبر عدد (التعادل يسمّيها كلّها حتى ثلاث، وأكثر منها بعددها)، والضمير للمثنّى
 * «أكثرهما» بعد قاعتين؛ وإن تساوت القاعات كلّها فلا «أكثر»: «في كلٍّ منهما (منها) …» (مراجعة ق).
 */
function worstHalls(rows: readonly HallFigure[], name: (ref: HallRef) => string): string {
  const max = rows.reduce((top, row) => (row.value > top ? row.value : top), 0);
  const tied = rows.filter((row) => row.value === max);
  const two = rows.length === 2;
  if (tied.length === rows.length) {
    return two ? t('story.dead.even_two', 'في كلٍّ منهما {birds}', { birds: birds(max) }) : t('story.dead.even', 'في كلٍّ منها {birds}', { birds: birds(max) });
  }
  if (tied.length === 1) {
    const args = { hall: name(tied[0] as HallFigure), birds: birds(max) };
    return two ? t('story.dead.worst.of_two', 'أكثرهما {hall} ({birds})', args) : t('story.dead.worst', 'أكثرها {hall} ({birds})', args);
  }
  if (tied.length === 2) return t('story.dead.worst_two', 'أكثرها {halls} ({birds} في كلٍّ منهما)', { halls: list(tied.map(name)), birds: birds(max) });
  if (tied.length === 3) return t('story.dead.worst_tied', 'أكثرها {halls} ({birds} في كلٍّ منها)', { halls: list(tied.map(name)), birds: birds(max) });
  return t('story.dead.worst_many', 'أكثرها {count}، في كلٍّ منها {birds}', { count: halls(tied.length), birds: birds(max) });
}

function deathSentences(k: KindFacts, mode: StoryMode, name: (ref: HallRef) => string): string[] {
  if (k.roundsExpected === 0 && k.rounds === 0) return [];
  if (k.rounds === 0) {
    return [
      mode === 'day'
        ? t('story.dead.no_round.day', 'ولم تُسجَّل جولة في أيّ قاعة في هذا اليوم، فالهلاكات غير معروفة.')
        : t('story.dead.no_round.month', 'ولم تُسجَّل أيّ جولة في هذا الشهر، فالهلاكات غير معروفة.'),
    ];
  }
  const out: string[] = [];
  const total = k.dead + k.culled;
  if (total === 0) {
    out.push(t('story.dead.none', 'ولم يهلك أيّ طير في الجولات المسجّلة.'));
  } else {
    const head =
      k.culled > 0
        ? t('story.dead.culled', 'وهلك {birds} (نفق {dead} واستُبعد {culled})', { birds: birds(total), dead: fmtInt(k.dead), culled: fmtInt(k.culled) })
        : t('story.dead', 'ونفق {birds}', { birds: birds(total) });
    const rows = k.sheets.ok ? k.sheets.value.deadByHall : null;
    if (rows === null || rows.length === 0) out.push(sentence(head));
    else if (rows.length === 1) out.push(t('story.dead.one_hall', '{head} في {hall}.', { head, hall: name(rows[0] as HallFigure) }));
    else out.push(t('story.dead.halls', '{head} في {halls}، {worst}.', { head, halls: halls(rows.length, true), worst: worstHalls(rows, name) }));
  }
  // الناقص فاعلُ «بقيت» لا منفيٌّ بعد «لم تُسجَّل»: «ولم تُسجَّل جولة واحدة من 29» تُقرأ «لم تُسجَّل ولا جولة»، عكس المقصود. والضمير بعده للمثنّى «هما».
  const missing = k.roundsExpected - k.rounds;
  if (missing > 0) {
    const args =
      mode === 'day' ? { missing: halls(missing), all: halls(k.roundsExpected, true) } : { missing: rounds(missing), all: expectedRounds(k.roundsExpected) };
    const two = missing === 2;
    out.push(
      mode === 'day'
        ? two
          ? t('story.dead.missing.day_two', 'وبقيت {missing} من {all} بلا جولة في هذا اليوم، فهلاكاتهما غير معدودة.', args)
          : t('story.dead.missing.day', 'وبقيت {missing} من {all} بلا جولة في هذا اليوم، فهلاكاتها غير معدودة.', args)
        : two
          ? t('story.dead.missing.month_two', 'وبقيت {missing} من {all} في أيّام هذا الشهر بلا تسجيل، فهلاكاتهما غير معدودة.', args)
          : t('story.dead.missing.month', 'وبقيت {missing} من {all} في أيّام هذا الشهر بلا تسجيل، فهلاكاتها غير معدودة.', args),
    );
  }
  return out;
}

function feedSentences(k: KindFacts): string[] {
  if (k.feedKg === null && k.feedUnweighed === 0) return [t('story.feed.none', 'ولم يُرسَل إلى القاعات علف.')];
  const out: string[] = [];
  const weighed = k.feedKg !== null && (k.feedKg !== 0n || k.feedUnweighed === 0);
  if (weighed && k.feedKg !== null && k.feedKg < 0n) out.push(t('story.feed.back', 'وكان الراجع من العلف أكثر من المرسل بـ{kg}.', { kg: kg(k.feedKg) }));
  else if (weighed && k.feedKg !== null) out.push(t('story.feed', 'وصافي العلف المرسل إلى القاعات {kg}.', { kg: kg(k.feedKg) }));
  if (k.feedUnweighed > 0) {
    out.push(
      weighed
        ? t('story.feed.unweighed', 'وبقي خارج هذا الرقم {lines} بلا وزن.', { lines: feedLines(k.feedUnweighed) })
        : t('story.feed.unweighed_only', 'وأُرسل علف بلا وزن في {lines}، فوزنه غير معروف.', { lines: feedLines(k.feedUnweighed, true) }),
    );
  }
  return out;
}

/**
 * الغاز والكاز من الأوراق: ما سُجّل منهما بعدده، والمكتوب صفراً في كلّ يومٍ سُجّل فيه «صفراً» (مجموع ما سُجّل صفر؛ والقيم لا تسالب)، وما لم يُسجَّل في
 * المدّة لا يُذكر.
 */
function fuelSentence(sheets: SheetFacts): string | null {
  if (sheets.gas === 0 && sheets.kerosene === 0) return t('story.fuel.zero', 'وسُجّل الغاز والكاز صفراً.');
  const gas = sheets.gas === null ? null : sheets.gas > 0 ? t('story.fuel.gas_part', 'من الغاز {gas}', { gas: cylinders(sheets.gas) }) : t('story.fuel.gas_zero', 'الغاز صفراً');
  const kerosene =
    sheets.kerosene === null ? null : sheets.kerosene > 0 ? t('story.fuel.kerosene_part', 'من الكاز {kerosene}', { kerosene: liters(sheets.kerosene) }) : t('story.fuel.kerosene_zero', 'الكاز صفراً');
  if (gas !== null && kerosene !== null) return t('story.fuel.pair', 'وسُجّل {gas} و{kerosene}.', { gas, kerosene });
  const only = gas ?? kerosene;
  return only === null ? null : t('story.fuel', 'وسُجّل {fuel}.', { fuel: only });
}

/** وزن العيّنة: أعشار الغرام ← «1,250» أو «1,250.5». */
const grams = (avgG: bigint): string => fmtScaledCell(avgG, 1, avgG % 10n === 0n ? 0 : 1);

function eggSentences(k: KindFacts, facts: StoryFacts, eggs: EggsText, name: (ref: HallRef) => string): string[] {
  const out: string[] = [];
  if (k.eggsTotal === null) {
    out.push(facts.mode === 'day' ? t('story.eggs.none.day', 'ولم يُسجَّل إنتاج البيض في هذا اليوم.') : t('story.eggs.none.month', 'ولم يُسجَّل إنتاج البيض في هذا الشهر.'));
  } else {
    const head =
      k.hdep !== null
        ? t('story.eggs.hdep', 'وإنتاج البيض {eggs}، بنسبة إنتاج {pct}٪', { eggs: eggs(k.eggsTotal), pct: fmtScaledCell(k.hdep, 2, 2) })
        : t('story.eggs', 'وإنتاج البيض {eggs}', { eggs: eggs(k.eggsTotal) });
    out.push(k.eggsBroken !== null && k.eggsBroken > 0 ? t('story.eggs.broken', '{head}، والمكسور منه {broken}.', { head, broken: eggs(k.eggsBroken) }) : sentence(head));
  }
  if (!k.sheets.ok) return out;
  const { eggsOut, balances } = k.sheets.value;
  out.push(eggsOut === null ? t('story.eggs.out.none', 'ولم يُسجَّل تسويق.') : t('story.eggs.out', 'وسُوِّق {eggs}.', { eggs: eggs(eggsOut) }));
  const when = atEnd(facts);
  if (balances.length === 1) {
    const only = balances[0] as HallFigure;
    out.push(t('story.eggs.balance.one', 'ورصيد البيض {when} في {hall}: {eggs}.', { when, hall: name(only), eggs: eggs(only.value) }));
  } else if (balances.length > 1) {
    const total = balances.reduce((sum, row) => sum + row.value, 0);
    out.push(
      t('story.eggs.balance.many', 'وأرصدة البيض {when}: {list}، ومجموعها {eggs}.', {
        when,
        // الرقم بين قوسين بعد اسمه: «قاعة 1 11 كارتوناً» تلصق الرقمين، و«و» البيض لا تُميَّز من «و» القائمة (مراجعة ق).
        list: list(balances.map((row) => t('story.eggs.balance.hall', '{hall} ({eggs})', { hall: name(row), eggs: eggs(row.value) }))),
        eggs: eggs(total),
      }),
    );
  }
  return out;
}

function liveSentence(k: KindFacts, facts: StoryFacts): string {
  if (facts.mode === 'month') {
    return k.liveEnd > 0
      ? t('story.live.month', 'وفي {day} كان في القاعات {birds}.', { day: fmtDay(facts.to), birds: birds(k.liveEnd) })
      : t('story.live.month_none', 'ولم يبقَ في القاعات طير حيّ في {day}.', { day: fmtDay(facts.to) });
  }
  // عدد القاعات من الأوراق وحدها (القاعات التي فيها طير حيّ آخر اليوم)؛ وبلا أوراق تُقال الطيور بلا عدد قاعات.
  const where = k.sheets.ok && k.sheets.value.liveHalls > 0 ? halls(k.sheets.value.liveHalls, true) : null;
  if (current(facts)) {
    if (k.liveEnd <= 0) return t('story.live.now_none', 'لا طير حيّ في القاعات الآن.');
    return where === null
      ? t('story.live.now_bare', 'في القاعات الآن {birds}.', { birds: birds(k.liveEnd) })
      : t('story.live.now', 'في القاعات الآن {birds} في {halls}.', { birds: birds(k.liveEnd), halls: where });
  }
  if (k.liveEnd <= 0) return t('story.live.day_none', 'لم يبقَ في القاعات طير حيّ في آخر اليوم.');
  return where === null
    ? t('story.live.day_bare', 'كان في القاعات في آخر اليوم {birds}.', { birds: birds(k.liveEnd) })
    : t('story.live.day', 'كان في القاعات في آخر اليوم {birds} في {halls}.', { birds: birds(k.liveEnd), halls: where });
}

function kindSection(k: KindFacts, facts: StoryFacts, eggs: EggsText, places: readonly HallRef[]): StorySection {
  const day = facts.mode === 'day';
  const e = k.events;
  const sheets = k.sheets.ok ? k.sheets.value : null;
  const name = hallNamer([...places, ...e.placed, ...e.closed, ...e.vaccines, ...e.weights, ...(sheets ? [...sheets.deadByHall, ...sheets.balances] : [])]);
  const out: string[] = [];
  if (day) {
    out.push(liveSentence(k, facts));
    if (k.placed > 0) {
      out.push(
        e.placed.length > 0
          ? t('story.placed.day', 'وسُكّن في هذا اليوم {birds} في {where}.', { birds: birds(k.placed), where: list(e.placed.map(name)) })
          : t('story.placed.day_bare', 'وسُكّن في هذا اليوم {birds}.', { birds: birds(k.placed) }),
      );
    }
  } else if (k.opened > 0) {
    out.push(
      k.placed > 0
        ? t('story.placed.month', 'بدأت في هذا الشهر {cycles}، وسُكّن فيه {birds}.', { cycles: cycles(k.opened), birds: birds(k.placed) })
        : t('story.placed.month_bare', 'بدأت في هذا الشهر {cycles}.', { cycles: cycles(k.opened) }),
    );
  } else {
    out.push(t('story.placed.month_none', 'لم تبدأ في هذا الشهر دورة جديدة.'));
  }
  out.push(...deathSentences(k, facts.mode, name));
  out.push(...feedSentences(k));
  const fuel = sheets ? fuelSentence(sheets) : null;
  if (fuel !== null) out.push(fuel);
  if (k.kind === 'layer') out.push(...eggSentences(k, facts, eggs, name));
  if (k.sold > 0) {
    out.push(
      e.soldKg > 0n
        ? t('story.sold.kg', 'وبيع {birds} بوزن صافٍ {kg}.', { birds: birds(k.sold), kg: kg(e.soldKg) })
        : t('story.sold', 'وبيع {birds}.', { birds: birds(k.sold) }),
    );
  }
  if (k.countDiff > 0) out.push(t('story.diff.up', 'وصُحّح العدد بزيادة {birds}.', { birds: birds(k.countDiff, true) }));
  if (k.countDiff < 0) out.push(t('story.diff.down', 'وصُحّح العدد بنقص {birds}.', { birds: birds(-k.countDiff, true) }));
  if (day) {
    // دورة لكلّ قاعة: «وأُغلقت الدورة في قاعة 3 وقاعة 4» تُقرأ دورةً واحدة في قاعتين (مراجعة ق).
    if (e.closed.length === 1) out.push(t('story.closed.day', 'وأُغلقت الدورة في {where}.', { where: name(e.closed[0] as HallRef) }));
    else if (e.closed.length > 1) out.push(t('story.closed.day_many', 'وأُغلقت دورة كلٍّ من {where}.', { where: list(e.closed.map(name)) }));
    const byVaccine = new Map<string, string[]>();
    for (const v of e.vaccines) byVaccine.set(v.name, [...(byVaccine.get(v.name) ?? []), name(v)]);
    for (const [vaccine, where] of byVaccine) out.push(t('story.vaccine.day', 'وأُعطي لقاح {name} في {where}.', { name: vaccine, where: list(where) }));
    for (const w of e.weights) out.push(t('story.weight.day', 'ووُزنت عيّنة في {hall}: متوسّط وزن الطير {grams} غم.', { hall: name(w), grams: grams(w.avgG) }));
  } else {
    if (k.closed > 0) out.push(t('story.closed.month', 'وأُغلقت {cycles}.', { cycles: cycles(k.closed) }));
    if (e.vaccines.length > 0) out.push(t('story.vaccine.month', 'وسُجّل {count}.', { count: vaccinations(e.vaccines.length) }));
    out.push(liveSentence(k, facts));
  }
  if (!k.sheets.ok) {
    out.push(
      k.kind === 'layer'
        ? t('story.sheets.failed.layer', 'وتعذّرت قراءة أوراق القاعات، فلا يُذكر هنا ما يُقرأ منها: هلاكات كلّ قاعة والغاز والكاز والتسويق ورصيد البيض.')
        : t('story.sheets.failed', 'وتعذّرت قراءة أوراق القاعات، فلا يُذكر هنا ما يُقرأ منها: هلاكات كلّ قاعة والغاز والكاز.'),
    );
  }
  return { key: k.kind, title: k.kind === 'broiler' ? t('story.section.broiler', 'قاعات اللحم') : t('story.section.layer', 'قاعات البيض'), sentences: out };
}

function hallsSections(facts: StoryFacts, eggs: EggsText): StorySection[] {
  const title = t('story.section.halls', 'القاعات');
  if (!facts.halls.ok) return [{ key: 'halls', title, sentences: [t('story.halls.failed', 'تعذّرت قراءة القاعات، فلا يُذكر هنا ما جرى فيها.')] }];
  const { any, kinds, places } = facts.halls.value;
  if (kinds.length > 0) return kinds.map((k) => kindSection(k, facts, eggs, places));
  if (!any) return [];
  return [
    {
      key: 'halls',
      title,
      sentences: [facts.mode === 'day' ? t('story.halls.empty.day', 'لم تكن في القاعات طيور في هذا اليوم.') : t('story.halls.empty.month', 'لم تكن في القاعات طيور في هذا الشهر.')],
    },
  ];
}

// ─── المخزن والمبيعات والمال ───────────────────────────────────────────────────────────────────────────────────────

/** أوّل ستّ موادّ بأسمائها ثمّ عددُ ما بقي. */
const NAMED_ITEMS = 6;

function itemsList(rows: readonly StockLine[], withQty: boolean): string {
  const named = rows.slice(0, NAMED_ITEMS).map((row) => (withQty ? t('story.stock.item_qty', '{name} ({qty})', { name: row.name, qty: fmtQty(row.qty, row.unit).main }) : row.name));
  const rest = rows.length - NAMED_ITEMS;
  return rest > 0 ? list([...named, otherItems(rest)]) : list(named);
}

/**
 * جزءٌ من المرّات قبل «منها» أو «بلا سعر»: الواحدة والاثنتان كلمةً («1 منها» و«2 منها» ليسا فصيحين: «واحدة منها» و«اثنتان منها»)، وما فوقهما رقماً
 * كمثال العقد («3 منها بسعر»). لا fmtCounted: لا معدود بعد العدد هنا.
 */
const part = (n: number): string => (n === 1 ? t('story.part.one', 'واحدة') : n === 2 ? t('story.part.two', 'اثنتان') : fmtInt(n));

/**
 * الشراء عدداً (story_counts): كم مرّة، وكم منها بسعر وكم بلا سعر مكتوب الآن، وما أُكمل سعره أو صُحّح في المدّة من شراءات قبلها (لا يُعدّ شراءً ثانياً)
 * بفرقه لمن يراه (الفرق صفرٌ أو مقنَّع: بلا مبلغ).
 */
function purchaseSentences(p: StoreCounts['purchases'], mode: StoryMode): string[] {
  const out: string[] = [];
  const args = { times: times(p.count) };
  if (p.count === 0) {
    out.push(mode === 'day' ? t('story.purchases.none.day', 'لم تُسجَّل مشتريات في هذا اليوم.') : t('story.purchases.none.month', 'لم تُسجَّل مشتريات في هذا الشهر.'));
  } else if (p.unpriced === 0) out.push(t('story.purchases.priced', 'اشترينا {times} بسعر مكتوب.', args));
  else if (p.priced === 0) out.push(t('story.purchases.unpriced_all', 'اشترينا {times} بلا سعر مكتوب.', args));
  else if (p.count === 2) out.push(t('story.purchases.split_two', 'اشترينا مرّتين، إحداهما بسعر والأخرى بلا سعر مكتوب.'));
  else out.push(t('story.purchases.split', 'اشترينا {times}، {priced} منها بسعر و{unpriced} بلا سعر مكتوب.', { ...args, priced: part(p.priced), unpriced: part(p.unpriced) }));
  if (p.later.count > 0) {
    const count = earlierPurchases(p.later.count);
    const diff = p.later.diff;
    if (diff !== null && diff > 0n) out.push(t('story.later.up', 'وأُكمل أو صُحّح سعر {count} من قبل بزيادة {diff}.', { count, diff: dinar(diff) }));
    else if (diff !== null && diff < 0n) out.push(t('story.later.down', 'وأُكمل أو صُحّح سعر {count} من قبل بنقص {diff}.', { count, diff: dinar(-diff) }));
    else out.push(t('story.later', 'وأُكمل أو صُحّح سعر {count} من قبل.', { count }));
  }
  return out;
}

/**
 * مبلغ المشتريات في حسابات الشهر (خلاصة الشهر بتاريخ القيد، كما في صفحة المال): لا جملة حين لا مبلغ ولا نقد (الشراء بلا سعر لا يضيف شيئاً، مراجعة ق).
 * والمبلغ = النقد + الدين، فبعده «لا دين» نقدٌ فوق الصفر.
 */
function amountSentence(p: MonthStore['purchases']): string | null {
  if (p.total === 0n && p.cash === 0n) return null;
  const total = dinar(p.total);
  if (p.credit === 0n) return t('story.purchases.amount.cash', 'ومبلغ المشتريات في حسابات هذا الشهر {total}، دُفع كلّه نقداً.', { total });
  if (p.cash === 0n) return t('story.purchases.amount.credit', 'ومبلغ المشتريات في حسابات هذا الشهر {total}، كلّه بالدين.', { total });
  return t('story.purchases.amount', 'ومبلغ المشتريات في حسابات هذا الشهر {total}: {cash} نقداً و{credit} بالدين.', { total, cash: dinar(p.cash), credit: dinar(p.credit) });
}

/**
 * المشتريات والمعمل من خادمٍ قبل 0043 (story_counts غير موجودة عليه): الجمل نفسها التي كانت تُقال قبلها من خلاصة الشهر، لا «تعذّرت» يتكرّر حتى تُطبَّق
 * الهجرة. اليوم بلا قارئ مشتريات جملته؛ والشهر عدد مشترياته ومبلغها ونقدها ودينها، وإنتاجه إن كانت فيه دفعة (والصرف بعدها في storeSection كما كان).
 */
function storeBefore0043(facts: StoryFacts): string[] {
  const month = facts.store.month;
  if (month === null) return [t('story.store.day_note', 'مشتريات اليوم وإنتاج المعمل فيه تظهر مجموعةً في تقرير الشهر.')];
  if (!month.ok) return [t('story.store.month_failed', 'تعذّرت قراءة مشتريات الشهر وإنتاجه.')];
  const out: string[] = [];
  // الشراء بلا سعر (0020) يُعدّ في خلاصة الشهر ولا يضيف إلى مبالغها شيئاً، وهو بالدين دائماً: المبلغ والنقد صفر «بلا سعر مكتوب» لا «دُفع كلّه نقداً»
  // (مراجعة ق). والمبلغ = النقد + الدين، فبعده «لا دين» نقدٌ فوق الصفر.
  const p = month.value.purchases;
  const count = purchaseOps(p.count);
  if (p.count === 0) out.push(t('story.purchases.none', 'لم تُسجَّل مشتريات في هذا الشهر.'));
  else if (p.total === 0n && p.cash === 0n) out.push(t('story.purchases.unpriced', 'سُجّلت {count} بلا سعر مكتوب.', { count }));
  else if (p.credit === 0n) out.push(t('story.purchases.cash', 'سُجّلت {count} بمبلغ {total}، دُفع كلّه نقداً.', { count, total: dinar(p.total) }));
  else if (p.cash === 0n) out.push(t('story.purchases.credit', 'سُجّلت {count} بمبلغ {total}، كلّه بالدين.', { count, total: dinar(p.total) }));
  else out.push(t('story.purchases', 'سُجّلت {count} بمبلغ {total}: {cash} نقداً و{credit} بالدين.', { count, total: dinar(p.total), cash: dinar(p.cash), credit: dinar(p.credit) }));
  // خلاصة الشهر بلا كتلة إنتاج (null) حين لا دفعة مرحَّلة في الشهر: لا جملة، فمنشأةٌ لا تشغّل المعمل لا يُقال لها «لم يُنتج».
  const made = month.value.production;
  if (made !== null && made.batches > 0) out.push(t('story.production', 'وأنتج المعمل {kg} في {batches}.', { kg: kg(made.outputKg), batches: batches(made.batches) }));
  return out;
}

/** الشراء عدداً والمعمل من story_counts (0043)، ومبلغ الشهر من خلاصته؛ وكلّ قراءة تعذّرت وحدها. */
function countedStore(facts: StoryFacts, counts: Read<StoreCounts>): string[] {
  const out: string[] = [];
  const month = facts.store.month;
  if (!counts.ok) out.push(t('story.counts.failed', 'تعذّرت قراءة المشتريات وإنتاج المعمل.'));
  else out.push(...purchaseSentences(counts.value.purchases, facts.mode));
  if (month !== null && !month.ok) out.push(t('story.month.failed', 'وتعذّرت قراءة مبلغ المشتريات والصرف إلى القاعات في هذا الشهر.'));
  const amount = month !== null && month.ok ? amountSentence(month.value.purchases) : null;
  if (amount !== null) out.push(amount);
  // بلا معمل مستعمَل في النطاق (mill = null) لا جملة: منشأةٌ لم تُنتج قطّ ولا خلطة لها لا يُقال لها «لم يُنتج» (جواب المالك 2026-12-09).
  const mill = counts.ok ? counts.value.mill : null;
  if (mill !== null && mill.batches > 0) out.push(t('story.production', 'وأنتج المعمل {kg} في {batches}.', { kg: kg(mill.outputKg), batches: batches(mill.batches) }));
  else if (mill !== null) out.push(facts.mode === 'day' ? t('story.production.none.day', 'ولم يُنتج المعمل في هذا اليوم.') : t('story.production.none.month', 'ولم يُنتج المعمل في هذا الشهر.'));
  return out;
}

function storeSection(facts: StoryFacts): StorySection {
  const { counts, month } = facts.store;
  const out = counts === null ? storeBefore0043(facts) : countedStore(facts, counts);
  const issued = month !== null && month.ok ? month.value.feedIssues : null;
  if (issued !== null && issued > 0) out.push(t('story.issues', 'وسُجّلت {count} من المخزن إلى القاعات.', { count: issues(issued) }));
  const stock = facts.store.stock;
  const when = atEnd(facts);
  if (!stock.ok) out.push(t('story.stock.failed', 'وتعذّرت قراءة رصيد المخزن.'));
  else {
    const { out: gone, low } = stock.value;
    if (gone.length === 0 && low.length === 0) out.push(t('story.stock.fine', 'ولم تكن {when} مادّة نافدة أو قليلة.', { when }));
    if (gone.length > 0) out.push(t('story.stock.out', 'والنافدة {when} (رصيدها صفر أو أقلّ): {items}.', { when, items: itemsList(gone, false) }));
    if (low.length > 0) out.push(t('story.stock.low', 'والقليلة (عند حدّ قلّتها أو تحته): {items}.', { items: itemsList(low, true) }));
  }
  return { key: 'store', title: t('story.section.store', 'المخزن'), sentences: out };
}

function salesSection(facts: StoryFacts): StorySection {
  const title = t('story.section.sales', 'المبيعات');
  if (!facts.sales.ok) return { key: 'sales', title, sentences: [t('story.sales.failed', 'تعذّرت قراءة المبيعات.')] };
  const { items, birds: bird } = facts.sales.value;
  const out: string[] = [];
  const birdCount = bird === null ? 0 : bird.count;
  if (items.count === 0 && birdCount === 0) {
    out.push(facts.mode === 'day' ? t('story.sales.none.day', 'لم تُسجَّل مبيعات في هذا اليوم.') : t('story.sales.none.month', 'لم تُسجَّل مبيعات في هذا الشهر.'));
  }
  if (items.count > 0) {
    const m = items.money;
    const count = saleInvoices(items.count);
    // فاتورة بسعر صفر (تسليم بلا ثمن، 0033) لم يُقبض فيها شيء: «بلا ثمن» لا «قُبض كلّه» (مراجعة ق). والدين = المبلغ − المقبوض (0033).
    if (m === null) out.push(t('story.sales.bare', 'سُجّلت {invoices}.', { invoices: count }));
    else if (m.revenue === 0n) out.push(t('story.sales.free', 'سُجّلت {invoices} بلا ثمن.', { invoices: count }));
    else if (m.credit === 0n) out.push(t('story.sales.cash', 'سُجّلت {invoices} بمبلغ {revenue}، قُبض كلّه عند البيع.', { invoices: count, revenue: dinar(m.revenue) }));
    else if (m.cash === 0n) out.push(t('story.sales.credit', 'سُجّلت {invoices} بمبلغ {revenue}، كلّه بالدين.', { invoices: count, revenue: dinar(m.revenue) }));
    else out.push(t('story.sales.split', 'سُجّلت {invoices} بمبلغ {revenue}: قُبض منه عند البيع {cash}، و{credit} بالدين.', { invoices: count, revenue: dinar(m.revenue), cash: dinar(m.cash), credit: dinar(m.credit) }));
    if (m !== null && m.open !== null && m.credit > 0n) {
      // الضمير للفاتورتين «منهما» و«دينهما» (مراجعة ق).
      const pair = items.count === 2;
      out.push(
        m.open > 0n
          ? pair
            ? t('story.sales.open_two', 'والباقي منهما على الزبائن الآن {open}.', { open: dinar(m.open) })
            : t('story.sales.open', 'والباقي منها على الزبائن الآن {open}.', { open: dinar(m.open) })
          : pair
            ? t('story.sales.settled_two', 'وقد سُدّد دينهما كلّه.')
            : t('story.sales.settled', 'وقد سُدّد دينها كلّه.'),
      );
    }
    if (!facts.top.ok) out.push(t('story.top.failed', 'وتعذّرت قراءة أكثر الموادّ بيعاً.'));
    else if (facts.top.value.length > 0) {
      const top = facts.top.value.map((row) => {
        const qty = row.qty !== null && row.unit !== null ? fmtQty(row.qty, row.unit).main : null;
        if (qty !== null && row.revenue !== null) return t('story.top.item', '{label} ({qty}، {revenue})', { label: row.label, qty, revenue: dinar(row.revenue) });
        if (qty !== null) return t('story.top.item_qty', '{label} ({qty})', { label: row.label, qty });
        if (row.revenue !== null) return t('story.top.item_money', '{label} ({revenue})', { label: row.label, revenue: dinar(row.revenue) });
        return row.label;
      });
      out.push(t('story.top', 'وأكثر ما بيع: {items}.', { items: list(top) }));
      // بالكمية (بين موادّ وحدة أوّلها بالمبلغ) إن خالف ترتيبُها ترتيبَ المبلغ؛ والكمية بوحدة أساس المادّة.
      const byQty = facts.topQty.ok ? facts.topQty.value : [];
      const named = byQty.map((row) => (row.qty !== null && row.unit !== null ? t('story.top.item_qty', '{label} ({qty})', { label: row.label, qty: fmtQty(row.qty, row.unit).main }) : row.label));
      if (named.length > 0) out.push(t('story.top.qty', 'وبالكمية: {items}.', { items: list(named) }));
    }
  }
  if (bird !== null && bird.count > 0) {
    // الجملة الأولى في القسم بلا «و»: فواتير الطيور أوّل ما يُقال حين لا فاتورة موادّ.
    const args = { invoices: birdInvoices(bird.count), birds: birds(bird.birds), kg: kg(bird.netKg) };
    const head = items.count > 0 ? t('story.birds', 'وسُجّلت {invoices}: {birds} بوزن صافٍ {kg}', args) : t('story.birds.lead', 'سُجّلت {invoices}: {birds} بوزن صافٍ {kg}', args);
    const m = bird.money;
    if (m === null) out.push(sentence(head));
    else if (m.revenue === 0n) out.push(t('story.birds.free', '{head}، بلا ثمن.', { head }));
    else if (m.credit === 0n) out.push(t('story.birds.cash', '{head}، بمبلغ {revenue}، قُبض كلّه عند البيع.', { head, revenue: dinar(m.revenue) }));
    else if (m.paidNow === 0n) out.push(t('story.birds.credit', '{head}، بمبلغ {revenue}، كلّه بالدين.', { head, revenue: dinar(m.revenue) }));
    else out.push(t('story.birds.split', '{head}، بمبلغ {revenue}: قُبض منه عند البيع {paid}، و{credit} بالدين.', { head, revenue: dinar(m.revenue), paid: dinar(m.paidNow), credit: dinar(m.credit) }));
  }
  // الملغى بعد ما سُجّل (أو بعد «لم تُسجَّل مبيعات»)، فلا يبدأ القسم بـ«و».
  if (items.voided > 0) out.push(t('story.sales.voided', 'وأُلغيت {invoices}.', { invoices: saleInvoices(items.voided) }));
  if (bird !== null && bird.voided > 0) out.push(t('story.birds.voided', 'وأُلغيت {invoices}.', { invoices: birdInvoices(bird.voided) }));
  return { key: 'sales', title, sentences: out };
}

/** «من «الصندوق» إلى «المصرف» 500,000 دينار» (الاسم بين علامتين: «صندوق 2 500,000» تُقرأ رقماً واحداً)، والملغى وإلغاؤه بسببهما. */
function transferItem(line: TransferLine): string {
  const args = { from: line.from, to: line.to, amount: dinar(line.amount) };
  if (line.reversal) return t('story.transfer.reversal', 'من «{from}» إلى «{to}» {amount} (إلغاء تحويل)', args);
  if (line.voided) return t('story.transfer.voided', 'من «{from}» إلى «{to}» {amount} (أُلغي لاحقاً)', args);
  return t('story.transfer.item', 'من «{from}» إلى «{to}» {amount}', args);
}

function moneySection(facts: StoryFacts): StorySection {
  const out: string[] = [];
  const day = facts.mode === 'day';
  const { flow, transfers, boxes, owed } = facts.money;
  const when = atEnd(facts);
  if (!flow.ok) out.push(t('story.flow.failed', 'تعذّرت قراءة حركة الصناديق.'));
  else {
    const { inflow, outflow, excluded } = flow.value;
    if (inflow === 0n && outflow === 0n) {
      // يومٌ أو شهرٌ فيه تحويل أو رصيد بداية وحدهما: الجملة تستثنيهما كأخواتها، وإلّا ناقضت أرصدة الصناديق بعدها.
      out.push(
        excluded
          ? day
            ? t('story.flow.none.day_excluded', 'لم يدخل الصناديق مال ولم يخرج منها في هذا اليوم، عدا التحويل بينها وأرصدة البداية.')
            : t('story.flow.none.month_excluded', 'لم يدخل الصناديق مال ولم يخرج منها في هذا الشهر، عدا التحويل بينها وأرصدة البداية.')
          : day
            ? t('story.flow.none.day', 'لم يدخل الصناديق مال ولم يخرج منها في هذا اليوم.')
            : t('story.flow.none.month', 'لم يدخل الصناديق مال ولم يخرج منها في هذا الشهر.'),
      );
    } else if (outflow === 0n) out.push(t('story.flow.in', 'دخل الصناديق {inflow} ولم يخرج منها شيء، عدا التحويل بينها وأرصدة البداية.', { inflow: dinar(inflow) }));
    else if (inflow === 0n) out.push(t('story.flow.out', 'لم يدخل الصناديق شيء، وخرج منها {outflow}، عدا التحويل بينها وأرصدة البداية.', { outflow: dinar(outflow) }));
    else out.push(t('story.flow', 'دخل الصناديق {inflow} وخرج منها {outflow}، عدا التحويل بينها وأرصدة البداية.', { inflow: dinar(inflow), outflow: dinar(outflow) }));
  }
  // التحويل بين الصناديق بمبالغه، وما بعد حدّ القراءة عدداً ومجموعاً؛ وتعذّره بعد حركةٍ قُرئت (وإلّا فجملة الحركة تقول التعذّر).
  if (!transfers.ok) {
    if (flow.ok) out.push(t('story.transfer.failed', 'وتعذّرت قراءة التحويل بين الصناديق.'));
  } else if (transfers.value.lines.length > 0) {
    const items = transfers.value.lines.map(transferItem);
    const rest = transfers.value.rest;
    if (rest !== null) {
      const args = { count: otherTransfers(rest.count), total: dinar(rest.total) };
      items.push(rest.count === 1 ? t('story.transfer.rest_one', '{count} بمبلغ {total}', args) : t('story.transfer.rest', '{count} بمجموع {total}', args));
    }
    out.push(t('story.transfer', 'وحُوِّل {list}.', { list: list(items) }));
  }
  if (!boxes.ok) out.push(t('story.boxes.failed', 'وتعذّرت قراءة أرصدة الصناديق.'));
  else if (boxes.value.boxes.length === 0) out.push(t('story.boxes.none', 'ولا صناديق مسجّلة.'));
  else if (boxes.value.boxes.length === 1) {
    const only = boxes.value.boxes[0] as { name: string; closing: Fils };
    out.push(t('story.boxes.one', 'ورصيد {box} {when}: {amount}.', { box: only.name, when, amount: dinar(only.closing) }));
  } else {
    out.push(
      t('story.boxes', 'وأرصدة الصناديق {when}: {list}، ومجموعها {total}.', {
        when,
        // «صندوق 1 (250,000 دينار)»: بلا قوسين تُقرأ «صندوق 1 250,000» مليوناً ومئتين وخمسين ألفاً (مراجعة ق).
        list: list(boxes.value.boxes.map((box) => t('story.boxes.box', '{box} ({amount})', { box: box.name, amount: dinar(box.closing) }))),
        total: dinar(boxes.value.total),
      }),
    );
  }
  if (!owed.ok) out.push(t('story.owed.failed', 'وتعذّرت قراءة الديون.'));
  else {
    const { receivable, payable } = owed.value;
    if (receivable === 0n && payable === 0n) out.push(t('story.owed.none', 'ولم يكن لنا دين عند أحد ولا علينا لأحد {when}.', { when }));
    else if (payable === 0n) out.push(t('story.owed.receivable', 'ولنا عند الناس {when} {receivable}، وليس علينا لأحد شيء.', { when, receivable: dinar(receivable) }));
    else if (receivable === 0n) out.push(t('story.owed.payable', 'وعلينا للناس {when} {payable}، وليس لنا عند أحد شيء.', { when, payable: dinar(payable) }));
    else out.push(t('story.owed', 'ولنا عند الناس {when} {receivable}، وعلينا لهم {payable}.', { when, receivable: dinar(receivable), payable: dinar(payable) }));
  }
  return { key: 'money', title: t('story.section.money', 'المال'), sentences: out };
}

/** العنوان: «ما جرى يوم 07/12/2026» أو «ما جرى في كانون الأول 2026». */
export function storyTitle(mode: StoryMode, from: Day, monthLabel: string): string {
  return mode === 'day' ? t('story.title.day', 'ما جرى يوم {day}', { day: fmtDay(from) }) : t('story.title.month', 'ما جرى في {month}', { month: monthLabel });
}

/** التقرير كلّه: العنوان والأقسام بجملها، بترتيب ثابت (القاعات ثمّ المخزن ثمّ المبيعات ثمّ المال). */
export function buildStory(facts: StoryFacts, eggs: EggsText): Story {
  return { title: storyTitle(facts.mode, facts.from, facts.monthLabel), sections: [...hallsSections(facts, eggs), storeSection(facts), salesSection(facts), moneySection(facts)] };
}
