/**
 * Hooks for remaining student pages: attendance, timetable, announcements,
 * assignments, library, materials, messages, activity log
 */

import { useQuery, useInfiniteQuery } from '@tanstack/react-query';
import {
  fetchStudentAttendanceRecords,
  fetchStudentTimetableByClass,
  fetchStudentAnnouncementsWithFilters,
  fetchStudentAssignmentsWithStatus,
  fetchAssignmentDetail,
  fetchLibraryBooksForStudent,
  fetchStudentBookLoansDetailed,
  fetchStudentLearningMaterials,
  fetchStudentSchoolAnnouncements,
  fetchStudentMessages,
  fetchStudentIdByUserIdForLibrary,
  fetchBorrowedBooksWithDetails,
  fetchStudentWithEnrollmentsForMaterials,
  fetchEnrolledSubjectsFromTimetable,
  fetchCourseMaterialsForStudent,
  fetchStudentActivities,
  type StudentMessage,
  type ActivityItem,
} from '@/lib/api/students';

export type { StudentMessage, ActivityItem };

// ============================================================================
// REMAINING STUDENT PAGES - BATCH HOOKS
// ============================================================================

// Note: There is also a simpler useStudentAttendanceRecords hook in dashboard.ts that doesn't require tenantId
export function useStudentAttendanceRecordsDetailed(
  studentId: string | undefined,
  tenantId: string | undefined,
  fromDate: string | undefined,
  toDate: string | undefined
) {
  return useQuery({
    queryKey: ['student-attendance-records', studentId, tenantId, fromDate, toDate],
    queryFn: () => fetchStudentAttendanceRecords(studentId!, tenantId!, fromDate!, toDate!),
    enabled: !!studentId && !!tenantId && !!fromDate && !!toDate,
  });
}

export function useStudentTimetableByClass(classId: string | undefined) {
  return useQuery({
    queryKey: ['student-timetable-class', classId],
    queryFn: () => fetchStudentTimetableByClass(classId!),
    enabled: !!classId,
  });
}

export function useStudentAnnouncementsWithFilters(tenantId: string | undefined, options?: { classId?: string; limit?: number }) {
  return useQuery({
    queryKey: ['student-announcements-filtered', tenantId, options],
    queryFn: () => fetchStudentAnnouncementsWithFilters(tenantId!, options),
    enabled: !!tenantId,
  });
}

export function useStudentAssignmentsWithStatus(studentId: string | undefined, classId: string | undefined) {
  return useQuery({
    queryKey: ['student-assignments-status', studentId, classId],
    queryFn: () => fetchStudentAssignmentsWithStatus(studentId!, classId!),
    enabled: !!studentId && !!classId,
  });
}

export function useAssignmentDetail(assignmentId: string | undefined) {
  return useQuery({
    queryKey: ['assignment-detail', assignmentId],
    queryFn: () => fetchAssignmentDetail(assignmentId!),
    enabled: !!assignmentId,
  });
}

export function useLibraryBooksForStudent(tenantId: string | undefined, search?: string) {
  return useQuery({
    queryKey: ['library-books-student', tenantId, search],
    queryFn: () => fetchLibraryBooksForStudent(tenantId!, search),
    enabled: !!tenantId,
  });
}

export function useStudentBookLoansDetailed(studentId: string | undefined) {
  return useQuery({
    queryKey: ['student-book-loans-detailed', studentId],
    queryFn: () => fetchStudentBookLoansDetailed(studentId!),
    enabled: !!studentId,
  });
}

export function useStudentLearningMaterials(classId: string | undefined) {
  return useQuery({
    queryKey: ['student-learning-materials', classId],
    queryFn: () => fetchStudentLearningMaterials(classId!),
    enabled: !!classId,
  });
}

// ============================================================================
// STUDENT COMMUNICATIONS/ANNOUNCEMENTS PAGE
// ============================================================================

export function useStudentSchoolAnnouncements(tenantId: string | undefined, limit = 50) {
  return useQuery({
    queryKey: ['student-school-announcements', tenantId, limit],
    queryFn: () => fetchStudentSchoolAnnouncements(tenantId!, limit),
    enabled: !!tenantId,
  });
}

export function useStudentMessagesInbox(profileId: string | undefined, tenantId: string | undefined, limit = 50) {
  return useQuery({
    queryKey: ['student-messages', profileId, tenantId, limit],
    queryFn: () => fetchStudentMessages(profileId!, tenantId!, limit),
    enabled: !!profileId && !!tenantId,
  });
}

// ============================================================================
// STUDENT LIBRARY PAGE
// ============================================================================

export function useStudentIdByUserIdForLibrary(userId: string | undefined) {
  return useQuery({
    queryKey: ['student-id-library', userId],
    queryFn: () => fetchStudentIdByUserIdForLibrary(userId!),
    enabled: !!userId,
  });
}

export function useBorrowedBooksWithDetails(studentId: string | undefined, tenantId: string | undefined) {
  return useQuery({
    queryKey: ['student-borrowed-books', studentId, tenantId],
    queryFn: () => fetchBorrowedBooksWithDetails(studentId!, tenantId!),
    enabled: !!studentId && !!tenantId,
  });
}

// ============================================================================
// STUDENT MATERIALS PAGE
// ============================================================================

export function useStudentWithEnrollmentsForMaterials(profileId: string | undefined) {
  return useQuery({
    queryKey: ['student-enrollments-materials', profileId],
    queryFn: () => fetchStudentWithEnrollmentsForMaterials(profileId!),
    enabled: !!profileId,
  });
}

export function useEnrolledSubjectsFromTimetable(classIds: string[] | undefined) {
  return useQuery({
    queryKey: ['enrolled-subjects-timetable', classIds],
    queryFn: () => fetchEnrolledSubjectsFromTimetable(classIds!),
    enabled: !!classIds && classIds.length > 0,
  });
}

/**
 * Pages through by-courses. `data` is the materials loaded so far; while
 * `hasNextPage` is true the list is partial and fetchNextPage() must be shown
 * to the user (never render it as complete).
 */
export function useCourseMaterialsForStudent(courseIds: string[] | undefined, tenantId: string | undefined) {
  return useInfiniteQuery({
    queryKey: ['student-course-materials', courseIds, tenantId],
    queryFn: ({ pageParam }) => fetchCourseMaterialsForStudent(courseIds!, tenantId!, pageParam),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last) => (last.meta.hasMore ? (last.meta.nextCursor ?? undefined) : undefined),
    select: (result) => result.pages.flatMap((page) => page.data),
    enabled: !!courseIds && courseIds.length > 0 && !!tenantId,
  });
}

// ============================================================================
// STUDENT ACTIVITY LOG
// ============================================================================

export function useStudentActivities(studentId: string | undefined) {
  return useQuery({
    queryKey: ['student-activities', studentId],
    queryFn: () => fetchStudentActivities(studentId!),
    enabled: !!studentId,
  });
}
