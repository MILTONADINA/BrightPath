/**
 * Grades API — Assessments CRUD & Statistics
 */

import { backendApi } from '../backendApi';
import type { Assessment, AssessmentStatus, GradeStatistics } from './core';

type CreateAssessmentInput = Omit<
  Assessment,
  'id' | 'tenant_id' | 'created_at' | 'updated_at'
>;

type UpdateAssessmentInput = Partial<
  Omit<Assessment, 'id' | 'tenant_id' | 'created_at'>
>;

export async function createAssessment(
  input: CreateAssessmentInput
): Promise<Assessment> {
  const { data } = await backendApi.post<Assessment>('/assessments', input);
  return data;
}

export async function fetchAssessments(termId?: string): Promise<Assessment[]> {
  const { data } = await backendApi.get<Assessment[]>('/assessments', {
    params: termId ? { termId } : undefined,
  });
  return data;
}

export async function fetchAssessmentById(id: string): Promise<Assessment> {
  const { data } = await backendApi.get<Assessment>(`/assessments/${id}`);
  return data;
}

export async function updateAssessment(
  id: string,
  input: UpdateAssessmentInput
): Promise<Assessment> {
  const { data } = await backendApi.patch<Assessment>(
    `/assessments/${id}`,
    input
  );
  return data;
}

export async function updateAssessmentStatus(
  id: string,
  status: AssessmentStatus
): Promise<Assessment> {
  const { data } = await backendApi.patch<Assessment>(
    `/assessments/${id}/status`,
    { status }
  );
  return data;
}

export async function deleteAssessment(id: string): Promise<void> {
  await backendApi.delete(`/assessments/${id}`);
}

export async function getAssessmentStatistics(
  assessmentId: string
): Promise<GradeStatistics> {
  const { data } = await backendApi.get<GradeStatistics>(
    `/assessments/${assessmentId}/statistics`
  );
  return data;
}

// ============================================================================
// ASSESSMENT DETAIL & STATS
// ============================================================================

export interface AssessmentDetailWithStats extends Assessment {
  class_name?: string;
  subject_name?: string;
  term_name?: string;
  grade_count?: number;
  average_score?: number;
}

export async function fetchAssessmentDetailWithStats(
  assessmentId: string
): Promise<AssessmentDetailWithStats | null> {
  const { data } = await backendApi.get<AssessmentDetailWithStats | null>(
    `/grades/assessments/${assessmentId}/detail`
  );
  return data;
}

export interface AssessmentGradeStats {
  total_students: number;
  graded_students: number;
  average_marks: number;
  highest_marks: number;
  lowest_marks: number;
  pass_count: number;
  fail_count: number;
  pass_rate: number;
}

export async function fetchAssessmentGradeStats(
  assessmentId: string,
  passingMarks: number = 0
): Promise<AssessmentGradeStats> {
  const { data } = await backendApi.get<AssessmentGradeStats>(
    `/grades/assessments/${assessmentId}/statistics`,
    { params: { passingMarks } }
  );
  return data;
}

export interface AssessmentWorkflowStats {
  total: number;
  completed: number;
  pending: number;
  inReview: number;
}

export async function fetchAssessmentWorkflowStats(): Promise<AssessmentWorkflowStats> {
  const { data } = await backendApi.get<AssessmentWorkflowStats>(
    '/grades/assessments/workflow-stats'
  );
  return data;
}

export async function fetchAssessmentWithRelations(
  assessmentId: string
): Promise<Record<string, unknown> | null> {
  const { data } = await backendApi.get<Record<string, unknown> | null>(
    `/grades/assessments/${assessmentId}/detail`
  );
  return data;
}

export async function fetchAssessmentGradeScores(
  assessmentId: string
): Promise<{ score: number }[]> {
  const { data } = await backendApi.get<{ score: number }[]>(
    `/grades/assessments/${assessmentId}/scores`
  );
  return data;
}

export async function fetchAssessmentsWithRelations(
  searchQuery?: string
): Promise<Record<string, unknown>[]> {
  type Page = {
    data?: Record<string, unknown>[];
    meta?: { hasMore?: boolean };
  };
  const rows: Record<string, unknown>[] = [];
  let page = 1;
  while (true) {
    const response = await backendApi.get<Record<string, unknown>[] | Page>(
      '/grades/assessments/list',
      { params: { ...(searchQuery ? { search: searchQuery } : {}), page, limit: 100 } }
    );
    const body = response.data;
    const responseMeta = (response as typeof response & { meta?: Page['meta'] }).meta;
    rows.push(...(Array.isArray(body) ? body : body.data ?? []));
    const meta = Array.isArray(body) ? responseMeta : body.meta ?? responseMeta;
    if (meta?.hasMore !== true) return rows;
    page += 1;
  }
}

export async function updateAssessmentWorkflow(
  assessmentId: string,
  updateData: Record<string, unknown>
): Promise<void> {
  await backendApi.patch(
    `/grades/assessments/${assessmentId}/status`,
    updateData
  );
}

// ============================================================================
// GRADE VERIFICATION
// ============================================================================

export async function verifyAssessmentAsHOD(
  assessmentId: string,
  approved: boolean,
  notes?: string
): Promise<void> {
  await backendApi.post(`/grades/assessments/${assessmentId}/verify-hod`, {
    approved,
    notes,
  });
}

export async function verifyAssessmentAsExamOfficer(
  assessmentId: string,
  approved: boolean,
  notes?: string
): Promise<void> {
  await backendApi.post(`/grades/assessments/${assessmentId}/verify-exam-officer`, {
    approved,
    notes,
  });
}

export async function releaseGrades(
  assessmentId: string
): Promise<void> {
  await backendApi.post(`/grades/assessments/${assessmentId}/release`);
}

export async function rejectAssessment(
  assessmentId: string,
  reason: string
): Promise<void> {
  await backendApi.post(`/grades/assessments/${assessmentId}/reject`, { reason });
}

export async function rejectAssessmentWithNotification(
  assessmentId: string,
  reason: string
): Promise<void> {
  // Realigned from /reject-notify (no such backend route) to /reject, which
  // performs the rejection with the same { reason } body; the teacher is
  // notified by the rejection workflow itself.
  await backendApi.post(`/grades/assessments/${assessmentId}/reject`, {
    reason,
  });
}

// ============================================================================
// GRADE IMPORT
// ============================================================================

export interface GradeImportResult {
  success: boolean;
  imported_count: number;
  error_count: number;
  errors?: Array<{ row: number; message: string }>;
}

export async function importGrades(
  assessmentId: string,
  grades: Array<{ student_id: string; score: number }>
): Promise<GradeImportResult> {
  const { data } = await backendApi.post<GradeImportResult>(
    `/grades/assessments/${assessmentId}/import`,
    { grades }
  );
  return data;
}
