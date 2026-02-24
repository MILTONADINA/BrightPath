import { Controller, Post, Body, UseGuards, Request } from '@nestjs/common';
import { OnboardingService } from './onboarding.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import type { AuthenticatedRequest } from '../types/express';
import { Public } from '../auth/public.decorator';

@Controller('onboarding')
@UseGuards(SupabaseGuard, RolesGuard)
export class OnboardingController {
  constructor(private readonly onboardingService: OnboardingService) {}

  @Post('invitations')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.PLATFORM_ADMIN)
  async createInvitation(
    @Request() req: AuthenticatedRequest,
    @Body()
    body: {
      email: string;
      role: string;
      username?: string;
      display_name?: string;
      temp_password?: string;
      phone?: string;
      channel?: string;
      metadata?: Record<string, unknown>;
      expires_in_hours?: number;
    },
  ) {
    const tenantId = req.user?.tenant_id || '';
    const userId = req.user?.userId || req.user?.sub;

    return this.onboardingService.createInvitation(tenantId, userId, body);
  }

  @Post('otp/send')
  @Public()
  async sendOtp(@Body() body: { identifier: string }) {
    return this.onboardingService.sendOtp(body.identifier);
  }

  @Post('otp/verify')
  @Public()
  async verifyOtp(
    @Body() body: { verificationId: string; code: string; identifier: string },
  ) {
    return this.onboardingService.verifyOtp(
      body.verificationId,
      body.code,
      body.identifier,
    );
  }
}
