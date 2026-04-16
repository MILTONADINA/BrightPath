/**
 * useAssignments (barrel)
 */

// Re-export types from API
export type {
  AssignmentWithDetails,
  SubmissionWithDetails,
  AssignmentFormData,
  SubmissionFormData,
  GradeSubmissionData,
} from "@/lib/api/assignments";

export {
  useTeacherAssignments,
  useAssignment,
  useCreateAssignment,
  useUpdateAssignment,
  usePublishAssignment,
  useCloseAssignment,
  useDeleteAssignment,
} from './teacher-crud';

export {
  useAssignmentSubmissions,
  useSubmission,
  useGradeSubmission,
  useReturnSubmission,
  useStudentAssignmentsHook,
  useStudentAssignments,
  useStudentSubmission,
  useSubmitAssignment,
  useSaveAssignmentDraft,
} from './submissions';

export {
  useUploadAssignmentFile,
  useUploadSubmissionFile,
  useDeleteFile,
  useParentChildAssignments,
  useBulkDownloadSubmissions,
} from './files-parent';
