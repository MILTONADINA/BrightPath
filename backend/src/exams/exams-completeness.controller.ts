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
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiParam,
  ApiBearerAuth,
} from '@nestjs/swagger';
import { ExamsService } from './exams.service';
import { Request } from 'express';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import {
  AssignInvigilatorDto,
  GeneratePdfReportDto,
  ExamReportStatsQueryDto,
  CompletenessQueryDto,
  MissingGradesQueryDto,
} from './dto/exams.dto';

@ApiTags('Exams')
@ApiBearerAuth('supabase-jwt')
@Controller('exams')
@UseGuards(SupabaseGuard, RolesGuard)
export class ExamsCompletenessController {
  constructor(private readonly examsService: ExamsService) {}

  // ============ INVIGILATORS ============

  @Post('invigilators')
  @Roles(UserRole.ADMIN, UserRole.EXAM_OFFICER)
  @ApiOperation({ summary: 'Assign an invigilator to an exam' })
  @ApiResponse({ status: 201, description: 'Invigilator assigned' })
  assignInvigilator(@Body() dto: AssignInvigilatorDto, @Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.examsService.assignInvigilator({ ...dto, tenant_id: tenantId });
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
    @Req() req: Request,
  ) {
    return this.examsService.getInvigilatorAssignments(
      id,
      req.user?.tenant_id ?? '',
    );
  }

  @Get('staff/:staffId/schedule')
  @Roles(UserRole.ADMIN, UserRole.TEACHER, UserRole.EXAM_OFFICER)
  @ApiOperation({ summary: 'Get invigilation schedule for a staff member' })
  @ApiParam({ name: 'staffId', format: 'uuid' })
  getStaffSchedule(
    @Param('staffId', ParseUUIDPipe) staffId: string,
    @Query('exam_session_id') examSessionId: string,
    @Req() req: Request,
  ) {
    return this.examsService.getStaffSchedule(
      staffId,
      examSessionId,
      req.user?.tenant_id ?? '',
    );
  }

  // ============ GRADE COMPLETENESS ============

  @Get('completeness/terms')
  @Roles(
    UserRole.ADMIN,
    UserRole.TEACHER,
    UserRole.EXAM_OFFICER,
    UserRole.PRINCIPAL,
    UserRole.HOD,
  )
  @ApiOperation({ summary: 'Get available terms for completeness check' })
  getTerms(@Req() req: Request) {
    return this.examsService.getTerms(req.user?.tenant_id ?? '');
  }

  @Get('completeness/classes')
  @Roles(
    UserRole.ADMIN,
    UserRole.TEACHER,
    UserRole.EXAM_OFFICER,
    UserRole.PRINCIPAL,
    UserRole.HOD,
  )
  @ApiOperation({ summary: 'Get available classes for completeness check' })
  getClasses(@Req() req: Request) {
    return this.examsService.getClasses(req.user?.tenant_id ?? '');
  }

  @Get('completeness/subjects')
  @Roles(
    UserRole.ADMIN,
    UserRole.TEACHER,
    UserRole.EXAM_OFFICER,
    UserRole.PRINCIPAL,
    UserRole.HOD,
  )
  @ApiOperation({ summary: 'Get available subjects for completeness check' })
  getSubjects(@Req() req: Request) {
    return this.examsService.getSubjects(req.user?.tenant_id ?? '');
  }

  @Get('completeness/class-sections')
  @Roles(
    UserRole.ADMIN,
    UserRole.TEACHER,
    UserRole.EXAM_OFFICER,
    UserRole.PRINCIPAL,
    UserRole.HOD,
  )
  @ApiOperation({ summary: 'Get class sections for completeness check' })
  getClassSections(@Req() req: Request) {
    return this.examsService.getClassSections(req.user?.tenant_id ?? '');
  }

  @Get('completeness/data')
  @Roles(
    UserRole.ADMIN,
    UserRole.TEACHER,
    UserRole.EXAM_OFFICER,
    UserRole.PRINCIPAL,
    UserRole.HOD,
  )
  @ApiOperation({ summary: 'Get grade completeness data for a term' })
  getGradeCompleteness(
    @Req() req: Request,
    @Query() query: CompletenessQueryDto,
  ) {
    return this.examsService.getGradeCompleteness(
      req.user?.tenant_id ?? '',
      query.term_id,
    );
  }

  @Get('completeness/missing')
  @Roles(
    UserRole.ADMIN,
    UserRole.TEACHER,
    UserRole.EXAM_OFFICER,
    UserRole.PRINCIPAL,
    UserRole.HOD,
  )
  @ApiOperation({
    summary: 'Get list of missing grades for an assessment/subject/class',
  })
  getMissingGrades(@Req() req: Request, @Query() query: MissingGradesQueryDto) {
    return this.examsService.getMissingGrades(
      req.user?.tenant_id ?? '',
      query.assessment_id,
      query.subject_id,
      query.class_section_id,
    );
  }

  // ============ REPORTS ============

  @Get('reports/stats')
  @Roles(
    UserRole.ADMIN,
    UserRole.TEACHER,
    UserRole.EXAM_OFFICER,
    UserRole.PRINCIPAL,
    UserRole.HOD,
  )
  @ApiOperation({ summary: 'Get exam report statistics' })
  getExamReportStats(
    @Req() req: Request,
    @Query() query: ExamReportStatsQueryDto,
  ) {
    return this.examsService.getExamReportStats(
      req.user?.tenant_id ?? '',
      query.term_id,
      query.class_id,
      query.subject_id,
    );
  }

  @Post('reports/pdf')
  @Roles(UserRole.ADMIN, UserRole.TEACHER, UserRole.EXAM_OFFICER)
  @ApiOperation({ summary: 'Generate a PDF exam report' })
  @ApiResponse({ status: 201, description: 'PDF report generated' })
  generatePdfReport(@Req() req: Request, @Body() dto: GeneratePdfReportDto) {
    return this.examsService.generatePdfReport(
      req.user?.tenant_id ?? '',
      dto.term_id,
      dto.class_id,
      dto.course_id,
    );
  }
}
