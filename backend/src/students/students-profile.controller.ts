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
import {
  ApiStudentScopeNotFound,
  ApiStudentScopeResponses,
} from '../common/decorators/api-student-scope-responses.decorator';
import { AuditService } from '../audit/audit.service';
import {
  COUNSELING_ROLES,
  auditCounseling,
} from '../counseling/counseling.access';
import { requireRequestUserId } from '../common/guards/request-user-id';

@ApiTags('Students')
@ApiBearerAuth('supabase-jwt')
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
  @ApiResponse({
    status: 403,
    description: 'Parent/student not linked to this student',
  })
  @ApiStudentScopeNotFound()
  getCertificates(
    @Param('id', ParseUUIDPipe) id: string,
    @Request() req: AuthenticatedRequest,
  ) {
    return this.studentsService.getCertificates(id, req.user?.tenant_id ?? '');
  }

  @Get(':id/achievements')
  @Roles(UserRole.ADMIN, UserRole.TEACHER, UserRole.PARENT, UserRole.STUDENT)
  @UseGuards(ParentChildGuard)
  @ApiOperation({ summary: 'Get achievements for a student' })
  @ApiResponse({
    status: 403,
    description: 'Parent/student not linked to this student',
  })
  @ApiStudentScopeNotFound()
  getAchievements(
    @Param('id', ParseUUIDPipe) id: string,
    @Request() req: AuthenticatedRequest,
  ) {
    return this.studentsService.getAchievements(id, req.user?.tenant_id ?? '');
  }

  // Two-segment path avoids StudentsController's GET :id (ParseUUIDPipe).
  // R78: second door onto counseling notes: SAME gate as /counseling/*
  // (COUNSELING_ROLES, never blanket TEACHER) + audit row.
  @Get('counseling/sessions')
  @Roles(...COUNSELING_ROLES)
  @ApiOperation({ summary: 'List counseling sessions with optional filters' })
  @ApiStudentScopeResponses('Counseling sessions returned')
  getCounselingSessions(
    @Request() req: RoleScopedRequest,
    @Query() query: CounselingSessionsQueryDto,
  ) {
    const { studentId, counselorId } = query;
    auditCounseling(this.auditService, req, 'READ', 'students-list', studentId);
    return this.studentsService.getCounselingSessions(
      req.user?.tenant_id ?? '',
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
    return this.studentsService.getCoursesCount(id, req.user?.tenant_id ?? '');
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
      requireRequestUserId(req),
      req.organizationScope ?? NO_STUDENT_ORGANIZATION_SCOPE,
    );
  }
}
