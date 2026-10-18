// F1231 regression + preservation tests for send-verification-email.
//
// PRE-FIX BEHAVIOUR (the bug): the "per-recipient rate limit" counted rows in
// `email_otps` — created only by send-email-otp — while this endpoint inserted,
// updated and reserved NOTHING. Its own invocations therefore never moved the
// number it gated on, so an anon-key caller (the anon key ships in every browser
// bundle) could submit unlimited 6-digit guesses and read the live code off the
// 404-vs-200 answer, bypassing verify-email-otp's ten-attempt guard, and could
// replay a valid code forever to spam the recipient and burn Resend quota.
//
// HOW THESE TESTS RUN (INV-VERIFY-023 / INV-VERIFY-024): every behavioural test
// below invokes the REAL handler out of index.ts. `loadEdgeHandler` loads that
// file verbatim and rewrites only its import specifiers — std/http `serve` to a
// capture stub, supabase-js to an in-memory PostgREST double — so the closure
// under test is the closure that ships, down to each `return`.
//
// The previous version of this file could not see that. It re-implemented the
// handler's pipeline in a local `submitVerificationResend()` and asserted
// against THAT, then checked index.ts only by searching its source text for
// `if (!slot.allowed)` and friends. Deleting one keyword — the `return` in front
// of the 429 Response — disabled the per-recipient budget in production (an
// unlimited code-guessing oracle plus unlimited billable mail) while all 13
// behavioural tests and all three source greps stayed green, because the string
// was still there and the copy still returned 429.
//
// Run:
//   deno test --no-lock --no-check --allow-all \
//     supabase/functions/send-verification-email/resend-limit_test.ts
import {
  assert,
  assertEquals,
  assertThrows,
} from "https://deno.land/std@0.220.0/assert/mod.ts";

import { loadEdgeHandler } from "../_shared/testing/load-edge-handler.ts";
import {
  createFakeSupabaseClient,
  type PostgrestOp,
  type PostgrestResult,
  setCreateClientStub,
} from "../_shared/testing/fake-supabase-client.ts";
import {
  identifierCounterKey,
  type IdentifierRateLimitStore,
  RATE_LIMIT_BUCKET_MS,
} from "../_shared/identifier-rate-limit.ts";
import {
  requireExactCount,
  requireOtpLookup,
  requireReservedAttempt,
  RESEND_ATTEMPT_REASON,
  RESEND_LOCK_NAMESPACE,
  RESEND_MAX_PER_WINDOW,
  RESEND_WINDOW_MS,
  resendWindowStartIso,
  reserveVerificationResendSlot,
  VerificationResendIntegrityError,
} from "./resend-limit.ts";

// Distinctly tagged fixtures so a wrong-source value cannot coincidentally pass.
const VICTIM = "victim.f1231@brightpath.africa";
const OTHER_RECIPIENT = "unrelated.z9@brightpath.africa";
const REAL_CODE = "314159";
const WRONG_CODE = "271828";
const OTP_ROW_ID = "otp-row-F1231-real";

Deno.env.set("SUPABASE_URL", "https://stub.supabase.test");
Deno.env.set("SUPABASE_SERVICE_ROLE_KEY", "service-role-key-for-tests");
Deno.env.set("RESEND_API_KEY", "resend-key-for-tests");

async function sha256Hex(value: string): Promise<string> {
  const digest = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(value),
  );
  return Array.from(new Uint8Array(digest))
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
}

interface OtpRecord {
  id: string;
  email: string;
  otp: string;
  used: boolean;
  expires_at: number;
  created_at: number;
}

interface AttemptRecord {
  id: string;
  email: string;
  failure_reason: string;
  success: boolean;
  created_at: number;
}

type DbFault =
  | "none"
  | "count_error"
  | "count_null"
  | "reserve_error"
  | "reserve_no_row"
  | "lookup_error";

/**
 * In-memory stand-in for the three tables this endpoint touches, with PostgREST
 * result shapes ({ count, error } / { data, error }) and a real unique-key
 * behavior for the applied atomic usage-counter RPC used by the rate limiter.
 */
class FakeDb {
  otps: OtpRecord[] = [];
  attempts: AttemptRecord[] = [];
  counters = new Map<
    string,
    { counterKey: string; periodStartMs: number; count: number }
  >();
  fault: DbFault = "none";
  reservations = 0;
  lookups = 0;
  /** Attempt row reserved by the request currently in flight. */
  lastReservedId: string | null = null;
  private nextAttempt = 1;

