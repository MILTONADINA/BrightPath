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
    amount: 10000,
    tax_amount: 2000,
    total_amount: 12000,
    currency: 'KES',
    billing_period_start: new Date('2026-06-01T00:00:00.000Z'),
    billing_period_end: new Date('2026-06-30T00:00:00.000Z'),
    due_date: new Date('2026-07-01T00:00:00.000Z'),
    status: 'pending',
    line_items: [
      { description: 'Platform plan', amount: '10000.00' },
      { description: 'Tax', amount: '2000.00' },
    ],
  };

  beforeEach(async () => {
    prisma = {
      $queryRaw: jest.fn().mockResolvedValue([
        {
          poisoned_invoice_relation: false,
          poisoned_payment_relation: false,
        },
      ]),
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

  it('FR-009: refuses a null-currency receipt rather than emailing a default (KES or USD) unit', async () => {
    process.env.SMTP_HOST = 'smtp.example.com';
    prisma.payments.findFirst.mockResolvedValue({ ...pay, currency: null });
    await expect(
      service.sendReceiptEmail(U, 'pay-1', 'a@x.com'),
    ).rejects.toMatchObject({ code: 'FINANCE.CURRENCY.UNRESOLVED', status: 422 });
    expect(sendMail).not.toHaveBeenCalled();
  });

  it('rejects malformed stored receipt money instead of emailing zero', async () => {
    process.env.SMTP_HOST = 'smtp.example.com';
    prisma.payments.findFirst.mockResolvedValue({
      ...pay,
      amount: { corrupted: true },
    });

    await expect(
      service.sendReceiptEmail(U, 'pay-1', 'a@x.com'),
    ).rejects.toThrow('Payment contains malformed stored money');
    expect(sendMail).not.toHaveBeenCalled();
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
          text: expect.stringContaining(
            'Billing period: 2026-06-01 — 2026-06-30',
          ),
        }),
      );
      expect(sendMail.mock.calls[0][0].text).toContain(
        '- Platform plan — KES 10000.00',
      );
      expect(sendMail.mock.calls[0][0].text).toContain('- Tax — KES 2000.00');
    });

    it('uses an already-authorized platform target instead of the actor profile', async () => {
      delete process.env.SMTP_HOST;
      await service.resendSubscriptionInvoice(U, 'inv-1', 'tenant-customer');
      expect(prisma.profiles.findUnique).not.toHaveBeenCalled();
      expect(prisma.subscription_invoices.findFirst).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 'inv-1', tenant_id: 'tenant-customer' },
        }),
      );
      expect(prisma.organizations.findFirst).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { tenant_id: 'tenant-customer', is_active: true },
        }),
      );
    });
  });
});
