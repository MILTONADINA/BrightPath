import { Logger } from '@nestjs/common';
import {
  discardMpesaInitiationAttempt,
  finalizeMpesaInitiationAttempt,
  markMpesaInitiationUnknown,
  MpesaDefinitiveRejectionError,
  MpesaInitiationAttempt,
  MpesaStkResponse,
  requestMpesaStkPush,
} from './financial-mpesa-initiation.helper';
import { lockAndAssertPaymentRelations } from '../finance/finance-exact-relation-guard.helper';
import { FinanceRelationIntegrityException } from '../finance/finance-relation-integrity-preflight.helper';

jest.mock('../finance/finance-exact-relation-guard.helper', () => ({
  lockAndAssertInvoiceRelations: jest.fn(),
  lockAndAssertPaymentRelations: jest.fn(),
}));
jest.mock('./financial-mpesa-daraja.helper', () => ({
  generateMpesaPassword: jest.fn().mockReturnValue({
    timestamp: '20260827120000',
    password: 'password',
  }),
  getMpesaAccessToken: jest.fn().mockResolvedValue('access-token'),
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

  afterEach(() => jest.restoreAllMocks());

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

  it('treats a provider 4xx as a definitive rejection that is safe to retry', async () => {
    jest.spyOn(global, 'fetch').mockResolvedValue({
      ok: false,
      status: 422,
      text: jest.fn().mockResolvedValue('invalid request'),
    } as never);

    await expect(
      requestMpesaStkPush({
        baseUrl: 'https://daraja.invalid',
        consumerKey: 'consumer-key',
        consumerSecret: 'consumer-secret',
        passkey: 'passkey',
        shortcode: '174379',
        callbackUrl: 'https://callback.invalid/mpesa',
        amount: 100,
        phoneNumber: '254700000001',
        accountReference: 'invoice-1',
        transactionDesc: 'School fees',
      }),
    ).rejects.toBeInstanceOf(MpesaDefinitiveRejectionError);
  });

  it('propagates a non-integrity relation failure while finalizing', async () => {
    const { payments, prisma } = harness();
    guard.mockRejectedValue(new Error('relation database offline'));

    await expect(
      finalizeMpesaInitiationAttempt(
        prisma as never,
        'tenant-1',
        attempt,
        response,
      ),
    ).rejects.toThrow('relation database offline');
    expect(payments.updateMany).not.toHaveBeenCalled();
  });

  it('reports unknown outcome when an accepted request has no provisional row to quarantine', async () => {
    const { payments, prisma } = harness();
    guard.mockRejectedValue(
      new FinanceRelationIntegrityException('M-Pesa initiation'),
    );
    payments.findFirst.mockResolvedValue(null);

    await expect(
      finalizeMpesaInitiationAttempt(
        prisma as never,
        'tenant-1',
        attempt,
        response,
      ),
    ).rejects.toMatchObject({
      response: expect.objectContaining({
        code: 'MPESA_PROVIDER_OUTCOME_UNKNOWN',
      }),
    });
    expect(payments.updateMany).not.toHaveBeenCalled();
  });

  it('rejects an unsent-attempt delete that loses its ownership claim', async () => {
    const { payments, prisma } = harness();
    payments.deleteMany.mockResolvedValue({ count: 0 });

    await expect(
      discardMpesaInitiationAttempt(prisma as never, 'tenant-1', attempt),
    ).rejects.toThrow('M-Pesa initiation attempt changed');
  });

  it('propagates a non-integrity relation failure while marking an unknown outcome', async () => {
    const { payments, prisma } = harness();
    const logger = { warn: jest.fn() } as unknown as Logger;
    guard.mockRejectedValue(new Error('relation database offline'));

    await expect(
      markMpesaInitiationUnknown(
        prisma as never,
        logger,
        'tenant-1',
        attempt,
        new Error('timeout after send'),
      ),
    ).rejects.toThrow('relation database offline');
    expect(payments.updateMany).not.toHaveBeenCalled();
  });

  it('rejects an unknown-outcome write after the provisional row disappeared', async () => {
    const { payments, prisma } = harness();
    const logger = { warn: jest.fn() } as unknown as Logger;
    payments.findFirst.mockResolvedValue(null);

    await expect(
      markMpesaInitiationUnknown(
        prisma as never,
        logger,
        'tenant-1',
        attempt,
        new Error('timeout after send'),
      ),
    ).rejects.toThrow('M-Pesa initiation attempt changed');
    expect(payments.updateMany).not.toHaveBeenCalled();
  });

  it('rejects an unknown-outcome write that loses its pending-row compare-and-set', async () => {
    const { payments, prisma } = harness();
    const logger = { warn: jest.fn() } as unknown as Logger;
    payments.updateMany.mockResolvedValue({ count: 0 });

    await expect(
      markMpesaInitiationUnknown(
        prisma as never,
        logger,
        'tenant-1',
        attempt,
        new Error('timeout after send'),
      ),
    ).rejects.toThrow('M-Pesa initiation attempt changed');
    expect(logger.warn).not.toHaveBeenCalled();
  });
});
