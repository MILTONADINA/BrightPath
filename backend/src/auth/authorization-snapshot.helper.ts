/**
 * BPB-SECURITY-PRINCIPAL-THREAT FR-008 / FR-009 runtime wiring.
 *
 * Spec: features/feature-82-security-principal-threat.md (FR-008, FR-009,
 * US-82.4; INV-AUTHZ-001, INV-AUTHZ-017, INV-AUTHZ-022, INV-TENANCY-001/002).
 *
 * RolesGuard reads the caller's LIVE `user_roles` rows for the JWT tenant on
 * every request. This module turns exactly those rows into ONE frozen
 * per-request authorization snapshot (createAuthorizationSnapshot), attaches it
 * read-only to the request, and decides the route gate and every named school
 * through authorityFromSnapshot.
 *
 * Never inputs: role rank (ROLE_HIERARCHY), a JWT role/roles claim, a previously
 * attached `request.userRoles`, a client tenant/school id (other than as the
 * TARGET being checked), navigation visibility, TLS, RLS or a signed URL.
 *
 * The snapshot is never cached across requests: a guard evaluation always
 * builds a fresh one from the database and replaces any earlier snapshot, so
 * a revoked exact leaf grant denies the very next request (FR-009).
 *
 * Deny-by-default gaps (open questions, see the feature group notes):
 * - entitlements: no entitlement source is wired here, so the snapshot holds
 *   none and any operation that names an entitlement is denied (NOT_ENTITLED);
 * - elevation: server elevation stays with RecentReauthGuard/MfaPolicyGuard;
 *   the snapshot carries none, so any operation that requires elevation through
 *   the snapshot is denied (REAUTH_REQUIRED);
 * - resource grants: `user_roles` holds no resource id, so no RESOURCE grant
 *   is produced and no resource-scoped operation is admitted by this snapshot.
 */
import { createHash } from 'crypto';
import { NotFoundException, type Logger } from '@nestjs/common';
import {
  APP_ROLES,
  type AppRole,
  expandRoleImplications,
  normalizeRole,
} from './app-roles';
import type { ActorRoleRow } from '../common/organization-scope.helper';
import type { CrossTenantResourceTargetMetadata } from './cross-tenant-resource-target.decorator';
import type { RoleScopedRequest } from './roles.guard';
import type { PrismaService } from '../prisma/prisma.service';
import {
  type AuthorityVerdict,
  type AuthorizationSnapshot,
  type SnapshotGrant,
  authorityFromSnapshot,
  createAuthorizationSnapshot,
} from '../common/graph-security-principal-threat-policy-helper';

/**
 * The single operation the guard publishes for its OWN route gate. It is not
 * a product operation and enables nothing a handler does not already gate.
 */
export const ROUTE_ADMISSION_OPERATION = 'nestjs.route.admission' as const;

/** Leaf passed when a request names no school: only a TENANT grant matches. */
export const NO_SCHOOL_NAMED = '' as const;

/** Capability carried by one live role row (role-paired, never rank-derived). */
export function roleCapability(role: AppRole): string {
  return `role:${role}`;
}

export interface SuppliedTenantClaim {
  key: string;
  source: 'header' | 'query' | 'body';
  value: string;
}

/** What the snapshot records about the target the request names. */
export interface SnapshotResourceTarget {
  /** Field that carried a client tenant claim (value is never authority). */
  tenantClaimKey: string | null;
  tenantClaimSource: SuppliedTenantClaim['source'] | null;
  declaredCrossTenantTarget: boolean;
  /** School/organization ids the request names (targets, never grants). */
  namedOrganizationIds: readonly string[];
}

/** The frozen per-request snapshot attached to `request.authorizationSnapshot`. */
export interface RequestAuthorizationSnapshot {
  readonly authority: AuthorizationSnapshot;
  readonly requiredRoles: readonly AppRole[];
  readonly target: Readonly<SnapshotResourceTarget>;
}

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const ORGANIZATION_KEYS = [
  'organizationId',
  'organization_id',
  'orgId',
  'schoolId',
  'school_id',
] as const;

