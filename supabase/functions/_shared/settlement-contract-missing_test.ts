// INV-CONTRACT-008: a settlement RPC that this database does not have must be
// recognised as a MISSING CONTRACT, never mistaken for a transient database
// error — and must never be answered by settling money on a guess.
//
// GROUND TRUTH (verified against the production project's migration ledger,
// `supabase_migrations.schema_migrations`, head 20260726140338): none of the
// five settlement functions below exists in production. They are defined only
// in migrations dated after the applied head:
//   settle_mobile_money_fee_payment            20260731090000
//   settle_mobile_money_subscription_payment   20260731090000
//   reserve_stripe_subscription_collection     20260814220000
//   reconcile_stripe_subscription_payment      20260814220000
//   apply_stripe_financial_effect              20260814120000
// PostgREST therefore answers every call with PGRST202 ("Could not find the
// function … in the schema cache"), which supabase-js RESOLVES in `{ error }`.
//
// Two properties are asserted here, on the real call sites:
//   1. FAIL CLOSED — the outcome is still a refusal (a retryable settlement
//      error, or a throw), so an M-Pesa/Airtel/MTN/Stripe callback is never
//      acknowledged for money the database did not actually settle. There is
//      deliberately no client-side emulation: each RPC exists because claim +
//      credit + allocate must be ONE transaction, and PostgREST cannot span
//      them, so an emulation would re-open the double-credit window.
//   2. DIAGNOSABLE — the error names the missing function and the migration to
//      apply, so "this deployment can never settle anything" stops looking like
//      "the database had a bad afternoon".
//
// Run:
//   deno test --no-lock --no-check --allow-all \
//     supabase/functions/_shared/settlement-contract-missing_test.ts
import {
  assert,
  assertEquals,
  assertRejects,
} from "https://deno.land/std@0.220.0/assert/mod.ts";

import {
  isMissingDatabaseFunctionError,
  MissingDatabaseContractError,
} from "./missing-database-contract.ts";
import {
  settleMobileMoneyFeePayment,
  settleMobileMoneySubscriptionPayment,
} from "./mobile-money-settlement.ts";
import { reserveStripeSubscriptionCollection } from "../create-stripe-payment-intent/subscription-collection-rpc.ts";
import { reconcileStripeSubscriptionPayment } from "../stripe-webhook/index.ts";
import { applyStripeFinancialRpc } from "../stripe-webhook/stripe-financial-lifecycle.ts";

/** Exactly what PostgREST returns for a function that is not in the schema. */
function functionNotFound(name: string) {
  return {
    code: "PGRST202",
    message:
      `Could not find the function public.${name} in the schema cache`,
    details: null,
    hint: null,
  };
}

/** An ordinary, genuinely transient failure — the negative control. */
const TRANSIENT = {
  code: "57014",
  message: "canceling statement due to statement timeout",
};

// deno-lint-ignore no-explicit-any
function rpcClient(error: unknown): any {
  const calls: Array<{ name: string; args: unknown }> = [];
  return {
    calls,
    rpc(name: string, args: unknown) {
      calls.push({ name, args });
      return Promise.resolve({ data: null, error });
    },
    from() {
      throw new Error("settlement must not fall back to loose table writes");
    },
  };
}

const FEE_INPUT = {
  paymentId: "11111111-1111-4111-8111-111111111111",
  tenantId: "22222222-2222-4222-8222-222222222222",
  metadata: { provider: "mpesa" },
  processedAt: "2026-08-21T09:00:00.000Z",
};

Deno.test("mobile-money fee settlement reports a missing contract, and still refuses to settle", async () => {
  const client = rpcClient(functionNotFound("settle_mobile_money_fee_payment"));

  const settlement = await settleMobileMoneyFeePayment(client, FEE_INPUT);

  assertEquals(
    settlement.state,
    "retryable-error",
    "a callback must never be acknowledged for money the database did not settle",
  );
  assert(
    settlement.error instanceof MissingDatabaseContractError,
    `expected a missing-contract diagnosis, got ${String(settlement.error)}`,
  );
  const error = settlement.error as MissingDatabaseContractError;
  assertEquals(error.functionName, "settle_mobile_money_fee_payment");
  assertEquals(
    error.migration,
    "20260731090000_atomic_mobile_money_settlement.sql",
  );
  assert(
    error.message.includes("20260731090000_atomic_mobile_money_settlement.sql"),
    "the operator must be told which migration to apply",
  );
  assert(
    !/@/.test(error.message),
    "the diagnosis must carry no payer identity (INV-SEC-005)",
  );
});

