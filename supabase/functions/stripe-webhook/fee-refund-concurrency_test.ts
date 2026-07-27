// Stripe sends charge.refunded at least once, and two deliveries can run at
// the same time. A partial refund keeps payments.status='completed', so the
// former status-only write let both deliveries advance refunded_amount and
// both debit the invoice before the post-settlement dedup insert ran.
//
// These tests model that interleaving against mutable state. The fixed helper
// compare-and-sets metadata.refunded_amount, checks every resolved `{ error }`,
// and checks its compensation before allowing the webhook to ACK.
import {
  assert,
  assertEquals,
  assertRejects,
} from "https://deno.land/std@0.220.0/assert/mod.ts";
import { applyFeeRefund } from "./index.ts";

type MutableRow = {
  id: string;
  tenant_id: string;
  invoice_id: string;
  amount: string;
  status: string;
  payment_reference: string;
  metadata: Record<string, unknown> | null;
};

type UpdateAttempt = {
  values: Record<string, unknown>;
  filters: Array<[string, unknown, "eq" | "is"]>;
};

function fakeDb(
  options: {
    readError?: { message: string };
    bookingError?: { message: string };
    debitError?: { message: string };
    rollbackError?: { message: string };
  } = {},
) {
  const row: MutableRow = {
    id: "pay-1",
    tenant_id: "11111111-1111-1111-1111-111111111111",
    invoice_id: "22222222-2222-2222-2222-222222222222",
    amount: "500.00",
    status: "completed",
    payment_reference: "pi_1",
    metadata: null,
  };
  const updates: UpdateAttempt[] = [];
  const rpcCalls: Array<Record<string, unknown>> = [];

  const jsonRefundedAmount = () => row.metadata?.refunded_amount;
  const matches = (
    filters: Array<[string, unknown, "eq" | "is"]>,
  ): boolean =>
    filters.every(([column, value, op]) => {
      const actual = column === "metadata->>refunded_amount"
        ? jsonRefundedAmount()
        : (row as unknown as Record<string, unknown>)[column];
      if (op === "is" && value === null) return actual == null;
      if (column === "metadata->>refunded_amount") {
        return String(actual) === String(value);
      }
      return actual === value;
    });

  const client = {
    from(table: string) {
      assertEquals(table, "payments");
      return {
        select(_columns: string) {
          const filters: Array<[string, unknown, "eq" | "is"]> = [];
          const query = {
            eq(column: string, value: unknown) {
              filters.push([column, value, "eq"]);
              return query;
            },
            // Snapshot synchronously, before yielding, so Promise.all below
            // accurately models both deliveries reading the same old value.
            maybeSingle() {
              const snapshot = matches(filters) ? structuredClone(row) : null;
              return Promise.resolve({
                data: snapshot,
                error: options.readError ?? null,
              });
            },
          };
          return query;
        },
        update(values: Record<string, unknown>) {
          const attempt: UpdateAttempt = { values, filters: [] };
          updates.push(attempt);
          const query = {
            eq(column: string, value: unknown) {
              attempt.filters.push([column, value, "eq"]);
              return query;
            },
            is(column: string, value: unknown) {
              attempt.filters.push([column, value, "is"]);
              return query;
            },
            select(_columns: string) {
              const isRollback = updates.length > 1 &&
                values.status === "completed" &&
                values.metadata === null;
              if (isRollback && options.rollbackError) {
                return Promise.resolve({
                  data: null,
                  error: options.rollbackError,
                });
              }
              if (!isRollback && options.bookingError) {
                return Promise.resolve({
                  data: null,
                  error: options.bookingError,
                });
              }
              if (!matches(attempt.filters)) {
                return Promise.resolve({ data: [], error: null });
              }
              Object.assign(row, values);
              return Promise.resolve({ data: [{ id: row.id }], error: null });
            },
          };
          return query;
        },
      };
    },
    rpc(_fn: string, args: Record<string, unknown>) {
      rpcCalls.push(args);
      return Promise.resolve({
        data: null,
        error: options.debitError ?? null,
      });
    },
  };

  return { client, row, updates, rpcCalls };
}

