import {
  assert,
  assertEquals,
  assertStringIncludes,
} from "https://deno.land/std@0.220.0/assert/mod.ts";
import {
  createGeneratePdfReportHandler,
  formatTenantReportTimestamp,
} from "./index.ts";

type QueryResult = { data: unknown; error: unknown };

function query(result: QueryResult) {
  const chain: Record<string, unknown> = {};
  for (
    const method of [
      "select",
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
  chain.then = (resolve: (value: QueryResult) => unknown) =>
    Promise.resolve(result).then(resolve);
  return chain;
}

function clientFor(
  reportTable: "students" | "grades" | "attendance_entries",
  reportResult: QueryResult,
) {
  const results: Record<string, QueryResult[]> = {
    profiles: [{
      data: { tenant_id: "tenant-tagged", school_id: "school-tagged" },
      error: null,
    }],
    user_roles: [{ data: [{ role: "admin" }], error: null }],
    tenants: [{ data: { timezone: "Africa/Nairobi" }, error: null }],
    // Authoritative reports require two matching complete materializations.
    [reportTable]: [reportResult, reportResult, reportResult],
  };
  return {
    auth: {
      getUser: () =>
        Promise.resolve({ data: { user: { id: "report-user-tagged" } } }),
    },
    from: (table: string) => {
      const result = results[table]?.shift();
      if (!result) throw new Error(`Unexpected table read: ${table}`);
      return query(result);
    },
  };
}

function request(type: "student_list" | "grades" | "attendance") {
  return new Request("https://example.test/generate-pdf-report", {
    method: "POST",
    headers: {
      Authorization: "Bearer tagged-token",
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ type, format: "html" }),
  });
}

function handler(
  table: "students" | "grades" | "attendance_entries",
  reportResult: QueryResult,
) {
  const client = clientFor(table, reportResult);
  return createGeneratePdfReportHandler({
    createClient: (() => client) as never,
    resolveCaller: () =>
      Promise.resolve({
        userId: "report-user-tagged",
        tenantId: "tenant-tagged",
      }) as never,
    now: () => new Date("2026-08-14T12:34:56.000Z"),
  });
}

Deno.test("student query failure emits 500 and no authoritative artifact", async () => {
  const response = await handler("students", {
    data: null,
    error: { message: "TAGGED_STUDENT_QUERY_FAILURE" },
  })(request("student_list"));
  const body = await response.json();

  assertEquals(response.status, 500);
  assertEquals(body, { error: "Generation failed" });
  assertEquals("success" in body, false);
  assertEquals("reportHtml" in body, false);
  assertEquals(JSON.stringify(body).includes("No records"), false);
});

Deno.test("grades query failure emits 500 and no authoritative artifact", async () => {
  const response = await handler("grades", {
    data: null,
    error: { message: "TAGGED_GRADES_QUERY_FAILURE" },
  })(request("grades"));
  const body = await response.json();

  assertEquals(response.status, 500);
  assertEquals(body, { error: "Generation failed" });
  assertEquals("success" in body, false);
  assertEquals("reportHtml" in body, false);
});

Deno.test("a genuinely empty student query still renders its empty report", async () => {
  const response = await handler("students", { data: [], error: null })(
    request("student_list"),
  );
  const body = await response.json();

  assertEquals(response.status, 200);
  assertEquals(body.success, true);
  assertEquals(body.title, "Student List Report");
  assertEquals(body.data, []);
  assertEquals(body.generated_at, "2026-08-14T12:34:56.000Z");
  assertStringIncludes(body.reportHtml, "No records");
  assertStringIncludes(body.reportHtml, "Records: 0");
});

Deno.test("a fully successful student report preserves tagged data and HTML", async () => {
  const response = await handler("students", {
    data: [{
      id: "student-tagged",
      admission_number: "ADM-TAG-42",
      first_name: "Amina",
      last_name: "Tagged",
    }],
    error: null,
  })(request("student_list"));
  const body = await response.json();

  assertEquals(response.status, 200);
  assertEquals(body.success, true);
  assertEquals(body.data, [{
    admission_number: "ADM-TAG-42",
    name: "Amina Tagged",
  }]);
  assertStringIncludes(body.reportHtml, "ADM-TAG-42");
  assertStringIncludes(body.reportHtml, "Amina Tagged");
  assert(!body.reportHtml.includes("No records"));
});

Deno.test("a genuinely empty grades query still renders its empty report", async () => {
  const response = await handler("grades", { data: [], error: null })(
    request("grades"),
  );
  const body = await response.json();

  assertEquals(response.status, 200);
  assertEquals(body.success, true);
  assertEquals(body.title, "Grades Report");
  assertEquals(body.data, []);
  assertStringIncludes(body.reportHtml, "No records");
  assertStringIncludes(body.reportHtml, "Records: 0");
});

Deno.test("a fully successful grades report preserves tagged artifact content", async () => {
  const response = await handler("grades", {
    data: [{
      student: { first_name: "Amina", last_name: "Tagged" },
      subject: { name: "Mathematics Tagged" },
      letter_grade: "A-TAGGED",
    }],
    error: null,
  })(request("grades"));
  const body = await response.json();

  assertEquals(response.status, 200);
  assertEquals(body.success, true);
  assertEquals(body.data, [{
    student: "Amina Tagged",
    subject: "Mathematics Tagged",
    grade: "A-TAGGED",
  }]);
  assertStringIncludes(body.reportHtml, "Amina Tagged");
  assertStringIncludes(body.reportHtml, "Mathematics Tagged");
  assertStringIncludes(body.reportHtml, "A-TAGGED");
  assert(!body.reportHtml.includes("No records"));
});

Deno.test("INV-CONTRACT-015 rejects pdf instead of returning HTML under a false selector", async () => {
  const response = await handler("grades", { data: [], error: null })(
    new Request("https://example.test/generate-pdf-report", {
      method: "POST",
      headers: {
        Authorization: "Bearer tagged-token",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ type: "grades", format: "pdf" }),
    }),
  );
  assertEquals(response.status, 400);
  assertEquals(await response.json(), {
    error: "Unsupported report format; use html",
  });
});

Deno.test("INV-TIME-001 renders the official stamp in the tenant IANA timezone", () => {
  assertEquals(
    formatTenantReportTimestamp(
      new Date("2026-08-22T21:30:00.000Z"),
      "Africa/Nairobi",
    ),
    "23/08/2026, 00:30:00 (Africa/Nairobi)",
  );
});

Deno.test("BP-ATTENDANCE-CORRECT-001: the attendance report prints the corrected mark", async () => {
  const response = await handler("attendance_entries", {
    data: [{
      id: "attendance-corrected",
      status: "absent",
      organization_id: "school-tagged",
      attendance_entry_corrections: [
        { status: "present", version_no: 2, organization_id: "school-tagged" },
      ],
      student: { first_name: "Amina", last_name: "Tagged" },
      attendance_record: { date: "2026-08-03" },
    }],
    error: null,
  })(request("attendance"));
  const body = await response.json();

  assertEquals(response.status, 200);
  assertEquals(body.data, [{
    student: "Amina Tagged",
    status: "present",
    date: "2026-08-03",
  }]);
});
