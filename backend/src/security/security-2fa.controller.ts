import { Controller, Post, Req, HttpCode, UseGuards } from '@nestjs/common';
import { Request } from 'express';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { SecurityService } from './security.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { SkipRoles } from '../auth/skip-roles.decorator';

const sub = (req: Request) => (req.user as { sub?: string })?.sub ?? '';

/**
 * Self-service two-factor convenience routes. The portal's account-security
 * pages call /security/2fa/* without a userId — these operate on the
 * authenticated caller only (derived from the JWT), so they @SkipRoles.
 * The admin-facing per-user MFA management lives on SecurityMfaController
 * under /security/mfa/:userId/*.
 */
@ApiTags('Security')
@ApiBearerAuth('supabase-jwt')
@Controller('security')
@UseGuards(SupabaseGuard, RolesGuard)
export class Security2faController {
  constructor(private readonly security: SecurityService) {}

  @Post('2fa/disable')
  @HttpCode(200)
  @SkipRoles()
  @ApiOperation({ summary: 'Disable two-factor for the current user' })
  async disable(@Req() req: Request): Promise<{ success: boolean }> {
    await this.security.disableMFA(sub(req));
    return { success: true };
  }
}
