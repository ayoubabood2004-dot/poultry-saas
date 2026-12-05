import { decimalText, parseDecimal, toScale } from '../../domain/decimal';
import type { RoundError, RoundText } from '../../domain/flocks';
import type { Milli } from '../../domain/money';
import type { BaseUnit } from '../../domain/units';
import { countForm, fmtInt, fmtMilli, fmtQty } from '../../lib/format';
import { t } from '../../lib/i18n';
import type { OutboxOp } from '../../lib/outbox';
import { flockDayTransport, type DayValues, type FlockSummary } from '../../lib/repo/flocks';

// نصوص الجولة المشتركة بين الجولة اليومية (محفوظة للفتح بلا نت) وزيارة يوم من صفحة القاعة (حزمة القاعات، كلمة المالك 2026-11-16):
// ملف صغير بينهما، حتى لا تجرّ صفحة القاعة الجولة كلّها إلى حزمتها.

export const loadTransport = async () => flockDayTransport;

/** مجموع اليوم حتى الآن بخانات الجولة: النافق والمستبعد أعداد، والعلف بالآلاف، والبيض null ما لم يُسجَّل. */
export interface SoFar {
  dead: number;
  culled: number;
  feedKg: bigint | null;
  eggsTotal: number | null;
  eggsBroken: number | null;
  /**
   * 0036: سُجّلت هلاكات اليوم (تُدخل مرّة ثمّ تتضلّل): علم الخادم (dead_entered، وخادم قبل 0036: في اليوم هلاكات، كما ملأته الهجرة)، أو عملية على هذا
   * الجهاز تحملها (هلاكات اليوم، أو مجموع اليوم أو زيارة بنافق أو مستبعد).
   */
  deadEntered: boolean;
  /** على هذا الجهاز عملية لم تُرفع تحمل هلاكات اليوم. */
  deadPending: boolean;
  /** 0038: هلاكات اليوم لكلّ قسم في قاعة مقسومة (المحفوظة، أو عملية هذا الجهاز قبل تسجيلها)، أو null. */
  deadParts: number[] | null;
}

const milli = (text: string | null | undefined): bigint | null => {
  const value = text ? parseDecimal(text, 3) : null;
  return value ? toScale(value, 3) : null;
};
const add = (sum: number | null, more: number | null): number | null => (more === null ? sum : (sum ?? 0) + more);
const addMilli = (sum: bigint | null, more: bigint | null): bigint | null => (more === null ? sum : (sum ?? 0n) + more);

/**
 * مجموع اليوم حتى الآن (0032): المحفوظ (صفّ اليوم) ثمّ عمليات هذا الجهاز لذلك اليوم بترتيبها — الزيارة الجديدة تُضاف، ومجموع اليوم القديم
 * (save_flock_day مخزّنة قبل 0032) يحلّ محلّ خاناته المكتوبة، وتعديل زيارة محفوظة أو إلغاؤها لا يُعرف فرقه هنا فيبقى للخادم. والزيارة الجديدة
 * في الطريق (sending) أو المجهولة (unknown) ربّما صارت في المحفوظ بقراءة بعدها، فلا تُضاف: عدّها مرّتين يرفض بالفحص قبل الحفظ رقماً صحيحاً؛
 * والمنتظرة والمعلّقة بالهويّة أو الاشتراك لم تصل الخادم يقيناً.
 * وهلاكات اليوم مرّة (set_flock_dead، 0036) تُضاف إلى نافق يوم لم تُسجَّل هلاكاته وحده، كما يفعل الخادم (يوم سُجّلت هلاكاته لا يُكتب فيه شيء): فلا تُعدّ
 * مرّتين ولو كانت في المحفوظ بقراءة بعدها؛ والغاز بنوعيه والكاز خارج مجموع اليوم.
 */
