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

import { fetchAllPaginatedRows } from "../_shared/paginated-read.ts";

export const LEGACY_TENANT_PAGE_SIZE = 100;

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

/** Reduce a value to bare digits so formatting variants (spaces, dashes, a
 * leading '+') compare equal. Used only for the legacy JSONB fallback. */
export function normalizePhone(phone: unknown): string {
  return typeof phone === "string" ? phone.replace(/\D/g, "") : "";
}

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

interface LegacyTenantRow {
  id?: string | null;
  settings?: { whatsapp?: { phone_number_id?: unknown } } | null;
}

export function fetchAllLegacyTenantRows<T>(
  loadPage: (
    from: number,
    to: number,
  ) => PromiseLike<{ data: T[] | null; error: unknown }>,
): Promise<T[]> {
  return fetchAllPaginatedRows(
    loadPage,
    LEGACY_TENANT_PAGE_SIZE,
    "WhatsApp inbound legacy-tenant scan",
  );
}

/**
 * Find the owning tenant for an inbound WhatsApp message by Meta's
 * `phone_number_id` — the opaque business-number id echoed in
 * `value.metadata.phone_number_id`.
 *
 * The authoritative source is the `whatsapp_settings` table: both the backend
 * (settings-comms.service) and the `store-integration-credentials` edge function
 * persist a tenant's `phone_number_id` there. The legacy
 * `tenants.settings.whatsapp.phone_number_id` JSONB path is consulted ONLY when
 * the canonical lookup succeeded and genuinely matched nothing.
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

  const canonical = classifyTenantRows(
    primary as TenantRowsResult,
    "whatsapp_settings",
  );
  // Only a clean, genuinely empty canonical result may fall back. An error or an
  // ambiguous mapping must NOT be answered from stale legacy JSON.
  if (canonical.disposition !== "no_match") return canonical;

  const target = normalizePhone(phoneNumberId);
  if (!target) return { disposition: "no_match" };

  let candidates: LegacyTenantRow[];
  try {
    candidates = await fetchAllLegacyTenantRows((from, to) =>
      supabase
        .from("tenants")
        .select("id, settings")
        .contains("settings", { whatsapp: {} })
        .order("id", { ascending: true })
        .range(from, to)
    );
  } catch (error) {
    return {
      disposition: "error",
      reason: `legacy tenants.settings lookup failed (${
        error instanceof Error ? error.message : "unknown error"
      })`,
    };
  }
  const matches = [
    ...new Set(
      candidates
        .filter((t) =>
          normalizePhone(t?.settings?.whatsapp?.phone_number_id) === target
        )
        .map((t) => t?.id)
        .filter((id): id is string => typeof id === "string" && id.length > 0),
    ),
  ];

  if (matches.length > 1) {
    return {
      disposition: "error",
      reason:
        `legacy tenants.settings maps this phone_number_id to ${matches.length} tenants — refusing to guess`,
    };
  }
  if (matches.length === 1) {
    return { disposition: "match", tenantId: matches[0] };
  }
  return { disposition: "no_match" };
}
