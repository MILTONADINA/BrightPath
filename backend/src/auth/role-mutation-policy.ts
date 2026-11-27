import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import {
  assertCanGrantRole,
  resolveInviterRolesForOrganization,
} from '../onboarding/invitation-role-ceiling';
import { APP_ROLES, normalizeRole } from './app-roles';
import { ROLE_CONTEXT_MUTATION_AUTHORIZING_ROLES } from '../onboarding/inviter-authorizing-roles';

const PLATFORM_ONLY_ROLES = new Set<string>([
  APP_ROLES.PLATFORM_ADMIN,
  APP_ROLES.VENDOR,
]);

/**
 * Apply the ordinary hierarchy ceiling plus the platform boundary.
 *
 * Tenant OWNER is intentionally allowed to manage tenant-governance roles, but
 * never PLATFORM_ADMIN/VENDOR. Without this second boundary an owner could add
 * a tenant-scoped platform_admin row and RolesGuard would accept it on global
 * platform routes, exposing every tenant.
 */
export function assertActorCanMutateRole(
  actorRoles: readonly string[],
  targetRole: string,
): string {
  assertCanGrantRole(actorRoles, targetRole);
  const normalized = normalizeRole(targetRole);
  if (
    normalized &&
    PLATFORM_ONLY_ROLES.has(normalized) &&
    !actorRoles.some((role) => normalizeRole(role) === APP_ROLES.PLATFORM_ADMIN)
  ) {
    throw new ForbiddenException(
      'Only a platform admin may grant or revoke a platform role',
    );
  }
  return normalized as string;
}

/**
 * INV-TENANCY-002 — resolve authority in the school the role row belongs to.
 *
 * The authority MUST come from a role row in the school the mutation lands in.
 * `organizationId === null` means the mutated grant is tenant-wide, so only a
 * tenant-wide role row may authorize it.
 */
export async function resolveRoleForMutationInOrganization(
  prisma: PrismaService,
  tenantId: string,
  actorUserId: string,
  targetRole: string,
  organizationId: string | null,
): Promise<string> {
  const actorRoles = await resolveInviterRolesForOrganization(
    prisma,
    tenantId,
    actorUserId,
    organizationId,
    ROLE_CONTEXT_MUTATION_AUTHORIZING_ROLES,
  );
  return assertActorCanMutateRole(actorRoles, targetRole);
}

/**
 * Authorize both sides of a role replacement.
 *
 * Checking only the new low-privilege role lets an ADMIN PATCH an OWNER or
 * PLATFORM_ADMIN row to teacher, stripping the incumbent's authority even
 * though the same actor cannot revoke that original role.
 *
 * INV-TENANCY-002: the row is addressed by primary key, so `tenant_id` alone
 * was the ONLY thing standing between a school-A admin and a school-B role row
 * — the PATCH then demoted another school's HOD on school-A authority. The
 * actor's roles are therefore resolved IN THE ROW'S OWN SCHOOL: a school-A row
 * contributes no authority over a school-B row, and only a tenant-wide row
 * (`organization_id IS NULL`) may rewrite a tenant-wide grant.
 */
export async function resolveRoleReplacement(
  prisma: PrismaService,
  tenantId: string,
  actorUserId: string,
  roleContextId: string,
  targetRole?: string,
): Promise<{
  currentRole: string;
  nextRole: string;
  organizationId: string | null;
}> {
  const current = await prisma.user_roles.findFirst({
    where: { id: roleContextId, tenant_id: tenantId },
    select: { role: true, organization_id: true },
  });
  if (!current) throw new NotFoundException('Role context not found');

  const actorRoles = await resolveInviterRolesForOrganization(
    prisma,
    tenantId,
    actorUserId,
    current.organization_id ?? null,
    ROLE_CONTEXT_MUTATION_AUTHORIZING_ROLES,
  );
  assertActorCanMutateRole(actorRoles, current.role);
  return {
    currentRole: current.role,
    nextRole:
      targetRole === undefined
        ? (normalizeRole(current.role) ?? current.role)
        : assertActorCanMutateRole(actorRoles, targetRole),
    organizationId: current.organization_id ?? null,
  };
}

/**
 * A tenant role may only be attached to a profile provisioned in that tenant.
 *
 * user_roles references auth_users rather than profiles, so the FK alone would
 * let an admin attach a tenant role to an orphan/null-tenant auth account. The
 * role guard could then turn that row into live tenant access.
 */
export async function assertRoleTargetInTenant(
  prisma: Pick<PrismaService, 'profiles'>,
  tenantId: string,
  targetUserId: string,
): Promise<void> {
  const target = await prisma.profiles.findFirst({
    where: { id: targetUserId, tenant_id: tenantId },
    select: { id: true },
  });
  if (!target) throw new NotFoundException('User not found in tenant');
}
