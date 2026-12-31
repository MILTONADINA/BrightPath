/**
 * What a failed enrolment request means. `refused` is a definite no-effect
 * answer: the next send takes a new intent id (the server keeps a refused key as
 * indeterminate). `unknown` and `indeterminate` keep the intent id.
 */
export type FailureKind = 'unavailable' | 'unknown' | 'indeterminate' | 'refused';

export interface EnrolmentFailure {
  kind: FailureKind;
  code: string | null;
  message: string;
}

const RELEASE_CODES = new Set([
  'RELEASE.OPERATION.DISABLED',
  'RELEASE.AUTHORITY.UNAVAILABLE',
  'RELEASE_AUTHORITY_UNAVAILABLE',
]);

const INTENT_USED = 'This request was already used for different details. Check them and send again.';

const BY_CODE: Readonly<Record<string, string>> = {
  ENROLMENT_PREREQUISITE_NOT_CONFIGURED: 'The school has no published prerequisite policy yet.',
  ENROLMENT_PREREQUISITE_KIND_NOT_CONFIGURED: "The school's published policy does not list this kind.",
  ENROLMENT_PREREQUISITE_NOT_AUTHORIZED:
    "The record is not an unused authorization for this learner at this school, or the learner's status does not allow enrolment.",
  ENROLMENT_DUPLICATE_ACTIVE: 'This learner is already enrolled in this class.',
  ENROLMENT_COHORT_NOT_CURRENT: 'This class is no longer the current version. Choose it again.',
  ENROLMENT_COHORT_FULL: 'This class has no free seat.',
  ENROLMENT_PERIOD_NOT_OPEN: "The class's academic period is not open for enrolment.",
  ENROLMENT_INTENT_REUSED: INTENT_USED,
  IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST: INTENT_USED,
  ENROLMENT_CONFLICT: 'Another change got there first. Check the learner and send again.',
  ENROLMENT_APPLICATION_DECISION_REQUIRED:
    'The application still needs a decision, an offer and an acceptance before enrolment.',
};

const BY_STATUS: Readonly<Record<number, string>> = {
  400: 'The server did not accept these values.',
  403: 'You are not authorised to do this at this school.',
  404: 'The learner or class was not found at this school.',
};

function codeOf(data: unknown): string | null {
  const body = data as { code?: unknown; error?: { code?: unknown } } | null | undefined;
  const code = body?.error?.code ?? body?.code;
  return typeof code === 'string' ? code : null;
}

export function enrolmentFailure(error: unknown): EnrolmentFailure {
  const response = (error as { response?: { status?: number; data?: unknown } } | null)?.response;
  const status = response?.status ?? 0;
  const code = codeOf(response?.data);
  if (code && RELEASE_CODES.has(code)) {
    return { kind: 'unavailable', code, message: 'This is not available in this release.' };
  }
  if (code === 'IDEMPOTENCY_OUTCOME_INDETERMINATE') {
    return {
      kind: 'indeterminate',
      code,
      message:
        'An earlier send of this request has no recorded outcome. Check whether it was saved before starting a new request.',
    };
  }
  const inProgress = status === 409 && (code === null || code === 'CONFLICT');
  if (status === 0 || status >= 500 || status === 408 || status === 429 || inProgress) {
    return {
      kind: 'unknown',
      code: code ?? (status ? `HTTP ${status}` : null),
      message: "We don't know whether this was saved. Send it again: the same request is not applied twice.",
    };
  }
  return {
    kind: 'refused',
    code: code ?? `HTTP ${status}`,
    message: (code ? BY_CODE[code] : undefined) ?? BY_STATUS[status] ?? 'The request was refused.',
  };
}
