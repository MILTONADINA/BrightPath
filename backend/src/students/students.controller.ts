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
import {
  ApiStudentCountOk,
  ApiStudentDetailOk,
  ApiStudentListOk,
  ApiStudentStatsOk,
} from './students-read-api.decorator';
import { ListStudentsQueryDto } from './dto/list-students-query.dto';
import { StudentCountQueryDto } from './dto/students-read-queries.dto';
import { SupabaseGuard } from '../auth/supabase.guard';
import { type RoleScopedRequest, RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { requireTenantId } from '../common/require-tenant-id';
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
  studentsReader,
} from './students-read.roles';
import { SchoolCapability } from '../auth/role-grants/school-capability.guard';
import {
  StudentsListReadGuard,
  type StudentsListReadRequest,
} from './students-list-read.guard';

@ApiTags('Students')
@ApiBearerAuth('supabase-jwt')
@Controller('students')
@UseGuards(SupabaseGuard)
export class StudentsController {
  constructor(private readonly studentsService: StudentsService) {}

  @Post()
  @UseGuards(RolesGuard)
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
  @UseGuards(StudentsListReadGuard)
  @SchoolCapability('BP-LEARNER-ONBOARD-BATCH-001')
  @Roles(...STUDENT_LIST_ROLES)
  @ApiOperation({ summary: 'List all students with optional filters' })
  @ApiStudentListOk()
  @ApiBadRequestUnauthorized()
  @ApiForbiddenRole()
  async findAll(
    @Request() req: StudentsListReadRequest,
    @Query() query: ListStudentsQueryDto,
  ) {
    const result = await this.studentsService.findAll({
      userId: req.user.sub,
      tenantId: requireTenantId(req.user?.tenant_id),
      search: query.search,
      status: query.status,
      classId: query.class_id,
      page: query.page ?? 1,
      limit: query.limit ?? 25,
      organizationScope: requestSchoolScope(req),
      authorizedRoleRows: req.authorizedRoleRows,
      grantedSchoolIds: req.studentsListGrantSchools,
      identityOnly: requiresWardenStudentIdentity(req.authorizedRoles),
    });
    return { success: true, data: result.data, meta: result.meta };
  }

  @Get('stats')
  @UseGuards(RolesGuard)
  @Roles(...STUDENT_STATS_ROLES)
  @ApiOperation({ summary: 'Get student statistics' })
  @ApiStudentStatsOk()
  @ApiUnauthorized()
  @ApiForbiddenRole()
  getStats(@Request() req: RoleScopedRequest) {
    return this.studentsService.getStats(req.user.sub, studentsReader(req));
  }

  @Get('count')
  @UseGuards(RolesGuard)
  @Roles(UserRole.ADMIN, UserRole.TEACHER, UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'Count students (optionally by enrollment status)' })
  @ApiStudentCountOk()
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
  @UseGuards(RolesGuard, StudentSchoolScopeGuard, ParentChildGuard)
  @Roles(UserRole.ADMIN, UserRole.TEACHER, UserRole.PARENT)
  @ApiOperation({ summary: 'Get a student by ID' })
  @ApiStudentDetailOk()
  @ApiBadRequestUnauthorized()
  @ApiResponse({ status: 403, description: 'Parent not linked to student' })
  @ApiResponse({ status: 404, description: 'Student not found' })
  findOne(
    @Param('id', ParseUUIDPipe) id: string,
    @Request() req: RoleScopedRequest,
  ) {
    return this.studentsService.findOne(id, req.user.sub, {
      organizationScope: req.organizationScope,
      authorizedRoles: req.authorizedRoles,
      authorizedRoleRows: req.authorizedRoleRows,
      tenantId: requireTenantId(req.user?.tenant_id),
    });
  }
}
