/**
 * Assignments API - Core CRUD, Submissions & Files
 */

import { backendApi } from '../backendApi';
import { fetchCompleteAssignments } from './pages';

import type {
  Assignment,
  AssignmentSubmission,
  AssignmentFile,
  SubmissionFile,
  AssignmentStatus,
} from '@/types/database';

// ============================================================================
// TYPES
// ============================================================================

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
  courses?: {
    id: string;
    course_name?: string;
    course_code?: string;
    name?: string;
    code?: string;
  } | null;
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
  student?: {
    id: string;
    admission_number: string;
    profile?: { id: string; full_name: string; email: string } | null;
  } | null;
  graded_by_profile?: { id: string; full_name: string } | null;
  files?: SubmissionFile[];
}

/** Literal response from the assignment/submission multipart upload routes. */
export type UploadedFileRecord = AssignmentFile & { id: string };

export interface AssignmentFormData {
  title: string;
  description?: string;
  instructions?: string;
  assignment_type: string;
  course_id: string;
  class_section_id: string;
  term_id: string;
  due_date: string;
  total_points: number;
  status?: string;
  allow_late_submission?: boolean;
  late_penalty_percent?: number;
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

export async function fetchTeacherAssignments(options?: {
  courseId?: string;
  classId?: string;
  termId?: string;
  status?: AssignmentStatus;
}): Promise<AssignmentWithDetails[]> {
  const rows = await fetchCompleteAssignments<AssignmentWithDetails>({
    courseId: options?.courseId,
    classId: options?.classId,
    termId: options?.termId,
    status: options?.status,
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

export async function updateAssignment(
  id: string,
  data: Partial<AssignmentFormData>
): Promise<Assignment> {
  const { data: result } = await backendApi.patch<Assignment>(`/assignments/${id}`, data);
  return result;
}

export async function publishAssignment(id: string): Promise<Assignment> {
  const { data } = await backendApi.patch<Assignment>(`/assignments/${id}/publish`);
  return data;
}

export async function closeAssignment(id: string): Promise<Assignment> {
  const { data } = await backendApi.patch<Assignment>(`/assignments/${id}/close`);
  return data;
}

export async function deleteAssignment(id: string): Promise<void> {
  await backendApi.delete(`/assignments/${id}`);
}

// ============================================================================
// SUBMISSIONS
// ============================================================================

export async function fetchAssignmentSubmissions(
  assignmentId: string
): Promise<SubmissionWithDetails[]> {
  const { data } = await backendApi.get<SubmissionWithDetails[]>(
    `/assignments/${assignmentId}/submissions`
  );
  return data;
}

export async function fetchStudentSubmissions(studentId: string): Promise<SubmissionWithDetails[]> {
  const { data } = await backendApi.get<SubmissionWithDetails[]>(
    `/assignments/submissions/student/${studentId}`
  );
  return data;
}

/**
 * OUTBOUND only. `text_content` IS the DTO contract on the write side
 * (save-draft.dto.ts:18, create-submission.dto.ts:18); the backend maps it to
 * the `submission_text` column. The RESPONSE never carries `text_content`.
 */
export interface SubmissionPayload {
  text_content?: string;
  submission_notes?: string;
}

/** Form state a student fills in before submitting an assignment. */
export interface SubmissionFormData extends SubmissionPayload {
  assignment_id: string;
}

export async function submitAssignment(
  assignmentId: string,
  submissionData: SubmissionPayload
): Promise<AssignmentSubmission> {
  const { data } = await backendApi.post<AssignmentSubmission>(
    `/assignments/${assignmentId}/submit`,
    submissionData
  );
  return data;
}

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

/** One key per logical upload; a transport retry reuses the same request config. */
const newUploadKey = () => `assignment-upload:${crypto.randomUUID()}`;

export async function uploadAssignmentFile(
  assignmentId: string,
  file: File
): Promise<UploadedFileRecord> {
  const formData = new FormData();
  formData.append('file', file);
  const { data } = await backendApi.post<UploadedFileRecord>(
    `/assignments/${assignmentId}/files`,
    formData,
    { headers: { 'Content-Type': 'multipart/form-data', 'Idempotency-Key': newUploadKey() } }
  );
  return data;
}

export async function uploadSubmissionFile(
  submissionId: string,
  file: File
): Promise<UploadedFileRecord> {
  const formData = new FormData();
  formData.append('file', file);
  const { data } = await backendApi.post<UploadedFileRecord>(
    `/assignments/submissions/${submissionId}/files`,
    formData,
    { headers: { 'Content-Type': 'multipart/form-data', 'Idempotency-Key': newUploadKey() } }
  );
  return data;
}

export async function deleteAssignmentFile(fileId: string): Promise<void> {
  await backendApi.delete(`/assignments/files/${fileId}`);
}

export async function deleteSubmissionFile(fileId: string): Promise<void> {
  await backendApi.delete(`/assignments/submissions/files/${fileId}`);
}
