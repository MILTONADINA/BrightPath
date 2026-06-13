// Regression test for R9-24: send-email only checked Authorization-header
// PRESENCE — never verifying the JWT — AND accepted an attacker-controlled
// `from` address. Any anon-key holder or low-privilege user could POST
// {to, subject, html, from} and send real email through the school's
// Resend/SendGrid account with a SPOOFED sender (phishing) to arbitrary
// recipients, burning the tenant's reputation/quota.
//
// The fix routes every caller through the shared `authorizeSendCaller` gate and
// only honors a caller-supplied `from` for the trusted SERVICE-ROLE caller —
// user callers are pinned to the server-configured FROM_EMAIL.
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

Deno.test("R9-24: send-email imports + calls the authorizeSendCaller gate", () => {
  assert(
    src.includes('from "../_shared/send-auth.ts"') &&
      src.includes("authorizeSendCaller(req)"),
    "send-email must verify the caller via authorizeSendCaller",
  );
});

Deno.test("R9-24: send-email short-circuits on the gate's error result", () => {
  assert(
    src.includes('if (auth.kind === "error")'),
    "send-email must reject unauthenticated callers via the gate",
  );
});

Deno.test("R9-24: send-email only honors a caller `from` for the service caller (no sender spoofing)", () => {
  assert(
    src.includes('(auth.kind === "service" && from)'),
    "a user caller must NOT be able to choose the From address",
  );
  // The pre-fix sender derivation `from || Deno.env.get("FROM_EMAIL")` (which
  // honored ANY caller's from) must be gone.
  assert(
    !/fromEmail\s*=\s*\n?\s*from\s*\|\|/.test(src.replace(/\s+/g, " ")),
    "the unconditional caller-controlled `from || FROM_EMAIL` must be removed",
  );
});

Deno.test("R9-24: send-email rate-limits user callers", () => {
  assert(
    src.includes("checkRateLimit(`email:${auth.userId}`)"),
    "user-initiated sends must be rate-limited",
  );
  assert(src.includes("status: 429"), "rate-limited callers get a 429");
});
