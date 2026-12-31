/**
 * Feature 58 aftercare error classification. Errors are discriminated by the
 * envelope `code` ({ error: { code } } or a bare { code }), never by HTTP
 * status: the disabled-operation response is a 404 today and a 503 while the
 * release authority is unavailable, and other routes also answer 404/503.
 */
export const AFTERCARE_DISABLED_CODES: readonly string[] = Object.freeze([
  'RELEASE.OPERATION.DISABLED',
  'RELEASE.AUTHORITY.UNAVAILABLE',
  'RELEASE_AUTHORITY_UNAVAILABLE',
]);

export const AFTERCARE_DENIED_CODES: readonly string[] = Object.freeze([
  'AUTH.ROLE.INSUFFICIENT',
  'AUTH.FORBIDDEN',
  'ASSET.REPORT.IDENTITY_FIELD_DENIED',
]);

export type AftercareErrorKind = 'DISABLED' | 'DENIED' | 'DOMAIN' | 'NETWORK' | 'CONTRACT';

export interface AftercareError {
  kind: AftercareErrorKind;
  code: string | null;
  message: string;
  details: Record<string, unknown> | null;
}

function envelopeOf(error: unknown): Record<string, unknown> | null {
  if (typeof error !== 'object' || error === null) return null;
  const data = (error as { response?: { data?: unknown } }).response?.data;
  if (typeof data !== 'object' || data === null) return null;
  const nested = (data as { error?: unknown }).error;
  if (typeof nested === 'object' && nested !== null) return nested as Record<string, unknown>;
  return data as Record<string, unknown>;
}

export function classifyAftercareError(error: unknown): AftercareError {
  if (error instanceof Error && error.name === 'AftercareContractError') {
    return { kind: 'CONTRACT', code: null, message: error.message, details: null };
  }
  const env = envelopeOf(error);
  const code = typeof env?.code === 'string' ? env.code : null;
  const message =
    typeof env?.message === 'string'
      ? env.message
      : error instanceof Error
        ? error.message
        : 'The request failed.';
  const raw = env?.details;
  const details = typeof raw === 'object' && raw !== null ? (raw as Record<string, unknown>) : null;
  // No coded envelope: the outcome is unknown (timeout, network, gateway).
  if (code === null) return { kind: 'NETWORK', code, message, details };
  if (AFTERCARE_DISABLED_CODES.includes(code)) return { kind: 'DISABLED', code, message, details };
  if (AFTERCARE_DENIED_CODES.includes(code)) return { kind: 'DENIED', code, message, details };
  return { kind: 'DOMAIN', code, message, details };
}

/** Names carried by ASSET.CLASS.INPUTS_MISSING / ASSET.DISPOSAL.REVIEW_MISSING. */
export function missingInputsOf(error: AftercareError): string[] {
  const missing = error.details?.missing;
  return Array.isArray(missing) ? missing.filter((m): m is string => typeof m === 'string') : [];
}

/** Plain-language explanation for the journey codes these panels can meet. */
export function explainAftercareCode(code: string | null): string | null {
  switch (code) {
    case 'ASSET.SEPARATION_OF_DUTIES.VIOLATED':
      return 'Separation of duties: the same person cannot perform and accept, or request and approve.';
    case 'ASSET.MAINTENANCE.ACCEPTANCE_MISSING':
      return 'No approved safety inspection was recorded, so the asset stays out of service.';
    case 'ASSET.MAINTENANCE.WORK_ORDER_INVALID':
      return 'The work order needs parts with positive quantities, a cost with its currency and an evidence reference.';
    case 'ASSET.CUSTODY.STALE':
      return 'The asset custody changed since you loaded it. Refresh the register and use the current custody version.';
    case 'ASSET.INTENT.CONFLICT':
      return 'This request id was already used with different details. Start a new request.';
    case 'ASSET.TRANSITION.INVALID':
      return 'The record is not in the state this step needs.';
    case 'ASSET.DISPOSAL.REVIEW_MISSING':
      return 'Valuation, data and safety reviews must all be current before disposal.';
    case 'ASSET.DISPOSAL.PRECONDITION_FAILED':
      return 'The preconditions for this step do not hold. Use a forward correction instead of a reversal.';
    case 'ASSET.DISPOSAL.TERMINAL':
      return 'The asset is already disposed and is not available.';
    case 'ASSET.CLASS.INPUTS_MISSING':
      return 'The asset class is not activated: required operating inputs are missing.';
    case 'ASSET.REPORT.DEPENDENCY_MISSING':
      return 'This report needs the stock movement ledger, which is not part of this release.';
    case 'SECURITY.STEP_UP.REQUIRED':
    case 'MFA_REQUIRED':
      return 'This action needs a second factor. Confirm it on your security page, then submit again.';
    case 'RESOURCE.NOT_FOUND':
      return 'The record was not found in this school.';
    default:
      return null;
  }
}
