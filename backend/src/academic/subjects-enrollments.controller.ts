import {
  Controller,
  Get,
  Post,
  Body,
  Param,
  Delete,
  UseGuards,
  Request,
  ParseUUIDPipe,
  Query,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiParam,
  ApiBearerAuth,
} from '@nestjs/swagger';
import { StudentCourseEnrollmentRowDto } from './dto/academic-page-rows.dto';
import { ApiIdKeysetPage } from '../common/dto/id-keyset-page-response.dto';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { ParentChildGuard } from '../common/guards/parent-child.guard';
import { Roles } from '../auth/roles.decorator';
import { deleteEnrollmentWithLock } from './enrollment-delete-guard';
import { PrismaService } from '../prisma/prisma.service';
import { IdKeysetQueryDto } from '../common/dto/id-keyset-query.dto';
import { findStudentCourseEnrollmentPage } from './student-course-enrollments-page.helper';
import { EnrollStudentCourseDto } from './dto/enroll-student-course.dto';
import { SubjectsEnrollmentsService } from './subjects-enrollments.service';
import {
  STUDENT_COURSE_ENROLLMENT_READ_ROLES,
  STUDENT_COURSE_ENROLLMENT_WRITE_ROLES,
} from './student-course-enrollment-policy.roles';
import { assertStudentCourseStudentScope } from './student-course-enrollment-scope.helper';

interface AuthenticatedRequest extends Request {
  user: { sub: string; tenant_id?: string };
}

@ApiTags('Subjects')
@ApiBearerAuth('supabase-jwt')
@Controller('academic/subjects')
@UseGuards(SupabaseGuard, RolesGuard)
export class SubjectsEnrollmentsController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly enrollments: SubjectsEnrollmentsService,
  ) {}

  @Get('enrollments/student/:studentId')
  @Roles(...STUDENT_COURSE_ENROLLMENT_READ_ROLES)
  @ApiOperation({ summary: 'Get student course enrollments' })
  @ApiParam({ name: 'studentId', format: 'uuid' })
  @ApiIdKeysetPage(
    'Keyset page `{ data, meta }` of course enrollments for the student',
    StudentCourseEnrollmentRowDto,
    'Forbidden — not your own / linked student',
  )
  @ApiResponse({ status: 404, description: 'Student not found' })
  @UseGuards(ParentChildGuard)
  async getStudentEnrollments(
    @Request() req: AuthenticatedRequest,
    @Param('studentId', ParseUUIDPipe) studentId: string,
    @Query() query: IdKeysetQueryDto,
  ) {
    // Tenant-scope the read: the service-role connection bypasses RLS, so the
    // tenant filter is the only barrier against reading a foreign tenant's
    // enrollments. ParentChildGuard additionally restricts a STUDENT/PARENT
    // caller to their own / linked student within that tenant.
    const tenantId = req.user?.tenant_id ?? '';
    await assertStudentCourseStudentScope(
      this.prisma,
      tenantId,
      req.user.sub,
      studentId,
      STUDENT_COURSE_ENROLLMENT_READ_ROLES,
    );
    return findStudentCourseEnrollmentPage(
      this.prisma,
      tenantId,
      studentId,
      query,
    );
  }

  @Post('enrollments')
  @ApiOperation({ summary: 'Enroll a student in a course' })
  @ApiResponse({ status: 201, description: 'Student enrolled in course' })
  @ApiResponse({ status: 400, description: 'Validation failed' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({
    status: 403,
    description: 'Forbidden — admin or teacher only',
  })
  @Roles(...STUDENT_COURSE_ENROLLMENT_WRITE_ROLES)
  async enrollStudent(
    @Request() req: AuthenticatedRequest,
    @Body() data: EnrollStudentCourseDto,
  ) {
    // FK guard (soft-delete aware) + idempotent create live in the service to
    // keep this controller within its line budget. See R73-14 / R73-10.
    const tenantId = req.user.tenant_id || '';
    return this.enrollments.enroll(tenantId, req.user.sub, data);
  }

  @Delete('enrollments/:enrollmentId')
  @ApiOperation({ summary: 'Remove a student from a course' })
  @ApiParam({ name: 'enrollmentId', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Student removed from course' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({
    status: 403,
    description: 'Forbidden — admin or teacher only',
  })
  @ApiResponse({ status: 404, description: 'Enrollment not found' })
  @ApiResponse({
    status: 409,
    description: 'Enrollment carries a grade or credits; withdraw instead',
  })
  @Roles(...STUDENT_COURSE_ENROLLMENT_WRITE_ROLES)
  async withdrawStudent(
    @Request() req: AuthenticatedRequest,
    @Param('enrollmentId', ParseUUIDPipe) enrollmentId: string,
  ) {
    // tenant_id is the caller's JWT tenant — a caller must not be able to
    // hard-delete another tenant's enrollment by passing a foreign id. The
    // service-role connection bypasses RLS, so this tenant-scoped lookup is the
    // only isolation barrier. Mirrors SubjectsWithdrawController's soft path.
    const tenantId = req.user?.tenant_id ?? '';
    // R120-24 / INV-CONC-001: the guard read and the delete used to be two
    // unlocked round trips, so a `PATCH /grades/enrollments/:id` committing a
    // grade in between was hard-deleted with no tombstone. They now share one
    // transaction that holds the row FOR UPDATE. The guard still does the
    // tenant-scoped lookup and refuses the delete when the row carries a grade
    // or credits: the table has no deleted_at, and those two columns feed
    // cumulative GPA and the transcript.
    return deleteEnrollmentWithLock(
      this.prisma,
      enrollmentId,
      tenantId,
      req.user.sub,
      STUDENT_COURSE_ENROLLMENT_WRITE_ROLES,
    );
  }
}
