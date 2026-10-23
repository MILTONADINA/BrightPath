// Regression test for R97-12: a student can have grades in more than one
// class/year. Selecting grades by student_id + tenant_id alone mixes those
// historical rows into the requested class report. The grades query must be
// constrained to both the requested class section and terms belonging to the
// requested academic year.
//
// Run:
//   deno test --no-lock --no-check --allow-read \
//     supabase/functions/get-class-performance/grade-year-scope_test.ts
import { assert } from "https://deno.land/std@0.220.0/assert/mod.ts";

async function readSource(): Promise<string> {
  return await Deno.readTextFile(new URL("./index.ts", import.meta.url));
}

function queryBlock(source: string, table: string): string {
  const start = [`.from('${table}')`, `.from("${table}")`]
    .map((needle) => source.indexOf(needle))
    .find((index) => index >= 0) ?? -1;
  assert(start >= 0, `expected a ${table} query`);
  return source.slice(start, start + 650);
}

Deno.test("class performance excludes grades from another section or academic year", async () => {
  const source = await readSource();

  const terms = queryBlock(source, "terms");
  assert(
    /\.eq\(\s*['"]academic_year_id['"]\s*,\s*academicYearId\s*\)/.test(terms),
    "must resolve term ids for the requested academic year; otherwise a student's prior-year grade contaminates the report",
  );
  assert(
    /\.eq\(\s*['"]tenant_id['"]\s*,\s*tenantId\s*\)/.test(terms),
    "the target-year terms lookup must remain tenant-scoped",
  );

  const grades = queryBlock(source, "grades");
  assert(
    /\.eq\(\s*['"]class_section_id['"]\s*,\s*classSectionId\s*\)/.test(grades),
    "grades must be restricted to the requested class section; student_id alone also matches grades from other sections",
  );
  assert(
    /\.in\(\s*['"]term_id['"]\s*,\s*targetYearTermIds\s*\)/.test(grades),
    "grades must be restricted to target-year term ids; student_id alone also matches historical grades",
  );
});

Deno.test("INV-CONTRACT-031: assessment details exclude tombstoned assessments", async () => {
  const source = await readSource();
  const block = queryBlock(source, "assessments");
  assert(block.includes('.is("deleted_at", null)'));
});

Deno.test("INV-CONTRACT-031: grades query inner-joins live assessments", async () => {
  const source = await readSource();
  const block = queryBlock(source, "grades");
  assert(
    /assessments!inner\(\s*id\s*\)/.test(block),
    "grades must inner-join assessments so tombstoned assessments drop their grades from aggregation",
  );
  assert(
    block.includes('.is("assessments.deleted_at", null)'),
    "grades must filter assessments.deleted_at, not only the enrichment lookup",
  );
});
