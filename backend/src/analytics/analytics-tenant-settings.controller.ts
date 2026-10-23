import { Body, Controller, Get, Put, Req, UseGuards } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { StatsService } from './stats.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RoleScopedRequest, RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { CurrentUser } from '../auth/current-user.decorator';
import { assertTenantWideOrganizationScope } from '../common/organization-scope.helper';
import { PlanUsageDto } from './dto/plan-usage-response.dto';
import { UpdateValidationRulesDto } from './dto/update-validation-rules.dto';

const TENANT_WIDE = 'Tenant-wide authority is required for tenant settings';

/**
 * Tenant-wide settings and usage. The data is not school-partitioned, so a
 * school-scoped SCHOOL_ADMIN is refused: the role label alone never grants
 * tenant-wide read or write authority.
 */
@ApiTags('Analytics')
@ApiBearerAuth('supabase-jwt')
@Controller('analytics')
@UseGuards(SupabaseGuard, RolesGuard)
export class AnalyticsTenantSettingsController {
  constructor(private readonly statsService: StatsService) {}

  @Get('validation-rules')
  @ApiOperation({ summary: 'Fetch validation rules' })
  @ApiResponse({
    status: 200,
    description: 'Stored rules, {} when none',
    type: UpdateValidationRulesDto,
  })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Tenant-wide authority required' })
  @Roles(UserRole.ADMIN, UserRole.SCHOOL_ADMIN)
  async fetchValidationRules(
    @CurrentUser() user: { userId: string },
    @Req() req: RoleScopedRequest,
  ) {
    assertTenantWideOrganizationScope(req?.organizationScope, TENANT_WIDE);
    return this.statsService.fetchValidationRules(user.userId);
  }

  @Put('validation-rules')
  @ApiOperation({ summary: 'Update validation rules' })
  @ApiResponse({
    status: 200,
    description: 'Validation rules updated',
    type: UpdateValidationRulesDto,
  })
  @ApiResponse({ status: 400, description: 'Invalid validation rules' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Tenant-wide authority required' })
  @Roles(UserRole.ADMIN, UserRole.SCHOOL_ADMIN)
  async updateValidationRules(
    @CurrentUser() user: { userId: string },
    @Body() dto: UpdateValidationRulesDto,
    @Req() req: RoleScopedRequest,
  ) {
    assertTenantWideOrganizationScope(req?.organizationScope, TENANT_WIDE);
    return this.statsService.updateValidationRules(user.userId, dto);
  }

  @Get('usage/realtime')
  @ApiOperation({
    summary:
      'Calculate current plan-usage metrics (api_calls is not tracked and returns null)',
  })
  @ApiResponse({ status: 200, description: 'Success', type: PlanUsageDto })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Tenant-wide authority required' })
  @Roles(UserRole.ADMIN, UserRole.SCHOOL_ADMIN)
  async calculateRealTimeUsage(
    @CurrentUser() user: { userId: string },
    @Req() req: RoleScopedRequest,
  ) {
    assertTenantWideOrganizationScope(req?.organizationScope, TENANT_WIDE);
    return this.statsService.calculateRealTimeUsage(user.userId);
  }
}
