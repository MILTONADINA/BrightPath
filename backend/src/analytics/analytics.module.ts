import { Module } from '@nestjs/common';
import { AnalyticsController } from './analytics.controller';
import { AnalyticsOnboardingController } from './analytics-onboarding.controller';
import { AnalyticsOnboardingStateService } from './analytics-onboarding-state.service';
import { AnalyticsMetricsController } from './analytics-metrics.controller';
import { AnalyticsPlatformMetricsController } from './analytics-platform-metrics.controller';
import { AnalyticsEngagementController } from './analytics-engagement.controller';
import { AnalyticsActivityController } from './analytics-activity.controller';
import { AnalyticsGradeLevelsController } from './analytics-grade-levels.controller';
import { StatsGradeLevelsService } from './stats-grade-levels.service';
import { ReportTemplatesController } from './report-templates.controller';
import { ReportTemplatesService } from './report-templates.service';
import { ReportsReportCardController } from './reports-report-card.controller';
import { ReportsReportCardService } from './reports-report-card.service';
import { RiskAlertsController } from './risk-alerts.controller';
import { RiskAlertsService } from './risk-alerts.service';
import { ActivityFeedService } from './activity-feed.service';
import { StatsService } from './stats.service';
import { StatsDashboardService } from './stats-dashboard.service';
import { AnalyticsValidationRulesService } from './analytics-validation-rules.service';
import { UsageMetricsService } from './usage-metrics.service';
import { StatsMetricsService } from './stats-metrics.service';
import { StatsTenantAnalyticsService } from './stats-tenant-analytics.service';
import { StatsTrendsService } from './stats-trends.service';
import { StatsClassService } from './stats-class.service';
import { AdvancedAnalyticsController } from './advanced-analytics.controller';
import { AdvancedAnalyticsService } from './advanced-analytics.service';
import { AnalyticsChartsController } from './analytics-charts.controller';
import { AnalyticsChartsService } from './analytics-charts.service';
import { AttendanceBreakdownService } from './attendance-breakdown.service';
import { AttendanceSummaryService } from './attendance-summary.service';
import { CoursePerformanceService } from './course-performance.service';
import { AdvancedPerformanceService } from './advanced-performance.service';
import { AdvancedClassComparisonService } from './advanced-class-comparison.service';
import { AdvancedEngagementService } from './advanced-engagement.service';
import { InsightsService } from './insights.service';
import { InsightsGeminiService } from './insights-gemini.service';
import { AnalyticsRiskController } from './analytics-risk.controller';
import { AnalyticsRiskService } from './analytics-risk.service';
import { AnalyticsPredictiveController } from './analytics-predictive.controller';
import { AnalyticsPredictiveService } from './analytics-predictive.service';
import { AnalyticsListsService } from './analytics-lists.service';
import { PrismaModule } from '../prisma/prisma.module';
import { EntitlementsModule } from '../entitlements/entitlements.module';
import { ReportDatasetsController } from './report-datasets.controller';
import { ReportDatasetsService } from './report-datasets.service';
import { ProviderDataExchangeDiagnosticsController } from './provider-data-exchange-diagnostics.controller';
import { ProviderDataExchangeDiagnosticsService } from './provider-data-exchange-diagnostics.service';
import { DiagnosticsProfileRefresherService } from '../common/monitoring/diagnostics-profile-refresher.service';

@Module({
  imports: [PrismaModule, EntitlementsModule],
  controllers: [
    ProviderDataExchangeDiagnosticsController,
    AnalyticsController,
    AnalyticsOnboardingController,
    AnalyticsMetricsController,
    AnalyticsPlatformMetricsController,
    AnalyticsEngagementController,
    AnalyticsActivityController,
    ReportTemplatesController,
    ReportsReportCardController,
    RiskAlertsController,
    AdvancedAnalyticsController,
    AnalyticsChartsController,
    AnalyticsGradeLevelsController,
    AnalyticsRiskController,
    AnalyticsPredictiveController,
    ReportDatasetsController,
  ],
  providers: [
    ProviderDataExchangeDiagnosticsService,
    DiagnosticsProfileRefresherService,
    ActivityFeedService,
    StatsService,
    AnalyticsOnboardingStateService,
    AnalyticsValidationRulesService,
    StatsDashboardService,
    UsageMetricsService,
    StatsMetricsService,
    StatsTenantAnalyticsService,
    StatsTrendsService,
    StatsClassService,
    StatsGradeLevelsService,
    AdvancedAnalyticsService,
    AnalyticsChartsService,
    AttendanceBreakdownService,
    AttendanceSummaryService,
    CoursePerformanceService,
    AdvancedPerformanceService,
    AdvancedClassComparisonService,
    AdvancedEngagementService,
    InsightsService,
    InsightsGeminiService,
    ReportTemplatesService,
    ReportsReportCardService,
    RiskAlertsService,
    AnalyticsRiskService,
    AnalyticsPredictiveService,
    AnalyticsListsService,
    ReportDatasetsService,
  ],
})
export class AnalyticsModule {}
