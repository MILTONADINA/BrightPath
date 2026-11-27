/**
 * BP-RELEASE-ACTIVATION-001 (FR-015) activation state machine for ONE
 * content-addressed manifest version of one release profile.
 *
 * `NOT_LISTED` (no catalogue entry) is deliberately NOT a state: an operation
 * that is not listed has no activation row at all.
 *
 * REVOKED, EXPIRED and SUPERSEDED are terminal for that manifest version.
 * Recovery or rollback stages a NEW signed version, or a still-valid prior
 * version after anti-rollback authorization; it never revives a terminal row.
 *
 * The same edge table is enforced in the database by the
 * `bp_release_activation_edge_guard` trigger (migration
 * *_f15_release_activation_and_versions.sql). Keep the two identical.
 */
export const RELEASE_ACTIVATION_STATES = [
  'DISABLED',
  'STAGED',
  'ENABLED',
  'SUSPENDED',
  'REVOKED',
  'EXPIRED',
  'SUPERSEDED',
] as const;

export type ReleaseActivationState = (typeof RELEASE_ACTIVATION_STATES)[number];

export const RELEASE_ACTIVATION_TERMINAL_STATES: ReadonlySet<ReleaseActivationState> =
  new Set<ReleaseActivationState>(['REVOKED', 'EXPIRED', 'SUPERSEDED']);

/** The exact allowed edges of FR-015. Anything absent is a forbidden edge. */
export const RELEASE_ACTIVATION_EDGES: Readonly<
  Record<ReleaseActivationState, readonly ReleaseActivationState[]>
> = Object.freeze({
  DISABLED: Object.freeze([
    'STAGED',
    'REVOKED',
    'EXPIRED',
    'SUPERSEDED',
  ] as const),
  STAGED: Object.freeze([
    'DISABLED',
    'REVOKED',
    'EXPIRED',
    'SUPERSEDED',
    'ENABLED',
  ] as const),
  ENABLED: Object.freeze([
    'SUSPENDED',
    'REVOKED',
    'EXPIRED',
    'SUPERSEDED',
  ] as const),
  SUSPENDED: Object.freeze([
    'ENABLED',
    'REVOKED',
    'EXPIRED',
    'SUPERSEDED',
  ] as const),
  REVOKED: Object.freeze([] as const),
  EXPIRED: Object.freeze([] as const),
  SUPERSEDED: Object.freeze([] as const),
});

/**
 * A manifest version with no activation row yet is admitted-but-DISABLED: its
 * first committed transition starts from DISABLED. This lets an admitted but
 * never-staged manifest be revoked, expired or superseded directly.
 */
export const RELEASE_ACTIVATION_INITIAL_STATE: ReleaseActivationState =
  'DISABLED';

export function isReleaseActivationState(
  value: unknown,
): value is ReleaseActivationState {
  return (
    typeof value === 'string' &&
    (RELEASE_ACTIVATION_STATES as readonly string[]).includes(value)
  );
}

export function isTerminalReleaseActivationState(
  state: ReleaseActivationState,
): boolean {
  return RELEASE_ACTIVATION_TERMINAL_STATES.has(state);
}

export function allowedNextReleaseActivationStates(
  from: ReleaseActivationState,
): readonly ReleaseActivationState[] {
  return RELEASE_ACTIVATION_EDGES[from] ?? [];
}

export function isAllowedReleaseActivationTransition(
  from: unknown,
  to: unknown,
): boolean {
  if (!isReleaseActivationState(from) || !isReleaseActivationState(to)) {
    return false;
  }
  return allowedNextReleaseActivationStates(from).includes(to);
}

/**
 * Precedence used to pick the profile's current activation for display. Only
 * non-terminal rows can be current; terminal rows are history.
 */
const CURRENT_PRECEDENCE: readonly ReleaseActivationState[] = [
  'ENABLED',
  'SUSPENDED',
  'STAGED',
  'DISABLED',
];

export function pickCurrentReleaseActivation<
  T extends { state: string; updated_at: Date },
>(rows: readonly T[]): T | null {
  for (const state of CURRENT_PRECEDENCE) {
    const match = rows
      .filter((row) => row.state === state)
      .sort((a, b) => b.updated_at.getTime() - a.updated_at.getTime())[0];
    if (match) return match;
  }
  return null;
}
