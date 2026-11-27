import { REPLAY_SEMANTICS } from '../graph-api-replay-policy-helper';
import {
  baseVersionsSatisfied,
  REPLAY_SEMANTIC_POLICIES,
  replayActionFor,
} from './api-replay-semantics.helper';

describe('FR-009 every operation declares a typed replay semantic', () => {
  it('BP-BLUEPRINT-0392-001 FR-009 declares a policy for exactly the six semantics', () => {
    expect(Object.keys(REPLAY_SEMANTIC_POLICIES).sort()).toEqual(
      [...REPLAY_SEMANTICS].sort(),
    );
  });

  it('BP-BLUEPRINT-0392-001 FR-009 the decision takes the semantic and stored state only, never an HTTP method', () => {
    expect(replayActionFor.length).toBe(2);
    expect(
      replayActionFor('CREATE', { state: 'COMPLETED', digestMatches: true }),
    ).toBe('RETURN_STORED');
    expect(
      replayActionFor('PROVIDER_EFFECT', {
        state: 'COMPLETED',
        digestMatches: true,
      }),
    ).toBe('RECONCILE');
  });

  it('BP-BLUEPRINT-0392-001 FR-009 a different digest is a conflict and an indeterminate row is reconciled for every semantic', () => {
    expect(Array.from(REPLAY_SEMANTICS).length).toBeGreaterThan(0);
    for (const s of REPLAY_SEMANTICS) {
      expect(
        replayActionFor(s, { state: 'COMPLETED', digestMatches: false }),
      ).toBe('CONFLICT');
      expect(
        replayActionFor(s, { state: 'INDETERMINATE', digestMatches: true }),
      ).toBe('RECONCILE');
      expect(
        replayActionFor(s, { state: 'PENDING', digestMatches: true }),
      ).toBe('IN_PROGRESS');
    }
  });

  it('BP-BLUEPRINT-0392-001 FR-009 replace and transition classes require base versions', () => {
    expect(baseVersionsSatisfied('AGGREGATE_REPLACE', {})).toBe(false);
    expect(baseVersionsSatisfied('STATE_TRANSITION', { status: 3 })).toBe(true);
    expect(baseVersionsSatisfied('CREATE', undefined)).toBe(true);
  });
});

// The sync intent routes' replay declaration (feature 57 routes, feature 56
// semantics) is proved in backend/src/sync/sync-intent-replay-policy.spec.ts.
