import {
  OFFLINE_RECOVERY_POLICY_INPUT,
  OFFLINE_RECOVERY_UNAVAILABLE,
  offlineBoundaryStatementForKeys,
  resolveOperationLink,
  type OfflineRecoveryAdmissionTuple,
  type OfflineRecoveryEvidenceCohort,
  type OfflineRecoveryOperation,
  type OfflineRecoveryPolicyInput,
  type OfflineRecoveryProfileKey,
} from './graph-offline-recovery-policy-helper';

const NOW = new Date('2026-11-10T08:00:00.000Z');
const FROM = new Date('2026-11-01T00:00:00.000Z');
const PROFILE = 'FIXTURE_PROFILE_V1';

const cohort = (
  cohortId: string,
  institutionType: string,
): OfflineRecoveryEvidenceCohort => ({
  cohortId,
  countryCode: 'KE',
  institutionType,
  recruitment: 'synthetic fixture',
  setting: 'fixture setting',
  device: 'low-end Android fixture',
  language: 'English',
  limitations: 'synthetic',
});
const tuple = (
  institutionType: string,
  operation: OfflineRecoveryOperation,
  evidenceCohortId: string,
): OfflineRecoveryAdmissionTuple => ({
  profileId: PROFILE,
  countryCode: 'KE',
  institutionType,
  operation,
  evidenceCohortId,
  effectiveFrom: FROM,
  profileGeneration: 3,
});
const key = (institutionType: string): OfflineRecoveryProfileKey => ({
  countryCode: 'KE',
  institutionType,
  profileId: PROFILE,
});

const input: OfflineRecoveryPolicyInput = {
  ...OFFLINE_RECOVERY_POLICY_INPUT,
  profileId: PROFILE,
  activating: true,
  profileGeneration: 3,
  cohorts: [
    cohort('c-primary', 'primary_day'),
    cohort('c-secondary', 'secondary_day'),
  ],
  tuples: [
    tuple('primary_day', 'offline.pack.list', 'c-primary'),
    tuple('primary_day', 'offline.preload', 'c-primary'),
    tuple('secondary_day', 'offline.preload', 'c-secondary'),
    tuple('secondary_day', 'sync.replay', 'c-secondary'),
  ],
};

describe('offlineBoundaryStatementForKeys', () => {
  it('states none when the actor has no school key', () => {
    expect(offlineBoundaryStatementForKeys(input, [], NOW)).toEqual({
      profileId: PROFILE,
      profileGeneration: 3,
      offlineCapablePortion: 'none',
      recoveryPoint: 'none',
      attentionStatesOwner: 'BPB-API-SYNC',
      evidenceCohortIds: [],
    });
  });
  it('for one school returns that school portion and its cohort', () => {
    const s = offlineBoundaryStatementForKeys(input, [key('primary_day')], NOW);
    expect(s.offlineCapablePortion).toEqual([
      'offline.pack.list',
      'offline.preload',
    ]);
    expect(s.evidenceCohortIds).toEqual(['c-primary']);
    expect(s.recoveryPoint).toBe('server_acknowledged_only');
  });
  it('across schools is only what EVERY school admits, with all cohorts sorted', () => {
    const s = offlineBoundaryStatementForKeys(
      input,
      [key('secondary_day'), key('primary_day')],
      NOW,
    );
    expect(s.offlineCapablePortion).toEqual(['offline.preload']);
    expect(s.evidenceCohortIds).toEqual(['c-primary', 'c-secondary']);
  });
  it('states none when one school admits nothing, even if others admit operations', () => {
    expect(
      offlineBoundaryStatementForKeys(
        input,
        [key('primary_day'), key('university')],
        NOW,
      ).offlineCapablePortion,
    ).toBe('none');
  });
  it('states none for an empty intersection', () => {
    const disjoint: OfflineRecoveryPolicyInput = {
      ...input,
      tuples: [
        tuple('primary_day', 'offline.pack.list', 'c-primary'),
        tuple('secondary_day', 'sync.replay', 'c-secondary'),
      ],
    };
    const s = offlineBoundaryStatementForKeys(
      disjoint,
      [key('primary_day'), key('secondary_day')],
      NOW,
    );
    expect(s.offlineCapablePortion).toBe('none');
    expect(s.recoveryPoint).toBe('none');
    expect(s.evidenceCohortIds).toEqual([]);
  });
  it('states none for a non-activating input whatever it lists', () => {
    const s = offlineBoundaryStatementForKeys(
      { ...input, activating: false },
      [key('primary_day')],
      NOW,
    );
    expect(s.offlineCapablePortion).toBe('none');
  });
});

describe('resolveOperationLink', () => {
  const tuples = input.tuples;
  const cohorts = input.cohorts;
  it('resolves an admitted operation', () => {
    expect(
      resolveOperationLink(
        'offline.preload',
        tuples,
        cohorts,
        key('primary_day'),
        NOW,
      ),
    ).toEqual({
      available: true,
      operation: 'offline.preload',
    });
  });
  it('answers an unadmitted and an unknown operation identically', () => {
    const unadmitted = resolveOperationLink(
      'sync.replay',
      tuples,
      cohorts,
      key('primary_day'),
      NOW,
    );
    const unknown = resolveOperationLink(
      'no.such.op',
      tuples,
      cohorts,
      key('primary_day'),
      NOW,
    );
    expect(unadmitted).toEqual({
      available: false,
      outcome: OFFLINE_RECOVERY_UNAVAILABLE,
    });
    expect(unknown).toEqual(unadmitted);
  });
});
