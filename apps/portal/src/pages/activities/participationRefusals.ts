/**
 * Plain-language explanations of the typed participation refusals (US-03.2,
 * BP-ACTIVITY-PARTICIPATION-RECORD-001; feature 03 Screen Requirements:
 * "refusal rows explaining CONSENT_MISSING / CUSTODY_UNRESOLVED /
 * NOT_ELIGIBLE in plain language"). Codes come from
 * backend/src/common/errors/error-codes.ts (ACTIVITY.PARTICIPATION.*).
 * The text never states or implies a judgment about the learner.
 */
import { hasErrorCode } from './activitiesApi';

export type ParticipationRefusalCode = 'CONSENT_MISSING' | 'CUSTODY_UNRESOLVED' | 'NOT_ELIGIBLE';

export const PARTICIPATION_REFUSAL_TEXT: Record<ParticipationRefusalCode, { title: string; detail: string }> = {
  CONSENT_MISSING: {
    title: 'Consent not on record',
    detail:
      'The school has no current consent for this learner to take part in this activity. Nothing was recorded. Once consent is recorded by the person responsible, try again.',
  },
  CUSTODY_UNRESOLVED: {
    title: 'Guardian responsibility not confirmed',
    detail:
      'Who can give permission for this learner is not confirmed yet, so the school cannot rely on any consent. Nothing was recorded. The school office needs to confirm it first.',
  },
  NOT_ELIGIBLE: {
    title: 'Not eligible for this activity',
    detail:
      'This learner does not meet the activity rules for this period (for example, the activity is for another class or term). Nothing was recorded. This is not a judgment about the learner.',
  },
};

const ORDER: ParticipationRefusalCode[] = ['CONSENT_MISSING', 'CUSTODY_UNRESOLVED', 'NOT_ELIGIBLE'];

export function participationRefusalCode(error: unknown): ParticipationRefusalCode | null {
  return ORDER.find((code) => hasErrorCode(error, code)) ?? null;
}
