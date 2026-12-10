// «التقرير المكتوب» ونسخ الجهاز (مراجعة «ن» N2، ما بقي بعد إصلاحها في reports/story/load): الجولة الثانية من القراءة (أحد عشر قارئاً) تبدأ بعد انتظار
// الأولى، وأوراق القاعات بعد الرابعة تبدأ بعد انتظار الدفعة التي قبلها، فكانت نسخها المعروضة بلا محاولة (run: null) تبقى بقاعدة الزيارة. ويوم التقرير
// وشهره في الاستعلام (?day= و?month=) والمسار واحد، فحين يُقرأ يومٌ آخر من الخادم بقي في الشريط ما رُسم لليوم السابق من نسخ الجهاز (المسار لم يتغيّر،
// ومفاتيح المدّة غير مفاتيح اليوم الجديد).
// S1 كلّ ما تعرضه قراءةٌ واحدة من نسخ الجهاز يحمل محاولة القارئ، ومنه الورقة الخامسة (بعد دفعة الأربع).
// S2 يومٌ آخر قُرئ من الخادم في المسار نفسه: لا يبقى شيء من نسخ اليوم السابق في الشريط.
// useLoad الحقيقي على react-dom (dom.mjs)، وloadStory الحقيقي، وlib/repo الحقيقي على postgrest-js بخادم مزيّف (kept-kit) يجيب بأجوبة القاعدة الحقيقية
// (fixtures/story-0043.json، العيّنة الأولى: يوم 2026-11-18) ومعها دورتان مستنسختان لتتجاوز الأوراق أربعاً؛ والنسخ في fake-indexeddb.
import 'fake-indexeddb/auto';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { installDom, settle } from './dom.mjs';
import { fakeServer, keptBundle, keysOf, ready, ROOT, waitFor } from './kept-kit.mjs';

const fixture = JSON.parse(readFileSync(path.join(ROOT, 'scripts', 'tests', 'fixtures', 'story-0043.json'), 'utf8'));
const clone = (value) => JSON.parse(JSON.stringify(value));
/** المعاملات كما بُنيت (postgrest-js يرسل الكائن نفسه)، والفارغ وnull سواء. */
const argsKey = (args) => JSON.stringify(args && Object.keys(args).length > 0 ? args : null);

const A = '2026-11-18';
const B = '2026-11-17';
const EXTRA = ['c0ffee00-0000-4000-8000-000000000001', 'c0ffee00-0000-4000-8000-000000000002'];

const bundle = () =>
  keptBundle(
    [
      "export { createElement as h, useCallback } from 'react';",
      "export { createRoot } from 'react-dom/client';",
      "export { flushSync } from 'react-dom';",
      "export { useLoad } from './src/lib/useLoad.ts';",
      "export { shownStore } from './src/lib/repo/kept.ts';",
      "export { followSession } from './src/lib/keptOwner.ts';",
      "export { onlineStore } from './src/lib/online.ts';",
      "export { loadStory } from './src/pages/reports/story/load.ts';",
    ],
    { loader: 'tsx' },
  );

