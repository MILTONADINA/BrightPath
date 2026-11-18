import { NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { lockLiveStudent } from '../common/lock-live-student.helper';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { boardingOrganizationScopeSql } from './boarding-organization-scope.helper';

/**
 * Lock the live student row at the write boundary. A preflight deleted_at
 * check can go stale while the request waits on another lock; without this
 * row lock the write can succeed after withdrawal and leave a hidden occupied
 * bed, boarding allocation, or pending exeat behind.
 *
 * Feature 06 FR-011: with a caller scope the lock is also pinned to the
 * caller's leaf school, so a sibling-school learner is refused exactly like a
 * missing one (no existence oracle across leaves).
 */
export async function lockLiveBoardingStudent(
  tx: Pick<Prisma.TransactionClient, '$queryRaw'>,
  studentId: string,
  tenantId: string,
  scope?: ActorOrganizationScope,
) {
  if (!scope) {
    await lockLiveStudent(tx, studentId, tenantId);
    return;
  }
  const [student] = await tx.$queryRaw<Array<{ id: string }>>(Prisma.sql`
    SELECT id
    FROM public.students
    WHERE id = ${studentId}::uuid
      AND tenant_id = ${tenantId}::uuid
      AND deleted_at IS NULL
      ${boardingOrganizationScopeSql(Prisma.sql`organization_id`, scope)}
    FOR UPDATE
  `);
  if (!student) throw new NotFoundException('Student not found');
}
