import { ApiForbiddenResponse, ApiUnauthorizedResponse } from '@nestjs/swagger';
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
import { ApiDtoErrorsSessionSettingsResponseDto } from './dto/api-dto-errors-session-settings-response.dto';
import { ProjectedResponse } from '../common/validation/response-projection';
import { upsertSessionSettings } from './auth-session-settings.util';
import type { Request as ExpressRequest } from 'express';
import { recordSuccessfulLogin } from './session-tracking.helper';
import { AllowWithoutMfa } from './allow-without-mfa.decorator';
import {
  assertTenantWideOrganizationScope,
  type ActorOrganizationScope,
} from '../common/organization-scope.helper';
import { requireTenantId } from '../common/require-tenant-id';
import { requireActorId } from '../common/require-actor-id';
interface AuthenticatedRequest extends Request {
  user: {
    sub: string;
    tenant_id?: string | null;
    /** Supabase session_id claim + token expiry, for device-session tracking. */
    sessionId?: string | null;
    exp?: number;
  };
  organizationScope?: ActorOrganizationScope;
}
/**
 * The client address Express derived under `trust proxy` (app-setup.ts), else
 * the socket peer. Never a raw X-Forwarded-For / X-Real-IP value: the leftmost
 * hop is whatever the client typed, so it cannot identify a login (INV-SEC-051).
 */
function clientIp(req: ExpressRequest): string {
  return req.ip || req.socket?.remoteAddress || 'unknown';
}
@ApiTags('Auth')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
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
   * @AllowWithoutMfa: this hook runs immediately after password sign-in, before
   * a mandatory-MFA user can complete the session-bound challenge.
   */
  @Post('session/login')
  @AllowWithoutMfa()
  @SkipRoles()
  @HttpCode(204)
  @ApiOperation({ summary: 'Record a successful login for the current user' })
  async recordLogin(@Request() req: AuthenticatedRequest): Promise<void> {
    const ip = clientIp(req as unknown as ExpressRequest);
    await recordSuccessfulLogin(
      { prisma: this.prisma, logger: this.logger, security: this.security },
      {
        userId: requireActorId(req.user?.sub),
        // Self-service login tracking also serves tenantless global actors.
        tenantId: req.user.tenant_id ?? undefined,
        ip,
        userAgent:
          (req as unknown as ExpressRequest).headers['user-agent'] ?? null,
        sessionId: req.user.sessionId,
        exp: req.user.exp,
      },
    );
  }
  @Patch('session-settings')
  // HIGH RBAC fix: writes the TENANT-WIDE session policy → admin-gated (was
  // un-gated; any STUDENT/PARENT could change it). Mirrors org-config R121.
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.OWNER)
  @ApiOperation({ summary: 'Update session settings for tenant' })
  @ProjectedResponse(ApiDtoErrorsSessionSettingsResponseDto)
  async updateSessionSettings(
    @Request() req: AuthenticatedRequest,
    @Body() data: UpdateSessionSettingsDto,
  ) {
    const userId = requireActorId(req.user?.sub);
    const tenantId = requireTenantId(req.user.tenant_id);
    assertTenantWideOrganizationScope(req.organizationScope);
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
      await upsertSessionSettings(this.prisma, tenantId, data);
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
