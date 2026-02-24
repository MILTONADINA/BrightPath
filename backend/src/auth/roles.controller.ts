import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  Delete,
  Query,
  UseGuards,
  Request,
} from '@nestjs/common';
import { SupabaseGuard } from './supabase.guard';
import { RolesGuard } from './roles.guard';
import { Roles, UserRole } from './roles.decorator';
import { PrismaService } from '../prisma/prisma.service';
import { Prisma } from '@prisma/client';

interface AuthenticatedRequest extends Request {
  user: { sub: string; tenant_id?: string };
}

/**
 * Role Contexts Controller
 * Handles multi-role support with department/title context
 */
@Controller('auth/roles')
@UseGuards(SupabaseGuard, RolesGuard)
export class RolesController {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Get roles for current user
   */
  @Get()
  async getMyRoles(@Request() req: AuthenticatedRequest) {
    const userId = req.user.sub;
    const roles = await this.prisma.user_roles.findMany({
      where: {
        user_id: userId,
      },
      orderBy: { created_at: 'desc' },
    });
    return { roles: roles.map((r) => r.role) };
  }

  /**
   * Get effective roles for a user
   */
  @Get(':userId/effective')
  async getEffectiveRoles(@Param('userId') userId: string) {
    const roles = await this.prisma.user_roles.findMany({
      where: {
        user_id: userId,
      },
      orderBy: { created_at: 'desc' },
    });
    return roles;
  }

  /**
   * Get all role contexts for a user
   */
  @Get(':userId/contexts')
  async getUserRoleContexts(@Param('userId') userId: string) {
    return this.prisma.user_roles.findMany({
      where: { user_id: userId },
      orderBy: { created_at: 'desc' },
    });
  }

  /**
   * Get all role contexts for the tenant
   */
  @Get('contexts')
  @Roles(UserRole.ADMIN)
  async getAllContexts(@Request() req: AuthenticatedRequest) {
    const tenantId = req.user.tenant_id;

    return this.prisma.user_roles.findMany({
      where: tenantId ? { tenant_id: tenantId } : undefined,
      orderBy: { created_at: 'desc' },
    });
  }

  /**
   * Create a new role context
   */
  @Post('contexts')
  @Roles(UserRole.ADMIN)
  async createRoleContext(
    @Request() req: AuthenticatedRequest,
    @Body() data: Prisma.user_rolesUncheckedCreateInput,
  ) {
    return this.prisma.user_roles.create({
      data: {
        ...data,
        tenant_id: req.user.tenant_id || data.tenant_id,
      },
    });
  }

  /**
   * Update a role context
   */
  @Patch('contexts/:id')
  @Roles(UserRole.ADMIN)
  async updateRoleContext(
    @Param('id') id: string,
    @Body() data: Prisma.user_rolesUpdateInput,
  ) {
    return this.prisma.user_roles.update({
      where: { id },
      data,
    });
  }

  /**
   * Delete a role context
   */
  @Delete('contexts/:id')
  @Roles(UserRole.ADMIN)
  async deleteRoleContext(@Param('id') id: string) {
    return this.prisma.user_roles.delete({
      where: { id },
    });
  }

  /**
   * Check user permission
   */
  @Post('permissions/check')
  async checkPermission(
    @Body()
    data: {
      userId: string;
      action: string;
      entityType: string;
      entityId?: string;
    },
  ) {
    // Get user's roles
    const roles = await this.prisma.user_roles.findMany({
      where: { user_id: data.userId },
      select: { role: true },
    });

    const roleNames = roles.map((r) => r.role);

    // Check if any role has the permission
    // Platform admin has all permissions
    if (roleNames.includes('platform_admin')) {
      return { allowed: true };
    }

    // Simple permission matrix
    const permissions: Record<string, Record<string, string[]>> = {
      owner: { '*': ['*'] },
      org_admin: {
        schools: ['create', 'read', 'update'],
        students: ['read'],
        staff: ['read'],
      },
      principal: { students: ['read', 'update'], staff: ['read', 'update'] },
      teacher: {
        students: ['read'],
        assessments: ['create', 'read', 'update'],
        grades: ['create', 'read', 'update'],
      },
      finance: {
        invoices: ['create', 'read', 'update', 'delete'],
        payments: ['create', 'read', 'update'],
      },
      parent: { students: ['read'], grades: ['read'], invoices: ['read'] },
    };

    for (const role of roleNames) {
      const rolePerms = permissions[role];
      if (!rolePerms) continue;

      if (
        rolePerms['*']?.includes('*') ||
        rolePerms['*']?.includes(data.action)
      ) {
        return { allowed: true };
      }

      const entityPerms = rolePerms[data.entityType];
      if (entityPerms?.includes('*') || entityPerms?.includes(data.action)) {
        return { allowed: true };
      }
    }

    return { allowed: false, reason: 'Permission denied' };
  }

  /**
   * Get identity by username
   */
  @Get('identity/by-username')
  async getIdentityByUsername(@Query('username') username: string) {
    return this.prisma.profiles.findFirst({
      where: {
        OR: [{ email: username.toLowerCase() }, { full_name: username }],
      },
      select: { id: true, email: true, full_name: true, tenant_id: true },
    });
  }

  /**
   * Get identity by user ID
   */
  @Get('identity/:userId')
  async getIdentity(@Param('userId') userId: string) {
    return this.prisma.profiles.findUnique({
      where: { id: userId },
      select: { id: true, email: true, full_name: true, tenant_id: true },
    });
  }
}
