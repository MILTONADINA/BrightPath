import {
  assertEquals,
  assertRejects,
} from "https://deno.land/std@0.220.0/assert/mod.ts";
import {
  type IdentifierLockStore,
  IdentifierRateLimitError,
  reserveRateLimitedAction,
} from "./identifier-rate-limit.ts";

type LockRow = {
  key: string;
  method: string;
  path: string;
  expires_at: string;
};

class MemoryLockStore implements IdentifierLockStore {
  rows = new Map<string, LockRow>();
  insertCount = 0;
  releaseCount = 0;

  insert(row: LockRow) {
    this.insertCount += 1;
    if (this.rows.has(row.key)) {
      return Promise.resolve({
        data: null,
        error: { code: "23505", message: "duplicate lock" },
      });
    }
    this.rows.set(row.key, row);
    return Promise.resolve({ data: [{ key: row.key }], error: null });
  }

  deleteExpired(key: string, cutoffIso: string) {
    const row = this.rows.get(key);
    if (row && row.expires_at < cutoffIso) {
      this.rows.delete(key);
      return Promise.resolve({ data: [{ key }], error: null });
    }
    return Promise.resolve({ data: [], error: null });
  }

  release(key: string, ownerPath: string) {
    this.releaseCount += 1;
    const row = this.rows.get(key);
    if (!row || row.path !== ownerPath) {
      return Promise.resolve({ data: [], error: null });
    }
    this.rows.delete(key);
    return Promise.resolve({ data: [{ key }], error: null });
  }
}

Deno.test("parallel requests cannot all pass one stale identifier count", async () => {
  const store = new MemoryLockStore();
  const reservations: string[] = [];
  let countCalls = 0;

  const outcomes = await Promise.all(
    Array.from({ length: 20 }, (_, index) =>
      reserveRateLimitedAction({
        store,
        namespace: "otp-send",
        identifier: "victim@example.test",
        limit: 5,
        count: async () => {
          countCalls += 1;
          const observedBeforeConcurrentReservations = reservations.length;
          await new Promise((resolve) => setTimeout(resolve, 5));
          return observedBeforeConcurrentReservations;
        },
        reserve: async () => {
          const tag = `reserved-request-${index}`;
          reservations.push(tag);
          return tag;
        },
        nowMs: 1_700_000_000_000,
        ownerId: `owner-${index}`,
      })),
  );

  const allowed = outcomes.filter((outcome) => outcome.allowed);
  const busy = outcomes.filter(
    (outcome) => !outcome.allowed && outcome.reason === "busy",
  );
  assertEquals(allowed.length, 1);
  assertEquals(busy.length, 19);
  assertEquals(reservations.length, 1);
  assertEquals(allowed[0], { allowed: true, value: reservations[0] });
  assertEquals(
    Array.from(new Set(reservations)),
    reservations,
  );
  assertEquals(countCalls, 1);
});

Deno.test("sequential legitimate requests consume every advertised slot, then stop", async () => {
  const store = new MemoryLockStore();
  const reservations: string[] = [];
  const outcomes = [];

  for (let index = 0; index < 6; index += 1) {
    outcomes.push(
      await reserveRateLimitedAction({
        store,
        namespace: "otp-send",
        identifier: "family@example.test",
        limit: 5,
        count: () => Promise.resolve(reservations.length),
        reserve: () => {
          const tag = `otp-row-${index + 1}`;
          reservations.push(tag);
          return Promise.resolve(tag);
        },
        nowMs: 1_700_000_000_000 + index,
        ownerId: `sequential-${index}`,
      }),
    );
  }

  assertEquals(reservations, [
    "otp-row-1",
    "otp-row-2",
    "otp-row-3",
    "otp-row-4",
    "otp-row-5",
  ]);
  assertEquals(
    outcomes.map((outcome) =>
      outcome.allowed ? `allowed:${outcome.value}` : outcome.reason
    ),
    [
      "allowed:otp-row-1",
      "allowed:otp-row-2",
      "allowed:otp-row-3",
      "allowed:otp-row-4",
      "allowed:otp-row-5",
      "limit",
    ],
  );
  assertEquals(store.releaseCount, 6);
});

Deno.test("different identifiers retain independent legitimate slots", async () => {
  const store = new MemoryLockStore();
  const tags: string[] = [];
  const reserve = (identifier: string, tag: string) =>
    reserveRateLimitedAction({
      store,
      namespace: "otp-verify",
      identifier,
      limit: 10,
      count: () => Promise.resolve(0),
      reserve: async () => {
        await new Promise((resolve) => setTimeout(resolve, 2));
        tags.push(tag);
        return tag;
      },
      nowMs: 1_700_000_000_000,
      ownerId: tag,
    });

  const outcomes = await Promise.all([
    reserve("one@example.test", "attempt-one"),
    reserve("two@example.test", "attempt-two"),
  ]);

  assertEquals(outcomes, [
    { allowed: true, value: "attempt-one" },
    { allowed: true, value: "attempt-two" },
  ]);
  assertEquals(tags.sort(), ["attempt-one", "attempt-two"]);
});

Deno.test("an expired worker lease is reclaimed without weakening the cap", async () => {
  const store = new MemoryLockStore();
  let first = true;
  const originalInsert = store.insert.bind(store);
  store.insert = (row) => {
    if (first) {
      first = false;
      store.rows.set(row.key, {
        ...row,
        path: "/edge-rate-limit/otp-send/dead-worker",
        expires_at: "2023-11-14T22:12:00.000Z",
      });
    }
    return originalInsert(row);
  };

  const outcome = await reserveRateLimitedAction({
    store,
    namespace: "otp-send",
    identifier: "recovered@example.test",
    limit: 5,
    count: () => Promise.resolve(4),
    reserve: () => Promise.resolve("recovered-row"),
    nowMs: 1_700_000_000_000,
    ownerId: "new-worker",
  });

  assertEquals(outcome, { allowed: true, value: "recovered-row" });
  assertEquals(store.insertCount, 2);
  assertEquals(store.rows.size, 0);
});

Deno.test("lock-store failure performs zero count reads and zero reservations", async () => {
  let counts = 0;
  let reservations = 0;
  const store: IdentifierLockStore = {
    insert: () =>
      Promise.resolve({
        data: null,
        error: { code: "08006", message: "database unavailable" },
      }),
    deleteExpired: () => Promise.resolve({ data: [], error: null }),
    release: () => Promise.resolve({ data: [], error: null }),
  };

  await assertRejects(
    () =>
      reserveRateLimitedAction({
        store,
        namespace: "otp-verify",
        identifier: "blocked@example.test",
        limit: 10,
        count: () => {
          counts += 1;
          return Promise.resolve(0);
        },
        reserve: () => {
          reservations += 1;
          return Promise.resolve("must-not-exist");
        },
      }),
    IdentifierRateLimitError,
    "database unavailable",
  );
  assertEquals(counts, 0);
  assertEquals(reservations, 0);
});
