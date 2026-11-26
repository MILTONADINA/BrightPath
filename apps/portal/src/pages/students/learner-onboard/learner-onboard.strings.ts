/**
 * BP-LEARNER-ONBOARD-001 screen copy. Plain, locale-neutral English
 * (OWNER-UX-001: English only in the first profile); whole sentences only.
 * Refusals are told apart by their stable code, never by HTTP status.
 */
export const LEARNER_ONBOARD_COPY = {
  title: 'Add one learner',
  intro:
    'Enter one learner from your existing roster. Check the details first; nothing is saved until you save the learner.',
  deniedTitle: 'Not available',
  denied: 'Adding a learner is not available to you. If you think this is wrong, ask your school administrator.',
  noSchool: 'Choose a school before adding a learner.',
  loading: 'Loading classes',
  noCohorts: 'This school has no published class to enrol a learner into yet.',
  cohortsTruncated: 'Not every class could be listed. Ask support if the class you need is missing.',
  cohortsFailed: 'The classes could not be loaded. Try again.',
  offline: 'You are offline. Nothing is checked or saved until you are back online.',
  learnerNumber: 'Learner number',
  firstName: 'First name',
  middleName: 'Middle name (optional)',
  lastName: 'Last name',
  dateOfBirth: 'Date of birth',
  gender: 'Sex or gender',
  cohort: 'Class',
  effectiveFrom: 'Start date',
  nameRequired: 'Enter a first name or a last name.',
  required: 'Fill in every required field.',
  validate: 'Check details',
  validating: 'Checking',
  commit: 'Save learner',
  committing: 'Saving',
  retry: 'Try again',
  valid: 'The details passed every check. Nothing has been saved yet.',
  validNew: 'A new learner record will be created.',
  validExisting: 'An existing learner with this number will be enrolled.',
  created: 'The learner was saved and enrolled.',
  reconciled: 'The learner with this number already existed and is now enrolled.',
  replayed: 'This learner was already saved. Nothing was done twice.',
  membershipStatus: 'Enrolment status:',
  addAnother: 'Add another learner',
  indeterminate:
    "We didn't get an answer, so we don't know if this was saved. Try again; it will not be saved twice.",
} as const;

export const LEARNER_ONBOARD_GENDER_LABELS = {
  male: 'Male',
  female: 'Female',
  other: 'Other',
  prefer_not_to_say: 'Prefer not to say',
} as const;

export interface LearnerOnboardRefusal {
  title: string;
  body: string;
}

const REFUSALS: Readonly<Record<string, LearnerOnboardRefusal>> = {
  LEARNER_ONBOARD_NUMBER_CONFLICT: {
    title: 'Learner number already used',
    body: 'This learner number belongs to a learner with different details. Check the number and the name.',
  },
  LEARNER_ONBOARD_STATUS_NOT_ENROLLABLE: {
    title: 'Learner cannot be enrolled',
    body: 'The learner with this number cannot be enrolled in their current status.',
  },
  LEARNER_ONBOARD_INTENT_REUSED: {
    title: 'Details changed',
    body: 'The details changed after they were sent. Check them again, then save.',
  },
  ENROLMENT_PREREQUISITE_NOT_CONFIGURED: {
    title: 'Enrolment is not set up',
    body: 'This school has no published enrolment policy yet. Ask your school administrator to publish one.',
  },
  ENROLMENT_PREREQUISITE_KIND_NOT_CONFIGURED: {
    title: 'Enrolment is not set up',
    body: 'The enrolment policy does not allow adding existing learners yet.',
  },
  ENROLMENT_DUPLICATE_ACTIVE: {
    title: 'Already enrolled',
    body: 'This learner already has an active enrolment for this period.',
  },
  ENROLMENT_COHORT_NOT_CURRENT: {
    title: 'Class not open',
    body: 'This class is not open on the start date. Choose another class or date.',
  },
  ENROLMENT_COHORT_FULL: { title: 'Class full', body: 'This class has no free place. Choose another class.' },
  ENROLMENT_CONFLICT: {
    title: 'Something changed',
    body: 'Someone else changed this enrolment while you were working. Check the details again.',
  },
};

/** The screen's answer to one refused call (code first; status only for the generic classes). */
export function learnerOnboardRefusal(code: string | null, status: number | null): LearnerOnboardRefusal {
  if (code && REFUSALS[code]) return REFUSALS[code];
  if (status === 400 || code?.startsWith('VALIDATION')) {
    return { title: 'Check the details', body: 'Some details were not accepted. Check them and try again.' };
  }
  if (status === 401 || status === 403) {
    return { title: 'Not permitted', body: LEARNER_ONBOARD_COPY.denied };
  }
  if (status === 404) {
    return { title: 'Class not found', body: 'This class was not found at your school. Reload the page.' };
  }
  return {
    title: 'Something went wrong',
    body: "We couldn't complete this. Try again. If it keeps happening, contact support.",
  };
}
