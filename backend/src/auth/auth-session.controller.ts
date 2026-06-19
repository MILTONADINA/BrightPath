import {
  Controller,
  Patch,
  Post,
  HttpCode,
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
import { RolesGuard } from './roles.guard';
import { Roles, UserRole } from './roles.decorator';
import { SkipRoles } from './skip-roles.decorator';
import { PrismaService } from '../prisma/prisma.service';
import { SecurityService } from '../security/security.service';
import { UpdateSessionSettingsDto } from './dto/auth.dto';
import type { Request as ExpressRequest } from 'express';

interface AuthenticatedRequest extends Request {
  user: { sub: string; tenant_id?: string };
}

/** First non-empty client IP from x-forwarded-for / x-real-ip, else socket. */
function clientIp(req: ExpressRequest): string {
  const fwd = req.headers['x-forwarded-for'];
  const first = Array.isArray(fwd) ? fwd[0] : fwd?.split(',')[0];
  const real = req.headers['x-real-ip'];
  return (
    first?.trim() ||
    (Array.isArray(real) ? real[0] : real)?.trim() ||
    req.socket?.remoteAddress ||
    'unknown'
  );
}

/**
 * Session-settings write, split from AuthController to keep that file under the
 * backend controller line limit (audit F-034). Same @Controller('auth') prefix
 * + guards, so the PATCH /auth/session-settings route is unchanged.
 */
@ApiTags('Auth')
@ApiBearerAuth('supabase-jwt')
@Controller('auth')
@SkipSubscription()
@UseGuards(SupabaseGuard, RolesGuard)
export class AuthSessionController {
  private readonly logger = new Logger(AuthSessionController.name);
  constructor(
    private readonly prisma: PrismaService,
    private readonly security: SecurityService,
  ) {}

  /**
   * Self-service login audit hook (F-… observability): the portal calls this
   * once right after a successful Supabase sign-in. Unlike POST /security/events
   * and POST /security/login-attempts (both admin-gated), every authenticated
   * user may record their own login, so the lockout window is anchored and the
   * SG-2 'auth' critical action is captured for ALL roles — not just admins.
   *
   * user_id/tenant_id come ONLY from the validated JWT (never the body), so a
   * caller cannot forge an audit row for another user. Best-effort: a logging
   * failure is swallowed so it never blocks the user from proceeding.
   *
   * @SkipRoles: every role records its OWN login, so it must bypass the now
   * fail-closed controller-level RolesGuard.
   */
  @Post('session/login')
  @SkipRoles()
  @HttpCode(204)
  @ApiOperation({ summary: 'Record a successful login for the current user' })
  async recordLogin(@Request() req: AuthenticatedRequest): Promise<void> {
    const userId = req.user.sub;
    const tenantId = req.user.tenant_id || '';
    const ip = clientIp(req as unknown as ExpressRequest);
    // login_attempts row — anchors the failed-login lockout window and gives the
    // security console a row for this successful login.
    await this.security.recordLoginAttempt(userId, ip, true);
    // security_audit_events 'auth' critical-action row (SG-2). Swallow any error
    // so a logging hiccup never blocks the session.
    try {
      await this.security.logSecurityEvent({
        tenant_id: tenantId,
        user_id: userId,
        event_type: 'login_success',
        severity: 'low',
        description: 'User logged in successfully',
        ip_address: ip,
      });
    } catch (error) {
      this.logger.warn(
        `recordLogin audit event failed for ${userId}: ${error instanceof Error ? error.message : String(error)}`,
      );
    }
  }

  @Patch('session-settings')
  // HIGH RBAC fix: writes the TENANT-WIDE session policy → admin-gated (was
  // un-gated; any STUDENT/PARENT could change it). Mirrors org-config R121.
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.OWNER)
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
