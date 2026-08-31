import { Test, TestingModule } from '@nestjs/testing';
import {
  BadRequestException,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { MiscGuardianOtpDeliveryService } from './misc-guardian-otp-delivery.service';
import { PrismaService } from '../prisma/prisma.service';
import { EmailService } from '../communication/email/email.service';
import { SmsService } from '../communication/sms/sms.service';

describe('MiscGuardianOtpDeliveryService', () => {
  let service: MiscGuardianOtpDeliveryService;
  const prisma = {
    guardians: { findFirst: jest.fn() },
    parent_verifications: { updateMany: jest.fn() },
  };
  const emailService = { sendEmail: jest.fn() };
  const smsService = { sendSms: jest.fn() };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        MiscGuardianOtpDeliveryService,
        { provide: PrismaService, useValue: prisma },
        { provide: EmailService, useValue: emailService },
        { provide: SmsService, useValue: smsService },
      ],
    }).compile();
    service = module.get(MiscGuardianOtpDeliveryService);
    jest.clearAllMocks();
    emailService.sendEmail.mockResolvedValue({ success: true });
    smsService.sendSms.mockResolvedValue([{ success: true }]);
    prisma.parent_verifications.updateMany.mockResolvedValue({ count: 1 });
  });

  it('404s when the guardian is not in the tenant', async () => {
    prisma.guardians.findFirst.mockResolvedValue(null);
    await expect(
      service.deliver(
        't1',
        { parent_id: 'p1', student_id: 's1', method: 'phone' },
        '123456',
      ),
    ).rejects.toThrow(NotFoundException);
    expect(emailService.sendEmail).not.toHaveBeenCalled();
    expect(smsService.sendSms).not.toHaveBeenCalled();
  });

  it('400s when the guardian has no linked parent profile', async () => {
    prisma.guardians.findFirst.mockResolvedValue({
      user_id: null,
      email: 'g@example.com',
      phone_primary: '+254700000000',
      preferred_contact_method: 'sms',
    });

    await expect(
      service.deliver(
        't1',
        { parent_id: 'p1', student_id: 's1', method: 'phone' },
        '123456',
      ),
    ).rejects.toThrow(BadRequestException);
    expect(emailService.sendEmail).not.toHaveBeenCalled();
    expect(smsService.sendSms).not.toHaveBeenCalled();
  });

  it('emails when method=email and an email is on file', async () => {
    prisma.guardians.findFirst.mockResolvedValue({
      user_id: 'parent-profile-1',
      email: 'g@example.com',
      phone_primary: '+254700000000',
      preferred_contact_method: 'sms',
    });
    await service.deliver(
      't1',
      { parent_id: 'p1', student_id: 's1', method: 'email' },
      '123456',
    );
    expect(emailService.sendEmail).toHaveBeenCalledWith(
      expect.objectContaining({
        to: 'g@example.com',
        subject: 'Your verification code',
        html: expect.stringContaining('123456'),
      }),
    );
    expect(smsService.sendSms).not.toHaveBeenCalled();
  });

  it('SMS-sends when method=phone and a phone is on file', async () => {
    prisma.guardians.findFirst.mockResolvedValue({
      user_id: 'parent-profile-1',
      email: 'g@example.com',
      phone_primary: '+254700000000',
      preferred_contact_method: 'sms',
    });
    await service.deliver(
      't1',
      { parent_id: 'p1', student_id: 's1', method: 'phone' },
      '123456',
    );
    expect(smsService.sendSms).toHaveBeenCalledWith(
      [{ phone: '+254700000000' }],
      expect.stringContaining('123456'),
      undefined,
      't1',
    );
    expect(emailService.sendEmail).not.toHaveBeenCalled();
  });

  it('carries a classified SMS governance context in production', async () => {
    const previousNodeEnv = process.env.NODE_ENV;
    process.env.NODE_ENV = 'production';
    prisma.guardians.findFirst.mockResolvedValue({
      user_id: 'parent-profile-1',
      email: 'g@example.com',
      phone_primary: '+254700000000',
      preferred_contact_method: 'sms',
    });

    try {
      await service.deliver(
        't1',
        { parent_id: 'p1', student_id: 's1', method: 'phone' },
        '123456',
      );
      const governance = smsService.sendSms.mock.calls[0][4];
      expect(governance).toMatchObject({
        channel: 'sms',
        audience: 'send',
        actorId: 'otp:guardian:t1',
        actorKind: 'otp',
        permissionVerified: true,
      });
    } finally {
      if (previousNodeEnv === undefined) delete process.env.NODE_ENV;
      else process.env.NODE_ENV = previousNodeEnv;
    }
  });

  it('falls back to SMS when email requested but no email on file', async () => {
    prisma.guardians.findFirst.mockResolvedValue({
      user_id: 'parent-profile-1',
      email: null,
      phone_primary: '+254700000000',
      preferred_contact_method: 'email',
    });
    await service.deliver(
      't1',
      { parent_id: 'p1', student_id: 's1', method: 'email' },
      '123456',
    );
    expect(smsService.sendSms).toHaveBeenCalled();
    expect(emailService.sendEmail).not.toHaveBeenCalled();
  });

  it('falls back to email when phone requested but no phone on file', async () => {
    prisma.guardians.findFirst.mockResolvedValue({
      user_id: 'parent-profile-1',
      email: 'g@example.com',
      phone_primary: null,
      preferred_contact_method: 'sms',
    });
    await service.deliver(
      't1',
      { parent_id: 'p1', student_id: 's1', method: 'phone' },
      '123456',
    );
    expect(emailService.sendEmail).toHaveBeenCalled();
    expect(smsService.sendSms).not.toHaveBeenCalled();
  });

  it('throws 400 and never sends when no contact is on file', async () => {
    prisma.guardians.findFirst.mockResolvedValue({
      user_id: 'parent-profile-1',
      email: null,
      phone_primary: null,
      preferred_contact_method: null,
    });
    await expect(
      service.deliver(
        't1',
        { parent_id: 'p1', student_id: 's1', method: 'phone' },
        '123456',
      ),
    ).rejects.toThrow(BadRequestException);
    expect(emailService.sendEmail).not.toHaveBeenCalled();
    expect(smsService.sendSms).not.toHaveBeenCalled();
  });

  it.each(['email', 'phone'] as const)(
    'reports resolved %s provider failure and invalidates only the failed code',
    async (method) => {
      prisma.guardians.findFirst.mockResolvedValue({
        user_id: 'parent-profile-1',
        email: 'g@example.com',
        phone_primary: '+254700000000',
        preferred_contact_method: method,
      });
      emailService.sendEmail.mockResolvedValueOnce({
        success: false,
        error: 'EMAIL_NOT_CONFIGURED',
      });
      smsService.sendSms.mockResolvedValueOnce([
        { success: false, error: 'SMS_NOT_CONFIGURED' },
      ]);

      await expect(
        service.deliver(
          't1',
          { parent_id: 'p1', student_id: 's1', method },
          '123456',
        ),
      ).rejects.toBeInstanceOf(ServiceUnavailableException);
      expect(prisma.parent_verifications.updateMany).toHaveBeenCalledWith({
        where: {
          tenant_id: 't1',
          parent_id: 'parent-profile-1',
          student_id: 's1',
          status: 'pending',
          verification_code: '123456',
        },
        data: {
          verification_code: null,
          expires_at: null,
          updated_at: expect.any(Date),
        },
      });
    },
  );

  it('does not erase a newer code when the failed delivery is stale', async () => {
    prisma.guardians.findFirst.mockResolvedValue({
      user_id: 'parent-profile-1',
      email: null,
      phone_primary: '+254700000000',
      preferred_contact_method: 'sms',
    });
    smsService.sendSms.mockResolvedValueOnce([{ success: false }]);
    prisma.parent_verifications.updateMany.mockResolvedValueOnce({ count: 0 });

    await expect(
      service.deliver(
        't1',
        { parent_id: 'p1', student_id: 's1', method: 'phone' },
        'old-code',
      ),
    ).rejects.toBeInstanceOf(ServiceUnavailableException);
    expect(
      prisma.parent_verifications.updateMany.mock.calls[0][0].where
        .verification_code,
    ).toBe('old-code');
  });
});
