import {
  Controller,
  Get,
  Post,
  Body,
  UseGuards,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { OnboardingService } from './onboarding.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { SkipRoles } from '../auth/skip-roles.decorator';
import { SkipSubscription } from '../common/decorators/skip-subscription.decorator';
import { CurrentUser } from '../auth/current-user.decorator';
import { PrismaService } from '../prisma/prisma.service';
import { OnboardingSendOtpDto } from './dto/send-otp.dto';
import { VerifyOtpDto } from './dto/verify-otp.dto';

interface AuthenticatedUser {
  sub: string;
  tenant_id?: string;
  email?: string;
}

@ApiTags('Onboarding')
@ApiBearerAuth('supabase-jwt')
@Controller('onboarding')
@SkipSubscription()
@UseGuards(SupabaseGuard, RolesGuard)
export class OnboardingController {
  constructor(
    private readonly onboardingService: OnboardingService,
    private readonly prisma: PrismaService,
  ) {}

  /**
   * Get incomplete onboarding state for the current user.
   * Used by SetupRequired page to determine if user should be redirected
   * to resume onboarding.
   */
  @Get('incomplete-state')
  @SkipRoles() // Any authenticated user can check their onboarding state
  @ApiOperation({
    summary: 'Get incomplete onboarding state for the current user',
  })
  async getIncompleteState(@CurrentUser() user: AuthenticatedUser) {
    return await this.onboardingService.getIncompleteState(user.sub);
  }

  /**
   * Get onboarding state for the current user.
   * Used by onboarding wizard to check current progress.
   */
  @Get('state')
  @SkipRoles() // Any authenticated user can check their onboarding state
  @ApiOperation({ summary: 'Get onboarding state for the current user' })
  async getOnboardingState(@CurrentUser() user: AuthenticatedUser) {
    return await this.onboardingService.getOnboardingState(user.sub);
  }

  /**
   * Get onboarding status for the current user.
   * Alias for 'state' — used by EndUserOnboarding page.
   */
  @Get('status')
  @SkipRoles() // Any authenticated user can check their onboarding status
  @ApiOperation({ summary: 'Get onboarding status for the current user' })
  async getOnboardingStatus(@CurrentUser() user: AuthenticatedUser) {
    return await this.onboardingService.getOnboardingState(user.sub);
  }

  @Post('otp/send')
  @ApiOperation({ summary: 'Send OTP to an identifier' })
  @SkipRoles()
  // Defense-in-depth alongside the cross-instance RateLimitService in the
  // service; tightens the per-instance throttle for this abuse-prone route.
  @Throttle({ short: { limit: 3, ttl: 60000 } })
  async sendOtp(
    @Body() dto: OnboardingSendOtpDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.onboardingService.sendOtp(dto.identifier, {
      userId: user.sub,
      email: user.email,
    });
  }

  @Post('otp/verify')
  // SG-29/BDB-13: read-style POST (code check, no resource created).
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Verify an OTP code' })
  @SkipRoles()
  @Throttle({ short: { limit: 5, ttl: 60000 } })
  async verifyOtp(
    @Body() dto: VerifyOtpDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.onboardingService.verifyOtp(
      dto.verificationId,
      dto.code,
      dto.identifier,
      { userId: user.sub, email: user.email },
    );
  }

  /**
   * Check if the current user's profile has an assigned tenant.
   * Used by frontend to poll tenant setup completion.
   */
  @Get('profile-status')
  @SkipRoles() // Any authenticated user can check their profile status
  @ApiOperation({ summary: 'Check current user profile tenant assignment' })
  async getProfileStatus(@CurrentUser() user: AuthenticatedUser) {
    try {
      const profile = await this.prisma.profiles.findUnique({
        where: { id: user.sub },
        select: { tenant_id: true, school_id: true },
      });
      return profile || { tenant_id: null, school_id: null };
    } catch {
      return { tenant_id: null, school_id: null };
    }
  }
}
