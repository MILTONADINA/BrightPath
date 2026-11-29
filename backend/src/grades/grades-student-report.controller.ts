import {
  Controller,
  Get,
  Param,
  Query,
  UseGuards,
  Req,
  ParseUUIDPipe,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiParam,
  ApiBearerAuth,
} from '@nestjs/swagger';
import { StudentStatsQueryDto } from './dto/student-stats-query.dto';
import { GradesStudentReportService } from './grades-student-report.service';
import { GradesStudentStatsService } from './grades-student-stats.service';
import { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { ParentChildGuard } from '../common/guards/parent-child.guard';
import { LearnerGradeChannelClosedGuard } from './learner-grade-channel.guard';
import { isLearnerOnly } from './grades-learner-visibility.helper';
import { ApiAssessmentUnavailable } from '../assessments/assessment-delete-responses.decorator';

const REPORT_ROLES = [
  UserRole.TEACHER,
  UserRole.ADMIN,
  UserRole.SCHOOL_ADMIN,
  UserRole.PRINCIPAL,
  UserRole.DEPUTY_ACADEMICS,
  UserRole.DIRECTOR_OF_STUDIES,
  UserRole.HOD,
  UserRole.PARENT,
  UserRole.STUDENT,
] as const;

/** Parent/student grade summaries (card + per-term subject performance). */
@ApiTags('Grades')
@ApiBearerAuth('supabase-jwt')
@Controller('grades')
@UseGuards(SupabaseGuard, RolesGuard)
@ApiAssessmentUnavailable()
export class GradesStudentReportController {
  constructor(
    private readonly reportService: GradesStudentReportService,
    private readonly statsService: GradesStudentStatsService,
  ) {}

  @Get('student/:studentId/stats')
  @Roles(...REPORT_ROLES)
  @UseGuards(LearnerGradeChannelClosedGuard, ParentChildGuard)
  @ApiOperation({
    summary: 'Aggregate stats for the student dashboard card',
  })
  @ApiParam({ name: 'studentId', format: 'uuid' })
  studentStats(
    @Param('studentId', ParseUUIDPipe) studentId: string,
    @Query() query: StudentStatsQueryDto,
    @Req() req: AuthenticatedRequest & { userRoles?: string[] },
  ) {
    const caller = {
      userId: req.user.sub,
      roles: req.authorizedRoles ?? req.userRoles ?? [],
    };
    if (isLearnerOnly(req.authorizedRoles ?? req.userRoles)) {
      return this.statsService.studentStats(
        req.user.sub,
        studentId,
        query.termId,
        true,
        caller,
      );
    }
    return this.statsService.studentStats(
      req.user.sub,
      studentId,
      query.termId,
      false,
      caller,
    );
  }

  @Get('student/:studentId/card')
  @Roles(...REPORT_ROLES)
  @UseGuards(LearnerGradeChannelClosedGuard, ParentChildGuard)
  @ApiOperation({ summary: 'Student grade card (per-subject averages)' })
  @ApiParam({ name: 'studentId', format: 'uuid' })
  studentGradeCard(
    @Param('studentId', ParseUUIDPipe) studentId: string,
    @Req() req: AuthenticatedRequest & { userRoles?: string[] },
  ) {
    const caller = {
      userId: req.user.sub,
      roles: req.authorizedRoles ?? req.userRoles ?? [],
    };
    if (isLearnerOnly(req.authorizedRoles ?? req.userRoles)) {
      return this.reportService.gradeCard(
        req.user.sub,
        studentId,
        true,
        caller,
      );
    }
    return this.reportService.gradeCard(req.user.sub, studentId, false, caller);
  }

  @Get('student/:studentId/subject-performance')
  @Roles(...REPORT_ROLES)
  @UseGuards(LearnerGradeChannelClosedGuard, ParentChildGuard)
  @ApiOperation({
    summary: 'Per-subject term performance (no class position, FR-001)',
  })
  @ApiParam({ name: 'studentId', format: 'uuid' })
  studentSubjectPerformance(
    @Param('studentId', ParseUUIDPipe) studentId: string,
    @Req() req: AuthenticatedRequest & { userRoles?: string[] },
  ) {
    const caller = {
      userId: req.user.sub,
      roles: req.authorizedRoles ?? req.userRoles ?? [],
    };
    if (isLearnerOnly(req.authorizedRoles ?? req.userRoles)) {
      return this.reportService.subjectPerformance(
        req.user.sub,
        studentId,
        true,
        caller,
      );
    }
    return this.reportService.subjectPerformance(
      req.user.sub,
      studentId,
      false,
      caller,
    );
  }
}
