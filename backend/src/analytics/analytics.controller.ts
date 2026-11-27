import {
  Controller,
  Get,
  Post,
  UseGuards,
  Query,
  Req,
  ParseUUIDPipe,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { StatsService } from './stats.service';
import { InsightsService } from './insights.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RoleScopedRequest, RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { CurrentUser } from '../auth/current-user.decorator';
import { DASHBOARD_STATS_ROLES } from './dashboard-stats-roles';
import { ATTENDANCE_SCHOOL_WIDE_READ_ROLES } from '../attendance/attendance-access';
import { assertTenantWideOrganizationScope } from '../common/organization-scope.helper';
import { analyticsAccessContext } from './analytics-access-scope.helper';
import { DashboardStatsResponse } from './dashboard-stats.swagger';
import {
  AnalyticsFinancialTrendsResponse,
  AnalyticsInsightsRefreshResponse,
  AnalyticsInsightsResponse,
} from './analytics-money-responses.swagger';

@ApiTags('Analytics')
@ApiBearerAuth('supabase-jwt')
@Controller('analytics')
@UseGuards(SupabaseGuard, RolesGuard)
export class AnalyticsController {
  constructor(
    private readonly statsService: StatsService,
    private readonly insightsService: InsightsService,
  ) {}

  @Get('dashboard/stats')
  @ApiOperation({ summary: 'Get dashboard statistics' })
  @DashboardStatsResponse()
  @Roles(...DASHBOARD_STATS_ROLES)
  async getDashboardStats(
    @CurrentUser() user: { userId: string },
    @Req() req: RoleScopedRequest,
  ) {
    // Forward the caller's roles so the service field-scopes school-wide revenue
    // + collection rate to finance/leadership roles only (TEACHER must not see).
    return this.statsService.getDashboardStats(
      user.userId,
      req.userRoles ?? [],
      analyticsAccessContext(req),
    );
  }

  @Get('insights')
  @AnalyticsInsightsResponse()
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.SCHOOL_ADMIN)
  async getInsights(
    @CurrentUser() user: { userId: string; tenant_id?: string },
    @Req() req: RoleScopedRequest,
  ) {
    // Insight prompts and their cache are currently tenant keyed and combine
    // finance, attendance, and student data. Until that storage is org-keyed,
    // only an authorizing NULL-organization role row may use it.
    assertTenantWideOrganizationScope(
      req.organizationScope,
      'Tenant-wide authority is required for tenant insights',
    );
    const tenantId = user.tenant_id;
    if (!tenantId) return { insights: [] };
    return { insights: await this.insightsService.getInsights(tenantId) };
  }

  @Post('insights/refresh')
  @AnalyticsInsightsRefreshResponse()
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.SCHOOL_ADMIN)
  refreshInsights(
    @CurrentUser() user: { userId: string; tenant_id?: string },
    @Req() req: RoleScopedRequest,
  ) {
    assertTenantWideOrganizationScope(
      req.organizationScope,
      'Tenant-wide authority is required for tenant insights',
    );
    const tenantId = user.tenant_id;
    if (!tenantId) return { cleared: false };
    this.insightsService.clearCache(tenantId);
    return { cleared: true };
  }

  @Get('attendance/trends')
  @ApiOperation({ summary: 'Get attendance trends' })
  // INV-TENANCY-020: a school trend line is a school-leadership figure.
  @Roles(...ATTENDANCE_SCHOOL_WIDE_READ_ROLES)
  async getAttendanceTrends(
    @CurrentUser() user: { userId: string },
    @Req() req: RoleScopedRequest,
    @Query('days') days?: number,
  ) {
    return this.statsService.getAttendanceTrends(
      user.userId,
      Math.min(Math.max(Math.floor(Number(days)) || 30, 1), 366), // clamp: unbounded days => full-scan DoS
      analyticsAccessContext(req),
    );
  }

  @Get('finance/trends')
  @AnalyticsFinancialTrendsResponse()
  @Roles(
    UserRole.ADMIN,
    UserRole.FINANCE,
    UserRole.PRINCIPAL,
    UserRole.SCHOOL_ADMIN,
  )
  async getFinancialTrends(
    @CurrentUser() user: { userId: string },
    @Req() req: RoleScopedRequest,
    @Query('months') months?: number,
  ) {
    return this.statsService.getFinancialTrends(
      user.userId,
      Math.min(Math.max(Math.floor(Number(months)) || 12, 1), 60), // clamp: unbounded months => full-scan DoS
      analyticsAccessContext(req),
    );
  }

  @Get('academic/performance')
  @ApiOperation({ summary: 'Get academic performance data' })
  @Roles(
    UserRole.ADMIN,
    UserRole.TEACHER,
    UserRole.PRINCIPAL,
    UserRole.SCHOOL_ADMIN,
  )
  async getAcademicPerformance(
    @CurrentUser() user: { userId: string },
    @Req() req: RoleScopedRequest,
    @Query('termId', new ParseUUIDPipe({ optional: true })) termId?: string,
  ) {
    return this.statsService.getAcademicPerformance(
      user.userId,
      termId,
      analyticsAccessContext(req),
    );
  }
}
