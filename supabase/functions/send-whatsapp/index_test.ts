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
    src.includes('auth.kind === "user" ? auth.tenantId'),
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
