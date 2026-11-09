import { PayloadTooLargeException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { profileOrganizationAuthorityWhere } from './users-profile-organization-scope.helper';
import { roleRowWriteScopeWhere } from '../auth/role-grant-scope.helper';
import { Prisma } from '@prisma/client';
import { PROFILE_APPLIED_SELECT } from '../common/applied-schema-selects';

/**
 * Complete (non-truncated) tenant profile+role snapshot for
 * GET /users/profiles-with-roles.
 *
 * The previous inline implementation read `take: 100` profiles and a SHARED
 * `take: 500` cap across ALL of their user_roles rows, then returned a bare
 * array with no completeness signal. Two live consumers treat that array as the
 * whole tenant:
 *   - the "send to all" recipient resolver (useMessageSend) — every profile
 *     past the first 100 silently never receives the announcement;
 *   - any role editor seeded from this payload — a profile whose roles fell off
 *     the aggregate 500-row cap comes back with an INCOMPLETE role list, and a
 *     replace-the-whole-set write then deletes the roles that were never shown.
 *
 * A capped read must never be presented as a complete dataset. This helper
 * therefore sweeps the tenant in bounded pages and returns everything, and
 * fails CLOSED (413) rather than silently truncating when a tenant is larger
 * than the ceiling — callers that need a slice have
 * GET /users/profiles-with-roles/page.
 */

/** Bounded page size for the internal sweep. */
export const PROFILE_SWEEP_PAGE = 500;
/** Bounded `IN (...)` size for the per-profile role lookup. */
export const ROLE_LOOKUP_CHUNK = 500;
/** Hard ceiling: beyond this the caller must use the paginated endpoint. */
export const PROFILES_WITH_ROLES_MAX = 5000;

type ProfileRow = Prisma.profilesGetPayload<{
  select: typeof PROFILE_APPLIED_SELECT;
}>;

async function sweepTenantProfiles(
  prisma: PrismaService,
  tenantId: string,
  scope: ActorOrganizationScope | undefined,
): Promise<ProfileRow[]> {
  const profiles: ProfileRow[] = [];
  let cursor: string | undefined;
  for (;;) {
    const batch = await prisma.profiles.findMany({
      where: {
        tenant_id: tenantId,
        ...profileOrganizationAuthorityWhere(scope),
        ...(cursor === undefined ? {} : { id: { gt: cursor } }),
      },
      // Keyset on the immutable id. An offset over a mutable sort key (name)
      // lets a profile renamed between pages move behind the read position and
      // vanish from the snapshot; an id cursor cannot be displaced by a rename.
      orderBy: { id: 'asc' },
      take: PROFILE_SWEEP_PAGE,
      select: PROFILE_APPLIED_SELECT,
    });
    profiles.push(...batch);
    // Fail CLOSED before the early return: a tenant larger than the ceiling
    // must surface an error, never a silently short "complete" list.
    if (profiles.length > PROFILES_WITH_ROLES_MAX) {
      throw new PayloadTooLargeException(
        'Too many profiles to return in one response; use /users/profiles-with-roles/page',
      );
    }
    if (batch.length < PROFILE_SWEEP_PAGE) break;
    cursor = batch[batch.length - 1].id;
  }
  // Presentation order is by name (then id), applied after the complete sweep.
  return profiles.sort(
    (a, b) =>
      (a.full_name ?? '').localeCompare(b.full_name ?? '') ||
      a.id.localeCompare(b.id),
  );
}

async function loadRolesFor(
  prisma: PrismaService,
  tenantId: string,
  userIds: string[],
  scope: ActorOrganizationScope | undefined,
) {
  const byUser = new Map<string, { role: string }[]>();
  for (let i = 0; i < userIds.length; i += ROLE_LOOKUP_CHUNK) {
    const chunk = userIds.slice(i, i + ROLE_LOOKUP_CHUNK);
    const rows = await prisma.user_roles.findMany({
      // prisma-scan-allow-unbounded: bounded by chunk size x role catalogue.
      where: {
        tenant_id: tenantId,
        user_id: { in: chunk },
        ...roleRowWriteScopeWhere(
          scope ?? { tenantWide: false, organizationIds: [] },
        ),
      },
      select: { user_id: true, role: true },
    });
    for (const row of rows) {
      const list = byUser.get(row.user_id) ?? [];
      list.push({ role: row.role });
      byUser.set(row.user_id, list);
    }
  }
  return byUser;
}

export async function getAllTenantProfilesWithRoles(
  prisma: PrismaService,
  tenantId: string,
  scope?: ActorOrganizationScope,
) {
  const profiles = await sweepTenantProfiles(prisma, tenantId, scope);
  const byUser = await loadRolesFor(
    prisma,
    tenantId,
    profiles.map((profile) => profile.id),
    scope,
  );
  return profiles.map((profile) => ({
    ...profile,
    roles: byUser.get(profile.id) ?? [],
  }));
}
