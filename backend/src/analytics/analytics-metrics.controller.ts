import {
  Controller,
  Get,
  Put,
  Body,
  UseGuards,
  Query,
  DefaultValuePipe,
  ParseIntPipe,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiBearerAuth,
  ApiResponse,
} from '@nestjs/swagger';
import { StatsService } from './stats.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { CurrentUser } from '../auth/current-user.decorator';
import { UpdateValidationRulesDto } from './dto/update-validation-rules.dto';

/**
 * Analytics Metrics Controller
 * Handles school stats, signups, system metrics.
 */
@ApiTags('Analytics')
@ApiBearerAuth('supabase-jwt')
@Controller('analytics')
@UseGuards(SupabaseGuard, RolesGuard)
export class AnalyticsMetricsController {
  constructor(private readonly statsService: StatsService) {}

  @Get('school/stats')
  @ApiOperation({ summary: 'Get school statistics' })
  @ApiResponse({ status: 200, description: 'Success' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.SCHOOL_ADMIN)
  async getSchoolStats(@CurrentUser() user: { userId: string }) {
    return this.statsService.getDashboardStats(user.userId);
  }

  @Get('signups/recent')
  @ApiOperation({ summary: 'Get recent signups' })
  @ApiResponse({ status: 200, description: 'Success' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @Roles(UserRole.ADMIN, UserRole.SCHOOL_ADMIN)
  async getRecentSignups(
    @CurrentUser() user: { userId: string },
    // DefaultValuePipe(30) covers an absent param; ParseIntPipe 400s a
    // non-numeric value instead of letting NaN reach the date math → Prisma 500.
    @Query('days', new DefaultValuePipe(30), ParseIntPipe) days: number,
  ) {
    return this.statsService.getRecentSignups(user.userId, days);
  }

  @Get('validation-rules')
  @ApiOperation({ summary: 'Fetch validation rules' })
  @ApiResponse({ status: 200, description: 'Success' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @Roles(UserRole.ADMIN, UserRole.SCHOOL_ADMIN)
  async fetchValidationRules(@CurrentUser() user: { userId: string }) {
    return this.statsService.fetchValidationRules(user.userId);
  }

  @Put('validation-rules')
  @ApiOperation({ summary: 'Update validation rules' })
  @ApiResponse({ status: 200, description: 'Validation rules updated' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @Roles(UserRole.ADMIN, UserRole.SCHOOL_ADMIN)
  async updateValidationRules(
    @CurrentUser() user: { userId: string },
    @Body() dto: UpdateValidationRulesDto,
  ) {
    return this.statsService.updateValidationRules(user.userId, dto);
  }

  @Get('usage/realtime')
  @ApiOperation({
    summary:
      'Calculate current plan-usage metrics (api_calls is not tracked and returns null)',
  })
  @ApiResponse({ status: 200, description: 'Success' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @Roles(UserRole.ADMIN, UserRole.SCHOOL_ADMIN)
  async calculateRealTimeUsage(@CurrentUser() user: { userId: string }) {
    return this.statsService.calculateRealTimeUsage(user.userId);
  }

  @Get('system/health')
  @ApiOperation({ summary: 'Fetch system health metrics' })
  @ApiResponse({ status: 200, description: 'Success' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  // Platform-wide infra metrics (information_schema table count across all
  // tenants' data model) — restricted to platform operators, not school admins
  // (cross-tenant info-leak; matches sibling getNetworkAnalytics gating).
  @Roles(UserRole.PLATFORM_ADMIN)
  async fetchSystemHealthMetrics() {
    return this.statsService.fetchSystemHealthMetrics();
  }

  @Get('performance/metrics')
  @ApiOperation({ summary: 'Fetch performance metrics' })
  @ApiResponse({ status: 200, description: 'Success' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  // Platform-wide infra metric (pg_database_size of the shared multi-tenant
  // DB) — restricted to platform operators, not school admins (cross-tenant
  // info-leak; matches sibling getNetworkAnalytics gating).
  @Roles(UserRole.PLATFORM_ADMIN)
  async fetchPerformanceMetrics() {
    return this.statsService.fetchPerformanceMetrics();
  }

  @Get('network/analytics')
  @ApiOperation({ summary: 'Get network analytics' })
  @ApiResponse({ status: 200, description: 'Success' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @Roles(UserRole.PLATFORM_ADMIN)
  async getNetworkAnalytics() {
    return this.statsService.getNetworkAnalytics();
  }

  @Get('student/enrollment-stats')
  @ApiOperation({ summary: 'Get student enrollment statistics' })
  @ApiResponse({ status: 200, description: 'Success' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @Roles(UserRole.ADMIN)
  async getStudentEnrollmentStats(
    @CurrentUser() user: { userId: string; tenant_id?: string },
  ) {
    // Tenant-scoped: a school ADMIN sees only their own tenant's enrollment
    // counts, never the platform-wide aggregate (audit F-014).
    return this.statsService.getStudentEnrollmentStats(user.tenant_id ?? '');
  }

  @Get('onboarding/funnel')
  @ApiOperation({ summary: 'Get onboarding funnel data' })
  @ApiResponse({ status: 200, description: 'Success' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @Roles(UserRole.ADMIN)
  async getOnboardingFunnelData(
    @CurrentUser() user: { userId: string; tenant_id?: string },
  ) {
    // Tenant-scoped (audit F-014).
    return this.statsService.getOnboardingFunnelData(user.tenant_id ?? '');
  }
}
