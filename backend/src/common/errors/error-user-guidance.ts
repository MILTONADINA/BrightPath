import { ErrorCode } from './error-codes';

/**
 * Safe, typed next action a client may offer (FR-009 / FR-010). Clients branch on
 * this value, never on prose. `CHECK_STATUS` is the only answer to an unknown
 * provider outcome: it never offers a charge-again retry.
 */
export type NextAction =
  | 'FIX_FIELDS'
  | 'CHECK_STATUS'
  | 'REVIEW_AND_CONFIRM'
  | 'SIGN_IN_AGAIN'
  | 'RETRY_LATER'
  | 'CONTACT_SCHOOL_ADMIN'
  | 'NONE';

export interface ErrorGuidance {
  user_key: string;
  next_action: NextAction;
}

const EXPLICIT: Partial<Record<string, ErrorGuidance>> = {
  [ErrorCode.UX_RECONCILE_REQUIRED]: {
    user_key: 'error.payment.unknown_outcome',
    next_action: 'CHECK_STATUS',
  },
  [ErrorCode.PAYMENT_GATEWAY_ERROR]: {
    user_key: 'error.payment.gateway',
    next_action: 'CHECK_STATUS',
  },
  [ErrorCode.UX_CONFIRMATION_STALE]: {
    user_key: 'error.confirmation.stale',
    next_action: 'REVIEW_AND_CONFIRM',
  },
  [ErrorCode.VALIDATION_FIELD_REQUIRED]: {
    user_key: 'error.validation.field_required',
    next_action: 'FIX_FIELDS',
  },
  [ErrorCode.VALIDATION_FIELD_INVALID]: {
    user_key: 'error.validation.field_invalid',
    next_action: 'FIX_FIELDS',
  },
  [ErrorCode.AUTH_TOKEN_EXPIRED]: {
    user_key: 'error.auth.session_expired',
    next_action: 'SIGN_IN_AGAIN',
  },
  [ErrorCode.AUTH_SESSION_EXPIRED]: {
    user_key: 'error.auth.session_expired',
    next_action: 'SIGN_IN_AGAIN',
  },
  [ErrorCode.AUTH_RATE_LIMITED]: {
    user_key: 'error.auth.rate_limited',
    next_action: 'RETRY_LATER',
  },
};

/**
 * Returns the user-facing key and next action for a registered code. Codes
 * without an explicit entry get a category key and a conservative action; an
 * unknown code never produces a retry-the-effect action.
 */
export function guidanceFor(code: string): ErrorGuidance {
  const explicit = EXPLICIT[code];
  if (explicit) return explicit;
  const category = code.split('.')[0]?.toLowerCase() || 'unknown';
  if (category === 'internal') {
    return { user_key: 'error.internal.generic', next_action: 'RETRY_LATER' };
  }
  return {
    user_key: `error.${category}.generic`,
    next_action: 'CONTACT_SCHOOL_ADMIN',
  };
}
