import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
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
import { Prisma } from '@prisma/client';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import {
  CreateExamSessionDto,
  UpdateExamSessionDto,
  CreateExamTimetableEntryDto,
  GenerateSeatingDto,
  AssignInvigilatorDto,
  GeneratePdfReportDto,
  ExamSessionsQueryDto,
  ExamReportStatsQueryDto,
  CompletenessQueryDto,
  MissingGradesQueryDto,
} from './dto/exams.dto';

@ApiTags('Exams')
@ApiBearerAuth('supabase-jwt')
@Controller('exams')
@UseGuards(SupabaseGuard, RolesGuard)
export class ExamsController {
  constructor(private readonly examsService: ExamsService) {}

  // ============ SESSIONS ============

  @ApiOperation({ summary: 'Create exam session' })
  @ApiResponse({ status: 201, description: 'Create exam session' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 400, description: 'Validation failed' })
  @Post('sessions')
  @Roles(UserRole.ADMIN, UserRole.EXAM_OFFICER)
  @ApiOperation({ summary: 'Create an exam session' })
  @ApiResponse({ status: 201, description: 'Exam session created' })
  createSession(@Body() dto: CreateExamSessionDto, @Req() req: Request) {
    return this.examsService.createSession(dto as unknown as Prisma.exam_sessionsUncheckedCreateInput, req.user?.sub ?? '');
  }

