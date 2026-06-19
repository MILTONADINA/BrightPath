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

  const user = { sub: 'u1' };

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
    expect(await controller.acknowledge('a1', user)).toEqual({
      id: 'a1',
      status: 'acknowledged',
    });
    expect(service.acknowledge).toHaveBeenCalledWith('u1', 'a1');
  });

  it('resolve delegates with the caller sub and alert id', async () => {
    service.resolve.mockResolvedValue({ id: 'a1', status: 'resolved' });
    expect(
      await controller.resolve('a1', { resolution: 'handled' }, user),
    ).toEqual({ id: 'a1', status: 'resolved' });
    expect(service.resolve).toHaveBeenCalledWith('u1', 'a1');
  });

  it('dismiss delegates with the caller sub and alert id', async () => {
    service.dismiss.mockResolvedValue({ id: 'a1', status: 'dismissed' });
    expect(
      await controller.dismiss('a1', { reason: 'false positive' }, user),
    ).toEqual({
      id: 'a1',
      status: 'dismissed',
    });
    expect(service.dismiss).toHaveBeenCalledWith('u1', 'a1');
  });
});
