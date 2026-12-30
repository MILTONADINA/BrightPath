import {
  allowedNextReleaseActivationStates,
  pickCurrentReleaseActivation,
} from './release-activation-states';

describe('release activation state edges', () => {
  it('returns no edges for a state outside the table', () => {
    expect(allowedNextReleaseActivationStates('NOPE' as 'DISABLED')).toEqual(
      [],
    );
  });

  it('picks the newest enabled row and ignores terminal history', () => {
    const older = {
      state: 'ENABLED',
      updated_at: new Date('2026-01-01T00:00:00Z'),
    };
    const newer = {
      state: 'ENABLED',
      updated_at: new Date('2026-02-01T00:00:00Z'),
    };
    const revoked = {
      state: 'REVOKED',
      updated_at: new Date('2026-03-01T00:00:00Z'),
    };
    expect(pickCurrentReleaseActivation([older, revoked, newer])).toBe(newer);
    expect(pickCurrentReleaseActivation([revoked])).toBeNull();
  });
});
