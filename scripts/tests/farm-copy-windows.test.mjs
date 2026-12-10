// نسخة الحقول على الجهاز (lib/farmCopy) بنافذتين للحساب نفسه: الصرف يُطرح منها مرّةً واحدة أيّاً كانت النافذة التي تكتبها (مراجعة «ع» أ، L1). كانت
// patchKept ترى نسخةً كتبتها جلسة أخرى فتعدّها «قبل كلّ شيء» (رقم قراءتها 0)، فتطرح علف هذه الجلسة منها ثانيةً: «عندك» ناقصاً مرّتين، وعلف اليوم
// مضاعفاً — وهذا ما تفتحه الجولة بلا نت حتى قراءةٍ تالية من الخادم. الآن تحمل النسخة معرّفات الصرف التي فيها (خانة $fed للجهاز وحده).
// W1 (المراجعة) النافذة ب قرأت الحقول من الخادم بعد صرف أ وكتبت النسخة، ثمّ رفعٌ تالٍ في أ يكتبها: لا يُطرح ثانيةً. W2 الضابط: قراءة أ قبل الصرف يُطرح منها
// مرّةً، ولا تطرحه كتابةٌ ثانية. W3 ب تكتب فوق نسخةٍ كتبتها أ بالصرف: لا يُطرح ثانيةً. W4 النسخة تُقرأ بمحلّل الحقول الحقيقيّ والخانة لا تظهر فيه.
// وحدتان مستقلّتان من farmCopy الحقيقي (كلّ حزمة نافذة: SESSION وعدّادها وfedStore) على قاعدة fake-indexeddb واحدة (قاعدة الجهاز المشتركة)، على قراءة
// حقول بشكلها الحقيقيّ (fixtures/eggs-0042.hand.json).
import 'fake-indexeddb/auto';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { keptBundle, ROOT } from './kept-kit.mjs';

const EGGS = JSON.parse(readFileSync(path.join(ROOT, 'scripts', 'tests', 'fixtures', 'eggs-0042.hand.json'), 'utf8'));
const LINES = ["export { rememberFed, keepOverview, patchKept, savedOverview, nextTick } from './src/lib/farmCopy.ts';", "export { parseOverview } from './src/lib/repo/flocks.ts';"];

export default async function (t) {
  const A = await keptBundle(LINES);
  const B = await keptBundle(LINES);
  const stamp = { userId: 'u-1', orgId: 'org-1', displayName: 'علي' };
  const key = 'u-1:org-1';
  const before = JSON.parse(JSON.stringify(EGGS.overview));
  const TODAY = before.today;
  const flock = before.sites[0].halls[0].flock;
  const item = before.feed_items[0];
  const sent = {
    issue: { id: '7e000000-0000-4000-8000-000000000001', docNo: 'FI-2026-0001', itemId: item.item_id, itemName: item.name, qty: 50_000n, unit: 'kg', issuedOn: TODAY, forDay: TODAY },
    day: { on: TODAY, feedKg: 50_000n },
  };
  // قراءة الحقول من الخادم بعد الصرف: «علف بيّاض» 4,450 بعد 50، وعلف اليوم 50.
  const after = JSON.parse(JSON.stringify(EGGS.overview));
  after.feed_items[0].on_hand = '4450.000';
  Object.assign(after.sites[0].halls[0].flock, { feed_today: [{ item_id: item.item_id, item_name: item.name, qty: '50.000', unit: 'kg', carry: false }], feed_today_kg: '50.000' });
  const now = async (window) => {
    const json = (await window.savedOverview(stamp))?.json ?? null;
    const hall = json?.sites?.[0]?.halls?.[0]?.flock ?? null;
    return [json?.feed_items?.[0]?.on_hand ?? null, hall?.feed_today?.map((line) => line.qty) ?? null, hall?.feed_today_kg ?? null];
  };
  const ONCE = ['4450.000', ['50.000'], '50.000'];

  // W2: أ قرأت الحقول قبل الصرف وكتبت النسخة، ثمّ صرفت (الرافع: rememberFed ثمّ patchKept): يُطرح مرّةً.
  const readA = A.nextTick();
  await A.keepOverview(stamp, JSON.parse(JSON.stringify(before)), Date.now(), readA);
  t.same(await now(A), ['4500.000', [], null], 'ضابط: نسخة أ كما قالها الخادم قبل الصرف');
  A.rememberFed(sent, key, flock.id);
  await A.patchKept(stamp);
  t.same(await now(A), ONCE, 'W2 ضابط: الصرف بعد قراءة أ يُطرح منها مرّةً («عندك» 4,450 وعلف اليوم 50)');
  await A.patchKept(stamp);
  t.same(await now(A), ONCE, 'W2 ضابط: وكتابةٌ ثانية من أ لا تطرحه ثانيةً');

  // W3: ب سمعت الصرف على قناة النوافذ (roundWindows: rememberFed) ثمّ رفعت شيئاً فكتبت النسخة التي كتبتها أ.
  B.rememberFed(sent, key, flock.id);
  await B.patchKept(stamp);
  t.same(await now(B), ONCE, `W3 نسخةٌ كتبتها أ بالصرف لا تطرحه ب منها ثانيةً؛ النسخة الآن ${JSON.stringify(await now(B))}`);

  // W1: ب قرأت الحقول من الخادم بعد الصرف (فيها الصرف) وكتبت النسخة، ثمّ رفعٌ تالٍ في أ (أيّ عملية حُفظت) يكتبها.
  const readB = B.nextTick();
  await B.keepOverview(stamp, JSON.parse(JSON.stringify(after)), Date.now(), readB);
  t.same(await now(B), ONCE, 'ضابط: نسخة ب كما قالها الخادم بعد الصرف');
  await A.patchKept(stamp);
  t.same(await now(A), ONCE, `W1 نسخة جلسة أخرى فيها الصرف لا يُطرح منها ثانيةً («عندك» 4,450 وعلف اليوم 50)؛ النسخة الآن ${JSON.stringify(await now(A))}`);

  // W4: النسخة كما تقرؤها الجولة بلا نت (shared.loadOverviewKept ← parseOverview).
  const parsed = A.parseOverview((await A.savedOverview(stamp))?.json);
  t.same(
    [parsed.feedItems.map((entry) => [entry.name, entry.onHand]), Object.keys(parsed).sort()],
    [[[item.name, 4_450_000n]], ['feedItems', 'sites', 'today']],
    'W4 النسخة تُقرأ بمحلّل الحقول الحقيقيّ، وخانة الجهاز لا تظهر فيه',
  );
}
