import {
  Controller,
  Get,
  Query,
  Req,
  UseGuards,
  ParseUUIDPipe,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
} from '@nestjs/swagger';
import { AdvancedAnalyticsService } from './advanced-analytics.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RoleScopedRequest, RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { CurrentUser } from '../auth/current-user.decorator';
import {
  FeatureEntitlementGuard,
  RequireEntitlement,
} from '../entitlements/feature-entitlement.guard';
import { analyticsAccessContext } from './analytics-access-scope.helper';
import { toReviewRequiredCueRow } from './legacy-risk-cue.helper';
import { assertAnalyticsResponseShape } from './lms-analytics-policy-guard.helper';
import { ApiAssessmentUnavailable } from '../assessments/assessment-delete-responses.decorator';
import { AdvancedAnalyticsOverviewResponse } from './advanced-analytics-overview.swagger';

interface AuthenticatedUser {
  sub: string;
  tenant_id?: string;
}

@ApiTags('Advanced Analytics')
@ApiBearerAuth('supabase-jwt')
@Controller('analytics/advanced')
@UseGuards(SupabaseGuard, RolesGuard, FeatureEntitlementGuard)
@RequireEntitlement('advanced_analytics')
@ApiAssessmentUnavailable()
export class AdvancedAnalyticsController {
  constructor(private readonly analyticsService: AdvancedAnalyticsService) {}

  @Get('performance-trends')
  @ApiOperation({ summary: 'Get student performance trends' })
  @ApiResponse({ status: 200, description: 'Performance trend data returned' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.TEACHER, UserRole.HOD)
  async getPerformanceTrends(
    @CurrentUser() user: AuthenticatedUser,
    @Req() req: RoleScopedRequest,
    // optional UUID pipes: a malformed id 400s instead of 500ing in Prisma;
    // omitting either stays valid (Prisma ignores an undefined filter).
    @Query('studentId', new ParseUUIDPipe({ optional: true }))
    studentId?: string,
    @Query('termId', new ParseUUIDPipe({ optional: true })) termId?: string,
  ) {
    return this.analyticsService.getPerformanceTrends(
      user.sub,
      studentId,
      termId,
      analyticsAccessContext(req),
    );
  }

  @Get('students-at-risk')
  @ApiOperation({ summary: 'Identify students at risk' })
  @ApiResponse({ status: 200, description: 'At-risk student list returned' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @Roles(
    UserRole.ADMIN,
    UserRole.PRINCIPAL,
    UserRole.TEACHER,
    UserRole.HOD,
    UserRole.COUNSELOR,
  )
  async getStudentsAtRisk(
    @CurrentUser() user: AuthenticatedUser,
    @Req() req: RoleScopedRequest,
  ) {
    const rows = await this.analyticsService.getStudentsAtRisk(
      user.sub,
      analyticsAccessContext(req),
    );
    // FR-007/FR-002: review-required cues only; no riskScore or riskLevel leaves the API.
    return assertAnalyticsResponseShape(
      rows.map(toReviewRequiredCueRow),
      'analytics.students-at-risk',
    );
  }

  @Get('student-engagement')
  @ApiOperation({ summary: 'Get student engagement metrics' })
  @ApiResponse({ status: 200, description: 'Engagement metrics returned' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.TEACHER, UserRole.HOD)
  async getStudentEngagement(
    @CurrentUser() user: AuthenticatedUser,
    @Req() req: RoleScopedRequest,
  ) {
    return this.analyticsService.getStudentEngagement(
      user.sub,
      analyticsAccessContext(req),
    );
  }

  @Get('overview')
  @ApiOperation({ summary: 'Get advanced analytics overview' })
  @AdvancedAnalyticsOverviewResponse()
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.HOD)
  async getAdvancedAnalytics(
    @CurrentUser() user: AuthenticatedUser,
    @Req() req: RoleScopedRequest,
  ) {
    return this.analyticsService.getAdvancedAnalytics(
      user.sub,
      analyticsAccessContext(req),
    );
  }

  @Get('class-performance')
  @ApiOperation({ summary: 'Compare class performance across academic year' })
  @ApiResponse({
    status: 200,
    description: 'Class performance comparison returned',
  })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.TEACHER, UserRole.HOD)
  async getClassPerformanceComparison(
    @CurrentUser() user: AuthenticatedUser,
    @Req() req: RoleScopedRequest,
    // optional:true keeps the "omitted → all sections" behavior while 400ing a
    // malformed UUID instead of letting Postgres 22P02 surface as a 500.
    @Query('academicYearId', new ParseUUIDPipe({ optional: true }))
    academicYearId?: string,
  ) {
    return this.analyticsService.getClassPerformanceComparison(
      user.sub,
      academicYearId,
      analyticsAccessContext(req),
    );
  }
}
