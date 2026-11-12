import { Test, TestingModule } from '@nestjs/testing';
import { PlatformRevenueController } from './platform-revenue.controller';
import { PlatformRevenueService } from './platform-revenue.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { AuditDisclosureGuard } from '../audit/audit-disclosure.guard';

describe('PlatformRevenueController', () => {
  let controller: PlatformRevenueController;
  let service: {
    getDashboardTenants: jest.Mock;
    getPaymentIssues: jest.Mock;
    getMonthlyRevenue: jest.Mock;
    getRevenueByPlan: jest.Mock;
    getRevenueByCountry: jest.Mock;
    getTopTenants: jest.Mock;
    getOutstanding: jest.Mock;
    getAuditActions: jest.Mock;
    getAuditEntityTypes: jest.Mock;
  };

  beforeEach(async () => {
    service = {
      getDashboardTenants: jest.fn().mockResolvedValue([]),
      getPaymentIssues: jest.fn().mockResolvedValue({ count: 0, tenants: [] }),
      getMonthlyRevenue: jest.fn().mockResolvedValue([]),
      getRevenueByPlan: jest.fn().mockResolvedValue([]),
      getRevenueByCountry: jest.fn().mockResolvedValue([]),
      getTopTenants: jest.fn().mockResolvedValue([]),
      getOutstanding: jest.fn().mockResolvedValue([]),
      getAuditActions: jest.fn().mockResolvedValue([]),
      getAuditEntityTypes: jest.fn().mockResolvedValue([]),
    };

    const module: TestingModule = await Test.createTestingModule({
      controllers: [PlatformRevenueController],
      providers: [{ provide: PlatformRevenueService, useValue: service }],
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

    controller = module.get(PlatformRevenueController);
  });

  afterEach(() => jest.clearAllMocks());

  it('delegates dashboard tenants with the search term', async () => {
    await controller.getDashboardTenants({ search: 'acme' });
    expect(service.getDashboardTenants).toHaveBeenCalledWith('acme');
  });

  it('delegates dashboard tenants with undefined when no search', async () => {
    await controller.getDashboardTenants({});
    expect(service.getDashboardTenants).toHaveBeenCalledWith(undefined);
  });

  it('delegates payment issues', async () => {
    await controller.getPaymentIssues();
    expect(service.getPaymentIssues).toHaveBeenCalled();
  });

  it('delegates monthly revenue', async () => {
    await controller.getMonthlyRevenue();
    expect(service.getMonthlyRevenue).toHaveBeenCalled();
  });

  it('delegates revenue by plan', async () => {
    await controller.getRevenueByPlan();
    expect(service.getRevenueByPlan).toHaveBeenCalled();
  });

  it('delegates revenue by country', async () => {
    await controller.getRevenueByCountry();
    expect(service.getRevenueByCountry).toHaveBeenCalled();
  });

  it('delegates top tenants', async () => {
    await controller.getTopTenants();
    expect(service.getTopTenants).toHaveBeenCalled();
  });

  it('delegates outstanding', async () => {
    await controller.getOutstanding();
    expect(service.getOutstanding).toHaveBeenCalled();
  });

  it('delegates audit actions', async () => {
    await controller.getAuditActions();
    expect(service.getAuditActions).toHaveBeenCalled();
  });

  it('delegates audit entity types', async () => {
    await controller.getAuditEntityTypes();
    expect(service.getAuditEntityTypes).toHaveBeenCalled();
  });
});
