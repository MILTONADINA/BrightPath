import { BadRequestException, ForbiddenException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import {
  APP_ROLES,
  getRoleLevel,
  isValidRole,
  normalizeRole,
} from '../auth/app-roles';
import {
  assertScopeCoversOrganization,
  resolveActorRoleRows,
  roleRowsAuthorizingCapabilities,
  rolesEffectiveInOrganization,
  scopeFromRoleRows,
  type UserRoleScopeReader,
} from '../common/organization-scope.helper';

/**
 * R18-11: role-ceiling enforcement for invitation creation.
 *
 * POST /onboarding/invitations is gated by @Roles(ADMIN, PRINCIPAL,
 * PLATFORM_ADMIN), but OnboardingService.createInvitation previously wrote the
 * client-supplied `role` verbatim into user_invitations_v2 with NO check that
 * the inviter outranks the target role. On acceptance the same role is granted
 * verbatim into user_roles — so an ADMIN (hierarchy level 35) or PRINCIPAL
 * (level 15) could mint an `owner`/`platform_admin` invitation and, once the
 * attacker-controlled email accepts, acquire owner/platform_admin in the tenant
 * (vertical privilege escalation). The Prisma DB role bypasses RLS, so there is
 * no DB-layer backstop. The parallel Supabase edge path already enforces this
 * via canInviteRole (supabase/functions/_shared/invitation-roles.ts); this is
 * the NestJS equivalent.
 *
 * Lives in its own file so OnboardingService stays under the backend god-file
 * limit, mirroring department-fk-guard / university-fk-guards.
 *
 * Rules (fail CLOSED):
 *  1. `invitedRole` must be a recognised application role, else BadRequest.
 *  2. VENDOR and PLATFORM_ADMIN may be granted only by PLATFORM_ADMIN.
 *     OWNER/SCHOOL_OWNER and ORG_ADMIN may be granted by PLATFORM_ADMIN or
 *     OWNER/SCHOOL_OWNER.
 *  3. Otherwise the inviter may not grant a role MORE privileged than their own
 *     most-privileged role: require ROLE_HIERARCHY[invitedRole] >= the minimum
 *     (= most privileged) level across the inviter's roles, else Forbidden.
 *  4. An inviter with NO recognised role can grant nothing (min level Infinity →
 *     every comparison fails closed).
 */

/**
 * The platform/governance tier. Compared on the NORMALISED role so aliases
 * (e.g. school_admin→admin, school_owner→owner) resolve correctly.
 */
const GOVERNANCE_TIER: ReadonlySet<string> = new Set<string>([
  APP_ROLES.VENDOR,
  APP_ROLES.PLATFORM_ADMIN,
  APP_ROLES.OWNER,
  APP_ROLES.SCHOOL_OWNER,
  APP_ROLES.ORG_ADMIN,
]);

const PLATFORM_ONLY_TIER: ReadonlySet<string> = new Set<string>([
  APP_ROLES.VENDOR,
  APP_ROLES.PLATFORM_ADMIN,
]);

/**
 * Roles that are permitted to grant a governance-tier role. PLATFORM_ADMIN and
 * OWNER (SCHOOL_OWNER normalises to OWNER) are the only ones.
 */
const GOVERNANCE_GRANTERS: ReadonlySet<string> = new Set<string>([
  APP_ROLES.PLATFORM_ADMIN,
  APP_ROLES.OWNER,
]);

/**
 * The most-privileged (lowest) hierarchy level across the inviter's roles.
 * Returns Infinity when the inviter has no recognised role (fail closed).
 */
function minInviterLevel(inviterRoles: readonly string[]): number {
  let level = Infinity;
  for (const role of inviterRoles) {
    const roleLevel = getRoleLevel(role);
    if (roleLevel < level) level = roleLevel;
  }
  return level;
}

/**
 * Throw if `inviterRoles` is not permitted to create an invitation that grants
 * `invitedRole`. Returns void when the grant is allowed.
 */
export function assertCanGrantRole(
  inviterRoles: readonly string[],
  invitedRole: string,
): void {
  // (1) target role must be a known application role.
  if (!isValidRole(invitedRole)) {
    throw new BadRequestException(`Unknown role: ${invitedRole}`);
  }

  const normalizedInvited = normalizeRole(invitedRole);
  const inviterLevel = minInviterLevel(inviterRoles);

  // An inviter with no recognised role can grant nothing.
  if (!Number.isFinite(inviterLevel)) {
    throw new ForbiddenException(
      'You do not have a recognised role to grant invitations',
    );
  }

  // (2) platform roles require PLATFORM_ADMIN. Tenant-governance roles permit
  // PLATFORM_ADMIN or OWNER.
  if (normalizedInvited && GOVERNANCE_TIER.has(normalizedInvited)) {
    if (PLATFORM_ONLY_TIER.has(normalizedInvited)) {
      const hasPlatformAuthority = inviterRoles.some(
        (role) => normalizeRole(role) === APP_ROLES.PLATFORM_ADMIN,
      );
      if (!hasPlatformAuthority) {
        throw new ForbiddenException(
          'Only a platform admin may grant a platform role',
        );
      }
      return;
    }
    const inviterCanGrantGovernance = inviterRoles.some((role) => {
      const normalized = normalizeRole(role);
      return normalized !== null && GOVERNANCE_GRANTERS.has(normalized);
    });
    if (!inviterCanGrantGovernance) {
      throw new ForbiddenException(
        'Only a platform admin or owner may grant a platform or governance role',
      );
    }
    return;
  }

  // (3) cannot grant a MORE privileged role than self (lower number = more
  // privileged). Equal authority is allowed.
  const invitedLevel = getRoleLevel(invitedRole);
  if (invitedLevel < inviterLevel) {
    throw new ForbiddenException(
      'Cannot grant a role with higher authority than your own',
    );
  }
}

/**
 * Resolve only the inviter roles effective where the grant lands. The
 * organization argument is deliberately required: a tenant-only compatibility
 * overload would recreate the school-A -> school-B grant bypass.
 *
 * SEC-F5 / INV-TENANCY-002 (ADR-006 one school per leaf): `authorizingRoles`
 * is equally required. Only the caller's rows whose OWN role holds the
 * granting capability (the route's @Roles set, or the account-provisioning set
 * on a re-check) may donate scope or ceiling. Otherwise ADMIN@school-A plus
 * PARENT@school-B passed the school check through the PARENT row and the
 * ceiling through equal level, letting a school-A administrator mint a
 * school-B parent.
 */
export async function resolveInviterRoles(
  prisma: UserRoleScopeReader,
  tenantId: string,
  invitedByUserId: string,
  organizationId: string | null,
  authorizingRoles: readonly string[],
): Promise<string[]> {
  // Fail closed on a missing inviter / tenant — Prisma treats an `undefined`
  // filter value as "no filter", which would otherwise resolve roles across
  // OTHER users in the tenant and silently elevate the ceiling.
  if (!invitedByUserId || !tenantId) {
    throw new ForbiddenException('Cannot resolve the inviter to grant a role');
  }
  const rows = roleRowsAuthorizingCapabilities(
    await resolveActorRoleRows(prisma, tenantId, invitedByUserId),
    authorizingRoles,
  );
  assertScopeCoversOrganization(
    scopeFromRoleRows(rows),
    organizationId,
    organizationId === null ? 'a tenant-wide grant' : 'that school',
  );
  return rolesEffectiveInOrganization(rows, organizationId);
}

export async function assertInviterCanGrant(
  prisma: UserRoleScopeReader,
  tenantId: string,
  invitedByUserId: string,
  invitedRole: string,
  organizationId: string | null,
  authorizingRoles: readonly string[],
): Promise<void> {
  const inviterRoles = await resolveInviterRoles(
    prisma,
    tenantId,
    invitedByUserId,
    organizationId,
    authorizingRoles,
  );
  assertCanGrantRole(inviterRoles, invitedRole);
}

/**
 * INV-TENANCY-002 — the SCHOOL-AWARE form of the ceiling.
 *
 * This named form remains for call sites where spelling out the school-aware
 * contract improves readability; it delegates to the same mandatory-scope
 * resolver above.
 *
 * This form keeps only the rows that are EFFECTIVE in `organizationId` — the
 * caller's tenant-wide rows (`organization_id IS NULL`, the only tenant-wide
 * grant) plus the rows filed under that school. A caller holding nothing there
 * ends up with an empty role list, which `assertCanGrantRole` already fails
 * closed on (min level Infinity).
 *
 * `organizationId === null` means the grant itself is tenant-wide, so only a
 * tenant-wide row may authorize it.
 */
export async function resolveInviterRolesForOrganization(
  prisma: PrismaService,
  tenantId: string,
  invitedByUserId: string,
  organizationId: string | null,
  authorizingRoles: readonly string[],
): Promise<string[]> {
  return resolveInviterRoles(
    prisma,
    tenantId,
    invitedByUserId,
    organizationId,
    authorizingRoles,
  );
}

/** School-aware `assertInviterCanGrant`. */
export async function assertInviterCanGrantInOrganization(
  prisma: PrismaService,
  tenantId: string,
  invitedByUserId: string,
  invitedRole: string,
  organizationId: string | null,
  authorizingRoles: readonly string[],
): Promise<void> {
  const inviterRoles = await resolveInviterRolesForOrganization(
    prisma,
    tenantId,
    invitedByUserId,
    organizationId,
    authorizingRoles,
  );
  assertCanGrantRole(inviterRoles, invitedRole);
}
