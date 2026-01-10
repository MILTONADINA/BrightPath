/**
 * useStudents - Parent-facing student hooks
 * Re-exports and extends queries/useStudents with parent-specific hooks
 */

import { useQuery } from '@tanstack/react-query';
import { useAuth } from '@/contexts/AuthContext';
import { fetchChildrenForParent } from '@/lib/api/students';
import { supabase } from "@/integrations/supabase/client";

// Re-export everything from queries/useStudents
export * from './queries/useStudents';
// Re-export specific hooks from queries/useStudentServices (avoid conflict with useStudents)
export { 
  useStudentStats, 
  useUpdateStudentStatus,
  useCreateStudent,
  useUpdateStudent,
  useDeleteStudent,
  useBulkImportStudents 
} from './queries/useStudentServices';

/**
 * Hook for fetching all children linked to a parent
 */
export function useChildrenForParent(parentProfileId: string) {
  const { profile } = useAuth();

  return useQuery({
    queryKey: ['parent-children', parentProfileId],
    queryFn: async () => {
      if (!parentProfileId || !profile?.tenant_id) return [];
      return fetchChildrenForParent(parentProfileId);
    },
    enabled: !!parentProfileId && !!profile?.tenant_id,
    staleTime: 5 * 60 * 1000,
  });
}

// ============================================================================
// STUDENT DASHBOARD HOOKS
// ============================================================================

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

// ============================================================================
// EXTENDED HOOKS - STUDENT HOME PAGE
// ============================================================================

import {
  fetchStudentProfileWithEnrollments,
  fetchStudentCoursesCountByClass,
  fetchRecentGradesWithAssessments,
  type StudentWithEnrollments,
  type StudentGradeWithAssessment,
} from '@/lib/api/students';

export type { StudentWithEnrollments, StudentGradeWithAssessment };

/**
 * Hook for fetching student profile with enrollments
 * Used by StudentHome for class/grade level display
 */
export function useStudentProfileWithEnrollments(profileId: string | undefined) {
  return useQuery({
    queryKey: ['student-profile-enrollments', profileId],
    queryFn: () => fetchStudentProfileWithEnrollments(profileId!),
    enabled: !!profileId,
  });
}

/**
 * Hook for fetching courses count by class
 * Used by StudentHome for subject count display
 */
export function useStudentCoursesCountByClass(classId: string | undefined) {
  return useQuery({
    queryKey: ['student-courses-by-class', classId],
    queryFn: () => fetchStudentCoursesCountByClass(classId!),
    enabled: !!classId,
  });
}

/**
 * Hook for fetching recent grades with assessment details
 * Used by StudentHome for grades display with assessment info
 */
export function useRecentGradesWithAssessments(studentId: string | undefined, limit = 5) {
  return useQuery({
    queryKey: ['student-grades-with-assessments', studentId, limit],
    queryFn: () => fetchRecentGradesWithAssessments(studentId!, limit),
    enabled: !!studentId,
  });
}

// ============================================================================
// STUDENT GRADES PAGE
// ============================================================================

import {
  fetchStudentIdByProfile,
  fetchTermsForStudent,
  fetchStudentGradesWithDetails,
  type GradeWithFullDetails,
} from '@/lib/api/students';

export type { GradeWithFullDetails };

/**
 * Hook for fetching student ID by profile
 */
export function useStudentIdByProfile(profileId: string | undefined) {
  return useQuery({
    queryKey: ['student-id-by-profile', profileId],
    queryFn: () => fetchStudentIdByProfile(profileId!),
    enabled: !!profileId,
  });
}

/**
 * Hook for fetching terms
 */
export function useTermsForStudent(tenantId: string | undefined) {
  return useQuery({
    queryKey: ['terms-for-student', tenantId],
    queryFn: () => fetchTermsForStudent(tenantId!),
    enabled: !!tenantId,
  });
}

/**
 * Hook for fetching grades with term filter
 */
export function useStudentGradesWithDetails(studentId: string | undefined, termId?: string) {
  return useQuery({
    queryKey: ['student-grades-details', studentId, termId],
    queryFn: () => fetchStudentGradesWithDetails(studentId!, termId),
    enabled: !!studentId,
  });
}

// ============================================================================
// STUDENT FEES PAGE
// ============================================================================

import {
  fetchStudentInvoices,
  fetchPaymentsForInvoices,
  type StudentInvoice,
  type StudentPayment,
} from '@/lib/api/students';

export type { StudentInvoice, StudentPayment };

export function useStudentInvoices(studentId: string | undefined, tenantId: string | undefined) {
  return useQuery({
    queryKey: ['student-invoices', studentId, tenantId],
    queryFn: () => fetchStudentInvoices(studentId!, tenantId!),
    enabled: !!studentId && !!tenantId,
  });
}

export function usePaymentsForInvoices(invoiceIds: string[] | undefined, tenantId: string | undefined) {
  return useQuery({
    queryKey: ['student-payments-for-invoices', invoiceIds, tenantId],
    queryFn: () => fetchPaymentsForInvoices(invoiceIds!, tenantId!),
    enabled: !!invoiceIds && invoiceIds.length > 0 && !!tenantId,
  });
}

