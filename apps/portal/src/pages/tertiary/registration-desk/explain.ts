/** Every refusal the screen can meet, in words the person can act on. */
const BY_CODE: Record<string, string> = {
  'SECURITY.STEP_UP.REQUIRED': 'Confirm your second factor, then try again.',
  'TERTIARY.REGISTRATION.CAPABILITY_REQUIRED':
    'You do not hold the course registration grant at this school.',
  'TERTIARY.REGISTRATION.OWN_RECORD_REFUSED': 'You cannot register your own learner record.',
  REGISTRATION_PERIOD_NOT_FOUND: 'No published registration period covers this year and semester.',
  REGISTRATION_WINDOW_CLOSED: 'The registration window is closed.',
  REGISTRATION_POLICY_UNCONFIGURED: 'The school has not published a registration policy.',
  REGISTRATION_PREDICATE_REFUSED: 'A requirement is not met. Check eligibility again.',
  REGISTRATION_CAPACITY_FULL: 'A chosen course is full.',
  REGISTRATION_CAPACITY_CHANGED: 'Course places changed. Check eligibility again.',
  REGISTRATION_ALREADY_RESERVED: 'The learner already holds a place on a chosen course.',
  REGISTRATION_CHANGED_CONCURRENTLY: 'Someone else changed this registration. Check again.',
  REGISTRATION_VERSION_CHANGED: 'Published information changed. Check eligibility again.',
  STALE_REGISTRATION_BASE: 'This learner’s registration changed. Check eligibility again.',
  REGISTRATION_INTENT_REUSED: 'This request was already used with other details.',
  STUDENT_NOT_FOUND: 'The learner was not found at this school.',
};

export const FAILING: Record<string, string> = {
  authority: 'No authority to register this course',
  membership: 'The learner’s programme membership does not allow it',
  window: 'Outside the registration window',
  prerequisite: 'A prerequisite is not passed',
  corequisite: 'A corequisite is missing',
  repeat: 'Repeating this course is not allowed',
  load: 'The load limit would be exceeded',
  accommodation: 'An accommodation claim is missing or out of date',
  timetable_collision: 'The timetable clashes',
};

export function explain(error: unknown): string {
  const response = (error as { response?: { status?: number; data?: unknown } })?.response;
  const body = response?.data as { code?: string; error?: { code?: string } } | undefined;
  const code = body?.error?.code ?? body?.code;
  if (code && BY_CODE[code]) return BY_CODE[code];
  switch (response?.status) {
    case 403:
      return 'You are not allowed to do this here.';
    case 404:
      return 'The record was not found at this school.';
    case 409:
      return 'The records changed. Check eligibility again.';
    case 422:
      return 'A requirement is not met. Check eligibility again.';
    case undefined:
      return 'No answer arrived. Retrying sends the same request once only.';
    default:
      return (response?.status ?? 500) >= 500
        ? 'The service failed. Retrying sends the same request once only.'
        : 'The request was refused.';
  }
}

/** A definite refusal: the stored request is not sent again. */
export function isDefiniteRefusal(error: unknown): boolean {
  const status = (error as { response?: { status?: number } })?.response?.status;
  return status !== undefined && status >= 400 && status < 500 && status !== 429;
}