Deno.test("mobile-money subscription settlement reports the same missing contract", async () => {
  const client = rpcClient(
    functionNotFound("settle_mobile_money_subscription_payment"),
  );

  const settlement = await settleMobileMoneySubscriptionPayment(client, {
    paymentId: FEE_INPUT.paymentId,
    tenantId: FEE_INPUT.tenantId,
    processedAt: FEE_INPUT.processedAt,
  });

  assertEquals(settlement.state, "retryable-error");
  assert(settlement.error instanceof MissingDatabaseContractError);
  assertEquals(
    (settlement.error as MissingDatabaseContractError).functionName,
    "settle_mobile_money_subscription_payment",
  );
});

Deno.test("an ordinary database failure is NOT reported as a missing contract", async () => {
  const settlement = await settleMobileMoneyFeePayment(
    rpcClient(TRANSIENT),
    FEE_INPUT,
  );

  assertEquals(settlement.state, "retryable-error");
  assertEquals(
    settlement.error instanceof MissingDatabaseContractError,
    false,
    "a statement timeout must stay a transient error, not a deployment verdict",
  );
  assertEquals(settlement.error, TRANSIENT);
});

Deno.test("Stripe subscription reservation refuses, naming the missing contract", async () => {
  const client = rpcClient(
    functionNotFound("reserve_stripe_subscription_collection"),
  );

  const error = await assertRejects(
    () =>
      reserveStripeSubscriptionCollection(
        client,
        "33333333-3333-4333-8333-333333333333",
        FEE_INPUT.tenantId,
      ),
    MissingDatabaseContractError,
  );
  assertEquals(error.functionName, "reserve_stripe_subscription_collection");
  assertEquals(
    error.migration,
    "20260814220000_atomic_stripe_subscription_lifecycle.sql",
  );
  // Refusing BEFORE Stripe is contacted is the point: an unreserved collection
  // could charge the same subscription invoice twice.
  assertEquals(client.calls.length, 1);
});

Deno.test("Stripe subscription reconciliation refuses, naming the missing contract", async () => {
  const client = rpcClient(
    functionNotFound("reconcile_stripe_subscription_payment"),
  );

  const error = await assertRejects(
    () =>
      reconcileStripeSubscriptionPayment(client, "pi_test", "pending", "completed"),
    MissingDatabaseContractError,
  );
  assertEquals(error.functionName, "reconcile_stripe_subscription_payment");
  assert(error.message.includes("pi_test"), "the payment reference locates it");
});

Deno.test("Stripe refund/dispute booking refuses, naming the missing contract", async () => {
  const client = rpcClient(functionNotFound("apply_stripe_financial_effect"));

  const error = await assertRejects(
    () =>
      applyStripeFinancialRpc(client, {
        target: {
          domain: "subscription",
          id: FEE_INPUT.paymentId,
          tenantId: FEE_INPUT.tenantId,
          amount: "100.00",
          currency: "usd",
          status: "completed",
        },
        eventId: "evt_test",
        effectType: "refund",
        effectId: "charge_refunds",
        originalAmount: "100.00",
        refundedAmount: "100.00",
        disputeAmount: null,
        providerStatus: "succeeded",
      }),
    MissingDatabaseContractError,
  );
  assertEquals(error.functionName, "apply_stripe_financial_effect");
  assertEquals(
    error.migration,
    "20260814120000_atomic_stripe_financial_lifecycle.sql",
  );
});

Deno.test("a Stripe reconciliation failure that is NOT a missing function stays generic", async () => {
  const error = await assertRejects(
    () =>
      reconcileStripeSubscriptionPayment(
        rpcClient(TRANSIENT),
        "pi_test",
        "pending",
        "completed",
      ),
    Error,
  );
  assertEquals(
    error instanceof MissingDatabaseContractError,
    false,
    "only a missing function may be reported as a deployment gap",
  );
  assert(error.message.includes("statement timeout"));
});

Deno.test("the detector is narrow: it needs the code, or the function's own name", () => {
  assert(
    isMissingDatabaseFunctionError(
      functionNotFound("settle_mobile_money_fee_payment"),
      "settle_mobile_money_fee_payment",
    ),
  );
  assert(
    isMissingDatabaseFunctionError(
      { code: "42883", message: "function does not exist" },
      "anything",
    ),
    "PostgreSQL undefined_function counts too",
  );
  assertEquals(
    isMissingDatabaseFunctionError(
      // Raised INSIDE a deployed function: a data error, not a deployment gap.
      { code: "P0001", message: "linked fee invoice was missing" },
      "settle_mobile_money_fee_payment",
    ),
    false,
  );
  assertEquals(
    isMissingDatabaseFunctionError(
      { message: "Could not find the function public.some_other_fn" },
      "settle_mobile_money_fee_payment",
    ),
    false,
    "a different function's absence must not be blamed on this call",
  );
  assert(
    isMissingDatabaseFunctionError(
      {
        message:
          "Could not find the function public.settle_mobile_money_fee_payment(p_metadata)",
      },
      "settle_mobile_money_fee_payment",
    ),
    "a codeless PostgREST error still resolves by its own function name",
  );
  assertEquals(isMissingDatabaseFunctionError(null, "x"), false);
});
