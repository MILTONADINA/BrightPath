/**
 * Tvet API — Competency Assessments
 */

import { backendApi } from '../backendApi';
import type { CompetencyAssessment, CompetencyResult } from './types-and-units';

// ============================================================================
// COMPETENCY ASSESSMENTS
// ============================================================================

type CreateAssessmentInput = Omit<
  CompetencyAssessment,
  | 'id'
  | 'tenant_id'
  | 'overall_result'
  | 'assessor_id'
  | 'created_at'
  | 'updated_at'
  | 'competency_units'
  | 'students'
>;

/**
 * Create a competency assessment for a student.
 */
export async function assessCompetency(
  input: CreateAssessmentInput
): Promise<CompetencyAssessment> {
  const { data } = await backendApi.post<CompetencyAssessment>(
    '/tvet/assessments',
    input
  );
  return data;
}

/**
 * Fetch competency assessments with optional filters.
 */
export async function fetchStudentCompetencies(
  studentId?: string,
  unitId?: string,
  result?: CompetencyResult
): Promise<CompetencyAssessment[]> {
  const { data } = await backendApi.get<CompetencyAssessment[]>(
    '/tvet/assessments',
    {
      params: { studentId, unitId, result },
    }
  );
  return data;
}

/**
 * Update a competency assessment.
 */
export async function updateCompetencyAssessment(
  id: string,
  input: Partial<CreateAssessmentInput>
): Promise<CompetencyAssessment> {
  const { data } = await backendApi.patch<CompetencyAssessment>(
    `/tvet/assessments/${id}`,
    input
  );
  return data;
}

/**
 * Delete a competency assessment.
 */
export async function deleteCompetencyAssessment(id: string): Promise<void> {
  await backendApi.delete(`/tvet/assessments/${id}`);
}
