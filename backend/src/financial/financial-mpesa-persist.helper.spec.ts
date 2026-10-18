import { Logger } from '@nestjs/common';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { PrismaService } from '../prisma/prisma.service';
import { resolveTenantLocalDate } from '../common/tenant-timezone.util';
import { createPaymentWithReceiptRetry } from './financial-receipt-number.helper';
import { persistPendingMpesaPayment } from './financial-mpesa-persist.helper';
import {
  lockAndAssertInvoiceRelations,
  lockAndAssertPaymentRelations,
} from '../finance/finance-exact-relation-guard.helper';

jest.mock('../common/tenant-timezone.util', () => ({
  resolveTenantLocalDate: jest.fn(),
}));
jest.mock('./financial-receipt-number.helper', () => ({
  createPaymentWithReceiptRetry: jest.fn(),
}));
jest.mock('../finance/finance-exact-relation-guard.helper', () => ({
  lockAndAssertInvoiceRelations: jest.fn(),
  lockAndAssertPaymentRelations: jest.fn(),
}));

const mockResolveDate = resolveTenantLocalDate as jest.Mock;
const mockCreate = createPaymentWithReceiptRetry as jest.Mock;
const mockInvoiceGuard = lockAndAssertInvoiceRelations as jest.Mock;
const mockPaymentGuard = lockAndAssertPaymentRelations as jest.Mock;

/**
 * This runs AFTER the STK prompt is already live on the parent's phone, so
 * Safaricom will collect the money as soon as the PIN is entered. The webhook
 * reconciles that collection by looking up a pending payments row on
 * payment_reference = CheckoutRequestID. If this helper silently fails, the
 * money is taken and the invoice is never credited, with nothing in the logs to
 * reconcile from — which is exactly why the failure path matters more than the
 * happy path here.
 */
