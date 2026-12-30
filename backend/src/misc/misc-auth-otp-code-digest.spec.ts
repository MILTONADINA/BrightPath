import { Test, TestingModule } from '@nestjs/testing';
import { MiscAuthOtpChallengeService } from './misc-auth-otp-challenge.service';
import { PrismaService } from '../prisma/prisma.service';
import { SmsService } from '../communication/sms/sms.service';
import { RateLimitService } from '../cache/rate-limit.service';
import { hashOnboardingOtpCode } from '../onboarding/onboarding-otp-code.helper';

/**
 * Regression spec for auth-F1 (ledger, high/auth-session): the SMS one-time code
 * behind misc-auth-otp was persisted and compared in PLAINTEXT. INV-SEC-062
 * requires only the keyed digest to be stored and digests to be compared.
 *
 * Repro (fails on the unfixed code): the persisted `code` equals the SMS code,
 * and a stored plaintext value satisfies the verify CAS on its own.
 */

// INV-SEC-062: codes are HMACed under ENCRYPTION_KEY.
process.env.ENCRYPTION_KEY = 'misc-otp-digest-regression-key';

const USER = 'caller-digest-1';
const TENANT = 't-digest-1';
const PHONE = '+254****0001';
const IDENT = `phone-otp:${USER}:${TENANT}:${PHONE}`;

describe('MiscAuthOtpChallengeService code storage (regression, INV-SEC-062)', () => {
  let service: MiscAuthOtpChallengeService;
  let prisma: any;
  let sms: { sendSms: jest.Mock };
  let rateLimit: { check: jest.Mock };

  beforeEach(async () => {
    const verificationCodes = {
      findFirst: jest.fn().mockResolvedValue(null),
      findUnique: jest.fn(),
      create: jest.fn().mockResolvedValue({ id: 'vc-digest-1' }),
      deleteMany: jest.fn().mockResolvedValue({ count: 0 }),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
    };
    const tx = {
      $queryRaw: jest.fn().mockResolvedValue([{ locked: true }]),
      $executeRaw: jest.fn().mockResolvedValue(1),
      verification_codes: verificationCodes,
      // Prisma's updateMany always resolves { count }: the caller's own row.
      public_users: { updateMany: jest.fn().mockResolvedValue({ count: 1 }) },
      user_phone_verifications: { create: jest.fn() },
    };
    prisma = {
      verification_codes: verificationCodes,
      public_users: { updateMany: jest.fn() },
      user_phone_verifications: { create: jest.fn() },
      $transaction: jest.fn(async (cb: any) => cb(tx)),
    };
    sms = {
      sendSms: jest
        .fn()
        .mockResolvedValue([{ success: true, messageId: 'm1' }]),
    };
    rateLimit = {
      check: jest
        .fn()
        .mockResolvedValue({ allowed: true, current: 1, remaining: 4 }),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        MiscAuthOtpChallengeService,
        { provide: PrismaService, useValue: prisma },
        { provide: SmsService, useValue: sms },
        { provide: RateLimitService, useValue: rateLimit },
      ],
    }).compile();
    service = module.get(MiscAuthOtpChallengeService);
  });

  afterEach(() => jest.clearAllMocks());

  /** The six-digit code that was sent by SMS, read back from the message body. */
  function smsCode(): string {
    const body = sms.sendSms.mock.calls[0][1] as string;
    const match = body.match(/(\d{6})/);
    if (!match) throw new Error('no six-digit code in SMS body');
    return match[1];
  }

  it('persists a keyed digest of the SMS code, never the code itself', async () => {
    await service.send(USER, TENANT, PHONE);

    const persisted: string =
      prisma.verification_codes.create.mock.calls[0][0].data.code;
    const sent = smsCode();

    expect(persisted).not.toBe(sent);
    expect(persisted).toMatch(/^[0-9a-f]{64}$/);
    expect(persisted).toBe(hashOnboardingOtpCode(sent));
  });

  it('verifies the correct SMS code against the stored digest (positive control)', async () => {
    await service.send(USER, TENANT, PHONE);
    const sent = smsCode();
    const persisted =
      prisma.verification_codes.create.mock.calls[0][0].data.code;
    prisma.verification_codes.findUnique.mockResolvedValue({
      id: 'vc-digest-1',
      identifier: IDENT,
      code: persisted,
      verified: false,
      expires_at: new Date(Date.now() + 5 * 60 * 1000),
    });

    const res = await service.verify(USER, TENANT, sent, 'vc-digest-1');

    expect(res).toEqual({ success: true });
    expect(prisma.$transaction).toHaveBeenCalled();
  });

  it('rejects a wrong code against the stored digest without consuming', async () => {
    await service.send(USER, TENANT, PHONE);
    const sent = smsCode();
    const wrong = sent === '000000' ? '111111' : '000000';
    const persisted =
      prisma.verification_codes.create.mock.calls[0][0].data.code;
    prisma.$transaction.mockClear();
    prisma.verification_codes.findUnique.mockResolvedValue({
      id: 'vc-digest-1',
      identifier: IDENT,
      code: persisted,
      verified: false,
      expires_at: new Date(Date.now() + 5 * 60 * 1000),
    });

    const res = await service.verify(USER, TENANT, wrong, 'vc-digest-1');

    expect(res).toEqual({ success: false, error: 'Invalid code' });
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('never accepts a stored plaintext value, so legacy in-flight codes expire', async () => {
    prisma.verification_codes.findUnique.mockResolvedValue({
      id: 'vc-digest-1',
      identifier: IDENT,
      code: '424242',
      verified: false,
      expires_at: new Date(Date.now() + 5 * 60 * 1000),
    });

    const res = await service.verify(USER, TENANT, '424242', 'vc-digest-1');

    expect(res.success).toBe(false);
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });
});
