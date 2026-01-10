import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import { AdvancedAnalyticsService } from './advanced-analytics.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { CurrentUser } from '../auth/current-user.decorator';

interface AuthenticatedUser {
  sub: string;
  tenant_id?: string;
}

@Controller('analytics/advanced')
@UseGuards(SupabaseGuard)
export class AdvancedAnalyticsController {
  constructor(private readonly analyticsService: AdvancedAnalyticsService) {}

  @Get('performance-trends')
  async getPerformanceTrends(
    @CurrentUser() user: AuthenticatedUser,
    @Query('studentId') studentId?: string,
    @Query('termId') termId?: string,
  ) {
    return this.analyticsService.getPerformanceTrends(
      user.sub,
      studentId,
      termId,
    );
  }

  @Get('students-at-risk')
  async getStudentsAtRisk(@CurrentUser() user: AuthenticatedUser) {
    return this.analyticsService.getStudentsAtRisk(user.sub);
  }

  @Get('student-engagement')
  async getStudentEngagement(@CurrentUser() user: AuthenticatedUser) {
    return this.analyticsService.getStudentEngagement(user.sub);
  }

  @Get('overview')
  async getAdvancedAnalytics(@CurrentUser() user: AuthenticatedUser) {
    return this.analyticsService.getAdvancedAnalytics(user.sub);
  }

  @Get('class-performance')
  async getClassPerformanceComparison(
    @CurrentUser() user: AuthenticatedUser,
    @Query('academicYearId') academicYearId: string,
  ) {
    return this.analyticsService.getClassPerformanceComparison(
      user.sub,
      academicYearId,
    );
  }
}
