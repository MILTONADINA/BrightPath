// Regression test: a PARTIAL Stripe refund of an owner-subscription payment
// must be booked as the amount ACTUALLY refunded — not as a FULL refund.
//
// Before the fix, the charge.refunded subscription fallback called
// reconcileSubscriptionPayment(intentId, "completed", "refunded"), which
// ignored `charge.amount_refunded` entirely: the whole subscription_payments
// row terminally flipped to 'refunded' and the linked subscription invoice to
// 'refunded'. Every ledger consumer sums `amount` over status='completed' rows
// (create-stripe-payment-intent's outstanding balance, backend
// settleSubscriptionPayment's coverage aggregate, finance listPayments), so a
// 100-of-500 refund erased the full 500 of recorded revenue and reopened the
// invoice's entire balance — under-stating revenue and corrupting the tenant's
// balance.
//
// These cases lock the new booking:
//   - a partial refund reduces the payment's `amount` by exactly the refunded
//     delta (minor-unit -> major-unit converted per currency, incl.
//     zero-decimal) and the row STAYS 'completed';
//   - repeated partial refunds each book only their own increment (Stripe's
//     amount_refunded is CUMULATIVE) and a replay books nothing;
//   - only a refund covering the whole capture is terminal
//     ('refunded' payment + 'refunded' invoice);
//   - a partial refund flips the invoice to 'partial' (payable again);
//   - every supabase write is { error }-checked and an invoice-write failure
//     REVERTS the payment booking and throws, so the webhook cannot ACK an
//     unpersisted state change.
//
// Run: deno test --no-lock --no-check --allow-all supabase/functions/stripe-webhook/subscription-refund_test.ts
import {
  assert,
  assertEquals,
  assertRejects,
} from "https://deno.land/std@0.220.0/assert/mod.ts";
import {
  applySubscriptionRefund,
  computeSubscriptionRefundBooking,
} from "./index.ts";

// ---------------------------------------------------------------------------
// Pure booking math
// ---------------------------------------------------------------------------

Deno.test("partial refund books only the refunded portion and is NOT terminal", () => {
  // 500 captured; operator refunds 100 -> the row keeps 400 of net revenue.
  const { delta, newAmount, fullyRefunded } = computeSubscriptionRefundBooking(
    500, // original capture (major units)
    500, // stored row amount (nothing reversed yet)
    100, // cumulative amount_refunded (major units)
  );
  assertEquals(delta, 100);
  assertEquals(newAmount, 400); // NOT 0 / not a full reversal
  assertEquals(fullyRefunded, false); // must NOT flip to 'refunded'
});

Deno.test("a SECOND partial refund books only its incremental delta", () => {
  // After the first 100 (row now 400), Stripe reports the CUMULATIVE 250.
  const { delta, newAmount, fullyRefunded } = computeSubscriptionRefundBooking(
    500,
    400, // prior reversed = 500 - 400 = 100
    250,
  );
  assertEquals(delta, 150); // only the NEW 150, not 250 again
  assertEquals(newAmount, 250);
  assertEquals(fullyRefunded, false);
});

Deno.test("partial refunds summing to the full capture end terminal at 0 net", () => {
  // 100 + 150 already booked (row at 250); the final 250 completes the refund.
  const { delta, newAmount, fullyRefunded } = computeSubscriptionRefundBooking(
    500,
    250,
    500, // cumulative == capture
  );
  assertEquals(delta, 250);
  assertEquals(newAmount, 0);
  assertEquals(fullyRefunded, true);
});

Deno.test("a replayed cumulative total books nothing (no double-debit)", () => {
  const { delta, newAmount, fullyRefunded } = computeSubscriptionRefundBooking(
    500,
    400, // 100 already booked
    100, // same cumulative re-delivered
  );
  assertEquals(delta, 0);
  assertEquals(newAmount, 400);
  assertEquals(fullyRefunded, false);
});

Deno.test("a single full refund is terminal", () => {
  const { delta, newAmount, fullyRefunded } = computeSubscriptionRefundBooking(
    500,
    500,
    500,
  );
  assertEquals(delta, 500);
  assertEquals(newAmount, 0);
  assertEquals(fullyRefunded, true);
});

Deno.test("missing capture info degrades to the stored net (never over-reverses)", () => {
  const { delta, newAmount, fullyRefunded } = computeSubscriptionRefundBooking(
    0, // charge carried no usable amount_captured
    400,
    100,
  );
  assertEquals(delta, 100);
  assertEquals(newAmount, 300);
  assertEquals(fullyRefunded, false);
});