describe('persistPendingMpesaPayment', () => {
  const CHECKOUT = 'ws_CO_17082026_CHECKOUT_ID';
  const MERCHANT = 'MERCHANT_REQ_ID';
  const TENANT = 'tenant-1';

  const payments = {} as PrismaService['payments'];
  const prisma = {
    payments,
    $transaction: jest.fn((work: (tx: unknown) => Promise<unknown>) =>
      work(prisma),
    ),
  } as unknown as PrismaService;

  const base = {
    tenantId: TENANT,
    studentId: 'stu-1',
    organizationId: 'school-1',
    amount: 1500,
    invoiceId: 'inv-1',
    userId: 'user-1',
    checkoutRequestId: CHECKOUT,
    merchantRequestId: MERCHANT,
  };

  let logger: Logger;

  beforeEach(() => {
    jest.clearAllMocks();
    logger = { error: jest.fn() } as unknown as Logger;
    mockResolveDate.mockResolvedValue('2026-08-17');
    mockCreate.mockResolvedValue({ id: 'pay-1' });
    mockInvoiceGuard.mockResolvedValue(undefined);
    mockPaymentGuard.mockResolvedValue(undefined);
  });

  it('persists a pending KES M-Pesa row keyed by the CheckoutRequestID', async () => {
    await expect(
      persistPendingMpesaPayment(prisma, logger, base),
    ).resolves.toBeUndefined();

    expect(mockCreate).toHaveBeenCalledWith(
      payments,
      'MPE',
      expect.objectContaining({
        tenant_id: TENANT,
        student_id: 'stu-1',
        organization_id: 'school-1',
        amount: 1500,
        currency: 'KES',
        payment_method: 'mpesa',
        status: 'pending',
        // The webhook looks the collection up by exactly this field; if it
        // drifts, the money arrives and nothing reconciles it.
        payment_reference: CHECKOUT,
        invoice_id: 'inv-1',
        processed_by: 'user-1',
        notes: `MerchantRequestID: ${MERCHANT}`,
      }),
      { select: { id: true } },
    );
    expect(logger.error).not.toHaveBeenCalled();
    expect(mockInvoiceGuard).toHaveBeenCalledWith(
      prisma,
      expect.objectContaining({ tenantId: TENANT, invoiceId: 'inv-1' }),
    );
    expect(mockPaymentGuard).toHaveBeenCalledWith(
      prisma,
      expect.objectContaining({ tenantId: TENANT, paymentId: 'pay-1' }),
    );
  });

  it('anchors payment_date to the TENANT-local calendar date', async () => {
    // payment_date is @db.Date: using a raw UTC timestamp truncates an
    // early-morning UTC+3 payment to the previous day, moving it into the wrong
    // reporting period.
    mockResolveDate.mockResolvedValue('2026-08-17');

    await persistPendingMpesaPayment(prisma, logger, base);

    expect(mockResolveDate).toHaveBeenCalledWith(prisma, TENANT);
    expect(mockCreate.mock.calls[0][2]).toMatchObject({
      payment_date: new Date('2026-08-17T00:00:00.000Z'),
    });
  });

  it('raises PAYMENT_GATEWAY_ERROR — never a bare 500 — when the row cannot persist', async () => {
    mockCreate.mockRejectedValue(new Error('connection reset'));

    const err = await persistPendingMpesaPayment(prisma, logger, base).catch(
      (e: unknown) => e,
    );

    expect(err).toBeInstanceOf(DomainException);
    expect((err as DomainException & { code?: string }).code).toBe(
      ErrorCode.PAYMENT_GATEWAY_ERROR,
    );
  });

  it('logs the CheckoutRequestID so an orphaned live charge is reconcilable', async () => {
    mockCreate.mockRejectedValue(new Error('connection reset'));

    await expect(
      persistPendingMpesaPayment(prisma, logger, base),
    ).rejects.toThrow();

    const logged = (logger.error as jest.Mock).mock.calls[0][0] as string;
    // Every identifier an operator needs to find the collected-but-uncredited
    // money must be present.
    expect(logged).toContain(CHECKOUT);
    expect(logged).toContain(TENANT);
    expect(logged).toContain('inv-1');
    expect(logged).toContain('connection reset');
    expect(logged).toMatch(/manual reconciliation required/i);
  });

  it('carries the reconciliation keys on the thrown error, not just in the log', async () => {
    mockCreate.mockRejectedValue(new Error('timeout'));

    const err = (await persistPendingMpesaPayment(prisma, logger, base).catch(
      (e: unknown) => e,
    )) as DomainException & { details?: Record<string, unknown> };

    expect(err.details).toMatchObject({
      checkoutRequestId: CHECKOUT,
      invoiceId: 'inv-1',
    });
  });

  it('still reports a reconcilable failure for a payment with no invoice', async () => {
    mockCreate.mockRejectedValue(new Error('P2002'));

    await expect(
      persistPendingMpesaPayment(prisma, logger, {
        ...base,
        invoiceId: undefined,
      }),
    ).rejects.toBeInstanceOf(DomainException);

    expect((logger.error as jest.Mock).mock.calls[0][0]).toContain('(none)');
  });

  it('survives a non-Error rejection without losing the message', async () => {
    // A driver can reject with a string/object; String(e) must still land in
    // the log rather than "[object Object]" swallowing the cause.
    mockCreate.mockRejectedValue('raw driver failure');

    await expect(
      persistPendingMpesaPayment(prisma, logger, base),
    ).rejects.toBeInstanceOf(DomainException);

    expect((logger.error as jest.Mock).mock.calls[0][0]).toContain(
      'raw driver failure',
    );
  });

  it('fails closed when the tenant date cannot be resolved', async () => {
    // The date lookup precedes the insert; if it throws, no row is written and
    // the caller must still be told the charge is unrecorded.
    mockResolveDate.mockRejectedValue(new Error('tz lookup failed'));

    await expect(
      persistPendingMpesaPayment(prisma, logger, base),
    ).rejects.toBeInstanceOf(DomainException);

    expect(mockCreate).not.toHaveBeenCalled();
    expect((logger.error as jest.Mock).mock.calls[0][0]).toContain(CHECKOUT);
  });
});
