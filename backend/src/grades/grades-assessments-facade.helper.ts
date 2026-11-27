import { GradesAssessmentsService } from './grades-assessments.service';
import { GradesAssessmentsWorkflowService } from './grades-assessments-workflow.service';
import { GradesCreateAssessmentDto } from './dto/create-assessment.dto';
import { GradesUpdateAssessmentDto } from './dto/update-assessment.dto';
import { type AssessmentCaller } from '../assessments/assessment-ownership';
import { type AssessmentReadCaller } from '../assessments/assessment-read.helper';
import { type CappedListPage } from './grades-capped-list.helper';

/**
 * Assessment half of the GradesService facade.
 *
 * GradesService extends this class, so every method below is still reached as
 * `gradesService.<name>(...)` with its exact original name, signature and
 * return shape — controllers, sibling services and existing specs are
 * untouched. The split exists only to keep grades.service.ts under the
 * 200-line backend service cap; no delegation target, argument order, tenant
 * scoping or error path changed in the move. Tenant/authorization enforcement
 * and transaction boundaries all live inside the delegated sub-services
 * (GradesAssessmentsService / GradesAssessmentsWorkflowService), which is why
 * moving these one-line delegations is behaviour-preserving.
 */
export class GradesAssessmentsFacade {
  constructor(
    protected readonly assessments: GradesAssessmentsService,
    protected readonly assessmentsWorkflow: GradesAssessmentsWorkflowService,
  ) {}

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
    caller?: AssessmentReadCaller,
    page?: CappedListPage,
  ) {
    return this.assessments.findAllAssessments(tenantId, filters, caller, page);
  }
  findAssessmentById(
    id: string,
    tenantId: string,
    caller?: AssessmentReadCaller,
  ) {
    return this.assessments.findAssessmentById(id, tenantId, caller);
  }
  updateAssessment(
    id: string,
    tenantId: string,
    data: GradesUpdateAssessmentDto,
    caller?: AssessmentCaller,
  ) {
    return this.assessments.updateAssessment(id, tenantId, data, caller);
  }
  deleteAssessment(
    id: string,
    tenantId: string,
    caller?: AssessmentReadCaller,
  ) {
    return this.assessments.deleteAssessment(id, tenantId, caller);
  }
  getAssessmentStatistics(
    id: string,
    tenantId: string,
    caller?: AssessmentReadCaller,
  ) {
    return this.assessments.getAssessmentStatistics(id, tenantId, caller);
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
  getAssessmentGrades(
    id: string,
    tenantId: string,
    caller?: AssessmentReadCaller,
    page?: CappedListPage,
  ) {
    return this.assessments.getAssessmentGrades(id, tenantId, caller, page);
  }
  getAssessmentScores(
    id: string,
    tenantId: string,
    caller?: AssessmentReadCaller,
  ) {
    return this.assessments.getAssessmentScores(id, tenantId, caller);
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
    roles?: string[],
  ) {
    const w = this.assessmentsWorkflow;
    return w.verifyAssessmentAsExamOfficer(
      id,
      approved,
      notes,
      userId,
      tenantId,
      roles,
    );
  }
  releaseGrades(
    id: string,
    tenantId: string,
    userId: string,
    roles?: string[],
  ) {
    return this.assessmentsWorkflow.releaseGrades(id, tenantId, userId, roles);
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
}
