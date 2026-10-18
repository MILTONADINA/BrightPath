// Regression test for R6-12 / R6-13 / R6-27 (+ swept siblings): static guard
// that every service-role REPORT edge function (a) validates the caller's JWT
// (not just header presence) AND (b) tenant-scopes the authoritative lookup it
// keys on a body-supplied id. This walks the real source files and FAILS against
// the pre-fix code, which:
//   - get-attendance-report / get-class-performance: called getUser() but
//     queried by body class_section_id with NO tenant_id filter.
//   - generate-student-report / generate-report-card / generate-receipt-pdf /
//     generate-subscription-invoice-pdf: only checked header presence and read
//     by body studentId / payment_id / invoiceId with NO tenant scoping.
//   - generate-subscription-invoice: only checked header presence then INSERTED
//     a subscription_invoices row for the body-supplied tenantId.
//
// Run: deno test --allow-read supabase/functions/_shared/report-fns-tenant-scope_test.ts
import { assert } from "https://deno.land/std@0.220.0/assert/mod.ts";

const functionsDir = new URL("../", import.meta.url);

async function read(fn: string): Promise<string> {
  return await Deno.readTextFile(new URL(`${fn}/index.ts`, functionsDir));
}

// Functions that derive the tenant from the caller's JWT and 404 cross-tenant.
const TENANT_SCOPED_READERS = [
  "get-attendance-report",
  "get-class-performance",
  "generate-student-report",
  "generate-report-card",
  "generate-receipt-pdf",
  "generate-subscription-invoice-pdf",
];

