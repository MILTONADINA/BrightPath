import { Test, TestingModule } from '@nestjs/testing';
import { Request } from 'express';
import { FinanceInvoiceActionsController } from './finance-invoice-actions.controller';
import { FinanceInvoiceActionsService } from './finance-invoice-actions.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';

const req = { user: { sub: 'u-1' }, headers: {} } as unknown as Request;
const reqNoSub = { user: {} } as unknown as Request;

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

  it('cancel delegates with the caller sub and id', async () => {
    const res = await controller.cancel(req, 'inv-1');
    expect(svc.cancelInvoice).toHaveBeenCalledWith('u-1', 'inv-1');
    expect(res).toEqual({ success: true });
  });

  it('void delegates with the caller sub, id and dto', async () => {
    await controller.void(req, 'inv-1', {
      metadata: { voided_reason: 'duplicate' },
    });
    expect(svc.voidInvoice).toHaveBeenCalledWith('u-1', 'inv-1', {
      metadata: { voided_reason: 'duplicate' },
    });
  });

  it('sendReminder delegates with the caller sub, id and dto', async () => {
    await controller.sendReminder(req, 'inv-1', { channel: 'email' });
    expect(svc.sendReminder).toHaveBeenCalledWith(
      'u-1',
      'inv-1',
      { channel: 'email' },
      undefined,
    );
  });

  it('forwards the outer request identity to the durable reminder claim', async () => {
    const identifiedReq = {
      user: { sub: 'u-1' },
      headers: { 'x-idempotency-key': 'outer-request-tagged' },
    } as unknown as Request;

    await controller.sendReminder(identifiedReq, 'inv-1', { channel: 'sms' });

    expect(svc.sendReminder).toHaveBeenCalledWith(
      'u-1',
      'inv-1',
      { channel: 'sms' },
      'outer-request-tagged',
    );
  });

  it('verifyReceipt delegates with the caller sub, id and dto', async () => {
    await controller.verifyReceipt(req, 'pay-1', { status: 'verified' });
    expect(svc.verifyReceipt).toHaveBeenCalledWith('u-1', 'pay-1', {
      status: 'verified',
    });
  });

  it('falls back to an empty sub on every handler when the JWT has none', async () => {
    await controller.cancel(reqNoSub, 'inv-1');
    expect(svc.cancelInvoice).toHaveBeenCalledWith('', 'inv-1');
    await controller.void(reqNoSub, 'inv-1', {});
    expect(svc.voidInvoice).toHaveBeenCalledWith('', 'inv-1', {});
    await controller.sendReminder(reqNoSub, 'inv-1', {});
    expect(svc.sendReminder).toHaveBeenCalledWith('', 'inv-1', {}, undefined);
    await controller.verifyReceipt(reqNoSub, 'pay-1', { status: 'verified' });
    expect(svc.verifyReceipt).toHaveBeenCalledWith('', 'pay-1', {
      status: 'verified',
    });
  });
});
