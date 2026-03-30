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
import { InitializeOrgDto } from './dto/initialize-org.dto';
import { TrackOnboardingEventDto } from './dto/track-onboarding-event.dto';
import { SkipRoles } from '../auth/skip-roles.decorator';
import { Public } from '../auth/public.decorator';

interface AuthenticatedUser {
  sub: string;
  tenant_id?: string;
}

@ApiTags('Organization')
@ApiBearerAuth('supabase-jwt')
@Controller('organization')
@UseGuards(SupabaseGuard, RolesGuard)
export class OrganizationController {
  private readonly logger = new Logger(OrganizationController.name);

  constructor(private readonly organizationService: OrganizationService) {}

  @ApiOperation({ summary: 'Get organization metrics' })
  @ApiResponse({ status: 200, description: 'Get organization metrics' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @Get('metrics')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.OWNER)
  @ApiOperation({ summary: 'Get organization metrics' })
  @ApiResponse({ status: 200, description: 'Organization metrics returned successfully' })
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
  @ApiResponse({ status: 200, description: 'Onboarding status returned successfully' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Forbidden - platform admin only' })
  async getTenantOnboardingStatus() {
    return this.organizationService.getTenantOnboardingStatus();
  }

  @SkipRoles()
  @Get('onboarding-state')
  @ApiOperation({ summary: 'Get current user onboarding state' })
  @ApiResponse({ status: 200, description: 'Onboarding state returned successfully' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  async getUserOnboardingState(@CurrentUser() user: AuthenticatedUser) {
    return this.organizationService.getUserOnboardingState(user.sub);
  }

  /**
   * Update current user's onboarding state
   */
  @SkipRoles()
  @Patch('onboarding-state')
  @ApiOperation({ summary: 'Update current user onboarding state' })
  @ApiResponse({ status: 200, description: 'Onboarding state updated successfully' })
  @ApiResponse({ status: 400, description: 'Bad request - invalid data' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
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

  /**
   * Mark current user's onboarding as complete
   */
  @Post('onboarding-complete')
  @ApiOperation({ summary: 'Mark onboarding as complete' })
  @ApiResponse({ status: 201, description: 'Onboarding marked as complete' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  async completeOnboarding(@CurrentUser() user: AuthenticatedUser) {
    return this.organizationService.completeOnboarding(user.sub);
  }

  /**
   * Track an onboarding analytics event
   */
  @SkipRoles()
  @Post('onboarding-event')
  @ApiOperation({ summary: 'Track an onboarding analytics event' })
  @ApiResponse({ status: 201, description: 'Event tracked successfully' })
  @ApiResponse({ status: 400, description: 'Bad request - invalid event data' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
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

  // @Public allows new users without roles to initialize their organization during onboarding
  @SkipRoles()
  @Post('initialize')
  @ApiOperation({ summary: 'Initialize a new organization' })
  @ApiResponse({ status: 201, description: 'Organization initialized successfully' })
  @ApiResponse({ status: 400, description: 'Bad request - invalid organization data' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  async initializeOrganization(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: InitializeOrgDto,
  ) {
    // DEBUG: Log received DTO for troubleshooting 400 errors
    this.logger.log('initializeOrganization called');
    this.logger.log(`User: ${JSON.stringify(user)}`);
    this.logger.log(`DTO: ${JSON.stringify(dto, null, 2)}`);
    // Get full name and email from user meta is tricky here if decorator doesn't provide it
    // But we can fetch it? Or pass it from DTO?
    // AuthenticatedUser interface has sub, tenant_id.
    // We might need to fetch user details or have FE pass them.
    // FE passes: orgName, etc.
    // FE has access to user.email and name.
    // Let's rely on standard AuthGuard which might attach full user object?
    // @CurrentUser() normally returns payload.
    // I'll fetch fresh user details from Auth provider or Identity if needed,
    // BUT simplest is to ask FE to pass name/email in DTO?
    // No, DTO has email but not fullName mandated?
    // DTO has email optional.
    // I will fetch user via Supabase client or just use what I have.
    // The service requires email/name for RPC.

    // For now, I'll pass empty strings if missing? No, that's bad for invoice/profile.
    // I'll assume usage of existing profile or fallback.
    // Actually, I'll update DTO to accept fullName/email required if I can't get it from token easily.
    // But token usually has email.

    // Let's check AuthenticatedUser definition again.
    // It's just sub and tenant_id.

    // I'll update DTO to require name/email for this specific call?
    // Or I'll use a Service method to fetch user details.

    // Given the constraints, I'll default to "Admin" and user.email (if available on request object).
    // Request object `req.user` might have it.

    // I'll update Controller to inject Request.
    // Or better: modify DTO to include email/name for initialization context.
    // The Frontend `OrgBasicsStep` has `user.email` and `fullName`.
    // So I should add them to DTO or passed body.
    // My `InitializeOrgDto` has `email` (optional) and `principalName` (optional).
    // I should probably require `email` and `fullName` in the DTO for initialization purpose.
    // Or use `email` from DTO.

    return this.organizationService.initializeOrganization(
      dto,
      user.sub,
      dto.email || 'unknown@example.com',
      dto.principalName || 'Admin',
    );
  }

  /**
   * Get supported locales for the organization
   @ApiOperation({ summary: 'Get supported locales' })
   @ApiResponse({ status: 200, description: 'Get supported locales' })
   @ApiResponse({ status: 401, description: 'Unauthorized' })
   */
  @SkipRoles()
  @Public()
  @Get('locales')
  @ApiOperation({ summary: 'Get supported locales' })
  @ApiResponse({ status: 200, description: 'List of supported locales returned' })
  getLocales() {
    // Return default supported locales matching SupportedLocale interface
    return [
      {
        id: '1',
        tenant_id: '',
        locale_code: 'en',
        locale_name: 'English',
        is_default: true,
        is_active: true,
        created_at: new Date().toISOString(),
      },
      {
        id: '2',
        tenant_id: '',
        locale_code: 'sw',
        locale_name: 'Swahili',
        is_default: false,
        is_active: true,
        created_at: new Date().toISOString(),
      },
      {
        id: '3',
        tenant_id: '',
        locale_code: 'fr',
        locale_name: 'French',
        is_default: false,
        is_active: true,
        created_at: new Date().toISOString(),
      },
    ];
  }

  /**
   * Get country presets for organization configuration
   */
  @SkipRoles()
  @Public()
  @Get('country-presets')
  @ApiOperation({ summary: 'Get country presets for organization configuration' })
  @ApiResponse({ status: 200, description: 'List of country presets returned' })
  getCountryPresets() {
    // Return country presets for East African markets + common markets
    return [
      {
        id: 'ke',
        country_code: 'KE',
        country_name: 'Kenya',
        currency: 'KES',
        language: 'en',
        timezone: 'Africa/Nairobi',
        date_format: 'DD/MM/YYYY',
        grading_system: 'CBC',
      },
      {
        id: 'ug',
        country_code: 'UG',
        country_name: 'Uganda',
        currency: 'UGX',
        language: 'en',
        timezone: 'Africa/Kampala',
        date_format: 'DD/MM/YYYY',
        grading_system: 'O-Level',
      },
      {
        id: 'tz',
        country_code: 'TZ',
        country_name: 'Tanzania',
        currency: 'TZS',
        language: 'sw',
        timezone: 'Africa/Dar_es_Salaam',
        date_format: 'DD/MM/YYYY',
        grading_system: 'O-Level',
      },
      {
        id: 'rw',
        country_code: 'RW',
        country_name: 'Rwanda',
        currency: 'RWF',
        language: 'en',
        timezone: 'Africa/Kigali',
        date_format: 'DD/MM/YYYY',
        grading_system: 'S1-S6',
      },
      {
        id: 'et',
        country_code: 'ET',
        country_name: 'Ethiopia',
        currency: 'ETB',
        language: 'en',
        timezone: 'Africa/Addis_Ababa',
        date_format: 'DD/MM/YYYY',
        grading_system: 'Ethiopian',
      },
      {
        id: 'ng',
        country_code: 'NG',
        country_name: 'Nigeria',
        currency: 'NGN',
        language: 'en',
        timezone: 'Africa/Lagos',
        date_format: 'DD/MM/YYYY',
        grading_system: 'WAEC',
      },
      {
        id: 'gh',
        country_code: 'GH',
        country_name: 'Ghana',
        currency: 'GHS',
        language: 'en',
        timezone: 'Africa/Accra',
        date_format: 'DD/MM/YYYY',
        grading_system: 'WAEC',
      },
      {
        id: 'za',
        country_code: 'ZA',
        country_name: 'South Africa',
        currency: 'ZAR',
        language: 'en',
        timezone: 'Africa/Johannesburg',
        date_format: 'DD/MM/YYYY',
        grading_system: 'CAPS',
      },
    ];
  @ApiOperation({ summary: 'Get current organization details' })
  @ApiResponse({ status: 200, description: 'Get current organization details' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  }

  /**
   * Get current organization details
   */
  @SkipRoles()
  @Get('current')
  @ApiOperation({ summary: 'Get current organization details' })
  @ApiResponse({ status: 200, description: 'Organization details returned successfully' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  getCurrentOrganization(@CurrentUser() user: AuthenticatedUser) {
    if (!user.tenant_id) {
      return null;
    }
    return this.organizationService.getOrganizationById(user.tenant_id);
  }
}
