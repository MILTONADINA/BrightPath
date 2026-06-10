import { Test, TestingModule } from '@nestjs/testing';
import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { FinanceInvoiceActionsService } from './finance-invoice-actions.service';
import { PrismaService } from '../prisma/prisma.service';

const U = 'user-1';
const T = 'tenant-1';

describe('FinanceInvoiceActionsService', () => {
  let service: FinanceInvoiceActionsService;
  let prisma: {
    profiles: { findUnique: jest.Mock };
    invoices: { updateMany: jest.Mock; findFirst: jest.Mock };
    fee_reminder_logs: { create: jest.Mock };
    payments: { updateMany: jest.Mock };
  };

  beforeEach(async () => {
    prisma = {
      profiles: { findUnique: jest.fn().mockResolvedValue({ tenant_id: T }) },
      invoices: {
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
        findFirst: jest
          .fn()
          .mockResolvedValue({ id: 'inv-1', student_id: 's-1' }),
      },
      fee_reminder_logs: {
        create: jest.fn().mockResolvedValue({ id: 'log-1' }),
      },
      payments: { updateMany: jest.fn().mockResolvedValue({ count: 1 }) },
    };
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        FinanceInvoiceActionsService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();
    service = module.get(FinanceInvoiceActionsService);
  });

  afterEach(() => jest.clearAllMocks());

  it('cancelInvoice scopes by tenant + soft-delete and 404s when absent', async () => {
    const res = await service.cancelInvoice(U, 'inv-1');
    expect(res).toEqual({ success: true, id: 'inv-1', status: 'cancelled' });
    expect(prisma.invoices.updateMany.mock.calls[0][0].where).toEqual({
      id: 'inv-1',
      tenant_id: T,
      deleted_at: null,
    });
    prisma.invoices.updateMany.mockResolvedValueOnce({ count: 0 });
    await expect(service.cancelInvoice(U, 'inv-x')).rejects.toThrow(
      NotFoundException,
    );
  });

  it('voidInvoice folds the reason into notes', async () => {
    await service.voidInvoice(U, 'inv-1', {
      status: 'cancelled',
      metadata: { voided_reason: 'duplicate', voided_at: 'now' },
    });
    expect(prisma.invoices.updateMany.mock.calls[0][0].data).toMatchObject({
      status: 'cancelled',
      notes: 'Voided: duplicate',
    });
  });

  it('sendReminder logs to fee_reminder_logs for the invoice', async () => {
    const res = await service.sendReminder(U, 'inv-1', { channel: 'sms' });
    expect(res).toEqual({ success: true, log_id: 'log-1' });
    expect(prisma.fee_reminder_logs.create.mock.calls[0][0].data).toMatchObject(
      { tenant_id: T, invoice_id: 'inv-1', student_id: 's-1', channel: 'sms' },
    );
    prisma.invoices.findFirst.mockResolvedValueOnce(null);
    await expect(service.sendReminder(U, 'inv-x', {})).rejects.toThrow(
      NotFoundException,
    );
  });

  it('verifyReceipt updates the payment, tenant + soft-delete scoped', async () => {
    const res = await service.verifyReceipt(U, 'pay-1', {
      status: 'verified',
      notes: 'ok',
    });
    expect(res).toEqual({ success: true, id: 'pay-1', status: 'verified' });
    expect(prisma.payments.updateMany.mock.calls[0][0].where).toEqual({
      id: 'pay-1',
      tenant_id: T,
      deleted_at: null,
    });
    prisma.payments.updateMany.mockResolvedValueOnce({ count: 0 });
    await expect(
      service.verifyReceipt(U, 'pay-x', { status: 'verified' }),
    ).rejects.toThrow(NotFoundException);
  });

  it('every action forbids a user without a tenant', async () => {
    prisma.profiles.findUnique.mockResolvedValue(null);
    await expect(service.cancelInvoice(U, 'inv-1')).rejects.toThrow(
      ForbiddenException,
    );
    await expect(service.voidInvoice(U, 'inv-1', {})).rejects.toThrow(
      ForbiddenException,
    );
    await expect(service.sendReminder(U, 'inv-1', {})).rejects.toThrow(
      ForbiddenException,
    );
    await expect(
      service.verifyReceipt(U, 'pay-1', { status: 'verified' }),
    ).rejects.toThrow(ForbiddenException);
  });
});
