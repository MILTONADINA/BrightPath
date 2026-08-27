import { assertEquals } from "https://deno.land/std@0.220.0/assert/mod.ts";
import {
  type MobileMoneySettlementClient,
  settleMobileMoneyFeePayment,
  settleMobileMoneySubscriptionPayment,
} from "./mobile-money-settlement.ts";

function fakeClient(result: { data: unknown; error: unknown }) {
  const calls: Array<Record<string, unknown>> = [];
  const client: MobileMoneySettlementClient = {
    settleMobileMoney(request) {
      calls.push(request);
      return Promise.resolve(result);
    },
  };
  return { client, calls };
}

Deno.test("fee settlement uses the canonical transaction with authoritative identifiers", async () => {
  const { client, calls } = fakeClient({ data: "settled", error: null });
  const result = await settleMobileMoneyFeePayment(client, {
    paymentId: "payment-1",
    tenantId: "tenant-1",
    providerAmount: "10.00",
    providerCurrency: "UGX",
    providerReference: "mtn-reference-1",
    provider: "mtn",
    metadata: { provider: "mtn" },
    processedAt: "2026-07-31T09:00:00.000Z",
  });

  assertEquals(result.state, "settled");
  assertEquals(calls, [{
    kind: "fee",
    payment_id: "payment-1",
    tenant_id: "tenant-1",
    provider_amount: "10.00",
    provider_currency: "UGX",
    provider_reference: "mtn-reference-1",
    provider: "mtn",
    metadata: { provider: "mtn" },
    processed_at: "2026-07-31T09:00:00.000Z",
  }]);
});

Deno.test("subscription settlement uses the same provider-neutral primitive for MTN and Airtel", async () => {
  const { client, calls } = fakeClient({ data: "settled", error: null });

  assertEquals(
    (await settleMobileMoneySubscriptionPayment(client, {
      paymentId: "subscription-payment-1",
      tenantId: "tenant-1",
      providerAmount: "10.00",
      providerCurrency: "KES",
      providerReference: "airtel-reference-1",
      provider: "airtel",
      processedAt: "2026-07-31T09:00:00.000Z",
    })).state,
    "settled",
  );
  assertEquals(calls[0], {
    kind: "subscription",
    payment_id: "subscription-payment-1",
    tenant_id: "tenant-1",
    provider_amount: "10.00",
    provider_currency: "KES",
    provider_reference: "airtel-reference-1",
    provider: "airtel",
    processed_at: "2026-07-31T09:00:00.000Z",
  });
});

Deno.test("transport errors and malformed settlement outcomes are retryable, never acknowledged", async () => {
  const databaseFailure = fakeClient({
    data: null,
    error: { message: "invoice write aborted transaction" },
  });
  const invalidOutcome = fakeClient({ data: null, error: null });

  assertEquals(
    (await settleMobileMoneyFeePayment(databaseFailure.client, {
      paymentId: "payment-1",
      tenantId: "tenant-1",
      providerAmount: "10.00",
      providerCurrency: "KES",
      providerReference: "mtn-reference-1",
      provider: "mtn",
      metadata: {},
      processedAt: "2026-07-31T09:00:00.000Z",
    })).state,
    "retryable-error",
  );
  assertEquals(
    (await settleMobileMoneySubscriptionPayment(invalidOutcome.client, {
      paymentId: "subscription-payment-1",
      tenantId: "tenant-1",
      providerAmount: "10.00",
      providerCurrency: "KES",
      providerReference: "airtel-reference-1",
      provider: "airtel",
      processedAt: "2026-07-31T09:00:00.000Z",
    })).state,
    "retryable-error",
  );
});

Deno.test("zero base or a lost nonterminal claim remains unchanged", async () => {
  const { client } = fakeClient({ data: "unchanged", error: null });
  assertEquals(
    (await settleMobileMoneyFeePayment(client, {
      paymentId: "payment-1",
      tenantId: "tenant-1",
      providerAmount: "10.00",
      providerCurrency: "KES",
      providerReference: "mtn-reference-1",
      provider: "mtn",
      metadata: {},
      processedAt: "2026-07-31T09:00:00.000Z",
    })).state,
    "unchanged",
  );
});

Deno.test("provider-confirmed relation poison is a distinct terminal quarantine", async () => {
  const { client } = fakeClient({ data: "quarantined", error: null });
  assertEquals(
    (await settleMobileMoneyFeePayment(client, {
      paymentId: "payment-1",
      tenantId: "tenant-1",
      providerAmount: "10.00",
      providerCurrency: "UGX",
      providerReference: "mtn-reference-1",
      provider: "mtn",
      metadata: { provider: "mtn" },
      processedAt: "2026-07-31T09:00:00.000Z",
    })).state,
    "quarantined",
  );
});
