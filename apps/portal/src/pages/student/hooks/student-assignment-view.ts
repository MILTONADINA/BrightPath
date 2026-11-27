/**
 * Boundary mappers from the assignments API types to the student view types
 * in `../types.ts`.
 *
 * `AssignmentWithDetails` / `SubmissionWithDetails` are derived from the
 * generated table rows, which omit fields the NestJS projection adds or that
 * the generated types lag behind on (`status` is projected from
 * `is_published`, `submission_notes`, file `file_name`/`file_url`, ...).
 * Those fields are read here as `unknown` and narrowed, so a field the wire
 * does not carry stays absent instead of being asserted into existence.
 */
import type { AssignmentWithDetails, SubmissionWithDetails } from "@/lib/api/assignments/core";
import type {
  StudentAssignmentFile,
  StudentAssignmentStatus,
  StudentAssignmentSubmissionStatus,
  StudentAssignmentView,
  StudentSubmissionFile,
  StudentSubmissionView,
} from "../types";

const read = (source: object, key: string): unknown => Reflect.get(source, key);

const str = (source: object, key: string): string | undefined => {
  const value = read(source, key);
  return typeof value === "string" ? value : undefined;
};

const num = (source: object, key: string): number | undefined => {
  const value = read(source, key);
  if (typeof value === "number") return value;
  // Prisma Decimal columns serialize to JSON strings.
  if (typeof value === "string" && value.trim() !== "" && Number.isFinite(Number(value))) return Number(value);
  return undefined;
};

const bool = (source: object, key: string): boolean | undefined => {
  const value = read(source, key);
  return typeof value === "boolean" ? value : undefined;
};

const ASSIGNMENT_STATUSES: readonly StudentAssignmentStatus[] = ["draft", "published", "closed", "archived"];
const SUBMISSION_STATUSES: readonly StudentAssignmentSubmissionStatus[] = [
  "draft", "pending", "in_progress", "submitted", "late", "graded", "returned",
];

function assignmentStatus(a: AssignmentWithDetails): StudentAssignmentStatus {
  const wire = str(a, "status");
  const known = ASSIGNMENT_STATUSES.find((s) => s === wire);
  if (known) return known;
  return a.is_published ? "published" : "draft";
}

function assignmentFiles(a: AssignmentWithDetails): StudentAssignmentFile[] {
  const files: unknown = a.files;
  if (!Array.isArray(files)) return [];
  return files.flatMap((f: unknown) => {
    if (typeof f !== "object" || f === null) return [];
    return [{
      id: str(f, "id") ?? "",
      file_name: str(f, "file_name") ?? str(f, "name") ?? "",
      file_url: str(f, "file_url") ?? str(f, "url") ?? null,
      file_size: num(f, "file_size") ?? num(f, "size") ?? 0,
      storage_path: str(f, "storage_path"),
    }];
  });
}

export function toStudentAssignmentView(a: AssignmentWithDetails): StudentAssignmentView {
  const allowedTypes: unknown = read(a, "allowed_file_types");
  return {
    id: a.id,
    title: a.title,
    description: a.description,
    instructions: a.instructions,
    status: assignmentStatus(a),
    assignment_type: str(a, "assignment_type") ?? "",
    // `new Date(null)` is the epoch; keep that rendering for a missing due date.
    due_date: a.due_date ?? new Date(0).toISOString(),
    close_date: str(a, "close_date") ?? null,
    total_points: a.total_points ?? num(a, "max_score") ?? 100,
    passing_points: num(a, "passing_points") ?? null,
    allow_late_submission: a.allow_late_submission ?? false,
    allow_resubmission: bool(a, "allow_resubmission") ?? false,
    late_penalty_percent: a.late_penalty_percent,
    max_late_days: num(a, "max_late_days") ?? null,
    require_text_entry: bool(a, "require_text_entry"),
    require_file_upload: bool(a, "require_file_upload"),
    allowed_file_types: Array.isArray(allowedTypes)
      ? allowedTypes.filter((t): t is string => typeof t === "string")
      : null,
    max_file_size_mb: num(a, "max_file_size_mb") ?? null,
    max_files: num(a, "max_files") ?? null,
    course: a.course ?? null,
    class_section: a.class_section ?? null,
    created_by_profile: a.created_by_profile ?? null,
    files: assignmentFiles(a),
  };
}

function submissionFiles(s: SubmissionWithDetails): StudentSubmissionFile[] {
  const files: unknown = s.files;
  if (!Array.isArray(files)) return [];
  return files.flatMap((f: unknown) => {
    if (typeof f !== "object" || f === null) return [];
    return [{
      id: str(f, "id") ?? "",
      file_name: str(f, "file_name") ?? str(f, "name") ?? "",
      file_url: str(f, "file_url") ?? str(f, "url") ?? null,
      storage_path: str(f, "storage_path") ?? "",
    }];
  });
}

export function toStudentSubmissionView(
  s: SubmissionWithDetails | null | undefined,
): StudentSubmissionView | null {
  if (!s) return null;
  return {
    id: s.id,
    // assignment_submissions.status defaults to 'draft' (schema.prisma).
    status: SUBMISSION_STATUSES.find((st) => st === s.status) ?? "draft",
    score: s.score,
    grade: str(s, "grade") ?? null,
    feedback: s.feedback,
    submission_text: s.submission_text,
    submission_notes: str(s, "submission_notes") ?? null,
    submitted_at: s.submitted_at,
    is_late: bool(s, "is_late"),
    files: submissionFiles(s),
  };
}
