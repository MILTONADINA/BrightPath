import { ConflictException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

/** Delegate surface these guards need — satisfied by PrismaService and a tx. */
type AssignmentGuardClient = Pick<
  PrismaService,
  'assignment_submissions' | 'lms_assignments'
>;

/**
 * R20-02 cascade guard for the LMS assignment hard-delete.
 *
 * `lms_assignments` has NO deleted_at column (hard-delete only) and its child
 * `assignment_submissions` rows cascade on delete (schema.prisma: onDelete:
 * Cascade on assignment_id). So a bare deleteMany on an assignment silently and
 * irreversibly wipes every student's submitted work, score, feedback and
 * graded_at for that assignment. Mirrors the established round-9/10 dependent-
 * count guards (assertNoCourseDependents / assertAssessmentHasNoGrades): before
 * the delete, count every tenant-scoped submission row. Draft rows contain
 * persisted student text and notes too, so none is an empty placeholder.
 *
 * Extracted as a helper to keep assignments.service.ts under the 200-line
 * backend-service god-file limit (mirrors assignment-tenant-guard.ts).
 */
export async function assertAssignmentHasNoSubmissions(
  prisma: AssignmentGuardClient,
  assignmentId: string,
  tenantId: string,
): Promise<void> {
  const dependents = await prisma.assignment_submissions.count({
    where: {
      assignment_id: assignmentId,
      tenant_id: tenantId,
    },
  });
  if (dependents > 0) {
    throw new ConflictException(
      `Cannot delete assignment: ${dependents} student submission(s) ` +
        `reference it. Remove or archive those submissions first — deleting ` +
        `would permanently destroy student work.`,
    );
  }
}

/**
 * Delete the assignment row.
 *
 * The P2003 branch below is NOT a "database-backed final guard", though it was
 * described as one: assignment_submissions_assignment_id_fkey is
 * ON DELETE CASCADE in the live DDL, so PostgreSQL never raises a foreign-key
 * violation here — it deletes the submissions. The branch is unreachable, and
 * believing it was a backstop is what left the count unlocked. The real
 * protection is the caller holding the assignment locked FOR UPDATE across the
 * count and the delete; the branch is kept only so that if the FK is ever
 * changed to RESTRICT the failure is a 409 rather than a 500.
 */
export async function deleteAssignmentWithoutSubmissions(
  prisma: AssignmentGuardClient,
  assignmentId: string,
  tenantId: string,
) {
  try {
    return await prisma.lms_assignments.deleteMany({
      where: { id: assignmentId, tenant_id: tenantId },
    });
  } catch (error) {
    if ((error as { code?: string })?.code === 'P2003') {
      throw new ConflictException(
        'Cannot delete assignment: student work now references it.',
      );
    }
    throw error;
  }
}
