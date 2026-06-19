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
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { SupabaseGuard } from './supabase.guard';
import { RolesGuard } from './roles.guard';
import { Roles, UserRole } from './roles.decorator';
import { normalizeRole } from './app-roles';
import { PrismaService } from '../prisma/prisma.service';
import { assertInviterCanGrant } from '../onboarding/invitation-role-ceiling';
import { assertActorCanRevokeRoleContext } from './revoke-role-ceiling';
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
   * Validate + canonicalise the role AND enforce the role ceiling (R20-05): the
   * actor may not grant a role more privileged than their own. assertInviterCanGrant
   * resolves the actor's roles tenant-scoped and rejects unknown roles (BadRequest;
   * @Roles only gates WHO may call, and Prisma bypasses RLS).
   */
  private async grantableRole(role: string, tenantId: string, actor?: string) {
    await assertInviterCanGrant(this.prisma, tenantId, actor ?? '', role);
    return normalizeRole(role) as string;
  }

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
    // The role is validated/canonicalised AND ceiling-checked (R20-05).
    const role = await this.grantableRole(data.role, tenantId, req.user.sub);
    return this.prisma.user_roles.create({
      data: {
        user_id: data.user_id,
        role,
        department: data.department ?? null,
        title: data.title ?? null,
        tenant_id: tenantId,
      },
    });
  }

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
    // UpdateRoleContextDto has no tenant_id, so `data` is safe except the role
    // string, which (when provided) is validated/normalised AND ceiling-checked
    // so a bogus/over-privileged role can never be written (R7-22 + R20-05).
    const role =
      data.role !== undefined
        ? await this.grantableRole(data.role, tenantId, req.user.sub)
        : undefined;
    const res = await this.prisma.user_roles.updateMany({
      where: { id, tenant_id: tenantId },
      data: { ...data, ...(role !== undefined ? { role } : {}) },
    });
    if (res.count === 0) throw new NotFoundException('Role context not found');
    return this.prisma.user_roles.findUnique({ where: { id } });
  }

  @Delete('contexts/:id')
  @ApiOperation({ summary: 'Delete a role context' })
  @Roles(UserRole.ADMIN)
  async deleteRoleContext(
    @Request() req: AuthenticatedRequest,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    const tenantId = req.user.tenant_id;
    if (!tenantId) throw new ForbiddenException('No tenant context');
    // R30-04: revoking is ceiling-bound. Resolve the target row's role and
    // require the actor to be able to grant it, else an ADMIN could strip an
    // owner/platform_admin row. Fail closed (missing row -> NotFound).
    await assertActorCanRevokeRoleContext(
      this.prisma,
      tenantId,
      req.user.sub,
      id,
    );
    const res = await this.prisma.user_roles.deleteMany({
      where: { id, tenant_id: tenantId },
    });
    if (res.count === 0) throw new NotFoundException('Role context not found');
    return { success: true };
  }
}
