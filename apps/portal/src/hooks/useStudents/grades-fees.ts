/**
 * Student home, grades page, and fees page hooks
 */

import { useQuery } from '@tanstack/react-query';
import {
  fetchStudentProfileWithEnrollments,
  fetchStudentCoursesCountByClass,
  fetchRecentGradesWithAssessments,
  fetchStudentIdByProfile,
  fetchTermsForStudent,
  fetchStudentGradesWithDetails,
  fetchStudentInvoices,
  fetchPaymentsForInvoices,
  type StudentWithEnrollments,
  type StudentGradeWithAssessment,
  type GradeWithFullDetails,
  type StudentInvoice,
  type StudentPayment,
} from '@/lib/api/students';

export type { StudentWithEnrollments, StudentGradeWithAssessment, GradeWithFullDetails, StudentInvoice, StudentPayment };

// ============================================================================
// STUDENT HOME PAGE
// ============================================================================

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
