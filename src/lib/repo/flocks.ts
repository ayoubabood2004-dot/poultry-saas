import type { SupabaseClient } from '@supabase/supabase-js';
import type { Day } from '../../domain/dates';
import { parseDecimal, toScale } from '../../domain/decimal';
import type { FlockKind } from '../../domain/flocks';
import { MAX_SECTIONS, validParts } from '../../domain/sections';
import type { Milli } from '../../domain/money';
import type { BaseUnit } from '../../domain/units';
import { IdentityError, RejectedError, ZeroRowsError } from '../errors';
import { warmly } from '../keptOwner';
import type { OutboxOp, SendResult, Transport } from '../outbox';
import './constraints-flocks';
import { authed, call, classifyPostgrest, explained, send, type PostgrestFailure } from './core';
import { feedArgs, hallSheetArgs, parseFeedSent } from './sheetFeed';

// حقول اللحم والبيض (المرحلة 2، النسخة الأولى بكلمة المالك 2026-10-31؛ الهجرة 0012_flocks_daily): القاعات كتابة مباشرة مثل المخازن،
// والأفواج والجولة والأوزان دوالّ (open_flock وsave_flock_day وrecord_flock_weight)، والقراءة من دالّتين بلا مال (flocks_overview
// وflock_detail). ملف كسول تستورده شاشات الحقول مباشرةً (write-guard PAGE_MODULES)، وبيه ناقل الطابور (flockDayTransport): الجولة
// الوحيدة اللي تدخل الطابور بلا نت (FOUNDATION ٥٧٨).

export class FlockShapeError extends Error {
  constructor(readonly field: string) {
    super(`flock_shape:${field}`);
    this.name = 'FlockShapeError';
  }
}

export type Row = Record<string, unknown>;

export const record = (value: unknown, field: string): Row => {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) throw new FlockShapeError(field);
  return value as Row;
};
const list = (value: unknown, field: string): Row[] => {
  if (!Array.isArray(value)) throw new FlockShapeError(field);
  return value.map((entry) => record(entry, field));
};
export const str = (row: Row, field: string): string => {
  const value = row[field];
  if (typeof value !== 'string' || value === '') throw new FlockShapeError(field);
  return value;
};
const optStr = (row: Row, field: string): string | null => (row[field] === null || row[field] === undefined ? null : str(row, field));
export const int = (row: Row, field: string): number => {
  const value = row[field];
  if (typeof value !== 'number' || !Number.isInteger(value)) throw new FlockShapeError(field);
  return value;
};
const optInt = (row: Row, field: string): number | null => (row[field] === null || row[field] === undefined ? null : int(row, field));
const flag = (row: Row, field: string): boolean => {
  if (typeof row[field] !== 'boolean') throw new FlockShapeError(field);
  return row[field] as boolean;
};
/** رقم عشري نصّاً من الخادم بمراتبه (العلف 3، النسبة 2، الوزن 1، FCR 3) ← عدد صحيح بوحدة 10⁻ˢ، أو null. */
const scaled = (row: Row, field: string, scale: number): bigint | null => {
  const text = optStr(row, field);
  if (text === null) return null;
  const value = parseDecimal(text, scale);
  if (value === null) throw new FlockShapeError(field);
  return toScale(value, scale);
};
const kindOf = (row: Row, field = 'kind'): FlockKind => {
  const value = row[field];
  if (value !== 'broiler' && value !== 'layer') throw new FlockShapeError(field);
  return value;
};

// ─── مفاتيح الجولة (0036، عقد الجزء D) بقراءة صارمة: الرقم العشري نصّ بأرقام غربية بلا فواصل (كورقة القاعة)، واليوم yyyy-mm-dd ────────────────
const WIRE_DECIMAL = /^-?[0-9]+(?:\.[0-9]+)?$/u;
const DAY_TEXT = /^\d{4}-\d{2}-\d{2}$/u;
/** رقم عشري من السلك بمراتبه حتى scale، أو null للقيمة null؛ وغيرهما شكل غريب. */
const wire = (row: Row, field: string, scale: number): bigint | null => {
  if (row[field] === null) return null;
  const text = str(row, field);
  const value = WIRE_DECIMAL.test(text) ? parseDecimal(text, scale) : null;
  if (value === null) throw new FlockShapeError(field);
  return toScale(value, scale);
};
const wireRequired = (row: Row, field: string, scale: number): bigint => {
  const value = wire(row, field, scale);
  if (value === null) throw new FlockShapeError(field);
  return value;
};
const BASE_UNITS: readonly BaseUnit[] = ['kg', 'L', 'pc'];
const pick = <T extends string>(row: Row, field: string, allowed: readonly T[]): T => {
  if (!allowed.includes(row[field] as T)) throw new FlockShapeError(field);
  return row[field] as T;
};
const unitOf = (row: Row, field: string): BaseUnit => pick(row, field, BASE_UNITS);
/** مفتاح أضافته 0036 لقارئ قائم: غيابه (خادم قبلها أو نسخة جهاز قديمة) null، ووجوده بشكله وإلّا رُفض. */
const since0036 = <T>(row: Row, field: string, read: (row: Row, field: string) => T): T | null => (row[field] === undefined ? null : read(row, field));
/**
 * أعداد الأقسام (0038): null، أو عدد صحيح غير سالب لكلّ قسم من قسمين إلى أربعة؛ وغيره شكل غريب. والغائب (خادم قبل 0038 أو نسخة جهاز منه) null كما
 * since0036.
 */
export const partsOf = (row: Row, field: string): number[] | null => {
  const value = row[field];
  if (value === undefined || value === null) return null;
  if (!Array.isArray(value) || !validParts(value)) throw new FlockShapeError(field);
  return [...value];
};

/**
 * خانات اليوم كما انحفظت: العلف بالآلاف (غرام)، والحرارة بالأعشار؛ null = ما انسجّلت. والماء (water_l) خارج الشاشات (كلمة المالك
 * 2026-11-11: الماء ثابت)، فعموده باقٍ في القاعدة ولا يُقرأ هنا؛ وناقل الطابور يرسل water_l لعملية قديمة تحمله كما هي.
 */
export interface DayValues {
  dead: number | null;
  culled: number | null;
  feedKg: bigint | null;
  tempMin: bigint | null;
  tempMax: bigint | null;
  eggsTotal: number | null;
  eggsCracked: number | null;
  eggsBroken: number | null;
  note: string | null;
}

