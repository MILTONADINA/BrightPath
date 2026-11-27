import { effectiveLatePolicy } from './tertiary-late-policy.service';

describe('effectiveLatePolicy', () => {
  it('is absent when grace or meaning was not set', () => {
    expect(
      effectiveLatePolicy({
        id: 'late-1',
        policy_version_id: 'policy-1',
        status: 'ACTIVE',
        grace_interval_minutes: null,
        late_state_meaning: 'COUNTS_ABSENT',
        aggregate_consequence: null,
        version_no: 1,
        supersedes_id: null,
      }),
    ).toBeNull();
  });
});
