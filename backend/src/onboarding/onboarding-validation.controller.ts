import { Controller, Get, Req, UseGuards } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import {
  OnboardingValidationService,
  OnboardingValidationResult,
} from './onboarding-validation.service';
import { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { SkipRoles } from '../auth/skip-roles.decorator';
import { SkipSubscription } from '../common/decorators/skip-subscription.decorator';

/**
 * Onboarding-completion validation. Skips role + subscription guards because it
 * gates entry into the app while the tenant is still mid-onboarding (no role or
 * subscription assigned yet) — matching the sibling onboarding controllers.
 */
@ApiTags('Onboarding')
@ApiBearerAuth('supabase-jwt')
@Controller('onboarding')
@SkipSubscription()
@UseGuards(SupabaseGuard, RolesGuard)
export class OnboardingValidationController {
  constructor(private readonly service: OnboardingValidationService) {}

  @Get('validation')
  @SkipRoles() // Any authenticated user may validate their own onboarding.
  @ApiOperation({
    summary: 'Validate onboarding step completion for the current user',
  })
  validate(
    @Req() req: AuthenticatedRequest,
  ): Promise<OnboardingValidationResult> {
    return this.service.validate(req.user.sub);
  }
}
