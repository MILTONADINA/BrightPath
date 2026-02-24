import {
  Controller,
  Get,
  Post,
  Delete,
  Body,
  Param,
  Query,
  UseGuards,
} from '@nestjs/common';
import { SecurityService } from './security.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';

@Controller('security')
@UseGuards(SupabaseGuard, RolesGuard)
export class SecurityController {
  constructor(private readonly securityService: SecurityService) {}

  // Sessions
  @Get('sessions/:userId')
  async getUserSessions(@Param('userId') userId: string) {
    return this.securityService.executeFetchUserSessions(userId);
  }

  @Delete('sessions/:sessionId')
  async terminateSession(@Param('sessionId') sessionId: string) {
    return this.securityService.executeTerminateSession(sessionId);
  }

  @Post('sessions/:userId/terminate-others')
  async terminateOthers(
    @Param('userId') userId: string,
    @Body('currentSessionId') currentSessionId: string,
  ) {
    return this.securityService.executeTerminateAllOtherSessions(
      userId,
      currentSessionId,
    );
  }

  // Security Events
  @Get('events/:userId')
  async getSecurityEvents(
    @Param('userId') userId: string,
    @Query('limit') limit?: number,
  ) {
    return this.securityService.fetchSecurityEvents(
      userId,
      limit ? Number(limit) : undefined,
    );
  }

  @Post('events')
  async logEvent(
    @Body()
    body: {
      tenant_id: string;
      user_id?: string;
      event_type: string;
      severity?: string;
      description: string;
      ip_address?: string;
    },
  ) {
    return this.securityService.logSecurityEvent({
      tenant_id: body.tenant_id,
      user_id: body.user_id,
      event_type: body.event_type,
      severity: body.severity ?? 'medium',
      description: body.description,
      ip_address: body.ip_address,
    });
  }

  // MFA
  @Get('mfa/:userId/status')
  async getMfaStatus(@Param('userId') userId: string) {
    return this.securityService.getMFAStatus(userId);
  }

  @Post('mfa/:userId/enable')
  async enableMfa(
    @Param('userId') userId: string,
    @Body('method') method: string,
  ) {
    // Generate mock secret for now
    const secret = 'MOCK_SECRET_' + Date.now();
    return this.securityService.enableMFA(userId, method, secret);
  }

  @Post('mfa/:userId/disable')
  async disableMfa(@Param('userId') userId: string) {
    return this.securityService.disableMFA(userId);
  }

  // Devices
  @Get('devices/:userId/trusted')
  async getTrustedDevices(@Param('userId') userId: string) {
    return this.securityService.fetchTrustedDevices(userId);
  }

  // Audit Logs for Recent Activity
  @Get('audit-logs')
  async getAuditLogs(@Query('limit') limit?: number) {
    return this.securityService.fetchAuditLogs(limit ? Number(limit) : 5);
  }
}
