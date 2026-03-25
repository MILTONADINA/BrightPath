import {
  Controller,
  Get,
  Post,
  Delete,
  Body,
  Param,
  Query,
  UseGuards,
  ParseUUIDPipe,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { SecurityService } from './security.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';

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
  async terminateSession(@Param('sessionId', ParseUUIDPipe) sessionId: string) {
    return this.securityService.executeTerminateSession(sessionId);
  }

  @Post('sessions/:userId/terminate-others')
  @ApiOperation({ summary: 'Terminate all other sessions for a user' })
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.OWNER)
  async terminateOthers(
    @Param('userId', ParseUUIDPipe) userId: string,
    @Body('currentSessionId') currentSessionId: string,
  ) {
    return this.securityService.executeTerminateAllOtherSessions(
      userId,
      currentSessionId,
    );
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
  @ApiOperation({ summary: 'Get MFA status for a user' })
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.OWNER)
  async getMfaStatus(@Param('userId', ParseUUIDPipe) userId: string) {
    return this.securityService.getMFAStatus(userId);
  }

  @Post('mfa/:userId/enable')
  @ApiOperation({ summary: 'Enable MFA for a user — returns QR code and backup codes' })
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.OWNER)
  async enableMfa(
    @Param('userId', ParseUUIDPipe) userId: string,
    @Body('method') method: string,
  ) {
    // Real TOTP implementation using otplib v13 API
    const otplib = await import('otplib');
    const QRCode = await import('qrcode');

    const secret = otplib.generateSecret();
    const otpauth = otplib.generateURI({
      issuer: 'BrightPath',
      label: userId,
      secret,
    });
    const qrCode = await QRCode.toDataURL(otpauth);

    // Generate 10 backup codes
    const { randomBytes } = await import('crypto');
    const backupCodes = Array.from({ length: 10 }, () => randomBytes(4).toString('hex'));

    await this.securityService.enableMFA(userId, method || 'totp', secret);

    return {
      secret,
      qrCode,
      backupCodes,
      message: 'Scan the QR code with your authenticator app. Save backup codes securely.',
    };
  }

  @Post('mfa/:userId/verify')
  @ApiOperation({ summary: 'Verify a TOTP code for MFA' })
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.OWNER, UserRole.TEACHER, UserRole.PARENT, UserRole.STUDENT)
  async verifyMfa(
    @Param('userId', ParseUUIDPipe) userId: string,
    @Body('code') code: string,
  ) {
    const otplib = await import('otplib');
    const mfaStatus = await this.securityService.getMFAStatus(userId);

    if (!mfaStatus.enabled) {
      return { valid: false, message: 'MFA not enabled for this user' };
    }

    const secret = await this.securityService.getMFASecret(userId);
    if (!secret) {
      return { valid: false, message: 'MFA secret not found' };
    }

    const isValid = await otplib.verify({ token: code, secret });
    return { valid: isValid };
  }

  @Post('mfa/:userId/disable')
  @ApiOperation({ summary: 'Disable MFA for a user' })
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.OWNER)
  async disableMfa(@Param('userId', ParseUUIDPipe) userId: string) {
    return this.securityService.disableMFA(userId);
  }

  // Devices
  @Get('devices/:userId/trusted')
  @ApiOperation({ summary: 'Get trusted devices for a user' })
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.OWNER)
  async getTrustedDevices(@Param('userId', ParseUUIDPipe) userId: string) {
    return this.securityService.fetchTrustedDevices(userId);
  }

  // Audit Logs for Recent Activity
  @Get('audit-logs')
  @ApiOperation({ summary: 'Get recent audit logs' })
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.OWNER)
  async getAuditLogs(@Query('limit') limit?: number) {
    return this.securityService.fetchAuditLogs(limit ? Number(limit) : 5);
  }
}
