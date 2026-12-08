import { openDatabase, requestResult, transact } from './idb';

// مخزن نسخ القراءة على الجهاز (المرحلة ٣ «ن»): قاعدة IndexedDB «poultry-reads» وحدها. خارج lib/repo كالطابور والمسوّدات ونسخة الحقول: هذه قاعدة الجهاز
// لا قاعدة المنشأة، وrepo لا يحذف أبداً (E52، write-guard). منطق النسخ (متى تُحفظ ولمن، ومتى تُعرض) في lib/repo/kept وحده، وهو وحده يستورد هذا الملف
// (حزمته الكسولة). كلّ فشل هنا صامت: النسخة للفتح بلا نت، وتعذّرها لا يغيّر القراءة الحاليّة ولا الخطأ الأصليّ.

const DB_NAME = 'poultry-reads';
const DB_VERSION = 1;
const STORE = 'copies';

/** الحدّ لكلّ صاحب (يُقاس: ورقة قاعة لحم بستّة وأربعين يوماً ~22 ألف حرف، وبيّاض بستّمئة يوم ~315 ألفاً)، والأقدم يُحذف أوّلاً. */
export const LIMITS = { copies: 400, chars: 25_000_000 };

/** النسخة: الجواب الخام (json) قبل أيّ محلّل، ووقت قراءته على الجهاز، وطول نصّه (للحدّ بلا قراءة النسخ كلّها). */
export interface Copy {
  key: string;
  owner: string;
  name: string;
  at: number;
  size: number;
  json: unknown;
}

let opening: Promise<IDBDatabase | null> | null = null;

function upgrade(db: IDBDatabase, oldVersion: number): void {
  if (oldVersion < 1) {
    const store = db.createObjectStore(STORE, { keyPath: 'key' });
    store.createIndex('owner', 'owner');
    // العمر والحجم في مفتاح الفهرس: الحدّ يُحسب بمؤشّر مفاتيح بلا قراءة النسخ نفسها.
    store.createIndex('age', ['owner', 'at', 'size']);
  }
}

/** القاعدة، أو null: لا IndexedDB (المتصفّح يمنعه) فالقراءة كما كانت قبل النسخ. */
export function copiesDatabase(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null);
  opening ??= openDatabase(DB_NAME, DB_VERSION, upgrade).then(
    (db) => {
      // ترقية من تبويب أحدث تسكّر الاتصال (openDatabase): الفتح التالي من جديد.
      db.addEventListener('close', () => {
        opening = null;
      });
      return db;
    },
    () => { // swallow-ok: IndexedDB ممنوع أو تالف؛ القراءة من الخادم كما كانت قبل النسخ
      opening = null;
      return null;
    },
  );
  return opening;
}

/** النسخة بمفتاحها، أو null (لا نسخة، أو لا تُقرأ: كأن لا نسخة، والخطأ الأصليّ أو «لا نسخة» يُقال). */
export async function findCopy(db: IDBDatabase, key: string): Promise<Copy | null> {
  try {
    return (await transact(db, STORE, 'readonly', (tx) => requestResult(tx.objectStore(STORE).get(key) as IDBRequest<Copy | undefined>))) ?? null;
  } catch { // swallow-ok: نسخة لا تُقرأ كأن لا نسخة
    opening = null;
    return null;
  }
}

/** مفاتيح نسخ الصاحب بعمرها وحجمها، الأقدم أوّلاً (مؤشّر مفاتيح على فهرس العمر). */
function ages(tx: IDBTransaction, owner: string): Promise<{ key: string; size: number }[]> {
  return new Promise((resolve, reject) => {
    const found: { key: string; size: number }[] = [];
    const request = tx
      .objectStore(STORE)
      .index('age')
      .openKeyCursor(IDBKeyRange.bound([owner, -Infinity, -Infinity], [owner, Infinity, Infinity]));
    request.onsuccess = () => {
      const cursor = request.result;
      if (!cursor) {
        resolve(found);
        return;
      }
      const [, , size] = cursor.key as [string, number, number];
      found.push({ key: String(cursor.primaryKey), size });
      cursor.continue();
    };
    request.onerror = () => reject(request.error ?? new Error('idb_cursor_failed'));
  });
}

/**
 * يكتب النسخة ويحذف الأقدم فوق الحدّ لصاحبها في المعاملة نفسها. المعاملة تُفتح متزامنةً لحظة النداء (بلا انتظار قبلها): من يفحص الصاحب ثمّ ينادي هذا
 * في اللحظة نفسها مرتّبٌ مع المسح (dropCopies) الذي يمنع ثمّ يفتح معاملته.
 */
export function putCopy(db: IDBDatabase, copy: Copy): void {
  transact(db, STORE, 'readwrite', async (tx) => {
    const store = tx.objectStore(STORE);
    await requestResult(store.put(copy));
    const kept = await ages(tx, copy.owner);
    let count = kept.length;
    let chars = kept.reduce((sum, entry) => sum + entry.size, 0);
    for (const entry of kept) {
      if (count <= LIMITS.copies && chars <= LIMITS.chars) break;
      store.delete(entry.key);
      count -= 1;
      chars -= entry.size;
    }
  }).catch(() => {
    opening = null; // swallow-ok: تعذّر حفظ النسخة (ممتلئ أو ممنوع) لا يغيّر القراءة الحاليّة
  });
}

/** يمسح كلّ نسخ المستخدم في كلّ منشآته (المفتاح «المستخدم:المنشأة|…»، فـu-1 لا يمسّ u-10). */
export async function dropCopies(db: IDBDatabase, userId: string): Promise<void> {
  try {
    await transact(db, STORE, 'readwrite', async (tx) => {
      const store = tx.objectStore(STORE);
      const keys = await requestResult(store.index('owner').getAllKeys(IDBKeyRange.bound(`${userId}:`, `${userId}:\u{FFFF}`)));
      for (const key of keys) store.delete(key);
    });
  } catch {
    opening = null; // swallow-ok: IndexedDB ممنوع أو تالف؛ ما لا يُقرأ لا يُعرض، والنسخ باسم صاحبها فلا يراها غيره
  }
}
