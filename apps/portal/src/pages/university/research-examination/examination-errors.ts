/**
 * Plain-language mapping of the research examination error codes (feature 77).
 * Codes and HTTP statuses come from backend/src/common/errors/error-codes.ts;
 * details keys come from the services that raise them (missingDecision,
 * missingCapability, pendingDecision, pendingSteps).
 */

export type ExaminationFailureKind =
  | 'denied'
  | 'not_configured'
  | 'refused'
  | 'not_found'
  | 'indeterminate'
  | 'error';

export interface ExaminationFailure {
  kind: ExaminationFailureKind;
  code: string | null;
  /** Plain-language sentence shown to the user. */
  message: string;
  /** What authority is missing, when the backend names it. */
  missingAuthority: string | null;
  /** X-Request-Id echoed by the backend, for support. */
  correlationId: string | null;
  status: number | null;
}

const PLAIN: Record<string, string> = {
  'RESEARCH.EXAMINER.NOT_ELIGIBLE':
    'This examiner cannot be appointed: they supervise this research, have a declared conflict, or the programme rule does not allow this kind of examiner.',
  'RESEARCH.CONFLICT.OF_INTEREST':
    'This examiner has a declared conflict of interest with this research and cannot be appointed.',
  'RESEARCH.RULE.NOT_CONFIGURED':
    'The programme rule for this step has not been configured yet. Nothing was recorded; the step stays pending until the rule is set up.',
  'RESEARCH.INTENT.CONFLICT':
    'This request reused an earlier request id with different details. Nothing new was recorded. Start the action again.',
  'RESEARCH.VERSION.CONFLICT':
    'The record changed since you opened it. Reload and try again; nothing was overwritten.',
  'RESEARCH.OUTCOME.NOT_ISSUED':
    'No attended defence or issued decision is recorded yet, so this cannot be issued. Scheduling or absence alone never produces a result.',
  'RESEARCH.DECISION.LABEL_NOT_APPROVED':
    'This decision is not in the programme decision vocabulary version bound to the defence.',
  'RESEARCH.REVIEW.REASON_REQUIRED':
    'At least one reason is required, and each result reason must cite its source.',
  'RESEARCH.DEFENCE.ACCOMMODATION_REQUIRED':
    "State the accommodation provided, or record that none was requested.",
  'RESEARCH.INTERVAL.INVALID':
    'The defence must reference a valid school-local interval recorded for this project.',
  'RESEARCH.CAPSTONE.STEP_PENDING':
    'An earlier capstone step is still pending, so this step cannot be recorded yet.',
  'RESEARCH.AUTHORITY.MISSING':
    'You do not hold the authority for this action.',
};

interface ErrorEnvelope {
  code?: unknown;
  message?: unknown;
  details?: Record<string, unknown> | null;
}

interface AxiosLike {
  response?: {
    status?: number;
    data?: unknown;
    headers?: Record<string, unknown> | { get?: (name: string) => unknown };
  };
  message?: string;
}

function readEnvelope(data: unknown): ErrorEnvelope | null {
  if (typeof data !== 'object' || data === null) return null;
  const nested = (data as { error?: unknown }).error;
  if (typeof nested === 'object' && nested !== null) return nested as ErrorEnvelope;
  if ('code' in data) return data as ErrorEnvelope;
  return null;
}

function readHeader(headers: unknown, name: string): string | null {
  if (typeof headers !== 'object' || headers === null) return null;
  const getter = (headers as { get?: (n: string) => unknown }).get;
  const value = typeof getter === 'function'
    ? getter.call(headers, name)
    : (headers as Record<string, unknown>)[name];
  return typeof value === 'string' && value.length > 0 ? value : null;
}

function missingAuthorityOf(details: Record<string, unknown> | null | undefined): string | null {
  if (!details) return null;
  for (const key of ['missingDecision', 'pendingDecision', 'missingCapability', 'pendingSteps']) {
    const value = details[key];
    if (typeof value === 'string' && value.length > 0) return value;
  }
  return null;
}

/** Classify any thrown value from a research examination call. */
export function toExaminationFailure(error: unknown): ExaminationFailure {
  const candidate = (error ?? {}) as AxiosLike;
  const response = candidate.response;
  if (!response) {
    return {
      kind: 'indeterminate',
      code: null,
      message:
        'We could not confirm whether this was saved. Retry sends the same request, so it will not create a second record.',
      missingAuthority: null,
      correlationId: null,
      status: null,
    };
  }
  const status = typeof response.status === 'number' ? response.status : null;
  const envelope = readEnvelope(response.data);
  const code = typeof envelope?.code === 'string' ? envelope.code : null;
  const correlationId = readHeader(response.headers, 'x-request-id');
  const missingAuthority = missingAuthorityOf(envelope?.details);
  const base = { code, correlationId, status, missingAuthority };

  if (code === 'RESEARCH.AUTHORITY.MISSING' || status === 403) {
    const named = missingAuthority ? ` Missing: ${missingAuthority}.` : '';
    return { ...base, kind: 'denied', message: `${PLAIN['RESEARCH.AUTHORITY.MISSING']}${named}` };
  }
  if (code === 'RESEARCH.RULE.NOT_CONFIGURED') {
    return { ...base, kind: 'not_configured', message: PLAIN[code] };
  }
  if (status === 404) {
    return { ...base, kind: 'not_found', message: 'The research project or record was not found in your school.' };
  }
  // INV-VERIFY-191: a 408 is a request timeout, so the outcome is as uncertain as after a 5xx.
  if (status === 408 || (status !== null && status >= 500)) {
    return {
      ...base,
      kind: 'indeterminate',
      message:
        'The server could not finish this request. Retry sends the same request, so it will not create a second record.',
    };
  }
  if (code && PLAIN[code]) return { ...base, kind: 'refused', message: PLAIN[code] };
  if (status === 400) {
    return { ...base, kind: 'refused', message: 'Some details are not valid. Check the form and try again.' };
  }
  return { ...base, kind: 'error', message: 'Something went wrong. Nothing is shown as saved.' };
}

/** True when the failure leaves the outcome unknown, so the same intent must be retried. */
export function mustRetrySameIntent(failure: ExaminationFailure): boolean {
  return failure.kind === 'indeterminate';
}
