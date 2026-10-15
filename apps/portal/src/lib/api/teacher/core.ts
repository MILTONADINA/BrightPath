/**
 * Teacher API — Core (Types, Profile, Classes, Stats)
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
  studentCount?: number;
  // Index signature for downstream consumers that merge extra fields
  [key: string]: unknown;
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
