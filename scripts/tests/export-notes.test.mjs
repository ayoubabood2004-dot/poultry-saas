// ملاحظةٌ بجانب الرقم في عمود أرقام (kind: 'number') موسومةٌ للتصدير بـdata-export-note (مراجعة المرحلة ٢ X2، بعد دمج الإصلاحين 2026-12-08): قارئ
// الجداول (src/lib/export/tableRead.ts) يقرأ الرقم وحده رقماً يجمعه إكسل ويكتب الملاحظة نصّاً في عمودٍ بجانبه؛ وبلا الوسم تصير الخلية كلّها نصّاً
// («500وسطر واحد بلا وزن»، «1,250,000مصحَّح»، «سالب-400») فيسقط رقمها من كلّ مجموع. وجد المسح بعد الإصلاحين تسع ملاحظات بلا وسم في خمس صفحات
// (التقرير اليوميّ، وتقرير الدورة، وورقة القاعة، وملفّ المادّة، والصناديق)، فوُسمت كلّها، وهذا الفحص يحرس ما يُكتب بعدها.
// المسح على المصدر: كلّ كائن عمودٍ فيه kind: 'number'، وفيه وسمٌ مفتوح (span وأخواته) بصنف text-xs أو block (ملاحظة تحت الرقم أو بجانبه) بلا
// data-export-note — إلّا ما في ALLOWED (قيمةٌ مكان الرقم لا ملاحظة بجانبه، أو جدولٌ لا يُصدَّر). وما يرسمه مساعدٌ خارج كائن العمود (givenTotal في
// تقرير الدورة، وEggPart، وCell في ورقة القاعة) تحرسه فحوص صفحاته (halls-cycle X2b، وeggs-screens X3b، وhall-sheet E4b)، والملفّ كاملاً بزرّ
// «إكسل» في halls-history-screens E4.
import { readFileSync, readdirSync, statSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');

/** ما يُترك بعلمه: [الملفّ، نصٌّ يميّز الوسم أو ما بعده مباشرة، السبب]. */
const ALLOWED = [
  ['src/pages/inventory/WarehousePage.tsx', "items.sell_price.none", '«بلا سعر» قيمةٌ مكان الرقم لا ملاحظة بجانبه: خليةٌ نصّ لا يجمعها إكسل، وهو الصحيح'],
  ['src/pages/mill/ProducePage.tsx', 'data-action="line-source"', 'جدول شاشة الإنتاج exportable={false}'],
  ['src/pages/mill/ProducePage.tsx', 'data-action="line-short"', 'جدول شاشة الإنتاج exportable={false}'],
];

function sources() {
  const out = [];
  const walk = (dir) => {
    for (const name of readdirSync(dir)) {
      const full = path.join(dir, name);
      if (statSync(full).isDirectory()) walk(full);
      else if (/\.tsx$/u.test(name)) out.push(full);
    }
  };
  walk(path.join(ROOT, 'src'));
  return out;
}

/** كائن العمود الذي فيه الموضع at: من أقرب «{» مفتوح قبله إلى قوسه المغلق. */
function objectAround(text, at) {
  let depth = 0;
  let start = -1;
  for (let i = at; i >= 0; i -= 1) {
    if (text[i] === '}') depth += 1;
    else if (text[i] === '{') {
      if (depth === 0) {
        start = i;
        break;
      }
      depth -= 1;
    }
  }
  if (start < 0) return null;
  depth = 0;
  for (let i = start; i < text.length; i += 1) {
    if (text[i] === '{') depth += 1;
    else if (text[i] === '}') {
      depth -= 1;
      if (depth === 0) return { start, end: i + 1 };
    }
  }
  return null;
}

const TAG = /<(span|small|p|div|em|strong)\b[^>]*>/gu;
const NOTE_CLASS = /className="[^"]*\b(text-xs|block)\b[^"]*"/u;

/** ملاحظات أعمدة الأرقام بلا وسم في نصّ ملفّ: [سطر الوسم، الوسم، ما بعده]، وعدد أعمدة الأرقام. */
export function scan(text) {
  const found = [];
  let columns = 0;
  let at = 0;
  const seen = new Set();
  while ((at = text.indexOf("kind: 'number'", at)) >= 0) {
    const box = objectAround(text, at);
    at += 1;
    if (!box || seen.has(box.start)) continue;
    seen.add(box.start);
    columns += 1;
    const body = text.slice(box.start, box.end);
    for (const match of body.matchAll(TAG)) {
      const tag = match[0];
      if (!NOTE_CLASS.test(tag) || /sr-only|print:hidden|data-export-note|data-export-zero/u.test(tag)) continue;
      const offset = box.start + (match.index ?? 0);
      found.push({ line: text.slice(0, offset).split('\n').length, tag, after: text.slice(offset, offset + tag.length + 120) });
    }
  }
  return { found, columns };
}

export default async function (t) {
  const unmarked = [];
  const allowedSeen = [];
  let columns = 0;
  for (const file of sources()) {
    const rel = path.relative(ROOT, file).split(path.sep).join('/');
    const result = scan(readFileSync(file, 'utf8'));
    columns += result.columns;
    for (const hit of result.found) {
      const allow = ALLOWED.find(([name, mark]) => name === rel && hit.after.includes(mark));
      if (allow) allowedSeen.push(`${rel} ${allow[1]}`);
      else unmarked.push(`${rel}:${hit.line} ${hit.tag}`);
    }
  }
  t.ok(columns > 300, `ضابط: المسح قرأ أعمدة الأرقام (${columns})`);
  t.same(unmarked, [], 'X2 كلّ ملاحظةٍ بجانب رقمٍ في عمود أرقام موسومةٌ للتصدير (data-export-note): الرقم رقمٌ في إكسل والملاحظة في عمودٍ بجانبه');
  t.same(
    [...new Set(allowedSeen)].sort(),
    ALLOWED.map(([name, mark]) => `${name} ${mark}`).sort(),
    'X2 المتروك بعلمه ما زال في مكانه (القائمة لا تحمل اسماً لا يوجد)',
  );

  // ضابط: المسح يمسك ملاحظةً بلا وسم في عمود أرقام، ويعبر الموسومة والصفر الموسوم وعمود النصّ.
  const probe = [
    "const columns = [",
    "  { key: 'a', header: 'أ', kind: 'number', cell: (r) => (<><Num>{r.a}</Num><span className=\"block text-xs\" data-action=\"a-note\">x</span></>) },",
    "  { key: 'b', header: 'ب', kind: 'number', cell: (r) => (<><Num>{r.b}</Num><span className=\"block text-xs\" data-export-note=\"\">y</span></>) },",
    "  { key: 'c', header: 'ج', cell: (r) => (<><Num>{r.c}</Num><span className=\"block text-xs\">z</span></>) },",
    "  { key: 'd', header: 'د', kind: 'number', cell: (r) => <span className=\"text-xs\" data-export-zero=\"\">-</span> },",
    '];',
  ].join('\n');
  const caught = scan(probe);
  t.same([caught.columns, caught.found.map((hit) => [hit.line, hit.tag])], [3, [[2, '<span className="block text-xs" data-action="a-note">']]], 'ضابط: الملاحظة بلا وسم في عمود الأرقام وحدها');

  // وكلّ وسمٍ أُضيف يمسكه المسح لو شيل (الشفرة قبل الإصلاح): الملفّ نفسه بلا الوسم في ذلك الموضع وحده.
  const MARKED = [
    ['src/pages/halls/DailyPage.tsx', 'data-action="day-unweighed" data-export-note=""'],
    ['src/pages/halls/DailyPage.tsx', 'data-action="total-unweighed" data-export-note=""'],
    ['src/pages/halls/CycleReportPage.tsx', 'data-action="rep-week-unweighed" data-export-note=""'],
    ['src/pages/halls/CycleReportPage.tsx', 'data-action="rep-day-unweighed" data-export-note=""'],
    ['src/pages/halls/CycleReportPage.tsx', 'data-action="rep-item-unweighed" data-export-note=""'],
    ['src/pages/farm/FlockPage.tsx', 'data-action="cell-carry" data-export-note=""'],
    ['src/pages/farm/FlockPage.tsx', 'data-action="cell-back" data-export-note=""'],
    ['src/pages/inventory/ItemFilePage.tsx', 'data-action="purchase-corrected" data-export-note=""'],
    ['src/pages/accounts/CashPage.tsx', 'data-action="cash-negative" data-export-note=""'],
    ['src/pages/inventory/ItemCardPage.tsx', 'className="text-xs text-ink-muted" data-export-note=""'],
  ];
  const mutants = MARKED.map(([file, mark]) => {
    const text = readFileSync(path.join(ROOT, file), 'utf8');
    const count = text.split(mark).length - 1;
    if (count !== 1) return [file, mark, `الوسم ${count} مرّة`];
    const before = scan(text).found.length;
    const after = scan(text.replace(mark, mark.replace(' data-export-note=""', ''))).found.length;
    return [file, mark, after === before + 1];
  });
  t.same(mutants, MARKED.map(([file, mark]) => [file, mark, true]), `كلّ وسمٍ يُشال يمسكه المسح (${MARKED.length} من ${MARKED.length})`);
}
