import {
  assertEquals,
  assertRejects,
} from "https://deno.land/std@0.220.0/assert/mod.ts";
import { applySubscriptionRefund } from "./index.ts";

type Target = {
  id: string;
  tenant_id: string;
  amount: string;
  currency: string;
  status: string;
};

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