  @Get('sessions')
  @Roles(UserRole.ADMIN, UserRole.TEACHER, UserRole.EXAM_OFFICER)
  @ApiOperation({ summary: 'List exam sessions' })
  @ApiResponse({ status: 200, description: 'Exam session list' })
  findAllSessions(@Req() req: Request, @Query() query: ExamSessionsQueryDto) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.examsService.findAllSessions(tenantId, query.academic_year_id);
  }

  @Get('sessions/:id')
  @Roles(UserRole.ADMIN, UserRole.TEACHER, UserRole.EXAM_OFFICER, UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'Get exam session by ID' })
  @ApiParam({ name: 'id', format: 'uuid' })
  findOneSession(@Param('id', ParseUUIDPipe) id: string, @Req() req: Request) {
    return this.examsService.findOneSession(id, req.user?.tenant_id ?? '');
  }

  @Patch('sessions/:id')
  @Roles(UserRole.ADMIN, UserRole.EXAM_OFFICER)
  @ApiOperation({ summary: 'Update an exam session' })
  @ApiParam({ name: 'id', format: 'uuid' })
  updateSession(@Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdateExamSessionDto, @Req() req: Request) {
    return this.examsService.updateSession(id, req.user?.tenant_id ?? '', dto as unknown as Prisma.exam_sessionsUncheckedUpdateInput); // DTO→Prisma type bridge
  }

  @Get('sessions/:id/statistics')
  @Roles(UserRole.ADMIN, UserRole.TEACHER, UserRole.EXAM_OFFICER, UserRole.PRINCIPAL, UserRole.HOD)
  @ApiOperation({ summary: 'Get statistics for an exam session' })
  @ApiParam({ name: 'id', format: 'uuid' })
  getStatistics(@Param('id', ParseUUIDPipe) id: string, @Req() req: Request) {
    return this.examsService.getStatistics(id, req.user?.tenant_id ?? '');
  }

  // ============ TIMETABLE ============

  @Post('timetable')
  @Roles(UserRole.ADMIN, UserRole.EXAM_OFFICER)
  @ApiOperation({ summary: 'Create an exam timetable entry' })
  @ApiResponse({ status: 201, description: 'Timetable entry created' })
  createTimetableEntry(@Body() dto: CreateExamTimetableEntryDto, @Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.examsService.createTimetableEntry(dto as unknown as Prisma.exam_timetable_entriesUncheckedCreateInput, tenantId);
  }

  @Get('sessions/:id/timetable')
  @Roles(UserRole.ADMIN, UserRole.TEACHER, UserRole.EXAM_OFFICER, UserRole.PRINCIPAL, UserRole.STUDENT, UserRole.PARENT)
  @ApiOperation({ summary: 'Get exam timetable for a session' })
  @ApiParam({ name: 'id', format: 'uuid' })
  getTimetable(@Param('id', ParseUUIDPipe) id: string, @Req() req: Request) {
    return this.examsService.getTimetable(id, req.user?.tenant_id ?? '');
  }

  // ============ SEATING ============

  @Post('seating/generate')
  @Roles(UserRole.ADMIN, UserRole.EXAM_OFFICER)
  @ApiOperation({ summary: 'Auto-generate seating arrangement for an exam' })
  @ApiResponse({ status: 201, description: 'Seating plan generated' })
  generateSeating(@Body() dto: GenerateSeatingDto) {
    return this.examsService.generateSeating(dto);
  }

  @Get('timetable/:id/seating')
  @Roles(UserRole.ADMIN, UserRole.TEACHER, UserRole.EXAM_OFFICER, UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'Get seating arrangement for a timetable entry' })
  @ApiParam({ name: 'id', format: 'uuid' })
  getSeating(@Param('id', ParseUUIDPipe) id: string, @Req() req: Request) {
    return this.examsService.getSeating(id, req.user?.tenant_id ?? '');
  }

  @Get('student/:studentId/seating')
  @Roles(UserRole.ADMIN, UserRole.TEACHER, UserRole.STUDENT, UserRole.PARENT)
  @ApiOperation({ summary: 'Get seating assignment for a specific student' })
  @ApiParam({ name: 'studentId', format: 'uuid' })
  getStudentSeating(
    @Param('studentId', ParseUUIDPipe) studentId: string,
    @Query('exam_session_id') examSessionId: string,
    @Req() req: Request,
  ) {
    return this.examsService.getStudentSeating(studentId, examSessionId, req.user?.tenant_id ?? '');
  }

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
  @Roles(UserRole.ADMIN, UserRole.TEACHER, UserRole.EXAM_OFFICER, UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'Get invigilator assignments for a timetable entry' })
  @ApiParam({ name: 'id', format: 'uuid' })
  getInvigilatorAssignments(@Param('id', ParseUUIDPipe) id: string, @Req() req: Request) {
    return this.examsService.getInvigilatorAssignments(id, req.user?.tenant_id ?? '');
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
    return this.examsService.getStaffSchedule(staffId, examSessionId, req.user?.tenant_id ?? '');
  }

  // ============ GRADE COMPLETENESS ============

  @Get('completeness/terms')
  @Roles(UserRole.ADMIN, UserRole.TEACHER, UserRole.EXAM_OFFICER, UserRole.PRINCIPAL, UserRole.HOD)
  @ApiOperation({ summary: 'Get available terms for completeness check' })
  getTerms(@Req() req: Request) {
    return this.examsService.getTerms(req.user?.tenant_id ?? '');
  }

  @Get('completeness/classes')
  @Roles(UserRole.ADMIN, UserRole.TEACHER, UserRole.EXAM_OFFICER, UserRole.PRINCIPAL, UserRole.HOD)
  @ApiOperation({ summary: 'Get available classes for completeness check' })
  getClasses(@Req() req: Request) {
    return this.examsService.getClasses(req.user?.tenant_id ?? '');
  }

  @Get('completeness/subjects')
  @Roles(UserRole.ADMIN, UserRole.TEACHER, UserRole.EXAM_OFFICER, UserRole.PRINCIPAL, UserRole.HOD)
  @ApiOperation({ summary: 'Get available subjects for completeness check' })
  getSubjects(@Req() req: Request) {
    return this.examsService.getSubjects(req.user?.tenant_id ?? '');
  }

  @Get('completeness/class-sections')
  @Roles(UserRole.ADMIN, UserRole.TEACHER, UserRole.EXAM_OFFICER, UserRole.PRINCIPAL, UserRole.HOD)
  @ApiOperation({ summary: 'Get class sections for completeness check' })
  getClassSections(@Req() req: Request) {
    return this.examsService.getClassSections(req.user?.tenant_id ?? '');
  }

  @Get('completeness/data')
  @Roles(UserRole.ADMIN, UserRole.TEACHER, UserRole.EXAM_OFFICER, UserRole.PRINCIPAL, UserRole.HOD)
  @ApiOperation({ summary: 'Get grade completeness data for a term' })
  getGradeCompleteness(@Req() req: Request, @Query() query: CompletenessQueryDto) {
    return this.examsService.getGradeCompleteness(req.user?.tenant_id ?? '', query.term_id);
  }

  @Get('completeness/missing')
  @Roles(UserRole.ADMIN, UserRole.TEACHER, UserRole.EXAM_OFFICER, UserRole.PRINCIPAL, UserRole.HOD)
  @ApiOperation({ summary: 'Get list of missing grades for an assessment/subject/class' })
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
  @Roles(UserRole.ADMIN, UserRole.TEACHER, UserRole.EXAM_OFFICER, UserRole.PRINCIPAL, UserRole.HOD)
  @ApiOperation({ summary: 'Get exam report statistics' })
  getExamReportStats(@Req() req: Request, @Query() query: ExamReportStatsQueryDto) {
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
