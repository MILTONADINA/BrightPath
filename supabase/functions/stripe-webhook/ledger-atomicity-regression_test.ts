import {
  assertEquals,
  assertRejects,
} from "https://deno.land/std@0.220.0/assert/mod.ts";
import { applyFeeRefund as productionFeeRefund } from "./index.ts";

function applyFeeRefund(
  db: Parameters<typeof productionFeeRefund>[0],
  intentId: string,
  eventId: string,
  charge: Parameters<typeof productionFeeRefund>[3],
) {
  return productionFeeRefund(
    db,
    intentId,
    eventId,
    charge,
    true,
    "tenant",
  );
}

type LedgerState = {
  payment: {
    id: string;
    tenant_id: string;
    invoice_id: string;
    amount: string;
    status: string;
    payment_reference: string;
    metadata: Record<string, unknown> | null;
  };
  invoice: {
    amount_paid: string;
    status: string;
  };
  paymentWrites: number;
  invoiceWrites: number;
};

/**
 * Model an isolate dying after PostgREST commits the payments UPDATE but before
 * the second invoice RPC can start. A database RPC implementation returns an
 * error without changing either row; the pre-fix two-call implementation leaves
 * the deliberately distinct ledgers split.
 */
function abortingDb() {
  const state: LedgerState = {
    payment: {
      id: "11111111-1111-1111-1111-111111111137",
      tenant_id: "22222222-2222-2222-2222-222222222243",
      invoice_id: "33333333-3333-3333-3333-333333333359",
      amount: "137.00",
      status: "completed",
      payment_reference: "pi_atomic_137",
      metadata: { tag: "payment-ledger-137" },
    },
    invoice: {
      amount_paid: "431.00",
      status: "partial",
    },
    paymentWrites: 0,
    invoiceWrites: 0,
  };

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
                data: structuredClone(state.payment),
                error: null,
              });
            },
          };
          return query;
        },
        update(values: Record<string, unknown>) {
          const query = {
            eq(_column: string, _value: unknown) {
              return query;
            },
            is(_column: string, _value: unknown) {
              return query;
            },
            select(_columns: string) {
              Object.assign(state.payment, values);
              state.paymentWrites += 1;
              return Promise.reject(
                new Error("simulated isolate termination after payment commit"),
              );
            },
          };
          return query;
        },
      };
    },
    rpc(_fn: string, _args: Record<string, unknown>) {
      // A PostgreSQL function is one transaction: aborting it commits neither
      // ledger row, even if the network disappears before the response arrives.
      return Promise.resolve({
        data: null,
        error: { message: "simulated transaction abort" },
      });
    },
  };

  return { db, state };
}

Deno.test("fee refund isolate loss cannot commit only the payment ledger", async () => {
  const fake = abortingDb();

  await assertRejects(
    () =>
      applyFeeRefund(fake.db, "pi_atomic_137", "evt_atomic_abort_173", {
        // KES is zero-decimal: 137 is KES 137, not KES 1.37.
        amount_refunded: 137,
        amount_captured: 137,
        currency: "kes",
      }),
    Error,
  );

  assertEquals(fake.state.payment.status, "completed");
  assertEquals(fake.state.payment.metadata, { tag: "payment-ledger-137" });
  assertEquals(fake.state.invoice.amount_paid, "431.00");
  assertEquals(fake.state.invoice.status, "partial");
  assertEquals(fake.state.paymentWrites, 0);
  assertEquals(fake.state.invoiceWrites, 0);
});
