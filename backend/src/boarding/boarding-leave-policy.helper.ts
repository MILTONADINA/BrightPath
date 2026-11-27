import { ConflictException } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { boardingStudentWhere } from './boarding-organization-scope.helper';

type LeavePolicyReader = Pick<
  Prisma.TransactionClient,
  'students' | 'boarding_leave_policy_versions'
>;

/**
 * The school LEAVE policy version a leave decision is judged under (BP-BOARDING-
 * LEAVE-APPROVE-001, FR-005). The version is the latest published leave version
 * for the learner's school in the same tenant. It is a separate record from the
 * placement policy (CTO review 2026-11-10). There is no default (LB-07): a
 * school with no published leave policy refuses with POLICY_NOT_CONFIGURED.
 */
export async function currentLeavePolicyVersion(
  tx: LeavePolicyReader,
  tenantId: string,
  studentId: string,
  scope: ActorOrganizationScope,
): Promise<number> {
  // FR-011: the learner is read under the caller's tenant and leaf-school scope.
  const student = await tx.students.findFirst({
    where: { id: studentId, ...boardingStudentWhere(tenantId, scope, false) },
    select: { organization_id: true },
  });
  const policy = student
    ? await tx.boarding_leave_policy_versions.findFirst({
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
