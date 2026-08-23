/**
 * WhatsApp usage metering.
 *
 * A tenant must be billed for messages the provider ACCEPTED, never for the
 * recipients we attempted. The old meter incremented by `recipients.length`,
 * so a school was charged for sends that Meta rejected (invalid/unregistered
 * number, template not approved, out-of-window), for sends that threw at the
 * network layer, and for recipients whose delivery-tracking row failed to
 * insert and were skipped before the provider was ever called. On a batch
 * where every send failed the tenant was still billed for the whole batch —
 * and could be pushed over a paid quota by zero delivered messages.
 */

import { tenantMonthBoundsUtc } from "../_shared/tenant-month.ts";

/** The subset of Meta's Cloud API send response this module reasons about. */
export interface MetaSendResult {
  messages?: Array<{ id?: string | null } | null> | null;
  error?: { message?: string } | null;
}

/**
 * Did Meta actually accept this send?
 *
 * Meta reports per-recipient acceptance by returning one `messages[]` entry
 * carrying a WAMID for each message it queued; a rejection returns `error` and
 * no `messages`. send-whatsapp POSTs exactly ONE recipient per request, so an
 * accepted response holds exactly one WAMID. A non-2xx HTTP status is never an
 * acceptance, whatever the body claims — Meta returns 4xx with an `error`
 * object for rejections.
 */
export function whatsAppSendAccepted(
  response: { ok: boolean } | null | undefined,
  result: unknown,
): boolean {
  if (!response?.ok) return false;
  const messages = (result as MetaSendResult | null | undefined)?.messages;
  if (!Array.isArray(messages)) return false;
  const wamid = messages[0]?.id;
  return typeof wamid === "string" && wamid.length > 0;
}

/**
 * Calendar-month usage window IN THE TENANT'S TIMEZONE.
 *
 * INV-TIME-001: this used to be `new Date(now.getFullYear(), now.getMonth(), 1)`
 * — the Deno edge runtime's (UTC) month used as a TENANT-scoped billing period.
 * Messages sent at 01:00 EAT on 1 Sep for a Nairobi school were metered into
 * the August counter: a school that had exhausted its August WhatsApp quota
 * stayed blocked for the first three hours of September, and September was
 * under-reported by the same volume. `period_start` is also the ON CONFLICT
 * arbiter of `increment_usage_counter`, so the wrong instant writes the wrong
 * counter row, not merely a wrong label.
 *
 * `timeZone` is REQUIRED and unusable values raise — there is no defensible
 * default for a period that decides what a school is billed.
 */
export function usagePeriodBounds(
  now: Date,
  timeZone: string,
): { start: Date; end: Date } {
  return tenantMonthBoundsUtc(now, timeZone);
}

/**
 * supabase-js resolves with `{ error }` and never throws — check, don't catch.
 *
 * `from` is declared because the meter resolves the tenant's IANA timezone
 * itself: the period is a property of the TENANT, so the function that writes
 * the counter is the right place to establish it, and it fails closed when it
 * cannot.
 */
export interface UsageRpcClient {
  rpc(
    fn: string,
    args: Record<string, unknown>,
  ): Promise<{ error: unknown }>;
  // deno-lint-ignore no-explicit-any
  from(table: string): any;
}

/**
 * Increment the tenant's WhatsApp counter by the number of ACCEPTED sends.
 *
 * Returns `billed` — what was actually metered. Nothing accepted means no RPC
 * at all (an increment of 0 is a pointless write), and an RPC that resolves
 * with an error metered nothing, so `billed` is 0 in both cases.
 *
 * The metering PERIOD is resolved from the tenant's own IANA timezone
 * (INV-TIME-001). `tenants.timezone` is NOT NULL with a default
 * ('Africa/Nairobi', baseline migration:6731), so a missing or unreadable value
 * is an outage — reported as `{ billed: 0, error }` so the caller keeps the
 * send in doubt and can retry. It is NEVER answered with a plausible default:
 * metering into a guessed month writes the wrong `usage_counters` row and can
 * both over-bill and under-report the same tenant.
 */
export async function meterAcceptedWhatsAppSends(
  supabase: UsageRpcClient,
  tenantId: string,
  acceptedSends: number,
  now: Date = new Date(),
): Promise<{ billed: number; error: unknown }> {
  if (!Number.isFinite(acceptedSends) || acceptedSends <= 0) {
    return { billed: 0, error: null };
  }

  const { data: tenantRow, error: tenantError } = await supabase
    .from("tenants")
    .select("timezone")
    .eq("id", tenantId)
    .maybeSingle();
  if (tenantError) return { billed: 0, error: tenantError };

  let start: Date;
  let end: Date;
  try {
    ({ start, end } = usagePeriodBounds(now, tenantRow?.timezone));
  } catch (zoneError) {
    return {
      billed: 0,
      error: {
        message:
          `WhatsApp metering period could not be resolved for tenant ${tenantId}: ${
            zoneError instanceof Error ? zoneError.message : String(zoneError)
          }`,
      },
    };
  }

  const { error } = await supabase.rpc("increment_usage_counter", {
    p_tenant_id: tenantId,
    p_counter_key: "whatsapp_messages",
    p_period_start: start.toISOString(),
    p_period_end: end.toISOString(),
    p_increment: acceptedSends,
  });

  return { billed: error ? 0 : acceptedSends, error };
}
