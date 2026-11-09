import { AuthVerificationService } from './auth-verification.service';
import { hashOnboardingOtpCode } from '../onboarding/onboarding-otp-code.helper';

// INV-SEC-062: codes are stored as an HMAC under ENCRYPTION_KEY.
process.env.ENCRYPTION_KEY = 'auth-verification-spec-key';

type PrismaMock = {
  verification_codes: {
    deleteMany: jest.Mock;
    create: jest.Mock;
    findFirst: jest.Mock;
    update: jest.Mock;
  };
};

describe('AuthVerificationService', () => {
  let prisma: PrismaMock;
  let rateLimit: { check: jest.Mock };
  let email: { sendEmail: jest.Mock };
  let service: AuthVerificationService;

  beforeEach(() => {
    prisma = {
      verification_codes: {
        deleteMany: jest.fn().mockResolvedValue({ count: 0 }),
        create: jest.fn().mockResolvedValue({ id: 'v1' }),
        findFirst: jest.fn().mockResolvedValue(null),
        update: jest.fn().mockResolvedValue({ id: 'v1' }),
      },
    };
    rateLimit = {
      check: jest.fn().mockResolvedValue({
        allowed: true,
        current: 1,
        remaining: 4,
      }),
    };
    email = { sendEmail: jest.fn().mockResolvedValue({ success: true }) };
    service = new AuthVerificationService(
      prisma as never,
      rateLimit as never,
      email as never,
    );
  });

  it('sends the code OUT-OF-BAND via email (never trusts the caller to have it)', async () => {
    await service.generate('a@b.com');
    expect(email.sendEmail).toHaveBeenCalledWith(
      expect.objectContaining({ to: 'a@b.com' }),
    );
    // The emailed body carries the plaintext code; the store holds only its digest.
    const created = prisma.verification_codes.create.mock.calls[0][0].data.code;
    const emailed = email.sendEmail.mock.calls[0][0].html.match(/\b(\d{6})\b/);
    expect(emailed).not.toBeNull();
    expect(created).toBe(hashOnboardingOtpCode(emailed![1]));
    expect(created).not.toBe(emailed![1]);
  });

  it('verify does NOT auto-succeed on a verified record with the wrong code', async () => {
    prisma.verification_codes.findFirst.mockResolvedValueOnce({
      id: 'v1',
      code: hashOnboardingOtpCode('123456'),
      verified: true,
      expires_at: new Date(Date.now() + 60000),
    });
    const res = await service.verify('a@b.com', '000000', 'v1');
    expect(res.success).toBe(false);
    expect(res.error).toBe('invalid_code');
  });

  it('verify is idempotent for a verified record WITH the correct code', async () => {
    prisma.verification_codes.findFirst.mockResolvedValueOnce({
      id: 'v1',
      code: hashOnboardingOtpCode('123456'),
      verified: true,
      expires_at: new Date(Date.now() + 60000),
    });
    const res = await service.verify('a@b.com', '123456', 'v1');
    expect(res.success).toBe(true);
  });

  describe('generate', () => {
    it('mints a 6-digit code keyed by the lower-cased email', async () => {
      const res = await service.generate('User@Example.com');
      expect(res.success).toBe(true);
      expect(res.code).toMatch(/^\d{6}$/);
      expect(prisma.verification_codes.deleteMany).not.toHaveBeenCalled();
      const created = prisma.verification_codes.create.mock.calls[0][0];
      expect(created.data.identifier).toBe('email-verify:user@example.com');
      expect(created.data.code).toMatch(/^[0-9a-f]{64}$/);
      expect(created.data.expires_at).toBeInstanceOf(Date);
      expect(created.select).toEqual({ id: true });
    });

    it('keeps an existing active challenge and returns a new opaque id', async () => {
      prisma.verification_codes.create.mockResolvedValue({
        id: 'attacker-challenge',
      });

      const res = await service.generate('victim@example.com');

      expect(prisma.verification_codes.deleteMany).not.toHaveBeenCalled();
      expect(res).toEqual(
        expect.objectContaining({ challengeId: 'attacker-challenge' }),
      );
    });
  });

  describe('resend', () => {
    it('rate-limits when a fresh code was minted < 60s ago', async () => {
      prisma.verification_codes.findFirst.mockResolvedValue({
        id: 'v1',
        created_at: new Date(Date.now() - 5000),
      });
      const res = await service.resend('a@b.com', 'v1');
      expect(res.success).toBe(false);
      expect(res.error).toBe('rate_limited');
      expect(res.retry_after_seconds).toBeGreaterThan(0);
      expect(res.retry_after_seconds).toBeLessThanOrEqual(60);
      expect(prisma.verification_codes.create).not.toHaveBeenCalled();
    });

    it('rejects resend when the opaque challenge does not exist', async () => {
      const res = await service.resend('a@b.com', 'missing');
      expect(res.success).toBe(false);
      expect(res.error).toBe('invalid_challenge');
      expect(prisma.verification_codes.create).not.toHaveBeenCalled();
    });

    it('mints when the last code is older than the cooldown', async () => {
      prisma.verification_codes.findFirst.mockResolvedValue({
        id: 'v1',
        created_at: new Date(Date.now() - 120000),
      });
      const res = await service.resend('a@b.com', 'v1');
      expect(res.success).toBe(true);
      expect(res.challengeId).toBe('v1');
      expect(prisma.verification_codes.create).toHaveBeenCalled();
    });

    it('mints when the recent row has no created_at timestamp', async () => {
      prisma.verification_codes.findFirst.mockResolvedValue({
        id: 'v1',
        created_at: null,
      });
      const res = await service.resend('a@b.com', 'v1');
      expect(res.success).toBe(true);
      expect(prisma.verification_codes.create).toHaveBeenCalled();
    });
  });

  describe('verify', () => {
    const future = () => new Date(Date.now() + 60000);
    const past = () => new Date(Date.now() - 60000);

    it('returns invalid_code when no challenge exists', async () => {
      const res = await service.verify('a@b.com', '123456', 'v1');
      expect(res.success).toBe(false);
      expect(res.error).toBe('invalid_code');
    });

    it('is idempotent when the challenge is already verified', async () => {
      prisma.verification_codes.findFirst.mockResolvedValue({
        id: 'v1',
        code: hashOnboardingOtpCode('123456'),
        expires_at: future(),
        verified: true,
      });
      const res = await service.verify('a@b.com', '123456', 'v1');
      expect(res.success).toBe(true);
      expect(prisma.verification_codes.update).not.toHaveBeenCalled();
    });

    it('returns code_expired when the challenge has lapsed', async () => {
      prisma.verification_codes.findFirst.mockResolvedValue({
        id: 'v1',
        code: hashOnboardingOtpCode('123456'),
        expires_at: past(),
        verified: false,
      });
      const res = await service.verify('a@b.com', '123456', 'v1');
      expect(res.success).toBe(false);
      expect(res.error).toBe('code_expired');
    });

    it('returns max_attempts_exceeded when the lockout trips', async () => {
      prisma.verification_codes.findFirst.mockResolvedValue({
        id: 'v1',
        code: hashOnboardingOtpCode('123456'),
        expires_at: future(),
        verified: false,
      });
      rateLimit.check.mockResolvedValue({
        allowed: false,
        current: 6,
        remaining: 0,
      });
      const res = await service.verify('a@b.com', '000000', 'v1');
      expect(res.success).toBe(false);
      expect(res.error).toBe('max_attempts_exceeded');
      expect(res.attempts_remaining).toBe(0);
    });

    it('returns invalid_code with attempts_remaining on a wrong code', async () => {
      prisma.verification_codes.findFirst.mockResolvedValue({
        id: 'v1',
        code: hashOnboardingOtpCode('123456'),
        expires_at: future(),
        verified: false,
      });
      const res = await service.verify('a@b.com', '999999', 'v1');
      expect(res.success).toBe(false);
      expect(res.error).toBe('invalid_code');
      expect(res.attempts_remaining).toBe(4);
      expect(prisma.verification_codes.update).not.toHaveBeenCalled();
    });

    it('marks the challenge verified on a correct code', async () => {
      prisma.verification_codes.findFirst.mockResolvedValue({
        id: 'v1',
        code: hashOnboardingOtpCode('123456'),
        expires_at: future(),
        verified: false,
      });
      const res = await service.verify('a@b.com', '123456', 'v1');
      expect(res.success).toBe(true);
      expect(prisma.verification_codes.update).toHaveBeenCalledWith({
        where: { id: 'v1' },
        data: { verified: true },
      });
    });

    it('scopes lookup and attempt lockout to the opaque challenge id', async () => {
      prisma.verification_codes.findFirst.mockResolvedValue({
        id: 'victim-challenge',
        code: hashOnboardingOtpCode('123456'),
        expires_at: future(),
        verified: false,
      });

      await service.verify('victim@example.com', '000000', 'victim-challenge');

      expect(prisma.verification_codes.findFirst).toHaveBeenCalledWith({
        where: {
          id: 'victim-challenge',
          identifier: 'email-verify:victim@example.com',
        },
      });
      expect(rateLimit.check).toHaveBeenCalledWith(
        'email-verify-attempt:victim-challenge',
        5,
        600,
      );
    });
  });
});
