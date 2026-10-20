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
import { StudentsService } from './students.service';
import { CreateStudentDto } from './dto/create-student.dto';
import { UpdateStudentStatusDto } from './dto/update-student-status.dto';
import { UpdateStudentDto } from './dto/update-student.dto';
import { ListStudentsQueryDto } from './dto/list-students-query.dto';
import { SupabaseGuard } from '../auth/supabase.guard';
import { type RoleScopedRequest, RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { ParentChildGuard } from '../common/guards/parent-child.guard';
import {
  requestSchoolScope,
  StudentSchoolScopeGuard,
} from '../common/guards/school-scoped-resource.guards';
import { ApiStudentScopeResponses } from '../common/decorators/api-student-scope-responses.decorator';
import {
  requiresWardenStudentIdentity,
  STUDENT_LIST_ROLES,
  STUDENT_STATS_ROLES,
} from './students-read.roles';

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
  create(@Body() data: CreateStudentDto, @Request() req: RoleScopedRequest) {
    return this.studentsService.create(data, req.user.sub);
  }

  @Get()
  @Roles(...STUDENT_LIST_ROLES)
  @ApiOperation({ summary: 'List all students with optional filters' })
  @ApiResponse({ status: 200, description: 'Paginated list of students' })
  async findAll(
    @Request() req: RoleScopedRequest,
    @Query() query: ListStudentsQueryDto,
  ) {
    const result = await this.studentsService.findAll({
      userId: req.user.sub,
      search: query.search,
      status: query.status,
      classId: query.class_id,
      page: query.page ?? 1,
      limit: query.limit ?? 25,
      organizationScope: requestSchoolScope(req),
      identityOnly: requiresWardenStudentIdentity(req.authorizedRoles),
    });
    return { success: true, data: result.data, meta: result.meta };
  }

  @Get('stats')
  @Roles(...STUDENT_STATS_ROLES)
  @ApiOperation({ summary: 'Get student statistics' })
  getStats(@Request() req: RoleScopedRequest) {
    return this.studentsService.getStats(req.user.sub, req);
  }

  @Get('count')
  @Roles(UserRole.ADMIN, UserRole.TEACHER, UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'Count students (optionally by enrollment status)' })
  countStudents(
    @Request() req: RoleScopedRequest,
    @Query('enrollment_status') status?: string,
  ) {
    return this.studentsService.countStudents(req.user.sub, req, status);
  }

  @Get(':id')
  @Roles(UserRole.ADMIN, UserRole.TEACHER, UserRole.PARENT)
  @UseGuards(StudentSchoolScopeGuard, ParentChildGuard)
  @ApiOperation({ summary: 'Get a student by ID' })
  @ApiResponse({ status: 200, description: 'Student details returned' })
  @ApiResponse({ status: 403, description: 'Parent not linked to student' })
  @ApiResponse({ status: 404, description: 'Student not found' })
  findOne(
    @Param('id', ParseUUIDPipe) id: string,
    @Request() req: RoleScopedRequest,
  ) {
    return this.studentsService.findOne(id, req.user.sub, req);
  }

  @Patch(':id')
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Update a student record' })
  @ApiStudentScopeResponses()
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() data: UpdateStudentDto,
    @Request() req: RoleScopedRequest,
  ) {
    return this.studentsService.update(
      id,
      data,
      req.user.sub,
      requestSchoolScope(req),
    );
  }

  @Patch(':id/status')
  @Roles(UserRole.ADMIN)
  @UseGuards(StudentSchoolScopeGuard)
  @ApiOperation({ summary: 'Update a student status' })
  @ApiStudentScopeResponses()
  updateStatus(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateStudentStatusDto,
    @Request() req: { user: { sub: string } },
  ) {
    return this.studentsService.updateStatus(id, dto.status, req.user.sub);
  }

  @Delete(':id')
  @Roles(UserRole.ADMIN)
  @UseGuards(StudentSchoolScopeGuard)
  @ApiOperation({ summary: 'Delete a student record' })
  @ApiStudentScopeResponses()
  remove(
    @Param('id', ParseUUIDPipe) id: string,
    @Request() req: { user: { sub: string } },
  ) {
    return this.studentsService.remove(id, req.user.sub);
  }
}
