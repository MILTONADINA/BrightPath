import { GUARDS_METADATA } from '@nestjs/common/constants';
import { moduleControllers } from '../common/testing/feature-route-dto-census.spec-helper';
import { LearnerMembershipOperationGuard } from './learner-membership-operation.guard';
import { LearnerMembershipModule } from './learner-membership.module';
import { ProgressionPolicyModule } from './progression-policy.module';

/**
 * FR-005: every controller of the feature is bound to the feature operation
 * guard, its own default-deny. A guard built by hand in a test proves nothing
 * about the binding, so this reads what each module actually serves.
 */
const controllers = [LearnerMembershipModule, ProgressionPolicyModule].flatMap(
  (module) => moduleControllers(module),
);

describe('feature 22 controllers carry the feature operation guard', () => {
  it('covers every controller of the two modules', () => {
    expect(controllers.map((controller) => controller.name).sort()).toEqual([
      'ProgressionBatchesController',
      'ProgressionDecisionsController',
      'ProgressionPoliciesController',
      'ProgressionPolicyReferencesController',
      'TransfersController',
    ]);
  });

  it.each(controllers.map((controller) => [controller.name, controller]))(
    '%s',
    (_name, controller) => {
      expect(Reflect.getMetadata(GUARDS_METADATA, controller)).toContain(
        LearnerMembershipOperationGuard,
      );
    },
  );
});
