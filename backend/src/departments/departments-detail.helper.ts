import { NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { DEPARTMENTS_UNAPPLIED_OMIT } from '../common/pending-schema.helper';
import {
  DepartmentLeafScope,
  departmentScopeWhere,
} from './department-scope.helper';

/** One department of the granted schools, with its members of those schools. */
export async function findDepartmentDetail(
  prisma: PrismaService,
  id: string,
  scope: DepartmentLeafScope,
) {
  const department = await prisma.departments.findFirst({
    where: { id, ...departmentScopeWhere(scope) },
    omit: DEPARTMENTS_UNAPPLIED_OMIT,
    include: {
      staff_departments: {
        // R70: hide soft-deleted staff (membership row survives, no cascade).
        // Feature 30 FR-073: a sibling-school staff member is not shown.
        where: {
          tenant_id: scope.tenantId,
          staff: {
            is: {
              deleted_at: null,
              organization_id: { in: [...scope.organizationIds] },
            },
          },
        },
        include: {
          // PII clamp: identity fields only, never salary/PII.
          staff: {
            select: {
              id: true,
              staff_number: true,
              designation: true,
              profiles: { select: { full_name: true } },
            },
          },
        },
      },
    },
  });

  if (!department) {
    throw new NotFoundException('Department not found');
  }

  return department;
}
