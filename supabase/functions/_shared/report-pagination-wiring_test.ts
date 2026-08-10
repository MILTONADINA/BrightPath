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

function queryBlock(body: string, table: string): string {
  const start = body.indexOf(`.from('${table}')`);
  assert(start >= 0, `missing ${table} query`);
  return body.slice(start, start + 900);
}

Deno.test("attendance aggregation pages every entry in stable id order", async () => {
  const body = await source("get-attendance-report");
  const query = queryBlock(body, "attendance_entries");
  assert(
    body.includes('from "../_shared/paginated-read.ts"') &&
      body.includes("fetchAllPaginatedRows(") &&
      query.includes(".eq('attendance_records.tenant_id', tenantId)") &&
      query.includes(".order('id', { ascending: true })") &&
      query.includes(".range(from, to)"),
    "attendance aggregation must use deterministic range pagination",
  );
});

Deno.test("class performance aggregation pages every grade in stable id order", async () => {
  const body = await source("get-class-performance");
  const query = queryBlock(body, "grades");
  assert(
    body.includes('from "../_shared/paginated-read.ts"') &&
      body.includes("fetchAllPaginatedRows(") &&
      query.includes(".order('id', { ascending: true })") &&
      query.includes(".range(from, to)"),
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
