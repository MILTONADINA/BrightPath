import { Test, TestingModule } from '@nestjs/testing';
import { Request } from 'express';
import { FinancePaymentsExtraController } from './finance-payments-extra.controller';
import { FinancePaymentsExtraService } from './finance-payments-extra.service';
import { PaymentsService } from './payments.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';

const req = { user: { sub: 'u-1' } } as unknown as Request;

describe('FinancePaymentsExtraController', () => {
  let controller: FinancePaymentsExtraController;
  let payments: jest.Mocked<PaymentsService>;
  let extra: jest.Mocked<FinancePaymentsExtraService>;

  beforeEach(async () => {
    payments = {
      findUnmatched: jest.fn().mockResolvedValue([]),
      update: jest.fn().mockResolvedValue({ id: 'p-1' }),
    } as unknown as jest.Mocked<PaymentsService>;
    extra = {
      findDuplicate: jest.fn().mockResolvedValue(null),
      findReceiptsByInvoice: jest.fn().mockResolvedValue([]),
      findUnreconciledInvoices: jest.fn().mockResolvedValue([]),
      createPending: jest.fn().mockResolvedValue({ paymentId: 'p-new' }),
    } as unknown as jest.Mocked<FinancePaymentsExtraService>;

    const module: TestingModule = await Test.createTestingModule({
      controllers: [FinancePaymentsExtraController],
      providers: [
        { provide: PaymentsService, useValue: payments },
        { provide: FinancePaymentsExtraService, useValue: extra },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();
    controller = module.get(FinancePaymentsExtraController);
  });

  afterEach(() => jest.clearAllMocks());

  it('unreconciledPayments delegates to findUnmatched', async () => {
    await controller.unreconciledPayments(req);
    expect(payments.findUnmatched).toHaveBeenCalledWith('u-1');
  });

  it('checkDuplicate passes txn + method (empty txn default)', async () => {
    await controller.checkDuplicate(req, 'TXN-1', 'mpesa');
    expect(extra.findDuplicate).toHaveBeenCalledWith('u-1', 'TXN-1', 'mpesa');
    await controller.checkDuplicate(req);
    expect(extra.findDuplicate).toHaveBeenCalledWith('u-1', '', undefined);
  });

  it('createPending / unreconciledInvoices / invoiceReceipts delegate', async () => {
    const dto = { invoiceId: 'inv-1', amount: 5000, paymentIntentId: 'pi_1' };
    await controller.createPending(req, dto);
    expect(extra.createPending).toHaveBeenCalledWith('u-1', dto);
    await controller.unreconciledInvoices(req);
    expect(extra.findUnreconciledInvoices).toHaveBeenCalledWith('u-1');
    await controller.invoiceReceipts(req, 'inv-1');
    expect(extra.findReceiptsByInvoice).toHaveBeenCalledWith('u-1', 'inv-1');
  });

  it('updatePayment converts payment_date to a Date and forwards the rest', async () => {
    await controller.updatePayment(req, 'p-1', {
      amount: 100,
      status: 'completed',
      payment_date: '2026-06-05',
    });
    const [uid, id, data] = payments.update.mock.calls[0];
    expect(uid).toBe('u-1');
    expect(id).toBe('p-1');
    expect(data.amount).toBe(100);
    expect(data.status).toBe('completed');
    expect(data.payment_date).toBeInstanceOf(Date);
  });

  it('updatePayment omits payment_date when not provided', async () => {
    await controller.updatePayment(req, 'p-1', { status: 'failed' });
    expect(payments.update.mock.calls[0][2]).not.toHaveProperty('payment_date');
  });

  it('falls back to empty sub when JWT has none', async () => {
    await controller.unreconciledPayments({ user: {} } as unknown as Request);
    expect(payments.findUnmatched).toHaveBeenCalledWith('');
  });
});
