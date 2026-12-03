import type { Day } from '../../domain/dates';
import { call, updatedRows } from './core';
import './constraints-halls';
import { FlockShapeError, int, record, sectionsOf, str, withStatus, written, type Row } from './flocks';

// إدارة القاعات وفتح الوجبة (0012، والأقسام 0038): إضافة القاعة وتعديلها وأقسامها، وتسكين وجبة فيها. كلّها بنتٍ لا بالطابور، ونوافذها في حزمة
// القاعات (hallDialogs، خارج التثبيت المسبق)، فهي هنا لا في flocks.ts الذي تحمله حزمة الحقول المحفوظة للعمل بلا نت (حجم التثبيت المسبق).
// وترتيب القاعات بيد المستخدم (0041، عقد docs/plans/0041/contract-0041.md): قاعات الحقل بترتيبها (site_hall_order) وحفظ الترتيب بشرط القائمة التي
// عُرضت (set_hall_order)، لنافذة «رتّب القاعات» في حزمة القاعات.

/** قاعة في نافذة الترتيب: معرّفها واسمها كما هو (الشاشة تعرضه بـhallLabel). */
export interface OrderHall {
  id: string;
  name: string;
}

/** قاعات الحقل الفعّالة كلّها بترتيب الخادم، و«رتّب» لمن يدير الحقل (can('flock.manage')). */
export interface SiteHallOrder {
  siteId: string;
  siteName: string;
  canArrange: boolean;
  halls: readonly OrderHall[];
}

const flag = (row: Row, field: string): boolean => {
  if (typeof row[field] !== 'boolean') throw new FlockShapeError(field);
  return row[field] as boolean;
};

/** جواب site_hall_order بشكله كلّه: الحقل المطلوب نفسه، وقاعات بلا تكرار. */
export function parseSiteHallOrder(value: unknown, siteId?: string): SiteHallOrder {
  const json = record(value, 'site_hall_order');
  const id = str(json, 'site_id');
  if (siteId !== undefined && id !== siteId) throw new FlockShapeError('site_id');
  if (!Array.isArray(json.halls)) throw new FlockShapeError('halls');
  const seen = new Set<string>();
  const halls = json.halls.map((entry) => {
    const row = record(entry, 'halls');
    const hall = { id: str(row, 'id'), name: str(row, 'name') };
    if (seen.has(hall.id)) throw new FlockShapeError('id');
    seen.add(hall.id);
    return hall;
  });
  return { siteId: id, siteName: str(json, 'site_name'), canArrange: flag(json, 'can_arrange'), halls };
}

/** قاعات الحقل بترتيبها لنافذة «رتّب القاعات». */
export async function loadSiteHallOrder(siteId: string): Promise<SiteHallOrder> {
  return parseSiteHallOrder(await call<unknown>('site_hall_order', { p_site: siteId }), siteId);
}

/** جواب set_hall_order: الحقل المطلوب، وعدد القاعات المرتّبة، ونسخة صفّ الترتيب (≥ 1). */
export function parseHallOrderResult(value: unknown, siteId?: string): { count: number; version: number } {
  const json = record(value, 'set_hall_order');
  if (siteId !== undefined && str(json, 'site_id') !== siteId) throw new FlockShapeError('site_id');
  const count = int(json, 'count');
  const version = int(json, 'version');
  if (count < 0) throw new FlockShapeError('count');
  if (version < 1) throw new FlockShapeError('version');
  return { count, version };
}

/**
 * ترتيب قاعات الحقل كاملاً بشرط القائمة التي عُرضت (expected)؛ والإعادة بالترتيب نفسه نجاح بلا كتابة (فالنتيجة المجهولة تُعاد بالطلب نفسه). الرفض
 * RejectedError برمزه (order_changed وhalls_required وhall_not_found وduplicate_hall وsite_not_found وout_of_scope) وتلميحه.
 */
export async function setHallOrder(siteId: string, ids: readonly string[], expected: readonly string[]): Promise<{ count: number; version: number }> {
  return parseHallOrderResult(await call<unknown>('set_hall_order', { p_site: siteId, p_halls: [...ids], p_expected: [...expected] }), siteId);
}

export async function createHall(siteId: string, name: string, capacity: number | null, sections = 1): Promise<void> {
  // أقسام القاعة (0038) تُكتب عند إنشائها؛ والعمود يُرسل لقاعة مقسومة وحدها (خادم قبل 0038 لا يعرفه).
  await written(async (db) =>
    updatedRows(withStatus(await db.from('halls').insert({ site_id: siteId, name: name.trim(), capacity, ...(sections > 1 ? { sections } : {}) }).select('id, version'))),
  );
}

/** الاسم والسعة بشرط النسخة اللي انفتح عليها النموذج (صفر صفوف = تغيّرت بعده). */
export async function updateHall(id: string, version: number, name: string, capacity: number | null): Promise<number> {
  const row = await written(async (db) => updatedRows(withStatus(await db.from('halls').update({ name: name.trim(), capacity }).eq('id', id).eq('version', version).select('id, version'))));
  // نسخة القاعة بعد الحفظ: تغيير أقسامها بعده يُشرط بها.
  return int(row, 'version');
}

/** جواب set_hall_sections (0038): حُفظ بنسخة القاعة وأقسامها، أو stale_hall (تغيّرت القاعة بعد فتح النافذة). */
export type HallSectionsResult = { status: 'saved' | 'stale_hall'; version: number; sections: number };

export function parseHallSections(value: unknown): HallSectionsResult {
  const answer = record(value, 'set_hall_sections');
  const status = answer.status;
  if (status !== 'saved' && status !== 'stale_hall') throw new FlockShapeError('status');
  const hall = record(answer.hall, 'hall');
  return { status, version: int(hall, 'version'), sections: sectionsOf(hall) };
}

/**
 * أقسام القاعة (0038، من 1 إلى 4) بشرط نسختها؛ ووجبتها القائمة بلا هلاكات تُقسم بالتساوي، وبهلاكات تُرفض (sections_after_deaths). بمرجع النافذة.
 */
export async function setHallSections(hallId: string, sections: number, expectedVersion: number, clientRef: string): Promise<HallSectionsResult> {
  return parseHallSections(await call<unknown>('set_hall_sections', { p_hall: hallId, p_sections: sections, p_expected_version: expectedVersion, p_client_ref: clientRef }));
}

export interface OpenFlockInput {
  hallId: string;
  placedOn: Day;
  placedCount: number;
  ageDays: number;
  breed: string;
  /** 0038: عدد كلّ قسم في قاعة مقسومة (مجموعه placedCount)، أو غائب. */
  sectionCounts?: number[];
}

/** فتح وتسكين بخطوة وحدة (النسخة الأولى: بلا كلفة أفراخ، chick_source = opening). يرجّع معرّف الفوج. */
export async function openFlock(input: OpenFlockInput, clientRef: string): Promise<string> {
  const answer = record(
    await call<unknown>('open_flock', {
      p_hall: input.hallId,
      p_placed_on: input.placedOn,
      p_placed_count: input.placedCount,
      p_age_days: input.ageDays,
      p_breed: input.breed.trim(),
      p_client_ref: clientRef,
      ...(input.sectionCounts ? { p_section_counts: input.sectionCounts } : {}),
    }),
    'open_flock',
  );
  return str(answer, 'flock_id');
}
