import { useState, type RefObject } from 'react';
import { Button } from '../../components/ui/Button';
import type { ExportKind } from '../../components/ui/DataTable';
import { toast } from '../../components/ui/Toast';
import { t } from '../../lib/i18n';
import { quietly } from '../../lib/pwa/recovery';

// «إكسل» و«PDF» بالهاتف (مراجعة المرحلة ٢، X4؛ كلمة المالك 2026-12-05: «ملف اكسل وملف بي دي اف لكل شيء»): دون 640 تُعرض البطاقات ويُخفى الجدول
// بشريطه (أقسام المخزن في WarehousePage، وتبويب المشتريات في بطاقة المادّة)، فهذا الشريط للهاتف وحده (sm:hidden) فوق البطاقات يصدّر الجدول المخفيّ
// نفسه بخصائص شريطه في آخر رسم (exportIn في حزمة التصدير: العنوان والنطاق وأنواع الأعمدة وتحميل الكلّ)، فملفّ الهاتف ملفّ الحاسوب. وشكله شكل شريط
// الجدول: زرّان ثانويّان بارتفاع الإصبع (h-11)، والجاري «يُجهَّز…» والزرّان معطّلان حتى ينتهي، ولا يُطبع. وحزمة التصدير تُستورد ساعة الضغط استيراداً
// اختياريّاً (quietly) كشريط الجدول؛ وفشلها جملةٌ بحال الاتّصال: بلا اتّصال «يحتاج اتصالاً»، وباتّصال (نسخةٌ قديمة بعد تحديث) «أعد تحميل الصفحة».

/** الشريط؛ table غلاف الجدول المخفيّ (فيه DataTable بشريطه). */
export function PhoneExport({ table }: { table: RefObject<HTMLElement | null> }) {
  const [busy, setBusy] = useState<ExportKind | null>(null);
  return (
    <div className="flex justify-end gap-2 sm:hidden print:hidden" data-action="phone-export">
      {(['xlsx', 'pdf'] as const).map((kind) => (
        <Button
          key={kind}
          variant="secondary"
          busy={busy === kind}
          disabled={!!busy}
          data-action={`phone-${kind}`}
          onClick={() => {
            setBusy(kind);
            quietly(() => import('../../lib/export/run'))
              .then(
                // الغلاف ساعة وصول الحزمة (لا ساعة الضغط)، وغيابه تنبيه فشلٍ من exportIn لا ضغطةٌ صامتة.
                (exporter) => exporter.exportIn(kind, table.current),
                () =>
                  toast({
                    tone: 'warning',
                    title: navigator.onLine === false ? t('export.offline', 'التصدير يحتاج اتصالاً أوّل مرّة') : t('export.reload', 'تعذّر تحميل التصدير: أعد تحميل الصفحة ثمّ حاول مرّة أخرى'),
                  }),
              )
              .finally(() => setBusy(null));
          }}
        >
          {busy === kind ? t('export.busy', 'يُجهَّز…') : kind === 'pdf' ? 'PDF' : t('export.xlsx', 'إكسل')}
        </Button>
      ))}
    </div>
  );
}
