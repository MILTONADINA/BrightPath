/**
 * Assignments API - Core CRUD, Submissions & Files
 * Feature 64 cutover: publish, submit, grade and return use the journey routes with
 * intent_id + Idempotency-Key; the multipart upload routes are refused (FR-007).
 */

import { backendApi } from '../backendApi';
import { fetchCompleteAssignments } from './pages';
import { JourneyOfflineError } from '@/hooks/queries/useLmsAssignmentJourney';

import type {
  Assignment,
  AssignmentSubmission,
  AssignmentFile,
  SubmissionFile,
  AssignmentStatus,
} from '@/types/database';

// ---- TYPES ----

export interface AssignmentWithDetails extends Assignment {
  /** Numeric form alias for the backend's Decimal `max_score` wire field. */
  total_points?: number;
  course?: { id: string; name: string; code: string } | null;
  class?: { id: string; name: string } | null;
  class_section?: { id: string; name: string } | null;
  term?: { id: string; name: string } | null;
  created_by_profile?: { id: string; full_name: string } | null;
  files?: AssignmentFile[];
  submission_count?: number;
  graded_count?: number;
  my_submission?: SubmissionWithDetails | null;
}

type AssignmentApiRow = AssignmentWithDetails & {
  courses?: { id: string; course_name?: string; course_code?: string; name?: string; code?: string } | null;
  classes?: { id: string; name: string } | null;
};

/** Normalize Prisma relation/Decimal fields at the API boundary for all cards. */
export function normalizeAssignment(row: AssignmentApiRow): AssignmentWithDetails {
  const { courses, classes, ...assignment } = row;
  const course = courses
    ? {
        id: courses.id,
        name: courses.course_name ?? courses.name ?? '',
        code: courses.course_code ?? courses.code ?? '',
      }
    : (assignment.course ?? null);
  const classSection = classes ?? assignment.class_section ?? assignment.class ?? null;

  return {
    ...assignment,
    total_points: Number(assignment.max_score ?? assignment.total_points ?? 100),
    course,
    class: classSection,
    class_section: classSection,
  };
}

export interface SubmissionWithDetails extends AssignmentSubmission {
  assignment?: Assignment | null;
  student?: { id: string; admission_number: string; profile?: { id: string; full_name: string; email: string } | null } | null;
  graded_by_profile?: { id: string; full_name: string } | null;
  files?: SubmissionFile[];
}

/** Kept for the type of the refused multipart helpers below (FR-007). */
export type UploadedFileRecord = AssignmentFile & { id: string };

export interface AssignmentFormData {
  title: string; description?: string; instructions?: string; assignment_type: string;
  course_id: string; class_section_id: string; term_id: string; due_date: string;
  total_points: number; status?: string; allow_late_submission?: boolean; late_penalty_percent?: number;
}

export interface GradeSubmissionData {
  /** Journey attempt id (GET /assignments/:id/attempts), not a legacy submission id. */
  submission_id: string;
  /** Exact decimal, at most 2 places; a number is converted only if it prints exactly so. */
  score: string | number;
  feedback?: string;
  action?: JourneyResultAction;
  /** Latest result version the grader saw (0 when none); a stale base is refused. */
  baseResultVersion?: number;
  intent_id?: string;
}

export type JourneyResultAction = 'SAVE' | 'RETURN' | 'PUBLISH';
export interface AssignmentPublicationReceipt {
  id: string; publicationId: string; version: number; audienceCount: number; replayed: boolean;
}
export interface AssignmentAttemptReceipt {
  id: string; attemptId: string; attemptNo: number; state: string; submitted: boolean;
  lateness: string | null; replayed: boolean;
}
export interface AssignmentResultReceipt {
  id: string; resultId: string; resultVersion: number; state: string; replayed: boolean;
}

// ---- JOURNEY WRITE TRANSPORT (Feature 64): intent_id + Idempotency-Key, online-only ----

const LEGACY_PATH_DENIED = 'LMS.ASSIGNMENT.LEGACY_PATH_DENIED';
const SCORE = /^\d{1,4}(\.\d{1,2})?$/;

