import {
  assert,
  assertEquals,
} from "https://deno.land/std@0.220.0/assert/mod.ts";
import {
  reportGradeVisibility,
  visibleReportGrades,
} from "./report-grade-visibility.ts";

async function source(name: string): Promise<string> {
  return await Deno.readTextFile(
    new URL(`../${name}/index.ts`, import.meta.url),
  );
}

Deno.test("report card filters draft grades before summaries and HTML", async () => {
  const body = await source("generate-report-card");
  const filterAt = body.indexOf("reportGradeVisibility(");
  const summaryAt = body.indexOf("summarizeGrades(");
  const htmlAt = body.indexOf("generateReportCardHTML(");
  assert(
    body.includes('from "../_shared/report-grade-visibility.ts"') &&
      body.includes("verified_at") &&
      /assessments!inner\([^)]*status[^)]*\)/s.test(body),
    "report card must select both canonical release signals",
  );
  assert(
    filterAt >= 0 && summaryAt > filterAt && htmlAt > summaryAt,
    "report card must filter before summary/render projection",
  );
});

Deno.test("student report filters draft marks and remarks before projection", async () => {
  const body = await source("generate-student-report");
  const filterAt = body.indexOf("reportGradeVisibility(");
  const averagesAt = body.indexOf("calculateAcademicAverages(");
  const remarksAt = body.indexOf("buildRemarks(");
  assert(
    body.includes('from "../_shared/report-grade-visibility.ts"') &&
      body.includes("verified_at") &&
      /assessment:assessments(?:!inner)?\([^)]*status[^)]*\)/s.test(body),
    "student report must select both canonical release signals",
  );
  assert(
    filterAt >= 0 && averagesAt > filterAt && remarksAt > filterAt,
    "student report must filter both marks and remarks before projection",
  );
  assert(
    body.includes("total_exams: visibleGrades.length") &&
      body.includes("publication_state: gradeVisibility.publicationState") &&
      body.includes("hidden_grade_count: gradeVisibility.hiddenCount"),
    "draft grades must not inflate the reported exam count",
  );
});

Deno.test("hidden rows retain pending/partial truth without exposing marks", () => {
  const pending = reportGradeVisibility([
    { id: "draft", verified_at: null, assessment: { status: "draft" } },
  ]);
  assertEquals(pending.visibleRows, []);
  assertEquals(pending.publicationState, "pending");
  assertEquals(pending.hiddenCount, 1);
  assertEquals(pending.totalsFinal, false);

  const partial = reportGradeVisibility([
    { id: "visible", verified_at: "2026-08-01T00:00:00Z" },
    { id: "draft", verified_at: null, assessment: { status: "draft" } },
  ]);
  assertEquals(partial.visibleRows.map((row) => row.id), ["visible"]);
  assertEquals(partial.publicationState, "partial");
  assertEquals(partial.rawCount, 2);
  assertEquals(partial.visibleCount, 1);
  assertEquals(partial.hiddenCount, 1);
  assertEquals(partial.totalsFinal, false);
});

Deno.test("report callers withhold final totals and distinguish pending from empty", async () => {
  const student = await source("generate-student-report");
  const card = await source("generate-report-card");
  assert(
    student.includes("overall_average: gradeVisibility.totalsFinal") &&
      student.includes("? academicAverages.subjects.map") &&
      student.includes(": []"),
    "student report must suppress partial academic totals",
  );
  assert(
    card.includes("gradeVisibility.totalsFinal ? totalScore : null") &&
      card.includes("Results pending publication") &&
      card.includes("No grades recorded"),
    "report card must suppress partial totals and preserve pending-vs-empty truth",
  );
});

Deno.test("only explicit grade verification or assessment release is visible", () => {
  const rows = [
    {
      id: "draft",
      verified_at: null,
      assessment: { status: "draft" },
      remarks: "Draft remark",
    },
    {
      id: "published-flag-only",
      verified_at: null,
      assessment: { status: "review", is_published: true },
    },
    {
      id: "legacy-verified",
      verified_at: "2026-08-01T10:00:00.000Z",
      assessment: { status: "draft" },
    },
    {
      id: "released-assessment",
      verified_at: null,
      assessments: { status: "released" },
    },
  ];

  assertEquals(
    visibleReportGrades(rows).map((row) => row.id),
    ["legacy-verified", "released-assessment"],
  );
});

Deno.test("missing or malformed release metadata fails closed", () => {
  assertEquals(
    visibleReportGrades([
      { id: "missing" },
      { id: "null-relation", verified_at: null, assessment: null },
      { id: "empty-relation", verified_at: null, assessments: [] },
    ]),
    [],
  );
});
