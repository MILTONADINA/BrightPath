import {
  Body,
  Controller,
  Get,
  Param,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import type { RoleScopedRequest } from '../auth/roles.guard';
import { universityAuthorizationContext } from './university-authorization-context.helper';
import { UniversityExamReportsService } from './university-exam-reports.service';
import { UniversityExamReportPolicyService } from './university-exam-report-policy.service';
import {
  ExamReportKindParamDto,
  ExamReportPageQueryDto,
  RecordReportPolicyDto,
} from './dto/university-exam-report.dto';
import { EXAM_ADMIN_ROLES } from './university-exams.roles';
import { RequiresExamCapability } from './university-exam-capability.guard';
import {
  UniversityExamReportPolicyView,
  UniversityExamReportView,
} from './dto/university-exam-results-response.dto';

/** Suppression policy is set by senior authority only (FR-020). */
const REPORT_POLICY_ROLES = [UserRole.VICE_CHANCELLOR, UserRole.DEAN] as const;

@ApiTags('University')
@ApiBearerAuth('supabase-jwt')
@Controller('university/exams')
@UseGuards(SupabaseGuard, RolesGuard)
export class UniversityExamReportsController {
  constructor(
    private readonly reports: UniversityExamReportsService,
    private readonly policies: UniversityExamReportPolicyService,
  ) {}

  @Post('report-policies')
  @Roles(...REPORT_POLICY_ROLES)
  @RequiresExamCapability('EXAM_CONFIG_ADMINISTER')
  @ApiOperation({
    summary: 'Record a versioned small-cohort suppression policy (FR-020)',
  })
  @ApiResponse({
    status: 201,
    type: UniversityExamReportPolicyView,
    description: 'Policy version recorded',
  })
  recordPolicy(
    @Body() dto: RecordReportPolicyDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.policies.recordPolicy(universityAuthorizationContext(req), dto);
  }

  @Get('reports/:kind')
  @Roles(...EXAM_ADMIN_ROLES)
  @ApiOperation({
    summary:
      'Exam report of a closed kind with scope, source version, denominator, completeness and suppression (FR-020)',
  })
  @ApiResponse({
    status: 200,
    type: UniversityExamReportView,
    description: 'Report envelope',
  })
  @ApiResponse({
    status: 400,
    description: 'Kind is not in the report catalogue',
  })
  report(
    @Param() params: ExamReportKindParamDto,
    @Query() query: ExamReportPageQueryDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.reports.report(
      universityAuthorizationContext(req),
      params.kind,
      query.limit,
    );
  }
}
