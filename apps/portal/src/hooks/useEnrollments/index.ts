/**
 * Enrollments hooks (barrel)
 */

// Re-export types from API layer
export type { Enrollment } from "@/lib/api/enrollments";

export { useStudentEnrollments, useAllEnrollments, useClassEnrollments, useClassEnrollmentPage, useClassEnrollmentStats } from './queries';
export type { EnrollmentWithDetails } from './queries';

export { useCreateEnrollment, useUpdateEnrollment, useDeleteEnrollment } from './mutations';

export { useTransferStudent, useWithdrawEnrollment, useBulkEnroll } from './transfer-bulk';
