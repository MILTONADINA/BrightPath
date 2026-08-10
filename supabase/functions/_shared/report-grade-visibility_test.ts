import {
  assert,
  assertEquals,
} from "https://deno.land/std@0.220.0/assert/mod.ts";
import { visibleReportGrades } from "./report-grade-visibility.ts";

async function source(name: string): Promise<string> {
  return await Deno.readTextFile(
    new URL(`../${name}/index.ts`, import.meta.url),
  );
}

Deno.test("report card filters draft grades before summaries and HTML", async () => {
  const body = await source("generate-report-card");
  const filterAt = body.indexOf("visibleReportGrades(");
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
  const filterAt = body.indexOf("visibleReportGrades(");
  const averagesAt = body.indexOf("calculateAcademicAverages(");
  const remarksAt = body.indexOf("buildRemarks(");
  assert(
    body.includes('from "../_shared/report-grade-visibility.ts"') &&
      body.includes("verified_at") &&
      /assessment:assessments\([^)]*status[^)]*\)/s.test(body),
    "student report must select both canonical release signals",
  );
  assert(
    filterAt >= 0 && averagesAt > filterAt && remarksAt > filterAt,
    "student report must filter both marks and remarks before projection",
  );
  assert(
    body.includes("total_exams: visibleGrades.length"),
    "draft grades must not inflate the reported exam count",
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
