/**
 * Assignments API - Extended functions for hooks, file storage & reminders
 */

import { backendApi } from '../backendApi';
import { uploadFile } from '@/lib/storage/storageService';

import type {
  Assignment,
  AssignmentSubmission,
  AssignmentFile,
  AssignmentStatus,
} from '@/types/database';
import type { AssignmentWithDetails, SubmissionWithDetails, AssignmentFormData, GradeSubmissionData, SubmissionPayload } from './core';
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

/**
 * Raw backend read shape for GET /assignments/:id. AssignmentsService.findOne
 * returns the Prisma relation names (`courses`/`classes`) and the `max_score`
 * column verbatim — NOT the AssignmentWithDetails contract (`course`/`class`).
 * `courses` also nests `course_name`/`course_code`, not `name`/`code`.
 */
interface RawAssignmentDetail extends AssignmentWithDetails {
  courses?: { id: string; course_name: string; course_code: string } | null;
  classes?: { id: string; name: string } | null;
  files?: AssignmentFile[];
}

export async function fetchAssignmentWithFiles(id: string): Promise<AssignmentWithDetails & { files: AssignmentFile[] }> {
  const { data } = await backendApi.get<RawAssignmentDetail>(`/assignments/${id}?include=files`);
  // Boundary mapper: normalize the backend's Prisma relation shape onto the
  // declared AssignmentWithDetails contract so consumers read `course`/`class`.
  return {
    ...data,
    files: data.files ?? [],
    total_points: Number(data.max_score ?? 100),
    course: data.courses
      ? { id: data.courses.id, name: data.courses.course_name, code: data.courses.course_code }
      : (data.course ?? null),
    class: data.classes ? { id: data.classes.id, name: data.classes.name } : (data.class ?? null),
  };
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

export async function fetchStudentAssignmentsWithSubmissions(_studentId: string): Promise<AssignmentWithDetails[]> {
  // GET /assignments/student/:id does not exist (404). GET /assignments is
  // authorized for STUDENT, tenant-scoped, and hides drafts from non-staff
  // (AssignmentsService.findAll forwards req.userRoles) — per-student submission
  // state is fetched separately via fetchStudentSubmission.
  const { data } = await backendApi.get<AssignmentWithDetails[]>('/assignments');
  return data;
}

export async function fetchStudentSubmission(assignmentId: string, _studentId: string): Promise<SubmissionWithDetails | null> {
  try {
    const { data } = await backendApi.get<SubmissionWithDetails>(`/assignments/${assignmentId}/submissions/me`);
    return data;
  } catch {
    return null;
  }
}

export async function submitAssignmentRPC(_tenantId: string, assignmentId: string, submissionData: SubmissionPayload): Promise<AssignmentSubmission> {
  return submitAssignment(assignmentId, submissionData);
}

export async function saveAssignmentDraft(assignmentId: string, payload: SubmissionPayload): Promise<AssignmentSubmission> {
  const { data } = await backendApi.patch<AssignmentSubmission>(`/assignments/${assignmentId}/draft`, payload);
  return data;
}

export interface FileUploadResult {
  id: string;
  url: string;
  fileName: string;
  fileSize: number;
}

/**
 * Upload an assignment/submission attachment via the REAL backend presigned-URL
 * flow (POST /files/upload-url → PUT presigned → POST /files/confirm). There is
 * NO /storage/upload proxy and NO /assignments/.../files/record route on the
 * backend — the prior implementation called dead routes and silently dropped
 * the File. The file is tenant-scoped and associated to the parent via the
 * confirm step's entityType/entityId.
 *
 * @param file        the binary to upload
 * @param entityType  'assignment' | 'submission' — what the file belongs to
 * @param entityId    UUID of the assignment or submission
 */
export async function uploadFileToStorage(
  file: File,
  entityType: 'assignment' | 'submission',
  entityId: string,
): Promise<FileUploadResult> {
  const record = await uploadFile(file, 'assignment', entityType, entityId);
  return {
    id: record.id,
    url: record.signedUrl ?? '',
    fileName: record.fileName,
    fileSize: record.fileSize,
  };
}

export async function deleteFileRecord(fileId: string, type: 'assignment' | 'submission'): Promise<void> {
  if (type === 'assignment') { await deleteAssignmentFile(fileId); } else { await deleteSubmissionFile(fileId); }
}

/**
 * Fetch the assignments visible to a parent for one child (student) id.
 *
 * GATED (R28 api-drift): the backend exposes NO `/assignments/parent/:id/children`
 * route (assignments.controller only has `GET /assignments` and `GET /assignments/:id`)
 * and no per-student assignments route. Rather than 404 against a dead endpoint and
 * surface a hard error on the live parent route, this honestly degrades to an empty
 * list so the page renders an empty state. Re-wire to a real route when the backend
 * ships a child-assignments endpoint.
 */
export async function fetchParentChildAssignments(
  _childStudentId: string,
): Promise<AssignmentWithDetails[]> {
  return [];
}

/** Shape returned by a (future) bulk-download endpoint — base64 zip payload. */
export interface BulkDownloadResult {
  content: string;
  content_type: string;
  filename: string;
}

/**
 * Bulk-download all submissions for an assignment as a zip.
 *
 * GATED (R28 api-drift): the backend has NO `/assignments/:id/submissions/bulk-download`
 * route. The prior implementation returned `data.downloadUrl` (a string) while the
 * caller treated it as a base64 blob object (`atob(data.content)`), throwing
 * `atob(undefined)`. Until the endpoint ships, fail honestly with a clear message
 * instead of crashing or hitting a dead route.
 */
export async function bulkDownloadSubmissions(
  _assignmentId: string,
): Promise<BulkDownloadResult> {
  throw new Error('Bulk download is not available yet.');
}

// ============================================================================
// ASSIGNMENT REMINDERS
// ============================================================================

/**
 * Reminder type enum — mirrors the backend `assignment_reminders.reminder_type`
 * persisted enum exactly. The backend ValidationPipe is forbidNonWhitelisted, so
 * only these values (and the persisted fields below) may be sent.
 */
export type AssignmentReminderType =
  | 'before_due'
  | 'after_due'
  | 'not_started'
  | 'in_progress'
  | 'custom';

/**
 * One assignment reminder rule as persisted by the backend. Only these columns
 * exist on `assignment_reminders` — there is NO send_to_students/send_to_parents
 * column, so per-audience targeting is not representable here (see followup).
 */
export interface AssignmentReminderRule {
  id: string;
  assignment_id: string;
  reminder_type: AssignmentReminderType;
  days_offset: number;
  message_template?: string;
  is_enabled: boolean;
  created_at?: string;
  last_sent_at?: string | null;
}

/** Back-compat alias — single source of truth is AssignmentReminderRule. */
export type AssignmentReminder = AssignmentReminderRule;

/** Payload for creating a reminder rule (server derives id/assignment_id/timestamps). */
export type ReminderRuleCreate = Omit<
  AssignmentReminderRule,
  'id' | 'assignment_id' | 'created_at' | 'last_sent_at'
>;

export async function fetchAssignmentReminders(assignmentId: string): Promise<AssignmentReminderRule[]> {
  const { data } = await backendApi.get<AssignmentReminderRule[]>(`/assignments/${assignmentId}/reminders`);
  return data;
}

export async function createAssignmentReminders(
  assignmentId: string,
  reminders: ReminderRuleCreate[]
): Promise<AssignmentReminderRule[]> {
  const { data } = await backendApi.post<AssignmentReminderRule[]>(`/assignments/${assignmentId}/reminders`, { reminders });
  return data;
}

export async function updateAssignmentReminder(reminderId: string, updates: Partial<AssignmentReminderRule>): Promise<AssignmentReminderRule> {
  const { data } = await backendApi.patch<AssignmentReminderRule>(`/assignments/reminders/${reminderId}`, updates);
  return data;
}

export async function deleteAssignmentReminder(reminderId: string): Promise<void> {
  await backendApi.delete(`/assignments/reminders/${reminderId}`);
}
