// Regression test: the Stripe `charge.refunded` handler must reverse only the
// amount ACTUALLY refunded (Stripe's cumulative `charge.amount_refunded`), not
// the full original payment amount, and must keep crediting deltas across
// MULTIPLE partial refunds on the same charge.
//
// Before the fix, the handler reversed the full stored `row.amount` regardless
// of `charge.amount_refunded`, so a partial dashboard refund (e.g. 1,000 of a
// 5,000 fee) debited the invoice's amount_paid by the entire 5,000 — overstating
// the outstanding balance — and the row was terminally flipped to 'refunded' on
// the first event, so any FURTHER partial refunds on the same charge matched 0
// rows and were silently dropped.
//
// computeRefundReversal encapsulates the delta math; these cases lock:
//   - a partial refund reverses only the refunded portion;
//   - a SECOND partial refund reverses only its incremental delta;
//   - a full refund reverses the whole capture and reports fullyRefunded;
//   - over-reporting / float dust / non-finite inputs are clamped safely;
// plus creditFeeInvoice honours an explicit override amount for the partial path.
//
// Run: deno test supabase/functions/stripe-webhook/refund-reversal_test.ts
import {
  assert,
  assertEquals,
} from "https://deno.land/std@0.220.0/assert/mod.ts";
import {
  computeRefundReversal,
  creditFeeInvoice,
  type FeeRow,
  type InvoiceRpcClient,
} from "./index.ts";

type RpcCall = {
  fn: string;
  args: { p_invoice_id: string; p_tenant_id: string; p_amount: number };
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

Deno.test("partial refund reverses only the refunded portion, row stays open", () => {
  // 5,000 captured; operator refunds 1,000 from the Stripe dashboard.
  const { delta, newReversed, fullyRefunded } = computeRefundReversal(
    1000, // cumulative amount_refunded (major units)
    0, // nothing reversed yet
    5000, // captured
  );
  assertEquals(delta, 1000); // debit ONLY 1,000, not the full 5,000
  assertEquals(newReversed, 1000);
  assertEquals(fullyRefunded, false); // do NOT terminally flip to 'refunded'
});

Deno.test("a SECOND partial refund reverses only its incremental delta", () => {
  // After the first 1,000 refund (newReversed=1000), the operator refunds
  // another 1,500. Stripe reports the CUMULATIVE 2,500.
  const { delta, newReversed, fullyRefunded } = computeRefundReversal(
    2500, // cumulative amount_refunded
    1000, // already reversed on the prior event
    5000,
  );
  assertEquals(delta, 1500); // only the NEW 1,500, not 2,500 again
  assertEquals(newReversed, 2500);
  assertEquals(fullyRefunded, false);
});

Deno.test("a full refund reverses the remaining balance and is terminal", () => {
  // After 2,500 already reversed, the rest (2,500) is refunded -> cumulative 5,000.
  const { delta, newReversed, fullyRefunded } = computeRefundReversal(
    5000,
    2500,
    5000,
  );
  assertEquals(delta, 2500); // the remaining 2,500
  assertEquals(newReversed, 5000);
  assertEquals(fullyRefunded, true); // now safe to flip the row to 'refunded'
});

Deno.test("a single full refund (no prior partials) reverses the whole capture", () => {
  const { delta, newReversed, fullyRefunded } = computeRefundReversal(
    5000,
    0,
    5000,
  );
  assertEquals(delta, 5000);
  assertEquals(newReversed, 5000);
  assertEquals(fullyRefunded, true);
});

Deno.test("re-applying the same cumulative total yields a zero delta (no double-debit)", () => {
  // Defensive: if an event were somehow re-processed past the dedup gate, the
  // cumulative==alreadyReversed case must NOT debit again.
  const { delta, newReversed, fullyRefunded } = computeRefundReversal(
    2500,
    2500,
    5000,
  );
  assertEquals(delta, 0);
  assertEquals(newReversed, 2500);
  assertEquals(fullyRefunded, false);
});

Deno.test("cumulative refunded is clamped to the captured amount", () => {
  // Stripe should never report more than the capture, but the ledger is defended.
  const { delta, newReversed, fullyRefunded } = computeRefundReversal(
    9999,
    0,
    5000,
  );
  assertEquals(delta, 5000); // clamped to the capture
  assertEquals(newReversed, 5000);
  assertEquals(fullyRefunded, true);
});

Deno.test("float dust is rounded to currency precision", () => {
  // 33.33 refunded out of 100 captured; verify no 0.000000001 dust deltas.
  const { delta, newReversed } = computeRefundReversal(33.33, 0, 100);
  assertEquals(delta, 33.33);
  assertEquals(newReversed, 33.33);
});

Deno.test("non-finite / negative inputs are coerced to a safe no-op", () => {
  const r1 = computeRefundReversal(Number.NaN, 0, 5000);
  assertEquals(r1.delta, 0);
  const r2 = computeRefundReversal(1000, Number.NaN, 5000);
  assertEquals(r2.delta, 1000);
  const r3 = computeRefundReversal(1000, 0, 0); // no captured amount
  assertEquals(r3.delta, 0);
  assertEquals(r3.fullyRefunded, false);
  const r4 = computeRefundReversal(-50, 0, 5000); // negative refund
  assertEquals(r4.delta, 0);
});

Deno.test("fullyRefunded preserves every non-zero remainder", () => {
  const { fullyRefunded } = computeRefundReversal(4999.995, 0, 5000);
  assertEquals(fullyRefunded, false);
});

Deno.test("a reachable one-cent USD remainder is not a full refund", () => {
  // Stripe reports USD refunds as integer cents. A 9,999-cent cumulative
  // refund therefore reaches this helper as exactly 99.99 major units and must
  // leave the final cent available for a later charge.refunded event.
  const { fullyRefunded } = computeRefundReversal(99.99, 0, 100);
  assertEquals(fullyRefunded, false);
});

Deno.test("creditFeeInvoice honours an explicit override amount (partial-refund debit)", async () => {
  const { client, calls } = fakeClient();
  const row: FeeRow = {
    id: "pay-partial",
    tenant_id: TENANT,
    amount: 5000, // full captured amount
    invoice_id: INVOICE,
  };

  // The partial-refund path passes the delta (1,000), NOT the row's 5,000.
  const reversed = await creditFeeInvoice(client, row, -1, 1000);

  assert(reversed);
  assertEquals(calls.length, 1);
  assertEquals(calls[0].args.p_amount, -1000); // debit only the 1,000 refunded
});

Deno.test("creditFeeInvoice with override <= 0 is a no-op (cannot mis-debit)", async () => {
  const { client, calls } = fakeClient();
  const row: FeeRow = {
    id: "pay-zero",
    tenant_id: TENANT,
    amount: 5000,
    invoice_id: INVOICE,
  };

  const reversed = await creditFeeInvoice(client, row, -1, 0);

  assertEquals(reversed, false);
  assertEquals(calls.length, 0);
});

Deno.test("creditFeeInvoice without an override still uses the full row amount", async () => {
  const { client, calls } = fakeClient();
  const row: FeeRow = {
    id: "pay-full",
    tenant_id: TENANT,
    amount: 250,
    invoice_id: INVOICE,
  };

  // Success path / full-refund default: no override -> full amount.
  const credited = await creditFeeInvoice(client, row, 1);

  assert(credited);
  assertEquals(calls[0].args.p_amount, 250);
});
