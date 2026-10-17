// Behavioural regressions for the two defects that made this function useless
// in production while every existing test stayed green:
//
//   INV-CONTRACT-008 — `.select("tenant_id, school_id")` asked for a column the
//     applied DDL had dropped. PostgREST answers 42703 for the WHOLE select, so
//     `profileError` was truthy on every request and the handler returned
//     400 "No tenant context" to every tenant. The pre-existing handler_test
//     never caught it because its mock resolves any select regardless of the
//     columns named; the mock below enforces the applied column set instead.
//
//   INV-TRUTH-006 — the five report branches paged an unbounded accumulation.
//     The grades branch takes no filters at all, so its total is a pure
//     function of tenant size: complete array, or dead isolate. Now it is a
//     stated 413.
//
// Run:
//   deno test --no-lock --no-check --allow-all \
//     supabase/functions/generate-pdf-report/report-contract_test.ts
import {
  assert,
  assertEquals,
} from "https://deno.land/std@0.220.0/assert/mod.ts";
import { createGeneratePdfReportHandler } from "./index.ts";

/** The applied public.profiles columns (backend/prisma/applied-ddl.sql). */
const APPLIED_PROFILE_COLUMNS = new Set([
  "id",
  "tenant_id",
  "organization_id",
  "full_name",
  "email",
  "phone",
  "gender",
  "avatar_url",
  "status",
  "onboarding_complete",
  "archived_at",
  "created_at",
  "updated_at",
  "consents",
  "email_verified",
  "must_change_password",
]);

type QueryResult = { data: unknown; error: unknown };

/**
 * A PostgREST-shaped mock: an unknown column errors the ENTIRE query with
 * 42703, exactly as the database does. Resolving a select the database would
 * reject is what let this defect ship.
 */
function query(result: QueryResult, table: string) {
  let current = result;
  const chain: Record<string, unknown> = {};
  for (
    const method of [
      "eq",
      "in",
      "is",
      "order",
      "limit",
      "range",
      "single",
      "maybeSingle",
    ]
  ) {
    chain[method] = () => chain;
  }
  chain.select = (columns?: string) => {
    if (table === "profiles" && typeof columns === "string") {
      const unknownColumn = columns
        .split(",")
        .map((column) => column.trim())
        .find((column) =>
          column !== "*" && column !== "" &&
          !APPLIED_PROFILE_COLUMNS.has(column)
        );
      if (unknownColumn) {
        current = {
          data: null,
          error: {
            code: "42703",
            message: `column profiles.${unknownColumn} does not exist`,
          },
        };
      }
    }
    return chain;
  };
  chain.then = (resolve: (value: QueryResult) => unknown) =>
    Promise.resolve(current).then(resolve);
  return chain;
}

function clientFor(results: Record<string, QueryResult[]>) {
  return {
    auth: {
      getUser: () =>
        Promise.resolve({ data: { user: { id: "report-user-tagged" } } }),
    },
    from: (table: string) => {
      const result = results[table]?.shift();
      if (!result) throw new Error(`Unexpected table read: ${table}`);
      return query(result, table);
    },
  };
}

function handler(results: Record<string, QueryResult[]>) {
  const client = clientFor({
    profiles: [{ data: { tenant_id: "tenant-tagged" }, error: null }],
    user_roles: [{ data: [{ role: "admin" }], error: null }],
    tenants: [{ data: { timezone: "Africa/Nairobi" }, error: null }],
    ...results,
  });
  return createGeneratePdfReportHandler({
    createClient: (() => client) as never,
    resolveCaller: () =>
      Promise.resolve({
        userId: "report-user-tagged",
        tenantId: "tenant-tagged",
      }) as never,
    now: () => new Date("2026-08-21T00:00:00.000Z"),
  });
}

function request(type: string) {
  return new Request("https://example.test/generate-pdf-report", {
    method: "POST",
    headers: {
      Authorization: "Bearer tagged-token",
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ type, format: "html" }),
  });
}

Deno.test("the caller's tenant resolves against the APPLIED profiles columns", async () => {
  const response = await handler({
    students: [
      { data: [], error: null },
      { data: [], error: null },
      { data: [], error: null },
    ],
  })(request("student_list"));
  const body = await response.json();

  // Pre-fix this was 400 { error: "No tenant context" } for every tenant,
  // because the select named a column the applied schema had dropped.
  assertEquals(response.status, 200);
  assertEquals(body.success, true);
  assertEquals(body.title, "Student List Report");
});

Deno.test("a tenant-sized grades report is refused, not paged to death", async () => {
  // Every page comes back full, forever — a tenant with more grades than the
  // ceiling. The pre-fix loop had no exit but memory exhaustion.
  const fullPage = {
    get data() {
      return Array.from({ length: 1000 }, (_, index) => ({ id: index }));
    },
    error: null,
  };
  const pages: QueryResult[] = Array.from({ length: 400 }, () => fullPage);
  const response = await handler({ grades: pages })(request("grades"));
  const body = await response.json();

  assertEquals(response.status, 413);
  assertEquals(
    body.error,
    "This report is too large to generate; narrow the requested range",
  );
  // Never a partial answer dressed up as the whole truth.
  assertEquals("success" in body, false);
  assertEquals("reportHtml" in body, false);
  assert(pages.length > 0, "the mock must not have been exhausted");
});
