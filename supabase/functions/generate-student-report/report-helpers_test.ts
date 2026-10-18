// Regression test for the dead generate-student-report read path (R-edge):
//   1. The embedded select previously asked for profiles.first_name/last_name —
//      columns that DON'T EXIST on `profiles` (only full_name). PostgREST 42703
//      → studentError truthy → every request 404'd. The name now comes from the
//      students row (first_name/last_name), so buildStudentName must produce a
//      real name from those columns.
//   2. callerRole was read from a non-existent `profiles.role` column → always
//      null → the privileged-staff authZ branch was dead. Roles now come from
//      user_roles rows — and are consumed RAW: the selectCallerRole ranking
//      that replaced it was itself the next defect (a hierarchy level is not a
//      capability, and collapsing many rows to one discarded the per-row
//      organization_id that confines a school-scoped role to its own school).
//
// Run: deno test supabase/functions/generate-student-report/report-helpers_test.ts
import {
  assert,
  assertEquals,
} from "https://deno.land/std@0.220.0/assert/mod.ts";
import { hasReportCardStaffAccess } from "../generate-report-card/report-card-authz.ts";
import {
  buildRemarks,
  buildStudentName,
  calculateAcademicAverages,
} from "./report-helpers.ts";

Deno.test("calculateAcademicAverages: normalizes mixed assessment scales", () => {
  const summary = calculateAcademicAverages([
    {
      marks_obtained: "40.00",
      max_marks: 50,
      percentage: "80.00",
      subject: { name: "Mathematics" },
    },
    {
      marks_obtained: "80.00",
      max_marks: 100,
      percentage: "80.00",
      subject: { name: "Mathematics" },
    },
  ]);

  assertEquals(summary.overallAverage, 80);
  assertEquals(summary.subjects, [{
    subject: "Mathematics",
    average: 80,
    gradeCount: 2,
  }]);
});

Deno.test("calculateAcademicAverages: falls back to marks/max and skips unusable grades", () => {
  const summary = calculateAcademicAverages([
    {
      marks_obtained: "30.00",
      max_marks: 40,
      percentage: null,
      subject: { name: "Science" },
    },
    {
      marks_obtained: "not-a-number",
      max_marks: 0,
      percentage: null,
      subject: { name: "Science" },
    },
  ]);

  assertEquals(summary.overallAverage, 75);
  assertEquals(summary.subjects, [{
    subject: "Science",
    average: 75,
    gradeCount: 1,
  }]);
});

Deno.test("INV-CONTRACT-006: subject averages apply assessment weights", () => {
  // Same defect the printed report card carried. Unweighted, this answers
  // Mathematics 75 and an overall of 72.5; buildCardData answers 65 and 67.5.
  const summary = calculateAcademicAverages([
    {
      subject_id: "sub-math",
      marks_obtained: "50.00",
      max_marks: 100,
      percentage: "50.00",
      subject: { name: "Mathematics" },
      assessment: { weight: "70.00" },
    },
    {
      subject_id: "sub-math",
      marks_obtained: "100.00",
      max_marks: 100,
      percentage: "100.00",
      subject: { name: "Mathematics" },
      assessment: { weight: "30.00" },
    },
    {
      subject_id: "sub-eng",
      marks_obtained: "70.00",
      max_marks: 100,
      percentage: "70.00",
      subject: { name: "English" },
    },
  ]);

  assertEquals(summary.subjects, [
    { subject: "Mathematics", average: 65, gradeCount: 2 },
    { subject: "English", average: 70, gradeCount: 1 },
  ]);
  assertEquals(summary.overallAverage, 67.5);
});

Deno.test("INV-CONTRACT-006: two subjects sharing a name stay two subjects", () => {
  const summary = calculateAcademicAverages([
    {
      subject_id: "sub-a",
      percentage: "40.00",
      marks_obtained: "40.00",
      max_marks: 100,
      subject: { name: "Design" },
    },
    {
      subject_id: "sub-b",
      percentage: "80.00",
      marks_obtained: "80.00",
      max_marks: 100,
      subject: { name: "Design" },
    },
  ]);
  assertEquals(summary.subjects.length, 2);
  assertEquals(summary.overallAverage, 60);
});

Deno.test("INV-CONTRACT-006: the report projects assessments.weight and subject_id", async () => {
  const source = await Deno.readTextFile(
    new URL("./index.ts", import.meta.url),
  );
  assert(
    source.includes("assessment:assessments!inner(name, type, status, weight)"),
    "the weighted mean needs assessments.weight in the projection",
  );
  assert(source.includes("subject_id,"));
});

Deno.test("buildStudentName: builds from the students row first_name/last_name", () => {
  assertEquals(
    buildStudentName({ first_name: "Ada", last_name: "Obi" }),
    "Ada Obi",
  );
});

