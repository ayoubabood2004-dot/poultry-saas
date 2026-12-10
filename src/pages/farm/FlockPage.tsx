import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useCallback, useEffect, useId, useMemo, useRef, useState, type ReactNode } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Button } from '../../components/ui/Button';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { DataTable, Num, type Column } from '../../components/ui/DataTable';
import { groupedHead } from '../../components/ui/groupedHead';
import { Dialog } from '../../components/ui/Dialog';
import { Field } from '../../components/ui/Field';
import { LoadFailed } from '../../components/ui/LoadFailed';
import { Notice } from '../../components/ui/Notice';
import { Segmented } from '../../components/ui/Segmented';
// أنماط الجدول الرسميّ (official.css) لورقة القاعة: كانت تأتي مع عدّاد «الصفحة العريضة» منه حتى 2026-12-03، والورقة لا تستعمل قطعةً منه (فحص official-tables G1).
import '../../components/ui/OfficialReport';
import { toast } from '../../components/ui/Toast';
import { WeightPad } from '../../components/ui/WeightPad';
import { addDays, localDay, type Day } from '../../domain/dates';
import { decimalText, parseDecimal, toScale } from '../../domain/decimal';
import { eggParts, eggsOf, MAX_EGGS, signedPart } from '../../domain/eggs';
import type { FlockKind } from '../../domain/flocks';
import type { Milli } from '../../domain/money';
import type { BaseUnit } from '../../domain/units';
import { CopyNoteView, useCopiedForm } from '../../lib/copiedForm';
import { parseDayText } from '../../lib/dayText';
import { describeError, NotConnectedError, RejectedError } from '../../lib/errors';
import { fedStore, nextTick, type FedSave } from '../../lib/farmCopy';
import { noSubmit } from '../../lib/formKeys';
import { columnDecimals, fmtCounted, fmtDay, fmtInt, fmtMilli, fmtQty, fmtQtyCell } from '../../lib/format';
import { t } from '../../lib/i18n';
import { onlineStore } from '../../lib/online';
import {
  MAX_KEROSENE_LITERS,
  openOutbox,
  pendingOps,
  removeReview,
  reviewEntries,
  saveRound,
  visitDayVersion,
  type EnqueueInput,
  type FeedOp,
  type FlockDayPayload,
  type FlockEggsOpeningPayload,
  type FlockEggsOutPayload,
  type FlockGasPayload,
  type FlockKerosenePayload,
  type OutboxOp,
  type ReviewEntry,
  type SendResult,
} from '../../lib/outbox';
import type { FlockSummary, HallView, SiteView } from '../../lib/repo/flocks';
import { parseDayRow, parseEggsOpening, parseEggsOut, parseGas, parseKerosene, recordFlockWeight } from '../../lib/repo/flocks';
import { listenOtherWindows } from '../../lib/roundWindows';
import {
  decideFlockReject,
  hallSheetArgs,
  loadHallSheet,
  toBaseQty,
  voidSheetFeed,
  type HallSheet,
  type RejectDecision,
  type SheetDay,
  type SheetFeedItem,
  type SheetFeedLine,
  type SheetMonth,
  type SheetReject,
  type SheetUnit,
} from '../../lib/repo/hallSheet';
import { shownFromCopy } from '../../lib/repo/kept';
import { refreshRoundQueue, roundQueueStore, stampKey, uploadRounds, type RoundRun } from '../../lib/roundUploads';
import { useStore } from '../../lib/store';
import { useLoad } from '../../lib/useLoad';
import FlockCard from '../halls/FlockCard';
import { failureText, surelyUnsaved } from '../halls/GivePage';
import { newTicketPath } from '../halls/ticketParts';
import { CARD_CLASS, givePath, LINK_CLASS } from './feed';
import { FlockEditDialog } from './FlockEditDialog';
import { HallDialog, OpenFlockDialog } from './hallDialogs';
import { afterDevice, deviceAmount, deviceQty, feedPendingKey, isFeedOp, onHandText, useFeedSend } from './feedSend';
import { DeviceFeed } from './RoundFeed';
import { BARREL_LITERS } from './gridLogic';
import { eggCountText, EggPart, eggsPhrase } from './eggsText';
import { isEggField, SheetGrid, type CellChange, type CellValue, type ChangeCheck, type ChangeResult, type DeadPartField, type EggField, type GridCell, type GridField, type SheetGridView, type SheetSubmit, type WriteField } from './SheetGrid';
import { eggsOutSoFar, gasSoFar, loadTransport, parkText, soFar } from './roundText';
import { farmPath, farmTitle, hallLabel, hallPath, loadOverviewKept, useStamp } from './shared';

// صفحة القاعة = ورقة القاعة (طلب المالك 2026-11-21 بصورة ورقته «هلاكات قاعة (7)»، «وجبة 2026-11-13»؛ عقد 0034/0035 الجزء C/S2،
// docs/HALLS_SHEET_PLAN.md المرحلة ٢): العنوان «هلاكات قاعة (N)» وتحته «وجبة يوم/شهر/سنة»، ثمّ صفّ واحد من الأفعال الكبيرة بلا قوائم داخل قوائم
// («أرسل علفاً» و«بيع» و«التقرير» و«عدّل الوجبة» و«أغلق الوجبة» أو «أعِد فتحها»)، ثمّ جدول الورقة نفسه من hall_sheet: العمر | التاريخ | الهلاكات |
// الغاز | الكاز (لتر) | العلف | الملاحظات (وللبيّاض البيض)، صفّ لكلّ يوم من التسكين حتى نهاية الوجبة، واليوم معلَّم وظاهر عند الفتح، وصفّ مجموع من الخادم.
// والكاز (0037، رسالة الزبون 2026-11-26) رقمٌ باللتر مثل الغاز من هذه الورقة وحدها (لا الجولة): set_flock_kerosene بنسخة صفّه، ويُكتب باللتر أو بالبرميل
// (البرميل 200 لتر، جواب المالك) ويُحفظ لتراً.
// والورقة مقفولة (عقد 0036 S2، كلمة المالك 2026-11-24): لا خانة تُلمس، وفوقها «✎ تعديل الجدول»، وبعده جدول كإكسل (SheetGrid: الأسهم وEnter وTab والكتابة
// فوق القيمة والنسخ واللصق والتراجع بالحاسوب، والكتابة بقواعد ورقة الخانة نفسها cellWrite)؛ وباللمس في وضع التعديل:
// لمسة على خانة الهلاكات أو الغاز أو البيض أو الملاحظة تفتح ورقة سفلية بلوحة أرقام التطبيق و«تم» (هلاكات يوم = 3 لمسات)، بالطابور نفسه بلا نت:
// الهلاكات والبيض والملاحظة save_flock_day بنسخة صفّ اليوم (والمستبعد القديم يُصفَّر فيبقى داخل الهلاكات)، والغاز set_flock_gas بنسخة صفّه؛ والخانة
// «بانتظار الرفع» حتى تُحفظ. ولمسة على خانة العلف (أو «أرسل علفاً» لليوم) تفتح ورقة العلف: ما أُرسل لذلك اليوم بـ«ألغِ»، واختيار العلف (آخره جاهز)
// والكمية بالكيس أو الكيلو، و«أرسل» من «رصيد العلف» بنت (send_flock_feed) بمرجع محفوظ خارج المكوّن. وكلّ أيام الوجبة القائمة تُكتب مهما فاتت (لا حدّ
// أيام سبعة)، والمغلقة قراءة فقط. وما رُدّ من الأجهزة (flock_day_rejects) جمل بـ«أُدخلت» و«تجاهل»، وما بقي على هذا الجهاز ولم يُحفظ يُدلّ عليه.

type Nav = { prev: HallView | null; next: HallView | null };
/** خانة تُكتب في الورقة: الهلاكات (أو هلاكات قسم في قاعة مقسومة، 0038) والغاز والكاز والبيض والملاحظة. */
type CellField = WriteField;
/** رقم القسم (0..3) لخانة هلاكات قسم، وإلّا null. */
const partIndex = (field: GridField): number | null => (field === 'dead1' ? 0 : field === 'dead2' ? 1 : field === 'dead3' ? 2 : field === 'dead4' ? 3 : null);
/** خانة هلاكات القسم i (0..3). */
const PART_FIELDS: readonly DeadPartField[] = ['dead1', 'dead2', 'dead3', 'dead4'];

/** آخر قراءة ناجحة تبقى معروضة أثناء القراءة من جديد (useLoad يرجّع null أثناءها): الورقة ونوافذها لا تُطوى ولا تقفز. */
function useKept<T>(data: T | null): T | null {
  const [kept, setKept] = useState<T | null>(data);
  if (data !== null && data !== kept) setKept(data);
  return data ?? kept;
}

/** اسم القاعة بعد كلمة «قاعة» في عنوان: الرقم وحده رقم القاعة، و«قاعة 5» تُقرأ «5» (لا «قاعة قاعة 5»)، وغيرها باسمه. */
export function sheetHallName(name: string): string {
  return name.trim().replace(/^قاعة\s+/u, ''); // i18n-ok: بادئة اسم القاعة كما يكتبه المدير تُشال من العنوان
}

/** «هلاكات قاعة (7)». */
function sheetTitle(name: string): string {
  return t('sheet.title', 'هلاكات قاعة ({hall})', { hall: sheetHallName(name) });
}

/** تاريخ صفّ الورقة يوم/شهر (السنة في سطر «وجبة» فوق الجدول): العمودان الأوّلان أضيق فيتّسع الهاتف للورقة. */
const rowDay = (on: Day): string => fmtDay(on).slice(0, 5);

/**
 * ما حُفظ من هذا الجهاز لهذا الفوج في رفعٍ بهذه الجلسة (رافع الخلفية والورقة معاً: roundQueueStore)، بنسخة صفّه بعده. الورقة تعرضه وتبني التعديل التالي
 * على نسخته حتى تصلها قراءة بعده (مراجعة 0035): رفعٌ في الخلفية لا يغيّر القراءة المعروضة، فكانت الخانة ترجع إلى القيمة القديمة بعد الرفع، والتعديل التالي
 * يُرسل بالنسخة القديمة فيُرَدّ stale_day أو stale_gas. day: حمولة مجموع اليوم («بلا تغيير» غائبة)، أو صفّ اليوم كلّه بعد زيارة.
 */
export type SavedEdit =
  | { kind: 'gas'; on: Day; version: number; cylinders: number | null }
  | { kind: 'kerosene'; on: Day; version: number; liters: number | null }
  /** broken: مكسور اليوم في صفّه بعد زيارة أو هلاكات اليوم (مراجعة 0042 C3)؛ ومجموع اليوم من الورقة لا يكتبه. */
  | { kind: 'day'; on: Day; version: number; dead?: number; deadParts?: number[] | null; culled?: number; eggs?: number | null; broken?: number | null; note?: string | null }
  /** 0042 (البيّاض): تسويق اليوم بعد التصحيح أو الإضافة بنسخة صفّه، والرصيد السابق للوجبة بنسخته (يومه يوم التسكين). */
  | { kind: 'eggsOut'; on: Day; version: number; eggs: number | null }
  | { kind: 'opening'; on: Day; version: number; eggs: number | null };

const given = <T,>(value: T | null | undefined): value is T => value !== null && value !== undefined;

export function savedEdits(runs: readonly RoundRun[], key: string, flockId: string): SavedEdit[] {
  const edits: SavedEdit[] = [];
  for (const run of runs) {
    if (run.key !== key) continue;
    for (const entry of run.results) {
      if (entry.flockId !== flockId || entry.result.kind !== 'saved') continue;
      const { version } = entry.result;
      // «حُفظ» بلا نسخة: مسحٌ لما لا صفّ له في الخادم، لم يُكتب شيء ولا يتغيّر ما يُعرض.
      if (version === null) continue;
      if (entry.fn === 'set_flock_gas') {
        edits.push({ kind: 'gas', on: entry.day, version, cylinders: (entry.payload as FlockGasPayload).cylinders });
      } else if (entry.fn === 'set_flock_kerosene') {
        // كاز اليوم (0037): كما أرجعه الخادم إن قرأه المحلّل، وإلّا كما أُرسل (النسخة من الجواب نفسه).
        let liters = (entry.payload as FlockKerosenePayload).liters;
        try {
          if (entry.result.kerosene !== undefined) liters = parseKerosene(entry.result.kerosene).liters;
        } catch { // swallow-ok: جواب بشكل غريب: يُعرض ما أُرسل، والقراءة من جديد بعد الرفع تعرض الخادم
          /* كما أُرسل */
        }
        edits.push({ kind: 'kerosene', on: entry.day, version, liters });
      } else if (entry.fn === 'add_flock_gas') {
        // قناني أُرسلت من الجولة (0036): غاز اليوم بعد الإضافة كما أرجعه الخادم (فحصه المحلّل قبل أن تُعدّ محفوظة)، لا الإضافة وحدها.
        try {
          const gas = parseGas(entry.result.gas);
          if (gas.version !== null) edits.push({ kind: 'gas', on: entry.day, version: gas.version, cylinders: gas.cylinders });
        } catch { // swallow-ok: جواب بشكل غريب لا يُعرض؛ القراءة من جديد بعد الرفع تعرضه من الخادم
          continue;
        }
      } else if (entry.fn === 'set_flock_eggs_out' || entry.fn === 'add_flock_eggs_out') {
        // تسويق اليوم (0042) بعد التصحيح أو الإضافة كما أرجعه الخادم (فحصه المحلّل قبل أن تُعدّ محفوظة)، وإلّا التصحيح كما أُرسل؛ والإضافة بلا جوابها لا
        // يُعرف مجموعها فلا تُعرض (القراءة بعد الرفع تعرضه).
        let eggs: number | null | undefined = entry.fn === 'set_flock_eggs_out' ? (entry.payload as FlockEggsOutPayload).eggs_out : undefined;
        try {
          if (entry.result.eggsOut !== undefined) eggs = parseEggsOut(entry.result.eggsOut).eggs;
        } catch { // swallow-ok: جواب بشكل غريب: التصحيح كما أُرسل، والإضافة تنتظر القراءة بعد الرفع
          if (entry.fn === 'add_flock_eggs_out') continue;
        }
        if (eggs !== undefined) edits.push({ kind: 'eggsOut', on: entry.day, version, eggs });
      } else if (entry.fn === 'set_flock_eggs_opening') {
        // الرصيد السابق (0042) كما أرجعه الخادم، وإلّا كما أُرسل.
        let eggs = (entry.payload as FlockEggsOpeningPayload).eggs_opening;
        try {
          if (entry.result.eggsOpening !== undefined) eggs = parseEggsOpening(entry.result.eggsOpening).eggs;
        } catch { // swallow-ok: جواب بشكل غريب: يُعرض ما أُرسل، والقراءة بعد الرفع تعرض الخادم
          /* كما أُرسل */
        }
        edits.push({ kind: 'opening', on: entry.day, version, eggs });
      } else if (entry.fn === 'save_flock_day') {
        const payload = entry.payload as FlockDayPayload;
        edits.push({
          kind: 'day',
          on: entry.day,
          version,
          ...(given(payload.dead) ? { dead: payload.dead } : {}),
          ...(given(payload.dead_parts) ? { deadParts: payload.dead_parts } : {}),
          ...(given(payload.culled) ? { culled: payload.culled } : {}),
          ...(given(payload.eggs_total) ? { eggs: payload.eggs_total } : {}),
          ...(given(payload.note) ? { note: payload.note === '' ? null : payload.note } : {}),
        });
      } else {
        // زيارة، أو هلاكات اليوم مرّة (set_flock_dead، 0036): صفّ اليوم بعدها كما أرجعه الخادم (فحصه المحلّل قبل أن تُعدّ محفوظة).
        const after = visitDayVersion(entry.result.day);
        if (after === null) continue;
        try {
          const row = parseDayRow(entry.result.day);
          edits.push({ kind: 'day', on: entry.day, version: after, dead: row.dead ?? 0, deadParts: row.deadParts, culled: row.culled ?? 0, eggs: row.eggsTotal, broken: row.eggsBroken, note: row.note });
        } catch { // swallow-ok: صفّ يوم بشكل غريب لا يُعرض؛ القراءة من جديد بعد الرفع تعرضه من الخادم
          continue;
        }
      }
    }
  }
  return edits;
}

/** ما حُفظ من هذا الجهاز لهذا الفوج، ويتجدّد مع كلّ رفع. */
function useSavedEdits(flockId: string): readonly SavedEdit[] {
  const stamp = useStamp();
  const runs = useStore(roundQueueStore).runs;
  const key = stamp ? stampKey(stamp) : '';
  return useMemo(() => (key ? savedEdits(runs, key, flockId) : []), [runs, key, flockId]);
}

/**
 * رفعٌ من هذا الجهاز مسّ هذا الفوج (من الورقة أو من الخلفية): رقمه مفتاحٌ لقراءة الورقة، فتُقرأ من جديد بعده بلا نداء من الشاشة؛ وأوّل ما يُفتح الرقم
 * الحاليّ فلا قراءة زائدة.
 */
function useUploadMark(flockId: string): number {
  const stamp = useStamp();
  const runs = useStore(roundQueueStore).runs;
  const key = stamp ? stampKey(stamp) : '';
  return runs.reduce((mark, run) => (run.key === key && run.results.some((entry) => entry.flockId === flockId) ? Math.max(mark, run.seq) : mark), 0);
}

/**
 * عمليات هذا الجهاز لهذا الفوج ولم تُرفع بعد، ومرفوضاته في رفّ المراجعة: تُقرأ عند الفتح وبعد كلّ رفع وكلّ حفظ. ومعها علف الجهاز الذي لم يُصرف لكلّ القاعات
 * (المرحلة ٣ «ع»): «عندك» في نافذة العلف ناقصاً منه («رصيد العلف» واحد للمنشأة).
 */
function useDeviceOps(flockId: string, tick: number): { ops: readonly OutboxOp[]; review: readonly ReviewEntry[]; feed: readonly FeedOp[] } {
  const stamp = useStamp();
  const uploads = useStore(roundQueueStore).seq;
  const [state, setState] = useState<{ key: string; ops: OutboxOp[]; review: ReviewEntry[]; feed: FeedOp[] } | null>(null);
  const userId = stamp?.userId ?? null;
  const orgId = stamp?.orgId ?? null;
  const displayName = stamp?.displayName ?? '';
  const key = `${userId}:${orgId}:${flockId}`;
  useEffect(() => {
    if (!userId || !orgId) return;
    let cancelled = false;
    const owner = { userId, orgId, displayName };
    openOutbox()
      .then(async (db) => ({ ops: await pendingOps(db, owner), review: await reviewEntries(db, owner) }))
      .then(
        ({ ops, review }) => {
          if (!cancelled) setState({ key: `${userId}:${orgId}:${flockId}`, ops: ops.filter((op) => op.flockId === flockId), review: review.filter((entry) => entry.op.flockId === flockId), feed: ops.filter(isFeedOp) });
        },
        () => {
          /* swallow-ok: الطابور ما انقرا (IndexedDB ممنوع)؛ الورقة تعرض قيم الخادم وحدها */
        },
      );
    return () => {
      cancelled = true;
    };
  }, [userId, orgId, displayName, flockId, uploads, tick]);
  return state?.key === key ? state : NO_DEVICE;
}
const NO_DEVICE = { ops: [] as readonly OutboxOp[], review: [] as readonly ReviewEntry[], feed: [] as readonly FeedOp[] };

/**
 * قيم الخانة كما يجب أن تُرى: قراءة الخادم، ثمّ ما حُفظ من هذا الجهاز بنسخة أحدث منها (لم تصل الورقةَ قراءةٌ بعده)، ثمّ عمليات الجهاز التي لم تُرفع
 * (الهلاكات والبيض من مجموع اليوم والزيارات: soFar، والملاحظة والغاز من أحدث عملية لهما). والنسختان أكبر ما رآه الجهاز لصفّ اليوم ولصفّ الغاز: عليهما
 * يُبنى التعديل التالي.
 */
interface Shown {
  dead: number;
  /** المستبعد القديم داخل dead: تعديل الهلاكات يصفّره. */
  culled: number;
  /** 0038: هلاكات اليوم لكلّ قسم في قاعة مقسومة (مجموعها dead)، أو null. */
  deadParts: number[] | null;
  eggs: number | null;
  note: string | null;
  gas: number | null;
  /** لترات الكاز (0037)، أو null: لم يُسجَّل. */
  kerosene: number | null;
  dayVersion: number | null;
  gasVersion: number | null;
  keroseneVersion: number | null;
  /** لليوم جولة محفوظة أو منتظرة: الهلاكات تُعرض ولو صفراً. */
  recorded: boolean;
  /**
   * 0042 (البيّاض): المكسور كما يُرى (قراءة اليوم، ثمّ صفّه بعد زيارة حُفظت من هذا الجهاز بنسخة أحدث، ثمّ زياراته التي لم تُرفع؛ لا يُكتب من الورقة). كان
   * من القراءة وحدها بعد الزيارة المحفوظة حتى تصل قراءة بعدها، فيزيد الرصيد بمكسورها ويُفحص الإنتاج على مكسور قديم (مراجعة 0042 C3).
   */
  broken: number | null;
  /**
   * 0042: تسويق اليوم بالبيض كما يُرى (قراءته، ثمّ ما حُفظ من هذا الجهاز بنسخة أحدث، ثمّ عمليات الجهاز: التصحيح يحلّ محلّه والإضافة من الجولة تُضاف،
   * eggsOutSoFar)، ونسخة صفّه: عليها يُبنى تصحيح الورقة التالي.
   */
  eggsOut: number | null;
  eggsOutVersion: number | null;
  /** إضافات الجولة المعدودة في الغاز والتسويق كما يُريان (gasSoFar وeggsOutSoFar): يحملها تصحيح الورقة (seen، مراجعة 0042 F2). */
  gasSeen: string[];
  eggsOutSeen: string[];
  /** في الخانة عملية لم تُرفع بعد. */
  pending: ReadonlySet<CellField>;
}

