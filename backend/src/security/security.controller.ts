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
import { ApiTags, ApiOperation, ApiResponse, ApiBearerAuth } from '@nestjs/swagger';
import { SecurityService } from './security.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { SkipRoles } from '../auth/skip-roles.decorator';
import {
  TerminateOtherSessionsDto,
  LogSecurityEventDto,
  EnableMfaDto,
  VerifyMfaDto,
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
  @ApiOperation({ summary: 'Terminate all other sessions for the current user (self-service)' })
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
  @ApiOperation({ summary: 'Terminate all sessions for the current user (self-service)' })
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
    @Body() dto: EnableMfaDto,
  ) {
    const method = dto.method;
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
    @Body() dto: VerifyMfaDto,
  ) {
    const code = dto.code;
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
