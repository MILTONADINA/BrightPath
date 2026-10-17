import { assertEquals } from "https://deno.land/std@0.220.0/assert/mod.ts";
import { resolveMpesaProviderConfig } from "./provider-config.ts";

const complete = {
  consumerKey: "consumer-key",
  consumerSecret: "consumer-secret",
  passkey: "passkey",
  shortcode: "600000",
  callbackBaseUrl: "https://example.test/callback",
  environment: "production",
};

Deno.test("M-Pesa preflight rejects every credential consumed by dispatch", () => {
  for (
    const key of [
      "consumerKey",
      "consumerSecret",
      "passkey",
      "shortcode",
      "callbackBaseUrl",
    ] as const
  ) {
    assertEquals(
      resolveMpesaProviderConfig({ ...complete, [key]: undefined }),
      { ok: false },
      `missing ${key} must fail before reservation or provider dispatch`,
    );
  }
});

Deno.test("sandbox may use the documented sandbox shortcode only", () => {
  const result = resolveMpesaProviderConfig({
    ...complete,
    environment: "sandbox",
    shortcode: undefined,
  });
  assertEquals(result.ok, true);
  if (result.ok) assertEquals(result.config.shortcode, "174379");
});
