// Tenant-scoped, completeness-checked collection of an assignment's submissions.
//
// SECURITY (F1161, cross-tenant child read): the archive query used to filter
// assignment_submissions by `assignment_id` + `status` ONLY. This function runs
// under the service-role key, so RLS cannot filter anything, and
// assignment_submissions is INSERT-able by authenticated users (RLS policy
// assignment_submissions_insert_tenant only checks that the row's OWN tenant_id
// equals the caller's). There is no composite (tenant_id, assignment_id)
// foreign key, so a tenant-B caller who learns a tenant-A assignment UUID can
// insert a row with tenant_id = B and assignment_id = <tenant-A assignment>,
// plus submission_files rows pointing at it. The tenant-A teacher's archive then
// carried the foreign student's name + admission number and the foreign
// attachment bytes. Every read below therefore carries an explicit
// `tenant_id = caller tenant` predicate AND re-asserts it on the returned rows,
// and children are resolved from separately scoped queries keyed on the parent
// ids we already own (never from an unscoped embed).
//
// COMPLETENESS (F1162, silent truncation): the query had no ordering, no range
// and no completeness signal, while supabase/config.toml sets
// `max_rows = 1000`. An assignment with more than 1,000 submissions therefore
// produced a ZIP that silently omitted later students' work and still returned
// HTTP 200. All reads now page deterministically through the shared
// fetchAllPaginatedRows helper (ordered by id, explicit .range), which throws on
// any page error instead of returning a partial set — an outage or a ceiling can
// no longer render as a complete archive.
import { fetchAllPaginatedRows } from "../_shared/paginated-read.ts";

// deno-lint-ignore no-explicit-any
type SubmissionDb = { from(table: string): any };

/** Submission states that belong in a teacher's download. */
export const ARCHIVED_SUBMISSION_STATUSES = [
  "submitted",
  "late",
  "graded",
  "returned",
] as const;

/** Strictly below PostgREST max_rows (1000) so a short page is authoritative. */
export const SUBMISSION_PAGE_SIZE = 500;

/** Keeps `in(...)` filters inside a safe request-URL length. */
export const SUBMISSION_ID_BATCH = 100;

export class SubmissionScopeError extends Error {
  constructor(table: string, rowId: string) {
    super(`${table} row ${rowId} is outside the caller's tenant`);
    this.name = "SubmissionScopeError";
  }
}

export interface SubmissionRow {
  id: string;
  tenant_id: string;
  student_id: string | null;
  status: string | null;
  submission_text: string | null;
  file_urls: unknown;
  submitted_at: string | null;
}

export interface SubmissionStudentRow {
  id: string;
  tenant_id: string;
  admission_number: string | null;
  first_name?: string | null;
  last_name?: string | null;
}

export interface SubmissionFileRow {
  id: string;
  tenant_id: string;
  submission_id: string;
  file_name: string;
  file_path: string | null;
  file_size: number | null;
}

export interface SubmissionArchiveInput {
  submissions: SubmissionRow[];
  students: Map<string, SubmissionStudentRow>;
  filesBySubmission: Map<string, SubmissionFileRow[]>;
}

/** Re-assert tenant ownership on rows a service-role query returned. */
function requireTenant<T extends { id: string; tenant_id: string }>(
  rows: T[],
  tenantId: string,
  table: string,
): T[] {
  for (const row of rows) {
    if (row.tenant_id !== tenantId) {
      throw new SubmissionScopeError(table, row.id);
    }
  }
  return rows;
}

/**
 * Offset pagination is not snapshot-isolated: a concurrent insert can shift page
 * boundaries and repeat a row. Duplicates would silently overwrite entries in
 * the ZIP, so collapse them on id.
 */
function dedupeById<T extends { id: string }>(rows: T[]): T[] {
  const seen = new Set<string>();
  const out: T[] = [];
  for (const row of rows) {
    if (seen.has(row.id)) continue;
    seen.add(row.id);
    out.push(row);
  }
  return out;
}

function batches<T>(values: readonly T[], size: number): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < values.length; i += size) {
    out.push(values.slice(i, i + size));
  }
  return out;
}

/** Every archivable submission of an assignment, tenant-scoped and complete. */
export async function collectAssignmentSubmissions(
  db: SubmissionDb,
  args: { tenantId: string; assignmentId: string },
): Promise<SubmissionRow[]> {
  const rows = await fetchAllPaginatedRows<SubmissionRow>(
    (from, to) =>
      db
        .from("assignment_submissions")
        .select(
          "id, tenant_id, student_id, status, submission_text, file_urls, submitted_at",
        )
        .eq("tenant_id", args.tenantId)
        .eq("assignment_id", args.assignmentId)
        .in("status", [...ARCHIVED_SUBMISSION_STATUSES])
        .order("id", { ascending: true })
        .range(from, to),
    SUBMISSION_PAGE_SIZE,
  );
  return dedupeById(
    requireTenant(rows, args.tenantId, "assignment_submissions"),
  );
}

/**
 * Student identity for the archive folder names, keyed by student id.
 *
 * Soft-deleted (withdrawn) students are deliberately NOT filtered out: academic
 * history is retained by design, so a withdrawn student's submitted work must
 * still carry their real name in the archive.
 */
