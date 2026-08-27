import { Logger } from '@nestjs/common';
import {
  discardMpesaInitiationAttempt,
  finalizeMpesaInitiationAttempt,
  markMpesaInitiationUnknown,
  MpesaInitiationAttempt,
  MpesaStkResponse,
} from './financial-mpesa-initiation.helper';
import { lockAndAssertPaymentRelations } from '../finance/finance-exact-relation-guard.helper';
import { FinanceRelationIntegrityException } from '../finance/finance-relation-integrity-preflight.helper';

jest.mock('../finance/finance-exact-relation-guard.helper', () => ({
  lockAndAssertInvoiceRelations: jest.fn(),
  lockAndAssertPaymentRelations: jest.fn(),
}));

const guard = lockAndAssertPaymentRelations as jest.Mock;
const attempt: MpesaInitiationAttempt = {
  id: 'payment-1',
  provisionalReference: 'provider-outcome-unknown:reservation-1',
};
const response: MpesaStkResponse = {
  MerchantRequestID: 'merchant-1',
  CheckoutRequestID: 'checkout-1',
  ResponseCode: '0',
  ResponseDescription: 'Accepted',
  CustomerMessage: 'Prompt sent',
};

function harness() {
  const payments = {
    findFirst: jest.fn().mockResolvedValue({
      invoice_id: 'invoice-1',
      metadata: { reservation_token: 'reservation-1' },
    }),
    updateMany: jest.fn().mockResolvedValue({ count: 1 }),
    deleteMany: jest.fn().mockResolvedValue({ count: 1 }),
  };
  const tx = { payments };
  const prisma = {
    ...tx,
    $transaction: jest.fn((work: (client: typeof tx) => Promise<unknown>) =>
      work(tx),
    ),
  };
  return { payments, prisma, tx };
}

describe('M-Pesa initiation relation boundary', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    guard.mockResolvedValue(undefined);
  });

  it('locks and proves the payment in the same transaction before finalizing', async () => {
    const { payments, prisma, tx } = harness();

    await finalizeMpesaInitiationAttempt(
      prisma as never,
      'tenant-1',
      attempt,
      response,
    );

    expect(guard).toHaveBeenCalledWith(
      tx,
      expect.objectContaining({
        tenantId: 'tenant-1',
        paymentId: 'payment-1',
      }),
    );
    expect(guard.mock.invocationCallOrder[0]).toBeLessThan(
      payments.updateMany.mock.invocationCallOrder[0],
    );
    expect(payments.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ payment_reference: 'checkout-1' }),
      }),
    );
  });

  it('durably unlinks an accepted request when relation proof finds poison', async () => {
    const { payments, prisma } = harness();
    guard.mockRejectedValue(
      new FinanceRelationIntegrityException('M-Pesa initiation'),
    );

    await finalizeMpesaInitiationAttempt(
      prisma as never,
      'tenant-1',
      attempt,
      response,
    );

    expect(payments.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ invoice_id: 'invoice-1' }),
        data: expect.objectContaining({
          invoice_id: null,
          metadata: expect.objectContaining({
            provider_confirmed: true,
            needs_reconciliation: true,
            original_invoice_id: 'invoice-1',
            review_reason: 'relation_integrity_failure',
          }),
        }),
      }),
    );
  });

  it('proves an unsent attempt before deleting it', async () => {
    const { payments, prisma, tx } = harness();

    await discardMpesaInitiationAttempt(prisma as never, 'tenant-1', attempt);

    expect(guard).toHaveBeenCalledWith(tx, expect.any(Object));
    expect(guard.mock.invocationCallOrder[0]).toBeLessThan(
      payments.deleteMany.mock.invocationCallOrder[0],
    );
  });

  it('retains provider-unknown truth while unlinking a poisoned invoice', async () => {
    const { payments, prisma } = harness();
    const logger = { warn: jest.fn() } as unknown as Logger;
    guard.mockRejectedValue(
      new FinanceRelationIntegrityException('M-Pesa initiation'),
    );

    await markMpesaInitiationUnknown(
      prisma as never,
      logger,
      'tenant-1',
      attempt,
      new Error('timeout after send'),
    );

    expect(payments.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          invoice_id: null,
          metadata: expect.objectContaining({
            provider_outcome: 'unknown',
            needs_reconciliation: true,
            original_invoice_id: 'invoice-1',
          }),
        }),
      }),
    );
  });
});