/** Client-side refusal carrying a code in the canonical envelope, so callers discriminate by code. */
export class AssignmentClientError extends Error {
  readonly response: { data: { error: { code: string } } };
  constructor(readonly code: string, message: string) {
    super(message);
    this.name = 'AssignmentClientError';
    this.response = { data: { error: { code } } };
  }
}

const intents = new Map<string, string>();

/** One intent id per semantic intent for this page session; a retry reuses it. */
export function journeyIntentFor(key: unknown[]): string {
  const k = JSON.stringify(key);
  let id = intents.get(k);
  if (!id) { id = crypto.randomUUID(); intents.set(k, id); }
  return id;
}

function toDecimalScore(score: string | number): string {
  const text = typeof score === 'number' ? String(score) : score.trim();
  if (!SCORE.test(text)) {
    throw new AssignmentClientError('VALIDATION.FIELD_INVALID', 'Use a mark with at most 2 decimal places.');
  }
  return text;
}

async function journeyWrite<T>(
  path: string,
  body: { intent_id: string } & Record<string, unknown>
): Promise<{ body: T; replayed: boolean }> {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) throw new JourneyOfflineError();
  const response = await backendApi.post<T>(path, body, { headers: { 'Idempotency-Key': body.intent_id } });
  return { body: response.data, replayed: response.status === 200 };
}

// ---- ASSIGNMENTS ----

export async function fetchTeacherAssignments(options?: {
  courseId?: string; classId?: string; termId?: string; status?: AssignmentStatus;
}): Promise<AssignmentWithDetails[]> {
  const rows = await fetchCompleteAssignments<AssignmentWithDetails>({
    courseId: options?.courseId, classId: options?.classId, termId: options?.termId, status: options?.status,
  });
  return rows.map((row) => normalizeAssignment(row as AssignmentApiRow));
}

export async function fetchAssignment(id: string): Promise<AssignmentWithDetails> {
  const { data } = await backendApi.get<AssignmentWithDetails>(`/assignments/${id}`);
  return normalizeAssignment(data as AssignmentApiRow);
}

export async function createAssignment(data: AssignmentFormData): Promise<Assignment> {
  const { data: result } = await backendApi.post<Assignment>('/assignments', data);
  return result;
}

export async function updateAssignment(id: string, data: Partial<AssignmentFormData>): Promise<Assignment> {
  const { data: result } = await backendApi.patch<Assignment>(`/assignments/${id}`, data);
  return result;
}

/**
 * Feature 64 / US-64.1: publish an immutable version to the server-derived audience through
 * POST /assignments/:id/publications (the legacy PATCH .../publish flag flip is retired).
 * `knownVersion` is the latest published version the caller has seen (0 when never
 * published); a stale value is refused (LMS.ASSIGNMENT.STALE_VERSION), never duplicated.
 */
export async function publishAssignment(
  id: string,
  knownVersion = 0,
  intentId?: string
): Promise<AssignmentPublicationReceipt> {
  const intent_id = intentId ?? journeyIntentFor(['publish', id, knownVersion]);
  const { body, replayed } = await journeyWrite<{ publicationId: string; version: number; audienceCount: number }>(
    `/assignments/${encodeURIComponent(id)}/publications`,
    { intent_id, version: knownVersion }
  );
  return { id, ...body, replayed };
}

export async function closeAssignment(id: string): Promise<Assignment> {
  const { data } = await backendApi.patch<Assignment>(`/assignments/${id}/close`);
  return data;
}

export async function deleteAssignment(id: string): Promise<void> {
  await backendApi.delete(`/assignments/${id}`);
}

// ---- SUBMISSIONS ----

export async function fetchAssignmentSubmissions(assignmentId: string): Promise<SubmissionWithDetails[]> {
  const { data } = await backendApi.get<SubmissionWithDetails[]>(`/assignments/${assignmentId}/submissions`);
  return data;
}

export async function fetchStudentSubmissions(studentId: string): Promise<SubmissionWithDetails[]> {
  const { data } = await backendApi.get<SubmissionWithDetails[]>(
    `/assignments/submissions/student/${studentId}`
  );
  return data;
}