const PROD_FIELDS: readonly CellField[] = ['prodCartons', 'prodTrays'];
const OUT_FIELDS: readonly CellField[] = ['outCartons', 'outTrays'];

function shownOf(day: SheetDay, ops: readonly OutboxOp[], saved: readonly SavedEdit[]): Shown {
  let deadOnly = day.dead - day.culled;
  let culled = day.culled;
  let deadParts = day.deadParts;
  let eggs = day.eggsTotal;
  let broken = day.eggsBroken;
  let note = day.note;
  let gas = day.gas;
  let kerosene = day.kerosene;
  let dayVersion = day.dayVersion;
  let gasVersion = day.gasVersion;
  let keroseneVersion = day.keroseneVersion;
  let eggsOut = day.eggsOut;
  let eggsOutVersion = day.eggsOutVersion;
  for (const edit of saved.filter((entry) => entry.on === day.on).sort((a, b) => a.version - b.version)) {
    // الرصيد السابق للوجبة (يومه يوم التسكين) ليس من صفّ اليوم: openingOf.
    if (edit.kind === 'opening') continue;
    if (edit.kind === 'eggsOut') {
      if (edit.version > (eggsOutVersion ?? 0)) {
        eggsOut = edit.eggs;
        eggsOutVersion = edit.version;
      }
      continue;
    }
    if (edit.kind === 'gas') {
      if (edit.version > (gasVersion ?? 0)) {
        gas = edit.cylinders;
        gasVersion = edit.version;
      }
      continue;
    }
    if (edit.kind === 'kerosene') {
      if (edit.version > (keroseneVersion ?? 0)) {
        kerosene = edit.liters;
        keroseneVersion = edit.version;
      }
      continue;
    }
    if (edit.version <= (dayVersion ?? 0)) continue;
    if (edit.dead !== undefined) deadOnly = edit.dead;
    if (edit.deadParts !== undefined) deadParts = edit.deadParts;
    if (edit.culled !== undefined) culled = edit.culled;
    if (edit.eggs !== undefined) eggs = edit.eggs;
    if (edit.broken !== undefined) broken = edit.broken;
    if (edit.note !== undefined) note = edit.note;
    dayVersion = edit.version;
  }
  const own = ops.filter((op) => op.day === day.on).sort((a, b) => a.createdAt - b.createdAt);
  const pending = new Set<CellField>();
  // الغاز بنوعيه كما تعدّه الجولة (gasSoFar): التصحيح يحلّ محلّ المجموع، والقناني المرسلة من الجولة (add_flock_gas، 0036) تُضاف إليه.
  const gasNow = gasSoFar(gas, own);
  gas = gasNow.cylinders;
  if (gasNow.pending) pending.add('gas');
  // والتسويق كذلك (0042): تصحيح الورقة يحلّ محلّه، وما سُوّق من الجولة يُضاف إليه.
  const outNow = eggsOutSoFar(eggsOut, own);
  eggsOut = outNow.eggs;
  if (outNow.pending) for (const field of OUT_FIELDS) pending.add(field);
  const totals = own.filter((op) => op.fn !== 'set_flock_gas' && op.fn !== 'add_flock_gas' && op.fn !== 'set_flock_kerosene');
  for (const op of own) {
    // والعلف على الجهاز (المرحلة ٣ «ع») خارج خانات صفّ اليوم: سطره «على الجهاز» في خانة العلف، لا هلاكات ولا بيض «بانتظار الرفع».
    if (op.fn === 'set_flock_gas' || op.fn === 'add_flock_gas' || op.fn === 'set_flock_eggs_out' || op.fn === 'add_flock_eggs_out' || op.fn === 'set_flock_eggs_opening' || op.fn === 'send_flock_feed') {
      continue;
    } else if (op.fn === 'set_flock_kerosene') {
      // كاز اليوم (0037): التصحيح يحلّ محلّ المحفوظ، كتصحيح الغاز.
      kerosene = op.payload.liters;
      pending.add('kerosene');
    } else if (op.fn === 'set_flock_dead') {
      // هلاكات اليوم مرّة من الجولة (0036): خانة الهلاكات وحدها تنتظر، ومجموعها من soFar (وأقسامها منها، 0038).
      pending.add('dead');
    } else if (op.fn === 'save_flock_day') {
      if (given(op.payload.dead)) pending.add('dead');
      if (given(op.payload.dead_parts)) deadParts = op.payload.dead_parts;
      if (given(op.payload.culled)) culled = op.payload.culled;
      if (given(op.payload.eggs_total)) for (const field of PROD_FIELDS) pending.add(field);
      if (given(op.payload.note)) {
        note = op.payload.note === '' ? null : op.payload.note;
        pending.add('note');
      }
    } else {
      pending.add('dead');
      if (op.payload.eggs_total !== null) for (const field of PROD_FIELDS) pending.add(field);
    }
  }
  const total = soFar({ dead: deadOnly + culled, culled: 0, feedKg: null, eggsTotal: eggs, eggsBroken: broken, deadParts }, totals);
  return {
    dead: total.dead + total.culled,
    deadParts: total.deadParts,
    culled,
    eggs: total.eggsTotal,
    note,
    gas,
    kerosene,
    dayVersion,
    gasVersion,
    keroseneVersion,
    recorded: dayVersion !== null || pending.has('dead'),
    broken: total.eggsBroken,
    eggsOut,
    eggsOutVersion,
    gasSeen: gasNow.seen,
    eggsOutSeen: outNow.seen,
    pending,
  };
}

/** الرصيد السابق للوجبة كما يُرى (0042): قراءة الورقة، ثمّ ما حُفظ من هذا الجهاز بنسخة أحدث، ثمّ أحدث عملية على الجهاز لم تُرفع. */
interface Opening {
  eggs: number | null;
  /** نسخته على الوجبة (0: لم يُكتب قطّ)، أو null: خادم قبل 0042. */
  version: number | null;
  pending: boolean;
}

function openingOf(sheet: HallSheet, ops: readonly OutboxOp[], saved: readonly SavedEdit[]): Opening {
  let eggs = sheet.summary.eggsOpening;
  let version = sheet.summary.eggsOpeningVersion;
  for (const edit of saved) {
    if (edit.kind === 'opening' && edit.version > (version ?? 0)) {
      eggs = edit.eggs;
      version = edit.version;
    }
  }
  const own = ops.filter((op) => op.fn === 'set_flock_eggs_opening').sort((a, b) => a.createdAt - b.createdAt);
  const last = own[own.length - 1];
  if (last?.fn === 'set_flock_eggs_opening') eggs = last.payload.eggs_opening;
  return { eggs, version, pending: own.length > 0 };
}

/**
 * رصيد البيض آخر كلّ يوم كما يُرى (0042): رصيد الخادم لذلك اليوم وفوقه فرق ما على هذا الجهاز ولم تصله القراءة، متراكماً من أوّل الوجبة (الرصيد السابق،
 * ثمّ لكلّ يوم الإنتاج − المكسور − التسويق كما تُرى ناقص قراءتها)، وأوّل يوم سالب لجملة الورقة. للبيّاض من خادم 0042 وحده (eggsReady)، وإلّا null.
 */
interface Balances {
  opening: Opening;
  days: ReadonlyMap<Day, number>;
  firstNegative: Day | null;
}

function balancesOf(sheet: HallSheet, ops: readonly OutboxOp[], saved: readonly SavedEdit[]): Balances {
  const opening = openingOf(sheet, ops, saved);
  const days = new Map<Day, number>();
  let delta = (opening.eggs ?? 0) - (sheet.summary.eggsOpening ?? 0);
  let firstNegative: Day | null = null;
  for (const day of [...sheet.days].sort((a, b) => (a.on < b.on ? -1 : a.on > b.on ? 1 : 0))) {
    if (day.eggsBalance === null) continue;
    const shown = shownOf(day, ops, saved);
    delta += (shown.eggs ?? 0) - (day.eggsTotal ?? 0) - ((shown.broken ?? 0) - (day.eggsBroken ?? 0)) - ((shown.eggsOut ?? 0) - (day.eggsOut ?? 0));
    const eggs = day.eggsBalance + delta;
    days.set(day.on, eggs);
    if (eggs < 0 && firstNegative === null) firstNegative = day.on;
  }
  return { opening, days, firstNegative };
}

/** سطر «رصيد سابق» أوّل ورقة الشهر (0042): الرصيد السابق للوجبة يُكتب في شهرها الأوّل (opening)، وفي غيره رصيد آخر الشهر الذي قبله للقراءة (month). */
type Carry = 'opening' | 'month';
type CarryRow = SheetDay & { carry: Carry };
const carryOf = (day: SheetDay): Carry | null => (day as Partial<CarryRow>).carry ?? null;

/** الخادم يعرف التسويق والرصيد السابق والأشهر (0042) لهذه الوجبة البيّاض؛ وإلّا فالأيّام كلّها بلا أشهر، والتسويق والرصيد للقراءة. */
const eggsReady = (sheet: HallSheet): boolean => sheet.flock.kind === 'layer' && sheet.months !== null && sheet.summary.eggsOpeningVersion !== null;

/**
 * أشهر الورقة (0042، months) التي بدأت حتى يوم الخادم، والأحدث أوّلاً (الشهر الحاليّ أوّلها؛ وكلّها إن لم يبدأ شيء)؛ أو null: خادم قبل 0042 أو بلا
 * أيّام. لأوراق الأشهر ولتقرير الشهر.
 */
export function startedMonths(sheet: HallSheet): SheetMonth[] | null {
  if (!sheet.months) return null;
  const started = sheet.months.filter((month) => month.from <= sheet.today);
  const months = started.length > 0 ? started : sheet.months;
  return months.length === 0 ? null : [...months].sort((a, b) => (a.month < b.month ? 1 : a.month > b.month ? -1 : 0));
}

/** أوراق الأشهر (0042، كأوراق الإكسل «شهر 2026-12») لورقة البيّاض وحدها؛ واللحم أو خادم قبل 0042 null: الأيّام كلّها كما كانت. */
export const sheetMonths = (sheet: HallSheet): SheetMonth[] | null => (eggsReady(sheet) ? startedMonths(sheet) : null);

/** الشهر المختار، وإلّا شهر يوم الخادم، وإلّا أحدث شهر. */
export function pickMonth(months: readonly SheetMonth[], picked: string | null, today: Day): SheetMonth | null {
  return months.find((month) => month.month === picked) ?? months.find((month) => month.from <= today && today <= month.to) ?? months[0] ?? null;
}

/**
 * صفوف الورقة المعروضة: أيّام الشهر المختار وقبلها سطر «رصيد سابق» (يومه اليوم الذي قبل أوّلها، والعدد الحيّ أوّل الشهر، والرصيد السابق للوجبة أو رصيد
 * أوّل الشهر)؛ وبلا شهر (اللحم، أو خادم قبل 0042) الأيّام كلّها كما كانت.
 */
export function sheetRows(sheet: HallSheet, month: SheetMonth | null): SheetDay[] {
  if (!month) return sheet.days;
  const days = sheet.days.filter((day) => day.on >= month.from && day.on <= month.to);
  const first = days[0];
  if (!first) return days;
  const opening = first.on <= sheet.flock.placedOn;
  const live = opening ? (first.liveStart ?? sheet.flock.placedCount) : month.liveStart;
  const carry: CarryRow = {
    on: addDays(first.on, -1),
    age: first.age - 1,
    dayNo: 0,
    dead: 0,
    culled: 0,
    dayVersion: null,
    note: null,
    gas: null,
    gasVersion: null,
    kerosene: null,
    deadParts: null,
    keroseneVersion: null,
    feedKg: null,
    carryInKg: null,
    feedBackKg: null,
    feed: [],
    eggsTotal: null,
    eggsCracked: null,
    eggsBroken: null,
    soldBirds: 0,
    soldNetKg: null,
    liveEnd: live,
    liveStart: live,
    eggsOut: null,
    eggsOutVersion: null,
    eggsBalance: opening ? sheet.summary.eggsOpening : month.eggsBalanceStart,
    carry: opening ? 'opening' : 'month',
  };
  return [carry, ...days];
}

/** نتيجة رفع خانة بجملة (أو «على الجهاز» حين لم تُرفع). */
function resultToast(result: SendResult | null, online: boolean) {
  if (result === null) {
    toast({ tone: 'info', title: online ? t('sheet.saved.later', 'حُفظ على هذا الجهاز ويُرسل بعد قليل.') : t('sheet.saved.device', 'حُفظ على هذا الجهاز ويُرسل حين يعود الاتصال.') });
    return;
  }
  switch (result.kind) {
    case 'saved':
      toast({ tone: 'success', title: t('sheet.saved', 'حُفظ.') });
      return;
    case 'parked':
      toast({ tone: 'warning', title: t('sheet.parked', 'لم يُحفظ: {why}.', { why: parkText(result.reason ?? null) }), detail: t('sheet.on_shelf', 'بقي على هذا الجهاز في «جولات تحتاج مراجعة».') });
      return;
    case 'stale_day':
    case 'stale_gas':
    case 'stale_kerosene':
    case 'stale_eggs_out':
    case 'stale_visit':
      toast({ tone: 'warning', title: t('sheet.stale', 'تغيّر هذا اليوم من جهاز آخر قبل أن يصل تعديلك، فلم يُكتب فوقه.'), detail: t('sheet.on_shelf', 'بقي على هذا الجهاز في «جولات تحتاج مراجعة».') });
      return;
    case 'stale_eggs_opening':
      toast({ tone: 'warning', title: t('sheet.stale_opening', 'تغيّر رصيد البيض السابق من جهاز آخر قبل أن يصل تعديلك، فلم يُكتب فوقه.'), detail: t('sheet.on_shelf', 'بقي على هذا الجهاز في «جولات تحتاج مراجعة».') });
      return;
    case 'rejected':
      toast({ tone: 'danger', title: t('sheet.rejected', 'لم يُحفظ.'), detail: result.hint ?? describeError(new Error(result.code)).detail });
      return;
    default:
      toast({ tone: 'warning', title: t('sheet.held', 'محفوظ على هذا الجهاز: ادخل من جديد ليُرسل.') });
  }
}

// ─── ورقة الخانة: لوحة الأرقام و«تم» ────────────────────────────────────────────────────────────────────────────────

const MAX_BIRDS = 10_000_000;
const MAX_CYLINDERS = 1000;

/** لترات الكاز بالفصحى: «400 لتر»، «لتران»، «5 لترات»، «20 لتراً». */
const litersText = (liters: number): string => fmtQty(BigInt(liters) * 1000n, 'L').main;
/** عدد البراميل بالفصحى: «برميل واحد»، «برميلان»، «3 براميل»، «11 برميلاً». */
const barrelsText = (n: number): string =>
  fmtCounted(BigInt(n) * 1000n, t('unit.barrel', 'برميل'), { one: t('unit.barrel.one', 'برميل واحد'), two: t('unit.barrel.two', 'برميلان'), few: t('unit.barrel.few', 'براميل'), many: t('unit.barrel.many', 'برميلاً') });

function fieldLabel(field: CellField): string {
  switch (field) {
    case 'dead1':
    case 'dead2':
    case 'dead3':
    case 'dead4':
      return t('sheet.col.dead_part', 'هلاكات ق{n}', { n: fmtInt((partIndex(field) ?? 0) + 1) });
    case 'dead':
      return t('sheet.col.dead', 'الهلاكات');
    case 'gas':
      return t('sheet.col.gas', 'الغاز');
    case 'kerosene':
      return t('sheet.col.kerosene', 'الكاز (لتر)');
    case 'prodCartons':
      return t('sheet.col.prod_cartons', 'الإنتاج (كارتون)');
    case 'prodTrays':
      return t('sheet.col.prod_trays', 'الإنتاج (طبقة)');
    case 'outCartons':
      return t('sheet.col.out_cartons', 'التسويق (كارتون)');
    case 'outTrays':
      return t('sheet.col.out_trays', 'التسويق (طبقة)');
    case 'balCartons':
      return t('sheet.col.bal_cartons', 'الرصيد (كارتون)');
    case 'balTrays':
      return t('sheet.col.bal_trays', 'الرصيد (طبقة)');
    case 'note':
      return t('sheet.col.note', 'الملاحظات');
  }
}

/** لماذا لا تُكتب خانة التسويق (عقد 0044، كلمة المالك: «التسويق يُعرض ولا يُكتب»): يُكتب من «الحسابات» ببيع البيض من قاعاته. */
const outFromAccounts = (): string => t('sheet.grid.out_accounts', 'التسويق من «الحسابات»: يُكتب هناك ببيع البيض من قاعاته، وهنا للعرض.');

/** ما يُكتب بخانة جزءٍ من البيض: الإنتاج أو الرصيد السابق (سطر «رصيد سابق»)؛ والتسويق للعرض. */
const eggKind = (field: EggField): 'prod' | 'out' | 'opening' => (field === 'prodCartons' || field === 'prodTrays' ? 'prod' : field === 'outCartons' || field === 'outTrays' ? 'out' : 'opening');
const cartonsPart = (field: EggField): boolean => field === 'prodCartons' || field === 'outCartons' || field === 'balCartons';
/** البيض الذي تكتب فيه خانة جزء كما يُرى: إنتاج اليوم أو تسويقه أو الرصيد السابق. */
const eggsIn = (field: EggField, shown: Shown, opening: Opening | null): number | null => {
  const kind = eggKind(field);
  return kind === 'prod' ? shown.eggs : kind === 'out' ? shown.eggsOut : (opening?.eggs ?? null);
};

/** ما تكتبه خانة يوم: عملية الطابور، أو لا شيء (الملاحظة كما هي، أو غاز فارغ يُمسح)، أو جملة الخطأ. */
type CellWrite = { kind: 'input'; input: EnqueueInput } | { kind: 'same' } | { kind: 'error'; error: string };

/**
 * خانة يوم إلى عملية الطابور، بقواعد واحدة لورقة الخانة (CellSheet) وللجدول كإكسل (عقد 0036 S2): الحدود قبل الحفظ كما يفحصها الخادم (الهلاكات لا تتجاوز
 * الحيّ الآن مع هلاكات اليوم نفسه، والقناني حتى 1,000، والبيض حتى 10,000,000، والملاحظة حتى 500 حرف)، والنسخة التي يُبنى عليها التعديل أكبر ما رآه هذا
 * الجهاز لصفّه (قراءة الورقة، أو ما حُفظ منه بعدها)؛ والمستبعد القديم يُصفَّر مع الهلاكات. value: عدد، أو نصّ الملاحظة، أو null (امسح الغاز).
 */
