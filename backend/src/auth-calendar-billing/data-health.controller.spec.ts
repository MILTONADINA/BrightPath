import { Test, TestingModule } from '@nestjs/testing';
import { DataHealthController } from './data-health.controller';
import { AuthCalendarBillingService } from './auth-calendar-billing.service';
import { DataHealthService } from './data-health.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';

describe('DataHealthController', () => {
  let controller: DataHealthController;
  let authService: { getTenantId: jest.Mock };
  let dataHealthService: { getDataHealth: jest.Mock };

  beforeEach(async () => {
    authService = { getTenantId: jest.fn() };
    dataHealthService = { getDataHealth: jest.fn() };
    const module: TestingModule = await Test.createTestingModule({
      controllers: [DataHealthController],
      providers: [
        { provide: AuthCalendarBillingService, useValue: authService },
        { provide: DataHealthService, useValue: dataHealthService },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();
    controller = module.get(DataHealthController);
  });

  afterEach(() => jest.clearAllMocks());

  it('resolves the tenant from the JWT and returns the report', async () => {
    authService.getTenantId.mockResolvedValue('t-1');
    const report = [{ id: 'students-no-guardian', count: 0 }];
    dataHealthService.getDataHealth.mockResolvedValue(report);

    const result = await controller.getDataHealth({ sub: 'u-1' }, {});

    expect(result).toBe(report);
    expect(authService.getTenantId).toHaveBeenCalledWith('u-1');
    expect(dataHealthService.getDataHealth).toHaveBeenCalledWith('t-1');
  });

  it('ignores the client tenantId query param for scoping', async () => {
    authService.getTenantId.mockResolvedValue('t-real');
    dataHealthService.getDataHealth.mockResolvedValue([]);

    await controller.getDataHealth({ sub: 'u-1' }, { tenantId: 't-spoofed' });

    // tenant comes from the JWT-resolved value, never the query param
    expect(dataHealthService.getDataHealth).toHaveBeenCalledWith('t-real');
  });

  it('passes a null tenant through to the service', async () => {
    authService.getTenantId.mockResolvedValue(null);
    dataHealthService.getDataHealth.mockResolvedValue([]);
    const result = await controller.getDataHealth({ sub: 'u-1' }, {});
    expect(dataHealthService.getDataHealth).toHaveBeenCalledWith(null);
    expect(result).toEqual([]);
  });
});
