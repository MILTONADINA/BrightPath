import { GoneException } from '@nestjs/common';
import {
  THROTTLER_LIMIT,
  THROTTLER_TTL,
} from '@nestjs/throttler/dist/throttler.constants';
import { AuthUsernameController } from './auth-username.controller';
import { AuthVerificationController } from './auth-verification.controller';
import { AuthVerificationService } from './auth-verification.service';
import { PrismaService } from '../prisma/prisma.service';
import { RateLimitService } from '../cache/rate-limit.service';
import { EmailService } from '../communication/email/email.service';
import { SystemEmailCodeCustody } from '../communication/email/system-email/system-email-code-custody.helper';

/** SEC-ERR-AC-002 / INV-SEC-082: no identity-dependent work on these refusals. */
describe('G2.5 controller/service anonymous refusal boundaries', () => {
  it.each<{ handler: object; tier: string; limit: number }>([
    {
      handler: AuthUsernameController.prototype.resolveUsername,
      tier: 'long',
      limit: 3,
    },
    {
      handler: AuthUsernameController.prototype.lookupEmailByUsername,
      tier: 'long',
      limit: 3,
    },
    {
      handler: AuthVerificationController.prototype.generate,
      tier: 'short',
      limit: 3,
    },
    {
      handler: AuthVerificationController.prototype.resend,
      tier: 'short',
      limit: 3,
    },
    {
      handler: AuthVerificationController.prototype.verify,
      tier: 'short',
      limit: 10,
    },
  ])(
    'pins the identity refusal throttle for $tier/$limit',
    ({ handler, tier, limit }) => {
      expect(Reflect.getMetadata(THROTTLER_LIMIT + tier, handler)).toBe(limit);
      expect(Reflect.getMetadata(THROTTLER_TTL + tier, handler)).toBe(60000);
    },
  );

  function dependencies() {
    const calls: string[] = [];
    const prisma: PrismaService = new Proxy(
      Object.create(PrismaService.prototype),
      {
        get: (_target, model) => {
          if (model === 'verification_codes') {
            return {
              findFirst: jest.fn(async () => {
                calls.push('verification_codes.findFirst');
                return null;
              }),
            };
          }
          calls.push(String(model));
          throw new Error(`Unexpected database access: ${String(model)}`);
        },
      },
    );
    return { prisma, calls };
  }

  it.each(['known-person', 'unknown-person'])(
    'disabled username resolution refuses %s without any database access',
    async (username) => {
      const { prisma, calls } = dependencies();
      const controller = new AuthUsernameController(prisma);
      await expect(controller.resolveUsername(username)).rejects.toEqual(
        new GoneException(
          'Public username-to-email resolution is disabled; sign in with email',
        ),
      );
      await expect(
        controller.lookupEmailByUsername({
          username,
          tenantId: 'chosen-tenant',
        }),
      ).rejects.toEqual(
        new GoneException(
          'Public username-to-email resolution is disabled; sign in with email',
        ),
      );
      expect(calls).toEqual([]);
    },
  );

  it.each(['known@example.org', 'unknown@example.org'])(
    'wrong challenge for %s reads only the exact pre-tenant challenge and never writes',
    async (email) => {
      const { prisma, calls } = dependencies();
      const rateLimit: RateLimitService = Object.create(
        RateLimitService.prototype,
      );
      const budgets: string[] = [];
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
      await expect(
        controller.verify({
          email,
          code: '123456',
          challengeId: 'wrong-token',
        }),
      ).resolves.toEqual({
        success: false,
        error: 'invalid_code',
        message: 'Invalid verification code',
        attempts_remaining: 4,
      });
      // The address named by an unmatched guess keeps its own budget.
      expect(budgets).toEqual(['email-verify-attempt:wrong-token']);
      await expect(
        controller.resend({ email, challengeId: 'wrong-token' }),
      ).resolves.toEqual({
        success: false,
        error: 'invalid_challenge',
        message: 'Invalid or expired verification challenge',
      });
      expect(calls).toEqual([
        'verification_codes.findFirst',
        'verification_codes.findFirst',
      ]);
    },
  );
});
