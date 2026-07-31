// Regression test: create-stripe-payment-intent was the only one of the four
// subscription-billing initiators WITHOUT a pending-payment/double-tap guard.
// The outstanding-balance maths only aggregates 'completed' rows, so a hanging
// M-Pesa STK push (row still 'pending') left alreadyPaid=0 and the card path
// minted a live PaymentIntent for the FULL invoice total — both legs settled
// and the tenant was charged twice for one invoice.
//
// Run: deno test --no-lock --no-check --allow-read \
//   supabase/functions/create-stripe-payment-intent/pending-cooldown_test.ts
import {
  assert,
  assertEquals,
} from "https://deno.land/std@0.220.0/assert/mod.ts";

import { evaluatePendingCooldown } from "./pending-cooldown.ts";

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

Deno.test("index.ts runs the pending-payment guard BEFORE creating the PaymentIntent", async () => {
  const src = await Deno.readTextFile(new URL("./index.ts", import.meta.url));
  const guardIdx = src.indexOf("evaluatePendingCooldown(pendingLookup)");
  const intentIdx = src.indexOf("paymentIntents.create");
  assert(
    guardIdx > -1,
    "the pending-payment guard must be wired into index.ts",
  );
  assert(intentIdx > -1, "the PaymentIntent create call must exist");
  assert(
    guardIdx < intentIdx,
    "the guard must run before the live PaymentIntent is created",
  );
  assert(
    src.includes('.eq("status", "pending")') &&
      !src.includes('.gte("created_at", cooldownCutoffIso())'),
    "every pending payment must block; an older PaymentIntent can still be confirmed",
  );
  assert(
    !src.includes("Please wait 2 minutes before retrying"),
    "the response must not tell users an unsafe still-live intent has expired",
  );
});
