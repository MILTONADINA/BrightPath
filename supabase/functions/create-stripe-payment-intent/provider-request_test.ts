import {
  assertEquals,
  assertNotEquals,
} from "https://deno.land/std@0.220.0/assert/mod.ts";
import { toStripeAmount } from "../_shared/stripe-amount.ts";
import {
  checkedStripeSubscriptionIntent,
  stripePlatformLivemode,
  stripeSubscriptionIntentParameters,
} from "./provider-request.ts";

Deno.test("Stripe subscription retries use only immutable server reservation terms", () => {
  const reservation = {
    amount: toStripeAmount("431.00", "usd"),
    currency: "usd",
    tenantId: "11111111-1111-4111-8111-111111111111",
    invoiceId: "22222222-2222-4222-8222-222222222222",
    paymentId: "33333333-3333-4333-8333-333333333333",
  };
  const firstCaller = {
    customer_email: "first@example.test",
    metadata: { caller: "first" },
  };
  const changedRetry = {
    customer_email: "changed@example.test",
    metadata: { caller: "changed" },
  };
  assertNotEquals(firstCaller, changedRetry);
  const first = stripeSubscriptionIntentParameters(reservation);
  const retry = stripeSubscriptionIntentParameters(reservation);
  assertEquals(retry, first);
  assertEquals(first, {
    amount: 43100,
    currency: "usd",
    metadata: {
      tenant_id: reservation.tenantId,
      invoice_id: reservation.invoiceId,
      subscription_payment_id: reservation.paymentId,
    },
    automatic_payment_methods: { enabled: true },
  });
  assertEquals("receipt_email" in first, false);
  assertEquals("caller" in first.metadata, false);
});

Deno.test("platform Stripe mode derives only from an exact secret prefix", () => {
  assertEquals(stripePlatformLivemode("sk_live_exact"), true);
  assertEquals(stripePlatformLivemode("sk_test_exact"), false);
  for (const secret of ["", "rk_live_x", "whsec_x", "sk_unknown_x"]) {
    assertEquals(stripePlatformLivemode(secret), null);
  }
});

Deno.test("Stripe intent success must exactly match immutable reservation terms", () => {
  const terms = {
    amount: toStripeAmount("431.00", "usd"),
    currency: "usd",
    tenantId: "11111111-1111-4111-8111-111111111111",
    invoiceId: "22222222-2222-4222-8222-222222222222",
    paymentId: "33333333-3333-4333-8333-333333333333",
    livemode: false,
    expectedId: "pi_exact",
  } as const;
  const exact = {
    id: "pi_exact",
    amount: 43_100,
    currency: "usd",
    livemode: false,
    status: "requires_payment_method",
    client_secret: "pi_exact_secret_test",
    metadata: {
      tenant_id: terms.tenantId,
      invoice_id: terms.invoiceId,
      subscription_payment_id: terms.paymentId,
    },
  };
  assertEquals(checkedStripeSubscriptionIntent(exact, terms), {
    id: exact.id,
    status: exact.status,
    client_secret: exact.client_secret,
  });
  for (const mutation of [
    { id: "pi_other" },
    { amount: 43_101 },
    { currency: "kes" },
    { livemode: true },
    { status: "mystery" },
    { client_secret: "" },
    { metadata: { ...exact.metadata, tenant_id: "other" } },
    { metadata: { ...exact.metadata, caller: "untrusted" } },
  ]) {
    assertEquals(
      checkedStripeSubscriptionIntent({ ...exact, ...mutation }, terms),
      null,
      JSON.stringify(mutation),
    );
  }
});
