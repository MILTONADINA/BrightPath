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
} from '@nestjs/swagger';
import { GradesService } from './grades.service';
import { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import { GradesQueryDto } from './dto/grades-query.dto';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { ParentChildGuard } from '../common/guards/parent-child.guard';
import { isLearnerOnly } from './grades-learner-visibility.helper';

@ApiTags('Grades')
@ApiBearerAuth('supabase-jwt')
@Controller('grades')
@UseGuards(SupabaseGuard, RolesGuard)
export class GradesReadController {
  constructor(private readonly gradesService: GradesService) {}

  // ============ GRADE READS ============

  @Get()
  @Roles(
    UserRole.TEACHER,
    UserRole.ADMIN,
    UserRole.SCHOOL_ADMIN,
    UserRole.PRINCIPAL,
    UserRole.HOD,
    UserRole.PARENT,
    UserRole.STUDENT,
  )
  // ParentChildGuard forces a parent/student caller who passes ?studentId to be
  // linked to that student (the guard reads req.query.studentId). Combined with
  // the studentId-required check below, this prevents parents/students from
  // reading other in-tenant students' grades via the unfiltered list route.
  @UseGuards(ParentChildGuard)
  @ApiOperation({ summary: 'List grades with optional filters' })
  @ApiResponse({ status: 200, description: 'Filtered grade list' })
  findAll(
    @Query() query: GradesQueryDto,
    @Req() req: AuthenticatedRequest & { userRoles?: string[] },
  ) {
    const tenantId = req.user.tenant_id || '';
    // A parent/student-only caller must scope to a specific (linked) student;
    // otherwise the guard's "no studentId -> allow" branch would return a
    // tenant-wide list. Staff roles (hierarchy < 80) are unaffected.
    const isParentOrStudentOnly = isLearnerOnly(req.userRoles);
    if (isParentOrStudentOnly && !query.studentId) {
      throw new ForbiddenException(
        'studentId is required for parent/student accounts',
      );
    }

    return this.gradesService.findAll(tenantId, {
      studentId: query.studentId,
      subjectId: query.subjectId,
      classId: query.classId,
      termId: query.termId,
      assessmentId: query.assessmentId,
      page: query.page ?? 1,
      limit: query.limit ?? 25,
      ...(isParentOrStudentOnly ? { learnerOnly: true } : {}),
    });
  }

  @Get('student/:studentId')
  @Roles(
    UserRole.TEACHER,
    UserRole.ADMIN,
    UserRole.SCHOOL_ADMIN,
    UserRole.PRINCIPAL,
    UserRole.HOD,
    UserRole.PARENT,
    UserRole.STUDENT,
  )
  @UseGuards(ParentChildGuard)
  @ApiOperation({ summary: 'Get all grades for a specific student' })
  @ApiParam({ name: 'studentId', format: 'uuid' })
  findByStudent(
    @Param('studentId', ParseUUIDPipe) studentId: string,
    @Query('termId') termId: string,
    @Req() req: AuthenticatedRequest & { userRoles?: string[] },
  ) {
    const tenantId = req.user.tenant_id || '';
    if (isLearnerOnly(req.userRoles)) {
      return this.gradesService.findByStudent(
        studentId,
        tenantId,
        termId,
        true,
      );
    }
    return this.gradesService.findByStudent(studentId, tenantId, termId);
  }

  @Get('average/:studentId/:subjectId/:termId')
  @Roles(
    UserRole.TEACHER,
    UserRole.ADMIN,
    UserRole.SCHOOL_ADMIN,
    UserRole.PRINCIPAL,
    UserRole.HOD,
    UserRole.PARENT,
    UserRole.STUDENT,
  )
  @UseGuards(ParentChildGuard)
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
    @Req() req: AuthenticatedRequest & { userRoles?: string[] },
  ) {
    const tenantId = req.user.tenant_id || '';
    if (isLearnerOnly(req.userRoles)) {
      return this.gradesService.calculateStudentAverage(
        studentId,
        subjectId,
        termId,
        tenantId,
        true,
      );
    }
    return this.gradesService.calculateStudentAverage(
      studentId,
      subjectId,
      termId,
      tenantId,
    );
  }
}