Deno.test("buildStudentName: falls back to profile.full_name when student names are blank", () => {
  assertEquals(
    buildStudentName({
      first_name: "",
      last_name: null,
      profile: { full_name: "Ada Obi" },
    }),
    "Ada Obi",
  );
});

Deno.test("buildStudentName: never references first_name/last_name on profile", () => {
  // Returns "" rather than throwing / leaking, proving the name does NOT come
  // from the non-existent profiles.first_name/last_name columns.
  assertEquals(buildStudentName({ profile: { full_name: null } }), "");
  assertEquals(buildStudentName({}), "");
});

// The staff half of the authZ gate is an academic-records CAPABILITY scoped to
// the student's school, not a hierarchy rank. `getRoleLevel(role) <=
// MAX_INVITER_LEVEL` (35) admitted every money/ops role at or above rank 35 —
// and even vendor at rank 1 — to any student's grades, attendance and remarks.
Deno.test("staff gate: admits an academic role for the student's school", () => {
  const ORG = "org-a";
  assert(
    hasReportCardStaffAccess(
      [{ role: "principal", organization_id: ORG }],
      ORG,
    ),
  );
  // A NULL organization_id role row is explicitly tenant-wide.
  assert(
    hasReportCardStaffAccess([{ role: "admin", organization_id: null }], ORG),
  );
});

Deno.test("staff gate: REGRESSION refuses money/ops roles that out-rank 35", () => {
  const ORG = "org-a";
  for (
    const role of [
      "bursar",
      "finance",
      "accountant",
      "university_bursar",
      "vendor",
      "platform_admin",
      "games_master",
      "discipline_master",
      "industrial_liaison",
      "attachment_coordinator",
    ]
  ) {
    assertEquals(
      hasReportCardStaffAccess([{ role, organization_id: null }], ORG),
      false,
      `${role} must not read a student's academic record`,
    );
  }
});

Deno.test("staff gate: REGRESSION confines a school-scoped role to its school", () => {
  assertEquals(
    hasReportCardStaffAccess(
      [{ role: "principal", organization_id: "org-b" }],
      "org-a",
    ),
    false,
  );
});

Deno.test("staff gate: fail-closed for empty / null / missing roles", () => {
  assertEquals(hasReportCardStaffAccess([], "org-a"), false);
  assertEquals(hasReportCardStaffAccess(null, "org-a"), false);
  assertEquals(hasReportCardStaffAccess(undefined, "org-a"), false);
  assertEquals(hasReportCardStaffAccess([{ role: null }], "org-a"), false);
  // A student is never staff — the ownership branch handles their own record.
  assertEquals(hasReportCardStaffAccess([{ role: "student" }], "org-a"), false);
});

// Remarks are sourced from grades.remarks (the `student_remarks` table does not
// exist). buildRemarks projects only grades that carry a non-empty remark.
Deno.test("buildRemarks: projects non-empty grade remarks, most-recent first", () => {
  const out = buildRemarks([
    {
      remarks: "Excellent progress",
      entered_at: "2026-01-10T00:00:00Z",
      subject: { name: "Math" },
      assessment: { name: "Midterm" },
    },
    {
      remarks: "Needs improvement",
      entered_at: "2026-03-01T00:00:00Z",
      subject: { name: "English" },
      assessment: { name: "Final" },
    },
  ]);
  assertEquals(out.length, 2);
  // Most recent (March) first.
  assertEquals(out[0].subject, "English");
  assertEquals(out[0].remark, "Needs improvement");
  assertEquals(out[0].assessment, "Final");
  assertEquals(out[0].date, "2026-03-01T00:00:00Z");
  assertEquals(out[1].subject, "Math");
});

Deno.test("buildRemarks: skips null/blank remarks and missing relations", () => {
  const out = buildRemarks([
    { remarks: null, subject: { name: "Math" } },
    { remarks: "   ", subject: { name: "English" } },
    { remarks: "Good", entered_at: null },
  ]);
  assertEquals(out.length, 1);
  assertEquals(out[0].remark, "Good");
  assertEquals(out[0].subject, "Unknown");
  assertEquals(out[0].assessment, "");
  assertEquals(out[0].date, null);
});

Deno.test("buildRemarks: caps at the limit and tolerates null/undefined input", () => {
  assertEquals(buildRemarks(null), []);
  assertEquals(buildRemarks(undefined), []);
  const many = Array.from({ length: 8 }, (_, i) => ({
    remarks: `r${i}`,
    entered_at: `2026-01-0${i + 1}T00:00:00Z`,
  }));
  assertEquals(buildRemarks(many).length, 5);
  assertEquals(buildRemarks(many, 2).length, 2);
});
