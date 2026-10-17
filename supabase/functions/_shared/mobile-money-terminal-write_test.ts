import { assertEquals } from "https://deno.land/std@0.220.0/assert/mod.ts";
import {
  reconcileSubscription as reconcileMtnSubscription,
} from "../mtn-webhook/index.ts";
import {
  reconcileSubscription as reconcileAirtelSubscription,
} from "../airtel-webhook/index.ts";

const SUBSCRIPTION = {
  id: "sub-payment-1",
  invoice_id: "invoice-1",
  amount: "5000.00",
  tenant_id: "tenant-1",
};

function failingWriteClient() {
  return {
    from(_table: string) {
      return {
        update(_values: Record<string, unknown>) {
          const chain = {
            eq() {
              return chain;
            },
            select() {
              return chain;
            },
            maybeSingle() {
              return Promise.resolve({
                data: null,
                error: { message: "database unavailable" },
              });
            },
            then(
              resolve: (
                result: { data: null; error: { message: string } },
              ) => unknown,
            ) {
              return Promise.resolve(resolve({
                data: null,
                error: { message: "database unavailable" },
              }));
            },
          };
          return chain;
        },
      };
    },
  };
}

function failedAtomicSettlementClient(result: {
  data: unknown;
  error: unknown;
}) {
  return {
    settleMobileMoney() {
      return Promise.resolve(result);
    },
    from(_table: string) {
      return {
        update(_values: Record<string, unknown>) {
          const chain = {
            eq() {
              return chain;
            },
            select() {
              return chain;
            },
            maybeSingle() {
              return Promise.resolve({
                data: { id: SUBSCRIPTION.id },
                error: null,
              });
            },
          };
          return chain;
        },
      };
    },
  };
}

Deno.test("MTN and Airtel both surface a failed terminal-status write for provider retry", async () => {
  assertEquals(
    await reconcileMtnSubscription(
      failingWriteClient(),
      SUBSCRIPTION,
      "FAILED",
      undefined,
      "declined",
      "mtn-ref-1",
    ),
    "retryable",
  );
  assertEquals(
    await reconcileAirtelSubscription(
      failingWriteClient(),
      SUBSCRIPTION,
      "TF",
      undefined,
      "declined",
      "airtel-ref-1",
    ),
    "retryable",
  );
});

Deno.test("MTN and Airtel both surface a failed canonical mismatch settlement", async () => {
  const client = failedAtomicSettlementClient({
    data: null,
    error: { message: "provider mismatch quarantine unavailable" },
  });
  assertEquals(
    await reconcileMtnSubscription(
      client,
      SUBSCRIPTION,
      "SUCCESSFUL",
      4999,
      "UGX",
      undefined,
      "mtn-ref-1",
    ),
    "retryable",
  );
  assertEquals(
    await reconcileAirtelSubscription(
      client,
      SUBSCRIPTION,
      "TS",
      4999,
      undefined,
      "airtel-ref-1",
    ),
    "retryable",
  );
});

Deno.test("MTN and Airtel both reject an atomic settlement database error", async () => {
  const client = failedAtomicSettlementClient({
    data: null,
    error: { message: "invoice write aborted transaction" },
  });
  assertEquals(
    await reconcileMtnSubscription(
      client,
      SUBSCRIPTION,
      "SUCCESSFUL",
      5000,
      "UGX",
      undefined,
      "mtn-ref-1",
    ),
    "retryable",
  );
  assertEquals(
    await reconcileAirtelSubscription(
      client,
      SUBSCRIPTION,
      "TS",
      5000,
      undefined,
      "airtel-ref-1",
    ),
    "retryable",
  );
});

Deno.test("MTN and Airtel both reject a malformed zero-row settlement response", async () => {
  const client = failedAtomicSettlementClient({ data: null, error: null });
  assertEquals(
    await reconcileMtnSubscription(
      client,
      SUBSCRIPTION,
      "SUCCESSFUL",
      5000,
      "UGX",
      undefined,
      "mtn-ref-1",
    ),
    "retryable",
  );
  assertEquals(
    await reconcileAirtelSubscription(
      client,
      SUBSCRIPTION,
      "TS",
      5000,
      undefined,
      "airtel-ref-1",
    ),
    "retryable",
  );
});
