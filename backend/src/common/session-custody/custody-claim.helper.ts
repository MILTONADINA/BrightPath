/**
 * BPA-SESSION-CUSTODY - custody-claim verdicts (FR-001, US-34.1). Non-activating.
 *
 * A trace row, receipt, profile row or generated artifact may state that a
 * native credential-custody design (for example refresh-only storage) is
 * PROPOSED or ACCEPTED. An ACCEPTED claim passes only while the INV-SEC-022
 * clause has landed AND the claim cites an accepted threat-model decision AND
 * an accepted ADR. A PROPOSED claim always passes as a proposal. A claim with
 * no status is "no claim", never accepted (spec Edge Cases). Any other status
 * string fails closed.
 *
 * Pure: no I/O, no clock, no Nest. Callers gather the evidence registry from
 * PLATFORM_INVARIANTS_SPEC.md / the ADR index and pass it in.
 *
 * Spec: features/feature-34-session-custody.md (FR-001).
 */

/** The clause the accepted custody design must land under (NEW-CLAUSE, owner act). */
export const CUSTODY_CLAUSE_ID = 'INV-SEC-022';

export const CUSTODY_CLAIM_STATUSES = ['PROPOSED', 'ACCEPTED'] as const;
export type CustodyClaimStatus = (typeof CUSTODY_CLAIM_STATUSES)[number];

/** One statement found in a trace, receipt, profile row or generated artifact. */
export interface CustodyClaim {
  /** Where the claim was read (file path, row id); never a credential value. */
  readonly source: string;
  /** Design label, e.g. "refresh-only-secure-adapter". */
  readonly design: string;
  /** Raw status as written; undefined / null / '' means the field was omitted. */
  readonly status?: string | null;
  /** Evidence ids the claim cites (threat-model decision, ADR). */
  readonly evidenceIds?: readonly string[];
}

/** Evidence that actually exists, gathered by the caller. */
export interface CustodyEvidenceRegistry {
  /** Clause ids present (landed, not reserved) in PLATFORM_INVARIANTS_SPEC.md. */
  readonly landedClauseIds: readonly string[];
  /** Threat-model decisions whose status is accepted. */
  readonly acceptedThreatModelIds: readonly string[];
  /** ADRs whose status is Accepted. */
  readonly acceptedAdrIds: readonly string[];
}

export type CustodyMissingEvidence =
  | 'clause_absent'
  | 'threat_model_absent'
  | 'adr_absent';

export type CustodyClaimVerdict =
  | { readonly kind: 'no_claim'; readonly source: string }
  | {
      readonly kind: 'proposal';
      readonly source: string;
      readonly design: string;
    }
  | {
      readonly kind: 'accepted';
      readonly source: string;
      readonly design: string;
      readonly evidenceIds: readonly string[];
    }
  | {
      readonly kind: 'rejected';
      readonly source: string;
      readonly design: string;
      readonly reason: 'missing_evidence';
      readonly missing: readonly CustodyMissingEvidence[];
    }
  | {
      readonly kind: 'rejected';
      readonly source: string;
      readonly design: string;
      readonly reason: 'unknown_status';
      readonly missing: readonly CustodyMissingEvidence[];
    };

/** Operator copy (UX Content section). Plain text, no colour, no value. */
export const CUSTODY_REJECTION_COPY =
  'Custody claim rejected: no accepted INV-SEC-022 evidence. Mark it PROPOSED or attach the ADR.';

export function evaluateCustodyClaim(
  claim: CustodyClaim,
  registry: CustodyEvidenceRegistry,
): CustodyClaimVerdict {
  const { source, design } = claim;
  const status = claim.status;
  if (status === undefined || status === null || status === '') {
    return { kind: 'no_claim', source };
  }
  if (status === 'PROPOSED') return { kind: 'proposal', source, design };
  if (status !== 'ACCEPTED') {
    return {
      kind: 'rejected',
      source,
      design,
      reason: 'unknown_status',
      missing: [],
    };
  }
  const cited = new Set(claim.evidenceIds ?? []);
  const missing: CustodyMissingEvidence[] = [];
  if (!registry.landedClauseIds.includes(CUSTODY_CLAUSE_ID)) {
    missing.push('clause_absent');
  }
  if (!registry.acceptedThreatModelIds.some((id) => cited.has(id))) {
    missing.push('threat_model_absent');
  }
  if (!registry.acceptedAdrIds.some((id) => cited.has(id))) {
    missing.push('adr_absent');
  }
  if (missing.length > 0) {
    return {
      kind: 'rejected',
      source,
      design,
      reason: 'missing_evidence',
      missing,
    };
  }
  return { kind: 'accepted', source, design, evidenceIds: [...cited].sort() };
}

export interface CustodyTraceVerdict {
  readonly ok: boolean;
  /** True only when at least one claim is accepted with full evidence. */
  readonly custodyAccepted: boolean;
  readonly verdicts: readonly CustodyClaimVerdict[];
  readonly rejected: readonly CustodyClaimVerdict[];
}

/**
 * Evaluates every claim in a trace. The trace fails if any claim is rejected;
 * proposals and omitted fields pass. `custodyAccepted` is what release-profile
 * and Bearer-channel verdicts consume (FR-003).
 */
export function verifyCustodyTrace(
  claims: readonly CustodyClaim[],
  registry: CustodyEvidenceRegistry,
): CustodyTraceVerdict {
  const verdicts = claims.map((claim) => evaluateCustodyClaim(claim, registry));
  const rejected = verdicts.filter((v) => v.kind === 'rejected');
  return {
    ok: rejected.length === 0,
    custodyAccepted:
      rejected.length === 0 && verdicts.some((v) => v.kind === 'accepted'),
    verdicts,
    rejected,
  };
}
