// Regression tests: download-submissions queried columns that do not exist in
// the real schema, so PostgREST rejected every SELECT and the function 404'd on
// EVERY request (dead function).
//
// Confirmed schema facts (supabase/migrations/20260117000000_baseline.sql):
//   - assignment_submissions.assignment_id FK-references lms_assignments
//     (assignment_submissions_assignment_id_fkey), NOT the legacy `assignments`
//     table. lms_assignments owns `created_by`, `title`, `tenant_id`.
//   - assignment_submissions has `submission_text` (NOT `text_content`).
//   - submission_files has `file_path` (NOT `storage_path`).
//
// These static assertions parse the actual column lists out of the baseline
// migration and assert the function only references columns that exist. They
// fail against the pre-fix source (assignments / created_by-on-assignments /
// text_content / storage_path) and lock the column contract.
//
// Run: deno test --allow-read supabase/functions/download-submissions/index_test.ts
import {
  assert,
  assertEquals,
  assertFalse,
  assertThrows,
} from "https://deno.land/std@0.220.0/assert/mod.ts";
import {
  requireSubmissionArchiveFile,
  SubmissionArchiveDownloadError,
} from "./archive-download.ts";

const indexSrc = await Deno.readTextFile(
  new URL("./index.ts", import.meta.url),
);
const collectSrc = await Deno.readTextFile(
  new URL("./submission-collect.ts", import.meta.url),
);
// The submission/student/file reads moved into submission-collect.ts (F1161 +
// F1162), so the column contract is asserted over the whole function.
const src = `${indexSrc}\n${collectSrc}`;

const MIGRATION_URL = new URL(
  "../../migrations/20260117000000_baseline.sql",
  import.meta.url,
);
const migration = await Deno.readTextFile(MIGRATION_URL);

/** Extract the column names declared in `CREATE TABLE "public"."<name>" (...)`. */
function columnsOf(table: string): Set<string> {
  const re = new RegExp(
    `CREATE TABLE "public"\\."${table}" \\(([\\s\\S]*?)\\n\\);`,
  );
  const m = migration.match(re);
  assert(m, `migration must declare table ${table}`);
  const cols = new Set<string>();
  for (const line of m![1].split("\n")) {
    const cm = line.match(/^\s*"([a-z_]+)"\s+/);
    if (cm) cols.add(cm[1]);
  }
  assert(cols.size > 0, `parsed no columns for ${table}`);
  return cols;
}

const lmsAssignmentCols = columnsOf("lms_assignments");
const submissionCols = columnsOf("assignment_submissions");
const fileCols = columnsOf("submission_files");

Deno.test("queries lms_assignments (FK target), not the legacy assignments table", () => {
  assert(
    src.includes('.from("lms_assignments")'),
    "must read lms_assignments — the table assignment_submissions.assignment_id references",
  );
  assertFalse(
    src.includes('.from("assignments")'),
    "must NOT read the legacy `assignments` table (lacks created_by; wrong FK target)",
  );
});

Deno.test("assignment SELECT references only real lms_assignments columns", () => {
  for (const col of ["id", "title", "created_by", "tenant_id"]) {
    assert(
      lmsAssignmentCols.has(col),
      `lms_assignments must have column ${col}`,
    );
    assert(
      src.includes(col),
      `function must reference lms_assignments.${col}`,
    );
  }
  // The creator check must compare against an existing column.
  assert(
    src.includes("assignment.created_by === caller.userId"),
    "creator check must use the real created_by column",
  );
});

Deno.test("submission SELECT uses submission_text, not text_content", () => {
  assert(submissionCols.has("submission_text"));
  assertFalse(
    submissionCols.has("text_content"),
    "schema has no text_content column",
  );
  assert(
    src.includes("submission_text"),
    "function must select the real submission_text column",
  );
  assertFalse(
    src.includes("text_content"),
    "function must not reference the non-existent text_content column",
  );
});

Deno.test("INV-CONTRACT-006: canonical file_urls are represented in archive metadata", () => {
  assert(submissionCols.has("file_urls"));
  assert(
    collectSrc.includes("submission_text, file_urls") &&
      indexSrc.includes("file_urls: Array.isArray(submission.file_urls)"),
    "the complete archive must retain canonical submission URLs in its manifest",
  );
});

