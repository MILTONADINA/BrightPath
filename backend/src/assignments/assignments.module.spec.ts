import { AssignmentsModule } from './assignments.module';
import { LMS_JOURNEY_PROFILE_RESOLVER } from './journey/lms-assignment-journey-admission.guard';

describe('AssignmentsModule', () => {
  it('should be defined', () => {
    expect(AssignmentsModule).toBeDefined();
  });

  it('leaves the journey profile resolver disabled', () => {
    const providers = Reflect.getMetadata(
      'providers',
      AssignmentsModule,
    ) as Array<{
      provide?: unknown;
      useValue?: () => unknown;
    }>;
    const resolver = providers.find(
      (p) => p.provide === LMS_JOURNEY_PROFILE_RESOLVER,
    );
    expect(resolver?.useValue?.()).toBeUndefined();
  });
});
