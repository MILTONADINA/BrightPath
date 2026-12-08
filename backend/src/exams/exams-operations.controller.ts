import {
  Controller,
  Get,
  Post,
  Body,
  Param,
  Query,
  UseGuards,
  Req,
  ParseUUIDPipe,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiParam,
  ApiBearerAuth,
  ApiUnauthorizedResponse,
  ApiForbiddenResponse,
} from '@nestjs/swagger';
import { ExamsService } from './exams.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard, type RoleScopedRequest } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import {
  AssignInvigilatorDto,
  GeneratePdfReportDto,
  ExamReportStatsQueryDto,
} from './dto/exams.dto';
import { requireTenantId } from '../common/require-tenant-id';
import { requestRoleScope } from '../common/request-identity';
import { ApiAssessmentReadUnavailable } from '../assessments/assessment-delete-responses.decorator';

@ApiTags('Exams')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('exams')
@UseGuards(SupabaseGuard, RolesGuard)
export class ExamsOperationsController {
  constructor(private readonly examsService: ExamsService) {}

  // ============ INVIGILATORS ============

  @Post('invigilators')
  @Roles(UserRole.ADMIN, UserRole.EXAM_OFFICER)
  @ApiOperation({ summary: 'Assign an invigilator to an exam' })
  @ApiResponse({ status: 201, description: 'Invigilator assigned' })
  assignInvigilator(
    @Body() dto: AssignInvigilatorDto,
    @Req() req: RoleScopedRequest,
  ) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    return this.examsService.assignInvigilator(
      { ...dto, tenant_id: tenantId },
      requestRoleScope(req),
    );
  }

  @Get('timetable/:id/invigilators')
  @Roles(
    UserRole.ADMIN,
    UserRole.TEACHER,
    UserRole.EXAM_OFFICER,
    UserRole.PRINCIPAL,
  )
  @ApiOperation({
    summary: 'Get invigilator assignments for a timetable entry',
  })
  @ApiParam({ name: 'id', format: 'uuid' })
  getInvigilatorAssignments(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: RoleScopedRequest,
  ) {
    return this.examsService.getInvigilatorAssignments(
      id,
      requireTenantId(req.user?.tenant_id),
      requestRoleScope(req),
    );
  }

  @Get('staff/:staffId/schedule')
  @Roles(UserRole.ADMIN, UserRole.TEACHER, UserRole.EXAM_OFFICER)
  @ApiOperation({ summary: 'Get invigilation schedule for a staff member' })
  @ApiParam({ name: 'staffId', format: 'uuid' })
  getStaffSchedule(
    @Param('staffId', ParseUUIDPipe) staffId: string,
    @Query('exam_session_id', new ParseUUIDPipe({ optional: true }))
    examSessionId: string,
    @Req() req: RoleScopedRequest,
  ) {
    return this.examsService.getStaffSchedule(
      staffId,
      examSessionId,
      requireTenantId(req.user?.tenant_id),
      requestRoleScope(req),
    );
  }

  // ============ REPORTS ============

  @Get('reports/stats')
  @ApiAssessmentReadUnavailable()
  @Roles(
    UserRole.ADMIN,
    UserRole.TEACHER,
    UserRole.EXAM_OFFICER,
    UserRole.PRINCIPAL,
    UserRole.HOD,
  )
  @ApiOperation({ summary: 'Get exam report statistics' })
  getExamReportStats(
    @Req() req: RoleScopedRequest,
    @Query() query: ExamReportStatsQueryDto,
  ) {
    return this.examsService.getExamReportStats(
      requireTenantId(req.user?.tenant_id),
      requestRoleScope(req),
      query.term_id,
      query.class_id,
      query.subject_id,
    );
  }

  @Post('reports/pdf')
  // SG-29/BDB-13: read-style POST (report generation from queries — no
  // resource is persisted) — 200, not 201.
  @HttpCode(HttpStatus.OK)
  @Roles(UserRole.ADMIN, UserRole.TEACHER, UserRole.EXAM_OFFICER)
  @ApiOperation({ summary: 'Generate a PDF exam report' })
  @ApiResponse({ status: 200, description: 'PDF report generated' })
  generatePdfReport(
    @Req() req: RoleScopedRequest,
    @Body() dto: GeneratePdfReportDto,
  ) {
    return this.examsService.generatePdfReport(
      requireTenantId(req.user?.tenant_id),
      requestRoleScope(req),
      dto.term_id,
      dto.class_id,
      dto.course_id,
    );
  }
}
