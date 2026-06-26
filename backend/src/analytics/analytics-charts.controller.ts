import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiBearerAuth,
  ApiResponse,
  ApiPropertyOptional,
} from '@nestjs/swagger';
import { IsOptional, IsUUID } from 'class-validator';
import { AnalyticsChartsService } from './analytics-charts.service';
import { AttendanceBreakdownService } from './attendance-breakdown.service';
import { CoursePerformanceService } from './course-performance.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { CurrentUser } from '../auth/current-user.decorator';

export class StudentPerformanceChartQueryDto {
  @ApiPropertyOptional({ description: 'Filter by class section id' })
  @IsOptional()
  @IsUUID()
  classId?: string;

  @ApiPropertyOptional({ description: 'Filter by subject id' })
  @IsOptional()
  @IsUUID()
  subjectId?: string;
}

/**
 * Analytics Charts Controller
 * Serves the portal Analytics dashboard chart-data endpoints
 * (StudentPerformanceChart, EnrollmentChart).
 */
@ApiTags('Analytics')
@ApiBearerAuth('supabase-jwt')
@Controller('analytics/charts')
@UseGuards(SupabaseGuard, RolesGuard)
export class AnalyticsChartsController {
  constructor(
    private readonly chartsService: AnalyticsChartsService,
    private readonly attendanceBreakdownService: AttendanceBreakdownService,
    private readonly coursePerformanceService: CoursePerformanceService,
  ) {}

  @Get('student-performance')
  @ApiOperation({ summary: 'Per-subject average score data for the bar chart' })
  @ApiResponse({ status: 200, description: 'Success' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @Roles(
    UserRole.ADMIN,
    UserRole.TEACHER,
    UserRole.PRINCIPAL,
    UserRole.SCHOOL_ADMIN,
    UserRole.HOD,
  )
  async getStudentPerformanceChart(
    @CurrentUser() user: { userId: string },
    @Query() query: StudentPerformanceChartQueryDto,
  ) {
    return this.chartsService.getStudentPerformanceChart(user.userId, {
      classId: query.classId,
      subjectId: query.subjectId,
    });
  }

  @Get('grade-distribution')
  @ApiOperation({ summary: 'Letter-grade distribution for the bar chart' })
  @ApiResponse({ status: 200, description: 'Success' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @Roles(
    UserRole.ADMIN,
    UserRole.TEACHER,
    UserRole.PRINCIPAL,
    UserRole.SCHOOL_ADMIN,
    UserRole.HOD,
  )
  async getGradeDistributionChart(
    @CurrentUser() user: { userId: string },
    @Query() query: StudentPerformanceChartQueryDto,
  ) {
    return this.chartsService.getGradeDistributionChart(user.userId, {
      classId: query.classId,
      subjectId: query.subjectId,
    });
  }

  @Get('attendance-breakdown')
  @ApiOperation({
    summary: 'Present/absent/late attendance breakdown for the stats card',
  })
  @ApiResponse({ status: 200, description: 'Success' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @Roles(
    UserRole.ADMIN,
    UserRole.TEACHER,
    UserRole.PRINCIPAL,
    UserRole.SCHOOL_ADMIN,
    UserRole.HOD,
  )
  async getAttendanceBreakdown(@CurrentUser() user: { userId: string }) {
    return this.attendanceBreakdownService.getAttendanceBreakdown(user.userId);
  }

  @Get('course-performance')
  @ApiOperation({
    summary: 'Per-subject average plus period-over-period trend for the card',
  })
  @ApiResponse({ status: 200, description: 'Success' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @Roles(
    UserRole.ADMIN,
    UserRole.TEACHER,
    UserRole.PRINCIPAL,
    UserRole.SCHOOL_ADMIN,
    UserRole.HOD,
  )
  async getCoursePerformance(
    @CurrentUser() user: { userId: string },
    @Query() query: StudentPerformanceChartQueryDto,
  ) {
    return this.coursePerformanceService.getCoursePerformance(user.userId, {
      classId: query.classId,
      subjectId: query.subjectId,
    });
  }

  @Get('enrollment')
  @ApiOperation({ summary: 'Monthly enrollment counts for the area chart' })
  @ApiResponse({ status: 200, description: 'Success' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.SCHOOL_ADMIN)
  async getEnrollmentChart(
    @CurrentUser() user: { userId: string },
    @Query('months') months?: string,
  ) {
    const parsed = months ? Number(months) : 12;
    const window =
      Number.isFinite(parsed) && parsed > 0 ? Math.min(parsed, 24) : 12;
    return this.chartsService.getEnrollmentChart(user.userId, window);
  }
}
