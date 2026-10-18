// Regression test for R16-08: send-email-ses only checked Authorization-header
// PRESENCE — never verifying the JWT — AND accepted an attacker-controlled
// `from` address. Any anon-key holder (the public anon key is embedded in every
// web/Flutter bundle) or any low-privilege user could POST
// {to, subject, htmlContent, from} and send real email through the platform's
// AWS SES account with a SPOOFED sender (phishing) to arbitrary recipients,
// burning the platform's SES reputation/quota. The R9-24 sweep hardened the
// sibling send-email/send-sms but missed this SES variant.
//
// The raw SES relay is service-role-only; ordinary user JWTs cannot supply any
// recipient, content, or sender at all.
//
// Behavioral coverage of the gate lives in
// supabase/functions/_shared/send-auth_test.ts. These static assertions lock in
// that send-email-ses WIRES the gate + pins the sender (they fail against the
// pre-fix header-presence-only source).
//
// Run: deno test --allow-read supabase/functions/send-email-ses/index_test.ts
import { assert } from "https://deno.land/std@0.220.0/assert/mod.ts";

const SRC_URL = new URL("./index.ts", import.meta.url);
const src = await Deno.readTextFile(SRC_URL);

Deno.test("R16-08: send-email-ses wires the service-only gate", () => {
  assert(
    src.includes('from "../_shared/send-auth.ts"') &&
      src.includes("authorizeServiceSendCaller(req)"),
    "send-email-ses must require the internal service caller",
  );
});

Deno.test("R16-08: send-email-ses short-circuits on the gate's error result", () => {
  assert(
    src.includes('if (auth.kind === "error")'),
    "send-email-ses must reject unauthenticated callers via the gate",
  );
});

Deno.test("R16-08: send-email-ses no longer treats header presence as the only auth", () => {
  // The pre-fix guard was `const authHeader = req.headers.get("Authorization"); if (!authHeader)`
  // used as the ONLY auth decision. After the fix the decision comes from the gate.
  assert(
    !src.includes("if (!authHeader)"),
    "the bare header-presence-only check must be gone",
  );
});

Deno.test("R16-08: provider body is evaluated only after service authorization", () => {
  const gate = src.indexOf("authorizeServiceSendCaller(req)");
  const body = src.indexOf("const body: EmailRequest");
  assert(
    gate >= 0 && body > gate,
    "provider input must be behind the service-only gate",
  );
  assert(
    src.includes("Source: fromEmail") && !src.includes("Source: body.from"),
    "the Source must still flow through the normalized sender",
  );
});

Deno.test("R16-08: no ordinary-user or per-isolate authorization fallback remains", () => {
  assert(
    !src.includes("authorizeSendCaller(req)") &&
      !src.includes("checkRateLimit("),
    "tenant JWTs must not be rescued by an in-memory limiter",
  );
});
