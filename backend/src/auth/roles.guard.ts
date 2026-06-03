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
import { type AppRole, normalizeRole } from './app-roles';
import { PrismaService } from '../prisma/prisma.service';
import { AuthenticatedRequest } from './authenticated-request.interface';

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

    // If no roles required, allow access
    if (!requiredRoles || requiredRoles.length === 0) {
      return true;
    }

    const request = context
      .switchToHttp()
      .getRequest<
        AuthenticatedRequest & { tenantId?: string; userRoles?: AppRole[] }
      >();
    const user = request.user;

    // User ID can be in 'sub' (JWT standard) or 'userId' (our alias)
    const userId = user?.sub ?? user?.userId;

    if (!user || !userId) {
      throw new UnauthorizedException('User not authenticated');
    }

    // Get tenant_id from JWT profile (set by SupabaseStrategy)
    const jwtTenantId = user?.tenant_id;
    // Get tenant_id from request - can be in header, query, or body
    const requestTenantId = this.getTenantId(request);

    // SECURITY: Prevent tenant spoofing — if both JWT and request provide
    // tenant_id, they must match. Otherwise a user could send a crafted
    // X-Tenant-ID header to access another tenant's data.
    if (requestTenantId && jwtTenantId && requestTenantId !== jwtTenantId) {
      this.logger.warn(
        `Tenant context mismatch: JWT=${jwtTenantId}, request=${requestTenantId}, userId=${userId}`,
      );
      throw new ForbiddenException('Tenant context mismatch');
    }

    // Use JWT tenant if available, fall back to request tenant
    const tenantId = jwtTenantId || requestTenantId;

    // Query user roles from database WITH TENANT SCOPE
    const whereClause: {
      user_id: string;
      tenant_id?: string;
    } = {
      user_id: userId,
    };

    // If tenant_id is provided, enforce tenant isolation
    // This ensures users can only use roles from their assigned tenants
    if (tenantId) {
      whereClause.tenant_id = tenantId;
    }

    const userRoles = await this.prisma.user_roles.findMany({
      where: whereClause,
      select: {
        role: true,
        tenant_id: true,
      },
      take: 100,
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
    } else if (userRoles.length === 1 && userRoles[0].tenant_id) {
      // If user has exactly one tenant, use it
      request.tenantId = userRoles[0].tenant_id;
    }

    // Attach normalized roles to request for use in controllers
    request.userRoles = normalizedUserRoles;

    // Check if user has any of the required roles
    const hasRole = requiredRoles.some((role) =>
      normalizedUserRoles.includes(role),
    );

    if (!hasRole) {
      this.logger.log(
        `RolesGuard Debug: ${JSON.stringify({
          userId,
          tenantId,
          dbRoles: userRoles.map((r) => r.role),
          normalized: normalizedUserRoles,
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
   * Extract tenant_id from various request locations
   * Priority: header > query > body
   */
  private getTenantId(request: AuthenticatedRequest): string | undefined {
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
