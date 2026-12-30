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
function harness(accountExists = false) {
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
    public_users: {
      findMany: jest
        .fn()
        .mockResolvedValue(accountExists ? [{ id: 'user-1' }] : []),
    },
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
  return { service, prisma, email, rateLimit };
}

describe('AuthVerificationService per-identifier issuance budget (feature 05, FR-013)', () => {
  it('admits four distinct leading-plus mailboxes independently for issuance', async () => {
    const { service } = harness();
    const addresses = [
      '+alice@school.test',
      '+bob@school.test',
      '+carol@school.test',
      '+dave@school.test',
    ];
    for (let attempt = 0; attempt < 3; attempt += 1) {
      const admitted: boolean[] = [];
      for (const address of addresses) {
        admitted.push((await service.generate(address)).success);
      }
      expect(admitted).toEqual([true, true, true, true]);
    }
    for (const address of addresses) {
      expect(await service.generate(address)).toMatchObject({
        success: false,
        error: 'rate_limited',
      });
    }
  });

  it('shares the issuance budget between spellings of the same leading-plus mailbox', async () => {
    const { service } = harness();
    const admitted: boolean[] = [];
    for (const address of [
      '+Alice@School.Test',
      '+alice@school.test',
      '＋ＡＬＩＣＥ＠ＳＣＨＯＯＬ．ＴＥＳＴ',
      '+ALICE@SCHOOL.TEST',
    ]) {
      admitted.push((await service.generate(address)).success);
    }
    expect(admitted).toEqual([true, true, true, false]);
  });

  it('SEC-091 keeps existing and unknown mailbox response shapes and refusals indistinguishable without an account lookup', async () => {
    const live = harness(true);
    const ghost = harness(false);
    for (const address of ['a+1@x.test', 'a+2@x.test', 'A+3@X.TEST']) {
      const accepted = await live.service.generate(address);
      const unknown = await ghost.service.generate(address);
      expect(accepted).toMatchObject({ success: true });
      expect(Object.keys(accepted)).toEqual(Object.keys(unknown));
      expect(accepted.message).toEqual(unknown.message);
      expect(accepted.success).toEqual(unknown.success);
      expect(accepted.challengeId).toEqual(unknown.challengeId);
    }
    const refusal = await live.service.generate('a@x.test');
    expect(refusal).toEqual(await ghost.service.generate('a@x.test'));
    expect(refusal).toMatchObject({ success: false, error: 'rate_limited' });
    expect(live.prisma.public_users.findMany).not.toHaveBeenCalled();
    expect(ghost.prisma.public_users.findMany).not.toHaveBeenCalled();
  });

  it('SEC-091 refuses the fourth plus-tag variant exactly like a plain fourth request', async () => {
    const tagged = harness();
    const plain = harness();
    for (const address of ['a+1@x.test', 'a+2@x.test', 'A+3@X.TEST']) {
      expect((await tagged.service.generate(address)).success).toBe(true);
      await plain.service.generate('a@x.test');
    }
    const fourth = await tagged.service.generate('a@x.test');
    expect(fourth).toEqual(await plain.service.generate('a@x.test'));
    expect(fourth).toMatchObject({ success: false, error: 'rate_limited' });
    expect(tagged.email.sendEmail).toHaveBeenCalledTimes(3);
    expect(tagged.prisma.verification_codes.create).toHaveBeenCalledTimes(3);
    expect((await tagged.service.generate('b+1@x.test')).success).toBe(true);
    expect((await tagged.service.generate('a+1@y.test')).success).toBe(true);
    expect(tagged.rateLimit.check).toHaveBeenCalledWith(
      'email-verify-issue-identifier:email-verify:a@x.test',
      3,
      3600,
    );
  });

  it('SEC-091 shares the tag budget with resend without rewriting delivery or challenge ownership', async () => {
    const t = harness();
    await t.service.generate('a+1@x.test');
    await t.service.generate('a+2@x.test');
    t.prisma.verification_codes.findFirst.mockResolvedValue({
      id: CHALLENGE,
      created_at: new Date(0),
      expires_at: new Date(Date.now() + 600_000),
    });
    expect((await t.service.resend('A+3@X.TEST', CHALLENGE)).success).toBe(
      true,
    );
    expect(await t.service.generate('a@x.test')).toMatchObject({
      success: false,
      error: 'rate_limited',
    });
    for (const address of ['a+1@x.test', 'a+2@x.test', 'a+3@x.test']) {
      expect(t.email.sendEmail).toHaveBeenCalledWith(
        expect.objectContaining({ to: address }),
        expect.objectContaining({ purpose: 'SIGNUP_VERIFICATION_CODE' }),
      );
      expect(t.prisma.verification_codes.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          identifier: `email-verify:${address}`,
        }),
        select: { id: true },
      });
    }
    expect(t.email.sendEmail).toHaveBeenCalledTimes(3);
  });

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
