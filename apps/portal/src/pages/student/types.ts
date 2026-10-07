/**
 * Shared structural prop types for the StudentAssignment* components.
 *
 * These mirror the runtime payload returned by `useAssignment`
 * (`assignmentsApi.fetchAssignmentWithFiles`) and `useStudentSubmission`
 * (`assignmentsApi.fetchStudentSubmission`). The canonical aliases in
 * `@/types/database` (e.g. `AssignmentFile = { name; url; type; size }`)
 * do not match the actual API shape that the components render against —
 * the API returns `file_name`, `file_url`, `file_size`, `storage_path`,
 * etc. So we describe the real shape here.
 *
 * Use these in `StudentAssignmentInfo`, `StudentAssignmentSubmission`, and
 * `StudentAssignmentFeedback` to replace `any` props.
 */

export type StudentAssignmentSubmissionStatus =
  | "pending"
  | "in_progress"
  | "submitted"
  | "late"
  | "graded"
  | "returned";

export type StudentAssignmentStatus =
  | "draft"
  | "published"
  | "closed"
  | "archived";

/**
 * An attachment as the backend read returns it (INV-STORAGE-006): `url` is a
 * short-lived capability minted per read, null when the file may not be
 * served; no storage path is ever sent.
 */
export interface StudentAssignmentFile {
  id: string;
  name: string;
  url: string | null;
  size: number;
  type?: string;
  ingestState?: string;
}

export interface StudentSubmissionFile {
  id: string;
  name: string;
  url: string | null;
  size?: number;
  type?: string;
  ingestState?: string;
}

export interface StudentAssignmentView {
  id: string;
  title: string;
  description?: string | null;
  instructions?: string | null;
  status: StudentAssignmentStatus;
  assignment_type: string;
  due_date: string;
  close_date?: string | null;
  total_points: number;
  passing_points?: number | null;
  allow_late_submission: boolean;
  allow_resubmission: boolean;
  late_penalty_percent?: number | null;
  max_late_days?: number | null;
  require_text_entry?: boolean;
  require_file_upload?: boolean;
  allowed_file_types?: string[] | null;
  max_file_size_mb?: number | null;
  max_files?: number | null;
  course?: { id?: string; name: string } | null;
  class_section?: { id?: string; name: string } | null;
  created_by_profile?: { id?: string; full_name: string } | null;
  files?: StudentAssignmentFile[];
}

export interface StudentSubmissionView {
  id: string;
  status: StudentAssignmentSubmissionStatus;
  score?: number | null;
  grade?: string | null;
  feedback?: string | null;
  /**
   * The WIRE column is `submission_text` (assignment_submissions.submission_text).
   * `text_content` is the REQUEST DTO's name only — save-draft.dto.ts /
   * create-submission.dto.ts translate it to `submission_text` on write and it
   * never comes back. Reading `text_content` off the response meant a saved
   * draft reloaded EMPTY, and the next Save Draft then wrote that empty string
   * over the stored answer.
   */
  submission_text?: string | null;
  submission_notes?: string | null;
  submitted_at?: string | null;
  is_late?: boolean;
  files?: StudentSubmissionFile[];
}
