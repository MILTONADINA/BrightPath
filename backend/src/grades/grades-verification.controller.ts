import {
  Controller,
  Get,
  Post,
  Body,
  Param,
  UseGuards,
  Req,
  ParseUUIDPipe,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiParam,
  ApiBearerAuth,
} from '@nestjs/swagger';
import { GradesService } from './grades.service';
import { GradesAssessmentDetailService } from './grades-assessment-detail.service';
import { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import {
  ApproveGradeDto,
  VoidAssessmentDto,
  BulkGradeEntryDto,
} from './dto/grades-misc.dto';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';

/** Grades Verification Controller (split from GradesWorkflowController). */
@ApiTags('Grades')
@ApiBearerAuth('supabase-jwt')
@Controller('grades')
@UseGuards(SupabaseGuard, RolesGuard)
export class GradesVerificationController {
  constructor(
    private readonly gradesService: GradesService,
    private readonly assessmentDetail: GradesAssessmentDetailService,
  ) {}

  @Post('assessments/:id/verify-hod')
  @Roles(UserRole.HOD, UserRole.ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({ summary: "HOD verifies/approves an assessment's grades" })
  @ApiParam({ name: 'id', description: 'Assessment ID', format: 'uuid' })
  verifyAsHOD(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: ApproveGradeDto,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.gradesService.verifyAssessmentAsHOD(
      id,
      body.approved,
      body.notes || '',
      req.user.sub,
      req.user.tenant_id || '',
      req.userRoles, // R75: dept-binds a plain HOD
    );
  }

  @Post('assessments/:id/verify-exam-officer')
  @Roles(UserRole.EXAM_OFFICER, UserRole.ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({ summary: "Exam officer verifies an assessment's grades" })
  @ApiParam({ name: 'id', format: 'uuid' })
  verifyAsExamOfficer(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: ApproveGradeDto,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.gradesService.verifyAssessmentAsExamOfficer(
      id,
      body.approved,
      body.notes || '',
      req.user.sub,
      req.user.tenant_id || '',
    );
  }

  @Post('assessments/:id/release')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'Release grades to students and parents' })
  @ApiParam({ name: 'id', format: 'uuid' })
  releaseGrades(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.gradesService.releaseGrades(id, req.user.tenant_id || '');
  }

  @Post('assessments/:id/reject')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.HOD)
  @ApiOperation({ summary: 'Reject an assessment back to the teacher' })
  @ApiParam({ name: 'id', format: 'uuid' })
  rejectAssessment(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: VoidAssessmentDto,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.gradesService.rejectAssessment(
      id,
      body.reason,
      req.user.tenant_id || '',
      req.user.sub,
      req.userRoles, // R75: dept-binds a plain HOD
    );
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
    return this.gradesService.importGrades(
      id,
      body.grades,
      req.user.tenant_id || '',
      req.user.sub,
      req.userRoles,
    );
  }

  @Get('assessments/:id/detail')
  @Roles(
    UserRole.TEACHER,
    UserRole.ADMIN,
    UserRole.SCHOOL_ADMIN,
    UserRole.PRINCIPAL,
    UserRole.HOD,
    UserRole.EXAM_OFFICER,
  )
  @ApiOperation({
    summary: 'Get detailed assessment info with grade statistics',
  })
  @ApiParam({ name: 'id', format: 'uuid' })
  getAssessmentDetail(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.assessmentDetail.getAssessmentDetailWithStats(
      id,
      req.user.tenant_id || '',
    );
  }
}
