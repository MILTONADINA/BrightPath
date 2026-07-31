// Regression test for R38-03: send-whatsapp authenticated only via a bare
// supabase.auth.getUser(token) (which proves SOME user is logged in but does
// NOT bind a tenant) and then trusted `tenant_id` from the request BODY. The
// victim tenant's WhatsApp config + paid api_key were loaded by that body
// tenant_id and its quota charged via increment_usage — so any authenticated
// user of any tenant/role could POST {tenant_id:<victim>, to, message} and send
// WhatsApp on the victim's account (cross-tenant toll-fraud / sender-spoof).
//
// The fix routes every caller through the shared `authorizeSendCaller` gate and
// binds the tenant to the caller's OWN identity (ignoring the body tenant_id for
// user callers), with a per-user rate limit. Behavioral coverage of the gate
// lives in supabase/functions/_shared/send-auth_test.ts. These static assertions
// lock in that send-whatsapp WIRES the gate + derives the tenant from identity
// (they fail against the pre-fix bare-getUser / body-tenant_id source).
//
// Run: deno test --allow-read supabase/functions/send-whatsapp/index_test.ts
import { assert } from "https://deno.land/std@0.220.0/assert/mod.ts";

const SRC_URL = new URL("./index.ts", import.meta.url);
const src = await Deno.readTextFile(SRC_URL);

Deno.test("R38-03: send-whatsapp imports + calls the authorizeSendCaller gate", () => {
  assert(
    src.includes('from "../_shared/send-auth.ts"') &&
      src.includes("authorizeSendCaller(req)"),
    "send-whatsapp must verify the caller via authorizeSendCaller",
  );
});

Deno.test("R38-03: send-whatsapp short-circuits on the gate's error result", () => {
  assert(
    src.includes('if (auth.kind === "error")'),
    "send-whatsapp must reject unauthenticated/anon callers via the gate",
  );
});

Deno.test("R38-03: send-whatsapp no longer authenticates via a bare getUser(token)", () => {
  // The pre-fix flow was `supabase.auth.getUser(token)` as the ONLY identity
  // check, after which the BODY tenant_id was trusted. After the fix the auth
  // decision (and the tenant) come from the gate.
  assert(
    !src.includes("supabase.auth.getUser(token)"),
    "the bare getUser(token) auth block must be removed in favor of the gate",
  );
});

Deno.test("R38-03: send-whatsapp binds the tenant to the caller, not the body", () => {
  // For a user caller the tenant MUST be the caller's own tenant; the body
  // tenant_id is honored only for the trusted service caller.
  assert(
    /auth\.kind === "user"\s*\?\s*auth\.tenantId/.test(src),
    "user callers must use their OWN tenant, never a body-supplied tenant_id",
  );
  // The privileged reads/writes (config load, log row, usage increment) must
  // use the identity-derived tenantId, never the raw body tenant_id.
  assert(
    src.includes('.eq("id", tenantId)') &&
      src.includes("p_tenant_id: tenantId"),
    "config load + increment_usage must use the identity-derived tenantId",
  );
  // The body-derived destructure must no longer pull tenant_id straight into
  // the privileged code path (it now comes from `body.tenant_id` only behind
  // the service-caller branch).
  assert(
    !/const\s*\{[^}]*\btenant_id\b[^}]*\}\s*=\s*body/.test(src),
    "tenant_id must not be destructured from the body into the privileged flow",
  );
});

Deno.test("R38-03: send-whatsapp rate-limits user callers", () => {
  assert(
    src.includes("checkRateLimit(`whatsapp:${auth.userId}`)"),
    "user-initiated sends must be rate-limited",
  );
  assert(src.includes("status: 429"), "rate-limited callers get a 429");
});

Deno.test("surfaces a `simulation` flag in the response so consumers can report sim mode", () => {
  // send-invitation-whatsapp reads `whatsappResult?.simulation`; before the fix
  // send-whatsapp never emitted it, so the sim-mode branch was dead. The flag is
  // derived from the absence of WhatsApp credentials and returned in the body.
  assert(
    src.includes("const simulation = !(apiKey && phoneNumberId)"),
    "simulation must be derived from missing WhatsApp credentials",
  );
  assert(
    /simulation\?: boolean/.test(src),
    "WhatsAppResponse must declare an optional simulation flag",
  );
  assert(
    /const response: WhatsAppResponse = \{[\s\S]*\bsimulation,[\s\S]*\};/.test(
      src,
    ),
    "the response object must include the simulation flag",
  );
});

Deno.test("resolves the country code from the tenant, never a hardcoded Kenya default", () => {
  // Pre-fix, formatPhoneNumber lived here and prepended "254" to anything that
  // did not already look Kenyan. Behavioral coverage is in phone-format_test.ts;
  // these assertions lock in that index.ts WIRES the tenant-derived code.
  assert(
    !/Assume Kenya|default to Kenya \+254/.test(src) &&
      !/cleaned = "254"/.test(src),
    "the hardcoded +254 defaulting must be gone from send-whatsapp",
  );
  assert(
    src.includes('from "./phone-format.ts"') &&
      src.includes("callingCodeFor(tenant.country_code)"),
    "the default calling code must come from tenants.country_code",
  );
  assert(
    src.includes('.select("settings, name, country_code")'),
    "the tenant config load must fetch country_code",
  );
  // Unresolvable numbers are reported and skipped, never dispatched to a guess.
  assert(
    src.includes("unable to resolve country code"),
    "recipients whose country cannot be resolved must be skipped with an error",
  );
});

Deno.test("meters via the canonical increment_usage_counter RPC, not the nonexistent increment_usage", () => {
  // The nonexistent `increment_usage` RPC (with p_key/p_amount) silently
  // no-op'd, so WhatsApp usage never metered. The fix uses the canonical
  // atomic RPC with calendar-month period + p_increment: recipients.length.
  assert(
    !src.includes('rpc("increment_usage"') &&
      !src.includes("p_amount:") &&
      !src.includes('p_key: "whatsapp_messages"'),
    "the broken increment_usage(p_key/p_amount) call must be removed",
  );
  assert(
    src.includes('rpc(\n      "increment_usage_counter"') ||
      src.includes('rpc("increment_usage_counter"'),
    "usage must be metered via increment_usage_counter",
  );
  assert(
    src.includes('p_counter_key: "whatsapp_messages"') &&
      src.includes("p_increment: recipients.length") &&
      src.includes("p_period_start: periodStart.toISOString()"),
    "the RPC must pass the counter key, per-send increment, and period bounds",
  );
  assert(
    src.includes("const { error: usageError }") &&
      src.includes("if (usageError)"),
    "the usage RPC error must be handled, not discarded",
  );
});

Deno.test("R97-34: confirmed tracking writes gate provider dispatch and success", () => {
  assert(
    src.includes('from "./delivery-write-result.ts"'),
    "send-whatsapp must use the checked tracking-write seam",
  );

  const insertGate = src.indexOf(
    "if (!deliveryLogWriteConfirmed({ data: deliveryLog, error: logError }))",
  );
  const providerFetch = src.indexOf("const response = await fetch");
  assert(
    insertGate >= 0 && providerFetch > insertGate &&
      src.slice(insertGate, providerFetch).includes("continue;"),
    "a failed initial log write must stop before the provider fetch",
  );

  assert(
    src.includes("if (!deliveryLogWriteConfirmed(mappingWrite))") &&
      src.includes("delivery tracking failed"),
    "a missing or failed real-WAMID mapping must make the response unsuccessful",
  );
});
