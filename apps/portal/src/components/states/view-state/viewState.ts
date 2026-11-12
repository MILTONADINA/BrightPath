/**
 * Feature 41 FR-005 (BP-UX-STATE-MODEL-001): the portal half of the explicit
 * view-state model.
 *
 * Mirrors backend/src/common/ux-journeys/ui-outcome.policy.ts (VIEW_STATES,
 * UI_OUTCOME_CLASSES, SafeAction, OUTCOME_SAFE_ACTION). The portal cannot
 * import from backend/, so this is a deliberate duplicate; any change to the
 * backend policy must be repeated here (drift risk recorded for the
 * integrator). Portal names follow the feature 41 Screen Requirements
 * ("conflict", "locked/revoked", "update required"); the one place the names
 * diverge from the backend is OUTCOME_TO_VIEW_STATE below.
 *
 * A load failure is `error`, never `empty`. Local pending work is never
 * `committed` and never success-coloured. "Saved" means server committed.
 */

/** Closed union of every state a data-bearing portal view can render. */
export const VIEW_STATES = [
  'not_requested',
  'loading',
  'current',
  'empty',
  'stale_offline',
  'error',
  'local_draft',
  'pending_intent',
  'committed',
  'conflict',
  'rejected',
  'indeterminate',
  'reconciling',
  'retained_for_manual_recovery',
  'sign_in_required',
  'locked_revoked',
  'disabled',
  'update_required',
  'provider_degraded',
] as const;
export type ViewState = (typeof VIEW_STATES)[number];

/** Backend UiOutcomeClass (closed enum, key entity of feature 41). */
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

/**
 * Safe actions. The backend set, plus `retry_read` (a load failure: repeating a
 * read is safe) and `none_fail_closed` (an unrecognised response: nothing is
 * offered that could repeat an effect).
 */
export type SafeAction =
  | 'none'
  | 'retry_read'
  | 'none_fail_closed'
  | 'retry'
  | 'sign_in_keep_draft'
  | 'lock_quarantine_purge_then_redirect'
  | 'explain_unavailable_no_retry'
  | 'update_required_preserve_intent'
  | 'wait_and_reconcile'
  | 'show_both_versions'
  | 'show_status_and_reconcile'
  | 'show_reason_retain_intent';

/** Backend OUTCOME_SAFE_ACTION, copied verbatim. */
export const OUTCOME_SAFE_ACTION: Readonly<Record<UiOutcomeClass, SafeAction>> = {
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

/** The single backend-to-portal name table. */
export const OUTCOME_TO_VIEW_STATE: Readonly<Record<UiOutcomeClass, ViewState>> = {
  current: 'current',
  empty: 'empty',
  stale: 'stale_offline',
  pending: 'pending_intent',
  committed: 'committed',
  conflicted: 'conflict',
  rejected: 'rejected',
  indeterminate: 'indeterminate',
  unauthorized: 'sign_in_required',
  revoked: 'locked_revoked',
  disabled: 'disabled',
  unsupported_version: 'update_required',
  provider_degraded: 'provider_degraded',
};

/** The safe action each portal view state presents. */
export const VIEW_STATE_SAFE_ACTION: Readonly<Record<ViewState, SafeAction>> = {
  not_requested: 'none',
  loading: 'none',
  current: 'none',
  empty: 'none',
  stale_offline: 'retry',
  error: 'retry_read',
  local_draft: 'none',
  pending_intent: 'show_status_and_reconcile',
  committed: 'none',
  conflict: 'show_both_versions',
  rejected: 'show_reason_retain_intent',
  indeterminate: 'show_status_and_reconcile',
  reconciling: 'none',
  retained_for_manual_recovery: 'show_reason_retain_intent',
  sign_in_required: 'sign_in_keep_draft',
  locked_revoked: 'lock_quarantine_purge_then_redirect',
  disabled: 'explain_unavailable_no_retry',
  update_required: 'update_required_preserve_intent',
  provider_degraded: 'wait_and_reconcile',
};

/** The five FR-006 side states; each must present a different safe action. */
export const SIDE_VIEW_STATES: readonly ViewState[] = [
  'sign_in_required',
  'locked_revoked',
  'disabled',
  'update_required',
  'provider_degraded',
];

/** States that must expose their own recovery and survive a reload. */
export const DURABLE_RECOVERY_STATES: readonly ViewState[] = [
  'conflict',
  'indeterminate',
  'reconciling',
  'retained_for_manual_recovery',
];

/** Only a server-committed record may present as saved/success. */
export function presentsAsSaved(state: ViewState): boolean {
  return state === 'committed';
}

/** Must this state survive a reload (backend survivesReload)? */
export function survivesReload(state: ViewState): boolean {
  return DURABLE_RECOVERY_STATES.includes(state) || state === 'pending_intent';
}

/**
 * May the UI offer a repeat of a mutation for this state? Mirrors the backend
 * allowsRepeatMutation (stale, unauthorized). Re-reading after a load failure
 * is not a mutation repeat; it is carried by the `retry_read` safe action on a
 * ViewDescriptor. Indeterminate, provider-degraded, rejected and unknown
 * outcomes never offer a repeat.
 */
export function allowsRepeat(state: ViewState): boolean {
  return state === 'stale_offline' || state === 'sign_in_required';
}

/**
 * What a view renders: the state, the safe action it offers and whether any
 * repeat (re-read or mutation retry) is offered. Produced only by
 * outcomeFromCode / viewStateFromList / viewDescriptor.
 */
export interface ViewDescriptor {
  state: ViewState;
  safeAction: SafeAction;
  /** True only when re-running the request repeats no non-idempotent effect. */
  allowsRepeat: boolean;
  /** The registered response code, when one was received. */
  code?: string;
}

/** The default descriptor of a state (its own safe action and repeat rule). */
export function viewDescriptor(state: ViewState, code?: string): ViewDescriptor {
  const safeAction = VIEW_STATE_SAFE_ACTION[state];
  return {
    state,
    safeAction,
    allowsRepeat: safeAction === 'retry_read' || allowsRepeat(state),
    ...(code ? { code } : {}),
  };
}

/** Exact text for a device-only pending intent (Screen Requirements). */
export const PENDING_TEXT = 'Waiting to sync, on this device only';

export function isViewState(value: unknown): value is ViewState {
  return typeof value === 'string' && (VIEW_STATES as readonly string[]).includes(value);
}
