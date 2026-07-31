// Regression test for R9-23: send-sms only checked Authorization-header
// PRESENCE — never verifying the JWT — so any anon-key holder (the key is in
// every web/Flutter bundle) or any low-privilege user could POST
// {phone_number, message, tenant_id} and trigger billable SMS to any number on
// any tenant (toll-fraud / SMS-bomb). The fix routes every caller through the
// shared `authorizeSendCaller` gate and binds the log tenant to the caller's
// OWN identity (ignoring the body tenant_id for user callers).
//
// The behavioral coverage of the gate lives in
// supabase/functions/_shared/send-auth_test.ts. These static assertions lock
// in that send-sms actually WIRES the gate (they fail against the pre-fix
// header-presence-only source).
//
// Run: deno test --allow-read supabase/functions/send-sms/index_test.ts
import {
  assert,
  assertEquals,
  assertStrictEquals,
} from "https://deno.land/std@0.220.0/assert/mod.ts";
import {
  callingCodeFor,
  formatPhoneNumber,
} from "../send-whatsapp/phone-format.ts";

const SRC_URL = new URL("./index.ts", import.meta.url);
const src = await Deno.readTextFile(SRC_URL);

Deno.test("R9-23: send-sms imports + calls the authorizeSendCaller gate", () => {
  assert(
    src.includes('from "../_shared/send-auth.ts"') &&
      src.includes("authorizeSendCaller(req)"),
    "send-sms must verify the caller via authorizeSendCaller",
  );
});

Deno.test("R9-23: send-sms no longer treats header presence as auth", () => {
  // The pre-fix guard was `const authHeader = req.headers.get("Authorization"); if (!authHeader)`
  // as the ONLY check. After the fix the auth decision comes from the gate.
  assert(
    src.includes('if (auth.kind === "error")'),
    "send-sms must short-circuit on the gate's error result",
  );
});

Deno.test("R9-23: send-sms binds the log tenant to the caller, not the body", () => {
  assert(
    src.includes('auth.kind === "user" ? auth.tenantId'),
    "user callers must use their OWN tenant, never a body-supplied tenant_id",
  );
});

Deno.test("R9-23: send-sms rate-limits user callers", () => {
  assert(
    src.includes("checkRateLimit(`sms:${auth.userId}`)"),
    "user-initiated sends must be rate-limited",
  );
  assert(src.includes("status: 429"), "rate-limited callers get a 429");
});

Deno.test("national SMS numbers use the caller tenant's country instead of Kenya", () => {
  assertEquals(
    formatPhoneNumber("08031234567", callingCodeFor("NG")),
    "2348031234567",
  );
  assertStrictEquals(formatPhoneNumber("0772123456", null), null);
  assert(
    src.includes('from "../send-whatsapp/phone-format.ts"') &&
      src.includes("callingCodeFor(tenant.country_code)"),
    "send-sms must wire the tenant country into E.164 formatting",
  );
  assert(
    !src.includes('cleaned = "+254"'),
    "send-sms must not rewrite every national number into Kenya",
  );
});
