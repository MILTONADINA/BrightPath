/**
 * For specs that exercise a profile or release business rule: the authority
 * preconditions of an operator write already hold (feature 30 FR-061, FR-063).
 * The preconditions themselves are proven by the authority-source specs.
 */
import type { CohortProfilesStepUpPort } from '../cohort-profiles-capability.port';
import type { OperatorDrafterSource } from '../operator-draft.helper';

export const steppedUp: CohortProfilesStepUpPort = {
  hasFreshElevation: () => Promise.resolve(true),
};

export const draftedByAnother: OperatorDrafterSource = {
  drafterFor: () => Promise.resolve('another-operator'),
};
