import { Injectable } from '@nestjs/common';
import { AdvancedPerformanceService } from './advanced-performance.service';
import { AdvancedEngagementService } from './advanced-engagement.service';
import { AdvancedClassComparisonService } from './advanced-class-comparison.service';

@Injectable()
export class AdvancedAnalyticsService {
  constructor(
    private readonly performanceService: AdvancedPerformanceService,
    private readonly engagementService: AdvancedEngagementService,
    private readonly classComparison: AdvancedClassComparisonService,
  ) {}

  getPerformanceTrends(userId: string, studentId?: string, termId?: string) {
    return this.performanceService.getPerformanceTrends(
      userId,
      studentId,
      termId,
    );
  }

  getAdvancedAnalytics(userId: string) {
    return this.performanceService.getAdvancedAnalytics(userId);
  }

  getClassPerformanceComparison(userId: string, academicYearId?: string) {
    return this.classComparison.getClassPerformanceComparison(
      userId,
      academicYearId,
    );
  }

  getStudentsAtRisk(userId: string) {
    return this.engagementService.getStudentsAtRisk(userId);
  }

  getStudentEngagement(userId: string) {
    return this.engagementService.getStudentEngagement(userId);
  }
}
