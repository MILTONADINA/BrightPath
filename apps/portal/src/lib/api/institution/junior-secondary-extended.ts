/**
 * Institution API — Junior Secondary Extended (JSS Practical Assessments, Career Exploration, BECE Prep)
 */

import { backendApi } from '../backendApi';
import type {
  JSSPracticalAssessment,
  JSSPracticalScore,
  CareerExplorationActivity,
  StudentCareerInterest,
  BECEPrepModule,
} from './junior-secondary';

// ============================================================================
// JSS Practical Assessments
// ============================================================================

export async function fetchJSSPracticalAssessments(
  _tenantId: string
): Promise<JSSPracticalAssessment[]> {
  const { data } = await backendApi.get<JSSPracticalAssessment[]>(
    '/institution/junior-secondary/practical-assessments'
  );
  return data;
}

export async function createJSSPracticalAssessment(
  _tenantId: string,
  input: Omit<JSSPracticalAssessment, 'id' | 'tenant_id' | 'created_at'>
): Promise<JSSPracticalAssessment> {
  const { data } = await backendApi.post<JSSPracticalAssessment>(
    '/institution/junior-secondary/practical-assessments',
    input
  );
  return data;
}

export async function fetchJSSPracticalScores(
  _tenantId: string,
  assessmentId: string
): Promise<JSSPracticalScore[]> {
  const { data } = await backendApi.get<JSSPracticalScore[]>(
    `/institution/junior-secondary/practical-assessments/${assessmentId}/scores`
  );
  return data;
}

export async function recordJSSPracticalScore(
  _tenantId: string,
  assessmentId: string,
  studentId: string,
  score: number,
  comments?: string
): Promise<JSSPracticalScore> {
  const { data } = await backendApi.post<JSSPracticalScore>(
    `/institution/junior-secondary/practical-assessments/${assessmentId}/scores`,
    { studentId, score, teacher_comments: comments }
  );
  return data;
}

// ============================================================================
// Career Exploration
// ============================================================================

export async function fetchCareerExplorationActivities(
  _tenantId: string,
  upcomingOnly?: boolean
): Promise<CareerExplorationActivity[]> {
  const { data } = await backendApi.get<CareerExplorationActivity[]>(
    '/institution/junior-secondary/career-exploration/activities',
    { params: upcomingOnly ? { upcoming: true } : undefined }
  );
  return data;
}

export async function createCareerExplorationActivity(
  _tenantId: string,
  input: Omit<CareerExplorationActivity, 'id' | 'tenant_id' | 'created_at'>
): Promise<CareerExplorationActivity> {
  const { data } = await backendApi.post<CareerExplorationActivity>(
    '/institution/junior-secondary/career-exploration/activities',
    input
  );
  return data;
}

export async function fetchStudentCareerInterests(
  _tenantId: string,
  studentId: string
): Promise<StudentCareerInterest[]> {
  const { data } = await backendApi.get<StudentCareerInterest[]>(
    `/institution/junior-secondary/career-exploration/students/${studentId}/interests`
  );
  return data;
}

export async function recordStudentCareerInterest(
  _tenantId: string,
  studentId: string,
  careerCluster: string,
  interestLevel: 'low' | 'medium' | 'high',
  notes?: string
): Promise<StudentCareerInterest> {
  const { data } = await backendApi.post<StudentCareerInterest>(
    `/institution/junior-secondary/career-exploration/students/${studentId}/interests`,
    { career_cluster: careerCluster, interest_level: interestLevel, notes }
  );
  return data;
}

// ============================================================================
// BECE Prep
// ============================================================================

export async function fetchBECEPrepModules(
  _tenantId: string,
  subject?: string
): Promise<BECEPrepModule[]> {
  const { data } = await backendApi.get<BECEPrepModule[]>(
    '/institution/junior-secondary/bece-prep/modules',
    { params: subject ? { subject } : undefined }
  );
  return data;
}
