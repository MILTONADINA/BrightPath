import { Injectable } from '@nestjs/common';
import { GradesCrudService } from './grades-crud.service';
import {
  GradesReadsService,
  type GradesReadFilters,
} from './grades-reads.service';
import { GradesTranscriptService } from './grades-transcript.service';
import { GradesAssessmentsService } from './grades-assessments.service';
import { GradesAssessmentsWorkflowService } from './grades-assessments-workflow.service';
import { GradesReportsService } from './grades-reports.service';
import { GradesGradingService } from './grades-grading.service';
import { CreateGradeDto } from './dto/create-grade.dto';
import { UpdateGradeDto } from './dto/update-grade.dto';
import { SetupGradingSystemsDto } from './dto/setup-grading-systems.dto';
import { type StudentGradesPageQuery } from './grades-student-pagination.helper';
import { GradesAssessmentsFacade } from './grades-assessments-facade.helper';
import type { GradeReadCaller } from './grades-read-authorization.helper';

/**
 * GradesService — thin facade that delegates to focused sub-services.
 * Controllers continue injecting this class; public API is unchanged.
 *
 * The assessment delegations live in GradesAssessmentsFacade (extended below)
 * purely to stay under the 200-line backend service cap — they are still part
 * of this class's public API, reached as `gradesService.<name>(...)`.
 */
@Injectable()
export class GradesService extends GradesAssessmentsFacade {
  constructor(
    private readonly crud: GradesCrudService,
    private readonly reads: GradesReadsService,
    private readonly transcript: GradesTranscriptService,
    assessments: GradesAssessmentsService,
    assessmentsWorkflow: GradesAssessmentsWorkflowService,
    private readonly reports: GradesReportsService,
    private readonly grading: GradesGradingService,
  ) {
    super(assessments, assessmentsWorkflow);
  }

  // ---- CRUD ----
  create(dto: CreateGradeDto, userId: string, roles?: string[]) {
    return this.crud.create(dto, userId, roles);
  }
  createBulk(grades: CreateGradeDto[], userId: string, roles?: string[]) {
    return this.grading.createBulk(grades, userId, roles);
  }
  setupGradingSystems(
    dto: SetupGradingSystemsDto,
    tenantId: string,
    userId: string,
  ) {
    return this.grading.setupGradingSystems(dto, tenantId, userId);
  }
  findAll(
    tenantId: string,
    filters?: GradesReadFilters,
    caller?: GradeReadCaller,
  ) {
    return this.reads.findAll(tenantId, filters, caller);
  }
  // prettier-ignore
  findByStudent(studentId: string, tenantId: string, termId?: string, learnerOnly = false, pagination?: StudentGradesPageQuery, caller?: GradeReadCaller) {
    return this.reads.findByStudent(studentId, tenantId, termId, learnerOnly, pagination, caller);
  }
  calculateStudentAverage(
    studentId: string,
    subjectId: string,
    termId: string,
    tenantId: string,
    learnerOnly = false,
    caller?: GradeReadCaller,
  ) {
    return this.grading.calculateStudentAverage(
      studentId,
      subjectId,
      termId,
      tenantId,
      learnerOnly,
      caller,
    );
  }
  update(id: string, tenantId: string, dto: UpdateGradeDto, userId?: string) {
    return this.crud.update(id, tenantId, dto, userId);
  }
  publish(id: string, tenantId: string, userId: string) {
    return this.crud.publish(id, tenantId, userId);
  }
  publishBulk(ids: string[], tenantId: string, userId: string) {
    return this.crud.publishBulk(ids, tenantId, userId);
  }
  publishByAssessments(
    assessmentIds: string[],
    tenantId: string,
    userId: string,
    roles?: string[],
  ) {
    return this.grading.publishByAssessments(
      assessmentIds,
      tenantId,
      userId,
      roles,
    );
  }
  remove(id: string, tenantId: string, userId?: string) {
    return this.crud.remove(id, tenantId, userId);
  }
  upsert(dto: CreateGradeDto, userId: string, roles?: string[]) {
    return this.crud.upsert(dto, userId, roles);
  }
  bulkUpsert(dtos: CreateGradeDto[], userId: string, roles?: string[]) {
    return this.crud.bulkUpsert(dtos, userId, roles);
  }
  getGradeStatistics(
    tenantId: string,
    classId: string,
    subjectId: string,
    assessmentId: string,
    caller?: GradeReadCaller,
  ) {
    const r = this.reads;
    return r.getGradeStatistics(
      tenantId,
      classId,
      subjectId,
      assessmentId,
      caller,
    );
  }
  // ---- REPORTS ----
  generateReportCard(studentId: string, termId: string, tenantId: string) {
    return this.reports.generateReportCard(studentId, termId, tenantId);
  }
  generateTranscript(
    studentId: string,
    tenantId: string,
    caller?: GradeReadCaller,
  ) {
    return this.transcript.generateTranscript(studentId, tenantId, caller);
  }
}
