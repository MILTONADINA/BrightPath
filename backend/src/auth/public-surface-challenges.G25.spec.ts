import { AuthVerificationController } from './auth-verification.controller';
import { AuthVerificationService } from './auth-verification.service';
import { emailVerificationIdentifier } from './auth-verification-challenge.helper';
import { PrismaService } from '../prisma/prisma.service';
import { RateLimitService } from '../cache/rate-limit.service';
import { EmailService } from '../communication/email/email.service';
import { SystemEmailCodeCustody } from '../communication/email/system-email/system-email-code-custody.helper';
import { hashOnboardingOtpCode } from '../onboarding/onboarding-otp-code.helper';

describe('G2.5 verification challenges cannot write tenant rows on refusal', () => {
  beforeAll(() => {
    process.env.ENCRYPTION_KEY = 'g25-synthetic-otp-root-not-a-provider-secret';
  });
  afterAll(() => {
    delete process.env.ENCRYPTION_KEY;
  });

  const email = 'known@example.org';
  const challengeId = '11111111-1111-4111-8111-111111111111';

  function boundary(expired: boolean) {
    const reads: unknown[] = [];
    const writes: string[] = [];
    const budgets: string[] = [];
    const record = {
      id: challengeId,
      identifier: emailVerificationIdentifier(email),
      code: hashOnboardingOtpCode('654321'),
      verified: false,
      expires_at: new Date(expired ? '2000-01-01' : '2099-01-01'),
      created_at: new Date('2000-01-01'),
    };
    const prisma: PrismaService = new Proxy(
      Object.create(PrismaService.prototype),
      {
        get: (_target, model) => {
          if (model === 'verification_codes') {
            return {
              findFirst: async (args: {
                where: {
                  id?: string;
                  identifier: string;
                  expires_at?: { gt: Date };
                };
              }) => {
                reads.push(args);
                const where = args.where;
                return where.id === record.id &&
                  where.identifier === record.identifier &&
                  (!where.expires_at || record.expires_at > where.expires_at.gt)
                  ? record
                  : null;
              },
              update: async () => {
                writes.push('verification_codes.update');
                throw new Error('Unexpected challenge write');
              },
            };
          }
          writes.push(String(model));
          throw new Error(`Unexpected tenant model access: ${String(model)}`);
        },
      },
    );
    const rateLimit: RateLimitService = Object.create(
      RateLimitService.prototype,
    );
    jest.spyOn(rateLimit, 'check').mockImplementation(async (key) => {
      budgets.push(key);
      return { allowed: true, remaining: 4, current: 1 };
    });
    const controller = new AuthVerificationController(
      new AuthVerificationService(
        prisma,
        rateLimit,
        Object.create(EmailService.prototype),
        Object.create(SystemEmailCodeCustody.prototype),
      ),
    );
    return { controller, reads, writes, budgets };
  }

  it.each([
    { label: 'anonymous missing handle', mailbox: email, token: '' },
    { label: 'wrong handle', mailbox: email, token: 'wrong' },
    {
      label: 'foreign handle',
      mailbox: 'foreign@example.org',
      token: challengeId,
    },
    {
      label: 'unknown identifier',
      mailbox: 'unknown@example.org',
      token: challengeId,
    },
    {
      label:
        'SEC-091 sibling subaddress cannot own the plain-address challenge',
      mailbox: 'known+1@example.org',
      token: challengeId,
    },
  ])(
    '$label returns the same generic refusal without writes',
    async ({ mailbox, token }) => {
      const { controller, reads, writes, budgets } = boundary(false);
      await expect(
        controller.verify({
          email: mailbox,
          code: '123456',
          challengeId: token,
        }),
      ).resolves.toEqual({
        success: false,
        error: 'invalid_code',
        message: 'Invalid verification code',
        attempts_remaining: 4,
      });
      await expect(
        controller.resend({ email: mailbox, challengeId: token }),
      ).resolves.toEqual({
        success: false,
        error: 'invalid_challenge',
        message: 'Invalid or expired verification challenge',
      });
      expect(reads).toHaveLength(2);
      expect(writes).toEqual([]);
      // Only the submitted handle's own budget is spent: an unmatched guess
      // must never spend the budget of the address it names.
      expect(budgets).toEqual([`email-verify-attempt:${token}`]);
    },
  );

  it('a wrong code for a real challenge spends both budgets and writes nothing', async () => {
    const { controller, writes, budgets } = boundary(false);
    await expect(
      controller.verify({ email, code: '123456', challengeId }),
    ).resolves.toEqual({
      success: false,
      error: 'invalid_code',
      message: 'Invalid verification code',
      attempts_remaining: 4,
    });
    expect(budgets).toEqual([
      `email-verify-attempt:${challengeId}`,
      `email-verify-attempt-identifier:${emailVerificationIdentifier(email)}`,
    ]);
    expect(writes).toEqual([]);
  });

  it('an expired challenge refuses verify and resend without writes', async () => {
    const { controller, writes, budgets } = boundary(true);
    await expect(
      controller.verify({ email, code: '654321', challengeId }),
    ).resolves.toEqual({
      success: false,
      error: 'code_expired',
      message: 'This code has expired. Please request a new one.',
    });
    await expect(controller.resend({ email, challengeId })).resolves.toEqual({
      success: false,
      error: 'invalid_challenge',
      message: 'Invalid or expired verification challenge',
    });
    expect(budgets).toHaveLength(2);
    expect(writes).toEqual([]);
  });

  it('SEC-ERR-AC-002: a wrong code must not reveal whether the email matches the challenge', async () => {
    const known = boundary(false);
    const unknown = boundary(false);
    const knownResponse = await known.controller.verify({
      email,
      code: '123456',
      challengeId,
    });
    const unknownResponse = await unknown.controller.verify({
      email: 'unknown@example.org',
      code: '123456',
      challengeId,
    });
    expect(known.writes).toEqual([]);
    expect(unknown.writes).toEqual([]);
    expect(knownResponse).toEqual(unknownResponse);
  });
});
