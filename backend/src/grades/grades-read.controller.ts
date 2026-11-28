import {
  Controller,
  Get,
  Param,
  Query,
  UseGuards,
  Req,
  ParseUUIDPipe,
  ForbiddenException,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiParam,
  ApiBearerAuth,
  ApiUnauthorizedResponse,
  ApiForbiddenResponse,
} from '@nestjs/swagger';
import { GradesService } from './grades.service';
import { GradesQueryDto } from './dto/grades-query.dto';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard, type RoleScopedRequest } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { ParentChildGuard } from '../common/guards/parent-child.guard';
import { LearnerGradeChannelClosedGuard } from './learner-grade-channel.guard';
import { GRADE_LIST_ROLES } from './grades-read.roles';
import {
  gradeRouteCaller,
  learnerOnlyGradeRoute,
} from './grades-route-caller.helper';
import { requireTenantId } from '../common/require-tenant-id';

@ApiTags('Grades')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('grades')
@UseGuards(SupabaseGuard, RolesGuard)
export class GradesReadController {
  constructor(private readonly gradesService: GradesService) {}

  // ============ GRADE READS ============

  @Get()
  @Roles(...GRADE_LIST_ROLES)
  // ParentChildGuard forces a parent/student caller who passes ?studentId to be
  // linked to that student (the guard reads req.query.studentId). Combined with
  // the studentId-required check below, this prevents parents/students from
  // reading other in-tenant students' grades via the unfiltered list route.
  @UseGuards(LearnerGradeChannelClosedGuard, ParentChildGuard)
  @ApiOperation({ summary: 'List grades with optional filters' })
  @ApiResponse({ status: 200, description: 'Filtered grade list' })
  findAll(@Query() query: GradesQueryDto, @Req() req: RoleScopedRequest) {
    const tenantId = requireTenantId(req.user.tenant_id);
    // A parent/student-only caller must scope to a specific (linked) student;
    // otherwise the guard's "no studentId -> allow" branch would return a
    // tenant-wide list. Staff roles (hierarchy < 80) are unaffected.
    const isParentOrStudentOnly = learnerOnlyGradeRoute(req);
    if (isParentOrStudentOnly && !query.studentId) {
      throw new ForbiddenException(
        'studentId is required for parent/student accounts',
      );
    }

    return this.gradesService.findAll(
      tenantId,
      {
        studentId: query.studentId,
        subjectId: query.subjectId,
        classId: query.classId,
        termId: query.termId,
        assessmentId: query.assessmentId,
        page: query.page ?? 1,
        limit: query.limit ?? 25,
        ...(isParentOrStudentOnly ? { learnerOnly: true } : {}),
      },
      gradeRouteCaller(req),
    );
  }

  @Get('student/:studentId')
  @Roles(...GRADE_LIST_ROLES)
  @UseGuards(LearnerGradeChannelClosedGuard, ParentChildGuard)
  @ApiOperation({ summary: 'Get all grades for a specific student' })
  @ApiParam({ name: 'studentId', format: 'uuid' })
  findByStudent(
    @Param('studentId', ParseUUIDPipe) studentId: string,
    @Query() query: GradesQueryDto,
    @Req() req: RoleScopedRequest,
  ) {
    const tenantId = requireTenantId(req.user.tenant_id);
    const learnerOnly = learnerOnlyGradeRoute(req);
    return this.gradesService.findByStudent(
      studentId,
      tenantId,
      query.termId,
      learnerOnly,
      query,
      gradeRouteCaller(req),
    );
  }

  @Get('average/:studentId/:subjectId/:termId')
  @Roles(...GRADE_LIST_ROLES)
  @UseGuards(LearnerGradeChannelClosedGuard, ParentChildGuard)
  @ApiOperation({
    summary: 'Calculate weighted average for a student in a subject for a term',
  })
  @ApiParam({ name: 'studentId', format: 'uuid' })
  @ApiParam({ name: 'subjectId', format: 'uuid' })
  @ApiParam({ name: 'termId', format: 'uuid' })
  calculateAverage(
    @Param('studentId', ParseUUIDPipe) studentId: string,
    @Param('subjectId', ParseUUIDPipe) subjectId: string,
    @Param('termId', ParseUUIDPipe) termId: string,
    @Req() req: RoleScopedRequest,
  ) {
    const tenantId = requireTenantId(req.user.tenant_id);
    if (learnerOnlyGradeRoute(req)) {
      return this.gradesService.calculateStudentAverage(
        studentId,
        subjectId,
        termId,
        tenantId,
        true,
        gradeRouteCaller(req),
      );
    }
    return this.gradesService.calculateStudentAverage(
      studentId,
      subjectId,
      termId,
      tenantId,
      false,
      gradeRouteCaller(req),
    );
  }
}
