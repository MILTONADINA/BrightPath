import {
  assert,
  assertEquals,
  assertObjectMatch,
} from "https://deno.land/std@0.220.0/assert/mod.ts";
import { createAttendanceReportHandler } from "./index.ts";

type QueryResult = { data: unknown; error: unknown };

const TENANT = "tenant-tagged";
const ORG_A = "org-A-tagged";
const ORG_B = "org-B-tagged";

function query(result: QueryResult) {
  const chain: Record<string, unknown> = {};
  for (
    const method of [
      "select",
      "eq",
      "is",
      "in",
      "gte",
      "lte",
      "order",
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

function clientFor(results: Record<string, QueryResult[]>, log: string[] = []) {
  return {
    from: (table: string) => {
      log.push(table);
      const result = results[table]?.shift();
      if (!result) throw new Error(`Unexpected table read: ${table}`);
      return query(result);
    },
  };
}

function request() {
  return new Request("https://example.test/get-attendance-report", {
    method: "POST",
    headers: {
      Authorization: "Bearer tagged-token",
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      class_section_id: "section-tagged",
      start_date: "2026-08-01",
      end_date: "2026-08-14",
    }),
  });
}

function handler(results: Record<string, QueryResult[]>, log: string[] = []) {
  const client = clientFor({
    // No organization_id on the role row = explicitly tenant-wide role.
    user_roles: [{ data: [{ role: "admin" }], error: null }],
    class_sections: [{
      data: {
        id: "section-tagged",
        class_id: "class-tagged",
        classes: { organization_id: ORG_B, tenant_id: TENANT },
      },
      error: null,
    }],
    ...results,
  }, log);
  return createAttendanceReportHandler({
    createClient: (() => client) as never,
    resolveCallerTenant: (() =>
      Promise.resolve({
        userId: "report-user-tagged",
        tenantId: TENANT,
      })) as never,
  });
}

/** Roster + attendance fixtures that WOULD leak if the gate let a caller past. */
function rosterFixtures(): Record<string, QueryResult[]> {
  return {
    student_enrollments: [{
      data: [{
        student_id: "student-complete",
        students: { profile_id: "profile-complete" },
      }],
      error: null,
    }],
    profiles: [{
      data: [{ id: "profile-complete", full_name: "Tagged Learner" }],
      error: null,
    }],
    attendance_entries: [{
      data: [{ student_id: "student-complete", status: "present" }],
      error: null,
    }],
  };
}

Deno.test("profile query failure returns 500 and no attendance artifact", async () => {
  const response = await handler({
    student_enrollments: [{
      data: [{
        student_id: "student-tagged",
        students: { id: "student-tagged", profile_id: "profile-tagged" },
      }],
      error: null,
    }],
    profiles: [{
      data: null,
      error: { message: "TAGGED_ATTENDANCE_PROFILE_FAILURE" },
    }],
    attendance_entries: [{ data: [], error: null }],
  })(request());
  const body = await response.json();

  assertEquals(response.status, 500);
  assertEquals(body, { success: false, error: "Internal server error" });
  assertEquals("data" in body, false);
});

Deno.test("genuinely empty enrollment still returns exact zero report", async () => {
  const response = await handler({
    student_enrollments: [{ data: [], error: null }],
  })(request());
  const body = await response.json();

  assertEquals(response.status, 200);
  assertEquals(body, {
    success: true,
    data: {
      totalStudents: 0,
      totalRecords: 0,
      presentCount: 0,
      absentCount: 0,
      lateCount: 0,
      attendanceRate: "0.0",
      studentStats: [],
      profileMap: {},
    },
  });
});

Deno.test("successfully absent profile row remains an explicit N/A", async () => {
  const response = await handler({
    student_enrollments: [{
      data: [{
        student_id: "student-optional-profile",
        students: { profile_id: "profile-not-found" },
      }],
      error: null,
    }],
    profiles: [{ data: [], error: null }],
    attendance_entries: [{
      data: [{ student_id: "student-optional-profile", status: "absent" }],
      error: null,
    }],
  })(request());
  const body = await response.json();

  assertEquals(response.status, 200);
  assertEquals(body.success, true);
  assertObjectMatch(body.data, {
    totalStudents: 1,
    totalRecords: 1,
    absentCount: 1,
    profileMap: {},
  });
  assertEquals(body.data.studentStats, [{
    studentId: "student-optional-profile",
    studentName: "N/A",
    totalDays: 1,
    present: 0,
    absent: 1,
    late: 0,
    rate: "0.0",
  }]);
});

Deno.test("fully enriched attendance report preserves tagged identity and totals", async () => {
  const response = await handler({
    student_enrollments: [{
      data: [{
        student_id: "student-complete",
        students: { profile_id: "profile-complete" },
      }],
      error: null,
    }],
    profiles: [{
      data: [{ id: "profile-complete", full_name: "Tagged Learner" }],
      error: null,
    }],
    attendance_entries: [{
      data: [{ student_id: "student-complete", status: "present" }],
      error: null,
    }],
  })(request());
  const body = await response.json();

  assertEquals(response.status, 200);
  assertEquals(body.success, true);
  assertObjectMatch(body.data, {
    totalStudents: 1,
    totalRecords: 1,
    presentCount: 1,
    attendanceRate: "100.0",
    profileMap: { "profile-complete": "Tagged Learner" },
  });
  assertEquals(body.data.studentStats[0].studentName, "Tagged Learner");
});

// ---------------------------------------------------------------------------
// Cross-organization read (R-edge HIGH). The role gate saw only the role string,
// so an organization-A principal could POST an organization-B class_section_id in
// the same tenant and receive that school's roster names + attendance history.
// ---------------------------------------------------------------------------

Deno.test("REGRESSION: an organization-A principal gets 403 and no organization-B roster", async () => {
  const log: string[] = [];
  const response = await handler({
    user_roles: [{
      data: [{ role: "principal", organization_id: ORG_A }],
      error: null,
    }],
    // The requested section belongs to organization B of the SAME tenant.
    ...rosterFixtures(),
  }, log)(request());
  const body = await response.json();

  assertEquals(response.status, 403);
  assertEquals(body, {
    success: false,
    error:
      "Insufficient privilege to read this class section's attendance report",
  });
  assertEquals("data" in body, false);
  // Nothing about the other school's students may even be read.
  assert(log.length > 0, "expected the handler to have queried something");
  assertEquals(log.includes("student_enrollments"), false);
  assertEquals(log.includes("profiles"), false);
  assertEquals(log.includes("attendance_entries"), false);
});

Deno.test("REGRESSION: an org-bound principal gets 403 when the section has no resolvable organization", async () => {
  const log: string[] = [];
  const response = await handler({
    user_roles: [{
      data: [{ role: "principal", organization_id: ORG_A }],
      error: null,
    }],
    class_sections: [{
      // A section whose parent class lives in ANOTHER tenant proves no ownership.
      data: {
        id: "section-tagged",
        class_id: "class-foreign",
        classes: { organization_id: ORG_A, tenant_id: "tenant-OTHER-tagged" },
      },
      error: null,
    }],
    ...rosterFixtures(),
  }, log)(request());

  assertEquals(response.status, 403);
  assertEquals(log.includes("student_enrollments"), false);
});

Deno.test("PRESERVATION: the organization's OWN principal still gets the full report", async () => {
  const response = await handler({
    user_roles: [{
      data: [{ role: "principal", organization_id: ORG_B }],
      error: null,
    }],
    ...rosterFixtures(),
  })(request());
  const body = await response.json();

  assertEquals(response.status, 200);
  assertEquals(body.success, true);
  assert(
    body.data.studentStats.length > 0,
    "the authorized principal must receive a non-empty roster",
  );
  assertEquals(body.data.studentStats[0].studentName, "Tagged Learner");
  assertObjectMatch(body.data, {
    totalStudents: 1,
    totalRecords: 1,
    presentCount: 1,
    attendanceRate: "100.0",
    profileMap: { "profile-complete": "Tagged Learner" },
  });
});

Deno.test("PRESERVATION: a tenant-wide admin (NULL organization_id) still reads any organization", async () => {
  const response = await handler({
    user_roles: [{
      data: [{ role: "admin", organization_id: null }],
      error: null,
    }],
    ...rosterFixtures(),
  })(request());
  const body = await response.json();

  assertEquals(response.status, 200);
  assert(
    body.data.studentStats.length > 0,
    "a tenant-wide admin must still receive the roster",
  );
  assertEquals(body.data.studentStats[0].studentName, "Tagged Learner");
});

Deno.test("the user_roles read carries organization_id (the scope cannot be erased at the query)", async () => {
  const src = await Deno.readTextFile(new URL("./index.ts", import.meta.url));
  const start = src.indexOf('.from("user_roles")');
  assert(start !== -1, "expected a user_roles query");
  assert(
    /\.select\(\s*["']role, organization_id["']\s*\)/.test(
      src.slice(start, start + 200),
    ),
    "user_roles must be selected with organization_id, not role alone",
  );
  assert(
    /hasOrganizationScopedAttendanceAccess\(/.test(src),
    "the handler must apply the organization-scope gate",
  );
});
