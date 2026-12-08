import { CloudOff, Send } from 'lucide-react';
import { Suspense, useEffect, useId, useMemo, useRef, useState, type ComponentType, type KeyboardEvent, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { PageHeader } from '../../components/PageHeader';
import { Button } from '../../components/ui/Button';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { DataTable, Num } from '../../components/ui/DataTable';
import { LoadFailed } from '../../components/ui/LoadFailed';
import { Notice } from '../../components/ui/Notice';
import { localDay } from '../../domain/dates';
import { parseDecimal, toScale } from '../../domain/decimal';
import type { Milli } from '../../domain/money';
import { MAX_EGGS, readEggs, type EggsTextError } from '../../domain/eggs';
import { readGasAdd, readVisit, type FlockKind, type GasAddError } from '../../domain/flocks';
import { can } from '../../domain/permissions';
import { describeError, NotConnectedError, RejectedError } from '../../lib/errors';
import { fedStore, patchKept, rememberFed, withSaved } from '../../lib/farmCopy';
import { countForm, fmtDay, fmtInt, fmtMilli } from '../../lib/format';
import { t } from '../../lib/i18n';
import { onlineStore } from '../../lib/online';
import { openOutbox, removeReview, saveRounds, type EnqueueInput, type FeedOp, type OutboxOp, type ReviewEntry, type SendResult, type Stamp } from '../../lib/outbox';
import { useDirtyForm } from '../../lib/pwa/dirty';
import { parseOverview, type FlockSummary, type FlocksOverview } from '../../lib/repo/flocks';
import type { FeedSent } from '../../lib/repo/hallSheet';
import { ackRuns, refreshRoundQueue, roundQueueStore, stampKey, uploadRounds, type RoundRun } from '../../lib/roundUploads';
import { useSession } from '../../lib/session';
import { useStore } from '../../lib/store';
import { useQueue } from './deviceQueue';
import { CARD_CLASS, givePath, LINK_CLASS } from './feed';
import './round.css';
import { eggsPhrase } from './eggsText';
import {
  cylindersText,
  eggsBalanceNow,
  eggsOutSoFar,
  errorText,
  feedAmount,
  gasSoFar,
  loadTransport,
  parkText,
  soFar,
  soFarText,
  staleVisitText,
  type EggsOutSoFar,
  type GasSoFar,
  type SoFar,
} from './roundText';
import { farmPath, farmTitle, hallLabel, hallPath, roundLazies, useOverview, useStamp, type RoundFeedProps } from './shared';

// الجولة اليومية (FOUNDATION ٧٨٢–٧٨٣ و٨١٦؛ وعقد 0036 الجزء R، كلمة المالك 2026-11-24 بصورة الجولة): بطاقة لكلّ قاعة فيها فوج قائم، أقسامها جنباً إلى
// جنب في الشاشة العريضة (ثلاثة أعمدة من 1024) وبعضها تحت بعض في الهاتف، بأصناف موجودة (لا صنف Tailwind جديد: CSS الإقلاع بسقفه):
// - الهلاكات مرّة في اليوم: قبل تسجيلها خانة، وبعده («سُجّلت هلاكات اليوم» من الخادم، أو عملية على هذا الجهاز لم تُرفع) صندوق مضلَّل مقفول برقمها وطريق
//   التصحيح (صفحة القاعة ← ✎ تعديل)؛ تُحفظ بالطابور (set_flock_dead) ولا تُضاف إلى ما سُجّل أبداً.
// - العلف: بطاقات أعلاف «رصيد العلف» بـ«عندك» وإرسال فوريّ لليوم (RoundFeed)، وفوقها «أُرسل اليوم»؛ وبلا اتصال يُحفظ على الجهاز (المرحلة ٣ «ع») ويُعرض
//   «على الجهاز» حتى يُصرف من «رصيد العلف» بتاريخ وصوله، وما لم يكفه الرصيد وقتها يُردّ إلى رفّ المراجعة بسببه ولا يُعاد وحده.
// - الغاز (اختياريّ): «قناني أُرسلت الآن» تُضاف إلى مجموع اليوم (add_flock_gas، بالطابور بلا نت)، وتحتها مجموع اليوم.
// - وللبيّاض البيض (عقد 0042، رسالة المالك 2026-12-05): «الإنتاج» كارتوناً وطبقة يُضاف زيارةً (save_flock_visit بالبيض وحده، eggs_total بالبيض)، و«المكسور»
//   بيضاً معه، و«التسويق» كارتوناً وطبقة يُضاف إلى تسويق اليوم (add_flock_eggs_out بالطابور)؛ وتحت كلّ خانة «اليوم حتى الآن» بالكارتون والطبقة، والرصيد الآن.
// زرّ «احفظ الجولة» واحد ثابت أسفل الشاشة يسمّي عدد القاعات، يحفظ ما كُتب لكلّ قاعة بالطابور ثمّ يرفعه بالرافع الواحد (roundUploads)؛ والعلف ليس منه (زرّه
// في بطاقته). Enter في خانة ينقل إلى الخانة نفسها في القاعة التالية (لا حفظ). وفوقها تذكير لقاحات النوع، وتحتها رفّ «جولات تحتاج مراجعة». وخرجت من
// الجولة «كلّ القاعات» (الخانة الواحدة والاختيار والصرف للمختارة) و«زيارات اليوم» (التصحيح من ورقة القاعة)، والدواء من «أضف للقاعة» في كلّ بطاقة.

type RowStatus = 'saved' | 'device' | 'parked' | 'review' | 'held';

/** خانات القاعة كما كُتبت: '' = فارغة (لا شيء يُرسل). وفي قاعة مقسومة (0038) خانة هلاكات لكلّ قسم (dead1..dead4) بدل dead. */
interface RoundEntry {
  dead: string;
  dead1: string;
  dead2: string;
  dead3: string;
  dead4: string;
  gas: string;
  /** إنتاج البيض (0042): كراتين وطبقات تُرسل بيضاً (eggs_total) في زيارة. */
  prodCartons: string;
  prodTrays: string;
  eggsBroken: string;
  /** تسويق البيض (0042): كراتين وطبقات تُضاف بيضاً إلى تسويق اليوم. */
  outCartons: string;
  outTrays: string;
}

type EntryField = keyof RoundEntry;
/** خانات هلاكات الأقسام بترتيبها (ق1 … ق4). */
const PART_FIELDS = ['dead1', 'dead2', 'dead3', 'dead4'] as const;
type PartField = (typeof PART_FIELDS)[number];
/** خانات هلاكات أقسام القاعة (بعدد أقسامها)، أو [] لقاعة غير مقسومة. */
const partFields = (flock: FlockSummary): PartField[] => PART_FIELDS.slice(0, flock.sectionCounts?.length ?? 0);
/** «ق1». */
const sectionName = (index: number): string => t('round.section', 'ق{n}', { n: fmtInt(index + 1) });

/** علف اليوم كما قرأته الجولة: مجموعه بالكيلو (أو null: لم يُرسل) وسطر لكلّ مادّة. */
interface SentToday {
  kg: Milli | null;
  lines: FlockSummary['feedToday'];
}

const EMPTY_ENTRY: RoundEntry = { dead: '', dead1: '', dead2: '', dead3: '', dead4: '', gas: '', prodCartons: '', prodTrays: '', eggsBroken: '', outCartons: '', outTrays: '' };
const ENTRY_FIELDS: EntryField[] = ['dead', 'dead1', 'dead2', 'dead3', 'dead4', 'gas', 'prodCartons', 'prodTrays', 'eggsBroken', 'outCartons', 'outTrays'];
/** خانات بيض البيّاض في الجولة (0042). */
const EGG_FIELDS: EntryField[] = ['prodCartons', 'prodTrays', 'eggsBroken', 'outCartons', 'outTrays'];
const typed = (value: string): boolean => value.trim() !== '';
/** كُتبت هلاكات القاعة: خانتها، أو خانة قسم من أقسامها في قاعة مقسومة. */
const deadTyped = (flock: FlockSummary, entry: RoundEntry): boolean => {
  const parts = partFields(flock);
  return parts.length > 0 ? parts.some((field) => typed(entry[field])) : typed(entry.dead);
};
/** ما كُتب في هلاكات القاعة نصّاً: «ق1 3، ق2 2» لقاعة مقسومة، وإلّا الخانة. */
const deadTypedText = (flock: FlockSummary, entry: RoundEntry): string => {
  const parts = partFields(flock);
  if (parts.length === 0) return entry.dead.trim();
  return parts
    .map((field, index) => (typed(entry[field]) ? t('round.dead.part_text', '{section} {n}', { section: sectionName(index), n: entry[field].trim() }) : null))
    .filter((text): text is string => text !== null)
    .join(t('list.separator', '، '));
};

/**
 * هلاكات أقسام القاعة كما كُتبت (0038): الفارغ صفر ما دام قسمٌ كُتب، وكلّ قسم عدد صحيح لا يتجاوز الباقي فيه (عدده − هلاكاته قبل اليوم، كما يفحص الخادم؛
 * sectionDead من صفّ الجولة: هلاكات كلّ قسم في القراءة وفوقها عمليات الجهاز المنتظرة ليومها حين تكون القراءة أقدم من اليوم)؛ أو null: لم يُكتب شيء؛ أو
 * الخطأ بخانته.
 */
function readParts(flock: FlockSummary, entry: RoundEntry, sectionDead: readonly number[] | null): { parts: number[] } | { field: PartField; message: string } | null {
  const fields = partFields(flock);
  if (fields.length === 0 || !fields.some((field) => typed(entry[field]))) return null;
  const parts: number[] = [];
  for (const [index, field] of fields.entries()) {
    const text = entry[field].trim();
    const n = text === '' ? 0 : wholeCount(text);
    if (n === null) return { field, message: t('round.error.bad_part', 'اكتب هلاكات {section} عدداً صحيحاً، أو اتركها فارغة (صفر).', { section: sectionName(index) }) };
    const left = (flock.sectionCounts?.[index] ?? 0) - (sectionDead?.[index] ?? 0);
    if (n > left) return { field, message: t('round.error.part_over', 'هلاكات {section} أكثر من طيوره الباقية ({left}).', { section: sectionName(index), left: fmtInt(Math.max(left, 0)) }) };
    parts.push(n);
  }
  return { parts };
}
/** عدد صحيح من أرقام (غربية بعد التحويل) بحدّ الخادم، أو null. */
const wholeCount = (text: string): number | null => (/^[0-9]{1,8}$/u.test(text) ? Number(text) : null); // number-ok: هلاكات قسم من أرقام الخانة وحدها

interface RoundRow {
  flock: FlockSummary;
  hallId: string;
  hallName: string;
  siteName: string;
  /** الحيّ بداية اليوم. */
  liveStart: number;
  /** هلاكات كلّ قسم قبل اليوم (0038؛ null لقاعة غير مقسومة): كالحيّ، من القراءة وفوقها عمليات الجهاز ليومها حين تكون أقدم من اليوم. */
  sectionDead: number[] | null;
  /** مجموع اليوم حتى الآن (الهلاكات و«سُجّلت؟» والبيض): المحفوظ (أو نسخة الجهاز) وعمليات هذا الجهاز لليوم. */
  total: SoFar;
  /** غاز اليوم حتى الآن: المحفوظ وعمليات هذا الجهاز. */
  gas: GasSoFar;
  /** تسويق البيض اليوم حتى الآن (0042): المحفوظ وعمليات هذا الجهاز. */
  eggsOut: EggsOutSoFar;
  /** رصيد البيض الآن (0042) بما على هذا الجهاز، أو null: لم يرسله الخادم. */
  balance: { eggs: number; other: boolean } | null;
  /** علف اليوم كما قرأته الجولة، أو null: القراءة ليست ليوم الجولة. */
  sent: SentToday | null;
}

/** صفوف الجولة: كل فوج نشط بالنوع مسكّن باليوم أو قبله، بمجموع اليوم المحفوظ وفوقه عمليات الجهاز. */
function roundRows(overview: FlocksOverview, kind: FlockKind, today: string, pending: readonly OutboxOp[]): RoundRow[] {
  const rows: RoundRow[] = [];
  const fresh = overview.today === today;
  for (const site of overview.sites) {
    if (site.kind !== kind) continue;
    for (const hall of site.halls) {
      const flock = hall.flock;
      if (!flock || flock.status !== 'active' || flock.placedOn === null || flock.placedOn > today) continue;
      const opsOf = (day: string) => pending.filter((op) => op.flockId === flock.id && op.day === day);
      let liveStart = fresh ? flock.liveStartToday : flock.live;
      let sectionDead = flock.sectionDead ? [...flock.sectionDead] : null;
      if (!fresh) {
        // نسخة أقدم من اليوم (بلا نت من البارحة): الحيّ آخر ذاك اليوم ناقص ما أضافته عمليات الجهاز المنتظرة لذلك اليوم على المحفوظ.
        const then = soFar(flock.today, opsOf(overview.today));
        liveStart -= then.dead + then.culled - (flock.today?.dead ?? 0) - (flock.today?.culled ?? 0);
        // وهلاكات كلّ قسم كذلك (مراجعة 2026-11-27: كان باقي القسم بلا هلاكات الجهاز المنتظرة ليوم القراءة، فيقبل ما يردّه الخادم).
        const savedParts = flock.today?.deadParts ?? null;
        if (sectionDead && then.deadParts) sectionDead = sectionDead.map((n, index) => n + (then.deadParts?.[index] ?? 0) - (savedParts?.[index] ?? 0));
      }
      const ops = opsOf(today);
      rows.push({
        flock,
        hallId: hall.id,
        hallName: hall.name,
        siteName: site.name,
        liveStart,
        sectionDead,
        total: soFar(fresh ? flock.today : null, ops),
        gas: gasSoFar(fresh ? flock.gasToday : null, ops),
        eggsOut: eggsOutSoFar(fresh ? flock.eggsOutToday : null, ops),
        balance: kind === 'layer' ? eggsBalanceNow(flock, overview.today, today, pending) : null,
        sent: fresh ? { kg: flock.feedTodayKg, lines: flock.feedToday } : null,
      });
    }
  }
  return rows;
}

const SEVERITY: Record<RowStatus, number> = { saved: 0, device: 1, held: 2, parked: 3, review: 4 };
const worst = (statuses: readonly RowStatus[]): RowStatus | null => statuses.reduce<RowStatus | null>((found, status) => (found === null || SEVERITY[status] > SEVERITY[found] ? status : found), null);

const statusOf = (result: SendResult | undefined | null): RowStatus => {
  if (!result) return 'device';
  if (result.kind === 'saved') return 'saved';
  if (result.kind === 'parked') return 'parked';
  // كلّ stale_* (اليوم والزيارة والغاز والكاز، والتسويق والرصيد السابق 0042) وdead_recorded والمرفوض: رفّ المراجعة.
  if (result.kind.startsWith('stale_') || result.kind === 'dead_recorded' || result.kind === 'rejected') return 'review';
  return 'held';
};

/**
 * حالة القاعة: عملية منتظرة بالجهاز ليومها أوّلاً، وإلا أسوأ نتائج آخر رفع مسّ يومها بالجلسة (الهلاكات والغاز والبيض قد تُرفع معاً: الهلاكات المردودة لا
 * يخفيها غاز حُفظ بعدها).
 */
function rowStatus(row: RoundRow, pending: readonly OutboxOp[], runs: readonly RoundRun[], key: string, today: string): RowStatus | null {
  const own = pending.filter((entry) => entry.flockId === row.flock.id && entry.day === today);
  if (own.length > 0) return own.some((op) => op.state === 'held_identity' || op.state === 'held_subscription') ? 'held' : 'device';
  for (let index = runs.length - 1; index >= 0; index -= 1) {
    const run = runs[index];
    if (!run || run.key !== key) continue;
    const mine = run.results.filter((entry) => entry.flockId === row.flock.id && entry.day === today);
    if (mine.length > 0) return worst(mine.map((entry) => statusOf(entry.result)));
  }
  return null;
}

function statusText(status: RowStatus): string {
  switch (status) {
    case 'saved':
      return t('round.status.saved', 'حُفظت');
    case 'device':
      return t('round.status.device', 'محفوظة على هذا الجهاز وتُرسل حين يعود الاتصال');
    case 'parked':
      return t('round.status.parked', 'رُدّت (الفوج مغلق أو الفترة مقفلة)، وبقيت على هذا الجهاز في «جولات تحتاج مراجعة» أدناه');
    case 'review':
      return t('round.status.review', 'لم تُحفظ: راجعها في «جولات تحتاج مراجعة» أدناه');
    case 'held':
      return t('round.status.held', 'تنتظر: ادخل من جديد لتُرسل');
  }
}

type ShelfField = 'dead' | 'culled' | 'feed_kg' | 'eggs_total' | 'eggs_broken' | 'cylinders' | 'add' | 'liters' | 'eggs_out' | 'eggs_out_add' | 'eggs_opening' | 'note' | PartKey;
/** خانات الرفّ بالبيض تُعرض بالكارتون والطبقة (0042)؛ والمكسور بيضاً كما يُكتب. */
const EGG_SHELF: readonly ShelfField[] = ['eggs_total', 'eggs_out', 'eggs_out_add', 'eggs_opening'];
/** هلاكات قسم في رفّ المراجعة (0038): ق1 إلى ق4. */
type PartKey = 'part1' | 'part2' | 'part3' | 'part4';
const PART_KEYS: readonly PartKey[] = ['part1', 'part2', 'part3', 'part4'];
const partOf = (key: ShelfField): number | null => {
  const at = PART_KEYS.indexOf(key as PartKey);
  return at < 0 ? null : at;
};

/** هلاكات كلّ قسم في صفّ اليوم كما يعرضه الخادم (flock_day_json، 0038)، أو null. */
function dayParts(server: unknown): readonly unknown[] | null {
  if (typeof server !== 'object' || server === null) return null;
  const parts = (server as { dead_parts?: unknown }).dead_parts;
  return Array.isArray(parts) ? parts : null;
}

/** الهلاكات في صفّ اليوم كما يعرضها الخادم: النافق والمستبعد القديم معاً (الورقة)، أو null. */
function dayDeaths(server: unknown): number | null {
  if (typeof server !== 'object' || server === null) return null;
  const { dead, culled } = server as { dead?: unknown; culled?: unknown };
  const n = (value: unknown) => (typeof value === 'number' && Number.isInteger(value) ? value : 0);
  return typeof dead === 'number' || typeof culled === 'number' ? n(dead) + n(culled) : null;
}

/** علفٌ حُفظ على الجهاز بكميته بوحدة أساسه (المرحلة ٣ «ع»): «100 كغم»، أو «—» لنصّ لا يُقرأ. */
const feedOpAmount = (op: FeedOp): string => {
  const parsed = parseDecimal(op.payload.qty, 3);
  return parsed ? feedAmount(toScale(parsed, 3), op.payload.baseUnit) : '—';
};

/**
 * سبب ردّ علفٍ حُفظ على الجهاز ثمّ وصل (المرحلة ٣ «ع»، كلمة المالك 2026-12-08): لم يُصرف منه شيء، بجملة لكلّ سبب يعرفه المالك؛ وnull لغيرها (جملة الخادم).
 */
function feedReason(code: string, item: string): string | null {
  switch (code) {
    case 'insufficient_stock':
      return t('round.review.feed_short', 'لم يكفِ رصيد العلف وقت الوصول: لم يُصرف شيء.');
    case 'no_feed_store':
      return t('round.review.feed_no_store', 'لم يكن في منشأتك مخزن علف («رصيد العلف») وقت الوصول: لم يُصرف شيء.');
    case 'not_feed':
      return t('round.review.feed_not_feed', '«{item}» لم يعد علفاً وقت الوصول: لم يُصرف شيء.', { item });
    case 'item_archived':
      return t('round.review.feed_archived', '«{item}» كان محذوفاً من القوائم وقت الوصول: لم يُصرف شيء.', { item });
    case 'flock_void':
    case 'flock_closed':
    case 'period_locked':
    case 'out_of_scope':
      return t('round.review.feed_park', 'لم يُصرف شيء: {why}.', { why: parkText(code) });
    default:
      return null;
  }
}

/**
 * رفّ المراجعة: ما لم يقبله الخادم كما هو، ومنه المركون بسببه (0035: كان يُحذف من الجهاز بصمت)، بالنسختين جنب بعض؛ ولا يُحذف إلا بـ«احذفه» بتأكيد
 * يسمّي ما يضيع. ولكلّ صفّ الخانة وقيمتاها: الهلاكات (0036) ما كتبته وما سُجّل، والغاز المضاف ما أضفته؛ والعلف المردود (المرحلة ٣ «ع») مادّته وكميته ويومه
 * وسببه بجملة، بلا جدول (لا محفوظ في الخادم يقابله)، و«احذف من الرفّ».
 */
function ReviewShelf({ entries, names, halls, kind, onRemove }: { entries: readonly ReviewEntry[]; names: ReadonlyMap<string, string>; halls: ReadonlyMap<string, string>; kind: FlockKind; onRemove: (entry: ReviewEntry) => Promise<void> }) {
  const [removing, setRemoving] = useState<{ entry: ReviewEntry; busy: boolean } | null>(null);
  if (entries.length === 0) return null;
  const fields: { key: ShelfField; label: string; amount?: boolean }[] = [
    { key: 'dead', label: t('round.dead', 'النافق') },
    { key: 'culled', label: t('round.culled', 'المستبعد') },
    { key: 'feed_kg', label: t('round.feed', 'العلف (كغم)'), amount: true },
    { key: 'eggs_total', label: t('round.eggs.prod', 'الإنتاج') },
    { key: 'eggs_broken', label: t('round.eggs.broken_eggs', 'المكسور (بيض)') },
    { key: 'cylinders', label: t('round.review.gas', 'الغاز (قناني)') },
    { key: 'add', label: t('round.review.gas_add', 'الغاز المضاف (قناني)') },
    // 0037: كاز اليوم من ورقة القاعة (لا من الجولة) يصل الرفّ إن رُدّ أو رُكن.
    { key: 'liters', label: t('round.review.kerosene', 'الكاز (لتر)') },
    // 0042: تسويق اليوم من الورقة، والتسويق المضاف من الجولة، والرصيد السابق من الورقة.
    { key: 'eggs_out', label: t('round.review.eggs_out', 'التسويق') },
    { key: 'eggs_out_add', label: t('round.review.eggs_out_add', 'التسويق المضاف') },
    { key: 'eggs_opening', label: t('round.review.eggs_opening', 'الرصيد السابق') },
    { key: 'note', label: t('round.review.note', 'الملاحظة') },
  ];
  const shown = (value: unknown, amount?: boolean): string => {
    if (value === null || value === undefined) return '—';
    if (amount && typeof value === 'string') {
      const parsed = parseDecimal(value, 3);
      return parsed ? fmtMilli(toScale(parsed, 3)) : '—';
    }
    if (typeof value === 'string') return value === '' ? '—' : value;
    return typeof value === 'number' && Number.isInteger(value) ? fmtInt(value) : '—';
  };
  // البيض بالكارتون والطبقة جملةً (0042): نصّ عربيّ لا يُعزل رقماً.
  const shelfCell = (key: ShelfField, value: unknown, amount?: boolean) =>
    EGG_SHELF.includes(key) && typeof value === 'number' && Number.isSafeInteger(value) ? <span data-action="review-eggs">{eggsPhrase(value)}</span> : <Num>{shown(value, amount)}</Num>;
  const remove = async () => {
    if (!removing || removing.busy) return;
    setRemoving({ ...removing, busy: true });
    await onRemove(removing.entry).finally(() => setRemoving(null));
  };
  const present = (value: unknown) => value !== null && value !== undefined;
  return (
    <section className="flex flex-col gap-3">
      <h2 className="font-semibold">{t('round.review.title', 'جولات تحتاج مراجعة')}</h2>
      <p className="text-sm text-ink-muted">{t('round.review.hint', 'لم يقبلها الخادم كما هي. تبقى هنا على هذا الجهاز ولا تُحذف؛ أعد إدخال ما تراه صحيحاً في الجولة، وما يُكتب في ورقة القاعة (الهلاكات المسجّلة والغاز والكاز) من صفحة القاعة.')}</p>
      {entries.map((entry) => {
        const server = entry.server && typeof entry.server === 'object' ? (entry.server as Record<string, unknown>) : null;
        const op = entry.op;
        // الزيارة (0032) «زيارتك والمحفوظة» بخاناتها كلّها (المحتوى كامل)، ومجموع اليوم القديم بخاناته المكتوبة وحدها، وهلاكات اليوم (0036) الهلاكات وحدها
        // (المسجّلة: النافق والمستبعد القديم معاً)، والغاز المضاف خانته وحدها.
        const visit = op.fn === 'save_flock_visit' ? op.payload : null;
        const feedOp = op.fn === 'send_flock_feed' ? op : null;
        const payload = op.payload as Readonly<Partial<Record<ShelfField, unknown>>>;
        // هلاكات اليوم لقاعة مقسومة (0038، مراجعة 2026-11-27): صفّ لكلّ قسم بقيمتيه، فيُرى الفرق ولو تساوى المجموع ([3،2] و[2،3]).
        const myParts = op.fn === 'set_flock_dead' && op.payload.parts ? op.payload.parts : null;
        const partRows = (myParts ?? []).map((_, at): { key: ShelfField; label: string; amount?: boolean } => ({ key: PART_KEYS[at] ?? 'part1', label: t('round.review.part', 'هلاكات {section}', { section: sectionName(at) }) }));
        const mineOf = (field: ShelfField): unknown => {
          const at = partOf(field);
          return at === null ? payload[field] : myParts?.[at];
        };
        // خانة العملية الواحدة: هلاكات اليوم، والغاز المضاف، والتسويق المضاف، وتسويق اليوم، والرصيد السابق (0042).
        const single: Partial<Record<OutboxOp['fn'], ShelfField>> = { add_flock_gas: 'add', add_flock_eggs_out: 'eggs_out_add', set_flock_eggs_out: 'eggs_out', set_flock_eggs_opening: 'eggs_opening' };
        const only = single[op.fn];
        const rows =
          op.fn === 'set_flock_dead'
            ? [...fields.filter((field) => field.key === 'dead'), ...partRows]
            : only
              ? fields.filter((field) => field.key === only)
              : fields.filter((field) =>
                  visit
                    ? field.amount || field.key === 'dead' || field.key === 'culled' || present(payload[field.key]) || present(server?.[field.key])
                    : field.key === 'cylinders'
                      ? op.fn === 'set_flock_gas'
                      : field.key === 'liters'
                        ? op.fn === 'set_flock_kerosene'
                        : !Object.values(single).includes(field.key) && present(payload[field.key]),
                );
        const serverOf = (field: ShelfField): unknown => {
          const at = partOf(field);
          if (at !== null) return dayParts(entry.server)?.[at];
          if (op.fn === 'set_flock_dead') return dayDeaths(entry.server);
          if (op.fn === 'add_flock_gas' || op.fn === 'add_flock_eggs_out') return null;
          // التسويق ({on, eggs, version}) والرصيد السابق ({eggs, version}) كما يرجعهما الخادم مع stale.
          if (op.fn === 'set_flock_eggs_out' || op.fn === 'set_flock_eggs_opening') return server?.eggs;
          return server?.[field];
        };
        const what =
          op.fn === 'save_flock_visit'
            ? visit?.void
              ? t('round.review.visit_void', 'إلغاء زيارة')
              : op.baseVersion === null
                ? t('round.review.visit_new', 'زيارة جديدة')
                : t('round.review.visit_edit', 'تعديل زيارة')
            : op.fn === 'set_flock_dead'
              ? t('round.review.dead_once', 'هلاكات اليوم')
              : op.fn === 'add_flock_gas'
                ? t('round.review.gas_added', 'غاز أُضيف')
                : op.fn === 'set_flock_kerosene'
                  ? t('round.review.kerosene_set', 'كاز اليوم')
                  : op.fn === 'set_flock_eggs_out'
                    ? t('round.review.eggs_out_set', 'تسويق اليوم')
                    : op.fn === 'add_flock_eggs_out'
                      ? t('round.review.eggs_out_added', 'تسويق أُضيف')
                      : op.fn === 'set_flock_eggs_opening'
                        ? t('round.review.eggs_opening_set', 'رصيد البيض السابق')
                        : feedOp
                          ? t('round.review.feed', 'علف: {amount} من «{item}»', { amount: feedOpAmount(feedOp), item: feedOp.payload.itemName })
                          : null;
        // العلف المردود بجملته، وجملة الخادم تحتها (الكمية التي طُلبت وما كان في المخزن).
        const feedWhy = feedOp ? feedReason(entry.reason, feedOp.payload.itemName) : null;
        const reason = feedOp
          ? feedWhy ?? describeError(new RejectedError(entry.reason, entry.hint)).detail
          : entry.reason === 'stale_day'
            ? t('round.review.stale', 'حُفظ هذا اليوم من جهاز آخر قبل أن تصل جولتك، فلم تُكتب فوقه.')
            : entry.reason === 'stale_gas'
              ? t('round.review.stale_gas', 'تغيّر غاز هذا اليوم من جهاز آخر قبل أن يصل تعديلك، فلم يُكتب فوقه.')
              : entry.reason === 'stale_kerosene'
                ? t('round.review.stale_kerosene', 'تغيّر كاز هذا اليوم من جهاز آخر قبل أن يصل تعديلك، فلم يُكتب فوقه.')
                : entry.reason === 'stale_eggs_out' || entry.reason === 'stale_eggs_opening'
                  ? // تسويق اليوم والرصيد السابق (0042) باسم العملية: «تسويق اليوم» و«رصيد البيض السابق».
                    t('round.review.stale_value', 'تغيّر «{what}» من جهاز آخر قبل أن يصل تعديلك، فلم يُكتب فوقه.', { what: what ?? '' })
                  : entry.reason === 'stale_visit'
                  ? staleVisitText(entry.server)
                  : entry.reason === 'dead_recorded'
                    ? t('round.review.dead_recorded', 'سُجّلت هلاكات هذا اليوم من جهاز آخر: {n}', { n: fmtInt(dayDeaths(entry.server) ?? 0) })
                    : entry.reason === 'parked'
                      ? // قاعة محذوفة (0039) لا صفحة لها يصل إليها المركون.
                        entry.hint === 'flock_void'
                        ? t('round.review.parked_void', 'لم يُحفظ: {why}.', { why: parkText(entry.hint) })
                        : t('round.review.parked', 'لم يُحفظ: {why}. ووصل إلى صفحة القاعة أيضاً.', { why: parkText(entry.hint) })
                      : describeError(new RejectedError(entry.reason, entry.hint)).detail;
        return (
          <div key={entry.id} className={CARD_CLASS} data-review={entry.id}>
            <p className="font-semibold">
              {names.get(op.flockId) ?? t('round.review.flock', 'فوج')} — <bdi dir="ltr">{fmtDay(op.day)}</bdi>
              {what ? ` — ${what}` : null}
            </p>
            {/* الرفض بلا تلميح (رمز خادم مثل PGRST202) بجملة فصيحة، مو الرمز وحده. */}
            <p className="text-sm" data-action={feedOp ? 'review-feed-reason' : undefined}>
              {reason}
            </p>
            {feedWhy && entry.hint ? (
              <p className="text-sm text-ink-muted" data-action="review-feed-hint">
                {entry.hint}
              </p>
            ) : null}
            {/* الهلاكات المسجّلة مقفولة في الجولة: تصحيحها من صفحة القاعة بالقلم (مراجعة 0036 R9). */}
            {entry.reason === 'dead_recorded' && halls.has(op.flockId) ? <DeadFix to={hallPath(kind, halls.get(op.flockId) ?? '')} action="review-dead-fix" /> : null}
            {/* غاز الورقة وكازها (0035 و0037) وتسويقها ورصيدها السابق (0042) لا خانة لها في الجولة: تصحيحها من صفحة القاعة (مراجعة 2026-11-27). */}
            {(op.fn === 'set_flock_gas' || op.fn === 'set_flock_kerosene' || op.fn === 'set_flock_eggs_out' || op.fn === 'set_flock_eggs_opening') && halls.has(op.flockId) ? (
              <DeadFix to={hallPath(kind, halls.get(op.flockId) ?? '')} action="review-sheet-fix" />
            ) : null}
            {feedOp ? null : (
              <DataTable
                exportable={false}
                caption={visit ? t('round.review.visit_table', 'زيارتك والمحفوظة') : t('round.review.table', 'جولتك والمحفوظ في الخادم')}
                columns={[
                  { key: 'field', header: t('round.review.field', 'الخانة'), cell: (field) => (op.fn === 'set_flock_dead' && partOf(field.key) === null ? t('round.dead.title', 'الهلاكات') : field.label) },
                  { key: 'mine', header: visit ? t('round.review.visit_mine', 'زيارتك') : t('round.review.mine', 'جولتك'), kind: 'number', cell: (field) => shelfCell(field.key, mineOf(field.key), field.amount) },
                  { key: 'server', header: visit ? t('round.review.visit_server', 'المحفوظة') : t('round.review.server', 'المحفوظ في الخادم'), kind: 'number', cell: (field) => shelfCell(field.key, serverOf(field.key), field.amount) },
                ]}
                rows={rows}
                rowKey={(field) => field.key}
                empty={t('round.review.empty', 'بلا خانات.')}
              />
            )}
            <div>
              <Button variant="ghost" onClick={() => setRemoving({ entry, busy: false })} data-action="review-remove">
                {feedOp ? t('round.review.feed_remove', 'احذف من الرفّ') : t('round.review.remove', 'احذفه')}
              </Button>
            </div>
          </div>
        );
      })}
      {removing ? (
        <ConfirmDialog
          open
          title={
            removing.entry.op.fn === 'send_flock_feed'
              ? t('round.review.feed_remove_title', 'احذف علف «{item}» من الرفّ؟', { item: removing.entry.op.payload.itemName })
              : t('round.review.remove_title', 'احذف هذا من هذا الجهاز؟')
          }
          consequence={
            removing.entry.op.fn === 'send_flock_feed' ? (
              <span data-action="review-feed-remove-text">
                {t('round.review.feed_remove_body', 'يُحذف من هذا الجهاز ما كُتب: {amount} من «{item}» ليوم {day}، ولا يُرسل ولا يُصرف؛ وما في الخادم لا يتغيّر.', {
                  amount: feedOpAmount(removing.entry.op),
                  item: removing.entry.op.payload.itemName,
                  day: fmtDay(removing.entry.op.day),
                })}
              </span>
            ) : (
              t('round.review.remove_body', 'يُحذف ما كُتب في «{hall}» ليوم {day} من هذا الجهاز ولا يُرسل؛ وما في الخادم لا يتغيّر.', {
                hall: names.get(removing.entry.op.flockId) ?? t('round.review.flock', 'فوج'),
                day: fmtDay(removing.entry.op.day),
              })
            )
          }
          confirmLabel={removing.entry.op.fn === 'send_flock_feed' ? t('round.review.feed_remove_go', 'احذفه من الرفّ') : t('round.review.remove_go', 'احذفه من الجهاز')}
          busy={removing.busy}
          action="review-remove-go"
          onConfirm={() => void remove()}
          onCancel={() => setRemoving(null)}
        />
      ) : null}
    </section>
  );
}

/** «للتصحيح: صفحة القاعة ← ✎ تعديل»: الهلاكات المسجّلة تُصحَّح من صفحة القاعة بالقلم (البطاقة المقفولة، وصفّ dead_recorded في الرفّ). */
function DeadFix({ to, action }: { to: string; action: string }) {
  return (
    <p className="text-sm">
      {t('round.dead.fix_lead', 'للتصحيح:')}{' '}
      <Link to={to} className={`${LINK_CLASS} inline-flex min-h-11 items-center`} data-action={action}>
        {t('round.dead.fix', 'صفحة القاعة ← ✎ تعديل')}
      </Link>
    </p>
  );
}

/** قسم في بطاقة القاعة (الهلاكات والبيض والعلف والغاز). */
const SECTION_CLASS = 'flex min-w-0 flex-col gap-2 rounded-2xl border border-line p-3';

/** علامة القفل على الهلاكات المسجّلة (SVG صغير هنا: أيقونة مشتركة مع حزمة القاعات كانت تفصل حزمة مشتركة في التثبيت المسبق). */
function LockMark() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className="size-5 shrink-0" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <rect x="4" y="11" width="16" height="10" rx="2" />
      <path d="M8 11V7a4 4 0 0 1 8 0v4" />
    </svg>
  );
}

