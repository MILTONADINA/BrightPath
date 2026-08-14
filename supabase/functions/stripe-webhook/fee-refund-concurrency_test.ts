// Concurrent charge.refunded deliveries are serialized inside one PostgreSQL
// RPC. The fake below models the RPC's cumulative-target semantics: both calls
// can read the old payment, but only the first target change moves either ledger.
import {
  assert,
  assertEquals,
  assertRejects,
} from "https://deno.land/std@0.220.0/assert/mod.ts";
import { applyFeeRefund } from "./index.ts";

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
      assertEquals(table, "payments");
      return {
        select(_columns: string) {
          const query = {
            eq(_column: string, _value: unknown) {
              return query;
            },
            maybeSingle() {
              return Promise.resolve({
                data: options.readError ? null : structuredClone(state.payment),
                error: options.readError ?? null,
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
    rpc(fn: string, args: Record<string, unknown>) {
      assertEquals(fn, "apply_stripe_financial_effect");
      rpcCalls.push(structuredClone(args));
      if (options.rpcError) {
        return Promise.resolve({ data: null, error: options.rpcError });
      }
      if (options.missingRpcData) {
        return Promise.resolve({ data: null, error: null });
      }

      const target = Number(args.p_refunded_amount);
      const prior = Number(state.payment.metadata.refunded_amount ?? 0);
      const delta = Math.max(target - prior, 0);
      if (delta > 0) {
        state.invoice.amountPaid -= delta;
        state.invoice.status = state.invoice.amountPaid > 0
          ? "partial"
          : "pending";
        state.payment.metadata = {
          ...state.payment.metadata,
          stripe_event_id: args.p_event_id,
          refunded_amount: target,
          stripe_disputed_amount: 0,
          stripe_financial_state: target >= Number(state.payment.amount)
            ? "refunded"
            : "partially_refunded",
        };
        state.payment.status = target >= Number(state.payment.amount)
          ? "refunded"
          : "completed";
        state.effectRows = 1;
        state.paymentAmountWrites += 1;
        state.invoiceAmountWrites += 1;
      }

      return Promise.resolve({
        data: {
          outcome: delta > 0 ? "applied" : "unchanged",
          payment_status: state.payment.status,
          invoice_status: state.invoice.status,
          original_amount: state.payment.amount,
          refunded_amount: target.toFixed(2),
          disputed_amount: "0.00",
          effective_reversal: target.toFixed(2),
          payment_amount: (Number(state.payment.amount) - target).toFixed(2),
          invoice_amount_paid: state.invoice.amountPaid.toFixed(2),
        },
        error: null,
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
      currency: "usd",
    });

  const results = await Promise.all([run(), run()]);
  assertEquals(results, [true, true]);
  assertEquals(fake.rpcCalls.length, 2);
  assertEquals(fake.rpcCalls[0].p_original_amount, "500.00");
  assertEquals(fake.rpcCalls[0].p_refunded_amount, "100.00");
  assertEquals(fake.state.payment.metadata.refunded_amount, 100);
  assertEquals(fake.state.payment.status, "completed");
  assertEquals(fake.state.invoice.amountPaid, 813);
  assertEquals(fake.state.invoice.status, "partial");
  assertEquals(fake.state.effectRows, 1);
  assertEquals(fake.state.paymentAmountWrites, 1);
  assertEquals(fake.state.invoiceAmountWrites, 1);
  assertEquals(fake.directWrites(), 0);
});

Deno.test("a resolved RPC { error } commits neither tagged ledger", async () => {
  const fake = fakeAtomicRefundDb({
    rpcError: { message: "transaction aborted at invoice-tag-913" },
  });
  await assertRejects(
    () =>
      applyFeeRefund(fake.db, "pi_atomic_500", "evt_abort_tag_103", {
        amount_refunded: 10_000,
        currency: "usd",
      }),
    Error,
    "atomic Stripe financial effect failed",
  );
  assertEquals(fake.state.payment.metadata, { tag: "payment-500" });
  assertEquals(fake.state.payment.status, "completed");
  assertEquals(fake.state.invoice.amountPaid, 913);
  assertEquals(fake.state.effectRows, 0);
  assertEquals(fake.state.paymentAmountWrites, 0);
  assertEquals(fake.state.invoiceAmountWrites, 0);
});

Deno.test("a resolved RPC without returned state is never acknowledged", async () => {
  const fake = fakeAtomicRefundDb({ missingRpcData: true });
  await assertRejects(
    () =>
      applyFeeRefund(fake.db, "pi_atomic_500", "evt_empty_tag_107", {
        amount_refunded: 10_000,
        currency: "usd",
      }),
    Error,
    "returned no state",
  );
  assertEquals(fake.state.invoice.amountPaid, 913);
  assertEquals(fake.state.effectRows, 0);
});

Deno.test("a refund read { error } fails closed before the RPC", async () => {
  const fake = fakeAtomicRefundDb({
    readError: { message: "payment-tag-500 read timeout" },
  });
  await assertRejects(
    () =>
      applyFeeRefund(fake.db, "pi_atomic_500", "evt_read_tag_109", {
        amount_refunded: 10_000,
        currency: "usd",
      }),
    Error,
    "payments Stripe financial lookup failed",
  );
  assertEquals(fake.rpcCalls.length, 0);
  assertEquals(fake.state.invoice.amountPaid, 913);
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
