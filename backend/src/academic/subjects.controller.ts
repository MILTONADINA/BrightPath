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
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { PrismaService } from '../prisma/prisma.service';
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
  @Get()
  @ApiOperation({ summary: 'List all subjects' })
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
  @ApiOperation({ summary: 'Get a single subject by ID' })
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
  @Roles(UserRole.ADMIN)
  async create(
    @Request() req: AuthenticatedRequest,
    @Body() data: CreateSubjectDto,
  ) {
    return this.prisma.subjects.create({
      data: {
        ...data,
        tenant_id: req.user.tenant_id,
      } as any,
    });
  }

  /**
   * Update a subject — scoped to the caller's tenant
   */
  @Patch(':id')
  @ApiOperation({ summary: 'Update a subject' })
  @Roles(UserRole.ADMIN)
  async update(
    @Param('id', ParseUUIDPipe) id: string,
    @Request() req: AuthenticatedRequest,
    @Body() data: UpdateSubjectDto,
  ) {
    const tenantId = req.user.tenant_id;
    return this.prisma.subjects.updateMany({
      where: { id, ...(tenantId ? { tenant_id: tenantId } : {}) },
      data: data as any,
    });
  }

  /**
   * Delete a subject — scoped to the caller's tenant
   */
  @Delete(':id')
  @ApiOperation({ summary: 'Delete a subject' })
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
  @ApiOperation({ summary: 'Get student course enrollments' })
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
  @Roles(UserRole.ADMIN, UserRole.TEACHER)
  async withdrawStudent(@Param('enrollmentId', ParseUUIDPipe) enrollmentId: string) {
    return this.prisma.student_course_enrollments.delete({
      where: { id: enrollmentId },
    });
  }
}
