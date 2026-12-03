// ترتيب الأسماء بأرقامها، مرآة private.natural_key (0041) حرفاً بحرف (فحص تطابق في supabase/tests/hall-order-ledger.test): شاشة الزبون 2026-11-15
// («قاعة 44» قبل «قاعة 5» بترتيب القاعدة حرفاً حرفاً) وصوره 2026-11-30 («قاعة 7» بالتاء المربوطة قبل «قاعه 1… 6» بالهاء). المفتاح نصّ البحث
// (searchable: الأرقام غربية، وبلا تطويل ولا تشكيل، وأشكال الألف والتاء المربوطة والألف المقصورة حرف واحد، واللاتيني صغير، والفراغات فراغ واحد) بعد
// جعل الشرطة والشرطة السفلية فراغاً، ثمّ فراغ بين كلّ حرف غير الفراغ ورقم بعده («قاعه8» كـ«قاعه 8»)، ثمّ كلّ سلسلة أرقام مبطَّنة بأصفار إلى 12 خانة
// («قاعه 5» قبل «قاعه 44») والأطول كما هي؛ ويُقارن بنقطة الشفرة كـcollate "C". منطق صافٍ بلا Intl.
import { searchable } from './normalize';

/** مفتاح ترتيب الاسم كما تحسبه القاعدة (private.natural_key). */
export function naturalKey(name: string): string {
  return searchable(name.replace(/[-_]/gu, ' '))
    .replace(/([^ 0-9])([0-9])/gu, '$1 $2')
    .replace(/[0-9]+/gu, (run) => run.padStart(12, '0'));
}

/** مقارنة بنقطة الشفرة كـcollate "C" (بايتات UTF-8 بترتيب نقاط الشفرة؛ ومقارنة JS بوحدات UTF-16 تخالفه فوق U+FFFF). */
function codePointOrder(a: string, b: string): number {
  const left = Array.from(a);
  const right = Array.from(b);
  for (let i = 0; i < Math.min(left.length, right.length); i += 1) {
    const order = (left[i]?.codePointAt(0) ?? 0) - (right[i]?.codePointAt(0) ?? 0);
    if (order !== 0) return order;
  }
  return left.length - right.length;
}

/** «قاعه 5» قبل «قاعه 44»، و«قاعة 7» بين «قاعه 6» و«قاعه 44»، و«قاعه8» كـ«قاعه 8»؛ والمتساويان بالمفتاح بالاسم نفسه. */
export function naturalCompare(a: string, b: string): number {
  return codePointOrder(naturalKey(a), naturalKey(b)) || codePointOrder(a, b);
}
