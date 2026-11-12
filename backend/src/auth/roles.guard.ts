import {
  Injectable,
  CanActivate,
  ExecutionContext,
  UnauthorizedException,
  ForbiddenException,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ROLES_KEY } from './roles.decorator';
import { SKIP_ROLES_KEY } from './skip-roles.decorator';
import { IS_PUBLIC_KEY } from './public.decorator';
import {
  APP_ROLES,
  type AppRole,
  expandRoleImplications,
  normalizeRole,
} from './app-roles';
import { PrismaService } from '../prisma/prisma.service';
import { AuthenticatedRequest } from './authenticated-request.interface';
import {
  type ActorOrganizationScope,
  type ActorRoleRow,
  scopeCoversOrganization,
  scopeFromRoleRows,
} from '../common/organization-scope.helper';
import {
  CROSS_TENANT_RESOURCE_TARGET_KEY,
  type CrossTenantResourceTargetMetadata,
} from './cross-tenant-resource-target.decorator';
import { RELATIONSHIP_AUTHORIZED_ORGANIZATION_PARAMS_KEY } from './relationship-authorized-organization.decorator';
import {
  principalLivenessFailure,
  type RequestAuthorizationSnapshot,
  requestAuthorizationSnapshot,
  SnapshotUnavailableError,
} from './request-authorization-snapshot.helper';

interface SuppliedTenantClaim {
  key: string;
  source: 'header' | 'query' | 'body';
  value: string;
}

/**
 * Request fields the guard attaches. Declared here (not on
 * AuthenticatedRequest) so handlers that need the ORGANIZATION a capability
 * came from can opt into the richer type.
 */
export interface RoleScopedRequest extends AuthenticatedRequest {
  tenantId?: string;
  userRoles?: AppRole[];
  authorizedRoles?: AppRole[];
  /** Every (role, organization) pair the caller holds in this tenant. */
  roleRows?: ActorRoleRow[];
  /** Assigned rows whose own role authorizes this route. */
  authorizedRoleRows?: ActorRoleRow[];
  /** The schools the route-authorizing rows grant authority in. */
  organizationScope?: ActorOrganizationScope;
}

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Guard that checks if the authenticated user has the required roles
 * WITH TENANT ISOLATION and ROLE NORMALIZATION.
 *
 * This guard should be used after SupabaseGuard to ensure user is authenticated.
 * FR-014: it reads the caller's live user_roles rows (WITHIN their tenant)
 * from the request's immutable authorization snapshot; it issues no role read
 * of its own and never trusts a token role label.
 *
 * ROLE NORMALIZATION:
 * - Converts legacy role names to canonical forms (e.g., school_admin -> admin)
 * - Handles case-insensitive role matching
 *
 * SECURITY: Roles are only valid within the user's assigned tenant(s).
 *
 * @example
 * @UseGuards(SupabaseGuard, RolesGuard)
 * @Roles(UserRole.ADMIN, UserRole.TEACHER)
 * async getStudents() { ... }
 */
@Injectable()
export class RolesGuard implements CanActivate {
  private readonly logger = new Logger(RolesGuard.name);