export default async function (t) {
  const restoreDom = installDom();
  const saved = {};
  for (const key of ['navigator', 'location']) saved[key] = Object.getOwnPropertyDescriptor(globalThis, key);
  const nav = { onLine: true };
  Object.defineProperty(globalThis, 'navigator', { value: nav, configurable: true, writable: true });
  Object.defineProperty(globalThis, 'location', { value: { pathname: '/reports/story' }, configurable: true, writable: true });
  const server = (globalThis.__keptServer = fakeServer());
  let root = null;
  try {
    const sample = fixture.samples.find((entry) => entry.query.mode === 'day' && entry.query.anchor === A);
    t.ok(sample !== undefined, `ضابط: عيّنة يوم ${A} في fixtures/story-0043.json`);
    if (!sample) return;
    // الأجوبة المسجّلة بمعاملاتها؛ واليوم B يُجاب بجواب A (التاريخ نفسه مبدَّلاً في المعاملات)، والدورتان المستنسختان بورقة أوّل دورة.
    const recorded = new Map(sample.calls.filter((call) => !('error' in call)).map((call) => [`${call.fn} ${argsKey(call.args)}`, call.value]));
    const cycles = clone(recorded.get(`flock_cycles ${argsKey(null)}`));
    const first = cycles.cycles[0];
    for (const id of EXTRA) cycles.cycles.push({ ...clone(first), id });
    recorded.set(`flock_cycles ${argsKey(null)}`, cycles);
    const firstSheet = JSON.stringify(recorded.get(`hall_sheet ${argsKey({ p_flock: first.id })}`));
    for (const id of EXTRA) recorded.set(`hall_sheet ${argsKey({ p_flock: id })}`, JSON.parse(firstSheet.split(first.id).join(id)));
    const unrecorded = [];
    for (const fn of new Set(sample.calls.map((call) => call.fn))) {
      server.rpc[fn] = (body) => {
        const key = `${fn} ${argsKey(body).split(B).join(A)}`;
        if (!recorded.has(key)) {
          unrecorded.push(key);
          return null;
        }
        return clone(recorded.get(key));
      };
    }

    const m = await bundle();
    m.followSession(ready('u-1', 'org-1'));
    // flocks_overview (ترتيب القاعات) له نسخته في lib/farmCopy (keptLists NOT_KEPT)، فلا نسخة له هنا: بلا نت يتعذّر الترتيب وحده والتقرير يُرسم.
    const expected = sample.calls.filter((call) => !('error' in call) && call.fn !== 'flocks_overview').length + EXTRA.length;

    // اليوم A قُرئ من الخادم مرّةً (بلا صفحة): نسخه على الجهاز.
    await m.loadStory({ mode: 'day', anchor: A });
    t.ok(await waitFor(async () => (await keysOf()).length === expected), `ضابط: ${expected} نسخة على الجهاز (${(await keysOf()).length})`);
    t.same(unrecorded, [], 'ضابط: كلّ نداءٍ لليوم A مسجَّل');

    // الصفحة: useLoad كما في StoryPage (load من useCallback على المدّة، والمفتاح المدّة).
    let drawn = 'none';
    function Story({ anchor }) {
      const load = m.useCallback(() => m.loadStory({ mode: 'day', anchor }), [anchor]);
      const state = m.useLoad(load, anchor);
      drawn = state.data !== null ? `story:${anchor}` : state.error !== null ? `error:${state.error?.name ?? state.error}` : 'loading';
      return null;
    }
    const container = globalThis.document.createElement('div');
    root = m.createRoot(container);

    // بلا نت: اليوم A من نسخ الجهاز.
    nav.onLine = false;
    server.mode = 'fail';
    m.onlineStore.set(false);
    m.flushSync(() => root.render(m.h(Story, { anchor: A })));
    t.ok(await waitFor(() => drawn === `story:${A}`), `ضابط: اليوم A مرسومٌ من نسخ الجهاز (${drawn})`);
    await settle();
    const shown = m.shownStore.get().shown;
    const bare = shown.filter((entry) => entry.run === null).map((entry) => entry.key.split('|')[1]);
    t.same(
      [shown.length, bare],
      [expected, []],
      `S1: كلّ نسخةٍ عرضتها قراءة التقرير تحمل محاولة القارئ (${shown.length} معروضة، وبلا محاولة: ${bare.join('، ') || 'لا شيء'})`,
    );

    // عاد الاتصال، واختار يوماً آخر في المسار نفسه: يُقرأ من الخادم.
    nav.onLine = true;
    server.mode = 'ok';
    m.onlineStore.set(true);
    m.flushSync(() => root.render(m.h(Story, { anchor: B })));
    t.ok(await waitFor(() => drawn === `story:${B}`), `ضابط: اليوم B مقروءٌ من الخادم (${drawn})`);
    await settle();
    const left = m.shownStore.get().shown.map((entry) => entry.key.split('|')[1]);
    t.same(left, [], `S2: لا يبقى في الشريط شيءٌ من نسخ اليوم السابق بعد أن قُرئ يومٌ آخر من الخادم (باقٍ: ${left.join('، ') || 'لا شيء'})`);
    t.same(unrecorded, [], 'ضابط: كلّ نداءٍ لليوم B أُجيب');
  } finally {
    if (root) root.unmount();
    delete globalThis.__keptServer;
    for (const [key, descriptor] of Object.entries(saved)) {
      if (descriptor) Object.defineProperty(globalThis, key, descriptor);
      else delete globalThis[key];
    }
    restoreDom();
  }
}
