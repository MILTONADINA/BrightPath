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
          payment_id: "11111111-1111-4111-8111-111111111111",
          payment_reference:
            "stripe-reservation:22222222-2222-4222-8222-222222222222",
          reservation_key: "22222222-2222-4222-8222-222222222222",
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
      paymentId: "11111111-1111-4111-8111-111111111111",
      paymentReference:
        "stripe-reservation:22222222-2222-4222-8222-222222222222",
      reservationKey: "22222222-2222-4222-8222-222222222222",
      amount: "725.00",
      currency: "USD",
    },
  );
  assertEquals(calls, [{
    invoice_id: "invoice-tagged-1000",
    tenant_id: "tenant-tagged-301",
  }]);
});

Deno.test("reservation relay rejects extra fields and empty identities", async () => {
  for (
    const data of [
      { outcome: "not_found", unexpected: true },
      {
        outcome: "recover",
        payment_id: "",
        payment_reference: "pi_one",
        amount: "10.00",
        currency: "USD",
      },
      {
        outcome: "reserved",
        payment_id: "11111111-1111-4111-8111-111111111111",
        payment_reference:
          "stripe-reservation:22222222-2222-4222-8222-222222222222",
        reservation_key: "22222222-2222-4222-8222-222222222222",
        amount: "10.00",
        currency: "USD",
        unexpected: true,
      },
    ]
  ) {
    await assertRejects(
      () =>
        reserveStripeSubscriptionCollection(
          { reserveSubscription: () => Promise.resolve(data) },
          "invoice",
          "tenant",
        ),
      Error,
      "invalid",
    );
  }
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
