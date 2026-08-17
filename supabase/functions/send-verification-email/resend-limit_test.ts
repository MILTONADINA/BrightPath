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
// These tests drive the REAL reservation code (reserveVerificationResendSlot ->
// _shared/identifier-rate-limit.ts) and the REAL fail-closed helpers against an
// in-memory PostgREST-shaped store, then assert index.ts actually wires them in
// the security-relevant order.
//
// Run:
//   deno test --no-lock --no-check --allow-all \
//     supabase/functions/send-verification-email/resend-limit_test.ts
import {
  assert,
  assertEquals,
  assertThrows,
} from "https://deno.land/std@0.220.0/assert/mod.ts";

import {
  type IdentifierLockStore,
} from "../_shared/identifier-rate-limit.ts";
import {
  RESEND_ATTEMPT_REASON,
  RESEND_MAX_PER_WINDOW,
  RESEND_WINDOW_MS,
  requireExactCount,
  requireOtpLookup,
  requireReservedAttempt,
  reserveVerificationResendSlot,
  resendWindowStartIso,
  VerificationResendIntegrityError,
} from "./resend-limit.ts";

// Distinctly tagged fixtures so a wrong-source value cannot coincidentally pass.
const VICTIM = "victim.f1231@brightpath.africa";
const OTHER_RECIPIENT = "unrelated.z9@brightpath.africa";
const REAL_CODE = "314159";
const WRONG_CODE = "271828";
const OTP_ROW_ID = "otp-row-F1231-real";
const NOW_MS = Date.parse("2026-08-15T12:00:00.000Z");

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
 * conflict on `idempotency_keys.key` so the identifier lock behaves as in prod.
 */
class FakeDb {
  otps: OtpRecord[] = [];
  attempts: AttemptRecord[] = [];
  locks = new Map<string, { path: string; expiresAtMs: number }>();
  fault: DbFault = "none";
  reservations = 0;
  lookups = 0;
  private nextAttempt = 1;

  store(): IdentifierLockStore {
    return {
      insert: (row) => {
        if (this.locks.has(row.key)) {
          return Promise.resolve({ data: null, error: { code: "23505" } });
        }
        this.locks.set(row.key, {
          path: row.path,
          expiresAtMs: Date.parse(row.expires_at),
        });
        return Promise.resolve({ data: [{ key: row.key }], error: null });
      },
      deleteExpired: (key, cutoffIso) => {
        const held = this.locks.get(key);
        if (held && held.expiresAtMs < Date.parse(cutoffIso)) {
          this.locks.delete(key);
          return Promise.resolve({ data: [{ key }], error: null });
        }
        return Promise.resolve({ data: [], error: null });
      },
      release: (key, ownerPath) => {
        const held = this.locks.get(key);
        if (held && held.path === ownerPath) {
          this.locks.delete(key);
          return Promise.resolve({ data: [{ key }], error: null });
        }
        return Promise.resolve({ data: [], error: null });
      },
    };
  }

