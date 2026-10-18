import { Prisma } from '@prisma/client';
import { normalizeRole } from '../auth/app-roles';
import { PrismaService } from '../prisma/prisma.service';
import { ProfileRolePageQueryDto } from './dto/profile-role-page.dto';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { profileOrganizationAuthorityWhere } from './users-profile-organization-scope.helper';
import { roleRowWriteScopeWhere } from '../auth/role-grant-scope.helper';

export async function getProfilesWithRolesPage(
  prisma: PrismaService,
  tenantId: string,
  query: ProfileRolePageQueryDto,
  scope?: ActorOrganizationScope,
) {
  const search = query.search?.trim();
  const limit = query.limit ?? 100;
  const baseWhere: Prisma.profilesWhereInput = {
    tenant_id: tenantId,
    ...profileOrganizationAuthorityWhere(scope),
    ...(search && {
      OR: [
        { full_name: { contains: search, mode: 'insensitive' } },
        { email: { contains: search, mode: 'insensitive' } },
      ],
    }),
  };
  const [profiles, total] = await Promise.all([
    prisma.profiles.findMany({
      where: {
        ...baseWhere,
        ...(query.cursor && { id: { gt: query.cursor } }),
      },
      orderBy: { id: 'asc' },
      take: limit + 1,
      select: {
        id: true,
        full_name: true,
        email: true,
        phone: true,
        status: true,
        created_at: true,
      },
    }),
    prisma.profiles.count({ where: baseWhere }),
  ]);
  const hasMore = profiles.length > limit;
  const pageProfiles = profiles.slice(0, limit);
  const userIds = pageProfiles.map((profile) => profile.id);
  const roleRows = userIds.length
    ? await prisma.user_roles.findMany({
        // prisma-scan-allow-unbounded: <=100 profiles x finite role catalogue.
        where: {
          tenant_id: tenantId,
          user_id: { in: userIds },
          ...roleRowWriteScopeWhere(
            scope ?? { tenantWide: false, organizationIds: [] },
          ),
        },
        select: { user_id: true, role: true },
      })
    : [];
  const byUser = new Map<string, Set<string>>();
  for (const row of roleRows) {
    const role = normalizeRole(row.role);
    if (!role) continue;
    const roles = byUser.get(row.user_id) ?? new Set<string>();
    roles.add(role);
    byUser.set(row.user_id, roles);
  }
  return {
    items: pageProfiles.map((profile) => ({
      ...profile,
      roles: [...(byUser.get(profile.id) ?? [])].map((role) => ({ role })),
    })),
    pageInfo: {
      hasMore,
      nextCursor: hasMore ? (pageProfiles.at(-1)?.id ?? null) : null,
      total,
    },
  };
}
