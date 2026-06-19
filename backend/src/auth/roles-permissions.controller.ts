import {
  Controller,
  Get,
  Post,
  Body,
  Param,
  Query,
  Request,
  UseGuards,
  BadRequestException,
  ParseUUIDPipe,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { SupabaseGuard } from './supabase.guard';
import { RolesGuard } from './roles.guard';
import { Roles, UserRole } from './roles.decorator';
import { AuthenticatedRequest } from './authenticated-request.interface';
import { PrismaService } from '../prisma/prisma.service';
import { CheckRolePermissionDto } from './dto/check-role-permission.dto';

/**
 * Roles Permissions Controller
 * Handles permission checks and identity lookups
 */
@ApiTags('Auth - Roles')
@ApiBearerAuth('supabase-jwt')
@Controller('auth/roles')
@UseGuards(SupabaseGuard, RolesGuard)
export class RolesPermissionsController {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Check user permission
   */
  @Post('permissions/check')
  @ApiOperation({ summary: 'Check if a user has a specific permission' })
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.OWNER)
  async checkPermission(
    @Request() req: AuthenticatedRequest,
    @Body() data: CheckRolePermissionDto,
  ) {
    // R5-15/R5-16: evaluate the body userId ONLY in the caller's tenant. Prisma
    // bypasses RLS, so an unscoped findMany lets a tenant-A admin read any
    // tenant-B user's cross-tenant roles as a permission oracle. Out-of-tenant
    // target -> zero rows -> deny, no existence leak. (tenant_id IS NULL = global.)
    const tenantId = req.tenantId ?? req.user?.tenant_id;
    if (!tenantId) return { allowed: false, reason: 'Permission denied' };
    const roles = await this.prisma.user_roles.findMany({
      where: {
        user_id: data.userId,
        OR: [{ tenant_id: tenantId }, { tenant_id: null }],
      },
      select: { role: true },
      take: 100,
    });

    const roleNames = roles.map((r) => r.role);

    if (roleNames.includes('platform_admin')) {
      return { allowed: true };
    }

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
  @ApiOperation({ summary: 'Look up user identity by username (own tenant)' })
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.OWNER)
  async getIdentityByUsername(
    @Request() req: AuthenticatedRequest,
    @Query('username') username: string,
  ) {
    // R4-16: validate the raw query param (omitted -> 400, not a 500 from
    // .toLowerCase() on undefined) and SCOPE to the caller's tenant. The
    // service-role Prisma client bypasses RLS, so without tenant_id here an
    // admin of tenant A could resolve {email,tenant_id} of any user anywhere.
    if (typeof username !== 'string' || username.trim().length === 0) {
      throw new BadRequestException('username is required');
    }
    const tenantId = req.tenantId ?? req.user?.tenant_id;
    if (!tenantId) return null;
    return this.prisma.profiles.findFirst({
      where: {
        tenant_id: tenantId,
        OR: [{ email: username.toLowerCase() }, { full_name: username }],
      },
      select: { id: true, email: true, full_name: true, tenant_id: true },
    });
  }

  /**
   * Get identity by user ID
   */
  @Get('identity/:userId')
  @ApiOperation({ summary: 'Get user identity by user ID (own tenant)' })
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.OWNER)
  async getIdentity(
    @Request() req: AuthenticatedRequest,
    @Param('userId', ParseUUIDPipe) userId: string,
  ) {
    // R4-16: scope to the caller's tenant so a cross-tenant id 404s (returns
    // null) instead of leaking {email,full_name,tenant_id} of any user.
    const tenantId = req.tenantId ?? req.user?.tenant_id;
    if (!tenantId) return null;
    return this.prisma.profiles.findFirst({
      where: { id: userId, tenant_id: tenantId },
      select: { id: true, email: true, full_name: true, tenant_id: true },
    });
  }
}
