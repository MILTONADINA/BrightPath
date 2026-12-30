import {
  loadApprovedBootPolicy,
  loadTrustedKeyRegistry,
  requiredReleaseRequirementIds,
} from './release-control-runtime.helper';

describe('release control runtime', () => {
  it('fails closed until an approved boot root exists', () => {
    expect(loadApprovedBootPolicy()).toBeNull();
    expect(loadTrustedKeyRegistry().size).toBe(0);
    expect(requiredReleaseRequirementIds()).toEqual([
      'PROFILE-R1-APPROVED-RELEASE-SET-UNAVAILABLE',
    ]);
  });
});
