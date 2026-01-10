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
  async getDashboardStats(@CurrentUser() user: { id: string }) {
    return this.statsService.getDashboardStats(user.id);
  }

  @Get('attendance/trends')
  @Roles(
    UserRole.ADMIN,
    UserRole.TEACHER,
    UserRole.PRINCIPAL,
    UserRole.SCHOOL_ADMIN,
  )
  async getAttendanceTrends(
    @CurrentUser() user: { id: string },
    @Query('days') days?: number,
  ) {
    return this.statsService.getAttendanceTrends(
      user.id,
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
    @CurrentUser() user: { id: string },
    @Query('months') months?: number,
  ) {
    return this.statsService.getFinancialTrends(
      user.id,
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
    @CurrentUser() user: { id: string },
    @Query('termId') termId?: string,
  ) {
    return this.statsService.getAcademicPerformance(user.id, termId);
  }

  @Get('onboarding/stats')
  @Roles(UserRole.ADMIN, UserRole.SCHOOL_ADMIN)
  async getOnboardingStats(@CurrentUser() user: { id: string }) {
    return this.statsService.getOnboardingStats(user.id);
  }

  @Get('school/stats')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.SCHOOL_ADMIN)
  async getSchoolStats(@CurrentUser() user: { id: string }) {
    return this.statsService.getDashboardStats(user.id);
  }

  @Get('signups/recent')
  @Roles(UserRole.ADMIN, UserRole.SCHOOL_ADMIN)
  async getRecentSignups(
    @CurrentUser() user: { id: string },
    @Query('days') days?: number,
  ) {
    return this.statsService.getRecentSignups(
      user.id,
      days ? Number(days) : 30,
    );
  }

  @Get('validation-rules')
  @Roles(UserRole.ADMIN, UserRole.SCHOOL_ADMIN)
  async fetchValidationRules(@CurrentUser() user: { id: string }) {
    return this.statsService.fetchValidationRules(user.id);
  }

  @Get('usage/realtime')
  @Roles(UserRole.ADMIN, UserRole.SCHOOL_ADMIN)
  async calculateRealTimeUsage(@CurrentUser() user: { id: string }) {
    return this.statsService.calculateRealTimeUsage(user.id);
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
}
