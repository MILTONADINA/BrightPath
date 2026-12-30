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
import { CounselingSessionResponseDto } from './dto/counseling-session-response.dto';
import { StudentCreateCounselingSessionDto } from './dto/create-counseling-session.dto';
import { StudentsService } from './students.service';
import { CounselingSessionsQueryDto } from './dto/students-read-queries.dto';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard, type RoleScopedRequest } from '../auth/roles.guard';
import { counselingScopedActor } from '../counseling/counseling-actor';
import { Roles, UserRole } from '../auth/roles.decorator';
import { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import { ParentChildGuard } from '../common/guards/parent-child.guard';
import { StudentSchoolScopeGuard } from '../common/guards/school-scoped-resource.guards';
import { ApiStudentScopeResponses } from '../common/decorators/api-student-scope-responses.decorator';
import { AuditService } from '../audit/audit.service';
import { auditCounseling } from '../counseling/counseling.access';
import { CounselingProfileGuard } from '../counseling/counseling-profile.guard';
import { CounselingCapabilityGuard } from '../counseling/counseling-capability.guard';
import { COUNSELING_CAPABILITY as CAP } from '../counseling/counseling-capability.service';
import { CounselingLegacyAccessService } from '../counseling/counseling-legacy-access.service';
import { CounselingLegacyRoute } from '../counseling/counseling-legacy-route.decorator';
import { FamilyRouteInBuild } from '../common/department-family-release.helper';

@ApiTags('Students')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('students')
@UseGuards(SupabaseGuard)
export class StudentsProfileController {
  constructor(
    private readonly studentsService: StudentsService,
    private readonly auditService: AuditService,
    private readonly access: CounselingLegacyAccessService,
  ) {}

  // Two-segment path avoids StudentsController's GET :id (ParseUUIDPipe).
  // R78: second door onto counseling sessions. Feature 10 FR-007/FR-009: the
  // SAME authorization as /counseling/sessions (release-profile guard, the
  // counseling capability, the caller's own counselor assignment), never a
  // role list; the school scope is where the capability is held.
  @FamilyRouteInBuild('BP-DEPT-COUNSEL-001')
  @Get('counseling/sessions')
  @UseGuards(CounselingProfileGuard, CounselingCapabilityGuard)
  @CounselingLegacyRoute('counseling.sessions', CAP.SESSION_READ)
  @ApiOperation({ summary: 'List counseling sessions with optional filters' })
  @ApiStudentRecordList(
    'Counseling sessions returned',
    CounselingSessionResponseDto,
  )
  getCounselingSessions(
    @Request() req: RoleScopedRequest,
    @Query() query: CounselingSessionsQueryDto,
  ) {
    const { tenantId, actorId, scope } = counselingScopedActor(req);
    // A counselorId naming anyone but the caller is refused (403).
    return this.access
      .ownCounselor(tenantId, actorId, query.counselorId)
      .then((own) => {
        const { studentId } = query;
        auditCounseling(
          this.auditService,
          req,
          'READ',
          'students-list',
          studentId,
        );
        return this.studentsService.getCounselingSessions(
          tenantId,
          scope,
          studentId,
          own,
          query,
        );
      });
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
  @UseGuards(RolesGuard, StudentSchoolScopeGuard, ParentChildGuard)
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

  @FamilyRouteInBuild('BP-DEPT-COUNSEL-001')
  @Post('counseling/sessions')
  @UseGuards(CounselingProfileGuard, CounselingCapabilityGuard)
  @CounselingLegacyRoute('counseling.sessions', CAP.SESSION_WRITE)
  @ApiOperation({ summary: 'Create a counseling session for a student' })
  @ApiResponse({ status: 201, description: 'Counseling session created' })
  @ApiStudentScopeResponses()
  createCounselingSession(
    @Body() dto: StudentCreateCounselingSessionDto,
    @Request() req: RoleScopedRequest,
  ) {
    const { tenantId, actorId, scope } = counselingScopedActor(req);
    // The session is assigned to the caller: another counselor_id is refused.
    return this.access
      .ownCounselor(tenantId, actorId, dto.counselor_id)
      .then(() => {
        auditCounseling(
          this.auditService,
          req,
          'CREATE',
          'create',
          dto.student_id,
        );
        return this.studentsService.createCounselingSession(
          dto,
          actorId,
          scope,
        );
      });
  }
}
