// send-verification-email retirement tests (formerly F1231 regression +
// preservation tests).
//
// HISTORY: the endpoint (re)sent a body-supplied 6-digit code from the edge
// runtime through Resend. F1231 made it meter every attempt before comparing
// the code. SIGNUP_VERIFICATION_CODE is now a NestJS system email effect
// (EMAIL-SYSTEM-EFFECT; CLAUDE.md rule 3): POST /auth/verification/resend
// issues a fresh challenge and sends only through SystemEmailBoundaryService.
// The edge endpoint therefore answers a fixed, non-identifying 410 and performs
// no reservation, lookup or send. The F1231 scenarios are kept, each now
// asserting the refusal plus the absence of every effect; the pure
// resend-limit.ts helpers keep their unit tests at the bottom.
//
// HOW THESE TESTS RUN (INV-VERIFY-023 / INV-VERIFY-024): every behavioural test
// below invokes the REAL handler out of index.ts. `loadEdgeHandler` loads that
// file verbatim and rewrites only its import specifiers — std/http `serve` to a
// capture stub, supabase-js (should a regression re-import it) to an in-memory
// PostgREST double — so the closure under test is the closure that ships.
//
// Run:
//   bash scripts/test-edge-functions.sh \
//     supabase/functions/send-verification-email/resend-limit_test.ts
import {
  assert,
  assertEquals,
  assertThrows,
} from "https://deno.land/std@0.220.0/assert/mod.ts";

import { loadEdgeHandler } from "../_shared/testing/load-edge-handler.ts";
import {
  RETIRED_EDGE_CODE,
  RETIRED_EDGE_ERROR,
} from "../_shared/testing/retired-email-harness.ts";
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
  "npm:@supabase/supabase-js@2.7.1": new URL(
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
    loaded.rewrites["../_shared/retired-edge.ts"]?.endsWith(
      "_shared/retired-edge.ts",
    ),
    "the REAL shared refusal must be loaded, not a double",
  );
  assertEquals(
    loaded.rewrites["./resend-limit.ts"],
    undefined,
    "the retired entrypoint must no longer reach the resend reservation path",
  );
  assertEquals(typeof handler, "function");
});

// ---------------------------------------------------------------------------
// RETIREMENT — SIGNUP_VERIFICATION_CODE is a NestJS system email effect
// (POST /auth/verification/resend -> SystemEmailBoundaryService). Each test
// below replaces the F1231 regression/preservation test of the same scenario
// (named in its comment): the request that used to be metered, compared and
// possibly emailed is now refused with the fixed 410 body, with no slot
// reservation, no code comparison and no provider call. The positive delivery
// assertion moved to backend/src/auth/auth-verification.service.spec.ts
// ("resend emails a fresh code through the system boundary under the new
// challenge id").
// ---------------------------------------------------------------------------

const REPLACEMENT = "/auth/verification/resend";

function assertRefusedWithoutEffect(outcome: SubmitOutcome, db: FakeDb): void {
  assertEquals(outcome.status, 410, "a retired endpoint must answer 410");
  assertEquals(outcome.body, {
    error: RETIRED_EDGE_ERROR,
    code: RETIRED_EDGE_CODE,
    replacement: REPLACEMENT,
  });
  assertEquals(outcome.emailSent, false, "a retired endpoint must not email");
  assertEquals(outcome.idempotencyKey, null);
  assertEquals(outcome.attemptId, null, "no slot may be reserved");
  assertEquals(db.reservations, 0, "no slot may be reserved");
  assertEquals(db.lookups, 0, "no code comparison may happen");
}

