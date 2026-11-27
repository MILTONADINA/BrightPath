// WhatsApp inbound-routing key ownership guard.
//
// SECURITY (F1235). `whatsapp_settings.phone_number_id` is the AUTHORITATIVE
// tenant-routing key for inbound WhatsApp: whatsapp-webhook resolves the owning
// tenant solely by
//     .from("whatsapp_settings").select("tenant_id")
//       .eq("phone_number_id", phoneNumberId).eq("is_active", true)
// (its legacy `tenants.settings.whatsapp` fallback is retired, DEC-SETTINGS;
// the legacy claim check below stays as a conservative uniqueness guard).
// store-integration-credentials persisted a CLIENT-SUPPLIED phoneNumberId with
// `is_active` defaulting to true and performed no ownership check at all, and
// the table is unique on `tenant_id` only (see
// 20260620120000_integration_settings_upsert_keys_and_email.sql — no uniqueness
// on phone_number_id). So an admin of tenant B could submit tenant A's
// phone_number_id and:
//   * steal A's inbound messages (sender numbers + message bodies persisted
//     under B) while A is still represented only by the legacy JSON fallback, or
//   * create a second active claim, making the webhook's `.maybeSingle()` fail
//     and trapping A's inbound messages in a 503 redelivery loop.
//
// Two independent gates, both fail-closed:
//   1. CLAIM UNIQUENESS — the id must not already be claimed by another tenant,
//      in `whatsapp_settings` or in the legacy `tenants.settings` JSON path the
//      webhook still reads. A lookup failure is 503, never "unclaimed".
//   2. META OWNERSHIP — the submitted access token must actually be able to read
//      that phone-number node, which only the owning WhatsApp Business account's
//      token can do. This is what stops a FIRST claim on a number the caller
//      does not own (uniqueness alone cannot see that). A Meta outage is 503 and
//      nothing is written; a 4xx is a rejection.

import { fetchAllPaginatedRows } from "../_shared/paginated-read.ts";

const GRAPH_API_VERSION = "v18.0";
export const LEGACY_WHATSAPP_CLAIM_PAGE_SIZE = 100;

export type ClaimVerdict =
  | { ok: true }
  | { ok: false; error: string; status: number };

/** Reduce to bare digits — mirrors whatsapp-webhook's legacy JSON comparison. */
export function normalizePhone(phone: unknown): string {
  return typeof phone === "string" ? phone.replace(/\D/g, "") : "";
}

export function fetchAllLegacyWhatsAppClaims<T>(
  loadPage: (
    from: number,
    to: number,
  ) => PromiseLike<{ data: T[] | null; error: unknown }>,
): Promise<T[]> {
  return fetchAllPaginatedRows(
    loadPage,
    LEGACY_WHATSAPP_CLAIM_PAGE_SIZE,
    "Legacy WhatsApp tenant-claim scan",
  );
}

/**
 * Is `phoneNumberId` free for `tenantId` to claim?
 *
 * Checks the authoritative table AND the legacy JSON path the webhook falls
 * back to, because a tenant that only holds the id in JSON is exactly the
 * victim whose messages would silently land in the attacker's tenant.
 */
export async function checkPhoneNumberIdClaim(
  // deno-lint-ignore no-explicit-any
  supabase: any,
  args: { tenantId: string; phoneNumberId: string },
): Promise<ClaimVerdict> {
  const { tenantId, phoneNumberId } = args;

  const { data: rows, error } = await supabase
    .from("whatsapp_settings")
    .select("tenant_id")
    .eq("phone_number_id", phoneNumberId);
  if (error) {
    return {
      ok: false,
      error: "Unable to verify WhatsApp number ownership",
      status: 503,
    };
  }
  const foreign = ((rows ?? []) as { tenant_id: string }[]).some(
    (row) => row.tenant_id !== tenantId,
  );
  if (foreign) {
    return {
      ok: false,
      error: "This WhatsApp phone number is already registered",
      status: 409,
    };
  }

  const target = normalizePhone(phoneNumberId);
  if (!target) return { ok: true };

  let tenants: Array<{ id: string; settings: unknown }>;
  try {
    tenants = await fetchAllLegacyWhatsAppClaims((from, to) =>
      supabase
        .from("tenants")
        .select("id, settings")
        .contains("settings", { whatsapp: {} })
        .order("id", { ascending: true })
        .range(from, to)
    );
  } catch {
    return {
      ok: false,
      error: "Unable to verify WhatsApp number ownership",
      status: 503,
    };
  }
  for (const t of tenants) {
    if (t.id === tenantId) continue;
    const stored = normalizePhone(
      (t.settings as { whatsapp?: { phone_number_id?: unknown } })?.whatsapp
        ?.phone_number_id,
    );
    if (stored && stored === target) {
      return {
        ok: false,
        error: "This WhatsApp phone number is already registered",
        status: 409,
      };
    }
  }

  return { ok: true };
}

/**
 * Prove the submitted access token owns the submitted phone-number id.
 *
 * Reading the phone-number node requires a token scoped to the WhatsApp
 * Business account that owns it (the same call test-whatsapp-connection and the
 * backend's messaging test already make), so a caller cannot name a number
 * belonging to someone else.
 */
export async function verifyMetaPhoneNumberOwnership(
  args: { phoneNumberId: string; accessToken: string },
  fetchImpl: typeof fetch = fetch,
): Promise<ClaimVerdict> {
  const { phoneNumberId, accessToken } = args;
  if (!accessToken) {
    return {
      ok: false,
      error: "A WhatsApp access token is required to verify this number",
      status: 400,
    };
  }

  let response: Response;
  try {
    response = await fetchImpl(
      `https://graph.facebook.com/${GRAPH_API_VERSION}/${
        encodeURIComponent(phoneNumberId)
      }?fields=id`,
      { headers: { Authorization: `Bearer ${accessToken}` } },
    );
  } catch {
    // Provider unreachable: retryable, and nothing is written.
    return {
      ok: false,
      error: "Could not verify the WhatsApp number with Meta — try again",
      status: 503,
    };
  }

  if (response.status >= 500) {
    return {
      ok: false,
      error: "Could not verify the WhatsApp number with Meta — try again",
      status: 503,
    };
  }
  if (!response.ok) {
    return {
      ok: false,
      error: "The WhatsApp access token does not own this phone number id",
      status: 403,
    };
  }

  let payload: { id?: unknown } | null = null;
  try {
    payload = await response.json();
  } catch {
    payload = null;
  }
  if (!payload || String(payload.id ?? "") !== phoneNumberId) {
    return {
      ok: false,
      error: "The WhatsApp access token does not own this phone number id",
      status: 403,
    };
  }
  return { ok: true };
}

/**
 * Full gate applied before a WhatsApp routing key is persisted. Uniqueness is
 * checked first (cheap, and catches the hijack even for two tenants sharing one
 * Meta token) and Meta ownership second.
 */
export async function assertWhatsAppPhoneNumberClaim(
  // deno-lint-ignore no-explicit-any
  supabase: any,
  args: { tenantId: string; phoneNumberId: string; accessToken: string },
  fetchImpl: typeof fetch = fetch,
): Promise<ClaimVerdict> {
  if (!args.phoneNumberId) {
    return {
      ok: false,
      error: "A WhatsApp phone number id is required",
      status: 400,
    };
  }
  const claim = await checkPhoneNumberIdClaim(supabase, args);
  if (!claim.ok) return claim;
  return await verifyMetaPhoneNumberOwnership(args, fetchImpl);
}
