// Regression test for R38-03: send-whatsapp authenticated only via a bare
// supabase.auth.getUser(token) (which proves SOME user is logged in but does
// NOT bind a tenant) and then trusted `tenant_id` from the request BODY. The
// victim tenant's WhatsApp config + paid api_key were loaded by that body
// tenant_id and its quota charged via increment_usage — so any authenticated
// user of any tenant/role could POST {tenant_id:<victim>, to, message} and send
// WhatsApp on the victim's account (cross-tenant toll-fraud / sender-spoof).
//
// The raw provider relay is service-role-only. The trusted business operation
// must provide tenant context; ordinary user JWTs never reach this code.
//
// Run: deno test --allow-read supabase/functions/send-whatsapp/index_test.ts
import {
  assert,
  assertEquals,
} from "https://deno.land/std@0.220.0/assert/mod.ts";

const SRC_URL = new URL("./index.ts", import.meta.url);
const src = await Deno.readTextFile(SRC_URL);

Deno.test("R38-03: send-whatsapp wires the service-only gate", () => {
  assert(
    src.includes('from "../_shared/send-auth.ts"') &&
      src.includes("authorizeServiceSendCaller(req)"),
    "send-whatsapp must require the internal service caller",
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

Deno.test("R38-03: trusted service context scopes every provider operation", () => {
  assert(
    src.includes('const tenantId = body.tenant_id ?? ""'),
    "the trusted service must supply tenant context",
  );
  // The privileged reads/writes (config load, log row, usage increment) must
  // use the identity-derived tenantId, never the raw body tenant_id. The
  // increment now goes through meterAcceptedWhatsAppSends, which forwards the
  // tenant it is handed straight into p_tenant_id (usage-metering.ts).
  assert(
    src.includes('.eq("id", tenantId)') &&
      /meterAcceptedWhatsAppSends\(\s*supabase,\s*tenantId,/.test(src),
    "config load + usage metering must use the validated tenantId",
  );
  assert(
    /p_tenant_id:\s*tenantId,/.test(
      Deno.readTextFileSync(new URL("./usage-metering.ts", import.meta.url)),
    ),
    "the meter must pass its validated tenant through to the RPC",
  );
  // The body-derived destructure must no longer pull tenant_id straight into
  // the privileged code path (it now comes from `body.tenant_id` only behind
  // the service-caller branch).
  assert(
    !/const\s*\{[^}]*\btenant_id\b[^}]*\}\s*=\s*body/.test(src),
    "tenant_id must not be destructured from the body into the privileged flow",
  );
});

Deno.test("R38-03: no ordinary-user or per-isolate authorization fallback remains", () => {
  assert(
    !src.includes("authorizeSendCaller(req)") &&
      !src.includes("checkRateLimit("),
    "tenant JWTs must not be rescued by an in-memory limiter",
  );
});

Deno.test("REGRESSION: consent lookup failure is 503, never a skipped opt-out", () => {
  assert(
    src.includes("if (!consent.ok)") &&
      src.includes('error: "Unable to verify recipient consent"') &&
      /if \(!consent\.ok\)[\s\S]{0,500}status: 503/.test(src),
    "a database outage must remain retryable and must not inflate skipped opt-outs",
  );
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
  // no-op'd, so WhatsApp usage never metered. The fix routes metering through
  // usage-metering.ts, which uses the canonical atomic RPC with a
  // calendar-month period. Behavioural coverage: usage-metering_test.ts.
  assert(
    !src.includes('rpc("increment_usage"') &&
      !src.includes("p_amount:") &&
      !src.includes('p_key: "whatsapp_messages"'),
    "the broken increment_usage(p_key/p_amount) call must be removed",
  );
  assert(
    src.includes('from "./usage-metering.ts"') &&
      src.includes("meterAcceptedWhatsAppSends("),
    "usage must be metered through the accepted-sends meter",
  );
  assert(
    src.includes("const { error: usageError }") &&
      src.includes("if (usageError)"),
    "the usage RPC error must be handled, not discarded",
  );
});

Deno.test("bills for messages Meta ACCEPTED, never for recipients attempted", () => {
  // The meter used to increment by `recipients.length`, so a school was charged
  // for every send Meta rejected, every network failure, and every recipient
  // skipped before dispatch. The counter now advances only inside the
  // acceptance branch.
  assert(
    !/p_increment:\s*recipients\.length/.test(src) &&
      !/meterAcceptedWhatsAppSends\([\s\S]{0,80}recipients\.length/.test(src),
    "the usage increment must not be the attempted-recipient count",
  );

  const acceptGate = src.indexOf("if (whatsAppSendAccepted(response, result))");
  assert(
    acceptGate >= 0,
    "acceptance must be decided by the shared Meta-response predicate",
  );

  // The single `acceptedSends += 1` must sit inside the acceptance branch —
  // i.e. after the gate and before the `} else {` that handles rejections.
  const rejectionBranch = src.indexOf("// Mark as failed", acceptGate);
  const increment = src.indexOf("acceptedSends += 1", acceptGate);
  assert(
    increment > acceptGate && rejectionBranch > increment,
    "the billable counter must only advance on an accepted send",
  );
  assertEquals(
    src.split("acceptedSends += 1").length - 1,
    1,
    "exactly one site may advance the billable counter",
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
    src.includes("persistAcceptedWhatsAppMapping(supabase") &&
      src.includes('mapping !== "mapped"') &&
      src.includes("delivery tracking failed"),
    "a missing or failed real-WAMID mapping must make the response unsuccessful",
  );
});

Deno.test("accepted sends with unresolved WAMID mapping keep the replay open", () => {
  const gate = src.indexOf("if (acceptedMappingInDoubt)");
  const completion = src.indexOf("await completeDeliveryReplay(", gate);
  assert(
    gate >= 0 && completion > gate &&
      src.slice(gate, completion).includes("in_doubt: true") &&
      src.slice(gate, completion).includes("status: 503") &&
      src.slice(gate, completion).includes("return new Response"),
    "an accepted-but-unmapped WAMID must not complete its replay",
  );
});

Deno.test("REGRESSION: accepted sends with failed metering remain durably in doubt", () => {
  const usageGate = src.indexOf("if (usageError)");
  const completion = src.indexOf("await completeDeliveryReplay(", usageGate);
  assert(
    usageGate >= 0 &&
      src.slice(usageGate, completion).includes("acceptedSends > 0") &&
      src.slice(usageGate, completion).includes("status: 503") &&
      src.slice(usageGate, completion).includes("in_doubt: true") &&
      src.slice(usageGate, completion).includes("return new Response"),
    "a failed money-state write must fail before the replay marker is completed",
  );
});

Deno.test("REGRESSION: WhatsApp responses do not echo recipient phone PII", () => {
  assert(
    !/errors\.push\(`[^`]*\$\{(?:recipient|r|formattedPhone)\}/.test(src),
    "recipient phone variables must not be interpolated into returned errors",
  );
  assert(
    !/errors\.push\(`[^`]*\$\{(?:apiErrorMessage|result\.error)/.test(src),
    "raw provider errors must not be reflected to the caller",
  );
});

Deno.test("INV-SEC-044: the Graph URL is built by the encoding builder, never by raw interpolation", () => {
  assert(
    src.includes("buildWhatsAppMessagesUrl(apiVersion, phoneNumberId)"),
    "send-whatsapp must build the messages URL with buildWhatsAppMessagesUrl",
  );
  assert(
    !/graph\.facebook\.com\/\$\{[^}]*\}\/\$\{phoneNumberId\}/.test(src),
    "phoneNumberId must never be interpolated raw into the Graph path",
  );
});
