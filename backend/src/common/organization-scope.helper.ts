import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { expandRoleImplications, normalizeRole } from '../auth/app-roles';
import { withoutPlatformLabels } from '../auth/platform-operator-authority.helper';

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

/** Require the route-authorizing capability row itself to be tenant-wide. */
export function assertTenantWideOrganizationScope(
  scope: ActorOrganizationScope | undefined,
  message = 'Tenant-wide authority is required',
): void {
  if (!scope?.tenantWide) throw new ForbiddenException(message);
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
  const rows = await prisma.user_roles.findMany({
    // prisma-scan-allow-unbounded: an authorization decision needs the caller's
    // COMPLETE role set; DISTINCT bounds it by (finite role catalogue × the
    // caller's schools). A page could omit the row that carries the authority.
    where: { user_id: actorUserId, tenant_id: tenantId },
    select: { role: true, organization_id: true },
    distinct: ['role', 'organization_id'],
  });
  // INV-AUTHZ-350: a platform label filed under a tenant is no authority.
  return withoutPlatformLabels(rows);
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

/**
 * Keep only rows whose OWN role authorizes the requested capability.
 *
 * Filtering is deliberately row-by-row before organization scope is
 * collapsed. ADMIN@school-A plus STUDENT@school-B therefore yields only A for
 * an admin capability; the unrelated student row can never donate school B.
 */
export function roleRowsAuthorizingCapabilities(
  rows: readonly ActorRoleRow[],
  capabilityRoles: readonly string[],
): ActorRoleRow[] {
  const required = new Set(
    capabilityRoles
      .map((role) => normalizeRole(role))
      .filter((role): role is NonNullable<typeof role> => role !== null),
  );
  if (required.size === 0) return [];
  return rows.filter((row) => {
    const normalized = normalizeRole(row.role);
    return (
      normalized !== null &&
      expandRoleImplications([normalized]).some((role) => required.has(role))
    );
  });
}

/** Collapse only the rows that authorize `capabilityRoles`. */
export function scopeFromRoleRowsForCapabilities(
  rows: readonly ActorRoleRow[],
  capabilityRoles: readonly string[],
): ActorOrganizationScope {
  return scopeFromRoleRows(
    roleRowsAuthorizingCapabilities(rows, capabilityRoles),
  );
}

/**
 * Resolve the school scope for one concrete capability.
 *
 * Unlike `resolveActorOrganizationScope` (an aggregate visibility helper),
 * this is the authorization primitive. It fails closed when no row independently
 * grants the named capability.
 */
export async function resolveActorCapabilityOrganizationScope(
  prisma: UserRoleScopeReader,
  tenantId: string,
  actorUserId: string,
  capabilityRoles: readonly string[],
): Promise<ActorOrganizationScope> {
  const rows = roleRowsAuthorizingCapabilities(
    await resolveActorRoleRows(prisma, tenantId, actorUserId),
    capabilityRoles,
  );
  if (rows.length === 0) {
    throw new ForbiddenException(
      'No role row authorizes this organization-scoped operation',
    );
  }
  return scopeFromRoleRows(rows);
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
    throw new ForbiddenException(scopeRefusalMessage(subject));
  }
}

function scopeRefusalMessage(subject: string): string {
  return `Your role is not scoped to ${subject}; a role row for one school does not authorize another`;
}

/**
 * INV-TENANCY-013: the check for a target resolved from a caller-supplied id.
 * A target that did not resolve inside the caller's tenant (missing, foreign
 * tenant, or without a school) and a target in a school the scope does not
 * cover get the SAME 404 `notFoundMessage`, so the answer never tells an
 * existing id apart from a missing one. A tenant-wide scope does not admit an
 * unresolved target. Route authorization (no role row) stays a 403 upstream.
 */
export function assertScopeCoversResolvedOrganization(
  scope: ActorOrganizationScope,
  organizationId: string | null | undefined,
  notFoundMessage: string,
): asserts organizationId is string {
  if (!organizationId || !scopeCoversOrganization(scope, organizationId)) {
    throw new NotFoundException(notFoundMessage);
  }
}

/** Resolve + assert, for callers that hold no scope object yet. */
export async function assertActorScopedToOrganization(
  prisma: UserRoleScopeReader,
  tenantId: string,
  actorUserId: string,
  organizationId: string | null | undefined,
  capabilityRoles: readonly string[],
  subject?: string,
): Promise<void> {
  const scope = await resolveActorCapabilityOrganizationScope(
    prisma,
    tenantId,
    actorUserId,
    capabilityRoles,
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

/**
 * The same visibility predicate for a table whose `organization_id` column is
 * REQUIRED (non-nullable). Such a record always belongs to exactly one school,
 * so there is no "unfiled / tenant-wide content" branch: emitting
 * `{ organization_id: null }` makes Prisma reject the query ("Argument
 * `organization_id` is missing.") and surfaces as an HTTP 500. A caller with no
 * school scope matches nothing (`in: []`) — it is never widened to the tenant.
 */
export function requiredOrganizationRecordScopeWhere(
  scope: ActorOrganizationScope,
  column = 'organization_id',
): Record<string, unknown> {
  if (scope.tenantWide) return {};
  return { [column]: { in: scope.organizationIds } };
}
