import { ForbiddenException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { assertActorCanMutateRole } from '../auth/role-mutation-policy';
import {
  ActorOrganizationScope,
  assertScopeCoversOrganization,
  rolesEffectiveInOrganization,
  scopeFromRoleRows,
} from '../common/organization-scope.helper';

/**
 * INV-TENANCY-002 — authority over a staff exit must come from the SCHOOL the
 * staff row belongs to, and the hierarchy ceiling used by role mutation
 * applies to every grant the exit will fence.
 *
 * Evaluated twice: when DELETE /staff/:id schedules the exit (so an actor
 * cannot schedule what they could not revoke) and again inside the fencing
 * transaction at the effective boundary with the scheduling actor (so a grant
 * raised in between, or an actor who lost authority, is not fenced silently —
 * the transaction refuses and the transition stays visibly `scheduled`).
 *
 * A tenant-wide actor (`organization_id IS NULL`, the only tenant-wide grant)
 * keeps the tenant-wide ceiling. A school-scoped actor is measured against the
 * target's grants IN THEIR OWN SCHOOLS, which is exactly the blast radius the
 * fence is then restricted to. Every lookup is tenant-scoped because Prisma
 * connects as service_role and bypasses RLS.
 */
export async function authorizeStaffExit(
  tx: Prisma.TransactionClient,
  tenantId: string,
  actorUserId: string,
  targetUserId: string | null,
  staff: { id: string; organization_id?: string | null },
): Promise<ActorOrganizationScope> {
  const [actorRoleRows, targetRoles] = await Promise.all([
    tx.user_roles.findMany({
      // prisma-scan-allow-unbounded: distinct (role, school) pairs for one actor
      // in one tenant form a bounded set.
      where: { user_id: actorUserId, tenant_id: tenantId },
      select: { role: true, organization_id: true },
      distinct: ['role', 'organization_id'],
    }),
    targetUserId
      ? tx.user_roles.groupBy({
          by: ['role', 'organization_id'],
          where: { user_id: targetUserId, tenant_id: tenantId },
        })
      : Promise.resolve(
          [] as Array<{ role: string; organization_id: string | null }>,
        ),
  ]);
  const scope = scopeFromRoleRows(actorRoleRows);

  if (scope.tenantWide) {
    const actorRoles = actorRoleRows.map(({ role }) => role);
    for (const { role } of targetRoles) {
      assertActorCanMutateRole(actorRoles, role);
    }
    return scope;
  }

  const staffOrganizationId = staff.organization_id ?? null;
  if (staffOrganizationId === null) {
    throw new ForbiddenException(
      'Cannot determine which school this staff record belongs to',
    );
  }
  assertScopeCoversOrganization(
    scope,
    staffOrganizationId,
    "this staff member's school",
  );
  for (const row of targetRoles) {
    const rowOrganizationId = row.organization_id ?? null;
    // Rows outside the actor's schools (and tenant-wide grants) are not in the
    // fence's blast radius, so they are neither checked nor cut.
    if (rowOrganizationId === null) continue;
    if (!scope.organizationIds.includes(rowOrganizationId)) continue;
    assertActorCanMutateRole(
      rolesEffectiveInOrganization(actorRoleRows, rowOrganizationId),
      row.role,
    );
  }
  return scope;
}

/** The grants an exit may fence: this tenant, and the actor's schools only. */
export function fencedGrantWhere(
  tenantId: string,
  userId: string,
  scope: ActorOrganizationScope,
): Prisma.user_rolesWhereInput {
  return {
    user_id: userId,
    tenant_id: tenantId,
    ...(scope.tenantWide
      ? {}
      : { organization_id: { in: scope.organizationIds } }),
  };
}
