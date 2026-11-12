/**
 * Research supervision error parsing and plain-language copy (feature 77,
 * FR-004 / FR-005 / FR-008 / FR-018). Clients discriminate by the registered
 * code, never by HTTP status alone. Every refusal maps to a sentence a person
 * can act on; colour is never the only signal.
 */

export type ResearchErrorKind = 'denied' | 'refused' | 'validation' | 'not_found' | 'offline' | 'disabled' | 'unknown';

export interface ResearchApiError {
  kind: ResearchErrorKind;
  status: number | null;
  code: string | null;
  message: string;
  pendingDecision: string | null;
  continuityRequired: boolean;
  currentVersion: number | null;
  correlationId: string | null;
}

interface ErrorLike {
  response?: { status?: number; data?: unknown; headers?: Record<string, unknown> };
  config?: { headers?: Record<string, unknown> };
  message?: string;
}

function asRecord(value: unknown): Record<string, unknown> | null {
  return typeof value === 'object' && value !== null ? (value as Record<string, unknown>) : null;
}

function headerValue(headers: Record<string, unknown> | undefined, name: string): string | null {
  if (!headers) return null;
  const direct = headers[name] ?? headers[name.toLowerCase()];
  return typeof direct === 'string' && direct.trim() !== '' ? direct : null;
}

const REFUSAL_CODES = new Set([
  'RESEARCH.SUPERVISOR.NOT_ELIGIBLE',
  'RESEARCH.CAPACITY.EXCEEDED',
  'RESEARCH.CONFLICT.OF_INTEREST',
  'RESEARCH.RULE.NOT_CONFIGURED',
  'RESEARCH.VERSION.CONFLICT',
  'RESEARCH.INTENT.CONFLICT',
  'RESEARCH.REVIEW.REASON_REQUIRED',
]);

const DISABLED_CODES = new Set([
  'RELEASE.OPERATION.DISABLED',
  'RELEASE.AUTHORITY.UNAVAILABLE',
  'RELEASE_AUTHORITY_UNAVAILABLE',
]);

export function parseResearchError(error: unknown): ResearchApiError {
  const err = (asRecord(error) ?? {}) as ErrorLike;
  const status = typeof err.response?.status === 'number' ? err.response.status : null;
  const envelope = asRecord(asRecord(err.response?.data)?.error);
  const code = typeof envelope?.code === 'string' ? envelope.code : null;
  const details = asRecord(envelope?.details);
  const base: ResearchApiError = {
    kind: 'unknown',
    status,
    code,
    message: typeof envelope?.message === 'string' ? envelope.message : err.message ?? 'Request failed',
    pendingDecision: typeof details?.pendingDecision === 'string' ? details.pendingDecision : null,
    continuityRequired: details?.continuityRequired === true,
    currentVersion: typeof details?.currentVersion === 'number' ? details.currentVersion : null,
    correlationId: headerValue(err.response?.headers, 'x-request-id') ?? headerValue(err.config?.headers, 'X-Request-Id'),
  };
  if (status === null) return { ...base, kind: 'offline' };
  if (code !== null && DISABLED_CODES.has(code)) return { ...base, kind: 'disabled' };
  if (code === 'RESEARCH.AUTHORITY.MISSING' || status === 403) return { ...base, kind: 'denied' };
  if (code !== null && REFUSAL_CODES.has(code)) return { ...base, kind: 'refused' };
  if (status === 404) return { ...base, kind: 'not_found' };
  if (status === 400) return { ...base, kind: 'validation' };
  return base;
}

/** Plain-language reason for each registered refusal code. */
export const RESEARCH_REFUSAL_COPY: Record<string, string> = {
  'RESEARCH.SUPERVISOR.NOT_ELIGIBLE':
    'This assignment cannot be made: the supervisor does not hold a current qualification required by the programme rule.',
  'RESEARCH.CAPACITY.EXCEEDED':
    'This assignment cannot be made: the supervisor has reached their capacity.',
  'RESEARCH.CONFLICT.OF_INTEREST':
    'This cannot go ahead: a conflict of interest was declared or detected. Choose a person without a conflict, or follow the recusal rule.',
  'RESEARCH.RULE.NOT_CONFIGURED':
    'This cannot go ahead yet: the programme has no current approved rule for it. Nothing has been assumed.',
  'RESEARCH.VERSION.CONFLICT':
    'The proposal changed elsewhere. Reload and review the current version before deciding.',
  'RESEARCH.INTENT.CONFLICT':
    'This request was already used for different details. Start the action again.',
  'RESEARCH.REVIEW.REASON_REQUIRED': 'A reason is required for this decision.',
  'RESEARCH.AUTHORITY.MISSING': 'You do not hold the authority this action needs.',
};

export function researchErrorSentence(error: ResearchApiError): string {
  if (error.kind === 'offline') return 'Not confirmed: the connection was lost. Retrying will not create a second record.';
  if (error.kind === 'disabled') return 'This research operation is not enabled for your school.';
  if (error.kind === 'not_found') return 'This research project was not found or is outside your scope.';
  if (error.code && RESEARCH_REFUSAL_COPY[error.code]) return RESEARCH_REFUSAL_COPY[error.code];
  if (error.kind === 'validation') return 'Some details are not valid. Check the form and try again.';
  return 'Something went wrong. Please try again.';
}

/** "Waiting for <decision>" sentence for a pending-authority refusal. */
export function pendingAuthoritySentence(error: ResearchApiError): string | null {
  if (!error.pendingDecision) return null;
  return `Waiting for ${error.pendingDecision}. The action stays unavailable until that decision exists.`;
}
