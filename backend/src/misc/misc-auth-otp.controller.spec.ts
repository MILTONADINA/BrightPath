import { Test, TestingModule } from '@nestjs/testing';
import {
  ForbiddenException,
  HttpException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { MiscAuthOtpController } from './misc-auth-otp.controller';
import { MiscAuthOtpService } from './misc-auth-otp.service';
import { MiscAuthOtpChallengeService } from './misc-auth-otp-challenge.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';

describe('MiscAuthOtpController', () => {
  let controller: MiscAuthOtpController;
  const service = {
    markPhoneVerified: jest.fn(),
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

  it('markPhoneVerified uses the AUTHENTICATED caller id (not the body) + phone', () => {
    service.markPhoneVerified.mockReturnValue({ success: true });
    // body userId is a DIFFERENT user — must be ignored (F-002).
    const dto: any = { userId: 'attacker-target', phone: '+254700' };
    const req: any = { user: { sub: 'caller-1' } };
    expect(controller.markPhoneVerified(dto, req)).toEqual({ success: true });
    expect(service.markPhoneVerified).toHaveBeenCalledWith(
      'caller-1',
      '+254700',
    );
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
});
