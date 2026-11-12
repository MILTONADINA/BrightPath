import { Controller, Get, Post, Body, Req, UseGuards } from '@nestjs/common';
import { ApiOperation, ApiResponse } from '@nestjs/swagger';
import { StatsService } from './stats.service';
import { AttendanceSummaryService } from './attendance-summary.service';
import { TrackOnboardingEventDto } from '../organization/dto/track-onboarding-event.dto';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RoleScopedRequest, RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { ATTENDANCE_SCHOOL_WIDE_READ_ROLES } from '../attendance/attendance-access';
import { SkipRoles } from '../auth/skip-roles.decorator';
import { CurrentUser } from '../auth/current-user.decorator';
import { AuthUser } from '../auth/authenticated-request.interface';
import { analyticsAccessContext } from './analytics-access-scope.helper';
import { assertTenantWideOrganizationScope } from '../common/organization-scope.helper';
import {
  AnalyticsRevenueByMethodResponse,
  ApiAnalyticsEngagement,
} from './analytics-money-responses.swagger';
import { requireTenantId } from '../common/require-tenant-id';
import { assertAnalyticsCollectionAdmitted } from '../privacy-rights/analytics-collection-gate.helper';
import { ApiAssessmentUnavailable } from '../assessments/assessment-delete-responses.decorator';

// Analytics Engagement Controller (split from AnalyticsMetricsController):
// attendance, finance, top performers, engagement and class comparisons.
@ApiAnalyticsEngagement()
@Controller('analytics')
@UseGuards(SupabaseGuard, RolesGuard)
export class AnalyticsEngagementController {
  constructor(
    private readonly statsService: StatsService,
    private readonly attendanceSummaryService: AttendanceSummaryService,
  ) {}
  @Get('attendance/summary')
  @ApiOperation({ summary: 'Tenant attendance summary cards + weekly trend' })
  @ApiResponse({ status: 200, description: 'Success' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @Roles(...ATTENDANCE_SCHOOL_WIDE_READ_ROLES)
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
  // INV-TENANCY-020: per-class counts across the whole school are leadership-only.
  @Roles(...ATTENDANCE_SCHOOL_WIDE_READ_ROLES)
  async getAttendanceByClass(
    @CurrentUser() user: { userId: string; tenant_id?: string },
    @Req() req: RoleScopedRequest,
  ) {
    return this.statsService.getAttendanceByClass(
      requireTenantId(user.tenant_id),
      analyticsAccessContext(req),
    );
  }

  @Get('finance/revenue-by-method')
  @AnalyticsRevenueByMethodResponse()
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @Roles(UserRole.ADMIN, UserRole.FINANCE)
  async getRevenueByPaymentMethod(
    @CurrentUser() user: { userId: string; tenant_id?: string },
    @Req() req: RoleScopedRequest,
  ) {
    return this.statsService.getRevenueByPaymentMethod(
      requireTenantId(user.tenant_id),
      analyticsAccessContext(req),
    );
  }

  @Get('academic/top-performers')
  @ApiOperation({ summary: 'Get top-performing students' })
  @ApiResponse({ status: 200, description: 'Success' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @Roles(UserRole.ADMIN, UserRole.TEACHER)
  async getTopPerformers(
    @CurrentUser() user: { userId: string; tenant_id?: string },
    @Req() req: RoleScopedRequest,
  ) {
    return this.statsService.getTopPerformers(
      requireTenantId(user.tenant_id),
      analyticsAccessContext(req),
    );
  }

  @Get('engagement/metrics')
  @ApiOperation({ summary: 'Fetch engagement metrics' })
  @ApiResponse({ status: 200, description: 'Success' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @Roles(UserRole.ADMIN)
  async fetchEngagementMetrics(
    @CurrentUser() user: { userId: string; tenant_id?: string },
    @Req() req: RoleScopedRequest,
  ) {
    // Tenant-scoped: per-school engagement, not platform-wide (audit F-014).
    assertTenantWideOrganizationScope(
      req.organizationScope,
      'Tenant-wide authority is required for tenant engagement metrics',
    );
    return this.statsService.fetchEngagementMetrics(
      requireTenantId(user.tenant_id),
    );
  }

  @Post('onboarding/events')
  @ApiOperation({ summary: 'Track onboarding event' })
  @ApiResponse({ status: 201, description: 'Created successfully' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 404, description: 'RELEASE.OPERATION.DISABLED' })
  // Every authenticated persona uses the shared onboarding flow. The write is
  // caller/tenant-bound in persistOnboardingEvent; no analytics read access is
  // granted by this role skip. Feature 83 FR-004: no approved inventory, no write.
  @SkipRoles()
  trackOnboardingEvent(
    @CurrentUser() user: AuthUser,
    @Body() data: TrackOnboardingEventDto,
  ) {
    assertAnalyticsCollectionAdmitted();
    return this.statsService.trackOnboardingEvent(
      { userId: user.sub, tenantId: user.tenant_id },
      data,
    );
  }

  @Get('class-comparisons')
  @ApiAssessmentUnavailable()
  @ApiOperation({ summary: 'Get class-level performance comparisons' })
  @ApiResponse({ status: 200, description: 'Success' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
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
