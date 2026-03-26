/**
 * Grades and Assessments API Service
 *
 * Handles grade entry, retrieval, and report generation.
 * All endpoints are authenticated via JWT and tenant-scoped.
 */

import { backendApi } from './backendApi';

// ============================================================================
// TYPES
// ============================================================================

export interface GradeSubjectInfo {
  id: string;
  name: string;
  code?: string;
  category?: string;
}

export interface GradeWithSubject {
  id: string;
  term_id?: string;
  subject_id: string;
  marks_obtained: number;
  max_marks: number;
  percentage?: number;
  letter_grade?: string | null;
  remarks?: string | null;
  subjects: GradeSubjectInfo;
  // Flattened subject fields for convenience
  name?: string;
  code?: string;
  category?: string;
}

export interface Grade {
  id: string;
  tenant_id: string;
  student_id: string;
  subject_id: string;
  assessment_id: string;
  class_id: string;
  term_id: string;
  marks_obtained: number;
  max_marks: number;
  percentage: number;
  letter_grade?: string | null;
  points?: number | null;
  remarks?: string | null;
  entered_by: string;
  entered_at: string;
  verified_by?: string | null;
  verified_at?: string | null;
  created_at: string;
  updated_at: string;
}

export type AssessmentType =
  | 'cat'
  | 'exam'
  | 'assignment'
  | 'project'
  | 'practical'
  | 'quiz';

export type AssessmentStatus =
  | 'draft'
  | 'published'
  | 'submitted'
  | 'verified'
  | 'released';

export interface Assessment {
  id: string;
  tenant_id: string;
  term_id?: string | null;
  name: string;
  type: AssessmentType;
  weight: number;
  max_marks: number;
  due_date?: string | null;
  /** Alias used by some components — maps to `due_date` */
  date?: string | null;
  status: AssessmentStatus;
  subject_id?: string;
  class_section_id?: string;
  /** Alias used by some components — maps to `class_section_id` */
  class_id?: string;
  created_at: string;
  updated_at: string;
  /** Joined relation — populated when backend includes courses */
  courses?: { id?: string; name: string } | null;
  /** Joined relation — populated when backend includes class_sections */
  classes?: { id?: string; name: string } | null;
}

export interface EnterGradeInput {
  student_id: string;
  subject_id: string;
  assessment_id: string;
  class_id: string;
  term_id: string;
  marks_obtained: number;
  max_marks: number;
  letter_grade?: string;
  points?: number;
  remarks?: string;
}

export interface GradeStatistics {
  count: number;
  average: number;
  passRate: number;
  failRate?: number;
  highest?: number;
  lowest?: number;
}

// ============================================================================
// GRADE ENTRY & MANAGEMENT
// ============================================================================

/**
 * Enter or update a grade for a student.
 * Uses upsert to create or update based on unique constraints.
 */
export async function enterGrade(input: EnterGradeInput): Promise<Grade> {
  const { data } = await backendApi.post<Grade>('/grades/upsert', input);
  return data;
}

/**
 * Bulk enter or update grades.
 */
export async function bulkEnterGrades(
  grades: EnterGradeInput[]
): Promise<Grade[]> {
  const { data } = await backendApi.post<Grade[]>('/grades/bulk-upsert', grades);
  return data;
}

/**
 * Update an existing grade by ID.
 */
export async function updateGrade(
  gradeId: string,
  input: Partial<EnterGradeInput>
): Promise<Grade> {
  const { data } = await backendApi.patch<Grade>(`/grades/${gradeId}`, input);
  return data;
}

/**
 * Upsert a single grade (explicit version with tenant_id).
 */
export async function upsertGrade(
  input: EnterGradeInput & { tenant_id: string }
): Promise<Grade> {
  const { data } = await backendApi.post<Grade>('/grades/upsert', input);
  return data;
}

/**
 * Bulk upsert grades with tenant_id.
 */
