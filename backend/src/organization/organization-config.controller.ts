import { Controller, Get, Param, UseGuards } from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
} from '@nestjs/swagger';
import { OrganizationConfigService } from './organization-config.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { CurrentUser } from '../auth/current-user.decorator';
import { SkipRoles } from '../auth/skip-roles.decorator';
import { AuthUser } from '../auth/authenticated-request.interface';

@ApiTags('Organization')
@ApiBearerAuth('supabase-jwt')
@Controller('organization')
@UseGuards(SupabaseGuard, RolesGuard)
export class OrganizationConfigController {
  constructor(private readonly configService: OrganizationConfigService) {}

  @SkipRoles()
  @Get('schools-with-counts')
  @ApiOperation({
    summary: 'List caller-tenant schools with student/staff counts',
  })
  @ApiResponse({
    status: 200,
    description: 'Schools with counts returned successfully',
  })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  getSchoolsWithCounts(@CurrentUser() user: AuthUser) {
    return this.configService.getSchoolsWithCounts(user.sub, user.tenant_id);
  }

  @SkipRoles()
  @Get('country-preset')
  @ApiOperation({ summary: 'Get the caller tenant country preset id' })
  @ApiResponse({
    status: 200,
    description: 'Country preset id returned successfully',
  })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  getCountryPreset(@CurrentUser() user: AuthUser) {
    return this.configService.getCountryPreset(user.sub, user.tenant_id);
  }

  @SkipRoles()
  @Get(':tenantId/config')
  @ApiOperation({ summary: 'Get the tenant config envelope' })
  @ApiResponse({
    status: 200,
    description: 'Tenant config returned successfully',
  })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  getTenantConfig(
    @CurrentUser() user: AuthUser,
    @Param('tenantId') tenantId: string,
  ) {
    return this.configService.getTenantConfig(
      user.sub,
      tenantId,
      user.tenant_id,
    );
  }
}
