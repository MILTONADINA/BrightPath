import { assertEquals } from "https://deno.land/std@0.220.0/assert/mod.ts";
import { STRIPE_PROVIDER_FAILURE_BODY } from "./failure-response.ts";

Deno.test("INV-SEC-042: a failed Stripe request retains the exact connection-test result body", () => {
  assertEquals(STRIPE_PROVIDER_FAILURE_BODY, {
    success: false,
    configured: true,
    message: "Stripe connection failed",
    error: "Connection test failed",
  });
});