export interface DayRow extends DayValues {
  onDate: Day;
  version: number;
  /** 0038: هلاكات اليوم لكلّ قسم في قاعة مقسومة (مجموعها dead)، أو null: قاعة غير مقسومة أو خادم قبل 0038. */
  deadParts: number[] | null;
  /**
   * 0036: «سُجّلت هلاكات اليوم» (الجولة تُدخلها مرّة ثمّ تتضلّل)، أو null: خادم قبل 0036 أو نسخة جهاز منه. والغائب يُقرأ في الجولة كما ملأته الهجرة
   * القائمة: سُجّلت إن كان في اليوم هلاكات.
   */
  deadEntered: boolean | null;
}

export function parseDayRow(value: unknown): DayRow {
  const row = record(value, 'day');
  return {
    onDate: str(row, 'on_date'),
    version: int(row, 'version'),
    deadEntered: since0036(row, 'dead_entered', flag),
    deadParts: partsOf(row, 'dead_parts'),
    dead: optInt(row, 'dead'),
    culled: optInt(row, 'culled'),
    feedKg: scaled(row, 'feed_kg', 3),
    tempMin: scaled(row, 'temp_min', 1),
    tempMax: scaled(row, 'temp_max', 1),
    eggsTotal: optInt(row, 'eggs_total'),
    eggsCracked: optInt(row, 'eggs_cracked'),
    eggsBroken: optInt(row, 'eggs_broken'),
    note: optStr(row, 'note'),
  };
}

export interface FlockSummary {
  id: string;
  kind: FlockKind;
  breed: string | null;
  status: 'preparing' | 'active' | 'closed';
  version: number;
  placedOn: Day | null;
  placedCount: number | null;
  /** العمر عند التسكين بالأيام كما حُفظ (يرسله الخادم منذ 0012)؛ null لجواب بلا المفتاح. نافذة تعديل الفوج تبدأ منه. */
  ageDaysAtPlacement: number | null;
  ageDays: number | null;
  daysSincePlacement: number | null;
  deadTotal: number;
  culledTotal: number;
  live: number;
  liveStartToday: number;
  /** بالمئات (125 = 1.25٪). */
  mortalityPct: bigint | null;
  /** غرامات. */
  feedKgTotal: bigint;
  feedDays: number;
  feedSpanDays: number;
  /** avgG بالأعشار (18500 = 1,850.0 غرام). */
  lastWeight: { onDate: Day; sampleCount: number; avgG: bigint } | null;
  /** بالآلاف (1523 = 1.523)؛ من صافي العلف المرسل (0036)، وnull بسطر علف بلا كتلة، أو بلا صافٍ موجب، أو بطيور حيّة لم تُوزن، أو بلا حيّ موزون ولا مبيع. */
  fcr: bigint | null;
  today: DayRow | null;
  eggsToday: number | null;
  /** بالمئات؛ null = ما انسجّل بيض اليوم («—» مو صفر، القاعدة 32). */
  hdepToday: bigint | null;
  rejectsPending: number;
  /** 0038: عدد طيور كلّ قسم في قاعة مقسومة (مجموعه العدد الداخل)، أو null: غير مقسومة أو خادم قبل 0038. */
  sectionCounts: number[] | null;
  /** 0038: هلاكات كلّ قسم في الوجبة كلّها (الباقي فيه = عدده − هلاكاته)، أو null. */
  sectionDead: number[] | null;
  /** 0036 (الجولة): قناني غاز اليوم، أو null: لم يُسجَّل غاز اليوم (أو خادم قبل 0036). */
  gasToday: number | null;
  /** نسخة صفّ غاز اليوم، أو null: لا صفّ. */
  gasTodayVersion: number | null;
  /** علف اليوم المرسل لهذه القاعة بالكيلو (بالآلاف)، أو null: لم يُرسل علف اليوم (أو خادم قبل 0036). */
  feedTodayKg: Milli | null;
  /** علف اليوم لكلّ مادّة بوحدة أساسها، بترتيب أوّل إرسال؛ وخادم قبل 0036: []. */
  feedToday: FeedTodayLine[];
  /** مادّة آخر علف حيّ أُرسل لهذه القاعة (تُختار مسبقاً في الجولة)، أو null. */
  lastFeedItemId: string | null;
  /** 0042 (البيّاض): مكسور اليوم بالبيض، أو null: لم يُسجَّل (أو لحم، أو خادم قبل 0042). */
  eggsBrokenToday: number | null;
  /** 0042: تسويق اليوم بالبيض، أو null: لم يُسجَّل (أو مُسح). */
  eggsOutToday: number | null;
  /** 0042: نسخة صفّ تسويق اليوم، أو null: لا صفّ. */
  eggsOutTodayVersion: number | null;
  /** 0042: رصيد البيض الآن (رصيد سابق + الإنتاج − المكسور − التسويق حتى اليوم)، وقد يكون سالباً؛ أو null (لحم، أو خادم قبل 0042). */
  eggsBalance: number | null;
}

/**
 * سطر «أُرسل اليوم» لمادّة: الكمية بوحدة أساسها بالآلاف؛ وcarry: منقول إليها من الوجبة السابقة يوم تسكينها (لا صرف من المخزن)، وسطوره أوّلاً، ومجموع اليوم
 * (feedTodayKg) يعدّه مرّة واحدة.
 */
export interface FeedTodayLine {
  itemId: string;
  itemName: string;
  qty: Milli;
  unit: BaseUnit;
  carry: boolean;
}

const STATUSES = ['preparing', 'active', 'closed'] as const;

/** حدّ الخادم لبيض يوم وللرصيد السابق (0042). */
const MAX_EGGS = 10_000_000;

/**
 * مفاتيح البيض في ملخّص الفوج (0042، عقد «د»): الغياب null (لحمٌ، أو خادم قبلها، أو نسخة جهاز منه)، والموجود بشكله: المكسور والتسويق من صفر إلى
 * 10,000,000، والتسويق بنسخة صفّه (الممسوح صفّه باقٍ بنسخة وعدد null، درس ABA)، والرصيد عدد صحيح بإشارته.
 */
function eggKeys(row: Row): Pick<FlockSummary, 'eggsBrokenToday' | 'eggsOutToday' | 'eggsOutTodayVersion' | 'eggsBalance'> {
  const count = (field: string): number | null => {
    const value = since0036(row, field, optInt) ?? null;
    if (value !== null && (value < 0 || value > MAX_EGGS)) throw new FlockShapeError(field);
    return value;
  };
  const eggsOutToday = count('eggs_out_today');
  const eggsOutTodayVersion = since0036(row, 'eggs_out_today_version', optInt) ?? null;
  if (eggsOutTodayVersion !== null && eggsOutTodayVersion < 1) throw new FlockShapeError('eggs_out_today_version');
  if (eggsOutToday !== null && eggsOutTodayVersion === null) throw new FlockShapeError('eggs_out_today_version');
  return { eggsBrokenToday: count('eggs_broken_today'), eggsOutToday, eggsOutTodayVersion, eggsBalance: since0036(row, 'eggs_balance', optInt) ?? null };
}

