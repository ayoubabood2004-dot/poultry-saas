import { NetworkError, UnknownOutcomeError } from '../errors';
import { t } from '../i18n';
import { barUser, keptStamp, onRelease, sameOwner, warmly, type KeptStamp, type Run } from '../keptOwner';
import { copiesDatabase, dropCopies, findCopy, putCopy, type Copy } from '../keptStore';
import { createStore } from '../store';
import { call, classifyPostgrest, type Answer } from './core';
import { KEPT_READERS } from './keptLists';

// نسخ القراءة على الجهاز (المرحلة ٣ «ن»، كلمة المالك 2026-12-05: «كلّ الصفحات تنفتح بآخر ما قُرئ»). كلّ قراءة ناجحة من قرّاء KEPT_READERS (call)
// ومن قراءات الجداول التي تمرّر { name, args } لـsend تُحفظ خاماً كما وصلت، باسم صاحبها (المستخدم:المنشأة). بلا اتصال تُعرض النسخة فوراً، وانقطاعٌ أثناء
// القراءة يعرضها كذلك، والرفض والهويّة لا يعرضان نسخة أبداً. والقراءة التي يُبنى عليها حكمُ كتابة (freshly) لا تُعرض فيها نسخة.
// الحزمة كسولة: core يستوردها بـimport() لحظة أوّل قراءة لصاحب، فلا يكبر الإقلاع ولا مسار الجلسة بقوائمها ولا بقاعدتها. والقاعدة المحلّية نفسها
// (IndexedDB «poultry-reads») في lib/keptStore خارج repo: قاعدة الجهاز لا قاعدة المنشأة، وrepo لا يحذف أبداً (E52).

export { LIMITS } from '../keptStore';

/** لم تُقرأ هذه القراءة على هذا الجهاز والاتصال قائم: لا نسخة تُعرض. صنفٌ من NetworkError فكلّ شاشة تعامله كما تعامل الانقطاع. */
export class NoCopyError extends NetworkError {
  constructor() {
    super('no_copy');
    this.name = 'NoCopyError';
    this.read = t('kept.no_copy', 'لم تُقرأ هذه الصفحة على هذا الجهاز قبل انقطاع الاتصال؛ افتحها مرّةً والاتصال قائم لتبقى نسختها عليه.');
  }
}

const READERS = new Set(KEPT_READERS);

/** قارئٌ يُنسخ (call). */
export const isKept = (name: string): boolean => READERS.has(name);

/** JSON بخانات مرتّبة: المعاملات نفسها بترتيب آخر مفتاحٌ واحد. undefined كـJSON.stringify (يُسقط من الكائن، وnull في المصفوفة). */
export function stableStringify(value: unknown): string {
  if (value === undefined || value === null) return 'null';
  if (Array.isArray(value)) return `[${value.map((item) => (item === undefined ? 'null' : stableStringify(item))).join(',')}]`;
  if (typeof value === 'object') {
    const entries = Object.entries(value as Record<string, unknown>)
      .filter(([, item]) => item !== undefined)
      .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
    return `{${entries.map(([key, item]) => `${JSON.stringify(key)}:${stableStringify(item)}`).join(',')}}`;
  }
  return JSON.stringify(value);
}

/** المفتاح: الصاحب والاسم والمعاملات؛ فقراءة يوم الخادم بـnull مفتاحها ثابت عبر الأيّام (درس 2026-11-13). */
export const keyOf = (owner: string, name: string, args: unknown): string => `${owner}|${name}|${stableStringify(args)}`;

// ─── الحفظ والمسح ────────────────────────────────────────────────────────────────────────────────────────────────────

/**
 * يحفظ النسخة إن بقي الصاحب والحقبة كما كانا لحظة بدء القراءة (keptStore يحذف الأقدم فوق الحدّ في المعاملة نفسها). الفحص وفتح المعاملة في اللحظة
 * نفسها: مسحٌ (purgeKept) يمنع ثمّ يفتح معاملته، فإمّا يمسح هذه بعدها وإمّا لا تُكتب. فشل الحفظ صامت: القراءة نفسها نجحت. at: لحظة بدء الطلب لا وصول
 * جوابه (مراجعة «ن» N5): جوابٌ متأخّر لطلبٍ بدأ قبل نسخةٍ محفوظة لا يكتب فوقها (keptStore putCopy) ولا يأخذ وقتاً أحدث منها.
 */