// Replaces "F1231 regression: wrong guesses consume the budget and are cut off".
Deno.test("retired: wrong guesses are refused with 410 and never consult the code oracle", async () => {
  const db = new FakeDb();
  await seedIssuedCode(db);

  const outcomes: SubmitOutcome[] = [];
  for (let attempt = 0; attempt < RESEND_MAX_PER_WINDOW + 2; attempt++) {
    outcomes.push(await submitVerificationResend(db, VICTIM, WRONG_CODE));
  }

  assertEquals(outcomes.length, RESEND_MAX_PER_WINDOW + 2);
  for (const outcome of outcomes) assertRefusedWithoutEffect(outcome, db);
  assertEquals(db.attempts.length, 0);
});

// Replaces "F1231 regression: a valid code cannot be replayed without limit".
Deno.test("retired: a genuine code is never re-sent, however often it is replayed", async () => {
  const db = new FakeDb();
  await seedIssuedCode(db);

  const outcomes: SubmitOutcome[] = [];
  for (let attempt = 0; attempt < RESEND_MAX_PER_WINDOW + 1; attempt++) {
    outcomes.push(await submitVerificationResend(db, VICTIM, REAL_CODE));
  }

  assertEquals(outcomes.length, RESEND_MAX_PER_WINDOW + 1);
  for (const outcome of outcomes) assertRefusedWithoutEffect(outcome, db);
  assertEquals(
    outcomes.filter((outcome) => outcome.emailSent).length,
    0,
    "no replay may reach Resend at all",
  );
});

// Replaces "F1231 regression: the reservation happens BEFORE the code is compared".
Deno.test("retired: a guess is refused before any reservation or code comparison", async () => {
  const db = new FakeDb();
  await seedIssuedCode(db);

  const outcome = await submitVerificationResend(db, VICTIM, WRONG_CODE);

  assertRefusedWithoutEffect(outcome, db);
});

// Replaces "F1231 regression: a full atomic counter refuses another guess".
Deno.test("retired: a full atomic counter is neither read nor charged", async () => {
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
  const before = [...db.counters.values()].map((row) => row.count);

  const outcome = await submitVerificationResend(db, VICTIM, WRONG_CODE);

  assertRefusedWithoutEffect(outcome, db);
  assertEquals(
    [...db.counters.values()].map((row) => row.count),
    before,
    "the retired endpoint must not touch the atomic counter",
  );
});

// Replaces "F1231 regression: an unavailable count fails closed — no reservation, no send".
Deno.test("retired: an unavailable count cannot turn the refusal into a send or a 503", async () => {
  for (const fault of ["count_error", "count_null"] as const) {
    const db = new FakeDb();
    await seedIssuedCode(db);
    db.fault = fault;

    const outcome = await submitVerificationResend(db, VICTIM, REAL_CODE);

    assertRefusedWithoutEffect(outcome, db);
  }
});

// Replaces "F1231 regression: a reservation that persisted nothing fails closed".
Deno.test("retired: a failing reservation store cannot turn the refusal into a send", async () => {
  for (const fault of ["reserve_error", "reserve_no_row"] as const) {
    const db = new FakeDb();
    await seedIssuedCode(db);
    db.fault = fault;

    const outcome = await submitVerificationResend(db, VICTIM, REAL_CODE);

    assertRefusedWithoutEffect(outcome, db);
  }
});

// Replaces "F1231 regression: a failed OTP lookup is 503, never a legitimate-looking 404".
Deno.test("retired: a failing OTP lookup cannot turn the refusal into a send", async () => {
  const db = new FakeDb();
  await seedIssuedCode(db);
  db.fault = "lookup_error";

  const outcome = await submitVerificationResend(db, VICTIM, REAL_CODE);

  assertRefusedWithoutEffect(outcome, db);
  assertThrows(
    () => requireOtpLookup({ data: null, error: { message: "timeout" } }),
    VerificationResendIntegrityError,
  );
});

// Replaces "preservation: a genuine unexpired code is still emailed".
Deno.test("retired: a genuine unexpired code is refused with 410 and not emailed", async () => {
  const db = new FakeDb();
  await seedIssuedCode(db);

  const outcome = await submitVerificationResend(db, VICTIM, REAL_CODE);

  assertRefusedWithoutEffect(outcome, db);
  assertEquals(
    db.lookupOtp(VICTIM, await sha256Hex(REAL_CODE), Date.now()).data?.id,
    OTP_ROW_ID,
    "the fixture really held a genuine issued code that would have been sent",
  );
});