/** مفاتيح الجولة في ملخّص الفوج (0036): الغياب كلّه null و[] (خادم قبلها)، والموجود بشكله. */
function roundKeys(row: Row): Pick<FlockSummary, 'gasToday' | 'gasTodayVersion' | 'feedTodayKg' | 'feedToday' | 'lastFeedItemId'> {
  const gasToday = since0036(row, 'gas_today', optInt) ?? null;
  if (gasToday !== null && (gasToday < 0 || gasToday > 1000)) throw new FlockShapeError('gas_today');
  const gasTodayVersion = since0036(row, 'gas_today_version', optInt) ?? null;
  if (gasTodayVersion !== null && gasTodayVersion < 1) throw new FlockShapeError('gas_today_version');
  // الغاز الممسوح يبقى صفّه بنسخة وعدد null (درس ABA)، والعدد بلا نسخة لا.
  if (gasToday !== null && gasTodayVersion === null) throw new FlockShapeError('gas_today_version');
  const feedTodayKg = since0036(row, 'feed_today_kg', (r, f) => wire(r, f, 3)) ?? null;
  if (feedTodayKg !== null && feedTodayKg < 0n) throw new FlockShapeError('feed_today_kg');
  const feedToday =
    since0036(row, 'feed_today', (r, f) =>
      list(r[f], f).map((line) => {
        const qty = wireRequired(line, 'qty', 3);
        if (qty <= 0n) throw new FlockShapeError('qty');
        return { itemId: str(line, 'item_id'), itemName: str(line, 'item_name'), qty, unit: unitOf(line, 'unit'), carry: line.carry === undefined ? false : flag(line, 'carry') };
      }),
    ) ?? [];
  return { gasToday, gasTodayVersion, feedTodayKg, feedToday, lastFeedItemId: since0036(row, 'last_feed_item_id', optStr) ?? null };
}

export function parseFlock(value: unknown): FlockSummary {
  const row = record(value, 'flock');
  const status = row.status;
  if (!STATUSES.includes(status as (typeof STATUSES)[number])) throw new FlockShapeError('status');
  const weight = row.last_weight === null || row.last_weight === undefined ? null : record(row.last_weight, 'last_weight');
  return {
    id: str(row, 'id'),
    kind: kindOf(row),
    breed: optStr(row, 'breed'),
    status: status as FlockSummary['status'],
    version: int(row, 'version'),
    placedOn: optStr(row, 'placed_on'),
    placedCount: optInt(row, 'placed_count'),
    ageDaysAtPlacement: optInt(row, 'age_days_at_placement'),
    ageDays: optInt(row, 'age_days'),
    daysSincePlacement: optInt(row, 'days_since_placement'),
    deadTotal: int(row, 'dead_total'),
    culledTotal: int(row, 'culled_total'),
    live: int(row, 'live'),
    liveStartToday: int(row, 'live_start_today'),
    mortalityPct: scaled(row, 'mortality_pct', 2),
    feedKgTotal: scaled(row, 'feed_kg_total', 3) ?? 0n,
    feedDays: int(row, 'feed_days'),
    feedSpanDays: int(row, 'feed_span_days'),
    lastWeight: weight ? { onDate: str(weight, 'on_date'), sampleCount: int(weight, 'sample_count'), avgG: scaled(weight, 'avg_g', 1) ?? 0n } : null,
    fcr: scaled(row, 'fcr', 3),
    today: row.today === null || row.today === undefined ? null : parseDayRow(row.today),
    eggsToday: optInt(row, 'eggs_today'),
    hdepToday: scaled(row, 'hdep_today', 2),
    rejectsPending: optInt(row, 'rejects_pending') ?? 0,
    sectionCounts: partsOf(row, 'section_counts'),
    sectionDead: partsOf(row, 'section_dead'),
    ...roundKeys(row),
    ...eggKeys(row),
  };
}

export interface HallView {
  id: string;
  name: string;
  capacity: number | null;
  version: number;
  /** 0038: أقسام القاعة (1 = غير مقسومة، حتى 4)؛ خادم قبل 0038: 1. */
  sections: number;
  flock: FlockSummary | null;
}

export interface SiteView {
  id: string;
  name: string;
  divisionId: string;
  kind: FlockKind;
  /** can('flock.manage'): «أضف قاعة» و«افتح فوجاً» تظهر بس معها، والمنع الحقيقي بالخادم. */
  canManage: boolean;
  halls: HallView[];
}

/** وحدة إرسال لمادّة علف: كم من وحدة الأساس فيها، بالمليون (factor_to_base بستّ مراتب). */
export interface FeedUnit {
  id: string;
  name: string;
  baseQty: bigint;
}

/**
 * علف في «رصيد العلف» (0036، flocks_overview.feed_items = أعلاف ورقة القاعة بلا last): «عندك» أكبر ما يأخذه إرسال واحد (أكبر مخزن علف واحد فيه
 * المادّة اليوم)، ووحداتها بترتيب الخادم (الكيس أوّلاً). بلا مال.
 */
export interface FeedItem {
  itemId: string;
  name: string;
  baseUnit: BaseUnit;
  /** بوحدة الأساس بالآلاف. */
  onHand: Milli;
  units: FeedUnit[];
}

function feedItemOf(row: Row): FeedItem {
  return {
    itemId: str(row, 'item_id'),
    name: str(row, 'name'),
    baseUnit: unitOf(row, 'base_unit'),
    onHand: wireRequired(row, 'on_hand', 3),
    units: list(row.units, 'units').map((unit) => {
      const baseQty = wireRequired(unit, 'base_qty', 6);
      if (baseQty <= 0n) throw new FlockShapeError('base_qty');
      return { id: str(unit, 'id'), name: str(unit, 'name'), baseQty };
    }),
  };
}

export interface FlocksOverview {
  /** يوم بغداد بالخادم (app_today) لحظة القراءة. */
  today: Day;
  sites: SiteView[];
  /** أعلاف «رصيد العلف» للجولة (0036)؛ وخادم قبل 0036 أو نسخة جهاز منه: []. */
  feedItems: FeedItem[];
}

/** أقسام القاعة من 1 إلى 4، والغائب (خادم قبل 0038) 1. */
export function sectionsOf(hall: Row): number {
  if (hall.sections === undefined) return 1;
  const sections = int(hall, 'sections');
  if (sections < 1 || sections > MAX_SECTIONS) throw new FlockShapeError('sections');
  return sections;
}

