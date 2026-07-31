// Server-side messaging consent enforcement (decision 2026-07-23, R75 gap).
//
// Consent model — EXPLICIT OPT-OUT (legitimate-interest default):
// school operational messages (fees, attendance, safety) go to guardian
// contacts collected for exactly that purpose at enrolment, so the ABSENCE of
// a consent row does not block a send (a fail-closed default would silence
// every school whose consent table is unpopulated — an overnight outage).
// What the server DOES enforce, regardless of any client UI, is an explicit
// refusal in either consent store: a data_processing_consents row with
// revoked_at set and no later re-grant, or a message_opt_ins row whose channel
// is disabled. The portal's consent UX remains the first line; this is the
// authoritative second.
//
// data_processing_consents columns (raw table, not in Prisma):
//   user_id, tenant_id, consent_type, granted, granted_at, revoked_at, created_at
// revoke = UPDATE revoked_at on the active row; re-grant = INSERT a new row.
// => opted out  ⟺  has ≥1 revoked row AND no row with revoked_at IS NULL.

export interface ConsentRow {
  user_id: string;
  revoked_at: string | null;
}

interface MessageOptInRow {
  user_id: string;
  is_opted_in: boolean | null;
}

/** Pure decision: which user_ids are explicitly opted out. */
export function computeOptedOutUserIds(rows: ConsentRow[]): Set<string> {
  const revoked = new Set<string>();
  const active = new Set<string>();
  for (const r of rows) {
    if (r.revoked_at === null) active.add(r.user_id);
    else revoked.add(r.user_id);
  }
  return new Set([...revoked].filter((u) => !active.has(u)));
}

/**
 * Partition candidate phone numbers into allowed/blocked for a channel.
 * Phones that match no profile stay ALLOWED (cannot attribute an opt-out).
 * Routine delivery fails closed when tenant context or a consent lookup is
 * unavailable; otherwise a transient database failure would override an
 * explicit refusal.
 */
export async function filterOptedOutPhones(
  // deno-lint-ignore no-explicit-any
  supabase: any,
  tenantId: string | undefined | null,
  phones: string[],
  consentType: "sms" | "whatsapp",
): Promise<{ allowed: string[]; blocked: string[] }> {
  if (phones.length === 0) {
    return { allowed: [], blocked: [] };
  }
  if (!tenantId) {
    return { allowed: [], blocked: phones };
  }
  try {
    const { data: profiles, error: pErr } = await supabase
      .from("profiles")
      .select("id, phone")
      .eq("tenant_id", tenantId)
      .in("phone", phones);
    if (pErr) {
      console.error("[consent-optout] profile lookup failed:", pErr);
      return { allowed: [], blocked: phones };
    }
    if (!profiles?.length) {
      return { allowed: phones, blocked: [] };
    }

    const userIds = [...new Set(profiles.map((p: { id: string }) => p.id))];
    const [consentResult, preferenceResult] = await Promise.all([
      supabase
        .from("data_processing_consents")
        .select("user_id, revoked_at")
        .eq("tenant_id", tenantId)
        .eq("consent_type", consentType)
        .in("user_id", userIds),
      supabase
        .from("message_opt_ins")
        .select("user_id, is_opted_in")
        .eq("tenant_id", tenantId)
        .eq("channel", consentType)
        .eq("is_opted_in", false)
        .in("user_id", userIds),
    ]);
    if (consentResult.error || preferenceResult.error) {
      console.error(
        "[consent-optout] consent lookup failed:",
        consentResult.error ?? preferenceResult.error,
      );
      return { allowed: [], blocked: phones };
    }

    const optedOut = computeOptedOutUserIds(
      (consentResult.data ?? []) as ConsentRow[],
    );
    for (const row of (preferenceResult.data ?? []) as MessageOptInRow[]) {
      if (row.is_opted_in === false) optedOut.add(row.user_id);
    }
    const blockedPhones = new Set(
      (profiles as Array<{ id: string; phone: string | null }>)
        .filter((p) => p.phone && optedOut.has(p.id))
        .map((p) => p.phone as string),
    );
    const allowed: string[] = [];
    const blocked: string[] = [];
    for (const ph of phones) {
      (blockedPhones.has(ph) ? blocked : allowed).push(ph);
    }
    return { allowed, blocked };
  } catch (e) {
    console.error("[consent-optout] unexpected failure (failing closed):", e);
    return { allowed: [], blocked: phones };
  }
}
