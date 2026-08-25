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
  assertNotEquals,
  assertRejects,
  assertStringIncludes,
} from "https://deno.land/std@0.220.0/assert/mod.ts";
import {
  buildIdempotencyFingerprint,
  buildIdempotencyKey,
  type DeleteResult,
  idempotencyEffectPath,
  IN_FLIGHT_LEASE_MS,
  type InsertResult,
  releaseIdempotency,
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

const storedPath = row.path;

function fakeInsert(result: InsertResult) {
  return () => Promise.resolve(result);
}
function fakeSelect(result: SelectResult) {
  return () => Promise.resolve(result);
}
function fakeDelete(result: DeleteResult) {
  return () => Promise.resolve(result);
}

const noDelete = fakeDelete({ data: null, error: null });

Deno.test("release deletes an unfinished in-flight reservation", async () => {
  let stored: { key: string; response: unknown } | null = {
    key: row.key,
    response: null,
  };
  const released = await releaseIdempotency(
    {
      // Models the production response-null DELETE guard.
      deleteInFlight: (key) => {
        if (stored?.key === key && stored.response === null) {
          const data = { key: stored.key };
          stored = null;
          return Promise.resolve({ data, error: null });
        }
        return Promise.resolve({ data: null, error: null });
      },
    },
    row.key,
  );

  assertEquals(released, true);
  assertEquals(stored, null);
});

Deno.test("release refuses to delete a completed reservation", async () => {
  const completed = { success: true, created: 3 };
  let stored: { key: string; response: unknown } | null = {
    key: row.key,
    response: completed,
  };
  const released = await releaseIdempotency(
    {
      // A completed replay must survive cleanup, or retrying duplicates rows.
      deleteInFlight: (key) => {
        if (stored?.key === key && stored.response === null) {
          const data = { key: stored.key };
          stored = null;
          return Promise.resolve({ data, error: null });
        }
        return Promise.resolve({ data: null, error: null });
      },
    },
    row.key,
  );

  assertEquals(released, false);
  assertEquals(stored?.response, completed);
});

Deno.test("release checks a resolved Supabase DELETE error", async () => {
  await assertRejects(
    () =>
      releaseIdempotency(
        {
          deleteInFlight: fakeDelete({
            data: null,
            error: { message: "database unavailable" },
          }),
        },
        row.key,
      ),
    Error,
    "database unavailable",
  );
});

Deno.test("buildIdempotencyKey namespaces by tenant so tenants never collide", async () => {
  assertStringIncludes(
    await buildIdempotencyKey("tenant-1", "req-abc"),
    "bulk-import:tenant-1:",
  );
  // Same raw key, different tenants → distinct PKs.
  assert(
    await buildIdempotencyKey("tenant-1", "k") !==
      await buildIdempotencyKey("tenant-2", "k"),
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
      deleteInFlight: noDelete,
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
        data: {
          path: storedPath,
          response: firstResult,
          status_code: 200,
          created_at: new Date().toISOString(),
        },
        error: null,
      }),
      deleteInFlight: noDelete,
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
        data: {
          path: storedPath,
          response: null,
          status_code: null,
          created_at: new Date().toISOString(),
        },
        error: null,
      }),
      deleteInFlight: noDelete,
    },
    row,
  );
  // Caller turns this into a 409 so the client backs off instead of double-creating.
  assertEquals(outcome.status, "in_flight");
});

Deno.test("a reused operation key with a changed effect is a conflict", async () => {
  const outcome = await reserveIdempotency(
    {
      insert: fakeInsert({ error: { code: UNIQUE_VIOLATION } }),
      select: fakeSelect({
        data: {
          path: `${storedPath}#effect=old`,
          response: { success: true },
          status_code: 200,
          created_at: new Date().toISOString(),
        },
        error: null,
      }),
      deleteInFlight: noDelete,
    },
    { ...row, path: `${storedPath}#effect=new` },
  );
  assertEquals(outcome.status, "conflict");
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
          deleteInFlight: noDelete,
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
          deleteInFlight: noDelete,
        },
        row,
      ),
    Error,
    "connection reset",
  );
});

