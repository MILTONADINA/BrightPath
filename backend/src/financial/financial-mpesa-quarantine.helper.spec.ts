import {
  quarantineProviderConfirmedMpesa,
  settleQueriedMpesaPayment,
} from './financial-mpesa-quarantine.helper';
import {
  lockAndAssertInvoiceRelations,
  lockAndAssertPaymentRelations,
} from '../finance/finance-exact-relation-guard.helper';
import { creditLockedRequired } from '../finance/required-invoice-credit.helper';

jest.mock('../finance/finance-exact-relation-guard.helper', () => ({
  lockAndAssertInvoiceRelations: jest
    .fn()
    .mockImplementation(async (tx: unknown, args: Record<string, unknown>) =>
      Object.freeze({
        tx,
        tenantId: args.tenantId,
        invoiceId: args.invoiceId,
        actorScope: args.actorScope,
      }),
    ),
  lockAndAssertPaymentRelations: jest.fn().mockResolvedValue(undefined),
}));
jest.mock('../finance/required-invoice-credit.helper', () => ({
  creditLockedRequired: jest.fn().mockResolvedValue('paid'),
}));

const payment = {
  id: 'payment-1',
  student_id: 'student-1',
  invoice_id: 'invoice-1',
  metadata: {},
  currency: 'KES',
  amount: '100.00',
};
const invoiceGuard = jest.mocked(lockAndAssertInvoiceRelations);

