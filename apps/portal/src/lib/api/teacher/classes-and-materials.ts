/**
 * Teacher API — Classes And Materials
 */

import { backendApi } from '../backendApi';
import type { TeacherClass, TeacherMaterial, Term } from './core';

// --- HOMEWORK ASSIGNMENTS ---

export interface HomeworkAssignment {
  id: string;
  tenant_id: string;
  class_id: string;
  subject_id: string;
  title: string;
  description?: string;
  due_date?: string;
  created_by: string;
  created_at: string;
}

export async function fetchHomeworkAssignments(tenantId: string, classId?: string): Promise<HomeworkAssignment[]> {
  const { data } = await backendApi.get<HomeworkAssignment[]>('/teacher/homework', {
    params: { classId },
  });
  return data;
}

export async function createHomeworkAssignment(homework: Omit<HomeworkAssignment, 'id' | 'tenant_id' | 'created_at' | 'created_by'>): Promise<HomeworkAssignment> {
  const { data } = await backendApi.post<HomeworkAssignment>('/teacher/homework', homework);
  return data;
}

// ============================================================================
// TIMETABLE & CLASSES EXTENDED
// ============================================================================

export interface TeacherClassFromTimetable {
  id: string;
  class_id: string;
  class_name: string;
  name?: string; // dialog consumers read cls.name
  subject_name?: string;
  grade_level?: string;
}

interface TeacherClassRow {
  class_section_id?: string;
  class_sections?: {
    id: string;
    name: string;
    grade_levels?: { name?: string } | null;
  } | null;
  subjects?: { name?: string } | null;
}

// R99: the old GET /teacher/classes/timetable 404s (no such route). Derive the
// teacher's distinct classes from the live GET /teacher/classes (timetable_entries
// distinct on class_section+subject) and de-dupe by class section so the
// assessment class-selector populates. Shape satisfies both the
// TeacherClassFromTimetable type and the dialog's ClassSection (id + name).
export async function fetchTeacherClassesFromTimetable(_staffId: string, _tenantId: string): Promise<TeacherClassFromTimetable[]> {
  const { data } = await backendApi.get<TeacherClassRow[]>('/teacher/classes');
  const seen = new Set<string>();
  const out: TeacherClassFromTimetable[] = [];
  for (const row of data || []) {
    const cs = row.class_sections;
    if (!cs?.id || seen.has(cs.id)) continue;
    seen.add(cs.id);
    out.push({
      id: cs.id,
      class_id: cs.id,
      class_name: cs.name,
      name: cs.name,
      grade_level: cs.grade_levels?.name,
      subject_name: row.subjects?.name,
    });
  }
  return out;
}

export async function fetchStudentCountForClasses(classIds: string[]): Promise<Record<string, number>> {
  const { data } = await backendApi.post<Record<string, number>>('/teacher/classes/student-count', { classIds });
  return data;
}

// --- MY CLASSES EXTENDED ---

export interface TeacherClassWithDetails extends TeacherClass {
  student_count?: number;
  grade_level_name?: string;
}

export interface ClassRosterStudent {
  id: string;
  student_id: string;
  first_name: string;
  last_name: string;
  admission_number?: string;
}

export async function fetchTeacherClassesWithDetails(_userId: string, _tenantId: string): Promise<TeacherClassWithDetails[]> {
  const { data } = await backendApi.get<TeacherClassWithDetails[]>('/teacher/my-classes');
  return data;
}

export async function fetchClassRoster(_classId: string, _tenantId: string): Promise<ClassRosterStudent[]> {
  const { data } = await backendApi.get<ClassRosterStudent[]>(`/teacher/classes/${_classId}/roster`);
  return data;
}

// ============================================================================
// MATERIALS EXTENDED
// ============================================================================

export interface TeacherCourse {
  id: string;
  name: string;
  subject_id: string;
}

export interface TeacherMaterialItem extends TeacherMaterial {
  course_id?: string;
  course_name?: string;
}

export async function fetchTeacherSubjectsFromTimetable(_userId: string, _tenantId: string): Promise<TeacherCourse[]> {
  const { data } = await backendApi.get<TeacherCourse[]>('/teacher/subjects');
  return data;
}

export async function fetchTeacherMaterialsWithCourses(_userId: string, _tenantId: string): Promise<TeacherMaterialItem[]> {
  const { data } = await backendApi.get<TeacherMaterialItem[]>('/teacher/materials/with-courses');
  return data;
}

export interface DeleteMaterialParams {
  materialId: string;
  tenantId?: string;
}

export interface UploadMaterialParams {
  file: File;
  title: string;
  description?: string;
  courseId?: string;
}

