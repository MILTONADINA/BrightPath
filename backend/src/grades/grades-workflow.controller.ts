import {
  Controller, Get, Post, Body, Param, Query,
  UseGuards, Req, ParseUUIDPipe,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiParam, ApiQuery, ApiBearerAuth } from '@nestjs/swagger';
import { GradesService } from './grades.service';
import { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import { SetupGradingSystemsDto } from './dto/setup-grading-systems.dto';
import { ApproveGradeDto, VoidAssessmentDto, BulkGradeEntryDto } from './dto/grades-misc.dto';
import { PublishBulkGradesDto } from './dto/publish-bulk-grades.dto';
import { GradeStatisticsQueryDto } from './dto/grades-query.dto';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { ParentChildGuard } from '../common/guards/parent-child.guard';

/**
 * Grades Workflow Controller
 * Handles publishing, grading systems, reports, and assessment verification.
 */
@ApiTags('Grades')
@ApiBearerAuth('supabase-jwt')
@Controller('grades')
@UseGuards(SupabaseGuard, RolesGuard)
export class GradesWorkflowController {
  constructor(private readonly gradesService: GradesService) {}

  // ============ PUBLISHING & WORKFLOW ============

  @Post(':id/publish')
  @Roles(UserRole.TEACHER, UserRole.ADMIN, UserRole.SCHOOL_ADMIN, UserRole.PRINCIPAL, UserRole.HOD)
  @ApiOperation({ summary: 'Publish a grade (make visible to students/parents)' })
  @ApiParam({ name: 'id', format: 'uuid' })
  publish(@Param('id', ParseUUIDPipe) id: string, @Req() req: AuthenticatedRequest) {
    const tenantId = req.user.tenant_id || '';
    return this.gradesService.publish(id, tenantId, req.user.sub);
  }

  @Post('publish-bulk')
  @Roles(UserRole.TEACHER, UserRole.ADMIN, UserRole.SCHOOL_ADMIN, UserRole.PRINCIPAL, UserRole.HOD)
  @ApiOperation({ summary: 'Bulk publish multiple grades' })
  publishBulk(@Body() dto: PublishBulkGradesDto, @Req() req: AuthenticatedRequest) {
    const tenantId = req.user.tenant_id || '';
    return this.gradesService.publishBulk(dto.ids, tenantId, req.user.sub);
  }

  // ============ GRADING SYSTEMS ============

  @Post('grading-systems')
  @Roles(UserRole.ADMIN, UserRole.SCHOOL_ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'Set up grading systems for a tenant (percentage, letter, points)' })
  @ApiResponse({ status: 201, description: 'Grading systems configured' })
  setupGradingSystems(@Body() dto: SetupGradingSystemsDto, @Req() req: AuthenticatedRequest) {
    const tenantId = req.user.tenant_id || '';
    return this.gradesService.setupGradingSystems(dto, tenantId, req.user.sub);
  }

  // ============ REPORTS ============

  @Get('report-card/:studentId')
  @Roles(UserRole.TEACHER, UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.PARENT, UserRole.STUDENT)
  @UseGuards(ParentChildGuard)
  @ApiOperation({ summary: 'Generate a report card for a student' })
  @ApiParam({ name: 'studentId', format: 'uuid' })
  @ApiQuery({ name: 'termId', required: true })
  getReportCard(
    @Param('studentId', ParseUUIDPipe) studentId: string,
    @Query('termId') termId: string,
    @Req() req: AuthenticatedRequest,
  ) {
    if (!termId) throw new DomainException(ErrorCode.VALIDATION_FIELD_REQUIRED, 'Term ID is required for Report Card');
    const tenantId = req.user.tenant_id || '';
    return this.gradesService.generateReportCard(studentId, termId, tenantId);
  }

  @Get('transcript/:studentId')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.HOD)
  @ApiOperation({ summary: 'Generate a full academic transcript for a student' })
  @ApiParam({ name: 'studentId', format: 'uuid' })
  getTranscript(@Param('studentId', ParseUUIDPipe) studentId: string, @Req() req: AuthenticatedRequest) {
    const tenantId = req.user.tenant_id || '';
    return this.gradesService.generateTranscript(studentId, tenantId);
  }

  @Get('statistics')
  @Roles(UserRole.TEACHER, UserRole.ADMIN, UserRole.SCHOOL_ADMIN, UserRole.PRINCIPAL, UserRole.HOD, UserRole.EXAM_OFFICER)
  @ApiOperation({ summary: 'Get grade statistics (distribution, averages) for a class/subject/assessment' })
  getGradeStatistics(@Query() query: GradeStatisticsQueryDto, @Req() req: AuthenticatedRequest) {
    const tenantId = req.user.tenant_id || '';
    return this.gradesService.getGradeStatistics(tenantId, query.classId ?? '', query.subjectId ?? '', query.assessmentId ?? '');
  }

  // ============ ASSESSMENT VERIFICATION WORKFLOW ============

  @Post('assessments/:id/verify-hod')
  @Roles(UserRole.HOD, UserRole.ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'HOD verifies/approves an assessment\'s grades' })
  @ApiParam({ name: 'id', description: 'Assessment ID', format: 'uuid' })
  verifyAsHOD(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: ApproveGradeDto,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.gradesService.verifyAssessmentAsHOD(id, body.approved, body.notes || '', req.user.sub, req.user.tenant_id || '');
  }

  @Post('assessments/:id/verify-exam-officer')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'Exam officer verifies an assessment\'s grades' })
  @ApiParam({ name: 'id', format: 'uuid' })
  verifyAsExamOfficer(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: ApproveGradeDto,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.gradesService.verifyAssessmentAsExamOfficer(id, body.approved, body.notes || '', req.user.sub, req.user.tenant_id || '');
  }

  @Post('assessments/:id/release')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'Release grades to students and parents' })
  @ApiParam({ name: 'id', format: 'uuid' })
  releaseGrades(@Param('id', ParseUUIDPipe) id: string, @Req() req: AuthenticatedRequest) {
    return this.gradesService.releaseGrades(id, req.user.tenant_id || '');
  }

  @Post('assessments/:id/reject')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.HOD)
  @ApiOperation({ summary: 'Reject an assessment — returns to teacher for corrections' })
  @ApiParam({ name: 'id', format: 'uuid' })
  rejectAssessment(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: VoidAssessmentDto,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.gradesService.rejectAssessment(id, body.reason, req.user.tenant_id || '');
  }

  @Post('assessments/:id/import')
  @Roles(UserRole.ADMIN, UserRole.TEACHER)
  @ApiOperation({ summary: 'Import grades for an assessment from bulk data' })
  @ApiParam({ name: 'id', description: 'Assessment ID', format: 'uuid' })
  @ApiResponse({ status: 201, description: 'Grades imported' })
  importGrades(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: BulkGradeEntryDto,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.gradesService.importGrades(id, body.grades, req.user.tenant_id || '', req.user.sub);
  }

  @Get('assessments/:id/detail')
  @Roles(UserRole.TEACHER, UserRole.ADMIN, UserRole.SCHOOL_ADMIN, UserRole.PRINCIPAL, UserRole.HOD, UserRole.EXAM_OFFICER)
  @ApiOperation({ summary: 'Get detailed assessment info with grade statistics' })
  @ApiParam({ name: 'id', format: 'uuid' })
  getAssessmentDetail(@Param('id', ParseUUIDPipe) id: string, @Req() req: AuthenticatedRequest) {
    return this.gradesService.getAssessmentDetailWithStats(id, req.user.tenant_id || '');
  }
}
