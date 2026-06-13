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
  ParseUUIDPipe,
  ForbiddenException,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { SupabaseGuard } from './supabase.guard';
import { RolesGuard } from './roles.guard';
import { Roles, UserRole } from './roles.decorator';
import { isValidRole, normalizeRole } from './app-roles';
import { PrismaService } from '../prisma/prisma.service';
import {
  CreateRoleContextDto,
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

  /**
   * Validate + canonicalise a role string against APP_ROLES, mirroring the
   * canonical admin path (users/users-roles-admin.service.assertValidRole).
   * Without this, an admin could persist a bogus/non-canonical role string
   * into user_roles.role (data-integrity drift — R7-22).
   */
  private normalizedRole(role: string): string {
    if (!isValidRole(role)) {
      throw new BadRequestException(`Invalid role: ${role}`);
    }
    return normalizeRole(role) as string;
  }

  /**
   * Get all role contexts for the tenant
   */
  @Get('contexts')
  @ApiOperation({ summary: 'Get all role contexts for the tenant' })
  @Roles(UserRole.ADMIN)
  async getAllContexts(@Request() req: AuthenticatedRequest) {
    // Fail closed: a caller with no tenant context must not list every tenant's
    // role rows.
    const tenantId = req.user.tenant_id;
    if (!tenantId) throw new ForbiddenException('No tenant context');
    return this.prisma.user_roles.findMany({
      where: { tenant_id: tenantId },
      orderBy: { created_at: 'desc' },
      take: 200,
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
    // The tenant is ALWAYS the caller's JWT tenant — never a client-supplied
    // body value (that would let an admin plant a role in another tenant).
    const tenantId = req.user.tenant_id;
    if (!tenantId) throw new ForbiddenException('No tenant context');
    // tenant_id comes ONLY from the JWT; ignore any body-supplied tenant_id.
    // The role string is validated/canonicalised so only APP_ROLES persist.
    return this.prisma.user_roles.create({
      data: {
        user_id: data.user_id,
        role: this.normalizedRole(data.role),
        department: data.department ?? null,
        title: data.title ?? null,
        tenant_id: tenantId,
      },
    });
  }

  /**
   * Update a role context
   */
  @Patch('contexts/:id')
  @ApiOperation({ summary: 'Update a role context' })
  @Roles(UserRole.ADMIN)
  async updateRoleContext(
    @Request() req: AuthenticatedRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() data: UpdateRoleContextDto,
  ) {
    // Scope the mutation to the caller's tenant. (id, tenant_id) is not a
    // compound unique, so use updateMany and treat count===0 as not-found —
    // this prevents rewriting another tenant's role row by id.
    const tenantId = req.user.tenant_id;
    if (!tenantId) throw new ForbiddenException('No tenant context');
    // UpdateRoleContextDto carries no tenant_id, so `data` is safe to pass as-is
    // except the role string, which (when provided) must be validated/normalised
    // against APP_ROLES so a bogus role can never be written (R7-22).
    const res = await this.prisma.user_roles.updateMany({
      where: { id, tenant_id: tenantId },
      data: {
        ...data,
        ...(data.role !== undefined
          ? { role: this.normalizedRole(data.role) }
          : {}),
      },
    });
    if (res.count === 0) throw new NotFoundException('Role context not found');
    return this.prisma.user_roles.findUnique({ where: { id } });
  }

  /**
   * Delete a role context
   */
  @Delete('contexts/:id')
  @ApiOperation({ summary: 'Delete a role context' })
  @Roles(UserRole.ADMIN)
  async deleteRoleContext(
    @Request() req: AuthenticatedRequest,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    const tenantId = req.user.tenant_id;
    if (!tenantId) throw new ForbiddenException('No tenant context');
    const res = await this.prisma.user_roles.deleteMany({
      where: { id, tenant_id: tenantId },
    });
    if (res.count === 0) throw new NotFoundException('Role context not found');
    return { success: true };
  }
}