export function parseOverview(value: unknown): FlocksOverview {
  const json = record(value, 'overview');
  return {
    today: str(json, 'today'),
    feedItems: since0036(json, 'feed_items', (row, field) => list(row[field], field).map(feedItemOf)) ?? [],
    sites: list(json.sites, 'sites').map((site) => ({
      id: str(site, 'id'),
      name: str(site, 'name'),
      divisionId: str(site, 'division_id'),
      kind: kindOf(site),
      canManage: flag(site, 'can_manage'),
      halls: list(site.halls, 'halls').map((hall) => ({
        id: str(hall, 'id'),
        name: str(hall, 'name'),
        capacity: optInt(hall, 'capacity'),
        version: int(hall, 'version'),
        sections: sectionsOf(hall),
        flock: hall.flock === null || hall.flock === undefined ? null : parseFlock(hall.flock),
      })),
    })),
  };
}

/** جواب flocks_overview كما هو (JSON): الجهاز يحفظه للفتح بلا نت ويقراه بـparseOverview. */
export function loadOverviewJson(): Promise<unknown> {
  return call<unknown>('flocks_overview');
}

export async function loadOverview(): Promise<FlocksOverview> {
  return parseOverview(await loadOverviewJson());
}

export interface DayLine extends DayRow {
  liveStart: number;
  liveEnd: number;
  hdep: bigint | null;
  /** 0028: المباع بفاتورة يومه وفرق العدّ يومه (سبب نزول الحيّ غير النافق والمستبعد)؛ وخادم قبل 0028 بلا مفتاحيهما صفر. */
  sold: number;
  countDiff: number;
}

export interface FlockDetail {
  flock: FlockSummary & { hallId: string; hallName: string; siteId: string; siteName: string; closedOn: Day | null; closeNote: string | null };
  canManage: boolean;
  canSave: boolean;
  /** أحدث أوّلاً. */
  days: DayLine[];
  weights: { onDate: Day; sampleCount: number; avgG: bigint; version: number }[];
}

export function parseDetail(value: unknown): FlockDetail {
  const json = record(value, 'detail');
  const flock = record(json.flock, 'flock');
  return {
    flock: {
      ...parseFlock(flock),
      hallId: str(flock, 'hall_id'),
      hallName: str(flock, 'hall_name'),
      siteId: str(flock, 'site_id'),
      siteName: str(flock, 'site_name'),
      closedOn: optStr(flock, 'closed_on'),
      closeNote: optStr(flock, 'close_note'),
    },
    canManage: flag(json, 'can_manage'),
    canSave: flag(json, 'can_save'),
    days: list(json.days, 'days').map((row) => ({
      ...parseDayRow(row),
      liveStart: int(row, 'live_start'),
      liveEnd: int(row, 'live_end'),
      hdep: scaled(row, 'hdep', 2),
      sold: optInt(row, 'sold') ?? 0,
      countDiff: optInt(row, 'count_diff') ?? 0,
    })),
    weights: list(json.weights, 'weights').map((row) => ({ onDate: str(row, 'on_date'), sampleCount: int(row, 'sample_count'), avgG: scaled(row, 'avg_g', 1) ?? 0n, version: int(row, 'version') })),
  };
}

// ─── علف القاعة وسجلّ صرفها (0019) ─────────────────────────────────────────────────────────────────────────────
// flock_feed: المصروف للقاعة من المخزن وسطر لكلّ صرف (0036، جواب المالك «عوف سالفة العلف الماكول»: المستهلك المسجّل والباقي المحسوب منه لا يُقرآن،
// ومفتاحاهما في الخادم بقيمهما للواجهة المنشورة). تقرؤه شاشة الفوج (محفوظة) وصفحة الصرف (المخزن)،
// فهنا بأدوات هذا الملف لا في flockIssues (ما يُصرف والصرف وإلغاؤه، لحزمة المخزون وحدها). والمال يغيب مفتاحه لغير أدوار الكلفة، وخاناته قد
// تأتي null (درس WP7).

export type CostKind = 'feed' | 'medicine' | 'vaccine' | 'fuel' | 'other';
const COST_KINDS: readonly CostKind[] = ['feed', 'medicine', 'vaccine', 'fuel', 'other'];
const qty3 = (row: Row, field: string): bigint => {
  const value = scaled(row, field, 3);
  if (value === null) throw new FlockShapeError(field);
  return value;
};
const moneyOf = (row: Row): Row | null => (row.money === undefined || row.money === null ? null : record(row.money, 'money'));

export interface FeedIssue {
  id: string;
  docNo: string;
  issuedOn: Day;
  status: 'posted' | 'void';
  itemId: string;
  itemName: string;
  costKind: CostKind;
  qty: bigint;
  baseUnit: BaseUnit;
  warehouseId: string;
  warehouseName: string;
  voidedOn: Day | null;
  voidReason: string | null;
  /**
   * «ألغِ» لهذا الصرف بعينه (void ونطاق مخزنه وفوجه): مدير حقل وحده لا يلغي صرفاً من مخزن المعمل ولو ألغى غيره. مفتاح السطر اختياريّ (عقد
   * 0019 الأوّل بلاه)، وغيابه = لا إلغاء.
   */
  canVoid: boolean;
  /** null: المال مخفيّ عن هذا الدور؛ value بالفلس، وقد يأتي null. */
  money: { value: bigint | null } | null;
}

export interface FlockFeed {
  flockId: string;
  flockStatus: FlockSummary['status'];
  hallName: string;
  today: Day;
  /** مجموع العلف المصروف بالكيلوغرام بالآلاف (اللتر بلقطة كثافته، والقطعة خارجه). */
  issuedFeedKg: bigint;
  /** سطور العلف المصروف بلا كتلة (سائل بلا كثافة، أو قطعة بلا وزن قطعة) خارج الكيلو. */
  issuedUnweighed: number;
  /** الأحدث أوّلاً. */
  issues: FeedIssue[];
  more: boolean;
  /** void والفوج غير مغلق: عمود الإلغاء؛ و«ألغِ» لكلّ سطر من canVoid السطر نفسه. */
  canVoid: boolean;
  /** null لغير أدوار الكلفة. */
  money: { issuedValue: bigint | null } | null;
}

