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
 * Guard that checks if the authenticated user has the required roles.
 * 
 * This guard should be used after SupabaseGuard to ensure user is authenticated.
 * It queries the user_roles table to verify the user has permission.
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

    // Query user roles from database
    const userRoles = await this.prisma.user_roles.findMany({
      where: {
        user_id: userId,
      },
      select: {
        role: true,
      },
    });

    const userRoleStrings = userRoles.map((ur) => ur.role);

    // Check if user has any of the required roles
    const hasRole = requiredRoles.some((role) =>
      userRoleStrings.includes(role),
    );

    if (!hasRole) {
      throw new ForbiddenException(
        `Insufficient permissions. Required: ${requiredRoles.join(' or ')}`
      );
    }

    return true;
  }
}
