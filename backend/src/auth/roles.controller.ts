import {
  Controller,
  Get,
  Param,
  UseGuards,
  Request,
  ParseUUIDPipe,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiBearerAuth,
  ApiOkResponse,
} from '@nestjs/swagger';
import { ProjectResponseOnto } from '../common/validation/response-projection';
import { ApiDtoErrorsRoleContextResponseDto as RoleContextDto } from './dto/role-context-response.dto';
import { SupabaseGuard } from './supabase.guard';
import { RolesGuard } from './roles.guard';
import { Roles, UserRole } from './roles.decorator';
import { PrismaService } from '../prisma/prisma.service';
import { listUserRolesInActorScope } from './user-role-read-scope.helper';

interface AuthenticatedRequest extends Request {
  user: { sub: string; tenant_id?: string };
}

/**
 * Role Contexts Controller
 * Handles multi-role support with department/title context.
 *
 * F-017 dedup: GET /auth/roles (getMyRoles) was removed from here because it
 * SHADOWED AuthController.getCurrentUserRoles. The keeper there is the correct
 * one: it is tenant-scoped ((tenant_id = caller OR NULL) — no cross-tenant role
 * leak) and is reachable by ANY authenticated user. Gating role-resolution
 * behind a fixed @Roles list (as this handler did) would lock out any user
 * whose role is not in that list — a fail-closed self-DoS on the role lookup
 * that every authenticated session depends on. This controller keeps only the
 * admin-only per-user lookups below.
 */
@ApiTags('Auth - Roles')
@ApiBearerAuth('supabase-jwt')
@Controller('auth/roles')
@UseGuards(SupabaseGuard, RolesGuard)
export class RolesController {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Get effective roles for a user
   */
  @Get(':userId/effective')
  @ApiOperation({ summary: 'Get effective roles for a user' })
  @ApiOkResponse({ type: [RoleContextDto] })
  @ProjectResponseOnto(RoleContextDto)
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.OWNER)
  async getEffectiveRoles(
    @Request() req: AuthenticatedRequest,
    @Param('userId', ParseUUIDPipe) userId: string,
  ) {
    // Tenant-scope the cross-user lookup to the caller's JWT tenant. A null
    // tenant must NOT match all rows — fail closed.
    const tenantId = req.user.tenant_id;
    if (!tenantId) return [];
    return listUserRolesInActorScope(
      this.prisma,
      tenantId,
      req.user.sub,
      userId,
    );
  }

  /**
   * Get all role contexts for a user
   */
  @Get(':userId/contexts')
  @ApiOperation({ summary: 'Get all role contexts for a user' })
  @ApiOkResponse({ type: [RoleContextDto] })
  @ProjectResponseOnto(RoleContextDto)
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.OWNER)
  async getUserRoleContexts(
    @Request() req: AuthenticatedRequest,
    @Param('userId', ParseUUIDPipe) userId: string,
  ) {
    const tenantId = req.user.tenant_id;
    if (!tenantId) return [];
    return listUserRolesInActorScope(
      this.prisma,
      tenantId,
      req.user.sub,
      userId,
    );
  }
}
