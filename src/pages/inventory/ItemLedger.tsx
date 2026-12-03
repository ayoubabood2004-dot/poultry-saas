import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useCallback, useState, type ReactNode } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Button } from '../../components/ui/Button';
import { DataTable, Num, type Column } from '../../components/ui/DataTable';
import { LoadFailed } from '../../components/ui/LoadFailed';
import { Notice } from '../../components/ui/Notice';
import type { Milli } from '../../domain/money';
import { RejectedError } from '../../lib/errors';
import { columnDecimals, fmtDay, fmtInt, fmtMilli, fmtQtyCell } from '../../lib/format';
import { t, Trans } from '../../lib/i18n';
import { ledgerMonth, loadItemLedger, type ItemFile, type ItemLedger as Ledger, type LedgerKind, type LedgerRow } from '../../lib/repo/purchases';
import { baseUnitLabel } from '../../lib/storeLabels';
import { useLoad } from '../../lib/useLoad';
import { hallPath } from '../farm/feed';
import { itemFilePath } from './simple-shared';

// دفتر المادّة في ملفّها (0041، كلمة المالك 2026-12-03 ورسالة الزبون: «الملف مالتها الوارد للذرة والصادر من عدها يكون مرتب بشكل واضح ومنين اجتي من
// يا مورد، وإذا خرجت وسويت عليقة مباشرة يصعد للملاحظات… استعن بسهولة ترتيب ملفات الاكسل»؛ عقد docs/plans/0041/contract-0041.md «الشاشات» 3): شهراً بشهر
// كورقة الزبون — ت | التاريخ | الوارد | الصادر | الرصيد | الملاحظات، أوّله «رصيد أوّل الشهر» وآخره المجموع ورصيد آخر الشهر، وسطر لكلّ مستند في اليوم.
// والملاحظة جملة يكتبها النظام من المستند نفسه وكلّ جزء فيها رابط (المورّد إلى كشفه، والخلطة إلى دفعتها، والقاعة إلى صفحتها، والمخزن والمادّة الأخرى
// إلى صفحتيهما)، وبعدها رقم المستند صغيراً إلى صفحته وملاحظته المكتوبة. والشهر والمخزن و«أظهر الملغى» في الرابط فيعود إليها زرّ الرجوع؛ والملغى «كأنه لم
// يكن» ويظهر بطلبه أخفت وبجانبه «ملغى»، وسطر عكسه «إلغاء {المستند}» بسببه. وكلّ قراءة جديدة للملفّ (بعد شراء أو بيع أو نقل) تقرأ الدفتر من جديد، وما في
// الشاشة يبقى مرسوماً حتى يصل (درس مراجعة 0022 R8).

/** المخزن الذي يُعرض دفتره أوّلاً: أوّل مخزن فيه شيء من المادّة، وإلّا الأوّل. */
export function firstMovesStore(stores: readonly { warehouseId: string; qty: bigint }[]): string | null {
  return (stores.find((store) => store.qty > 0n) ?? stores[0])?.warehouseId ?? null;
}

// أسماء الأشهر كما تُكتب في العراق (مفاتيح تقرير العليقة نفسها): نسخة لحزمة المخزن، فلا حزمة مشتركة جديدة مع القاعات أو المعمل (درس 2026-11-10).
const MONTHS = (): readonly string[] => [
  t('millrep.month.01', 'كانون الثاني'),
  t('millrep.month.02', 'شباط'),
  t('millrep.month.03', 'آذار'),
  t('millrep.month.04', 'نيسان'),
  t('millrep.month.05', 'أيار'),
  t('millrep.month.06', 'حزيران'),
  t('millrep.month.07', 'تموز'),
  t('millrep.month.08', 'آب'),
  t('millrep.month.09', 'أيلول'),
  t('millrep.month.10', 'تشرين الأول'),
  t('millrep.month.11', 'تشرين الثاني'),
  t('millrep.month.12', 'كانون الأول'),
];

/** «تشرين الثاني 2026» من «2026-11» أو «2026-11-01»: السنة نصّ لا رقم بفواصل. */
export const ledgerMonthLabel = (month: string): string => t('millrep.month.label', '{name} {year}', { name: MONTHS()[Number(month.slice(5, 7)) - 1] ?? month, year: month.slice(0, 4) });

/** الشهر «YYYY-MM» بعد by شهراً (سالب للخلف). */
export function shiftLedgerMonth(month: string, by: number): string {
  const index = Number(month.slice(0, 4)) * 12 + Number(month.slice(5, 7)) - 1 + by;
  const number = (index % 12) + 1;
  return `${Math.floor(index / 12)}-${number < 10 ? '0' : ''}${number}`;
}

