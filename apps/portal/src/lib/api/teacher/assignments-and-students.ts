/**
 * Teacher API — Assignments, Grades, Materials, Students, Messages
 */

import { backendApi } from '../backendApi';
import type {
  TeacherAssignment,
  AssignmentSubmission,
  ClassEnrollment,
  GradeRecord,
  Term,
  TeacherMaterial,
} from './core';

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
