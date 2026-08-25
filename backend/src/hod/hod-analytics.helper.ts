import { PrismaService } from '../prisma/prisma.service';
import { NotFoundException } from '@nestjs/common';
import type { ActorRoleRow } from '../common/organization-scope.helper';
import { assertHeadsDepartment } from './hod-headship';

/** Row cap shared by the HOD department-analytics reads. */
export const HOD_ANALYTICS_CAP = 1000;

/**
 * Resolve the caller's tenant, assert headship of the target department, and
 * return { tenantId, name } — or null when the caller has no tenant or the
 * department does not exist (honest empty result). Privileged roles keep
 * school-wide scope; a plain HOD is object-level confined to a department they
 * head (throws inside assertHeadsDepartment otherwise).
 *
 * Shared by HodAnalyticsService and HodDepartmentStaffService so neither grows
 * past the 200-line service cap.
 */
export async function resolveHeadedDepartment(
  prisma: PrismaService,
  userId: string,
  departmentId: string,
  roles?: string[],
  roleRows: readonly ActorRoleRow[] = [],
): Promise<{
  tenantId: string;
  name: string;
  organizationId: string | null;
} | null> {
  const u = await prisma.profiles.findUnique({
    where: { id: userId },
    select: { tenant_id: true },
  });
  const tenantId = u?.tenant_id ?? null;
  if (!tenantId) return null;
  try {
    await assertHeadsDepartment(
      prisma,
      departmentId,
      tenantId,
      userId,
      roles,
      roleRows,
    );
  } catch (error) {
    if (error instanceof NotFoundException) return null;
    throw error;
  }
  const dept = await prisma.departments.findFirst({
    where: { id: departmentId, tenant_id: tenantId },
    select: { name: true, organization_id: true },
  });
  return dept
    ? {
        tenantId,
        name: dept.name,
        organizationId: dept.organization_id,
      }
    : null;
}
