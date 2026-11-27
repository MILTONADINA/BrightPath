import {
  assertEquals,
  assertObjectMatch,
} from "https://deno.land/std@0.220.0/assert/mod.ts";
import { createClassPerformanceHandler } from "./index.ts";

type QueryResult = { data: unknown; error: unknown };

function query(result: QueryResult) {
  const chain: Record<string, unknown> = {};
  for (
    const method of [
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
      const queue = results[table];
      const result = queue?.length === 1 ? queue[0] : queue?.shift();
      if (!result) throw new Error(`Unexpected table read: ${table}`);
      return query(result);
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

function handler(results: Record<string, QueryResult[]>) {
  const client = clientFor({
    user_roles: [{ data: [{ role: "principal" }], error: null }],
    class_sections: [{ data: { id: "section-tagged" }, error: null }],
    ...results,
  });
  return createClassPerformanceHandler({
    createClient: (() => client) as never,
    resolveCallerTenant: (() =>
      Promise.resolve({
        userId: "report-user-tagged",
        tenantId: "tenant-tagged",
      })) as never,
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

Deno.test("profile query failure returns 500 and no performance artifact", async () => {
  const response = await handler({
    student_enrollments: [{ data: [enrollment], error: null }],
    profiles: [{
      data: null,
      error: { message: "TAGGED_PERFORMANCE_PROFILE_FAILURE" },
    }],
    terms: [{ data: [], error: null }],
  })(request());
  const body = await response.json();

  assertEquals(response.status, 500);
  assertEquals(body, { success: false, error: "Internal server error" });
  assertEquals("data" in body, false);
});

Deno.test("assessment query failure returns 500 and no performance artifact", async () => {
  const response = await handler({
    student_enrollments: [{ data: [enrollment], error: null }],
    profiles: [{
      data: [{ id: "profile-tagged", full_name: "Tagged Learner" }],
      error: null,
    }],
    terms: [{ data: [{ id: "term-tagged" }], error: null }],
    grades: [{ data: [grade], error: null }],
    assessments: [{
      data: null,
      error: { message: "TAGGED_ASSESSMENT_FAILURE" },
    }],
  })(request());
  const body = await response.json();

  assertEquals(response.status, 500);
  assertEquals(body, { success: false, error: "Internal server error" });
  assertEquals("data" in body, false);
});

Deno.test("genuinely empty class still returns exact zero performance", async () => {
  const response = await handler({
    student_enrollments: [{ data: [], error: null }],
    terms: [{ data: [], error: null }],
  })(request());
  const body = await response.json();

  assertEquals(response.status, 200);
  assertEquals(body, {
    success: true,
    data: {
      totalStudents: 0,
      avgScore: "0.0",
      passRate: "0.0",
      highestScore: null,
      lowestScore: null,
      grades: [],
      students: [],
      profileMap: {},
    },
  });
});

Deno.test("successfully absent enrichments remain explicit null/empty values", async () => {
  const response = await handler({
    student_enrollments: [{ data: [enrollment], error: null }],
    profiles: [{ data: [], error: null }],
    terms: [{ data: [{ id: "term-tagged" }], error: null }],
    grades: [{ data: [grade], error: null }],
    assessments: [{ data: [], error: null }],
  })(request());
  const body = await response.json();

  assertEquals(response.status, 200);
  assertEquals(body.success, true);
  assertEquals(body.data.profileMap, {});
  assertEquals(body.data.grades[0].assessments, null);
  assertEquals(body.data.grades[0].score, 87.5);
});

Deno.test("fully enriched performance preserves tagged rows and statistics", async () => {
  const response = await handler({
    student_enrollments: [{ data: [enrollment], error: null }],
    profiles: [{
      data: [{ id: "profile-tagged", full_name: "Tagged Learner" }],
      error: null,
    }],
    terms: [{ data: [{ id: "term-tagged" }], error: null }],
    grades: [{ data: [grade], error: null }],
    assessments: [{
      data: [{
        id: "assessment-tagged",
        name: "Tagged Midterm",
        term_id: "term-tagged",
        max_marks: 40,
      }],
      error: null,
    }],
  })(request());
  const body = await response.json();

  assertEquals(response.status, 200);
  assertEquals(body.success, true);
  assertObjectMatch(body.data, {
    totalStudents: 1,
    avgScore: "87.5",
    passRate: "100.0",
    highestScore: 87.5,
    lowestScore: 87.5,
    profileMap: { "profile-tagged": "Tagged Learner" },
  });
  assertEquals(body.data.grades[0].assessments.name, "Tagged Midterm");
  assertEquals(body.data.students, [enrollment]);
});
