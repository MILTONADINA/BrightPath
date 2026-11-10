import {
  Controller,
  Get,
  Post,
  Delete,
  Body,
  Param,
  Query,
  UseGuards,
  Req,
  ParseUUIDPipe,
} from '@nestjs/common';
import { Request } from 'express';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
  ApiUnauthorizedResponse,
  ApiForbiddenResponse,
} from '@nestjs/swagger';
import { SecurityService } from './security.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { SameTenantUserGuard } from './same-tenant-user.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { SkipRoles } from '../auth/skip-roles.decorator';
import { AllowPasswordChange } from '../auth/allow-password-change.decorator';
import {
  SessionPageQueryDto,
  SessionPageResponseDto,
  SessionWithDetailsDto,
  TerminateOtherSessionsDto,
} from './dto/security.dto';
import { AllowWithoutMfa } from '../auth/allow-without-mfa.decorator';
import { AllowDuringTenantRestriction } from '../auth/allow-during-tenant-restriction.decorator';
import { SecuritySettingsService } from './security-settings.service';
import { requireTenantId } from '../common/require-tenant-id';
import { requireActorId } from '../common/require-actor-id';
const sub = (r: Request) => requireActorId((r.user as { sub?: string })?.sub);
@ApiTags('Security')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('security')
// SameTenantUserGuard verifies profiles; services also clamp session tenants.
@UseGuards(SupabaseGuard, RolesGuard, SameTenantUserGuard)
export class SecurityController {
  constructor(
    private readonly securityService: SecurityService,
    private readonly settings: SecuritySettingsService,
  ) {}
  // Keep this literal before :userId so "me" never reaches ParseUUIDPipe.
  @Get('sessions/me')
  @SkipRoles()
  @ApiOperation({ summary: 'Get your own detailed active sessions' })
  @ApiResponse({ status: 200, type: SessionWithDetailsDto, isArray: true })
  getMySessionDetails(@Req() req: Request) {
    return this.settings.getSessionDetails(
      sub(req),
      requireTenantId(req.user?.tenant_id),
      (req.user as { sessionId?: string | null })?.sessionId ?? null,
      { tenantWide: true, organizationIds: [] },
    );
  }
  @Get('sessions/:userId')
  @ApiOperation({ summary: 'Get active sessions for a user' })
  @ApiResponse({ status: 200, type: SessionPageResponseDto })
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.OWNER)
  async getUserSessions(
    @Req() req: Request,
    @Param('userId', ParseUUIDPipe) userId: string,
    @Query() query: SessionPageQueryDto,
  ) {
    return this.securityService.executeFetchUserSessions(
      userId,
      requireTenantId(req.user?.tenant_id),
      query,
    );
  }

  // Self-service remains IDOR-safe because the service clamps the session to
  // the caller's JWT subject, even for an administrator.
  @Delete('sessions/:sessionId')
  @SkipRoles()
  @ApiOperation({
    summary: 'Terminate one of your own sessions (self-service)',
  })
  async terminateSession(
    @Param('sessionId', ParseUUIDPipe) sessionId: string,
    @Req() req: Request,
  ) {
    return this.securityService.executeTerminateSession(sessionId, sub(req));
  }

  // POST literals are distinct from the GET parameter route above; keep each
  // literal before any same-method parameter route introduced in the future.

  /**
   * Self-service: terminate all OTHER sessions for the current user.
   * Any authenticated user can log out their own devices — no admin role required.
   */
  @Post('sessions/me/terminate-others')
  @SkipRoles()
  @ApiOperation({
    summary: 'Terminate all other sessions for the current user (self-service)',
  })
  @ApiResponse({ status: 201, description: 'Other sessions terminated' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  async terminateMyOtherSessions(
    @Req() req: Request,
    @Body() dto: TerminateOtherSessionsDto,
  ) {
    return this.securityService.executeTerminateAllOtherSessions(
      sub(req),
      dto.currentSessionId,
    );
  }

  /**
   * Self-service: terminate ALL sessions for the current user (full logout).
   * Any authenticated user can log out all their devices.
   */
  @Post('sessions/me/terminate-all')
  @SkipRoles()
  @AllowPasswordChange() // logout must stay reachable under forced password change
  @AllowWithoutMfa() // ...and under an MFA block — a user must always be able to sign out
  @AllowDuringTenantRestriction() // FR-023: sign-out stays open while the tenant is restricted
  @ApiOperation({
    summary: 'Terminate all sessions for the current user (self-service)',
  })
  @ApiResponse({ status: 201, description: 'All sessions terminated' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  async terminateAllMySessions(@Req() req: Request) {
    return this.securityService.terminateAllSessions(sub(req));
  }

  @Post('sessions/:userId/terminate-others')
  @ApiOperation({ summary: 'Terminate all other sessions for a user' })
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.OWNER)
  async terminateOthers(
    @Req() req: Request,
    @Param('userId', ParseUUIDPipe) userId: string,
    @Body() dto: TerminateOtherSessionsDto,
  ) {
    return this.securityService.executeTerminateAllOtherSessionsForTenant(
      userId,
      dto.currentSessionId,
      requireTenantId(req.user?.tenant_id),
    );
  }
}
