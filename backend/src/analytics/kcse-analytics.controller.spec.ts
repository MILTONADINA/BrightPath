import { Test, TestingModule } from '@nestjs/testing';
import { KcseAnalyticsController } from './kcse-analytics.controller';
import { KcseAnalyticsService } from './kcse-analytics.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';

describe('KcseAnalyticsController', () => {
  let controller: KcseAnalyticsController;
  const service = { getYear: jest.fn() };
  const authorizedRoleRows = [
    { role: 'exam_officer', organization_id: 'school-a' },
  ];
  const req: any = {
    user: { sub: 'u1', tenant_id: 'tenant-1' },
    authorizedRoleRows,
  };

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
    const result = await controller.getYear(2025, req);

    expect(result).toEqual({ totalCandidates: 3 });
    expect(service.getYear).toHaveBeenCalledWith('u1', 2025, {
      tenantId: 'tenant-1',
      userId: 'u1',
      authorizedRoleRows,
      organizationScope: {
        tenantWide: false,
        organizationIds: ['school-a'],
      },
    });
  });

  it('fails closed when the JWT user is absent', async () => {
    service.getYear.mockResolvedValue(null);

    expect(() => controller.getYear(2024, {} as any)).toThrow();
    expect(service.getYear).not.toHaveBeenCalled();
  });
});
