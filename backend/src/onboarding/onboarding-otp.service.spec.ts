import { Test, TestingModule } from '@nestjs/testing';
import { OnboardingOtpService } from './onboarding-otp.service';
import { PrismaService } from '../prisma/prisma.service';
import { EmailService } from '../communication/email/email.service';
import { RateLimitService } from '../cache/rate-limit.service';

describe('OnboardingOtpService', () => {
  let service: OnboardingOtpService;
  let prisma: any;
  let email: { sendEmail: jest.Mock };
  let rateLimit: { check: jest.Mock };

  beforeEach(async () => {
    prisma = {
      verification_codes: {
        create: jest.fn(),
        delete: jest.fn(),
        findUnique: jest.fn(),
        findFirst: jest.fn().mockResolvedValue(null),
        update: jest.fn(),
      },
      onboarding_state: {
        findFirst: jest.fn(),
        findMany: jest.fn(),
      },
    };
    email = { sendEmail: jest.fn().mockResolvedValue({ success: true }) };
    rateLimit = {
      check: jest
        .fn()
        .mockResolvedValue({ allowed: true, current: 1, remaining: 9 }),
    };
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        OnboardingOtpService,
        { provide: PrismaService, useValue: prisma },
        { provide: EmailService, useValue: email },
        { provide: RateLimitService, useValue: rateLimit },
      ],
    }).compile();
    service = module.get(OnboardingOtpService);
  });

  describe('sendOtp', () => {
    it('fails closed for a phone identifier when no onboarding SMS delivery is supported', async () => {
      prisma.verification_codes.create.mockResolvedValue({ id: 'v-phone' });
      const result = await service.sendOtp('+254712345678');

      expect(result).toEqual({
        success: false,
        error: 'Phone OTP delivery is not supported. Please use email.',
      });
      expect(prisma.verification_codes.create).not.toHaveBeenCalled();
      expect(email.sendEmail).not.toHaveBeenCalled();
    });

    it('creates a verification code and sends an email for email identifiers', async () => {
      prisma.verification_codes.create.mockResolvedValue({ id: 'v1' });
      const result = await service.sendOtp('parent@example.com');
      expect(result.success).toBe(true);
      expect(result.verificationId).toBe('v1');
      expect(email.sendEmail).toHaveBeenCalledWith(
        expect.objectContaining({
          to: 'parent@example.com',
          subject: 'Your Verification Code',
        }),
      );
    });

    it('does not acknowledge or retain a challenge when email delivery fails', async () => {
      prisma.verification_codes.create.mockResolvedValue({ id: 'v1' });
      email.sendEmail.mockResolvedValue({
        success: false,
        error: 'EMAIL_NOT_CONFIGURED',
      });

      const result = await service.sendOtp('parent@example.com');

      expect(result).toEqual({ success: false, error: 'Failed to send OTP' });
      expect(prisma.verification_codes.delete).toHaveBeenCalledWith({
        where: { id: 'v1' },
      });
    });

    it('does not consume OTP quota for an unsupported phone identifier', async () => {
      const result = await service.sendOtp('+254712345678');
      expect(result.success).toBe(false);
      expect(rateLimit.check).not.toHaveBeenCalled();
      expect(email.sendEmail).not.toHaveBeenCalled();
    });

    it('persists a 6-digit code and 15-minute expiry', async () => {
      prisma.verification_codes.create.mockResolvedValue({ id: 'v1' });
      await service.sendOtp('parent@example.com');
      const arg = prisma.verification_codes.create.mock.calls[0][0];
      expect(arg.data.code).toMatch(/^\d{6}$/);
      const diff = new Date(arg.data.expires_at).getTime() - Date.now();
      expect(diff).toBeGreaterThan(14 * 60 * 1000);
      expect(diff).toBeLessThan(16 * 60 * 1000);
    });

    it('returns failure on prisma errors', async () => {
      prisma.verification_codes.create.mockRejectedValue(new Error('db down'));
      const result = await service.sendOtp('parent@example.com');
      expect(result.success).toBe(false);
      expect(result.error).toBeDefined();
    });
  });

  describe('verifyOtp', () => {
    it('rejects when verification ID not found', async () => {
      prisma.verification_codes.findUnique.mockResolvedValue(null);
      const r = await service.verifyOtp('v1', '123456', 'a@x.com');
      expect(r).toEqual({ success: false, error: 'Invalid verification ID' });
    });

    it('rejects on identifier mismatch', async () => {
      prisma.verification_codes.findUnique.mockResolvedValue({
        identifier: 'other@x.com',
        code: '123456',
        verified: false,
        expires_at: new Date(Date.now() + 60_000),
      });
      const r = await service.verifyOtp('v1', '123456', 'a@x.com');
      expect(r).toEqual({ success: false, error: 'Identifier mismatch' });
    });

    it('treats an already-verified code as success only when the code MATCHES', async () => {
      prisma.verification_codes.findUnique.mockResolvedValue({
        identifier: 'a@x.com',
        code: '123456',
        verified: true,
        expires_at: new Date(Date.now() + 60_000),
      });
      const r = await service.verifyOtp('v1', '123456', 'a@x.com');
      expect(r.success).toBe(true);
      expect(prisma.verification_codes.update).not.toHaveBeenCalled();
    });

    // Locking test (OTP replay): an already-verified row must NOT be replayable
    // with an arbitrary code by anyone holding the verificationId.
    it('rejects a WRONG code against an already-verified row (no replay)', async () => {
      prisma.verification_codes.findUnique.mockResolvedValue({
        identifier: 'a@x.com',
        code: '123456',
        verified: true,
        expires_at: new Date(Date.now() + 60_000),
      });
      const r = await service.verifyOtp('v1', '999999', 'a@x.com');
      expect(r).toEqual({ success: false, error: 'Invalid code' });
      expect(prisma.verification_codes.update).not.toHaveBeenCalled();
    });

    it('rejects expired codes', async () => {
      prisma.verification_codes.findUnique.mockResolvedValue({
        identifier: 'a@x.com',
        code: '123456',
        verified: false,
        expires_at: new Date(Date.now() - 60_000),
      });
      const r = await service.verifyOtp('v1', '123456', 'a@x.com');
      expect(r).toEqual({ success: false, error: 'Code expired' });
    });

    it('rejects on wrong code', async () => {
      prisma.verification_codes.findUnique.mockResolvedValue({
        identifier: 'a@x.com',
        code: '123456',
        verified: false,
        expires_at: new Date(Date.now() + 60_000),
      });
      const r = await service.verifyOtp('v1', '000000', 'a@x.com');
      expect(r).toEqual({ success: false, error: 'Invalid code' });
    });

    it('marks the code verified on a correct match', async () => {
      prisma.verification_codes.findUnique.mockResolvedValue({
        identifier: 'a@x.com',
        code: '123456',
        verified: false,
        expires_at: new Date(Date.now() + 60_000),
      });
      const r = await service.verifyOtp('v1', '123456', 'a@x.com');
      expect(r.success).toBe(true);
      expect(prisma.verification_codes.update).toHaveBeenCalledWith({
        where: { id: 'v1' },
        data: { verified: true },
      });
    });
  });

  describe('getIncompleteState', () => {
    it('returns the most-recent incomplete state', async () => {
      prisma.onboarding_state.findFirst.mockResolvedValue({ id: 's1' });
      const r = await service.getIncompleteState('user-1');
      expect(r).toEqual({ id: 's1' });
      expect(prisma.onboarding_state.findFirst).toHaveBeenCalledWith({
        where: { user_id: 'user-1', completed_at: null },
        orderBy: { created_at: 'desc' },
      });
    });

    it('returns null when nothing is incomplete', async () => {
      prisma.onboarding_state.findFirst.mockResolvedValue(null);
      expect(await service.getIncompleteState('user-1')).toBeNull();
    });
  });

  describe('getOnboardingState', () => {
    it('returns the state history for a user', async () => {
      prisma.onboarding_state.findMany.mockResolvedValue([
        { id: 's1' },
        { id: 's2' },
      ]);
      const r = await service.getOnboardingState('user-1');
      expect(r).toHaveLength(2);
      expect(prisma.onboarding_state.findMany).toHaveBeenCalledWith({
        where: { user_id: 'user-1' },
        orderBy: { created_at: 'desc' },
        take: 100,
      });
    });
  });

  describe('abuse defenses', () => {
    it('does not share the secondary send quota across authenticated users behind one NAT', async () => {
      const sharedIp = '203.0.113.10';
      let ipAttempts = 0;
      rateLimit.check.mockImplementation(async (key: string) => {
        if (key === `otp-send:ip:${sharedIp}`) {
          ipAttempts += 1;
          return {
            allowed: ipAttempts <= 10,
            current: ipAttempts,
            remaining: Math.max(0, 10 - ipAttempts),
          };
        }
        return { allowed: true, current: 1, remaining: 9 };
      });
      prisma.verification_codes.create.mockImplementation(
        async ({ data }: { data: { identifier: string } }) => ({
          id: `verification-${data.identifier}`,
        }),
      );

      const results = [];
      for (let index = 1; index <= 11; index += 1) {
        results.push(
          await service.sendOtp(
            `invitee-${index}@school.edu`,
            sharedIp,
            `user-${index}`,
          ),
        );
      }

      expect(results.every(({ success }) => success)).toBe(true);
      expect(rateLimit.check).toHaveBeenCalledWith(
        'otp-send:user:user-11',
        10,
        3600,
      );
      expect(rateLimit.check).not.toHaveBeenCalledWith(
        `otp-send:ip:${sharedIp}`,
        expect.anything(),
        expect.anything(),
      );
    });

    it('rejects sendOtp when the per-identifier rate limit is exceeded', async () => {
      rateLimit.check.mockResolvedValueOnce({
        allowed: false,
        current: 4,
        remaining: 0,
      });
      const r = await service.sendOtp('parent@example.com', '1.2.3.4');
      expect(r.success).toBe(false);
      expect(prisma.verification_codes.create).not.toHaveBeenCalled();
      expect(email.sendEmail).not.toHaveBeenCalled();
    });

    it('retains the per-IP rate limit for anonymous callers', async () => {
      rateLimit.check
        .mockResolvedValueOnce({ allowed: true, current: 1, remaining: 2 }) // identifier ok
        .mockResolvedValueOnce({ allowed: false, current: 11, remaining: 0 }); // ip blocked
      const r = await service.sendOtp('parent@example.com', '9.9.9.9');
      expect(r.success).toBe(false);
      expect(rateLimit.check).toHaveBeenNthCalledWith(
        2,
        'otp-send:ip:9.9.9.9',
        10,
        3600,
      );
      expect(prisma.verification_codes.create).not.toHaveBeenCalled();
    });

    it('reuses a fresh unverified code within the resend cooldown instead of sending a new one', async () => {
      prisma.verification_codes.findFirst.mockResolvedValueOnce({
        id: 'existing',
        created_at: new Date(),
      });
      const r = await service.sendOtp('parent@example.com');
      expect(r).toEqual({ success: true, verificationId: 'existing' });
      expect(prisma.verification_codes.create).not.toHaveBeenCalled();
      expect(email.sendEmail).not.toHaveBeenCalled();
    });

    it('locks out verifyOtp once the per-verificationId attempt cap is hit', async () => {
      rateLimit.check.mockResolvedValueOnce({
        allowed: false,
        current: 6,
        remaining: 0,
      });
      const r = await service.verifyOtp('v1', '000000', 'a@x.com', '1.2.3.4');
      expect(r.success).toBe(false);
      expect(prisma.verification_codes.findUnique).not.toHaveBeenCalled();
    });
  });
});
