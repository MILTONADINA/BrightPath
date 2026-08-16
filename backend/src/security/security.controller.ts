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
  TerminateOtherSessionsDto,
} from './dto/security.dto';
import { AllowWithoutMfa } from '../auth/allow-without-mfa.decorator';

@ApiTags('Security')
@ApiBearerAuth('supabase-jwt')
@Controller('security')
// SameTenantUserGuard: the :userId session routes (e.g. terminate-others) act
// on the target user; the guard verifies the target profile and the services
// also clamp user_sessions.tenant_id (blocks cross-tenant forced-logout).
@UseGuards(SupabaseGuard, RolesGuard, SameTenantUserGuard)
export class SecurityController {
  constructor(private readonly securityService: SecurityService) {}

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

  // Self-service: executeTerminateSession clamps to WHERE user_id == callerSub,
  // so this only ever revokes the caller's OWN session (never another user's,
  // even for an admin). Gating it to ADMIN/PRINCIPAL/OWNER wrongly blocked every
  // other role from revoking their own device — @SkipRoles matches the sibling
  // self-service handlers below and stays IDOR-safe via the service clamp.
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

  // ROUTE ORDER MATTERS: the literal `sessions/me/*` self-service routes MUST be
  // declared BEFORE the parameterized `sessions/:userId/*` admin routes. Express
  // matches in declaration order, so if `:userId` came first, POST
  // `sessions/me/terminate-others` would resolve to the admin handler with
  // userId='me' (403 for non-admins / 404 from SameTenantUserGuard) and the
  // @SkipRoles self-service handlers below would be dead. Any NEW `:userId`
  // route must always be added AFTER these literal `me/*` routes.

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
