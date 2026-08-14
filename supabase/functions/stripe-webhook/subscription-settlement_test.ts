import {
  assertEquals,
  assertRejects,
} from "https://deno.land/std@0.220.0/assert/mod.ts";
import { reconcileStripeSubscriptionPayment } from "./index.ts";

function fakeDb(input: {
  data?: unknown;
  error?: { message: string } | null;
}) {
  const calls: Array<{ functionName: string; args: Record<string, unknown> }> =
    [];
  return {
    calls,
    db: {
      from() {
        throw new Error("settlement must not use split PostgREST writes");
      },
      rpc(functionName: string, args: Record<string, unknown>) {
        calls.push({ functionName, args });
        return Promise.resolve({
          data: Object.hasOwn(input, "data")
            ? input.data
            : { applied: true, invoice_status: "partial" },
          error: input.error ?? null,
        });
      },
    },
  };
}

Deno.test("successful capture uses one atomic invoice-coverage RPC", async () => {
  const fake = fakeDb({
    data: {
      applied: true,
      payment_status: "completed",
      invoice_status: "partial",
      completed_coverage: "700.00",
    },
  });

  assertEquals(
    await reconcileStripeSubscriptionPayment(
      fake.db,
      "pi_topup_tagged_400",
      "pending",
      "completed",
    ),
    true,
  );
  assertEquals(fake.calls, [{
    functionName: "reconcile_stripe_subscription_payment",
    args: {
      p_payment_reference: "pi_topup_tagged_400",
      p_from_status: "pending",
      p_status: "completed",
    },
  }]);
});

Deno.test("duplicate settlement is an idempotent no-op", async () => {
  const fake = fakeDb({ data: { applied: false } });
  assertEquals(
    await reconcileStripeSubscriptionPayment(
      fake.db,
      "pi_duplicate_tagged_700",
      "pending",
      "completed",
    ),
    false,
  );
});

Deno.test("failed and canceled intents use the same checked transition RPC", async () => {
  for (const status of ["failed", "cancelled"] as const) {
    const fake = fakeDb({ data: { applied: true, payment_status: status } });
    assertEquals(
      await reconcileStripeSubscriptionPayment(
        fake.db,
        `pi_${status}_tagged_431`,
        "pending",
        status,
      ),
      true,
    );
    assertEquals(fake.calls[0].args.p_status, status);
  }
});

Deno.test("resolved RPC failures and malformed results fail closed", async () => {
  await assertRejects(
    () =>
      reconcileStripeSubscriptionPayment(
        fakeDb({ error: { message: "invoice lock unavailable" } }).db,
        "pi_rpc_error",
        "pending",
        "completed",
      ),
    Error,
    "invoice lock unavailable",
  );
  await assertRejects(
    () =>
      reconcileStripeSubscriptionPayment(
        fakeDb({ data: null }).db,
        "pi_rpc_empty",
        "pending",
        "completed",
      ),
    Error,
    "returned no state",
  );
});

Deno.test("PaymentIntent cases wire through the atomic settlement helper", async () => {
  const source = await Deno.readTextFile(
    new URL("./index.ts", import.meta.url),
  );
  assertEquals(
    source.includes('db.rpc(\n    "reconcile_stripe_subscription_payment"'),
    true,
  );
  assertEquals(
    source.match(/await reconcileStripeSubscriptionPayment\(/g)?.length,
    5,
  );
});
