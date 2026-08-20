import { BadRequestException, NotFoundException } from '@nestjs/common';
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
    });
    isValidChargeAmount.mockReturnValue(true);
    assertLinked.mockResolvedValue(undefined);
    findRecentPendingPayment.mockResolvedValue(null);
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

  it('short-circuits to an existing pending row (idempotent)', async () => {
    findRecentPendingPayment.mockResolvedValue({
      id: 'existing',
      payment_reference: 'BANK-x',
    });
    const res = await service.bankInitiate('u1', dto);
    expect(res).toEqual({ id: 'existing' });
    expect(prisma.payments.create).not.toHaveBeenCalled();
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
      amount: 500,
      payment_method: 'bank_transfer',
      status: 'pending',
      notes: 'via Equity',
    });
    // unique per-tenant reference + receipt (not the invoice id)
    expect(data.payment_reference).toMatch(/^BANK-/);
    expect(data.receipt_number).toBe(data.payment_reference);
    expect(data.payment_date).toBeInstanceOf(Date);
  });
});
