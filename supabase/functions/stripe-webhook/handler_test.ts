import { assertEquals } from "https://deno.land/std@0.220.0/assert/mod.ts";
import { handleStripeWebhook } from "./index.ts";
import type { StripeWebhookDependencies } from "./index.ts";

Deno.test("Stripe webhook rejects a missing signature before dependencies", async () => {
  const response = await handleStripeWebhook(
    new Request("https://edge.test/stripe-webhook", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: "{}",
    }),
  );

  assertEquals(response.status, 400);
  assertEquals(await response.json(), { error: "Invalid signature" });
});

Deno.test("Stripe webhook verifies through the production handler", async () => {
  const previous = {
    url: Deno.env.get("SUPABASE_URL"),
    role: Deno.env.get("SUPABASE_SERVICE_ROLE_KEY"),
    endpoint: Deno.env.get("STRIPE_WEBHOOK_SECRET"),
    api: Deno.env.get("STRIPE_SECRET_KEY"),
  };
  Deno.env.set("SUPABASE_URL", "https://supabase.test");
  Deno.env.set("SUPABASE_SERVICE_ROLE_KEY", "service-role-test");
  Deno.env.set("STRIPE_WEBHOOK_SECRET", "whsec_platform");
  Deno.env.set("STRIPE_SECRET_KEY", "sk_test_platform");

  const constructedWith: string[] = [];
  const dependencies = {
    createClient: () => ({}),
    createMobileMoneySettlementClient: () => ({}),
    createCanonicalStripeSettlementClient: () => ({}),
    createStripeClient: (secret: string) => {
      constructedWith.push(secret);
      return {
        webhooks: {
          constructEventAsync: async () => ({
            id: "evt_behavioural",
            type: "customer.created",
            livemode: false,
            data: { object: {} },
          }),
        },
      };
    },
  } as unknown as Partial<StripeWebhookDependencies>;

  try {
    const response = await handleStripeWebhook(
      new Request("https://edge.test/stripe-webhook", {
        method: "POST",
        headers: { "stripe-signature": "signed" },
        body: "{}",
      }),
      dependencies,
    );

    assertEquals(response.status, 200);
    assertEquals(await response.json(), { received: true });
    assertEquals(constructedWith, ["sk_test_platform", "sk_test_platform"]);
  } finally {
    for (
      const [name, value] of [
        ["SUPABASE_URL", previous.url],
        ["SUPABASE_SERVICE_ROLE_KEY", previous.role],
        ["STRIPE_WEBHOOK_SECRET", previous.endpoint],
        ["STRIPE_SECRET_KEY", previous.api],
      ] as const
    ) {
      if (value === undefined) Deno.env.delete(name);
      else Deno.env.set(name, value);
    }
  }
});

Deno.test("signed captured cash without an owned local target is retryable on every delivery", async () => {
  const previous = {
    url: Deno.env.get("SUPABASE_URL"),
    role: Deno.env.get("SUPABASE_SERVICE_ROLE_KEY"),
    endpoint: Deno.env.get("STRIPE_WEBHOOK_SECRET"),
    api: Deno.env.get("STRIPE_SECRET_KEY"),
  };
  Deno.env.set("SUPABASE_URL", "https://supabase.test");
  Deno.env.set("SUPABASE_SERVICE_ROLE_KEY", "service-role-test");
  Deno.env.set("STRIPE_WEBHOOK_SECRET", "whsec_platform");
  Deno.env.set("STRIPE_SECRET_KEY", "sk_test_platform");

  let inserts = 0;
  const db = {
    from(_table: string) {
      const query = {
        select(_columns: string) {
          return query;
        },
        eq(_column: string, _value: unknown) {
          return query;
        },
        maybeSingle() {
          return Promise.resolve({ data: null, error: null });
        },
        insert(_row: unknown) {
          inserts += 1;
          return Promise.resolve({ data: null, error: null });
        },
      };
      return query;
    },
  };
  const event = {
    id: "evt_unknown_capture",
    type: "payment_intent.succeeded",
    livemode: false,
    data: {
      object: {
        object: "payment_intent",
        id: "pi_unknown_capture",
        amount: 1_000,
        amount_received: 1_000,
        currency: "usd",
        livemode: false,
        metadata: {},
        cancellation_reason: null,
      },
    },
  };
  const dependencies = {
    createClient: () => db,
    createMobileMoneySettlementClient: () => ({}),
    createCanonicalStripeSettlementClient: () => ({}),
    createStripeClient: () => ({
      webhooks: { constructEventAsync: () => Promise.resolve(event) },
      refunds: { list: () => Promise.reject(new Error("unused")) },
      charges: { retrieve: () => Promise.reject(new Error("unused")) },
    }),
  } as unknown as Partial<StripeWebhookDependencies>;

  try {
    for (let delivery = 0; delivery < 2; delivery += 1) {
      const response = await handleStripeWebhook(
        new Request("https://edge.test/stripe-webhook", {
          method: "POST",
          headers: { "stripe-signature": "signed" },
          body: "{}",
        }),
        dependencies,
      );
      assertEquals(response.status, 500);
    }
    assertEquals(
      inserts,
      0,
      "an ordinary dedup row cannot quarantine unknown cash",
    );
  } finally {
    for (
      const [name, value] of [
        ["SUPABASE_URL", previous.url],
        ["SUPABASE_SERVICE_ROLE_KEY", previous.role],
        ["STRIPE_WEBHOOK_SECRET", previous.endpoint],
        ["STRIPE_SECRET_KEY", previous.api],
      ] as const
    ) {
      if (value === undefined) Deno.env.delete(name);
      else Deno.env.set(name, value);
    }
  }
});
