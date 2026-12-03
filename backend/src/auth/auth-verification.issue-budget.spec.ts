// Feature 05 row for /auth/verification/generate, resend and verify: "budgets per account and
// purpose" (features/feature-05-auth-ceremonies.md), with FR-013's "3 issuances per account and
// purpose per 3600 s". Every code issuance for one email, from generate or resend, spends one
// durable per-identifier unit (RateLimitService). The per-address route tier stays an outer bound
// (INV-SEC-082 names verification source budgets as address-keyed).
import { AuthVerificationService } from './auth-verification.service';
import { PrismaService } from '../prisma/prisma.service';
import { RateLimitService } from '../cache/rate-limit.service';
import { EmailService } from '../communication/email/email.service';
import { SystemEmailCodeCustody } from '../communication/email/system-email/system-email-code-custody.helper';

// INV-SEC-062: codes are stored as an HMAC under ENCRYPTION_KEY.
process.env.ENCRYPTION_KEY = 'auth-verification-spec-key';

const CHALLENGE = '11111111-1111-4111-8111-111111111111';

/** Counting limiter with the real allow/refuse rule: allowed while the count is within max. */
function harness() {
  const hits = new Map<string, number>();
  const rateLimit = Object.assign(Object.create(RateLimitService.prototype), {
    check: jest.fn((key: string, max: number) => {
      const current = (hits.get(key) ?? 0) + 1;
      hits.set(key, current);
      return Promise.resolve({
        allowed: current <= max,
        current,
        remaining: Math.max(0, max - current),
      });
    }),
  });
  const prisma = Object.assign(Object.create(PrismaService.prototype), {
    verification_codes: {
      deleteMany: jest.fn().mockResolvedValue({ count: 0 }),
      create: jest.fn().mockResolvedValue({ id: CHALLENGE }),
      findFirst: jest.fn().mockResolvedValue(null),
      update: jest.fn().mockResolvedValue({ id: 'v1' }),
    },
  });
  const email = Object.assign(Object.create(EmailService.prototype), {
    sendEmail: jest.fn().mockResolvedValue({ success: true }),
  });
  const service = new AuthVerificationService(
    prisma,
    rateLimit,
    email,
    new SystemEmailCodeCustody(),
  );
  return { service, prisma, email };
}

describe('AuthVerificationService per-identifier issuance budget (feature 05, FR-013)', () => {
  it('refuses the fourth issuance for one email inside the window and sends nothing', async () => {
    const { service, prisma, email } = harness();
    for (let i = 0; i < 3; i += 1) {
      expect((await service.generate('a@b.com')).success).toBe(true);
    }
    const fourth = await service.generate('a@b.com');
    expect(fourth.success).toBe(false);
    expect(fourth.error).toBe('rate_limited');
    expect(email.sendEmail).toHaveBeenCalledTimes(3);
    expect(prisma.verification_codes.create).toHaveBeenCalledTimes(3);
  });

  it('keeps a separate issuance budget for each email', async () => {
    const { service } = harness();
    for (let i = 0; i < 3; i += 1) await service.generate('a@b.com');
    expect((await service.generate('a@b.com')).error).toBe('rate_limited');
    expect((await service.generate('c@d.com')).success).toBe(true);
  });

  it('resend spends the same per-email issuance budget as generate', async () => {
    const { service, prisma, email } = harness();
    for (let i = 0; i < 3; i += 1) await service.generate('a@b.com');
    prisma.verification_codes.findFirst.mockResolvedValue({
      id: CHALLENGE,
      created_at: new Date(0),
      expires_at: new Date(Date.now() + 600_000),
    });
    const resent = await service.resend('a@b.com', CHALLENGE);
    expect(resent.success).toBe(false);
    expect(resent.error).toBe('rate_limited');
    expect(email.sendEmail).toHaveBeenCalledTimes(3);
  });
});
