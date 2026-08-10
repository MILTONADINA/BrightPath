// Stripe owner-subscription settlement must inspect Supabase's resolved
// `{ error }` result. A swallowed atomic-settlement failure leaves a real
// charge pending, and the next initiation sums only completed rows, so it can
// charge again. Terminal invoices must remain terminal and classify late cash
// as refund_required.
import {
  assertEquals,
  assertRejects,
} from "https://deno.land/std@0.220.0/assert/mod.ts";
import { reconcileStripeSubscriptionPayment } from "./index.ts";

type UpdateCall = {
  table: string;
  values: Record<string, unknown>;
  filters: Array<[string, unknown]>;
};

function fakeDb(
  options: {
    claimError?: { message: string };
    claimMatches?: boolean;
    invoiceError?: { message: string };
    invalidRpcOutcome?: boolean;
    invoiceStatus?: string;
  } = {},
) {
  const payment = {
    id: "sp-1",
    tenant_id: "11111111-1111-1111-1111-111111111111",
    invoice_id: "22222222-2222-2222-2222-222222222222",
    amount: "500.00",
    payment_reference: "pi_1",
    status: "pending",
    processed_at: null as string | null,
  };
  const invoice = {
    id: payment.invoice_id,
    tenant_id: payment.tenant_id,
    status: options.invoiceStatus ?? "open",
  };
  const calls: UpdateCall[] = [];
  const rpcCalls: Array<{
    functionName: string;
    args: Record<string, unknown>;
  }> = [];

  const matchesPayment = (filters: Array<[string, unknown]>) =>
    options.claimMatches !== false && filters.every(
      ([column, value]) =>
        (payment as unknown as Record<string, unknown>)[column] === value,
    );

  const db = {
    from(table: string) {
      if (table !== "subscription_payments") {
        throw new Error(`Unexpected table: ${table}`);
      }
      return {
        select(_columns: string) {
          const filters: Array<[string, unknown]> = [];
          const query = {
            eq(column: string, value: unknown) {
              filters.push([column, value]);
              return query;
            },
            maybeSingle() {
              if (options.claimError) {
                return Promise.resolve({
                  data: null,
                  error: options.claimError,
                });
              }
              return Promise.resolve({
                data: matchesPayment(filters) ? { ...payment } : null,
                error: null,
              });
            },
          };
          return query;
        },
        update(values: Record<string, unknown>) {
          const call: UpdateCall = { table, values, filters: [] };
          calls.push(call);
          const query = {
            eq(column: string, value: unknown) {
              call.filters.push([column, value]);
              return query;
            },
            select(_columns: string) {
              return query;
            },
            // deno-lint-ignore no-explicit-any
            then(resolve: any, reject: any) {
              if (options.claimError) {
                return Promise.resolve({
                  data: null,
                  error: options.claimError,
                }).then(
                  resolve,
                  reject,
                );
              }
              const matches = matchesPayment(call.filters);
              if (matches) Object.assign(payment, values);
              return Promise.resolve({
                data: matches ? [{ ...payment }] : [],
                error: null,
              }).then(resolve, reject);
            },
          };
          return query;
        },
      };
    },
    rpc(functionName: string, args: Record<string, unknown>) {
      rpcCalls.push({ functionName, args });
      if (options.invoiceError) {
        return Promise.resolve({ data: null, error: options.invoiceError });
      }
      if (options.invalidRpcOutcome) {
        return Promise.resolve({ data: null, error: null });
      }
      if (
        functionName !== "settle_mobile_money_subscription_payment" ||
        args.p_payment_id !== payment.id ||
        args.p_tenant_id !== payment.tenant_id ||
        payment.status !== "pending"
      ) {
        return Promise.resolve({ data: "unchanged", error: null });
      }

      payment.status = "completed";
      payment.processed_at = String(args.p_processed_at);
      if (["paid", "cancelled", "void", "refunded"].includes(invoice.status)) {
        payment.status = "refund_required";
      } else {
        invoice.status = "paid";
      }
      return Promise.resolve({ data: "settled", error: null });
    },
  };

  return { db, payment, invoice, calls, rpcCalls };
}

