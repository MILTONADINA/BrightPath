// Regression test for R16-08: send-email-ses only checked Authorization-header
// PRESENCE — never verifying the JWT — AND accepted an attacker-controlled
// `from` address. Any anon-key holder (the public anon key is embedded in every
// web/Flutter bundle) or any low-privilege user could POST
// {to, subject, htmlContent, from} and send real email through the platform's
// AWS SES account with a SPOOFED sender (phishing) to arbitrary recipients,
// burning the platform's SES reputation/quota. The R9-24 sweep hardened the
// sibling send-email/send-sms but missed this SES variant.
//
// The fix routes every caller through the shared `authorizeSendCaller` gate,
// rate-limits user callers, and only honors a caller-supplied `from` for the
// trusted SERVICE-ROLE caller — user callers are pinned to the server-configured
// FROM_EMAIL.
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

Deno.test("R16-08: send-email-ses imports + calls the authorizeSendCaller gate", () => {
  assert(
    src.includes('from "../_shared/send-auth.ts"') &&
      src.includes("authorizeSendCaller(req)"),
    "send-email-ses must verify the caller via authorizeSendCaller",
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

Deno.test("R16-08: send-email-ses only honors a caller `from` for the service caller (no sender spoofing)", () => {
  assert(
    src.includes('(auth.kind === "service" && body.from)'),
    "a user caller must NOT be able to choose the From address",
  );
  // The Source must be derived from the pinned fromEmail, never straight from
  // the request body.
  assert(
    src.includes("Source: fromEmail") && !src.includes("Source: body.from"),
    "the Source must be the pinned fromEmail, not the caller-controlled body.from",
  );
});

Deno.test("R16-08: send-email-ses rate-limits user callers", () => {
  assert(
    src.includes("checkRateLimit(`email-ses:${auth.userId}`)"),
    "user-initiated sends must be rate-limited",
  );
  assert(src.includes("status: 429"), "rate-limited callers get a 429");
});
