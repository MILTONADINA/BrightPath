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
