/**
 * BPB-TERTIARY-ADMISSION-PROGRESSION D2 - pure admission-side rules (FR-002 to
 * FR-007). No Prisma, no Nest, no clock: callers pass `now`.
 */

// ------------------------------------------------------------------ FR-005

export interface InquiryOffering {
  status: string;
  audience: string;
  published_from: Date;
  published_to: Date | null;
}

/**
 * `inquiryVisible(offering, audience, now)`: published, for exactly this
 * audience, inside the half-open interval [published_from, published_to).
 */
export function inquiryVisible(
  offering: InquiryOffering,
  audience: string,
  now: Date,
): boolean {
  return (
    offering.status === 'published' &&
    offering.audience === audience &&
    offering.published_from.getTime() <= now.getTime() &&
    (offering.published_to === null ||
      now.getTime() < offering.published_to.getTime())
  );
}

// ------------------------------------------------------------ FR-002/FR-003

/** Document fields a reviewer may ever see; everything else is absent from the packet. */
export const REVIEWER_PACKET_FIELDS = [
  'credential_type',
  'issuer',
  'awarded_year',
  'result_summary',
  'verification_state',
] as const;

export interface TertiaryEvidenceRef {
  evidence_id: string;
  kind: string;
  sha256: string;
  fields: Record<string, unknown>;
}

/**
 * Field-level allowlist: an unauthorised document field is removed from the
 * response object itself (not masked by the client).
 */
export function reviewerPacketEvidence(
  evidence: readonly TertiaryEvidenceRef[],
): TertiaryEvidenceRef[] {
  return evidence.map((item) => ({
    evidence_id: item.evidence_id,
    kind: item.kind,
    sha256: item.sha256,
    fields: Object.fromEntries(
      Object.entries(item.fields ?? {}).filter(([key]) =>
        (REVIEWER_PACKET_FIELDS as readonly string[]).includes(key),
      ),
    ),
  }));
}

export type ConflictReason = 'applicant' | 'declared_relationship';

/** Conflict check against the exact applicant at decision time. */
export function reviewerConflict(
  admissionCase: {
    applicant_user_id: string | null;
    declared_conflict_user_ids: readonly string[];
  },
  reviewerId: string,
): ConflictReason | null {
  if (admissionCase.applicant_user_id === reviewerId) return 'applicant';
  if (admissionCase.declared_conflict_user_ids.includes(reviewerId)) {
    return 'declared_relationship';
  }
  return null;
}

export const ADMISSION_OUTCOMES = [
  'OFFER',
  'REFUSE',
  'REQUEST_EVIDENCE',
  'WAITLIST',
] as const;
export type AdmissionOutcome = (typeof ADMISSION_OUTCOMES)[number];

export const OUTCOME_CASE_STATUS: Record<AdmissionOutcome, string> = {
  OFFER: 'OFFERED',
  REFUSE: 'REFUSED',
  REQUEST_EVIDENCE: 'EVIDENCE_REQUESTED',
  WAITLIST: 'WAITLISTED',
};

/** Case states from which a human decision may be recorded (expired may be reissued). */
export const DECIDABLE_CASE_STATUSES = [
  'SUBMITTED',
  'UNDER_REVIEW',
  'EVIDENCE_REQUESTED',
  'WAITLISTED',
  'EXPIRED',
] as const;

export interface AdmissionDecisionInput {
  outcome: AdmissionOutcome;
  reason: string;
  reviewedEvidenceIds: readonly string[];
  /** Never an input to the outcome; present only so a score-only decision is refused. */
  assessmentScore?: number;
}

export interface AdmissionEvidenceState {
  evidenceStatus: string;
  evidence: readonly TertiaryEvidenceRef[];
  /** Outcome of the latest equivalency decision, or null when none exists. */
  equivalencyOutcome: string | null;
}

export type AdmissionVerdict =
  | { ok: true }
  | { ok: false; code: 'conflict'; reason: ConflictReason }
  | {
      ok: false;
      code: 'score_only' | 'evidence_invalid';
      convertTo?: 'REQUEST_EVIDENCE';
    };

