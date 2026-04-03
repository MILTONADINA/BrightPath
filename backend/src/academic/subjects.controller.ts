import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  Delete,
  UseGuards,
  Request,
  ParseUUIDPipe,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiParam, ApiBearerAuth } from '@nestjs/swagger';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { PrismaService } from '../prisma/prisma.service';
import { Prisma } from '@prisma/client';
import { CreateSubjectDto, UpdateSubjectDto } from './dto/subject.dto';
import { EnrollStudentCourseDto } from './dto/enroll-student-course.dto';


interface AuthenticatedRequest extends Request {
  user: { sub: string; tenant_id?: string };
}

/**
 * Subjects Controller
 * Handles subject CRUD operations for backend-first architecture
 */
@ApiTags('Subjects')
@ApiBearerAuth('supabase-jwt')
@Controller('academic/subjects')
@UseGuards(SupabaseGuard, RolesGuard)
export class SubjectsController {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Get all subjects
   */
  @ApiOperation({ summary: 'List subjects for this school' })
  @ApiResponse({ status: 200, description: 'List subjects for this school' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @Get()
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.TEACHER, UserRole.HOD, UserRole.STUDENT, UserRole.PARENT, UserRole.EXAM_OFFICER, UserRole.OWNER)
  @ApiOperation({ summary: 'List all subjects' })
  @ApiResponse({ status: 200, description: 'List of subjects' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  async findAll(@Request() req: AuthenticatedRequest) {
    const tenantId = req.user.tenant_id;
    return this.prisma.subjects.findMany({
      where: tenantId ? { tenant_id: tenantId } : undefined,
      orderBy: { name: 'asc' },
    });
  }

  /**
   * Get a single subject — scoped to the caller's tenant
   */
  @Get(':id')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.TEACHER, UserRole.HOD, UserRole.STUDENT, UserRole.PARENT, UserRole.EXAM_OFFICER, UserRole.OWNER)
  @ApiOperation({ summary: 'Get a single subject by ID' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Subject details' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 404, description: 'Subject not found' })
  async findOne(
    @Param('id', ParseUUIDPipe) id: string,
    @Request() req: AuthenticatedRequest,
  ) {
    const tenantId = req.user.tenant_id;
    return this.prisma.subjects.findFirst({
      where: { id, ...(tenantId ? { tenant_id: tenantId } : {}) },
    });
  }

  /**
   * Create a subject
   */
  @Post()
  @ApiOperation({ summary: 'Create a subject' })
  @ApiResponse({ status: 201, description: 'Subject created' })
  @ApiResponse({ status: 400, description: 'Validation failed' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Forbidden — admin only' })
  @Roles(UserRole.ADMIN)
  async create(
    @Request() req: AuthenticatedRequest,
    @Body() data: CreateSubjectDto,
  ) {
    return this.prisma.subjects.create({
      data: {
        ...data,
        tenant_id: req.user.tenant_id,
      } as unknown as Prisma.subjectsUncheckedCreateInput,
    });
  }

  /**
   * Update a subject — scoped to the caller's tenant
   */
  @Patch(':id')
  @ApiOperation({ summary: 'Update a subject' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Subject updated' })
  @ApiResponse({ status: 400, description: 'Validation failed' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Forbidden — admin only' })
  @ApiResponse({ status: 404, description: 'Subject not found' })
  @Roles(UserRole.ADMIN)
  async update(
    @Param('id', ParseUUIDPipe) id: string,
    @Request() req: AuthenticatedRequest,
    @Body() data: UpdateSubjectDto,
  ) {
    const tenantId = req.user.tenant_id;
    return this.prisma.subjects.updateMany({
      where: { id, ...(tenantId ? { tenant_id: tenantId } : {}) },
      data: data as unknown as Prisma.subjectsUncheckedUpdateInput,
    });
  }

  /**
   * Delete a subject — scoped to the caller's tenant
   */
  @Delete(':id')
  @ApiOperation({ summary: 'Delete a subject' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Subject deleted' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Forbidden — admin only' })
  @ApiResponse({ status: 404, description: 'Subject not found' })
  @Roles(UserRole.ADMIN)
  async remove(
    @Param('id', ParseUUIDPipe) id: string,
    @Request() req: AuthenticatedRequest,
  ) {
    const tenantId = req.user.tenant_id;
    return this.prisma.subjects.deleteMany({
      where: { id, ...(tenantId ? { tenant_id: tenantId } : {}) },
    });
  }

  /**
   * Get student's course enrollments
   */
  @Get('enrollments/student/:studentId')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.TEACHER, UserRole.HOD, UserRole.STUDENT, UserRole.PARENT)
  @ApiOperation({ summary: 'Get student course enrollments' })
  @ApiParam({ name: 'studentId', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'List of course enrollments for the student' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 404, description: 'Student not found' })
  async getStudentEnrollments(@Param('studentId', ParseUUIDPipe) studentId: string) {
    return this.prisma.student_course_enrollments.findMany({
      where: { student_id: studentId },
      include: { courses: true },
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
  @ApiResponse({ status: 403, description: 'Forbidden — admin or teacher only' })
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
  @ApiResponse({ status: 403, description: 'Forbidden — admin or teacher only' })
  @ApiResponse({ status: 404, description: 'Enrollment not found' })
  @Roles(UserRole.ADMIN, UserRole.TEACHER)
  async withdrawStudent(@Param('enrollmentId', ParseUUIDPipe) enrollmentId: string) {
    return this.prisma.student_course_enrollments.delete({
      where: { id: enrollmentId },
    });
  }
}
