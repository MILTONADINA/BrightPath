/**
 * Assignments API Service
 *
 * Handles all assignment and submission database operations via Backend API.
 * All endpoints are authenticated via JWT - tenant context is derived from token.
 */

import { backendApi } from './backendApi';

import type {
  Assignment,
  AssignmentSubmission,
  AssignmentFile,
  SubmissionFile,
  AssignmentStatus,
  AssignmentType,
} from '@/types/database';

// ============================================================================
// TYPES
// ============================================================================

export interface AssignmentWithDetails extends Assignment {
  course?: { id: string; name: string; code: string } | null;
  class?: { id: string; name: string } | null;
  term?: { id: string; name: string } | null;
  created_by_profile?: { id: string; full_name: string } | null;
  files?: AssignmentFile[];
  submission_count?: number;
  graded_count?: number;
}

export interface SubmissionWithDetails extends AssignmentSubmission {
  assignment?: Assignment | null;
  student?: {
    id: string;
    admission_number: string;
    profile?: { id: string; full_name: string; email: string } | null;
  } | null;
  graded_by_profile?: { id: string; full_name: string } | null;
  files?: SubmissionFile[];
}

export interface AssignmentFormData {
  title: string;
  description?: string;
  instructions?: string;
  assignment_type: AssignmentType;
  course_id: string;
  class_section_id: string;
  term_id: string;
  due_date: string;
  total_points: number;
  status?: string;
}

export interface GradeSubmissionData {
  submission_id: string;
  score: number;
  grade?: string;
  feedback?: string;
  return_to_student?: boolean;
}

// ============================================================================
// ASSIGNMENTS
// ============================================================================

/**
 * Fetch teacher's assignments with optional filters.
 */
export async function fetchTeacherAssignments(options?: {
  courseId?: string;
  classId?: string;
  termId?: string;
  status?: AssignmentStatus;
}): Promise<AssignmentWithDetails[]> {
  const { data } = await backendApi.get<AssignmentWithDetails[]>(
    '/assignments',
    {
      params: {
        courseId: options?.courseId,
        classId: options?.classId,
        termId: options?.termId,
        status: options?.status,
      },
    }
  );
  return data;
}

/**
 * Fetch a single assignment by ID.
 */
export async function fetchAssignment(
  id: string
): Promise<AssignmentWithDetails> {
  const { data } = await backendApi.get<AssignmentWithDetails>(
    `/assignments/${id}`
  );
  return data;
}

/**
 * Create a new assignment.
 */
export async function createAssignment(
  data: AssignmentFormData
): Promise<Assignment> {
  const { data: result } = await backendApi.post<Assignment>(
    '/assignments',
    data
  );
  return result;
}

/**
 * Update an assignment.
 */
export async function updateAssignment(
  id: string,
  data: Partial<AssignmentFormData>
): Promise<Assignment> {
  const { data: result } = await backendApi.patch<Assignment>(
    `/assignments/${id}`,
    data
  );
  return result;
}

/**
 * Publish an assignment.
 */
export async function publishAssignment(id: string): Promise<Assignment> {
  const { data } = await backendApi.patch<Assignment>(
    `/assignments/${id}/publish`
  );
  return data;
}

/**
 * Close an assignment.
 */
export async function closeAssignment(id: string): Promise<Assignment> {
  const { data } = await backendApi.patch<Assignment>(
    `/assignments/${id}/close`
  );
  return data;
}

/**
 * Delete an assignment.
 */
export async function deleteAssignment(id: string): Promise<void> {
  await backendApi.delete(`/assignments/${id}`);
}

// ============================================================================
// SUBMISSIONS
// ============================================================================

/**
 * Fetch submissions for an assignment.
 */
export async function fetchAssignmentSubmissions(
  assignmentId: string
): Promise<SubmissionWithDetails[]> {
  const { data } = await backendApi.get<SubmissionWithDetails[]>(
    `/assignments/${assignmentId}/submissions`
  );
  return data;
}

/**
 * Fetch a student's submissions.
 */
export async function fetchStudentSubmissions(
  studentId: string
): Promise<SubmissionWithDetails[]> {
  const { data } = await backendApi.get<SubmissionWithDetails[]>(
    `/assignments/submissions/student/${studentId}`
  );
  return data;
}

/**
 * Submit an assignment.
 */