export interface UploadMaterialResult {
  id: string;
  url: string;
}

export async function deleteCourseMaterial(params: DeleteMaterialParams): Promise<void> {
  await backendApi.delete(`/course-materials/${params.materialId}`);
}

export async function uploadCourseMaterial(params: UploadMaterialParams): Promise<UploadMaterialResult> {
  const formData = new FormData();
  formData.append('file', params.file);
  formData.append('title', params.title);
  if (params.description) formData.append('description', params.description);
  if (params.courseId) formData.append('courseId', params.courseId);
  const { data } = await backendApi.post<UploadMaterialResult>('/teacher/materials/upload', formData);
  return data;
}

// ============================================================================
// LMS DASHBOARD
// ============================================================================

export interface LMSDashboardStats {
  assignments: number;
  pending_submissions: number;
  forum_posts: number;
  materials: number;
}

export interface LMSAssignment {
  id: string;
  title: string;
  due_date?: string;
  submission_count?: number;
}

export interface LMSForumActivity {
  id: string;
  topic: string;
  replies: number;
  last_activity?: string;
}

export async function fetchLMSDashboardStats(_userId: string, _tenantId: string): Promise<LMSDashboardStats> {
  const { data } = await backendApi.get<LMSDashboardStats>('/teacher/lms/dashboard');
  return data;
}

export async function fetchLMSRecentAssignments(_userId: string, _tenantId: string, limit = 5): Promise<LMSAssignment[]> {
  const { data } = await backendApi.get<LMSAssignment[]>('/teacher/lms/assignments/recent', { params: { limit } });
  return data;
}

export async function fetchLMSForumActivity(_userId: string, _tenantId: string, limit = 5): Promise<LMSForumActivity[]> {
  const { data } = await backendApi.get<LMSForumActivity[]>('/teacher/lms/forum/recent', { params: { limit } });
  return data;
}

// ============================================================================
// TEACHER ANALYTICS
// ============================================================================

export interface TeacherClassSubjectCombo {
  class_id: string;
  class_name: string;
  subject_id: string;
  subject_name: string;
}

export interface ClassPerformanceData {
  class_id: string;
  average_score: number;
  pass_rate: number;
}

export interface TeacherAssignmentStats {
  total: number;
  graded: number;
  pending: number;
}

export async function fetchTeacherClassSubjectCombos(_userId: string): Promise<TeacherClassSubjectCombo[]> {
  const { data } = await backendApi.get<TeacherClassSubjectCombo[]>('/teacher/analytics/classes');
  return data;
}

export async function fetchTeacherClassPerformance(
  _userId: string,
  _tenantId: string,
  _classes: TeacherClassSubjectCombo[]
): Promise<ClassPerformanceData[]> {
  const { data } = await backendApi.get<ClassPerformanceData[]>('/teacher/analytics/performance');
  return data;
}

export async function fetchTeacherAssignmentStats(_userId: string, _tenantId: string): Promise<TeacherAssignmentStats> {
  const { data } = await backendApi.get<TeacherAssignmentStats>('/teacher/analytics/assignment-stats');
  return data;
}

// ============================================================================
// TEACHER ASSESSMENTS
// ============================================================================

export interface TeacherClassesAndSubjects {
  classes: { id: string; name: string }[];
  subjects: { id: string; name: string }[];
}

export interface TeacherAssessmentItem {
  id: string;
  title: string;
  type: string;
  date?: string;
  class_name?: string;
  subject_name?: string;
}

export interface CreateAssessmentParams {
  title: string;
  type: string;
  class_id: string;
  subject_id: string;
  date?: string;
  max_marks?: number;
}

export async function fetchTeacherClassesAndSubjects(_userId: string, _tenantId: string): Promise<TeacherClassesAndSubjects> {
  const { data } = await backendApi.get<TeacherClassesAndSubjects>('/teacher/classes-subjects');
  return data;
}

export async function fetchCurrentTermBySchool(_schoolId: string): Promise<Term | null> {
  const { data } = await backendApi.get<Term | null>('/academic/current-term');
  return data;
}

export async function fetchTeacherAssessmentsList(_userId: string, _tenantId: string): Promise<TeacherAssessmentItem[]> {
  const { data } = await backendApi.get<TeacherAssessmentItem[]>('/teacher/assessments');
  return data;
}

export async function createTeacherAssessment(params: CreateAssessmentParams): Promise<TeacherAssessmentItem> {
  const { data } = await backendApi.post<TeacherAssessmentItem>('/teacher/assessments', params);
  return data;
}

export async function deleteTeacherAssessment(assessmentId: string): Promise<void> {
  await backendApi.delete(`/teacher/assessments/${assessmentId}`);
}
