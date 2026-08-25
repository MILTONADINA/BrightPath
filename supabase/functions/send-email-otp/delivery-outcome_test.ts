import { assertEquals } from "https://deno.land/std@0.220.0/assert/mod.ts";
import { classifyOtpDelivery } from "./delivery-outcome.ts";

Deno.test("OTP delivery preserves credentials for post-provider replay failures", async () => {
  const postProviderFailure = {
    context: new Response("completion failed", { status: 503 }),
  };
  assertEquals(
    await classifyOtpDelivery(null, postProviderFailure),
    "in_doubt",
  );
  assertEquals(
    await classifyOtpDelivery({ in_doubt: true }, null),
    "in_doubt",
  );
});

Deno.test("OTP delivery deletes only after proved pre-delivery rejection", async () => {
  assertEquals(
    await classifyOtpDelivery(null, {
      context: new Response("provider rejected", { status: 502 }),
    }),
    "definite_failure",
  );
  assertEquals(
    await classifyOtpDelivery({ success: true }, null),
    "delivered",
  );
  assertEquals(
    await classifyOtpDelivery({ success: true, simulation: true }, null),
    "definite_failure",
  );
});
