import { ConflictException, ForbiddenException } from '@nestjs/common';
import { FinancePlatformInvoiceActionsService } from './finance-platform-invoice-actions.service';
import {
  liveOperatorGrantReads,
  tenantlessProfileReads,
} from '../auth/live-operator.spec-helper';

describe('FinancePlatformInvoiceActionsService', () => {
  const userId = 'platform-user';
  const invoiceId = '11111111-1111-4111-8111-111111111111';
  const resendKey = `subscription-invoice:${invoiceId}:abcdefgh12`;
  const targetTenant = '22222222-2222-4222-8222-222222222222';
  let prisma: any;
  let email: any;
  let pdf: any;
  let service: FinancePlatformInvoiceActionsService;

  beforeEach(() => {
    prisma = {
      // INV-AUTHZ-350: the caller is a tenant-less principal with a live
      // operator grant; the role label alone admits nobody.
      ...liveOperatorGrantReads(userId),
      profiles: tenantlessProfileReads(),
      user_roles: { findFirst: jest.fn().mockResolvedValue({ id: 'grant' }) },
      subscription_invoices: {
        findFirst: jest.fn().mockResolvedValue({
          tenant_id: targetTenant,
          status: 'pending',
          paid_at: null,
        }),
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
      subscription_payments: {
        aggregate: jest.fn().mockResolvedValue({ _sum: { amount: null } }),
      },
      idempotency_keys: {
        findUnique: jest.fn().mockResolvedValue(null),
        create: jest.fn().mockResolvedValue({}),
        update: jest.fn().mockResolvedValue({}),
      },
      $queryRaw: jest.fn().mockResolvedValue([]),
    };
    prisma.$transaction = jest.fn((work: (tx: typeof prisma) => unknown) =>
      work(prisma),
    );
    email = {
      resendSubscriptionInvoice: jest.fn().mockResolvedValue({ sent: true }),
    };
    pdf = {
      subscriptionInvoicePdf: jest.fn().mockResolvedValue({ url: 'data:pdf' }),
    };
    service = new FinancePlatformInvoiceActionsService(prisma, email, pdf);
  });

  it('derives the target tenant from the authorized invoice for resend and PDF', async () => {
    await expect(service.resend(userId, invoiceId, resendKey)).resolves.toEqual(
      {
        sent: true,
      },
    );
    await expect(service.pdfData(userId, invoiceId)).resolves.toEqual({
      url: 'data:pdf',
    });
    expect(email.resendSubscriptionInvoice).toHaveBeenCalledWith(
      userId,
      invoiceId,
      targetTenant,
    );
    expect(pdf.subscriptionInvoicePdf).toHaveBeenCalledWith(
      userId,
      invoiceId,
      targetTenant,
    );
    expect(prisma.subscription_invoices.findFirst).toHaveBeenCalledWith({
      where: { id: invoiceId },
      select: { tenant_id: true, status: true, paid_at: true },
    });
  });

  it('updates the subscription-invoice model with the derived tenant predicate', async () => {
    await service.update(userId, invoiceId, {
      status: 'cancelled',
      due_date: '2026-09-10',
    });
    expect(prisma.subscription_invoices.updateMany).toHaveBeenCalledWith({
      where: {
        id: invoiceId,
        tenant_id: targetTenant,
        status: 'pending',
        paid_at: null,
      },
      data: {
        status: 'cancelled',
        due_date: new Date('2026-09-10T00:00:00.000Z'),
        updated_at: expect.any(Date),
      },
    });
  });

  it('fails closed before a global lookup when platform authority is absent', async () => {
    prisma.user_roles.findFirst.mockResolvedValueOnce(null);
    await expect(service.resend(userId, invoiceId, resendKey)).rejects.toThrow(
      ForbiddenException,
    );
    expect(prisma.subscription_invoices.findFirst).not.toHaveBeenCalled();
  });

  it('does not directly edit a paid invoice or reopen a cancelled invoice', async () => {
    prisma.subscription_invoices.findFirst.mockResolvedValue({
      tenant_id: targetTenant,
      status: 'paid',
      paid_at: new Date(),
    });
    await expect(
      service.update(userId, invoiceId, { due_date: '2026-09-10' }),
    ).rejects.toThrow(ConflictException);
    prisma.subscription_invoices.findFirst.mockResolvedValue({
      tenant_id: targetTenant,
      status: 'cancelled',
      paid_at: null,
    });
    await expect(
      service.update(userId, invoiceId, { status: 'pending' }),
    ).rejects.toThrow(ConflictException);
    expect(prisma.subscription_invoices.updateMany).not.toHaveBeenCalled();
  });

  it('treats a lost compare-and-set as a concurrent conflict', async () => {
    prisma.subscription_invoices.updateMany.mockResolvedValueOnce({ count: 0 });
    await expect(
      service.update(userId, invoiceId, { status: 'cancelled' }),
    ).rejects.toThrow(ConflictException);
  });

  it('does not cancel an invoice that already has completed payment coverage', async () => {
    prisma.subscription_payments.aggregate.mockResolvedValue({
      _sum: { amount: '1.00' },
    });
    await expect(
      service.update(userId, invoiceId, { status: 'cancelled' }),
    ).rejects.toThrow(/reverse the payments first/);
    expect(prisma.subscription_invoices.updateMany).not.toHaveBeenCalled();
  });
});
