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
  let currentResult = result;
  const chain: Record<string, unknown> = {};
  for (
    const method of [
      "select",
      "eq",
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
  chain.in = (column: string, values: unknown[]) => {
    if (
      Array.isArray(currentResult.data) &&
      currentResult.data.every((row) =>
        typeof row === "object" && row !== null && column in row
      )
    ) {
      currentResult = {
        ...currentResult,
        data: currentResult.data.filter((row) =>
          values.includes((row as Record<string, unknown>)[column])
        ),
      };
    }
    return chain;
  };
  chain.gt = (column: string, value: unknown) => {
    if (Array.isArray(currentResult.data)) {
      currentResult = {
        ...currentResult,
        data: currentResult.data.filter((row) =>
          typeof row === "object" && row !== null && column in row &&
          String((row as Record<string, unknown>)[column]) > String(value)
        ),
      };
    }
    return chain;
  };
  chain.order = (column: string, options: { ascending?: boolean }) => {
    if (Array.isArray(currentResult.data)) {
      const direction = options?.ascending === false ? -1 : 1;
      currentResult = {
        ...currentResult,
        data: [...currentResult.data].sort((left, right) =>
          direction * String((left as Record<string, unknown>)[column])
            .localeCompare(String((right as Record<string, unknown>)[column]))
        ),
      };
    }
    return chain;
  };
  chain.limit = (count: number) => {
    if (Array.isArray(currentResult.data)) {
      currentResult = {
        ...currentResult,
        data: currentResult.data.slice(0, count),
      };
    }
    return chain;
  };
  chain.then = (resolve: (value: QueryResult) => unknown) =>
    Promise.resolve(currentResult).then(resolve);
  return chain;
}

function clientFor(results: Record<string, QueryResult[]>, log: string[] = []) {
  return {
    from: (table: string) => {
      log.push(table);
      const queue = results[table];
      const result = queue?.length === 1 ? queue[0] : queue?.shift();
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
        id: "enrollment-complete",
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
      data: [{
        id: "attendance-complete",
        student_id: "student-complete",
        status: "present",
      }],
      error: null,
    }],
  };
}