// Replaces "preservation: exactly the documented budget is served before the cut-off".
Deno.test("retired: no request is served before or after the former budget", async () => {
  const db = new FakeDb();
  const outcomes: SubmitOutcome[] = [];
  for (let attempt = 0; attempt < RESEND_MAX_PER_WINDOW + 1; attempt++) {
    outcomes.push(await submitVerificationResend(db, VICTIM, WRONG_CODE));
  }

  assertEquals(outcomes.length, RESEND_MAX_PER_WINDOW + 1);
  for (const outcome of outcomes) assertRefusedWithoutEffect(outcome, db);
});

// Replaces "preservation: a genuinely absent code still renders as 404, not an error".
Deno.test("retired: absent and expired codes get the same fixed refusal as a genuine one", async () => {
  const db = new FakeDb();
  await seedIssuedCode(db);

  const genuine = await submitVerificationResend(db, VICTIM, REAL_CODE);
  const wrongCode = await submitVerificationResend(db, VICTIM, WRONG_CODE);
  assertRefusedWithoutEffect(wrongCode, db);

  const expiredDb = new FakeDb();
  await seedIssuedCode(
    expiredDb,
    VICTIM,
    REAL_CODE,
    Date.now() - 30 * 60 * 1000,
  );
  assert(expiredDb.otps.length > 0, "fixture must contain the expired row");
  const expired = await submitVerificationResend(expiredDb, VICTIM, REAL_CODE);
  assertRefusedWithoutEffect(expired, expiredDb);
  assertEquals(wrongCode.body, genuine.body, "the refusal is not an oracle");
  assertEquals(expired.body, genuine.body, "the refusal is not an oracle");
  assertEquals(
    requireOtpLookup({ data: null, error: null }),
    null,
    "an empty result stays empty — it must not throw",
  );
});

// Replaces "preservation: the budget is per recipient, not global".
Deno.test("retired: every recipient receives the same fixed, non-identifying refusal", async () => {
  const db = new FakeDb();
  await seedIssuedCode(db);
  await seedIssuedCode(db, OTHER_RECIPIENT, REAL_CODE);

  const victim = await submitVerificationResend(db, VICTIM, REAL_CODE);
  const other = await submitVerificationResend(db, OTHER_RECIPIENT, REAL_CODE);

  assertRefusedWithoutEffect(victim, db);
  assertRefusedWithoutEffect(other, db);
  assertEquals(other.body, victim.body);
  assertEquals(
    JSON.stringify(victim.body).includes("victim.f1231"),
    false,
    "the refusal must not reflect the recipient",
  );
});

// Replaces "preservation: slots outside the window stop counting".
Deno.test("retired: ageing the window never re-enables delivery", async () => {
  const db = new FakeDb();
  await seedIssuedCode(db);
  assertRefusedWithoutEffect(
    await submitVerificationResend(db, VICTIM, REAL_CODE),
    db,
  );

  db.ageBy(RESEND_WINDOW_MS + 1_000);
  await seedIssuedCode(db, VICTIM, REAL_CODE);
  const later = await submitVerificationResend(db, VICTIM, REAL_CODE);

  assertRefusedWithoutEffect(later, db);
});

// Replaces "preservation: the transport gate still refuses a caller with no api key".
Deno.test("retired: a caller without an api key gets the same fixed refusal", async () => {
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

  assertEquals(response.status, 410);
  assertEquals(await response.json(), {
    error: RETIRED_EDGE_ERROR,
    code: RETIRED_EDGE_CODE,
    replacement: REPLACEMENT,
  });
  assertEquals(db.reservations, 0);
  assertEquals(db.lookups, 0);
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
