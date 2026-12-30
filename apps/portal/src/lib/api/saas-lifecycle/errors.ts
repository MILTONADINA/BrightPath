/**
 * Feature 93 error classification. Clients discriminate by the registered
 * envelope `code`, never by HTTP status alone (features/README.md item 4);
 * the status is used only when no code is present (older envelopes, proxies).
 */

import { SaasOperationUnavailableError } from './operation-gate';
import type { ReactivationBlocker } from './types';

export type LifecycleErrorKind =
  /** Operation not admitted / release authority unavailable / forbidden: hide the control. */
  | 'denied'
  /** Subscription version moved on: reload before trying again. */
  | 'conflict'
  /** Effective time rejected by the server's policy rules. */
  | 'effective_time'
  /** Transition refused for the current state. */
  | 'refused'
  /** Same intent_id with a different request. */
  | 'intent_reused'
  | 'reactivation_blocked'
  | 'payment_indeterminate'
  | 'rate_limited'
  /** No response: outcome unknown, retry with the same intent_id. */
  | 'not_confirmed'
  | 'error';

export interface LifecycleError {
  kind: LifecycleErrorKind;
  code: string | null;
  status: number | null;
  refusals: string[];
  blockers: ReactivationBlocker[];
}

const DENIED_CODES = new Set([
  'RELEASE.OPERATION.DISABLED',
  'RELEASE.AUTHORITY.UNAVAILABLE',
  // Pre-O-53-4 code still emitted by ReleaseAdmissionGuard in Stage A.
  'RELEASE_AUTHORITY_UNAVAILABLE',
  'AUTH.FORBIDDEN',
  'AUTH_FORBIDDEN',
  'FORBIDDEN',
  // RolesGuard role refusal (registered code, BP-ERROR-CONTRACT-001).
  'OPERATION.NOT_PERMITTED',
]);

const CODE_KIND: Record<string, LifecycleErrorKind> = {
  'SUBSCRIPTION.STALE_VERSION': 'conflict',
  'SUBSCRIPTION.EFFECTIVE_TIME_INVALID': 'effective_time',
  'SUBSCRIPTION.TRANSITION_REFUSED': 'refused',
  'SUBSCRIPTION.REACTIVATION_BLOCKED': 'reactivation_blocked',
  'SUBSCRIPTION.PAYMENT_INDETERMINATE': 'payment_indeterminate',
  IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST: 'intent_reused',
};

const KNOWN_BLOCKERS: readonly ReactivationBlocker[] = [
  'PROFILE_STALE',
  'INDETERMINATE_EFFECT',
  'EVIDENCE_EXPIRED',
  'QUOTA_EXCEEDED',
  'ARTIFACT_INCOMPATIBLE',
];

function stringList(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((v): v is string => typeof v === 'string') : [];
}

export function classifyLifecycleError(error: unknown): LifecycleError {
  if (error instanceof SaasOperationUnavailableError) {
    return { kind: 'denied', code: error.code, status: null, refusals: [], blockers: [] };
  }
  const response =
    typeof error === 'object' && error !== null
      ? (error as { response?: { status?: number; data?: unknown } }).response
      : undefined;
  if (!response) {
    return { kind: 'not_confirmed', code: null, status: null, refusals: [], blockers: [] };
  }
  const status = typeof response.status === 'number' ? response.status : null;
  const envelope =
    typeof response.data === 'object' && response.data !== null
      ? (response.data as { error?: { code?: unknown; details?: unknown } }).error
      : undefined;
  const code = typeof envelope?.code === 'string' ? envelope.code : null;
  const details =
    typeof envelope?.details === 'object' && envelope.details !== null
      ? (envelope.details as { refusals?: unknown; blockers?: unknown })
      : {};
  const refusals = stringList(details.refusals);
  const blockers = stringList(details.blockers).filter((b): b is ReactivationBlocker =>
    (KNOWN_BLOCKERS as readonly string[]).includes(b),
  );

  let kind: LifecycleErrorKind = 'error';
  if (code && DENIED_CODES.has(code)) kind = 'denied';
  else if (code && CODE_KIND[code]) kind = CODE_KIND[code];
  else if (!code && (status === 403 || status === 503)) kind = 'denied';
  else if (status === 429) kind = 'rate_limited';
  else if (!code && status === 409) kind = 'conflict';

  return { kind, code, status, refusals, blockers };
}

/** Plain-language copy per kind (UX Content: say what happened and what to do next). */
export function lifecycleErrorMessage(error: LifecycleError): string {
  switch (error.kind) {
    case 'denied':
      return 'This feature is not available.';
    case 'conflict':
      return 'Your subscription changed since this page loaded. Reload to see the latest details, then try again.';
    case 'effective_time':
      return 'That effective time is not allowed. Choose a future time within the current term.';
    case 'refused':
      return 'This change is not possible for the subscription in its current state.';
    case 'intent_reused':
      return 'This request was already submitted with different details. Reload and start again.';
    case 'reactivation_blocked':
      return 'Reactivation is blocked. Contact BrightPath support.';
    case 'payment_indeterminate':
      return 'Your payment is being confirmed. Your access is not affected.';
    case 'rate_limited':
      return 'Too many requests. Wait a moment, then try again.';
    case 'not_confirmed':
      return 'We could not confirm this request. Check your connection and try again; it will not be applied twice.';
    default:
      return 'Something went wrong. Try again, or contact BrightPath support.';
  }
}
