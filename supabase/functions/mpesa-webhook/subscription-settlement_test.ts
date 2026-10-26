// A successful M-Pesa owner-subscription callback must not be ACKed when the
// Supabase status flip resolves with `{ error }`. If invoice settlement fails
// after that flip, the payment rollback must itself be checked so a terminal
// row cannot silently suppress the retry.
import {
  assertEquals,
  assertRejects,
} from "https://deno.land/std@0.220.0/assert/mod.ts";
import {
  RetryableMpesaSettlementError,
  settleSubscriptionPayment,
} from "./index.ts";

type Row = {
  id: string;
  tenant_id: string;
  invoice_id: string;
  payment_reference: string;
  payment_method: "mpesa";
  status: string;
  processed_at: string | null;
};

function fakeClient(
  options: {
    claimError?: { message: string };
    claimMatches?: boolean;
    invoiceError?: { message: string };
    invoiceMatches?: boolean;
    invalidRpcOutcome?: boolean;
    invoiceStatus?: string;
  } = {},
) {
  const payment: Row = {
    id: "sub-pay-1",
    tenant_id: "11111111-1111-1111-1111-111111111111",
    invoice_id: "22222222-2222-2222-2222-222222222222",
    payment_reference: "ws_CO_123",
    payment_method: "mpesa",
    status: "pending",
    processed_at: null,
  };
  const invoice = {
    id: payment.invoice_id,
    tenant_id: payment.tenant_id,
    status: options.invoiceStatus ?? "open",
  };
  const calls: Array<{
    table: string;
    values: Record<string, unknown>;
    filters: Array<[string, unknown]>;
  }> = [];
  const rpcCalls: Array<Record<string, unknown>> = [];

  const client = {
    settleMobileMoney(args: Record<string, unknown>) {
      rpcCalls.push(args);
      if (options.claimError) {
        return Promise.resolve({ data: null, error: options.claimError });
      }
      if (options.invoiceError) {
        return Promise.resolve({ data: null, error: options.invoiceError });
      }
      if (options.invalidRpcOutcome) {
        return Promise.resolve({ data: null, error: null });
      }
      if (options.claimMatches === false) {
        return Promise.resolve({ data: "unchanged", error: null });
      }

      payment.status = "completed";
      payment.processed_at = String(args.processed_at);
      if (["paid", "cancelled", "void", "refunded"].includes(invoice.status)) {
        payment.status = "refund_required";
        return Promise.resolve({ data: "quarantined", error: null });
      } else {
        invoice.status = "paid";
      }
      return Promise.resolve({ data: "settled", error: null });
    },
    from(table: string) {
      return {
        update(values: Record<string, unknown>) {
          const call = {
            table,
            values,
            filters: [] as Array<[string, unknown]>,
          };
          calls.push(call);
          const query = {
            eq(column: string, value: unknown) {
              call.filters.push([column, value]);
              return query;
            },
            select(_columns: string) {
              return query;
            },
            maybeSingle() {
              const error = table === "subscription_payments"
                ? options.claimError
                : options.invoiceError;
              if (error) return Promise.resolve({ data: null, error });

              const matchesEnabled = table === "subscription_payments"
                ? options.claimMatches !== false
                : options.invoiceMatches !== false;
              const record = table === "subscription_payments"
                ? payment
                : invoice;
              const filtersMatch = call.filters.every(
                ([column, value]) =>
                  (record as unknown as Record<string, unknown>)[column] ===
                    value,
              );
              if (!matchesEnabled || !filtersMatch) {
                return Promise.resolve({ data: null, error: null });
              }
              Object.assign(record, values);
              return Promise.resolve({ data: { id: record.id }, error: null });
            },
          };
          return query;
        },
      };
    },
  };

  return { client, payment, invoice, calls, rpcCalls };
}

const PENDING = {
  id: "sub-pay-1",
  tenant_id: "11111111-1111-1111-1111-111111111111",
  invoice_id: "22222222-2222-2222-2222-222222222222",
  payment_reference: "ws_CO_123",
  payment_method: "mpesa" as const,
};

Deno.test("completed subscription payment and invoice settle together", async () => {
  const fake = fakeClient();
  assertEquals(
    await settleSubscriptionPayment(fake.client, PENDING, "completed", "10.00"),
    "settled",
  );
  assertEquals(fake.payment.status, "completed");
  assertEquals(fake.invoice.status, "paid");
  assertEquals(fake.calls.length, 0);
  assertEquals(fake.rpcCalls[0].kind, "subscription");
  assertEquals(fake.rpcCalls[0].payment_id, PENDING.id);
  assertEquals(fake.rpcCalls[0].tenant_id, PENDING.tenant_id);
});

Deno.test("late completed subscription payment preserves a terminal invoice", async () => {
  const fake = fakeClient({ invoiceStatus: "refunded" });

  assertEquals(
    await settleSubscriptionPayment(fake.client, PENDING, "completed", "10.00"),
    "quarantined",
  );
  assertEquals(fake.payment.status, "refund_required");
  assertEquals(fake.invoice.status, "refunded");
});

