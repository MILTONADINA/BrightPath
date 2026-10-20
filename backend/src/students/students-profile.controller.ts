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
import { Request as ExpressRequest } from 'express';
import { StudentCreateCounselingSessionDto } from './dto/create-counseling-session.dto';
import { BulkImportStudentsDto } from './dto/bulk-import-students.dto';
import { StudentsService } from './students.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard, type RoleScopedRequest } from '../auth/roles.guard';
import { NO_STUDENT_ORGANIZATION_SCOPE } from './student-atomic-update.helper';
import { Roles, UserRole } from '../auth/roles.decorator';
import { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import { ParentChildGuard } from '../common/guards/parent-child.guard';
import { StudentSchoolScopeGuard } from '../common/guards/school-scoped-resource.guards';
import { AuditService } from '../audit/audit.service';
import {
  COUNSELING_ROLES,
  auditCounseling,
} from '../counseling/counseling.access';
import {
  FeatureEntitlementGuard,
  RequireEntitlement,
} from '../entitlements/feature-entitlement.guard';
import { runBulkStudentImport } from './students-profile-bulk-import.helper';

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
  getAchievements(
    @Param('id', ParseUUIDPipe) id: string,
    @Request() req: AuthenticatedRequest,
  ) {
    return this.studentsService.getAchievements(id, req.user?.tenant_id ?? '');
  }

  // Two-segment path: a single-segment literal (e.g. 'counseling-sessions')
  // collides with StudentsController's GET :id (ParseUUIDPipe) which is
  // registered first, so the literal was rejected with HTTP 400. Nesting under
  // 'counseling/sessions' makes it collision-free.
  // R78: second door onto confidential counseling notes — must carry the SAME
  // gate as /counseling/* (COUNSELING_ROLES, never blanket TEACHER) + audit row.
  @Get('counseling/sessions')
  @Roles(...COUNSELING_ROLES)
  @ApiOperation({ summary: 'List counseling sessions with optional filters' })
  getCounselingSessions(
    @Request() req: RoleScopedRequest,
    @Query('studentId') studentId?: string,
    @Query('counselorId') counselorId?: string,
  ) {
    auditCounseling(this.auditService, req, 'READ', 'students-list', studentId);
    return this.studentsService.getCounselingSessions(
      req.user?.tenant_id ?? '',
      req.organizationScope ?? NO_STUDENT_ORGANIZATION_SCOPE,
      studentId,
      counselorId,
    );
  }

  @Get(':id/courses-count')
  // R62-05: a STUDENT may read their OWN courses count and a PARENT their
  // child's — the student dashboard's "My Courses" stat reads this. ParentChildGuard
  // (reads the :id param as the studentId) verifies student-self / guardian link;
  // staff (hierarchy < 80) short-circuit. Without STUDENT/PARENT here the stat
  // 403'd and silently rendered 0 for every student.
  @Roles(
    UserRole.ADMIN,
    UserRole.TEACHER,
    UserRole.PRINCIPAL,
    UserRole.STUDENT,
    UserRole.PARENT,
  )
  @UseGuards(ParentChildGuard)
  @ApiOperation({ summary: 'Get number of courses a student is enrolled in' })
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
  createCounselingSession(
    @Body() dto: StudentCreateCounselingSessionDto,
    @Request() req: ExpressRequest,
  ) {
    auditCounseling(this.auditService, req, 'CREATE', 'create', dto.student_id);
    return this.studentsService.createCounselingSession(
      dto,
      req.user?.sub ?? '',
    );
  }

  @Post('bulk-import')
  @UseGuards(FeatureEntitlementGuard)
  @RequireEntitlement('bulk_operations')
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Bulk import students' })
  @ApiResponse({ status: 201, description: 'Students imported' })
  bulkImportStudents(
    @Body() dto: BulkImportStudentsDto,
    @Request() req: AuthenticatedRequest,
  ) {
    return runBulkStudentImport(this.studentsService, dto, req);
  }
}