/** كمية الدفعة: من ألف كيلو فأكثر بالطنّ بلا أصفار زائدة («5 طن»، «12.25 طن»)، وأقلّ بالكيلو («750 كغم»)؛ وكسر الكيلو فوق الطنّ بالكيلو فلا يختفي. */
export function batchText(kg: Milli): string {
  return kg >= 1_000_000n && kg % 1_000n === 0n ? t('iledger.tons', '{qty} طن', { qty: fmtMilli(kg / 1_000n) }) : t('iledger.kg', '{qty} كغم', { qty: fmtMilli(kg) });
}

/** صفحة المستند لرقمه، أو null لمستند بلا صفحة (صرف القاعة وإرجاعها والتحويل بين المادّتين). */
const DOC_PAGES: Partial<Record<LedgerKind, string>> = {
  receipt: '/inventory/receipts/',
  supplier_return: '/inventory/supplier-returns/',
  sale: '/sales/',
  production: '/mill/batch/',
  transfer: '/inventory/transfers/',
  opening: '/inventory/openings/',
  count: '/inventory/counts/',
  stock_use: '/inventory/uses/',
};

export const docPage = (row: Pick<LedgerRow, 'kind' | 'docId'>): string | null => {
  const base = DOC_PAGES[row.kind];
  return base ? `${base}${row.docId}` : null;
};

const PART = 'font-semibold text-brand-700 underline-offset-4 hover:underline dark:text-brand-200';

/** جزء من الملاحظة رابطاً. */
const part = (to: string, text: string, action: string) => (
  <Link to={to} className={PART} data-action={action}>
    {text}
  </Link>
);

/** جملة السطر بنوع مستنده، وكلّ جزء فيها رابط. */
export function notePhrase(row: LedgerRow): ReactNode {
  const out = row.out !== null;
  switch (row.kind) {
    case 'receipt':
    case 'sale':
    case 'supplier_return': {
      const party = row.party ? part(`/accounts/parties/${row.party.id}`, row.party.name, 'ledger-party') : null;
      if (row.kind === 'receipt') return party ? <Trans k="iledger.note.receipt" text="شراء من «{party}»" vars={{ party }} /> : t('iledger.note.receipt_plain', 'شراء');
      if (row.kind === 'sale') return party ? <Trans k="iledger.note.sale" text="بيع إلى «{party}»" vars={{ party }} /> : t('iledger.note.sale_plain', 'بيع');
      return party ? <Trans k="iledger.note.return" text="مرتجع إلى «{party}»" vars={{ party }} /> : t('iledger.note.return_plain', 'مرتجع إلى المورّد');
    }
    case 'production': {
      if (!row.recipe) return t('iledger.note.production_plain', 'إنتاج المعمل');
      const recipe = part(`/mill/batch/${row.docId}`, row.recipe.name, 'ledger-recipe');
      if (row.recipe.output) return <Trans k="iledger.note.produced" text="إنتاج «{recipe}»" vars={{ recipe }} />;
      return row.recipe.batchKg !== null ? (
        <Trans k="iledger.note.consumed" text="استهلاك في خلطة «{recipe}» لإنتاج {qty}" vars={{ recipe, qty: batchText(row.recipe.batchKg) }} />
      ) : (
        <Trans k="iledger.note.consumed_plain" text="استهلاك في خلطة «{recipe}»" vars={{ recipe }} />
      );
    }
    case 'flock_issue':
    case 'flock_return': {
      if (!row.hall) return row.kind === 'flock_issue' ? t('iledger.note.issue_plain', 'صرف لقاعة') : t('iledger.note.back_plain', 'إرجاع من قاعة');
      const vars = { hall: part(hallPath(row.hall.kind, row.hall.id), row.hall.name, 'ledger-hall'), site: row.hall.site };
      return row.kind === 'flock_issue' ? <Trans k="iledger.note.issue" text="صرف إلى «{hall}» ({site})" vars={vars} /> : <Trans k="iledger.note.back" text="إرجاع من «{hall}» ({site})" vars={vars} />;
    }
    case 'transfer': {
      if (!row.store) return t('iledger.note.transfer_plain', 'نقل');
      const store = part(`/inventory/store/${row.store.id}`, row.store.name, 'ledger-store');
      return out ? <Trans k="iledger.note.transfer_to" text="نقل إلى «{store}»" vars={{ store }} /> : <Trans k="iledger.note.transfer_from" text="نقل من «{store}»" vars={{ store }} />;
    }
    case 'conversion': {
      if (!row.otherItem) return t('iledger.note.convert_plain', 'تحويل');
      const item = part(itemFilePath(row.otherItem.id), row.otherItem.name, 'ledger-item');
      return out ? <Trans k="iledger.note.convert_to" text="تحويل إلى «{item}»" vars={{ item }} /> : <Trans k="iledger.note.convert_from" text="تحويل من «{item}»" vars={{ item }} />;
    }
    case 'stock_use':
      return row.category ? t('iledger.note.use', 'صرف: {category}', { category: row.category }) : t('iledger.note.use_plain', 'صرف');
    case 'opening':
      return t('iledger.note.opening', 'رصيد بداية');
    case 'count':
      return t('iledger.note.count', 'جرد');
  }
}

