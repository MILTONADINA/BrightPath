import {
  Controller,
  Get,
  Patch,
  Post,
  Body,
  Query,
  UseGuards,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
} from '@nestjs/swagger';
import { OrganizationService } from './organization.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { CurrentUser } from '../auth/current-user.decorator';
import { UpdateOnboardingStateDto } from './dto/update-onboarding-state.dto';
import { TrackOnboardingEventDto } from './dto/track-onboarding-event.dto';
import { SkipRoles } from '../auth/skip-roles.decorator';
import { TenantOnboardingQueryDto } from './dto/tenant-onboarding-query.dto';
import { assertAnalyticsCollectionAdmitted } from '../privacy-rights/analytics-collection-gate.helper';

interface AuthenticatedUser {
  sub: string;
  tenant_id?: string;
  impersonationSessionId?: string;
}

@ApiTags('Organization')
@ApiBearerAuth('supabase-jwt')
@Controller('organization')
@UseGuards(SupabaseGuard, RolesGuard)
export class OrganizationOnboardingController {
  constructor(private readonly organizationService: OrganizationService) {}

  // F-017 dedup: GET /organization/metrics was a byte-identical duplicate of
  // OrganizationController.getOrgMetrics (same @Roles, same body). The canonical
  // handler lives in OrganizationController (which owns the prefix + initialize);
  // this onboarding controller now owns only onboarding-state routes.

  @Get('onboarding-status')
  @Roles(UserRole.PLATFORM_ADMIN)
  @ApiOperation({ summary: 'Get tenant onboarding status (platform admin)' })
  @ApiResponse({
    status: 200,
    description: 'Onboarding status returned successfully',
  })
  async getTenantOnboardingStatus(@Query() query: TenantOnboardingQueryDto) {
    return this.organizationService.getTenantOnboardingStatus(query);
  }

  @SkipRoles()
  @Get('onboarding-state')
  @ApiOperation({ summary: 'Get current user onboarding state' })
  @ApiResponse({
    status: 200,
    description: 'Onboarding state returned successfully',
  })
  async getUserOnboardingState(@CurrentUser() user: AuthenticatedUser) {
    return user.tenant_id
      ? this.organizationService.getUserOnboardingState(
          user.sub,
          'school_admin',
          user.tenant_id,
          user.impersonationSessionId,
        )
      : this.organizationService.getUserOnboardingState(user.sub);
  }

  @SkipRoles()
  @Patch('onboarding-state')
  @ApiOperation({ summary: 'Update current user onboarding state' })
  @ApiResponse({
    status: 200,
    description: 'Onboarding state updated successfully',
  })
  async updateOnboardingState(
    @CurrentUser() user: AuthenticatedUser,
    @Body() data: UpdateOnboardingStateDto,
  ) {
    return this.organizationService.updateOnboardingState(
      user.sub,
      data,
      user.tenant_id,
      user.impersonationSessionId,
    );
  }

  @SkipRoles()
  @Post('onboarding-complete')
  @ApiOperation({ summary: 'Mark onboarding as complete' })
  @ApiResponse({ status: 201, description: 'Onboarding marked as complete' })
  async completeOnboarding(@CurrentUser() user: AuthenticatedUser) {
    return user.tenant_id
      ? this.organizationService.completeOnboarding(
          user.sub,
          'school_admin',
          user.tenant_id,
          user.impersonationSessionId,
        )
      : this.organizationService.completeOnboarding(user.sub);
  }

  @SkipRoles()
  @Post('onboarding-event')
  @ApiOperation({ summary: 'Track an onboarding analytics event' })
  @ApiResponse({ status: 201, description: 'Event tracked successfully' })
  @ApiResponse({
    status: 404,
    description:
      'RELEASE.OPERATION.DISABLED while no analytics inventory is approved',
  })
  async trackOnboardingEvent(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: TrackOnboardingEventDto,
  ) {
    // Feature 83 FR-004: product analytics collect only under an approved
    // inventory; none exists in this release, so nothing is persisted.
    assertAnalyticsCollectionAdmitted();
    return this.organizationService.trackOnboardingEvent(
      { userId: user.sub, tenantId: user.tenant_id },
      dto,
    );
  }
}
