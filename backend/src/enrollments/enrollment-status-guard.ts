import { ConflictException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { ENROLLED_STATUSES } from '../students/enrollment-status';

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
): Promise<unknown> {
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
