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
  ParseUUIDPipe,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
} from '@nestjs/swagger';
import { Prisma } from '@prisma/client';
import { StudentsService } from './students.service';
import { CreateStudentDto } from './dto/create-student.dto';
import { UpdateStudentStatusDto } from './dto/update-student-status.dto';
import { BulkImportStudentsDto } from './dto/bulk-import-students.dto';
import { CreateCounselingSessionDto } from './dto/create-counseling-session.dto';
import { UpdateStudentDto } from './dto/update-student.dto';
import { PaginationQueryDto } from '../common/dto/pagination.dto';

import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import { ParentChildGuard } from '../common/guards/parent-child.guard';

@ApiTags('Students')
@ApiBearerAuth('supabase-jwt')
@Controller('students')
@UseGuards(SupabaseGuard, RolesGuard)
export class StudentsController {
  constructor(private readonly studentsService: StudentsService) {}

  @Post()
  @Roles(UserRole.ADMIN, UserRole.TEACHER)
  @ApiOperation({ summary: 'Create a new student' })
  @ApiResponse({ status: 201, description: 'Student created successfully' })
  @ApiResponse({ status: 400, description: 'Invalid input data' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Forbidden – insufficient role' })
  create(
    @Body() data: CreateStudentDto,
    @Request() req: { user: { sub: string } },
  ) {
    return this.studentsService.create(data, req.user.sub);
  }

  @Get()
  @Roles(UserRole.ADMIN, UserRole.TEACHER)
  @ApiOperation({ summary: 'List all students with optional filters' })
  @ApiResponse({ status: 200, description: 'Paginated list of students' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Forbidden – insufficient role' })
  findAll(
    @Request() req: { user: { sub: string } },
    @Query() pagination: PaginationQueryDto,
    @Query('search') search?: string,
    @Query('status') status?: string,
    @Query('class_id') class_id?: string,
  ) {
    return this.studentsService.findAll({
      userId: req.user.sub,
      search,
      status,
      classId: class_id,
      page: pagination.page ?? 1,
      limit: pagination.limit ?? 25,
    });
  }

  @Get('stats')
  @Roles(UserRole.ADMIN, UserRole.TEACHER)
  @ApiOperation({ summary: 'Get student statistics' })
  @ApiResponse({ status: 200, description: 'Student statistics returned' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  getStats(@Request() req: { user: { sub: string } }) {
    return this.studentsService.getStats(req.user.sub);
  }

  @Get(':id')
  @Roles(UserRole.ADMIN, UserRole.TEACHER, UserRole.PARENT)
  @UseGuards(ParentChildGuard)
  @ApiOperation({ summary: 'Get a student by ID' })
  @ApiResponse({ status: 200, description: 'Student details returned' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Parent not linked to this student' })
  @ApiResponse({ status: 404, description: 'Student not found' })
  findOne(@Param('id', ParseUUIDPipe) id: string, @Request() req: { user: { sub: string } }) {
    return this.studentsService.findOne(id, req.user.sub);
  }

  @Patch(':id')
  @Roles(UserRole.ADMIN, UserRole.TEACHER)
  @ApiOperation({ summary: 'Update a student record' })
  @ApiResponse({ status: 200, description: 'Student updated successfully' })
  @ApiResponse({ status: 400, description: 'Invalid input data' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 404, description: 'Student not found' })
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() data: UpdateStudentDto,
    @Request() req: { user: { sub: string } },
  ) {
    return this.studentsService.update(id, data as unknown as Prisma.studentsUpdateInput, req.user.sub);
  }

  @Patch(':id/status')
  @Roles(UserRole.ADMIN, UserRole.TEACHER)
  @ApiOperation({ summary: 'Update a student status' })
  @ApiResponse({ status: 200, description: 'Student status updated' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 404, description: 'Student not found' })
  updateStatus(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateStudentStatusDto,
    @Request() req: { user: { sub: string } },
  ) {
    return this.studentsService.updateStatus(id, dto.status, req.user.sub);
  }

  @Delete(':id')
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Delete a student record' })
  @ApiResponse({ status: 200, description: 'Student deleted successfully' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 404, description: 'Student not found' })
  remove(@Param('id', ParseUUIDPipe) id: string, @Request() req: { user: { sub: string } }) {
    return this.studentsService.remove(id, req.user.sub);
  }

  @Get(':id/certificates')
  @Roles(UserRole.ADMIN, UserRole.TEACHER, UserRole.STUDENT, UserRole.PARENT)
  @UseGuards(ParentChildGuard)
  @ApiOperation({ summary: 'Get certificates for a student' })
  @ApiResponse({ status: 200, description: 'List of student certificates' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Parent not linked to this student' })
  @ApiResponse({ status: 404, description: 'Student not found' })
  getCertificates(
    @Param('id', ParseUUIDPipe) id: string,
    @Request() req: { user: { tenant_id?: string } },
  ) {
    return this.studentsService.getCertificates(id, req.user.tenant_id ?? '');
  }

  @Get(':id/achievements')
  @Roles(UserRole.ADMIN, UserRole.TEACHER, UserRole.STUDENT, UserRole.PARENT)
  @UseGuards(ParentChildGuard)
  @ApiOperation({ summary: 'Get achievements for a student' })
  @ApiResponse({ status: 200, description: 'List of student achievements' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Parent not linked to this student' })
  @ApiResponse({ status: 404, description: 'Student not found' })
  getAchievements(
    @Param('id', ParseUUIDPipe) id: string,
    @Request() req: { user: { tenant_id?: string } },
  ) {
    return this.studentsService.getAchievements(id, req.user.tenant_id ?? '');
  }

  @Get('counseling/sessions')
  @Roles(UserRole.ADMIN, UserRole.TEACHER)
  @ApiOperation({ summary: 'List counseling sessions' })
  @ApiResponse({ status: 200, description: 'List of counseling sessions' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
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
  @UseGuards(ParentChildGuard)
  @ApiOperation({ summary: 'Get enrolled courses count for a student' })
  @ApiResponse({ status: 200, description: 'Course count returned' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Parent not linked to this student' })
  @ApiResponse({ status: 404, description: 'Student not found' })
  getCoursesCount(
    @Param('id', ParseUUIDPipe) id: string,
    @Request() req: { user: { tenant_id?: string } },
  ) {
    return this.studentsService.getCoursesCount(id, req.user.tenant_id ?? '');
  }

  @Post('counseling/sessions')
  @Roles(UserRole.ADMIN, UserRole.TEACHER)
  @ApiOperation({ summary: 'Create a counseling session' })
  @ApiResponse({ status: 201, description: 'Counseling session created' })
  @ApiResponse({ status: 400, description: 'Invalid input data' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  createCounselingSession(
    @Body() data: CreateCounselingSessionDto,
    @Request() req: AuthenticatedRequest,
  ) {
    return this.studentsService.createCounselingSession(data, req.user.sub);
  }

  // ========== ADDITIONAL ENDPOINTS ==========

  @Get('profile/:profileId')
  @Roles(UserRole.ADMIN, UserRole.TEACHER, UserRole.STUDENT, UserRole.PARENT)
  @ApiOperation({ summary: 'Get student by profile ID' })
  @ApiResponse({ status: 200, description: 'Student details returned' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 404, description: 'Student not found' })
  getByProfile(
    @Param('profileId', ParseUUIDPipe) profileId: string,
    @Request() req: { user: { tenant_id?: string } },
  ) {
    return this.studentsService.getByProfile(profileId, req.user.tenant_id ?? '');
  }

  @Get('profile/:profileId/enrollments')
  @Roles(UserRole.ADMIN, UserRole.TEACHER, UserRole.STUDENT, UserRole.PARENT)
  @ApiOperation({ summary: 'Get student enrollments by profile ID' })
  @ApiResponse({ status: 200, description: 'Student enrollments returned' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 404, description: 'Student not found' })
  getByProfileWithEnrollments(
    @Param('profileId', ParseUUIDPipe) profileId: string,
    @Request() req: { user: { tenant_id?: string } },
  ) {
    return this.studentsService.getByProfileWithEnrollments(
      profileId,
      req.user.tenant_id ?? '',
    );
  }

  @Get('by-profile/:profileId/id')
  @Roles(UserRole.ADMIN, UserRole.TEACHER, UserRole.STUDENT, UserRole.PARENT)
  @ApiOperation({ summary: 'Get student ID by profile ID' })
  @ApiResponse({ status: 200, description: 'Student ID returned' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 404, description: 'Student not found' })
  getStudentIdByProfile(
    @Param('profileId', ParseUUIDPipe) profileId: string,
    @Request() req: { user: { tenant_id?: string } },
  ) {
    return this.studentsService.getStudentIdByProfile(
      profileId,
      req.user.tenant_id ?? '',
    );
  }

  @Post('bulk')
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Bulk import students' })
  @ApiResponse({ status: 201, description: 'Students imported successfully' })
  @ApiResponse({ status: 400, description: 'Invalid input data' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Forbidden – insufficient role' })
  bulkImportStudents(
    @Body() dto: BulkImportStudentsDto,
    @Request() req: { user: { sub: string; tenant_id?: string } },
  ) {
    return this.studentsService.bulkImport(
      dto.students,
      req.user.tenant_id ?? '',
      req.user.sub,
    );
  }
}
