// عدّة فحوص «أقسام الحسابات» (0044): نداءات الكتّاب والقرّاء الأربعة عشر وتواقيعها، ووسائط record_account_line من كائن، وثوابت
// verify_account_sections صفراً، والثوابت الأخرى التي تبقى صفراً بعد كلّ سيناريو. يستعملها account-sections.test وaccount-sections-race.test.
import { uid } from './ledger-kit.mjs';

export const TODAY = '2026-12-08';

export const SQL = {
  open: 'select public.open_account($1, $2, $3, $4) as v',
  line: 'select public.record_account_line($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15::jsonb, $16, $17, $18, $19) as v',
  price: 'select public.price_account_line($1, $2, $3, $4, $5) as v',
  voidLine: 'select public.void_account_line($1, $2, $3) as v',
  transfer: 'select public.record_account_transfer($1, $2, $3, $4, $5, $6, $7, $8, $9, $10) as v',
  voidTransfer: 'select public.void_account_transfer($1, $2, $3) as v',
  pay: 'select public.record_fx_payment($1, $2, $3, $4, $5, $6, $7, $8) as v',
  opening: 'select public.record_fx_opening($1, $2, $3, $4, $5, $6) as v',
  voidFx: 'select public.void_fx_entry($1, $2, $3) as v',
  sections: 'select public.account_sections() as v',
  accounts: 'select public.section_accounts($1, $2) as v',
  sheet: 'select public.account_sheet($1, $2, $3) as v',
  form: 'select public.account_form_options($1, $2) as v',
  box: 'select public.fx_box_statement($1, $2) as v',
};
export const SIG = {
  line: 'public.record_account_line(uuid, uuid, uuid, text, integer, date, numeric, text, numeric, numeric, numeric, uuid, boolean, uuid, jsonb, text, uuid, uuid, text)',
  price: 'public.price_account_line(uuid, uuid, integer, numeric, numeric)',
  voidLine: 'public.void_account_line(uuid, uuid, text)',
  transfer: 'public.record_account_transfer(uuid, uuid, uuid, text, uuid, text, numeric, date, text, text)',
  pay: 'public.record_fx_payment(uuid, uuid, uuid, text, integer, numeric, date, numeric)',
  opening: 'public.record_fx_opening(uuid, uuid, uuid, text, numeric, date)',
  entryAccount: 'private.party_entries_account()',
  receiptCore: 'private.post_receipt_core(uuid, integer, uuid)',
};
export const lineArgs = (a) => [a.ref === undefined ? uid() : a.ref, a.id === undefined ? uid() : a.id, a.party, a.section, a.direction === undefined ? 1 : a.direction, a.on === undefined ? TODAY : a.on,
  a.qty ?? null, a.unit ?? null, a.price ?? null, a.amount ?? null, a.rate ?? null, a.item ?? null, a.store ?? false, a.wh ?? null,
  a.halls === undefined ? null : JSON.stringify(a.halls), a.note ?? null, a.receipt ?? null, a.receiptLine ?? null, a.currency === undefined ? 'IQD' : a.currency];
export const VERIFY_ZERO = {
  account_registry: 0, account_line_entries: 0, account_line_math: 0, account_line_halls: 0, eggs_out_accounts: 0,
  fx_payments: 0, fx_numbers: 0, transfer_legs: 0, fx_opening_once: 0, usd_receipts: 0, void_flock_egg_sale: 0,
};
export const OTHER_VERIFIES = ['verify_stock', 'verify_ledger', 'verify_purchases', 'verify_flock_eggs'];
