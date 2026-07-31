import { assertEquals } from "https://deno.land/std@0.220.0/assert/mod.ts";
import {
  type MobileMoneySettlementClient,
  settleMobileMoneyFeePayment,
  settleMobileMoneySubscriptionPayment,
} from "./mobile-money-settlement.ts";

type RpcCall = {
  functionName: string;
  args: Record<string, unknown>;
};

function fakeClient(result: { data: unknown; error: unknown }) {
  const calls: RpcCall[] = [];
  const client: MobileMoneySettlementClient = {
    rpc(functionName, args) {
      calls.push({ functionName, args });
      return Promise.resolve(result);
    },
  };
  return { client, calls };
}

Deno.test("fee settlement uses the one transactional RPC with authoritative identifiers", async () => {
  const { client, calls } = fakeClient({ data: "settled", error: null });
  const result = await settleMobileMoneyFeePayment(client, {
    paymentId: "payment-1",
    tenantId: "tenant-1",
    metadata: { provider: "mtn" },
    processedAt: "2026-07-31T09:00:00.000Z",
  });

  assertEquals(result.state, "settled");
  assertEquals(calls, [{
    functionName: "settle_mobile_money_fee_payment",
    args: {
      p_payment_id: "payment-1",
      p_tenant_id: "tenant-1",
      p_metadata: { provider: "mtn" },
      p_processed_at: "2026-07-31T09:00:00.000Z",
    },
  }]);
});

Deno.test("subscription settlement uses the same provider-neutral primitive for MTN and Airtel", async () => {
  const { client, calls } = fakeClient({ data: "settled", error: null });

  assertEquals(
    (await settleMobileMoneySubscriptionPayment(client, {
      paymentId: "subscription-payment-1",
      tenantId: "tenant-1",
      processedAt: "2026-07-31T09:00:00.000Z",
    })).state,
    "settled",
  );
  assertEquals(calls[0], {
    functionName: "settle_mobile_money_subscription_payment",
    args: {
      p_payment_id: "subscription-payment-1",
      p_tenant_id: "tenant-1",
      p_processed_at: "2026-07-31T09:00:00.000Z",
    },
  });
});

Deno.test("database errors and malformed RPC outcomes are retryable, never acknowledged", async () => {
  const databaseFailure = fakeClient({
    data: null,
    error: { message: "invoice write aborted transaction" },
  });
  const invalidOutcome = fakeClient({ data: null, error: null });

  assertEquals(
    (await settleMobileMoneyFeePayment(databaseFailure.client, {
      paymentId: "payment-1",
      tenantId: "tenant-1",
      metadata: {},
      processedAt: "2026-07-31T09:00:00.000Z",
    })).state,
    "retryable-error",
  );
  assertEquals(
    (await settleMobileMoneySubscriptionPayment(invalidOutcome.client, {
      paymentId: "subscription-payment-1",
      tenantId: "tenant-1",
      processedAt: "2026-07-31T09:00:00.000Z",
    })).state,
    "retryable-error",
  );
});

Deno.test("a clean lost race is the only unchanged settlement outcome", async () => {
  const { client } = fakeClient({ data: "unchanged", error: null });
  assertEquals(
    (await settleMobileMoneyFeePayment(client, {
      paymentId: "payment-1",
      tenantId: "tenant-1",
      metadata: {},
      processedAt: "2026-07-31T09:00:00.000Z",
    })).state,
    "unchanged",
  );
});
