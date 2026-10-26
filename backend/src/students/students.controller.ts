import { studentListReader } from '../common/student-list-scope.helper';
import {
  Controller,
  Get,
  Post,
  Body,
  Param,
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
import { ListStudentsQueryDto } from './dto/list-students-query.dto';
import { StudentCountQueryDto } from './dto/students-read-queries.dto';
import { SupabaseGuard } from '../auth/supabase.guard';
import { type RoleScopedRequest, RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { ParentChildGuard } from '../common/guards/parent-child.guard';
import {
  requestSchoolScope,
  StudentSchoolScopeGuard,
} from '../common/guards/school-scoped-resource.guards';
import {
  ApiBadRequestUnauthorized,
  ApiConflictState,
  ApiForbiddenRole,
  ApiUnauthorized,
} from '../common/decorators/api-student-scope-responses.decorator';
import {
  requiresWardenStudentIdentity,
  STUDENT_LIST_ROLES,
  STUDENT_STATS_ROLES,
} from './students-read.roles';

/** The list reader plus the tenant the request authenticated in, which the service checks. */
const studentsReader = (req: RoleScopedRequest) => ({
  ...studentListReader(req),
  tenantId: req.user.tenant_id ?? undefined,
});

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
  @ApiUnauthorized()
  @ApiConflictState()
  create(@Body() data: CreateStudentDto, @Request() req: RoleScopedRequest) {
    return this.studentsService.create(data, req.user.sub);
  }

  @Get()
  @Roles(...STUDENT_LIST_ROLES)
  @ApiOperation({ summary: 'List all students with optional filters' })
  @ApiResponse({ status: 200, description: 'Paginated list of students' })
  @ApiBadRequestUnauthorized()
  @ApiForbiddenRole()
  async findAll(
    @Request() req: RoleScopedRequest,
    @Query() query: ListStudentsQueryDto,
  ) {
    const result = await this.studentsService.findAll({
      userId: req.user.sub,
      tenantId: req.user.tenant_id ?? undefined,
      search: query.search,
      status: query.status,
      classId: query.class_id,
      page: query.page ?? 1,
      limit: query.limit ?? 25,
      organizationScope: requestSchoolScope(req),
      authorizedRoleRows: req.authorizedRoleRows,
      identityOnly: requiresWardenStudentIdentity(req.authorizedRoles),
    });
    return { success: true, data: result.data, meta: result.meta };
  }

  @Get('stats')
  @Roles(...STUDENT_STATS_ROLES)
  @ApiOperation({ summary: 'Get student statistics' })
  @ApiResponse({ status: 200, description: 'Student statistics returned' })
  @ApiUnauthorized()
  @ApiForbiddenRole()
  getStats(@Request() req: RoleScopedRequest) {
    return this.studentsService.getStats(req.user.sub, studentsReader(req));
  }

  @Get('count')
  @Roles(UserRole.ADMIN, UserRole.TEACHER, UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'Count students (optionally by enrollment status)' })
  @ApiResponse({ status: 200, description: 'Student count returned' })
  @ApiBadRequestUnauthorized()
  @ApiForbiddenRole()
  countStudents(
    @Request() req: RoleScopedRequest,
    @Query() query: StudentCountQueryDto,
  ) {
    return this.studentsService.countStudents(
      req.user.sub,
      studentsReader(req),
      query.enrollment_status,
    );
  }

  @Get(':id')
  @Roles(UserRole.ADMIN, UserRole.TEACHER, UserRole.PARENT)
  @UseGuards(StudentSchoolScopeGuard, ParentChildGuard)
  @ApiOperation({ summary: 'Get a student by ID' })
  @ApiResponse({ status: 200, description: 'Student details returned' })
  @ApiBadRequestUnauthorized()
  @ApiResponse({ status: 403, description: 'Parent not linked to student' })
  @ApiResponse({ status: 404, description: 'Student not found' })
  findOne(
    @Param('id', ParseUUIDPipe) id: string,
    @Request() req: RoleScopedRequest,
  ) {
    return this.studentsService.findOne(id, req.user.sub, req);
  }
}
