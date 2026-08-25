import { PrismaService } from '../prisma/prisma.service';
import { readCompleteSet } from '../common/complete-read.helper';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { staffOrganizationScopeWhere } from './staff-organization-scope.helper';
import { organizationRecordScopeWhere } from '../common/organization-scope.helper';

const ELIGIBLE_HOD_PAGE_SIZE = 100;
const ELIGIBLE_HOD_CEILING = 5_000;

/** Read the eligible-HOD set completely; never present page one as the set. */
export function loadAllEligibleHodStaff(
  prisma: PrismaService,
  tenantId: string,
  schoolId?: string,
  organizationScope?: ActorOrganizationScope,
) {
  return readCompleteSet(
    'eligible HOD staff',
    (take, cursorId) =>
      prisma.staff.findMany({
        where: {
          tenant_id: tenantId,
          deleted_at: null,
          employment_status: 'active',
          ...staffOrganizationScopeWhere(
            organizationScope ?? {
              tenantWide: false,
              organizationIds: [],
            },
            schoolId,
          ),
        },
        include: {
          profiles: { select: { id: true, full_name: true, email: true } },
        },
        orderBy: { id: 'asc' },
        take,
        ...(cursorId ? { cursor: { id: cursorId }, skip: 1 } : {}),
      }),
    { pageSize: ELIGIBLE_HOD_PAGE_SIZE, ceiling: ELIGIBLE_HOD_CEILING },
  );
}

/** Complete eligible-HOD read, including only role rows visible in scope. */
export async function loadEligibleHodViews(
  prisma: PrismaService,
  tenantId: string,
  schoolId: string | undefined,
  organizationScope: ActorOrganizationScope,
) {
  const staff = await loadAllEligibleHodStaff(
    prisma,
    tenantId,
    schoolId,
    organizationScope,
  );
  const userIds = staff.map((row) => row.user_id);
  const roles = userIds.length
    ? await prisma.user_roles.findMany({
        // prisma-scan-allow-unbounded: bounded by complete eligible staff set
        where: {
          user_id: { in: userIds },
          tenant_id: tenantId,
          ...organizationRecordScopeWhere(organizationScope),
        },
        select: { user_id: true, role: true },
      })
    : [];
  const rolesByUser = new Map<string, Array<{ role: string }>>();
  for (const role of roles) {
    const list = rolesByUser.get(role.user_id) ?? [];
    list.push({ role: role.role });
    rolesByUser.set(role.user_id, list);
  }
  return staff.map((row) => ({
    id: row.id,
    profile: row.profiles
      ? {
          id: row.profiles.id,
          full_name: row.profiles.full_name ?? '',
          email: row.profiles.email ?? '',
        }
      : null,
    user_roles: rolesByUser.get(row.user_id) ?? [],
  }));
}
