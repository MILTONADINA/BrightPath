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
} from '@nestjs/common';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { PrismaService } from '../prisma/prisma.service';
import { Prisma } from '@prisma/client';

interface AuthenticatedRequest extends Request {
  user: { sub: string; tenant_id?: string };
}

/**
 * Subjects Controller
 * Handles subject CRUD operations for backend-first architecture
 */
@Controller('academic/subjects')
@UseGuards(SupabaseGuard, RolesGuard)
export class SubjectsController {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Get all subjects
   */
  @Get()
  async findAll(@Request() req: AuthenticatedRequest) {
    const tenantId = req.user.tenant_id;
    return this.prisma.subjects.findMany({
      where: tenantId ? { tenant_id: tenantId } : undefined,
      orderBy: { name: 'asc' },
    });
  }

  /**
   * Get a single subject
   */
  @Get(':id')
  async findOne(@Param('id') id: string) {
    return this.prisma.subjects.findUnique({
      where: { id },
    });
  }

  /**
   * Create a subject
   */
  @Post()
  @Roles(UserRole.ADMIN)
  async create(
    @Request() req: AuthenticatedRequest,
    @Body() data: Prisma.subjectsUncheckedCreateInput,
  ) {
    return this.prisma.subjects.create({
      data: {
        ...data,
        tenant_id: req.user.tenant_id || data.tenant_id,
      },
    });
  }

  /**
   * Update a subject
   */
  @Patch(':id')
  @Roles(UserRole.ADMIN)
  async update(
    @Param('id') id: string,
    @Body() data: Prisma.subjectsUpdateInput,
  ) {
    return this.prisma.subjects.update({
      where: { id },
      data,
    });
  }

  /**
   * Delete a subject
   */
  @Delete(':id')
  @Roles(UserRole.ADMIN)
  async remove(@Param('id') id: string) {
    return this.prisma.subjects.delete({
      where: { id },
    });
  }

  /**
   * Get student's course enrollments
   */
  @Get('enrollments/student/:studentId')
  async getStudentEnrollments(@Param('studentId') studentId: string) {
    return this.prisma.student_course_enrollments.findMany({
      where: { student_id: studentId },
      include: { courses: true },
    });
  }

  /**
   * Enroll student in a course
   */
  @Post('enrollments')
  @Roles(UserRole.ADMIN, UserRole.TEACHER)
  async enrollStudent(
    @Request() req: AuthenticatedRequest,
    @Body() data: { studentId: string; courseId: string },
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
  @Roles(UserRole.ADMIN, UserRole.TEACHER)
  async withdrawStudent(@Param('enrollmentId') enrollmentId: string) {
    return this.prisma.student_course_enrollments.delete({
      where: { id: enrollmentId },
    });
  }
}
