// Regression test for R96: MTN subscription settlement must be one RPC. The
// prior two-write flow could complete the payment, fail to mark the invoice
// paid, then fail its compensating completed->pending write. A later callback
// was acknowledged by the terminal-state guard while the invoice stayed unpaid.
//
// Run:
// deno test --no-check supabase/functions/mtn-webhook/subscription-invoice-recovery_test.ts
import { assertEquals } from "https://deno.land/std@0.220.0/assert/mod.ts";
import { reconcileSubscription } from "./index.ts";

const SUB = {
  id: "sub-1",
  invoice_id: "inv-1",
  amount: 5000,
  tenant_id: "tenant-1",
};

type RpcCall = {
  functionName: string;
  args: Record<string, unknown>;
};

type UpdateCall = {
  table: string;
  values: Record<string, unknown>;
};

function makeSupabase(
  settlement: { data: unknown; error: unknown } = {
    data: "settled",
    error: null,
  },
) {
  const rpcCalls: RpcCall[] = [];
  const updateCalls: UpdateCall[] = [];
  const client = {
    rpc(functionName: string, args: Record<string, unknown>) {
      rpcCalls.push({ functionName, args });
      return Promise.resolve(settlement);
    },
    from(table: string) {
      return {
        update(values: Record<string, unknown>) {
          updateCalls.push({ table, values });
          const chain = {
            eq() {
              return chain;
            },
            select() {
              return chain;
            },
            maybeSingle() {
              return Promise.resolve({
                data: { id: SUB.id },
                error: null,
              });
            },
          };
          return chain;
        },
      };
    },
  };
  return { client, rpcCalls, updateCalls };
}

Deno.test("R96/MTN: success settles payment and invoice through exactly one RPC", async () => {
  const { client, rpcCalls, updateCalls } = makeSupabase();

  assertEquals(
    await reconcileSubscription(
      client,
      SUB,
      "SUCCESSFUL",
      5000,
      undefined,
    ),
    true,
  );
  assertEquals(rpcCalls.length, 1);
  assertEquals(
    rpcCalls[0].functionName,
    "settle_mobile_money_subscription_payment",
  );
  assertEquals(rpcCalls[0].args.p_payment_id, SUB.id);
  assertEquals(rpcCalls[0].args.p_tenant_id, SUB.tenant_id);
  assertEquals(updateCalls.length, 0, "no fallible compensating write remains");
});

Deno.test("R96/MTN: an aborted settlement is surfaced for provider retry without compensation", async () => {
  const { client, rpcCalls, updateCalls } = makeSupabase({
    data: null,
    error: { message: "invoice update aborted transaction" },
  });

  assertEquals(
    await reconcileSubscription(
      client,
      SUB,
      "SUCCESSFUL",
      5000,
      undefined,
    ),
    false,
  );
  assertEquals(rpcCalls.length, 1);
  assertEquals(updateCalls.length, 0, "PostgreSQL owns rollback atomically");
});

Deno.test("R96/MTN: a malformed zero-row RPC response is never acknowledged", async () => {
  const { client } = makeSupabase({ data: null, error: null });
  assertEquals(
    await reconcileSubscription(
      client,
      SUB,
      "SUCCESSFUL",
      5000,
      undefined,
    ),
    false,
  );
});

Deno.test("R96/MTN: a non-terminal status does not settle anything", async () => {
  const { client, rpcCalls, updateCalls } = makeSupabase();

  assertEquals(
    await reconcileSubscription(
      client,
      SUB,
      "PENDING",
      undefined,
      undefined,
    ),
    true,
  );
  assertEquals(rpcCalls.length, 0);
  assertEquals(updateCalls.length, 0);
});