Deno.test("resolved completed-flip { error } throws before invoice settlement", async () => {
  const fake = fakeClient({ claimError: { message: "connection reset" } });
  await assertRejects(
    () => settleSubscriptionPayment(fake.client, PENDING, "completed", "10.00"),
    RetryableMpesaSettlementError,
    "subscription payment settlement failed for sub-pay-1: connection reset",
  );
  assertEquals(fake.payment.status, "pending");
  assertEquals(fake.invoice.status, "open");
  assertEquals(fake.calls.length, 0);
});

Deno.test("zero-row completed claim is an idempotent no-op", async () => {
  const fake = fakeClient({ claimMatches: false });
  await assertRejects(
    () => settleSubscriptionPayment(fake.client, PENDING, "completed", "10.00"),
    RetryableMpesaSettlementError,
    "had no canonical settlement claim",
  );
  assertEquals(fake.invoice.status, "open");
  assertEquals(fake.calls.length, 0);
});

Deno.test("transactional settlement failure leaves pending before surfacing the error", async () => {
  const fake = fakeClient({ invoiceError: { message: "invoice unavailable" } });
  await assertRejects(
    () => settleSubscriptionPayment(fake.client, PENDING, "completed", "10.00"),
    RetryableMpesaSettlementError,
    "subscription payment settlement failed for sub-pay-1: invoice unavailable",
  );
  assertEquals(fake.payment.status, "pending");
  assertEquals(fake.payment.processed_at, null);
  assertEquals(fake.calls.length, 0);
});

Deno.test("invalid transactional settlement outcome is retryable", async () => {
  const fake = fakeClient({
    invalidRpcOutcome: true,
  });
  await assertRejects(
    () => settleSubscriptionPayment(fake.client, PENDING, "completed", "10.00"),
    RetryableMpesaSettlementError,
    "invalid outcome",
  );
  assertEquals(fake.payment.status, "pending");
});

Deno.test("handler requests provider retry before its generic accepted ACK", async () => {
  const src = await Deno.readTextFile(new URL("./index.ts", import.meta.url));
  const retryBranch = src.indexOf(
    "if (error instanceof RetryableMpesaSettlementError)",
  );
  const acceptedAck = src.search(
    /JSON\.stringify\(\{\s*ResultCode:\s*0,\s*ResultDesc:\s*["']Accepted["']\s*\}\)/,
  );
  assertEquals(retryBranch >= 0 && retryBranch < acceptedAck, true);
  assertEquals(
    src.match(/await settleSubscriptionPayment\(/g)?.length,
    2,
    "ordinary subscription callbacks must use the checked settlement write",
  );
  assertEquals(src.includes("providerAmount: details?.amount"), false);
});

Deno.test("non-completed callbacks never mutate a subscription invoice", async () => {
  const fake = fakeClient();
  assertEquals(
    await settleSubscriptionPayment(fake.client, PENDING, "failed", null),
    "updated",
  );
  assertEquals(fake.payment.status, "failed");
  assertEquals(fake.invoice.status, "open");
  assertEquals(fake.calls.length, 1);
});

Deno.test("a failure callback cannot overwrite an already settled subscription payment", async () => {
  const fake = fakeClient();
  fake.payment.status = "completed";
  const outcome = await settleSubscriptionPayment(
    fake.client,
    PENDING,
    "failed",
    null,
  );
  assertEquals(outcome === "updated", false, "no row may transition");
  assertEquals(fake.payment.status, "completed");
  assertEquals(fake.calls.length, 1);
  assertEquals(fake.calls[0].filters, [
    ["id", "sub-pay-1"],
    ["tenant_id", PENDING.tenant_id],
    ["payment_reference", "ws_CO_123"],
    ["payment_method", "mpesa"],
    ["status", "pending"],
  ]);
});

Deno.test("a subscription payment with no provider reference is retryable and settles nothing, never coerced to an empty reference", async () => {
  const fake = fakeClient();
  for (const payment_reference of [undefined, null, ""]) {
    await assertRejects(
      () =>
        settleSubscriptionPayment(
          fake.client,
          { ...PENDING, payment_reference },
          "completed",
          "10.00",
        ),
      RetryableMpesaSettlementError,
      "no provider reference",
    );
  }
  assertEquals(fake.rpcCalls.length, 0);
  assertEquals(fake.calls.length, 0);
});

Deno.test("a subscription payment with no tenant is never settled (round 22)", async () => {
  for (const tenant_id of ["", null]) {
    const fake = fakeClient();
    await assertRejects(
      () =>
        settleSubscriptionPayment(
          fake.client,
          { ...PENDING, tenant_id } as typeof PENDING,
          "completed",
          "10.00",
        ),
      RetryableMpesaSettlementError,
      "has no tenant",
    );
    assertEquals(fake.rpcCalls.length, 0);
    assertEquals(fake.calls.length, 0);
  }
});
