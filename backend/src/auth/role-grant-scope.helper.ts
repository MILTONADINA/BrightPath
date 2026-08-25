import { ForbiddenException } from '@nestjs/common';
import {
  type ActorOrganizationScope,
  type ActorRoleRow,
  rolesEffectiveInOrganization,
} from '../common/organization-scope.helper';
import { assertActorCanMutateRole } from './role-mutation-policy';

/**
 * INV-TENANCY-002 — the GRANT side of organization scope.
 *
 * `organization-scope.helper.ts` answers "which schools does this caller hold
 * authority in". This file answers the question a role WRITE has to settle
 * before it can run: **which school does the row I am about to mint belong
 * to**, and **which of my roles may authorize it**.
 *
 * A row with `organization_id IS NULL` is the only tenant-wide grant, so it may
 * only be issued on the authority of a tenant-wide row. A school-scoped actor
 * writing NULL would silently widen their own authority from one school to
 * every school in the tenant — the escalation the clause exists to stop.
 */

/**
 * The organization a role row issued by this actor must be filed under.
 *
 *  • tenant-wide actor            → `null` (the tenant-wide grant, unchanged
 *    behaviour for single-school tenants and legacy NULL role rows)
 *  • actor scoped to ONE school   → that school
 *  • actor scoped to SEVERAL      → fail closed. The request names no school,
 *    so the scope is genuinely unknown and picking one would invent authority.
 *  • actor with NO role row       → `null`, which carries no authority at all:
 *    the ceiling then rejects with its own "no recognised role" error rather
 *    than this function inventing a second phrasing of the same refusal.
 */
export function resolveGrantOrganizationId(
  scope: ActorOrganizationScope,
  requestedOrganizationId?: string,
): string | null {
  if (requestedOrganizationId) {
    if (
      !scope.tenantWide &&
      !scope.organizationIds.includes(requestedOrganizationId)
    ) {
      throw new ForbiddenException(
        'You cannot grant a role outside your school scope',
      );
    }
    return requestedOrganizationId;
  }
  if (scope.tenantWide) return null;
  if (scope.organizationIds.length === 0) return null;
  if (scope.organizationIds.length === 1) return scope.organizationIds[0];
  throw new ForbiddenException(
    'Your role is scoped to several schools, so the school this grant belongs ' +
      'to is ambiguous; provide organization_id',
  );
}

/**
 * A `user_roles` WHERE fragment restricting a role-row WRITE (or the read that
 * decides one) to the rows this actor may actually change.
 *
 * Unlike `organizationRecordScopeWhere`, tenant-wide rows are EXCLUDED for a
 * school-scoped actor: a row with no school carries authority over every
 * school, which such an actor does not hold and therefore may not remove.
 */
export function roleRowWriteScopeWhere(scope: ActorOrganizationScope): {
  organization_id?: { in: string[] };
} {
  if (scope.tenantWide) return {};
  return { organization_id: { in: scope.organizationIds } };
}

/**
 * Apply the role ceiling using ONLY the roles that hold inside
 * `organizationId` — the capability and the school it applies to come from the
 * same row. Returns the canonical role name.
 */
export function assertActorCanMutateRoleInOrganization(
  rows: readonly ActorRoleRow[],
  organizationId: string | null,
  targetRole: string,
): string {
  return assertActorCanMutateRole(
    rolesEffectiveInOrganization(rows, organizationId),
    targetRole,
  );
}
