// Regression test for R6-14: the Stripe fee-payment webhook must credit the
// invoice's amount_paid by the ACTUAL captured amount via the atomic
// credit_invoice_amount_paid RPC (the same path mtn/airtel use), NOT hard-set
// `{ status: "paid", balance: 0 }` regardless of amount.
//
// Before the fix the succeeded path did:
//   supabase.from("invoices").update({ status:"paid", balance:0 }).eq("id", ...)
// which (a) never incremented amount_paid — so finance reporting (which sums
// amount_paid) under-reported every Stripe fee payment by the full amount, and
// (b) unconditionally closed the invoice even on a partial / payment-plan
// installment. It also trusted the client-supplied PaymentIntent.metadata
// invoice_id rather than the invoice_id on the reconciled payment row.
//
// These cases assert creditFeeInvoice:
//   - calls the RPC with the actual amount + the row's invoice_id/tenant_id
//     (never client metadata) on a successful capture;
//   - reverses with a negative amount on refund (so amount_paid stays truthful);
//   - is a no-op when the row has no linked invoice / tenant / a non-positive
//     amount (cannot blindly close an invoice).
//
// Run: deno test supabase/functions/stripe-webhook/credit-fee-invoice_test.ts
import {
  assert,
  assertEquals,
} from "https://deno.land/std@0.220.0/assert/mod.ts";
import {
  creditFeeInvoice,
  type FeeRow,
  type InvoiceRpcClient,
} from "./index.ts";
import type { DecimalMoneyString } from "../_shared/exact-money.ts";

type RpcCall = {
  fn: string;
  args: {
    p_invoice_id: string;
    p_tenant_id: string;
    p_amount: DecimalMoneyString;
  };
};

function fakeClient(): { client: InvoiceRpcClient; calls: RpcCall[] } {
  const calls: RpcCall[] = [];
  const client: InvoiceRpcClient = {
    // deno-lint-ignore require-await
    async rpc(fn, args) {
      calls.push({ fn, args });
      return null;
    },
  };
  return { client, calls };
}

const TENANT = "11111111-1111-1111-1111-111111111111";
const INVOICE = "22222222-2222-2222-2222-222222222222";

Deno.test("R6-14: successful fee payment credits amount_paid by the actual amount via RPC", async () => {
  const { client, calls } = fakeClient();
  const row: FeeRow = {
    id: "pay-1",
    tenant_id: TENANT,
    amount: "150.50",
    invoice_id: INVOICE,
  };

  const credited = await creditFeeInvoice(client, row, 1);

  assert(credited, "should have credited the invoice");
  assertEquals(calls.length, 1);
  assertEquals(calls[0].fn, "credit_invoice_amount_paid");
  assertEquals(calls[0].args, {
    p_invoice_id: INVOICE,
    p_tenant_id: TENANT,
    p_amount: "150.50", // actual captured amount — NOT a forced balance:0
  });
});

Deno.test("R6-14: amount stored as a numeric string is coerced (partial installment is NOT force-closed)", async () => {
  const { client, calls } = fakeClient();
  const row: FeeRow = {
    id: "pay-2",
    tenant_id: TENANT,
    amount: "40.00", // partial installment toward a larger invoice
    invoice_id: INVOICE,
  };

  await creditFeeInvoice(client, row, 1);

  // The RPC (not this helper) decides paid vs partially_paid from total_amount;
  // the point is we pass the real 40.00, never an unconditional close.
  assertEquals(calls[0].args.p_amount, "40.00");
});

Deno.test("R6-14: refund reverses the credit with a negative amount", async () => {
  const { client, calls } = fakeClient();
  const row: FeeRow = {
    id: "pay-3",
    tenant_id: TENANT,
    amount: "99.99",
    invoice_id: INVOICE,
  };

  const reversed = await creditFeeInvoice(client, row, -1);

  assert(reversed);
  assertEquals(calls.length, 1);
  assertEquals(calls[0].args.p_amount, "-99.99");
});

Deno.test("R6-14: no-op when the fee row has no linked invoice (cannot blindly close one)", async () => {
  const { client, calls } = fakeClient();
  const row: FeeRow = {
    id: "pay-4",
    tenant_id: TENANT,
    amount: "10.00",
    invoice_id: null,
  };

  const credited = await creditFeeInvoice(client, row, 1);

  assertEquals(credited, false);
  assertEquals(calls.length, 0);
});

Deno.test("R6-14: no-op when tenant cannot be resolved (no cross-tenant credit)", async () => {
  const { client, calls } = fakeClient();
  const row: FeeRow = {
    id: "pay-5",
    tenant_id: null,
    amount: "10.00",
    invoice_id: INVOICE,
  };

  const credited = await creditFeeInvoice(client, row, 1);

  assertEquals(credited, false);
  assertEquals(calls.length, 0);
});

Deno.test("R6-14: no-op for a non-positive or non-finite amount", async () => {
  const { client, calls } = fakeClient();

  for (const amount of ["0.00", "-5.00", null, "abc"] as FeeRow["amount"][]) {
    const credited = await creditFeeInvoice(
      client,
      { id: "x", tenant_id: TENANT, amount, invoice_id: INVOICE },
      1,
    );
    assertEquals(credited, false);
  }
  assertEquals(calls.length, 0);
});