function cellWrite(sheet: HallSheet, day: SheetDay, field: CellField, shown: Shown, value: number | string | null, opening: Opening | null = null, how: EggHow = {}): CellWrite {
  const base = { flockId: sheet.flock.id, day: day.on };
  if (field === 'note') {
    const text = (typeof value === 'string' ? value : '').trim();
    if (text.length > 500) return { kind: 'error', error: t('sheet.note.long', 'الملاحظة حتى 500 حرف.') };
    if (text === (shown.note ?? '')) return { kind: 'same' };
    return { kind: 'input', input: { fn: 'save_flock_day', ...base, payload: { note: text }, baseVersion: shown.dayVersion } };
  }
  if (isEggField(field)) return eggWrite(sheet, day, field, shown, value, opening, how);
  if (field === 'gas' && value === null) {
    if (shown.gas === null) return { kind: 'same' };
    return { kind: 'input', input: { fn: 'set_flock_gas', ...base, payload: { cylinders: null }, baseVersion: shown.gasVersion } };
  }
  if (field === 'kerosene' && value === null) {
    if (shown.kerosene === null) return { kind: 'same' };
    return { kind: 'input', input: { fn: 'set_flock_kerosene', ...base, payload: { liters: null }, baseVersion: shown.keroseneVersion } };
  }
  const n = typeof value === 'number' ? value : 0;
  if (field === 'gas') {
    if (n > MAX_CYLINDERS) return { kind: 'error', error: t('sheet.gas.max', 'عدد القناني من 0 إلى 1,000.') };
    return { kind: 'input', input: { fn: 'set_flock_gas', ...base, payload: { cylinders: n }, baseVersion: shown.gasVersion } };
  }
  if (field === 'kerosene') {
    if (n > MAX_KEROSENE_LITERS) return { kind: 'error', error: t('sheet.kerosene.max', 'الكاز من 0 إلى 20,000 لتر في اليوم (100 برميل).') };
    return { kind: 'input', input: { fn: 'set_flock_kerosene', ...base, payload: { liters: n }, baseVersion: shown.keroseneVersion } };
  }
  const part = partIndex(field);
  if (part !== null) {
    // هلاكات قسم (0038): أقسام اليوم كما تُرى والقسم بقيمته الجديدة، ومجموعها هلاكات اليوم؛ والقسم لا يتجاوز الباقي فيه (عدده − هلاكاته في غير هذا
    // اليوم، كما يفحص الخادم)، والمجموع لا يتجاوز الحيّ كالهلاكات.
    const sections = sheet.sections;
    const section = sections?.[part];
    if (!sections || !section) return { kind: 'error', error: t('sheet.grid.no_day', 'هذا اليوم ليس في الورقة.') };
    const current = shown.deadParts ?? sections.map(() => 0);
    const parts = sections.map((_, index) => (index === part ? n : (current[index] ?? 0)));
    const sum = parts.reduce((total, value) => total + value, 0);
    const left = section.placed - section.dead + (day.deadParts?.[part] ?? 0);
    if (n > MAX_BIRDS || n > left) return { kind: 'error', error: t('sheet.dead.part_max', 'هلاكات ق{n} أكثر من طيوره الباقية ({left}).', { n: fmtInt(part + 1), left: fmtInt(Math.max(left, 0)) }) };
    const liveBound = sheet.summary.live + day.dead;
    if (sum > liveBound) return { kind: 'error', error: t('sheet.dead.max', 'الهلاكات أكثر من الطيور الحيّة ({live}).', { live: fmtInt(Math.max(liveBound, 0)) }) };
    return { kind: 'input', input: { fn: 'save_flock_day', ...base, payload: { dead: sum, dead_parts: parts, culled: shown.culled > 0 ? 0 : null }, baseVersion: shown.dayVersion } };
  }
  // الهلاكات: الحيّ الذي يقبله الخادم لهلاكات هذا اليوم هو الحيّ الآن مع هلاكات اليوم نفسه.
  const liveBound = sheet.summary.live + day.dead;
  if (n > MAX_BIRDS || n > liveBound) return { kind: 'error', error: t('sheet.dead.max', 'الهلاكات أكثر من الطيور الحيّة ({live}).', { live: fmtInt(Math.max(liveBound, 0)) }) };
  return { kind: 'input', input: { fn: 'save_flock_day', ...base, payload: { dead: n, culled: shown.culled > 0 ? 0 : null }, baseVersion: shown.dayVersion } };
}

/** كيف تُكتب خانة جزءٍ من البيض (CellChange): البيض كلّه كما هو (التراجع والإعادة)، أو مسحها (Delete أو محرّر فارغ). */
type EggHow = Pick<CellChange, 'eggs' | 'clear'>;

/**
 * خانة جزءٍ من البيض إلى عمليتها (عقد 0042): البيض كلّه من الجزء المكتوب والجزء الآخر وما لا يكمل طبقة كما تُرى (eggsOf: الطبقات فوق 11 تُحمل كارتوناً،
 * والمجموع حتى 10,000,000). وما لا يكمل طبقة (يومٌ كُتب بيضه عدداً قبل 0042، «و14 بيضة» تحت الطبقات) يبقى كما هو، ومسحُ خانة الطبقات (how.clear) يشيله
 * معها كما يقول تأكيده (مراجعة 0042 F3: كان يُشال بأيّ كتابة، فثلاثة كراتين على 1,000 بيضة تُرسل 1,350). والتراجع والإعادة يكتبان البيض كلّه (how.eggs)
 * لا جزءه: الطبقات المحمولة كارتوناً تعود كما كانت. الإنتاج save_flock_day بنسخة صفّ اليوم (الصفر يُسجَّل، ولا يقلّ عن المكسور والمشعور المسجّلين ولا يزيد على الحيّ أوّل اليوم، كما يفحص
 * الخادم)، والرصيد السابق (سطر «رصيد سابق») set_flock_eggs_opening بنسخته ويومه يوم التسكين، والصفر فيه مسحٌ؛ والتسويق لا يُكتب من الورقة (عقد 0044:
 * من «الحسابات»)، فخانته للعرض وكتابتها جملةُ سببها.
 */
function eggWrite(sheet: HallSheet, day: SheetDay, field: EggField, shown: Shown, value: CellValue, opening: Opening | null, how: EggHow): CellWrite {
  const n = typeof value === 'number' ? value : 0;
  const kind = eggKind(field);
  if (kind === 'out') return { kind: 'error', error: outFromAccounts() };
  const parts = eggParts(eggsIn(field, shown, opening) ?? 0);
  const whole = cartonsPart(field) ? eggsOf(n, parts.trays) : eggsOf(parts.cartons, n);
  const rest = how.clear && !cartonsPart(field) ? 0 : parts.rest;
  const eggs = how.eggs !== undefined ? (how.eggs ?? 0) : whole === null || whole + rest > MAX_EGGS ? null : whole + rest;
  if (eggs === null) return { kind: 'error', error: t('sheet.eggs.max', 'البيض حتى 10,000,000 بيضة.') };
  const base = { flockId: sheet.flock.id, day: day.on };
  if (kind === 'prod') {
    const taken = (day.eggsCracked ?? 0) + (shown.broken ?? 0);
    if (eggs < taken) return { kind: 'error', error: t('sheet.eggs.below_broken', 'الإنتاج أقلّ من المكسور المسجّل لهذا اليوم ({eggs}).', { eggs: eggCountText(taken) }) };
    if (day.liveStart !== null && eggs > day.liveStart) return { kind: 'error', error: t('sheet.eggs.over_live', 'الإنتاج أكثر من الدجاج الحيّ أوّل اليوم ({live}).', { live: fmtInt(day.liveStart) }) };
    if (eggs === shown.eggs) return { kind: 'same' };
    return { kind: 'input', input: { fn: 'save_flock_day', ...base, payload: { eggs_total: eggs }, baseVersion: shown.dayVersion } };
  }
  const written = eggs === 0 ? null : eggs;
  if (!opening || opening.version === null) return { kind: 'error', error: t('sheet.eggs.need_server', 'التسويق والرصيد السابق يحتاجان تحديث الخادم.') };
  if (written === opening.eggs) return { kind: 'same' };
  return { kind: 'input', input: { fn: 'set_flock_eggs_opening', flockId: sheet.flock.id, day: sheet.flock.placedOn, payload: { eggs_opening: written }, baseVersion: opening.version } };
}

/**
 * ورقة سفلية لخانة يوم: لوحة أرقام التطبيق تبدأ فارغة (فأوّل رقم هو القيمة، والمسجّل مكتوب فوقها)، و«تم» يحفظ؛ والملاحظة نصّ. والحفظ بالجدول نفسه
 * (submit من SheetGrid): القيمة تظهر في خانتها «بانتظار الرفع» وتدخل التراجع والإعادة كالمكتوب بلوحة المفاتيح (المراجعة R13)، بالطابور والرافع الواحد،
 * والحدود قبل الحفظ بقواعد cellWrite نفسها (الهلاكات لا تتجاوز الحيّ، والقناني حتى 1,000).
 */
