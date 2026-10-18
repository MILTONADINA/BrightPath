// Regression test for the read-path bugs in get-class-performance:
//   1. Grades were selected as `score` (a column that DOESN'T EXIST on `grades`
//      — the mark is `marks_obtained`, the 0-100 figure is `percentage`).
//      PostgREST 42703 → 500. The stats now derive from `percentage`, coercing
//      the DECIMAL string to Number.
//   2. The role gate read a non-existent `profiles.role` column → always
//      undefined → 403 for every legitimate caller. The gate now uses
//      anyRolePrivileged over user_roles rows (covered below for completeness).
//   3. The `grades` table DOES have a nullable `deleted_at` column; soft-deleted
//      grades were leaking into the stats. computeClassStats now drops any row
//      with a non-null `deleted_at` (covered below).
//
// Run: deno test supabase/functions/get-class-performance/class-performance-helpers_test.ts
import {
  assert,
  assertEquals,
} from "https://deno.land/std@0.220.0/assert/mod.ts";
import { hasReportCardStaffAccess } from "../generate-report-card/report-card-authz.ts";
import {
  computeClassStats,
  didGradePass,
  toScore,
} from "./class-performance-helpers.ts";

Deno.test("toScore: coerces the DECIMAL `percentage` string to a Number", () => {
  // PostgREST returns DECIMAL columns as strings.
  assertEquals(toScore({ percentage: "72.50" }), 72.5);
  assertEquals(toScore({ percentage: 88 }), 88);
});

Deno.test("toScore: null/missing/non-numeric percentage -> null (never NaN)", () => {
  assertEquals(toScore({ percentage: null }), null);
  assertEquals(toScore({}), null);
  assertEquals(toScore({ percentage: "abc" }), null);
});

Deno.test("computeClassStats: avg/passRate/high/low from `percentage`", () => {
  const stats = computeClassStats(
    [
      { percentage: "80", marks_obtained: "16", max_marks: 20 }, // pass
      { percentage: "40", marks_obtained: "8", max_marks: 20 }, // fail
      { percentage: "60", marks_obtained: "12", max_marks: 20 }, // pass
    ],
    5,
  );
  assertEquals(stats.totalStudents, 5);
  assertEquals(stats.avgScore, "60.0");
  // 2 of 3 >= 50
  assertEquals(stats.passRate, "66.7");
  assertEquals(stats.highestScore, 80);
  assertEquals(stats.lowestScore, 40);
});

Deno.test("computeClassStats: ignores null percentages in the math", () => {
  const stats = computeClassStats(
    [{ percentage: "90" }, { percentage: null }, { percentage: "50" }],
    3,
  );
  assertEquals(stats.avgScore, "70.0");
  assertEquals(stats.passRate, "0.0"); // no authoritative marks => unavailable
  assertEquals(stats.highestScore, 90);
  assertEquals(stats.lowestScore, 50);
});

Deno.test("computeClassStats: excludes soft-deleted grades (non-null deleted_at)", () => {
  const stats = computeClassStats(
    [
      { percentage: "90", marks_obtained: 9, max_marks: 10 }, // live, pass
      {
        percentage: "20",
        marks_obtained: 2,
        max_marks: 10,
        deleted_at: "2026-07-09T00:00:00Z",
      }, // soft-deleted, must be ignored
      { percentage: "70", marks_obtained: 7, max_marks: 10 }, // live, pass
    ],
    3,
  );
  // Only the two live rows count: avg (90+70)/2, both >= 50, no 20 dragging it down.
  assertEquals(stats.avgScore, "80.0");
  assertEquals(stats.passRate, "100.0");
  assertEquals(stats.highestScore, 90);
  assertEquals(stats.lowestScore, 70);
});

Deno.test("pass rule follows assessment marks, not a private percentage cutoff", () => {
  const maxima = new Map([["assessment-20", 20]]);
  const grade = {
    assessment_id: "assessment-20",
    marks_obtained: "9",
    max_marks: 100,
    percentage: "75",
  };
  assertEquals(didGradePass(grade, maxima), false);
  assertEquals(computeClassStats([grade], 1, maxima).passRate, "0.0");
});

Deno.test("computeClassStats: no grades has no fabricated score range", () => {
  const stats = computeClassStats([], 7);
  assertEquals(stats.totalStudents, 7);
  assertEquals(stats.avgScore, "0.0");
  assertEquals(stats.passRate, "0.0");
  assertEquals(stats.highestScore, null);
  assertEquals(stats.lowestScore, null);
});

// The gate used to be `anyRolePrivileged` -> `getRoleLevel(role) <=
// MAX_INVITER_LEVEL` (35). A hierarchy level is a RANKING, not a capability, so
// every money/ops role at or above rank 35 read the full roster and every
// student's marks. It was also organization-blind while user_roles rows are
// school-scoped. It is now the academic-records capability the report-card
// route uses.
Deno.test("role gate: academic-records capability, not a hierarchy rank", () => {
  const ORG = "org-a";
  // Management roles for the right school pass.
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

  // exam_officer IS on the academic-records allowlist deliberately — it is an
  // academic role, not a money/ops one — so it stays admitted.
  assert(
    hasReportCardStaffAccess(
      [{ role: "exam_officer", organization_id: null }],
      ORG,
    ),
  );

  // REGRESSION: money/ops roles that out-rank MAX_INVITER_LEVEL are refused.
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
      `${role} must not read class performance`,
    );
  }

  // REGRESSION: a principal provisioned for another school in the same tenant.
  assertEquals(
    hasReportCardStaffAccess(
      [{ role: "principal", organization_id: "org-b" }],
      ORG,
    ),
    false,
  );

  assertEquals(hasReportCardStaffAccess([{ role: "student" }], ORG), false);
  assertEquals(hasReportCardStaffAccess([], ORG), false);
  assertEquals(hasReportCardStaffAccess(null, ORG), false);
});
