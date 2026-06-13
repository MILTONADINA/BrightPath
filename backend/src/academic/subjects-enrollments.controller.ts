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
  NotFoundException,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiParam,
  ApiBearerAuth,
} from '@nestjs/swagger';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { ParentChildGuard } from '../common/guards/parent-child.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { PrismaService } from '../prisma/prisma.service';
import { EnrollStudentCourseDto } from './dto/enroll-student-course.dto';

interface AuthenticatedRequest extends Request {
  user: { sub: string; tenant_id?: string };
}

/**
 * Subjects Enrollments Controller
 * Handles student-course enrollment operations
 */
@ApiTags('Subjects')
@ApiBearerAuth('supabase-jwt')
@Controller('academic/subjects')
@UseGuards(SupabaseGuard, RolesGuard)
export class SubjectsEnrollmentsController {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Get student's course enrollments
   */
  @Get('enrollments/student/:studentId')
  @Roles(
    UserRole.ADMIN,
    UserRole.PRINCIPAL,
    UserRole.TEACHER,
    UserRole.HOD,
    UserRole.STUDENT,
    UserRole.PARENT,
  )
  @ApiOperation({ summary: 'Get student course enrollments' })
  @ApiParam({ name: 'studentId', format: 'uuid' })
  @ApiResponse({
    status: 200,
    description: 'List of course enrollments for the student',
  })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({
    status: 403,
    description: 'Forbidden — not your own / linked student',
  })
  @ApiResponse({ status: 404, description: 'Student not found' })
  @UseGuards(ParentChildGuard)
  async getStudentEnrollments(
    @Request() req: AuthenticatedRequest,
    @Param('studentId', ParseUUIDPipe) studentId: string,
  ) {
    // Tenant-scope the read: the service-role connection bypasses RLS, so the
    // tenant filter is the only barrier against reading a foreign tenant's
    // enrollments. ParentChildGuard additionally restricts a STUDENT/PARENT
    // caller to their own / linked student within that tenant.
    const tenantId = req.user?.tenant_id ?? '';
    return this.prisma.student_course_enrollments.findMany({
      where: { student_id: studentId, tenant_id: tenantId },
      include: { courses: true },
      take: 500,
    });
  }

  /**
   * Enroll student in a course
   */
  @Post('enrollments')
  @ApiOperation({ summary: 'Enroll a student in a course' })
  @ApiResponse({ status: 201, description: 'Student enrolled in course' })
  @ApiResponse({ status: 400, description: 'Validation failed' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({
    status: 403,
    description: 'Forbidden — admin or teacher only',
  })
  @Roles(UserRole.ADMIN, UserRole.TEACHER)
  async enrollStudent(
    @Request() req: AuthenticatedRequest,
    @Body() data: EnrollStudentCourseDto,
  ) {
    const tenantId = req.user.tenant_id || '';
    // Cross-tenant FK guard on the client-supplied studentId (Prisma bypasses RLS).
    const student = await this.prisma.students.findFirst({
      where: { id: data.studentId, tenant_id: tenantId },
      select: { id: true },
    });
    if (!student) throw new NotFoundException('Student not found');
    return this.prisma.student_course_enrollments.create({
      data: {
        student_id: data.studentId,
        course_id: data.courseId,
        tenant_id: tenantId,
      },
    });
  }

  /**
   * Remove student from a course
   */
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
  @Roles(UserRole.ADMIN, UserRole.TEACHER)
  async withdrawStudent(
    @Request() req: AuthenticatedRequest,
    @Param('enrollmentId', ParseUUIDPipe) enrollmentId: string,
  ) {
    // tenant_id is the caller's JWT tenant — a caller must not be able to
    // hard-delete another tenant's enrollment by passing a foreign id. The
    // service-role connection bypasses RLS, so this tenant-scoped lookup is the
    // only isolation barrier. Mirrors SubjectsWithdrawController's soft path.
    const tenantId = req.user?.tenant_id ?? '';
    const existing = await this.prisma.student_course_enrollments.findFirst({
      where: { id: enrollmentId, tenant_id: tenantId },
      select: { id: true },
    });
    if (!existing) {
      throw new NotFoundException('Course enrollment not found');
    }
    return this.prisma.student_course_enrollments.delete({
      where: { id: enrollmentId },
    });
  }
}