Deno.test("role lookup outage is unavailable, never a fabricated denial", async () => {
  const reads: string[] = [];
  const response = await handler({
    user_roles: [{
      data: null,
      error: { message: "TAGGED_ROLES_OUTAGE" },
    }],
  }, reads)(request());
  const body = await response.json();

  assertEquals(response.status, 503);
  assertObjectMatch(body, { success: false });
  assert(body.error.includes("retry"));
  assertEquals(reads, ["user_roles"]);
});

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
        id: "enrollment-optional-profile",
        student_id: "student-optional-profile",
        students: { profile_id: "profile-not-found" },
      }],
      error: null,
    }],
    profiles: [{ data: [], error: null }],
    attendance_entries: [{
      data: [{
        id: "attendance-optional-profile",
        student_id: "student-optional-profile",
        status: "absent",
      }],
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
        id: "enrollment-complete",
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
      data: [{
        id: "attendance-complete",
        student_id: "student-complete",
        status: "present",
      }],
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

Deno.test("REGRESSION: attendance roster excludes withdrawn and transferred enrolments", async () => {
  const response = await handler({
    student_enrollments: [{
      data: [
        {
          id: "enrollment-1",
          student_id: "student-enrolled",
          status: "enrolled",
          students: { profile_id: "profile-enrolled" },
        },
        {
          id: "enrollment-2",
          student_id: "student-legacy-active",
          status: "active",
          students: { profile_id: "profile-legacy-active" },
        },
        {
          id: "enrollment-3",
          student_id: "student-withdrawn",
          status: "withdrawn",
          students: { profile_id: "profile-withdrawn" },
        },
        {
          id: "enrollment-4",
          student_id: "student-transferred",
          status: "transferred",
          students: { profile_id: "profile-transferred" },
        },
      ],
      error: null,
    }],
    profiles: [{
      data: [
        { id: "profile-enrolled", full_name: "Current Learner" },
        { id: "profile-legacy-active", full_name: "Legacy Current Learner" },
        { id: "profile-withdrawn", full_name: "Withdrawn Learner" },
        { id: "profile-transferred", full_name: "Transferred Learner" },
      ],
      error: null,
    }],
    attendance_entries: [{ data: [], error: null }],
  })(request());
  const body = await response.json();

  assertEquals(response.status, 200);
  assertEquals(body.data.totalStudents, 2);
  assertEquals(
    body.data.studentStats.map((row: { studentId: string }) => row.studentId),
    ["student-enrolled", "student-legacy-active"],
  );
  assertEquals(body.data.profileMap, {
    "profile-enrolled": "Current Learner",
    "profile-legacy-active": "Legacy Current Learner",
  });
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

// ---------------------------------------------------------------------------
// Ranking-used-as-capability (R-edge HIGH). The gate was
// `getRoleLevel(role) <= MAX_INVITER_LEVEL` (35), so bursar/finance/vendor/
// professor/exam_officer/platform_admin — none of which has any attendance
// mandate — read any class's roster NAMES plus per-student attendance history,
// tenant-wide whenever their user_roles row had organization_id NULL.
// ---------------------------------------------------------------------------

Deno.test("REGRESSION: a tenant-wide bursar gets 403 and never touches the roster", async () => {
  const log: string[] = [];
  const response = await handler({
    user_roles: [{
      data: [{ role: "bursar", organization_id: null }],
      error: null,
    }],
    ...rosterFixtures(),
  }, log)(request());
  const body = await response.json();

  assertEquals(response.status, 403);
  assertEquals(body, {
    success: false,
    error: "Insufficient privilege to read class attendance reports",
  });
  assertEquals("data" in body, false);
  // The denial must happen BEFORE any student data is read — not after.
  assertEquals(log.includes("class_sections"), false);
  assertEquals(log.includes("student_enrollments"), false);
  assertEquals(log.includes("profiles"), false);
  assertEquals(log.includes("attendance_entries"), false);
});

Deno.test("REGRESSION: every high-ranked non-attendance role gets 403 with no student read", async () => {
  for (
    const role of [
      "finance",
      "finance_officer",
      "accountant",
      "university_bursar",
      "exam_officer",
      "vendor",
      "platform_admin",
      "professor",
      "discipline_master",
    ]
  ) {
    const log: string[] = [];
    const response = await handler({
      user_roles: [{ data: [{ role, organization_id: null }], error: null }],
      ...rosterFixtures(),
    }, log)(request());
    const body = await response.json();

    assertEquals(response.status, 403, `${role} must be denied`);
    assertEquals("data" in body, false, `${role} must receive no data`);
    assertEquals(
      log.includes("student_enrollments"),
      false,
      `${role} must not reach the roster`,
    );
  }
});

Deno.test("REGRESSION: a tenant-wide dean has no blanket class authority", async () => {
  const log: string[] = [];
  const response = await handler({
    user_roles: [{
      data: [{ role: "dean", organization_id: null }],
      error: null,
    }],
    ...rosterFixtures(),
  }, log)(request());
  const body = await response.json();

  assertEquals(response.status, 403);
  assertEquals("data" in body, false);
  assertEquals(log.includes("student_enrollments"), false);
});

Deno.test("PRESERVATION: a bursar who ALSO holds principal in the section's org still succeeds", async () => {
  // A caller passes on ANY qualifying role. The finance row must neither grant
  // nor revoke access — the principal row decides.
  const response = await handler({
    user_roles: [{
      data: [
        { role: "bursar", organization_id: null },
        { role: "principal", organization_id: ORG_B },
      ],
      error: null,
    }],
    ...rosterFixtures(),
  })(request());
  const body = await response.json();

  assertEquals(response.status, 200);
  assertEquals(body.data.studentStats[0].studentName, "Tagged Learner");
});

Deno.test("the role gate is an allowlist, not a hierarchy-level comparison", async () => {
  const authz = await Deno.readTextFile(new URL("./authz.ts", import.meta.url));
  // Only executable code counts — the comments deliberately NAME the old level
  // gate to document the bug, so strip them before asserting (and prove the
  // stripping happened, so this check can never pass vacuously).
  const code = authz
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .split("\n")
    .filter((line) => !line.trimStart().startsWith("//"))
    .join("\n");
  assert(code.length > 0 && code.length < authz.length, "comment strip failed");
  assert(
    /hasAttendanceReportRole/.test(code),
    "the stripped source must still contain the gate implementation",
  );
  // A level comparison against the invitation ceiling must not come back.
  assertEquals(
    /getRoleLevel\s*\(/.test(code),
    false,
    "authz.ts must not read hierarchy LEVELS to decide a capability",
  );
  assertEquals(
    /MAX_INVITER_LEVEL/.test(code),
    false,
    "the invitation ceiling is not the attendance-report capability",
  );
  assertEquals(
    /isReportPrivileged/.test(code),
    false,
    "isReportPrivileged is the level gate under another name",
  );
  assert(
    /ATTENDANCE_REPORT_STAFF_ROLES/.test(code),
    "the explicit capability allowlist must be the gate",
  );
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

Deno.test("BP-ATTENDANCE-CORRECT-001: the class report counts the corrected mark", async () => {
  const fixtures = rosterFixtures();
  fixtures.attendance_entries = [{
    data: [{
      id: "attendance-corrected",
      student_id: "student-complete",
      status: "absent",
      organization_id: ORG_B,
      attendance_entry_corrections: [
        { status: "present", version_no: 2, organization_id: ORG_B },
      ],
    }],
    error: null,
  }];

  const response = await handler(fixtures)(request());
  const body = await response.json();

  assertEquals(response.status, 200);
  assertObjectMatch(body.data, {
    totalRecords: 1,
    presentCount: 1,
    absentCount: 0,
    attendanceRate: "100.0",
  });
  assertEquals(body.data.studentStats[0].present, 1);
  assertEquals(body.data.studentStats[0].absent, 0);
});