export function soFar(
  saved: (Pick<DayValues, 'dead' | 'culled' | 'feedKg' | 'eggsTotal' | 'eggsBroken'> & { deadEntered?: boolean | null; deadParts?: number[] | null }) | null,
  ops: readonly OutboxOp[],
): SoFar {
  const total: SoFar = {
    dead: saved?.dead ?? 0,
    culled: saved?.culled ?? 0,
    feedKg: saved?.feedKg ?? null,
    eggsTotal: saved?.eggsTotal ?? null,
    eggsBroken: saved?.eggsBroken ?? null,
    deadEntered: saved === null ? false : (saved.deadEntered ?? (saved.dead ?? 0) + (saved.culled ?? 0) > 0),
    deadPending: false,
    deadParts: saved?.deadParts ?? null,
  };
  const enter = () => {
    total.deadEntered = true;
    total.deadPending = true;
  };
  for (const op of [...ops].sort((a, b) => a.createdAt - b.createdAt)) {
    // مجموع اليوم من الهلاكات والزيارة ومجموع اليوم القديم وحدها: الغاز بنوعيه والكاز (0037) والتسويق بنوعيه والرصيد السابق (0042) خارجه.
    if (op.fn !== 'set_flock_dead' && op.fn !== 'save_flock_visit' && op.fn !== 'save_flock_day') continue;
    if (op.fn === 'set_flock_dead') {
      if (!total.deadEntered) {
        total.dead += op.payload.dead;
        // أقسام اليوم من العملية نفسها (0038): لا تُضاف إلى يوم سُجّل، كالمجموع.
        if (op.payload.parts) total.deadParts = [...op.payload.parts];
      }
      enter();
      continue;
    }
    if (op.fn === 'save_flock_visit') {
      const visit = op.payload;
      if (!visit.void && (visit.dead !== null || visit.culled !== null)) enter();
      if (op.baseVersion !== null || visit.void || op.state === 'sending' || op.state === 'unknown') continue;
      total.dead += visit.dead ?? 0;
      total.culled += visit.culled ?? 0;
      total.feedKg = addMilli(total.feedKg, milli(visit.feed_kg));
      total.eggsTotal = add(total.eggsTotal, visit.eggs_total);
      total.eggsBroken = add(total.eggsBroken, visit.eggs_broken);
      continue;
    }
    const day = op.payload;
    if ((day.dead ?? null) !== null || (day.culled ?? null) !== null) enter();
    // تصحيح الورقة لقاعة مقسومة يحمل أقسامه مع مجموعه (0038).
    if (day.dead_parts) total.deadParts = [...day.dead_parts];
    total.dead = day.dead ?? total.dead;
    total.culled = day.culled ?? total.culled;
    total.feedKg = milli(day.feed_kg) ?? total.feedKg;
    total.eggsTotal = day.eggs_total ?? total.eggsTotal;
    total.eggsBroken = day.eggs_broken ?? total.eggsBroken;
  }
  return total;
}

/** غاز اليوم حتى الآن (0036): المحفوظ، أو null، ثمّ عمليات هذا الجهاز لليوم بترتيبها. */
export interface GasSoFar {
  /** القناني كما يجب أن تُرى، أو null: لم يُسجَّل غاز اليوم. */
  cylinders: number | null;
  /** على هذا الجهاز عملية غاز لم تُرفع. */
  pending: boolean;
  /** قناني إضافات في الطريق أو مجهولة النتيجة: لا تُعدّ في cylinders (ربّما صارت في المحفوظ)، وتُقال وحدها (مراجعة 0036 R8). */
  unsure: number;
  /** معرّفات الإضافات المعدودة في cylinders (بعد آخر تصحيح): ما يراه من يكتب تصحيح الورقة الآن (GasOp.seen، مراجعة 0042 F2). */
  seen: string[];
}

/**
 * التصحيح (set_flock_gas) يحلّ محلّ المجموع، والإضافة (add_flock_gas) تُضاف إليه؛ والإضافة في الطريق أو المجهولة ربّما صارت في المحفوظ بقراءة بعدها
 * فلا تُضاف (كالزيارة الجديدة)، والتصحيح يُطبَّق في كلّ حالاته (تطبيقه مرّتين القيمة نفسها).
 */
export function gasSoFar(saved: number | null, ops: readonly OutboxOp[]): GasSoFar {
  const total: GasSoFar = { cylinders: saved, pending: false, unsure: 0, seen: [] };
  for (const op of [...ops].sort((a, b) => a.createdAt - b.createdAt)) {
    if (op.fn === 'set_flock_gas') {
      total.cylinders = op.payload.cylinders;
      total.pending = true;
      total.seen = [];
    } else if (op.fn === 'add_flock_gas') {
      total.pending = true;
      if (op.state === 'sending' || op.state === 'unknown') total.unsure += op.payload.add;
      else {
        total.cylinders = (total.cylinders ?? 0) + op.payload.add;
        total.seen.push(op.id);
      }
    }
  }
  return total;
}

