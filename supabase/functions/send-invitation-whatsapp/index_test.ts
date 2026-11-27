// Regression tests for the send-invitation-whatsapp hardening (cross-tenant
// IDOR + un-hardened send-* sibling). The pre-fix code:
//   1. gated only on `if (!authHeader) 401` (header PRESENCE — the anon key
//      ships in every client bundle, so this is NOT authentication), and
//   2. did a SERVICE-ROLE update on `user_invitations` scoped only
//      `.eq("id", invitation_id)` with a BODY-supplied tenant_id, so a caller
//      could flip the delivery-tracking metadata on another tenant's row.
//
// The arbitrary-content relay is service-role-only and scopes the invitation
// update by BOTH id AND the service-supplied tenant_id.
// Behavioral coverage of the gate itself lives in
// supabase/functions/_shared/send-auth_test.ts; the static assertions below
// lock in that this function WIRES the gate and the tenant-scoped write (they
// fail against the pre-fix source).
//
// Run: deno test --allow-read supabase/functions/send-invitation-whatsapp/index_test.ts
import {
  assert,
  assertFalse,
} from "https://deno.land/std@0.220.0/assert/mod.ts";

const SRC_URL = new URL("./index.ts", import.meta.url);
const src = await Deno.readTextFile(SRC_URL);

Deno.test("imports + calls the service-only gate", () => {
  assert(
    src.includes('from "../_shared/send-auth.ts"') &&
      src.includes("authorizeServiceSendCaller(req)"),
    "send-invitation-whatsapp must require the internal service caller",
  );
});

Deno.test("short-circuits on the gate's error result (401 anon/missing)", () => {
  assert(
    src.includes('if (auth.kind === "error")') &&
      src.includes("auth.status"),
    "must reject unauthenticated/anon callers via the gate, returning its status",
  );
  // The pre-fix bare header-presence check must be gone — it was the only auth
  // before the fix and is what let any anon-key holder through.
  assertFalse(
    src.includes("if (!authHeader)"),
    "the header-presence-only check must be replaced by the gate",
  );
});

Deno.test("requires tenant context from the trusted service caller", () => {
  assert(
    src.includes("const resolvedTenantId = bodyTenantId") &&
      src.includes("!resolvedTenantId"),
    "the trusted caller must provide tenant context",
  );
});

Deno.test("scopes the user_invitations update by BOTH id AND tenant_id", () => {
  // Locate the update block and assert both filters are present.
  assert(
    src.includes('.from("user_invitations")'),
    "the function updates user_invitations",
  );
  assert(
    src.includes('.eq("id", invitation_id)') &&
      src.includes('.eq("tenant_id", resolvedTenantId)'),
    "the service-role update must be scoped by id AND the resolved tenant_id",
  );
});

Deno.test("persists delivery tracking into metadata jsonb, not phantom columns", () => {
  // whatsapp_sent / whatsapp_sent_at / whatsapp_message_id are NOT real columns
  // on user_invitations — writing them top-level was a permanent no-op. The fix
  // read-merges them into the existing `metadata` jsonb column.
  assert(
    src.includes('.select("metadata")'),
    "must read the existing metadata before merging (read-merge-write)",
  );
  assert(
    src.includes("metadata: mergedMetadata"),
    "the tracking write must target the metadata jsonb column",
  );
  assert(
    src.includes("whatsapp_sent: true") &&
      src.includes("whatsapp_message_id: whatsappResult.message_ids?.[0]"),
    "the merged metadata carries the WhatsApp delivery flags",
  );
});

Deno.test("REGRESSION: tracking SELECT/write failures prevent a false 200", () => {
  assert(
    src.includes("data: inviteRow, error: readError") &&
      src.includes("if (readError || !inviteRow)") &&
      src.includes("data: updatedInvite, error: updateError") &&
      src.includes("if (updateError || !updatedInvite)"),
    "supabase-js resolved errors and zero-row writes must fail invitation tracking",
  );
  assert(
    src.indexOf("data: inviteRow, error: readError") <
      src.indexOf('functions.invoke("send-whatsapp"'),
    "the tracking row must be proven before provider dispatch",
  );
});
