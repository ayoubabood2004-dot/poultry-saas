import type { ReactNode } from 'react';
import { BORDER, headClass, ofcHead, type Column, type HeadParts } from './DataTable';
import './groupedHead.css';

/**
 * رأس الجدول بسطرين لأعمدة بمجموعة (Column.group، عقد 0042: ورقة البيّاض وتقرير الشهر، «الإنتاج» فوق «كارتون | طبقة»)، تمرّره الصفحة لـDataTable
 * (headRows). ملفّ وحده في حزمة القاعات، لا في حزمة الجدول المحفوظة للعمل بلا نت (حجم التثبيت المسبق، درس 2026-11-24): جدول الحقل المحفوظ رأسه سطر واحد.
 * الرأس كلّه ثابتٌ فوق ما يُمرَّر (thead، لا كلّ خلية: خلية السطر الثاني الثابتة كانت تغطّي الأوّل؛ groupedHead.css على الصفحة)، والعمود بلا مجموعة
 * بارتفاع السطرين، وعنوان المجموعة فوق أعمدتها في الوسط. وخلية السطر الثاني آخرَ سطرها ولها عمودٌ بعدها (الملاحظات بارتفاع السطرين) تحتفظ بخطّ نهايتها:
 * «آخر سطره بلا خطّ» للعمود الأخير في الجدول وحده (data-mid للرسميّ في official.css).
 */
export function groupedHead<Row>({ columns, official, size, head, grid }: HeadParts<Row>): ReactNode {
  const runs: { group: string | undefined; columns: Column<Row>[] }[] = [];
  for (const column of columns) {
    const last = runs[runs.length - 1];
    if (last && column.group !== undefined && last.group === column.group) last.columns.push(column);
    else runs.push({ group: column.group, columns: [column] });
  }
  const lastKey = columns[columns.length - 1]?.key;
  const sticky = (column: Column<Row>) => (column.sticky ? 'sticky start-0 z-[2] ' : '');
  return (
    <thead className="sticky top-0 z-[2]" data-grouped="true">
      <tr>
        {runs.map((run) =>
          run.group === undefined
            ? run.columns.map((column) => (
                <th
                  key={column.key}
                  scope="col"
                  rowSpan={2}
                  className={official ? `${sticky(column)}${ofcHead(column)}` : `${sticky(column)}${BORDER} bg-surface-2 ${head} font-semibold ${headClass(column, size)}`}
                  {...grid?.head?.(column)}
                >
                  {column.header}
                </th>
              ))
            : (
                <th
                  key={`group:${run.columns[0]?.key ?? ''}`}
                  scope="colgroup"
                  colSpan={run.columns.length}
                  className={official ? 'text-center' : `${BORDER} bg-surface-2 ${head} font-semibold text-center`}
                  data-group-head="true"
                >
                  {run.group}
                </th>
              ),
        )}
      </tr>
      <tr>
        {columns
          .filter((column) => column.group !== undefined)
          .map((column) => {
            const mid = column.key !== lastKey;
            return (
              <th
                key={column.key}
                scope="col"
                className={
                  official ? `${sticky(column)}${ofcHead(column)}` : `${sticky(column)}${mid ? 'border-b border-e border-line' : BORDER} bg-surface-2 ${head} font-semibold ${headClass(column, size)}`
                }
                data-mid={official && mid ? 'true' : undefined}
                {...grid?.head?.(column)}
              >
                {column.header}
              </th>
            );
          })}
      </tr>
    </thead>
  );
}