/** رقم المستند صغيراً، رابطاً إلى صفحته إن كانت له صفحة. */
function DocNo({ row }: { row: LedgerRow }) {
  const to = docPage(row);
  const label = <bdi dir="ltr">{row.doc}</bdi>;
  return to ? (
    <Link to={to} className="text-xs font-medium text-brand-700 underline-offset-4 hover:underline dark:text-brand-200" data-action="ledger-doc">
      {label}
    </Link>
  ) : (
    <span className="text-xs text-ink-muted" data-action="ledger-doc">
      {label}
    </span>
  );
}

/** الملاحظات: جملة السطر (أو «إلغاء {المستند}» بسببه لسطر العكس)، ورقم المستند، وملاحظته المكتوبة، و«ملغى» للأصل المعكوس. */
function Notes({ row }: { row: LedgerRow }) {
  return (
    <span className="inline-flex flex-wrap items-baseline gap-x-2" data-action="ledger-note" data-kind={row.kind}>
      {row.reversal ? (
        <span data-action="ledger-reversal">
          {row.reason ? <Trans k="iledger.note.reversal_reason" text="إلغاء {doc}، والسبب: {reason}" vars={{ doc: <DocNo row={row} />, reason: row.reason }} /> : <Trans k="iledger.note.reversal" text="إلغاء {doc}" vars={{ doc: <DocNo row={row} /> }} />}
        </span>
      ) : (
        <>
          <span data-action="ledger-phrase">{notePhrase(row)}</span>
          <DocNo row={row} />
        </>
      )}
      {row.note ? (
        <span className="text-sm text-ink-muted" data-action="ledger-doc-note">
          {t('iledger.note.written', '({note})', { note: row.note })}
        </span>
      ) : null}
      {row.voided ? (
        <span className="rounded-full bg-surface-2 px-2 text-xs font-semibold text-ink-muted" data-action="ledger-voided-tag">
          {t('iledger.voided_tag', 'ملغى')}
        </span>
      ) : null}
    </span>
  );
}

type Line = { type: 'opening' } | { type: 'row'; row: LedgerRow; n: number };

