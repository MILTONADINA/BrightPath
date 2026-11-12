/**
 * BPB-RESEARCH-SUPERVISION FR-001 / FR-002 / US-77.1 - separate research authorities.
 *
 * Pure fail-closed verdicts. A research proposal approval is ONE authority; it
 * never authorises participant or data collection, IP disclosure, supervision,
 * examination, a competency award or an employer/accreditor attestation. Each
 * dependent action names the exact authority kind it needs; a grant of one kind
 * never satisfies another, and a denial lists every still-missing decision so the
 * pending state can name it.
 *
 * No Prisma, no Nest, no clock: callers pass the grants already loaded with
 * tenant and school predicates and the instant to check against.
 *
 * Spec: features/feature-77-research-supervision.md FR-001, FR-002, US-77.1.
 */

/** Authority kinds that are never implied by one another. */
export const RESEARCH_AUTHORITY_KINDS = [
  'proposal',
  'ethics',
  'safety',
  'supervision',
  'examination',
  'ip_disclosure',
  'competency',
  'employer_attestation',
  'award',
] as const;
export type ResearchAuthorityKind = (typeof RESEARCH_AUTHORITY_KINDS)[number];

/** Dependent actions and the exact authority kinds each one requires (FR-002). */
export const RESEARCH_ACTION_REQUIREMENTS = {
  collect_participant_data: ['ethics', 'safety'],
  disclose_ip: ['ip_disclosure'],
  supervise: ['supervision'],
  examine: ['examination'],
  award_competency: ['competency'],
  attest_employer: ['employer_attestation'],
  grant_award: ['award'],
} as const satisfies Record<string, readonly ResearchAuthorityKind[]>;
export type ResearchAction = keyof typeof RESEARCH_ACTION_REQUIREMENTS;

export interface ResearchAuthorityGrant {
  readonly kind: ResearchAuthorityKind;
  readonly projectId: string;
  readonly state: 'active' | 'suspended' | 'revoked';
  readonly validFrom: number;
  readonly validTo: number | null;
  /** Exact proposal version the grant binds (null for kinds with no version). */
  readonly proposalVersion: number | null;
}

export type ResearchAuthorityVerdict =
  | { readonly allowed: true }
  | {
      readonly allowed: false;
      readonly code: 'AUTHORITY_MISSING';
      /** Every separate decision still required, so the pending state can name it. */
      readonly missing: readonly ResearchAuthorityKind[];
      readonly pendingDecision: ResearchAuthorityKind;
    };

/** A grant counts only when it is active, for this project, in its window. */
export function isGrantCurrent(
  grant: ResearchAuthorityGrant,
  projectId: string,
  nowMs: number,
): boolean {
  if (grant.projectId !== projectId || grant.state !== 'active') return false;
  if (nowMs < grant.validFrom) return false;
  return grant.validTo === null || nowMs < grant.validTo;
}

/**
 * Decides one dependent action. Denies (before any effect) unless every kind the
 * action requires has its own current grant for this project. The denial names
 * each missing kind; a proposal grant never appears as a substitute.
 */
export function evaluateResearchAction(
  action: ResearchAction,
  projectId: string,
  grants: readonly ResearchAuthorityGrant[],
  nowMs: number,
): ResearchAuthorityVerdict {
  const required: readonly ResearchAuthorityKind[] =
    RESEARCH_ACTION_REQUIREMENTS[action];
  const missing = required.filter(
    (kind) =>
      !grants.some(
        (grant) =>
          grant.kind === kind && isGrantCurrent(grant, projectId, nowMs),
      ),
  );
  if (missing.length === 0) return { allowed: true };
  return {
    allowed: false,
    code: 'AUTHORITY_MISSING',
    missing,
    pendingDecision: missing[0],
  };
}

/**
 * Research families (FR-001). Each is a separate authority; none is active by
 * default and the chapter examples activate nothing. BP-RESEARCH-001 and
 * BP-TVET-COMPETENCY-001 stay nonterminal candidates.
 */
export const RESEARCH_FAMILY_CANDIDATES = {
  'BP-RESEARCH-001': 'candidate',
  'BP-TVET-COMPETENCY-001': 'candidate',
} as const;

/** Activated families come only from an explicit, versioned profile list. */
export function isResearchFamilyActive(
  family: keyof typeof RESEARCH_FAMILY_CANDIDATES,
  activatedByProfile: readonly string[],
): boolean {
  return activatedByProfile.includes(family);
}
