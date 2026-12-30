import {
  selectRecovery,
  type RecoveryCandidate,
} from './release-coexistence.helper';

const D = (c: string) => 'sha256:' + c.repeat(64);
const cand = (digest: string, day: number): RecoveryCandidate => ({
  manifestDigest: digest,
  admittedAt: new Date(Date.UTC(2026, 10, day)),
  securityFloor: 1,
  schemaStates: ['S'] as never,
  supportsClient: () => true,
});
const base = {
  currentSchemaState: 'S' as never,
  currentSecurityFloor: 1,
  activeClients: [],
  rehearsals: { beforePointOfNoReturn: 'r1', afterPointOfNoReturn: 'r2' },
};

describe('selectRecovery coverage gaps', () => {
  it('halts when rehearsals are missing even if a valid forward fix exists after the point of no return', () => {
    const d = selectRecovery({
      ...base,
      candidates: [],
      pointOfNoReturnPassed: true,
      rehearsals: {},
      forwardFix: { manifestDigest: D('a'), rehearsalReceipt: 'rec' },
    });
    expect(d.action).toBe('halt');
    expect(JSON.stringify(d.findings)).toContain('recovery_rehearsal_missing');
  });

  it('ignores candidates with a malformed manifest digest and rolls back to the newest eligible one', () => {
    const d = selectRecovery({
      ...base,
      candidates: [cand('not-a-digest', 9), cand(D('b'), 1), cand(D('c'), 5)],
      pointOfNoReturnPassed: false,
    });
    expect(d).toMatchObject({ action: 'rollback', manifestDigest: D('c') });
  });
});
