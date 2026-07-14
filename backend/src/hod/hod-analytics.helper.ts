import { PrismaService } from '../prisma/prisma.service';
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
): Promise<{ tenantId: string; name: string } | null> {
  const u = await prisma.profiles.findUnique({
    where: { id: userId },
    select: { tenant_id: true },
  });
  const tenantId = u?.tenant_id ?? null;
  if (!tenantId) return null;
  await assertHeadsDepartment(prisma, departmentId, tenantId, userId, roles);
  const dept = await prisma.departments.findFirst({
    where: { id: departmentId, tenant_id: tenantId },
    select: { name: true },
  });
  return dept ? { tenantId, name: dept.name } : null;
}
