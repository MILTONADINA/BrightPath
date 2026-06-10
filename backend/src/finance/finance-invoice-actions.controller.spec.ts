import { Test, TestingModule } from '@nestjs/testing';
import { Request } from 'express';
import { FinanceInvoiceActionsController } from './finance-invoice-actions.controller';
import { FinanceInvoiceActionsService } from './finance-invoice-actions.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';

const req = { user: { sub: 'u-1' } } as unknown as Request;

describe('FinanceInvoiceActionsController', () => {
  let controller: FinanceInvoiceActionsController;
  let svc: jest.Mocked<FinanceInvoiceActionsService>;

  beforeEach(async () => {
    svc = {
      cancelInvoice: jest.fn().mockResolvedValue({ success: true }),
      voidInvoice: jest.fn().mockResolvedValue({ success: true }),
      sendReminder: jest.fn().mockResolvedValue({ success: true }),
      verifyReceipt: jest.fn().mockResolvedValue({ success: true }),
    } as unknown as jest.Mocked<FinanceInvoiceActionsService>;
    const module: TestingModule = await Test.createTestingModule({
      controllers: [FinanceInvoiceActionsController],
      providers: [{ provide: FinanceInvoiceActionsService, useValue: svc }],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();
    controller = module.get(FinanceInvoiceActionsController);
  });

  afterEach(() => jest.clearAllMocks());

  it('delegates each action with the caller sub', async () => {
    await controller.cancel(req, 'inv-1');
    expect(svc.cancelInvoice).toHaveBeenCalledWith('u-1', 'inv-1');
    await controller.void(req, 'inv-1', { status: 'cancelled' });
    expect(svc.voidInvoice).toHaveBeenCalledWith('u-1', 'inv-1', {
      status: 'cancelled',
    });
    await controller.sendReminder(req, 'inv-1', { channel: 'email' });
    expect(svc.sendReminder).toHaveBeenCalledWith('u-1', 'inv-1', {
      channel: 'email',
    });
    await controller.verifyReceipt(req, 'pay-1', { status: 'verified' });
    expect(svc.verifyReceipt).toHaveBeenCalledWith('u-1', 'pay-1', {
      status: 'verified',
    });
  });

  it('falls back to empty sub when JWT has none', async () => {
    await controller.cancel({ user: {} } as unknown as Request, 'inv-1');
    expect(svc.cancelInvoice).toHaveBeenCalledWith('', 'inv-1');
  });
});
