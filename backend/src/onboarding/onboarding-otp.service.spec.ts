import { Test, TestingModule } from '@nestjs/testing';
import { SystemEmailCodeCustody } from '../communication/email/system-email/system-email-code-custody.helper';
import { OnboardingOtpService } from './onboarding-otp.service';
import { PrismaService } from '../prisma/prisma.service';
import { EmailService } from '../communication/email/email.service';
import { RateLimitService } from '../cache/rate-limit.service';
import { hashOnboardingOtpCode } from './onboarding-otp-code.helper';

// INV-SEC-062: codes are stored as an HMAC under ENCRYPTION_KEY.
process.env.ENCRYPTION_KEY = 'onboarding-otp-test-key';
const CODE_DIGEST = hashOnboardingOtpCode('123456');
/** The custody/issuance anchor of one challenge; real ids are UUIDs. */
const CHALLENGE = '11111111-1111-4111-8111-111111111111';

describe('OnboardingOtpService', () => {
  const actorFor = (email: string, userId = 'user-1') => ({ userId, email });
  let service: OnboardingOtpService;
  let prisma: any;
  let email: { sendEmail: jest.Mock };
  let rateLimit: { check: jest.Mock };
  let custody: SystemEmailCodeCustody;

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
        count: jest.fn(),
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
        SystemEmailCodeCustody,
        { provide: PrismaService, useValue: prisma },
        { provide: EmailService, useValue: email },
        { provide: RateLimitService, useValue: rateLimit },
      ],
    }).compile();
    service = module.get(OnboardingOtpService);
    custody = module.get(SystemEmailCodeCustody);
  });

  describe('sendOtp', () => {
    it('fails closed for a phone identifier when no onboarding SMS delivery is supported', async () => {
      prisma.verification_codes.create.mockResolvedValue({ id: 'v-phone' });
      const result = await service.sendOtp(
        '+254712345678',
        actorFor('parent@example.com'),
      );

      expect(result).toEqual({
        success: false,
        error: 'Phone OTP delivery is not supported. Please use email.',
      });
      expect(prisma.verification_codes.create).not.toHaveBeenCalled();
      expect(email.sendEmail).not.toHaveBeenCalled();
    });

    it('creates a verification code and sends an email for email identifiers', async () => {
      prisma.verification_codes.create.mockResolvedValue({ id: CHALLENGE });
      const result = await service.sendOtp(
        'parent@example.com',
        actorFor('parent@example.com'),
      );
      expect(result.success).toBe(true);
      expect(result.verificationId).toBe(CHALLENGE);
      expect(email.sendEmail).toHaveBeenCalledWith(
        expect.objectContaining({
          to: 'parent@example.com',
          subject: 'Your Verification Code',
        }),
        {
          kind: 'system',
          purpose: 'ONBOARDING_VERIFICATION_CODE',
          issuanceId: CHALLENGE,
        },
      );
    });

    it('does not acknowledge or retain a challenge when email delivery fails', async () => {
      prisma.verification_codes.create.mockResolvedValue({ id: CHALLENGE });
      email.sendEmail.mockResolvedValue({
        success: false,
        error: 'EMAIL_NOT_CONFIGURED',
      });

      const result = await service.sendOtp(
        'parent@example.com',
        actorFor('parent@example.com'),
      );

      expect(result).toEqual({ success: false, error: 'Failed to send OTP' });
      expect(prisma.verification_codes.delete).toHaveBeenCalledWith({
        where: { id: CHALLENGE },
      });
    });

    it('sends under the challenge id and releases the held code afterwards', async () => {
      prisma.verification_codes.create.mockResolvedValue({ id: CHALLENGE });

      await service.sendOtp(
        'parent@example.com',
        actorFor('parent@example.com'),
      );

      // The code was held for exactly the delivery call (ESE slice C).
      expect(custody.take(CHALLENGE)).toBeNull();
      const [options, context] = email.sendEmail.mock.calls[0];
      const emailed = /<strong>(\d{6})<\/strong>/.exec(options.html)?.[1];
      expect(emailed).toMatch(/^\d{6}$/);
      expect(options.text).toContain(emailed ?? '');
      expect(context).toEqual({
        kind: 'system',
        purpose: 'ONBOARDING_VERIFICATION_CODE',
        issuanceId: CHALLENGE,
      });
    });

    it('keeps the challenge when the send outcome is indeterminate', async () => {
      prisma.verification_codes.create.mockResolvedValue({ id: CHALLENGE });
      email.sendEmail.mockResolvedValue({
        success: false,
        error: 'EMAIL_EFFECT_INDETERMINATE',
        effectState: 'INDETERMINATE',
      });

      const result = await service.sendOtp(
        'parent@example.com',
        actorFor('parent@example.com'),
      );

      // An initiated-but-unconfirmed send may have been delivered: the row the
      // recipient holds a code for must survive.
      expect(result).toEqual({ success: false, error: 'Failed to send OTP' });
      expect(prisma.verification_codes.delete).not.toHaveBeenCalled();
    });

    it('does not consume OTP quota for an unsupported phone identifier', async () => {
      const result = await service.sendOtp(
        '+254712345678',
        actorFor('parent@example.com'),
      );
      expect(result.success).toBe(false);
      expect(rateLimit.check).not.toHaveBeenCalled();
      expect(email.sendEmail).not.toHaveBeenCalled();
    });

    it('persists a 6-digit code and 15-minute expiry', async () => {
      prisma.verification_codes.create.mockResolvedValue({ id: CHALLENGE });
      await service.sendOtp(
        'parent@example.com',
        actorFor('parent@example.com'),
      );
      const arg = prisma.verification_codes.create.mock.calls[0][0];
      // INV-SEC-062: the stored value is the keyed digest of the emailed code, not the code.
      const html = (email.sendEmail.mock.calls[0][0] as { html: string }).html;
      const emailed = /<strong>(\d{6})<\/strong>/.exec(html)?.[1];
      expect(emailed).toMatch(/^\d{6}$/);
      expect(arg.data.code).toBe(hashOnboardingOtpCode(emailed ?? ''));
      expect(arg.data.code).not.toBe(emailed);
      const diff = new Date(arg.data.expires_at).getTime() - Date.now();
      expect(diff).toBeGreaterThan(14 * 60 * 1000);
      expect(diff).toBeLessThan(16 * 60 * 1000);
    });

    it('returns failure on prisma errors', async () => {
      prisma.verification_codes.create.mockRejectedValue(new Error('db down'));
      const result = await service.sendOtp(
        'parent@example.com',
        actorFor('parent@example.com'),
      );
      expect(result.success).toBe(false);
      expect(result.error).toBeDefined();
    });
  });

  describe('verifyOtp', () => {
    it('rejects when verification ID not found', async () => {
      prisma.verification_codes.findFirst.mockResolvedValue(null);
      const r = await service.verifyOtp(
        'v1',
        '123456',
        'a@x.com',
        actorFor('a@x.com'),
      );
      expect(r).toEqual({ success: false, error: 'Invalid verification ID' });
    });

    it('rejects a submitted identifier that differs from the account email', async () => {
      const r = await service.verifyOtp(
        'v1',
        '123456',
        'other@x.com',
        actorFor('a@x.com'),
      );
      expect(r).toEqual({
        success: false,
        error: 'The email must match the authenticated account.',
      });
      expect(rateLimit.check).not.toHaveBeenCalled();
      expect(prisma.verification_codes.findFirst).not.toHaveBeenCalled();
    });

    it('treats an already-verified code as success only when the code MATCHES', async () => {
      prisma.verification_codes.findFirst.mockResolvedValue({
        id: 'v1',
        identifier: 'a@x.com',
        code: CODE_DIGEST,
        verified: true,
        expires_at: new Date(Date.now() + 60_000),
      });
      const r = await service.verifyOtp(
        'v1',
        '123456',
        'a@x.com',
        actorFor('a@x.com'),
      );
      expect(r.success).toBe(true);
      expect(prisma.verification_codes.update).not.toHaveBeenCalled();
    });

    // Locking test (OTP replay): an already-verified row must NOT be replayable
    // with an arbitrary code by anyone holding the verificationId.
    it('rejects a WRONG code against an already-verified row (no replay)', async () => {
      prisma.verification_codes.findFirst.mockResolvedValue({
        id: 'v1',
        identifier: 'a@x.com',
        code: CODE_DIGEST,
        verified: true,
        expires_at: new Date(Date.now() + 60_000),
      });
      const r = await service.verifyOtp(
        'v1',
        '999999',
        'a@x.com',
        actorFor('a@x.com'),
      );
      expect(r).toEqual({ success: false, error: 'Invalid code' });
      expect(prisma.verification_codes.update).not.toHaveBeenCalled();
    });

    it('rejects expired codes', async () => {
      prisma.verification_codes.findFirst.mockResolvedValue({
        id: 'v1',
        identifier: 'a@x.com',
        code: CODE_DIGEST,
        verified: false,
        expires_at: new Date(Date.now() - 60_000),
      });
      const r = await service.verifyOtp(
        'v1',
        '123456',
        'a@x.com',
        actorFor('a@x.com'),
      );
      expect(r).toEqual({ success: false, error: 'Code expired' });
    });

    it('rejects on wrong code', async () => {
      prisma.verification_codes.findFirst.mockResolvedValue({
        id: 'v1',
        identifier: 'a@x.com',
        code: CODE_DIGEST,
        verified: false,
        expires_at: new Date(Date.now() + 60_000),
      });
      const r = await service.verifyOtp(
        'v1',
        '000000',
        'a@x.com',
        actorFor('a@x.com'),
      );
      expect(r).toEqual({ success: false, error: 'Invalid code' });
    });

    it('marks the code verified on a correct match', async () => {
      prisma.verification_codes.findFirst.mockResolvedValue({
        id: 'v1',
        identifier: 'a@x.com',
        code: CODE_DIGEST,
        verified: false,
        expires_at: new Date(Date.now() + 60_000),
      });
      const r = await service.verifyOtp(
        'v1',
        '123456',
        'a@x.com',
        actorFor('a@x.com'),
      );
      expect(r.success).toBe(true);
      expect(prisma.verification_codes.update).toHaveBeenCalledWith({
        where: {
          id: 'v1',
          verified: false,
          expires_at: { gt: expect.any(Date) },
        },
        data: { verified: true },
      });
    });
  });

  describe('getIncompleteState', () => {
    it('returns the most-recent incomplete state', async () => {
      prisma.onboarding_state.findFirst.mockResolvedValue({ id: 's1' });
      const r = await service.getIncompleteState({
        sub: 'user-1',
        tenant_id: 'tenant-1',
      });
      expect(r).toEqual({ id: 's1' });
      expect(prisma.onboarding_state.findFirst).toHaveBeenCalledWith({
        where: {
          user_id: 'user-1',
          OR: [{ tenant_id: 'tenant-1' }, { tenant_id: null }],
          completed_at: null,
        },
        orderBy: { created_at: 'desc' },
      });
    });

    it('returns null when nothing is incomplete', async () => {
      prisma.onboarding_state.findFirst.mockResolvedValue(null);
      expect(
        await service.getIncompleteState({
          sub: 'user-1',
          tenant_id: 'tenant-1',
        }),
      ).toBeNull();
    });
  });

  describe('getOnboardingState', () => {
    it('returns one bounded cursor page of the state history', async () => {
      prisma.onboarding_state.findMany.mockResolvedValue([
        { id: 's1' },
        { id: 's2' },
      ]);
      prisma.onboarding_state.count.mockResolvedValue(2);
      const r = await service.getOnboardingState({
        sub: 'user-1',
        tenant_id: 'tenant-1',
      });
      expect(r).toEqual({
        data: [{ id: 's1' }, { id: 's2' }],
        meta: { total: 2, limit: 25, hasMore: false, nextCursor: null },
      });
      expect(prisma.onboarding_state.findMany).toHaveBeenCalledWith({
        where: {
          user_id: 'user-1',
          OR: [{ tenant_id: 'tenant-1' }, { tenant_id: null }],
        },
        orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
        take: 26,
      });
      expect(prisma.onboarding_state.count).toHaveBeenCalledWith({
        where: {
          user_id: 'user-1',
          OR: [{ tenant_id: 'tenant-1' }, { tenant_id: null }],
        },
      });
    });

    it('continues from the cursor and reports hasMore when more rows exist', async () => {
      prisma.onboarding_state.findMany.mockResolvedValue([
        { id: 's2' },
        { id: 's3' },
      ]);
      prisma.onboarding_state.count.mockResolvedValue(4);
      // The cursor row is in the session's scope.
      prisma.onboarding_state.findFirst.mockResolvedValue({ id: 's1' });
      const r = await service.getOnboardingState(
        { sub: 'user-1', tenant_id: 'tenant-1' },
        { limit: 1, cursor: '00000000-0000-4000-8000-000000000001' },
      );
      expect(prisma.onboarding_state.findFirst).toHaveBeenCalledWith({
        where: {
          user_id: 'user-1',
          OR: [{ tenant_id: 'tenant-1' }, { tenant_id: null }],
          id: '00000000-0000-4000-8000-000000000001',
        },
        select: { id: true },
      });
      expect(prisma.onboarding_state.findMany).toHaveBeenCalledWith({
        where: {
          user_id: 'user-1',
          OR: [{ tenant_id: 'tenant-1' }, { tenant_id: null }],
        },
        orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
        take: 2,
        cursor: { id: '00000000-0000-4000-8000-000000000001' },
        skip: 1,
      });
      expect(r.meta).toEqual({
        total: 4,
        limit: 1,
        hasMore: true,
        nextCursor: 's2',
      });
      expect(r.data).toEqual([{ id: 's2' }]);
    });
  });

  describe('abuse defenses', () => {
    it('fails closed when OTP operations have no authenticated account owner', async () => {
      prisma.verification_codes.create.mockResolvedValue({ id: 'anonymous' });

      const sendResult = await service.sendOtp('victim@school.edu');
      const verifyResult = await service.verifyOtp(
        'victim-challenge',
        '123456',
        'victim@school.edu',
      );

      expect(sendResult).toEqual({
        success: false,
        error: 'Authentication is required to request an onboarding code.',
      });
      expect(verifyResult).toEqual(sendResult);
      expect(rateLimit.check).not.toHaveBeenCalled();
      expect(prisma.verification_codes.create).not.toHaveBeenCalled();
      expect(prisma.verification_codes.findFirst).not.toHaveBeenCalled();
    });

    it('does not let one authenticated account request a code for another email', async () => {
      prisma.verification_codes.create.mockResolvedValue({ id: 'attacker' });

      const result = await service.sendOtp('victim@school.edu', {
        userId: 'attacker-user',
        email: 'attacker@school.edu',
      } as any);

      expect(result).toEqual({
        success: false,
        error: 'The email must match the authenticated account.',
      });
      expect(rateLimit.check).not.toHaveBeenCalled();
      expect(prisma.verification_codes.create).not.toHaveBeenCalled();
    });

    it('does not spend a victim challenge attempt for a different account', async () => {
      prisma.verification_codes.findFirst.mockImplementation(
        ({ where }: { where: { identifier: string } }) =>
          where.identifier === 'onboarding-otp:victim-user:victim@school.edu'
            ? {
                id: 'victim-challenge',
                code: CODE_DIGEST,
                verified: false,
                expires_at: new Date(Date.now() + 60_000),
              }
            : null,
      );

      const result = await service.verifyOtp(
        'victim-challenge',
        '000000',
        'attacker@school.edu',
        {
          userId: 'attacker-user',
          email: 'attacker@school.edu',
        } as any,
      );

      expect(result.success).toBe(false);
      expect(prisma.verification_codes.findFirst).toHaveBeenCalledWith({
        where: {
          id: 'victim-challenge',
          identifier: 'onboarding-otp:attacker-user:attacker@school.edu',
        },
      });
      expect(rateLimit.check).toHaveBeenCalledTimes(1);
      expect(rateLimit.check).toHaveBeenCalledWith(
        'otp-verify:user:attacker-user',
        50,
        900,
      );
    });

    it('caps invalid-handle abuse on the caller account before loading a challenge', async () => {
      rateLimit.check.mockResolvedValueOnce({
        allowed: false,
        current: 51,
        remaining: 0,
      });

      const result = await service.verifyOtp(
        'unknown-challenge',
        '000000',
        'attacker@school.edu',
        actorFor('attacker@school.edu', 'attacker-user'),
      );

      expect(result).toEqual({
        success: false,
        error: 'Too many attempts. Please request a new code.',
      });
      expect(prisma.verification_codes.findFirst).not.toHaveBeenCalled();
    });

    it('returns an owned cooldown challenge before consuming delivery quota', async () => {
      prisma.verification_codes.findFirst.mockResolvedValueOnce({
        id: 'existing',
        created_at: new Date(),
      });
      rateLimit.check.mockResolvedValue({
        allowed: false,
        current: 4,
        remaining: 0,
      });

      const result = await service.sendOtp('victim@school.edu', {
        userId: 'victim-user',
        email: 'victim@school.edu',
      } as any);

      expect(result).toEqual({ success: true, verificationId: 'existing' });
      expect(rateLimit.check).not.toHaveBeenCalled();
    });

    it('does not share send quota across authenticated accounts', async () => {
      // Real challenge ids are UUIDs; the custody anchor and the system
      // issuance id both require one, so a synthetic non-UUID would be refused.
      let minted = 0;
      prisma.verification_codes.create.mockImplementation(
        async ({ data }: { data: { identifier: string } }) => ({
          id: `33333333-3333-4333-8333-${String(
            data.identifier.length * 100 + ++minted,
          ).padStart(12, '0')}`,
        }),
      );

      const results = [];
      for (let index = 1; index <= 11; index += 1) {
        results.push(
          await service.sendOtp(
            `invitee-${index}@school.edu`,
            actorFor(`invitee-${index}@school.edu`, `user-${index}`),
          ),
        );
      }

      expect(results.every(({ success }) => success)).toBe(true);
      expect(rateLimit.check).toHaveBeenCalledWith(
        'otp-send:user:user-11',
        3,
        3600,
      );
      expect(rateLimit.check).not.toHaveBeenCalledWith(
        expect.stringMatching(/^otp-send:(?:ip|id):/),
        expect.anything(),
        expect.anything(),
      );
    });

    it('rejects sendOtp when the authenticated-user delivery cap is exceeded', async () => {
      rateLimit.check.mockResolvedValueOnce({
        allowed: false,
        current: 4,
        remaining: 0,
      });
      const r = await service.sendOtp(
        'parent@example.com',
        actorFor('parent@example.com', 'parent-user'),
      );
      expect(r.success).toBe(false);
      expect(rateLimit.check).toHaveBeenCalledWith(
        'otp-send:user:parent-user',
        3,
        3600,
      );
      expect(prisma.verification_codes.create).not.toHaveBeenCalled();
      expect(email.sendEmail).not.toHaveBeenCalled();
    });

    it('stores account ownership and normalizes email case in the challenge', async () => {
      prisma.verification_codes.create.mockResolvedValue({ id: CHALLENGE });

      const r = await service.sendOtp(
        'PARENT@EXAMPLE.COM',
        actorFor('parent@example.com', 'parent-user'),
      );

      expect(r.success).toBe(true);
      expect(prisma.verification_codes.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          identifier: 'onboarding-otp:parent-user:parent@example.com',
        }),
      });
    });

    it('reuses a fresh unverified code within the resend cooldown instead of sending a new one', async () => {
      prisma.verification_codes.findFirst.mockResolvedValueOnce({
        id: 'existing',
        created_at: new Date(),
      });
      const r = await service.sendOtp(
        'parent@example.com',
        actorFor('parent@example.com'),
      );
      expect(r).toEqual({ success: true, verificationId: 'existing' });
      expect(prisma.verification_codes.create).not.toHaveBeenCalled();
      expect(email.sendEmail).not.toHaveBeenCalled();
    });

    it('locks out verifyOtp once the per-verificationId attempt cap is hit', async () => {
      rateLimit.check
        .mockResolvedValueOnce({ allowed: true, current: 1, remaining: 49 })
        .mockResolvedValueOnce({ allowed: false, current: 6, remaining: 0 });
      prisma.verification_codes.findFirst.mockResolvedValue({
        id: 'v1',
        identifier: 'onboarding-otp:user-1:a@x.com',
        code: CODE_DIGEST,
        verified: false,
        expires_at: new Date(Date.now() + 60_000),
      });
      const r = await service.verifyOtp(
        'v1',
        '000000',
        'a@x.com',
        actorFor('a@x.com'),
      );
      expect(r.success).toBe(false);
      expect(rateLimit.check).toHaveBeenNthCalledWith(
        2,
        'otp-verify:user:user-1:challenge:v1',
        5,
        900,
      );
      expect(prisma.verification_codes.update).not.toHaveBeenCalled();
    });
  });
});