function save(db: IDBDatabase, stamp: KeptStamp, key: string, name: string, json: unknown, at: number): void {
  let size: number;
  try {
    size = JSON.stringify(json)?.length ?? 0;
  } catch {
    return; // swallow-ok: جوابٌ لا يصير نصّاً لا يُنسخ، والقراءة نفسها عُرضت
  }
  if (!sameOwner(stamp)) return;
  const copy: Copy = { key, owner: stamp.owner, name, at, size, json };
  putCopy(db, copy);
}

/** يمسح كلّ نسخ المستخدم في كلّ منشآته (الخروج وكلّ طريق ينسى فيه الجهاز هويّته)، ويمنع ما بدأ من قراءاته من أن يُحفظ بعده. */
export async function purgeKept(userId: string): Promise<void> {
  barUser(userId);
  const state = shownStore.get();
  if (state.shown.some((entry) => entry.key.startsWith(`${userId}:`))) shownStore.set({ ...state, shown: state.shown.filter((entry) => !entry.key.startsWith(`${userId}:`)) });
  const db = await copiesDatabase();
  if (db) await dropCopies(db, userId);
}

// ─── ما عُرض في هذه الصفحة من نسخة ─────────────────────────────────────────────────────────────────────────────────

/**
 * نسخة عُرضت: مفتاحها ووقت قراءتها والصفحة (location.pathname) وقت قراءتها؛ وcut: عُرضت والجهاز متّصل (تعذّر الخادم أو انقطع الجواب، كإشارة
 * ضعيفة في الحقل)، فالشريط لا يقول «عاد الاتصال» عن اتصالٍ لم ينقطع. وrun: محاولة useLoad التي رسمتها (مراجعة «ن» N2، keptOwner): تسقط حين لا يرسمها
 * قارئها (وصل له جوابٌ بعدها، أو فشلت أو تُركت قبل أن تصل، أو زال)؛ وnull لقراءةٍ بدأت خارج useLoad أو بعد أوّل انتظار في load()، فتبقى للزيارة
 * (قاعدة المسار) أو حتى تُقرأ من الخادم في الزيارة نفسها. فلا يُخفى الشريط ونسخةٌ مرسومة (أسوأ من إظهاره بلا حاجة)، ولا تصير الاستعلامات حدّ زيارة
 * (تبويبٌ أو ?done=1 أو ?back= لا يُعيد القراءة).
 */
export interface Shown {
  key: string;
  at: number;
  path: string;
  cut: boolean;
  run: Run | null;
}

interface ShownState {
  path: string;
  /** يزيد بكلّ دخول إلى صفحة (وبـ«اقرأ الصفحة من جديد»): ما عُرض في زيارة سابقة لا يُنسب إلى هذه. */
  visit: number;
  shown: readonly Shown[];
}

export const shownStore = createStore<ShownState>({ path: '', visit: 0, shown: [] });

/** يُسقط من المعروض ما يطابق (keep: يبقى). */
function drop(keep: (entry: Shown) => boolean): void {
  const state = shownStore.get();
  const shown = state.shown.filter(keep);
  if (shown.length !== state.shown.length) shownStore.set({ ...state, shown });
}

// useLoad يُسقط ما رسمته محاولاته حين لا يرسمها (keptOwner released).
onRelease((match) => drop((entry) => entry.run === null || !match(entry.run)));

const here = (): string => (typeof location === 'undefined' ? '' : location.pathname);

/** الصفحة الحاليّة (من القراءة لحظة بدئها، ومن الشريط مع كلّ تنقّل): مسارٌ آخر زيارةٌ جديدة. */
export function enter(path: string): number {
  const state = shownStore.get();
  if (state.path === path) return state.visit;
  shownStore.set({ path, visit: state.visit + 1, shown: [] });
  return state.visit + 1;
}

