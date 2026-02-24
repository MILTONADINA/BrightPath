import { Controller, Get, Post, Body, UseGuards, Query } from '@nestjs/common';
import { StatsService } from './stats.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { CurrentUser } from '../auth/current-user.decorator';

@Controller('analytics')
@UseGuards(SupabaseGuard, RolesGuard)
export class AnalyticsController {
  constructor(private readonly statsService: StatsService) {}

  @Get('dashboard/stats')
  @Roles(
    UserRole.ADMIN,
    UserRole.TEACHER,
    UserRole.PRINCIPAL,
    UserRole.SCHOOL_ADMIN,
  )
  async getDashboardStats(@CurrentUser() user: { userId: string }) {
    return this.statsService.getDashboardStats(user.userId);
  }

  @Get('attendance/trends')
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
  @Roles(UserRole.ADMIN, UserRole.SCHOOL_ADMIN)
  async getOnboardingStats(@CurrentUser() user: { userId: string }) {
    return this.statsService.getOnboardingStats(user.userId);
  }

  @Get('school/stats')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.SCHOOL_ADMIN)
  async getSchoolStats(@CurrentUser() user: { userId: string }) {
    return this.statsService.getDashboardStats(user.userId);
  }

  @Get('signups/recent')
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
  @Roles(UserRole.ADMIN, UserRole.SCHOOL_ADMIN)
  async fetchValidationRules(@CurrentUser() user: { userId: string }) {
    return this.statsService.fetchValidationRules(user.userId);
  }

  @Get('usage/realtime')
  @Roles(UserRole.ADMIN, UserRole.SCHOOL_ADMIN)
  async calculateRealTimeUsage(@CurrentUser() user: { userId: string }) {
    return this.statsService.calculateRealTimeUsage(user.userId);
  }

  // Stubs/Placeholders mapped to endpoints (no async - no await used)
  @Get('system/health')
  @Roles(UserRole.ADMIN)
  fetchSystemHealthMetrics() {
    return [];
  }

  @Get('performance/metrics')
  @Roles(UserRole.ADMIN)
  fetchPerformanceMetrics() {
    return [];
  }

  @Get('network/analytics')
  @Roles(UserRole.PLATFORM_ADMIN) // Assuming platform admin
  getNetworkAnalytics() {
    return null;
  }

  @Get('student/enrollment-stats')
  @Roles(UserRole.ADMIN)
  getStudentEnrollmentStats() {
    return { total: 0, byGrade: [] };
  }

  @Get('onboarding/funnel')
  @Roles(UserRole.ADMIN)
  getOnboardingFunnelData() {
    return null;
  }

  @Get('onboarding/incomplete')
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
  @Roles(UserRole.ADMIN, UserRole.TEACHER)
  getAttendanceByClass() {
    return [];
  }

  @Get('finance/revenue-by-method')
  @Roles(UserRole.ADMIN, UserRole.FINANCE)
  getRevenueByPaymentMethod() {
    return {};
  }

  @Get('academic/top-performers')
  @Roles(UserRole.ADMIN, UserRole.TEACHER)
  getTopPerformers() {
    return [];
  }

  @Get('engagement/metrics')
  @Roles(UserRole.ADMIN)
  fetchEngagementMetrics() {
    return [];
  }

  @Post('onboarding/events')
  @Roles(UserRole.ADMIN)
  trackOnboardingEvent(
    @Body() _data: { event: string; metadata?: Record<string, unknown> },
  ) {
    return { success: true };
  }

  @Post('onboarding/state')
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
}
