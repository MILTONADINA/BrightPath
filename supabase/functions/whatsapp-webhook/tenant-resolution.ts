// Inbound-tenant resolution for the WhatsApp webhook.
//
// BUG (root cause, R-edge HIGH): the previous resolver read the canonical
// `whatsapp_settings` row and then branched on the DATA alone:
//
//     const primary = await supabase.from("whatsapp_settings")…maybeSingle();
//     if (primary.data?.tenant_id) return primary.data.tenant_id;   // <- error ignored
//
// supabase-js resolves with `{ error }` and never throws, so ANY failure of that
// query (a transient read error, or `maybeSingle()` refusing a duplicate
// `phone_number_id` — there is NO unique index on that column, only
// `whatsapp_settings_tenant_id_key`) left `data` null and silently fell through
// to the legacy `tenants.settings.whatsapp.phone_number_id` JSONB scan. A stale
// legacy record then won: the sender's phone number and the private message body
// were inserted under the WRONG tenant and Meta was acked with 200, so the
// rightful tenant lost the message and another tenant received its data.
//
// This module makes the resolution a three-way disposition so an outage can
// never masquerade as a legitimate match:
//   match     -> exactly one tenant owns this business number
//   no_match  -> no tenant owns it (fail closed; caller signals retry)
//   error     -> the lookup failed OR is ambiguous (fail closed, never guess)
// Ambiguity is treated as an error rather than "first row wins": two tenants
// claiming one `phone_number_id` is an operator problem, and picking one at
// random is exactly the cross-tenant misdelivery above.

//
// DEC-SETTINGS (decided 2026-11-18): the legacy
// `tenants.settings.whatsapp.phone_number_id` read fallback is RETIRED. Inbound
// messages route only from the validated `whatsapp_settings` configuration (the
// row the claim-guarded writers persist after the uniqueness and Meta-ownership
// checks). A number that only a legacy JSON blob mentions is `no_match`: an
// unvalidated, operator-editable JSON field must never decide which tenant
// receives a private message.

export interface TenantLookupError {
  code?: string;
  message?: string;
}

export interface TenantRowsResult {
  data:
    | Array<{ tenant_id?: string | null }>
    | { tenant_id?: string | null }
    | null;
  error: TenantLookupError | null;
}

export type TenantResolution =
  | { disposition: "match"; tenantId: string }
  | { disposition: "no_match" }
  | { disposition: "error"; reason: string };

function describe(error: TenantLookupError | null): string {
  if (!error) return "unknown error";
  return `${error.code ?? "no-code"}: ${error.message ?? "no message"}`;
}

/**
 * Classify the canonical `whatsapp_settings` lookup. A non-null `error` is NEVER
 * a "no tenant" answer, and more than one distinct owning tenant is refused
 * instead of arbitrarily resolved.
 */
export function classifyTenantRows(
  result: TenantRowsResult,
  source: string,
): TenantResolution {
  if (result.error) {
    return {
      disposition: "error",
      reason: `${source} lookup failed (${describe(result.error)})`,
    };
  }
  const rows = result.data == null
    ? []
    : Array.isArray(result.data)
    ? result.data
    : [result.data];
  const tenantIds = [
    ...new Set(
      rows
        .map((row) => row?.tenant_id)
        .filter((id): id is string => typeof id === "string" && id.length > 0),
    ),
  ];
  if (tenantIds.length > 1) {
    return {
      disposition: "error",
      reason:
        `${source} maps this phone_number_id to ${tenantIds.length} tenants — refusing to guess`,
    };
  }
  if (tenantIds.length === 1) {
    return { disposition: "match", tenantId: tenantIds[0] };
  }
  return { disposition: "no_match" };
}

/** Minimal structural view of the PostgREST builder this resolver uses. */
export interface TenantQueryClient {
  from(table: string): {
    // deno-lint-ignore no-explicit-any
    select(columns: string): any;
  };
}

/**
 * Find the owning tenant for an inbound WhatsApp message by Meta's
 * `phone_number_id` — the opaque business-number id echoed in
 * `value.metadata.phone_number_id`.
 *
 * The only source is the validated `whatsapp_settings` configuration: both
 * the backend (settings-comms.service) and the `store-integration-credentials`
 * edge function persist a tenant's `phone_number_id` there behind the claim
 * guards. There is no legacy fallback (DEC-SETTINGS).
 */
export async function resolveInboundTenant(
  supabase: TenantQueryClient,
  phoneNumberId: string,
): Promise<TenantResolution> {
  if (!phoneNumberId) return { disposition: "no_match" };

  // Primary: the table both sides actually write. `limit(2)` (instead of
  // maybeSingle) lets a duplicate mapping be reported as ambiguous rather than
  // arriving as an opaque PGRST116 error.
  const primary = await supabase
    .from("whatsapp_settings")
    .select("tenant_id")
    .eq("phone_number_id", phoneNumberId)
    .eq("is_active", true)
    .limit(2);

  return classifyTenantRows(
    primary as TenantRowsResult,
    "whatsapp_settings",
  );
}