/** «اقرأ الصفحة من جديد»: زيارة جديدة للصفحة نفسها، وما يُعرض بعدها من نسخة يُسجَّل لها. */
export function newVisit(): void {
  const state = shownStore.get();
  shownStore.set({ path: state.path, visit: state.visit + 1, shown: [] });
}

function show(key: string, at: number, visit: number, run: Run | null): void {
  const state = shownStore.get();
  if (state.visit !== visit || run?.dead) return;
  shownStore.set({ ...state, shown: [...state.shown.filter((entry) => entry.key !== key || entry.run !== run), { key, at, path: state.path, cut: !offline(), run }] });
}

/**
 * قراءة ناجحة للمفتاح نفسه تُسقط ما عرضته زيارتها أو قارئها وحده (مراجعة «ن» N3): نسخته من قارئها (محاولاتٌ قبلها، وتُسقط بقيّة نسخه حين يصل الجواب،
 * useLoad)، وما عُرض منه بلا محاولة في زيارتها. لا ما عرضه قارئٌ آخر ما زال يرسمه، ولا ما عُرض في زيارة بعدها. ومحاولةٌ تُركت لا تُسقط شيئاً.
 */
function settle(key: string, visit: number, run: Run | null): void {
  if (shownStore.get().visit !== visit || run?.dead) return;
  drop((entry) => entry.key !== key || (entry.run !== null && entry.run.loader !== run?.loader));
}

// ─── القراءة ─────────────────────────────────────────────────────────────────────────────────────────────────────────

/** انقطاعٌ أو مجهول في قراءة (بلا أثر): تُعرض النسخة. الرفض والهويّة وغيرهما لا. */
const servable = (error: unknown): boolean => error instanceof NetworkError || error instanceof UnknownOutcomeError;

/** بلا اتصال كما يراه المتصفّح (isOnline في core معكوساً؛ محلّيٌّ هنا فلا تحتاج بدائل core في فحوص الشاشات غير call وclassifyPostgrest). */
const offline = (): boolean => typeof navigator !== 'undefined' && navigator.onLine === false;

/** keep: القراءة نجحت فتُحفظ؛ serve: انقطاعٌ داخل الجواب (قراءة جدول) فتُعرض النسخة إن وُجدت؛ pass: رفضٌ داخل الجواب يرجع كما هو. */
type Verdict = 'keep' | 'serve' | 'pass';

async function kept<T>(stamp: KeptStamp, name: string, args: unknown, read: () => Promise<T>, raw: (value: T) => unknown, from: (json: unknown) => T, judge: (value: T) => Verdict): Promise<T> {
  let key: string;
  try {
    key = keyOf(stamp.owner, name, args);
  } catch {
    return read(); // swallow-ok: معاملات لا تصير نصّاً (لا تحدث مع PostgREST) فلا نسخة
  }
  const showing = stamp.mode === 'shown';
  const visit = stamp.mode === 'warm' ? 0 : enter(here());
  const db = await copiesDatabase();
  if (!db) return read();
  const serve = async (): Promise<{ value: T } | null> => {
    if (!showing) return null;
    const copy = await findCopy(db, key);
    if (!copy || !sameOwner(stamp)) return null;
    show(key, copy.at, visit, stamp.run);
    return { value: from(copy.json) };
  };
  // بلا اتصال: النسخة فوراً، بلا انتظار الجلسة (OFFLINE_SESSION_MS) ولا طلبٍ لا يخرج.
  if (showing && offline()) {
    const copy = await serve();
    if (copy) return copy.value;
    throw new NoCopyError();
  }
  let value: T;
  const started = Date.now();
  try {
    value = await read();
  } catch (error) {
    if (servable(error)) {
      const copy = await serve();
      if (copy) return copy.value;
    }
    throw error;
  }
  const verdict = judge(value);
  if (verdict === 'serve') return (await serve())?.value ?? value;
  if (verdict === 'keep') {
    if (stamp.mode !== 'warm') settle(key, visit, stamp.run);
    save(db, stamp, key, name, raw(value), started);
  }
  return value;
}

