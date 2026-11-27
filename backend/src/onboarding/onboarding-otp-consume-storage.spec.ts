import { Test, TestingModule } from '@nestjs/testing';
import { Prisma } from '@prisma/client';
import { SystemEmailCodeCustody } from '../communication/email/system-email/system-email-code-custody.helper';
import { OnboardingOtpService } from './onboarding-otp.service';
import { PrismaService } from '../prisma/prisma.service';
import { EmailService } from '../communication/email/email.service';
import { RateLimitService } from '../cache/rate-limit.service';
import { hashOnboardingOtpCode } from './onboarding-otp-code.helper';

/**
 * Regression specs for the onboarding OTP service (onboarding batch a).
 *
 * J  consume predicate rechecks unused and unexpired state: INV-CONC-023, high.
 * M  the one-time code is stored only as a keyed digest: INV-SEC-062, high.
 * The positive controls pin the allowed paths the tightening must keep.
 */

type Row = Record<string, unknown>;
type Where = Record<string, unknown>;

// INV-SEC-062: codes are HMACed under ENCRYPTION_KEY.
process.env.ENCRYPTION_KEY = 'onboarding-otp-regression-key';

/** Evaluates the Prisma `where` keys used on verification_codes and onboarding_state. */
function rowMatches(row: Row, where: Where): boolean {
  return Object.entries(where).every(([key, expected]) => {
    if (
      expected &&
      typeof expected === 'object' &&
      !(expected instanceof Date)
    ) {
      const op = expected as Record<string, unknown>;
      if ('gt' in op) return (row[key] as Date) > (op.gt as Date);
      if ('in' in op) return (op.in as unknown[]).includes(row[key]);
    }
    return row[key] === expected;
  });
}

const EMAIL = 'a@x.com';
/** The custody/issuance anchor of one challenge; real ids are UUIDs. */
const CHALLENGE = '11111111-1111-4111-8111-111111111111';
const CHALLENGE_B = '22222222-2222-4222-8222-222222222222';
const actor = { userId: 'user-1', email: EMAIL };

describe('OnboardingOtpService (regression)', () => {
  let service: OnboardingOtpService;
  let store: Row;

  const verificationCodes = {
    create: jest.fn(),
    delete: jest.fn(),
    findFirst: jest.fn(),
    update: jest.fn(),
  };
  const prisma = {
    verification_codes: verificationCodes,
    onboarding_state: { findFirst: jest.fn(), findMany: jest.fn() },
  };
  const email = { sendEmail: jest.fn() };
  const rateLimit = { check: jest.fn() };

  beforeEach(async () => {
    // Reset implementations too: a test that advances the clock must not leak into the next.
    for (const fn of [
      verificationCodes.create,
      verificationCodes.delete,
      verificationCodes.findFirst,
      verificationCodes.update,
      email.sendEmail,
      rateLimit.check,
    ]) {
      fn.mockReset();
    }
    email.sendEmail.mockResolvedValue({ success: true });
    rateLimit.check.mockResolvedValue({
      allowed: true,
      current: 1,
      remaining: 9,
    });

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
  });

  afterEach(() => {
    jest.useRealTimers();
    jest.clearAllMocks();
  });

  describe('J: consume predicate (INV-CONC-023)', () => {
    it('does not consume a code that expired between the expiry read and the consume write', async () => {
      const t0 = new Date('2026-11-08T12:00:00Z');
      jest.useFakeTimers({ now: t0 });
      store = {
        id: CHALLENGE,
        // Storage key used by resolveOnboardingOtpOwnership (onboarding-otp-ownership.helper.ts).
        identifier: `onboarding-otp:${actor.userId}:${EMAIL}`,
        code: hashOnboardingOtpCode('123456'),
        verified: false,
        expires_at: new Date(t0.getTime() + 15 * 60_000),
      };
      verificationCodes.findFirst.mockImplementation(
        async ({ where }: { where: Where }) =>
          rowMatches(store, where) ? { ...store } : null,
      );
      // Honour the write predicate exactly as Prisma would; a miss is P2025.
      verificationCodes.update.mockImplementation(
        async ({ where, data }: { where: Where; data: Row }) => {
          if (!rowMatches(store, where)) {
            throw new Prisma.PrismaClientKnownRequestError('Record not found', {
              code: 'P2025',
              clientVersion: 'test',
            });
          }
          Object.assign(store, data);
          return { ...store };
        },
      );
      // The attempt limiter runs after the expiry check. Advance the clock past
      // expiry at that point, so the write is the first step to observe it.
      rateLimit.check.mockImplementation(async (key: string) => {
        if (key.includes(':challenge:')) {
          jest.setSystemTime(new Date(t0.getTime() + 16 * 60_000));
        }
        return { allowed: true, current: 1, remaining: 4 };
      });

      const result = await service
        .verifyOtp(CHALLENGE, '123456', EMAIL, actor)
        .catch(() => ({ success: false as const, error: 'threw' }));

      // Guard against a vacuous pass: the challenge must have been located, so the
      // expiry race at the consume write is what is being exercised.
      expect(result.error).not.toBe('Invalid verification ID');
      expect(verificationCodes.update).toHaveBeenCalledWith({
        where: {
          id: CHALLENGE,
          verified: false,
          expires_at: { gt: expect.any(Date) },
        },
        data: { verified: true },
      });
      expect(store.verified).toBe(false);
      expect(result.success).toBe(false);
    });
  });

  describe('M: one-time code storage (INV-SEC-062)', () => {
    it('does not store the emailed one-time code in plaintext', async () => {
      verificationCodes.create.mockImplementation(
        async ({ data }: { data: Row }) => ({ id: CHALLENGE, ...data }),
      );

      await service.sendOtp(EMAIL, actor);

      const html = (email.sendEmail.mock.calls[0][0] as { html: string }).html;
      const emailedCode = /<strong>(\d{6})<\/strong>/.exec(html)?.[1];
      expect(emailedCode).toBeDefined();
      const storedCode = (
        verificationCodes.create.mock.calls[0][0] as { data: { code: string } }
      ).data.code;
      expect(storedCode).not.toBe(emailedCode);
    });
  });

  describe('positive controls (allowed paths keep working)', () => {
    it('verifies a correct, unexpired code and marks it verified exactly once', async () => {
      const t0 = new Date('2026-11-08T12:00:00Z');
      jest.useFakeTimers({ now: t0 });
      verificationCodes.create.mockImplementation(
        async ({ data }: { data: Row }) => ({ id: CHALLENGE_B, ...data }),
      );
      await service.sendOtp(EMAIL, actor);
      const html = (email.sendEmail.mock.calls[0][0] as { html: string }).html;
      const emailedCode = /<strong>(\d{6})<\/strong>/.exec(html)?.[1] ?? '';
      const created = (
        verificationCodes.create.mock.calls[0][0] as { data: Row }
      ).data;
      store = { id: CHALLENGE_B, ...created, verified: false };
      verificationCodes.findFirst.mockImplementation(
        async ({ where }: { where: Where }) =>
          rowMatches(store, where) ? { ...store } : null,
      );
      verificationCodes.update.mockImplementation(
        async ({ where, data }: { where: Where; data: Row }) => {
          if (!rowMatches(store, where)) throw new Error('not found');
          Object.assign(store, data);
          return { ...store };
        },
      );

      const result = await service.verifyOtp(
        CHALLENGE_B,
        emailedCode,
        EMAIL,
        actor,
      );

      expect(result).toEqual({ success: true });
      expect(store.verified).toBe(true);
      expect(verificationCodes.update).toHaveBeenCalledTimes(1);
    });
  });
});