/**
 * Learner self-submission (FR-005..FR-007): POST /assignments/:id/attempts with opaque file
 * ids only. The learner is the verified principal; no learner id is ever sent, so staff
 * cannot submit for a learner. There is no `file_urls` field and no notes field on the
 * journey; notes are refused rather than silently dropped (open question).
 */
export interface SubmissionPayload {
  text_content?: string; submission_notes?: string; linkUrl?: string; fileIds?: string[]; intent_id?: string;
}

/** Form state a student fills in before submitting an assignment. */
export interface SubmissionFormData extends SubmissionPayload {
  assignment_id: string;
}

export async function submitAssignment(
  assignmentId: string,
  submissionData: SubmissionPayload
): Promise<AssignmentAttemptReceipt> {
  if (submissionData.submission_notes?.trim()) {
    throw new AssignmentClientError('VALIDATION.FIELD_INVALID', 'Submission notes are not part of a submission.');
  }
  const fileIds = submissionData.fileIds ?? [];
  const body = {
    text: submissionData.text_content || undefined,
    linkUrl: submissionData.linkUrl || undefined,
    fileIds: fileIds.length > 0 ? fileIds : undefined,
  };
  const intent_id = submissionData.intent_id ?? journeyIntentFor(['attempt', assignmentId, body]);
  const { body: res, replayed } = await journeyWrite<Omit<AssignmentAttemptReceipt, 'id' | 'replayed'>>(
    `/assignments/${encodeURIComponent(assignmentId)}/attempts`,
    { intent_id, ...body }
  );
  return { id: res.attemptId, ...res, replayed };
}

/**
 * US-64.3: record a versioned result through POST /assignments/submissions/:attemptId/results
 * with a decimal-string score and action SAVE / RETURN / PUBLISH. `submission_id` is the
 * journey attempt id. The legacy POST .../grade path is retired.
 */
export async function gradeSubmission(gradeData: GradeSubmissionData): Promise<AssignmentResultReceipt> {
  const score = toDecimalScore(gradeData.score);
  const action = gradeData.action ?? 'SAVE';
  const baseResultVersion = gradeData.baseResultVersion ?? 0;
  const feedback = gradeData.feedback?.trim() || undefined;
  const intent_id =
    gradeData.intent_id ??
    journeyIntentFor(['result', gradeData.submission_id, baseResultVersion, action, score, feedback ?? '']);
  const { body, replayed } = await journeyWrite<{ resultId: string; resultVersion: number; state: string }>(
    `/assignments/submissions/${encodeURIComponent(gradeData.submission_id)}/results`,
    { intent_id, score, feedback, action, baseResultVersion }
  );
  return { id: body.resultId, ...body, replayed };
}

/** Return = a result version with action RETURN (the legacy PATCH .../return is retired). */
export async function returnSubmission(
  attemptId: string,
  input: Omit<GradeSubmissionData, 'submission_id' | 'action'>
): Promise<AssignmentResultReceipt> {
  return gradeSubmission({ ...input, submission_id: attemptId, action: 'RETURN' });
}

// ---- FILES ----

/**
 * FR-007: the multipart routes straight into assignment storage are removed. Files go through
 * the reserve / transfer / confirm capability and are referenced by opaque file id only, so
 * these refuse before any request.
 */
export async function uploadAssignmentFile(_assignmentId: string, _file: File): Promise<UploadedFileRecord> {
  throw new AssignmentClientError(LEGACY_PATH_DENIED, 'Direct assignment file upload is no longer available.');
}

export async function uploadSubmissionFile(_submissionId: string, _file: File): Promise<UploadedFileRecord> {
  throw new AssignmentClientError(LEGACY_PATH_DENIED, 'Direct submission file upload is no longer available.');
}

export async function deleteAssignmentFile(fileId: string): Promise<void> {
  await backendApi.delete(`/assignments/files/${fileId}`);
}

export async function deleteSubmissionFile(fileId: string): Promise<void> {
  await backendApi.delete(`/assignments/submissions/files/${fileId}`);
}