describe('legacy M-Pesa settlement identity', () => {
  beforeEach(() => jest.clearAllMocks());

  it('does not settle a row whose student changed after the authorized read', async () => {
    const updateMany = jest.fn();
    const tx = {
      payments: {
        findFirst: jest.fn().mockResolvedValue({
          ...payment,
          student_id: 'student-2',
        }),
        updateMany,
      },
    };
    const prisma = {
      $transaction: jest.fn((run) => run(tx)),
    };

    await expect(
      settleQueriedMpesaPayment(
        prisma as never,
        'tenant-1',
        payment,
        'completed',
        'confirmed',
      ),
    ).rejects.toThrow('payment identity changed');
    expect(updateMany).not.toHaveBeenCalled();
  });

  it('binds provider-cash quarantine to the same authorized student identity', async () => {
    const queryRaw = jest.fn().mockResolvedValue([]);
    const updateMany = jest.fn();
    const tx = {
      $queryRaw: queryRaw,
      payments: { updateMany },
    };
    const prisma = {
      $transaction: jest.fn((run) => run(tx)),
    };

    await expect(
      quarantineProviderConfirmedMpesa(
        prisma as never,
        'tenant-1',
        payment,
        'confirmed',
        new Error('relation poison'),
      ),
    ).resolves.toBeNull();

    expect(queryRaw.mock.calls[0][0].values).toContain('student-1');
    expect(updateMany).not.toHaveBeenCalled();
  });

  it('stages completion under the retained invoice capability then proves the final graph', async () => {
    const tx = {
      payments: {
        findFirst: jest.fn().mockResolvedValue(payment),
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
      invoices: {
        findFirst: jest.fn().mockResolvedValue({
          id: 'invoice-1',
          status: 'pending',
          currency: 'KES',
        }),
      },
    };
    const prisma = { $transaction: jest.fn((run) => run(tx)) };

    await expect(
      settleQueriedMpesaPayment(
        prisma as never,
        'tenant-1',
        payment,
        'completed',
        'confirmed',
      ),
    ).resolves.toBe(true);

    expect(creditLockedRequired).toHaveBeenCalledWith(
      tx,
      expect.objectContaining({ tx, invoiceId: 'invoice-1' }),
      '100.00',
    );
    expect(lockAndAssertPaymentRelations).toHaveBeenCalledTimes(2);
  });

  it('does not publish success when the post-stage payment proof rejects', async () => {
    const guard = jest.mocked(lockAndAssertPaymentRelations);
    guard
      .mockResolvedValueOnce(undefined)
      .mockRejectedValueOnce(new Error('final graph poison'));
    const tx = {
      payments: {
        findFirst: jest.fn().mockResolvedValue(payment),
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
      invoices: {
        findFirst: jest.fn().mockResolvedValue({
          id: 'invoice-1',
          status: 'pending',
          currency: 'KES',
        }),
      },
    };
    const prisma = { $transaction: jest.fn((run) => run(tx)) };

    await expect(
      settleQueriedMpesaPayment(
        prisma as never,
        'tenant-1',
        payment,
        'completed',
        'confirmed',
      ),
    ).rejects.toThrow('final graph poison');
    expect(tx.payments.updateMany).toHaveBeenCalled();
    expect(creditLockedRequired).toHaveBeenCalled();
  });

  it('leaves a settlement unchanged when the tenant-owned pending row vanished', async () => {
    const tx = {
      payments: {
        findFirst: jest.fn().mockResolvedValue(null),
        updateMany: jest.fn(),
      },
    };
    const prisma = { $transaction: jest.fn((run) => run(tx)) };

    await expect(
      settleQueriedMpesaPayment(
        prisma as never,
        'tenant-1',
        payment,
        'failed',
        'cancelled',
      ),
    ).resolves.toBe(false);
    expect(tx.payments.updateMany).not.toHaveBeenCalled();
  });

  it('does not publish settlement when the pending-row compare-and-set loses', async () => {
    const tx = {
      payments: {
        findFirst: jest.fn().mockResolvedValue({
          ...payment,
          invoice_id: null,
        }),
        updateMany: jest.fn().mockResolvedValue({ count: 0 }),
      },
    };
    const prisma = { $transaction: jest.fn((run) => run(tx)) };

    await expect(
      settleQueriedMpesaPayment(
        prisma as never,
        'tenant-1',
        payment,
        'failed',
        'cancelled',
      ),
    ).resolves.toBe(false);
    expect(creditLockedRequired).not.toHaveBeenCalled();
  });

  it('fails closed if the retained invoice capability disappears before credit', async () => {
    invoiceGuard.mockResolvedValueOnce(null as never);
    const tx = {
      payments: {
        findFirst: jest.fn().mockResolvedValue(payment),
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
      invoices: {
        findFirst: jest.fn().mockResolvedValue({
          id: 'invoice-1',
          status: 'pending',
          currency: 'KES',
        }),
      },
    };
    const prisma = { $transaction: jest.fn((run) => run(tx)) };

    await expect(
      settleQueriedMpesaPayment(
        prisma as never,
        'tenant-1',
        payment,
        'completed',
        'confirmed',
      ),
    ).rejects.toThrow('M-Pesa invoice lock was not retained');
    expect(creditLockedRequired).not.toHaveBeenCalled();
  });

  it('rejects an ambiguous provider-cash quarantine identity', async () => {
    const tx = {
      $queryRaw: jest.fn().mockResolvedValue([
        { id: payment.id, invoice_id: payment.invoice_id, metadata: {} },
        { id: payment.id, invoice_id: payment.invoice_id, metadata: {} },
      ]),
      payments: { updateMany: jest.fn() },
    };
    const prisma = { $transaction: jest.fn((run) => run(tx)) };

    await expect(
      quarantineProviderConfirmedMpesa(
        prisma as never,
        'tenant-1',
        payment,
        'confirmed',
        new Error('invoice poison'),
      ),
    ).rejects.toThrow('M-Pesa payment identity was ambiguous');
    expect(tx.payments.updateMany).not.toHaveBeenCalled();
  });

  it('preserves live metadata while quarantining provider-confirmed cash', async () => {
    const tx = {
      $queryRaw: jest.fn().mockResolvedValue([
        {
          id: payment.id,
          invoice_id: payment.invoice_id,
          metadata: { provider_trace: 'trace-1' },
        },
      ]),
      payments: { updateMany: jest.fn().mockResolvedValue({ count: 1 }) },
    };
    const prisma = { $transaction: jest.fn((run) => run(tx)) };

    const quarantinedAt = await quarantineProviderConfirmedMpesa(
      prisma as never,
      'tenant-1',
      payment,
      'confirmed',
      new Error('terminal invoice'),
    );

    expect(quarantinedAt).toBeInstanceOf(Date);
    expect(tx.payments.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          tenant_id: 'tenant-1',
          invoice_id: 'invoice-1',
          status: 'pending',
        }),
        data: expect.objectContaining({
          status: 'completed',
          invoice_id: null,
          metadata: expect.objectContaining({
            provider_trace: 'trace-1',
            provider_confirmed: true,
            original_invoice_id: 'invoice-1',
            review_reason: 'terminal invoice',
          }),
        }),
      }),
    );
  });

  it('throws when provider-cash quarantine loses its pending-row claim', async () => {
    const tx = {
      $queryRaw: jest
        .fn()
        .mockResolvedValue([
          { id: payment.id, invoice_id: payment.invoice_id, metadata: null },
        ]),
      payments: { updateMany: jest.fn().mockResolvedValue({ count: 0 }) },
    };
    const prisma = { $transaction: jest.fn((run) => run(tx)) };

    await expect(
      quarantineProviderConfirmedMpesa(
        prisma as never,
        'tenant-1',
        payment,
        'confirmed',
        'invoice changed',
      ),
    ).rejects.toThrow('M-Pesa payment changed during quarantine');
  });
});
