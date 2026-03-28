import { Controller, Get, Post, Body, UseGuards, Query } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth, ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsString, IsNotEmpty, IsOptional, IsObject } from 'class-validator';
import { StatsService } from './stats.service';
import { InsightsService } from './insights.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { CurrentUser } from '../auth/current-user.decorator';

class TrackOnboardingEventDto {
  @ApiProperty({ description: 'Event name' })
  @IsString()
  @IsNotEmpty()
  event: string;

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
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.SCHOOL_ADMIN)
  async getInsights(@CurrentUser() user: { userId: string; tenant_id?: string }) {
    const tenantId = user.tenant_id;
    if (!tenantId) return { insights: [] };
    return { insights: await this.insightsService.getInsights(tenantId) };
  }

  @Post('insights/refresh')
  @ApiOperation({ summary: 'Clear insights cache and regenerate' })
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.SCHOOL_ADMIN)
  async refreshInsights(@CurrentUser() user: { userId: string; tenant_id?: string }) {
    const tenantId = user.tenant_id;
    if (!tenantId) return { cleared: false };
    this.insightsService.clearCache(tenantId);
    return { cleared: true };
  }

  @Get('attendance/trends')
  @ApiOperation({ summary: 'Get attendance trends' })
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
  @Roles(UserRole.ADMIN, UserRole.SCHOOL_ADMIN)
  async getOnboardingStats(@CurrentUser() user: { userId: string }) {
    return this.statsService.getOnboardingStats(user.userId);
  }

  @Get('school/stats')
  @ApiOperation({ summary: 'Get school statistics' })
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.SCHOOL_ADMIN)
  async getSchoolStats(@CurrentUser() user: { userId: string }) {
    return this.statsService.getDashboardStats(user.userId);
  }

  @Get('signups/recent')
  @ApiOperation({ summary: 'Get recent signups' })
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
  @Roles(UserRole.ADMIN, UserRole.SCHOOL_ADMIN)
  async fetchValidationRules(@CurrentUser() user: { userId: string }) {
    return this.statsService.fetchValidationRules(user.userId);
  }

  @Get('usage/realtime')
  @ApiOperation({ summary: 'Calculate real-time usage metrics' })
  @Roles(UserRole.ADMIN, UserRole.SCHOOL_ADMIN)
  async calculateRealTimeUsage(@CurrentUser() user: { userId: string }) {
    return this.statsService.calculateRealTimeUsage(user.userId);
  }

  @Get('system/health')
  @ApiOperation({ summary: 'Fetch system health metrics' })
  @Roles(UserRole.ADMIN)
  async fetchSystemHealthMetrics() {
    return this.statsService.fetchSystemHealthMetrics();
  }

  @Get('performance/metrics')
  @ApiOperation({ summary: 'Fetch performance metrics' })
  @Roles(UserRole.ADMIN)
  async fetchPerformanceMetrics() {
    return this.statsService.fetchPerformanceMetrics();
  }

  @Get('network/analytics')
  @ApiOperation({ summary: 'Get network analytics' })
  @Roles(UserRole.PLATFORM_ADMIN)
  async getNetworkAnalytics() {
    return this.statsService.getNetworkAnalytics();
  }

  @Get('student/enrollment-stats')
  @ApiOperation({ summary: 'Get student enrollment statistics' })
  @Roles(UserRole.ADMIN)
  async getStudentEnrollmentStats() {
    return this.statsService.getStudentEnrollmentStats();
  }

  @Get('onboarding/funnel')
  @ApiOperation({ summary: 'Get onboarding funnel data' })
  @Roles(UserRole.ADMIN)
  async getOnboardingFunnelData() {
    return this.statsService.getOnboardingFunnelData();
  }

  @Get('onboarding/incomplete')
  @ApiOperation({ summary: 'Get incomplete onboarding status' })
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
  @Roles(UserRole.ADMIN, UserRole.TEACHER)
  async getAttendanceByClass() {
    return this.statsService.getAttendanceByClass();
  }

  @Get('finance/revenue-by-method')
  @ApiOperation({ summary: 'Get revenue by payment method' })
  @Roles(UserRole.ADMIN, UserRole.FINANCE)
  async getRevenueByPaymentMethod() {
    return this.statsService.getRevenueByPaymentMethod();
  }

  @Get('academic/top-performers')
  @ApiOperation({ summary: 'Get top-performing students' })
  @Roles(UserRole.ADMIN, UserRole.TEACHER)
  async getTopPerformers() {
    return this.statsService.getTopPerformers();
  }

  @Get('engagement/metrics')
  @ApiOperation({ summary: 'Fetch engagement metrics' })
  @Roles(UserRole.ADMIN)
  async fetchEngagementMetrics() {
    return this.statsService.fetchEngagementMetrics();
  }

  @Post('onboarding/events')
  @ApiOperation({ summary: 'Track onboarding event' })
  @Roles(UserRole.ADMIN)
  trackOnboardingEvent(
    @Body() _data: TrackOnboardingEventDto,
  ) {
    return this.statsService.trackOnboardingEvent();
  }

  @Post('onboarding/state')
  @ApiOperation({ summary: 'Create onboarding state' })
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
    @Body()
    data: {
      persona: string;
      current_step: number;
      total_steps: number;
      completed_steps: number[];
      skipped_steps: number[];
      correlation_id: string;
      metadata: Record<string, unknown>;
    },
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
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.SCHOOL_ADMIN)
  async getClassComparisons(@CurrentUser() user: { userId: string }) {
    return this.statsService.getClassComparisons(user.userId);
  }
}
