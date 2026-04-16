/**
 * Grades API — Academic Performance, GPA, Enrollments, Transcripts, Mean Scores, Scale, Rankings
 */

import { backendApi } from '../backendApi';

// ACADEMIC PERFORMANCE & GPA
// ============================================================================

export interface AcademicPerformance {
  average: number;
  averageGrade: string;
  totalSubjects: number;
  passedSubjects: number;
  rank?: number;
  classAverage?: number;
}

export async function fetchStudentAcademicPerformance(
  studentId: string,
  termId: string,
  _tenantId: string
): Promise<AcademicPerformance> {
  const { data } = await backendApi.get<AcademicPerformance>(
    `/grades/students/${studentId}/performance`,
    { params: { termId } }
  );
  return data;
}

export interface GPARecord {
  id: string;
  term_id: string;
  term_name?: string;
  gpa: number;
  credits: number;
  academic_standing?: string;
}

export async function fetchStudentGPARecords(userId: string): Promise<GPARecord[]> {
  const { data } = await backendApi.get<GPARecord[]>(`/grades/students/${userId}/gpa`);
  return data;
}

// ============================================================================
// ASSESSMENT DETAIL & STATS
// ============================================================================

// COURSE ENROLLMENTS
// ============================================================================

export interface StudentEnrollment {
  id: string;
  student_id: string;
  course_id: string;
  course_name?: string;
  course_code?: string;
  credit_hours: number;
  grade?: string;
  grade_points?: number;
  status: 'enrolled' | 'completed' | 'withdrawn' | 'failed';
  enrolled_at: string;
  completed_at?: string;
}

export async function fetchStudentEnrollments(
  studentId: string
): Promise<StudentEnrollment[]> {
  const { data } = await backendApi.get<StudentEnrollment[]>(
    `/grades/students/${studentId}/enrollments`
  );
  return data;
}

export async function createCourseEnrollment(
  studentId: string,
  courseId: string,
  termId?: string
): Promise<StudentEnrollment> {
  const { data } = await backendApi.post<StudentEnrollment>(
    `/grades/students/${studentId}/enrollments`,
    { courseId, termId }
  );
  return data;
}

export async function updateEnrollmentGrade(
  enrollmentId: string,
  grade: string,
  gradePoints: number
): Promise<StudentEnrollment> {
  const { data } = await backendApi.patch<StudentEnrollment>(
    `/grades/enrollments/${enrollmentId}`,
    { grade, gradePoints }
  );
  return data;
}

// ============================================================================
// GPA CALCULATIONS
// ============================================================================

export interface StudentGPA {
  student_id: string;
  cumulative_gpa: number;
  term_gpa?: number;
  total_credits: number;
  total_grade_points: number;
}

export async function fetchStudentGPA(studentId: string): Promise<StudentGPA> {
  const { data } = await backendApi.get<StudentGPA>(
    `/grades/students/${studentId}/gpa/current`
  );
  return data;
}

export async function calculateStudentGPA(
  studentId: string,
  termId?: string
): Promise<StudentGPA> {
  const { data } = await backendApi.post<StudentGPA>(
    `/grades/students/${studentId}/gpa/calculate`,
    { termId }
  );
  return data;
}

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

export async function createTranscriptRequest(
  studentId: string,
  transcriptType: 'official' | 'unofficial',
  deliveryMethod: 'email' | 'pickup' | 'mail'
): Promise<TranscriptRequest> {
  const { data } = await backendApi.post<TranscriptRequest>(
    '/grades/transcripts/requests',
    { studentId, transcriptType, deliveryMethod }
  );
  return data;
}

export async function updateTranscriptStatus(
  requestId: string,
  status: TranscriptRequest['status']
): Promise<TranscriptRequest> {
  const { data } = await backendApi.patch<TranscriptRequest>(
    `/grades/transcripts/requests/${requestId}`,
    { status }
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

export interface StudentStats {
  student_id: string;
  total_courses: number;
  completed_courses: number;
  current_gpa: number;
  attendance_rate: number;
  assignments_completed: number;
  assignments_pending: number;
  average_grade: number;
}

export async function fetchStudentStats(studentId: string): Promise<StudentStats> {
  const { data } = await backendApi.get<StudentStats>(`/grades/students/${studentId}/stats`);
  return data;
}

// ============================================================================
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
// GRADE SCALE SNAPSHOTS
// ============================================================================

export interface GradeScaleSnapshot {
  id: string;
  tenant_id: string;
  name: string;
  snapshot_date: string;
  scale_data: Record<string, unknown>;
  created_by: string;
  created_at: string;
}

export async function createGradeScaleSnapshot(
  name: string
): Promise<GradeScaleSnapshot> {
  const { data } = await backendApi.post<GradeScaleSnapshot>('/grades/scale-snapshots', { name });
  return data;
}

export async function fetchGradeScaleSnapshot(
  snapshotId: string
): Promise<GradeScaleSnapshot | null> {
  try {
    const { data } = await backendApi.get<GradeScaleSnapshot>(
      `/grades/scale-snapshots/${snapshotId}`
    );
    return data;
  } catch {
    return null;
  }
}

// ============================================================================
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

export async function fetchStudentByProfileId(
  profileId: string
): Promise<{ id: string } | null> {
  try {
    const { data } = await backendApi.get<{ id: string }>(
      `/grades/students/by-profile/${profileId}`
    );
    return data;
  } catch {
    return null;
  }
}

// ============================================================================
// STUDENT GRADE RESULTS (with assessment/course details)
// ============================================================================

export async function fetchStudentGradeResults(
  studentId: string
): Promise<Record<string, unknown>[]> {
  const { data } = await backendApi.get<Record<string, unknown>[]>(
    `/grades/students/${studentId}/results`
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