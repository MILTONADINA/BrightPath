// Pure partition helper for batchPromote, extracted so the service stays under
import { ENROLLED_STATUSES } from '../students/enrollment-status';
// the 200-line gate. Mirrors the single promote(), which filters
// status:'enrolled': only an ACTIVELY enrolled student may be promoted.
// Promoting a withdrawn/completed/graduated row would re-activate it AND create
// a duplicate active enrollment — so ineligible rows are reported per-item and
// only the enrolled subset is written.

export type PromotionResult = {
  enrollmentId: string;
  success: boolean;
  newEnrollmentId?: string;
  error?: string;
};

export interface PromotionPartition<T extends { id: string; status: string }> {
  eligible: T[];
  results: PromotionResult[];
}

/**
 * Split the caller-requested ids into eligible (existing + status==='enrolled')
 * and seed the per-item result envelope with not-found / not-enrolled outcomes.
 */
export function partitionPromotable<T extends { id: string; status: string }>(
  requestedIds: string[],
  existing: T[],
): PromotionPartition<T> {
  const existingMap = new Map(existing.map((e) => [e.id, e]));
  const results: PromotionResult[] = [];
  // envelope: intentional 200 — per-item outcome inside a batch-promotion
  // result; unmatched ids are reported as data, not an HTTP error.
  for (const id of requestedIds.filter((id) => !existingMap.has(id)))
    results.push({ enrollmentId: id, success: false, error: 'Not found' });
  for (const e of existing.filter((e) => !ENROLLED_STATUSES.includes(e.status)))
    results.push({
      enrollmentId: e.id,
      success: false,
      error: 'Not in enrolled state',
    });
  const eligible = existing.filter((e) => ENROLLED_STATUSES.includes(e.status));
  return { eligible, results };
}

/**
 * Build the per-item result envelope for the rows a batchPromote actually
 * claimed + created. `claimed` is the subset whose enrolled→completed flip the
 * caller won atomically; `newIdByStudent` maps each student to their freshly
 * created target enrollment id. Kept here so the service stays under the gate.
 */
export function buildBatchPromoteResults(
  claimed: Array<{ id: string; student_id: string }>,
  newIdByStudent: Map<string, string>,
): PromotionResult[] {
  return claimed.map((e) => {
    const newId = newIdByStudent.get(e.student_id);
    return {
      enrollmentId: e.id,
      success: !!newId,
      newEnrollmentId: newId,
      error: newId ? undefined : 'Failed to create new enrollment',
    };
  });
}

export interface PromotionTarget {
  toClassSectionId: string;
  toGradeLevelId: string;
  academicYearId: string;
}

/**
 * Build the createMany payload for the claimed source enrollments, skipping any
 * student who ALREADY has an active enrollment in the target (class_section,
 * academic_year). The skip covers the partial-overlap race: a concurrent
 * batchPromote may have claimed + created some of these students first, so we
 * must not insert a duplicate active target row for them.
 *
 * `enrollmentDate` is the tenant-local calendar date at UTC-midnight (resolved
 * once via resolveTenantLocalDate BEFORE the transaction). enrollment_date is
 * @db.Date, so writing a raw `new Date()` (a UTC instant) would truncate to the
 * UTC calendar day — off-by-one for east-of-UTC tenants near local midnight.
 */
export function buildPromotionInserts<
  T extends { student_id: string; tenant_id: string },
>(
  claimed: T[],
  skipStudentIds: Set<string>,
  target: PromotionTarget,
  enrollmentDate: Date,
) {
  const insertedStudents = new Set<string>();
  return claimed
    .filter((e) => {
      // batchPromote accepts ids from multiple source sections. If two active
      // rows belong to one student, inserting both target rows collides with the
      // active natural-key index and rolls back every student's promotion.
      if (
        skipStudentIds.has(e.student_id) ||
        insertedStudents.has(e.student_id)
      ) {
        return false;
      }
      insertedStudents.add(e.student_id);
      return true;
    })
    .map((e) => ({
      student_id: e.student_id,
      class_section_id: target.toClassSectionId,
      grade_level_id: target.toGradeLevelId,
      academic_year_id: target.academicYearId,
      tenant_id: e.tenant_id,
      enrollment_date: enrollmentDate,
      status: 'enrolled' as const,
    }));
}

/**
 * When the atomic claim wins zero rows, every eligible id was already promoted
 * by a concurrent / replayed batchPromote. Report each as a non-success so no
 * duplicate target enrollment is created.
 */
export function markAllAlreadyPromoted(
  eligible: Array<{ id: string }>,
): PromotionResult[] {
  return eligible.map((e) => ({
    enrollmentId: e.id,
    success: false,
    error: 'Already promoted',
  }));
}

/** Report pre-read rows lost to another lifecycle transition before our CAS. */
export function markUnclaimed(
  eligible: Array<{ id: string }>,
  claimedIds: Set<string>,
): PromotionResult[] {
  return eligible
    .filter((e) => !claimedIds.has(e.id))
    .map((e) => ({
      enrollmentId: e.id,
      success: false,
      error: 'No longer enrolled',
    }));
}
