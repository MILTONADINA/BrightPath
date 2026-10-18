// Regression test: create-stripe-payment-intent was the only one of the four
// subscription-billing initiators WITHOUT a pending-payment/double-tap guard.
// The outstanding-balance maths only aggregates 'completed' rows, so a hanging
// M-Pesa STK push (row still 'pending') left alreadyPaid=0 and the card path
// minted a live PaymentIntent for the FULL invoice total — both legs settled
// and the tenant was charged twice for one invoice.
// A retry may only resume the exact cached card intent represented by the sole
// pending row; unrelated, multiple, missing, or unreadable ledger state blocks.
//
// Run: deno test --no-lock --no-check --allow-read \
//   supabase/functions/create-stripe-payment-intent/pending-cooldown_test.ts
import {
  assert,
  assertEquals,
} from "https://deno.land/std@0.220.0/assert/mod.ts";

import {
  evaluatePendingCooldown,
  evaluateStripeIntentRetry,
} from "./pending-cooldown.ts";

const CACHED_INTENT = {
  response: {
    success: true,
    payment_intent_id: "pi_resume",
    client_secret: "pi_resume_secret_test",
  },
  statusCode: 200,
};

Deno.test("a cached intent replays when it is the sole matching pending payment", () => {
  const decision = evaluateStripeIntentRetry({
    data: [{ payment_reference: "pi_resume", payment_method: "card" }],
    error: null,
  }, CACHED_INTENT);

  assertEquals(decision, {
    kind: "replay",
    response: CACHED_INTENT.response,
    statusCode: 200,
  });
});

Deno.test("a cached intent cannot bypass an unrelated in-flight gateway", () => {
  const decision = evaluateStripeIntentRetry({
    data: [{ payment_reference: "mpesa_checkout", payment_method: "mpesa" }],
    error: null,
  }, CACHED_INTENT);

  assertEquals(decision.kind, "blocked");
});

Deno.test("a matching cached intent is blocked when any second payment is pending", () => {
  const decision = evaluateStripeIntentRetry({
    data: [
      { payment_reference: "pi_resume", payment_method: "card" },
      { payment_reference: "mpesa_checkout", payment_method: "mpesa" },
    ],
    error: null,
  }, CACHED_INTENT);

  assertEquals(decision.kind, "blocked");
});

Deno.test("a cached response without its pending ledger row fails closed", () => {
  const decision = evaluateStripeIntentRetry({
    data: [],
    error: null,
  }, CACHED_INTENT);

  assertEquals(decision.kind, "blocked");
});

Deno.test("a failed exact attempt replays its retryable PaymentIntent", () => {
  const decision = evaluateStripeIntentRetry(
    {
      data: [],
      error: null,
    },
    CACHED_INTENT,
    {
      data: {
        payment_reference: "pi_resume",
        payment_method: "card",
        status: "failed",
      },
      error: null,
    },
  );

  assertEquals(decision, {
    kind: "replay",
    response: CACHED_INTENT.response,
    statusCode: 200,
  });
});

Deno.test("a failed card attempt cannot bypass an unrelated pending gateway", () => {
  const decision = evaluateStripeIntentRetry(
    {
      data: [{ payment_reference: "mpesa_checkout", payment_method: "mpesa" }],
      error: null,
    },
    CACHED_INTENT,
    {
      data: {
        payment_reference: "pi_resume",
        payment_method: "card",
        status: "failed",
      },
      error: null,
    },
  );

  assertEquals(decision.kind, "blocked");
});

Deno.test("a canceled or unreadable exact attempt never replays an unusable secret", () => {
  for (
    const attempt of [
      {
        data: {
          payment_reference: "pi_resume",
          payment_method: "card",
          status: "canceled",
        },
        error: null,
      },
      { data: null, error: { message: "connection reset" } },
    ]
  ) {
    const decision = evaluateStripeIntentRetry(
      { data: [], error: null },
      CACHED_INTENT,
      attempt,
    );
    assertEquals(decision.kind, "blocked");
  }
});

Deno.test("a cached intent never bypasses a pending-ledger read error", () => {
  const decision = evaluateStripeIntentRetry({
    data: [{ payment_reference: "pi_resume", payment_method: "card" }],
    error: { message: "connection reset" },
  }, CACHED_INTENT);

  assertEquals(decision.kind, "blocked");
  if (decision.kind === "blocked") {
    assertEquals(decision.cooldown.status, 503);
    assertEquals(decision.cooldown.body?.code, "PAYMENT_PRECHECK_FAILED");
  }
});