  constructor(
    private reflector: Reflector,
    private prisma: PrismaService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    // Check if roles should be skipped for this endpoint (but auth is still required)
    const skipRoles = this.reflector.getAllAndOverride<boolean>(
      SKIP_ROLES_KEY,
      [context.getHandler(), context.getClass()],
    );

    if (skipRoles) {
      // @SkipRoles() is set - allow access without checking roles
      // User still needs to be authenticated (handled by SupabaseGuard)
      return true;
    }

    const requiredRoles = this.reflector.getAllAndOverride<AppRole[]>(
      ROLES_KEY,
      [context.getHandler(), context.getClass()],
    );

    // SECURITY: Fail closed when no roles are declared. A route without
    // @Roles() (BFLA-by-omission) must NOT silently fall through to any
    // authenticated user. The only ways to legitimately skip role checks are
    // @SkipRoles() (handled above — auth still required) or @Public() (auth
    // skipped entirely by SupabaseGuard). Anything else is denied.
    if (!requiredRoles || requiredRoles.length === 0) {
      const isPublic = this.reflector.getAllAndOverride<boolean>(
        IS_PUBLIC_KEY,
        [context.getHandler(), context.getClass()],
      );

      if (isPublic) {
        return true;
      }

      this.logger.warn(
        'Access denied: route has no @Roles() and is not @Public/@SkipRoles',
      );
      throw new ForbiddenException(
        'This endpoint has no role policy configured',
      );
    }

    const request = context.switchToHttp().getRequest<RoleScopedRequest>();
    const user = request.user;

    // User ID can be in 'sub' (JWT standard) or 'userId' (our alias)
    const userId = user?.sub ?? user?.userId;

    if (!user || !userId) {
      throw new UnauthorizedException('User not authenticated');
    }

    // FR-014: every authority input below comes from the request's ONE
    // immutable snapshot of live state, taken from the authenticated subject.
    // Token role labels and cached request fields are never read.
    const snapshot = await this.snapshotFor(request, userId);
    // The trusted tenant context is the live profile tenant in the snapshot
    // (the same value SupabaseStrategy publishes as user.tenant_id).
    const jwtTenantId = snapshot.principalTenantId ?? undefined;
    // Read any client-supplied tenant_id (header/query/body) for spoof
    // detection ONLY. It is never used to derive the effective tenant.
    const tenantClaim = this.getSuppliedTenantClaim(request);
    const requestTenantId = tenantClaim?.value;
    const targetMetadata =
      this.reflector.getAllAndOverride<CrossTenantResourceTargetMetadata>(
        CROSS_TENANT_RESOURCE_TARGET_KEY,
        [context.getHandler(), context.getClass()],
      );
    const declaredResourceTarget =
      tenantClaim !== undefined &&
      this.isDeclaredResourceTarget(tenantClaim, targetMetadata);

    // SECURITY: Prevent tenant spoofing. Only a field explicitly documented
    // as a cross-tenant RESOURCE target may defer this check; the exception is
    // proven against a global platform role below. Headers always claim caller
    // context and can never use that exception.
    if (
      requestTenantId &&
      requestTenantId !== jwtTenantId &&
      !declaredResourceTarget
    ) {
      this.logger.warn(
        `Tenant context mismatch: JWT=${jwtTenantId ?? 'null'}, request=${requestTenantId}, userId=${userId}`,
      );
      throw new ForbiddenException('Tenant context mismatch');
    }

    // Derive the effective tenant STRICTLY from the JWT. Never fall back to a
    // client-supplied value.
    const tenantId = jwtTenantId;

    // INV-TENANCY-002: the snapshot keeps the SCHOOL each capability comes
    // from, not just the role (rows read with distinct role+organization_id in
    // the principal tenant only; a tenant-less profile may use only an
    // explicitly GLOBAL role, never a planted tenant row).
    const userRoles = snapshot.roleRows;

    // The diagnostic "any roles in this tenant" lookup used the same tenant
    // predicate as the role read, so an empty snapshot row set is exactly the
    // "no roles assigned" outcome; no second, cross-tenant read is issued.
    if (userRoles.length === 0) {
      throw new ForbiddenException('No roles assigned to this user');
    }

    // NORMALIZE roles from database to canonical form
    // This handles legacy aliases like school_admin -> admin
    const normalizedUserRoles: AppRole[] = userRoles
      .map((ur) => normalizeRole(ur.role))
      .filter((r): r is AppRole => r !== null);

    // Attach tenant context to request for use in controllers
    if (tenantId) {
      request.tenantId = tenantId;
    }

    // INV-TENANCY-002: publish every assigned (role, school) pair so handlers
    // that implement per-role policy retain the complete database truth.
    const roleRows: ActorRoleRow[] = userRoles.map((ur) => ({
      role: normalizeRole(ur.role) ?? ur.role,
      organization_id: ur.organization_id ?? null,
    }));
    request.roleRows = roleRows;

    // Attach normalized roles to request for use in controllers.
    // NOTE: this stays the ASSIGNED set (no implied roles). Per-role policy
    // tables such as communication_role_permissions read it, and an implied
    // role must never bypass an explicit per-role deny a tenant configured.
    request.userRoles = normalizedUserRoles;

    // ROUTE authorization runs against the implied-role expansion so an
    // explicit "is-a" relation (class_teacher IS a teacher) does not have to
    // be re-declared at ~450 @Roles() sites. See ROLE_IMPLICATIONS.
    const effectiveRoles = expandRoleImplications(normalizedUserRoles);

    // Authorize EACH database row independently. Role implications may widen
    // the capabilities of that row, but authority must remain paired with the
    // organization_id from the same row. Otherwise ADMIN@school-A plus
    // TEACHER@school-B would make the teacher route look tenant-wide (or scoped
    // to both schools) even though only the B row authorized it.
    const authorizedRoleRows = roleRows.filter((row) => {
      const role = normalizeRole(row.role);
      return (
        role !== null &&
        expandRoleImplications([role]).some((candidate) =>
          requiredRoles.includes(candidate),
        )
      );
    });
    request.authorizedRoleRows = authorizedRoleRows;

    const authorizedRoles = [
      ...new Set(
        authorizedRoleRows.flatMap((row) => {
          const role = normalizeRole(row.role);
          return role === null
            ? []
            : expandRoleImplications([role]).filter((candidate) =>
                requiredRoles.includes(candidate),
              );
        }),
      ),
    ];
    request.authorizedRoles = authorizedRoles;

    // Fail BEFORE resolving a named organization. A row that cannot authorize
    // this route must never influence either the organization scope or the
    // existence lookup used by that scope check.
    if (authorizedRoleRows.length === 0) {
      this.logger.log(
        `RolesGuard Debug: ${JSON.stringify({
          userId,
          tenantId,
          dbRoles: userRoles.map((r) => r.role),
          normalized: normalizedUserRoles,
          effective: effectiveRoles,
          required: requiredRoles,
        })}`,
      );
      throw new ForbiddenException(
        `Insufficient permissions. Required: ${requiredRoles.join(' or ')}`,
      );
    }

    // A documented resource target is not caller context, but it is exempted
    // only after the same guard proves a canonical, NULL-tenant global
    // PLATFORM_ADMIN row. A tenant-scoped platform role, a different role, or
    // metadata accidentally placed on another route still fails closed.
    if (
      requestTenantId &&
      requestTenantId !== jwtTenantId &&
      declaredResourceTarget &&
      (jwtTenantId != null ||
        !requiredRoles.includes(APP_ROLES.PLATFORM_ADMIN) ||
        !authorizedRoleRows.some(
          (row) =>
            normalizeRole(row.role) === APP_ROLES.PLATFORM_ADMIN &&
            row.organization_id == null,
        ))
    ) {
      this.logger.warn(
        `Cross-tenant resource target denied: request=${requestTenantId}, userId=${userId}`,
      );
      throw new ForbiddenException('Tenant context mismatch');
    }

    // Enforce any school named by the request against only the rows that
    // authorized THIS route. Full assigned rows remain available above via
    // request.roleRows/request.userRoles for explicit per-role policy checks.
    const organizationScope = scopeFromRoleRows(authorizedRoleRows);
    request.organizationScope = organizationScope;
    const relationshipAuthorizedParams =
      this.reflector.getAllAndOverride<string[]>(
        RELATIONSHIP_AUTHORIZED_ORGANIZATION_PARAMS_KEY,
        [context.getHandler(), context.getClass()],
      ) ?? [];
    await this.assertNamedOrganizationsInScope(
      request,
      tenantId,
      organizationScope,
      userId,
      relationshipAuthorizedParams,
    );

    return true;
  }

