import {
  BadRequestException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { resolveGranteeSchoolIds } from './library-grantee-school.helper';
import {
  APP_ROLES,
  type AppRole,
  expandRoleImplications,
  normalizeRole,
} from '../auth/app-roles';
import {
  type ActorOrganizationScope,
  type ActorRoleRow,
  organizationRecordScopeWhere,
  resolveActorRoleRows,
  roleRowsAuthorizingCapabilities,
  rolesEffectiveInOrganization,
  scopeCoversRecordOrganization,
  scopeFromRoleRows,
} from '../common/organization-scope.helper';

/**
 * The ONE server-side read predicate for `shared_resources`.
 *
 * Before this existed, `LibraryResourcesService.list()` filtered on nothing but
 * `tenant_id` / `deleted_at` / `resource_type`. Two consequences, both live:
 *
 *   1. `is_published` was never consulted on a read, so every UNPUBLISHED draft
 *      in the tenant — including unreleased assessment material sitting in the
 *      `content` JSON — was returned in full to any teacher/HOD who called
 *      GET /library/resources. `publish()` only flipped metadata; nothing read
 *      it back.
 *   2. `grantPermission()` wrote `resource_permissions` rows that NO server read
 *      path ever consumed, so a successful grant was inert.
 *
 * The predicate below is what both `list()` (as a WHERE) and the per-resource
 * paths (as an assertion) now share, so the two can never drift:
 *
 *   published                      -> readable tenant-wide
 *   own draft (`created_by`)       -> readable by its author
 *   library manager role           -> readable (explicit ALLOWLIST, never a
 *                                     hierarchy-level comparison — a level is a
 *                                     ranking, not a capability)
 *   live grant in resource_permissions -> readable
 *   otherwise                      -> invisible / 404
 *
 * Prisma runs as service_role and BYPASSES RLS, so the explicit `tenant_id`
 * carried through every helper here is the only isolation on this path.
 */

/**
 * CANONICAL roles that may read another user's UNPUBLISHED shared resource
 * without a grant. Deliberately excludes TEACHER and HOD: `shared_resources`
 * carries no department scope, so admitting HOD would re-open the same
 * tenant-wide draft leak this predicate closes. Values are canonical
 * (`school_admin` normalizes to `admin`, `school_owner` to `owner`).
 */
export const RESOURCE_LIBRARY_MANAGER_ROLES: readonly AppRole[] = [
  APP_ROLES.OWNER,
  APP_ROLES.ORG_ADMIN,
  APP_ROLES.PRINCIPAL,
  APP_ROLES.ADMIN,
];

const RESOURCE_AUTHOR_ROLES: readonly AppRole[] = [
  ...RESOURCE_LIBRARY_MANAGER_ROLES,
  APP_ROLES.HOD,
  APP_ROLES.TEACHER,
];

/** `resource_permissions.resource_type` discriminator for shared resources. */
export const SHARED_RESOURCE_PERMISSION_TYPE = 'shared_resource';

export interface ResourceReadContext {
  tenantId: string;
  userId: string;
  /** Evaluation instant for grant expiry. Injected so tests are deterministic. */
  now: Date;
}

/**
 * True when the caller holds a library-manager role IN THIS TENANT.
 *
 * Roles are normalized + implication-expanded with the same shared functions
 * RolesGuard uses, so a legacy alias row (`school_admin`, `headmaster`, …)
 * resolves identically here and at the route boundary.
 */
export function isLibraryManagerRoleSet(roles: readonly string[]): boolean {
  const assigned = roles
    .map((role) => normalizeRole(role))
    .filter((role): role is AppRole => role !== null);
  return expandRoleImplications(assigned).some((role) =>
    RESOURCE_LIBRARY_MANAGER_ROLES.includes(role),
  );
}

export async function isResourceLibraryManager(
  prisma: PrismaService,
  tenantId: string,
  userId: string,
  organizationId?: string | null,
): Promise<boolean> {
  const rows = await resolveActorRoleRows(prisma, tenantId, userId);
  return isLibraryManagerRoleSet(
    organizationId === undefined
      ? rows.map((row) => row.role)
      : rolesEffectiveInOrganization(rows, organizationId),
  );
}

/**
 * INV-TENANCY-002 — which SCHOOLS is this caller a library manager in?
 *
 * A manager role read tenant-wide used to be treated as authority over every
 * school's `shared_resources`, unpublished drafts (and the unreleased
 * assessment material in their `content` JSON) included. The manager
 * capability and the school it applies to must come from the same role row, so
 * the answer is a set of schools — plus the tenant-wide flag, which is the only
 * grant that legitimately spans every school.
 */
export function libraryManagerScope(rows: readonly ActorRoleRow[]): {
  tenantWide: boolean;
  organizationIds: string[];
} {
  const scope = scopeFromRoleRows(rows);
  return {
    tenantWide:
      scope.tenantWide &&
      isLibraryManagerRoleSet(rolesEffectiveInOrganization(rows, null)),
    organizationIds: scope.organizationIds.filter((organizationId) =>
      isLibraryManagerRoleSet(
        rolesEffectiveInOrganization(rows, organizationId),
      ),
    ),
  };
}

/**
 * A second lookup for the SAME id, restricted to the schools the caller manages.
 * Runs only for a school-scoped manager (a tenant-wide manager short-circuits
 * before it), so the tenant-wide read shape is untouched. A resource with no
 * school belongs to no school: only a tenant-wide manager (or its creator)
 * reaches an unpublished one, never a school-scoped manager.
 */
async function resourceIsInManagedSchool(
  prisma: PrismaService,
  tenantId: string,
  resourceId: string,
  managerOrganizationIds: string[],
): Promise<boolean> {
  if (managerOrganizationIds.length === 0) return false;
  const row = await prisma.shared_resources.findFirst({
    where: {
      id: resourceId,
      tenant_id: tenantId,
      deleted_at: null,
      organization_id: { in: managerOrganizationIds },
    },
    select: { id: true },
  });
  return row !== null;
}

/**
 * WHERE fragment matching grants that apply to the caller RIGHT NOW and have
 * not expired. Two arms, never mixed:
 *  - `addressed`: the grant names the caller (`user_id = caller`);
 *  - `tenant-wide`: the grant names no one (`user_id IS NULL`, the shape
 *    `grantPermission()` writes when the DTO omits `user_id`). A row that names
 *    a ROLE (`role_id` set, `user_id` null) is addressed to that role's
 *    holders, not to the tenant, so it never matches here.
 */
function liveGrantWhere(
  { tenantId, userId, now }: ResourceReadContext,
  arm: 'addressed' | 'tenant-wide',
) {
  return {
    tenant_id: tenantId,
    resource_type: SHARED_RESOURCE_PERMISSION_TYPE,
    ...(arm === 'addressed'
      ? { user_id: userId }
      : { user_id: null, role_id: null }),
    AND: [{ OR: [{ expires_at: null }, { expires_at: { gt: now } }] }],
  };
}

/**
 * Resource ids the caller holds a live grant on, for the list predicate. A
 * grant addressed to the caller only counts while the caller is STILL a member
 * of the resource's school (see resolveGranteeSchoolIds); a tenant-wide grant
 * is left to the owner's product decision and is not school-filtered.
 */
export async function grantedResourceIds(
  prisma: PrismaService,
  ctx: ResourceReadContext,
): Promise<string[]> {
  const select = { resource_id: true };
  const [tenantWide, addressed] = await Promise.all([
    prisma.resource_permissions.findMany({
      // prisma-scan-allow-unbounded: bounded by the tenant-wide grants of ONE
      // tenant, collapsed to one row per resource by DISTINCT. Capping it would
      // silently hide a resource the caller was legitimately granted.
      where: {
        ...liveGrantWhere(ctx, 'tenant-wide'),
        resource_id: { not: null },
      },
      select,
      distinct: ['resource_id'],
    }),
    prisma.resource_permissions.findMany({
      // prisma-scan-allow-unbounded: bounded by the grants issued to ONE
      // caller in ONE tenant, collapsed to one row per resource by DISTINCT.
      where: {
        ...liveGrantWhere(ctx, 'addressed'),
        resource_id: { not: null },
      },
      select,
      distinct: ['resource_id'],
    }),
  ]);
  const ids = (rows: { resource_id: string | null }[]) =>
    rows
      .map((row) => row.resource_id)
      .filter((id): id is string => id !== null);
  const addressedIds = ids(addressed);
  if (addressedIds.length === 0) return ids(tenantWide);
  const schools = await resolveGranteeSchoolIds(
    prisma,
    ctx.tenantId,
    ctx.userId,
  );
  if (schools === null) return ids(tenantWide);
  const stillMember = await prisma.shared_resources.findMany({
    // prisma-scan-allow-unbounded: a subset of the caller's own addressed
    // grants (ids listed above), never wider.
    where: {
      id: { in: addressedIds },
      tenant_id: ctx.tenantId,
      deleted_at: null,
      OR: [{ organization_id: null }, { organization_id: { in: schools } }],
    },
    select: { id: true },
  });
  return [...new Set([...ids(tenantWide), ...stillMember.map((r) => r.id)])];
}

/**
 * True when a live grant addresses this specific resource. An addressed grant
 * is dead once the grantee has left the resource's school (`organizationId`).
 */
export async function hasLiveResourceGrant(
  prisma: PrismaService,
  ctx: ResourceReadContext & {
    resourceId: string;
    organizationId: string | null;
  },
): Promise<boolean> {
  const tenantWide = await prisma.resource_permissions.findFirst({
    where: {
      ...liveGrantWhere(ctx, 'tenant-wide'),
      resource_id: ctx.resourceId,
    },
    select: { id: true },
  });
  if (tenantWide !== null) return true;
  const addressed = await prisma.resource_permissions.findFirst({
    where: { ...liveGrantWhere(ctx, 'addressed'), resource_id: ctx.resourceId },
    select: { id: true },
  });
  if (addressed === null) return false;
  const schools = await resolveGranteeSchoolIds(
    prisma,
    ctx.tenantId,
    ctx.userId,
  );
  if (schools === null) return false;
  return ctx.organizationId === null || schools.includes(ctx.organizationId);
}

/** True when the caller holds at least one authoring role row (any school, or tenant-wide). */
function holdsAuthoringScope(scope: ActorOrganizationScope): boolean {
  return scope.tenantWide || scope.organizationIds.length > 0;
}

/**
 * Build the `shared_resources` WHERE for a list read by this caller.
 *
 * A manager gets the plain tenant filter (they may see drafts). Everyone else
 * gets it plus the disjunction published / own / granted — so a draft they
 * neither authored nor were granted is not merely hidden from the response, it
 * is never selected.
 */
export async function buildResourceListWhere(
  prisma: PrismaService,
  params: ResourceReadContext & { resourceType?: string },
) {
  const base = {
    tenant_id: params.tenantId,
    deleted_at: null,
    ...(params.resourceType !== undefined && params.resourceType !== null
      ? { resource_type: params.resourceType }
      : {}),
  };
  const rows = await resolveActorRoleRows(
    prisma,
    params.tenantId,
    params.userId,
  );
  const scope: ActorOrganizationScope = scopeFromRoleRows(
    roleRowsAuthorizingCapabilities(rows, RESOURCE_AUTHOR_ROLES),
  );
  const manager = libraryManagerScope(rows);

  // A tenant-wide manager keeps the plain tenant filter — that grant IS
  // tenant-wide. Everyone else is confined to their own schools first.
  if (manager.tenantWide) return base;

  const granted = await grantedResourceIds(prisma, params);
  return {
    ...base,
    OR: [
      // Published content and an explicit live grant are tenant-wide product
      // contracts. They must not inherit the caller's school predicate.
      { is_published: true },
      ...(granted.length > 0 ? [{ id: { in: granted } }] : []),
      // Draft-only branches retain their own organization boundary. The author
      // arm needs a CURRENT authoring role row: with none, `organization_id IS
      // NULL` must not let a former author reach their own tenant-wide drafts
      // (assertResourceReadable applies the same rule to one resource).
      ...(holdsAuthoringScope(scope)
        ? [
            {
              created_by: params.userId,
              ...organizationRecordScopeWhere(scope),
            },
          ]
        : []),
      ...(manager.organizationIds.length > 0
        ? [{ organization_id: { in: manager.organizationIds } }]
        : []),
    ],
  };
}

/**
 * Assert the caller may READ one shared resource, or throw the same 404 an
 * out-of-tenant id throws. Identical message on both branches on purpose: a
 * distinct 403 would confirm that a draft with that id exists in the tenant.
 */
export async function assertResourceReadable(
  prisma: PrismaService,
  params: ResourceReadContext & { resourceId: string },
): Promise<{ id: string }> {
  const rows = await resolveActorRoleRows(
    prisma,
    params.tenantId,
    params.userId,
  );
  const resource = await prisma.shared_resources.findFirst({
    where: {
      id: params.resourceId,
      tenant_id: params.tenantId,
      deleted_at: null,
    },
    select: {
      id: true,
      organization_id: true,
      is_published: true,
      created_by: true,
    },
  });
  if (!resource) {
    throw new NotFoundException('Shared resource not found');
  }
  if (resource.is_published) return { id: resource.id };
  if (
    await hasLiveResourceGrant(prisma, {
      ...params,
      organizationId: resource.organization_id ?? null,
    })
  ) {
    return { id: resource.id };
  }

  const scope = scopeFromRoleRows(
    roleRowsAuthorizingCapabilities(rows, RESOURCE_AUTHOR_ROLES),
  );
  const isScopedAuthor =
    resource.created_by !== null &&
    resource.created_by === params.userId &&
    holdsAuthoringScope(scope) &&
    scopeCoversRecordOrganization(scope, resource.organization_id);
  if (isScopedAuthor) return { id: resource.id };

  const manager = libraryManagerScope(rows);
  if (
    manager.tenantWide ||
    (resource.organization_id !== null &&
      manager.organizationIds.includes(resource.organization_id))
  ) {
    return { id: resource.id };
  }
  throw new NotFoundException('Shared resource not found');
}

/**
 * Authorize a WRITE that changes who can read a shared resource.
 *
 * `publish` and `grantPermission` were gated on tenancy alone, which made the
 * read predicate self-bypassable: a grant IS read access, so any teacher could
 * mint themselves (or anyone) a grant on a colleague's unpublished draft, or
 * publish it tenant-wide. A teacher holding only a `view` grant could escalate
 * it to publish/administer, because nothing distinguished "can see this" from
 * "can decide who sees this".
 *
 * Admits the CREATOR or a library manager, and deliberately NOT the grant
 * branch that buildResourceListWhere uses for reads — otherwise a view-grantee
 * can re-grant, which is the escalation itself. Throws the same 404 as a
 * missing resource so an unauthorized caller cannot probe which ids exist.
 */
export async function assertResourceManageable(
  prisma: PrismaService,
  params: { resourceId: string; tenantId: string; userId: string },
): Promise<void> {
  await resolveManageableResource(prisma, params);
}

/**
 * A grant needs both halves: the caller may manage the resource, and the grantee
 * is a user of the caller's own tenant. A grantee id from another tenant would
 * otherwise be stored as a live grant row naming a foreign user.
 */
export async function assertResourceGrantable(
  prisma: PrismaService,
  params: {
    resourceId: string;
    tenantId: string;
    userId: string;
    granteeId?: string;
  },
): Promise<void> {
  const resource = await resolveManageableResource(prisma, params);
  if (params.granteeId === undefined || params.granteeId === null) return;
  // An empty id is not "no grantee": it would skip the school check below.
  if (typeof params.granteeId !== 'string' || !params.granteeId.trim()) {
    throw new BadRequestException('user_id must not be empty');
  }
  // A grantee must be an ACTIVE user of the caller's tenant; a school's
  // resource is granted only to a member of that school (INV-TENANCY-002),
  // never to a user of a sibling school in the same tenant.
  const schools = await resolveGranteeSchoolIds(
    prisma,
    params.tenantId,
    params.granteeId,
  );
  if (schools === null) throw new NotFoundException('Grantee not found');
  if (
    resource.organization_id !== null &&
    !schools.includes(resource.organization_id)
  ) {
    throw new NotFoundException('Grantee not found');
  }
}

/**
 * The same authorization as assertResourceManageable, returning the resource's
 * school so a following write can repeat the tenant and school it was authorized
 * against instead of updating by bare id.
 */
export async function resolveManageableResource(
  prisma: PrismaService,
  params: { resourceId: string; tenantId: string; userId: string },
): Promise<{ id: string; organization_id: string | null }> {
  const rows = await resolveActorRoleRows(
    prisma,
    params.tenantId,
    params.userId,
  );
  const resource = await prisma.shared_resources.findFirst({
    where: {
      id: params.resourceId,
      tenant_id: params.tenantId,
      deleted_at: null,
      // INV-TENANCY-002: publishing or granting on another school's draft is
      // the escalation this guard exists to stop.
      ...organizationRecordScopeWhere(
        scopeFromRoleRows(
          roleRowsAuthorizingCapabilities(rows, RESOURCE_AUTHOR_ROLES),
        ),
      ),
    },
    select: { id: true, created_by: true, organization_id: true },
  });
  if (!resource) throw new NotFoundException('Shared resource not found');
  // The school the caller was just authorized against; writes re-assert it.
  const authorized = {
    id: resource.id,
    organization_id: resource.organization_id ?? null,
  };

  const manager = libraryManagerScope(rows);

  // A NULL-school resource is tenant-wide content. The `organization_id IS NULL`
  // arm of organizationRecordScopeWhere lets a school-scoped caller FIND it, but
  // finding is not managing: only a tenant-wide library manager, or a tenant-wide
  // author who created it, may publish it or change who can read it.
  if (resource.organization_id === null) {
    const authorScope = scopeFromRoleRows(
      roleRowsAuthorizingCapabilities(rows, RESOURCE_AUTHOR_ROLES),
    );
    const isTenantWideCreator =
      authorScope.tenantWide &&
      resource.created_by !== null &&
      resource.created_by === params.userId;
    if (manager.tenantWide || isTenantWideCreator) return authorized;
    throw new NotFoundException('Shared resource not found');
  }

  if (resource.created_by && resource.created_by === params.userId) {
    return authorized;
  }

  if (manager.tenantWide) return authorized;
  if (
    await resourceIsInManagedSchool(
      prisma,
      params.tenantId,
      params.resourceId,
      manager.organizationIds,
    )
  ) {
    return authorized;
  }

  throw new NotFoundException('Shared resource not found');
}

/**
 * A resource stored without a school is tenant-wide content, so only a
 * tenant-wide author may create one. A school-scoped caller must name the
 * school the resource belongs to.
 */
export async function assertMayCreateTenantWideResource(
  prisma: PrismaService,
  tenantId: string,
  userId: string,
): Promise<void> {
  const rows = await resolveActorRoleRows(prisma, tenantId, userId);
  const scope = scopeFromRoleRows(
    roleRowsAuthorizingCapabilities(rows, RESOURCE_AUTHOR_ROLES),
  );
  if (!scope.tenantWide) {
    throw new ForbiddenException(
      'organization_id is required for a school-scoped caller; only a tenant-wide role may create a tenant-wide resource',
    );
  }
}