  store(): IdentifierRateLimitStore {
    return {
      incrementCounter: (input) => {
        const key = `${input.counterKey}\0${input.periodStartIso}`;
        const prior = this.counters.get(key)?.count ?? 0;
        const next = prior + input.increment;
        if (next < 0) {
          return Promise.resolve({
            error: { message: "counter cannot become negative" },
          });
        }
        this.counters.set(key, {
          counterKey: input.counterKey,
          periodStartMs: Date.parse(input.periodStartIso),
          count: next,
        });
        return Promise.resolve({ error: null });
      },
      readCounters: (input) => {
        const firstMs = Date.parse(input.firstBucketIso);
        const currentMs = Date.parse(input.currentBucketIso);
        const rows = [...this.counters.values()]
          .filter((row) =>
            row.counterKey === input.counterKey &&
            row.periodStartMs >= firstMs && row.periodStartMs <= currentMs
          )
          .sort((a, b) => a.periodStartMs - b.periodStartMs)
          .slice(0, input.maxRows)
          .map((row) => ({ count_value: String(row.count) }));
        return Promise.resolve({
          data: rows,
          count: rows.length,
          error: null,
        });
      },
      deleteCountersBefore: (input) => {
        const cutoffMs = Date.parse(input.cutoffIso);
        for (const [key, row] of this.counters) {
          if (
            row.counterKey === input.counterKey &&
            row.periodStartMs < cutoffMs
          ) {
            this.counters.delete(key);
          }
        }
        return Promise.resolve({ error: null });
      },
    };
  }

  countIssuances(email: string, windowStartMs: number) {
    if (this.fault === "count_error") {
      return { count: null, error: { message: "issuance count timeout" } };
    }
    if (this.fault === "count_null") return { count: null, error: null };
    return {
      count:
        this.otps.filter((row) =>
          row.email === email && row.created_at >= windowStartMs
        ).length,
      error: null,
    };
  }

  countAttempts(email: string, windowStartMs: number) {
    return {
      count: this.attempts.filter((row) =>
        row.email === email &&
        row.failure_reason === RESEND_ATTEMPT_REASON &&
        row.created_at >= windowStartMs
      ).length,
      error: null,
    };
  }

  insertAttempt(email: string, nowMs: number) {
    if (this.fault === "reserve_error") {
      return { data: null, error: { message: "insert rejected" } };
    }
    if (this.fault === "reserve_no_row") return { data: null, error: null };
    const row: AttemptRecord = {
      id: `attempt-${this.nextAttempt++}`,
      email,
      failure_reason: RESEND_ATTEMPT_REASON,
      success: false,
      created_at: nowMs,
    };
    this.attempts.push(row);
    this.reservations += 1;
    this.lastReservedId = row.id;
    return { data: { id: row.id }, error: null };
  }

  lookupOtp(email: string, codeHash: string, nowMs: number) {
    this.lookups += 1;
    if (this.fault === "lookup_error") {
      return { data: null, error: { message: "lookup timeout" } };
    }
    const match = this.otps.find((row) =>
      row.email === email && row.otp === codeHash && !row.used &&
      row.expires_at > nowMs
    );
    return { data: match ? { id: match.id } : null, error: null };
  }

  markDelivered(attemptId: string) {
    const row = this.attempts.find((attempt) => attempt.id === attemptId);
    if (!row) return { data: null, error: null };
    row.success = true;
    return { data: { id: row.id }, error: null };
  }

  /**
   * Move every recorded issuance/attempt further into the past. The handler
   * reads the wall clock, so sliding the ROWS is how a later window is
   * observed — equivalent to advancing time, without stubbing Date.
   */
  ageBy(ms: number) {
    for (const row of this.otps) {
      row.created_at -= ms;
      row.expires_at -= ms;
    }
    for (const row of this.attempts) row.created_at -= ms;
    const aged = [...this.counters.values()].map((row) => ({
      ...row,
      periodStartMs: row.periodStartMs - ms,
    }));
    this.counters.clear();
    for (const row of aged) {
      this.counters.set(
        `${row.counterKey}\0${new Date(row.periodStartMs).toISOString()}`,
        row,
      );
    }
  }
}

// ---------------------------------------------------------------------------
// The REAL handler, loaded from index.ts with only its imports redirected.
// ---------------------------------------------------------------------------

const ENTRYPOINT = new URL("./index.ts", import.meta.url);

