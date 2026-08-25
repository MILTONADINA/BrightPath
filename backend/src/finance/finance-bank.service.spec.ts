import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { FinanceBankService } from './finance-bank.service';
import * as invoiceHelper from './finance-gateway-invoice.helper';
import * as idempotency from './pending-payment-idempotency.helper';
import * as tz from '../common/tenant-timezone.util';

jest.mock('./finance-gateway-invoice.helper', () => ({
  resolveChargeContext: jest.fn(),
  isValidChargeAmount: jest.fn(),
  assertCallerLinkedToInvoiceStudent: jest.fn(),
}));
jest.mock('./pending-payment-idempotency.helper', () => ({
  findRecentPendingPayment: jest.fn(),
  releaseInvoicePaymentAttempt: jest.fn(),
  reserveInvoicePaymentAttempt: jest.fn(),
  waitForWinningPendingPayment: jest.fn(),
}));
jest.mock('../common/tenant-timezone.util', () => ({
  resolveTenantLocalDate: jest.fn(),
}));

const INV = '11111111-1111-1111-1111-111111111111';

describe('FinanceBankService', () => {
  let service: FinanceBankService;
  const prisma = {
    profiles: { findUnique: jest.fn() },
    payments: { create: jest.fn() },
  };

  const resolveChargeContext = invoiceHelper.resolveChargeContext as jest.Mock;
  const isValidChargeAmount = invoiceHelper.isValidChargeAmount as jest.Mock;
  const assertLinked =
    invoiceHelper.assertCallerLinkedToInvoiceStudent as jest.Mock;
  const findRecentPendingPayment =
    idempotency.findRecentPendingPayment as jest.Mock;
  const releaseInvoicePaymentAttempt =
    idempotency.releaseInvoicePaymentAttempt as jest.Mock;
  const reserveInvoicePaymentAttempt =
    idempotency.reserveInvoicePaymentAttempt as jest.Mock;
  const waitForWinningPendingPayment =
    idempotency.waitForWinningPendingPayment as jest.Mock;
  const resolveTenantLocalDate = tz.resolveTenantLocalDate as jest.Mock;

  const dto = {
    payment_reference: INV,
    amount: 500,
    payment_method: 'bank_transfer',
  };

  beforeEach(() => {
    jest.clearAllMocks();
    service = new FinanceBankService(prisma as never);
    prisma.profiles.findUnique.mockResolvedValue({ tenant_id: 'tenant-1' });
    resolveChargeContext.mockResolvedValue({
      studentId: 'student-9',
      balance: 800,
      currency: 'KES',
      organizationId: 'school-1',
    });
    isValidChargeAmount.mockReturnValue(true);
    assertLinked.mockResolvedValue(undefined);
    findRecentPendingPayment.mockResolvedValue(null);
    reserveInvoicePaymentAttempt.mockResolvedValue({
      key: 'attempt-key',
      token: 'attempt-token',
      tenantId: 'tenant-1',
    });
    waitForWinningPendingPayment.mockResolvedValue(null);
    releaseInvoicePaymentAttempt.mockResolvedValue(undefined);
    resolveTenantLocalDate.mockResolvedValue(new Date('2026-07-14'));
    prisma.payments.create.mockResolvedValue({ id: 'pay-1' });
  });

  it('REGRESSION: stamps the payment with the INVOICE currency, not the KES default', async () => {
    // Same omission as bank-transfer.service.ts — payments.currency defaults to
    // KES, so a non-KES invoice was settled by a row claiming KES.
    // This suite mocks the charge-context helper rather than Prisma directly.
    resolveChargeContext.mockResolvedValue({
      studentId: 'student-9',
      balance: 800,
      currency: 'ngn',
    });

    await service.bankInitiate('u1', dto as never);

    expect(prisma.payments.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ currency: 'NGN' }),
      }),
    );
  });

  it('throws when the caller has no tenant', async () => {
    prisma.profiles.findUnique.mockResolvedValue(null);
    await expect(service.bankInitiate('u1', dto)).rejects.toBeInstanceOf(
      NotFoundException,
    );
    expect(prisma.payments.create).not.toHaveBeenCalled();
  });

  it('throws when the invoice is not in the tenant', async () => {
    resolveChargeContext.mockResolvedValue(null);
    await expect(service.bankInitiate('u1', dto)).rejects.toBeInstanceOf(
      NotFoundException,
    );
    expect(prisma.payments.create).not.toHaveBeenCalled();
  });

  it('rejects an amount above the invoice balance (anchored server-side)', async () => {
    isValidChargeAmount.mockReturnValue(false);
    await expect(service.bankInitiate('u1', dto)).rejects.toBeInstanceOf(
      BadRequestException,
    );
    expect(isValidChargeAmount).toHaveBeenCalledWith(500, 800);
    expect(prisma.payments.create).not.toHaveBeenCalled();
  });

  it('enforces the parent/student ownership check before writing', async () => {
    assertLinked.mockRejectedValue(new Error('forbidden'));
    await expect(service.bankInitiate('u1', dto)).rejects.toBeTruthy();
    expect(assertLinked).toHaveBeenCalled();
    expect(prisma.payments.create).not.toHaveBeenCalled();
  });

  it('checks foreign-family authority before evaluating the protected balance', async () => {
    const forbidden = new Error('foreign family');
    assertLinked.mockRejectedValue(forbidden);
    isValidChargeAmount.mockReturnValue(false);

    await expect(service.bankInitiate('u1', dto)).rejects.toBe(forbidden);
    expect(isValidChargeAmount).not.toHaveBeenCalled();
    expect(prisma.payments.create).not.toHaveBeenCalled();
  });

  it('short-circuits to an existing pending row (idempotent)', async () => {
    findRecentPendingPayment.mockResolvedValue({
      id: 'existing',
      payment_reference: 'BANK-x',
    });
    const res = await service.bankInitiate('u1', dto);
    expect(res).toEqual({ id: 'existing' });
    expect(reserveInvoicePaymentAttempt).toHaveBeenCalledTimes(1);
    expect(
      reserveInvoicePaymentAttempt.mock.invocationCallOrder[0],
    ).toBeLessThan(findRecentPendingPayment.mock.invocationCallOrder[0]);
    expect(releaseInvoicePaymentAttempt).not.toHaveBeenCalled();
    expect(prisma.payments.create).not.toHaveBeenCalled();
  });

  it('returns the winning row when two bank initiations race', async () => {
    let publishWinner!: (payment: { id: string }) => void;
    const winnerVisible = new Promise<{ id: string }>((resolve) => {
      publishWinner = resolve;
    });
    reserveInvoicePaymentAttempt
      .mockResolvedValueOnce({
        key: 'attempt-key',
        token: 'winner-token',
        tenantId: 'tenant-1',
      })
      .mockResolvedValueOnce(null);
    waitForWinningPendingPayment.mockImplementation(() => winnerVisible);
    prisma.payments.create.mockImplementation(async () => {
      const payment = { id: 'pay-winner' };
      publishWinner(payment);
      return payment;
    });

    const [winner, loser] = await Promise.all([
      service.bankInitiate('u1', dto),
      service.bankInitiate('u1', dto),
    ]);

    expect(winner).toEqual({ id: 'pay-winner' });
    expect(loser).toEqual({ id: 'pay-winner' });
    expect(prisma.payments.create).toHaveBeenCalledTimes(1);
    expect(releaseInvoicePaymentAttempt).not.toHaveBeenCalled();
  });

  it('preserves another gateway reservation and fails closed without its bank row', async () => {
    reserveInvoicePaymentAttempt.mockResolvedValue(null);

    await expect(service.bankInitiate('u1', dto)).rejects.toBeInstanceOf(
      ConflictException,
    );

    expect(waitForWinningPendingPayment).toHaveBeenCalledWith(
      prisma,
      expect.objectContaining({
        invoiceId: INV,
        paymentMethod: 'bank_transfer',
      }),
    );
    expect(releaseInvoicePaymentAttempt).not.toHaveBeenCalled();
    expect(prisma.payments.create).not.toHaveBeenCalled();
  });

  it('releases only its owned reservation when the local write fails', async () => {
    const error = new Error('write failed');
    prisma.payments.create.mockRejectedValue(error);

    await expect(service.bankInitiate('u1', dto)).rejects.toBe(error);

    expect(releaseInvoicePaymentAttempt).toHaveBeenCalledWith(
      prisma,
      expect.objectContaining({ token: 'attempt-token' }),
      'bank_transfer',
    );
  });

  it('writes a pending bank_transfer row anchored to the invoice + derived student', async () => {
    const res = await service.bankInitiate('u1', {
      ...dto,
      description: 'via Equity',
      tenant_id: 'CLIENT-IGNORED',
    });
    expect(res).toEqual({ id: 'pay-1' });
    const data = prisma.payments.create.mock.calls[0][0].data;
    expect(data).toMatchObject({
      tenant_id: 'tenant-1', // JWT tenant, NOT the client body
      invoice_id: INV,
      student_id: 'student-9', // derived from invoice
      organization_id: 'school-1', // derived from that same invoice
      amount: 500,
      payment_method: 'bank_transfer',
      status: 'pending',
      notes: 'via Equity',
    });
    // unique per-tenant reference + receipt (not the invoice id)
    expect(data.payment_reference).toMatch(/^BANK-/);
    expect(data.receipt_number).toBe(data.payment_reference);
    expect(data.payment_date).toBeInstanceOf(Date);
    expect(releaseInvoicePaymentAttempt).not.toHaveBeenCalled();
  });
});
