import {
  assertEquals,
  assertStrictEquals,
} from "https://deno.land/std@0.220.0/assert/mod.ts";

import { loadCurrentStudentEnrollment } from "./current-enrollment.ts";

type QueryResult = { data: unknown; error: unknown };

function recordingClient(result: QueryResult, calls: unknown[][]) {
  const chain: Record<string, unknown> = {};
  for (
    const method of [
      "select",
      "eq",
      "in",
      "is",
      "order",
      "limit",
      "maybeSingle",
    ]
  ) {
    chain[method] = (...args: unknown[]) => {
      calls.push([method, ...args]);
      return method === "maybeSingle" ? Promise.resolve(result) : chain;
    };
  }
  return {
    from(table: string) {
      calls.push(["from", table]);
      return chain;
    },
  };
}

Deno.test("current class lookup requests only live enrollment statuses", async () => {
  const calls: unknown[][] = [];
  const row = {
    class_section: {
      name: "Grade 8 North",
      grade_levels: { name: "Grade 8" },
    },
  };
  const client = recordingClient({ data: row, error: null }, calls);

  const result = await loadCurrentStudentEnrollment(
    client as never,
    "tenant-tagged",
    "student-tagged",
  );

  assertStrictEquals(result.data, row);
  assertEquals(result.error, null);
  assertEquals(calls, [
    ["from", "student_enrollments"],
    ["select", "class_section:class_sections(name, grade_levels(name))"],
    ["eq", "student_id", "student-tagged"],
    ["eq", "tenant_id", "tenant-tagged"],
    ["in", "status", ["active", "enrolled"]],
    ["is", "deleted_at", null],
    ["order", "created_at", { ascending: false }],
    ["order", "id", { ascending: true }],
    ["limit", 1],
    ["maybeSingle"],
  ]);
});

Deno.test("current class lookup preserves a read failure", async () => {
  const error = { message: "TAGGED_CURRENT_ENROLLMENT_FAILURE" };
  const result = await loadCurrentStudentEnrollment(
    recordingClient({ data: null, error }, []) as never,
    "tenant-tagged",
    "student-tagged",
  );

  assertStrictEquals(result.error, error);
  assertEquals(result.data, null);
});
