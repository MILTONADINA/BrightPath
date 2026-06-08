import {
  Controller,
  Get,
  Param,
  UseGuards,
  Request,
  ParseUUIDPipe,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { SupabaseGuard } from './supabase.guard';
import { RolesGuard } from './roles.guard';
import { Roles, UserRole } from './roles.decorator';
import { PrismaService } from '../prisma/prisma.service';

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
      take: 100,
    });
    return { roles: roles.map((r) => r.role) };
  }

  /**
   * Get effective roles for a user
   */
  @Get(':userId/effective')
  @ApiOperation({ summary: 'Get effective roles for a user' })
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.OWNER)
  async getEffectiveRoles(
    @Request() req: AuthenticatedRequest,
    @Param('userId', ParseUUIDPipe) userId: string,
  ) {
    // Tenant-scope the cross-user lookup to the caller's JWT tenant. A null
    // tenant must NOT match all rows — fail closed.
    const tenantId = req.user.tenant_id;
    if (!tenantId) return [];
    const roles = await this.prisma.user_roles.findMany({
      where: { user_id: userId, tenant_id: tenantId },
      orderBy: { created_at: 'desc' },
      take: 100,
    });
    return roles;
  }

  /**
   * Get all role contexts for a user
   */
  @Get(':userId/contexts')
  @ApiOperation({ summary: 'Get all role contexts for a user' })
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.OWNER)
  async getUserRoleContexts(
    @Request() req: AuthenticatedRequest,
    @Param('userId', ParseUUIDPipe) userId: string,
  ) {
    const tenantId = req.user.tenant_id;
    if (!tenantId) return [];
    return this.prisma.user_roles.findMany({
      where: { user_id: userId, tenant_id: tenantId },
      orderBy: { created_at: 'desc' },
      take: 100,
    });
  }
}
