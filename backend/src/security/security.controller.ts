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
import { Roles, UserRole } from '../auth/roles.decorator';
import { SkipRoles } from '../auth/skip-roles.decorator';
import {
  TerminateOtherSessionsDto,
  LogSecurityEventDto,
} from './dto/security.dto';

@ApiTags('Security')
@ApiBearerAuth('supabase-jwt')
@Controller('security')
@UseGuards(SupabaseGuard, RolesGuard)
export class SecurityController {
  constructor(private readonly securityService: SecurityService) {}

  // Sessions
  @Get('sessions/:userId')
  @ApiOperation({ summary: 'Get active sessions for a user' })
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.OWNER)
  async getUserSessions(@Param('userId', ParseUUIDPipe) userId: string) {
    return this.securityService.executeFetchUserSessions(userId);
  }

  @Delete('sessions/:sessionId')
  @ApiOperation({ summary: 'Terminate a specific session' })
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.OWNER)
  async terminateSession(
    @Param('sessionId', ParseUUIDPipe) sessionId: string,
    @Req() req: Request,
  ) {
    const userId = (req.user as { sub?: string })?.sub ?? '';
    return this.securityService.executeTerminateSession(sessionId, userId);
  }

  @Post('sessions/:userId/terminate-others')
  @ApiOperation({ summary: 'Terminate all other sessions for a user' })
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.OWNER)
  async terminateOthers(
    @Param('userId', ParseUUIDPipe) userId: string,
    @Body() dto: TerminateOtherSessionsDto,
  ) {
    return this.securityService.executeTerminateAllOtherSessions(
      userId,
      dto.currentSessionId,
    );
  }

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
  @ApiOperation({
    summary: 'Terminate all sessions for the current user (self-service)',
  })
  @ApiResponse({ status: 201, description: 'All sessions terminated' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  async terminateAllMySessions(@Req() req: Request) {
    const userId = (req.user as { sub?: string })?.sub ?? '';
    return this.securityService.terminateAllSessions(userId);
  }

  // Security Events
  @Get('events/:userId')
  @ApiOperation({ summary: 'Get security events for a user' })
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.OWNER)
  async getSecurityEvents(
    @Param('userId', ParseUUIDPipe) userId: string,
    @Query('limit') limit?: number,
  ) {
    return this.securityService.fetchSecurityEvents(
      userId,
      limit ? Number(limit) : undefined,
    );
  }

  @Post('events')
  @ApiOperation({ summary: 'Log a security event' })
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.OWNER)
  async logEvent(@Body() dto: LogSecurityEventDto) {
    return this.securityService.logSecurityEvent({
      tenant_id: dto.tenant_id,
      user_id: dto.user_id,
      event_type: dto.event_type,
      severity: dto.severity ?? 'medium',
      description: dto.description,
      ip_address: dto.ip_address,
    });
  }

  // Audit Logs for Recent Activity
  @Get('audit-logs')
  @ApiOperation({ summary: 'Get recent audit logs' })
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.OWNER)
  async getAuditLogs(@Query('limit') limit?: number) {
    return this.securityService.fetchAuditLogs(limit ? Number(limit) : 5);
  }
}
