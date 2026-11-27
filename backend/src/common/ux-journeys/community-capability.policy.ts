/**
 * BP-COMMUNITY-CAPABILITY-001 (feature 41 FR-012; BLUEPRINT.md 12.9).
 *
 * Graduation, guardian status or membership of a community family never
 * enrols a person in a public alumni/PTA directory, subscription or group.
 * No caller may address "all parents" or any implicit audience, and no phone
 * number is ever exposed through a search or export here. Directory,
 * fundraising, mentoring, recognition and publication each need their own
 * current consent, lawful basis and resource authority; a withdrawal takes
 * effect at the next boundary (the next evaluation).
 */

export const COMMUNITY_PURPOSES = [
  'directory',
  'fundraising',
  'mentoring',
  'recognition',
  'publication',
] as const;
export type CommunityPurpose = (typeof COMMUNITY_PURPOSES)[number];

/** Audiences that are implicit by construction and always refused. */
export const IMPLICIT_AUDIENCES = [
  'all_parents',
  'all_guardians',
  'all_alumni',
  'all_graduates',
  'all_students',
  'whole_school',
] as const;

export interface CommunityConsent {
  personId: string;
  purpose: CommunityPurpose;
  lawfulBasis?: string;
  grantedAtMs: number;
  withdrawnAtMs?: number | null;
  expiresAtMs?: number | null;
}

/** Facts that MUST NOT create participation (they are ignored here). */
export interface CommunityPersonFacts {
  personId: string;
  graduated?: boolean;
  guardianOf?: string[];
  communityFamilyMember?: boolean;
}

export type CommunityRefusal =
  | 'no_current_consent'
  | 'no_lawful_basis'
  | 'no_resource_authority'
  | 'implicit_audience';

export type CommunityVerdict =
  | { allowed: true }
  | { allowed: false; refusal: CommunityRefusal };

export function isCurrentConsent(
  consent: CommunityConsent,
  nowMs: number,
): boolean {
  if (consent.grantedAtMs > nowMs) return false;
  if (consent.withdrawnAtMs != null && consent.withdrawnAtMs <= nowMs) {
    return false;
  }
  if (consent.expiresAtMs != null && consent.expiresAtMs <= nowMs) {
    return false;
  }
  return true;
}

/** Evaluate one person for one purpose. Status facts never substitute. */
export function evaluateParticipation(
  person: CommunityPersonFacts,
  purpose: CommunityPurpose,
  consents: readonly CommunityConsent[],
  hasResourceAuthority: boolean,
  nowMs: number,
): CommunityVerdict {
  const current = consents.find(
    (c) =>
      c.personId === person.personId &&
      c.purpose === purpose &&
      isCurrentConsent(c, nowMs),
  );
  if (!current) return { allowed: false, refusal: 'no_current_consent' };
  if (!current.lawfulBasis || current.lawfulBasis.trim().length === 0) {
    return { allowed: false, refusal: 'no_lawful_basis' };
  }
  if (!hasResourceAuthority) {
    return { allowed: false, refusal: 'no_resource_authority' };
  }
  return { allowed: true };
}

/** Build an audience: only explicitly consented persons; implicit refused. */
export function resolveAudience(
  requested: string | readonly CommunityPersonFacts[],
  purpose: CommunityPurpose,
  consents: readonly CommunityConsent[],
  hasResourceAuthority: boolean,
  nowMs: number,
): { refusal?: CommunityRefusal; personIds: string[] } {
  if (typeof requested === 'string') {
    return { refusal: 'implicit_audience', personIds: [] };
  }
  return {
    personIds: requested
      .filter(
        (p) =>
          evaluateParticipation(
            p,
            purpose,
            consents,
            hasResourceAuthority,
            nowMs,
          ).allowed,
      )
      .map((p) => p.personId),
  };
}

const PHONE_KEYS = /phone|mobile|msisdn|tel(ephone)?|whatsapp/i;

/** Strip every phone-like field from a search/export row. */
export function redactContactRow<T extends Record<string, unknown>>(
  row: T,
): Partial<T> {
  const out: Partial<T> = {};
  for (const [key, value] of Object.entries(row)) {
    if (!PHONE_KEYS.test(key)) (out as Record<string, unknown>)[key] = value;
  }
  return out;
}

/**
 * Signal `implicit_enrollment_publication`: persons in a directory listing
 * without a current directory consent. A correct listing returns none.
 */
export function implicitEnrolments(
  listedPersonIds: readonly string[],
  consents: readonly CommunityConsent[],
  nowMs: number,
): string[] {
  return listedPersonIds.filter(
    (id) =>
      !consents.some(
        (c) =>
          c.personId === id &&
          c.purpose === 'directory' &&
          isCurrentConsent(c, nowMs),
      ),
  );
}
