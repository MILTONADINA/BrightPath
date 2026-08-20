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

/** Calendar-month usage window, matching ai-translate's metering contract. */
export function usagePeriodBounds(now: Date): { start: Date; end: Date } {
  return {
    start: new Date(now.getFullYear(), now.getMonth(), 1),
    end: new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59),
  };
}

/** supabase-js resolves with `{ error }` and never throws — check, don't catch. */
export interface UsageRpcClient {
  rpc(
    fn: string,
    args: Record<string, unknown>,
  ): Promise<{ error: unknown }>;
}

/**
 * Increment the tenant's WhatsApp counter by the number of ACCEPTED sends.
 *
 * Returns `billed` — what was actually metered. Nothing accepted means no RPC
 * at all (an increment of 0 is a pointless write), and an RPC that resolves
 * with an error metered nothing, so `billed` is 0 in both cases.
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

  const { start, end } = usagePeriodBounds(now);
  const { error } = await supabase.rpc("increment_usage_counter", {
    p_tenant_id: tenantId,
    p_counter_key: "whatsapp_messages",
    p_period_start: start.toISOString(),
    p_period_end: end.toISOString(),
    p_increment: acceptedSends,
  });

  return { billed: error ? 0 : acceptedSends, error };
}
