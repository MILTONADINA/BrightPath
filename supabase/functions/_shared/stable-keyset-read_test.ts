import {
  assertEquals,
  assertRejects,
} from "https://deno.land/std@0.220.0/assert/mod.ts";

import {
  fetchAllStableKeysetRows,
  fetchAllStableKeysetRowsByIdBatches,
} from "./paginated-read.ts";

interface Row {
  id: string;
  created_at: string;
  value: string;
}

const CUTOFF = "2026-08-25T00:00:00.000Z";

Deno.test("stable keyset read restarts after deletion and excludes later inserts", async () => {
  const rows: Row[] = [
    { id: "001", created_at: "2026-08-24T00:00:00.000Z", value: "a" },
    { id: "002", created_at: "2026-08-24T00:00:00.000Z", value: "b" },
    { id: "003", created_at: "2026-08-24T00:00:00.000Z", value: "c" },
    { id: "004", created_at: "2026-08-24T00:00:00.000Z", value: "d" },
  ];
  let calls = 0;

  const result = await fetchAllStableKeysetRows(
    (afterId, cutoff, pageSize) => {
      calls += 1;
      const page = rows
        .filter((row) => row.created_at <= cutoff)
        .filter((row) => afterId === null || row.id > afterId)
        .sort((left, right) => left.id.localeCompare(right.id))
        .slice(0, pageSize);
      if (calls === 1) {
        rows.splice(0, 1);
        rows.push({
          id: "001a",
          created_at: "2026-08-26T00:00:00.000Z",
          value: "too-new",
        });
      }
      return Promise.resolve({ data: page, error: null });
    },
    { pageSize: 2, createdAtCutoff: CUTOFF, maxPasses: 3 },
  );

  assertEquals(result.map((row) => row.id), ["002", "003", "004"]);
  assertEquals(calls, 7);
});

Deno.test("stable keyset read fails closed under persistent mutation", async () => {
  let generation = 0;
  await assertRejects(
    () =>
      fetchAllStableKeysetRows(
        (afterId) => {
          if (afterId === null) generation += 1;
          return Promise.resolve({
            data: afterId === null
              ? [{
                id: "001",
                created_at: "2026-08-24T00:00:00.000Z",
                value: String(generation),
              }]
              : [],
            error: null,
          });
        },
        { pageSize: 2, createdAtCutoff: CUTOFF, maxPasses: 3 },
      ),
    Error,
    "changed while it was read",
  );
});

Deno.test("ID batches share one cutoff and stabilize as one generation", async () => {
  const cutoffs: string[] = [];
  const rows = await fetchAllStableKeysetRowsByIdBatches(
    ["001", "002", "003"],
    (batchIds, afterId, cutoff, pageSize) => {
      cutoffs.push(cutoff);
      return Promise.resolve({
        data: batchIds
          .filter((id) => afterId === null || id > afterId)
          .slice(0, pageSize)
          .map((id) => ({
            id,
            created_at: "2026-08-24T00:00:00.000Z",
            value: id,
          })),
        error: null,
      });
    },
    2,
    { pageSize: 2, createdAtCutoff: CUTOFF },
  );

  assertEquals(rows.map((row) => row.id), ["001", "002", "003"]);
  assertEquals([...new Set(cutoffs)], [CUTOFF]);
});
