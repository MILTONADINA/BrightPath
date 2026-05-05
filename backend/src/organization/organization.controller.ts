import {
  Controller,
  Get,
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
import { InitializeOrgDto } from './dto/initialize-org.dto';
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

  @SkipRoles()
  @Post('initialize')
  @ApiOperation({ summary: 'Initialize a new organization' })
  @ApiResponse({
    status: 201,
    description: 'Organization initialized successfully',
  })
  @ApiResponse({
    status: 400,
    description: 'Bad request - invalid organization data',
  })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  async initializeOrganization(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: InitializeOrgDto,
  ) {
    this.logger.log('initializeOrganization called');
    this.logger.log(`User: ${JSON.stringify(user)}`);
    this.logger.log(`DTO: ${JSON.stringify(dto, null, 2)}`);
    return this.organizationService.initializeOrganization(
      dto,
      user.sub,
      dto.email || 'unknown@example.com',
      dto.principalName || 'Admin',
    );
  }

  @SkipRoles()
  @Public()
  @Get('locales')
  @ApiOperation({ summary: 'Get supported locales' })
  @ApiResponse({
    status: 200,
    description: 'List of supported locales returned',
  })
  getLocales() {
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

  @SkipRoles()
  @Public()
  @Get('country-presets')
  @ApiOperation({
    summary: 'Get country presets for organization configuration',
  })
  @ApiResponse({ status: 200, description: 'List of country presets returned' })
  getCountryPresets() {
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
  }

  @SkipRoles()
  @Get('current')
  @ApiOperation({ summary: 'Get current organization details' })
  @ApiResponse({
    status: 200,
    description: 'Organization details returned successfully',
  })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  getCurrentOrganization(@CurrentUser() user: AuthenticatedUser) {
    if (!user.tenant_id) {
      return null;
    }
    return this.organizationService.getOrganizationById(user.tenant_id);
  }
}
