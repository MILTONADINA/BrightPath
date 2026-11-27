// Gate [52]: get-class-performance filters assessments.deleted_at, which ships
// only in the queued 20261018020000_assessment_soft_delete.sql. Until that is
// applied, the read must fail closed as the named 503 pending-schema response,
// and the live path must keep filtering tombstones.
import {
  assertEquals,
  assertObjectMatch,
} from "https://deno.land/std@0.220.0/assert/mod.ts";
import { createClassPerformanceHandler } from "./index.ts";

type Call = { table: string; method: string; args: unknown[] };
type QueryResult = { data: unknown; error: unknown };

const CHAIN_METHODS = [
  "select",
  "eq",
  "is",
  "gt",
  "in",
  "lte",
  "or",
  "order",
  "limit",
  "range",
  "maybeSingle",
];

function recordingClient(results: Record<string, QueryResult>, calls: Call[]) {
  return {
    from: (table: string) => {
      const chain: Record<string, unknown> = {};
      for (const method of CHAIN_METHODS) {
        chain[method] = (...args: unknown[]) => {
          calls.push({ table, method, args });
          return chain;
        };
      }
      chain.then = (
        resolve: (value: QueryResult) => unknown,
        reject: (reason: unknown) => unknown,
      ) => Promise.resolve(results[table]).then(resolve, reject);
      return chain;
    },
  };
}

function request() {
  return new Request("https://example.test/get-class-performance", {
    method: "POST",
    headers: {
      Authorization: "Bearer tagged-token",
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      class_section_id: "section-tagged",
      academic_year_id: "year-tagged",
    }),
  });
}

const enrollment = {
  id: "enrollment-tagged",
  student_id: "student-tagged",
  students: { id: "student-tagged", profile_id: "profile-tagged" },
};
const grade = {
  id: "grade-tagged",
  percentage: "87.5",
  marks_obtained: "35",
  max_marks: 40,
  student_id: "student-tagged",
  assessment_id: "assessment-tagged",
};

function baseResults(overrides: Record<string, QueryResult>) {
  return {
    user_roles: { data: [{ role: "principal" }], error: null },
    class_sections: { data: { id: "section-tagged" }, error: null },
    student_enrollments: { data: [enrollment], error: null },
    profiles: {
      data: [{ id: "profile-tagged", full_name: "Tagged Learner" }],
      error: null,
    },
    terms: { data: [{ id: "term-tagged" }], error: null },
    grades: { data: [grade], error: null },
    assessments: {
      data: [{
        id: "assessment-tagged",
        name: "Tagged Midterm",
        term_id: "term-tagged",
        max_marks: 40,
      }],
      error: null,
    },
    ...overrides,
  } as Record<string, QueryResult>;
}

function handler(results: Record<string, QueryResult>, calls: Call[]) {
  return createClassPerformanceHandler({
    createClient: (() => recordingClient(results, calls)) as never,
    resolveCallerTenant: (() =>
      Promise.resolve({
        userId: "report-user-tagged",
        tenantId: "tenant-tagged",
      })) as never,
  });
}

const missingDeletedAt = {
  code: "42703",
  message: "column assessments.deleted_at does not exist",
  details: null,
  hint: null,
};

Deno.test("missing assessments.deleted_at column yields the 503 pending-schema response", async () => {
  const calls: Call[] = [];
  const response = await handler(
    baseResults({ assessments: { data: null, error: missingDeletedAt } }),
    calls,
  )(request());
  const body = await response.json();

  assertEquals(response.status, 503);
  assertEquals(body, {
    error: "PENDING_SCHEMA_UNAVAILABLE",
    feature: "class-performance-assessment-soft-delete",
    migration: "20261018020000_assessment_soft_delete.sql",
  });
  assertEquals("data" in body, false);
});

Deno.test("an unrelated 42703 from the assessments read stays a 500, not a pending schema", async () => {
  const calls: Call[] = [];
  const response = await handler(
    baseResults({
      assessments: {
        data: null,
        error: {
          code: "42703",
          message: "column assessments.title does not exist",
        },
      },
    }),
    calls,
  )(request());
  const body = await response.json();

  assertEquals(response.status, 500);
  assertEquals(body, { success: false, error: "Internal server error" });
});

Deno.test("missing assessments.deleted_at column on the grades read yields the 503 response", async () => {
  const calls: Call[] = [];
  const response = await handler(
    baseResults({ grades: { data: null, error: missingDeletedAt } }),
    calls,
  )(request());
  const body = await response.json();

  assertEquals(response.status, 503);
  assertObjectMatch(body, { error: "PENDING_SCHEMA_UNAVAILABLE" });
});

Deno.test("live path still filters tombstoned assessments and grades", async () => {
  const calls: Call[] = [];
  const response = await handler(baseResults({}), calls)(request());
  const body = await response.json();

  assertEquals(response.status, 200);
  assertEquals(body.success, true);
  assertEquals(
    calls.some((c) =>
      c.table === "assessments" &&
      c.method === "is" &&
      c.args[0] === "deleted_at" &&
      c.args[1] === null
    ),
    true,
    "assessments read must keep .is(\"deleted_at\", null)",
  );
  assertEquals(
    calls.some((c) =>
      c.table === "grades" &&
      c.method === "is" &&
      c.args[0] === "assessments.deleted_at" &&
      c.args[1] === null
    ),
    true,
    "grades read must keep .is(\"assessments.deleted_at\", null)",
  );
});
