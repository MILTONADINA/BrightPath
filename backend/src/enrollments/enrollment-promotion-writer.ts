import { Prisma } from '@prisma/client';
import type { AuditService } from '../audit/audit.service';
import { ENROLLED_STATUSES } from '../students/enrollment-status';
import { auditEnrollmentChange } from './enrollment-status-audit.helper';
import {
  PromotionResult,
  PromotionTarget,
  buildBatchPromoteResults,
  buildPromotionInserts,
} from './enrollment-promotion-partition';
import { assertSectionsHaveCapacity } from './enrollment-bulk-capacity-guard';
import { lockAndAssertBulkEnrollmentTargetsInTenant } from './enrollment-bulk-fk-guard';
import {
  listStudentsActiveInYear,
  ALREADY_ACTIVE_IN_YEAR_ERROR,
  WITHDRAWN_IN_YEAR_ERROR,
} from './enrollment-active-year-guard';
import { learnersWithdrawnInYear } from '../enrolment-read/current-enrolments.helper';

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
  audit: AuditService,
  actorId: string | null,
): Promise<PromotionResult[]> {
  // INV-VERIFY-068: the source completions claimed by the caller are audited
  // on this same transaction client, so they commit or roll back together.
  for (const row of claimed) {
    await auditEnrollmentChange(audit, tx, {
      tenantId,
      actorId,
      enrollmentId: row.id,
      action: 'UPDATE',
      changes: { status: 'completed' },
    });
  }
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
  // F0745: guard on the AUTHORITATIVE active natural key — (student_id,
  // academic_year_id), NOT the target section. Section-scoped, this read saw
  // only students already active in the TARGET section, so a student holding a
  // live enrolment in ANY OTHER section of the target year was promoted anyway
  // and ended up on two live rosters for one year (double attendance, double
  // reporting, double fee generation). Neither DB constraint stops that: the
  // partial unique index is section-scoped too, and @@unique(student, year,
  // term) never fires because this path leaves term_id NULL. The year key also
  // still covers the original partial-overlap race (a concurrent batchPromote
  // that claimed + created some of these students first) — that target-section
  // row is a subset of "active somewhere in the year".
  //
  // The claimed source rows were flipped enrolled→completed EARLIER in this
  // same transaction, so a same-year promotion still reads its own sources as
  // inactive and proceeds normally.
  const alreadyActive = await listStudentsActiveInYear(
    tx,
    tenantId,
    target.academicYearId,
    studentIds,
  );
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
  // Audit only the rows this call inserted: a student skipped by the year guard
  // keeps a pre-existing row that must not be recorded as a new CREATE.
  const insertedStudents = new Set(inserts.map((row) => row.student_id));
  for (const ne of newEnrollments) {
    if (!insertedStudents.has(ne.student_id)) continue;
    await auditEnrollmentChange(audit, tx, {
      tenantId,
      actorId,
      enrollmentId: ne.id,
      action: 'CREATE',
      changes: { status: 'enrolled', classSectionId: target.toClassSectionId },
    });
  }
  await Promise.all(
    claimed.map((e) => {
      const newId = newIdByStudent.get(e.student_id);
      if (!newId) return Promise.resolve();
      return tx.student_enrollments.update({
        where: { id: e.id, tenant_id: tenantId },
        data: { promoted_to: newId },
      });
    }),
  );
  // A student skipped by the year guard did not FAIL to write — we deliberately
  // refused to give them a second live enrolment. Report that reason so the
  // caller reads a real outcome instead of a generic write failure (and does
  // not retry into the duplicate we just refused). Students the guard skipped
  // because they already hold the TARGET row still map to a newId and stay
  // success:true, so the idempotent-replay contract is untouched.
  const studentByEnrollment = new Map(claimed.map((e) => [e.id, e.student_id]));
  const withdrawn = await learnersWithdrawnInYear(
    tx,
    tenantId,
    target.academicYearId,
    studentIds,
  );
  return buildBatchPromoteResults(claimed, newIdByStudent).map((result) => {
    const studentId = studentByEnrollment.get(result.enrollmentId);
    if (result.success || !studentId || !alreadyActive.has(studentId)) {
      return result;
    }
    return {
      ...result,
      error: withdrawn.has(studentId)
        ? WITHDRAWN_IN_YEAR_ERROR
        : ALREADY_ACTIVE_IN_YEAR_ERROR,
    };
  });
}
