import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { ROLE_CONTEXT_MUTATION_AUTHORIZING_ROLES } from '../onboarding/inviter-authorizing-roles';
import { assertRoleTargetInTenant } from './role-mutation-policy';
import { profileOrganizationAuthorityWhere } from '../users/users-profile-organization-scope.helper';
import {
  resolveActorCapabilityOrganizationScope,
  resolveActorRoleRows,
  roleRowsAuthorizingCapabilities,
  scopeFromRoleRows,
} from '../common/organization-scope.helper';
import {
  assertActorCanMutateRoleInOrganization,
  resolveGrantOrganizationId,
  roleRowWriteScopeWhere,
} from './role-grant-scope.helper';
import {
  ROLE_CONTEXT_RESPONSE_SELECT,
  toRoleContextResponse,
} from './role-context-response.mapper';
import { callerCursorArgs } from '../common/keyset-pagination.helper';

/**
 * INV-TENANCY-002 for /auth/roles/contexts.
 *
 * Every handler on that controller used to compare `tenant_id` alone:
 *   • GET listed EVERY school's staff-to-role map to any tenant `admin`
 *     (which is also where the ids the PATCH/DELETE routes accept come from);
 *   • POST created the row with no `organization_id` at all — i.e. the
 *     tenant-wide grant, the widest one there is — on authority resolved
 *     without any school;
 *   • PATCH/DELETE took an id and never asked which school its row belonged to.
 *
 * The school a caller's authority comes from now bounds all four. A tenant-wide
 * caller (`organization_id IS NULL`, which legacy role rows and single-school
 * tenants have) is unaffected.
 *
 * Kept out of the controller so it stays under the 150-line controller limit.
 */

export interface RoleContextCreateInput {
  user_id: string;
  role: string;
  organization_id?: string;
  department?: string | null;
  title?: string | null;
}

/** Role rows of this tenant that the caller's own schools cover. */
export async function listRoleContextsInActorScope(
  prisma: PrismaService,
  tenantId: string,
  actorUserId: string,
  page: { cursor?: string; take: number } = { take: 50 },
) {
  const scope = await resolveActorCapabilityOrganizationScope(
    prisma,
    tenantId,
    actorUserId,
    ROLE_CONTEXT_MUTATION_AUTHORIZING_ROLES,
  );
  const rows = await prisma.user_roles.findMany({
    where: { tenant_id: tenantId, ...roleRowWriteScopeWhere(scope) },
    orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
    take: page.take + 1,
    ...callerCursorArgs(page.cursor),
    select: ROLE_CONTEXT_RESPONSE_SELECT,
  });
  const hasMore = rows.length > page.take;
  const items = hasMore ? rows.slice(0, page.take) : rows;
  return {
    items: items.map(toRoleContextResponse),
    hasMore,
    nextCursor: hasMore ? (items.at(-1)?.id ?? null) : null,
  };
}

/**
 * Create a role context filed under the school the caller's authority comes
 * from, with the ceiling judged on the roles effective in that school.
 */
export async function createRoleContextInActorScope(
  prisma: PrismaService,
  tenantId: string,
  actorUserId: string,
  data: RoleContextCreateInput,
) {
  // tenant_id comes ONLY from the JWT; ignore any body-supplied tenant_id.
  await assertRoleTargetInTenant(prisma, tenantId, data.user_id);
  // SEC-F5-REV: only the rows whose own role admits POST /roles/contexts
  // (@Roles ADMIN) donate scope and ceiling. Otherwise ADMIN@A plus a
  // NULL-organization TEACHER row resolved a tenant-wide scope and filed a
  // tenant-wide grant on school-A authority.
  const actorRows = roleRowsAuthorizingCapabilities(
    await resolveActorRoleRows(prisma, tenantId, actorUserId),
    ROLE_CONTEXT_MUTATION_AUTHORIZING_ROLES,
  );
  if (actorRows.length === 0) {
    throw new ForbiddenException(
      'No role row authorizes this organization-scoped operation',
    );
  }
  const actorScope = scopeFromRoleRows(actorRows);
  // SEC-118: the target profile, not only the new grant, must be in scope.
  const target = await prisma.profiles.findFirst({
    where: {
      id: data.user_id,
      tenant_id: tenantId,
      ...profileOrganizationAuthorityWhere(actorScope),
    },
    select: { id: true },
  });
  if (!target) throw new NotFoundException('User not found in tenant');
  const organizationId = resolveGrantOrganizationId(
    actorScope,
    data.organization_id,
  );
  const role = assertActorCanMutateRoleInOrganization(
    actorRows,
    organizationId,
    data.role,
  );
  const created = await prisma.user_roles.create({
    data: {
      user_id: data.user_id,
      role,
      department: data.department ?? null,
      title: data.title ?? null,
      tenant_id: tenantId,
      organization_id: organizationId,
    },
    select: ROLE_CONTEXT_RESPONSE_SELECT,
  });
  return toRoleContextResponse(created);
}
