import { AssignmentsModule } from './assignments.module';
import {
  DisabledJourneyFileStatePort,
  LMS_JOURNEY_FILE_STATE_PORT,
} from './journey/lms-assignment-file-state.port';
import { LMS_JOURNEY_PROFILE_RESOLVER } from './journey/lms-assignment-journey-admission.guard';

describe('AssignmentsModule', () => {
  it('binds the journey file-state port to the disabled adapter', () => {
    const providers = Reflect.getMetadata(
      'providers',
      AssignmentsModule,
    ) as Array<{ provide?: unknown; useClass?: unknown }>;
    const port = providers.find(
      (p) => p.provide === LMS_JOURNEY_FILE_STATE_PORT,
    );
    expect(port?.useClass).toBe(DisabledJourneyFileStatePort);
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