  /**
   * FR-014: THE request snapshot for the authenticated subject. Missing,
   * failed or foreign-subject snapshots deny (fail closed); a disabled
   * profile, revoked session or inactive tenant is refused with the same 401
   * the authentication boundary answers, so every guard sees one state.
   */
  private async snapshotFor(
    request: RoleScopedRequest,
    userId: string,
  ): Promise<RequestAuthorizationSnapshot> {
    let snapshot: RequestAuthorizationSnapshot | null;
    try {
      snapshot = await requestAuthorizationSnapshot(this.prisma, request);
    } catch (error) {
      if (!(error instanceof SnapshotUnavailableError)) throw error;
      if (error.reason === 'subject_mismatch') {
        this.logger.warn('Access denied: authorization snapshot subject mismatch');
        throw new ForbiddenException('Unable to verify permissions');
      }
      this.logger.error(`Role authorization snapshot unavailable: ${error.reason}`);
      throw new ServiceUnavailableException({
        statusCode: 503,
        error: 'Service Unavailable',
        code: 'AUTHORIZATION_UNAVAILABLE',
        message: 'Unable to verify permissions. Please try again.',
      });
    }
    // Impersonation (absent in release 1, FR-016) would make the effective
    // user differ from the authenticated subject; that is denied, never
    // resolved by reading a second subject's authority.
    if (!snapshot || snapshot.subjectId !== userId) {
      this.logger.warn('Access denied: authorization snapshot subject mismatch');
      throw new ForbiddenException('Unable to verify permissions');
    }
    const failure = principalLivenessFailure(snapshot);
    if (failure) {
      this.logger.warn(`Access denied: principal not live (${failure})`);
      throw new UnauthorizedException(
        failure === 'session_revoked'
          ? 'This session has been signed out. Please sign in again.'
          : failure === 'tenant_inactive'
            ? 'This organisation is no longer active. Please contact support.'
            : 'Account is not active. Please contact your administrator.',
      );
    }
    return snapshot;
  }

