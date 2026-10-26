import { requireActorId } from '../common/require-actor-id';
import { requireTenantId } from '../common/require-tenant-id';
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
  ApiUnauthorizedResponse,
  ApiForbiddenResponse,
} from '@nestjs/swagger';
import { ApiStudentRecordList } from './student-records-api.decorator';
import {
  StudentAchievementResponseDto,
  StudentCertificateResponseDto,
} from './dto/student-records-response.dto';
import { CounselingSessionResponseDto } from './dto/counseling-session-response.dto';
import { StudentCreateCounselingSessionDto } from './dto/create-counseling-session.dto';
import { StudentsService } from './students.service';
import { CounselingSessionsQueryDto } from './dto/students-read-queries.dto';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard, type RoleScopedRequest } from '../auth/roles.guard';
import { NO_STUDENT_ORGANIZATION_SCOPE } from './student-atomic-update.helper';
import { Roles, UserRole } from '../auth/roles.decorator';
import { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import { ParentChildGuard } from '../common/guards/parent-child.guard';
import { StudentSchoolScopeGuard } from '../common/guards/school-scoped-resource.guards';
import { ApiStudentScopeResponses } from '../common/decorators/api-student-scope-responses.decorator';
import { AuditService } from '../audit/audit.service';
import {
  COUNSELING_ROLES,
  auditCounseling,
} from '../counseling/counseling.access';

@ApiTags('Students')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('students')
@UseGuards(SupabaseGuard, RolesGuard, StudentSchoolScopeGuard)
export class StudentsProfileController {
  constructor(
    private readonly studentsService: StudentsService,
    private readonly auditService: AuditService,
  ) {}
  @Get(':id/certificates')
  @Roles(UserRole.ADMIN, UserRole.TEACHER, UserRole.PARENT, UserRole.STUDENT)
  @UseGuards(ParentChildGuard)
  @ApiOperation({ summary: 'Get certificates for a student' })
  @ApiStudentRecordList('Certificates returned', StudentCertificateResponseDto)
  getCertificates(
    @Param('id', ParseUUIDPipe) id: string,
    @Request() req: AuthenticatedRequest,
  ) {
    return this.studentsService.getCertificates(
      id,
      requireTenantId(req.user?.tenant_id),
    );
  }
  @Get(':id/achievements')
  @Roles(UserRole.ADMIN, UserRole.TEACHER, UserRole.PARENT, UserRole.STUDENT)
  @UseGuards(ParentChildGuard)
  @ApiOperation({ summary: 'Get achievements for a student' })
  @ApiStudentRecordList('Achievements returned', StudentAchievementResponseDto)
  getAchievements(
    @Param('id', ParseUUIDPipe) id: string,
    @Request() req: AuthenticatedRequest,
  ) {
    return this.studentsService.getAchievements(
      id,
      requireTenantId(req.user?.tenant_id),
    );
  }

  // Two-segment path avoids StudentsController's GET :id (ParseUUIDPipe).
  // R78: second door onto counseling notes: SAME gate as /counseling/*
  // (COUNSELING_ROLES, never blanket TEACHER) + audit row.
  @Get('counseling/sessions')
  @Roles(...COUNSELING_ROLES)
  @ApiOperation({ summary: 'List counseling sessions with optional filters' })
  @ApiStudentRecordList(
    'Counseling sessions returned',
    CounselingSessionResponseDto,
  )
  getCounselingSessions(
    @Request() req: RoleScopedRequest,
    @Query() query: CounselingSessionsQueryDto,
  ) {
    const { studentId, counselorId } = query;
    auditCounseling(this.auditService, req, 'READ', 'students-list', studentId);
    return this.studentsService.getCounselingSessions(
      requireTenantId(req.user?.tenant_id),
      req.organizationScope ?? NO_STUDENT_ORGANIZATION_SCOPE,
      studentId,
      counselorId,
      query,
    );
  }

  @Get(':id/courses-count')
  // R62-05: STUDENT reads their OWN count, PARENT their child's (dashboard
  // "My Courses" stat); ParentChildGuard verifies self / guardian link.
  @Roles(
    UserRole.ADMIN,
    UserRole.TEACHER,
    UserRole.PRINCIPAL,
    UserRole.STUDENT,
    UserRole.PARENT,
  )
  @UseGuards(ParentChildGuard)
  @ApiOperation({ summary: 'Get number of courses a student is enrolled in' })
  @ApiStudentScopeResponses('Course count returned')
  getCoursesCount(
    @Param('id', ParseUUIDPipe) id: string,
    @Request() req: AuthenticatedRequest,
  ) {
    return this.studentsService.getCoursesCount(
      id,
      requireTenantId(req.user?.tenant_id),
    );
  }

  @Post('counseling/sessions')
  @Roles(...COUNSELING_ROLES)
  @ApiOperation({ summary: 'Create a counseling session for a student' })
  @ApiResponse({ status: 201, description: 'Counseling session created' })
  @ApiStudentScopeResponses()
  createCounselingSession(
    @Body() dto: StudentCreateCounselingSessionDto,
    @Request() req: RoleScopedRequest,
  ) {
    auditCounseling(this.auditService, req, 'CREATE', 'create', dto.student_id);
    return this.studentsService.createCounselingSession(
      dto,
      requireActorId(req.user?.sub),
      req.organizationScope ?? NO_STUDENT_ORGANIZATION_SCOPE,
    );
  }
}
