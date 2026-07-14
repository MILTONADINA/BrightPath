import { Test, TestingModule } from '@nestjs/testing';
import { Request } from 'express';
import { FinanceFeeReminderTriggerController } from './finance-fee-reminder-trigger.controller';
import { FinanceFeeReminderTriggerService } from './finance-fee-reminder-trigger.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';

const req = { user: { sub: 'u-1' } } as unknown as Request;

describe('FinanceFeeReminderTriggerController', () => {
  let controller: FinanceFeeReminderTriggerController;
  let svc: jest.Mocked<FinanceFeeReminderTriggerService>;

  beforeEach(async () => {
    svc = {
      trigger: jest
        .fn()
        .mockResolvedValue({ triggered: 0, errors: 0, processed: 0 }),
    } as unknown as jest.Mocked<FinanceFeeReminderTriggerService>;
    const module: TestingModule = await Test.createTestingModule({
      controllers: [FinanceFeeReminderTriggerController],
      providers: [{ provide: FinanceFeeReminderTriggerService, useValue: svc }],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();
    controller = module.get(FinanceFeeReminderTriggerController);
  });

  afterEach(() => jest.clearAllMocks());

  it('delegates with the caller sub + ruleId', async () => {
    await controller.trigger(req, { ruleId: 'r-1' });
    expect(svc.trigger).toHaveBeenCalledWith('u-1', 'r-1');
  });

  it('delegates undefined ruleId when omitted', async () => {
    await controller.trigger(req, {});
    expect(svc.trigger).toHaveBeenCalledWith('u-1', undefined);
  });

  it('falls back to empty sub when JWT has none', async () => {
    await controller.trigger({ user: {} } as unknown as Request, {});
    expect(svc.trigger).toHaveBeenCalledWith('', undefined);
  });
});
