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
import { NetworkAnalyticsCaller } from './network-analytics-scope.helper';
import { AnalyticsAccessContext } from './analytics-access-scope.helper';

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

  getDashboardStats(
    userId: string,
    roles: string[] = [],
    context?: AnalyticsAccessContext,
  ) {
    return this.dashboardService.getDashboardStats(userId, roles, context);
  }

  getAttendanceTrends(
    userId: string,
    days?: number,
    context?: AnalyticsAccessContext,
  ) {
    return this.trendsService.getAttendanceTrends(userId, days, context);
  }

  getFinancialTrends(
    userId: string,
    months?: number,
    context?: AnalyticsAccessContext,
  ) {
    return this.trendsService.getFinancialTrends(userId, months, context);
  }

  getAcademicPerformance(
    userId: string,
    termId?: string,
    context?: AnalyticsAccessContext,
  ) {
    return this.dashboardService.getAcademicPerformance(
      userId,
      termId,
      context,
    );
  }

  getOnboardingStats(userId: string, context?: AnalyticsAccessContext) {
    return this.dashboardService.getOnboardingStats(userId, context);
  }

  getRecentSignups(
    userId: string,
    days?: number,
    context?: AnalyticsAccessContext,
  ) {
    return this.dashboardService.getRecentSignups(userId, days, context);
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

  getNetworkAnalytics(
    userId: string,
    organizationId: string,
    caller?: NetworkAnalyticsCaller,
  ) {
    return this.metricsService.getNetworkAnalytics(
      userId,
      organizationId,
      caller,
    );
  }

  getAttendanceByClass(tenantId: string, context?: AnalyticsAccessContext) {
    return this.tenantAnalyticsService.getAttendanceByClass(tenantId, context);
  }

  getRevenueByPaymentMethod(
    tenantId: string,
    context?: AnalyticsAccessContext,
  ) {
    return this.tenantAnalyticsService.getRevenueByPaymentMethod(
      tenantId,
      context,
    );
  }

  getTopPerformers(tenantId: string, context?: AnalyticsAccessContext) {
    return this.tenantAnalyticsService.getTopPerformers(tenantId, context);
  }

  fetchEngagementMetrics(tenantId: string) {
    return this.metricsService.fetchEngagementMetrics(tenantId);
  }

  getStudentEnrollmentStats(
    tenantId: string,
    context?: AnalyticsAccessContext,
  ) {
    return this.metricsService.getStudentEnrollmentStats(tenantId, context);
  }

  getOnboardingFunnelData(tenantId: string) {
    return this.metricsService.getOnboardingFunnelData(tenantId);
  }

  trackOnboardingEvent(caller: OnboardingCaller, event: OnboardingEvent) {
    return this.metricsService.trackOnboardingEvent(caller, event);
  }

  // ── Class comparisons ────────────────────────────────────────────────
  getClassComparisons(userId: string, context?: AnalyticsAccessContext) {
    return this.classService.getClassComparisons(userId, context);
  }
}
