/**
 * Student dashboard hooks
 */

import { useQuery } from '@tanstack/react-query';
import {
  fetchStudentProfile,
  fetchStudentCoursesCount,
  fetchStudentRecentGrades,
  fetchStudentAllGrades,
  fetchStudentFees,
  fetchStudentPayments,
  fetchStudentFeeSummary as fetchFeeSummaryAPI,
  fetchStudentAttendance,
  fetchStudentAttendanceSummary,
  fetchStudentMaterials,
  fetchLibraryBooks,
  fetchStudentBookLoans,
  fetchStudentAnnouncements as fetchAnnouncementsAPI,
  fetchStudentTimetableSlots,
  type StudentProfile,
  type StudentGrade,
  type StudentFee,
  type StudentPayment,
  type AttendanceRecord,
  type LearningMaterial,
  type LibraryBook,
  type BookLoan,
  type StudentAnnouncement,
} from '@/lib/api/students';

// Re-export types
export type { StudentProfile, StudentGrade, StudentFee, StudentPayment, AttendanceRecord, LearningMaterial, LibraryBook, BookLoan, StudentAnnouncement };

export function useStudentProfile(profileId: string | undefined) {
  return useQuery({
    queryKey: ['student-profile', profileId],
    queryFn: () => fetchStudentProfile(profileId!),
    enabled: !!profileId,
  });
}

export function useStudentCoursesCount(studentId: string | undefined, tenantId: string | undefined) {
  return useQuery({
    queryKey: ['student-courses', studentId, tenantId],
    queryFn: () => fetchStudentCoursesCount(studentId!, tenantId!),
    enabled: !!studentId && !!tenantId,
  });
}

export function useStudentRecentGrades(studentId: string | undefined, limit = 5) {
  return useQuery({
    queryKey: ['student-recent-grades', studentId, limit],
    queryFn: () => fetchStudentRecentGrades(studentId!, limit),
    enabled: !!studentId,
  });
}

export function useStudentAllGrades(studentId: string | undefined) {
  return useQuery({
    queryKey: ['student-all-grades', studentId],
    queryFn: () => fetchStudentAllGrades(studentId!),
    enabled: !!studentId,
  });
}

export function useStudentFees(studentId: string | undefined) {
  return useQuery({
    queryKey: ['student-fees', studentId],
    queryFn: () => fetchStudentFees(studentId!),
    enabled: !!studentId,
  });
}

export function useStudentPayments(studentId: string | undefined) {
  return useQuery({
    queryKey: ['student-payments', studentId],
    queryFn: () => fetchStudentPayments(studentId!),
    enabled: !!studentId,
  });
}

export function useStudentFeeSummaryDashboard(studentId: string | undefined) {
  return useQuery({
    queryKey: ['student-fee-summary', studentId],
    queryFn: () => fetchFeeSummaryAPI(studentId!),
    enabled: !!studentId,
  });
}

export function useStudentAttendanceRecords(studentId: string | undefined, fromDate?: string, toDate?: string) {
  return useQuery({
    queryKey: ['student-attendance', studentId, fromDate, toDate],
    queryFn: () => fetchStudentAttendance(studentId!, fromDate, toDate),
    enabled: !!studentId,
  });
}

export function useStudentAttendanceSummaryDashboard(studentId: string | undefined) {
  return useQuery({
    queryKey: ['student-attendance-summary', studentId],
    queryFn: () => fetchStudentAttendanceSummary(studentId!),
    enabled: !!studentId,
  });
}

export function useStudentMaterials(classId: string | undefined) {
  return useQuery({
    queryKey: ['student-materials', classId],
    queryFn: () => fetchStudentMaterials(classId!),
    enabled: !!classId,
  });
}

export function useLibraryBooks(tenantId: string | undefined, search?: string) {
  return useQuery({
    queryKey: ['library-books', tenantId, search],
    queryFn: () => fetchLibraryBooks(tenantId!, search),
    enabled: !!tenantId,
  });
}

export function useStudentBookLoans(studentId: string | undefined) {
  return useQuery({
    queryKey: ['student-book-loans', studentId],
    queryFn: () => fetchStudentBookLoans(studentId!),
    enabled: !!studentId,
  });
}

export function useStudentAnnouncementsDashboard(tenantId: string | undefined, classId?: string) {
  return useQuery({
    queryKey: ['student-announcements', tenantId, classId],
    queryFn: () => fetchAnnouncementsAPI(tenantId!, classId),
    enabled: !!tenantId,
  });
}

export function useStudentTimetableSlots(classId: string | undefined) {
  return useQuery({
    queryKey: ['student-timetable', classId],
    queryFn: () => fetchStudentTimetableSlots(classId!),
    enabled: !!classId,
  });
}
