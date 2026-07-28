import { Prisma } from '@prisma/client';
import { ENROLLED_STATUSES } from '../students/enrollment-status';

type BatchWithdrawClient = Pick<
  Prisma.TransactionClient,
  'student_enrollments'
>;

/**
 * Withdraw the active subset and report one result per requested id.
 *
 * The single-row withdrawal is an active-state compare-and-set. The batch path
 * must preserve the same state machine: overwriting a completed/transferred row
 * destroys its terminal status and replaces its transfer_details history.
 * updateManyAndReturn gives the exact rows won by this batch, including when a
 * concurrent lifecycle transition happens after the ownership read.
 */
export async function batchWithdrawActiveEnrollments(
  tx: BatchWithdrawClient,
  tenantId: string,
  enrollmentIds: string[],
  reason: string,
) {
  // Bounded fan-out (DTO caps at 100): one tenant-scoped findMany verifies
  // ownership, then a single updateMany inside one transaction withdraws the
  // matched rows. Unmatched ids (wrong tenant / soft-deleted / missing) are
  // reported as failed — envelope stays a 200; partial failure is data.
  const owned = await tx.student_enrollments.findMany({
    where: {
      deleted_at: null,
      id: { in: enrollmentIds },
      tenant_id: tenantId,
    },
    select: { id: true },
    // Bounded by the id `in` set (DTO caps at @ArrayMaxSize 100); explicit
    // take satisfies the unbounded-query gate.
    take: enrollmentIds.length,
  });
  const ownedIds = new Set(owned.map((e) => e.id));
  const withdrawn =
    owned.length === 0
      ? []
      : await tx.student_enrollments.updateManyAndReturn({
          where: {
            id: { in: [...ownedIds] },
            tenant_id: tenantId,
            deleted_at: null,
            status: { in: ENROLLED_STATUSES },
          },
          data: {
            status: 'withdrawn',
            transfer_details: {
              withdrawal_reason: reason,
              withdrawn_at: new Date().toISOString(),
            },
          },
          select: { id: true },
        });
  const withdrawnIds = new Set(withdrawn.map((e) => e.id));
  return enrollmentIds.map((id) => {
    if (withdrawnIds.has(id)) return { enrollmentId: id, success: true };
    return {
      enrollmentId: id,
      success: false,
      error: ownedIds.has(id)
        ? 'Enrollment is not active'
        : 'Enrollment not found',
    };
  });
}
