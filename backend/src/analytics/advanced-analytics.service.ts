import { Injectable } from '@nestjs/common';
import { AdvancedPerformanceService } from './advanced-performance.service';
import { AdvancedEngagementService } from './advanced-engagement.service';
import { AdvancedClassComparisonService } from './advanced-class-comparison.service';
import { AnalyticsAccessContext } from './analytics-access-scope.helper';

@Injectable()
export class AdvancedAnalyticsService {
  constructor(
    private readonly performanceService: AdvancedPerformanceService,
    private readonly engagementService: AdvancedEngagementService,
    private readonly classComparison: AdvancedClassComparisonService,
  ) {}

  getPerformanceTrends(
    userId: string,
    studentId?: string,
    termId?: string,
    context?: AnalyticsAccessContext,
  ) {
    return this.performanceService.getPerformanceTrends(
      userId,
      studentId,
      termId,
      context,
    );
  }

  getAdvancedAnalytics(userId: string, context?: AnalyticsAccessContext) {
    return this.performanceService.getAdvancedAnalytics(userId, context);
  }

  getClassPerformanceComparison(
    userId: string,
    academicYearId?: string,
    context?: AnalyticsAccessContext,
  ) {
    return this.classComparison.getClassPerformanceComparison(
      userId,
      academicYearId,
      context,
    );
  }

  getStudentsAtRisk(userId: string, context?: AnalyticsAccessContext) {
    return this.engagementService.getStudentsAtRisk(userId, context);
  }

  getStudentEngagement(userId: string, context?: AnalyticsAccessContext) {
    return this.engagementService.getStudentEngagement(userId, context);
  }
}