/** A reviewable case: valid status, at least one evidence item, no failed equivalency. */
export function evidenceUsable(state: AdmissionEvidenceState): boolean {
  return (
    state.evidenceStatus === 'VALID' &&
    state.evidence.length > 0 &&
    state.evidence.every((e) => /^[0-9a-f]{64}$/.test(e.sha256)) &&
    (state.equivalencyOutcome === null ||
      state.equivalencyOutcome === 'EQUIVALENT')
  );
}

/**
 * `admissionDecisionAllowed(decision, reviewer, evidence)`. A human, conflict-
 * checked reviewer decides over the exact evidence with a reason; no opaque
 * score admits, rejects or places. An offer or waitlist place over unusable
 * evidence is refused and becomes a reasoned request for evidence.
 */
export function admissionDecisionAllowed(
  decision: AdmissionDecisionInput,
  reviewer: { conflict: ConflictReason | null },
  evidence: AdmissionEvidenceState,
): AdmissionVerdict {
  if (reviewer.conflict)
    return { ok: false, code: 'conflict', reason: reviewer.conflict };
  if (decision.reviewedEvidenceIds.length === 0) {
    return decision.assessmentScore !== undefined
      ? { ok: false, code: 'score_only' }
      : { ok: false, code: 'evidence_invalid' };
  }
  const known = new Set(evidence.evidence.map((e) => e.evidence_id));
  if (!decision.reviewedEvidenceIds.every((id) => known.has(id))) {
    return { ok: false, code: 'evidence_invalid' };
  }
  const needsEvidence =
    decision.outcome === 'OFFER' || decision.outcome === 'WAITLIST';
  if (needsEvidence && !evidenceUsable(evidence)) {
    return {
      ok: false,
      code: 'evidence_invalid',
      convertTo: 'REQUEST_EVIDENCE',
    };
  }
  return { ok: true };
}

// ------------------------------------------------------------------ FR-004

export const CREDENTIAL_STATES = [
  'VERIFIED',
  'STALE',
  'DISPUTED',
  'SUBSTITUTED',
] as const;
export const EQUIVALENCY_OUTCOMES = [
  'EQUIVALENT',
  'PENDING',
  'REFUSED',
] as const;

/**
 * `equivalencyValid(evidence, rule)`: a credential is equivalent only when it
 * is VERIFIED and its hash is one of the case's exact evidence hashes. A stale,
 * disputed or substituted credential can only stay pending or be refused.
 */
export function equivalencyValid(
  evidence: { credential_hash: string; credential_state: string },
  rule: { caseEvidenceHashes: readonly string[] },
): boolean {
  return (
    evidence.credential_state === 'VERIFIED' &&
    rule.caseEvidenceHashes.includes(evidence.credential_hash)
  );
}

// ------------------------------------------------------------------ FR-006

export interface WaitlistPositionFacts {
  state: string;
  priority_rank: number;
  created_at: Date;
}

/**
 * `waitlistOfferCount(position, policy)`: at most ONE current bounded offer.
 * A position that is not waiting, or already holds a current offer, gets none.
 */
export function waitlistOfferCount(
  position: { state: string; current_offers: number },
  policy: { offer_expiry_minutes: number },
): 0 | 1 {
  return position.state === 'WAITING' &&
    position.current_offers === 0 &&
    policy.offer_expiry_minutes > 0
    ? 1
    : 0;
}

/** The next waiting position under the configured priority rule, or null. */
export function nextWaitlistPosition<T extends WaitlistPositionFacts>(
  positions: readonly T[],
  priorityRule: string,
): T | null {
  const waiting = positions.filter((p) => p.state === 'WAITING');
  const key = (p: T) =>
    priorityRule === 'application_order'
      ? p.created_at.getTime()
      : p.priority_rank;
  return waiting.reduce<T | null>(
    (best, p) => (best === null || key(p) < key(best) ? p : best),
    null,
  );
}
