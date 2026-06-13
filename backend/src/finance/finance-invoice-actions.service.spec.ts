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
    invoices: {
      updateMany: jest.Mock;
      findFirst: jest.Mock;
      update: jest.Mock;
    };
    fee_reminder_logs: { create: jest.Mock };
    payments: {
      updateMany: jest.Mock;
      findFirst: jest.Mock;
      update: jest.Mock;
    };
    $transaction: jest.Mock;
  };

  beforeEach(async () => {
    prisma = {
      profiles: { findUnique: jest.fn().mockResolvedValue({ tenant_id: T }) },
      invoices: {
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
        findFirst: jest
          .fn()
          .mockResolvedValue({ id: 'inv-1', student_id: 's-1' }),
        update: jest.fn().mockResolvedValue({}),
      },
      fee_reminder_logs: {
        create: jest.fn().mockResolvedValue({ id: 'log-1' }),
      },
      payments: {
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
        findFirst: jest.fn().mockResolvedValue({
          invoice_id: 'inv-1',
          status: 'pending',
          amount: 100,
        }),
        update: jest.fn().mockResolvedValue({}),
      },
      // Interactive transaction passes the same mock client through as tx.
      $transaction: jest.fn((cb: (tx: unknown) => unknown) => cb(prisma)),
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

  it('voidInvoice defaults status to cancelled and writes no notes without a reason', async () => {
    // dto.status undefined => `?? 'cancelled'`; no metadata => reason undefined
    // => the `if (reason)` notes branch is skipped.
    const res = await service.voidInvoice(U, 'inv-1', {});
    const data = prisma.invoices.updateMany.mock.calls[0][0].data;
    expect(data.status).toBe('cancelled');
    expect(data.notes).toBeUndefined();
    expect(res).toEqual({ success: true, id: 'inv-1', status: 'cancelled' });
  });

  it('voidInvoice ignores a non-string voided_reason (no notes written)', async () => {
    // metadata present but voided_reason is not a string => reason undefined.
    await service.voidInvoice(U, 'inv-1', {
      status: 'written_off',
      metadata: { voided_reason: 42 as unknown as string },
    });
    const data = prisma.invoices.updateMany.mock.calls[0][0].data;
    expect(data.status).toBe('written_off');
    expect(data.notes).toBeUndefined();
  });

  it('voidInvoice 404s when no matching invoice is updated', async () => {
    prisma.invoices.updateMany.mockResolvedValueOnce({ count: 0 });
    await expect(
      service.voidInvoice(U, 'inv-x', { status: 'cancelled' }),
    ).rejects.toThrow(NotFoundException);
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

  it('sendReminder defaults the channel to email when none is supplied', async () => {
    // dto.channel undefined => `?? 'email'`.
    await service.sendReminder(U, 'inv-1', {});
    expect(prisma.fee_reminder_logs.create.mock.calls[0][0].data).toMatchObject(
      { channel: 'email', status: 'sent' },
    );
  });

  it('verifyReceipt updates the payment, tenant + soft-delete scoped', async () => {
    const res = await service.verifyReceipt(U, 'pay-1', {
      status: 'verified',
      notes: 'ok',
    });
    expect(res).toEqual({ success: true, id: 'pay-1', status: 'verified' });
    // read is tenant + soft-delete scoped
    expect(prisma.payments.findFirst.mock.calls[0][0].where).toEqual({
      id: 'pay-1',
      tenant_id: T,
      deleted_at: null,
    });
    expect(prisma.payments.update).toHaveBeenCalledWith({
      where: { id: 'pay-1' },
      data: expect.objectContaining({ status: 'verified', notes: 'ok' }),
    });
    // a non-money status (verified) must NOT credit the invoice
    expect(prisma.invoices.update).not.toHaveBeenCalled();
  });

  it('verifyReceipt 404s when the receipt is out of tenant / deleted', async () => {
    prisma.payments.findFirst.mockResolvedValueOnce(null);
    await expect(
      service.verifyReceipt(U, 'pay-x', { status: 'verified' }),
    ).rejects.toThrow(NotFoundException);
    expect(prisma.payments.update).not.toHaveBeenCalled();
  });

  it('R4-18: marking a receipt completed credits the linked invoice exactly once', async () => {
    prisma.payments.findFirst.mockResolvedValueOnce({
      invoice_id: 'inv-1',
      status: 'pending',
      amount: 250,
    });
    // creditInvoice re-reads the POST-increment total to derive status (R10-09
    // sibling): 0 + 250 = 250 of 250 → paid.
    prisma.invoices.findFirst.mockResolvedValueOnce({
      amount_paid: 250,
      total_amount: 250,
    });
    const res = await service.verifyReceipt(U, 'pay-1', {
      status: 'completed',
    });
    expect(res.status).toBe('completed');
    // creditInvoice ran: atomic increment, THEN status recomputed from the
    // post-increment re-read (never a stale read alongside the increment).
    expect(prisma.invoices.updateMany).toHaveBeenCalledWith({
      where: { id: 'inv-1', tenant_id: T },
      data: { amount_paid: { increment: 250 } },
    });
    expect(prisma.invoices.updateMany).toHaveBeenCalledWith({
      where: { id: 'inv-1', tenant_id: T },
      data: { status: 'paid' },
    });
  });

  it('R4-18: re-verifying an already-completed receipt does not double-credit', async () => {
    prisma.payments.findFirst.mockResolvedValueOnce({
      invoice_id: 'inv-1',
      status: 'completed',
      amount: 250,
    });
    await service.verifyReceipt(U, 'pay-1', { status: 'completed' });
    expect(prisma.invoices.updateMany).not.toHaveBeenCalled();
  });

  it('R4-18: completing a receipt with no linked invoice credits nothing', async () => {
    prisma.payments.findFirst.mockResolvedValueOnce({
      invoice_id: null,
      status: 'pending',
      amount: 250,
    });
    await service.verifyReceipt(U, 'pay-1', { status: 'completed' });
    expect(prisma.invoices.updateMany).not.toHaveBeenCalled();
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
