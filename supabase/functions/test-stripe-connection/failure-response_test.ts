import { assertEquals } from "https://deno.land/std@0.220.0/assert/mod.ts";
import { PlatformRoleLookupUnavailableError } from "../_shared/test-connection-auth.ts";
import { AUTHORIZATION_UNAVAILABLE_BODY } from "../_shared/platform-role-outage.ts";
import { stripeConnectionFailureResponse } from "./failure-response.ts";

Deno.test("INV-SEC-039: authorization lookup outage is 503, not a measured Stripe failure", () => {
  assertEquals(
    stripeConnectionFailureResponse(new PlatformRoleLookupUnavailableError()),
    {
      status: 503,
      body: { error: "Authorization check unavailable; please retry" },
    },
  );
  assertEquals(
    stripeConnectionFailureResponse(new PlatformRoleLookupUnavailableError())
      .body,
    AUTHORIZATION_UNAVAILABLE_BODY,
  );
});

Deno.test("a genuine Stripe request failure retains the connection-test result", () => {
  assertEquals(stripeConnectionFailureResponse(new Error("stripe down")), {
    status: 200,
    body: {
      success: false,
      configured: true,
      message: "Stripe connection failed",
      error: "Connection test failed",
    },
  });
});