  countIssuances(email: string, windowStartMs: number) {
    if (this.fault === "count_error") {
      return { count: null, error: { message: "issuance count timeout" } };
    }
    if (this.fault === "count_null") return { count: null, error: null };
    return {
      count: this.otps.filter((row) =>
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
}

interface SubmitOutcome {
  status: number;
  emailSent: boolean;
  attemptId: string | null;
}

/**
 * The handler's decision pipeline (mirrors index.ts, whose wiring is asserted by
 * the source tests at the bottom): reserve a durable slot for the recipient,
 * THEN look the code up, then send.
 */
async function submitVerificationResend(
  db: FakeDb,
  email: string,
  code: string,
  nowMs: number = NOW_MS,
): Promise<SubmitOutcome> {
  const windowStartMs = Date.parse(resendWindowStartIso(nowMs));
  try {
    const slot = await reserveVerificationResendSlot({
      store: db.store(),
      email,
      nowMs,
      countRecent: () =>
        Promise.resolve(
          requireExactCount(
            db.countIssuances(email, windowStartMs),
            "verification code issuance",
          ) +
            requireExactCount(
              db.countAttempts(email, windowStartMs),
              "verification email resend",
            ),
        ),
      reserveAttempt: () =>
        Promise.resolve(requireReservedAttempt(db.insertAttempt(email, nowMs))),
    });
    if (!slot.allowed) {
      return { status: 429, emailSent: false, attemptId: null };
    }
    const otpRow = requireOtpLookup(
      db.lookupOtp(email, await sha256Hex(code), nowMs),
    );
    if (!otpRow) return { status: 404, emailSent: false, attemptId: slot.value };
    return { status: 200, emailSent: true, attemptId: slot.value };
  } catch (error) {
    if (error instanceof VerificationResendIntegrityError) {
      return { status: 503, emailSent: false, attemptId: null };
    }
    throw error;
  }
}

async function seedIssuedCode(
  db: FakeDb,
  email = VICTIM,
  code = REAL_CODE,
  createdAtMs = NOW_MS - 60_000,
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
// REGRESSION — every one of these was unlimited / silently wrong pre-fix.
// ---------------------------------------------------------------------------

Deno.test("F1231 regression: wrong guesses consume the budget and are cut off", async () => {
  const db = new FakeDb();
  await seedIssuedCode(db); // one issuance already charged to the recipient

  const statuses: number[] = [];
  for (let attempt = 0; attempt < RESEND_MAX_PER_WINDOW + 2; attempt++) {
    statuses.push((await submitVerificationResend(db, VICTIM, WRONG_CODE)).status);
  }

  assert(statuses.length > 0, "the guess sequence must not be empty");
  // 1 issuance + 4 reserved guesses fills the 5-slot window budget.
  assertEquals(statuses.slice(0, RESEND_MAX_PER_WINDOW - 1), [404, 404, 404, 404]);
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

  const statuses: number[] = [];
  for (let attempt = 0; attempt < RESEND_MAX_PER_WINDOW + 1; attempt++) {
    statuses.push((await submitVerificationResend(db, VICTIM, REAL_CODE)).status);
  }

  assert(statuses.length > 0);
  assert(statuses.includes(200), "the genuine code must send at least once");
  assertEquals(
    statuses.filter((status) => status === 200).length,
    RESEND_MAX_PER_WINDOW - 1,
    "replays beyond the recipient's window budget must be refused",
  );
  assertEquals(statuses[statuses.length - 1], 429);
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

Deno.test("F1231 regression: a concurrent guess cannot share one stale count", async () => {
  const db = new FakeDb();
  await seedIssuedCode(db);

  // Hold the identifier lock as if a parallel request were mid-reservation.
  let held = false;
  const firstResult = reserveVerificationResendSlot({
    store: db.store(),
    email: VICTIM,
    nowMs: NOW_MS,
    countRecent: async () => {
      held = true;
      await new Promise((resolve) => setTimeout(resolve, 20));
      return 0;
    },
    reserveAttempt: () =>
      Promise.resolve(requireReservedAttempt(db.insertAttempt(VICTIM, NOW_MS))),
  });
  // Bounded wait: a limiter that never counts must FAIL here, not hang.
  for (let waited = 0; !held && waited < 200; waited++) {
    await new Promise((resolve) => setTimeout(resolve, 5));
  }
  assert(held, "the reservation must read the count under the identifier lock");

  const concurrent = await submitVerificationResend(db, VICTIM, WRONG_CODE);
  const first = await firstResult;

  assertEquals(concurrent.status, 429, "the racing request must be refused");
  assertEquals(concurrent.attemptId, null);
  assertEquals(first.allowed, true, "the lock holder still completes");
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
    db.lookupOtp(VICTIM, await sha256Hex(REAL_CODE), NOW_MS).data?.id,
    OTP_ROW_ID,
    "the lookup must resolve the tagged issued row",
  );
});

Deno.test("preservation: exactly the documented budget is served before the cut-off", async () => {
  const db = new FakeDb(); // no prior issuance: the full budget is available
  const statuses: number[] = [];
  for (let attempt = 0; attempt < RESEND_MAX_PER_WINDOW + 1; attempt++) {
    statuses.push((await submitVerificationResend(db, VICTIM, WRONG_CODE)).status);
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

  // An expired issuance is also legitimately "no matching code".
  const expiredDb = new FakeDb();
  await seedIssuedCode(expiredDb, VICTIM, REAL_CODE, NOW_MS - 30 * 60 * 1000);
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

  const laterMs = NOW_MS + RESEND_WINDOW_MS + 1_000;
  await seedIssuedCode(db, VICTIM, REAL_CODE, laterMs - 60_000);
  const later = await submitVerificationResend(db, VICTIM, REAL_CODE, laterMs);

  assertEquals(later.status, 200, "the window must slide, not lock out forever");
});

Deno.test("preservation: requireExactCount accepts a genuine zero", () => {
  assertEquals(requireExactCount({ count: 0, error: null }, "issuance"), 0);
  assertEquals(requireExactCount({ count: 4, error: null }, "issuance"), 4);
  assertEquals(
    resendWindowStartIso(NOW_MS),
    new Date(NOW_MS - RESEND_WINDOW_MS).toISOString(),
  );
});

// ---------------------------------------------------------------------------
// WIRING — index.ts must use the reservation, in the order that makes it safe.
// ---------------------------------------------------------------------------

const handlerSource = await Deno.readTextFile(
  new URL("./index.ts", import.meta.url),
);

Deno.test("wiring: index.ts reserves a durable slot before the code lookup and the send", () => {
  assert(
    handlerSource.includes(
      'from "./resend-limit.ts"',
    ),
    "index.ts must import the reservation module",
  );

  const reserveAt = handlerSource.indexOf(
    "await reserveVerificationResendSlot({",
  );
  const refuseAt = handlerSource.indexOf("if (!slot.allowed)", reserveAt);
  const lookupAt = handlerSource.indexOf("requireOtpLookup(", refuseAt);
  const notFoundAt = handlerSource.indexOf("if (!otpRow)", lookupAt);
  const sendAt = handlerSource.indexOf("https://api.resend.com/emails", notFoundAt);

  assert(reserveAt >= 0, "the slot reservation must exist");
  assert(refuseAt > reserveAt, "a spent budget must short-circuit with 429");
  assert(lookupAt > refuseAt, "the code lookup happens after the reservation");
  assert(notFoundAt > lookupAt);
  assert(sendAt > notFoundAt, "Resend is called only after both gates");
});

Deno.test("wiring: the window budget counts this endpoint's own attempts", () => {
  const countAt = handlerSource.indexOf("countRecent:");
  const reserveAt = handlerSource.indexOf("reserveAttempt:", countAt);
  assert(countAt >= 0, "the budget must be computed");
  assert(reserveAt > countAt, "the reservation follows the count");

  // Only the COUNT expression, so the reservation's own login_attempts insert
  // cannot satisfy these assertions (it did in a first draft of this test).
  const countExpression = handlerSource.slice(countAt, reserveAt);
  assert(
    countExpression.includes('.from("email_otps")'),
    "issuances stay counted",
  );
  assert(
    countExpression.includes('.from("login_attempts")'),
    "this endpoint's own slots must be counted too",
  );
  assert(
    countExpression.includes('.eq("failure_reason", RESEND_ATTEMPT_REASON)'),
    "the attempt count must be scoped to this endpoint's tag",
  );
  assertEquals(
    countExpression.split('{ count: "exact", head: true }').length - 1,
    2,
    "both ledgers must be head-counted",
  );
  assertEquals(
    countExpression.split("requireExactCount(").length - 1,
    2,
    "both counts must fail closed when unavailable",
  );
  assert(
    countExpression.includes('.gte("created_at", windowStart)'),
    "both counts must be window-scoped",
  );

  const reserveExpression = handlerSource.slice(reserveAt);
  const insertAt = reserveExpression.indexOf(".insert({");
  assert(insertAt >= 0, "every invocation must persist a slot");
  assert(
    reserveExpression.slice(0, insertAt).includes("requireReservedAttempt("),
    "the persisted slot must be verified, not an unchecked insert",
  );
  assert(
    handlerSource.includes("failure_reason: RESEND_ATTEMPT_REASON"),
    "the reserved row must carry this endpoint's tag",
  );
  // The pre-fix limiter read a count it never wrote and compared it inline.
  assertEquals(
    handlerSource.includes("count !== null && count >= RESEND_MAX_PER_WINDOW"),
    false,
    "the unmetered inline count must be gone",
  );
});

Deno.test("wiring: accounting outages answer 503, and the delivery is bound to its slot", () => {
  assert(
    handlerSource.includes("error instanceof VerificationResendIntegrityError"),
    "integrity failures must map to 503, not 400",
  );
  assert(
    handlerSource.includes("error instanceof IdentifierRateLimitError"),
    "lock failures must map to 503 as well",
  );
  assert(
    handlerSource.includes(
      '"Idempotency-Key": `verification-email:${attemptId}`',
    ),
    "the send must be keyed to the reserved slot",
  );
});
