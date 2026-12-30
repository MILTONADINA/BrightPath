jest.mock('./ceremony-context.helper', () => ({
  resolveCeremonyContext: jest.fn(),
}));

import { NotFoundException, UnauthorizedException } from '@nestjs/common';
import { BFF_PRIVATE_HEADERS } from '../bff-http-policy.helper';
import { resolveCeremonyContext } from './ceremony-context.helper';
import { WebSessionMfaCeremonyController } from './mfa-ceremony.controller';

const ctx = { userId: 'u-1', sessionId: 's-1' };
const expiresAt = new Date('2026-01-01T00:00:00.000Z');
const enrolment = { factorRef: 'fr', otpauthUri: 'otpauth://x', expiresAt };

function setup() {
  const runtime = {
    context: { tag: 'deps' },
    mfa: {
      enroll: jest.fn().mockResolvedValue(enrolment),
      replace: jest.fn().mockResolvedValue(enrolment),
      verify: jest.fn(),
    },
    policy: { clearCookie: jest.fn().mockReturnValue('bp=; Max-Age=0') },
  };
  const res = { set: jest.fn(), setHeader: jest.fn() };
  return {
    runtime,
    res,
    ctl: new WebSessionMfaCeremonyController(runtime as never),
  };
}

describe('WebSessionMfaCeremonyController', () => {
  beforeEach(() =>
    (resolveCeremonyContext as jest.Mock).mockReset().mockResolvedValue(ctx),
  );

  it('is not routable when the ceremony runtime is not configured', async () => {
    const ctl = new WebSessionMfaCeremonyController(null);
    await expect(
      ctl.enroll({ intent_id: 'i' } as never, {} as never, {} as never),
    ).rejects.toBeInstanceOf(NotFoundException);
    await expect(
      ctl.replace({} as never, {} as never, {} as never),
    ).rejects.toBeInstanceOf(NotFoundException);
    await expect(
      ctl.verify({} as never, {} as never, {} as never),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(resolveCeremonyContext).not.toHaveBeenCalled();
  });

  it('enrols and replaces against the resolved session context with private headers', async () => {
    const { runtime, res, ctl } = setup();
    const wire = {
      factor_ref: 'fr',
      otpauth_uri: 'otpauth://x',
      expires_at: expiresAt.toISOString(),
    };
    await expect(
      ctl.enroll(
        { intent_id: 'i-1' } as never,
        { r: 1 } as never,
        res as never,
      ),
    ).resolves.toEqual(wire);
    expect(resolveCeremonyContext).toHaveBeenCalledWith(runtime.context, {
      r: 1,
    });
    expect(runtime.mfa.enroll).toHaveBeenCalledWith(ctx, 'i-1');
    await expect(
      ctl.replace(
        { factor_ref: 'old', intent_id: 'i-2' } as never,
        {} as never,
        res as never,
      ),
    ).resolves.toEqual(wire);
    expect(runtime.mfa.replace).toHaveBeenCalledWith(ctx, 'old', 'i-2');
    expect(res.set).toHaveBeenCalledWith(BFF_PRIVATE_HEADERS);
  });

  it('clears the cookie only when verification revoked sessions', async () => {
    const { runtime, res, ctl } = setup();
    runtime.mfa.verify.mockResolvedValueOnce({
      status: 'verified',
      sessionsRevoked: false,
    });
    await expect(
      ctl.verify(
        { factor_ref: 'fr', code: '1' } as never,
        {} as never,
        res as never,
      ),
    ).resolves.toEqual({
      status: 'verified',
      sessions_revoked: false,
    });
    expect(res.setHeader).not.toHaveBeenCalled();
    runtime.mfa.verify.mockResolvedValueOnce({
      status: 'verified',
      sessionsRevoked: true,
    });
    await expect(
      ctl.verify(
        { factor_ref: 'fr', code: '1' } as never,
        {} as never,
        res as never,
      ),
    ).resolves.toMatchObject({
      sessions_revoked: true,
    });
    expect(res.setHeader).toHaveBeenCalledWith('Set-Cookie', 'bp=; Max-Age=0');
  });

  it('propagates a denied context without touching the provider', async () => {
    const { runtime, res, ctl } = setup();
    (resolveCeremonyContext as jest.Mock).mockRejectedValueOnce(
      new UnauthorizedException(),
    );
    await expect(
      ctl.enroll({ intent_id: 'i' } as never, {} as never, res as never),
    ).rejects.toBeInstanceOf(UnauthorizedException);
    expect(runtime.mfa.enroll).not.toHaveBeenCalled();
    expect(res.set).not.toHaveBeenCalled();
  });
});