export function parseFlockFeed(value: unknown): FlockFeed {
  const json = record(value, 'flock_feed');
  const box = moneyOf(json);
  const unweighed = int(json, 'unweighed_feed_lines');
  if (unweighed < 0) throw new FlockShapeError('unweighed_feed_lines');
  return {
    flockId: str(json, 'flock_id'),
    flockStatus: pick(json, 'flock_status', STATUSES),
    hallName: str(json, 'hall_name'),
    today: str(json, 'today'),
    issuedFeedKg: qty3(json, 'issued_feed_kg'),
    issuedUnweighed: unweighed,
    issues: list(json.issues, 'issues').map((row) => {
      const money = moneyOf(row);
      return {
        id: str(row, 'id'),
        docNo: str(row, 'doc_no'),
        issuedOn: str(row, 'issued_on'),
        status: pick(row, 'status', ['posted', 'void'] as const),
        itemId: str(row, 'item_id'),
        itemName: str(row, 'item_name'),
        costKind: pick(row, 'cost_kind', COST_KINDS),
        qty: qty3(row, 'qty'),
        baseUnit: pick(row, 'base_unit', BASE_UNITS),
        warehouseId: str(row, 'warehouse_id'),
        warehouseName: str(row, 'warehouse_name'),
        voidedOn: optStr(row, 'voided_on'),
        voidReason: optStr(row, 'void_reason'),
        canVoid: row.can_void === undefined ? false : flag(row, 'can_void'),
        money: money ? { value: scaled(money, 'value', 2) } : null,
      };
    }),
    more: flag(json, 'more'),
    canVoid: flag(json, 'can_void'),
    money: box ? { issuedValue: scaled(box, 'issued_value', 2) } : null,
  };
}

export async function loadFlockFeed(flockId: string): Promise<FlockFeed> {
  return parseFlockFeed(await call<unknown>('flock_feed', { p_flock: flockId }));
}

export async function loadFlockDetail(flockId: string): Promise<FlockDetail> {
  return parseDetail(await call<unknown>('flock_detail', { p_flock: flockId }));
}

// ─── القاعات: كتابة مباشرة (مثل المخازن) بـupdatedRows وبشرط النسخة ─────────────────────────────────────────────────────

export type Raw = { data: unknown; error: PostgrestFailure | null; status: number };
type Failed = PostgrestFailure & { status: number };
export const withStatus = (answer: Raw) => ({ data: answer.data as Row | Row[] | null, error: answer.error ? { ...answer.error, status: answer.status } : null });
const failed = (error: unknown): error is Failed => typeof error === 'object' && error !== null && typeof (error as Failed).status === 'number';

/** نفس written بـinventory.ts (ما ينستورد منه: حزمته مستثناة من التثبيت المسبق، والحقول بالتثبيت المسبق). */
export async function written(make: (db: SupabaseClient) => Promise<Row[]>): Promise<Row> {
  const { result, wasOnline } = await send(
    async (db): Promise<{ rows: Row[]; error: PostgrestFailure | null; status: number }> => {
      try {
        return { rows: await make(db), error: null, status: 200 };
      } catch (error) {
        if (!failed(error)) throw error;
        return { rows: [], error, status: error.status };
      }
    },
    (answer) => [answer],
    null /* not-kept: كتابة */,
  );
  if (result.error) throw await explained(classifyPostgrest(result.error, result.status, 'table', wasOnline));
  const [row] = result.rows;
  if (!row) throw new ZeroRowsError();
  return row;
}

// القاعة تُنشأ وتُعدَّل من repo/hallAdmin (0038)؛ وإخفاؤها (أرشفتها) صار «احذف القاعة» (0039، repo/hallDelete: delete_hall بنداء واحد يلغي فوجها القائم
// ويعيد ما صُرف له إلى المخزن ثمّ يخفيها)، فلا كتابة مباشرة لعمود archived_at من هنا بعد.

// ─── الأفواج والأوزان: دوالّ بمرجع الجهاز ──────────────────────────────────────────────────────────────────────────────

/** وزن العيّنة ليوم (بنت بس، مو بالطابور): avgG بالأعشار. إعادة نفس اليوم تستبدله. */
export async function recordFlockWeight(flockId: string, day: Day, sampleCount: number, avgG: string, clientRef: string): Promise<void> {
  await call<unknown>('record_flock_weight', { p_flock: flockId, p_date: day, p_sample_count: sampleCount, p_avg_g: avgG, p_client_ref: clientRef });
}

// ─── الزيارات (0032): زيارة في اليوم بمعرّفها ونسختها، ومجموع اليوم صفّ flock_daily كما هو ───────────────────────────────────
// visit_json في كلّ جواب وقارئ (عقد 0032): العلف نصّ بثلاث مراتب، والنافق والمستبعد أعداد (0 لا null)، والمصدر visit أو day_total
// (من save_flock_day) أو legacy (التحويل)، وby اسم الكاتب أو null. يقرؤه ناقل الطابور (جواب save_flock_visit) وقارئ round_visits.

export type VisitSource = 'visit' | 'day_total' | 'legacy';
const VISIT_SOURCES: readonly VisitSource[] = ['visit', 'day_total', 'legacy'];

export interface FlockVisit {
  id: string;
  flockId: string;
  onDate: Day;
  /** وقت التسجيل على الجهاز (ISO كما أرسله الخادم). */
  recordedAt: string;
  dead: number;
  culled: number;
  /** بالآلاف (غرام)؛ null = بلا علف. */
  feedKg: bigint | null;
  eggsTotal: number | null;
  eggsCracked: number | null;
  eggsBroken: number | null;
  note: string | null;
  source: VisitSource;
  version: number;
  voided: boolean;
  by: string | null;
}

export function parseVisit(value: unknown): FlockVisit {
  const row = record(value, 'visit');
  const recordedAt = str(row, 'recorded_at');
  if (!Number.isFinite(Date.parse(recordedAt))) throw new FlockShapeError('recorded_at');
  const on = str(row, 'on');
  if (!/^\d{4}-\d{2}-\d{2}$/u.test(on)) throw new FlockShapeError('on');
  return {
    id: str(row, 'id'),
    flockId: str(row, 'flock_id'),
    onDate: on,
    recordedAt,
    dead: int(row, 'dead'),
    culled: int(row, 'culled'),
    feedKg: scaled(row, 'feed_kg', 3),
    eggsTotal: optInt(row, 'eggs_total'),
    eggsCracked: optInt(row, 'eggs_cracked'),
    eggsBroken: optInt(row, 'eggs_broken'),
    note: optStr(row, 'note'),
    source: pick(row, 'source', VISIT_SOURCES),
    version: int(row, 'version'),
    voided: flag(row, 'voided'),
    by: optStr(row, 'by'),
  };
}