/** تسويق اليوم حتى الآن بالبيض (0042): المحفوظ، أو null، ثمّ عمليات هذا الجهاز لليوم بترتيبها. */
export interface EggsOutSoFar {
  /** البيض كما يجب أن يُرى، أو null: لم يُسجَّل تسويق اليوم (أو مُسح). */
  eggs: number | null;
  /** على هذا الجهاز عملية تسويق لم تُرفع. */
  pending: boolean;
  /** بيض إضافات في الطريق أو مجهولة النتيجة: لا يُعدّ في eggs (ربّما صار في المحفوظ)، ويُقال وحده كالغاز. */
  unsure: number;
  /** معرّفات الإضافات المعدودة في eggs كالغاز (EggsOutOp.seen). */
  seen: string[];
}

/**
 * كالغاز (gasSoFar): التصحيح من الورقة (set_flock_eggs_out) يحلّ محلّ المجموع، والإضافة من الجولة (add_flock_eggs_out) تُضاف إليه، والإضافة في الطريق أو
 * المجهولة لا تُضاف (ربّما صارت في المحفوظ بقراءة بعدها).
 */
export function eggsOutSoFar(saved: number | null, ops: readonly OutboxOp[]): EggsOutSoFar {
  const total: EggsOutSoFar = { eggs: saved, pending: false, unsure: 0, seen: [] };
  for (const op of [...ops].sort((a, b) => a.createdAt - b.createdAt)) {
    if (op.fn === 'set_flock_eggs_out') {
      total.eggs = op.payload.eggs_out;
      total.pending = true;
      total.seen = [];
    } else if (op.fn === 'add_flock_eggs_out') {
      total.pending = true;
      if (op.state === 'sending' || op.state === 'unknown') total.unsure += op.payload.eggs_out_add;
      else {
        total.eggs = (total.eggs ?? 0) + op.payload.eggs_out_add;
        total.seen.push(op.id);
      }
    }
  }
  return total;
}

/** عملية على هذا الجهاز تغيّر رصيد البيض: إنتاج اليوم أو مكسوره (مجموع اليوم أو زيارة)، أو التسويق، أو الرصيد السابق. */
function touchesEggs(op: OutboxOp): boolean {
  if (op.fn === 'set_flock_eggs_out' || op.fn === 'add_flock_eggs_out' || op.fn === 'set_flock_eggs_opening') return true;
  if (op.fn === 'save_flock_day' || op.fn === 'save_flock_visit') return (op.payload.eggs_total ?? null) !== null || (op.payload.eggs_broken ?? null) !== null || (op.fn === 'save_flock_visit' && op.payload.void);
  return false;
}

/** إضافةٌ تُعدّ على أيّ يوم بلا معرفة المحفوظ فيه: زيارة جديدة، أو بيض سُوّق الآن. */
const additive = (op: OutboxOp): boolean => (op.fn === 'save_flock_visit' && op.baseVersion === null && !op.payload.void) || op.fn === 'add_flock_eggs_out';

/**
 * رصيد البيض الآن كما يُرى في الجولة وجدول الحقل (0042): رصيد الخادم في القراءة (flock_summary.eggs_balance، حتى يوم القراءة) وفوقه فرق ما على هذا الجهاز
 * ولم يُرفع (الإنتاج − المكسور − التسويق كما يعدّها soFar وeggsOutSoFar): ليوم القراءة على ما حُفظ فيه، وليوم الجولة إن كان بعده إضافاتُه وحدها؛ أو null: لم
 * يرسله الخادم (لحم، أو خادم قبل 0042). وما لا يُعرف فرقه هنا (تصحيح الورقة ليوم آخر، والرصيد السابق، وتعديل زيارة) يُقال: other.
 */
