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
import { GradesCreateAssessmentDto } from './dto/create-assessment.dto';
import { GradesUpdateAssessmentDto } from './dto/update-assessment.dto';
import { type AssessmentCaller } from '../assessments/assessment-ownership';
import { type StudentGradesPageQuery } from './grades-student-pagination.helper';

/**
 * GradesService — thin facade that delegates to focused sub-services.
 * Controllers continue injecting this class; public API is unchanged.
 */
@Injectable()
export class GradesService {
  constructor(
    private readonly crud: GradesCrudService,
    private readonly reads: GradesReadsService,
    private readonly transcript: GradesTranscriptService,
    private readonly assessments: GradesAssessmentsService,
    private readonly assessmentsWorkflow: GradesAssessmentsWorkflowService,
    private readonly reports: GradesReportsService,
    private readonly grading: GradesGradingService,
  ) {}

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
  findAll(tenantId: string, filters?: GradesReadFilters) {
    return this.reads.findAll(tenantId, filters);
  }
  // prettier-ignore
  findByStudent(studentId: string, tenantId: string, termId?: string, learnerOnly = false, pagination?: StudentGradesPageQuery) {
    return this.reads.findByStudent(studentId, tenantId, termId, learnerOnly, pagination);
  }
  calculateStudentAverage(
    studentId: string,
    subjectId: string,
    termId: string,
    tenantId: string,
    learnerOnly = false,
  ) {
    return this.grading.calculateStudentAverage(
      studentId,
      subjectId,
      termId,
      tenantId,
      learnerOnly,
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
  ) {
    const r = this.reads;
    return r.getGradeStatistics(tenantId, classId, subjectId, assessmentId);
  }
  // ---- ASSESSMENTS ----
  createAssessment(
    data: GradesCreateAssessmentDto,
    userId: string,
    roles?: string[],
  ) {
    return this.assessments.createAssessment(data, userId, roles);
  }
  findAllAssessments(
    tenantId: string,
    filters?: { termId?: string; classId?: string; subjectId?: string },
  ) {
    return this.assessments.findAllAssessments(tenantId, filters);
  }
  findAssessmentById(id: string, tenantId: string) {
    return this.assessments.findAssessmentById(id, tenantId);
  }
  updateAssessment(
    id: string,
    tenantId: string,
    data: GradesUpdateAssessmentDto,
    caller?: AssessmentCaller,
  ) {
    return this.assessments.updateAssessment(id, tenantId, data, caller);
  }
  deleteAssessment(id: string, tenantId: string) {
    return this.assessments.deleteAssessment(id, tenantId);
  }
  getAssessmentStatistics(id: string, tenantId: string) {
    return this.assessments.getAssessmentStatistics(id, tenantId);
  }
  updateAssessmentStatus(
    id: string,
    tenantId: string,
    status: string,
    caller?: AssessmentCaller,
  ) {
    const w = this.assessmentsWorkflow;
    return w.updateAssessmentStatus(id, tenantId, status, caller);
  }
  getAssessmentGrades(id: string, tenantId: string) {
    return this.assessments.getAssessmentGrades(id, tenantId);
  }
  getAssessmentScores(id: string, tenantId: string) {
    return this.assessments.getAssessmentScores(id, tenantId);
  }
  // prettier-ignore
  verifyAssessmentAsHOD(id: string, approved: boolean, notes: string, userId: string, tenantId: string, roles?: string[]) {
    const w = this.assessmentsWorkflow;
    return w.verifyAssessmentAsHOD(id, approved, notes, userId, tenantId, roles);
  }
  verifyAssessmentAsExamOfficer(
    id: string,
    approved: boolean,
    notes: string,
    userId: string,
    tenantId: string,
  ) {
    const w = this.assessmentsWorkflow;
    return w.verifyAssessmentAsExamOfficer(
      id,
      approved,
      notes,
      userId,
      tenantId,
    );
  }
  releaseGrades(id: string, tenantId: string, userId: string) {
    return this.assessmentsWorkflow.releaseGrades(id, tenantId, userId);
  }
  // prettier-ignore
  rejectAssessment(id: string, reason: string, tenantId: string, userId?: string, roles?: string[]) {
    // prettier-ignore
    return this.assessmentsWorkflow.rejectAssessment(id, reason, tenantId, userId, roles);
  }
  importGrades(
    id: string,
    grades: { student_id: string; score: number }[],
    tenantId: string,
    userId: string,
    roles?: string[],
  ) {
    return this.assessments.importGrades(id, grades, tenantId, userId, roles);
  }
  // ---- REPORTS ----
  generateReportCard(studentId: string, termId: string, tenantId: string) {
    return this.reports.generateReportCard(studentId, termId, tenantId);
  }
  generateTranscript(studentId: string, tenantId: string) {
    return this.transcript.generateTranscript(studentId, tenantId);
  }
}
