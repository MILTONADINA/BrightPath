import { Test, TestingModule } from '@nestjs/testing';
import { InstitutionStatsController } from './institution-stats.controller';
import { InstitutionStatsService } from './services/institution-stats.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';

describe('InstitutionStatsController', () => {
  let controller: InstitutionStatsController;
  const service = {
    juniorSecondaryStats: jest
      .fn()
      .mockResolvedValue({ activePathways: 0, clubCount: 2 }),
    prePrimaryStats: jest
      .fn()
      .mockResolvedValue({ totalMilestoneRecords: 5, todayReports: 1 }),
    primaryStats: jest
      .fn()
      .mockResolvedValue({ activeHomework: 3, activePrefects: 4 }),
    secondaryStats: jest
      .fn()
      .mockResolvedValue({ pendingApplications: 6, activeCombinations: 7 }),
  };
  const req = { user: { sub: 'user-1' } } as never;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [InstitutionStatsController],
      providers: [{ provide: InstitutionStatsService, useValue: service }],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();
    controller = module.get(InstitutionStatsController);
  });

  afterEach(() => jest.clearAllMocks());

  it('juniorSecondaryStats delegates with caller sub', async () => {
    await controller.juniorSecondaryStats(req);
    expect(service.juniorSecondaryStats).toHaveBeenCalledWith('user-1');
  });

  it('prePrimaryStats delegates with caller sub', async () => {
    await controller.prePrimaryStats(req);
    expect(service.prePrimaryStats).toHaveBeenCalledWith('user-1');
  });

  it('primaryStats delegates with caller sub', async () => {
    await controller.primaryStats(req);
    expect(service.primaryStats).toHaveBeenCalledWith('user-1');
  });

  it('secondaryStats delegates with caller sub', async () => {
    await controller.secondaryStats(req);
    expect(service.secondaryStats).toHaveBeenCalledWith('user-1');
  });
});
