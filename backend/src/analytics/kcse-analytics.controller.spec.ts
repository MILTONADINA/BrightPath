import { Test, TestingModule } from '@nestjs/testing';
import { KcseAnalyticsController } from './kcse-analytics.controller';
import { KcseAnalyticsService } from './kcse-analytics.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';

describe('KcseAnalyticsController', () => {
  let controller: KcseAnalyticsController;
  const service = { getYear: jest.fn() };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [KcseAnalyticsController],
      providers: [{ provide: KcseAnalyticsService, useValue: service }],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();
    controller = module.get(KcseAnalyticsController);
  });

  afterEach(() => jest.clearAllMocks());

  it('delegates getYear with the JWT subject and year', async () => {
    service.getYear.mockResolvedValue({ totalCandidates: 3 });
    const req: any = { user: { sub: 'u1' } };

    const result = await controller.getYear(2025, req);

    expect(result).toEqual({ totalCandidates: 3 });
    expect(service.getYear).toHaveBeenCalledWith('u1', 2025);
  });

  it('passes an empty subject when the JWT user is absent', async () => {
    service.getYear.mockResolvedValue(null);

    await controller.getYear(2024, {} as any);

    expect(service.getYear).toHaveBeenCalledWith('', 2024);
  });
});
