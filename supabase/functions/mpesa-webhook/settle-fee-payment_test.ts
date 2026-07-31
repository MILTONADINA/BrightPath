// Regression test for R8-14: the M-Pesa student-fee webhook must credit the
// invoice EXACTLY ONCE per real payment, even when Safaricom retries or
// concurrently delivers the same STK result callback.
//
// Before the fix processCallback updated the payment with NO optimistic-lock
// filter:
//   supabase.from("payments").update({ status, ... }).eq("id", pendingPayment.id)
// and then unconditionally invoked the `amount_paid +=` increment RPC
// credit_invoice_amount_paid. Two callbacks for the same CheckoutRequestID
// could both clear the non-atomic top-level idempotency check while the row was
// still 'pending', both read the pending row, both run the unguarded UPDATE,
// and both credit — so the invoice's amount_paid was incremented TWICE for one
// real M-Pesa payment (overstated revenue, false paid/overpaid status).
//
// The fix adds the same compare-and-set the MTN/Airtel/Stripe webhooks use:
// UPDATE ... WHERE id=? AND status='pending' RETURNING id, and only credit when
// a row was actually transitioned. settleFeePayment encapsulates that claim.
//
// These cases assert settleFeePayment:
//   - claims the still-pending row and credits the VALIDATED STORED amount once;
//   - on a concurrent replay where the claim transitions NO row, issues NO
//     credit (no double-credit) — the core money-correctness invariant;
//   - never credits a non-completed status, a row with no invoice, or a row
//     with no tenant (no blind / cross-tenant credit);
//   - never trusts the callback-reported amount — credits pendingPayment.amount.
//
// Run: deno test supabase/functions/mpesa-webhook/settle-fee-payment_test.ts
import {
  assertEquals,
  assertRejects,
} from "https://deno.land/std@0.220.0/assert/mod.ts";
import {
  type FeeClaimRevertClient,
  type FeeSettlementClient,
  type PendingFeePayment,
  RetryableMpesaSettlementError,
  revertClaimedFeePayment,
  settleFeePayment,
} from "./index.ts";

type RpcCall = {
  fn: string;
  args: { p_invoice_id: string; p_tenant_id: string; p_amount: number };
};

type UpdateCall = {
  table: string;
  values: Record<string, unknown>;
  filters: Array<[string, unknown]>;
};

/**
 * Fake supabase client.
 * `claimRowExists` models the atomic UPDATE ... WHERE status='pending'
 * RETURNING id outcome: true => this invocation flipped the row (returns the
 * id); false => the row was already transitioned by a concurrent/replayed
 * callback (returns null), exactly what the real DB returns to the loser.
 */
function fakeClient(
  claimRowExists: boolean,
  claimError: unknown = null,
): { client: FeeSettlementClient; rpcCalls: RpcCall[]; updates: UpdateCall[] } {
  const rpcCalls: RpcCall[] = [];
  const updates: UpdateCall[] = [];

  const client: FeeSettlementClient = {
    from(table: string) {
      return {
        update(values: Record<string, unknown>) {
          const call: UpdateCall = { table, values, filters: [] };
          updates.push(call);
          // .eq(...).eq(...).select(...).maybeSingle() — the optimistic-lock
          // chain. Both .eq calls record their filter so the test can assert
          // WHERE id=? AND status='pending'.
          const select = (_columns: string) => ({
            // deno-lint-ignore require-await
            maybeSingle: async () => ({
              data: claimRowExists ? { id: String(call.filters[0]?.[1]) } : null,
              error: claimError,
            }),
          });
          const secondEq = (column: string, value: unknown) => {
            call.filters.push([column, value]);
            return { select };
          };
          const firstEq = (column: string, value: unknown) => {
            call.filters.push([column, value]);
            return { eq: secondEq };
          };
          return { eq: firstEq };
        },
      };
    },
    // deno-lint-ignore require-await
    async rpc(fn, args) {
      rpcCalls.push({ fn, args });
      return null;
    },
  };

  return { client, rpcCalls, updates };
}

const TENANT = "11111111-1111-1111-1111-111111111111";
const INVOICE = "22222222-2222-2222-2222-222222222222";

function pending(overrides: Partial<PendingFeePayment> = {}): PendingFeePayment {
  return {
    id: "pay-1",
    status: "pending",
    tenant_id: TENANT,
    invoice_id: INVOICE,
    amount: 150.5,
    ...overrides,
  };
}

Deno.test("R8-14: winning claim credits the invoice once by the stored amount", async () => {
  const { client, rpcCalls, updates } = fakeClient(true);

  const result = await settleFeePayment(
    client,
    pending(),
    "completed",
    "QGR7ABCXYZ",
    true,
  );

  assertEquals(result, "claimed-and-credited");
  // The UPDATE must carry the optimistic lock: WHERE id=? AND status='pending'.
  assertEquals(updates.length, 1);
  assertEquals(updates[0].filters, [
    ["id", "pay-1"],
    ["status", "pending"],
  ]);
  assertEquals(updates[0].values.status, "completed");
  assertEquals(updates[0].values.receipt_number, "QGR7ABCXYZ");
  // Exactly one credit, for the validated STORED amount.
  assertEquals(rpcCalls.length, 1);
  assertEquals(rpcCalls[0].fn, "credit_invoice_amount_paid");
  assertEquals(rpcCalls[0].args, {
    p_invoice_id: INVOICE,
    p_tenant_id: TENANT,
    p_amount: 150.5,
  });
});

