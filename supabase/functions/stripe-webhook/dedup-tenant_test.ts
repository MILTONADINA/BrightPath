import {
  assert,
  assertEquals,
  assertFalse,
  assertRejects,
  assertThrows,
} from "https://deno.land/std@0.220.0/assert/mod.ts";
import {
  assertStripeWebhookTargetProvenance,
  resolveStripeWebhookLogTenant,
  resolveStripeWebhookTarget,
} from "./dedup-tenant.ts";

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
          return Promise.resolve(
            results[table] ?? { data: null, error: null },
          );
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
  assertEquals(feeDb.calls, ["payments", "subscription_payments"]);
  const feeTargetDb = fakeDb({
    payments: { data: { tenant_id: "tenant-fee" }, error: null },
  });
  assertEquals(await resolveStripeWebhookTarget(feeTargetDb, "pi_fee"), {
    tenantId: "tenant-fee",
    domain: "fee",
  });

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
  assertEquals(subscriptionDb.calls, ["payments", "subscription_payments"]);
});

Deno.test("verified account provenance is bound to the local payment domain before every event branch", () => {
  const fee = { tenantId: "tenant-fee", domain: "fee" as const };
  const subscription = {
    tenantId: "tenant-subscription",
    domain: "subscription" as const,
  };
  for (
    const eventType of [
      "payment_intent.succeeded",
      "payment_intent.payment_failed",
      "payment_intent.canceled",
      "charge.refunded",
      "charge.refund.updated",
      "charge.dispute.created",
    ]
  ) {
    assertThrows(
      () =>
        assertStripeWebhookTargetProvenance(
          fee,
          "platform",
          null,
        ),
      Error,
      "does not own the payment domain",
      eventType,
    );
  }
  assertStripeWebhookTargetProvenance(fee, "tenant", "tenant-fee");
  assertStripeWebhookTargetProvenance(subscription, "platform", null);
  assertThrows(
    () =>
      assertStripeWebhookTargetProvenance(
        subscription,
        "tenant",
        "tenant-subscription",
      ),
    /does not own the payment domain/,
  );
});

Deno.test("cross-domain provider-reference collisions fail closed for dedup tenancy", async () => {
  for (const subscriptionTenant of ["tenant-fee", "tenant-other"]) {
    const db = fakeDb({
      payments: { data: { tenant_id: "tenant-fee" }, error: null },
      subscription_payments: {
        data: { tenant_id: subscriptionTenant },
        error: null,
      },
    });
    await assertRejects(
      () => resolveStripeWebhookLogTenant(db, "pi_cross_domain_poison"),
      Error,
      "ambiguous across financial domains",
    );
    assertEquals(db.calls, ["payments", "subscription_payments"]);
  }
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
  const resolutionAt = source.indexOf("await resolveStripeWebhookTarget(");
  const provenanceAt = source.indexOf("assertStripeWebhookTargetProvenance(");
  const switchAt = source.indexOf("switch (event.type)");
  assert(resolutionAt >= 0 && resolutionAt < switchAt);
  assert(provenanceAt > resolutionAt && provenanceAt < switchAt);
  assertFalse(
    source.includes("const { data: feePay } = await supabase"),
    "the handler must not restore the unchecked inline SELECT",
  );
});
