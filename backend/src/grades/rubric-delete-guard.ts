import { ConflictException } from '@nestjs/common';
import { Prisma } from '@prisma/client';

/**
 * Refuse to delete a rubric whose criteria carry graded student work.
 *
 * The delete used to wipe the scores itself:
 *
 *   await tx.submission_rubric_scores.deleteMany({ where: { criteria_id: { in: … } } });
 *
 * The database was configured to refuse exactly that —
 * submission_rubric_scores_criteria_id_fkey is ON DELETE NO ACTION in the live
 * DDL, and no applied migration alters it — so the service was stepping around
 * a constraint that existed to protect the rows. What it destroyed was real
 * marking: points_awarded, feedback, graded_by and graded_at, written by the
 * rubrics-scoring route and read back by the scores/calculate endpoints. There
 * is no deleted_at on any of it, and the portal fires the delete from a single
 * click with no confirmation, so the loss was immediate and unrecoverable.
 *
 * Levels and criteria are authored configuration, not student work, so they are
 * still deleted with the rubric. Only the scores block.
 *
 * This matches how the codebase treats the same class of data elsewhere — see
 * assertAssignmentHasNoSubmissions, which refuses with a count for exactly the
 * same reason.
 */
export async function assertRubricHasNoScores(
  tx: Prisma.TransactionClient,
  criteriaIds: string[],
  tenantId: string,
): Promise<void> {
  if (criteriaIds.length === 0) return;

  const scored = await tx.submission_rubric_scores.count({
    where: { criteria_id: { in: criteriaIds }, tenant_id: tenantId },
  });
  if (scored > 0) {
    throw new ConflictException(
      `Cannot delete rubric: ${scored} student rubric score(s) reference its ` +
        `criteria. Deleting it would permanently destroy that marking — ` +
        `points, feedback and who graded it. Remove or archive those scores ` +
        `first.`,
    );
  }
}