export async function collectSubmissionStudents(
  db: SubmissionDb,
  args: { tenantId: string; studentIds: readonly string[] },
): Promise<Map<string, SubmissionStudentRow>> {
  const students = new Map<string, SubmissionStudentRow>();
  const ids = [...new Set(args.studentIds)];
  for (const batch of batches(ids, SUBMISSION_ID_BATCH)) {
    const rows = await fetchAllPaginatedRows<SubmissionStudentRow>(
      (from, to) =>
        db
          .from("students")
          .select(
            "id, tenant_id, admission_number, first_name, last_name",
          )
          .eq("tenant_id", args.tenantId)
          .in("id", batch)
          .order("id", { ascending: true })
          .range(from, to),
      SUBMISSION_PAGE_SIZE,
    );
    for (const row of requireTenant(rows, args.tenantId, "students")) {
      students.set(row.id, row);
    }
  }
  return students;
}

/** Declared attachments per submission id, tenant-scoped and complete. */
export async function collectSubmissionFiles(
  db: SubmissionDb,
  args: { tenantId: string; submissionIds: readonly string[] },
): Promise<Map<string, SubmissionFileRow[]>> {
  const filesBySubmission = new Map<string, SubmissionFileRow[]>();
  const ids = [...new Set(args.submissionIds)];
  for (const batch of batches(ids, SUBMISSION_ID_BATCH)) {
    const rows = await fetchAllPaginatedRows<SubmissionFileRow>(
      (from, to) =>
        db
          .from("submission_files")
          .select(
            "id, tenant_id, submission_id, file_name, file_path, file_size",
          )
          .eq("tenant_id", args.tenantId)
          .in("submission_id", batch)
          .order("id", { ascending: true })
          .range(from, to),
      SUBMISSION_PAGE_SIZE,
    );
    const owned = new Set(batch);
    for (
      const row of dedupeById(
        requireTenant(rows, args.tenantId, "submission_files"),
      )
    ) {
      if (!owned.has(row.submission_id)) continue;
      const list = filesBySubmission.get(row.submission_id) ?? [];
      list.push(row);
      filesBySubmission.set(row.submission_id, list);
    }
  }
  return filesBySubmission;
}

/**
 * Single choke point for everything the ZIP is built from. Throws (never
 * returns a partial set) when any page of any read fails or when a returned row
 * escapes the caller's tenant.
 */
export async function collectSubmissionArchiveInput(
  db: SubmissionDb,
  args: { tenantId: string; assignmentId: string },
): Promise<SubmissionArchiveInput> {
  const submissions = await collectAssignmentSubmissions(db, args);
  if (submissions.length === 0) {
    return {
      submissions,
      students: new Map(),
      filesBySubmission: new Map(),
    };
  }
  const [students, filesBySubmission] = await Promise.all([
    collectSubmissionStudents(db, {
      tenantId: args.tenantId,
      studentIds: submissions
        .map((s) => s.student_id)
        .filter((id): id is string => typeof id === "string" && id.length > 0),
    }),
    collectSubmissionFiles(db, {
      tenantId: args.tenantId,
      submissionIds: submissions.map((s) => s.id),
    }),
  ]);
  return { submissions, students, filesBySubmission };
}

export class SubmissionSnapshotChangedError extends Error {
  constructor() {
    super("Submission archive changed while it was being materialized");
    this.name = "SubmissionSnapshotChangedError";
  }
}

function archiveInputEncoding(input: SubmissionArchiveInput): string {
  return JSON.stringify({
    submissions: input.submissions,
    students: [...input.students.entries()].sort(([left], [right]) =>
      left.localeCompare(right)
    ),
    files: [...input.filesBySubmission.entries()]
      .sort(([left], [right]) => left.localeCompare(right)),
  });
}

/**
 * Validate the full cross-table archive materialization. PostgREST pages cannot
 * share a SQL snapshot, so the handler returns only after two consecutive,
 * complete compositions match. Inserts, deletes, and status/attachment changes
 * between pages restart the read; persistent churn fails closed.
 */
export async function collectStableSubmissionArchiveInput(
  db: SubmissionDb,
  args: { tenantId: string; assignmentId: string },
  maxPasses = 3,
): Promise<SubmissionArchiveInput> {
  if (!Number.isInteger(maxPasses) || maxPasses < 2) {
    throw new Error("Stable submission archive reads require two passes");
  }
  let priorEncoding: string | null = null;
  for (let pass = 0; pass < maxPasses; pass++) {
    const current = await collectSubmissionArchiveInput(db, args);
    const encoding = archiveInputEncoding(current);
    if (priorEncoding !== null && encoding === priorEncoding) return current;
    priorEncoding = encoding;
  }
  throw new SubmissionSnapshotChangedError();
}

/**
 * Archive folder identity for a submission's student. A student row that is not
 * in the caller's tenant is simply absent from the map, so the folder falls back
 * to the historical Unknown/N/A labels rather than leaking foreign identity.
 */
export function submissionStudentLabel(
  student: SubmissionStudentRow | undefined,
): { name: string; admissionNumber: string } {
  const name = `${student?.first_name ?? ""} ${student?.last_name ?? ""}`
    .trim();
  return {
    name: name || "Unknown",
    admissionNumber: student?.admission_number || "N/A",
  };
}