export async function submitAssignment(
  assignmentId: string,
  submissionData: {
    notes?: string;
  }
): Promise<AssignmentSubmission> {
  const { data } = await backendApi.post<AssignmentSubmission>(
    `/assignments/${assignmentId}/submit`,
    submissionData
  );
  return data;
}

/**
 * Grade a submission.
 */
export async function gradeSubmission(
  gradeData: GradeSubmissionData
): Promise<AssignmentSubmission> {
  const { data } = await backendApi.post<AssignmentSubmission>(
    `/assignments/submissions/${gradeData.submission_id}/grade`,
    {
      score: gradeData.score,
      grade: gradeData.grade,
      feedback: gradeData.feedback,
      return_to_student: gradeData.return_to_student,
    }
  );
  return data;
}

/**
 * Return submission to student for revision.
 */
export async function returnSubmission(
  submissionId: string,
  feedback?: string
): Promise<AssignmentSubmission> {
  const { data } = await backendApi.patch<AssignmentSubmission>(
    `/assignments/submissions/${submissionId}/return`,
    { feedback }
  );
  return data;
}

// ============================================================================
// FILES
// ============================================================================

/**
 * Upload assignment file.
 */
export async function uploadAssignmentFile(
  assignmentId: string,
  file: File
): Promise<AssignmentFile> {
  const formData = new FormData();
  formData.append('file', file);
  const { data } = await backendApi.post<AssignmentFile>(
    `/assignments/${assignmentId}/files`,
    formData,
    { headers: { 'Content-Type': 'multipart/form-data' } }
  );
  return data;
}

/**
 * Upload submission file.
 */
export async function uploadSubmissionFile(
  submissionId: string,
  file: File
): Promise<SubmissionFile> {
  const formData = new FormData();
  formData.append('file', file);
  const { data } = await backendApi.post<SubmissionFile>(
    `/assignments/submissions/${submissionId}/files`,
    formData,
    { headers: { 'Content-Type': 'multipart/form-data' } }
  );
  return data;
}

/**
 * Delete assignment file.
 */
export async function deleteAssignmentFile(fileId: string): Promise<void> {
  await backendApi.delete(`/assignments/files/${fileId}`);
}

/**
 * Delete submission file.
 */
export async function deleteSubmissionFile(fileId: string): Promise<void> {
  await backendApi.delete(`/assignments/submissions/files/${fileId}`);
}

// ============================================================================
// EXTENDED FUNCTIONS FOR useAssignments HOOK
// ============================================================================

export async function fetchTeacherAssignmentsWithTenant(
  _tenantId: string,
  options?: {
    courseId?: string;
    classId?: string;
    termId?: string;
    status?: AssignmentStatus;
  }
): Promise<AssignmentWithDetails[]> {
  return fetchTeacherAssignments(options);
}

export async function fetchAssignmentWithFiles(
  id: string
): Promise<AssignmentWithDetails & { files: AssignmentFile[] }> {
  const { data } = await backendApi.get<AssignmentWithDetails & { files: AssignmentFile[] }>(
    `/assignments/${id}?include=files`
  );
  return data;
}

export async function createAssignmentWithContext(
  _tenantId: string,
  data: AssignmentFormData
): Promise<Assignment> {
  return createAssignment(data);
}

export async function fetchSubmissionsWithDetails(
  assignmentId: string
): Promise<SubmissionWithDetails[]> {
  return fetchAssignmentSubmissions(assignmentId);
}

export async function fetchSubmissionWithDetails(
  submissionId: string
): Promise<SubmissionWithDetails> {
  const { data } = await backendApi.get<SubmissionWithDetails>(
    `/assignments/submissions/${submissionId}`
  );
  return data;
}

export async function gradeSubmissionRPC(
  _tenantId: string,
  gradeData: GradeSubmissionData
): Promise<AssignmentSubmission> {
  return gradeSubmission(gradeData);
}

export async function returnSubmissionWithFeedback(
  _tenantId: string,
  submissionId: string,
  feedback?: string
): Promise<AssignmentSubmission> {
  return returnSubmission(submissionId, feedback);
}

export async function fetchStudentAssignmentsWithSubmissions(
  studentId: string
): Promise<AssignmentWithDetails[]> {
  const { data } = await backendApi.get<AssignmentWithDetails[]>(
    `/assignments/student/${studentId}`
  );
  return data;
}

