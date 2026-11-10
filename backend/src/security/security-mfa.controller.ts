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
import { assertMfaSelfOrAdmin, mfaTenantId } from './security-mfa-self-scope';
import {
  EnableMfaDto,
  VerifyMfaDto,
  EnableMfaResponseDto,
  VerifyMfaResponseDto,
  RegenerateBackupCodesResponseDto,
} from './dto/security.dto';
import { AllowWithoutMfa } from '../auth/allow-without-mfa.decorator';
import { AllowDuringTenantRestriction } from '../auth/allow-during-tenant-restriction.decorator';
import * as Mfa from '../auth/mfa-proof.decorator';
import { generateTotpEnrolment } from './security-mfa-enroll.helper';
import { SkipRoles } from '../auth/skip-roles.decorator';
import { verifyMfaSession as prove } from './security-mfa-verify.helper';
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
  // NOT @AllowWithoutMfa: this route takes an arbitrary :userId and is
  // ADMIN/PRINCIPAL/OWNER-only, so it is for inspecting OTHER users' status —
  // not part of becoming compliant, and every exemption widens the surface that
  // bypasses the MFA gate. Self-service status is GET /security/2fa/status
  // (@SkipRoles + @AllowWithoutMfa), which every role can reach.
  @Get('mfa/:userId/status')
  @ApiOperation({ summary: 'Get MFA status for a user' })
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.OWNER)
  async getMfaStatus(@Param('userId', ParseUUIDPipe) userId: string) {
    return this.securityService.getMFAStatus(userId);
  }
  @Mfa.FirstMfaEnrollment()
  @Post('mfa/:userId/enable')
  @ApiOperation({ summary: 'Enable MFA — returns QR code and backup codes' })
  @ApiOkResponse({ type: EnableMfaResponseDto })
  // R62-06: self-service enrollment (assertMfaSelfOrAdmin pins a non-admin to self).
  // @SkipRoles, NOT a role list: MfaPolicyGuard 403s EVERY role under
  // require_mfa, so enrolment must be reachable by every role or the tenant's
  // nurses, librarians, bursars, wardens, HODs and lecturers are locked out of
  // the platform with no way to become compliant. Object-level authz is
  // unchanged — assertMfaSelfOrAdmin pins a non-admin caller to their OWN
  // userId and SameTenantUserGuard enforces tenancy.
  @SkipRoles()
  async enableMfa(
    @Param('userId', ParseUUIDPipe) userId: string,
    @Body() dto: EnableMfaDto,
    @Req() req: Request,
  ): Promise<EnableMfaResponseDto> {
    await assertMfaSelfOrAdmin(this.prisma, req, userId);
    const tenant = mfaTenantId(req);
    const { secret, qrCode } = await generateTotpEnrolment(userId);
    await this.securityService.enableMFA(userId, dto.method || 'totp', secret);

    // Persist 10 single-use recovery codes (hashed) so losing the authenticator
    // is recoverable. Plaintext is returned ONCE here and never stored.
    const backupCodes = await this.backupCodes.regenerate(userId, tenant);

    return {
      secret,
      qrCode,
      backupCodes,
      message:
        'Scan the QR code with your authenticator app. Save these backup ' +
        'codes securely — they are shown only once and each can be used once.',
    };
  }

  @AllowWithoutMfa()
  @AllowDuringTenantRestriction()
  @Post('mfa/:userId/verify')
  @ApiOperation({ summary: 'Verify an MFA code (TOTP or recovery code)' })
  @ApiOkResponse({ type: VerifyMfaResponseDto })
  // Low-tier roles self-service their OWN MFA only (assertMfaSelfOrAdmin).
  // @SkipRoles, NOT a role list: MfaPolicyGuard 403s EVERY role under
  // require_mfa, so enrolment must be reachable by every role or the tenant's
  // nurses, librarians, bursars, wardens, HODs and lecturers are locked out of
  // the platform with no way to become compliant. Object-level authz is
  // unchanged — assertMfaSelfOrAdmin pins a non-admin caller to their OWN
  // userId and SameTenantUserGuard enforces tenancy.
  @SkipRoles()
  async verifyMfa(
    @Param('userId', ParseUUIDPipe) userId: string,
    @Body() dto: VerifyMfaDto,
    @Req() req?: Request,
  ): Promise<VerifyMfaResponseDto> {
    await assertMfaSelfOrAdmin(this.prisma, req, userId);
    return prove(this.backupCodes, this.prisma, userId, dto.code, req?.user);
  }
  @Mfa.RequireMfaProof()
  @Post('mfa/:userId/backup-codes/regenerate')
  @ApiOperation({ summary: 'Regenerate MFA backup codes (single-use)' })
  @ApiOkResponse({ type: RegenerateBackupCodesResponseDto })
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.OWNER)
  async regenerateBackupCodes(
    @Param('userId', ParseUUIDPipe) userId: string,
    @Req() req: Request,
  ): Promise<RegenerateBackupCodesResponseDto> {
    await assertMfaSelfOrAdmin(this.prisma, req, userId);
    const tenant = mfaTenantId(req);
    const backupCodes = await this.backupCodes.regenerate(userId, tenant);
    return {
      backupCodes,
      message:
        'New backup codes generated. All previous codes are now invalid. ' +
        'Save these securely — each can be used once and they are shown only once.',
    };
  }

  @Mfa.RequireMfaProof()
  @Post('mfa/:userId/disable')
  @ApiOperation({ summary: 'Disable MFA for a user' })
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.OWNER)
  async disableMfa(
    @Param('userId', ParseUUIDPipe) userId: string,
    @Req() req: Request,
  ) {
    await assertMfaSelfOrAdmin(this.prisma, req, userId);
    return this.securityService.disableMFA(userId);
  }
}