// ---------------------------------------------------------------------------
// applySubscriptionRefund against a fake supabase client
// ---------------------------------------------------------------------------

type TableCall = {
  table: string;
  op: "select" | "update";
  values?: Record<string, unknown>;
  filters: Record<string, unknown>;
};

function fakeDb(opts: {
  paymentRow?: Record<string, unknown> | null;
  coverageRows?: Array<{ amount: string | number; currency: string | null }>;
  invoiceRow?: Record<string, unknown> | null;
  readError?: { message: string } | null;
  paymentUpdateMatches?: boolean;
  paymentUpdateError?: { message: string } | null;
  invoiceError?: { message: string } | null;
  rollbackError?: { message: string } | null;
}) {
  const calls: TableCall[] = [];
  const db = {
    from(table: string) {
      const call: TableCall = { table, op: "select", filters: {} };
      let pushed = false;
      const push = () => {
        if (!pushed) {
          pushed = true;
          calls.push(call);
        }
      };
      // deno-lint-ignore no-explicit-any
      const chain: any = {
        select(_cols?: string) {
          return chain;
        },
        update(values: Record<string, unknown>) {
          call.op = "update";
          call.values = values;
          return chain;
        },
        eq(col: string, val: unknown) {
          call.filters[col] = val;
          return chain;
        },
        maybeSingle() {
          push();
          if (call.table === "subscription_invoices") {
            return Promise.resolve({
              data: opts.invoiceRow === null ? null : opts.invoiceRow ?? {
                id: "inv-1",
                total_amount: "500.00",
                currency: opts.paymentRow?.currency ?? "USD",
                paid_at: "2026-08-01T00:00:00.000Z",
              },
              error: null,
            });
          }
          const rowStatus = opts.paymentRow?.status ?? "completed";
          const statusMatches = call.filters.status === undefined ||
            call.filters.status === rowStatus;
          return Promise.resolve(
            opts.readError ? { data: null, error: opts.readError } : {
              data: opts.paymentRow && statusMatches ? opts.paymentRow : null,
              error: null,
            },
          );
        },
        // Awaited update chains resolve here (with or without .select()).
        // deno-lint-ignore no-explicit-any
        then(resolve: any, reject: any) {
          push();
          let result: { data: unknown; error: unknown };
          if (call.op === "select") {
            const booking = calls.find((entry) =>
              entry.table === "subscription_payments" && entry.op === "update"
            );
            const defaultCoverage = booking?.values?.status === "refunded"
              ? []
              : [{
                amount: booking?.values?.amount ?? opts.paymentRow?.amount ?? 0,
                currency: String(opts.paymentRow?.currency ?? "USD"),
              }];
            result = {
              data: opts.coverageRows ?? defaultCoverage,
              error: null,
            };
          } else if (call.table === "subscription_invoices") {
            result = {
              data: opts.invoiceError ? null : [{ id: "inv-1" }],
              error: opts.invoiceError ?? null,
            };
          } else {
            const paymentWriteCount = calls.filter(
              (entry) =>
                entry.table === "subscription_payments" &&
                entry.op === "update",
            ).length;
            const error = paymentWriteCount > 1
              ? opts.rollbackError
              : opts.paymentUpdateError;
            if (error) {
              result = { data: null, error };
            } else {
              result = {
                data: opts.paymentUpdateMatches === false &&
                    paymentWriteCount === 1
                  ? []
                  : [{ id: "sp-1" }],
                error: null,
              };
            }
          }
          return Promise.resolve(result).then(resolve, reject);
        },
      };
      return chain;
    },
  };
  return { db, calls };
}

const ROW = {
  id: "sp-1",
  tenant_id: "11111111-1111-1111-1111-111111111111",
  amount: "500.00", // NUMERIC arrives as a string — must be coerced
  invoice_id: "inv-1",
  status: "completed",
  currency: "USD",
};

