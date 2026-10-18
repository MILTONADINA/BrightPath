/**
 * Institution API — Primary School (incl. KCPE Prep)
 */

import { backendApi } from '../backendApi';

// ============================================================================
// TYPES
// ============================================================================

export interface HomeworkAssignment {
  id: string;
  tenant_id: string;
  class_id: string;
  subject_id: string;
  title: string;
  description?: string;
  assigned_date: string;
  due_date: string;
  estimated_minutes?: number;
  max_points?: number;
  status: 'active' | 'closed';
  assigned_by: string;
  created_at: string;
  updated_at: string;
}

export interface HomeworkSubmission {
  id: string;
  tenant_id: string;
  homework_id: string;
  student_id: string;
  submitted_at?: string;
  status: 'pending' | 'submitted' | 'graded' | 'late';
  submission_notes?: string;
  points_awarded?: number;
  teacher_feedback?: string;
  graded_by?: string;
  graded_at?: string;
}

export interface ReadingLevel {
  id: string;
  tenant_id: string;
  student_id: string;
  assessment_date: string;
  reading_level: string;
  fluency_wpm?: number;
  accuracy_percent?: number;
  comprehension_score?: number;
  assessor_id: string;
  notes?: string;
  created_at: string;
}

export interface StudentPrefect {
  id: string;
  tenant_id: string;
  student_id: string;
  position: string;
  academic_year_id: string;
  appointed_date: string;
  end_date?: string;
  is_active: boolean;
  appointed_by: string;
  notes?: string;
  students?: {
    first_name: string;
    last_name: string;
  };
  created_at: string;
}

export interface ExamPrepModule {
  id: string;
  tenant_id: string;
  exam_type: 'KCPE' | 'KCSE' | 'BECE' | 'WASSCE' | 'NSC';
  subject_area: string;
  module_name: string;
  description?: string;
  resources?: object;
  practice_questions?: object;
  sequence_order?: number;
  is_active: boolean;
  created_at: string;
}

export interface KCPEPrepModule {
  id: string;
  tenant_id: string;
  subject: 'mathematics' | 'english' | 'kiswahili' | 'science' | 'social_studies' | 'religious_education';
  topic: string;
  subtopic?: string;
  difficulty_level: 'easy' | 'medium' | 'hard';
  subject_area?: string;
  module_name?: string;
  description?: string;
  topics?: Array<{ name: string; content: string }>;
  practice_questions?: Array<{ question: string; options: string[]; correct: number }>;
  sequence_order?: number;
  is_active: boolean;
  created_at: string;
}

export interface KCPEStudentProgress {
  id: string;
  student_id: string;
  module_id: string;
  status: 'not_started' | 'in_progress' | 'completed';
  score?: number;
  last_accessed?: string;
  completed_at?: string;
}

export interface KCPEStats {
  totalModules: number;
  completedModules: number;
  progressPercent: number;
  averageScore: number;
}

// ============================================================================
// API FUNCTIONS
// ============================================================================

export async function fetchHomeworkAssignments(
  classId?: string,
  status?: 'active' | 'closed'
): Promise<HomeworkAssignment[]> {
  const { data } = await backendApi.get<HomeworkAssignment[]>(
    '/institution/primary/homework',
    { params: { classId, status } }
  );
  return data;
}

export async function createHomeworkAssignment(
  input: Omit<HomeworkAssignment, 'id' | 'tenant_id' | 'created_at' | 'updated_at'>
): Promise<HomeworkAssignment> {
  const { data } = await backendApi.post<HomeworkAssignment>(
    '/institution/primary/homework',
    input
  );
  return data;
}

export async function fetchReadingLevels(
  classId?: string
): Promise<ReadingLevel[]> {
  const { data } = await backendApi.get<ReadingLevel[]>(
    '/institution/primary/reading-levels',
    { params: classId ? { classId } : undefined }
  );
  return data;
}