Deno.test("a stale response-null reservation is in doubt and is never rerun", async () => {
  const nowMs = Date.parse("2026-07-26T12:00:00.000Z");
  const staleCreatedAt = new Date(
    nowMs - IN_FLIGHT_LEASE_MS - 1,
  ).toISOString();
  let insertCalls = 0;
  let deleteCalls = 0;

  const outcome = await reserveIdempotency(
    {
      insert: () => {
        insertCalls++;
        return Promise.resolve({
          error: insertCalls === 1 ? { code: UNIQUE_VIOLATION } : null,
        });
      },
      select: fakeSelect({
        data: {
          path: storedPath,
          response: null,
          status_code: null,
          created_at: staleCreatedAt,
        },
        error: null,
      }),
      deleteInFlight: (key, expectedCreatedAt) => {
        deleteCalls++;
        assertEquals(key, row.key);
        assertEquals(expectedCreatedAt, staleCreatedAt);
        return Promise.resolve({ data: { key }, error: null });
      },
    },
    row,
    nowMs,
  );

  assertEquals(outcome.status, "in_doubt");
  assertEquals(insertCalls, 1);
  assertEquals(deleteCalls, 0);
});

Deno.test("a fresh unfinished reservation remains in_flight", async () => {
  const nowMs = Date.parse("2026-07-26T12:00:00.000Z");
  let insertCalls = 0;
  let deleteCalled = false;
  const outcome = await reserveIdempotency(
    {
      insert: () => {
        insertCalls++;
        return Promise.resolve({
          error: insertCalls === 1 ? { code: UNIQUE_VIOLATION } : null,
        });
      },
      select: fakeSelect({
        data: {
          path: storedPath,
          response: null,
          status_code: null,
          created_at: new Date(nowMs - IN_FLIGHT_LEASE_MS + 1).toISOString(),
        },
        error: null,
      }),
      deleteInFlight: () => {
        deleteCalled = true;
        return Promise.resolve({ data: { key: row.key }, error: null });
      },
    },
    row,
    nowMs,
  );

  assertEquals(outcome.status, "in_flight");
  assertEquals(insertCalls, 1);
  assertEquals(deleteCalled, false);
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
  assertStringIncludes(src, '"IDEMPOTENCY_KEY_REUSED"');
  assertStringIncludes(
    src,
    'select("path, response, status_code, created_at")',
  );
  assertStringIncludes(src, "idempotency_keys");
});

Deno.test("index.ts release DELETE is guarded against completed and replacement rows", () => {
  const helperAt = src.indexOf("function deleteInFlightKey(");
  assert(helperAt >= 0, "index.ts must define the guarded DELETE adapter");
  const helper = src.slice(helperAt, helperAt + 1_100);
  assert(
    /\.delete\(\)[\s\S]*?\.eq\("key", key\)[\s\S]*?\.is\("response", null\)/
      .test(helper),
    "reservation DELETE must guard on response IS NULL",
  );
  assert(
    /openRow\.eq\("created_at", expectedCreatedAt\)/.test(helper),
    "stale reclamation must guard against deleting a newer reservation",
  );
  assert(
    /return \{ data, error \}/.test(helper),
    "the adapter must return Supabase's resolved write error for checking",
  );
});

Deno.test("index.ts releases its unfinished reservation on pre-effect request failure", () => {
  const helperAt = src.indexOf("function deleteInFlightKey(");
  const requestBody = src.slice(0, helperAt);
  const catchAt = requestBody.lastIndexOf("} catch (error) {");
  assert(catchAt >= 0, "request catch path must exist");
  const catchBlock = requestBody.slice(catchAt);
  assert(
    /if \(releaseReservation && reservationCanBeReleased\)[\s\S]*?await releaseReservation\(\)/
      .test(catchBlock),
    "request catch must release only a provably effect-free reservation",
  );
});

Deno.test("index.ts never releases a reservation after row effects can begin", () => {
  const loopAt = src.indexOf("for (let i = 0; i < data.length; i++)");
  const unsafeAt = src.lastIndexOf("reservationCanBeReleased = false", loopAt);
  assert(
    unsafeAt >= 0 && unsafeAt < loopAt,
    "the reservation must become non-releasable before the first row",
  );
  const catchAt = src.lastIndexOf("} catch (error) {");
  const catchBlock = src.slice(catchAt, catchAt + 900);
  assertStringIncludes(
    catchBlock,
    "releaseReservation && reservationCanBeReleased",
  );
});

Deno.test("index.ts refuses a missing organization before reserving", () => {
  const failureAt = src.indexOf("organizationId === null");
  assert(failureAt >= 0, "missing-organization failure path must exist");
  const reservationAt = src.indexOf("await reserveIdempotency(");
  assert(
    reservationAt > failureAt,
    "the deterministic organization refusal must happen before any reservation exists",
  );
});