export async function bulkUpsertGrades(
  grades: (EnterGradeInput & { tenant_id: string })[]
): Promise<Grade[]> {
  const { data } = await backendApi.post<Grade[]>('/grades/bulk-upsert', grades);
  return data;
}

/**
 * Publish/verify a grade (marks it as verified).
 */
export async function verifyGrade(gradeId: string): Promise<Grade> {
  const { data } = await backendApi.post<Grade>(`/grades/${gradeId}/publish`);
  return data;
}

/**
 * Delete a grade by ID.
 */
export async function deleteGrade(gradeId: string): Promise<void> {
  await backendApi.delete(`/grades/${gradeId}`);
}

// ============================================================================
// DATA FETCHING
// ============================================================================

interface RawGradeWithSubject extends Grade {
  subjects?: GradeSubjectInfo;
}

/**
 * Fetch grades for a student in a specific term.
 */
export async function fetchStudentGrades(
  studentId: string,
  termId: string
): Promise<GradeWithSubject[]> {
  const { data } = await backendApi.get<RawGradeWithSubject[]>(
    `/grades/student/${studentId}`,
    { params: { termId } }
  );

  return data.map((g) => ({
    ...g,
    subjects: g.subjects ?? { id: g.subject_id, name: 'Unknown' },
    name: g.subjects?.name,
    code: g.subjects?.code,
    category: g.subjects?.category,
  }));
}

/**
 * Fetch grades for a class filtered by subject and assessment.
 */
export async function fetchClassGrades(
  classId: string,
  subjectId: string,
  assessmentId: string
): Promise<Grade[]> {
  const { data } = await backendApi.get<Grade[]>('/grades', {
    params: { classId, subjectId, assessmentId },
  });
  return data;
}

/**
 * Fetch grades for a specific assessment.
 */
export async function fetchAssessmentGrades(
  assessmentId: string
): Promise<Grade[]> {
  const { data } = await backendApi.get<Grade[]>(
    `/assessments/${assessmentId}/grades`
  );
  return data;
}

/**
 * Get grade statistics for a class/subject/assessment combination.
 */
export async function getGradeStatistics(
  classId: string,
  subjectId: string,
  assessmentId: string
): Promise<GradeStatistics> {
  const { data } = await backendApi.get<GradeStatistics>('/grades/statistics', {
    params: { classId, subjectId, assessmentId },
  });
  return data;
}

// ============================================================================
// ASSESSMENTS
// ============================================================================

type CreateAssessmentInput = Omit<
  Assessment,
  'id' | 'tenant_id' | 'created_at' | 'updated_at'
>;

type UpdateAssessmentInput = Partial<
  Omit<Assessment, 'id' | 'tenant_id' | 'created_at'>
>;

/**
 * Create a new assessment.
 */
export async function createAssessment(
  input: CreateAssessmentInput
): Promise<Assessment> {
  const { data } = await backendApi.post<Assessment>('/assessments', input);
  return data;
}

/**
 * Fetch all assessments, optionally filtered by term.
 */
export async function fetchAssessments(termId?: string): Promise<Assessment[]> {
  const { data } = await backendApi.get<Assessment[]>('/assessments', {
    params: termId ? { termId } : undefined,
  });
  return data;
}

/**
 * Fetch a single assessment by ID.
 */
export async function fetchAssessmentById(id: string): Promise<Assessment> {
  const { data } = await backendApi.get<Assessment>(`/assessments/${id}`);
  return data;
}

/**
 * Update an assessment.
 */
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

/**
 * Update assessment status (draft, published, released, etc.).
 */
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

/**
 * Delete an assessment.
 */
export async function deleteAssessment(id: string): Promise<void> {
  await backendApi.delete(`/assessments/${id}`);
}

/**
 * Get statistics for a specific assessment.
 */
export async function getAssessmentStatistics(
  assessmentId: string
): Promise<GradeStatistics> {
  const { data } = await backendApi.get<GradeStatistics>(
    `/assessments/${assessmentId}/statistics`
  );
  return data;
}

