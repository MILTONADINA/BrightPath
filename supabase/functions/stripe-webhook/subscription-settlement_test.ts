import {
  assertEquals,
  assertRejects,
} from "https://deno.land/std@0.220.0/assert/mod.ts";
import { reconcileStripeSubscriptionPayment } from "./index.ts";

function fakeClient(input: {
  data?: unknown;
  error?: { message: string } | null;
}) {
  const calls: Array<Record<string, unknown>> = [];
  return {
    calls,
    client: {
      reconcileSubscription(request: Record<string, unknown>) {
        calls.push(request);
        if (input.error) return Promise.reject(new Error(input.error.message));
        return Promise.resolve(
          Object.hasOwn(input, "data")
            ? input.data
            : { applied: true, invoice_status: "partial" },
        );
      },
    },
  };
}

Deno.test("successful capture uses one atomic invoice-coverage relay", async () => {
  const fake = fakeClient({
    data: {
      applied: true,
      payment_status: "completed",
      invoice_status: "partial",
      completed_coverage: "700.00",
      plan_activated: false,
    },
  });

  assertEquals(
    await reconcileStripeSubscriptionPayment(
      fake.client,
      "tenant-tagged-301",
      "pi_topup_tagged_400",
      "pending",
      "completed",
      "700.00",
      "USD",
      false,
      "platform",
    ),
    true,
  );
  assertEquals(fake.calls, [{
    tenant_id: "tenant-tagged-301",
    payment_reference: "pi_topup_tagged_400",
    from_status: "pending",
    status: "completed",
    provider_amount: "700.00",
    provider_currency: "USD",
    provider_livemode: false,
    provider_source: "platform",
  }]);
});

Deno.test("duplicate settlement is an idempotent no-op", async () => {
  const fake = fakeClient({ data: { applied: false } });
  assertEquals(
    await reconcileStripeSubscriptionPayment(
      fake.client,
      "tenant-tagged-301",
      "pi_duplicate_tagged_700",
      "pending",
      "completed",
      "700.00",
      "USD",
      false,
      "platform",
    ),
    false,
  );
});

Deno.test("failed and canceled intents use the same checked transition relay", async () => {
  for (const status of ["failed", "cancelled"] as const) {
    const fake = fakeClient({
      data: { applied: true, payment_status: status, invoice_status: null },
    });
    assertEquals(
      await reconcileStripeSubscriptionPayment(
        fake.client,
        "tenant-tagged-301",
        `pi_${status}_tagged_431`,
        "pending",
        status,
        "431.00",
        "USD",
        false,
        "platform",
      ),
      true,
    );
    assertEquals(fake.calls[0].status, status);
  }
});

Deno.test("relay failures and malformed results fail closed", async () => {
  await assertRejects(
    () =>
      reconcileStripeSubscriptionPayment(
        fakeClient({ error: { message: "invoice lock unavailable" } }).client,
        "tenant-tagged-301",
        "pi_rpc_error",
        "pending",
        "completed",
        "10.00",
        "USD",
        false,
        "platform",
      ),
    Error,
    "invoice lock unavailable",
  );
  await assertRejects(
    () =>
      reconcileStripeSubscriptionPayment(
        fakeClient({ data: null }).client,
        "tenant-tagged-301",
        "pi_rpc_empty",
        "pending",
        "completed",
        "10.00",
        "USD",
        false,
        "platform",
      ),
    Error,
    "invalid state",
  );

  for (
    const data of [
      { applied: true },
      {
        applied: true,
        payment_status: "completed",
        invoice_status: "paid",
        completed_coverage: "10.00",
        plan_activated: true,
        extra: true,
      },
      {
        applied: true,
        payment_status: "completed",
        invoice_status: "paid",
        completed_coverage: 10,
        plan_activated: true,
      },
    ]
  ) {
    await assertRejects(
      () =>
        reconcileStripeSubscriptionPayment(
          fakeClient({ data }).client,
          "tenant-tagged-301",
          "pi_malformed",
          "pending",
          "completed",
          "10.00",
          "USD",
          false,
          "platform",
        ),
      Error,
      "invalid state",
    );
  }
});

Deno.test("terminal PaymentIntent cases reconcile while retryable failure retains its reservation", async () => {
  const source = await Deno.readTextFile(
    new URL("./index.ts", import.meta.url),
  );
  assertEquals(
    source.includes("createCanonicalStripeSettlementClient"),
    true,
  );
  assertEquals(
    source.match(/await reconcileStripeSubscriptionPayment\(/g)?.length,
    4,
    "success/cancel terminal branches must use atomic reconciliation",
  );
  assertEquals(
    source.match(/await retainRetryableStripeSubscriptionReservation\(/g)
      ?.length,
    1,
    "payment_failed must preserve the pending reservation for Stripe retry",
  );
});
