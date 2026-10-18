import { Test, TestingModule } from '@nestjs/testing';
import { RiskAlertsController } from './risk-alerts.controller';
import { RiskAlertsService } from './risk-alerts.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';

describe('RiskAlertsController', () => {
  let controller: RiskAlertsController;
  const service = {
    acknowledge: jest.fn(),
    resolve: jest.fn(),
    dismiss: jest.fn(),
  };

  const authorizedRoleRows = [{ role: 'admin', organization_id: 'school-a' }];
  const req = {
    user: { sub: 'u1', tenant_id: 'tenant-1' },
    authorizedRoleRows,
  } as any;
  const context = {
    tenantId: 'tenant-1',
    userId: 'u1',
    authorizedRoleRows,
    organizationScope: {
      tenantWide: false,
      organizationIds: ['school-a'],
    },
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [RiskAlertsController],
      providers: [{ provide: RiskAlertsService, useValue: service }],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();
    controller = module.get(RiskAlertsController);
  });

  afterEach(() => jest.clearAllMocks());

  it('acknowledge delegates with the caller sub and alert id', async () => {
    service.acknowledge.mockResolvedValue({ id: 'a1', status: 'acknowledged' });
    expect(await controller.acknowledge('a1', req)).toEqual({
      id: 'a1',
      status: 'acknowledged',
    });
    expect(service.acknowledge).toHaveBeenCalledWith('u1', 'a1', context);
  });

  it('resolve delegates with the caller sub and alert id', async () => {
    service.resolve.mockResolvedValue({ id: 'a1', status: 'resolved' });
    expect(
      await controller.resolve('a1', { resolution: 'handled' }, req),
    ).toEqual({ id: 'a1', status: 'resolved' });
    expect(service.resolve).toHaveBeenCalledWith('u1', 'a1', context);
  });

  it('dismiss delegates with the caller sub and alert id', async () => {
    service.dismiss.mockResolvedValue({ id: 'a1', status: 'dismissed' });
    expect(
      await controller.dismiss('a1', { reason: 'false positive' }, req),
    ).toEqual({
      id: 'a1',
      status: 'dismissed',
    });
    expect(service.dismiss).toHaveBeenCalledWith('u1', 'a1', context);
  });
});
