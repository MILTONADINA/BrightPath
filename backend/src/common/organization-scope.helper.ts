import { ForbiddenException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

/**
 * INV-TENANCY-002 — organization scope is not tenant scope.
 *
 * A tenant holds MANY schools (`organizations`). `user_roles` rows are
 * school-scoped: the capability (`role`) and the school it applies to
 * (`organization_id`) live in the SAME row, and a row with
 * `organization_id IS NULL` is the only tenant-wide grant.
 *
 * Every authorization read in this repo used to select `role` alone and then
 * compare `tenant_id` only, which structurally discards the school the
 * authority came from — a school-A `admin` row then authorized writes, role
 * mutations and destructive identity cascades inside school B.
 *
 * This module is the ONE place that answers "which schools does this caller
 * actually hold authority in", so no caller can accidentally re-introduce the
 * tenant-only comparison. Prisma runs as service_role and BYPASSES RLS, so
 * these predicates are the only isolation on the backend path.
 *
 * Legacy/compat note (deliberate, not an oversight): `organization_id` is
 * NULLABLE and the signup RPCs still insert role rows without it. A NULL is
 * therefore read as a tenant-wide grant exactly as INV-TENANCY-002 states —
 * NOT as "unknown school". Narrowing NULL to "no authority" would revoke every
 * legacy administrator in a single-school tenant.
 */

/** A `user_roles` row reduced to what an authorization decision needs. */
export interface ActorRoleRow {
  role: string;
  organization_id?: string | null;
}

/** The set of schools a caller holds authority in. */
export interface ActorOrganizationScope {
  /** True when the caller holds at least one `organization_id IS NULL` row. */
  tenantWide: boolean;
  /** School ids the caller holds an explicitly scoped role row for. */
  organizationIds: string[];
}

/** Structural Prisma surface: satisfied by PrismaService and a transaction client. */
export type UserRoleScopeReader = Pick<PrismaService, 'user_roles'>;

/**
 * Read the caller's role rows WITH the school each one belongs to.
 *
 * Fails closed on a missing tenant/user: Prisma treats an `undefined` filter
 * value as "no filter", which would resolve OTHER users' rows and silently
 * elevate the caller's scope.
 */
export async function resolveActorRoleRows(
  prisma: UserRoleScopeReader,
  tenantId: string,
  actorUserId: string,
): Promise<ActorRoleRow[]> {
  if (!tenantId || !actorUserId) {
    throw new ForbiddenException(
      'Cannot resolve the caller organization scope',
    );
  }
  return prisma.user_roles.findMany({
    // prisma-scan-allow-unbounded: an authorization decision needs the caller's
    // COMPLETE role set; DISTINCT bounds it by (finite role catalogue × the
    // caller's schools). A page could omit the row that carries the authority.
    where: { user_id: actorUserId, tenant_id: tenantId },
    select: { role: true, organization_id: true },
    distinct: ['role', 'organization_id'],
  });
}

/** Collapse role rows into the schools they grant authority in. */
export function scopeFromRoleRows(
  rows: readonly ActorRoleRow[],
): ActorOrganizationScope {
  const organizationIds = new Set<string>();
  let tenantWide = false;
  for (const row of rows) {
    const organizationId = row.organization_id ?? null;
    if (organizationId === null) tenantWide = true;
    else organizationIds.add(organizationId);
  }
  return { tenantWide, organizationIds: [...organizationIds] };
}

/** Read + collapse in one step. */
export async function resolveActorOrganizationScope(
  prisma: UserRoleScopeReader,
  tenantId: string,
  actorUserId: string,
): Promise<ActorOrganizationScope> {
  return scopeFromRoleRows(
    await resolveActorRoleRows(prisma, tenantId, actorUserId),
  );
}

/**
 * May this caller act ON `organizationId`?
 *
 * `null`/`undefined` here means "a tenant-wide target" (e.g. a role row with no
 * school). Only a tenant-wide grant may act on a tenant-wide target — otherwise
 * a school-A admin could strip a tenant-wide grant.
 */
export function scopeCoversOrganization(
  scope: ActorOrganizationScope,
  organizationId: string | null | undefined,
): boolean {
  if (scope.tenantWide) return true;
  if (organizationId === null || organizationId === undefined) return false;
  return scope.organizationIds.includes(organizationId);
}

/**
 * May this caller SEE a record filed under `organizationId`?
 *
 * Differs from `scopeCoversOrganization` on the NULL branch only: a record with
 * no school is tenant-wide CONTENT (it belongs to no other school), whereas a
 * role row with no school is tenant-wide AUTHORITY.
 */
export function scopeCoversRecordOrganization(
  scope: ActorOrganizationScope,
  organizationId: string | null | undefined,
): boolean {
  if (scope.tenantWide) return true;
  if (organizationId === null || organizationId === undefined) return true;
  return scope.organizationIds.includes(organizationId);
}

/** Throw unless the caller holds authority in `organizationId`. */
export function assertScopeCoversOrganization(
  scope: ActorOrganizationScope,
  organizationId: string | null | undefined,
  subject = 'that school',
): void {
  if (!scopeCoversOrganization(scope, organizationId)) {
    throw new ForbiddenException(
      `Your role is not scoped to ${subject}; a role row for one school does not authorize another`,
    );
  }
}

/** Resolve + assert, for callers that hold no scope object yet. */
export async function assertActorScopedToOrganization(
  prisma: UserRoleScopeReader,
  tenantId: string,
  actorUserId: string,
  organizationId: string | null | undefined,
  subject?: string,
): Promise<void> {
  const scope = await resolveActorOrganizationScope(
    prisma,
    tenantId,
    actorUserId,
  );
  assertScopeCoversOrganization(scope, organizationId, subject);
}

/**
 * The roles that are actually EFFECTIVE inside one school: the caller's
 * tenant-wide rows plus the rows filed under that school. A row for another
 * school contributes nothing, which is the whole point of the clause.
 */
export function rolesEffectiveInOrganization(
  rows: readonly ActorRoleRow[],
  organizationId: string | null | undefined,
): string[] {
  const roles = new Set<string>();
  for (const row of rows) {
    const rowOrganization = row.organization_id ?? null;
    if (rowOrganization === null) {
      roles.add(row.role);
      continue;
    }
    if (organizationId != null && rowOrganization === organizationId) {
      roles.add(row.role);
    }
  }
  return [...roles];
}

/**
 * A Prisma WHERE fragment restricting an org-scoped table to the records this
 * caller may see. Returns `{}` for a tenant-wide caller so single-school
 * tenants and legacy NULL role rows are unaffected.
 *
 * Emitted under `AND` so it composes with a sibling `OR` (Prisma ANDs the
 * top-level keys) instead of silently replacing it.
 */
export function organizationRecordScopeWhere(
  scope: ActorOrganizationScope,
  column = 'organization_id',
): Record<string, unknown> {
  if (scope.tenantWide) return {};
  return {
    AND: [
      {
        OR: [{ [column]: { in: scope.organizationIds } }, { [column]: null }],
      },
    ],
  };
}