/**
 * جواب save_flock_visit ← نتيجة الطابور: saved بزيارته (نسختها تُرفع لعمليات الزيارة نفسها اللاحقة) وصفّ يومها بعدها أو null، وparked،
 * وstale_visit بالزيارة كما هي في الخادم (ملغاة voided: true إن أُلغيت من جهاز آخر)، أو null: لا زيارة بهذا المعرّف فيه (لم تصل). شكل غريب يرمي
 * فتبقى العملية بالطابور.
 */
export function visitAnswer(value: unknown): SendResult {
  const answer = record(value, 'save_flock_visit');
  if (answer.status === 'saved') {
    const visit = parseVisit(answer.visit);
    // صفّ اليوم بعدها أو null (لا زيارة حيّة)؛ غيابه شكل غريب (parseDayRow يرمي).
    if (answer.day !== null) parseDayRow(answer.day);
    return { kind: 'saved', version: visit.version, visit: answer.visit, day: answer.day };
  }
  if (answer.status === 'parked') return { kind: 'parked', reason: parkReason(answer) };
  if (answer.status === 'stale_visit') {
    if (answer.server !== null) parseVisit(answer.server);
    return { kind: 'stale_visit', server: answer.server };
  }
  throw new FlockShapeError('status');
}

// ─── ناقل الطابور: save_flock_day وsave_flock_visit وset_flock_gas، وset_flock_dead وadd_flock_gas (0036)، وset_flock_kerosene (0037) بمرجع العملية ──

/** سبب الركن من جواب parked (flock_closed وout_of_scope وperiod_locked، وdate_too_old من خادم قبل 0035)، أو null بلا سبب. */
const parkReason = (answer: Row): string | null => (typeof answer.reason === 'string' && answer.reason !== '' ? answer.reason : null);

/** جواب save_flock_day ← نتيجة الطابور (saved وstale_day وparked)؛ شكل غريب يرمي فتبقى العملية بالطابور. */
export function dayAnswer(value: unknown): SendResult {
  const answer = record(value, 'save_flock_day');
  if (answer.status === 'saved') return { kind: 'saved', version: int(answer, 'version') };
  if (answer.status === 'parked') return { kind: 'parked', reason: parkReason(answer) };
  if (answer.status === 'stale_day') return { kind: 'stale_day', server: answer.server ?? null };
  throw new FlockShapeError('status');
}

/**
 * خانة يومٍ بنسخة صفّها كما في أجوبة كتّابها بالطابور (الغاز {on, cylinders, version}، 0035؛ والكاز {on, liters, version}، 0037؛ والتسويق
 * {on, eggs, version}، 0042، flock_eggs_out_json): العدد صحيح من صفر إلى حدّه، وبلا صفّ (مسحٌ لما لم يُكتب) العدد والنسخة فارغان معاً، وصفٌّ نسخته 1
 * فأكثر (مراجعة 2026-11-27: كان يرمي فيعلق الطابور كلّه)؛ شكل غريب يرمي.
 */
function dayAmount<K extends string>(value: unknown, what: string, key: K, max: number): { on: Day; version: number | null } & Record<K, number | null> {
  const row = record(value, what);
  const on = str(row, 'on');
  if (!DAY_TEXT.test(on)) throw new FlockShapeError('on');
  const amount = optInt(row, key);
  if (amount !== null && (amount < 0 || amount > max)) throw new FlockShapeError(key);
  const version = optInt(row, 'version');
  if (version === null ? amount !== null : version < 1) throw new FlockShapeError('version');
  return { on, [key]: amount, version } as { on: Day; version: number | null } & Record<K, number | null>;
}

/** غاز اليوم كما في جواب set_flock_gas: {on, cylinders, version}؛ شكل غريب يرمي. */
export const parseGas = (value: unknown) => dayAmount(value, 'gas', 'cylinders', 1000);

/** كاز اليوم كما في جواب set_flock_kerosene (0037): {on, liters, version}؛ شكل غريب يرمي. */
export const parseKerosene = (value: unknown) => dayAmount(value, 'kerosene', 'liters', 20000);

/** تسويق اليوم كما في جواب set_flock_eggs_out وadd_flock_eggs_out (0042): {on, eggs, version}؛ شكل غريب يرمي. */
export const parseEggsOut = (value: unknown) => dayAmount(value, 'eggs_out', 'eggs', MAX_EGGS);

/** الرصيد السابق كما في جواب set_flock_eggs_opening (0042): {eggs, version}، ولم يُكتب قطّ: بيض فارغ ونسخة 0؛ شكل غريب يرمي. */
export function parseEggsOpening(value: unknown): { eggs: number | null; version: number } {
  const row = record(value, 'eggs_opening');
  const eggs = optInt(row, 'eggs');
  if (eggs !== null && (eggs < 0 || eggs > MAX_EGGS)) throw new FlockShapeError('eggs');
  const version = int(row, 'version');
  if (version < 0 || (eggs !== null && version < 1)) throw new FlockShapeError('version');
  return { eggs, version };
}

/**
 * جواب كاتب خانةٍ بنسخة صفّها بالطابور ← نتيجته: saved بنسخة الصفّ (ومعه الخانة كما حُفظت في النتيجة باسم keep: الكاز والتسويق والرصيد السابق، وغاز
 * الإضافة)، وstale بقيمة الخادم (للكاتب الذي يُشرط بالنسخة وحده)، وparked بسببه؛ شكل غريب يرمي فتبقى العملية بالطابور.
 */
function rowAnswer(
  value: unknown,
  fn: string,
  field: string,
  parse: (value: unknown) => { version: number | null },
  stale: 'stale_gas' | 'stale_kerosene' | 'stale_eggs_out' | 'stale_eggs_opening' | null,
  keep: 'gas' | 'kerosene' | 'eggsOut' | 'eggsOpening' | null,
): SendResult {
  const answer = record(value, fn);
  if (answer.status === 'saved') {
    const version = parse(answer[field]).version;
    return keep ? ({ kind: 'saved', version, [keep]: answer[field] } as SendResult) : { kind: 'saved', version };
  }
  if (stale && answer.status === stale) {
    parse(answer.server);
    return { kind: stale, server: answer.server };
  }
  if (answer.status === 'parked') return { kind: 'parked', reason: parkReason(answer) };
  throw new FlockShapeError('status');
}

/** جواب set_flock_gas (0035) ← نتيجة الطابور: saved بنسخة صفّ الغاز، وstale_gas بقيمة الخادم، وparked بسببه. */
export const gasAnswer = (value: unknown): SendResult => rowAnswer(value, 'set_flock_gas', 'gas', parseGas, 'stale_gas', null);

