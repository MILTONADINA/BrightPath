// Regression test for R97-48. Usage snapshots label these counts
// `active_students` and `active_staff`, but the service-role queries previously
// counted every non-deleted master row, including graduated/transferred students
// and terminated staff. Current students are active/enrolled; current staff are
// every non-terminated employment state (including probation and leave).
//
// Run:
//   deno test --no-lock --no-check --allow-read \
//     supabase/functions/compute-usage-snapshot/lifecycle-filter_test.ts
import {
  assert,
  assertEquals,
} from "https://deno.land/std@0.220.0/assert/mod.ts";

async function readSource(): Promise<string> {
  return await Deno.readTextFile(new URL("./index.ts", import.meta.url));
}

function queryBlock(source: string, table: string): string {
  const match = new RegExp(`\\.from\\(\\s*['"]${table}['"]\\s*\\)`).exec(
    source,
  );
  assert(match?.index != null, `expected a ${table} count query`);
  return source.slice(match.index, match.index + 450);
}

Deno.test("usage counts only current student and staff lifecycle rows", async () => {
  // Concrete lifecycle fixture: the billable/current population is two
  // students and three staff, not every retained history row.
  const students = [
    { status: "active", deleted: false },
    { status: "enrolled", deleted: false },
    { status: "graduated", deleted: false },
    { status: "transferred", deleted: false },
    { status: "active", deleted: true },
  ];
  const staff = [
    { status: "probation", deleted: false },
    { status: "contract", deleted: false },
    { status: "on_leave", deleted: false },
    { status: "terminated", deleted: false },
    { status: "probation", deleted: true },
  ];
  assertEquals(
    students.filter((row) =>
      !row.deleted && ["active", "enrolled"].includes(row.status)
    ).length,
    2,
  );
  assertEquals(
    staff.filter((row) => !row.deleted && row.status !== "terminated").length,
    3,
  );

  const source = await readSource();
  const studentQuery = queryBlock(source, "students");
  assert(
    /\.in\(\s*['"]current_status['"]\s*,\s*\[\s*['"]active['"]\s*,\s*['"]enrolled['"]\s*\]\s*\)/
      .test(
        studentQuery,
      ),
    "student count must include only current_status active/enrolled",
  );
  assert(
    /\.eq\(\s*['"]tenant_id['"]\s*,\s*tenantId\s*\)/.test(studentQuery) &&
      /\.is\(\s*['"]deleted_at['"]\s*,\s*null\s*\)/.test(studentQuery),
    "student lifecycle filter must retain tenant and soft-delete scopes",
  );

  const staffQuery = queryBlock(source, "staff");
  assert(
    /\.neq\(\s*['"]employment_status['"]\s*,\s*['"]terminated['"]\s*\)/.test(
      staffQuery,
    ),
    "staff count must exclude terminated while retaining probation/contract/leave",
  );
  assert(
    /\.eq\(\s*['"]tenant_id['"]\s*,\s*tenantId\s*\)/.test(staffQuery) &&
      /\.is\(\s*['"]deleted_at['"]\s*,\s*null\s*\)/.test(staffQuery),
    "staff lifecycle filter must retain tenant and soft-delete scopes",
  );
});
