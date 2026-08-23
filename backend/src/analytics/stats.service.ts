import { Injectable } from '@nestjs/common';
import { StatsDashboardService } from './stats-dashboard.service';
import { StatsMetricsService } from './stats-metrics.service';
import { StatsTenantAnalyticsService } from './stats-tenant-analytics.service';
import { StatsTrendsService } from './stats-trends.service';
import { StatsClassService } from './stats-class.service';
import { AnalyticsValidationRulesService } from './analytics-validation-rules.service';
import { UpdateValidationRulesDto } from './dto/update-validation-rules.dto';
import {
  OnboardingCaller,
  OnboardingEvent,
} from './onboarding-event-write.helper';

@Injectable()
export class StatsService {
  constructor(
    private readonly dashboardService: StatsDashboardService,
    private readonly metricsService: StatsMetricsService,
    private readonly tenantAnalyticsService: StatsTenantAnalyticsService,
    private readonly trendsService: StatsTrendsService,
    private readonly classService: StatsClassService,
    private readonly validationRulesService: AnalyticsValidationRulesService,
  ) {}

  // ── Dashboard ────────────────────────────────────────────────────────
  getTenantId(userId: string) {
    return this.dashboardService.getTenantId(userId);
  }

  getDashboardStats(userId: string, roles: string[] = []) {
    return this.dashboardService.getDashboardStats(userId, roles);
  }

  getAttendanceTrends(userId: string, days?: number) {
    return this.trendsService.getAttendanceTrends(userId, days);
  }

  getFinancialTrends(userId: string, months?: number) {
    return this.trendsService.getFinancialTrends(userId, months);
  }

  getAcademicPerformance(userId: string, termId?: string) {
    return this.dashboardService.getAcademicPerformance(userId, termId);
  }

  getOnboardingStats(userId: string) {
    return this.dashboardService.getOnboardingStats(userId);
  }

  getRecentSignups(userId: string, days?: number) {
    return this.dashboardService.getRecentSignups(userId, days);
  }

  fetchValidationRules(userId: string) {
    return this.dashboardService.fetchValidationRules(userId);
  }

  updateValidationRules(userId: string, dto: UpdateValidationRulesDto) {
    return this.validationRulesService.update(userId, dto);
  }

  calculateRealTimeUsage(userId: string) {
    return this.dashboardService.calculateRealTimeUsage(userId);
  }

  // ── Metrics ──────────────────────────────────────────────────────────
  fetchSystemHealthMetrics() {
    return this.metricsService.fetchSystemHealthMetrics();
  }

  recordSystemHealthMetric() {
    return this.metricsService.recordSystemHealthMetric();
  }

  fetchPerformanceMetrics() {
    return this.metricsService.fetchPerformanceMetrics();
  }

  recordPerformanceMetric() {
    return this.metricsService.recordPerformanceMetric();
  }

  fetchLatestUsageSnapshot() {
    return this.metricsService.fetchLatestUsageSnapshot();
  }

  getNetworkAnalytics(userId: string, organizationId: string) {
    return this.metricsService.getNetworkAnalytics(userId, organizationId);
  }

  getAttendanceByClass(tenantId: string) {
    return this.tenantAnalyticsService.getAttendanceByClass(tenantId);
  }

  getRevenueByPaymentMethod(tenantId: string) {
    return this.tenantAnalyticsService.getRevenueByPaymentMethod(tenantId);
  }

  getTopPerformers(tenantId: string) {
    return this.tenantAnalyticsService.getTopPerformers(tenantId);
  }

  fetchEngagementMetrics(tenantId: string) {
    return this.metricsService.fetchEngagementMetrics(tenantId);
  }

  getStudentEnrollmentStats(tenantId: string) {
    return this.metricsService.getStudentEnrollmentStats(tenantId);
  }

  getOnboardingFunnelData(tenantId: string) {
    return this.metricsService.getOnboardingFunnelData(tenantId);
  }

  trackOnboardingEvent(caller: OnboardingCaller, event: OnboardingEvent) {
    return this.metricsService.trackOnboardingEvent(caller, event);
  }

  // ── Class comparisons ────────────────────────────────────────────────
  getClassComparisons(userId: string) {
    return this.classService.getClassComparisons(userId);
  }
}