// ============================================================================
// REMAINING STUDENT PAGES - BATCH HOOKS
// ============================================================================

import {
  fetchStudentAttendanceRecords,
  fetchStudentTimetableByClass,
  fetchStudentAnnouncementsWithFilters,
  fetchStudentAssignmentsWithStatus,
  fetchAssignmentDetail,
  fetchLibraryBooksForStudent,
  fetchStudentBookLoansDetailed,
  fetchStudentLearningMaterials,
} from '@/lib/api/students';

// Note: There is also a simpler useStudentAttendanceRecords hook above (line 141) that doesn't require tenantId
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

import {
  fetchStudentSchoolAnnouncements,
  fetchStudentMessages,
  type StudentMessage,
} from '@/lib/api/students';

export type { StudentMessage };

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

import {
  fetchStudentIdByUserIdForLibrary,
  fetchBorrowedBooksWithDetails,
} from '@/lib/api/students';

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

import {
  fetchStudentWithEnrollmentsForMaterials,
  fetchEnrolledSubjectsFromTimetable,
  fetchCourseMaterialsForStudent,
} from '@/lib/api/students';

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

export function useCourseMaterialsForStudent(courseIds: string[] | undefined, tenantId: string | undefined) {
  return useQuery({
    queryKey: ['student-course-materials', courseIds, tenantId],
    queryFn: () => fetchCourseMaterialsForStudent(courseIds!, tenantId!),
    enabled: !!courseIds && courseIds.length > 0 && !!tenantId,
  });
}

// CSV EXPORT HOOKS
export interface StudentExport {
  full_name: string | null;
  email: string | null;
  phone: string | null;
  date_of_birth: string | null;
  gender: string | null;
  admission_number: string;
  admission_date: string | null;
  status: string;
  guardian_name: string | null;
  guardian_phone: string | null;
  guardian_email: string | null;
  guardian_relationship: string | null;
  medical_info: string | null;
}

export interface StaffExport {
  full_name: string | null;
  email: string | null;
  phone: string | null;
  employee_number: string;
  hire_date: string | null;
  role: string;
}

export function useExportStudents(schoolId: string | undefined, enabled = true) {
  return useQuery<StudentExport[]>({
    queryKey: ['export-students', schoolId],
    queryFn: async (): Promise<StudentExport[]> => {
      const { data, error } = await supabase
        .from('students')
        .select(`
          admission_number,
          admission_date,
          status,
          guardian_name,
          guardian_phone,
          guardian_email,
          guardian_relationship,
          medical_info,
          profiles!inner (
            full_name,
            email,
            phone,
            date_of_birth,
            gender
          )
        `)
        .eq('profiles.school_id', schoolId);

      if (error) throw error;

      return (data || []).map((s: unknown) => ({
        full_name: (s as { profiles?: { full_name?: string } }).profiles?.full_name || null,
        email: (s as { profiles?: { email?: string } }).profiles?.email || null,
        phone: (s as { profiles?: { phone?: string } }).profiles?.phone || null,
        date_of_birth: (s as { profiles?: { date_of_birth?: string } }).profiles?.date_of_birth || null,
        gender: (s as { profiles?: { gender?: string } }).profiles?.gender || null,
        admission_number: (s as { admission_number: string }).admission_number,
        admission_date: (s as { admission_date?: string }).admission_date || null,
        status: (s as { status: string }).status,
        guardian_name: (s as { guardian_name?: string }).guardian_name || null,
        guardian_phone: (s as { guardian_phone?: string }).guardian_phone || null,
        guardian_email: (s as { guardian_email?: string }).guardian_email || null,
        guardian_relationship: (s as { guardian_relationship?: string }).guardian_relationship || null,
        medical_info: (s as { medical_info?: string }).medical_info || null,
      }));
    },
    enabled: !!schoolId && enabled,
  });
}

export function useExportStaff(schoolId: string | undefined, enabled = true) {
  return useQuery<StaffExport[]>({
    queryKey: ['export-staff', schoolId],
    queryFn: async (): Promise<StaffExport[]> => {
      const { data, error } = await supabase
        .from('staff')
        .select(`
          employee_number,
          hire_date,
          profiles!inner (
            full_name,
            email,
            phone
          ),
          user_roles!inner (
            role
          )
        `)
        .eq('profiles.school_id', schoolId);

      if (error) throw error;

      return (data || []).map((s: unknown) => ({
        full_name: (s as { profiles?: { full_name?: string } }).profiles?.full_name || null,
        email: (s as { profiles?: { email?: string } }).profiles?.email || null,
        phone: (s as { profiles?: { phone?: string } }).profiles?.phone || null,
        employee_number: (s as { employee_number: string }).employee_number,
        hire_date: (s as { hire_date?: string }).hire_date || null,
        role: (s as { user_roles?: Array<{ role?: string }> }).user_roles?.[0]?.role || 'N/A',
      }));
    },
    enabled: !!schoolId && enabled,
  });
}