// ============================================================================
// REPORTS
// ============================================================================

/**
 * Generate and download a student's report card as a PDF blob.
 */
export async function generateReportCard(
  studentId: string,
  termId: string
): Promise<Blob> {
  const response = await backendApi.get(`/report-cards/student/${studentId}`, {
    params: { termId },
    responseType: 'blob',
  });
  return response.data;
}

// ============================================================================
// GRADING SYSTEMS (ONBOARDING)
// ============================================================================

export interface GradingSystem {
  system_type: 'percentage' | 'letter' | 'points';
  is_active?: boolean;
  is_default?: boolean;
}

export interface SetupGradingSystemsInput {
  grading_systems: GradingSystem[];
}

export async function setupGradingSystems(input: SetupGradingSystemsInput) {
  const { data } = await backendApi.post('/grades/grading-systems', input);
  return data;
}

// ============================================================================
// BULK OPERATIONS
// ============================================================================

export interface BulkGradeUpdate {
  gradeId: string;
  marks_obtained: number;
  letter_grade?: string;
  remarks?: string;
}

export async function bulkUpdateGrades(
  updates: BulkGradeUpdate[]
): Promise<{ success: number; failed: number }> {
  const { data } = await backendApi.post<{ success: number; failed: number }>(
    '/grades/bulk-update',
    { updates }
  );
  return data;
}

// ============================================================================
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
    `/grades/assessments/${assessmentId}/stats`,
    { params: { passingMarks } }
  );
  return data;
}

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

// ============================================================================
// ASSESSMENT FULL DETAIL (with relations)
// ============================================================================

export async function fetchAssessmentWithRelations(
  assessmentId: string
): Promise<Record<string, unknown> | null> {
  const { data } = await backendApi.get<Record<string, unknown> | null>(
    `/grades/assessments/${assessmentId}/full`
  );
  return data;
}

// ============================================================================
// ASSESSMENT GRADE SCORES (for stats calculation)
// ============================================================================

export async function fetchAssessmentGradeScores(
  assessmentId: string
): Promise<{ score: number }[]> {
  const { data } = await backendApi.get<{ score: number }[]>(
    `/grades/assessments/${assessmentId}/scores`
  );
  return data;
}

// ============================================================================
// ASSESSMENTS LIST WITH RELATIONS (for table views)
// ============================================================================

export async function fetchAssessmentsWithRelations(
  searchQuery?: string
): Promise<Record<string, unknown>[]> {
  const { data } = await backendApi.get<Record<string, unknown>[]>(
    '/grades/assessments/list',
    { params: searchQuery ? { search: searchQuery } : undefined }
  );
  return data;
}

// ============================================================================
// ASSESSMENT WORKFLOW STATS
// ============================================================================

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
// ASSESSMENT WORKFLOW UPDATE
// ============================================================================

export async function updateAssessmentWorkflow(
  assessmentId: string,
  updateData: Record<string, unknown>
): Promise<void> {
  await backendApi.patch(
    `/grades/assessments/${assessmentId}/workflow`,
    updateData
  );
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

// ============================================================================
// REJECT ASSESSMENT WITH NOTIFICATION
// ============================================================================

export async function rejectAssessmentWithNotification(
  assessmentId: string,
  reason: string
): Promise<void> {
  await backendApi.post(`/grades/assessments/${assessmentId}/reject-notify`, {
    reason,
  });
}

/**
 * Convert letter grade to GPA points
 */
export function gradeToPoints(grade: string): number | null {
  const map: Record<string, number> = {
    'A+': 4.0, 'A': 4.0, 'A-': 3.7,
    'B+': 3.3, 'B': 3.0, 'B-': 2.7,
    'C+': 2.3, 'C': 2.0, 'C-': 1.7,
    'D+': 1.3, 'D': 1.0, 'D-': 0.7,
    'F': 0.0, 'E': 0.0,
  };
  return map[grade.toUpperCase()] ?? null;
}
