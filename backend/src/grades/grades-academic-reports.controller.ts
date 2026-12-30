import {
  Controller,
  Get,
  Param,
  Query,
  Req,
  UseGuards,
  ParseUUIDPipe,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiParam,
  ApiBearerAuth,
} from '@nestjs/swagger';
import { GradesAcademicReportsService } from './grades-academic-reports.service';
import { AssessmentCoverageQueryDto } from './dto/assessment-coverage-query.dto';
import { ProgramRequirementsQueryDto } from './dto/program-requirements-query.dto';
import { WithAssessmentsQueryDto } from './dto/with-assessments-query.dto';
import { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { ParentChildGuard } from '../common/guards/parent-child.guard';
import { LearnerGradeChannelClosedGuard } from './learner-grade-channel.guard';
import { isLearnerOnly } from './grades-learner-visibility.helper';

const STAFF_ROLES = [
  UserRole.TEACHER,
  UserRole.ADMIN,
  UserRole.SCHOOL_ADMIN,
  UserRole.PRINCIPAL,
  UserRole.HOD,
  UserRole.REGISTRAR,
  UserRole.DIRECTOR_OF_STUDIES,
] as const;

const REPORT_ROLES = [
  UserRole.TEACHER,
  UserRole.ADMIN,
  UserRole.SCHOOL_ADMIN,
  UserRole.PRINCIPAL,
  UserRole.HOD,
  UserRole.REGISTRAR,
  UserRole.PARENT,
  UserRole.STUDENT,
] as const;

/** Assessment coverage, program requirements, and recent graded assessments. */
@ApiTags('Grades')
@ApiBearerAuth('supabase-jwt')
@Controller('grades')
@UseGuards(SupabaseGuard, RolesGuard)
export class GradesAcademicReportsController {
  constructor(private readonly service: GradesAcademicReportsService) {}

  @Get('assessment-coverage')
  @Roles(...STAFF_ROLES)
  @ApiOperation({
    summary: 'Per-subject assessment coverage (graded vs total)',
  })
  assessmentCoverage(
    @Query() query: AssessmentCoverageQueryDto,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.service.assessmentCoverage(req.user.sub, query.classId);
  }

  @Get('programs/requirements')
  @Roles(...STAFF_ROLES)
  @ApiOperation({ summary: 'Program (course) requirements per tenant program' })
  programRequirements(
    @Query() query: ProgramRequirementsQueryDto,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.service.programRequirements(req.user.sub, query.programId);
  }

  @Get('student/:studentId/with-assessments')
  @Roles(...REPORT_ROLES)
  @UseGuards(LearnerGradeChannelClosedGuard, ParentChildGuard)
  @ApiOperation({ summary: 'Student recent grades with assessment detail' })
  @ApiParam({ name: 'studentId', format: 'uuid' })
  withAssessments(
    @Param('studentId', ParseUUIDPipe) studentId: string,
    @Query() query: WithAssessmentsQueryDto,
    @Req() req: AuthenticatedRequest & { userRoles?: string[] },
  ) {
    if (isLearnerOnly(req.authorizedRoles ?? req.userRoles)) {
      return this.service.recentGradesWithAssessments(
        req.user.sub,
        studentId,
        query.limit ?? 5,
        true,
      );
    }
    return this.service.recentGradesWithAssessments(
      req.user.sub,
      studentId,
      query.limit ?? 5,
    );
  }
}
