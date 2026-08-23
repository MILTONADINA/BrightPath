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
import { SecuritySettingsService } from './security-settings.service';

@ApiTags('Security')
@ApiBearerAuth('supabase-jwt')
@Controller('security')
// SameTenantUserGuard verifies target profiles; services also clamp
// user_sessions.tenant_id, blocking cross-tenant forced logout.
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
    const userId = (req.user as { sub?: string })?.sub ?? '';
    return this.settings.getSessionDetails(
      userId,
      req.user?.tenant_id ?? '',
      (req.user as { sessionId?: string | null })?.sessionId ?? null,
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
      req.user?.tenant_id ?? '',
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
    const userId = (req.user as { sub?: string })?.sub ?? '';
    return this.securityService.executeTerminateSession(sessionId, userId);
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
    const userId = (req.user as { sub?: string })?.sub ?? '';
    return this.securityService.executeTerminateAllOtherSessions(
      userId,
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
  @ApiOperation({
    summary: 'Terminate all sessions for the current user (self-service)',
  })
  @ApiResponse({ status: 201, description: 'All sessions terminated' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  async terminateAllMySessions(@Req() req: Request) {
    const userId = (req.user as { sub?: string })?.sub ?? '';
    return this.securityService.terminateAllSessions(userId);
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
      req.user?.tenant_id ?? '',
    );
  }
}
