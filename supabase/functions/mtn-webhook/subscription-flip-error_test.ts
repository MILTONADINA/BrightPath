// Regression test for the R78 settlement-flip gap after the R96 atomic rewrite:
// a resolved transport error must still return false so MTN retries. PostgreSQL
// owns both the payment flip and invoice write in one transaction.
//
// Run: deno test --no-lock --no-check --allow-all supabase/functions/mtn-webhook/subscription-flip-error_test.ts
import { assertEquals } from "https://deno.land/std@0.220.0/assert/mod.ts";
import { reconcileSubscription } from "./index.ts";

const SUB = {
  id: "sub-1",
  invoice_id: "inv-1",
  amount: "5000.00",
  tenant_id: "tenant-1",
};

function makeSupabase() {
  const rpcCalls: string[] = [];
  const directWrites: string[] = [];
  const client = {
    settleMobileMoney(request: Record<string, unknown>) {
      rpcCalls.push(String(request.kind));
      return Promise.resolve({
        data: null,
        error: { message: "connection reset" },
      });
    },
    from(table: string) {
      return {
        update(_values: Record<string, unknown>) {
          directWrites.push(table);
          const chain = {
            eq() {
              return chain;
            },
            select() {
              return chain;
            },
            maybeSingle() {
              return Promise.resolve({ data: { id: SUB.id }, error: null });
            },
          };
          return chain;
        },
      };
    },
  };
  return { client, rpcCalls, directWrites };
}

Deno.test("MTN: a failed completed-flip write returns false (handler 5xx -> retry), never success over an unpersisted settlement", async () => {
  const { client, rpcCalls, directWrites } = makeSupabase();
  const ok = await reconcileSubscription(
    client,
    SUB,
    "SUCCESSFUL",
    5000,
    "UGX",
    undefined,
    "mtn-ref-1",
  );
  assertEquals(
    ok,
    "retryable",
    "a resolved { error } on the completed-flip must NOT be reported as reconciled",
  );
  assertEquals(rpcCalls, ["subscription"]);
  assertEquals(directWrites, [], "no separate payment/invoice write remains");
});
