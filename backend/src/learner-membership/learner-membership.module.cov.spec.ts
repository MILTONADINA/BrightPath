import { LEARNER_MEMBERSHIP_ENABLED_OPERATIONS } from './learner-membership-operations';
import { LearnerMembershipModule } from './learner-membership.module';

describe('LearnerMembershipModule factory', () => {
  it('builds the admitted operation set from the enabled profile', () => {
    const providers = Reflect.getMetadata(
      'providers',
      LearnerMembershipModule,
    ) as Array<{
      provide?: unknown;
      useFactory?: () => unknown;
    }>;
    const factory = providers.find(
      (provider) => provider.provide === LEARNER_MEMBERSHIP_ENABLED_OPERATIONS,
    );
    expect(factory?.useFactory?.()).toBeInstanceOf(Set);
  });
});
