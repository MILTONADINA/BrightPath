import {
  assert,
  assertEquals,
  assertRejects,
} from "https://deno.land/std@0.220.0/assert/mod.ts";
import { fetchAllPaginatedRows } from "./paginated-read.ts";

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

/** The paged-read import, in either quote style. */
function usesPaginatedRead(body: string): boolean {
  return q(`from\\s+"\\.\\./_shared/paginated-read\\.ts"`).test(body) &&
    body.includes("fetchAllPaginatedRows(");
}

const ORDER_BY_ID = q(`\\.order\\(\\s*"id"\\s*,\\s*\\{\\s*ascending:\\s*true\\s*\\}\\s*\\)`);
const RANGE_FROM_TO = /\.range\(\s*from\s*,\s*to\s*\)/;

Deno.test("attendance aggregation pages every entry in stable id order", async () => {
  const body = await source("get-attendance-report");
  const query = queryBlock(body, "attendance_entries");
  assert(
    usesPaginatedRead(body) &&
      q(`\\.eq\\(\\s*"attendance_records\\.tenant_id"\\s*,\\s*tenantId\\s*\\)`).test(query) &&
      ORDER_BY_ID.test(query) &&
      RANGE_FROM_TO.test(query),
    "attendance aggregation must use deterministic range pagination",
  );
});

Deno.test("class performance aggregation pages every grade in stable id order", async () => {
  const body = await source("get-class-performance");
  const query = queryBlock(body, "grades");
  assert(
    usesPaginatedRead(body) &&
      ORDER_BY_ID.test(query) &&
      RANGE_FROM_TO.test(query),
    "class performance must use deterministic range pagination",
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