export async function fetchStudentSubmission(
  assignmentId: string,
  studentId: string
): Promise<SubmissionWithDetails | null> {
  try {
    const { data } = await backendApi.get<SubmissionWithDetails>(
      `/assignments/${assignmentId}/submissions/student/${studentId}`
    );
    return data;
  } catch {
    return null;
  }
}

export async function submitAssignmentRPC(
  _tenantId: string,
  assignmentId: string,
  submissionData: { notes?: string }
): Promise<AssignmentSubmission> {
  return submitAssignment(assignmentId, submissionData);
}

export async function saveAssignmentDraft(
  submissionId: string,
  notes: string
): Promise<AssignmentSubmission> {
  const { data } = await backendApi.patch<AssignmentSubmission>(
    `/assignments/submissions/${submissionId}/draft`,
    { notes }
  );
  return data;
}

export interface FileUploadResult {
  id: string;
  file_url: string;
  file_name: string;
  file_size: number;
}

export async function uploadFileToStorage(
  file: File,
  path: string
): Promise<string> {
  const formData = new FormData();
  formData.append('file', file);
  formData.append('path', path);
  const { data } = await backendApi.post<{ url: string }>('/storage/upload', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });
  return data.url;
}

export async function createAssignmentFileRecord(
  assignmentId: string,
  fileData: { file_name: string; file_url: string; file_size: number }
): Promise<AssignmentFile> {
  const { data } = await backendApi.post<AssignmentFile>(
    `/assignments/${assignmentId}/files/record`,
    fileData
  );
  return data;
}

export async function createSubmissionFileRecord(
  submissionId: string,
  fileData: { file_name: string; file_url: string; file_size: number }
): Promise<SubmissionFile> {
  const { data } = await backendApi.post<SubmissionFile>(
    `/assignments/submissions/${submissionId}/files/record`,
    fileData
  );
  return data;
}

export async function deleteFileFromStorage(fileUrl: string): Promise<void> {
  await backendApi.delete('/storage/delete', { data: { url: fileUrl } });
}

export async function deleteFileRecord(fileId: string, type: 'assignment' | 'submission'): Promise<void> {
  if (type === 'assignment') {
    await deleteAssignmentFile(fileId);
  } else {
    await deleteSubmissionFile(fileId);
  }
}

export async function fetchParentChildAssignments(
  parentId: string
): Promise<AssignmentWithDetails[]> {
  const { data } = await backendApi.get<AssignmentWithDetails[]>(
    `/assignments/parent/${parentId}/children`
  );
  return data;
}

export async function bulkDownloadSubmissions(
  assignmentId: string
): Promise<string> {
  const { data } = await backendApi.get<{ downloadUrl: string }>(
    `/assignments/${assignmentId}/submissions/bulk-download`
  );
  return data.downloadUrl;
}

// ============================================================================
// ASSIGNMENT REMINDERS
// ============================================================================

export interface AssignmentReminder {
  id: string;
  assignment_id: string;
  reminder_type: 'before_due' | 'after_due' | 'custom';
  days_offset: number;
  message_template?: string;
  is_enabled: boolean;
  last_sent_at?: string;
  created_at: string;
}

export async function fetchAssignmentReminders(
  assignmentId: string
): Promise<AssignmentReminder[]> {
  const { data } = await backendApi.get<AssignmentReminder[]>(
    `/assignments/${assignmentId}/reminders`
  );
  return data;
}

export async function createAssignmentReminders(
  assignmentId: string,
  reminders: Array<Omit<AssignmentReminder, 'id' | 'assignment_id' | 'created_at' | 'last_sent_at'>>
): Promise<AssignmentReminder[]> {
  const { data } = await backendApi.post<AssignmentReminder[]>(
    `/assignments/${assignmentId}/reminders`,
    { reminders }
  );
  return data;
}

export async function updateAssignmentReminder(
  reminderId: string,
  updates: Partial<AssignmentReminder>
): Promise<AssignmentReminder> {
  const { data } = await backendApi.patch<AssignmentReminder>(
    `/assignments/reminders/${reminderId}`,
    updates
  );
  return data;
}

export async function deleteAssignmentReminder(reminderId: string): Promise<void> {
  await backendApi.delete(`/assignments/reminders/${reminderId}`);
}
