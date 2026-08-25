import { assertEquals } from "https://deno.land/std@0.220.0/assert/mod.ts";
import { isDefinitiveStripeIntentRejection } from "./provider-failure.ts";

Deno.test("only proved pre-creation Stripe rejections are definitive", () => {
  assertEquals(
    isDefinitiveStripeIntentRejection({ type: "StripeInvalidRequestError" }),
    true,
  );
  assertEquals(
    isDefinitiveStripeIntentRejection({ type: "invalid_request_error" }),
    true,
  );
  assertEquals(isDefinitiveStripeIntentRejection({ statusCode: 400 }), true);
  assertEquals(isDefinitiveStripeIntentRejection({ statusCode: 402 }), true);
  for (const statusCode of [408, 409, 429, 500, 503]) {
    assertEquals(
      isDefinitiveStripeIntentRejection({ statusCode }),
      false,
      String(statusCode),
    );
  }
  assertEquals(
    isDefinitiveStripeIntentRejection(new TypeError("fetch")),
    false,
  );
});

Deno.test("handler retires only deterministic amount/provider rejection branches", async () => {
  const source = await Deno.readTextFile(
    new URL("./index.ts", import.meta.url),
  );
  assertEquals(
    source.includes("isDefinitiveStripeIntentRejection(error)"),
    true,
  );
  assertEquals(source.includes('code: "PROVIDER_AMOUNT_INVALID"'), true);
  assertEquals(source.includes('code: "PROVIDER_REQUEST_REJECTED"'), true);
  assertEquals(
    source.includes(
      "Ambiguous transport/timeout/5xx errors deliberately bypass",
    ),
    true,
  );
});