function gasErrorText(error: GasAddError, today: number | null): string {
  return error === 'gas_over_day'
    ? t('round.error.gas_over_day', 'مجموع غاز اليوم لا يتجاوز 1,000 قنينة، والمسجّل الآن {n}.', { n: fmtInt(today ?? 0) })
    : t('round.error.bad_gas', 'اكتب عدد القناني: من 1 إلى 1,000، أو اترك الخانة فارغة.');
}

interface CardProps {
  row: RoundRow;
  kind: FlockKind;
  today: string;
  /** null = قراءة بس (بلا flock_day.save). */
  entry: RoundEntry | null;
  onChange: (entry: RoundEntry) => void;
  error: { field: EntryField; message: string } | null;
  status: RowStatus | null;
  online: boolean;
  stamp: Stamp | null;
  feedItems: FlocksOverview['feedItems'];
  onFeedSent: (sent: FeedSent) => void;
  /** علف هذا الجهاز ولم يُصرف لكلّ القاعات (المرحلة ٣ «ع»): سطور هذه القاعة «على الجهاز»، و«عندك» ناقصاً منه. */
  device: readonly FeedOp[];
  /** حُفظ علف على الجهاز أو حُذف منه: الطابور يُقرأ من جديد. */
  onQueued: () => void;
  /** بطاقات العلف و«أرسل» من حزمة القاعات (استيراد واحد للجولة كلّها). */
  Feed: ComponentType<RoundFeedProps>;
  /** مرجع كلّ خانة للتنقّل بـEnter. */
  register: (field: EntryField) => (element: HTMLInputElement | null) => void;
  onEnter: (field: EntryField) => void;
}

