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
  for (
    const conflict of [
      {
        type: "StripeInvalidRequestError",
        code: "idempotency_key_in_use",
      },
      {
        type: "StripeInvalidRequestError",
        message:
          "Keys for idempotent requests can only be used with the same parameters",
      },
      { statusCode: 400, param: "idempotency_key" },
    ]
  ) {
    assertEquals(
      isDefinitiveStripeIntentRejection(conflict),
      false,
      "a provider conflict proves the old generation may exist",
    );
  }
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
  assertEquals(source.includes("...metadata"), false);
  assertEquals(source.includes("receipt_email"), false);
  assertEquals(
    source.includes('reservation.outcome !== "reserved"'),
    true,
    "a resumed generation must survive every provider rejection",
  );
  assertEquals(source.includes("checkedStripeSubscriptionIntent("), true);
  const invalidResponse = source.slice(
    source.indexOf("if (!paymentIntent.id || !paymentIntent.client_secret)"),
    source.indexOf("// Do not retire this sentinel"),
  );
  assertEquals(
    invalidResponse.includes("retireStripeSubscriptionCollection("),
    false,
    "an ambiguous 2xx provider object must retain the exact reservation",
  );
});
