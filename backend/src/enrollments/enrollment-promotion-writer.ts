import { Prisma } from '@prisma/client';
import { ENROLLED_STATUSES } from '../students/enrollment-status';
import {
  PromotionResult,
  PromotionTarget,
  buildBatchPromoteResults,
  buildPromotionInserts,
} from './enrollment-promotion-partition';
import { assertSectionsHaveCapacity } from './enrollment-bulk-capacity-guard';
import { lockAndAssertBulkEnrollmentTargetsInTenant } from './enrollment-bulk-fk-guard';

// Post-claim write phase for batchPromote, extracted so the service stays under
// the 200-line gate. The caller has ALREADY won the atomic enrolled→completed
// claim for `claimed`; here we create the new target rows (skipping the
// partial-overlap students who already hold an active target enrollment), wire
// the promoted_to back-links, and emit the per-item result envelope.

type ClaimedEnrollment = { id: string; student_id: string; tenant_id: string };

/**
 * Create the new target enrollments for the just-claimed source rows, dedupe
 * against students who already have an active target enrollment (partial-overlap
 * race), set the promoted_to back-links, and return the per-item results.
 */
export async function writePromotedEnrollments(
  tx: Prisma.TransactionClient,
  tenantId: string,
  claimed: ClaimedEnrollment[],
  target: PromotionTarget,
  enrollmentDate: Date,
): Promise<PromotionResult[]> {
  const studentIds = claimed.map((e) => e.student_id);
  await lockAndAssertBulkEnrollmentTargetsInTenant(tx, tenantId, {
    studentIds,
    classSectionIds: [target.toClassSectionId],
    gradeLevelIds: [target.toGradeLevelId],
    academicYearIds: [target.academicYearId],
    placements: [
      {
        classSectionId: target.toClassSectionId,
        gradeLevelId: target.toGradeLevelId,
        academicYearId: target.academicYearId,
      },
    ],
  });
  // Partial-overlap guard: a concurrent batchPromote may have claimed + created
  // SOME of these students first. Skip any student already holding an active
  // target enrollment so we never insert a duplicate active row.
  const preExisting = await tx.student_enrollments.findMany({
    where: {
      deleted_at: null,
      class_section_id: target.toClassSectionId,
      academic_year_id: target.academicYearId,
      tenant_id: tenantId,
      status: { in: ENROLLED_STATUSES },
      student_id: { in: studentIds },
    },
    // prisma-scan-allow-unbounded: one row per already-active student.
    select: { student_id: true },
  });
  const alreadyActive = new Set(preExisting.map((p) => p.student_id));
  const inserts = buildPromotionInserts(
    claimed,
    alreadyActive,
    target,
    enrollmentDate,
  );
  // Promotion used to bypass class_sections.capacity entirely. Count only rows
  // that will actually be inserted (pre-existing/duplicate students excluded)
  // so a full target roster rolls back the source completions atomically.
  await assertSectionsHaveCapacity(
    tx,
    tenantId,
    inserts.map((row) => row.class_section_id),
  );
  await tx.student_enrollments.createMany({
    data: inserts,
  });
  const newEnrollments = await tx.student_enrollments.findMany({
    where: {
      deleted_at: null,
      class_section_id: target.toClassSectionId,
      academic_year_id: target.academicYearId,
      tenant_id: tenantId,
      status: { in: ENROLLED_STATUSES },
      student_id: { in: studentIds },
    },
    // prisma-scan-allow-unbounded: one row per just-promoted student.
    select: { id: true, student_id: true },
  });
  const newIdByStudent = new Map(
    newEnrollments.map((ne) => [ne.student_id, ne.id]),
  );
  await Promise.all(
    claimed.map((e) => {
      const newId = newIdByStudent.get(e.student_id);
      if (!newId) return Promise.resolve();
      return tx.student_enrollments.update({
        where: { id: e.id },
        data: { promoted_to: newId },
      });
    }),
  );
  return buildBatchPromoteResults(claimed, newIdByStudent);
}
