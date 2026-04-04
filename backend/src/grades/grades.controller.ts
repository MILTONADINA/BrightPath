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
  Req,
  ParseUUIDPipe,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiParam,
  ApiQuery,
  ApiBearerAuth,
} from '@nestjs/swagger';
import { GradesService } from './grades.service';
import { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import { CreateGradeDto } from './dto/create-grade.dto';
import { UpdateGradeDto } from './dto/update-grade.dto';
import { SetupGradingSystemsDto } from './dto/setup-grading-systems.dto';
import { ApproveGradeDto, VoidAssessmentDto, BulkGradeEntryDto } from './dto/grades-misc.dto';
import { PublishBulkGradesDto } from './dto/publish-bulk-grades.dto';
import { GradesQueryDto, GradeStatisticsQueryDto } from './dto/grades-query.dto';
import { PaginationQueryDto } from '../common/dto/pagination.dto';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { ParentChildGuard } from '../common/guards/parent-child.guard';

@ApiTags('Grades')
@ApiBearerAuth('supabase-jwt')
@Controller('grades')
@UseGuards(SupabaseGuard, RolesGuard)
export class GradesController {
  constructor(private readonly gradesService: GradesService) {}

  // ============ GRADE CRUD ============

  @Post()
  @Roles(UserRole.TEACHER, UserRole.ADMIN, UserRole.SCHOOL_ADMIN, UserRole.PRINCIPAL, UserRole.HOD)
  @ApiOperation({ summary: 'Create a single grade entry' })
  @ApiResponse({ status: 201, description: 'Grade created' })
  @ApiResponse({ status: 400, description: 'Validation failed' })
  create(@Body() createDto: CreateGradeDto, @Req() req: AuthenticatedRequest) {
    return this.gradesService.create(createDto, req.user.sub);
  }

  @Post('bulk')
  @Roles(UserRole.TEACHER, UserRole.ADMIN, UserRole.SCHOOL_ADMIN, UserRole.PRINCIPAL, UserRole.HOD)
  @ApiOperation({ summary: 'Create multiple grade entries at once' })
  @ApiResponse({ status: 201, description: 'Grades created' })
  createBulk(@Body() createDtos: CreateGradeDto[], @Req() req: AuthenticatedRequest) {
    return this.gradesService.createBulk(createDtos, req.user.sub);
  }

  @Post('upsert')
  @Roles(UserRole.TEACHER, UserRole.ADMIN)
  @ApiOperation({ summary: 'Create or update a grade entry (upsert)' })
  @ApiResponse({ status: 201, description: 'Grade created or updated' })
  upsert(@Body() createDto: CreateGradeDto, @Req() req: AuthenticatedRequest) {
    return this.gradesService.upsert(createDto, req.user.sub);
  }

  @Post('bulk-upsert')
  @Roles(UserRole.TEACHER, UserRole.ADMIN)
  @ApiOperation({ summary: 'Bulk create or update grade entries' })
  @ApiResponse({ status: 201, description: 'Grades created/updated' })
  bulkUpsert(@Body() createDtos: CreateGradeDto[], @Req() req: AuthenticatedRequest) {
    return this.gradesService.bulkUpsert(createDtos, req.user.sub);
  }

  @Get()
  @Roles(UserRole.TEACHER, UserRole.ADMIN, UserRole.SCHOOL_ADMIN, UserRole.PRINCIPAL, UserRole.HOD, UserRole.PARENT, UserRole.STUDENT)
  @ApiOperation({ summary: 'List grades with optional filters' })
  @ApiResponse({ status: 200, description: 'Filtered grade list' })
  findAll(@Query() query: GradesQueryDto, @Query() pagination: PaginationQueryDto, @Req() req: AuthenticatedRequest) {
    const tenantId = req.user.tenant_id || '';
    return this.gradesService.findAll(tenantId, {
      studentId: query.studentId,
      subjectId: query.subjectId,
      classId: query.classId,
      termId: query.termId,
      assessmentId: query.assessmentId,
      page: pagination.page ?? 1,
      limit: pagination.limit ?? 25,
    });
  }

  @Get('student/:studentId')
  @Roles(UserRole.TEACHER, UserRole.ADMIN, UserRole.SCHOOL_ADMIN, UserRole.PRINCIPAL, UserRole.HOD, UserRole.PARENT, UserRole.STUDENT)
  @UseGuards(ParentChildGuard)
  @ApiOperation({ summary: 'Get all grades for a specific student' })
  @ApiParam({ name: 'studentId', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Student grades with subject details' })
  @ApiResponse({ status: 403, description: 'Parent not linked to this student' })
  findByStudent(
    @Param('studentId', ParseUUIDPipe) studentId: string,
    @Query('termId') termId: string,
    @Req() req: AuthenticatedRequest,
  ) {
    const tenantId = req.user.tenant_id || '';
    return this.gradesService.findByStudent(studentId, tenantId, termId);
  }

  @Get('average/:studentId/:subjectId/:termId')
  @Roles(UserRole.TEACHER, UserRole.ADMIN, UserRole.SCHOOL_ADMIN, UserRole.PRINCIPAL, UserRole.HOD, UserRole.PARENT, UserRole.STUDENT)
  @UseGuards(ParentChildGuard)
  @ApiOperation({ summary: 'Calculate weighted average for a student in a subject for a term' })
  @ApiParam({ name: 'studentId', format: 'uuid' })
  @ApiParam({ name: 'subjectId', format: 'uuid' })
  @ApiParam({ name: 'termId', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Calculated average with breakdown' })
  calculateAverage(
    @Param('studentId', ParseUUIDPipe) studentId: string,
    @Param('subjectId', ParseUUIDPipe) subjectId: string,
    @Param('termId', ParseUUIDPipe) termId: string,
    @Req() req: AuthenticatedRequest,
  ) {
    const tenantId = req.user.tenant_id || '';
    return this.gradesService.calculateStudentAverage(studentId, subjectId, termId, tenantId);
  }

  @Patch(':id')
  @Roles(UserRole.TEACHER, UserRole.ADMIN, UserRole.SCHOOL_ADMIN, UserRole.PRINCIPAL, UserRole.HOD)
  @ApiOperation({ summary: 'Update a grade entry' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Grade updated' })
  @ApiResponse({ status: 403, description: 'Grade is locked/published' })
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() updateDto: UpdateGradeDto,
    @Req() req: AuthenticatedRequest,
  ) {
    const tenantId = req.user.tenant_id || '';
    return this.gradesService.update(id, tenantId, updateDto);
  }

  @Delete(':id')
  @Roles(UserRole.TEACHER, UserRole.ADMIN, UserRole.SCHOOL_ADMIN, UserRole.PRINCIPAL, UserRole.HOD)
  @ApiOperation({ summary: 'Delete a grade entry' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Grade deleted' })
  remove(@Param('id', ParseUUIDPipe) id: string, @Req() req: AuthenticatedRequest) {
    const tenantId = req.user.tenant_id || '';
    return this.gradesService.remove(id, tenantId);
  }

  // ============ PUBLISHING & WORKFLOW ============

  @Post(':id/publish')
  @Roles(UserRole.TEACHER, UserRole.ADMIN, UserRole.SCHOOL_ADMIN, UserRole.PRINCIPAL, UserRole.HOD)
  @ApiOperation({ summary: 'Publish a grade (make visible to students/parents)' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Grade published' })
  @ApiResponse({ status: 409, description: 'Grade already published' })
  publish(@Param('id', ParseUUIDPipe) id: string, @Req() req: AuthenticatedRequest) {
    const tenantId = req.user.tenant_id || '';
    return this.gradesService.publish(id, tenantId, req.user.sub);
  }

  @Post('publish-bulk')
  @Roles(UserRole.TEACHER, UserRole.ADMIN, UserRole.SCHOOL_ADMIN, UserRole.PRINCIPAL, UserRole.HOD)
  @ApiOperation({ summary: 'Bulk publish multiple grades' })
  @ApiResponse({ status: 200, description: 'Grades published' })
  publishBulk(@Body() dto: PublishBulkGradesDto, @Req() req: AuthenticatedRequest) {
    const tenantId = req.user.tenant_id || '';
    return this.gradesService.publishBulk(dto.ids, tenantId, req.user.sub);
  }

  // ============ GRADING SYSTEMS ============

  @Post('grading-systems')
  @Roles(UserRole.ADMIN, UserRole.SCHOOL_ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'Set up grading systems for a tenant (percentage, letter, points)' })
  @ApiResponse({ status: 201, description: 'Grading systems configured' })
  setupGradingSystems(
    @Body() dto: SetupGradingSystemsDto,
    @Req() req: AuthenticatedRequest,
  ) {
    const tenantId = req.user.tenant_id || '';
    return this.gradesService.setupGradingSystems(dto, tenantId, req.user.sub);
  }

  // ============ REPORTS ============

  @Get('report-card/:studentId')
  @Roles(UserRole.TEACHER, UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.PARENT, UserRole.STUDENT)
  @UseGuards(ParentChildGuard)
  @ApiOperation({ summary: 'Generate a report card for a student' })
  @ApiParam({ name: 'studentId', format: 'uuid' })
  @ApiQuery({ name: 'termId', required: true, description: 'Term ID for report card' })
  @ApiResponse({ status: 200, description: 'Report card data with subject grades and averages' })
  @ApiResponse({ status: 404, description: 'Term ID is required' })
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
  @ApiResponse({ status: 200, description: 'Full transcript with all terms and subjects' })
  getTranscript(
    @Param('studentId', ParseUUIDPipe) studentId: string,
    @Req() req: AuthenticatedRequest,
  ) {
    const tenantId = req.user.tenant_id || '';
    return this.gradesService.generateTranscript(studentId, tenantId);
  }

  @Get('statistics')
  @Roles(UserRole.TEACHER, UserRole.ADMIN, UserRole.SCHOOL_ADMIN, UserRole.PRINCIPAL, UserRole.HOD, UserRole.EXAM_OFFICER)
  @ApiOperation({ summary: 'Get grade statistics (distribution, averages) for a class/subject/assessment' })
  @ApiResponse({ status: 200, description: 'Statistical breakdown' })
  getGradeStatistics(@Query() query: GradeStatisticsQueryDto, @Req() req: AuthenticatedRequest) {
    const tenantId = req.user.tenant_id || '';
    return this.gradesService.getGradeStatistics(tenantId, query.classId ?? '', query.subjectId ?? '', query.assessmentId ?? '');
  }

  // ============ ASSESSMENT VERIFICATION WORKFLOW ============

  @Post('assessments/:id/verify-hod')
  @Roles(UserRole.HOD, UserRole.ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'HOD verifies/approves an assessment\'s grades' })
  @ApiParam({ name: 'id', description: 'Assessment ID', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Assessment verified by HOD' })
  @ApiResponse({ status: 403, description: 'Assessment is locked' })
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
  @ApiResponse({ status: 200, description: 'Assessment verified by exam officer' })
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
  @ApiResponse({ status: 200, description: 'Grades released and visible to students/parents' })
  releaseGrades(@Param('id', ParseUUIDPipe) id: string, @Req() req: AuthenticatedRequest) {
    return this.gradesService.releaseGrades(id, req.user.tenant_id || '');
  }

  @Post('assessments/:id/reject')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.HOD)
  @ApiOperation({ summary: 'Reject an assessment — returns to teacher for corrections' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Assessment rejected with reason' })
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
  @ApiResponse({ status: 200, description: 'Assessment detail with per-student grades and statistics' })
  getAssessmentDetail(@Param('id', ParseUUIDPipe) id: string, @Req() req: AuthenticatedRequest) {
    return this.gradesService.getAssessmentDetailWithStats(id, req.user.tenant_id || '');
  }
}
