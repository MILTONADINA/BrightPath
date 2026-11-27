import { AuthVerificationService } from './auth-verification.service';
import { hashOnboardingOtpCode } from '../onboarding/onboarding-otp-code.helper';
import { SystemEmailCodeCustody } from '../communication/email/system-email/system-email-code-custody.helper';

/**
 * Regression spec for auth-F1 (ledger, high/auth-session): the pre-tenant email
 * verification code was persisted and compared in PLAINTEXT. INV-SEC-062 requires
 * only the keyed digest to be stored and digests to be compared.
 *
 * Repro (fails on the unfixed code): the persisted `code` equals the emailed
 * six-digit value, and a stored plaintext value verifies on its own.
 */

// INV-SEC-062: codes are HMACed under ENCRYPTION_KEY.
process.env.ENCRYPTION_KEY = 'auth-verification-digest-regression-key';

const EMAIL = 'owner@example.com';

describe('AuthVerificationService code storage (regression, INV-SEC-062)', () => {
  let service: AuthVerificationService;
  let prisma: {
    verification_codes: {
      create: jest.Mock;
      findFirst: jest.Mock;
      update: jest.Mock;
    };
  };
  let rateLimit: { check: jest.Mock };
  let email: { sendEmail: jest.Mock };

  beforeEach(() => {
    prisma = {
      verification_codes: {
        create: jest
          .fn()
          .mockResolvedValue({ id: '11111111-1111-4111-8111-111111111111' }),
        findFirst: jest.fn().mockResolvedValue(null),
        update: jest.fn().mockResolvedValue({ id: 'v1' }),
      },
    };
    rateLimit = {
      check: jest
        .fn()
        .mockResolvedValue({ allowed: true, current: 1, remaining: 4 }),
    };
    email = { sendEmail: jest.fn().mockResolvedValue({ success: true }) };
    service = new AuthVerificationService(
      prisma as never,
      rateLimit as never,
      email as never,
      new SystemEmailCodeCustody(),
    );
  });

  afterEach(() => jest.restoreAllMocks());

  /** The six-digit code that left the server, read back from the delivered email. */
  function emailedCode(): string {
    const html: string = email.sendEmail.mock.calls[0][0].html;
    const match = html.match(/\b(\d{6})\b/);
    if (!match) throw new Error('no six-digit code in delivered email');
    return match[1];
  }

  it('persists a keyed digest, never the emailed code', async () => {
    await service.generate(EMAIL);

    const persisted: string =
      prisma.verification_codes.create.mock.calls[0][0].data.code;
    const emailed = emailedCode();

    expect(persisted).not.toBe(emailed);
    expect(persisted).toMatch(/^[0-9a-f]{64}$/);
    expect(persisted).toBe(hashOnboardingOtpCode(emailed));
  });

  it('verifies the correct code against the stored digest (positive control)', async () => {
    await service.generate(EMAIL);
    const emailed = emailedCode();
    const persisted =
      prisma.verification_codes.create.mock.calls[0][0].data.code;
    prisma.verification_codes.findFirst.mockResolvedValue({
      id: 'v1',
      code: persisted,
      verified: false,
      expires_at: new Date(Date.now() + 60_000),
    });

    const res = await service.verify(EMAIL, emailed, 'v1');

    expect(res.success).toBe(true);
    expect(prisma.verification_codes.update).toHaveBeenCalledWith({
      where: { id: 'v1' },
      data: { verified: true },
    });
  });

  it('rejects a wrong code against the stored digest', async () => {
    await service.generate(EMAIL);
    const emailed = emailedCode();
    const wrong = emailed === '000000' ? '111111' : '000000';
    const persisted =
      prisma.verification_codes.create.mock.calls[0][0].data.code;
    prisma.verification_codes.findFirst.mockResolvedValue({
      id: 'v1',
      code: persisted,
      verified: false,
      expires_at: new Date(Date.now() + 60_000),
    });

    const res = await service.verify(EMAIL, wrong, 'v1');

    expect(res.success).toBe(false);
    expect(res.error).toBe('invalid_code');
  });

  it('never accepts a stored plaintext value, so legacy in-flight codes expire', async () => {
    prisma.verification_codes.findFirst.mockResolvedValue({
      id: 'v1',
      code: '424242',
      verified: false,
      expires_at: new Date(Date.now() + 60_000),
    });

    const res = await service.verify(EMAIL, '424242', 'v1');

    expect(res.success).toBe(false);
    expect(prisma.verification_codes.update).not.toHaveBeenCalled();
  });

  it('re-verify of an already verified row still requires the digest of the correct code', async () => {
    prisma.verification_codes.findFirst.mockResolvedValue({
      id: 'v1',
      code: '424242',
      verified: true,
      expires_at: new Date(Date.now() + 60_000),
    });

    const res = await service.verify(EMAIL, '424242', 'v1');

    expect(res.success).toBe(false);
  });
});
