import {
  assert,
  assertEquals,
  assertFalse,
  assertRejects,
} from "https://deno.land/std@0.220.0/assert/mod.ts";
import { resolveStripeWebhookLogTenant } from "./dedup-tenant.ts";

type QueryResult = { data: unknown; error: unknown };

function fakeDb(results: Record<string, QueryResult>) {
  const calls: string[] = [];
  return {
    calls,
    from(table: string) {
      calls.push(table);
      const builder = {
        select(_columns: string) {
          return builder;
        },
        eq(_column: string, _value: unknown) {
          return builder;
        },
        maybeSingle() {
          return Promise.resolve(results[table]);
        },
      };
      return builder;
    },
  };
}

Deno.test("REGRESSION: a failed fee tenant SELECT is retryable, not an empty result", async () => {
  const db = fakeDb({
    payments: { data: null, error: { message: "database unavailable" } },
  });

  await assertRejects(
    () => resolveStripeWebhookLogTenant(db, "pi_123"),
    Error,
    "payments Stripe dedup lookup failed",
  );
  assertEquals(db.calls, ["payments"]);
});

Deno.test("REGRESSION: a failed subscription fallback SELECT is not acknowledged", async () => {
  const db = fakeDb({
    payments: { data: null, error: null },
    subscription_payments: {
      data: null,
      error: { message: "connection reset" },
    },
  });

  await assertRejects(
    () => resolveStripeWebhookLogTenant(db, "pi_sub"),
    Error,
    "subscription_payments Stripe dedup lookup failed",
  );
  assertEquals(db.calls, ["payments", "subscription_payments"]);
});

Deno.test("fee and subscription tenants resolve without cross-domain fallback", async () => {
  const feeDb = fakeDb({
    payments: { data: { tenant_id: "tenant-fee" }, error: null },
  });
  assertEquals(
    await resolveStripeWebhookLogTenant(feeDb, "pi_fee"),
    "tenant-fee",
  );
  assertEquals(feeDb.calls, ["payments"]);

  const subscriptionDb = fakeDb({
    payments: { data: null, error: null },
    subscription_payments: {
      data: { tenant_id: "tenant-sub" },
      error: null,
    },
  });
  assertEquals(
    await resolveStripeWebhookLogTenant(subscriptionDb, "pi_sub"),
    "tenant-sub",
  );
});

Deno.test("a genuinely absent payment remains a clean no-match", async () => {
  const db = fakeDb({
    payments: { data: null, error: null },
    subscription_payments: { data: null, error: null },
  });
  assertEquals(await resolveStripeWebhookLogTenant(db, "pi_missing"), null);
});

Deno.test("REGRESSION: Stripe handler wires checked tenant resolution before effects", async () => {
  const source = await Deno.readTextFile(
    new URL("./index.ts", import.meta.url),
  );
  const resolutionAt = source.indexOf("await resolveStripeWebhookLogTenant(");
  const switchAt = source.indexOf("switch (event.type)");
  assert(resolutionAt >= 0 && resolutionAt < switchAt);
  assertFalse(
    source.includes("const { data: feePay } = await supabase"),
    "the handler must not restore the unchecked inline SELECT",
  );
});
