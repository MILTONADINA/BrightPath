/** English only in this profile; kept in one place for later externalisation. */
export const EXISTING_RECORD_KIND = 'EXISTING_LEARNER_RECORD';

export const PLACE_REASONS: Record<string, string> = {
  ENROLMENT_DUPLICATE_ACTIVE: 'Already placed in a class this year.',
  ENROLMENT_COHORT_FULL: 'The class is full. Choose another class for this learner.',
  ENROLMENT_PREREQUISITE_KIND_NOT_CONFIGURED: 'The published policy does not list EXISTING_LEARNER_RECORD.',
  ENROLMENT_PREREQUISITE_NOT_CONFIGURED: 'No enrolment prerequisite policy is published.',
  ENROLMENT_PREREQUISITE_NOT_AUTHORIZED: 'This learner record cannot take a place in its current status.',
};

export const NOT_FINISHED =
  'Placing is not confirmed as finished. Press the button again: the same request is sent and nobody is placed twice.';

export const REASON_FALLBACK = 'Not placed. Check the learner record and try again.';
