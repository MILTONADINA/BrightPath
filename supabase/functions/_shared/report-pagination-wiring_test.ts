import {
  assert,
  assertEquals,
  assertRejects,
} from "https://deno.land/std@0.220.0/assert/mod.ts";
import {
  fetchAllPaginatedRows,
  fetchAllPaginatedRowsByIdBatches,
} from "./paginated-read.ts";

async function source(name: string): Promise<string> {
  return await Deno.readTextFile(
    new URL(`../${name}/index.ts`, import.meta.url),
  );
}

// Quote style is a FORMATTER decision, not a behavioural one. These assertions
// used to hardcode single quotes, so `deno fmt` rewriting `'attendance_entries'`
// to `"attendance_entries"` turned a correctness proof red while the query kept
// paginating exactly as before — and, worse, the same brittleness would let a
// reformat mask a real removal. Patterns must treat formatting variants as
// optional (INV-VERIFY-011).
function q(pattern: string): RegExp {
  return new RegExp(pattern.replaceAll('"', `['"]`));
}

function queryBlock(body: string, table: string): string {
  const match = body.match(q(`\\.from\\(\\s*"${table}"\\s*\\)`));
  assert(match?.index !== undefined, `missing ${table} query`);
  return body.slice(match.index, match.index + 900);
}

function usesStableKeysetRead(body: string): boolean {
  return body.includes("paginated-read.ts") &&
    body.includes("fetchAllStableKeysetRows");
}

const ORDER_BY_ID = q(
  `\\.order\\(\\s*"id"\\s*,\\s*\\{\\s*ascending:\\s*true\\s*\\}\\s*\\)`,
);
const RANGE_FROM_TO = /\.range\(\s*from\s*,\s*to\s*\)/;
const CREATED_AT_CUTOFF =
  /\.lte\(\s*["']created_at["']\s*,\s*createdAtCutoff\s*\)/;
const ID_CURSOR = /\.gt\(\s*["']id["']\s*,\s*afterId\s*\)/;
const PAGE_LIMIT = /\.limit\(\s*pageSize\s*\)/;

function isStableKeysetQuery(body: string, query: string): boolean {
  return usesStableKeysetRead(body) && ORDER_BY_ID.test(query) &&
    CREATED_AT_CUTOFF.test(query) && ID_CURSOR.test(query) &&
    PAGE_LIMIT.test(query) && !RANGE_FROM_TO.test(query);
}

Deno.test("attendance aggregation pages every entry in stable id order", async () => {
  const body = await source("get-attendance-report");
  const query = queryBlock(body, "attendance_entries");
  assert(
    isStableKeysetQuery(body, query) &&
      q(`\\.eq\\(\\s*"attendance_records\\.tenant_id"\\s*,\\s*tenantId\\s*\\)`)
        .test(query) &&
      ORDER_BY_ID.test(query),
    "attendance aggregation must use a creation-frozen keyset",
  );
});

Deno.test("class performance aggregation pages every grade in stable id order", async () => {
  const body = await source("get-class-performance");
  const query = queryBlock(body, "grades");
  assert(
    isStableKeysetQuery(body, query),
    "class performance must use a creation-frozen keyset",
  );
});

for (
  const report of [
    "get-attendance-report",
    "get-class-performance",
  ]
) {
  Deno.test(`${report} exhausts the complete enrollment roster`, async () => {
    const body = await source(report);
    const query = queryBlock(body, "student_enrollments");
    assert(
      isStableKeysetQuery(body, query),
      `${report} must not derive a total from the first PostgREST roster page`,
    );
  });
}

Deno.test("report-card aggregation exhausts every grade in the term", async () => {
  const body = await source("generate-report-card");
  const query = queryBlock(body, "grades");
  assert(
    isStableKeysetQuery(body, query),
    "report cards must not summarize only the first PostgREST grade page",
  );
});

Deno.test("pagination retains routine rows beyond the PostgREST ceiling", async () => {
  const sourceRows = Array.from({ length: 1001 }, (_, id) => ({ id }));
  const ranges: Array<[number, number]> = [];
  const rows = await fetchAllPaginatedRows((from, to) => {
    ranges.push([from, to]);
    return Promise.resolve({
      data: sourceRows.slice(from, to + 1),
      error: null,
    });
  });

  assertEquals(rows.length, 1001);
  assertEquals(rows[1000], { id: 1000 });
  assertEquals(ranges, [[0, 499], [500, 999], [1000, 1499]]);
});

Deno.test("a later page error fails the whole aggregate, not a partial report", async () => {
  await assertRejects(
    () =>
      fetchAllPaginatedRows((from) =>
        Promise.resolve(
          from === 0
            ? {
              data: Array.from({ length: 500 }, (_, id) => ({ id })),
              error: null,
            }
            : { data: null, error: { message: "database unavailable" } },
        )
      ),
    Error,
    "Paginated report query failed: database unavailable",
  );
});

Deno.test("supporting ID reads retain rows beyond one URL and one server page", async () => {
  const ids = Array.from({ length: 1001 }, (_, id) => `id-${id}`);
  const rows = await fetchAllPaginatedRowsByIdBatches(
    ids,
    (batchIds, from, to) =>
      Promise.resolve({
        data: batchIds.map((id) => ({ id })).slice(from, to + 1),
        error: null,
      }),
    100,
    50,
  );
  assertEquals(rows.length, 1001);
  assertEquals(rows[1000], { id: "id-1000" });
});

Deno.test("a later supporting-ID batch error fails the whole report", async () => {
  await assertRejects(
    () =>
      fetchAllPaginatedRowsByIdBatches(
        ["id-1", "id-2", "id-3"],
        (batchIds) =>
          Promise.resolve(
            batchIds.includes("id-3")
              ? { data: null, error: { message: "lookup unavailable" } }
              : { data: batchIds.map((id) => ({ id })), error: null },
          ),
        2,
      ),
    Error,
    "Paginated report query failed: lookup unavailable",
  );
});
