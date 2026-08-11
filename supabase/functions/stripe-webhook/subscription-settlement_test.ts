// Stripe owner-subscription settlement must inspect Supabase's resolved
// `{ error }` results and derive invoice status from COMPLETED money only. A
// swallowed settlement failure leaves a real charge pending, and the next
// initiation sums only completed rows, so it can charge again. Terminal
// invoices must remain terminal and classify late cash as refund_required.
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

type TestPayment = {
  id: string;
  tenant_id: string;
  invoice_id: string;
  amount: string;
  currency: string | null;
  payment_reference: string;
  status: string;
  processed_at: string | null;
  updated_at?: string;
};

type TestInvoice = {
  id: string;
  tenant_id: string;
  status: string | null;
  total_amount: string;
  currency: string | null;
  paid_at: string | null;
  updated_at?: string;
};

function fakeDb(
  options: {
    claimError?: { message: string };
    claimMatches?: boolean;
    invoiceError?: { message: string };
    coverageError?: { message: string };
    invoiceWriteError?: { message: string };
    invoiceStatus?: string;
    invoiceTotal?: string;
    paymentAmount?: string;
    earlierPayments?: Array<{
      amount: string;
      status: string;
      currency?: string | null;
    }>;
  } = {},
) {
  const payment: TestPayment = {
    id: "sp-1",
    tenant_id: "11111111-1111-1111-1111-111111111111",
    invoice_id: "22222222-2222-2222-2222-222222222222",
    amount: options.paymentAmount ?? "500.00",
    currency: "USD",
    payment_reference: "pi_1",
    status: "pending",
    processed_at: null,
  };
  const earlierPayments: TestPayment[] = (options.earlierPayments ?? []).map(
    (earlier, index) => ({
      id: `sp-earlier-${index + 1}`,
      tenant_id: payment.tenant_id,
      invoice_id: payment.invoice_id,
      amount: earlier.amount,
      currency: earlier.currency ?? "USD",
      payment_reference: `pi_earlier_${index + 1}`,
      status: earlier.status,
      processed_at: earlier.status === "completed"
        ? "2026-08-10T00:00:00.000Z"
        : null,
    }),
  );
  const payments = [payment, ...earlierPayments];
  const invoice: TestInvoice = {
    id: payment.invoice_id,
    tenant_id: payment.tenant_id,
    status: options.invoiceStatus ?? "open",
    total_amount: options.invoiceTotal ?? "500.00",
    currency: "USD",
    paid_at: null,
  };
  const calls: UpdateCall[] = [];
  const rpcCalls: Array<{
    functionName: string;
    args: Record<string, unknown>;
  }> = [];

  const matches = (
    row: Record<string, unknown>,
    filters: Array<[string, unknown]>,
  ) => filters.every(([column, value]) => row[column] === value);

  const rowsFor = (table: string): Array<Record<string, unknown>> => {
    if (table === "subscription_payments") {
      return payments as unknown as Array<Record<string, unknown>>;
    }
    if (table === "subscription_invoices") {
      return [invoice as unknown as Record<string, unknown>];
    }
    throw new Error(`Unexpected table: ${table}`);
  };

  const db = {
    from(table: string) {
      rowsFor(table);
      return {
        select(columns: string) {
          const filters: Array<[string, unknown]> = [];
          const result = () => {
            if (
              table === "subscription_payments" &&
              columns === "id, tenant_id" && options.claimError
            ) {
              return { data: null, error: options.claimError };
            }
            if (
              table === "subscription_payments" &&
              columns === "amount, currency" && options.coverageError
            ) {
              return { data: null, error: options.coverageError };
            }
            if (
              table === "subscription_invoices" && options.invoiceError
            ) {
              return { data: null, error: options.invoiceError };
            }
            let rows = rowsFor(table).filter((row) => matches(row, filters));
            if (
              table === "subscription_payments" &&
              columns === "id, tenant_id" && options.claimMatches === false
            ) {
              rows = [];
            }
            return { data: rows.map((row) => ({ ...row })), error: null };
          };
          const query = {
            eq(column: string, value: unknown) {
              filters.push([column, value]);
              return query;
            },
            maybeSingle() {
              const selected = result();
              return Promise.resolve({
                data: selected.data?.[0] ?? null,
                error: selected.error,
              });
            },
            // deno-lint-ignore no-explicit-any
            then(resolve: any, reject: any) {
              return Promise.resolve(result()).then(resolve, reject);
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
            is(column: string, value: unknown) {
              call.filters.push([column, value]);
              return query;
            },
            select(_columns: string) {
              if (
                table === "subscription_invoices" &&
                options.invoiceWriteError
              ) {
                return Promise.resolve({
                  data: null,
                  error: options.invoiceWriteError,
                });
              }
              const matched = rowsFor(table).filter((row) =>
                matches(row, call.filters)
              );
              for (const row of matched) Object.assign(row, values);
              return Promise.resolve({
                data: matched.map((row) => ({ ...row })),
                error: null,
              });
            },
          };
          return query;
        },
      };
    },
    rpc(functionName: string, args: Record<string, unknown>) {
      rpcCalls.push({ functionName, args });
      throw new Error(
        `Unexpected subscription settlement RPC: ${functionName}`,
      );
    },
  };

  return {
    db,
    payment,
    invoice,
    earlierPayments,
    calls,
    rpcCalls,
  };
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
  assertEquals(fake.calls.length, 2);
  assertEquals(fake.calls[0].values.status, "completed");
  assertEquals(fake.calls[1].values.status, "paid");
  assertEquals(fake.rpcCalls.length, 0);
});

