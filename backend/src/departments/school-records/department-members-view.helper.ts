import type { PrismaService } from '../../prisma/prisma.service';
import type { DepartmentLeafScope } from '../department-scope.helper';
import { governedMemberships } from './department-membership.readers';

/**
 * SR-004, SR-005: the department detail keeps its existing member rows and
 * adds the governed memberships in force at the department's school.
 */
export async function withGovernedMembers<
  Department extends {
    id: string;
    organization_id: string | null;
    staff_departments?: object[];
  },
>(prisma: PrismaService, department: Department, scope: DepartmentLeafScope) {
  if (!department.organization_id) return department;
  const governed = await governedMemberships(prisma, {
    tenantId: scope.tenantId,
    schoolIds: [department.organization_id],
    departmentId: department.id,
  });
  if (governed.length === 0) return department;
  return {
    ...department,
    staff_departments: [
      ...(department.staff_departments ?? []),
      ...governed.map(({ staff, organization_id: _school, ...membership }) => ({
        ...membership,
        tenant_id: scope.tenantId,
        left_at: null,
        staff: {
          id: staff.id,
          staff_number: staff.staff_number,
          designation: staff.designation,
          profiles: staff.profiles,
        },
      })),
    ],
  };
}