function RoundCard({ row, kind, today, entry, onChange, error, status, online, stamp, feedItems, onFeedSent, device, onQueued, Feed, register, onEnter }: CardProps) {
  const id = useId();
  const label = hallLabel(row.hallName);
  const { total, gas } = row;
  const entered = total.deadEntered;
  const keyDown = (field: EntryField) => (event: KeyboardEvent<HTMLInputElement>) => {
    // Enter ينقل إلى الخانة نفسها في القاعة التالية، ولا يحفظ (والتركيب بلوحات الهاتف لا يُقطع).
    if (event.key !== 'Enter' || event.nativeEvent.isComposing) return;
    event.preventDefault();
    onEnter(field);
  };
  const input = (field: EntryField, title: string) =>
    entry ? (
      <div className="flex min-w-0 flex-col gap-1">
        <label htmlFor={`${id}-${field}`} className="text-sm font-medium">
          {title}
        </label>
        <input
          id={`${id}-${field}`}
          ref={register(field)}
          className="input tabular-nums"
          dir="ltr"
          inputMode="numeric"
          autoComplete="off"
          enterKeyHint="next"
          aria-invalid={error?.field === field || undefined}
          value={entry[field]}
          onChange={(event) => onChange({ ...entry, [field]: event.target.value })}
          onKeyDown={keyDown(field)}
          data-enter="own"
          data-round-field={field}
        />
      </div>
    ) : null;
  const errorFor = (field: EntryField) =>
    error?.field === field ? (
      <p role="alert" className="text-sm text-danger-700 dark:text-danger-300" data-action="round-error">
        {error.message}
      </p>
    ) : null;
  // الإنتاج والتسويق (0042) كارتوناً وطبقة: عنوان المجموعة وخانتاها، وتحتهما «اليوم حتى الآن» بالكارتون والطبقة.
  const eggPair = (part: 'prod' | 'out', title: string, eggs: number | null, note?: ReactNode) => (
    <div className="flex min-w-0 flex-col gap-1" role="group" aria-labelledby={`${id}-${part}`} data-action={`round-${part}`}>
      <p id={`${id}-${part}`} className="text-sm font-semibold">
        {title}
      </p>
      {entry ? (
        <div className="grid grid-cols-2 gap-3">
          {input(`${part}Cartons`, t('round.eggs.cartons', 'كارتون'))}
          {input(`${part}Trays`, t('round.eggs.trays', 'طبقة'))}
        </div>
      ) : null}
      <p className={entry ? 'text-xs text-ink-muted' : 'text-sm'} data-action="round-so-far" data-field={part}>
        {t('round.so_far', 'اليوم حتى الآن: {n}', { n: eggs === null ? '—' : eggsPhrase(eggs) })}
      </p>
      {note}
      {errorFor(`${part}Cartons`)}
      {errorFor(`${part}Trays`)}
    </div>
  );
  const late = entry !== null && entered && deadTyped(row.flock, entry);
  const parts = partFields(row.flock);
  const gasToday = gas.cylinders === null ? t('round.gas.today_none', 'اليوم: لم يُسجَّل غاز') : t('round.gas.today', 'اليوم: {n}', { n: cylindersText(gas.cylinders) });
  return (
    <div className={CARD_CLASS} data-flock={row.flock.id}>
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <p className="font-semibold">
          {/* اسم القاعة طريق إلى صفحتها (كلمة المالك 2026-11-16). */}
          <Link to={hallPath(kind, row.hallId)} className="text-brand-700 underline-offset-4 hover:underline dark:text-brand-200" data-action="round-hall">
            {label}
          </Link>{' '}
          <span className="text-sm font-normal text-ink-muted">— {row.siteName}</span>
        </p>
        <p className="text-sm text-ink-muted">
          {t('round.live_start', 'الحيّ بداية اليوم')}: <bdi dir="ltr">{fmtInt(row.liveStart)}</bdi>
          {row.flock.ageDays !== null ? (
            <>
              {' · '}
              {t('round.age', 'العمر بالأيام')}: <bdi dir="ltr">{fmtInt(row.flock.ageDays)}</bdi>
            </>
          ) : null}
        </p>
        {/* دواء أو علف لهذه القاعة في صفحة الإضافة، والرجوع إلى الجولة. */}
        {entry ? (
          <Link to={givePath(row.flock.id, `${farmPath(kind)}/round`)} className={`${LINK_CLASS} inline-flex min-h-11 items-center`} data-action="round-give">
            {t('round.give', 'أضف للقاعة')}
          </Link>
        ) : null}
      </div>
      <div className="grid items-start gap-3 lg:grid-cols-3" data-action="round-sections">
        <div className="flex min-w-0 flex-col gap-3">
          <section className={SECTION_CLASS} data-action="round-dead">
            <h3 className="font-semibold">{t('round.dead.title', 'الهلاكات')}</h3>
            {entered || !entry ? (
              // مرّة في اليوم: بعد تسجيلها صندوق مضلَّل مقفول برقمها، والتصحيح من صفحة القاعة بالقلم.
              <div className="flex flex-col gap-1 rounded-xl border border-line-strong bg-surface-3 p-3 text-ink-muted" data-action="round-dead-locked" data-pending={total.deadPending || undefined}>
                <div className="flex items-center gap-2">
                  <LockMark />
                  <span dir="ltr" className="text-2xl font-semibold tabular-nums text-ink" data-action="round-dead-value">
                    {entered ? fmtInt(total.dead + total.culled) : '—'}
                  </span>
                </div>
                {/* قاعة مقسومة (0038): هلاكات كلّ قسم تحت مجموعها. */}
                {entered && total.deadParts ? (
                  <p className="text-sm" data-action="round-dead-parts">
                    {total.deadParts.map((part, index) => t('round.dead.part_text', '{section} {n}', { section: sectionName(index), n: fmtInt(part) })).join(' · ')}
                  </p>
                ) : null}
                <p className="text-sm font-semibold">{entered ? t('round.dead.entered', 'سُجّلت هلاكات اليوم') : t('round.dead.missing', 'لم تُسجَّل هلاكات اليوم بعد')}</p>
                {total.deadPending ? (
                  <p className="text-sm" data-action="round-dead-pending">
                    {t('round.dead.pending', 'بانتظار الرفع من هذا الجهاز.')}
                  </p>
                ) : null}
                {entered ? <DeadFix to={hallPath(kind, row.hallId)} action="round-dead-fix" /> : null}
                {late ? (
                  <div className="flex flex-col gap-1" data-action="round-dead-late">
                    <p role="alert" className="text-sm text-warn-800 dark:text-warn-200">
                      {t('round.dead.late', 'كتبت «{typed}» ثمّ سُجّلت هلاكات اليوم قبل أن تحفظ، فلن يُرسل ما كتبته.', { typed: deadTypedText(row.flock, entry) })}
                    </p>
                    <div>
                      <Button variant="ghost" onClick={() => onChange({ ...entry, dead: '', dead1: '', dead2: '', dead3: '', dead4: '' })} data-action="round-dead-late-ok">
                        {t('round.dead.late_ok', 'حسناً')}
                      </Button>
                    </div>
                  </div>
                ) : null}
              </div>
            ) : (
              <>
                {parts.length > 0 ? (
                  // قاعة مقسومة (0038، جواب المالك): خانة هلاكات لكلّ قسم، والفارغ صفر ما دام قسمٌ كُتب، والمجموع تحتها.
                  <div className="grid grid-cols-2 gap-3" data-action="round-dead-sections">
                    {parts.map((field, index) => (
                      <div key={field} className="flex min-w-0 flex-col gap-1">
                        {input(field, t('round.dead.part_label', 'هلاكات {section}', { section: sectionName(index) }))}
                        {errorFor(field)}
                      </div>
                    ))}
                  </div>
                ) : (
                  input('dead', t('round.dead.label', 'هلاكات اليوم'))
                )}
                {entry && parts.length > 0 && deadTyped(row.flock, entry) ? (
                  <p className="text-sm" data-action="round-dead-sum">
                    {t('round.dead.sum', 'مجموع هلاكات القاعة: {n}', {
                      n: fmtInt(parts.reduce((sum, field) => sum + (wholeCount(entry[field].trim() === '' ? '0' : entry[field].trim()) ?? 0), 0)),
                    })}
                  </p>
                ) : null}
                <p className="text-xs text-ink-muted">{t('round.dead.hint', 'تُدخل مرّة واحدة في اليوم، ثمّ تُقفل.')}</p>
              </>
            )}
            {errorFor('dead')}
          </section>
          {kind === 'layer' ? (
            <section className={SECTION_CLASS} data-action="round-eggs">
              <h3 className="font-semibold">{t('round.eggs.title', 'البيض')}</h3>
              {/* الإنتاج كارتوناً وطبقة (0042): يُرسل بيضاً في زيارة تُضاف إلى إنتاج اليوم. */}
              {eggPair('prod', t('round.eggs.prod', 'الإنتاج'), total.eggsTotal)}
              {/* المكسور بيضاً كما كان. */}
              <div className="flex min-w-0 flex-col gap-1" data-action="round-broken">
                {entry ? input('eggsBroken', t('round.eggs.broken_eggs', 'المكسور (بيض)')) : <p className="text-sm font-semibold">{t('round.eggs.broken_eggs', 'المكسور (بيض)')}</p>}
                <p className={entry ? 'text-xs text-ink-muted' : 'text-sm'} data-action="round-so-far" data-field="eggsBroken">
                  {t('round.so_far', 'اليوم حتى الآن: {n}', { n: soFarText(total, 'eggsBroken') })}
                </p>
                {errorFor('eggsBroken')}
              </div>
              {/* التسويق كارتوناً وطبقة (0042): يُضاف إلى تسويق اليوم (add_flock_eggs_out) بالطابور. */}
              {eggPair(
                'out',
                t('round.eggs.out', 'التسويق'),
                row.eggsOut.eggs,
                row.eggsOut.unsure > 0 ? (
                  <p className="text-xs text-ink-muted" data-action="round-out-unsure">
                    {t('round.eggs.out_unsure', 'ولم يُعرف بعد مصير تسويق أُرسل من هذا الجهاز: {eggs}.', { eggs: eggsPhrase(row.eggsOut.unsure) })}
                  </p>
                ) : null,
              )}
              {row.balance ? (
                <div className="flex flex-col gap-1" data-action="round-eggs-balance">
                  <p className="font-semibold">{t('round.eggs.balance', 'الرصيد الآن: {eggs}', { eggs: eggsPhrase(row.balance.eggs) })}</p>
                  {row.balance.eggs < 0 ? (
                    <p className="text-sm text-warn-800 dark:text-warn-200" data-action="round-eggs-negative">
                      {t('round.eggs.negative', 'الرصيد سالب: راجع رصيد البيض السابق أو التسويق في صفحة القاعة.')}
                    </p>
                  ) : null}
                  {row.balance.other ? (
                    <p className="text-xs text-ink-muted" data-action="round-eggs-other">
                      {t('round.eggs.balance_other', 'ولم يُحسب فيه ما على هذا الجهاز لأيّام أخرى حتى يُرفع.')}
                    </p>
                  ) : null}
                </div>
              ) : null}
            </section>
          ) : null}
        </div>
        <section className={SECTION_CLASS} data-action="round-feed">
          <h3 className="font-semibold">{t('round.feed.title', 'العلف')}</h3>
          {row.sent ? (
            // «أُرسل اليوم» من قراءة الجولة (يعمل بلا نت من نسخة الجهاز ليومها)، فوق بطاقات العلف.
            <div className="flex flex-col gap-1" data-action="round-feed-today">
              {/* «أُرسل اليوم» بسطوره (مراجعة 0036 R10): علف بالقطعة بلا وزن أو باللتر بلا كثافة سطرٌ بلا مجموع بالكيلو، لا «لم يُرسل». */}
              <p className="font-semibold">
                {row.sent.lines.length === 0
                  ? t('round.feed.none_today', 'لم يُرسل علف اليوم بعد.')
                  : row.sent.kg === null
                    ? t('round.feed.today_lines', 'أُرسل اليوم:')
                    : t('round.feed.today', 'أُرسل اليوم: {amount}', { amount: feedAmount(row.sent.kg, 'kg') })}
              </p>
              {row.sent.lines.length > 0 ? (
                <ul className="flex flex-col gap-0.5 text-sm text-ink-muted" data-action="round-feed-lines">
                  {/* المنقول من الوجبة السابقة يوم التسكين سطرٌ بعلامته (لا صرف من المخزن)، ومجموع اليوم فوقها من الخادم يعدّه مرّة. */}
                  {row.sent.lines.map((line) => (
                    <li key={`${line.carry ? 'carry' : 'sent'}|${line.itemId}`} data-carry={line.carry ? '1' : undefined}>
                      {line.carry
                        ? t('round.feed.line_carry', '«{item}»: {amount} (منقول من الوجبة السابقة)', { item: line.itemName, amount: feedAmount(line.qty, line.unit) })
                        : t('round.feed.line', '«{item}»: {amount}', { item: line.itemName, amount: feedAmount(line.qty, line.unit) })}
                    </li>
                  ))}
                </ul>
              ) : null}
            </div>
          ) : null}
          {entry ? (
            <Suspense fallback={null}>
              <Feed flockId={row.flock.id} hall={label} items={feedItems} lastItemId={row.flock.lastFeedItemId} today={today} online={online} stamp={stamp} device={device} onSent={onFeedSent} onQueued={onQueued} />
            </Suspense>
          ) : null}
        </section>
        <section className={SECTION_CLASS} data-action="round-gas">
          <h3 className="font-semibold">{t('round.gas.title', 'الغاز (اختياري)')}</h3>
          {input('gas', t('round.gas.label', 'قناني أُرسلت الآن'))}
          <p className="text-sm" data-action="round-gas-today">
            {gas.unsure > 0
              ? // إضافة جوابها ضاع أو في الطريق لا تُعدّ (ربّما صارت في المحفوظ): جملة واحدة تقولها، لا «لم يُسجَّل غاز» و«منها ما ينتظر» معاً (مراجعة 0036 R8).
                t('round.gas.unsure', '{today}، ولم يُعرف بعد مصير إضافة من هذا الجهاز: {n}.', { today: gasToday, n: cylindersText(gas.unsure) })
              : gasToday}
          </p>
          {gas.pending && gas.unsure === 0 ? (
            <p className="text-xs text-ink-muted" data-action="round-gas-pending">
              {t('round.gas.pending', 'منها ما ينتظر الرفع من هذا الجهاز.')}
            </p>
          ) : null}
          {errorFor('gas')}
        </section>
      </div>
      {status ? (
        <p className={status === 'saved' ? 'text-sm text-brand-700 dark:text-brand-200' : 'text-sm text-warn-800 dark:text-warn-200'} data-status={status}>
          {statusText(status)}
        </p>
      ) : null}
    </div>
  );
}

