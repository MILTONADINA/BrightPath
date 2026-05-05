import {
  Controller,
  Get,
  Post,
  Body,
  Param,
  UseGuards,
  ParseUUIDPipe,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { SecurityService } from './security.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { EnableMfaDto, VerifyMfaDto } from './dto/security.dto';

@ApiTags('Security')
@ApiBearerAuth('supabase-jwt')
@Controller('security')
@UseGuards(SupabaseGuard, RolesGuard)
export class SecurityMfaController {
  constructor(private readonly securityService: SecurityService) {}

  // MFA
  @Get('mfa/:userId/status')
  @ApiOperation({ summary: 'Get MFA status for a user' })
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.OWNER)
  async getMfaStatus(@Param('userId', ParseUUIDPipe) userId: string) {
    return this.securityService.getMFAStatus(userId);
  }

  @Post('mfa/:userId/enable')
  @ApiOperation({
    summary: 'Enable MFA for a user — returns QR code and backup codes',
  })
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
    const backupCodes = Array.from({ length: 10 }, () =>
      randomBytes(4).toString('hex'),
    );

    await this.securityService.enableMFA(userId, method || 'totp', secret);

    return {
      secret,
      qrCode,
      backupCodes,
      message:
        'Scan the QR code with your authenticator app. Save backup codes securely.',
    };
  }

  @Post('mfa/:userId/verify')
  @ApiOperation({ summary: 'Verify a TOTP code for MFA' })
  @Roles(
    UserRole.ADMIN,
    UserRole.PRINCIPAL,
    UserRole.OWNER,
    UserRole.TEACHER,
    UserRole.PARENT,
    UserRole.STUDENT,
  )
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
}
