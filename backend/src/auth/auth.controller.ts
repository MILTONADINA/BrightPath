import {
  Controller,
  Get,
  Post,
  Patch,
  Body,
  UseGuards,
  Request,
  Logger,
  ForbiddenException,
  InternalServerErrorException,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { SkipSubscription } from '../common/decorators/skip-subscription.decorator';
import { SupabaseGuard } from './supabase.guard';
import { PrismaService } from '../prisma/prisma.service';
import { SecurityService } from '../security/security.service';
import { CheckPermissionDto, UpdateSessionSettingsDto } from './dto/auth.dto';

interface AuthenticatedRequest extends Request {
  user: { sub: string; tenant_id?: string };
}

/**
 * AuthController — permissions, roles list, session settings. Dev role
 * assignment, identity/username ops and impersonation live in the sibling
 * auth-*.controller.ts files.
 */
@ApiTags('Auth')
@ApiBearerAuth('supabase-jwt')
@Controller('auth')
@SkipSubscription()
@UseGuards(SupabaseGuard)
export class AuthController {
  private readonly logger = new Logger(AuthController.name);
  constructor(
    private readonly prisma: PrismaService,
    private readonly securityService: SecurityService,
  ) {}

  @Post('permissions/check')
  @ApiOperation({ summary: 'Check user permission' })
  async checkPermission(
    @Request() req: AuthenticatedRequest,
    @Body() data: CheckPermissionDto,
  ) {
    const callerId = req.user.sub;
    const tenantId = req.user.tenant_id || null;
    // prettier-ignore
    const adminRoles = ['platform_admin', 'super_admin', 'admin', 'owner', 'principal'];
    const teacherRoles = ['teacher', 'hod'];
    try {
      // Resolve the caller's own tenant-scoped roles first.
      const callerRows = await this.prisma.$queryRaw<Array<{ role: string }>>`
        SELECT role FROM user_roles WHERE user_id = ${callerId}::uuid
          AND (tenant_id = ${tenantId}::uuid OR tenant_id IS NULL)
      `;
      const callerIsAdmin = callerRows.some((r) => adminRoles.includes(r.role));
      // Only an admin may evaluate another user (no cross-tenant disclosure).
      const target =
        data.userId !== callerId && callerIsAdmin ? data.userId : '';
      let userRoles = callerRows.map((r) => r.role);
      if (target && tenantId) {
        const targetRows = await this.prisma.$queryRaw<Array<{ role: string }>>`
          SELECT role FROM user_roles
          WHERE user_id = ${target}::uuid AND tenant_id = ${tenantId}::uuid
        `;
        userRoles = targetRows.map((r) => r.role);
      }
      const isAdmin = userRoles.some((r) => adminRoles.includes(r || ''));
      const isTeacher = userRoles.some((r) => teacherRoles.includes(r || ''));
      const teacherActions = ['read', 'create', 'update'];
      const teacherResources = ['grades', 'attendance', 'assessments'];
      const allowed =
        isAdmin ||
        (isTeacher &&
          teacherActions.some((a) => data.action.includes(a)) &&
          teacherResources.some((r) => data.action.includes(r)));
      return { allowed, roles: userRoles };
    } catch (error) {
      this.logger.error(
        'checkPermission failed',
        (error as Error)?.message || error,
      );
      return { allowed: false, roles: [] };
    }
  }
  @Get('roles')
  @ApiOperation({ summary: 'Get the current user roles' })
  async getCurrentUserRoles(@Request() req: AuthenticatedRequest) {
    try {
      const userId = req.user.sub;
      const tenantId = req.user.tenant_id || null;
      // Tenant-scoped (plus tenant-global) rows only — no cross-tenant roles.
      const roles = await this.prisma.$queryRaw<Array<{ role: string }>>`
        SELECT role FROM user_roles
        WHERE user_id = ${userId}
          AND (tenant_id = ${tenantId}::uuid OR tenant_id IS NULL)
      `;
      return { roles: roles.map((r) => r.role) };
    } catch (error) {
      this.logger.error(
        'getCurrentUserRoles failed',
        (error as Error)?.message || error,
      );
      return { roles: [] };
    }
  }
  @Patch('session-settings')
  @ApiOperation({ summary: 'Update session settings for tenant' })
  async updateSessionSettings(
    @Request() req: AuthenticatedRequest,
    @Body() data: UpdateSessionSettingsDto,
  ) {
    const userId = req.user.sub;
    const tenantId = req.user.tenant_id || '';
    try {
      const profile = await this.prisma.profiles.findUnique({
        where: { id: userId },
        select: { tenant_id: true },
      });
      if (!profile || profile.tenant_id !== tenantId) {
        throw new ForbiddenException(
          'Tenant mismatch: cannot update session settings for a different tenant',
        );
      }
    } catch (error) {
      if (error instanceof ForbiddenException) throw error;
      // SG-29/BDB-12/F-035: a failed tenant lookup is a genuine 500.
      this.logger.error(
        'updateSessionSettings tenant check failed',
        (error as Error)?.message || error,
      );
      throw new InternalServerErrorException('Failed to validate tenant');
    }
    try {
      await this.prisma.$executeRaw`
        INSERT INTO tenant_settings (tenant_id, key, value, updated_at)
        VALUES (${tenantId}, 'session_settings', ${JSON.stringify(data)}::jsonb, NOW())
        ON CONFLICT (tenant_id, key)
        DO UPDATE SET value = ${JSON.stringify(data)}::jsonb, updated_at = NOW()
      `;
      return { success: true, settings: data };
    } catch (error) {
      // SG-29/BDB-12/F-035: a failed settings write is a genuine 500.
      this.logger.error(
        'updateSessionSettings failed',
        (error as Error)?.message || error,
      );
      throw new InternalServerErrorException(
        'Failed to update session settings',
      );
    }
  }
}
