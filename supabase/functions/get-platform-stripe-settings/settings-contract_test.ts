import { assertEquals } from "https://deno.land/std@0.220.0/assert/mod.ts";
import {
  platformAdminLookupDecision,
  resolveStripeClientSettings,
} from "./settings-contract.ts";

Deno.test("role outage is unavailable while a genuine zero count is denied", () => {
  assertEquals(
    platformAdminLookupDecision(null, { code: "08006" }),
    "unavailable",
  );
  assertEquals(platformAdminLookupDecision(null, null), "unavailable");
  assertEquals(platformAdminLookupDecision(0, null), "denied");
  assertEquals(platformAdminLookupDecision(1, null), "authorized");
});

Deno.test("Stripe settings never fabricate or mix required key pairs", () => {
  assertEquals(resolveStripeClientSettings({}), {
    kind: "ready",
    settings: { publishable_key: "", currency: "usd", enabled: false },
  });
  for (
    const env of [
      { STRIPE_SECRET_KEY: "sk_live_secret" },
      { STRIPE_PUBLISHABLE_KEY: "pk_test_public" },
      {
        STRIPE_SECRET_KEY: "sk_live_secret",
        STRIPE_PUBLISHABLE_KEY: "pk_test_public",
      },
    ]
  ) {
    assertEquals(resolveStripeClientSettings(env).kind, "invalid");
  }
  assertEquals(
    resolveStripeClientSettings({
      STRIPE_SECRET_KEY: "sk_live_secret",
      STRIPE_PUBLISHABLE_KEY: "pk_live_public",
    }),
    {
      kind: "ready",
      settings: {
        publishable_key: "pk_live_public",
        currency: "usd",
        enabled: true,
      },
    },
  );
});
