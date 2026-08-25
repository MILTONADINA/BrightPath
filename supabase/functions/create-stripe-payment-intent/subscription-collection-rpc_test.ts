import {
  assertEquals,
  assertRejects,
} from "https://deno.land/std@0.220.0/assert/mod.ts";
import {
  reserveStripeSubscriptionCollection,
} from "./subscription-collection-rpc.ts";

Deno.test("reservation relay returns the exact tagged Decimal and local identity", async () => {
  const calls: unknown[] = [];
  const client = {
    reserveSubscription(request: Record<string, string>) {
      calls.push(request);
      return Promise.resolve(
        {
          outcome: "reserved",
          payment_id: "payment-tagged-725",
          payment_reference: "stripe-reservation:key-tagged-725",
          reservation_key: "key-tagged-725",
          amount: "725.00",
          currency: "USD",
        },
      );
    },
  };

  assertEquals(
    await reserveStripeSubscriptionCollection(
      client,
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
    invoice_id: "invoice-tagged-1000",
    tenant_id: "tenant-tagged-301",
  }]);
});

Deno.test("reservation relay fail-closes transport errors and malformed money", async () => {
  await assertRejects(
    () =>
      reserveStripeSubscriptionCollection(
        {
          reserveSubscription: () =>
            Promise.reject(new Error("invoice lock unavailable")),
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
          reserveSubscription: () =>
            Promise.resolve(
              {
                outcome: "reserved",
                payment_id: "payment-float",
                payment_reference: "stripe-reservation:key-float",
                reservation_key: "key-float",
                amount: 725,
                currency: "USD",
              },
            ),
        },
        "invoice-float",
        "tenant-float",
      ),
    Error,
    "invalid state",
  );
});
