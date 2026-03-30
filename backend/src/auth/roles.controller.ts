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
  ParseUUIDPipe,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiBearerAuth } from '@nestjs/swagger';
import { SupabaseGuard } from './supabase.guard';
import { RolesGuard } from './roles.guard';
import { Roles, UserRole } from './roles.decorator';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { CreateRoleContextDto, UpdateRoleContextDto } from './dto/role-context.dto';
import { CheckRolePermissionDto } from './dto/check-role-permission.dto';


interface AuthenticatedRequest extends Request {
  user: { sub: string; tenant_id?: string };
}

/**
 * Role Contexts Controller
 * Handles multi-role support with department/title context
 */
@ApiTags('Auth - Roles')
@ApiBearerAuth('supabase-jwt')
@Controller('auth/roles')
@UseGuards(SupabaseGuard, RolesGuard)
export class RolesController {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Get roles for current user
   */
  @ApiOperation({ summary: 'Get roles for current user' })
  @ApiResponse({ status: 200, description: 'Get roles for current user' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @Get()
  @ApiOperation({ summary: 'Get roles for the current user' })
  @Roles(
    UserRole.ADMIN,
    UserRole.PRINCIPAL,
    UserRole.TEACHER,
    UserRole.PARENT,
    UserRole.STUDENT,
    UserRole.HOD,
    UserRole.NURSE,
    UserRole.COUNSELOR,
    UserRole.FINANCE,
    UserRole.EXAM_OFFICER,
    UserRole.OWNER,
  )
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
  @ApiOperation({ summary: 'Get effective roles for a user' })
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.OWNER)
  async getEffectiveRoles(@Param('userId', ParseUUIDPipe) userId: string) {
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
  @ApiOperation({ summary: 'Get all role contexts for a user' })
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.OWNER)
  async getUserRoleContexts(@Param('userId', ParseUUIDPipe) userId: string) {
    return this.prisma.user_roles.findMany({
      where: { user_id: userId },
      orderBy: { created_at: 'desc' },
    });
  }

  /**
   * Get all role contexts for the tenant
   */
  @Get('contexts')
  @ApiOperation({ summary: 'Get all role contexts for the tenant' })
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
  @ApiOperation({ summary: 'Create a new role context' })
  @Roles(UserRole.ADMIN)
  async createRoleContext(
    @Request() req: AuthenticatedRequest,
    @Body() data: CreateRoleContextDto,
  ) {
    return this.prisma.user_roles.create({
      data: {
        ...data,
        tenant_id: req.user.tenant_id || data.tenant_id,
      } as unknown as Prisma.user_rolesUncheckedCreateInput,
    });
  }

  /**
   * Update a role context
   */
  @Patch('contexts/:id')
  @ApiOperation({ summary: 'Update a role context' })
  @Roles(UserRole.ADMIN)
  async updateRoleContext(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() data: UpdateRoleContextDto,
  ) {
    return this.prisma.user_roles.update({
      where: { id },
      data: data as unknown as Prisma.user_rolesUpdateInput,
    });
  }

  /**
   * Delete a role context
   */
  @Delete('contexts/:id')
  @ApiOperation({ summary: 'Delete a role context' })
  @Roles(UserRole.ADMIN)
  async deleteRoleContext(@Param('id', ParseUUIDPipe) id: string) {
    return this.prisma.user_roles.delete({
      where: { id },
    });
  }

  /**
   * Check user permission
   */
  @Post('permissions/check')
  @ApiOperation({ summary: 'Check if a user has a specific permission' })
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.OWNER)
  async checkPermission(
    @Body() data: CheckRolePermissionDto,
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

  @ApiOperation({ summary: 'Look up user identity by username' })
  @ApiResponse({ status: 200, description: 'Look up user identity by username' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  /**
   * Get identity by username
   */
  @Get('identity/by-username')
  @ApiOperation({ summary: 'Look up user identity by username' })
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.OWNER)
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
  @ApiOperation({ summary: 'Get user identity by user ID' })
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.OWNER)
  async getIdentity(@Param('userId', ParseUUIDPipe) userId: string) {
    return this.prisma.profiles.findUnique({
      where: { id: userId },
      select: { id: true, email: true, full_name: true, tenant_id: true },
    });
  }
}