  /**
   * INV-TENANCY-002: a request that NAMES a school may only name a school the
   * caller's own role rows cover.
   *
   * A tenant-wide caller (`organization_id IS NULL`, which every legacy role
   * row and every single-school tenant has) is unaffected. A school-scoped
   * caller that names another school of the same tenant is refused here rather
   * than in each of ~1500 @Roles() sites.
   *
   * Only a value that resolves to a REAL organization of this tenant counts as
   * a claim: portal callers fall back to sending the tenant id as `schoolId`
   * when a profile carries no school, and that is not a claim on a school.
   */
  private async assertNamedOrganizationsInScope(
    request: RoleScopedRequest,
    tenantId: string | undefined,
    scope: ActorOrganizationScope,
    userId: string,
    relationshipAuthorizedParams: readonly string[],
  ): Promise<void> {
    if (scope.tenantWide || !tenantId) return;
    const named = this.getNamedOrganizationIds(
      request,
      relationshipAuthorizedParams,
    ).filter((id) => !scopeCoversOrganization(scope, id));
    if (named.length === 0) return;

    const organizations = await this.prisma.organizations.findMany({
      where: { id: { in: named }, tenant_id: tenantId },
      select: { id: true },
      take: named.length,
    });
    const organizationIds = new Set(organizations.map(({ id }) => id));
    const unresolved = named.filter((id) => !organizationIds.has(id));
    const schools = unresolved.length
      ? await this.prisma.schools.findMany({
          where: { id: { in: unresolved }, tenant_id: tenantId },
          select: { id: true, organization_id: true },
          take: unresolved.length,
        })
      : [];
    for (const school of schools) {
      if (!school.organization_id) {
        throw new ForbiddenException(
          'The requested school has no unambiguous organization scope',
        );
      }
      organizationIds.add(school.organization_id);
    }
    const foreign = [...organizationIds].filter(
      (id) => !scopeCoversOrganization(scope, id),
    );
    if (foreign.length === 0) return;

    this.logger.warn(
      `Organization scope mismatch: userId=${userId}, holds=[${scope.organizationIds.join(
        ',',
      )}], requested=[${foreign.join(',')}]`,
    );
    throw new ForbiddenException(
      'Your role is not scoped to that school; a role row for one school does ' +
        'not authorize another',
    );
  }

  /**
   * Every school id the request names explicitly (params > query > body >
   * header). Non-UUID values are ignored — they cannot be an organization id
   * and would turn a typo into a 500 on a UUID column.
   */
  private getNamedOrganizationIds(
    request: RoleScopedRequest,
    relationshipAuthorizedParams: readonly string[],
  ): string[] {
    const keys = [
      'organizationId',
      'organization_id',
      'orgId',
      'schoolId',
      'school_id',
    ];
    const sources: (Record<string, unknown> | undefined)[] = [
      request.params,
      request.query,
      (request.body ?? undefined) as Record<string, unknown> | undefined,
    ];
    const found = new Set<string>();
    for (const [sourceIndex, source] of sources.entries()) {
      if (!source || typeof source !== 'object') continue;
      for (const key of keys) {
        if (sourceIndex === 0 && relationshipAuthorizedParams.includes(key)) {
          continue;
        }
        const value = source[key];
        if (typeof value === 'string' && UUID_RE.test(value)) found.add(value);
      }
    }
    const header =
      request.headers?.['x-organization-id'] ??
      request.headers?.['x-school-id'];
    if (typeof header === 'string' && UUID_RE.test(header)) found.add(header);
    return [...found];
  }

  /**
   * Read a client-SUPPLIED tenant_id from the request (header > query > body).
   *
   * SECURITY: This value is UNTRUSTED. It is used solely to detect tenant
   * spoofing attempts (mismatch vs the JWT tenant) and is NEVER used to derive
   * the effective tenant context. The JWT tenant is the only trusted source.
   */
  private getSuppliedTenantClaim(
    request: AuthenticatedRequest,
  ): SuppliedTenantClaim | undefined {
    // Check header first (X-Tenant-ID)
    const headerTenant = request.headers?.['x-tenant-id'];
    if (typeof headerTenant === 'string') {
      return { key: 'x-tenant-id', source: 'header', value: headerTenant };
    }

    // Check query parameter
    for (const key of ['tenant_id', 'tenantId']) {
      const value = request.query?.[key];
      if (typeof value === 'string' && value) {
        return { key, source: 'query', value };
      }
    }

    // Check body
    const body = request.body as Record<string, unknown> | undefined;
    for (const key of ['tenant_id', 'tenantId']) {
      const value = body?.[key];
      if (typeof value === 'string' && value) {
        return { key, source: 'body', value };
      }
    }

    return undefined;
  }

  private isDeclaredResourceTarget(
    claim: SuppliedTenantClaim,
    metadata: CrossTenantResourceTargetMetadata | undefined,
  ): boolean {
    if (!metadata || claim.source === 'header') return false;
    return (metadata[claim.source] ?? []).includes(claim.key);
  }
}