const loaded = await loadEdgeHandler(ENTRYPOINT, {
  "../_shared/release-contained-serve.ts": new URL(
    "../_shared/testing/serve-capture.ts",
    import.meta.url,
  ).href,
  "https://esm.sh/@supabase/supabase-js@2.7.1": new URL(
    "../_shared/testing/fake-supabase-client.ts",
    import.meta.url,
  ).href,
});
const handler = loaded.handler;

function filterValue(op: PostgrestOp, column: string): unknown {
  return op.filters.find((filter) => filter.column === column)?.value;
}

function filterValueFor(
  op: PostgrestOp,
  column: string,
  operator: string,
): unknown {
  return op.filters.find((filter) =>
    filter.column === column && filter.op === operator
  )?.value;
}

/** Translate the handler's real PostgREST calls onto the in-memory tables. */
function responderFor(db: FakeDb) {
  return async (op: PostgrestOp): Promise<PostgrestResult> => {
    const store = db.store();
    if (op.table === "usage_counters") {
      if (op.verb === "delete") {
        return await store.deleteCountersBefore({
          counterKey: String(filterValue(op, "counter_key")),
          cutoffIso: String(filterValueFor(op, "period_start", "lt")),
        });
      }
      if (op.verb === "select") {
        return await store.readCounters({
          counterKey: String(filterValue(op, "counter_key")),
          firstBucketIso: String(
            filterValueFor(op, "period_start", "gte"),
          ),
          currentBucketIso: String(
            filterValueFor(op, "period_start", "lte"),
          ),
          maxRows: Number(filterValueFor(op, "", "limit")),
        });
      }
    }

    const nowMs = Date.now();
    if (op.table === "email_otps") {
      if (op.selectOptions?.head === true) {
        const windowStartMs = Date.parse(
          String(filterValue(op, "created_at")),
        );
        return db.countIssuances(
          String(filterValue(op, "email")),
          windowStartMs,
        );
      }
      return db.lookupOtp(
        String(filterValue(op, "email")),
        String(filterValue(op, "otp")),
        nowMs,
      );
    }

    if (op.table === "login_attempts") {
      if (op.verb === "insert") {
        const payload = op.payload as { email?: string };
        return db.insertAttempt(String(payload?.email), nowMs);
      }
      if (op.verb === "update") {
        return db.markDelivered(String(filterValue(op, "id")));
      }
      if (op.selectOptions?.head === true) {
        const windowStartMs = Date.parse(
          String(filterValue(op, "created_at")),
        );
        assertEquals(
          filterValue(op, "failure_reason"),
          RESEND_ATTEMPT_REASON,
          "this endpoint's own slots must be counted under its own tag",
        );
        return db.countAttempts(
          String(filterValue(op, "email")),
          windowStartMs,
        );
      }
    }

    throw new Error(
      `unexpected query: ${op.verb} ${op.table} ${JSON.stringify(op.filters)}`,
    );
  };
}

interface SubmitOutcome {
  status: number;
  emailSent: boolean;
  attemptId: string | null;
  idempotencyKey: string | null;
  body: Record<string, unknown>;
}

/**
 * Drive the deployed handler exactly as the edge runtime would: an anon-key
 * POST carrying the recipient and the code. No decision logic lives here — the
 * status codes below are the handler's own.
 */
async function submitVerificationResend(
  db: FakeDb,
  email: string,
  code: string,
): Promise<SubmitOutcome> {
  setCreateClientStub(() =>
    createFakeSupabaseClient({
      respond: responderFor(db),
      rpc: (name, rawArgs) => {
        assertEquals(name, "increment_usage_counter");
        const args = rawArgs as Record<string, unknown>;
        return db.store().incrementCounter({
          counterKey: String(args.p_counter_key),
          periodStartIso: String(args.p_period_start),
          periodEndIso: String(args.p_period_end),
          increment: Number(args.p_increment),
        });
      },
    })
  );
  db.lastReservedId = null;

  let emailSent = false;
  let idempotencyKey: string | null = null;
  const realFetch = globalThis.fetch;
  globalThis.fetch = ((input: string | URL | Request, init?: RequestInit) => {
    const url = typeof input === "string" ? input : String(input);
    if (!url.startsWith("https://api.resend.com/")) {
      throw new Error(`unexpected outbound request to ${url}`);
    }
    emailSent = true;
    idempotencyKey =
      (init?.headers as Record<string, string>)?.["Idempotency-Key"] ?? null;
    return Promise.resolve(
      new Response(JSON.stringify({ id: "resend-message-1" }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      }),
    );
    // deno-lint-ignore no-explicit-any
  }) as any;

  try {
    const response = await handler(
      new Request("https://edge.test/send-verification-email", {
        method: "POST",
        headers: {
          "apikey": "anon-key-shipped-in-every-client",
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ to: email, code }),
      }),
    );
    const body = await response.json();
    return {
      status: response.status,
      emailSent,
      attemptId: db.lastReservedId,
      idempotencyKey,
      body,
    };
  } finally {
    globalThis.fetch = realFetch;
  }
}

