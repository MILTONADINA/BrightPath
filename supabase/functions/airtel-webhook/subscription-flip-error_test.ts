// Regression test for the R78 settlement-flip gap (Airtel twin of the MTN
// case): reconcileSubscription's pending->completed flip on
// subscription_payments destructured only { data }. supabase-js RESOLVES with
// { error } and never throws, so a failed UPDATE left `updated` null —
// indistinguishable from the benign concurrent-replay case — and the function
// fell through to `return true`: the handler answered 200 over an UNPERSISTED
// 'completed'. Airtel then stopped retrying, the row stayed 'pending' forever,
// and the linked subscription_invoices row was never marked paid (no
// reconciliation cron covers the subscription flow) — a paying tenant headed
// for wrong dunning/suspension.
//
// The fix captures { error: flipError } and returns false on it, so the
// handler 5xxes and Airtel retries. Retry is safe: nothing was persisted, the
// row is still 'pending', and the hand-off re-drives cleanly.
//
// Run: deno test --no-lock --no-check --allow-all supabase/functions/airtel-webhook/subscription-flip-error_test.ts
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

type Call = { table: string; values: Record<string, unknown> };

// Fake client: the subscription_payments completed-flip RESOLVES with
// { data: null, error } — exactly what supabase-js returns on a failed write.
function makeSupabase() {
  const calls: Call[] = [];
  const client = {
    from(table: string) {
      return {
        update(values: Record<string, unknown>) {
          calls.push({ table, values });
          const failFlip = table === "subscription_payments" &&
            values.status === "completed";
          const chain = {
            eq() {
              return chain;
            },
            select() {
              return chain;
            },
            maybeSingle() {
              return Promise.resolve(
                failFlip
                  ? { data: null, error: { message: "connection reset" } }
                  : { data: { id: SUB.id }, error: null },
              );
            },
          };
          return chain;
        },
      };
    },
  };
  return { client, calls };
}

Deno.test("Airtel: a failed completed-flip write returns false (handler 5xx -> retry), never success over an unpersisted settlement", async () => {
  const { client, calls } = makeSupabase();
  const ok = await reconcileSubscription(client, SUB, "TS", 5000, undefined);
  assertEquals(
    ok,
    false,
    "a resolved { error } on the completed-flip must NOT be reported as reconciled",
  );
  // The invoice must never be marked paid off a flip that did not land.
  assert(
    !calls.some((c) => c.table === "subscription_invoices"),
    "subscription_invoices must not be touched when the payment flip failed",
  );
});
