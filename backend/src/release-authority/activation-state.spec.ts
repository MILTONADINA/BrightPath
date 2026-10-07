import {
  ACTIVATION_STATES,
  type ActivationState,
  isActivationState,
  isPermittedTransition,
  isSelectableState,
  isTerminalState,
} from './activation-state';

/** INV-AUTHZ-032 / RELEASE-AUTH-AC-003: the exact product state machine. */
describe('activation state machine (INV-AUTHZ-032)', () => {
  const expected: Record<ActivationState, ActivationState[]> = {
    DISABLED: ['STAGED', 'REVOKED', 'EXPIRED', 'SUPERSEDED'],
    STAGED: ['ENABLED', 'DISABLED', 'REVOKED', 'EXPIRED', 'SUPERSEDED'],
    ENABLED: ['SUSPENDED', 'REVOKED', 'EXPIRED', 'SUPERSEDED'],
    SUSPENDED: ['ENABLED', 'REVOKED', 'EXPIRED', 'SUPERSEDED'],
    REVOKED: [],
    EXPIRED: [],
    SUPERSEDED: [],
  };

  it('permits exactly the ADR-007 edges across all 49 ordered pairs', () => {
    const actual = Object.fromEntries(
      ACTIVATION_STATES.map((from) => [
        from,
        ACTIVATION_STATES.filter((to) =>
          isPermittedTransition(from, to),
        ).sort(),
      ]),
    );
    const sortedExpected = Object.fromEntries(
      Object.entries(expected).map(([from, to]) => [from, [...to].sort()]),
    );
    expect(actual).toEqual(sortedExpected);
  });

  it('never resurrects a terminal manifest version', () => {
    for (const state of ['REVOKED', 'EXPIRED', 'SUPERSEDED'] as const) {
      expect(isTerminalState(state)).toBe(true);
      expect(
        ACTIVATION_STATES.some((to) => isPermittedTransition(state, to)),
      ).toBe(false);
    }
    expect(isTerminalState('SUSPENDED')).toBe(false);
  });

  it('can terminalize a never-staged DISABLED manifest but never enable it directly', () => {
    expect(isPermittedTransition('DISABLED', 'REVOKED')).toBe(true);
    expect(isPermittedTransition('DISABLED', 'ENABLED')).toBe(false);
  });

  it('treats only STAGED and ENABLED as selectable, and NOT_LISTED as no state', () => {
    expect(ACTIVATION_STATES.filter(isSelectableState)).toEqual([
      'STAGED',
      'ENABLED',
    ]);
    expect(isActivationState('NOT_LISTED')).toBe(false);
    expect(isActivationState('ENABLED')).toBe(true);
  });
});