Deno.test("index.ts persists the tallied response onto the reserved key", () => {
  // The response-store UPDATE is what makes a later retry replay the result.
  assert(
    /update\(\{\s*response:\s*responseBody/.test(src),
    "index.ts must store responseBody onto the reserved idempotency row",
  );
});

Deno.test("open claims outlive cache cleanup and successful completion restores the normal TTL", () => {
  assertStringIncludes(src, "IN_DOUBT_EXPIRES_AT");
  assert(
    /update\(\{[\s\S]*?response:\s*responseBody[\s\S]*?expires_at:/.test(src),
    "completion must replace the long in-doubt expiry with the normal replay TTL",
  );
  assert(
    /\.select\("key"\)\.maybeSingle\(\)/.test(src),
    "completion must prove that the response row was actually updated",
  );
});

/**
 * The portal passes the raw FILE hash as the whole idempotency key, so two
 * genuinely different imports of the same file collided. The key now folds in
 * entityType and the column mapping, derived server-side so no caller can
 * reintroduce the collision.
 */
Deno.test("idempotency key: same file, different entityType => different key", async () => {
  const a = await buildIdempotencyKey("t1", "filehash", "students", undefined);
  const b = await buildIdempotencyKey("t1", "filehash", "staff", undefined);
  assertNotEquals(a, b);
});

Deno.test("idempotency key: same file, CORRECTED mapping => different key", async () => {
  // The fix-and-retry flow: import, see failures caused by a wrong column
  // mapping, correct it, re-import the same file. Sharing a key here meant the
  // correction was never applied and the stale response was replayed as success.
  const wrong = await buildIdempotencyKey("t1", "filehash", "students", {
    admission_number: "Column A",
  });
  const fixed = await buildIdempotencyKey("t1", "filehash", "students", {
    admission_number: "Column B",
  });
  assertNotEquals(wrong, fixed);
});

Deno.test("idempotency key: mapping digest ignores key ORDER", async () => {
  // Object key order is insertion order, so an order-sensitive digest would
  // turn a legitimate replay into a re-run depending on how the UI built the
  // object — non-deterministic double-processing.
  const one = await buildIdempotencyKey("t1", "f", "students", {
    a: "1",
    b: "2",
  });
  const two = await buildIdempotencyKey("t1", "f", "students", {
    b: "2",
    a: "1",
  });
  assertEquals(one, two);
});

Deno.test("idempotency key: identical import still replays (idempotency intact)", async () => {
  const m = { admission_number: "Column A" };
  assertEquals(
    await buildIdempotencyKey("t1", "f", "students", m),
    await buildIdempotencyKey("t1", "f", "students", { ...m }),
  );
});

Deno.test("idempotency key: still tenant-scoped", async () => {
  assertNotEquals(
    await buildIdempotencyKey("t1", "f", "students", undefined),
    await buildIdempotencyKey("t2", "f", "students", undefined),
  );
});

Deno.test("idempotency identity binds destination without separator collisions", async () => {
  const base = ["t1", "f", "students", { "a,b": "c=d" }] as const;
  const organizationA = await buildIdempotencyKey(...base, "org-a");
  const organizationB = await buildIdempotencyKey(...base, "org-b");
  assertNotEquals(organizationA, organizationB);

  const mappingOne = await buildIdempotencyKey("t1", "f", "students", {
    a: "b,c=d",
  });
  const mappingTwo = await buildIdempotencyKey("t1", "f", "students", {
    "a=b": "c,d",
  });
  assertNotEquals(mappingOne, mappingTwo);
});

Deno.test("idempotency fingerprint binds rows and effectful import options", async () => {
  const base = ["students", {}, "org"] as const;
  const skip = await buildIdempotencyFingerprint(...base, {
    rows: [{ admission_number: "A1" }],
    options: { skip_duplicates: true, update_existing: false },
  });
  const update = await buildIdempotencyFingerprint(...base, {
    rows: [{ admission_number: "A1" }],
    options: { skip_duplicates: false, update_existing: true },
  });
  const changedRow = await buildIdempotencyFingerprint(...base, {
    rows: [{ admission_number: "A2" }],
    options: { skip_duplicates: true, update_existing: false },
  });
  assertNotEquals(skip, update);
  assertNotEquals(skip, changedRow);
  assertEquals(
    idempotencyEffectPath("/functions/v1/bulk-import-execute", skip),
    `/functions/v1/bulk-import-execute#effect=${skip}`,
  );
});
