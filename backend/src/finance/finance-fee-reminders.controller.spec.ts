import { Test, TestingModule } from '@nestjs/testing';
import { ForbiddenException } from '@nestjs/common';
import type { RoleScopedRequest } from '../auth/roles.guard';
import { FinanceFeeRemindersController } from './finance-fee-reminders.controller';
import { FinanceFeeRemindersService } from './finance-fee-reminders.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';

const req = {
  user: { sub: 'u-1', tenant_id: 'tenant-1' },
  organizationScope: { tenantWide: true, organizationIds: [] },
} as RoleScopedRequest;

describe('FinanceFeeRemindersController', () => {
  let controller: FinanceFeeRemindersController;
  let svc: jest.Mocked<FinanceFeeRemindersService>;

  beforeEach(async () => {
    svc = {
      listRules: jest.fn().mockResolvedValue([]),
      createRule: jest.fn().mockResolvedValue({}),
      updateRule: jest.fn().mockResolvedValue({}),
      toggleRule: jest.fn().mockResolvedValue({ success: true }),
      removeRule: jest.fn().mockResolvedValue({ success: true }),
      listLogs: jest.fn().mockResolvedValue([]),
      stats: jest.fn().mockResolvedValue({}),
    } as unknown as jest.Mocked<FinanceFeeRemindersService>;
    const module: TestingModule = await Test.createTestingModule({
      controllers: [FinanceFeeRemindersController],
      providers: [{ provide: FinanceFeeRemindersService, useValue: svc }],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();
    controller = module.get(FinanceFeeRemindersController);
  });

  afterEach(() => jest.clearAllMocks());

  it('delegates rule CRUD + toggle', async () => {
    await controller.listRules(req, {});
    expect(svc.listRules).toHaveBeenCalledWith('u-1', {});
    await controller.createRule(req, {
      name: 'R',
      trigger_type: 'on_due',
      days_offset: 0,
    });
    expect(svc.createRule).toHaveBeenCalled();
    await controller.updateRule(req, 'r-1', { name: 'N' });
    expect(svc.updateRule).toHaveBeenCalledWith('u-1', 'r-1', { name: 'N' });
    await controller.toggleRule(req, 'r-1', { enabled: true });
    expect(svc.toggleRule).toHaveBeenCalledWith('u-1', 'r-1', true);
    await controller.removeRule(req, 'r-1');
    expect(svc.removeRule).toHaveBeenCalledWith('u-1', 'r-1');
  });

  it('listLogs parses limit (default 100 on NaN); stats delegates', async () => {
    await controller.listLogs(req, 'r-1', '50');
    expect(svc.listLogs).toHaveBeenCalledWith('u-1', 'r-1', 50);
    await controller.listLogs(req, undefined, 'x');
    expect(svc.listLogs).toHaveBeenCalledWith('u-1', undefined, 100);
    await controller.stats(req);
    expect(svc.stats).toHaveBeenCalledWith('u-1');
  });

  it('denies a school-scoped caller before reading tenant-global stats', async () => {
    expect(() =>
      controller.stats({
        user: { sub: 'u-1', tenant_id: 'tenant-1' },
        organizationScope: {
          tenantWide: false,
          organizationIds: ['school-a'],
        },
      } as RoleScopedRequest),
    ).toThrow(ForbiddenException);
    expect(svc.stats).not.toHaveBeenCalled();
  });
});
