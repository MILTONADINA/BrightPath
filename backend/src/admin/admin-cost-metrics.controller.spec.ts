import { Test, TestingModule } from '@nestjs/testing';
import { AdminCostMetricsController } from './admin-cost-metrics.controller';
import { AdminCostMetricsService } from './admin-cost-metrics.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { AuthenticatedRequest } from '../auth/authenticated-request.interface';

describe('AdminCostMetricsController', () => {
  let controller: AdminCostMetricsController;

  const mockService = {
    costMetrics: jest.fn().mockResolvedValue({ estimatedMonthlyCost: 25 }),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [AdminCostMetricsController],
      providers: [
        { provide: AdminCostMetricsService, useValue: mockService },
      ],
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

  const mockReq = (sub = 'user-1'): AuthenticatedRequest =>
    ({ user: { sub } }) as AuthenticatedRequest;

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  it('delegates to the service with the caller sub', async () => {
    const result = await controller.costMetrics(mockReq('user-9'));

    expect(mockService.costMetrics).toHaveBeenCalledWith('user-9');
    expect(result).toEqual({ estimatedMonthlyCost: 25 });
  });
});
