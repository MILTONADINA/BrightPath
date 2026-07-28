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
  status: string;
  processed_at: string | null;
};

function fakeClient(
  options: {
    claimError?: { message: string };
    claimMatches?: boolean;
    invoiceError?: { message: string };
    invoiceMatches?: boolean;
    rollbackError?: { message: string };
    rollbackMatches?: boolean;
  } = {},
) {
  const payment: Row = {
    id: "sub-pay-1",
    tenant_id: "11111111-1111-1111-1111-111111111111",
    invoice_id: "22222222-2222-2222-2222-222222222222",
    status: "pending",
    processed_at: null,
  };
  const invoice = {
    id: payment.invoice_id,
    tenant_id: payment.tenant_id,
    status: "open",
  };
  const calls: Array<{
    table: string;
    values: Record<string, unknown>;
    filters: Array<[string, unknown]>;
  }> = [];

  const client = {
    from(table: string) {
      return {
        update(values: Record<string, unknown>) {
          const call = { table, values, filters: [] as Array<[string, unknown]> };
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
              const isRollback = table === "subscription_payments" &&
                values.status === "pending";
              const error = isRollback
                ? options.rollbackError
                : table === "subscription_payments"
                ? options.claimError
                : options.invoiceError;
              if (error) return Promise.resolve({ data: null, error });

              const matchesEnabled = isRollback
                ? options.rollbackMatches !== false
                : table === "subscription_payments"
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

  return { client, payment, invoice, calls };
}

const PENDING = {
  id: "sub-pay-1",
  tenant_id: "11111111-1111-1111-1111-111111111111",
  invoice_id: "22222222-2222-2222-2222-222222222222",
};

Deno.test("completed subscription payment and invoice settle together", async () => {
  const fake = fakeClient();
  assertEquals(
    await settleSubscriptionPayment(fake.client, PENDING, "completed"),
    true,
  );
  assertEquals(fake.payment.status, "completed");
  assertEquals(fake.invoice.status, "paid");
  assertEquals(fake.calls.length, 2);
  assertEquals(fake.calls[0].filters, [
    ["id", PENDING.id],
    ["tenant_id", PENDING.tenant_id],
    ["status", "pending"],
  ]);
  assertEquals(fake.calls[1].filters, [
    ["id", PENDING.invoice_id],
    ["tenant_id", PENDING.tenant_id],
  ]);
});

Deno.test("resolved completed-flip { error } throws before invoice settlement", async () => {
  const fake = fakeClient({ claimError: { message: "connection reset" } });
  await assertRejects(
    () => settleSubscriptionPayment(fake.client, PENDING, "completed"),
    RetryableMpesaSettlementError,
    "subscription_payments completed-flip failed",
  );
  assertEquals(fake.payment.status, "pending");
  assertEquals(fake.invoice.status, "open");
  assertEquals(fake.calls.length, 1);
});

Deno.test("zero-row completed claim is an idempotent no-op", async () => {
  const fake = fakeClient({ claimMatches: false });
  assertEquals(
    await settleSubscriptionPayment(fake.client, PENDING, "completed"),
    false,
  );
  assertEquals(fake.invoice.status, "open");
  assertEquals(fake.calls.length, 1);
});

Deno.test("invoice failure restores pending before surfacing the error", async () => {
  const fake = fakeClient({ invoiceError: { message: "invoice unavailable" } });
  await assertRejects(
    () => settleSubscriptionPayment(fake.client, PENDING, "completed"),
    RetryableMpesaSettlementError,
    "subscription_invoices paid-flip failed",
  );
  assertEquals(fake.payment.status, "pending");
  assertEquals(fake.payment.processed_at, null);
  assertEquals(fake.calls.length, 3);
});

Deno.test("resolved rollback { error } is surfaced explicitly", async () => {
  const fake = fakeClient({
    invoiceError: { message: "invoice unavailable" },
    rollbackError: { message: "rollback unavailable" },
  });
  await assertRejects(
    () => settleSubscriptionPayment(fake.client, PENDING, "completed"),
    Error,
    "payment rollback failed: rollback unavailable",
  );
  assertEquals(fake.payment.status, "completed");
});

Deno.test("handler requests provider retry before its generic accepted ACK", async () => {
  const src = await Deno.readTextFile(new URL("./index.ts", import.meta.url));
  const retryBranch = src.indexOf(
    "if (error instanceof RetryableMpesaSettlementError)",
  );
  const acceptedAck = src.indexOf(
    "JSON.stringify({ ResultCode: 0, ResultDesc: 'Accepted' })",
  );
  assertEquals(retryBranch >= 0 && retryBranch < acceptedAck, true);
  assertEquals(
    src.match(/await settleSubscriptionPayment\(/g)?.length,
    2,
    "normal and amount-mismatch subscription paths must use checked writes",
  );
});

Deno.test("non-completed callbacks never mutate a subscription invoice", async () => {
  const fake = fakeClient();
  assertEquals(
    await settleSubscriptionPayment(fake.client, PENDING, "failed"),
    true,
  );
  assertEquals(fake.payment.status, "failed");
  assertEquals(fake.invoice.status, "open");
  assertEquals(fake.calls.length, 1);
});