export async function recordReadingAssessment(
  input: Omit<ReadingLevel, 'id' | 'tenant_id' | 'created_at'>
): Promise<ReadingLevel> {
  // assessor_id is derived server-side from the JWT (reading_levels.assessed_by);
  // it is NOT in RecordReadingAssessmentDto, so sending it trips
  // forbidNonWhitelisted (400). Strip it; forward only whitelisted fields.
  const { assessor_id: _assessor_id, ...body } = input;
  const { data } = await backendApi.post<ReadingLevel>(
    '/institution/primary/reading-levels',
    body
  );
  return data;
}

export async function fetchStudentPrefects(
  _tenantId?: string,
  _academicYearId?: string
): Promise<StudentPrefect[]> {
  // No primary-prefects endpoint exists on the backend (verified: the only prefect routes
  // are secondary/prefect-board and secondary/prefect-duty-roster). Degrade honestly to an
  // empty roster so the Prefect System page renders its "No prefects found" empty state
  // instead of a 404. Wire to a real route once the backend implements
  // /institution/primary/prefects.
  return [];
}

export async function appointPrefect(
  _input: Omit<StudentPrefect, 'id' | 'tenant_id' | 'created_at'>
): Promise<StudentPrefect> {
  // No primary-prefects appoint endpoint exists on the backend. Fail loudly rather than
  // silently 404 so the appoint dialog surfaces an honest error (its onError toast) and
  // never reports a false success. Replace with the real POST once the backend route ships.
  throw new Error(
    'Primary prefect appointment is not available yet — the backend endpoint has not been implemented.'
  );
}

export async function fetchExamPrepModules(
  examType: ExamPrepModule['exam_type']
): Promise<ExamPrepModule[]> {
  const { data } = await backendApi.get<ExamPrepModule[]>(
    '/institution/primary/exam-prep',
    { params: { examType } }
  );
  return data;
}

export async function getPrimaryStats(): Promise<{
  activeHomework: number;
  activePrefects: number;
}> {
  const { data } = await backendApi.get<{
    activeHomework: number;
    activePrefects: number;
  }>('/institution/primary/stats');
  return data;
}

// KCPE Prep
export async function fetchKCPEPrepModules(
  _tenantId: string,
  subject?: KCPEPrepModule['subject']
): Promise<KCPEPrepModule[]> {
  const { data } = await backendApi.get<KCPEPrepModule[]>(
    '/institution/primary/kcpe-prep',
    { params: subject ? { subject } : undefined }
  );
  return data;
}

export async function fetchKCPEStudentProgress(
  _tenantId: string,
  studentId: string
): Promise<KCPEStudentProgress[]> {
  const { data } = await backendApi.get<KCPEStudentProgress[]>(
    '/institution/primary/kcpe-progress',
    { params: { student_id: studentId } }
  );
  return data;
}

export async function updateKCPEStudentProgress(
  _tenantId: string,
  studentId: string,
  moduleId: string,
  progress: { progress_percentage?: number; is_complete?: boolean }
): Promise<KCPEStudentProgress> {
  // Body-based PATCH on /institution/primary/kcpe-progress. The backend
  // UpdateKCPEProgressDto whitelists only {student_id, module_id,
  // progress_percentage, is_complete} under forbidNonWhitelisted, and keys the
  // upsert on body student_id/module_id (URL params are not read), so both ids
  // travel in the body.
  const { data } = await backendApi.patch<KCPEStudentProgress>(
    '/institution/primary/kcpe-progress',
    { student_id: studentId, module_id: moduleId, ...progress }
  );
  return data;
}

export async function getKCPEStats(
  _tenantId: string,
  studentId?: string
): Promise<KCPEStats> {
  // GET /institution/primary/kcpe-stats accepts an optional student_id and returns
  // {averageScore, modulesCompleted, totalModules, topSubject, weakestSubject};
  // map it into the KCPEStats shape the page consumes.
  const { data } = await backendApi.get<{
    averageScore: number;
    modulesCompleted: number;
    totalModules: number;
  }>('/institution/primary/kcpe-stats', {
    params: studentId ? { student_id: studentId } : undefined,
  });
  const completedModules = data.modulesCompleted ?? 0;
  const totalModules = data.totalModules ?? 0;
  return {
    totalModules,
    completedModules,
    averageScore: data.averageScore ?? 0,
    progressPercent:
      totalModules > 0 ? Math.round((completedModules / totalModules) * 100) : 0,
  };
}