async function seedIssuedCode(
  db: FakeDb,
  email = VICTIM,
  code = REAL_CODE,
  createdAtMs = Date.now() - 60_000,
): Promise<void> {
  db.otps.push({
    id: OTP_ROW_ID,
    email,
    otp: await sha256Hex(code),
    used: false,
    expires_at: createdAtMs + 10 * 60 * 1000,
    created_at: createdAtMs,
  });
}

// ---------------------------------------------------------------------------
// LOADER INTEGRITY — if this fails, nothing below is testing index.ts.
// ---------------------------------------------------------------------------

Deno.test("the subject under test is the deployed entrypoint, not a copy", () => {
  assertEquals(
    loaded.rewrites["../_shared/release-contained-serve.ts"],
    new URL("../_shared/testing/serve-capture.ts", import.meta.url).href,
    "the contained serve boundary must be captured, never bound to a port",
  );
  assert(
    loaded.rewrites["./resend-limit.ts"]?.endsWith(
      "send-verification-email/resend-limit.ts",
    ),
    "the REAL reservation module must be loaded, not a double",
  );
  assertEquals(typeof handler, "function");
});

// ---------------------------------------------------------------------------
// REGRESSION — every one of these was unlimited / silently wrong pre-fix.
// ---------------------------------------------------------------------------

Deno.test("F1231 regression: wrong guesses consume the budget and are cut off", async () => {
  const db = new FakeDb();
  await seedIssuedCode(db); // one issuance already charged to the recipient

  const statuses: number[] = [];
  for (let attempt = 0; attempt < RESEND_MAX_PER_WINDOW + 2; attempt++) {
    statuses.push(
      (await submitVerificationResend(db, VICTIM, WRONG_CODE)).status,
    );
  }

  assert(statuses.length > 0, "the guess sequence must not be empty");
  // 1 issuance + 4 reserved guesses fills the 5-slot window budget.
  assertEquals(statuses.slice(0, RESEND_MAX_PER_WINDOW - 1), [
    404,
    404,
    404,
    404,
  ]);
  assertEquals(
    statuses.slice(RESEND_MAX_PER_WINDOW - 1),
    [429, 429, 429],
    "further guesses must be refused, not answered with the oracle",
  );
  assertEquals(
    db.reservations,
    RESEND_MAX_PER_WINDOW - 1,
    "each served guess must persist exactly one durable slot",
  );
  assertEquals(
    db.attempts.every((row) => row.failure_reason === RESEND_ATTEMPT_REASON),
    true,
  );
});

Deno.test("F1231 regression: a valid code cannot be replayed without limit", async () => {
  const db = new FakeDb();
  await seedIssuedCode(db);

  const outcomes: SubmitOutcome[] = [];
  for (let attempt = 0; attempt < RESEND_MAX_PER_WINDOW + 1; attempt++) {
    outcomes.push(await submitVerificationResend(db, VICTIM, REAL_CODE));
  }

  const statuses = outcomes.map((outcome) => outcome.status);
  assert(statuses.includes(200), "the genuine code must send at least once");
  assertEquals(
    statuses.filter((status) => status === 200).length,
    RESEND_MAX_PER_WINDOW - 1,
    "replays beyond the recipient's window budget must be refused",
  );
  assertEquals(statuses[statuses.length - 1], 429);
  assertEquals(
    outcomes.filter((outcome) => outcome.emailSent).length,
    RESEND_MAX_PER_WINDOW - 1,
    "a refused replay must not reach Resend at all",
  );
});

Deno.test("F1231 regression: the reservation happens BEFORE the code is compared", async () => {
  const db = new FakeDb();
  await seedIssuedCode(db);

  const outcome = await submitVerificationResend(db, VICTIM, WRONG_CODE);

  assertEquals(outcome.status, 404);
  assertEquals(db.reservations, 1, "a wrong guess still costs a durable slot");
  assertEquals(db.lookups, 1);
  assert(outcome.attemptId !== null, "the guess is tied to its reserved row");
});

