/**
 * useStudents - Parent-facing student hooks
 * Re-exports and extends queries/useStudents with parent-specific hooks
 */

// Re-export everything from queries/useStudents
export * from '../queries/useStudents';
// Re-export specific hooks from queries/useStudentServices (avoid conflict with useStudents)
export {
  useStudentStats,
  useUpdateStudentStatus,
  useCreateStudent,
  useUpdateStudent,
  useDeleteStudent,
  useBulkImportStudents,
} from '../queries/useStudentServices';

export { useChildrenForParent } from './parent';

export {
  useStudentProfile,
  useStudentCoursesCount,
  useStudentRecentGrades,
  useStudentAllGrades,
  useStudentFees,
  useStudentPayments,
  useStudentFeeSummaryDashboard,
  useStudentAttendanceRecords,
  useStudentAttendanceSummaryDashboard,
  useStudentMaterials,
  useLibraryBooks,
  useStudentBookLoans,
  useStudentAnnouncementsDashboard,
  useStudentTimetableSlots,
} from './dashboard';
export type {
  StudentProfile,
  StudentGrade,
  StudentFee,
  StudentPayment,
  AttendanceRecord,
  LearningMaterial,
  LibraryBook,
  BookLoan,
  StudentAnnouncement,
} from './dashboard';

export {
  useStudentProfileWithEnrollments,
  useStudentCoursesCountByClass,
  useRecentGradesWithAssessments,
  useStudentIdByProfile,
  useTermsForStudent,
  useStudentGradesWithDetails,
  useStudentInvoices,
  usePaymentsForInvoices,
} from './grades-fees';
export type {
  StudentWithEnrollments,
  StudentGradeWithAssessment,
  GradeWithFullDetails,
  StudentInvoice,
} from './grades-fees';

export {
  useStudentAttendanceRecordsDetailed,
  useStudentTimetableByClass,
  useStudentAnnouncementsWithFilters,
  useStudentAssignmentsWithStatus,
  useAssignmentDetail,
  useLibraryBooksForStudent,
  useStudentBookLoansDetailed,
  useStudentLearningMaterials,
  useStudentSchoolAnnouncements,
  useStudentMessagesInbox,
  useStudentIdByUserIdForLibrary,
  useBorrowedBooksWithDetails,
  useStudentWithEnrollmentsForMaterials,
  useEnrolledSubjectsFromTimetable,
  useCourseMaterialsForStudent,
  useStudentActivities,
} from './pages';
export type { StudentMessage, ActivityItem } from './pages';

export { useExportStudents, useExportStaff } from './exports';
export type { StudentExport, StaffExport } from './exports';
