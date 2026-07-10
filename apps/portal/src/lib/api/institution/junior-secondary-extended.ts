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
  // Backend route: GET /institution/jss/practical-assessments (InstitutionJssController)
  const { data } = await backendApi.get<JSSPracticalAssessment[]>(
    '/institution/jss/practical-assessments'
  );
  return data;
}

export async function createJSSPracticalAssessment(
  _tenantId: string,
  input: Omit<JSSPracticalAssessment, 'id' | 'tenant_id' | 'created_at'>
): Promise<JSSPracticalAssessment> {
  // Backend route: POST /institution/jss/practical-assessments.
  // CreatePracticalAssessmentDto expects { name, subject, description?, max_score?, due_date? };
  // the portal supplies assessment_name/assessment_date, so map onto the DTO shape.
  const { data } = await backendApi.post<JSSPracticalAssessment>(
    '/institution/jss/practical-assessments',
    {
      name: input.assessment_name,
      subject: input.subject,
      description: input.description,
      // Omit optional keys when blank/invalid — the DTO's @Min(1)/@IsDateString
      // reject 0 / "" and @IsOptional only skips null/undefined (400 otherwise).
      ...(Number(input.max_score) >= 1 ? { max_score: input.max_score } : {}),
      ...(input.assessment_date ? { due_date: input.assessment_date } : {}),
      ...(input.skills_assessed?.length ? { skills_assessed: input.skills_assessed } : {}),
    }
  );
  return data;
}

export async function fetchJSSPracticalScores(
  _tenantId: string,
  assessmentId: string
): Promise<JSSPracticalScore[]> {
  // Backend route: GET /institution/jss/practical-scores?assessment_id=... (flat, not nested).
  const { data } = await backendApi.get<JSSPracticalScore[]>(
    '/institution/jss/practical-scores',
    { params: { assessment_id: assessmentId } }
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
  // Backend route: POST /institution/jss/practical-scores.
  // RecordPracticalScoreDto expects { assessment_id, student_id, score, feedback? }.
  const { data } = await backendApi.post<JSSPracticalScore>(
    '/institution/jss/practical-scores',
    {
      assessment_id: assessmentId,
      student_id: studentId,
      score,
      feedback: comments,
    }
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
  // Backend route: GET /institution/jss/career-exploration (InstitutionJssCareerController).
  // The backend supports a `category` filter only; `upcoming` is forwarded but ignored server-side.
  const { data } = await backendApi.get<CareerExplorationActivity[]>(
    '/institution/jss/career-exploration',
    { params: upcomingOnly ? { upcoming: true } : undefined }
  );
  return data;
}

export async function createCareerExplorationActivity(
  _tenantId: string,
  input: Omit<CareerExplorationActivity, 'id' | 'tenant_id' | 'created_at'>
): Promise<CareerExplorationActivity> {
  // Backend route: POST /institution/jss/career-exploration. Map title→name and
  // forward the real fields (were dropped: activity_type overloaded, facilitator/
  // max_participants lost). category carries the career cluster.
  const { data } = await backendApi.post<CareerExplorationActivity>(
    '/institution/jss/career-exploration',
    {
      name: input.title,
      category: input.career_cluster,
      description: input.description,
      activity_type: input.activity_type,
      facilitator: input.facilitator,
      ...(Number(input.max_participants) >= 1 ? { max_participants: input.max_participants } : {}),
      // Omit blank date — @IsDateString rejects "" (@IsOptional only skips null).
      ...(input.date ? { activity_date: input.date } : {}),
    }
  );
  return data;
}

export async function fetchStudentCareerInterests(
  _tenantId: string,
  studentId: string
): Promise<StudentCareerInterest[]> {
  // Backend route: GET /institution/jss/career-interests?student_id=... (flat, not nested).
  const { data } = await backendApi.get<StudentCareerInterest[]>(
    '/institution/jss/career-interests',
    { params: { student_id: studentId } }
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
  // Backend route: POST /institution/jss/career-interests.
  // RecordCareerInterestDto expects { student_id?, interest, notes? }.
  // The cluster maps to `interest`; the level is preserved in the notes field.
  const composedNotes = [`Interest level: ${interestLevel}`, notes]
    .filter(Boolean)
    .join(' — ');
  const { data } = await backendApi.post<StudentCareerInterest>(
    '/institution/jss/career-interests',
    {
      student_id: studentId,
      interest: careerCluster,
      notes: composedNotes,
    }
  );
  return data;
}

// ============================================================================
// BECE Prep
// ============================================================================

export async function fetchBECEPrepModules(
  _tenantId: string,
  _subject?: string
): Promise<BECEPrepModule[]> {
  // No BECE prep endpoint exists on the backend (verified: `grep -rin bece backend/src`
  // returns no routes). Rather than firing a guaranteed 404 that surfaces as an error
  // state, degrade honestly to an empty module list — the BECE Prep page renders its
  // "No BECE prep modules available" empty state. Wire this to a real endpoint once the
  // backend implements `/institution/jss/bece-prep`.
  return [];
}
