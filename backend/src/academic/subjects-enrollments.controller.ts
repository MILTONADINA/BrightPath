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
  @ApiResponse({ status: 404, description: 'Student not found' })
  async getStudentEnrollments(
    @Param('studentId', ParseUUIDPipe) studentId: string,
  ) {
    return this.prisma.student_course_enrollments.findMany({
      where: { student_id: studentId },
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
    return this.prisma.student_course_enrollments.create({
      data: {
        student_id: data.studentId,
        course_id: data.courseId,
        tenant_id: req.user.tenant_id || '',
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
    @Param('enrollmentId', ParseUUIDPipe) enrollmentId: string,
  ) {
    return this.prisma.student_course_enrollments.delete({
      where: { id: enrollmentId },
    });
  }
}
