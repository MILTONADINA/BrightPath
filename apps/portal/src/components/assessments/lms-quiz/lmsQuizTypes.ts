/**
 * Feature 70 (BPB-LMS-QUIZ-JOURNEY), US-70.1 portal half: wire types and copy.
 * Shapes mirror backend/src/assessments/dto/lms-quiz-journey.dto.ts. Responses carry status and
 * timing only: never questions, answer keys or learner data.
 */

/** LmsQuizJourneyQuizSummaryDto */
export interface LmsQuizSummary {
  quiz_id: string;
  publication_id: string;
  version_no: number;
  window_opens_at: string;
  window_closes_at: string;
}

/** Keyset page returned by GET /lms/quizzes (default 25, max 100). */
export interface LmsQuizPage {
  items: LmsQuizSummary[];
  next_cursor: string | null;
}

/** LmsQuizJourneyPublicationDto */
export interface LmsQuizPublication {
  id: string;
  quiz_id: string;
  version_no: number;
  cohort_size: number;
  window_opens_at: string;
  window_closes_at: string;
  timezone: string;
  question_count: number;
  published_at: string;
}

/** The five readiness checks the Publish dialog must show (spec Screen Requirements). */
export const LMS_READINESS_CLASSES = ['accessibility', 'policy', 'window', 'authority', 'cohort'] as const;
export type LmsReadinessClass = (typeof LMS_READINESS_CLASSES)[number];

/** One reason from LMS.QUIZ.NOT_PUBLISHABLE details.reasons[]. `class` may be outside the five (e.g. `mode`). */
export interface LmsPublishReason {
  class: string;
  detail: string;
  ref?: string;
}

export type LmsCheckState = 'unchecked' | 'pass' | 'fail';

export interface LmsReadinessCheck {
  state: LmsCheckState;
  reasons: LmsPublishReason[];
}

/**
 * Readiness of one quiz for publication. `cohortSize` is null until the server states it.
 * `extraReasons` holds failing reasons whose class is not one of the five (always a failure).
 */
export interface LmsQuizReadiness {
  checks: Record<LmsReadinessClass, LmsReadinessCheck>;
  extraReasons: LmsPublishReason[];
  cohortSize: number | null;
}

/**
 * Inputs the publish request needs that no current route supplies (draft base version and
 * school calendar version). Null keeps Publish disabled (deny by default; open question).
 */
export interface LmsQuizPublishContext {
  baseVersion: number;
  calendarVersionId: string;
}

export interface LmsQuizPublishInput {
  quizId: string;
  organizationId: string;
  intentId: string;
  baseVersion: number;
  windowOpensLocal: string;
  windowClosesLocal: string;
  timezone: string;
  calendarVersionId: string;
}

export function uncheckedReadiness(): LmsQuizReadiness {
  const checks = {} as Record<LmsReadinessClass, LmsReadinessCheck>;
  for (const c of LMS_READINESS_CLASSES) checks[c] = { state: 'unchecked', reasons: [] };
  return { checks, extraReasons: [], cohortSize: null };
}

/**
 * Builds readiness from a QUIZ_NOT_PUBLISHABLE refusal. The server reports every failing reason
 * together, so a named class without a reason passed for that request.
 */
export function readinessFromRefusal(reasons: LmsPublishReason[]): LmsQuizReadiness {
  const readiness = uncheckedReadiness();
  for (const c of LMS_READINESS_CLASSES) {
    const own = reasons.filter((r) => r.class === c);
    readiness.checks[c] = { state: own.length > 0 ? 'fail' : 'pass', reasons: own };
  }
  readiness.extraReasons = reasons.filter(
    (r) => !(LMS_READINESS_CLASSES as readonly string[]).includes(r.class),
  );
  return readiness;
}

export function allChecksPass(readiness: LmsQuizReadiness): boolean {
  return (
    readiness.extraReasons.length === 0 &&
    LMS_READINESS_CLASSES.every((c) => readiness.checks[c].state === 'pass')
  );
}

/** English only in release 1 (OWNER-UX-001); externalised here for later locales. */
export const LMS_QUIZ_COPY = {
  tab: 'Quizzes',
  listTitle: 'Published quizzes',
  empty: 'No quizzes available.',
  notAvailable: 'This area is not available.',
  loadError: 'We could not load quizzes. Check your connection and try again.',
  retry: 'Try again',
  loadMore: 'Load more quizzes',
  publishAction: 'Publish new version',
  dialogTitle: 'Publish quiz',
  readinessTitle: 'Readiness checks',
  readinessUnknown:
    'Readiness cannot be checked here yet, so publishing is turned off. Nothing has been published.',
  contextUnknown:
    'The quiz draft version and school calendar version are not available here yet, so publishing is turned off.',
  timezoneMissing: 'The school time zone is not set. Ask an administrator to set it before publishing.',
  opensLabel: 'Opens (school time)',
  closesLabel: 'Closes (school time)',
  publish: 'Publish',
  confirm: 'Confirm and publish',
  back: 'Back',
  cancel: 'Cancel',
  close: 'Close',
  refusedSummary: 'The quiz cannot be published yet. Fix the failed checks below, then try again.',
  stale: 'This quiz changed since you opened it. Reload and try again.',
  indeterminate:
    'We could not confirm the publication. Check the quiz list before trying again; trying again is safe.',
  genericError: 'Publishing failed. Nothing was published. Try again later.',
  published: (n: number) => `Published to ${n} ${n === 1 ? 'learner' : 'learners'}.`,
  confirmBody: (cohort: number, opens: string, closes: string, tz: string) =>
    `This publishes one version to ${cohort} ${cohort === 1 ? 'learner' : 'learners'}. ` +
    `It opens ${opens} and closes ${closes} (school time, ${tz}). A published version cannot be changed.`,
} as const;

export const LMS_CHECK_LABELS: Record<LmsReadinessClass, string> = {
  accessibility: 'Accessibility',
  policy: 'Approved policies',
  window: 'Availability window',
  authority: 'Your assignment and permission',
  cohort: 'Cohort',
};

export const LMS_CHECK_STATE_TEXT: Record<LmsCheckState, string> = {
  unchecked: 'Not checked',
  pass: 'Passed',
  fail: 'Failed',
};

/** Plain-language copy for server reason details; the stable code is always shown beside it. */
export const LMS_REASON_COPY: Record<string, string> = {
  NO_QUESTIONS: 'The quiz has no questions.',
  MISSING_ACCESSIBLE_ALTERNATIVE: 'A question has no accessible alternative. Add one to that question.',
  POLICY_NOT_APPROVED: 'A selected policy is not approved. Choose an approved policy.',
  POLICY_STALE: 'A selected policy is no longer current. Choose its current version.',
  POLICY_VALUE_MISSING: 'An approved policy value is missing.',
  WINDOW_AMBIGUOUS: 'The window time does not exist or occurs twice in the school time zone. Choose another time.',
  WINDOW_INVERTED: 'The window closes before it opens.',
  WINDOW_CLOSED: 'The window has already closed.',
  ASSIGNMENT_STALE: 'You are no longer assigned to teach this class and subject.',
  CAPABILITY_MISSING: 'You do not have permission to publish quizzes.',
  COHORT_EMPTY: 'No learners are currently enrolled in this class.',
  COHORT_TOO_LARGE: 'The class is too large to publish to in one step.',
  MODE_NOT_APPROVED: 'An assessment mode on this quiz is not approved.',
};

export function reasonText(reason: LmsPublishReason): string {
  return LMS_REASON_COPY[reason.detail] ?? 'The server refused this check.';
}
