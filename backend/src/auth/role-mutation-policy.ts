import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import {
  assertCanGrantRole,
  resolveInviterRoles,
} from '../onboarding/invitation-role-ceiling';
import { APP_ROLES, normalizeRole } from './app-roles';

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

/** Resolve the tenant-scoped actor once, then return the canonical role. */
export async function resolveRoleForMutation(
  prisma: PrismaService,
  tenantId: string,
  actorUserId: string,
  targetRole: string,
): Promise<string> {
  const actorRoles = await resolveInviterRoles(prisma, tenantId, actorUserId);
  return assertActorCanMutateRole(actorRoles, targetRole);
}

/**
 * Authorize both sides of a role replacement.
 *
 * Checking only the new low-privilege role lets an ADMIN PATCH an OWNER or
 * PLATFORM_ADMIN row to teacher, stripping the incumbent's authority even
 * though the same actor cannot revoke that original role.
 */
export async function resolveRoleReplacement(
  prisma: PrismaService,
  tenantId: string,
  actorUserId: string,
  roleContextId: string,
  targetRole: string,
): Promise<{ currentRole: string; nextRole: string }> {
  const current = await prisma.user_roles.findFirst({
    where: { id: roleContextId, tenant_id: tenantId },
    select: { role: true },
  });
  if (!current) throw new NotFoundException('Role context not found');

  const actorRoles = await resolveInviterRoles(prisma, tenantId, actorUserId);
  assertActorCanMutateRole(actorRoles, current.role);
  return {
    currentRole: current.role,
    nextRole: assertActorCanMutateRole(actorRoles, targetRole),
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
  prisma: PrismaService,
  tenantId: string,
  targetUserId: string,
): Promise<void> {
  const target = await prisma.profiles.findFirst({
    where: { id: targetUserId, tenant_id: tenantId },
    select: { id: true },
  });
  if (!target) throw new NotFoundException('User not found in tenant');
}
