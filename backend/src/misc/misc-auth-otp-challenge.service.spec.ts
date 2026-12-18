import { Test, TestingModule } from '@nestjs/testing';
import { MiscAuthOtpChallengeService } from './misc-auth-otp-challenge.service';
import { PrismaService } from '../prisma/prisma.service';
import { SmsService } from '../communication/sms/sms.service';
import { RateLimitService } from '../cache/rate-limit.service';
import { hashOnboardingOtpCode } from '../onboarding/onboarding-otp-code.helper';

// INV-SEC-062: codes are stored as an HMAC under ENCRYPTION_KEY.
process.env.ENCRYPTION_KEY = 'misc-auth-otp-spec-key';

describe('MiscAuthOtpChallengeService', () => {
  let service: MiscAuthOtpChallengeService;
  let prisma: any;
  let sms: { sendSms: jest.Mock };
  let rateLimit: { check: jest.Mock };

  const USER = 'caller-1';
  const TENANT = 't-1';
  const PHONE = '+254700000000';
  const IDENT = `phone-otp:${USER}:${TENANT}:${PHONE}`;

  beforeEach(async () => {
    const verificationCodes = {
      findFirst: jest.fn().mockResolvedValue(null),
      findUnique: jest.fn(),
      create: jest.fn().mockResolvedValue({ id: 'vc-1' }),
      deleteMany: jest.fn().mockResolvedValue({ count: 0 }),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
    };
    const tx = {
      $queryRaw: jest.fn().mockResolvedValue([{ locked: true }]),
      $executeRaw: jest.fn().mockResolvedValue(1),
      verification_codes: verificationCodes,
      public_users: {
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
      user_phone_verifications: { create: jest.fn() },
    };
    prisma = {
      verification_codes: verificationCodes,
      public_users: { updateMany: jest.fn() },
      user_phone_verifications: { create: jest.fn() },
      $transaction: jest.fn(async (cb: any) => cb(tx)),
      __tx: tx,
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

  describe('send (happy path)', () => {
    it('carries a classified SMS governance context in production', async () => {
      const previousNodeEnv = process.env.NODE_ENV;
      process.env.NODE_ENV = 'production';
      try {
        await service.send(USER, TENANT, PHONE);
        const governance = sms.sendSms.mock.calls[0][4];
        expect(governance).toMatchObject({
          channel: 'sms',
          audience: 'send',
          actorId: `otp:user:${USER}`,
          actorKind: 'otp',
          permissionVerified: true,
        });
      } finally {
        if (previousNodeEnv === undefined) delete process.env.NODE_ENV;
        else process.env.NODE_ENV = previousNodeEnv;
      }
    });

    it('mints a 6-digit code, scopes the identifier to the caller, dispatches SMS, returns the row id', async () => {
      const res = await service.send(USER, TENANT, PHONE);
      expect(res).toEqual({ id: 'vc-1' });
      const created = prisma.verification_codes.create.mock.calls[0][0];
      expect(created.data.identifier).toBe(IDENT);
      // The row stores only the digest of the code sent by SMS (INV-SEC-062).
      const smsBody = sms.sendSms.mock.calls[0][1] as string;
      const sentCode = smsBody.match(/(\d{6})/)?.[1] ?? '';
      expect(sentCode).toMatch(/^\d{6}$/);
      expect(created.data.code).toBe(hashOnboardingOtpCode(sentCode));
      expect(created.data.code).not.toBe(sentCode);
      const ttl = created.data.expires_at.getTime() - Date.now();
      expect(ttl).toBeGreaterThan(9 * 60 * 1000);
      expect(ttl).toBeLessThanOrEqual(10 * 60 * 1000);
      // SMS dispatched to the caller's phone with the code in the body.
      expect(sms.sendSms).toHaveBeenCalledWith(
        [{ phone: PHONE }],
        expect.stringContaining(sentCode),
        undefined,
        TENANT,
      );
      // Every prior unverified challenge for this actor is replaced, including
      // a challenge for a different destination phone after the cooldown.
      expect(prisma.verification_codes.deleteMany).toHaveBeenCalledWith({
        where: {
          identifier: { startsWith: `phone-otp:${USER}:${TENANT}:` },
          verified: false,
        },
      });
      expect(prisma.__tx.$executeRaw).toHaveBeenCalled();
    });

    it('database-serializes concurrent sends so only one live challenge is dispatched', async () => {
      let current: any = null;
      let tail = Promise.resolve();
      prisma.$transaction.mockImplementation((cb: (tx: unknown) => unknown) => {
        const run = tail.then(() => cb(prisma.__tx));
        tail = run.then(
          () => undefined,
          () => undefined,
        );
        return run;
      });
      prisma.verification_codes.findFirst.mockImplementation(async () =>
        current
          ? { created_at: current.created_at, expires_at: current.expires_at }
          : null,
      );
      prisma.verification_codes.create.mockImplementation(
        async ({ data }: any) => {
          current = { id: 'winner', created_at: new Date(), ...data };
          return current;
        },
      );

      const results = await Promise.all([
        service.send(USER, TENANT, PHONE),
        service.send(USER, TENANT, PHONE),
      ]);

      expect(results).toEqual(
        expect.arrayContaining([{ id: 'winner' }, { tooSoon: true }]),
      );
      expect(prisma.verification_codes.create).toHaveBeenCalledTimes(1);
      expect(sms.sendSms).toHaveBeenCalledTimes(1);
    });
  });

  describe('send (rate limit / cooldown)', () => {
    it('returns tooSoon when an unexpired code was minted < 60s ago (no resend)', async () => {
      prisma.verification_codes.findFirst.mockResolvedValue({
        id: 'vc-prev',
        created_at: new Date(Date.now() - 10 * 1000),
        expires_at: new Date(Date.now() + 5 * 60 * 1000),
      });
      const res = await service.send(USER, TENANT, PHONE);
      expect(res).toEqual({ tooSoon: true });
      expect(prisma.verification_codes.create).not.toHaveBeenCalled();
      expect(sms.sendSms).not.toHaveBeenCalled();
      // Cooldown is looked up per CALLER (prefix), not per destination phone.
      expect(
        prisma.verification_codes.findFirst.mock.calls[0][0].where.identifier,
      ).toEqual({ startsWith: `phone-otp:${USER}:${TENANT}:` });
    });

    it('SMS-BOMB: cooldown still fires when the caller switches destination phone', async () => {
      // Faithful store: the only in-flight challenge targets PHONE, so a
      // destination-keyed lookup misses it while a caller-keyed one hits.
      const prev = {
        id: 'vc-prev',
        identifier: IDENT,
        created_at: new Date(Date.now() - 10 * 1000),
        expires_at: new Date(Date.now() + 5 * 60 * 1000),
      };
      prisma.verification_codes.findFirst.mockImplementation(
        async ({ where }: any) => {
          const ident = where.identifier;
          if (typeof ident === 'string') return ident === IDENT ? prev : null;
          return IDENT.startsWith(ident.startsWith) ? prev : null;
        },
      );
      const res = await service.send(USER, TENANT, '+254711111111');
      expect(res).toEqual({ tooSoon: true });
      expect(sms.sendSms).not.toHaveBeenCalled();
    });

    it('SMS-BOMB: refuses once the caller exceeds the hourly send cap', async () => {
      rateLimit.check.mockResolvedValue({
        allowed: false,
        current: 6,
        remaining: 0,
      });
      const res = await service.send(USER, TENANT, '+254722222222');
      expect(res).toEqual({ tooSoon: true });
      expect(prisma.verification_codes.create).not.toHaveBeenCalled();
      expect(sms.sendSms).not.toHaveBeenCalled();
      // Quota counter is keyed on the actor, so it survives a phone swap.
      expect(rateLimit.check).toHaveBeenCalledWith(
        `phone-otp-send:${USER}:${TENANT}`,
        5,
        3600,
      );
    });
  });

  describe('send (fail-closed provider)', () => {
    it('returns smsNotConfigured and drops the challenge when the SMS sender reports failure', async () => {
      sms.sendSms.mockResolvedValue([
        { success: false, error: 'SMS_NOT_CONFIGURED' },
      ]);
      const res = await service.send(USER, TENANT, PHONE);
      expect(res).toEqual({ smsNotConfigured: true });
      // Just-minted challenge is rolled back so a later verify cannot succeed.
      expect(prisma.verification_codes.deleteMany).toHaveBeenCalledWith({
        where: { id: 'vc-1' },
      });
    });
  });

  describe('verify', () => {
    const fresh = (over: Record<string, unknown> = {}) => ({
      id: 'vc-1',
      identifier: IDENT,
      code: hashOnboardingOtpCode('123456'),
      verified: false,
      expires_at: new Date(Date.now() + 5 * 60 * 1000),
      created_at: new Date(),
      ...over,
    });

    it('succeeds on a matching code, stamps phone_verified_at + writes an audit row', async () => {
      prisma.verification_codes.findUnique.mockResolvedValue(fresh());
      const res = await service.verify(USER, TENANT, '123456', 'vc-1');
      expect(res).toEqual({ success: true });
      expect(prisma.__tx.verification_codes.updateMany).toHaveBeenCalledWith({
        where: {
          id: 'vc-1',
          identifier: IDENT,
          code: hashOnboardingOtpCode('123456'),
          verified: false,
          expires_at: { gt: expect.any(Date) },
        },
        data: { verified: true, updated_at: expect.any(Date) },
      });
      expect(prisma.__tx.public_users.updateMany).toHaveBeenCalledWith({
        where: {
          id: USER,
          OR: [{ tenant_id: TENANT }, { tenant_id: null }],
        },
        data: expect.objectContaining({ phone: PHONE }),
      });
      expect(prisma.__tx.user_phone_verifications.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          tenant_id: TENANT,
          user_id: USER,
          phone: PHONE,
        }),
      });
    });

    it('rejects a wrong code (honest failure, no stamp)', async () => {
      prisma.verification_codes.findUnique.mockResolvedValue(fresh());
      const res = await service.verify(USER, TENANT, '000000', 'vc-1');
      expect(res).toEqual({ success: false, error: 'Invalid code' });
      expect(prisma.$transaction).not.toHaveBeenCalled();
    });

    it('rejects an expired code', async () => {
      prisma.verification_codes.findUnique.mockResolvedValue(
        fresh({ expires_at: new Date(Date.now() - 1000) }),
      );
      const res = await service.verify(USER, TENANT, '123456', 'vc-1');
      expect(res).toEqual({ success: false, error: 'Code expired' });
    });

    it('locks out after the attempt cap is exceeded', async () => {
      prisma.verification_codes.findUnique.mockResolvedValue(fresh());
      rateLimit.check.mockResolvedValue({
        allowed: false,
        current: 6,
        remaining: 0,
      });
      const res = await service.verify(USER, TENANT, '123456', 'vc-1');
      expect(res.success).toBe(false);
      expect(res.error).toMatch(/Too many attempts/);
    });

    it('CROSS-USER: rejects a challenge id that belongs to a different caller', async () => {
      // Row exists but is scoped to attacker-target, not the authenticated caller.
      prisma.verification_codes.findUnique.mockResolvedValue(
        fresh({ identifier: `phone-otp:attacker-target:${TENANT}:${PHONE}` }),
      );
      const res = await service.verify(USER, TENANT, '123456', 'vc-1');
      expect(res).toEqual({ success: false, error: 'Invalid verification' });
      expect(prisma.$transaction).not.toHaveBeenCalled();
    });

    it('returns invalid when no challenge is found', async () => {
      prisma.verification_codes.findUnique.mockResolvedValue(null);
      const res = await service.verify(USER, TENANT, '123456', 'missing');
      expect(res).toEqual({ success: false, error: 'Invalid verification' });
    });

    it('falls back to the latest unexpired challenge when no id is given', async () => {
      prisma.verification_codes.findFirst.mockResolvedValue(fresh());
      const res = await service.verify(USER, TENANT, '123456');
      expect(res).toEqual({ success: true });
      const where = prisma.verification_codes.findFirst.mock.calls[0][0].where;
      expect(where.identifier).toEqual({
        startsWith: `phone-otp:${USER}:${TENANT}:`,
      });
    });

    it('lets exactly one concurrent verifier consume and audit the challenge', async () => {
      prisma.verification_codes.findUnique.mockImplementation(async () =>
        fresh(),
      );
      let consumed = false;
      prisma.__tx.verification_codes.updateMany.mockImplementation(async () => {
        if (consumed) return { count: 0 };
        consumed = true;
        return { count: 1 };
      });

      const results = await Promise.all([
        service.verify(USER, TENANT, '123456', 'vc-1'),
        service.verify(USER, TENANT, '123456', 'vc-1'),
      ]);

      expect(results.filter((result) => result.success)).toHaveLength(1);
      expect(results.filter((result) => !result.success)).toHaveLength(1);
      expect(prisma.__tx.user_phone_verifications.create).toHaveBeenCalledTimes(
        1,
      );
    });
  });
});