/** جواب set_flock_kerosene (0037) ← نتيجة الطابور: saved بنسخة صفّ الكاز (ومعه الكاز كما حُفظ)، وstale_kerosene بقيمة الخادم، وparked بسببه. */
export const keroseneAnswer = (value: unknown): SendResult => rowAnswer(value, 'set_flock_kerosene', 'kerosene', parseKerosene, 'stale_kerosene', 'kerosene');

/**
 * جواب set_flock_dead (0036، عقد D2) ← نتيجة الطابور: saved بصفّ اليوم بعدها (نسخته لمجموع اليوم بعدها، كالزيارة)، وdead_recorded بصفّ اليوم كما هو
 * (سُجّلت هلاكاته قبلها برقم آخر: لم يُكتب شيء)، وparked بسببه. صارم: صفّ اليوم بعد الجواب «سُجّلت» دائماً؛ وشكل غريب يرمي فتبقى العملية بالطابور.
 */
export function deadAnswer(value: unknown): SendResult {
  const answer = record(value, 'set_flock_dead');
  if (answer.status === 'saved' || answer.status === 'dead_recorded') {
    const day = parseDayRow(answer.day);
    if (!DAY_TEXT.test(day.onDate) || day.deadEntered !== true) throw new FlockShapeError('dead_entered');
    return answer.status === 'saved' ? { kind: 'saved', version: day.version, day: answer.day } : { kind: 'dead_recorded', server: answer.day };
  }
  if (answer.status === 'parked') return { kind: 'parked', reason: parkReason(answer) };
  throw new FlockShapeError('status');
}

/** ما بعد إضافةٍ (add_flock_gas وadd_flock_eggs_out) يُحفظ صفّه بواحد على الأقلّ: إضافةٌ لا تترك عدداً شكلٌ غريب. */
const added =
  <T extends { version: number | null }>(parse: (value: unknown) => T, key: keyof T & string) =>
  (value: unknown): T => {
    const row = parse(value);
    const amount = row[key];
    if (typeof amount !== 'number' || amount < 1) throw new FlockShapeError(key);
    return row;
  };

/**
 * جواب add_flock_gas (0036، عقد D3) ← نتيجة الطابور: saved بغاز اليوم بعد الإضافة (نسخته لتصحيح الورقة بعدها، وعدده قنينة على الأقلّ)، وparked بسببه؛ شكل
 * غريب يرمي فتبقى العملية بالطابور.
 */
export const gasAddAnswer = (value: unknown): SendResult => rowAnswer(value, 'add_flock_gas', 'gas', added(parseGas, 'cylinders'), null, 'gas');

/**
 * جواب set_flock_eggs_out وadd_flock_eggs_out (0042) ← نتيجة الطابور: saved بنسخة صفّ التسويق ومعه التسويق كما حُفظ (eggs_out، كالكاز وغاز الإضافة؛
 * والإضافة تترك بيضة على الأقلّ)، وstale_eggs_out بقيمة الخادم للتصحيح وحده، وparked بسببه.
 */
export const eggsOutAnswer = (value: unknown, fn: 'set_flock_eggs_out' | 'add_flock_eggs_out'): SendResult =>
  fn === 'set_flock_eggs_out' ? rowAnswer(value, fn, 'eggs_out', parseEggsOut, 'stale_eggs_out', 'eggsOut') : rowAnswer(value, fn, 'eggs_out', added(parseEggsOut, 'eggs'), null, 'eggsOut');

/** جواب set_flock_eggs_opening (0042) ← نتيجة الطابور: saved ومعه الرصيد السابق كما حُفظ (eggs_opening)، وstale_eggs_opening بقيمة الخادم، وparked. */
export const eggsOpeningAnswer = (value: unknown): SendResult =>
  rowAnswer(value, 'set_flock_eggs_opening', 'eggs_opening', parseEggsOpening, 'stale_eggs_opening', 'eggsOpening');

/**
 * يرفع عملية جولة (p_queued = true: فوج انقفل أو قاعة طلعت من النطاق أو تاريخ صار قديماً ← parked بـflock_day_rejects بدل
 * الرفض، فالجهاز يبطّل الإعادة). الرفض المقصود rejected برمزه وتلميحه، والهويّة identity_rejected، والاشتراك المنتهي صنفه. فشل
 * الشبكة والمهلة والتزاحم يرمي: النتيجة مجهولة والطابور يحسمها بنفس المرجع.
 */
