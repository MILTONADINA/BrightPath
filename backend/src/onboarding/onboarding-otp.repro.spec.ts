import { Test, TestingModule } from '@nestjs/testing';
import { OnboardingOtpService } from './onboarding-otp.service';
import { PrismaService } from '../prisma/prisma.service';
import { EmailService } from '../communication/email/email.service';
import { RateLimitService } from '../cache/rate-limit.service';

/**
 * Convergence repros (onboarding) for the OTP service. Each test fails on the current code.
 *
 * K  capped onboarding-state history (cycle 1 :183). INV-TRUTH-004, low, general.
 * J and M moved to onboarding-otp-consume-storage.spec.ts.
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

describe('OnboardingOtpService (convergence repros)', () => {
  let service: OnboardingOtpService;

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
