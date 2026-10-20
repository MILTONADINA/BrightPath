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
import { Request as ExpressRequest } from 'express';
import { StudentCreateCounselingSessionDto } from './dto/create-counseling-session.dto';
import { BulkImportStudentsDto } from './dto/bulk-import-students.dto';
import { StudentsService } from './students.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import { ParentChildGuard } from '../common/guards/parent-child.guard';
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
import { requestActorId, requestTenantId } from './student-ids.helper';
@ApiTags('Students')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('students')
@UseGuards(SupabaseGuard, RolesGuard)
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
    return this.studentsService.getCertificates(id, requestTenantId(req));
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
    return this.studentsService.getAchievements(id, requestTenantId(req));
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
    @Request() req: ExpressRequest,
    @Query('studentId') studentId?: string,
    @Query('counselorId') counselorId?: string,
  ) {
    auditCounseling(this.auditService, req, 'READ', 'students-list', studentId);
    return this.studentsService.getCounselingSessions(
      requestTenantId(req),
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
    return this.studentsService.getCoursesCount(id, requestTenantId(req));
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
      requestActorId(req),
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
