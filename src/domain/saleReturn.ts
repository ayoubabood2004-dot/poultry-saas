import { mulDivRound0, mulDivRound2, MILLI_PER_UNIT, type Fils, type Milli } from './money';
import { baseQtyOf } from './saleInvoice';

// مرآة حساب سطر المرتجع (عقد 0046 «أ. المبالغ»، private.sale_return_split) للعرض الحيّ في نافذة المرتجع وحدها: الخادم يحسب ويحفظ، ويقارن ما أرسلته
// الشاشة بما حسبه تحت أقفاله (stale_return). «الباقي» = سطر البيع − مجموع سطور المرتجعات المرحَّلة عليه (FOUNDATION 584، والقاعدة 25: من الصافي).
// الكمية المكتوبة q بوحدة السطر: إن ساوت الباقي بوحدته فالباقي كلّه بالضبط (الكمية بالأساس والصافي والكلفة)، وإلّا فالأساس round(q × المعامل، 3)
// والمبلغ _mul_div_round0(الأساس، صافي الباقي، أساس الباقي) والكلفة _mul_div_round2 بالنسبة نفسها؛ فمجموع المرتجعات = السطر بالضبط حين يُرجَع كلّه.

export interface ReturnLeft {
  /** ما بقي بوحدة السطر. */
  unitQty: Milli;
  /** ما بقي بوحدة الأساس. */
  qtyBase: Milli;
  /** ما بقي من صافي السطر (دينار صحيح، بالفلس). */
  net: Fils;
  /** ما بقي من كلفته (بالفلس)، أو null لمن لا يرى الكلفة. */
  cost: Fils | null;
}

export type ReturnSplit =
  | {
      ok: true;
      /** الكمية بوحدة الأساس. */
      qtyBase: Milli;
      /** ما يُطرح للزبون (دينار صحيح، بالفلس). */
      amount: Fils;
      /** كلفة ما يرجع للمخزن، أو null بلا كلفة معروفة. */
      cost: Fils | null;
      /** الباقي كلّه. */
      rest: boolean;
    }
  | { ok: false; reason: 'not_positive' | 'exceeds' | 'too_small' | 'not_whole' };

/**
 * سطر المرتجع من كمية بوحدة السطر: factor معامل وحدة السطر إلى الأساس بستّ مراتب، وwholeBase للمادّة بالقطعة (الأساس عدد صحيح، not_whole). أسباب
 * الرفض كأكواد الخادم: not_positive (صفر أو سالب)، exceeds (أكثر من الباقي، return_exceeds)، too_small (يُقرَّب أساسه صفراً، return_too_small).
 */
export function splitReturn(unitQty: Milli, factor: bigint, left: ReturnLeft, wholeBase: boolean): ReturnSplit {
  if (unitQty <= 0n) return { ok: false, reason: 'not_positive' };
  if (unitQty > left.unitQty) return { ok: false, reason: 'exceeds' };
  if (unitQty === left.unitQty) return { ok: true, qtyBase: left.qtyBase, amount: left.net, cost: left.cost, rest: true };
  const qtyBase = baseQtyOf(unitQty, factor);
  if (qtyBase <= 0n) return { ok: false, reason: 'too_small' };
  if (qtyBase >= left.qtyBase) return { ok: false, reason: 'exceeds' };
  if (wholeBase && qtyBase % MILLI_PER_UNIT !== 0n) return { ok: false, reason: 'not_whole' };
  return {
    ok: true,
    qtyBase,
    amount: mulDivRound0(qtyBase, left.net, left.qtyBase),
    cost: left.cost === null ? null : mulDivRound2(qtyBase, left.cost, left.qtyBase),
    rest: false,
  };
}