export function eggsBalanceNow(flock: FlockSummary, readDay: string, today: string, ops: readonly OutboxOp[]): { eggs: number; other: boolean } | null {
  if (flock.eggsBalance === null) return null;
  const own = ops.filter((op) => op.flockId === flock.id && touchesEggs(op));
  let eggs = flock.eggsBalance;
  const read = own.filter((op) => op.day === readDay);
  const day = soFar(flock.today, read);
  const out = eggsOutSoFar(flock.eggsOutToday, read);
  eggs += (day.eggsTotal ?? 0) - (flock.today?.eggsTotal ?? 0) - ((day.eggsBroken ?? 0) - (flock.today?.eggsBroken ?? 0)) - ((out.eggs ?? 0) - (flock.eggsOutToday ?? 0));
  const later = today > readDay ? own.filter((op) => op.day === today && additive(op)) : [];
  const more = soFar(null, later);
  eggs += (more.eggsTotal ?? 0) - (more.eggsBroken ?? 0) - (eggsOutSoFar(null, later).eggs ?? 0);
  const other = own.some((op) => op.fn === 'set_flock_eggs_opening' || (op.day !== readDay && !later.includes(op)) || (op.day === readDay && op.fn === 'save_flock_visit' && (op.baseVersion !== null || op.payload.void)));
  return { eggs, other };
}

/**
 * «جولة اليوم سُجّلت» لقاعة (مراجعة 0036 R6، الرئيسية وجدول الحقل): هلاكات يوم القراءة سُجّلت في الخادم (dead_entered، أو خادم قبل 0036: فيه هلاكات)،
 * أو على هذا الجهاز عملية لم تُرفع تحملها — كما تقفلها الجولة؛ لا صفّ اليوم وحده (بيض البيّاض وحده كان يعدّها).
 */
export const deathsIn = (flock: FlockSummary, day: string, pending: readonly OutboxOp[]): boolean => soFar(flock.today, pending.filter((op) => op.flockId === flock.id && op.day === day)).deadEntered;

/**
 * كمية العلف بوحدة أساسه بالفصحى وبفواصل الآلاف: «2,500 كغم» (الكيلو اختصار ثابت ولو تجاوز الطنّ، كعمود الورقة)، و«لتران»، و«5 لترات». هنا (محفوظ للفتح
 * بلا نت) لـ«أُرسل اليوم» في الجولة، ولإرسال العلف في حزمة القاعات.
 */
export const feedAmount = (qty: Milli, unit: BaseUnit): string => (unit === 'kg' ? t('sheet.feed.kg', '{qty} كغم', { qty: fmtMilli(qty) }) : fmtQty(qty, unit).main);

/** القناني بالفصحى: «قنينة واحدة»، «قنينتان»، «3 قناني»، «11 قنينة»، و«لا قناني» للصفر. */
export function cylindersText(n: number): string {
  if (n === 0) return t('round.gas.none_count', 'لا قناني');
  if (n === 1) return t('round.gas.one', 'قنينة واحدة');
  if (n === 2) return t('round.gas.two', 'قنينتان');
  const form = countForm(n);
  return form === 'few' ? t('round.gas.few', '{n} قناني', { n: fmtInt(n) }) : t('round.gas.many', '{n} قنينة', { n: fmtInt(n) });
}

/**
 * stale_visit بجملة (رفّ المراجعة وتنبيه الحفظ). الخادم يرجع الزيارة كما هي عنده (ملغاة: voided، إن أُلغيت من جهاز آخر)، أو null حين لا زيارة
 * بهذا المعرّف عنده (لم تصل: رُدّت إضافتها أو لم تُحفظ).
 */
export function staleVisitText(server: unknown): string {
  if (server === null || typeof server !== 'object') return t('visits.stale.missing', 'لم تصل هذه الزيارة إلى الخادم (رُدّت إضافتها أو لم تُحفظ)، فلا شيء فيه يُعدَّل أو يُلغى.');
  if ((server as { voided?: unknown }).voided === true) return t('round.review.gone_visit', 'أُلغيت هذه الزيارة من جهاز آخر قبل أن يصل طلبك، فلم يُكتب شيء.');
  return t('round.review.stale_visit', 'تغيّرت هذه الزيارة من جهاز آخر قبل أن يصل طلبك، فلم يُكتب فوقها.');
}

