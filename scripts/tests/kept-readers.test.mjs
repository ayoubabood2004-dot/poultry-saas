// قوائم نسخ القراءة على الجهاز (المرحلة ٣ «ن»، العقد docs/plans/phase3/contract-offline.md §ن): كلّ قارئ ثابت (stable أو immutable) يناديه lib/repo
// بـcall('…') في واحدة من KEPT_READERS وNOT_KEPT بالضبط، ولا قارئ متطاير (volatile) يُنسخ، ولا اسم ميّت في القائمتين، وكلّ send( في lib/repo بمعامله
// الثالث (keep) وكلّ readAll( بالثاني، وكلّ null منها بتعليق «not-kept» على سطره. التطاير من آخر تعريف للدالّة في الهجرات بترتيبها (create or replace
// function public.<name>(…) … $tag$: stable أو immutable في رأسها وإلّا volatile، والمحذوفة بعد آخر تعريف لا تُعدّ). والفاحص يُفحص بطفراته: كلّ طفرة
// تُمسك بمشكلة واحدة تسمّيها.
import { transform } from 'esbuild';
import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const REPO = path.join(ROOT, 'src', 'lib', 'repo');
const MIGRATIONS = path.join(ROOT, 'supabase', 'migrations');

/** تطاير كلّ دالّة عامّة من آخر تعريف لها في الهجرات بترتيبها؛ والمحذوفة بلا تعريف بعد حذفها 'dropped'. */
export function volatilities(migrations) {
  const found = new Map();
  for (const { text } of migrations) {
    for (const match of text.matchAll(/create\s+or\s+replace\s+function\s+public\.([a-z0-9_]+)\s*\(([\s\S]*?)\$(\w*)\$/gi)) {
      const head = match[2];
      found.set(match[1], /\bstable\b/i.test(head) ? 'stable' : /\bimmutable\b/i.test(head) ? 'immutable' : 'volatile');
    }
    for (const match of text.matchAll(/drop\s+function\s+(?:if\s+exists\s+)?public\.([a-z0-9_]+)/gi)) {
      if (!new RegExp(`create\\s+or\\s+replace\\s+function\\s+public\\.${match[1]}\\b`, 'i').test(text.slice(match.index))) found.set(match[1], 'dropped');
    }
  }
  return found;
}

/** أسماء الدوالّ التي يناديها lib/repo بـcall('…') (التعبير نفسه في العقد). */
export function calledRpcs(repo) {
  const called = new Map();
  for (const [file, text] of repo) {
    for (const match of text.matchAll(/call(?:<[^>]*>)?\(\s*'([a-z0-9_]+)'/g)) {
      if (!called.has(match[1])) called.set(match[1], new Set());
      called.get(match[1]).add(file);
    }
  }
  return called;
}

/** القائمتان من نصّ keptLists.ts (يُترجم ويُستورد كما هو). */
async function readLists(text) {
  const { code } = await transform(text, { loader: 'ts', format: 'esm' });
  const lists = await import(`data:text/javascript;base64,${Buffer.from(code).toString('base64')}`);
  return { kept: [...lists.KEPT_READERS], notKept: Object.keys(lists.NOT_KEPT), reasons: lists.NOT_KEPT };
}

/** نداءات send( وreadAll( في lib/repo بلا معامل keep، وnull فيه بلا «not-kept» على سطره (TypeScript يقرأ النداء كما هو، ولو على أسطر). */
export function keepProblems(repo) {
  const problems = [];
  for (const [file, text] of repo) {
    const source = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true, ts.ScriptKind.TS);
    const line = (node) => source.getLineAndCharacterOfPosition(node.getStart(source)).line;
    const visit = (node) => {
      if (ts.isCallExpression(node) && ts.isIdentifier(node.expression) && (node.expression.text === 'send' || node.expression.text === 'readAll')) {
        const name = node.expression.text;
        const at = name === 'send' ? 2 : 1;
        const keep = node.arguments[at];
        if (!keep) problems.push(`${file}:${line(node) + 1}: ${name}( بلا معامل keep`);
        else {
          // null قيمةً للمعامل نفسه (أو فرعاً منه: شرط ثلاثيّ أو ?? أو ||)، لا args: null داخل { name, args }.
          const nullsOf = (expr) => {
            if (expr.kind === ts.SyntaxKind.NullKeyword) return [expr];
            if (ts.isParenthesizedExpression(expr)) return nullsOf(expr.expression);
            if (ts.isConditionalExpression(expr)) return [...nullsOf(expr.whenTrue), ...nullsOf(expr.whenFalse)];
            if (ts.isBinaryExpression(expr) && [ts.SyntaxKind.QuestionQuestionToken, ts.SyntaxKind.BarBarToken, ts.SyntaxKind.AmpersandAmpersandToken].includes(expr.operatorToken.kind)) return [...nullsOf(expr.left), ...nullsOf(expr.right)];
            return [];
          };
          for (const empty of nullsOf(keep)) {
            const lineText = text.split('\n')[line(empty)] ?? '';
            if (!/\/\*\s*not-kept:\s*\S/.test(lineText)) problems.push(`${file}:${line(empty) + 1}: ${name}( بـnull بلا «/* not-kept: السبب */» على سطره`);
          }
        }
      }
      ts.forEachChild(node, visit);
    };
    visit(source);
  }
  return problems;
}

/** كلّ المشكلات؛ فارغة = القوائم والنداءات كما يجب. */
export async function keptReaderProblems({ repo, listsText, migrations }) {
  const problems = [];
  const volatility = volatilities(migrations);
  const called = calledRpcs(repo);
  const { kept, notKept } = await readLists(listsText);
  const keptSet = new Set(kept);
  const notKeptSet = new Set(notKept);
  for (const name of new Set([...kept, ...notKept])) {
    if (keptSet.has(name) && notKeptSet.has(name)) problems.push(`${name}: في القائمتين معاً`);
  }
  for (const name of kept) {
    const kind = volatility.get(name);
    if (kind === undefined) problems.push(`${name}: في KEPT_READERS وليس دالّة في الهجرات`);
    else if (kind === 'dropped') problems.push(`${name}: في KEPT_READERS ودالّته حُذفت`);
    else if (kind === 'volatile') problems.push(`${name}: متطايرة (volatile) في KEPT_READERS: كتابةٌ لا تُنسخ`);
    if (!called.has(name)) problems.push(`${name}: في KEPT_READERS ولا يناديها lib/repo`);
  }
  for (const name of notKept) if (!called.has(name)) problems.push(`${name}: في NOT_KEPT ولا يناديها lib/repo (اسم ميّت)`);
  for (const [name] of called) {
    const kind = volatility.get(name);
    if (kind !== 'stable' && kind !== 'immutable') continue;
    if (!keptSet.has(name) && !notKeptSet.has(name)) problems.push(`${name}: قارئ ثابت يناديه lib/repo وليس في KEPT_READERS ولا NOT_KEPT`);
  }
  problems.push(...keepProblems(repo));
  return problems;
}

function realInputs() {
  const repo = new Map(
    readdirSync(REPO)
      .filter((name) => name.endsWith('.ts'))
      .sort()
      .map((name) => [name, readFileSync(path.join(REPO, name), 'utf8')]),
  );
  const migrations = readdirSync(MIGRATIONS)
    .filter((name) => /^\d{4}_.*\.sql$/.test(name))
    .sort()
    .map((name) => ({ name, text: readFileSync(path.join(MIGRATIONS, name), 'utf8') }));
  return { repo, listsText: readFileSync(path.join(REPO, 'keptLists.ts'), 'utf8'), migrations };
}

export default async function (t) {
  const real = realInputs();
  const problems = await keptReaderProblems(real);
  t.same(problems, [], 'القوائم والنداءات الحقيقية بلا مشكلة');

  // ما تغطّيه القوائم مقيساً: كلّ قارئ ثابت يناديه lib/repo في واحدة منهما، والمنسوخة كلّها ثابتة.
  const volatility = volatilities(real.migrations);
  const called = calledRpcs(real.repo);
  const stable = [...called.keys()].filter((name) => ['stable', 'immutable'].includes(volatility.get(name)));
  const { kept, notKept, reasons } = await readLists(real.listsText);
  t.eq(stable.length, kept.length + notKept.length, `كلّ القرّاء الثابتة (${stable.length}) في القائمتين (${kept.length} + ${notKept.length})`);
  t.ok(kept.length >= 50 && notKept.length >= 10, 'القائمتان ليستا فارغتين');
  t.ok(
    ['flocks_overview', 'my_workspace', 'find_item_twins', 'find_party_twins', 'delete_hall_preview', 'item_mark'].every((name) => notKept.includes(name)),
    'NOT_KEPT فيها ما سمّاه العقد: flocks_overview وmy_workspace وتوائم المادّة والجهة ومعاينة حذف القاعة وitem_mark',
  );
  t.ok(stable.filter((name) => name.startsWith('preview_')).every((name) => notKept.includes(name)) && stable.some((name) => name.startsWith('preview_')), 'وكلّ preview_* في NOT_KEPT');
  t.ok(['production_form', 'bird_sale_form', 'flock_close_form', 'sale_catalog', 'weigh_ticket_options'].every((name) => kept.includes(name)), 'والنماذج الخمسة في KEPT_READERS');
  t.ok(Object.values(reasons).every((reason) => typeof reason === 'string' && reason.trim().length >= 10), 'لكلّ اسم في NOT_KEPT سببه');

  // ── الطفرات: كلّ واحدة تُمسك بمشكلة تسمّيها، والباقي سليم ──
  const mutate = (patch) => keptReaderProblems({ ...real, ...patch });
  const withRepo = (file, change) => new Map([...real.repo].map(([name, text]) => [name, name === file ? change(text) : text]));
  const once = (text, from, to) => {
    if (text.split(from).length !== 2) throw new Error(`مرساة الطفرة ليست مرّة واحدة: ${from}`);
    return text.split(from).join(to);
  };
  const caught = (list, pattern) => list.length === 1 && pattern.test(list[0]);

  // ط١: قارئ متطاير في KEPT_READERS (record_sale_v2 كتابة).
  const m1 = await mutate({ listsText: once(real.listsText, "  'bird_sale_detail',", "  'bird_sale_detail',\n  'record_sale_v2',") });
  t.ok(caught(m1, /^record_sale_v2: متطايرة/), `ط١: متطايرة في KEPT تُمسك (${m1.join(' | ')})`);

  // ط٢: قارئ ثابت جديد يناديه lib/repo وليس في أيّ قائمة.
  const m2 = await mutate({
    repo: withRepo('home.ts', (text) => `${text}\nexport const loadBrandNew = () => call<unknown>('brand_new_reader', {});\n`),
    migrations: [...real.migrations, { name: '9999_new.sql', text: 'create or replace function public.brand_new_reader() returns jsonb language sql stable security definer as $$ select 1 $$;' }],
  });
  t.ok(caught(m2, /^brand_new_reader: قارئ ثابت يناديه lib\/repo وليس في/), `ط٢: قارئ جديد بلا قائمة يُمسك (${m2.join(' | ')})`);

  // ط٣: send( بلا معامله الثالث.
  const m3 = await mutate({ repo: withRepo('scopes.ts', (text) => once(text, "    { name: 'loadScopeTargets', args: null },\n", '')) });
  t.ok(caught(m3, /^scopes\.ts:\d+: send\( بلا معامل keep/), `ط٣: send( بلا keep يُمسك (${m3.join(' | ')})`);

  // ط٤: null بلا تعليق «not-kept» على سطره.
  const m4 = await mutate({ repo: withRepo('cash.ts', (text) => once(text, '    null /* not-kept: كتابة */,', '    null,')) });
  t.ok(m4.length === 1 && /^cash\.ts:\d+: send\( بـnull بلا/.test(m4[0]), `ط٤: null بلا not-kept يُمسك (${m4.join(' | ')})`);

  // ط٥: اسم ميّت في NOT_KEPT (لم يعد يناديه lib/repo).
  const m5 = await mutate({ listsText: once(real.listsText, 'export const NOT_KEPT: Readonly<Record<string, string>> = {', "export const NOT_KEPT: Readonly<Record<string, string>> = {\n  gone_reader: 'no longer called anywhere in lib/repo',") });
  t.ok(caught(m5, /^gone_reader: في NOT_KEPT ولا يناديها/), `ط٥: اسم ميّت في NOT_KEPT يُمسك (${m5.join(' | ')})`);

  // ط٦: اسم في القائمتين معاً.
  const m6 = await mutate({ listsText: once(real.listsText, "  'bird_sale_detail',", "  'bird_sale_detail',\n  'item_mark',") });
  t.ok(caught(m6, /^item_mark: في القائمتين/), `ط٦: اسم في القائمتين يُمسك (${m6.join(' | ')})`);

  // ط٧: قارئ منسوخ حُذفت دالّته في هجرة بعده.
  const m7 = await mutate({ migrations: [...real.migrations, { name: '9999_drop.sql', text: 'drop function if exists public.site_hall_order(uuid);' }] });
  t.ok(caught(m7, /^site_hall_order: في KEPT_READERS ودالّته حُذفت/), `ط٧: منسوخ محذوف يُمسك (${m7.join(' | ')})`);

  // ط٨: readAll( بلا معامل keep (قراءة جداول في وحدة أخرى).
  const m8 = await mutate({ repo: withRepo('uses.ts', (text) => once(text, "    { name: 'loadUse', args: { id } },\n", '')) });
  t.ok(caught(m8, /^uses\.ts:\d+: readAll\( بلا معامل keep/), `ط٨: readAll( بلا keep يُمسك (${m8.join(' | ')})`);

  // ط٩: قارئ صار متطايراً بهجرة أحدث وهو في KEPT_READERS (آخر تعريف يحكم).
  const m9 = await mutate({ migrations: [...real.migrations, { name: '9999_volatile.sql', text: 'create or replace function public.site_hall_order(p_site uuid) returns jsonb language plpgsql security definer as $fn$ begin return null; end $fn$;' }] });
  t.ok(caught(m9, /^site_hall_order: متطايرة/), `ط٩: آخر تعريف متطاير يُمسك (${m9.join(' | ')})`);
}
