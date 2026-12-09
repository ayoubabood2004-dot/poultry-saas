import type { ReactNode } from 'react';
import { Button } from '../../../components/ui/Button';
import { Dialog } from '../../../components/ui/Dialog';
import { Field } from '../../../components/ui/Field';
import { Notice } from '../../../components/ui/Notice';
import { Segmented, type SegmentedOption } from '../../../components/ui/Segmented';
import { toWesternDigits } from '../../../domain/normalize';
import { describeError } from '../../../lib/errors';
import { t } from '../../../lib/i18n';
import { useDirtyForm } from '../../../lib/pwa/dirty';
import { FrozenAttempt } from '../shared';
import type { PendingWrite } from './pending';

// قطع نوافذ الأقسام: خانة الرقم (الأرقام الشرقية تنقلب لحظة الكتابة، والرقم يُقرأ رجوعاً تحتها)، وجملة الفشل بتلميح الخادم، ونافذة الطلب
// المجمَّد (لا تُعدَّل معطياته، والإعادة بها وحدها).

export function NumberField({ id, label, value, onChange, hint, error, integer = false }: { id: string; label: string; value: string; onChange: (text: string) => void; hint?: string | null; error?: string | null; integer?: boolean }) {
  return (
    <Field id={id} label={label} hint={hint ?? undefined} error={error}>
      <input
        id={id}
        inputMode={integer ? 'numeric' : 'decimal'}
        autoComplete="off"
        dir="ltr"
        className="input text-end tabular-nums"
        value={value}
        aria-invalid={Boolean(error) || undefined}
        onChange={(event) => onChange(toWesternDigits(event.target.value))}
      />
    </Field>
  );
}

/**
 * أرقام صغيرة في بطاقات كشريط الأرقام (StatStrip بالأصناف نفسها): StatStrip في حزمة المخزون وحدها، واستيراده من حزمة الحسابات يفصله حزمةً مشتركة
 * باسمٍ يحفظه التثبيت المسبق (درس 2026-11-24).
 */
export function Stats({ stats, action }: { stats: readonly { key: string; label: string; value: ReactNode }[]; action?: string }) {
  return (
    <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4" data-action={action}>
      {stats.map((stat) => (
        <div key={stat.key} className="card p-3" data-stat={stat.key}>
          <dt className="text-xs text-ink-muted">{stat.label}</dt>
          <dd className="text-lg font-semibold">{stat.value}</dd>
        </div>
      ))}
    </dl>
  );
}

/** اختيار بأزرار (Segmented) بعنوانه فوقه كالخانات. */
export function Choice<T extends string>({ label, options, value, onChange }: { label: string; options: readonly SegmentedOption<T>[]; value: T; onChange: (value: T) => void }) {
  return (
    <div className="flex flex-col gap-1.5">
      <span className="text-sm font-medium text-ink">{label}</span>
      <Segmented label={label} options={options} value={value} onChange={onChange} />
    </div>
  );
}

export function Failure({ error }: { error: unknown }) {
  if (!error) return null;
  const { title, detail } = describeError(error);
  return (
    <Notice tone="danger" title={title}>
      {detail}
    </Notice>
  );
}

/** خادمٌ قبل 0044 (دوالّ الأقسام غائبة): جملة بدل الخطأ. */
export function SectionsMissing() {
  return <Notice tone="info" title={t('acs.missing.title', 'أقسام الحسابات لم تُفعَّل على الخادم بعد')}>{t('acs.missing.detail', 'تعمل حين تُحدَّث قاعدة البيانات.')}</Notice>;
}

export function Loading() {
  return (
    <p role="status" className="py-6 text-center text-sm text-ink-muted">
      {t('page.loading', 'جارٍ الفتح…')}
    </p>
  );
}

/**
 * نافذة طلبٍ لم تُعرف نتيجته: الجملة كما أُرسلت، و«أعد المحاولة» بالوسائط نفسها، و«لاحقاً» تغلقها ويبقى محفوظاً. والنافذة «فيها ما لم يُحفظ» ما دامت
 * مفتوحة (درس 2026-11-10، UIF-2): التحديث لا يعيد تحميلها، فطلبٌ في ذاكرة التبويب وحدها (التخزين يرفض) لا يضيع ويُعاد بمرجع جديد.
 */
export function FrozenWriteDialog({ title, pending, busy, failure, onRetry, onClose }: { title: string; pending: PendingWrite; busy: boolean; failure: unknown; onRetry: () => void; onClose: () => void }) {
  useDirtyForm(true);
  return (
    <Dialog
      open
      onClose={onClose}
      title={title}
      locked={busy}
      footer={
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button variant="secondary" onClick={onClose} disabled={busy}>
            {t('attempt.later', 'لاحقاً')}
          </Button>
          <Button busy={busy} onClick={onRetry} data-action="acs-retry">
            {t('attempt.retry', 'أعد المحاولة')}
          </Button>
        </div>
      }
    >
      <div className="flex flex-col gap-4">
        <FrozenAttempt sent={{ input: null, summary: pending.summary }} />
        <Failure error={failure} />
      </div>
    </Dialog>
  );
}
