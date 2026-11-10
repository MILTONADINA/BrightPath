import { ConductGateError } from './conduct-errors';

/**
 * FR-010 / FR-011 / US-60.4 (BP-BLUEPRINT-0739-001, 0743-001, 0743-FINDING-001).
 * A finding is refused until accessible notice, a meaningful response
 * opportunity and an authorized advocate (or an approved exception) are
 * evidenced. Absence is never inferred as waiver. Each allegation gets its own
 * decision with reasons under the approved proof standard.
 */
export interface HearingPanelMember {
  memberId: string;
  conflicted: boolean;
  current: boolean;
}

export interface HearingAllegationDecision {
  allegationId: string;
  decision: 'substantiated' | 'not_substantiated' | 'dismissed';
  reasons: string;
  proofStandardMet: boolean;
  dissent?: string | null;
}

/** The fair-process facts evidenced for a hearing (FR-010, FR-006). */
export interface FairProcessFacts {
  noticeDelivered: boolean;
  accessibleNotice: boolean;
  responseOpportunityGiven: boolean;
  accommodationRequired: boolean;
  accommodationProvided: boolean;
  advocatePresent: boolean;
  /** Approved exception id, only when the fair-process condition is waived by policy. */
  approvedExceptionId?: string | null;
}

export interface HearingFinalizeInput extends FairProcessFacts {
  panel: readonly HearingPanelMember[];
  proofStandard: string | null;
  allegations: readonly HearingAllegationDecision[];
}

export interface HearingFinding {
  allegationId: string;
  decision: HearingAllegationDecision['decision'];
  reasons: string;
  dissent: string | null;
  /** Only a substantiated allegation is a finding of conduct. */
  guiltFound: boolean;
}

/** Refuse finalization until every fair-process condition is evidenced. */
export function assertFairProcessForFinding(input: FairProcessFacts): void {
  const hasException =
    typeof input.approvedExceptionId === 'string' &&
    input.approvedExceptionId.trim() !== '';
  if (!hasException) {
    if (!input.noticeDelivered || !input.accessibleNotice) {
      throw new ConductGateError(
        'NOTICE_MISSING',
        'Accessible notice must be evidenced before a finding',
      );
    }
    if (!input.responseOpportunityGiven) {
      throw new ConductGateError(
        'NOTICE_MISSING',
        'A meaningful response opportunity must be evidenced',
      );
    }
    if (!input.advocatePresent) {
      throw new ConductGateError(
        'ADVOCATE_UNAVAILABLE',
        'An authorized advocate must be present or an exception approved',
      );
    }
  }
  if (input.accommodationRequired && !input.accommodationProvided) {
    throw new ConductGateError(
      'ACCOMMODATION_MISSING',
      'A required accommodation must be provided before a finding',
    );
  }
}

/** Refuse a conflicted or stale decision maker (impartial current authority). */
export function assertImpartialPanel(
  panel: readonly HearingPanelMember[],
): void {
  if (panel.length === 0) {
    throw new ConductGateError(
      'PANEL_CONFLICT',
      'A decision panel is required',
    );
  }
  if (panel.some((member) => member.conflicted || !member.current)) {
    throw new ConductGateError(
      'PANEL_CONFLICT',
      'Every panel member must be unconflicted and current',
    );
  }
}

/**
 * Issue one reasoned decision per allegation. A substantiated decision needs
 * the proof standard met; an unsupported allegation or a dismissal cannot yield
 * guilt and cannot sanction.
 */
export function decideAllegations(
  input: HearingFinalizeInput,
): HearingFinding[] {
  assertFairProcessForFinding(input);
  assertImpartialPanel(input.panel);
  if (input.proofStandard === null || input.proofStandard.trim() === '') {
    throw new ConductGateError(
      'POLICY_MISSING',
      'The approved proof standard is required to decide',
    );
  }
  if (input.allegations.length === 0) {
    throw new ConductGateError('REASONS_MISSING', 'No allegation to decide');
  }
  return input.allegations.map((item) => {
    if (item.reasons.trim() === '') {
      throw new ConductGateError(
        'REASONS_MISSING',
        'Each allegation decision needs reasons',
      );
    }
    if (item.decision === 'substantiated' && !item.proofStandardMet) {
      throw new ConductGateError(
        'PROOF_NOT_MET',
        'A substantiated decision needs the proof standard met',
      );
    }
    return {
      allegationId: item.allegationId,
      decision: item.decision,
      reasons: item.reasons,
      dissent: item.dissent ?? null,
      guiltFound: item.decision === 'substantiated',
    };
  });
}
