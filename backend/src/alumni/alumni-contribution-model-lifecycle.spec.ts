import {
  canTransition,
  lifecycleStateFor,
  projectOffer,
} from './alumni-contribution-model-rules.helper';
import {
  CONTRIBUTION_FAMILIES,
  type ContributionFamily,
} from '../common/graph-alumni-contribution-model-policy-helper';

// The lifecycle tables are module-private. Every state name a family could
// declare is probed through lifecycleStateFor, which accepts only declared states.
const CANDIDATE_STATES = [
  'OFFERED',
  'RECEIVED_SETTLED',
  'ALLOCATED',
  'LEGACY_UNVERIFIED',
  'ACCEPTED',
  'CUSTODY_CONFIRMED',
  'CORRECTED',
  'SCHEDULED',
  'COMPLETED_EVIDENCED',
  'COMPLETED',
  'RECEIVED',
];

function declaredStates(family: ContributionFamily): string[] {
  return CANDIDATE_STATES.filter((state) => {
    try {
      lifecycleStateFor(family, state);
      return true;
    } catch {
      return false;
    }
  });
}

// Spec: features/feature-44-alumni-contribution-model.md (FR-001, BP-BLUEPRINT-0695-001).
describe('graph-alumni-contribution-model lifecycle (FR-001)', () => {
  it('FR-001 keeps three independent lifecycles with their own state sets', () => {
    // No shared "completed" or "received" status exists across families.
    const shared = CONTRIBUTION_FAMILIES.flatMap((family) =>
      declaredStates(family).filter((state) =>
        CONTRIBUTION_FAMILIES.some(
          (other) => other !== family && declaredStates(other).includes(state),
        ),
      ),
    );
    expect(new Set(shared)).toEqual(new Set(['OFFERED']));
    for (const family of CONTRIBUTION_FAMILIES) {
      expect(declaredStates(family)).not.toContain('COMPLETED');
      expect(declaredStates(family)).not.toContain('RECEIVED');
    }
  });

  it('FR-001 allows the declared in-kind path and refuses a skipped or reversed step', () => {
    expect(canTransition('in_kind', 'OFFERED', 'ACCEPTED')).toBe(true);
    expect(canTransition('in_kind', 'ACCEPTED', 'CUSTODY_CONFIRMED')).toBe(
      true,
    );
    // An offer is never accepted custody, and acceptance never returns to offer.
    expect(canTransition('in_kind', 'OFFERED', 'CUSTODY_CONFIRMED')).toBe(
      false,
    );
    expect(canTransition('in_kind', 'ACCEPTED', 'OFFERED')).toBe(false);
  });

  it('FR-001 keeps engagement and finance transitions inside their own family', () => {
    expect(canTransition('engagement', 'OFFERED', 'SCHEDULED')).toBe(true);
    expect(canTransition('engagement', 'OFFERED', 'COMPLETED_EVIDENCED')).toBe(
      false,
    );
    expect(canTransition('finance', 'OFFERED', 'RECEIVED_SETTLED')).toBe(true);
    // A goods state can never move a finance record, and vice versa.
    expect(canTransition('finance', 'OFFERED', 'ACCEPTED')).toBe(false);
    expect(canTransition('in_kind', 'OFFERED', 'RECEIVED_SETTLED')).toBe(false);
    // Legacy rows are terminal: they are never promoted to settled money.
    expect(
      CANDIDATE_STATES.filter((to) =>
        canTransition('finance', 'LEGACY_UNVERIFIED', to),
      ),
    ).toEqual([]);
  });

  it('FR-001 an offer projects to no settlement, custody or completion in any family', () => {
    expect(Array.from(CONTRIBUTION_FAMILIES).length).toBeGreaterThan(0);
    for (const family of CONTRIBUTION_FAMILIES) {
      expect(projectOffer(family)).toEqual({
        state: 'OFFERED',
        settled: false,
        custody: false,
        completed: false,
        monetary_amount: null,
      });
    }
  });
});
