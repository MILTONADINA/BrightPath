import {
  assert,
  assertEquals,
  assertRejects,
} from "https://deno.land/std@0.220.0/assert/mod.ts";
import {
  identifierCounterKey,
  IdentifierRateLimitError,
  type IdentifierRateLimitStore,
  RATE_LIMIT_BUCKET_MS,
  reserveRateLimitedAction,
} from "./identifier-rate-limit.ts";

const WINDOW_MS = 15 * 60 * 1000;
const START_MS = 1_700_000_000_000;

interface CounterRow {
  counterKey: string;
  periodStartIso: string;
  count: number;
}

class MemoryCounterStore implements IdentifierRateLimitStore {
  rows = new Map<string, CounterRow>();
  increments: number[] = [];
  readError: { message: string } | null = null;
  incrementError: { message: string } | null = null;

  private rowKey(counterKey: string, periodStartIso: string): string {
    return `${counterKey}\0${periodStartIso}`;
  }

  incrementCounter(input: {
    counterKey: string;
    periodStartIso: string;
    periodEndIso: string;
    increment: number;
  }) {
    if (this.incrementError) {
      return Promise.resolve({ error: this.incrementError });
    }
    const key = this.rowKey(input.counterKey, input.periodStartIso);
    const prior = this.rows.get(key)?.count ?? 0;
    const next = prior + input.increment;
    if (next < 0) {
      return Promise.resolve({
        error: { message: "counter cannot become negative" },
      });
    }
    this.rows.set(key, {
      counterKey: input.counterKey,
      periodStartIso: input.periodStartIso,
      count: next,
    });
    this.increments.push(input.increment);
    return Promise.resolve({ error: null });
  }

  readCounters(input: {
    counterKey: string;
    firstBucketIso: string;
    currentBucketIso: string;
    maxRows: number;
  }) {
    if (this.readError) {
      return Promise.resolve({
        data: null,
        count: null,
        error: this.readError,
      });
    }
    const rows = [...this.rows.values()]
      .filter((row) =>
        row.counterKey === input.counterKey &&
        row.periodStartIso >= input.firstBucketIso &&
        row.periodStartIso <= input.currentBucketIso
      )
      .sort((a, b) => a.periodStartIso.localeCompare(b.periodStartIso))
      .slice(0, input.maxRows)
      .map((row) => ({ count_value: String(row.count) }));
    return Promise.resolve({ data: rows, count: rows.length, error: null });
  }

  deleteCountersBefore(input: { counterKey: string; cutoffIso: string }) {
    for (const [key, row] of this.rows) {
      if (
        row.counterKey === input.counterKey &&
        row.periodStartIso < input.cutoffIso
      ) {
        this.rows.delete(key);
      }
    }
    return Promise.resolve({ error: null });
  }

  total(counterKey: string): number {
    return [...this.rows.values()]
      .filter((row) => row.counterKey === counterKey)
      .reduce((sum, row) => sum + row.count, 0);
  }
}

function bucketIso(nowMs: number): string {
  return new Date(
    Math.floor(nowMs / RATE_LIMIT_BUCKET_MS) * RATE_LIMIT_BUCKET_MS,
  ).toISOString();
}

async function seedCounter(
  store: MemoryCounterStore,
  namespace: string,
  identifier: string,
  count: number,
  nowMs = START_MS,
): Promise<string> {
  const counterKey = await identifierCounterKey(
    namespace,
    identifier,
    WINDOW_MS,
  );
  await store.incrementCounter({
    counterKey,
    periodStartIso: bucketIso(nowMs),
    periodEndIso: new Date(nowMs + WINDOW_MS).toISOString(),
    increment: count,
  });
  return counterKey;
}

Deno.test("sequential legitimate requests consume every advertised slot, then stop", async () => {
  const store = new MemoryCounterStore();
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
        windowMs: WINDOW_MS,
        nowMs: START_MS + index,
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
});

Deno.test("first use conservatively carries the prior durable ledger into the atomic counter", async () => {
  const store = new MemoryCounterStore();
  let priorLedger = 4;
  const allowed: string[] = [];

  for (let index = 0; index < 2; index += 1) {
    const result = await reserveRateLimitedAction({
      store,
      namespace: "otp-send",
      identifier: "transition@example.test",
      limit: 5,
      count: () => Promise.resolve(priorLedger),
      reserve: () => {
        priorLedger += 1;
        allowed.push(`new-${index}`);
        return Promise.resolve(`new-${index}`);
      },
      windowMs: WINDOW_MS,
      nowMs: START_MS + index,
    });
    assertEquals(result.allowed, index === 0);
  }

  assertEquals(allowed, ["new-0"]);
  assertEquals(store.increments, [4, 1, 1, -1]);
});

