import { lockLearnerYears } from '../enrolment-read/learner-year-lock.helper';
import { Prisma } from '@prisma/client';
import type { AuditService } from '../audit/audit.service';
import { hasMembershipStore } from '../enrolment-read/membership-store';
import { ENROLLED_STATUSES } from '../students/enrollment-status';
import { HELD_BY_MEMBERSHIP, heldRowIds } from './enrollment-held-year.helper';
import { auditEnrollmentChange } from './enrollment-status-audit.helper';

type BatchWithdrawClient = Prisma.TransactionClient;

/** The owned rows whose learner-year the membership store holds. */
async function heldAmong(
  tx: BatchWithdrawClient,
  tenantId: string,
  ids: string[],
): Promise<Set<string>> {
  if (!hasMembershipStore(tx) || ids.length === 0) return new Set();
  const rows = await tx.student_enrollments.findMany({
    where: { id: { in: ids }, tenant_id: tenantId, deleted_at: null },
    select: { id: true, student_id: true, academic_year_id: true },
    take: ids.length,
  });
  await lockLearnerYears(
    tx,
    tenantId,
    rows.map((row) => ({
      learnerId: row.student_id,
      academicYearId: row.academic_year_id,
    })),
  );
  return heldRowIds(tx, tenantId, rows);
}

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
  audit: AuditService,
  actorId: string | null,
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
  // FR-021: a row of a held learner-year is refused, never changed.
  const held = await heldAmong(tx, tenantId, [...ownedIds]);
  const changeable = [...ownedIds].filter((id) => !held.has(id));
  const withdrawn =
    changeable.length === 0
      ? []
      : await tx.student_enrollments.updateManyAndReturn({
          where: {
            id: { in: changeable },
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
  // INV-VERIFY-068: each withdrawal is audited on the same transaction client.
  for (const row of withdrawn) {
    await auditEnrollmentChange(audit, tx, {
      tenantId,
      actorId,
      enrollmentId: row.id,
      action: 'UPDATE',
      changes: { status: 'withdrawn' },
    });
  }
  return enrollmentIds.map((id) => {
    if (withdrawnIds.has(id)) return { enrollmentId: id, success: true };
    const reason = held.has(id)
      ? HELD_BY_MEMBERSHIP
      : ownedIds.has(id)
        ? 'Enrollment is not active'
        : 'Enrollment not found';
    return { enrollmentId: id, success: false, error: reason };
  });
}
