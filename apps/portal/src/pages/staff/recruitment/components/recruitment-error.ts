/**
 * Classifies a recruitment API failure for display. Clients discriminate by the
 * envelope `code`, never by HTTP status alone (features/feature-32 API
 * conventions). The correlation id comes from the X-Request-Id response header
 * so support can trace the request without the page showing any payload.
 */
export type RecruitmentErrorKind = 'denied' | 'offline' | 'disabled' | 'not_found' | 'error';

export interface RecruitmentErrorView {
  kind: RecruitmentErrorKind;
  code: string | null;
  message: string;
  correlationId: string | null;
}

interface MaybeAxiosError {
  response?: {
    status?: number;
    data?: { error?: { code?: unknown; message?: unknown } };
    headers?: Record<string, unknown>;
  };
  config?: { headers?: Record<string, unknown> };
  message?: string;
}

const DENIED_CODES = new Set([
  'FORBIDDEN',
  // RolesGuard role refusal (registered code, BP-ERROR-CONTRACT-001).
  'OPERATION.NOT_PERMITTED',
  'AUTH.ROLE.INSUFFICIENT',
  'RECRUITMENT.REQUISITION.ACTOR_CONFLICTED',
  'RECRUITMENT.REQUISITION.NOT_AUTHORIZED',
  'RECRUITMENT.DECISION.NOT_AUTHORIZED',
  'RECRUITMENT.DECISION.REVIEWER_CONFLICTED',
  'RECRUITMENT.ASSESSMENT.NOT_AUTHORIZED',
  'RECRUITMENT.ASSESSMENT.REVIEWER_CONFLICTED',
  'RECRUITMENT.CONVERSION.APPROVER_NOT_AUTHORIZED',
]);

const DISABLED_CODES = new Set([
  'RELEASE.OPERATION.DISABLED',
  'RELEASE.AUTHORITY.UNAVAILABLE',
  'RELEASE_AUTHORITY_UNAVAILABLE',
]);

export function describeRecruitmentError(error: unknown): RecruitmentErrorView {
  const failure = (error ?? {}) as MaybeAxiosError;
  const response = failure.response;
  // Prefer the id the server echoed; otherwise the X-Request-Id the shared transport sent.
  const rawHeader = response?.headers?.['x-request-id'] ?? failure.config?.headers?.['X-Request-Id'];
  const correlationId = typeof rawHeader === 'string' ? rawHeader : null;
  const rawCode = response?.data?.error?.code;
  const code = typeof rawCode === 'string' ? rawCode : null;
  const rawMessage = response?.data?.error?.message;
  const message = typeof rawMessage === 'string' ? rawMessage : 'The request could not be completed.';

  if (!response) {
    return { kind: 'offline', code: null, message: 'Recruitment needs a connection.', correlationId };
  }
  if (code && DISABLED_CODES.has(code)) {
    return { kind: 'disabled', code, message: 'Recruitment is not available in this release.', correlationId };
  }
  if ((code && DENIED_CODES.has(code)) || (response.status === 403 && !code)) {
    return { kind: 'denied', code, message, correlationId };
  }
  if (code === 'RESOURCE.NOT_FOUND') {
    return { kind: 'not_found', code, message: 'This record was not found.', correlationId };
  }
  return { kind: 'error', code, message, correlationId };
}
