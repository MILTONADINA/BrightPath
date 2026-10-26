import { requireTenantId } from '../common/require-tenant-id';
import {
  Controller,
  Get,
  Param,
  Query,
  UseGuards,
  Req,
  ParseUUIDPipe,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
  ApiUnauthorizedResponse,
  ApiForbiddenResponse,
} from '@nestjs/swagger';
import { EnrollmentsService } from './enrollments.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard, type RoleScopedRequest } from '../auth/roles.guard';
import { studentListReader } from '../common/student-list-scope.helper';
import { Roles, UserRole } from '../auth/roles.decorator';
import { ParentChildGuard } from '../common/guards/parent-child.guard';
import {
  requestSchoolScope,
  StudentSchoolScopeGuard,
  studentReadScopeWhere,
} from '../common/guards/school-scoped-resource.guards';
import { ListEnrollmentsQueryDto } from './dto/list-enrollments-query.dto';
import {
  CheckEnrollmentQueryDto,
  EnrollmentStatsQueryDto,
} from './dto/enrollment-read-queries.dto';
import { ApiEnrollmentListOk } from './enrollment-list-api.decorator';
import { PageWindowQueryDto } from '../common/dto/page-window.dto';
import {
  ApiBadRequestUnauthorized,
  ApiForbiddenRole,
  ApiSchoolScopeResponses,
} from '../common/decorators/api-student-scope-responses.decorator';
@ApiTags('Enrollments')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('enrollments')
@UseGuards(SupabaseGuard, RolesGuard, StudentSchoolScopeGuard)
export class EnrollmentsController {
  constructor(private readonly enrollmentsService: EnrollmentsService) {}

  @Get()
  @Roles(UserRole.ADMIN, UserRole.TEACHER, UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'List all enrollments with optional filters' })
  @ApiEnrollmentListOk()
  @ApiBadRequestUnauthorized()
  @ApiForbiddenRole()
  async findAll(
    @Req() req: RoleScopedRequest,
    @Query() query: ListEnrollmentsQueryDto,
  ) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    return this.enrollmentsService.findAll(tenantId, studentListReader(req), {
      classSectionId: query.classSectionId,
      academicYearId: query.academicYearId,
      status: query.status,
      page: query.page ?? 1,
      limit: query.limit ?? 25,
    });
  }

  @Get('stats')
  @Roles(UserRole.ADMIN, UserRole.TEACHER, UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'Get enrollment statistics' })
  @ApiResponse({ status: 200, description: 'Enrollment statistics returned' })
  @ApiBadRequestUnauthorized()
  @ApiForbiddenRole()
  async getStats(
    @Req() req: RoleScopedRequest,
    @Query() query: EnrollmentStatsQueryDto,
  ) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    return this.enrollmentsService.getStats(
      tenantId,
      studentListReader(req),
      query.academicYearId,
    );
  }

  @Get('check')
  @Roles(UserRole.ADMIN, UserRole.TEACHER)
  @ApiOperation({ summary: 'Check if an enrollment already exists' })
  @ApiResponse({ status: 200, description: 'Enrollment, or null if none' })
  @ApiSchoolScopeResponses('Student')
  async checkExisting(
    @Req() req: RoleScopedRequest,
    @Query() query: CheckEnrollmentQueryDto,
  ) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    return this.enrollmentsService.checkExisting(
      tenantId,
      requestSchoolScope(req),
      query.studentId,
      query.classSectionId,
      query.academicYearId,
      query.status,
    );
  }

  @Get('student/:studentId')
  @Roles(UserRole.ADMIN, UserRole.TEACHER, UserRole.PARENT, UserRole.STUDENT)
  // Cross-family IDOR guard: PARENT/STUDENT-only callers must be the student
  // or a linked guardian. Mirrors GradesReadController.findByStudent.
  @UseGuards(ParentChildGuard)
  @ApiOperation({ summary: 'Get enrollments for a student' })
  @ApiSchoolScopeResponses('Student', 'Student enrollments returned')
  async findByStudent(
    @Req() req: RoleScopedRequest,
    @Param('studentId', ParseUUIDPipe) studentId: string,
    @Query() window: PageWindowQueryDto,
  ) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    return this.enrollmentsService.findByStudent(
      tenantId,
      studentReadScopeWhere(req),
      studentId,
      window,
    );
  }

  @Get('student/:studentId/detailed')
  @Roles(UserRole.ADMIN, UserRole.TEACHER, UserRole.PARENT)
  // Cross-family IDOR guard: /detailed also returns names + placement, so a
  // PARENT must be a linked guardian (staff pass through).
  @UseGuards(ParentChildGuard)
  @ApiOperation({ summary: 'Get detailed enrollments for a student' })
  @ApiSchoolScopeResponses('Student', 'Detailed enrollments returned')
  async findByStudentDetailed(
    @Req() req: RoleScopedRequest,
    @Param('studentId', ParseUUIDPipe) studentId: string,
    @Query() window: PageWindowQueryDto,
  ) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    return this.enrollmentsService.findByStudentDetailed(
      tenantId,
      studentReadScopeWhere(req),
      studentId,
      window,
    );
  }
}
