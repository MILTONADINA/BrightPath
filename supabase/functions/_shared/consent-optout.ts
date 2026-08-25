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

import { formatPhoneNumber } from "../send-whatsapp/phone-format.ts";

export interface ConsentRow {
  user_id: string;
  revoked_at: string | null;
}

export type PhoneConsentResult =
  | { ok: true; allowed: string[]; blocked: string[] }
  | { ok: false; reason: "missing_tenant" | "lookup_failed" };

interface MessageOptInRow {
  user_id: string;
  is_opted_in: boolean | null;
}

const PROFILE_MATCH_BATCH = 20;

function digitEquivalentFilters(
  canonicalPhones: string[],
  callingCode: string | null,
): string[] {
  const variants = new Set<string>();
  for (const canonical of canonicalPhones) {
    variants.add(canonical);
    if (callingCode && canonical.startsWith(callingCode)) {
      const national = canonical.slice(callingCode.length);
      if (national) variants.add(`0${national}`);
    }
  }
  // Only digits enter this PostgREST expression. `%` between every digit finds
  // equivalent stored formatting (spaces, parentheses, hyphens) without
  // trusting the broad match: every returned value is normalized and compared
  // exactly below before it can confer consent identity.
  return [...variants].map((digits) => `phone.like.%${[...digits].join("%")}%`);
}

async function findEquivalentProfiles(
  // deno-lint-ignore no-explicit-any
  supabase: any,
  tenantId: string,
  canonicalPhones: string[],
  callingCode: string | null,
): Promise<
  | { ok: true; rows: Array<{ id: string; phone: string }> }
  | { ok: false }
> {
  const filters = digitEquivalentFilters(canonicalPhones, callingCode);
  const byId = new Map<string, { id: string; phone: string }>();
  for (let offset = 0; offset < filters.length; offset += PROFILE_MATCH_BATCH) {
    const result = await supabase
      .from("profiles")
      .select("id, phone", { count: "exact" })
      .eq("tenant_id", tenantId)
      .or(filters.slice(offset, offset + PROFILE_MATCH_BATCH).join(","));
    if (result.error || !Array.isArray(result.data)) return { ok: false };
    // PostgREST's max_rows may truncate data while still returning the exact
    // count. A truncated identity set is not permission to override consent.
    if (typeof result.count === "number" && result.count > result.data.length) {
      return { ok: false };
    }
    for (const row of result.data) {
      if (
        row && typeof row.id === "string" && typeof row.phone === "string"
      ) {
        byId.set(row.id, row);
      }
    }
  }
  return { ok: true, rows: [...byId.values()] };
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
  defaultCallingCode: string | null,
): Promise<PhoneConsentResult> {
  if (phones.length === 0) {
    return { ok: true, allowed: [], blocked: [] };
  }
  if (!tenantId) {
    return { ok: false, reason: "missing_tenant" };
  }
  try {
    const canonicalByInput = new Map<string, string>();
    for (const phone of phones) {
      const canonical = formatPhoneNumber(phone, defaultCallingCode);
      if (canonical) canonicalByInput.set(phone, canonical);
    }
    const canonicalPhones = [...new Set(canonicalByInput.values())];
    if (canonicalPhones.length === 0) {
      return { ok: true, allowed: phones, blocked: [] };
    }
    const profileResult = await findEquivalentProfiles(
      supabase,
      tenantId,
      canonicalPhones,
      defaultCallingCode,
    );
    if (!profileResult.ok) {
      console.error("[consent-optout] profile lookup failed");
      // A failed SELECT is not evidence that every recipient opted out. Return
      // an unavailable decision so the HTTP entry can retry instead of
      // recording a fabricated opt-out and permanently dropping the message.
      return { ok: false, reason: "lookup_failed" };
    }
    const targetPhones = new Set(canonicalPhones);
    const profiles = profileResult.rows.filter((profile) => {
      const canonical = formatPhoneNumber(profile.phone, defaultCallingCode);
      return canonical !== null && targetPhones.has(canonical);
    });
    if (profiles.length === 0) {
      return { ok: true, allowed: phones, blocked: [] };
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
      return { ok: false, reason: "lookup_failed" };
    }

    const optedOut = computeOptedOutUserIds(
      (consentResult.data ?? []) as ConsentRow[],
    );
    for (const row of (preferenceResult.data ?? []) as MessageOptInRow[]) {
      if (row.is_opted_in === false) optedOut.add(row.user_id);
    }
    const blockedCanonicalPhones = new Set(
      profiles
        .filter((profile) => optedOut.has(profile.id))
        .map((profile) => formatPhoneNumber(profile.phone, defaultCallingCode))
        .filter((phone): phone is string => phone !== null),
    );
    const allowed: string[] = [];
    const blocked: string[] = [];
    for (const ph of phones) {
      const canonical = canonicalByInput.get(ph);
      (canonical && blockedCanonicalPhones.has(canonical) ? blocked : allowed)
        .push(ph);
    }
    return { ok: true, allowed, blocked };
  } catch (e) {
    console.error("[consent-optout] unexpected failure (failing closed):", e);
    return { ok: false, reason: "lookup_failed" };
  }
}
