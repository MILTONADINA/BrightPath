import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { ExamsSessionsService } from './exams-sessions.service';
import { ExamsSeatingService } from './exams-seating.service';
import { ExamsReportsService } from './exams-reports.service';
import { ExamsCompletenessService } from './exams-completeness.service';
import {
  CreateExamSessionDto,
  CreateExamTimetableEntryDto,
} from './dto/exams.dto';

/**
 * ExamsService — thin facade delegating to focused sub-services.
 * Controllers continue injecting this class; public API is unchanged.
 */
@Injectable()
export class ExamsService {
  constructor(
    private readonly sessions: ExamsSessionsService,
    private readonly seating: ExamsSeatingService,
    private readonly reports: ExamsReportsService,
    private readonly completeness: ExamsCompletenessService,
  ) {}

  // ---- SESSIONS ----
  createSession(dto: CreateExamSessionDto, tenantId: string, userId: string) {
    return this.sessions.createSession(dto, tenantId, userId);
  }
  findAllSessions(tenantId: string, academicYearId?: string) {
    return this.sessions.findAllSessions(tenantId, academicYearId);
  }
  findOneSession(id: string, tenantId: string) {
    return this.sessions.findOneSession(id, tenantId);
  }
  updateSession(
    id: string,
    tenantId: string,
    data: Prisma.exam_sessionsUncheckedUpdateInput,
  ) {
    return this.sessions.updateSession(id, tenantId, data);
  }
  createTimetableEntry(dto: CreateExamTimetableEntryDto, tenantId: string) {
    return this.sessions.createTimetableEntry(dto, tenantId);
  }
  getTimetable(sessionId: string, tenantId: string, learnerOnly = false) {
    return this.sessions.getTimetable(sessionId, tenantId, learnerOnly);
  }
  getStatistics(examSessionId: string, tenantId: string) {
    return this.sessions.getStatistics(examSessionId, tenantId);
  }
  assignInvigilator(data: {
    exam_timetable_entry_id: string;
    staff_id: string;
    room: string;
    role?: string;
    notes?: string;
    tenant_id: string;
  }) {
    return this.sessions.assignInvigilator(data);
  }
  getInvigilatorAssignments(entryId: string, tenantId: string) {
    return this.sessions.getInvigilatorAssignments(entryId, tenantId);
  }
  getStaffSchedule(staffId: string, examSessionId: string, tenantId: string) {
    return this.sessions.getStaffSchedule(staffId, examSessionId, tenantId);
  }

  // ---- SEATING ----
  getSeating(entryId: string, tenantId: string) {
    return this.seating.getSeating(entryId, tenantId);
  }
  generateSeating(input: {
    exam_timetable_entry_id: string;
    student_ids: string[];
    rooms: Array<{
      name: string;
      capacity: number;
      rows: number;
      columns: number;
    }>;
  }) {
    return this.seating.generateSeating(input);
  }
  getStudentSeating(
    studentId: string,
    examSessionId: string | undefined,
    tenantId: string,
    learnerOnly = false,
  ) {
    return this.seating.getStudentSeating(
      studentId,
      examSessionId,
      tenantId,
      learnerOnly,
    );
  }

  // ---- REPORTS ----
  getTerms(tenantId: string) {
    return this.reports.getTerms(tenantId);
  }
  getClasses(tenantId: string) {
    return this.reports.getClasses(tenantId);
  }
  getSubjects(tenantId: string) {
    return this.reports.getSubjects(tenantId);
  }
  getClassSections(tenantId: string) {
    return this.reports.getClassSections(tenantId);
  }
  getGradeCompleteness(tenantId: string, termId: string) {
    return this.completeness.getGradeCompleteness(tenantId, termId);
  }
  getMissingGrades(
    tenantId: string,
    assessmentId: string,
    subjectId: string,
    classSectionId: string,
  ) {
    return this.completeness.getMissingGrades(
      tenantId,
      assessmentId,
      subjectId,
      classSectionId,
    );
  }
  getExamReportStats(
    tenantId: string,
    termId: string,
    classId?: string,
    subjectId?: string,
  ) {
    return this.reports.getExamReportStats(
      tenantId,
      termId,
      classId,
      subjectId,
    );
  }
  generatePdfReport(
    tenantId: string,
    termId: string,
    classId?: string,
    courseId?: string,
  ) {
    return this.reports.generatePdfReport(tenantId, termId, classId, courseId);
  }
}
