import { Num } from '../../components/ui/DataTable';
import { eggParts, signedPart } from '../../domain/eggs';
import { fmtCounted, fmtInt } from '../../lib/format';
import { t } from '../../lib/i18n';

// البيض بالكارتون والطبقة على الشاشة (عقد 0042 «الوحدات»): القاعدة بالبيضة، وهنا الجملة والخانة. ملف صغير مشترك بين الجولة وجدول الحقل (محفوظين للفتح
// بلا نت) وورقة القاعة (حزمة القاعات)، حتى لا تجرّ إحداها الأخرى إلى حزمتها.

const counted = (n: number, label: string, one: string, two: string, few: string, many: string): string => fmtCounted(BigInt(n) * 1000n, label, { one, two, few, many });

/** «كارتون واحد»، «كارتونان»، «5 كراتين»، «25 كارتوناً»، «100 كارتون». */
export const cartonsText = (n: number): string =>
  counted(n, t('eggs.carton', 'كارتون'), t('eggs.carton.one', 'كارتون واحد'), t('eggs.carton.two', 'كارتونان'), t('eggs.carton.few', 'كراتين'), t('eggs.carton.many', 'كارتوناً'));

/** «طبقة واحدة»، «طبقتان»، «4 طبقات»، «11 طبقة». */
export const traysText = (n: number): string =>
  counted(n, t('eggs.tray', 'طبقة'), t('eggs.tray.one', 'طبقة واحدة'), t('eggs.tray.two', 'طبقتان'), t('eggs.tray.few', 'طبقات'), t('eggs.tray.many', 'طبقة'));

/** «بيضة واحدة»، «بيضتان»، «12 بيضة». */
export const eggCountText = (n: number): string =>
  counted(n, t('eggs.egg', 'بيضة'), t('eggs.egg.one', 'بيضة واحدة'), t('eggs.egg.two', 'بيضتان'), t('eggs.egg.few', 'بيضات'), t('eggs.egg.many', 'بيضة'));

/**
 * البيض جملةً بالكارتون والطبقة: «25 كارتوناً و4 طبقات»، وما لا يكمل طبقة بيضاً بعدها («و12 بيضة»)، والصفر «صفر»، والسالب «سالب 5 كراتين و8 طبقات»
 * (الرصيد قد يكون سالباً، عقد 0042 «ج»).
 */
export function eggsPhrase(eggs: number): string {
  const parts = eggParts(eggs);
  const pieces = [parts.cartons > 0 ? cartonsText(parts.cartons) : null, parts.trays > 0 ? traysText(parts.trays) : null, parts.rest > 0 ? eggCountText(parts.rest) : null].filter(
    (piece): piece is string => piece !== null,
  );
  const amount = pieces.length === 0 ? t('eggs.zero', 'صفر') : pieces.reduce((done, next) => t('eggs.and', '{a} و{b}', { a: done, b: next }));
  return parts.negative ? t('eggs.negative', 'سالب {amount}', { amount }) : amount;
}

/**
 * خانة جزءٍ من البيض في جدول (كارتون أو طبقة، والوحدة في رأس العمود): العدد بإشارة الكلّ (−5 و−8 لرصيد سالب)، وما لا يكمل طبقة كلمةٌ تحت خانة الطبقات
 * («و12 بيضة»: لا يختفي).
 */
export function EggPart({ eggs, part }: { eggs: number; part: 'cartons' | 'trays' }) {
  const parts = eggParts(eggs);
  const n = signedPart(parts, part === 'cartons' ? parts.cartons : parts.trays);
  return (
    <>
      <Num>{fmtInt(n)}</Num>
      {part === 'trays' && parts.rest > 0 ? (
        <span className="block text-xs text-ink-muted" data-action="egg-rest" data-export-note="">
          {parts.negative ? t('eggs.rest.negative', 'وسالب {eggs}', { eggs: eggCountText(parts.rest) }) : t('eggs.rest', 'و{eggs}', { eggs: eggCountText(parts.rest) })}
        </span>
      ) : null}
    </>
  );
}