Deno.test("F1231 regression: a full atomic counter refuses another guess", async () => {
  const db = new FakeDb();
  await seedIssuedCode(db);

  const counterKey = await identifierCounterKey(
    RESEND_LOCK_NAMESPACE,
    VICTIM,
    RESEND_WINDOW_MS,
  );
  await db.store().incrementCounter({
    counterKey,
    periodStartIso: new Date(
      Math.floor(Date.now() / RATE_LIMIT_BUCKET_MS) * RATE_LIMIT_BUCKET_MS,
    ).toISOString(),
    periodEndIso: new Date(Date.now() + RESEND_WINDOW_MS).toISOString(),
    increment: RESEND_MAX_PER_WINDOW,
  });

  const concurrent = await submitVerificationResend(db, VICTIM, WRONG_CODE);

  assertEquals(concurrent.status, 429, "the racing request must be refused");
  assertEquals(concurrent.attemptId, null);
  assertEquals(db.reservations, 0);
  assertEquals(db.lookups, 0, "no unmetered code comparison may happen");
});

Deno.test("F1231 regression: an unavailable count fails closed — no reservation, no send", async () => {
  for (const fault of ["count_error", "count_null"] as const) {
    const db = new FakeDb();
    await seedIssuedCode(db);
    db.fault = fault;

    const outcome = await submitVerificationResend(db, VICTIM, REAL_CODE);

    assertEquals(outcome.status, 503, `fault ${fault} must fail closed`);
    assertEquals(outcome.emailSent, false);
    assertEquals(db.reservations, 0);
    assertEquals(db.lookups, 0);
  }
});

Deno.test("F1231 regression: a reservation that persisted nothing fails closed", async () => {
  for (const fault of ["reserve_error", "reserve_no_row"] as const) {
    const db = new FakeDb();
    await seedIssuedCode(db);
    db.fault = fault;

    const outcome = await submitVerificationResend(db, VICTIM, REAL_CODE);

    assertEquals(outcome.status, 503, `fault ${fault} must fail closed`);
    assertEquals(outcome.emailSent, false);
    assertEquals(db.lookups, 0, "no unmetered code comparison may happen");
  }
});

Deno.test("F1231 regression: a failed OTP lookup is 503, never a legitimate-looking 404", async () => {
  const db = new FakeDb();
  await seedIssuedCode(db);
  db.fault = "lookup_error";

  const outcome = await submitVerificationResend(db, VICTIM, REAL_CODE);

  assertEquals(outcome.status, 503);
  assertEquals(outcome.emailSent, false);
  assertThrows(
    () => requireOtpLookup({ data: null, error: { message: "timeout" } }),
    VerificationResendIntegrityError,
  );
});

// ---------------------------------------------------------------------------
// PRESERVATION — the legitimate resend must still work.
// ---------------------------------------------------------------------------

Deno.test("preservation: a genuine unexpired code is still emailed", async () => {
  const db = new FakeDb();
  await seedIssuedCode(db);

  const outcome = await submitVerificationResend(db, VICTIM, REAL_CODE);

  assertEquals(outcome.status, 200);
  assertEquals(outcome.emailSent, true);
  assert(outcome.attemptId !== null);
  assertEquals(db.reservations, 1);
  assertEquals(
    outcome.idempotencyKey,
    `verification-email:${outcome.attemptId}`,
    "the send must be keyed to the exact slot it consumed",
  );
  assertEquals(
    db.attempts.find((row) => row.id === outcome.attemptId)?.success,
    true,
    "a delivered send reclassifies its own reserved slot",
  );
  assertEquals(
    db.lookupOtp(VICTIM, await sha256Hex(REAL_CODE), Date.now()).data?.id,
    OTP_ROW_ID,
    "the lookup must resolve the tagged issued row",
  );
});

Deno.test("preservation: exactly the documented budget is served before the cut-off", async () => {
  const db = new FakeDb(); // no prior issuance: the full budget is available
  const statuses: number[] = [];
  for (let attempt = 0; attempt < RESEND_MAX_PER_WINDOW + 1; attempt++) {
    statuses.push(
      (await submitVerificationResend(db, VICTIM, WRONG_CODE)).status,
    );
  }

  assertEquals(statuses.length, RESEND_MAX_PER_WINDOW + 1);
  assertEquals(
    statuses.filter((status) => status !== 429).length,
    RESEND_MAX_PER_WINDOW,
    "the limiter must not be off-by-one strict",
  );
  assertEquals(statuses[RESEND_MAX_PER_WINDOW], 429);
});