Deno.test("a later capture leaves the invoice partial while an earlier charge is pending", async () => {
  const fake = fakeDb({
    invoiceTotal: "1000.00",
    earlierPayments: [{ amount: "500.00", status: "pending" }],
  });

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
  assertEquals(fake.earlierPayments[0].status, "pending");
  assertEquals(fake.invoice.status, "partial");
});

Deno.test("completed payments across captures settle the full invoice", async () => {
  const fake = fakeDb({
    invoiceTotal: "1000.00",
    earlierPayments: [{ amount: "500.00", status: "completed" }],
  });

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
  assertEquals(fake.earlierPayments[0].status, "completed");
  assertEquals(fake.invoice.status, "paid");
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
  assertEquals(fake.calls.length, 3);
  assertEquals(fake.calls[0].values.status, "pending");
  assertEquals(fake.calls[1].values.status, "completed");
  assertEquals(fake.calls[2].values.status, "refund_required");
  assertEquals(fake.payment.status, "refund_required");
  assertEquals(fake.invoice.status, "refunded");
});

Deno.test("resolved pending-lookup { error } throws before the payment claim", async () => {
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

Deno.test("invoice coverage read failure rolls the claimed payment back", async () => {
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
    "subscription invoice read failed",
  );
  assertEquals(fake.payment.status, "pending");
  assertEquals(fake.payment.processed_at, null);
  assertEquals(fake.calls.length, 2);
  assertEquals(fake.calls[0].values.status, "completed");
  assertEquals(fake.calls[1].values.status, "pending");
});

Deno.test("completed-payment read failure rolls the claimed payment back", async () => {
  const fake = fakeDb({ coverageError: { message: "coverage unavailable" } });
  await assertRejects(
    () =>
      reconcileStripeSubscriptionPayment(
        fake.db,
        "pi_1",
        "pending",
        "completed",
      ),
    Error,
    "completed subscription payment read failed",
  );
  assertEquals(fake.payment.status, "pending");
  assertEquals(fake.invoice.status, "open");
  assertEquals(fake.calls.at(-1)?.values.status, "pending");
});

Deno.test("invoice coverage write failure rolls the claimed payment back", async () => {
  const fake = fakeDb({ invoiceWriteError: { message: "write unavailable" } });
  await assertRejects(
    () =>
      reconcileStripeSubscriptionPayment(
        fake.db,
        "pi_1",
        "pending",
        "completed",
      ),
    Error,
    "subscription invoice coverage update failed",
  );
  assertEquals(fake.payment.status, "pending");
  assertEquals(fake.invoice.status, "open");
  assertEquals(fake.calls.at(-1)?.values.status, "pending");
});

Deno.test("invalid Decimal payment data fails closed and restores pending", async () => {
  const fake = fakeDb({
    paymentAmount: "500.001",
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
    "valid Decimal(15,2)",
  );
  assertEquals(fake.payment.status, "pending");
  assertEquals(fake.invoice.status, "open");
  assertEquals(fake.calls.at(-1)?.values.status, "pending");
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
