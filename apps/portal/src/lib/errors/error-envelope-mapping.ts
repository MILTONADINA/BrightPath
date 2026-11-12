/**
 * Feature 25 (BP-ERROR-CONTRACT-001; US-25.1, FR-001, FR-003, FR-005) - maps a
 * decoded error envelope outcome onto the portal's ApiError and onto safe,
 * action-led copy.
 *
 * No code -> binding table lives here (FR-001: no second registry). Everything
 * is driven by the server-stamped `client_transition`, which the shared
 * decoder (@brightpath/shared/api error-envelope) reads from the envelope.
 * The copy below is keyed by the closed transition vocabulary only; the
 * server `message` is never shown (it may be internal even after redaction),
 * and message keys stay the localization contract (English only in V1).
 */
import {
  decodeHttpFailure,
  isIndeterminateOutcome,
  type ErrorClientTransition,
  type ErrorOutcome,
  type HttpFailureLike,
} from '@brightpath/shared/api';
import type { ErrorCode } from './ApiError';

export interface EnvelopeTransitionCopy {
  /** Short heading: what happened, no internal detail. */
  readonly title: string;
  /** What the user can safely do next. */
  readonly body: string;
  /** Label of the transition's action button; null when there is none. */
  readonly actionLabel: string | null;
  readonly severity: 'error' | 'warning' | 'info';
}

/**
 * Safe copy per client transition (spec "UX Content": plain language, states
 * what happened and what to do; indeterminate outcomes never invite a retry
 * of the effect or a second payment - FR-008/FR-009).
 */
export const ENVELOPE_TRANSITION_COPY: Readonly<
  Record<ErrorClientTransition, EnvelopeTransitionCopy>
> = Object.freeze({
  show_field_errors: {
    title: 'Some details need attention',
    body: 'Check the highlighted fields. What you entered has been kept.',
    actionLabel: null,
    severity: 'error',
  },
  sign_in_again: {
    title: 'Your session has ended',
    body: 'Sign in again to continue. What you entered has been kept.',
    actionLabel: 'Sign in again',
    severity: 'warning',
  },
  access_removed: {
    title: 'Your access has changed',
    body: 'You no longer have access to this. Contact your school administrator if you think this is wrong.',
    actionLabel: 'Contact support',
    severity: 'error',
  },
  not_available_for_school: {
    title: 'Not available for your school',
    body: 'This is not available for your school right now.',
    actionLabel: 'Go back',
    severity: 'info',
  },
  update_app: {
    title: 'Update required',
    body: 'Reload to get the latest version and continue. What you entered has been kept.',
    actionLabel: 'Reload',
    severity: 'warning',
  },
  provider_wait_and_check_status: {
    title: 'We are checking the result',
    body: 'A service we rely on is slow. Please do not pay or send again. Check the status in a moment.',
    actionLabel: 'Check status',
    severity: 'warning',
  },
  review_conflict: {
    title: 'This was changed by someone else',
    body: 'Review the latest version before saving. Your changes have been kept.',
    actionLabel: 'Review changes',
    severity: 'warning',
  },
  retry_later: {
    title: 'Please try again shortly',
    body: 'We could not complete this right now. Your work has been kept.',
    actionLabel: 'Try again',
    severity: 'warning',
  },
  check_result: {
    title: 'We are checking the result',
    body: 'This may already have gone through. Please do not pay or submit again. Check the result first.',
    actionLabel: 'Check result',
    severity: 'info',
  },
  unavailable: {
    title: 'This is not available right now',
    body: 'We could not reach the school service. Your work has been kept. Try again later or contact support.',
    actionLabel: 'Contact support',
    severity: 'error',
  },
});

export function copyForOutcome(outcome: ErrorOutcome): EnvelopeTransitionCopy {
  return ENVELOPE_TRANSITION_COPY[outcome.transition];
}

/** Legacy portal ErrorCode for an outcome, so existing callers keep working. */
export function legacyCodeForOutcome(outcome: ErrorOutcome): ErrorCode {
  switch (outcome.transition) {
    case 'show_field_errors':
      return 'VALIDATION_ERROR';
    case 'sign_in_again':
      return 'UNAUTHORIZED';
    case 'access_removed':
      return 'FORBIDDEN';
    case 'not_available_for_school':
      return 'NOT_FOUND';
    case 'review_conflict':
      return 'CONFLICT';
    case 'retry_later':
      if (outcome.status === 429) return 'RATE_LIMITED';
      return outcome.kind === 'timeout' ? 'NETWORK_ERROR' : 'UNKNOWN';
    default:
      return outcome.kind === 'timeout' ? 'NETWORK_ERROR' : 'UNKNOWN';
  }
}

/**
 * HTTP status recorded on the ApiError. A failure with no HTTP answer keeps
 * 0 (no response), never a fabricated 5xx.
 */
export function statusForOutcome(outcome: ErrorOutcome): number {
  return outcome.status ?? 0;
}

/**
 * Whether the portal may automatically retry. Only a registered binding that
 * says so; never an indeterminate outcome (the effect may already exist).
 */
export function isAutoRetryable(outcome: ErrorOutcome): boolean {
  return outcome.retryable && !isIndeterminateOutcome(outcome);
}

/** Structural check for an Axios-like failure (no axios import needed). */
export function isHttpFailureLike(error: unknown): error is HttpFailureLike {
  return (
    typeof error === 'object' &&
    error !== null &&
    (error as { isAxiosError?: unknown }).isAxiosError === true
  );
}

/** Decode an Axios-like failure into its typed envelope outcome. */
export function outcomeFromHttpFailure(error: HttpFailureLike): ErrorOutcome {
  return decodeHttpFailure(error);
}