Deno.test("successful capture claims the payment and marks its tenant invoice paid", async () => {
  const fake = fakeDb();
  assertEquals(
    await reconcileStripeSubscriptionPayment(
      fake.db,
      "pi_1",
      "pending",
      "completed",
    ),
    true,
  );
  assertEquals(fake.payment.status, "completed");
  assertEquals(fake.invoice.status, "paid");
  assertEquals(fake.calls.length, 0);
  assertEquals(
    fake.rpcCalls[0].functionName,
    "settle_mobile_money_subscription_payment",
  );
  assertEquals(fake.rpcCalls[0].args.p_payment_id, fake.payment.id);
  assertEquals(fake.rpcCalls[0].args.p_tenant_id, fake.payment.tenant_id);
});

Deno.test("late successful capture preserves a terminal invoice for refund", async () => {
  const fake = fakeDb({ invoiceStatus: "cancelled" });
  assertEquals(
    await reconcileStripeSubscriptionPayment(
      fake.db,
      "pi_1",
      "pending",
      "completed",
    ),
    true,
  );
  assertEquals(fake.payment.status, "refund_required");
  assertEquals(fake.invoice.status, "cancelled");
});

Deno.test("retryable failed capture re-arms before terminal-aware settlement", async () => {
  const fake = fakeDb({ invoiceStatus: "refunded" });
  fake.payment.status = "failed";

  assertEquals(
    await reconcileStripeSubscriptionPayment(
      fake.db,
      "pi_1",
      "failed",
      "completed",
    ),
    true,
  );
  assertEquals(fake.calls.length, 1);
  assertEquals(fake.calls[0].values.status, "pending");
  assertEquals(fake.payment.status, "refund_required");
  assertEquals(fake.invoice.status, "refunded");
});

Deno.test("resolved pending-lookup { error } throws before atomic settlement", async () => {
  const fake = fakeDb({ claimError: { message: "database unavailable" } });
  await assertRejects(
    () =>
      reconcileStripeSubscriptionPayment(
        fake.db,
        "pi_1",
        "pending",
        "completed",
      ),
    Error,
    "subscription_payments completed lookup failed",
  );
  assertEquals(fake.payment.status, "pending");
  assertEquals(fake.invoice.status, "open");
  assertEquals(fake.calls.length, 0);
});

Deno.test("missing pending payment is an idempotent no-op", async () => {
  const fake = fakeDb({ claimMatches: false });
  assertEquals(
    await reconcileStripeSubscriptionPayment(
      fake.db,
      "pi_1",
      "pending",
      "completed",
    ),
    false,
  );
  assertEquals(fake.calls.length, 0);
});

Deno.test("atomic invoice settlement failure leaves the payment pending", async () => {
  const fake = fakeDb({ invoiceError: { message: "invoice unavailable" } });
  await assertRejects(
    () =>
      reconcileStripeSubscriptionPayment(
        fake.db,
        "pi_1",
        "pending",
        "completed",
      ),
    Error,
    "subscription payment atomic settlement failed",
  );
  assertEquals(fake.payment.status, "pending");
  assertEquals(fake.payment.processed_at, null);
  assertEquals(fake.calls.length, 0);
});

Deno.test("invalid atomic settlement outcome is surfaced", async () => {
  const fake = fakeDb({
    invalidRpcOutcome: true,
  });
  await assertRejects(
    () =>
      reconcileStripeSubscriptionPayment(
        fake.db,
        "pi_1",
        "pending",
        "completed",
      ),
    Error,
    "invalid outcome",
  );
  assertEquals(fake.payment.status, "pending");
});

Deno.test("failed PaymentIntent claims no subscription invoice", async () => {
  const fake = fakeDb();
  assertEquals(
    await reconcileStripeSubscriptionPayment(
      fake.db,
      "pi_1",
      "pending",
      "failed",
    ),
    true,
  );
  assertEquals(fake.payment.status, "failed");
  assertEquals(fake.invoice.status, "open");
  assertEquals(fake.calls.length, 1);
});

Deno.test("canceled PaymentIntent releases the pending subscription attempt", async () => {
  const fake = fakeDb();
  assertEquals(
    await reconcileStripeSubscriptionPayment(
      fake.db,
      "pi_1",
      "pending",
      "cancelled",
    ),
    true,
  );
  assertEquals(fake.payment.status, "cancelled");
  assertEquals(fake.invoice.status, "open");
});

Deno.test("PaymentIntent cases wire through checked subscription settlement", async () => {
  const src = await Deno.readTextFile(new URL("./index.ts", import.meta.url));
  assertEquals(
    src.match(/await reconcileStripeSubscriptionPayment\(/g)?.length,
    5,
    "succeeded, payment_failed, and canceled must inspect their subscription writes",
  );
});
