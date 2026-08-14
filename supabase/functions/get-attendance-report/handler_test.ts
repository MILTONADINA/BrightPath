import {
  assertEquals,
  assertObjectMatch,
} from "https://deno.land/std@0.220.0/assert/mod.ts";
import { createAttendanceReportHandler } from "./index.ts";

type QueryResult = { data: unknown; error: unknown };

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

function clientFor(results: Record<string, QueryResult[]>) {
  return {
    from: (table: string) => {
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

function handler(results: Record<string, QueryResult[]>) {
  const client = clientFor({
    user_roles: [{ data: [{ role: "admin" }], error: null }],
    class_sections: [{
      data: { id: "section-tagged", class_id: "class-tagged" },
      error: null,
    }],
    ...results,
  });
  return createAttendanceReportHandler({
    createClient: (() => client) as never,
    resolveCallerTenant: (() =>
      Promise.resolve({
        userId: "report-user-tagged",
        tenantId: "tenant-tagged",
      })) as never,
  });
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
