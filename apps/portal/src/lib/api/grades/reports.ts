/**
 * Grades API — Transcripts, Mean Scores, Grade Scale, Rankings, Student Lookup
 */

import { backendApi } from '../backendApi';
import { fetchAllStudentGradeRows } from './student-grade-pages';
import { fetchStudentIdByProfile } from '../students/pages';
import { refuseUnpublished } from './unpublished';

// ============================================================================
// TRANSCRIPTS
// ============================================================================

export interface TranscriptRequest {
  id: string;
  student_id: string;
  request_date: string;
  status: 'pending' | 'processing' | 'ready' | 'delivered' | 'rejected';
  transcript_type: 'official' | 'unofficial';
  delivery_method: 'email' | 'pickup' | 'mail';
  processed_at?: string;
  notes?: string;
}

// PG-90-1/PG-90-3: no learner transcript-request operation is published. The
// registrar's /university/registrar/transcripts read is a different authority.
export function fetchTranscriptRequests(
  _studentId?: string
): Promise<TranscriptRequest[]> {
  return refuseUnpublished();
}

export interface CreateTranscriptRequestPayload {
  student_id: string;
  transcript_type: 'official' | 'unofficial' | 'sealed';
  purpose?: string;
  recipient_name?: string;
  recipient_address?: string;
  delivery_method?: 'email' | 'mail' | 'pickup';
  copies_requested?: number;
}

export function createTranscriptRequest(
  _request: CreateTranscriptRequestPayload
): Promise<TranscriptRequest> {
  return refuseUnpublished();
}

export function updateTranscriptStatus(
  _requestId: string,
  _update: { status?: TranscriptRequest['status']; fee_paid?: boolean }
): Promise<TranscriptRequest> {
  return refuseUnpublished();
}

// ============================================================================
// PROGRAM REQUIREMENTS
// ============================================================================

export interface ProgramRequirement {
  id: string;
  program_id: string;
  program_name?: string;
  category: string;
  min_credits: number;
  required_courses: string[];
  elective_courses: string[];
}

export async function fetchProgramRequirements(
  programId?: string
): Promise<ProgramRequirement[]> {
  const { data } = await backendApi.get<ProgramRequirement[]>(
    '/grades/programs/requirements',
    { params: programId ? { programId } : undefined }
  );
  return data;
}

// ============================================================================
// STUDENT STATS
// ============================================================================

// Mirrors backend GradesStudentStatsService.StudentStatsResult (StudentStatsCard shape).
export interface StudentStatsResult {
  averagePercentage: number;
  passRate: number;
  totalAssessments: number;
  trend: 'improving' | 'declining' | 'stable';
  trendPercentage: number;
  classComparison?: { position: number; totalStudents: number; classAverage: number };
  subjectStats: { code: string; name: string; average: number; grade: string; count: number }[];
  recentAssessments: { id: string; name: string; courseName: string; date: string; grade: string; score: number; totalMarks: number }[];
}

// Aggregate stats via GET /grades/student/:id/stats (ParentChildGuard, tenant-from-JWT).
export async function fetchStudentStats(
  studentId: string,
  _classSectionId?: string,
  termId?: string
): Promise<StudentStatsResult> {
  const { data } = await backendApi.get<StudentStatsResult>(
    `/grades/student/${studentId}/stats`,
    { params: termId ? { termId } : undefined }
  );
  return data;
}

// ============================================================================
// MEAN SCORES
// ============================================================================

export interface MeanScore {
  subject_id: string;
  subject_name: string;
  class_id: string;
  class_name: string;
  mean_score: number;
  total_students: number;
  pass_rate: number;
}

export interface AssessmentCoverage {
  subject_id: string;
  subject_name: string;
  total_assessments: number;
  graded_count: number;
  coverage_rate: number;
}

// PG-90-1: mean-score aggregation is not published.
export function fetchMeanScores(
  _classId?: string,
  _termId?: string
): Promise<MeanScore[]> {
  return refuseUnpublished();
}

export function computeMeanScoresRPC(
  _classId: string,
  _termId: string
): Promise<MeanScore[]> {
  return refuseUnpublished();
}

export async function fetchAssessmentCoverage(
  classId?: string
): Promise<AssessmentCoverage[]> {
  const { data } = await backendApi.get<AssessmentCoverage[]>('/grades/assessment-coverage', {
    params: classId ? { classId } : undefined,
  });
  return data;
}

// The tenant grade scale (type + reads + writes) lives in ./grade-scale to
// keep this file under the portal line cap; re-exported so callers importing
// from '@/lib/api/grades' are unaffected.
export {
  createGradeScaleSnapshot,
  fetchEffectiveGradeScale,
  fetchGradeScaleSnapshot,
  saveGradeScaleSettings,
} from './grade-scale';
export type { GradeScaleItem } from './grade-scale';

// ============================================================================
// GRADES LIST WITH RELATIONS (for table views)
// ============================================================================

// PG-90-1/PG-90-3: GET /grades/list is not published. The published GET /grades
// has no search and returns no assessment, so it is not the same contract.
export function fetchGradesWithRelations(
  _searchQuery?: string
): Promise<Record<string, unknown>[]> {
  return refuseUnpublished();
}

// ============================================================================
// STUDENT LOOKUP BY PROFILE ID
// ============================================================================

// Delegates to the canonical role/tenant/parent-child-scoped resolver
// (GET /students/by-profile/:id/id). The route answers 200 with `null` when the
// profile has no student visible to the caller; a 404 is also mapped to null
// and every other error propagates.
export async function fetchStudentByProfileId(
  profileId: string
): Promise<{ id: string } | null> {
  try {
    return await fetchStudentIdByProfile(profileId);
  } catch (err) {
    if ((err as { response?: { status?: number } })?.response?.status === 404)
      return null;
    throw err;
  }
}

// GET /grades/student/:studentId (ParentChildGuard); enriched grade rows.
export async function fetchStudentGradeResults(
  studentId: string
): Promise<Record<string, unknown>[]> {
  return fetchAllStudentGradeRows<Record<string, unknown>>(studentId);
}
