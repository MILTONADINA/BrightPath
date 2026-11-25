/**
 * FR-029 / BP-PAYMENT-REFUND-001 refund failure classification.
 *
 * Screens discriminate by the canonical envelope `error.code`, never by HTTP
 * status alone. In particular a 404 RELEASE.OPERATION.DISABLED (the refund
 * operations are not admitted in this release) is a "not available" state that
 * must render as a message, never as a crash or as an empty refund list.
 */

export type LedgerRefundFailureKind =
  | 'disabled'
  | 'denied'
  | 'conflict'
  | 'validation'
  | 'not_found'
  | 'rate_limited'
  | 'offline'
  | 'indeterminate'
  | 'error';

export interface LedgerRefundFailure {
  kind: LedgerRefundFailureKind;
  /** Stable server code, or a local code when no response arrived. */
  code: string;
  /** Message the screen renders; never a record identifier. */
  message: string;
}

export const OPERATION_DISABLED_CODE = 'RELEASE.OPERATION.DISABLED';
export const REFUNDS_UNAVAILABLE_MESSAGE =
  'Refunds are not available yet: the ledger refund operation is disabled in this release.';

const DISABLED_CODES = new Set([
  OPERATION_DISABLED_CODE,
  'RELEASE.AUTHORITY.UNAVAILABLE',
  'RELEASE_AUTHORITY_UNAVAILABLE',
]);
const CAPABILITY_DENIED_CODE = 'FINANCE.CAPABILITY.DENIED';

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function envelopeCode(data: unknown): string | null {
  if (!isRecord(data)) return null;
  const envelope = isRecord(data.error) ? data.error : data;
  return typeof envelope.code === 'string' ? envelope.code : null;
}

function conflictMessage(code: string | null): string {
  switch (code) {
    case 'FINANCE.APPROVAL.SAME_ACTOR':
      return 'A different person must approve this refund.';
    case 'FINANCE.HEADROOM.EXCEEDED':
      return 'This amount is more than the payment’s remaining refundable value.';
    case 'FINANCE.INTENT.REUSED_WITH_DIFFERENT_REQUEST':
      return 'This refund request was already sent with different details.';
    case 'FINANCE.STATE.INVALID':
      return 'This refund has not been applied yet, so there is nothing to confirm.';
    default:
      return 'The refund could not be completed in its current state.';
  }
}

/**
 * Turn a thrown BFF/backend failure into one state the refund screens render.
 * `effectful` marks a mutation: an answer that never arrived has an unknown
 * outcome and is reported as indeterminate, never as success or as "not sent".
 */
export function classifyLedgerRefundFailure(
  error: unknown,
  options: { effectful: boolean },
): LedgerRefundFailure {
  if (!isRecord(error)) {
    return { kind: 'error', code: 'CLIENT.UNKNOWN', message: 'The refund request failed.' };
  }
  const response = isRecord(error.response) ? error.response : null;
  if (!response) {
    return options.effectful
      ? {
          kind: 'indeterminate',
          code: 'CLIENT.NO_RESPONSE',
          message: 'The refund outcome is not confirmed yet. Check the refund list before retrying.',
        }
      : {
          kind: 'offline',
          code: 'CLIENT.NO_RESPONSE',
          message: 'The refund list could not be loaded. Check your connection.',
        };
  }
  const status = typeof response.status === 'number' ? response.status : 0;
  const code = envelopeCode(response.data);
  if (code && DISABLED_CODES.has(code)) {
    return {
      kind: 'disabled',
      code,
      message: REFUNDS_UNAVAILABLE_MESSAGE,
    };
  }
  if (code === CAPABILITY_DENIED_CODE) {
    return {
      kind: 'denied',
      code,
      message: 'You do not have permission to refund this payment.',
    };
  }
  if (status === 401 || status === 403) {
    return { kind: 'denied', code: code ?? 'HTTP.DENIED', message: 'You do not have permission to refund this payment.' };
  }
  if (status === 409) {
    return { kind: 'conflict', code: code ?? 'HTTP.CONFLICT', message: conflictMessage(code) };
  }
  if (status === 404) {
    return { kind: 'not_found', code: code ?? 'HTTP.NOT_FOUND', message: 'The payment or refund was not found.' };
  }
  if (status === 400 || status === 422 || (code?.startsWith('VALIDATION.') ?? false)) {
    return {
      kind: 'validation',
      code: code ?? 'HTTP.VALIDATION',
      message: 'The refund details were refused. Check the amount, reason and destination.',
    };
  }
  if (status === 429) {
    return { kind: 'rate_limited', code: code ?? 'HTTP.RATE_LIMITED', message: 'Too many attempts. Wait a moment and try again.' };
  }
  return { kind: 'error', code: code ?? 'CLIENT.UNKNOWN', message: 'The refund request failed.' };
}

/** True only for the registered disabled-operation response, whatever the status. */
export function isRefundOperationDisabled(error: unknown): boolean {
  if (!isRecord(error)) return false;
  const response = isRecord(error.response) ? error.response : null;
  return envelopeCode(response?.data) === OPERATION_DISABLED_CODE;
}
