import { Test, TestingModule } from '@nestjs/testing';
import { AdminCostMetricsController } from './admin-cost-metrics.controller';
import { AdminCostMetricsService } from './admin-cost-metrics.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { RoleScopedRequest } from '../auth/roles.guard';

describe('AdminCostMetricsController', () => {
  let controller: AdminCostMetricsController;

  const mockService = {
    costMetrics: jest.fn().mockResolvedValue({
      estimatedMonthlyCost: '25.00',
    }),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [AdminCostMetricsController],
      providers: [{ provide: AdminCostMetricsService, useValue: mockService }],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();

    controller = module.get<AdminCostMetricsController>(
      AdminCostMetricsController,
    );
  });

  afterEach(() => jest.clearAllMocks());

  const mockReq = (sub = 'user-1'): RoleScopedRequest =>
    ({
      user: { sub, tenant_id: 'tenant-authenticated' },
      organizationScope: { tenantWide: true, organizationIds: [] },
    }) as RoleScopedRequest;

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  it('delegates with the immutable authenticated tenant snapshot', async () => {
    const result = await controller.costMetrics(mockReq('user-9'));

    expect(mockService.costMetrics).toHaveBeenCalledWith(
      'tenant-authenticated',
    );
    expect(result).toEqual({ estimatedMonthlyCost: '25.00' });
  });

  it('rejects a school-scoped administrator before any aggregate runs', async () => {
    const req = mockReq();
    req.organizationScope = {
      tenantWide: false,
      organizationIds: ['school-a'],
    };

    expect(() => controller.costMetrics(req)).toThrow(/tenant-wide authority/i);
    expect(mockService.costMetrics).not.toHaveBeenCalled();
  });
});
