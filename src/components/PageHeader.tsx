import type { ReactNode } from 'react';

/**
 * رأس الصفحة: العنوان وأزرارها. حين لا يبقى للعنوان بجانب الأزرار 12rem تنزل الأزرار تحته وتلتفّ هي (كلمة المالك 2026-12-03: «بحيث ما يخلي فراغات او
 * مساطرة نضطر نحركها»): كانت الأزرار لا تنكمش (shrink-0) فخرج شريط كشف الجهة بعرض 768 عن الشاشة 32 نقطة، وصارت للصفحة كلّها مسطرة. والعنوان أساسه
 * صفر ويملأ ما بقي (flex-1)، فما كان يتّسع بانكماش العنوان (شرحٌ في سطرين بجانب «أضف مادّة») كما كان نقطةً بنقطة؛ والهاتف عمودٌ كما كان (flex-wrap في عمود
 * بلا ارتفاع لا يلفّ، و0% من ارتفاع غير محدّد أساسه المحتوى). والأصناف موجودة فلا يكبر CSS الإقلاع.
 */
export function PageHeader({ title, subtitle, actions }: { title: string; subtitle?: ReactNode; actions?: ReactNode }) {
  return (
    <header className="flex flex-col flex-wrap gap-3 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-48 flex-1">
        <h1 className="text-2xl font-semibold">{title}</h1>
        {subtitle ? <p className="mt-1 text-ink-muted">{subtitle}</p> : null}
      </div>
      {actions ? <div className="flex min-w-0 flex-wrap gap-2">{actions}</div> : null}
    </header>
  );
}
