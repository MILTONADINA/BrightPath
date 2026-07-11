import { ConflictException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

/**
 * R20-02 cascade guard for the LMS assignment hard-delete.
 *
 * `lms_assignments` has NO deleted_at column (hard-delete only) and its child
 * `assignment_submissions` rows cascade on delete (schema.prisma: onDelete:
 * Cascade on assignment_id). So a bare deleteMany on an assignment silently and
 * irreversibly wipes every student's submitted work, score, feedback and
 * graded_at for that assignment. Mirrors the established round-9/10 dependent-
 * count guards (assertNoCourseDependents / assertAssessmentHasNoGrades): before
 * the delete, count tenant-scoped submissions that carry REAL student work
 * (any non-draft status — submitted, late, graded or returned; only drafts are
 * empty placeholders) and block the delete with a 409 when any exist, so the
 * caller must clear/return the submissions first instead of cascade-wiping
 * real academic work. Using `not: 'draft'` also fails closed for any future
 * submission status.
 *
 * Extracted as a helper to keep assignments.service.ts under the 200-line
 * backend-service god-file limit (mirrors assignment-tenant-guard.ts).
 */
export async function assertAssignmentHasNoSubmissions(
  prisma: PrismaService,
  assignmentId: string,
  tenantId: string,
): Promise<void> {
  const dependents = await prisma.assignment_submissions.count({
    where: {
      assignment_id: assignmentId,
      tenant_id: tenantId,
      status: { not: 'draft' },
    },
  });
  if (dependents > 0) {
    throw new ConflictException(
      `Cannot delete assignment: ${dependents} student submission(s) ` +
        `(submitted, late, graded or returned work) reference it. Return or ` +
        `clear those submissions first — deleting would permanently destroy ` +
        `real student work.`,
    );
  }
}
