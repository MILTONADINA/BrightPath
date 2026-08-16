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
 * the delete, count every tenant-scoped submission row. Draft rows contain
 * persisted student text and notes too, so none is an empty placeholder.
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

/** Database-backed final guard for a draft/submission racing the count. */
export async function deleteAssignmentWithoutSubmissions(
  prisma: PrismaService,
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
