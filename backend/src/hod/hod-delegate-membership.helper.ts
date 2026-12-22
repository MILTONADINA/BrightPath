import { BadRequestException, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { governedMemberships } from '../departments/school-records/department-membership.readers';
import {
  createDelegationIdempotent,
  findHeadedDepartment,
  type HodCaller,
} from './hod-headship';

interface DelegationDepartment {
  id: string;
  name: string;
  organization_id: string | null;
}

/**
 * A department grant may only target active staff who actually belong to the
 * target department and school. A same-tenant profile is not membership.
 */
export async function assertDelegateDepartmentMembership(
  prisma: PrismaService,
  tenantId: string,
  delegateUserId: string,
  department: DelegationDepartment,
): Promise<void> {
  if (!department.organization_id) {
    throw new BadRequestException(
      'The department has no unambiguous organization scope',
    );
  }
  const staff = await prisma.staff.findFirst({
    where: {
      tenant_id: tenantId,
      organization_id: department.organization_id,
      user_id: delegateUserId,
      deleted_at: null,
      OR: [
        { department: { in: [department.id, department.name] } },
        {
          staff_departments: {
            some: {
              tenant_id: tenantId,
              department_id: department.id,
              left_at: null,
            },
          },
        },
      ],
    },
    select: { id: true },
  });
  // feature-62 SR-004: or a governed membership in force at that school.
  const isGovernedMember = async () => {
    const governed = await governedMemberships(prisma, {
      tenantId,
      schoolIds: [department.organization_id as string],
      departmentId: department.id,
    });
    if (governed.length === 0) return false;
    const delegate = await prisma.staff.findFirst({
      where: {
        tenant_id: tenantId,
        user_id: delegateUserId,
        deleted_at: null,
        id: { in: governed.map((m) => m.staff_id) },
      },
      select: { id: true },
    });
    return delegate !== null;
  };
  if (!staff && !(await isGovernedMember())) {
    throw new NotFoundException(
      'Delegate must be active staff in the target department and school',
    );
  }
}

/** Authorize the target department and persist one membership-bound grant. */
export async function createScopedDepartmentDelegation(
  prisma: PrismaService,
  data: Prisma.department_delegationsUncheckedCreateInput,
  caller: HodCaller,
) {
  if (!data.department_id) throw new NotFoundException('Department not found');
  const department = await findHeadedDepartment(
    prisma,
    data.department_id,
    data.tenant_id,
    caller,
  );
  await assertDelegateDepartmentMembership(
    prisma,
    data.tenant_id,
    data.delegate_id,
    department,
  );
  return createDelegationIdempotent(prisma, data);
}
