import { Test, TestingModule } from '@nestjs/testing';
import { OnboardingOtpService } from './onboarding-otp.service';
import { PrismaService } from '../prisma/prisma.service';
import { EmailService } from '../communication/email/email.service';
import { RateLimitService } from '../cache/rate-limit.service';

/**
 * Convergence repros (onboarding) for the OTP service. Each test fails on the current code.
 *
 * J  expiry race at the consume write (cycle 1 :163, cycle 1 low; detector said low, category auth-session = high).
 *    INV-CONC-023: the consume predicate MUST recheck unused and unexpired state.
 * M  plaintext one-time code (cycle 2 :86). Clause: NEW-CLAUSE (no spec clause covers OTP storage).
 * K  capped onboarding-state history (cycle 1 :183). INV-TRUTH-004, low, general.
 */

type Row = Record<string, unknown>;
type Where = Record<string, unknown>;

/** Evaluates the Prisma `where` keys used on verification_codes and onboarding_state. */
function rowMatches(row: Row, where: Where): boolean {
  return Object.entries(where).every(([key, expected]) => {
    if (expected && typeof expected === 'object' && !(expected instanceof Date)) {
      const op = expected as Record<string, unknown>;
      if ('gt' in op) return (row[key] as Date) > (op.gt as Date);
      if ('in' in op) return (op.in as unknown[]).includes(row[key]);
    }
    return row[key] === expected;
  });
}

const EMAIL = 'a@x.com';
const actor = { userId: 'user-1', email: EMAIL };

describe('OnboardingOtpService (convergence repros)', () => {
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
    onboarding_state: {
      findFirst: jest.fn(),
      findMany: jest.fn(),
      count: jest.fn(),
    },
  };
  const email = { sendEmail: jest.fn().mockResolvedValue({ success: true }) };
  const rateLimit = {
    check: jest.fn().mockResolvedValue({ allowed: true, current: 1, remaining: 9 }),
  };

  beforeEach(async () => {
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

  afterEach(() => {
    jest.useRealTimers();
    jest.clearAllMocks();
  });

  describe('J: consume predicate', () => {
    it('does not consume a code that expired between the expiry read and the consume write', async () => {
      const t0 = new Date('2026-11-08T12:00:00Z');
      jest.useFakeTimers({ now: t0 });
      store = {
        id: 'v-1',
        // Storage key used by resolveOnboardingOtpOwnership (onboarding-otp-ownership.helper.ts).
        identifier: `onboarding-otp:${actor.userId}:${EMAIL}`,
        code: '123456',
        verified: false,
        expires_at: new Date(t0.getTime() + 15 * 60_000),
      };
      verificationCodes.findFirst.mockImplementation(
        async ({ where }: { where: Where }) =>
          rowMatches(store, where) ? { ...store } : null,
      );
      // Honour the write predicate exactly as Prisma would.
      const applyUpdate = (where: Where, data: Row): number => {
        if (!rowMatches(store, where)) return 0;
        Object.assign(store, data);
        return 1;
      };
      verificationCodes.update.mockImplementation(
        async ({ where, data }: { where: Where; data: Row }) => {
          if (applyUpdate(where, data) === 0) {
            throw new Error('P2025: record not found');
          }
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
        .verifyOtp('v-1', '123456', EMAIL, actor)
        .catch(() => ({ success: false as const, error: 'threw' }));

      // Guard against a vacuous pass: the challenge must have been located, so the
      // expiry race at the consume write is what is being exercised.
      expect(result.error).not.toBe('Invalid verification ID');
      expect(store.verified).toBe(false);
      expect(result.success).toBe(false);
    });
  });

  describe('M: one-time code storage', () => {
    it('does not store the emailed one-time code in plaintext', async () => {
      verificationCodes.create.mockImplementation(
        async ({ data }: { data: Row }) => ({ id: 'v-1', ...data }),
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

  describe('K: capped onboarding-state history', () => {
    it('does not return a bare array for a user with more than 100 onboarding-state rows', async () => {
      const rows: Row[] = Array.from({ length: 101 }, (_, i) => ({
        id: `s-${i}`,
        user_id: 'user-1',
        created_at: new Date(Date.UTC(2026, 0, 1) + i * 1000),
      }));
      prisma.onboarding_state.findMany.mockImplementation(
        async ({ where, take }: { where: Where; take?: number }) => {
          const matched = rows
            .filter((row) => rowMatches(row, where))
            .sort(
              (a, b) =>
                (b.created_at as Date).getTime() -
                (a.created_at as Date).getTime(),
            );
          return take === undefined ? matched : matched.slice(0, take);
        },
      );

      const result = await service.getOnboardingState('user-1');

      expect(Array.isArray(result)).toBe(false);
    });
  });
});
