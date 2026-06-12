import {
  Controller,
  Get,
  Post,
  Body,
  Param,
  Req,
  UseGuards,
  ParseUUIDPipe,
  Optional,
} from '@nestjs/common';
import { Request } from 'express';
import {
  ApiTags,
  ApiOperation,
  ApiBearerAuth,
  ApiOkResponse,
} from '@nestjs/swagger';
import { SecurityService } from './security.service';
import { SecurityMfaBackupCodesService } from './security-mfa-backup-codes.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { SameTenantUserGuard } from './same-tenant-user.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { PrismaService } from '../prisma/prisma.service';
import { assertMfaSelfOrAdmin } from './security-mfa-self-scope';
import {
  EnableMfaDto,
  VerifyMfaDto,
  EnableMfaResponseDto,
  VerifyMfaResponseDto,
  RegenerateBackupCodesResponseDto,
} from './dto/security.dto';

@ApiTags('Security')
@ApiBearerAuth('supabase-jwt')
@Controller('security')
// SameTenantUserGuard blocks cross-tenant MFA takeover: every route is keyed by
// :userId and the MFA/device tables have no tenant_id (see the guard).
@UseGuards(SupabaseGuard, RolesGuard, SameTenantUserGuard)
export class SecurityMfaController {
  constructor(
    private readonly securityService: SecurityService,
    private readonly backupCodes: SecurityMfaBackupCodesService,
    @Optional() private readonly prisma?: PrismaService,
  ) {}

  // MFA
  @Get('mfa/:userId/status')
  @ApiOperation({ summary: 'Get MFA status for a user' })
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.OWNER)
  async getMfaStatus(@Param('userId', ParseUUIDPipe) userId: string) {
    return this.securityService.getMFAStatus(userId);
  }

  @Post('mfa/:userId/enable')
  @ApiOperation({ summary: 'Enable MFA — returns QR code and backup codes' })
  @ApiOkResponse({ type: EnableMfaResponseDto })
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.OWNER)
  async enableMfa(
    @Param('userId', ParseUUIDPipe) userId: string,
    @Body() dto: EnableMfaDto,
    @Req() req: Request,
  ): Promise<EnableMfaResponseDto> {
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

    await this.securityService.enableMFA(userId, method || 'totp', secret);

    // Persist 10 single-use recovery codes (hashed) so losing the authenticator
    // is recoverable. Plaintext is returned ONCE here and never stored.
    const tenantId = (req.user as { tenant_id?: string })?.tenant_id;
    const backupCodes = await this.backupCodes.regenerate(userId, tenantId);

    return {
      secret,
      qrCode,
      backupCodes,
      message:
        'Scan the QR code with your authenticator app. Save these backup ' +
        'codes securely — they are shown only once and each can be used once.',
    };
  }

  @Post('mfa/:userId/verify')
  @ApiOperation({ summary: 'Verify an MFA code (TOTP or recovery code)' })
  @ApiOkResponse({ type: VerifyMfaResponseDto })
  // Low-tier roles self-service their OWN MFA only (assertMfaSelfOrAdmin).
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
    @Req() req?: Request,
  ): Promise<VerifyMfaResponseDto> {
    await assertMfaSelfOrAdmin(this.prisma, req, userId);
    return this.backupCodes.verifyMfa(userId, dto.code);
  }

  @Post('mfa/:userId/backup-codes/regenerate')
  @ApiOperation({ summary: 'Regenerate MFA backup codes (single-use)' })
  @ApiOkResponse({ type: RegenerateBackupCodesResponseDto })
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.OWNER)
  async regenerateBackupCodes(
    @Param('userId', ParseUUIDPipe) userId: string,
    @Req() req: Request,
  ): Promise<RegenerateBackupCodesResponseDto> {
    const tenantId = (req.user as { tenant_id?: string })?.tenant_id;
    const backupCodes = await this.backupCodes.regenerate(userId, tenantId);
    return {
      backupCodes,
      message:
        'New backup codes generated. All previous codes are now invalid. ' +
        'Save these securely — each can be used once and they are shown only once.',
    };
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
