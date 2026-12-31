export const ENROL_COPY = {
  title: 'Enrol Learner',
  intro:
    'Choose a learner and a class. Saving records that the learner is authorized on the prerequisite kind you enter, then creates the class membership.',
  deniedTitle: 'Not available',
  denied: 'You do not have access to enrol learners.',
  noSchool: 'No single school could be determined for your account.',
  offline: 'This needs a connection. Nothing is saved on this device.',
  loadFailed: 'Could not load. Try again.',
  notInRelease: "This is not available in your school's release.",
  retry: 'Retry',
  loading: 'Loading',
  search: 'Search learners by name or admission number',
  learner: 'Learner',
  noLearners: 'No learners match this search.',
  moreLearners: 'More learners match. Narrow the search to find the one you need.',
  cohort: 'Class (level)',
  noCohorts: 'No published classes yet. Publish one under Classes and Cohorts.',
  moreCohorts: 'Only the first 1,000 classes are listed.',
  kind: 'Prerequisite kind code',
  kindHelp: "A kind your school's published policy names, for example ACCEPTED_OFFER",
  effective: 'Effective from',
  choose: 'Choose one',
  save: 'Enrol learner',
  saving: 'Saving…',
  another: 'Enrol another learner',
  enrolled: (date: string, status: string) =>
    `Learner enrolled. Membership recorded from ${date}, status ${status}.`,
  unconfirmed:
    'Not confirmed: the answer did not arrive. Press Enrol learner again with the same details; it will not enrol twice.',
  refused: 'The learner was not enrolled. Check the details and try again.',
} as const;

const REFUSALS: Record<string, string> = {
  ENROLMENT_PREREQUISITE_NOT_CONFIGURED:
    'The school has no published prerequisite policy. Publish one below, then try again.',
  ENROLMENT_PREREQUISITE_KIND_NOT_CONFIGURED:
    "The published policy does not name that prerequisite kind.",
  ENROLMENT_PREREQUISITE_NOT_AUTHORIZED:
    'The prerequisite could not be used. Try again to record a new one.',
  ENROLMENT_APPLICATION_DECISION_REQUIRED:
    'An undecided application cannot be enrolled. Record the decision, offer and acceptance first.',
  ENROLMENT_DUPLICATE_ACTIVE: 'This learner is already enrolled in this class.',
  ENROLMENT_COHORT_NOT_CURRENT: 'This class was changed. Reload and choose it again.',
  ENROLMENT_COHORT_FULL: 'This class has no remaining seat.',
  ENROLMENT_PERIOD_NOT_OPEN: 'The academic period of this class is not open.',
  ENROLMENT_INTENT_REUSED: 'These details changed during saving. Try again.',
  ENROLMENT_CONFLICT: 'Another change happened at the same time. Try again.',
};

export function refusalText(code: string | null): string {
  return (code && REFUSALS[code]) || ENROL_COPY.refused;
}
