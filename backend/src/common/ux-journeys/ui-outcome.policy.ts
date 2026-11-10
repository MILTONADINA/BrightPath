/**
 * BP-UX-STATE-MODEL-001 (feature 41 FR-005, FR-006).
 *
 * One explicit view-state model for every data-bearing view, and one closed
 * mapping from a response's registered `code` to a UI outcome class and a safe
 * action. Clients discriminate by code, never by HTTP status alone: 503 is
 * shared by the release guard and provider degradation, so a status-only
 * mapping would collapse two safe actions.
 *
 * A load failure, or a list answer without completeness metadata, is an error
 * with recovery, never empty. Local pending work never presents as committed
 * or with a success colour. Provider acceptance is not settlement or delivery,
 * push is not read, interface-online is not backend reachability.
 */

/** FR-005 view states (UX_SPEC section 3). */
export const VIEW_STATES = [
  'not_requested',
  'loading',
  'current',
  'empty',
  'error',
  'stale_offline',
  'local_draft',
  'pending_intent',
  'committed',
  'conflicted',
  'rejected',
  'indeterminate',
  'reconciling',
  'retained_for_manual_recovery',
] as const;
export type ViewState = (typeof VIEW_STATES)[number];

/** Key-entity UiOutcomeClass (closed enum). */
export const UI_OUTCOME_CLASSES = [
  'current',
  'empty',
  'stale',
  'pending',
  'committed',
  'conflicted',
  'rejected',
  'indeterminate',
  'unauthorized',
  'revoked',
  'disabled',
  'unsupported_version',
  'provider_degraded',
] as const;
export type UiOutcomeClass = (typeof UI_OUTCOME_CLASSES)[number];

export type SafeAction =
  | 'none'
  | 'retry'
  | 'sign_in_keep_draft'
  | 'lock_quarantine_purge_then_redirect'
  | 'explain_unavailable_no_retry'
  | 'update_required_preserve_intent'
  | 'wait_and_reconcile'
  | 'show_both_versions'
  | 'show_status_and_reconcile'
  | 'show_reason_retain_intent';

/**
 * Registered and working codes (feature 41 API table). The RELEASE.* names are
 * decided (O-53-4, DC-5); the others are working labels that feature 53
 * registers in error-codes.ts.
 */
export const UX_OUTCOME_CODES = {
  AUTH_REQUIRED: 'AUTH.SESSION.REQUIRED',
  AUTHORITY_REVOKED: 'AUTH.AUTHORITY.REVOKED',
  OPERATION_DISABLED: 'RELEASE.OPERATION.DISABLED',
  AUTHORITY_UNAVAILABLE: 'RELEASE.AUTHORITY.UNAVAILABLE',
  LEGACY_AUTHORITY_UNAVAILABLE: 'RELEASE_AUTHORITY_UNAVAILABLE',
  CLIENT_VERSION_UNSUPPORTED: 'CLIENT.VERSION.UNSUPPORTED',
  PROVIDER_DEGRADED: 'PROVIDER.SERVICE.DEGRADED',
  VERSION_CONFLICT: 'RECORD.VERSION.CONFLICT',
  OUTCOME_INDETERMINATE: 'OUTCOME.STATE.INDETERMINATE',
} as const;

const CODE_TO_OUTCOME: Readonly<Record<string, UiOutcomeClass>> = {
  [UX_OUTCOME_CODES.AUTH_REQUIRED]: 'unauthorized',
  'AUTH.TOKEN.EXPIRED': 'unauthorized',
  'AUTH.TOKEN.INVALID': 'unauthorized',
  'AUTH.SESSION.EXPIRED': 'unauthorized',
  [UX_OUTCOME_CODES.AUTHORITY_REVOKED]: 'revoked',
  [UX_OUTCOME_CODES.OPERATION_DISABLED]: 'disabled',
  [UX_OUTCOME_CODES.AUTHORITY_UNAVAILABLE]: 'disabled',
  [UX_OUTCOME_CODES.LEGACY_AUTHORITY_UNAVAILABLE]: 'disabled',
  [UX_OUTCOME_CODES.CLIENT_VERSION_UNSUPPORTED]: 'unsupported_version',
  [UX_OUTCOME_CODES.PROVIDER_DEGRADED]: 'provider_degraded',
  [UX_OUTCOME_CODES.VERSION_CONFLICT]: 'conflicted',
  'SYNC.CONFLICT': 'conflicted',
  [UX_OUTCOME_CODES.OUTCOME_INDETERMINATE]: 'indeterminate',
  IDEMPOTENCY_OUTCOME_INDETERMINATE: 'indeterminate',
};

