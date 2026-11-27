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
import {
  type GuardianOtpIssuance,
  guardianOtpIntentId,
} from './misc-guardian-otp-effect.helper';

describe('MiscGuardianOtpDeliveryService', () => {
  let service: MiscGuardianOtpDeliveryService;
  const prisma = {
    student_guardians: { findFirst: jest.fn() },
    parent_verifications: { updateMany: jest.fn() },
  };
  const emailService = { sendEmail: jest.fn() };
  const smsService = { sendSms: jest.fn() };

  const TENANT = '11111111-1111-4111-8111-111111111111';
  const ORG = '22222222-2222-4222-8222-222222222222';
  const ACTOR = '33333333-3333-4333-8333-333333333333';
  const VERIFICATION = '44444444-4444-4444-8444-444444444444';
  const ISSUANCE: GuardianOtpIssuance = {
    tenantId: TENANT,
    organizationId: ORG,
    actorId: ACTOR,
    parentProfileId: 'profile-parent-1',
    studentId: 's1',
    verificationId: VERIFICATION,
    issuedAt: new Date('2026-11-22T08:00:00.000Z'),
  };
  const EMAIL_EFFECT = {
    scope: { tenantId: TENANT, organizationId: ORG, actorId: ACTOR },
    intentId: guardianOtpIntentId(ISSUANCE),
  };

  const link = (guardian: Record<string, unknown>) => ({ guardians: guardian });
  const guardian = (overrides: Record<string, unknown> = {}) =>
    link({
      user_id: 'profile-parent-1',
      email: 'g@example.com',
      phone_primary: '+254700000000',
      preferred_contact_method: 'sms',
      ...overrides,
    });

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

  it('404s when the guardian is not linked to the student', async () => {
    prisma.student_guardians.findFirst.mockResolvedValue(null);
    await expect(
      service.deliver(
        TENANT,
        { parent_id: 'p1', student_id: 's1', method: 'phone' },
        '123456',
        ISSUANCE,
      ),
    ).rejects.toThrow(NotFoundException);
    expect(emailService.sendEmail).not.toHaveBeenCalled();
    expect(smsService.sendSms).not.toHaveBeenCalled();
  });

  it('re-checks the linked parent profile against the persisted issuance', async () => {
    prisma.student_guardians.findFirst.mockResolvedValue(
      guardian({ user_id: 'another-parent-profile' }),
    );
    await expect(
      service.deliver(
        TENANT,
        { parent_id: 'p1', student_id: 's1', method: 'email' },
        '123456',
        ISSUANCE,
      ),
    ).rejects.toThrow(NotFoundException);
    expect(emailService.sendEmail).not.toHaveBeenCalled();
    expect(smsService.sendSms).not.toHaveBeenCalled();
  });

  it('400s when the guardian has no linked parent profile', async () => {
    prisma.student_guardians.findFirst.mockResolvedValue(
      guardian({ user_id: null }),
    );

    await expect(
      service.deliver(
        TENANT,
        { parent_id: 'p1', student_id: 's1', method: 'phone' },
        '123456',
        ISSUANCE,
      ),
    ).rejects.toThrow(BadRequestException);
    expect(emailService.sendEmail).not.toHaveBeenCalled();
    expect(smsService.sendSms).not.toHaveBeenCalled();
  });

  it('emails under the tenant effect context when method=email', async () => {
    prisma.student_guardians.findFirst.mockResolvedValue(guardian());
    await service.deliver(
      TENANT,
      { parent_id: 'p1', student_id: 's1', method: 'email' },
      '123456',
      ISSUANCE,
    );
    expect(emailService.sendEmail).toHaveBeenCalledWith(
      expect.objectContaining({
        to: 'g@example.com',
        subject: 'Your verification code',
        html: expect.stringContaining('123456'),
      }),
      EMAIL_EFFECT,
    );
    expect(smsService.sendSms).not.toHaveBeenCalled();
  });

  // Both email branches (requested/preferred email, and the email fallback when
  // no phone is on file) must carry the SAME tenant/school/actor/intent
  // context. Mutation proof: dropping the effect on either branch fails here.
  it('carries identical effect context on both email branches', async () => {
    prisma.student_guardians.findFirst.mockResolvedValue(guardian());
    await service.deliver(
      TENANT,
      { parent_id: 'p1', student_id: 's1', method: 'email' },
      '123456',
      ISSUANCE,
    );
    prisma.student_guardians.findFirst.mockResolvedValue(
      guardian({ phone_primary: null }),
    );
    await service.deliver(
      TENANT,
      { parent_id: 'p1', student_id: 's1', method: 'phone' },
      '654321',
      ISSUANCE,
    );

    const effects = emailService.sendEmail.mock.calls.map(
      (call) => call[1] as unknown,
    );
    expect(effects).toHaveLength(2);
    expect(effects[0]).toEqual(EMAIL_EFFECT);
    expect(effects[1]).toEqual(effects[0]);
    expect(effects[0]).toEqual(
      expect.objectContaining({
        scope: { tenantId: TENANT, organizationId: ORG, actorId: ACTOR },
        intentId: expect.stringMatching(
          /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i,
        ),
      }),
    );
  });

  it('refuses a missing scope before any provider call', async () => {
    prisma.student_guardians.findFirst.mockResolvedValue(guardian());
    await expect(
      service.deliver(
        TENANT,
        { parent_id: 'p1', student_id: 's1', method: 'email' },
        '123456',
        { ...ISSUANCE, organizationId: '' },
      ),
    ).rejects.toBeInstanceOf(ServiceUnavailableException);
    expect(emailService.sendEmail).not.toHaveBeenCalled();
    expect(smsService.sendSms).not.toHaveBeenCalled();
    expect(prisma.parent_verifications.updateMany).not.toHaveBeenCalled();
  });

  it('SMS-sends when method=phone and a phone is on file', async () => {
    prisma.student_guardians.findFirst.mockResolvedValue(guardian());
    await service.deliver(
      TENANT,
      { parent_id: 'p1', student_id: 's1', method: 'phone' },
      '123456',
      ISSUANCE,
    );
    expect(smsService.sendSms).toHaveBeenCalledWith(
      [{ phone: '+254700000000' }],
      expect.stringContaining('123456'),
      undefined,
      TENANT,
    );
    expect(emailService.sendEmail).not.toHaveBeenCalled();
  });

  it('carries a classified SMS governance context in production', async () => {
    const previousNodeEnv = process.env.NODE_ENV;
    process.env.NODE_ENV = 'production';
    prisma.student_guardians.findFirst.mockResolvedValue(guardian());

    try {
      await service.deliver(
        TENANT,
        { parent_id: 'p1', student_id: 's1', method: 'phone' },
        '123456',
        ISSUANCE,
      );
      const governance = smsService.sendSms.mock.calls[0][4];
      expect(governance).toMatchObject({
        channel: 'sms',
        audience: 'send',
        actorId: `otp:guardian:${TENANT}`,
        actorKind: 'otp',
        permissionVerified: true,
      });
    } finally {
      if (previousNodeEnv === undefined) delete process.env.NODE_ENV;
      else process.env.NODE_ENV = previousNodeEnv;
    }
  });

  it('falls back to SMS when email requested but no email on file', async () => {
    prisma.student_guardians.findFirst.mockResolvedValue(
      guardian({ email: null, preferred_contact_method: 'email' }),
    );
    await service.deliver(
      TENANT,
      { parent_id: 'p1', student_id: 's1', method: 'email' },
      '123456',
      ISSUANCE,
    );
    expect(smsService.sendSms).toHaveBeenCalled();
    expect(emailService.sendEmail).not.toHaveBeenCalled();
  });

  it('falls back to email when phone requested but no phone on file', async () => {
    prisma.student_guardians.findFirst.mockResolvedValue(
      guardian({ phone_primary: null }),
    );
    await service.deliver(
      TENANT,
      { parent_id: 'p1', student_id: 's1', method: 'phone' },
      '123456',
      ISSUANCE,
    );
    expect(emailService.sendEmail).toHaveBeenCalled();
    expect(smsService.sendSms).not.toHaveBeenCalled();
  });

  it('throws 400 and never sends when no contact is on file', async () => {
    prisma.student_guardians.findFirst.mockResolvedValue(
      guardian({ email: null, phone_primary: null }),
    );
    await expect(
      service.deliver(
        TENANT,
        { parent_id: 'p1', student_id: 's1', method: 'phone' },
        '123456',
        ISSUANCE,
      ),
    ).rejects.toThrow(BadRequestException);
    expect(emailService.sendEmail).not.toHaveBeenCalled();
    expect(smsService.sendSms).not.toHaveBeenCalled();
  });

  it.each(['email', 'phone'] as const)(
    'reports a resolved %s provider failure and invalidates only the failed code',
    async (method) => {
      prisma.student_guardians.findFirst.mockResolvedValue(guardian());
      if (method === 'email') {
        emailService.sendEmail.mockResolvedValueOnce({
          success: false,
          error: 'EMAIL_NOT_CONFIGURED',
        });
      } else {
        smsService.sendSms.mockResolvedValueOnce([
          { success: false, error: 'SMS_NOT_CONFIGURED' },
        ]);
      }

      await expect(
        service.deliver(
          TENANT,
          { parent_id: 'p1', student_id: 's1', method },
          '123456',
          ISSUANCE,
        ),
      ).rejects.toBeInstanceOf(ServiceUnavailableException);
      expect(prisma.parent_verifications.updateMany).toHaveBeenCalledWith({
        where: {
          tenant_id: TENANT,
          parent_id: 'profile-parent-1',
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

  it('keeps the current credential when the email outcome is indeterminate', async () => {
    prisma.student_guardians.findFirst.mockResolvedValue(guardian());
    emailService.sendEmail.mockResolvedValueOnce({
      success: false,
      error: 'EMAIL_EFFECT_INDETERMINATE',
      effectState: 'INDETERMINATE',
    });

    await expect(
      service.deliver(
        TENANT,
        { parent_id: 'p1', student_id: 's1', method: 'email' },
        '123456',
        ISSUANCE,
      ),
    ).rejects.toBeInstanceOf(ServiceUnavailableException);
    // A send that may have reached the guardian must not be invalidated as if
    // it were definitively rejected.
    expect(prisma.parent_verifications.updateMany).not.toHaveBeenCalled();
  });

  it('does not erase a newer code when the failed delivery is stale', async () => {
    prisma.student_guardians.findFirst.mockResolvedValue(guardian());
    smsService.sendSms.mockResolvedValueOnce([{ success: false }]);
    prisma.parent_verifications.updateMany.mockResolvedValueOnce({ count: 0 });

    await expect(
      service.deliver(
        TENANT,
        { parent_id: 'p1', student_id: 's1', method: 'phone' },
        'old-code',
        ISSUANCE,
      ),
    ).rejects.toBeInstanceOf(ServiceUnavailableException);
    expect(
      prisma.parent_verifications.updateMany.mock.calls[0][0].where
        .verification_code,
    ).toBe('old-code');
  });
});
