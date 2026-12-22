import { MODULE_METADATA } from '@nestjs/common/constants';
import { ActivitiesModule } from './activities.module';
import { ActivitiesController } from './activities.controller';
import { ActivitiesService } from './activities.service';

describe('ActivitiesModule', () => {
  it('should be defined', () => {
    // The module is wired: it serves its HTTP controller and provides its
    // service (an unwired module compiles but routes nothing).
    const controllers: unknown[] =
      Reflect.getMetadata(MODULE_METADATA.CONTROLLERS, ActivitiesModule) ?? [];
    const providers: unknown[] =
      Reflect.getMetadata(MODULE_METADATA.PROVIDERS, ActivitiesModule) ?? [];
    expect(controllers).toContain(ActivitiesController);
    expect(providers).toContain(ActivitiesService);
  });
});
