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
import {
  dispatchVerifyAsHOD,
  dispatchVerifyAsExamOfficer,
  dispatchReleaseGrades,
  dispatchRejectAssessment,
  dispatchImportGrades,
  dispatchAssessmentDetail,
} from './grades-verification-dispatch.helper';
import { GradeAssessmentDetailRead } from './grades-assessment-route-caller.helper';

@ApiTags('Grades')
@ApiBearerAuth('supabase-jwt')
@Controller('grades')
@UseGuards(SupabaseGuard)
export class GradesVerificationController {
  constructor(
    private readonly gradesService: GradesService,
    private readonly assessmentDetail: GradesAssessmentDetailService,
  ) {}

  @Post('assessments/:id/verify-hod')
  @UseGuards(RolesGuard)
  @Roles(
    UserRole.HOD,
    UserRole.ADMIN,
    UserRole.PRINCIPAL,
    UserRole.DEPUTY_PRINCIPAL,
  )
  @ApiOperation({ summary: "HOD verifies/approves an assessment's grades" })
  @ApiParam({ name: 'id', description: 'Assessment ID', format: 'uuid' })
  verifyAsHOD(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: ApproveGradeDto,
    @Req() req: AuthenticatedRequest,
  ) {
    return dispatchVerifyAsHOD(this.gradesService, id, body, req);
  }

  @Post('assessments/:id/verify-exam-officer')
  @UseGuards(RolesGuard)
  @Roles(UserRole.EXAM_OFFICER, UserRole.ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({ summary: "Exam officer verifies an assessment's grades" })
  @ApiParam({ name: 'id', format: 'uuid' })
  verifyAsExamOfficer(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: ApproveGradeDto,
    @Req() req: AuthenticatedRequest,
  ) {
    return dispatchVerifyAsExamOfficer(this.gradesService, id, body, req);
  }

  @Post('assessments/:id/release')
  @UseGuards(RolesGuard)
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'Release grades to students and parents' })
  @ApiParam({ name: 'id', format: 'uuid' })
  releaseGrades(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: AuthenticatedRequest,
  ) {
    return dispatchReleaseGrades(this.gradesService, id, req);
  }

  @Post('assessments/:id/reject')
  @UseGuards(RolesGuard)
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.HOD)
  @ApiOperation({ summary: 'Reject an assessment back to the teacher' })
  @ApiParam({ name: 'id', format: 'uuid' })
  rejectAssessment(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: VoidAssessmentDto,
    @Req() req: AuthenticatedRequest,
  ) {
    return dispatchRejectAssessment(this.gradesService, id, body, req);
  }

  @Post('assessments/:id/import')
  @UseGuards(RolesGuard)
  @Roles(UserRole.ADMIN, UserRole.TEACHER)
  @ApiOperation({ summary: 'Import grades for an assessment from bulk data' })
  @ApiParam({ name: 'id', description: 'Assessment ID', format: 'uuid' })
  @ApiResponse({ status: 201, description: 'Grades imported' })
  importGrades(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: BulkGradeEntryDto,
    @Req() req: AuthenticatedRequest,
  ) {
    return dispatchImportGrades(this.gradesService, id, body, req);
  }

  @Get('assessments/:id/detail')
  @GradeAssessmentDetailRead()
  @ApiOperation({
    summary: 'Get detailed assessment info with grade statistics',
  })
  @ApiParam({ name: 'id', format: 'uuid' })
  getAssessmentDetail(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: AuthenticatedRequest,
  ) {
    return dispatchAssessmentDetail(this.assessmentDetail, id, req);
  }
}