Deno.test("concurrent duplicate partial refunds debit the invoice exactly once", async () => {
  const fake = fakeDb();
  const run = () =>
    applyFeeRefund(fake.client, "pi_1", "evt_refund_1", {
      amount_refunded: 10_000,
      currency: "usd",
    });

  const results = await Promise.allSettled([run(), run()]);
  assertEquals(
    results.filter((result) => result.status === "fulfilled").length,
    1,
  );
  assertEquals(
    results.filter((result) => result.status === "rejected").length,
    1,
  );
  assertEquals(fake.rpcCalls.length, 1);
  assertEquals(fake.rpcCalls[0].p_amount, -100);
  assertEquals(fake.row.metadata?.refunded_amount, 100);
  assert(
    fake.updates.every((attempt) =>
      attempt.filters.some(([column]) =>
        column === "metadata->>refunded_amount"
      )
    ),
    "every competing booking must compare-and-set the prior refunded amount",
  );
});

Deno.test("a resolved booking { error } throws before the invoice debit", async () => {
  const fake = fakeDb({ bookingError: { message: "database unavailable" } });
  await assertRejects(
    () =>
      applyFeeRefund(fake.client, "pi_1", "evt_refund_1", {
        amount_refunded: 10_000,
        currency: "usd",
      }),
    Error,
    "fee refund booking failed",
  );
  assertEquals(fake.rpcCalls.length, 0);
});

Deno.test("a debit failure restores the exact prior refund state", async () => {
  const fake = fakeDb({ debitError: { message: "rpc failed" } });
  await assertRejects(
    () =>
      applyFeeRefund(fake.client, "pi_1", "evt_refund_1", {
        amount_refunded: 10_000,
        currency: "usd",
      }),
    Error,
    "credit_invoice_amount_paid failed",
  );
  assertEquals(fake.updates.length, 2);
  assertEquals(fake.row.status, "completed");
  assertEquals(fake.row.metadata, null);
});

Deno.test("a resolved rollback { error } is surfaced, never silently ACKed", async () => {
  const fake = fakeDb({
    debitError: { message: "rpc failed" },
    rollbackError: { message: "rollback connection lost" },
  });
  await assertRejects(
    () =>
      applyFeeRefund(fake.client, "pi_1", "evt_refund_1", {
        amount_refunded: 10_000,
        currency: "usd",
      }),
    Error,
    "fee refund rollback failed",
  );
});

Deno.test("a refund read { error } fails closed", async () => {
  const fake = fakeDb({ readError: { message: "read timeout" } });
  await assertRejects(
    () =>
      applyFeeRefund(fake.client, "pi_1", "evt_refund_1", {
        amount_refunded: 10_000,
        currency: "usd",
      }),
    Error,
    "fee refund read failed",
  );
  assertEquals(fake.updates.length, 0);
  assertEquals(fake.rpcCalls.length, 0);
});

Deno.test("charge.refunded is wired through the compare-and-set helper", async () => {
  const src = await Deno.readTextFile(new URL("./index.ts", import.meta.url));
  const refundCase = src.slice(
    src.indexOf('case "charge.refunded"'),
    src.indexOf("default:", src.indexOf('case "charge.refunded"')),
  );
  assert(
    refundCase.includes("await applyFeeRefund("),
    "the serving handler must not bypass the tested refund claim",
  );
});

Deno.test("fee-success compensation uses the checked, event-specific rollback", async () => {
  const src = await Deno.readTextFile(new URL("./index.ts", import.meta.url));
  const successCase = src.slice(
    src.indexOf('case "payment_intent.succeeded"'),
    src.indexOf('case "payment_intent.payment_failed"'),
  );
  assert(
    successCase.includes("await requireMatchedRollback(") &&
      successCase.includes('.eq("metadata->>stripe_event_id", event.id)'),
    "credit failure must confirm it restored this event's payment claim",
  );
});
