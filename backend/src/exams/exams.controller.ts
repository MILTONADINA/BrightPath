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
} from '@nestjs/common';
import { ExamsService } from './exams.service';
import { Prisma } from '@prisma/client';
import { Request } from 'express';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';

@Controller('exams')
@UseGuards(SupabaseGuard, RolesGuard)
export class ExamsController {
  constructor(private readonly examsService: ExamsService) {}

  @Post('sessions')
  @Roles(UserRole.ADMIN, UserRole.EXAM_OFFICER)
  createSession(
    @Body() data: Prisma.exam_sessionsUncheckedCreateInput,
    @Req() req: Request,
  ) {
    const userId = req.user?.sub ?? '';
    return this.examsService.createSession(data, userId);
  }

  @Get('sessions')
  @Roles(UserRole.ADMIN, UserRole.TEACHER, UserRole.EXAM_OFFICER)
  findAllSessions(
    @Req() req: Request,
    @Query('academic_year_id') academicYearId?: string,
  ) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.examsService.findAllSessions(tenantId, academicYearId);
  }

  @Get('sessions/:id')
  findOneSession(@Param('id') id: string) {
    return this.examsService.findOneSession(id);
  }

  @Patch('sessions/:id')
  @Roles(UserRole.ADMIN, UserRole.EXAM_OFFICER)
  updateSession(
    @Param('id') id: string,
    @Body() data: Prisma.exam_sessionsUncheckedUpdateInput,
  ) {
    return this.examsService.updateSession(id, data);
  }

  @Post('timetable')
  @Roles(UserRole.ADMIN, UserRole.EXAM_OFFICER)
  createTimetableEntry(
    @Body() data: Prisma.exam_timetable_entriesUncheckedCreateInput,
    @Req() req: Request,
  ) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.examsService.createTimetableEntry({
      ...data,
      tenant_id: tenantId,
    });
  }

  @Get('sessions/:id/timetable')
  getTimetable(@Param('id') sessionId: string) {
    return this.examsService.getTimetable(sessionId);
  }

  @Post('seating/generate')
  @Roles(UserRole.ADMIN, UserRole.EXAM_OFFICER)
  generateSeating(
    @Body()
    data: {
      exam_timetable_entry_id: string;
      student_ids: string[];
      rooms: Array<{
        name: string;
        capacity: number;
        rows: number;
        columns: number;
      }>;
    },
    @Req() _req: Request,
  ) {
    return this.examsService.generateSeating(data);
  }

  @Get('timetable/:id/seating')
  getSeating(@Param('id') entryId: string) {
    return this.examsService.getSeating(entryId);
  }

  @Get('student/:studentId/seating')
  @Roles(UserRole.ADMIN, UserRole.TEACHER, UserRole.STUDENT, UserRole.PARENT)
  getStudentSeating(
    @Param('studentId') studentId: string,
    @Query('exam_session_id') examSessionId: string,
  ) {
    return this.examsService.getStudentSeating(studentId, examSessionId);
  }

  @Post('invigilators')
  @Roles(UserRole.ADMIN, UserRole.EXAM_OFFICER)
  assignInvigilator(
    @Body()
    data: {
      exam_timetable_entry_id: string;
      staff_id: string;
      room: string;
      role?: string;
      notes?: string;
    },
    @Req() req: Request,
  ) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.examsService.assignInvigilator({
      ...data,
      tenant_id: tenantId,
    });
  }

  @Get('timetable/:id/invigilators')
  getInvigilatorAssignments(@Param('id') entryId: string) {
    return this.examsService.getInvigilatorAssignments(entryId);
  }

  @Get('staff/:staffId/schedule')
  @Roles(UserRole.ADMIN, UserRole.TEACHER, UserRole.EXAM_OFFICER)
  getStaffSchedule(
    @Param('staffId') staffId: string,
    @Query('exam_session_id') examSessionId: string,
  ) {
    return this.examsService.getStaffSchedule(staffId, examSessionId);
  }

  @Get('sessions/:id/statistics')
  getStatistics(@Param('id') sessionId: string) {
    return this.examsService.getStatistics(sessionId);
  }

  // ============= GRADE COMPLETENESS =============

  @Get('completeness/terms')
  getTerms(@Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.examsService.getTerms(tenantId);
  }

  @Get('completeness/classes')
  getClasses(@Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.examsService.getClasses(tenantId);
  }

  @Get('completeness/subjects')
  getSubjects(@Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.examsService.getSubjects(tenantId);
  }

  @Get('completeness/class-sections')
  getClassSections(@Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.examsService.getClassSections(tenantId);
  }

  @Get('completeness/data')
  getGradeCompleteness(@Req() req: Request, @Query('term_id') termId: string) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.examsService.getGradeCompleteness(tenantId, termId);
  }

  @Get('completeness/missing')
  getMissingGrades(
    @Req() req: Request,
    @Query('assessment_id') assessmentId: string,
    @Query('subject_id') subjectId: string,
    @Query('class_section_id') classSectionId: string,
  ) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.examsService.getMissingGrades(
      tenantId,
      assessmentId,
      subjectId,
      classSectionId,
    );
  }

  // ============= EXAM REPORTS =============

  @Get('reports/stats')
  getExamReportStats(
    @Req() req: Request,
    @Query('term_id') termId: string,
    @Query('class_id') classId?: string,
    @Query('subject_id') subjectId?: string,
  ) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.examsService.getExamReportStats(
      tenantId,
      termId,
      classId,
      subjectId,
    );
  }

  @Post('reports/pdf')
  @Roles(UserRole.ADMIN, UserRole.TEACHER, UserRole.EXAM_OFFICER)
  async generatePdfReport(
    @Req() req: Request,
    @Body()
    data: {
      term_id: string;
      class_id?: string;
      course_id?: string;
    },
  ) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.examsService.generatePdfReport(
      tenantId,
      data.term_id,
      data.class_id,
      data.course_id,
    );
  }
}
