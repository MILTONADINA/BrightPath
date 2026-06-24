/**
 * Grades API — Transcripts, Mean Scores, Grade Scale, Rankings, Student Lookup
 */

import { backendApi } from '../backendApi';
import { fetchStudentIdByProfile } from '../students/pages';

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

export async function fetchTranscriptRequests(
  studentId?: string
): Promise<TranscriptRequest[]> {
  const { data } = await backendApi.get<TranscriptRequest[]>(
    '/grades/transcripts/requests',
    { params: studentId ? { studentId } : undefined }
  );
  return data;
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

// NOTE: there is no backend transcript-request resource yet (no
// /grades/transcripts/requests route exists), so this is intentionally not
// wired to a live control — the page guards the create with a Coming-soon
// notice. tenant_id is server-derived and never sent.
export async function createTranscriptRequest(
  request: CreateTranscriptRequestPayload
): Promise<TranscriptRequest> {
  const { data } = await backendApi.post<TranscriptRequest>(
    '/grades/transcripts/requests',
    request
  );
  return data;
}

export async function updateTranscriptStatus(
  requestId: string,
  update: { status?: TranscriptRequest['status']; fee_paid?: boolean }
): Promise<TranscriptRequest> {
  const { data } = await backendApi.patch<TranscriptRequest>(
    `/grades/transcripts/requests/${requestId}`,
    update
  );
  return data;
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

// Aggregate dashboard stats via GET /grades/student/:id/stats (ParentChildGuard,
// tenant-from-JWT). classSectionId kept for call-site stability; only termId filters.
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

export async function fetchMeanScores(
  classId?: string,
  termId?: string
): Promise<MeanScore[]> {
  const { data } = await backendApi.get<MeanScore[]>('/grades/mean-scores', {
    params: { classId, termId },
  });
  return data;
}

export async function computeMeanScoresRPC(
  classId: string,
  termId: string
): Promise<MeanScore[]> {
  const { data } = await backendApi.post<MeanScore[]>('/grades/mean-scores/compute', {
    classId,
    termId,
  });
  return data;
}

export async function fetchAssessmentCoverage(
  classId?: string
): Promise<AssessmentCoverage[]> {
  const { data } = await backendApi.get<AssessmentCoverage[]>('/grades/assessment-coverage', {
    params: classId ? { classId } : undefined,
  });
  return data;
}

// ============================================================================
// GRADE SCALE (read + persist) — routes to the real tenant grade-scale API.
// Tenant is derived server-side from the JWT, never sent from the client.
// ============================================================================

// Persist the tenant grade scale via POST /grades/scale-settings
// (SaveScaleSettingsDto { settings }). termId is accepted for call-site
// compatibility but is not part of the tenant-wide scale payload.
export async function createGradeScaleSnapshot(
  _termId: string,
  gradeScale: GradeScaleItem[]
): Promise<void> {
  const settings = gradeScale.map((g) => ({
    grade: g.grade,
    min_score: g.min_score,
    max_score: g.max_score,
    points: g.points,
    description: g.description,
    ...(g.is_active !== undefined ? { is_active: g.is_active } : {}),
  }));
  await backendApi.post('/grades/scale-settings', { settings });
}

// Read the tenant grade scale via GET /grading/scale. Returns [] if unset.
export async function fetchGradeScaleSnapshot(): Promise<GradeScaleItem[]> {
  try {
    const { data } = await backendApi.get<GradeScaleItem[]>('/grading/scale');
    return (Array.isArray(data) ? data : []).map((b) => ({
      grade: b.grade,
      min_score: b.min_score,
      max_score: b.max_score,
      points: b.points,
      description: b.description ?? '',
      is_active: b.is_active,
    }));
  } catch {
    return [];
  }
}

// ============================================================================
// GRADES LIST WITH RELATIONS (for table views)
// ============================================================================

export async function fetchGradesWithRelations(
  searchQuery?: string
): Promise<Record<string, unknown>[]> {
  const { data } = await backendApi.get<Record<string, unknown>[]>(
    '/grades/list',
    { params: searchQuery ? { search: searchQuery } : undefined }
  );
  return data;
}

// ============================================================================
// GRADE SCALE SETTINGS
// ============================================================================

export interface GradeScaleItem {
  grade: string;
  min_score: number;
  max_score: number;
  points: number;
  description: string;
  is_active?: boolean;
}

export async function saveGradeScaleSettings(
  settings: GradeScaleItem[]
): Promise<void> {
  await backendApi.post('/grades/scale-settings', { settings });
}

// ============================================================================
// STUDENT LOOKUP BY PROFILE ID
// ============================================================================

// Delegates to the canonical role/tenant/parent-child-scoped resolver
// (GET /students/by-profile/:id/id); the /grades namespace never served this.
// 404 → null (no linked student); other errors propagate, not swallowed.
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

// STUDENT GRADE RESULTS — canonical singular route GET /grades/student/:studentId
// (ParentChildGuard); returns enriched grade rows {subjects, assessments{terms}}.
export async function fetchStudentGradeResults(
  studentId: string
): Promise<Record<string, unknown>[]> {
  const { data } = await backendApi.get<Record<string, unknown>[]>(
    `/grades/student/${studentId}`
  );
  return data;
}

// ============================================================================
// STUDENT RANKINGS
// ============================================================================

export interface StudentRanking {
  rank: number;
  studentId: string;
  studentName: string;
  admissionNumber: string;
  meanScore: number;
  grade: string;
  classSection: string;
}

export async function fetchStudentRankings(
  classId?: string,
  subjectId?: string
): Promise<StudentRanking[]> {
  const { data } = await backendApi.get<StudentRanking[]>('/grades/rankings', {
    params: { classId, subjectId },
  });
  return data;
}