Deno.test("an owner paused beyond the old lease cannot exceed the final slot after a successor wins", async () => {
  const namespace = "otp-verify";
  const identifier = "paused-owner@example.test";
  const store = new MemoryCounterStore();
  const counterKey = await seedCounter(
    store,
    namespace,
    identifier,
    4,
  );
  let clockMs = START_MS;
  let releasePaused!: () => void;
  let announcePaused!: () => void;
  const paused = new Promise<void>((resolve) => announcePaused = resolve);
  const release = new Promise<void>((resolve) => releasePaused = resolve);
  let pauseFirstTicket = true;
  const delayedStore: IdentifierRateLimitStore = {
    deleteCountersBefore: (input) => store.deleteCountersBefore(input),
    readCounters: (input) => store.readCounters(input),
    incrementCounter: async (input) => {
      if (pauseFirstTicket && input.increment === 1) {
        pauseFirstTicket = false;
        announcePaused();
        await release;
      }
      return await store.incrementCounter(input);
    },
  };
  const reservations: string[] = [];

  const oldOwner = reserveRateLimitedAction({
    store: delayedStore,
    namespace,
    identifier,
    limit: 5,
    count: () => Promise.resolve(4),
    reserve: () => {
      reservations.push("old-owner");
      return Promise.resolve("old-owner");
    },
    windowMs: WINDOW_MS,
    now: () => clockMs,
  });
  await paused;

  // The successor begins after the former 30-second lease would have expired.
  clockMs += 31_000;
  const successor = await reserveRateLimitedAction({
    store,
    namespace,
    identifier,
    limit: 5,
    count: () => Promise.resolve(4),
    reserve: () => {
      reservations.push("successor");
      return Promise.resolve("successor");
    },
    windowMs: WINDOW_MS,
    now: () => clockMs,
  });
  releasePaused();
  const resumed = await oldOwner;

  assertEquals(successor, { allowed: true, value: "successor" });
  assertEquals(resumed, { allowed: false, reason: "limit" });
  assertEquals(reservations, ["successor"]);
  assertEquals(store.total(counterKey), 5);
});

Deno.test("parallel callers can under-admit but can never exceed the aggregate cap", async () => {
  const store = new MemoryCounterStore();
  const reservations: number[] = [];
  const outcomes = await Promise.all(
    Array.from({ length: 20 }, (_, index) =>
      reserveRateLimitedAction({
        store,
        namespace: "otp-send",
        identifier: "parallel@example.test",
        limit: 5,
        count: () => Promise.resolve(0),
        reserve: () => {
          reservations.push(index);
          return Promise.resolve(index);
        },
        windowMs: WINDOW_MS,
        nowMs: START_MS,
      })),
  );

  const admitted = outcomes.filter((outcome) => outcome.allowed).length;
  assert(admitted <= 5, "the atomic ticket total is the hard upper bound");
  assertEquals(reservations.length, admitted);
});

Deno.test("different identifiers retain independent budgets", async () => {
  const store = new MemoryCounterStore();
  const outcomes = await Promise.all([
    reserveRateLimitedAction({
      store,
      namespace: "otp-verify",
      identifier: "one@example.test",
      limit: 1,
      count: () => Promise.resolve(0),
      reserve: () => Promise.resolve("one"),
      windowMs: WINDOW_MS,
      nowMs: START_MS,
    }),
    reserveRateLimitedAction({
      store,
      namespace: "otp-verify",
      identifier: "two@example.test",
      limit: 1,
      count: () => Promise.resolve(0),
      reserve: () => Promise.resolve("two"),
      windowMs: WINDOW_MS,
      nowMs: START_MS,
    }),
  ]);

  assertEquals(outcomes, [
    { allowed: true, value: "one" },
    { allowed: true, value: "two" },
  ]);
});

Deno.test("expired buckets are removed and a later rolling window gets fresh slots", async () => {
  const store = new MemoryCounterStore();
  const first = await reserveRateLimitedAction({
    store,
    namespace: "otp-send",
    identifier: "aged@example.test",
    limit: 1,
    count: () => Promise.resolve(0),
    reserve: () => Promise.resolve("first"),
    windowMs: WINDOW_MS,
    nowMs: START_MS,
  });
  const later = await reserveRateLimitedAction({
    store,
    namespace: "otp-send",
    identifier: "aged@example.test",
    limit: 1,
    count: () => Promise.resolve(0),
    reserve: () => Promise.resolve("later"),
    windowMs: WINDOW_MS,
    nowMs: START_MS + WINDOW_MS + RATE_LIMIT_BUCKET_MS + 1,
  });

  assertEquals(first, { allowed: true, value: "first" });
  assertEquals(later, { allowed: true, value: "later" });
});

Deno.test("counter and legacy-ledger failures perform no protected action", async () => {
  const incrementFailure = new MemoryCounterStore();
  incrementFailure.incrementError = { message: "atomic counter unavailable" };
  let reservations = 0;
  await assertRejects(
    () =>
      reserveRateLimitedAction({
        store: incrementFailure,
        namespace: "otp-send",
        identifier: "blocked@example.test",
        limit: 5,
        count: () => Promise.resolve(0),
        reserve: () => {
          reservations += 1;
          return Promise.resolve("must-not-run");
        },
      }),
    IdentifierRateLimitError,
    "atomic counter unavailable",
  );

  const invalidLegacy = new MemoryCounterStore();
  await assertRejects(
    () =>
      reserveRateLimitedAction({
        store: invalidLegacy,
        namespace: "otp-send",
        identifier: "invalid@example.test",
        limit: 5,
        count: () => Promise.resolve(-1),
        reserve: () => {
          reservations += 1;
          return Promise.resolve("must-not-run");
        },
      }),
    IdentifierRateLimitError,
    "count was invalid",
  );
  assertEquals(reservations, 0);
});

Deno.test("the applied DDL contains the exact atomic counter this helper calls", async () => {
  const ddl = await Deno.readTextFile(
    new URL("../../../backend/prisma/applied-ddl.sql", import.meta.url),
  );
  assert(
    /CREATE OR REPLACE FUNCTION public\.increment_usage_counter\(/.test(ddl),
  );
  assert(
    /DO UPDATE SET count_value = public\.usage_counters\.count_value \+ p_increment/
      .test(
        ddl,
      ),
  );
  assert(
    /GRANT EXECUTE ON FUNCTION public\.increment_usage_counter[\s\S]*TO service_role/
      .test(
        ddl,
      ),
  );
});
