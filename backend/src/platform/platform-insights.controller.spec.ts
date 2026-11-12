import { Test, TestingModule } from '@nestjs/testing';
import { PlatformInsightsController } from './platform-insights.controller';
import { PlatformInsightsService } from './platform-insights.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { AuditDisclosureGuard } from '../audit/audit-disclosure.guard';

describe('PlatformInsightsController', () => {
  let controller: PlatformInsightsController;
  let insights: Record<string, jest.Mock>;

  beforeEach(async () => {
    insights = {
      getDashboardMetrics: jest.fn(),
      searchAuditLogs: jest.fn(),
      getChangelog: jest.fn(),
      getOnboardingStatus: jest.fn(),
      getCustomReports: jest.fn(),
      getMrr: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      controllers: [PlatformInsightsController],
      providers: [{ provide: PlatformInsightsService, useValue: insights }],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      // Feature 78 FR-013: the disclosure guard is proved in
      // security-audit-fr-013.spec.ts; this spec proves delegation only.
      .overrideGuard(AuditDisclosureGuard)
      .useValue({ canActivate: () => true })
      .compile();

    controller = module.get(PlatformInsightsController);
  });

  afterEach(() => jest.clearAllMocks());

  it('getDashboardMetrics delegates', () => {
    insights.getDashboardMetrics.mockReturnValue({ totalTenants: 1 });
    expect(controller.getDashboardMetrics()).toEqual({ totalTenants: 1 });
    expect(insights.getDashboardMetrics).toHaveBeenCalled();
  });

  it('searchAuditLogs forwards filters', () => {
    insights.searchAuditLogs.mockReturnValue([{ id: 'a1' }]);
    const filters = { action: 'UPDATE' };
    expect(controller.searchAuditLogs(filters)).toEqual([{ id: 'a1' }]);
    expect(insights.searchAuditLogs).toHaveBeenCalledWith(filters);
  });

  it('getChangelog delegates', () => {
    insights.getChangelog.mockReturnValue([]);
    expect(controller.getChangelog()).toEqual([]);
    expect(insights.getChangelog).toHaveBeenCalled();
  });

  it('getOnboardingStatus delegates', () => {
    insights.getOnboardingStatus.mockReturnValue([]);
    expect(controller.getOnboardingStatus()).toEqual([]);
    expect(insights.getOnboardingStatus).toHaveBeenCalled();
  });

  it('getCustomReports delegates', () => {
    insights.getCustomReports.mockReturnValue([]);
    expect(controller.getCustomReports()).toEqual([]);
    expect(insights.getCustomReports).toHaveBeenCalled();
  });

  it('getMrr delegates', () => {
    insights.getMrr.mockReturnValue({ current_mrr: '100.00' });
    expect(controller.getMrr()).toEqual({ current_mrr: '100.00' });
    expect(insights.getMrr).toHaveBeenCalled();
  });
});
