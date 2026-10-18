/**
 * ADR-007 §5 / BP-RELEASE-ACTIVATION-001 — the exact activation state machine
 * for one admitted manifest version. `NOT_LISTED` is catalogue absence, not a
 * state. `REVOKED`, `EXPIRED` and `SUPERSEDED` are terminal: restoring older
 * behavior needs an admitted successor, never resurrection.
 */
export const ACTIVATION_STATES = [
  'DISABLED',
  'STAGED',
  'ENABLED',
  'SUSPENDED',
  'REVOKED',
  'EXPIRED',
  'SUPERSEDED',
] as const;
export type ActivationState = (typeof ACTIVATION_STATES)[number];

const TERMINAL: readonly ActivationState[] = [
  'REVOKED',
  'EXPIRED',
  'SUPERSEDED',
];

const PERMITTED: Readonly<Record<ActivationState, readonly ActivationState[]>> =
  {
    DISABLED: ['STAGED', ...TERMINAL],
    STAGED: ['ENABLED', 'DISABLED', ...TERMINAL],
    ENABLED: ['SUSPENDED', ...TERMINAL],
    SUSPENDED: ['ENABLED', ...TERMINAL],
    REVOKED: [],
    EXPIRED: [],
    SUPERSEDED: [],
  };

export function isActivationState(value: unknown): value is ActivationState {
  return ACTIVATION_STATES.includes(value as ActivationState);
}

export function isPermittedTransition(
  from: ActivationState,
  to: ActivationState,
): boolean {
  return PERMITTED[from].includes(to);
}

export function isTerminalState(state: ActivationState): boolean {
  return TERMINAL.includes(state);
}

/** Only these states can be selected to authorize an operation. */
export function isSelectableState(state: ActivationState): boolean {
  return state === 'STAGED' || state === 'ENABLED';
}