/** «اليوم حتى الآن» لخانة: العدد بفواصله، والعلف بالكيلو، و«—» لما لم يُسجَّل. */
export function soFarText(total: SoFar, field: keyof RoundText): string {
  if (field === 'feedKg') return total.feedKg === null ? '—' : fmtMilli(total.feedKg);
  const value = field === 'dead' ? total.dead : field === 'culled' ? total.culled : field === 'eggsTotal' ? total.eggsTotal : total.eggsBroken;
  return value === null ? '—' : fmtInt(value);
}

/** سبب ركن عملية (جواب parked وflock_day_rejects) بجملة: للجولة وورقة القاعة ورفّ المراجعة. */
export function parkText(reason: string | null): string {
  switch (reason) {
    case 'flock_closed':
      return t('sheet.park.closed', 'كانت الوجبة مغلقة حين وصل');
    case 'flock_void':
      // 0037: جولة من جهاز لم يعرف بعدُ أنّ القاعة حُذفت (كأنّها لم تكن) تُركن ولا تُكتب.
      return t('sheet.park.void', 'كانت قاعة الوجبة محذوفة حين وصل');
    case 'out_of_scope':
      return t('sheet.park.scope', 'لم يكن لمن أرسله وصول إلى القاعة');
    case 'period_locked':
      return t('sheet.park.locked', 'كان اليوم في فترة حسابات مقفلة');
    case 'date_too_old':
      return t('sheet.park.old', 'كان اليوم أقدم من سبعة أيام قبل أن يُرفع هذا الحدّ');
    case 'dead_recorded':
      // 0036: زيارة بهلاكات ليوم سُجّلت هلاكاته (تُدخل مرّة في اليوم) لا تُضاف إليها؛ تصحيحها من ورقة القاعة بالقلم.
      return t('sheet.park.dead_recorded', 'سُجّلت هلاكات هذا اليوم قبلها، فلم تُضف إليها؛ وتصحيحها من صفحة القاعة ← ✎ تعديل الجدول');
    default:
      return t('sheet.park.other', 'رُدّ من الخادم');
  }
}

export const amountText = (value: bigint | string | null | undefined): string => {
  if (value === null || value === undefined) return '';
  if (typeof value === 'bigint') return decimalText(value, 3).replace(/\.?0+$/, '');
  return value.replace(/\.?0+$/, '');
};
export const countText = (value: number | null | undefined): string => (value === null || value === undefined ? '' : String(value));

export function errorText(error: RoundError, liveStart: number): string {
  switch (error) {
    case 'bad_count':
      return t('round.error.bad_count', 'اكتب عدداً صحيحاً: صفر أو أكثر.');
    case 'bad_amount':
      return t('round.error.bad_amount', 'اكتب كمية صحيحة بثلاث مراتب عشرية على الأكثر، مثل 1250.5.');
    case 'live_negative':
      return t('round.error.live_negative', 'النافق والمستبعد أكثر من الطيور الحيّة بداية اليوم ({live}).', { live: fmtInt(liveStart) });
    // الجولة تكتب الإنتاج كارتوناً وطبقة (0042)، وهي قارئ هذه الرسائل الوحيد.
    case 'eggs_need_total':
      return t('round.error.eggs_need_total', 'اكتب الإنتاج (كارتوناً أو طبقة) قبل المكسور.');
    case 'eggs_over_total':
      return t('round.error.eggs_over_total', 'المكسور أكثر من الإنتاج المكتوب في هذه الجولة.');
    case 'cracked_need_total':
      return t('round.error.cracked_need_total', 'في هذه الزيارة بيض مشعور يبقى كما هو، فاكتب مجموع البيض.');
    case 'cracked_over_total':
      return t('round.error.cracked_over_total', 'المكسور والمشعور معاً أكثر من مجموع البيض (المشعور في هذه الزيارة يبقى كما هو).');
    case 'eggs_over_live':
      return t('round.error.eggs_over_live', 'البيض أكثر من الدجاج الحيّ بداية اليوم ({live})، والنسبة فوق 100% غلط إدخال.', { live: fmtInt(liveStart) });
    case 'eggs_on_broiler':
      return t('round.error.eggs_on_broiler', 'لا بيض لفوج لحم.');
  }
}
