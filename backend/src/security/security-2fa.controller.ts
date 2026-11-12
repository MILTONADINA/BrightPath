import {
  Controller,
  Get,
  Post,
  Body,
  Req,
  HttpCode,
  UseGuards,
} from '@nestjs/common';
import { Request } from 'express';
import {
  ApiTags,
  ApiOperation,
  ApiBearerAuth,
  ApiUnauthorizedResponse,
  ApiForbiddenResponse,
} from '@nestjs/swagger';
import { SecurityService } from './security.service';
import { Security2faService } from './security-2fa.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { LegacyCredentialWriteGuard } from '../auth-ceremonies/legacy-credential-write.guard';
import { SkipRoles } from '../auth/skip-roles.decorator';
import { Verify2faDto } from './dto/security-extras.dto';
import { AllowWithoutMfa } from '../auth/allow-without-mfa.decorator';
import * as Mfa from '../auth/mfa-proof.decorator';
import { requireActorId } from '../common/require-actor-id';

const sub = (req: Request) =>
  requireActorId((req.user as { sub?: string })?.sub);

/**
 * Self-service two-factor convenience routes. The portal's account-security
 * pages call /security/2fa/* without a userId — these operate on the
 * authenticated caller only (derived from the JWT), so they @SkipRoles.
 * The admin-facing per-user MFA management lives on SecurityMfaController
 * under /security/mfa/:userId/*.
 */
@ApiTags('Security')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('security')
// FR-012: legacy TOTP seed/backup-code writes are denied (quarantined material).
@UseGuards(LegacyCredentialWriteGuard, SupabaseGuard, RolesGuard)
export class Security2faController {
  constructor(
    private readonly security: SecurityService,
    private readonly twoFactor: Security2faService,
  ) {}

  @AllowWithoutMfa()
  @Get('2fa/status')
  @SkipRoles()
  @ApiOperation({ summary: 'Two-factor status for the current user' })
  status(@Req() req: Request) {
    return this.twoFactor.status(sub(req));
  }

  @Mfa.FirstMfaEnrollment()
  @Post('2fa/enable')
  @HttpCode(200)
  @SkipRoles()
  @ApiOperation({ summary: 'Enable two-factor for the current user' })
  enable(@Req() req: Request) {
    return this.twoFactor.enable(sub(req));
  }

  @AllowWithoutMfa()
  @Post('2fa/verify')
  @HttpCode(200)
  @SkipRoles()
  @ApiOperation({ summary: 'Verify a two-factor code for the current user' })
  verify(@Req() req: Request, @Body() dto: Verify2faDto) {
    return this.twoFactor.verify(sub(req), dto.code, req.user);
  }

  @Mfa.RequireMfaProof()
  @Post('2fa/regenerate-backup-codes')
  @HttpCode(200)
  @SkipRoles()
  @ApiOperation({ summary: 'Regenerate backup codes for the current user' })
  regenerateBackupCodes(@Req() req: Request) {
    return this.twoFactor.regenerateBackupCodes(sub(req));
  }

  @Mfa.RequireMfaProof()
  @Post('2fa/disable')
  @HttpCode(200)
  @SkipRoles()
  @ApiOperation({ summary: 'Disable two-factor for the current user' })
  async disable(@Req() req: Request): Promise<{ success: boolean }> {
    await this.security.disableMFA(sub(req));
    return { success: true };
  }
}