/** FR-006 distinct safe action per outcome class. */
export const OUTCOME_SAFE_ACTION: Readonly<Record<UiOutcomeClass, SafeAction>> =
  {
    current: 'none',
    empty: 'none',
    stale: 'retry',
    pending: 'show_status_and_reconcile',
    committed: 'none',
    conflicted: 'show_both_versions',
    rejected: 'show_reason_retain_intent',
    indeterminate: 'show_status_and_reconcile',
    unauthorized: 'sign_in_keep_draft',
    revoked: 'lock_quarantine_purge_then_redirect',
    disabled: 'explain_unavailable_no_retry',
    unsupported_version: 'update_required_preserve_intent',
    provider_degraded: 'wait_and_reconcile',
  };

/** The five side states that must never share a safe action. */
export const SIDE_STATES: readonly UiOutcomeClass[] = [
  'unauthorized',
  'revoked',
  'disabled',
  'unsupported_version',
  'provider_degraded',
];

/** Map a response by registered code only; an unknown code is `rejected`. */
export function outcomeForCode(code: string | undefined | null): UiOutcomeClass {
  if (!code) return 'rejected';
  return CODE_TO_OUTCOME[code] ?? 'rejected';
}

/** May the UI offer a repeat of the mutation for this outcome? */
export function allowsRepeatMutation(outcome: UiOutcomeClass): boolean {
  return outcome === 'stale' || outcome === 'unauthorized';
}

/**
 * Signal `ambiguous_error_mapping`: side states that share a safe action. A
 * correct mapping returns zero pairs.
 */
export function ambiguousSideStatePairs(
  actions: Readonly<Record<UiOutcomeClass, SafeAction>> = OUTCOME_SAFE_ACTION,
): Array<[UiOutcomeClass, UiOutcomeClass]> {
  const pairs: Array<[UiOutcomeClass, UiOutcomeClass]> = [];
  SIDE_STATES.forEach((a, i) => {
    SIDE_STATES.slice(i + 1).forEach((b) => {
      if (actions[a] === actions[b]) pairs.push([a, b]);
    });
  });
  return pairs;
}

export interface ListLoadResult {
  ok: boolean;
  itemCount?: number;
  /** Completeness metadata; absent on a scoped-read failure. */
  completeness?: { complete: boolean } | null;
}

/** FR-005: a failed or incomplete list read is an error, never empty. */
export function viewStateForList(result: ListLoadResult): ViewState {
  if (!result.ok) return 'error';
  if (!result.completeness) return 'error';
  if ((result.itemCount ?? 0) === 0) {
    return result.completeness.complete ? 'empty' : 'error';
  }
  return 'current';
}

/** Only a server-committed record may present as saved/success. */
export function presentsAsSaved(state: ViewState): boolean {
  return state === 'committed';
}

/** States that must expose their own recovery and survive a reload. */
export const DURABLE_RECOVERY_STATES: readonly ViewState[] = [
  'conflicted',
  'indeterminate',
  'reconciling',
  'retained_for_manual_recovery',
];

export function survivesReload(state: ViewState): boolean {
  return DURABLE_RECOVERY_STATES.includes(state) || state === 'pending_intent';
}

/** Text for a device-only pending intent (Screen Requirements). */
export const PENDING_TEXT = 'Waiting to sync, on this device only';

export type DeliverySignal =
  | 'interface_online'
  | 'backend_reachable'
  | 'queued'
  | 'server_committed'
  | 'provider_accepted'
  | 'provider_settled'
  | 'delivered'
  | 'push_received'
  | 'read';

/** FR-006: what a signal proves; never a stronger claim. */
const SIGNAL_PROVES: Readonly<Record<DeliverySignal, readonly DeliverySignal[]>> =
  {
    interface_online: ['interface_online'],
    backend_reachable: ['interface_online', 'backend_reachable'],
    queued: ['queued'],
    server_committed: ['server_committed'],
    provider_accepted: ['provider_accepted'],
    provider_settled: ['provider_accepted', 'provider_settled'],
    delivered: ['delivered'],
    push_received: ['push_received'],
    read: ['delivered', 'read'],
  };

export function signalProves(
  signal: DeliverySignal,
  claim: DeliverySignal,
): boolean {
  return SIGNAL_PROVES[signal].includes(claim);
}
