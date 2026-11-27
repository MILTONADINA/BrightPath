import {
  assert,
  assertEquals,
  assertRejects,
} from "https://deno.land/std@0.220.0/assert/mod.ts";
import {
  fetchAllStudentGrades,
  studentGradePage,
  StudentGradeQuery,
} from "./grade-entries.ts";

Deno.test("c49:3 reads cumulative grades past the PostgREST cap", async () => {
  const rows = Array.from({ length: 1001 }, (_, id) => ({
    id: String(id).padStart(4, "0"),
  }));
  const cursors: Array<string | null> = [];
  const result = await fetchAllStudentGrades((afterId, _cutoff, size) => {
    cursors.push(afterId);
    return Promise.resolve({
      data: rows.filter((row) => afterId === null || row.id > afterId).slice(
        0,
        size,
      ),
      error: null,
    });
  });

  assertEquals(result.length, 1001);
  assertEquals(cursors, [null, "0499", "0999", null, "0499", "0999"]);
});

Deno.test("grade page is stable, tenant-scoped, live, and optionally term-bound", async () => {
  const calls: unknown[][] = [];
  const query: StudentGradeQuery<never> = {
    eq(column, value) {
      calls.push(["eq", column, value]);
      return query;
    },
    is(column, value) {
      calls.push(["is", column, value]);
      return query;
    },
    gt(column, value) {
      calls.push(["gt", column, value]);
      return query;
    },
    lte(column, value) {
      calls.push(["lte", column, value]);
      return query;
    },
    order(column, value) {
      calls.push(["order", column, value]);
      return query;
    },
    limit(count) {
      calls.push(["limit", count]);
      return Promise.resolve({ data: [], error: null });
    },
  };

  await studentGradePage(() => query, {
    studentId: "student-1",
    tenantId: "tenant-1",
    termId: "term-1",
  })(null, "2026-08-25T00:00:00.000Z", 500);
  assertEquals(calls, [
    ["eq", "student_id", "student-1"],
    ["eq", "tenant_id", "tenant-1"],
    ["is", "deleted_at", null],
    ["lte", "created_at", "2026-08-25T00:00:00.000Z"],
    ["eq", "term_id", "term-1"],
    ["order", "id", { ascending: true }],
    ["limit", 500],
  ]);
});

Deno.test("a failed grade page is never published as a complete report", async () => {
  await assertRejects(
    () =>
      fetchAllStudentGrades(() =>
        Promise.resolve({
          data: null,
          error: { message: "grades unavailable" },
        })
      ),
    Error,
    "Stable report query failed",
  );
});

Deno.test("INV-CONTRACT-031: a live-assessment embed adds the tombstone predicate", async () => {
  const calls: unknown[][] = [];
  const query: StudentGradeQuery<never> = {
    eq() {
      return query;
    },
    is(column, value) {
      calls.push([column, value]);
      return query;
    },
    gt() {
      return query;
    },
    lte() {
      return query;
    },
    order() {
      return query;
    },
    limit() {
      return Promise.resolve({ data: [], error: null });
    },
  };
  await studentGradePage(() => query, {
    studentId: "s",
    tenantId: "t",
    liveAssessmentEmbed: "assessment",
  })(null, "2026-08-25T00:00:00.000Z", 500);
  assertEquals(calls, [["deleted_at", null], ["assessment.deleted_at", null]]);
});

Deno.test("INV-CONTRACT-031: generate-student-report inner-joins live assessments", async () => {
  const source = await Deno.readTextFile(new URL("./index.ts", import.meta.url));
  assert(source.includes("assessment:assessments!inner(name, type, status, weight)"));
  assert(source.includes('liveAssessmentEmbed: "assessment"'));
});
