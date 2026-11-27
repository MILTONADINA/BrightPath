// Regression test for R9-24: send-email only checked Authorization-header
// PRESENCE — never verifying the JWT — AND accepted an attacker-controlled
// `from` address. Any anon-key holder or low-privilege user could POST
// {to, subject, html, from} and send real email through the school's
// Resend/SendGrid account with a SPOOFED sender (phishing) to arbitrary
// recipients, burning the tenant's reputation/quota.
//
// The raw provider relay is service-role-only. User workflows must go through
// a business operation that binds recipients and content.
//
// Behavioral coverage of the gate lives in
// supabase/functions/_shared/send-auth_test.ts. These static assertions lock in
// that send-email WIRES the gate + pins the sender (they fail against the
// pre-fix source).
//
// Run: deno test --allow-read supabase/functions/send-email/index_test.ts
import { assert } from "https://deno.land/std@0.220.0/assert/mod.ts";

const SRC_URL = new URL("./index.ts", import.meta.url);
const src = await Deno.readTextFile(SRC_URL);

Deno.test("R9-24: send-email wires the service-only gate", () => {
  assert(
    src.includes('from "../_shared/send-auth.ts"') &&
      src.includes("authorizeServiceSendCaller(req)"),
    "send-email must require the internal service caller",
  );
});

Deno.test("R9-24: send-email short-circuits on the gate's error result", () => {
  assert(
    src.includes('if (auth.kind === "error")'),
    "send-email must reject unauthenticated callers via the gate",
  );
});

Deno.test("R9-24: user-JWT and in-memory-limit paths are absent", () => {
  assert(
    !src.includes("authorizeSendCaller(req)"),
    "ordinary tenant JWTs must not reach the provider relay",
  );
  assert(
    !src.includes("checkRateLimit("),
    "a per-isolate limit must not stand in for authorization",
  );
});

Deno.test("R9-24: sender override is evaluated only after service authorization", () => {
  const gate = src.indexOf("authorizeServiceSendCaller(req)");
  const sender = src.indexOf("const fromEmail");
  assert(
    gate >= 0 && sender > gate,
    "provider input must be parsed only behind the service gate",
  );
});
