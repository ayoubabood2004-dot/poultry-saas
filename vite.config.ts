import { readFileSync } from 'node:fs';
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

const pkg = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8')) as { version: string };
const appVersion = `${pkg.version}+${Date.now().toString(36)}`;

// اسم التطبيق بالـmanifest ثابت قبل JS، فهو برّا t() باستثناء مسمّى (i18n-guard يمسح src/ بس ويطبع ذلك).
const APP_NAME = 'نظام الدواجن';
const APP_SHORT_NAME = 'الدواجن';
const SURFACE_LIGHT = '#f3f8fd';

/** حزمة الجدول المحفوظة (DataTable) التي يستورد شريطها حزمة التصدير (المرحلة ٢ «ت»). */
const TABLE_CHUNK = /^assets\/DataTable-[\w-]+\.js$/;

/**
 * استيراد حزمة التصدير من حزمة الجدول بلا قائمة تحميل مسبق (المرحلة ٢ «ت»). resolveDependencies (تحت) يشيل منها الحزم، ويبقى فيها CSS الإقلاع وحده: حزمة
 * التصدير تستورد من حزمة الإقلاع، وVite لا يدع ملفّ CSS يُشال من القائمة. وCSS الإقلاع محمَّلٌ دائماً (index.html يربطه)، فكتابته في الحزمة المحفوظة (جدول
 * أسماء ونداؤه، نحو 130 بايتاً) بلا نفع؛ هنا يُشال بعد أن يكتب Vite الحزمة. والبناء يفشل بصوت إن بقي في القائمة غير CSS الإقلاع أو تغيّر شكل ما يكتبه
 * Vite: لا يُشال بصمت ملفّ CSS تحتاجه حزمة التصدير (CSS حزمة كسولة لا يُحمَّل إلّا من هذه القائمة).
 */
function tablePreloadFree(): Plugin {
  return {
    name: 'table-preload-free',
    apply: 'build',
    generateBundle: {
      order: 'post',
      handler(_options, bundle) {
        const boot = new Set<string>();
        for (const file of Object.values(bundle)) if (file.type === 'chunk' && file.isEntry) file.viteMetadata?.importedCss.forEach((css) => boot.add(css));
        for (const file of Object.values(bundle)) {
          if (file.type !== 'chunk' || !TABLE_CHUNK.test(file.fileName) || !file.code.includes('__vite__mapDeps')) continue;
          const head = /^const __vite__mapDeps=\(i,m=__vite__mapDeps,d=\(m\.f\|\|\(m\.f=(\[[^\]]*\])\)\)\)=>i\.map\(i=>d\[i\]\);\n/.exec(file.code);
          const deps = head ? (JSON.parse(head[1] ?? '[]') as string[]) : [];
          if (!head || !deps.every((dep) => boot.has(dep))) this.error(`${file.fileName}: قائمة التحميل المسبق فيها غير CSS الإقلاع (${deps.join('، ')}) أو تغيّر شكلها`);
          file.code = file.code.slice(head[0].length).replace(/__vite__mapDeps\(\[[\d,]*\]\)/g, '[]');
          if (file.code.includes('__vite__mapDeps')) this.error(`${file.fileName}: نداءٌ لقائمة التحميل المسبق بقي بعد شيلها`);
        }
      },
    },
  };
}

