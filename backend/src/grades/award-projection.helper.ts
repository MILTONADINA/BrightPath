import type {
  AwardConsent,
  AwardStatus,
} from './recognition-disclosure.helper';

/**
 * FR-021 / US-90.11 (BP-BLUEPRINT-0589-001): the closed element vocabulary of an award
 * rule and the outcome of one projection. Pure: no persistence. A GPA value is not an
 * input to any function here, so reaching a GPA cannot recognise an award.
 */

export const AWARD_RULE_VALUES = {
  eligibility: ['approved_award_decision'],
  exclusions: ['withdrawn_or_pending'],
  ties: ['not_ranked'],
  correction: ['linked_correction'],
  consent: ['granted_required'],
  audience: ['issuer_transcript'],
  publication: ['on_approved_decision'],
} as const;

export type AwardRuleElement = keyof typeof AWARD_RULE_VALUES;

export type AwardRuleValues = {
  [K in AwardRuleElement]: (typeof AWARD_RULE_VALUES)[K][number];
};

export const AWARD_AUDIENCE = 'issuer_transcript';

export type AwardWithheldReason = 'no_approved_award' | 'consent_not_granted';

export interface AwardProjectionOutcome {
  outcome: 'recognised' | 'withheld';
  withheld_reason: AwardWithheldReason | null;
  published: boolean;
}

/**
 * Recognised only when the award decision in force is approved AND consent is granted
 * (FR-025 / FR-021). A pending or withdrawn decision is excluded; consent is never implied.
 */
export function awardProjectionOutcome(decision: {
  status: AwardStatus;
  consent: AwardConsent;
}): AwardProjectionOutcome {
  if (decision.status !== 'approved') {
    return {
      outcome: 'withheld',
      withheld_reason: 'no_approved_award',
      published: false,
    };
  }
  if (decision.consent !== 'granted') {
    return {
      outcome: 'withheld',
      withheld_reason: 'consent_not_granted',
      published: false,
    };
  }
  return { outcome: 'recognised', withheld_reason: null, published: true };
}