Deno.test("R8-14: concurrent/replayed callback that wins NO claim does NOT double-credit", async () => {
  // Models the loser of the race: the row is already non-pending so the
  // compare-and-set UPDATE transitions zero rows.
  const { client, rpcCalls } = fakeClient(false);

  const result = await settleFeePayment(
    client,
    pending(),
    "completed",
    "QGR7ABCXYZ",
    true,
  );

  assertEquals(result, "already-processed");
  // The core invariant: NO credit RPC on the replay — amount_paid stays correct.
  assertEquals(rpcCalls.length, 0);
});

Deno.test("resolved fee claim errors request a provider retry instead of posing as a replay", async () => {
  const { client, rpcCalls } = fakeClient(false, {
    message: "database unavailable",
  });

  await assertRejects(
    () => settleFeePayment(client, pending(), "completed", "R1", true),
    RetryableMpesaSettlementError,
    "payments completed-flip failed",
  );
  assertEquals(rpcCalls.length, 0);
});

Deno.test("R8-14: two callbacks for the same payment credit the invoice exactly once", async () => {
  // First callback wins the claim (row still pending) -> credits once.
  const first = fakeClient(true);
  const r1 = await settleFeePayment(first.client, pending(), "completed", "R1", true);
  // Second callback (retry) finds the row already transitioned -> no credit.
  const second = fakeClient(false);
  const r2 = await settleFeePayment(second.client, pending(), "completed", "R1", true);

  assertEquals(r1, "claimed-and-credited");
  assertEquals(r2, "already-processed");
  // Net effect across both deliveries: exactly ONE credit RPC.
  assertEquals(first.rpcCalls.length + second.rpcCalls.length, 1);
});

Deno.test("R8-14: a failed/cancelled status claims the row but never credits", async () => {
  const { client, rpcCalls } = fakeClient(true);

  const result = await settleFeePayment(client, pending(), "failed", undefined, false);

  assertEquals(result, "claimed");
  assertEquals(rpcCalls.length, 0);
});

Deno.test("R8-14: no credit when the payment has no linked invoice", async () => {
  const { client, rpcCalls } = fakeClient(true);

  const result = await settleFeePayment(
    client,
    pending({ invoice_id: null }),
    "completed",
    "R2",
    true,
  );

  assertEquals(result, "claimed");
  assertEquals(rpcCalls.length, 0);
});

Deno.test("R8-14: no credit when the tenant cannot be resolved (no cross-tenant credit)", async () => {
  const { client, rpcCalls } = fakeClient(true);

  const result = await settleFeePayment(
    client,
    pending({ tenant_id: null }),
    "completed",
    "R3",
    true,
  );

  assertEquals(result, "claimed");
  assertEquals(rpcCalls.length, 0);
});

Deno.test("R8-14: receipt_number is omitted from the update when absent", async () => {
  const { client, updates } = fakeClient(true);

  await settleFeePayment(client, pending(), "completed", undefined, true);

  assertEquals(
    Object.prototype.hasOwnProperty.call(updates[0].values, "receipt_number"),
    false,
  );
});

Deno.test("R8-14: a numeric-string stored amount is coerced for the credit", async () => {
  const { client, rpcCalls } = fakeClient(true);

  await settleFeePayment(
    client,
    pending({ amount: "200.25" }),
    "completed",
    "R4",
    true,
  );

  assertEquals(rpcCalls[0].args.p_amount, 200.25);
});

function fakeRevertClient(error: unknown) {
  const calls: UpdateCall[] = [];
  const client: FeeClaimRevertClient = {
    from(table: string) {
      return {
        update(values: Record<string, unknown>) {
          const call: UpdateCall = { table, values, filters: [] };
          calls.push(call);
          return {
            eq(column: string, value: unknown) {
              call.filters.push([column, value]);
              return {
                eq(secondColumn: string, secondValue: unknown) {
                  call.filters.push([secondColumn, secondValue]);
                  return Promise.resolve({ error });
                },
              };
            },
          };
        },
      };
    },
  };
  return { client, calls };
}

Deno.test("failed-credit recovery reverts only its completed payment claim", async () => {
  const { client, calls } = fakeRevertClient(null);

  await revertClaimedFeePayment(client, "pay-1");

  assertEquals(calls.length, 1);
  assertEquals(calls[0].table, "payments");
  assertEquals(calls[0].values.status, "pending");
  assertEquals(typeof calls[0].values.updated_at, "string");
  assertEquals(calls[0].filters, [
    ["id", "pay-1"],
    ["status", "completed"],
  ]);
});

Deno.test("failed-credit recovery rejects a supabase-js resolved revert error", async () => {
  const { client } = fakeRevertClient({ message: "database unavailable" });

  await assertRejects(
    () => revertClaimedFeePayment(client, "pay-1"),
    Error,
    "Payment claim revert failed for pay-1",
  );
});
