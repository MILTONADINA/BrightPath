/**
 * FR-007 / FR-012 / FR-013 / US-49.4 / US-49.6. Release claims about alumni
 * journeys follow evidence records, never appearances: a responsive page,
 * populated screens or a donation prototype prove nothing.
 */
export const ALUMNI_RELEASE_CLAIMS = [
  'MOBILE_READY',
  'NATIVE',
  'PWA',
  'MPESA_DONATION',
  'SMS_REMINDER',
  'WHATSAPP_LINK',
] as const;
export type AlumniReleaseClaim = (typeof ALUMNI_RELEASE_CLAIMS)[number];

export type JourneyMode = 'CONNECTED_ONLY' | 'SIGNED_CACHE';

export interface JourneyEvidence {
  journey: string;
  surface: string;
  mode: JourneyMode;
  admitted_in_profile: string | null;
  provider_evidence_refs: string[];
  merchant_evidence_ref: string | null;
  consent_evidence_ref: string | null;
  privacy_evidence_ref: string | null;
  recovery_evidence_ref: string | null;
  cache_max_age_seconds: number | null;
  cache_signature_ref: string | null;
}

/** Kinds of "evidence" that never support a claim on their own. */
export const NON_EVIDENCE = [
  'RESPONSIVE_PORTAL',
  'POPULATED_SCREENS',
  'DONATION_PROTOTYPE',
  'BLUEPRINT_CHAPTER',
] as const;

/**
 * O-49-3 (DECIDED): no alumni journey is admitted for native or PWA, and a
 * mobile-ready claim needs one of those surfaces (a responsive portal is not
 * one), so MOBILE_READY is refused on the same decision.
 */
const DECIDED_REFUSED: readonly AlumniReleaseClaim[] = [
  'MOBILE_READY',
  'NATIVE',
  'PWA',
];
/** OWNER-PROVIDER-001: no payment, SMS, WhatsApp or push provider in release 1. */
const PROVIDER_CLAIMS: readonly AlumniReleaseClaim[] = [
  'MPESA_DONATION',
  'SMS_REMINDER',
  'WHATSAPP_LINK',
];
const SURFACE_FOR: Partial<Record<AlumniReleaseClaim, string>> = {
  NATIVE: 'NATIVE',
  PWA: 'PWA',
  MOBILE_READY: 'NATIVE',
};

export interface ClaimDecision {
  claim: AlumniReleaseClaim;
  supported: boolean;
  reasons: string[];
}

export function evaluateReleaseClaim(
  claim: AlumniReleaseClaim,
  evidence: readonly JourneyEvidence[],
  basis: readonly string[] = [],
): ClaimDecision {
  const reasons: string[] = [];
  if (basis.some((b) => (NON_EVIDENCE as readonly string[]).includes(b))) {
    reasons.push('APPEARANCE_IS_NOT_EVIDENCE');
  }
  if (DECIDED_REFUSED.includes(claim))
    reasons.push('O_49_3_NO_NATIVE_OR_PWA_JOURNEY');
  if (PROVIDER_CLAIMS.includes(claim))
    reasons.push('OWNER_PROVIDER_001_NO_PROVIDER');
  const surface = SURFACE_FOR[claim];
  const admitted = evidence.filter(
    (e) => !!e.admitted_in_profile && (!surface || e.surface === surface),
  );
  if (admitted.length === 0) reasons.push('NO_ADMITTED_JOURNEY');
  for (const e of admitted) {
    if (!e.consent_evidence_ref)
      reasons.push(`CONSENT_EVIDENCE_MISSING:${e.journey}`);
    if (!e.privacy_evidence_ref)
      reasons.push(`PRIVACY_EVIDENCE_MISSING:${e.journey}`);
    if (!e.recovery_evidence_ref)
      reasons.push(`RECOVERY_EVIDENCE_MISSING:${e.journey}`);
    if (PROVIDER_CLAIMS.includes(claim)) {
      if (e.provider_evidence_refs.length === 0)
        reasons.push(`PROVIDER_EVIDENCE_MISSING:${e.journey}`);
      if (claim === 'MPESA_DONATION' && !e.merchant_evidence_ref) {
        reasons.push(`MERCHANT_EVIDENCE_MISSING:${e.journey}`);
      }
    }
  }
  return { claim, supported: reasons.length === 0, reasons };
}

export interface CompletionEvidence {
  consent_evidence_ref?: string | null;
  privacy_evidence_ref?: string | null;
  money_evidence_ref?: string | null;
  release_evidence_ref?: string | null;
  basis?: readonly string[];
}

/** FR-012: completion needs actual consent, privacy, money and release evidence. */
export function evaluateCompletionClaim(e: CompletionEvidence): {
  status: 'SUPPORTED' | 'UNSUPPORTED';
  missing: string[];
} {
  const missing: string[] = [];
  if (!e.consent_evidence_ref) missing.push('CONSENT');
  if (!e.privacy_evidence_ref) missing.push('PRIVACY');
  if (!e.money_evidence_ref) missing.push('MONEY');
  if (!e.release_evidence_ref) missing.push('RELEASE');
  if (
    (e.basis ?? []).some((b) => (NON_EVIDENCE as readonly string[]).includes(b))
  ) {
    missing.push('APPEARANCE_IS_NOT_EVIDENCE');
  }
  return {
    status: missing.length === 0 ? 'SUPPORTED' : 'UNSUPPORTED',
    missing,
  };
}

/** Bound on any signed cached projection (FR-013, provisional). */
export const MAX_SIGNED_CACHE_AGE_SECONDS = 24 * 60 * 60;

/**
 * FR-013: each journey selects CONNECTED_ONLY or a bounded SIGNED_CACHE.
 * A cache without signature or with no/over-long expiry is not admissible,
 * which collapses the journey to CONNECTED_ONLY.
 */
export function selectJourneyMode(e: JourneyEvidence): JourneyMode {
  if (e.mode !== 'SIGNED_CACHE') return 'CONNECTED_ONLY';
  const bounded =
    typeof e.cache_max_age_seconds === 'number' &&
    e.cache_max_age_seconds > 0 &&
    e.cache_max_age_seconds <= MAX_SIGNED_CACHE_AGE_SECONDS;
  return bounded && !!e.cache_signature_ref ? 'SIGNED_CACHE' : 'CONNECTED_ONLY';
}

export const ALUMNI_EFFECTS = [
  'DIRECTORY',
  'CONTACT',
  'CONTRIBUTION',
  'PAYMENT',
  'CAPACITY',
  'APPLICATION',
  'COMMUNICATION',
] as const;
export type AlumniEffect = (typeof ALUMNI_EFFECTS)[number];

/**
 * FR-013: an effect without current server authority refuses unless that
 * exact typed offline operation is independently admitted. Holding a cached
 * projection is never authority. No typed alumni offline operation is
 * admitted today, so the admitted list is empty.
 */
export const ADMITTED_ALUMNI_OFFLINE_OPERATIONS: readonly string[] = [];

export function effectAuthorized(input: {
  effect: AlumniEffect;
  operation: string;
  serverAuthorityCurrent: boolean;
  holdsCachedProjection: boolean;
  admitted?: readonly string[];
}): boolean {
  if (input.serverAuthorityCurrent) return true;
  const admitted = input.admitted ?? ADMITTED_ALUMNI_OFFLINE_OPERATIONS;
  return admitted.includes(`${input.effect}:${input.operation}`);
}
