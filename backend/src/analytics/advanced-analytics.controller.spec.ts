import { Test, TestingModule } from '@nestjs/testing';
import { AdvancedAnalyticsController } from './advanced-analytics.controller';
import { AdvancedAnalyticsService } from './advanced-analytics.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';

describe('AdvancedAnalyticsController', () => {
  let controller: AdvancedAnalyticsController;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [AdvancedAnalyticsController],
      providers: [
        { provide: AdvancedAnalyticsService, useValue: {} },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();

    controller = module.get<AdvancedAnalyticsController>(AdvancedAnalyticsController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });
});
