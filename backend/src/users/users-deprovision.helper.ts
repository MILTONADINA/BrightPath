import { ForbiddenException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { assertActorCanMutateRole } from '../auth/role-mutation-policy';
import { assertOwnerRemainsAfterUserRemoval } from '../auth/tenant-owner-continuity.guard';
import { revokeAllUserSessions } from '../auth/session-tracking.helper';
import {
  ActorOrganizationScope,
  rolesEffectiveInOrganization,
  scopeFromRoleRows,
} from '../common/organization-scope.helper';
import { resolveUserRoleAdminRows } from './user-role-admin-authority.helper';
import { withUserRoleMembershipTransaction } from './user-role-membership-transaction.helper';
import { bumpPrincipalAuthority } from '../tenancy-lifecycle/authority-generation-bump.helper';

/**
 * Fail closed if the actor cannot revoke the tenant roles held by the target.
 *
 * INV-TENANCY-002: the actor read now carries `organization_id`, because a
 * capability and the school it applies to must come from the SAME role row. A
 * school-A `admin` row previously authorized this whole destructive cascade
 * against a school-B user — the tenant-only comparison could not tell the two
 * schools apart.
 *
 * Two branches, deliberately different:
 *  - a TENANT-WIDE actor (at least one `organization_id IS NULL` row — the only
 *    tenant-wide grant) keeps the tenant-wide ceiling and the tenant-wide
 *    revocation;
 *  - a SCHOOL-SCOPED actor is checked against, and may only revoke, the target's
 *    role rows filed under THEIR OWN schools. A target with no grant in any of
 *    them is refused outright rather than silently having their sessions ended.
 *
 * Returns the actor's scope so the revocation below stays inside it.
 */
export async function assertActorCanDeprovision(
  prisma: Pick<PrismaService, 'user_roles'>,
  tenantId: string,
  actorUserId: string,
  targetUserId: string,
): Promise<ActorOrganizationScope> {
  const [actorRoleRows, targetRoles] = await Promise.all([
    // Resolve only rows that actually authorize user administration. An
    // ADMIN@school-A row must not borrow TEACHER@school-B's organization id.
    resolveUserRoleAdminRows(prisma, tenantId, actorUserId),
    prisma.user_roles.findMany({
      // prisma-scan-allow-unbounded: this distinct authorization catalogue must
      // include every role before the uncapped tenant-role deletion below.
      where: { user_id: targetUserId, tenant_id: tenantId },
      select: { role: true },
      // A user can hold the same role in more than 100 organizations. This
      // authorization scan must cover every distinct role before the uncapped
      // delete below; an arbitrary page can omit a protected OWNER grant.
      distinct: ['role'],
    }),
  ]);
  const scope = scopeFromRoleRows(actorRoleRows);

  if (!scope.tenantWide) {
    const targetRowsInScope = await prisma.user_roles.findMany({
      // prisma-scan-allow-unbounded: every in-scope grant must be authorized
      // before any of them is revoked.
      where: {
        user_id: targetUserId,
        tenant_id: tenantId,
        organization_id: { in: scope.organizationIds },
      },
      select: { role: true, organization_id: true },
      distinct: ['role', 'organization_id'],
    });
    if (targetRowsInScope.length === 0) {
      throw new ForbiddenException(
        'This user holds no grant in a school your role is scoped to',
      );
    }
    for (const row of targetRowsInScope) {
      assertActorCanMutateRole(
        rolesEffectiveInOrganization(
          actorRoleRows,
          row.organization_id ?? null,
        ),
        row.role,
      );
    }
    return scope;
  }

  const actorRoles = actorRoleRows.map(({ role }) => role);
  for (const { role } of targetRoles) {
    assertActorCanMutateRole(actorRoles, role);
  }
  return scope;
}
/**
 * The profile context a surviving (non-deprovisioned) user keeps.
 *
 * INV-TENANCY-002: a deprovision acts only inside the actor's tenant, so the
 * profile is never re-pointed to ANOTHER tenant's membership.
 *  - no surviving membership: a global-only identity, null tenant context
 *    (unchanged);
 *  - survivor in the actor's own tenant: re-point to it (unchanged);
 *  - survivor in another tenant: clear the tenant context (fail closed). Keeping
 *    the actor's tenant would let auth-only (@SkipRoles) routes still resolve
 *    the departed tenant; re-pointing would write another tenant's context.
 */
function profileContextAfterRemoval(
  survivingMembership: {
    tenant_id: string | null;
    organization_id: string | null;
  } | null,
  tenantId: string,
): Prisma.profilesUncheckedUpdateInput {
  if (!survivingMembership) {
    return { tenant_id: null, organization_id: null, school_id: null };
  }
  if (survivingMembership.tenant_id === tenantId) {
    return {
      tenant_id: tenantId,
      organization_id: survivingMembership.organization_id ?? null,
      school_id: survivingMembership.organization_id ?? null,
    };
  }
  return { tenant_id: null, organization_id: null, school_id: null };
}

/**
 * De-provision a user (DELETE /users/:id).
 *
 * A bare `profiles.delete` is NOT a de-provisioning primitive: `user_roles`
 * and `user_sessions` FK `auth_users`, not `profiles`, so they survive the
 * profile delete — and SupabaseStrategy's disabled-account gate keys off
 * `profiles.status`, which no longer exists to gate on. A "deleted" user then
 * keeps authenticating with their surviving role rows.
 *
 * Instead, in one transaction: drop the user's role grants in this tenant (and,
 * for a school-scoped actor, only in their schools), end this tenant's active
 * sessions, and clear or re-point the profile's tenant context so the departed
 * membership cannot resolve. The profile is NOT archived and the auth user is
 * NOT banned here: both are global identity state, and deciding them requires a
 * cross-tenant read whose answer this ADMIN-only route would hand to a tenant
 * admin (INV-TENANCY-001). Global disable belongs to a platform control-plane
 * operation.
 */
export async function deprovisionProfile(
  prisma: PrismaService,
  tenantId: string,
  id: string,
  actorUserId: string,
) {
  return withUserRoleMembershipTransaction(prisma, tenantId, id, async (tx) => {
    const now = new Date();
    const scope = await assertActorCanDeprovision(
      tx,
      tenantId,
      actorUserId,
      id,
    );
    await assertOwnerRemainsAfterUserRemoval(tx, tenantId, id);
    // tenant-scoped: a user may legitimately hold roles in another tenant.
    // INV-TENANCY-002: and school-scoped on top of that when the actor's
    // authority is itself school-scoped — a school-A admin must not strip
    // a grant that belongs to school B or to the tenant as a whole.
    await tx.user_roles.deleteMany({
      where: {
        user_id: id,
        tenant_id: tenantId,
        ...(scope.tenantWide
          ? {}
          : { organization_id: { in: scope.organizationIds } }),
      },
    });
    // FR-003: deprovisioned roles must stop authorizing at the next request.
    await bumpPrincipalAuthority(tx, {
      tenantId,
      principalId: id,
      reason: 'ROLE',
      actorUserId,
    });

    // INV-TENANCY-001: DELETE /users/:id needs only the ADMIN role, so the only
    // fact this route may read is the set it is authorized to change — the
    // actor's tenant and schools. The former `user_roles.count({ user_id })`
    // read every tenant and its result selected the branch below, so a tenant
    // admin learned from the response whether the target held a grant in
    // another tenant. This count proves the confined revocation landed and is
    // never a platform-wide fact.
    const remainingInActorScope = await tx.user_roles.count({
      where: {
        user_id: id,
        tenant_id: tenantId,
        ...(scope.tenantWide
          ? {}
          : { organization_id: { in: scope.organizationIds } }),
      },
    });
    if (remainingInActorScope !== 0) {
      // Unreachable with the identical predicate above; fail closed rather than
      // write a profile context that still authorizes a grant this actor just
      // claimed to revoke. 403 keeps the route's published response set.
      throw new ForbiddenException(
        'Role grants in this tenant were not fully revoked',
      );
    }

    // Global identity state (archiving the shared profile, banning the auth
    // user) is a platform control-plane decision. Taking it here would require
    // reading another tenant's rows and would hand this admin the answer, so the
    // profile keeps only the context a surviving membership proves: the actor's
    // own tenant, or none at all (fail closed).
    const survivingMembership = await tx.user_roles.findFirst({
      where: { user_id: id, tenant_id: { not: null } },
      select: { tenant_id: true, organization_id: true },
      // A shared identity has one active profile context. Pick a stable
      // surviving membership so every request resolves the same tenant.
      orderBy: { id: 'asc' },
    });
    const profile = await tx.profiles.update({
      where: { id },
      data: {
        ...profileContextAfterRemoval(survivingMembership, tenantId),
        updated_at: now,
      },
    });

    // Sessions have tenant scope but no school scope. When another grant
    // in this tenant survives, a school-scoped actor cannot safely end
    // the shared tenant session; dynamic role checks already make the
    // removed school grant unusable.
    if (scope.tenantWide) {
      await revokeAllUserSessions(tx, id, {
        tenantId,
        now,
        transactionClient: true,
      });
    }
    return profile;
  });
}
