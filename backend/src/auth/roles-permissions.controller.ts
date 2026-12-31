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
import { ProjectedResponse } from '../common/validation/response-projection';
import { ApiDtoErrorsRolePermissionCheckResponseDto } from './dto/auth-common-response.dto';
import { ApiDtoErrorsTenantProfileIdentityResponseDto as ProfileIdentityDto } from './dto/auth-identity-response.dto';
import { SupabaseGuard } from './supabase.guard';
import { RolesGuard } from './roles.guard';
import { Roles, UserRole } from './roles.decorator';
import type { RoleScopedRequest } from './roles.guard';
import { PrismaService } from '../prisma/prisma.service';
import { CheckRolePermissionDto } from './dto/check-role-permission.dto';
import {
  organizationAuthorityWhere,
  permissionTenantClause,
  permittedRolesForCheck,
} from './roles-permissions-scope.helper';
import { ROLE_PERMISSIONS } from './roles-permissions-matrix.helper';
import { isPlatformLabel } from './platform-operator-authority.helper';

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
  @ProjectedResponse(ApiDtoErrorsRolePermissionCheckResponseDto, {
    created: true,
  }) // POST without @HttpCode answers 201 (INV-CONTRACT-032)
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.OWNER)
  async checkPermission(
    @Request() req: RoleScopedRequest,
    @Body() data: CheckRolePermissionDto,
  ) {
    // R5-15/R5-16: evaluate the body userId ONLY in the caller's tenant. Prisma
    // bypasses RLS, so an unscoped findMany lets a tenant-A admin read any
    // tenant-B user's cross-tenant roles as a permission oracle. Out-of-tenant
    // target -> zero rows -> deny, no existence leak. (Global rows: see permissionTenantClause.)
    const tenantId = req.tenantId ?? req.user?.tenant_id;
    if (!tenantId) return { allowed: false, reason: 'Permission denied' };
    // US-82.1: advisory only; a missing action/entity type or an unmatched
    // pair fails closed without reading the DB (no document status is read).
    // INV-AUTHZ-350: this answers inside one tenant, where a platform label is
    // no authority.
    const permittedRoles = permittedRolesForCheck(
      ROLE_PERMISSIONS,
      data,
    ).filter((role) => !isPlatformLabel(role));
    if (permittedRoles.length === 0) {
      return { allowed: false, reason: 'Permission denied' };
    }
    // INV-TRUTH-004: capability and tenant scope are evaluated on one DB row;
    // a capped role prefix must never turn a later authorizing grant into deny.
    const grant = await this.prisma.user_roles.findFirst({
      where: {
        user_id: data.userId,
        OR: permissionTenantClause(tenantId, data.userId, req.user?.sub),
        role: { in: permittedRoles },
        ...organizationAuthorityWhere(req.organizationScope),
      },
      select: { id: true },
    });
    return grant
      ? { allowed: true }
      : { allowed: false, reason: 'Permission denied' };
  }

  /**
   * Get identity by username
   */
  @Get('identity/by-username')
  @ApiOperation({ summary: 'Look up user identity by username (own tenant)' })
  @ProjectedResponse(ProfileIdentityDto, { description: 'Identity or null' })
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.OWNER)
  async getIdentityByUsername(
    @Request() req: RoleScopedRequest,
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
        ...organizationAuthorityWhere(req.organizationScope),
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
  @ProjectedResponse(ProfileIdentityDto, { description: 'Identity or null' })
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.OWNER)
  async getIdentity(
    @Request() req: RoleScopedRequest,
    @Param('userId', ParseUUIDPipe) userId: string,
  ) {
    // R4-16: scope to the caller's tenant so a cross-tenant id 404s (returns
    // null) instead of leaking {email,full_name,tenant_id} of any user.
    const tenantId = req.tenantId ?? req.user?.tenant_id;
    if (!tenantId) return null;
    return this.prisma.profiles.findFirst({
      where: {
        id: userId,
        tenant_id: tenantId,
        ...organizationAuthorityWhere(req.organizationScope),
      },
      select: { id: true, email: true, full_name: true, tenant_id: true },
    });
  }
}