export default defineConfig({
  define: {
    __APP_VERSION__: JSON.stringify(appVersion),
  },
  build: {
    // pwa-guard وbundle-guard يقرون dist/.vite/manifest.json حتى يعرفون حزمة الإقلاع وتوابعها.
    manifest: true,
    // 0027 (بند «التقارير» في الشريط بأيقونته، حزمة الإقلاع على بعد 86 بايتاً من حدّها): بلا polyfill الـmodulepreload. index.html بلا أيّ
    // <link rel="modulepreload"> (الإقلاع ملف JS واحد)، والتحميل المسبق للحزم الكسولة باقٍ: مساعد Vite (__vitePreload) يكتشف دعم
    // modulepreload ويرجع إلى rel=preload حيث لا يُدعم (detectScriptRel)، بدل polyfill يجلب الروابط نفسها بـfetch. المقيس: الإقلاع 283
    // بايتاً gzip أصغر.
    // وتصدير الجداول (المرحلة ٢ «ت»): شريط كلّ جدول يستورد حزمة التصدير (lib/export/run، باسم stores-admin تحت) بـimport() ساعة الضغط من حزمة
    // الجدول المحفوظة؛ وقائمة ما يُحمَّل معها مسبقاً (حزمتها وما تستورده) كانت تُكتب أسماءً في حزمة الجدول فتكبر التثبيت المسبق بلا نفع للعمل بلا نت (الحزم
    // مستثناة). فالقائمة فارغة هنا وحدها، وحزمة التصدير تجلب ما تستورده حين تُحمَّل (ضغطة تنتظر طلباً ثانياً). وCSS لا يُشال هنا (Vite لا يدعه):
    // أنماط الورقة (lib/export/paper.css) تُستورد بـimport() من حزمة التصدير نفسها، وCSS الإقلاع الباقي يشيله tablePreloadFree.
    modulePreload: {
      polyfill: false,
      resolveDependencies: (_file, deps, { hostId }) => (TABLE_CHUNK.test(hostId) ? [] : deps),
    },
    rollupOptions: {
      output: {
        // الحزمة المشتركة لشاشتي البيانات الأساسية (المرحلة 1 WP2، بيها repo/inventory.ts) والحزم المشتركة لشاشات الحسابات (WP3:
        // repo/parties.ts وrepo/cash.ts وقطع pages/accounts ومكوّنات الكشف والمبلغ) باسم ثابت، حتى استثناؤها من التثبيت المسبق يبقى
        // بالاسم. الاسم بس يتغيّر؛ تقسيم الحزم كما يقرّره Rollup (manualChunks كان يسحب وحدات الإقلاع ويّاها).
        // و«المخزن ببساطة» (0017): repo/purchases.ts يستورده المخزون والمعمل معاً فينفصل حزمةً لحاله؛ اسمها stores-admin أيضاً حتى
        // تبقى خارج التثبيت المسبق بالاستثناء نفسه (الشاشتان المستوردتان مستثناتان بالاسم، وحزمة محفوظة لا تستوردها).
        // و«القاعات بين يديك» (0026): حزمة القاعات (مستثناة بالاسم) تشارك المخزن والمعمل أنواع المواد وأسماءها (domain/stores وlib/storeLabels)
        // و«ما يُصرف» (repo/flockIssues)، فتنفصل حزماً مشتركة بين حزم مستثناة وحدها؛ اسمها stores-admin حتى تبقى خارج التثبيت المسبق
        // (pwa-guard يرفض حزمة محفوظة تستورد حزمة مستثناة، فلو استوردتها شاشة محفوظة يوماً فشل البناء بصوت).
        // و«بيع الطيور وإغلاق الدورة» (0028): مرآة التذكرة والفاتورة (domain/weighTicket، وتوزيعها بأكبر الباقي domain/allocation الذي يستورده الاستلام
        // وتصحيح السعر في المخزون) تستوردها حزمة القاعات (التذكرة) وحزمة المخزون (فاتورة الطيور)، وrepo/weighTickets إن قرأت الفاتورة تذكرتها به؛ فالحزمة
        // المشتركة بين المستثناتين باسم stores-admin. وdomain/amountWords (المبلغ كتابةً) تشترك فيه فاتورة الطيور والسندات (المخزون والحسابات)، فاسمه
        // accounts-office كقطع الحسابات.
        // و«أرسل صورة» (عقد 0031 للقاعات ثمّ عقد 0033 لفاتورة البيع): html-to-image ومساعدها (pages/halls/reportImage) تستوردهما حزمتا القاعات والمخزون معاً،
        // فالحزمة المشتركة بينهما باسم stores-admin بالاسم الصريح (لا بمصادفة أنّ Rollup يضمّهما إلى حزمة مشتركة فيها domain/stores): المكتبة الثقيلة لا
        // تدخل التثبيت المسبق.
        // و«رتّب القاعات» (0041): منطق الترتيب بالسحب (domain/arrange) وخطّافه (lib/arrangeDrag: السحب على النافذة كلّها والتركيز بعد السهم) تستوردهما
        // نافذتا «رتّب» في حزمتي المخزن والقاعات المستثناتين، فالحزمة المشتركة بينهما باسم stores-admin صراحةً كذلك.
        // و«إكسل وPDF لكلّ جدول» (المرحلة ٢ «ت»): حزمة التصدير (lib/export: القراءة وإكسل والورقة والإرسال) مدخلٌ ديناميكيّ يستورده شريط كلّ جدول ساعة
        // الضغط، وأنماط ورقتها (lib/export/paper.css) مدخلٌ ديناميكيّ منها؛ اسمهما stores-admin (القاعدة قبل اسم المدخل الديناميكيّ) فيبقيان خارج التثبيت
        // المسبق، وملفّ CSS الأنماط باسمه أيضاً (assetFileNames). والتصدير يحتاج الخادم أوّل مرّة (الشريط يقول ذلك بلا نت).
        // و«التقرير المكتوب» (ق في المرحلة ٢، StoryPage المستثناة بالاسم): يقرأ بقرّاء القاعات (hallReports وhallSheet) والمخزن (dayBalance وbirdSales)
        // والحسابات (money)، فتنفصل حزماً مشتركة بينه وبين حزم القاعات والمخزن والحسابات المستثناة وحدها؛ والبقيّة التي تتركها في حزمة stores-admin القائمة
        // حين يأخذ منها repo/purchases (BackButton وأيقوناته) باسمها كذلك. اسمها stores-admin (والمال accounts-office كقطع الحسابات) حتى تبقى خارج التثبيت المسبق.
        chunkFileNames: (chunk) => {
          const ids = chunk.moduleIds.map((id) => id.replace(/\\/g, '/'));
          if (ids.some((id) => /\/src\/lib\/export\//.test(id))) return 'assets/stores-admin-[hash].js';
          if (chunk.isDynamicEntry) return 'assets/[name]-[hash].js';
          if (ids.some((id) => /\/src\/(lib\/repo\/(inventory|purchases|flockIssues|weighTickets)|domain\/(stores|weighTicket|allocation|arrange)|lib\/(storeLabels|arrangeDrag))\.ts$/.test(id))) return 'assets/stores-admin-[hash].js';
          if (ids.some((id) => /\/node_modules\/html-to-image\/|\/src\/pages\/halls\/reportImage\.ts$/.test(id))) return 'assets/stores-admin-[hash].js';
          if (ids.some((id) => /\/src\/(lib\/repo\/(parties|cash)\.ts|domain\/amountWords\.ts|pages\/accounts\/[^/]+\.tsx|components\/ui\/(LedgerTable|MoneyInput|SideToggle|DayField)\.tsx)$/.test(id))) return 'assets/accounts-office-[hash].js';
          if (ids.some((id) => /\/src\/(lib\/repo\/(hallReports|hallSheet|dayBalance|birdSales)\.ts|components\/ui\/BackButton\.tsx)$/.test(id))) return 'assets/stores-admin-[hash].js';
          if (ids.some((id) => /\/src\/lib\/repo\/money\.ts$/.test(id))) return 'assets/accounts-office-[hash].js';
          return 'assets/[name]-[hash].js';
        },
        // الافتراض نفسه (assets/[name]-[hash][extname]) إلّا CSS حزمة التصدير (أنماط الورقة، lib/export/paper.css): باسم stores-admin كحزمتها. وVite
        // ينادي هذه الدالّة لنفسه بأصلٍ بلا originalFileNames (مجلّد CSS، getCssAssetDirname)، فغيابها ممكن رغم النوع.
        assetFileNames: (asset) => {
          const sources: readonly string[] | undefined = asset.originalFileNames;
          return (sources ?? []).some((file) => /^src\/lib\/export\//.test(file.replace(/\\/g, '/'))) ? 'assets/stores-admin-[hash][extname]' : 'assets/[name]-[hash][extname]';
        },
      },
    },
  },
  plugins: [
    react(),
    tablePreloadFree(),
    VitePWA({
      // التحديث بإذن الشاشة: ماكو إعادة تحميل تمسح نموذجاً. التسجيل بـworkbox-window مباشرةً
      // (src/lib/pwa/update.ts)، لأن مستمع virtual:pwa-register يعيد التحميل بكل نافذة بلا شرط.
      registerType: 'prompt',
      injectRegister: false,
      strategies: 'generateSW',
      filename: 'sw.js',
      manifestFilename: 'manifest.webmanifest',
      // الأيقونات برّا التثبيت المسبق: الافتراض js,wasm,css,html بس، والخط woff2 مضاف بالاسم.
      includeManifestIcons: false,
      manifest: {
        id: '/',
        name: APP_NAME,
        short_name: APP_SHORT_NAME,
        description: 'إدارة مشاريع الدواجن: المعمل والحقول والمفقس والمخازن والحسابات',
        lang: 'ar',
        dir: 'rtl',
        start_url: '/',
        scope: '/',
        display: 'standalone',
        background_color: SURFACE_LIGHT,
        theme_color: SURFACE_LIGHT,
        icons: [
          { src: '/pwa-192x192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
          { src: '/pwa-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
          { src: '/maskable-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        // الجولة لازم تنفتح بلا نت: كل حزم JS وCSS (الكسولة ويّاها) والخط. المجموع بسقف مقيس (pwa-guard).
        globPatterns: ['**/*.{js,wasm,css,html,woff2}'],
        // المكتبات الثقيلة تنستثنى هنا بالاسم، وما يكون منها شي تحتاجه الجولة. ونفس القائمة بـpwa-guard (NOT_PRECACHED).
        // المرحلة 1 WP2: شاشتا البيانات الأساسية (المواد، وإعدادات المنشأة) وحزمتهما: ما تشتغل بلا نت أصلاً (تقرا وتكتب
        // بالخادم بس)، وبالتثبيت المسبق كانت تعبر سقفه المقيس (817,500) بحدود 50 كيلوبايت. الاستثناء سؤال مفتوح للمالك (A4)،
        // مكتوب بـDECISIONS «السقوف المقيسة» 2026-10-27 (مو موافقة)؛ وpwa-guard يطلب سطره هناك، ويمنع حزمة محفوظة تستورد وحدة
        // منها، وحزمة مستثناة يحفظها sw.js (القائمتان افترقتا).
        // WP3: قسم الحسابات والصناديق بمسار واحد (AccountsRoutes، JS وملف الطباعة CSS) وحزمته المشتركة لو انقسمت
        // (accounts-office)، بنفس القاعدة (DECISIONS «السقوف المقيسة»). وWP4: المخزون بمسار واحد (StockRoutes).
        globIgnores: [
          '**/ItemsPage-*.js',
          '**/OrgSettingsPage-*.js',
          // و«إكسل وPDF لكلّ جدول» (المرحلة ٢ «ت»): حزمة التصدير وملفّ CSS أنماط ورقتها بالاسم نفسه.
          '**/stores-admin-*.{js,css}',
          '**/AccountsRoutes-*.{js,css}',
          '**/accounts-office-*.{js,css}',
          // WP4: المخزون بمسار واحد (اللوحات وبطاقة المادّة والافتتاح والتحويل، StockRoutes)، بنفس القاعدة.
          '**/StockRoutes-*.{js,css}',
          // 0015: المعمل بمسار واحد (الخلطات ودفعة الإنتاج، MillRoutes): الإنتاج يسحب من دفعات حقيقية ببصمة معاينة من
          // الخادم، فلا يعمل بلا نت أصلاً؛ بنفس قاعدة المالك (DECISIONS «السقوف المقيسة»).
          '**/MillRoutes-*.{js,css}',
          // 0026: القاعات (/halls/*: الإضافة والتأشير والتقويم والتقرير وجدول اللقاحات) تحتاج الخادم كلّها، بنفس القاعدة.
          '**/HallsRoutes-*.{js,css}',
          // 0027: «التقارير» صفحة مداخل تقارير تُقرأ من الخادم كلّها (تقرير القاعات اليومي وتقارير الدورات)، بنفس القاعدة.
          '**/ReportsPage-*.{js,css}',
          // «التقرير المكتوب» (ق في المرحلة ٢، /reports/story): ما جرى في يوم أو شهر من قرّاء الخادم كلّها، بنفس القاعدة.
          '**/StoryPage-*.{js,css}',
        ],
        // صريحاً: vite-plugin-pwa يفعّله بس ويّا autoUpdate، وبلاه الصفحة اللي ثبّتت الخدمة العاملة ما تنمسك.
        clientsClaim: true,
        skipWaiting: false,
        cleanupOutdatedCaches: true,
        navigateFallback: '/index.html',
        // نقاط الخادم ما تنبلع: الطلب لازم يطلع من الجهاز (بـdoctorVet ويبهوك انبلع مرّتين).
        navigateFallbackDenylist: [/^\/api\//],
      },
    }),
  ],
});
