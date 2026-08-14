import {
  assertEquals,
  assertRejects,
} from "https://deno.land/std@0.220.0/assert/mod.ts";
import {
  reserveStripeSubscriptionCollection,
} from "./subscription-collection-rpc.ts";

Deno.test("reservation RPC returns the exact tagged Decimal and local identity", async () => {
  const calls: unknown[] = [];
  const db = {
    rpc(functionName: string, args: Record<string, string>) {
      calls.push({ functionName, args });
      return Promise.resolve({
        data: {
          outcome: "reserved",
          payment_id: "payment-tagged-725",
          payment_reference: "stripe-reservation:key-tagged-725",
          reservation_key: "key-tagged-725",
          amount: "725.00",
          currency: "USD",
        },
        error: null,
      });
    },
  };

  assertEquals(
    await reserveStripeSubscriptionCollection(
      db,
      "invoice-tagged-1000",
      "tenant-tagged-301",
    ),
    {
      outcome: "reserved",
      paymentId: "payment-tagged-725",
      paymentReference: "stripe-reservation:key-tagged-725",
      reservationKey: "key-tagged-725",
      amount: "725.00",
      currency: "USD",
    },
  );
  assertEquals(calls, [{
    functionName: "reserve_stripe_subscription_collection",
    args: {
      p_invoice_id: "invoice-tagged-1000",
      p_tenant_id: "tenant-tagged-301",
    },
  }]);
});

Deno.test("reservation RPC fail-closes resolved errors and malformed money", async () => {
  await assertRejects(
    () =>
      reserveStripeSubscriptionCollection(
        {
          rpc: () =>
            Promise.resolve({
              data: null,
              error: { message: "invoice lock unavailable" },
            }),
        },
        "invoice-error",
        "tenant-error",
      ),
    Error,
    "invoice lock unavailable",
  );
  await assertRejects(
    () =>
      reserveStripeSubscriptionCollection(
        {
          rpc: () =>
            Promise.resolve({
              data: {
                outcome: "reserved",
                payment_id: "payment-float",
                payment_reference: "stripe-reservation:key-float",
                reservation_key: "key-float",
                amount: 725,
                currency: "USD",
              },
              error: null,
            }),
        },
        "invoice-float",
        "tenant-float",
      ),
    Error,
    "invalid state",
  );
});
