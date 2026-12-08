import { patchKept, rememberFed } from '../farmCopy';
import { publishCounts, publishRun, stampKey, type RoundResult } from '../roundUploads';
import { flush, openOutbox, summarize } from './queue';
import type { Stamp, Transport } from './types';
import { roundChannel } from './windows';

// الرافع الواحد لجولات الجهاز (FOUNDATION ٢١٧–٢١٩): القشرة (عند الدخول، ورجوع الاتصال، ورجوع التبويب) وشاشة الجولة (الحفظ و«أرسل
// الآن») يمرّون منه، فرفع واحد بالمرّة لكل (مستخدم، منشأة) ونتيجة كل عملية تنتشر لكل الشاشات (roundQueueStore)، مو للي طلب الرفع
// بس: رفعان بنفس الوقت كانوا يتقاسمون العمليات، فشاشة الجولة ما تعرف نتيجة عملية رفعها غيرها.
//
// والنتائج لكلّ نوافذ الجهاز (مراجعة 0036 R8): كلّ رفع يُعلن نتائجه على قناة النوافذ (windows.ts)، وورقة القاعة في النوافذ الأخرى تستمع لها (lib/roundWindows.ts،
// في حزمة القاعات الكسولة) فتبني تعديلها التالي على نسخة ما حُفظ.

/** يعدّ طابور الداخل وغيره بهذا الجهاز وينشره؛ يرجّع عدد عمليات الداخل. */
export async function refreshQueue(stamp: Stamp): Promise<number> {
  const summary = await summarize(await openOutbox(), stamp);
  publishCounts(stampKey(stamp), summary);
  return summary.mine;
}

/** ورقة كلّ قاعة حُفظ لها علف من الطابور تُقرأ من جديد في الخلفية (المرحلة ٣ «ع»)، واحدةً بعد واحدة؛ وفشل قراءةٍ لا يوقف التي بعدها. */
async function rereadSheets(transport: Transport, flocks: readonly string[]): Promise<void> {
  for (const flockId of flocks) {
    try {
      await transport.reread?.(flockId);
    } catch { // swallow-ok: قراءة الورقة في الخلفية تعذّرت؛ تُقرأ حين تُفتح
      continue;
    }
  }
}

async function run(stamp: Stamp, loadTransport: () => Promise<Transport>): Promise<RoundResult[]> {
  const results: RoundResult[] = [];
  let loaded: Transport | null = null;
  try {
    // الناقل (repo/flocks) ما يتحمّل إلا وبالجهاز جولات للداخل.
    if ((await refreshQueue(stamp)) === 0) return results;
    const transport = await loadTransport();
    loaded = transport;
    await flush(await openOutbox(), stamp, {
      ...transport,
      send: async (op) => {
        const result = await transport.send(op);
        results.push({ flockId: op.flockId, day: op.day, opId: op.id, fn: op.fn, payload: op.payload, result });
        // علف حُفظ من الطابور (المرحلة ٣ «ع»): يُحفظ لهذه الجلسة لحظة جوابه كالإرسال المباشر، فتعرضه الجولة ونسخة الجهاز حتى تصل قراءة بعده.
        if (op.fn === 'send_flock_feed' && result.kind === 'saved' && result.feed) rememberFed(result.feed, stampKey(stamp), op.flockId);
        return result;
      },
    });
  } finally {
    publishRun(stampKey(stamp), results);
    if (results.length > 0) {
      try {
        roundChannel()?.postMessage({ stamp: { userId: stamp.userId, orgId: stamp.orgId, displayName: stamp.displayName }, results });
      } catch {
        /* swallow-ok: نتيجة لا تُنسخ إلى نافذة أخرى (DataCloneError)؛ تلك تقرأ الطابور بعد رفعها التالي كما كانت */
      }
    }
    // نسخة الجهاز بما حُفظ (مراجعة 0036 R2c): فتح التطبيق بلا نت بعد رفعٍ لم تصل قراءة بعده يعرضه، لا ما قبله.
    if (results.some((entry) => entry.result.kind === 'saved')) {
      void patchKept(stamp).catch(() => {
        /* swallow-ok: نسخة الجهاز للفتح بلا نت؛ القراءة التالية تكتبها من الخادم */
      });
    }
    // وورقة كلّ قاعة صُرف لها علف من الطابور تُقرأ من جديد في الخلفية، فتتحدّث نسختها على الجهاز (المرحلة ٣ «ع»).
    const fedFlocks = [...new Set(results.filter((entry) => entry.fn === 'send_flock_feed' && entry.result.kind === 'saved').map((entry) => entry.flockId))];
    if (loaded && fedFlocks.length > 0) void rereadSheets(loaded, fedFlocks);
    await refreshQueue(stamp).catch(() => {
      /* swallow-ok: العدّ بعد الرفع تعذّر (IndexedDB)؛ الرأس يبقى على آخر عدّ لحد الرفع الجاي */
    });
  }
  return results;
}

interface Slot {
  current: Promise<RoundResult[]> | null;
  next: Promise<RoundResult[]> | null;
}

const slots = new Map<string, Slot>();

/**
 * رفع واحد بالمرّة لكل (مستخدم، منشأة). طلب أثناء رفع ينتظره ثم يرفع مرّة ثانية (عملية انحفظت بعد ما خلص المسك تلحق)، والطلبات
 * أثناء الانتظار تشترك بنفس الرفع الثاني؛ والنتيجة نتائج الرفعين، حتى اللي طلب يلقى نتيجة عمليته وين ما ارتفعت.
 */
export function uploadQueue(stamp: Stamp, loadTransport: () => Promise<Transport>): Promise<RoundResult[]> {
  const key = stampKey(stamp);
  const slot = slots.get(key) ?? { current: null, next: null };
  slots.set(key, slot);
  const start = (): Promise<RoundResult[]> => {
    const running = run(stamp, loadTransport).finally(() => {
      if (slot.current === running) slot.current = null;
    });
    slot.current = running;
    return running;
  };
  if (!slot.current) return start();
  if (!slot.next) {
    const earlier = slot.current.catch((): RoundResult[] => []); /* swallow-ok: خطأ الرفع الجاري يوصل لطالبه؛ الرفع الثاني يمشي بعده بكل الأحوال */
    slot.next = earlier.then(async (first) => {
      slot.next = null;
      return [...first, ...(await start())];
    });
  }
  return slot.next;
}
