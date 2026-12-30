import { MODULE_METADATA } from '@nestjs/common/constants';
import { AnalyticsModule } from './analytics.module';
import { AnalyticsController } from './analytics.controller';
import { StatsService } from './stats.service';

describe('AnalyticsModule', () => {
  it('should be defined', () => {
    // The module is wired: it serves its HTTP controller and provides its
    // service (an unwired module compiles but routes nothing).
    const controllers: unknown[] =
      Reflect.getMetadata(MODULE_METADATA.CONTROLLERS, AnalyticsModule) ?? [];
    const providers: unknown[] =
      Reflect.getMetadata(MODULE_METADATA.PROVIDERS, AnalyticsModule) ?? [];
    expect(controllers).toContain(AnalyticsController);
    expect(providers).toContain(StatsService);
  });
});