/** قراءة دالّة (call): الجواب نفسه هو النسخة، والأخطاء مصنّفة قبل أن تصل هنا. */
export function keptRead<T>(stamp: KeptStamp, name: string, args: unknown, read: () => Promise<T>): Promise<T> {
  return kept(
    stamp,
    name,
    args,
    read,
    (value) => value,
    (json) => json as T,
    () => 'keep',
  );
}

/** قراءة جداول (send بـ{ name, args }): النسخة الأجوبة الخام بلا خطأ، وجوابٌ فيه خطأ لا يُحفظ (والانقطاع فيه يعرض النسخة). */
export function keptSend<R>(
  stamp: KeptStamp,
  name: string,
  args: unknown,
  transmit: () => Promise<{ result: R; wasOnline: boolean }>,
  answers: (result: R) => readonly Answer[],
): Promise<{ result: R; wasOnline: boolean }> {
  return kept(
    stamp,
    name,
    args,
    transmit,
    (sent) => sent.result,
    (json) => ({ result: json as R, wasOnline: false }),
    (sent) => {
      const failure = answers(sent.result).find((answer) => answer.error !== null);
      if (!failure?.error) return 'keep';
      return servable(classifyPostgrest(failure.error, failure.status, 'table', sent.wasOnline)) ? 'serve' : 'pass';
    },
  );
}

// ─── التسخين ─────────────────────────────────────────────────────────────────────────────────────────────────────────

/** ورقةٌ نسختها أحدث من هذا لا تُقرأ في التسخين. */
export const WARM_AGE_MS = 60 * 60_000;

let warming = false;

const idle = (): Promise<void> =>
  new Promise((resolve) => {
    if (typeof requestIdleCallback === 'function') requestIdleCallback(() => resolve(), { timeout: 2_000 });
    else setTimeout(resolve, 200);
  });

/**
 * بعد قراءة ناجحة للحقول من الخادم: ورقة القاعة لكلّ وجبة قائمة غابت نسختها أو مضى عليها أكثر من ساعة، واحدةً بعد واحدة في وقت الفراغ؛ فتُفتح الورقة في
 * القاعة بلا نت ولو لم يفتحها الجهاز قبلها والاتصال قائم. تسخينٌ واحد بالمرّة، ويقف إن انقطع الاتصال أو تبدّل الصاحب. يعيد وعداً للفحص؛ الشاشة لا تنتظره.
 */
export function warmHallSheets(flockIds: readonly string[]): Promise<void> {
  const stamp = keptStamp();
  if (warming || flockIds.length === 0 || !stamp || offline()) return Promise.resolve();
  warming = true;
  const still = () => !offline() && sameOwner(stamp);
  return (async () => {
    try {
      const db = await copiesDatabase();
      if (!db) return;
      for (const flockId of flockIds) {
        await idle();
        if (!still()) return;
        const args = { p_flock: flockId };
        const copy = await findCopy(db, keyOf(stamp.owner, 'hall_sheet', args));
        if (copy && Date.now() - copy.at < WARM_AGE_MS) continue;
        if (!still()) return;
        try {
          await warmly(() => call('hall_sheet', args));
        } catch (error) {
          if (servable(error)) return; // انقطع الاتصال: يقف، والتالي بعد قراءة ناجحة للحقول
          // رفضٌ لوجبة واحدة (حُذفت بين القراءتين) لا يوقف الباقي.
        }
      }
    } finally {
      warming = false;
    }
  })();
}

// ─── ما تعرضه الصفحة من نسخة الآن ─────────────────────────────────────────────────────────────────────────────────────

/**
 * قراءةٌ بهذا الاسم والمعاملات لهذا الصاحب معروضةٌ الآن في هذه الزيارة من نسخة الجهاز (لم يُجبها الخادم: الشريط نفسه). تسأله الشاشة لحظة وصول قراءتها
 * (مراجعة «ع» أ): ورقة القاعة من نسخةٍ قُرئت في يومٍ سبق يوم الجهاز تأخذ «اليوم» من الجهاز، وقراءة الخادم يومُها يومُه.
 */
export const shownFromCopy = (owner: string, name: string, args: unknown): boolean => shownStore.get().shown.some((entry) => entry.key === keyOf(owner, name, args));
