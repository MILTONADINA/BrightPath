// Regression test for R75: the subscription hand-off marked
// `subscription_payments` completed and then wrote `subscription_invoices`
// status='paid' WITHOUT checking the result. supabase-js RESOLVES with
// { error } instead of throwing, and `subscription_invoices` has NO
// reconciliation cron (only the four payment webhooks touch it), so a transient
// failure on that write left a tenant who had genuinely paid showing an unpaid
// invoice forever -> wrong dunning / suspension of a paying customer.
//
// The fix checks the invoice write and, on failure, REVERTS the
// subscription_payments flip back to 'pending' and returns false so the handler
// answers 5xx — Airtel then retries and the top-of-handler idempotency guard
// (which looks for status='pending') lets the whole hand-off re-drive.
//
// These cases lock:
//   - happy path: invoice flipped to paid, no revert, returns true;
//   - invoice write fails: payments row reverted to 'pending', returns false;
//   - the revert is guarded by status='completed' (only undoes THIS invocation);
//   - a non-terminal status neither flips nor reverts anything.
//
// Run: deno test --no-check supabase/functions/airtel-webhook/subscription-invoice-recovery_test.ts
import {
  assert,
  assertEquals,
} from "https://deno.land/std@0.220.0/assert/mod.ts";
import { reconcileSubscription } from "./index.ts";

const SUB = {
  id: "sub-1",
  invoice_id: "inv-1",
  amount: 5000,
  tenant_id: "tenant-1",
};

type Call = {
  table: string;
  values: Record<string, unknown>;
  filters: Array<[string, unknown]>;
};

/**
 * Minimal supabase-js double: records every .from(t).update(v).eq(..) chain and
 * lets a test force an { error } on the subscription_invoices write.
 */
function makeSupabase(opts: { invoiceError?: { message: string } } = {}) {
  const calls: Call[] = [];
  const client = {
    from(table: string) {
      return {
        update(values: Record<string, unknown>) {
          const call: Call = { table, values, filters: [] };
          calls.push(call);
          const chain = {
            eq(col: string, val: unknown) {
              call.filters.push([col, val]);
              return chain;
            },
            select() {
              return chain;
            },
            maybeSingle() {
              // The optimistic-lock flip reports one transitioned row.
              return Promise.resolve({ data: { id: SUB.id }, error: null });
            },
            // Awaiting the chain without .select() resolves the write result.
            then(
              resolve: (v: { data: unknown; error: unknown }) => unknown,
            ) {
              const error = table === "subscription_invoices"
                ? (opts.invoiceError ?? null)
                : null;
              return Promise.resolve(resolve({ data: null, error }));
            },
          };
          return chain;
        },
      };
    },
  };
  return { client, calls };
}

const find = (calls: Call[], table: string) =>
  calls.filter((c) => c.table === table);

Deno.test("R75: success path flips the invoice to paid and does not revert", async () => {
  const { client, calls } = makeSupabase();

  const ok = await reconcileSubscription(client, SUB, "TS", 5000, undefined);

  assertEquals(ok, true, "a clean hand-off must report success");
  const invoiceWrites = find(calls, "subscription_invoices");
  assertEquals(invoiceWrites.length, 1);
  assertEquals(invoiceWrites[0].values.status, "paid");

  // Exactly one subscription_payments write (the completed flip) — no revert.
  const paymentWrites = find(calls, "subscription_payments");
  assertEquals(paymentWrites.length, 1);
  assertEquals(paymentWrites[0].values.status, "completed");
});

Deno.test("R75: a failed invoice write reverts the payment flip and reports failure", async () => {
  const { client, calls } = makeSupabase({
    invoiceError: { message: "deadlock detected" },
  });

  const ok = await reconcileSubscription(client, SUB, "TS", 5000, undefined);

  assertEquals(
    ok,
    false,
    "a failed invoice write must be surfaced so the handler 5xxs and Airtel retries",
  );

  const paymentWrites = find(calls, "subscription_payments");
  assertEquals(
    paymentWrites.length,
    2,
    "expected the completed flip plus the compensating revert",
  );
  const revert = paymentWrites[1];
  assertEquals(
    revert.values.status,
    "pending",
    "the payment must go back to 'pending' so the retry re-drives the hand-off",
  );
  // The revert must only undo THIS invocation's transition.
  assert(
    revert.filters.some(([c, v]) => c === "status" && v === "completed"),
    "revert must be guarded by status='completed'",
  );
  assert(
    revert.filters.some(([c, v]) => c === "id" && v === SUB.id),
    "revert must target the same payment row",
  );
});

Deno.test("R75: a non-terminal status neither settles nor reverts", async () => {
  const { client, calls } = makeSupabase();

  // 'TA' = ambiguous/re-query: the row must stay pending for a later real 'TS'.
  const ok = await reconcileSubscription(client, SUB, "TA", undefined, undefined);

  assertEquals(ok, true);
  assertEquals(find(calls, "subscription_invoices").length, 0);
  assertEquals(find(calls, "subscription_payments").length, 0);
});
