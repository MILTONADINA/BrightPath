/**
 * FR-025 / US-90.13 (BP-BLUEPRINT-0591-001): a recognition field (for example
 * an honours label) appears on a transcript only when ALL of these hold:
 *   - an approved award decision exists (not pending, not withdrawn);
 *   - the learner's consent for disclosure is granted (never implied by
 *     completing the programme);
 *   - the issuer's disclosure policy names that exact field.
 * Otherwise the award stays a private projection and is withheld from the
 * transcript with a reason. Pure: no persistence, no default policy.
 */

export type AwardStatus = 'approved' | 'pending' | 'withdrawn';
export type AwardConsent = 'granted' | 'not_recorded' | 'withdrawn';

export interface AwardDecisionRecord {
  award_code: string;
  status: AwardStatus;
  consent: AwardConsent;
}

export interface IssuerDisclosurePolicy {
  issuer_id: string;
  schema_version: number;
  disclosed_recognition_fields: readonly string[];
}

export type RecognitionWithheldReason =
  | 'no_approved_award'
  | 'consent_not_granted'
  | 'disclosure_not_authorized'
  | 'policy_not_configured';

export interface RecognitionDecision {
  /** Fields that may appear on the transcript. */
  published: string[];
  /** Awards kept private, with the reason they were not published. */
  withheld: Array<{ award_code: string; reason: RecognitionWithheldReason }>;
}

/**
 * Decide which recognition fields a transcript may carry. Completion of a
 * programme is not an input: no award decision means nothing is published.
 */
export function decideRecognitionFields(input: {
  awards: readonly AwardDecisionRecord[];
  policy: IssuerDisclosurePolicy | null | undefined;
}): RecognitionDecision {
  const decision: RecognitionDecision = { published: [], withheld: [] };
  if (!input.policy) {
    for (const award of input.awards) {
      decision.withheld.push({
        award_code: award.award_code,
        reason: 'policy_not_configured',
      });
    }
    return decision;
  }
  const authorized = new Set(input.policy.disclosed_recognition_fields);
  for (const award of input.awards) {
    if (award.status !== 'approved') {
      decision.withheld.push({
        award_code: award.award_code,
        reason: 'no_approved_award',
      });
    } else if (award.consent !== 'granted') {
      decision.withheld.push({
        award_code: award.award_code,
        reason: 'consent_not_granted',
      });
    } else if (!authorized.has(award.award_code)) {
      decision.withheld.push({
        award_code: award.award_code,
        reason: 'disclosure_not_authorized',
      });
    } else {
      decision.published.push(award.award_code);
    }
  }
  return decision;
}
