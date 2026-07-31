// Stripe owner-subscription settlement must inspect Supabase's resolved
// `{ error }` result. A swallowed completed-flip leaves a real charge pending,
// and the next initiation sums only completed rows, so it can charge again.
// Invoice failure compensation must also be confirmed before retry semantics
// are considered safe.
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
    invoiceMatches?: boolean;
    rollbackError?: { message: string };
    rollbackMatches?: boolean;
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
    status: "open",
  };
  const calls: UpdateCall[] = [];

  const db = {
    from(table: string) {
      return {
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
              const rollback = table === "subscription_payments" &&
                values.status === "pending";
              const error = rollback
                ? options.rollbackError
                : table === "subscription_payments"
                ? options.claimError
                : options.invoiceError;
              if (error) {
                return Promise.resolve({ data: null, error }).then(
                  resolve,
                  reject,
                );
              }

              const enabled = rollback
                ? options.rollbackMatches !== false
                : table === "subscription_payments"
                ? options.claimMatches !== false
                : options.invoiceMatches !== false;
              const record = table === "subscription_payments"
                ? payment
                : invoice;
              const matches = enabled &&
                call.filters.every(
                  ([column, value]) =>
                    (record as unknown as Record<string, unknown>)[column] ===
                      value,
                );
              if (matches) Object.assign(record, values);
              return Promise.resolve({
                data: matches ? [{ ...record }] : [],
                error: null,
              }).then(resolve, reject);
            },
          };
          return query;
        },
      };
    },
  };

  return { db, payment, invoice, calls };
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
  assertEquals(fake.calls[1].filters, [
    ["id", fake.payment.invoice_id],
    ["tenant_id", fake.payment.tenant_id],
  ]);
});

Deno.test("resolved payment-flip { error } throws before touching the invoice", async () => {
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
    "subscription_payments completed-flip failed",
  );
  assertEquals(fake.payment.status, "pending");
  assertEquals(fake.invoice.status, "open");
  assertEquals(fake.calls.length, 1);
});

Deno.test("zero-row payment claim is an idempotent no-op", async () => {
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
  assertEquals(fake.calls.length, 1);
});

Deno.test("invoice failure restores the pending payment claim", async () => {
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
    "subscription_invoices completed-flip failed",
  );
  assertEquals(fake.payment.status, "pending");
  assertEquals(fake.payment.processed_at, null);
  assertEquals(fake.calls.length, 3);
});

Deno.test("resolved payment rollback { error } is surfaced", async () => {
  const fake = fakeDb({
    invoiceError: { message: "invoice unavailable" },
    rollbackError: { message: "rollback unavailable" },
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
    "rollback failed for pi_1: rollback unavailable",
  );
  assertEquals(fake.payment.status, "completed");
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

Deno.test("PaymentIntent cases wire through checked subscription settlement", async () => {
  const src = await Deno.readTextFile(new URL("./index.ts", import.meta.url));
  assertEquals(
    src.match(/await reconcileStripeSubscriptionPayment\(/g)?.length,
    3,
    "succeeded must claim pending/failed and payment_failed must inspect its write",
  );
});
