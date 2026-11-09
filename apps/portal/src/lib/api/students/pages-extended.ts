/**
 * Students API — Extended Pages (Library, Materials, Activity Log, Parents, Transcript)
 */

import { backendApi } from '../backendApi';
import { fetchStudentRecordPage } from './record-pages';
import { prodConsole } from '@/lib/production-logger';
import type { ActivityItem } from './core';

// ============================================================================
// STUDENT LIBRARY PAGE
// ============================================================================

/**
 * Fetch student ID by user ID for library
 */
export async function fetchStudentIdByUserIdForLibrary(
  userId: string
): Promise<{ id: string } | null> {
  const { data } = await backendApi.get<{ id: string } | null>(`/students/by-profile/${userId}/id`);
  return data;
}

/**
 * Fetch borrowed books with details
 */
export async function fetchBorrowedBooksWithDetails(studentId: string, _tenantId?: string) {
  // Realigned to the canonical borrowings list endpoint (GET /library/borrowings)
  // filtered by borrowerId; response already joins library_books for detail.
  const { data } = await backendApi.get('/library/borrowings', {
    params: { borrowerId: studentId },
  });
  return data;
}

// ============================================================================
// STUDENT MATERIALS PAGE
// ============================================================================

/**
 * Fetch student with enrollments for materials page
 */
export async function fetchStudentWithEnrollmentsForMaterials(profileId: string) {
  const { data } = await backendApi.get(`/students/by-profile/${profileId}/with-enrollments`);
  return data;
}

/**
 * Fetch enrolled subjects from timetable
 */
export async function fetchEnrolledSubjectsFromTimetable(classIds: string[]) {
  if (classIds.length === 0) return [];
  const responses = await Promise.all(
    classIds.map((classId) =>
      backendApi.get<Array<{ id: string }>>(`/classes/${classId}/subjects`),
    ),
  );
  const byId = new Map<string, { id: string }>();
  for (const response of responses) {
    for (const subject of response.data) byId.set(subject.id, subject);
  }
  return [...byId.values()];
}

/** One page of GET /academic/materials/by-courses (INV-TRUTH-004: check meta.hasMore). */
export interface CourseMaterialsPage<T = unknown> {
  data: T[];
  meta: { total: number; limit: number; hasMore: boolean; nextCursor: string | null };
}

/**
 * Fetch one page of course materials for student. Callers must follow
 * meta.nextCursor until meta.hasMore is false before treating the list as complete.
 */
export async function fetchCourseMaterialsForStudent(
  courseIds: string[],
  _tenantId?: string,
  after?: string,
): Promise<CourseMaterialsPage> {
  const { data } = await backendApi.get<CourseMaterialsPage>('/academic/materials/by-courses', {
    params: { courseIds: courseIds.join(','), ...(after ? { after } : {}) },
  });
  return data;
}

// ============================================================================
// STUDENT ACTIVITY LOG
// ============================================================================

/**
 * Fetch student activity log (aggregated from multiple sources)
 * Backend-first: Uses /students/:id/activities endpoint
 */
export async function fetchStudentActivities(studentId: string): Promise<ActivityItem[]> {
  try {
    const { data } = await backendApi.get<ActivityItem[]>(`/students/${studentId}/activities`);
    return data;
  } catch (error) {
    prodConsole.error("Error in fetchStudentActivities:", error);
    return [];
  }
}

// ============================================
// Legacy Adapter Functions (Parents)
// ============================================

export interface ParentInfo {
  id: string;
  full_name: string;
  email?: string;
  phone?: string;
  [key: string]: unknown;
}

/**
 * Backend-first: Get parents for a class
 */
export async function fetchClassParents(classId: string): Promise<ParentInfo[]> {
  if (!classId) return [];
  const { data } = await backendApi.get<ParentInfo[]>(`/teacher/classes/${classId}/parents`);
  return data;
}

/**
 * Backend-first: Get all parents for a school
 */
export async function fetchAllParents(schoolId: string): Promise<ParentInfo[]> {
  if (!schoolId) return [];
  const { data } = await backendApi.get<ParentInfo[]>(`/organization/schools/${schoolId}/parents`);
  return data;
}

// ============================================================================
// Transcript
// ============================================================================

export async function fetchStudentTranscriptInfo(studentId: string): Promise<{
  name: string;
  admissionNumber: string;
  class: string;
  stream: string;
} | null> {
  try {
    const { data } = await backendApi.get(`/students/${studentId}/transcript-info`);
    return data;
  } catch {
    return null;
  }
}

export async function fetchStudentTranscriptHistory(studentId: string, cursor?: string) {
  return fetchStudentRecordPage<unknown>(`/students/${studentId}/transcript-history`, cursor);
}
