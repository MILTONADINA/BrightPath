import {
  Injectable,
  CanActivate,
  ExecutionContext,
  UnauthorizedException,
  ForbiddenException,
  Logger,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ROLES_KEY } from './roles.decorator';
import { SKIP_ROLES_KEY } from './skip-roles.decorator';
import { IS_PUBLIC_KEY } from './public.decorator';
import { type AppRole, normalizeRole } from './app-roles';
import { PrismaService } from '../prisma/prisma.service';
import { AuthenticatedRequest } from './authenticated-request.interface';
import {
  type ActorOrganizationScope,
  type ActorRoleRow,
  scopeFromRoleRows,
} from '../common/organization-scope.helper';
import {
  CROSS_TENANT_RESOURCE_TARGET_KEY,
  type CrossTenantResourceTargetMetadata,
} from './cross-tenant-resource-target.decorator';
import { RELATIONSHIP_AUTHORIZED_ORGANIZATION_PARAMS_KEY } from './relationship-authorized-organization.decorator';
import {
  type RequestAuthorizationSnapshot,
  assertSnapshotCoversNamedOrganizations,
  attachAuthorizationSnapshot,
  authorizeRoleRows,
  buildRequestAuthorizationSnapshot,
  crossTenantTargetProven,
  getNamedOrganizationIds,
  getSuppliedTenantClaim,
  isDeclaredResourceTarget,
  opaqueRef,
  snapshotAdmitsRoute,
} from './authorization-snapshot.helper';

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
  /** FR-008: the one frozen per-request authorization snapshot (read-only). */
  readonly authorizationSnapshot?: RequestAuthorizationSnapshot;
}

