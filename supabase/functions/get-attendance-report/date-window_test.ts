// INV-TRUTH-006 behavioural regression: a caller-widened attendance window is
// refused with a stated reason BEFORE any attendance row is read.
//
// Pre-fix, `start_date`/`end_date` passed a presence check and went straight
// into `.gte("attendance_records.date", …)` behind an exhaustive pager, so
// {"start_date":"1900-01-01","end_date":"2999-12-31"} decided how many rows the
// isolate would materialise. Note what the assertions below check: the widened
// request must never reach `attendance_entries` at all.
//
// Run:
//   deno test --no-lock --no-check --allow-all \
//     supabase/functions/get-attendance-report/date-window_test.ts
import {
  assert,
  assertEquals,
} from "https://deno.land/std@0.220.0/assert/mod.ts";
import { createAttendanceReportHandler } from "./index.ts";

type QueryResult = { data: unknown; error: unknown };

const TENANT = "tenant-tagged";

function query(result: QueryResult) {
  const chain: Record<string, unknown> = {};
  for (
    const method of [
      "select",
      "eq",
      "in",
      "is",
      "gte",
      "gt",
      "lte",
      "or",
      "order",
      "limit",
      "range",
      "maybeSingle",
    ]
  ) {
    chain[method] = () => chain;
  }
  chain.then = (resolve: (value: QueryResult) => unknown) =>
    Promise.resolve(result).then(resolve);
  return chain;
}

/** One full page of entries, regenerated per read so pages stay independent. */
function fullEntryPage(page: number): QueryResult {
  return {
    get data() {
      return Array.from({ length: 500 }, (_, index) => ({
        student_id: "student-tagged",
        status: "present",
        id: String(page * 500 + index).padStart(8, "0"),
      }));
    },
    error: null,
  };
}

function handler(
  log: string[],
  entryPages: QueryResult[] = [{
    data: [{
      id: "attendance-tagged",
      student_id: "student-tagged",
      status: "present",
    }],
    error: null,
  }],
) {
  const results: Record<string, QueryResult[]> = {
    user_roles: [{ data: [{ role: "admin" }], error: null }],
    class_sections: [{
      data: {
        id: "section-tagged",
        class_id: "class-tagged",
        classes: { organization_id: null, tenant_id: TENANT },
      },
      error: null,
    }],
    student_enrollments: [{
      data: [{
        id: "enrollment-tagged",
        student_id: "student-tagged",
        students: { profile_id: "profile-tagged" },
      }],
      error: null,
    }],
    profiles: [{
      data: [{ id: "profile-tagged", full_name: "Tagged Learner" }],
      error: null,
    }],
    attendance_entries: entryPages,
  };
  const client = {
    from: (table: string) => {
      log.push(table);
      const queue = results[table];
      const result = queue?.length === 1 ? queue[0] : queue?.shift();
      if (!result) throw new Error(`Unexpected table read: ${table}`);
      return query(result);
    },
  };
  return createAttendanceReportHandler({
    createClient: (() => client) as never,
    resolveCallerTenant: (() =>
      Promise.resolve({ userId: "user-tagged", tenantId: TENANT })) as never,
  });
}

function request(startDate: unknown, endDate: unknown) {
  return new Request("https://example.test/get-attendance-report", {
    method: "POST",
    headers: {
      Authorization: "Bearer tagged-token",
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      class_section_id: "section-tagged",
      start_date: startDate,
      end_date: endDate,
    }),
  });
}

Deno.test("a decade-wide attendance window never reaches the pager", async () => {
  const log: string[] = [];
  const response = await handler(log)(request("1900-01-01", "2999-12-31"));
  const body = await response.json();

  assertEquals(response.status, 400);
  assertEquals(body.success, false);
  assert(
    String(body.error).includes("366"),
    `refusal must state the bound, got: ${body.error}`,
  );
  assertEquals(
    log.includes("attendance_entries"),
    false,
    "the widened window must be refused before any attendance row is read",
  );
});

Deno.test("a malformed date is refused rather than handed to PostgREST", async () => {
  const log: string[] = [];
  const response = await handler(log)(request("2026-02-30", "2026-03-01"));
  const body = await response.json();

  assertEquals(response.status, 400);
  assertEquals(log.includes("attendance_entries"), false);
});

Deno.test("a real term window still produces the report", async () => {
  const log: string[] = [];
  const response = await handler(log)(request("2026-08-01", "2026-08-14"));
  const body = await response.json();

  assertEquals(response.status, 200);
  assertEquals(body.success, true);
  assertEquals(body.data.totalStudents, 1);
  assert(log.includes("attendance_entries"));
});

Deno.test("even a legal window fails closed past the materialisation ceiling", async () => {
  // A legal 366-day window over a section whose entries still exceed the
  // ceiling: the bound inside fetchAllPaginatedRows is the backstop the
  // date-window check is not. Pre-fix this loop had no exit at all.
  const log: string[] = [];
  const response = await handler(
    log,
    Array.from({ length: 1_000 }, (_, page) => fullEntryPage(page)),
  )(request("2026-01-01", "2026-12-31"));
  const body = await response.json();

  assertEquals(response.status, 413);
  assertEquals(body.success, false);
  assertEquals(
    body.error,
    "This report is too large to generate; narrow the requested range",
  );
});
