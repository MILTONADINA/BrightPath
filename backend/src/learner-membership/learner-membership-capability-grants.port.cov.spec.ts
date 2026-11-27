import { DenyAllLearnerMembershipCapabilityGrants } from './learner-membership-capability-grants.port';

describe('deny-all learner membership grants', () => {
  it('grants no organization', async () => {
    await expect(
      new DenyAllLearnerMembershipCapabilityGrants().grantedOrganizationId(
        't1',
        'actor-1',
        'progression.batch.apply' as never,
      ),
    ).resolves.toBeNull();
  });
});
