import { ConflictException } from '@nestjs/common';
import type { Prisma } from '@prisma/client';

type LeavePolicyReader = Pick<
  Prisma.TransactionClient,
  'students' | 'boarding_placement_policy_versions'
>;

/**
 * The school policy version a leave decision is judged under (BP-BOARDING-
 * LEAVE-APPROVE-001, FR-005). The version is the latest configured version for
 * the learner's school in the same tenant. There is no default (LB-07): a school
 * with no configured policy refuses with POLICY_NOT_CONFIGURED.
 */
export async function currentLeavePolicyVersion(
  tx: LeavePolicyReader,
  tenantId: string,
  studentId: string,
): Promise<number> {
  const student = await tx.students.findFirst({
    where: { id: studentId, tenant_id: tenantId },
    select: { organization_id: true },
  });
  const policy = student
    ? await tx.boarding_placement_policy_versions.findFirst({
        where: {
          tenant_id: tenantId,
          organization_id: student.organization_id,
        },
        orderBy: { version: 'desc' },
        select: { version: true },
      })
    : null;
  if (!policy) {
    throw new ConflictException({
      code: 'POLICY_NOT_CONFIGURED',
      message: 'Boarding policy is not configured for this school',
    });
  }
  return policy.version;
}