/** Opaque, non-reversible log reference (US-82.2: denials leak no ids). */
export function opaqueRef(value: string | null | undefined): string {
  if (!value) return 'none';
  return createHash('sha256').update(value).digest('hex').slice(0, 12);
}

/**
 * Read a client-SUPPLIED tenant_id (header > query > body). UNTRUSTED: used
 * only for spoof detection, never to derive the effective tenant.
 */
export function getSuppliedTenantClaim(
  request: RoleScopedRequest,
): SuppliedTenantClaim | undefined {
  const headerTenant = request.headers?.['x-tenant-id'];
  if (typeof headerTenant === 'string') {
    return { key: 'x-tenant-id', source: 'header', value: headerTenant };
  }
  for (const key of ['tenant_id', 'tenantId']) {
    const value = request.query?.[key];
    if (typeof value === 'string' && value) {
      return { key, source: 'query', value };
    }
  }
  const body = request.body as Record<string, unknown> | undefined;
  for (const key of ['tenant_id', 'tenantId']) {
    const value = body?.[key];
    if (typeof value === 'string' && value) {
      return { key, source: 'body', value };
    }
  }
  return undefined;
}

/** Only a documented query/body field may be a cross-tenant RESOURCE target. */
export function isDeclaredResourceTarget(
  claim: SuppliedTenantClaim,
  metadata: CrossTenantResourceTargetMetadata | undefined,
): boolean {
  if (!metadata || claim.source === 'header') return false;
  return (metadata[claim.source] ?? []).includes(claim.key);
}

/** A sibling school and a school that does not exist answer alike. */
export function schoolNotFound(): NotFoundException {
  return new NotFoundException('School not found');
}

/**
 * Every school id the request names explicitly (params > query > body >
 * header). Non-UUID values are ignored; a relationship-authorized route
 * parameter is deferred to its handler's relationship check.
 */
export function getNamedOrganizationIds(
  request: RoleScopedRequest,
  relationshipAuthorizedParams: readonly string[],
): string[] {
  const sources: (Record<string, unknown> | undefined)[] = [
    request.params,
    request.query,
    (request.body ?? undefined) as Record<string, unknown> | undefined,
  ];
  const found = new Set<string>();
  for (const [sourceIndex, source] of sources.entries()) {
    if (!source || typeof source !== 'object') continue;
    for (const key of ORGANIZATION_KEYS) {
      if (sourceIndex === 0 && relationshipAuthorizedParams.includes(key)) {
        continue;
      }
      const value = source[key];
      if (typeof value === 'string' && UUID_RE.test(value)) found.add(value);
    }
  }
  const header =
    request.headers?.['x-organization-id'] ?? request.headers?.['x-school-id'];
  if (typeof header === 'string' && UUID_RE.test(header)) found.add(header);
  return [...found];
}

/** Rows whose OWN role (with implications) authorizes this route. */
export function authorizeRoleRows(
  roleRows: readonly ActorRoleRow[],
  requiredRoles: readonly AppRole[],
): { authorizedRoleRows: ActorRoleRow[]; authorizedRoles: AppRole[] } {
  const authorizingRoles = (row: ActorRoleRow): AppRole[] => {
    const role = normalizeRole(row.role);
    return role === null
      ? []
      : expandRoleImplications([role]).filter((candidate) =>
          requiredRoles.includes(candidate),
        );
  };
  const authorizedRoleRows = roleRows.filter(
    (row) => authorizingRoles(row).length > 0,
  );
  const authorizedRoles = [
    ...new Set(authorizedRoleRows.flatMap(authorizingRoles)),
  ];
  return { authorizedRoleRows, authorizedRoles };
}

/**
 * A documented cross-tenant resource target is accepted only for a
 * NULL-tenant principal holding a canonical, NULL-organization global
 * PLATFORM_ADMIN row on a route that itself requires PLATFORM_ADMIN.
 */
