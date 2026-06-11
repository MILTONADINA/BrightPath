/**
 * Assignments API - Extended functions for hooks, file storage & reminders
 */

import { backendApi } from '../backendApi';

import type {
  Assignment,
  AssignmentSubmission,
  AssignmentFile,
  SubmissionFile,
  AssignmentStatus,
} from '@/types/database';
import type { AssignmentWithDetails, SubmissionWithDetails, AssignmentFormData, GradeSubmissionData } from './core';
import { fetchTeacherAssignments, createAssignment, fetchAssignmentSubmissions, gradeSubmission, returnSubmission, submitAssignment, deleteAssignmentFile, deleteSubmissionFile } from './core';

// ============================================================================
// EXTENDED FUNCTIONS FOR useAssignments HOOK
// ============================================================================

export async function fetchTeacherAssignmentsWithTenant(
  _tenantId: string,
  options?: { courseId?: string; classId?: string; termId?: string; status?: AssignmentStatus; }
): Promise<AssignmentWithDetails[]> {
  return fetchTeacherAssignments(options);
}

export async function fetchAssignmentWithFiles(id: string): Promise<AssignmentWithDetails & { files: AssignmentFile[] }> {
  const { data } = await backendApi.get<AssignmentWithDetails & { files: AssignmentFile[] }>(`/assignments/${id}?include=files`);
  return data;
}

export async function createAssignmentWithContext(_tenantId: string, data: AssignmentFormData): Promise<Assignment> {
  return createAssignment(data);
}

export async function fetchSubmissionsWithDetails(assignmentId: string): Promise<SubmissionWithDetails[]> {
  return fetchAssignmentSubmissions(assignmentId);
}

export async function fetchSubmissionWithDetails(submissionId: string): Promise<SubmissionWithDetails> {
  const { data } = await backendApi.get<SubmissionWithDetails>(`/assignments/submissions/${submissionId}`);
  return data;
}

export async function gradeSubmissionRPC(_tenantId: string, gradeData: GradeSubmissionData): Promise<AssignmentSubmission> {
  return gradeSubmission(gradeData);
}

export async function returnSubmissionWithFeedback(_tenantId: string, submissionId: string, feedback?: string): Promise<AssignmentSubmission> {
  return returnSubmission(submissionId, feedback);
}

export async function fetchStudentAssignmentsWithSubmissions(studentId: string): Promise<AssignmentWithDetails[]> {
  const { data } = await backendApi.get<AssignmentWithDetails[]>(`/assignments/student/${studentId}`);
  return data;
}

export async function fetchStudentSubmission(assignmentId: string, studentId: string): Promise<SubmissionWithDetails | null> {
  try {
    const { data } = await backendApi.get<SubmissionWithDetails>(`/assignments/${assignmentId}/submissions/student/${studentId}`);
    return data;
  } catch {
    return null;
  }
}

export async function submitAssignmentRPC(_tenantId: string, assignmentId: string, submissionData: { notes?: string }): Promise<AssignmentSubmission> {
  return submitAssignment(assignmentId, submissionData);
}

export async function saveAssignmentDraft(submissionId: string, notes: string): Promise<AssignmentSubmission> {
  const { data } = await backendApi.patch<AssignmentSubmission>(`/assignments/submissions/${submissionId}/draft`, { notes });
  return data;
}

export interface FileUploadResult {
  id: string;
  file_url: string;
  file_name: string;
  file_size: number;
}

export async function uploadFileToStorage(file: File, path: string): Promise<string> {
  const formData = new FormData();
  formData.append('file', file);
  formData.append('path', path);
  const { data } = await backendApi.post<{ url: string }>('/storage/upload', formData, { headers: { 'Content-Type': 'multipart/form-data' } });
  return data.url;
}

export async function createAssignmentFileRecord(assignmentId: string, fileData: { file_name: string; file_url: string; file_size: number }): Promise<AssignmentFile> {
  const { data } = await backendApi.post<AssignmentFile>(`/assignments/${assignmentId}/files/record`, fileData);
  return data;
}

export async function createSubmissionFileRecord(submissionId: string, fileData: { file_name: string; file_url: string; file_size: number }): Promise<SubmissionFile> {
  const { data } = await backendApi.post<SubmissionFile>(`/assignments/submissions/${submissionId}/files/record`, fileData);
  return data;
}

export async function deleteFileFromStorage(_fileUrl: string): Promise<void> {
  // GATED (audit wave C): no generic /storage/delete proxy exists on the
  // backend (file management is presigned-URL + GC based via the /files
  // module). Physical cleanup happens server-side after the file record is
  // removed, so this best-effort client call is a safe no-op.
  return;
}

export async function deleteFileRecord(fileId: string, type: 'assignment' | 'submission'): Promise<void> {
  if (type === 'assignment') { await deleteAssignmentFile(fileId); } else { await deleteSubmissionFile(fileId); }
}

export async function fetchParentChildAssignments(parentId: string): Promise<AssignmentWithDetails[]> {
  const { data } = await backendApi.get<AssignmentWithDetails[]>(`/assignments/parent/${parentId}/children`);
  return data;
}

export async function bulkDownloadSubmissions(assignmentId: string): Promise<string> {
  const { data } = await backendApi.get<{ downloadUrl: string }>(`/assignments/${assignmentId}/submissions/bulk-download`);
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

export async function fetchAssignmentReminders(assignmentId: string): Promise<AssignmentReminder[]> {
  const { data } = await backendApi.get<AssignmentReminder[]>(`/assignments/${assignmentId}/reminders`);
  return data;
}

export async function createAssignmentReminders(
  assignmentId: string,
  reminders: Array<Omit<AssignmentReminder, 'id' | 'assignment_id' | 'created_at' | 'last_sent_at'>>
): Promise<AssignmentReminder[]> {
  const { data } = await backendApi.post<AssignmentReminder[]>(`/assignments/${assignmentId}/reminders`, { reminders });
  return data;
}

export async function updateAssignmentReminder(reminderId: string, updates: Partial<AssignmentReminder>): Promise<AssignmentReminder> {
  const { data } = await backendApi.patch<AssignmentReminder>(`/assignments/reminders/${reminderId}`, updates);
  return data;
}

export async function deleteAssignmentReminder(reminderId: string): Promise<void> {
  await backendApi.delete(`/assignments/reminders/${reminderId}`);
}
