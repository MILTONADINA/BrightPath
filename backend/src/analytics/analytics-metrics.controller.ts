import { Controller, Get, Post, Body, UseGuards, Query } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth, ApiResponse } from '@nestjs/swagger';
import { StatsService } from './stats.service';
import { TrackOnboardingEventDto } from './analytics.controller';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { CurrentUser } from '../auth/current-user.decorator';

/**
 * Analytics Metrics Controller
 * Handles school stats, signups, system metrics, engagement, and class comparisons.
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
    @Query('days') days?: number,
  ) {
    return this.statsService.getRecentSignups(user.userId, days ? Number(days) : 30);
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
  trackOnboardingEvent(@Body() _data: TrackOnboardingEventDto) {
    return this.statsService.trackOnboardingEvent();
  }

  @Get('class-comparisons')
  @ApiOperation({ summary: 'Get class-level performance comparisons' })
  @ApiResponse({ status: 200, description: 'Success' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.SCHOOL_ADMIN)
  async getClassComparisons(@CurrentUser() user: { userId: string }) {
    return this.statsService.getClassComparisons(user.userId);
  }
}
