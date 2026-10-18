import { Test, TestingModule } from '@nestjs/testing';
import {
  ForbiddenException,
  HttpException,
  HttpStatus,
  ServiceUnavailableException,
} from '@nestjs/common';
import { Request } from 'express';
import { MiscAuthOtpController } from './misc-auth-otp.controller';
import { MiscAuthOtpService } from './misc-auth-otp.service';
import { MiscAuthOtpChallengeService } from './misc-auth-otp-challenge.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { SKIP_ROLES_KEY } from '../auth/skip-roles.decorator';
import { IS_PUBLIC_KEY } from '../auth/public.decorator';
import { SendPhoneOtpDto, VerifyPhoneOtpDto } from './dto/misc-misc.dto';

/**
 * Mirrors the runtime shape of the Supabase JWT claims Express carries on
 * `req.user` (see src/types/express.d.ts). Typed as a Partial so a test can
 * model a JWT that is MISSING `sub` or `tenant_id` — the fail-closed paths —
 * while still catching a mis-keyed claim (e.g. `tenantId` for `tenant_id`).
 */
type JwtClaims = Partial<Express.User>;

const reqWith = (
  user?: JwtClaims,
  extra: Record<string, unknown> = {},
): Request => ({ user, ...extra }) as unknown as Request;

/**
 * Awaits a handler that is expected to reject and hands back the thrown
 * HttpException so the status AND the response body can be asserted. Fails
 * loudly if the handler resolved instead — a fail-closed path that silently
 * succeeds is the bug these tests exist to catch.
 */
const captureRejection = async (
  invoke: () => Promise<unknown>,
): Promise<HttpException> => {
  try {
    await invoke();
  } catch (err) {
    return err as HttpException;
  }
  throw new Error('expected the handler to reject, but it resolved');
};