for (const fn of TENANT_SCOPED_READERS) {
  Deno.test(`R6: ${fn} validates the JWT via resolveCallerTenant (not header presence)`, async () => {
    const src = await read(fn);
    assert(
      src.includes("resolveCallerTenant"),
      `${fn} must call resolveCallerTenant to validate the JWT + derive the tenant`,
    );
  });

  Deno.test(`R6: ${fn} scopes its authoritative lookup by the caller's tenant_id`, async () => {
    const src = await read(fn);
    assert(
      /\.eq\(\s*["']tenant_id["']\s*,\s*tenantId\s*\)/.test(src),
      `${fn} must AND a tenant_id = caller's tenant predicate onto its lookup`,
    );
  });

  Deno.test(`R6: ${fn} no longer leaks RLS via the JWT-in-global-headers anti-pattern`, async () => {
    const src = await read(fn);
    // Passing the JWT in global.headers does NOT subject service-role queries to
    // RLS — it is the exact false-sense-of-security idiom the IDOR relied on.
    assert(
      !/global:\s*\{\s*headers:\s*\{\s*Authorization/.test(src),
      `${fn} must not pass the caller JWT into a service-role client's global.headers`,
    );
  });
}

// Regression: get-class-performance must NOT equate the academic-year id with
// assessments.term_id. term_id references the terms table (a different id space),
// so `.eq('term_id', academicYearId)` always missed and silently emptied the
// per-grade assessment-name/term enrichment. The assessments lookup is already
// scoped by `in(assessmentIds)` + tenant_id; it must carry no term_id predicate.
Deno.test("class-perf: assessment enrichment is not filtered by term_id = academic_year_id", async () => {
  const src = await read("get-class-performance");
  assert(
    !/\.eq\(\s*["']term_id["']\s*,\s*academicYearId\s*\)/.test(src),
    "get-class-performance must not filter assessments.term_id against the academic_year_id (different id space)",
  );
  // The assessments lookup must remain bounded by the graded assessment ids.
  const assessmentRead = src.slice(
    src.indexOf("const assessments ="),
    src.indexOf("const assessmentMap"),
  );
  assert(
    /fetchAllStableKeysetRowsByIdBatches\(\s*assessmentIds/.test(
      assessmentRead,
    ) &&
      /\.in\(\s*["']id["']\s*,\s*batchIds\s*\)/.test(assessmentRead),
    "get-class-performance assessments lookup must batch and scope every page to the graded assessment ids",
  );
});

// Regression for the "wrong table" defect: the per-student attendance status
// (present/absent/late) lives in attendance_entries (student_id + status), NOT
// in attendance_records — which is the per-class/day roster HEADER and has no
// student_id column. The pre-fix code keyed `.from('attendance_records')
// .select('student_id, ...')` and filtered by `created_at`, so PostgREST 500'd
// on every populated class and the date/class filters were wrong. Assert the
// per-student source is attendance_entries, scoped to the section's class_id,
// windowed on the `date` column (not created_at).
Deno.test("get-attendance-report reads per-student status from attendance_entries scoped by class_id + date", async () => {
  const src = await read("get-attendance-report");

  assert(
    /\.from\(\s*["']attendance_entries["']\s*\)/.test(src),
    "must read per-student status from attendance_entries (student_id lives there), not attendance_records",
  );
  assert(
    !/\.from\(\s*["']attendance_records["']\s*\)\s*[\s\S]{0,120}student_id/
      .test(
        src,
      ),
    "must not select student_id off attendance_records — that column does not exist on the roster header",
  );
  assert(
    src.includes("section.class_id") &&
      /attendance_records\.class_id/.test(src),
    "must scope attendance to the section's class_id",
  );
  assert(
    /attendance_records\.date/.test(src) &&
      !/\.gte\(\s*["']created_at["']/.test(src),
    "must window on the `date` column, not the created_at insertion timestamp",
  );
});

// R7-03 (exfiltration vector): generate-subscription-invoice-pdf can mail the
// rendered invoice to a BODY-supplied `email`. The tenant-scoped lookup must run
// BEFORE the invoice is rendered/emailed so a cross-tenant invoiceId 404s and is
// never sent to an attacker-chosen address. Statically assert ordering:
// resolveCallerTenant → tenant-scoped lookup → 404 guard all precede send-email.
Deno.test("R7-03: generate-subscription-invoice-pdf 404s (tenant-scoped) before emailing the invoice", async () => {
  const src = await read("generate-subscription-invoice-pdf");

  const callerIdx = src.indexOf("resolveCallerTenant");
  const scopeIdx = src.search(/\.eq\(\s*["']tenant_id["']\s*,\s*tenantId\s*\)/);
  const notFoundIdx = src.indexOf('"Invoice not found"');
  const sendEmailIdx = src.indexOf('invoke("send-email"');

  assert(callerIdx >= 0, "must validate the caller via resolveCallerTenant");
  assert(scopeIdx >= 0, "must tenant-scope the invoice lookup");
  assert(notFoundIdx >= 0, "must 404 when no row matches the caller's tenant");
  assert(sendEmailIdx >= 0, "exercises the email exfiltration path");

  assert(
    callerIdx < scopeIdx && scopeIdx < notFoundIdx &&
      notFoundIdx < sendEmailIdx,
    "auth + tenant-scoped lookup + 404 guard must all precede the send-email call",
  );
});

// Schema-correctness regression for generate-student-report: the `grades` table
// has NO `exams` relation and NO `score` column (it links to `assessments` via
// assessment_id, carries a direct `term_id` FK, and stores the mark in
// `marks_obtained`). The pre-fix code embedded `exam:exams(...)`, filtered
// `.eq('exam.term_id', termId)`, and averaged `grade.score` — all of which
// resolved to undefined/NaN or errored the read. Assert the corrected shape.
Deno.test("generate-student-report queries grades against the real schema (assessments/term_id/marks_obtained, not exams/score)", async () => {
  const src = await read("generate-student-report");
  const helpers = await Deno.readTextFile(
    new URL("generate-student-report/report-helpers.ts", functionsDir),
  );
  const gradeEntries = await Deno.readTextFile(
    new URL("generate-student-report/grade-entries.ts", functionsDir),
  );
  const currentEnrollment = await Deno.readTextFile(
    new URL("generate-student-report/current-enrollment.ts", functionsDir),
  );

  // No reference to the non-existent `exams` relation or `grade.score`.
  assert(
    !/exam:exams\(/.test(src),
    "must not embed the non-existent `exams` relation on grades",
  );
  assert(
    !/\.eq\(\s*["']exam\.term_id["']/.test(src),
    "must not filter on the broken `exam.term_id` embed path",
  );
  assert(
    !/grade\.score|g\.score/.test(`${src}\n${helpers}`),
    "must not read the non-existent `score` column off grades",
  );

  // Uses the real relation, the direct term_id filter, and marks_obtained.
  assert(
    /assessment:assessments(?:!inner)?\(/.test(src),
    "must embed the real `assessments` relation via assessment_id",
  );
  assert(
    /studentGradePage\([\s\S]{0,180}\.from\(\s*["']grades["']\s*\)[\s\S]{0,180}termId/
      .test(src),
    "must route the grades query and optional term through the tested studentGradePage contract",
  );
  assert(
    /calculateAcademicAverages\(grades\)/.test(src),
    "must route queried grades through the normalized average helper",
  );
  assert(
    /grade\.marks_obtained/.test(helpers) &&
      /grade\.max_marks/.test(helpers) &&
      /grade\.percentage/.test(helpers),
    "average helper must use the real marks/max/percentage columns",
  );

  // The grades read error must no longer be swallowed.
  assert(
    /try\s*\{[\s\S]{0,160}await fetchAllStudentGrades\(/.test(src) &&
      /catch\s*\(gradesError\)/.test(src),
    "must surface the grades query error instead of ignoring it",
  );

  // grades HAS a nullable `deleted_at` column — the read must exclude
  // soft-deleted rows so a purged grade never skews the report averages.
  assert(
    /\.is\(\s*["']deleted_at["']\s*,\s*null\s*\)/.test(gradeEntries),
    "grades query must filter out soft-deleted rows via .is('deleted_at', null)",
  );

  // The student's current class comes from a separate, tenant-scoped read of
  // the real `student_enrollments` table. Keeping it separate lets the query
  // require a live status and soft-delete predicate instead of selecting an
  // arbitrary historical relation row from an embed.
  assert(
    /loadCurrentStudentEnrollment\(/.test(src),
    "must load the current enrollment through the guarded helper",
  );
  assert(
    /\.from\(\s*["']student_enrollments["']\s*\)/.test(currentEnrollment) &&
      /\.eq\(\s*["']tenant_id["']\s*,\s*tenantId\s*\)/.test(
        currentEnrollment,
      ) &&
      /\.in\(\s*["']status["']\s*,\s*\[\.\.\.CURRENT_ENROLLMENT_STATUSES\]\s*\)/
        .test(currentEnrollment) &&
      /\.is\(\s*["']deleted_at["']\s*,\s*null\s*\)/.test(currentEnrollment),
    "current enrollment must be tenant-scoped, live-status-only, and not soft-deleted",
  );
  assert(
    !/:enrollments\(/.test(src),
    "must not embed the non-existent `enrollments` relation (PGRST200 → 404)",
  );
});

// The invoice MINTER is platform-billing: it must require a verified JWT AND the
// platform_admin role before inserting a subscription_invoices row.
Deno.test("R6: generate-subscription-invoice requires a verified JWT + platform_admin", async () => {
  const src = await read("generate-subscription-invoice");
  assert(
    /auth\.getUser\(/.test(src),
    "generate-subscription-invoice must verify the JWT (getUser), not just header presence",
  );
  assert(
    src.includes("platform_admin"),
    "generate-subscription-invoice must require the platform_admin role before minting invoices",
  );
});