/** ما يُرسل من خانات القاعة: الهلاكات قبل تسجيلها، والغاز، وبيض البيّاض (الإنتاج والمكسور والتسويق). */
function sendable(row: RoundRow, entry: RoundEntry, kind: FlockKind): boolean {
  return (!row.total.deadEntered && deadTyped(row.flock, entry)) || typed(entry.gas) || (kind === 'layer' && EGG_FIELDS.some((field) => typed(entry[field])));
}

/** خطأ خانتي الكارتون والطبقة (0042): بيض فوق حدّ اليوم، أو خانة ليست عدداً صحيحاً (والخانة نفسها معلَّمة). */
function eggsTextError(error: EggsTextError): string {
  return error === 'over_max' ? t('round.error.eggs_over_max', 'البيض في اليوم لا يتجاوز 10,000,000 بيضة.') : errorText('bad_count', 0);
}

/**
 * خانات قاعة حُفظت: ما بقي كما حُفظ يُفرغ (حُفظ، وحفظه ثانيةً يضيفه مرّتين)، وما كُتب فيها أثناء الرفع (والخانات مفتوحة) يبقى؛ وnull حين لا يبقى شيء.
 */
function afterSave(now: RoundEntry | undefined, saved: RoundEntry | undefined): RoundEntry | null {
  if (!now) return null;
  const left = { ...now };
  for (const field of ENTRY_FIELDS) if (now[field] === (saved?.[field] ?? '')) left[field] = '';
  return ENTRY_FIELDS.some((field) => typed(left[field])) ? left : null;
}