Deno.test("PARTIAL refund: reduces amount by the refunded delta, row stays 'completed', invoice -> 'partial'", async () => {
  const { db, calls } = fakeDb({ paymentRow: { ...ROW } });

  // USD: minor units. 10,000 cents refunded of a 50,000-cent capture.
  await applySubscriptionRefund(db, "pi_1", {
    amount_refunded: 10_000,
    amount_captured: 50_000,
    amount: 50_000,
    currency: "usd",
  });

  assertEquals(calls.length, 5);
  // 1. read the completed row for this intent
  assertEquals(calls[0].table, "subscription_payments");
  assertEquals(calls[0].op, "select");
  assertEquals(calls[0].filters.payment_reference, "pi_1");
  assertEquals(calls[0].filters.status, "completed");
  // 2. book EXACTLY the 100 refunded: 500 -> 400. The pre-fix behavior wrote
  //    { status: "refunded" } here regardless of the refunded amount.
  assertEquals(calls[1].table, "subscription_payments");
  assertEquals(calls[1].op, "update");
  assertEquals(calls[1].values?.amount, 400);
  assert(
    !("status" in (calls[1].values ?? {})),
    "a PARTIAL refund must NOT flip the payment's status",
  );
  assertEquals(calls[1].filters.id, "sp-1");
  assertEquals(calls[1].filters.status, "completed");
  assertEquals(calls[1].filters.amount, 500); // optimistic-concurrency guard
  // 3-5. invoice + all remaining completed payments are read before the
  // aggregate lifecycle write.
  assertEquals(calls[4].table, "subscription_invoices");
  assertEquals(calls[4].values?.status, "partial");
  assertEquals(calls[4].values?.paid_at, null);
  assertEquals(calls[4].filters.id, "inv-1");
});

Deno.test("FULL refund: payment -> 'refunded' (terminal), invoice -> 'refunded'", async () => {
  const { db, calls } = fakeDb({ paymentRow: { ...ROW } });

  await applySubscriptionRefund(db, "pi_1", {
    amount_refunded: 50_000,
    amount_captured: 50_000,
    amount: 50_000,
    currency: "usd",
  });

  assertEquals(calls.length, 5);
  assertEquals(calls[1].values?.status, "refunded");
  assertEquals(calls[4].values?.status, "refunded");
  assertEquals(calls[4].values?.paid_at, null);
});

Deno.test("FULL refund of one top-up preserves another payment's coverage", async () => {
  const { db, calls } = fakeDb({
    paymentRow: { ...ROW, amount: "100.00" },
    coverageRows: [{ amount: "400.00", currency: "USD" }],
  });

  await applySubscriptionRefund(db, "pi_topup", {
    amount_refunded: 10_000,
    amount_captured: 10_000,
    amount: 10_000,
    currency: "usd",
  });

  assertEquals(calls[1].values?.status, "refunded");
  assertEquals(calls[4].values?.status, "partial");
  assertEquals(calls[4].values?.paid_at, null);
});

Deno.test("refund_required cash books provider refunds without changing the terminal invoice", async () => {
  const { db, calls } = fakeDb({
    paymentRow: { ...ROW, status: "refund_required" },
  });

  await applySubscriptionRefund(db, "pi_late", {
    amount_refunded: 10_000,
    amount_captured: 50_000,
    amount: 50_000,
    currency: "usd",
  });

  assertEquals(calls.length, 3);
  assertEquals(calls[0].filters.status, "completed");
  assertEquals(calls[1].filters.status, "refund_required");
  assertEquals(calls[2].table, "subscription_payments");
  assertEquals(calls[2].values?.amount, 400);
  assertEquals(calls[2].filters.status, "refund_required");
});

Deno.test("a full refund closes refund_required cash without touching its invoice", async () => {
  const { db, calls } = fakeDb({
    paymentRow: { ...ROW, status: "refund_required" },
  });

  await applySubscriptionRefund(db, "pi_late", {
    amount_refunded: 50_000,
    amount_captured: 50_000,
    amount: 50_000,
    currency: "usd",
  });

  assertEquals(calls.length, 3);
  assertEquals(calls[2].values?.status, "refunded");
  assertEquals(calls[2].filters.status, "refund_required");
});

Deno.test("zero-decimal currency (UGX): the minor amount IS the major amount", async () => {
  // 50,000 UGX captured, 20,000 UGX refunded. A flat /100 would book a 200
  // refund (amount -> 49,800) — 100x under-recorded.
  const { db, calls } = fakeDb({
    paymentRow: { ...ROW, amount: 50_000, currency: "UGX" },
    invoiceRow: {
      id: "inv-1",
      total_amount: 50_000,
      currency: "UGX",
      paid_at: "2026-08-01T00:00:00.000Z",
    },
  });

  await applySubscriptionRefund(db, "pi_ugx", {
    amount_refunded: 20_000,
    amount_captured: 50_000,
    amount: 50_000,
    currency: "ugx",
  });

  assertEquals(calls[1].values?.amount, 30_000);
  assert(!("status" in (calls[1].values ?? {})));
});

