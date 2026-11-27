import { Test, TestingModule } from '@nestjs/testing';
import { DataHealthController } from './data-health.controller';
import { DataHealthService } from './data-health.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { BadRequestException } from '@nestjs/common';

describe('DataHealthController', () => {
  let controller: DataHealthController;
  let dataHealthService: { getDataHealth: jest.Mock };

  beforeEach(async () => {
    dataHealthService = { getDataHealth: jest.fn() };
    const module: TestingModule = await Test.createTestingModule({
      controllers: [DataHealthController],
      providers: [{ provide: DataHealthService, useValue: dataHealthService }],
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
    const report = [{ id: 'students-no-guardian', count: 0 }];
    dataHealthService.getDataHealth.mockResolvedValue(report);
    const scope = {
      tenantWide: false,
      organizationIds: ['school-1'],
    };

    const result = await controller.getDataHealth(
      {
        user: { sub: 'u-1', tenant_id: 't-1' },
        organizationScope: scope,
      } as never,
      {},
    );

    expect(result).toBe(report);
    expect(dataHealthService.getDataHealth).toHaveBeenCalledWith('t-1', scope);
  });

  it('ignores the client tenantId query param for scoping', async () => {
    dataHealthService.getDataHealth.mockResolvedValue([]);

    await controller.getDataHealth(
      {
        user: { sub: 'u-1', tenant_id: 't-real' },
        organizationScope: { tenantWide: true, organizationIds: [] },
      } as never,
      { tenantId: 't-spoofed' },
    );

    // tenant comes from the JWT-resolved value, never the query param
    expect(dataHealthService.getDataHealth).toHaveBeenCalledWith(
      't-real',
      expect.objectContaining({ tenantWide: true }),
    );
  });

  it('lets a platform actor explicitly target a tenant', async () => {
    dataHealthService.getDataHealth.mockResolvedValue([]);
    const result = await controller.getDataHealth(
      {
        user: { sub: 'platform-1' },
        organizationScope: { tenantWide: true, organizationIds: [] },
      } as never,
      { tenantId: 't-target' },
    );
    expect(dataHealthService.getDataHealth).toHaveBeenCalledWith('t-target', {
      tenantWide: true,
      organizationIds: [],
    });
    expect(result).toEqual([]);
  });

  it('rejects a platform request without an explicit target tenant', async () => {
    await expect(
      controller.getDataHealth(
        {
          user: { sub: 'platform-1' },
          organizationScope: { tenantWide: true, organizationIds: [] },
        } as never,
        {},
      ),
    ).rejects.toThrow(BadRequestException);
    expect(dataHealthService.getDataHealth).not.toHaveBeenCalled();
  });
});
