import { ConflictException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { hasMembershipStore } from '../enrolment-read/membership-store';
import { ENROLLED_STATUSES } from '../students/enrollment-status';
import { assertYearNotHeld } from './enrollment-held-year.helper';

/**
 * Statuses a DELETE may soft-delete: live (enrolled/active) or pending rows
 * only. Completed, withdrawn and transferred rows are retained academic history
 * (backend/AGENTS.md "Retain financial and academic history"), so DELETE must
 * never hide them from reads and totals (INV-VERIFY-068).
 */
export const DELETABLE_ENROLLMENT_STATUSES: string[] = [
  ...ENROLLED_STATUSES,
  'pending',
];

/**
 * R86 state-machine guard for terminal-state transitions on
 * `student_enrollments` (withdraw / transfer / complete).
 *
 * A bare `update(where: { id })` re-stamps a row regardless of its current
 * status, so a withdrawn / completed / transferred (terminal) enrolment could
 * be revived or its terminal record clobbered — and a concurrent caller could
 * slip past a read-then-write check. This performs an atomic, status-scoped
 * compare-and-set: `updateMany` filtered to the active set
 * ({@link ENROLLED_STATUSES}) returns `count === 0` when the row is no longer
 * active, which maps to a 409 Conflict. On success it re-reads and returns the
 * mutated row (same single-object shape the bare update returned).
 *
 * Extracted into a standalone helper (rather than inlined three times) to keep
 * EnrollmentsMutationsService under the 200-line service limit, and accepts a
 * `tx` client so the transfer path can run it inside its $transaction.
 */
export async function applyActiveTransition(
  client: PrismaService | Prisma.TransactionClient,
  tenantId: string,
  id: string,
  data: Record<string, unknown>,
  /** FR-021. Only the FR-014 withdrawal, which ends the memberships, allows. */
  heldYear: 'refuse' | 'allow' = 'refuse',
): Promise<unknown> {
  if (heldYear === 'refuse' && hasMembershipStore(client)) {
    const row = await client.student_enrollments.findFirst({
      where: { id, tenant_id: tenantId, deleted_at: null },
      select: { student_id: true, academic_year_id: true },
    });
    if (row) {
      await assertYearNotHeld(
        client,
        tenantId,
        row.student_id,
        row.academic_year_id,
      );
    }
  }
  const { count } = await client.student_enrollments.updateMany({
    where: {
      id,
      tenant_id: tenantId,
      deleted_at: null,
      status: { in: ENROLLED_STATUSES },
    },
    data,
  });
  if (count === 0) throw new ConflictException('enrollment is not active');
  return client.student_enrollments.findFirst({
    where: { id, tenant_id: tenantId },
  });
}