/** الجدول: صفّ رصيد أوّل الشهر، ثمّ سطر لكلّ مستند، ثمّ المجموع ورصيد آخر الشهر (من الخادم للشهر كلّه). */
function LedgerTable({ ledger }: { ledger: Ledger }) {
  const unit = baseUnitLabel(ledger.item.baseUnit);
  const decimals = columnDecimals([ledger.opening, ledger.inTotal, ledger.outTotal, ledger.closing, ...ledger.rows.flatMap((row) => [row.in ?? 0n, row.out ?? 0n, row.balance])], 3) as 0 | 1 | 2 | 3;
  const qty = (value: Milli | null) => (value === null ? null : <Num>{fmtQtyCell(value, decimals)}</Num>);
  const lines: Line[] = [{ type: 'opening' }, ...ledger.rows.map((row, index): Line => ({ type: 'row', row, n: index + 1 }))];
  // الملغى أخفت: لون الخلية كلّها (لا خلفية تضيع بالطباعة).
  const dim = (line: Line, node: ReactNode) => (line.type === 'row' && line.row.voided ? <span className="text-ink-subtle">{node}</span> : node);
  const current = ledger.month.slice(0, 7) === ledger.today.slice(0, 7);
  const columns: Column<Line>[] = [
    { key: 'n', header: t('iledger.col.n', 'ت'), kind: 'number', cell: (line) => (line.type === 'row' ? dim(line, <Num>{fmtInt(line.n)}</Num>) : null) },
    { key: 'day', header: t('ledger.date', 'التاريخ'), cell: (line) => dim(line, fmtDay(line.type === 'row' ? line.row.on : ledger.month)) },
    {
      key: 'in',
      header: t('iledger.col.in', 'الوارد ({unit})', { unit }),
      kind: 'number',
      cell: (line) => (line.type === 'row' ? dim(line, qty(line.row.in)) : null),
      total: qty(ledger.inTotal),
    },
    {
      key: 'out',
      header: t('iledger.col.out', 'الصادر ({unit})', { unit }),
      kind: 'number',
      cell: (line) => (line.type === 'row' ? dim(line, qty(line.row.out)) : null),
      total: qty(ledger.outTotal),
    },
    {
      key: 'balance',
      header: t('iledger.col.balance', 'الرصيد ({unit})', { unit }),
      kind: 'number',
      cell: (line) => dim(line, qty(line.type === 'row' ? line.row.balance : ledger.opening)),
      total: qty(ledger.closing),
    },
    {
      key: 'notes',
      header: t('iledger.col.notes', 'الملاحظات'),
      wrap: true,
      cell: (line) =>
        line.type === 'row' ? (
          dim(line, <Notes row={line.row} />)
        ) : (
          <span className="font-semibold" data-action="ledger-opening">
            {t('iledger.opening', 'رصيد أوّل الشهر')}
          </span>
        ),
      total: (
        <span data-action="ledger-closing">{current ? t('iledger.closing.today', 'الرصيد حتى اليوم {day}', { day: fmtDay(ledger.today) }) : t('iledger.closing', 'رصيد آخر الشهر')}</span>
      ),
    },
  ];
  return (
    <DataTable
      caption={t('iledger.caption', 'دفتر «{item}» في «{store}» لشهر {month}، الأقدم أوّلاً', { item: ledger.item.name, store: ledger.warehouse.name, month: ledgerMonthLabel(ledger.month) })}
      columns={columns}
      rows={lines}
      rowKey={(line, index) => (line.type === 'opening' ? 'opening' : `${index}:${line.row.kind}:${line.row.docId}:${line.row.on}:${line.row.reversal ? 'r' : 'o'}`)}
      empty={t('iledger.empty', 'لا حركات.')}
      totalLabel={t('iledger.total', 'المجموع')}
    />
  );
}

/** رفوض الشهر: شهر بعد شهر اليوم، أو تاريخ غير صالح. */
const BAD_MONTH: ReadonlySet<string> = new Set(['future_month', 'bad_month']);