export function crossTenantTargetProven(
  jwtTenantId: string | undefined,
  requiredRoles: readonly AppRole[],
  authorizedRoleRows: readonly ActorRoleRow[],
): boolean {
  return (
    jwtTenantId == null &&
    requiredRoles.includes(APP_ROLES.PLATFORM_ADMIN) &&
    authorizedRoleRows.some(
      (row) =>
        normalizeRole(row.role) === APP_ROLES.PLATFORM_ADMIN &&
        row.organization_id == null,
    )
  );
}

/**
 * Turn the route-authorizing LIVE rows into snapshot grants. Each grant keeps
 * the organization of its own row (a school-A row never covers school B), and
 * the tenant is the server-derived JWT tenant the rows were read under.
 */
export function grantsFromRoleRows(
  tenantId: string,
  authorizedRoleRows: readonly ActorRoleRow[],
  requiredRoles: readonly AppRole[],
): SnapshotGrant[] {
  const grants: SnapshotGrant[] = [];
  for (const row of authorizedRoleRows) {
    const role = normalizeRole(row.role);
    if (role === null) continue;
    const organizationId = row.organization_id ?? null;
    for (const candidate of expandRoleImplications([role])) {
      if (!requiredRoles.includes(candidate)) continue;
      grants.push({
        capability: roleCapability(candidate),
        tenantId,
        scope: organizationId === null ? 'TENANT' : 'SCHOOL',
        organizationId,
        resourceId: null,
      });
    }
  }
  return grants;
}

/** Build the ONE frozen per-request snapshot from live DB rows only. */
export function buildRequestAuthorizationSnapshot(input: {
  principalId: string;
  sessionId: string | null | undefined;
  tenantId: string | undefined;
  authorizedRoleRows: readonly ActorRoleRow[];
  requiredRoles: readonly AppRole[];
  tenantClaim: SuppliedTenantClaim | undefined;
  declaredCrossTenantTarget: boolean;
  namedOrganizationIds: readonly string[];
  now: Date;
}): RequestAuthorizationSnapshot {
  const tenantId = input.tenantId ?? null;
  const authority = createAuthorizationSnapshot({
    principalId: input.principalId,
    sessionId: input.sessionId ?? null,
    tenantId,
    // A tenantless (global) request carries no tenant grant: the pure policy
    // has no control-plane class, so it can never be admitted through here.
    grants:
      tenantId === null
        ? []
        : grantsFromRoleRows(
            tenantId,
            input.authorizedRoleRows,
            input.requiredRoles,
          ),
    entitlements: [],
    publishedOperations: [ROUTE_ADMISSION_OPERATION],
    elevation: null,
    takenAt: input.now,
  });
  return Object.freeze({
    authority,
    requiredRoles: Object.freeze([...input.requiredRoles]),
    target: Object.freeze({
      tenantClaimKey: input.tenantClaim?.key ?? null,
      tenantClaimSource: input.tenantClaim?.source ?? null,
      declaredCrossTenantTarget: input.declaredCrossTenantTarget,
      namedOrganizationIds: Object.freeze([...input.namedOrganizationIds]),
    }),
  });
}

/**
 * Attach the snapshot read-only. A later guard evaluation on the same request
 * REPLACES it with a fresh one (never reuses the earlier decision); handler
 * assignment fails (strict mode) because the property is not writable.
 */
export function attachAuthorizationSnapshot(
  request: RoleScopedRequest,
  snapshot: RequestAuthorizationSnapshot,
): void {
  Object.defineProperty(request, 'authorizationSnapshot', {
    value: snapshot,
    writable: false,
    // Not enumerable: request serializers and loggers never copy the grants.
    enumerable: false,
    configurable: true,
  });
}

/** Decide one route-gate check for one leaf school from the snapshot only. */
export function snapshotVerdict(
  snapshot: RequestAuthorizationSnapshot,
  organizationId: string,
  now: Date,
): AuthorityVerdict {
  const tenantId = snapshot.authority.tenantId;
  let last: AuthorityVerdict | null = null;
  for (const role of snapshot.requiredRoles) {
    const verdict = authorityFromSnapshot(
      snapshot.authority,
      {
        operationId: ROUTE_ADMISSION_OPERATION,
        capability: roleCapability(role),
        // INV-TENANCY-012: the operation names the snapshot's own tenant, so a
        // tenantless request is denied by the policy's NO_TENANT check (and a
        // tenanted one is compared against its real tenant, never '').
        tenantId,
        organizationId,
        resourceId: null,
      },
      now,
    );
    if (verdict.allowed) return verdict;
    last = verdict;
  }
  return (
    last ?? { allowed: false, denial: 'NO_LIVE_GRANT', ignoredSignals: [] }
  );
}

