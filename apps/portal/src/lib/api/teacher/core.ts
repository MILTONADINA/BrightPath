/**
 * Teacher API — Core
 */

import { backendApi } from '../backendApi';

/**
 * Teacher API Service
 *
 * Handles all teacher-related dashboard operations.
 * All endpoints are authenticated via JWT - user context is derived from token.
 */



// ============================================================================
// TYPES
// ============================================================================

export interface GradeLevelInfo {
  name: string;
}

export interface ClassInfo {
  id: string;
  name: string;
  grade_levels?: GradeLevelInfo;
}

export interface SubjectInfo {
  id: string;
  name: string;
  code?: string;
}

export interface TeacherClass {
  id: string;
  class_id: string;
  subject_id: string;
  classes?: ClassInfo;
  subjects?: SubjectInfo;
  className?: string;
  subjectName?: string;
}

export interface TeacherTimetableEntry {
  id: string;
  day_of_week: string;
  start_time: string;
  end_time: string;
  room?: string;
  class_subjects?: {
    subjects?: { name: string };
    classes?: { name: string };
  };
  classes?: { name: string };
  class_sections?: { name: string };
  subjects?: { name: string };
}

export interface TeacherAssignment {
  id: string;
  title: string;
  description?: string;
  due_date?: string;
  status?: string;
  subject_id?: string;
  class_id?: string;
  classes?: { name: string };
  subjects?: { name: string };
}

export interface TeacherMaterial {
  id: string;
  title: string;
  description?: string;
  file_url?: string;
  file_type?: string;
  created_at?: string;
  subjects?: { name: string };
}

export interface TeacherStats {
  classCount: number;
  studentCount: number;
  pendingAssignments: number;
  upcomingClasses: number;
}

export interface LMSStats {
  assignments: number;
  pendingSubmissions: number;
  forumPosts: number;
  materials: number;
}

export interface StudentProfile {
  full_name: string;
}

export interface StudentInfo {
  id: string;
  profiles?: StudentProfile;
  admission_number?: string;
}

export interface ClassEnrollment {
  id: string;
  student_id: string;
  students?: StudentInfo;
}

export interface GradeRecord {
  id: string;
  student_id: string;
  subject_id: string;
  marks_obtained?: number;
  letter_grade?: string;
  term_id?: string;
  percentage?: number;
}

export interface Term {
  id: string;
  name: string;
  start_date: string;
  end_date: string;
  is_current?: boolean;
}

export interface StaffProfile {
  id: string;
  tenant_id: string;
  user_id: string;
  staff_number?: string;
  designation?: string;
  department?: string;
}

export interface AssignmentSubmission {
  id: string;
  student_id: string;
  assignment_id: string;
  submitted_at: string;
  status: string;
  score?: number;
  feedback?: string;
}

// ============================================================================
// TEACHER PROFILE & CLASSES
// ============================================================================

/**
 * Fetch the current teacher's staff record.
 * User context is derived from JWT token.
 */
export async function fetchStaffRecord(): Promise<StaffProfile> {
  const { data } = await backendApi.get<StaffProfile>('/teacher/profile');
  return data;
}

/**
 * Fetch teacher's assigned classes (timetable entries).
 */
export async function fetchTeacherClasses(): Promise<TeacherTimetableEntry[]> {
  const { data } = await backendApi.get<TeacherTimetableEntry[]>(
    '/teacher/classes'
  );
  return data;
}

/**
 * Fetch teacher's class-subject assignments.
 */
export async function fetchTeacherClassSubjects(): Promise<TeacherClass[]> {
  const { data } = await backendApi.get<TeacherClass[]>('/teacher/classes');
  return data;
}

/**
 * Fetch teacher's timetable for a specific date.
 * Defaults to today if no date provided.
 */
export async function fetchTeacherTodayTimetable(
  date?: string
): Promise<TeacherTimetableEntry[]> {
  const { data } = await backendApi.get<TeacherTimetableEntry[]>(
    '/teacher/timetable',
    { params: date ? { date } : undefined }
  );
  return data;
}

// ============================================================================
// TEACHER STATS
// ============================================================================

/**
 * Fetch teacher dashboard statistics.
 */
export async function fetchTeacherStats(): Promise<TeacherStats> {
  const { data } = await backendApi.get<TeacherStats>('/teacher/stats');
  return data;
}

/**
 * Fetch LMS dashboard statistics.
 */
export async function fetchLMSStats(): Promise<LMSStats> {
  const { data } = await backendApi.get<LMSStats>('/teacher/lms/stats');
  return data;
}

// ============================================================================
// ASSIGNMENTS & GRADES
// ============================================================================

/**
 * Fetch all assignments for the current teacher.
 */
export async function fetchTeacherAssignments(): Promise<TeacherAssignment[]> {
  const { data } = await backendApi.get<TeacherAssignment[]>(
    '/teacher/assignments'
  );
  return data;
}

/**
 * Fetch recent assignments with optional limit.
 */
export async function fetchRecentAssignments(
  limit = 5
): Promise<TeacherAssignment[]> {
  const { data } = await backendApi.get<TeacherAssignment[]>(
    '/teacher/assignments/recent',
    { params: { limit } }
  );
  return data;
}

/**
 * Fetch recent submissions with optional limit.
 */
export async function fetchRecentSubmissions(
  limit = 10
): Promise<AssignmentSubmission[]> {
  const { data } = await backendApi.get<AssignmentSubmission[]>(
    '/teacher/submissions/recent',
    { params: { limit } }
  );
  return data;
}

/**
 * Fetch student enrollments for a specific class.
 */
export async function fetchClassEnrollments(
  classId: string
): Promise<ClassEnrollment[]> {
  const { data } = await backendApi.get<ClassEnrollment[]>(
    `/teacher/classes/${classId}/enrollments`
  );
  return data;
}

/**
 * Fetch grades for a specific class and subject.
 */
export async function fetchClassGrades(
  classId: string,
  subjectId: string,
  termId?: string
): Promise<GradeRecord[]> {
  const { data } = await backendApi.get<GradeRecord[]>(
    `/teacher/classes/${classId}/subjects/${subjectId}/grades`,
    { params: termId ? { termId } : undefined }
  );
  return data;
}

/**
 * Fetch the current academic term.
 */
export async function fetchCurrentTerm(): Promise<Term | null> {
  const { data } = await backendApi.get<Term | null>('/teacher/term');
  return data;
}

// ============================================================================
// MATERIALS
// ============================================================================

/**
 * Fetch all course materials for the current teacher.
 */
export async function fetchTeacherMaterials(): Promise<TeacherMaterial[]> {
  const { data } = await backendApi.get<TeacherMaterial[]>('/teacher/materials');
  return data;
}

// ============================================================================
// TEACHER STUDENTS & MESSAGES
// ============================================================================

export interface TeacherStudent {
  id: string;
  first_name: string;
  last_name: string;
  admission_number?: string;
  class_name?: string;
}

export interface TeacherMessage {
  id: string;
  sender_id: string;
  recipient_id: string;
  subject: string;
  body: string;
  sent_at: string;
  read_at?: string;
}

/**
 * Fetch students for the current teacher's classes.
 */
export async function fetchTeacherStudents(): Promise<TeacherStudent[]> {
  const { data } = await backendApi.get<TeacherStudent[]>('/teacher/students');
  return data;
}

/**
 * Fetch messages for the current teacher.
 */
export async function fetchTeacherMessages(limit = 20): Promise<TeacherMessage[]> {
  const { data } = await backendApi.get<TeacherMessage[]>('/teacher/messages', {
    params: { limit },
  });
  return data;
}

