import {
  Injectable,
  CanActivate,
  ExecutionContext,
  UnauthorizedException,
  ForbiddenException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ROLES_KEY, UserRole } from './roles.decorator';
import { PrismaService } from '../prisma/prisma.service';

/**
 * Guard that checks if the authenticated user has the required roles
 * WITH TENANT ISOLATION.
 *
 * This guard should be used after SupabaseGuard to ensure user is authenticated.
 * It queries the user_roles table to verify the user has permission WITHIN their tenant.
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
  constructor(
    private reflector: Reflector,
    private prisma: PrismaService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const requiredRoles = this.reflector.getAllAndOverride<UserRole[]>(
      ROLES_KEY,
      [context.getHandler(), context.getClass()],
    );

    // If no roles required, allow access
    if (!requiredRoles || requiredRoles.length === 0) {
      return true;
    }

    const request = context.switchToHttp().getRequest();
    const user = request.user; // Populated by SupabaseGuard via SupabaseStrategy

    // User ID can be in 'sub' (JWT standard) or 'userId' (our alias)
    const userId = user?.sub || user?.userId;

    if (!user || !userId) {
      throw new UnauthorizedException('User not authenticated');
    }

    // Get tenant_id from request - can be in header, query, or body
    const tenantId = this.getTenantId(request);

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

    const userRoleStrings = userRoles.map((ur) => ur.role);

    // Attach tenant context to request for use in controllers
    if (tenantId) {
      request.tenantId = tenantId;
    } else if (userRoles.length === 1 && userRoles[0].tenant_id) {
      // If user has exactly one tenant, use it
      request.tenantId = userRoles[0].tenant_id;
    }

    // Check if user has any of the required roles
    const hasRole = requiredRoles.some((role) =>
      userRoleStrings.includes(role),
    );

    if (!hasRole) {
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
  private getTenantId(request: {
    headers?: Record<string, string>;
    query?: Record<string, string>;
    body?: Record<string, string>;
  }): string | undefined {
    // Check header first (X-Tenant-ID)
    const headerTenant = request.headers?.['x-tenant-id'];
    if (headerTenant) return headerTenant;

    // Check query parameter
    const queryTenant = request.query?.tenant_id || request.query?.tenantId;
    if (queryTenant) return queryTenant;

    // Check body
    const bodyTenant = request.body?.tenant_id || request.body?.tenantId;
    if (bodyTenant) return bodyTenant;

    return undefined;
  }
}
