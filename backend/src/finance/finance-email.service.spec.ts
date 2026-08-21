import { Test, TestingModule } from '@nestjs/testing';
import { ForbiddenException, NotFoundException } from '@nestjs/common';
import * as nodemailer from 'nodemailer';
import { FinanceEmailService } from './finance-email.service';
import { PrismaService } from '../prisma/prisma.service';

jest.mock('nodemailer');
const mockedMailer = nodemailer as jest.Mocked<typeof nodemailer>;

const U = 'user-1';
const T = 'tenant-1';
const pay = {
  receipt_number: 'RCT1',
  amount: 3000,
  currency: 'NGN',
  payment_method: 'cash',
  status: 'completed',
};

describe('FinanceEmailService', () => {
  let service: FinanceEmailService;
  let prisma: any;
  const sendMail = jest.fn().mockResolvedValue({ messageId: 'm1' });
  const ORIGINAL = { ...process.env };

  const subInvoice = {
    invoice_number: 'SUB-INV-1',
    total_amount: 12000,
    currency: 'KES',
    due_date: new Date('2026-07-01T00:00:00.000Z'),
    status: 'pending',
  };

  beforeEach(async () => {
    prisma = {
      profiles: { findUnique: jest.fn().mockResolvedValue({ tenant_id: T }) },
      payments: { findFirst: jest.fn().mockResolvedValue(pay) },
      subscription_invoices: {
        findFirst: jest.fn().mockResolvedValue(subInvoice),
      },
      organizations: {
        findFirst: jest.fn().mockResolvedValue({ email: 'billing@school.io' }),
      },
    };
    (mockedMailer.createTransport as jest.Mock).mockReturnValue({ sendMail });
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        FinanceEmailService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();
    service = module.get(FinanceEmailService);
  });

  afterEach(() => {
    jest.clearAllMocks();
    process.env = { ...ORIGINAL };
  });

  it('returns not-configured when SMTP_HOST is unset', async () => {
    delete process.env.SMTP_HOST;
    expect(await service.sendReceiptEmail(U, 'pay-1', 'a@x.com')).toEqual({
      sent: false,
      message: 'Email provider not configured',
    });
    expect(sendMail).not.toHaveBeenCalled();
  });

  it('sends via nodemailer when SMTP is configured', async () => {
    process.env.SMTP_HOST = 'smtp.example.com';
    process.env.SMTP_PORT = '587';
    process.env.SMTP_USER = 'u';
    process.env.SMTP_PASS = 'p';
    const res = await service.sendReceiptEmail(U, 'pay-1', 'a@x.com');
    expect(res).toEqual({ sent: true });
    expect(mockedMailer.createTransport).toHaveBeenCalledWith(
      expect.objectContaining({ host: 'smtp.example.com', port: 587 }),
    );
    expect(sendMail).toHaveBeenCalledWith(
      expect.objectContaining({
        to: 'a@x.com',
        subject: 'Payment Receipt RCT1',
      }),
    );
    expect(prisma.payments.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ deleted_at: null }),
      }),
    );
  });

  // The emailed receipt printed a bare `3000.00`. A parent cannot tell KES
  // 3,000 from USD 3,000 from that, and payments.currency was already on the
  // row — it simply was not selected.
  it("REGRESSION: names the payment's own currency in the receipt body", async () => {
    process.env.SMTP_HOST = 'smtp.example.com';
    await service.sendReceiptEmail(U, 'pay-1', 'a@x.com');
    expect(sendMail).toHaveBeenCalledWith(
      expect.objectContaining({ text: expect.stringContaining('NGN 3000.00') }),
    );
    expect(prisma.payments.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        select: expect.objectContaining({ currency: true }),
      }),
    );
  });

  it('falls back to the SCHOOL default (KES), never the platform USD default', async () => {
    process.env.SMTP_HOST = 'smtp.example.com';
    prisma.payments.findFirst.mockResolvedValue({ ...pay, currency: null });
    await service.sendReceiptEmail(U, 'pay-1', 'a@x.com');
    expect(sendMail).toHaveBeenCalledWith(
      expect.objectContaining({ text: expect.stringContaining('KES 3000.00') }),
    );
  });

  it('throws Forbidden without a tenant, NotFound for a missing payment', async () => {
    prisma.profiles.findUnique.mockResolvedValueOnce(null);
    await expect(
      service.sendReceiptEmail(U, 'pay-1', 'a@x.com'),
    ).rejects.toThrow(ForbiddenException);
    prisma.payments.findFirst.mockResolvedValueOnce(null);
    await expect(
      service.sendReceiptEmail(U, 'pay-x', 'a@x.com'),
    ).rejects.toThrow(NotFoundException);
  });

  describe('resendSubscriptionInvoice', () => {
    it('throws Forbidden without a tenant, NotFound for a missing invoice', async () => {
      prisma.profiles.findUnique.mockResolvedValueOnce(null);
      await expect(
        service.resendSubscriptionInvoice(U, 'inv-1'),
      ).rejects.toThrow(ForbiddenException);
      prisma.subscription_invoices.findFirst.mockResolvedValueOnce(null);
      await expect(
        service.resendSubscriptionInvoice(U, 'inv-x'),
      ).rejects.toThrow(NotFoundException);
    });

    it('does not fabricate a send when no billing email is on file', async () => {
      process.env.SMTP_HOST = 'smtp.example.com';
      prisma.organizations.findFirst.mockResolvedValueOnce({ email: null });
      expect(await service.resendSubscriptionInvoice(U, 'inv-1')).toEqual({
        sent: false,
        message: 'No billing email on file for tenant',
      });
      expect(sendMail).not.toHaveBeenCalled();
    });

    it('returns not-configured when SMTP_HOST is unset', async () => {
      delete process.env.SMTP_HOST;
      expect(await service.resendSubscriptionInvoice(U, 'inv-1')).toEqual({
        sent: false,
        message: 'Email provider not configured',
      });
      expect(sendMail).not.toHaveBeenCalled();
    });

    it('scopes the invoice lookup to the tenant and emails the billing contact', async () => {
      process.env.SMTP_HOST = 'smtp.example.com';
      process.env.SMTP_PORT = '587';
      const res = await service.resendSubscriptionInvoice(U, 'inv-1');
      expect(res).toEqual({ sent: true });
      expect(prisma.subscription_invoices.findFirst).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 'inv-1', tenant_id: T },
        }),
      );
      expect(prisma.organizations.findFirst).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { tenant_id: T, is_active: true },
        }),
      );
      expect(sendMail).toHaveBeenCalledWith(
        expect.objectContaining({
          to: 'billing@school.io',
          subject: 'Subscription Invoice SUB-INV-1',
        }),
      );
    });
  });
});
