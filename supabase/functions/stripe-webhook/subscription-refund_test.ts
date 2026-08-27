import {
  assertEquals,
  assertRejects,
  assertThrows,
} from "https://deno.land/std@0.220.0/assert/mod.ts";
import {
  applySubscriptionRefund as productionSubscriptionRefund,
  decodeStripeRefundedCharge,
} from "./index.ts";

function applySubscriptionRefund(
  db: Parameters<typeof productionSubscriptionRefund>[0],
  intentId: string,
  eventId: string,
  charge: Parameters<typeof productionSubscriptionRefund>[3],
  effectClient?: Parameters<typeof productionSubscriptionRefund>[6],
) {
  return productionSubscriptionRefund(
    db,
    intentId,
    eventId,
    charge,
    true,
    "platform",
    effectClient,
  );
}

type Target = {
  id: string;
  tenant_id: string;
  amount: string;
  currency: string;
  status: string;
};

Deno.test("signed refunded Charge fields are decoded before any ledger read", () => {
  const valid = {
    object: "charge",
    id: "ch_refund_exact",
    payment_intent: "pi_subscription_5000",
    currency: "usd",
    amount: 5_000,
    amount_captured: 5_000,
    amount_refunded: 1_370,
    livemode: false,
    provider_extra_not_consumed: true,
  };
  assertEquals(decodeStripeRefundedCharge(valid, false), {
    id: "ch_refund_exact",
    payment_intent: "pi_subscription_5000",
    currency: "usd",
    amount: 5_000,
    amount_captured: 5_000,
    amount_refunded: 1_370,
    livemode: false,
  });
  for (
    const mutation of [
      { id: "" },
      { payment_intent: null },
      { currency: "USD" },
      { amount: 1.5 },
      { amount_captured: 5_001 },
      { amount_refunded: 5_001 },
      { amount_refunded: 0 },
      { livemode: "false" },
      { livemode: true },
    ]
  ) {
    assertThrows(
      () => decodeStripeRefundedCharge({ ...valid, ...mutation }, false),
      Error,
      "malformed",
    );
  }
});

function fakeDb(input: {
  target?: Target | null;
  effectData?: unknown;
  effectError?: { message: string } | null;
  readError?: { message: string } | null;
}) {
  const target = input.target === undefined
    ? {
      id: "subscription-payment-tagged-5000",
      tenant_id: "tenant-tagged-301",
      amount: "50.00",
      currency: "USD",
      status: "completed",
    }
    : input.target;
  const effectCalls: Array<Record<string, unknown>> = [];
  return {
    effectCalls,
    db: {
      from(table: string) {
        return {
          select() {
            const filters: Array<[string, unknown]> = [];
            const query = {
              eq(column: string, value: unknown) {
                filters.push([column, value]);
                return query;
              },
              maybeSingle() {
                if (input.readError) {
                  return Promise.resolve({
                    data: null,
                    error: input.readError,
                  });
                }
                if (table === "payments") {
                  return Promise.resolve({ data: null, error: null });
                }
                const matches = target &&
                  filters.every(([column, value]) =>
                    column !== "payment_reference" ||
                    value === "pi_subscription_5000"
                  );
                return Promise.resolve({
                  data: matches ? { ...target } : null,
                  error: null,
                });
              },
            };
            return query;
          },
        };
      },
    },
    effectClient: {
      applyFinancialEffect(request: Record<string, unknown>) {
        effectCalls.push(request);
        if (input.effectError) {
          return Promise.reject(new Error(input.effectError.message));
        }
        return Promise.resolve(
          input.effectData ?? {
            outcome: "applied",
            payment_status: "completed",
            invoice_status: "partial",
            original_amount: "50.00",
            manual_refunded_amount: "0.00",
            refunded_amount: "13.70",
            disputed_amount: "0.00",
            effective_reversal: "13.70",
            payment_amount: "36.30",
            invoice_amount_paid: null,
          },
        );
      },
    },
  };
}

Deno.test("USD refund sends exact Decimal amounts to the atomic effect ledger", async () => {
  const fake = fakeDb({});
  await applySubscriptionRefund(
    fake.db,
    "pi_subscription_5000",
    "evt_subscription_refund_tagged_1370",
    {
      amount_captured: 5_000,
      amount_refunded: 1_370,
      currency: "usd",
    },
    fake.effectClient,
  );

  assertEquals(fake.effectCalls, [{
    payment_domain: "subscription",
    payment_id: "subscription-payment-tagged-5000",
    tenant_id: "tenant-tagged-301",
    event_id: "evt_subscription_refund_tagged_1370",
    effect_type: "refund",
    effect_id: "charge_refunds",
    original_amount: "50.00",
    refunded_amount: "13.70",
    dispute_amount: null,
    provider_currency: "USD",
    provider_livemode: true,
    provider_source: "platform",
    provider_status: "succeeded",
    failure_reason: null,
  }]);
});

