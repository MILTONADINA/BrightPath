import { Module } from '@nestjs/common';
import { AnalyticsController } from './analytics.controller';
import { AnalyticsOnboardingController } from './analytics-onboarding.controller';
import { AnalyticsOnboardingStateService } from './analytics-onboarding-state.service';
import { AnalyticsMetricsController } from './analytics-metrics.controller';
import { AnalyticsPlatformMetricsController } from './analytics-platform-metrics.controller';
import { RoleGrantsModule } from '../auth/role-grants/role-grants.module';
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
import { ParticipationDefinitionLifecycleModule } from './participation-definition-lifecycle.module';
import { EntitlementsModule } from '../entitlements/entitlements.module';
import { ReportDatasetsController } from './report-datasets.controller';
import { ReportDatasetsService } from './report-datasets.service';
import { RecognitionController } from './recognition.controller';
import { RecognitionAwardsService } from './recognition-awards.service';
import { RecognitionPrismaStore } from './recognition-prisma.store';
import { RecognitionAudienceController } from './recognition-audience.controller';
import {
  RECOGNITION_AUDIENCE_STORE,
  RecognitionAudienceService,
} from './recognition-audience.service';
import { RecognitionAudiencePrismaStore } from './recognition-audience-prisma.store';
import { RecognitionDefinitionsController } from './recognition-definitions.controller';
import {
  RECOGNITION_DEFINITION_STORE,
  RecognitionDefinitionsService,
} from './recognition-definitions.service';
import { RecognitionDefinitionPrismaStore } from './recognition-definition-prisma.store';
import { RECOGNITION_STORE } from './lms-analytics-recognition.helper';
import { SupportCuesController } from './support-cues.controller';
import { SupportCuesReviewController } from './support-cues-review.controller';
import { SupportCuesService, SUPPORT_CUE_STORE } from './support-cues.service';
import { SupportCueGenerationService } from './support-cue-generation.service';
import { SupportCuesPrismaStore } from './support-cues-prisma.store';
import { AnalyticsCollectionPolicyController } from './analytics-collection-policy.controller';
import {
  AnalyticsCollectionPolicyService,
  COLLECTION_POLICY_STORE,
} from './analytics-collection-policy.service';
import { AnalyticsCollectionPolicyPrismaStore } from './analytics-collection-policy-prisma.store';
import { LearnerIndicatorViewController } from './learner-indicator-view.controller';
import { LearnerIndicatorViewService } from './learner-indicator-view.service';
import { ParticipationIndicatorsController } from './participation-indicators.controller';
import {
  ParticipationIndicatorsService,
  PARTICIPATION_INDICATOR_STORE,
} from './participation-indicators.service';
import { ParticipationIndicatorPrismaStore } from './participation-indicator-prisma.store';
import { ParticipationContestsController } from './participation-contests.controller';
import { ParticipationIndicatorContestsController } from './participation-indicator-contests.controller';
import { AnalyticsCapabilityGrantSource } from './analytics-capability.guard';
import { StoredSupportCueGrantSource } from './stored-support-cue-grant.source';
import {
  IndicatorWriteGate,
  StoredIndicatorWriteGate,
} from './participation-indicator-write.gate';
import {
  ParticipationContestsService,
  PARTICIPATION_CONTEST_STORE,
} from './participation-contests.service';
import { ParticipationContestPrismaStore } from './participation-contest-prisma.store';
import { ProviderDataExchangeDiagnosticsController } from './provider-data-exchange-diagnostics.controller';
import { ProviderDataExchangeDiagnosticsService } from './provider-data-exchange-diagnostics.service';
import { DiagnosticsProfileRefresherService } from '../common/monitoring/diagnostics-profile-refresher.service';

@Module({
  imports: [
    RoleGrantsModule,
    PrismaModule,
    EntitlementsModule,
    ParticipationDefinitionLifecycleModule,
  ],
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
    RecognitionController,
    RecognitionAudienceController,
    RecognitionDefinitionsController,
    SupportCuesController,
    SupportCuesReviewController,
    AnalyticsCollectionPolicyController,
    ParticipationIndicatorsController,
    LearnerIndicatorViewController,
    ParticipationContestsController,
    ParticipationIndicatorContestsController,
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
    RecognitionAwardsService,
    { provide: RECOGNITION_STORE, useClass: RecognitionPrismaStore },
    RecognitionAudienceService,
    {
      provide: RECOGNITION_AUDIENCE_STORE,
      useClass: RecognitionAudiencePrismaStore,
    },
    RecognitionDefinitionsService,
    {
      provide: RECOGNITION_DEFINITION_STORE,
      useClass: RecognitionDefinitionPrismaStore,
    },
    SupportCuesService,
    SupportCueGenerationService,
    { provide: SUPPORT_CUE_STORE, useClass: SupportCuesPrismaStore },
    AnalyticsCollectionPolicyService,
    {
      provide: COLLECTION_POLICY_STORE,
      useClass: AnalyticsCollectionPolicyPrismaStore,
    },
    ParticipationIndicatorsService,
    LearnerIndicatorViewService,
    { provide: IndicatorWriteGate, useClass: StoredIndicatorWriteGate },
    {
      provide: PARTICIPATION_INDICATOR_STORE,
      useClass: ParticipationIndicatorPrismaStore,
    },
    ParticipationContestsService,
    {
      provide: PARTICIPATION_CONTEST_STORE,
      useClass: ParticipationContestPrismaStore,
    },
    // Feature 30 FR-072: the stored grant opens the support cue review queue
    // only; every other capability-gated route still refuses.
    {
      provide: AnalyticsCapabilityGrantSource,
      useClass: StoredSupportCueGrantSource,
    },
  ],
})
export class AnalyticsModule {}
