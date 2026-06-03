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
 * AuthController — permissions, roles list, session settings.
 *
 * Dev role assignment  → AuthDevController          (auth-dev.controller.ts)
 * Identity & username  → AuthIdentityController     (auth-identity.controller.ts)
 * Username ops         → AuthUsernameController     (auth-username.controller.ts)
 * Impersonation        → AuthImpersonationController(auth-impersonation.controller.ts)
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
    const userId = data.userId || req.user.sub;
    try {
      const roles = await this.prisma.$queryRaw<Array<{ role: string }>>`
        SELECT role FROM user_roles WHERE user_id = ${userId}
      `;
      const userRoles = roles.map((r) => r.role);
      const adminRoles = [
        'platform_admin',
        'super_admin',
        'admin',
        'owner',
        'principal',
      ];
      const teacherRoles = ['teacher', 'hod'];
      const isAdmin = userRoles.some((r) => adminRoles.includes(r || ''));
      const isTeacher = userRoles.some((r) => teacherRoles.includes(r || ''));
      let allowed = false;
      if (isAdmin) {
        allowed = true;
      } else if (isTeacher) {
        const teacherActions = ['read', 'create', 'update'];
        const teacherResources = ['grades', 'attendance', 'assessments'];
        allowed =
          teacherActions.some((a) => data.action.includes(a)) &&
          teacherResources.some((r) => data.action.includes(r));
      }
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
  @ApiOperation({ summary: 'Get current user roles' })
  async getCurrentUserRoles(@Request() req: AuthenticatedRequest) {
    try {
      const userId = req.user.sub;
      const roles = await this.prisma.$queryRaw<Array<{ role: string }>>`
        SELECT role FROM user_roles WHERE user_id = ${userId}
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
      this.logger.error(
        'updateSessionSettings tenant check failed',
        (error as Error)?.message || error,
      );
      return { success: false, error: 'Failed to validate tenant' };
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
      this.logger.error(
        'updateSessionSettings failed',
        (error as Error)?.message || error,
      );
      return { success: false, error: 'Failed to update session settings' };
    }
  }
}