Deno.test("preservation: a genuinely absent code still renders as 404, not an error", async () => {
  const db = new FakeDb();
  await seedIssuedCode(db);

  const wrongCode = await submitVerificationResend(db, VICTIM, WRONG_CODE);
  assertEquals(wrongCode.status, 404);
  assertEquals(wrongCode.emailSent, false);

  // An expired issuance is also legitimately "no matching code".
  const expiredDb = new FakeDb();
  await seedIssuedCode(
    expiredDb,
    VICTIM,
    REAL_CODE,
    Date.now() - 30 * 60 * 1000,
  );
  assert(expiredDb.otps.length > 0, "fixture must contain the expired row");
  const expired = await submitVerificationResend(expiredDb, VICTIM, REAL_CODE);
  assertEquals(expired.status, 404);
  assertEquals(
    requireOtpLookup({ data: null, error: null }),
    null,
    "an empty result stays empty — it must not throw",
  );
});

Deno.test("preservation: the budget is per recipient, not global", async () => {
  const db = new FakeDb();
  await seedIssuedCode(db);
  for (let attempt = 0; attempt < RESEND_MAX_PER_WINDOW + 1; attempt++) {
    await submitVerificationResend(db, VICTIM, WRONG_CODE);
  }
  assertEquals(
    (await submitVerificationResend(db, VICTIM, REAL_CODE)).status,
    429,
    "the abused recipient stays locked out",
  );

  await seedIssuedCode(db, OTHER_RECIPIENT, REAL_CODE);
  const other = await submitVerificationResend(db, OTHER_RECIPIENT, REAL_CODE);

  assertEquals(other.status, 200, "an unrelated recipient is unaffected");
  assertEquals(other.emailSent, true);
});

Deno.test("preservation: slots outside the window stop counting", async () => {
  const db = new FakeDb();
  await seedIssuedCode(db);
  for (let attempt = 0; attempt < RESEND_MAX_PER_WINDOW; attempt++) {
    await submitVerificationResend(db, VICTIM, WRONG_CODE);
  }
  assertEquals(
    (await submitVerificationResend(db, VICTIM, REAL_CODE)).status,
    429,
  );

  // Every spent slot ages out of the sliding window; a fresh issuance follows.
  db.ageBy(RESEND_WINDOW_MS + 1_000);
  await seedIssuedCode(db, VICTIM, REAL_CODE);
  const later = await submitVerificationResend(db, VICTIM, REAL_CODE);

  assertEquals(
    later.status,
    200,
    "the window must slide, not lock out forever",
  );
});

Deno.test("preservation: the transport gate still refuses a caller with no api key", async () => {
  const db = new FakeDb();
  await seedIssuedCode(db);
  setCreateClientStub(() =>
    createFakeSupabaseClient({ respond: responderFor(db) })
  );

  const response = await handler(
    new Request("https://edge.test/send-verification-email", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ to: VICTIM, code: REAL_CODE }),
    }),
  );
  await response.body?.cancel();

  assertEquals(response.status, 401);
  assertEquals(db.reservations, 0);
});

// ---------------------------------------------------------------------------
// UNIT — the fail-closed helpers the handler above depends on.
// ---------------------------------------------------------------------------

Deno.test("requireExactCount accepts a genuine zero and refuses an unavailable one", () => {
  assertEquals(requireExactCount({ count: 0, error: null }, "issuance"), 0);
  assertEquals(requireExactCount({ count: 4, error: null }, "issuance"), 4);
  assertThrows(
    () => requireExactCount({ count: null, error: null }, "issuance"),
    VerificationResendIntegrityError,
  );
  assertThrows(
    () => requireReservedAttempt({ data: null, error: null }),
    VerificationResendIntegrityError,
  );
  assertEquals(
    resendWindowStartIso(1_000_000_000_000),
    new Date(1_000_000_000_000 - RESEND_WINDOW_MS).toISOString(),
  );
});

Deno.test("the shared reservation primitive charges the atomic counter before reserve", async () => {
  const db = new FakeDb();
  const outcome = await reserveVerificationResendSlot({
    store: db.store(),
    email: VICTIM,
    countRecent: () => Promise.resolve(0),
    reserveAttempt: () => {
      assert(
        db.counters.size > 0,
        "the durable counter ticket must precede the protected insert",
      );
      return Promise.resolve(
        requireReservedAttempt(db.insertAttempt(VICTIM, Date.now())),
      );
    },
  });

  assertEquals(outcome.allowed, true);
  assertEquals(db.reservations, 1);
});
