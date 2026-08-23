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
import {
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
  /** The schools those rows grant authority in. */
  organizationScope?: ActorOrganizationScope;
}

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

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
    const requestTenantId = this.getSuppliedTenantId(request);

    // SECURITY: Prevent tenant spoofing. The check is UNCONDITIONAL — any
    // client-supplied tenant_id must equal a non-null JWT tenant. This closes
    // the hole where a null JWT tenant let an attacker-controlled X-Tenant-ID
    // header become the effective tenant via the old fallback.
    if (requestTenantId && requestTenantId !== jwtTenantId) {
      this.logger.warn(
        `Tenant context mismatch: JWT=${jwtTenantId ?? 'null'}, request=${requestTenantId}, userId=${userId}`,
      );
      throw new ForbiddenException('Tenant context mismatch');
    }

    // Derive the effective tenant STRICTLY from the JWT. Never fall back to a
    // client-supplied value.
    const tenantId = jwtTenantId;

    // Query user roles from database WITH TENANT SCOPE
    const whereClause: {
      user_id: string;
      tenant_id: string | null;
    } = {
      user_id: userId,
      // A profile without a tenant may use only an explicitly GLOBAL role.
      // Never infer tenant membership from a role row: an orphan account with
      // one planted tenant role would otherwise acquire that tenant context.
      tenant_id: tenantId ?? null,
    };

    // INV-TENANCY-002: read the SCHOOL each capability comes from, not just the
    // role. `distinct: ['role']` collapsed a school-A row and a school-B row
    // into one and threw the organization away, so every downstream consumer of
    // request.userRoles could only ever compare tenant_id — the school the
    // authority came from was destroyed before any handler saw it.
    const userRoles = await this.prisma.user_roles.findMany({
      // prisma-scan-allow-unbounded: authorization must consider the complete
      // role set; DISTINCT bounds the result by the finite role catalogue
      // multiplied by the caller's own schools.
      where: whereClause,
      select: {
        role: true,
        tenant_id: true,
        organization_id: true,
      },
      distinct: ['role', 'organization_id'],
    });

    // If no roles found for this tenant, check if user has ANY roles
    if (userRoles.length === 0) {
      // Check if user exists but has no roles in this tenant
      const anyRoles = await this.prisma.user_roles.findFirst({
        where: { user_id: userId },
        select: { tenant_id: true },
      });

      if (anyRoles) {
        throw new ForbiddenException(
          'You do not have permission to access this tenant',
        );
      } else {
        throw new ForbiddenException('No roles assigned to this user');
      }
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

    // INV-TENANCY-002: publish the (role, school) pairs so a handler can check
    // the school a capability came from, and enforce that pairing centrally
    // against any school the REQUEST ITSELF names.
    const roleRows: ActorRoleRow[] = userRoles.map((ur) => ({
      role: normalizeRole(ur.role) ?? ur.role,
      organization_id: ur.organization_id ?? null,
    }));
    request.roleRows = roleRows;
    const organizationScope = scopeFromRoleRows(roleRows);
    request.organizationScope = organizationScope;
    await this.assertNamedOrganizationsInScope(
      request,
      tenantId,
      organizationScope,
      userId,
    );

    // Attach normalized roles to request for use in controllers.
    // NOTE: this stays the ASSIGNED set (no implied roles). Per-role policy
    // tables such as communication_role_permissions read it, and an implied
    // role must never bypass an explicit per-role deny a tenant configured.
    request.userRoles = normalizedUserRoles;

    // ROUTE authorization runs against the implied-role expansion so an
    // explicit "is-a" relation (class_teacher IS a teacher) does not have to
    // be re-declared at ~450 @Roles() sites. See ROLE_IMPLICATIONS.
    const effectiveRoles = expandRoleImplications(normalizedUserRoles);

    // Preserve only the roles that authorized THIS route. Downstream
    // relationship guards must not treat an unrelated secondary staff role as
    // permission to bypass a parent/student ownership check.
    const authorizedRoles = effectiveRoles.filter((role) =>
      requiredRoles.includes(role),
    );
    request.authorizedRoles = authorizedRoles;

    // Check if user has any of the required roles
    const hasRole = authorizedRoles.length > 0;

    if (!hasRole) {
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

    return true;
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
  ): Promise<void> {
    if (scope.tenantWide || !tenantId) return;
    const named = this.getNamedOrganizationIds(request).filter(
      (id) => !scopeCoversOrganization(scope, id),
    );
    if (named.length === 0) return;

    const foreign = await this.prisma.organizations.findMany({
      where: { id: { in: named }, tenant_id: tenantId },
      select: { id: true },
      take: named.length,
    });
    if (foreign.length === 0) return;

    this.logger.warn(
      `Organization scope mismatch: userId=${userId}, holds=[${scope.organizationIds.join(
        ',',
      )}], requested=[${foreign.map((o) => o.id).join(',')}]`,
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
  private getNamedOrganizationIds(request: RoleScopedRequest): string[] {
    const keys = ['organizationId', 'organization_id', 'schoolId', 'school_id'];
    const sources: (Record<string, unknown> | undefined)[] = [
      request.params,
      request.query,
      (request.body ?? undefined) as Record<string, unknown> | undefined,
    ];
    const found = new Set<string>();
    for (const source of sources) {
      if (!source || typeof source !== 'object') continue;
      for (const key of keys) {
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
  private getSuppliedTenantId(
    request: AuthenticatedRequest,
  ): string | undefined {
    // Check header first (X-Tenant-ID)
    const headerTenant = request.headers?.['x-tenant-id'];
    if (typeof headerTenant === 'string') return headerTenant;

    // Check query parameter
    const queryTenant =
      (request.query?.tenant_id as string | undefined) ??
      (request.query?.tenantId as string | undefined);
    if (queryTenant) return queryTenant;

    // Check body
    const body = request.body as Record<string, unknown> | undefined;
    const bodyTenant =
      (body?.tenant_id as string | undefined) ??
      (body?.tenantId as string | undefined);
    if (bodyTenant) return bodyTenant;

    return undefined;
  }
}
