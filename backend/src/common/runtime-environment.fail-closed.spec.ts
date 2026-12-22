import { ForbiddenException } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { validateAppEnv } from '../app-env-validation';
import { AuthDevController } from '../auth/auth-dev.controller';
import { EmailSenderService } from '../communication/email/email-sender.service';
import type { PrismaService } from '../prisma/prisma.service';
import { isReleaseRestrictedRuntime } from './guards/release-admission.guard';
import { isExplicitDevelopmentOrTest } from './runtime-environment';

// Explicit synthetic deployment settings: none is compiled in (INV-TRUTH-247).
process.env.MAIL_FROM = 'sender@example.test';

/**
 * INV-SEC-057 reproduction: a deployment that forgets NODE_ENV must behave as
 * production. The boot path is the real one: validateAppEnv, then the
 * @nestjs/config write-back of validated values into process.env.
 */
const BASE: Record<string, string> = {
  DATABASE_URL: 'placeholder',
  SUPABASE_URL: 'https://placeholder.invalid',
  EVENT_FEED_CURSOR_SECRET: 'placeholder',
  SUPABASE_SERVICE_ROLE_KEY: 'placeholder',
  ENCRYPTION_KEY: 'placeholder',
  FRONTEND_URL: 'https://placeholder.invalid',
};

const configWriteBack = ConfigModule as unknown as {
  assignVariablesToProcess(config: Record<string, unknown>): void;
};

describe('an unset NODE_ENV fails closed (INV-SEC-057)', () => {
  const original = { ...process.env };

  beforeEach(() => {
    delete process.env.NODE_ENV;
    delete process.env.RESEND_API_KEY;
    // The real boot sequence: ConfigModule.forRoot({ validate: validateAppEnv }).
    configWriteBack.assignVariablesToProcess(validateAppEnv({ ...BASE }));
  });

  afterEach(() => {
    process.env = { ...original };
  });

  it('boot leaves NODE_ENV unset instead of writing back development', () => {
    expect(process.env.NODE_ENV).toBeUndefined();
  });

  it('refuses the dev self-assign-role route and writes no role', async () => {
    const prisma = {
      $queryRaw: jest.fn().mockResolvedValue([]),
      $executeRaw: jest.fn().mockResolvedValue(1),
    };
    const controller = new AuthDevController(
      prisma as unknown as PrismaService,
    );
    await expect(
      controller.devAssignRole(
        { user: { sub: 'user-1', tenant_id: 'tenant-1' } } as never,
        { role: 'admin' } as never,
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(prisma.$executeRaw).not.toHaveBeenCalled();
  });

  it('does not echo the email verification code in the public response', async () => {
    jest.resetModules();
    jest.doMock('../auth/auth-verification-challenge.helper', () => ({
      emailVerificationIdentifier: (email: string) => `email-verify:${email}`,
      // INV-SEC-093: the per-email issuance budget admits this issuance.
      spendVerificationIssue: jest.fn().mockResolvedValue(true),
      mintVerificationChallenge: jest.fn().mockResolvedValue({
        code: '424242',
        challengeId: '11111111-1111-4111-8111-111111111111',
      }),
      // FR-015 factor admission: delivery admitted, so a code is minted and
      // the response is what is under test.
      verificationDeliveryDenied: jest.fn().mockResolvedValue(false),
    }));
    // ECHO_CODE is fixed when the delivery helper loads, so load it under the
    // unset env; the send itself is stubbed at the email facade.
    const { AuthVerificationService } = jest.requireActual<
      typeof import('../auth/auth-verification.service')
    >('../auth/auth-verification.service');
    const { SystemEmailCodeCustody } = jest.requireActual<
      typeof import('../communication/email/system-email/system-email-code-custody.helper')
    >('../communication/email/system-email/system-email-code-custody.helper');
    const service = new AuthVerificationService(
      {} as never,
      {} as never,
      { sendEmail: jest.fn(async () => ({ success: true })) } as never,
      new SystemEmailCodeCustody(),
    );
    const result = await service.generate('someone@example.invalid');
    expect(result).not.toHaveProperty('code');
    expect(JSON.stringify(result)).not.toContain('424242');
    jest.dontMock('../auth/auth-verification-challenge.helper');
  });

  it('reports a missing email provider as non-delivery, never a simulated send', async () => {
    const sender = new EmailSenderService({} as PrismaService);
    await expect(
      sender.sendEmail({
        to: 'someone@example.invalid',
        subject: 's',
        html: '<p>x</p>',
      } as never),
    ).resolves.toEqual({ success: false, error: 'EMAIL_NOT_CONFIGURED' });
  });

  it('treats the runtime as release-restricted (no Swagger, no dev surfaces)', () => {
    expect(isReleaseRestrictedRuntime(process.env)).toBe(true);
  });
});

// An unset NODE_ENV is proven above through the real boot path (an explicit
// `undefined` argument would take the default parameter instead).
describe('isExplicitDevelopmentOrTest', () => {
  it.each(['development', 'test'])('enables dev behaviour only for %s', (v) => {
    expect(isExplicitDevelopmentOrTest(v)).toBe(true);
  });

  it.each(['', 'production', 'staging', 'Development', ' development', 'TEST'])(
    'treats %p as production',
    (v) => {
      expect(isExplicitDevelopmentOrTest(v)).toBe(false);
    },
  );
});
