import { Controller, Get, Post, Body, Req, UseGuards } from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiBearerAuth,
  ApiResponse,
} from '@nestjs/swagger';
import { StatsService } from './stats.service';
import { AttendanceSummaryService } from './attendance-summary.service';
import { TrackOnboardingEventDto } from '../organization/dto/track-onboarding-event.dto';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RoleScopedRequest, RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { SkipRoles } from '../auth/skip-roles.decorator';
import { CurrentUser } from '../auth/current-user.decorator';
import { AuthUser } from '../auth/authenticated-request.interface';
import { analyticsAccessContext } from './analytics-access-scope.helper';
import { assertTenantWideOrganizationScope } from '../common/organization-scope.helper';
import { AnalyticsRevenueByMethodResponse } from './analytics-money-responses.swagger';

/**
 * Analytics Engagement Controller (split from AnalyticsMetricsController)
 * Handles attendance, finance, academic top performers, engagement, and class comparisons.
 */
@ApiTags('Analytics')
@ApiBearerAuth('supabase-jwt')
@Controller('analytics')
@UseGuards(SupabaseGuard, RolesGuard)
export class AnalyticsEngagementController {
  constructor(
    private readonly statsService: StatsService,
    private readonly attendanceSummaryService: AttendanceSummaryService,
  ) {}

  @Get('attendance/summary')
  @ApiOperation({
    summary: 'Tenant attendance summary cards + weekly trend',
  })
  @ApiResponse({ status: 200, description: 'Success' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Role or tenant not permitted' })
  @Roles(
    UserRole.ADMIN,
    UserRole.PRINCIPAL,
    UserRole.SCHOOL_ADMIN,
    UserRole.HOD,
  )
  async getAttendanceSummary(
    @CurrentUser() user: { userId: string },
    @Req() req: RoleScopedRequest,
  ) {
    return this.attendanceSummaryService.getAttendanceSummary(
      user.userId,
      analyticsAccessContext(req),
    );
  }

  @Get('attendance/by-class')
  @ApiOperation({ summary: 'Get attendance by class' })
  @ApiResponse({ status: 200, description: 'Success' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Role or tenant not permitted' })
  @Roles(UserRole.ADMIN, UserRole.TEACHER)
  async getAttendanceByClass(@Req() req: RoleScopedRequest) {
    const context = analyticsAccessContext(req);
    return this.statsService.getAttendanceByClass(context.tenantId, context);
  }

  @Get('finance/revenue-by-method')
  @AnalyticsRevenueByMethodResponse()
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Role or tenant not permitted' })
  @Roles(UserRole.ADMIN, UserRole.FINANCE)
  async getRevenueByPaymentMethod(@Req() req: RoleScopedRequest) {
    const context = analyticsAccessContext(req);
    return this.statsService.getRevenueByPaymentMethod(
      context.tenantId,
      context,
    );
  }

  @Get('academic/top-performers')
  @ApiOperation({ summary: 'Get top-performing students' })
  @ApiResponse({ status: 200, description: 'Success' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Role or tenant not permitted' })
  @Roles(UserRole.ADMIN, UserRole.TEACHER)
  async getTopPerformers(@Req() req: RoleScopedRequest) {
    const context = analyticsAccessContext(req);
    return this.statsService.getTopPerformers(context.tenantId, context);
  }

  @Get('engagement/metrics')
  @ApiOperation({ summary: 'Fetch engagement metrics' })
  @ApiResponse({ status: 200, description: 'Success' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Role or tenant not permitted' })
  @Roles(UserRole.ADMIN)
  async fetchEngagementMetrics(@Req() req: RoleScopedRequest) {
    // Tenant-scoped: per-school engagement, not platform-wide (audit F-014).
    assertTenantWideOrganizationScope(
      req.organizationScope,
      'Tenant-wide authority is required for tenant engagement metrics',
    );
    return this.statsService.fetchEngagementMetrics(
      analyticsAccessContext(req).tenantId,
    );
  }

  @Post('onboarding/events')
  @ApiOperation({ summary: 'Track onboarding event' })
  @ApiResponse({ status: 201, description: 'Created successfully' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  // Every authenticated persona uses the shared onboarding flow. The write is
  // caller/tenant-bound in persistOnboardingEvent; no analytics read access is
  // granted by this role skip.
  @SkipRoles()
  trackOnboardingEvent(
    @CurrentUser() user: AuthUser,
    @Body() data: TrackOnboardingEventDto,
  ) {
    return this.statsService.trackOnboardingEvent(
      { userId: user.sub, tenantId: user.tenant_id },
      data,
    );
  }

  @Get('class-comparisons')
  @ApiOperation({ summary: 'Get class-level performance comparisons' })
  @ApiResponse({ status: 200, description: 'Success' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Role or tenant not permitted' })
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.SCHOOL_ADMIN)
  async getClassComparisons(
    @CurrentUser() user: { userId: string },
    @Req() req: RoleScopedRequest,
  ) {
    return this.statsService.getClassComparisons(
      user.userId,
      analyticsAccessContext(req),
    );
  }
}
