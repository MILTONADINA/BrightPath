import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import {
  NO_STAFF_ORGANIZATION_SCOPE,
  staffTenantRelationWhere,
  staffOrganizationScopeWhere,
} from './staff-organization-scope.helper';

export async function getStaffStats(
  prisma: PrismaService,
  tenantId: string,
  organizationId: string | undefined,
  organizationScope: ActorOrganizationScope = NO_STAFF_ORGANIZATION_SCOPE,
) {
  const where: Prisma.staffWhereInput = {
    tenant_id: tenantId,
    deleted_at: null,
    ...staffTenantRelationWhere(
      tenantId,
      staffOrganizationScopeWhere(organizationScope, organizationId),
    ),
  };
  const [total, active, onLeave, teaching, fullTime, partTime, contract] =
    await Promise.all([
      prisma.staff.count({ where }),
      prisma.staff.count({
        where: { ...where, employment_status: 'active' },
      }),
      prisma.staff.count({
        where: { ...where, employment_status: 'on_leave' },
      }),
      prisma.staff.count({
        where: {
          ...where,
          users: {
            is: {
              tenant_id: tenantId,
              subject_assignments: { some: { tenant_id: tenantId } },
            },
          },
        },
      }),
      prisma.staff.count({
        where: { ...where, employee_type: 'full_time' },
      }),
      prisma.staff.count({
        where: { ...where, employee_type: 'part_time' },
      }),
      prisma.staff.count({
        where: { ...where, employee_type: 'contract' },
      }),
    ]);
  return {
    total,
    active,
    onLeave,
    teaching,
    nonTeaching: total - teaching,
    fullTime,
    partTime,
    contract,
  };
}
