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
import { anyRolePrivileged } from "../generate-pdf-report/report-projection.ts";
import {
  computeClassStats,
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
      { percentage: "80" }, // pass
      { percentage: "40" }, // fail
      { percentage: "60" }, // pass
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
  assertEquals(stats.passRate, "100.0"); // both numeric scores >= 50
  assertEquals(stats.highestScore, 90);
  assertEquals(stats.lowestScore, 50);
});

Deno.test("computeClassStats: excludes soft-deleted grades (non-null deleted_at)", () => {
  const stats = computeClassStats(
    [
      { percentage: "90" }, // live, pass
      { percentage: "20", deleted_at: "2026-07-09T00:00:00Z" }, // soft-deleted, must be ignored
      { percentage: "70" }, // live, pass
    ],
    3,
  );
  // Only the two live rows count: avg (90+70)/2, both >= 50, no 20 dragging it down.
  assertEquals(stats.avgScore, "80.0");
  assertEquals(stats.passRate, "100.0");
  assertEquals(stats.highestScore, 90);
  assertEquals(stats.lowestScore, 70);
});

Deno.test("computeClassStats: no grades -> zeros with 0/100 high/low fallback", () => {
  const stats = computeClassStats([], 7);
  assertEquals(stats.totalStudents, 7);
  assertEquals(stats.avgScore, "0.0");
  assertEquals(stats.passRate, "0.0");
  assertEquals(stats.highestScore, 0);
  assertEquals(stats.lowestScore, 100);
});

Deno.test("role gate: anyRolePrivileged over user_roles (not profiles.role)", () => {
  // A privileged management role passes; non-privileged / empty is denied.
  assert(anyRolePrivileged([{ role: "teacher" }, { role: "principal" }]));
  assertEquals(anyRolePrivileged([{ role: "student" }]), false);
  assertEquals(anyRolePrivileged([]), false);
  assertEquals(anyRolePrivileged(null), false);
});
