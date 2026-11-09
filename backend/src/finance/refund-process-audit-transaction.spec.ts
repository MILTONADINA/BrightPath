import { Prisma } from '@prisma/client';
import { processManualRefund } from './refund-process.helper';
import { lockRefundRow } from './refund-row-lock.helper';
import {
  lockRefundPayment,
  mintCreditNote,
  recordManualRefundOnPayment,
} from './refund-payment-state.helper';
import { reverseRefundAcrossAllocations } from './refund-allocation-reversal.helper';
import { lockAndAssertPaymentRelations } from './finance-exact-relation-guard.helper';
import { assertRefundRelationIdentity } from './refund-relation-identity.helper';

jest.mock('./refund-row-lock.helper', () => ({
  lockRefundRow: jest.fn(),
}));
jest.mock('./refund-payment-state.helper', () => ({
  lockRefundPayment: jest.fn(),
  mintCreditNote: jest.fn(),
  recordManualRefundOnPayment: jest.fn(),
}));
jest.mock('./refund-allocation-reversal.helper', () => ({
  reverseRefundAcrossAllocations: jest.fn(),
}));
jest.mock('./finance-exact-relation-guard.helper', () => ({
  lockAndAssertPaymentRelations: jest.fn(),
}));
jest.mock('./refund-relation-identity.helper', () => ({
  assertRefundRelationIdentity: jest.fn(),
}));

const T = 'tenant-1';
const U = 'user-1';
const REFUND_ID = 'refund-1';
const PAYMENT_ID = 'pay-1';

// Regression (finance-d): the processed-refund audit must be written with
// tx.audit_logs.create INSIDE the money transaction. AuditService.log is
// fire-and-forget on its own connection, so a refund could commit with no
// audit row, or an audit failure could be swallowed while the refund commits.
describe('processManualRefund audit is transactional', () => {
  let tx: {
    refunds: { findFirst: jest.Mock; updateMany: jest.Mock };
    audit_logs: { create: jest.Mock };
  };
  let prisma: {
    $transaction: jest.Mock;
  };
  let auditService: { log: jest.Mock };

  beforeEach(() => {
    jest.clearAllMocks();
    const approved = {
      id: REFUND_ID,
      tenant_id: T,
      payment_id: PAYMENT_ID,
      status: 'approved',
      amount: new Prisma.Decimal('50.00'),
      refund_method: 'cash',
      payments: {},
    };
    tx = {
      refunds: {
        findFirst: jest
          .fn()
          .mockResolvedValueOnce(approved)
          .mockResolvedValueOnce({ ...approved, status: 'processed' }),
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
      audit_logs: { create: jest.fn().mockResolvedValue({ id: 'audit-1' }) },
    };
    prisma = {
      $transaction: jest.fn((cb: (c: typeof tx) => Promise<unknown>) =>
        cb(tx),
      ),
    };
    auditService = { log: jest.fn() };
    (lockRefundRow as jest.Mock).mockResolvedValue(undefined);
    (lockRefundPayment as jest.Mock).mockResolvedValue({ id: PAYMENT_ID });
    (mintCreditNote as jest.Mock).mockResolvedValue(undefined);
    (reverseRefundAcrossAllocations as jest.Mock).mockResolvedValue(true);
    (recordManualRefundOnPayment as jest.Mock).mockResolvedValue({
      cumulativeAmount: '50.00',
      fullyRefunded: false,
    });
    (lockAndAssertPaymentRelations as jest.Mock).mockResolvedValue(undefined);
    (assertRefundRelationIdentity as jest.Mock).mockReturnValue(undefined);
  });

  it('writes the processed-refund audit row on the money transaction client', async () => {
    await processManualRefund(
      prisma as never,
      REFUND_ID,
      T,
      U,
    );

    expect(tx.audit_logs.create).toHaveBeenCalledTimes(1);
    expect(tx.audit_logs.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        tenant_id: T,
        user_id: U,
        action: 'UPDATE',
        resource_type: 'Refund',
        resource_id: REFUND_ID,
        changes: expect.objectContaining({
          action: 'process',
          previousStatus: 'approved',
          paymentId: PAYMENT_ID,
          invoiceBalanceReversed: true,
          cumulativeRefunded: '50.00',
          fullyRefunded: false,
        }),
        status: 'success',
      }),
    });
    expect(auditService.log).not.toHaveBeenCalled();
  });

  it('rolls the refund back when its audit row cannot be written', async () => {
    tx.audit_logs.create.mockRejectedValueOnce(
      new Error('audit persistence unavailable'),
    );

    await expect(
      processManualRefund(prisma as never, REFUND_ID, T, U),
    ).rejects.toThrow('audit persistence unavailable');
    expect(auditService.log).not.toHaveBeenCalled();
  });
});
