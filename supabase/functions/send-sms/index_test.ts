// Regression test for R9-23: send-sms only checked Authorization-header
// PRESENCE — never verifying the JWT — so any anon-key holder (the key is in
// every web/Flutter bundle) or any low-privilege user could POST
// {phone_number, message, tenant_id} and trigger billable SMS to any number on
// any tenant (toll-fraud / SMS-bomb). The raw provider relay is now
// service-role-only and requires explicit tenant context from that service.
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

Deno.test("R9-23: send-sms wires the service-only gate", () => {
  assert(
    src.includes('from "../_shared/send-auth.ts"') &&
      src.includes("authorizeServiceSendCaller(req)"),
    "send-sms must require the internal service caller",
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

Deno.test("R9-23: send-sms requires tenant context from the trusted service", () => {
  assert(
    src.includes("const tenant_id = body.tenant_id") &&
      src.includes("if (!tenant_id)"),
    "the service caller must provide tenant context",
  );
});

Deno.test("R9-23: no ordinary-user or per-isolate authorization fallback remains", () => {
  assert(
    !src.includes("authorizeSendCaller(req)") &&
      !src.includes("checkRateLimit("),
    "tenant JWTs must not be rescued by an in-memory limiter",
  );
});

Deno.test("REGRESSION: consent lookup failure is 503, never a fabricated opt-out", () => {
  assert(
    src.includes("if (!consent.ok)") &&
      src.includes('error: "Unable to verify recipient consent"') &&
      /if \(!consent\.ok\)[\s\S]{0,500}status: 503/.test(src),
    "a database outage must remain retryable and must not be labelled recipient_opted_out",
  );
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

Deno.test("REGRESSION: SMS tracking is confirmed before provider dispatch", () => {
  assert(src.includes("smsTrackingWriteConfirmed"));
  assert(
    src.includes('const trackingId = await createSmsLog("pending", provider)'),
  );
  const reservation = src.indexOf("const trackingId = await createSmsLog");
  const providerFetch = src.indexOf(
    "const response = await fetch",
    reservation,
  );
  assert(reservation >= 0 && providerFetch > reservation);
  assert(src.slice(reservation, providerFetch).includes("if (!trackingId)"));
  assert(!src.includes("Ignore logging errors"));
});

Deno.test("REGRESSION: ambiguous provider success and tracking failures stay in doubt", () => {
  assert(src.includes("if (response.ok) return trackingInDoubtResponse(req)"));
  assert(src.includes("if (response.ok && !outcome.messageId)"));
  assert(src.includes("return trackingInDoubtResponse(req)"));
  assert(src.includes("in_doubt: true"));
  assert(src.includes("status: 503"));
});
