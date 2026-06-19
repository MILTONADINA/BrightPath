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
  payment_method: 'cash',
  status: 'completed',
};

describe('FinanceEmailService', () => {
  let service: FinanceEmailService;
  let prisma: any;
  const sendMail = jest.fn().mockResolvedValue({ messageId: 'm1' });
  const ORIGINAL = { ...process.env };

  beforeEach(async () => {
    prisma = {
      profiles: { findUnique: jest.fn().mockResolvedValue({ tenant_id: T }) },
      payments: { findFirst: jest.fn().mockResolvedValue(pay) },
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
});
