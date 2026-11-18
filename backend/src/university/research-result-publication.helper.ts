/**
 * BPB-RESEARCH-SUPERVISION FR-016 / FR-017 / US-77.9 / US-77.10 - research result,
 * award consumption and publication provenance.
 *
 * Pure verdicts. A ResearchResult is an immutable, source-bound board decision:
 * a correction is a superseding version, never an edit. Board approval records the
 * result only; an award is granted only where the approved programme rule says the
 * graduation projection consumes the result AND every graduation prerequisite is
 * complete. A missing or unconfigured rule keeps the award pending, never granted.
 *
 * A PublicationRecord keeps the identifier, contributor roles, venue and provenance
 * separately from academic status. Its default provenance is UNVERIFIED. BrightPath
 * never claims that it published or validated the work, and public disclosure needs
 * its own grant.
 *
 * Spec: features/feature-77-research-supervision.md FR-016, FR-017, US-77.9,
 * US-77.10, O-77-6 (publication provenance user-asserted and labelled).
 */

import { EXAMINATION_CODES } from './research-examination.helper';

// ----------------------------------------------------------- research result (FR-016)

export interface ResearchResultVersion {
  readonly version: number;
  readonly outcomeLabel: string;
  readonly reasons: readonly {
    readonly text: string;
    readonly sourceRef: string;
  }[];
  readonly issuedBy: string;
}

export type ResearchResultVerdict =
  | {
      readonly ok: true;
      readonly version: number;
      readonly mutatesPrior: false;
    }
  | { readonly ok: false; readonly code: string };

/**
 * Issues the next immutable result version. Only the current, authorised board may
 * issue; every reason must cite its source; the decision must already exist.
 */
export function evaluateResearchResult(
  prior: readonly ResearchResultVersion[],
  input: {
    readonly issuerIsCurrentBoard: boolean;
    readonly boardAuthorityActive: boolean;
    readonly decisionRecorded: boolean;
    readonly outcomeLabel: string;
    readonly reasons: readonly {
      readonly text: string;
      readonly sourceRef: string;
    }[];
  },
): ResearchResultVerdict {
  if (!input.issuerIsCurrentBoard || !input.boardAuthorityActive) {
    return { ok: false, code: EXAMINATION_CODES.AUTHORITY_MISSING };
  }
  if (!input.decisionRecorded)
    return { ok: false, code: EXAMINATION_CODES.OUTCOME_NOT_ISSUED };
  const reasoned =
    input.reasons.length > 0 &&
    input.reasons.every(
      (reason) => reason.text.trim() !== '' && reason.sourceRef.trim() !== '',
    );
  if (!reasoned) return { ok: false, code: EXAMINATION_CODES.REASON_REQUIRED };
  const next =
    prior.length === 0
      ? 1
      : Math.max(...prior.map((result) => result.version)) + 1;
  return { ok: true, version: next, mutatesPrior: false };
}

export interface GraduationRule {
  /** Null means not decided: the award stays pending (no default). */
  readonly consumesResearchResult: boolean | null;
}

export interface AwardProjection {
  readonly awardGranted: boolean;
  readonly reason:
    | 'consumed_and_prerequisites_complete'
    | 'rule_does_not_consume'
    | 'prerequisites_incomplete'
    | 'rule_not_configured';
}

/** Research approval alone never grants an award (FR-016, US-77.9). */
export function projectAwardFromResearch(
  rule: GraduationRule | null,
  prerequisitesComplete: boolean,
): AwardProjection {
  if (rule === null || rule.consumesResearchResult === null) {
    return { awardGranted: false, reason: 'rule_not_configured' };
  }
  if (!rule.consumesResearchResult)
    return { awardGranted: false, reason: 'rule_does_not_consume' };
  if (!prerequisitesComplete)
    return { awardGranted: false, reason: 'prerequisites_incomplete' };
  return { awardGranted: true, reason: 'consumed_and_prerequisites_complete' };
}

// ----------------------------------------------------------- publication (FR-017)

export const PUBLICATION_PROVENANCE = [
  'UNVERIFIED',
  'VERIFIED_BY_CONFIGURED_SOURCE',
] as const;
export type PublicationProvenance = (typeof PUBLICATION_PROVENANCE)[number];

export interface PublicationInput {
  readonly identifier: {
    readonly kind: 'doi' | 'citation';
    readonly value: string;
  };
  readonly contributorRoles: readonly string[];
  readonly venue: string;
  /** Set only when a configured verified source confirmed the record. */
  readonly verifiedSource: string | null;
  readonly disclosureGrant: {
    readonly purpose: 'public_disclosure';
    readonly active: boolean;
  } | null;
}

export type PublicationVerdict =
  | {
      readonly ok: true;
      readonly provenance: PublicationProvenance;
      readonly label: string;
      readonly publicDisclosureAllowed: boolean;
    }
  | { readonly ok: false; readonly code: 'IDENTIFIER_INVALID' };

const DOI_PATTERN = /^10\.\d{4,9}\/\S+$/;

/** Records a publication. Default provenance is UNVERIFIED and disclosure needs its own grant. */
export function evaluatePublicationRecord(
  input: PublicationInput,
): PublicationVerdict {
  if (
    input.identifier.kind === 'doi' &&
    !DOI_PATTERN.test(input.identifier.value)
  ) {
    return { ok: false, code: 'IDENTIFIER_INVALID' };
  }
  const verified =
    input.verifiedSource !== null && input.verifiedSource.trim() !== '';
  const provenance: PublicationProvenance = verified
    ? 'VERIFIED_BY_CONFIGURED_SOURCE'
    : 'UNVERIFIED';
  return {
    ok: true,
    provenance,
    label: verified
      ? `Verified by ${input.verifiedSource}`
      : 'Author-asserted; not verified by BrightPath',
    publicDisclosureAllowed:
      input.disclosureGrant?.purpose === 'public_disclosure' &&
      input.disclosureGrant.active,
  };
}

// A negated phrase ("not verified by BrightPath") is a disclaimer, not a claim.
const CLAIM_PATTERN =
  /(?<!not )(published|validated|verified|endorsed) by BrightPath/i;

/** Copy guard: no text may claim BrightPath published or validated the work. */
export function containsPublicationClaim(text: string): boolean {
  return CLAIM_PATTERN.test(text);
}
