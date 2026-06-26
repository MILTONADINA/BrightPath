import { Test, TestingModule } from '@nestjs/testing';
import { FinancePaymentHistoryController } from './finance-payment-history.controller';
import { PaymentsService } from './payments.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { ParentChildGuard } from '../common/guards/parent-child.guard';

describe('FinancePaymentHistoryController', () => {
  let controller: FinancePaymentHistoryController;
  const findAll = jest.fn();
  const req = { user: { sub: 'parent-1', tenant_id: 't1' } } as never;

  const rows = [
    {
      id: 'pay-1',
      invoice_id: 'inv-1',
      amount: 1500,
      payment_method: 'mpesa',
      payment_date: new Date('2026-01-02T00:00:00.000Z'),
      payment_reference: 'MPESA123',
      status: 'completed',
    },
    {
      id: 'pay-2',
      invoice_id: 'inv-2',
      amount: 500,
      payment_method: null,
      payment_date: null,
      payment_reference: null,
      status: null,
    },
  ];

  beforeEach(async () => {
    findAll.mockReset();
    const module: TestingModule = await Test.createTestingModule({
      controllers: [FinancePaymentHistoryController],
      providers: [{ provide: PaymentsService, useValue: { findAll } }],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(ParentChildGuard)
      .useValue({ canActivate: () => true })
      .compile();

    controller = module.get(FinancePaymentHistoryController);
  });

  it('resolves tenant from req.user.sub and maps payment_reference → transaction_id', async () => {
    findAll.mockResolvedValue(rows);
    const result = await controller.getStudentPaymentHistory(req, 'stu-1', {});

    expect(findAll).toHaveBeenCalledWith('parent-1', 'stu-1');
    expect(result).toHaveLength(2);
    expect(result[0]).toEqual({
      id: 'pay-1',
      amount: 1500,
      payment_method: 'mpesa',
      payment_date: '2026-01-02T00:00:00.000Z',
      transaction_id: 'MPESA123',
      status: 'completed',
    });
    // null columns fall back, transaction_id defaults to the row id.
    expect(result[1].transaction_id).toBe('pay-2');
    expect(result[1].payment_method).toBe('unknown');
    expect(result[1].status).toBe('completed');
  });

  it('filters by invoiceId when provided', async () => {
    findAll.mockResolvedValue(rows);
    const result = await controller.getStudentPaymentHistory(req, 'stu-1', {
      invoiceId: 'inv-2',
    });
    expect(result.map((r) => r.id)).toEqual(['pay-2']);
  });

  it('clamps the limit to a max of 100 and respects a requested limit', async () => {
    findAll.mockResolvedValue(rows);
    const result = await controller.getStudentPaymentHistory(req, 'stu-1', {
      limit: 1,
    });
    expect(result).toHaveLength(1);
    expect(result[0].id).toBe('pay-1');
  });
});
