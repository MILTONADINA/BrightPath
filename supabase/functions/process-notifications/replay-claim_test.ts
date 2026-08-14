import {
  assertEquals,
  assertRejects,
} from "https://deno.land/std@0.220.0/assert/mod.ts";

import {
  buildNotificationReplayKey,
  completeNotificationReplay,
  releaseNotificationReplay,
  reserveNotificationReplay,
} from "./replay-claim.ts";

interface StoredReplay {
  response: unknown;
  status_code: number | null;
}

function fakeDb() {
  const rows = new Map<string, StoredReplay>();
  return {
    rows,
    db: {
      from(table: string) {
        if (table !== "idempotency_keys") throw new Error("wrong table");
        return {
          async insert(row: Record<string, unknown>) {
            const key = String(row.key);
            if (rows.has(key)) {
              return { error: { code: "23505", message: "duplicate" } };
            }
            rows.set(key, { response: null, status_code: null });
            await Promise.resolve();
            return { error: null };
          },
          select() {
            return {
              eq(_column: string, key: string) {
                return {
                  maybeSingle: () =>
                    Promise.resolve({
                      data: rows.get(key) ?? null,
                      error: null,
                    }),
                };
              },
            };
          },
          update(values: StoredReplay) {
            let key = "";
            const chain = {
              eq(_column: string, value: string) {
                key = value;
                return chain;
              },
              is() {
                return chain;
              },
              select() {
                const existing = rows.get(key);
                if (!existing || existing.response !== null) {
                  return Promise.resolve({ data: [], error: null });
                }
                rows.set(key, values);
                return Promise.resolve({ data: [{ key }], error: null });
              },
            };
            return chain;
          },
          delete() {
            let key = "";
            const chain = {
              eq(_column: string, value: string) {
                key = value;
                return chain;
              },
              is() {
                return chain;
              },
              select() {
                const existing = rows.get(key);
                if (!existing || existing.response !== null) {
                  return Promise.resolve({ data: [], error: null });
                }
                rows.delete(key);
                return Promise.resolve({ data: [{ key }], error: null });
              },
            };
            return chain;
          },
        };
      },
    },
  };
}

Deno.test("identical signed payloads have one stable replay key", async () => {
  const first = await buildNotificationReplayKey("1700000000", '{"a":1}');
  const identical = await buildNotificationReplayKey(
    "1700000000",
    '{"a":1}',
  );
  const different = await buildNotificationReplayKey(
    "1700000000",
    '{"a":2}',
  );

  assertEquals(first, identical);
  assertEquals(first === different, false);
});

Deno.test("concurrent signed replays have exactly one reservation winner", async () => {
  const fake = fakeDb();
  const key = await buildNotificationReplayKey("1700000000", "body");
  const outcomes = await Promise.all([
    reserveNotificationReplay(fake.db, key),
    reserveNotificationReplay(fake.db, key),
  ]);

  assertEquals(
    outcomes.map((outcome) => outcome.status).sort(),
    ["in_flight", "reserved"],
  );
  assertEquals(fake.rows.size, 1);
});

Deno.test("a completed signed replay returns the cached response", async () => {
  const fake = fakeDb();
  const key = await buildNotificationReplayKey("1700000000", "body");
  assertEquals(
    (await reserveNotificationReplay(fake.db, key)).status,
    "reserved",
  );
  await completeNotificationReplay(fake.db, key, 200, {
    success: true,
    processed: 1,
  });

  assertEquals(await reserveNotificationReplay(fake.db, key), {
    status: "cached",
    statusCode: 200,
    response: { success: true, processed: 1 },
  });
});

Deno.test("completion must update the exact open reservation", async () => {
  const fake = fakeDb();
  await assertRejects(
    () => completeNotificationReplay(fake.db, "missing", 200, {}),
    Error,
    "matched no open reservation",
  );
});

Deno.test("a failed attempt releases its open reservation for retry", async () => {
  const fake = fakeDb();
  const key = await buildNotificationReplayKey("1700000000", "retry-body");
  assertEquals(
    (await reserveNotificationReplay(fake.db, key)).status,
    "reserved",
  );

  await releaseNotificationReplay(fake.db, key);

  assertEquals(fake.rows.has(key), false);
  assertEquals(
    (await reserveNotificationReplay(fake.db, key)).status,
    "reserved",
  );
});