export function ItemLedger({ file }: { file: ItemFile }) {
  const [search, setSearch] = useSearchParams();
  const itemId = file.item.id;
  const stores = file.moveStores ?? file.stores;
  const picked = search.get('wh');
  const warehouseId = picked !== null && stores.some((store) => store.warehouseId === picked) ? picked : firstMovesStore(stores);
  const month = ledgerMonth(search.get('month'));
  const voided = search.get('voided') === '1';
  // كلّ ملفّ جديد (بعد شراء أو بيع أو نقل) يقرأ الدفتر من جديد: الملفّ الجديد كائن جديد.
  const [seen, setSeen] = useState<{ file: ItemFile; generation: number }>({ file, generation: 0 });
  if (seen.file !== file) setSeen({ file, generation: seen.generation + 1 });
  const view = `${itemId}:${warehouseId ?? ''}:${month ?? ''}:${voided ? 1 : 0}`;
  const load = useCallback(() => (warehouseId === null ? Promise.resolve(null) : loadItemLedger(itemId, warehouseId, month, voided)), [itemId, warehouseId, month, voided]);
  const state = useLoad(load, `${view}:${seen.generation}`);
  // ما في الشاشة يبقى مرسوماً أثناء القراءة من جديد للعرض نفسه؛ وعرض آخر (شهر أو مخزن) يبدأ من «جارٍ الفتح…».
  const [shown, setShown] = useState<{ view: string; ledger: Ledger } | null>(null);
  if (state.data && (shown === null || shown.view !== view || shown.ledger !== state.data)) setShown({ view, ledger: state.data });
  if (warehouseId === null) return null;
  const ledger = state.data ?? (shown !== null && shown.view === view ? shown.ledger : null);
  const set = (changes: Record<string, string | null>) => {
    const next = new URLSearchParams(search);
    for (const [key, value] of Object.entries(changes)) {
      if (value === null) next.delete(key);
      else next.set(key, value);
    }
    setSearch(next, { replace: true });
  };
  const store = stores.find((entry) => entry.warehouseId === warehouseId);
  const shownMonth = ledger ? ledger.month.slice(0, 7) : month;
  const badMonth = state.error instanceof RejectedError && BAD_MONTH.has(state.error.code);
  const busy = state.loading || ledger === null;
  // شهر اليوم بلا ?month= في الرابط (يتبع يوم الخادم)، وغيره بشهره.
  const goMonth = (by: number) => {
    if (!ledger || !shownMonth) return;
    const target = shiftLedgerMonth(shownMonth, by);
    set({ month: target === ledger.today.slice(0, 7) ? null : target });
  };
  const offToday = ledger ? ledger.month.slice(0, 7) !== ledger.today.slice(0, 7) : month !== null;
  return (
    <section className="flex flex-col gap-3" data-action="item-ledger">
      <div className="flex flex-col gap-1">
        <h2 className="text-lg font-semibold">{t('iledger.title', 'دفتر {item}', { item: file.item.name })}</h2>
        <p className="text-sm text-ink-muted">
          {stores.length > 1 || !store
            ? t('iledger.subtitle', 'الوارد والصادر شهراً بشهر، الأقدم أوّلاً، والرصيد بعد كلّ سطر.')
            : t('iledger.subtitle.in', 'الوارد والصادر في «{store}» شهراً بشهر، الأقدم أوّلاً، والرصيد بعد كلّ سطر.', { store: store.name })}
        </p>
      </div>
      {stores.length > 1 ? (
        <div role="group" aria-label={t('iledger.stores', 'مخزن الدفتر')} className="flex flex-wrap items-center gap-2">
          {stores.map((entry) => (
            <Button
              key={entry.warehouseId}
              size="sm"
              variant={entry.warehouseId === warehouseId ? 'primary' : 'secondary'}
              aria-pressed={entry.warehouseId === warehouseId}
              onClick={() => set({ wh: entry.warehouseId })}
              data-action="ledger-store-pick"
              data-id={entry.warehouseId}
            >
              {entry.name}
            </Button>
          ))}
        </div>
      ) : null}
      <div className="flex flex-wrap items-center justify-between gap-3">
        {/* بالهاتف السهمان وحدهما حول الشهر (الاسم للقارئ الصوتي)، ومن sm الاسم ظاهر بجانب سهمه، كالرصيد اليوميّ. */}
        <div className="flex items-center gap-2" data-action="ledger-months">
          <Button variant="secondary" onClick={() => goMonth(-1)} disabled={busy || !ledger?.prev} data-action="ledger-prev">
            <ChevronRight aria-hidden="true" className="size-5" />
            <span className="sr-only sm:not-sr-only">{t('iledger.prev', 'الشهر السابق')}</span>
          </Button>
          <span className="whitespace-nowrap px-2 text-center font-semibold" data-action="ledger-month">
            {shownMonth ? ledgerMonthLabel(shownMonth) : '—'}
          </span>
          <Button variant="secondary" onClick={() => goMonth(1)} disabled={busy || !ledger?.next} data-action="ledger-next">
            <span className="sr-only sm:not-sr-only">{t('iledger.next', 'الشهر التالي')}</span>
            <ChevronLeft aria-hidden="true" className="size-5" />
          </Button>
          {offToday ? (
            <Button variant="ghost" onClick={() => set({ month: null })} data-action="ledger-this-month">
              {t('iledger.this_month', 'هذا الشهر')}
            </Button>
          ) : null}
        </div>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" className="size-5 accent-brand-600" checked={voided} onChange={(event) => set({ voided: event.target.checked ? '1' : null })} data-action="ledger-voided" />
          {t('iledger.show_voided', 'أظهر الملغى')}
        </label>
      </div>
      {badMonth ? (
        <Notice tone="info" title={(state.error instanceof RejectedError && state.error.hint) || t('iledger.bad_month', 'لا دفتر لهذا الشهر: اعرض هذا الشهر.')} />
      ) : state.error ? (
        // وفشل القراءة من جديد يُقال فوق الدفتر المعروض (لا يبقى القديم كأنّه الحاليّ بصمت).
        <LoadFailed what={t('iledger.what', 'دفتر المادّة')} error={state.error} onRetry={state.retry} />
      ) : null}
      {ledger ? (
        <>
          <LedgerTable ledger={ledger} />
          {ledger.rows.length === 0 ? (
            <p className="text-sm text-ink-muted" data-action="ledger-quiet">
              {t('iledger.quiet', 'لا حركات في {month}.', { month: ledgerMonthLabel(ledger.month) })}
            </p>
          ) : null}
          {ledger.more ? (
            <p className="text-sm text-ink-muted" data-action="ledger-more">
              {t('iledger.more', 'تُعرض أوّل {n} حركة من الشهر، والمجموع ورصيد آخر الشهر للشهر كلّه.', { n: ledger.rows.length })}
            </p>
          ) : null}
        </>
      ) : !state.error ? (
        <p role="status" className="text-sm text-ink-muted">
          {t('page.loading', 'جارٍ الفتح…')}
        </p>
      ) : null}
    </section>
  );
}