describe('MiscAuthOtpController', () => {
  let controller: MiscAuthOtpController;
  const service = {
    isPhoneVerified: jest.fn(),
  };
  const challenge = {
    send: jest.fn(),
    verify: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [MiscAuthOtpController],
      providers: [
        { provide: MiscAuthOtpService, useValue: service },
        { provide: MiscAuthOtpChallengeService, useValue: challenge },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();
    controller = module.get(MiscAuthOtpController);
  });

  afterEach(() => jest.clearAllMocks());

  it('exposes NO mark-phone-verified route — verification is stamped only by /verify after a real OTP challenge (audit MED auth-control-bypass)', () => {
    expect(
      (controller as unknown as Record<string, unknown>).markPhoneVerified,
    ).toBeUndefined();
    expect(
      (service as Record<string, unknown>).markPhoneVerified,
    ).toBeUndefined();
  });

  it('isPhoneVerified uses the authenticated caller id (F-072)', () => {
    service.isPhoneVerified.mockReturnValue({ verified: true });
    const req: any = { user: { sub: 'caller-1' } };
    expect(controller.isPhoneVerified(req)).toEqual({ verified: true });
    expect(service.isPhoneVerified).toHaveBeenCalledWith('caller-1');
  });

  describe('send', () => {
    const req: any = { user: { sub: 'caller-1', tenant_id: 't-1' } };

    it('passes the AUTHENTICATED caller + tenant (never the body) and returns the row id', async () => {
      challenge.send.mockResolvedValue({ id: 'vc-1' });
      const res = await controller.send({ phone: '+254700' } as any, req);
      expect(res).toEqual({ id: 'vc-1' });
      expect(challenge.send).toHaveBeenCalledWith('caller-1', 't-1', '+254700');
    });

    it('maps the cooldown to 429 TOO_MANY_REQUESTS', async () => {
      challenge.send.mockResolvedValue({ tooSoon: true });
      await expect(
        controller.send({ phone: '+254700' } as any, req),
      ).rejects.toMatchObject({ status: 429 });
      await expect(
        controller.send({ phone: '+254700' } as any, req),
      ).rejects.toBeInstanceOf(HttpException);
    });

    it('maps a fail-closed SMS provider to 503 SMS_NOT_CONFIGURED', async () => {
      challenge.send.mockResolvedValue({ smsNotConfigured: true });
      await expect(
        controller.send({ phone: '+254700' } as any, req),
      ).rejects.toBeInstanceOf(ServiceUnavailableException);
    });

    it('rejects without auth / tenant context', async () => {
      await expect(
        controller.send({ phone: '+254700' } as any, { user: {} } as any),
      ).rejects.toBeInstanceOf(ForbiddenException);
      await expect(
        controller.send(
          { phone: '+254700' } as any,
          { user: { sub: 'caller-1' } } as any,
        ),
      ).rejects.toBeInstanceOf(ForbiddenException);
    });
  });

  describe('verify', () => {
    const req: any = { user: { sub: 'caller-1', tenant_id: 't-1' } };

    it('passes caller + tenant from the JWT and returns the honest result', async () => {
      challenge.verify.mockResolvedValue({ success: true });
      const res = await controller.verify(
        { verificationId: 'vc-1', code: '123456' } as any,
        req,
      );
      expect(res).toEqual({ success: true });
      expect(challenge.verify).toHaveBeenCalledWith(
        'caller-1',
        't-1',
        '123456',
        'vc-1',
      );
    });

    it('relays an honest failure unchanged', async () => {
      challenge.verify.mockResolvedValue({
        success: false,
        error: 'Invalid code',
      });
      const res = await controller.verify({ code: '000000' } as any, req);
      expect(res).toEqual({ success: false, error: 'Invalid code' });
    });

    it('rejects without auth / tenant context', async () => {
      await expect(
        controller.verify({ code: '123456' } as any, { user: {} } as any),
      ).rejects.toBeInstanceOf(ForbiddenException);
    });
  });

  // ---------------------------------------------------------------------------
  // Coverage hardening: the fail-closed auth-context branches, the exact error
  // envelopes the portal/Flutter clients switch on, and the F-002 rule that the
  // caller identity comes from the JWT and NEVER from the request body.
  // ---------------------------------------------------------------------------

  describe('route gating (self-only endpoints must never become public)', () => {
    it('applies SupabaseGuard + RolesGuard at the class level', () => {
      const guards = (Reflect.getMetadata(
        '__guards__',
        MiscAuthOtpController,
      ) ?? []) as unknown[];
      expect(guards).toHaveLength(2);
      expect(guards).toContain(SupabaseGuard);
      expect(guards).toContain(RolesGuard);
    });

    it('skips ROLE checks but is NOT marked @Public — authentication stays required', () => {
      expect(Reflect.getMetadata(SKIP_ROLES_KEY, MiscAuthOtpController)).toBe(
        true,
      );
      expect(
        Reflect.getMetadata(IS_PUBLIC_KEY, MiscAuthOtpController),
      ).toBeUndefined();
    });
  });

  describe('send — fail-closed auth context', () => {
    it('rejects a JWT with no sub before touching the challenge service (no OTP minted, no SMS billed)', async () => {
      const err = await captureRejection(() =>
        controller.send({ phone: '+254700000001' }, reqWith({ userId: 'u-1' })),
      );
      expect(err).toBeInstanceOf(ForbiddenException);
      expect(err.getStatus()).toBe(HttpStatus.FORBIDDEN);
      expect(err.message).toBe('No authenticated user');
      expect(challenge.send).not.toHaveBeenCalled();
    });

    it('rejects a JWT with a sub but NO tenant_id — tenant context is mandatory, not defaulted', async () => {
      const err = await captureRejection(() =>
        controller.send({ phone: '+254700000001' }, reqWith({ sub: 'u-1' })),
      );
      expect(err).toBeInstanceOf(ForbiddenException);
      expect(err.message).toBe('Missing tenant context');
      expect(challenge.send).not.toHaveBeenCalled();
    });

    it('rejects when req.user is absent entirely (guard bypassed / unauthenticated)', async () => {
      const err = await captureRejection(() =>
        controller.send({ phone: '+254700000001' }, reqWith(undefined)),
      );
      expect(err).toBeInstanceOf(ForbiddenException);
      expect(err.message).toBe('No authenticated user');
      expect(challenge.send).not.toHaveBeenCalled();
    });

    it('treats an empty-string tenant_id as missing context rather than a tenant', async () => {
      const err = await captureRejection(() =>
        controller.send(
          { phone: '+254700000001' },
          reqWith({ sub: 'u-1', tenant_id: '' }),
        ),
      );
      expect(err).toBeInstanceOf(ForbiddenException);
      expect(err.message).toBe('Missing tenant context');
      expect(challenge.send).not.toHaveBeenCalled();
    });
  });

  describe('send — response envelopes', () => {
    const req = reqWith({ sub: 'caller-1', tenant_id: 't-1' });

    it('returns ONLY the challenge id — the OTP code is never echoed back to the client', async () => {
      challenge.send.mockResolvedValueOnce({
        id: 'vc-9',
        code: '424242',
      });
      const res = await controller.send({ phone: '+254700000001' }, req);
      expect(res).toEqual({ id: 'vc-9' });
      expect(Object.keys(res)).toEqual(['id']);
      expect(res).not.toHaveProperty('code');
    });

    it('the cooldown envelope is exactly { code: TOO_MANY_REQUESTS } at 429 (clients branch on that code)', async () => {
      challenge.send.mockResolvedValueOnce({ tooSoon: true });
      const err = await captureRejection(() =>
        controller.send({ phone: '+254700000001' }, req),
      );
      expect(err.getStatus()).toBe(HttpStatus.TOO_MANY_REQUESTS);
      expect(err.getResponse()).toEqual({ code: 'TOO_MANY_REQUESTS' });
      // The two fail states must stay distinct: a cooldown is NOT a 503.
      expect(err).not.toBeInstanceOf(ServiceUnavailableException);
    });

    it('the SMS-outage envelope is exactly { code: SMS_NOT_CONFIGURED } at 503 — never a fabricated success', async () => {
      challenge.send.mockResolvedValueOnce({ smsNotConfigured: true });
      const err = await captureRejection(() =>
        controller.send({ phone: '+254700000001' }, req),
      );
      expect(err.getStatus()).toBe(HttpStatus.SERVICE_UNAVAILABLE);
      expect(err.getResponse()).toEqual({ code: 'SMS_NOT_CONFIGURED' });
      expect(err.getStatus()).not.toBe(HttpStatus.TOO_MANY_REQUESTS);
    });

    it('ignores any caller identity smuggled into the body — uses the JWT sub/tenant (F-002)', async () => {
      const hostile = Object.assign(new SendPhoneOtpDto(), {
        phone: '+254700000002',
        sub: 'victim-user',
        userId: 'victim-user',
        tenant_id: 'victim-tenant',
      });
      challenge.send.mockResolvedValueOnce({ id: 'vc-10' });
      await controller.send(hostile, req);
      expect(challenge.send).toHaveBeenCalledTimes(1);
      expect(challenge.send).toHaveBeenCalledWith(
        'caller-1',
        't-1',
        '+254700000002',
      );
    });
  });

  describe('verify — fail-closed auth context', () => {
    it('rejects a JWT with a sub but NO tenant_id and never runs the verification', async () => {
      const err = await captureRejection(() =>
        controller.verify({ code: '123456' }, reqWith({ sub: 'caller-1' })),
      );
      expect(err).toBeInstanceOf(ForbiddenException);
      expect(err.getStatus()).toBe(HttpStatus.FORBIDDEN);
      expect(err.message).toBe('Missing tenant context');
      expect(challenge.verify).not.toHaveBeenCalled();
    });

    it('rejects when req.user is absent entirely and never runs the verification', async () => {
      const err = await captureRejection(() =>
        controller.verify({ code: '123456' }, reqWith(undefined)),
      );
      expect(err).toBeInstanceOf(ForbiddenException);
      expect(err.message).toBe('No authenticated user');
      expect(challenge.verify).not.toHaveBeenCalled();
    });

    it('treats an empty-string tenant_id as missing context', async () => {
      const err = await captureRejection(() =>
        controller.verify(
          { code: '123456' },
          reqWith({ sub: 'caller-1', tenant_id: '' }),
        ),
      );
      expect(err).toBeInstanceOf(ForbiddenException);
      expect(err.message).toBe('Missing tenant context');
      expect(challenge.verify).not.toHaveBeenCalled();
    });
  });

  describe('verify — argument routing', () => {
    const req = reqWith({ sub: 'caller-1', tenant_id: 't-1' });

    it('forwards an omitted verificationId as undefined so the service falls back to the caller latest challenge', async () => {
      challenge.verify.mockResolvedValueOnce({ success: true });
      await controller.verify({ code: '654321' }, req);
      expect(challenge.verify).toHaveBeenCalledWith(
        'caller-1',
        't-1',
        '654321',
        undefined,
      );
    });

    it('ignores a caller identity smuggled into the body — a stolen verificationId is still scoped to the JWT caller', async () => {
      const hostile = Object.assign(new VerifyPhoneOtpDto(), {
        code: '111111',
        verificationId: 'victim-challenge-id',
        sub: 'victim-user',
        tenant_id: 'victim-tenant',
      });
      challenge.verify.mockResolvedValueOnce({
        success: false,
        error: 'Invalid verification',
      });
      await controller.verify(hostile, req);
      expect(challenge.verify).toHaveBeenCalledTimes(1);
      expect(challenge.verify).toHaveBeenCalledWith(
        'caller-1',
        't-1',
        '111111',
        'victim-challenge-id',
      );
    });

    it('returns the service verdict verbatim — a lockout is not rewritten into a success or an exception', async () => {
      const verdict = {
        success: false,
        error: 'Too many attempts. Please request a new code.',
      };
      challenge.verify.mockResolvedValueOnce(verdict);
      const res = await controller.verify({ code: '000000' }, req);
      expect(res).toBe(verdict);
      expect(res.success).toBe(false);
    });
  });

  describe('isPhoneVerified', () => {
    it('rejects when the JWT carries no sub and never queries the service', async () => {
      const err = await captureRejection(async () =>
        controller.isPhoneVerified(reqWith({ userId: 'u-1' })),
      );
      expect(err).toBeInstanceOf(ForbiddenException);
      expect(err.getStatus()).toBe(HttpStatus.FORBIDDEN);
      expect(err.message).toBe('No authenticated user');
      expect(service.isPhoneVerified).not.toHaveBeenCalled();
    });

    it('rejects when req.user is absent entirely and never queries the service', async () => {
      const err = await captureRejection(async () =>
        controller.isPhoneVerified(reqWith(undefined)),
      );
      expect(err).toBeInstanceOf(ForbiddenException);
      expect(err.message).toBe('No authenticated user');
      expect(service.isPhoneVerified).not.toHaveBeenCalled();
    });

    it('reads the JWT sub and IGNORES a client-supplied user id on the query/body (F-072)', () => {
      service.isPhoneVerified.mockReturnValueOnce({ phone_verified: true });
      const res = controller.isPhoneVerified(
        reqWith(
          { sub: 'caller-1', tenant_id: 't-1' },
          {
            query: { userId: 'victim-user' },
            body: { userId: 'victim-user' },
            params: { userId: 'victim-user' },
          },
        ),
      );
      expect(res).toEqual({ phone_verified: true });
      expect(service.isPhoneVerified).toHaveBeenCalledTimes(1);
      expect(service.isPhoneVerified).toHaveBeenCalledWith('caller-1');
    });

    it('relays an UNVERIFIED status faithfully instead of coercing it to true', () => {
      service.isPhoneVerified.mockReturnValueOnce({ phone_verified: false });
      const res = controller.isPhoneVerified(
        reqWith({ sub: 'caller-2', tenant_id: 't-1' }),
      );
      expect(res).toEqual({ phone_verified: false });
      expect(service.isPhoneVerified).toHaveBeenCalledWith('caller-2');
    });
  });
});
