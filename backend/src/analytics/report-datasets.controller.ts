import { Controller, Get, Query, Req, UseGuards } from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { SupabaseGuard } from '../auth/supabase.guard';
import { Roles } from '../auth/roles.decorator';
import { RoleScopedRequest, RolesGuard } from '../auth/roles.guard';
import { analyticsAccessContext } from './analytics-access-scope.helper';
import {
  AttendanceReportQueryDto,
  ClassPerformanceReportQueryDto,
} from './dto/report-dataset-query.dto';
import {
  AttendanceReportResponseDto,
  ClassPerformanceReportResponseDto,
} from './dto/report-dataset-response.dto';
import {
  ATTENDANCE_REPORT_ROLES,
  CLASS_PERFORMANCE_REPORT_ROLES,
} from './report-dataset-access.helper';
import { PrivacyAnonymizedReportDto } from './report-dataset-disclosure.helper';
import { ReportDatasetsService } from './report-datasets.service';

@ApiTags('Report Datasets')
@ApiBearerAuth('supabase-jwt')
@Controller('analytics/reports')
@UseGuards(SupabaseGuard, RolesGuard)
export class ReportDatasetsController {
  constructor(private readonly reports: ReportDatasetsService) {}

  @Get('attendance')
  @ApiOperation({
    summary: 'Get a complete class attendance report for a bounded date range',
  })
  @ApiOkResponse({ type: AttendanceReportResponseDto })
  @ApiBadRequestResponse({ description: 'Invalid or over-wide date range' })
  @ApiForbiddenResponse({ description: 'Role or school scope does not match' })
  @ApiNotFoundResponse({ description: 'Class section not found' })
  @Roles(...ATTENDANCE_REPORT_ROLES)
  attendance(
    @Req() req: RoleScopedRequest,
    @Query() query: AttendanceReportQueryDto,
  ) {
    return this.reports.attendance(analyticsAccessContext(req), query);
  }

  @Get('class-performance')
  @ApiOperation({
    summary: 'Get complete class performance for one academic year',
  })
  @ApiOkResponse({ type: ClassPerformanceReportResponseDto })
  @ApiBadRequestResponse({ description: 'Invalid report query' })
  @ApiForbiddenResponse({ description: 'Role or school scope does not match' })
  @ApiNotFoundResponse({
    description: 'Class section or academic year not found',
  })
  @Roles(...CLASS_PERFORMANCE_REPORT_ROLES)
  classPerformance(
    @Req() req: RoleScopedRequest,
    @Query() query: ClassPerformanceReportQueryDto,
  ) {
    return this.reports.classPerformance(analyticsAccessContext(req), query);
  }

  @Get('attendance/anonymized')
  @ApiOperation({
    summary:
      'Get an anonymized class attendance distribution (FR-009; requires an independently reviewed disclosure analysis)',
  })
  @ApiOkResponse({ type: PrivacyAnonymizedReportDto })
  @ApiBadRequestResponse({ description: 'Invalid or over-wide date range' })
  @ApiForbiddenResponse({ description: 'Role or school scope does not match' })
  @ApiNotFoundResponse({
    description:
      'Class section not found, or the anonymized projection is not enabled (no reviewed analysis, differencing or small cohort)',
  })
  @Roles(...ATTENDANCE_REPORT_ROLES)
  anonymizedAttendance(
    @Req() req: RoleScopedRequest,
    @Query() query: AttendanceReportQueryDto,
  ) {
    return this.reports.anonymizedAttendance(
      analyticsAccessContext(req),
      query,
    );
  }
}