/**
 * FR-008 route gate for a tenant request: at least one live grant must admit
 * the route for its own leaf school (or tenant-wide).
 */
export function snapshotAdmitsRoute(
  snapshot: RequestAuthorizationSnapshot,
  now: Date,
): boolean {
  const leaves = new Set<string>(
    snapshot.authority.grants.map((g) => g.organizationId ?? NO_SCHOOL_NAMED),
  );
  for (const leaf of leaves) {
    if (snapshotVerdict(snapshot, leaf, now).allowed) return true;
  }
  return false;
}

type OrganizationReader = Pick<PrismaService, 'organizations' | 'schools'>;

/**
 * Resolve named ids to REAL organizations of this tenant. Every read carries
 * the explicit tenant predicate (Prisma is service_role and bypasses RLS). A
 * missing, foreign or ambiguous value receives the same opaque not-found as
 * an existing school outside the route-authorizing scope (SEC-069).
 */
export async function resolveNamedOrganizations(
  prisma: OrganizationReader,
  tenantId: string,
  named: readonly string[],
): Promise<string[]> {
  if (named.length === 0) return [];
  // PostgreSQL UUID equality ignores casing and returns lowercase ids. Match
  // that canonical form before membership checks; spelling is not authority.
  const canonicalNamed = [...new Set(named.map((id) => id.toLowerCase()))];
  const organizations = await prisma.organizations.findMany({
    where: { id: { in: canonicalNamed }, tenant_id: tenantId },
    select: { id: true },
    take: canonicalNamed.length,
  });
  const organizationIds = new Set(
    organizations.map(({ id }) => id.toLowerCase()),
  );
  const unresolved = canonicalNamed.filter((id) => !organizationIds.has(id));
  const schools = unresolved.length
    ? await prisma.schools.findMany({
        where: { id: { in: unresolved }, tenant_id: tenantId },
        select: { id: true, organization_id: true },
        take: unresolved.length,
      })
    : [];
  if (
    unresolved.some(
      (id) => !schools.some((school) => school.id.toLowerCase() === id),
    )
  ) {
    throw schoolNotFound();
  }
  for (const school of schools) {
    if (!school.organization_id) {
      throw schoolNotFound();
    }
    organizationIds.add(school.organization_id.toLowerCase());
  }
  return [...organizationIds];
}

/**
 * INV-TENANCY-002 / FR-009: every school the request names must be admitted
 * by a live grant in the snapshot. A tenant-wide grant covers every school; a
 * school grant covers only its own leaf; nothing is unioned across rows.
 */
export async function assertSnapshotCoversNamedOrganizations(
  prisma: OrganizationReader,
  snapshot: RequestAuthorizationSnapshot,
  now: Date,
  logger: Pick<Logger, 'warn'>,
): Promise<void> {
  const tenantId = snapshot.authority.tenantId;
  if (!tenantId) return;
  // SEC-117: tenant-wide authority covers only organizations OF THIS TENANT.
  // Prove ownership before applying grants, including for tenant-wide actors.
  const resolved = await resolveNamedOrganizations(
    prisma,
    tenantId,
    snapshot.target.namedOrganizationIds,
  );
  const foreign = resolved.filter(
    (id) => !snapshotVerdict(snapshot, id, now).allowed,
  );
  if (foreign.length === 0) return;
  logger.warn(
    `Organization scope mismatch: principal=${opaqueRef(
      snapshot.authority.principalId,
    )}, requested=${foreign.length}, denial=NO_LIVE_GRANT`,
  );
  throw schoolNotFound();
}
