import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  Delete,
  UseGuards,
  Request,
  Query,
  ParseUUIDPipe,
  ForbiddenException,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { ProjectedResponse } from '../common/validation/response-projection';
import * as R from './dto/role-context-response.dto';
import { ApiDtoErrorsSuccessResponseDto } from './dto/auth-common-response.dto';
import { SupabaseGuard } from './supabase.guard';
import { RolesGuard } from './roles.guard';
import { Roles, UserRole } from './roles.decorator';
import { PrismaService } from '../prisma/prisma.service';
import { assertActorCanRevokeRoleContext } from './revoke-role-ceiling';
import {
  createRoleContextInActorScope,
  listRoleContextsInActorScope,
} from './role-context-scope.helper';
import { updateRoleContextWithCeiling } from './role-context-update.helper';
import { deleteRoleContextWithContinuity } from './role-context-delete.helper';
import { RecentReauthGuard } from './recent-reauth.guard';
import {
  CreateRoleContextDto,
  RoleContextPageQueryDto,
  UpdateRoleContextDto,
} from './dto/role-context.dto';

interface AuthenticatedRequest extends Request {
  user: { sub: string; tenant_id?: string };
}

/**
 * Role Contexts CRUD Controller
 */
@ApiTags('Auth - Roles')
@ApiBearerAuth('supabase-jwt')
@Controller('auth/roles')
@UseGuards(SupabaseGuard, RolesGuard)
export class RolesContextsController {
  constructor(private readonly prisma: PrismaService) {}

  @Get('contexts')
  @ApiOperation({ summary: 'Get all role contexts for the tenant' })
  @ProjectedResponse(R.ApiDtoErrorsRoleContextPageResponseDto)
  @Roles(UserRole.ADMIN)
  async getAllContexts(
    @Request() req: AuthenticatedRequest,
    @Query() query: RoleContextPageQueryDto = new RoleContextPageQueryDto(),
  ) {
    // Fail closed: a caller with no tenant context must not list every tenant's
    // role rows.
    const tenantId = req.user.tenant_id;
    if (!tenantId) throw new ForbiddenException('No tenant context');
    // INV-TENANCY-002: a school-scoped admin lists their own schools' rows,
    // never every school's staff-to-role map.
    return listRoleContextsInActorScope(this.prisma, tenantId, req.user.sub, {
      cursor: query.cursor,
      take: query.take,
    });
  }

  @Post('contexts')
  @ApiOperation({ summary: 'Create a new role context' })
  @ProjectedResponse(R.ApiDtoErrorsRoleContextResponseDto, { created: true })
  @Roles(UserRole.ADMIN)
  @UseGuards(RecentReauthGuard)
  async createRoleContext(
    @Request() req: AuthenticatedRequest,
    @Body() data: CreateRoleContextDto,
  ) {
    // The tenant is ALWAYS the caller's JWT tenant — never a client-supplied
    // body value (that would let an admin plant a role in another tenant).
    const tenantId = req.user.tenant_id;
    if (!tenantId) throw new ForbiddenException('No tenant context');
    // The role is validated/canonicalised AND ceiling-checked (R20-05), and
    // INV-TENANCY-002 files the row under the school the caller's own
    // authority comes from instead of minting the tenant-wide grant.
    return createRoleContextInActorScope(this.prisma, tenantId, req.user.sub, {
      user_id: data.user_id,
      role: data.role,
      organization_id: data.organization_id,
      department: data.department,
      title: data.title,
    });
  }

  @Patch('contexts/:id')
  @ApiOperation({ summary: 'Update a role context' })
  @ProjectedResponse(R.ApiDtoErrorsRoleContextResponseDto)
  @Roles(UserRole.ADMIN)
  @UseGuards(RecentReauthGuard)
  async updateRoleContext(
    @Request() req: AuthenticatedRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() data: UpdateRoleContextDto,
  ) {
    const tenantId = req.user.tenant_id;
    if (!tenantId) throw new ForbiddenException('No tenant context');
    // The row's own school bounds the ceiling inside updateRoleContextWithCeiling
    // -> resolveRoleReplacement (INV-TENANCY-002).
    return updateRoleContextWithCeiling(
      this.prisma,
      tenantId,
      req.user.sub,
      id,
      data,
    );
  }

  @Delete('contexts/:id')
  @ApiOperation({ summary: 'Delete a role context' })
  @ProjectedResponse(ApiDtoErrorsSuccessResponseDto)
  @Roles(UserRole.ADMIN)
  @UseGuards(RecentReauthGuard)
  async deleteRoleContext(
    @Request() req: AuthenticatedRequest,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    const tenantId = req.user.tenant_id;
    if (!tenantId) throw new ForbiddenException('No tenant context');
    // R30-04: revoking is ceiling-bound. Resolve the target row's role and
    // require the actor to be able to grant it, else an ADMIN could strip an
    // owner/platform_admin row. Fail closed (missing row -> NotFound).
    const authorizedContext = await assertActorCanRevokeRoleContext(
      this.prisma,
      tenantId,
      req.user.sub,
      id,
    );
    return deleteRoleContextWithContinuity(
      this.prisma,
      tenantId,
      id,
      authorizedContext,
    );
  }
}
