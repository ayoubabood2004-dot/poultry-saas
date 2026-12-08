import { RefreshCw } from 'lucide-react';
import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { fmtMoment } from '../../lib/format';
import { t } from '../../lib/i18n';
import { onlineStore } from '../../lib/online';
import { dirtyStore } from '../../lib/pwa/dirty';
import { enter, newVisit, shownStore } from '../../lib/repo/kept';
import { useStore } from '../../lib/store';
import { Button } from '../ui/Button';
import { Notice } from '../ui/Notice';

/**
 * شريط نسخ القراءة (المرحلة ٣ «ن»): يظهر حين عُرض في هذه الصفحة شيءٌ من نسخة الجهاز، ووقته أقدم نسخة معروضة. حين يعود الاتصال لا قراءة تلقائية (تطوي
 * حالة الأبناء، دروس WP5 وWP6): زرّ «اقرأ الصفحة من جديد» يعيد تركيب الصفحة، ومعطّل ما دام في النافذة نموذج لم يُحفظ. ولا يُطبع (0022).
 * وحالٌ ثالثة (cut): كلّ ما عُرض عُرض والجهاز متّصل (تعذّر الخادم أو انقطع جوابه، كإشارة ضعيفة في الحقل)، فلا يقول «عاد الاتصال» عن اتصالٍ لم ينقطع.
 */
export default function KeptBanner({ onReread }: { onReread: () => void }) {
  const { pathname } = useLocation();
  const state = useStore(shownStore);
  const online = useStore(onlineStore);
  const dirty = useStore(dirtyStore);
  // كلّ دخول إلى صفحة زيارة جديدة: ما عُرض في زيارة سابقة للمسار نفسه لا يُنسب إلى هذه.
  useEffect(() => {
    enter(pathname);
  }, [pathname]);
  const shown = state.path === pathname ? state.shown : [];
  if (shown.length === 0) return null;
  const time = fmtMoment(Math.min(...shown.map((entry) => entry.at)));
  if (!online) {
    return (
      <div className="print:hidden" data-kept-banner="offline">
        <Notice tone="warning" title={t('kept.offline.title', 'بلا اتصال: المعروض آخر ما قُرئ على هذا الجهاز ({time}).', { time })}>
          {t('kept.offline.detail', 'ما يُكتب في ورقة القاعة والجولة يُحفظ ويُرسل حين يعود الاتصال، وغيره ينتظر الاتصال.')}
        </Notice>
      </div>
    );
  }
  const cut = shown.every((entry) => entry.cut);
  return (
    <div className="print:hidden" data-kept-banner={cut ? 'cut' : 'online'}>
      <Notice
        tone={cut ? 'warning' : 'info'}
        title={
          cut
            ? t('kept.cut.title', 'تعذّر الوصول إلى الخادم: المعروض آخر ما قُرئ على هذا الجهاز ({time}).', { time })
            : t('kept.online.title', 'عاد الاتصال، والمعروض ما زال آخر ما قُرئ على الجهاز ({time})', { time })
        }
        action={
          <Button
            variant="secondary"
            size="sm"
            icon={<RefreshCw aria-hidden="true" className="size-4" />}
            disabled={dirty}
            onClick={() => {
              newVisit();
              onReread();
            }}
            data-action="kept-reread"
          >
            {t('kept.reread', 'اقرأ الصفحة من جديد')}
          </Button>
        }
      >
        {dirty ? t('kept.save_first', 'احفظ ما كتبت أوّلاً') : null}
      </Notice>
    </div>
  );
}
