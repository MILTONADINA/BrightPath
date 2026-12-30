import { ForbiddenException, Logger } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { SupabaseClient } from '@supabase/supabase-js';
import { PrismaService } from '../prisma/prisma.service';
import { canonicalPersonId } from '../auth/canonical-ids.helper';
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
import { endInertPlatformGrants } from '../auth/role-grants/platform-grant-ending.helper';
import { declareProfileTenantBinding } from '../common/profile-tenant-binding.helper';
import { canonicalErasureSurvivor } from '../gdpr/gdpr-canonical-membership.helper';
import {
  endExitGrants,
  survivingTenantGrant,
} from '../staff/staff-exit-grants.helper';

const logger = new Logger('UsersDeprovision');

/** Effectively permanent Supabase auth ban (~100 years), matching staff exit. */
const BAN_DURATION = '876000h';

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
 * CTO-TENANT-BIND-002: a survivor proves its own tenant context. The database
 * independently requires prior active membership there and no departed-tenant
 * membership at commit. This is lifecycle recovery, never import adoption.
 */
function profileContextAfterRemoval(
  survivingMembership: {
    tenant_id: string | null;
    organization_id: string | null;
  } | null,
): Prisma.profilesUncheckedUpdateInput {
  return {
    tenant_id: survivingMembership?.tenant_id ?? null,
    organization_id: survivingMembership?.organization_id ?? null,
    school_id: survivingMembership?.organization_id ?? null,
  };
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
 * for a school-scoped actor, only in their schools), end their access grants
 * at the same schools (FR-019), then decide the GLOBAL
 * identity lifecycle. Identity lifecycle is legitimately global: leaving a
 * login live after its last grant anywhere was removed is the orphaned-session
 * bug this route exists to prevent. So the route counts every remaining grant
 * of the identity (INV-TENANCY-001, class IDENTITY_LIFECYCLE):
 *
 *  - a grant remains somewhere: only this tenant's sessions end and the profile
 *    keeps the context a surviving membership proves;
 *  - no grant remains anywhere: the identity is disabled — the profile is
 *    archived (`archived` is one of SupabaseStrategy's DISABLED_STATUSES),
 *    every session in every tenant ends, and the auth user is banned after the
 *    transaction commits.
 *
 * The count is a cross-tenant READ, never a cross-tenant FACT the caller sees.
 * The response is the uniform tenant projection `{ id, removed: true }`; the
 * archived status, the tenant-wide session count and the ban are never returned,
 * logged for the actor, or written to the tenant audit trail.
 */
export async function deprovisionProfile(
  prisma: PrismaService,
  supabase: SupabaseClient,
  tenantId: string,
  targetId: string,
  actorUserId: string,
): Promise<{ id: string; removed: true }> {
  // One spelling at the entry: the lock key and every comparison use it
  // (feature-30 FR-034). A route's UUID pipe keeps the caller's letter case.
  const id = canonicalPersonId(targetId);
  const outcome = await withUserRoleMembershipTransaction(
    prisma,
    tenantId,
    id,
    async (tx) => {
      const now = new Date();
      const scope = await assertActorCanDeprovision(
        tx,
        tenantId,
        actorUserId,
        id,
      );
      await assertOwnerRemainsAfterUserRemoval(tx, tenantId, id);
      // INV-AUTHZ-355: before anything changes the profile's tenant.
      await endInertPlatformGrants(tx, {
        userId: id,
        actorId: actorUserId,
        reason: 'user_removal',
      });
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
      await endExitGrants(tx, {
        tenantId,
        principalId: id,
        actorId: actorUserId,
        schools: scope.tenantWide ? 'ALL' : scope.organizationIds,
        includeTenantScope: scope.tenantWide,
        flowRef: 'deprovision',
        now,
      });
      // FR-003: deprovisioned roles must stop authorizing at the next request.
      await bumpPrincipalAuthority(tx, {
        tenantId,
        principalId: id,
        reason: 'ROLE',
        actorUserId,
      });

      // INV-TENANCY-001 / class IDENTITY_LIFECYCLE: the count that proves the
      // confined revocation landed. It covers only what this actor may revoke,
      // so it is safe to fail closed on.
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
        // Unreachable with the identical predicate above; fail closed rather
        // than write a profile context that still authorizes a grant this actor
        // just claimed to revoke. 403 keeps the route's published response set.
        throw new ForbiddenException(
          'Role grants in this tenant were not fully revoked',
        );
      }

      // INV-TENANCY-001 / class IDENTITY_LIFECYCLE: a deliberate cross-tenant
      // READ of the identity's grants. Its answer is the global disable
      // decision and is never returned: a user deprovisioned from their only
      // tenant must not keep a live login, and a user who still belongs to
      // another tenant must not be archived or banned from here.
      const remainingRoleCount = await tx.user_roles.count({
        where: { user_id: id },
      });
      // A current grant-store grant anywhere keeps the identity too.
      const grantSurvivor =
        remainingRoleCount === 0
          ? await canonicalErasureSurvivor(tx, id)
          : null;
      const globallyDisabled = remainingRoleCount === 0 && !grantSurvivor;

      const profileInTenant = await tx.profiles.findFirst({
        where: { id, tenant_id: tenantId },
        select: { id: true },
      });
      // Prefer a sibling-school survivor in this tenant. Otherwise an arbitrary
      // older foreign role could try to depart a tenant that still authorizes.
      const sameTenantSurvivor = globallyDisabled
        ? null
        : ((await tx.user_roles.findFirst({
            where: { user_id: id, tenant_id: tenantId },
            select: { tenant_id: true, organization_id: true },
            orderBy: { id: 'asc' },
          })) ??
          (await survivingTenantGrant(tx, {
            tenantId,
            principalId: id,
            now,
          })));
      const survivingMembership = globallyDisabled
        ? null
        : (sameTenantSurvivor ??
          (await tx.user_roles.findFirst({
            where: { user_id: id, tenant_id: { not: null } },
            select: { tenant_id: true, organization_id: true },
            // A shared identity has one active profile context. Pick a stable
            // surviving membership so every request resolves the same tenant.
            orderBy: { id: 'asc' },
          })) ??
          grantSurvivor);
      const profileWrite: Prisma.profilesUncheckedUpdateInput = {
        // A foreign active context is not being removed by this operation.
        ...(profileInTenant || globallyDisabled
          ? profileContextAfterRemoval(survivingMembership)
          : {}),
        ...(globallyDisabled ? { status: 'archived', archived_at: now } : {}),
        updated_at: now,
      };
      await declareProfileTenantBinding(tx, 'deprovision');
      await tx.profiles.update({ where: { id }, data: profileWrite });

      // Sessions have tenant scope but no school scope. When another grant in
      // this tenant survives, a school-scoped actor cannot safely end the
      // shared tenant session; dynamic role checks already make the removed
      // school grant unusable. An identity with no grant anywhere is disabled
      // globally, so every tenant's session must end.
      if (globallyDisabled || scope.tenantWide || !sameTenantSurvivor) {
        await revokeAllUserSessions(tx, id, {
          ...(globallyDisabled ? {} : { tenantId }),
          now,
          transactionClient: true,
          custodyActor: 'SERVER_POLICY',
        });
      }
      return { globallyDisabled };
    },
  );

  if (outcome.globallyDisabled) {
    await banAuthUser(supabase, id);
  }
  // Uniform tenant projection: the same bytes whether or not grants remained
  // elsewhere, so this route cannot report another tenant's membership.
  return { id: targetId, removed: true as const };
}

/**
 * Best-effort Supabase auth ban AFTER the transaction committed, so a provider
 * outage cannot roll back a revocation that landed. Opaque id only.
 */
async function banAuthUser(
  supabase: SupabaseClient,
  userId: string,
): Promise<void> {
  try {
    const { error } = await supabase.auth.admin.updateUserById(userId, {
      ban_duration: BAN_DURATION,
    });
    if (error) logger.error(`Deprovision: auth ban failed for user ${userId}`);
  } catch {
    logger.error(`Deprovision: auth ban failed for user ${userId}`);
  }
}
