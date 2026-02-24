import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  Delete,
  Query,
  UseGuards,
  Request,
} from '@nestjs/common';
import { StudentsService } from './students.service';
import { CreateStudentDto } from './dto/create-student.dto';
import { Prisma } from '@prisma/client';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { AuthenticatedRequest } from '../auth/authenticated-request.interface';

interface StudentQueryParams {
  search?: string;
  status?: string;
  class_id?: string;
  page?: string;
  limit?: string;
}

interface CreateCounselingSessionDto {
  student_id: string;
  counselor_id: string;
  session_date: string;
  session_type?: string;
  reason: string;
  notes?: string;
}

@Controller('students')
@UseGuards(SupabaseGuard, RolesGuard)
export class StudentsController {
  constructor(private readonly studentsService: StudentsService) {}

  @Post()
  @Roles(UserRole.ADMIN, UserRole.TEACHER)
  create(
    @Body() data: CreateStudentDto,
    @Request() req: { user: { sub: string } },
  ) {
    return this.studentsService.create(data, req.user.sub);
  }

  @Get()
  @Roles(UserRole.ADMIN, UserRole.TEACHER)
  findAll(
    @Request() req: { user: { sub: string } },
    @Query() query: StudentQueryParams,
  ) {
    const { search, status, class_id, page = '1', limit = '20' } = query;
    return this.studentsService.findAll({
      userId: req.user.sub,
      search,
      status,
      classId: class_id,
      page: parseInt(page, 10),
      limit: Math.min(parseInt(limit, 10), 100), // Cap at 100
    });
  }

  @Get('stats')
  @Roles(UserRole.ADMIN, UserRole.TEACHER)
  getStats(@Request() req: { user: { sub: string } }) {
    return this.studentsService.getStats(req.user.sub);
  }

  @Get(':id')
  @Roles(UserRole.ADMIN, UserRole.TEACHER)
  findOne(@Param('id') id: string, @Request() req: { user: { sub: string } }) {
    return this.studentsService.findOne(id, req.user.sub);
  }

  @Patch(':id')
  @Roles(UserRole.ADMIN, UserRole.TEACHER)
  update(
    @Param('id') id: string,
    @Body() data: Prisma.studentsUpdateInput,
    @Request() req: { user: { sub: string } },
  ) {
    return this.studentsService.update(id, data, req.user.sub);
  }

  @Patch(':id/status')
  @Roles(UserRole.ADMIN, UserRole.TEACHER)
  updateStatus(
    @Param('id') id: string,
    @Body() data: { status: string },
    @Request() req: { user: { sub: string } },
  ) {
    return this.studentsService.updateStatus(id, data.status, req.user.sub);
  }

  @Delete(':id')
  @Roles(UserRole.ADMIN)
  remove(@Param('id') id: string, @Request() req: { user: { sub: string } }) {
    return this.studentsService.remove(id, req.user.sub);
  }
  @Get(':id/certificates')
  @Roles(UserRole.ADMIN, UserRole.TEACHER, UserRole.STUDENT, UserRole.PARENT)
  getCertificates(
    @Param('id') id: string,
    @Request() req: { user: { tenant_id?: string } },
  ) {
    return this.studentsService.getCertificates(id, req.user.tenant_id ?? '');
  }

  @Get(':id/achievements')
  @Roles(UserRole.ADMIN, UserRole.TEACHER, UserRole.STUDENT, UserRole.PARENT)
  getAchievements(
    @Param('id') id: string,
    @Request() req: { user: { tenant_id?: string } },
  ) {
    return this.studentsService.getAchievements(id, req.user.tenant_id ?? '');
  }

  @Get('counseling/sessions')
  @Roles(UserRole.ADMIN, UserRole.TEACHER)
  getCounselingSessions(
    @Request() req: { user: { tenant_id?: string } },
    @Query('studentId') studentId?: string,
    @Query('counselorId') counselorId?: string,
  ) {
    return this.studentsService.getCounselingSessions(
      req.user.tenant_id ?? '',
      studentId,
      counselorId,
    );
  }

  @Get(':id/courses/count')
  @Roles(UserRole.ADMIN, UserRole.TEACHER, UserRole.STUDENT, UserRole.PARENT)
  getCoursesCount(
    @Param('id') id: string,
    @Request() req: { user: { tenant_id?: string } },
  ) {
    return this.studentsService.getCoursesCount(id, req.user.tenant_id);
  }

  @Post('counseling/sessions')
  @Roles(UserRole.ADMIN, UserRole.TEACHER)
  createCounselingSession(
    @Body() data: CreateCounselingSessionDto,
    @Request() req: AuthenticatedRequest,
  ) {
    return this.studentsService.createCounselingSession(data, req.user.sub);
  }

  // ========== ADDITIONAL ENDPOINTS ==========

  @Get('profile/:profileId')
  @Roles(UserRole.ADMIN, UserRole.TEACHER, UserRole.STUDENT, UserRole.PARENT)
  getByProfile(
    @Param('profileId') profileId: string,
    @Request() req: { user: { tenant_id?: string } },
  ) {
    return this.studentsService.getByProfile(profileId, req.user.tenant_id);
  }

  @Get('profile/:profileId/enrollments')
  @Roles(UserRole.ADMIN, UserRole.TEACHER, UserRole.STUDENT, UserRole.PARENT)
  getByProfileWithEnrollments(
    @Param('profileId') profileId: string,
    @Request() req: { user: { tenant_id?: string } },
  ) {
    return this.studentsService.getByProfileWithEnrollments(
      profileId,
      req.user.tenant_id,
    );
  }

  @Get('by-profile/:profileId/id')
  @Roles(UserRole.ADMIN, UserRole.TEACHER, UserRole.STUDENT, UserRole.PARENT)
  getStudentIdByProfile(
    @Param('profileId') profileId: string,
    @Request() req: { user: { tenant_id?: string } },
  ) {
    return this.studentsService.getStudentIdByProfile(
      profileId,
      req.user.tenant_id,
    );
  }

  @Post('bulk')
  @Roles(UserRole.ADMIN)
  bulkImportStudents(
    @Body() body: { students: unknown[] },
    @Request() req: { user: { sub: string; tenant_id?: string } },
  ) {
    return this.studentsService.bulkImport(
      body.students,
      req.user.tenant_id ?? '',
      req.user.sub,
    );
  }
}
