// Concurrent charge.refunded deliveries are serialized inside one PostgreSQL
// transaction. The fake models the relay's cumulative-target semantics: calls
// can read the old payment, but only the first target change moves either ledger.
import {
  assert,
  assertEquals,
  assertRejects,
} from "https://deno.land/std@0.220.0/assert/mod.ts";
import { applyFeeRefund as productionFeeRefund } from "./index.ts";

function applyFeeRefund(
  db: Parameters<typeof productionFeeRefund>[0],
  intentId: string,
  eventId: string,
  charge: Parameters<typeof productionFeeRefund>[3],
  effectClient?: Parameters<typeof productionFeeRefund>[6],
) {
  return productionFeeRefund(
    db,
    intentId,
    eventId,
    charge,
    true,
    "tenant",
    effectClient,
  );
}

function fakeAtomicRefundDb(options: {
  readError?: { message: string };
  rpcError?: { message: string };
  missingRpcData?: boolean;
} = {}) {
  const state = {
    payment: {
      id: "pay-tag-500",
      tenant_id: "11111111-1111-1111-1111-111111111137",
      invoice_id: "22222222-2222-2222-2222-222222222913",
      amount: "500.00",
      currency: "USD",
      status: "completed",
      payment_reference: "pi_atomic_500",
      metadata: { tag: "payment-500" } as Record<string, unknown>,
    },
    invoice: {
      amountPaid: 913,
      status: "paid",
    },
    effectRows: 0,
    paymentAmountWrites: 0,
    invoiceAmountWrites: 0,
  };
  const rpcCalls: Array<Record<string, unknown>> = [];
  let directWrites = 0;

  const db = {
    from(table: string) {
      assert(["payments", "subscription_payments"].includes(table));
      return {
        select(_columns: string) {
          const query = {
            eq(_column: string, _value: unknown) {
              return query;
            },
            maybeSingle() {
              return Promise.resolve({
                data: table === "payments" && !options.readError
                  ? structuredClone(state.payment)
                  : null,
                error: table === "payments" ? options.readError ?? null : null,
              });
            },
          };
          return query;
        },
        update(_values: Record<string, unknown>) {
          directWrites += 1;
          throw new Error("refund path bypassed the atomic RPC");
        },
      };
    },
    applyFinancialEffect(args: Record<string, unknown>) {
      rpcCalls.push(structuredClone(args));
      if (options.rpcError) {
        return Promise.reject(new Error(options.rpcError.message));
      }
      if (options.missingRpcData) {
        return Promise.resolve(null);
      }
      if (args.original_amount !== state.payment.amount) {
        return Promise.reject(
          new Error("provider original amount did not match locked payment"),
        );
      }

      const target = Number(args.refunded_amount); // justified: bounded whole-major-unit concurrency test double; production stays exact strings.
      const prior = Number(state.payment.metadata.refunded_amount ?? 0); // justified: bounded whole-major-unit concurrency test double; production stays exact strings.
      const delta = Math.max(target - prior, 0);
      if (delta > 0) {
        state.invoice.amountPaid -= delta;
        state.invoice.status = state.invoice.amountPaid > 0
          ? "partial"
          : "pending";
        state.payment.metadata = {
          ...state.payment.metadata,
          stripe_event_id: args.event_id,
          refunded_amount: target,
          stripe_disputed_amount: 0,
          stripe_financial_state: target >= Number(state.payment.amount) // justified: bounded whole-major-unit concurrency test double; production stays exact strings.
            ? "refunded"
            : "partially_refunded",
        };
        state.payment.status = target >= Number(state.payment.amount) // justified: bounded whole-major-unit concurrency test double; production stays exact strings.
          ? "refunded"
          : "completed";
        state.effectRows = 1;
        state.paymentAmountWrites += 1;
        state.invoiceAmountWrites += 1;
      }

      return Promise.resolve({
        outcome: delta > 0 ? "applied" : "unchanged",
        payment_status: state.payment.status,
        invoice_status: state.invoice.status,
        original_amount: state.payment.amount,
        manual_refunded_amount: "0.00",
        refunded_amount: target.toFixed(2),
        disputed_amount: "0.00",
        effective_reversal: target.toFixed(2),
        payment_amount: (Number(state.payment.amount) - target).toFixed(2), // justified: bounded whole-major-unit concurrency test double; production stays exact strings.
        invoice_amount_paid: state.invoice.amountPaid.toFixed(2),
      });
    },
  };
  return { db, state, rpcCalls, directWrites: () => directWrites };
}

