import { Test, TestingModule } from '@nestjs/testing';
import { Request } from 'express';
import { FinanceFeeRemindersController } from './finance-fee-reminders.controller';
import { FinanceFeeRemindersService } from './finance-fee-reminders.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';

const req = { user: { sub: 'u-1' } } as unknown as Request;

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
    await controller.listRules(req);
    expect(svc.listRules).toHaveBeenCalledWith('u-1');
    await controller.createRule(req, {
      name: 'R',
      trigger_type: 'on_due',
      days_offset: 0,
    });
    expect(svc.createRule).toHaveBeenCalled();
    await controller.updateRule(req, 'r-1', { name: 'N' });
    expect(svc.updateRule).toHaveBeenCalledWith('u-1', 'r-1', { name: 'N' });
    await controller.toggleRule(req, 'r-1', true);
    expect(svc.toggleRule).toHaveBeenCalledWith('u-1', 'r-1', true);
    await controller.toggleRule(req, 'r-1');
    expect(svc.toggleRule).toHaveBeenCalledWith('u-1', 'r-1', false);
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

  it('falls back to empty sub when JWT has none', async () => {
    await controller.stats({ user: {} } as unknown as Request);
    expect(svc.stats).toHaveBeenCalledWith('');
  });
});
