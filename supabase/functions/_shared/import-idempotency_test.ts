// Regression tests for FINDING-16: bulk-import-execute accepted an
// `idempotencyKey` but only WROTE it into import_logs at the end — it never
// checked it BEFORE the processing loop, so a double-submit / 3G retry with the
// SAME key reprocessed the whole batch and (because auto-generated admission
// numbers differ per attempt, dodging the students unique index) silently
// created DUPLICATE enrollments. The portal contract expects the second call to
// return the first call's result verbatim; that dedup existed only in the test
// mock, not production.
//
// reserveIdempotency() is the real short-circuit against public.idempotency_keys:
// a fresh key reserves + proceeds; a completed key replays its stored response;
// a concurrent in-flight key yields "in_flight" (caller returns 409). A wiring
// assertion also locks in that index.ts calls it BEFORE the import loop.
//
// Run: deno test --allow-read supabase/functions/_shared/import-idempotency_test.ts
import {
  assert,
  assertEquals,
  assertRejects,
  assertStringIncludes,
} from "https://deno.land/std@0.220.0/assert/mod.ts";
import {
  buildIdempotencyKey,
  type InsertResult,
  reserveIdempotency,
  type SelectResult,
  UNIQUE_VIOLATION,
} from "./import-idempotency.ts";

const row = {
  key: "bulk-import:tenant-1:req-abc",
  method: "POST",
  path: "/functions/v1/bulk-import-execute",
  tenant_id: "tenant-1",
  expires_at: new Date(Date.now() + 3600_000).toISOString(),
};

function fakeInsert(result: InsertResult) {
  return () => Promise.resolve(result);
}
function fakeSelect(result: SelectResult) {
  return () => Promise.resolve(result);
}

Deno.test("buildIdempotencyKey namespaces by tenant so tenants never collide", () => {
  assertEquals(
    buildIdempotencyKey("tenant-1", "req-abc"),
    "bulk-import:tenant-1:req-abc",
  );
  // Same raw key, different tenants → distinct PKs.
  assert(
    buildIdempotencyKey("tenant-1", "k") !== buildIdempotencyKey("tenant-2", "k"),
  );
});

Deno.test("a fresh key inserts cleanly and returns reserved (proceed with import)", async () => {
  let selectCalled = false;
  const outcome = await reserveIdempotency(
    {
      insert: fakeInsert({ error: null }),
      select: () => {
        selectCalled = true;
        return Promise.resolve({ data: null, error: null });
      },
    },
    row,
  );
  assertEquals(outcome.status, "reserved");
  // No conflict → must NOT read back the row.
  assertEquals(selectCalled, false);
});

Deno.test("a completed key (PK conflict + stored response) replays it verbatim", async () => {
  const firstResult = {
    success: true,
    created: 3,
    updated: 0,
    skipped: 0,
    failed: 0,
    errors: [],
  };
  const outcome = await reserveIdempotency(
    {
      insert: fakeInsert({ error: { code: UNIQUE_VIOLATION } }),
      select: fakeSelect({
        data: { response: firstResult, status_code: 200 },
        error: null,
      }),
    },
    row,
  );
  assertEquals(outcome.status, "cached");
  if (outcome.status === "cached") {
    // This is the portal's secondResult.toEqual(firstResult) contract.
    assertEquals(outcome.response, firstResult);
    assertEquals(outcome.statusCode, 200);
  }
});

Deno.test("a concurrent in-flight key (conflict, response still null) yields in_flight", async () => {
  const outcome = await reserveIdempotency(
    {
      insert: fakeInsert({ error: { code: UNIQUE_VIOLATION } }),
      select: fakeSelect({
        data: { response: null, status_code: null },
        error: null,
      }),
    },
    row,
  );
  // Caller turns this into a 409 so the client backs off instead of double-creating.
  assertEquals(outcome.status, "in_flight");
});

Deno.test("a non-conflict insert error throws (fail closed, do NOT double-process)", async () => {
  await assertRejects(
    () =>
      reserveIdempotency(
        {
          insert: fakeInsert({
            error: { code: "42501", message: "permission denied" },
          }),
          select: fakeSelect({ data: null, error: null }),
        },
        row,
      ),
    Error,
    "permission denied",
  );
});

Deno.test("a lookup error after a conflict throws rather than silently proceeding", async () => {
  await assertRejects(
    () =>
      reserveIdempotency(
        {
          insert: fakeInsert({ error: { code: UNIQUE_VIOLATION } }),
          select: fakeSelect({
            data: null,
            error: { message: "connection reset" },
          }),
        },
        row,
      ),
    Error,
    "connection reset",
  );
});

// --- wiring: prove index.ts actually calls the short-circuit before the loop ---
const SRC_URL = new URL("../bulk-import-execute/index.ts", import.meta.url);
const src = await Deno.readTextFile(SRC_URL);

Deno.test("index.ts reserves the idempotency key BEFORE the processing loop", () => {
  const reserveAt = src.indexOf("reserveIdempotency(");
  const loopAt = src.indexOf("for (let i = 0; i < data.length; i++)");
  assert(reserveAt !== -1, "index.ts must call reserveIdempotency");
  assert(loopAt !== -1, "index.ts must have the row-processing loop");
  assert(
    reserveAt < loopAt,
    "the idempotency short-circuit must run BEFORE any row is written",
  );
});

Deno.test("index.ts short-circuits a cached key and a 409 on an in-flight key", () => {
  assertStringIncludes(src, '"cached"');
  assertStringIncludes(src, "status: 409");
  assertStringIncludes(src, "idempotency_keys");
});

Deno.test("index.ts persists the tallied response onto the reserved key", () => {
  // The response-store UPDATE is what makes a later retry replay the result.
  assert(
    /update\(\{\s*response:\s*responseBody/.test(src),
    "index.ts must store responseBody onto the reserved idempotency row",
  );
});
