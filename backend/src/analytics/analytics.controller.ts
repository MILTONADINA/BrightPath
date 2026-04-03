import { Controller, Get, Post, Body, UseGuards, Query } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth, ApiProperty, ApiPropertyOptional, ApiResponse } from '@nestjs/swagger';
import { IsString, IsNotEmpty, IsOptional, IsObject } from 'class-validator';
import { StatsService } from './stats.service';
import { InsightsService } from './insights.service';
import { CreateOnboardingStateDto } from './dto/create-onboarding-state.dto';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { CurrentUser } from '../auth/current-user.decorator';

class TrackOnboardingEventDto {
  @ApiProperty({ description: 'Event name' })
  @IsString()
  @IsNotEmpty()
  event!: string;

  @ApiPropertyOptional({ description: 'Event metadata' })
  @IsOptional()
  @IsObject()
  metadata?: Record<string, unknown>;
}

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
  @ApiResponse({ status: 200, description: 'Success' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @Roles(
    UserRole.ADMIN,
    UserRole.TEACHER,
    UserRole.PRINCIPAL,
    UserRole.SCHOOL_ADMIN,
  )
  async getDashboardStats(@CurrentUser() user: { userId: string }) {
    return this.statsService.getDashboardStats(user.userId);
  }

  @Get('insights')
  @ApiOperation({ summary: 'Get AI-powered school insights (cached 1hr, rate-limited 10/hr per tenant)' })
  @ApiResponse({ status: 200, description: 'Success' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.SCHOOL_ADMIN)
  async getInsights(@CurrentUser() user: { userId: string; tenant_id?: string }) {
    const tenantId = user.tenant_id;
    if (!tenantId) return { insights: [] };
    return { insights: await this.insightsService.getInsights(tenantId) };
  }

  @Post('insights/refresh')
  @ApiOperation({ summary: 'Clear insights cache and regenerate' })
  @ApiResponse({ status: 201, description: 'Created successfully' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.SCHOOL_ADMIN)
  async refreshInsights(@CurrentUser() user: { userId: string; tenant_id?: string }) {
    const tenantId = user.tenant_id;
    if (!tenantId) return { cleared: false };
    this.insightsService.clearCache(tenantId);
    return { cleared: true };
  }

  @Get('attendance/trends')
  @ApiOperation({ summary: 'Get attendance trends' })
  @ApiResponse({ status: 200, description: 'Success' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @Roles(
    UserRole.ADMIN,
    UserRole.TEACHER,
    UserRole.PRINCIPAL,
    UserRole.SCHOOL_ADMIN,
  )
  async getAttendanceTrends(
    @CurrentUser() user: { userId: string },
    @Query('days') days?: number,
  ) {
    return this.statsService.getAttendanceTrends(
      user.userId,
      days ? Number(days) : 30,
    );
  }

  @Get('finance/trends')
  @ApiOperation({ summary: 'Get financial trends' })
  @ApiResponse({ status: 200, description: 'Success' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @Roles(
    UserRole.ADMIN,
    UserRole.FINANCE,
    UserRole.PRINCIPAL,
    UserRole.SCHOOL_ADMIN,
  )
  async getFinancialTrends(
    @CurrentUser() user: { userId: string },
    @Query('months') months?: number,
  ) {
    return this.statsService.getFinancialTrends(
      user.userId,
      months ? Number(months) : 12,
    );
  }

  @Get('academic/performance')
  @ApiOperation({ summary: 'Get academic performance data' })
  @ApiResponse({ status: 200, description: 'Success' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @Roles(
    UserRole.ADMIN,
    UserRole.TEACHER,
    UserRole.PRINCIPAL,
    UserRole.SCHOOL_ADMIN,
  )
  async getAcademicPerformance(
    @CurrentUser() user: { userId: string },
    @Query('termId') termId?: string,
  ) {
    return this.statsService.getAcademicPerformance(user.userId, termId);
  }

  @Get('onboarding/stats')
  @ApiOperation({ summary: 'Get onboarding statistics' })
  @ApiResponse({ status: 200, description: 'Success' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @Roles(UserRole.ADMIN, UserRole.SCHOOL_ADMIN)
  async getOnboardingStats(@CurrentUser() user: { userId: string }) {
    return this.statsService.getOnboardingStats(user.userId);
  }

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
    @Query('days') days?: number,
  ) {
    return this.statsService.getRecentSignups(
      user.userId,
      days ? Number(days) : 30,
    );
  }

  @Get('validation-rules')
  @ApiOperation({ summary: 'Fetch validation rules' })
  @ApiResponse({ status: 200, description: 'Success' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @Roles(UserRole.ADMIN, UserRole.SCHOOL_ADMIN)
  async fetchValidationRules(@CurrentUser() user: { userId: string }) {
    return this.statsService.fetchValidationRules(user.userId);
  }

  @Get('usage/realtime')
  @ApiOperation({ summary: 'Calculate real-time usage metrics' })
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
  @Roles(UserRole.ADMIN)
  async fetchSystemHealthMetrics() {
    return this.statsService.fetchSystemHealthMetrics();
  }

  @Get('performance/metrics')
  @ApiOperation({ summary: 'Fetch performance metrics' })
  @ApiResponse({ status: 200, description: 'Success' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @Roles(UserRole.ADMIN)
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
  async getStudentEnrollmentStats() {
    return this.statsService.getStudentEnrollmentStats();
  }

  @Get('onboarding/funnel')
  @ApiOperation({ summary: 'Get onboarding funnel data' })
  @ApiResponse({ status: 200, description: 'Success' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @Roles(UserRole.ADMIN)
  async getOnboardingFunnelData() {
    return this.statsService.getOnboardingFunnelData();
  }

  @Get('onboarding/incomplete')
  @ApiOperation({ summary: 'Get incomplete onboarding status' })
  @ApiResponse({ status: 200, description: 'Success' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @Roles(
    UserRole.ADMIN,
    UserRole.SCHOOL_ADMIN,
    UserRole.OWNER,
    UserRole.TEACHER,
    UserRole.STUDENT,
    UserRole.PARENT,
  )
  getIncompleteOnboarding(@CurrentUser() _user: { userId: string }) {
    // Return null for now - users who reach dashboard have completed onboarding
    // This prevents infinite loading while a proper implementation is added
    return null;
  }

  @Get('attendance/by-class')
  @ApiOperation({ summary: 'Get attendance by class' })
  @ApiResponse({ status: 200, description: 'Success' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @Roles(UserRole.ADMIN, UserRole.TEACHER)
  async getAttendanceByClass(@CurrentUser() user: { userId: string; tenant_id?: string }) {
    return this.statsService.getAttendanceByClass(user.tenant_id ?? '');
  }

  @Get('finance/revenue-by-method')
  @ApiOperation({ summary: 'Get revenue by payment method' })
  @ApiResponse({ status: 200, description: 'Success' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @Roles(UserRole.ADMIN, UserRole.FINANCE)
  async getRevenueByPaymentMethod(@CurrentUser() user: { userId: string; tenant_id?: string }) {
    return this.statsService.getRevenueByPaymentMethod(user.tenant_id ?? '');
  }

  @Get('academic/top-performers')
  @ApiOperation({ summary: 'Get top-performing students' })
  @ApiResponse({ status: 200, description: 'Success' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @Roles(UserRole.ADMIN, UserRole.TEACHER)
  async getTopPerformers(@CurrentUser() user: { userId: string; tenant_id?: string }) {
    return this.statsService.getTopPerformers(user.tenant_id ?? '');
  }

  @Get('engagement/metrics')
  @ApiOperation({ summary: 'Fetch engagement metrics' })
  @ApiResponse({ status: 200, description: 'Success' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @Roles(UserRole.ADMIN)
  async fetchEngagementMetrics() {
    return this.statsService.fetchEngagementMetrics();
  }

  @Post('onboarding/events')
  @ApiOperation({ summary: 'Track onboarding event' })
  @ApiResponse({ status: 201, description: 'Created successfully' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @Roles(UserRole.ADMIN)
  trackOnboardingEvent(
    @Body() _data: TrackOnboardingEventDto,
  ) {
    return this.statsService.trackOnboardingEvent();
  }

  @Post('onboarding/state')
  @ApiOperation({ summary: 'Create onboarding state' })
  @ApiResponse({ status: 201, description: 'Created successfully' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @Roles(
    UserRole.ADMIN,
    UserRole.SCHOOL_ADMIN,
    UserRole.OWNER,
    UserRole.TEACHER,
    UserRole.STUDENT,
    UserRole.PARENT,
  )
  createOnboardingState(
    @CurrentUser() user: { userId: string },
    @Body() data: CreateOnboardingStateDto,
  ) {
    // Return a generated state with the provided data
    // Actual persistence happens via Supabase or local storage on frontend
    return {
      id: `onboarding-${Date.now()}`,
      user_id: user.userId,
      tenant_id: null, // Will be set by frontend or during tenant creation
      ...data,
      started_at: new Date().toISOString(),
      completed_at: null,
      last_updated_at: new Date().toISOString(),
      created_at: new Date().toISOString(),
    };
  }

  /**
   * Get class-level performance comparisons.
   * Used by analytics dashboard for comparing metrics across classes.
   */
  @Get('class-comparisons')
  @ApiOperation({ summary: 'Get class-level performance comparisons' })
  @ApiResponse({ status: 200, description: 'Success' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.SCHOOL_ADMIN)
  async getClassComparisons(@CurrentUser() user: { userId: string }) {
    return this.statsService.getClassComparisons(user.userId);
  }
}