/**
 * Guard that checks if the authenticated user has the required roles
 * WITH TENANT ISOLATION and ROLE NORMALIZATION.
 *
 * This guard should be used after SupabaseGuard to ensure user is authenticated.
 * It queries the user_roles table to verify the user has permission WITHIN their tenant.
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

    // Get tenant_id from JWT profile (set by SupabaseStrategy). This is the
    // ONLY trusted source of tenant context — it is server-derived and signed.
    const jwtTenantId = user?.tenant_id;
    // Read any client-supplied tenant_id (header/query/body) for spoof
    // detection ONLY. It is never used to derive the effective tenant.
    const tenantClaim = getSuppliedTenantClaim(request);
    const requestTenantId = tenantClaim?.value;
    const targetMetadata =
      this.reflector.getAllAndOverride<CrossTenantResourceTargetMetadata>(
        CROSS_TENANT_RESOURCE_TARGET_KEY,
        [context.getHandler(), context.getClass()],
      );
    const declaredResourceTarget =
      tenantClaim !== undefined &&
      isDeclaredResourceTarget(tenantClaim, targetMetadata);
    const tenantMismatch = !!requestTenantId && requestTenantId !== jwtTenantId;

    // SECURITY: Prevent tenant spoofing. Only a field explicitly documented
    // as a cross-tenant RESOURCE target may defer this check; the exception is
    // proven against a global platform role below. Headers never qualify.
    if (tenantMismatch && !declaredResourceTarget) {
      this.logger.warn(
        `Tenant context mismatch: principal=${opaqueRef(userId)}, source=${tenantClaim?.source}`,
      );
      throw new ForbiddenException('Tenant context mismatch');
    }

    // Derive the effective tenant STRICTLY from the JWT. Never fall back to a
    // client-supplied value.
    const tenantId = jwtTenantId;

    // INV-TENANCY-002: read the SCHOOL each capability comes from, not just the
    // role, always under the explicit JWT tenant (or NULL for a tenantless
    // profile: only an explicitly GLOBAL role, never an inferred tenant).
    const userRoles = await this.prisma.user_roles.findMany({
      // prisma-scan-allow-unbounded: authorization must consider the complete
      // role set; DISTINCT bounds the result by the finite role catalogue
      // multiplied by the caller's own schools.
      where: { user_id: userId, tenant_id: tenantId ?? null },
      select: { role: true, tenant_id: true, organization_id: true },
      distinct: ['role', 'organization_id'],
    });

    if (userRoles.length === 0) {
      // Error shaping must not become a cross-tenant existence oracle: this
      // diagnostic lookup is bound to the authenticated tenant as well.
      const anyRoles = await this.prisma.user_roles.findFirst({
        where: { user_id: userId, tenant_id: tenantId ?? null },
        select: { tenant_id: true },
      });
      throw new ForbiddenException(
        anyRoles
          ? 'You do not have permission to access this tenant'
          : 'No roles assigned to this user',
      );
    }

    // NORMALIZE roles from database to canonical form (school_admin -> admin).
    const normalizedUserRoles: AppRole[] = userRoles
      .map((ur) => normalizeRole(ur.role))
      .filter((r): r is AppRole => r !== null);
    if (tenantId) request.tenantId = tenantId;

    // INV-TENANCY-002: publish every assigned (role, school) pair. userRoles
    // stays the ASSIGNED set (no implied roles) for per-role policy tables.
    const roleRows: ActorRoleRow[] = userRoles.map((ur) => ({
      role: normalizeRole(ur.role) ?? ur.role,
      organization_id: ur.organization_id ?? null,
    }));
    request.roleRows = roleRows;
    request.userRoles = normalizedUserRoles;

    // Authorize EACH database row independently: implications widen a row's
    // capabilities but authority stays paired with that row's organization.
    const { authorizedRoleRows, authorizedRoles } = authorizeRoleRows(
      roleRows,
      requiredRoles,
    );
    request.authorizedRoleRows = authorizedRoleRows;
    request.authorizedRoles = authorizedRoles;

    // FR-008 / FR-009: ONE frozen per-request snapshot from the live rows just
    // read. Rank, JWT role claims, request.userRoles from an earlier pass and
    // navigation are not inputs; it is rebuilt (never reused) every request.
    const now = new Date();
    const relationshipAuthorizedParams =
      this.reflector.getAllAndOverride<string[]>(
        RELATIONSHIP_AUTHORIZED_ORGANIZATION_PARAMS_KEY,
        [context.getHandler(), context.getClass()],
      ) ?? [];
    const snapshot = buildRequestAuthorizationSnapshot({
      principalId: userId,
      sessionId: user.sessionId,
      tenantId,
      authorizedRoleRows,
      requiredRoles,
      tenantClaim,
      declaredCrossTenantTarget: declaredResourceTarget,
      namedOrganizationIds: getNamedOrganizationIds(
        request,
        relationshipAuthorizedParams,
      ),
      now,
    });
    attachAuthorizationSnapshot(request, snapshot);

    // Fail BEFORE resolving a named organization. A tenant request is admitted
    // only by a live snapshot grant; a tenantless request only by a GLOBAL row.
    const admitted = tenantId
      ? snapshotAdmitsRoute(snapshot, now)
      : authorizedRoleRows.length > 0;
    if (!admitted) {
      this.logger.log(
        `RolesGuard denial: principal=${opaqueRef(userId)}, tenant=${opaqueRef(
          tenantId,
        )}, rows=${userRoles.length}, required=${requiredRoles.join(',')}`,
      );
      throw new ForbiddenException(
        `Insufficient permissions. Required: ${requiredRoles.join(' or ')}`,
      );
    }

    // A documented resource target is exempted only after proving a
    // canonical, NULL-tenant global PLATFORM_ADMIN row on a PLATFORM_ADMIN route.
    if (
      tenantMismatch &&
      declaredResourceTarget &&
      !crossTenantTargetProven(jwtTenantId, requiredRoles, authorizedRoleRows)
    ) {
      this.logger.warn(
        `Cross-tenant resource target denied: principal=${opaqueRef(userId)}`,
      );
      throw new ForbiddenException('Tenant context mismatch');
    }

    // Enforce any school named by the request against the snapshot grants of
    // only the rows that authorized THIS route.
    request.organizationScope = scopeFromRoleRows(authorizedRoleRows);
    await assertSnapshotCoversNamedOrganizations(
      this.prisma,
      snapshot,
      now,
      this.logger,
    );

    return true;
  }
}