Deno.test("a full USD refund preserves the two-decimal conversion", async () => {
  const fake = fakeDb({});
  await applySubscriptionRefund(
    fake.db,
    "pi_subscription_5000",
    "evt_subscription_refund_full_5000",
    { amount: 5_000, amount_refunded: 5_000, currency: "USD" },
    fake.effectClient,
  );
  assertEquals(fake.effectCalls[0].original_amount, "50.00");
  assertEquals(fake.effectCalls[0].refunded_amount, "50.00");
});

Deno.test("zero-decimal XOF refunds cross the internal ledger boundary as two decimals", async () => {
  const fake = fakeDb({
    target: {
      id: "subscription-payment-tagged-5000",
      tenant_id: "tenant-tagged-301",
      amount: "500.00",
      currency: "XOF",
      status: "completed",
    },
  });
  await applySubscriptionRefund(
    fake.db,
    "pi_subscription_5000",
    "evt_xof_refund",
    { amount: 500, amount_refunded: 100, currency: "XOF" },
    fake.effectClient,
  );
  assertEquals(fake.effectCalls[0].original_amount, "500.00");
  assertEquals(fake.effectCalls[0].refunded_amount, "100.00");
});

Deno.test("representable TND refunds reduce exactly to two ledger decimals", async () => {
  const fake = fakeDb({
    target: {
      id: "subscription-payment-tagged-5000",
      tenant_id: "tenant-tagged-301",
      amount: "12.34",
      currency: "TND",
      status: "completed",
    },
  });
  await applySubscriptionRefund(
    fake.db,
    "pi_subscription_5000",
    "evt_tnd_refund",
    { amount: 12_340, amount_refunded: 1_230, currency: "TND" },
    fake.effectClient,
  );
  assertEquals(fake.effectCalls[0].original_amount, "12.34");
  assertEquals(fake.effectCalls[0].refunded_amount, "1.23");

  await assertRejects(
    () =>
      applySubscriptionRefund(
        fake.db,
        "pi_subscription_5000",
        "evt_tnd_unrepresentable",
        { amount: 12_341, amount_refunded: 1_230, currency: "TND" },
        fake.effectClient,
      ),
    Error,
    "not exactly representable",
  );
});

Deno.test("missing target is a no-op and does not fabricate a ledger effect", async () => {
  const fake = fakeDb({ target: null });
  await applySubscriptionRefund(
    fake.db,
    "pi_subscription_5000",
    "evt_missing",
    { amount: 5_000, amount_refunded: 1_000, currency: "USD" },
    fake.effectClient,
  );
  assertEquals(fake.effectCalls, []);
});

Deno.test("currency mismatch, invalid provider integers, and relay errors fail closed", async () => {
  await assertRejects(
    () =>
      applySubscriptionRefund(
        fakeDb({}).db,
        "pi_subscription_5000",
        "evt_currency_mismatch",
        { amount: 5_000, amount_refunded: 1_000, currency: "KES" },
        fakeDb({}).effectClient,
      ),
    Error,
    "cannot change USD subscription ledgers",
  );
  await assertRejects(
    () =>
      applySubscriptionRefund(
        fakeDb({}).db,
        "pi_subscription_5000",
        "evt_float",
        { amount: 50.5, amount_refunded: 10, currency: "USD" },
        fakeDb({}).effectClient,
      ),
    Error,
    "non-negative Stripe integer",
  );
  await assertRejects(
    () =>
      applySubscriptionRefund(
        fakeDb({}).db,
        "pi_subscription_5000",
        "evt_rpc_error",
        { amount: 5_000, amount_refunded: 1_000, currency: "USD" },
        fakeDb({ effectError: { message: "effect transaction unavailable" } })
          .effectClient,
      ),
    Error,
    "effect transaction unavailable",
  );
});

Deno.test("charge.refunded passes the provider event id into atomic booking", async () => {
  const source = await Deno.readTextFile(
    new URL("./index.ts", import.meta.url),
  );
  assertEquals(
    /await applySubscriptionRefund\([\s\S]*?event\.id,[\s\S]*?stripeSettlement,/
      .test(
        source,
      ),
    true,
  );
});
