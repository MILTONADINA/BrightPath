/**
 * Classifies a backend failure for the feature-16 screens. Clients discriminate by
 * the error `code`, never by HTTP status alone (features/README.md item 4); status
 * is only a fallback when no code is present. Messages are plain and do not blame
 * the user, and denial wording does not reveal whether a record exists.
 */
export type EmploymentErrorKind =
  | 'offline'
  | 'denied'
  | 'conflicted'
  | 'gates'
  | 'conflict'
  | 'invalid'
  | 'unknown';

export interface ClassifiedError {
  kind: EmploymentErrorKind;
  code: string | null;
  missingGates: string[];
}

/** Codes that mean "this operation is not admitted for you right now". */
const DENIED_CODES = new Set([
  'RELEASE.OPERATION.DISABLED',
  'RELEASE.AUTHORITY.UNAVAILABLE',
  'RELEASE_AUTHORITY_UNAVAILABLE',
  'AUTH.FORBIDDEN',
  'FORBIDDEN',
  'EMPLOYMENT.RECORD.NOT_FOUND',
]);

/** Codes that mean "you are not independent of this matter"; another person must act. */
const CONFLICTED_CODES = new Set([
  'EMPLOYMENT.ACTOR.CONFLICTED',
  'APPEAL_DECIDING_ACTOR',
  'APPEAL_REVIEWER_CONFLICT',
  'RESTORATION_DECIDING_ACTOR',
]);

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

export function classifyEmploymentError(error: unknown): ClassifiedError {
  const base: ClassifiedError = { kind: 'unknown', code: null, missingGates: [] };
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return { ...base, kind: 'offline' };
  if (!isRecord(error)) return base;
  const response = isRecord(error.response) ? error.response : null;
  if (!response) {
    const network = error.code === 'ERR_NETWORK' || error.code === 'ECONNABORTED' || 'request' in error;
    return { ...base, kind: network ? 'offline' : 'unknown' };
  }

  const status = typeof response.status === 'number' ? response.status : 0;
  const body = isRecord(response.data) ? response.data : {};
  const envelope = isRecord(body.error) ? body.error : body;
  const code = typeof envelope.code === 'string' ? envelope.code : null;
  const details = isRecord(envelope.details) ? envelope.details : {};
  const missingGates = Array.isArray(details.missing_gates)
    ? details.missing_gates.filter((g): g is string => typeof g === 'string')
    : [];
  const withCode = { ...base, code, missingGates };

  if (code && CONFLICTED_CODES.has(code)) return { ...withCode, kind: 'conflicted' };
  if (code === 'EMPLOYMENT.DECISION.GATES_MISSING' || missingGates.length > 0) {
    return { ...withCode, kind: 'gates' };
  }
  if (code && DENIED_CODES.has(code)) return { ...withCode, kind: 'denied' };
  if (code === 'EMPLOYMENT.INTENT.CONFLICT') return { ...withCode, kind: 'conflict' };
  if (status === 401 || status === 403 || status === 404 || status === 503) {
    return { ...withCode, kind: 'denied' };
  }
  if (status === 409) return { ...withCode, kind: 'conflict' };
  if (status === 400 || status === 422) return { ...withCode, kind: 'invalid' };
  return withCode;
}

export const OFFLINE_MESSAGE = 'Online required; nothing is saved here.';

/** Plain, non-blaming text per error kind. */
export function errorMessage(kind: EmploymentErrorKind): string {
  switch (kind) {
    case 'offline':
      return OFFLINE_MESSAGE;
    case 'denied':
      return 'This is not available to you here. If you think you should have access, contact your school administrator.';
    case 'conflicted':
      return 'This step needs a person who is independent of the earlier decision. Ask another authorised reviewer to continue.';
    case 'gates':
      return 'Some required steps are not complete yet. The list below shows what is still needed.';
    case 'conflict':
      return 'Something changed since this page loaded. Reload the page and try again; nothing extra was recorded.';
    case 'invalid':
      return 'Some details could not be accepted. Check the highlighted fields and try again.';
    default:
      return 'We could not complete this just now. Nothing extra was recorded. Please try again.';
  }
}

/** Plain-language labels for the closed EMPLOYMENT_DECISION_GATES list. */
export const DECISION_GATE_LABELS: Record<string, string> = {
  decision_policy_published: 'A published decision policy for this jurisdiction',
  decider_authority_current: 'Current authority for the person deciding',
  decider_independent: 'A decider who is independent of the case',
  finding_recorded: 'A recorded finding',
  finding_upheld: 'A finding that has not been overturned',
  finding_current: 'The current version of the finding',
  redundancy_proposal_recorded: 'A recorded redundancy proposal',
  employee_response_or_waiver: "The employee's response, accommodation request or a recorded waiver",
  required_reviews_resolved: 'All required reviews resolved',
  case_investigation_opened: 'An investigation opened on the case',
};

export function gateLabel(gate: string): string {
  return DECISION_GATE_LABELS[gate] ?? gate.replace(/_/g, ' ');
}

/** Neutral status wording; never implies guilt. */
const STATUS_LABELS: Record<string, string> = {
  received: 'Received',
  routed: 'With a reviewer',
  under_review: 'Under review',
  investigating: 'Being looked into',
  escalated: 'Escalated to a person',
  closed: 'Closed',
  open: 'Open',
  done: 'Done',
  interrupted: 'Interrupted',
  pending: 'Pending',
  upheld: 'Appeal upheld',
  dismissed: 'Appeal not upheld',
};

export function statusLabel(status: string): string {
  return STATUS_LABELS[status] ?? status.replace(/_/g, ' ');
}