/** الزرّ يسمّي النتيجة: «احفظ الجولة لـ«قاعة 1»»، «لقاعتين»، «لـ3 قاعات»، «لـ11 قاعةً»، «لـ100 قاعة». */
function saveLabel(count: number, first: string): string {
  if (count === 0) return t('round.save', 'احفظ الجولة');
  if (count === 1) return t('round.save.one', 'احفظ الجولة لـ«{hall}»', { hall: first });
  if (count === 2) return t('round.save.two', 'احفظ الجولة لقاعتين');
  const n = fmtInt(count);
  const form = countForm(count);
  if (form === 'few') return t('round.save.few', 'احفظ الجولة لـ{n} قاعات', { n });
  if (form === 'many') return t('round.save.many', 'احفظ الجولة لـ{n} قاعةً', { n });
  return t('round.save.hundreds', 'احفظ الجولة لـ{n} قاعة', { n });
}

export default function RoundPage({ kind }: { kind: FlockKind }) {
  const session = useSession();
  const stamp = useStamp();
  const uploads = useStore(roundQueueStore);
  const state = useOverview(stamp);
  const queue = useQueue(stamp, uploads.seq);
  const online = useStore(onlineStore);
  const today = localDay();
  const role = session.status === 'ready' ? session.workspace.role : null;
  // الجولة لمن يحفظ يوم الفوج (منذ 0034 كلّ عضو فعّال)؛ وغيره يشوف أرقام اليوم بلا خانات ولا حفظ.
  const canSave = role !== null && can(role, 'flock_day.save');
  const [entries, setEntries] = useState<Record<string, RoundEntry>>({});
  const [errors, setErrors] = useState<Record<string, { field: EntryField; message: string }>>({});
  const [result, setResult] = useState<{ total: number; saved: number; others: string[] } | null>(null);
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<unknown>(null);
  // التذكير وبطاقات العلف من حزمة القاعات باستيراد واحد لهذا الفتح؛ وفشله (بلا نت) تعيده بطاقات العلف مرّة حين يعود الاتصال (shared: FeedOffline).
  const [halls] = useState(roundLazies);
  const fields = useRef(new Map<string, HTMLInputElement>());
  // آخر قراءة تبقى معروضة أثناء القراءة من جديد (كلّ رفع جولات من أيّ شاشة وكلّ إرسال علف يعيد القراءة): البطاقات لا تُطوى.
  // والمحفوظة لهويّة القراءة وحدها: دخول حساب أو منشأة أخرى لا يعرض قاعات الأولى ولا يحفظ جولات لأفواجها.
  const key = stamp ? stampKey(stamp) : '';
  const [kept, setKept] = useState<{ owner: string; data: NonNullable<typeof state.data> } | null>(null);
  if (state.data !== null && (kept?.data !== state.data || kept.owner !== key)) setKept({ owner: key, data: state.data });
  const shown = state.data ?? (kept?.owner === key ? kept.data : null);
  // وفوقها ما حُفظ من هذا الجهاز في هذه الجلسة ولم تحمله (مراجعة 0036 R2): نتائج الرفع (الهلاكات والغاز) وأجوبة إرسال العلف، حتى تصل قراءة أحدث.
  const fed = useStore(fedStore);
  const runs = uploads.runs;
  const overview = useMemo(() => {
    if (!shown) return null;
    try {
      return parseOverview(withSaved(shown.json, key, shown.read, runs, fed));
    } catch { // swallow-ok: ما فوق القراءة لم يُقرأ (شكل غريب)؛ القراءة نفسها كما وصلت، والقراءة التالية تحمل المحفوظ
      return shown.overview;
    }
  }, [shown, key, runs, fed]);
  const rows = overview ? roundRows(overview, kind, today, queue.pending) : [];
  const names = new Map<string, string>();
  for (const site of overview?.sites ?? []) for (const hall of site.halls) if (hall.flock) names.set(hall.flock.id, hallLabel(hall.name));
  // قاعات هذه الجولة (نوعها) لروابط الرفّ إلى صفحة القاعة.
  const hallOf = new Map(rows.map((row) => [row.flock.id, row.hallId]));
  /** جواب إرسال علف حُفظ: يُعرض فوق القراءة وفي نسخة الجهاز حتى تصل قراءة بعده، والجولة تُقرأ من جديد. */
  const feedSent = (flockId: string) => (sent: FeedSent) => {
    if (stamp) {
      rememberFed(sent, key, flockId);
      void patchKept(stamp).catch(() => {
        /* swallow-ok: نسخة الجهاز للفتح بلا نت؛ القراءة التالية تكتبها من الخادم */
      });
    }
    state.retry();
  };
  const mine = queue.pending.length;
  const reloadQueue = queue.reload;
  // علف هذا الجهاز ولم يُصرف (المرحلة ٣ «ع»)، بلا ما صُرف منه في هذه الجلسة (fedStore بمعرّف الصرف): بين جواب الرفع وقراءة الطابور بعده لا يُعدّ مرّتين
  // («عندك» من القراءة ناقصاً ما صُرف، وناقصاً ما على الجهاز).
  const fedIds = new Set(fed.map((save) => save.id));
  const deviceFeed = queue.pending.filter((op): op is FeedOp => op.fn === 'send_flock_feed' && !fedIds.has(op.payload.issueId));
  const entryOf = (row: RoundRow) => entries[row.flock.id] ?? EMPTY_ENTRY;
  const ready = rows.filter((row) => sendable(row, entryOf(row), kind));
  // كل كتابة لم تُحفظ تعلّم النافذة «وسخة»: التحديث والتعافي ما يعيدان تحميلها، وإغلاق التبويب يسأل أوّلاً.
  useDirtyForm(Object.values(entries).some((entry) => ENTRY_FIELDS.some((field) => typed(entry[field]))));

  // الاتصال رجع (أو الشاشة انفتحت بنت) وبالجهاز جولات تنتظر: ترتفع لحالها بالرافع الواحد، ونتائجها تجي من المخزن.
  const userId = stamp?.userId ?? null;
  const orgId = stamp?.orgId ?? null;
  const displayName = stamp?.displayName ?? '';
  // والطابور يُقرأ بعده ولو لم يصل جواب (المرحلة ٣ «ع»): علفٌ خرج ولم يُعرف مصيره يُعرض «خرج إلى الخادم» بلا «احذف من الجهاز» (رفعٌ بلا نتيجة لا يُنشر).
  useEffect(() => {
    if (!online || !userId || !orgId || mine === 0) return;
    uploadRounds({ userId, orgId, displayName }, loadTransport).then(reloadQueue, () => {
      /* swallow-ok: الرفع التلقائي فشل (شبكة أو IndexedDB)؛ العمليات باقية بالجهاز وترتفع بالمحاولة الجاية أو بزرّ «أرسل الآن» */
    });
  }, [online, userId, orgId, displayName, mine, reloadQueue]);

  /** Enter: الخانة نفسها في القاعة التالية التي فيها هذه الخانة (القاعة التي سُجّلت هلاكاتها بلا خانة هلاكات). */
  const moveNext = (field: EntryField, flockId: string) => {
    const at = rows.findIndex((row) => row.flock.id === flockId);
    for (const row of rows.slice(at + 1)) {
      const element = fields.current.get(`${field}:${row.flock.id}`);
      if (element) {
        element.focus();
        return;
      }
    }
  };
  const register = (flockId: string) => (field: EntryField) => (element: HTMLInputElement | null) => {
    if (element) fields.current.set(`${field}:${flockId}`, element);
    else fields.current.delete(`${field}:${flockId}`);
  };

  const save = async () => {
    if (!stamp || !canSave) return;
    setBusy(true);
    setFailure(null);
    const nextErrors: typeof errors = {};
    // الخانات كما حُفظت: بعد الرفع تُفرغ خانات القاعة المحفوظة التي بقيت كما كانت، وما كُتب أثناء الرفع (والخانات مفتوحة) يبقى.
    const typedNow = entries;
    // عمليات القاعات كلّها، ولكلّ قاعة مداها فيها: تُكتب بمعاملة واحدة بعد الفحص (مراجعة 0036 R3).
    const inputs: EnqueueInput[] = [];
    const sent: { row: RoundRow; from: number }[] = [];
    try {
      const recordedAt = new Date().toISOString();
      for (const row of ready) {
        const entry = entryOf(row);
        // قاعة مقسومة (0038): هلاكات الأقسام أوّلاً بخاناتها، ومجموعها هلاكات اليوم يُفحص كما يُفحص الرقم الواحد.
        const split = row.total.deadEntered ? null : readParts(row.flock, entry, row.sectionDead);
        if (split !== null && 'field' in split) {
          nextErrors[row.flock.id] = { field: split.field, message: split.message };
          continue;
        }
        const deadText = row.total.deadEntered ? '' : split ? String(split.parts.reduce((sum, part) => sum + part, 0)) : partFields(row.flock).length > 0 ? '' : entry.dead; // number-ok: مجموع هلاكات الأقسام نصّاً لفحص الجولة نفسه، لا عرض
        // الإنتاج (0042) كارتوناً وطبقة ← بيض، يُفحص في الزيارة كما كان مجموع البيض (0032).
        const prod = kind === 'layer' ? readEggs(entry.prodCartons, entry.prodTrays) : { eggs: null };
        if ('error' in prod) {
          nextErrors[row.flock.id] = { field: prod.part === 'cartons' ? 'prodCartons' : 'prodTrays', message: eggsTextError(prod.error) };
          continue;
        }
        // الهلاكات قبل تسجيلها وحدها، والفحص على اليوم بعدها كما يفحصه الخادم (لا تتجاوز الحيّ بداية اليوم)، والبيض كما كان (0032).
        const read = readVisit(
          {
            dead: deadText,
            culled: '',
            feedKg: '',
            eggsTotal: prod.eggs === null ? '' : String(prod.eggs), // number-ok: بيض الإنتاج نصّاً لفحص الزيارة نفسه، لا عرض
            eggsBroken: kind === 'layer' ? entry.eggsBroken : '',
          },
          { kind, liveStart: row.liveStart, totals: { dead: row.total.dead, culled: row.total.culled, eggsTotal: row.total.eggsTotal } },
        );
        if ('error' in read) {
          const field: EntryField = read.field === 'eggsTotal' ? 'prodCartons' : read.field === 'eggsBroken' ? 'eggsBroken' : 'dead';
          nextErrors[row.flock.id] = {
            field,
            message: read.error === 'live_negative' ? t('round.error.dead_over_live', 'الهلاكات أكثر من الطيور الحيّة بداية اليوم ({live}).', { live: fmtInt(row.liveStart) }) : errorText(read.error, row.liveStart),
          };
          continue;
        }
        const gasRead = readGasAdd(entry.gas, row.gas.cylinders);
        if ('error' in gasRead) {
          nextErrors[row.flock.id] = { field: 'gas', message: gasErrorText(gasRead.error, row.gas.cylinders) };
          continue;
        }
        // التسويق (0042): يُضاف إلى تسويق اليوم، من بيضة إلى 10,000,000 (الخادم يرفض الصفر bad_value)، ومجموع اليوم بعده لا يتجاوز الحدّ (eggs_out_over).
        const out = kind === 'layer' ? readEggs(entry.outCartons, entry.outTrays) : { eggs: null };
        if ('error' in out) {
          nextErrors[row.flock.id] = { field: out.part === 'cartons' ? 'outCartons' : 'outTrays', message: eggsTextError(out.error) };
          continue;
        }
        if (out.eggs === 0) {
          nextErrors[row.flock.id] = { field: typed(entry.outCartons) ? 'outCartons' : 'outTrays', message: t('round.error.out_zero', 'اكتب التسويق كارتوناً أو طبقة على الأقلّ، أو اترك الخانتين فارغتين.') };
          continue;
        }
        if (out.eggs !== null && (row.eggsOut.eggs ?? 0) + out.eggs > MAX_EGGS) {
          nextErrors[row.flock.id] = {
            field: typed(entry.outCartons) ? 'outCartons' : 'outTrays',
            message: t('round.error.eggs_out_over', 'مجموع تسويق اليوم لا يتجاوز 10,000,000 بيضة، والمسجّل الآن {eggs}.', { eggs: eggsPhrase(row.eggsOut.eggs ?? 0) }),
          };
          continue;
        }
        sent.push({ row, from: inputs.length });
        const base = { flockId: row.flock.id, day: today, baseVersion: null } as const;
        if (read.values.dead !== null) inputs.push({ ...base, fn: 'set_flock_dead', payload: split ? { dead: read.values.dead, parts: split.parts } : { dead: read.values.dead } });
        if (gasRead.add !== null) inputs.push({ ...base, fn: 'add_flock_gas', payload: { add: gasRead.add } });
        if (read.values.eggs_total !== null || read.values.eggs_broken !== null) {
          // البيض زيارة تُضاف (بمعرّف من الجهاز، بلا نسخة)، بلا هلاكات: تلك في عمليتها.
          inputs.push({
            ...base,
            fn: 'save_flock_visit',
            payload: { visitId: crypto.randomUUID(), recordedAt, dead: null, culled: null, feed_kg: null, eggs_total: read.values.eggs_total, eggs_cracked: null, eggs_broken: read.values.eggs_broken, note: null, void: false },
          });
        }
        if (out.eggs !== null) inputs.push({ ...base, fn: 'add_flock_eggs_out', payload: { eggs_out_add: out.eggs } });
      }
      setErrors(nextErrors);
      // كلّها أو لا شيء: فشل كتابة في منتصفها (التخزين ممتلئ) لا يُبقي قاعات في الطابور وخاناتها مكتوبة، فلا تُرسل ثانيةً بالضغطة التالية.
      const ops = inputs.length > 0 ? await saveRounds(await openOutbox(), stamp, inputs) : [];
      const results = online && ops.length > 0 ? await uploadRounds(stamp, loadTransport).catch(() => []) : []; /* swallow-ok: الرفع فشل (IndexedDB)؛ العمليات باقية بالجهاز وصفوفها «محفوظة على هذا الجهاز» */
      // بلا نت: عدّاد الرأس («جولاتك المنتظرة») يتحدّث هسه، مو بالرفع الجاي.
      if (!online && ops.length > 0) {
        void refreshRoundQueue(stamp).catch(() => {
          /* swallow-ok: عدّ الطابور تعذّر؛ الرأس يتحدّث بالرفع الجاي */
        });
      }
      const outcome = new Map<string, SendResult>();
      for (const entry of results) outcome.set(entry.opId, entry.result);
      // لكلّ قاعة أسوأ نتائج عملياتها: الهلاكات المردودة لا يخفيها غاز حُفظ معها.
      const statuses = sent.map(({ row, from }, index) => ({ row, status: worst(ops.slice(from, sent[index + 1]?.from ?? ops.length).map((op) => statusOf(op ? outcome.get(op.id) : null))) ?? 'device' }));
      const fine = (status: RowStatus) => status === 'saved' || status === 'device';
      setEntries((current) => {
        const next = { ...current };
        for (const { row } of sent) {
          const flockId = row.flock.id;
          const left = afterSave(current[flockId], typedNow[flockId]);
          if (left) next[flockId] = left;
          else delete next[flockId];
        }
        // خانات فوج ما عاد بالجولة (أُغلق أو خرج من النطاق) ما تبقى تعلّم النافذة.
        for (const flockId of Object.keys(next)) if (!rows.some((row) => row.flock.id === flockId)) delete next[flockId];
        return next;
      });
      const others = [...statuses.filter(({ status }) => !fine(status)).map(({ row }) => hallLabel(row.hallName)), ...Object.keys(nextErrors).map((flockId) => names.get(flockId) ?? '')];
      setResult({ total: sent.length + Object.keys(nextErrors).length, saved: statuses.filter(({ status }) => fine(status)).length, others });
      // نتائج هذا الحفظ قيلت بملخّصه، فتنبيه «رُدّت» ما يكرّرها.
      ackRuns(stampKey(stamp), roundQueueStore.get().seq);
      reloadQueue();
    } catch (error) {
      setFailure(error);
    } finally {
      setBusy(false);
    }
  };

  // نتائج رفع ما قيلت بعد (رفع الخلفية لمّا رجع الاتصال، أو من شاشة ثانية): رُدّت أو تحتاج مراجعة، بأيّ يوم. المقول (بملخّص الحفظ أو بـ«حسناً») بالمخزن، فما
  // يرجع بكل فتح للشاشة.
  const seen = uploads.acked[key] ?? 0;
  const returnedRuns = uploads.runs.filter((run) => run.key === key && run.seq > seen);
  const parkedNames: string[] = [];
  const reviewNames: string[] = [];
  for (const run of returnedRuns) {
    for (const entry of run.results) {
      const label = t('round.uploads.item', '{hall} ({day})', { hall: names.get(entry.flockId) ?? t('round.review.flock', 'فوج'), day: fmtDay(entry.day) });
      if (entry.result.kind === 'parked' && !parkedNames.includes(label)) parkedNames.push(label);
      if (statusOf(entry.result) === 'review' && !reviewNames.includes(label)) reviewNames.push(label);
    }
  }

  const base = farmPath(kind);
  const separator = t('list.separator', '، ');

  return (
    <div className="flex flex-col gap-4">
      <PageHeader
        title={t('round.title', 'الجولة اليومية — {farm}', { farm: farmTitle(kind) })}
        subtitle={t('round.subtitle.once', 'جولة يوم {day}: الهلاكات مرّة في اليوم، والعلف يُرسل من بطاقة القاعة، والغاز يُضاف إلى مجموع اليوم.', { day: fmtDay(today) })}
        actions={
          <Link to={base} className={LINK_CLASS}>
            {t('round.back', 'إلى الحقول')}
          </Link>
        }
      />
      <Suspense fallback={null}>
        <halls.Reminders kind={kind} />
      </Suspense>
      {!canSave && session.status === 'ready' ? (
        <Notice tone="info" title={t('round.read_only', 'تعرض هذه الصفحة أرقام اليوم فقط.')}>
          {t('round.read_only.detail', 'لا يعدّل حسابك أرقام الجولة الآن؛ حدّث الصفحة إن كان هذا غير متوقّع.')}
        </Notice>
      ) : null}
      {canSave && !online ? <Notice tone="warning" title={t('round.offline.queue', 'بلا اتصال: الهلاكات والغاز والبيض والعلف تُحفظ على هذا الجهاز وتُرسل حين يعود الاتصال.')} /> : null}
      {mine > 0 ? (
        <Notice
          tone="info"
          title={mine === 1 ? t('round.pending.one', 'جولة واحدة على هذا الجهاز تنتظر الإرسال.') : mine === 2 ? t('round.pending.two', 'جولتان على هذا الجهاز تنتظران الإرسال.') : t('round.pending.n', 'جولات على هذا الجهاز تنتظر الإرسال: {n}.', { n: fmtInt(mine) })}
          action={
            online && stamp ? (
              <Button size="sm" variant="secondary" icon={<Send aria-hidden="true" className="size-4" />} onClick={() => void uploadRounds(stamp, loadTransport).then(reloadQueue, setFailure)} data-action="round-send">
                {t('round.send', 'أرسل الآن')}
              </Button>
            ) : (
              <CloudOff aria-hidden="true" className="size-5" />
            )
          }
        />
      ) : null}
      {parkedNames.length + reviewNames.length > 0 ? (
        <Notice
          tone="warning"
          title={t('round.uploads.title', 'جولات أُرسلت من هذا الجهاز ولم تُحفظ كما هي')}
          action={
            <Button size="sm" variant="secondary" onClick={() => ackRuns(key, uploads.seq)} data-action="round-uploads-seen">
              {t('round.uploads.seen', 'حسناً')}
            </Button>
          }
        >
          {parkedNames.length > 0 ? <p>{t('round.uploads.parked', 'رُدّت وبقيت في «جولات تحتاج مراجعة»: {halls}.', { halls: parkedNames.join(separator) })}</p> : null}
          {reviewNames.length > 0 ? <p>{t('round.uploads.review', 'تحتاج مراجعة في «جولات تحتاج مراجعة»: {halls}.', { halls: reviewNames.join(separator) })}</p> : null}
        </Notice>
      ) : null}
      {state.error instanceof NotConnectedError ? (
        <Notice tone="info" title={describeError(state.error).title} />
      ) : state.error ? (
        <LoadFailed what={t('round.what', 'أفواج الجولة')} error={state.error} onRetry={state.retry} />
      ) : null}
      {shown?.savedAt ? <Notice tone="warning" title={t('farm.offline', 'بلا اتصال: هذه آخر نسخة محفوظة على الجهاز.')} /> : null}
      {overview && rows.length === 0 ? <Notice tone="info" title={t('round.empty', 'لا أفواج نشطة اليوم.')} /> : null}
      {result ? (
        <Notice tone={result.others.length === 0 ? 'info' : 'warning'} title={result.total > 0 ? t('round.result', 'حُفظ {saved} من {total}', { saved: fmtInt(result.saved), total: fmtInt(result.total) }) : t('round.result.none.once', 'لم يُحفظ شيء.')}>
          {result.others.length > 0 ? <p>{t('round.result.check', 'راجع: {halls}', { halls: result.others.filter(Boolean).join(separator) })}</p> : null}
        </Notice>
      ) : null}
      {failure ? (
        <Notice tone="danger" title={describeError(failure).title}>
          {describeError(failure).detail}
        </Notice>
      ) : null}
      {rows.map((row) => (
        <RoundCard
          key={row.flock.id}
          row={row}
          kind={kind}
          today={today}
          entry={canSave ? entryOf(row) : null}
          onChange={(next) => setEntries((current) => ({ ...current, [row.flock.id]: next }))}
          error={errors[row.flock.id] ?? null}
          status={canSave && ENTRY_FIELDS.some((field) => typed(entryOf(row)[field])) ? null : rowStatus(row, queue.pending, uploads.runs, key, today)}
          online={online}
          stamp={canSave ? stamp : null}
          feedItems={overview?.feedItems ?? []}
          onFeedSent={feedSent(row.flock.id)}
          device={deviceFeed}
          onQueued={reloadQueue}
          Feed={halls.Feed}
          register={register(row.flock.id)}
          onEnter={(field) => moveNext(field, row.flock.id)}
        />
      ))}
      {rows.length > 0 && canSave ? (
        <div className="round-save sticky flex justify-end">
          <Button size="lg" onClick={() => void save()} busy={busy} disabled={ready.length === 0 || !stamp} data-action="round-save">
            {saveLabel(ready.length, ready[0] ? hallLabel(ready[0].hallName) : '')}
          </Button>
        </div>
      ) : null}
      <ReviewShelf
        entries={queue.review}
        names={names}
        halls={hallOf}
        kind={kind}
        onRemove={async (entry) => {
          if (!stamp) return;
          try {
            await removeReview(await openOutbox(), stamp, entry.id);
          } catch (error) {
            setFailure(error);
          }
          reloadQueue();
        }}
      />
    </div>
  );
}
