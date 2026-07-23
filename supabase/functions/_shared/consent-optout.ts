// Server-side messaging consent enforcement (decision 2026-07-23, R75 gap).
//
// Consent model — EXPLICIT OPT-OUT (legitimate-interest default):
// school operational messages (fees, attendance, safety) go to guardian
// contacts collected for exactly that purpose at enrolment, so the ABSENCE of
// a consent row does not block a send (a fail-closed default would silence
// every school whose consent table is unpopulated — an overnight outage).
// What the server DOES enforce, regardless of any client UI, is an explicit
// refusal: a data_processing_consents row with revoked_at set and no later
// re-grant blocks the channel for that person. The portal's consent UX
// (MessageComposer) remains the first line; this is the authoritative second.
//
// data_processing_consents columns (raw table, not in Prisma):
//   user_id, tenant_id, consent_type, granted, granted_at, revoked_at, created_at
// revoke = UPDATE revoked_at on the active row; re-grant = INSERT a new row.
// => opted out  ⟺  has ≥1 revoked row AND no row with revoked_at IS NULL.

export interface ConsentRow {
  user_id: string;
  revoked_at: string | null;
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
 * Any lookup failure fails OPEN with a console.error — consent filtering must
 * never turn a fee-reminder outage into a silent total block.
 */
export async function filterOptedOutPhones(
  // deno-lint-ignore no-explicit-any
  supabase: any,
  tenantId: string | undefined | null,
  phones: string[],
  consentType: "sms" | "whatsapp",
): Promise<{ allowed: string[]; blocked: string[] }> {
  if (!tenantId || phones.length === 0) {
    return { allowed: phones, blocked: [] };
  }
  try {
    const { data: profiles, error: pErr } = await supabase
      .from("profiles")
      .select("id, phone")
      .eq("tenant_id", tenantId)
      .in("phone", phones);
    if (pErr || !profiles?.length) {
      if (pErr) console.error("[consent-optout] profile lookup failed:", pErr);
      return { allowed: phones, blocked: [] };
    }

    const userIds = [...new Set(profiles.map((p: { id: string }) => p.id))];
    const { data: consents, error: cErr } = await supabase
      .from("data_processing_consents")
      .select("user_id, revoked_at")
      .eq("tenant_id", tenantId)
      .eq("consent_type", consentType)
      .in("user_id", userIds);
    if (cErr) {
      console.error("[consent-optout] consent lookup failed:", cErr);
      return { allowed: phones, blocked: [] };
    }

    const optedOut = computeOptedOutUserIds(
      (consents ?? []) as ConsentRow[],
    );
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
    console.error("[consent-optout] unexpected failure (failing open):", e);
    return { allowed: phones, blocked: [] };
  }
}
