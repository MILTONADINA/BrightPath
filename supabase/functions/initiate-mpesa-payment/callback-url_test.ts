import { assertEquals } from "https://deno.land/std@0.220.0/assert/mod.ts";
import { resolveMpesaCallbackUrl } from "./callback-url.ts";

const SUPABASE_URL = "https://project-ref.supabase.co";
const TEST_SECRET = "test-only-webhook-secret";

Deno.test("unset callback configuration never fabricates an endpoint", () => {
  assertEquals(resolveMpesaCallbackUrl(undefined, TEST_SECRET), null);
});

Deno.test("unset webhook verifier secret fails closed", () => {
  assertEquals(
    resolveMpesaCallbackUrl(
      `${SUPABASE_URL}/functions/v1/mpesa-webhook?s=${TEST_SECRET}`,
      undefined,
    ),
    null,
  );
});

Deno.test("callback secret must match the webhook verifier configuration", () => {
  assertEquals(
    resolveMpesaCallbackUrl(
      `${SUPABASE_URL}/functions/v1/mpesa-webhook?s=stale-secret`,
      TEST_SECRET,
    ),
    null,
  );
});

Deno.test("the nonexistent mpesa-callback function is rejected", () => {
  assertEquals(
    resolveMpesaCallbackUrl(
      `${SUPABASE_URL}/functions/v1/mpesa-callback?s=${TEST_SECRET}`,
      TEST_SECRET,
    ),
    null,
  );
});

Deno.test("a secretless mpesa-webhook URL is rejected", () => {
  assertEquals(
    resolveMpesaCallbackUrl(
      `${SUPABASE_URL}/functions/v1/mpesa-webhook`,
      TEST_SECRET,
    ),
    null,
  );
});

Deno.test("an insecure callback URL is rejected", () => {
  assertEquals(
    resolveMpesaCallbackUrl(
      `http://project-ref.supabase.co/functions/v1/mpesa-webhook?s=${TEST_SECRET}`,
      TEST_SECRET,
    ),
    null,
  );
});

Deno.test("a configured HTTPS mpesa-webhook URL with a query secret is preserved", () => {
  const callbackUrl =
    `${SUPABASE_URL}/functions/v1/mpesa-webhook?s=${TEST_SECRET}`;
  assertEquals(
    resolveMpesaCallbackUrl(callbackUrl, TEST_SECRET),
    callbackUrl,
  );
});

Deno.test("a configured HTTPS mpesa-webhook URL with a path secret is preserved", () => {
  const callbackUrl =
    `${SUPABASE_URL}/functions/v1/mpesa-webhook/${TEST_SECRET}`;
  assertEquals(
    resolveMpesaCallbackUrl(callbackUrl, TEST_SECRET),
    callbackUrl,
  );
});