Deno.test("INV-TENANCY-004: student identity comes from the scoped base row", () => {
  const studentsAt = collectSrc.indexOf('.from("students")');
  const studentsQuery = collectSrc.slice(studentsAt, studentsAt + 650);
  assert(studentsAt >= 0);
  assert(
    studentsQuery.includes("first_name, last_name") &&
      studentsQuery.includes('.eq("tenant_id", args.tenantId)'),
  );
  assertFalse(
    studentsQuery.includes("profile:profiles"),
    "an unscoped service-role profile embed can disclose another tenant",
  );
});

Deno.test("submission_files SELECT + download use file_path, not storage_path", () => {
  assert(fileCols.has("file_path"));
  assertFalse(
    fileCols.has("storage_path"),
    "schema has no storage_path column",
  );
  assert(
    src.includes("file_path"),
    "function must select + download via the real file_path column",
  );
  assertFalse(
    src.includes("storage_path"),
    "function must not reference the non-existent storage_path column",
  );
});

Deno.test("submission downloads use the active-profile caller resolver", () => {
  assert(
    src.includes("resolveCallerTenant(req)"),
    "a bare auth.getUser check lets suspended users keep downloading submissions",
  );
  assert(
    src.includes("assignment.tenant_id !== caller.tenantId"),
    "service-role assignment reads must reject a caller from another tenant",
  );
});

Deno.test("submission attachments are read from the canonical uploads bucket", () => {
  assert(
    /\.storage\s*\.from\("uploads"\)/.test(src),
    "the assignment upload service persists every submission attachment in uploads",
  );
  assertFalse(
    src.includes('.from("submissions")'),
    "there is no current submission uploader for a submissions bucket",
  );
});

// F1161 + F1162: the submissions read runs under the service-role key, so the
// only tenant isolation is an explicit predicate, and the only completeness
// guarantee is deterministic paging under PostgREST's max_rows ceiling.
Deno.test("the archive is built from the tenant-scoped, paginated collector", () => {
  assert(
    indexSrc.includes("collectStableSubmissionArchiveInput(supabase, {") &&
      indexSrc.includes("tenantId: caller.tenantId"),
    "index must build the archive from the tenant-scoped collector",
  );
  assertFalse(
    /\.from\("assignment_submissions"\)/.test(indexSrc),
    "index must not read submissions directly (that read bypassed tenant scope + paging)",
  );
  assertFalse(
    /files:submission_files\(|student:students\(/.test(indexSrc),
    "child rows must come from separately tenant-scoped queries, not unscoped embeds",
  );

  for (
    const table of ["assignment_submissions", "students", "submission_files"]
  ) {
    const at = collectSrc.indexOf(`.from("${table}")`);
    assert(at >= 0, `collector must read ${table}`);
    const query = collectSrc.slice(at, at + 600);
    assert(
      /\.eq\("tenant_id", args\.tenantId\)/.test(query),
      `${table} read must carry an explicit tenant_id predicate`,
    );
    assert(
      /\.order\("id", \{ ascending: true \}\)/.test(query) &&
        /\.range\(from, to\)/.test(query),
      `${table} read must page deterministically (order + range)`,
    );
  }
  assert(
    collectSrc.includes('from "../_shared/paginated-read.ts"') &&
      collectSrc.includes("fetchAllPaginatedRows"),
    "paging must use the shared helper that throws instead of truncating",
  );
});

Deno.test("a missing attachment aborts before the archive can report HTTP 200", () => {
  const downloadAt = src.indexOf(".download(file.file_path)");
  const requireAt = src.indexOf("requireSubmissionArchiveFile(", downloadAt);
  const zipAt = src.indexOf("zip.generateAsync", downloadAt);
  const successAt = src.indexOf("status: 200", zipAt);
  assert(
    downloadAt >= 0 && requireAt > downloadAt && zipAt > requireAt &&
      successAt > zipAt,
    "every storage result must be required before ZIP generation and success",
  );
});

Deno.test("successful attachment downloads remain available to the ZIP writer", () => {
  const blob = { arrayBuffer: () => Promise.resolve(new ArrayBuffer(1)) };
  assertEquals(
    requireSubmissionArchiveFile({ data: blob, error: null }, "file-1"),
    blob,
  );
});

Deno.test("storage errors and missing blobs both fail the whole archive", () => {
  for (
    const result of [
      { data: null, error: { message: "object not found" } },
      { data: null, error: null },
    ]
  ) {
    assertThrows(
      () => requireSubmissionArchiveFile(result, "file-1"),
      SubmissionArchiveDownloadError,
      "file-1",
    );
  }
});
