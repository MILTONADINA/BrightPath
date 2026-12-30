import {
  Body,
  Controller,
  Get,
  Param,
  Post,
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
import { GradesAcademicStandingService } from './grades-academic-standing.service';
import { CalculateGpaDto } from './dto/calculate-gpa.dto';
import { TermFilterQueryDto } from './dto/term-filter-query.dto';
import { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { ParentChildGuard } from '../common/guards/parent-child.guard';
import { LearnerGradeChannelClosedGuard } from './learner-grade-channel.guard';
import { isLearnerOnly } from './grades-learner-visibility.helper';

const READ_ROLES = [
  UserRole.TEACHER,
  UserRole.ADMIN,
  UserRole.SCHOOL_ADMIN,
  UserRole.PRINCIPAL,
  UserRole.HOD,
  UserRole.REGISTRAR,
  UserRole.DIRECTOR_OF_STUDIES,
  UserRole.PARENT,
  UserRole.STUDENT,
] as const;

const WRITE_ROLES = [
  UserRole.ADMIN,
  UserRole.SCHOOL_ADMIN,
  UserRole.PRINCIPAL,
  UserRole.HOD,
  UserRole.REGISTRAR,
  UserRole.DIRECTOR_OF_STUDIES,
] as const;

/** GPA records, current standing, live GPA calculation, and performance. */
@ApiTags('Grades')
@ApiBearerAuth('supabase-jwt')
@Controller('grades')
@UseGuards(SupabaseGuard, RolesGuard)
export class GradesAcademicStandingController {
  constructor(private readonly service: GradesAcademicStandingService) {}

  // GPA is derived from grades: FR-014 shows no learner/guardian a grade in the
  // first profile, so the F-1 guard refuses a learner-only session first.
  @Get('me/gpa')
  @Roles(UserRole.STUDENT)
  @UseGuards(LearnerGradeChannelClosedGuard)
  @ApiOperation({ summary: "The authenticated student's stored GPA records" })
  myGpaRecords(@Req() req: AuthenticatedRequest) {
    return this.service.myGpaRecords(req.user.sub);
  }

  @Get('students/:studentId/gpa')
  @Roles(...READ_ROLES)
  @UseGuards(LearnerGradeChannelClosedGuard, ParentChildGuard)
  @ApiOperation({ summary: "A student's stored program GPA records" })
  @ApiParam({ name: 'studentId', format: 'uuid' })
  gpaRecords(
    @Param('studentId', ParseUUIDPipe) studentId: string,
    @Req() req: AuthenticatedRequest & { userRoles?: string[] },
  ) {
    return this.service.gpaRecords(
      req.user.sub,
      studentId,
      isLearnerOnly(req.authorizedRoles ?? req.userRoles),
    );
  }

  @Get('students/:studentId/gpa/current')
  @Roles(...READ_ROLES)
  @UseGuards(LearnerGradeChannelClosedGuard, ParentChildGuard)
  @ApiOperation({ summary: "A student's current (active-program) GPA" })
  @ApiParam({ name: 'studentId', format: 'uuid' })
  currentGpa(
    @Param('studentId', ParseUUIDPipe) studentId: string,
    @Req() req: AuthenticatedRequest & { userRoles?: string[] },
  ) {
    return this.service.currentGpa(
      req.user.sub,
      studentId,
      isLearnerOnly(req.authorizedRoles ?? req.userRoles),
    );
  }

  @Post('students/:studentId/gpa/calculate')
  @Roles(...WRITE_ROLES)
  @ApiOperation({ summary: 'Compute a GPA from course enrollments' })
  @ApiParam({ name: 'studentId', format: 'uuid' })
  calculateGpa(
    @Param('studentId', ParseUUIDPipe) studentId: string,
    @Body() dto: CalculateGpaDto,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.service.calculateGpa(req.user.sub, studentId, dto);
  }

  @Get('students/:studentId/performance')
  @Roles(...READ_ROLES)
  @UseGuards(LearnerGradeChannelClosedGuard, ParentChildGuard)
  @ApiOperation({ summary: 'Per-term academic performance summary' })
  @ApiParam({ name: 'studentId', format: 'uuid' })
  performance(
    @Param('studentId', ParseUUIDPipe) studentId: string,
    @Query() query: TermFilterQueryDto,
    @Req() req: AuthenticatedRequest & { userRoles?: string[] },
  ) {
    if (isLearnerOnly(req.authorizedRoles ?? req.userRoles)) {
      return this.service.performance(
        req.user.sub,
        studentId,
        query.termId,
        true,
      );
    }
    return this.service.performance(req.user.sub, studentId, query.termId);
  }
}