function CellSheet({
  day,
  field,
  shown,
  opening,
  submit,
  onClose,
  onSaved,
}: {
  day: SheetDay;
  field: CellField;
  shown: Shown;
  /** الرصيد السابق كما يُرى (سطر «رصيد سابق»، 0042)، أو null. */
  opening: Opening | null;
  submit: SheetSubmit;
  onClose: () => void;
  onSaved: () => void;
}) {
  const id = useId();
  const online = useStore(onlineStore);
  const part = partIndex(field);
  // خانة جزءٍ من البيض (0042): البيض كلّه كما يُرى مكتوباً فوق اللوحة، واللوحة تكتب جزءها (الكراتين أو الطبقات).
  const eggs = isEggField(field) ? eggsIn(field, shown, opening) : null;
  const rest = eggs === null ? 0 : eggParts(eggs).rest;
  const current =
    part !== null
      ? shown.recorded
        ? (shown.deadParts?.[part] ?? 0)
        : null
      : field === 'dead'
        ? shown.recorded
          ? shown.dead
          : null
        : field === 'gas'
          ? shown.gas
          : field === 'kerosene'
            ? shown.kerosene
            : isEggField(field) && eggs !== null
              ? cartonsPart(field)
                ? eggParts(eggs).cartons
                : eggParts(eggs).trays
              : null;
  const [value, setValue] = useState('');
  // الكاز باللتر أو بالبرميل (جواب المالك 2026-11-26): ما يُكتب بالبرميل يُحفظ لتراً (× 200).
  const [barrels, setBarrels] = useState(false);
  const typedCount = /^[0-9]{1,8}$/u.test(value) ? Number(value) : null; // number-ok: عدد من أرقام لوحة التطبيق وحدها
  const [note, setNote] = useState(shown.note ?? '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const isNote = field === 'note';
  const typed = isNote ? note !== (shown.note ?? '') : value !== '';
  // الغاز والكاز المسجّلان يُمسحان («امسح الغاز» و«امسح الكاز»: null، والخادم يُبقي صفّه بنسخة أكبر).
  const clearable = (field === 'gas' && shown.gas !== null) || (field === 'kerosene' && shown.kerosene !== null);

  const save = async (clear = false) => {
    if (busy) return;
    let written: CellValue;
    if (clear) {
      if (!clearable) return;
      written = null;
    } else if (isNote) {
      written = note;
    } else {
      if (typedCount === null) return;
      written = field === 'kerosene' && barrels ? typedCount * BARREL_LITERS : typedCount;
    }
    setBusy(true);
    setError(null);
    const result = await submit(written);
    // ما لم يُكتب (الحدود) أو لم يصل الطابور يبقى في الورقة بسببه؛ وما ردّه الخادم قيل بتنبيه وسببه في خانته.
    if (result.kind === 'error' || (result.kind === 'failed' && !result.refused)) {
      setError(result.kind === 'error' ? result.error : result.message);
      setBusy(false);
      return;
    }
    if (result.kind === 'saved') toast({ tone: 'success', title: t('sheet.saved', 'حُفظ.') });
    else if (result.kind === 'device') resultToast(null, online);
    onSaved();
  };

  const unit =
    field === 'gas'
      ? t('sheet.unit.gas', 'قنينة')
      : field === 'kerosene'
        ? barrels
          ? t('sheet.unit.barrel', 'برميل')
          : t('sheet.unit.liter', 'لتر')
        : isEggField(field)
          ? cartonsPart(field)
            ? t('sheet.unit.cartons', 'كارتون')
            : t('sheet.unit.trays', 'طبقة')
          : t('sheet.unit.dead', 'طير');
  return (
    <Dialog
      open
      onClose={onClose}
      locked={busy}
      dirty={typed}
      title={
        isEggField(field) && eggKind(field) === 'opening'
          ? t('sheet.cell.opening_title', '{field} — رصيد البيض قبل التسكين', { field: fieldLabel(field) })
          : t('sheet.cell.title', '{field} — يوم {day} (العمر {age})', { field: fieldLabel(field), day: fmtDay(day.on), age: fmtInt(day.age) })
      }
      footer={
        clearable ? (
          <div className="grid grid-cols-2 gap-2">
            <Button type="submit" form={`${id}-form`} size="lg" className="w-full" onClick={() => void save()} busy={busy} disabled={value === ''} data-action="cell-done">
              {t('sheet.done', 'تم')}
            </Button>
            <Button size="lg" variant="secondary" className="w-full" onClick={() => void save(true)} disabled={busy} data-action="cell-clear">
              {field === 'kerosene' ? t('sheet.kerosene.clear', 'امسح الكاز') : t('sheet.gas.clear', 'امسح الغاز')}
            </Button>
          </div>
        ) : (
          <Button type="submit" form={`${id}-form`} size="lg" className="w-full" onClick={() => void save()} busy={busy} disabled={!isNote && value === ''} data-action="cell-done">
            {t('sheet.done', 'تم')}
          </Button>
        )
      }
    >
      {/* نموذج للملاحظة: Ctrl+Enter فيها «تم» (0037 K)؛ والأرقام بلوحة الوزن (Enter فيها «تم»). */}
      <form id={`${id}-form`} className="flex flex-col gap-3" onSubmit={noSubmit} noValidate data-action="cell-sheet" data-field={field}>
        {isNote ? (
          <Field id={`${id}-note`} label={t('sheet.note.label', 'ملاحظة اليوم')} error={error} hint={t('sheet.note.hint', 'امسح النصّ كلّه لحذف الملاحظة.')}>
            <textarea id={`${id}-note`} className="input min-h-20" value={note} onChange={(event) => setNote(event.target.value)} data-action="cell-note" />
          </Field>
        ) : (
          <>
            <p className="text-sm text-ink-muted" data-action="cell-current">
              {current === null
                ? t('sheet.cell.empty', 'لم يُسجَّل شيء لهذا اليوم بعد.')
                : field === 'kerosene'
                  ? t('sheet.cell.current_amount', 'المسجّل الآن: {amount}', { amount: litersText(current) })
                  : isEggField(field) && eggs !== null
                    ? t('sheet.cell.current_amount', 'المسجّل الآن: {amount}', { amount: eggsPhrase(eggs) })
                    : t('sheet.cell.current', 'المسجّل الآن: {n}', { n: fmtInt(current) })}
              {field === 'dead' && shown.culled > 0 ? ` ${t('sheet.cell.culled', '(منها {n} مستبعد قديم يُحسب معها)', { n: fmtInt(shown.culled) })}` : ''}
            </p>
            {field === 'kerosene' ? (
              <>
                <Segmented<'liters' | 'barrels'>
                  label={t('sheet.kerosene.unit', 'وحدة الكاز')}
                  options={[
                    { value: 'liters', label: t('sheet.unit.liters', 'لتر') },
                    { value: 'barrels', label: t('sheet.unit.barrels', 'برميل') },
                  ]}
                  value={barrels ? 'barrels' : 'liters'}
                  onChange={(next) => setBarrels(next === 'barrels')}
                />
                {barrels ? (
                  <p className="text-sm text-ink-muted" data-action="cell-barrels">
                    {typedCount === null
                      ? t('sheet.kerosene.barrel_hint', 'البرميل {liters}.', { liters: litersText(BARREL_LITERS) })
                      : t('sheet.kerosene.barrels_are', '{barrels} = {liters}', { barrels: barrelsText(typedCount), liters: litersText(typedCount * BARREL_LITERS) })}
                  </p>
                ) : null}
              </>
            ) : null}
            {isEggField(field) ? (
              <p className="text-sm text-ink-muted" data-action="cell-eggs-hint">
                {/* وما لا يكمل طبقة يُسمّى: يبقى كما هو (مراجعة 0042 F3). */}
                {cartonsPart(field)
                  ? rest > 0
                    ? t('sheet.eggs.hint_cartons_rest', 'يُكتب هنا عدد الكراتين، والطبقات و{eggs} كما هي.', { eggs: eggCountText(rest) })
                    : t('sheet.eggs.hint_cartons', 'يُكتب هنا عدد الكراتين، والطبقات كما هي.')
                  : rest > 0
                    ? t('sheet.eggs.hint_trays_rest', 'يُكتب هنا عدد الطبقات، والكراتين و{eggs} كما هي (والطبقات فوق 11 تصير كراتين).', { eggs: eggCountText(rest) })
                    : t('sheet.eggs.hint_trays', 'يُكتب هنا عدد الطبقات، والكراتين كما هي (والطبقات فوق 11 تصير كراتين).')}
              </p>
            ) : null}
            <WeightPad value={value} onChange={setValue} unitLabel={unit} maxDecimals={0} onEnter={() => void save()} />
            {error ? (
              <p role="alert" className="text-sm text-danger-700 dark:text-danger-300">
                {error}
              </p>
            ) : null}
          </>
        )}
        {online ? null : (
          <p className="text-sm text-ink-muted" data-action="cell-offline">
            {t('sheet.cell.offline', 'بلا اتصال: يُحفظ على هذا الجهاز ويُرسل حين يعود الاتصال.')}
          </p>
        )}
      </form>
    </Dialog>
  );
}

// ─── ورقة العلف: ما أُرسل لليوم و«أرسل» من «رصيد العلف» ─────────────────────────────────────────────────────────────

const kgOf = (qty: Milli): string => fmtMilli(qty);
const unitName = (unit: SheetFeedLine['unit']): string => (unit === 'L' ? t('unit.L', 'لتر') : unit === 'pc' ? t('unit.pc', 'قطعة') : t('unit.kg', 'كغم'));
/** كمية العلف بوحدة أساسه بالفصحى وبفواصل الآلاف: «2,500 كغم» (الكيلو اختصار ثابت ولو تجاوز الطنّ، كعمود الورقة)، و«لتران»، و«5 لترات». */
export const feedAmount = (qty: Milli, unit: BaseUnit): string => (unit === 'kg' ? t('sheet.feed.kg', '{qty} كغم', { qty: kgOf(qty) }) : fmtQty(qty, unit).main);

/** زرّ الورقة بسطرين: الفعل بخطّه، وتحته ما يُرسل بخطّ صغير يُقصّ ولا يلتفّ (عرض 360). */
function TwoLines({ main, sub }: { main: string; sub: string }) {
  return (
    <span className="flex min-w-0 max-w-full flex-col items-center">
      <span className="max-w-full truncate">{main}</span>
      <span className="max-w-full truncate text-xs font-normal">{sub}</span>
    </span>
  );
}

/** وحدات الإرسال للمادّة: وحداتها (الكيس أوّلاً كما رتّبها الخادم) ثمّ وحدة الأساس. */
const unitChoices = (item: SheetFeedItem | null): { value: string; label: string; unit: SheetUnit | null }[] =>
  item ? [...item.units.map((unit) => ({ value: unit.id, label: unit.name, unit })), { value: 'base', label: unitName(item.baseUnit), unit: null }] : [];

function FeedSheet({ sheet, day, device, onClose, onChanged, onQueued }: { sheet: HallSheet; day: SheetDay; device: readonly FeedOp[]; onClose: () => void; onChanged: () => void; onQueued: () => void }) {
  const stamp = useStamp();
  const online = useStore(onlineStore);
  const first = sheet.feedItems.find((item) => item.last) ?? sheet.feedItems[0] ?? null;
  const [itemId, setItemId] = useState<string | null>(first?.itemId ?? null);
  const item = sheet.feedItems.find((entry) => entry.itemId === itemId) ?? null;
  const choices = unitChoices(item);
  const [unitId, setUnitId] = useState<string>(choices[0]?.value ?? 'base');
  const choice = choices.find((entry) => entry.value === unitId) ?? choices[0] ?? null;
  const [value, setValue] = useState('');
  // الإرسال بمعناه في بطاقة الجولة (feedSend): ما أُرسل يغلق النافذة بتنبيه مستنده، والنتيجة المجهولة تجمّده بـ«أعد المحاولة»؛ وبلا اتصال، أو ما لم يخرج
  // أكيداً، يُحفظ على الجهاز ويغلقها بتنبيهه (المرحلة ٣ «ع»: «يُكتب ويُصرف لاحقاً»).
  const feed = useFeedSend(
    feedPendingKey(stamp, sheet.flock.id),
    stamp,
    () => {
      setValue('');
      onChanged();
      onClose();
    },
    () => {
      setValue('');
      onQueued();
      onClose();
    },
  );
  const { busy, error } = feed;
  const frozen = feed.frozen;
  const [voiding, setVoiding] = useState<{ line: SheetFeedLine; ref: string; busy: boolean } | null>(null);
  const writable = sheet.canWrite && day.on <= sheet.today;
  const typed = value === '' ? null : parseDecimal(value, 3);
  const qty = typed && choice && typed.units > 0n ? toBaseQty(toScale(typed, 3), choice.unit) : null;
  // «عندك» ناقصاً ما على الجهاز من المادّة لكلّ القاعات (المرحلة ٣ «ع»): ما يبقى حين يُصرف ما على الجهاز.
  const have = item ? afterDevice(item.onHand, deviceQty(device, item.itemId)) : 0n;
  // أكثر ممّا يأخذه إرسال واحد (أكبر مخزن علف واحد فيه المادّة): يُقال وهو يُكتب، و«أرسل» معطّل (كان يُقال بعد الضغط والزرّ مفتوح، صورة المالك 2026-11-23).
  // وبلا اتصال تنبيهٌ لا قفل: الرصيد يُعرف حين يصل، وما لا يكفيه يُردّ إلى رفّ المراجعة ولا يُصرف منه شيء.
  const over = item !== null && qty !== null && qty > have;
  const canSend = !busy && item !== null && qty !== null && !(online && over);
  // علف هذا اليوم على هذا الجهاز ولم يُصرف.
  const mine = device.filter((op) => op.flockId === sheet.flock.id && op.day === day.on);

  const go = () => {
    if (!canSend || !item || qty === null) return;
    void feed.send({ clientRef: crypto.randomUUID(), issueId: crypto.randomUUID(), lineId: crypto.randomUUID(), flockId: sheet.flock.id, itemId: item.itemId, qty, forDay: day.on, itemName: item.name, baseUnit: item.baseUnit }, online);
  };

  const confirmVoid = async () => {
    if (!voiding || voiding.busy) return;
    setVoiding({ ...voiding, busy: true });
    try {
      await voidSheetFeed(voiding.line.issueId, t('sheet.feed.void_reason', 'تصحيح من ورقة القاعة'), voiding.ref);
      toast({ tone: 'success', title: t('sheet.feed.voided', 'أُلغي صرف «{item}» ({doc}).', { item: voiding.line.itemName, doc: voiding.line.docNo }) });
      setVoiding(null);
      onChanged();
    } catch (failure) {
      toast({ tone: 'danger', title: t('sheet.feed.void_failed', 'لم يُلغَ الصرف.'), detail: failureText(failure) });
      setVoiding(surelyUnsaved(failure) ? null : { ...voiding, busy: false });
    }
  };

  const decimals = columnDecimals(day.feed.map((line) => line.qty), 3) as 0 | 1 | 2 | 3;
  const columns: Column<SheetFeedLine>[] = [
    { key: 'item', header: t('sheet.feed.col.item', 'العلف'), wrap: true, cell: (line) => line.itemName },
    { key: 'qty', header: t('sheet.feed.col.qty', 'الكمية'), kind: 'number', cell: (line) => <Num>{fmtQtyCell(line.qty, decimals)}</Num> },
    { key: 'unit', header: t('sheet.feed.col.unit', 'الوحدة'), cell: (line) => unitName(line.unit) },
    {
      key: 'out',
      header: t('sheet.feed.col.out', 'خرج من المخزن'),
      cell: (line) => (
        <span data-action="feed-out">
          <Num>{fmtDay(line.issuedOn)}</Num>
        </span>
      ),
    },
    {
      // زرّ «ألغِ» وحده: عمود أفعال (actions) يُترك في التصدير.
      key: 'actions',
      header: t('sheet.feed.col.void', 'تصحيح'),
      cell: (line) =>
        line.canVoid && sheet.canWrite ? (
          <Button variant="ghost" disabled={!online} onClick={() => setVoiding({ line, ref: crypto.randomUUID(), busy: false })} data-action="feed-void">
            {t('sheet.feed.void', 'ألغِ')}
          </Button>
        ) : null,
    },
  ];

  return (
    <>
      <Dialog
        open
        onClose={onClose}
        locked={busy}
        dirty={value !== '' || frozen !== null}
        size="wide"
        title={t('sheet.feed.title', 'علف يوم {day} (العمر {age})', { day: fmtDay(day.on), age: fmtInt(day.age) })}
        footer={
          frozen ? (
            // الطلب المجمَّد يُعاد ولو فُتحت الورقة ليوم آخر أو لوجبة لا تُكتب الآن: جوابه وحده يحسمه، وهو مسمّى بيومه.
            <Button size="lg" className="w-full" busy={busy} disabled={!online} onClick={() => void feed.send(frozen, online)} data-action="feed-retry">
              <TwoLines
                main={t('sheet.feed.retry', 'أعد المحاولة')}
                sub={t('sheet.feed.retry_what', 'علف يوم {day}: {amount} من «{item}»', { day: fmtDay(frozen.forDay), amount: feedAmount(frozen.qty, frozen.baseUnit), item: frozen.itemName })}
              />
            </Button>
          ) : writable ? (
            <Button size="lg" className="w-full" busy={busy} disabled={qty === null || item === null || (online && over)} onClick={go} data-action="feed-send">
              {qty !== null && item ? (
                <TwoLines
                  main={online ? t('sheet.feed.send_amount', 'أرسل {amount}', { amount: feedAmount(qty, item.baseUnit) }) : t('sheet.feed.queue_amount', 'احفظ {amount} على الجهاز', { amount: feedAmount(qty, item.baseUnit) })}
                  sub={online && over ? t('sheet.feed.send_over', 'أكثر ممّا عندك: {have}', { have: feedAmount(have, item.baseUnit) }) : t('sheet.feed.send_item', 'من «{item}»', { item: item.name })}
                />
              ) : online ? (
                t('sheet.feed.send', 'أرسل')
              ) : (
                t('sheet.feed.queue', 'احفظ على الجهاز')
              )}
            </Button>
          ) : undefined
        }
      >
        <div className="flex flex-col gap-4" data-action="feed-sheet">
          {frozen ? (
            <div data-action="feed-pending">
              <Notice
                tone="warning"
                title={t('sheet.feed.pending', 'علف يوم {day} لم يُعرف مصيره: أعد المحاولة.', { day: fmtDay(frozen.forDay) })}
              >
                {t('sheet.feed.pending_body', '{amount} من «{item}». لن يُصرف مرّتين، ولا يُرسل علف غيره حتى يُعرف مصيره.', { amount: feedAmount(frozen.qty, frozen.baseUnit), item: frozen.itemName })}
              </Notice>
            </div>
          ) : null}
          <section className="flex flex-col gap-2">
            <h3 className="font-semibold">{t('sheet.feed.sent_title', 'ما أُرسل لهذا اليوم')}</h3>
            <DataTable caption={t('sheet.feed.sent_title', 'ما أُرسل لهذا اليوم')} columns={columns} rows={day.feed} rowKey={(line) => line.issueId} empty={t('sheet.feed.none', 'لم يُرسل علف لهذا اليوم.')} />
            {day.feed.some((line) => line.issuedOn !== day.on) ? <p className="text-xs text-ink-muted">{t('sheet.feed.late_note', 'علف يوم فات يخرج من المخزن يوم تسجيله، ويُعرض في يومه هنا.')}</p> : null}
            {/* المرحلة ٣ «ع»: علف هذا اليوم على هذا الجهاز ولم يُصرف، و«احذف من الجهاز» لما لم يخرج منه. */}
            <DeviceFeed ops={mine} shownDay={day.on} stamp={stamp} onRemoved={onQueued} />
            {day.carryInKg !== null ? (
              <p className="text-sm" data-action="feed-carry">
                {t('sheet.feed.carry', 'منقول من الوجبة السابقة: {amount}، داخل علف هذا اليوم (ليس صرفاً من المخزن).', { amount: feedAmount(day.carryInKg, 'kg') })}
              </p>
            ) : null}
            {day.feedBackKg !== null ? (
              <p className="text-sm" data-action="feed-back">
                {t('sheet.feed.back', 'رُدّ من القاعة يوم الإغلاق: {amount}، إلى المخزن ومنقولاً إلى الوجبة التالية.', { amount: feedAmount(day.feedBackKg, 'kg') })}
              </p>
            ) : null}
          </section>
          {!writable ? (
            <p className="text-sm text-ink-muted" data-action="feed-closed">
              {sheet.canWrite ? t('sheet.feed.future', 'لا يُرسل علف ليوم لم يأتِ بعد.') : t('sheet.feed.read_only', 'الوجبة مغلقة: لا يُرسل لها علف.')}
            </p>
          ) : !online ? (
            <Notice tone="info" title={t('sheet.feed.offline_queue', 'بلا اتصال: يُحفظ العلف على هذا الجهاز، ويُصرف من «رصيد العلف» حين يعود الاتصال بتاريخ وصوله، ويُعرض على يومه.')} />
          ) : null}
          {writable && frozen === null ? (
            sheet.feedItems.length === 0 ? (
              <Notice tone="info" title={t('sheet.feed.no_items', 'لا علف في «رصيد العلف» الآن.')} />
            ) : (
              <section className="flex flex-col gap-3">
                <h3 className="font-semibold">{t('sheet.feed.form', 'أرسل علفاً من «رصيد العلف»')}</h3>
                <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label={t('sheet.feed.items', 'العلف')}>
                  {sheet.feedItems.map((entry) => {
                    const selected = entry.itemId === itemId;
                    return (
                      <button
                        key={entry.itemId}
                        type="button"
                        role="radio"
                        aria-checked={selected}
                        onClick={() => {
                          setItemId(entry.itemId);
                          setUnitId(unitChoices(entry)[0]?.value ?? 'base');
                        }}
                        className={`flex min-h-11 flex-col items-start justify-center gap-0.5 rounded-xl border px-3 py-2 text-start ${selected ? 'border-line-strong bg-surface-3 shadow-card' : 'border-line bg-surface-1 hover:bg-surface-2'}`}
                        data-action="feed-item"
                        data-item={entry.itemId}
                      >
                        <span className="font-semibold">{entry.name}</span>
                        <span className="text-xs text-ink-muted">{onHandText(entry.onHand, entry.baseUnit, deviceQty(device, entry.itemId))}</span>
                      </button>
                    );
                  })}
                </div>
                {choices.length > 1 ? (
                  <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label={t('sheet.feed.unit', 'الوحدة')}>
                    {choices.map((entry) => {
                      const selected = entry.value === choice?.value;
                      return (
                        <button
                          key={entry.value}
                          type="button"
                          role="radio"
                          aria-checked={selected}
                          onClick={() => setUnitId(entry.value)}
                          className={`flex min-h-11 items-center justify-center rounded-xl border px-3 py-2 text-center font-semibold ${selected ? 'border-line-strong bg-surface-3 shadow-card' : 'border-line bg-surface-1 hover:bg-surface-2'}`}
                          data-action="feed-unit"
                        >
                          {entry.label}
                        </button>
                      );
                    })}
                  </div>
                ) : null}
                <WeightPad value={value} onChange={setValue} unitLabel={choice?.label ?? ''} maxDecimals={3} onEnter={() => {
                  if (canSend) go();
                }} />
                {over && item ? (
                  online ? (
                    <p role="alert" className="text-sm text-danger-700 dark:text-danger-300" data-action="feed-over">
                      {t('sheet.feed.short', 'أكثر ما يُرسل من «{item}» مرّة واحدة {have}.', { item: item.name, have: feedAmount(have, item.baseUnit) })}
                    </p>
                  ) : (
                    <p className="text-sm text-warn-800 dark:text-warn-200" data-action="feed-over-device">
                      {t('sheet.feed.over_device', 'أكثر ممّا عندك ({have}): إن لم يكفِ «رصيد العلف» حين يصل لا يُصرف منه شيء، ويظهر في «جولات تحتاج مراجعة».', { have: feedAmount(have, item.baseUnit) })}
                    </p>
                  )
                ) : null}
                {qty !== null && choice?.unit && item ? (
                  <p className="text-sm text-ink-muted" data-action="feed-base">
                    {t('sheet.feed.base', '= {qty} {unit}', { qty: kgOf(qty), unit: unitName(item.baseUnit) })}
                  </p>
                ) : null}
              </section>
            )
          ) : null}
          {error ? (
            <p role="alert" className="text-sm text-danger-700 dark:text-danger-300" data-action="feed-error">
              {error}
            </p>
          ) : null}
        </div>
      </Dialog>
      {voiding ? (
        <ConfirmDialog
          open
          title={t('sheet.feed.void_title', 'ألغِ صرف «{item}» ليوم {day}؟', { item: voiding.line.itemName, day: fmtDay(day.on) })}
          consequence={
            <span data-action="feed-void-text">
              {t('sheet.feed.void_body', 'يُلغى صرف {qty} {unit} من «{item}» ليوم {day} (المستند {doc})، ويعود العلف إلى «رصيد العلف» بحركة عكسية بتاريخ اليوم.', {
                qty: kgOf(voiding.line.qty),
                unit: unitName(voiding.line.unit),
                item: voiding.line.itemName,
                day: fmtDay(day.on),
                doc: voiding.line.docNo,
              })}
            </span>
          }
          confirmLabel={t('sheet.feed.void_go', 'ألغِ الصرف')}
          busy={voiding.busy}
          action="feed-void-go"
          onConfirm={() => void confirmVoid()}
          onCancel={() => setVoiding(null)}
        />
      ) : null}
    </>
  );
}

// ─── ما رُدّ من الأجهزة ─────────────────────────────────────────────────────────────────────────────────────────────

/** ما حمله المركون بجملة: «الهلاكات 7»، «الغاز 2»، «العلف 120 كغم»، «البيض 2,100»، «ملاحظة». */
function rejectWhat(payload: Record<string, unknown>): string {
  const parts: string[] = [];
  const num = (key: string) => (typeof payload[key] === 'number' && Number.isInteger(payload[key]) ? (payload[key] as number) : null);
  const dead = num('dead');
  const culled = num('culled');
  // وهلاكات كلّ قسم لقاعة مقسومة (0038، مراجعة 2026-11-27): المركون يحملها (parts أو dead_parts) فتُسمّى.
  const split = Array.isArray(payload.parts) ? payload.parts : Array.isArray(payload.dead_parts) ? payload.dead_parts : null;
  const splitText =
    split && split.every((n) => typeof n === 'number' && Number.isInteger(n))
      ? ` (${(split as number[]).map((n, at) => t('sheet.reject.part', 'ق{section} {n}', { section: fmtInt(at + 1), n: fmtInt(n) })).join(t('list.separator', '، '))})`
      : '';
  if (dead !== null || culled !== null) parts.push(`${t('sheet.reject.dead', 'الهلاكات {n}', { n: fmtInt((dead ?? 0) + (culled ?? 0)) })}${splitText}`);
  const gas = num('gas');
  if (gas !== null) parts.push(t('sheet.reject.gas', 'الغاز {n}', { n: fmtInt(gas) }));
  // مسحٌ مركون: المفتاح موجود بلا رقم (مراجعة 2026-11-27: كان يُقرأ «تعديل»).
  else if ('gas' in payload && payload.gas === null) parts.push(t('sheet.reject.gas_clear', 'مسح الغاز'));
  // قناني أُرسلت من الجولة (add_flock_gas، 0036): تُضاف إلى غاز اليوم، لا تحلّ محلّه.
  const gasAdd = num('gas_add');
  if (gasAdd !== null) parts.push(t('sheet.reject.gas_add', 'إضافة غاز {n}', { n: fmtInt(gasAdd) }));
  // كاز اليوم من الورقة (0037).
  const kerosene = num('kerosene');
  if (kerosene !== null) parts.push(t('sheet.reject.kerosene', 'الكاز {amount}', { amount: litersText(kerosene) }));
  else if ('kerosene' in payload && payload.kerosene === null) parts.push(t('sheet.reject.kerosene_clear', 'مسح الكاز'));
  const feed = typeof payload.feed_kg === 'string' ? parseDecimal(payload.feed_kg, 3) : null;
  if (feed) parts.push(t('sheet.reject.feed', 'العلف {kg} كغم', { kg: kgOf(toScale(feed, 3)) }));
  const eggs = num('eggs_total');
  if (eggs !== null) parts.push(t('sheet.reject.eggs', 'الإنتاج {eggs}', { eggs: eggsPhrase(eggs) }));
  // تسويق اليوم (0042): من الورقة قيمته أو مسحه، ومن الجولة إضافةٌ إليه؛ والرصيد السابق للوجبة.
  const out = num('eggs_out');
  if (out !== null) parts.push(t('sheet.reject.eggs_out', 'التسويق {eggs}', { eggs: eggsPhrase(out) }));
  else if ('eggs_out' in payload && payload.eggs_out === null) parts.push(t('sheet.reject.eggs_out_clear', 'مسح التسويق'));
  const outAdd = num('eggs_out_add');
  if (outAdd !== null) parts.push(t('sheet.reject.eggs_out_add', 'إضافة تسويق {eggs}', { eggs: eggsPhrase(outAdd) }));
  const opening = num('eggs_opening');
  if (opening !== null) parts.push(t('sheet.reject.eggs_opening', 'رصيد البيض السابق {eggs}', { eggs: eggsPhrase(opening) }));
  else if ('eggs_opening' in payload && payload.eggs_opening === null) parts.push(t('sheet.reject.eggs_opening_clear', 'مسح رصيد البيض السابق'));
  if (typeof payload.note === 'string' && payload.note !== '') parts.push(t('sheet.reject.note', 'ملاحظة'));
  return parts.length ? parts.join(t('list.separator', '، ')) : t('sheet.reject.nothing', 'تعديل');
}

/** رقم عشريّ من السلك بقيمته («120» و«120.000» سواء)، والغائب null، وغير المقروء بنصّه. */
const decimalKey = (value: unknown): string | null => {
  if (value === null || value === undefined) return null;
  const parsed = typeof value === 'string' ? parseDecimal(value, 3) : null;
  return parsed === null ? `?${String(value)}` : toScale(parsed, 3).toString();
};
const sameDecimal = (a: unknown, b: unknown): boolean => decimalKey(a) === decimalKey(b);
const sameValue = (a: unknown, b: unknown): boolean => (a ?? null) === (b ?? null);

/**
 * المركون عند الخادم (flock_day_rejects) ونسخته في رفّ مراجعة هذا الجهاز شيءٌ واحد: بمرجعه إن أرسله الخادم، وإلّا بما حمله (اليوم والسبب، ومعرّف
 * الزيارة، أو قناني الغاز، أو خانات مجموع اليوم ونسخته كما خزّنها الخادم). كان يُعدّ مرّتين ويُقرَّر فيه مرّتين (مراجعة 0035).
 */
export function sameParked(reject: SheetReject, entry: ReviewEntry): boolean {
  if (entry.reason !== 'parked' || entry.op.day !== reject.on) return false;
  if (reject.clientRef !== null) return reject.clientRef === entry.op.id;
  if ((entry.hint ?? null) !== reject.reason) return false;
  const saved = reject.payload;
  const op = entry.op;
  if (op.fn === 'set_flock_gas') return 'gas' in saved && sameValue(saved.gas, op.payload.cylinders);
  if (op.fn === 'set_flock_kerosene') return 'kerosene' in saved && sameValue(saved.kerosene, op.payload.liters);
  // البيض (0042): المركون بخانات عمليته نفسها (التسويق وإضافته والرصيد السابق بيوم التسكين).
  if (op.fn === 'set_flock_eggs_out') return 'eggs_out' in saved && sameValue(saved.eggs_out, op.payload.eggs_out);
  if (op.fn === 'add_flock_eggs_out') return 'eggs_out_add' in saved && sameValue(saved.eggs_out_add, op.payload.eggs_out_add);
  if (op.fn === 'set_flock_eggs_opening') return 'eggs_opening' in saved && sameValue(saved.eggs_opening, op.payload.eggs_opening);
  if (op.fn === 'save_flock_visit') return saved.visit === op.payload.visitId;
  if ('gas' in saved || 'kerosene' in saved || 'visit' in saved || 'eggs_out' in saved || 'eggs_out_add' in saved || 'eggs_opening' in saved) return false;
  const p = op.payload;
  // وهلاكات الأقسام (0038): مركونان بالمجموع نفسه وأقسامٍ مختلفة ليسا واحداً.
  const partsKey = (value: unknown): string | null => (Array.isArray(value) ? value.join(',') : null);
  const mineParts = (p as { parts?: unknown; dead_parts?: unknown }).parts ?? (p as { dead_parts?: unknown }).dead_parts ?? null;
  if (partsKey(saved.parts ?? saved.dead_parts ?? null) !== partsKey(mineParts)) return false;
  return (
    sameValue(saved.dead, p.dead) &&
    sameValue(saved.culled, p.culled) &&
    sameValue(saved.eggs_total, p.eggs_total) &&
    sameValue(saved.eggs_cracked, p.eggs_cracked) &&
    sameValue(saved.eggs_broken, p.eggs_broken) &&
    sameValue(saved.note, p.note) &&
    sameValue(saved.base_version, op.baseVersion) &&
    sameDecimal(saved.feed_kg, p.feed_kg) &&
    sameDecimal(saved.water_l, p.water_l) &&
    sameDecimal(saved.temp_min, p.temp_min) &&
    sameDecimal(saved.temp_max, p.temp_max)
  );
}

/** المركون عند الخادم ومعه نسخ هذا الجهاز منه، وما بقي على الجهاز وحده: كلّ مركون يُعدّ مرّة. */
export function parkedOnce(rejects: readonly SheetReject[], review: readonly ReviewEntry[]): { rejects: { reject: SheetReject; copies: ReviewEntry[] }[]; deviceOnly: ReviewEntry[] } {
  const paired = rejects.map((reject) => ({ reject, copies: review.filter((entry) => sameParked(reject, entry)) }));
  const taken = new Set(paired.flatMap((pair) => pair.copies.map((entry) => entry.id)));
  return { rejects: paired, deviceOnly: review.filter((entry) => !taken.has(entry.id)) };
}

type ParkedPair = { reject: SheetReject; copies: ReviewEntry[] };

function RejectsBanner({ rejects: shownRejects, canWrite, onChanged }: { rejects: readonly ParkedPair[]; canWrite: boolean; onChanged: () => void }) {
  const stamp = useStamp();
  const [busy, setBusy] = useState<string | null>(null);
  // ما قاله الخادم عن مركون تغيّر بعد عرضه (stale_reject): يُعرض محتواه الجديد بنسخته حتى تصل الورقة قراءةٌ بنسخة مثلها أو أحدث.
  const [fresher, setFresher] = useState<Record<string, SheetReject>>({});
  if (shownRejects.length === 0) return null;
  const rejects = shownRejects.map((pair) => {
    const newer = fresher[pair.reject.id];
    return newer && (newer.version ?? 0) > (pair.reject.version ?? 0) ? { ...pair, reject: newer } : pair;
  });
  const decide = async ({ reject, copies }: ParkedPair, decision: RejectDecision) => {
    setBusy(reject.id);
    try {
      const outcome = await decideFlockReject(reject.id, decision, reject.version);
      if (outcome.kind === 'stale') {
        // تغيّر منذ عُرض (من جهاز آخر): لم يُقرَّر شيء، ومحتواه الجديد أمام صاحبه ليقرّر فيه.
        setFresher((current) => ({ ...current, [reject.id]: outcome.reject }));
        toast({ tone: 'warning', title: t('sheet.reject.stale', 'تغيّر هذا المركون منذ عُرض، فلم يُقرَّر فيه شيء: راجع محتواه الجديد ثمّ قرّر.') });
        onChanged();
        return;
      }
      // ونسخة هذا الجهاز منه في «جولات تحتاج مراجعة» قُرِّر فيها معه: لا يُطلب القرار مرّتين.
      if (stamp && copies.length) {
        const db = await openOutbox().catch(() => null); /* swallow-ok: الطابور ما انفتح؛ النسخة تبقى في الرفّ ويحذفها صاحبها من هناك */
        for (const copy of copies) if (db) await removeReview(db, stamp, copy.id).catch(() => false); /* swallow-ok: كذلك */
      }
      onChanged();
    } catch (failure) {
      if (failure instanceof RejectedError && failure.code === 'already_decided') {
        toast({ tone: 'info', title: t('sheet.reject.already', 'قُرِّر في هذا المركون من قبل (من جهاز آخر).') });
        onChanged();
      } else {
        toast({ tone: 'danger', title: t('sheet.reject.failed', 'لم يُحفظ القرار.'), detail: failureText(failure) });
      }
    } finally {
      setBusy(null);
    }
  };
  return (
    <Notice tone="warning" title={t('sheet.rejects.title', 'أُرسلت من الأجهزة ولم تُحفظ: {n}', { n: fmtInt(rejects.length) })}>
      <p data-action="sheet-rejects-hint">
        {canWrite ? t('sheet.rejects.hint', 'أدخلها في يومها من الجدول ثمّ اضغط «أُدخلت»، أو «تجاهل».') : t('sheet.rejects.closed', 'الوجبة مغلقة: أعِد فتحها لإدخاله، أو اضغط «تجاهل».')}
      </p>
      <ul className="mt-2 flex flex-col gap-2" data-action="sheet-rejects">
        {rejects.map((pair) => (
          <li key={pair.reject.id} className="flex flex-wrap items-center gap-2" data-action="sheet-reject">
            <span>{t('sheet.reject.line', 'يوم {day}: {what} — {why}.', { day: fmtDay(pair.reject.on), what: rejectWhat(pair.reject.payload), why: parkText(pair.reject.reason) })}</span>
            {canWrite ? (
              <Button variant="secondary" busy={busy === pair.reject.id} disabled={busy !== null} onClick={() => void decide(pair, 'handled')} data-action="reject-handled">
                {t('sheet.reject.handled', 'أُدخلت')}
              </Button>
            ) : null}
            <Button variant="ghost" busy={!canWrite && busy === pair.reject.id} disabled={busy !== null} onClick={() => void decide(pair, 'refused')} data-action="reject-refused">
              {t('sheet.reject.refused', 'تجاهل')}
            </Button>
          </li>
        ))}
      </ul>
    </Notice>
  );
}

// ─── وزن العيّنة (زرّ اختياريّ؛ التقرير لا يحتاجه) ─────────────────────────────────────────────────────────────────

function WeightDialog({ sheet, onClose, onSaved }: { sheet: HallSheet; onClose: () => void; onSaved: () => void }) {
  const id = useId();
  // «اليوم» من الورقة المعروضة؛ وإن عُرضت من نسخة الجهاز (يومها يوم النسخة أو يوم الجهاز، deviceDaySheet) قُرئت من الخادم قبل الحفظ، فالوزن يُكتب في
  // الخادم مباشرةً لا من الطابور (copiedForm، قرار المالك 2026-12-09)، وحدّ «بعد اليوم» من النسخة لا يُطبَّق حتى تُقرأ.
  const copied = useCopiedForm<HallSheet>();
  const source = copied.pick(sheet) ?? sheet;
  const today = source.today;
  const [typed, setDay] = useState<string | null>(null);
  const day = typed ?? fmtDay(today);
  const [samples, setSamples] = useState('');
  const [avg, setAvg] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const ref = useRef(crypto.randomUUID());
  const onDate = parseDayText(day);
  // كلّ أيام الوجبة القائمة (0035: لا حدّ أيام سبعة)، لا بعد اليوم ولا قبل التسكين.
  const dayError =
    onDate === null
      ? t('day.invalid', 'اكتب التاريخ يوم/شهر/سنة، مثل 30/09/2026.')
      : !copied.due && onDate > today
        ? t('day.future', 'التاريخ بعد اليوم.')
        : onDate < source.flock.placedOn
          ? t('flock.weight.before', 'التاريخ قبل تسكين الفوج.')
          : null;
  const sampleCount = /^[0-9]+$/.test(samples.trim()) ? Number(samples.trim()) : null; // number-ok: عدد طيور العيّنة من نصّ أرقام بس
  const sampleError = samples.trim() !== '' && (sampleCount === null || sampleCount < 1 || sampleCount > 100_000) ? t('flock.weight.samples.bad', 'اكتب عدد طيور العيّنة من 1 إلى 100,000.') : null;
  const avgValue = parseDecimal(avg, 1);
  const avgTenths = avgValue === null ? null : toScale(avgValue, 1);
  const avgError = avg.trim() !== '' && (avgTenths === null || avgTenths < 200n || avgTenths > 200_000n) ? t('flock.weight.avg.bad', 'اكتب معدّل وزن الطير بالغرام من 20 إلى 20,000، بمرتبة عشرية واحدة على الأكثر (1.8 كغم = 1,800 غم).') : null;
  const ready = onDate !== null && !dayError && sampleCount !== null && !sampleError && avgTenths !== null && !avgError;

  /** يوم الوزن بمصدرٍ (أو خطؤه): ما تقارنه القراءة قبل الحفظ؛ وdue بلا حدّ «بعد اليوم». */
  const dayWith = (from: HallSheet, due: boolean): string => {
    const at = parseDayText(typed ?? fmtDay(from.today));
    return at === null ? 'bad' : !due && at > from.today ? 'future' : at < from.flock.placedOn ? 'before' : at;
  };

  const send = async (on: Day, count: number, tenths: bigint) => {
    setBusy(true);
    setError(null);
    try {
      await recordFlockWeight(sheet.flock.id, on, count, decimalText(tenths, 1), ref.current);
      toast({ tone: 'success', title: t('flock.weight.saved', 'حُفظ وزن العيّنة ليوم {day}.', { day: fmtDay(on) }) });
      onSaved();
    } catch (failure) {
      setError(failureText(failure));
      setBusy(false);
    }
  };

  const save = () => {
    if (!ready || busy || copied.checking || onDate === null || sampleCount === null || avgTenths === null) return;
    copied.gate(() => loadHallSheet(sheet.flock.id), sheet, dayWith, () => void send(onDate, sampleCount, avgTenths));
  };

  return (
    <Dialog
      open
      onClose={onClose}
      locked={busy || copied.checking}
      dirty={samples !== '' || avg !== '' || (typed !== null && typed !== fmtDay(today))}
      title={t('hall.weight.title', 'وزن عيّنة {hall}', { hall: hallLabel(sheet.flock.hallName) })}
      footer={
        <Button type="submit" form={`${id}-form`} onClick={save} busy={busy || copied.checking} disabled={!ready} data-action="weight-save">
          {t('flock.weight.save', 'احفظ الوزن')}
        </Button>
      }
    >
      <form id={`${id}-form`} className="flex flex-col gap-4" onSubmit={noSubmit} noValidate>
        <Field id={`${id}-day`} label={t('flock.weight.day', 'التاريخ')} error={dayError}>
          <input id={`${id}-day`} className="input tabular-nums" dir="ltr" inputMode="numeric" autoComplete="off" value={day} onChange={(event) => setDay(event.target.value)} data-action="weight-day" />
        </Field>
        <Field id={`${id}-samples`} label={t('flock.weight.samples', 'عدد طيور العيّنة')} error={sampleError}>
          <input id={`${id}-samples`} className="input tabular-nums" dir="ltr" inputMode="numeric" autoComplete="off" value={samples} onChange={(event) => setSamples(event.target.value)} />
        </Field>
        <Field id={`${id}-avg`} label={t('flock.weight.avg', 'معدّل وزن الطير (غرام)')} error={avgError}>
          <input id={`${id}-avg`} className="input tabular-nums" dir="ltr" inputMode="decimal" autoComplete="off" value={avg} onChange={(event) => setAvg(event.target.value)} />
        </Field>
        {error ? <Notice tone="danger" title={error} /> : null}
        <CopyNoteView note={copied.note} />
      </form>
    </Dialog>
  );
}

// ─── الورقة ───────────────────────────────────────────────────────────────────────────────────────────────────────

const ACTION_CLASS = 'flex h-14 items-center justify-center rounded-xl border border-line bg-surface-1 px-3 py-2 text-center text-sm font-semibold text-brand-700 hover:bg-surface-2 dark:text-brand-200';
const PENDING_CLASS = 'text-xs font-semibold text-warn-800 dark:text-warn-200';

/**
 * خانة الورقة: قيمتها، و«بانتظار الرفع» تحتها ما دامت على الجهاز. لا زرّ (عقد 0036 S2): الورقة مقفولة، وفي وضع التعديل يحدّدها الجدول ويكتب فيها أو يفتح
 * ورقتها (SheetGrid).
 */
function Cell({ children, pending, action }: { children: ReactNode; pending: boolean; action: string }) {
  return (
    <span className="flex flex-col items-start gap-0.5" data-action={action}>
      <span>{children}</span>
      {pending ? (
        <span className={PENDING_CLASS} data-action="cell-pending" data-export-note="">
          {t('sheet.pending', 'بانتظار الرفع')}
        </span>
      ) : null}
    </span>
  );
}

/** علف يوم الخانة على هذا الجهاز ولم يُصرف (المرحلة ٣ «ع»): «على الجهاز: 100 كغم» تحت رقمها، حتى يُصرف فيصير في رقمها من قراءة الورقة. */
function deviceFeedNote(ops: readonly OutboxOp[], on: Day): ReactNode {
  const mine = ops.filter(isFeedOp).filter((op) => op.day === on);
  if (mine.length === 0) return null;
  return (
    <span className={`block ${PENDING_CLASS}`} data-action="cell-feed-device" data-export-note="">
      {t('sheet.feed.device', 'على الجهاز: {amount}', { amount: deviceAmount(mine) })}
    </span>
  );
}

/** عدد الخانة بقيمة حُفظت للتوّ (من الجدول) أو بقيمتها، والفارغ لا شيء. */
const countNode = (value: CellValue): ReactNode => (typeof value === 'number' ? <Num>{fmtInt(value)}</Num> : '');

/**
 * أعمدة الورقة بترتيبها (مفاتيح أعمدة SheetTable نفسها): الجدول كإكسل يتنقّل بها. والبيّاض بترتيب ورقة الزبون (عقد 0042): العمر | التاريخ | العدد |
 * الهلاكات | العلف | الغاز | الكاز | الإنتاج (كارتون | طبقة) | التسويق (كارتون | طبقة) | الرصيد (كارتون | طبقة) | الملاحظات؛ واللحم كما كان.
 */
const sheetFields = (layer: boolean, sections = 0): GridField[] => {
  // قاعة مقسومة (0038): خانة هلاكات لكلّ قسم بدل «الهلاكات».
  const dead: GridField[] = sections > 1 ? PART_FIELDS.slice(0, sections) : ['dead'];
  return layer
    ? ['age', 'date', 'live', ...dead, 'feed', 'gas', 'kerosene', 'prodCartons', 'prodTrays', 'outCartons', 'outTrays', 'balCartons', 'balTrays', 'note']
    : ['age', 'date', ...dead, 'gas', 'kerosene', 'feed', 'note'];
};

/** اسم خانة جزء البيض في data-action (بلا حروف كبيرة: ui-guard يقرأ الأفعال). */
const EGG_ACTION: Readonly<Record<EggField, string>> = {
  prodCartons: 'cell-prod-cartons',
  prodTrays: 'cell-prod-trays',
  outCartons: 'cell-out-cartons',
  outTrays: 'cell-out-trays',
  balCartons: 'cell-bal-cartons',
  balTrays: 'cell-bal-trays',
};

/**
 * الشهر «2026-12» معزولاً LTR (LRI … PDI) في جملة عربية (0042): بلا عزل يصير الرقمان بعد الحرف العربيّ رقمين عربيّين لا يجمعهما «-» (قاعدة الاتّجاه
 * W2)، فتنعرض «شهر 12-2026»، والمالك يكتب في ورقته «شهر 2026-12». المقيس في Chromium: «12-2026» قبل العزل.
 */
export const monthText = (month: string): string => `\u{2066}${month}\u{2069}`;

/** عنوان الورقة: «هلاكات قاعة (7)» للحم، و«قاعة البيّاض (2) شهر 2026-12» للبيّاض كورقة الزبون (0042). */
function tableTitle(sheet: HallSheet, month: SheetMonth | null): string {
  if (sheet.flock.kind !== 'layer') return sheetTitle(sheet.flock.hallName);
  const hall = sheetHallName(sheet.flock.hallName);
  return month ? t('sheet.title_layer_month', 'قاعة البيّاض ({hall}) شهر {month}', { hall, month: monthText(month.month) }) : t('sheet.title_layer', 'قاعة البيّاض ({hall})', { hall });
}

/** مجاميع آخر الجدول: من شهر الورقة المختار (من months في القاعدة، لا جمعَ في الشاشة؛ والرصيد رصيد آخر الشهر)، وإلّا مجموع الوجبة كما كان. */
interface ShownTotals {
  label: string;
  dead: number;
  /** هلاكات كلّ قسم في الوجبة، أو null: غير مقسومة أو مجموع شهر (الأشهر بلا أقسام). */
  deadParts: number[] | null;
  gas: number;
  kerosene: number;
  feedKg: Milli;
  eggsTotal: number | null;
  eggsOut: number | null;
  eggsBalance: number | null;
}

function shownTotals(sheet: HallSheet, month: SheetMonth | null): ShownTotals {
  if (month) {
    return {
      label: t('sheet.month.total', 'مجموع الشهر'),
      dead: month.dead,
      deadParts: null,
      gas: month.gas,
      kerosene: month.kerosene,
      feedKg: month.feedKg,
      eggsTotal: month.eggsTotal,
      eggsOut: month.eggsOut,
      eggsBalance: month.eggsBalanceEnd,
    };
  }
  const totals = sheet.totals;
  return {
    label: t('sheet.total', 'المجموع'),
    dead: totals.dead,
    deadParts: totals.deadParts,
    gas: totals.gas,
    kerosene: totals.kerosene,
    feedKg: totals.feedKg,
    eggsTotal: totals.eggsTotal,
    eggsOut: totals.eggsOut,
    eggsBalance: sheet.summary.eggsBalance,
  };
}

function SheetTable({
  sheet,
  rows,
  month,
  balances,
  ops,
  saved,
  view,
}: {
  sheet: HallSheet;
  rows: readonly SheetDay[];
  month: SheetMonth | null;
  balances: Balances | null;
  ops: readonly OutboxOp[];
  saved: readonly SavedEdit[];
  view: SheetGridView;
}) {
  const layer = sheet.flock.kind === 'layer';
  const todayRef = useRef<HTMLSpanElement>(null);
  const scrolled = useRef(false);
  // اليوم ظاهر عند الفتح، مرّة لكلّ فتح: في إطارها المحدود (الهاتف) يُمرَّر جدول الورقة وحده (لا الصفحة) حتى يتوسّطه صفّ اليوم؛ والورقة جزءٌ من الصفحة
  // (data-page من DataTable، كلمة المالك 2026-12-03: بلا مساطر) تُمرَّر الصفحة أقلّ ما يكفي ليظهر صفّ اليوم فوق حافة الشاشة السفلى، ولا تتحرّك إن كان ظاهراً.
  useEffect(() => {
    const mark = todayRef.current;
    if (scrolled.current || !mark) return;
    scrolled.current = true;
    let box: HTMLElement | null = mark.parentElement;
    while (box && !(box.getAttribute('class') ?? '').includes('overflow-auto')) box = box.parentElement;
    let row: HTMLElement | null = mark.parentElement;
    while (row && row.localName !== 'tr') row = row.parentElement;
    if (!box || !row || typeof row.getBoundingClientRect !== 'function' || typeof box.getBoundingClientRect !== 'function') return;
    const at = row.getBoundingClientRect();
    if (box.getAttribute('data-page') !== null) {
      const below = at.bottom - (window.innerHeight - 16);
      if (below > 0) window.scrollBy(0, below);
      return;
    }
    const frame = box.getBoundingClientRect();
    box.scrollTop += at.top - frame.top - (box.clientHeight - at.height) / 2;
  });
  const totals = shownTotals(sheet, month);
  // مراتب العلف واحدة في أوراق الأشهر كلّها (لا يتغيّر عرض العمود بين شهر وشهر).
  const feedDecimals = columnDecimals(
    [sheet.totals.feedKg, ...(sheet.months ?? []).map((entry) => entry.feedKg), ...sheet.days.flatMap((day) => (day.feedKg === null ? [] : [day.feedKg]))],
    3,
  ) as 0 | 1 | 2 | 3;
  // سطر «رصيد سابق» (0042): خاناته فارغة إلّا العمر والتاريخ والعدد والرصيد.
  const blank = (day: SheetDay, row: number, field: GridField): ReactNode => view.content(day, row, field, () => '');
  /** بيض خانة جزءٍ في صفّ: الإنتاج والتسويق كما يُريان، والرصيد آخر اليوم كما يُرى (والرصيد السابق في سطره). */
  const eggsAt = (day: SheetDay, kind: 'prod' | 'out' | 'bal'): { eggs: number | null; pending: boolean } => {
    const carry = carryOf(day);
    if (kind === 'bal') {
      if (carry === 'opening') return { eggs: balances?.opening.eggs ?? day.eggsBalance, pending: balances?.opening.pending ?? false };
      return { eggs: balances?.days.get(day.on) ?? (carry === 'month' ? day.eggsBalance : null), pending: false };
    }
    if (carry !== null) return { eggs: null, pending: false };
    const shown = shownOf(day, ops, saved);
    return kind === 'prod' ? { eggs: shown.eggs, pending: shown.pending.has('prodCartons') } : { eggs: shown.eggsOut, pending: shown.pending.has('outCartons') };
  };
  const eggColumn = (key: EggField, group: string, kind: 'prod' | 'out' | 'bal', total: number | null): Column<SheetDay> => {
    const part = cartonsPart(key) ? 'cartons' : 'trays';
    return {
      key,
      header: part === 'cartons' ? t('sheet.col.cartons', 'كارتون') : t('sheet.col.trays', 'طبقة'),
      group,
      kind: 'number',
      cell: (day, row) => {
        const { eggs, pending } = eggsAt(day, kind);
        return view.content(day, row, key, (fresh) => (
          <Cell pending={fresh ? fresh.pending : pending} action={EGG_ACTION[key]}>
            {fresh ? countNode(fresh.value) : eggs === null ? '' : <EggPart eggs={eggs} part={part} />}
          </Cell>
        ));
      },
      total: total === null ? '' : <EggPart eggs={total} part={part} />,
    };
  };
  const deadColumns: Column<SheetDay>[] = sheet.sections
    ? // قاعة مقسومة (0038): عمود هلاكات لكلّ قسم بدل «الهلاكات»، ومجموع كلّ قسم في آخره (ومجموع الشهر بلا أقسام).
      sheet.sections.map(
        (section, index): Column<SheetDay> => ({
          key: PART_FIELDS[index] ?? 'dead1',
          header: t('sheet.col.dead_part', 'هلاكات ق{n}', { n: fmtInt(section.no) }),
          kind: 'number',
          cell: (day, row) => {
            if (carryOf(day) !== null) return blank(day, row, PART_FIELDS[index] ?? 'dead1');
            const shown = shownOf(day, ops, saved);
            return view.content(day, row, PART_FIELDS[index] ?? 'dead1', (fresh) => (
              <Cell pending={fresh ? fresh.pending : shown.pending.has('dead')} action="cell-dead-part">
                {fresh ? countNode(fresh.value) : shown.recorded ? <Num>{fmtInt(shown.deadParts?.[index] ?? 0)}</Num> : ''}
              </Cell>
            ));
          },
          total: month ? '' : <Num>{fmtInt(totals.deadParts?.[index] ?? section.dead)}</Num>,
        }),
      )
    : [
        {
          key: 'dead',
          header: t('sheet.col.dead', 'الهلاكات'),
          kind: 'number',
          cell: (day, row) => {
            if (carryOf(day) !== null) return blank(day, row, 'dead');
            const shown = shownOf(day, ops, saved);
            return view.content(day, row, 'dead', (fresh) => (
              <Cell pending={fresh ? fresh.pending : shown.pending.has('dead')} action="cell-dead">
                {fresh ? countNode(fresh.value) : shown.recorded ? <Num>{fmtInt(shown.dead)}</Num> : ''}
              </Cell>
            ));
          },
          total: <Num>{fmtInt(totals.dead)}</Num>,
        },
      ];
  const byKey = new Map<string, Column<SheetDay>>();
  const add = (column: Column<SheetDay>) => byKey.set(column.key, column);
  add({ key: 'age', header: t('sheet.col.age', 'العمر'), kind: 'number', cell: (day) => (day.age >= 0 ? <Num>{fmtInt(day.age)}</Num> : '') });
  add({
    key: 'date',
    header: t('sheet.col.date', 'التاريخ'),
    cell: (day) =>
      carryOf(day) !== null ? (
        <span className="flex flex-col gap-0.5" data-action="sheet-carry">
          <Num>{rowDay(day.on)}</Num>
          <span className="text-xs font-semibold text-ink-muted">{t('sheet.carry.mark', 'رصيد سابق')}</span>
        </span>
      ) : day.on === sheet.today ? (
        <span ref={todayRef} className="flex flex-col gap-0.5" data-action="sheet-today">
          <Num>{rowDay(day.on)}</Num>
          <span className="text-xs font-semibold text-brand-700 dark:text-brand-200">{t('sheet.today', 'اليوم')}</span>
        </span>
      ) : (
        <Num>{rowDay(day.on)}</Num>
      ),
  });
  // العدد (0042): الحيّ أوّل اليوم من الخادم، للقراءة.
  add({ key: 'live', header: t('sheet.col.live', 'العدد'), kind: 'number', cell: (day) => (day.liveStart === null ? '' : <Num>{fmtInt(day.liveStart)}</Num>) });
  for (const column of deadColumns) add(column);
  add({
    key: 'gas',
    header: t('sheet.col.gas', 'الغاز'),
    kind: 'number',
    cell: (day, row) => {
      if (carryOf(day) !== null) return blank(day, row, 'gas');
      const shown = shownOf(day, ops, saved);
      return view.content(day, row, 'gas', (fresh) => (
        <Cell pending={fresh ? fresh.pending : shown.pending.has('gas')} action="cell-gas">
          {fresh ? countNode(fresh.value) : shown.gas === null ? '' : <Num>{fmtInt(shown.gas)}</Num>}
        </Cell>
      ));
    },
    total: <Num>{fmtInt(totals.gas)}</Num>,
  });
  add({
    key: 'kerosene',
    header: t('sheet.col.kerosene', 'الكاز (لتر)'),
    kind: 'number',
    cell: (day, row) => {
      if (carryOf(day) !== null) return blank(day, row, 'kerosene');
      const shown = shownOf(day, ops, saved);
      return view.content(day, row, 'kerosene', (fresh) => (
        <Cell pending={fresh ? fresh.pending : shown.pending.has('kerosene')} action="cell-kerosene">
          {fresh ? countNode(fresh.value) : shown.kerosene === null ? '' : <Num>{fmtInt(shown.kerosene)}</Num>}
        </Cell>
      ));
    },
    total: <Num>{fmtInt(totals.kerosene)}</Num>,
  });
  add({
    key: 'feed',
    header: t('sheet.col.feed', 'العلف (كغم)'),
    kind: 'number',
    cell: (day, row) =>
      carryOf(day) !== null
        ? blank(day, row, 'feed')
        : view.content(day, row, 'feed', () => (
            <Cell pending={false} action="cell-feed">
              {day.feedKg === null ? '' : <Num>{fmtQtyCell(day.feedKg, feedDecimals)}</Num>}
              {/* المنقول داخل علف يوم التسكين، والمرتجع يوم الإغلاق: كلمة تحت الرقم، وتفصيلهما في ورقة العلف. */}
              {day.carryInKg !== null ? (
                <span className="block text-xs text-ink-muted" data-action="cell-carry" data-export-note="">
                  {t('sheet.feed.carry_mark', 'منقول')}
                </span>
              ) : null}
              {day.feedBackKg !== null ? (
                <span className="block text-xs text-ink-muted" data-action="cell-back" data-export-note="">
                  {t('sheet.feed.back_mark', 'مرتجع')}
                </span>
              ) : null}
              {deviceFeedNote(ops, day.on)}
            </Cell>
          )),
    total: <Num>{fmtQtyCell(totals.feedKg, feedDecimals)}</Num>,
  });
  if (layer) {
    // البيض بالكارتون والطبقة (0042)، والعنوان فوق «كارتون | طبقة» في رأسٍ من سطرين.
    const prod = t('sheet.col.prod', 'الإنتاج');
    // والتسويق للعرض (عقد 0044): عنوانه يقول من أين يأتي.
    const out = t('sheet.col.out_accounts', 'التسويق (من «الحسابات»)');
    const bal = t('sheet.col.bal', 'الرصيد');
    add(eggColumn('prodCartons', prod, 'prod', totals.eggsTotal));
    add(eggColumn('prodTrays', prod, 'prod', totals.eggsTotal));
    add(eggColumn('outCartons', out, 'out', totals.eggsOut));
    add(eggColumn('outTrays', out, 'out', totals.eggsOut));
    add(eggColumn('balCartons', bal, 'bal', totals.eggsBalance));
    add(eggColumn('balTrays', bal, 'bal', totals.eggsBalance));
  }
  add({
    key: 'note',
    header: t('sheet.col.note', 'الملاحظات'),
    wrap: true,
    cell: (day, row) => {
      if (carryOf(day) !== null) return blank(day, row, 'note');
      const shown = shownOf(day, ops, saved);
      return view.content(day, row, 'note', (fresh) => (
        <span className="flex flex-col items-start gap-0.5" data-action="cell-note">
          <span>
            {fresh ? (typeof fresh.value === 'string' ? fresh.value : '') : (shown.note ?? '')}
            {day.soldBirds > 0 ? <span className="block text-xs text-ink-muted">{t('sheet.sold', 'بيع {n}', { n: fmtInt(day.soldBirds) })}</span> : null}
          </span>
          {(fresh ? fresh.pending : shown.pending.has('note')) ? (
            <span className={PENDING_CLASS} data-action="cell-pending">
              {t('sheet.pending', 'بانتظار الرفع')}
            </span>
          ) : null}
        </span>
      ));
    },
  });
  // الأعمدة بترتيب sheetFields نفسه (الجدول كإكسل يتنقّل به)، وأعمدة الأقسام مكان «الهلاكات».
  const columns = sheetFields(layer, sheet.sections?.length ?? 0).flatMap((field) => {
    const column = byKey.get(field);
    return column ? [column] : [];
  });
  return (
    <DataTable
      variant="official"
      caption={tableTitle(sheet, month)}
      columns={columns}
      rows={rows}
      rowKey={(day) => day.on}
      rowTone={(day) => (day.on === sheet.today && carryOf(day) === null ? 'mark' : null)}
      size="sm"
      empty={t('sheet.empty', 'لا أيام بعد.')}
      totalLabel={totals.label}
      grid={view.table}
      headRows={layer ? groupedHead : undefined}
    />
  );
}

/**
 * أوراق الأشهر (0042، «شهر 2026-12» كأوراق الإكسل، الأحدث أوّلاً): زرّ لكلّ شهر بدأ، والمختار ظاهر؛ ولا تمرير أفقيّ (تلتفّ في الهاتف).
 */
export function MonthTabs({ months, value, onChange, label }: { months: readonly SheetMonth[]; value: string; onChange: (month: string) => void; label: string }) {
  return (
    <div role="tablist" aria-label={label} className="flex flex-wrap gap-1 rounded-2xl border border-line bg-surface-2 p-1" data-action="sheet-months">
      {months.map((month) => {
        const selected = month.month === value;
        return (
          <button
            key={month.month}
            type="button"
            role="tab"
            aria-selected={selected}
            onClick={() => onChange(month.month)}
            className={`flex h-10 items-center justify-center rounded-xl px-3 text-sm font-medium transition-colors ${selected ? 'bg-surface-1 text-ink shadow-card' : 'text-ink-muted hover:text-ink'}`}
            data-action="sheet-month"
            data-month={month.month}
          >
            {t('sheet.month.tab', 'شهر {month}', { month: monthText(month.month) })}
          </button>
        );
      })}
    </div>
  );
}

// ─── الجدول كإكسل: ما يراه في كلّ خانة، وفحص ما يُكتب، والكتابة بالطابور (عقد 0036 S2) ────────────────────────────────

/** ما رُدّ في رفع خانة بجملته (كتنبيه ورقة الخانة). */
function refusalText(result: SendResult): string {
  switch (result.kind) {
    case 'parked':
      return t('sheet.parked', 'لم يُحفظ: {why}.', { why: parkText(result.reason ?? null) });
    case 'stale_day':
    case 'stale_gas':
    case 'stale_kerosene':
    case 'stale_eggs_out':
    case 'stale_visit':
      return t('sheet.stale', 'تغيّر هذا اليوم من جهاز آخر قبل أن يصل تعديلك، فلم يُكتب فوقه.');
    case 'stale_eggs_opening':
      return t('sheet.stale_opening', 'تغيّر رصيد البيض السابق من جهاز آخر قبل أن يصل تعديلك، فلم يُكتب فوقه.');
    case 'rejected':
      return `${t('sheet.rejected', 'لم يُحفظ.')} ${result.hint ?? describeError(new Error(result.code)).detail}`;
    default:
      return t('sheet.held', 'محفوظ على هذا الجهاز: ادخل من جديد ليُرسل.');
  }
}

/** العدد بلا فواصل لنصّ النسخ (يقرؤه إكسل بأيّ لغة)، والكيلو بمراتبه المعنوية. */
const plainCount = (value: number): string => String(value); // number-ok: نصّ الحافظة لإكسل، لا عرض
const plainKg = (qty: Milli): string => decimalText(qty, 3).replace(/\.?0+$/u, '');

/**
 * ما يحتاجه الجدول كإكسل من الورقة: الخانة كما تُرى (قراءة الخادم وما على هذا الجهاز: shownOf)، وفحص تغييرات قبل الكتابة بقواعد ورقة الخانة نفسها (cellWrite،
 * ومجموع هلاكات اللصق لا يتجاوز الحيّ)، والكتابة: عمليات الطابور (save_flock_day بنسخة صفّ اليوم، يجمع خانات اليوم الواحد؛ وset_flock_gas) ثمّ الرافع الواحد،
 * والنسخة من الطابور ومن آخر رفع لحظة الكتابة (لا من لقطة الشاشة)، فتعديلان متتاليان على يوم واحد لا يُردّ ثانيهما stale_day.
 */
function useSheetCells(
  sheet: HallSheet | null,
  rows: readonly SheetDay[],
  balances: Balances | null,
  flockId: string,
  ops: readonly OutboxOp[],
  saved: readonly SavedEdit[],
  online: boolean,
  onWritten: () => void,
) {
  const stamp = useStamp();
  const cell = useCallback(
    (day: SheetDay, field: GridField): GridCell => {
      const empty = t('sheet.grid.empty', 'فارغة');
      const writable = Boolean(sheet?.canWrite) && day.on <= (sheet?.today ?? day.on);
      const why = !sheet?.canWrite ? t('sheet.read_only', 'الوجبة مغلقة: الورقة للقراءة فقط. «أعِد فتحها» لتعديلها.') : t('sheet.grid.future', 'لا يُكتب ليوم لم يأتِ بعد.');
      const shown = shownOf(day, ops, saved);
      const count = (value: number | null, access: GridCell['access']): GridCell => ({
        value,
        copy: value === null ? '' : plainCount(value),
        milli: value === null ? null : BigInt(value) * 1000n,
        spoken: value === null ? empty : fmtInt(value),
        access,
        why: access === 'read' ? why : null,
      });
      // جزءٌ من البيض (0042): عدد الكراتين أو الطبقات بإشارة الكلّ، وما لا يكمل طبقة في خانة الطبقات (extra: تُمسح ولو كانت صفراً).
      const eggCell = (eggs: number | null, part: EggField, access: GridCell['access'], readWhy: string | null): GridCell => {
        if (eggs === null) return { ...count(null, access), why: access === 'read' ? readWhy : null };
        const parts = eggParts(eggs);
        const trays = !cartonsPart(part);
        const n = signedPart(parts, trays ? parts.trays : parts.cartons);
        const rest = trays && parts.rest > 0;
        // وما لا يكمل طبقة في رصيدٍ سالب سالبٌ مثل الخانة (EggPart): −200 = «-6 وسالب 20 بيضة» لا «-6 و20 بيضة» (= −160).
        const restText = (): string =>
          parts.negative
            ? t('sheet.grid.trays_rest_negative', '{n} وسالب {eggs}', { n: fmtInt(n), eggs: eggCountText(parts.rest) })
            : t('sheet.grid.trays_rest', '{n} و{eggs}', { n: fmtInt(n), eggs: eggCountText(parts.rest) });
        return {
          ...count(n, access),
          spoken: rest ? restText() : fmtInt(n),
          why: access === 'read' ? readWhy : null,
          ...(rest ? { extra: true } : {}),
        };
      };
      const ready = sheet ? eggsReady(sheet) : false;
      const needServer = t('sheet.eggs.need_server', 'التسويق والرصيد السابق يحتاجان تحديث الخادم.');
      const carry = carryOf(day);
      if (carry !== null && field !== 'age' && field !== 'date' && field !== 'live') {
        // سطر «رصيد سابق» (0042): الرصيد السابق للوجبة يُكتب في أوّل شهر، ورصيد آخر الشهر الذي قبله للقراءة؛ ولا شيء غيره في السطر.
        const carryWhy =
          carry === 'opening' ? t('sheet.carry.only', 'سطر «رصيد سابق»: يُكتب فيه رصيد البيض قبل التسكين وحده.') : t('sheet.carry.month', 'رصيد أوّل الشهر = رصيد آخر الشهر الذي قبله، للقراءة.');
        if (field === 'balCartons' || field === 'balTrays') {
          if (carry === 'month') return eggCell(balances?.days.get(day.on) ?? day.eggsBalance, field, 'read', carryWhy);
          const canOpen = Boolean(sheet?.canWrite) && ready;
          return eggCell(balances?.opening.eggs ?? null, field, canOpen ? 'write' : 'read', !sheet?.canWrite ? why : needServer);
        }
        return { value: field === 'note' ? '' : null, copy: '', milli: null, spoken: empty, access: 'read', why: carryWhy };
      }
      switch (field) {
        case 'age':
          // سطر «رصيد سابق» لوجبة سُكّنت بعمر صفر: لا عمر قبلها.
          return { ...count(day.age >= 0 ? day.age : null, 'read'), why: t('sheet.grid.fixed', 'العمر والتاريخ لا يُكتبان.') };
        case 'date':
          return { value: null, copy: fmtDay(day.on), milli: null, spoken: fmtDay(day.on), access: 'read', why: t('sheet.grid.fixed', 'العمر والتاريخ لا يُكتبان.') };
        case 'live':
          return { ...count(day.liveStart, 'read'), why: t('sheet.grid.live', 'العدد أوّل اليوم يُحسب من التسكين والهلاكات والبيع.') };
        case 'prodCartons':
        case 'prodTrays':
          return eggCell(shown.eggs, field, writable ? 'write' : 'read', why);
        case 'outCartons':
        case 'outTrays':
          // التسويق يُعرض ولا يُكتب (عقد 0044): من «الحسابات».
          return eggCell(shown.eggsOut, field, 'read', outFromAccounts());
        case 'balCartons':
        case 'balTrays':
          return eggCell(balances?.days.get(day.on) ?? null, field, 'read', t('sheet.grid.balance', 'الرصيد يُحسب: الرصيد السابق والإنتاج ناقص المكسور والتسويق.'));
        case 'dead':
          return count(shown.recorded ? shown.dead : null, writable ? 'write' : 'read');
        case 'dead1':
        case 'dead2':
        case 'dead3':
        case 'dead4':
          return count(shown.recorded ? (shown.deadParts?.[partIndex(field) ?? 0] ?? 0) : null, writable ? 'write' : 'read');
        case 'gas':
          return count(shown.gas, writable ? 'write' : 'read');
        case 'kerosene':
          return count(shown.kerosene, writable ? 'write' : 'read');
        case 'feed': {
          const opens = day.feed.length > 0 || day.carryInKg !== null || day.feedBackKg !== null || writable;
          return {
            value: null,
            copy: day.feedKg === null ? '' : plainKg(day.feedKg),
            milli: day.feedKg,
            spoken: day.feedKg === null ? empty : feedAmount(day.feedKg, 'kg'),
            access: opens ? 'feed' : 'read',
            why: opens ? null : why,
          };
        }
        case 'note':
          return { value: shown.note, copy: shown.note ?? '', milli: null, spoken: shown.note ?? empty, access: writable ? 'write' : 'read', why: writable ? null : why };
      }
    },
    [sheet, balances, ops, saved],
  );
  /** صفّ تغييرٍ: من الصفوف المعروضة (وفيها سطر «رصيد سابق») ثمّ من أيّام الورقة. */
  const rowOf = useCallback((on: Day): SheetDay | null => rows.find((row) => row.on === on) ?? sheet?.days.find((day) => day.on === on) ?? null, [rows, sheet]);

  const check = useCallback(
    (changes: readonly CellChange[]): ChangeCheck[] => {
      if (!sheet) return changes.map(() => ({ kind: 'error', error: t('sheet.grid.no_day', 'هذا اليوم ليس في الورقة.') }));
      // مجموع هلاكات اللصق: كلّ يوم يُقبل وحده حتى الحيّ، ومعاً لا تتجاوز الحيّ الآن (الخادم يردّ live_negative). وهل التغيير تغييرٌ يقرّره الجدول بما
      // تعرضه الخانة (ورفعٌ في الطريق معها)، لا لقطة هذا الرسم (المراجعة R11): هنا الحدود وحدها، وcommit يكتب بما في الطابور لحظتها.
      let liveLeft = sheet.summary.live;
      // أقسام يومٍ كتب فيه اللصق قسماً قبل قسم (0038): القسم التالي يُفحص على أقسامه بعد الأوّل، لا على ما في الخانات قبله.
      const after = new Map<string, Shown>();
      // هلاكات كلّ قسم في اللصق معاً (مراجعة 2026-11-27): كلّ يوم يُقبل وحده حتى باقي قسمه، ومعاً لا تتجاوز باقيه (الخادم يردّ live_negative باسم القسم).
      // المفتاح «اليوم|القسم»، والقيمة زيادته على هلاكات ذلك اليوم في الخادم.
      const partTaken = new Map<string, { part: number; delta: number }>();
      // والرصيد السابق بعد خانة منه في الدفعة نفسها (0042: الكراتين ثمّ الطبقات تُبنى إحداهما على الأخرى).
      let opening = balances?.opening ?? null;
      return changes.map((change): ChangeCheck => {
        const day = rowOf(change.on);
        if (!day) return { kind: 'error', error: t('sheet.grid.no_day', 'هذا اليوم ليس في الورقة.') };
        const shown = after.get(day.on) ?? shownOf(day, ops, saved);
        const outcome = cellWrite(sheet, day, change.field, shown, change.value, carryOf(day) === 'opening' ? opening : null, change);
        if (outcome.kind === 'error') return outcome;
        if (outcome.kind === 'input') {
          // جزءا البيض في يوم واحد: الثاني يُفحص على البيض بعد الأوّل.
          const input = outcome.input;
          if (input.fn === 'save_flock_day' && input.payload.eggs_total !== undefined && input.payload.eggs_total !== null) after.set(day.on, { ...shown, eggs: input.payload.eggs_total });
          if (input.fn === 'set_flock_eggs_out') after.set(day.on, { ...shown, eggsOut: input.payload.eggs_out });
          if (input.fn === 'set_flock_eggs_opening' && opening) opening = { ...opening, eggs: input.payload.eggs_opening };
        }
        const part = partIndex(change.field);
        const section = part === null ? undefined : sheet.sections?.[part];
        if (part !== null && section && typeof change.value === 'number') {
          const key = `${day.on}|${part}`;
          let others = 0;
          for (const [taken, entry] of partTaken) if (taken !== key && entry.part === part) others += entry.delta;
          const left = section.placed - section.dead + (day.deadParts?.[part] ?? 0) - others;
          if (change.value > left) return { kind: 'error', error: t('sheet.dead.part_max', 'هلاكات ق{n} أكثر من طيوره الباقية ({left}).', { n: fmtInt(part + 1), left: fmtInt(Math.max(left, 0)) }) };
          partTaken.set(key, { part, delta: change.value - (day.deadParts?.[part] ?? 0) });
        }
        if ((change.field === 'dead' || part !== null) && typeof change.value === 'number') {
          liveLeft -= part === null ? change.value - day.dead : change.value - (shown.deadParts?.[part] ?? 0);
          if (liveLeft < 0) return { kind: 'error', error: t('sheet.dead.max', 'الهلاكات أكثر من الطيور الحيّة ({live}).', { live: fmtInt(Math.max(sheet.summary.live, 0)) }) };
        }
        if (part !== null && outcome.kind === 'input' && outcome.input.fn === 'save_flock_day') {
          const payload = outcome.input.payload;
          after.set(day.on, { ...shown, dead: payload.dead ?? shown.dead, deadParts: payload.dead_parts ?? shown.deadParts, recorded: true });
        }
        return { kind: 'ok', shown: afterText(change.value) };
      });
    },
    [sheet, balances, rowOf, ops, saved],
  );

  // قراءة الطابور ثمّ الكتابة فيه بالترتيب (مراجعة 2026-11-27): حفظٌ يبدأ قبل أن ينتهي سابقه (خانتا قسمين متتاليتان بسرعة، أو Ctrl+Z مضغوطاً) كان يقرأ
  // الطابور قبل عملية سابقه، فيبني أقسام اليوم على لقطة قديمة ويمحو دمجُ الطابور (الهلاكات وأقسامها معاً) القسمَ الأوّل. والرفع بعدها خارج هذا الترتيب: حفظٌ
  // تالٍ يُكتب في الطابور فوراً ولا ينتظر رفع سابقه (إغلاق التطبيق أثناء الرفع لا يضيّعه).
  const enqueueLock = useRef<Promise<unknown>>(Promise.resolve());
  const commit = useCallback(
    async (changes: readonly CellChange[]): Promise<ChangeResult[]> => {
      if (!stamp || !sheet) return changes.map(() => ({ kind: 'failed', message: t('sheet.held', 'محفوظ على هذا الجهاز: ادخل من جديد ليُرسل.') }));
      const results: ChangeResult[] = changes.map(() => ({ kind: 'same' }));
      // البيض كلّه لكلّ خانة جزءٍ تُكتب (مراجعة 0042 F3): ليومها ونوعها قبل الدفعة وبعدها (للتراجع والإعادة)، ومنه ما تعرضه خانتها بعدها.
      const eggGroups = new Map<number, { field: EggField; before: number | null; after: number | null }>();
      try {
        const db = await openOutbox();
        const step = enqueueLock.current.then(async () => {
          // النسخة من الطابور الآن ومن آخر رفع (لا من لقطة الشاشة): كتابة سبقتها في الجدول ربما رُفعت للتوّ.
          const fresh = (await pendingOps(db, stamp)).filter((op) => op.flockId === flockId);
          const latest = savedEdits(roundQueueStore.get().runs, stampKey(stamp), flockId);
          const dayInputs = new Map<string, { input: EnqueueInput; at: number[] }>();
          const gasInputs: { input: EnqueueInput; at: number[] }[] = [];
          // التسويق والرصيد السابق (0042): خانتا الكراتين والطبقات في دفعة واحدة عملية واحدة، الثانية مبنيّة على الأولى فتحلّ محلّها.
          const eggInputs = new Map<string, { input: EnqueueInput; at: number[] }>();
          const written = new Map<string, Shown>();
          let opening = balances ? openingOf(sheet, fresh, latest) : null;
          const groups = new Map<string, { before: number | null; after: number | null; at: number[] }>();
          changes.forEach((change, index) => {
            const day = rowOf(change.on);
            if (!day) {
              results[index] = { kind: 'error', error: t('sheet.grid.no_day', 'هذا اليوم ليس في الورقة.') };
              return;
            }
            // أقسام يومٍ كُتب فيه قسمٌ قبل هذا في الدفعة نفسها (0038): يُبنى عليها، فلا يمحو القسم الثاني الأوّل في العملية المدموجة.
            const shown = written.get(day.on) ?? shownOf(day, fresh, latest);
            if (sameShown(change, shown)) return;
            const before = carryOf(day) === 'opening' ? opening : null;
            const outcome = cellWrite(sheet, day, change.field, shown, change.value, before, change);
            if (outcome.kind !== 'input') {
              results[index] = outcome;
              return;
            }
            let input = outcome.input;
            // تصحيح الغاز والتسويق يحمل إضافات الجولة التي رآها في خانته: من لقطة الشاشة لا من الطابور الآن (مراجعة 0042 F2).
            if (input.fn === 'set_flock_gas' || input.fn === 'set_flock_eggs_out') {
              const view = shownOf(day, ops, saved);
              input = { ...input, seen: input.fn === 'set_flock_gas' ? view.gasSeen : view.eggsOutSeen };
            }
            if (isEggField(change.field)) {
              const key = `${eggKind(change.field)}|${day.on}`;
              const group = groups.get(key) ?? { before: eggsIn(change.field, shown, before), after: null, at: [] };
              group.after = input.fn === 'save_flock_day' ? (input.payload.eggs_total ?? null) : input.fn === 'set_flock_eggs_out' ? input.payload.eggs_out : input.fn === 'set_flock_eggs_opening' ? input.payload.eggs_opening : null;
              group.at.push(index);
              groups.set(key, group);
            }
            if (partIndex(change.field) !== null && input.fn === 'save_flock_day') {
              written.set(day.on, { ...shown, dead: input.payload.dead ?? shown.dead, deadParts: input.payload.dead_parts ?? shown.deadParts, recorded: true });
            }
            if (input.fn === 'save_flock_day' && input.payload.eggs_total !== undefined && input.payload.eggs_total !== null) written.set(day.on, { ...(written.get(day.on) ?? shown), eggs: input.payload.eggs_total });
            if (input.fn === 'set_flock_eggs_out') written.set(day.on, { ...shown, eggsOut: input.payload.eggs_out });
            if (input.fn === 'set_flock_eggs_opening' && opening) opening = { ...opening, eggs: input.payload.eggs_opening };
            const open = dayInputs.get(change.on);
            if (input.fn === 'save_flock_day' && open && open.input.fn === 'save_flock_day') {
              // خانات اليوم الواحد (الهلاكات والإنتاج والملاحظة) عملية واحدة بنسخة صفّه.
              open.input = { ...open.input, payload: { ...open.input.payload, ...input.payload } };
              open.at.push(index);
            } else if (input.fn === 'save_flock_day') dayInputs.set(change.on, { input, at: [index] });
            else if (input.fn === 'set_flock_eggs_out' || input.fn === 'set_flock_eggs_opening') {
              const key = input.fn + ':' + input.day;
              const same = eggInputs.get(key);
              eggInputs.set(key, { input, at: [...(same?.at ?? []), index] });
            } else gasInputs.push({ input, at: [index] });
          });
          for (const group of groups.values()) {
            for (const index of group.at) {
              const field = changes[index]?.field;
              if (field && isEggField(field)) eggGroups.set(index, { field, before: group.before, after: group.after });
            }
          }
          const queued: { op: OutboxOp | null; at: number[] }[] = [];
          for (const entry of [...dayInputs.values(), ...gasInputs, ...eggInputs.values()]) queued.push({ op: await saveRound(db, stamp, entry.input), at: entry.at });
          return queued;
        });
        enqueueLock.current = step.catch(() => undefined); /* swallow-ok: القفل للترتيب وحده؛ خطأ الكتابة في الطابور يصل من step إلى هذا الحفظ */
        const queued = await step;
        if (queued.length === 0) return results;
        const uploaded = online ? await uploadRounds(stamp, loadTransport).catch(() => []) : []; /* swallow-ok: الرفع فشل (IndexedDB)؛ العمليات باقية بالجهاز وترتفع بالمحاولة الجاية */
        if (!online) {
          void refreshRoundQueue(stamp).catch(() => {
            /* swallow-ok: عدّ الطابور تعذّر؛ الرأس يتحدّث بالرفع الجاي */
          });
        }
        let told = false;
        for (const { op, at } of queued) {
          const result = op ? (uploaded.find((entry) => entry.opId === op.id)?.result ?? null) : null;
          // بلا عملية: مسحٌ لقيمة لم تُرسل قطّ حذف عمليتها (الطابور)، فلا شيء يُرسل والخانة كالخادم.
          const mapped: ChangeResult = op === null ? { kind: 'saved' } : result === null ? { kind: 'device' } : result.kind === 'saved' ? { kind: 'saved' } : { kind: 'failed', message: refusalText(result), refused: true };
          for (const index of at) {
            const group = eggGroups.get(index);
            if (!group || (mapped.kind !== 'saved' && mapped.kind !== 'device')) {
              results[index] = mapped;
              continue;
            }
            // خانة البيض بعد الكتابة كما تعرضها (الطبقات فوق 11 صارت كراتين) والبيض كلّه قبلها وبعدها: التراجع يعيده كلّه.
            const parts = group.after === null ? null : eggParts(group.after);
            const shown = parts === null ? null : signedPart(parts, cartonsPart(group.field) ? parts.cartons : parts.trays);
            results[index] = { ...mapped, eggs: { before: group.before, after: group.after }, shown };
          }
          // ما رُدّ يُقال بتنبيه كورقة الخانة (أوّله وحده: لصق كثير لا يغرق الشاشة بالتنبيهات، والباقي في خاناته).
          if (result !== null && result.kind !== 'saved' && !told) {
            told = true;
            resultToast(result, online);
          }
        }
        return results;
      } catch (failure) {
        const text = `${describeError(failure).title} ${describeError(failure).detail}`;
        return changes.map((_, index) => (results[index]?.kind === 'error' ? results[index] : { kind: 'failed', message: text }));
      } finally {
        onWritten();
      }
    },
    [stamp, sheet, balances, rowOf, flockId, online, onWritten, ops, saved],
  );

  return { cell, check, commit, label: gridLabel };
}

/**
 * تغيير يساوي ما تعرضه الخانة: لا يُكتب (الهلاكات الفارغة ليست صفراً: الصفر يُسجَّل). وأجزاء البيض يقرّرها cellWrite بالبيض كلّه (same)، لا بالجزء:
 * مسح خانة الطبقات بصفرها يشيل ما لا يكمل طبقة.
 */
function sameShown(change: CellChange, shown: Shown): boolean {
  if (change.field === 'dead') return shown.recorded && change.value === shown.dead;
  const part = partIndex(change.field);
  if (part !== null) return shown.recorded && change.value === (shown.deadParts?.[part] ?? 0);
  if (change.field === 'gas') return change.value === shown.gas;
  if (change.field === 'kerosene') return change.value === shown.kerosene;
  return false;
}

/** نصّ ما سيصير في تأكيد اللصق: العدد بفواصله، والفارغ «فارغة». */
function afterText(value: CellValue): string {
  if (typeof value === 'number') return fmtInt(value);
  return value === null || value.trim() === '' ? t('sheet.grid.empty', 'فارغة') : value.trim();
}

/** اسم عمود الجدول. */
function gridLabel(field: GridField): string {
  if (field === 'age') return t('sheet.col.age', 'العمر');
  if (field === 'date') return t('sheet.col.date', 'التاريخ');
  if (field === 'live') return t('sheet.col.live', 'العدد');
  if (field === 'feed') return t('sheet.col.feed', 'العلف (كغم)');
  return fieldLabel(field);
}

// ─── الورقة كما تُعرض: يوم الجهاز في نسخة قديمة، وما صُرف في هذه الجلسة (مراجعة «ع» أ) ─────────────────────────────────────

/** قراءة الورقة ورقمها في عدّاد الجلسة لحظة بدئها (farmCopy.nextTick)، وهل عُرضت من نسخة الجهاز (لم يُجبها الخادم: shownFromCopy لحظة وصولها). */
interface SheetRead {
  sheet: HallSheet;
  read: number;
  copy: boolean;
}

/** صفّ يومٍ بعد آخر صفّ في نسخة قديمة: العمر ورقم اليوم يكملان، ولا شيء مسجَّل ولا رقم يُحسب (العدد والرصيد فارغان). */
const blankDay = (last: SheetDay, n: number): SheetDay => ({
  on: addDays(last.on, n),
  age: last.age + n,
  dayNo: last.dayNo + n,
  dead: 0,
  culled: 0,
  dayVersion: null,
  note: null,
  gas: null,
  gasVersion: null,
  kerosene: null,
  deadParts: null,
  keroseneVersion: null,
  feedKg: null,
  carryInKg: null,
  feedBackKg: null,
  feed: [],
  eggsTotal: null,
  eggsCracked: null,
  eggsBroken: null,
  soldBirds: 0,
  soldNetKg: null,
  liveEnd: last.liveEnd,
  liveStart: null,
  eggsOut: null,
  eggsOutVersion: null,
  eggsBalance: null,
});

/** أشهر الورقة (0042) بعد تلك الصفوف: آخر شهر يمتدّ إليها، وشهرٌ جديد كما يرسل الخادم شهراً لا شيء فيه (مجاميعه صفر، والحيّ والرصيد كآخر ما قبله). */
function monthsAfter(months: SheetMonth[] | null, added: readonly SheetDay[], layer: boolean): SheetMonth[] | null {
  if (!months) return null;
  const out = [...months];
  for (const day of added) {
    const tail = out[out.length - 1];
    if (!tail) break;
    const month = day.on.slice(0, 7);
    if (tail.month === month) {
      out[out.length - 1] = { ...tail, to: day.on, days: tail.days + 1 };
    } else {
      const eggs = layer ? 0 : null;
      out.push({ month, from: day.on, to: day.on, days: 1, dead: 0, gas: 0, kerosene: 0, feedKg: 0n, liveStart: tail.liveEnd, liveEnd: tail.liveEnd, eggsTotal: eggs, eggsBroken: eggs, eggsOut: eggs, eggsBalanceStart: tail.eggsBalanceEnd, eggsBalanceEnd: tail.eggsBalanceEnd });
    }
  }
  return out;
}

/**
 * ورقةٌ من نسخة الجهاز قُرئت في يومٍ سبق يوم الجهاز (H1): «اليوم» فيها يوم الجهاز كالجولة (localDay)، وأيّام الوجبة القائمة بعد آخر صفّ في النسخة حتى يوم
 * الجهاز صفوفٌ فارغة تُكتب ككلّ يوم. كانت تأخذ يوم النسخة: علفُ هذا الصباح يُحفظ ويُصرف لأمس، وصفّ اليوم «لم يأتِ بعد». ولا يُسأل يوم الجهاز إلّا هنا:
 * قراءة الخادم يومُها يومُه (درس 2026-11-13)، وما يُكتب ليومٍ لم يأتِ عند الخادم يُردّ إلى رفّ المراجعة بجملته.
 */
export function deviceDaySheet(sheet: HallSheet, deviceDay: Day): HallSheet {
  if (deviceDay <= sheet.today) return sheet;
  const last = sheet.days[sheet.days.length - 1];
  if (sheet.flock.status === 'closed' || !last || deviceDay <= last.on) return { ...sheet, today: deviceDay };
  const added: SheetDay[] = [];
  for (let n = 1; addDays(last.on, n) <= deviceDay; n += 1) added.push(blankDay(last, n));
  return { ...sheet, today: deviceDay, through: deviceDay, days: [...sheet.days, ...added], months: monthsAfter(sheet.months, added, sheet.flock.kind === 'layer') };
}

/**
 * علفٌ صُرف في هذه الجلسة وحسمته قراءةٌ لورقته: فيها صرفه، أو من الخادم وبدأت بعد جوابه (فيها صرفه، أو أُلغي فلا يُعرض). للجلسة كلّها: الرجوع إلى الورقة من
 * نسخةٍ بعد إلغاءٍ لا يعيد ما أُلغي.
 */
const settledFed = new Set<string>();

/** يحسم بقراءةٍ ما صُرف لفوجها قبلها (لحظة وصولها، لا في الرسم). */
function settleFed(read: SheetRead, owner: string, flockId: string): void {
  const issued = new Set(read.sheet.days.flatMap((day) => day.feed.map((line) => line.issueId)));
  for (const save of fedStore.get()) {
    if (save.key === owner && save.flockId === flockId && (issued.has(save.id) || (!read.copy && save.mark < read.read))) settledFed.add(save.id);
  }
}

/**
 * الورقة وفوقها ما صُرف لها في هذه الجلسة ولم تحسمه قراءة (M1؛ كالجولة: farmCopy.withSaved): سطره في «ما أُرسل» ليومه بمستنده (بلا «ألغِ»: يُلغى من قراءةٍ
 * فيها)، وعلف اليوم كما قاله الخادم في جوابه والمجموع بفرقه، و«عندك» ناقصاً منه. كانت قراءةٌ بعد الرفع تتعذّر فتعرض نسخة الجهاز التي قبله، فلا يبقى للعلف
 * أثر (خرج من الطابور وليس في النسخة)، فيُكتب ثانيةً ويُصرف ثانيةً.
 */
export function withFed(sheet: HallSheet, fed: readonly FedSave[]): HallSheet {
  const issued = new Set(sheet.days.flatMap((day) => day.feed.map((line) => line.issueId)));
  const shown = fed.filter((save) => !issued.has(save.id)).sort((a, b) => a.mark - b.mark);
  if (shown.length === 0) return sheet;
  const days = [...sheet.days];
  const months = sheet.months ? [...sheet.months] : null;
  const onHand = new Map(sheet.feedItems.map((item) => [item.itemId, item.onHand]));
  let feedKg = sheet.totals.feedKg;
  for (const save of shown) {
    const have = onHand.get(save.itemId);
    if (have !== undefined) onHand.set(save.itemId, have > save.qty ? have - save.qty : 0n);
    const at = days.findIndex((day) => day.on === save.day);
    const day = days[at];
    if (!day) continue;
    const kg = save.dayKg ?? day.feedKg;
    const delta = (kg ?? 0n) - (day.feedKg ?? 0n);
    const line: SheetFeedLine = { issueId: save.id, docNo: save.docNo, itemId: save.itemId, itemName: save.itemName, qty: save.qty, unit: save.unit, issuedOn: save.issuedOn, canVoid: false };
    days[at] = { ...day, feedKg: kg, feed: [...day.feed, line] };
    feedKg += delta;
    const index = months ? months.findIndex((month) => month.from <= save.day && save.day <= month.to) : -1;
    const month = months?.[index];
    if (months && month) months[index] = { ...month, feedKg: month.feedKg + delta };
  }
  return { ...sheet, days, months, totals: { ...sheet.totals, feedKg }, feedItems: sheet.feedItems.map((item) => ({ ...item, onHand: onHand.get(item.itemId) ?? item.onHand })) };
}

/** الورقة كما تُعرض من قراءة: يوم الجهاز في نسخة قديمة (deviceDaySheet)، ثمّ ما صُرف لهذا الفوج في هذه الجلسة ولم تحسمه قراءة (withFed). */
function shownSheet(loaded: SheetRead, fed: readonly FedSave[], owner: string | null, flockId: string, deviceDay: Day): HallSheet {
  const sheet = loaded.copy ? deviceDaySheet(loaded.sheet, deviceDay) : loaded.sheet;
  return owner === null ? sheet : withFed(sheet, fed.filter((save) => save.key === owner && save.flockId === flockId && !settledFed.has(save.id)));
}

/** الورقة لفوج: القاعة من قراءة الحقول (للسابقة والتالية والبيع والتعديل) حين تُفتح من صفحة القاعة. */
function SheetScreen({ kind, flockId, nav, site, summary, onGone }: { kind: FlockKind; flockId: string; nav?: Nav; site?: SiteView; summary?: FlockSummary; onGone?: () => void }) {
  // رفعُ نافذة أخرى على الجهاز يصل الورقة (مراجعة 0036 R8؛ الاستماع هنا في حزمة القاعات لا في الرافع المحفوظ).
  useEffect(listenOtherWindows, []);
  const navigate = useNavigate();
  const online = useStore(onlineStore);
  const stamp = useStamp();
  const owner = stamp ? stampKey(stamp) : null;
  // القراءة ورقمها في عدّاد الجلسة، وهل عُرضت من نسخة الجهاز (shownFromCopy لحظة وصولها)، وما صُرف قبلها وحسمته (settleFed).
  const load = useCallback(async (): Promise<SheetRead> => {
    const read = nextTick();
    const answer = await loadHallSheet(flockId);
    const loaded: SheetRead = { sheet: answer, read, copy: owner !== null && shownFromCopy(owner, 'hall_sheet', hallSheetArgs(flockId)) };
    if (owner !== null) settleFed(loaded, owner, flockId);
    return loaded;
  }, [flockId, owner]);
  // كلّ رفعٍ من هذا الجهاز مسّ الفوج (من الورقة أو من الخلفية) يعيد قراءة الورقة؛ وما حُفظ يُعرض وتُبنى عليه النسخة حتى تصلها.
  const uploadMark = useUploadMark(flockId);
  const state = useLoad(load, String(uploadMark));
  const loaded = useKept(state.data);
  const [tick, setTick] = useState(0);
  const device = useDeviceOps(flockId, tick);
  const saved = useSavedEdits(flockId);
  // الورقة كما تُعرض (مراجعة «ع» أ): نسخة الجهاز من يومٍ سبق يوم الجهاز بيوم الجهاز، وفوقها ما صُرف في هذه الجلسة ولم تحسمه قراءة.
  const fed = useStore(fedStore);
  const deviceDay = localDay();
  const sheet = useMemo(() => (loaded ? shownSheet(loaded, fed, owner, flockId, deviceDay) : null), [loaded, fed, owner, flockId, deviceDay]);
  // علف الجهاز الذي صُرف (M2): معرّفه في سطور الورقة، أو في جوابٍ حُفظ في هذه الجلسة (بين الجواب وقراءة الطابور بعده) — فلا يُعرض «على الجهاز» ولا يُنقص
  // من «عندك» ثانيةً. كانت عمليةٌ ضاع جوابها وصُرفت تُعدّ مرّتين حتى رفعٍ تالٍ، فيُقفل «أرسل» بـ«أكثر ممّا عندك» والرصيد يكفي.
  const issued = useMemo(
    () => new Set([...(sheet?.days ?? []).flatMap((day) => day.feed.map((line) => line.issueId)), ...fed.filter((save) => save.key === owner).map((save) => save.id)]),
    [sheet, fed, owner],
  );
  const deviceOps = useMemo(() => device.ops.filter((op) => !(isFeedOp(op) && issued.has(op.payload.issueId))), [device.ops, issued]);
  const deviceFeed = useMemo(() => device.feed.filter((op) => !issued.has(op.payload.issueId)), [device.feed, issued]);
  // أوراق الأشهر للبيّاض (0042): الشهر المختار، وإلّا شهر يوم الخادم؛ والصفوف المعروضة أيّامه وقبلها سطر «رصيد سابق». والرصيد كما يُرى مرّة للورقة.
  const [monthPick, setMonthPick] = useState<string | null>(null);
  const months = useMemo(() => (sheet ? sheetMonths(sheet) : null), [sheet]);
  const month = sheet && months ? pickMonth(months, monthPick, sheet.today) : null;
  const rows = useMemo(() => (sheet ? sheetRows(sheet, month) : []), [sheet, month]);
  const balances = useMemo(() => (sheet && eggsReady(sheet) ? balancesOf(sheet, deviceOps, saved) : null), [sheet, deviceOps, saved]);
  const [editing, setEditing] = useState<{ on: Day; field: CellField; submit: SheetSubmit } | null>(null);
  const [feeding, setFeeding] = useState<Day | null>(null);
  const [weighing, setWeighing] = useState(false);
  // نافذة «عدّل الوجبة» بلقطة الفوج لحظة فتحها (نسخته التي رآها المستخدم)، لا بقراءة الحقل التي تأتي بعدها.
  const [editingFlock, setEditingFlock] = useState<FlockSummary | null>(null);
  const base = farmPath(kind);
  const here = sheet ? hallPath(kind, sheet.flock.hallId) : base;
  const changed = () => {
    setTick((n) => n + 1);
    if (online) state.retry();
  };
  // علفٌ حُفظ على الجهاز أو حُذف منه (المرحلة ٣ «ع»): الطابور يُقرأ من جديد، والورقة كما هي.
  const deviceChanged = () => setTick((n) => n + 1);
  // الجدول كإكسل: ما كتبه يُقرأ من الطابور بعده (والورقة تُقرأ من جديد مع نتيجة الرفع، useUploadMark).
  const written = useCallback(() => setTick((n) => n + 1), []);
  const cells = useSheetCells(sheet, rows, balances, flockId, deviceOps, saved, online, written);
  // خانة في سطر «رصيد سابق» يومها قبل التسكين: من الصفوف المعروضة أوّلاً.
  const editDay = editing && sheet ? (rows.find((day) => day.on === editing.on) ?? sheet.days.find((day) => day.on === editing.on) ?? null) : null;
  const feedDay = feeding && sheet ? (sheet.days.find((day) => day.on === feeding) ?? null) : null;
  const todayRow = sheet ? (sheet.days.find((day) => day.on === sheet.today) ?? null) : null;
  const active = sheet?.flock.status === 'active';
  const ageToday = sheet && sheet.today >= sheet.flock.placedOn ? (todayRow?.age ?? null) : null;
  // كلّ مركون يُعدّ مرّة: نسخته على هذا الجهاز تُطابَق بمركون الخادم.
  const parked = sheet ? parkedOnce(sheet.rejects, device.review) : null;

  return (
    <div className="flex flex-col gap-4" data-action="hall-sheet">
      <HallTop kind={kind} nav={nav} />
      <header className="flex flex-col gap-1">
        {/* عنوان الصفحة اسم القاعة، و«هلاكات قاعة (7)» شريط عنوان الجدول الملوّن تحته (عقد 0036 S1): لا يتكرّر العنوان نفسه مرّتين. */}
        <h1 className="text-2xl font-semibold" data-action="sheet-title">
          {sheet ? hallLabel(sheet.flock.hallName) : farmTitle(kind)}
        </h1>
        {sheet ? (
          <p className="text-ink-muted" data-action="sheet-batch">
            {t('sheet.batch', 'وجبة {day}', { day: fmtDay(sheet.flock.placedOn) })}
            {' · '}
            {sheet.flock.siteName}
            {sheet.flock.status === 'closed' && sheet.flock.closedOn ? ` · ${t('sheet.closed_on', 'أُغلقت يوم {day}', { day: fmtDay(sheet.flock.closedOn) })}` : ageToday !== null ? ` · ${t('sheet.age_today', 'العمر اليوم {n}', { n: fmtInt(ageToday) })}` : ''}
          </p>
        ) : null}
      </header>
      {state.error instanceof NotConnectedError ? (
        <Notice tone="info" title={describeError(state.error).title} />
      ) : state.error && !sheet ? (
        <LoadFailed what={t('sheet.what', 'ورقة القاعة')} error={state.error} onRetry={state.retry} />
      ) : state.error ? (
        <Notice tone="warning" title={t('hall.reread_failed', 'تعذّرت قراءة القاعة من جديد؛ المعروض آخر ما قُرئ.')}>
          <Button size="sm" variant="secondary" onClick={state.retry} data-action="hall-reread">
            {t('common.retry', 'أعد المحاولة')}
          </Button>
        </Notice>
      ) : null}
      {sheet ? (
        <>
          <nav className="grid grid-cols-3 gap-2" aria-label={t('hall.actions', 'أفعال القاعة')} data-action="sheet-actions">
            {active && todayRow ? (
              <button type="button" onClick={() => setFeeding(todayRow.on)} className={ACTION_CLASS} data-action="sheet-feed">
                {t('sheet.act.feed', 'أرسل علفاً')}
              </button>
            ) : null}
            {active ? (
              <Link to={newTicketPath(site?.id ?? null, sheet.flock.hallId, here)} className={ACTION_CLASS} data-action="sheet-sell">
                {t('sheet.act.sell', 'بيع')}
              </Link>
            ) : null}
            <Link to={`/halls/report/${sheet.flock.id}?${new URLSearchParams({ back: here }).toString()}`} className={ACTION_CLASS} data-action="sheet-report">
              {t('sheet.act.report', 'التقرير')}
            </Link>
            {active && summary && site?.canManage ? (
              <button type="button" onClick={() => setEditingFlock(summary)} className={ACTION_CLASS} data-action="sheet-edit">
                {t('sheet.act.edit', 'عدّل الوجبة')}
              </button>
            ) : null}
            {active ? (
              <Link to={`/halls/close/${sheet.flock.id}?${new URLSearchParams({ back: here }).toString()}`} className={ACTION_CLASS} data-action="sheet-close">
                {t('sheet.act.close', 'أغلق الوجبة')}
              </Link>
            ) : sheet.flock.status === 'closed' ? (
              <Link to={`/halls/cycle/${sheet.flock.id}?${new URLSearchParams({ back: here, act: 'reopen' }).toString()}`} className={ACTION_CLASS} data-action="sheet-reopen">
                {t('sheet.act.reopen', 'أعِد فتحها')}
              </Link>
            ) : null}
          </nav>
          {active ? null : (
            <p className="text-sm text-ink-muted" data-action="sheet-read-only">
              {t('sheet.read_only', 'الوجبة مغلقة: الورقة للقراءة فقط. «أعِد فتحها» لتعديلها.')}
            </p>
          )}
          <p className="text-sm text-ink-muted" data-action="sheet-line">
            {t('sheet.line', 'الداخل {placed} · الهلاكات {dead} · الباقي {live}', { placed: fmtInt(sheet.summary.placed), dead: fmtInt(sheet.summary.dead), live: fmtInt(sheet.summary.live) })}
          </p>
          {/* الجدول أوّل الشاشة بالهاتف: ما يحتاج قراراً جملةٌ قصيرة هنا وتفصيله تحت الجدول. */}
          {parked && parked.rejects.length + parked.deviceOnly.length > 0 ? (
            <p className="text-sm font-semibold text-warn-800 dark:text-warn-200" data-action="sheet-attention">
              {t('sheet.attention', 'لم يُحفظ من الأجهزة: {n}، وتفصيله تحت الجدول.', { n: fmtInt(parked.rejects.length + parked.deviceOnly.length) })}
            </p>
          ) : null}
          {months && month ? (
            <div className="flex flex-col gap-2" data-action="sheet-month-bar">
              <MonthTabs months={months} value={month.month} onChange={setMonthPick} label={t('sheet.months', 'أشهر الورقة')} />
              <Link
                to={`/halls/month/${sheet.flock.id}?${new URLSearchParams({ month: month.month, back: here }).toString()}`}
                className={`${LINK_CLASS} inline-flex h-11 items-center`}
                data-action="sheet-month-report"
              >
                {t('sheet.month.report', 'تقرير شهر {month}', { month: monthText(month.month) })}
              </Link>
            </div>
          ) : null}
          {/* الرصيد السالب (0042) جملةٌ تقول ما يُراجَع، لا رقمٌ أحمر وحده. */}
          {balances?.firstNegative ? (
            <p className="text-sm font-semibold text-danger-700 dark:text-danger-300" data-action="sheet-eggs-negative">
              {t('sheet.eggs.negative', 'رصيد البيض سالب من يوم {day}: راجع الرصيد السابق، أو التسويق في «الحسابات» حتى ذلك اليوم.', { day: fmtDay(balances.firstNegative) })}
            </p>
          ) : null}
          <SheetGrid
            title={tableTitle(sheet, month)}
            days={rows}
            fields={sheetFields(sheet.flock.kind === 'layer', sheet.sections?.length ?? 0)}
            today={sheet.today}
            canEdit={sheet.canWrite}
            online={online}
            cell={cells.cell}
            label={cells.label}
            check={cells.check}
            commit={cells.commit}
            openSheet={(day, field, submit) => setEditing({ on: day.on, field, submit })}
            openFeed={(day) => setFeeding(day.on)}
          >
            {(view) => <SheetTable sheet={sheet} rows={rows} month={month} balances={balances} ops={deviceOps} saved={saved} view={view} />}
          </SheetGrid>
          <RejectsBanner rejects={parked?.rejects ?? []} canWrite={sheet.canWrite} onChanged={changed} />
          {parked && parked.deviceOnly.length > 0 ? (
            <Notice tone="warning" title={t('sheet.review', 'على هذا الجهاز تعديلات لهذه القاعة لم تُحفظ: {n}.', { n: fmtInt(parked.deviceOnly.length) })}>
              <Link to={`${base}/round`} className={LINK_CLASS} data-action="sheet-review">
                {t('sheet.review.go', 'راجعها في «جولات تحتاج مراجعة»')}
              </Link>
            </Notice>
          ) : null}
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1" data-action="sheet-more">
            {active && kind === 'broiler' ? (
              <button type="button" onClick={() => setWeighing(true)} className={`${LINK_CLASS} inline-flex h-11 items-center`} data-action="weight-open">
                {t('hall.weight.open', 'وزن عيّنة')}
              </button>
            ) : null}
            <Link to={`/halls/calendar/${sheet.flock.id}`} className={`${LINK_CLASS} inline-flex h-11 items-center`} data-action="flock-calendar">
              {t('hall.calendar', 'التقويم واللقاحات')}
            </Link>
            {active ? (
              <Link to={givePath(sheet.flock.id, here)} className={`${LINK_CLASS} inline-flex h-11 items-center`} data-action="flock-give">
                {t('sheet.give', 'أضف دواءً أو لقاحاً')}
              </Link>
            ) : null}
          </div>
          {/* تذاكر الوزن وفرق العدّ وحال الإغلاق (0028) أسفل الورقة، بعيداً عن الاستعمال اليوميّ. */}
          <FlockCard flock={{ id: sheet.flock.id, hallId: sheet.flock.hallId, kind: sheet.flock.kind, siteId: site?.id ?? '' }} onChanged={changed} />
        </>
      ) : state.loading ? (
        <p role="status" className="text-sm text-ink-muted" data-action="sheet-loading">
          {t('page.loading', 'جارٍ الفتح…')}
        </p>
      ) : null}
      {editing && sheet && editDay ? (
        <CellSheet
          key={`${editing.on}:${editing.field}`}
          day={editDay}
          field={editing.field}
          shown={shownOf(editDay, deviceOps, saved)}
          opening={carryOf(editDay) === 'opening' ? (balances?.opening ?? null) : null}
          submit={editing.submit}
          onClose={() => setEditing(null)}
          // الورقة تُقرأ من جديد مع نتيجة الرفع (useUploadMark)، وعمليات الجهاز الآن؛ وبلا اتصال لا شيء يُقرأ.
          onSaved={() => {
            setEditing(null);
            setTick((n) => n + 1);
          }}
        />
      ) : null}
      {feeding && sheet && feedDay ? <FeedSheet key={feeding} sheet={sheet} day={feedDay} device={deviceFeed} onClose={() => setFeeding(null)} onChanged={changed} onQueued={deviceChanged} /> : null}
      {weighing && sheet ? (
        <WeightDialog
          sheet={sheet}
          onClose={() => setWeighing(false)}
          onSaved={() => {
            setWeighing(false);
            changed();
          }}
        />
      ) : null}
      {editingFlock && sheet ? (
        <FlockEditDialog
          hallName={hallLabel(sheet.flock.hallName)}
          flock={editingFlock}
          onClose={() => setEditingFlock(null)}
          onSaved={() => {
            setEditingFlock(null);
            if (onGone) onGone();
            state.retry();
          }}
          // الفوج لم يعد موجوداً: صفحة القاعة تقرأ الحقل من جديد فتظهر فارغة؛ وشاشة الفوج بعينه ترجع إلى الحقل.
          onDeleted={() => {
            setEditingFlock(null);
            if (onGone) onGone();
            else navigate(base, { replace: true });
          }}
          onStale={() => {
            if (onGone) onGone();
            state.retry();
          }}
        />
      ) : null}
    </div>
  );
}

/** أعلى الصفحة: الرجوع إلى الحقل، والقاعة السابقة والتالية في الحقل نفسه (العامل يمرّ على القاعات واحدة بعد واحدة). */
function HallTop({ kind, nav }: { kind: FlockKind; nav?: Nav }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2">
      <Link to={farmPath(kind)} className={`${LINK_CLASS} inline-flex h-11 items-center gap-1`} data-action="hall-back">
        <ChevronRight aria-hidden="true" className="size-4" />
        {farmTitle(kind)}
      </Link>
      {nav ? (
        <div className="flex items-center gap-3">
          {nav.prev ? (
            <Link to={hallPath(kind, nav.prev.id)} className={`${LINK_CLASS} inline-flex h-11 items-center gap-1`} data-action="hall-prev">
              <ChevronRight aria-hidden="true" className="size-4" />
              {hallLabel(nav.prev.name)}
            </Link>
          ) : null}
          {nav.next ? (
            <Link to={hallPath(kind, nav.next.id)} className={`${LINK_CLASS} inline-flex h-11 items-center gap-1`} data-action="hall-next">
              {hallLabel(nav.next.name)}
              <ChevronLeft aria-hidden="true" className="size-4" />
            </Link>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

/** القاعة بلا فوج قائم: تقول ذلك، وللمدير «افتح فوجاً» و«عدّل القاعة»، ولكلّ من يراها دوراتها السابقة. */
function EmptyHall({ kind, site, hall, nav, onChanged }: { kind: FlockKind; site: SiteView; hall: HallView; nav: Nav; onChanged: () => void }) {
  const [dialog, setDialog] = useState<'open' | 'edit' | null>(null);
  const navigate = useNavigate();
  const here = hallPath(kind, hall.id);
  return (
    <div className="flex flex-col gap-4">
      <HallTop kind={kind} nav={nav} />
      <header className="flex flex-col gap-1">
        <h1 className="text-2xl font-semibold" data-action="sheet-title">
          {hallLabel(hall.name)}
        </h1>
        <p className="text-ink-muted">{site.name}</p>
      </header>
      <section className={CARD_CLASS} data-action="hall-empty">
        <h2 className="text-lg font-semibold">{t('hall.empty.title', 'القاعة فارغة: لا فوج قائم فيها.')}</h2>
        <div className="flex flex-wrap items-center gap-3">
          {site.canManage ? (
            <Button onClick={() => setDialog('open')} data-action="flock-open">
              {t('farm.flock.open', 'افتح فوجاً')}
            </Button>
          ) : null}
          {site.canManage ? (
            <Button variant="secondary" onClick={() => setDialog('edit')} data-action="hall-edit">
              {t('farm.hall.edit', 'عدّل القاعة')}
            </Button>
          ) : null}
          <Link to={`/halls/cycles?${new URLSearchParams({ back: here }).toString()}`} className={LINK_CLASS} data-action="hall-cycles">
            {t('hall.cycles', 'الدورات السابقة')}
          </Link>
        </div>
      </section>
      {dialog === 'open' ? (
        <OpenFlockDialog
          hall={hall}
          onClose={() => setDialog(null)}
          onOpened={() => {
            setDialog(null);
            onChanged();
          }}
        />
      ) : null}
      {dialog === 'edit' ? (
        <HallDialog
          site={site}
          hall={hall}
          onClose={() => setDialog(null)}
          onSaved={() => {
            setDialog(null);
            onChanged();
          }}
          onChanged={onChanged}
          // «احذف القاعة» من «عدّل القاعة» (0039): لا صفحة لقاعة محذوفة، فالرجوع إلى الحقل (بلا رجوع إليها بزرّ الرجوع) بدل «غير موجودة».
          onDeleted={() => {
            setDialog(null);
            navigate(farmPath(kind), { replace: true });
          }}
          onStale={onChanged}
        />
      ) : null}
    </div>
  );
}

/**
 * صفحة القاعة (/hall/:id): القاعة من قراءة الحقول (محفوظة بالجهاز للفتح بلا نت)، بترتيب الحقل نفسه للسابقة والتالية، ثمّ ورقة فوجها القائم أو
 * حالها فارغة.
 */
export function HallPage({ kind }: { kind: FlockKind }) {
  const { id = '' } = useParams();
  const stamp = useStamp();
  const userId = stamp?.userId ?? null;
  const orgId = stamp?.orgId ?? null;
  const displayName = stamp?.displayName ?? '';
  // قراءة الحقول لهذه الصفحة وحدها، لا مع كلّ رفع جولات: رفع قاعة أخرى في الخلفية كان يطوي الصفحة ونوافذها؛ وآخر قراءة تبقى أثناء القراءة من جديد.
  const load = useCallback(() => loadOverviewKept(userId && orgId ? { userId, orgId, displayName } : null), [userId, orgId, displayName]);
  const state = useLoad(load);
  const kept = useKept(state.data);
  const sites = (kept?.overview.sites ?? []).filter((site) => site.kind === kind);
  // بترتيب الحقل نفسه كما يرسله الخادم (0041: ترتيب المستخدم، وما لم يُرتَّب بأرقام الأسماء)، كجدول الحقل والجولة.
  const ordered = sites.flatMap((site) => site.halls.map((hall) => ({ site, hall })));
  const found = ordered.find((entry) => entry.hall.id === id);
  if (state.error && !kept) {
    return state.error instanceof NotConnectedError ? <Notice tone="info" title={describeError(state.error).title} /> : <LoadFailed what={t('hall.what', 'القاعة')} error={state.error} onRetry={state.retry} />;
  }
  if (!kept) return null;
  if (!found) {
    return (
      <div className="flex flex-col gap-4">
        <HallTop kind={kind} />
        <Notice tone="info" title={t('hall.not_found', 'هذه القاعة غير موجودة أو مؤرشفة.')} />
      </div>
    );
  }
  const { site, hall } = found;
  // السابقة والتالية في الحقل نفسه: آخر قاعة في حقل لا تقفز إلى «قاعة 1» في حقل آخر.
  const inSite = ordered.filter((entry) => entry.site.id === site.id);
  const at = inSite.findIndex((entry) => entry.hall.id === hall.id);
  const nav: Nav = { prev: inSite[at - 1]?.hall ?? null, next: inSite[at + 1]?.hall ?? null };
  // المفتاح بالقاعة والفوج: الانتقال لقاعة أخرى يبدأ صفحتها من أوّلها (نوافذها وقراءتها).
  return hall.flock ? (
    <SheetScreen key={`${hall.id}:${hall.flock.id}`} kind={kind} flockId={hall.flock.id} nav={nav} site={site} summary={hall.flock} onGone={state.retry} />
  ) : (
    <EmptyHall key={hall.id} kind={kind} site={site} hall={hall} nav={nav} onChanged={state.retry} />
  );
}

/** /flock/:id: الوجبة بعينها (المغلقة من تقاريرها والروابط القديمة)، بالورقة نفسها بلا السابقة والتالية. */
export default function FlockPage({ kind }: { kind: FlockKind }) {
  const { id = '' } = useParams();
  return <SheetScreen key={id} kind={kind} flockId={id} />;
}
