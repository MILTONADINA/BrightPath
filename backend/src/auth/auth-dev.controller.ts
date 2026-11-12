import {
  Controller,
  Post,
  Body,
  UseGuards,
  Request,
  Logger,
  BadRequestException,
  ForbiddenException,
  InternalServerErrorException,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { SkipSubscription } from '../common/decorators/skip-subscription.decorator';
import { SupabaseGuard } from './supabase.guard';
import { APP_ROLES, normalizeRole } from './app-roles';
import { PrismaService } from '../prisma/prisma.service';
import { DevAssignRoleDto } from './dto/auth.dto';
import { ApiDtoErrorsDevAssignRoleResponseDto } from './dto/auth-common-response.dto';
import { ProjectedResponse } from '../common/validation/response-projection';
import { isExplicitDevelopmentOrTest } from '../common/runtime-environment';
import { requireTenantId } from '../common/require-tenant-id';

interface AuthenticatedRequest extends Request {
  user: { sub: string; tenant_id?: string };
}

@ApiTags('Auth')
@ApiBearerAuth('supabase-jwt')
@Controller('auth')
@SkipSubscription()
@UseGuards(SupabaseGuard)
export class AuthDevController {
  private readonly logger = new Logger(AuthDevController.name);
  constructor(private readonly prisma: PrismaService) {}

  @Post('dev/assign-role')
  @ApiOperation({ summary: '[DEV] Self-assign a role' })
  @ProjectedResponse(ApiDtoErrorsDevAssignRoleResponseDto, { created: true })
  async devAssignRole(
    @Request() req: AuthenticatedRequest,
    @Body() data: DevAssignRoleDto,
  ) {
    const env = process.env.NODE_ENV;
    if (!isExplicitDevelopmentOrTest(env)) {
      // SG-29/BDB-12/F-035: env-gate refusal must be a 403, not 200+success:false.
      throw new ForbiddenException(
        'Not available outside development/test environments',
      );
    }
    const userId = req.user.sub;
    // INV-TENANCY-012: a tenantless caller is refused, never written as a NULL-tenant
    // role row (a global grant). requireTenantId throws 403 when the claim is absent.
    const tenantId = requireTenantId(req.user.tenant_id);
    const requestedRole = data.role || APP_ROLES.ADMIN;
    const role = normalizeRole(requestedRole);
    if (!role) {
      throw new BadRequestException(
        `Invalid role: ${requestedRole}. Must be a valid UserRole value.`,
      );
    }
    // Compare the canonical role: raw case/whitespace and the SUPER_ADMIN alias
    // otherwise bypass this denylist and RolesGuard later restores the privilege.
    const BLOCKED_DEV_ROLES: string[] = [
      APP_ROLES.PLATFORM_ADMIN,
      APP_ROLES.VENDOR,
    ];
    if (BLOCKED_DEV_ROLES.includes(role)) {
      throw new BadRequestException(
        `Role '${role}' cannot be self-assigned even in dev.`,
      );
    }
    try {
      const existing = await this.prisma.$queryRaw<Array<{ role: string }>>`
        SELECT role FROM user_roles WHERE user_id = ${userId}
      `;
      if (existing.length > 0) {
        return {
          success: true,
          roles: existing.map((r) => r.role),
          message: 'Role already assigned',
        };
      }
      // No unique index matches (user_id, role) in the live DB — a bare INSERT
      // is correct here since the existing.length===0 guard above already
      // prevents a duplicate self-assign (the only path reaching this line).
      await this.prisma.$executeRaw`
        INSERT INTO user_roles (user_id, role, tenant_id)
        VALUES (${userId}, ${role}, ${tenantId})
      `;
      this.logger.warn(
        `[DEV] Role assigned: userId=${userId}, role=${role}, env=${env}`,
      );
      // audit_logs.tenant_id is NOT NULL (migration 20260324000001) — skip the
      // audit write when no tenant context rather than fail a NULL/uuid cast.
      if (tenantId) {
        try {
          await this.prisma.$executeRaw`
            INSERT INTO audit_logs (user_id, action, resource_type, changes, status, tenant_id, created_at)
            VALUES (${userId}::uuid, 'dev.assign_role', 'user_role', ${JSON.stringify({ role, env, tenant_id: tenantId })}::jsonb, 'success', ${tenantId}::uuid, NOW())
          `;
        } catch {
          /* Non-blocking */
        }
      }
      return {
        success: true,
        roles: [role],
        message: `Assigned role: ${role}`,
      };
    } catch (error) {
      // SG-29/BDB-12/F-035: a failed role write is a genuine 500 — log the
      // detail server-side instead of leaking String(error) to the client.
      this.logger.error(
        'devAssignRole failed',
        (error as Error)?.message || error,
      );
      throw new InternalServerErrorException('Failed to assign role');
    }
  }
}
