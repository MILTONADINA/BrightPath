import {
  Controller,
  Get,
  Patch,
  Post,
  Body,
  UseGuards,
  Logger,
  BadRequestException,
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

interface AuthenticatedUser {
  sub: string;
  tenant_id?: string;
}

@ApiTags('Organization')
@ApiBearerAuth('supabase-jwt')
@Controller('organization')
@UseGuards(SupabaseGuard, RolesGuard)
export class OrganizationOnboardingController {
  private readonly logger = new Logger(OrganizationOnboardingController.name);

  constructor(private readonly organizationService: OrganizationService) {}

  @Get('metrics')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.OWNER)
  @ApiOperation({ summary: 'Get organization metrics' })
  @ApiResponse({
    status: 200,
    description: 'Organization metrics returned successfully',
  })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Forbidden - insufficient role' })
  async getOrgMetrics(@CurrentUser() user: AuthenticatedUser) {
    if (!user.tenant_id) {
      throw new BadRequestException('Tenant ID required');
    }
    return this.organizationService.getOrgMetrics(user.tenant_id);
  }

  @Get('onboarding-status')
  @Roles(UserRole.PLATFORM_ADMIN)
  @ApiOperation({ summary: 'Get tenant onboarding status (platform admin)' })
  @ApiResponse({
    status: 200,
    description: 'Onboarding status returned successfully',
  })
  async getTenantOnboardingStatus() {
    return this.organizationService.getTenantOnboardingStatus();
  }

  @SkipRoles()
  @Get('onboarding-state')
  @ApiOperation({ summary: 'Get current user onboarding state' })
  @ApiResponse({
    status: 200,
    description: 'Onboarding state returned successfully',
  })
  async getUserOnboardingState(@CurrentUser() user: AuthenticatedUser) {
    return this.organizationService.getUserOnboardingState(user.sub);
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
    );
  }

  @SkipRoles()
  @Post('onboarding-complete')
  @ApiOperation({ summary: 'Mark onboarding as complete' })
  @ApiResponse({ status: 201, description: 'Onboarding marked as complete' })
  async completeOnboarding(@CurrentUser() user: AuthenticatedUser) {
    return this.organizationService.completeOnboarding(user.sub);
  }

  @SkipRoles()
  @Post('onboarding-event')
  @ApiOperation({ summary: 'Track an onboarding analytics event' })
  @ApiResponse({ status: 201, description: 'Event tracked successfully' })
  async trackOnboardingEvent(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: TrackOnboardingEventDto,
  ) {
    return await this.organizationService.trackOnboardingEvent(
      user.sub,
      dto.eventType,
      dto.stepName,
      dto.metadata ?? {},
    );
  }
}