export async function sendFlockDay(op: OutboxOp): Promise<SendResult> {
  let answer: unknown;
  try {
    if (op.fn === 'set_flock_gas') {
      answer = await call<unknown>('set_flock_gas', {
        p_flock: op.flockId,
        p_on: op.day,
        p_cylinders: op.payload.cylinders,
        p_expected_version: op.baseVersion,
        p_client_ref: op.id,
        p_queued: true,
      });
    } else if (op.fn === 'set_flock_kerosene') {
      // كاز اليوم باللتر (0037) بنسخة صفّه كالغاز.
      answer = await call<unknown>('set_flock_kerosene', {
        p_flock: op.flockId,
        p_on: op.day,
        p_liters: op.payload.liters,
        p_expected_version: op.baseVersion,
        p_client_ref: op.id,
        p_queued: true,
      });
    } else if (op.fn === 'set_flock_eggs_out') {
      // تسويق اليوم بالبيض (0042) بنسخة صفّه كالكاز.
      answer = await call<unknown>('set_flock_eggs_out', {
        p_flock: op.flockId,
        p_on: op.day,
        p_eggs: op.payload.eggs_out,
        p_expected_version: op.baseVersion,
        p_client_ref: op.id,
        p_queued: true,
      });
    } else if (op.fn === 'add_flock_eggs_out') {
      // بيض سُوّق الآن يُضاف إلى تسويق اليوم (0042) كقناني الغاز: كلّ إضافة بمرجعها.
      answer = await call<unknown>('add_flock_eggs_out', { p_flock: op.flockId, p_on: op.day, p_add: op.payload.eggs_out_add, p_client_ref: op.id, p_queued: true });
    } else if (op.fn === 'set_flock_eggs_opening') {
      // رصيد البيض السابق للوجبة (0042) بنسخته على الوجبة؛ يوم العملية يوم التسكين ولا يُرسل.
      answer = await call<unknown>('set_flock_eggs_opening', {
        p_flock: op.flockId,
        p_eggs: op.payload.eggs_opening,
        p_expected_version: op.baseVersion,
        p_client_ref: op.id,
        p_queued: true,
      });
    } else if (op.fn === 'set_flock_dead') {
      // هلاكات اليوم مرّة (0036): العدد كما كُتب، والمرجع معرّف العملية.
      // وفي قاعة مقسومة (0038) هلاكات كلّ قسم: المعامل يُرسل معها وحدها (خادم قبل 0038 لا يعرفه).
      answer = await call<unknown>('set_flock_dead', {
        p_flock: op.flockId,
        p_on: op.day,
        p_dead: op.payload.dead,
        p_client_ref: op.id,
        p_queued: true,
        ...(op.payload.parts ? { p_parts: op.payload.parts } : {}),
      });
    } else if (op.fn === 'add_flock_gas') {
      // قناني أُرسلت الآن تُضاف إلى مجموع اليوم (0036): كلّ إضافة بمرجعها، فإعادتها لا تضاعفها.
      answer = await call<unknown>('add_flock_gas', { p_flock: op.flockId, p_on: op.day, p_add: op.payload.add, p_client_ref: op.id, p_queued: true });
    } else if (op.fn === 'save_flock_visit') {
      // الزيارة بمحتواها كاملاً: الإضافة (نسخة null)، والتعديل بنسختها، والإلغاء (p_void) بنسختها.
      const v = op.payload;
      answer = await call<unknown>('save_flock_visit', {
        p_visit: v.visitId,
        p_flock: op.flockId,
        p_date: op.day,
        p_recorded_at: v.recordedAt,
        p_dead: v.dead,
        p_culled: v.culled,
        p_feed_kg: v.feed_kg,
        p_eggs_total: v.eggs_total,
        p_eggs_cracked: v.eggs_cracked,
        p_eggs_broken: v.eggs_broken,
        p_note: v.note,
        p_base_version: op.baseVersion,
        p_void: v.void,
        p_client_ref: op.id,
        p_queued: true,
      });
    } else if (op.fn === 'send_flock_feed') {
      // علف «يُكتب ويُصرف لاحقاً» (المرحلة ٣ «ع»): الطلب كما يرسله الإرسال المباشر حرفاً (sheetFeed.feedArgs)، ومرجعه معرّف العملية؛ والإعادة بالمرجع
      // والمعرّفات نفسها لا تصرف مرّتين (ref_claim وفحص «نفسه» بالمعرّف). لا ركن له: يُصرف من «رصيد العلف» بتاريخ وصوله، أو يُرفض بسببه إلى رفّ المراجعة.
      const qty = parseDecimal(op.payload.qty, 3);
      if (!qty) throw new FlockShapeError('qty');
      answer = await call<unknown>(
        'send_flock_feed',
        feedArgs({ clientRef: op.id, issueId: op.payload.issueId, lineId: op.payload.lineId, flockId: op.flockId, itemId: op.payload.itemId, qty: toScale(qty, 3), forDay: op.payload.forDay }),
      );
    } else {
      const p = op.payload;
      answer = await call<unknown>('save_flock_day', {
        p_flock: op.flockId,
        p_date: op.day,
        p_dead: p.dead ?? null,
        p_culled: p.culled ?? null,
        p_feed_kg: p.feed_kg ?? null,
        p_water_l: p.water_l ?? null,
        p_temp_min: p.temp_min ?? null,
        p_temp_max: p.temp_max ?? null,
        p_eggs_total: p.eggs_total ?? null,
        p_eggs_cracked: p.eggs_cracked ?? null,
        p_eggs_broken: p.eggs_broken ?? null,
        p_note: p.note ?? null,
        p_base_version: op.baseVersion,
        p_client_ref: op.id,
        p_queued: true,
        // 0038: هلاكات كلّ قسم مع مجموعها، والمعامل معها وحدها (خادم قبل 0038 لا يعرفه).
        ...(p.dead_parts ? { p_dead_parts: p.dead_parts } : {}),
      });
    }
  } catch (error) {
    if (error instanceof IdentityError) return { kind: 'identity_rejected' };
    if (error instanceof RejectedError) return error.code === 'subscription_expired' ? { kind: 'subscription_expired' } : { kind: 'rejected', code: error.code, hint: error.hint };
    throw error;
  }
  switch (op.fn) {
    case 'set_flock_gas':
      return gasAnswer(answer);
    case 'set_flock_kerosene':
      return keroseneAnswer(answer);
    case 'set_flock_eggs_out':
    case 'add_flock_eggs_out':
      return eggsOutAnswer(answer, op.fn);
    case 'set_flock_eggs_opening':
      return eggsOpeningAnswer(answer);
    case 'set_flock_dead':
      return deadAnswer(answer);
    case 'add_flock_gas':
      return gasAddAnswer(answer);
    case 'save_flock_visit':
      return visitAnswer(answer);
    case 'save_flock_day':
      return dayAnswer(answer);
    case 'send_flock_feed':
      // المستند بعد محلّله (شكل غريب يرمي: النتيجة تُحسم بالمرجع نفسه كغيره).
      return { kind: 'saved', version: null, feed: parseFeedSent(answer) };
  }
}

export const flockDayTransport: Transport = {
  async currentUserId() {
    try {
      return (await authed()).userId;
    } catch { // swallow-ok: جلسة ما انعرفت = ماكو جلسة، فالطابور ما يرفع شي
      return null;
    }
  },
  send: sendFlockDay,
  // نفس المرجع ونفس الحقول = نفس الجواب المحفوظ (ref_claim)، أو تنفيذها الآن إذا الأولى ما وصلت: فالحسم بالمرجع هو الإرسال نفسه،
  // والطابور يرسل بعد ما يفحص الهويّة لصق الإرسال (null هنا = «اسأل بالإرسال»).
  lookup: async () => null,
  // ورقة قاعةٍ حُفظ لها علف من الطابور تُقرأ من جديد في الخلفية (المرحلة ٣ «ع»): نسختها على الجهاز تتحدّث بما صُرف. القراءة خامٌ بمعاملات قراءة الورقة
  // نفسها (hallSheetArgs) بلا محلّلها: نسخة الجهاز تُحفظ في call بالاسم والمعاملات قبل أيّ محلّل (عقد «ن»)، والجواب لا يُعرض هنا. واستيراد hallSheet
  // (ولو كسولاً) يفصله حزمةً تذكرها حزمة الإقلاع (sheetFeed).
  // والقراءة تسخينٌ (warmly): تحفظ النسخة ولا تُنسب إلى الصفحة المفتوحة، فتعذّرها لا يسجّل «المعروض من نسخة» على صفحة لا تعرضها (شريط كاذب)، ونجاحها
  // لا يمحو شريط ورقةٍ ما زالت تعرض نسختها (مراجعة «ع» أ، M3).
  reread: (flockId) => warmly(() => call<unknown>('hall_sheet', hallSheetArgs(flockId))),
};