Deno.test("concurrent duplicate partial refunds move both ledgers exactly once", async () => {
  const fake = fakeAtomicRefundDb();
  const run = () =>
    applyFeeRefund(fake.db, "pi_atomic_500", "evt_refund_tag_101", {
      amount_refunded: 10_000,
      amount_captured: 50_000,
      currency: "usd",
    });

  const results = await Promise.all([run(), run()]);
  assertEquals(results, [true, true]);
  assertEquals(fake.rpcCalls.length, 2);
  assertEquals(fake.rpcCalls[0].original_amount, "500.00");
  assertEquals(fake.rpcCalls[0].refunded_amount, "100.00");
  assertEquals(fake.state.payment.metadata.refunded_amount, 100);
  assertEquals(fake.state.payment.status, "completed");
  assertEquals(fake.state.invoice.amountPaid, 813);
  assertEquals(fake.state.invoice.status, "partial");
  assertEquals(fake.state.effectRows, 1);
  assertEquals(fake.state.paymentAmountWrites, 1);
  assertEquals(fake.state.invoiceAmountWrites, 1);
  assertEquals(fake.directWrites(), 0);
});

Deno.test("a rejected relay commits neither tagged ledger", async () => {
  const fake = fakeAtomicRefundDb({
    rpcError: { message: "transaction aborted at invoice-tag-913" },
  });
  await assertRejects(
    () =>
      applyFeeRefund(fake.db, "pi_atomic_500", "evt_abort_tag_103", {
        amount_refunded: 10_000,
        amount_captured: 50_000,
        currency: "usd",
      }),
    Error,
    "transaction aborted at invoice-tag-913",
  );
  assertEquals(fake.state.payment.metadata, { tag: "payment-500" });
  assertEquals(fake.state.payment.status, "completed");
  assertEquals(fake.state.invoice.amountPaid, 913);
  assertEquals(fake.state.effectRows, 0);
  assertEquals(fake.state.paymentAmountWrites, 0);
  assertEquals(fake.state.invoiceAmountWrites, 0);
});

Deno.test("a relay without returned state is never acknowledged", async () => {
  const fake = fakeAtomicRefundDb({ missingRpcData: true });
  await assertRejects(
    () =>
      applyFeeRefund(fake.db, "pi_atomic_500", "evt_empty_tag_107", {
        amount_refunded: 10_000,
        amount_captured: 50_000,
        currency: "usd",
      }),
    Error,
    "returned no state",
  );
  assertEquals(fake.state.invoice.amountPaid, 913);
  assertEquals(fake.state.effectRows, 0);
});

Deno.test("a refund read { error } fails closed before the relay", async () => {
  const fake = fakeAtomicRefundDb({
    readError: { message: "payment-tag-500 read timeout" },
  });
  await assertRejects(
    () =>
      applyFeeRefund(fake.db, "pi_atomic_500", "evt_read_tag_109", {
        amount_refunded: 10_000,
        amount_captured: 50_000,
        currency: "usd",
      }),
    Error,
    "payments Stripe financial lookup failed",
  );
  assertEquals(fake.rpcCalls.length, 0);
  assertEquals(fake.state.invoice.amountPaid, 913);
});

Deno.test("provider capture drift cannot reverse a fee ledger", async () => {
  const fake = fakeAtomicRefundDb();
  await assertRejects(
    () =>
      applyFeeRefund(fake.db, "pi_atomic_500", "evt_original_drift_113", {
        amount_refunded: 10_000,
        amount_captured: 49_900,
        currency: "usd",
      }),
    Error,
    "provider original amount did not match locked payment",
  );
  assertEquals(fake.state.payment.metadata, { tag: "payment-500" });
  assertEquals(fake.state.payment.status, "completed");
  assertEquals(fake.state.invoice.amountPaid, 913);
  assertEquals(fake.state.paymentAmountWrites, 0);
  assertEquals(fake.state.invoiceAmountWrites, 0);
});

Deno.test("charge.refunded is wired through the atomic helper", async () => {
  const src = await Deno.readTextFile(new URL("./index.ts", import.meta.url));
  const refundCase = src.slice(
    src.indexOf('case "charge.refunded"'),
    src.indexOf("default:", src.indexOf('case "charge.refunded"')),
  );
  assert(
    refundCase.includes("await applyFeeRefund("),
    "the serving handler must not bypass the tested atomic refund helper",
  );
  assert(
    refundCase.includes("activeStripeChargeRefundSnapshot(") &&
      refundCase.includes("authoritative_refunded_amount"),
    "the serving handler must not trust a stale charge.refunded snapshot",
  );
});