Deno.test("replayed partial-refund event books nothing (delta 0)", async () => {
  // The 100 refund was already booked (row reduced to 400); Stripe re-delivers
  // the same cumulative 10,000-cent total.
  const { db, calls } = fakeDb({
    paymentRow: { ...ROW, amount: "400.00" },
  });

  await applySubscriptionRefund(db, "pi_1", {
    amount_refunded: 10_000,
    amount_captured: 50_000,
    amount: 50_000,
    currency: "usd",
  });

  assertEquals(calls.length, 1); // read only — no payment/invoice writes
  assertEquals(calls[0].op, "select");
});

Deno.test("no completed row (unknown intent / already refunded) is a no-op", async () => {
  const { db, calls } = fakeDb({ paymentRow: null });
  await applySubscriptionRefund(db, "pi_missing", {
    amount_refunded: 10_000,
    amount_captured: 50_000,
    currency: "usd",
  });
  assertEquals(calls.length, 2);
});

Deno.test("invoice-write failure REVERTS the payment booking and throws (no silent ACK)", async () => {
  const { db, calls } = fakeDb({
    paymentRow: { ...ROW },
    invoiceError: { message: "boom" },
  });

  await assertRejects(
    () =>
      applySubscriptionRefund(db, "pi_1", {
        amount_refunded: 10_000,
        amount_captured: 50_000,
        currency: "usd",
      }),
    Error,
    "subscription_invoices refund-flip failed",
  );

  // read, booking, invoice read, coverage read, invoice write, REVERT write
  assertEquals(calls.length, 6);
  const revert = calls[5];
  assertEquals(revert.table, "subscription_payments");
  assertEquals(revert.op, "update");
  assertEquals(revert.values?.amount, 500); // restored to the pre-event net
  assertEquals(revert.filters.id, "sp-1");
  assertEquals(revert.filters.amount, 400); // only this invocation's own write
});

Deno.test("resolved rollback { error } is surfaced after an invoice failure", async () => {
  const { db } = fakeDb({
    paymentRow: { ...ROW },
    invoiceError: { message: "invoice unavailable" },
    rollbackError: { message: "rollback unavailable" },
  });

  await assertRejects(
    () =>
      applySubscriptionRefund(db, "pi_1", {
        amount_refunded: 10_000,
        amount_captured: 50_000,
        currency: "usd",
      }),
    Error,
    "subscription payment refund rollback failed",
  );
});

Deno.test("payment-write { error } is checked and thrown (supabase-js never throws)", async () => {
  const { db } = fakeDb({
    paymentRow: { ...ROW },
    paymentUpdateError: { message: "conn reset" },
  });
  await assertRejects(
    () =>
      applySubscriptionRefund(db, "pi_1", {
        amount_refunded: 10_000,
        amount_captured: 50_000,
        currency: "usd",
      }),
    Error,
    "subscription refund booking failed",
  );
});

Deno.test("read { error } is checked and thrown (fail closed, Stripe retries)", async () => {
  const { db } = fakeDb({ readError: { message: "pg down" } });
  await assertRejects(
    () =>
      applySubscriptionRefund(db, "pi_1", {
        amount_refunded: 10_000,
        amount_captured: 50_000,
        currency: "usd",
      }),
    Error,
    "subscription refund read failed",
  );
});

Deno.test("0-row payment write retries because the concurrent winner may be older", async () => {
  const { db, calls } = fakeDb({
    paymentRow: { ...ROW },
    paymentUpdateMatches: false,
  });
  await assertRejects(
    () =>
      applySubscriptionRefund(db, "pi_1", {
        amount_refunded: 10_000,
        amount_captured: 50_000,
        currency: "usd",
      }),
    Error,
    "concurrent booking conflict",
  );
  assertEquals(calls.length, 2); // read + attempted booking; NO invoice write
  assertEquals(calls[1].table, "subscription_payments");
});

Deno.test("charge.refunded wires the subscription fallback through checked booking", async () => {
  const src = await Deno.readTextFile(new URL("./index.ts", import.meta.url));
  const refundCase = src.slice(
    src.indexOf('case "charge.refunded"'),
    src.indexOf("default:", src.indexOf('case "charge.refunded"')),
  );
  assert(
    refundCase.includes("await applySubscriptionRefund("),
    "the serving handler must use the retrying subscription refund helper",
  );
});

Deno.test("invoice refund status is recomputed from all remaining subscription payments", async () => {
  const src = await Deno.readTextFile(new URL("./index.ts", import.meta.url));
  assert(
    src.includes("recomputeSubscriptionInvoiceAfterRefund") &&
      src.includes("deriveSubscriptionInvoiceRefundStatus"),
    "one fully refunded top-up must not copy its terminal status onto a multi-payment invoice",
  );
});
