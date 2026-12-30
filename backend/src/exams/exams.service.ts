import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { ActorOrganizationScope } from '../common/organization-scope.helper';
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
  findAllSessions(
    tenantId: string,
    scope: ActorOrganizationScope,
    academicYearId?: string,
  ) {
    return this.sessions.findAllSessions(tenantId, scope, academicYearId);
  }
  findOneSession(id: string, tenantId: string, scope: ActorOrganizationScope) {
    return this.sessions.findOneSession(id, tenantId, scope);
  }
  updateSession(
    id: string,
    tenantId: string,
    scope: ActorOrganizationScope,
    data: Prisma.exam_sessionsUncheckedUpdateInput,
  ) {
    return this.sessions.updateSession(id, tenantId, scope, data);
  }
  createTimetableEntry(
    dto: CreateExamTimetableEntryDto,
    tenantId: string,
    scope: ActorOrganizationScope,
  ) {
    return this.sessions.createTimetableEntry(dto, tenantId, scope);
  }
  getTimetable(
    sessionId: string,
    tenantId: string,
    scope: ActorOrganizationScope,
    learnerOnly = false,
  ) {
    return this.sessions.getTimetable(sessionId, tenantId, scope, learnerOnly);
  }
  getStatistics(
    examSessionId: string,
    tenantId: string,
    scope: ActorOrganizationScope,
  ) {
    return this.sessions.getStatistics(examSessionId, tenantId, scope);
  }
  assignInvigilator(
    data: Parameters<ExamsSessionsService['assignInvigilator']>[0],
    scope: ActorOrganizationScope,
  ) {
    return this.sessions.assignInvigilator(data, scope);
  }
  getInvigilatorAssignments(
    entryId: string,
    tenantId: string,
    scope: ActorOrganizationScope,
  ) {
    return this.sessions.getInvigilatorAssignments(entryId, tenantId, scope);
  }
  getStaffSchedule(
    staffId: string,
    examSessionId: string,
    tenantId: string,
    scope: ActorOrganizationScope,
  ) {
    return this.sessions.getStaffSchedule(
      staffId,
      examSessionId,
      tenantId,
      scope,
    );
  }

  // ---- SEATING ----
  getSeating(entryId: string, tenantId: string, scope: ActorOrganizationScope) {
    return this.seating.getSeating(entryId, tenantId, scope);
  }
  generateSeating(
    input: Parameters<ExamsSeatingService['generateSeating']>[0],
    tenantId: string,
    scope: ActorOrganizationScope,
  ) {
    return this.seating.generateSeating(input, tenantId, scope);
  }
  getStudentSeating(
    studentId: string,
    examSessionId: string | undefined,
    tenantId: string,
    scope: ActorOrganizationScope,
    learnerOnly = false,
  ) {
    return this.seating.getStudentSeating(
      studentId,
      examSessionId,
      tenantId,
      scope,
      learnerOnly,
    );
  }

  // ---- REPORTS ----
  getTerms(tenantId: string) {
    return this.reports.getTerms(tenantId);
  }
  getClasses(tenantId: string, scope: ActorOrganizationScope) {
    return this.reports.getClasses(tenantId, scope);
  }
  getSubjects(tenantId: string) {
    return this.reports.getSubjects(tenantId);
  }
  getClassSections(tenantId: string, scope: ActorOrganizationScope) {
    return this.reports.getClassSections(tenantId, scope);
  }
  getGradeCompleteness(
    tenantId: string,
    scope: ActorOrganizationScope,
    termId: string,
  ) {
    return this.completeness.getGradeCompleteness(tenantId, scope, termId);
  }
  getMissingGrades(
    tenantId: string,
    scope: ActorOrganizationScope,
    assessmentId: string,
    subjectId: string,
    classSectionId: string,
  ) {
    return this.completeness.getMissingGrades(
      tenantId,
      scope,
      assessmentId,
      subjectId,
      classSectionId,
    );
  }
  getExamReportStats(
    tenantId: string,
    scope: ActorOrganizationScope,
    termId: string,
    classId?: string,
    subjectId?: string,
  ) {
    return this.reports.getExamReportStats(
      tenantId,
      scope,
      termId,
      classId,
      subjectId,
    );
  }
  generatePdfReport(
    tenantId: string,
    scope: ActorOrganizationScope,
    termId: string,
    classId?: string,
    courseId?: string,
  ) {
    return this.reports.generatePdfReport(
      tenantId,
      scope,
      termId,
      classId,
      courseId,
    );
  }
}