Deno.test("a malformed cached response cannot disclose an unrelated client secret", () => {
  const decision = evaluateStripeIntentRetry({
    data: [{ payment_reference: "pi_resume", payment_method: "card" }],
    error: null,
  }, {
    response: { client_secret: "secret-without-reference" },
    statusCode: 200,
  });

  assertEquals(decision.kind, "blocked");
});

Deno.test("an in-flight pending payment blocks the card charge until resolved", () => {
  const decision = evaluatePendingCooldown({
    data: [{ id: "pending-row-a" }],
    error: null,
  });
  assert(decision.blocked, "a pending row must block a second charge");
  assertEquals(decision.status, 409);
  assertEquals(decision.body?.code, "PAYMENT_IN_PROGRESS");
});

Deno.test("no pending row lets the charge proceed", () => {
  const decision = evaluatePendingCooldown({ data: [], error: null });
  assertEquals(decision.blocked, false);
  assertEquals(decision.body, null);
});

Deno.test("a sole pending card row recovers its provider intent when the response cache is missing", () => {
  const decision = evaluateStripeIntentRetry(
    {
      data: [{
        payment_reference: "pi_orphaned_cache",
        payment_method: "card",
        amount: "100.00",
        currency: "USD",
      }],
      error: null,
    },
    null,
    undefined,
    { amount: "100.00", currency: "usd" },
  );
  assertEquals(decision, {
    kind: "recover",
    paymentIntentId: "pi_orphaned_cache",
  });
});

Deno.test("R101 money3: a local handoff sentinel resumes the idempotent create instead of provider retrieve", () => {
  const decision = evaluateStripeIntentRetry(
    {
      data: [{
        id: "subscription-payment-handoff-431",
        payment_reference: "stripe-reservation:reservation-key-handoff-431",
        payment_method: "card",
        amount: "431.00",
        currency: "USD",
      }],
      error: null,
    },
    null,
    undefined,
    { amount: "431.00", currency: "usd" },
  );

  assertEquals(decision, {
    kind: "resume_handoff",
    paymentId: "subscription-payment-handoff-431",
    reservationKey: "reservation-key-handoff-431",
  });
});

Deno.test("pending card recovery rejects a stale amount or currency", () => {
  for (
    const row of [
      {
        payment_reference: "pi_stale",
        payment_method: "card",
        amount: "90.00",
        currency: "USD",
      },
      {
        payment_reference: "pi_stale",
        payment_method: "card",
        amount: "100.00",
        currency: "KES",
      },
    ]
  ) {
    const decision = evaluateStripeIntentRetry(
      { data: [row], error: null },
      null,
      undefined,
      { amount: "100.00", currency: "usd" },
    );
    assertEquals(decision.kind, "blocked");
  }
});

Deno.test("the lookup FAILS CLOSED — a read error must not be read as 'no pending payment'", () => {
  // supabase-js resolves with { error } instead of throwing; treating that as
  // an empty result would re-open the double-charge exactly when the DB is
  // unhealthy.
  const decision = evaluatePendingCooldown({
    data: null,
    error: { message: "connection reset" },
  });
  assert(decision.blocked, "an errored precheck must block");
  assertEquals(decision.status, 503);
  assertEquals(decision.body?.code, "PAYMENT_PRECHECK_FAILED");
});

Deno.test("index.ts runs the atomic invoice reservation BEFORE creating the PaymentIntent", async () => {
  const src = await Deno.readTextFile(new URL("./index.ts", import.meta.url));
  const guardIdx = src.indexOf("reserveStripeSubscriptionCollection(");
  const intentIdx = src.indexOf("paymentIntents.create");
  assert(
    guardIdx > -1,
    "the atomic invoice reservation must be wired into index.ts",
  );
  assert(intentIdx > -1, "the PaymentIntent create call must exist");
  assert(
    guardIdx < intentIdx,
    "the guard must run before the live PaymentIntent is created",
  );
  assert(
    src.includes('reservation.outcome === "in_progress"') &&
      src.includes('reservation.outcome === "recover"'),
    "the RPC outcomes must block other providers and recover the exact card intent",
  );
  assert(
    !src.includes("Please wait 2 minutes before retrying"),
    "the response must not tell users an unsafe still-live intent has expired",
  );
  assert(
    src.includes("reservation.paymentReference") &&
      src.includes("reservation.reservationKey"),
    "recovery must use the database-returned provider or local reservation key",
  );
});
